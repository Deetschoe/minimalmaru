/* Home page: featured photos, collection grid, product pop-up. Data lives in catalog.js. */
(function () {
  "use strict";

  var CONFIG = window.MINIMARU_CONFIG || {};
  var ITEMS = (window.MINIMARU_SHOP || []).filter(function (p) { return !p.hidden; });
  var FEATURED = window.MINIMARU_FEATURED || [];
  var LOW_STOCK = 25;
  var BY_ID = {};
  ITEMS.forEach(function (p) { BY_ID[p.id] = p; });

  function $(s) { return document.querySelector(s); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function img(p, n) { return "assets/shop/" + p.id + "-" + n + ".webp"; }
  // Small (600px) copy for grids and thumbnails. Falls back to the full photo if it is missing.
  function thumb(p, n) { return "assets/shop/sm/" + p.id + "-" + n + ".webp"; }
  function useThumb(im, p, n) {
    im.onerror = function () { im.onerror = null; im.removeAttribute("srcset"); im.src = img(p, n); };
    im.src = thumb(p, n);
  }
  var CAN_HOVER = !!(window.matchMedia && window.matchMedia("(hover: hover)").matches);
  function money(v) { return "$" + v.toFixed(2); }
  function pctOff(p) { return p.was ? Math.round((1 - p.price / p.was) * 100) : 0; }

  function priceNode(p, cls) {
    var w = el("p", cls || "price");
    w.appendChild(el("span", p.was ? "price-now price-sale" : "price-now", money(p.price)));
    if (p.was) {
      var was = el("s", "price-was", money(p.was));
      was.setAttribute("aria-label", "Original price " + money(p.was));
      w.appendChild(was);
      w.appendChild(el("span", "price-off", pctOff(p) + "% off"));
    }
    return w;
  }
  function stockText(p) {
    if (p.stock <= 0) return "Sold out";
    if (p.stock <= LOW_STOCK) return "Only " + p.stock + " left";
    return "In stock";
  }

  // ---------- featured strip ----------
  function renderFeatured() {
    var box = $("#featured");
    FEATURED.forEach(function (f, i) {
      var p = BY_ID[f[0]];
      if (!p) return;
      var a = el("a", "hero-tile");
      a.href = "#p=" + p.id;
      var im = el("img");
      // Only the first two tiles are on screen on a phone; the rest load when scrolled to.
      im.alt = p.name; im.decoding = "async";
      im.loading = i < 2 ? "eager" : "lazy";
      if (i === 0) im.setAttribute("fetchpriority", "high");
      useThumb(im, p, f[1] || 1);
      a.appendChild(im);
      a.appendChild(el("span", "hero-cap", p.name));
      box.appendChild(a);
    });
    if (!box.children.length) box.hidden = true;
  }

  // ---------- sticker slap picker ----------
  // The list is MINIMARU_SLAPS in catalog.js. Tapping a design shows it and points the Buy button at that design on Etsy.
  var SLAPS = (function () {
    var cfg = window.MINIMARU_SLAPS;
    var p = cfg && BY_ID[cfg.product];
    if (!cfg || !p || !cfg.items || !cfg.items.length) return null;
    return { product: p, items: cfg.items };
  })();
  function renderSlaps() {
    var box = $("#slaps");
    if (!box || !SLAPS || SLAPS.product.stock <= 0) return;
    var p = SLAPS.product, items = SLAPS.items;
    var photo = $("#slap-img"), buy = $("#slap-buy"), grid = $("#slap-grid");
    var buttons = [];
    var chosen = null;
    function big(it) { return "assets/shop/stickers/" + it.id + "-lg.webp"; }
    function small(it) { return "assets/shop/stickers/" + it.id + ".webp"; }
    function look(it) {
      photo.onerror = function () { photo.onerror = null; photo.src = small(it); };
      photo.src = big(it);
      photo.alt = it.name + " sticker slap";
      $("#slap-name").textContent = it.name;
    }
    function choose(it) {
      chosen = it;
      look(it);
      buy.href = p.etsy + "?variation0=" + encodeURIComponent(it.variation);
      buy.textContent = it.soldOut ? "Sold out · View on Etsy" : "Buy on Etsy";
      buy.setAttribute("aria-label", (it.soldOut ? "View " : "Buy ") + it.name + " sticker on Etsy");
      buttons.forEach(function (b, i) {
        var on = items[i] === it;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }
    items.forEach(function (it) {
      var b = el("button", "slap" + (it.soldOut ? " is-gone" : ""));
      b.type = "button";
      var pic = el("span", "slap-pic");
      var im = el("img");
      im.alt = ""; im.loading = "lazy"; im.decoding = "async"; im.width = 272; im.height = 104;
      im.src = small(it);
      pic.appendChild(im);
      b.appendChild(pic);
      b.appendChild(el("span", "slap-name", it.soldOut ? it.name + " · sold out" : it.name));
      b.addEventListener("click", function () { choose(it); });
      // With a mouse, pointing at a design shows it; clicking keeps it.
      if (CAN_HOVER) {
        b.addEventListener("pointerenter", function () { look(it); });
        b.addEventListener("pointerleave", function () { if (chosen) look(chosen); });
      }
      buttons.push(b);
      grid.appendChild(b);
    });
    var price = priceNode(p); price.id = "slap-price";
    $("#slap-price").replaceWith(price);
    $("#slap-count").textContent = items.length + " designs";
    choose(items.filter(function (it) { return !it.soldOut; })[0] || items[0]);
    box.hidden = false;
  }

  // ---------- join the crew (email sign-up) ----------
  // Sends { type: "signup", email } to CONFIG.SHEET_ENDPOINT (google-apps-script/Code.gs).
  function initCrew() {
    var open = $("#crew-open"), form = $("#crew-form"), email = $("#crew-email"), msg = $("#crew-msg"), send = $("#crew-send");
    if (!open || !form) return;
    var KEY = "minimaru-crew";
    var busy = false;
    // The line about the drop goes away once the drop time has passed.
    var at = CONFIG.DROP_AT ? new Date(CONFIG.DROP_AT).getTime() : NaN;
    if (isNaN(at) || at <= Date.now()) { var d = $("#crew-drop"); if (d) d.hidden = true; }

    function say(text, bad) {
      msg.textContent = text; msg.hidden = !text;
      msg.classList.toggle("is-bad", !!bad);
    }
    function joined() {
      open.hidden = true; form.hidden = true;
      say("You're in. Keep an eye on your inbox.");
    }
    try { if (localStorage.getItem(KEY)) joined(); } catch (ignore) {}

    open.addEventListener("click", function () {
      open.hidden = true; form.hidden = false;
      open.setAttribute("aria-expanded", "true");
      email.focus();
    });
    email.addEventListener("input", function () { email.removeAttribute("aria-invalid"); say(""); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (busy) return;
      var value = email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
        email.setAttribute("aria-invalid", "true");
        say("Check that email address.", true);
        email.focus();
        return;
      }
      // Spam trap: real people never see or fill this field.
      if (form.elements.website.value) { joined(); return; }
      if (!CONFIG.SHEET_ENDPOINT) {
        say("Sign-ups aren't switched on yet. Follow us on Instagram for now.", true);
        return;
      }
      busy = true; send.disabled = true; send.textContent = "Joining";
      say("");
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
      fetch(CONFIG.SHEET_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ type: "signup", email: value, website: "" }),
        redirect: "follow",
        signal: ctl ? ctl.signal : undefined
      }).then(function (r) { return r.json(); }).then(function (out) {
        if (!out || !out.ok) throw new Error("not saved");
        try { localStorage.setItem(KEY, "1"); } catch (ignore) {}
        joined();
      }).catch(function () {
        say("That didn't go through. Please try again.", true);
      }).then(function () {
        clearTimeout(timer);
        busy = false; send.disabled = false; send.textContent = "Join";
      });
    });
  }

  // ---------- grid ----------
  var SERIES = window.MINIMARU_SERIES || [];
  var activeSeries = "All";
  var activeType = "All";
  function seriesList() {
    var seen = ["All"];
    SERIES.forEach(function (name) {
      if (ITEMS.some(function (p) { return p.series === name; })) seen.push(name);
    });
    ITEMS.forEach(function (p) { if (p.series && seen.indexOf(p.series) === -1) seen.push(p.series); });
    return seen;
  }
  function typeList() {
    var seen = [];
    ITEMS.forEach(function (p) { if (seen.indexOf(p.category) === -1) seen.push(p.category); });
    if (ITEMS.some(function (p) { return p.was; })) seen.push("On sale");
    return seen;
  }
  function matches(p) {
    if (activeSeries !== "All" && p.series !== activeSeries) return false;
    if (activeType === "All") return true;
    if (activeType === "On sale") return !!p.was;
    return p.category === activeType;
  }
  function renderFilters() {
    var box = $("#shop-filters");
    box.textContent = "";
    seriesList().forEach(function (c) {
      var b = el("button", "chip" + (c === activeSeries ? " is-active" : ""), c);
      b.type = "button";
      b.setAttribute("aria-pressed", c === activeSeries ? "true" : "false");
      b.addEventListener("click", function () { activeSeries = c; renderFilters(); renderGrid(); });
      box.appendChild(b);
    });
  }
  // A menu is normally as wide as its longest option; keep it only as wide as the chosen one.
  function fitSelect(sel) {
    var probe = el("span", null, sel.options[sel.selectedIndex].text);
    var cs = getComputedStyle(sel);
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font:" + cs.font;
    document.body.appendChild(probe);
    sel.style.width = Math.ceil(probe.getBoundingClientRect().width) + 14 + 34 + 2 + "px";
    probe.remove();
  }
  function renderTypes() {
    var sel = $("#shop-type");
    if (!sel) return;
    sel.textContent = "";
    ["All"].concat(typeList()).forEach(function (t) {
      var o = el("option", null, t === "All" ? "All types" : t);
      o.value = t;
      sel.appendChild(o);
    });
    sel.value = activeType;
    fitSelect(sel);
    sel.addEventListener("change", function () { activeType = sel.value; fitSelect(sel); renderGrid(); });
  }
  function renderGrid() {
    var grid = $("#shop-grid");
    grid.textContent = "";
    var shown = ITEMS.filter(matches);
    shown.forEach(function (p, i) {
      var a = el("a", "card shop-card" + (p.stock <= 0 ? " is-gone" : ""));
      // The sticker card jumps to its own picker section instead of the pop-up.
      var picker = p.picker && SLAPS && p.stock > 0 ? document.getElementById(p.picker) : null;
      a.href = picker ? "#" + p.picker : "#p=" + p.id;
      var media = el("div", "card-media");
      var im = el("img");
      im.alt = p.name; im.loading = "lazy"; im.decoding = "async"; im.width = 600; im.height = 750;
      useThumb(im, p, 1);
      media.appendChild(im);
      // Second photo shows on mouse hover, so it is only fetched on devices that can hover.
      if (p.images > 1 && CAN_HOVER) {
        a.addEventListener("pointerenter", function () {
          if (media.querySelector("img.alt")) return;
          var alt = el("img", "alt");
          alt.alt = ""; alt.decoding = "async";
          useThumb(alt, p, 2);
          media.appendChild(alt);
        });
      }
      if (p.stock <= LOW_STOCK) media.appendChild(el("span", "badge", stockText(p)));
      else if (picker) media.appendChild(el("span", "badge badge-sale", SLAPS.items.length + " designs"));
      else if (p.was) media.appendChild(el("span", "badge badge-sale", pctOff(p) + "% off"));
      a.appendChild(media);
      var body = el("div", "card-body");
      body.appendChild(el("h3", "card-title", p.name));
      body.appendChild(priceNode(p));
      a.appendChild(body);
      grid.appendChild(a);
    });
    if (!shown.length) {
      var empty = el("p", "grid-empty muted", "Nothing here right now. ");
      var reset = el("button", "back-link", "Show everything");
      reset.type = "button";
      reset.addEventListener("click", function () {
        activeSeries = "All"; activeType = "All";
        var sel = $("#shop-type"); if (sel) { sel.value = "All"; fitSelect(sel); }
        renderFilters(); renderGrid();
      });
      empty.appendChild(reset);
      grid.appendChild(empty);
    }
    $("#shop-count").textContent = shown.length + (shown.length === 1 ? " item" : " items");
  }

  // ---------- product pop-up ----------
  var dlg = $("#pd");
  function showPhoto(p, n) {
    var main = $("#pd-img");
    main.src = img(p, n); main.alt = p.name + ", photo " + n;
    Array.prototype.forEach.call($("#pd-thumbs").children, function (t, i) {
      t.classList.toggle("is-active", i === n - 1);
      t.setAttribute("aria-pressed", i === n - 1 ? "true" : "false");
    });
  }
  function openProduct(p) {
    $("#pd-cat").textContent = p.category;
    $("#pd-title").textContent = p.name;
    var price = priceNode(p, "price price-lg"); price.id = "pd-price";
    $("#pd-price").replaceWith(price);
    var st = $("#pd-stock");
    st.textContent = stockText(p);
    st.className = "stock" + (p.stock <= 0 ? " is-out" : p.stock <= LOW_STOCK ? " is-low" : "");
    var buy = $("#pd-buy");
    buy.href = p.etsy;
    buy.textContent = p.stock <= 0 ? "View on Etsy" : "Buy on Etsy";
    var thumbs = $("#pd-thumbs");
    thumbs.textContent = "";
    for (var i = 1; i <= p.images && p.images > 1; i++) {
      (function (n) {
        var b = el("button", "pd-thumb");
        b.type = "button"; b.setAttribute("aria-label", "Photo " + n);
        var t = el("img"); t.alt = ""; t.loading = "lazy"; t.decoding = "async"; useThumb(t, p, n);
        b.appendChild(t);
        b.addEventListener("click", function () { showPhoto(p, n); });
        thumbs.appendChild(b);
      })(i);
    }
    showPhoto(p, 1);
    var desc = $("#pd-desc");
    desc.textContent = "";
    (p.description || []).forEach(function (t) { desc.appendChild(el("p", null, t)); });
    if (p.notes && p.notes.length) {
      var ul = el("ul");
      p.notes.forEach(function (t) { ul.appendChild(el("li", null, t)); });
      desc.appendChild(ul);
    }
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  function clearHash() {
    if (/^#p=/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
  }
  function route() {
    // Old links to the application form used to point at this page.
    if (location.hash === "#apply" || location.hash === "#designs") {
      location.replace("creators.html" + location.hash);
      return;
    }
    var m = location.hash.match(/^#p=([\w-]+)$/);
    if (m && BY_ID[m[1]]) openProduct(BY_ID[m[1]]);
    else if (dlg.open) dlg.close();
  }
  $("#pd-close").addEventListener("click", function () { dlg.close(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", clearHash);
  window.addEventListener("hashchange", route);

  // ---------- init ----------
  if (CONFIG.INSTAGRAM_URL) {
    ["#ig-link-footer"].forEach(function (s) { var a = $(s); if (a) a.href = CONFIG.INSTAGRAM_URL; });
  }
  $("#year").textContent = String(new Date().getFullYear());
  // Countdown to CONFIG.DROP_AT. Hidden once that time has passed.
  (function () {
    var box = $("#countdown");
    var at = CONFIG.DROP_AT ? new Date(CONFIG.DROP_AT).getTime() : NaN;
    if (!box || isNaN(at)) return;
    // Built once, then only the numbers change every second.
    var parts = ["days", "hrs", "min", "sec"].map(function (label) {
      var s = el("span", "cd-unit"), b = el("b", null, "0"), t = document.createTextNode(" " + label);
      s.appendChild(b); s.appendChild(t); box.appendChild(s);
      return { b: b, t: t };
    });
    function two(n) { return n < 10 ? "0" + n : String(n); }
    var timer;
    function tick() {
      var ms = at - Date.now();
      if (ms <= 0) { box.hidden = true; clearInterval(timer); return; }
      var d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, sec = Math.floor(ms / 1e3) % 60;
      parts[0].b.textContent = String(d); parts[0].t.nodeValue = d === 1 ? " day" : " days";
      parts[1].b.textContent = two(h); parts[2].b.textContent = two(m); parts[3].b.textContent = two(sec);
      box.hidden = false;
    }
    tick();
    timer = setInterval(tick, 1000);
  })();
  renderFeatured();
  renderFilters();
  renderTypes();
  renderGrid();
  renderSlaps();
  initCrew();
  route();
})();
