import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "Use POST to delete an account." });

  const projectUrl = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");
  if (!projectUrl || !publicKey || !serviceRoleKey) {
    console.error("Account deletion is missing required Supabase function secrets.");
    return json(500, { error: "Account deletion is not configured yet." });
  }
  if (!authorization?.startsWith("Bearer ")) return json(401, { error: "Sign in before deleting your account." });

  const userClient = createClient(projectUrl, publicKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) return json(401, { error: "Your session could not be verified. Sign in again and retry." });

  const admin = createClient(projectUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let ownerDeleted = false;
  try {
    const { data: sessionMap, error: mapError } = await admin
      .from("veltrio_profile_sessions")
      .select("owner_user_id")
      .eq("session_user_id", user.id)
      .maybeSingle();
    if (mapError) throw mapError;
    const ownerId = sessionMap?.owner_user_id ?? user.id;

    const { data: profile, error: profileError } = await admin
      .from("veltrio_profiles")
      .select("username")
      .eq("user_id", ownerId)
      .maybeSingle();
    if (profileError) throw profileError;

    const { data: sessions, error: sessionsError } = await admin
      .from("veltrio_profile_sessions")
      .select("session_user_id")
      .eq("owner_user_id", ownerId);
    if (sessionsError) throw sessionsError;
    const sessionIds = [...new Set((sessions ?? []).map((row) => row.session_user_id))];

    const { error: avatarError } = await admin.storage.from("avatars").remove([`${ownerId}/avatar`]);
    if (avatarError) throw avatarError;

    if (profile?.username) {
      const { error: attemptsError } = await admin
        .from("veltrio_login_attempts")
        .delete()
        .eq("username", profile.username);
      if (attemptsError) throw attemptsError;
    }

    // Keep the requesting session alive until the owner's profile and app data
    // have been removed, so a failed owner deletion can be retried safely.
    for (const sessionId of sessionIds) {
      if (sessionId === ownerId || sessionId === user.id) continue;
      const { error } = await admin.auth.admin.deleteUser(sessionId);
      if (error) throw error;
    }

    const { error: ownerDeleteError } = await admin.auth.admin.deleteUser(ownerId);
    if (ownerDeleteError) throw ownerDeleteError;
    ownerDeleted = true;

    if (user.id !== ownerId) {
      const { error: sessionDeleteError } = await admin.auth.admin.deleteUser(user.id);
      if (sessionDeleteError) {
        console.error("Account data was deleted, but the active anonymous session could not be removed.");
        return json(200, { deleted: true, sessionCleanupPending: true });
      }
    }

    return json(200, { deleted: true });
  } catch (error) {
    console.error("Account deletion failed.", error instanceof Error ? error.message : "Unknown error");
    return json(500, {
      error: ownerDeleted
        ? "Your profile and habit data were deleted, but a sign-in session could not be cleaned up. Contact support."
        : "We could not finish deleting your account. Your profile and habit history should still be available; retry or contact support.",
    });
  }
});
