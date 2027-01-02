/* EuroPhase – vezetett jelenet: kapcsolt hő- és villamosenergia-termelés (E20), a GFTour nyilvántartásába regisztrálva.
   bp: ellennyomású gőzturbina; ext: gőzelvételes, kondenzációs gőzturbina; eng: gázmotorok hőhasznosítással. A csúszka a város hőigénye.
   A fizika tiszta függvény (GFTour.chpPhysics); levezetés és források: docs/40. Szemléltető példagépek, nem egy konkrét erőmű. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // gőz: 100 bar, 540 °C -> 100 °C-os telített gőz (87 % belső hatásfok) -> 30 °C-os kondenzátor (85 %); entalpia kJ/kg, hc és hk: a lecsapódott víz 100 és 30 °C-on
  var S = { h1: 3477, h2: 2577, h3: 2207, hc: 419, hk: 126, kz: 0.9, g: 0.98, Q: 130 }; S.m = S.Q * 1000 / (S.h2 - S.hc);
  var E = { n: 13, P: 10, Q: 10, e: 0.45, h: 0.45 };                       // gázmotor: egy gép villamos és hőteljesítménye, hatásfokai
  var REF = { e: 0.53, h: 0.92 };                                         // külön termelés: (EU) 2015/2402, (EU) 2023/2104, földgáz, 2024-től
  var W = { up: 95, back: 55, cp: 4.19, rho: 970, V: 30000 }; W.E = W.V * W.rho * W.cp * (W.up - W.back) / 3.6e6;   // távhővíz és a példatároló, MWh
  T.chpPhysics = function (v, k) {
    var Q = Math.max(0, Math.min(S.Q, +v || 0)), r;
    if (k === "eng") { var n = Math.ceil(Q / E.Q - 1e-9); r = { n: n, load: n ? Q / (n * E.Q) : 0, P: Q * E.e / E.h, fuel: Q / E.h, cool: 0 }; }
    else {
      var y = Q / S.Q, m = k === "ext" ? S.m : S.m * y, a = S.m * y, b = m - a;                         // a: a hőcserélőbe, b: a kisnyomású részbe menő gőz, kg/s
      r = { m: m, a: a, b: b, y: y, P: (m * (S.h1 - S.h2) + b * (S.h2 - S.h3)) * S.g / 1000, fuel: (m * S.h1 - a * S.hc - b * S.hk) / S.kz / 1000, cool: b * (S.h3 - S.hk) / 1000 };
    }
    r.Q = Q; r.loss = r.fuel - r.P - Q; r.run = r.P > 0; r.eta = r.fuel ? (r.P + Q) / r.fuel : 0; r.sep = r.P / REF.e + Q / REF.h; r.save = r.sep ? 1 - r.fuel / r.sep : 0; r.flow = Q * 1000 / (W.cp * (W.up - W.back)); r.hours = Q ? W.E / Q : Infinity;
    return r;
  };
  T.CHP = { S: S, E: E, REF: REF, W: W };

  // ---------------------------------------------------------------- rajz (talajszint y = 350; balra az erőmű, jobbra a hőtároló és a város, alattuk két ábra)
  var G = 350;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function pipe(d, cls) { return '<path class="pip ' + (cls || "") + '" d="' + d + '"/>'; }
  function flow(id, d, cls) { return '<path class="air fl ' + (cls || "hot") + '" data-k="' + id + '" d="' + d + '"/>'; }
  function hx(x, y, w, h) { return '<rect class="w o" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5"/><path class="ln thin" d="M' + (x + 6) + " " + (y + h / 2) + " l6 -8 l8 16 l8 -16 l8 16 l8 -16 l8 16 l6 -8" + '"/>'; }
  function turb(x, y0, y1, l) { var c = 232, s = ""; for (var i = 1; i < 5; i++) { var u = i / 5, r = y0 + (y1 - y0) * u; s += "M" + (x + l * u).toFixed(1) + " " + (c - r + 3).toFixed(1) + " V" + (c + r - 3).toFixed(1); } return '<path class="w" d="M' + x + " " + (c - y0) + " L" + (x + l) + " " + (c - y1) + " V" + (c + y1) + " L" + x + " " + (c + y0) + ' Z"/><g class="rot" data-k="rot"><path class="ln thin" d="' + s + '"/></g>'; }
  function gen(x, y) { return '<rect class="w" x="' + x + '" y="' + (y - 21) + '" width="54" height="42" rx="4"/><circle class="ln" cx="' + (x + 27) + '" cy="' + y + '" r="12"/><path class="ln" d="M' + (x + 21) + " " + y + ' q3 -7 6 0 t6 0"/>'; }
  function house(x, h, w) {
    var s = '<path class="w o" d="M' + x + " " + G + " V" + (G - h) + " H" + (x + w) + " V" + G + ' Z"/>', i, j;
    for (j = 0; j < Math.floor((h - 52) / 26) + 1; j++) for (i = 0; i < 3; i++) s += '<rect class="win" x="' + (x + 9 + i * (w - 24) / 2.6) + '" y="' + (G - h + 10 + j * 26) + '" width="10" height="13" rx="1"/>';
    return s + '<path class="ln rad" d="M' + (x + 12) + " " + (G - 14) + " V" + (G - 28) + " M" + (x + 20) + " " + (G - 14) + " V" + (G - 28) + " M" + (x + 28) + " " + (G - 14) + " V" + (G - 28) + " M" + (x + 36) + " " + (G - 14) + " V" + (G - 28) + " M" + (x + 44) + " " + (G - 14) + " V" + (G - 28) + " M" + (x + 8) + " " + (G - 14) + " H" + (x + 48) + " M" + (x + 8) + " " + (G - 28) + " H" + (x + 48) + '"/>';
  }
  var HS = [[832, 92, 58], [908, 134, 58], [984, 70, 58]];
  // P–Q ábra: 0–130 MW hő, 0–140 MW villamos teljesítmény
  var PX = 98, PY = 700, SX = 360 / 130, SY = 210 / 140;
  function px(q) { return (PX + q * SX).toFixed(1); }
  function py(p) { return (PY - p * SY).toFixed(1); }
  function pqPanel() {
    var a = T.chpPhysics(130, "bp").P, b = T.chpPhysics(0, "ext").P, e = T.chpPhysics(130, "eng").P, s = '<rect class="pnl" x="40" y="450" width="466" height="296" rx="10"/>';
    [0, 50, 100].forEach(function (v) { s += '<path class="ln thin gr" d="M' + PX + " " + py(v) + " H" + px(130) + '"/>' + mu(PX - 8, +py(v) + 4, nf(v, 0), "end"); });
    [0, 50, 100, 130].forEach(function (v) { s += mu(px(v), PY + 18, nf(v, 0), "middle"); });
    s += mu(PX - 40, 472, tr("villamos teljesítmény, MW", "electric output, MW"), "start") + mu(px(130), PY + 35, tr("hő, MW", "heat, MW"), "end");
    s += '<path class="ext-only c-reg" d="M' + px(0) + " " + py(0) + " L" + px(0) + " " + py(b) + " L" + px(130) + " " + py(a) + ' Z"/>';
    s += [["eng", 0, 0, e], ["ext", 0, b, a], ["bp", 0, 0, a]].map(function (q) { return '<path class="crv c-' + q[0] + '" data-k="ln-' + q[0] + '" d="M' + px(0) + " " + py(q[2]) + " L" + px(130) + " " + py(q[3]) + '"/>'; }).join("");
    s += k(px(76), +py(88), tr("gázmotorok", "gas engines"), "end") + k(px(8), +py(b) - 8, tr("gőzelvétel", "extraction"), "start") + k(px(82), +py(18), tr("ellennyomás", "back-pressure"), "start");
    return s + '<path class="ln thin" data-k="pq-c" d="M0 0"/><circle class="pq-d" data-k="pq-d" cx="0" cy="0" r="6.5"/>';
  }
  // mérleg: a két sáv közös léptékű, 400 MW tüzelő = 490 képpont
  var BX = 556, BS = 490 / 400;
  function balPanel() {
    var bar = function (id, y) { return ['e', 'q', 'l'].concat(id === "s" ? ["m"] : []).map(function (c) { return '<rect class="q-' + (c === "m" ? "l" : c) + '" data-k="b' + id + c + '" x="' + BX + '" y="' + y + '" width="0" height="36"/>'; }).join(""); };
    return '<rect class="pnl" x="530" y="450" width="540" height="296" rx="10"/>' + k(BX, 482, tr("Ez az erőmű", "This plant"), "start") + mu(BX + 490, 482, "", "end", "t-f") + bar("t", 492) + mu(BX, 546, "", "start", "t-t") +
      k(BX, 592, tr("Külön: gázerőmű és kazán", "Separately: gas plant and boiler"), "start") + mu(BX + 490, 592, "", "end", "t-s") + bar("s", 602) + k(BX, 676, "", "start", "t-v") +
      [["e", tr("villamos energia", "electricity"), 0], ["q", tr("hasznos hő", "useful heat"), 160], ["l", tr("veszteség", "loss"), 290]].map(function (q) { return '<rect class="q-' + q[0] + '" x="' + (BX + q[2]) + '" y="704" width="14" height="14" rx="3"/>' + mu(BX + q[2] + 20, 716, q[1]); }).join("");
  }
  function svg() {
    var s = '<path class="ground" d="M-600 ' + G + ' H1800 V1000 H-600 Z"/>', i;
    // távhő: közös szakasz, tároló, város
    s += '<g data-p="net">' + pipe("M474 376 H1012") + pipe("M1028 396 H474", "wt") + HS.map(function (h) { return pipe("M" + (h[0] + 12) + " 376 V336") + pipe("M" + (h[0] + 44) + " 336 V396", "wt"); }).join("") + flow("hot", "M474 376 H996 V336") + flow("bk", "M1028 336 V396 H474", "wat") + flow("hot", "M844 376 V336") + flow("hot", "M920 376 V336") +
      mu(600, 369, tr("oda: 95 °C", "out: 95 °C"), "middle") + mu(600, 414, tr("vissza: 55 °C", "back: 55 °C"), "middle") + "</g>";
    s += '<g data-p="town">' + HS.map(function (h) { return house(h[0], h[1], h[2]); }).join("") + k(937, 206, tr("város", "town")) + mu(937, 192, "", "middle", "qt") + "</g>";
    s += '<g data-p="tank">' + pipe("M690 376 V212 H702") + pipe("M786 396 V338 H770", "wt") + '<rect class="w o" x="700" y="198" width="72" height="152" rx="6"/><rect class="tk-h" x="704" y="204" width="64" height="86"/><rect class="tk-c" x="704" y="290" width="64" height="56"/><path class="ln thin" d="M704 290 H768"/>' + k(736, 188, tr("hőtároló", "heat store")) + mu(736, 252, "95 °C", "middle") + mu(736, 324, "55 °C", "middle") + "</g>";
    // hálózat
    s += '<g data-p="grid" class="e"><path class="w t" style="fill:none" d="M544 ' + G + " L554 190 H558 L568 " + G + '"/><path class="ln" d="M530 204 H582 M536 219 H576 M549 290 L562 240 M563 290 L550 240"/><g class="stm-only"><path class="elb" d="M522 232 H532 V204"/><path class="el" data-k="el" d="M522 232 H532 V204"/></g><g class="eng-only"><path class="elb" d="M324 312 H522 V204 H532"/><path class="el" data-k="el" d="M324 312 H522 V204 H532"/></g>' + mu(556, 181, tr("hálózat", "grid"), "middle") + "</g>";

    // gőzös változatok
    s += '<g class="stm-only">';
    s += '<g data-p="boil">' + pipe("M16 330 H60", "gs") + flow("gas", "M16 330 H60", "gas") + '<path class="w t" d="M70 190 V132 H88 V190"/>' + flow("smk", "M79 128 C75 112 85 104 80 88", "vap") + '<rect class="w o" x="60" y="190" width="92" height="160" rx="6"/><path class="ln thin" d="M74 206 H138 M74 218 H138 M74 230 H138 M74 206 V218 M138 218 V230 M74 230 V246"/><path class="flame" data-k="fl" d="M106 336 c-15 -16 -10 -30 0 -46 c10 16 15 30 0 46 Z"/><path class="flame" data-k="fl" d="M84 336 c-10 -11 -7 -20 0 -32 c7 12 10 21 0 32 Z"/><path class="flame" data-k="fl" d="M128 336 c-10 -11 -7 -20 0 -32 c7 12 10 21 0 32 Z"/>' + k(122, 182, tr("kazán", "boiler")) + mu(38, 322, tr("tüzelő", "fuel"), "middle") + "</g>";
    s += '<g data-p="stm">' + pipe("M152 206 H216 V222 H232", "stp") + flow("st", "M152 206 H216 V222 H232", "stm") + mu(190, 198, "540 °C", "middle") + "</g>";
    s += '<g data-p="ret">' + pipe("M262 322 H152", "wt") + flow("rt", "M262 322 H152", "wat") + '<circle class="w" cx="206" cy="322" r="9"/><path class="ln" d="M211 317 L200 322 L211 327"/>' + mu(206, 344, tr("tápszivattyú", "feed pump"), "middle") + "</g>";
    s += '<g data-p="lp" class="ext-only">' + pipe("M294 198 V170 H374 V206", "stp") + flow("xo", "M294 198 V170 H374 V206", "stm") + '<path class="w vlvx" d="M324 162 V178 L344 162 V178 Z"/><path class="ln" d="M334 170 V158 M327 158 H341"/>' + mu(334, 150, tr("szelep", "valve"), "middle") + pipe("M426 270 V300", "stp") + flow("xo", "M426 270 V300", "stm") + '<path class="ln m" d="M300 232 H366 M440 232 H468"/>' + turb(366, 20, 46, 74) + mu(404, 180, tr("kisnyomású rész", "low-pressure part"), "start") + "</g>";
    s += '<g data-p="cond" class="ext-only">' + pipe("M446 308 H592", "wt") + pipe("M592 326 H446", "wt") + flow("cw", "M446 308 H592", "cw") + flow("cw", "M592 326 H446", "cw") + pipe("M376 326 H352 V341 H244 V322", "wt") + flow("xo", "M376 326 H352 V341 H244 V322", "wat") + '<rect class="w o" x="376" y="300" width="70" height="34" rx="6"/><path class="ln thin" d="M382 309 H440 M382 317 H440 M382 325 H440"/>' + mu(420, 294, tr("kondenzátor", "condenser"), "end") + '<path class="w o" d="M592 ' + G + " L598 278 H650 L656 " + G + ' Z"/><path class="ln" d="M610 278 V270 H638 V278"/>' + flow("vp", "M616 268 C610 248 624 236 618 214", "vap") + flow("vp", "M630 268 C636 246 622 232 632 208", "vap") + mu(624, 300, tr("30 °C", "30 °C"), "middle") + "</g>";
    s += '<g data-p="shaft" class="bp-only"><path class="ln m" d="M300 232 H468"/></g>';
    s += '<g data-p="hp">' + turb(232, 18, 38, 68) + mu(264, 188, tr("turbina", "turbine"), "end") + "</g>";
    s += '<g data-p="exh">' + pipe("M290 268 V300", "stp") + flow("ex", "M290 268 V300", "stm") + mu(300, 290, "100 °C") + "</g>";
    s += '<g data-p="hx">' + pipe("M282 334 V376 H474") + pipe("M474 396 H312 V334", "wt") + flow("hot", "M282 334 V376 H474") + flow("bk", "M474 396 H312 V334", "wat") + hx(262, 300, 70, 34) + mu(256, 304, tr("hőcserélő", "heat exchanger"), "end") + "</g>";
    s += '<g data-p="gen" class="e">' + gen(468, 232) + k(495, 203, "", "middle", "pw") + "</g></g>";

    // gázmotoros változat
    s += '<g class="eng-only"><g data-p="unit">'; for (i = 0; i < E.n; i++) s += '<g data-u="' + i + '"><rect class="un" x="' + (84 + i * 27) + '" y="90" width="21" height="15" rx="2.5"/><path class="ln thin" d="M' + (89 + i * 27) + " 90 v-5 m5.5 5 v-5 m5.5 5 v-5" + '"/></g>'; s += k(84, 124, "", "start", "un") + "</g>";
    s += '<g data-p="mot">' + pipe("M16 226 H72", "gs") + flow("gas", "M16 226 H72", "gas") + mu(42, 218, tr("földgáz", "gas"), "middle") + '<path class="ln m" d="M66 312 H270"/><rect class="w o" x="72" y="206" width="176" height="136" rx="6"/>';
    [84, 124, 164, 204].forEach(function (x, j) { s += '<rect class="cyl" x="' + x + '" y="214" width="32" height="74"/><circle class="glow" data-k="fl" cx="' + (x + 16) + '" cy="222" r="9"/><g class="pst" data-k="pst" style="--ph:' + (j === 0 || j === 3 ? 0 : 0.5) + '"><rect class="w" x="' + (x + 2) + '" y="230" width="28" height="18" rx="2"/><path class="ln m" d="M' + (x + 16) + " 248 V290" + '"/></g>'; });
    s += '<rect class="w o" x="78" y="288" width="164" height="48" rx="4"/><g class="rot" data-k="rot">' + [100, 140, 180, 220].map(function (x) { return '<circle class="ln" cx="' + x + '" cy="312" r="13"/><path class="ln thin" d="M' + x + ' 299 V325"/>'; }).join("") + "</g>" + mu(160, 366, tr("gázmotor", "gas engine"), "middle") + "</g>";
    s += '<g data-p="gen" class="e">' + gen(270, 312) + k(297, 284, "", "middle", "pw") + "</g>";
    s += '<g data-p="gasx">' + pipe("M100 206 V170 H430", "ex") + pipe("M140 206 V170 M180 206 V170 M220 206 V170", "ex") + flow("exg", "M100 206 V170 H430") + pipe("M490 170 H506 V84", "ex") + flow("exg", "M490 170 H506 V84", "vap") + hx(430, 152, 60, 36) + mu(498, 143, tr("kipufogógáz", "exhaust gas"), "end") + "</g>";
    s += '<g data-p="jack">' + pipe("M248 242 H350", "wrm") + pipe("M350 260 H248", "wt") + flow("jw", "M248 242 H350", "warm") + flow("jw", "M350 260 H248", "wat") + hx(350, 232, 60, 38) + mu(438, 224, tr("hűtővíz", "cooling water"), "end") + "</g>";
    s += '<g data-p="hxe">' + pipe("M474 396 H372 V270", "wt") + pipe("M410 250 H446 V188", "wrm") + pipe("M474 188 V376") + flow("bk", "M474 396 H372 V270", "wat") + flow("hot", "M410 250 H446 V188", "warm") + flow("hot", "M474 188 V376") + "</g></g>";
    s += '<g data-p="pqd">' + pqPanel() + '</g><g data-p="bal">' + balPanel() + "</g>";
    return s;
  }
  var CAM = { all: [0, 76, 1100, 682], why: [10, 84, 680, 421.6], mach: [148, 130, 392, 243], eng: [40, 136, 330, 204.6], out: [200, 148, 302, 187.2], outx: [230, 120, 350, 217], rule: [196, 150, 340, 210.8], valve: [212, 138, 330, 204.6], unit: [60, 66, 460, 285.2], net: [640, 164, 440, 272.8], tank: [660, 172, 290, 179.8], pq: [30, 436, 500, 310], bal: [522, 436, 560, 347.2] };

  // ---------------------------------------------------------------- lépések
  var RATIO = (S.h1 - S.h2) * S.g / (S.h2 - S.hc), PRICE = (S.h2 - S.hc) / ((S.h2 - S.h3) * S.g);        // villamos / hő ellennyomáson; hő egységnyi kieső villamos teljesítményért
  function steps(st) {
    var key = st.variant === "ext" || st.variant === "eng" ? st.variant : "bp", bp = key === "bp", x = key === "ext", g = key === "eng", p = T.chpPhysics(st.v, key), z = T.chpPhysics(0, "ext"), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, mw = function (v) { return nf(v, 0) + " MW"; };
    var idle = g ? tr("Nincs hőigény: a motorok <b>állnak</b>.", "There is no heat demand: the engines <b>stand still</b>.") : bp ? tr("Nincs hőigény: az ellennyomású gép <b>áll</b>.", "There is no heat demand: the back-pressure unit <b>stands still</b>.") : tr("Nincs hőigény: a gép most csak villamos energiát termel, <b>" + mw(p.P) + "</b>-ot.", "There is no heat demand: the unit now generates only electricity, <b>" + mw(p.P) + "</b>.");
    return [
      { id: "why", cam: "why", on: g ? ["mot", "gen", "grid", "gasx", "jack"] : ["boil", "stm", "hp", "shaft", "lp", "cond", "gen", "grid"], set: g ? 80 : x ? 0 : 80,
        kick: tr("Miért?", "Why?"), title: g ? tr("A gáz energiájának fele a motorban hővé válik", "Half of the energy of the gas becomes heat in the engine") : tr("A hőerőmű a tüzelő hőjének nagy részét elengedi", "A thermal plant lets go of much of its fuel heat"),
        text: (g ? tr("<p>Egy nagy gázmotor a gáz energiájának közel felét alakítja villamos energiává. A többi hő, és a kipufogógázzal meg a hűtővízzel távozik.</p>", "<p>A large gas engine turns nearly half of the energy of the gas into electricity. The rest is heat, leaving with the exhaust gas and the cooling water.</p>")
          : tr("<p>Egy csak villamos energiát termelő gőzerőmű a tüzelő hőjének nagyobb részét elengedi. A gőz a végén kb. 30 °C-on csapódik le, ezzel fűteni már nem lehet.</p>", "<p>A steam plant that generates only electricity lets go of most of the heat of its fuel. The steam condenses at about 30 °C at the end, which is too cool for heating.</p>")) +
          tr("<p>A <b>kapcsolt</b> erőmű forrón fogja meg a hőt, és egy város fűtésére, vagy egy gyár gőzellátására használja.</p>", "<p>A <b>combined heat and power</b> plant captures the heat while it is hot and uses it to heat a town or to supply a factory with steam.</p>"),
        calc: g ? tr("Hőhasznosítás nélkül a gáz energiájának <b>" + nf(100 * E.e, 0) + "\u00a0%</b>-a hasznosulna, hővel együtt <b>" + nf(100 * (E.e + E.h), 0) + "\u00a0%</b>-a.", "Without heat recovery <b>" + nf(100 * E.e, 0) + "%</b> of the energy of the gas would be used, with heat <b>" + nf(100 * (E.e + E.h), 0) + "%</b>.") + small("Kerekített példaértékek.", "Rounded example values.")
          : tr("Fűtés nélkül " + mw(z.fuel) + " tüzelőből " + mw(z.P) + " villamos teljesítmény lesz: <b>" + nf(100 * z.P / z.fuel, 0) + "\u00a0%</b>.", "Without heating, " + mw(z.fuel) + " of fuel becomes " + mw(z.P) + " of electric output: <b>" + nf(100 * z.P / z.fuel, 0) + "%</b>.") + small("Számolt érték egy egyszerű gőzkörfolyamatra. A legjobbak többet tudnak: a dán Avedøre 2 fűtés nélkül 49 %-ot ér el.", "Calculated for a simple steam cycle. The best do more: Avedøre 2 in Denmark reaches 49% without heating.") },
      { id: "mach", cam: g ? "eng" : "mach", on: g ? ["mot", "gen"] : ["stm", "hp", "shaft", "lp", "gen"], el: true, inset: "now", set: 80,
        kick: g ? tr("A motor", "The engine") : tr("A turbina", "The turbine"), title: g ? tr("Hajómotor méretű gép hajtja a generátort", "An engine the size of a ship's drives the generator") : tr("A gőz először a turbinán dolgozik", "The steam does its work in the turbine first"),
        text: g ? tr("<p>A hengerekben gáz és levegő keveréke ég el. A <b>dugattyúk</b> a főtengelyt forgatják, az pedig a generátort.</p><p>Nem kell hozzá gőz, ezért percek alatt indul. Egy erőműben több egyforma gép áll egymás mellett.</p>", "<p>A mixture of gas and air burns in the cylinders. The <b>pistons</b> turn the crankshaft, which turns the generator.</p><p>It needs no steam, so it starts within minutes. A plant has several identical engines side by side.</p>")
          : tr("<p>A kazánból 100 bar nyomású, 540 °C-os gőz érkezik. A turbinában kitágul, lehűl, és közben forgatja a <b>generátort</b>.</p><p>A sorrend a lényeg: előbb a forró gőz munkája, csak utána a fűtés. Ha csak fűtenénk vele, ez a munka elveszne.</p>", "<p>Steam at 100 bar and 540 °C arrives from the boiler. It expands and cools in the turbine and turns the <b>generator</b>.</p><p>The order matters: first the work of the hot steam, and only then the heating. If it were used only for heating, this work would be lost.</p>"),
        calc: !p.run ? idle : g ? tr("Egy motor " + nf(E.P / E.e, 0) + " MW gázból <b>" + E.P + " MW</b> villamos és <b>" + E.Q + " MW</b> hőteljesítményt ad.", "One engine makes <b>" + E.P + " MW</b> of electricity and <b>" + E.Q + " MW</b> of heat from " + nf(E.P / E.e, 0) + " MW of gas.") + small("Példaérték. A kieli erőműben 20 motor dolgozik, egyenként 9,5 MW villamos teljesítménnyel; öt percen belül érik el a teljes teljesítményt.", "Example value. The plant in Kiel has 20 engines of 9.5 MW each; they reach full power within five minutes.")
          : tr("Most másodpercenként " + nf(p.m, 0) + " kg gőz áramlik, a gép <b>" + mw(p.P) + "</b> villamos teljesítményt ad.", "Now " + nf(p.m, 0) + " kg of steam flows per second and the unit gives <b>" + mw(p.P) + "</b> of electric output.") + small("Mire a gőz 100 °C-ra hűl, kilogrammonként " + nf(S.h1 - S.h2, 0) + " kJ munkát végez.", "By the time the steam cools to 100 °C, it does " + nf(S.h1 - S.h2, 0) + " kJ of work per kilogram.") },
      { id: "out", cam: g ? "outx" : "out", on: g ? ["gasx", "jack", "hxe"] : ["exh", "hx", "ret", "hp"], inset: "now", set: 80,
        kick: tr("A hő kinyerése", "Taking out the heat"), title: g ? tr("A hőt két helyen fogják meg", "Heat is captured in two places") : tr("A gőz forrón lép ki, nem langyosan", "The steam leaves hot, not lukewarm"),
        text: g ? tr("<p>A távhő vize előbb a motor <b>hűtővizétől</b> melegszik elő, azután a több száz fokos <b>kipufogógáztól</b> forrósodik fel.</p><p>Ez a hő a motorból mindenképp kijönne. A hasznosítása alig vesz el a villamos teljesítményből.</p>", "<p>The district heating water is first preheated by the <b>cooling water</b> of the engine and then made hot by the <b>exhaust gas</b>, which is several hundred degrees.</p><p>This heat would leave the engine anyway. Using it takes hardly anything from the electric output.</p>")
          : tr("<p>A gőzt nem hűtik le teljesen: 100 °C körül elviszik egy <b>hőcserélőbe</b>. Ott lecsapódik, és felmelegíti a távhő vizét.</p><p>Ennek ára van: ez a gőz már nem hajtja tovább a turbinát. Cserébe szinte az egész hője hasznosul.</p>", "<p>The steam is not cooled down completely: at about 100 °C it is taken to a <b>heat exchanger</b>. There it condenses and heats the district heating water.</p><p>This has a price: this steam no longer drives the turbine. In return almost all of its heat is used.</p>"),
        calc: g ? (p.run ? tr("Most a motorok <b>" + mw(p.Q) + "</b> hőt adnak, és közben <b>" + mw(p.P) + "</b> villamos teljesítményt.", "The engines now give <b>" + mw(p.Q) + "</b> of heat and <b>" + mw(p.P) + "</b> of electric output.") : idle)
          : tr("Minden 1 MW kieső villamos teljesítményért <b>" + nf(PRICE, 0) + " MW</b> hőt kapunk.", "For every 1 MW of electric output given up we get <b>" + nf(PRICE, 0) + " MW</b> of heat.") + small("1 kg gőz: " + nf(S.h2 - S.h3, 0) + " kJ elmaradó munka, " + nf(S.h2 - S.hc, 0) + " kJ hő.", "1 kg of steam: " + nf(S.h2 - S.h3, 0) + " kJ of work given up, " + nf(S.h2 - S.hc, 0) + " kJ of heat.") },
      { id: "rule", cam: g ? "unit" : x ? "valve" : "rule", on: g ? ["unit", "mot"] : x ? ["lp", "hp", "exh", "cond", "hx"] : ["hp", "exh", "hx", "shaft", "gen"], inset: g ? null : "now", set: 60,
        kick: tr("A szabály", "The rule"), title: g ? tr("Annyi motor jár, amennyi kell", "Only as many engines run as needed") : x ? tr("Egy szelep osztja szét a gőzt", "A valve splits the steam") : tr("A hőigény mondja meg, mennyi villamos energia lesz", "Heat demand decides how much electricity there is"),
        text: g ? tr("<p>Kisebb igénynél néhány motort leállítanak, a többi pedig jó hatásfokkal jár tovább. Ez a sok egyforma gép nagy előnye.</p><p>Ha egy motort javítanak, a többi közben dolgozik.</p>", "<p>At lower demand some engines are stopped, while the others keep running at good efficiency. This is the great advantage of many identical machines.</p><p>While one engine is being repaired, the others keep working.</p>")
          : x ? tr("<p>A <b>gőzelvételes</b> turbina két részből áll. Köztük a gőz egy részét a hőcserélőbe viszik. A többi a kisnyomású részben dolgozik tovább, és a kondenzátorban csapódik le.</p><p>Így télen több hőt, nyáron több villamos energiát ad.</p>", "<p>An <b>extraction</b> turbine has two parts. Between them some of the steam is taken to the heat exchanger. The rest keeps working in the low-pressure part and condenses in the condenser.</p><p>It can give more heat in winter and more electricity in summer.</p>")
          : tr("<p>Az <b>ellennyomású</b> turbina után nincs kondenzátor. A gőz csak a hőcserélőbe mehet, ezért annyi gőz folyhat át a gépen, amennyi hőt a város elvisz.</p><p>Egyszerű és takarékos, de merev. Nyáron, hőigény nélkül áll.</p>", "<p>There is no condenser after a <b>back-pressure</b> turbine. The steam can only go to the heat exchanger, so only as much steam can flow as the town takes heat.</p><p>It is simple and economical, but rigid. In summer, without heat demand, it stands still.</p>"),
        calc: g ? (p.run ? tr("Most <b>" + p.n + "</b> motor jár a " + E.n + "-ból, " + nf(100 * p.load, 0) + "\u00a0%-os terheléssel.", "Now <b>" + p.n + "</b> of the " + E.n + " engines " + (p.n === 1 ? "is" : "are") + " running at " + nf(100 * p.load, 0) + "% load.") : idle)
          : x ? tr("Most a gőz <b>" + nf(100 * p.y, 0) + "\u00a0%</b>-a megy a hőcserélőbe: " + mw(p.Q) + " hő és <b>" + mw(p.P) + "</b> villamos teljesítmény.", "Now <b>" + nf(100 * p.y, 0) + "%</b> of the steam goes to the heat exchanger: " + mw(p.Q) + " of heat and <b>" + mw(p.P) + "</b> of electric output.") + small("A kondenzátoron át " + mw(p.cool) + " hő távozik.", mw(p.cool) + " of heat leaves through the condenser.")
          : p.run ? tr("Most " + mw(p.Q) + " hőhöz <b>" + mw(p.P) + "</b> villamos teljesítmény tartozik.", "Now <b>" + mw(p.P) + "</b> of electric output belongs to " + mw(p.Q) + " of heat.") + small("Minden 10 MW hő " + nf(10 * RATIO, 1) + " MW villamos teljesítményt hoz.", "Every 10 MW of heat brings " + nf(10 * RATIO, 1) + " MW of electric output.") : idle },
      { id: "net", cam: "net", on: ["net", "town", "tank"], set: 100,
        kick: tr("A távhő", "District heating"), title: tr("Forró víz kering az utcák alatt", "Hot water circulates under the streets"),
        text: tr("<p>A felmelegített víz szigetelt <b>csőpárban</b> jut el a házakig. Ott leadja a hőjét, és lehűlve visszatér az erőműbe.</p><p>Minél hidegebben jön vissza, annál több hőt vitt el ugyanannyi víz.</p>", "<p>The heated water reaches the houses in an insulated <b>pair of pipes</b>. There it gives off its heat and returns to the plant cooled down.</p><p>The colder it comes back, the more heat the same amount of water has delivered.</p>"),
        calc: p.Q > 0 ? tr("<b>" + mw(p.Q) + "</b> hőhöz másodpercenként <b>" + nf(p.flow, 0) + " kg</b> víz kell.", "<b>" + mw(p.Q) + "</b> of heat needs <b>" + nf(p.flow, 0) + " kg</b> of water per second.") + small("95 °C-on indul, 55 °C-on ér vissza (példaérték).", "It leaves at 95 °C and returns at 55 °C (example value).") : idle },
      { id: "store", cam: "tank", on: ["tank", "net"], set: 80,
        kick: tr("A hőtároló", "The heat store"), title: tr("Egy víztartály elválasztja a két igényt", "A water tank separates the two demands"),
        text: tr("<p>A város és a hálózat ritkán kér egyszerre sokat. A nagy, szigetelt <b>víztartály</b> áthidalja a különbséget: felül forró, alul hűvösebb víz van benne.</p><p>Amikor drága a villamos energia, az erőmű többet termel, és a fölös hőt elteszi.</p>", "<p>The town and the grid rarely ask for much at the same time. The large insulated <b>water tank</b> bridges the difference: hot water on top, cooler water below.</p><p>When electricity is expensive, the plant generates more and stores the extra heat.</p>"),
        calc: tr("Egy " + nf(W.V, 0) + " m³-es tartályban <b>" + nf(Math.round(W.E / 10) * 10, 0) + " MWh</b> hő fér el" + (p.Q > 0 ? ". A mostani igényre ez <b>" + nf(p.hours, 0) + " óra</b>." : "."), "A tank of " + nf(W.V, 0) + " m³ holds <b>" + nf(Math.round(W.E / 10) * 10, 0) + " MWh</b> of heat" + (p.Q > 0 ? ", enough for <b>" + nf(p.hours, 0) + " hours</b> of the present demand." : ".")) + small("Számolt érték 40 °C különbséggel. A kieli erőmű tárolója ugyanekkora, 60 méter magas; ott több mint 1500 MWh-t közölnek.", "Calculated with a difference of 40 °C. The store of the Kiel plant is the same size and 60 metres tall; more than 1,500 MWh is stated there.") },
      { id: "pq", cam: "pq", on: ["pqd"], set: 80,
        kick: tr("Hő és villamos teljesítmény", "Heat and electric output"), title: tr("Három gép, három különböző szabály", "Three machines, three different rules"),
        text: tr("<p>Jobbra haladva egyre több a hő, felfelé egyre több a villamos teljesítmény. A <b>pont</b> a mostani állapot: húzd a csúszkát.</p>", "<p>Further right means more heat, further up means more electric output. The <b>dot</b> is the present state: drag the slider.</p>") +
          (x ? tr("<p>A gőzelvételes gép több hőért kevesebb villamos teljesítményt ad. Kevesebb gőzzel a satírozott területen bárhol dolgozhat.</p>", "<p>The extraction unit gives less electric output in return for more heat. With less steam it can work anywhere in the shaded area.</p>") : tr("<p>Ennél a gépnél a kettő együtt nő és együtt csökken: egy vonalon mozog.</p>", "<p>With this machine the two rise and fall together: it moves along a line.</p>")),
        calc: p.run ? tr("Most <b>" + mw(p.Q) + "</b> hő és <b>" + mw(p.P) + "</b> villamos teljesítmény.", "Now <b>" + mw(p.Q) + "</b> of heat and <b>" + mw(p.P) + "</b> of electric output.") + small("Példagépek azonos, 130 MW-os hőteljesítménnyel.", "Example units with the same heat output of 130 MW.") : idle },
      { id: "bal", cam: "bal", on: ["bal"], set: x ? 130 : 100,
        kick: tr("Megéri?", "Is it worth it?"), title: x ? tr("Csak akkor takarékos, ha a hő is kell", "It only saves fuel if the heat is needed too") : tr("Kevesebb tüzelő kell, mint külön-külön", "Less fuel than making the two separately"),
        text: tr("<p>A felső sáv ennek az erőműnek a tüzelője. Az alsó azt mutatja, mennyi kellene, ha ugyanezt külön adná egy jó <b>gázerőmű</b> és egy <b>kazán</b>.</p>", "<p>The upper bar is the fuel of this plant. The lower one shows how much would be needed if a good <b>gas plant</b> and a <b>boiler</b> supplied the same separately.</p>") +
          (x ? tr("<p>A gőzelvételes gépnél ez csak akkor igaz, ha a hő nagy részét hasznosítják. Húzd a csúszkát balra.</p>", "<p>For the extraction unit this is only true if most of the heat is used. Drag the slider to the left.</p>") : tr("<p>Ez a gép csak akkor termel, amikor a hője is kell, ezért mindig takarékos.</p>", "<p>This machine only generates when its heat is needed too, so it always saves fuel.</p>")),
        calc: !p.run ? idle : tr(mw(p.fuel) + " tüzelő " + nf(p.sep, 0) + " helyett: <b>" + (p.save > 0 ? nf(100 * p.save, 0) + "\u00a0% megtakarítás" : nf(-100 * p.save, 0) + "\u00a0% többlet") + "</b>.", mw(p.fuel) + " of fuel instead of " + nf(p.sep, 0) + ": <b>" + (p.save > 0 ? nf(100 * p.save, 0) + "% saved" : nf(-100 * p.save, 0) + "% more") + "</b>.") + small("Uniós referenciaérték új gáztüzelésű egységre: villamos energia 53 %, meleg víz 92 %.", "EU reference values for a new gas-fired unit: electricity 53%, hot water 92%.") }
    ];
  }
  function nowInset(st) {
    var p = T.chpPhysics(st.v, st.variant), rows = [[tr("tüzelő", "fuel"), p.fuel, "#8fa3ad"], [tr("villamos", "electricity"), p.P, "#c98a12"], [tr("hő", "heat"), p.Q, "#c2452f"], [tr("elengedve", "let go"), p.loss, "#55656c"]], F = ' font-size="10" font-family="inherit"';
    return "<h4>" + tr("Most, MW", "Now, MW") + '</h4><svg viewBox="0 0 250 96">' + rows.map(function (r, i) { var y = 2 + i * 24, b = 130 * r[1] / 300; return '<text x="0" y="' + (y + 13) + '" fill="#a3b6b1"' + F + ">" + r[0] + '</text><rect x="66" y="' + y + '" width="' + Math.max(1, b).toFixed(1) + '" height="16" rx="3" fill="' + r[2] + '"/><text x="' + (72 + b).toFixed(1) + '" y="' + (y + 12) + '" fill="#e9f1ee"' + F + ">" + nf(r[1], 0) + "</text>"; }).join("") + "</svg>";
  }

  function apply(st, c) {
    var key = st.variant, p = T.chpPhysics(st.v, key), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, on = function (id, v) { each(id, function (e) { e.classList.toggle("off", !v); }); }, txt = function (id, t) { each(id, function (e) { e.textContent = t; }); };
    ["st", "gas", "smk", "exg", "jw"].forEach(function (id) { on(id, p.run); }); ["hot", "bk", "ex"].forEach(function (id) { on(id, p.Q > 0); }); on("rt", p.run); ["xo", "cw", "vp"].forEach(function (id) { on(id, key === "ext" && p.b > 0.5); });
    each("el", function (e) { e.style.display = p.run ? "" : "none"; }); each("rot", function (e) { e.style.opacity = p.run ? 1 : 0.4; }); each("fl", function (e) { e.style.display = p.run ? "" : "none"; }); each("pst", function (e) { e.classList.toggle("still", !p.run); });
    txt("pw", p.run ? (key === "eng" ? p.n + " × " + nf(p.P / p.n, p.P % p.n ? 1 : 0) : nf(p.P, 0)) + " MW" : tr("áll", "stopped")); txt("qt", p.Q > 0 ? tr("hőigény: ", "heat demand: ") + nf(p.Q, 0) + " MW" : tr("nincs hőigény", "no heat demand"));
    var n = p.n || 0; [].forEach.call(el.querySelectorAll("[data-u]"), function (e) { e.classList.toggle("run", +e.getAttribute("data-u") < n); }); txt("un", tr(E.n + " motorból most " + n + " jár", n + " of " + E.n + " engines running"));
    ["bp", "ext", "eng"].forEach(function (id) { each("ln-" + id, function (e) { e.classList.toggle("faint", id !== key); }); });
    each("pq-d", function (e) { e.setAttribute("cx", px(p.Q)); e.setAttribute("cy", py(p.P)); }); each("pq-c", function (e) { e.setAttribute("d", "M" + PX + " " + py(p.P) + " H" + px(p.Q) + " V" + PY); });
    // mérleg
    var put = function (id, x, w) { each(id, function (e) { e.setAttribute("x", x.toFixed(1)); e.setAttribute("width", Math.max(0, w - 2).toFixed(1)); }); }, a = BX, e1 = p.P / REF.e, q1 = p.Q / REF.h;
    put("bte", a, p.P * BS); put("btq", a + p.P * BS, p.Q * BS); put("btl", a + (p.P + p.Q) * BS, p.loss * BS);
    put("bse", a, p.P * BS); put("bsl", a + p.P * BS, (e1 - p.P) * BS); put("bsq", a + e1 * BS, p.Q * BS); put("bsm", a + (e1 + p.Q) * BS, (q1 - p.Q) * BS);
    txt("t-f", tr("tüzelő: ", "fuel: ") + nf(p.fuel, 0) + " MW"); txt("t-s", tr("tüzelő: ", "fuel: ") + nf(p.sep, 0) + " MW"); txt("t-t", tr("villamos ", "electricity ") + nf(p.P, 0) + tr(", hő ", ", heat ") + nf(p.Q, 0) + tr(", veszteség ", ", loss ") + nf(p.loss, 0) + " MW");
    txt("t-v", !p.run ? tr("A gép áll.", "The unit stands still.") : p.save > 0 ? tr("Megtakarítás: ", "Saved: ") + nf(p.sep - p.fuel, 0) + " MW, " + nf(100 * p.save, 0) + tr("\u00a0%", "%") : tr("Többlet: ", "Extra fuel: ") + nf(p.fuel - p.sep, 0) + " MW, " + nf(-100 * p.save, 0) + tr("\u00a0%", "%"));
  }

  T.register("chp", {
    camBase: 880, cam: CAM, svg: svg, steps: steps, apply: apply,
    variants: [{ id: "bp", hu: "Ellennyomás", en: "Back-pressure" }, { id: "ext", hu: "Gőzelvétel", en: "Extraction" }, { id: "eng", hu: "Gázmotor", en: "Gas engines" }], variantsLabel: { hu: "Géptípus", en: "Machine type" },
    param: { min: 0, max: 130, step: 5, def: 80, hu: "Hőigény", en: "Heat demand", fmt: function (v) { return nf(v, 0) + " MW"; } },
    insets: [{ id: "now", pos: "l", w: 230, dyn: true, html: nowInset }],
    aria: function () { return tr("Kapcsolt hő- és villamosenergia-termelő erőmű animált rajza a turbinával vagy motorral, a hőcserélővel, a hőtárolóval és a várossal, lépésenként nagyítva", "Animated drawing of a combined heat and power plant with its turbine or engine, heat exchanger, heat store and town, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagépek kerekített adatokkal, azonos hőteljesítménnyel; számolt értékek, nem mérések.", "Illustrative example units with rounded data and the same heat output; calculated values, not measurements."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
