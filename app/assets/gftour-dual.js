/* EuroPhase – vezetett jelenet: úszó naperőmű és agrár-napelem, egy terület két haszonnal (E28p), a GFTour nyilvántartásába regisztrálva.
   A csúszka a lefedettség: a terület hány százaléka fölött van napelem; nullánál nincs termelés. Balra víztározó úszó táblákkal, jobbra szántóföld magas állványon álló táblákkal.
   A fizika tiszta függvény (GFTour.dualPhysics); levezetés, források és feltevések: docs/40. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- számítás
  // Feltevés: pm egy m² napelem csúcsteljesítménye, kW; yr éves termelés, kWh/kW; park egy szokásos, földre telepített naperőmű lefedettsége; shade a termés ennyivel csökken teljes lefedettségnél
  // ev egy tó évi párolgása, m; cut a takart felület párolgása ennyivel kisebb
  // Közölt: y17, y18 a heggelbachi mérés területhaszna, %; min a német előírás legkisebb termése; wor úszó lehetőség a világ tározóin, dem a világ villamosenergia-igénye (2025), TWh; cov a tanulmány lefedettsége
  var D = { pm: 0.21, yr: 1200, park: 0.45, shade: 0.55, max: 0.6, ev: 0.9, cut: 0.7, y17: 160, y18: 186, min: 0.66, wor: 9434, dem: 31779, cov: 30, cool: [5, 10] };
  T.DUAL = D;
  T.dualPhysics = function (v) {
    var c = Math.max(0, Math.min(D.max * 100, v == null || isNaN(v) ? 35 : +v)) / 100, mw = 10 * D.pm * c;
    return { c: c, off: c === 0, mw: mw, mwh: mw * D.yr, crop: 1 - D.shade * c, el: c / D.park, both: 1 - D.shade * c + c / D.park, water: 1e4 * D.ev * D.cut * c, lake: 1e4 * D.ev };
  };
  var R = T.dualPhysics(35);
  // a nyolc rajzolt tábla közül ennyi látszik, és ebben a sorrendben kerülnek be
  var ORDER = [0, 4, 2, 6, 1, 5, 3, 7];
  function shown(c) { return Math.round(c / D.max * 8); }

  // ---------------------------------------------------------------- rajz: balra a tározó, középen a part az inverterrel, jobbra a szántóföld; a Nap fent
  var G = 320, WY = 332;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }
  function part(id, s) { return '<g data-p="' + id + '">' + s + "</g>"; }
  function rect(x, y, w, h, c, r) { return '<rect class="' + (c || "w") + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }
  function wire(d) { return '<path class="elb" d="' + d + '"/><path class="el" data-k="el" d="' + d + '"/>'; }
  function eight(f) { return ORDER.map(function (p, n) { return f(p, n); }).join(""); }
  // egy fénysugár: rövid (a táblán ér véget) és hosszú (a vízig vagy a növényig) változat
  function ray(x, y0, yp, yb, n) { return '<path class="du-ray" d="M' + (x - 10) + " " + y0 + " L" + x + " " + yp + '"/><path class="du-ray" data-k="r' + n + '" d="M' + x + " " + yp + " L" + (x + 6) + " " + yb + '"/>'; }
  function lake() {
    var s = part("lake", '<path class="du-wat" d="M-900 ' + WY + " H470 L400 456 H-900 Z" + '"/>' + mu(120, 408, tr("víztározó", "reservoir"), "middle"));
    s += part("evap", '<g data-k="ev">' + [22, 74, 126, 178, 230, 282, 334, 386].map(function (x, i) { return '<path class="du-ev" style="animation-delay:' + (-0.4 * i).toFixed(1) + 's" d="M' + x + " 326 q6 -12 0 -24 q-6 -12 0 -24" + '"/>'; }).join("") + "</g>");
    s += part("anch", '<path class="ln thin" d="M-14 336 L30 448 M352 336 L306 448"/>' + rect(18, 446, 26, 10, "w", 2) + rect(294, 446, 26, 10, "w", 2) + dt(56, 446, tr("horgony", "anchor"), "start"));
    s += part("flot", eight(function (p, n) { var x = -24 + 52 * p; return '<g data-k="u' + n + '">' + rect(x, 324, 32, 13, "du-fl", 4) + '<path class="ln thin" d="M' + (x + 5) + " 324 V318 M" + (x + 28) + " 324 V306" + '"/><path class="du-pv" d="M' + (x + 1) + " 319 L" + (x + 32) + " 304" + '"/></g>'; }) + mu(160, 262, tr("úszó napelemek", "floating panels"), "middle"));
    return s + part("raysl", eight(function (p, n) { return ray(-8 + 52 * p, 90, 308, 328, n); }));
  }
  function shore() {
    return part("inve", wire("M372 330 H420 V300 H490") + rect(490, 262, 66, 58, "w o", 4) + '<path class="ln" d="M500 304 q8 -14 16 0 t16 0 M500 276 H546 M500 284 H546"/>' + mu(523, 356, tr("inverter", "inverter"), "middle") + wire("M690 300 H556")) + part("grid", wire("M530 262 V132 H610 H1700") + '<path class="ln" d="M594 ' + G + " L610 108 L626 " + G + " M582 132 H638 M588 154 H632 M598 262 L620 154 M622 262 L600 154" + '"/>' + mu(610, 90, tr("hálózat", "grid"), "middle"));
  }
  function field() {
    var s = part("crop", '<g data-k="cr" style="transform-origin:0 320px">' + (function () { var d = "", x; for (x = 660; x < 1400; x += 13) d += "M" + x + " 320 q-1 -12 -6 -18 M" + x + " 320 q1 -13 6 -20 M" + x + " 320 V298 "; return '<path class="du-crop" d="' + d + '"/>'; })() + "</g>" + mu(930, 366, tr("termés", "crops"), "middle"));
    s += part("trac", '<g transform="translate(756 0)"><path class="w o" d="M6 306 V276 H30 V258 H60 V290 H66 V306 Z"/><path class="ln thin" d="M34 262 H56 V278 H34 Z M14 276 V262"/><circle class="du-tyre" cx="50" cy="304" r="16"/><circle class="w" cx="50" cy="304" r="6"/><circle class="du-tyre" cx="14" cy="310" r="10"/><circle class="w" cx="14" cy="310" r="4"/></g>' + dt(792, 250, tr("traktor", "tractor"), "middle"));
    s += part("agri", '<path class="ln" d="M672 320 V214 M776 320 V214 M880 320 V214 M984 320 V214 M1088 320 V214 M1192 320 V214 M664 214 H1200"/>' + eight(function (p, n) { var x = 672 + 52 * p; return '<g data-k="u' + n + '"><path class="ln thin" d="M' + (x + 20) + " 214 V206" + '"/><path class="du-pv" d="M' + (x + 4) + " 214 L" + (x + 36) + " 198" + '"/></g>'; }) + mu(900, 170, tr("magas napelemek", "raised panels"), "middle"));
    return s + part("raysf", eight(function (p, n) { return ray(692 + 52 * p, 60, 206, 300, n) + '<path class="du-ray" d="M' + (706 + 52 * p) + " 60 L" + (720 + 52 * p) + ' 300"/>'; }));
  }
  function sun() { var s = "", i; for (i = 0; i < 12; i++) { var a = i * Math.PI / 6; s += "M" + (330 + 34 * Math.cos(a)).toFixed(1) + " " + (10 + 34 * Math.sin(a)).toFixed(1) + " L" + (330 + 46 * Math.cos(a)).toFixed(1) + " " + (10 + 46 * Math.sin(a)).toFixed(1) + " "; } return part("suns", '<circle class="du-sun" cx="330" cy="10" r="25"/><path class="du-sr" d="' + s + '"/>' + mu(392, 16, tr("Nap", "Sun"), "start")); }
  function pnl(x) { return '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>'; }
  function bars(x, rows, max, W, dy) { return rows.map(function (r, i) { var y = 684 + i * (dy || 68), w = Math.max(3, W * r[1] / max); return mu(x + 32, y, r[0], "start") + rect(x + 32, y + 12, w.toFixed(1), 26, r[2], 3) + k(x + 44 + w, y + 32, r[3], "start"); }).join(""); }
  // ---- mennyit ér egy hektár, ha mindkettő van rajta
  function lerPanel() {
    var x = -26, pc = function (v) { return nf(v, 0) + tr(" %", "%"); }, X = x + 32 + 200;
    return pnl(x) + bars(x, [[tr("termés", "crops"), 100 * R.crop, "du-b1", pc(100 * R.crop)], [tr("villamos energia", "electricity"), 100 * R.el, "du-b0", pc(100 * R.el)], [tr("együtt", "together"), 100 * R.both, "du-b2", pc(100 * R.both)], [tr("mérés, 2018 nyara", "measured, summer 2018"), D.y18, "du-b2", pc(D.y18)]], 100, 200, 70) + '<path class="ln thin" stroke-dasharray="5 5" d="M' + X + " 672 V948" + '"/>';
  }
  // ---- nappal a nap, este a víz ugyanazon a kábelen
  function hybPanel() {
    var x = 560, X = function (h) { return x + 50 + 440 * h / 24; }, B = 890, H = 150, i, sol = "M" + X(6) + " " + B, hy = "", sv = function (h) { return h <= 6 || h >= 19 ? 0 : Math.pow(Math.sin(Math.PI * (h - 6) / 13), 1.3); };
    for (i = 0; i <= 52; i++) { var h = 6 + 13 * i / 52; sol += " L" + X(h).toFixed(1) + " " + (B - H * sv(h)).toFixed(1); }
    hy = "M" + X(16) + " " + B; for (i = 0; i <= 28; i++) { var q = 16 + 7 * i / 28, e = Math.min(1, (q - 16) / 2.4, (23 - q) / 0.8); hy += " L" + X(q).toFixed(1) + " " + (B - H * Math.max(0, Math.min(e, 1 - sv(q)))).toFixed(1); }
    return pnl(x) + '<path class="du-a0" d="' + sol + ' Z"/><path class="du-a1" d="' + hy + ' Z"/><path class="ln thin" stroke-dasharray="5 5" d="M' + X(0) + " " + (B - H - 6) + " H" + X(24) + '"/><path class="ln thin" d="M' + X(0) + " " + B + " H" + X(24) + '"/>' + mu(x + 50, B - H - 22, tr("a kábel határa", "limit of the cable"), "start") + k(X(12.5), B - 60, tr("napelem", "solar")) + k(X(20.4), B - 60, tr("víz", "hydro")) + [0, 6, 12, 18, 24].map(function (h) { return mu(X(h), B + 32, String(h), "middle"); }).join("") + mu(x + 270, 956, tr("óra", "hour"), "middle");
  }
  function worPanel() { var x = 1146; return pnl(x) + bars(x, [[tr("a világ villamosenergia-igénye", "the world's electricity demand"), D.dem, "du-b1", nf(D.dem, 0) + " TWh"], [tr("úszó napelem a tározókon", "floating solar on reservoirs"), D.wor, "du-b0", nf(D.wor, 0) + " TWh"]], D.dem, 340, 116) + mu(x + 270, 948, tr("egy év, ha a tározók 30 %-a takart", "a year, with 30% of the reservoirs covered"), "middle"); }
  // ---- hol tart ma: [hely, MW, úszó?]
  T.dualPlaces = [[["Tützpatz, Németország", "Tuetzpatz, Germany"], 76, 0], [["Perthes, Franciaország", "Perthes, France"], 74, 1], [["Obourg, Belgium", "Obourg, Belgium"], 31, 1], [["Alqueva, Portugália", "Alqueva, Portugal"], 5, 1]];
  function nowPanel() { var x = 1732, key = function (cx, c, t) { return rect(cx, 936, 18, 18, c, 3) + mu(cx + 28, 951, t, "start"); }; return pnl(x) + bars(x, T.dualPlaces.map(function (r) { return [tr(r[0][0], r[0][1]), r[1], r[2] ? "du-b0" : "du-b1", nf(r[1], 0) + " MW"]; }), 76, 360, 62) + key(x + 32, "du-b0", tr("úszó", "floating")) + key(x + 240, "du-b1", tr("szántón", "on farmland")); }

  function svg() { return '<path class="ground" d="M-900 456 H400 L476 ' + G + ' H2600 V1500 H-900 Z"/>' + sun() + lake() + shore() + field() + part("ler", lerPanel()) + part("hyb", hybPanel()) + part("wor", worPanel()) + part("nowd", nowPanel()); }
  function pc(x) { return [x - 18, 628, 576, 357.1]; }
  var CAM = { all: [-60, -68, 1120, 694.4], flo: [-56, 190, 470, 291.4], coo: [-10, 236, 360, 223.2], agr: [650, 130, 430, 266.6], lig: [690, 40, 480, 297.6], ler: pc(-26), hyb: pc(560), wor: pc(1146), nowd: pc(1732) };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.dualPhysics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, W = ["suns", "lake", "flot", "anch", "inve", "grid", "agri", "crop", "trac", "raysl", "raysf"], pct = function (v) { return nf(v, 0) + tr(" %", "%"); }, r100 = function (v) { return nf(Math.round(v / 100) * 100, 0); };
    var none = tr("Napelem nélkül a termelés <b>áll</b>.", "Without panels the generation <b>stands still</b>.");
    return [
      { id: "all", cam: "all", on: W, set: 35,
        kick: tr("Az egész", "The whole"), title: tr("Egy terület, két haszon", "One area, two uses"),
        text: tr("<p>A naperőmű sok helyet kér. Van, ahol ezt <b>meg lehet osztani</b>: a tározó vize fölött vagy a szántóföld fölött.</p><p>Balra <b>úszó naperőmű</b>, jobbra <b>agrár-napelem</b>. A csúszkával azt állítod, a terület mekkora része legyen napelem alatt.</p>", "<p>A solar plant needs much space. In some places this can be <b>shared</b>: above the water of a reservoir or above farmland.</p><p>On the left a <b>floating plant</b>, on the right <b>agrivoltaics</b>. With the slider you set how much of the area lies under panels.</p>"),
        calc: (p.off ? none : tr("Egy hektár most évente kb. <b>" + r100(p.mwh) + " MWh-t</b> ad.", "One hectare now gives about <b>" + r100(p.mwh) + " MWh</b> a year.")) + small("Számolva: " + nf(D.pm * 1000, 0) + " W/m² napelem, kilowattonként évi " + nf(D.yr, 0) + " kWh (magyarországi, kerekített érték).", "Calculated: panels of " + nf(D.pm * 1000, 0) + " W/m², " + nf(D.yr, 0) + " kWh a year per kilowatt (rounded value for Hungary).") },
      { id: "flo", cam: "flo", on: ["flot", "anch", "lake", "inve"], set: 35,
        kick: tr("Az úszó naperőmű", "The floating plant"), title: tr("Műanyag úszók tartják a vízen", "Plastic floats carry it on the water"),
        text: tr("<p>A táblák zárt, levegővel telt <b>úszókon</b> ülnek. Kötelek és horgonyok tartják a helyükön, de hagyják, hogy a vízzel együtt emelkedjenek és süllyedjenek.</p><p>Lapos szögben állnak, hogy a <b>szél</b> ne kapjon beléjük.</p>", "<p>The panels sit on closed <b>floats</b> filled with air. Ropes and anchors hold them in place but let them rise and fall with the water.</p><p>They lie at a flat angle, so that the <b>wind</b> cannot catch them.</p>"),
        calc: (p.off ? none : tr("Egy hektár vízen most <b>" + nf(p.mw, 1) + " MW</b> napelem úszik.", "Now <b>" + nf(p.mw, 1) + " MW</b> of panels float on one hectare of water.")) + small("Számolva. Portugáliában, Alquevában 5 MW úszik kb. 4 hektáron.", "Calculated. At Alqueva in Portugal, 5 MW float on about 4 hectares.") },
      { id: "coo", cam: "coo", on: ["flot", "lake", "evap"], set: 35,
        kick: tr("Víz és napelem", "Water and panels"), title: tr("A víz hűti, a tábla árnyékolja", "The water cools, the panel shades"),
        text: tr("<p>A forró napelem kevesebbet ad. A víz fölött <b>hűvösebb</b> van, ezért itt többet termelhet, mint a szárazföldön. Mérésenként eltér, mennyivel.</p><p>Cserébe a táblák árnyékolják a vizet, így <b>kevesebb párolog el</b>.</p>", "<p>A hot panel gives less. It is <b>cooler</b> above the water, so it can produce more here than on land. How much more differs between measurements.</p><p>In return the panels shade the water, so <b>less evaporates</b>.</p>"),
        calc: (p.off ? none + " " + tr("Hektáronként kb. " + r100(p.lake) + " m³ víz párolog el évente.", "About " + r100(p.lake) + " m³ of water evaporate per hectare a year.") : tr("Hektáronként évi <b>" + r100(p.water) + " m³</b> víz marad meg.", "<b>" + r100(p.water) + " m³</b> of water are saved per hectare a year.")) + small("Becslés: évi 90 cm párolgás, és a takart részen " + nf(D.cut * 100, 0) + " %-kal kevesebb (feltevés).", "Estimate: 90 cm of evaporation a year, and " + nf(D.cut * 100, 0) + "% less where it is covered (assumption).") },
      { id: "agr", cam: "agr", on: ["agri", "crop", "trac"], set: 35,
        kick: tr("Az agrár-napelem", "Agrivoltaics"), title: tr("Alatta elfér a traktor", "A tractor fits underneath"),
        text: tr("<p>A táblák magas állványon állnak, a sorok között <b>rés</b> marad. A föld alattuk szántóföld marad: vetni, permetezni, aratni lehet.</p><p>Van egyszerűbb fajta is: <b>függőleges</b> táblasorok a földek között, vagy legelő a táblák alatt.</p>", "<p>The panels stand on a tall frame with <b>gaps</b> between the rows. The land below stays farmland: you can sow, spray and harvest.</p><p>There are simpler kinds too: <b>upright</b> rows between the fields, or pasture under the panels.</p>"),
        calc: (p.off ? none : tr("A termés most kb. <b>" + pct(100 * p.crop) + "-a</b> a megszokottnak.", "The harvest is now about <b>" + pct(100 * p.crop) + "</b> of the usual.")) + small("Egyszerű becslés egy átlagos évre. A német előírás legalább " + nf(D.min * 100, 0) + " %-ot kér.", "Simple estimate for an average year. The German rule asks for at least " + nf(D.min * 100, 0) + "%.") },
      { id: "lig", cam: "lig", on: ["raysf", "agri", "crop", "suns"], set: 0,
        kick: tr("Kié legyen a fény?", "Who gets the light?"), title: tr("Amit a tábla elvesz, a növény nem kapja", "What the panel takes, the plant misses"),
        text: tr("<p>Tábla nélkül minden fény a növényé. Minél több a tábla, annál több a villamos energia, de annál <b>kisebb a termés</b>.</p><p>Forró, száraz nyáron fordulhat a kocka: az <b>árnyék</b> véd a kiszáradástól, és a termés nőhet is.</p>", "<p>Without panels all the light belongs to the plants. The more panels, the more electricity, but the <b>smaller the harvest</b>.</p><p>In a hot, dry summer this can turn around: the <b>shade</b> protects against drying out, and the harvest may even grow.</p>"),
        calc: (p.off ? none + " " + tr("Húzd <b>jobbra</b> a csúszkát!", "Move the slider to the <b>right</b>!") : tr("Termés: <b>" + pct(100 * p.crop) + "</b>, villamos energia: <b>" + pct(100 * p.el) + "</b>.", "Harvest: <b>" + pct(100 * p.crop) + "</b>, electricity: <b>" + pct(100 * p.el) + "</b>.")) + small("Számolva egy csak szántó és egy csak naperőmű hektárhoz mérve.", "Calculated against a hectare used only for farming and one used only for solar.") },
      { id: "ler", cam: "ler", on: ["ler"], set: 35,
        kick: tr("Mit ér együtt?", "What is it worth together?"), title: tr("Egy hektár annyit ér, mint másfél", "One hectare is worth one and a half"),
        text: tr("<p>Külön-külön mindkettő kevesebb, mint amikor egyedül van. <b>Együtt</b> mégis többet adnak, mint ha a földet kettéosztanánk.</p><p>Németországban, Heggelbachban <b>megmérték</b>: 2017-ben " + pct(D.y17) + ", a forró 2018-as nyáron " + pct(D.y18) + " jött ki.</p>", "<p>Each of them alone gives less than when it has the land to itself. <b>Together</b> they still give more than if the land were divided.</p><p>In Heggelbach in Germany this was <b>measured</b>: " + pct(D.y17) + " in 2017 and " + pct(D.y18) + " in the hot summer of 2018.</p>"),
        calc: tr("Számolva " + nf(100 * R.crop, 0) + " + " + nf(100 * R.el, 0) + " = <b>" + pct(100 * R.both) + "</b>.", "Calculated: " + nf(100 * R.crop, 0) + " + " + nf(100 * R.el, 0) + " = <b>" + pct(100 * R.both) + "</b>.") + small("35 %-os lefedettség. A mérés a Fraunhofer ISE-é; a 2018-as érték a burgonyára vonatkozik.", "Coverage of 35%. Measured by Fraunhofer ISE; the 2018 value refers to potatoes.") },
      { id: "hyb", cam: "hyb", on: ["hyb"], set: 35,
        kick: tr("Vízerőmű mellett", "Next to a hydro plant"), title: tr("Nappal a nap, este a víz", "Sun by day, water in the evening"),
        text: tr("<p>Sok tározónál már van <b>vízerőmű</b> és erős távvezeték. Nappal a napelem használja, este a víz.</p><p>Így nem kell új kábel, és a vizet estére lehet <b>tartogatni</b>, amikor drágább az energia. Alquevában így működik.</p>", "<p>Many reservoirs already have a <b>hydro plant</b> and a strong power line. The panels use it by day, the water in the evening.</p><p>So no new cable is needed, and the water can be <b>kept</b> for the evening, when energy is more expensive. This is how Alqueva works.</p>"),
        calc: tr("Alqueva: <b>5 MW</b> úszó napelem egy szivattyús tározón, évi 7,5 GWh.", "Alqueva: <b>5 MW</b> of floating solar on a pumped storage reservoir, 7.5 GWh a year.") + small("Közölt adat (EDP). A görbe szemléltetés, nem mérés.", "Published data (EDP). The curve is an illustration, not a measurement.") },
      { id: "wor", cam: "wor", on: ["wor"], set: 35,
        kick: tr("Mennyi lehetne?", "How much could there be?"), title: tr("A világ igényének közel harmada", "Almost a third of the world's demand"),
        text: tr("<p>Egy tanulmány 114 555 víztározót nézett végig. Ha mindegyik <b>30 %-át</b> takarnák, évi " + nf(D.wor, 0) + " TWh jönne ki.</p><p>Ez <b>elméleti</b> felső érték. A halászat, a madarak, a hajózás és a víz minősége sok helyen határt szab.</p>", "<p>A study looked at 114,555 reservoirs. If <b>30%</b> of each were covered, they would give " + nf(D.wor, 0) + " TWh a year.</p><p>This is a <b>theoretical</b> upper value. Fishing, birds, shipping and water quality set limits in many places.</p>"),
        calc: tr("Ez a világ igényének <b>" + pct(100 * D.wor / D.dem) + "-a</b>.", "This is <b>" + pct(100 * D.wor / D.dem) + "</b> of the world's demand.") + small("Közölt adatok: Nature Sustainability (2023), a 2025-ös igény az Embertől; tározónként legfeljebb 30 km².", "Published data: Nature Sustainability (2023), the demand of 2025 from Ember; at most 30 km² per reservoir.") },
      { id: "now", cam: "nowd", on: ["nowd"], set: 35,
        kick: tr("Hol tart ma?", "Where does it stand?"), title: tr("Európában már nagyban is épül", "Europe is already building it at scale"),
        text: tr("<p>A legnagyobb úszó naperőmű <b>Franciaországban</b> van, régi kavicsbányák taván. A legnagyobb német agrár-napelem egyik részén <b>tyúkok</b> élnek a táblák alatt, a másikon szántóföld van.</p><p>Magyarországon nagyobb ilyen telepről <b>nem találtunk</b> adatot.</p>", "<p>The largest floating plant is in <b>France</b>, on the lakes of old gravel pits. At the largest German agrivoltaic site <b>hens</b> live under some of the panels, and the rest is farmland.</p><p>We found <b>no data</b> on a larger site of this kind in Hungary.</p>"),
        calc: tr("A négy bemutatott telep együtt <b>" + nf(T.dualPlaces.reduce(function (a, r) { return a + r[1]; }, 0), 0) + " MW</b>.", "The four sites shown have <b>" + nf(T.dualPlaces.reduce(function (a, r) { return a + r[1]; }, 0), 0) + " MW</b> together.") + small("Közölt adatok (Vattenfall, Q Energy, TotalEnergies, EDP), kerekítve.", "Published data (Vattenfall, Q Energy, TotalEnergies, EDP), rounded.") }
    ];
  }
  function apply(st, c) {
    var p = T.dualPhysics(st.v), el = c.svg, m = shown(p.c), i, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); };
    for (i = 0; i < 8; i++) (function (on) { each("u" + i, function (e) { e.style.display = on ? "" : "none"; }); each("r" + i, function (e) { e.style.display = on ? "none" : ""; }); })(i < m);
    each("el", function (e) { e.style.display = p.off ? "none" : ""; }); each("ev", function (e) { e.style.opacity = (1 - 0.9 * p.c / D.max).toFixed(2); }); each("cr", function (e) { e.style.transform = "scaleY(" + (0.6 + 0.4 * (p.crop - 0.67) / 0.33).toFixed(2) + ")"; });
    el.style.setProperty("--fl", "1");
  }

  T.register("dual", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 60, step: 5, def: 35, hu: "Lefedettség", en: "Coverage", fmt: function (v) { return nf(v, 0) + tr(" %", "%"); } },
    aria: function () { return tr("Úszó naperőmű és agrár-napelem animált metszete: balra víztározó úszó napelemekkel és horgonyokkal, középen inverter és távvezeték, jobbra szántóföld magas állványon álló napelemekkel és traktorral, lépésenként nagyítva", "Animated section of floating solar and agrivoltaics: on the left a reservoir with floating panels and anchors, in the middle inverter and power line, on the right farmland with panels on a tall frame and a tractor, zoomed step by step"); },
    src: function () { return tr("Szemléltető metszet; nem egy konkrét telep rajza, és nem méretarányos.", "Illustrative section; not the drawing of a specific site, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
