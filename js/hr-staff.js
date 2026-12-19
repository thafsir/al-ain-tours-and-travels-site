/* Staff page (admin only): sets monthly salary, salary start date and paid leave when adding or editing a person. */
(() => {
  "use strict";
  const cfg = window.AL_AIN_CONFIG || {};
  const KEY = "alain_admin";
  let sess = null;
  try {
    sess = JSON.parse(sessionStorage.getItem(KEY) || "null");
  } catch (_) {
    /* none */
  }
  // keep the two-column fields lined up even when a label wraps to two lines
  const st = document.createElement("style");
  st.textContent =
    "#stdlg .two>.field>label{min-height:2.7em;display:flex;align-items:flex-end;line-height:1.3}#hr-sal-sec .hr-rate{margin:-4px 0 14px;font-size:.88rem;color:var(--muted)}#hr-sal-sec .hr-rate b{color:var(--navy-d)}";
  document.head.appendChild(st);
  if (!sess || sess.role !== "admin") return;
  const $ = (s) => document.querySelector(s);
  const dlg = $("#stdlg"),
    form = $("#stform");
  if (!dlg || !form) return;
  async function rpc(name, args) {
    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${cfg.supabaseAnonKey}`,
      },
      body: JSON.stringify({
        p_token: JSON.parse(sessionStorage.getItem(KEY) || "{}").token,
        ...args,
      }),
    });
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      /* empty */
    }
    if (!res.ok)
      throw new Error((data && data.message) || "status " + res.status);
    return data;
  }
  const monthFirst = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
  };
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  let pending = null,
    injected = false;

  function inject() {
    if (injected) return;
    injected = true;
    const err = $("#st-err");
    const sec = document.createElement("div");
    sec.className = "fsec";
    sec.id = "hr-sal-sec";
    sec.innerHTML = `<h4>Salary &amp; paid leave</h4><div class="two">
      <div class="field"><label for="hr_salary">Monthly salary (₹)</label><input id="hr_salary" type="number" min="0" step="100" inputmode="decimal"></div>
      <div class="field"><label for="hr_salary_from">Salary effective from</label><input id="hr_salary_from" type="date"></div>
      <div class="field"><label for="hr_leave">Paid leave days per month</label><input id="hr_leave" type="number" min="0" max="31" step="0.5" inputmode="decimal"></div></div>
      <div class="hr-rate" id="hr-rate"></div>
      <p class="muted" style="margin:0">Leave beyond this allowance is deducted from salary. Half day uses 0.5 day.</p>`;
    err.parentNode.insertBefore(sec, err);
    const rate = () => {
      const v = Number($("#hr_salary").value);
      $("#hr-rate").innerHTML =
        v > 0
          ? `Full day deduction <b>₹${(v / 30.5).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</b> · Half day <b>₹${(v / 30.5 / 2).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</b> (salary ÷ 30.5)`
          : "";
    };
    $("#hr_salary").addEventListener("input", rate);
    sec._rate = rate;
    // cancel / close clear anything waiting to be saved
    ["#st-x", "#st-cancel"].forEach((id) =>
      $(id).addEventListener(
        "click",
        () => {
          pending = null;
        },
        true,
      ),
    );
    // remember the values when Save is pressed; they are applied only if the person is saved and the dialog then closes
    $("#st-save").addEventListener(
      "click",
      () => {
        const amt = $("#hr_salary").value,
          from = $("#hr_salary_from").value,
          quota = $("#hr_leave").value;
        pending =
          amt === ""
            ? null
            : {
                username: $("#st_username").value.trim().toLowerCase(),
                amount: Number(amt),
                from: from || monthFirst(),
                quota: quota === "" ? 0 : Number(quota),
                reason: "Set on staff page",
              };
      },
      true,
    );
    dlg.addEventListener("close", apply);
  }

  async function prefill() {
    $("#hr_salary").value = "";
    $("#hr-rate").innerHTML = "";
    $("#hr_salary_from").value = monthFirst();
    $("#hr_leave").value = "";
    if (($("#st-title").textContent || "").trim() !== "Edit staff") return;
    const uname = $("#st_username").value.trim().toLowerCase();
    try {
      const people = await rpc("staff_list");
      const me = people.find((p) => p.username === uname);
      if (!me) return;
      const rows = await rpc("salary_summary", { p_month: monthFirst() });
      const r = rows.find((x) => x.staff_id === me.id);
      if (!r) return;
      if (r.monthly_salary != null) {
        $("#hr_salary").value = Number(r.monthly_salary);
        $("#hr_salary").dispatchEvent(new Event("input"));
      }
      if (r.effective_from) $("#hr_salary_from").value = r.effective_from;
      $("#hr_leave").value = Number(r.quota || 0);
    } catch (_) {
      /* leave blank */
    }
  }

  async function apply() {
    const p = pending;
    pending = null;
    if (!p) return;
    try {
      const people = await rpc("staff_list");
      const me = people.find((x) => x.username === p.username);
      if (!me) return;
      await rpc("salary_revise", {
        p_staff: me.id,
        p_amount: p.amount,
        p_effective: p.from,
        p_reason: p.reason,
      });
      await rpc("leave_quota_set", { p_staff: me.id, p_quota: p.quota });
      toast("Salary and paid leave saved");
    } catch (e) {
      toast(
        "Saved the person, but salary was not saved. Try Edit staff again.",
        true,
      );
    }
  }
  function toast(msg, bad) {
    let t = document.querySelector(".toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "toast";
      t.setAttribute("role", "status");
      document.body.appendChild(t);
    }
    t.innerHTML = `<span class="t-ic"></span><span></span>`;
    t.lastChild.textContent = msg;
    t.classList.toggle("err", !!bad);
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("show"), 3400);
  }
  new MutationObserver(() => {
    if (dlg.open) {
      inject();
      prefill();
    }
  }).observe(dlg, { attributes: true, attributeFilter: ["open"] });

  /* ---- Invite staff (replaces direct account creation) ---- */
  const st2 = document.createElement("style");
  st2.textContent =
    "#st-add{display:none!important}#inv-open{display:inline-flex}";
  document.head.appendChild(st2);
  const head =
    document.querySelector(".page-head .head-actions") ||
    document.querySelector(".page-head");
  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.id = "inv-open";
  openBtn.className = "btn btn-red";
  openBtn.innerHTML =
    '<svg class="ic-b" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>Invite staff';
  head.appendChild(openBtn);
  const invDlg = document.createElement("dialog");
  invDlg.id = "invdlg";
  invDlg.setAttribute("aria-labelledby", "inv-title");
  invDlg.innerHTML = `<form id="invform" novalidate>
    <div class="dlg-head"><span class="dlg-ic"><svg class="ic-b" viewBox="0 0 24 24"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg></span><div class="dlg-title"><h2 id="inv-title">Invite staff</h2><p>They get an email with a link to choose their own username and password.</p></div><button class="x" id="inv-x" type="button" aria-label="Close">×</button></div>
    <div class="dlg-body">
      <div class="fsec"><h4>Person</h4><div class="two">
        <div class="field"><label for="inv_name">Full name</label><input id="inv_name" maxlength="60" autocomplete="off"></div>
        <div class="field"><label for="inv_email">Email address</label><input id="inv_email" type="email" maxlength="254" autocapitalize="none" spellcheck="false"></div>
      </div></div>
      <div class="fsec"><h4>Access</h4><div class="two">
        <div class="field"><label for="inv_role">Role</label><select id="inv_role"><option value="staff">Staff</option><option value="manager">Manager</option><option value="admin">Admin</option></select></div>
        <div class="field" id="inv-mgr"><label for="inv_manager">Reports to</label><select id="inv_manager"></select></div>
      </div></div>
      <div class="fsec"><h4>Salary and paid leave</h4><div class="two">
        <div class="field"><label for="inv_salary">Monthly salary (₹)</label><input id="inv_salary" type="number" min="0" step="100"></div>
        <div class="field"><label for="inv_from">Salary effective from</label><input id="inv_from" type="date"></div>
        <div class="field"><label for="inv_leave">Paid leave days per month</label><input id="inv_leave" type="number" min="0" max="31" step="0.5" value="0"></div>
      </div></div>
      <p class="alert" id="inv-err" role="alert" hidden></p>
    </div>
    <div class="dlg-foot"><button class="btn btn-out" id="inv-cancel" type="button">Cancel</button><button class="btn btn-red" id="inv-send" type="submit"><span class="label">Send invitation</span></button></div>
  </form>`;
  document.body.appendChild(invDlg);
  const close = () => {
    invDlg.close();
  };
  const f2 = (id) => document.getElementById(id);
  const sync = () => {
    f2("inv-mgr").hidden = f2("inv_role").value === "admin";
  };
  f2("inv_role").addEventListener("change", sync);
  openBtn.addEventListener("click", async () => {
    ["inv_name", "inv_email", "inv_salary", "inv_leave"].forEach(
      (i) => (f2(i).value = i === "inv_leave" ? "0" : ""),
    );
    f2("inv_from").value = (() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
    })();
    f2("inv-err").hidden = true;
    f2("inv_role").value = "staff";
    sync();
    try {
      const people = await rpc("staff_list");
      f2("inv_manager").innerHTML =
        '<option value="">No manager</option>' +
        people
          .filter(
            (p) => p.active && (p.role === "manager" || p.role === "admin"),
          )
          .map(
            (p) =>
              `<option value="${p.id}">${esc(p.display_name)} (${p.role})</option>`,
          )
          .join("");
    } catch (_) {
      /* leave empty */
    }
    invDlg.showModal();
  });
  f2("inv-x").addEventListener("click", close);
  f2("inv-cancel").addEventListener("click", close);
  // check the email as soon as the admin leaves the field
  const EMAIL_MSG =
    "This email already belongs to an account or a pending invitation. Use a different email.";
  let emailTaken = false;
  const emailNote = () => {
    let n = document.getElementById("inv-email-note");
    if (!n) {
      n = document.createElement("small");
      n.id = "inv-email-note";
      n.className = "err";
      n.style.display = "block";
      f2("inv_email").parentNode.appendChild(n);
    }
    return n;
  };
  async function checkEmail() {
    const email = f2("inv_email").value.trim().toLowerCase();
    emailTaken = false;
    emailNote().textContent = "";
    f2("inv_email").classList.remove("invalid");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return;
    try {
      const r = await rpc("staff_email_taken", { p_email: email });
      if (r && r.taken) {
        emailTaken = true;
        emailNote().textContent = EMAIL_MSG;
        f2("inv_email").classList.add("invalid");
      }
    } catch (_) {
      /* the server check on send still applies */
    }
  }
  f2("inv_email").addEventListener("blur", checkEmail);
  f2("inv_email").addEventListener("input", () => {
    emailTaken = false;
    emailNote().textContent = "";
    f2("inv_email").classList.remove("invalid");
  });
  f2("invform").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = f2("inv-err");
    const show = (m) => {
      err.textContent = m;
      err.hidden = false;
    };
    err.hidden = true;
    const email = f2("inv_email").value.trim().toLowerCase(),
      name = f2("inv_name").value.trim();
    if (name.length < 2) return show("Enter the person's name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
      return show("Enter a valid email address.");
    if (emailTaken) return show(EMAIL_MSG);
    const sal = f2("inv_salary").value;
    const body = {
      action: "invite",
      token: JSON.parse(sessionStorage.getItem(KEY) || "{}").token,
      email,
      name,
      role: f2("inv_role").value,
      manager_id:
        f2("inv_role").value === "staff"
          ? f2("inv_manager").value || null
          : null,
      salary: sal === "" ? null : Number(sal),
      salary_from: f2("inv_from").value || null,
      leave_quota: Number(f2("inv_leave").value || 0),
      site: new URL("../", location.href).href.replace(/\/$/, ""),
    };
    const btn = f2("inv-send");
    btn.disabled = true;
    try {
      const res = await fetch(`${cfg.supabaseUrl}/functions/v1/account-mail`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        const e = new Error(data.error || "failed");
        e.detail = (data.detail || "") + " " + (data.step || "");
        throw e;
      }
      close();
      toast("Invitation sent to " + email);
    } catch (err) {
      const code = String(err.message || "");
      err.detail = err.detail || "";
      const detail = String(err.detail || "");
      show(
        /email_in_use/.test(code)
          ? EMAIL_MSG
          : /invalid_email/.test(code)
            ? "Enter a valid email address."
            : /unauthorized/.test(code)
              ? "Your session has ended. Sign in again and retry."
              : /mail_not_configured/.test(code)
                ? "Email is not set up yet: the Brevo key or sender is missing in Supabase secrets."
                : /mail_failed_40[13]/.test(detail)
                  ? "Brevo rejected the key. Check BREVO_API_KEY in Supabase secrets."
                  : /mail_failed_400/.test(detail)
                    ? "Brevo rejected the sender. Check that MAIL_FROM_EMAIL is verified in Brevo."
                    : /mail_failed/.test(code)
                      ? "The email could not be sent. Check Brevo settings, then try again."
                      : "Could not send the invitation (" +
                        (code || "unknown") +
                        "). Please try again.",
      );
    }
    btn.disabled = false;
  });
})();
