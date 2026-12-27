/* EuroPhase – vezetett jelenet: gázhűtésű reaktor (AGR, E28i), a GFTour nyilvántartásába regisztrálva.
   A csúszka a reaktor hőteljesítménye. A fizika tiszta függvény (GFTour.agrPhysics); levezetés és források: docs/40.
   Példagép a skóciai Torness 2 közölt teljesítményével; a rajz szemléltető, nem egy konkrét erőmű rajza. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // P: hőteljesítmény, G: bruttó, E: nettó villamos teljesítmény, E0: az eredetileg tervezett nettó, MW (Torness 2, közölt); hot, cold: a gáz hőmérséklete a zóna után és a kazán alján, °C, pg: gáznyomás, bar;
  // ts, ps: gőzhőmérséklet és -nyomás, °C, bar (az AGR típusra közölt értékek); cp: a szén-dioxid fajhője ezen a hőmérsékleten, kJ/(kg·K) (feltevés); pwr: egy nyomottvizes blokk (EPR) közölt vízhőmérséklete és gőze, °C; LO: a legkisebb tartós teljesítmény, példaérték
  var D = { P: 1623, G: 682, E: 605, E0: 645, hot: 640, cold: 278, pg: 40, ts: 540, ps: 160, cp: 1.15, n: 3000, pwr: { hot: 325, ts: 293 }, LO: 0.25 };
  T.AGR = D;
  T.agrPhysics = function (v) {
    var q = Math.max(0, Math.min(100, v == null || isNaN(v) ? 100 : +v)) / 100, off = q < D.LO - 1e-9; if (off) q = 0;
    return { q: q, off: off, th: D.P * q, gross: D.G * q, net: D.E * q, own: (D.G - D.E) * q, gas: 1000 * D.P * q / (D.cp * (D.hot - D.cold)), waste: (D.P - D.G) * q };
  };

  // ---------------------------------------------------------------- rajz: balra a betontartály a zónával, jobbra a turbina; alatta négy ábra
  var G = 420, AY = 300;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }
  function part(id, s) { return '<g data-p="' + id + '">' + s + "</g>"; }
  function rect(x, y, w, h, c, r) { return '<rect class="' + (c || "w") + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }
  function flow(d, c, bare) { return (bare ? "" : '<path class="ln thin" d="' + d + '"/>') + '<path class="air fl ' + c + '" data-k="fl" d="' + d + '"/>'; }
  function wire(d) { return '<path class="elb" d="' + d + '"/><path class="el" data-k="el" d="' + d + '"/>'; }
  function blades(xs) { return xs.map(function (x, i) { var r = 14 + 0.2125 * (x - 560); return '<g class="bs" style="--ph:' + (-((i * 0.31 + 0.2) % 1)).toFixed(2) + ";transform-origin:" + x + "px " + AY + 'px"><path class="ln bl" d="M' + x + " " + (AY - r).toFixed(1) + " V" + (AY + r).toFixed(1) + '"/></g>'; }).join(""); }
  function reactor() {
    var i, x, s = part("ves", '<path class="ag-con" fill-rule="evenodd" d="M66 ' + G + " V76 Q66 64 78 64 H422 Q434 64 434 76 V" + G + " Z M110 382 V124 Q110 112 122 112 H378 Q390 112 390 124 V382 Z" + '"/><path class="ag-ten" d="M80 78 V412 M94 78 V412 M406 78 V412 M420 78 V412 M78 78 H422 M78 94 H422"/>' + dt(58, 96, tr("betontartály", "concrete vessel"), "end"));
    s += part("mach", '<path class="ln m" d="M120 62 H380"/>' + rect(232, 22, 36, 40, "w m", 4) + '<path class="ln" d="M250 62 V112"/>' + dt(278, 40, tr("átrakógép", "fuelling machine"), "start"));
    s += part("boil", [[118, 1], [334, -1]].map(function (b) { for (var z = "M" + (b[0] + 6) + " 206", j = 0; j < 9; j++) z += " H" + (b[0] + (j % 2 ? 6 : 42)) + " v13"; return rect(b[0], 190, 48, 146, "w o", 4) + '<path class="hotln" d="' + z + '"/>'; }).join("") + mu(358, 154, tr("kazán", "boiler"), "middle"));
    s += part("core", rect(196, 206, 108, 112, "ag-gr", 3) + [0, 1, 2, 3, 4, 5].map(function (j) { return rect(203 + j * 17.4, 210, 7, 104, "glow", 2); }).join("") + '<path class="ln thin" d="M184 326 V190 Q184 150 250 150 Q316 150 316 190 V326"/>' + mu(250, 346, tr("zóna", "core"), "middle"));
    s += part("rods", [220, 250, 280].map(function (r) { return '<path class="ln m" d="M' + r + ' 112 V152"/><path class="ln m rodl" data-k="rod" d="M' + r + ' 152 V214"/>'; }).join(""));
    s += part("gas", flow("M206.5 314 V200 M241.3 314 V200 M258.7 314 V200 M293.5 314 V200", "hot", 1) + flow("M232 196 V168 H142 V262", "hot", 1) + flow("M268 196 V168 H358 V262", "hot", 1) + flow("M142 262 V352", "ag-cold", 1) + flow("M358 262 V352", "ag-cold", 1) + flow("M156 360 H228 V322", "ag-cold", 1) + flow("M344 360 H272 V322", "ag-cold", 1));
    s += part("circ", [142, 358].map(function (c) { for (var d = "", j = 0; j < 6; j++) { var a = j * Math.PI / 3; d += "M" + c + " 360 L" + (c + 12 * Math.cos(a)).toFixed(1) + " " + (360 + 12 * Math.sin(a)).toFixed(1); } return '<circle class="w" cx="' + c + '" cy="360" r="15"/><g class="ag-fan" data-k="fan" style="transform-origin:' + c + 'px 360px"><path class="ln m" d="' + d + '"/></g>'; }).join("") + mu(250, 374, tr("gázkeringtetők", "gas circulators"), "middle"));
    return s;
  }
  function hall() {
    var s = part("hall", '<path class="ln thin" d="M516 ' + G + " V210 H846 V" + G + '"/>') + part("sea", '<path class="wtr sea" d="M600 470 H1500 V530 H600 Z"/>' + mu(860, 504, tr("tengervíz", "sea water"), "middle"));
    s += part("steam", flow("M376 206 H470 V" + AY + " H560", "stm") + mu(446, 194, tr("gőz", "steam"), "start")) + part("feed", flow("M580 404 H470 V328 H376", "wat"));
    s += part("turb", '<path class="w" d="M560 ' + (AY - 18) + " V" + (AY + 18) + " L720 " + (AY + 52) + " V" + (AY - 52) + ' Z"/><g class="rot" data-k="rot">' + blades([582, 610, 638, 666, 694]) + '</g><path class="ln m" d="M560 ' + AY + ' H732"/>' + mu(640, 238, tr("turbina", "turbine"), "middle"));
    s += part("grid", wire("M802 300 H858") + '<circle class="w" cx="872" cy="291" r="13"/><circle class="w" cx="872" cy="309" r="13"/>' + wire("M885 300 H900 V196 H1000") + '<path class="ln" d="M948 ' + G + " L960 180 L972 " + G + " M940 196 H980 M946 216 H974 M952 340 L966 260 M968 340 L954 260" + '"/>');
    s += part("gen", rect(732, 264, 70, 72, "w", 4) + '<g class="rot" data-k="rot"><path class="pole" d="M742 282 H792 M742 300 H792 M742 318 H792"/></g>' + mu(744, 254, tr("generátor", "generator"), "start"));
    s += part("cond", '<path class="w t" d="M640 ' + (AY + 35) + " L720 " + (AY + 52) + ' V372 H640 Z"/>' + flow("M680 340 V376", "stm", 1) + rect(580, 372, 180, 44, "w", 3) + '<path class="ln thin" d="M592 390 H748 M592 399 H748 M592 408 H748"/>' + flow("M740 492 V416", "cw") + flow("M620 416 V492", "cw") + dt(772, 398, tr("kondenzátor", "condenser"), "start"));
    return s;
  }
  function pnl(x) { return '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>'; }
  // ---- a grafit lassító hatása: egy neutron útja két üzemanyagpálca között
  function graphPanel() {
    var x = -26, i, j, s = pnl(x) + rect(x + 96, 700, 348, 200, "ag-gr", 4), z = [[82, 742], [140, 790], [176, 724], [222, 812], [262, 752], [300, 846], [338, 776], [378, 864], [414, 806], [458, 838]];
    for (i = 0; i < 12; i++) for (j = 0; j < 7; j++) s += '<circle class="ag-at" cx="' + (x + 112 + i * 29) + '" cy="' + (714 + j * 28.6).toFixed(1) + '" r="3"/>';
    s += rect(x + 58, 700, 24, 200, "glow", 6) + rect(x + 458, 700, 24, 200, "glow", 6) + '<path class="ag-n" d="' + z.map(function (p, n) { return (n ? " L" : "M") + (x + p[0]) + " " + p[1]; }).join("") + '"/><circle class="ag-dot" cx="' + (x + 82) + '" cy="742" r="6"/><circle class="ag-dot lo" cx="' + (x + 458) + '" cy="838" r="6"/>';
    return s + mu(x + 70, 686, tr("urán", "uranium"), "middle") + mu(x + 470, 686, tr("urán", "uranium"), "middle") + mu(x + 270, 686, tr("grafit", "graphite"), "middle") + mu(x + 92, 930, tr("gyors neutron", "fast neutron"), "middle") + mu(x + 448, 930, tr("lassú neutron", "slow neutron"), "middle") + mu(x + 270, 960, tr("elvi rajz", "schematic"), "middle");
  }
  // ---- hőmérsékletek: nyomottvizes és gázhűtésű
  function tempPanel() {
    var x = 560, B = 900, h = function (t) { return t * 0.3; }, bar = function (cx, t, c) { return '<rect class="' + c + '" x="' + (cx - 26) + '" y="' + (B - h(t)).toFixed(1) + '" width="52" height="' + h(t).toFixed(1) + '" rx="3"/>' + k(cx, (B - h(t) - 9).toFixed(1), t + " °C", "middle"); };
    return pnl(x) + bar(x + 100, D.pwr.hot, "ag-b0") + bar(x + 168, D.hot, "ag-b1") + bar(x + 366, D.pwr.ts, "ag-b0") + bar(x + 434, D.ts, "ag-b1") + '<path class="ln thin" d="M' + (x + 40) + " " + B + " H" + (x + 500) + '"/>' + mu(x + 134, 924, tr("a reaktor után", "after the reactor"), "middle") + mu(x + 400, 924, tr("gőz a turbinánál", "steam at the turbine"), "middle") + rect(x + 40, 945, 14, 12, "ag-b0", 2) + mu(x + 60, 956, tr("nyomottvizes (EPR)", "pressurised water (EPR)"), "start") + rect(x + 380, 945, 14, 12, "ag-b1", 2) + mu(x + 400, 956, tr("gázhűtésű", "gas-cooled"), "start");
  }
  // ---- hőből villamos energia: mennyi marad a végén
  function netPanel() {
    var x = 1146, s = pnl(x), row = function (y, id, t, c) { return mu(x + 40, y, t, "start") + '<rect class="ag-bk" x="' + (x + 40) + '" y="' + (y + 10) + '" width="460" height="30" rx="4"/><rect class="' + c + '" data-k="b' + id + '" x="' + (x + 40) + '" y="' + (y + 10) + '" width="0" height="30" rx="4"/>' + k(x + 500, y, "", "end", "t" + id); };
    return s + row(700, "h", tr("hő a reaktorból", "heat from the reactor"), "ag-b1") + row(778, "g", tr("ennyit ad a generátor", "the generator gives"), "ag-b2") + row(856, "n", tr("ennyi jut a hálózatra", "this reaches the grid"), "ag-b3") + mu(x + 270, 946, tr("a különbség az erőmű saját fogyasztása", "the difference is the plant's own use"), "middle");
  }
  // ---- egy grafittégla felülről: hornyok a szélén, középen az üzemanyag helye
  function brickPanel() {
    var x = 1732, cx = x + 160, cy = 806, i, a, s = pnl(x) + '<circle class="ag-gr" cx="' + cx + '" cy="' + cy + '" r="124"/>';
    for (i = 0; i < 8; i++) { a = i * 45; s += '<rect class="ag-key" x="' + (cx - 9) + '" y="' + (cy - 127) + '" width="18" height="26" transform="rotate(' + a + " " + cx + " " + cy + ')"/>'; }
    s += '<circle class="ag-key" cx="' + cx + '" cy="' + cy + '" r="60"/>'; for (i = 0; i < 18; i++) { a = i * Math.PI / 9; s += '<circle class="ag-pin" cx="' + (cx + 44 * Math.cos(a)).toFixed(1) + '" cy="' + (cy + 44 * Math.sin(a)).toFixed(1) + '" r="5"/>'; } for (i = 0; i < 12; i++) { a = i * Math.PI / 6; s += '<circle class="ag-pin" cx="' + (cx + 27 * Math.cos(a)).toFixed(1) + '" cy="' + (cy + 27 * Math.sin(a)).toFixed(1) + '" r="5"/>'; }
    return s + '<path class="ag-crk" d="M' + (cx + 71) + " " + (cy - 71) + " l-7 3 l-2 9 l-8 2 l-3 8 l-9 5" + '"/><path class="ln thin" d="M' + (cx + 62) + " " + (cy - 58) + " L" + (x + 326) + " 706 M" + (cx + 116) + " " + cy + " H" + (x + 326) + " M" + (cx + 44) + " " + (cy + 12) + " L" + (x + 326) + ' 902"/>' + k(x + 334, 711, tr("repedés", "crack"), "start") + mu(x + 334, 811, tr("horony", "keyway"), "start") + mu(x + 334, 907, tr("üzemanyag", "fuel"), "start") + mu(x + 270, 956, tr("egy grafittégla felülről, elvi rajz", "one graphite brick from above, schematic"), "middle");
  }

  function svg() {
    return '<path class="ground" d="M-900 ' + G + ' H2600 V1500 H-900 Z"/>' + hall() + reactor() + part("graph", graphPanel()) + part("temp", tempPanel()) + part("net", netPanel()) + part("brick", brickPanel());
  }
  function pc(x) { return [x - 18, 628, 576, 357.1]; }
  var CAM = { all: [-40, -100, 1130, 700.6], core: [40, 122, 420, 260.4], ves: [-20, 20, 660, 409.2], tur: [500, 190, 480, 297.6], graph: pc(-26), temp: pc(560), net: pc(1146), brick: pc(1732) };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.agrPhysics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, M = function (v) { return "<b>" + nf(v, 0) + " MW</b>"; }, W = ["ves", "mach", "boil", "core", "rods", "gas", "circ", "hall", "sea", "steam", "feed", "turb", "gen", "cond", "grid"], pct = function (v) { return nf(100 * v, 0) + tr(" %", "%"); };
    var ex = small("Példagép a skóciai Torness 2 közölt adataival (" + nf(D.P, 0) + " MW hő, bruttó " + D.G + ", nettó " + D.E + " MW).", "Example machine with the published data of Torness 2 in Scotland (" + nf(D.P, 0) + " MW of heat, " + D.G + " MW gross, " + D.E + " MW net)."), idle = tr("A blokk most <b>áll</b>: ekkora teljesítményen nem jár tartósan.", "The unit now <b>stands still</b>: it does not run steadily at this power.") + small("Legalább " + nf(100 * D.LO, 0) + " % kell; példaérték.", "At least " + nf(100 * D.LO, 0) + "% is needed; an example value."), c = function (x) { return p.off ? idle : x; };
    return [
      { id: "all", cam: "all", on: W, inset: "pw", set: 100,
        kick: tr("Az egész", "The whole"), title: tr("Atomerőmű, amelyet gáz hűt", "A nuclear plant cooled by gas"),
        text: tr("<p>A legtöbb atomreaktort víz hűti. Ezt a típust <b>szén-dioxid</b>, amely zárt körben jár, és nem kerül a levegőbe.</p><p>Csak az Egyesült Királyságban épült ilyen. Az angol rövidítése <b>AGR</b>, fejlett gázhűtésű reaktor.</p>", "<p>Most nuclear reactors are cooled by water. This type is cooled by <b>carbon dioxide</b>, which goes round in a closed circuit and does not reach the air.</p><p>It was only built in the United Kingdom. It is called an <b>AGR</b>, advanced gas-cooled reactor.</p>"),
        calc: c(tr(M(p.th) + " hőből " + M(p.net) + " jut a hálózatra.", M(p.net) + " out of " + M(p.th) + " of heat reaches the grid.") + ex) },
      { id: "gas", cam: "core", on: ["core", "gas", "rods", "boil", "circ"], set: 100,
        kick: tr("A gáz útja", "The path of the gas"), title: tr("Izzó forróra melegszik a gáz", "The gas gets glowing hot"),
        text: tr("<p>A gáz alulról fölfelé fut a csatornákban, az uránrudak mellett. <b>" + D.hot + " °C-ra</b> melegszik, kétszer olyan forróra, mint a víz a nyomottvizes reaktorban.</p><p>Ezután a kazánokon át lefelé megy, átadja a hőjét, és kezdi elölről.</p>", "<p>The gas runs upwards in the channels, next to the uranium rods. It heats up to <b>" + D.hot + " °C</b>, twice as hot as the water in a pressurised-water reactor.</p><p>Then it goes down through the boilers, gives up its heat and starts again.</p>"),
        calc: c(tr("Másodpercenként kb. <b>" + nf(p.gas / 1000, 1) + " tonna</b> gáz fordul meg.", "About <b>" + nf(p.gas / 1000, 1) + " tonnes</b> of gas go round every second.") + small("Számolva a hőteljesítményből és a gáz " + D.cold + " és " + D.hot + " °C közti melegedéséből.", "Calculated from the heat and the warming of the gas from " + D.cold + " to " + D.hot + " °C.")) },
      { id: "graph", cam: "graph", on: ["graph"], set: 100,
        kick: tr("Grafit", "Graphite"), title: tr("A grafit lassítja a neutronokat", "Graphite slows the neutrons"),
        text: tr("<p>A hasadáskor kirepülő neutron túl gyors ahhoz, hogy könnyen újabb urán hasadjon tőle. <b>Le kell lassítani.</b></p><p>A vízhűtésű reaktorban ezt a víz végzi. A gáz túl ritka hozzá, ezért itt <b>grafittéglák</b> közt pattog, amíg lelassul.</p>", "<p>The neutron that flies out in fission is too fast to split more uranium easily. <b>It has to be slowed down.</b></p><p>In a water-cooled reactor the water does this. Gas is too thin for it, so here the neutron bounces around in <b>graphite bricks</b> until it slows down.</p>"),
        calc: tr("Két külön anyag végez két feladatot: a <b>gáz hűt</b>, a <b>grafit lassít</b>.", "Two materials do two jobs: the <b>gas cools</b>, the <b>graphite slows</b>.") + small("Elvi rajz: a valóságban a neutron ennél többször ütközik.", "Schematic: in reality the neutron collides more often than this.") },
      { id: "ves", cam: "ves", on: ["ves", "mach", "boil", "core", "rods", "gas", "circ", "steam", "feed"], set: 100,
        kick: tr("Betontartály", "Concrete vessel"), title: tr("Minden egyetlen betontömbben", "Everything inside one block of concrete"),
        text: tr("<p>A zóna, a kazánok és a gázkeringtetők <b>egy vastag falú betontartályban</b> vannak. A falat megfeszített acélkábelek szorítják össze.</p><p>Így nincs olyan nagy cső, amely kívül eltörhetne. A sok tonna grafit pedig csak <b>lassan melegszik</b>, ezért hiba esetén több idő marad.</p>", "<p>The core, the boilers and the gas circulators are inside <b>one thick-walled concrete vessel</b>. Steel cables under tension squeeze the wall together.</p><p>So there is no large pipe outside that could break. And the many tonnes of graphite only <b>warm up slowly</b>, which leaves more time if something fails.</p>"),
        calc: tr("Bent a gáz nyomása kb. <b>" + D.pg + " bar</b>, a kazáncsövekben a vízé kb. <b>" + D.ps + " bar</b>.", "The gas inside is at about <b>" + D.pg + " bar</b>, the water in the boiler tubes at about <b>" + D.ps + " bar</b>.") + small("Az üzemeltető, az EDF Energy közölt adatai a típusra.", "Published by the operator, EDF Energy, for this type.") },
      { id: "tur", cam: "tur", on: ["hall", "sea", "steam", "feed", "turb", "gen", "cond", "grid"], inset: "pw", set: 100,
        kick: tr("Turbina", "Turbine"), title: tr("Olyan gőz, mint a szénerőműben", "Steam like in a coal plant"),
        text: tr("<p>A forró gáz <b>" + D.ts + " °C-os</b> gőzt fejleszt. Ilyen száraz, forró gőzzel dolgoznak a széntüzelésű erőművek is, ezért hasonló turbina kell hozzá.</p><p>A vízhűtésű reaktorok gőze ennél jóval hidegebb és nedvesebb.</p>", "<p>The hot gas makes steam at <b>" + D.ts + " °C</b>. Coal plants work with such dry, hot steam too, so a similar turbine is needed.</p><p>The steam of water-cooled reactors is much colder and wetter.</p>"),
        calc: c(tr("A generátor " + M(p.gross) + "-ot ad, a tenger " + M(p.waste) + " hőt visz el.", "The generator gives " + M(p.gross) + ", and the sea carries away " + M(p.waste) + " of heat.") + small("Számolva a közölt hő- és bruttó teljesítményből, egyéb veszteség nélkül.", "Calculated from the published heat and gross power, without other losses.")) },
      { id: "temp", cam: "temp", on: ["temp"], set: 100,
        kick: tr("Hőmérséklet", "Temperature"), title: tr("Forróbb gőz, jobb hatásfok", "Hotter steam, better efficiency"),
        text: tr("<p>Minél forróbb a gőz, annál nagyobb részéből lehet villamos energiát csinálni. Ezért választották a britek a <b>gázt</b>.</p><p>A vizet hatalmas nyomással sem lehet ennyire fölmelegíteni úgy, hogy <b>folyadék</b> maradjon.</p>", "<p>The hotter the steam, the larger the share of heat that can be turned into electricity. This is why the British chose <b>gas</b>.</p><p>Water cannot be heated this much and stay <b>liquid</b>, even under enormous pressure.</p>"),
        calc: tr("A generátornál mérve a hő <b>" + pct(D.G / D.P) + "-a</b> lesz villamos energia.", "Measured at the generator, <b>" + pct(D.G / D.P) + "</b> of the heat becomes electricity.") + small("Bruttó érték: " + D.G + " / " + nf(D.P, 0) + ". Az oszlopok közölt hőmérsékletek.", "Gross value: " + D.G + " / " + nf(D.P, 0) + ". The bars are published temperatures.") },
      { id: "net", cam: "net", on: ["net"], set: 100,
        kick: tr("A mérleg", "The balance"), title: tr("A gázt keringetni drága", "Moving the gas is costly"),
        text: tr("<p>A gáz kevés hőt visz magával, ezért rengeteget kell belőle körbehajtani. Ezt nagy <b>keringtetők</b> végzik, és sok villamos energiát esznek.</p><p>Így mire az energia a hálózatra ér, az előny <b>nagy része elfogy</b>.</p>", "<p>Gas carries little heat, so a huge amount of it has to be driven round. Large <b>circulators</b> do this, and they use a lot of electricity.</p><p>So by the time the energy reaches the grid, <b>most of the advantage is gone</b>.</p>"),
        calc: c(tr("Az erőmű most " + M(p.own) + "-ot használ el magára; a hálózatra a hő <b>" + pct(D.E / D.P) + "-a</b> jut.", "The plant now uses " + M(p.own) + " itself; <b>" + pct(D.E / D.P) + "</b> of the heat reaches the grid.") + small("A közölt bruttó és nettó teljesítmény különbsége. Az eredeti terv nettó " + D.E0 + " MW volt.", "The difference between the published gross and net power. The original design was " + D.E0 + " MW net.")) },
      { id: "age", cam: "brick", on: ["brick"], set: 100,
        kick: tr("Öregedés", "Ageing"), title: tr("A grafit dönti el, meddig jár", "The graphite decides how long it runs"),
        text: tr("<p>A grafitot nem lehet kicserélni. A sugárzástól és a gáztól évtizedek alatt <b>fogy és reped</b>.</p><p>Ezért a reaktorokat időnként leállítják, és kamerával végignézik a csatornákat. A megengedett repedésszámot a brit hatóság ellenőrzi.</p>", "<p>The graphite cannot be replaced. Over the decades, radiation and the gas make it <b>lose mass and crack</b>.</p><p>So the reactors are stopped from time to time and the channels are inspected with cameras. The British regulator checks how much cracking is allowed.</p>"),
        calc: tr("Mind a négy még működő erőmű a tervek szerint <b>2030 márciusáig</b> termel.", "All four plants still running are planned to generate until <b>March 2030</b>.") + small("Az EDF bejelentése (2024 és 2026); a repedésekről az ONR, a brit nukleáris hatóság ír.", "Announced by EDF (2024 and 2026); ONR, the British nuclear regulator, reports on the cracking.") },
      { id: "why", cam: "all", on: W, inset: "pw", set: 100,
        kick: tr("Mi lett belőle?", "What became of it?"), title: tr("Okos ötlet, folytatás nélkül", "A clever idea without a sequel"),
        text: tr("<p>Mindegyik erőmű kicsit más lett, ezért drágán és lassan épültek. Az utánuk következő brit blokk, a <b>Sizewell B</b>, már nyomottvizes.</p><p>A meglévők viszont évtizedek óta adnak <b>szén-dioxid nélkül</b> termelt energiát, nagy forgó tömeggel.</p>", "<p>Each plant turned out a little different, so they were built slowly and at high cost. The British unit that came after them, <b>Sizewell B</b>, is a pressurised-water one.</p><p>But the existing ones have supplied energy <b>without carbon dioxide</b> for decades, with a large rotating mass.</p>"),
        calc: c(tr("Egy ilyen blokk most " + M(p.net) + "-ot ad a hálózatnak, éjjel-nappal.", "One such unit now gives " + M(p.net) + " to the grid, day and night.") + ex) }
    ];
  }
  function pwInset(st) {
    var p = T.agrPhysics(st.v), F = ' font-size="10.5" font-family="inherit"', row = function (y, t, v, c) { return '<text x="0" y="' + (y + 11) + '" fill="#a3b6b1"' + F + ">" + t + ": " + nf(v, 0) + ' MW</text><rect x="3" y="' + (y + 15) + '" width="200" height="10" rx="3" fill="#26323a"/><rect x="3" y="' + (y + 15) + '" width="' + (200 * v / D.P).toFixed(1) + '" height="10" rx="3" fill="' + c + '"/>'; };
    return "<h4>" + tr("Teljesítmény", "Power") + '</h4><svg viewBox="0 0 210 60">' + row(0, tr("hő", "heat"), p.th, "#ff9f6b") + row(30, tr("a hálózatra", "to the grid"), p.net, "#7fd6a5") + "</svg>";
  }

  function apply(st, c) {
    var p = T.agrPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); };
    each("rot", function (e) { e.classList.toggle("still", p.off); }); each("fan", function (e) { e.classList.toggle("still", p.off); }); each("fl", function (e) { e.style.display = p.off ? "none" : ""; }); each("el", function (e) { e.style.display = p.off ? "none" : ""; });
    each("rod", function (e) { var x = e.getAttribute("d").match(/^M([\d.]+)/)[1]; e.setAttribute("d", "M" + x + " 152 V" + (300 - 86 * p.q).toFixed(1)); });
    [["h", p.th], ["g", p.gross], ["n", p.net]].forEach(function (r) { each("b" + r[0], function (e) { e.setAttribute("width", (460 * r[1] / D.P).toFixed(1)); }); each("t" + r[0], function (e) { e.textContent = nf(r[1], 0) + " MW"; }); });
    el.style.setProperty("--fl", (0.15 + 0.85 * p.q).toFixed(2));
  }

  T.register("agr", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 100, step: 5, def: 100, hu: "Reaktor teljesítménye", en: "Reactor power", fmt: function (v) { return nf(v, 0) + tr(" %", "%"); } },
    insets: [{ id: "pw", pos: "l", w: 226, dyn: true, html: pwInset }],
    aria: function () { return tr("Gázhűtésű atomerőmű animált metszete: betontartály, grafitzóna, kazánok, turbina, lépésenként nagyítva", "Animated section of a gas-cooled nuclear plant: concrete vessel, graphite core, boilers and turbine, zoomed step by step"); },
    src: function () { return tr("Szemléltető metszet egy blokkal; nem egy konkrét erőmű rajza, és nem méretarányos.", "Illustrative section with one unit; not the drawing of a specific plant, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
