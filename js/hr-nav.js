/* Adds Attendance (and Salary for admins) to the sidebar of the existing admin pages. Load after js/admin.js. */
(() => {
  "use strict";
  const KEY = "alain_admin";
  const add = () => {
    const nav = document.querySelector(".side-nav");
    if (!nav || nav.dataset.hr) return;
    let role = null;
    try {
      role = (JSON.parse(sessionStorage.getItem(KEY) || "null") || {}).role;
    } catch (_) {
      /* none */
    }
    if (!role) return;
    nav.dataset.hr = "1";
    const cur = location.pathname.split("/").filter(Boolean)[0];
    const items = [
      ["attendance", "Attendance", "calendar", ["admin", "manager", "staff"]],
      ["salary", "Salary", "wallet", ["admin"]],
      ["payslips", "Payslips", "wallet", ["admin", "manager", "staff"]],
    ];
    const ICON = {
      user: '<svg class="ic-b" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
      calendar:
        '<svg class="ic-b" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
      wallet:
        '<svg class="ic-b" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 13h2M2 10h20"/></svg>',
    };
    const anchor =
      [...nav.children].find((a) => a.textContent.trim() === "Activity") ||
      null;
    items
      .filter(([, , , roles]) => roles.includes(role))
      .forEach(([id, label, icon]) => {
        const a = document.createElement("a");
        a.href = `../${id}/`;
        a.innerHTML = ICON[icon] + label;
        if (cur === id) {
          a.className = "on";
          a.setAttribute("aria-current", "page");
        }
        nav.insertBefore(a, id === "profile" ? nav.firstChild : anchor);
      });
  };
  new MutationObserver(add).observe(document.body, {
    childList: true,
    subtree: true,
  });
  add();
})();
(function () { var s = document.createElement("script"); s.src = "../js/shell-fix.js"; document.head.appendChild(s); })();
