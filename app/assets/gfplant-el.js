/* EuroPhase – az erőművek villamos egyvonalas sémái (GFPlantScenes.electric): a generátortól vagy az invertertől a hálózatig és a segédüzemig.
   A gázerőmű, az atomerőmű és a Kelenföldi Erőmű villamos nézete a saját sémájában van (gfplant-scenes.js, gfplant-ke.js), innen csak kiemeljük;
   a többi típusé (szén, gázturbina, víz, nap, szél, tároló, biomassza, biogáz, geotermikus) itt készül.
   Elvi rajzok: egy erőmű konkrét kapcsolását nem közlik. A mozgó szaggatás a villamos energia útját mutatja, termelés közben.
   A jelenetek tiszta függvények, Node-ban ellenőrizhetők (tests/test_gfplant_el.js). */
(function (root) {
  "use strict";
  var P = root.GFPlant || (typeof require !== "undefined" ? require("./gfplant.js") : null);
  var SC = root.GFPlantScenes;
  if (!P || !SC) return;
  var T = P.t, PIPE = P.pipe, PART = P.part, SYM = P.sym, R = P.rect, LN = P.line, WIRE = P.wire, G = P.g;
  var J = "jellemző", C = SC.ccgt.parts;

  // ---- rajzelemek: a feszültségszint adja a vonal színét (hv, gen: borostyán; mv: lila; lv: arany; dc: ciklámen)
  var CLS = { hv: "", gen: "", mv: "pl-mv", lv: "pl-lvw", dc: "pl-dcw" };
  function mu(x, y, s, a) { return T(x, y, s, "mu", a || "middle"); }
  function mu2(x, y, a, b, an) { return mu(x, y, a, an) + (b ? mu(x, y + 12, b, an) : ""); }
  function w(pts, l) { return WIRE(pts, CLS[l], l); }
  function dash(pts, l) { return WIRE(pts, "pl-dash", l); }
  function flow(pts, l, secs) { return PIPE(pts, { mv: "elm", lv: "ell", dc: "dhs" }[l] || "el", { secs: secs || 2.4, w: 3, layer: l }); }
  // a villamos energia útja több feszültségszinten át: szakaszonként a szint színével
  function route(secs, parts) { return parts.map(function (q) { return flow(q[1], q[0], secs); }).join(""); }
  function dot(x, y) { return '<circle class="pl-dot" cx="' + x + '" cy="' + y + '" r="3.2"/>'; }
  function up(x, y, l) { return G(l, '<path class="pl-arr" d="M' + x + " " + y + " l-6 12 h12 z" + '"/>'); }
  function down(x, y, l) { return G(l, '<path class="pl-arr' + (l === "mv" ? " pl-arr-mv" : "") + '" d="M' + x + " " + y + " l-6 -12 h12 z" + '"/>'); }
  function box(x, y, bw, h, a, b, cls) { return R(x, y, bw, h, cls || "pl-eq", 4) + (b ? mu2(x + bw / 2, y + h / 2 - 2, a, b) : mu(x + bw / 2, y + h / 2 + 4, a)); }
  // leágazás egy sínről: megszakító és alatta a fogyasztó (motor)
  function motor(x, y, l, a, b) { return w([[x, y], [x, y + 22]], l) + SYM.breaker(x, y + 29) + w([[x, y + 36], [x, y + 54]], l) + SYM.motor(x, y + 66, 12) + mu2(x, y + 94, a, b); }
  // inverter jele: a két oldal feszültségneme
  function conv(x, y, a, b) { return R(x - 24, y - 20, 48, 40, "pl-eq", 4) + LN([[x - 24, y + 20], [x + 24, y - 20]], "pl-thin") + T(x - 11, y - 4, a, "b") + T(x + 12, y + 15, b, "b"); }
  // akkumulátorcella jele
  function cell(x, y) { return LN([[x - 10, y], [x + 10, y]]) + LN([[x - 5, y + 6], [x + 5, y + 6]], "pl-thick") + LN([[x - 10, y + 14], [x + 10, y + 14]]) + LN([[x - 5, y + 20], [x + 5, y + 20]], "pl-thick"); }
  function panel(x, y) { return R(x - 15, y, 30, 38, "pl-eq2", 2) + LN([[x - 5, y], [x - 5, y + 38]], "pl-thin") + LN([[x + 5, y], [x + 5, y + 38]], "pl-thin") + LN([[x - 15, y + 13], [x + 15, y + 13]], "pl-thin") + LN([[x - 15, y + 26], [x + 15, y + 26]], "pl-thin"); }

  // ---- adatlapok: a közösek a gázerőmű villamos nézetéből jönnek (egy szöveg egy helyen)
  function sheet(name, group, role, params, links) { return { name: name, group: group, role: role, params: params || [], links: links || [] }; }
  function from(id, links) { var o = C[id]; return { name: o.name, group: o.group, role: o.role, params: o.params, links: links }; }
  var NET = "Hálózati csatlakozás", GEN = "Generátorkör", AUX = "Segédüzem", PROT = "Védelem", DCG = "Egyenáramú oldal", CTL = "Szabályozás";
  function genSheet(role, params, links) { return sheet("Szinkron generátor", GEN, role, params, links); }
  var DIESEL = "Dízelgenerátor. Ha a hálózat és az erőmű is kiesik, ez látja el a kisfeszültségű sínt, hogy a gépek biztonságosan leállhassanak.";
  function diesel(links, more) { return sheet("Szükségellátás (dízelgenerátor)", AUX, DIESEL + (more ? " " + more : ""), [["Indulási idő", "tíz másodperc körüli", J]], links); }
  function ups(links) { return sheet("Akkumulátor és szünetmentes ellátás", AUX, "Egyenáramú akkumulátortelep és inverter. A védelmek, az irányítás és a kenőolaj-vészszivattyúk akkor is kapnak villamos energiát, amikor minden más betáplálás megszűnt.", [["Áthidalási idő", "fél óra és néhány óra között", J]], links); }
  function meter(links) { return sheet("Elszámolási mérő", NET, "A csatlakozási ponton méri a betáplált és a vételezett villamos energiát, negyedórás bontásban. Az elszámolás alapja, ezért hitelesített, és saját áram- és feszültségváltóról kap jelet.", [["Mérési időköz", "15 perc", J]], links); }

  var LAY = {
    hv: ["Nagyfeszültség", "var(--pl-el)"], gen: ["Generátorkör", "var(--pl-el)"], mv: ["Középfeszültség", "var(--c7)"],
    lv: ["Kisfeszültség", "var(--c4)"], dc: ["Egyenáramú oldal", "var(--c5)"], prot: ["Védelem", "var(--ink2)"]
  };
  function layers(ids) { return ids.map(function (i) { return { id: i, label: LAY[i][0], color: LAY[i][1] }; }); }

  // ============================================================ TURBÓGENERÁTOROS BLOKK (szén, gázturbina, biomassza)
  function block(o) {
    var s = "", x = 240;
    s += mu(60, 40, o.hv, "start") + PART("hvbus", [56, 44, 880, 18], P.bus(60, 52, 930, "hv"), "hv");
    s += w([[900, 52], [900, 26]], "hv") + up(900, 14, "hv") + mu(888, 26, "távvezeték a hálózatba", "end");
    // blokk
    s += PART("hvbay", [x - 24, 62, 48, 56], w([[x, 52], [x, 68]], "hv") + SYM.disc(x, 77) + w([[x, 86], [x, 98]], "hv") + SYM.breaker(x, 105) + w([[x, 112], [x, 126]], "hv"), "hv");
    s += PART("blocktrafo", [x - 22, 122, 122, 54], SYM.trafo(x, 149, 15) + mu(x + 24, 153, "blokktrafó", "start"), "hv gen") + w([[x, 173], [x, 189]], "gen");
    s += PART("gcb", [x - 22, 184, 146, 32], SYM.breaker(x, 196) + mu2(x + 18, 194, "GCB", "szinkronozás (25)", "start"), "gen") + w([[x, 203], [x, 254]], "gen") + dot(x, 230);
    s += PART("gen", [x - 30, 250, 112, 58], SYM.gen(x, 278, 24, "G") + mu2(x + 32, 292, o.g[0], o.g[1], "start"), "gen");
    s += flow([[x, 254], [x, 52], [900, 52], [900, 26]], "gen");
    // védelem és gerjesztés
    s += dash([[166, 149], [x - 16, 149]], "prot") + PART("prot_trafo", [60, 129, 108, 40], box(64, 133, 102, 32, "87T 50/51", "Buchholz"), "prot");
    s += dash([[166, 216], [196, 216], [x - 22, 266]], "prot") + PART("prot_gen", [60, 196, 108, 40], box(64, 200, 102, 32, "87G 64G 40", "32 46 59 81"), "prot");
    s += dash([[166, 282], [x - 24, 282]], "gen") + PART("exc", [60, 262, 108, 40], box(64, 266, 102, 32, "gerjesztés", "AVR"), "gen");
    // blokk-segédüzemi ág
    s += w([[x, 230], [430, 230], [430, 246]], "gen") + PART("auxtrafo", [414, 240, 116, 48], SYM.trafo(430, 265, 12) + mu2(450, 262, "segédüzemi", "trafó", "start"), "gen mv");
    s += w([[430, 284], [430, 311]], "mv") + SYM.breaker(430, 318) + w([[430, 325], [430, 346]], "mv") + route(3, [["gen", [[x, 230], [430, 230], [430, 265]]], ["mv", [[430, 265], [430, 346]]]]);
    // tartalék betáplálás
    s += w([[760, 52], [760, 68]], "hv") + SYM.disc(760, 77) + w([[760, 86], [760, 98]], "hv") + SYM.breaker(760, 105) + w([[760, 112], [760, 126]], "hv");
    s += PART("reservetrafo", [738, 122, 130, 54], SYM.trafo(760, 149, 15) + mu2(784, 146, "tartalék", "segédüzemi trafó", "start"), "hv mv");
    s += w([[760, 173], [760, 311]], "mv") + SYM.breaker(760, 318, false) + w([[760, 325], [760, 346]], "mv") + mu(774, 322, "tartalék: nyitva", "start");
    // középfeszültségű sín
    s += PART("mvbus", [56, 336, 820, 20], P.bus(60, 346, 870, "mv", "pl-mv"), "mv") + mu2(880, 344, o.mv[0], o.mv[1], "start");
    // indító frekvenciaváltó (gázturbinánál)
    if (o.sfc) s += w([[570, 346], [570, 330]], "mv") + PART("sfc", [548, 180, 132, 152], SYM.breaker(570, 323) + w([[570, 316], [570, 300]], "mv") + SYM.trafo(570, 283, 10) + w([[570, 266], [570, 240]], "mv") + conv(570, 220, "~", "~") + mu2(602, 216, "indító", "frekvenciaváltó", "start"), "mv") + dash([[546, 220], [x + 90, 220], [x + 24, 268]], "gen");
    s += PART("motors", [o.m[0][0] - 48, 352, o.m[o.m.length - 1][0] - o.m[0][0] + 96, 104], o.m.map(function (m) { return motor(m[0], 346, "mv", m[1], m[2]); }).join(""), "mv");
    // kisfeszültség
    s += w([[690, 346], [690, 368]], "mv") + SYM.breaker(690, 375) + w([[690, 382], [690, 392]], "mv") + PART("lvbus", [656, 388, 262, 62], SYM.trafo(690, 407, 10) + w([[690, 424], [690, 440]], "lv") + P.bus(660, 440, 910, "lv", "pl-lv") + mu(714, 411, "0,4 kV-os trafó", "start"), "mv lv") + mu(918, 444, "0,4 kV sín", "start");
    s += w([[720, 440], [720, 456]], "lv") + PART("ups", [664, 452, 112, 40], box(668, 456, 104, 32, "akkumulátor,", "szünetmentes"), "lv");
    s += w([[850, 440], [850, 425]], "lv") + PART("diesel", [830, 380, 124, 48], SYM.breaker(850, 420, false) + SYM.gen(850, 396, 15, "D") + mu(872, 400, "dízelgenerátor", "start"), "lv");
    return s;
  }
  function blockParts(g, sfc, motors) {
    var p = {
      hvbus: from("hvbus", ["hvbay", "blocktrafo", "reservetrafo"]), hvbay: from("hvbay", ["hvbus", "blocktrafo", "prot_trafo"]), blocktrafo: from("blocktrafo", ["hvbay", "gcb", "prot_trafo"]),
      gcb: from("gcb", ["blocktrafo", "gen", "auxtrafo"]), gen: genSheet(g[0], g[1], ["exc", "gcb", "prot_gen"]), exc: from("exc", ["gen"]),
      auxtrafo: from("auxtrafo", ["gcb", "mvbus"]), reservetrafo: from("reservetrafo", ["hvbus", "mvbus"]), mvbus: from("mvbus", ["motors", "auxtrafo", "reservetrafo", "lvbus"]),
      motors: sheet("Segédüzemi motorok", AUX, motors, [["Indítási áram", "a névleges 5–7-szerese közvetlen indításnál", J]], ["mvbus"]),
      lvbus: from("lvbus", ["mvbus", "ups", "diesel"]), ups: ups(["lvbus"]), diesel: diesel(["lvbus"]), prot_gen: from("prot_gen", ["gen"]), prot_trafo: from("prot_trafo", ["blocktrafo"])
    };
    if (sfc) p.sfc = from("sfc", ["gen", "mvbus"]);
    return p;
  }

  // ============================================================ VÍZERŐMŰ: több gép közös gyűjtősínen
  function hydro() {
    var s = "", xs = [130, 270, 410, 550];
    s += mu(60, 40, "nagyfeszültségű gyűjtősín (pl. 120 kV)", "start") + PART("hvbus", [56, 44, 880, 18], P.bus(60, 52, 930, "hv"), "hv");
    s += w([[900, 52], [900, 26]], "hv") + up(900, 14, "hv") + mu(888, 26, "távvezeték a hálózatba", "end");
    s += PART("hvbay", [316, 62, 48, 56], w([[340, 52], [340, 68]], "hv") + SYM.disc(340, 77) + w([[340, 86], [340, 98]], "hv") + SYM.breaker(340, 105) + w([[340, 112], [340, 126]], "hv"), "hv");
    s += PART("blocktrafo", [318, 122, 200, 54], SYM.trafo(340, 149, 15) + mu2(364, 146, "közös transzformátor", "(pl. 6/120 kV)", "start"), "hv gen") + w([[340, 173], [340, 200]], "gen");
    s += dash([[246, 149], [324, 149]], "prot") + PART("prot_trafo", [140, 129, 108, 40], box(144, 133, 102, 32, "87T 50/51", "Buchholz"), "prot");
    s += PART("genbus", [76, 190, 620, 20], P.bus(80, 200, 690, "gen"), "gen") + mu(80, 190, "generátorsín (pl. 6 kV)", "start");
    var g = "", b = "";
    xs.forEach(function (x, i) { b += w([[x, 200], [x, 219]], "gen") + SYM.breaker(x, 226) + w([[x, 233], [x, 262]], "gen"); g += SYM.gen(x, 286, 24, "G") + mu(x, 326, i + 1 + ". gép"); });
    s += PART("gcb", [xs[0] - 22, 212, 464, 30], b, "gen") + PART("gen", [xs[0] - 34, 254, 488, 80], g, "gen");
    xs.forEach(function (x) { s += flow([[x, 262], [x, 200], [340, 200]], "gen"); });
    s += flow([[340, 200], [340, 52], [900, 52], [900, 26]], "hv");
    s += dash([[130, 334], [130, 356]], "gen") + PART("exc", [74, 354, 112, 40], box(78, 358, 104, 32, "gerjesztés,", "gépenként"), "gen");
    s += dash([[270, 334], [270, 356]], "prot") + PART("prot_gen", [214, 354, 112, 40], box(218, 358, 104, 32, "87G 64G 40", "32 46 59 81"), "prot");
    // segédüzem
    s += w([[660, 200], [660, 219]], "gen") + SYM.breaker(660, 226) + w([[660, 233], [660, 262]], "gen") + PART("auxtrafo", [640, 256, 138, 48], SYM.trafo(660, 281, 12) + mu2(680, 278, "segédüzemi trafó", "(pl. 6/0,4 kV)", "start"), "gen lv");
    s += w([[660, 300], [660, 346]], "lv") + route(3, [["gen", [[660, 200], [660, 281]]], ["lv", [[660, 281], [660, 346]]]]);
    s += mu2(832, 88, "helyi 20 kV-os", "hálózat", "start") + down(812, 104, "mv") + w([[812, 80], [812, 170]], "mv") + PART("reservetrafo", [792, 166, 130, 48], SYM.trafo(812, 190, 12) + mu2(832, 187, "tartalék", "betáplálás", "start"), "mv lv") + w([[812, 209], [812, 311]], "lv") + SYM.breaker(812, 318, false) + w([[812, 325], [812, 346]], "lv");
    s += PART("lvbus", [396, 336, 500, 20], P.bus(400, 346, 890, "lv", "pl-lv"), "lv") + mu(896, 350, "0,4 kV sín", "start");
    var ms = [[440, "zsilipek", ""], [540, "szabályozó-", "olajszivattyú"], [640, "gereb-", "tisztító"], [740, "szivárgóvíz-", "szivattyú"]];
    s += PART("motors", [396, 352, 392, 104], ms.map(function (m) { return motor(m[0], 346, "lv", m[1], m[2]); }).join(""), "lv");
    s += w([[850, 346], [850, 372]], "lv") + PART("diesel", [826, 366, 150, 52], SYM.breaker(850, 378, false) + SYM.gen(850, 402, 15, "D") + mu(872, 406, "dízelgenerátor", "start"), "lv");
    return s;
  }

  // ============================================================ INVERTERES ERŐMŰVEK: közös felépítés, parki középfeszültségű gyűjtősínnel
  function park(o) {
    var s = "";
    s += mu(60, 118, o.bus, "start") + PART("mvbus", [56, 122, 880, 18], P.bus(60, 130, 930, "mv", "pl-mv"), "mv");
    // hálózati oldal
    s += w([[760, 130], [760, 113]], "mv") + SYM.breaker(760, 106) + w([[760, 99], [760, 86]], "mv");
    s += PART("gridtrafo", [738, 40, 154, 50], SYM.trafo(760, 65, 13) + mu2(784, 62, "alállomási trafó", o.ratio, "start"), "hv mv") + w([[760, 44], [760, 24]], "hv") + up(760, 12, "hv") + (o.both ? down(760, 38, "hv") : "") + mu(744, 26, o.net, "end");
    s += PART("meter", [650, 44, 72, 42], R(676, 48, 34, 34, "pl-eq", 4) + T(693, 70, "kWh", "b") + dash([[710, 65], [747, 65]], "hv"), "hv") + mu(670, 69, "mérő", "end");
    s += PART("gridprot", [450, 44, 118, 42], box(454, 48, 110, 34, "hálózati védelem", "27 59 81 67"), "prot") + dash([[509, 82], [509, 106], [753, 106]], "prot");
    return s;
  }
  function parkParts(what) {
    return {
      mvbus: sheet("Parki középfeszültségű gyűjtősín", NET, "Ide futnak be " + what + " földkábelei. Leágazásonként megszakító védi, így egy kábelhiba csak a saját ágát kapcsolja le.", [["Feszültség", "jellemzően 20–35 kV", J]], ["gridtrafo", "gridprot"]),
      gridtrafo: sheet("Alállomási transzformátor", NET, "A park középfeszültségét a hálózat feszültségére emeli. A nagyobb parkok 120 kV-ra csatlakoznak, a kisebbek transzformátor nélkül, közvetlenül a középfeszültségű elosztóhálózatra.", [["Áttétel", "pl. 22/120 kV", J]], ["mvbus", "meter"]),
      meter: meter(["gridtrafo"]),
      gridprot: sheet("Hálózati csatlakozás védelme", PROT, "Lekapcsolja a parkot, ha a hálózat feszültsége vagy frekvenciája a megengedett sávon kívülre kerül, vagy ha zárlat van. A rövid feszültségletörést viszont ki kell bírnia: az előírás szerint közben a hálózaton marad.", [["ANSI-számok", "27 (feszültségesés), 59 (feszültségnövekedés), 81 (frekvencia), 67 (irányított túláram)"]], ["mvbus"])
    };
  }

  function solar() {
    var s = park({ bus: "parki középfeszültségű gyűjtősín (pl. 22 kV)", ratio: "(pl. 22/120 kV)", net: "nagyfeszültségű hálózat" }), a = ["", "", "", "", ""];
    [130, 290, 450].forEach(function (x, i) {
      s += w([[x, 130], [x, 149]], "mv") + SYM.breaker(x, 156) + w([[x, 163], [x, 176]], "mv");
      a[0] += SYM.trafo(x, 198, 13) + (i ? "" : mu2(x + 22, 195, "0,8/22 kV-os", "trafó", "start"));
      s += w([[x, 219], [x, 230]], "lv"); a[1] += SYM.breaker(x, 237); s += w([[x, 244], [x, 260]], "lv");
      a[2] += conv(x, 280, "~", "=") + (i ? "" : mu(x + 34, 284, "inverter", "start"));
      s += w([[x, 300], [x, 316]], "dc"); a[3] += box(x - 44, 316, 88, 32, "elosztó,", "biztosítók");
      s += w([[x - 30, 348], [x - 30, 378]], "dc") + w([[x + 30, 348], [x + 30, 378]], "dc"); a[4] += panel(x - 30, 378) + panel(x + 30, 378);
      s += route(2.6, [["dc", [[x - 30, 378], [x - 30, 332], [x, 332], [x, 280]]], ["dc", [[x + 30, 378], [x + 30, 340]]], ["lv", [[x, 280], [x, 198]]], ["mv", [[x, 198], [x, 130], [760, 130]]]]);
    });
    s += route(2.4, [["mv", [[760, 130], [760, 65]]], ["hv", [[760, 65], [760, 24]]]]);
    s += PART("mvtrafo", [110, 172, 356, 50], a[0], "mv lv") + PART("lvsw", [116, 226, 348, 22], a[1], "lv") + PART("inverter", [104, 256, 372, 48], a[2], "lv dc") + PART("combiner", [82, 312, 416, 40], a[3], "dc") + PART("strings", [78, 374, 424, 60], a[4], "dc") + mu(290, 440, "napelemsorok (stringek), 1000–1500 V egyenfeszültség");
    // szabályozó
    s += PART("ppc", [536, 262, 124, 40], box(540, 266, 116, 32, "erőmű-szabályozó", "(PPC)"), "prot") + dash([[536, 282], [476, 282]], "prot") + dash([[598, 266], [598, 200], [693, 200], [693, 82]], "prot");
    // segédüzem
    s += w([[780, 130], [780, 149]], "mv") + SYM.breaker(780, 156) + w([[780, 163], [780, 176]], "mv") + PART("auxtrafo", [760, 172, 134, 50], SYM.trafo(780, 198, 13) + mu2(802, 195, "segédüzemi trafó", "(22/0,4 kV)", "start"), "mv lv") + w([[780, 219], [780, 330]], "lv") + route(3, [["mv", [[780, 130], [780, 198]]], ["lv", [[780, 198], [780, 330]]]]);
    s += PART("lvbus", [596, 320, 340, 20], P.bus(600, 330, 930, "lv", "pl-lv"), "lv") + mu(930, 318, "0,4 kV sín", "end");
    s += PART("motors", [596, 336, 192, 104], motor(640, 330, "lv", "napkövető", "motorok") + motor(740, 330, "lv", "inverterek", "hűtése"), "lv");
    s += w([[860, 330], [860, 366]], "lv") + PART("ups", [800, 362, 120, 44], box(804, 366, 112, 36, "irányítás, akkus", "tartalék"), "lv");
    return s;
  }

  function wind() {
    var s = park({ bus: "parki középfeszültségű gyűjtősín (pl. 22 kV)", ratio: "(pl. 22/120 kV)", net: "nagyfeszültségű hálózat" }), x = 170, z = 470;
    // 1. gép: kétoldalról táplált aszinkron generátor
    s += R(50, 176, 264, 286, "pl-ghost", 10) + mu2(x + 14, 190, "1. gép: kétoldalról", "táplált (DFIG)", "start") + R(356, 176, 244, 286, "pl-ghost", 10) + mu2(z + 14, 190, "2. gép: teljes", "átalakítós", "start");
    s += w([[x, 130], [x, 149]], "mv") + w([[x, 163], [x, 208]], "mv") + w([[z, 130], [z, 149]], "mv") + w([[z, 163], [z, 208]], "mv");
    s += PART("wtsw", [x - 14, 144, z - x + 132, 24], SYM.breaker(x, 156) + SYM.breaker(z, 156) + mu(z + 14, 160, "gépenkénti kapcsoló", "start"), "mv");
    s += PART("mvtrafo", [x - 20, 204, z - x + 140, 50], SYM.trafo(x, 229, 13) + SYM.trafo(z, 229, 13) + mu2(x + 22, 226, "0,69/22 kV-os", "trafó", "start"), "mv lv");
    s += w([[x, 250], [x, 291]], "lv") + dot(x, 268) + SYM.breaker(x, 298) + w([[x, 305], [x, 366]], "lv") + PART("dfig", [x - 30, 362, 62, 56], SYM.gen(x, 390, 24, "G"), "gen lv") + mu2(x - 36, 384, "állórész", "a hálózaton", "end");
    s += w([[x, 268], [x + 90, 268], [x + 90, 296]], "lv") + w([[x + 90, 376], [x + 90, 390], [x + 24, 390]], "lv") + PART("rotorconv", [x + 62, 292, 78, 88], conv(x + 90, 316, "~", "=") + conv(x + 90, 356, "=", "~"), "lv dc") + mu2(x + 90, 406, "forgórészkör,", "kb. 30 %");
    s += route(2.4, [["lv", [[x, 366], [x, 229]]], ["mv", [[x, 229], [x, 130]]]]) + flow([[x + 24, 390], [x + 90, 390], [x + 90, 268], [x, 268]], "lv", 3);
    // 2. gép
    s += w([[z, 250], [z, 263]], "lv") + SYM.breaker(z, 270) + w([[z, 277], [z, 292]], "lv") + PART("fullconv", [z - 28, 288, 124, 92], conv(z, 312, "~", "=") + conv(z, 356, "=", "~") + mu2(z + 32, 332, "a teljes", "teljesítmény", "start"), "lv dc") + w([[z, 332], [z, 336]], "dc") + w([[z, 376], [z, 390]], "lv") + PART("pmsg", [z - 28, 386, 126, 52], SYM.gen(z, 410, 22, "G") + mu2(z + 30, 408, "állandó", "mágneses", "start"), "gen");
    s += route(2.4, [["lv", [[z, 390], [z, 356]]], ["dc", [[z, 356], [z, 312]]], ["lv", [[z, 312], [z, 229]]], ["mv", [[z, 229], [z, 130]]], ["mv", [[x, 130], [760, 130]]], ["mv", [[760, 130], [760, 65]]], ["hv", [[760, 65], [760, 24]]]]);
    s += PART("rotor", [x - 22, 418, 44, 40], w([[x, 414], [x, 424]], "gen") + SYM.rotor(x, 440, 15, 4), "gen") + SYM.rotor(z, 446, 12, 5) + mu(x + 24, 446, "hajtómű, rotor", "start");
    // segédüzem
    s += w([[780, 130], [780, 149]], "mv") + SYM.breaker(780, 156) + w([[780, 163], [780, 176]], "mv") + PART("auxtrafo", [760, 172, 134, 50], SYM.trafo(780, 198, 13) + mu2(802, 195, "segédüzemi trafó", "(22/0,4 kV)", "start"), "mv lv") + w([[780, 219], [780, 330]], "lv") + route(3, [["mv", [[780, 130], [780, 198]]], ["lv", [[780, 198], [780, 330]]]]);
    s += PART("lvbus", [636, 320, 300, 20], P.bus(640, 330, 930, "lv", "pl-lv"), "lv") + mu(930, 318, "0,4 kV sín", "end");
    s += PART("motors", [636, 336, 176, 104], motor(680, 330, "lv", "azimut- és", "lapátállítás") + motor(770, 330, "lv", "hűtés,", "kenés"), "lv");
    s += w([[870, 330], [870, 366]], "lv") + PART("ups", [816, 362, 120, 44], box(820, 366, 112, 36, "irányítás, akkus", "tartalék"), "lv");
    return s;
  }

  function storage() {
    var s = park({ bus: "középfeszültségű gyűjtősín (pl. 22 kV)", ratio: "(pl. 22/120 kV)", net: "hálózat: töltés és kisütés", both: true }), a = ["", "", "", "", ""];
    [150, 350].forEach(function (x, i) {
      s += w([[x, 130], [x, 149]], "mv") + SYM.breaker(x, 156) + w([[x, 163], [x, 176]], "mv");
      a[0] += SYM.trafo(x, 198, 13) + (i ? "" : mu2(x + 22, 195, "0,69/22 kV-os", "trafó", "start"));
      s += w([[x, 219], [x, 230]], "lv"); a[1] += SYM.breaker(x, 237); s += w([[x, 244], [x, 260]], "lv");
      a[2] += conv(x, 280, "~", "=") + (i ? "" : mu2(x + 34, 277, "kétirányú", "inverter (PCS)", "start"));
      s += w([[x, 300], [x, 321]], "dc"); a[3] += SYM.breaker(x, 328) + w([[x, 335], [x, 352]], "dc") + P.bus(x - 80, 352, x + 80, "dc", "pl-dcw");
      [-60, 0, 60].forEach(function (d) { s += w([[x + d, 352], [x + d, 378]], "dc"); a[4] += R(x + d - 20, 372, 40, 52, "pl-eq2", 4) + cell(x + d, 387); });
      s += route(2.6, [["dc", [[x, 372], [x, 280]]], ["lv", [[x, 280], [x, 198]]], ["mv", [[x, 198], [x, 130], [760, 130]]]]);
    });
    s += route(2.4, [["mv", [[760, 130], [760, 65]]], ["hv", [[760, 65], [760, 24]]]]);
    s += PART("mvtrafo", [130, 172, 236, 50], a[0], "mv lv") + PART("acsw", [136, 226, 228, 22], a[1], "lv") + PART("pcs", [124, 256, 252, 48], a[2], "lv dc") + PART("dcbus", [66, 316, 368, 44], a[3], "dc") + PART("racks", [66, 368, 368, 60], a[4], "dc") + mu(250, 444, "akkumulátorállványok, 800–1500 V egyenfeszültség");
    s += PART("ems", [476, 262, 144, 40], box(480, 266, 136, 32, "energiagazdálkodás", "(EMS) és BMS"), "prot") + dash([[476, 282], [376, 282]], "prot") + dash([[520, 298], [520, 398], [434, 398]], "prot") + dash([[548, 266], [548, 200], [693, 200], [693, 82]], "prot");
    s += w([[780, 130], [780, 149]], "mv") + SYM.breaker(780, 156) + w([[780, 163], [780, 176]], "mv") + PART("auxtrafo", [760, 172, 134, 50], SYM.trafo(780, 198, 13) + mu2(802, 195, "segédüzemi trafó", "(22/0,4 kV)", "start"), "mv lv") + w([[780, 219], [780, 330]], "lv") + route(3, [["mv", [[780, 130], [780, 198]]], ["lv", [[780, 198], [780, 330]]]]);
    s += PART("lvbus", [596, 320, 340, 20], P.bus(600, 330, 930, "lv", "pl-lv"), "lv") + mu(930, 318, "0,4 kV sín", "end");
    s += PART("motors", [596, 336, 192, 104], motor(640, 330, "lv", "hűtés és", "fűtés") + motor(740, 330, "lv", "szellőztetés", ""), "lv");
    s += w([[860, 330], [860, 366]], "lv") + PART("ups", [800, 362, 120, 44], box(804, 366, 112, 36, "tűzjelzés, akkus", "tartalék"), "lv");
    return s;
  }

  // ============================================================ KIS EGYSÉGEK KÖZÉPFESZÜLTSÉGEN: biogáz és geotermikus
  function biogas() {
    var s = "", xs = [170, 330], g = "", b = "", e = "";
    s += mu(60, 40, "középfeszültségű elosztóhálózat (pl. 22 kV)", "start") + PART("grid", [56, 44, 880, 18], P.bus(60, 52, 930, "mv", "pl-mv"), "mv");
    s += PART("mvsw", [226, 58, 48, 60], w([[250, 52], [250, 68]], "mv") + SYM.disc(250, 77) + w([[250, 86], [250, 98]], "mv") + SYM.breaker(250, 105) + w([[250, 112], [250, 126]], "mv"), "mv");
    s += PART("trafo", [228, 122, 140, 54], SYM.trafo(250, 149, 15) + mu2(274, 146, "transzformátor", "(0,4/22 kV)", "start"), "mv lv") + w([[250, 173], [250, 189]], "lv") + SYM.breaker(250, 196) + w([[250, 203], [250, 230]], "lv");
    s += dash([[166, 105], [243, 105]], "prot") + PART("gridprot", [38, 85, 130, 40], box(42, 89, 124, 32, "leválasztó védelem", "27 59 81 78"), "prot");
    s += dash([[520, 105], [257, 105]], "mv") + PART("meter", [484, 88, 72, 42], R(520, 90, 34, 34, "pl-eq", 4) + T(537, 112, "kWh", "b"), "mv") + mu(562, 111, "mérő", "start");
    s += PART("mainbus", [96, 220, 840, 20], P.bus(100, 230, 930, "lv", "pl-lv"), "lv") + mu(930, 218, "0,4 kV-os főelosztó", "end");
    xs.forEach(function (x, i) { b += w([[x, 230], [x, 251]], "lv") + SYM.breaker(x, 258) + w([[x, 265], [x, 294]], "lv"); g += SYM.gen(x, 318, 24, "G"); e += w([[x, 342], [x, 366]], "gen") + box(x - 46, 366, 92, 32, i + 1 + ". gázmotor"); });
    s += PART("gcb", [xs[0] - 14, 240, 190, 30], b, "lv") + mu2(xs[0] - 22, 256, "szinkronozó", "megszakító (25)", "end") + PART("gen", [xs[0] - 30, 290, 222, 56], g, "gen lv") + PART("engine", [xs[0] - 50, 362, 260, 40], e, "gen");
    xs.forEach(function (x) { s += flow([[x, 294], [x, 230], [250, 230]], "lv"); });
    s += route(2.4, [["lv", [[250, 230], [250, 149]]], ["mv", [[250, 149], [250, 52], [900, 52]]]]);
    s += dash([[78, 318], [xs[0] - 24, 318]], "gen") + PART("exc", [6, 298, 88, 40], box(8, 302, 84, 32, "gerjesztés", "AVR"), "gen");
    s += PART("motors", [456, 236, 372, 104], [[500, "keverők", ""], [600, "adagoló", ""], [700, "szivattyúk", ""], [780, "gázfúvó", ""]].map(function (m) { return motor(m[0], 230, "lv", m[1], m[2]); }).join(""), "lv");
    s += w([[880, 230], [880, 268]], "lv") + PART("ups", [836, 264, 98, 44], box(840, 268, 90, 36, "irányítás,", "akkumulátor"), "lv") + flow([[250, 230], [880, 230], [880, 268]], "lv", 3.4);
    s += mu2(500, 376, "A saját fogyasztás közvetlenül a főelosztóról megy,", "a hálózatba csak a többlet jut.", "start");
    return s;
  }
  function geo() {
    var s = "", x = 240;
    s += mu(60, 40, "középfeszültségű elosztóhálózat (pl. 22 kV)", "start") + PART("grid", [56, 44, 880, 18], P.bus(60, 52, 930, "mv", "pl-mv"), "mv");
    s += PART("mvsw", [x - 24, 58, 48, 60], w([[x, 52], [x, 68]], "mv") + SYM.disc(x, 77) + w([[x, 86], [x, 98]], "mv") + SYM.breaker(x, 105) + w([[x, 112], [x, 126]], "mv"), "mv");
    s += PART("trafo", [x - 22, 122, 146, 54], SYM.trafo(x, 149, 15) + mu(x + 24, 153, "gépi transzformátor", "start"), "mv gen") + w([[x, 173], [x, 199]], "gen");
    s += PART("gcb", [x - 22, 194, 146, 32], SYM.breaker(x, 206) + mu2(x + 18, 204, "megszakító,", "szinkronozás (25)", "start"), "gen") + w([[x, 213], [x, 254]], "gen");
    s += PART("gen", [x - 30, 250, 130, 58], SYM.gen(x, 278, 24, "G") + mu2(x + 32, 276, "ORC-turbina", "generátora", "start"), "gen") + route(2.4, [["gen", [[x, 254], [x, 149]]], ["mv", [[x, 149], [x, 52], [900, 52]]]]);
    s += dash([[166, 105], [x - 7, 105]], "prot") + PART("gridprot", [38, 85, 130, 40], box(42, 89, 124, 32, "leválasztó védelem", "27 59 81 78"), "prot");
    s += dash([[166, 216], [196, 216], [x - 22, 266]], "prot") + PART("prot_gen", [60, 196, 108, 40], box(64, 200, 102, 32, "87G 64G 40", "32 46 59 81"), "prot");
    s += dash([[166, 282], [x - 24, 282]], "gen") + PART("exc", [60, 262, 108, 40], box(64, 266, 102, 32, "gerjesztés", "AVR"), "gen");
    s += dash([[470, 105], [x + 7, 105]], "mv") + PART("meter", [434, 88, 72, 42], R(470, 90, 34, 34, "pl-eq", 4) + T(487, 112, "kWh", "b"), "mv") + mu(512, 111, "mérő", "start");
    // segédüzem
    s += w([[700, 52], [700, 98]], "mv") + SYM.breaker(700, 105) + w([[700, 112], [700, 126]], "mv") + PART("auxtrafo", [680, 122, 140, 54], SYM.trafo(700, 149, 13) + mu2(722, 146, "segédüzemi trafó", "(22/0,4 kV)", "start"), "mv lv") + w([[700, 170], [700, 230]], "lv") + route(3, [["mv", [[700, 52], [700, 149]]], ["lv", [[700, 149], [700, 230]]]]);
    s += PART("lvbus", [426, 220, 510, 20], P.bus(430, 230, 930, "lv", "pl-lv"), "lv") + mu(930, 218, "0,4 kV sín", "end");
    var m = "", f = "";
    [[480, "kútszivattyú", ""], [590, "munkaközeg-", "szivattyú"], [700, "kondenzátor-", "ventilátorok"]].forEach(function (q) { s += w([[q[0], 230], [q[0], 251]], "lv") + SYM.breaker(q[0], 258) + w([[q[0], 265], [q[0], 280]], "lv"); f += conv(q[0], 300, "~", "~"); m += w([[q[0], 320], [q[0], 340]], "lv") + SYM.motor(q[0], 353, 13) + mu2(q[0], 384, q[1], q[2]); });
    s += PART("vfd", [450, 276, 280, 48], f, "lv") + mu2(734, 298, "frekvencia-", "váltók", "start") + PART("motors", [440, 332, 312, 72], m, "lv");
    s += w([[870, 230], [870, 268]], "lv") + PART("ups", [816, 264, 118, 44], box(820, 268, 110, 36, "irányítás,", "akkumulátor"), "lv");
    return s;
  }

  // ============================================================ A SÉMÁK
  var NOTE = "Elvi séma: nem egy konkrét erőmű pontos kapcsolási rajza. A feszültségszintek és a jellemző értékek nagyságrendek; a megszakítók állása a szokásos üzemi állapotot mutatja.";
  function spec(id, title, alt, intro, h, ids, parts, scene, note) {
    return { id: id, title: title, viewBox: "0 0 1000 " + h, alt: alt, intro: intro, note: note || NOTE, layers: layers(ids), parts: parts, tour: Object.keys(parts), scene: scene };
  }
  var TITLE = "Villamos egyvonalas séma";
  var HV = "nagyfeszültségű gyűjtősín (pl. 120 kV)";
  var ALL = ["hv", "gen", "mv", "lv", "prot"];
  var EL = {};
  EL.coal = spec("coal-el", TITLE, "Széntüzelésű blokk villamos egyvonalas sémája: generátor, blokktranszformátor, nagyfeszültségű sín, segédüzemi betáplálások, malmok és ventilátorok motorjai",
    "A generátor a blokktranszformátoron át a nagyfeszültségű sínre termel. A szénerőmű sokat fogyaszt magának: a malmok, a ventilátorok és a szivattyúk a középfeszültségű segédüzemi sínről járnak.", 496, ALL,
    blockParts(["A gőzturbina 3000 fordulat/perccel forgatja, így a hálózat 50 Hz-es ütemét tartja. A gerjesztés állítja a feszültséget és a meddőteljesítményt.", [["Kapocsfeszültség", "10–20 kV", J], ["Fordulatszám", "3000 1/min (50 Hz, egy póluspár)"]]], false,
      "A szénerőmű nagy motorjai: a szénmalmok, a légfúvó, a füstgázt elszívó huzatventilátor, a tápszivattyú és a hűtővíz-szivattyú. Együtt a termelés 8–12 %-át is elviszik, jóval többet, mint egy gázerőműben."),
    function () { return block({ hv: HV, g: ["gőzturbina", "generátora"], mv: ["segédüzemi", "sín (pl. 6 kV)"], m: [[110, "szénmalom", ""], [210, "légfúvó", ""], [310, "huzat-", "ventilátor"], [420, "tápszivattyú", ""], [530, "hűtővíz-", "szivattyú"]] }); });
  EL.gt = spec("gt-el", TITLE, "Gázturbinás csúcserőmű villamos egyvonalas sémája: generátor, blokktranszformátor, indító frekvenciaváltó, segédüzem, dízelgenerátor",
    "A gázturbina magától nem indul el: az indító frekvenciaváltó a generátort motorként pörgeti fel. A gyújtás után a gép átveszi a hajtást, szinkronoz, és percek alatt teljes teljesítményt ad.", 496, ALL,
    blockParts(["A gázturbinával közös tengelyen forog. Indításkor motorként jár: az indító frekvenciaváltó változó frekvenciával táplálja.", [["Kapocsfeszültség", "10–20 kV", J], ["Fordulatszám", "3000 1/min (50 Hz, egy póluspár)"]]], true,
      "Kevés és kis fogyasztó: kenőolaj-szivattyú, tüzelőanyag-szivattyú vagy gázkompresszor, hűtőventilátorok. A saját fogyasztás a termelés 1–2 %-a."),
    function () { return block({ hv: HV, g: ["gázturbina", "generátora"], mv: ["segédüzemi", "sín (pl. 6 kV)"], sfc: true, m: [[130, "kenőolaj-", "szivattyú"], [280, "gáz-", "kompresszor"], [430, "hűtő-", "ventilátorok"]] }); });
  EL.biosteam = spec("bio-el", TITLE, "Biomassza-erőmű villamos egyvonalas sémája: generátor, blokktranszformátor, hálózati sín, segédüzem",
    "A gőzturbina generátora a blokktranszformátoron át termel a hálózatra. A segédüzem a kazán ventilátorait, a szivattyúkat és a távfűtés keringtetését látja el.", 496, ALL,
    blockParts(["A gőzturbina hajtja. Kisebb gépnél a turbina gyorsabban forog, ilyenkor hajtómű van a turbina és a generátor között.", [["Kapocsfeszültség", "6–11 kV", J], ["Fordulatszám", "1500 vagy 3000 1/min", J]]], false,
      "A kazán légventilátora és füstgázventilátora, a tápszivattyú és a távfűtési keringtető szivattyú. A saját fogyasztás a termelés 8–12 %-a."),
    function () { return block({ hv: HV, g: ["gőzturbina", "generátora"], mv: ["segédüzemi", "sín (pl. 6 kV)"], m: [[120, "lég-", "ventilátor"], [240, "füstgáz-", "ventilátor"], [370, "tápszivattyú", ""], [500, "távfűtési", "szivattyú"]] }); });
  EL.hydro = spec("hydro-el", TITLE, "Vízerőmű villamos egyvonalas sémája: négy generátor közös sínen, közös transzformátor, segédüzem, tartalék betáplálás és dízelgenerátor",
    "A folyami vízerőmű több kis gépe közös generátorsínre dolgozik, és közös transzformátoron át csatlakozik a hálózatra. A zsilipeknek hálózat nélkül is mozogniuk kell, ezért kapnak több irányból betáplálást.", 462, ["hv", "gen", "mv", "lv", "prot"], {
      hvbus: from("hvbus", ["hvbay", "blocktrafo"]), hvbay: from("hvbay", ["hvbus", "blocktrafo", "prot_trafo"]),
      blocktrafo: sheet("Közös transzformátor", NET, "A gépek összegzett teljesítményét emeli a hálózat feszültségére. Egy nagyobb transzformátor olcsóbb, mint gépenként egy kicsi, viszont a hibája az egész erőművet leállítja.", [["Áttétel", "pl. 6/120 kV", J]], ["hvbay", "genbus", "prot_trafo"]),
      genbus: sheet("Generátorsín", GEN, "A gépek erre a közös sínre kapcsolódnak. A vízhozamtól függően egy, két, három vagy mind a négy gép jár.", [["Feszültség", "3–11 kV", J]], ["gcb", "blocktrafo", "auxtrafo"]),
      gcb: sheet("Generátor-megszakítók", GEN, "Gépenként egy. A szinkronozó akkor zárja be, amikor a gép feszültsége, frekvenciája és fázishelyzete egyezik a sínével.", [["Névleges áram", "néhány száz–néhány ezer A", J]], ["gen", "genbus"]),
      gen: sheet("Lassú járású generátorok", GEN, "A vízturbina lassan forog, ezért a generátornak sok pólusa van: így lesz a lassú forgásból 50 Hz. Kis esésű folyami erőműben gyakran a vízáramba süllyesztett, csőturbinás gépházban ül.", [["Fordulatszám", "70–150 1/min", J], ["Összefüggés", "f = p · n / 60 (p: póluspárok száma)"]], ["exc", "gcb", "prot_gen"]),
      exc: from("exc", ["gen"]), prot_gen: from("prot_gen", ["gen"]), prot_trafo: from("prot_trafo", ["blocktrafo"]),
      auxtrafo: sheet("Segédüzemi transzformátor", AUX, "A generátorsínről látja el a kisfeszültségű segédüzemet. A vízerőmű keveset fogyaszt magának, a termelés 1 %-a körül.", [["Áttétel", "pl. 6/0,4 kV", J]], ["genbus", "lvbus"]),
      reservetrafo: sheet("Tartalék betáplálás a helyi hálózatról", AUX, "Független irány: ha az erőmű leválik a nagyfeszültségű hálózatról, a segédüzem innen is ellátható.", [["Feszültség", "jellemzően 20 kV-ról", J]], ["lvbus"]),
      lvbus: from("lvbus", ["auxtrafo", "reservetrafo", "diesel"]),
      motors: sheet("Zsilipek és segédberendezések", AUX, "A turbinaszabályozó olajszivattyúja, a zsilipek hajtása, a gereb tisztítója és a gépház szivárgóvizét emelő szivattyú. A zsilipek a legfontosabbak: árvízkor akkor is nyitni kell őket, ha a gépek állnak.", [["Teljesítmény", "néhányszor tíz kW darabonként", J]], ["lvbus"]),
      diesel: diesel(["lvbus", "motors"], "A vízerőműben a zsilipek mozgatása miatt különösen fontos.")
    }, hydro);
  EL.solar = spec("solar-el", TITLE, "Naperőmű villamos egyvonalas sémája: napelemsorok, egyenáramú elosztók, inverterek, középfeszültségű transzformátorok, parki gyűjtősín, alállomás",
    "A napelemsorok egyenáramát az inverterek alakítják váltakozó áramúvá; az állomások középfeszültségű kábelen, közös sínen át érik el az alállomást. A rajz három állomást mutat, egy nagy parkban több tucat van.", 452, ["hv", "mv", "lv", "dc", "prot"], Object.assign(parkParts("az inverterállomások"), {
      mvtrafo: sheet("Állomási transzformátor", NET, "Az inverterek kisfeszültségét emeli a parki kábelhálózat feszültségére. Az inverter mellett áll, hogy a nagy áramú szakasz rövid maradjon.", [["Áttétel", "pl. 0,8/22 kV", J], ["Teljesítmény", "2–6 MVA állomásonként", J]], ["lvsw", "mvbus"]),
      lvsw: sheet("Inverter-megszakító", "Kisfeszültség", "Az inverter váltakozó áramú oldalát választja le hiba, karbantartás vagy hálózatkiesés esetén.", [["Feszültség", "0,6–0,8 kV", J]], ["inverter", "mvtrafo"]),
      inverter: sheet("Inverter", DCG, "Az egyenáramot váltakozó áramúvá alakítja, és közben a napelemek legjobb munkapontját keresi (MPPT). A feszültséget és a meddőteljesítményt is szabályozza, akár éjszaka, napsütés nélkül is.", [["Hatásfok", "98 % körül", J], ["Teljesítmény", "0,1–5 MW", J]], ["combiner", "lvsw", "ppc"]),
      combiner: sheet("Egyenáramú elosztó", DCG, "Több napelemsort köt párhuzamosan. Soronként biztosító van benne, hogy egy hibás sorba ne folyjon vissza a többi árama, és túlfeszültség-levezető a villámcsapás ellen.", [["Sorok száma", "10–30 elosztónként", J]], ["strings", "inverter"]),
      strings: sheet("Napelemsorok (stringek)", DCG, "Sorba kötött modulok: a feszültségük összeadódik. Így kisebb az áram, vékonyabb kábel is elég. Napsütésben a sor akkor is feszültség alatt van, ha az inverter áll.", [["Modulok száma", "25–30 egy sorban", J], ["Feszültség", "1000–1500 V", J]], ["combiner"]),
      ppc: sheet("Erőmű-szabályozó (PPC)", CTL, "A csatlakozási pont mért értékei alapján osztja szét a parancsokat az inverterek között: korlátozza a teljesítményt, tartja a feszültséget, és frekvenciaeltérésnél beavatkozik.", [["Beavatkozás ideje", "másodperces", J]], ["inverter", "meter"]),
      auxtrafo: sheet("Segédüzemi transzformátor", AUX, "A park saját fogyasztását látja el. Éjszaka ez a hálózatból vételez, ezért a naperőműnek fogyasztása is van.", [["Áttétel", "pl. 22/0,4 kV", J]], ["mvbus", "lvbus"]),
      lvbus: from("lvbus", ["auxtrafo", "motors", "ups"]),
      motors: sheet("Napkövető és hűtő motorok", AUX, "A napkövető sorok hajtása és az inverterek szellőzői. A napkövetők szélviharban vízszintes, védett állásba fordulnak, ezért ehhez mindig kell tápellátás.", [["Teljesítmény", "néhány tized kW soronként", J]], ["lvbus"]), ups: ups(["lvbus"])
    }), solar);
  EL.wind = spec("wind-el", TITLE, "Szélerőműpark villamos egyvonalas sémája: kétoldalról táplált és teljes átalakítós szélturbina, gépenkénti transzformátor, parki gyűjtősín, alállomás",
    "A szélturbina változó fordulatszámmal jár, a hálózat viszont 50 Hz-es. A két szokásos megoldás egymás mellett: az elsőnél csak a forgórész köre megy átalakítón, a másodiknál a teljes teljesítmény.", 470, ["hv", "gen", "mv", "lv", "dc", "prot"], Object.assign(parkParts("a szélturbinák"), {
      wtsw: sheet("Turbina-megszakító", NET, "Gépenként egy, a torony lábában. A gépek földkábelen, füzérbe kötve érik el az alállomást; egy hibás gép külön lekapcsolható.", [["Feszültség", "jellemzően 20–35 kV", J]], ["mvtrafo", "mvbus"]),
      mvtrafo: sheet("Gépi transzformátor", NET, "A generátor kisfeszültségét emeli a parki kábel feszültségére. A gondolában vagy a torony lábánál van.", [["Áttétel", "pl. 0,69/22 kV", J]], ["wtsw", "dfig", "fullconv"]),
      dfig: sheet("Kétoldalról táplált aszinkron generátor", GEN, "Az állórésze közvetlenül a hálózaton van, a forgórészét átalakító táplálja változó frekvenciával. Így a fordulatszám a szélhez igazodhat, és az átalakító kicsi maradhat.", [["Fordulatszám-tartomány", "a szinkron ±30 %-a", J], ["Feszültség", "0,69 kV", J]], ["rotorconv", "mvtrafo", "rotor"]),
      rotorconv: sheet("Forgórészköri átalakító", GEN, "Két inverter közös egyenáramú körrel. A teljesítménynek csak a szlippel arányos részét viszi: alacsony fordulaton a forgórész felé, magas fordulaton a hálózat felé.", [["Méret", "a gép teljesítményének kb. 30 %-a", J]], ["dfig"]),
      fullconv: sheet("Teljes teljesítményű átalakító", GEN, "A generátor minden energiája ezen megy át, ezért a gép és a hálózat villamosan független. Drágább, de jobban tartja a feszültséget, és könnyebben átvészeli a hálózati zavarokat.", [["Méret", "a gép teljes teljesítménye"], ["Hatásfok", "97–98 %", J]], ["pmsg", "mvtrafo"]),
      pmsg: sheet("Állandó mágneses generátor", GEN, "Mágnesek adják a gerjesztést, ezért nincs gerjesztési veszteség és csúszógyűrű. Hajtóműves és hajtómű nélküli (közvetlen hajtású) gépben is használják.", [["Feszültség", "0,69 kV, nagy gépeknél 3 kV fölött", J]], ["fullconv"]),
      rotor: sheet("Rotor és hajtómű", GEN, "A lapátok percenként 8–18-at fordulnak; a hajtómű ezt kb. százszorosára gyorsítja a generátornak.", [["Áttétel", "kb. 1:100", J]], ["dfig"]),
      auxtrafo: sheet("Segédüzemi transzformátor", AUX, "Az alállomás és a gépek saját fogyasztását látja el. Szélcsendben a hálózatból vételez.", [["Áttétel", "pl. 22/0,4 kV", J]], ["mvbus", "lvbus"]),
      lvbus: from("lvbus", ["auxtrafo", "motors", "ups"]),
      motors: sheet("Állító- és hűtőmotorok", AUX, "Az azimuthajtás a gépházat a szélbe fordítja, a lapátállítás a lapátok szögét változtatja. A lapátállításnak saját akkumulátora vagy hidraulikus tárolója van, hogy a gép hálózat nélkül is meg tudjon állni.", [["Teljesítmény", "néhány kW motoronként", J]], ["lvbus"]), ups: ups(["lvbus"])
    }), wind);
  EL.storage = spec("storage-el", TITLE, "Akkumulátoros tároló villamos egyvonalas sémája: akkumulátorállványok, egyenáramú sín, kétirányú inverterek, transzformátorok, hálózati csatlakozás, segédüzem",
    "Ugyanaz az út két irányban: töltéskor a hálózattól az akkumulátorokig, kisütéskor vissza. A rajz mozgása a kisütés irányát mutatja, és áll, ha nincs róla mérés.", 456, ["hv", "mv", "lv", "dc", "prot"], Object.assign(parkParts("az inverterállomások"), {
      mvtrafo: sheet("Állomási transzformátor", NET, "Az inverterek feszültségét a középfeszültségű sínhez illeszti, mindkét irányban ugyanúgy.", [["Áttétel", "pl. 0,69/22 kV", J]], ["acsw", "mvbus"]),
      acsw: sheet("Váltakozó áramú megszakító", "Kisfeszültség", "Leválasztja az invertert a transzformátorról hiba vagy karbantartás idején.", [["Feszültség", "0,4–0,8 kV", J]], ["pcs", "mvtrafo"]),
      pcs: sheet("Kétirányú inverter (PCS)", DCG, "Töltéskor egyenirányít, kisütéskor váltakozó áramot állít elő. A váltás tizedmásodpercek alatt megy, ezért alkalmas a tároló gyors frekvenciatartásra.", [["Hatásfok", "98 % körül, irányonként", J]], ["dcbus", "acsw", "ems"]),
      dcbus: sheet("Egyenáramú sín és megszakító", DCG, "Az állványok ide kapcsolódnak. Az egyenáramú zárlat nehezen szakítható meg, mert nincs természetes nullaátmenete; ezért gyors biztosítók és különleges kapcsolók védik.", [["Feszültség", "800–1500 V", J]], ["racks", "pcs"]),
      racks: sheet("Akkumulátorállványok", DCG, "Sorba kötött cellák modulokban, a modulok állványokban. Minden állványnak saját felügyelete és kapcsolója van, így egy hibás állvány külön kivehető.", [["Cellafeszültség", "3,2 V (LFP)", J], ["Cellák sorban", "250–400", J]], ["dcbus", "ems"]),
      ems: sheet("Energiagazdálkodás és cellafelügyelet", CTL, "Az energiagazdálkodó rendszer (EMS) a menetrend és a rendszerirányító jele szerint tölt vagy süt ki. A cellafelügyelet (BMS) közben minden cella feszültségét és hőmérsékletét figyeli, és szükség esetén leállít.", [["Mérési időköz", "másodperc vagy annál rövidebb", J]], ["pcs", "racks", "meter"]),
      auxtrafo: sheet("Segédüzemi transzformátor", AUX, "A hűtést, a fűtést és a biztonsági rendszereket látja el. Ez a fogyasztás akkor is megvan, amikor a tároló áll.", [["Áttétel", "pl. 22/0,4 kV", J]], ["mvbus", "lvbus"]),
      lvbus: from("lvbus", ["auxtrafo", "motors", "ups"]),
      motors: sheet("Hűtés, fűtés, szellőztetés", AUX, "A cellákat szűk hőmérsékletsávban kell tartani: melegben gyorsabban öregszenek, fagyban nem tölthetők. Ez a tároló legnagyobb saját fogyasztója.", [["Kedvező hőmérséklet", "15–35 °C", J]], ["lvbus"]), ups: ups(["lvbus"])
    }), storage);
  EL.biogas = spec("biogas-el", TITLE, "Biogázüzem villamos egyvonalas sémája: két gázmotoros generátor 0,4 kV-os főelosztón, transzformátor a 22 kV-os hálózatra, saját fogyasztók",
    "A gázmotorok generátorai közvetlenül a 0,4 kV-os főelosztóra dolgoznak. Az üzem innen látja el magát, a többlet egy transzformátoron át a középfeszültségű elosztóhálózatra jut.", 412, ["gen", "mv", "lv", "prot"], {
      grid: sheet("Középfeszültségű elosztóhálózat", NET, "A kis erőmű nem az átviteli, hanem a helyi elosztóhálózatra csatlakozik; a termelését jórészt a közeli fogyasztók használják fel.", [["Feszültség", "jellemzően 10–35 kV", J]], ["mvsw", "meter"]),
      mvsw: sheet("Középfeszültségű kapcsoló", NET, "Szakaszoló és megszakító: innen választható le az üzem a hálózatról.", [["Feszültség", "jellemzően 10–35 kV", J]], ["grid", "trafo", "gridprot"]),
      trafo: sheet("Transzformátor", NET, "A 0,4 kV-ot a hálózat feszültségére emeli. Ha a motorok állnak, ugyanezen át kapja az üzem a villamos energiát.", [["Áttétel", "0,4/22 kV", J]], ["mvsw", "mainbus"]),
      mainbus: sheet("0,4 kV-os főelosztó", "Kisfeszültség", "A generátorok, a saját fogyasztók és a transzformátor közös pontja.", [["Feszültség", "0,4 kV"]], ["gcb", "motors", "trafo", "ups"]),
      gcb: sheet("Szinkronozó megszakítók", GEN, "Motoronként egy. Csak akkor kapcsol be, ha a generátor és a sín feszültsége, frekvenciája és fázisa egyezik.", [["Névleges áram", "ezer A körül", J]], ["gen", "mainbus"]),
      gen: genSheet("A gázmotor forgatja, a motorral közös alapkereten. Kisfeszültségű, ezért nem kell hozzá külön gépi transzformátor.", [["Feszültség", "0,4 kV"], ["Teljesítmény", "0,2–2 MW", J]], ["exc", "gcb", "engine"]),
      exc: from("exc", ["gen"]),
      engine: sheet("Gázmotorok", GEN, "A biogázt égetik el; a hengerek hűtővizének és a kipufogógáznak a hője a fermentort fűti.", [["Fordulatszám", "1500 1/min (50 Hz, két póluspár)"]], ["gen"]),
      gridprot: sheet("Leválasztó védelem", PROT, "Lekapcsolja az üzemet, ha a hálózat kiesik. Így nem maradhat feszültség egy kikapcsoltnak hitt vezetékszakaszon, ahol szerelők dolgozhatnak.", [["ANSI-számok", "27 (feszültségesés), 59 (feszültségnövekedés), 81 (frekvencia), 78 (fázisugrás)"]], ["mvsw"]),
      meter: meter(["grid"]),
      motors: sheet("Saját fogyasztók", AUX, "Keverők, adagoló, szivattyúk és a biogázt továbbító gázfúvó. Szakaszosan járnak.", [["Saját fogyasztás", "a termelés 5–10 %-a", J]], ["mainbus"]), ups: ups(["mainbus"])
    }, biogas);
  EL.geo = spec("geo-el", TITLE, "Geotermikus erőmű villamos egyvonalas sémája: ORC-turbina generátora, gépi transzformátor, középfeszültségű hálózat, frekvenciaváltós szivattyúk és ventilátorok",
    "A generátor a gépi transzformátoron át a középfeszültségű elosztóhálózatra termel. A kútszivattyú, a munkaközeg szivattyúja és a léghűtés sok energiát visz el, ezért frekvenciaváltó igazítja őket a terheléshez.", 412, ["gen", "mv", "lv", "prot"], {
      grid: sheet("Középfeszültségű elosztóhálózat", NET, "A kis erőmű nem az átviteli, hanem a helyi elosztóhálózatra csatlakozik; a termelését jórészt a közeli fogyasztók használják fel.", [["Feszültség", "jellemzően 10–35 kV", J]], ["mvsw", "meter", "auxtrafo"]),
      mvsw: sheet("Középfeszültségű kapcsoló", NET, "Szakaszoló és megszakító: innen választható le az üzem a hálózatról.", [["Feszültség", "jellemzően 10–35 kV", J]], ["grid", "trafo", "gridprot"]),
      trafo: sheet("Gépi transzformátor", NET, "A generátor feszültségét emeli a hálózat feszültségére.", [["Áttétel", "a generátor feszültségétől függ, pl. 6/22 kV", J]], ["mvsw", "gcb"]),
      gcb: sheet("Generátor-megszakító", GEN, "Szinkronozás után kapcsolja a gépet a hálózatra, hiba esetén leválasztja.", [["Névleges áram", "néhány száz–néhány ezer A", J]], ["gen", "trafo"]),
      gen: genSheet("Az ORC-turbina hajtja, amelyben víz helyett alacsony forráspontú munkaközeg gőze dolgozik.", [["Feszültség", "0,4–11 kV", J], ["Teljesítmény", "néhány MW", J]], ["exc", "gcb", "prot_gen"]),
      exc: from("exc", ["gen"]), prot_gen: from("prot_gen", ["gen"]),
      gridprot: sheet("Leválasztó védelem", PROT, "Lekapcsolja az üzemet, ha a hálózat kiesik. Így nem maradhat feszültség egy kikapcsoltnak hitt vezetékszakaszon, ahol szerelők dolgozhatnak.", [["ANSI-számok", "27 (feszültségesés), 59 (feszültségnövekedés), 81 (frekvencia), 78 (fázisugrás)"]], ["mvsw"]),
      meter: meter(["grid"]),
      auxtrafo: sheet("Segédüzemi transzformátor", AUX, "A hálózatról táplálja a kisfeszültségű sínt, így a szivattyúk a generátor előtt is indíthatók.", [["Áttétel", "pl. 22/0,4 kV", J]], ["grid", "lvbus"]),
      lvbus: from("lvbus", ["auxtrafo", "vfd", "ups"]),
      vfd: sheet("Frekvenciaváltók", AUX, "A motorok fordulatszámát a szükséges vízhozamhoz és hűtéshez igazítják. A szivattyú és a ventilátor teljesítménye a fordulatszám köbével csökken, ezért kis terhelésen sokat takarítanak meg.", [["Összefüggés", "P ~ n³"]], ["motors", "lvbus"]),
      motors: sheet("Szivattyúk és ventilátorok", AUX, "A kútszivattyú a termálvizet hozza fel, a közegszivattyú a munkaközeget nyomja a hőcserélőbe, a ventilátorok a léghűtéses kondenzátort hűtik.", [["Saját fogyasztás", "a bruttó termelés 15–35 %-a is lehet", J]], ["vfd"]), ups: ups(["lvbus"])
    }, geo);

  // A saját villamos nézettel rendelkező sémákból csak a villamos nézet marad: egy nézet, a hozzá tartozó elemekkel és csúszkákkal.
  function extract(base) {
    if (!base || !(base.variants || []).some(function (v) { return v.id === "el"; })) return null;
    var o = {}; for (var k in base) o[k] = base[k];
    var used = P.sceneParts(base.scene(defaults(base), "el"));
    o.id = base.id + "-el"; o.title = TITLE; o.variants = null; o.variant = "el"; o.parts = {};
    used.forEach(function (id) { var p = {}; for (var q in base.parts[id]) p[q] = base.parts[id][q]; p.links = (p.links || []).filter(function (l) { return used.indexOf(l) >= 0; }); o.parts[id] = p; });
    o.tour = (base.tour || used).filter(function (id) { return used.indexOf(id) >= 0; });
    o.layers = function () { return base.layers("el"); }; o.scene = function (v) { return base.scene(v, "el"); };
    o.lead = ""; o.intro = ABOUT[base.id][0]; o.alt = ABOUT[base.id][1]; o.viewBox = ABOUT[base.id][2];
    o.controls = (base.controls || []).filter(function (c) { return c.view === "el"; }).map(function (c) { var n = {}; for (var q in c) if (q !== "view") n[q] = c[q]; return n; });
    o.calc = o.controls.length ? function (v) { return base.calc(v, "el"); } : null;
    return o;
  }
  function defaults(s) { var v = {}; (s.controls || []).forEach(function (c) { v[c.id] = c.value; }); return v; }
  var ABOUT = {
    ccgt: ["A gázturbina és a gőzturbina generátora külön blokktranszformátoron át termel a közös nagyfeszültségű sínre. A segédüzem a generátorokról, leállás után a tartalék transzformátorról kap villamos energiát.",
      "Kombinált ciklusú gázerőmű villamos egyvonalas sémája: két generátor, két blokktranszformátor, nagyfeszültségű sín, segédüzem, védelmek", "0 18 1000 590"],
    nuclear: ["Egy reaktorblokkhoz két turbógenerátor tartozik, mindkettő saját blokktranszformátorral. A biztonsági fogyasztók külön sínről, dízelgenerátorról és akkumulátorról is kapnak villamos energiát.",
      "Atomerőművi blokk villamos egyvonalas sémája: két turbógenerátor, blokktranszformátorok, üzemi gyűjtősín, biztonsági sín, dízelgenerátor, akkumulátoros ellátás", "0 24 1000 564"],
    kelenfold: ["A 120 kV-os csatlakozás, a generátorkörök és a 6,3 kV-os segédüzem az erőmű rajza szerint.",
      "A Kelenföldi Erőmű villamos egyvonalas sémája: 120 kV-os gyűjtősín, blokk-transzformátorok, generátorok, 6,3 kV-os segédüzemi sín, 0,4 kV-os elosztó", "0 16 1300 654"]
  };
  /** Az erőműséma (GFPlantScenes kulcsa) villamos rajza; a biomasszánál a nézet (steam vagy gas) dönt. Ha nincs, null. */
  SC.electric = function (id, variant) { return id === "bio" ? EL[variant === "gas" ? "biogas" : "biosteam"] : EL[id] || extract(SC[id]); };
  SC.EL = EL;
  // Ahol a villamos rajz külön, a működési rajz alatt látszik: a sémából kimarad a villamos nézet, a bevezető pedig nem kínálja.
  var TECH = {
    ccgt: ["Gázturbina, hőhasznosító kazán, gőzturbina és távfűtés egy fűtőerőműben, kelenföldi típusú kialakításban. Kattints bármelyik elemre az adatlapjáért; szűrd az ábrát közeg szerint. A villamos rajz e rajz alatt van.",
      "A rajz a közegek útját mutatja: gáz, levegő, füstgáz, gőz, víz, hűtővíz, távhő. Az elemek jellemző értékei nagyságrendek, nem egy konkrét erőmű adatai."],
    nuclear: ["Reaktor, hurkok, gőzfejlesztő, turbina, kondenzátor és folyóvizes hűtés. Kattints egy elemre az adatlapjáért. A csúszkákkal a blokk teljesítményét, a hűtővizet és a folyót állíthatod. A villamos rajz e rajz alatt van.",
      "Két nézet: a primer kör és a hermetikus tér, valamint a szekunder kör és a folyóvizes hűtés. A felső chipekkel közeg szerint szűrhetsz. Az elemek jellemző értékei nagyságrendek, nem egy konkrét blokk adatai."],
    kelenfold: ["Három gázturbina, két hő-hasznosító kazán, főgőzsín, gőzturbina, csúcskazánok, Duna-hűtés és távfűtés. Kattints egy elemre az adatlapjáért; szűrd az ábrát közeg szerint. A villamos rajz e rajz alatt van.", null]
  };
  SC.technical = function (base) {
    var vs = (base.variants || []).filter(function (v) { return v.id !== "el"; });
    if (!base.variants || vs.length === base.variants.length) return base;
    var o = {}; for (var k in base) o[k] = base[k];
    o.variants = vs; o.variant = vs[0].id; o.controls = (base.controls || []).filter(function (c) { return c.view !== "el"; });
    if (TECH[base.id]) { o.lead = TECH[base.id][0]; if (TECH[base.id][1]) o.intro = TECH[base.id][1]; }
    return o;
  };
  if (typeof module !== "undefined" && module.exports) module.exports = SC;
})(typeof window !== "undefined" ? window : globalThis);
