/* Night mode switch (website and login), remembered per browser. Adds the account menu on phones in the admin portal. */
(() => {
  "use strict";
  const KEY = "alain_theme";
  const root = document.documentElement;
  const isDark = () => root.getAttribute("data-theme") === "dark";
  const setDark = (on) => { root.setAttribute("data-theme", on ? "dark" : "light"); try { localStorage.setItem(KEY, on ? "dark" : "light"); } catch (_) { /* storage blocked */ } };
  let saved = null; try { saved = localStorage.getItem(KEY); } catch (_) { /* none */ }
  root.setAttribute("data-theme", saved === "dark" ? "dark" : "light");

  const makeSwitch = (cls) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "theme-switch " + cls; b.setAttribute("role", "switch"); b.setAttribute("aria-label", "Night mode");
    b.innerHTML = '<span class="ts-track"><span class="ts-knob"></span></span><span class="ts-text">Night mode</span>';
    const sync = () => b.setAttribute("aria-checked", String(isDark()));
    b.addEventListener("click", () => { setDark(!isDark()); document.querySelectorAll(".theme-switch").forEach((s) => s.setAttribute("aria-checked", String(isDark()))); });
    sync(); return b;
  };
  // website header
  const navCta = document.querySelector(".site-header .nav-cta");
  if (navCta) navCta.parentNode.insertBefore(makeSwitch("in-header"), navCta);
  // login card
  const card = document.querySelector(".login-card");
  if (card) card.insertBefore(makeSwitch("in-login"), card.firstChild);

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
      ${hasPw ? '<button type="button" class="prof-item" data-act="pw">Change password</button>' : ""}
      <button type="button" class="prof-item danger" data-act="out">Logout</button></div>`;
    document.body.appendChild(menu);
    side.appendChild(btn);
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
