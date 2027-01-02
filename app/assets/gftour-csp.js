/* EuroPhase – vezetett jelenet: naphőerőmű sóolvadékos tárolóval (E19), a GFTour nyilvántartásába regisztrálva.
   trough: parabolavályú, a csövekben olaj kering, a só külön körben tárol (az Andasol közölt adatai); tower: napkövető tükrök egy torony köré, a só maga
   melegszik fel (a Gemasolar közölt adatai). A csúszka a napszak egy derült júniusi napon, valódi napidőben.
   A fizika tiszta függvény (GFTour.cspPhysics, GFTour.cspDay); levezetés és források: docs/40. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // helyszín: 37,2° északi szélesség; valódi napidő (délben delel a Nap); derült nap. A direkt sugárzás Meinel, a légtömeg Kasten és Young képletével.
  var LAT = 37.2, R = Math.PI / 180, DAY = 172, NT = 288;
  // vályú: az Andasol közölt adatai; torony: a Gemasolar közölt adatai. eta: turbina; opt: tükör és elnyelő együtt; loss: hőveszteség MW; cap: legnagyobb hőteljesítmény MW
  var TRG = { A: 510120, P: 50, eta: 0.381, E: 1010, opt: 0.70, loss: 20, cap: 400, Tc: 292, Th: 386, m: 28500, dt: 36, ht: 14 };
  var TWR = { A: 2650 * 115, P: 19.9, eta: 0.40, E: 746, opt: 0.55, loss: 5, cap: 120, Tc: 290, Th: 565, m: 6440, dt: 23, ht: 10.5 };
  TRG.Q = TRG.P / TRG.eta; TWR.Q = TWR.P / TWR.eta;
  function sun(h, day) { // a Nap állása: magasság, a kelet–nyugati síkra vetített dőlés, beesés az észak–déli tengelyű vályúra
    var d = 23.45 * Math.sin(2 * Math.PI * (284 + day) / 365) * R, w = 15 * (h - 12) * R, sh = Math.sin(LAT * R) * Math.sin(d) + Math.cos(LAT * R) * Math.cos(d) * Math.cos(w), el = Math.asin(sh) / R;
    var am = el > 0 ? 1 / (sh + 0.50572 * Math.pow(el + 6.07995, -1.6364)) : 0, e = Math.cos(d) * Math.sin(w);
    return { el: el, dni: el > 0 ? 1353 * Math.pow(0.7, Math.pow(am, 0.678)) : 0, rho: Math.atan2(e, Math.max(1e-6, sh)) / R, cos: Math.sqrt(sh * sh + e * e), sh: sh };
  }
  function field(k, h, day) { // a tükörmezőből hasznosítható hő, MW
    var s = sun(h, day); if (s.el <= 0) return 0;
    if (k === "tower") return Math.min(TWR.cap, Math.max(0, s.dni * TWR.A / 1e6 * TWR.opt * (1 - Math.exp(-s.el / 12)) - TWR.loss));
    var shade = Math.min(1, 3 * s.sh / s.cos);                                            // a sorok reggel és este árnyékolják egymást (sorköz: a tükörszélesség háromszorosa)
    return Math.min(TRG.cap, Math.max(0, s.dni * TRG.A / 1e6 * TRG.opt * s.cos * shade - TRG.loss));
  }
  /* Egy derült nap ötperces lépésekben; a tároló az előző napról indul (három nap után már ismétlődik). A turbina teljes teljesítményen megy, amíg a mező és a tároló
     bírja; ami a teli tárolóba nem fér, azt a tükrök elfordításával elengedik. */
  var memo = {};
  T.cspDay = function (k, day) {
    k = k === "tower" ? "tower" : "trough"; day = day || DAY; var key = k + day; if (memo[key]) return memo[key];
    var c = k === "tower" ? TWR : TRG, E = 0, dt = 24 / NT, out, r, i;
    for (r = 0; r < 4; r++) for (out = [], i = 0; i <= NT; i++) {
      var h = i * dt, q = field(k, h, day), need = c.Q, tb, st = 0, dump = 0;
      if (q >= need) { tb = need; st = Math.min(q - need, (c.E - E) / dt); dump = q - need - st; }
      else { st = -Math.min(need - q, E / dt); tb = q - st; if (tb < 0.25 * need) { tb = 0; st = Math.min(q, (c.E - E) / dt); } }
      out.push({ h: h, q: q, st: st, dump: dump, P: tb * c.eta, Qt: tb, E: E, soc: E / c.E }); if (i < NT) E = Math.max(0, Math.min(c.E, E + st * dt));
    }
    out.gen = out.slice(0, NT).reduce(function (s, x) { return s + x.P * dt; }, 0); out.heat = out.slice(0, NT).reduce(function (s, x) { return s + x.q * dt; }, 0); out.lost = out.slice(0, NT).reduce(function (s, x) { return s + x.dump * dt; }, 0);
    return (memo[key] = out);
  };
  T.cspPhysics = function (v, k) {
    var h = Math.max(0, Math.min(24, +v)), a = T.cspDay(k), c = k === "tower" ? TWR : TRG, x = a[Math.min(NT, Math.round(h * NT / 24))], s = sun(h, DAY);
    return { h: h, el: s.el, dni: s.dni, rho: Math.max(-90, Math.min(90, s.rho)), cos: s.cos, q: x.q, st: x.st, dump: x.dump, P: x.P, Qt: x.Qt, soc: x.soc, E: x.E, left: x.E / c.Q, cool: x.Qt - x.P, night: s.el <= 0 };
  };
  T.cspSalt = function (E, a, b) { return E * 3.6e9 / (1443 * (b - a) + 0.086 * (b * b - a * a)) / 1000; };  // a tároló hőjéhez kellő só, tonna: cp = 1443 + 0,172 · T (J/kgK)
  T.CSP = { trough: TRG, tower: TWR, LAT: LAT, DAY: DAY, sun: sun, field: field };

  // ---------------------------------------------------------------- rajz (talajszint y = 330; balra a tükörmező, középen a két tartály, jobbra a gőzkörfolyamat)
  var G = 330, COL = [90, 230, 370], HEL = [40, 84, 128, 332, 376, 420], REC = [230, 116];
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function pipe(d, cls) { return '<path class="pip ' + (cls || "") + '" d="' + d + '"/>'; }
  function flow(id, d, cls) { return '<path class="air fl ' + (cls || "hot") + '" data-k="' + id + '" d="' + d + '"/>'; }
  // parabolavályú metszete a saját tengelyén: a csúcspont (0, 0), a cső a fókuszban, 30-cal fölötte
  function trough(x) {
    var ray = [-40, -24, 24, 40].map(function (a) { var y = -a * a / 120; return '<path class="air sun" d="M' + a + " -130 V" + y.toFixed(1) + ' L0 -30"/>'; }).join("");
    return '<path class="ln m" d="M' + (x - 9) + " " + G + " L" + x + " 266 L" + (x + 9) + " " + G + '"/><g transform="translate(' + x + ' 262)"><g data-k="col"><g class="rays">' + ray + '</g><path class="ln thin" d="M-30 -7.5 L0 9 L30 -7.5 M0 0 V-30"/><path class="mir" d="M-50 -20.8 Q0 20.8 50 -20.8"/><circle class="rcv" cx="0" cy="-30" r="4.5"/></g></g>';
  }
  function band(i) { return 566 + i * 68; }
  var BX = 668, BW = 326, BH = 46;
  function dayPanel(key) { // három sáv egymás alatt, közös időtengellyel: hő a mezőből, tároló, villamos teljesítmény
    var a = T.cspDay(key), c = key === "tower" ? TWR : TRG, x = function (h) { return (BX + BW * h / 24).toFixed(1); }, area = function (f, y0) { var d = "M" + x(0) + " " + y0; a.forEach(function (r, i) { if (i % 3 === 0) d += " L" + x(r.h) + " " + (y0 - BH * f(r)).toFixed(1); }); return d + " L" + x(24) + " " + y0 + " Z"; };
    var top = Math.max.apply(null, a.map(function (r) { return r.q; })), out = "";
    [[function (r) { return r.q / top; }, "b-q"], [function (r) { return r.soc; }, "b-s"], [function (r) { return r.P / c.P; }, "b-p"]].forEach(function (q, i) { var y = band(i) + BH + 14; out += '<path class="' + q[1] + '" d="' + area(q[0], y) + '"/><path class="ln thin" d="M' + BX + " " + y + " H" + (BX + BW) + '"/>'; });
    return '<g class="' + (key === "tower" ? "twr" : "trg") + '-only">' + out + mu(BX, band(0) + 9, tr("hő a tükrökből, legfeljebb " + nf(top, 0) + " MW", "heat from the mirrors, up to " + nf(top, 0) + " MW")) + mu(BX, band(1) + 9, tr("só a forró tartályban", "salt in the hot tank")) + mu(BX, band(2) + 9, tr("villamos teljesítmény, " + nf(c.P, 0) + " MW", "electric output, " + nf(c.P, 0) + " MW")) + "</g>";
  }
  function svg() {
    var s = "", i, sc = tr("hideg tartály", "cold tank"), sh = tr("forró tartály", "hot tank");
    s += '<path class="ground" d="M-600 ' + G + " H1800 V1000 H-600 Z" + '"/>';
    // Nap a pályáján
    var arc = ""; for (i = -90; i <= 90; i += 6) arc += (arc ? " L" : "M") + (230 + 205 * Math.sin(i * R)).toFixed(1) + " " + (262 - 205 * Math.cos(i * R)).toFixed(1);
    s += '<g data-p="sun"><path class="ln thin arc" d="' + arc + '"/><g data-k="sun"><circle class="glow" style="fill:#ffd166" cx="0" cy="0" r="22"/><circle cx="0" cy="0" r="13" fill="#ffd166"/></g></g>';
    // vályúk
    s += '<g data-p="field" class="trg-only">' + COL.map(trough).join("") + k(230, 352, tr("parabolavályúk", "parabolic troughs")) + "</g>";
    s += '<g data-p="near" class="trg-only">' + mu(0, 0, tr("cső, benne olaj", "tube with oil"), "", "tl") + mu(262, 278, tr("parabolatükör", "parabolic mirror")) + "</g>";
    // torony és tükrök
    s += '<g data-p="tow" class="twr-only"><path class="w" d="M221 ' + G + " L224 134 H236 L239 " + G + ' Z"/><path class="w o" d="M216 100 H244 V134 H216 Z"/><path class="hotln" d="M221 104 V130 M225.5 104 V130 M230 104 V130 M234.5 104 V130 M239 104 V130"/>' + mu(252, 112, tr("hőelnyelő", "receiver")) + "</g>";
    s += '<g data-p="field" class="twr-only"><g class="rays">' + HEL.map(function (x, j) { return '<path class="air sun" data-ray="' + j + '" d="M' + x + ' 296 L230 116"/>'; }).join("") + "</g>" + HEL.map(function (x, j) { return '<path class="ln m" d="M' + x + " " + G + " V298" + '"/><g transform="translate(' + x + ' 296)"><path class="mir" data-hel="' + j + '" d="M-17 0 H17"/></g>'; }).join("") + k(230, 352, tr("napkövető tükrök", "sun-tracking mirrors")) + "</g>";
    // csövek: olajkör (vályú), sókör (torony)
    s += '<g data-p="oil" class="trg-only">' + pipe("M90 232 H448 V160 H793 V232 M605 160 V190") + pipe("M793 328 V366 H62 V232 H90 M605 222 V366", "cold") + flow("oilf", "M90 232 H448 V160 H793 V232") + flow("oilc", "M605 160 V190") + flow("oild", "M605 190 V160 H793 V232") + flow("oilr", "M793 328 V366 H62 V232", "warm") + flow("oilc", "M605 222 V366", "warm") + flow("oild", "M605 366 V222", "warm") + mu(690, 152, tr("forró olaj", "hot oil")) + "</g>";
    s += '<g data-p="oil" class="twr-only">' + pipe("M237 134 V346 H474 V214 H665 V244") + pipe("M545 326 V358 H223 V134", "cold") + flow("up", "M545 326 V358 H223 V134", "warm") + flow("dn", "M237 134 V346 H474 V214 H665 V244") + mu(484, 206, tr("forró só", "hot salt")) + "</g>";
    // hőcserélő az olaj és a só között
    s += '<g data-p="hx" class="trg-only">' + pipe("M545 244 V206 H580") + pipe("M630 206 H665 V244") + '<rect class="w" x="580" y="190" width="50" height="32" rx="4"/><path class="ln thin" d="M586 206 l6 -8 l8 16 l8 -16 l8 16 l6 -8"/>' + flow("sch", "M545 244 V206 H580", "warm") + flow("sch", "M630 206 H665 V244") + flow("sdi", "M665 244 V206 H630") + flow("sdi", "M580 206 H545 V244", "warm") + mu(612, 182, tr("hőcserélő", "heat exchanger")) + "</g>";
    // két tartály
    s += '<g data-p="tank">' + [[500, "cold"], [620, "hot"]].map(function (q) { return '<rect class="w o" x="' + q[0] + '" y="244" width="90" height="86" rx="5"/><rect class="slt ' + q[1] + '" data-k="lv-' + q[1] + '" x="' + (q[0] + 4) + '" y="250" width="82" height="76" rx="2"/><path class="ln thin" d="M' + q[0] + " 256 H" + (q[0] + 90) + '"/>'; }).join("") + k(545, 280, sc) + k(665, 280, sh) + k(545, 296, "", "middle", "tc") + k(665, 296, "", "middle", "th") + "</g>";
    // a só útja a gőzfejlesztőhöz a tornyos változatnál
    s += '<g data-p="salt" class="twr-only">' + pipe("M710 318 H744 V262 H770") + pipe("M793 328 V372 H526 V330", "cold") + flow("sg", "M710 318 H744 V262 H770") + flow("sr", "M793 328 V372 H526 V330", "warm") + "</g>";
    // gőzfejlesztő, turbina, generátor
    s += '<g data-p="boil"><rect class="w o" x="770" y="232" width="46" height="96" rx="8"/><path class="ln thin" d="M776 300 q5 -7 11 0 t11 0 t11 0 M776 286 q5 -7 11 0 t11 0 t11 0"/>' + mu(822, 252, tr("gőzfejlesztő", "steam generator")) + "</g>";
    s += '<g data-p="stm">' + pipe("M806 232 V200 H862", "stp") + flow("st", "M806 232 V200 H862", "stm") + pipe("M898 246 V262", "stp") + flow("ex", "M898 246 V262", "stm") + pipe("M866 288 H842 V312 H816", "wt") + flow("fw", "M866 288 H842 V312 H816", "wat") + "</g>";
    s += '<g data-p="turb"><path class="w" d="M862 204 L934 184 V246 L862 226 Z"/><g class="rot" data-k="rot"><path class="ln thin" d="M876 202 V228 M890 198 V232 M904 194 V236 M918 190 V240"/></g>' + mu(898, 176, tr("turbina", "turbine"), "middle") + "</g>";
    s += '<g data-p="gen" class="e"><path class="ln m" d="M934 215 H950"/><rect class="w" x="950" y="194" width="52" height="42" rx="4"/><circle class="ln" cx="976" cy="215" r="12"/><path class="ln" d="M970 215 q3 -7 6 0 t6 0"/>' + k(976, 186, "", "middle", "pw") + "</g>";
    s += '<g data-p="cond"><rect class="w o" x="866" y="262" width="66" height="36" rx="6"/><path class="ln thin" d="M872 274 H926 M872 282 H926 M872 290 H926"/>' + mu(899, 314, tr("kondenzátor", "condenser"), "middle") + "</g>";
    s += '<g data-p="cool">' + pipe("M932 272 H1012", "wt") + pipe("M932 290 H1012", "wt") + flow("cw", "M932 272 H1012", "cw") + flow("cb", "M1012 290 H932", "cw") + '<path class="w o" d="M1012 ' + G + " L1018 262 H1072 L1078 " + G + ' Z"/><path class="ln" d="M1028 262 V254 H1062 V262"/>' + flow("vp", "M1036 252 C1030 226 1046 214 1038 184", "vap") + flow("vq", "M1052 252 C1058 230 1044 214 1056 188", "vap") + mu(1045, 352, tr("hűtőtorony", "cooling tower"), "middle") + "</g>";
    s += '<g data-p="grid" class="e"><path class="elb" d="M1002 215 H1096 V206 H1140"/><path class="el" data-k="el" d="M1002 215 H1096 V206 H1140"/><path class="w t" style="fill:none" d="M1128 ' + G + " L1138 192 H1142 L1152 " + G + '"/><path class="ln" d="M1108 206 H1172 M1116 222 H1164 M1133 290 L1146 236 M1147 290 L1134 236"/>' + mu(1140, 184, tr("hálózat", "grid"), "middle") + "</g>";
    // nagyított részlet: vákuumcső (vályú), illetve a hőelnyelő csövei (torony)
    s += '<g data-p="tube"><rect class="pnl" x="200" y="556" width="370" height="222" rx="10"/><g class="trg-only"><rect class="gls" x="222" y="618" width="326" height="92" rx="10"/><rect class="stl" x="222" y="644" width="326" height="40"/><path class="air hot" style="stroke-width:3" d="M226 658 H546 M226 670 H546"/><path class="air sun" d="M250 764 L276 690 M306 770 L326 690 M362 770 L376 690 M418 770 L428 690 M476 770 L480 690 M530 764 L528 690"/>' +
      mu(385, 608, tr("üvegcső, körben vákuum", "glass tube with a vacuum inside"), "middle") + mu(385, 638, tr("acélcső, benne olaj", "steel tube with oil"), "middle") + k(228, 580, "293 °C") .replace('text-anchor="middle"', 'text-anchor="start"') + k(542, 580, "393 °C", "end") + '<path class="ln" d="M300 576 H474 M466 571 L474 576 L466 581"/></g>';
    s += '<g class="twr-only">' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (j) { return '<rect class="stl" x="' + (246 + j * 36) + '" y="598" width="26" height="130" rx="4"/>'; }).join("") + '<path class="air hot" style="stroke-width:3" d="M259 740 V590 H295 V738 H331 V590 H367 V738 H403 V590 H439 V738 H475 V590 H511 V740"/><path class="air sun" d="M214 640 H244 M214 670 H244 M214 700 H244 M556 640 H526 M556 670 H526 M556 700 H526"/>' + k(259, 758, "290 °C") + k(511, 758, "565 °C") + mu(385, 580, tr("csövek, bennük olvadt só", "tubes with molten salt"), "middle") + "</g></g>";
    // napi görbék
    s += '<g data-p="day"><rect class="pnl" x="630" y="548" width="390" height="236" rx="10"/>' + dayPanel("trough") + dayPanel("tower") + [0, 6, 12, 18, 24].map(function (h) { return mu(BX + BW * h / 24, 776, h + (h === 24 ? tr(" h", " h") : ""), "middle"); }).join("") + '<path class="cur" data-k="cur" d="M0 572 V762"/></g>';
    return s + mu(1130, 700, tr("Nem méretarányos rajz.", "Not to scale."), "middle");
  }
  var CAM = { all: [-40, 26, 1250, 775], field: [-20, 40, 510, 316.2], col: [115, 140, 230, 142.6], tube: [190, 548, 390, 241.8], hx: [440, 95, 480, 297.6], tank: [470, 168, 300, 186], turb: [750, 150, 300, 186], cool: [840, 160, 330, 204.6], day: [620, 545, 410, 254.2] };

  // ---------------------------------------------------------------- lépések
  function clock(h) { var m = Math.round(h * 60); return (m / 60 < 10 ? "0" : "") + Math.floor(m / 60) + ":" + (m % 60 < 10 ? "0" : "") + m % 60; }
  function runs(a) { return a.slice(0, NT).filter(function (x) { return x.P > 0; }).length * 24 / NT; }
  function steps(st) {
    var w = st.variant === "tower", c = w ? TWR : TRG, p = T.cspPhysics(st.v, st.variant), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, at = clock(p.h), sum = T.cspDay(st.variant), win = T.cspDay(st.variant, 355);
    var dark = tr("Most <b>" + at + "</b> van, a Nap a látóhatár alatt.", "It is <b>" + at + "</b> and the Sun is below the horizon.");
    return [
      { id: "sun", cam: "field", on: ["sun", "field", "tow"], set: 10,
        kick: tr("A napfény", "Sunlight"), title: tr("Tükrökkel gyűjtött napfény, amelyből hő lesz", "Sunlight gathered by mirrors becomes heat"),
        text: tr("<p>A naphőerőmű nem napelem. Tükrökkel egy vékony helyre gyűjti a fényt, és az ott keletkező <b>hővel</b> hajt gőzturbinát.</p><p>A tükör csak a <b>közvetlen</b> napfényt tudja összegyűjteni, a felhőn átszűrődő fényt nem. Ezért épültek ilyen erőművek Dél-Spanyolországban.</p>",
          "<p>A solar thermal plant has no solar panels. Mirrors gather the light into a narrow spot, and the <b>heat</b> produced there drives a steam turbine.</p><p>A mirror can only gather <b>direct</b> sunlight, not light scattered by clouds. This is why such plants were built in southern Spain.</p>"),
        calc: p.night ? dark : tr("<b>" + at + "</b>: a Nap " + nf(p.el, 0) + "° magasan áll, a közvetlen sugárzás <b>" + nf(p.dni, 0) + " W/m²</b>.", "<b>" + at + "</b>: the Sun stands " + nf(p.el, 0) + "° high and direct radiation is <b>" + nf(p.dni, 0) + " W/m²</b>.") + small("Számolt érték: derült júniusi nap, 37° északi szélesség, valódi napidő (délben delel a Nap).", "Calculated: a clear day in June, 37° north, true solar time (the Sun is highest at noon).") },
      { id: "mir", cam: w ? "field" : "col", on: ["field", "sun", "tow", "near"], set: w ? 15 : 9,
        kick: tr("A tükör", "The mirror"), title: w ? tr("Több ezer tükör, egyetlen célpont", "Thousands of mirrors, a single target") : tr("A vályú egész nap a Nap felé fordul", "The trough turns towards the Sun all day"),
        text: w ? tr("<p>A toronyt napkövető tükrök, <b>heliosztátok</b> veszik körül. Mindegyik két tengely körül forog, és pontosan úgy áll, hogy a fény a torony tetejére essen.</p><p>Minél messzebb van egy tükör, annál pontosabban kell céloznia. Erős szélben vízszintesbe fordítják őket.</p>",
            "<p>The tower is surrounded by sun-tracking mirrors, the <b>heliostats</b>. Each turns around two axes and is set exactly so that its light hits the top of the tower.</p><p>The farther a mirror stands, the more precisely it has to aim. In strong wind they are laid flat.</p>")
          : tr("<p>A <b>parabola</b> alakú tükör a vele szemben érkező fényt egyetlen vonalba gyűjti. Ebben a vonalban fut egy cső.</p><p>A sorok észak–déli irányban állnak, és egy tengely körül követik a Napot keletről nyugatra. Reggel és este a sorok egymásra árnyékot vetnek.</p>",
            "<p>A <b>parabolic</b> mirror gathers the light arriving head-on into a single line. A tube runs along this line.</p><p>The rows point north–south and follow the Sun from east to west around one axis. In the morning and evening the rows shade each other.</p>"),
        calc: (p.night ? dark : tr("<b>" + at + "</b>: a " + (w ? "2650 tükör" : "tükrök") + " együtt <b>" + nf(p.q, 0) + " MW</b> hasznosítható hőt " + (w ? "ad" : "adnak") + ".", "<b>" + at + "</b>: the " + (w ? "2,650 mirrors" : "mirrors") + " together give <b>" + nf(p.q, 0) + " MW</b> of usable heat.")) +
          small(w ? "2650 darab, egyenként 115 m². A hőelnyelő 120 MW-ot bír, ezért délben a tükrök egy részét félrefordítják." : "Összesen 510 120 m² tükör, ez mintegy 70 futballpálya.", w ? "2,650 pieces of 115 m² each. The receiver can take 120 MW, so around noon some mirrors are turned away." : "510,120 m² of mirrors in total, about 70 football pitches.") },
      { id: "tube", cam: "tube", on: ["tube"], set: 12,
        kick: tr("A hőelnyelő", "The receiver"), title: w ? tr("A torony tetején olvadt só kering", "Molten salt circulates at the top of the tower") : tr("Forró olaj egy vákuumos üvegcsőben", "Hot oil inside a vacuum glass tube"),
        text: w ? tr("<p>A tükrök fénye sötét csövekre esik. Bennük olvadt <b>só</b> folyik: 290 °C-on érkezik, és 565 °C-on megy tovább.</p><p>A só maga a hőhordozó és a tároló is, ezért nem kell külön hőcserélő. A magasabb hőmérséklet jobb hatásfokot ad.</p>",
            "<p>The light of the mirrors falls on dark tubes. Molten <b>salt</b> flows inside them: it arrives at 290 °C and leaves at 565 °C.</p><p>The salt is both the heat carrier and the store, so no separate heat exchanger is needed. The higher temperature gives a better efficiency.</p>")
          : tr("<p>A csőben hőálló <b>olaj</b> kering, amely a soron végigfutva 293 °C-ról 393 °C-ra melegszik. Ennél forróbb nem lehet, mert elbomlana.</p><p>Az acélcsövet üvegcső veszi körül, köztük <b>vákuum</b> van, mint a termoszban. Így kevés hő szökik el.</p>",
            "<p>Heat-resistant <b>oil</b> circulates in the tube and warms from 293 °C to 393 °C along the row. It cannot be hotter, because it would break down.</p><p>The steel tube is surrounded by a glass tube with a <b>vacuum</b> in between, like in a thermos flask. This way little heat escapes.</p>"),
        calc: tr("A cső hővesztesége a példában <b>" + c.loss + " MW</b>, " + (p.q > 0 ? "most " + nf(p.q, 0) + " MW hasznosul." : "most nem érkezik hő."), "The heat loss of the tubes is <b>" + c.loss + " MW</b> in this example; " + (p.q > 0 ? nf(p.q, 0) + " MW is used now." : "no heat is arriving now.")) + small("Kerekített példaérték; a valódi veszteség a hőmérséklettel nő.", "Rounded example value; the real loss grows with temperature.") },
      { id: "path", cam: "hx", on: w ? ["oil", "tank", "salt", "boil"] : ["oil", "hx", "tank", "boil"], inset: "bal", set: 12,
        kick: tr("A hő útja", "The path of the heat"), title: tr("Délben több hő jön, mint amennyi a turbinának kell", "At noon more heat arrives than the turbine needs"),
        text: w ? tr("<p>A felmelegített só a forró tartályba folyik. Onnan annyit visznek a gőzfejlesztőbe, amennyi a turbinának éppen kell.</p><p>A lehűlt só a hideg tartályba kerül, és kezdődik elölről. A termelés így <b>nem a Naptól függ</b>, hanem a tartálytól.</p>",
            "<p>The heated salt flows into the hot tank. From there as much is taken to the steam generator as the turbine needs.</p><p>The cooled salt goes to the cold tank and the cycle starts again. Generation therefore depends <b>not on the Sun</b> but on the tank.</p>")
          : tr("<p>A forró olaj egy része rögtön gőzt fejleszt. A többi egy <b>hőcserélőn</b> át a sónak adja a hőjét: a só a hideg tartályból a forróba folyik.</p><p>Éjjel ugyanez visszafelé megy: a só melegíti az olajat, az olaj pedig a gőzt.</p>",
            "<p>Part of the hot oil raises steam straight away. The rest passes its heat to the salt in a <b>heat exchanger</b>: the salt flows from the cold tank to the hot one.</p><p>At night the same happens in reverse: the salt heats the oil, and the oil raises the steam.</p>"),
        calc: tr("<b>" + at + "</b>: a mezőből " + nf(p.q, 0) + " MW hő jön, a turbina " + nf(p.Qt, 0) + " MW-ot használ, a tárolóba" + (p.st < -0.5 ? "ból <b>" + nf(-p.st, 0) + " MW</b> jön ki." : " <b>" + nf(Math.max(0, p.st), 0) + " MW</b> megy."), "<b>" + at + "</b>: the field gives " + nf(p.q, 0) + " MW of heat, the turbine uses " + nf(p.Qt, 0) + " MW and <b>" + nf(Math.abs(p.st), 0) + " MW</b> " + (p.st < -0.5 ? "comes out of" : "goes into") + " the store.") +
          (p.dump > 1 ? small("A tároló tele van, ezért " + nf(p.dump, 0) + " MW-nyi tükröt elfordítanak.", "The store is full, so mirrors worth " + nf(p.dump, 0) + " MW are turned away.") : small("A turbina teljes teljesítményen " + nf(c.Q, 0) + " MW hőt vesz fel.", "At full power the turbine takes " + nf(c.Q, 0) + " MW of heat.")) },
      { id: "tank", cam: "tank", on: ["tank", "hx"], set: 18,
        kick: tr("A tároló", "The store"), title: tr("Olvadt só, két hatalmas tartályban", "Molten salt in two huge tanks"),
        text: tr("<p>A <b>só</b> nátrium-nitrát és kálium-nitrát keveréke. Olcsó, nem ég, és légköri nyomáson is folyékony marad ezen a hőmérsékleten.</p><p>Hidegen viszont megszilárdul: kb. 240 °C alatt kezd dermedni. Ezért a csöveket fűteni kell, és a hideg tartály is forróbb, mint egy sütő.</p>",
          "<p>The <b>salt</b> is a mixture of sodium nitrate and potassium nitrate. It is cheap, does not burn and stays liquid at atmospheric pressure at these temperatures.</p><p>But it solidifies when cold: it starts to freeze below about 240 °C. The pipes therefore need heating, and even the cold tank is hotter than an oven.</p>"),
        calc: tr("<b>" + at + "</b>: a tároló <b>" + nf(100 * p.soc, 0) + "\u00a0%</b>-ig van töltve. Ez a turbinának <b>" + nf(p.left, 1) + " óra</b> teljes teljesítményen.", "<b>" + at + "</b>: the store is <b>" + nf(100 * p.soc, 0) + "%</b> full. That is <b>" + nf(p.left, 1) + " hours</b> for the turbine at full power.") +
          small(w ? nf(c.E, 0) + " MWh hő, számítva kb. " + nf(Math.round(c.m / 100) * 100, 0) + " tonna só." : "1010 MWh hő, 28 500 tonna só, két tartály, egyenként 36 m átmérő és 14 m magasság. A közölt tárolási idő 7,5 óra.", w ? nf(c.E, 0) + " MWh of heat, about " + nf(Math.round(c.m / 100) * 100, 0) + " tonnes of salt by calculation." : "1,010 MWh of heat, 28,500 tonnes of salt, two tanks, each 36 m wide and 14 m high. The published storage time is 7.5 hours.") },
      { id: "turb", cam: "turb", on: ["boil", "stm", "turb", "gen", "cond"], el: true, set: 18,
        kick: tr("Gőz és turbina", "Steam and turbine"), title: tr("Innen már olyan, mint bármelyik hőerőmű", "From here it is like any thermal plant"),
        text: tr("<p>A hő vizet forral, a <b>gőz</b> turbinát hajt, a turbina pedig generátort. A gép maga forog a hálózat ütemében.</p><p>Ezért <b>tehetetlenséget</b> is ad a hálózatnak, amit a napelem és az akkumulátor magától nem tud.</p>",
          "<p>The heat boils water, the <b>steam</b> drives a turbine and the turbine drives a generator. The machine itself turns in step with the grid.</p><p>It therefore also provides <b>inertia</b>, which solar panels and batteries do not give by themselves.</p>"),
        calc: p.P > 0 ? tr("<b>" + at + "</b>: " + nf(p.Qt, 0) + " MW hőből <b>" + nf(p.P, 1) + " MW</b> villamos teljesítmény lesz.", "<b>" + at + "</b>: " + nf(p.Qt, 0) + " MW of heat becomes <b>" + nf(p.P, 1) + " MW</b> of electric output.") + small("A turbina hatásfoka " + nf(100 * c.eta, w ? 0 : 1) + " %" + (w ? ", a forróbb gőz miatt valamivel jobb (példaérték)." : "."), "Turbine efficiency " + nf(100 * c.eta, w ? 0 : 1) + "%" + (w ? ", slightly better because of the hotter steam (example value)." : "."))
          : tr("<b>" + at + "</b>: a tároló kiürült, a turbina <b>áll</b>, és a reggelt várja.", "<b>" + at + "</b>: the store is empty; the turbine <b>stands still</b> and waits for the morning.") },
      { id: "cool", cam: "cool", on: ["cool", "cond", "turb"], set: 14,
        kick: tr("Hűtés", "Cooling"), title: tr("A hő nagyobb része itt távozik", "Most of the heat leaves here"),
        text: tr("<p>A turbinából kilépő gőzt le kell hűteni, hogy újra víz legyen. Ehhez a <b>hűtőtorony</b> vizet párologtat el.</p><p>Ez gond, mert ezek az erőművek éppen a legszárazabb vidékeken állnak. A száraz, levegős hűtés vizet takarít meg, de rontja a hatásfokot.</p>",
          "<p>The steam leaving the turbine has to be cooled to become water again. The <b>cooling tower</b> evaporates water for this.</p><p>That is a problem, because these plants stand in the driest regions. Dry air cooling saves water but lowers the efficiency.</p>"),
        calc: p.P > 0 ? tr("<b>" + at + "</b>: <b>" + nf(p.cool, 0) + " MW</b> hő távozik a hűtésen át, " + nf(p.P, 0) + " MW lesz villamos energia.", "<b>" + at + "</b>: <b>" + nf(p.cool, 0) + " MW</b> of heat leaves through the cooling, " + nf(p.P, 0) + " MW becomes electricity.") : tr("<b>" + at + "</b>: a turbina áll, hűteni sem kell.", "<b>" + at + "</b>: the turbine stands still, so no cooling is needed.") },
      { id: "night", cam: "day", on: ["day"], set: 22,
        kick: tr("Éjszaka", "Night"), title: w ? tr("Nyáron egész éjjel termel", "In summer it generates all night") : tr("Napnyugta után órákig termel tovább", "It keeps generating for hours after sunset"),
        text: tr("<p>Ez a naphőerőmű legnagyobb előnye: a <b>hő olcsón tárolható</b>, ezért este is van miből termelni, amikor a napelemek már nem adnak energiát.</p><p>A felső görbe a tükrök hője, a középső a tároló, az alsó a termelés. Húzd a csúszkát végig a napon.</p>",
          "<p>This is the greatest strength of a solar thermal plant: <b>heat is cheap to store</b>, so it can still generate in the evening, when solar panels no longer produce.</p><p>The upper curve is the heat of the mirrors, the middle one the store, the lower one the output. Drag the slider through the day.</p>"),
        calc: tr("Ezen a napon <b>" + nf(sum.gen, 0) + " MWh</b>-t termel, " + (runs(sum) > 23.9 ? "megállás nélkül." : nf(runs(sum), 0) + " órán át."), "On this day it generates <b>" + nf(sum.gen, 0) + " MWh</b>, " + (runs(sum) > 23.9 ? "without a stop." : "running for " + nf(runs(sum), 0) + " hours.")) + small("Derült decemberi napon csak " + nf(win.gen, 0) + " MWh-t, " + nf(runs(win), 0) + " órán át. Számolt értékek.", "On a clear day in December only " + nf(win.gen, 0) + " MWh, for " + nf(runs(win), 0) + " hours. Calculated values.") }
    ];
  }

  function balInset(st) {
    var p = T.cspPhysics(st.v, st.variant), top = st.variant === "tower" ? 130 : 320, rows = [[tr("tükrökből", "from mirrors"), p.q], [tr("turbinába", "to turbine"), p.Qt], [p.st < -0.5 ? tr("tárolóból", "from store") : tr("tárolóba", "into store"), Math.abs(p.st)]].concat(p.dump > 1 ? [[tr("elengedve", "let go"), p.dump]] : []), F = ' font-size="10" font-family="inherit"';
    return "<h4>" + tr("Hő most, MW", "Heat now, MW") + '</h4><svg viewBox="0 0 250 ' + 96 + '">' + rows.map(function (r, i) { var y = 2 + i * 24, b = 120 * r[1] / top; return '<text x="0" y="' + (y + 13) + '" fill="#a3b6b1"' + F + ">" + r[0] + '</text><rect x="74" y="' + y + '" width="' + Math.max(1, b).toFixed(1) + '" height="16" rx="3" fill="#ff9f6b"/><text x="' + (80 + b).toFixed(1) + '" y="' + (y + 12) + '" fill="#e9f1ee"' + F + ">" + nf(r[1], 0) + "</text>"; }).join("") + "</svg>";
  }

  function apply(st, c) {
    var p = T.cspPhysics(st.v, st.variant), w = st.variant === "tower", q = w ? TWR : TRG, el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, on = function (id, v) { each(id, function (e) { e.classList.toggle("off", !v); }); };
    var a = p.rho * R, sx = 230 + 205 * Math.sin(a), sy = 262 - 205 * Math.cos(a);
    el.classList.toggle("night", p.night); each("sun", function (e) { e.setAttribute("transform", "translate(" + sx.toFixed(1) + " " + sy.toFixed(1) + ")"); });
    each("col", function (e) { e.setAttribute("transform", "rotate(" + (p.night ? 0 : Math.max(-80, Math.min(80, p.rho))).toFixed(1) + ")"); });
    var ta = p.night ? 0 : Math.max(-80, Math.min(80, p.rho)) * R; each("tl", function (e) { e.setAttribute("text-anchor", ta < 0 ? "end" : "start"); e.setAttribute("x", (230 + (ta < 0 ? -9 : 9) + 30 * Math.sin(ta)).toFixed(1)); e.setAttribute("y", (265 - 30 * Math.cos(ta)).toFixed(1)); });   // a felirat a Nap felőli oldalon, a tükörtől távol
    HEL.forEach(function (x, i) { // a tükör a Nap és a hőelnyelő irányának szögfelezőjére merőleges
      var b = Math.atan2(REC[0] - x, 296 - REC[1]), n = p.night ? 0 : (a + b) / 2, m = el.querySelector('[data-hel="' + i + '"]'), r = el.querySelector('[data-ray="' + i + '"]');
      m.setAttribute("transform", "rotate(" + (n / R).toFixed(1) + ")"); r.setAttribute("d", "M" + (x + 110 * Math.sin(a)).toFixed(1) + " " + (296 - 110 * Math.cos(a)).toFixed(1) + " L" + x + " 296 L" + (REC[0] + (x < REC[0] ? -14 : 14)) + " " + REC[1]);
    });
    var hot = 6 + 64 * p.soc, cold = 6 + 64 * (1 - p.soc); each("lv-hot", function (e) { e.setAttribute("y", (326 - hot).toFixed(1)); e.setAttribute("height", hot.toFixed(1)); }); each("lv-cold", function (e) { e.setAttribute("y", (326 - cold).toFixed(1)); e.setAttribute("height", cold.toFixed(1)); });
    each("tc", function (e) { e.textContent = q.Tc + " °C"; }); each("th", function (e) { e.textContent = q.Th + " °C"; }); each("pw", function (e) { e.textContent = p.P > 0 ? nf(p.P, 0) + " MW" : tr("áll", "stopped"); });
    var run = p.P > 0, ch = p.st > 0.5, di = p.st < -0.5; on("oilf", p.q > 1); on("oilr", run); on("oilc", ch); on("oild", di); on("sch", ch); on("sdi", di); on("up", p.q > 1); on("dn", p.q > 1); on("sg", run); on("sr", run); ["st", "ex", "fw", "cw", "cb", "vp", "vq"].forEach(function (id) { on(id, run); });
    each("el", function (e) { e.style.display = run ? "" : "none"; }); each("rot", function (e) { e.style.opacity = run ? 1 : 0.4; }); each("cur", function (e) { e.setAttribute("d", "M" + (BX + BW * p.h / 24).toFixed(1) + " 562 V762"); });
  }

  T.register("csp", {
    camBase: 880, cam: CAM, svg: svg, steps: steps, apply: apply,
    variants: [{ id: "trough", hu: "Parabolavályú", en: "Parabolic trough" }, { id: "tower", hu: "Torony", en: "Tower" }], variantsLabel: { hu: "Tükörmező", en: "Mirror field" },
    param: { min: 0, max: 24, step: 0.25, def: 10, hu: "Napszak", en: "Time of day", fmt: clock },
    insets: [{ id: "bal", pos: "l", w: 236, dyn: true, html: balInset }],
    aria: function () { return tr("Sóolvadékos naphőerőmű animált rajza a tükrökkel, a két tartállyal és a gőzturbinával, lépésenként nagyítva", "Animated drawing of a solar thermal plant with its mirrors, two molten-salt tanks and steam turbine, zoomed step by step"); },
    src: function (st) { return tr("Szemléltető példa: a vályús az Andasol, a tornyos a Gemasolar közölt adataival. A napi görbék számolt értékek egy derült napra, nem mérések.", "Illustrative example: the trough version uses published data of Andasol, the tower version those of Gemasolar. The daily curves are calculated for a clear day, not measured."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
