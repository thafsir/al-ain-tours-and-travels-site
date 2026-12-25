/* Night mode switch (website and login), remembered per browser. Adds the account menu on phones in the admin portal. */
(() => {
  "use strict";
  const KEY = "alain_theme";
  const root = document.documentElement;
  const isDark = () => root.getAttribute("data-theme") === "dark";
  const setDark = (on) => {
    root.setAttribute("data-theme", on ? "dark" : "light");
    try {
      sessionStorage.setItem(KEY, on ? "dark" : "light");
    } catch (_) {
      /* storage blocked */
    }
  };
  // Logged-in pages open in the theme chosen when the person signed in (kept across refreshes).
  // logged-in pages always use the light theme (night mode is off there) and load the shell styles
  const onAdminPage = !!document.querySelector(".side");
  if (onAdminPage) {
    root.setAttribute("data-theme", "light");
    if (!document.querySelector('link[href$="admin-shell.css"]')) {
      const shell = document.createElement("link");
      shell.rel = "stylesheet"; shell.href = (location.pathname.includes("/login/") ? "../css/admin-shell.css" : "../css/admin-shell.css");
      document.head.appendChild(shell);
    }
  }
  // Night mode lasts while the tab is open (it carries from page to page), but a refresh goes back to light.
  let reloaded = false;
  try {
    const nav = performance.getEntriesByType("navigation")[0];
    reloaded = !!nav && nav.type === "reload";
  } catch (_) {
    /* older browsers */
  }
  let saved = null;
  try {
    if (reloaded) sessionStorage.removeItem(KEY);
    saved = sessionStorage.getItem(KEY);
  } catch (_) {
    /* storage blocked */
  }
  if (!onAdminPage)
    root.setAttribute("data-theme", saved === "dark" ? "dark" : "light");
  // remember the theme at the moment of sign-in, so the logged-in pages match it
  const loginForm = document.getElementById("login-form");
  if (loginForm)
    loginForm.addEventListener(
      "submit",
      () => {
        try {
          localStorage.setItem(
            "alain_login_theme",
            isDark() ? "dark" : "light",
          );
        } catch (_) {
          /* blocked */
        }
      },
      true,
    );

  const makeSwitch = (cls) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "theme-switch " + cls;
    b.setAttribute("role", "switch");
    b.setAttribute("aria-label", "Night mode");
    b.innerHTML =
      '<span class="ts-track"><span class="ts-stars" aria-hidden="true"><i></i><i></i><i></i></span><span class="ts-knob" aria-hidden="true"><svg class="ts-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg><svg class="ts-moon" viewBox="0 0 24 24"><path d="M20.5 14.1A8.6 8.6 0 0 1 9.9 3.5a8.6 8.6 0 1 0 10.6 10.6z"/></svg></span></span><span class="ts-text">Night mode</span>';
    const sync = () => b.setAttribute("aria-checked", String(isDark()));
    b.addEventListener("click", () => {
      // animate colours on the whole page for a moment so the change feels smooth, not abrupt
      root.classList.add("theme-anim");
      setDark(!isDark());
      document
        .querySelectorAll(".theme-switch")
        .forEach((s) => s.setAttribute("aria-checked", String(isDark())));
      clearTimeout(window.__themeT);
      window.__themeT = setTimeout(
        () => root.classList.remove("theme-anim"),
        700,
      );
    });
    sync();
    return b;
  };
  // website header
  const navCta = document.querySelector(".site-header .nav-cta");
  if (navCta) navCta.parentNode.insertBefore(makeSwitch("in-header"), navCta);
  // logged-in admin pages: in the sidebar on desktop, and in the account menu on phones.
  // The login, reset, forgot and invite pages follow the theme but have no switch.

  // admin account menu (phone): shows name, Change password and Logout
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
  const buildProfile = (side) => {
    if (side.querySelector(".prof-btn") || !side.querySelector(".side-foot"))
      return;
    const foot = side.querySelector(".side-foot");
    const name = (foot.querySelector(".me b") || {}).textContent || "",
      role = (foot.querySelector(".me small") || {}).textContent || "";
    const initial = (name.trim().charAt(0) || "?").toUpperCase();
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "prof-btn";
    btn.setAttribute("aria-label", "Account menu");
    btn.textContent = initial;
    const menu = document.createElement("div");
    menu.className = "prof-menu";
    menu.hidden = true;
    const hasPw = !!document.querySelector("[data-pw]");
    menu.innerHTML = `<div class="prof-sheet" role="dialog" aria-label="Account">
      <div class="prof-who"><span class="prof-av">${esc(initial)}</span><div><b>${esc(name)}</b><small>${esc(role)}</small></div></div>
      <div class="prof-theme"></div>
      <a class="prof-item" href="../profile/">My profile</a>
      ${hasPw ? '<button type="button" class="prof-item" data-act="pw">Change password</button>' : ""}
      <button type="button" class="prof-item danger" data-act="out">Logout</button></div>`;
    document.body.appendChild(menu);

    side.appendChild(btn);
    paintAvatars(cachedAvatar());
    const close = () => {
      menu.classList.remove("open");
      setTimeout(() => {
        menu.hidden = true;
      }, 260);
    };
    btn.addEventListener("click", () => {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add("open"));
    });
    menu.addEventListener("click", (e) => {
      if (e.target === menu) return close();
      const it = e.target.closest("button.prof-item");
      if (!it) return;
      close();
      const target =
        it.dataset.act === "pw"
          ? document.querySelector("[data-pw]")
          : document.querySelector("[data-logout]");
      if (target) target.click();
    });
  };
  // profile photo in the phone account menu. The top bar avatar is painted only by shell-fix.js:
  // two scripts painting the same element kept overwriting each other and froze the page after sign-in.
  const cachedAvatar = () => sessionStorage.getItem("alain_avatar") || "";
  const sessionName = () => {
    try {
      return (JSON.parse(sessionStorage.getItem("alain_admin") || "null") || {}).name;
    } catch (_) {
      return "";
    }
  };
  const paintAvatars = (src) => {
    const init =
      (sessionStorage.getItem("alain_me_name") || sessionName() || "?")
        .trim()
        .charAt(0)
        .toUpperCase() || "?";
    document
      .querySelectorAll(".prof-av")
      .forEach((el) => {
        const key = (src || "") + "|" + init;
        if (el.dataset.av === key) return;
        el.dataset.av = key;
        el.innerHTML = src
          ? `<img src="${src}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">`
          : esc(init);
      });
  };
  const tokenNow = () => {
    try {
      return (
        (JSON.parse(sessionStorage.getItem("alain_admin") || "null") || {})
          .token || null
      );
    } catch (_) {
      return null;
    }
  };
  const refreshAvatar = async () => {
    const t = tokenNow();
    const cfg = window.AL_AIN_CONFIG;
    if (!t || !cfg) return;
    try {
      const res = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/profile_get`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        },
        body: JSON.stringify({ p_token: t }),
      });
      const p = await res.json();
      if (p && typeof p === "object" && "display_name" in p) {
        sessionStorage.setItem("alain_avatar", p.avatar || "");
        sessionStorage.setItem("alain_me_name", p.display_name || "");
        paintAvatars(p.avatar || null);
      }
    } catch (_) {
      /* keep what is shown */
    }
  };
  // one switch at the top right of every logged-in page (desktop); phones use the account menu instead
  const hasSide = document.querySelector(".side");

  const linkMe = (side) => {
    const me = side.querySelector(".side-foot .me");
    if (me && !me.closest("a")) {
      const a = document.createElement("a");
      a.href = "../profile/";
      a.className = "me-wrap";
      a.setAttribute("aria-label", "Open my profile");
      me.parentNode.insertBefore(a, me);
      a.appendChild(me);
    }
  };
  document.querySelectorAll(".side").forEach((side) => {
    buildProfile(side);
    linkMe(side);
    new MutationObserver(() => {
      linkMe(side);
      buildProfile(side);
      paintAvatars(cachedAvatar());
    }).observe(side, { childList: true, subtree: true });
  });
  if (hasSide) {
    paintAvatars(cachedAvatar());
    refreshAvatar();
    let tries = 0;
    const timer = setInterval(() => {
      paintAvatars(cachedAvatar());
      if (++tries > 40) clearInterval(timer);
    }, 250);
  }
})();
