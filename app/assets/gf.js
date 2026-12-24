/* GridFlow Analytics – közös segédkód (téma, adatállapot, hozzáférhetőség, betöltés).
   Klasszikus szkript, a lap <head>-jében töltődik be; a GF globális objektumot ad.
   Nem tartalmaz titkot, és nem hív külső szolgáltatást. */
(function () {
  "use strict";
  var root = document.documentElement, KEY = "gf-theme", GF = (window.GF = {});

  // A ?demo (kitalált minta) csak a fejlesztői előnézetben működik. Az éles közzététel (scripts/stamp_dist.py) ezt a kapcsolót
  // hamisra állítja, a demófájlok pedig ki sem kerülnek; a ?demo hivatkozás ilyenkor a valós oldalra visz.
  var DEMO_ALLOWED = true;
  GF.demoAllowed = DEMO_ALLOWED;
  if (!DEMO_ALLOWED && new URLSearchParams(location.search).has("demo")) {
    var real = new URL(location.href); real.searchParams.delete("demo"); location.replace(real.href);
  }

  // ---------------------------------------------------------------- téma
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function keep(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* privát mód */ } }
  // Alapértelmezés: sötét, a böngésző/rendszer témájától függetlenül. Az „automatikus” (rendszer szerinti) választás külön, kifejezett érték.
  function applyTheme(m) { if (m === "light" || m === "dark") root.setAttribute("data-theme", m); else root.removeAttribute("data-theme"); }
  applyTheme(stored() === "auto" ? "auto" : stored() || "dark");   // még rajzolás előtt, hogy ne villanjon
  var mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  GF.theme = function () { var t = root.getAttribute("data-theme"); return t === "light" || t === "dark" ? t : "auto"; };
  GF.isDark = function () { var t = GF.theme(); return t === "auto" ? !!(mq && mq.matches) : t === "dark"; };
  function fire() { document.dispatchEvent(new Event("gf-theme")); }

  // ---------------------------------------------------------------- újrarajzolás téma- és nyelvváltás után
  // Ami látszik vagy a képernyő fölött van, azonnal rajzolódik újra (a fölötte lévő magasságváltozás elmozdítaná az olvasási
  // helyet); ami a képernyő alatt van vagy rejtett, közvetlenül utána, egyenként, külön feladatokban, hogy a kattintásra a kép
  // hamar frissüljön. A sor mindig kiürül (nem vár görgetésre); a képexport előtt GF.flush() azonnal elkészíti.
  var queue = [], scheduled = false;
  function now(el) {
    if (!el || !el.getBoundingClientRect) return true;
    var r = el.getBoundingClientRect(), h = window.innerHeight || 800;
    return !!(r.width || r.height) && r.top < 1.25 * h;
  }
  function run(fn) { try { fn(); } catch (e) { if (window.console) console.error("[GF.redraw]", e); } }
  function schedule() {
    if (scheduled || !queue.length) return;
    scheduled = true;
    var done = false, go = function () {
      if (done) return;
      done = true; scheduled = false;
      var fn = queue.shift(); if (fn) run(fn);
      schedule();
    };
    if (window.requestAnimationFrame) window.requestAnimationFrame(function () { setTimeout(go, 0); });   // előbb a látható rész jelenjen meg
    setTimeout(go, 200);                                                                                  // háttérben lévő lapon nincs képkocka
  }
  GF.redraw = function (el, fn) {
    var i = queue.indexOf(fn);
    if (now(el)) { if (i >= 0) queue.splice(i, 1); run(fn); return; }
    if (i < 0) queue.push(fn);                        // gyors oda-vissza váltásnál egyszer, a legfrissebb állapottal
    schedule();
  };
  GF.flush = function () { while (queue.length) run(queue.shift()); };
  GF.pending = function () { return queue.length; };                 // teszteknek: hány rajzolás vár még
  GF.moduleOf = function (el) { return (el && el.closest && (el.closest(".mod") || el.closest("main"))) || el; };
  if (mq) (mq.addEventListener ? mq.addEventListener.bind(mq, "change") : mq.addListener.bind(mq))(function () { if (GF.theme() === "auto") fire(); });
  var THEME_TXT = { auto: "Téma: auto", light: "Téma: világos", dark: "Téma: sötét" };
  function themeButton(host) {
    if (!host || host.querySelector(".themebtn")) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "themebtn";
    function label() { var t = GF.theme(); b.textContent = THEME_TXT[t]; b.setAttribute("aria-label", "Megjelenés váltása (automatikus, világos, sötét). Jelenleg: " + ({ auto: "automatikus", light: "világos", dark: "sötét" })[t]); }
    b.addEventListener("click", function () { var n = { dark: "light", light: "auto", auto: "dark" }[GF.theme()]; applyTheme(n); keep(n); label(); fire(); });
    label(); host.appendChild(b);
  }

  // ---------------------------------------------------------------- oldalváz: fejléc, főmenü, almenü, lábléc
  // A <body data-section="..." data-page="..." data-root="../"> attribútumaiból épül; az útvonalak relatívak (alkönyvtárban is működnek).
  // Három főmenüpont; az Adatok a belépőoldalra (adatok.html, csempék) visz. A modulokon morzsasor (nav.crumb) és modulváltó (select) van, a Rendszerkép nézeteit a nav.views választó adja.
  var MENU = [
    { id: "kezdolap", href: "index.html", t: "Főoldal" },
    { id: "elemzesek", href: "elemzesek.html", t: "Elemzések" },
    { id: "adatok", href: "adatok.html", t: "Adatok" }
  ];
  var DATA = [
    { href: "rendszerkep.html", t: "Aktuális rendszerkép", also: ["hatarok.html", "muszaki.html", "europa.html"] },
    { href: "historikus.html", t: "Historikus adatok" },
    { href: "eromuvek.html", t: "Erőművek és termelőegységek" },
    { href: "magyarazo.html", t: "Hogyan működik?" },
    { href: "idojaras.html", t: "Időjárási adatok" },
    { href: "aszaly.html", t: "Aszály és talaj" },
    { href: "forgotomeg.html", t: "Rendszer-tehetetlenség (becslés)" },
    { href: "stresszradar.html", t: "Kiegyenlítő energia" },
    { href: "foldgaz.html", t: "Földgáz és tárolók" },
    { href: "nemzetkozi.html", t: "Nemzetközi összehasonlítás" },
    { href: "modszertan.html", t: "Módszertan és adatforrások", also: ["stilus.html"] }
  ];
  var SUB = [
    { href: "rendszerkep.html", t: "Áttekintés" }, { href: "hatarok.html", t: "Határok és árak" }, { href: "muszaki.html", t: "Rendszerállapot" },
    { href: "europa.html", t: "Európai piac" }
  ];
  GF.SLOGAN = "Safety first. Power always.";
  GF.menu = MENU;
  function shell() {
    var body = document.body, main = document.querySelector("main"); if (!main || body.querySelector("header.site")) return;
    var root = body.getAttribute("data-root") || "", sec = body.getAttribute("data-section") || "", page = body.getAttribute("data-page") || "";
    var h = document.createElement("header"); h.className = "site";
    var items = MENU.map(function (m) {
      return '<li><a href="' + root + m.href + '"' + (m.id === sec ? ' aria-current="' + (page && page !== m.href ? "true" : "page") + '"' : "") + ">" + GF.esc(m.t) + "</a></li>";
    }).join("");
    h.innerHTML = '<div class="gfbar"><a class="brand" href="' + root + 'index.html" aria-label="GridFlow Analytics – kezdőlap">' +
      '<svg class="logo" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true" focusable="false"><rect x="1" y="1" width="30" height="30" rx="7" fill="none" stroke="currentColor" stroke-width="2"/>' +
      '<path d="M5 20h6l3-9 4 13 3-8h6" fill="none" stroke="var(--turq)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      '<span class="bt"><span class="bn">GridFlow Analytics</span><span class="bs">' + GF.SLOGAN + "</span></span></a>" +
      '<button type="button" class="menu-toggle" aria-expanded="false" aria-controls="gf-menu">Menü</button>' +
      '<nav class="mainnav" id="gf-menu" aria-label="Főmenü"><ul>' + items + "</ul></nav><span class=\"gftools\"></span></div>";
    body.insertBefore(h, main);
    var tg = h.querySelector(".menu-toggle"), menu = h.querySelector("#gf-menu");
    tg.addEventListener("click", function () { var o = tg.getAttribute("aria-expanded") === "true"; tg.setAttribute("aria-expanded", String(!o)); menu.classList.toggle("open", !o); });
    menu.addEventListener("keydown", function (e) { if (e.key === "Escape") { tg.setAttribute("aria-expanded", "false"); menu.classList.remove("open"); tg.focus(); } });
    themeButton(h.querySelector(".gftools"));
    // Nyelvváltó csak ott, ahol a szótár is betöltődik (közvetlenül megnyitott elemző oldalak, adatok.html); a gfi18n.js köti be.
    if (document.querySelector('script[src$="gfi18n.js"]')) {
      var lb = document.createElement("button"); lb.type = "button"; lb.className = "themebtn"; lb.id = "gfLangBtn"; lb.textContent = "EN";
      h.querySelector(".gftools").appendChild(lb);
    }
    if (sec === "adatok" && page !== "adatok.html") {
      var cur = DATA.filter(function (m) { return m.href === page || (m.also && m.also.indexOf(page) >= 0); })[0] || null;
      var cr = document.createElement("nav"); cr.className = "crumb"; cr.setAttribute("aria-label", "Adatok");
      cr.innerHTML = '<a href="' + root + 'adatok.html">Adatok</a><span class="sep" aria-hidden="true">›</span><b aria-current="page">' + GF.esc(cur ? cur.t : "") + "</b>" +
        '<label class="modsel"><span>Másik modul</span><select aria-label="Ugrás másik adatmodulra">' +
        DATA.map(function (m) { return '<option value="' + root + m.href + '"' + (cur && m.href === cur.href ? " selected" : "") + ">" + GF.esc(m.t) + "</option>"; }).join("") + "</select></label>";
      cr.querySelector("select").addEventListener("change", function (e) { if (e.target.value) location.href = e.target.value; });
      main.insertBefore(cr, main.firstChild);
      if (SUB.some(function (m) { return m.href === page; })) {
        var vw = document.createElement("nav"); vw.className = "views"; vw.setAttribute("aria-label", "Az aktuális rendszerkép nézetei");
        vw.innerHTML = SUB.map(function (m) { return '<a href="' + root + m.href + '"' + (m.href === page ? ' aria-current="page"' : "") + ">" + GF.esc(m.t) + "</a>"; }).join("");
        main.insertBefore(vw, cr.nextSibling);
      }
    }
    if (!body.querySelector("footer.site")) {
      var f = document.createElement("footer"); f.className = "site";
      f.innerHTML = '<div class="gfin"><p><b>GridFlow Analytics</b> – független, nem hivatalos, nem kereskedelmi elemzések a magyar villamosenergia-rendszerről. <i>' + GF.SLOGAN + "</i></p>" +
        '<p><a href="' + root + 'rolunk.html">Rólunk</a> · <a href="' + root + 'modszertan.html">Módszertan és adatforrások</a></p>' +
        '<p>Adatforrások: ENTSO-E Transparency Platform, Energy-Charts (Fraunhofer ISE, CC BY 4.0), Open-Meteo (CC BY 4.0), GIE AGSI+ és ALSI, ENTSOG, HUPX, Országos Vízügyi Főigazgatóság (OVF) Aszálymonitoring, Global Power Plant Database (WRI, CC BY 4.0), JRC Hydropower database (CC BY 4.0). Az adatok tájékoztató jellegűek, nem valós idejűek; a minőségi címkék és a számítások leírása: <a href="' + root + 'modszertan.html">Módszertan</a>.</p></div>';
      body.appendChild(f);
    }
  }

  // ---------------------------------------------------------------- szerkezet, ugrólink, betöltésjelző
  var loadingEl = null;
  GF.loaded = function () { if (loadingEl && loadingEl.parentNode) loadingEl.parentNode.removeChild(loadingEl); loadingEl = null; };
  function scaffold() {
    var main = document.querySelector("main"); if (!main) return;
    if (!main.id) main.id = "main"; main.setAttribute("tabindex", "-1");
    if (!document.querySelector("a.skip")) { var a = document.createElement("a"); a.className = "skip"; a.href = "#" + main.id; a.textContent = "Ugrás a tartalomra"; document.body.insertBefore(a, document.body.firstChild); }
    shell();
    if (!document.body.hasAttribute("data-static") && (pending > 0 || !seen)) {      // data-static: az oldal nem tölt adatot (Módszertan, Rólunk), nincs betöltésjelző
      loadingEl = document.createElement("div"); loadingEl.className = "loading"; loadingEl.setAttribute("role", "status"); loadingEl.textContent = "Adatok betöltése…";
      var nav = main.querySelector("nav.views") || main.querySelector("nav.crumb"); if (nav && nav.nextSibling) main.insertBefore(loadingEl, nav.nextSibling); else main.insertBefore(loadingEl, main.firstChild);
      setTimeout(function () { if (pending === 0) GF.loaded(); }, 6000);   // biztonsági lezárás, ha semmi sem kért adatot
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scaffold); else scaffold();

  // ---------------------------------------------------------------- adatbetöltés
  // Az adatfájlok feltételes kéréssel (ETag / Last-Modified) frissülnek: ha nem változtak, 304 jön, nem a teljes fájl.
  // A ritkán változó statikus fájlok (térképgeometria) a böngésző gyorsítótárát használják.
  var pending = 0, seen = false;
  // Ugyanazt a fájlt több modul is kéri a betöltéskor (data.json, engineer.json, frequency.json, gas.json): egy letöltés
  // szövegét 60 másodpercig megosztjuk, és mindenki saját példányt értelmez belőle (a módosítás nem hat a többire).
  var shared = {};
  function fetchText(url, opt) {
    var load = function () {
      return fetch(url, { cache: opt && opt.static ? "default" : "no-cache", signal: opt?.signal })
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); });
    };
    if (opt && opt.signal) return load();                       // a saját megszakítás nem érintheti a többi kérőt
    var hit = shared[url];
    if (hit && Date.now() - hit.at < 60000) return hit.text;
    var entry = shared[url] = { at: Date.now(), text: load() };
    entry.text.catch(function () { if (shared[url] === entry) delete shared[url]; });   // a hibát nem tároljuk
    return entry.text;
  }
  GF.getJson = function (url, opt) {
    pending++; seen = true;
    return fetchText(url, opt)
      .then(function (t) { return JSON.parse(t); })
      .then(function (j) { done(); return GF.sanitizePrices(j); }, function (e) { done(); throw e; });
  };
  // Nem euróban közölt day-ahead árak. Az ENTSO-E az ukrán árat hrivnyában (UAH) adja; a gyűjtő az MNB árfolyamán váltja át, és ezt
  // a fájl "fx" mezőjében jelzi. Jelzés nélkül (átváltatlan vagy régi fájl) az ár az €/MWh nézetekből kimarad.
  // ENTSOG TP felhasználási feltételek, 5.2: a forrás a letöltés napjával, ebben az alakban. Érvénytelen időre üres.
  GF.entsogRef = function (iso) {
    var t = typeof iso === "string" ? Date.parse(iso) : NaN;
    if (!isFinite(t)) return "";
    var p = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Budapest", day: "2-digit", month: "2-digit", year: "numeric" })
      .formatToParts(new Date(t)).forEach(function (x) { p[x.type] = x.value; });
    return "ENTSOG TP " + p.day + "-" + p.month + "-" + p.year + " https://transparency.entsog.eu/";
  };
  GF.NON_EUR = { UA: "UAH" };
  GF.sanitizePrices = function (j) {
    try {
      if (!j || typeof j !== "object") return j;
      var cut = function (o) { var any = false; Object.keys(GF.NON_EUR).forEach(function (z) { if (o && o[z] && !(j.fx && j.fx[z])) { delete o[z]; any = true; } }); return any; };
      if (j.prices && j.prices.zones && cut(j.prices.zones)) j.price_excluded = GF.NON_EUR;
      if (j.ts && j.zones && j.names && j.zones.HU && j.zones.HU.length === j.ts.length && cut(j.zones)) j.price_excluded = GF.NON_EUR;   // europe.json
      // A szél- és napenergia ENTSO-E termelési sorában az éjszakai/szélcsendes órákban kis negatív érték is előfordul (a park saját fogyasztása).
      // Termelésként ez 0 MW; mindenhol ugyanazt az értéket mutatjuk (a nyers adat a forrásban marad).
      var g = j.generation; if (g && typeof g === "object") ["wind", "solar"].forEach(function (k) { if (Array.isArray(g[k])) g[k] = g[k].map(function (v) { return typeof v === "number" && v < 0 ? 0 : v; }); });
    } catch (e) { /* a szűrés hibája nem akadályozhatja az adat betöltését */ }
    return j;
  };
  function done() { pending = Math.max(0, pending - 1); if (pending === 0) setTimeout(function () { if (pending === 0) GF.loaded(); }, 80); }

  // ---------------------------------------------------------------- számformátum, escape
  GF.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  // UI-only formatters: read the current language when formatting, not when a module loads.
  // UTC/ISO data keys and source numbers are deliberately untouched.
  function localizedFormatter(Type, options) {
    var cache = {};
    return { format: function (value) {
      var loc = window.GFI18n?.locale() || "hu-HU";
      var f = cache[loc] || (cache[loc] = new Type(loc, options));
      return f.format(value);
    }};
  }
  GF.numberFormatter = function (options) { return localizedFormatter(Intl.NumberFormat, options); };
  GF.dateFormatter = function (options) { return localizedFormatter(Intl.DateTimeFormat, options); };
  var nfdCache = {};
  function fmtNum(v) {
    var loc = (window.GFI18n && GFI18n.locale && GFI18n.locale()) || "hu-HU";
    var nfd = nfdCache[loc] || (nfdCache[loc] = new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }));
    return nfd.format(v).replace(/^-/, "−");
  }
  var tz = "Europe/Budapest";
  var fStamp = GF.dateFormatter( { timeZone: tz, year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  var nfCache = {};                      // a formázó létrehozása drága, egy betöltés több ezer számot ír ki
  GF.nf = function (v, d) {
    if (v == null || Number.isNaN(v)) return "–";
    var loc = window.GFI18n?.locale() || "hu-HU", key = loc + "|" + d;
    var f = nfCache[key] || (nfCache[key] = new Intl.NumberFormat(loc, { minimumFractionDigits: d || 0, maximumFractionDigits: d == null ? 2 : d }));
    return f.format(v).replace(/^-/, "−");
  };
  // Adatminőségi címke. Egyetlen nyelv van (assets/gfquality.js): mért, számított, becsült, előrejelzett, hiányzik.
  // A régi „végleges / előzetes” nem külön minőségi osztály, hanem az ENTSO-E mért adat revíziós állapota: a MÉRT címke mellett
  // kis szóként jelenik meg („MÉRT · végleges”). A régi kulcsok (final, prelim, calc, est, miss) továbbra is használhatók.
  var KIND = { final: ["measured", "final"], prelim: ["measured", "prelim"], calc: ["calculated"], est: ["estimated"], miss: ["missing"],
               measured: ["measured"], calculated: ["calculated"], estimated: ["estimated"], forecast: ["forecast"], missing: ["missing"] };
  var REV = {
    final: ["végleges", "Az ENTSO-E közlése, 90 napnál régebbi: a GridFlow konvenciója szerint végleges (az ENTSO-E nem jelöli a véglegességet)."],
    prelim: ["előzetes", "Az ENTSO-E közlése az utolsó 90 napból: később még módosulhat, ezért a belőle számolt értékek is változhatnak."]
  };
  // Címke. plain=true: nem hivatkozás (másik hivatkozáson, pl. kártyán belül nem lehet beágyazott link).
  // rev: "final" vagy "prelim" – a revíziós állapot szava a címkén belül.
  function chip(base, rev, root, plain) {
    var Q = window.GFQ;
    if (!Q) throw new Error("A gfquality.js nincs betöltve");
    var d = Q.describe(base), r = rev ? REV[rev] : null;
    var inner = '<span class="sw" aria-hidden="true"></span>' + GF.esc(d.label) + (r ? '<span class="gqrev">· ' + GF.esc(r[0]) + "</span>" : "");
    var title = GF.esc(d.desc + (r ? ". " + r[1] : ""));
    if (plain) return '<span class="gq gq-' + d.id + '" title="' + title + '">' + inner + "</span>";
    return '<a class="gq gq-' + d.id + '" href="' + (root || document.body.getAttribute("data-root") || "") + 'modszertan.html#minoseg" title="' + title + '">' + inner + "</a>";
  }
  GF.q = function (kind, root, plain) {
    var k = KIND[kind] || KIND.missing;
    return chip(k[0], k[1] || null, root, plain);
  };
  // Számított érték előzetes/végleges adatból: GF.qrev("calculated", "prelim")
  GF.qrev = function (base, rev, root, plain) { return chip(base, rev, root, plain); };
  GF.stamp = function (d) { return fStamp.format(d instanceof Date ? d : new Date(d)); };

  // ---------------------------------------------------------------- adatállapot (valós / demo / elavult / hiányos)
  // o: {demo, generatedUtc, now, staleHours, missing:[szöveg], partial:[szöveg], what}
  GF.state = function (o) {
    var now = o.now ? +new Date(o.now) : Date.now(), gen = o.generatedUtc ? +new Date(o.generatedUtc) : null;
    var ageH = gen == null ? null : Math.max(0, (now - gen) / 36e5), stale = !o.demo && ageH != null && ageH > (o.staleHours || 3);
    var miss = (o.missing || []).filter(Boolean), part = (o.partial || []).filter(Boolean);
    // Forrásadat-késés: az adatfájl lehet friss, de a benne lévő utolsó közölt adat régi (a forrás késik). o.dataUtc: az utolsó közölt adat kezdete,
    // o.dataSpanH: ennyi órát fed le (óránkénti adatnál 1, alapértelmezés), o.lagHours: ennél nagyobb késésnél jelzünk (alapértelmezés 3 óra).
    // A jelzés a FORRÁS késésére vonatkozik: az utolsó közölt adat vége és a gyűjtés ideje (generatedUtc) között eltelt idő (srcLagH). Ha a gyűjtés
    // ideje nem ismert, a mostani időhöz mér. A gyűjtés csúszása külön van: o.collectHours (csak ha megadják) fölött a fájl kora jelez (slow).
    var lagH = GF.lagH(o.dataUtc, now, o.dataSpanH), srcLagH = GF.lagH(o.dataUtc, gen != null ? gen : now, o.dataSpanH);
    var lagging = !o.demo && !stale && srcLagH != null && srcLagH > (o.lagHours || 4);
    var slow = !o.demo && !stale && o.collectHours != null && ageH != null && ageH > o.collectHours;
    var kind = o.demo ? "demo" : stale ? "stale" : lagging ? "lag" : (miss.length || part.length) ? "partial" : "live";
    return { kind: kind, ageH: ageH, stale: stale, lagH: lagH, srcLagH: srcLagH, lagging: lagging, slow: slow, missing: miss, partial: part };
  };
  // Az utolsó közölt adat vége óta eltelt órák (null, ha nincs adat); a még le nem zárult óra késése 0.
  GF.lagH = function (dataUtc, now, spanH) {
    var t = dataUtc ? +new Date(dataUtc) : NaN;
    if (!isFinite(t)) return null;
    return Math.max(0, ((now == null ? Date.now() : +new Date(now)) - (t + (spanH == null ? 1 : spanH) * 36e5)) / 36e5);
  };
  // Separate the reported interval, collection-run timestamp, source delay, and age of the collected file.
  GF.timeMeta = function (o) {
    o = o || {};
    var now = o.now == null ? Date.now() : +new Date(o.now);
    var data = o.dataUtc ? +new Date(o.dataUtc) : NaN;
    var generated = o.generatedUtc ? +new Date(o.generatedUtc) : NaN;
    return {
      dataUtc: isFinite(data) ? new Date(data).toISOString() : null,
      generatedUtc: isFinite(generated) ? new Date(generated).toISOString() : null,
      sourceLagH: isFinite(generated) ? GF.lagH(o.dataUtc, generated, o.dataSpanH) : null,
      collectionAgeH: isFinite(generated) && isFinite(now) ? Math.max(0, (now - generated) / 36e5) : null
    };
  };
  GF.timeMetaHTML = function (o) {
    o = o || {};
    var en = window.GFI18n && GFI18n.language === "en", tr = function (hu, eng) { return en ? eng : hu; };
    var dur = function (h) { if (!en) return GF.durText(h); var m = Math.round(h * 60); return m < 90 ? m + " min" : fmtNum(Math.round(h * 10) / 10) + " h"; };
    var t = GF.timeMeta(o), span = o.dataSpanH == null ? 1 : o.dataSpanH, period = tr("nincs adat", "no data");
    if (t.dataUtc) period = GF.stamp(t.dataUtc) + " – " + GF.stamp(new Date(Date.parse(t.dataUtc) + span * 36e5));
    var age = t.collectionAgeH == null ? "" : t.collectionAgeH < 1 / 60 ? tr("most", "now") :
      en ? (function () { var m = Math.round(t.collectionAgeH * 60); return m < 90 ? m + " min ago" : fmtNum(Math.round(t.collectionAgeH * 10) / 10) + " h ago"; })() : GF.ageText(t.collectionAgeH);
    var run = t.generatedUtc ? GF.stamp(t.generatedUtc) + " · " + age : tr("nem érhető el", "unavailable");
    var lag = t.sourceLagH == null ? tr("nem számítható", "not calculable") : t.sourceLagH < 1 / 60 ? tr("kevesebb mint 1 perc", "under 1 minute") : dur(t.sourceLagH);
    return '<dl class="time-meta" aria-label="' + tr("Adatok időzítése", "Data timing") + '">' +
      '<div><dt>' + tr("Adat időszaka · budapesti idő", "Data period · Budapest time") + '</dt><dd>' + GF.esc(period) + '</dd></div>' +
      '<div><dt>' + tr("Gyűjtőfutás indulása", "Collection run started") + '</dt><dd>' + GF.esc(run) + '</dd></div>' +
      '<div><dt>' + tr("Forráskésés a futáskor", "Source delay at run") + '</dt><dd>' + GF.esc(lag) + '</dd></div>' +
      '</dl><p class="time-meta-note">' + tr("A forráskésés a közölt időszak vége és a gyűjtőfutás indulása közti idő. A Pages-közzététel ezután történik.",
        "Source delay is the time between the end of the reported period and the start of the collection run. Publication to Pages happens afterwards.") + '</p>';
  };
  // A legkésőbbi óra az engineer.json-ban, amelyre van közölt termelés vagy fogyasztás (a hiányzó érték nem számít).
  GF.lastDataTs = function (E) {
    var ts = E && E.hourly_ts, best = null;
    if (!ts) return null;
    var arrs = Object.keys((E && E.generation) || {}).map(function (k) { return E.generation[k]; });
    if (E && E.load && E.load.actual) arrs.push(E.load.actual);
    arrs.forEach(function (a) {
      for (var i = Math.min(a.length, ts.length) - 1; i >= 0; i--) if (a[i] != null) { var t = +new Date(ts[i]); if (isFinite(t) && (best == null || t > best)) best = t; break; }
    });
    return best == null ? null : new Date(best).toISOString();
  };
  function durText(h) { if (h == null) return ""; var m = Math.round(h * 60); return m < 90 ? m + " perc" : fmtNum(Math.round(h * 10) / 10) + " óra"; }
  GF.durText = durText;
  function ageText(h) { if (h == null) return ""; var m = Math.round(h * 60); return m < 90 ? m + " perce" : fmtNum(Math.round(h * 10) / 10) + " órája"; }
  GF.ageText = ageText;
  var KIND_TXT = { live: "Valós adat", demo: "Demo adat", stale: "Elavult adat", lag: "Késő forrásadat", partial: "Részben hiányos adat" };
  var KIND_ICO = { live: "●", demo: "◆", stale: "▲", lag: "▲", partial: "◐" };
  // Rövid címke az állapotsorba: szöveg + jel, nem csak szín.
  GF.stateTag = function (st) {
    var t = KIND_TXT[st.kind] + (st.kind === "live" || st.kind === "stale" ? ", frissítve " + ageText(st.ageH) : st.kind === "lag" ? ", a forrás " + durText(st.srcLagH) + " késéssel közöl" : "");
    return '<span class="state ' + st.kind + '"><span aria-hidden="true">' + KIND_ICO[st.kind] + '</span> ' + GF.esc(t) + '</span>';
  };
  // Sávok az oldal tetejére. Csak ténylegesen betöltött adatból épül.
  GF.banners = function (el, o) {
    var st = GF.state(o), b = [], what = o.what || "az adatgyűjtés";
    if (st.kind === "demo") b.push('<div class="banner demo" role="status"><b>DEMO ADAT</b> – szintetikus, nem valós mérés. ' + GF.esc(o.demoText || "Csak az oldal kinézetének előnézete.") + '</div>');
    if (st.stale) b.push('<div class="banner warn" role="status"><b>Elavult adat.</b> ' + GF.esc(what.charAt(0).toUpperCase() + what.slice(1)) + ' utoljára ' + ageText(st.ageH) + ' frissült, az értékek nem a legfrissebb állapotot mutatják.</div>');
    if (st.lagging) b.push('<div class="banner warn" role="status"><b>Késő forrásadat.</b> A legutóbbi közölt adat ' + GF.esc(GF.stamp(o.dataUtc)) + ' kezdetű órára vonatkozik; a gyűjtéskor az óra vége már ' + ageText(st.srcLagH) + ' volt, tehát a forrás (az ENTSO-E vagy a rendszerirányító jelentése) késik' + (st.ageH != null ? '. Az adatfájl ' + ageText(st.ageH) + ' frissült' : '') + '; az értékek nem a mostani állapotot mutatják.</div>');
    if (st.slow) b.push('<div class="banner warn" role="status"><b>Csúszik a gyűjtés.</b> Az adatfájl ' + ageText(st.ageH) + ' frissült, pedig kb. 20 percenként kellene; az ütemezett futások késnek vagy kimaradtak, ezért az értékek régebbiek a szokásosnál.</div>');
    if (st.missing.length) b.push('<div class="banner warn" role="status"><b>Hiányzó adat.</b> Még nincs: ' + st.missing.map(GF.esc).join(", ") + '. Az érintett részek üresen maradnak, nem nullát mutatnak.</div>');
    if (st.partial.length && o.showPartial) b.push('<div class="banner warn" role="status"><b>Részben hiányos adat.</b> ' + st.partial.map(GF.esc).join(" ") + '</div>');
    el.innerHTML = b.join(""); return st;
  };

  // ---------------------------------------------------------------- ábra: szöveges összefoglaló és táblázatnézet
  // o: {xs:[Date|string], series:[{label, values}], unit, title, fmt}
  // Az ábra role="img" és aria-label összefoglalót kap; alatta lenyitható táblázat tartalmazza ugyanazokat az adatokat.
  function cardTitle(host) {
    var c = host.closest ? host.closest(".card") : null, h2 = c && c.querySelector("h2"), sub = "";
    for (var p = host.previousElementSibling; p; p = p.previousElementSibling) if (/^H[34]$/.test(p.tagName)) { sub = p.textContent; break; }
    var base = h2 ? h2.textContent : "";
    return (base && sub && base !== sub ? base + " – " + sub : (sub || base)).trim();
  }
  function xText(x) { return x instanceof Date ? GF.stamp(x) : String(x == null ? "" : x); }
  GF.a11y = function (host, o) {
    const tr = (hu,en) => window.GFI18n?.language === "en" ? en : hu;
    const T = (x) => window.GFI18n?.language === "en" ? GFI18n.t(String(x == null ? "" : x)) : x;
    var S = (o.series || []).filter(function (s) { return s.values && s.values.some(function (v) { return v != null && !Number.isNaN(v); }); });
    if (!host.hasAttribute("data-gf-title")) host.setAttribute("data-gf-title", host.getAttribute("aria-label") || "");
    var f = o.fmt || fmtNum;
    var unitText = function () { return o.unit === "óra" ? tr("óra", "h") : o.unit; }, u = o.unit ? " " + unitText() : "";
    function currentTitle() {   // a „fejezet – ábra” alakú összetett címet részenként fordítjuk, ha egészben nincs a szótárban
      var raw = o.title || host.getAttribute("data-gf-title") || cardTitle(host) || "Ábra", whole = T(raw);
      return whole !== raw ? whole : String(raw).split(" – ").map(T).join(" – ");
    }
    var title = currentTitle();
    var parts = S.slice(0, 6).map(function (s) {
      var lo = null, hi = null, last = null, li = -1, n = 0;
      s.values.forEach(function (v, i) { if (v == null || Number.isNaN(v)) return; n++; if (lo == null || v < lo) lo = v; if (hi == null || v > hi) hi = v; last = v; li = i; });
      return T(s.label) + tr(": utolsó érték ", ": last value ") + f(last) + u + " (" + T(xText(o.xs[li])) + tr("), legkisebb ", "), minimum ") + f(lo) + u + tr(", legnagyobb ", ", maximum ") + f(hi) + u;
    });
    host.setAttribute("role", host.querySelector("button") ? "group" : "img");
    host.setAttribute("aria-label", title + ". " + (parts.length ? parts.join(". ") + "." : tr("Nincs közölt adat.","No reported data.")) + (S.length > 6 ? tr(" További sorozatok a táblázatnézetben."," More series are available in the table.") : "") + tr(" Az értékek az „Adatok táblázatban” részben olvashatók."," Values are available in the data table."));
    var tv = host._tv;
    if (!tv) {
      tv = document.createElement("details"); tv.className = "tview";
      var sm = document.createElement("summary"); sm.textContent = tr("Adatok táblázatban", "Data table"); tv.appendChild(sm);
      var wrap = document.createElement("div"); wrap.className = "tscroll"; tv.appendChild(wrap);
      host.parentNode.insertBefore(tv, host.nextSibling); host._tv = tv;
      tv.addEventListener("toggle", function () { if (tv.open) tv._fill(); });
    }
    tv._fill = function () {
      var wrap = tv.querySelector(".tscroll"), n = o.xs.length, max = 1000, step = n > max ? Math.ceil(n / max) : 1;
      var h = "<table><caption class=\"sr\">" + GF.esc(currentTitle()) + (o.unit ? " (" + GF.esc(unitText()) + ")" : "") + '</caption><thead><tr><th scope="col">' + tr("Időpont / sor", "Time / row") + "</th>" + S.map(function (s) { return '<th scope="col" class="r">' + GF.esc(T(s.label)) + "</th>"; }).join("") + "</tr></thead><tbody>";
      for (var i = 0; i < n; i += step) { h += '<tr><th scope="row">' + GF.esc(T(xText(o.xs[i]))) + "</th>" + S.map(function (s) { var v = s.values[i]; return '<td class="r num">' + (v == null || Number.isNaN(v) ? '<span class="nodata">' + tr("nincs adat", "No data") + "</span>" : GF.esc(f(v))) + "</td>"; }).join("") + "</tr>"; }
      wrap.innerHTML = h + "</tbody></table>" + (step > 1 ? '<p class="hint">' + tr("A táblázat minden " + step + ". sort mutatja.", "The table displays one of every " + step + " source rows.") + "</p>" : "");
    };
    // Common labels must be localised at source: several chart hosts opt out
    // of the global DOM translator. Keep the existing details and open state.
    tv._relabel = function () {
      tv.firstChild.textContent = tr(
        "Adatok táblázatban (" + S.length + " sorozat, " + o.xs.length + " pont)",
        "Data table (" + S.length + " series, " + o.xs.length + " points)"
      );
      if (tv.open) tv._fill();
    };
    tv._relabel();
  };
  document.addEventListener("gf-language", function () {
    document.querySelectorAll("details.tview").forEach(function (tv) { tv._relabel?.(); });
  });
})();
/* 10/E.1: a főmenü pontjai asztali szélességen egy sorban marad, a rendszerbetűtípustól függetlenül. A lap system-ui betűt
   használ, aminek a szélessége gépenként más (a mérésben Inter-rel elfért, a szélesebb DejaVu Sans-szal két sorba tört). A kód a mért
   sorok száma alapján három fokozatban szűkít a CSS-ben (data-nav-fit="1" | "2" | "3"; a 3. a téma és a mozgás gombot ikonra váltja);
   ha így sem fér el, a menü önálló sorba kerül.
   A mobil menünél (≤1100 px) nincs mit mérni, ott a jelölés törlődik. */
(function () {
  "use strict";
  if (typeof document.querySelector !== "function" || typeof window.addEventListener !== "function" || typeof requestAnimationFrame !== "function") return; // nem böngésző (egységteszt): nincs fejléc
  var raf = 0;
  function rows(ul) {
    var tops = {}, n = 0;
    ul.querySelectorAll("a").forEach(function (a) { var t = Math.round(a.getBoundingClientRect().top); if (!tops[t]) { tops[t] = 1; n++; } });
    return n;
  }
  function fit() {
    raf = 0;
    var h = document.querySelector("header.site.spa-head"), ul = h && h.querySelector("nav.mainnav ul");
    if (!h) return;
    h.removeAttribute("data-nav-fit");
    if (!ul || !ul.getClientRects().length) return;
    for (var step = 1; step <= 3 && rows(ul) > 1; step++) h.setAttribute("data-nav-fit", String(step));
    if (window.innerWidth > 1100 && rows(ul) > 1) h.setAttribute("data-nav-fit", "4");
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(fit); }
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  document.addEventListener("gf-language", schedule);
  document.addEventListener("gf-theme", schedule); // a témagomb felirata más szélességű
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", schedule); else schedule();
})();
