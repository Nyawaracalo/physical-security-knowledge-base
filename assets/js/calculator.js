/* 5-Year Physical Security TCO Calculator — implements Article 01's illustrative modeled scenarios.
   Source: "5-Year Total Cost of Ownership (TCO) for Physical Security" (/articles/cloud-vs-hybrid-vs-onprem-tco/),
   section "Explicit Modeling Assumptions". Mirrors scripts/tco_model.py. */
(function () {
  "use strict";
  var form = document.getElementById("tco-form");
  if (!form) return;

  var ARCH = [
    { key: "cloud", name: "Proprietary Cloud (VSaaS/ACaaS)", short: "Cloud", color: "#1D4ED8" },
    { key: "hybrid", name: "Open-Hardware Hybrid (ONVIF + Mercury)", short: "Hybrid", color: "#B45309" },
    { key: "onprem", name: "On-Premises Enterprise (Milestone Pro+ & Mercury)", short: "On-Prem", color: "#047857" }
  ];
  var INSTALL_CAM = 600, INSTALL_DOOR = 1800, RATE = 85;
  var P = {
    cloud: { cam_hw: 1199, controller: 1999, reader: 349, lic_cam: 249, lic_door: 249, mobile_pack: 199, infra_site: 2500, h1: 4, h4: 10, refresh: 0, exit_cam: 1050, exit_door: 1250 },
    hybrid: { cam_hw: 750, gateway: 3500, ctrl10: 4500, reader: 320, lic_cam: 140, lic_door: 180, mobile_user: 6, infra_site: 2500, commission: 1000, h1: 6, h4: 16, refresh: 800, exit_gateway: 3500, exit_cam: 150, exit_door: 200 },
    onprem: { cam_hw: 750, server1: 7500, serverN: 6500, central: 4500, ctrl10: 4500, reader: 320, badge: 8, churn: 0.15, vms_base: 524, vms_cam: 177, care: 33, pacs_base: 2500, pacs_door: 150, sma: 0.18, infra_site: 3500, commission: 2500, h1: 12, h4: 32, refresh: 2500, exit_cam: 200, exit_door: 250 }
  };
  var RET = { cloud: [[30, 0], [90, 1400], [365, 4300]], hybrid: [[30, 0], [90, 96], [365, 380]], onprem: [[30, 0], [90, 80], [365, 340]] };

  function num(id, fb) { var el = document.getElementById(id); if (!el) return fb; var v = parseFloat(el.value); return isFinite(v) && v >= 0 ? v : fb; }
  function checked(id, fb) { var el = document.getElementById(id); return el ? el.checked : fb; }
  function retInc(a, d) {
    var p = RET[a];
    if (d <= 30) return 0;
    for (var i = 0; i < p.length - 1; i++) {
      if (d <= p[i + 1][0]) return p[i][1] + (p[i + 1][1] - p[i][1]) * (d - p[i][0]) / (p[i + 1][0] - p[i][0]);
    }
    var a0 = p[p.length - 2], a1 = p[p.length - 1];
    return a1[1] + (a1[1] - a0[1]) * (d - a1[0]) / (a1[0] - a0[0]);
  }
  function hours(a, sites) { var p = P[a]; if (sites <= 1) return p.h1; return p.h1 + (p.h4 - p.h1) * (sites - 1) / 3; }

  function readInputs() {
    return {
      cameras: Math.round(num("in-cameras", 25)),
      doors: Math.round(num("in-doors", 10)),
      users: Math.round(num("in-users", 150)),
      sites: Math.max(1, Math.round(num("in-sites", 1))),
      retention: Math.max(1, Math.round(num("in-retention", 30))),
      includeLabor: checked("in-labor", true),
      includeExit: checked("in-exit", true)
    };
  }

  function compute(s) {
    var sites = Math.max(1, s.sites), dps = s.doors / sites, out = {};
    var units10 = s.doors ? sites * Math.max(1, Math.ceil(dps / 10 - 1e-9)) : 0;
    var p, hw, ret, install, sw, refresh, laborAnnual, exit_, upfront, annualRec;

    p = P.cloud;
    var controllers = sites * Math.ceil(dps / 4 - 1e-9);
    hw = s.cameras * p.cam_hw + controllers * p.controller + s.doors * p.reader;
    ret = s.cameras * retInc("cloud", s.retention);
    install = s.cameras * INSTALL_CAM + s.doors * INSTALL_DOOR + sites * p.infra_site;
    var packs = s.users ? Math.ceil(s.users / 20) : 0;
    sw = 5 * (s.cameras * p.lic_cam + s.doors * p.lic_door + packs * p.mobile_pack);
    refresh = sites * p.refresh;
    laborAnnual = hours("cloud", sites) * 12 * RATE;
    exit_ = s.cameras * p.exit_cam + s.doors * p.exit_door;
    out.cloud = { hardware: hw, retention: ret, install: install, software: sw, refresh: refresh, labor: laborAnnual * 5, exit: exit_, upfront_software: 0, annual_recurring: sw / 5 + (s.includeLabor ? laborAnnual : 0) };

    p = P.hybrid;
    hw = s.cameras * p.cam_hw + sites * p.gateway + units10 * p.ctrl10 + s.doors * p.reader;
    ret = s.cameras * retInc("hybrid", s.retention);
    install = s.cameras * INSTALL_CAM + s.doors * INSTALL_DOOR + sites * (p.infra_site + p.commission);
    sw = 5 * (s.cameras * p.lic_cam + s.doors * p.lic_door + s.users * p.mobile_user);
    refresh = sites * p.refresh;
    laborAnnual = hours("hybrid", sites) * 12 * RATE;
    exit_ = sites * p.exit_gateway + s.cameras * p.exit_cam + s.doors * p.exit_door;
    out.hybrid = { hardware: hw, retention: ret, install: install, software: sw, refresh: refresh, labor: laborAnnual * 5, exit: exit_, upfront_software: 0, annual_recurring: sw / 5 + (s.includeLabor ? laborAnnual : 0) };

    p = P.onprem;
    var server = sites === 1 ? p.server1 : sites * p.serverN + p.central;
    hw = s.cameras * p.cam_hw + server + units10 * p.ctrl10 + s.doors * p.reader + s.users * p.badge;
    ret = s.cameras * retInc("onprem", s.retention);
    install = s.cameras * INSTALL_CAM + s.doors * INSTALL_DOOR + sites * (p.infra_site + p.commission);
    var perpetual = p.vms_base + s.cameras * p.vms_cam + p.pacs_base + s.doors * p.pacs_door;
    var annualSw = s.cameras * p.care + p.sma * (p.pacs_base + s.doors * p.pacs_door) + s.users * p.badge * p.churn;
    refresh = sites * p.refresh;
    laborAnnual = hours("onprem", sites) * 12 * RATE;
    exit_ = s.cameras * p.exit_cam + s.doors * p.exit_door;
    out.onprem = { hardware: hw, retention: ret, install: install, software: perpetual + 5 * annualSw, refresh: refresh, labor: laborAnnual * 5, exit: exit_, upfront_software: perpetual, annual_recurring: annualSw + (s.includeLabor ? laborAnnual : 0) };

    ARCH.forEach(function (a) {
      var r = out[a.key];
      r.labor_counted = s.includeLabor ? r.labor : 0;
      r.exit_counted = s.includeExit ? r.exit : 0;
      r.direct = r.hardware + r.retention + r.install + r.software + r.refresh;
      r.burdened = r.direct + r.labor_counted;
      r.total = r.burdened + r.exit_counted;
      var y1 = r.hardware + r.retention + r.install + r.upfront_software + r.annual_recurring;
      r.cumulative = [y1];
      for (var y = 2; y <= 5; y++) r.cumulative.push(r.cumulative[y - 2] + r.annual_recurring + (y === 4 ? r.refresh : 0));
      r.year1_upfront = r.hardware + r.retention + r.install + r.upfront_software;
    });
    return out;
  }

  function usd(n) { return "$" + Math.round(n).toLocaleString("en-US"); }
  function lowestAt(out, idx, final) {
    var best = null;
    ARCH.forEach(function (a) {
      var v = final ? out[a.key].total : out[a.key].cumulative[idx];
      if (best === null || v < best.v - 0.5) best = { key: a.key, short: a.short, v: v };
    });
    return best;
  }
  function breakEven(out, s) {
    var y1 = lowestAt(out, 0, false);
    var fin = lowestAt(out, 4, true);
    var basis = s.includeLabor ? "fully burdened" : "direct vendor cash";
    if (y1.key === fin.key) {
      return { year: null, text: "<strong>No change in leader:</strong> " + y1.short + " has the lowest " + basis + " cumulative cost at the end of Year 1 and the lowest 5-year total" + (s.includeExit ? " including exit cost" : "") + "." };
    }
    for (var y = 1; y < 5; y++) {
      if (lowestAt(out, y, false).key === fin.key) {
        return { year: y + 1, text: "<strong>Crossover: Year " + (y + 1) + ".</strong> " + y1.short + " is lowest at the end of Year 1, but " + fin.short + " becomes the lowest " + basis + " cumulative cost by the end of Year " + (y + 1) + " and has the lowest 5-year total" + (s.includeExit ? " including exit cost" : "") + "." };
      }
    }
    return { year: 5, text: "<strong>Exit-cost effect:</strong> " + y1.short + " leads through Year 5 before exit costs; " + fin.short + " has the lowest total once Year-5 exit / switching cost is included." };
  }

  function renderBars(out) {
    var svg = document.getElementById("tco-bars");
    if (!svg) return;
    var W = 720, rowH = 64, top = 10, labelW = 110, right = 110;
    var max = Math.max.apply(null, ARCH.map(function (a) { return out[a.key].total; })) || 1;
    var plotW = W - labelW - right;
    svg.setAttribute("viewBox", "0 0 " + W + " " + (top + ARCH.length * rowH + 10));
    var parts = [];
    ARCH.forEach(function (a, i) {
      var r = out[a.key], y = top + i * rowH, scale = plotW / max;
      var segs = [
        { v: r.hardware + r.retention + r.install, op: 1 },
        { v: r.software, op: 0.7 },
        { v: r.labor_counted + r.refresh, op: 0.45 },
        { v: r.exit_counted, op: 0.22 }
      ];
      parts.push('<text x="0" y="' + (y + 30) + '" font-size="15" font-weight="600" fill="#0F172A">' + a.short + "</text>");
      var x = labelW;
      segs.forEach(function (sg) {
        var w = Math.max(0, sg.v * scale);
        parts.push('<rect x="' + x.toFixed(1) + '" y="' + (y + 12) + '" width="' + w.toFixed(1) + '" height="28" fill="' + a.color + '" fill-opacity="' + sg.op + '"></rect>');
        x += w;
      });
      parts.push('<text x="' + (x + 8).toFixed(1) + '" y="' + (y + 31) + '" font-size="14" font-weight="700" fill="#0F172A">' + usd(r.total) + "</text>");
    });
    svg.innerHTML = '<title id="tco-bars-title">Five-year total cost by architecture</title>' + parts.join("");
    svg.setAttribute("aria-label", "Horizontal bar chart of 5-year total cost: " + ARCH.map(function (a) { return a.short + " " + usd(out[a.key].total); }).join(", "));
  }

  function setText(id, v) { var el = document.getElementById(id); if (el) el.textContent = v; }

  function render(pushUrl) {
    var s = readInputs();
    var out = compute(s);
    var low = lowestAt(out, 4, true);
    ARCH.forEach(function (a) {
      var r = out[a.key], k = a.key;
      setText("kpi-" + k + "-total", usd(r.total));
      setText("kpi-" + k + "-direct", usd(r.direct));
      setText("kpi-" + k + "-burdened", usd(r.burdened));
      var card = document.getElementById("kpi-" + k);
      if (card) card.classList.toggle("is-lowest", k === low.key);
      var map = { hw: r.hardware, ret: r.retention, inst: r.install, sw: r.software, refr: r.refresh, direct: r.direct, labor: r.labor_counted, burdened: r.burdened, exit: r.exit_counted, total: r.total };
      Object.keys(map).forEach(function (f) { setText("c-" + f + "-" + k, usd(map[f])); });
      for (var y = 1; y <= 5; y++) setText("cum-" + k + "-" + y, usd(r.cumulative[y - 1]));
      setText("cum-" + k + "-exit", usd(r.cumulative[4] + r.exit_counted));
    });
    var be = breakEven(out, s);
    var beEl = document.getElementById("breakeven");
    if (beEl) beEl.innerHTML = be.text;
    renderBars(out);
    var summary = "Illustrative 5-year TCO model (Article 01 assumptions) — " + s.cameras + " cameras, " + s.doors + " doors, " + s.users + " users, " + s.sites + " site(s), " + s.retention + "-day retention" +
      (s.includeLabor ? ", including internal IT labor" : ", excluding internal IT labor") + (s.includeExit ? ", including exit cost" : ", excluding exit cost") + ". " +
      ARCH.map(function (a) { var r = out[a.key]; return a.short + ": " + usd(r.total) + " (direct vendor cash " + usd(r.direct) + ", fully burdened " + usd(r.burdened) + ")"; }).join("; ") +
      ". Lowest: " + low.short + ". Illustrative modeled scenario, not a vendor quote.";
    var snap = document.getElementById("tco-summary-text");
    if (snap) snap.value = summary;
    document.querySelectorAll('input[name="tco_breakdown"]').forEach(function (i) { i.value = summary; });
    var live = document.getElementById("tco-live");
    if (live) live.textContent = summary;
    if (pushUrl && window.history && history.replaceState) {
      var q = new URLSearchParams();
      q.set("cameras", s.cameras); q.set("doors", s.doors); q.set("users", s.users); q.set("sites", s.sites); q.set("retention", s.retention);
      q.set("labor", s.includeLabor ? "1" : "0"); q.set("exit", s.includeExit ? "1" : "0");
      history.replaceState(null, "", "?" + q.toString() + "#calculator");
    }
    window.PSB_TCO_LAST = { inputs: s, results: out, lowest: low.key, breakEvenYear: be.year };
  }

  var qp = new URLSearchParams(window.location.search);
  [["cameras", "in-cameras"], ["doors", "in-doors"], ["users", "in-users"], ["retention", "in-retention"], ["sites", "in-sites"]].forEach(function (p) {
    if (qp.has(p[0]) && isFinite(parseFloat(qp.get(p[0])))) document.getElementById(p[1]).value = Math.max(0, parseFloat(qp.get(p[0])));
  });
  if (qp.get("exit") === "0") document.getElementById("in-exit").checked = false;
  if (qp.get("labor") === "0") document.getElementById("in-labor").checked = false;

  form.addEventListener("input", function () { render(true); });
  form.addEventListener("change", function () { render(true); });
  form.addEventListener("submit", function (e) { e.preventDefault(); render(true); });
  var reset = document.getElementById("tco-reset");
  if (reset) reset.addEventListener("click", function () { setTimeout(function () { form.reset(); render(true); }, 0); });
  document.querySelectorAll("[data-preset]").forEach(function (b) {
    b.addEventListener("click", function () {
      var v = b.getAttribute("data-preset").split(",").map(Number);
      document.getElementById("in-cameras").value = v[0];
      document.getElementById("in-doors").value = v[1];
      document.getElementById("in-users").value = v[2];
      document.getElementById("in-sites").value = v[3];
      document.getElementById("in-retention").value = 30;
      render(true);
    });
  });

  var copyBtn = document.getElementById("tco-copy");
  if (copyBtn) copyBtn.addEventListener("click", function () {
    var snap = document.getElementById("tco-summary-text");
    var st = document.getElementById("tco-copy-status");
    var text = snap.value + " " + window.location.href;
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { st.textContent = "Breakdown copied."; }, function () { st.textContent = "Copy failed."; });
  });
  var dl = document.getElementById("tco-csv");
  if (dl) dl.addEventListener("click", function () {
    var last = window.PSB_TCO_LAST; if (!last) return;
    var rows = [["Architecture", "Hardware (Year 1)", "Retention storage increment", "Installation & infrastructure", "Software, licenses, SMA & credentials (5-yr)", "Year-4 refresh", "Direct vendor cash (excl. IT labor)", "Internal IT labor (5-yr)", "Fully burdened 5-yr TCO (no exit)", "Year-5 exit cost", "Exit-adjusted 5-yr TCO", "Y1 cumulative", "Y2 cumulative", "Y3 cumulative", "Y4 cumulative", "Y5 cumulative"]];
    ARCH.forEach(function (a) {
      var r = last.results[a.key];
      rows.push([a.name, r.hardware, r.retention, r.install, r.software, r.refresh, r.direct, r.labor_counted, r.burdened, r.exit_counted, r.total].concat(r.cumulative).map(function (v, i) { return i === 0 ? v : Math.round(v); }));
    });
    rows.push([]);
    rows.push(["Note", "Illustrative modeled scenario using Article 01 assumptions; not a vendor quote."]);
    var csv = rows.map(function (r) { return r.map(function (c) { c = String(c == null ? "" : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "5-year-tco-breakdown.csv"; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  });

  window.PSB_TCO = { compute: compute, readInputs: readInputs };
  render(false);
})();
