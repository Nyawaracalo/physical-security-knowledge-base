/* Physical Security Brief — shared site behavior (vanilla JS, no dependencies) */
(function () {
  "use strict";
  var cfg = window.PSB_CONFIG || {};

  /* ----- Mobile nav drawer ----- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("primary-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  /* ----- Client-side search ----- */
  var indexPromise = null;
  function loadIndex() {
    if (!indexPromise) {
      indexPromise = fetch("/assets/data/search-index.json").then(function (r) { return r.json(); }).catch(function () { return []; });
    }
    return indexPromise;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function search(items, q) {
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return items.map(function (it) {
      var hay = (it.title + " " + (it.description || it.summary || "") + " " + (it.keywords || []).join(" ") + " " + it.type).toLowerCase();
      var score = 0;
      terms.forEach(function (t) {
        if (it.title.toLowerCase().indexOf(t) !== -1) score += 3;
        if (hay.indexOf(t) !== -1) score += 1;
      });
      return { it: it, score: score, all: terms.every(function (t) { return hay.indexOf(t) !== -1; }) };
    }).filter(function (r) { return r.score > 0; })
      .sort(function (a, b) { return (b.all - a.all) || (b.score - a.score); })
      .slice(0, 8).map(function (r) { return r.it; });
  }
  function renderResults(list, results, q) {
    if (!q.trim()) { list.innerHTML = ""; return; }
    if (!results.length) { list.innerHTML = '<li class="search-empty">No matches for “' + esc(q) + '”. Try “TCO”, “OSDP”, “NDAA”, or “lock-in”.</li>'; return; }
    list.innerHTML = results.map(function (r) {
      return '<li><a href="' + esc(r.url) + '"><span class="r-type">' + esc(r.type) + (r.status === "in production" ? " · In Production" : "") + '</span>' + esc(r.title) + '<span class="r-desc">' + esc(r.description || r.summary || "") + "</span></a></li>";
    }).join("");
  }
  function bindSearch(input, list) {
    if (!input || !list) return;
    input.addEventListener("input", function () {
      var q = input.value;
      loadIndex().then(function (items) { renderResults(list, search(items, q), q); });
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { var a = list.querySelector("a"); if (a) { e.preventDefault(); a.focus(); } }
      if (e.key === "Enter") { var f = list.querySelector("a"); if (f) { e.preventDefault(); window.location.href = f.getAttribute("href"); } }
    });
  }
  var dialog = document.getElementById("search-dialog");
  var dialogInput = document.getElementById("dialog-search-input");
  document.querySelectorAll("[data-search-open]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (!dialog) return;
      if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
      loadIndex();
      if (dialogInput) dialogInput.focus();
    });
  });
  document.querySelectorAll("[data-search-close]").forEach(function (btn) {
    btn.addEventListener("click", function () { if (dialog) dialog.close ? dialog.close() : dialog.removeAttribute("open"); });
  });
  bindSearch(dialogInput, document.getElementById("dialog-search-results"));
  bindSearch(document.getElementById("hero-search-input"), document.getElementById("hero-search-results"));
  document.addEventListener("keydown", function (e) {
    if ((e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) && dialog) {
      var t = e.target; if (t && /input|textarea|select/i.test(t.tagName)) return;
      e.preventDefault();
      if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
      if (dialogInput) dialogInput.focus();
    }
  });

  /* ----- TOC scroll-spy ----- */
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".toc a[href^='#']"));
  if (tocLinks.length && "IntersectionObserver" in window) {
    var map = {};
    var targets = [];
    tocLinks.forEach(function (a) {
      var id = decodeURIComponent(a.getAttribute("href").slice(1));
      var el = document.getElementById(id);
      if (el) { (map[id] = map[id] || []).push(a); if (targets.indexOf(el) === -1) targets.push(el); }
    });
    var visible = {};
    var setActive = function (id) {
      tocLinks.forEach(function (a) { a.classList.remove("is-active"); a.removeAttribute("aria-current"); });
      (map[id] || []).forEach(function (a) { a.classList.add("is-active"); a.setAttribute("aria-current", "location"); });
    };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { visible[en.target.id] = en.isIntersecting; });
      for (var i = 0; i < targets.length; i++) {
        if (visible[targets[i].id]) { setActive(targets[i].id); break; }
      }
    }, { rootMargin: "-80px 0px -65% 0px", threshold: 0 });
    targets.forEach(function (t) { io.observe(t); });
  }

  /* ----- Copy citation ----- */
  document.querySelectorAll("[data-copy-citation]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy-citation");
      var status = document.getElementById(btn.getAttribute("data-status-target"));
      function done(ok) { if (status) status.textContent = ok ? "Citation copied to clipboard." : "Copy failed — select the citation text and copy manually."; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { fallback(); });
      } else fallback();
      function fallback() {
        var ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select();
        var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(ta); done(ok);
      }
    });
  });

  /* ----- Lead capture forms -----
     Endpoint resolution order:
       1. data-endpoint on the <form> (per-form override)
       2. window.PSB_CONFIG.formEndpoint (from site.config.json at build time)
       3. none -> Netlify Forms POST to the current page if data-netlify="true" AND hosted on Netlify,
          otherwise a clearly labeled demo confirmation (nothing is transmitted). */
  function encode(data) {
    return Object.keys(data).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(data[k]); }).join("&");
  }
  document.querySelectorAll("form[data-lead-form]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var status = form.querySelector(".form-status");
      var email = form.querySelector('input[type="email"]');
      if (email && !email.checkValidity()) { email.reportValidity(); return; }
      var hp = form.querySelector('input[name="bot-field"], input[name="_gotcha"]');
      if (hp && hp.value) return;
      var fd = new FormData(form);
      var data = {};
      fd.forEach(function (v, k) { data[k] = v; });
      // Attach calculator snapshot if present
      var snap = document.getElementById("tco-summary-text");
      if (snap && form.hasAttribute("data-attach-tco")) data.tco_breakdown = snap.value;

      var endpoint = form.getAttribute("data-endpoint") || cfg.formEndpoint || "";
      var provider = form.getAttribute("data-provider") || cfg.formProvider || "auto";
      var btn = form.querySelector('button[type="submit"]');
      function setStatus(msg, ok) { if (status) { status.textContent = msg; status.classList.toggle("is-ok", !!ok); status.classList.toggle("is-error", !ok); } }

      if (endpoint) {
        if (btn) btn.disabled = true;
        setStatus("Sending…", true);
        var isFormspree = /formspree\.io/.test(endpoint);
        fetch(endpoint, {
          method: "POST",
          headers: isFormspree ? { "Content-Type": "application/json", "Accept": "application/json" } : { "Content-Type": "application/json" },
          body: JSON.stringify(data)
        }).then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          setStatus(form.getAttribute("data-success") || "Thank you — check your inbox shortly.", true);
          form.reset();
        }).catch(function () {
          setStatus("Sorry, something went wrong. Please try again.", false);
        }).then(function () { if (btn) btn.disabled = false; });
        return;
      }
      if (form.hasAttribute("data-netlify") && provider !== "demo") {
        if (btn) btn.disabled = true;
        fetch(form.getAttribute("action") || window.location.pathname, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: encode(data)
        }).then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          setStatus(form.getAttribute("data-success") || "Thank you — check your inbox shortly.", true);
          form.reset();
        }).catch(function () {
          setStatus("Demo mode: this form is not connected to a delivery endpoint yet, so nothing was sent. Configure formEndpoint in site.config.json.", false);
        }).then(function () { if (btn) btn.disabled = false; });
        return;
      }
      setStatus("Demo mode: no form endpoint is configured yet, so nothing was sent. (Your entry was validated locally.)", false);
    });
  });
})();
