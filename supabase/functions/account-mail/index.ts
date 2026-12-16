// Sends account emails (staff invitations and password resets) through Resend.
// Deploy: supabase functions deploy account-mail
// Secrets: RESEND_API_KEY, MAIL_FROM (e.g. "Al Ain Tours <noreply@yourdomain.com>"), SITE_URL (e.g. https://yourdomain.com)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SITE = Deno.env.get("SITE_URL")!;
const FROM = Deno.env.get("MAIL_FROM")!;
const KEY = Deno.env.get("RESEND_API_KEY")!;

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

async function send(to: string, subject: string, heading: string, text: string, link: string, button: string) {
  const html = `<div style="font-family:Arial,sans-serif;color:#161a3a;max-width:520px">
    <h2 style="color:#14187a">${heading}</h2><p>${text}</p>
    <p><a href="${link}" style="display:inline-block;background:#e5242b;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:700">${button}</a></p>
    <p style="font-size:12px;color:#5a607f">If the button does not work, open this link: ${link}</p>
    <p style="font-size:12px;color:#5a607f">Al Ain Tours &amp; Travels, Deralakatte, Mangalore</p></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], subject, html }),
  });
  if (!r.ok) throw new Error("mail_failed_" + r.status);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const body = await req.json();

    // Admin invites a new person. The caller must be signed in as an admin.
    if (body.action === "invite") {
      const { data: me, error: sErr } = await admin.rpc("_session", { p_token: body.token });
      if (sErr || !me) return json({ error: "unauthorized" }, 401);
      const { data: t, error } = await admin.rpc("_create_invite", {
        p_admin: me.id, p_email: body.email, p_name: body.name, p_role: body.role,
        p_manager: body.manager_id || null, p_salary: body.salary ?? null, p_from: body.salary_from || null, p_quota: body.leave_quota ?? 0,
      });
      if (error) return json({ error: error.message }, 400);
      await send(body.email, "You are invited to the Al Ain Tours & Travels admin portal",
        "Welcome to the team", `${me.display_name} has invited you to the admin portal. Click the button to choose your username and password. The link works for 48 hours.`,
        `${SITE}/accept-invite/?t=${t}`, "Set up my account");
      return json({ ok: true });
    }

    // Forgot password. Always answers the same way, so it cannot be used to find out which emails are registered.
    if (body.action === "reset") {
      const { data: r } = await admin.rpc("_create_reset", { p_email: body.email });
      if (r) {
        await send(r.email, "Reset your admin portal password", "Reset your password",
          `Hi ${r.name}, click the button to choose a new password. The link works for one hour and can be used once. If you did not ask for this, you can ignore this email.`,
          `${SITE}/reset-password/?t=${r.token}`, "Choose a new password");
      }
      return json({ ok: true });
    }
    return json({ error: "unknown_action" }, 400);
  } catch (e) {
    return json({ error: "server_error" }, 500);
  }
});
