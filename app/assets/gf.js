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

  // Az előnézet (/uj/) jelzése keskeny sáv a fejléc fölött, nem lebeg a gombokon: a helyét az osztály már az első kirajzolás előtt lefoglalja (gfpages.css).
  if (/\/uj(\/|$)/.test((window.location || {}).pathname || "")) root.classList.add("gf-elonezet");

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
  // Főmenü (scripts/fomenu.py) és a régi horgonyok helye: az építő írja ide. MENU: a menü kijelölés nélkül; WHERE: oldal -> [a téma első oldala, az oldal menüpontja]. A modulokon morzsasor (nav.crumb) és modulváltó (select) van,
  // a Rendszerkép nézeteit a nav.views választó adja.
  // [oldalak] – ezt a blokkot a scripts/build_pages.py írja, kézzel ne szerkeszd
  var MENU = "<p class=\"mm-top\"><a class=\"mq\" href=\"index.html\" data-en=\"Europe now\">Európa most</a><a class=\"mq\" href=\"magyarorszag.html\" data-en=\"Hungary now\">Magyarország most</a></p><ul class=\"mm\"><li><a class=\"mt\" href=\"index.html\" data-en=\"Overview\">Rendszerkép</a><button type=\"button\" class=\"mx\" aria-expanded=\"false\" aria-controls=\"gf-sub-rendszerkep\"><span class=\"sr\" data-en=\"Overview: submenu\">Rendszerkép: almenü</span></button><div class=\"sub\" id=\"gf-sub-rendszerkep\"><ul><li><a class=\"mi\" href=\"index.html\" data-en=\"Europe now\">Európa most</a></li><li><a class=\"mi\" href=\"magyarorszag.html\" data-en=\"Hungary now\">Magyarország most</a></li><li><a class=\"mi\" href=\"magyar-rendszerallapot.html\"><span data-en=\"Detailed system state\">Részletes rendszerállapot</span> <small data-en=\"Hungary\">Magyarország</small></a></li><li><a class=\"mi\" href=\"orszagok.html\"><span data-en=\"Countries and comparison\">Országok és összehasonlítás</span> <small data-en=\"country, bidding zone\">ország, ajánlattételi zóna</small></a></li><li><a class=\"mi\" href=\"egynap.html\"><span data-en=\"Play back a day\">Egy nap lejátszása</span> <small data-en=\"Europe\">Európa</small></a></li><li><a class=\"mi\" href=\"magyar-idojaras.html\"><span data-en=\"Weather and drought\">Időjárás és aszály</span> <small data-en=\"Hungary\">Magyarország</small></a></li></ul></div></li><li><a class=\"mt\" href=\"eromuvek.html\" data-en=\"Power plants\">Erőművek</a><button type=\"button\" class=\"mx\" aria-expanded=\"false\" aria-controls=\"gf-sub-eromuvek\"><span class=\"sr\" data-en=\"Power plants: submenu\">Erőművek: almenü</span></button><div class=\"sub\" id=\"gf-sub-eromuvek\"><ul><li><a class=\"mi\" href=\"eromuvek.html\"><span data-en=\"Map of European plants\">Európai erőműtérkép</span> <small data-en=\"by site, from 100 MW\">telephely, 100 MW-tól</small></a></li><li><a class=\"mi\" href=\"magyar-eromuvek.html\" data-en=\"Hungarian power plants\">Magyar erőművek</a></li><li><a class=\"mi\" href=\"magyar-eromuvek.html#plant-production\"><span data-en=\"Generation and utilisation\">Termelés és kihasználtság</span> <small data-en=\"Hungary\">Magyarország</small></a></li><li><a class=\"mi\" href=\"magyar-kiesesek.html\"><span data-en=\"Power plant outages\">Erőművi kiesések</span> <small data-en=\"Hungary\">Magyarország</small></a></li><li><a class=\"mi\" href=\"eromuvek.html?nezet=semarajz#villamos\"><span data-en=\"Operating drawings and 3D\">Működési rajzok és 3D</span> <small data-en=\"every plant type\">minden erőműtípus</small></a></li></ul></div></li><li><a class=\"mt\" href=\"piac.html\" data-en=\"Market and grid\">Piac és hálózat</a><button type=\"button\" class=\"mx\" aria-expanded=\"false\" aria-controls=\"gf-sub-piac\"><span class=\"sr\" data-en=\"Market and grid: submenu\">Piac és hálózat: almenü</span></button><div class=\"sub\" id=\"gf-sub-piac\"><ul><li><a class=\"mi\" href=\"piac.html\"><span data-en=\"European prices\">Európai árak</span> <small data-en=\"bidding zone\">ajánlattételi zóna</small></a></li><li><a class=\"mi\" href=\"magyar-piac.html\"><span data-en=\"Hungarian prices\">Magyar árak</span> <small data-en=\"Hungarian bidding zone\">magyar ajánlattételi zóna</small></a></li><li><a class=\"mi\" href=\"magyar-piac.html#nowPriceClock\"><span data-en=\"When is it cheap?\">Mikor olcsó?</span> <small data-en=\"Hungarian bidding zone\">magyar ajánlattételi zóna</small></a></li><li><a class=\"mi\" href=\"piac.html#europa\"><span data-en=\"Cross-border flows\">Határáramlások</span> <small data-en=\"Europe, by country border\">Európa, országhatár</small></a></li><li><a class=\"mi\" href=\"magyar-halozat.html\" data-en=\"Hungarian grid map\">Magyar hálózati térkép</a></li><li><a class=\"mi\" href=\"magyar-halozat.html#korlatozo\"><span data-en=\"Grid constraints\">Hálózati korlátozások</span> <small data-en=\"Hungarian borders, JAO Core\">magyar határok, JAO Core</small></a></li></ul></div></li><li><a class=\"mt\" href=\"stabilitas.html\" data-en=\"Stability\">Stabilitás</a><button type=\"button\" class=\"mx\" aria-expanded=\"false\" aria-controls=\"gf-sub-stabilitas\"><span class=\"sr\" data-en=\"Stability: submenu\">Stabilitás: almenü</span></button><div class=\"sub\" id=\"gf-sub-stabilitas\"><ul><li><a class=\"mi\" href=\"stabilitas.html\"><span data-en=\"Rotating mass and RoCoF\">Forgó tömeg és RoCoF</span> <small data-en=\"Continental synchronous area\">kontinentális szinkronterület</small></a></li><li><a class=\"mi\" href=\"frekvencia.html\"><span data-en=\"Frequency\">Frekvencia</span> <small data-en=\"Continental synchronous area\">kontinentális szinkronterület</small></a></li><li><a class=\"mi\" href=\"kiegyenlites.html\"><span data-en=\"Balancing energy\">Kiegyenlítő energia</span> <small data-en=\"Hungarian control area\">magyar szabályozási zóna</small></a></li><li><a class=\"mi\" href=\"rampak.html\"><span data-en=\"Net load and ramps\">Nettó terhelés és rámpák</span> <small data-en=\"Hungary\">Magyarország</small></a></li><li><a class=\"mi\" href=\"tarolas.html\"><span data-en=\"Energy storage\">Energiatárolás</span> <small data-en=\"zone, country, Hungary\">zóna, ország, Magyarország</small></a></li><li><a class=\"mi\" href=\"stabilitas.html#cTour\"><span data-en=\"Outage simulation\">Kiesés szimulációja</span> <small data-en=\"step by step\">lépésről lépésre</small></a></li></ul></div></li><li><a class=\"mt\" href=\"gaz.html\" data-en=\"Natural gas\">Földgáz</a><button type=\"button\" class=\"mx\" aria-expanded=\"false\" aria-controls=\"gf-sub-foldgaz\"><span class=\"sr\" data-en=\"Natural gas: submenu\">Földgáz: almenü</span></button><div class=\"sub\" id=\"gf-sub-foldgaz\"><ul><li><a class=\"mi\" href=\"gaz.html\"><span data-en=\"European gas storage\">Európai tárolók</span> <small data-en=\"country, European Union\">ország, Európai Unió</small></a></li><li><a class=\"mi\" href=\"magyar-foldgaz.html\" data-en=\"Hungarian gas system\">Magyar gázrendszer</a></li><li><a class=\"mi\" href=\"gaz-halozat.html\"><span data-en=\"Gas network and border points\">Gázhálózat és határpontok</span> <small data-en=\"Europe, pipelines and borders\">Európa, vezetékek és országhatár</small></a></li><li><a class=\"mi\" href=\"gaz.html#gaz-telek\"><span data-en=\"Winters compared\">Téli összehasonlítás</span> <small data-en=\"country, European Union\">ország, Európai Unió</small></a></li><li><a class=\"mi\" href=\"gaz.html#gaz-lng\"><span data-en=\"LNG\">LNG</span> <small data-en=\"country\">ország</small></a></li><li><a class=\"mi\" href=\"magyar-foldgaz.html#gzRelation\"><span data-en=\"Gas storage and weather\">Gáztárolók és időjárás</span> <small data-en=\"Hungary\">Magyarország</small></a></li></ul></div></li><li><a class=\"mt\" href=\"elemzesek.html\" data-en=\"Analyses\">Elemzések</a><button type=\"button\" class=\"mx\" aria-expanded=\"false\" aria-controls=\"gf-sub-elemzesek\"><span class=\"sr\" data-en=\"Analyses: submenu\">Elemzések: almenü</span></button><div class=\"sub\" id=\"gf-sub-elemzesek\"><ul><li><a class=\"mi\" href=\"elemzesek.html\"><span data-en=\"European analyses\">Európai elemzések</span> <small data-en=\"bidding zone, country\">ajánlattételi zóna, ország</small></a></li><li><a class=\"mi\" href=\"magyar-elemzesek.html\" data-en=\"Hungarian analyses\">Magyar elemzések</a></li><li><a class=\"mi\" href=\"elemzesek.html#ar-film\"><span data-en=\"Prices over time\">Árak időben</span> <small data-en=\"bidding zone, since 2019\">ajánlattételi zóna, 2019 óta</small></a></li><li><a class=\"mi\" href=\"elemzesek.html#kerdes-import\"><span data-en=\"Import dependence\">Importfüggőség</span> <small data-en=\"country\">ország</small></a></li><li><a class=\"mi\" href=\"elemzesek.html#kerdes-naphullam\"><span data-en=\"Solar power across Europe\">Napenergia Európában</span> <small data-en=\"country\">ország</small></a></li></ul></div></li><li><a class=\"mt\" href=\"tudasbazis.html\" data-en=\"Knowledge\">Tudásbázis</a><button type=\"button\" class=\"mx\" aria-expanded=\"false\" aria-controls=\"gf-sub-tudasbazis\"><span class=\"sr\" data-en=\"Knowledge: submenu\">Tudásbázis: almenü</span></button><div class=\"sub\" id=\"gf-sub-tudasbazis\"><ul><li><a class=\"mi\" href=\"tudasbazis.html\" data-en=\"Power plant technologies\">Erőművi technológiák</a></li><li><a class=\"mi\" href=\"tudasbazis.html#polc-tar\" data-en=\"Storage technologies\">Tárolási technológiák</a></li><li><a class=\"mi\" href=\"tudasbazis.html#polc-hal\" data-en=\"Grid equipment\">Hálózati berendezések</a></li><li><a class=\"mi\" href=\"egyensuly.html\" data-en=\"Balance and frequency\">Egyensúly és frekvencia</a></li><li><a class=\"mi\" href=\"kerdesek.html\" data-en=\"All questions\">Összes kérdés</a></li><li><a class=\"mi\" href=\"magyar-eromuvek.html#chpHost\" data-en=\"Combined heat and power calculator\">Kapcsolt termelés kalkulátora</a></li></ul></div></li></ul><a class=\"ma\" href=\"adattar.html\" data-en=\"Data archive\">Adattár</a><div class=\"mm-tools\"></div>";
  var WHERE = {"index.html":["index.html","index.html","rendszerkep",0],"egynap.html":["index.html","egynap.html","rendszerkep",0],"orszagok.html":["index.html","orszagok.html","rendszerkep",0],"orszagok-tablazat.html":["index.html","orszagok-tablazat.html","rendszerkep",0],"magyarorszag.html":["index.html","magyarorszag.html","rendszerkep",1],"magyar-rendszerallapot.html":["index.html","magyar-rendszerallapot.html","rendszerkep",1],"magyar-eromuvek.html":["eromuvek.html","magyar-eromuvek.html","eromuvek",1],"magyar-piac.html":["piac.html","magyar-piac.html","piac",1],"magyar-kiesesek.html":["eromuvek.html","magyar-kiesesek.html","eromuvek",1],"magyar-halozat.html":["piac.html","magyar-halozat.html","piac",1],"magyar-idojaras.html":["index.html","magyar-idojaras.html","rendszerkep",1],"magyar-aszaly.html":["index.html","magyar-aszaly.html","rendszerkep",1],"magyar-evek.html":["elemzesek.html","magyar-evek.html","elemzesek",1],"stabilitas.html":["stabilitas.html","stabilitas.html","stabilitas",0],"frekvencia.html":["stabilitas.html","frekvencia.html","stabilitas",0],"kiegyenlites.html":["stabilitas.html","kiegyenlites.html","stabilitas",0],"rampak.html":["stabilitas.html","rampak.html","stabilitas",0],"tarolas.html":["stabilitas.html","tarolas.html","stabilitas",0],"magyar-foldgaz.html":["gaz.html","magyar-foldgaz.html","foldgaz",1],"magyar-elemzesek.html":["elemzesek.html","magyar-elemzesek.html","elemzesek",1],"eromuvek.html":["eromuvek.html","eromuvek.html","eromuvek",0],"technologia.html":["tudasbazis.html","tudasbazis.html","tudasbazis",0],"piac.html":["piac.html","piac.html","piac",0],"gaz.html":["gaz.html","gaz.html","foldgaz",0],"gaz-halozat.html":["gaz.html","gaz-halozat.html","foldgaz",0],"elemzesek.html":["elemzesek.html","elemzesek.html","elemzesek",0],"tudasbazis.html":["tudasbazis.html","tudasbazis.html","tudasbazis",0],"kerdesek.html":["tudasbazis.html","kerdesek.html","tudasbazis",0],"egyensuly.html":["tudasbazis.html","egyensuly.html","tudasbazis",0],"adatok.html":["","adatok.html","adatok",0],"adattar.html":["","adattar.html","adatok",0]};
  var ROWS = {"rendszerkep":["<span class=\"tp-area\" role=\"group\" aria-label=\"Terület\"><a class=\"ar on\" href=\"index.html\" data-en=\"Europe\">Európa</a><a class=\"ar\" href=\"magyarorszag.html\" data-en=\"Hungary\">Magyarország</a></span><a class=\"ta\" href=\"orszagok.html\" data-en=\"Countries and comparison\">Országok és összehasonlítás</a><a class=\"ta\" href=\"orszagok-tablazat.html\" data-en=\"Countries in one table\">Országok egy táblázatban</a><a class=\"ta\" href=\"egynap.html\" data-en=\"Play back a day\">Egy nap lejátszása</a><a class=\"ta\" href=\"magyar-idojaras.html\" data-en=\"Weather in Hungary\">Magyar időjárás</a>","<span class=\"tp-area\" role=\"group\" aria-label=\"Terület\"><a class=\"ar\" href=\"index.html\" data-en=\"Europe\">Európa</a><a class=\"ar on\" href=\"magyarorszag.html\" data-en=\"Hungary\">Magyarország</a></span><a class=\"ta\" href=\"magyar-rendszerallapot.html\" data-en=\"Detailed system state\">Részletes rendszerállapot</a><a class=\"ta\" href=\"magyar-halozat.html\" data-en=\"Grid map\">Hálózati térkép</a><a class=\"ta\" href=\"magyar-idojaras.html\" data-en=\"Weather\">Időjárás</a><a class=\"ta\" href=\"magyar-aszaly.html\" data-en=\"Drought\">Aszály</a>"],"eromuvek":["<span class=\"tp-area\" role=\"group\" aria-label=\"Terület\"><a class=\"ar on\" href=\"eromuvek.html\" data-en=\"Europe\">Európa</a><a class=\"ar\" href=\"magyar-eromuvek.html\" data-en=\"Hungary\">Magyarország</a></span><a class=\"ta\" href=\"eromuvek.html?nezet=semarajz#villamos\" data-en=\"Operating drawings and 3D\">Működési rajzok és 3D</a><a class=\"ta\" href=\"magyar-kiesesek.html\" data-en=\"Plant outages in Hungary\">Magyar erőművi kiesések</a>","<span class=\"tp-area\" role=\"group\" aria-label=\"Terület\"><a class=\"ar\" href=\"eromuvek.html\" data-en=\"Europe\">Európa</a><a class=\"ar on\" href=\"magyar-eromuvek.html\" data-en=\"Hungary\">Magyarország</a></span><a class=\"ta\" href=\"magyar-eromuvek.html#plant-production\" data-en=\"Generation and utilisation\">Termelés és kihasználtság</a><a class=\"ta\" href=\"magyar-kiesesek.html\" data-en=\"Power plant outages\">Erőművi kiesések</a><a class=\"ta\" href=\"eromuvek.html?nezet=semarajz#villamos\" data-en=\"Operating drawings and 3D\">Működési rajzok és 3D</a>"],"piac":["<span class=\"tp-area\" role=\"group\" aria-label=\"Terület\"><a class=\"ar on\" href=\"piac.html\" data-en=\"Europe\">Európa</a><a class=\"ar\" href=\"magyar-piac.html\" data-en=\"Hungary\">Magyarország</a></span><a class=\"ta\" href=\"piac.html#europa\" data-en=\"Cross-border flows\">Határáramlások</a><a class=\"ta\" href=\"magyar-halozat.html\" data-en=\"Hungarian grid map\">Magyar hálózati térkép</a>","<span class=\"tp-area\" role=\"group\" aria-label=\"Terület\"><a class=\"ar\" href=\"piac.html\" data-en=\"Europe\">Európa</a><a class=\"ar on\" href=\"magyar-piac.html\" data-en=\"Hungary\">Magyarország</a></span><a class=\"ta\" href=\"magyar-piac.html#nowPriceClock\" data-en=\"When is it cheap?\">Mikor olcsó?</a><a class=\"ta\" href=\"magyar-halozat.html#hatarok\" data-en=\"Cross-border flows\">Határáramlások</a><a class=\"ta\" href=\"magyar-halozat.html\" data-en=\"Grid map\">Hálózati térkép</a><a class=\"ta\" href=\"magyar-halozat.html#korlatozo\" data-en=\"Grid constraints\">Hálózati korlátozások</a>"],"stabilitas":["<a class=\"ta\" href=\"stabilitas.html\" data-en=\"Rotating mass and RoCoF\">Forgó tömeg és RoCoF</a><a class=\"ta\" href=\"frekvencia.html\" data-en=\"Frequency\">Frekvencia</a><a class=\"ta\" href=\"kiegyenlites.html\" data-en=\"Balancing energy\">Kiegyenlítő energia</a><a class=\"ta\" href=\"rampak.html\" data-en=\"Net load and ramps\">Nettó terhelés és rámpák</a><a class=\"ta\" href=\"tarolas.html\" data-en=\"Energy storage\">Energiatárolás</a><a class=\"ta\" href=\"stabilitas.html#cTour\" data-en=\"Outage simulation\">Kiesés szimulációja</a>"],"foldgaz":["<span class=\"tp-area\" role=\"group\" aria-label=\"Terület\"><a class=\"ar on\" href=\"gaz.html\" data-en=\"Europe\">Európa</a><a class=\"ar\" href=\"magyar-foldgaz.html\" data-en=\"Hungary\">Magyarország</a></span><a class=\"ta\" href=\"gaz-halozat.html\" data-en=\"Gas network\">Gázhálózat</a><a class=\"ta\" href=\"gaz.html#gaz-telek\" data-en=\"Winters compared\">Téli összehasonlítás</a><a class=\"ta\" href=\"gaz.html#gaz-lng\" data-en=\"LNG\">LNG</a><a class=\"ta\" href=\"gaz.html#gaz-aram\" data-en=\"Gas-fired power\">Gázerőművek</a>","<span class=\"tp-area\" role=\"group\" aria-label=\"Terület\"><a class=\"ar\" href=\"gaz.html\" data-en=\"Europe\">Európa</a><a class=\"ar on\" href=\"magyar-foldgaz.html\" data-en=\"Hungary\">Magyarország</a></span><a class=\"ta\" href=\"magyar-foldgaz.html#gzRelation\" data-en=\"Gas storage and weather\">Gáztárolók és időjárás</a><a class=\"ta\" href=\"magyar-foldgaz.html#pGzOut\" data-en=\"Gas system outages\">Gázrendszeri kiesések</a>"],"elemzesek":["<span class=\"tp-area\" role=\"group\" aria-label=\"Terület\"><a class=\"ar on\" href=\"elemzesek.html\" data-en=\"Europe\">Európa</a><a class=\"ar\" href=\"magyar-elemzesek.html\" data-en=\"Hungary\">Magyarország</a></span><a class=\"ta\" href=\"elemzesek.html#ar-film\" data-en=\"Prices over time\">Árak időben</a><a class=\"ta\" href=\"elemzesek.html#kerdes-import\" data-en=\"Import dependence\">Importfüggőség</a><a class=\"ta\" href=\"elemzesek.html#kerdes-naphullam\" data-en=\"Solar power across Europe\">Napenergia Európában</a><a class=\"ta\" href=\"tarolas.html\" data-en=\"Energy storage\">Energiatárolás</a>","<span class=\"tp-area\" role=\"group\" aria-label=\"Terület\"><a class=\"ar\" href=\"elemzesek.html\" data-en=\"Europe\">Európa</a><a class=\"ar on\" href=\"magyar-elemzesek.html\" data-en=\"Hungary\">Magyarország</a></span><a class=\"ta\" href=\"magyar-evek.html\" data-en=\"Time series since 2019\">Idősorok 2019 óta</a>"],"tudasbazis":["<a class=\"ta\" href=\"tudasbazis.html\" data-en=\"Power plant technologies\">Erőművi technológiák</a><a class=\"ta\" href=\"tudasbazis.html#polc-tar\" data-en=\"Storage technologies\">Tárolási technológiák</a><a class=\"ta\" href=\"tudasbazis.html#polc-hal\" data-en=\"Grid equipment\">Hálózati berendezések</a><a class=\"ta\" href=\"egyensuly.html\" data-en=\"Balance and frequency\">Egyensúly és frekvencia</a><a class=\"ta\" href=\"kerdesek.html\" data-en=\"All questions\">Összes kérdés</a><a class=\"ta\" href=\"magyar-eromuvek.html#chpHost\" data-en=\"Combined heat and power calculator\">Kapcsolt termelés kalkulátora</a>"],"adatok":["<a class=\"ta\" href=\"adattar.html\" data-en=\"Data archive\">Adattár</a><a class=\"ta\" href=\"adatok.html\" data-en=\"Coverage\">Lefedettség</a><a class=\"ta\" href=\"adatok.html#forrasok\" data-en=\"Data sources\">Adatforrások</a><a class=\"ta\" href=\"adatok.html#modszertan\" data-en=\"Methodology\">Módszertan</a><a class=\"ta\" href=\"adatok.html#hivatkozas\" data-en=\"Terms of use\">Felhasználási feltételek</a><a class=\"ta\" href=\"adatok.html#rolunk\" data-en=\"About EuroPhase\">Az EuroPhase-ról</a>"]};
  var SPOTS = [["magyar-eromuvek.html#plant-production","eromuvek",1],["eromuvek.html?nezet=semarajz#villamos","eromuvek",0],["piac.html#europa","piac",0],["magyar-piac.html#nowPriceClock","piac",1],["magyar-halozat.html#korlatozo","piac",1],["magyar-halozat.html#hatarok","piac",1],["stabilitas.html#cTour","stabilitas",0],["gaz.html#gaz-telek","foldgaz",0],["gaz.html#gaz-lng","foldgaz",0],["gaz.html#gaz-aram","foldgaz",0],["magyar-foldgaz.html#gzRelation","foldgaz",1],["magyar-foldgaz.html#pGzOut","foldgaz",1],["elemzesek.html#ar-film","elemzesek",0],["elemzesek.html#kerdes-import","elemzesek",0],["elemzesek.html#kerdes-naphullam","elemzesek",0],["tudasbazis.html#polc-tar","tudasbazis",0],["tudasbazis.html#polc-hal","tudasbazis",0],["magyar-eromuvek.html#chpHost","tudasbazis",0],["adatok.html#forrasok","adatok",0],["adatok.html#modszertan","adatok",0],["adatok.html#hivatkozas","adatok",0],["adatok.html#rolunk","adatok",0]];
  var FOOT = "<a href=\"magyarorszag.html#magyar-oldalak\" data-en=\"All pages about Hungary\">Magyarország minden oldala</a><a href=\"adattar.html\" data-en=\"Data archive\">Adattár</a><a href=\"adatok.html#forrasok\" data-en=\"Data sources\">Adatforrások</a><a href=\"adatok.html#modszertan\" data-en=\"Methodology\">Módszertan</a><a href=\"adatok.html\" data-en=\"Coverage\">Lefedettség</a><a href=\"adatok.html#hivatkozas\" data-en=\"Terms of use\">Felhasználási feltételek</a><a href=\"adatok.html#rolunk\" data-en=\"About EuroPhase\">Az EuroPhase-ról</a>";
  var COUNTRIES = [["AL","Albánia","Albania",1],["AT","Ausztria","Austria",1],["BA","Bosznia-Hercegovina","Bosnia and Herzegovina",1],["BE","Belgium","Belgium",1],["BG","Bulgária","Bulgaria",1],["CH","Svájc","Switzerland",1],["CY","Ciprus","Cyprus",1],["CZ","Csehország","Czechia",1],["DE_LU","Németország–Luxemburg","Germany–Luxembourg",1],["DK","Dánia","Denmark",1],["EE","Észtország","Estonia",1],["ES","Spanyolország","Spain",1],["FI","Finnország","Finland",1],["FR","Franciaország","France",1],["GB","Egyesült Királyság","United Kingdom",1],["GR","Görögország","Greece",1],["HR","Horvátország","Croatia",1],["HU","Magyarország","Hungary",1],["IE","Írország","Ireland",1],["IT","Olaszország","Italy",1],["LT","Litvánia","Lithuania",1],["LV","Lettország","Latvia",1],["MD","Moldova","Moldova",1],["ME","Montenegró","Montenegro",1],["MK","Észak-Macedónia","North Macedonia",1],["NL","Hollandia","Netherlands",1],["NO","Norvégia","Norway",1],["PL","Lengyelország","Poland",1],["PT","Portugália","Portugal",1],["RO","Románia","Romania",1],["RS","Szerbia","Serbia",1],["SE","Svédország","Sweden",1],["SI","Szlovénia","Slovenia",1],["SK","Szlovákia","Slovakia",1],["UA","Ukrajna","Ukraine",1],["XK","Koszovó","Kosovo",1],["TR","Törökország","Türkiye",0],["BY","Belarusz","Belarus",0],["IS","Izland","Iceland",0],["MT","Málta","Malta",0]];
  var ROUTES = {"adatlap-gas":"tudasbazis.html","adatlap-oil":"tudasbazis.html","adatlap-oil_shale":"tudasbazis.html","adattar":"adattar.html","ajanlatok":"kiegyenlites.html","akCell":"tarolas.html","akChart":"tarolas.html","akDays":"tarolas.html","akDoes":"tarolas.html","akFill":"tarolas.html","akLevel":"tarolas.html","akMore":"tarolas.html","akNums":"tarolas.html","akOf":"tarolas.html","akPlay":"tarolas.html","akRange":"tarolas.html","akRank":"tarolas.html","akSay":"tarolas.html","akSrc":"tarolas.html","akSum":"tarolas.html","akWhen":"tarolas.html","akku":"tarolas.html","allapot":"orszagok-tablazat.html","anReader":"magyar-elemzesek.html","ar-film":"elemzesek.html","arFacts":"elemzesek.html","arKey":"elemzesek.html","arLegend":"elemzesek.html","arLine":"elemzesek.html","arMap":"elemzesek.html","arMatrix":"elemzesek.html","arMode":"elemzesek.html","arNums":"elemzesek.html","arPlay":"elemzesek.html","arRace":"elemzesek.html","arRange":"elemzesek.html","arSrc":"elemzesek.html","arTable":"elemzesek.html","arWhen":"elemzesek.html","archive-browser":"adattar.html","aszaly":"magyar-aszaly.html","chpHost":"magyar-eromuvek.html","cnHost":"magyar-halozat.html","covHost":"adatok.html","cxCover":"orszagok.html","cxDay":"orszagok.html","cxFind":"orszagok.html","cxFlows":"orszagok.html","cxHu":"orszagok.html","cxKey":"orszagok.html","cxLead":"orszagok.html","cxList":"orszagok.html","cxMap":"orszagok.html","cxNums":"orszagok.html","cxPath":"orszagok.html","cxPlants":"orszagok.html","cxQ":"orszagok.html","cxTab":"orszagok.html","cxTabBody":"orszagok.html","cxTop":"orszagok.html","cxWhen":"orszagok.html","cxZones":"orszagok.html","dayHost":"magyar-piac.html","dtPano":"magyarorszag.html","eaHost":"elemzesek.html","egBurn":"gaz.html","egBurnSay":"gaz.html","egFacts":"gaz.html","egHuNow":"gaz.html","egLng":"gaz.html","egLngKey":"gaz.html","egLngTab":"gaz.html","egMap":"gaz.html","egYears":"gaz.html","egYearsOf":"gaz.html","egYearsSay":"gaz.html","egy-nap":"egynap.html","elemzesek":"magyar-elemzesek.html","elonyok":"technologia.html","elore":"magyar-piac.html","emDraw":"eromuvek.html","emElT":"eromuvek.html","emElec":"eromuvek.html","emForm":"eromuvek.html","emG":"eromuvek.html","emHost":"eromuvek.html","emIso":"eromuvek.html","emMap":"eromuvek.html","emPlH":"eromuvek.html","emRest":"tudasbazis.html","emSide":"eromuvek.html","emStage":"eromuvek.html","emT":"eromuvek.html","emUnder":"eromuvek.html","emZoom":"eromuvek.html","enChart":"index.html","enFacts":"index.html","enNote":"index.html","enSeg":"index.html","enStep":"index.html","enSum":"index.html","enTab":"index.html","enTabBody":"index.html","enTiles":"index.html","enTrend":"index.html","enTrendNote":"index.html","enWhen":"index.html","enWhere":"index.html","enYears":"index.html","enYearsBody":"index.html","energia":"index.html","energiamerleg":"magyar-rendszerallapot.html","engHead":"technologia.html","engHost":"technologia.html","eromuterkep":"eromuvek.html","eromuvek":"magyar-eromuvek.html","euAn":"index.html","euAsk":"index.html","euBal":"index.html","euFill":"index.html","euFind":"index.html","euList":"index.html","euMap":"index.html","euNums":"index.html","euOdd":"index.html","euOddNote":"index.html","euPlay":"index.html","euQ":"index.html","euScene":"index.html","euSeg":"index.html","euTab":"index.html","euTabBody":"index.html","euTable":"piac.html","euUnder":"index.html","euWhen":"index.html","euZoom":"index.html","europa":"piac.html","europa-most":"index.html","europai-kerdesek":"elemzesek.html","fedezet":"rampak.html","fizikai":"magyar-halozat.html","flexHost":"rampak.html","forgotomeg":"stabilitas.html","forrasok":"technologia.html","frHost":"orszagok-tablazat.html","frekvencia":"frekvencia.html","gaz":"magyar-foldgaz.html","gaz-aram":"gaz.html","gaz-halozat":"gaz-halozat.html","gaz-halozat-olvas":"gaz-halozat.html","gaz-lng":"gaz.html","gaz-pontok":"gaz-halozat.html","gaz-szamok":"gaz.html","gaz-tarolok":"index.html","gaz-telek":"gaz.html","gaz-terkep":"gaz.html","gfCountries":"orszagok.html","gfHistoryCompare":"adattar.html","gfOutlook":"magyar-piac.html","gfPriceCal":"magyar-piac.html","gfReserves":"kiegyenlites.html","gh-eromuvek":"magyar-eromuvek.html","gh-gaz":"magyar-foldgaz.html","gh-idojaras":"magyar-idojaras.html","gh-rampak":"rampak.html","gnTable":"gaz-halozat.html","gzHost":"magyar-foldgaz.html","gzOutHost":"magyar-foldgaz.html","gzRelation":"magyar-foldgaz.html","gz_cRemit":"magyar-foldgaz.html","hChart":"magyar-aszaly.html","halozat":"magyar-halozat.html","hatar-kiesesek":"magyar-halozat.html","hatarok":"magyar-halozat.html","hogyan":"eromuvek.html","hol":"technologia.html","idojaras":"magyar-idojaras.html","idojaras-termeles":"magyar-idojaras.html","integrated-map":"magyarorszag.html","kaNext":"index.html","kaSay":"index.html","katalogus":"tudasbazis.html","kerdes-arak":"elemzesek.html","kerdes-co2":"elemzesek.html","kerdes-forgotomeg":"elemzesek.html","kerdes-import":"elemzesek.html","kerdes-naphullam":"elemzesek.html","kerdes-rampa":"elemzesek.html","kerdes-tarozo":"tarolas.html","kerdesek":"index.html","kiegyenlites":"kiegyenlites.html","kiesesek":"magyar-kiesesek.html","korlatozo":"magyar-halozat.html","kqList":"kerdesek.html","kqOut":"kerdesek.html","kqText":"kerdesek.html","kqTopic":"kerdesek.html","kulonos":"index.html","lefedettseg":"adatok.html","lngHost":"gaz.html","magyar-evek":"magyar-evek.html","magyar-oldalak":"magyarorszag.html","magyar-piac":"magyar-piac.html","magyarazatok":"tudasbazis.html","magyarazo":"egyensuly.html","modEvek":"magyar-evek.html","modInertia":"stabilitas.html","modStress":"kiegyenlites.html","modszertan":"adatok.html","most":"magyarorszag.html","nap":"index.html","nap-tanulsag":"egynap.html","napi":"magyarorszag.html","napigorbek":"magyarorszag.html","napkoveto":"technologia.html","nem-szinkron":"stabilitas.html","net":"magyar-halozat.html","netCtl":"magyar-halozat.html","netDetail":"magyar-halozat.html","netMap":"magyar-halozat.html","netNote":"magyar-halozat.html","netSide":"magyar-halozat.html","nettoterheles":"rampak.html","nnBarsKey":"egynap.html","nnDays":"egynap.html","nnFigs":"egynap.html","nnHow":"egynap.html","nnMiss":"egynap.html","nnOdd":"egynap.html","nnPlay":"egynap.html","nnPriceBars":"egynap.html","nnPriceKey":"egynap.html","nnPriceMap":"egynap.html","nnPriceNote":"egynap.html","nnPriceNum":"egynap.html","nnSeg":"egynap.html","nnSunBars":"egynap.html","nnSunKey":"egynap.html","nnSunMap":"egynap.html","nnSunNote":"egynap.html","nnSunNum":"egynap.html","nnTab":"egynap.html","nnTabBody":"egynap.html","nnZone":"egynap.html","nowBattery":"tarolas.html","nowCorrelation":"magyar-rendszerallapot.html","nowDailyTitle":"magyar-rendszerallapot.html","nowDaySelect":"magyar-rendszerallapot.html","nowDetail":"magyar-rendszerallapot.html","nowDetailHost":"magyar-rendszerallapot.html","nowHost":"magyarorszag.html","nowMapBox":"magyarorszag.html","nowMotion":"magyarorszag.html","nowNums":"magyarorszag.html","nowPriceClock":"magyar-piac.html","nowPulse":"magyarorszag.html","nowRampComponents":"rampak.html","nowRelations":"rampak.html","nowSolarValue":"magyar-rendszerallapot.html","nowWatch":"magyarorszag.html","olBal":"kiegyenlites.html","olGen":"magyar-piac.html","olLoad":"magyar-piac.html","olResMw":"kiegyenlites.html","olResPrice":"kiegyenlites.html","olcso-orak":"magyar-piac.html","oraparok":"rampak.html","orszaglapok":"orszagok.html","orszagtabla":"orszagok.html","osszes-kerdes":"kerdesek.html","outHost":"magyar-kiesesek.html","pGzAll":"magyar-foldgaz.html","pGzOut":"magyar-foldgaz.html","pGzWay":"magyar-foldgaz.html","pHuChp":"magyar-eromuvek.html","pHuMap":"magyar-eromuvek.html","pHuRun":"magyar-eromuvek.html","pWxNow":"magyar-idojaras.html","piac":"piac.html","piacEu":"piac.html","piacHu":"magyar-piac.html","plant-production":"magyar-eromuvek.html","pmSel":"piac.html","polc-hal":"tudasbazis.html","polc-ho":"tudasbazis.html","polc-tar":"tudasbazis.html","polc-ter":"tudasbazis.html","prHost":"piac.html","prHuHost":"magyar-piac.html","pvElec":"magyar-eromuvek.html","pvHost":"magyar-eromuvek.html","pvRun":"magyar-eromuvek.html","rampak":"rampak.html","regHost":"kiegyenlites.html","rendszeregyensuly":"kiegyenlites.html","reszletes":"magyar-rendszerallapot.html","rolunk":"adatok.html","rpHost":"rampak.html","rsHost":"index.html","rsMore":"index.html","rzHost":"magyarorszag.html","szamokban":"index.html","szel-nap":"index.html","tarolok-belulrol":"tarolas.html","tarozo":"tarolas.html","tartalekok":"kiegyenlites.html","tcCon":"technologia.html","tcCount":"technologia.html","tcEl":"technologia.html","tcLead":"technologia.html","tcMap":"technologia.html","tcNav":"technologia.html","tcNow":"technologia.html","tcNums":"technologia.html","tcPic":"technologia.html","tcPro":"technologia.html","tcRun":"technologia.html","tcSee":"technologia.html","tcSel":"technologia.html","tcSrc":"technologia.html","tcStore":"technologia.html","tcTop":"technologia.html","tcTopH":"technologia.html","tcTyp":"technologia.html","tcVil":"technologia.html","tcWhen":"technologia.html","tcZoom":"technologia.html","technologia":"technologia.html","termeles":"technologia.html","tipusonkent":"magyar-rendszerallapot.html","tkHost":"technologia.html","tlBattery":"tarolas.html","tlPumped":"tarolas.html","tovabb":"index.html","tuzeloanyagok":"tudasbazis.html","txHost":"magyar-halozat.html","tzHost":"tarolas.html","valtozas":"index.html","villamos":"eromuvek.html","wxHost":"magyar-idojaras.html","wxPick":"magyar-idojaras.html"};
  var DEEP = {"orszagok.html":{"cDef":"nemzetkozi.html","cHeat":"nemzetkozi.html","cMix":"nemzetkozi.html","cRank":"nemzetkozi.html","cTable":"nemzetkozi.html","h-ctl":"nemzetkozi.html","h-heat":"nemzetkozi.html","h-mix":"nemzetkozi.html","h-rank":"nemzetkozi.html","h-table":"nemzetkozi.html","heat":"nemzetkozi.html","mix":"nemzetkozi.html","rank":"nemzetkozi.html","tbl":"nemzetkozi.html"},"magyarorszag.html":{"dtPano":"nowHost","h-day":"fooldal.html","nowMapBox":"nowHost","nowMotion":"nowHost","nowNums":"nowHost","nowPulse":"nowHost","nowWatch":"nowHost","obs":"fooldal.html","rzHost":"nowHost","stage":"fooldal.html"},"magyar-rendszerallapot.html":{"cGen":"muszaki.html","co2Chart":"muszaki.html","co2Leg":"muszaki.html","co2Rank":"muszaki.html","ctl":"muszaki.html","genChart":"muszaki.html","genLeg":"muszaki.html","genTable":"muszaki.html","mz_winChips":"muszaki.html","nowCorrelation":"nowDetailHost","nowDailyTitle":"nowDetailHost","nowDaySelect":"nowDetailHost","nowDetail":"nowDetailHost","nowSolarValue":"nowDetailHost","sk":"rendszerkep.html","skCard":"rendszerkep.html","skFoot":"rendszerkep.html","skText":"rendszerkep.html","zoneChips":"muszaki.html","zoomRow":"muszaki.html"},"magyar-eromuvek.html":{"cInst":"modul-eromuvek.html","cTech":"modul-eromuvek.html","cTime":"modul-eromuvek.html","cUnits":"muszaki.html","cov":"modul-eromuvek.html","gh-eromuvek":"eromuvek","h-cov":"modul-eromuvek.html","h-inst":"modul-eromuvek.html","h-src":"modul-eromuvek.html","h-tech":"modul-eromuvek.html","h-time":"modul-eromuvek.html","h-un":"modul-eromuvek.html","instChart":"modul-eromuvek.html","instTbl":"modul-eromuvek.html","srcText":"modul-eromuvek.html","tcLeg":"modul-eromuvek.html","tcMeta":"modul-eromuvek.html","tcRows":"modul-eromuvek.html","tmCtl":"modul-eromuvek.html","tmGrid":"modul-eromuvek.html","unTable":"modul-eromuvek.html","unitHeat":"muszaki.html"},"magyar-piac.html":{"cHuDiff":"hatarok.html","cHuPrice":"hatarok.html","chips":"hatarok.html","hdAll":"hatarok.html","hdTable":"hatarok.html","hdTiles":"hatarok.html","hdTitle":"hatarok.html","nowPriceClock":"dayHost","olGen":"gfOutlook","olLoad":"gfOutlook","priceChart":"hatarok.html","winPrice":"hatarok.html"},"magyar-halozat.html":{"bordersWrap":"hatarok.html","cFlow":"muszaki.html","ctl":"muszaki.html","flowChart":"muszaki.html","flowChips":"muszaki.html","flowDiff":"muszaki.html","flowLeg":"muszaki.html","flowTable":"muszaki.html","intro":"hatarok.html","mapLegend":"hatarok.html","mapWrap":"hatarok.html","mz_winChips":"muszaki.html","netChart":"hatarok.html","ntcBox":"muszaki.html","schCard":"hatarok.html","schFoot":"hatarok.html","schHost":"hatarok.html","schLegend":"hatarok.html","schText":"hatarok.html","winNet":"hatarok.html","zoneChips":"muszaki.html","zoomRow":"muszaki.html"},"magyar-idojaras.html":{"cCloud":"idojaras.html","cNow":"idojaras.html","cPlaces":"idojaras.html","cRel":"idojaras.html","cSun":"idojaras.html","cTable":"idojaras.html","cTemp":"idojaras.html","cWin":"idojaras.html","cWind":"idojaras.html","cloudChart":"idojaras.html","cloudLeg":"idojaras.html","dayTable":"idojaras.html","gh-idojaras":"idojaras","h-rel":"idojaras.html","placeChips":"idojaras.html","placeTable":"idojaras.html","precChart":"idojaras.html","precLeg":"idojaras.html","relBody":"idojaras.html","relYears":"idojaras.html","sunChart":"idojaras.html","sunGLeg":"idojaras.html","sunGen":"idojaras.html","sunLeg":"idojaras.html","tempChart":"idojaras.html","tempLeg":"idojaras.html","winChips":"idojaras.html","windChart":"idojaras.html","windGLeg":"idojaras.html","windGen":"idojaras.html","windLeg":"idojaras.html","wxPick":"wxHost"},"magyar-aszaly.html":{"areaBox":"aszaly.html","az-h-map":"aszaly.html","cDry":"aszaly.html","cEn":"aszaly.html","cMap":"aszaly.html","cNote":"aszaly.html","cSoil":"aszaly.html","cmpChart":"aszaly.html","cmpChips":"aszaly.html","cmpLeg":"aszaly.html","cmpW":"aszaly.html","defChart":"aszaly.html","defLeg":"aszaly.html","dryTiles":"aszaly.html","enBody":"aszaly.html","h-dry":"aszaly.html","h-en":"aszaly.html","h-note":"aszaly.html","h-soil":"aszaly.html","hChart":"aszaly","histBox":"aszaly.html","idxChart":"aszaly.html","idxLeg":"aszaly.html","mapHost":"aszaly.html","mapLeg":"aszaly.html","noteChips":"aszaly.html","preChart":"aszaly.html","quality":"aszaly.html","soilChart":"aszaly.html","soilFig":"aszaly.html","soilLeg":"aszaly.html","soilQ":"aszaly.html","soilTbl":"aszaly.html","soilTitle":"aszaly.html","soilW":"aszaly.html","stPanel":"aszaly.html","stTable":"aszaly.html"},"magyar-evek.html":{"cDuck":"europa.html","cHuYears":"europa.html","cImp":"europa.html","cKey":"europa.html","cLoad":"europa.html","cMix":"europa.html","cSame":"europa.html","cSolar":"europa.html","cWin":"europa.html","cYear":"europa.html","duckLegend":"europa.html","duckPrice":"europa.html","hyAvg":"europa.html","hyChips":"europa.html","hyLegend":"europa.html","hyNeg":"europa.html","impChart":"europa.html","impLegend":"europa.html","impPct":"europa.html","ldc":"europa.html","ldcLegend":"europa.html","loadLegend":"europa.html","loadPm":"europa.html","mixChart":"europa.html","mixChips":"europa.html","mixLegend":"europa.html","ramp":"europa.html","resMin":"europa.html","sameChips":"europa.html","sameLegend":"europa.html","solLegend":"europa.html","solPeak":"europa.html","solShare":"europa.html","zSame":"europa.html"},"stabilitas.html":{"animKpi":"forgotomeg.html","animRotor":"forgotomeg.html","areaChips":"forgotomeg.html","cAnim":"forgotomeg.html","cCompare":"forgotomeg.html","cE":"forgotomeg.html","cHeat":"forgotomeg.html","cHow":"forgotomeg.html","cInv":"forgotomeg.html","cLong":"forgotomeg.html","cMix":"forgotomeg.html","cNow":"forgotomeg.html","cRef":"forgotomeg.html","cRoc":"forgotomeg.html","cSnsp":"muszaki.html","cSupport":"forgotomeg.html","cTour":"forgotomeg.html","cWin":"forgotomeg.html","cZones":"forgotomeg.html","chAnim":"forgotomeg.html","chE":"forgotomeg.html","chHeat":"forgotomeg.html","chInv":"forgotomeg.html","chLong":"forgotomeg.html","chMix":"forgotomeg.html","chRoc":"forgotomeg.html","ctl":"muszaki.html","dpChips":"forgotomeg.html","heatYears":"forgotomeg.html","longChips":"forgotomeg.html","mixTbl":"forgotomeg.html","mz_winChips":"muszaki.html","pairBody":"forgotomeg.html","refBody":"forgotomeg.html","snspChart":"muszaki.html","snspLeg":"muszaki.html","supportLab":"forgotomeg.html","supportTech":"forgotomeg.html","tm-h-how":"forgotomeg.html","tourHost":"forgotomeg.html","winChips":"forgotomeg.html","zoneBody":"forgotomeg.html","zoneChips":"muszaki.html","zoneMonths":"forgotomeg.html","zoomRow":"muszaki.html"},"frekvencia.html":{"fq_cDaily":"muszaki.html","fq_cEvents":"muszaki.html","fq_cHist":"muszaki.html","fq_cMin":"muszaki.html","fq_cNow":"muszaki.html","fq_histChart":"muszaki.html","fq_histLegend":"muszaki.html","fq_minChart":"muszaki.html","fq_minLegend":"muszaki.html","fq_mmChart":"muszaki.html","fq_mmLegend":"muszaki.html","fq_outChart":"muszaki.html","fq_stdChart":"muszaki.html","fq_tailTable":"muszaki.html","fq_win":"muszaki.html"},"kiegyenlites.html":{"afrrChart":"muszaki.html","afrrPrice":"muszaki.html","balLeg":"muszaki.html","balPrLeg":"muszaki.html","cBal":"muszaki.html","cDet":"stresszradar.html","cHr":"stresszradar.html","cTbl":"stresszradar.html","chDet":"stresszradar.html","chHr":"stresszradar.html","ctl":"muszaki.html","dayChips":"stresszradar.html","detTitle":"stresszradar.html","finBox":"muszaki.html","finChart":"muszaki.html","finLeg":"muszaki.html","finTiles":"muszaki.html","h-how":"stresszradar.html","impChart":"muszaki.html","impLeg":"muszaki.html","mfrrChart":"muszaki.html","mfrrPrice":"muszaki.html","mz_winChips":"muszaki.html","olBal":"gfReserves","olResMw":"gfReserves","olResPrice":"gfReserves","st_cHow":"stresszradar.html","st_cNow":"stresszradar.html","st_cWin":"stresszradar.html","st_winChips":"stresszradar.html","tbl":"stresszradar.html","volChart":"muszaki.html","zoneChips":"muszaki.html","zoomRow":"muszaki.html"},"rampak.html":{"cLoad":"muszaki.html","cRes":"muszaki.html","ctl":"muszaki.html","gh-rampak":"rampak","loadChart":"muszaki.html","loadErr":"muszaki.html","loadLeg":"muszaki.html","loadTiles":"muszaki.html","mz_winChips":"muszaki.html","mz_windChart":"muszaki.html","nowRampComponents":"rpHost","nowRelations":"rpHost","resChart":"muszaki.html","resLeg":"muszaki.html","resTiles":"muszaki.html","solChart":"muszaki.html","swLeg":"muszaki.html","zoneChips":"muszaki.html","zoomRow":"muszaki.html"},"magyar-foldgaz.html":{"gh-gaz":"gaz","gzRelation":"gzHost","gz_cBal":"foldgaz.html","gz_cFlow":"foldgaz.html","gz_cHu":"foldgaz.html","gz_cInj":"foldgaz.html","gz_cProxy":"foldgaz.html","gz_cSeason":"foldgaz.html","gz_cWin":"foldgaz.html","gz_flowChart":"foldgaz.html","gz_flowLegend":"foldgaz.html","gz_flowMap":"foldgaz.html","gz_flowTable":"foldgaz.html","gz_flowTiles":"foldgaz.html","gz_head":"foldgaz.html","gz_injChart":"foldgaz.html","gz_injLegend":"foldgaz.html","gz_mapLegend":"foldgaz.html","gz_proxyChart":"foldgaz.html","gz_proxyLegend":"foldgaz.html","gz_seasonChart":"foldgaz.html","gz_seasonLegend":"foldgaz.html"},"magyar-elemzesek.html":{"feat":"modul-elemzesek.html","more":"modul-elemzesek.html","prev":"modul-elemzesek.html"},"piac.html":{"cEu":"europa.html","cFmap":"europa.html","cMap":"europa.html","cWin":"europa.html","cZone":"europa.html","euMapLegend":"europa.html","euTable":"europa.html","fmChart":"europa.html","fmLegend":"europa.html","fmOpts":"europa.html","mapChart":"europa.html","mapChips":"europa.html","mapMiss":"europa.html","mapPanel":"europa.html","mapTime":"europa.html","pmSel":"prHost","zAvg":"europa.html","zNeg":"europa.html","zoneChips":"europa.html","zoneLegend":"europa.html"},"gaz.html":{"gz_cLng":"foldgaz.html","gz_cNb":"foldgaz.html","gz_lngChart1":"foldgaz.html","gz_lngChart2":"foldgaz.html","gz_lngChips":"foldgaz.html","gz_lngCountries":"foldgaz.html","gz_lngFac":"foldgaz.html","gz_lngFilter":"foldgaz.html","gz_lngH1":"foldgaz.html","gz_lngH2":"foldgaz.html","gz_lngLegend1":"foldgaz.html","gz_lngLegend2":"foldgaz.html","gz_lngTiles":"foldgaz.html"},"elemzesek.html":{"kerdes-arak":"eaHost","kerdes-co2":"eaHost","kerdes-forgotomeg":"eaHost","kerdes-import":"eaHost","kerdes-naphullam":"eaHost","kerdes-rampa":"eaHost"},"tudasbazis.html":{"adatlap-gas":"emRest","adatlap-oil":"emRest","adatlap-oil_shale":"emRest"},"egyensuly.html":{"x_balance":"magyarazo.html","x_gas":"magyarazo.html","x_hydro":"magyarazo.html","x_nuclear":"magyarazo.html","x_solar":"magyarazo.html","x_wind":"magyarazo.html"},"adatok.html":{"adatvedelem":"rolunk.html","alapelvek":"modszertan.html","aszaly-talaj":"modszertan.html","celok":"rolunk.html","eromuvek-adatok":"modszertan.html","forgo-tomeg":"modszertan.html","forrasok":"modszertan.html","frissites":"modszertan.html","fuggetlenseg":"rolunk.html","h-adv":"rolunk.html","h-alap":"modszertan.html","h-at":"modszertan.html","h-cel":"rolunk.html","h-erm":"modszertan.html","h-forras":"modszertan.html","h-fr":"modszertan.html","h-ft":"modszertan.html","h-fug":"rolunk.html","h-hiv":"rolunk.html","h-ido":"modszertan.html","h-ie":"modszertan.html","h-kap":"rolunk.html","h-kep":"modszertan.html","h-kin":"rolunk.html","h-kor":"modszertan.html","h-min":"modszertan.html","h-mm":"modszertan.html","h-nk":"modszertan.html","h-pub":"modszertan.html","h-rk":"modszertan.html","h-sem":"modszertan.html","h-sr":"modszertan.html","hivatkozas":"rolunk.html","idojaras-energia":"modszertan.html","idokezeles":"modszertan.html","kapcsolat":"rolunk.html","kepletek":"modszertan.html","keszito":"rolunk.html","kinalat":"rolunk.html","korlatok":"modszertan.html","magyarazo-ismerteto":"modszertan.html","minoseg":"modszertan.html","nemzetkozi":"modszertan.html","publikaciok":"modszertan.html","rendkivuli":"modszertan.html","semak":"modszertan.html","stresszradar":"modszertan.html"},"adattar.html":{"cMain":"historikus.html","cMore":"historikus.html","chart":"historikus.html","ctlh":"historikus.html","cust":"historikus.html","cust2":"historikus.html","hh":"historikus.html","mainTitle":"historikus.html","more":"historikus.html","qline":"historikus.html"}};
  var ALIAS = {"rendszerallapot":"most","figyelo":"most","terkepek":"piac","historikus":"adattar","technologiak":"katalogus","tabPiacEu":"europa","tabPiacHu":"magyar-piac","nowPMap":"nowMapBox","nowPDay":"nowMotion","nowPPrice":"nowPriceClock","pNetDay":"napigorbek","pNetSk":"skCard","pNetOut":"net","pNetAll":"reszletes","pWxMap":"idojaras","pWxAll":"idojaras-termeles","pPrCal":"gfPriceCal","pPrOut":"gfOutlook","magyar-nap":"nowMotion","pGzMap":"gaz","pEuGen":"magyar-evek.html#cMix","pHuLoad":"magyar-evek.html#cLoad","pHuDuck":"magyar-evek.html#cDuck","pHuCmp":"magyar-evek.html#cSame","pEuYear":"magyar-evek.html#cYear","pEuFlow":"piac.html#cFmap","pEuPrice":"piac.html#cEu","pEuMap":"piac.html#cMap","pEuCmp":"piac.html#cZone","nowMix":"magyar-eromuvek.html#h-tech","nowSystemTitle":"magyar-eromuvek.html#h-tech","gh-elemzesek":"gh-rampak","nowMap":"nowMapBox","integrated-map":"nowMapBox","nowDayPower":"magyar-rendszerallapot.html#nowDailyTitle","egNums":"gaz-terkep","egRank":"gaz-terkep","egLine":"gaz-terkep","egPlay":"gaz-terkep","egRange":"gaz-terkep","egWhen":"gaz-terkep","egWin":"gaz-terkep","pInTour":"cTour","pInNow":"cE","pInRes":"cCompare","pInLong":"cLong","pInZone":"cZones","pInHow":"cHow","pStNow":"kiegyenlites","pStHr":"cHr","pStTbl":"cTbl","pStHow":"st_cHow"};
  // [/oldalak]
  var DATA = [
    { href: "rendszerkep.html", t: "Aktuális rendszerkép", also: ["hatarok.html", "muszaki.html", "europa.html"] },
    { href: "historikus.html", t: "Historikus adatok" },
    { href: "modul-eromuvek.html", t: "Erőművek és termelőegységek" },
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
  GF.TAGLINE = "European Energy Intelligence";

  // ---------------------------------------------------------------- a cím nyelve: /piac.html magyar, /en/piac.html angol (E29)
  // A főoldalak két címen élnek (scripts/build_pages.py); minden más (adat, szkript, modul, önálló elemzés) csak a gyökérben van.
  // ROOT abszolút, mert a nyelvváltás újratöltés nélkül átírja a címet, és ezzel a relatív hivatkozások alapja is más lesz.
  // Máshol (önálló elemzés, régi modul) ROOT üres: ott a nyelvet a ?lang= és a tárolt választás adja, mint eddig.
  var self = document.currentScript, ROOT = root.getAttribute && root.getAttribute("data-gf-page") && self && self.src ? new URL("../", self.src).href : "";
  var TWIN = {};
  Object.keys(WHERE).forEach(function (f) { TWIN[f] = true; });
  function inEnglish() { return !!ROOT && location.href.indexOf(ROOT + "en/") === 0; }
  // A gyökérben lévő fájl címe bármelyik főoldalról. Az előnézetben (/uj/) az adatfájlok eggyel feljebb vannak (preview_shim.js).
  GF.at = function (url) {
    if (!ROOT || /^(?:[a-z][a-z0-9+.-]*:|[\/.#?])/i.test(url)) return url;
    var shim = window.GFPreview, up = shim && shim.names && shim.names.indexOf(url.split(/[\/?#]/)[0]) >= 0;
    return new URL((up ? "../" : "") + url, ROOT).href;
  };
  // Saját hivatkozás a gyökérhez képest: "../adatelemzesek/x.html" és "https://…/adatelemzesek/x.html" -> "adatelemzesek/x.html".
  GF.local = function (href) {
    if (!ROOT || !href) return href;
    var own = href.indexOf(ROOT) === 0;
    return own ? href.slice(ROOT.length).replace(/^en\//, "") : href.replace(/^(\.\.\/)+/, "");
  };
  // Ennek az oldalnak a címe a kért nyelven; a szűrők és a horgony maradnak. Nem főoldalon null.
  GF.address = function (lang) {
    if (!ROOT) return null;
    var u = new URL(location.href), to = new URL((lang === "en" ? "en/" : "") + u.pathname.split("/").pop(), ROOT);
    var rest = u.search.slice(1).split("&").filter(function (x) { return x && !/^lang(=|$)/.test(x); }).join("&");
    return to.href + (rest ? "?" + rest : "") + u.hash;
  };

  // ---------------------------------------------------------------- oldalak közti hivatkozások
  // Egy horgony helye a többoldalas felületen: { page, id }, vagy null, ha ismeretlen. A régi, egyoldalas felület horgonyait is ismeri.
  // DEEP: a modulok ábrái. Ugyanaz a név több modulban is előfordulhat: a mostani oldalé az első, máshonnan csak az egyértelmű név vezet el.
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  GF.page = root.getAttribute && root.getAttribute("data-gf-page") || "";
  // MOVED: az oldal részei hová költöztek (E54); ha a név több oldalon is előfordul, a régi címről ezek közül az első oldalra visz.
  var MOVED = { "magyarorszag.html": "rampak.html magyar-halozat.html magyar-idojaras.html magyar-aszaly.html frekvencia.html kiegyenlites.html", "magyar-piac.html": "magyar-evek.html magyar-halozat.html", "stabilitas.html": "kiegyenlites.html" };
  GF.place = function (id) {
    var to = has(ALIAS, id) ? ALIAS[id] : id, at = to.split("#");
    if (at[1]) return { page: at[0], id: at[1] };
    if (GF.page && has(DEEP, GF.page) && has(DEEP[GF.page], to)) return { page: GF.page, id: to };
    if (has(ROUTES, to)) return { page: ROUTES[to], id: to };
    var on = Object.keys(DEEP).filter(function (p) { return has(DEEP[p], to); });
    if (on.length > 1 && has(MOVED, GF.page)) on = MOVED[GF.page].split(" ").filter(function (p) { return on.indexOf(p) >= 0; }).slice(0, 1);
    if (on.length === 1) return { page: on[0], id: to };
    return /^h-./.test(id) ? GF.place(id.slice(2)) : null;      // az egyoldalas változat szakaszcímei (#h-gaz): a szakasz mai helye
  };
  // Ami ezen az oldalon csak egy modul betöltése vagy egy doboz megnyitása után készül el: a modul fájlja vagy a doboz azonosítója; különben null.
  GF.holder = function (id) { return GF.page && has(DEEP, GF.page) && has(DEEP[GF.page], id) ? DEEP[GF.page][id] : null; };
  // Szakasz címe a mostani oldalról nézve: ugyanazon az oldalon "#piac", máshonnan "piac.html#piac".
  GF.href = function (id) { var at = GF.place(id); return at && at.page !== GF.page ? at.page + "#" + at.id : "#" + id; };
  function anchor() { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return location.hash.slice(1); } }
  // Régi mélyhivatkozás (europhase.eu/#gaz): még a tartalom letöltése előtt a megfelelő oldalra visz, a szűrők (?zone=…) megmaradnak.
  GF.route = function () {
    var at = GF.page && location.hash ? GF.place(anchor()) : null;
    if (!at || at.page === GF.page) return false;
    location.replace(at.page + location.search + "#" + at.id);
    return true;
  };
  GF.route();
  // A nyelv és a fejlesztői demó jelzője oldalváltáskor is megmarad. Külső cím, horgony és nem HTML-cél változatlan.
  // Főoldalról főoldalra a nyelvet a könyvtár adja (a relatív cím ott marad); angol címről a gyökérben lévő lapra ?lang=en viszi tovább.
  GF.carry = function (href, search) {
    href = GF.local(href);
    if (!href || /^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href)) return href;
    var m = /^([^?#]*\.html|[^?#]*\/|)(\?[^#]*)?(#.*)?$/.exec(href), en = inEnglish(); if (!m) return en ? GF.at(href) : href;
    if (!m[1] && !m[2]) return href;
    var query = (m[2] || "").slice(1).split("&").filter(function (x) { return x && !(ROOT && /^lang(=|$)/.test(x)); }).join("&");
    var from = new URLSearchParams(search), to = new URLSearchParams(query), add = query ? [query] : [];
    (ROOT ? ["demo"] : ["demo", "lang"]).forEach(function (k) { if (from.has(k) && !to.has(k)) add.push(k + (from.get(k) ? "=" + encodeURIComponent(from.get(k)) : "")); });
    var away = en && !!m[1] && !TWIN[m[1]] && m[1].charAt(0) !== "/";
    if (away) add.push("lang=en");
    return (away ? ROOT : "") + m[1] + (add.length ? "?" + add.join("&") : "") + (m[3] || "");
  };
  if (document.addEventListener) ["pointerdown", "focusin", "click"].forEach(function (type) {
    document.addEventListener(type, function (e) {
      var a = e.target && e.target.closest && e.target.closest("a[href]"); if (!a) return;
      var was = a.getAttribute("href"), now2 = GF.carry(was, location.search); if (now2 !== was) a.setAttribute("href", now2);
    }, true);
  });

  // ---------------------------------------------------------------- a váz szövegei két nyelven
  // [data-en]: a magyar szöveg a tartalom, az angol az attribútum. A váz így már az első megjelenéskor a végleges nyelvű; a szótáras
  // fordító (gfi18n.js) ezeket az elemeket nem írja, nyelvváltáskor ezt a függvényt hívja.
  GF.lang = function () {
    var q = new URLSearchParams(location.search).get("lang"); if (q === "en" || q === "hu") return q;
    if (inEnglish()) return "en";
    try { return localStorage.getItem("gf-lang") === "en" ? "en" : "hu"; } catch (e) { return "hu"; }
  };
  GF.texts = function (scope, lang) {
    Array.prototype.forEach.call(scope.querySelectorAll("[data-en]"), function (n) {
      if (!n.hasAttribute("data-hu")) n.setAttribute("data-hu", n.textContent);
      var v = n.getAttribute(lang === "en" ? "data-en" : "data-hu"); if (n.textContent !== v) n.textContent = v;
    });
  };
  // Érintőképernyőn (nincs egérmutató) az útmutatók koppintásról szólnak, és kimarad belőlük, ami ott nem megy (húzás egérrel, dupla kattintás, Ctrl + görgő).
  // Egy helyen történik, a kész szövegcsomópontokon: a modulok és a szótár az egeres szöveget írják. GF.untap: a csomópont egeres szövege (gfi18n.js).
  GF.touch = function () { return !!(window.matchMedia && window.matchMedia("(hover:none) and (pointer:coarse)").matches); };
  var MOUSE = /attint|gérrel húz|az egeret|húzással nagy|\bclick|the mouse|hover|Ctrl|^\W*drag /i, TAP = [
    [/ ?(?:· )?(?:Az óránkénti grafikonokon e|E)gérrel húzd végig [^.;]*vissza\./g, ""], [/ ?(?:· )?(?:On the hourly charts,? d|D)rag (?:over|across) [^.]*?(?:return|reset|zoom out)\./g, ""],
    [/A napi grafikonon húzással nagyíthatsz, dupla kattintással visszaállíthatod\./g, ""], [/Drag on a daily chart to zoom\. Double-click to reset\./g, ""],
    [/,? ?(?:vagy |or )?(?:Ctrl \+ (?:görgő|scroll wheel|scroll|mouse wheel|wheel)|dupla kattintás(?!sal)|double[- ]click)(?=[,.;)]| vagy | or |$)/g, ""], [/, (két ujjas csípés|pinch)(?=\.)/g, function (a, w) { return (w === "pinch" ? " or " : " vagy ") + w; }], [/ \((?:vagy|or) Tab \+ Enter\)/g, ""],
    [/Vidd az egeret/g, "Koppints"], [/([Kk])attin(ts|tv|tás|that)/g, "$1oppin$2"], [/(?:Move the (?:mouse|pointer)|Hover) over/g, "Tap"], [/\bClick/g, "Tap"], [/\bclick/g, "tap"]], tapped = new WeakMap();
  GF.tap = function (s) { return s && MOUSE.test(s) ? TAP.reduce(function (a, r) { return a.replace(r[0], r[1]); }, s) : s; };
  GF.untap = function (n) { var w = tapped.get(n); return w && w[1] === n.nodeValue ? w[0] : n.nodeValue; };
  function tapText(n) {
    var s = n.nodeValue, v = GF.tap(s), p = n.parentElement;
    if (v !== s && p && !p.closest("script,style,textarea,code,pre,svg")) { tapped.set(n, [s, v]); n.nodeValue = v; }
  }
  function tapAll() {
    if (!GF.touch() || !window.MutationObserver) return;
    function walk(n) { if (n.nodeType === 3) tapText(n); else if (n.nodeType === 1 && !n.ownerSVGElement) for (var w = document.createTreeWalker(n, 4), x; (x = w.nextNode());) tapText(x); }
    new MutationObserver(function (list) { list.forEach(function (r) { if (r.type === "characterData") tapText(r.target); else Array.prototype.forEach.call(r.addedNodes, walk); }); }).observe(document.body, { childList: true, characterData: true, subtree: true });
    walk(document.body);
  }
  // Rövid útmutató a térkép sarkában, csak érintőképernyőn; az első érintés után eltűnik, és a látogatás végéig nem jön vissza.
  GF.tapNote = function (box, hu, en) {
    var p, key = "gf-tapped", seen = function () { try { return sessionStorage.getItem(key); } catch (e) { return null; } };
    if (!box || !GF.touch() || seen() || box.querySelector(".gf-tapnote")) return;
    p = document.createElement("p"); p.className = "gf-tapnote"; p.setAttribute("data-gf-nocap", ""); p.setAttribute("data-i18n-ignore", ""); box.appendChild(p);
    function say() { p.textContent = GF.lang() === "en" ? en : hu; }
    say(); document.addEventListener("gf-language", say);
    document.addEventListener("gf-tapped", function () { p.remove(); });
    box.addEventListener("click", function () { try { sessionStorage.setItem(key, "1"); } catch (e) { /* tárolás nélkül csak most tűnik el */ } document.dispatchEvent(new CustomEvent("gf-tapped")); });
  };
  // Oldalra húzható sor: a szélén elhalványul és nyilat kap, amerre még van tovább (.gf-row, data-more: l, r).
  GF.edges = function (row) {
    if (!row || row.classList.contains("gf-row")) return;
    function set() { var max = row.scrollWidth - row.clientWidth, x = row.scrollLeft, s = max < 6 ? "" : (x > 5 ? "l" : "") + (max - x > 5 ? "r" : ""); if (row.getAttribute("data-more") !== s) row.setAttribute("data-more", s); }
    row.classList.add("gf-row"); row.addEventListener("scroll", set, { passive: true });
    if (window.ResizeObserver) { var ro = new ResizeObserver(set), kids = function () { Array.prototype.forEach.call(row.children, function (x) { ro.observe(x); }); }; ro.observe(row); kids(); new MutationObserver(kids).observe(row, { childList: true }); }      // a gombok szélessége a nyelvvel változik, a számuk a betöltéssel
    set();
  };
  GF.early = function () {
    var en = GF.lang() === "en"; tapAll();
    if (window.GFQ && window.GFQ.tagSections) window.GFQ.tagSections(document);
    if (en || inEnglish()) GF.texts(document, en ? "en" : "hu");
    if (window.GFNavFit) window.GFNavFit();
    var row = document.getElementById("tpNav"); if (row) GF.rowSeen(row);
    Array.prototype.forEach.call(document.querySelectorAll(".tp,.pg-nav,.tc-nav"), GF.edges);
  };

  // A főmenü és a második sor HTML-je a kijelöléssel; a kész oldalakba ugyanezt írja a scripts/fomenu.py (menu_html, strip).
  // top: a téma első oldala, own: a kijelölt pont címe, page: az oldal, amelyen a pont van.
  GF.marked = function (markup, top, own, page) {
    return markup.replace(/<a class="(m[qtia]|ar on|ta)" href="([^"]*)"/g, function (all, kind, href) {
      if (kind === "mt") return all + (top && href === top ? ' aria-current="true"' : "");
      if (kind === "ar on") return all + ' aria-current="' + (href === own ? "page" : "true") + '"';
      return all + (own && href === own ? ' aria-current="' + (own === page ? "page" : "true") + '"' : "");
    });
  };
  GF.menuHTML = function (current, prefix) {
    var at = has(WHERE, current) ? WHERE[current] : ["", ""];
    return GF.marked(MENU, at[0], at[1], current).replace(/ href="/g, ' href="' + prefix);
  };
  // A cím helye a menüben: { top, own, topic, side }. Az oldal és a horgony együtt dönt: ugyanazon az oldalon más téma célja is lehet
  // (magyar-eromuvek.html#chpHost a Tudásbázisé). A szűrők és a nézetváltók paraméterei nem írják felül. id: a horgony mai neve.
  GF.spot = function (page, id) {
    if (!has(WHERE, page)) return null;
    var w = WHERE[page], own = GF.page === page && document.body && document.body.getAttribute("data-spot");      // data-spot: a technológiaoldal a választott technológia menüpontját írja ide
    var hit = SPOTS.filter(function (s) { return id ? s[0].split(/[?#]/)[0] === page && s[0].split("#")[1] === id : s[0] === own; })[0];
    if (!hit) return { top: w[0], own: w[1], topic: w[2], side: w[3] };
    var home = Object.keys(WHERE).filter(function (f) { return WHERE[f][2] === hit[1]; })[0];
    return { top: WHERE[home][0], own: hit[0], topic: hit[1], side: hit[2] };
  };
  GF.rowHTML = function (at, page) { return GF.marked(ROWS[at.topic][at.side], at.top, at.own, page); };
  // A menü működése. A témanév rendes link; a mellette lévő nyíl gomb, az nyitja a téma rövid paneljét, asztalin és telefonon is. Rámutatásra semmi
  // nem nyílik. Kompakt fejlécnél (html.gf-compact, lásd a fájl végét) a menü a teljes képernyőt kitölti, és csukott témákkal nyílik.
  GF.wireMenu = function (h) {
    var tg = h.querySelector(".menu-toggle"), menu = h.querySelector("#gf-menu"), slot = menu && menu.querySelector(".mm-tools"); if (!tg || !slot) return;
    var tops = Array.prototype.slice.call(menu.querySelectorAll(".mm>li")), tools = h.querySelector(".gftools"), cur = null;
    var narrow = window.matchMedia("(max-width:600px)"), compact = function () { return root.classList.contains("gf-compact"); };
    function arrow(li) { return li.querySelector(".mx"); }
    function show(li) {
      if (cur) { arrow(cur).setAttribute("aria-expanded", "false"); cur.classList.remove("open", "r"); }
      cur = li; if (!li) return;
      arrow(li).setAttribute("aria-expanded", "true"); li.classList.add("open");
      if (!compact() && li.querySelector(".sub").getBoundingClientRect().right > root.clientWidth - 8) li.classList.add("r");      // a jobb szélső panelek jobbra igazodnak
    }
    function main(on) { tg.setAttribute("aria-expanded", String(on)); menu.classList.toggle("open", on); root.classList.toggle("gf-menu-open", on); show(null); if (on) menu.scrollTop = 0; }
    function shut() { if (tg.getAttribute("aria-expanded") === "true") main(false); else show(null); }
    function place() {
      main(false);
      // keskeny telefonon a fejlécben csak a nyelv marad, a mozgás és a téma kapcsolója a menü alján van
      if (tools) Array.prototype.slice.call(h.querySelectorAll(".themebtn")).forEach(function (b) { if (b.id !== "gfLangBtn") { if (narrow.matches) slot.appendChild(b); else tools.insertBefore(b, tools.querySelector("#gfLangBtn")); } });
    }
    if (narrow.addEventListener) narrow.addEventListener("change", place); document.addEventListener("gf-compact", place); place();
    tg.addEventListener("click", function () { main(tg.getAttribute("aria-expanded") !== "true"); });
    tops.forEach(function (li, i) {
      arrow(li).addEventListener("click", function () {
        show(cur === li ? null : li);
        if (cur && compact()) { var y = li.getBoundingClientRect().top - menu.getBoundingClientRect().top; if (y < 0) menu.scrollTop += y; }      // az előző téma bezárása ne vigye ki a képből
      });
      [li.querySelector(".mt"), arrow(li)].forEach(function (el) {
        el.addEventListener("keydown", function (e) {
          var step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (e.key === "ArrowDown") { e.preventDefault(); show(li); li.querySelector(".sub a").focus(); }
          else if (step && !compact()) { e.preventDefault(); tops[(i + step + tops.length) % tops.length].querySelector(el === arrow(li) ? ".mx" : ".mt").focus(); }
        });
      });
    });
    menu.addEventListener("click", function (e) { if (e.target.closest("a") && !(e.ctrlKey || e.metaKey || e.shiftKey)) shut(); });
    document.addEventListener("click", function (e) { if (!h.contains(e.target)) shut(); });
    // a Tab továbblép: a panel ne takarja, amire a fókusz került
    document.addEventListener("focusin", function (e) { if (!h.contains(e.target)) shut(); else if (cur && !compact() && !cur.contains(e.target)) show(null); });
    h.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (cur) { var b = arrow(cur); show(null); b.focus(); } else if (tg.getAttribute("aria-expanded") === "true") { main(false); tg.focus(); }
    });
    if (GF.page) follow(menu);
  };
  // A kijelölés követi a címet és a görgetést: a menüben a téma és a cél, a második sorban a téma feladatai. Más témához tartozó célnál (egy
  // hivatkozás vagy a cím vitt oda) a második sor is azé a témáé lesz; az oldal saját feladatai közül az a kijelölt, amelyiknek a szakasza látszik.
  function follow(menu) {
    var row = document.getElementById("tpNav"), name = document.getElementById("tpRoot"), base = GF.spot(GF.page, ""), at = base; if (!row) return;
    if (base.own !== WHERE[GF.page][1]) at = { own: "" };
    // a pontok eredeti címét az elején jegyezzük meg, mert kattintáskor a GF.carry továbbviszi bele a lap paramétereit
    function own(box) { return Array.prototype.map.call(box.querySelectorAll("a"), function (l) { return { l: l, href: GF.local(l.getAttribute("href")), kind: l.className }; }); }
    var links = own(menu), tasks = own(row);
    function here(id) { var e = document.getElementById(id); return e && e.getClientRects().length ? e : null; }
    function bar() { return row.getBoundingClientRect().bottom; }
    function spot() {
      var id = anchor(), to = id ? GF.place(id) : null, s, el, box; if (to && to.page === GF.page) id = to.id;
      s = GF.spot(GF.page, id); if (!id || s.own.split("#")[1] === id || !(el = here(id))) return s;
      box = SPOTS.filter(function (x) { var q = x[0].split(/[?#]/)[0] === GF.page && here(x[0].split("#")[1]); return q && q.contains(el); })[0];      // a cél egy menüpont szakaszán belül van
      return box ? GF.spot(GF.page, box[0].split("#")[1]) : s;
    }
    function find() {
      base = GF.spot(GF.page, "");
      var s = spot(), el = here(s.own.split("#")[1]), top = bar(); if (s.topic !== base.topic || s.side !== base.side) return s;
      if (el && el.getBoundingClientRect().top < innerHeight * .75 && el.getBoundingClientRect().bottom > top + 8) return s;
      if (window.pageYOffset < 8) return base;      // a lap tetején maga az oldal a kijelölt, nem az első szakasza
      var on = tasks.filter(function (x) { if (x.kind !== "ta" || x.href.split(/[?#]/)[0] !== GF.page) return false; var e = here(x.href.split("#")[1]), r = e && e.getBoundingClientRect(); return r && r.top < top + 48 && r.bottom > top + 48; })[0];
      return on ? GF.spot(GF.page, on.href.split("#")[1]) : base;
    }
    function set(list, s) {
      list.forEach(function (x) {
        var v = x.kind === "mt" ? (x.href === s.top ? "true" : "") : x.kind === "ar on" ? (x.href === s.own ? "page" : "true") : x.kind === "ar" ? "" : x.href === s.own ? (s.own === GF.page ? "page" : "true") : "";
        if (v) x.l.setAttribute("aria-current", v); else x.l.removeAttribute("aria-current");
      });
    }
    function update() {
      var s = find(); if (s.own === at.own && s.topic === at.topic) return;
      if (s.topic !== at.topic || s.side !== at.side) {
        row.innerHTML = ROWS[s.topic][s.side]; row.setAttribute("data-topic", s.topic); row.setAttribute("data-side", s.side); tasks = own(row);
        var t = links.filter(function (x) { return x.kind === "mt" && x.href === s.top; })[0], sp = name.firstElementChild;
        ["data-en", "data-hu"].forEach(function (k) { if (t.l.hasAttribute(k)) sp.setAttribute(k, t.l.getAttribute(k)); else sp.removeAttribute(k); }); sp.textContent = t.l.textContent;
        GF.texts(row, GF.lang());
      }
      at = s; set(links, s); set(tasks, s); GF.rowSeen(row);
    }
    var tick = 0, later = function () { if (!tick) tick = requestAnimationFrame(function () { tick = 0; update(); }); };
    update(); window.addEventListener("scroll", later, { passive: true }); window.addEventListener("hashchange", later); document.addEventListener("gf-jump", later);
    if (window.ResizeObserver) new ResizeObserver(later).observe(document.body);      // a szakaszok betöltés közben nőnek
  }
  // Keskeny képernyőn a második sor oldalra húzható: a kijelölt feladat mindig látszódjon.
  GF.rowSeen = function (row) {
    var on = row.querySelector(".ta[aria-current]") || row.querySelector("[aria-current]"); if (!on || row.scrollWidth <= row.clientWidth) return;
    var a = on.getBoundingClientRect(), b = row.getBoundingClientRect(); row.scrollLeft += a.left - b.left - (b.width - a.width) / 2;
  };
  // ---------------------------------------------------------------- az országok listája az Országok oldalon
  // Mi látszik egy országról az elmúlt 48 órában (countries.json: fogyasztás, termelés; europe.json: ár). s: "ok" | "part" | "none"; miss: ami hiányzik.
  GF.COUNTRIES = COUNTRIES;
  GF.countryStates = function (C, E, now) {
    var recent = function (ts, a) { if (!ts || !a) return false; for (var i = Math.min(ts.length, a.length) - 1; i >= 0; i--) { var t = Date.parse(ts[i]); if (t <= now && t > now - 48 * 36e5 && typeof a[i] === "number" && isFinite(a[i])) return true; } return false; };
    var of = function (zones, z) { return Object.keys(zones || {}).filter(function (k) { return k === z || k.indexOf(z + "_") === 0; }).map(function (k) { return zones[k]; }); };
    var out = {};
    COUNTRIES.forEach(function (c) {
      var z = c[0], cs = of(C && C.zones, z), es = of(E && E.zones, z), miss = [];
      if (!es.some(function (a) { return recent(E.ts, a); })) miss.push("price");
      if (z === "HU") { out[z] = { s: "ok", miss: [] }; return; }                 // a magyar adatok külön fájlban vannak, állapotukat a Magyarország oldal írja ki
      if (!cs.some(function (v) { return recent(C.hourly_ts, v.load && v.load.actual); })) miss.push("load");
      if (!cs.some(function (v) { return Object.keys(v.generation || {}).some(function (k) { return recent(C.hourly_ts, v.generation[k]); }); })) miss.push("gen");
      out[z] = { s: !c[3] || miss.length === 3 ? "none" : miss.length ? "part" : "ok", miss: miss };
    });
    return out;
  };
  // Minden ország egy helyen, a hiányzó adatok megnevezésével. A nevek azonnal látszanak, az adatok állapota a letöltés után.
  GF.countryList = function (box) {
    var demo = /[?&]demo\b/.test(location.search), st = null, failed = false, MISS = { price: ["ár", "price"], load: ["fogyasztás", "consumption"], gen: ["termelés", "generation"] };
    function draw() {
      var en = GF.lang() === "en" ? 1 : 0, now = (/[?&]orszag=(\w+)/.exec(location.search) || [])[1];
      box.querySelector("ul").innerHTML = COUNTRIES.slice().sort(function (a, b) { return a[1 + en].localeCompare(b[1 + en], en ? "en" : "hu"); }).map(function (c) {
        var s = st && st[c[0]], none = s ? s.s === "none" : !c[3], miss = s && s.s === "part" ? s.miss.map(function (k) { return MISS[k][en]; }).join(", ") : "";
        var note = none ? (en ? "no data" : "nincs adat") : miss ? (en ? "no " : "nincs ") + miss : "", body = "<span>" + GF.esc(c[1 + en]) + "</span>" + (note ? " <small>" + GF.esc(note) + "</small>" : "");
        return '<li class="' + (none ? "none" : miss ? "part" : "") + '">' + (c[3] ? '<a href="' + GF.carry(c[0] === "HU" ? "magyarorszag.html" : "orszagok.html?orszag=" + c[0], location.search) + '"' + (now === c[0] ? ' aria-current="page"' : "") + ">" + body + "</a>" : "<div>" + body + "</div>") + "</li>";
      }).join("");
      box.querySelector(".cm-note").textContent = failed ? (en ? "The state of the data is not available at the moment." : "Az adatok állapota most nem érhető el.") : (en ? "Missing data is based on the past 48 hours." : "A hiányzó adatok az elmúlt 48 óra alapján.");
      box.querySelector(".cm-all").textContent = en ? "All countries" : "Minden ország";
    }
    box.innerHTML = '<button type="button" class="cm-all" aria-expanded="false"></button><ul class="cm-list"></ul><p class="cm-note"></p>';
    box.querySelector(".cm-all").addEventListener("click", function (e) { e.target.setAttribute("aria-expanded", String(box.classList.toggle("all"))); });
    box.addEventListener("click", function (e) { if (e.target.closest("a")) setTimeout(function () { box.classList.remove("all"); box.querySelector(".cm-all").setAttribute("aria-expanded", "false"); draw(); }, 0); });      // helyben vált országot: a kijelölés kövesse
    document.addEventListener("gf-language", draw); window.addEventListener("popstate", draw); draw();
    var get = function (f) { return GF.getJson((demo ? "demo-" : "") + f); };
    Promise.all([get("countries.json"), get("europe.json")]).then(function (r) { st = GF.countryStates(r[0], r[1], demo ? Date.parse(r[0].generated_utc) : Date.now()); draw(); }, function () { failed = true; draw(); });
  };
  function shell() {
    var body = document.body, main = document.querySelector("main"); if (!main || body.querySelector("header.site")) return;
    var root = body.getAttribute("data-root") || "", sec = body.getAttribute("data-section") || "", page = body.getAttribute("data-page") || "";
    var h = document.createElement("header"); h.className = "site";
    // a főmenüben az a főoldal a jelölt, amelyen a modul tartalma él: ugyanaz, ahová a modul átirányítása visz
    var skip = document.querySelector("script[data-spa-skip]"), to = skip && /replace\("([\w-]+\.html)"/.exec(skip.textContent);
    var home = to ? to[1] : sec === "elemzesek" ? "magyar-elemzesek.html" : "";
    var items = GF.menuHTML(home, root);
    h.innerHTML = '<div class="gfbar"><a class="brand" href="' + root + 'index.html" aria-label="EuroPhase European Energy Intelligence – kezdőlap">' +
      '<svg class="logo" viewBox="-5.2 6.3 245.5 245.5" width="30" height="30" aria-hidden="true" focusable="false"><rect x="-5.2" y="6.3" width="245.5" height="245.5" rx="54.0" fill="#01122a"/><path fill="#03fafc" d="M206.1 89.8C201.5 89.1 197.2 85.8 187.5 75.6C178.3 65.8 174 61.9 166.6 56.7C161.4 53 153 48.4 148.2 46.7C147.5 46.4 146.3 46 145.5 45.7C143.8 45.1 141.3 44.3 139.1 43.8C138.2 43.6 137.2 43.3 136.9 43.2C136.6 43.1 135.5 42.9 134.5 42.7C133.5 42.5 132 42.3 131.1 42.1C125.4 41.1 117 40.7 111.1 41.4C109 41.6 106.9 41.8 106.3 41.8C105.8 41.8 104.6 42 103.7 42.2C102.8 42.4 101.3 42.7 100.4 42.8C99.5 42.9 98.2 43.2 97.5 43.4C96.7 43.6 95.9 43.8 95.7 43.8C95.4 43.8 94.7 44 94 44.2C93.4 44.4 92.5 44.7 91.9 44.8C91.3 44.9 90.6 45.1 90.2 45.3C89.8 45.4 88.4 45.9 87.1 46.3C70.8 51.4 53.7 61.9 37.2 76.7C31.1 82.2 30.7 82.2 34.1 76.8C46.1 57.6 64.8 42.4 85.7 34.8C90.5 33 91.4 32.7 93.4 32.2C95.9 31.6 97.4 31.2 99.3 30.7C100.3 30.4 101.5 30.2 101.9 30.2C102.4 30.2 103.4 30 104.2 29.8C105 29.6 106.9 29.3 108.4 29.2C109.9 29.1 112.3 28.9 113.8 28.7C117.2 28.3 120.1 28.3 123.9 28.7C125.5 28.9 128.1 29.1 129.6 29.2C131.1 29.3 133 29.6 133.9 29.8C134.8 30 135.8 30.2 136.3 30.2C136.7 30.2 137.9 30.4 138.9 30.7C141.2 31.3 143 31.8 144.5 32.1C145.2 32.3 147.1 32.9 148.8 33.5C151.7 34.5 152.7 34.9 156.2 36.3C161.8 38.5 170.5 43.5 176.4 47.9C180.7 51.1 183.6 53.5 187.7 57.7C196 65.9 201.8 74.1 207.2 84.9C208.3 87.1 209 88.8 209.1 89.2L209.1 89.9L208.1 89.9C207.6 89.9 206.7 89.9 206.1 89.8Z"/><path fill="#9be5fa" d="M159.1 138.8C150.1 137.7 141.3 133.8 133.1 127.2C129.3 124.2 126.7 121.6 116.6 110.7C105.7 99.1 96.6 92.9 85 89.5C79.9 88 71.7 88 65.7 89.4C64.8 89.6 63.8 89.8 63.4 89.9C50 92.5 30 107.5 19.6 122.8C17.7 125.5 17 125.5 17.3 122.5C18.4 111.8 19.6 107.7 23.3 102.6C30.5 92.4 45.4 81.9 58.5 77.7C62.2 76.5 63.4 76.2 65 76C65.8 75.9 67 75.6 67.6 75.4C69.3 74.9 81.8 74.9 84 75.5C84.8 75.7 86 75.9 86.7 76C89.6 76.5 95.6 78.6 99.6 80.6C109 85.2 117.3 92.1 127.8 104C149.3 128.2 166.7 132 188.7 117.3C194 113.8 198.8 109.6 206.1 102.3C212.3 96.1 212.3 96.1 212.9 98.2C213 98.5 213.2 99.4 213.5 100.3C214 102 214.7 104.6 215.4 107.5C216 110.1 216.1 109.9 210.7 115.3C198.4 127.6 185.8 135.5 175.1 137.7C174.3 137.9 172.9 138.2 171.9 138.4C169.9 138.9 161.9 139.1 159.1 138.8Z"/><path fill="#07caaf" d="M112.7 229.7C112.3 229.6 110.8 229.5 109.4 229.3C108 229.1 106.4 229 105.7 228.9C105 228.8 103 228.5 101.1 228.1C99.2 227.7 97.1 227.2 96.4 227.1C94 226.7 87.3 224.4 82.9 222.7C63.4 214.9 45.4 199.6 34.1 181.3C28.9 173 28.8 172.4 31.3 172.7C37.6 173.4 43.3 177.1 54.9 187.8C68.9 200.8 76.4 206 88.6 211.2C91.7 212.5 99.5 215 100.5 215C100.7 215 101.4 215.1 102 215.3C109.1 217.3 124.2 217.9 131.3 216.6C131.8 216.5 133.3 216.3 134.5 216.1C135.7 215.9 137 215.7 137.4 215.6C137.8 215.5 138.9 215.2 139.8 215C143.4 214.2 144.8 213.9 149.3 212.4C151.2 211.7 152.7 211.2 154.2 210.6C154.7 210.4 156 209.9 157.2 209.4C158.3 209 159.4 208.5 159.6 208.4C159.7 208.3 161.9 207.3 164.3 206.1C173.7 201.5 183.3 195.4 194.7 186.6C200.6 182.1 201.3 182 198.6 186C192.5 194.8 184.5 203.3 176.4 209.5C174.6 210.9 167.2 216 167 216C166.9 216 165.8 216.6 164.6 217.3C157.1 221.6 145.2 226.3 140 227.1C139.5 227.2 138.8 227.4 138.4 227.5C138 227.6 136.9 227.9 136.1 228C135.2 228.1 133.6 228.4 132.6 228.6C128.5 229.4 116.7 230.1 112.7 229.7ZM154.4 189.9C154 189.8 153 189.7 152.2 189.5C151.4 189.3 149.9 189.1 149 188.9C144.6 188.1 141.3 187.1 135.4 184.5C132.1 183 124.8 178.5 121.6 176C121 175.5 119.9 174.6 119.1 174C116.8 172.3 114.5 170.1 107.5 163.4C94.9 151.3 91.2 148.3 83.1 143.9C74 138.9 61.4 137.5 53.3 140.6C52.8 140.8 51.5 141.3 50.6 141.6C49.7 142 48.5 142.4 48.1 142.7C47.7 142.9 46.7 143.5 45.9 143.9C40.6 146.7 35.7 150.7 29.1 157.4C26.5 160.1 24.8 161.6 24.6 161.6C24 161.5 23 158.9 21.5 153.7C21.2 152.7 20.8 151.1 20.5 150.2C19.8 147.8 19.8 147.8 23 144.5C32.4 135 45 127.3 53.5 125.9C53.9 125.8 55 125.6 55.9 125.4C58.4 124.8 63.8 124.6 67.5 124.8C71.1 125 71.2 125.1 74.5 125.8C80.7 127.3 84.3 128.6 89.5 131.5C97.2 135.7 103.3 140.4 113.5 150.4C124.1 160.8 129.3 165 136.1 169C152.5 178.6 167.6 178.3 183.8 168.1C186 166.7 187.6 165.5 190.9 163C198.6 157.1 209.3 145.4 215.5 136.1C217.3 133.4 218.1 133.3 217.9 135.9C217.7 138.1 216.8 144.5 216.5 145.6C216.4 146.2 216.1 147.4 216 148.1C215.9 148.9 215.5 150.5 215.1 151.5C214.7 152.6 214.2 153.9 214.1 154.3C210.5 164.3 197.1 177.2 183.4 183.9C176.9 187.1 171.5 188.8 164 189.8C162.8 190 156 190 154.4 189.9Z"/></svg>' +
      '<span class="bt"><span class="bn">Euro<i>Phase</i></span><span class="bs">' + GF.TAGLINE + "</span></span></a>" +
      '<button type="button" class="menu-toggle" aria-expanded="false" aria-controls="gf-menu"><span data-en="Menu">Menü</span><span data-en="Close">Bezárás</span></button>' +
      '<nav class="mainnav" id="gf-menu" aria-label="Főmenü">' + items + "</nav><span class=\"gftools\">" + FIND + "</span></div>";
    body.insertBefore(h, main);
    if (GF.lang() === "en" && document.querySelector('script[src$="gfi18n.js"]')) GF.texts(h, "en");
    themeButton(h.querySelector(".gftools"));
    // Nyelvváltó csak ott, ahol a szótár is betöltődik (közvetlenül megnyitott elemző oldalak, adatok.html); a gfi18n.js köti be.
    if (document.querySelector('script[src$="gfi18n.js"]')) {
      var lb = document.createElement("button"); lb.type = "button"; lb.className = "themebtn"; lb.id = "gfLangBtn"; lb.textContent = "EN";
      h.querySelector(".gftools").appendChild(lb);
    }
    GF.wireMenu(h);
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
      f.innerHTML = '<div class="gfin"><p><b>EuroPhase</b> – <span data-en="independent, unofficial, non-commercial analyses of the European electricity system.">független, nem hivatalos, nem kereskedelmi elemzések az európai villamosenergia-rendszerről.</span> <i>' + GF.SLOGAN + "</i></p>" +
        '<nav class="ft-nav" aria-label="Az adatokról és az oldalról">' + FOOT.replace(/ href="/g, ' href="' + root) + "</nav>" +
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
      return fetch(GF.at(url), { cache: opt && opt.static ? "default" : "no-cache", signal: opt?.signal })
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
    var extra = url === "countries.json" ? fetchText("potlas.json").then(function (t) { return JSON.parse(t); }).catch(function () { return null; }) : null;
    return Promise.all([fetchText(url, opt).then(function (t) { return JSON.parse(t); }), extra])
      .then(function (a) { return a[1] ? GF.fillIn(a[0], a[1]) : a[0]; })
      .then(function (j) { done(); return GF.closedGasDays(GF.sanitizePrices(j)); }, function (e) { done(); throw e; });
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
  // ENTSOG napi áramlás: a gáznap reggel 6-tól (közép-európai idő) a következő reggel 6-ig tart. Ami a lekéréskor még nem zárult le,
  // az csak részadat, napi értékként félrevezető, ezért a megjelenítésből kimarad (a fájl nem módosul). D gáznap legkésőbb
  // D+1 05:00 UTC-kor zárul; egy óra ráhagyással D+1 06:00 UTC-tól számít lezártnak.
  GF.closedGasDays = function (j) {
    try {
      var f = j && j.flows;
      if (!f || !Array.isArray(f.days) || !Array.isArray(f.points)) return j;
      var got = Date.parse(f.retrieved_utc), n = f.days.length;
      if (!isFinite(got)) return j;
      while (n > 0 && Date.parse(f.days[n - 1] + "T00:00:00Z") + 30 * 3600e3 > got) n--;
      if (n === f.days.length) return j;
      f.open_days = f.days.slice(n);
      f.days = f.days.slice(0, n);
      f.points.forEach(function (p) { if (p && Array.isArray(p.gwh)) p.gwh = p.gwh.slice(0, n); });
    } catch (e) { /* hibás fájlnál az eredeti marad */ }
    return j;
  };
  // Hamis nulla: a forrás néha napokig pontosan 0 MW szelet vagy nappali naptermelést közöl (2026-12-28-tól Németország). Az ilyen óra összes termelése és CO₂-intenzitása
  // ismeretlen. o: a countries.json egy zónája (vagy az engineer.json), ts: az órái, z: a zóna jele; a válasz az érintett órák sorszáma: {17: 1, …}. Egy nullasor hamis, ha
  // - a zóna átlagos termelése abból a forrásból legalább 1000 MW (Eurostat, 2025. október – 2026. szeptember: GF.BIG); a napnál a 9–13 óra (UTC) közé eső sor 7–16 órás része;
  // - vagy legalább 100 MW-ról esett pontosan 0-ra (szél), vagy az óráinak felére legalább 1000 MW volt az előrejelzés. A kezdőlap részletesebb szabálya: gfeuropa.js (calm, doubt).
  GF.BIG = { wind: "BE DE_LU ES FI FR GR IE NL NO PL PT SE", solar: "AT BE DE_LU ES FR NL PL PT" };
  GF.falseZeros = function (o, ts, z) {
    var out = {}, g = o && o.generation; if (!g || !ts) return out;
    ["wind", "solar"].forEach(function (s) {
      var a = g[s], p = (o.solar_wind_forecast || {})[s], big = GF.BIG[s].split(" ").indexOf(z) >= 0, hour = function (k) { return new Date(ts[k]).getUTCHours(); }; if (!a) return;
      for (var i = 0; i < a.length; i++) {
        if (a[i] !== 0) continue;
        var j = i, plan = 0, noon = false; while (j < a.length && a[j] === 0) { if (p && p[j] >= 1000) plan++; noon = noon || hour(j) >= 9 && hour(j) <= 13; j++; }
        var all = s === "wind" ? big || i > 0 && a[i - 1] >= 100 || plan * 2 >= j - i : false;
        for (var k = i; k < j; k++) if (all || p && p[k] >= 1000 || s === "solar" && big && noon && hour(k) >= 7 && hour(k) <= 16) out[k] = 1;
        i = j;
      }
    });
    return out;
  };
  // Pótló termelés (potlas.json, a gyűjtő potlas.py programja): Németország és Dánia termelése más nyilvános forrásból, ha az ENTSO-E-ről hiányzik. C: a countries.json.
  // Egy óra vagy teljesen az ENTSO-E-é, vagy teljesen a pótló forrásé, a kettő sosem keveredik. Pótlás kell, ha az ENTSO-E órája hiányos, ha a szél vagy a nap pontosan
  // 0 MW, miközben a másik forrás legalább 100 MW-ot közöl, vagy ha az összeg a másik forrás 85 %-át sem éri el (ép órákban 97–99 %, a hibásakban legfeljebb 45 %).
  // Ha az ENTSO-E megjavul, magától visszaáll rá. Az eredmény a C.zones-ba kerül, a pótolt zónák, órák és források a C.filled-be.
  GF.fillIn = function (C, P) {
    if (!C || !C.zones || !Array.isArray(C.hourly_ts) || !P || !P.zones || !Array.isArray(P.hourly_ts) || !!C.demo !== !!P.demo) return C;
    var at = {}, num = function (v) { return typeof v === "number" && isFinite(v); }; P.hourly_ts.forEach(function (t, j) { at[t] = j; });
    var total = function (g, F, i) { var s = 0; for (var k = 0; k < F.length; k++) { var v = g[F[k]][i]; if (!num(v)) return null; s += v; } return F.length ? s : null; };
    Object.keys(P.zones).forEach(function (z) {
      var s = P.zones[z], b = s && s.generation || {}, o = C.zones[z] || {}, a = o.generation || {}, list = function (g) { return Object.keys(g).filter(function (f) { return Array.isArray(g[f]); }); }, B = list(b), A = list(a);
      if (!B.length) return;
      var hours = {}, cut = {}, n = 0, broken = false, J = C.hourly_ts.map(function (t) { return t in at ? at[t] : -1; });
      J.forEach(function (j, i) {
        var y = j < 0 ? null : total(b, B, j), x = total(a, A, i);
        if (y == null) { if (broken) cut[i] = 1; return; }                     // a pótolt szakasz után érkező, még össze nem vethető ENTSO-E-óra sem hihető
        broken = x == null || x < 0.85 * y || ["wind", "solar"].some(function (f) { return a[f] && b[f] && a[f][i] === 0 && b[f][j] >= 100; });
        if (broken) { hours[i] = 1; n++; }
      });
      if (!n) return;
      var same = A.length === B.length && A.every(function (f) { return B.indexOf(f) >= 0; }), g = {};
      B.forEach(function (f) { g[f] = J.map(function (j, i) { if (hours[i] || !same) { if (!same && j >= 0 && num(b[f][j])) hours[i] = 1; return j < 0 || !num(b[f][j]) ? null : b[f][j]; } return cut[i] || !num(a[f][i]) ? null : a[f][i]; }); });
      C.zones[z] = Object.assign({}, o, { generation: g });
      (C.filled = C.filled || {})[z] = { source: s.source, url: s.url, covers: s.covers, covers_en: s.covers_en, held: s.held && s.held.bio || null, heldAt: s.held && s.held.bio ? C.hourly_ts.findIndex(function (t) { return t >= s.held.bio; }) : -1, hours: hours };
    });
    return C;
  };
  // A pótlás forrásmegjelölése. f: C.filled; zones: csak ezekről (null: mind); i, k: csak az i–k. órákra; html: hivatkozással; short: csak a források nevével (a kezdőlapon, ahol a teljes magyarázat egyszer, a mutatók táblázatában áll). Ha ott nincs pótolt óra, üres szöveg.
  GF.filledNote = function (f, zones, en, i, k, html, short) {
    if (!f) return "";
    var seen = {}, out = [], held = null, tz = { month: "long", day: "numeric", timeZone: "Europe/Budapest" };
    Object.keys(f).forEach(function (z) {
      var x = f[z]; if (zones && zones.indexOf(z) < 0 || !Object.keys(x.hours).some(function (h) { return (i == null || h >= i) && (k == null || h <= k); })) return;
      if (x.held && x.heldAt >= 0 && (k == null || k >= x.heldAt)) held = x.held;
      var who = en ? x.covers_en : x.covers; if (seen[who]) return; seen[who] = 1;
      out.push(who + " – " + (html && /^https:\/\/[\w.\/-]+$/.test(x.url) ? '<a href="' + x.url + '" rel="noopener">' + GF.esc(x.source) + "</a>" : x.source));
    });
    if (!out.length) return "";
    if (short) return (en ? "From substitute sources: " : "Pótló forrásból: ") + out.join("; ") + "." + (held ? (en ? " German biomass is an estimate." : " A német biomassza becslés.") : "");
    return (en ? "Generation missing from ENTSO-E comes from another public source: " : "Az ENTSO-E-ről hiányzó termelést más nyilvános forrás pótolja: ") + out.join("; ") + "." +
      (held ? (en ? " German biomass since " + new Date(held).toLocaleDateString("en-GB", tz) + " is an estimate: the source repeats the last known value." : " A német biomassza " + new Date(held).toLocaleDateString("hu-HU", tz) + " óta becslés: a forrás az utolsó ismert értéket ismétli.") : "");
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

  // ---------------------------------------------------------------- kereső (E86): a fejléc gombja, a „/” és a Ctrl+K nyitja; a fájljai csak az első megnyitáskor töltődnek be
  var FIND = '<button type="button" class="findbtn" id="gfFindBtn" aria-haspopup="dialog" aria-label="Keresés az oldalon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L22 22"/></svg></button>';
  GF.find = function (from) { return Promise.all(["gfkereso.css", "gfkeresolista.js", "gfkereso.js"].map(asset)).then(function () { window.GFSearch.show(from); }, function () { location.href = (document.body.getAttribute("data-root") || "") + "kerdesek.html"; }); };
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("#gfFindBtn,[data-gf-find]"); if (b) { e.preventDefault(); GF.find(b); } });
  document.addEventListener("keydown", function (e) {
    var b = document.getElementById("gfFindBtn"), el = e.target; if (!b || e.altKey || e.defaultPrevented) return;
    var typing = el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable), k = String(e.key).toLowerCase();
    if ((k === "/" && !typing && !e.ctrlKey && !e.metaKey) || (k === "k" && (e.ctrlKey || e.metaKey) && !e.shiftKey)) { e.preventDefault(); GF.find(b); }
  });

  // ---------------------------------------------------------------- „Videó mentése" gomb
  // btn: a komponens saját gombja, files: a videókészítő fájljai vagy egy függvény, amely megadja (csak az első gombnyomáskor töltődnek be), source(): a mentendő jelenet (gfvideo.js, open)
  var fetched = {};
  function asset(f) {
    return (fetched[f] = fetched[f] || new Promise(function (res, rej) {
      var css = /\.css$/.test(f), el = document.createElement(css ? "link" : "script"), url = GF.at("assets/" + f);
      if (css) { el.rel = "stylesheet"; el.href = url; } else { el.src = url; el.async = false; }
      el.onload = res; el.onerror = function () { delete fetched[f]; el.remove(); rej(new Error(f)); }; document.head.appendChild(el);
    }));
  }
  GF.clip = function (btn, files, source) {
    var say = function (hu, en) { btn.textContent = window.GFI18n && window.GFI18n.language === "en" ? en : hu; }, name = function () { say("Videó mentése", "Save video"); };
    btn.type = "button"; btn.hidden = !(window.VideoEncoder || window.MediaRecorder); btn.setAttribute("data-gf-nocap", ""); name();
    btn.addEventListener("click", function () {
      btn.disabled = true; say("Betöltés…", "Loading…");
      Promise.all(["gfvideo.css", "gfvideo.js"].concat(typeof files === "function" ? files() : files).map(asset)).then(function () { btn.disabled = false; var s = source(); if (!s) return say("Most nincs elég adat a videóhoz", "Not enough data for a video now"); name(); window.GFVideo.open(s, btn); },
        function () { btn.disabled = false; say("Most nem tölthető be, próbáld újra", "Could not be loaded, try again"); });
    });
    return btn;
  };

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
    final: ["végleges", "Az ENTSO-E közlése, 90 napnál régebbi: az EuroPhase konvenciója szerint végleges (az ENTSO-E nem jelöli a véglegességet)."],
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
    if (!host.hasAttribute("data-gf-title")) host.setAttribute("data-gf-title", (window.GFI18n?.source ? GFI18n.source(host, "aria-label") : host.getAttribute("aria-label")) || "");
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
      var wrap = document.createElement("div"); wrap.className = "tscroll"; wrap.tabIndex = 0; tv.appendChild(wrap);   // billentyűzettel is görgethető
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
/* A fejléc két alakja (E55): teljes sor a hét témával, vagy kompakt fejléc menügombbal (html.gf-compact). A lap a rendszer betűjét használja,
   aminek a szélessége gépenként és nyelvenként más, ezért a kód méri, elfér-e egy sorban: előbb a téma és a mozgás gombja vált ikonra
   (data-nav-fit="1"), aztán a név alatti sor marad el ("2"), aztán a sor a képernyő széléig nyúlik ("3"), és ha a hét téma így sem fér el olvasható
   betűvel, a fejléc kompakt lesz. 1100 képpontig mindig az. */
(function () {
  "use strict";
  if (typeof document.querySelector !== "function" || typeof window.addEventListener !== "function" || typeof requestAnimationFrame !== "function") return; // nem böngésző (egységteszt): nincs fejléc
  var raf = 0, root = document.documentElement;
  function over(h) {
    var tops = {}, n = 0, bar = h.querySelector(".gfbar");
    h.querySelectorAll(".mm>li,.mainnav>.ma").forEach(function (a) { var r = a.getBoundingClientRect(), t = Math.round((r.top + r.bottom) / 2 / 8); if (!tops[t]) { tops[t] = 1; n++; } });
    return n > 1 || bar.scrollWidth > bar.clientWidth + 1;
  }
  function fit() {
    raf = 0;
    var h = document.querySelector("header.site"), was = root.classList.contains("gf-compact"), small = window.innerWidth <= 1100; if (!h || !h.querySelector(".mm")) return;
    h.removeAttribute("data-nav-fit"); root.classList.toggle("gf-compact", small);
    if (!small && over(h)) {
      var k = 1; do h.setAttribute("data-nav-fit", k); while (over(h) && ++k < 4);
      if (k > 3) { h.removeAttribute("data-nav-fit"); root.classList.add("gf-compact"); }
    }
    if (was !== root.classList.contains("gf-compact")) document.dispatchEvent(new Event("gf-compact"));
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(fit); }
  window.GFNavFit = fit;   // az index.html a fejléc után azonnal hívja: a menü már az első megjelenéskor a végleges szélességű (E00)
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  document.addEventListener("gf-language", schedule);
  document.addEventListener("gf-theme", schedule); // a témagomb felirata más szélességű
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", schedule); else schedule();
})();
