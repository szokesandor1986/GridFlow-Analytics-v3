/* EuroPhase – vezetett jelenet: folyadékáramos (vanádiumos) akkumulátor (E28m), a GFTour nyilvántartásába regisztrálva.
   A csúszka a töltöttség: ebből következik a két folyadék színe, a tárolt energia és az, hogy meddig ad teljes teljesítményt.
   A fizika tiszta függvény (GFTour.flowPhysics); levezetés, források és feltevések: docs/40. Példatelep a pfinztali kísérleti tároló közölt adataival; a rajz szemléltető. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // Közölt: P teljesítmény, MW; E energia, MWh (Pfinztal); U egy cella feszültsége, V; wh–whi energia egy liter folyadékban, Wh; li ugyanez lítiumionosnál; eff, lef oda-vissza hatásfok, % (tól–ig); cyc élettartam, töltés
  // C: Jimusaer (Kína), sun a mellette lévő naperőmű, MW; L: Laufenburg (Svájc), terv, pit a gödör mélysége, m. Feltevés: bus egy cellasor feszültsége, V; pool olimpiai medence, m³
  var D = { P: 2, E: 20, U: 1.25, wh: 25, whi: 35, li: 250, eff: [65, 80], lef: [80, 95], cyc: 12000, C: { P: 200, E: 1000, sun: 1000 }, L: { P: 1200, E: 2100, pit: 27, y: [2028, 2029] }, bus: 800, pool: 2500 };
  D.V = D.E * 1000 / D.wh;                                                              // m³ folyadék a két tartályban együtt
  D.cells = D.bus / D.U;                                                                // ennyi cella sorban
  D.h = D.E / D.P;                                                                      // ennyi óráig ad teljes teljesítményt telítve
  D.ls = D.V * 1000 / (D.h * 3600);                                                     // legalább ennyi liter kell másodpercenként teljes teljesítményen
  D.years = D.cyc / 365;                                                                // napi egy töltéssel
  T.FLOW = D;
  function mix(a, b, q) { return "#" + [1, 3, 5].map(function (i) { return Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - q) + parseInt(b.slice(i, i + 2), 16) * q).toString(16).padStart(2, "0"); }).join(""); }
  T.flowPhysics = function (v) {
    var q = Math.max(0, Math.min(100, v == null || isNaN(v) ? 0 : +v)) / 100;
    return { q: q, empty: q === 0, full: q === 1, E: D.E * q, h: D.h * q, neg: mix("#3fa56b", "#9a6cf0", q), pos: mix("#3a82d6", "#f0c12f", q) };
  };

  // ---------------------------------------------------------------- rajz: középen a cellaköteg, két oldalán a két folyadék tartálya, jobbra az átalakító és a hálózat
  var G = 420;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function part(id, s) { return '<g data-p="' + id + '">' + s + "</g>"; }
  function rect(x, y, w, h, c, r) { return '<rect class="' + (c || "w") + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }
  function wire(d) { return '<path class="elb" d="' + d + '"/><path class="el" data-k="el" d="' + d + '"/>'; }
  function hose(d, c) { return '<path class="vf-wall" d="' + d + '"/><path class="vf-pipe ' + c + '" d="' + d + '"/><path class="vf-run" data-k="run" d="' + d + '"/>'; }
  function tank(x, c, id) { return rect(x, 180, 180, 240, "w", 14) + rect(x + 10, 204, 160, 206, c, 8) + '<path class="ln thin" d="M' + (x + 10) + " 204 H" + (x + 170) + '"/>' + k(x + 90, 316, "", "middle", id); }
  function pump(x) { return '<circle class="w" cx="' + x + '" cy="392" r="22"/><g class="spin" data-k="fan" style="--rs:1.6s;transform-origin:' + x + 'px 392px"><path class="vf-imp" d="M' + (x - 15) + " 392 H" + (x + 15) + " M" + x + " 377 V407 M" + (x - 10.6) + " 381.4 L" + (x + 10.6) + " 402.6 M" + (x + 10.6) + " 381.4 L" + (x - 10.6) + ' 402.6"/></g>'; }
  function plant() {
    var cells = "", i; for (i = 0; i < 9; i++) cells += rect(410 + i * 16, 210, 5, 110, "vf-neg") + rect(415 + i * 16, 210, 2, 110, "vf-mem") + rect(417 + i * 16, 210, 5, 110, "vf-pos");
    var s = part("tkn", tank(90, "vf-neg", "sn") + mu(180, 130, tr("negatív folyadék", "negative liquid"), "middle")) + part("tkp", tank(690, "vf-pos", "sp") + mu(780, 130, tr("pozitív folyadék", "positive liquid"), "middle"));
    s += part("hose", hose("M265 392 H425 V326", "vf-neg") + hose("M425 204 V152 H180 V186", "vf-neg") + hose("M695 392 H535 V326", "vf-pos") + hose("M535 204 V152 H780 V186", "vf-pos"));
    s += part("stk", '<path class="vf-con" d="M462 ' + G + " V330 H498 V" + G + ' Z"/>' + rect(400, 200, 160, 130, "w", 5) + cells + mu(468, 184, tr("cellaköteg", "cell stack"), "middle"));
    s += part("pmp", pump(335) + pump(625) + mu(335, 452, tr("szivattyú", "pump"), "middle") + mu(625, 452, tr("szivattyú", "pump"), "middle"));
    s += part("conv", wire("M520 200 V92 H950 V290") + rect(908, 290, 84, 130, "w", 5) + '<path class="ln" d="M920 322 q8 -12 15 0 t15 0 M960 316 h20 M960 326 h20 M920 350 H980 M920 366 H980 M920 382 H980"/>' + k(950, 408, "", "middle", "mw") + mu(950, 452, tr("átalakító", "converter"), "middle"));
    return s + part("grid", wire("M992 350 H1026 V206 H1700") + '<path class="ln" d="M1048 ' + G + " L1062 190 L1076 " + G + " M1040 206 H1084 M1046 226 H1078 M1052 350 L1069 280 M1072 350 L1055 280" + '"/>' + mu(1062, 172, tr("hálózat", "grid"), "middle"));
  }
  function pnl(x) { return '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>'; }
  // ---- egy cella kisütéskor
  function cellPanel() {
    var x = -26, s = pnl(x) + '<path class="vf-lead" d="M' + (x + 58) + " 740 V694 H" + (x + 482) + ' V740"/><path class="vf-e" d="M' + (x + 58) + " 740 V694 H" + (x + 482) + ' V740"/><circle class="vf-lamp" cx="' + (x + 270) + '" cy="694" r="15"/><path class="ln thin" d="M' + (x + 260) + " 684 L" + (x + 280) + " 704 M" + (x + 280) + " 684 L" + (x + 260) + ' 704"/>';
    s += rect(x + 50, 740, 16, 150, "vf-pl") + rect(x + 66, 740, 190, 150, "vf-neg") + rect(x + 256, 732, 28, 166, "vf-mem") + rect(x + 284, 740, 190, 150, "vf-pos") + rect(x + 474, 740, 16, 150, "vf-pl");
    s += '<path class="vf-h" d="' + [764, 866].map(function (y) { return "M" + (x + 216) + " " + y + " H" + (x + 324); }).join(" ") + '"/>' + k(x + 150, 822, tr("negatív oldal", "negative side")) + k(x + 390, 822, tr("pozitív oldal", "positive side")) + mu(x + 270, 924, tr("hártya", "membrane"), "middle");
    return s + rect(x + 50, 944, 14, 14, "vf-se", 2) + mu(x + 72, 956, tr("elektronok", "electrons"), "start") + rect(x + 290, 944, 14, 14, "vf-sh", 2) + mu(x + 312, 956, tr("hidrogénionok", "hydrogen ions"), "start");
  }
  // ---- a cellaköteg a teljesítmény, a tartály az idő: [MW, MWh, fölirat]
  T.flowMix = [[2, 8], [2, 20], [4, 20]];
  function sizePanel() {
    var x = 560, names = [tr("kis tartály", "small tanks"), tr("nagy tartály", "large tanks"), tr("több cella", "more cells")], s = pnl(x);
    T.flowMix.forEach(function (m, i) {
      var c = x + 90 + i * 180, h = 7.6 * m[1], j; s += rect(c - 70, 862 - h, 40, h, "vf-neg", 4) + rect(c - 26, 862 - h, 40, h, "vf-pos", 4); for (j = 0; j < m[0]; j++) s += rect(c + 26, 862 - 24 * (j + 1), 44, 21, "vf-br", 3);
      s += mu(c, 686, names[i], "middle") + k(c, 892, nf(m[0], 0) + " MW") + k(c, 922, nf(m[1], 0) + " MWh") + k(c, 952, nf(m[1] / m[0], 0) + tr(" óra", " hours"));
    });
    return s + '<path class="ln thin" d="M' + (x + 14) + " 862 H" + (x + 526) + '"/>';
  }
  // ---- helyigény és veszteség a lítiumionoshoz mérve
  function cmpPanel() {
    var x = 1146, X = x + 32, W = 360, s = pnl(x), bar = function (y, a, b, m, c, t) { return (b > a ? rect(X, y, W * b / m, 24, c + " vf-hi", 3) : "") + rect(X, y, W * a / m, 24, c, 3) + k(X + 12 + W * b / m, y + 18, t, "start"); }, pct = function (v) { return v[0] + "–" + v[1] + tr(" %", "%"); };
    s += mu(X, 684, tr("energia egy literben", "energy per litre"), "start") + bar(698, D.wh, D.whi, D.li, "vf-b0", D.wh + "–" + D.whi + " Wh") + bar(730, D.li, D.li, D.li, "vf-b1", D.li + " Wh");
    s += mu(X, 804, tr("ennyi jön vissza", "share that comes back"), "start") + bar(818, D.eff[0], D.eff[1], 100, "vf-b0", pct(D.eff)) + bar(850, D.lef[0], D.lef[1], 100, "vf-b1", pct(D.lef));
    return s + rect(X, 929, 14, 14, "vf-b0", 2) + mu(X + 22, 941, tr("folyadékáramos", "flow battery"), "start") + rect(X + 250, 929, 14, 14, "vf-b1", 2) + mu(X + 272, 941, tr("lítiumionos", "lithium-ion"), "start");
  }
  // ---- három telep
  function bigPanel() {
    var x = 1732, X = x + 32, W = 270, s = pnl(x), row = function (y, t, E, c, u) { return mu(X, y, t, "start") + rect(X, y + 14, Math.max(3, W * E / D.L.E), 30, c, 3) + k(X + 12 + W * E / D.L.E, y + 35, nf(E, 0) + " MWh" + (u || ""), "start"); };
    return s + row(700, "Pfinztal, " + tr("Németország", "Germany"), D.E, "vf-b0") + row(796, "Jimusaer, " + tr("Kína", "China"), D.C.E, "vf-b0") + row(892, "Laufenburg, " + tr("Svájc", "Switzerland"), D.L.E, "vf-plan", tr(" (terv)", " (plan)"));
  }

  function svg() { return '<path class="ground" d="M-900 ' + G + ' H2600 V1500 H-900 Z"/>' + plant() + part("cell", cellPanel()) + part("size", sizePanel()) + part("cmp", cmpPanel()) + part("big", bigPanel()); }
  function pc(x) { return [x - 18, 628, 576, 357.1]; }
  var CAM = { all: [40, -95, 1120, 694.4], tk: [66, 20, 828, 513.4], cell: pc(-26), stk: [270, 90, 420, 260.4], pmp: [230, 150, 500, 310], size: pc(560), cmp: pc(1146), big: pc(1732) };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.flowPhysics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, W = ["tkn", "tkp", "hose", "stk", "pmp", "conv", "grid"], pct = function (v) { return nf(v, 0) + tr(" %", "%"); };
    var ex = small("A németországi Pfinztal közölt adataival: " + nf(D.E, 0) + " MWh és " + nf(D.P, 0) + " MW.", "With the published data of Pfinztal, Germany: " + nf(D.E, 0) + " MWh and " + nf(D.P, 0) + " MW.");
    var now = p.empty ? tr("A két folyadék most <b>lemerült</b>.", "Both liquids are <b>discharged</b> now.") : tr("Most <b>" + nf(p.E, 0) + " MWh</b> van a két folyadékban.", "The two liquids hold <b>" + nf(p.E, 0) + " MWh</b> now.");
    return [
      { id: "all", cam: "all", on: W, inset: "en", set: 80,
        kick: tr("Az egész", "The whole"), title: tr("Akkumulátor, amelynek tankja van", "A battery with a tank"),
        text: tr("<p>A két tartályban savas víz van, benne <b>föloldott fém</b>: vanádium. Szivattyúk nyomják át egy cellakötegen, és ott lesz belőle villamos energia.</p><p>Visszafelé is megy: ha sok a nap- vagy a szélenergia, a köteg <b>föltölti</b> a folyadékot.</p>", "<p>The two tanks hold acidic water with a <b>dissolved metal</b> in it: vanadium. Pumps push it through a cell stack, where it turns into electricity.</p><p>It also works backwards: when there is plenty of solar or wind energy, the stack <b>charges</b> the liquid.</p>"), calc: now + ex },
      { id: "tk", cam: "tk", on: ["tkn", "tkp", "hose"], inset: "en", set: 100,
        kick: tr("A folyadék", "The liquid"), title: tr("A színe elárulja, mennyi van benne", "Its colour tells how full it is"),
        text: tr("<p>A vanádiumnak itt négy állapota van, és mindegyik <b>más színű</b>. Töltéskor az egyik folyadék zöldből lila lesz, a másik kékből sárga.</p><p>A tartályok szintje közben <b>nem változik</b>. Ugyanaz a folyadék jár körbe, csak az állapota más.</p>", "<p>Vanadium has four states here, and each has a <b>different colour</b>. During charging, one liquid turns from green to violet, the other from blue to yellow.</p><p>The level in the tanks <b>does not change</b>. The same liquid goes round, only its state is different.</p>"),
        calc: tr("A folyadék most <b>" + pct(p.q * 100) + "-ban</b> van föltöltve.", "The liquid is charged to <b>" + pct(p.q * 100) + "</b> now.") + small("A köztes színek elvi keverékek; a valóságban sötétebbek.", "The colours in between are schematic mixtures; in reality they are darker.") },
      { id: "cell", cam: "cell", on: ["cell"], set: 100,
        kick: tr("Egy cella", "One cell"), title: tr("Két folyadék, köztük egy hártya", "Two liquids with a membrane between them"),
        text: tr("<p>Kisütéskor a negatív folyadék <b>elektronokat</b> ad le. Ezek kívül, a vezetéken jutnak át a másik oldalra, és útközben dolgoznak.</p><p>A folyadékokat vékony <b>hártya</b> választja el. Főleg a kicsi hidrogénionokat engedi át: így zárul a kör.</p>", "<p>During discharge the negative liquid gives off <b>electrons</b>. They reach the other side through the wire outside and do work on the way.</p><p>A thin <b>membrane</b> separates the liquids. It lets through mainly the tiny hydrogen ions: that closes the circuit.</p>"),
        calc: tr("Egy cella kb. <b>" + nf(D.U, 2) + " volt</b>, kevesebb, mint egy ceruzaelem.", "One cell gives about <b>" + nf(D.U, 2) + " volts</b>, less than an AA battery.") + small("Közölt érték; a ceruzaelem 1,5 voltos.", "Published value; an AA battery has 1.5 volts.") },
      { id: "stk", cam: "stk", on: ["stk", "hose", "conv"], set: 100,
        kick: tr("A cellaköteg", "The cell stack"), title: tr("Egy cella kevés, százak kellenek", "One cell is not enough, it takes hundreds"),
        text: tr("<p>A cellákat szorosan <b>egymás mellé</b> rakják, mint a szeleteket a kenyérben. Sorba kötve összeadódik a feszültségük.</p><p>A köteg nagysága szabja meg a <b>teljesítményt</b>: több cella, több megawatt.</p>", "<p>The cells are packed tightly <b>side by side</b>, like slices in a loaf of bread. Connected in series, their voltages add up.</p><p>The size of the stack sets the <b>power</b>: more cells, more megawatts.</p>"),
        calc: tr(nf(D.bus, 0) + " volthoz kb. <b>" + nf(D.cells, 0) + " cella</b> kell sorban.", "About <b>" + nf(D.cells, 0) + " cells</b> in series are needed for " + nf(D.bus, 0) + " volts.") + small("Számolva; a " + nf(D.bus, 0) + " volt feltevés.", "Calculated; the " + nf(D.bus, 0) + " volts are an assumption.") },
      { id: "pmp", cam: "pmp", on: ["pmp", "hose", "stk"], inset: "en", set: 80,
        kick: tr("A szivattyúk", "The pumps"), title: tr("A folyadéknak mozognia kell", "The liquid has to move"),
        text: tr("<p>A cellákba mindig friss folyadék kell, ezért két <b>szivattyú</b> keringeti. A hajtásuk energiát visz el.</p><p>Van előnye is: ha a szivattyúk pihennek, a tartályokban a töltés <b>sokáig megmarad</b>, mert a két folyadék nem találkozik.</p>", "<p>The cells always need fresh liquid, so two <b>pumps</b> keep it going round. Driving them takes energy.</p><p>There is an advantage too: when the pumps rest, the charge in the tanks <b>lasts for a long time</b>, because the two liquids do not meet.</p>"),
        calc: (p.empty ? tr("Most <b>áll</b>: lemerült, nincs mit leadnia.", "It <b>stands still</b> now: it is empty and has nothing to give.") : tr("Még <b>" + nf(p.h, 1) + " óráig</b> adna " + nf(D.P, 0) + " MW-ot, másodpercenként legalább <b>" + nf(D.ls, 0) + " liter</b> folyadékból.", "It could give " + nf(D.P, 0) + " MW for another <b>" + nf(p.h, 1) + " hours</b>, from at least <b>" + nf(D.ls, 0) + " litres</b> of liquid per second.")) + small("Számolva literenként " + D.wh + " Wh-val. A szivattyúk ennél többet forgatnak.", "Calculated with " + D.wh + " Wh per litre. The pumps move more than this.") },
      { id: "size", cam: "size", on: ["size"], set: 80,
        kick: tr("A méret", "The size"), title: tr("Az erőt és az időt külön lehet venni", "Power and time can be bought separately"),
        text: tr("<p>A lítiumionos akkumulátorban a kettő össze van nőve. Itt a <b>cellaköteg</b> adja az erőt, a <b>tartály</b> pedig az időt.</p><p>Ha hosszabb tárolás kell, elég nagyobb tartály és több folyadék. Cellából nem kell több.</p>", "<p>In a lithium-ion battery the two are tied together. Here the <b>cell stack</b> gives the power and the <b>tank</b> gives the time.</p><p>If longer storage is needed, larger tanks and more liquid are enough. No more cells are needed.</p>"),
        calc: tr(nf(D.E, 0) + " MWh-hoz kb. <b>" + nf(D.V, 0) + " m³</b> folyadék kell: egy olimpiai medence harmada.", nf(D.E, 0) + " MWh takes about <b>" + nf(D.V, 0) + " m³</b> of liquid: a third of an Olympic pool.") + small("Számolva literenként " + D.wh + " Wh-val; a medence " + nf(D.pool, 0) + " m³. A három telep kitalált példa.", "Calculated with " + D.wh + " Wh per litre; the pool holds " + nf(D.pool, 0) + " m³. The three sites are invented examples.") },
      { id: "cmp", cam: "cmp", on: ["cmp"], set: 80,
        kick: tr("Előny és hátrány", "Pros and cons"), title: tr("Nagy helyet kér, de sokáig bírja", "It needs a lot of space but lasts long"),
        text: tr("<p>Egy liter folyadékban kb. <b>tizedannyi</b> energia fér el, mint a lítiumionos cellában, és a töltésből is több vész el. Autóba nem való.</p><p>Cserébe a folyadék vízalapú, ezért <b>nem gyullad ki</b>, és nagyon sok töltést elvisel.</p>", "<p>A litre of the liquid holds about <b>a tenth</b> of the energy of a lithium-ion cell, and more of the charge is lost as well. It is not for cars.</p><p>In return the liquid is based on water, so it <b>does not catch fire</b>, and it takes a great many charges.</p>"),
        calc: tr("Napi egy töltéssel <b>" + nf(D.years, 0) + " évig</b> tartana.", "With one charge a day it would last <b>" + nf(D.years, 0) + " years</b>.") + small("Számolva " + nf(D.cyc, 0) + " töltésből, ennyi a közölt alsó határ. A szivattyúkat, hártyákat közben cserélni kell.", "Calculated from " + nf(D.cyc, 0) + " charges, the lower published limit. Pumps and membranes have to be replaced meanwhile.") },
      { id: "big", cam: "big", on: ["big"], set: 80,
        kick: tr("A legnagyobbak", "The largest"), title: tr("Kínában már gigawattórás", "In China it has reached a gigawatt-hour"),
        text: tr("<p>A világ első ekkora telepe 2025 végén indult Hszincsiangban, egy <b>" + nf(D.C.sun, 0) + " megawattos naperőmű</b> mellett. Öt óráig ad teljes teljesítményt.</p><p>A svájci <b>Laufenburgban</b> ennél is nagyobbat terveznek. Már ássák hozzá a " + D.L.pit + " méter mély gödröt.</p>", "<p>The world's first site of this size started in Xinjiang at the end of 2025, next to a <b>" + nf(D.C.sun, 0) + " megawatt solar farm</b>. It gives full power for five hours.</p><p>An even larger one is planned in <b>Laufenburg</b>, Switzerland. The " + D.L.pit + " metre deep pit for it is already being dug.</p>"),
        calc: tr("A kínai telep <b>" + nf(D.C.E / D.E, 0) + "-szer</b> annyit tárol, mint a pfinztali.", "The Chinese site stores <b>" + nf(D.C.E / D.E, 0) + " times</b> as much as Pfinztal.") + small("Közölt adatok. A svájci " + nf(D.L.P, 0) + " MW-os lenne, " + D.L.y[0] + "-ra vagy " + D.L.y[1] + "-re ígérik.", "Published data. The Swiss one would have " + nf(D.L.P, 0) + " MW and is promised for " + D.L.y[0] + " or " + D.L.y[1] + ".") },
      { id: "why", cam: "all", on: W, inset: "en", set: 80,
        kick: tr("Mikor éri meg?", "When is it worth it?"), title: tr("A hosszú estékre való", "Made for long evenings"),
        text: tr("<p>Néhány órára ma a <b>lítiumionos</b> akkumulátor az olcsóbb, ezért abból épül a legtöbb. A folyadékáramos ott lehet jobb, ahol naponta, <b>sok órán át</b> kell tárolni.</p><p>Pfinztalban egy szélturbinával dolgozik együtt. Magyarországi nagy telepről nem tudunk.</p>", "<p>For a few hours, <b>lithium-ion</b> batteries are cheaper today, so most new ones are of that type. Flow batteries may be better where energy has to be stored every day for <b>many hours</b>.</p><p>In Pfinztal it works together with a wind turbine. We know of no large site in Hungary.</p>"), calc: now + ex }
    ];
  }
  function enInset(st) {
    var p = T.flowPhysics(st.v), F = ' font-size="10.5" font-family="inherit"', row = function (y, t, v, c) { return '<text x="0" y="' + (y + 11) + '" fill="#a3b6b1"' + F + ">" + t + '</text><rect x="3" y="' + (y + 15) + '" width="200" height="10" rx="3" fill="#26323a"/><rect x="3" y="' + (y + 15) + '" width="' + (200 * v).toFixed(1) + '" height="10" rx="3" fill="' + c + '"/>'; };
    return "<h4>" + tr("Mennyi van benne?", "How much is inside?") + '</h4><svg viewBox="0 0 210 60">' + row(0, tr("energia: ", "energy: ") + nf(p.E, 0) + " MWh", p.q, p.neg) + row(30, tr("teljes teljesítményen: ", "at full power: ") + nf(p.h, 1) + tr(" óra", " hours"), p.q, p.pos) + "</svg>";
  }

  function apply(st, c) {
    var p = T.flowPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); };
    el.style.setProperty("--vn", p.neg); el.style.setProperty("--vp", p.pos);
    ["run", "el"].forEach(function (id) { each(id, function (e) { e.style.display = p.empty ? "none" : ""; }); }); each("fan", function (e) { e.classList.toggle("still", p.empty); });
    ["sn", "sp"].forEach(function (id) { each(id, function (e) { e.textContent = nf(p.q * 100, 0) + tr(" %", "%"); }); }); each("mw", function (e) { e.textContent = nf(p.empty ? 0 : D.P, 0) + " MW"; });
  }

  T.register("flow", {
    camBase: 900, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 100, step: 5, def: 80, hu: "Töltöttség", en: "Charge level", fmt: function (v) { return nf(v, 0) + tr(" %", "%"); } },
    insets: [{ id: "en", pos: "l", w: 226, dyn: true, html: enInset }],
    aria: function () { return tr("Folyadékáramos akkumulátor animált metszete: két tartály folyadékkal, szivattyúk, cellaköteg, átalakító, hálózat, lépésenként nagyítva", "Animated section of a flow battery: two tanks of liquid, pumps, cell stack, converter and grid, zoomed step by step"); },
    src: function () { return tr("Szemléltető metszet; nem egy konkrét telep rajza, és nem méretarányos.", "Illustrative section; not the drawing of a specific plant, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
