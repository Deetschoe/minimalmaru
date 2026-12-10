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
    FEATURED.forEach(function (f) {
      var p = BY_ID[f[0]];
      if (!p) return;
      var a = el("a", "hero-tile");
      a.href = "#p=" + p.id;
      var im = el("img");
      im.src = img(p, f[1] || 1); im.alt = p.name; im.loading = "eager";
      a.appendChild(im);
      a.appendChild(el("span", "hero-cap", p.name));
      box.appendChild(a);
    });
    if (!box.children.length) box.hidden = true;
  }

  // ---------- grid ----------
  var activeCat = "All";
  function categories() {
    var seen = ["All"];
    ITEMS.forEach(function (p) { if (seen.indexOf(p.category) === -1) seen.push(p.category); });
    if (ITEMS.some(function (p) { return p.was; })) seen.push("On sale");
    return seen;
  }
  function matches(p) {
    if (activeCat === "All") return true;
    if (activeCat === "On sale") return !!p.was;
    return p.category === activeCat;
  }
  function renderFilters() {
    var box = $("#shop-filters");
    box.textContent = "";
    categories().forEach(function (c) {
      var b = el("button", "chip" + (c === activeCat ? " is-active" : ""), c);
      b.type = "button";
      b.setAttribute("aria-pressed", c === activeCat ? "true" : "false");
      b.addEventListener("click", function () { activeCat = c; renderFilters(); renderGrid(); });
      box.appendChild(b);
    });
  }
  function renderGrid() {
    var grid = $("#shop-grid");
    grid.textContent = "";
    var shown = ITEMS.filter(matches);
    shown.forEach(function (p) {
      var a = el("a", "card shop-card" + (p.stock <= 0 ? " is-gone" : ""));
      a.href = "#p=" + p.id;
      var media = el("div", "card-media");
      var im = el("img");
      im.src = img(p, 1); im.alt = p.name; im.loading = "lazy"; im.width = 900; im.height = 1125;
      media.appendChild(im);
      if (p.images > 1) {
        var alt = el("img", "alt");
        alt.src = img(p, 2); alt.alt = ""; alt.loading = "lazy";
        media.appendChild(alt);
      }
      if (p.stock <= LOW_STOCK) media.appendChild(el("span", "badge", stockText(p)));
      else if (p.was) media.appendChild(el("span", "badge badge-sale", pctOff(p) + "% off"));
      a.appendChild(media);
      var body = el("div", "card-body");
      body.appendChild(el("h3", "card-title", p.name));
      body.appendChild(priceNode(p));
      a.appendChild(body);
      grid.appendChild(a);
    });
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
        var t = el("img"); t.src = img(p, n); t.alt = ""; t.loading = "lazy";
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
  // Countdown to the next drop (CONFIG.DROP_AT). Hidden once the drop time has passed.
  (function () {
    var box = $("#countdown");
    var at = CONFIG.DROP_AT ? new Date(CONFIG.DROP_AT).getTime() : NaN;
    if (!box || isNaN(at)) return;
    function tick() {
      var ms = at - Date.now();
      if (ms <= 0) { box.hidden = true; return; }
      var d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
      box.textContent = "";
      [[d, d === 1 ? "day" : "days"], [h, "hrs"], [m, "min"]].forEach(function (u) {
        var s = el("span", "cd-unit");
        s.appendChild(el("b", null, String(u[0])));
        s.appendChild(document.createTextNode(" " + u[1]));
        box.appendChild(s);
      });
      box.hidden = false;
    }
    tick();
    setInterval(tick, 30000);
  })();
  renderFeatured();
  renderFilters();
  renderGrid();
  route();
})();
