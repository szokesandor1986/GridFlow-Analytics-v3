/* EuroPhase – vezetett jelenet: szén-dioxid-leválasztás és -tárolás (CCS), fejlesztés alatt (E28o), a GFTour nyilvántartásába regisztrálva.
   A csúszka a leválasztott hányad; nullánál a leválasztó áll, és minden a kéményen megy ki. A rajz egy kombinált ciklusú gázerőművet mutat: elnyelőtorony, kihajtótorony, sűrítő, csővezeték, tárolókőzet.
   A fizika tiszta függvény (GFTour.ccsPhysics); levezetés, források és feltevések: docs/40. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // Példa: P0 villamos teljesítmény leválasztás nélkül, MW; e0 hatásfok; f a földgáz CO₂-tartalma, t/MWh hő; loss hatásfokpont vész el, ha at a leválasztott hányad; cmp a sűrítés, MWh/t; hrs éves üzemóra
  // ro0, ro1 a CO₂ sűrűsége légköri nyomáson és 110 baron, kg/m³; coal, ecoal a feketeszén, t/MWh hő és hatásfok
  // Közölt: nl a Northern Lights tároló évi befogadása, Mt; depth mélysége a tengerfenék alatt, m; bd a Boundary Dam 2025-ben leválasztott mennyisége, bv a Brevik terve, tee a Teesside terve, cap a világ összes leválasztójának kapacitása, Mt/év; world a világ kibocsátása, Mt/év
  var D = { P0: 800, e0: 0.58, f: 0.202, loss: 0.08, at: 0.9, max: 0.95, cmp: 0.093, hrs: 6000, ro0: 1.87, ro1: 750, coal: 0.3406, ecoal: 0.4, nl: 1.5, depth: 2600, bd: 0.72, bv: 0.4, tee: 2, cap: 68, world: 38100 };
  D.Q = D.P0 / D.e0; D.m = D.Q * D.f;                                                    // MW hő; t CO₂ óránként
  D.w = D.loss * D.Q / (D.m * D.at);                                                     // MWh vész el egy leválasztott tonnára
  D.x = D.ro1 / D.ro0; D.kc = 1000 * D.coal / D.ecoal; D.k0 = 1000 * D.f / D.e0;         // ennyiszer kisebb hely; szén- és gázerőmű, kg/MWh
  D.share = 100 * D.cap / D.world;                                                       // a világ kibocsátásának ennyi százaléka
  T.CCS = D;
  T.ccsPhysics = function (v) {
    var c = Math.max(0, Math.min(D.max * 100, v == null || isNaN(v) ? D.at * 100 : +v)) / 100, got = D.m * c, el = D.P0 - got * D.w, cmp = got * D.cmp;
    return { c: c, off: c === 0, got: got, out: D.m - got, el: el, lost: got * D.w, cmp: cmp, heat: got * D.w - cmp, eff: el / D.Q, kg: 1000 * (D.m - got) / el, day: got * 24, yr: got * D.hrs / 1e6 };
  };
  var R = T.ccsPhysics(90);

  // ---------------------------------------------------------------- rajz: balra az erőmű és a kémény, középen a két torony és a sűrítő, jobbra a tenger; alul a zárókőzet és a tárolókőzet
  var G = 320, SB = 372;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }
  function part(id, s) { return '<g data-p="' + id + '">' + s + "</g>"; }
  function rect(x, y, w, h, c, r) { return '<rect class="' + (c || "w") + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }
  function wire(d) { return '<path class="elb" d="' + d + '"/><path class="el" d="' + d + '"/>'; }
  function run(d, c, id) { return '<path class="cc-run ' + c + '" data-k="' + id + '" d="' + d + '"/>'; }
  function pipe(d, c, id) { return '<path class="cc-pipe" d="' + d + '"/>' + run(d, c, id); }
  function blades(xs) { return xs.map(function (x, i) { var r = 15 + 0.2 * (x - 60); return '<g class="bs" style="--ph:' + (-((i * 0.31 + 0.2) % 1)).toFixed(2) + ";transform-origin:" + x + 'px 262px"><path class="ln bl" d="M' + x + " " + (262 - r).toFixed(1) + " V" + (262 + r).toFixed(1) + '"/></g>'; }).join(""); }
  function packing(x, y, w, h) { var s = "", i; for (i = 0; i * 12 < h; i++) s += "M" + x + " " + (y + i * 12) + " L" + (x + w) + " " + (y + 12 + i * 12) + " M" + (x + w) + " " + (y + i * 12) + " L" + x + " " + (y + 12 + i * 12) + " "; return '<path class="ln thin" d="' + s + '"/>'; }
  function site() {
    var s = part("grid", wire("M36 262 H6 V188 H-900") + '<path class="ln" d="M-28 ' + G + " L-14 168 L0 " + G + " M-38 188 H10 M-32 206 H4 M-24 262 L-6 200 M-4 262 L-22 200" + '"/>' + mu(-14, 150, tr("hálózat", "grid"), "middle"));
    s += part("plnt", '<path class="w o" d="M36 320 V196 H214 V320 H202 V208 H48 V320 Z"/><path class="w" d="M60 246 L132 226 V298 L60 278 Z"/><path class="ln m" d="M52 262 H146"/><g class="rot">' + blades([72, 88, 104, 120]) + "</g>" + rect(146, 236, 48, 52, "w", 5) + rect(152, 242, 36, 9, "f-cu", 2) + rect(152, 273, 36, 9, "f-cu", 2) + mu(125, 182, tr("gázerőmű", "gas plant"), "middle") + k(125, 314, "", "middle", "mw"));
    s += part("stck", '<path class="w" d="M250 320 V130 H274 V320 Z"/>' + pipe("M202 300 H262", "g", "fg") + run("M262 300 V40", "g", "by") + mu(262, 26, tr("kémény", "chimney"), "middle"));
    s += part("absr", '<path class="cc-pipe" d="M262 300 H360"/>' + run("M262 300 H360", "g", "rn") + rect(360, 92, 70, 228, "w o", 24) + packing(366, 134, 58, 132) + '<path class="cc-rain" data-k="rn" d="M376 124 V290 M388 124 V290 M402 124 V290 M414 124 V290"/><path class="cc-pool" d="M362 294 H428 V300 Q426 318 406 318 H384 Q364 318 362 300 Z"/>' + run("M395 92 V40", "t", "rn") + mu(395, 372, tr("elnyelőtorony", "absorber"), "middle"));
    s += part("loop", pipe("M430 306 H462 V226 L488 212 V152 H520", "r", "rn") + pipe("M520 296 H488 V240 L462 226 V120 H430", "l", "rn") + rect(450, 204, 50, 46, "w", 5));
    s += part("strp", rect(520, 124, 60, 196, "w o", 22) + packing(526, 166, 48, 96) + '<path class="cc-pool" d="M522 292 H578 V300 Q576 318 560 318 H540 Q524 318 522 300 Z"/>' + dt(556, 372, tr("kihajtótorony", "stripper"), "middle"));
    s += part("stm", pipe("M202 284 H226 V392 H620 V304 H584", "h", "rn") + '<path class="cc-coil" d="M582 286 H538 V296 H574 V306 H540"/>' + dt(236, 418, tr("gőz az erőműből", "steam from the plant"), "start"));
    s += part("cmpr", pipe("M550 124 V96 H664 V256", "c", "rn") + '<path class="w o" d="M640 236 L716 260 V300 L640 320 Z"/><path class="ln m" d="M632 280 H754"/><g class="rot2" data-k="rot">' + [654, 670, 686, 702].map(function (x) { var r = 34 - 0.3 * (x - 640); return '<path class="ln" d="M' + x + " " + (280 - r) + " V" + (280 + r) + '"/>'; }).join("") + "</g>" + rect(742, 262, 42, 36, "w", 4) + rect(748, 268, 30, 7, "f-cu", 2) + rect(748, 285, 30, 7, "f-cu", 2) + mu(716, 228, tr("sűrítő", "compressor"), "middle"));
    return s;
  }
  function under() {
    var s = part("sea", '<path class="cc-sea" d="M836 326 H2600 V' + SB + ' H884 Z"/>' + mu(990, 312, tr("tenger", "sea"), "middle"));
    s += part("caprk", '<path class="cc-cap" d="M-900 480 H2600 V506 H-900 Z"/>' + mu(640, 470, tr("zárókőzet", "cap rock"), "middle"));
    s += part("stor", '<path class="cc-sand" d="M-900 506 H2600 V584 H-900 Z"/><path class="cc-plume" data-k="rn" d="M770 508 H1064 Q1050 548 968 570 H896 Q800 552 770 508 Z"/>' + '<path class="cc-dots" d="M-900 520 H2600 M-892 534 H2600 M-900 548 H2600 M-892 562 H2600 M-900 576 H2600"/>' + mu(640, 612, tr("tárolókőzet", "storage rock"), "middle"));
    s += part("cpip", pipe("M700 312 V392 H930 V548", "c", "rn") + run("M930 548 H820 M930 548 H1036", "c", "rn") + dt(790, 418, tr("csővezeték", "pipeline"), "middle"));
    return s + part("dpth", '<path class="ln thin" d="M976 ' + SB + " V540 M968 " + SB + ' H984 M968 540 H984"/>' + k(990, 446, nf(D.depth, 0) + " m", "start"));
  }
  function pnl(x) { return '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>'; }
  // ---- mennyi villamos energiát vesz el
  function costPanel() {
    var x = -26, W = 380 / D.P0, y = 752, seg = function (a, w, c) { return rect((x + 32 + a * W).toFixed(1), y + 14, (w * W).toFixed(1), 34, c); }, key = function (yy, c, t) { return rect(x + 32, yy - 15, 18, 18, c, 3) + mu(x + 60, yy, t, "start"); };
    return pnl(x) + mu(x + 32, 676, tr("leválasztás nélkül", "without capture"), "start") + rect(x + 32, 690, 380, 34, "cc-b0", 3) + k(x + 424, 714, nf(D.P0, 0) + " MW", "start") + mu(x + 32, y, tr("90 % leválasztásával", "capturing 90%"), "start") + seg(0, R.el, "cc-b0") + seg(R.el, R.heat, "cc-b1") + seg(R.el + R.heat, R.cmp, "cc-b2") + k(x + 424, y + 38, nf(R.el, 0) + " MW", "start") + key(852, "cc-b0", tr("a hálózatra megy", "goes to the grid")) + key(898, "cc-b1", tr("a gőz viszi el: ", "taken by the steam: ") + nf(R.heat, 0) + " MW") + key(944, "cc-b2", tr("a sűrítő viszi el: ", "taken by the compressor: ") + nf(R.cmp, 0) + " MW");
  }
  // ---- mennyi CO₂ jut egy megawattórára
  function airPanel() {
    var x = 560, rows = [[tr("szénerőmű", "coal plant"), D.kc, "cc-b3"], [tr("gázerőmű", "gas plant"), D.k0, "cc-b1"], [tr("gázerőmű 90 % leválasztással", "gas plant capturing 90%"), R.kg, "cc-b0"]];
    return pnl(x) + rows.map(function (r, i) { var y = 684 + i * 84, w = 380 * r[1] / D.kc; return mu(x + 32, y, r[0], "start") + rect(x + 32, y + 14, w.toFixed(1), 32, r[2], 3) + k(x + 44 + w, y + 37, nf(Math.round(r[1] / 10) * 10, 0) + " kg", "start"); }).join("") + mu(x + 270, 952, tr("kg CO₂ egy megawattórára", "kg of CO₂ per megawatt-hour"), "middle");
  }
  // ---- hol tart ma: [hely, fok 1–4]; 1 lehetőség, 2 tervezés, 3 épül, 4 működik
  T.ccsPlaces = [[["szénerőmű, Kanada", "coal plant, Canada"], 4], [["cementgyár, Norvégia", "cement plant, Norway"], 4], [["tároló, Északi-tenger", "storage, North Sea"], 4], [["gázerőmű, Anglia", "gas plant, England"], 3], [["Magyarország", "Hungary"], 1]];
  function nowPanel() {
    var x = 1146, names = [null, tr("lehetőség", "possible"), tr("tervezés", "planning"), tr("épül", "under construction"), tr("működik", "in operation")], s = pnl(x);
    T.ccsPlaces.forEach(function (r, i) { var y = 682 + i * 61, j; s += mu(x + 32, y, tr(r[0][0], r[0][1]), "start") + k(x + 292, y + 26, names[r[1]], "start"); for (j = 0; j < 4; j++) s += rect(x + 32 + j * 62, y + 10, 56, 18, j < r[1] ? "cc-b0" : "cc-no", 3); });
    return s;
  }

  function svg() { return '<path class="ground" d="M-900 ' + G + " H800 L884 " + SB + ' H2600 V1500 H-900 Z"/>' + under() + site() + part("cost", costPanel()) + part("air", airPanel()) + part("nowp", nowPanel()); }
  function pc(x) { return [x - 18, 628, 576, 357.1]; }
  var CAM = { all: [-60, -68, 1120, 694.4], abs: [212, 14, 560, 347.2], des: [330, 94, 510, 316.2], comp: [516, 76, 500, 310], off: [-56, 0, 580, 359.6], sto: [540, 262, 580, 359.6], cost: pc(-26), air: pc(560), nowp: pc(1146) };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.ccsPhysics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, W = ["grid", "plnt", "stck", "absr", "loop", "strp", "stm", "cmpr", "cpip", "sea", "caprk", "stor", "dpth"], pct = function (v, d) { return nf(v, d || 0) + tr(" %", "%"); };
    var stop = tr("A leválasztás most <b>áll</b>.", "The capture <b>stands still</b> now.");
    return [
      { id: "all", cam: "all", on: W, set: 90,
        kick: tr("Az egész", "The whole"), title: tr("A kémény helyett a föld alá", "Underground instead of up the chimney"),
        text: tr("<p>A <b>CCS</b> kiszűri az erőmű füstjéből a szén-dioxidot, összesűríti, és mélyen a kőzetbe nyomja. Így nem melegíti a légkört.</p><p>Még <b>fejlesztés alatt</b> áll: ekkora gázerőműben sehol sem működik. Az első Angliában épül.</p>", "<p><b>CCS</b> filters the carbon dioxide out of the plant's flue gas, compresses it and presses it deep into the rock. So it does not warm the atmosphere.</p><p>It is still <b>in development</b>: it is not in operation at any gas plant of this size. The first is being built in England.</p>"),
        calc: (p.off ? stop : tr("Most óránként <b>" + nf(p.got, 0) + " tonna</b> szén-dioxid megy a föld alá.", "Now <b>" + nf(p.got, 0) + " tonnes</b> of carbon dioxide go underground every hour.")) + small("Számolva: példaerőmű, leválasztás nélkül " + nf(D.P0, 0) + " MW.", "Calculated: example plant, " + nf(D.P0, 0) + " MW without capture.") },
      { id: "abs", cam: "abs", on: ["stck", "absr", "loop"], inset: "co", set: 90,
        kick: tr("Az elnyelőtorony", "The absorber"), title: tr("Eső mossa ki a füstből", "A rain washes it out of the flue gas"),
        text: tr("<p>A füst alulról megy be a toronyba, felülről különleges folyadék csorog rá. Ez <b>megköti</b> a szén-dioxidot.</p><p>Fent már tisztább füst távozik, főleg nitrogén és vízgőz. Alul összegyűlik a <b>telített folyadék</b>.</p>", "<p>The flue gas enters the tower at the bottom, and a special liquid trickles onto it from above. It <b>binds</b> the carbon dioxide.</p><p>Cleaner flue gas leaves at the top, mainly nitrogen and water vapour. The <b>loaded liquid</b> collects at the bottom.</p>"),
        calc: (p.off ? stop : tr("Most minden száz tonnából <b>" + nf(p.c * 100, 0) + " tonnát</b> fog meg.", "Now it catches <b>" + nf(p.c * 100, 0) + " tonnes</b> out of every hundred.")) + small("A folyadék aminos víz. A 90 % körüli arány bevált érték.", "The liquid is water with amines. A share of about 90% is well proven.") },
      { id: "des", cam: "des", on: ["strp", "loop", "stm"], inset: "co", set: 90,
        kick: tr("A kihajtótorony", "The stripper"), title: tr("Hővel választják szét", "Heat separates them again"),
        text: tr("<p>A második toronyban gőz <b>melegíti</b> a folyadékot. Ettől elengedi a szén-dioxidot, és mehet vissza az elsőbe.</p><p>A gőz a turbinától hiányzik, ezért <b>kevesebb villamos energia</b> készül. Ez a CCS legnagyobb ára.</p>", "<p>In the second tower steam <b>heats</b> the liquid. It then lets go of the carbon dioxide and can return to the first one.</p><p>This steam is missing from the turbine, so <b>less electricity</b> is made. This is the largest price of CCS.</p>"),
        calc: (p.off ? stop : tr("A gőz most <b>" + nf(p.heat, 0) + " MW</b> villamos teljesítményt vesz el.", "The steam now costs <b>" + nf(p.heat, 0) + " MW</b> of electric power.")) + small("Számolva " + nf(D.loss * 100, 0) + " pontos hatásfokromlással 90 %-os leválasztásnál, a sűrítő nélkül.", "Calculated with an efficiency loss of " + nf(D.loss * 100, 0) + " points when capturing 90%, without the compressor.") },
      { id: "comp", cam: "comp", on: ["cmpr", "cpip"], set: 90,
        kick: tr("A sűrítő", "The compressor"), title: tr("Négyszázad részére nyomják össze", "Squeezed to a four-hundredth"),
        text: tr("<p>A szén-dioxid gázként rengeteg helyet foglal. Száz bar fölött olyan <b>sűrű</b> lesz, mint egy folyadék, és elfér egy vékony csőben.</p><p>Innen csővezeték vagy <b>hajó</b> viszi tovább.</p>", "<p>As a gas, carbon dioxide takes up a great deal of space. Above a hundred bar it becomes as <b>dense</b> as a liquid and fits into a thin pipe.</p><p>From here a pipeline or a <b>ship</b> carries it on.</p>"),
        calc: (p.off ? stop : tr("Naponta <b>" + nf(Math.round(p.day / 100) * 100, 0) + " tonna</b> megy át rajta.", "<b>" + nf(Math.round(p.day / 100) * 100, 0) + " tonnes</b> pass through it every day.")) + small("Számolva. Sűrűség " + nf(D.ro0, 1) + " és kb. " + nf(D.ro1, 0) + " kg/m³ (110 bar).", "Calculated. Density " + nf(D.ro0, 1) + " and about " + nf(D.ro1, 0) + " kg/m³ (110 bar).") },
      { id: "off", cam: "off", on: ["plnt", "stck", "grid"], inset: "co", set: 0,
        kick: tr("Leválasztás nélkül", "Without capture"), title: tr("Ha nem jár, minden kimegy", "When it is off, everything goes out"),
        text: tr("<p>A leválasztó nélkül az erőmű <b>több</b> villamos energiát ad, de az összes szén-dioxid a levegőbe jut.</p><p>Ezért csak akkor kapcsolják be, ha <b>megéri</b>: ha a kibocsátás drágább, mint a leválasztás és a tárolás.</p>", "<p>Without the capture unit the plant gives <b>more</b> electricity, but all the carbon dioxide goes into the air.</p><p>So it is only switched on when it <b>pays off</b>: when emitting costs more than capturing and storing.</p>"),
        calc: (p.off ? tr("A leválasztás most <b>áll</b>: óránként <b>" + nf(p.out, 0) + " tonna</b> megy ki a kéményen.", "The capture <b>stands still</b> now: <b>" + nf(p.out, 0) + " tonnes</b> leave through the chimney every hour.") : tr("Most csak <b>" + nf(p.out, 0) + " tonna</b> jut ki óránként. <b>Húzd nullára</b> a csúszkát!", "Now only <b>" + nf(p.out, 0) + " tonnes</b> get out every hour. <b>Move the slider to zero</b>!")) + small("Számolva a földgáz CO₂-tartalmából és " + nf(D.e0 * 100, 0) + " %-os hatásfokkal.", "Calculated from the CO₂ content of natural gas and an efficiency of " + nf(D.e0 * 100, 0) + "%.") },
      { id: "sto", cam: "sto", on: ["cpip", "sea", "caprk", "stor", "dpth"], set: 90,
        kick: tr("A tároló", "The storage"), title: tr("Két és fél kilométerrel a tengerfenék alatt", "Two and a half kilometres under the seabed"),
        text: tr("<p>Nem üregbe megy, hanem <b>likacsos homokkőbe</b>: a szemcsék közti résekbe, a sós víz helyére.</p><p>Fölötte tömör <b>zárókőzet</b> tartja lent. Ilyen kőzet tartotta bent a földgázt is évmilliókig. A tárolót évtizedekig figyelni kell.</p>", "<p>It does not go into a cavern but into <b>porous sandstone</b>: into the gaps between the grains, in place of salty water.</p><p>Above it a dense <b>cap rock</b> holds it down. Such rock kept natural gas in place for millions of years. The storage has to be watched for decades.</p>"),
        calc: (p.off ? stop : tr("Ez az egy erőmű évente <b>" + nf(p.yr, 1) + " millió tonnát</b> küldene le.", "This single plant would send down <b>" + nf(p.yr, 1) + " million tonnes</b> a year.")) + small("Számolva évi " + nf(D.hrs, 0) + " órával. A norvég Northern Lights tároló ma összesen évi " + nf(D.nl, 1) + " millió tonnát fogad.", "Calculated with " + nf(D.hrs, 0) + " hours a year. The Norwegian Northern Lights storage takes " + nf(D.nl, 1) + " million tonnes a year in all.") },
      { id: "cost", cam: "cost", on: ["cost"], set: 90,
        kick: tr("Az ára", "Its price"), title: tr("Az energia hetedét elviszi", "It takes a seventh of the energy"),
        text: tr("<p>Ugyanannyi gázból <b>" + nf(D.P0, 0) + " MW</b> helyett csak <b>" + nf(R.el, 0) + " MW</b> jut a hálózatra.</p><p>A különbség nagy részét a gőz viszi el, a kisebbet a sűrítő. Újabb folyadékokkal ezt <b>csökkenteni</b> próbálják.</p>", "<p>From the same amount of gas only <b>" + nf(R.el, 0) + " MW</b> reach the grid instead of <b>" + nf(D.P0, 0) + " MW</b>.</p><p>The steam takes most of the difference, the compressor the smaller part. Newer liquids are meant to <b>reduce</b> this.</p>"),
        calc: tr("Ugyanannyi villamos energiához <b>" + pct((D.P0 / R.el - 1) * 100) + "-kal</b> több gáz kell.", "The same amount of electricity needs <b>" + pct((D.P0 / R.el - 1) * 100) + "</b> more gas.") + small("Számolva: a hatásfok " + nf(D.e0 * 100, 0) + "-ról " + nf(R.eff * 100, 0) + " %-ra csökken; a 8 pontos romlás tanulmányokból való.", "Calculated: the efficiency drops from " + nf(D.e0 * 100, 0) + " to " + nf(R.eff * 100, 0) + "%; the loss of 8 points comes from studies.") },
      { id: "air", cam: "air", on: ["air"], set: 90,
        kick: tr("Mit ér?", "What is it worth?"), title: tr("Kilencedére csökken a kibocsátás", "The emissions drop to a ninth"),
        text: tr("<p>Egy megawattóra villamos energiára <b>" + nf(Math.round(D.k0 / 10) * 10, 0) + "</b> helyett csak <b>" + nf(Math.round(R.kg / 10) * 10, 0) + " kg</b> szén-dioxid jut.</p><p>A teljes kép ennél rosszabb: a gáz kitermelésekor és szállításakor <b>metán</b> szökhet el. Ez itt nincs benne.</p>", "<p>Per megawatt-hour of electricity there are only <b>" + nf(Math.round(R.kg / 10) * 10, 0) + " kg</b> of carbon dioxide instead of <b>" + nf(Math.round(D.k0 / 10) * 10, 0) + "</b>.</p><p>The full picture is worse than this: <b>methane</b> can leak when the gas is produced and transported. That is not included here.</p>"),
        calc: tr("Cementgyárban többet ér: ott a szén-dioxid a <b>mészkőből</b> jön, nem csak a tüzelőből.", "It is worth more at a cement plant: there the carbon dioxide comes from the <b>limestone</b>, not only from the fuel.") + small("Az oszlopok számolt, kerekített értékek; csak a kémény, a tüzelőanyag útja nélkül.", "The bars are calculated, rounded values; the chimney only, without the supply of the fuel.") },
      { id: "now", cam: "nowp", on: ["nowp"], set: 90,
        kick: tr("Hol tart ma?", "Where does it stand?"), title: tr("Működik, de még kicsi", "It works, but it is still small"),
        text: tr("<p>Kanadában egy szénerőmű 2014 óta használja, Norvégiában 2025-ben <b>cementgyár</b> és <b>tengeri tároló</b> indult.</p><p>Magyarországon kimerült gázmezők jöhetnek szóba. Egy uniós jelentés szerint 2023-ig <b>senki sem kért</b> rá engedélyt.</p>", "<p>In Canada a coal plant has used it since 2014, and in Norway a <b>cement plant</b> and an <b>offshore storage</b> started in 2025.</p><p>In Hungary depleted gas fields could be used. According to an EU report <b>nobody had applied</b> for a permit by 2023.</p>"),
        calc: tr("A világ összes leválasztója a kibocsátás <b>" + pct(D.share, 1) + "-át</b> tudja befogni.", "All capture units in the world can catch <b>" + pct(D.share, 1) + "</b> of the emissions.") + small("Számolva: " + nf(D.cap, 0) + " millió tonna kapacitás (2026) és " + nf(D.world / 1000, 1) + " milliárd tonna kibocsátás (2025).", "Calculated: a capacity of " + nf(D.cap, 0) + " million tonnes (2026) and emissions of " + nf(D.world / 1000, 1) + " billion tonnes (2025).") }
    ];
  }
  function coInset(st) {
    var p = T.ccsPhysics(st.v), F = ' font-size="10.5" font-family="inherit"', row = function (y, t, v, c) { return '<text x="0" y="' + (y + 11) + '" fill="#a3b6b1"' + F + ">" + t + '</text><rect x="3" y="' + (y + 15) + '" width="200" height="10" rx="3" fill="#26323a"/><rect x="3" y="' + (y + 15) + '" width="' + (200 * v).toFixed(1) + '" height="10" rx="3" fill="' + c + '"/>'; };
    return "<h4>" + tr("Hová megy a CO₂ óránként?", "Where does the CO₂ go per hour?") + '</h4><svg viewBox="0 0 210 60">' + row(0, tr("a föld alá: ", "underground: ") + nf(p.got, 0) + " t", p.c, "#c9a2ff") + row(30, tr("a levegőbe: ", "into the air: ") + nf(p.out, 0) + " t", 1 - p.c, "#cfd9dd") + "</svg>";
  }

  function apply(st, c) {
    var p = T.ccsPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); };
    each("rn", function (e) { e.style.display = p.off ? "none" : ""; }); each("by", function (e) { e.style.opacity = (1 - Math.min(1, p.c / 0.9)).toFixed(2); });
    each("rot", function (e) { e.classList.toggle("still", p.off); }); el.style.setProperty("--rs", "0.8s"); el.style.setProperty("--fl", "1");
    each("mw", function (e) { e.textContent = nf(p.el, 0) + " MW"; });
  }

  T.register("ccs", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 95, step: 5, def: 90, hu: "Leválasztás", en: "Capture", fmt: function (v) { return nf(v, 0) + tr(" %", "%"); } },
    insets: [{ id: "co", pos: "l", w: 226, dyn: true, html: coInset }],
    aria: function () { return tr("Szén-dioxid-leválasztás és -tárolás animált metszete: gázerőmű, elnyelőtorony, kihajtótorony, sűrítő, csővezeték a tenger alatt és a mély tárolókőzet, lépésenként nagyítva", "Animated section of carbon capture and storage: gas plant, absorber, stripper, compressor, pipeline under the sea and the deep storage rock, zoomed step by step"); },
    src: function () { return tr("Szemléltető metszet, fejlesztés alatt álló technológia; nem egy konkrét telep rajza, és nem méretarányos.", "Illustrative section of a technology in development; not the drawing of a specific plant, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
