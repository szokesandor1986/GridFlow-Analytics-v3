/* EuroPhase – a többoldalas felület közös indítója (E02). Minden főoldal ugyanezt futtatja, és csak azt a részt indítja el,
   amelynek a doboza az oldalon van. Az oldalakat a scripts/build_pages.py építi; a horgonyok helyét a gf.js (GF.place) tudja.
   Betöltés a lap végén, a modulszkriptek után. Global: GFPage. */
(function (root) {
  "use strict";
  var P = {}, html = document.documentElement, KEY = "gf-theme";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var reduced = function () { return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches); };

  // ---------------------------------------------------------------- téma: sötét az alap, a választás megmarad
  var TXT = { dark: "Téma: sötét", light: "Téma: világos" }, tb = $("#themeBtn");
  function theme() { return html.getAttribute("data-theme") === "light" ? "light" : "dark"; }
  tb.textContent = tb.title = TXT[theme()];
  tb.addEventListener("click", function () {
    var n = theme() === "dark" ? "light" : "dark"; html.setAttribute("data-theme", n);
    try { localStorage.setItem(KEY, n); } catch (e) { /* privát mód */ }
    tb.textContent = tb.title = TXT[n]; document.dispatchEvent(new Event("gf-theme"));
  });

  // ---------------------------------------------------------------- menü, lapon belüli ugrósor
  var header = $("header.site");
  root.GF.wireMenu(header);
  var nav = $("#pgNav"), links = nav ? Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]')) : [];
  var secs = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  function mark() {
    var cur = 0, best = -Infinity, limit = Math.max(160, header.getBoundingClientRect().bottom + 24);
    secs.forEach(function (s, i) {
      if (!s || !s.getClientRects().length) return;        // rejtett fülön lévő vagy még üres cél nem lehet az aktív pont
      var top = s.getBoundingClientRect().top;
      if (top <= limit && top >= best) { best = top; cur = i; }
    });
    links.forEach(function (a, i) { if (i === cur) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
  }
  var tick = false;
  function later() { if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; mark(); }); } }
  if (links.length) {
    root.addEventListener("scroll", later, { passive: true });
    mark();
    // a szakaszok betöltés közben nőnek: a jelölés görgetés nélkül is frissüljön (különben a betöltés előtti állapot ragad meg)
    if (root.ResizeObserver) new ResizeObserver(later).observe(document.body);
  }

  // a menü tényleges magassága: a rögzített szűrősávok (időablak, ország) ez alatt tapadnak meg
  function navH() { html.style.setProperty("--nav-h", Math.ceil(header.getBoundingClientRect().height) + "px"); }
  navH(); root.addEventListener("resize", navH); root.addEventListener("load", navH);
  if (root.ResizeObserver) new ResizeObserver(navH).observe(header);

  // ---------------------------------------------------------------- modulok, ugrás
  root.GFSpa.relink(document);
  root.GFSpa.tabs(document);
  root.GFSpa.lazy(document);
  // a szakaszok tartalma betöltés közben nő: amíg az olvasó nem görget, a célszakasz a helyén marad
  var holdT = 0, holdRO = null, holdStop = null, readingStop = null;
  function hold(el) {
    if (holdStop) holdStop();
    if (!root.ResizeObserver || !el) return;
    var kinds = ["wheel", "touchstart", "keydown", "mousedown"];
    var stop = function () { if (holdRO) holdRO.disconnect(); holdRO = null; holdStop = null; clearTimeout(holdT); kinds.forEach(function (t) { root.removeEventListener(t, stop); }); };
    holdStop = stop;
    holdRO = new ResizeObserver(function () { el.scrollIntoView({ behavior: "instant", block: "start" }); mark(); });
    holdRO.observe(document.body);
    kinds.forEach(function (t) { root.addEventListener(t, stop, { passive: true, once: true }); });
    holdT = setTimeout(stop, 5000);
  }
  document.addEventListener("gf-language-before", function () {
    // Capture before translated content changes height. The reader may already
    // be elsewhere than location.hash, so don't re-run jump() on language change.
    if (holdStop) holdStop();
    if (readingStop) readingStop();
    readingStop = root.GFReading.preserve($("#main"), header, mark);
  });
  // a célba ágyazott, még zárt rész (pl. #aszaly) a hivatkozásra kinyílik; maga a szakasz nem nyit meg semmit
  function openFoldIn(el) {
    if (!el) return;
    root.GFSpa.reveal(el);
    var f = el.closest("details.mod-fold");
    if (!f && !el.matches("main > section[id]")) f = el.querySelector("details.mod-fold");
    if (f && !f.open) f.open = true;
  }
  function rawHash() { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return location.hash.slice(1); } }
  // Az oldalon meglévő elem azonosítója a horgonyhoz (a régi neveket is ismeri); null, ha nincs itt.
  function here(id) {
    if (!id) return null;
    if (document.getElementById(id)) return id;
    var at = root.GF.place(id);
    return at && document.getElementById(at.id) ? at.id : null;
  }
  // Egyes célokat (pl. #nowMapBox) csak az adat megérkezése után tesz ki a kód: amint megvan, odaugrunk, hacsak az olvasó közben el nem görgetett.
  var lateStop = null;
  function whenBuilt(raw) {
    var at = root.GF.place(raw) || { page: root.GF.page, id: raw }; if (!raw || at.page !== root.GF.page || !root.MutationObserver) return;
    var kinds = ["wheel", "touchstart", "keydown", "mousedown"], timer = 0;
    var mo = new MutationObserver(function () { if (document.getElementById(at.id)) { lateStop(); jump(); } });
    lateStop = function () { mo.disconnect(); clearTimeout(timer); lateStop = null; kinds.forEach(function (t) { root.removeEventListener(t, off); }); };
    var off = function () { if (lateStop) lateStop(); };
    kinds.forEach(function (t) { root.addEventListener(t, off, { passive: true }); });
    mo.observe($("#main"), { childList: true, subtree: true });
    timer = setTimeout(off, 30000);
  }
  // A cél egy még be nem töltött modulban vagy egy zárt fülön készül el: megnyitjuk a helyét, odagörgetünk, és ha elkészült, a whenBuilt pontosít.
  function openHolder(raw) {
    var at = root.GF.place(raw), h = at && at.page === root.GF.page ? root.GF.holder(at.id) : null; if (h == null) return;
    var mod = /\.html$/.test(h), box = mod ? $('.mod[data-src="' + h + '"]') : document.getElementById(h); if (!box) return;
    root.GFSpa.reveal(box);
    if (mod) root.GFSpa.start(box); else openFoldIn(box);
    box.scrollIntoView({ behavior: "instant", block: "start" }); mark();
  }
  function jump() {
    if (lateStop) lateStop();
    var raw = rawHash(), id = here(raw);
    if (!id) { if (!root.GF.route()) { openHolder(raw); if (here(raw)) jump(); else whenBuilt(raw); } return; }
    var el = document.getElementById(id);
    openFoldIn(el); root.GFSpa.ensure(id);
    // egy fül címe a fülsort is mutatja, hogy a többi nézet is látszódjon
    var tab = el.matches("[role=tabpanel]") && document.querySelector('[role=tab][aria-controls="' + id + '"]'), bar = tab && tab.closest("[role=tablist]");
    if (bar && bar.getClientRects().length) el = bar;
    el.scrollIntoView({ behavior: "instant", block: "start" });
    mark(); hold(el);
  }
  root.addEventListener("hashchange", jump); jump();
  P.go = function (href) { location.href = root.GF.carry(href, location.search); };
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href^='#']"); if (!a || e.defaultPrevented) return;
    var raw = a.getAttribute("href").slice(1), id = here(raw), at = id ? null : root.GF.place(raw);
    if (at && at.page !== root.GF.page) {                      // a cél másik oldalon van
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); P.go(at.page + "#" + at.id); return;
    }
    if (!id) { if (raw && at && raw === rawHash()) jump(); return; }      // ugyanaz a cím még egyszer: nincs hashchange
    openFoldIn(document.getElementById(id)); root.GFSpa.ensure(id);
    if (id !== raw) { e.preventDefault(); document.getElementById(id).scrollIntoView({ behavior: "smooth" }); }
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-goto]"); if (!b || b.closest(".fold-nav[data-auto]")) return;
    var t = document.getElementById(b.getAttribute("data-goto")); if (!t) return;
    openFoldIn(t);
    t.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
  });

  // egy kiválasztott erőmű adatlapja a „Térkép és lista” fülön van
  function plantMap() { var b = document.getElementById("tHuMap"); if (b && b.getAttribute("aria-selected") !== "true") root.GFSpa.showTab(b); }
  // Egy erőmű megnyitása: ha a magyar erőműnézet itt van, helyben, különben a Magyar erőművek oldalon.
  P.openPlant = function (id) {
    var sec = document.getElementById("eromuvek");
    if (!sec) { P.go("magyar-eromuvek.html?p=" + encodeURIComponent(id) + "#eromuvek"); return; }
    root.GFSpa.ensure("eromuvek"); plantMap(); root.GFPlants3.requestSelect(id);
    sec.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ---------------------------------------------------------------- nézetek: csak az indul, amelynek a doboza az oldalon van
  function run(id, fn) {
    var box = document.getElementById(id); if (!box) return;
    root.GFSpa.whenShown(box, function () {
      try { fn(box); } catch (e) {
        if (root.console) console.error("[gfpage] " + id + ": ", e);
        box.innerHTML = '<p class="nodata" role="alert">Ez a rész most nem érhető el.</p>';
      }
    });
  }
  var demo = new URLSearchParams(location.search).has("demo");
  run("elemzesek", function (box) { root.GFSpa.reader(box, $("#anReader")); });
  run("nowHost", function (box) { root.GFNow.mount(box); });
  run("flexHost", function (box) { root.GFFlex.lazy(box); });
  run("regHost", function (box) { root.GFReg.lazy(box); });
  // A késleltetett (defer) szkriptek ez után futnak: a címről nyitott fülnek meg kell várnia őket, különben „nem érhető el” maradna.
  function late(name, id, fn) {
    run(id, function (box) { if (root[name]) fn(root[name], box); else document.addEventListener("DOMContentLoaded", function () { fn(root[name], box); }, { once: true }); });
  }
  // az erőműnézet két fülön osztozik: a működő rajz (#pvRun) az első, a térkép és a lista a második; amelyik előbb látszik, az indítja a nézetet
  var plantsOn = false;
  ["pvRun", "pvHost"].forEach(function (id) { run(id, function () {
    if (plantsOn) return; plantsOn = true;
    root.GFPlants3.mount(document.getElementById("pvHost"));
    var wanted = new URLSearchParams(location.search).get("p"); if (wanted) { plantMap(); root.GFPlants3.requestSelect(wanted); }
  }); });
  run("wxHost", function (box) { root.GFWx3.mount(box); });
  late("GFChp", "chpHost", function (C, box) { C.mount(box); });
  run("covHost", function (box) { root.GFCoverage.mount(box); });
  run("rightsHost", function (box) { root.GFDataRights.mount(box); });
  run("euMap", function () { root.GFEuropa.mount(document); });
  run("egMap", function () { root.GFEuGaz.mount(document); });
  run("nnPlay", function () { root.GFEgyNap.mount(document); });
  run("cxPath", function () { root.GFCountry.mount(document); });
  run("emMap", function () { root.GFEromuvek.mount(document); });
  run("eaHost", function (box) { root.GFEuAn.mount(box); });
  run("tcPic", function () { root.GFTechPage.mount(document); });
  run("gzHost", function (box) { root.GFGas3.mount(box); });
  // közös hálózati térkép: a kiesések és a korlátozó elemek ugyanazon a térképen
  var netReady = new Promise(function (res) {
    var box = $("#netMap"); if (!box) { res(null); return; }
    root.GFSpa.whenShown(box, function () { try {
      var map = root.GFMap && root.GFMap.create && root.GFMap.create(box, { label: "Kiesések és korlátozó hálózati elemek a magyar hálózati térképen", cities: false, counties: false, rivers: false, neighbours: true, zoomControls: true });
      if (!map) { res(null); return; }
      Promise.resolve(map.setGrid ? map.setGrid(true) : null).then(function () { try { map.setGridLevel("110", false); map.setGridLevel("220", false); } catch (e) { /* a réteg nem töltődött be */ } res(map); }, function () { res(map); });
      $("#netCtl").addEventListener("click", function (e) {
        var b = e.target.closest("[data-ly]"); if (!b) return;
        var ly = b.getAttribute("data-ly"), on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", String(on)); map.layers[ly].style.display = on ? "" : "none";
        map.__hide = map.__hide || {}; map.__hide[ly === "flows" ? "outtx" : ly] = !on;
      });
    } catch (e) { res(null); } });
  });
  function outages(box, fill) {
    Promise.all([root.GFPlants3.shared(), netReady]).then(function (a) { fill(a[0], a[1]); })
      .catch(function () { box.innerHTML = '<p class="nodata" role="alert">A kiesések most nem érhetők el.</p>'; });
  }
  run("outHost", function (box) {
    outages(box, function (S, map) { root.GFOutage.mount(box, { E: S.E, X: S.X, P: S.P, nowMs: S.nowMs, map: map, mapNote: $("#netNote"), onSelectPlant: P.openPlant }); });
  });
  run("gzOutHost", function (box) {
    outages(box, function (S) { root.GFOutage.mountGas(box, { E: S.E, X: S.X, nowMs: S.nowMs }); });
  });
  run("cnHost", function (box) {
    Promise.all([root.GF.getJson(demo ? "demo-jao-core.json" : "jao_core.json").catch(function () { return null; }), netReady]).then(function (a) {
      var J = a[0], map = a[1];
      root.GFCnec.mount(box, { J: J, nowMs: demo && J && J.generated_utc ? Date.parse(J.generated_utc) : Date.now(), demo: demo, map: map, detail: $("#netDetail") });
      if (!J) $("#net").classList.add("net-nocn");
    });
  });
  // az ártérkép: a Piac oldalon az európai kivitel (data-scope="eu"), a Magyar piac oldalon a magyar viszonyítással
  function prices(box) {
    var spare = function () { if (root.GFNow) root.GFNow.mountPrices(box); else if (!box.querySelector("svg")) box.innerHTML = '<p class="nodata" role="alert">Az európai árak most nem érhetők el.</p>'; };
    root.GFMarket3.mount(box).then(function (ok) { if (!ok) spare(); }, spare);
  }
  run("prHost", prices); run("prHuHost", prices);

  // a magyar rendszer egy napja mozgásban és az olcsó órák: ugyanaz a két ábra, mint a Magyarország oldal fülein, itt fül nélkül
  run("dayHost", function (box) {
    root.GFPlants3.shared().then(function (S) {
      box.innerHTML = '<section class="panel now-scene" id="nowMotion" data-i18n-ignore hidden></section><section id="nowPriceClock" class="panel" data-i18n-ignore hidden></section>';
      var m = root.GFSystem.model({ E: S.E, D: S.D, F: S.F, P: S.P, nowMs: S.nowMs });
      root.GFScene.mount(box.firstChild, { E: S.E, D: S.D, F: S.F, nowMs: S.nowMs });
      root.GFPulse.mount({ host: box, m: m, D: S.D, E: S.E, F: S.F, plants: S.P, price: root.GFNow.priceNow(S.D, S.nowMs), nowMs: S.nowMs });
      if (box.firstChild.hidden && box.lastChild.hidden) box.innerHTML = '<p class="nodata" data-en="There are not enough hourly data right now.">Most nincs elég óránkénti adat.</p>';
    });
  });
  run("gfPriceCal", function (box) { root.GFPulse.mountCalendar(box); });
  late("GFOutlook", "gfOutlook", function (O, box) { O.mount(box); });

  root.GFPage = P;
})(window);
