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
  const V = (d) =>
    `<svg class="ic-b" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    eye: V(
      '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    ),
    check: V('<path d="M20 6 9 17l-5-5"/>'),
    eyeoff: V(
      '<path d="M17.9 17.9A10.1 10.1 0 0 1 12 19c-6.5 0-10-7-10-7a17.7 17.7 0 0 1 4.1-5M9.9 5.2A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.2 3.2M1 1l22 22M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    ),
    logout: V(
      '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    ),
    search: V('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
    plus: V('<path d="M12 5v14M5 12h14"/>'),
    edit: V('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    close: V('<path d="M18 6 6 18M6 6l12 12"/>'),
    back: V('<path d="M19 12H5M11 18l-6-6 6-6"/>'),
    inbox: V(
      '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
    ),
    users: V(
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    ),
    shield: V('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
    list: V('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    trash: V(
      '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
    ),
    refresh: V(
      '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5"/>',
    ),
    phone: V(
      '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    ),
    chat: V(
      '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    ),
    mail: V(
      '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    ),
    badge: V(
      '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="m9 11 3 3L22 4"/>',
    ),
    receipt: V(
      '<path d="M4 2v20l3-2 3 2 3-2 3 2 3-2V2l-3 2-3-2-3 2-3-2-3 2z"/><path d="M8 8h8M8 12h8"/>',
    ),
    phoneoff: V(
      '<path d="M10.7 13.3a16 16 0 0 0 3 2.5l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9M1 1l22 22"/>',
    ),
    slash: V('<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/>'),
    dots: V(
      '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    ),
    clock: V('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
    alert: V(
      '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
    ),
    user: V(
      '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    ),
    lock: V(
      '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    ),
    idcard: V(
      '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4M14 14h4"/>',
    ),
    key: V(
      '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M16 7l3 3M14 9l2 2"/>',
    ),
  };
  const hydrate = (root = document) =>
    $$("[data-i]", root).forEach((el) => {
      el.insertAdjacentHTML("afterbegin", ICON[el.dataset.i] || "");
      el.removeAttribute("data-i");
    });

  const mem = {};
  const session = {
    get() {
      try {
        const v = sessionStorage.getItem(KEY);
        return JSON.parse(v !== null ? v : mem[KEY] || "null");
      } catch (_) {
        return null;
      }
    },
    set(v) {
      const s = JSON.stringify(v);
      mem[KEY] = s;
      try {
        sessionStorage.setItem(KEY, s);
      } catch (_) {
        /* storage blocked */
      }
    },
    clear() {
      delete mem[KEY];
      try {
        sessionStorage.removeItem(KEY);
      } catch (_) {
        /* ignore */
      }
    },
  };
  const goLogin = () => location.replace("../login/");
  const goExpired = () => location.replace("../session-expired/");
  const goHome = () => location.replace("../enquiries/");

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
    } catch (netErr) {
      console.error("RPC network error:", name, netErr);
      const ne = new Error("network");
      ne.network = true;
      throw ne;
    }
    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      /* empty body */
    }
    if (!res.ok) {
      const msg = (data && data.message) || "";
      const err = new Error(msg || "status " + res.status);
      err.status = res.status;
      err.code = data && data.code;
      err.unauthorized =
        (data && data.code === "28000") || /unauthorized/i.test(msg);
      err.forbidden = (data && data.code === "42501") || /forbidden/i.test(msg);
      console.error("RPC failed:", name, res.status, data);
      throw err;
    }
    return data;
  }
  async function call(name, args = {}) {
    const s = session.get();
    try {
      return await rpc(name, { p_token: s && s.token, ...args });
    } catch (e) {
      if (e.unauthorized) {
        stopIdle();
        session.clear();
        goExpired();
      }
      throw e;
    }
  }

  function closeDlg(d) {
    if (!d || !d.open || d.classList.contains("closing")) return;
    d.classList.add("closing");
    const done = () => {
      if (!d.classList.contains("closing")) return;
      d.classList.remove("closing");
      if (d.open) d.close();
    };
    d.addEventListener("animationend", done, { once: true });
    setTimeout(done, 260);
  }

  let toastTimer;
  function toast(msg, bad) {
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
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3400);
  }
  const setParam = (k, v) => {
    try {
      const u = new URL(location.href);
      if (v) u.searchParams.set(k, v);
      else u.searchParams.delete(k);
      history.replaceState(null, "", u);
    } catch (_) {
      /* sandboxed */
    }
  };
  const getParam = (k) => {
    try {
      return new URL(location.href).searchParams.get(k);
    } catch (_) {
      return null;
    }
  };
  const dateOf = (d) =>
    new Date(d).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  const timeOf = (d) =>
    new Date(d).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  const fmt = (d) =>
    d
      ? new Date(d).toLocaleString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";
  const emptyState = (icon, title, hint) =>
    `<div class="empty-state"><span class="es-ic">${ICON[icon]}</span><b>${esc(title)}</b><span>${esc(hint)}</span></div>`;
  const skRows = (cols, n = 5) =>
    Array.from(
      { length: n },
      () =>
        `<tr>${Array.from({ length: cols }, (_, i) => `<td><span class="sk ${i % 3 === 1 ? "w60" : ""}"></span></td>`).join("")}</tr>`,
    ).join("");
  const initial = (n) => esc((n || "?").trim().charAt(0).toUpperCase());
  let lastActive = Date.now();
  const recentlyActive = () =>
    Date.now() - lastActive < 15 * 60 * 1000 && !(warnEl && warnEl.open);
  let runId = 0;
  const uniq = (list) => {
    const seen = new Set();
    return (list || []).filter((x) => x && !seen.has(x.id) && seen.add(x.id));
  };

  /* ---- shell: sidebar built from the signed-in role ---- */
  const ROLE = { admin: "Admin", manager: "Manager", staff: "Staff" };
  const NAV = [
    {
      id: "enquiries",
      href: "../enquiries/",
      label: "Enquiries",
      icon: "inbox",
      roles: ["admin", "manager", "staff"],
    },
    {
      id: "wu-customers",
      href: "../wu-customers/",
      label: "WU Customers",
      icon: "users",
      roles: ["admin", "manager", "staff"],
    },
    {
      id: "staff",
      href: "../staff/",
      label: "Staff",
      icon: "shield",
      roles: ["admin", "manager"],
    },
    {
      id: "activity",
      href: "../activity/",
      label: "Activity",
      icon: "list",
      roles: ["admin"],
    },
  ];
  function renderShell(s, page) {
    const side =
      $$(".side").find((el) => el.offsetParent !== null) || $(".side");
    if (!side) return;
    side.innerHTML = `<a class="side-logo" href="../enquiries/" aria-label="Al Ain Tours &amp; Travels admin"><img src="../public/images/logo.png" alt="Al Ain Tours &amp; Travels" width="78" height="52"></a>
      <nav class="side-nav" aria-label="Admin">${NAV.filter((n) =>
        n.roles.includes(s.role),
      )
        .map(
          (n) =>
            `<a href="${n.href}" ${n.id === page ? 'class="on" aria-current="page"' : ""}>${ICON[n.icon]}${n.label === "Staff" && s.role === "manager" ? "My team" : n.label}</a>`,
        )
        .join("")}</nav>
      <div class="side-foot"><div class="me"><span class="av">${esc((s.name || "?").trim().charAt(0).toUpperCase())}</span><div><b>${esc(s.name)}</b><small>${esc(ROLE[s.role] || s.role)}</small></div></div>
      <button class="btn btn-sm btn-out" data-pw type="button">${ICON.key}Change password</button>
      <button class="btn btn-sm btn-out" data-logout type="button">${ICON.logout}Logout</button></div>`;
    $("[data-logout]", side).addEventListener("click", logout);
    $("[data-pw]", side).addEventListener("click", openPw);
  }

  /* ---- idle handling: warn, then sign out to a dedicated screen ---- */
  let idleT,
    tick,
    bound = false,
    lastTouch = 0,
    warnEl = null,
    lastMove = 0;
  const IDLE_MS = () => cfg.idleMs || 19 * 60 * 1000;
  const WARN_S = () => cfg.warnSeconds || 60;
  function stopIdle() {
    clearTimeout(idleT);
    clearInterval(tick);
    if (warnEl && warnEl.open) closeDlg(warnEl);
  }
  const armIdle = () => {
    clearTimeout(idleT);
    idleT = setTimeout(showWarn, IDLE_MS());
  };
  function touchServer() {
    const now = Date.now();
    if (now - lastTouch < 60000) return;
    lastTouch = now;
    const s = session.get();
    if (s) rpc("admin_verify", { p_token: s.token }).catch(() => {});
  }
  function showWarn() {
    if (!warnEl) {
      document.body.insertAdjacentHTML(
        "beforeend",
        `<dialog id="idle-dlg" class="small"><div class="dlg-head"><span class="dlg-ic amber">${ICON.clock}</span><div class="dlg-title"><h2>Still there?</h2><p>Signing out soon to keep your account safe</p></div></div><div class="dlg-body"><p style="margin:0 0 14px">You will be signed out in <b id="idle-s"></b> seconds because of inactivity.</p></div><div class="dlg-foot"><button class="btn btn-out" id="idle-out" type="button">Sign out now</button><button class="btn btn-navy" id="idle-stay" type="button">Stay signed in</button></div></dialog>`,
      );
      warnEl = $("#idle-dlg");
      $("#idle-stay").addEventListener("click", stay);
      $("#idle-out").addEventListener("click", logout);
      warnEl.addEventListener("cancel", (e) => e.preventDefault());
    }
    let left = WARN_S();
    $("#idle-s").textContent = left;
    if (!warnEl.open) warnEl.showModal();
    clearInterval(tick);
    tick = setInterval(() => {
      left--;
      $("#idle-s").textContent = left;
      if (left <= 0) {
        clearInterval(tick);
        expire();
      }
    }, 1000);
  }
  async function stay() {
    clearInterval(tick);
    if (warnEl) closeDlg(warnEl);
    const s = session.get();
    try {
      const v = await rpc("admin_verify", { p_token: s && s.token });
      if (!v || !v.ok) return expire();
    } catch (_) {
      /* keep going */
    }
    armIdle();
  }
  async function expire() {
    stopIdle();
    const s = session.get();
    try {
      if (s) await rpc("admin_logout", { p_token: s.token });
    } catch (_) {
      /* ignore */
    }
    session.clear();
    goExpired();
  }
  function startIdle() {
    if (!bound) {
      bound = true;
      ["click", "keydown", "touchstart", "scroll", "mousemove"].forEach((ev) =>
        addEventListener(
          ev,
          () => {
            if (warnEl && warnEl.open) return;
            lastActive = Date.now();
            if (ev === "mousemove") {
              const n = Date.now();
              if (n - lastMove < 1000) return;
              lastMove = n;
            }
            armIdle();
            touchServer();
          },
          { passive: true },
        ),
      );
    }
    armIdle();
  }

  /* ---- session guard: nothing is shown until the server confirms the session and role ---- */
  async function guard(page, roles) {
    const s = session.get();
    if (!s || !s.token) {
      goLogin();
      return null;
    }
    try {
      const v = await rpc("admin_verify", { p_token: s.token });
      if (!v || !v.ok) {
        session.clear();
        goExpired();
        return null;
      }
      Object.assign(s, { username: v.username, name: v.name, role: v.role });
      session.set(s);
    } catch (_) {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<div class="wrap" style="padding:40px"><p class="alert">Could not verify your session. Check your connection and <a class="inline" href="">retry</a>.</p></div>',
      );
      return null;
    }
    if (roles && !roles.includes(s.role)) {
      goHome();
      return null;
    }
    document.body.classList.remove("gate");
    renderShell(s, page);
    startIdle();
    addEventListener("pageshow", (e) => {
      if (e.persisted) location.reload();
    });
    return s;
  }
  async function logout() {
    const s = session.get();
    stopIdle();
    try {
      if (s) await rpc("admin_logout", { p_token: s.token });
    } catch (_) {
      /* ignore */
    }
    session.clear();
    goLogin();
  }

  /* ---- change own password ---- */
  function openPw() {
    if (!$("#pw-dlg")) {
      document.body.insertAdjacentHTML(
        "beforeend",
        `<dialog id="pw-dlg" class="small"><form id="pw-form" novalidate>
        <div class="dlg-head"><span class="dlg-ic">${ICON.key}</span><div class="dlg-title"><h2>Change password</h2><p>Choose a new password for your account</p></div><button class="x" id="pw-x" type="button" aria-label="Close">${ICON.close}</button></div>
        <div class="dlg-body"><div class="field"><label for="pw-old">Current password</label><input id="pw-old" type="password" autocomplete="current-password"></div>
        <div class="field"><label for="pw-new">New password</label><input id="pw-new" type="password" autocomplete="new-password"><small class="err" style="display:block">At least 8 characters with a letter and a number.</small></div>
        <div class="field"><label for="pw-new2">Confirm new password</label><input id="pw-new2" type="password" autocomplete="new-password"></div>
        <p class="alert" id="pw-err" role="alert" hidden></p></div>
        <div class="dlg-foot"><button class="btn btn-out" id="pw-cancel" type="button">Cancel</button><button class="btn btn-red" id="pw-save" type="submit"><span class="label">Update password</span></button></div></form></dialog>`,
      );
      const d = $("#pw-dlg"),
        f = $("#pw-form");
      let busy = false;
      $("#pw-x").addEventListener("click", () => closeDlg(d));
      $("#pw-cancel").addEventListener("click", () => closeDlg(d));
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (busy) return;
        const err = $("#pw-err"),
          o = $("#pw-old").value,
          n = $("#pw-new").value;
        const bad = (m) => {
          err.textContent = m;
          err.hidden = false;
        };
        err.hidden = true;
        if (!o) return bad("Enter your current password.");
        if (n.length < 8 || !/[A-Za-z]/.test(n) || !/[0-9]/.test(n))
          return bad(
            "The new password needs at least 8 characters, a letter and a number.",
          );
        if (n !== $("#pw-new2").value)
          return bad("The new passwords do not match.");
        busy = true;
        $("#pw-save").disabled = true;
        try {
          const r = await call("change_password", { p_old: o, p_new: n });
          if (r && r.ok) {
            closeDlg(d);
            f.reset();
            toast("Password updated");
          } else
            bad(
              r && r.error === "wrong_password"
                ? "Your current password is incorrect."
                : "The new password is too weak.",
            );
        } catch (e2) {
          if (!e2.unauthorized)
            bad("Could not update the password. Please try again.");
        }
        busy = false;
        $("#pw-save").disabled = false;
      });
    }
    $("#pw-form").reset();
    $("#pw-err").hidden = true;
    $("#pw-dlg").showModal();
  }

  /* ---- login ---- */
  async function loginPage() {
    hydrate();
    const s = session.get();
    if (s && s.token) {
      try {
        const v = await rpc("admin_verify", { p_token: s.token });
        if (v && v.ok) return goHome();
      } catch (_) {
        /* fall through */
      }
      session.clear();
    }
    const form = $("#login-form"),
      alert = $("#alert"),
      btn = $("#login-btn"),
      pw = $("#password"),
      tog = $("#toggle-pw");
    tog.addEventListener("click", () => {
      const show = pw.type === "password";
      pw.type = show ? "text" : "password";
      tog.innerHTML = show ? ICON.eyeoff : ICON.eye;
      tog.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
    tog.innerHTML = ICON.eye;
    let busy = false;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy) return;
      alert.hidden = true;
      const username = $("#username").value.trim(),
        password = pw.value;
      if (!username || !password) {
        alert.textContent = "Enter your username and password.";
        alert.hidden = false;
        return;
      }
      busy = true;
      btn.disabled = true;
      $(".label", btn).textContent = "Signing in…";
      try {
        const r = await rpc("admin_login", {
          p_username: username,
          p_password: password,
        });
        if (r && r.ok) {
          session.set({
            token: r.token,
            username: r.username,
            name: r.name,
            role: r.role,
          });
          goHome();
          return;
        }
        alert.textContent =
          r && r.error === "locked"
            ? "Too many failed attempts. Please try again in 15 minutes."
            : "Incorrect username or password.";
      } catch (e2) {
        alert.textContent = e2.network
          ? "Could not reach the server. Check your internet connection and try again."
          : "Sign-in is temporarily unavailable (" +
            (e2.code || e2.status || String(e2.message).slice(0, 60)) +
            "). Please try again in a moment.";
      }
      alert.hidden = false;
      pw.value = "";
      pw.focus();
      busy = false;
      btn.disabled = false;
      $(".label", btn).textContent = "Sign in";
    });
  }

  /* ---- enquiries ---- */
  async function enquiriesPage() {
    const my = ++runId;
    hydrate();
    const s = await guard("enquiries");
    if (!s || my !== runId) return;
    const admin = s.role === "admin",
      seeHandled = s.role === "admin" || s.role === "manager",
      cols = seeHandled ? 9 : 8;
    $("#th-handled").hidden = !seeHandled;
    let rows = [],
      filter = getParam("f");
    if (filter !== "unread" && filter !== "read") filter = "all";
    const body = $("#rows"),
      tabs = $$(".tab", $("#e-tabs")),
      refreshBtn = $("#e-refresh");
    const isUnread = (r) => r.status === "Unread" || r.status === "New";
    body.innerHTML = skRows(cols);
    function render() {
      const unread = rows.filter(isUnread).length;
      $("#st-total").textContent = rows.length;
      $("#st-unread").textContent = unread;
      $("#st-read").textContent = rows.length - unread;
      tabs.forEach((t) => t.classList.toggle("on", t.dataset.f === filter));
      const list = rows.filter(
        (r) =>
          filter === "all" ||
          (filter === "unread" ? isUnread(r) : !isUnread(r)),
      );
      if (!list.length) {
        body.innerHTML = `<tr><td colspan="${cols}">${emptyState("inbox", filter === "unread" ? "You are all caught up" : "No enquiries to show", filter === "unread" ? "There are no unread enquiries right now." : "New customer enquiries will appear here.")}</td></tr>`;
        return;
      }
      body.innerHTML = list
        .map((r) => {
          const u = isUnread(r);
          const det = [
            r.travel_from || r.travel_to
              ? `${esc(r.travel_from || "-")} → ${esc(r.travel_to || "-")}`
              : "",
            r.travel_date ? esc(r.travel_date) : "",
            r.passengers ? `${esc(r.passengers)} pax` : "",
          ]
            .filter(Boolean)
            .map(
              (x) =>
                `<span class="sm" style="margin:0;color:var(--ink)">${x}</span>`,
            )
            .join("");
          const handled = seeHandled
            ? `<td data-label="Handled by">${r.handled_by ? `<span class="nm">${esc(r.handled_by)}</span><span class="sm">${esc(r.action || "")}${r.action_note ? " · " + esc(r.action_note) : ""}</span><span class="sm">${esc(fmt(r.read_at))}</span>` : '<span class="muted">-</span>'}</td>`
            : "";
          return `<tr class="${u ? "unread" : ""}">
          <td data-label="Received"><span class="nm" style="font-weight:600">${esc(dateOf(r.created_at))}</span><span class="sm">${esc(timeOf(r.created_at))}</span></td>
          <td data-label="Customer"><span class="nm">${esc(r.full_name)}</span>${r.email ? `<span class="sm">${esc(r.email)}</span>` : ""}</td>
          <td data-label="Phone" class="nowrap"><a href="tel:${esc(r.phone_number.replace(/[^0-9+]/g, ""))}">${esc(r.phone_number)}</a></td>
          <td data-label="Service">${esc(r.service_required)}</td>
          <td data-label="Travel">${det || '<span class="muted">-</span>'}</td>
          <td data-label="Message" class="msg">${r.message ? esc(r.message) : '<span class="muted">-</span>'}</td>
          <td data-label="Status"><span class="pill ${u ? "Unread" : "Read"}">${u ? "Unread" : "Read"}</span></td>
          ${handled}
          <td data-label="Action"><button class="eye" data-id="${esc(r.id)}" ${u ? 'title="Open and mark as read" aria-label="Open and mark as read"' : 'disabled aria-label="Already read"'}>${u ? ICON.eye : ICON.check}</button></td>
        </tr>`;
        })
        .join("");
    }
    let loading = false;
    async function load(silent) {
      if (loading) return;
      loading = true;
      refreshBtn.classList.add("spin");
      try {
        const data = await call("admin_list_enquiries");
        if (my !== runId) return;
        rows = uniq(data);
        render();
      } catch (e) {
        if (!silent && !e.unauthorized)
          body.innerHTML = `<tr><td colspan="${cols}">${emptyState("alert", "Could not load enquiries", "Please check your connection and try again.")}</td></tr>`;
      } finally {
        loading = false;
        setTimeout(() => refreshBtn.classList.remove("spin"), 350);
      }
    }
    refreshBtn.addEventListener("click", () => load(false));
    // quiet auto-refresh: only while the page is visible and the person is active, so it never keeps an idle session alive
    const timer = setInterval(() => {
      if (my !== runId) return clearInterval(timer);
      if (!document.hidden && recentlyActive()) load(true);
    }, 60000);
    document.addEventListener("visibilitychange", () => {
      if (my === runId && !document.hidden && recentlyActive()) load(true);
    });
    tabs.forEach((t) =>
      t.addEventListener("click", () => {
        filter = t.dataset.f;
        setParam("f", filter === "all" ? "" : filter);
        render();
      }),
    );

    const dlg = $("#rdlg"),
      form = $("#rform");
    let cur = null,
      busy = false;
    const rerr = (m) => {
      $("#r-err").textContent = m;
      $("#r-err").hidden = !m;
    };
    body.addEventListener("click", (e) => {
      const b = e.target.closest("button.eye");
      if (!b || b.disabled) return;
      cur = rows.find((x) => x.id === b.dataset.id);
      if (!cur) return;
      form.reset();
      rerr("");
      $("#r-av").textContent = (cur.full_name || "?")
        .trim()
        .charAt(0)
        .toUpperCase();
      $("#r-name").textContent = cur.full_name;
      $("#r-meta").textContent =
        `${cur.service_required} · ${cur.phone_number} · ${fmt(cur.created_at)}`;
      dlg.showModal();
    });
    $("#r-x").addEventListener("click", () => closeDlg(dlg));
    $("#r-cancel").addEventListener("click", () => closeDlg(dlg));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy || !cur) return;
      const picked = form.querySelector('input[name="r-action"]:checked');
      if (!picked) return rerr("Choose the action that was taken.");
      busy = true;
      $("#r-save").disabled = true;
      rerr("");
      try {
        const res = await call("enquiry_mark_read", {
          p_id: cur.id,
          p_action: picked.value,
          p_note: $("#r-note").value.trim(),
        });
        rows = rows.map((x) => (x.id === res.id ? { ...x, ...res } : x));
        closeDlg(dlg);
        render();
        toast("Marked as read and logged");
      } catch (err) {
        if (!err.unauthorized) {
          if (/already_read/.test(err.message)) {
            closeDlg(dlg);
            toast("Someone has already marked this enquiry as read.", true);
            load(true);
          } else rerr("Could not save. Please try again.");
        }
      }
      busy = false;
      $("#r-save").disabled = false;
    });
    load(false);
  }

  /* ---- Western Union customers ---- */
  async function customersPage() {
    const my = ++runId;
    hydrate();
    const s = await guard("wu-customers");
    if (!s || my !== runId) return;
    const admin = s.role === "admin";
    const grid = $("#grid"),
      dlg = $("#dlg"),
      form = $("#cform"),
      q = $("#q"),
      ddlg = $("#ddlg");
    const F = [
      "name",
      "phone_number",
      "date_of_birth",
      "aadhaar_number",
      "pan_number",
      "passport_number",
      "passport_issue_date",
      "passport_expiry_date",
      "frro_expiry_date",
      "nationality",
      "address",
    ];
    const el = (k) => $("#f_" + k);
    let current = null,
      mode = "view",
      busy = false,
      delTarget = null,
      delBusy = false;
    const today = new Date().toISOString().slice(0, 10);
    const mask = (a) => (a ? "XXXX XXXX " + a.slice(-4) : "-");
    const dleft = (d) =>
      d ? Math.ceil((new Date(d) - new Date(today)) / 86400000) : null;
    const warn = (label, d) => {
      const n = dleft(d);
      if (n === null) return "";
      if (n < 0) return `<span class="chip-w bad">${label} expired</span>`;
      if (n <= 90) return `<span class="chip-w">${n} days left</span>`;
      return "";
    };
    const nice = (d) =>
      d
        ? new Date(d).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })
        : "-";
    const skCards = () =>
      Array.from(
        { length: 4 },
        () =>
          '<div class="cust"><div class="cust-top"><span class="sk" style="width:48px;height:48px;border-radius:15px"></span><div style="flex:1;display:grid;gap:8px"><span class="sk w40"></span><span class="sk w60"></span></div></div><span class="sk"></span><span class="sk w60"></span><span class="sk"></span></div>',
      ).join("");

    function cards(list) {
      if (!list.length) {
        grid.innerHTML = `<div style="grid-column:1/-1;background:#fff;border:1px solid var(--line);border-radius:20px">${emptyState("users", "No customers found", "Try another search, or add a new customer.")}</div>`;
        return;
      }
      grid._list = list;
      grid.innerHTML = list
        .map(
          (c, i) => `<article class="cust">
        <div class="cust-top"><span class="cav">${initial(c.name)}</span><div><span class="recbadge">Record ${esc(c.record_number)}</span><h3>${esc(c.name)}</h3></div></div>
        <div class="kv"><span>Phone</span><b>${esc(c.phone_number)}</b><span>Aadhaar</span><b>${esc(mask(c.aadhaar_number))}</b><span>PAN</span><b>${esc(c.pan_number || "-")}</b>
        <span>Passport</span><b>${esc(c.passport_number || "-")}${warn("Passport", c.passport_expiry_date)}</b><span>FRRO expiry</span><b>${esc(nice(c.frro_expiry_date))}${warn("FRRO", c.frro_expiry_date)}</b><span>Nationality</span><b>${esc(c.nationality || "-")}</b></div>
        <div class="acts"><button class="btn btn-sm btn-ghost" data-act="view" data-idx="${i}">View</button><button class="btn btn-sm btn-navy" data-act="edit" data-idx="${i}">${ICON.edit}Edit</button>${admin ? `<button class="btn btn-sm btn-danger-o" data-act="delete" data-idx="${i}" aria-label="Delete record ${esc(c.record_number)}">${ICON.trash}</button>` : ""}</div></article>`,
        )
        .join("");
    }
    async function search(term) {
      setParam("q", term.trim());
      grid.innerHTML = skCards();
      try {
        const data = await call("wu_search", { p_query: term });
        if (my !== runId) return;
        cards(uniq(data));
      } catch (e) {
        if (!e.unauthorized)
          grid.innerHTML = `<div style="grid-column:1/-1;background:#fff;border:1px solid var(--line);border-radius:20px">${emptyState("alert", "Could not load customers", "Please check your connection and try again.")}</div>`;
      }
    }
    q.value = getParam("q") || "";
    $("#sform").addEventListener("submit", (e) => {
      e.preventDefault();
      search(q.value);
    });
    grid.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-act]");
      if (!b) return;
      const c = grid._list[+b.dataset.idx];
      if (!c) return;
      if (b.dataset.act === "delete") askDelete(c);
      else openDlg(b.dataset.act, c);
    });
    $("#add-btn").addEventListener("click", () => openDlg("add", null));

    function setMode(m) {
      mode = m;
      const ro = m === "view";
      F.forEach((k) => {
        const x = el(k);
        if (x.tagName === "SELECT") x.disabled = ro;
        else x.readOnly = ro;
      });
      $("#dlg-title").textContent =
        m === "add"
          ? "Add new customer"
          : current
            ? current.name
            : "Customer details";
      $("#dlg-sub").textContent =
        m === "add"
          ? "Fill in the details below"
          : m === "edit"
            ? "Update the details, then save"
            : "Read-only view";
      $("#dlg-rec").textContent = current
        ? "Record " + current.record_number
        : "New record";
      $("#b-edit").hidden = m !== "view";
      $("#b-save").hidden = m === "view";
      $("#b-cancel").textContent = m === "view" ? "Close" : "Cancel";
      $("#b-del").hidden = !(admin && current && m === "view");
      $("#ferr").hidden = true;
      $$(".invalid", form).forEach((x) => x.classList.remove("invalid"));
      $$(".err", form).forEach((x) => (x.textContent = ""));
    }
    function fill(c) {
      F.forEach((k) => (el(k).value = (c && c[k]) || ""));
    }
    function openDlg(m, c) {
      current = c;
      fill(c);
      setMode(m);
      if (!dlg.open) dlg.showModal();
      (m === "view" ? $("#b-edit") : el("name")).focus();
    }
    $("#b-edit").addEventListener("click", () => setMode("edit"));
    $("#b-cancel").addEventListener("click", () => {
      if (mode === "edit" && current) {
        fill(current);
        setMode("view");
      } else closeDlg(dlg);
    });
    $("#x").addEventListener("click", () => closeDlg(dlg));
    $("#b-del").addEventListener("click", () => current && askDelete(current));

    function askDelete(c) {
      delTarget = c;
      $("#d-msg").textContent =
        `Record ${c.record_number} (${c.name}) will be permanently deleted, including all of its identity and passport details.`;
      $("#d-err").hidden = true;
      ddlg.showModal();
    }
    $("#d-cancel").addEventListener("click", () => closeDlg(ddlg));
    $("#d-ok").addEventListener("click", async () => {
      if (delBusy || !delTarget) return;
      delBusy = true;
      $("#d-ok").disabled = true;
      $("#d-err").hidden = true;
      try {
        await call("wu_delete", { p_id: delTarget.id });
        closeDlg(ddlg);
        if (dlg.open) closeDlg(dlg);
        toast("Customer record deleted");
        delTarget = null;
        current = null;
        search(q.value);
      } catch (err) {
        if (!err.unauthorized) {
          $("#d-err").textContent = err.forbidden
            ? "Only an admin can delete records."
            : "Could not delete the record. Please try again.";
          $("#d-err").hidden = false;
        }
      }
      delBusy = false;
      $("#d-ok").disabled = false;
    });

    const bad = (k, m) => {
      el(k).classList.add("invalid");
      const n = $(`[data-for="${k}"]`);
      if (n) n.textContent = m;
      return false;
    };
    function validate() {
      let ok = true,
        first = null;
      const b = (k, m) => {
        bad(k, m);
        ok = false;
        first = first || el(k);
      };
      $$(".invalid", form).forEach((x) => x.classList.remove("invalid"));
      $$(".err", form).forEach((x) => (x.textContent = ""));
      const v = (k) => el(k).value.trim();
      if (v("name").length < 2) b("name", "Enter the customer name.");
      if (!/^[0-9+()\s-]{7,20}$/.test(v("phone_number")))
        b("phone_number", "Enter a valid phone number.");
      if (
        v("aadhaar_number") &&
        !/^[0-9]{12}$/.test(v("aadhaar_number").replace(/\s/g, ""))
      )
        b("aadhaar_number", "Aadhaar must be 12 digits.");
      if (
        v("pan_number") &&
        !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v("pan_number").toUpperCase())
      )
        b("pan_number", "PAN format: ABCDE1234F.");
      if (
        v("passport_number") &&
        !/^[A-Z0-9]{6,9}$/.test(v("passport_number").toUpperCase())
      )
        b("passport_number", "Passport is 6 to 9 letters or digits.");
      if (v("date_of_birth") && v("date_of_birth") > today)
        b("date_of_birth", "Date of birth cannot be in the future.");
      if (
        v("passport_issue_date") &&
        v("passport_expiry_date") &&
        v("passport_expiry_date") < v("passport_issue_date")
      )
        b("passport_expiry_date", "Expiry must be after the issue date.");
      if (first) first.focus();
      return ok;
    }
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy || mode === "view" || !validate()) return;
      const data = {};
      F.forEach((k) => (data[k] = el(k).value.trim()));
      busy = true;
      $("#b-save").disabled = true;
      $("#b-save .label").textContent = "Saving…";
      $("#ferr").hidden = true;
      try {
        const saved = await call("wu_save", {
          p_id: current ? current.id : null,
          p_data: data,
        });
        const wasNew = !current;
        current = saved;
        fill(saved);
        setMode("view");
        toast(wasNew ? "Customer added" : "Customer updated");
        q.value = saved.record_number;
        search(saved.record_number);
      } catch (err) {
        if (!err.unauthorized) {
          $("#ferr").textContent =
            /check constraint|invalid input|violates/i.test(err.message)
              ? "One of the values is not in a valid format. Please review the fields."
              : "Could not save. Please try again.";
          $("#ferr").hidden = false;
        }
      }
      busy = false;
      $("#b-save").disabled = false;
      $("#b-save .label").textContent = "Save";
    });
    search(q.value);
  }

  /* ---- staff & roles ---- */
  const STAFF_ERR = {
    weak_password:
      "The password needs at least 8 characters, a letter and a number.",
    invalid_username: "Enter a username of at least 3 characters.",
    invalid_name: "Enter the staff member's name (2 to 60 characters).",
    invalid_phone: "Enter a valid phone number or leave it blank.",
    invalid_manager: "Choose a valid manager.",
    last_admin: "There must always be at least one active admin.",
    invalid_role: "Choose a role.",
  };
  async function staffPage() {
    const my = ++runId;
    hydrate();
    const s = await guard("staff", ["admin", "manager"]);
    if (!s || my !== runId) return;
    const admin = s.role === "admin",
      cols = 6;
    $("#staff-title").textContent = admin ? "Staff & roles" : "My team";
    $("#staff-sub").textContent = admin
      ? "Create staff accounts, set their role and who they report to."
      : "The staff members assigned to you. You can edit their details.";
    $("#st-add").hidden = !admin;
    $("#th-staff-act").hidden = false;
    $("#plan-card").hidden = !admin;
    const body = $("#staff-rows"),
      dlg = $("#stdlg"),
      form = $("#stform"),
      err = $("#st-err");
    const f = (k) => $("#st_" + k);
    let list = [],
      editing = null,
      busy = false;
    body.innerHTML = skRows(cols, 4);
    function render() {
      if (!list.length) {
        body.innerHTML = `<tr><td colspan="${cols}">${emptyState("shield", admin ? "No staff yet" : "No staff assigned to you yet", admin ? "Add your first staff member to get started." : "Ask an admin to assign staff to you.")}</td></tr>`;
        return;
      }
      body.innerHTML = list
        .map(
          (
            u,
            i,
          ) => `<tr class="${u.active ? "" : "inactive"}"><td data-label="Name"><div class="who"><span class="av2">${initial(u.display_name)}</span><div><span class="nm">${esc(u.display_name)}</span><span class="sm">${esc(u.username)}</span></div></div></td>
        <td data-label="Role"><span class="rolepill ${esc(u.role)}">${esc(ROLE[u.role] || u.role)}</span></td><td data-label="Reports to">${u.manager_name ? esc(u.manager_name) : '<span class="muted">-</span>'}</td>
        <td data-label="Phone">${u.phone ? esc(u.phone) : '<span class="muted">-</span>'}</td><td data-label="Status"><span class="pill ${u.active ? "Read" : "Off"}">${u.active ? "Active" : "Inactive"}</span></td>
        <td data-label="Action"><button class="btn btn-sm btn-ghost" data-idx="${i}">${ICON.edit}Edit</button></td></tr>`,
        )
        .join("");
    }
    async function load() {
      try {
        const data = await call("staff_list");
        if (my !== runId) return;
        list = uniq(data);
        render();
      } catch (e) {
        if (e.forbidden) return goHome();
        if (!e.unauthorized)
          body.innerHTML = `<tr><td colspan="${cols}">${emptyState("alert", "Could not load staff", "Please refresh the page.")}</td></tr>`;
      }
    }
    function managersFor(id, selected) {
      const opts = list.filter(
        (u) =>
          u.active &&
          (u.role === "manager" || u.role === "admin") &&
          u.id !== id,
      );
      f("manager").innerHTML =
        '<option value="">No manager</option>' +
        opts
          .map(
            (u) =>
              `<option value="${esc(u.id)}" ${u.id === selected ? "selected" : ""}>${esc(u.display_name)} (${esc(ROLE[u.role])})</option>`,
          )
          .join("");
    }
    function openDlg(u) {
      editing = u;
      form.reset();
      err.hidden = true;
      $$(".invalid", form).forEach((x) => x.classList.remove("invalid"));
      $("#st-title").textContent = u ? "Edit staff" : "Add staff";
      f("display_name").value = u ? u.display_name : "";
      f("username").value = u ? u.username : "";
      f("role").value = u ? u.role : "staff";
      f("phone").value = u && u.phone ? u.phone : "";
      f("active").checked = u ? u.active : true;
      f("password").value = "";
      $("#st-pw-label").textContent = u
        ? "New password (leave blank to keep the current one)"
        : "Password";
      managersFor(u && u.id, u && u.manager_id);
      syncRole();
      const locked = !admin && !!u;
      f("role").disabled = locked;
      f("manager").disabled = locked;
      $("#st-access").style.display = admin ? "" : "none";
      $("#st-access-h").hidden = !admin;
      dlg.showModal();
      f("display_name").focus();
    }
    const syncRole = () => {
      $("#st-mgr-field").hidden = f("role").value === "admin";
    };
    f("role").addEventListener("change", syncRole);
    $("#st-add").addEventListener("click", () => openDlg(null));
    body.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-idx]");
      if (b) openDlg(list[+b.dataset.idx]);
    });
    $("#st-x").addEventListener("click", () => closeDlg(dlg));
    $("#st-cancel").addEventListener("click", () => closeDlg(dlg));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (busy) return;
      const pw = f("password").value,
        show = (m) => {
          err.textContent = m;
          err.hidden = false;
        };
      err.hidden = true;
      if (f("display_name").value.trim().length < 2)
        return show("Enter the staff member's name.");
      if (f("username").value.trim().length < 3)
        return show("Enter a username of at least 3 characters.");
      if (!editing && !pw) return show("Set a password for the new account.");
      if (pw && (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)))
        return show(STAFF_ERR.weak_password);
      const data = {
        display_name: f("display_name").value.trim(),
        username: f("username").value.trim(),
        role: f("role").value,
        manager_id: f("role").value === "admin" ? "" : f("manager").value,
        phone: f("phone").value.trim(),
        active: f("active").checked,
        password: pw,
      };
      busy = true;
      $("#st-save").disabled = true;
      try {
        await call("staff_save", {
          p_id: editing ? editing.id : null,
          p_data: data,
        });
        closeDlg(dlg);
        toast(editing ? "Staff updated" : "Staff added");
        load();
      } catch (e2) {
        if (!e2.unauthorized)
          show(
            e2.code === "23505"
              ? "That username is already in use."
              : STAFF_ERR[e2.message] || "Could not save. Please try again.",
          );
      }
      busy = false;
      $("#st-save").disabled = false;
    });
    load();
  }

  /* ---- activity (admin only) ---- */
  const ACT = {
    login: "Signed in",
    logout: "Signed out",
    enquiry_read: "Enquiry handled",
    customer_created: "Customer added",
    customer_updated: "Customer edited",
    customer_deleted: "Customer deleted",
    staff_created: "Staff created",
    staff_updated: "Staff updated",
    password_changed: "Password changed",
  };
  async function activityPage() {
    const my = ++runId;
    hydrate();
    const s = await guard("activity", ["admin"]);
    if (!s || my !== runId) return;
    const body = $("#act-rows"),
      tabs = $$(".tab", $("#a-tabs"));
    let rows = [],
      filter = getParam("f") || "all";
    if (!["all", "enquiry", "customer", "staff", "session"].includes(filter))
      filter = "all";
    body.innerHTML = skRows(4, 6);
    function render() {
      tabs.forEach((t) => t.classList.toggle("on", t.dataset.f === filter));
      const list = rows.filter((r) => filter === "all" || r.entity === filter);
      body.innerHTML = list.length
        ? list
            .map(
              (r) =>
                `<tr><td data-label="When" class="nowrap">${esc(fmt(r.created_at))}</td><td data-label="Who"><span class="nm">${esc(r.actor_name)}</span></td><td data-label="Action"><span class="pill ${r.action === "customer_deleted" ? "Unread" : r.action === "enquiry_read" ? "Read" : "New"}">${esc(ACT[r.action] || r.action)}</span></td><td data-label="Details">${esc(r.detail || "")}</td></tr>`,
            )
            .join("")
        : `<tr><td colspan="4">${emptyState("list", "No activity yet", "Actions taken by your team will be listed here.")}</td></tr>`;
    }
    tabs.forEach((t) =>
      t.addEventListener("click", () => {
        filter = t.dataset.f;
        setParam("f", filter === "all" ? "" : filter);
        render();
      }),
    );
    try {
      const data = await call("activity_list", { p_limit: 300 });
      if (my !== runId) return;
      rows = uniq(data);
      render();
    } catch (e) {
      if (e.forbidden) return goHome();
      if (!e.unauthorized)
        body.innerHTML = `<tr><td colspan="4">${emptyState("alert", "Could not load activity", "Please refresh the page.")}</td></tr>`;
    }
  }

  const page = document.body.dataset.page;
  const PAGES = {
    login: loginPage,
    enquiries: enquiriesPage,
    "wu-customers": customersPage,
    staff: staffPage,
    activity: activityPage,
  };
  if (page && PAGES[page]) PAGES[page]();
})();
