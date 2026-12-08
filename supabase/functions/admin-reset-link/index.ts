// Supabase Edge Function: admin-reset-link
//
// Creates a one-time password reset link for a user WITHOUT emailing it. The admin then
// sends it from their own Gmail (the app opens a pre-filled Gmail message).
//
// Deploy: Supabase dashboard > Edge Functions > Deploy a new function > Via Editor,
// name it exactly  admin-reset-link , paste this file, and click Deploy.

import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "The function is not configured." }, 500);

    // 1. Who is calling? Only a signed-in, active admin may continue.
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Sign in first." }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const { data: caller, error: callerError } = await admin.auth.getUser(token);
    if (callerError || !caller.user) return json({ error: "Sign in first." }, 401);

    const { data: callerProfile } = await admin
      .from("profiles")
      .select("role, status")
      .eq("id", caller.user.id)
      .maybeSingle();
    if (!callerProfile || callerProfile.role !== "admin" || callerProfile.status !== "active") {
      return json({ error: "Only an admin can create reset links." }, 403);
    }

    // 2. Whose password? Never an admin account.
    const body = await req.json().catch(() => ({}));
    const profileId = typeof body.profileId === "string" ? body.profileId : "";
    if (!profileId) return json({ error: "Missing account." }, 400);

    const { data: profile } = await admin
      .from("profiles")
      .select("email, full_name, role")
      .eq("id", profileId)
      .maybeSingle();
    if (!profile) return json({ error: "Account not found." }, 404);
    if (profile.role === "admin") return json({ error: "Admin accounts cannot be reset here." }, 400);

    // 3. Create the link (nothing is emailed).
    const redirectTo = typeof body.redirectTo === "string" && /^https?:\/\//.test(body.redirectTo)
      ? body.redirectTo
      : undefined;
    const { data, error } = await admin.auth.admin.generateLink({
      type: "recovery",
      email: profile.email,
      options: redirectTo ? { redirectTo } : undefined,
    });
    if (error || !data?.properties?.action_link) {
      return json({ error: error?.message ?? "Could not create the link." }, 500);
    }

    return json({ link: data.properties.action_link, email: profile.email, name: profile.full_name });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unexpected error." }, 500);
  }
});
