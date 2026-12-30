/* Guides library filter */
(function () {
  "use strict";
  var items = Array.prototype.slice.call(document.querySelectorAll("[data-guide-item]"));
  if (!items.length) return;
  var pills = Array.prototype.slice.call(document.querySelectorAll("[data-guide-filter]"));
  var input = document.getElementById("guides-search");
  var count = document.getElementById("guides-count");
  var active = "all";
  function apply() {
    var q = (input && input.value || "").trim().toLowerCase();
    var shown = 0;
    items.forEach(function (el) {
      var types = (el.getAttribute("data-type") || "").split(" ");
      var ok = (active === "all" || types.indexOf(active) !== -1) && (!q || el.textContent.toLowerCase().indexOf(q) !== -1);
      el.hidden = !ok; if (ok) shown++;
    });
    if (count) count.textContent = shown + " of " + items.length + " resources shown";
  }
  pills.forEach(function (p) {
    p.addEventListener("click", function () {
      active = p.getAttribute("data-guide-filter");
      pills.forEach(function (o) { o.setAttribute("aria-pressed", o === p ? "true" : "false"); });
      apply();
    });
  });
  if (input) input.addEventListener("input", apply);
  var qp = new URLSearchParams(window.location.search);
  if (input && qp.get("q")) input.value = qp.get("q");
  apply();
})();
