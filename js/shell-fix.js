/* Shared shell: loads the logged-in styles on every page and sets relevant icons (Staff = badge, Payslips = receipt). */
(() => {
  if (window.__shellFix) return;
  window.__shellFix = true;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "../css/admin-shell.css";
  document.head.appendChild(link);
  const ICON = {
    badge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M8 18c.8-1.6 2.2-2.5 4-2.5s3.2.9 4 2.5"/></svg>',
    receipt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>'
  };
  const fix = () => {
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
  new MutationObserver(fix).observe(document.body, { childList: true, subtree: true });
  fix();
})();
