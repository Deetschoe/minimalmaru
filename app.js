(function () {
  "use strict";

  var CONFIG = window.MINIMARU_CONFIG || {};
  var MIN = CONFIG.MIN_PICKS || 2;
  var MAX = CONFIG.MAX_PICKS || 4;
  var PRODUCTS = (window.MINIMARU_PRODUCTS || []).filter(function (p) { return !p.hidden; });
  var BY_ID = {};
  PRODUCTS.forEach(function (p) { BY_ID[p.id] = p; });

  // The designs picked so far: { id, size }.
  var picks = [];

  var activeFilter = "All";
  // Size chosen on a card before it has been added to the picks.
  var cardSize = {};

  // ---------- helpers ----------

  function $(sel, root) { return (root || document).querySelector(sel); }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === false || v == null) return;
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), v);
      else if (v === true) node.setAttribute(k, "");
      else node.setAttribute(k, v);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  function available(p) {
    return p.sizes.filter(function (s) { return p.soldOut.indexOf(s) === -1; });
  }
  function isOneSize(p) { return p.sizes.length === 1; }
  function imgSrc(p, n) { return "assets/products/" + p.id + "-" + n + ".webp"; }

  function completePicks() {
    return picks.filter(function (k) { return k.id && k.size; });
  }
  function pickIndex(id) {
    for (var i = 0; i < picks.length; i++) if (picks[i].id === id) return i;
    return -1;
  }

  function sizeOptions(p, selected, placeholder) {
    var opts = [el("option", { value: "", text: placeholder })];
    p.sizes.forEach(function (s) {
      var out = p.soldOut.indexOf(s) !== -1;
      var o = el("option", { value: s, text: out ? s + " — Sold out" : s, disabled: out });
      if (s === selected && !out) o.selected = true;
      opts.push(o);
    });
    return opts;
  }

  // ---------- picks state ----------

  function addPick(id, size) {
    if (pickIndex(id) !== -1) return true;
    var empty = -1;
    for (var i = 0; i < picks.length; i++) if (!picks[i].id) { empty = i; break; }
    if (empty !== -1) picks[empty] = { id: id, size: size };
    else if (picks.length < MAX) picks.push({ id: id, size: size });
    else return false;
    return true;
  }

  function removePick(id) {
    var i = pickIndex(id);
    if (i === -1) return;
    picks.splice(i, 1);
  }

  function render() {
    renderGrid();
    renderRows();
    renderCounts();
  }

  // ---------- product grid ----------

  function categories() {
    var seen = [];
    PRODUCTS.forEach(function (p) { if (seen.indexOf(p.category) === -1) seen.push(p.category); });
    return seen;
  }

  function renderFilters() {
    var box = $("#filters");
    box.textContent = "";
    ["All"].concat(categories()).forEach(function (c) {
      box.appendChild(el("button", {
        type: "button",
        class: "chip" + (c === activeFilter ? " is-active" : ""),
        "aria-pressed": c === activeFilter ? "true" : "false",
        text: c,
        onclick: function () { activeFilter = c; renderFilters(); renderGrid(); }
      }));
    });
  }

  function renderGrid() {
    var grid = $("#product-grid");
    grid.textContent = "";
    var full = picks.length >= MAX && picks.every(function (k) { return k.id; });

    PRODUCTS.forEach(function (p) {
      if (activeFilter !== "All" && p.category !== activeFilter) return;
      var idx = pickIndex(p.id);
      var picked = idx !== -1;
      var avail = available(p);
      var gone = avail.length === 0;
      var current = picked ? picks[idx].size : (cardSize[p.id] || (isOneSize(p) && !gone ? p.sizes[0] : ""));

      var media = el("div", { class: "card-media" }, [
        el("img", { src: imgSrc(p, 1), alt: p.name, loading: "lazy", width: "800", height: "1000" }),
        p.images > 1 ? el("img", { class: "alt", src: imgSrc(p, 2), alt: "", loading: "lazy", width: "800", height: "1000" }) : null,
        gone ? el("span", { class: "badge", text: "Sold out" }) : null,
        picked ? el("span", { class: "badge badge-picked", text: "Picked" }) : null
      ]);

      var hint = el("p", { class: "card-hint", role: "alert", hidden: true, text: "Choose a size first" });

      var sizeControl;
      if (isOneSize(p)) {
        sizeControl = el("span", { class: "one-size", text: gone ? "Sold out" : "One size" });
      } else {
        sizeControl = el("select", {
          class: "select",
          "aria-label": "Size for " + p.name,
          disabled: gone,
          onchange: function (e) {
            var v = e.target.value;
            if (picked) { if (v) picks[idx].size = v; else e.target.value = picks[idx].size; renderRows(); renderCounts(); }
            else { cardSize[p.id] = v; hint.hidden = true; }
          }
        }, sizeOptions(p, current, "Size"));
      }

      var btn = el("button", {
        type: "button",
        class: "btn " + (picked ? "btn-picked" : "btn-outline"),
        disabled: gone || (!picked && full),
        "aria-pressed": picked ? "true" : "false",
        text: picked ? "Remove" : (gone ? "Sold out" : (full ? MAX + " picked" : "Add")),
        onclick: function () {
          if (picked) { removePick(p.id); delete cardSize[p.id]; render(); return; }
          var size = isOneSize(p) ? p.sizes[0] : (cardSize[p.id] || "");
          if (!size) { hint.hidden = false; if (sizeControl.focus) sizeControl.focus(); return; }
          addPick(p.id, size);
          render();
        }
      });

      grid.appendChild(el("article", { class: "card" + (picked ? " is-picked" : "") + (gone ? " is-gone" : "") }, [
        media,
        el("div", { class: "card-body" }, [
          el("h3", { class: "card-title", text: p.name }),
          el("p", { class: "card-meta", text: sizeSummary(p) }),
          el("div", { class: "card-actions" }, [sizeControl, btn]),
          hint
        ])
      ]));
    });
  }

  function sizeSummary(p) {
    if (isOneSize(p)) return p.category;
    var avail = available(p);
    if (avail.length === p.sizes.length) return p.sizes[0] + "–" + p.sizes[p.sizes.length - 1];
    if (avail.length === 0) return "Sold out";
    return "Only " + avail.join(", ") + " left";
  }

  // ---------- "Your picks" rows ----------

  function renderRows() {
    var box = $("#pick-rows");
    box.textContent = "";
    completePicks().forEach(function (pick) {
      var p = BY_ID[pick.id];
      box.appendChild(el("div", { class: "pick-summary" }, [
        el("div", { class: "pick-thumb" }, [el("img", { src: imgSrc(p, 1), alt: "", width: "56", height: "70" })]),
        el("div", { class: "pick-summary-text" }, [
          el("strong", { text: p.name }),
          el("span", { class: "muted", text: isOneSize(p) ? "One size" : "Size " + pick.size })
        ]),
        el("button", {
          type: "button", class: "icon-btn", "aria-label": "Remove " + p.name, title: "Remove", text: "×",
          onclick: function () { removePick(p.id); delete cardSize[p.id]; render(); applyStep(); }
        })
      ]));
    });
  }

  function renderCounts() {
    var n = completePicks().length;
    $("#picks-count").textContent = "(" + n + ")";
    $("#design-count").textContent = PRODUCTS.length + " designs · pick " + (MIN > 1 ? MIN + " to " + MAX : "up to " + MAX);

    var text;
    if (n === 0) text = "Pick up to " + MAX + " designs";
    else if (n < MIN) text = n + " picked · choose at least " + MIN;
    else text = n + " of " + MAX + " picked";
    $("#pickbar-text").textContent = text;
    $("#pickbar-cta").disabled = n < MIN;
    if (n >= MIN) setError($("#picks-error"), "");
  }

  // ---------- two screens: 1 = pick designs, 2 = application ----------

  function currentStep() {
    var sent = !$("#success").hidden;
    return location.hash === "#apply" && (sent || completePicks().length >= MIN) ? 2 : 1;
  }
  function applyStep(moved) {
    var step = currentStep();
    if (step === 1 && location.hash === "#apply") history.replaceState(null, "", location.pathname + location.search);
    $("#screen-pick").hidden = step !== 1;
    $("#apply").hidden = step !== 2;
    $("#pickbar").hidden = step !== 1;
    document.body.classList.toggle("has-pickbar", step === 1);
    if (moved) {
      window.scrollTo(0, 0);
      if (step === 2) $("#apply-title").focus({ preventScroll: true });
    }
  }
  function updatePickbar() { applyStep(); }

  // ---------- validation + submit ----------

  function setError(node, msg) {
    if (!node) return;
    node.textContent = msg || "";
    node.hidden = !msg;
  }

  function fieldError(name, msg) {
    setError($('.error[data-for="' + name + '"]'), msg);
    var input = $('[name="' + name + '"]');
    if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
  }

  function normalizeLink(raw) {
    var v = (raw || "").trim();
    if (!v) return "";
    if (v.charAt(0) === "@") return ""; // a bare handle is not a link
    if (!/^https?:\/\//i.test(v)) v = "https://" + v;
    try {
      var u = new URL(v);
      if (u.hostname.indexOf(".") === -1) return "";
      return u.href;
    } catch (e) { return ""; }
  }

  function validate(form) {
    var data = {
      name: form.name.value.trim(),
      email: form.email.value.trim(),
      location: form.location.value.trim(),
      about: form.about.value.trim(),
      make: form.make.value.trim(),
      link: normalizeLink(form.link.value),
      website: form.website.value
    };
    var firstBad = null;
    function bad(name, msg) { fieldError(name, msg); if (!firstBad) firstBad = $('[name="' + name + '"]'); }

    ["name", "email", "location", "about", "make", "link"].forEach(function (n) { fieldError(n, ""); });

    // Picks
    var picksError = "";
    var n = completePicks().length;
    if (n < MIN) picksError = "Pick at least " + MIN + " designs (you have " + n + ").";
    else if (n > MAX) picksError = "Pick no more than " + MAX + " designs.";
    setError($("#picks-error"), picksError);
    if (picksError) firstBad = $("#change-picks");

    if (!data.name) bad("name", "Add your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) bad("email", "Enter a valid email so we can reply.");
    if (!data.location) bad("location", "Tell us roughly where you're based.");
    if (data.about.length < 3) bad("about", "Tell us a little about what you're into.");
    if (data.make.length < 3) bad("make", "Tell us what you like to make or post.");
    if (!data.link) bad("link", "Paste a full link, like https://instagram.com/yourname.");

    if (firstBad) { firstBad.focus(); return null; }

    data.picks = completePicks().map(function (k) {
      return { id: k.id, name: BY_ID[k.id].name, size: k.size };
    });
    return data;
  }

  function submit(e) {
    e.preventDefault();
    var form = e.target;
    var formError = $("#form-error");
    setError(formError, "");

    var data = validate(form);
    if (!data) return;

    if (!CONFIG.SHEET_ENDPOINT) {
      setError(formError, "Applications aren't switched on yet. Check back soon, or message us on Instagram.");
      return;
    }

    var btn = $("#submit-btn");
    btn.disabled = true;
    btn.textContent = "Sending…";

    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 25000);

    // text/plain keeps this a "simple" request, which Google Apps Script accepts
    // from any site without a preflight.
    fetch(CONFIG.SHEET_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(data),
      redirect: "follow",
      signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (out) {
        if (!out || !out.ok) throw new Error((out && out.error) || "Not saved");
        showSuccess(data);
      })
      .catch(function () {
        setError(formError, "That didn't go through. Check your connection and try again. If it keeps failing, message us on Instagram.");
        btn.disabled = false;
        btn.textContent = "Submit";
      })
      .then(function () { clearTimeout(timer); });
  }

  function showSuccess(data) {
    $("#apply-form").hidden = true;
    $("#success-name").textContent = data.name.split(" ")[0];
    $("#success-email").textContent = data.email;
    var list = $("#success-picks");
    list.textContent = "";
    data.picks.forEach(function (k) {
      list.appendChild(el("li", { text: k.name + " · " + k.size }));
    });
    var box = $("#success");
    box.hidden = false;
    updatePickbar();
    box.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  // ---------- init ----------

  function init() {
    if (CONFIG.INSTAGRAM_URL) $("#ig-link-footer").href = CONFIG.INSTAGRAM_URL;
    $("#year").textContent = String(new Date().getFullYear());

    renderFilters();
    render();
    applyStep();

    $("#pickbar-cta").addEventListener("click", function () {
      if (completePicks().length >= MIN) location.hash = "apply";
    });
    $("#change-picks").addEventListener("click", function () { location.hash = "designs"; });
    window.addEventListener("hashchange", function () { applyStep(true); });

    $("#apply-form").addEventListener("submit", submit);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
