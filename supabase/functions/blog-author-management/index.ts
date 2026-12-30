import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const allowedOrigins = new Set([
  "https://linkorasolution.com",
  "https://www.linkorasolution.com",
]);
const corsHeaders = (request: Request) => {
  const origin = request.headers.get("Origin") || "";
  const allowed = allowedOrigins.has(origin) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "https://linkorasolution.com",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    "Vary": "Origin",
  };
};
const env = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Server is missing ${name}`);
  return value;
};
class HttpError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const validEmail = (value: string) =>
  value.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

Deno.serve(async (request) => {
  const headers = corsHeaders(request);
  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers });
  if (request.method === "OPTIONS") {
    const origin = request.headers.get("Origin") || "";
    if (!allowedOrigins.has(origin) && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))
      return respond({ error: "Origin not allowed." }, 403);
    return new Response("ok", { headers });
  }
  if (request.method !== "POST") return respond({ error: "Method not allowed." }, 405);
  const origin = request.headers.get("Origin") || "";
  if (origin && !allowedOrigins.has(origin) && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))
    return respond({ error: "Origin not allowed." }, 403);

  try {
    const bearer = request.headers.get("Authorization");
    if (!bearer?.startsWith("Bearer ")) throw new HttpError("Sign in is required.", 401);
    const service = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: auth, error: authError } = await service.auth.getUser(bearer.slice(7));
    if (authError || !auth.user) throw new HttpError("Sign in is required.", 401);

    const { data: actor, error: actorError } = await service.from("blog_editors")
      .select("role,is_active").eq("user_id", auth.user.id).maybeSingle();
    if (actorError) throw actorError;
    if (!actor?.is_active || actor.role !== "blog_admin")
      throw new HttpError("Only an active Blog Admin can manage author accounts.", 403);

    const input = await request.json() as Record<string, unknown>;
    const action = clean(input.action, 32);

    if (action === "list") {
      const { data, error } = await service.from("blog_editors")
        .select("user_id,role,is_active,created_at")
        .order("created_at", { ascending: true });
      if (error) throw error;
      const ids = (data || []).map((row) => row.user_id);
      const { data: profiles, error: profileError } = ids.length
        ? await service.from("blog_authors").select("id,display_name,title").in("id", ids)
        : { data: [], error: null };
      if (profileError) throw profileError;
      const profileMap = new Map((profiles || []).map((profile) => [profile.id, profile]));
      const authors = await Promise.all((data || []).map(async (row) => {
        const { data: authUser } = await service.auth.admin.getUserById(row.user_id);
        const profile = profileMap.get(row.user_id);
        return {
          id: row.user_id,
          email: authUser.user?.email || "",
          displayName: profile?.display_name || authUser.user?.user_metadata?.display_name || "Author",
          role: row.role,
          isActive: row.is_active,
          createdAt: row.created_at,
        };
      }));
      return respond({ authors });
    }

    if (action === "invite") {
      const email = clean(input.email, 320).toLowerCase();
      const displayName = clean(input.displayName, 100);
      if (!validEmail(email) || displayName.length < 2)
        throw new HttpError("Enter a valid email address and an author name.");
      const { data: invited, error: inviteError } = await service.auth.admin.inviteUserByEmail(email, {
        data: { display_name: displayName, invited_for: "linkora_blog_author" },
        redirectTo: "https://linkorasolution.com/blog-admin.html",
      });
      if (inviteError || !invited.user) {
        const message = inviteError?.message || "The invitation could not be created.";
        throw new HttpError(message, 409);
      }
      const userId = invited.user.id;
      const { error: authorError } = await service.from("blog_authors").insert({
        id: userId, display_name: displayName, title: "Blog Author",
      });
      if (authorError) {
        const { error: cleanupError } = await service.auth.admin.deleteUser(userId);
        if (cleanupError) console.error("Invite cleanup requires attention", userId, cleanupError);
        throw new HttpError("The invitation was sent but the author profile could not be saved. Contact the site administrator.", 500);
      }
      const { error: roleError } = await service.from("blog_editors").insert({
        user_id: userId, role: "blog_editor", is_active: true,
      });
      if (roleError) {
        await service.from("blog_authors").delete().eq("id", userId);
        const { error: cleanupError } = await service.auth.admin.deleteUser(userId);
        if (cleanupError) console.error("Invite cleanup requires attention", userId, cleanupError);
        throw new HttpError("The author permission could not be saved. The pending account was rolled back; try again.", 500);
      }
      return respond({ ok: true, author: { id: userId, email, displayName, role: "blog_editor", isActive: true } }, 201);
    }

    if (action === "set-active") {
      if (!validUuid(input.userId) || typeof input.isActive !== "boolean")
        throw new HttpError("Choose a valid author and access status.");
      if (input.userId === auth.user.id && input.isActive === false)
        throw new HttpError("You cannot deactivate your own Blog Admin account.", 400);
      const { data: updated, error } = await service.from("blog_editors")
        .update({ is_active: input.isActive })
        .eq("user_id", input.userId).eq("role", "blog_editor")
        .select("user_id,is_active").maybeSingle();
      if (error) throw error;
      if (!updated) throw new HttpError("Blog Editor account not found.", 404);
      return respond({ ok: true, userId: updated.user_id, isActive: updated.is_active });
    }

    throw new HttpError("Invalid request.", 400);
  } catch (error) {
    if (error instanceof HttpError) return respond({ error: error.message }, error.status);
    console.error("Blog author management failed", error);
    return respond({ error: "Author management is temporarily unavailable." }, 500);
  }
});
