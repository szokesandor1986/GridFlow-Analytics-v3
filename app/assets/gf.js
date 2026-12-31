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
  // Főmenü (scripts/fomenu.py) és a régi horgonyok helye: az építő írja ide. MENU: a menü kijelölés nélkül; WHERE: oldal -> [a téma első oldala, az oldal menüpontja]. A modulokon morzsasor (nav.crumb) és modulváltó (select) van,
  // a Rendszerkép nézeteit a nav.views választó adja.
  // [oldalak] – ezt a blokkot a scripts/build_pages.py írja, kézzel ne szerkeszd
  var MENU = "<ul><li><a class=\"mt\" href=\"index.html\" aria-expanded=\"false\" aria-controls=\"gf-sub-rendszerkep\" data-en=\"System overview\">Rendszerkép</a><div class=\"sub\" id=\"gf-sub-rendszerkep\"><div class=\"mg\"><div class=\"mc\"><p class=\"mh\" data-en=\"Europe\">Európa</p><ul><li><a class=\"mi first\" href=\"index.html\" data-en=\"Europe now\">Európa most</a></li><li><a class=\"mi\" href=\"egynap.html\" data-en=\"A day in Europe\">Európa egy napja</a></li><li><a class=\"mi\" href=\"index.html#kulonos\" data-en=\"What stands out today?\">Mi a különös ma?</a></li></ul></div><div class=\"mc\"><p class=\"mh\" data-en=\"Hungary\">Magyarország</p><ul><li><a class=\"mi\" href=\"magyarorszag.html\" data-en=\"Hungary now\">Magyarország most</a></li><li><a class=\"mi\" href=\"magyar-idojaras.html\" data-en=\"Weather\">Időjárás</a></li><li><a class=\"mi\" href=\"magyar-aszaly.html\" data-en=\"Drought and soil moisture\">Aszály és talajnedvesség</a></li><li><a class=\"mi\" href=\"magyarorszag.html#nowWatch\" data-en=\"Watch: unusual events\">Figyelő: rendkívüli jelenségek</a></li></ul></div><div class=\"mc wide\"><p class=\"mh\" data-en=\"By country\">Országonként</p><ul><li><a class=\"mi\" href=\"orszagok.html\"><span data-en=\"Countries\">Országok</span><small data-en=\"country, bidding zone\">ország, ajánlattételi zóna</small></a></li></ul><div class=\"cm\" id=\"gfCountries\" data-i18n-ignore data-gf-nocap></div></div><div class=\"mc rel\"><p class=\"mh\" data-en=\"Related\">Kapcsolódó</p><ul><li><a class=\"mr\" href=\"orszagok.html#orszagtabla\"><span data-en=\"Comparing countries\">Országok összehasonlítása</span><small data-en=\"bidding zone\">ajánlattételi zóna</small></a></li></ul></div></div></div></li><li><a class=\"mt\" href=\"eromuvek.html\" aria-expanded=\"false\" aria-controls=\"gf-sub-eromuvek\" data-en=\"Power plants\">Erőművek</a><div class=\"sub\" id=\"gf-sub-eromuvek\"><div class=\"mg\"><div class=\"mc\"><p class=\"mh\" data-en=\"Europe\">Európa</p><ul><li><a class=\"mi first\" href=\"eromuvek.html\"><span data-en=\"European power plants\">Európai erőművek</span><small data-en=\"by site, from 100 MW\">telephely, 100 MW-tól</small></a></li></ul></div><div class=\"mc\"><p class=\"mh\" data-en=\"Drawings of every plant\">Rajzok minden erőműhöz</p><ul><li><a class=\"mi\" href=\"eromuvek.html?nezet=semarajz#villamos\" data-en=\"Schematic\">Sémarajz</a></li><li><a class=\"mi\" href=\"eromuvek.html?nezet=vezetett#villamos\" data-en=\"Guided schematic\">Végigvezetett sémarajz</a></li><li><a class=\"mi\" href=\"eromuvek.html?nezet=3d#villamos\" data-en=\"3D view\">3D nézet</a></li><li><a class=\"mi\" href=\"eromuvek.html?nezet=villamos#villamos\" data-en=\"Electrical diagram\">Villamos rajz</a></li></ul></div><div class=\"mc\"><p class=\"mh\" data-en=\"Hungary\">Magyarország</p><ul><li><a class=\"mi\" href=\"magyar-eromuvek.html\" data-en=\"Hungarian power plants\">Magyar erőművek</a></li><li><a class=\"mi\" href=\"magyar-eromuvek.html#plant-production\" data-en=\"Generation and utilisation\">Termelés és kihasználtság</a></li><li><a class=\"mi\" href=\"magyar-halozat.html#kiesesek\" data-en=\"Power plant outages\">Erőművi kiesések</a></li></ul></div><div class=\"mc rel\"><p class=\"mh\" data-en=\"Related\">Kapcsolódó</p><ul><li><a class=\"mr\" href=\"eromuvek.html#katalogus\" data-en=\"Power plant technologies\">Erőművi technológiák</a></li><li><a class=\"mr\" href=\"eromuvek.html#polc-tar\" data-en=\"Storage technologies\">Tárolási technológiák</a></li></ul></div></div></div></li><li><a class=\"mt\" href=\"piac.html\" aria-expanded=\"false\" aria-controls=\"gf-sub-piac\" data-en=\"Market and grid\">Piac és hálózat</a><div class=\"sub\" id=\"gf-sub-piac\"><div class=\"mg\"><div class=\"mc\"><p class=\"mh\" data-en=\"Europe\">Európa</p><ul><li><a class=\"mi first\" href=\"piac.html\"><span data-en=\"European prices\">Európai árak</span><small data-en=\"bidding zone\">ajánlattételi zóna</small></a></li><li><a class=\"mi\" href=\"piac.html#europa\"><span data-en=\"European flows and zones\">Európai áramlások és zónák</span><small data-en=\"country border, zone\">országhatár, zóna</small></a></li></ul></div><div class=\"mc\"><p class=\"mh\" data-en=\"Hungary\">Magyarország</p><ul><li><a class=\"mi\" href=\"magyar-piac.html\"><span data-en=\"Hungarian prices\">Magyar árak</span><small data-en=\"Hungarian bidding zone\">magyar ajánlattételi zóna</small></a></li><li><a class=\"mi\" href=\"magyar-halozat.html\"><span data-en=\"Hungarian grid and borders\">Magyar hálózat és határok</span><small data-en=\"Hungarian borders\">magyar határok</small></a></li><li><a class=\"mi\" href=\"magyar-piac.html#nowPriceClock\"><span data-en=\"When is it cheap?\">Mikor olcsó?</span><small data-en=\"Hungarian bidding zone\">magyar ajánlattételi zóna</small></a></li></ul></div><div class=\"mc rel\"><p class=\"mh\" data-en=\"Related\">Kapcsolódó</p><ul><li><a class=\"mr\" href=\"elemzesek.html#kerdes-tarozo\"><span data-en=\"Energy storage\">Energiatárolás</span><small data-en=\"country, pumped storage\">ország, szivattyús tározók</small></a></li><li><a class=\"mr\" href=\"orszagok.html#orszagtabla\"><span data-en=\"Comparing countries\">Országok összehasonlítása</span><small data-en=\"bidding zone\">ajánlattételi zóna</small></a></li></ul></div></div></div></li><li><a class=\"mt\" href=\"stabilitas.html\" aria-expanded=\"false\" aria-controls=\"gf-sub-stabilitas\" data-en=\"System stability\">Rendszerstabilitás</a><div class=\"sub\" id=\"gf-sub-stabilitas\"><div class=\"mg\"><div class=\"mc\"><p class=\"mh\" data-en=\"Now\">Most</p><ul><li><a class=\"mi first\" href=\"stabilitas.html\"><span data-en=\"Rotational energy and RoCoF\">Forgási energia és RoCoF</span><small data-en=\"synchronous area\">szinkronterület</small></a></li><li><a class=\"mi\" href=\"frekvencia.html\"><span data-en=\"Frequency\">Frekvencia</span><small data-en=\"Continental synchronous area\">kontinentális szinkronterület</small></a></li><li><a class=\"mi\" href=\"kiegyenlites.html\"><span data-en=\"Balancing and regulating energy\">Kiegyenlítő és szabályozási energia</span><small data-en=\"Hungarian control area\">magyar szabályozási zóna</small></a></li></ul></div><div class=\"mc\"><p class=\"mh\" data-en=\"Flexibility\">Rugalmasság</p><ul><li><a class=\"mi\" href=\"rampak.html\"><span data-en=\"Net load and ramps\">Nettó terhelés és rámpák</span><small data-en=\"Hungary\">Magyarország</small></a></li><li><a class=\"mi\" href=\"elemzesek.html#kerdes-tarozo\"><span data-en=\"Energy storage\">Energiatárolás</span><small data-en=\"country, pumped storage\">ország, szivattyús tározók</small></a></li></ul></div><div class=\"mc\"><p class=\"mh\" data-en=\"Simulations\">Szimulációk</p><ul><li><a class=\"mi\" href=\"stabilitas.html#cTour\"><span data-en=\"An outage step by step\">Egy kiesés lépésről lépésre</span><small data-en=\"synchronous area\">szinkronterület</small></a></li><li><a class=\"mi\" href=\"stabilitas.html#cSupport\"><span data-en=\"Frequency support\">Frekvenciatámogatás</span><small data-en=\"synchronous area\">szinkronterület</small></a></li><li><a class=\"mi\" href=\"elemzesek.html#akku\"><span data-en=\"How much would a battery earn?\">Mennyit keresne egy akkumulátor?</span><small data-en=\"bidding zone\">ajánlattételi zóna</small></a></li><li><a class=\"mi\" href=\"magyarorszag.html#nowBattery\"><span data-en=\"Peak shaving with a battery\">Csúcscsökkentés akkumulátorral</span><small data-en=\"Hungary\">Magyarország</small></a></li></ul></div><div class=\"mc rel\"><p class=\"mh\" data-en=\"Related\">Kapcsolódó</p><ul><li><a class=\"mr\" href=\"technologia.html?t=syn\" data-en=\"Synchronous condenser and STATCOM\">Szinkronkompenzátor és STATCOM</a></li><li><a class=\"mr\" href=\"technologia.html?t=inv\" data-en=\"Grid-forming inverter\">Hálózatképző inverter</a></li><li><a class=\"mr\" href=\"tudasbazis.html\"><span data-en=\"Balance and frequency\">Egyensúly és frekvencia</span><small data-en=\"synchronous area\">szinkronterület</small></a></li><li><a class=\"mr\" href=\"adatok.html#modszertan\" data-en=\"Methodology\">Módszertan</a></li></ul></div></div></div></li><li><a class=\"mt\" href=\"gaz.html\" aria-expanded=\"false\" aria-controls=\"gf-sub-foldgaz\" data-en=\"Natural gas\">Földgáz</a><div class=\"sub\" id=\"gf-sub-foldgaz\"><div class=\"mg\"><div class=\"mc\"><p class=\"mh\" data-en=\"Europe\">Európa</p><ul><li><a class=\"mi first\" href=\"gaz.html\"><span data-en=\"European gas storage\">Európai gáztárolók</span><small data-en=\"country, European Union\">ország, Európai Unió</small></a></li><li><a class=\"mi\" href=\"gaz.html#gaz-telek\"><span data-en=\"Winters side by side\">Telek egymás mellett</span><small data-en=\"country, European Union\">ország, Európai Unió</small></a></li><li><a class=\"mi\" href=\"gaz.html#gaz-lng\"><span data-en=\"LNG\">LNG</span><small data-en=\"country\">ország</small></a></li><li><a class=\"mi\" href=\"gaz.html#gaz-aram\"><span data-en=\"Gas and electricity\">Gáz és villamos energia</span><small data-en=\"country\">ország</small></a></li></ul></div><div class=\"mc\"><p class=\"mh\" data-en=\"Hungary\">Magyarország</p><ul><li><a class=\"mi\" href=\"magyar-foldgaz.html\" data-en=\"Hungarian gas system\">Magyar földgázrendszer</a></li><li><a class=\"mi\" href=\"magyar-foldgaz.html#gzRelation\" data-en=\"Weather, gas and electricity\">Időjárás, gáz és villamos energia</a></li></ul></div><div class=\"mc rel\"><p class=\"mh\" data-en=\"Related\">Kapcsolódó</p><ul><li><a class=\"mr\" href=\"technologia.html?t=ccgt\" data-en=\"Combined-cycle gas plant\">Kombinált ciklusú gázerőmű</a></li></ul></div></div></div></li><li><a class=\"mt\" href=\"elemzesek.html\" aria-expanded=\"false\" aria-controls=\"gf-sub-elemzesek\" data-en=\"Analyses\">Elemzések</a><div class=\"sub\" id=\"gf-sub-elemzesek\"><div class=\"mg\"><div class=\"mc\"><p class=\"mh\" data-en=\"Europe\">Európa</p><ul><li><a class=\"mi first\" href=\"elemzesek.html\"><span data-en=\"European analyses\">Európai elemzések</span><small data-en=\"bidding zone, country\">ajánlattételi zóna, ország</small></a></li><li><a class=\"mi\" href=\"orszagok.html#orszagtabla\"><span data-en=\"Comparing countries\">Országok összehasonlítása</span><small data-en=\"bidding zone\">ajánlattételi zóna</small></a></li><li><a class=\"mi\" href=\"adatok.html#adattar\"><span data-en=\"Historical data archive\">Historikus adattár</span><small data-en=\"country, zone, synchronous area\">ország, zóna, szinkronterület</small></a></li></ul></div><div class=\"mc\"><p class=\"mh\" data-en=\"Questions about Europe\">Kérdések Európáról</p><ul><li><a class=\"mi\" href=\"elemzesek.html#kerdes-tarozo\" data-en=\"When do pumped-storage plants fill?\">Mikor töltenek a szivattyús tározók?</a></li><li><a class=\"mi\" href=\"elemzesek.html#kerdes-naphullam\" data-en=\"How does solar power cross Europe?\">Hogyan vonul végig a napenergia Európán?</a></li><li><a class=\"mi\" href=\"elemzesek.html#kerdes-import\" data-en=\"How dependent is each country on imports?\">Kinek mekkora az importfüggősége?</a></li><li><a class=\"mi\" href=\"elemzesek.html#kerdes-rampa\" data-en=\"Where is the evening ramp largest?\">Hol a legnagyobb az esti rámpa?</a></li><li><a class=\"mi\" href=\"elemzesek.html#kerdes-arak\" data-en=\"How closely do prices move together?\">Mennyire mozognak együtt az árak?</a></li><li><a class=\"mi\" href=\"elemzesek.html#kerdes-co2\" data-en=\"How carbon-intensive is generation?\">Mekkora a termelés CO₂-intenzitása?</a></li><li><a class=\"mi\" href=\"elemzesek.html#kerdes-forgotomeg\" data-en=\"Where does rotating mass run low?\">Hol fogy el a legtöbbször a forgó tömeg?</a></li></ul></div><div class=\"mc\"><p class=\"mh\" data-en=\"Hungary\">Magyarország</p><ul><li><a class=\"mi\" href=\"magyar-elemzesek.html\" data-en=\"Hungarian analyses\">Magyar elemzések</a></li><li><a class=\"mi\" href=\"magyar-evek.html\" data-en=\"Hungarian time series since 2019\">Magyar idősorok 2019 óta</a></li></ul></div><div class=\"mc rel\"><p class=\"mh\" data-en=\"Related\">Kapcsolódó</p><ul><li><a class=\"mr\" href=\"adatok.html\" data-en=\"Coverage\">Lefedettség</a></li></ul></div></div></div></li><li><a class=\"mt\" href=\"tudasbazis.html\" aria-expanded=\"false\" aria-controls=\"gf-sub-tudasbazis\" data-en=\"Knowledge base\">Tudásbázis</a><div class=\"sub\" id=\"gf-sub-tudasbazis\"><div class=\"mg\"><div class=\"mc\"><p class=\"mh\" data-en=\"Basics\">Alapok</p><ul><li><a class=\"mi first\" href=\"tudasbazis.html\"><span data-en=\"Balance and frequency\">Egyensúly és frekvencia</span><small data-en=\"synchronous area\">szinkronterület</small></a></li><li><a class=\"mi\" href=\"magyar-eromuvek.html#chpHost\" data-en=\"Combined heat and power calculator\">Kapcsolt termelés kalkulátora</a></li></ul></div><div class=\"mc\"><p class=\"mh\" data-en=\"Inside the equipment\">Berendezések belülről</p><ul><li><a class=\"mi\" href=\"eromuvek.html#katalogus\" data-en=\"Power plant technologies\">Erőművi technológiák</a></li><li><a class=\"mi\" href=\"eromuvek.html#polc-tar\" data-en=\"Storage technologies\">Tárolási technológiák</a></li><li><a class=\"mi\" href=\"eromuvek.html#polc-hal\" data-en=\"Grid equipment\">Hálózati berendezések</a></li></ul></div><div class=\"mc rel\"><p class=\"mh\" data-en=\"Related\">Kapcsolódó</p><ul><li><a class=\"mr\" href=\"eromuvek.html\"><span data-en=\"European power plants\">Európai erőművek</span><small data-en=\"by site, from 100 MW\">telephely, 100 MW-tól</small></a></li><li><a class=\"mr\" href=\"adatok.html#modszertan\" data-en=\"Methodology\">Módszertan</a></li></ul></div></div></div></li></ul><div class=\"mm-foot\"><p><a class=\"mf\" href=\"magyarorszag.html#magyar-oldalak\" data-en=\"All pages about Hungary\">Magyarország minden oldala</a><a class=\"mf\" href=\"adatok.html#forrasok\" data-en=\"Data sources\">Adatforrások</a><a class=\"mf\" href=\"adatok.html#modszertan\" data-en=\"Methodology\">Módszertan</a><a class=\"mf\" href=\"adatok.html\" data-en=\"Coverage\">Lefedettség</a><a class=\"mf\" href=\"adatok.html#hivatkozas\" data-en=\"Terms of use\">Felhasználási feltételek</a><a class=\"mf\" href=\"adatok.html#rolunk\" data-en=\"About EuroPhase\">Az EuroPhase-ról</a></p></div>";
  var WHERE = {"index.html":["index.html","index.html"],"egynap.html":["index.html","egynap.html"],"orszagok.html":["index.html","orszagok.html"],"magyarorszag.html":["index.html","magyarorszag.html"],"magyar-eromuvek.html":["eromuvek.html","magyar-eromuvek.html"],"magyar-piac.html":["piac.html","magyar-piac.html"],"magyar-halozat.html":["piac.html","magyar-halozat.html"],"magyar-idojaras.html":["index.html","magyar-idojaras.html"],"magyar-aszaly.html":["index.html","magyar-aszaly.html"],"magyar-evek.html":["elemzesek.html","magyar-evek.html"],"stabilitas.html":["stabilitas.html","stabilitas.html"],"frekvencia.html":["stabilitas.html","frekvencia.html"],"kiegyenlites.html":["stabilitas.html","kiegyenlites.html"],"rampak.html":["stabilitas.html","rampak.html"],"magyar-foldgaz.html":["gaz.html","magyar-foldgaz.html"],"magyar-elemzesek.html":["elemzesek.html","magyar-elemzesek.html"],"eromuvek.html":["eromuvek.html","eromuvek.html"],"technologia.html":["tudasbazis.html","eromuvek.html#katalogus"],"piac.html":["piac.html","piac.html"],"gaz.html":["gaz.html","gaz.html"],"elemzesek.html":["elemzesek.html","elemzesek.html"],"tudasbazis.html":["tudasbazis.html","tudasbazis.html"],"adatok.html":["","adatok.html"]};
  var COUNTRIES = [["AL","Albánia","Albania",1],["AT","Ausztria","Austria",1],["BA","Bosznia-Hercegovina","Bosnia and Herzegovina",1],["BE","Belgium","Belgium",1],["BG","Bulgária","Bulgaria",1],["CH","Svájc","Switzerland",1],["CY","Ciprus","Cyprus",1],["CZ","Csehország","Czechia",1],["DE_LU","Németország–Luxemburg","Germany–Luxembourg",1],["DK","Dánia","Denmark",1],["EE","Észtország","Estonia",1],["ES","Spanyolország","Spain",1],["FI","Finnország","Finland",1],["FR","Franciaország","France",1],["GB","Egyesült Királyság","United Kingdom",1],["GR","Görögország","Greece",1],["HR","Horvátország","Croatia",1],["HU","Magyarország","Hungary",1],["IE","Írország","Ireland",1],["IT","Olaszország","Italy",1],["LT","Litvánia","Lithuania",1],["LV","Lettország","Latvia",1],["MD","Moldova","Moldova",1],["ME","Montenegró","Montenegro",1],["MK","Észak-Macedónia","North Macedonia",1],["NL","Hollandia","Netherlands",1],["NO","Norvégia","Norway",1],["PL","Lengyelország","Poland",1],["PT","Portugália","Portugal",1],["RO","Románia","Romania",1],["RS","Szerbia","Serbia",1],["SE","Svédország","Sweden",1],["SI","Szlovénia","Slovenia",1],["SK","Szlovákia","Slovakia",1],["UA","Ukrajna","Ukraine",1],["XK","Koszovó","Kosovo",1],["TR","Törökország","Türkiye",0],["BY","Belarusz","Belarus",0],["IS","Izland","Iceland",0],["MT","Málta","Malta",0]];
  var ROUTES = {"adatlap-gas":"eromuvek.html","adatlap-oil":"eromuvek.html","adatlap-oil_shale":"eromuvek.html","adattar":"adatok.html","akCell":"elemzesek.html","akChart":"elemzesek.html","akDays":"elemzesek.html","akDoes":"elemzesek.html","akFill":"elemzesek.html","akLevel":"elemzesek.html","akMore":"elemzesek.html","akNums":"elemzesek.html","akOf":"elemzesek.html","akPlay":"elemzesek.html","akRange":"elemzesek.html","akRank":"elemzesek.html","akSay":"elemzesek.html","akSrc":"elemzesek.html","akSum":"elemzesek.html","akWhen":"elemzesek.html","akku":"elemzesek.html","anReader":"magyar-elemzesek.html","ar-film":"elemzesek.html","arFacts":"elemzesek.html","arKey":"elemzesek.html","arLegend":"elemzesek.html","arLine":"elemzesek.html","arMap":"elemzesek.html","arMatrix":"elemzesek.html","arMode":"elemzesek.html","arNums":"elemzesek.html","arPlay":"elemzesek.html","arRace":"elemzesek.html","arRange":"elemzesek.html","arSrc":"elemzesek.html","arTable":"elemzesek.html","arWhen":"elemzesek.html","archive-browser":"adatok.html","aszaly":"magyar-aszaly.html","chpHost":"magyar-eromuvek.html","cnHost":"magyar-halozat.html","covHost":"adatok.html","cxCover":"orszagok.html","cxDay":"orszagok.html","cxFind":"orszagok.html","cxFlows":"orszagok.html","cxHu":"orszagok.html","cxKey":"orszagok.html","cxLead":"orszagok.html","cxList":"orszagok.html","cxMap":"orszagok.html","cxNums":"orszagok.html","cxPath":"orszagok.html","cxPlants":"orszagok.html","cxQ":"orszagok.html","cxTab":"orszagok.html","cxTabBody":"orszagok.html","cxTop":"orszagok.html","cxWhen":"orszagok.html","cxZones":"orszagok.html","dayHost":"magyar-piac.html","dtPano":"magyarorszag.html","eaHost":"elemzesek.html","egBurn":"gaz.html","egBurnSay":"gaz.html","egFacts":"gaz.html","egHuNow":"gaz.html","egLine":"gaz.html","egLng":"gaz.html","egLngKey":"gaz.html","egLngTab":"gaz.html","egMap":"gaz.html","egNums":"gaz.html","egPlay":"gaz.html","egRange":"gaz.html","egRank":"gaz.html","egWhen":"gaz.html","egWin":"gaz.html","egYears":"gaz.html","egYearsOf":"gaz.html","egYearsSay":"gaz.html","egy-nap":"egynap.html","elemzesek":"magyar-elemzesek.html","elonyok":"technologia.html","elore":"magyar-piac.html","emCat":"eromuvek.html","emDraw":"eromuvek.html","emElT":"eromuvek.html","emElec":"eromuvek.html","emForm":"eromuvek.html","emG":"eromuvek.html","emHost":"eromuvek.html","emIso":"eromuvek.html","emMap":"eromuvek.html","emPlH":"eromuvek.html","emPolc":"eromuvek.html","emRest":"eromuvek.html","emSide":"eromuvek.html","emStage":"eromuvek.html","emT":"eromuvek.html","emUnder":"eromuvek.html","emZoom":"eromuvek.html","engHead":"technologia.html","engHost":"technologia.html","eromuterkep":"eromuvek.html","eromuvek":"magyar-eromuvek.html","euAn":"index.html","euBal":"index.html","euFind":"index.html","euList":"index.html","euMap":"index.html","euNums":"index.html","euOdd":"index.html","euPlay":"index.html","euQ":"index.html","euScene":"index.html","euSeg":"index.html","euTab":"index.html","euTabBody":"index.html","euTable":"piac.html","euUnder":"index.html","euWhen":"index.html","euZoom":"index.html","europa":"piac.html","europa-most":"index.html","europai-kerdesek":"elemzesek.html","fizikai":"magyar-halozat.html","flexHost":"magyar-elemzesek.html","forgotomeg":"stabilitas.html","forrasok":"technologia.html","frekvencia":"frekvencia.html","gaz":"magyar-foldgaz.html","gaz-aram":"gaz.html","gaz-lng":"gaz.html","gaz-tarolok":"index.html","gaz-telek":"gaz.html","gaz-terkep":"gaz.html","gfHistoryCompare":"adatok.html","gfOutlook":"magyar-piac.html","gfPriceCal":"magyar-piac.html","gh-elemzesek":"magyar-elemzesek.html","gh-eromuvek":"magyar-eromuvek.html","gh-gaz":"magyar-foldgaz.html","gh-idojaras":"magyar-idojaras.html","gzHost":"magyar-foldgaz.html","gzOutHost":"magyar-foldgaz.html","gzRelation":"magyar-foldgaz.html","hChart":"magyar-aszaly.html","halozat":"magyar-halozat.html","hatarok":"magyar-halozat.html","hol":"technologia.html","idojaras":"magyar-idojaras.html","idojaras-termeles":"magyar-idojaras.html","integrated-map":"magyarorszag.html","katalogus":"eromuvek.html","kerdes-arak":"elemzesek.html","kerdes-co2":"elemzesek.html","kerdes-forgotomeg":"elemzesek.html","kerdes-import":"elemzesek.html","kerdes-naphullam":"elemzesek.html","kerdes-rampa":"elemzesek.html","kerdes-tarozo":"elemzesek.html","kiegyenlites":"kiegyenlites.html","kiesesek":"magyar-halozat.html","kulonos":"index.html","lefedettseg":"adatok.html","magyar-evek":"magyar-evek.html","magyar-oldalak":"magyarorszag.html","magyar-piac":"magyar-piac.html","magyarazo":"tudasbazis.html","modEvek":"magyar-evek.html","modInertia":"stabilitas.html","modStress":"kiegyenlites.html","modszertan":"adatok.html","most":"magyarorszag.html","nap":"index.html","nap-tanulsag":"egynap.html","napi":"magyarorszag.html","napigorbek":"magyarorszag.html","napkoveto":"technologia.html","nem-szinkron":"stabilitas.html","net":"magyar-halozat.html","netCtl":"magyar-halozat.html","netDetail":"magyar-halozat.html","netMap":"magyar-halozat.html","netNote":"magyar-halozat.html","netSide":"magyar-halozat.html","nnBarsKey":"egynap.html","nnDays":"egynap.html","nnFigs":"egynap.html","nnHow":"egynap.html","nnMiss":"egynap.html","nnOdd":"egynap.html","nnPlay":"egynap.html","nnPriceBars":"egynap.html","nnPriceKey":"egynap.html","nnPriceMap":"egynap.html","nnPriceNote":"egynap.html","nnPriceNum":"egynap.html","nnSeg":"egynap.html","nnSunBars":"egynap.html","nnSunKey":"egynap.html","nnSunMap":"egynap.html","nnSunNote":"egynap.html","nnSunNum":"egynap.html","nnTab":"egynap.html","nnTabBody":"egynap.html","nnZone":"egynap.html","nowBattery":"magyarorszag.html","nowCorrelation":"magyarorszag.html","nowDailyTitle":"magyarorszag.html","nowDaySelect":"magyarorszag.html","nowDetail":"magyarorszag.html","nowHost":"magyarorszag.html","nowMapBox":"magyarorszag.html","nowMix":"magyarorszag.html","nowMotion":"magyarorszag.html","nowNums":"magyarorszag.html","nowPriceClock":"magyar-piac.html","nowPulse":"magyarorszag.html","nowRampComponents":"magyarorszag.html","nowRelations":"magyarorszag.html","nowSolarValue":"magyarorszag.html","nowSystemTitle":"magyarorszag.html","nowWatch":"magyarorszag.html","olBal":"magyar-piac.html","olGen":"magyar-piac.html","olLoad":"magyar-piac.html","olcso-orak":"magyar-piac.html","orszaglapok":"orszagok.html","orszagtabla":"orszagok.html","outHost":"magyar-halozat.html","pGzAll":"magyar-foldgaz.html","pGzOut":"magyar-foldgaz.html","pGzWay":"magyar-foldgaz.html","pHuChp":"magyar-eromuvek.html","pHuMap":"magyar-eromuvek.html","pHuRun":"magyar-eromuvek.html","pWxNow":"magyar-idojaras.html","piac":"piac.html","piacEu":"piac.html","piacHu":"magyar-piac.html","plant-production":"magyar-eromuvek.html","pmSel":"piac.html","polc-hal":"eromuvek.html","polc-ho":"eromuvek.html","polc-tar":"eromuvek.html","polc-ter":"eromuvek.html","prHost":"piac.html","prHuHost":"magyar-piac.html","pvElec":"magyar-eromuvek.html","pvHost":"magyar-eromuvek.html","pvRun":"magyar-eromuvek.html","rampak":"rampak.html","regHost":"magyar-elemzesek.html","rendszeregyensuly":"kiegyenlites.html","reszletes":"magyarorszag.html","rolunk":"adatok.html","rzHost":"magyarorszag.html","szel-nap":"index.html","tarozo":"technologia.html","tcCon":"technologia.html","tcCount":"technologia.html","tcEl":"technologia.html","tcLead":"technologia.html","tcMap":"technologia.html","tcNav":"technologia.html","tcNow":"technologia.html","tcNums":"technologia.html","tcPic":"technologia.html","tcPro":"technologia.html","tcRun":"technologia.html","tcSee":"technologia.html","tcSel":"technologia.html","tcSrc":"technologia.html","tcTop":"technologia.html","tcTopH":"technologia.html","tcTyp":"technologia.html","tcVil":"technologia.html","tcWhen":"technologia.html","tcZoom":"technologia.html","technologia":"technologia.html","technologiak":"tudasbazis.html","termeles":"technologia.html","tkHost":"technologia.html","tovabb":"index.html","tzHost":"technologia.html","villamos":"eromuvek.html","wxHost":"magyar-idojaras.html","wxPick":"magyar-idojaras.html"};
  var DEEP = {"orszagok.html":{"cDef":"nemzetkozi.html","cHeat":"nemzetkozi.html","cMix":"nemzetkozi.html","cRank":"nemzetkozi.html","cTable":"nemzetkozi.html","h-ctl":"nemzetkozi.html","h-heat":"nemzetkozi.html","h-mix":"nemzetkozi.html","h-rank":"nemzetkozi.html","h-table":"nemzetkozi.html","heat":"nemzetkozi.html","mix":"nemzetkozi.html","rank":"nemzetkozi.html","tbl":"nemzetkozi.html"},"magyarorszag.html":{"cGen":"muszaki.html","co2Chart":"muszaki.html","co2Leg":"muszaki.html","co2Rank":"muszaki.html","ctl":"muszaki.html","dtPano":"nowHost","genChart":"muszaki.html","genLeg":"muszaki.html","genTable":"muszaki.html","h-day":"fooldal.html","mz_winChips":"muszaki.html","nowBattery":"nowHost","nowCorrelation":"nowHost","nowDailyTitle":"nowHost","nowDaySelect":"nowHost","nowDetail":"nowHost","nowMapBox":"nowHost","nowMix":"nowHost","nowMotion":"nowHost","nowNums":"nowHost","nowPulse":"nowHost","nowRampComponents":"nowHost","nowRelations":"nowHost","nowSolarValue":"nowHost","nowSystemTitle":"nowHost","nowWatch":"nowHost","obs":"fooldal.html","rzHost":"nowHost","sk":"rendszerkep.html","skCard":"rendszerkep.html","skFoot":"rendszerkep.html","skText":"rendszerkep.html","stage":"fooldal.html","zoneChips":"muszaki.html","zoomRow":"muszaki.html"},"magyar-eromuvek.html":{"cInst":"modul-eromuvek.html","cTech":"modul-eromuvek.html","cTime":"modul-eromuvek.html","cUnits":"muszaki.html","cov":"modul-eromuvek.html","gh-eromuvek":"eromuvek","h-cov":"modul-eromuvek.html","h-inst":"modul-eromuvek.html","h-src":"modul-eromuvek.html","h-tech":"modul-eromuvek.html","h-time":"modul-eromuvek.html","h-un":"modul-eromuvek.html","instChart":"modul-eromuvek.html","instTbl":"modul-eromuvek.html","srcText":"modul-eromuvek.html","tcLeg":"modul-eromuvek.html","tcMeta":"modul-eromuvek.html","tcRows":"modul-eromuvek.html","tmCtl":"modul-eromuvek.html","tmGrid":"modul-eromuvek.html","unTable":"modul-eromuvek.html","unitHeat":"muszaki.html"},"magyar-piac.html":{"cHuPrice":"hatarok.html","chips":"hatarok.html","nowPriceClock":"dayHost","olBal":"gfOutlook","olGen":"gfOutlook","olLoad":"gfOutlook","priceChart":"hatarok.html","winPrice":"hatarok.html"},"magyar-halozat.html":{"bordersWrap":"hatarok.html","cFlow":"muszaki.html","ctl":"muszaki.html","flowChart":"muszaki.html","flowChips":"muszaki.html","flowDiff":"muszaki.html","flowLeg":"muszaki.html","flowTable":"muszaki.html","intro":"hatarok.html","mapLegend":"hatarok.html","mapWrap":"hatarok.html","mz_winChips":"muszaki.html","netChart":"hatarok.html","ntcBox":"muszaki.html","schCard":"hatarok.html","schFoot":"hatarok.html","schHost":"hatarok.html","schLegend":"hatarok.html","schText":"hatarok.html","winNet":"hatarok.html","zoneChips":"muszaki.html","zoomRow":"muszaki.html"},"magyar-idojaras.html":{"cCloud":"idojaras.html","cNow":"idojaras.html","cPlaces":"idojaras.html","cRel":"idojaras.html","cSun":"idojaras.html","cTable":"idojaras.html","cTemp":"idojaras.html","cWin":"idojaras.html","cWind":"idojaras.html","cloudChart":"idojaras.html","cloudLeg":"idojaras.html","dayTable":"idojaras.html","gh-idojaras":"idojaras","h-rel":"idojaras.html","placeChips":"idojaras.html","placeTable":"idojaras.html","precChart":"idojaras.html","precLeg":"idojaras.html","relBody":"idojaras.html","relYears":"idojaras.html","sunChart":"idojaras.html","sunGLeg":"idojaras.html","sunGen":"idojaras.html","sunLeg":"idojaras.html","tempChart":"idojaras.html","tempLeg":"idojaras.html","winChips":"idojaras.html","windChart":"idojaras.html","windGLeg":"idojaras.html","windGen":"idojaras.html","windLeg":"idojaras.html","wxPick":"wxHost"},"magyar-aszaly.html":{"areaBox":"aszaly.html","az-h-map":"aszaly.html","cDry":"aszaly.html","cEn":"aszaly.html","cMap":"aszaly.html","cNote":"aszaly.html","cSoil":"aszaly.html","cmpChart":"aszaly.html","cmpChips":"aszaly.html","cmpLeg":"aszaly.html","cmpW":"aszaly.html","defChart":"aszaly.html","defLeg":"aszaly.html","dryTiles":"aszaly.html","enBody":"aszaly.html","h-dry":"aszaly.html","h-en":"aszaly.html","h-note":"aszaly.html","h-soil":"aszaly.html","hChart":"aszaly","histBox":"aszaly.html","idxChart":"aszaly.html","idxLeg":"aszaly.html","mapHost":"aszaly.html","mapLeg":"aszaly.html","noteChips":"aszaly.html","preChart":"aszaly.html","quality":"aszaly.html","soilChart":"aszaly.html","soilFig":"aszaly.html","soilLeg":"aszaly.html","soilQ":"aszaly.html","soilTbl":"aszaly.html","soilTitle":"aszaly.html","soilW":"aszaly.html","stPanel":"aszaly.html","stTable":"aszaly.html"},"magyar-evek.html":{"cDuck":"europa.html","cImp":"europa.html","cKey":"europa.html","cLoad":"europa.html","cMix":"europa.html","cSolar":"europa.html","cWin":"europa.html","cYear":"europa.html","cZone":"europa.html","duckLegend":"europa.html","duckPrice":"europa.html","impChart":"europa.html","impLegend":"europa.html","impPct":"europa.html","ldc":"europa.html","ldcLegend":"europa.html","loadLegend":"europa.html","loadPm":"europa.html","mixChart":"europa.html","mixChips":"europa.html","mixLegend":"europa.html","ramp":"europa.html","resMin":"europa.html","solLegend":"europa.html","solPeak":"europa.html","solShare":"europa.html","zAvg":"europa.html","zNeg":"europa.html","zSame":"europa.html","zoneChips":"europa.html","zoneLegend":"europa.html"},"stabilitas.html":{"animKpi":"forgotomeg.html","animRotor":"forgotomeg.html","areaChips":"forgotomeg.html","cAnim":"forgotomeg.html","cCompare":"forgotomeg.html","cE":"forgotomeg.html","cHeat":"forgotomeg.html","cHow":"forgotomeg.html","cInv":"forgotomeg.html","cLong":"forgotomeg.html","cMix":"forgotomeg.html","cNow":"forgotomeg.html","cRef":"forgotomeg.html","cRoc":"forgotomeg.html","cSnsp":"muszaki.html","cSupport":"forgotomeg.html","cTour":"forgotomeg.html","cWin":"forgotomeg.html","cZones":"forgotomeg.html","chAnim":"forgotomeg.html","chE":"forgotomeg.html","chHeat":"forgotomeg.html","chInv":"forgotomeg.html","chLong":"forgotomeg.html","chMix":"forgotomeg.html","chRoc":"forgotomeg.html","ctl":"muszaki.html","dpChips":"forgotomeg.html","heatYears":"forgotomeg.html","longChips":"forgotomeg.html","mixTbl":"forgotomeg.html","mz_winChips":"muszaki.html","pairBody":"forgotomeg.html","refBody":"forgotomeg.html","snspChart":"muszaki.html","snspLeg":"muszaki.html","supportLab":"forgotomeg.html","supportTech":"forgotomeg.html","tm-h-how":"forgotomeg.html","tourHost":"forgotomeg.html","winChips":"forgotomeg.html","zoneBody":"forgotomeg.html","zoneChips":"muszaki.html","zoneMonths":"forgotomeg.html","zoomRow":"muszaki.html"},"frekvencia.html":{"ctl":"muszaki.html","fq_cDaily":"muszaki.html","fq_cEvents":"muszaki.html","fq_cHist":"muszaki.html","fq_cMin":"muszaki.html","fq_cNow":"muszaki.html","fq_histChart":"muszaki.html","fq_histLegend":"muszaki.html","fq_minChart":"muszaki.html","fq_minLegend":"muszaki.html","fq_mmChart":"muszaki.html","fq_mmLegend":"muszaki.html","fq_outChart":"muszaki.html","fq_stdChart":"muszaki.html","fq_tailTable":"muszaki.html","fq_win":"muszaki.html","mz_winChips":"muszaki.html","zoneChips":"muszaki.html","zoomRow":"muszaki.html"},"kiegyenlites.html":{"afrrChart":"muszaki.html","afrrPrice":"muszaki.html","balLeg":"muszaki.html","balPrLeg":"muszaki.html","cBal":"muszaki.html","cDet":"stresszradar.html","cHr":"stresszradar.html","cTbl":"stresszradar.html","chDet":"stresszradar.html","chHr":"stresszradar.html","ctl":"muszaki.html","dayChips":"stresszradar.html","detTitle":"stresszradar.html","finBox":"muszaki.html","finChart":"muszaki.html","finLeg":"muszaki.html","finTiles":"muszaki.html","h-how":"stresszradar.html","impChart":"muszaki.html","impLeg":"muszaki.html","mfrrChart":"muszaki.html","mfrrPrice":"muszaki.html","mz_winChips":"muszaki.html","st_cHow":"stresszradar.html","st_cNow":"stresszradar.html","st_cWin":"stresszradar.html","st_winChips":"stresszradar.html","tbl":"stresszradar.html","volChart":"muszaki.html","zoneChips":"muszaki.html","zoomRow":"muszaki.html"},"rampak.html":{"cLoad":"muszaki.html","cRes":"muszaki.html","ctl":"muszaki.html","loadChart":"muszaki.html","loadErr":"muszaki.html","loadLeg":"muszaki.html","loadTiles":"muszaki.html","mz_winChips":"muszaki.html","mz_windChart":"muszaki.html","resChart":"muszaki.html","resLeg":"muszaki.html","resTiles":"muszaki.html","solChart":"muszaki.html","swLeg":"muszaki.html","zoneChips":"muszaki.html","zoomRow":"muszaki.html"},"magyar-foldgaz.html":{"gh-gaz":"gaz","gzRelation":"gzHost","gz_areaChips":"foldgaz.html","gz_cBal":"foldgaz.html","gz_cFlow":"foldgaz.html","gz_cHu":"foldgaz.html","gz_cInj":"foldgaz.html","gz_cLng":"foldgaz.html","gz_cNb":"foldgaz.html","gz_cProxy":"foldgaz.html","gz_cRemit":"foldgaz.html","gz_cSeason":"foldgaz.html","gz_cWin":"foldgaz.html","gz_flowChart":"foldgaz.html","gz_flowLegend":"foldgaz.html","gz_flowMap":"foldgaz.html","gz_flowTable":"foldgaz.html","gz_flowTiles":"foldgaz.html","gz_head":"foldgaz.html","gz_injChart":"foldgaz.html","gz_injLegend":"foldgaz.html","gz_lngChart1":"foldgaz.html","gz_lngChart2":"foldgaz.html","gz_lngChips":"foldgaz.html","gz_lngCountries":"foldgaz.html","gz_lngFac":"foldgaz.html","gz_lngFilter":"foldgaz.html","gz_lngH1":"foldgaz.html","gz_lngH2":"foldgaz.html","gz_lngLegend1":"foldgaz.html","gz_lngLegend2":"foldgaz.html","gz_lngTiles":"foldgaz.html","gz_mapLegend":"foldgaz.html","gz_proxyChart":"foldgaz.html","gz_proxyLegend":"foldgaz.html","gz_remitBody":"foldgaz.html","gz_seasonChart":"foldgaz.html","gz_seasonLegend":"foldgaz.html"},"magyar-elemzesek.html":{"feat":"modul-elemzesek.html","gh-elemzesek":"elemzesek","more":"modul-elemzesek.html","prev":"modul-elemzesek.html"},"eromuvek.html":{"adatlap-gas":"katalogus","adatlap-oil":"katalogus","adatlap-oil_shale":"katalogus","polc-hal":"katalogus","polc-ho":"katalogus","polc-tar":"katalogus","polc-ter":"katalogus"},"piac.html":{"cEu":"europa.html","cFmap":"europa.html","cMap":"europa.html","cWin":"europa.html","cZone":"europa.html","euMapLegend":"europa.html","euTable":"europa.html","fmChart":"europa.html","fmLegend":"europa.html","fmOpts":"europa.html","mapChart":"europa.html","mapChips":"europa.html","mapMiss":"europa.html","mapPanel":"europa.html","mapTime":"europa.html","pmSel":"prHost","zAvg":"europa.html","zNeg":"europa.html","zSame":"europa.html","zoneChips":"europa.html","zoneLegend":"europa.html"},"elemzesek.html":{"kerdes-arak":"eaHost","kerdes-co2":"eaHost","kerdes-forgotomeg":"eaHost","kerdes-import":"eaHost","kerdes-naphullam":"eaHost","kerdes-rampa":"eaHost","kerdes-tarozo":"eaHost"},"tudasbazis.html":{"x_balance":"magyarazo.html","x_gas":"magyarazo.html","x_hydro":"magyarazo.html","x_nuclear":"magyarazo.html","x_solar":"magyarazo.html","x_wind":"magyarazo.html"},"adatok.html":{"adatvedelem":"rolunk.html","alapelvek":"modszertan.html","aszaly-talaj":"modszertan.html","cMain":"historikus.html","cMore":"historikus.html","celok":"rolunk.html","chart":"historikus.html","ctlh":"historikus.html","cust":"historikus.html","cust2":"historikus.html","eromuvek-adatok":"modszertan.html","forgo-tomeg":"modszertan.html","forrasok":"modszertan.html","frissites":"modszertan.html","fuggetlenseg":"rolunk.html","h-adv":"rolunk.html","h-alap":"modszertan.html","h-at":"modszertan.html","h-cel":"rolunk.html","h-erm":"modszertan.html","h-forras":"modszertan.html","h-fr":"modszertan.html","h-ft":"modszertan.html","h-fug":"rolunk.html","h-hiv":"rolunk.html","h-ido":"modszertan.html","h-ie":"modszertan.html","h-kap":"rolunk.html","h-kep":"modszertan.html","h-kin":"rolunk.html","h-kor":"modszertan.html","h-min":"modszertan.html","h-mm":"modszertan.html","h-nk":"modszertan.html","h-pub":"modszertan.html","h-rk":"modszertan.html","h-sem":"modszertan.html","h-sr":"modszertan.html","hh":"historikus.html","hivatkozas":"rolunk.html","idojaras-energia":"modszertan.html","idokezeles":"modszertan.html","kapcsolat":"rolunk.html","kepletek":"modszertan.html","keszito":"rolunk.html","kinalat":"rolunk.html","korlatok":"modszertan.html","magyarazo-ismerteto":"modszertan.html","mainTitle":"historikus.html","minoseg":"modszertan.html","more":"historikus.html","nemzetkozi":"modszertan.html","publikaciok":"modszertan.html","qline":"historikus.html","rendkivuli":"modszertan.html","semak":"modszertan.html","stresszradar":"modszertan.html"}};
  var ALIAS = {"rendszerallapot":"most","figyelo":"most","terkepek":"piac","historikus":"adattar","tabPiacEu":"europa","tabPiacHu":"magyar-piac","nowPMap":"nowMapBox","nowPDay":"nowMotion","nowPPrice":"nowPriceClock","pNetDay":"napigorbek","pNetSk":"skCard","pNetOut":"net","pNetAll":"reszletes","pWxMap":"idojaras","pWxAll":"idojaras-termeles","pPrCal":"gfPriceCal","pPrOut":"gfOutlook","magyar-nap":"nowMotion","pGzMap":"gaz","pEuGen":"magyar-evek.html#cMix","pHuLoad":"magyar-evek.html#cLoad","pHuDuck":"magyar-evek.html#cDuck","pHuCmp":"magyar-evek.html#cZone","pEuYear":"magyar-evek.html#cYear","pEuFlow":"piac.html#cFmap","pEuPrice":"piac.html#cEu","pEuMap":"piac.html#cMap","pEuCmp":"piac.html#cZone","pInTour":"cTour","pInNow":"cE","pInRes":"cCompare","pInLong":"cLong","pInZone":"cZones","pInHow":"cHow","pStNow":"kiegyenlites","pStHr":"cHr","pStTbl":"cTbl","pStHow":"st_cHow"};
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
  // DEEP: a modulok ábrái és fülei. Ugyanaz a név több modulban is előfordulhat: a mostani oldalé az első, máshonnan csak az egyértelmű név vezet el.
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
    return on.length === 1 ? { page: on[0], id: to } : null;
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
  GF.early = function () {
    var en = GF.lang() === "en";
    if (window.GFQ && window.GFQ.tagSections) window.GFQ.tagSections(document);
    if (en || inEnglish()) GF.texts(document, en ? "en" : "hu");
    if (window.GFNavFit) window.GFNavFit();
    // telefonon a témasáv húzható sor: a mostani oldal neve már az első megjelenéskor látszódjon
    var row = document.querySelector(".tp-nav"), on = row && row.querySelector("[aria-current]");
    if (on) { var a = on.getBoundingClientRect(), b = row.getBoundingClientRect(); row.scrollLeft += a.left - b.left - (b.width - a.width) / 2; }
  };

  // A főmenü HTML-je a kijelöléssel; a kész oldalakba ugyanezt írja a scripts/fomenu.py (menu_html).
  GF.menuHTML = function (current, prefix) {
    var at = has(WHERE, current) ? WHERE[current] : ["", ""];
    return MENU.replace(/<a class="(mt|mi|mi first|mf)" href="([^"]*)"/g, function (all, kind, href) {
      if (kind === "mt") return all + (at[0] && href === at[0] ? ' aria-current="true"' : "");
      return all + (at[1] && href === at[1] ? ' aria-current="' + (href === current ? "page" : "true") + '"' : "");
    }).replace(/ href="/g, ' href="' + prefix);
  };
  // A menü működése. Asztalin a téma panelje egérrel rávitelre, kattintásra, érintésre és Enterre nyílik; telefonon a menü a teljes képernyőt
  // kitölti, és egyszerre egy téma van nyitva, induláskor az, amelyikben az olvasó jár. A téma hivatkozása JavaScript nélkül a téma első oldalára visz.
  GF.wireMenu = function (h) {
    var tg = h.querySelector(".menu-toggle"), menu = h.querySelector("#gf-menu"), foot = menu && menu.querySelector(".mm-foot"); if (!tg || !foot) return;
    var tops = Array.prototype.slice.call(menu.querySelectorAll("a.mt")), tools = h.querySelector(".gftools"), slot = document.createElement("div"), cur = null, pinned = false, timer = 0;
    var phone = window.matchMedia("(max-width:1100px)"), narrow = window.matchMedia("(max-width:600px)"), countries = countryMenu(menu);
    slot.className = "mm-tools"; foot.appendChild(slot);
    // a: a nyitandó téma, vagy null; keep: kattintásra nyílt, ezért az egér elvitelére nem csukódik
    function show(a, keep) {
      clearTimeout(timer);
      if (cur && cur !== a) { cur.setAttribute("aria-expanded", "false"); cur.parentNode.classList.remove("open"); }
      cur = a; pinned = !!(a && keep); if (!a) return;
      mark();                                                              // a rajzok nézetváltója hashchange nélkül írja át a címet
      a.setAttribute("aria-expanded", "true"); a.parentNode.classList.add("open");
      if (!phone.matches) a.nextElementSibling.appendChild(foot);          // az alsó sor egyszer van meg, a nyitott panel alján
      if (a.nextElementSibling.contains(countries.box)) countries.load();
    }
    function main(on) {
      tg.setAttribute("aria-expanded", String(on)); menu.classList.toggle("open", on); root.classList.toggle("gf-menu-open", on);
      show(on ? menu.querySelector("a.mt[aria-current]") : null, true); if (on) menu.scrollTop = 0;
    }
    function shut() { if (tg.getAttribute("aria-expanded") === "true") main(false); else show(null); }
    function place() {
      main(false); menu.appendChild(foot);
      // keskeny telefonon a fejlécben csak a nyelv marad, a mozgás és a téma kapcsolója a menü alján van
      if (tools) Array.prototype.slice.call(h.querySelectorAll(".themebtn")).forEach(function (b) { if (b.id !== "gfLangBtn") { if (narrow.matches) slot.appendChild(b); else tools.insertBefore(b, tools.querySelector("#gfLangBtn")); } });
    }
    [phone, narrow].forEach(function (q) { if (q.addEventListener) q.addEventListener("change", place); }); place();
    tg.addEventListener("click", function () { main(tg.getAttribute("aria-expanded") !== "true"); });
    tops.forEach(function (a, i) {
      var li = a.parentNode;
      a.addEventListener("click", function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;      // új lapon a téma első oldala nyílik
        e.preventDefault(); var on = !(cur === a && (pinned || phone.matches)); show(on ? a : null, true);
        if (on && phone.matches) { var y = a.getBoundingClientRect().top - menu.getBoundingClientRect().top; if (y < 0) menu.scrollTop += y; }
      });
      li.addEventListener("pointerenter", function (e) { if (e.pointerType !== "mouse" || phone.matches) return; clearTimeout(timer); if (cur !== a) timer = setTimeout(function () { show(a); }, cur ? 90 : 130); });
      li.addEventListener("pointerleave", function (e) { if (e.pointerType !== "mouse" || phone.matches) return; clearTimeout(timer); if (cur && !pinned && !cur.nextElementSibling.contains(document.activeElement)) timer = setTimeout(function () { show(null); }, 260); });
      a.addEventListener("keydown", function (e) {
        var step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (e.key === " ") { e.preventDefault(); a.click(); }
        else if (e.key === "ArrowDown") { e.preventDefault(); show(a, true); var l = a.nextElementSibling.querySelector("a"); if (l) l.focus(); }
        else if (step && !phone.matches) { e.preventDefault(); tops[(i + step + tops.length) % tops.length].focus(); }
      });
    });
    menu.addEventListener("click", function (e) { var l = e.target.closest("a"); if (l && !l.classList.contains("mt") && !(e.ctrlKey || e.metaKey || e.shiftKey)) shut(); });
    document.addEventListener("click", function (e) { if (!h.contains(e.target)) shut(); });
    document.addEventListener("focusin", function (e) { if (!h.contains(e.target)) shut(); });      // a Tab a menüből a tartalomra lép: a panel nem takarhatja el
    h.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (tg.getAttribute("aria-expanded") === "true") { main(false); tg.focus(); } else if (cur) { var a = cur; show(null); a.focus(); }
    });
    // oldalon belüli menüpont (gaz.html#gaz-lng, eromuvek.html?nezet=3d#villamos): a címben lévő szakasz a kijelölt, különben az oldal saját pontja.
    // A pontok eredeti címét az elején jegyezzük meg, mert kattintáskor a GF.carry továbbviszi bele a lap paramétereit.
    var marks = !GF.page ? [] : [menu.querySelector("a.mt[aria-current] + .sub"), document.querySelector(".tp-nav")].map(function (box) {
      return Array.prototype.map.call(box ? box.querySelectorAll("a:not(.mr)") : [], function (l) { return { l: l, at: GF.local(l.getAttribute("href")) }; }).filter(function (x) { return x.at.split(/[?#]/)[0] === GF.page; });
    });
    function mark() {
      var here = "&" + location.search.slice(1) + "&";
      marks.forEach(function (own) {
        var on = own.filter(function (x) { var q = /\?([^#]*)/.exec(x.at); return location.hash && x.at.split("#")[1] === location.hash.slice(1) && (!q || here.indexOf("&" + q[1] + "&") >= 0); })[0] || own[0];
        own.forEach(function (x) { if (x === on) x.l.setAttribute("aria-current", "page"); else x.l.removeAttribute("aria-current"); });
      });
    }
    mark(); window.addEventListener("hashchange", mark);
  };
  // ---------------------------------------------------------------- országlista a Rendszerkép paneljén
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
  // Kereshető országlista a Rendszerkép paneljén. Az adatok állapotát csak az első megnyitáskor kéri le.
  function countryMenu(menu) {
    var box = menu.querySelector("#gfCountries"), root = document.body.getAttribute("data-root") || "", demo = /[?&]demo\b/.test(location.search), st = null, asked = false, failed = false;
    var MISS = { price: ["ár", "price"], load: ["fogyasztás", "consumption"], gen: ["termelés", "generation"] };
    function plain(x) { return String(x).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
    function here() { var m = /[?&]orszag=(\w+)/.exec(location.search); return /orszagok\.html$/.test(location.pathname) ? (m ? m[1] : "") : ""; }
    function filter() {
      var q = plain(box.querySelector("input").value), any = false;
      box.classList.toggle("q", !!q);
      Array.prototype.forEach.call(box.querySelectorAll(".cm-list>li"), function (l) { var on = plain(l.getAttribute("data-n")).split("|").some(function (n) { return n.indexOf(q) >= 0; }); l.hidden = !on; any = any || on; });
      box.querySelector(".cm-none").hidden = any;
    }
    function draw() {
      var en = GF.lang() === "en" ? 1 : 0, now = here(), was = box.querySelector("input"), q = was ? was.value : "";
      var list = COUNTRIES.slice().sort(function (a, b) { return a[1 + en].localeCompare(b[1 + en], en ? "en" : "hu"); });
      var rows = list.map(function (c) {
        var s = st && st[c[0]], none = s ? s.s === "none" : !c[3], miss = s && s.s === "part" ? s.miss.map(function (k) { return MISS[k][en]; }).join(", ") : "";
        var note = none ? (en ? "no data" : "nincs adat") : miss ? (en ? "no " : "nincs ") + miss : "";
        var body = "<span>" + GF.esc(c[1 + en]) + "</span>" + (note ? " <small>" + GF.esc(note) + "</small>" : "");
        return '<li class="' + (none ? "none" : miss ? "part" : "") + '" data-n="' + GF.esc(c[1] + "|" + c[2]) + '">' + (c[3] ? '<a href="' + root + GF.carry(c[0] === "HU" ? "magyarorszag.html" : "orszagok.html?orszag=" + c[0], location.search) + '"' + (now === c[0] ? ' aria-current="page"' : "") + ">" + body + "</a>" : "<div>" + body + "</div>") + "</li>";
      }).join("");
      var note = failed ? (en ? "The state of the data is not available at the moment." : "Az adatok állapota most nem érhető el.") : (en ? "Based on the past 48 hours of published data." : "Az elmúlt 48 óra közölt adatai alapján.");
      if (!was) {
        box.innerHTML = '<div class="cm-find"><input type="search" autocomplete="off" enterkeyhint="go"><button type="button" class="cm-all" aria-expanded="false"></button></div><ul class="cm-list"></ul><p class="cm-none" hidden></p><p class="cm-note"></p>';
        was = box.querySelector("input"); was.addEventListener("input", filter);
        was.addEventListener("keydown", function (e) { if (e.key !== "Enter" || !was.value.trim()) return; var a = box.querySelector(".cm-list>li:not([hidden]) a"); if (a) a.click(); });
        box.querySelector(".cm-all").addEventListener("click", function (e) { e.target.setAttribute("aria-expanded", String(box.classList.toggle("all"))); });
      }
      was.placeholder = en ? "Find a country" : "Ország keresése"; was.setAttribute("aria-label", was.placeholder); was.value = q;
      box.querySelector(".cm-all").textContent = en ? "Full list" : "Teljes lista"; box.querySelector(".cm-list").innerHTML = rows;
      box.querySelector(".cm-none").textContent = en ? "No such country in the list." : "Nincs ilyen ország a listában."; box.querySelector(".cm-note").textContent = note; filter();
    }
    function load() {
      if (asked) return; asked = true; draw();
      var get = function (f) { return GF.getJson((demo ? "demo-" : "") + f); };
      Promise.all([get("countries.json"), get("europe.json")]).then(function (r) { st = GF.countryStates(r[0], r[1], demo ? Date.parse(r[0].generated_utc) : Date.now()); draw(); }, function () { failed = true; draw(); });
    }
    box.addEventListener("click", function (e) { if (e.target.closest("a")) setTimeout(function () { box.querySelector("input").value = ""; draw(); }, 0); });      // az országoldalon helyben vált: a kijelölés kövesse, és a teljes lista várja a következő nyitást
    document.addEventListener("gf-language", function () { if (asked) draw(); });
    return { box: box, load: load };
  }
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
      '<nav class="mainnav" id="gf-menu" aria-label="Főmenü">' + items + "</nav><span class=\"gftools\"></span></div>";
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
        '<nav class="ft-nav" aria-label="Az adatokról és az oldalról">' + h.querySelector(".mm-foot p").innerHTML.replace(/ class="mf"| aria-current="\w+"/g, "") + "</nav>" +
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
    return fetchText(url, opt)
      .then(function (t) { return JSON.parse(t); })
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
/* 10/E.1: a főmenü pontjai asztali szélességen egy sorban marad, a rendszerbetűtípustól függetlenül. A lap system-ui betűt
   használ, aminek a szélessége gépenként más (a mérésben Inter-rel elfért, a szélesebb DejaVu Sans-szal két sorba tört). A kód a mért
   sorok száma alapján három fokozatban szűkít a CSS-ben (data-nav-fit="1" | "2" | "3"; a 2. a téma és a mozgás gombot ikonra váltja, a 3. a betűt is kisebbre veszi);
   ha így sem fér el, a menü önálló sorba kerül.
   A mobil menünél (≤1100 px) nincs mit mérni, ott a jelölés törlődik. */
(function () {
  "use strict";
  if (typeof document.querySelector !== "function" || typeof window.addEventListener !== "function" || typeof requestAnimationFrame !== "function") return; // nem böngésző (egységteszt): nincs fejléc
  var raf = 0;
  function rows(ul) {
    var tops = {}, n = 0;
    ul.querySelectorAll("a.mt").forEach(function (a) { var t = Math.round(a.getBoundingClientRect().top); if (!tops[t]) { tops[t] = 1; n++; } });
    return n;
  }
  function fit() {
    raf = 0;
    var h = document.querySelector("header.site.spa-head"), ul = h && h.querySelector("nav.mainnav > ul");
    if (!h) return;
    h.removeAttribute("data-nav-fit");
    if (!ul || !ul.getClientRects().length) return;
    for (var step = 1; step <= 3 && rows(ul) > 1; step++) h.setAttribute("data-nav-fit", String(step));
    if (window.innerWidth > 1100 && rows(ul) > 1) h.setAttribute("data-nav-fit", "4");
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
