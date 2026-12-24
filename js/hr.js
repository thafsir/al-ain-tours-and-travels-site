/* Attendance and salary pages. Self-contained: uses the same sign-in token as the rest of the admin portal. */
(() => {
  "use strict";
  const cfg = window.AL_AIN_CONFIG || {};
  const KEY = "alain_admin";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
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
  const P = (d) =>
    `<svg class="ic-b" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    inbox: P(
      '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
    ),
    users: P(
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    ),
    shield: P('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
    list: P('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    calendar: P(
      '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    ),
    wallet: P(
      '<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 13h2M2 10h20"/>',
    ),
    check: P('<path d="M20 6 9 17l-5-5"/>'),
    close: P('<path d="M18 6 6 18M6 6l12 12"/>'),
    plus: P('<path d="M12 5v14M5 12h14"/>'),
    edit: P('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    history: P(
      '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
    ),
    left: P('<path d="M15 18l-6-6 6-6"/>'),
    right: P('<path d="M9 18l6-6-6-6"/>'),
    user: P(
      '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    ),
    key: P(
      '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M16 7l3 3M14 9l2 2"/>',
    ),
    camera: P(
      '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    ),
    logout: P(
      '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    ),
    alert: P(
      '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
    ),
    globe: P(
      '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    ),
  };
  const STATUSES = ["Present", "Half day", "Leave"];
  const TONE = {
    Present: "hr-ok",
    "Half day": "hr-warn",
    Absent: "hr-bad",
    Leave: "hr-info",
    Holiday: "hr-violet",
    "Week off": "hr-grey",
  };
  const money = (n) =>
    "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
  const ymd = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const todayIST = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
      new Date(),
    );
  const toast = (msg, bad) => {
    let t = $(".toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "toast";
      t.setAttribute("role", "status");
      document.body.appendChild(t);
    }
    t.innerHTML = `<span class="t-ic">${bad ? ICON.alert : ICON.check}</span><span></span>`;
    t.lastChild.textContent = msg;
    t.classList.toggle("err", !!bad);
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("show"), 3200);
  };
  const closeDlg = (d) => {
    if (!d || !d.open) return;
    d.classList.add("closing");
    setTimeout(() => {
      d.classList.remove("closing");
      if (d.open) d.close();
    }, 200);
  };
  const session = {
    get() {
      try {
        return JSON.parse(sessionStorage.getItem(KEY) || "null");
      } catch (_) {
        return null;
      }
    },
    set(v) {
      try {
        sessionStorage.setItem(KEY, JSON.stringify(v));
      } catch (_) {
        /* blocked */
      }
    },
    clear() {
      try {
        sessionStorage.removeItem(KEY);
      } catch (_) {
        /* ignore */
      }
    },
  };
  async function rpc(name, args) {
    let res;
    try {
      res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        },
        body: JSON.stringify(args),
      });
    } catch (_) {
      const e = new Error("network");
      e.network = true;
      throw e;
    }
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      /* empty */
    }
    if (!res.ok) {
      const msg = (data && data.message) || "";
      const e = new Error(msg || "status " + res.status);
      e.code = data && data.code;
      e.unauthorized = data && data.code === "28000";
      e.forbidden = data && data.code === "42501";
      throw e;
    }
    return data;
  }
  async function call(name, args = {}) {
    const s = session.get();
    try {
      return await rpc(name, { p_token: s && s.token, ...args });
    } catch (e) {
      if (e.unauthorized) {
        session.clear();
        location.replace("../session-expired/");
      }
      throw e;
    }
  }
  const NAV = [
    {
      href: "../enquiries/",
      label: "Enquiries",
      icon: "inbox",
      roles: ["admin", "manager", "staff"],
      id: "enquiries",
    },
    {
      href: "../wu-customers/",
      label: "WU Customers",
      icon: "users",
      roles: ["admin", "manager", "staff"],
      id: "wu-customers",
    },
    {
      href: "../staff/",
      label: "Staff",
      icon: "shield",
      roles: ["admin", "manager"],
      id: "staff",
    },
    {
      href: "../attendance/",
      label: "Attendance",
      icon: "calendar",
      roles: ["admin", "manager", "staff"],
      id: "attendance",
    },
    {
      href: "../salary/",
      label: "Salary",
      icon: "wallet",
      roles: ["admin"],
      id: "salary",
    },
    {
      href: "../payslips/",
      label: "Payslips",
      icon: "wallet",
      roles: ["admin", "manager", "staff"],
      id: "payslips",
    },
    {
      href: "../activity/",
      label: "Activity",
      icon: "list",
      roles: ["admin"],
      id: "activity",
    },
  ];
  const ROLE = { admin: "Admin", manager: "Manager", staff: "Staff" };
  function renderShell(s, page) {
    const side = $(".side");
    if (!side) return;
    side.innerHTML = `<a class="side-logo" href="../enquiries/" aria-label="Al Ain Tours &amp; Travels admin"><img src="../public/images/logo.png" alt="Al Ain Tours &amp; Travels" width="78" height="52"></a>
      <nav class="side-nav" aria-label="Admin">${NAV.filter((n) =>
        n.roles.includes(s.role),
      )
        .map(
          (n) =>
            `<a href="${n.href}" ${n.id === page ? 'class="on" aria-current="page"' : ""}>${ICON[n.icon]}${n.id === "staff" && s.role === "manager" ? "My team" : n.label}</a>`,
        )
        .join("")}</nav>
      <div class="side-foot"><a class="me me-link" href="../profile/" aria-label="Open my profile"><span class="av">${(() => {
        const ph = sessionStorage.getItem("alain_avatar");
        return ph
          ? `<img src="${ph}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">`
          : esc((s.name || "?").trim().charAt(0).toUpperCase());
      })()}</span><div><b>${esc(s.name)}</b><small>${esc(ROLE[s.role] || s.role)}</small></div></a>
      <button class="btn btn-sm btn-out" data-logout type="button">${ICON.logout}Logout</button></div>`;
    $("[data-logout]", side).addEventListener("click", async () => {
      try {
        await rpc("admin_logout", { p_token: s.token });
      } catch (_) {
        /* ignore */
      }
      session.clear();
      location.replace("../login/");
    });
  }
  async function guard(page, roles) {
    const s = session.get();
    if (!s || !s.token) {
      location.replace("../login/");
      return null;
    }
    try {
      const v = await rpc("admin_verify", { p_token: s.token });
      if (!v || !v.ok) {
        session.clear();
        location.replace("../session-expired/");
        return null;
      }
      Object.assign(s, { name: v.name, role: v.role });
      session.set(s);
    } catch (_) {
      $("#app").innerHTML =
        `<div class="empty-state"><span class="es-ic">${ICON.alert}</span><b>Could not verify your session</b><span>Check your connection and <a class="inline" href="">try again</a>.</span></div>`;
      return null;
    }
    if (roles && !roles.includes(s.role)) {
      location.replace("../enquiries/");
      return null;
    }
    document.body.classList.remove("gate");
    renderShell(s, page);
    return s;
  }
  const monthStart = (iso) => iso.slice(0, 7) + "-01";
  const daysIn = (iso) => {
    const [y, m] = iso.split("-").map(Number);
    return new Date(y, m, 0).getDate();
  };
  const addMonths = (iso, n) => {
    const [y, m] = iso.split("-").map(Number);
    const d = new Date(y, m - 1 + n, 1);
    return ymd(d).slice(0, 7) + "-01";
  };
  const dayLabel = (iso) =>
    new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const monthLabel = (iso) =>
    new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });

  /* ============ ATTENDANCE ============ */
  async function attendancePage() {
    const s = await guard("attendance");
    if (!s) return;
    const app = $("#app");
    const canMark = true;
    const st = {
      date: todayIST(),
      tab: "daily",
      people: [],
      month: null,
      recs: {},
    };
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
        st.recs = {};
        rows.forEach(
          (r) => (st.recs[r.staff_id + "|" + r.work_date] = r.status),
        );
        st.loadedMonth = st.month;
      }
    }
    async function init() {
      view.innerHTML = `<div class="hr-loading"><span class="sk"></span><span class="sk w60"></span><span class="sk"></span></div>`;
      try {
        st.people = await call("hr_people");
        await loadMonth();
      } catch (e) {
        view.innerHTML = `<div class="empty-state"><span class="es-ic">${ICON.alert}</span><b>Could not load attendance</b><span>Please refresh the page.</span></div>`;
        return;
      }
      render();
    }
    // Everyone is Present by default. A manager only saves a change (Absent, Half day, Leave, Holiday, Week off).
    const eff = (id, d) =>
      st.recs[id + "|" + d] || (d <= todayIST() ? "Present" : "");
    function counts() {
      const c = Object.fromEntries(STATUSES.map((x) => [x, 0]));
      st.people.forEach((p) => {
        const v = eff(p.id, st.date);
        if (v) c[v]++;
      });
      return c;
    }
    function render() {
      const today = todayIST(),
        isToday = st.date === today;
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
        $("#d-pick").addEventListener("change", (e) => {
          if (e.target.value && e.target.value <= today) {
            st.date = e.target.value;
            loadMonth()
              .then(render)
              .catch(() => toast("Could not load that date", true));
          }
        });
        $$(".hr-list .seg-btn").forEach((b) =>
          b.addEventListener("click", () =>
            markOne(b.dataset.id, b.dataset.status),
          ),
        );
      } else {
        const elapsed =
          st.month === monthStart(today)
            ? Number(today.slice(8, 10))
            : daysIn(st.month);
        const totalDays = st.month > monthStart(today) ? 0 : elapsed;
        const rows = st.people.map((p) => {
          const vals = Object.fromEntries(STATUSES.map((x) => [x, 0]));
          for (let d = 1; d <= daysIn(st.month); d++) {
            const ds = st.month.slice(0, 8) + String(d).padStart(2, "0");
            const v = eff(p.id, ds);
            if (v) vals[v]++;
          }
          const marked = Object.values(vals).reduce((a, b) => a + b, 0);
          const payable = vals.Present + vals.Leave + vals["Half day"] * 0.5;
          return {
            p,
            vals,
            marked,
            unmarked: Math.max(0, totalDays - marked),
            pct: totalDays ? Math.round((payable / totalDays) * 100) : null,
          };
        });
        view.innerHTML = `
          <div class="hr-datebar">
            <button class="btn-icon" id="m-prev" type="button" aria-label="Previous month">${ICON.left}</button>
            <label class="hr-date"><span>${esc(monthLabel(st.month))}</span><input type="month" id="m-pick" value="${st.month.slice(0, 7)}" aria-label="Choose month"></label>
            <button class="btn-icon" id="m-next" type="button" aria-label="Next month" ${st.month >= monthStart(today) ? "disabled" : ""}>${ICON.right}</button>
          </div>
          <div id="lb-block"></div>
          <div class="tablewrap"><table><thead><tr><th>Name</th><th>Present</th><th>Half day</th><th>Leave</th><th>Attendance</th></tr></thead>
          <tbody>${
            rows.length
              ? rows
                  .map(
                    (r) => `<tr>
            <td data-label="Name"><span class="nm">${esc(r.p.display_name)}</span><span class="sm">${esc(ROLE[r.p.role] || r.p.role)}${r.p.manager_name ? " · " + esc(r.p.manager_name) : ""}</span></td>
            <td data-label="Present">${r.vals.Present}</td><td data-label="Half day">${r.vals["Half day"]}</td><td data-label="Leave">${r.vals.Leave}</td>
            <td data-label="Attendance">${r.pct === null ? '<span class="muted">-</span>' : `<span class="pct ${r.pct >= 90 ? "hr-ok" : r.pct >= 75 ? "hr-warn" : "hr-bad"}">${r.pct}%</span>`}</td></tr>`,
                  )
                  .join("")
              : `<tr><td colspan="5"><div class="empty-state"><b>No people to show</b></div></td></tr>`
          }</tbody></table></div>`;
        loadLeave();
        $("#m-prev").addEventListener("click", () => shiftMonth(-1));
        $("#m-next").addEventListener("click", () => shiftMonth(1));
        $("#m-pick").addEventListener("change", (e) => {
          if (e.target.value) {
            st.date = e.target.value + "-01";
            if (st.date > today) st.date = today;
            loadMonth().then(render);
          }
        });
      }
    }
    async function loadLeave() {
      const box = $("#lb-block");
      if (!box) return;
      try {
        const rows = await call("leave_balance", { p_month: st.month });
        if (!rows.length) {
          box.innerHTML = "";
          return;
        }
        box.innerHTML = `<div class="hr-leave"><div class="hr-leave-h"><b>Paid leave · ${esc(monthLabel(st.month))}</b><span>Half day uses 0.5 day, Leave uses 1 day</span></div>
          <div class="hr-leave-grid">${rows
            .map(
              (
                r,
              ) => `<div class="hr-leave-item ${Number(r.over_units) > 0 ? "over" : ""}"><span class="nm">${esc(r.display_name)}</span>
            <div class="hr-leave-nums"><div><b>${Number(r.left_units)}</b><small>left</small></div><div><b>${Number(r.used)}</b><small>used</small></div><div><b>${Number(r.quota)}</b><small>allowance</small></div></div>
            ${Number(r.over_units) > 0 ? `<em>${Number(r.over_units)} day(s) over allowance</em>` : ""}</div>`,
            )
            .join("")}</div></div>`;
      } catch (_) {
        box.innerHTML = "";
      }
    }
    function personCard(p) {
      const cur = eff(p.id, st.date);
      return `<article class="hr-card"><header><span class="av2">${esc((p.display_name || "?").charAt(0).toUpperCase())}</span><div><b>${esc(p.display_name)}</b><span>${esc(ROLE[p.role] || p.role)}${p.manager_name ? " · " + esc(p.manager_name) : ""}</span></div>
        <span class="hr-state ${TONE[cur] || "none"}">${cur || "-"}${cur && !st.recs[p.id + "|" + st.date] ? " · default" : ""}</span></header>
        <div class="seg-row" role="group" aria-label="Mark ${esc(p.display_name)}">${STATUSES.map((x) => `<button class="seg-btn ${TONE[x]} ${cur === x ? "on" : ""}" data-id="${esc(p.id)}" data-status="${x}" type="button" aria-pressed="${cur === x}">${x}</button>`).join("")}</div></article>`;
    }
    function shiftDay(n) {
      const d = new Date(st.date + "T00:00:00");
      d.setDate(d.getDate() + n);
      const next = ymd(d);
      if (next > todayIST()) return;
      st.date = next;
      loadMonth()
        .then(render)
        .catch(() => toast("Could not load that date", true));
    }
    function shiftMonth(n) {
      const next = addMonths(st.month, n);
      if (next > monthStart(todayIST())) return;
      st.date = next;
      loadMonth()
        .then(render)
        .catch(() => toast("Could not load that month", true));
    }
    async function markOne(id, status) {
      return markMany([id], status);
    }
    async function markMany(ids, status) {
      if (!ids.length) return;
      const prev = ids.map((id) => [id, st.recs[id + "|" + st.date]]);
      ids.forEach((id) => (st.recs[id + "|" + st.date] = status));
      render();
      try {
        await call("attendance_mark", {
          p_date: st.date,
          p_items: ids.map((id) => ({ staff_id: id, status })),
        });
        toast(
          ids.length === 1
            ? `Marked ${status}`
            : `Marked ${ids.length} as ${status}`,
        );
      } catch (e) {
        prev.forEach(([id, v]) => {
          if (v) st.recs[id + "|" + st.date] = v;
          else delete st.recs[id + "|" + st.date];
        });
        render();
        toast(
          e.forbidden
            ? "You can only mark your own reportees."
            : "Could not save. Please try again.",
          true,
        );
      }
    }
    app.addEventListener("click", (e) => {
      const t = e.target.closest("[data-tab]");
      if (!t) return;
      st.tab = t.dataset.tab;
      $$(".hr-tabs .tab").forEach((b) => b.classList.toggle("on", b === t));
      render();
    });
    init();
  }

  /* ============ PAY & PAYSLIPS ============ */
  const inr = (n) =>
    "₹" +
    Number(n || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const dShort = (iso) =>
    new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  const cycleText = (ps, pe) => `${dShort(ps)} to ${dShort(pe)}`;
  const monthOfIso = (iso) =>
    new Date(iso + "T00:00:00").toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
    });

  /* Payslip document (Karnataka government-style structure). Self-contained HTML: download it or print to PDF. */
  function payslipDoc(p) {
    const snap = p.snapshot || {},
      cfg = snap.cfg || {};
    const earnings = [
      ["Basic pay", snap.basic],
      ["Dearness allowance (DA)", snap.da],
      ["House rent allowance (HRA)", snap.hra],
      ["Special allowance", snap.special],
    ];
    const deductions = [];
    if (Number(snap.leave_deduction) > 0)
      deductions.push([
        `Leave beyond allowance: ${snap.over} day(s) at ${inr(snap.day_rate)} per day`,
        snap.leave_deduction,
      ]);
    else deductions.push(["No deductions this period", 0]);
    const row = ([a, b]) =>
      `<tr><td>${esc(a)}</td><td class="r">${inr(b)}</td></tr>`;
    const totalEarn = earnings.reduce((a, x) => a + Number(x[1] || 0), 0);
    const totalDed = deductions.reduce((a, x) => a + Number(x[1] || 0), 0);
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Payslip ${esc(p.display_name)} ${esc(p.cycle_end)}</title>
<style>body{font-family:Arial,Helvetica,sans-serif;color:#161a3a;margin:0;padding:28px;background:#fff}.wrap{max-width:760px;margin:auto;border:1px solid #d9deef;border-radius:10px;padding:26px}
h1{font-size:20px;margin:0 0 2px;color:#14187a}.sub{color:#5a607f;font-size:13px}.head{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #14187a;padding-bottom:14px;margin-bottom:16px}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px;font-size:13px;margin-bottom:18px}.meta b{color:#5a607f;font-weight:600}
table{width:100%;border-collapse:collapse;font-size:14px}th{text-align:left;background:#f1f3fb;padding:8px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#5a607f}
td{padding:8px;border-bottom:1px solid #eef0fa}.r{text-align:right;white-space:nowrap}.tot td{font-weight:700;border-top:2px solid #161a3a}
.net{margin-top:18px;background:#14187a;color:#fff;border-radius:10px;padding:16px 18px;display:flex;justify-content:space-between;align-items:center}.net b{font-size:22px}
.note{font-size:11px;color:#5a607f;margin-top:14px;line-height:1.5}@media print{body{padding:0}.wrap{border:0}}</style></head><body><div class="wrap">
<div class="head"><div><h1>Al Ain Tours &amp; Travels</h1><div class="sub">Baby Complex, opposite NSB School, Deralakatte, Mangalore 575018</div></div><div style="text-align:right"><b>PAYSLIP</b><div class="sub">${esc(monthOfIso(p.cycle_end))}</div></div></div>
<div class="meta"><div><b>Employee</b> ${esc(p.display_name)}</div><div><b>Designation</b> ${esc(ROLE[p.role] || p.role)}</div>
<div><b>Pay period</b> ${esc(cycleText(p.period_start, p.period_end))}</div><div><b>Paid on</b> ${esc(dShort(String(p.paid_at).slice(0, 10)))}</div>
<div><b>Gross salary (monthly)</b> ${inr(snap.gross)}</div><div><b>Paid days</b> ${esc(snap.days)} days in period, ${esc(snap.used)} leave day(s) used of ${esc(snap.quota)} allowed</div></div>
<table><thead><tr><th>Earnings</th><th class="r">Amount</th></tr></thead><tbody>${earnings.map(row).join("")}<tr class="tot"><td>Total earnings</td><td class="r">${inr(totalEarn)}</td></tr></tbody></table>
<table style="margin-top:14px"><thead><tr><th>Deductions</th><th class="r">Amount</th></tr></thead><tbody>${deductions.map(row).join("")}<tr class="tot"><td>Total deductions</td><td class="r">${inr(totalDed)}</td></tr></tbody></table>
<div class="net"><span>Net pay</span><b>${inr(p.net_pay)}</b></div>
<div class="note">Paid by ${esc(p.paid_by_name || "Al Ain Tours & Travels")}. One day = monthly salary / 30.5; a half day = half of that. Only leave beyond the monthly allowance is deducted. This is a computer-generated payslip.</div>
</div></body></html>`;
  }
  function downloadPayslip(p) {
    const blob = new Blob([payslipDoc(p)], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `payslip-${String(p.display_name)
      .replace(/[^a-z0-9]+/gi, "-")
      .toLowerCase()}-${String(p.cycle_end).slice(0, 7)}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function printPayslip(p) {
    const w = window.open("", "_blank");
    if (!w) return toast("Allow pop-ups to print the payslip", true);
    w.document.open();
    w.document.write(
      payslipDoc(p) +
        "<script>window.onload=function(){setTimeout(function(){window.print()},200)}<\/script>",
    );
    w.document.close();
  }
  function viewPayslip(p) {
    const dlg = $("#pdlg");
    if (!dlg) return;
    $("#p-title").textContent = p.display_name;
    $("#p-sub").textContent =
      `Pay period ${cycleText(p.period_start, p.period_end)} · Net ${inr(p.net_pay)}`;
    $("#p-frame").srcdoc = payslipDoc(p);
    $("#p-dl").onclick = () => downloadPayslip(p);
    $("#p-pr").onclick = () => printPayslip(p);
    dlg.showModal();
  }
  const PAYSLIP_DLG = `<dialog id="pdlg" aria-labelledby="p-title" class="wide"><div class="dlg-head"><span class="dlg-ic"><i>${ICON.wallet}</i></span><div class="dlg-title"><h2 id="p-title">Payslip</h2><p id="p-sub"></p></div><button class="x" id="p-x" type="button" aria-label="Close">${ICON.close}</button></div>
    <div class="dlg-body pslip-body"><iframe id="p-frame" title="Payslip" class="pslip-frame"></iframe></div>
    <div class="dlg-foot"><button class="btn btn-out" id="p-close" type="button">Close</button><button class="btn btn-ghost" id="p-pr" type="button">Print / Save as PDF</button><button class="btn btn-navy" id="p-dl" type="button">${ICON.check}Download payslip</button></div></dialog>`;
  const wireDialog = (id, closeIds) => {
    const d = $(id);
    closeIds.forEach((c) => {
      const b = $(c);
      if (b) b.addEventListener("click", () => closeDlg(d));
    });
    return d;
  };

  /* ---- Salary & pay (admin) ---- */
  async function salaryPage() {
    const s = await guard("salary", ["admin"]);
    if (!s) return;
    const app = $("#app");
    const st = {
      month: monthStart(todayIST()),
      data: null,
      cfg: null,
      busy: false,
    };
    app.innerHTML = `
      <div class="page-head"><div><h1>Salary &amp; pay</h1><p>Pay each person's salary inside the pay window. Payslips are stored once paid.</p></div>
        <div class="head-actions"><button class="btn btn-ghost" id="s-settings" type="button">${ICON.edit}Pay settings</button></div></div>
      <div class="hr-datebar"><button class="btn-icon" id="s-prev" type="button" aria-label="Previous cycle">${ICON.left}</button>
        <label class="hr-date"><span id="s-label"></span><input type="month" id="s-pick" aria-label="Choose pay month"></label>
        <button class="btn-icon" id="s-next" type="button" aria-label="Next cycle">${ICON.right}</button></div>
      <div id="s-window" class="hr-window"></div>
      <div class="hr-kpis" id="kpis"></div>
      <div class="tablewrap"><table><thead><tr><th>Employee</th><th>Gross</th><th>Leave deduction</th><th>Net pay</th><th>Status</th><th>Action</th></tr></thead><tbody id="sal-rows"></tbody></table></div>
      <dialog id="cdlg" class="small" aria-labelledby="c-title"><div class="dlg-head"><span class="dlg-ic"><i>${ICON.wallet}</i></span><div class="dlg-title"><h2 id="c-title">Confirm payment</h2><p id="c-sub"></p></div><button class="x" id="c-x" type="button" aria-label="Close">${ICON.close}</button></div>
        <div class="dlg-body"><p id="c-body" style="margin:0"></p><p class="alert" id="c-err" role="alert" hidden></p></div>
        <div class="dlg-foot"><button class="btn btn-out" id="c-cancel" type="button">Cancel</button><button class="btn btn-red" id="c-ok" type="button"><span class="label">Confirm and pay</span></button></div></dialog>
      <dialog id="setdlg" aria-labelledby="set-title"><form id="setform" novalidate><div class="dlg-head"><span class="dlg-ic"><i>${ICON.edit}</i></span><div class="dlg-title"><h2 id="set-title">Pay settings</h2><p>Pay window and salary structure. Applies to future payments.</p></div><button class="x" id="set-x" type="button" aria-label="Close">${ICON.close}</button></div>
        <div class="dlg-body"><div class="fsec"><h4>Pay window</h4><div class="two">
          <div class="field"><label for="g-cycle">Cycle ends on day</label><input id="g-cycle" type="number" min="1" max="28"></div>
          <div class="field"><label for="g-open">Pay window opens on day</label><input id="g-open" type="number" min="1" max="31"></div>
          <div class="field"><label for="g-close">Pay window closes on day</label><input id="g-close" type="number" min="1" max="31"></div></div></div>
          <div class="fsec"><h4>Salary structure (% of earned salary)</h4><div class="two">
          <div class="field"><label for="g-basic">Basic pay %</label><input id="g-basic" type="number" min="0" max="100" step="0.5"></div>
          <div class="field"><label for="g-da">Dearness allowance %</label><input id="g-da" type="number" min="0" max="100" step="0.5"></div>
          <div class="field"><label for="g-hra">HRA %</label><input id="g-hra" type="number" min="0" max="100" step="0.5"></div>
          <div class="field"><label for="g-nps">NPS / PF on Basic + DA %</label><input id="g-nps" type="number" min="0" max="100" step="0.5"></div></div></div>
          <div class="fsec"><h4>Professional tax (Karnataka slab)</h4><div class="two">
          <div class="field"><label for="g-ptnil">Nil up to (₹)</label><input id="g-ptnil" type="number" min="0"></div>
          <div class="field"><label for="g-ptmid">Middle slab up to (₹)</label><input id="g-ptmid" type="number" min="0"></div>
          <div class="field"><label for="g-ptmidv">Middle slab tax (₹)</label><input id="g-ptmidv" type="number" min="0"></div>
          <div class="field"><label for="g-pthigh">Above slab tax (₹)</label><input id="g-pthigh" type="number" min="0"></div></div></div>
          <p class="alert" id="set-err" role="alert" hidden></p></div>
        <div class="dlg-foot"><button class="btn btn-out" id="set-cancel" type="button">Cancel</button><button class="btn btn-navy" id="set-save" type="submit"><span class="label">Save settings</span></button></div></form></dialog>
      <dialog id="hdlg" aria-labelledby="hd-title"><div class="dlg-head"><span class="dlg-ic"><i>${ICON.history}</i></span><div class="dlg-title"><h2 id="hd-title">Salary history</h2><p id="hd-sub"></p></div><button class="x" id="hd-x" type="button" aria-label="Close">${ICON.close}</button></div>
        <div class="dlg-body" id="hd-body"></div><div class="dlg-foot"><button class="btn btn-out" id="hd-close" type="button">Close</button></div></dialog>
      ${PAYSLIP_DLG}`;
    $("#s-pick").value = st.month.slice(0, 7);
    $("#s-prev").addEventListener("click", () => {
      st.month = addMonths(st.month, -1);
      load();
    });
    $("#s-next").addEventListener("click", () => {
      const n = addMonths(st.month, 1);
      if (n <= monthStart(todayIST())) {
        st.month = n;
        load();
      }
    });
    $("#s-pick").addEventListener("change", (e) => {
      if (e.target.value) {
        st.month = e.target.value + "-01";
        load();
      }
    });
    wireDialog("#pdlg", ["#p-x", "#p-close"]);
    $("#p-x").addEventListener("click", () => closeDlg($("#pdlg")));
    $("#p-close").addEventListener("click", () => closeDlg($("#pdlg")));

    async function load() {
      $("#s-label").textContent = monthLabel(st.month);
      $("#s-pick").value = st.month.slice(0, 7);
      $("#s-next").disabled = st.month >= monthStart(todayIST());
      $("#sal-rows").innerHTML = Array.from(
        { length: 3 },
        () =>
          `<tr><td><span class="sk"></span></td><td><span class="sk w60"></span></td><td><span class="sk"></span></td><td><span class="sk w40"></span></td><td><span class="sk"></span></td><td><span class="sk"></span></td></tr>`,
      ).join("");
      try {
        st.data = await call("payroll_preview", { p_month: st.month });
        render();
      } catch (e) {
        $("#sal-rows").innerHTML =
          `<tr><td colspan="6"><div class="empty-state"><span class="es-ic">${ICON.alert}</span><b>Could not load pay</b><span>Please refresh the page.</span></div></td></tr>`;
      }
    }
    function render() {
      const d = st.data,
        rows = d.rows || [];
      const ps = d.period_start,
        pe = d.period_end;
      $("#s-window").innerHTML =
        `<div class="hr-cycle"><span>Pay cycle</span><b>${esc(cycleText(ps, pe))}</b></div>
        <div class="hr-cycle ${d.window_open ? "open" : "closed"}"><span>${d.window_open ? "Pay window is open" : "Pay window closed"}</span><b>${d.window_open ? "You can pay now" : "Opens again next cycle"}</b></div>`;
      const net = rows.reduce(
        (a, r) => a + (r.calc ? Number(r.calc.net) : 0),
        0,
      );
      const paid = rows.filter((r) => r.paid).length,
        pending = rows.filter((r) => !r.paid && r.calc).length,
        notSet = rows.filter((r) => !r.calc).length;
      $("#kpis").innerHTML =
        `<div class="hr-kpi"><span>Employees</span><b>${rows.length}</b></div><div class="hr-kpi"><span>Net payroll</span><b>${inr(net)}</b></div><div class="hr-kpi"><span>Paid</span><b>${paid}</b></div><div class="hr-kpi ${pending ? "warn" : ""}"><span>${notSet ? "Salary not set: " + notSet : "Pending"}</span><b>${pending}</b></div>`;
      $("#sal-rows").innerHTML = rows.length
        ? rows
            .map((r, i) => {
              const c = r.calc;
              const status = r.paid
                ? '<span class="pill Read">Paid</span>'
                : !c
                  ? '<span class="pill Off">Salary not set</span>'
                  : '<span class="pill New">Pending</span>';
              let action = "";
              if (r.paid)
                action = `<button class="btn btn-sm btn-navy" data-slip="${i}" type="button">${ICON.wallet}Payslip</button>`;
              else if (c && d.window_open)
                action = `<button class="btn btn-sm btn-red" data-pay="${i}" type="button">Pay</button>`;
              else if (c)
                action = `<span class="muted">Pay after ${esc(d.window_open ? "" : "window opens")}</span>`;
              action += `<button class="btn btn-sm btn-ghost" data-his="${i}" type="button">${ICON.history}History</button>`;
              return `<tr>
          <td data-label="Employee"><span class="nm">${esc(r.display_name)}</span><span class="sm">${esc(ROLE[r.role] || r.role)}</span></td>
          <td data-label="Gross">${c ? `${inr(c.gross)}<span class="sm">Full day ${inr(c.day_rate)} · Half day ${inr(Number(c.day_rate) / 2)}</span>` : '<span class="muted">-</span>'}</td>
          <td data-label="Leave deduction">${c && Number(c.leave_deduction) > 0 ? `<span class="neg">-${inr(c.leave_deduction)}</span><span class="sm">${c.over} day(s) over allowance</span>` : '<span class="muted">None</span>'}</td>
          <td data-label="Net pay"><b>${c ? inr(r.paid ? r.net_pay : c.net) : '<span class="muted">-</span>'}</b></td>
          <td data-label="Status">${status}</td>
          <td data-label="Action" class="hr-acts">${action}</td></tr>`;
            })
            .join("")
        : `<tr><td colspan="6"><div class="empty-state"><span class="es-ic">${ICON.wallet}</span><b>No employees yet</b><span>Add staff with a salary first.</span></div></td></tr>`;
    }
    $("#sal-rows").addEventListener("click", (e) => {
      const p = e.target.closest("[data-pay]"),
        sl = e.target.closest("[data-slip]"),
        hs = e.target.closest("[data-his]");
      if (p) return askPay(st.data.rows[+p.dataset.pay]);
      if (sl) return openSlip(st.data.rows[+sl.dataset.slip]);
      if (hs) return openHistory(st.data.rows[+hs.dataset.his]);
    });
    async function openSlip(r) {
      try {
        const list = await call("payslip_history");
        const p = list.find(
          (x) =>
            x.staff_id === r.staff_id &&
            String(x.cycle_end) === String(st.data.cycle_end),
        );
        if (p) viewPayslip(p);
        else toast("Payslip not found", true);
      } catch (_) {
        toast("Could not open the payslip", true);
      }
    }
    const cdlg = $("#cdlg");
    let pendingPay = null;
    function askPay(r) {
      pendingPay = r;
      $("#c-sub").textContent =
        `${r.display_name} · ${cycleText(st.data.period_start, st.data.period_end)}`;
      $("#c-body").innerHTML =
        `Pay <b>${inr(r.calc.net)}</b> net. After payment the payslip is saved and cannot be changed.`;
      $("#c-err").hidden = true;
      cdlg.showModal();
    }
    $("#c-x").addEventListener("click", () => closeDlg(cdlg));
    $("#c-cancel").addEventListener("click", () => closeDlg(cdlg));
    $("#c-ok").addEventListener("click", async () => {
      if (!pendingPay || st.busy) return;
      st.busy = true;
      $("#c-ok").disabled = true;
      try {
        await call("payroll_pay", {
          p_staff: pendingPay.staff_id,
          p_month: st.month,
        });
        closeDlg(cdlg);
        toast(`Paid ${pendingPay.display_name}`);
        load();
      } catch (err) {
        if (!err.unauthorized) {
          $("#c-err").textContent = /window_closed/.test(err.message)
            ? "The pay window is closed."
            : /already_paid/.test(err.message)
              ? "This person is already paid for this cycle."
              : /salary_not_set/.test(err.message)
                ? "Set a salary for this person first."
                : "Could not pay. Please try again.";
          $("#c-err").hidden = false;
        }
      }
      st.busy = false;
      $("#c-ok").disabled = false;
    });
    // Pay settings
    const sd = $("#setdlg"),
      sf = $("#setform");
    $("#s-settings").addEventListener("click", async () => {
      try {
        st.cfg = await call("payroll_settings_get");
      } catch (_) {
        return toast("Could not load settings", true);
      }
      const c = st.cfg;
      $("#g-cycle").value = c.cycle_day;
      $("#g-open").value = c.open_day;
      $("#g-close").value = c.close_day;
      $("#g-basic").value = c.basic_pct;
      $("#g-da").value = c.da_pct;
      $("#g-hra").value = c.hra_pct;
      $("#g-nps").value = c.nps_pct;
      $("#g-ptnil").value = c.pt_nil_upto;
      $("#g-ptmid").value = c.pt_mid_upto;
      $("#g-ptmidv").value = c.pt_mid;
      $("#g-pthigh").value = c.pt_high;
      $("#set-err").hidden = true;
      sd.showModal();
    });
    $("#set-x").addEventListener("click", () => closeDlg(sd));
    $("#set-cancel").addEventListener("click", () => closeDlg(sd));
    sf.addEventListener("submit", async (e) => {
      e.preventDefault();
      const n = (id) => Number($(id).value);
      const cfg = {
        cycle_day: n("#g-cycle"),
        open_day: n("#g-open"),
        close_day: n("#g-close"),
        basic_pct: n("#g-basic"),
        da_pct: n("#g-da"),
        hra_pct: n("#g-hra"),
        nps_pct: n("#g-nps"),
        pt_nil_upto: n("#g-ptnil"),
        pt_mid_upto: n("#g-ptmid"),
        pt_mid: n("#g-ptmidv"),
        pt_high: n("#g-pthigh"),
      };
      if (Object.values(cfg).some((v) => Number.isNaN(v))) {
        $("#set-err").textContent = "Fill in every field.";
        $("#set-err").hidden = false;
        return;
      }
      try {
        await call("payroll_settings_set", { p_cfg: cfg });
        closeDlg(sd);
        toast("Pay settings saved");
        load();
      } catch (err) {
        if (!err.unauthorized) {
          $("#set-err").textContent = /invalid_window/.test(err.message)
            ? "Check the pay window days (open must be on or before close, cycle day 1 to 28)."
            : /invalid_split/.test(err.message)
              ? "Basic, DA and HRA together cannot exceed 100%."
              : "Could not save. Please try again.";
          $("#set-err").hidden = false;
        }
      }
    });
    // Salary history (read-only). Revisions are set on the Staff page.
    const hd = $("#hdlg");
    async function openHistory(r) {
      $("#hd-sub").textContent = r.display_name;
      $("#hd-body").innerHTML =
        `<div class="hr-loading"><span class="sk"></span><span class="sk w60"></span></div>`;
      hd.showModal();
      try {
        const rows = await call("salary_history", { p_staff: r.staff_id });
        $("#hd-body").innerHTML = rows.length
          ? `<ol class="hr-timeline">${rows.map((h) => `<li><div><b>${inr(h.monthly_salary)}</b><span>from ${esc(dShort(h.effective_from))}</span></div><p>${h.reason ? esc(h.reason) : '<span class="muted">No reason given</span>'}</p><small>Set by ${esc(h.set_by_name || "admin")}</small></li>`).join("")}</ol>`
          : `<div class="empty-state"><b>No revisions yet</b></div>`;
      } catch (_) {
        $("#hd-body").innerHTML =
          `<p class="alert">Could not load the history.</p>`;
      }
    }
    $("#hd-x").addEventListener("click", () => closeDlg(hd));
    $("#hd-close").addEventListener("click", () => closeDlg(hd));
    load();
  }

  /* ---- Payslips (everyone, by role) ---- */
  async function payslipsPage() {
    const s = await guard("payslips");
    if (!s) return;
    const app = $("#app");
    app.innerHTML = `
      <div class="page-head"><div><h1>Payslips</h1><p>${s.role === "admin" ? "Payslips for everyone." : s.role === "manager" ? "Payslips for you and your reportees." : "Your payslips."} Available once the salary is paid.</p></div></div>
      <div class="hr-datebar"><label class="hr-date" style="justify-content:flex-start;padding:0 12px"><span style="font-size:.9rem">Pay cycle</span><select id="p-cycle" style="border:0;background:transparent;font:700 1rem var(--f-head);color:var(--navy-d);flex:1;min-height:44px"></select></label></div>
      <div id="p-list"><div class="hr-loading"><span class="sk"></span><span class="sk w60"></span></div></div>
      ${PAYSLIP_DLG}`;
    wireDialog("#pdlg", ["#p-x", "#p-close"]);
    $("#p-x").addEventListener("click", () => closeDlg($("#pdlg")));
    $("#p-close").addEventListener("click", () => closeDlg($("#pdlg")));
    let list = [];
    try {
      list = await call("payslip_history");
    } catch (_) {
      $("#p-list").innerHTML =
        `<div class="empty-state"><span class="es-ic">${ICON.alert}</span><b>Could not load payslips</b></div>`;
      return;
    }
    const cycles = [...new Set(list.map((p) => String(p.cycle_end)))];
    $("#p-cycle").innerHTML = cycles.length
      ? cycles
          .map(
            (c) =>
              `<option value="${c}">${esc(monthOfIso(c))} · ${esc(cycleText(list.find((p) => String(p.cycle_end) === c).period_start, c))}</option>`,
          )
          .join("")
      : `<option value="">No payslips yet</option>`;
    function render() {
      const c = $("#p-cycle").value;
      const rows = list.filter((p) => String(p.cycle_end) === c);
      $("#p-list").innerHTML = rows.length
        ? `<div class="hr-list">${rows
            .map(
              (p, i) => `<article class="hr-card hr-slip">
          <header><span class="av2">${esc((p.display_name || "?").charAt(0).toUpperCase())}</span><div><b>${esc(p.display_name)}</b><span>${esc(ROLE[p.role] || p.role)} · paid ${esc(dShort(String(p.paid_at).slice(0, 10)))}</span></div>
          <span class="hr-slip-net">${inr(p.net_pay)}</span></header>
          <div class="hr-slip-acts"><button class="btn btn-sm btn-navy" data-view="${i}" type="button">${ICON.wallet}View</button><button class="btn btn-sm btn-ghost" data-dl="${i}" type="button">Download</button></div></article>`,
            )
            .join("")}</div>`
        : `<div class="empty-state"><span class="es-ic">${ICON.wallet}</span><b>No payslip for this cycle</b><span>Your payslip appears here once the salary is paid.</span></div>`;
      $("#p-list").onclick = (e) => {
        const v = e.target.closest("[data-view]"),
          d = e.target.closest("[data-dl]");
        if (v) viewPayslip(rows[+v.dataset.view]);
        if (d) downloadPayslip(rows[+d.dataset.dl]);
      };
    }
    $("#p-cycle").addEventListener("change", render);
    render();
  }

  /* ============ MY PROFILE (everyone) ============ */
  const fmtDate = (d) =>
    d
      ? new Date(d).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "-";
  function resizeImage(file, size = 256) {
    return new Promise((resolve, reject) => {
      if (!/^image\/(jpeg|png)$/.test(file.type))
        return reject(new Error("type"));
      const rd = new FileReader();
      rd.onload = () => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement("canvas");
          c.width = c.height = size;
          const ctx = c.getContext("2d");
          const m = Math.min(img.width, img.height),
            sx = (img.width - m) / 2,
            sy = (img.height - m) / 2;
          ctx.drawImage(img, sx, sy, m, m, 0, 0, size, size);
          let q = 0.86,
            out = c.toDataURL("image/jpeg", q);
          while (out.length > 110000 && q > 0.4) {
            q -= 0.1;
            out = c.toDataURL("image/jpeg", q);
          }
          resolve(out);
        };
        img.onerror = () => reject(new Error("image"));
        img.src = rd.result;
      };
      rd.onerror = () => reject(new Error("read"));
      rd.readAsDataURL(file);
    });
  }
  async function profilePage() {
    const s = await guard("profile");
    if (!s) return;
    const app = $("#app");
    app.innerHTML = `<div class="page-head"><div><h1>My profile</h1><p>Your details, employment and salary. You can update your own contact details and photo here.</p></div></div>
      <div class="pf-grid">
        <section class="pf-hero hr-card">
          <div class="pf-avatar" id="pf-av"><span id="pf-initial"></span></div>
          <input type="file" id="pf-file" accept="image/jpeg,image/png" hidden>
          <div class="pf-photo-btns"><button class="btn btn-sm btn-navy" id="pf-pick" type="button">${ICON.camera}Change photo</button><button class="btn btn-sm btn-ghost" id="pf-remove" type="button" hidden>Remove</button></div>
          <h2 id="pf-name"></h2><span class="rolepill" id="pf-role"></span><p class="muted" id="pf-user"></p>
          <p class="sm" id="pf-joined"></p>
          <div class="pf-security"><b>Security</b><p class="sm">Change your password. You stay signed in on this device.</p><button class="btn btn-out btn-block" id="pf-pw" type="button">${ICON.key}Change password</button></div>
        </section>
        <div class="pf-side">
          <form class="hr-card" id="pf-form" novalidate>
            <div class="pf-cardhead"><h3>Personal details</h3><button class="btn btn-sm btn-ghost" id="pf-edit" type="button">${ICON.edit}Edit details</button></div>
            <fieldset class="pf-fs" id="pf-fs" disabled><div class="two">
              <div class="field"><label for="pf-display">Full name</label><input id="pf-display" maxlength="60"><small class="err" data-for="display_name"></small></div>
              <div class="field"><label for="pf-username">Username</label><input id="pf-username" maxlength="60" autocapitalize="none" spellcheck="false"><small class="err" data-for="username"></small></div>
              <div class="field"><label for="pf-email">Email</label><input id="pf-email" type="email" maxlength="254" autocapitalize="none"><small class="err" data-for="email"></small></div>
              <div class="field"><label for="pf-phone">Phone</label><input id="pf-phone" type="tel" maxlength="20"><small class="err" data-for="phone"></small></div>
            </div></fieldset>
            <p class="alert" id="pf-err" role="alert" hidden></p>
            <div class="pf-actions" id="pf-actions" hidden><button class="btn btn-out" id="pf-cancel" type="button">Cancel</button><button class="btn btn-navy" id="pf-save" type="submit"><span class="label">Save changes</span></button></div>
          </form>
          <div class="pf-two">
            <div class="hr-card"><h3>Employment</h3><dl class="pf-dl" id="pf-emp"></dl></div>
            <div class="hr-card"><h3>Salary</h3><dl class="pf-dl" id="pf-sal"></dl><a class="btn btn-sm btn-ghost" href="../payslips/">${ICON.wallet}View payslips</a></div>
          </div>
        </div>
      </div>
      <dialog id="pwdlg" aria-labelledby="pw-title"><form id="pwform" novalidate>
        <div class="dlg-head"><span class="dlg-ic"><i>${ICON.key}</i></span><div class="dlg-title"><h2 id="pw-title">Change password</h2><p>Use at least 8 characters, with a letter and a number</p></div><button class="x" id="pw-x" type="button" aria-label="Close">${ICON.close}</button></div>
        <div class="dlg-body">
          <div class="field"><label for="pw-old">Current password</label><input id="pw-old" type="password" autocomplete="current-password"></div>
          <div class="field"><label for="pw-new">New password</label><input id="pw-new" type="password" autocomplete="new-password"></div>
          <div class="field"><label for="pw-new2">Confirm new password</label><input id="pw-new2" type="password" autocomplete="new-password"></div>
          <p class="alert" id="pw-err" role="alert" hidden></p>
        </div>
        <div class="dlg-foot"><button class="btn btn-out" id="pw-cancel" type="button">Cancel</button><button class="btn btn-navy" id="pw-save" type="submit"><span class="label">Update password</span></button></div>
      </form></dialog>`;
    let me = null;
    const ERR = {
      invalid_username:
        "Use 3 to 60 letters, numbers, dots, dashes or underscores.",
      invalid_name: "Enter your full name (2 to 60 characters).",
      invalid_email: "Enter a valid email address.",
      invalid_phone: "Enter a valid phone number, or leave it empty.",
      username_taken: "That username is already taken.",
      email_in_use: "That email is already used by another account.",
    };
    function setAvatar(src) {
      const el = $("#pf-av");
      el.innerHTML = src
        ? `<img src="${src}" alt="Your profile photo">`
        : `<span>${esc((me.display_name || "?").trim().charAt(0).toUpperCase())}</span>`;
      $("#pf-remove").hidden = !src;
    }
    function paint(p) {
      me = p;
      setAvatar(p.avatar);
      $("#pf-name").textContent = p.display_name;
      $("#pf-role").textContent = ROLE[p.role] || p.role;
      $("#pf-role").className = "rolepill " + p.role;
      $("#pf-user").textContent = "@" + p.username;
      $("#pf-joined").textContent = "Member since " + fmtDate(p.created_at);
      $("#pf-display").value = p.display_name || "";
      $("#pf-username").value = p.username || "";
      $("#pf-email").value = p.email || "";
      $("#pf-phone").value = p.phone || "";
      $("#pf-emp").innerHTML =
        `<dt>Role</dt><dd>${esc(ROLE[p.role] || p.role)}</dd><dt>Reports to</dt><dd>${p.manager_name ? esc(p.manager_name) : '<span class="muted">No manager</span>'}</dd><dt>Paid leave / month</dt><dd>${Number(p.leave_quota || 0)} day(s)</dd><dt>Joined</dt><dd>${fmtDate(p.created_at)}</dd>`;
      const sal = p.salary;
      $("#pf-sal").innerHTML = sal
        ? `<dt>Monthly salary</dt><dd><b>${"₹" + Number(sal.monthly_salary).toLocaleString("en-IN")}</b></dd><dt>Effective from</dt><dd>${fmtDate(sal.effective_from)}</dd><dt>Payslips</dt><dd>${Number(p.payslips || 0)}</dd>`
        : `<dt>Monthly salary</dt><dd class="muted">Not set yet</dd>`;
      sessionStorage.setItem("alain_avatar", p.avatar || "");
      sessionStorage.setItem("alain_me_name", p.display_name || "");
    }
    try {
      paint(await call("profile_get"));
    } catch (_) {
      app.insertAdjacentHTML(
        "afterbegin",
        `<p class="alert">Could not load your profile. Please refresh.</p>`,
      );
      return;
    }
    // photo
    $("#pf-pick").addEventListener("click", () => $("#pf-file").click());
    $("#pf-file").addEventListener("change", async (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!f) return;
      try {
        const data = await resizeImage(f);
        await call("profile_set_avatar", { p_avatar: data });
        me.avatar = data;
        setAvatar(data);
        sessionStorage.setItem("alain_avatar", data);
        toast("Profile photo updated");
      } catch (err) {
        toast(
          err.message === "type"
            ? "Use a JPG or PNG image"
            : "Could not use that photo. Try another image.",
          true,
        );
      }
    });
    $("#pf-remove").addEventListener("click", async () => {
      try {
        await call("profile_set_avatar", { p_avatar: "" });
        me.avatar = null;
        setAvatar(null);
        sessionStorage.setItem("alain_avatar", "");
        toast("Photo removed");
      } catch (_) {
        toast("Could not remove the photo", true);
      }
    });
    // details: read-only until Edit is pressed
    const fs = $("#pf-fs"),
      acts = $("#pf-actions");
    const editing = (on) => {
      fs.disabled = !on;
      acts.hidden = !on;
      $("#pf-edit").hidden = on;
      $("#pf-err").hidden = true;
      if (!on) {
        $$(".err", $("#pf-form")).forEach((x) => (x.textContent = ""));
      }
    };
    $("#pf-edit").addEventListener("click", () => {
      editing(true);
      $("#pf-display").focus();
    });
    $("#pf-cancel").addEventListener("click", () => {
      paint(me);
      editing(false);
    });
    $("#pf-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = $("#pf-err");
      err.hidden = true;
      $$(".err", $("#pf-form")).forEach((x) => (x.textContent = ""));
      const body = {
        p_username: $("#pf-username").value.trim().toLowerCase(),
        p_display_name: $("#pf-display").value.trim(),
        p_email: $("#pf-email").value.trim().toLowerCase(),
        p_phone: $("#pf-phone").value.trim(),
      };
      $("#pf-save").disabled = true;
      try {
        await call("profile_update", body);
        paint(await call("profile_get"));
        sessionStorage.setItem("alain_me_name", me.display_name);
        editing(false);
        toast("Profile saved");
      } catch (ex) {
        const key = Object.keys(ERR).find((k) =>
          String(ex.message).includes(k),
        );
        const msg = key ? ERR[key] : "Could not save. Please try again.";
        err.textContent = msg;
        err.hidden = false;
        const field =
          key === "invalid_username" || key === "username_taken"
            ? "username"
            : key === "invalid_email" || key === "email_in_use"
              ? "email"
              : key === "invalid_phone"
                ? "phone"
                : key === "invalid_name"
                  ? "display_name"
                  : null;
        if (field) {
          const n = document.querySelector(`#pf-form [data-for="${field}"]`);
          if (n) n.textContent = msg;
        }
      }
      $("#pf-save").disabled = false;
    });
    // password
    const pd = $("#pwdlg"),
      pf = $("#pwform");
    $("#pf-pw").addEventListener("click", () => {
      pf.reset();
      $("#pw-err").hidden = true;
      pd.showModal();
    });
    $("#pw-x").addEventListener("click", () => closeDlg(pd));
    $("#pw-cancel").addEventListener("click", () => closeDlg(pd));
    pf.addEventListener("submit", async (e) => {
      e.preventDefault();
      const o = $("#pw-old").value,
        n = $("#pw-new").value,
        err = $("#pw-err");
      err.hidden = true;
      if (!o)
        return (
          (err.textContent = "Enter your current password."),
          (err.hidden = false)
        );
      if (n !== $("#pw-new2").value)
        return (
          (err.textContent = "The new passwords do not match."),
          (err.hidden = false)
        );
      $("#pw-save").disabled = true;
      try {
        const r = await call("change_password", { p_old: o, p_new: n });
        if (r && r.ok) {
          closeDlg(pd);
          toast("Password updated");
        } else {
          err.textContent =
            r && r.error === "wrong_password"
              ? "Your current password is incorrect."
              : "The new password is too weak (8+ characters, a letter and a number).";
          err.hidden = false;
        }
      } catch (_) {
        err.textContent = "Could not update the password. Please try again.";
        err.hidden = false;
      }
      $("#pw-save").disabled = false;
    });
  }

  { const s = document.createElement("script"); s.src = "../js/shell-fix.js"; document.head.appendChild(s); }
  const page = document.body.dataset.page;
  if (page === "attendance") attendancePage();
  if (page === "salary") salaryPage();
  if (page === "payslips") payslipsPage();
  if (page === "profile") profilePage();
})();
