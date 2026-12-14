/* Attendance and salary pages. Self-contained: uses the same sign-in token as the rest of the admin portal. */
(() => {
  "use strict";
  const cfg = window.AL_AIN_CONFIG || {};
  const KEY = "alain_admin";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const P = (d) => `<svg class="ic-b" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    inbox: P('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>'),
    users: P('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>'),
    shield: P('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
    list: P('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    calendar: P('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
    wallet: P('<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 13h2M2 10h20"/>'),
    check: P('<path d="M20 6 9 17l-5-5"/>'),
    close: P('<path d="M18 6 6 18M6 6l12 12"/>'),
    plus: P('<path d="M12 5v14M5 12h14"/>'),
    edit: P('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    history: P('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>'),
    left: P('<path d="M15 18l-6-6 6-6"/>'),
    right: P('<path d="M9 18l6-6-6-6"/>'),
    logout: P('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
    alert: P('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>'),
    globe: P('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>'),
  };
  const STATUSES = ["Present", "Half day", "Leave"];
  const TONE = { Present: "hr-ok", "Half day": "hr-warn", Absent: "hr-bad", Leave: "hr-info", Holiday: "hr-violet", "Week off": "hr-grey" };
  const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const toast = (msg, bad) => {
    let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.innerHTML = `<span class="t-ic">${bad ? ICON.alert : ICON.check}</span><span></span>`; t.lastChild.textContent = msg;
    t.classList.toggle("err", !!bad); t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 3200);
  };
  const closeDlg = (d) => { if (!d || !d.open) return; d.classList.add("closing"); setTimeout(() => { d.classList.remove("closing"); if (d.open) d.close(); }, 200); };
  const session = {
    get() { try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch (_) { return null; } },
    set(v) { try { sessionStorage.setItem(KEY, JSON.stringify(v)); } catch (_) { /* blocked */ } },
    clear() { try { sessionStorage.removeItem(KEY); } catch (_) { /* ignore */ } },
  };
  async function rpc(name, args) {
    let res;
    try { res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/${name}`, { method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${cfg.supabaseAnonKey}` }, body: JSON.stringify(args) }); }
    catch (_) { const e = new Error("network"); e.network = true; throw e; }
    let data = null; try { data = await res.json(); } catch (_) { /* empty */ }
    if (!res.ok) { const msg = (data && data.message) || ""; const e = new Error(msg || "status " + res.status); e.code = data && data.code; e.unauthorized = data && data.code === "28000"; e.forbidden = data && data.code === "42501"; throw e; }
    return data;
  }
  async function call(name, args = {}) {
    const s = session.get();
    try { return await rpc(name, { p_token: s && s.token, ...args }); }
    catch (e) { if (e.unauthorized) { session.clear(); location.replace("../session-expired/"); } throw e; }
  }
  const NAV = [
    { href: "../enquiries/", label: "Enquiries", icon: "inbox", roles: ["admin", "manager", "staff"], id: "enquiries" },
    { href: "../wu-customers/", label: "WU Customers", icon: "users", roles: ["admin", "manager", "staff"], id: "wu-customers" },
    { href: "../staff/", label: "Staff", icon: "shield", roles: ["admin", "manager"], id: "staff" },
    { href: "../attendance/", label: "Attendance", icon: "calendar", roles: ["admin", "manager", "staff"], id: "attendance" },
    { href: "../salary/", label: "Salary", icon: "wallet", roles: ["admin"], id: "salary" },
    { href: "../activity/", label: "Activity", icon: "list", roles: ["admin"], id: "activity" },
  ];
  const ROLE = { admin: "Admin", manager: "Manager", staff: "Staff" };
  function renderShell(s, page) {
    const side = $(".side"); if (!side) return;
    side.innerHTML = `<a class="side-logo" href="../enquiries/" aria-label="Al Ain Tours &amp; Travels admin"><img src="../public/images/logo.png" alt="Al Ain Tours &amp; Travels" width="78" height="52"></a>
      <nav class="side-nav" aria-label="Admin">${NAV.filter((n) => n.roles.includes(s.role)).map((n) => `<a href="${n.href}" ${n.id === page ? 'class="on" aria-current="page"' : ""}>${ICON[n.icon]}${n.id === "staff" && s.role === "manager" ? "My team" : n.label}</a>`).join("")}</nav>
      <div class="side-foot"><div class="me"><span class="av">${esc((s.name || "?").trim().charAt(0).toUpperCase())}</span><div><b>${esc(s.name)}</b><small>${esc(ROLE[s.role] || s.role)}</small></div></div>
      <button class="btn btn-sm btn-out" data-logout type="button">${ICON.logout}Logout</button></div>`;
    $("[data-logout]", side).addEventListener("click", async () => { try { await rpc("admin_logout", { p_token: s.token }); } catch (_) { /* ignore */ } session.clear(); location.replace("../login/"); });
  }
  async function guard(page, roles) {
    const s = session.get();
    if (!s || !s.token) { location.replace("../login/"); return null; }
    try { const v = await rpc("admin_verify", { p_token: s.token }); if (!v || !v.ok) { session.clear(); location.replace("../session-expired/"); return null; } Object.assign(s, { name: v.name, role: v.role }); session.set(s); }
    catch (_) { $("#app").innerHTML = `<div class="empty-state"><span class="es-ic">${ICON.alert}</span><b>Could not verify your session</b><span>Check your connection and <a class="inline" href="">try again</a>.</span></div>`; return null; }
    if (roles && !roles.includes(s.role)) { location.replace("../enquiries/"); return null; }
    document.body.classList.remove("gate"); renderShell(s, page);
    return s;
  }
  const monthStart = (iso) => iso.slice(0, 7) + "-01";
  const daysIn = (iso) => { const [y, m] = iso.split("-").map(Number); return new Date(y, m, 0).getDate(); };
  const addMonths = (iso, n) => { const [y, m] = iso.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return ymd(d).slice(0, 7) + "-01"; };
  const dayLabel = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", year: "numeric" });
  const monthLabel = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  /* ============ ATTENDANCE ============ */
  async function attendancePage() {
    const s = await guard("attendance"); if (!s) return;
    const app = $("#app"); const canMark = true;
    const st = { date: todayIST(), tab: "daily", people: [], month: null, recs: {} };
    st.month = monthStart(st.date);
    app.innerHTML = `
      <div class="page-head"><div><h1>Attendance</h1><p>${s.role === "admin" ? "Mark attendance for every active employee and for yourself." : s.role === "manager" ? "Mark attendance for your team and for yourself." : "Mark your own attendance."}</p></div></div>
      <div class="seg hr-tabs" role="tablist"><button class="tab on" data-tab="daily" type="button">Daily</button><button class="tab" data-tab="monthly" type="button">Monthly</button></div>
      <div id="view"></div>`;
    const view = $("#view");
    async function loadMonth() {
      if (st.month !== monthStart(st.date) || !st.loadedMonth) {
        st.month = monthStart(st.date);
        const rows = await call("attendance_month", { p_month: st.month });
        st.recs = {}; rows.forEach((r) => (st.recs[r.staff_id + "|" + r.work_date] = r.status));
        st.loadedMonth = st.month;
      }
    }
    async function init() {
      view.innerHTML = `<div class="hr-loading"><span class="sk"></span><span class="sk w60"></span><span class="sk"></span></div>`;
      try { st.people = await call("hr_people"); await loadMonth(); }
      catch (e) { view.innerHTML = `<div class="empty-state"><span class="es-ic">${ICON.alert}</span><b>Could not load attendance</b><span>Please refresh the page.</span></div>`; return; }
      render();
    }
    // Everyone is Present by default. A manager only saves a change (Absent, Half day, Leave, Holiday, Week off).
    const eff = (id, d) => st.recs[id + "|" + d] || (d <= todayIST() ? "Present" : "");
    function counts() {
      const c = Object.fromEntries(STATUSES.map((x) => [x, 0]));
      st.people.forEach((p) => { const v = eff(p.id, st.date); if (v) c[v]++; });
      return c;
    }
    function render() {
      const today = todayIST(), isToday = st.date === today;
      if (st.tab === "daily") {
        const c = counts();
        view.innerHTML = `
          <div class="hr-datebar">
            <button class="btn-icon" id="d-prev" type="button" aria-label="Previous day">${ICON.left}</button>
            <label class="hr-date"><span>${esc(dayLabel(st.date))}</span><input type="date" id="d-pick" value="${st.date}" max="${today}" aria-label="Choose date"></label>
            <button class="btn-icon" id="d-next" type="button" aria-label="Next day" ${st.date >= today ? "disabled" : ""}>${ICON.right}</button>
          </div>
          <div class="hr-summary">
            ${STATUSES.map((x) => `<div class="hr-chip ${TONE[x]}"><b>${c[x]}</b><span>${x}</span></div>`).join("")}
          </div>
          <div class="hr-list">${st.people.length ? st.people.map((p) => personCard(p)).join("") : `<div class="empty-state"><span class="es-ic">${ICON.users}</span><b>No people to show</b><span>${s.role === "manager" ? "Staff assigned to you will appear here." : "Add staff to start marking attendance."}</span></div>`}</div>`;
        $("#d-prev").addEventListener("click", () => shiftDay(-1));
        $("#d-next").addEventListener("click", () => shiftDay(1));
        $("#d-pick").addEventListener("change", (e) => { if (e.target.value && e.target.value <= today) { st.date = e.target.value; loadMonth().then(render).catch(() => toast("Could not load that date", true)); } });
        $$(".hr-list .seg-btn").forEach((b) => b.addEventListener("click", () => markOne(b.dataset.id, b.dataset.status)));
      } else {
        const elapsed = st.month === monthStart(today) ? Number(today.slice(8, 10)) : daysIn(st.month);
        const totalDays = st.month > monthStart(today) ? 0 : elapsed;
        const rows = st.people.map((p) => {
          const vals = Object.fromEntries(STATUSES.map((x) => [x, 0]));
          for (let d = 1; d <= daysIn(st.month); d++) { const ds = st.month.slice(0, 8) + String(d).padStart(2, "0"); const v = eff(p.id, ds); if (v) vals[v]++; }
          const marked = Object.values(vals).reduce((a, b) => a + b, 0);
          const payable = vals.Present + vals.Leave + vals["Half day"] * 0.5;
          return { p, vals, marked, unmarked: Math.max(0, totalDays - marked), pct: totalDays ? Math.round((payable / totalDays) * 100) : null };
        });
        view.innerHTML = `
          <div class="hr-datebar">
            <button class="btn-icon" id="m-prev" type="button" aria-label="Previous month">${ICON.left}</button>
            <label class="hr-date"><span>${esc(monthLabel(st.month))}</span><input type="month" id="m-pick" value="${st.month.slice(0, 7)}" aria-label="Choose month"></label>
            <button class="btn-icon" id="m-next" type="button" aria-label="Next month" ${st.month >= monthStart(today) ? "disabled" : ""}>${ICON.right}</button>
          </div>
          <div id="lb-block"></div>
          <div class="tablewrap"><table><thead><tr><th>Name</th><th>Present</th><th>Half day</th><th>Leave</th><th>Attendance</th></tr></thead>
          <tbody>${rows.length ? rows.map((r) => `<tr>
            <td data-label="Name"><span class="nm">${esc(r.p.display_name)}</span><span class="sm">${esc(ROLE[r.p.role] || r.p.role)}${r.p.manager_name ? " · " + esc(r.p.manager_name) : ""}</span></td>
            <td data-label="Present">${r.vals.Present}</td><td data-label="Half day">${r.vals["Half day"]}</td><td data-label="Leave">${r.vals.Leave}</td>
            <td data-label="Attendance">${r.pct === null ? '<span class="muted">-</span>' : `<span class="pct ${r.pct >= 90 ? "hr-ok" : r.pct >= 75 ? "hr-warn" : "hr-bad"}">${r.pct}%</span>`}</td></tr>`).join("") : `<tr><td colspan="5"><div class="empty-state"><b>No people to show</b></div></td></tr>`}</tbody></table></div>`;
        loadLeave();
        $("#m-prev").addEventListener("click", () => shiftMonth(-1));
        $("#m-next").addEventListener("click", () => shiftMonth(1));
        $("#m-pick").addEventListener("change", (e) => { if (e.target.value) { st.date = e.target.value + "-01"; if (st.date > today) st.date = today; loadMonth().then(render); } });
      }
    }
    async function loadLeave() {
      const box = $("#lb-block"); if (!box) return;
      try {
        const rows = await call("leave_balance", { p_month: st.month });
        if (!rows.length) { box.innerHTML = ""; return; }
        box.innerHTML = `<div class="hr-leave"><div class="hr-leave-h"><b>Paid leave · ${esc(monthLabel(st.month))}</b><span>Half day uses 0.5 day, Leave uses 1 day</span></div>
          <div class="hr-leave-grid">${rows.map((r) => `<div class="hr-leave-item ${Number(r.over_units) > 0 ? "over" : ""}"><span class="nm">${esc(r.display_name)}</span>
            <div class="hr-leave-nums"><div><b>${Number(r.left_units)}</b><small>left</small></div><div><b>${Number(r.used)}</b><small>used</small></div><div><b>${Number(r.quota)}</b><small>allowance</small></div></div>
            ${Number(r.over_units) > 0 ? `<em>${Number(r.over_units)} day(s) over allowance</em>` : ""}</div>`).join("")}</div></div>`;
      } catch (_) { box.innerHTML = ""; }
    }
    function personCard(p) {
      const cur = eff(p.id, st.date);
      return `<article class="hr-card"><header><span class="av2">${esc((p.display_name || "?").charAt(0).toUpperCase())}</span><div><b>${esc(p.display_name)}</b><span>${esc(ROLE[p.role] || p.role)}${p.manager_name ? " · " + esc(p.manager_name) : ""}</span></div>
        <span class="hr-state ${TONE[cur] || "none"}">${cur || "-"}${cur && !st.recs[p.id + "|" + st.date] ? " · default" : ""}</span></header>
        <div class="seg-row" role="group" aria-label="Mark ${esc(p.display_name)}">${STATUSES.map((x) => `<button class="seg-btn ${TONE[x]} ${cur === x ? "on" : ""}" data-id="${esc(p.id)}" data-status="${x}" type="button" aria-pressed="${cur === x}">${x}</button>`).join("")}</div></article>`;
    }
    function shiftDay(n) { const d = new Date(st.date + "T00:00:00"); d.setDate(d.getDate() + n); const next = ymd(d); if (next > todayIST()) return; st.date = next; loadMonth().then(render).catch(() => toast("Could not load that date", true)); }
    function shiftMonth(n) { const next = addMonths(st.month, n); if (next > monthStart(todayIST())) return; st.date = next; loadMonth().then(render).catch(() => toast("Could not load that month", true)); }
    async function markOne(id, status) { return markMany([id], status); }
    async function markMany(ids, status) {
      if (!ids.length) return;
      const prev = ids.map((id) => [id, st.recs[id + "|" + st.date]]);
      ids.forEach((id) => (st.recs[id + "|" + st.date] = status)); render();
      try { await call("attendance_mark", { p_date: st.date, p_items: ids.map((id) => ({ staff_id: id, status })) }); toast(ids.length === 1 ? `Marked ${status}` : `Marked ${ids.length} as ${status}`); }
      catch (e) { prev.forEach(([id, v]) => { if (v) st.recs[id + "|" + st.date] = v; else delete st.recs[id + "|" + st.date]; }); render(); toast(e.forbidden ? "You can only mark your own reportees." : "Could not save. Please try again.", true); }
    }
    app.addEventListener("click", (e) => { const t = e.target.closest("[data-tab]"); if (!t) return; st.tab = t.dataset.tab; $$(".hr-tabs .tab").forEach((b) => b.classList.toggle("on", b === t)); render(); });
    init();
  }

  /* ============ SALARY (admin) ============ */
  async function salaryPage() {
    const s = await guard("salary", ["admin"]); if (!s) return;
    const app = $("#app");
    const st = { month: monthStart(todayIST()), rows: [], busy: false };
    app.innerHTML = `
      <div class="page-head"><div><h1>Salary</h1><p>Set monthly salaries and revisions. Days are paid as Present unless attendance was changed. Estimate only.</p></div></div>
      <div class="hr-datebar"><button class="btn-icon" id="s-prev" type="button" aria-label="Previous month">${ICON.left}</button>
        <label class="hr-date"><span id="s-label"></span><input type="month" id="s-pick" aria-label="Choose month"></label>
        <button class="btn-icon" id="s-next" type="button" aria-label="Next month">${ICON.right}</button></div>
      <div class="hr-kpis" id="kpis"></div>
      <div class="tablewrap"><table><thead><tr><th>Employee</th><th>Monthly salary</th><th>Effective from</th><th>Leave allowance</th><th>Leave used</th><th>Deduction</th><th>Estimated pay</th><th>Actions</th></tr></thead><tbody id="sal-rows"></tbody></table></div>
      <dialog id="rdlg" aria-labelledby="rd-title"><form id="rform" novalidate>
        <div class="dlg-head"><span class="dlg-ic"><i>${ICON.edit}</i></span><div class="dlg-title"><h2 id="rd-title">Revise salary</h2><p id="rd-sub"></p></div><button class="x" id="rd-x" type="button" aria-label="Close">${ICON.close}</button></div>
        <div class="dlg-body">
          <div class="two">
            <div class="field"><label for="r-amount">New monthly salary (₹)</label><input id="r-amount" type="number" min="0" step="100" inputmode="decimal" required><small class="err" id="r-amount-err"></small></div>
            <div class="field"><label for="r-date">Effective from</label><input id="r-date" type="date" required><small class="err" id="r-date-err"></small></div>
          </div>
          <div class="field"><label for="r-reason">Reason <em>(optional)</em></label><textarea id="r-reason" rows="3" maxlength="300" placeholder="e.g. Annual revision, promotion"></textarea></div>
          <p class="alert" id="r-err" role="alert" hidden></p>
        </div>
        <div class="dlg-foot"><button class="btn btn-out" id="r-cancel" type="button">Cancel</button><button class="btn btn-navy" id="r-save" type="submit"><span class="label">Save revision</span></button></div>
      </form></dialog>
      <dialog id="qdlg" class="small" aria-labelledby="q-title"><form id="qform" novalidate><div class="dlg-head"><span class="dlg-ic"><i>${ICON.calendar}</i></span><div class="dlg-title"><h2 id="q-title">Paid leave allowance</h2><p id="q-sub"></p></div><button class="x" id="q-x" type="button" aria-label="Close">${ICON.close}</button></div>
        <div class="dlg-body"><div class="field"><label for="q-amount">Paid leave days per month</label><input id="q-amount" type="number" min="0" max="31" step="0.5" inputmode="decimal"></div>
        <p class="muted" style="margin:0 0 8px">Leave beyond this allowance is deducted from salary. Half day uses 0.5 day.</p><p class="alert" id="q-err" role="alert" hidden></p></div>
        <div class="dlg-foot"><button class="btn btn-out" id="q-cancel" type="button">Cancel</button><button class="btn btn-navy" type="submit">Save allowance</button></div></form></dialog>
      <dialog id="hdlg" aria-labelledby="hd-title"><div class="dlg-head"><span class="dlg-ic"><i>${ICON.history}</i></span><div class="dlg-title"><h2 id="hd-title">Salary history</h2><p id="hd-sub"></p></div><button class="x" id="hd-x" type="button" aria-label="Close">${ICON.close}</button></div>
        <div class="dlg-body" id="hd-body"></div><div class="dlg-foot"><button class="btn btn-out" id="hd-close" type="button">Close</button></div></dialog>`;
    const [y, m] = st.month.split("-").map(Number);
    $("#s-label").textContent = monthLabel(st.month); $("#s-pick").value = st.month.slice(0, 7);
    $("#s-prev").addEventListener("click", () => { st.month = addMonths(st.month, -1); load(); });
    $("#s-next").addEventListener("click", () => { const n = addMonths(st.month, 1); if (n <= monthStart(todayIST())) { st.month = n; load(); } });
    $("#s-pick").addEventListener("change", (e) => { if (e.target.value) { st.month = e.target.value + "-01"; load(); } });

    async function load() {
      $("#s-label").textContent = monthLabel(st.month); $("#s-pick").value = st.month.slice(0, 7);
      $("#s-next").disabled = st.month >= monthStart(todayIST());
      $("#sal-rows").innerHTML = Array.from({ length: 4 }, () => `<tr><td><span class="sk"></span></td><td><span class="sk w60"></span></td><td><span class="sk"></span></td><td><span class="sk w40"></span></td><td><span class="sk"></span></td><td><span class="sk"></span></td></tr>`).join("");
      try { st.rows = await call("salary_summary", { p_month: st.month }); render(); }
      catch (e) { $("#sal-rows").innerHTML = `<tr><td colspan="6"><div class="empty-state"><span class="es-ic">${ICON.alert}</span><b>Could not load salaries</b><span>Please refresh the page.</span></div></td></tr>`; }
    }
    function pay(r) { return r.monthly_salary == null ? null : Number(r.net_pay); }
    function render() {
      const total = st.rows.reduce((a, r) => a + (pay(r) || 0), 0);
      const notSet = st.rows.filter((r) => r.monthly_salary == null).length;
      const revised = st.rows.filter((r) => r.effective_from && r.effective_from.slice(0, 7) === st.month.slice(0, 7)).length;
      $("#kpis").innerHTML = `<div class="hr-kpi"><span>Employees</span><b>${st.rows.length}</b></div><div class="hr-kpi"><span>Estimated payroll</span><b>${money(total)}</b></div><div class="hr-kpi ${notSet ? "warn" : ""}"><span>Salary not set</span><b>${notSet}</b></div><div class="hr-kpi"><span>Revised this month</span><b>${revised}</b></div>`;
      $("#sal-rows").innerHTML = st.rows.length ? st.rows.map((r, i) => `<tr>
        <td data-label="Employee"><span class="nm">${esc(r.display_name)}</span><span class="sm">${esc(ROLE[r.role] || r.role)}</span></td>
        <td data-label="Monthly salary">${r.monthly_salary == null ? '<span class="pill Off">Not set</span>' : `<b>${money(r.monthly_salary)}</b>`}</td>
        <td data-label="Effective from">${r.effective_from ? esc(new Date(r.effective_from + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })) : '<span class="muted">-</span>'}</td>
        <td data-label="Leave allowance">${Number(r.quota || 0)} day(s)</td>
        <td data-label="Leave used">${Number(r.used || 0)} day(s)${Number(r.over_units) > 0 ? ` <span class="pill Unread">${Number(r.over_units)} over</span>` : ""}</td>
        <td data-label="Deduction">${Number(r.deduction) > 0 ? `<span class="neg">-${money(r.deduction)}</span>` : '<span class="muted">None</span>'}</td>
        <td data-label="Estimated pay"><b>${pay(r) == null ? '<span class="muted">-</span>' : money(pay(r))}</b></td>
        <td data-label="Actions" class="hr-acts"><button class="btn btn-sm btn-navy" data-rev="${i}" type="button">${ICON.edit}Revise</button><button class="btn btn-sm btn-ghost" data-quo="${i}" type="button">Leave allowance</button><button class="btn btn-sm btn-ghost" data-his="${i}" type="button">${ICON.history}History</button></td></tr>`).join("")
        : `<tr><td colspan="6"><div class="empty-state"><span class="es-ic">${ICON.wallet}</span><b>No employees yet</b><span>Add staff from the Staff page first.</span></div></td></tr>`;
    }
    $("#sal-rows").addEventListener("click", (e) => {
      const rv = e.target.closest("[data-rev]"), hs = e.target.closest("[data-his]"), qo = e.target.closest("[data-quo]");
      if (rv) openRevise(st.rows[+rv.dataset.rev]); if (hs) openHistory(st.rows[+hs.dataset.his]); if (qo) openQuota(st.rows[+qo.dataset.quo]);
    });
    const rd = $("#rdlg"), rf = $("#rform"); let cur = null;
    function openRevise(r) {
      cur = r; rf.reset(); $("#r-err").hidden = true; $("#r-amount-err").textContent = ""; $("#r-date-err").textContent = "";
      $("#rd-sub").textContent = `${r.display_name} · current ${r.monthly_salary == null ? "not set" : money(r.monthly_salary)}`;
      const nm = addMonths(st.month, 1); $("#r-date").value = nm; $("#r-date").min = st.month; $("#r-amount").value = r.monthly_salary ?? "";
      rd.showModal(); $("#r-amount").focus();
    }
    $("#rd-x").addEventListener("click", () => closeDlg(rd)); $("#r-cancel").addEventListener("click", () => closeDlg(rd));
    rf.addEventListener("submit", async (e) => {
      e.preventDefault(); if (st.busy || !cur) return;
      const amt = Number($("#r-amount").value), date = $("#r-date").value;
      $("#r-amount-err").textContent = ""; $("#r-date-err").textContent = "";
      if (!$("#r-amount").value || !(amt >= 0)) { $("#r-amount-err").textContent = "Enter the monthly salary."; return; }
      if (!date) { $("#r-date-err").textContent = "Choose the date this starts."; return; }
      st.busy = true; $("#r-save").disabled = true;
      try { await call("salary_revise", { p_staff: cur.staff_id, p_amount: amt, p_effective: date, p_reason: $("#r-reason").value.trim() }); closeDlg(rd); toast("Salary revision saved"); load(); }
      catch (err) { if (!err.unauthorized) { $("#r-err").textContent = err.forbidden ? "Only admins can revise salaries." : "Could not save the revision. Please try again."; $("#r-err").hidden = false; } }
      st.busy = false; $("#r-save").disabled = false;
    });
    const hd = $("#hdlg");
    async function openHistory(r) {
      $("#hd-sub").textContent = r.display_name; $("#hd-body").innerHTML = `<div class="hr-loading"><span class="sk"></span><span class="sk w60"></span></div>`; hd.showModal();
      try {
        const rows = await call("salary_history", { p_staff: r.staff_id });
        $("#hd-body").innerHTML = rows.length ? `<ol class="hr-timeline">${rows.map((h) => `<li><div><b>${money(h.monthly_salary)}</b><span>from ${esc(new Date(h.effective_from + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }))}</span></div><p>${h.reason ? esc(h.reason) : '<span class="muted">No reason given</span>'}</p><small>Set by ${esc(h.set_by_name || "admin")} on ${esc(new Date(h.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }))}</small></li>`).join("")}</ol>` : `<div class="empty-state"><span class="es-ic">${ICON.history}</span><b>No revisions yet</b><span>Set a salary to start the history.</span></div>`;
      } catch (_) { $("#hd-body").innerHTML = `<p class="alert">Could not load the history.</p>`; }
    }
    $("#hd-x").addEventListener("click", () => closeDlg(hd)); $("#hd-close").addEventListener("click", () => closeDlg(hd));
    const qd = $("#qdlg"), qf = $("#qform"); let qcur = null;
    function openQuota(r) {
      qcur = r; $("#q-amount").value = Number(r.quota || 0); $("#q-err").hidden = true;
      $("#q-sub").textContent = `${r.display_name} · paid leave days per month`; qd.showModal(); $("#q-amount").focus();
    }
    $("#q-x").addEventListener("click", () => closeDlg(qd)); $("#q-cancel").addEventListener("click", () => closeDlg(qd));
    qf.addEventListener("submit", async (e) => {
      e.preventDefault(); if (!qcur) return;
      const v = Number($("#q-amount").value);
      if (!$("#q-amount").value || v < 0 || v > 31 || (v * 2) !== Math.floor(v * 2)) { $("#q-err").textContent = "Enter a number of days from 0 to 31, in half-day steps."; $("#q-err").hidden = false; return; }
      try { await call("leave_quota_set", { p_staff: qcur.staff_id, p_quota: v }); closeDlg(qd); toast("Leave allowance saved"); load(); }
      catch (err) { if (!err.unauthorized) { $("#q-err").textContent = "Could not save. Please try again."; $("#q-err").hidden = false; } }
    });
    load();
  }

  const page = document.body.dataset.page;
  if (page === "attendance") attendancePage();
  if (page === "salary") salaryPage();
})();
