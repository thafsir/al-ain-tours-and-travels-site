/* Account pages: set up an invited account, forgot password, and choose a new password. */
(() => {
  "use strict";
  const cfg = window.AL_AIN_CONFIG || {};
  const $ = (s) => document.querySelector(s);
  const page = document.body.dataset.page;
  const token = new URL(location.href).searchParams.get("t") || "";
  const strong = (p) => p.length >= 8 && /[A-Za-z]/.test(p) && /[0-9]/.test(p);
  const ERR = {
    invalid_invite:
      "This invitation is no longer valid. Ask your admin to send a new one.",
    invalid_reset: "This link is no longer valid. Request a new one.",
    username_taken: "That username is already taken. Please choose another.",
    invalid_username:
      "Use 3 to 60 letters, numbers, dots, dashes or underscores.",
    weak_password:
      "The password needs at least 8 characters, a letter and a number.",
    email_in_use: "An account already uses this email address.",
  };
  async function rpc(name, args) {
    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${cfg.supabaseAnonKey}`,
      },
      body: JSON.stringify(args),
    });
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      /* empty */
    }
    if (!res.ok) {
      const e = new Error((data && data.message) || "status " + res.status);
      e.network = false;
      throw e;
    }
    return data;
  }
  const show = (id) =>
    ["state-loading", "state-bad", "state-form", "state-done"].forEach((s) => {
      const el = document.getElementById(s);
      if (el) el.hidden = s !== id;
    });
  const alertBox = (msg) => {
    const a = $("#alert");
    if (!a) return;
    a.textContent = msg;
    a.hidden = !msg;
  };
  const friendly = (e) => {
    const m = String(e.message || "");
    const k = Object.keys(ERR).find((x) => m.includes(x));
    return k ? ERR[k] : "Something went wrong. Please try again.";
  };

  if (page === "accept-invite") {
    rpc("invite_lookup", { p_token: token })
      .then((r) => {
        if (!r || !r.ok) return show("state-bad");
        $("#who").textContent = `${r.name} · ${r.email}`;
        show("state-form");
      })
      .catch(() => show("state-bad"));
    $("#form").addEventListener("submit", async (e) => {
      e.preventDefault();
      alertBox("");
      const u = $("#username").value.trim().toLowerCase(),
        p = $("#password").value,
        p2 = $("#password2").value;
      if (!/^[a-z0-9._-]{3,60}$/.test(u)) return alertBox(ERR.invalid_username);
      if (!strong(p)) return alertBox(ERR.weak_password);
      if (p !== p2) return alertBox("The two passwords do not match.");
      $("#go").disabled = true;
      try {
        await rpc("invite_accept", {
          p_token: token,
          p_username: u,
          p_password: p,
        });
        show("state-done");
      } catch (err) {
        alertBox(friendly(err));
        $("#go").disabled = false;
      }
    });
  }

  if (page === "reset-password") {
    rpc("password_reset_lookup", { p_token: token })
      .then((r) => {
        if (!r || !r.ok) return show("state-bad");
        $("#who").textContent = `For ${r.name}`;
        show("state-form");
      })
      .catch(() => show("state-bad"));
    $("#form").addEventListener("submit", async (e) => {
      e.preventDefault();
      alertBox("");
      const p = $("#password").value,
        p2 = $("#password2").value;
      if (!strong(p)) return alertBox(ERR.weak_password);
      if (p !== p2) return alertBox("The two passwords do not match.");
      $("#go").disabled = true;
      try {
        await rpc("password_reset_accept", { p_token: token, p_password: p });
        show("state-done");
      } catch (err) {
        alertBox(friendly(err));
        $("#go").disabled = false;
      }
    });
  }

  if (page === "forgot-password") {
    $("#form").addEventListener("submit", async (e) => {
      e.preventDefault();
      alertBox("");
      const email = $("#email").value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
        return alertBox("Enter a valid email address.");
      $("#go").disabled = true;
      let r = null;
      try {
        const res = await fetch(
          `${cfg.supabaseUrl}/functions/v1/account-mail`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              apikey: cfg.supabaseAnonKey,
              Authorization: `Bearer ${cfg.supabaseAnonKey}`,
            },
            body: JSON.stringify({
              action: "reset",
              email,
              site: new URL("../", location.href).href.replace(/\/$/, ""),
            }),
          },
        );
        r = await res.json().catch(() => null);
      } catch (_) {
        r = { ok: false, reason: "network" };
      }
      $("#go").disabled = false;
      if (r && r.reason === "account_not_found")
        return alertBox(
          "No account was found for this email address. Check the spelling, or ask your admin to send you an invitation.",
        );
      if (r && r.reason === "invite_pending")
        return alertBox(
          "Your account is not set up yet. Open the invitation email and choose your username and password first.",
        );
      if (r && r.reason === "mail_failed")
        return alertBox(
          "We could not send the email just now. Please try again in a few minutes.",
        );
      if (r && r.reason === "network")
        return alertBox(
          "Could not reach the server. Check your internet connection and try again.",
        );
      if (r && r.ok) return show("state-done");
      alertBox("Something went wrong. Please try again.");
    });
  }
})();
