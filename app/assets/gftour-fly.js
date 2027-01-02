/* EuroPhase – vezetett jelenet: lendkerekes tároló (E28k), a GFTour nyilvántartásába regisztrálva.
   A csúszka a fordulatszám a legnagyobb százalékában: ebből következik a tárolt energia és az, hogy meddig ad teljes teljesítményt.
   A fizika tiszta függvény (GFTour.flyPhysics); levezetés, források és feltevések: docs/40. Példagép egy holland gyártó közölt méreteivel; a rajz szemléltető. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // Közölt: m tömeg, kg; d átmérő, m; n legnagyobb fordulat, 1/perc; P teljesítmény, MW; eff egy töltés–kisütés hatásfoka, %; cyc élettartam, ciklus (S4 Energy); a gyors gépé: fm, fn, fE (kWh), fP (MW) (Beacon Power); lose: egyszerű csapágyazású lendkerék ennyit veszít két óra alatt, % (tól–ig)
  // Feltevés: tömör, egyenletes korong; teljes teljesítményt a legnagyobb fordulat feléig ad (lo)
  var D = { m: 5000, d: 2.6, n: 1800, P: 1, eff: 92, cyc: 1000000, lo: 0.5, fm: 1150, fn: 16000, fE: 25, fP: 0.1, lose: [20, 50] };
  D.J = 0.5 * D.m * D.d * D.d / 4;                                                      // kg·m²
  D.E = 0.5 * D.J * Math.pow(D.n * Math.PI / 30, 2) / 3.6e6;                            // kWh a legnagyobb fordulaton
  D.sec = D.E * 3.6 * (1 - D.lo * D.lo) / D.P;                                          // ennyi másodpercig ad teljes teljesítményt telítve
  T.FLY = D;
  T.flyPhysics = function (v) {
    var q = Math.max(0, Math.min(100, v == null || isNaN(v) ? 100 : +v)) / 100, rim = Math.PI * D.d * D.n * q / 60;
    return { q: q, off: q === 0, n: D.n * q, E: D.E * q * q, share: q * q, rim: rim, kmh: rim * 3.6, sec: Math.max(0, D.E * 3.6 * (q * q - D.lo * D.lo) / D.P) };
  };

  // ---------------------------------------------------------------- rajz: középen a felnyitott ház a koronggal, fölötte a villamos gép, jobbra az átalakító és a hálózat
  var G = 420, X = 430;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }
  function part(id, s) { return '<g data-p="' + id + '">' + s + "</g>"; }
  function rect(x, y, w, h, c, r) { return '<rect class="' + (c || "w") + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }
  function wire(d) { return '<path class="elb" d="' + d + '"/><path class="el" data-k="el" d="' + d + '"/>'; }
  function spin(ys, x0, x1) { return '<g class="rot" data-k="rot"><path class="f-sp" d="' + ys.map(function (y) { return "M" + x0 + " " + y + " H" + x1; }).join(" ") + '"/></g>'; }
  function machine() {
    var s = part("base", '<path class="f-con" d="M232 ' + G + " V336 H258 V" + G + " Z M602 " + G + " V336 H628 V" + G + ' Z"/>') + part("house", '<path class="w o" fill-rule="evenodd" d="M264 ' + G + " V214 Q264 200 278 200 H582 Q596 200 596 214 V" + G + " Z M278 408 V222 Q278 214 286 214 H574 Q582 214 582 222 V408 Z" + '"/><rect class="f-vac" x="278" y="214" width="304" height="194" rx="8"/>' + mu(452, 190, tr("légüres ház", "vacuum housing"), "start"));
    s += part("rotor", rect(X - 130, 262, 260, 92, "f-rot", 6) + spin([276, 292, 308, 324, 340], X - 128, X + 128) + mu(X + 22, 386, tr("acélkorong", "steel disc"), "start") + k(250, 232, "", "end", "rpm") + k(250, 288, "", "end", "kwh"));
    s += part("shaft", '<path class="ln m" d="M' + X + " 118 V262 M" + X + " 354 V" + (G - 8) + '"/>') + part("bear", [[214, 20], [394, 14]].map(function (b) { return rect(X - 34, b[0], 24, b[1], "f-brg", 3) + rect(X + 10, b[0], 24, b[1], "f-brg", 3); }).join("") + dt(X + 44, 230, tr("csapágy", "bearing"), "start"));
    s += part("mg", rect(X - 56, 92, 112, 84, "w", 5) + rect(X - 48, 100, 18, 68, "f-cu", 2) + rect(X + 30, 100, 18, 68, "f-cu", 2) + rect(X - 24, 100, 48, 68, "w", 3) + spin([112, 126, 140, 154], X - 22, X + 22) + mu(X, 80, tr("motor és generátor", "motor and generator"), "middle"));
    s += part("vacp", '<path class="ln" d="M264 372 H206"/><circle class="w" cx="190" cy="372" r="18"/><path class="ln m" d="M180 382 L190 358 L200 382 Z"/><path class="ln" d="M190 390 V' + G + '"/>' + mu(190, 446, tr("vákuumszivattyú", "vacuum pump"), "middle"));
    s += part("conv", wire("M486 134 H700 V300") + rect(664, 300, 84, 120, "w", 5) + '<path class="ln" d="M676 330 q8 -12 15 0 t15 0 M716 324 h20 M716 334 h20 M676 356 H736 M676 370 H736 M676 384 H736"/>' + mu(706, 446, tr("átalakító", "converter"), "middle"));
    s += part("grid", wire("M748 360 H800") + '<circle class="w" cx="813" cy="351" r="13"/><circle class="w" cx="813" cy="369" r="13"/>' + wire("M826 360 H846 V176 H1500") + '<path class="ln" d="M888 ' + G + " L900 160 L912 " + G + " M880 176 H920 M886 196 H914 M892 330 L906 250 M908 330 L894 250" + '"/>' + mu(936, 214, tr("hálózat", "grid"), "start"));
    return s;
  }
  function pnl(x) { return '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>'; }
  // ---- az energia a fordulat négyzetével nő
  function px(q) { return -26 + 70 + 430 * q; }
  function py(e) { return 900 - 200 * e; }
  function sqPanel() {
    var x = -26, d = "", i; for (i = 0; i <= 50; i++) d += (i ? " L" : "M") + px(i / 50).toFixed(1) + " " + py(i * i / 2500).toFixed(1);
    return pnl(x) + '<path class="ln thin" d="M' + px(0) + " 690 V900 H" + (px(1) + 16) + '"/><path class="f-ref" d="M' + px(0.5) + " 900 V" + py(0.25) + " H" + px(0) + '"/><path class="f-cv" d="' + d + '"/><circle class="f-pt" data-k="pt" cx="' + px(1) + '" cy="' + py(1) + '" r="7"/>' + mu(px(0) + 6, 684, tr("tárolt energia", "stored energy"), "start") + mu(px(0.5), 922, tr("fél fordulat", "half speed"), "middle") + mu(px(1), 922, tr("teljes", "full"), "middle") + mu(x + 270, 956, tr("fordulatszám", "rotational speed"), "middle") + k(px(0.5) - 14, py(0.25) - 14, tr("negyede", "a quarter"), "end");
  }
  // ---- lassú és nehéz, vagy gyors és könnyű
  function cmpPanel() {
    var x = 560, s = pnl(x), row = function (y, t, a, b, ta, tb) { var m = Math.max(a, b); return mu(x + 32, y, t, "start") + rect(x + 32, y + 9, 330 * a / m, 20, "f-b0", 3) + k(x + 44 + 330 * a / m, y + 25, ta, "start") + rect(x + 32, y + 34, 330 * b / m, 20, "f-b1", 3) + k(x + 44 + 330 * b / m, y + 50, tb, "start"); };
    s += row(682, tr("tömeg", "mass"), D.m, D.fm, nf(D.m, 0) + " kg", nf(D.fm, 0) + " kg") + row(764, tr("fordulat percenként", "turns per minute"), D.n, D.fn, nf(D.n, 0), nf(D.fn, 0)) + row(846, tr("energia", "energy"), D.E, D.fE, nf(D.E, 0) + " kWh", nf(D.fE, 0) + " kWh");
    return s + rect(x + 32, 939, 14, 14, "f-b0", 2) + mu(x + 54, 951, tr("nehéz és lassú", "heavy and slow"), "start") + rect(x + 290, 939, 14, 14, "f-b1", 2) + mu(x + 312, 951, tr("könnyű és gyors", "light and fast"), "start");
  }
  // ---- a kért teljesítmény gyors és lassú része: elvi rajz
  function slow(t) { return 0.55 * Math.sin(2 * Math.PI * t) + 0.25 * Math.sin(4 * Math.PI * t + 1); }
  function fast(t) { return 0.3 * Math.sin(38 * t * Math.PI) + 0.22 * Math.sin(61 * t * Math.PI + 0.7) + 0.16 * Math.sin(97 * t * Math.PI + 2); }
  T.flySplit = { slow: slow, fast: fast };
  function curve(x0, y0, f, a) { for (var d = "", i = 0; i <= 240; i++) d += (i ? " L" : "M") + (x0 + 460 * i / 240).toFixed(1) + " " + (y0 - a * f(i / 240)).toFixed(1); return d; }
  function splitPanel() {
    var x = 1146, X0 = x + 40, row = function (y, t, f, c) { return mu(X0, y - 38, t, "start") + '<path class="ln thin" d="M' + X0 + " " + y + " H" + (X0 + 460) + '"/><path class="' + c + '" d="' + curve(X0, y, f, 30) + '"/>'; };
    return pnl(x) + row(722, tr("ennyi kell a hálózatnak", "what the grid needs"), function (t) { return slow(t) + fast(t); }, "f-c0") + row(818, tr("ezt adja a lendkerék", "supplied by the flywheel"), fast, "f-c1") + row(914, tr("ezt az akkumulátor", "supplied by the battery"), slow, "f-c2") + mu(x + 270, 966, tr("elvi rajz", "schematic"), "middle");
  }
  // ---- magára hagyva lassul: két óra alatt az energia ötöde–fele elvész
  function keepPanel() {
    var x = 1732, X0 = x + 60, W = 430, B = 896, H = 196, f = function (r) { return function (h) { return Math.pow(1 - r / 100, h / 2); }; }, pts = function (g, back) { for (var a = [], i = 0; i <= 40; i++) { var h = 6 * (back ? 40 - i : i) / 40; a.push((X0 + W * h / 6).toFixed(1) + " " + (B - H * g(h)).toFixed(1)); } return a.join(" L"); };
    return pnl(x) + '<path class="f-band" d="M' + pts(f(D.lose[0])) + " L" + pts(f(D.lose[1]), 1) + ' Z"/><path class="f-c1" d="M' + pts(f(D.lose[0])) + '"/><path class="f-c1" d="M' + pts(f(D.lose[1])) + '"/><path class="ln thin" d="M' + X0 + " 690 V" + B + " H" + (X0 + W + 10) + '"/>' + [0, 2, 4, 6].map(function (h) { return mu(X0 + W * h / 6, 920, String(h), "middle"); }).join("") + mu(X0 + 6, 684, tr("ennyi energia marad", "energy left"), "start") + mu(x + 270, 952, tr("óra töltés nélkül", "hours without charging"), "middle");
  }

  function svg() { return '<path class="ground" d="M-900 ' + G + ' H2600 V1500 H-900 Z"/>' + machine() + part("sq", sqPanel()) + part("two", cmpPanel()) + part("split", splitPanel()) + part("keep", keepPanel()); }
  function pc(x) { return [x - 18, 628, 576, 357.1]; }
  var CAM = { all: [60, -60, 960, 595.2], rot: [220, 180, 420, 260.4], hou: [140, 110, 560, 347.2], mg: [150, 20, 730, 452.6], sq: pc(-26), cmp: pc(560), split: pc(1146), keep: pc(1732) };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.flyPhysics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, W = ["base", "house", "rotor", "shaft", "bear", "mg", "vacp", "conv", "grid"], pct = function (v) { return nf(v, 0) + tr(" %", "%"); };
    var ex = small("Számolva egy " + nf(D.m, 0) + " kg-os, " + nf(D.d, 1) + " m széles tömör korongra; a méretek egy holland gyártóé.", "Calculated for a solid disc of " + nf(D.m, 0) + " kg and " + nf(D.d, 1) + " m width; the dimensions are those of a Dutch manufacturer.");
    var now = p.off ? tr("A lendkerék most <b>áll</b>, nincs benne energia.", "The flywheel <b>stands still</b> now and holds no energy.") : tr("Most <b>" + nf(p.E, 1) + " kWh</b> van benne, percenként " + nf(p.n, 0) + " fordulattal.", "It holds <b>" + nf(p.E, 1) + " kWh</b> now, at " + nf(p.n, 0) + " turns per minute.");
    return [
      { id: "all", cam: "all", on: W, inset: "en", set: 100,
        kick: tr("Az egész", "The whole"), title: tr("Energia egy forgó korongban", "Energy in a spinning disc"),
        text: tr("<p>Ha sok a villamos energia, egy motor <b>fölpörget egy nehéz korongot</b>. Ha kevés, a korong hajtja a gépet, amely most generátor, és közben lelassul.</p><p>Nincs benne vegyszer és nem ég semmi. Az energia maga a <b>mozgás</b>.</p>", "<p>When there is plenty of electricity, a motor <b>spins up a heavy disc</b>. When there is little, the disc drives the machine, now a generator, and slows down.</p><p>There are no chemicals in it and nothing burns. The energy is the <b>motion</b> itself.</p>"), calc: now + ex },
      { id: "rot", cam: "rot", on: ["rotor", "shaft"], inset: "en", set: 100,
        kick: tr("A korong", "The disc"), title: tr("Öt tonna, repülő módjára", "Five tonnes, as fast as an airliner"),
        text: tr("<p>Ez a korong <b>öttonnás</b>, és percenként " + nf(D.n, 0) + "-at fordul. A széle ilyenkor <b>olyan gyors</b>, mint egy utasszállító repülő.</p><p>Minél gyorsabban forog, annál erősebben akarja a forgás széthúzni. Az anyag szilárdsága szab határt a sebességnek.</p>", "<p>This disc weighs <b>five tonnes</b> and makes " + nf(D.n, 0) + " turns per minute. Its rim is then <b>as fast</b> as an airliner.</p><p>The faster it spins, the harder the rotation tries to pull it apart. The strength of the material sets the limit.</p>"),
        calc: p.off ? now + ex : tr("A széle most <b>" + nf(p.kmh, 0) + " km/h</b> sebességgel halad.", "Its rim is moving at <b>" + nf(p.kmh, 0) + " km/h</b> now.") + small("Számolva az átmérőből és a fordulatból. Egy utasszállító repülő kb. 850–900 km/h.", "Calculated from the diameter and the speed of rotation. An airliner flies at about 850–900 km/h.") },
      { id: "sq", cam: "sq", on: ["sq"], set: 50,
        kick: tr("A szabály", "The rule"), title: tr("Kétszer olyan gyors, négyszer annyi energia", "Twice as fast, four times the energy"),
        text: tr("<p>A forgó korong energiája a fordulat <b>négyzetével</b> nő. Fél fordulaton már csak a negyede van benne.</p><p>Ezért a kisütés eleje adja a legtöbbet: mire a korong a felére lassul, az energia <b>háromnegyede</b> már kijött.</p>", "<p>The energy of a spinning disc grows with the <b>square</b> of its speed. At half speed only a quarter is left.</p><p>So the start of the discharge gives the most: by the time the disc has slowed to half, <b>three quarters</b> of the energy are out.</p>"),
        calc: tr("<b>" + pct(100 * p.q) + "</b> fordulaton az energia <b>" + pct(100 * p.share) + "-a</b> van meg.", "At <b>" + pct(100 * p.q) + "</b> of full speed, <b>" + pct(100 * p.share) + "</b> of the energy is there.") + small("Számolva: az energia a fordulat négyzetével arányos.", "Calculated: the energy is proportional to the square of the speed.") },
      { id: "hou", cam: "hou", on: ["house", "bear", "vacp", "base", "shaft"], set: 100,
        kick: tr("A ház", "The housing"), title: tr("Légüres térben forog", "It spins in a vacuum"),
        text: tr("<p>Ilyen sebességnél a levegő erősen fékezne, és föl is forrósítaná a korongot. Ezért a házból <b>kiszivattyúzzák a levegőt</b>.</p><p>A csapágyakat sok gépben <b>mágnesek</b> segítik: megemelik a korongot, hogy alig súrlódjon. A vastag ház véd, ha valami eltörne.</p>", "<p>At this speed, air would brake the disc strongly and make it hot. So <b>the air is pumped out</b> of the housing.</p><p>In many machines <b>magnets</b> help the bearings: they lift the disc so that there is hardly any friction. The thick housing protects people if something breaks.</p>"),
        calc: tr("A gyártó szerint egy töltés és kisütés után <b>" + D.eff + " %</b> marad meg.", "According to the manufacturer, <b>" + D.eff + "%</b> is left after one charge and discharge.") + small("Az S4 Energy közlése, nem független mérés. Csak akkor igaz, ha hamar visszaveszik az energiát.", "Stated by S4 Energy, not an independent measurement. It only holds if the energy is taken back soon.") },
      { id: "mg", cam: "mg", on: ["mg", "shaft", "conv", "grid", "rotor"], inset: "en", set: 100,
        kick: tr("A villamos gép", "The electrical machine"), title: tr("Egy gép: motor is, generátor is", "One machine: both motor and generator"),
        text: tr("<p>Ugyanaz a gép pörget és fékez. Az <b>átalakító</b> dönti el, merre menjen az energia, és a változó fordulatból mindig 50 hertzet csinál.</p><p>Ezredmásodpercek alatt vált, de a teljes erőt csak rövid ideig bírja.</p>", "<p>The same machine speeds the disc up and slows it down. The <b>converter</b> decides which way the energy goes, and always makes 50 hertz out of the changing speed.</p><p>It switches within milliseconds but can only keep up full power for a short time.</p>"),
        calc: (p.off ? now : p.sec > 0.5 ? tr("Innen <b>" + nf(D.P, 0) + " MW-ot</b> kb. <b>" + nf(p.sec, 0) + " másodpercig</b> adna.", "From here it could give <b>" + nf(D.P, 0) + " MW</b> for about <b>" + nf(p.sec, 0) + " seconds</b>.") : tr("Ilyen lassan már <b>nem tudja</b> a teljes teljesítményt adni.", "At this low speed it can <b>no longer</b> give full power.")) + small("Feltevés: teljes teljesítményt a legnagyobb fordulat feléig ad.", "Assumption: it gives full power down to half of its top speed.") },
      { id: "cmp", cam: "cmp", on: ["two"], set: 100,
        kick: tr("Nehéz vagy gyors?", "Heavy or fast?"), title: tr("A sebesség többet ér a súlynál", "Speed beats weight"),
        text: tr("<p>Két út van. Az egyik egy <b>nehéz acélkorong</b>, amely viszonylag lassan forog. A másik egy <b>könnyebb</b>, amely közel kilencszer gyorsabb.</p><p>A könnyebbik több energiát tárol, pedig negyedannyi a tömege. Cserébe drágább anyag és csapágy kell hozzá.</p>", "<p>There are two ways. One is a <b>heavy steel disc</b> that turns fairly slowly. The other is a <b>lighter</b> one, almost nine times faster.</p><p>The lighter one stores more energy with a quarter of the mass. In return it needs more expensive materials and bearings.</p>"),
        calc: tr("Mindkettőben kb. annyi energia van, amennyit egy <b>háztartás két-három nap alatt</b> fogyaszt.", "Each holds about as much energy as a <b>household uses in two to three days</b>.") + small("Nehéz: S4 Energy, az energia számolva. Gyors: Beacon Power, közölt adatok. Háztartás: kb. 8 kWh naponta, feltevés.", "Heavy: S4 Energy, energy calculated. Fast: Beacon Power, published data. Household: about 8 kWh a day, an assumption.") },
      { id: "split", cam: "split", on: ["split"], set: 100,
        kick: tr("Mire jó?", "What is it for?"), title: tr("Az apró rángásokat simítja el", "It smooths out the small jerks"),
        text: tr("<p>A hálózat igénye másodpercenként ugrál. A lendkerék ezt a <b>gyors, apró</b> részt veszi át, a lassú hullámokat pedig az akkumulátorra hagyja.</p><p>Az akkumulátor így kevésbé kopik. A lendkerék viszont nem fárad: a gyártó szerint <b>egymillió</b> töltést is kibír.</p>", "<p>The needs of the grid jump every second. The flywheel takes over the <b>fast, small</b> part and leaves the slow waves to the battery.</p><p>So the battery wears less. The flywheel does not tire: according to the manufacturer it survives <b>a million</b> charges.</p>"),
        calc: tr("<b>" + nf(D.cyc, 0) + "</b> töltés húsz év alatt: <b>tízpercenként</b> egy.", "<b>" + nf(D.cyc, 0) + "</b> charges in twenty years: one every <b>ten minutes</b>.") + small("Az élettartam az S4 Energy közlése; az elosztás számolva.", "The lifetime is stated by S4 Energy; the spacing is calculated.") },
      { id: "keep", cam: "keep", on: ["keep"], set: 100,
        kick: tr("Mire nem jó?", "What is it not for?"), title: tr("Estére már kipörög", "By evening it has run down"),
        text: tr("<p>A csapágyak és a maradék levegő mindig fékeznek egy kicsit. Egyszerű csapágyakkal <b>két óra alatt</b> az energia ötöde, akár a fele is elveszhet.</p><p>Ezért a déli napenergiát nem lendkerékben teszik el estére. Arra akkumulátor vagy tározó való.</p>", "<p>The bearings and the remaining air always brake a little. With simple bearings a fifth or even half of the energy can be lost <b>within two hours</b>.</p><p>So midday solar energy is not kept in flywheels for the evening. Batteries and reservoirs are for that.</p>"),
        calc: tr("Hat óra múlva jó esetben <b>" + pct(100 * Math.pow(1 - D.lose[0] / 100, 3)) + "</b>, rosszabb esetben <b>" + pct(100 * Math.pow(1 - D.lose[1] / 100, 3)) + "</b> marad.", "After six hours <b>" + pct(100 * Math.pow(1 - D.lose[0] / 100, 3)) + "</b> is left at best and <b>" + pct(100 * Math.pow(1 - D.lose[1] / 100, 3)) + "</b> at worst.") + small("Számolva a két óra alatti " + D.lose[0] + "–" + D.lose[1] + " %-os veszteségből (Wikipedia). Mágneses csapággyal kevesebb vész el.", "Calculated from the loss of " + D.lose[0] + "–" + D.lose[1] + "% in two hours (Wikipedia). With magnetic bearings less is lost.") },
      { id: "why", cam: "all", on: W, inset: "en", set: 100,
        kick: tr("Hol tart ma?", "Where does it stand?"), title: tr("Ritka maradt, de nem tűnt el", "Still rare, but not gone"),
        text: tr("<p>Hollandiában két telepen dolgozott együtt lendkerék és akkumulátor. A tulajdonos azóta mindkettőt <b>nagyobb akkumulátorral</b> építette át.</p><p>Máshol viszont új feladatot kapott: a <b>szinkronkompenzátorok</b> tengelyén nehéz lendkerék tartja a hálózat ritmusát.</p>", "<p>At two sites in the Netherlands, flywheels and batteries worked together. The owner has since rebuilt both with a <b>larger battery</b>.</p><p>Elsewhere it has got a new job: on the shaft of <b>synchronous condensers</b>, a heavy flywheel keeps the rhythm of the grid.</p>"), calc: now + ex }
    ];
  }
  function enInset(st) {
    var p = T.flyPhysics(st.v), F = ' font-size="10.5" font-family="inherit"', row = function (y, t, v, c) { return '<text x="0" y="' + (y + 11) + '" fill="#a3b6b1"' + F + ">" + t + '</text><rect x="3" y="' + (y + 15) + '" width="200" height="10" rx="3" fill="#26323a"/><rect x="3" y="' + (y + 15) + '" width="' + (200 * v).toFixed(1) + '" height="10" rx="3" fill="' + c + '"/>'; };
    return "<h4>" + tr("Fordulat és energia", "Speed and energy") + '</h4><svg viewBox="0 0 210 60">' + row(0, tr("fordulat: ", "speed: ") + nf(p.n, 0) + tr(" / perc", " rpm"), p.q, "#b6a2ff") + row(30, tr("energia: ", "energy: ") + nf(p.E, 1) + " kWh", p.share, "#ffcf6b") + "</svg>";
  }

  function apply(st, c) {
    var p = T.flyPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); };
    each("rot", function (e) { e.classList.toggle("still", p.off); }); each("el", function (e) { e.style.display = p.off ? "none" : ""; });
    el.style.setProperty("--rs", p.off ? "9s" : (0.5 / Math.max(0.08, p.q)).toFixed(2) + "s");
    each("rpm", function (e) { e.textContent = nf(p.n, 0) + tr(" / perc", " rpm"); }); each("kwh", function (e) { e.textContent = nf(p.E, 1) + " kWh"; });
    each("pt", function (e) { e.setAttribute("cx", px(p.q).toFixed(1)); e.setAttribute("cy", py(p.share).toFixed(1)); });
  }

  T.register("fly", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 100, step: 5, def: 100, hu: "Fordulatszám", en: "Rotational speed", fmt: function (v) { return nf(v, 0) + tr(" %", "%"); } },
    insets: [{ id: "en", pos: "l", w: 226, dyn: true, html: enInset }],
    aria: function () { return tr("Lendkerekes tároló animált metszete: acélkorong légüres házban, csapágyak, motor-generátor, átalakító, lépésenként nagyítva", "Animated section of a flywheel energy store: steel disc in a vacuum housing, bearings, motor-generator and converter, zoomed step by step"); },
    src: function () { return tr("Szemléltető metszet; nem egy konkrét gép rajza, és nem méretarányos.", "Illustrative section; not the drawing of a specific machine, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
