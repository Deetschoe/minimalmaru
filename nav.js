/* Header "Collections" menu (all pages): closes when you pick something, tap elsewhere, tab away or press Escape. */
(function () {
  "use strict";
  var menu = document.querySelector(".nav-menu");
  if (!menu) return;
  document.addEventListener("click", function (e) {
    if (!menu.open) return;
    if (!menu.contains(e.target) || e.target.closest(".nav-menu-list a")) menu.open = false;
  });
  menu.addEventListener("focusout", function (e) {
    if (menu.open && e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); }
  });
})();
