/* Staff page (admin only): sets monthly salary, salary start date and paid leave when adding or editing a person. */
(() => {
  "use strict";
  const cfg = window.AL_AIN_CONFIG || {};
  const KEY = "alain_admin";
  let sess = null; try { sess = JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (_) { /* none */ }
  // keep the two-column fields lined up even when a label wraps to two lines
  const st = document.createElement("style");
  st.textContent = "#stdlg .two>.field>label{min-height:2.7em;display:flex;align-items:flex-end;line-height:1.3}#hr-sal-sec .hr-rate{margin:-4px 0 14px;font-size:.88rem;color:var(--muted)}#hr-sal-sec .hr-rate b{color:var(--navy-d)}";
  document.head.appendChild(st);
  if (!sess || sess.role !== "admin") return;
  const $ = (s) => document.querySelector(s);
  const dlg = $("#stdlg"), form = $("#stform"); if (!dlg || !form) return;
  async function rpc(name, args) {
    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/${name}`, { method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${cfg.supabaseAnonKey}` }, body: JSON.stringify({ p_token: (JSON.parse(sessionStorage.getItem(KEY) || "{}")).token, ...args }) });
    let data = null; try { data = await res.json(); } catch (_) { /* empty */ }
    if (!res.ok) throw new Error((data && data.message) || "status " + res.status);
    return data;
  }
  const monthFirst = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; };
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let pending = null, injected = false;

  function inject() {
    if (injected) return; injected = true;
    const err = $("#st-err");
    const sec = document.createElement("div");
    sec.className = "fsec"; sec.id = "hr-sal-sec";
    sec.innerHTML = `<h4>Salary &amp; paid leave</h4><div class="two">
      <div class="field"><label for="hr_salary">Monthly salary (₹)</label><input id="hr_salary" type="number" min="0" step="100" inputmode="decimal"></div>
      <div class="field"><label for="hr_salary_from">Salary effective from</label><input id="hr_salary_from" type="date"></div>
      <div class="field"><label for="hr_leave">Paid leave days per month</label><input id="hr_leave" type="number" min="0" max="31" step="0.5" inputmode="decimal"></div></div>
      <div class="hr-rate" id="hr-rate"></div>
      <p class="muted" style="margin:0">Leave beyond this allowance is deducted from salary. Half day uses 0.5 day.</p>`;
    err.parentNode.insertBefore(sec, err);
    const rate = () => { const v = Number($("#hr_salary").value); $("#hr-rate").innerHTML = v > 0 ? `Full day deduction <b>₹${(v / 30.5).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</b> · Half day <b>₹${(v / 30.5 / 2).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</b> (salary ÷ 30.5)` : ""; };
    $("#hr_salary").addEventListener("input", rate); sec._rate = rate;
    // cancel / close clear anything waiting to be saved
    ["#st-x", "#st-cancel"].forEach((id) => $(id).addEventListener("click", () => { pending = null; }, true));
    // remember the values when Save is pressed; they are applied only if the person is saved and the dialog then closes
    $("#st-save").addEventListener("click", () => {
      const amt = $("#hr_salary").value, from = $("#hr_salary_from").value, quota = $("#hr_leave").value;
      pending = amt === "" ? null : { username: $("#st_username").value.trim().toLowerCase(), amount: Number(amt), from: from || monthFirst(), quota: quota === "" ? 0 : Number(quota), reason: "Set on staff page" };
    }, true);
    dlg.addEventListener("close", apply);
  }

  async function prefill() {
    $("#hr_salary").value = ""; $("#hr-rate").innerHTML = ""; $("#hr_salary_from").value = monthFirst(); $("#hr_leave").value = "";
    if (($("#st-title").textContent || "").trim() !== "Edit staff") return;
    const uname = $("#st_username").value.trim().toLowerCase();
    try {
      const people = await rpc("staff_list");
      const me = people.find((p) => p.username === uname); if (!me) return;
      const rows = await rpc("salary_summary", { p_month: monthFirst() });
      const r = rows.find((x) => x.staff_id === me.id); if (!r) return;
      if (r.monthly_salary != null) { $("#hr_salary").value = Number(r.monthly_salary); $("#hr_salary").dispatchEvent(new Event("input")); }
      if (r.effective_from) $("#hr_salary_from").value = r.effective_from;
      $("#hr_leave").value = Number(r.quota || 0);
    } catch (_) { /* leave blank */ }
  }

  async function apply() {
    const p = pending; pending = null; if (!p) return;
    try {
      const people = await rpc("staff_list");
      const me = people.find((x) => x.username === p.username); if (!me) return;
      await rpc("salary_revise", { p_staff: me.id, p_amount: p.amount, p_effective: p.from, p_reason: p.reason });
      await rpc("leave_quota_set", { p_staff: me.id, p_quota: p.quota });
      toast("Salary and paid leave saved");
    } catch (e) { toast("Saved the person, but salary was not saved. Try Edit staff again.", true); }
  }
  function toast(msg, bad) {
    let t = document.querySelector(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.innerHTML = `<span class="t-ic"></span><span></span>`; t.lastChild.textContent = msg; t.classList.toggle("err", !!bad); t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 3400);
  }
  new MutationObserver(() => { if (dlg.open) { inject(); prefill(); } }).observe(dlg, { attributes: true, attributeFilter: ["open"] });
})();
