/* EuroPhase – vezetett jelenet: kis moduláris reaktor (SMR), tervezett típus (E28n), a GFTour nyilvántartásába regisztrálva.
   A csúszka a teljesítmény; nullánál a reaktor áll, és a medencébe merülő csövek hűtik. A maradékhő görbéje a leállás utáni hét napot mutatja.
   A fizika tiszta függvény (GFTour.smrPhysics, GFTour.smrDecay); levezetés, források és feltevések: docs/40. Példa: a BWRX–300 közölt adatai; a rajz szemléltető. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // Közölt: P villamos, Q hőteljesítmény, MW; days ennyi napig hűt magától; first az első blokk, common a közös létesítmények, all a négy blokk, milliárd kanadai dollár (Darlington); paks egy mai paksi blokk, epr egy EPR blokk, MW
  // Feltevés: T0 a leállás előtti üzemidő, s; dh a medence vizének fölmelegítése és hv az elforralása, MJ/kg; use éves kihasználás; hu Magyarország évi villamosenergia-fogyasztása, TWh
  var D = { P: 300, Q: 870, days: 7, n: 4, first: 6.1, common: 1.6, all: 20.9, paks: 500, epr: 1600, T0: 3.15e7, dh: 0.31, hv: 2.26, use: 0.9, hu: 47 };
  // Way–Wigner: a maradékhő aránya t másodperccel a leállás után
  T.smrDecay = function (t) { t = Math.max(1, +t || 1); return 0.0622 * (Math.pow(t, -0.2) - Math.pow(t + D.T0, -0.2)); };
  // ugyanennek az összege 0-tól t-ig, a teljes hőteljesítmény másodperceiben
  T.smrHeat = function (t) { return 0.0622 / 0.8 * (Math.pow(t, 0.8) - Math.pow(t + D.T0, 0.8) + Math.pow(D.T0, 0.8)); };
  D.d1 = D.Q * T.smrDecay(86400);                                                       // MW egy nap múlva
  D.W = D.Q * T.smrHeat(D.days * 86400) / (D.dh + D.hv) / 1000;                         // m³ víz forr el a hét nap alatt
  D.twh = D.P * 8.76 * D.use / 1000;                                                    // évi termelés, TWh
  D.one = D.first + D.common; D.next = (D.all - D.one) / (D.n - 1);                     // az első blokk közös létesítményekkel; a következők darabja, milliárd
  T.SMR = D;
  T.smrPhysics = function (v) {
    var q = Math.max(0, Math.min(100, v == null || isNaN(v) ? 100 : +v)) / 100;
    return { q: q, off: q === 0, el: D.P * q, th: D.Q * q, waste: (D.Q - D.P) * q, circ: Math.cbrt(q) };
  };

  // ---------------------------------------------------------------- rajz: balra az akna a reaktorral, fölötte a medence; jobbra a turbinacsarnok, a hálózat és a hűtővíz
  var G = 320, AY = 232;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }
  function part(id, s) { return '<g data-p="' + id + '">' + s + "</g>"; }
  function rect(x, y, w, h, c, r) { return '<rect class="' + (c || "w") + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }
  function wire(d) { return '<path class="elb" d="' + d + '"/><path class="el" data-k="el" d="' + d + '"/>'; }
  function run(d, c, id) { return '<path class="sm-run ' + c + '" data-k="' + id + '" d="' + d + '"/>'; }
  function pipe(d, c, id) { return '<path class="sm-pipe" d="' + d + '"/>' + run(d, c, id); }
  function blades(xs) { return xs.map(function (x, i) { var r = 15 + 0.22 * (x - 560); return '<g class="bs" style="--ph:' + (-((i * 0.31 + 0.2) % 1)).toFixed(2) + ";transform-origin:" + x + "px " + AY + 'px"><path class="ln bl" d="M' + x + " " + (AY - r).toFixed(1) + " V" + (AY + r).toFixed(1) + '"/></g>'; }).join(""); }
  // hűtőcső a medencében: gőz föl, víz vissza
  function cooler(m) {
    var X = function (x) { return m * (x - 285) + 285; }, up = "M" + X(262) + " 306 V272 H" + X(160) + " V200", coil = "M" + X(160) + " 200 H" + X(228) + " V214 H" + X(160) + " V228 H" + X(228) + " V242", dn = "M" + X(228) + " 242 V288 H" + X(236) + " V366 H" + X(250);
    return '<path class="sm-pipe" d="' + up + '"/><path class="sm-pipe" d="' + dn + '"/><path class="sm-coil" d="' + coil + '"/>' + run(up, "s", "ic") + run(coil, "w", "ic") + run(dn, "w", "ic") + run("M" + X(196) + " 172 V136", "s", "ic");
  }
  function plant() {
    var s = part("shaft", rect(120, 300, 330, 285, "sm-con") + rect(138, 300, 294, 267, "sm-in") + '<path class="w o" d="M120 320 V120 H450 V320 H432 V138 H138 V320 Z"/>' + mu(285, 616, tr("betonakna", "concrete shaft"), "middle"));
    s += part("pool", rect(138, 260, 294, 14, "sm-con") + rect(139, 178, 292, 82, "wtr") + '<path class="ln thin" d="M139 178 H431"/>' + mu(285, 166, tr("vízmedence", "water pool"), "middle"));
    s += part("cont", rect(200, 284, 170, 278, "sm-steel", 16) + '<path class="ln thin" d="M370 530 H456"/>' + dt(462, 536, tr("acélburok", "steel containment"), "start"));
    s += part("ves", rect(245, 296, 80, 256, "w o", 34) + '<path class="sm-wat" d="M247 352 H323 V518 Q323 550 285 550 Q247 550 247 518 Z"/><path class="ln thin" d="M247 352 H323"/><path class="ln" d="M264 468 V384 M306 468 V384 M274.500 468 V392 M285 468 V392 M295.500 468 V392"/>' + run("M279.500 464 V360 M290.500 464 V360", "h", "rn") + run("M255.500 366 V536 H270", "w", "rn") + run("M314.500 366 V536 H300", "w", "rn") + mu(106, 404, tr("reaktor", "reactor"), "end"));
    s += part("core", rect(263, 470, 44, 54, "glow", 3) + '<path class="ln" d="M269 474 V520 M277 474 V520 M285 474 V520 M293 474 V520 M301 474 V520"/><path class="ln thin" d="M263 498 L112 498"/>' + mu(106, 504, tr("üzemanyag", "fuel"), "end"));
    s += part("ic", cooler(1) + cooler(-1)) + part("steam", pipe("M321 316 H478 V232 H556", "s", "rn")) + part("feed", pipe("M584 384 H323", "w", "rn"));
    s += part("hall", '<path class="w o" d="M520 320 V150 H790 V320 H778 V162 H532 V320 Z"/>' + rect(556, 336, 128, 74, "sm-in", 4)) + part("tur", '<path class="w" d="M556 214 L664 188 V276 L556 250 Z"/><path class="ln m" d="M544 232 H764"/><g class="rot" data-k="rot">' + blades([570, 586, 602, 618, 634, 650]) + "</g>" + run("M620 276 V334", "s", "rn") + mu(612, 134, tr("gőzturbina", "steam turbine"), "middle"));
    s += part("gen", rect(686, 200, 74, 64, "w", 5) + rect(694, 206, 58, 12, "f-cu", 2) + rect(694, 246, 58, 12, "f-cu", 2) + k(723, 300, "", "middle", "mw") + mu(723, 188, tr("generátor", "generator"), "middle"));
    s += part("cond", rect(560, 340, 120, 66, "w", 6) + '<path class="ln thin" d="M572 354 H680 M572 366 H680 M572 378 H680 M572 390 H680"/>' + mu(620, 440, tr("kondenzátor", "condenser"), "middle"));
    s += part("cool", '<path class="sm-lake" d="M930 320 H1200 V356 H962 Z"/>' + pipe("M950 338 V392 H680", "w", "rn") + pipe("M680 356 H912 V330 H940", "h", "rn") + mu(966, 426, tr("hűtővíz", "cooling water"), "middle"));
    return s + part("grid", wire("M760 232 H812 V196 H1700") + '<path class="ln" d="M846 ' + G + " L860 176 L874 " + G + " M836 196 H884 M842 214 H878 M850 264 L867 204 M870 264 L853 204" + '"/>' + mu(872, 158, tr("hálózat", "grid"), "middle"));
  }
  function pnl(x) { return '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>'; }
  // ---- maradékhő a leállás után
  function decayPanel() {
    var x = -26, X0 = x + 74, W = 420, B = 896, m = 20, X = function (d) { return X0 + W * d / 7; }, Y = function (mw) { return B - 190 * Math.min(1, mw / m); }, d = "", i, day, first = null;
    for (i = 0; i <= 160; i++) { day = 7 * Math.pow(i / 160, 3); var mw = D.Q * T.smrDecay(day * 86400); if (mw > m) continue; if (first === null) first = day; d += (d ? " L" : "M") + X(day).toFixed(1) + " " + Y(mw).toFixed(1); }
    var pt = function (dd, t, dy) { var y = D.Q * T.smrDecay(dd * 86400); return '<circle class="sm-pt" cx="' + X(dd).toFixed(1) + '" cy="' + Y(y).toFixed(1) + '" r="6"/>' + k(X(dd) + 12, Y(y) + dy, t, "start"); };
    return pnl(x) + '<path class="sm-area" d="' + d + " L" + X(7) + " " + B + " L" + X(first).toFixed(1) + " " + B + ' Z"/><path class="sm-cv" d="' + d + '"/><path class="ln thin" d="M' + X0 + " 696 V" + B + " H" + (X0 + W + 12) + '"/>' + pt(1 / 24, nf(D.Q * T.smrDecay(3600), 0) + " MW " + tr("egy óra múlva", "after one hour"), -10) + pt(1, nf(D.d1, 1) + " MW " + tr("egy nap múlva", "after one day"), -16) + pt(7, "", 0) + k(X(7), Y(D.Q * T.smrDecay(7 * 86400)) - 16, nf(D.Q * T.smrDecay(7 * 86400), 1) + " MW", "end") + mu(X0 - 6, 682, tr("maradék hő", "remaining heat"), "start") + [0, 1, 3, 5, 7].map(function (n) { return mu(X(n), 922, String(n), "middle"); }).join("") + mu(x + 270, 956, tr("nap a leállás után", "days after the shutdown"), "middle");
  }
  function bars(x, rows, max, W) { return pnl(x) + rows.map(function (r, i) { var y = r[4] || 700 + i * 96, w = W * r[1] / max; return mu(x + 32, y, r[0], "start") + rect(x + 32, y + 14, w, 32, r[2], 3) + k(x + 44 + w, y + 37, r[3], "start"); }).join(""); }
  function sizePanel() { return bars(560, [[tr("tervezett SMR", "planned SMR"), D.P, "sm-b0", nf(D.P, 0) + " MW"], [tr("egy paksi blokk", "one Paks unit"), D.paks, "sm-b1", nf(D.paks, 0) + " MW"], [tr("egy EPR blokk", "one EPR unit"), D.epr, "sm-b1", nf(D.epr, 0) + " MW"]], D.epr, 350); }
  function costPanel() {
    var x = 1146, B = 880, H = 21, bar = function (cx, v, c, t, l) { return rect(cx - 55, B - H * v, 110, H * v, c, 3) + k(cx, B - H * v - 14, t) + mu(cx, 908, l, "middle"); };
    return pnl(x) + bar(x + 150, D.one, "sm-b2", nf(D.one, 1), tr("az első", "the first")) + bar(x + 390, D.next, "sm-b0", nf(D.next, 1), tr("a következők", "the next ones")) + '<path class="ln thin" d="M' + (x + 40) + " " + B + " H" + (x + 500) + '"/>' + mu(x + 270, 676, tr("terv, blokkonként", "plan, per unit"), "middle") + mu(x + 270, 952, tr("milliárd kanadai dollár", "billion Canadian dollars"), "middle");
  }
  // ---- hol tart ma: [hely, fok 1–4]; 1 szándék, 2 előkészítés, 3 épül, 4 működik
  T.smrPlans = [[["Kanada", "Canada"], 3], [["Egyesült Királyság", "United Kingdom"], 2], [["Csehország", "Czechia"], 2], [["Lengyelország", "Poland"], 2], [["Magyarország", "Hungary"], 1]];
  function planPanel() {
    var x = 1732, names = [null, tr("szándék", "intention"), tr("előkészítés", "preparation"), tr("épül", "under construction")], s = pnl(x);
    T.smrPlans.forEach(function (r, i) { var y = 682 + i * 61, j; s += mu(x + 32, y, tr(r[0][0], r[0][1]), "start") + k(x + 292, y + 26, names[r[1]], "start"); for (j = 0; j < 4; j++) s += rect(x + 32 + j * 62, y + 10, 56, 18, j < r[1] ? "sm-b0" : "sm-no", 3); });
    return s;
  }

  function svg() { return '<path class="ground" d="M-900 ' + G + ' H2600 V1500 H-900 Z"/>' + plant() + part("dec", decayPanel()) + part("size", sizePanel()) + part("cost", costPanel()) + part("plan", planPanel()); }
  function pc(x) { return [x - 18, 628, 576, 357.1]; }
  var CAM = { all: [-60, -68, 1120, 694.4], ves: [40, 280, 490, 303.8], tur: [440, 96, 620, 384.4], sha: [-20, 70, 890, 551.8], cool: [30, 100, 510, 316.2], dec: pc(-26), size: pc(560), cost: pc(1146), plan: pc(1732) };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.smrPhysics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, W = ["shaft", "pool", "cont", "ves", "core", "ic", "steam", "feed", "hall", "tur", "gen", "cond", "cool", "grid"], pct = function (v) { return nf(v, 0) + tr(" %", "%"); };
    var ex = small("Terv: a BWRX–300 típus közölt adataival, " + nf(D.P, 0) + " MW.", "Plan: with the published data of the BWRX–300 type, " + nf(D.P, 0) + " MW.");
    var now = p.off ? tr("A reaktor most <b>áll</b>.", "The reactor <b>stands still</b> now.") : tr("Most <b>" + nf(p.el, 0) + " MW-ot</b> ad.", "It gives <b>" + nf(p.el, 0) + " MW</b> now.");
    return [
      { id: "all", cam: "all", on: W, set: 100,
        kick: tr("Az egész", "The whole"), title: tr("Kis atomerőmű, félig a föld alatt", "A small nuclear plant, half underground"),
        text: tr("<p>Ez egy <b>terv</b> rajza: ilyen erőmű még sehol sem működik. Az első Kanadában épül, Európában több ország készül rá.</p><p>A kis moduláris reaktor, röviden <b>SMR</b>, ugyanúgy uránt hasít, mint a nagyok. Kisebb, és a darabjait gyárban, sorozatban akarják készíteni.</p>", "<p>This drawing shows a <b>plan</b>: no such plant is in operation anywhere yet. The first is being built in Canada, and several countries in Europe are preparing for one.</p><p>The small modular reactor, <b>SMR</b> for short, splits uranium just like the large ones. It is smaller, and its parts are to be made in factories, in series.</p>"), calc: now + ex },
      { id: "ves", cam: "ves", on: ["ves", "core", "cont"], inset: "en", set: 100,
        kick: tr("A reaktor", "The reactor"), title: tr("Szivattyú nélkül kering a víz", "The water circulates without pumps"),
        text: tr("<p>Az uránrudak között <b>fölforr</b> a víz. A buborékos víz könnyebb, ezért magától fölszáll, a hidegebb pedig a fal mentén lesüllyed.</p><p>Ehhez <b>magas tartály</b> kell: úgy húz, mint egy kémény. A legtöbb mai reaktorban nagy szivattyúk végzik ezt.</p>", "<p>The water <b>boils</b> between the uranium rods. Water with bubbles is lighter, so it rises by itself, while the colder water sinks along the wall.</p><p>This takes a <b>tall vessel</b>: it draws like a chimney. In most of today's reactors, large pumps do this.</p>"),
        calc: (p.off ? now : tr("A keringés most a legnagyobb <b>" + pct(p.circ * 100) + "-a</b>.", "The circulation is now <b>" + pct(p.circ * 100) + "</b> of its maximum.")) + small("Egyszerű becslés: a keringés a hő köbgyökével nő.", "Simple estimate: the circulation grows with the cube root of the heat.") },
      { id: "tur", cam: "tur", on: ["hall", "tur", "gen", "cond", "cool", "steam", "feed", "grid"], inset: "en", set: 100,
        kick: tr("A gőz útja", "The path of the steam"), title: tr("Egyenesen a turbinába megy", "Straight into the turbine"),
        text: tr("<p>Itt nincs külön gőzfejlesztő. A reaktorban keletkezett gőz <b>maga hajtja</b> a turbinát, aztán lehűl, és vízként visszamegy.</p><p>Így kevesebb gép kell. Cserébe a gőz kissé sugárzó, ezért a turbinát üzem közben <b>vastag falak</b> árnyékolják.</p>", "<p>There is no separate steam generator here. The steam made in the reactor <b>drives the turbine itself</b>, then it cools down and returns as water.</p><p>So fewer machines are needed. In return the steam is slightly radioactive, so <b>thick walls</b> shield the turbine during operation.</p>"),
        calc: (p.off ? now : tr("Most <b>" + nf(p.th, 0) + " MW</b> hőből <b>" + nf(p.el, 0) + " MW</b> villamos energia lesz.", "Now <b>" + nf(p.th, 0) + " MW</b> of heat become <b>" + nf(p.el, 0) + " MW</b> of electricity.")) + small("Közölt adatok; ez " + nf(D.P / D.Q * 100, 0) + " %-os hatásfok. A többi hőt a hűtővíz viszi el.", "Published data; this is an efficiency of " + nf(D.P / D.Q * 100, 0) + "%. The cooling water takes the rest of the heat.") },
      { id: "sha", cam: "sha", on: ["shaft", "cont", "ves", "core", "pool"], set: 100,
        kick: tr("Az akna", "The shaft"), title: tr("A földbe süllyesztett reaktor", "A reactor sunk into the ground"),
        text: tr("<p>A reaktor mély, kerek <b>betonaknában</b> áll. A föld is védi, és kevesebb építmény kell a felszínen.</p><p>A tartályt zárt <b>acélburok</b> veszi körül. Ennek kell bent tartania a sugárzó anyagot, ha valami elromlik.</p>", "<p>The reactor stands in a deep, round <b>concrete shaft</b>. The ground protects it too, and fewer structures are needed on the surface.</p><p>The vessel is surrounded by a closed <b>steel containment</b>. It has to keep the radioactive material inside if something goes wrong.</p>"),
        calc: tr("Évente kb. <b>" + nf(D.twh, 1) + " TWh-t</b> adna, a magyar fogyasztás huszadát.", "It would give about <b>" + nf(D.twh, 1) + " TWh</b> a year, a twentieth of what Hungary uses.") + small("Számolva " + nf(D.use * 100, 0) + " %-os kihasználással és évi " + nf(D.hu, 0) + " TWh fogyasztással; mindkettő kerekített feltevés.", "Calculated with " + nf(D.use * 100, 0) + "% utilisation and a consumption of " + nf(D.hu, 0) + " TWh a year; both are rounded assumptions.") },
      { id: "cool", cam: "cool", on: ["ic", "pool", "ves", "core"], set: 0,
        kick: tr("Hűtés leállás után", "Cooling after a shutdown"), title: tr("Villamos energia nélkül is hűti magát", "It cools itself even without electricity"),
        text: tr("<p>Leállás után az üzemanyag még <b>napokig melegszik</b>. A gőz ilyenkor a tető alatti medencébe merülő csövekbe száll, ott lecsapódik, és visszafolyik.</p><p>Nem kell hozzá <b>szivattyú</b>, és nem kell gombot nyomni. A medence vize lassan elforr, és viszi a hőt.</p>", "<p>After a shutdown the fuel <b>keeps heating for days</b>. The steam then rises into pipes in the pool under the roof, condenses there and flows back.</p><p>This needs <b>no pump</b>, and nobody has to press a button. The water of the pool slowly boils away and carries off the heat.</p>"),
        calc: (p.off ? tr("A reaktor most <b>áll</b>, de egy nap múlva is <b>" + nf(D.d1, 1) + " MW</b> hőt ad.", "The reactor <b>stands still</b> now, but a day later it still gives <b>" + nf(D.d1, 1) + " MW</b> of heat.") : tr("Most jár a reaktor, a medence pihen. <b>Húzd nullára</b> a csúszkát!", "The reactor is running now and the pool rests. <b>Move the slider to zero</b>!")) + small("Számolva egy ismert közelítő képlettel (Way–Wigner), egy év üzem után.", "Calculated with a well-known approximate formula (Way–Wigner), after one year of operation.") },
      { id: "dec", cam: "dec", on: ["dec"], set: 0,
        kick: tr("A maradék hő", "The remaining heat"), title: tr("Hét napra elég a víz", "Enough water for seven days"),
        text: tr("<p>A leállás pillanatában a hő még a teljes <b>hat százaléka</b>. Egy óra múlva egy százalék, egy nap múlva kevesebb, mint fél.</p><p>A gyártó szerint a medence <b>hét napig</b> elég. Utána elég vizet tölteni bele, és tovább hűt.</p>", "<p>At the moment of the shutdown the heat is still <b>six percent</b> of the full value. After an hour it is one percent, after a day less than half a percent.</p><p>According to the manufacturer the pool lasts for <b>seven days</b>. After that it is enough to add water, and it goes on cooling.</p>"),
        calc: tr("Hét nap alatt kb. <b>" + nf(Math.round(D.W / 100) * 100, 0) + " m³</b> víz forrna el.", "About <b>" + nf(Math.round(D.W / 100) * 100, 0) + " m³</b> of water would boil away in seven days.") + small("A hét nap közölt érték, a vízmennyiség saját számítás.", "The seven days are a published value, the amount of water is our own calculation.") },
      { id: "size", cam: "size", on: ["size"], set: 100,
        kick: tr("A méret", "The size"), title: tr("Öt kell egy nagy helyett", "It takes five to replace a large one"),
        text: tr("<p>Egy nagy, mai blokk annyi villamos energiát ad, mint <b>öt</b> ilyen kicsi. Miért jó mégis?</p><p>Mert <b>sorozatban</b> készülhet: ha sok az egyforma, gyorsabban és olcsóbban mehet. Kisebb hálózatra vagy egy bezárt szénerőmű helyére is befér.</p>", "<p>A large modern unit gives as much electricity as <b>five</b> of these small ones. So why build them?</p><p>Because they can be made <b>in series</b>: with many of the same kind, it may go faster and cost less. They also suit smaller grids or the site of a closed coal plant.</p>"),
        calc: tr("Egy mai paksi blokk <b>" + nf(D.paks / D.P, 1) + "</b> ilyennek felel meg.", "One of today's Paks units equals <b>" + nf(D.paks / D.P, 1) + "</b> of these.") + small("Közölt teljesítmények, kerekítve. Az EPR a finnországi Olkiluoto 3 típusa.", "Published power ratings, rounded. The EPR is the type of Olkiluoto 3 in Finland.") },
      { id: "cost", cam: "cost", on: ["cost"], set: 100,
        kick: tr("Az ára", "The cost"), title: tr("Az első a legdrágább", "The first one costs the most"),
        text: tr("<p>Kanadában az első blokkot a közös létesítményekkel együtt <b>" + nf(D.one, 1) + " milliárd</b> kanadai dollárra tervezték. A következők már jóval olcsóbbak lennének.</p><p>Az építtető 2026 őszén közölte: az első <b>drágább lesz, és később készül el</b>. Az új ár még nem ismert.</p>", "<p>In Canada the first unit, together with the shared facilities, was planned at <b>" + nf(D.one, 1) + " billion</b> Canadian dollars. The next ones would cost much less.</p><p>In autumn 2026 the owner announced that the first one <b>will cost more and be finished later</b>. The new price is not known yet.</p>"),
        calc: tr("A terv szerint a következők darabja <b>" + nf(D.next, 1) + " milliárd</b>.", "According to the plan the next ones cost <b>" + nf(D.next, 1) + " billion</b> each.") + small("Számolva a négy blokkra 2025-ben jóváhagyott " + nf(D.all, 1) + " milliárdból.", "Calculated from the " + nf(D.all, 1) + " billion approved for four units in 2025.") },
      { id: "plan", cam: "plan", on: ["plan"], set: 100,
        kick: tr("Hol tart ma?", "Where does it stand?"), title: tr("Magyarország is érdeklődik", "Hungary is interested too"),
        text: tr("<p>Csehország, Lengyelország és az Egyesült Királyság <b>előkészítő szerződéseket</b> kötött. Az indulást a 2030-as évekre teszik.</p><p>Magyarországon 2025-ben <b>szándéknyilatkozatot</b> írtak alá. Ez még nem döntés az építésről.</p>", "<p>Czechia, Poland and the United Kingdom have signed <b>preparatory contracts</b>. They expect the start in the 2030s.</p><p>In Hungary a <b>letter of intent</b> was signed in 2025. That is not yet a decision to build.</p>"),
        calc: tr("A világon <b>két</b> kis reaktoros erőmű termel: Oroszországban és Kínában.", "Two plants with small reactors are producing worldwide, <b>in Russia and China</b>.") + small("A Stanford Egyetem összesítése; más típusok, mint ez. Egy harmadik, kínai blokk indulásáról a források eltérnek.", "Compiled by Stanford University; other types than this one. Sources differ on the start of a third unit, in China.") }
    ];
  }
  function enInset(st) {
    var p = T.smrPhysics(st.v), F = ' font-size="10.5" font-family="inherit"', row = function (y, t, v, c) { return '<text x="0" y="' + (y + 11) + '" fill="#a3b6b1"' + F + ">" + t + '</text><rect x="3" y="' + (y + 15) + '" width="200" height="10" rx="3" fill="#26323a"/><rect x="3" y="' + (y + 15) + '" width="' + (200 * v).toFixed(1) + '" height="10" rx="3" fill="' + c + '"/>'; };
    return "<h4>" + tr("Hőből villamos energia", "Heat into electricity") + '</h4><svg viewBox="0 0 210 60">' + row(0, tr("hő: ", "heat: ") + nf(p.th, 0) + " MW", p.q, "#ffb36b") + row(30, tr("villamos: ", "electricity: ") + nf(p.el, 0) + " MW", p.q * D.P / D.Q, "#ffcf6b") + "</svg>";
  }

  function apply(st, c) {
    var p = T.smrPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); };
    ["rn", "el"].forEach(function (id) { each(id, function (e) { e.style.display = p.off ? "none" : ""; }); }); each("ic", function (e) { e.style.display = p.off ? "" : "none"; });
    each("rot", function (e) { e.classList.toggle("still", p.off); }); el.style.setProperty("--rs", (0.8 / Math.max(0.2, p.q)).toFixed(2) + "s"); el.style.setProperty("--fl", p.off ? "0.35" : (0.5 + 0.7 * p.q).toFixed(2));
    each("mw", function (e) { e.textContent = nf(p.el, 0) + " MW"; });
  }

  T.register("smr", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 100, step: 5, def: 100, hu: "Teljesítmény", en: "Power", fmt: function (v) { return nf(v, 0) + tr(" %", "%"); } },
    insets: [{ id: "en", pos: "l", w: 226, dyn: true, html: enInset }],
    aria: function () { return tr("Tervezett kis moduláris reaktor animált metszete: földbe süllyesztett betonakna a reaktorral, fölötte vízmedence hűtőcsövekkel, mellette turbina, generátor és hálózat, lépésenként nagyítva", "Animated section of a planned small modular reactor: a concrete shaft in the ground with the reactor, above it a water pool with cooling pipes, next to it the turbine, generator and grid, zoomed step by step"); },
    src: function () { return tr("Szemléltető metszet egy tervezett típusról; nem egy konkrét telep rajza, és nem méretarányos.", "Illustrative section of a planned type; not the drawing of a specific plant, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
