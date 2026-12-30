import { createBlogAuthorAdminHandler } from "../supabase/functions/blog-author-management/handler.ts";

const assert = (condition: unknown, message = "Assertion failed") => {
  if (!condition) throw new Error(message);
};
const ownerId = "11111111-1111-4111-8111-111111111111";
const authorId = "22222222-2222-4222-8222-222222222222";
const request = (body: unknown, authorization = "Bearer owner-token") =>
  new Request("https://example.invalid", {
    method: "POST",
    headers: {
      Origin: "https://linkorasolution.com",
      Authorization: authorization,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

function fixture(options: {
  owner?: boolean;
  active?: boolean;
  targetRole?: string;
} = {}) {
  const calls: any[] = [];
  let targetActive = true;
  const records = {
    editors: [{ user_id: authorId, role: "blog_editor", is_active: true, created_at: "2026-01-01" }],
    authors: [{ id: authorId, display_name: "Avery Writer", title: null, created_at: "2026-01-01" }],
  };
  const service: any = {
    auth: {
      getUser: async (token: string) => {
        calls.push({ method: "getUser", token });
        if (token !== "owner-token" && token !== "author-token") return { data: { user: null }, error: new Error("invalid token") };
        return { data: { user: { id: token === "owner-token" ? ownerId : authorId } }, error: null };
      },
      admin: {
        inviteUserByEmail: async (email: string, config: any) => {
          calls.push({ method: "invite", email, config });
          return { data: { user: { id: "33333333-3333-4333-8333-333333333333" } }, error: null };
        },
        listUsers: async () => ({ data: { users: [{ id: authorId, email: "avery@example.test", last_sign_in_at: null }] }, error: null }),
        deleteUser: async (id: string) => { calls.push({ method: "deleteUser", id }); return { error: null }; },
      },
    },
    from(table: string) {
      const state: any = { table, operation: "select", filters: [] };
      const builder: any = {
        select() { state.operation = "select"; return builder; },
        eq(key: string, value: unknown) { state.filters.push([key, value]); return builder; },
        in(key: string, values: unknown[]) { state.filters.push([key, values]); return builder; },
        order() { state.ordered = true; return builder; },
        insert(value: unknown) { state.operation = "insert"; state.value = value; return builder; },
        update(value: unknown) { state.operation = "update"; state.value = value; return builder; },
        delete() { state.operation = "delete"; return builder; },
        maybeSingle() { return builder.run(); },
        then(resolve: any, reject: any) { return builder.run().then(resolve, reject); },
        async run() {
          calls.push({ table, operation: state.operation, value: state.value, filters: state.filters });
          const get = (key: string) => state.filters.find((filter: any[]) => filter[0] === key)?.[1];
          if (state.operation === "insert") return { data: null, error: null };
          if (state.operation === "update") {
            if (table === "blog_editors" && get("user_id") === authorId) targetActive = state.value.is_active;
            return { data: null, error: null };
          }
          if (state.operation === "delete") return { data: null, error: null };
          if (table === "employee_profiles") {
            const id = get("id");
            return { data: id === ownerId ? { id, role: "Co-CEO", is_active: options.active ?? true } : null, error: null };
          }
          if (table === "blog_editors" && get("user_id")) {
            const id = get("user_id");
            if (id === ownerId) return { data: { role: options.owner === false ? "blog_editor" : "blog_admin", is_active: true }, error: null };
            if (id === authorId) return { data: { role: options.targetRole || "blog_editor", is_active: targetActive }, error: null };
          }
          if (table === "blog_editors") return { data: records.editors, error: null };
          if (table === "blog_authors") return { data: records.authors, error: null };
          return { data: null, error: null };
        },
      };
      return builder;
    },
  };
  return { service, calls, handler: createBlogAuthorAdminHandler(service, { publicUrl: "https://linkorasolution.com" }) };
}

Deno.test("every privileged call verifies the bearer and denies non-CEO authors", async () => {
  const f = fixture();
  const noToken = await f.handler(request({ action: "list" }, ""));
  assert(noToken.status === 401);
  const author = await f.handler(request({ action: "invite", name: "Other", email: "other@example.test" }, "Bearer author-token"));
  assert(author.status === 403);
  assert(!f.calls.some((call) => call.method === "invite"));
  assert(f.calls.filter((call) => call.method === "getUser").length === 1);
});

Deno.test("inactive or non-owner Co-CEO cannot access author management", async () => {
  for (const options of [{ active: false }, { owner: false }]) {
    const f = fixture(options);
    const response = await f.handler(request({ action: "list" }));
    assert(response.status === 403);
    assert(!f.calls.some((call) => call.method === "listUsers"));
  }
});

Deno.test("CEO invitation sends a secure invite and assigns only blog_editor", async () => {
  const f = fixture();
  const response = await f.handler(request({ action: "invite", name: "New Author", email: "new@example.test" }));
  assert(response.status === 200);
  const invite = f.calls.find((call) => call.method === "invite");
  assert(invite?.email === "new@example.test");
  assert(invite.config.redirectTo === "https://linkorasolution.com/blog-admin.html?invite=1");
  assert(f.calls.some((call) => call.table === "blog_authors" && call.operation === "insert"));
  const editorInsert = f.calls.find((call) => call.table === "blog_editors" && call.operation === "insert");
  assert(editorInsert?.value.role === "blog_editor");
  assert(editorInsert?.value.is_active === true);
});

Deno.test("CEO can list and toggle author access but cannot alter owner or assign roles", async () => {
  const f = fixture();
  const list = await f.handler(request({ action: "list" }));
  const listing = await list.json();
  assert(list.status === 200 && listing.authors[0].role === "blog_editor");
  const disabled = await f.handler(request({ action: "set_active", authorId, isActive: false }));
  assert(disabled.status === 200);
  const owner = await f.handler(request({ action: "set_active", authorId: ownerId, isActive: false }));
  assert(owner.status === 404);
  const escalation = await f.handler(request({ action: "set_role", authorId, role: "blog_admin" }));
  assert(escalation.status === 400);
  assert(f.calls.filter((call) => call.method === "getUser").length === 4);
});

Deno.test("CEO cannot change non-editor role records through the author endpoint", async () => {
  const f = fixture({ targetRole: "blog_admin" });
  const response = await f.handler(request({ action: "set_active", authorId, isActive: false }));
  assert(response.status === 404);
  assert(!f.calls.some((call) => call.table === "blog_editors" && call.operation === "update"));
});
