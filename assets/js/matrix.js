/* Comparison matrix: filter pills, text search, CSV export (vanilla JS) */
(function () {
  "use strict";
  var table = document.getElementById("matrix-table");
  if (!table) return;
  var rows = Array.prototype.slice.call(table.querySelectorAll("tbody tr"));
  var pills = Array.prototype.slice.call(document.querySelectorAll("[data-matrix-filter]"));
  var searchInput = document.getElementById("matrix-search");
  var count = document.getElementById("matrix-count");
  var empty = document.getElementById("matrix-empty");
  var active = "all";

  function apply() {
    var q = (searchInput && searchInput.value || "").trim().toLowerCase();
    var shown = 0;
    rows.forEach(function (tr) {
      var cat = tr.getAttribute("data-category");
      var text = tr.textContent.toLowerCase();
      var ok = (active === "all" || cat === active) && (!q || text.indexOf(q) !== -1);
      tr.hidden = !ok;
      if (ok) shown++;
    });
    if (count) count.textContent = shown + " of " + rows.length + " rows shown";
    if (empty) empty.hidden = shown !== 0;
  }
  pills.forEach(function (p) {
    p.addEventListener("click", function () {
      active = p.getAttribute("data-matrix-filter");
      pills.forEach(function (o) { o.setAttribute("aria-pressed", o === p ? "true" : "false"); });
      apply();
    });
  });
  if (searchInput) searchInput.addEventListener("input", apply);

  function csvCell(s) { s = String(s).replace(/\s+/g, " ").trim(); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  var exportBtn = document.getElementById("matrix-export");
  if (exportBtn) exportBtn.addEventListener("click", function () {
    var headers = Array.prototype.map.call(table.querySelectorAll("thead th"), function (th) { return th.getAttribute("data-csv") || th.textContent; });
    headers.push("Architecture category");
    var lines = [headers.map(csvCell).join(",")];
    rows.forEach(function (tr) {
      if (tr.hidden) return;
      var cells = Array.prototype.map.call(tr.children, function (c) {
        var link = c.querySelector("a[href^='http']");
        var clone = c.cloneNode(true);
        clone.querySelectorAll("br").forEach(function (br) { br.replaceWith(" — "); });
        var t = clone.textContent;
        if (link && t.indexOf(link.getAttribute("href")) === -1) t += " " + link.getAttribute("href");
        return csvCell(t);
      });
      cells.push(csvCell(tr.getAttribute("data-category-label") || tr.getAttribute("data-category")));
      lines.push(cells.join(","));
    });
    var blob = new Blob(["\uFEFF" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = exportBtn.getAttribute("data-filename") || "matrix.csv";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    var st = document.getElementById("matrix-export-status");
    if (st) st.textContent = "CSV downloaded (" + (lines.length - 1) + " rows).";
  });
  apply();
})();
