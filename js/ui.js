/* Night mode switch (website and login), remembered per browser. Adds the account menu on phones in the admin portal. */
(() => {
  "use strict";
  const KEY = "alain_theme";
  const root = document.documentElement;
  const isDark = () => root.getAttribute("data-theme") === "dark";
  const setDark = (on) => { root.setAttribute("data-theme", on ? "dark" : "light"); try { sessionStorage.setItem(KEY, on ? "dark" : "light"); } catch (_) { /* storage blocked */ } };
  // Night mode lasts while the tab is open (it carries from page to page), but a refresh goes back to light.
  let reloaded = false;
  try { const nav = performance.getEntriesByType("navigation")[0]; reloaded = !!nav && nav.type === "reload"; } catch (_) { /* older browsers */ }
  let saved = null;
  try {
    if (reloaded) sessionStorage.removeItem(KEY);
    saved = sessionStorage.getItem(KEY);
  } catch (_) { /* storage blocked */ }
  root.setAttribute("data-theme", saved === "dark" ? "dark" : "light");

  const makeSwitch = (cls) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "theme-switch " + cls; b.setAttribute("role", "switch"); b.setAttribute("aria-label", "Night mode");
    b.innerHTML = '<span class="ts-track"><span class="ts-stars" aria-hidden="true"><i></i><i></i><i></i></span><span class="ts-knob" aria-hidden="true"><svg class="ts-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg><svg class="ts-moon" viewBox="0 0 24 24"><path d="M20.5 14.1A8.6 8.6 0 0 1 9.9 3.5a8.6 8.6 0 1 0 10.6 10.6z"/></svg></span></span><span class="ts-text">Night mode</span>';
    const sync = () => b.setAttribute("aria-checked", String(isDark()));
    b.addEventListener("click", () => {
      // animate colours on the whole page for a moment so the change feels smooth, not abrupt
      root.classList.add("theme-anim");
      setDark(!isDark());
      document.querySelectorAll(".theme-switch").forEach((s) => s.setAttribute("aria-checked", String(isDark())));
      clearTimeout(window.__themeT); window.__themeT = setTimeout(() => root.classList.remove("theme-anim"), 700);
    });
    sync(); return b;
  };
  // website header
  const navCta = document.querySelector(".site-header .nav-cta");
  if (navCta) navCta.parentNode.insertBefore(makeSwitch("in-header"), navCta);
  // logged-in admin pages: in the sidebar on desktop, and in the account menu on phones.
  // The login, reset, forgot and invite pages follow the theme but have no switch.

  // admin account menu (phone): shows name, Change password and Logout
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const buildProfile = (side) => {
    if (side.querySelector(".prof-btn") || !side.querySelector(".side-foot")) return;
    const foot = side.querySelector(".side-foot");
    const name = (foot.querySelector(".me b") || {}).textContent || "", role = (foot.querySelector(".me small") || {}).textContent || "";
    const initial = (name.trim().charAt(0) || "?").toUpperCase();
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "prof-btn"; btn.setAttribute("aria-label", "Account menu"); btn.textContent = initial;
    const menu = document.createElement("div"); menu.className = "prof-menu"; menu.hidden = true;
    const hasPw = !!document.querySelector("[data-pw]");
    menu.innerHTML = `<div class="prof-sheet" role="dialog" aria-label="Account">
      <div class="prof-who"><span class="prof-av">${esc(initial)}</span><div><b>${esc(name)}</b><small>${esc(role)}</small></div></div>
      <div class="prof-theme"></div>
      ${hasPw ? '<button type="button" class="prof-item" data-act="pw">Change password</button>' : ""}
      <button type="button" class="prof-item danger" data-act="out">Logout</button></div>`;
    document.body.appendChild(menu);
    menu.querySelector(".prof-theme").appendChild(makeSwitch("in-menu"));
    side.appendChild(btn);
    if (!foot.querySelector(".theme-switch")) foot.insertBefore(makeSwitch("in-side"), foot.firstChild);
    const close = () => { menu.classList.remove("open"); setTimeout(() => { menu.hidden = true; }, 260); };
    btn.addEventListener("click", () => { menu.hidden = false; requestAnimationFrame(() => menu.classList.add("open")); });
    menu.addEventListener("click", (e) => {
      if (e.target === menu) return close();
      const it = e.target.closest(".prof-item"); if (!it) return;
      close();
      const target = it.dataset.act === "pw" ? document.querySelector("[data-pw]") : document.querySelector("[data-logout]");
      if (target) target.click();
    });
  };
  document.querySelectorAll(".side").forEach((side) => {
    buildProfile(side);
    new MutationObserver(() => buildProfile(side)).observe(side, { childList: true, subtree: true });
  });
})();
