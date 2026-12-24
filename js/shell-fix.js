/* Shared shell for logged-in pages: styles, Staff and Payslips icons, the profile link, and the profile photo.
   Loaded by every admin page, so it works without any other script. */
(() => {
  if (window.__shellFix) return;
  window.__shellFix = true;
  const cfg = window.AL_AIN_CONFIG || {};
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "../css/admin-shell.css";
  document.head.appendChild(link);

  const ICON = {
    badge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M8 18c.8-1.6 2.2-2.5 4-2.5s3.2.9 4 2.5"/></svg>',
    receipt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>'
  };
  const PHOTO = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+\/=]{1,120000}$/;
  const session = () => { try { return JSON.parse(sessionStorage.getItem("alain_admin") || "null") || {}; } catch (_) { return {}; } };

  // Staff = badge icon, Payslips = receipt icon
  const icons = () => {
    document.querySelectorAll(".side-nav a").forEach((a) => {
      const h = a.getAttribute("href") || "";
      const want = /\/staff\/$/.test(h) ? "badge" : /\/payslips\/$/.test(h) ? "receipt" : null;
      if (!want || a.dataset.icon === want) return;
      const holder = document.createElement("span");
      holder.innerHTML = ICON[want];
      const next = holder.firstElementChild;
      const old = a.querySelector("svg");
      if (old) old.replaceWith(next); else a.prepend(next);
      a.dataset.icon = want;
    });
  };

  // Profile: the name block in the sidebar, and a profile button on phones, both open My profile
  const profile = () => {
    const side = document.querySelector(".side");
    if (!side) return;
    const me = side.querySelector(".side-foot .me");
    if (me && !me.closest("a")) {
      const a = document.createElement("a");
      a.href = "../profile/";
      a.className = "me-wrap";
      a.setAttribute("aria-label", "Open my profile");
      me.parentNode.insertBefore(a, me);
      a.appendChild(me);
    }
    if (!side.querySelector(".prof-btn")) {
      const b = document.createElement("a");
      b.href = "../profile/";
      b.className = "prof-btn";
      b.setAttribute("aria-label", "Open my profile");
      side.appendChild(b);
    }
  };

  // Profile photo: shown in the sidebar and the phone button, in place of the initial
  const paint = (src) => {
    const init = (sessionStorage.getItem("alain_me_name") || (session().name || "?")).trim().charAt(0).toUpperCase() || "?";
    const photo = src && PHOTO.test(src) ? src : "";
    document.querySelectorAll(".side .av, .side .prof-btn").forEach((el) => {
      const key = photo + "|" + init;
      if (el.dataset.av === key) return;
      el.dataset.av = key;
      el.textContent = "";
      if (photo) {
        const im = document.createElement("img");
        im.src = photo; im.alt = "";
        el.appendChild(im);
      } else {
        el.textContent = init;
      }
    });
  };
  const refresh = async () => {
    const t = session().token;
    if (!t || !cfg.supabaseUrl) return;
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/profile_get`, { method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${cfg.supabaseAnonKey}` }, body: JSON.stringify({ p_token: t }) });
      const p = await res.json();
      if (p && typeof p === "object" && "display_name" in p) {
        sessionStorage.setItem("alain_avatar", p.avatar || "");
        sessionStorage.setItem("alain_me_name", p.display_name || "");
        paint(p.avatar || null);
      }
    } catch (_) { /* keep what is shown */ }
  };

  const run = () => { icons(); profile(); paint(sessionStorage.getItem("alain_avatar") || ""); };
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true });
  run();
  refresh();
})();
