/* EuroPhase – vezetett jelenet: hőtárolás villamos energiából (E28l), a GFTour nyilvántartásába regisztrálva.
   A csúszka a tároló töltöttsége: ebből következik a benne lévő hő, az átlagos fölmelegedés és az, hogy meddig fűt vele a falu.
   A fizika tiszta függvény (GFTour.heatPhysics); levezetés, források és feltevések: docs/40. Példa: a pornaineni telep közölt adatai; a rajz szemléltető. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // Közölt: P hőteljesítmény, MW; E tárolt hő, MWh; m kőzúzalék, t; h, d a torony magassága és átmérője, m; win, sum: télen kb. ennyi napig, nyáron kb. ennyi napig elég (Pornainen); sh, sd, sm: a korábbi, kis kankaanpääi torony; hot: legnagyobb hőmérséklet, °C
  // V: a vantaai Varanto közölt adatai (GWh, m³, °C); next: az épülő vääksyi tároló, MWh; salt: az Andasol 1 sóolvadékos tárolója, MWh
  // Feltevés: c a kőzúzalék fajhője, kJ/kgK; a töltés is P teljesítményű; back: a hőből ennyi %-ban lenne villamos energia; cop: hőszivattyú; w0–w1: a víztároló használható hőfoklépcsője, °C
  var D = { P: 1, E: 100, m: 2000, h: 13, d: 15, win: 7, sum: 30, sh: 7, sd: 4, sm: 100, hot: 600, V: { E: 90, V: 1100000, t: 140, y: 2030 }, next: 250, salt: 1010, c: 1, back: 35, cop: 3, w0: 50, w1: 90 };
  D.dT = D.E * 3.6e6 / (D.m * 1000 * D.c);                                               // átlagos fölmelegedés tele, °C
  D.vol = Math.PI * D.d * D.d / 4 * D.h; D.dens = D.E * 1000 / D.vol;                    // a torony térfogata, m³, és a hő köbméterenként, kWh
  D.water = 970 * 4.19 * (D.w1 - D.w0) / 3600;                                           // meleg víz köbméterenként, kWh
  D.sv = function (h, d) { return 2 / h + 4 / d; };                                      // felület / térfogat egy hengernél, 1/m
  D.ratio = D.sv(D.sh, D.sd) / D.sv(D.h, D.d); D.dWin = D.E / D.win / D.P; D.dSum = D.E / D.sum / D.P;   // naponta ennyi óra töltés pótolja a hőt
  T.HEAT = D;
  T.heatPhysics = function (v) {
    var q = Math.max(0, Math.min(100, v == null || isNaN(v) ? 0 : +v)) / 100;
    return { q: q, empty: q === 0, full: q === 1, E: D.E * q, dT: D.dT * q, win: D.win * q, sum: D.sum * q, left: D.E * (1 - q) / D.P };
  };

  // ---------------------------------------------------------------- rajz: balra a szélerőmű és a fűtőszál, középen a torony, jobbra a hőcserélő és a házak
  var G = 420;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }
  function part(id, s) { return '<g data-p="' + id + '">' + s + "</g>"; }
  function rect(x, y, w, h, c, r) { return '<rect class="' + (c || "w") + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }
  function pipe(d, c, id) { return '<path class="q-pb" d="' + d + '"/><path class="q-ar ' + c + '"' + (id ? ' data-k="' + id + '"' : "") + ' d="' + d + '"/>'; }
  function blades(x, y, r) { return [0, 120, 240].map(function (a) { var t = a * Math.PI / 180, p = function (u, v) { return (x + u * Math.sin(t) + v * Math.cos(t)).toFixed(1) + " " + (y - u * Math.cos(t) + v * Math.sin(t)).toFixed(1); }; return '<path class="w" d="M' + p(4, -3) + " L" + p(r * 0.3, -6) + " L" + p(r, 0) + " L" + p(4, 3) + ' Z"/>'; }).join(""); }
  function house(x, w) { return '<path class="w o" d="M' + x + " " + G + " V372 L" + (x + w / 2) + " 346 L" + (x + w) + " 372 V" + G + ' Z"/>' + rect(x + w / 2 - 6, 386, 12, 14, "q-win", 1); }
  function plant() {
    var s = part("src", '<path class="ln" d="M126 ' + G + " L129 132 H135 L138 " + G + '"/>' + blades(132, 128, 76) + '<circle class="w" cx="132" cy="128" r="6"/>' + mu(132, 446, tr("szélerőmű", "wind turbine"), "middle") + '<path class="elb" d="M138 402 H250"/><path class="el" data-k="ch" d="M138 402 H250"/>' + k(196, 388, D.P + " MW"));
    s += part("heater", pipe("M430 390 H340", "c", "ch") + pipe("M295 250 V204 H436", "h", "ch") + rect(250, 250, 90, 170, "w", 5) + '<path class="q-coil" data-k="glow" d="M266 276 H324 V288 H266 V300 H324 V312 H266 V324 H324"/><circle class="w" cx="295" cy="378" r="22"/><g class="spin" data-k="cfan" style="--rs:1.2s;transform-origin:295px 378px"><path class="ln m" d="M295 360 V396 M277 378 H313 M282 365 L308 391 M308 365 L282 391"/></g>' + mu(284, 236, tr("fűtőszál", "heating coil"), "end") + dt(295, 446, tr("ventilátor", "fan"), "middle"));
    s += part("tower", '<path class="w" d="M398 162 L550 112 L702 162 Z"/><path class="q-ins" fill-rule="evenodd" d="M408 ' + G + " V162 H692 V" + G + " Z M432 404 V184 H668 V404 Z" + '"/>' + mu(550, 98, tr("vastag hőszigetelés", "thick insulation"), "middle"));
    s += part("sand", rect(432, 206, 236, 198, "q-s0") + '<g data-k="hot"><rect class="q-s1" x="452" y="218" width="196" height="174" rx="26"/><rect class="q-s2" x="482" y="236" width="136" height="138" rx="26"/></g>' + '<path class="q-duct" d="M436 204 H470 V386 H436 M470 204 H510 V386 M510 204 H550 V386 M550 204 H590 V386 M590 204 H630 V386 M630 204 H664 M470 386 H664"/>' + k(550, 300, "", "middle", "mwh") + mu(550, 362, tr("kőzúzalék", "crushed rock"), "middle"));
    s += part("hx", pipe("M664 204 H780 V250", "h", "dis") + pipe("M735 390 H664", "c", "dis") + rect(735, 250, 90, 170, "w", 5) + '<path class="q-hx" d="M750 270 H810 V286 H750 V302 H810 V318 H750 V334 H810 V350 H750"/><circle class="w" cx="762" cy="386" r="18"/><g class="spin" data-k="dfan" style="--rs:1.4s;transform-origin:762px 386px"><path class="ln m" d="M762 371 V401 M747 386 H777"/></g>' + mu(800, 236, tr("hőcserélő", "heat exchanger"), "start"));
    s += part("town", pipe("M825 300 H850 V434 H1016", "h", "dis") + pipe("M1016 448 H838 V336 H825", "c", "dis") + house(872, 44) + house(926, 44) + house(980, 44) + mu(948, 330, tr("távhő", "district heating"), "middle"));
    return s;
  }
  function pnl(x) { return '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>'; }
  // ---- két torony méretarányosan: a nagynak kisebb a felülete ahhoz képest, amennyit tárol
  function sizePanel() {
    var x = -26, B = 900, u = 13, cyl = function (cx, h, d, c) { var w = d * u, t = B - h * u; return '<path class="' + c + '" d="M' + (cx - w / 2) + " " + t + " V" + B + " H" + (cx + w / 2) + " V" + t + ' Z"/><ellipse class="w" cx="' + cx + '" cy="' + t + '" rx="' + w / 2 + '" ry="' + Math.max(5, w * 0.09).toFixed(1) + '"/>'; };
    return pnl(x) + '<path class="ln thin" d="M' + (x + 30) + " " + B + " H" + (x + 510) + '"/>' + cyl(x + 118, D.sh, D.sd, "q-cy") + cyl(x + 370, D.h, D.d, "q-cy") + k(x + 118, B - D.sh * u - 22, nf(D.sm, 0) + " t") + k(x + 370, B - D.h * u - 30, nf(D.m, 0) + " t") + mu(x + 118, 926, D.sd + " × " + D.sh + " m", "middle") + mu(x + 370, 926, D.d + " × " + D.h + " m", "middle") + mu(x + 118, 954, "Kankaanpää", "middle") + mu(x + 370, 954, "Pornainen", "middle");
  }
  // ---- az ár egy héten át (elvi rajz): az olcsó órákban tölt
  function price(t) { return 0.5 + 0.26 * Math.sin(2 * Math.PI * (t * 7 - 0.3)) + 0.2 * Math.sin(2 * Math.PI * t * 1.4 + 2.4) + 0.07 * Math.sin(2 * Math.PI * t * 14 + 1); }
  T.heatPrice = price;
  function pricePanel() {
    var x = 560, X0 = x + 40, W = 460, B = 890, H = 180, d = "", on = "", i, open = false, y; D.cheap = 0;
    for (i = 0; i <= 336; i++) { y = B - H * price(i / 336); d += (i ? " L" : "M") + (X0 + W * i / 336).toFixed(1) + " " + y.toFixed(1); var c = price(i / 336) < 0.42; if (c) D.cheap += 0.5; if (c && !open) { on += "M" + (X0 + W * i / 336).toFixed(1) + " " + B; open = true; } if (open) on += " L" + (X0 + W * i / 336).toFixed(1) + " " + y.toFixed(1); if (open && (!c || i === 336)) { on += " V" + B + " Z"; open = false; } }
    return pnl(x) + '<path class="q-on" d="' + on + '"/><path class="ln thin" d="M' + X0 + " 690 V" + B + " H" + (X0 + W + 6) + '"/><path class="q-pr" d="' + d + '"/>' + mu(X0 + 6, 684, tr("a villamos energia ára", "price of electricity"), "start") + mu(X0 + W, 684, tr("elvi rajz", "schematic"), "end") + mu(X0 + W / 2, 918, tr("egy hét", "one week"), "middle") + rect(X0, 940, 14, 14, "q-on", 2) + mu(X0 + 22, 952, tr("ilyenkor tölt", "charging now"), "start");
  }
  // ---- a tárolók mérete: a körök területe arányos a hővel
  function bigPanel() {
    var x = 1146, B = 900, r = function (e) { return 118 * Math.sqrt(e / (D.V.E * 1000)); }, c = function (cx, e, cl) { return '<circle class="' + cl + '" cx="' + cx + '" cy="' + (B - r(e)).toFixed(1) + '" r="' + r(e).toFixed(1) + '"/>'; };
    return pnl(x) + '<path class="ln thin" d="M' + (x + 26) + " " + B + " H" + (x + 514) + '"/>' + c(x + 84, D.E, "q-s2") + c(x + 226, D.salt, "q-salt") + c(x + 390, D.V.E * 1000, "q-wat") + k(x + 84, B - 40, nf(D.E, 0) + " MWh") + k(x + 226, B - 58, nf(D.salt, 0) + " MWh") + k(x + 390, B - 112, nf(D.V.E * 1000, 0) + " MWh") + mu(x + 84, 926, tr("kő", "rock"), "middle") + mu(x + 226, 926, tr("sóolvadék", "molten salt"), "middle") + mu(x + 390, 926, tr("forró víz", "hot water"), "middle") + mu(x + 270, 956, tr("a körök területe a tárolt hő", "the circle areas show the stored heat"), "middle");
  }
  // ---- mi lesz egy egységnyi villamos energiából
  function backPanel() {
    var x = 1732, m = 100 * D.cop, row = function (y, t, v, c, l) { return mu(x + 32, y, t, "start") + rect(x + 32, y + 12, 380 * v / m, 30, c, 4) + k(x + 46 + 380 * v / m, y + 34, nf(v, 0), "start"); };
    return pnl(x) + row(684, tr("villamos energia, amit beteszünk", "electricity put in"), 100, "q-b0") + row(762, tr("hő a kőtorony után", "heat from the rock tower"), 100, "q-s2") + row(840, tr("hő hőszivattyúval", "heat from a heat pump"), 100 * D.cop, "q-b1") + row(918, tr("villamos energia a hőből", "electricity made from the heat"), D.back, "q-b0");
  }

  function svg() { return '<path class="ground" d="M-900 ' + G + ' H2600 V1500 H-900 Z"/>' + plant() + part("size", sizePanel()) + part("price", pricePanel()) + part("big", bigPanel()) + part("back", backPanel()); }
  function pc(x) { return [x - 18, 628, 576, 357.1]; }
  var CAM = { all: [70, -50, 960, 595.2], ch: [50, 80, 640, 396.8], sand: [340, 80, 580, 359.6], dis: [420, 80, 640, 396.8], size: pc(-26), price: pc(560), big: pc(1146), back: pc(1732) };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.heatPhysics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, W = ["src", "heater", "tower", "sand", "hx", "town"], d1 = function (v) { return nf(v, v < 10 ? 1 : 0); };
    var ex = small("A finnországi Pornainen közölt adataival: " + nf(D.E, 0) + " MWh, " + D.P + " MW.", "With the published data of Pornainen, Finland: " + nf(D.E, 0) + " MWh, " + D.P + " MW.");
    var now = p.empty ? tr("A torony most <b>üres</b>: a kő kihűlt.", "The tower is <b>empty</b> now: the rock has cooled down.") : tr("Most <b>" + nf(p.E, 0) + " MWh</b> hő van a toronyban.", "The tower holds <b>" + nf(p.E, 0) + " MWh</b> of heat now.");
    return [
      { id: "all", cam: "all", on: W, inset: "lv", set: 60,
        kick: tr("Az egész", "The whole"), title: tr("Villamos energia, amelyből meleg otthon lesz", "Electricity that becomes a warm home"),
        text: tr("<p>Ez a torony nem villamos energiát ad vissza, hanem <b>hőt</b>. Amikor sok a szél- és a napenergia, fölforrósít egy nagy halom zúzott követ.</p><p>A kő napokig, hetekig meleg marad, és közben fűti a falut. A sajtó <b>homokakkumulátornak</b> hívja.</p>", "<p>This tower does not give back electricity but <b>heat</b>. When there is plenty of wind and solar energy, it heats up a large pile of crushed rock.</p><p>The rock stays warm for days or weeks and heats the village meanwhile. The press calls it a <b>sand battery</b>.</p>"), calc: now + ex },
      { id: "ch", cam: "ch", on: ["src", "heater", "sand", "tower"], inset: "lv", set: 20,
        kick: tr("Töltés", "Charging"), title: tr("Mint egy óriási hajszárító", "Like a giant hairdryer"),
        text: tr("<p>A villamos energia egy <b>fűtőszálat</b> izzít, akár a hajszárítóban. Egy ventilátor levegőt fúj át rajta.</p><p>A forró levegő csövekben járja végig a követ, és átadja neki a hőt. Aztán lehűlve visszatér, és kezdi elölről.</p>", "<p>Electricity makes a <b>heating coil</b> glow, just as in a hairdryer. A fan blows air across it.</p><p>The hot air flows through pipes in the rock and gives it its heat. Then it returns, cooled down, and starts again.</p>"),
        calc: p.full ? tr("A torony <b>tele van</b>, most nem tölt.", "The tower is <b>full</b> and is not charging.") + ex : tr("Innen még <b>" + nf(p.left, 0) + " óra</b> töltés, és tele lesz.", "Another <b>" + nf(p.left, 0) + " hours</b> of charging and it will be full.") + small("Feltevés: " + D.P + " MW-tal tölt, közben nem fűt, és nem veszít.", "Assumption: it charges at " + D.P + " MW, without heating or losses meanwhile.") },
      { id: "sand", cam: "sand", on: ["sand", "tower"], inset: "lv", set: 100,
        kick: tr("Miért kő?", "Why rock?"), title: tr("Nem forr föl, nem ég, nem kopik", "It does not boil, burn or wear out"),
        text: tr("<p>A víz 100 foknál fölforr. A kő bírja: egy ilyen torony közepe akár <b>" + D.hot + " fokos</b> is lehet, nyomás nélkül.</p><p>A töltet itt egy kályhagyár mellékterméke, <b>zúzott zsírkő</b>. Belül forró, a fala felé egyre hűvösebb.</p>", "<p>Water boils at 100 degrees. Rock can take more: the middle of such a tower can reach <b>" + D.hot + " degrees</b>, without pressure.</p><p>The filling here is a by-product of a stove factory, <b>crushed soapstone</b>. It is hot inside and cooler towards the wall.</p>"),
        calc: (p.empty ? now : tr("A teljes halom most átlagosan <b>" + nf(p.dT, 0) + " fokkal</b> melegebb, mint üresen.", "On average the whole pile is <b>" + nf(p.dT, 0) + " degrees</b> warmer now than when empty.")) + small("Számolva " + nf(D.m, 0) + " tonnára, feltett fajhővel. A " + D.hot + " °C a kisebb, kankaanpääi toronyról közölt érték.", "Calculated for " + nf(D.m, 0) + " tonnes with an assumed heat capacity. The " + D.hot + " °C is published for the smaller tower in Kankaanpää.") },
      { id: "size", cam: "size", on: ["size"], set: 100,
        kick: tr("A méret", "The size"), title: tr("Minél nagyobb, annál lassabban hűl", "The bigger, the slower it cools"),
        text: tr("<p>A hő a felületen át szökik meg. A nagy toronynak a tartalmához képest <b>kevés a felülete</b>, ezért lassabban hűl ki. Ugyanezért marad tovább meleg a nagy fazék leves.</p><p>Az első finn torony még kicsi volt, a második már <b>húszszor</b> annyi követ őriz.</p>", "<p>Heat escapes through the surface. For what it holds, a large tower has <b>little surface</b>, so it cools down more slowly. A big pot of soup stays warm longer for the same reason.</p><p>The first Finnish tower was still small; the second one holds <b>twenty times</b> as much rock.</p>"),
        calc: tr("Egy köbméterre a kis toronynál <b>" + nf(D.ratio, 1) + "-szer</b> annyi felület jut.", "For each cubic metre the small tower has <b>" + nf(D.ratio, 1) + " times</b> as much surface.") + small("Számolva a két torony közölt méretéből, hengernek véve.", "Calculated from the published sizes of the two towers, taken as cylinders.") },
      { id: "dis", cam: "dis", on: ["hx", "town", "sand", "tower"], inset: "lv", set: 100,
        kick: tr("Fűtés", "Heating"), title: tr("A kő hője a radiátorba kerül", "The heat of the rock reaches the radiators"),
        text: tr("<p>Ha hő kell, a ventilátor a <b>forró kövön</b> át fújja a levegőt. A hőcserélőben ez melegíti föl a távhő vizét.</p><p>A víz a föld alatti csövekben jut el a házakhoz, majd lehűlve visszajön. Télen gyorsan, nyáron lassan ürül a torony.</p>", "<p>When heat is needed, the fan blows air through the <b>hot rock</b>. In the heat exchanger this warms the water of the district heating.</p><p>The water reaches the houses in underground pipes and returns cooled. The tower empties quickly in winter and slowly in summer.</p>"),
        calc: (p.empty ? tr("A torony üres, a ventilátor <b>áll</b>.", "The tower is empty and the fan <b>stands still</b>.") : tr("Ennyi hő télen kb. <b>" + d1(p.win) + " napra</b>, nyáron kb. <b>" + nf(p.sum, 0) + " napra</b> elég.", "This heat lasts about <b>" + d1(p.win) + " days</b> in winter and about <b>" + nf(p.sum, 0) + " days</b> in summer.")) + small("Közölt adat: tele közel egy hétig télen, közel egy hónapig nyáron. Az arányos rész számolva.", "Published: when full, almost a week in winter and almost a month in summer. The proportional share is calculated.") },
      { id: "price", cam: "price", on: ["price"], set: 60,
        kick: tr("Mikor tölt?", "When does it charge?"), title: tr("Megvárja az olcsó órákat", "It waits for the cheap hours"),
        text: tr("<p>A sima villanyfűtésnek azonnal kell az energia, akkor is, ha drága. A torony viszont <b>válogathat</b>: elég, ha naponta néhány órát tölt.</p><p>Akkor kapcsol be, amikor sok a szél vagy a nap, és <b>olcsó</b> a villamos energia. Ezzel a hálózatnak is segít.</p>", "<p>Ordinary electric heating needs its energy at once, even when it is expensive. The tower can <b>choose</b>: it only has to charge for a few hours a day.</p><p>It switches on when there is plenty of wind or sun and electricity is <b>cheap</b>. That helps the grid as well.</p>"),
        calc: tr("Naponta télen kb. <b>" + nf(D.dWin, 0) + " óra</b>, nyáron kb. <b>" + nf(D.dSum, 0) + " óra</b> töltés pótolja a hőt.", "About <b>" + nf(D.dWin, 0) + " hours</b> of charging a day replace the heat in winter, about <b>" + nf(D.dSum, 0) + " hours</b> in summer.") + small("Számolva a közölt adatokból, " + D.P + " MW-os töltéssel. A görbe elvi rajz, nem valódi ár.", "Calculated from the published data, charging at " + D.P + " MW. The curve is schematic, not a real price.") },
      { id: "big", cam: "big", on: ["big"], set: 60,
        kick: tr("Kő, só vagy víz?", "Rock, salt or water?"), title: tr("A legnagyobbhoz víz kell", "The biggest ones use water"),
        text: tr("<p>Köbméterenként a kőtorony nem tárol többet, mint a meleg víz. Az előnye a <b>forrósága</b>: gőzt is tud adni az iparnak.</p><p>A legnagyobb tárolókban mégis víz van. Vantaában három <b>barlangot</b> vájnak a sziklába: a nyári hőt télre teszik el bennük. A naphőerőművek <b>olvadt sót</b> használnak.</p>", "<p>Per cubic metre the rock tower stores no more than warm water does. Its advantage is being <b>hot</b>: it can even supply steam to industry.</p><p>The largest stores use water all the same. In Vantaa three <b>caverns</b> are being dug into the rock to keep summer heat for the winter. Solar thermal plants use <b>molten salt</b>.</p>"),
        calc: tr("A vantaai tároló <b>" + nf(D.V.E * 1000 / D.E, 0) + " kőtoronnyal</b> ér föl.", "The Vantaa store equals <b>" + nf(D.V.E * 1000 / D.E, 0) + " rock towers</b>.") + small("Közölt: " + D.V.E + " GWh, " + D.V.t + " °C-os víz, várhatóan " + D.V.y + "-ra készül el. Só: Andasol 1. Köbméterenként: kő " + nf(D.dens, 0) + ", víz " + nf(D.water, 0) + " kWh, számolva.", "Published: " + D.V.E + " GWh, water at " + D.V.t + " °C, expected in " + D.V.y + ". Salt: Andasol 1. Per cubic metre: rock " + nf(D.dens, 0) + ", water " + nf(D.water, 0) + " kWh, calculated.") },
      { id: "back", cam: "back", on: ["back"], set: 60,
        kick: tr("Mire nem jó?", "What is it not for?"), title: tr("Hőből rossz üzlet villamos energiát csinálni", "Turning heat back into electricity is a bad deal"),
        text: tr("<p>Villamos energiából könnyű hőt csinálni, visszafelé viszont a <b>nagyobbik része elvész</b>. Ezért a kőtorony fűtésre való, nem az esti lámpákhoz.</p><p>Fűteni sem ez a legtakarékosabb. Egy <b>hőszivattyú</b> ugyanannyi villamos energiából kb. háromszor annyi hőt ad, de forró gőzt nem.</p>", "<p>Making heat out of electricity is easy, but on the way back <b>most of it is lost</b>. So the rock tower is for heating, not for lamps in the evening.</p><p>It is not the thriftiest way to heat either. From the same electricity a <b>heat pump</b> gives about three times as much heat, but no hot steam.</p>"),
        calc: tr("100 egységből hőként <b>közel 100</b>, villamos energiaként csak kb. <b>" + D.back + "</b> hasznosulna.", "Of 100 units <b>almost 100</b> could be used as heat, but only about <b>" + D.back + "</b> as electricity.") + small("Feltevések: " + D.back + " % egy kis gőzturbinával, háromszoros hőszivattyú; a tároló hővesztesége nincs benne.", "Assumptions: " + D.back + "% with a small steam turbine, a heat pump factor of three; the heat loss of the store is not included.") },
      { id: "why", cam: "all", on: W, inset: "lv", set: 60,
        kick: tr("Hol tart ma?", "Where does it stand?"), title: tr("Finnországban már fűtenek vele", "In Finland it already heats homes"),
        text: tr("<p>Pornainenben 2025 nyara óta működik a kőtorony, és a helyi távhő szennyezését a tervek szerint <b>közel hetven százalékkal</b> csökkenti.</p><p>Vääksyben két és félszer ekkora épül, 2027 nyarára ígérik. Magyarországi kőtoronyról nem tudunk, de távhő sok hazai városban van.</p>", "<p>In Pornainen the rock tower has been working since the summer of 2025. It is planned to cut the emissions of the local district heating by <b>almost seventy per cent</b>.</p><p>One two and a half times as large is being built in Vääksy and promised for the summer of 2027. We know of none in Hungary, but many Hungarian towns have district heating.</p>"), calc: now + ex }
    ];
  }
  function lvInset(st) {
    var p = T.heatPhysics(st.v), F = ' font-size="10.5" font-family="inherit"', row = function (y, t, v, c) { return '<text x="0" y="' + (y + 11) + '" fill="#a3b6b1"' + F + ">" + t + '</text><rect x="3" y="' + (y + 15) + '" width="200" height="10" rx="3" fill="#26323a"/><rect x="3" y="' + (y + 15) + '" width="' + (200 * v).toFixed(1) + '" height="10" rx="3" fill="' + c + '"/>'; };
    return "<h4>" + tr("Mennyi hő van benne?", "How much heat is inside?") + '</h4><svg viewBox="0 0 210 60">' + row(0, tr("tárolt hő: ", "stored heat: ") + nf(p.E, 0) + " MWh", p.q, "#ff9f6b") + row(30, tr("télen elég: ", "lasts in winter: ") + nf(p.win, 1) + tr(" nap", " days"), p.q, "#7fc4e6") + "</svg>";
  }

  function apply(st, c) {
    var p = T.heatPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); };
    each("hot", function (e) { e.style.opacity = (0.95 * p.q).toFixed(3); }); each("mwh", function (e) { e.textContent = nf(p.E, 0) + " MWh"; });
    each("ch", function (e) { e.style.display = p.full ? "none" : ""; }); each("dis", function (e) { e.style.display = p.empty ? "none" : ""; });
    each("glow", function (e) { e.classList.toggle("off", p.full); }); each("cfan", function (e) { e.classList.toggle("still", p.full); }); each("dfan", function (e) { e.classList.toggle("still", p.empty); });
  }

  T.register("heat", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 100, step: 5, def: 60, hu: "Töltöttség", en: "Charge level", fmt: function (v) { return nf(v, 0) + tr(" %", "%"); } },
    insets: [{ id: "lv", pos: "l", w: 226, dyn: true, html: lvInset }],
    aria: function () { return tr("Kővel töltött hőtároló animált metszete: fűtőszál, szigetelt torony, hőcserélő, távhővezeték és házak, lépésenként nagyítva", "Animated section of a rock-filled heat store: heating coil, insulated tower, heat exchanger, district heating pipes and houses, zoomed step by step"); },
    src: function () { return tr("Szemléltető metszet; nem egy konkrét telep rajza, és nem méretarányos.", "Illustrative section; not the drawing of a specific plant, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
