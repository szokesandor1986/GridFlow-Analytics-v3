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

  // ---------------------------------------------------------------- menü, az oldal tartalomjegyzéke
  var header = $("header.site");
  root.GF.wireMenu(header);
  var row = $("#tpNav"), nav = $("#pgNav"), links = nav ? Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]')) : [];
  var marked = -1;
  function mark() {
    if (!links.length) return;
    var cur = 0, best = -Infinity, limit = Math.max(160, barH() + 24);
    links.forEach(function (a, i) {
      var s = document.getElementById(a.getAttribute("href").slice(1));        // egyes célokat a kód tesz ki, ezért mindig a mostani lapon keressük
      if (!s || !s.getClientRects().length) return;                            // még üres cél nem lehet az aktív pont
      var top = s.getBoundingClientRect().top;
      if (top <= limit + (parseFloat(getComputedStyle(s).scrollMarginTop) || 0) && top >= best) { best = top; cur = i; }
    });
    if (cur === marked) return;
    marked = cur;
    links.forEach(function (a, i) { if (i === cur) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); });
    // keskeny képernyőn a sor oldalra húzható: a kijelölt pont mindig látszódjon
    var on = links[cur], left = on.offsetLeft - nav.offsetLeft;
    if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = Math.max(0, left - (nav.clientWidth - on.offsetWidth) / 2);
  }
  var tick = false;
  function later() { if (!tick) { tick = true; requestAnimationFrame(function () { tick = false; mark(); }); } }
  if (links.length) {
    root.addEventListener("scroll", later, { passive: true });
    mark();
    // a szakaszok betöltés közben nőnek: a jelölés görgetés nélkül is frissüljön (különben a betöltés előtti állapot ragad meg)
    if (root.ResizeObserver) new ResizeObserver(later).observe(document.body);
  }

  // a menü tényleges magassága (--nav-h); a rögzített szűrősávok (időablak, ország) és a horgonyok a két menüsor alatt állnak meg (--bar-h)
  function headH() { return Math.ceil(header.getBoundingClientRect().height); }
  function barH() { return headH() + (row && getComputedStyle(row).position === "sticky" ? Math.ceil(row.getBoundingClientRect().height) : 0); }
  function navH() {
    html.style.setProperty("--nav-h", headH() + "px");
    html.style.setProperty("--bar-h", barH() + "px");
  }
  navH(); root.addEventListener("resize", navH); root.addEventListener("load", navH);
  if (root.ResizeObserver) new ResizeObserver(navH).observe(header);

  // ---------------------------------------------------------------- modulok, ugrás
  root.GFSpa.relink(document);
  root.GFSpa.lazy(document);
  // a szakaszok tartalma betöltés közben nő: amíg az olvasó nem görget, a célszakasz a helyén marad
  var holdT = 0, holdRO = null, holdStop = null, readingStop = null;
  function hold(el) {
    if (holdStop) holdStop();
    if (!root.ResizeObserver || !el) return;
    var kinds = ["wheel", "touchstart", "keydown", "mousedown"];
    var again = function () { el.scrollIntoView({ behavior: "instant", block: "start" }); mark(); };      // a test magasságára vagy a modul szűrősávjára (gf-bar)
    var stop = function () { document.removeEventListener("gf-bar", again); if (holdRO) holdRO.disconnect(); holdRO = null; holdStop = null; clearTimeout(holdT); kinds.forEach(function (t) { root.removeEventListener(t, stop); }); };
    holdStop = stop;
    holdRO = new ResizeObserver(again);
    holdRO.observe(document.body); document.addEventListener("gf-bar", again);
    kinds.forEach(function (t) { root.addEventListener(t, stop, { passive: true, once: true }); });
    holdT = setTimeout(stop, 5000);
  }
  // a cél pontosítása betöltés közben (gferomuvek.js: a kért rajz); ha az olvasó már elgörgetett, nem nyúlunk hozzá
  P.aim = function (el) { if (holdStop) hold(el); };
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
    if (!f) f = el.querySelector(el.matches("main > section[id]") ? "details.mod-fold[data-cel]" : "details.mod-fold");      // data-cel: a szakasz lényege ez a rész, a címére érkezve nyitva áll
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
  // A cél egy még be nem töltött modulban vagy egy zárt lenyílóban készül el: megnyitjuk a helyét, odagörgetünk, és ha elkészült, a whenBuilt pontosít.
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
    el.scrollIntoView({ behavior: "instant", block: "start" });
    mark(); hold(el); document.dispatchEvent(new Event("gf-jump"));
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

  // Egy erőmű megnyitása: ha a magyar erőműnézet itt van, helyben, különben a Magyar erőművek oldalon.
  P.openPlant = function (id) {
    var sec = document.getElementById("eromuvek");
    if (!sec) { P.go("magyar-eromuvek.html?p=" + encodeURIComponent(id) + "#eromuvek"); return; }
    root.GFSpa.ensure("eromuvek"); root.GFPlants3.requestSelect(id);
    (document.getElementById("pHuMap") || sec).scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ---------------------------------------------------------------- nézetek: csak az indul, amelynek a doboza az oldalon van
  function run(id, fn) {
    var box = document.getElementById(id); if (!box) return;
    try { fn(box); } catch (e) {
      if (root.console) console.error("[gfpage] " + id + ": ", e);
      box.innerHTML = '<p class="nodata" role="alert">Ez a rész most nem érhető el.</p>';
    }
  }
  var demo = new URLSearchParams(location.search).has("demo");
  run("elemzesek", function (box) { root.GFSpa.reader(box, $("#anReader")); });
  run("nowHost", function (box) { root.GFNow.mount(box); });
  run("nowDetailHost", function (box) { root.GFNow.mount(box); });
  run("gfCountries", root.GF.countryList);
  run("flexHost", function (box) { root.GFFlex.lazy(box); });
  run("regHost", function (box) { root.GFReg.lazy(box); });
  // A késleltetett (defer) szkriptek ez után futnak: meg kell várni őket, különben „nem érhető el” maradna.
  function late(name, id, fn) {
    run(id, function (box) { if (root[name]) fn(root[name], box); else document.addEventListener("DOMContentLoaded", function () { fn(root[name], box); }, { once: true }); });
  }
  run("pvHost", function (box) {
    root.GFPlants3.mount(box);
    var wanted = new URLSearchParams(location.search).get("p"); if (wanted) root.GFPlants3.requestSelect(wanted);
  });
  run("wxHost", function (box) { root.GFWx3.mount(box); });
  late("GFChp", "chpHost", function (C, box) { C.mount(box); });
  run("covHost", function (box) { root.GFCoverage.mount(box); });
  run("euMap", function () { root.GFEuropa.mount(document); });
  run("egMap", function () { root.GFEuGaz.mount(document); });
  run("nnPlay", function () { root.GFEgyNap.mount(document); });
  run("cxPath", function () { root.GFCountry.mount(document); });
  run("emMap", function () { root.GFEromuvek.mount(document); });
  run("polc-ter", function () { root.GFKatalogus.mount(document); });
  run("eaHost", function (box) { root.GFEuAn.mount(box); });
  run("tlPumped", function (box) { root.GFEuAn.mount(box); });
  run("rpHost", function (box) { root.GFRampa.mount(box); });
  run("tlBattery", function (box) { root.GFTarolas.mountBattery(box); });
  run("tzHost", function (box) { root.GFTarolas.mountReservoir(box); });
  run("tcPic", function () { root.GFTechPage.mount(document); });
  run("gzHost", function (box) { root.GFGas3.mount(box); });
  run("lngHost", function (box) {                                             // a térkép nagy: a közelébe görgetve épül meg
    if (!root.IntersectionObserver) { root.GFGas3.mount(box); return; }
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); root.GFGas3.mount(box); } }, { rootMargin: "900px 0px" }); io.observe(box);
  });
  // közös hálózati térkép: a kiesések és a korlátozó elemek ugyanazon a térképen
  var netReady = new Promise(function (res) {
    var box = $("#netMap"); if (!box) { res(null); return; }
    try {
      var map = root.GFMap && root.GFMap.create && root.GFMap.create(box, { label: "Kiesések és korlátozó hálózati elemek a magyar hálózati térképen", cities: false, counties: false, rivers: false, neighbours: true, zoomControls: true });
      if (!map) { res(null); return; }
      Promise.resolve(map.setGrid ? map.setGrid(true) : null).then(function () { try { map.setGridLevel("110", false); map.setGridLevel("220", false); } catch (e) { /* a réteg nem töltődött be */ } res(map); }, function () { res(map); });
      $("#netCtl").addEventListener("click", function (e) {
        var b = e.target.closest("[data-ly]"); if (!b) return;
        var ly = b.getAttribute("data-ly"), on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", String(on)); map.layers[ly].style.display = on ? "" : "none";
        map.__hide = map.__hide || {}; map.__hide[ly === "flows" ? "outtx" : ly] = !on;
      });
    } catch (e) { res(null); }
  });
  function outages(box, fill) {
    Promise.all([root.GFPlants3.shared(), netReady]).then(function (a) { fill(a[0], a[1]); document.addEventListener("gf-language", function () { fill(a[0], a[1]); }); })      // nyelvváltáskor újra: a szám- és dátumformátum is vált
      .catch(function () { box.innerHTML = '<p class="nodata" role="alert">A kiesések most nem érhetők el.</p>'; });
  }
  run("outHost", function (box) {
    outages(box, function (S) { root.GFOutage.mount(box, { part: "gen", E: S.E, X: S.X, P: S.P, nowMs: S.nowMs, onSelectPlant: P.openPlant }); });
  });
  // a határkeresztező vezetékek kiesései a hálózat oldalán; a térképen a kiesett erőművek is ott vannak
  run("txHost", function (box) {
    outages(box, function (S, map) { root.GFOutage.mount(box, { part: "tx", E: S.E, X: S.X, P: S.P, nowMs: S.nowMs, map: map, mapNote: $("#netNote"), onSelectPlant: P.openPlant }); });
  });
  run("gzOutHost", function (box) {
    outages(box, function (S) { root.GFOutage.mountGas(box, { E: S.E, X: S.X, nowMs: S.nowMs }); root.GFOutage.mountRemit($("#gz_cRemit"), S.X, { nowMs: S.nowMs }); });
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

  // az olcsó és drága órák (a nap mozgásban a Magyarország most oldalon van)
  run("dayHost", function (box) {
    root.GFPlants3.shared().then(function (S) {
      box.innerHTML = '<section id="nowPriceClock" class="panel" data-i18n-ignore hidden></section>';
      var m = root.GFSystem.model({ E: S.E, D: S.D, F: S.F, P: S.P, nowMs: S.nowMs });
      root.GFPulse.mount({ host: box, m: m, D: S.D, E: S.E, F: S.F, plants: S.P, price: root.GFNow.priceNow(S.D, S.nowMs), nowMs: S.nowMs });
      if (box.firstChild.hidden) box.innerHTML = '<p class="nodata" data-en="Prices are not available right now.">Az árak most nem érhetők el.</p>';
    });
  });
  run("gfPriceCal", function (box) { root.GFPulse.mountCalendar(box); });
  late("GFOutlook", "gfOutlook", function (O, box) { O.mount(box); }); late("GFOutlook", "gfReserves", function (O, box) { O.mount(box); });

  root.GFPage = P;
})(window);
