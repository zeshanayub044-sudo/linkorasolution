type Service = any;

const allowedOrigin = (origin: string | null) =>
  origin === "https://linkorasolution.com" ||
  origin === "https://www.linkorasolution.com" ||
  /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || "");

const uuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const cleanText = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const validEmail = (value: string) =>
  value.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function response(request: Request, body: unknown, status = 200) {
  const origin = request.headers.get("Origin");
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Access-Control-Allow-Origin": origin && allowedOrigin(origin)
        ? origin
        : "https://linkorasolution.com",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Vary": "Origin",
    },
  });
}

async function authUsers(service: Service) {
  const result = new Map<string, { email: string; lastSignInAt: string | null }>();
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const user of data.users) {
      result.set(user.id, {
        email: user.email || "",
        lastSignInAt: user.last_sign_in_at || null,
      });
    }
    if (data.users.length < 1000) return result;
  }
  throw new Error("Too many accounts to list safely.");
}

async function verifiedOwner(service: Service, token: string) {
  const { data: identity, error: authError } = await service.auth.getUser(token);
  if (authError || !identity?.user?.id) return null;
  const userId = identity.user.id;
  const [{ data: profile, error: profileError }, { data: access, error: accessError }] =
    await Promise.all([
      service.from("employee_profiles").select("id,role,is_active")
        .eq("id", userId).maybeSingle(),
      service.from("blog_editors").select("role,is_active")
        .eq("user_id", userId).maybeSingle(),
    ]);
  if (profileError || accessError) throw profileError || accessError;
  if (!profile?.is_active || profile.role !== "Co-CEO" ||
      access?.role !== "blog_admin" || !access.is_active) return null;
  return { id: userId };
}

export function createBlogAuthorAdminHandler(service: Service, options: {
  publicUrl: string;
}) {
  return async (request: Request) => {
    if (request.method === "OPTIONS") return response(request, { ok: true });
    if (request.method !== "POST") return response(request, { error: "Method not allowed." }, 405);
    const origin = request.headers.get("Origin");
    if (origin && !allowedOrigin(origin)) return response(request, { error: "Origin not allowed." }, 403);

    const bearer = request.headers.get("Authorization");
    if (!bearer?.startsWith("Bearer ")) return response(request, { error: "Sign in is required." }, 401);
    let owner: { id: string } | null;
    try {
      owner = await verifiedOwner(service, bearer.slice(7));
    } catch (error) {
      console.error("Blog author authorization lookup failed", error);
      return response(request, { error: "Author management is unavailable." }, 503);
    }
    if (!owner) return response(request, { error: "CEO access is required." }, 403);

    let input: Record<string, unknown>;
    try {
      input = await request.json();
    } catch {
      return response(request, { error: "Invalid request body." }, 400);
    }
    const action = cleanText(input.action, 32);
    try {
      if (action === "list") {
        const { data: editors, error: editorError } = await service.from("blog_editors")
          .select("user_id,role,is_active,created_at").order("created_at", { ascending: false });
        if (editorError) throw editorError;
        const [{ data: authors, error: authorError }, users] = await Promise.all([
          service.from("blog_authors").select("id,display_name,title,created_at").order("display_name"),
          authUsers(service),
        ]);
        if (authorError) throw authorError;
        const editorMap = new Map((editors || []).map((editor: any) => [editor.user_id, editor]));
        return response(request, {
          authors: (authors || []).map((author: any) => {
            const editor: any = editorMap.get(author.id);
            const account = users.get(author.id);
            return {
              id: author.id,
              name: author.display_name,
              title: author.title,
              email: account?.email || "",
              role: editor?.role || "none",
              isActive: Boolean(editor?.is_active),
              createdAt: editor?.created_at || author.created_at,
              lastSignInAt: account?.lastSignInAt || null,
            };
          }),
        });
      }

      if (action === "invite") {
        const name = cleanText(input.name, 100);
        const email = cleanText(input.email, 320).toLowerCase();
        if (name.length < 2 || !validEmail(email)) {
          return response(request, { error: "Enter a name and valid email address." }, 400);
        }
        const redirectTo = options.publicUrl.replace(/\/$/, "") + "/blog-admin.html?invite=1";
        const { data: invitation, error: inviteError } = await service.auth.admin.inviteUserByEmail(
          email,
          { data: { display_name: name }, redirectTo },
        );
        const invited = invitation?.user;
        if (inviteError || !invited?.id) {
          return response(request, { error: "The invitation could not be sent. Check whether the email already has an account." }, 409);
        }
        const authorResult = await service.from("blog_authors").insert({
          id: invited.id,
          display_name: name,
        });
        if (authorResult.error) {
          await service.auth.admin.deleteUser(invited.id);
          throw authorResult.error;
        }
        const editorResult = await service.from("blog_editors").insert({
          user_id: invited.id,
          role: "blog_editor",
          is_active: true,
        });
        if (editorResult.error) {
          await service.from("blog_authors").delete().eq("id", invited.id);
          await service.auth.admin.deleteUser(invited.id);
          throw editorResult.error;
        }
        return response(request, { ok: true });
      }

      if (action === "set_active") {
        if (!uuid(input.authorId) || typeof input.isActive !== "boolean") {
          return response(request, { error: "Invalid author access update." }, 400);
        }
        const { data: target, error: targetError } = await service.from("blog_editors")
          .select("user_id,role,is_active").eq("user_id", input.authorId).maybeSingle();
        if (targetError) throw targetError;
        if (!target || target.role !== "blog_editor") {
          return response(request, { error: "Blog author not found." }, 404);
        }
        const { error: updateError } = await service.from("blog_editors")
          .update({ is_active: input.isActive })
          .eq("user_id", input.authorId).eq("role", "blog_editor");
        if (updateError) throw updateError;
        return response(request, { ok: true, isActive: input.isActive, role: "blog_editor" });
      }

      return response(request, { error: "Invalid request." }, 400);
    } catch (error) {
      console.error("Blog author management failed", error);
      return response(request, { error: "Author management could not be completed." }, 500);
    }
  };
}
