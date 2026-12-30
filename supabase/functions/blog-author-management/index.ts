import { createClient } from "https://esm.sh/@supabase/supabase-js@2.117.2";
import { createBlogAuthorAdminHandler } from "./handler.ts";

const value = Deno.env.get("SUPABASE_URL");
const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!value || !secret) throw new Error("Blog author management backend is not configured.");

const service = createClient(value, secret, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

Deno.serve(createBlogAuthorAdminHandler(service, {
  publicUrl: "https://linkorasolution.com",
}));
