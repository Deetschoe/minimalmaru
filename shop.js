/* Home page: featured photos, collection grid with search, sticker picker, email sign-up, product pop-up.
   Data lives in catalog.js. */
(function () {
  "use strict";

  var CONFIG = window.MINIMARU_CONFIG || {};
  var ITEMS = (window.MINIMARU_SHOP || []).filter(function (p) { return !p.hidden; });
  var FEATURED = window.MINIMARU_FEATURED || [];
  var LAST = window.MINIMARU_LAST || [];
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
      // These are the first thing on the page, so they load right away; the top two first.
      im.alt = p.name; im.decoding = "async";
      if (i < 2) im.setAttribute("fetchpriority", "high");
      useThumb(im, p, f[1] || 1);
      a.appendChild(im);
      a.appendChild(el("span", "hero-cap", p.name));
      // Price tag in the corner; on sale it shows the old price crossed out.
      var tag = el("span", "hero-price");
      tag.appendChild(el("b", "", money(p.price)));
      if (p.was) {
        var was = el("s", "", money(p.was));
        was.setAttribute("aria-label", "Original price " + money(p.was));
        tag.appendChild(was);
      }
      a.appendChild(tag);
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
      buy.textContent = it.soldOut ? "Sold out on Etsy" : "Buy on our Etsy";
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
    $("#slap-count").textContent = items.length + " designs.";
    var deal = $("#slap-deal");
    if (deal && window.MINIMARU_SLAPS.deal) { deal.textContent = window.MINIMARU_SLAPS.deal; deal.hidden = false; }
    choose(items.filter(function (it) { return !it.soldOut; })[0] || items[0]);
    box.hidden = false;
  }

  // ---------- email sign-up: the drop card, the section near the bottom, and the pop-up ----------
  // All three forms send { type: "signup", email } to CONFIG.SHEET_ENDPOINT (google-apps-script/Code.gs).
  var CREW_KEY = "minimaru-crew";     // set once this browser has signed up
  var POPUP_KEY = "minimaru-popup";   // set once the pop-up has been closed
  var crewJoined = [];
  function stored(key) { try { return localStorage.getItem(key); } catch (ignore) { return null; } }
  function store(key) { try { localStorage.setItem(key, "1"); } catch (ignore) {} }
  function dropAhead() {
    var at = CONFIG.DROP_AT ? new Date(CONFIG.DROP_AT).getTime() : NaN;
    return !isNaN(at) && at > Date.now();
  }
  function crewForm(form) {
    if (!form) return;
    var email = form.elements.email, send = form.querySelector("button[type=submit]");
    var msg = document.getElementById(form.getAttribute("data-msg"));
    var label = send.textContent;
    var busy = false;
    function say(text, bad) { msg.textContent = text; msg.classList.toggle("is-bad", !!bad); }
    crewJoined.push(function () { form.hidden = true; say("You're in the crew. Keep an eye on your inbox."); });
    function joined() { crewJoined.forEach(function (fn) { fn(); }); }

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
        say("Sign-ups open soon. ");
        var ig = document.createElement("a");
        ig.href = CONFIG.INSTAGRAM_URL || "https://www.instagram.com/minimaruclothing/";
        ig.target = "_blank"; ig.rel = "noopener"; ig.textContent = "Follow us on Instagram";
        msg.appendChild(ig); msg.appendChild(document.createTextNode(" for now."));
        return;
      }
      busy = true; send.disabled = true; send.textContent = "Sending";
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
        store(CREW_KEY);
        joined();
        var zone = $("#drop"), peek = $("#peek");
        if (zone) { zone.classList.add("is-welcomed"); setTimeout(function () { zone.classList.remove("is-welcomed"); }, 1400); }
        if (peek) { peek.classList.add("is-playing"); setTimeout(function () { peek.classList.remove("is-playing"); }, 1600); }
      }).catch(function () {
        say("That didn't go through. Please try again.", true);
      }).then(function () {
        clearTimeout(timer);
        busy = false; send.disabled = false; send.textContent = label;
      });
    });
  }
  function initCrew() {
    crewForm($("#drop-form"));
    crewForm($("#crew-form"));
    crewForm($("#pop-form"));
    if (stored(CREW_KEY)) crewJoined.forEach(function (fn) { fn(); });
    // Once the drop has opened, the drop card stops saying "this drop".
    var pitch = $("#drop-pitch");
    if (pitch && !dropAhead()) {
      pitch.textContent = "Get a 15% discount code.";
      if ($("#drop-gone")) $("#drop-gone").hidden = true;
    }
  }

  // ---------- Silver logo: the highlight drifts toward the cursor ----------
  function initSilver() {
    var m = $("#silver"), hero = $(".hero");
    if (!m || !hero) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var raf = 0, x = 30, y = 25;
    hero.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = m.getBoundingClientRect();
      // Where the cursor is, relative to the logo, kept in a soft range so the shine never leaves the mark.
      x = Math.max(-20, Math.min(120, ((e.clientX - r.left) / r.width) * 100));
      y = Math.max(-20, Math.min(120, ((e.clientY - r.top) / r.height) * 100));
      var hr = hero.getBoundingClientRect();
      var hx = ((e.clientX - hr.left) / hr.width) * 100, hy = ((e.clientY - hr.top) / hr.height) * 100;
      if (!raf) raf = requestAnimationFrame(function () {
        raf = 0;
        m.style.setProperty("--mx", x + "%");
        m.style.setProperty("--my", y + "%");
        hero.style.setProperty("--hx", hx + "%");
        hero.style.setProperty("--hy", hy + "%");
      });
    });
  }

  // ---------- Pineabur on hover: the drop card one blinks, the creator one turns to look ----------
  // Each plays once, then rests for 10 seconds, so a second hover a bit later gets a "wait, what?".
  function initBuddies() {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    function playOnce(trigger, target, pick) {
      if (!trigger || !target) return;
      var resting = false;
      trigger.addEventListener("pointerenter", function (e) {
        if (resting || e.pointerType === "touch") return;
        resting = true;
        var cls = pick ? pick(e) : "is-playing";
        target.classList.add(cls);
        setTimeout(function () { target.classList.remove(cls); }, 1600);
        setTimeout(function () { resting = false; }, 10000);
      });
    }
    playOnce($("#peek"), $("#peek"));
    var cta = $(".cta-buddy"), cam = cta && cta.querySelector("img");
    // He starts out facing left: he looks over, faces the cursor, then turns back.
    playOnce(cta, cam, function (e) {
      var r = cam.getBoundingClientRect();
      return e.clientX > r.left + r.width / 2 ? "look-right" : "look-left";
    });
  }

  // ---------- calendar reminder: tap the drop line in the bar at the top ----------
  // A Google Calendar event at exactly DROP_AT (3 PM, no end time: start and end are the same), named from the button's data-name.
  function initCalendar() {
    var btn = $("#drop-date"), box = $("#drop-cal"), link = $("#drop-cal-google");
    var at = CONFIG.DROP_AT ? new Date(CONFIG.DROP_AT) : null;
    if (!btn || !box || !link) return;
    if (!at || isNaN(at) || !dropAhead()) { btn.disabled = true; if (btn.querySelector("svg")) btn.querySelector("svg").remove(); return; }
    function utc(d) { return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
    var title = btn.getAttribute("data-name") || "Drop";
    link.href = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + encodeURIComponent("Minimaru " + title) +
      "&dates=" + utc(at) + "/" + utc(at) +
      "&details=" + encodeURIComponent("The Minimaru " + title + " opens now at https://www.minimaru.shop") +
      "&location=" + encodeURIComponent("https://www.minimaru.shop");
    function show(open) { box.hidden = !open; btn.setAttribute("aria-expanded", open ? "true" : "false"); }
    btn.addEventListener("click", function () { show(box.hidden); });
    link.addEventListener("click", function () { show(false); });
    document.addEventListener("click", function (e) { if (!box.hidden && !box.contains(e.target) && !btn.contains(e.target)) show(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) { show(false); btn.focus(); } });
  }

  // The pop-up: opens once, about 2.5 seconds after the product grid scrolls into view.
  // Closing it (or signing up) is remembered in this browser, so it does not ask again.
  function initPopup() {
    var pop = $("#pop"), grid = $("#shop-grid");
    if (!pop || !pop.showModal || !grid || !window.IntersectionObserver) return;
    if (stored(POPUP_KEY) || stored(CREW_KEY)) return;
    // No pop-up until the Google Sheet is connected: it would offer a code and then turn the email away.
    // To look at it before then, open the site with ?popup at the end of the address.
    if (!CONFIG.SHEET_ENDPOINT && !/[?&]popup\b/.test(location.search)) return;
    var tries = 0;
    function show() {
      if (stored(POPUP_KEY) || stored(CREW_KEY)) return;
      var a = document.activeElement;
      var typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
      // Never on top of a product someone is reading, or while they are typing.
      if (dlg.open || typing || document.hidden) { if (++tries < 10) setTimeout(show, 3000); return; }
      var im = pop.querySelector("img[data-src]");
      if (im) { im.src = im.getAttribute("data-src"); im.removeAttribute("data-src"); }
      pop.showModal();
    }
    var io = new IntersectionObserver(function (entries) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      io.disconnect();
      setTimeout(show, 2500);
    }, { rootMargin: "0px 0px -25% 0px" });
    io.observe(grid);
    pop.addEventListener("close", function () { store(POPUP_KEY); });
    pop.addEventListener("click", function (e) {
      if (e.target === pop || e.target.closest("[data-close]")) pop.close();
    });
  }

  // ---------- grid ----------
  var SERIES = window.MINIMARU_SERIES || [];
  var activeSeries = "All";
  var activeType = "All";
  var query = "";   // what is typed in the search box, lower case
  // A product's `series` is one name or a list of names.
  function seriesOf(p) { return [].concat(p.series || []); }
  function slug(name) { return name.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function seriesList() {
    var seen = ["All"];
    SERIES.forEach(function (name) {
      if (ITEMS.some(function (p) { return seriesOf(p).indexOf(name) !== -1; })) seen.push(name);
    });
    ITEMS.forEach(function (p) {
      seriesOf(p).forEach(function (name) { if (seen.indexOf(name) === -1) seen.push(name); });
    });
    return seen;
  }
  function typeList() {
    var seen = [];
    ITEMS.forEach(function (p) { if (seen.indexOf(p.category) === -1) seen.push(p.category); });
    if (ITEMS.some(function (p) { return p.was; })) seen.push("On sale");
    return seen;
  }
  // Search looks at the name, collection and type, plus the sticker design names for the sticker slap.
  function plain(text) { return String(text).toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim(); }
  function searchText(p) {
    if (!p._search) {
      var words = [p.name].concat(seriesOf(p));
      // The type too ("Shirts" finds the button-ups), but not a joint one: "crewneck" should not find every hoodie.
      if (p.category.indexOf("&") === -1) words.push(p.category);
      if (seriesOf(p).indexOf("JoJo's Bizarre Adventure") !== -1) words.push("JJBA");
      if (SLAPS && SLAPS.product === p) SLAPS.items.forEach(function (it) { words.push(it.name); });
      p._search = plain(words.join(" "));
    }
    return p._search;
  }
  function matches(p) {
    if (query) { if (!query.split(" ").every(function (w) { return searchText(p).indexOf(w) !== -1; })) return false; }
    else if (activeSeries !== "All" && seriesOf(p).indexOf(activeSeries) === -1) return false;
    if (activeType === "All") return true;
    if (activeType === "On sale") return !!p.was;
    return p.category === activeType;
  }
  // MINIMARU_LAST collections go to the end of the list, unless the product says top: true.
  function goesLast(p) {
    return !p.top && seriesOf(p).some(function (name) { return LAST.indexOf(name) !== -1; });
  }
  function resetType() {
    activeType = "All";
    var sel = $("#shop-type"); if (sel) { sel.value = "All"; fitSelect(sel); }
  }
  function setSeries(name) {
    activeSeries = name;
    query = "";
    var box = $("#shop-search"); if (box) box.value = "";
    renderFilters(); renderGrid();
  }
  function renderFilters() {
    var box = $("#shop-filters");
    box.textContent = "";
    seriesList().forEach(function (c) {
      var b = el("button", "chip" + (c === activeSeries ? " is-active" : ""), c);
      b.type = "button";
      b.setAttribute("aria-pressed", c === activeSeries ? "true" : "false");
      b.addEventListener("click", function () {
        setSeries(c);
        // the chips were rebuilt: put keyboard focus back on the one just chosen
        var now = box.querySelector(".chip.is-active"); if (now) now.focus({ preventScroll: true });
      });
      box.appendChild(b);
    });
  }
  function initSearch() {
    var box = $("#shop-search");
    if (!box) return;
    box.addEventListener("input", function () {
      var fresh = !query;
      query = plain(box.value);
      // A new search looks through everything, whatever filter was on. (The type menu still narrows it afterwards.)
      if (query && fresh) { activeSeries = "All"; resetType(); renderFilters(); }
      renderGrid();
    });
    // "Search" on a phone keyboard puts the keyboard away so the results show.
    box.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); box.blur(); } });
    var icon = $("#nav-search");
    if (icon) icon.addEventListener("click", function (e) { e.preventDefault(); focusSearch(); });
  }
  function focusSearch() {
    var box = $("#shop-search");
    if (!box) return;
    if (dlg.open) dlg.close();
    $("#shop").scrollIntoView();
    box.focus({ preventScroll: true });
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
    var note = $("#pineabur-note"); if (note) note.hidden = activeSeries !== "Pineabur";
    shown = shown.filter(function (p) { return !goesLast(p); }).concat(shown.filter(goesLast));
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
      var typed = ($("#shop-search") || {}).value || "";
      var empty = el("p", "grid-empty muted", query ? "No match for \u201C" + typed.trim() + "\u201D. " : "Nothing here right now. ");
      var reset = el("button", "back-link", "Show everything");
      reset.type = "button";
      reset.addEventListener("click", function () {
        resetType();
        setSeries("All");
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
    buy.textContent = p.stock <= 0 ? "View on our Etsy" : "Buy on our Etsy";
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
  // A product opened by a tap here added one step to the browser history; closing it steps back,
  // so the Back button never lands on a "nothing happens" entry. A product opened straight from a link just drops the #.
  var openedHere = false;
  function clearHash() {
    if (!/^#p=/.test(location.hash)) return;
    if (openedHere) { openedHere = false; history.back(); }
    else dropHash();
  }
  function dropHash() { history.replaceState(null, "", location.pathname + location.search); }
  function route() {
    // Old links to the application form used to point at this page.
    if (location.hash === "#apply" || location.hash === "#designs") {
      location.replace("creators.html" + location.hash);
      return;
    }
    // Header menu: #c=one-piece shows that collection. #search (the icon, from other pages) opens the search box.
    var c = location.hash.match(/^#c=([\w-]+)$/);
    if (c || location.hash === "#search") {
      if (dlg.open) dlg.close();
      dropHash();
      if (c) {
        resetType();
        setSeries(seriesList().filter(function (name) { return slug(name) === c[1]; })[0] || "All");
        $("#shop").scrollIntoView();
      } else focusSearch();
      return;
    }
    var m = location.hash.match(/^#p=([\w-]+)$/);
    if (m && BY_ID[m[1]]) openProduct(BY_ID[m[1]]);
    else {
      if (dlg.open) dlg.close();
      // A shared link to a product that is no longer listed: show the shop, without the dead link in the address.
      if (m) { openedHere = false; dropHash(); }
    }
  }
  // On this page the header's collection links and search icon act straight away,
  // so they never pile up entries behind the Back button.
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.pathname !== location.pathname || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var c = a.hash.match(/^#c=([\w-]+)$/);
    if (!c && a.hash !== "#search") return;
    e.preventDefault();
    if (c) {
      resetType();
      setSeries(seriesList().filter(function (name) { return slug(name) === c[1]; })[0] || "All");
      $("#shop").scrollIntoView();
    } else focusSearch();
  });
  $("#pd-close").addEventListener("click", function () { dlg.close(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", clearHash);
  window.addEventListener("hashchange", function () {
    if (/^#p=/.test(location.hash)) openedHere = true;
    route();
  });

  // ---------- init ----------
  if (CONFIG.INSTAGRAM_URL) {
    ["#ig-link-footer", ".crew-ig"].forEach(function (s) { var a = $(s); if (a) a.href = CONFIG.INSTAGRAM_URL; });
  }
  $("#year").textContent = String(new Date().getFullYear());
  // "11 days to go." in the drop section, from CONFIG.DROP_AT. No ticking clock on the home page.
  (function () {
    var box = $("#drop-when");
    var at = CONFIG.DROP_AT ? new Date(CONFIG.DROP_AT).getTime() : NaN;
    if (!box || isNaN(at)) return;
    function show() {
      var ms = at - Date.now();
      if (ms <= 0) { box.hidden = true; return; }
      // Calendar days, so Dec 12 to Dec 23 reads "11 days to go" whatever the hour.
      var a = new Date(at), n = new Date();
      var d = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
      box.textContent = d <= 0 ? "Drops today." : d === 1 ? "Drops tomorrow." : d + " days to go.";
      box.hidden = false;
    }
    show();
    setInterval(show, 60000);
  })();
  renderFeatured();
  renderFilters();
  renderTypes();
  renderGrid();
  renderSlaps();
  initSearch();
  initCrew();
  initCalendar();
  initBuddies();
  initSilver();
  initPopup();
  route();
})();
