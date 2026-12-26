/* EuroPhase – vezetett jelenet: tározós vízerőmű két turbinafajtával (E22), a GFTour nyilvántartásába regisztrálva.
   francis: közepes esés, sok víz (Svartisen mintájára); pelton: nagyon nagy esés, kevés víz (Bieudron mintájára).
   A csúszka a vízhozam. A fizika tiszta függvény (GFTour.hydroresPhysics); a rajz szemléltető, nem egy konkrét erőmű rajza. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika: H nettó esés (m), Hb teljes esés (m), Q vízhozam (m³/s), P teljesítmény (MW), pp póluspárok, V tározó (m³), lo legkisebb vízhozam aránya
  // e: hatásfokgörbe a vízhozam arányában; a 10–30 %-os pontok egyetemi táblázatból, a többi feltevés, a végpont a közölt P, Q és H hányadosa
  var RG = 9810, D = {
    francis: { H: 543, Hb: 585, Q: 70, P: 350, pp: 9, V: 3506e6, lo: 0.3, e: [[0.3, 0.77], [0.4, 0.84], [0.5, 0.885], [0.6, 0.915], [0.7, 0.938], [0.8, 0.951], [0.87, 0.954], [1, 0]] },
    pelton: { H: 1869, Hb: 1883, Q: 25, P: 423, pp: 7, V: 400e6, lo: 0.1, jets: 5, e: [[0.1, 0.78], [0.2, 0.86], [0.3, 0.88], [0.5, 0.91], [0.7, 0.925], [0.85, 0.928], [1, 0]] }
  }, KEYS = ["francis", "pelton"], KU = 0.47, RIVER = { H: 9, e: 0.9 };                     // KU: a kanál és a sugár sebességének aránya (feltevés); RIVER: a folyami erőmű példagépe
  KEYS.forEach(function (k) { var d = D[k]; d.full = d.P * 1e6 / (RG * d.Q * d.H); d.e[d.e.length - 1][1] = d.full; d.n = 3000 / d.pp; });
  function lerp(pts, x) { var i; for (i = 1; i < pts.length; i++) if (x <= pts[i][0]) return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); return pts[pts.length - 1][1]; }
  T.hydroresPhysics = function (v, k) {
    k = k === "pelton" ? k : "francis"; var d = D[k], q = Math.max(0, Math.min(1, (+v || 0) / 100)), off = q < d.lo - 1e-9, Q = off ? 0 : q * d.Q, eta = off ? 0 : lerp(d.e, q), hyd = RG * Q * d.H / 1e6;
    var c = Math.sqrt(2 * 9.81 * d.H), jets = d.jets && !off ? Math.max(1, Math.min(d.jets, Math.ceil(q * d.jets - 1e-9))) : 0, u = KU * c;
    return { off: off, q: q, Q: Q, eta: eta, hyd: hyd, P: eta * hyd, loss: hyd * (1 - eta), bar: RG * d.Hb / 1e5, rpm: off ? 0 : d.n, hz: off ? 0 : d.n * d.pp / 60, m3: off ? null : 3.6e6 / (RG * d.H * eta),
      days: d.V / d.Q / 86400, c: c, u: u, dia: 60 * u / (Math.PI * d.n), jets: jets, needle: jets ? q * d.jets / jets : 0, dj: jets ? Math.sqrt(4 * Q / jets / (Math.PI * c)) : 0 };
  };
  T.HYDRORES = { D: D, KU: KU, RIVER: RIVER, riverM3: 3.6e6 / (RG * RIVER.H * RIVER.e) };

  // ---------------------------------------------------------------- rajz: balra fent a tó, a hegyen át a nyomócső, jobbra lent a gépterem; alatta három ábra
  var CX = 690, PCX = 290, PCY = 798, PY = 640, KY = 976;
  function mu(x, y, t, a, c) { return '<text x="' + x + '" y="' + y + '" class="mu' + (c ? " " + c : "") + '" text-anchor="' + (a || "middle") + '">' + t + "</text>"; }
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mz(x, y, t, a) { return mu(x, y, t, a, "z0"); }                                    // az áttekintő képen elhagyható felirat
  function two(f, p) { return '<g class="fcs-only">' + f + '</g><g class="plt-only">' + p + "</g>"; }
  function flow(d) { return '<path class="air fl" data-k="fl" d="' + d + '"/>'; }
  function side(x, y, n, d) { var s = "", i; for (i = 0; i < n; i++) s += '<g class="bsx" style="--ph:' + (-i / n).toFixed(3) + ";transform-origin:" + x + "px " + y + 'px"><g transform="translate(' + x + " " + y + ')"><path class="w bw" d="' + d + '"/></g></g>'; return '<g class="rot" data-k="rot">' + s + "</g>"; }
  function pylon(x, b, h) { var t = b - h; return '<path class="w t" style="fill:none" d="M' + (x - 13) + " " + b + " L" + (x - 3) + " " + t + " H" + (x + 3) + " L" + (x + 13) + " " + b + '"/><path class="ln" d="M' + (x - 30) + " " + (t + 16) + " H" + (x + 30) + " M" + (x - 24) + " " + (t + 34) + " H" + (x + 24) + " M" + (x - 9) + " " + (b - 50) + " L" + (x + 5) + " " + (b - 110) + " M" + (x + 9) + " " + (b - 50) + " L" + (x - 5) + " " + (b - 110) + '"/>'; }
  function wire(d) { return '<path class="elb" d="' + d + '"/><path class="el" data-k="el" d="' + d + '"/>'; }
  function polar(r, a) { return [(PCX + r * Math.cos(a)).toFixed(1), (PCY + r * Math.sin(a)).toFixed(1)]; }

  // Francis felülnézetben: a csigaház szűkül, a vezetőlapátok elfordulnak, a járókerék az óramutató járásával forog
  function francisPlan() {
    var i, a, s = "", R = function (f) { return 100 + 44 * (1 - f); }, out = [], mid = [];
    for (i = 0; i <= 48; i++) { a = -Math.PI / 2 + i * Math.PI / 24; out.push(polar(R(i / 48), a).join(" ")); if (i < 40) mid.push(polar((R(i / 48) + 96) / 2, a).join(" ")); }
    s += '<path class="wtr" d="M40 ' + (PCY - 144) + " H" + PCX + " L" + out.join(" L") + " L" + PCX + " " + (PCY - 98) + ' H40 Z"/>' + flow("M40 " + (PCY - 121) + " H" + PCX + " L" + mid.join(" L"));
    for (i = 0; i < 8; i++) { a = i * Math.PI / 4; s += flow("M" + polar(98, a).join(" ") + " Q" + polar(84, a + 0.5).join(" ") + " " + polar(66, a + 0.72).join(" ")); }
    for (i = 0; i < 16; i++) { a = i * Math.PI / 8; s += '<g transform="translate(' + polar(82, a).join(" ") + ") rotate(" + (i * 22.5).toFixed(1) + ')"><path class="ln m" data-k="gv" d="M0 -16 V16"/></g>'; }
    s += '<circle class="w" cx="' + PCX + '" cy="' + PCY + '" r="60"/><g class="spin rot" data-k="rot" style="transform-origin:' + PCX + "px " + PCY + 'px">';
    for (i = 0; i < 13; i++) { a = i * 2 * Math.PI / 13; s += '<path class="ln" d="M' + polar(59, a).join(" ") + " Q" + polar(48, a + 0.42).join(" ") + " " + polar(26, a + 0.62).join(" ") + '"/>'; }
    return s + '</g><circle class="wtr" cx="' + PCX + '" cy="' + PCY + '" r="25"/><circle class="w m" cx="' + PCX + '" cy="' + PCY + '" r="8"/>' + k(106, PCY - 74, tr("csigaház", "spiral casing"), "start") + '<path class="ln thin" d="M176 ' + (PCY + 96) + " L" + (PCX - 62) + " " + (PCY + 54) + '"/>' + k(172, PCY + 102, tr("vezetőlapát", "guide vane"), "end") + '<path class="ln thin" d="M400 ' + (PCY - 118) + " L" + (PCX + 34) + " " + (PCY - 34) + '"/>' + k(404, PCY - 120, tr("járókerék", "runner"), "start");
  }
  // Pelton felülnézetben: öt fúvóka érintő irányban lövi a vizet a kanalakra; a tű a fúvókában, a sugárelterelő a sugár mellett
  function peltonPlan() {
    var i, s = '<circle class="tun" cx="' + PCX + '" cy="' + PCY + '" r="137"/><path class="tun" d="M40 ' + (PCY - 137) + " H" + PCX + '"/>' + flow("M40 " + (PCY - 137) + " H" + PCX + " A137 137 0 1 1 " + (PCX - 5) + " " + (PCY - 137));
    for (i = 0; i < 5; i++) s += '<g transform="translate(' + polar(62, -Math.PI / 2 + i * 2 * Math.PI / 5).join(" ") + ") rotate(" + (i * 72) + ')"><path class="jet" data-k="j' + i + '" d="M-66 0 H-2"/><path class="w" d="M-118 -12 H-88 L-66 -6 V6 L-88 12 H-118 Z"/><path class="ln m ndl" data-k="nd' + i + '" d="M-114 0 H-82 M-86 -3 L-72 0 L-86 3 Z"/><path class="w t" data-k="df" d="M-62 -14 L-40 -7 L-38 -12 L-60 -20 Z"/></g>';
    s += '<g class="spin rot" data-k="rot" style="transform-origin:' + PCX + "px " + PCY + 'px">'; for (i = 0; i < 20; i++) s += '<g transform="translate(' + PCX + " " + PCY + ") rotate(" + i * 18 + ')"><path class="w" d="M50 -5 C56 -10 69 -10 74 -4 C69 -1 60 3 52 4 Z"/></g>';
    return s + '<circle class="w" cx="' + PCX + '" cy="' + PCY + '" r="50"/><path class="ln thin" d="M' + (PCX - 40) + " " + PCY + " H" + (PCX + 40) + " M" + PCX + " " + (PCY - 40) + " V" + (PCY + 40) + '"/></g><circle class="w m" cx="' + PCX + '" cy="' + PCY + '" r="9"/>' +
      '<path class="ln thin" d="M400 ' + (PCY - 118) + " L" + (PCX + 40) + " " + (PCY - 26) + '"/>' + k(404, PCY - 120, tr("kanalas kerék", "bucket wheel"), "start") + k(106, PCY - 112, tr("körvezeték", "ring pipe"), "start") + k(412, PCY + 104, tr("fúvóka", "nozzle"), "start") + '<path class="ln thin" d="M416 ' + (PCY + 92) + " L" + (PCX + 58) + " " + (PCY + 92) + '"/>' + k(238, PCY - 94, tr("sugárelterelő", "jet deflector")) + k(190, PCY - 34, tr("tű", "needle"));
  }
  // hatásfok a vízhozam függvényében
  var EX = 628, EW = 420, EB = PY + 246, EH = 190; function ex(q) { return (EX + EW * q).toFixed(1); } function ey(e) { return (EB - EH * (e - 0.6) / 0.4).toFixed(1); }
  function effPanel() {
    var s = '<rect class="pnl" x="560" y="' + PY + '" width="536" height="304" rx="10"/>' + mu(584, PY + 27, tr("hatásfok, %", "efficiency, %"), "start");
    [0.6, 0.7, 0.8, 0.9, 1].forEach(function (e) { s += '<path class="ln thin gr" d="M' + EX + " " + ey(e) + " H" + (EX + EW) + '"/>' + mu(EX - 8, +ey(e) + 4, nf(100 * e, 0), "end"); });
    [0, 0.25, 0.5, 0.75, 1].forEach(function (q) { s += mu(ex(q), EB + 18, nf(100 * q, 0)); }); s += mu(EX + EW, EB + 40, tr("vízhozam a teljes %-ában", "flow, % of the full flow"), "end");
    KEYS.forEach(function (id) { s += '<path class="crv ' + (id === "pelton" ? "c-pow" : "c-spd") + '" d="M' + D[id].e.map(function (p) { return ex(p[0]) + " " + ey(p[1]); }).join(" L") + '"/>'; });
    return s + k(+ex(0.06), +ey(0.912), "Pelton", "start") + k(+ex(0.38), +ey(0.76), "Francis", "start") + '<circle class="pq-d" data-k="ef" cx="0" cy="0" r="6"/>';
  }
  // egy kilowattórához kellő víz: a négyzetek területe arányos a köbméterrel
  function kwhPanel() {
    var S = 29, b = KY + 266, x = 62, s = '<rect class="pnl" x="30" y="' + KY + '" width="500" height="304" rx="10"/>' + mu(54, KY + 27, tr("ennyi víz ad 1 kWh villamos energiát", "this much water gives 1 kWh of electricity"), "start");
    [[T.HYDRORES.riverM3, tr("folyó, 9 m", "river, 9 m")], [3.6e6 / (RG * D.francis.H * D.francis.full), "Francis"], [3.6e6 / (RG * D.pelton.H * D.pelton.full), "Pelton"]].forEach(function (r, i) {
      var a = S * Math.sqrt(r[0]), y = b - a, w = Math.max(a, 92); s += '<rect class="wtr sq" x="' + (i ? x + (w - a) / 2 : x).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + a.toFixed(1) + '" height="' + a.toFixed(1) + '"/>' + (i ? k(x + w / 2, y - 10, nf(r[0], 2) + " m³") + mu(x + w / 2, b + 20, r[1]) : k(x + a / 2, y + a / 2 + 4, nf(r[0], 0) + " m³") + mu(x + a / 2, b + 20, r[1])); x += w + 34; });
    return s;
  }

  function svg() {
    var s = '<path class="ground fcs-only" d="M-700 192 H-14 L110 198 L200 176 L262 104 L330 62 L396 66 L470 150 L560 260 L700 352 L812 420 H922 L946 474 H1900 V1500 H-700 Z"/><path class="ground plt-only" d="M-700 192 H-14 L110 198 L200 176 L262 104 L330 62 L396 66 L470 150 L560 260 L700 352 L800 420 L846 524 H922 L946 586 H1900 V1500 H-700 Z"/>';
    s += '<g data-p="lake"><path class="wtr" d="M30 104 H262 L200 176 L110 198 L36 192 Z"/>' + k(150, 92, tr("tározó tó", "reservoir lake")) + '</g><g data-p="dam"><path class="w" d="M12 92 H30 L36 193 H-26 Z"/>' + mu(-4, 80, tr("gát", "dam")) + "</g>";
    // vízutak
    s += '<g data-p="surge"><rect class="wtr" x="392" y="104" width="16" height="112"/><path class="ln" d="M392 206 V52 H408 V206"/>' + mu(418, 48, tr("kiegyenlítő akna", "surge shaft"), "start") + '</g><g data-p="pen"><path class="tun" d="M206 168 L238 214 H402 L548 496 H606"/>' + mu(462, 392, tr("nyomócső", "penstock"), "end") + mu(300, 240, tr("alagút", "tunnel")) + two(k(528, 508, "57 bar", "end"), k(528, 508, "185 bar", "end")) + "</g>";
    s += '<g data-p="tail">' + two('<path class="wtr" d="M922 440 L946 474 H1900 V440 Z"/><path class="tun" d="M690 520 V578 H856 L950 462"/>' + mu(978, 462, tr("alvíz", "tailwater")), '<path class="wtr" d="M929 552 L946 586 H1900 V552 Z"/><path class="wtr" d="M656 548 H934 V572 H656 Z"/>' + mu(978, 574, tr("alvíz", "tailwater"))) + "</g>";
    s += '<g data-p="cav"><path class="w o cave" d="M596 548 V392 Q690 346 784 392 V548 Z"/><path class="ln thin" d="M620 384 H760"/></g><path class="tun in" d="M594 496 H624"/>';
    s += flow("M120 150 L206 170 L238 214 H402 L548 496 H620");
    // Francis metszetben
    s += '<g class="fcs-only"><g data-p="spir"><circle class="wtr" cx="638" cy="496" r="18"/><circle class="wtr" cx="740" cy="496" r="13"/><path class="wtr" d="M654 486 H727 V506 H654 Z"/><path class="ln" d="M654 484 H727"/>' + mz(630, 532, tr("csigaház", "spiral casing")) + '</g><g data-p="gv"><rect class="w m" x="657" y="486" width="6" height="20" rx="1"/><rect class="w m" x="717" y="486" width="6" height="20" rx="1"/></g><g data-p="run"><path class="wtr" d="M674 511 H706 L712 548 H668 Z"/>' + side(CX, 497, 6, "M5 -11 C14 -12 22 -9 24 -2 L15 13 C9 11 6 5 5 -2 Z") + '<circle class="w m" cx="690" cy="497" r="6"/>' + mz(720, 526, tr("járókerék", "runner"), "start") + "</g>" + flow("M690 512 V578 H856 L950 462") + "</g>";
    // Pelton metszetben
    s += '<g class="plt-only"><g data-p="hous"><path class="w o" d="M640 472 H740 V514 L728 546 H652 L640 514 Z" style="fill:none"/></g><g data-p="noz"><path class="tun in" d="M624 496 V522 H756 V496 H748"/><path class="w" d="M622 489 H640 L652 493 V499 L640 503 H622 Z"/><path class="w" d="M758 489 H740 L728 493 V499 L740 503 H758 Z"/><path class="jet" data-k="ja" d="M652 496 H664"/><path class="jet" data-k="jb" d="M728 496 H716"/>' + mz(630, 480, tr("fúvóka", "nozzle")) + '</g><g data-p="run"><rect class="w" x="672" y="493" width="36" height="6" rx="1"/>' + side(CX, 496, 9, "M17 -6 C25 -8 30 -4 28 0 C30 4 25 8 17 6 Z") + '<circle class="w m" cx="690" cy="496" r="6"/>' + mz(734, 538, tr("kerék kanalakkal", "wheel with buckets"), "start") + "</g>" + flow("M668 506 V560 H940") + flow("M712 506 V560 H940") + "</g>";
    // tengely, generátor, villamos rész
    s += '<g data-p="shaft"><path class="ln m" d="M690 450 V488"/><rect class="w m" x="677" y="460" width="26" height="8" rx="2"/></g><g data-p="gen" class="e"><rect class="w" x="640" y="404" width="22" height="46" rx="3"/><rect class="w" x="718" y="404" width="22" height="46" rx="3"/><rect class="w t" x="666" y="408" width="48" height="38" rx="3"/><path class="pole" d="M670 417 H710 M670 427 H710 M670 437 H710"/>' + k(690, 396, tr("generátor", "generator")) + "</g>";
    s += '<g data-p="traf" class="e">' + wire("M740 420 H820 V404") + '<circle class="w" cx="820" cy="392" r="12"/><circle class="w" cx="820" cy="376" r="12"/></g><g data-p="grid" class="e">' + two(wire("M820 364 V246 H852") + pylon(882, 420, 190) + mu(882, 218, tr("hálózat", "grid")), wire("M820 364 V340 H852") + pylon(882, 524, 200) + mu(882, 312, tr("hálózat", "grid"))) + "</g>";
    s += '<g data-p="dim"><path class="ln thin ctl" d="M262 104 H968"/>' + two('<path class="ln thin" d="M958 104 V440 M950 104 H966 M950 440 H966"/>' + '<text x="950" y="250" class="mu" text-anchor="middle" transform="rotate(-90 950 250)">' + tr("esés: 585 m", "head: 585 m") + "</text>", '<path class="ln thin ctl" d="M770 496 H968"/><path class="ln thin" d="M958 104 V496 M950 104 H966 M950 496 H966"/><text x="950" y="250" class="mu" text-anchor="middle" transform="rotate(-90 950 250)">' + tr("esés: 1883 m", "head: 1,883 m") + "</text>") + "</g>";
    s += mu(330, 610, tr("A rajz nem méretarányos: a gépterem nagyított.", "Not to scale: the machine hall is enlarged."));
    return s + '<g data-p="pl"><rect class="pnl" x="30" y="' + PY + '" width="500" height="312" rx="10"/>' + two(francisPlan(), peltonPlan()) + '</g><g data-p="ef">' + effPanel() + '</g><g data-p="kw">' + kwhPanel() + "</g>";
  }
  var CAM = { all: [-40, 0, 1070, 663.4], lake: [-60, 20, 500, 310], pen: [226, 36, 790, 489.8], pl: [18, 634, 524, 324.9], tur: [586, 420, 208, 129], ctl: [94, 662, 400, 248], ef: [550, 634, 556, 344.7], gen: [600, 348, 320, 198.4], kw: [18, 970, 524, 324.9] };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var key = st.variant === "pelton" ? "pelton" : "francis", a = key === "pelton", d = D[key], p = T.hydroresPhysics(st.v, key), full = T.hydroresPhysics(100, key), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, mw = function (v) { return nf(v, 0) + " MW"; }, qs = function (v) { return nf(v, a && v % 1 ? 1 : 0); }, pc = function (v, n) { return nf(100 * v, n || 0) + tr("\u00a0%", "%"); };
    var ex1 = a ? small("Példagép a svájci Bieudron erőmű közölt adataival.", "Example machine with published data of the Bieudron plant in Switzerland.") : small("Példagép a norvég Svartisen erőmű közölt adataival.", "Example machine with published data of the Svartisen plant in Norway.");
    var idle = tr("A gép most <b>áll</b>: ehhez túl kevés a víz.", "The machine now <b>stands still</b>: this is too little water.") + small("Legalább " + nf(100 * d.lo, 0) + " % vízhozam kell; példaérték.", "At least " + nf(100 * d.lo, 0) + "% of the flow is needed; an example value.");
    var c = function (x) { return p.off ? idle : x; };
    return [
      { id: "all", cam: "all", on: ["lake", "dam", "pen", "surge", "cav", "spir", "gv", "run", "hous", "noz", "shaft", "gen", "traf", "grid", "tail", "dim"], set: 100,
        kick: tr("Az egész", "The whole"), title: a ? tr("Kevés víz, de majdnem két kilométert zuhan", "Little water, but it falls almost two kilometres") : tr("Hegyi tóból zuhan a víz a gépig", "Water falls from a mountain lake to the machine"),
        text: a ? tr("<p>A gát mögött a víz magasan áll. Alagúton és meredek csövön fut le a hegy belsejében lévő <b>gépterembe</b>.</p><p>Ekkora esésnél <b>Pelton-turbina</b> való ide: a víz sugárban lövell a kerék kanalaira.</p>", "<p>Behind the dam the water stands high. It runs down a tunnel and a steep pipe to the <b>machine hall</b> inside the mountain.</p><p>For such a high head a <b>Pelton turbine</b> is used: the water shoots in jets at the buckets of the wheel.</p>")
          : tr("<p>A gát mögött a víz magasan áll. Alagúton és meredek csövön fut le a hegy belsejében lévő <b>gépterembe</b>.</p><p>Itt <b>Francis-turbina</b> dolgozik: a víz körben, oldalról ömlik a járókerékre, és lefelé távozik.</p>", "<p>Behind the dam the water stands high. It runs down a tunnel and a steep pipe to the <b>machine hall</b> inside the mountain.</p><p>A <b>Francis turbine</b> works here: the water flows onto the runner from all around and leaves downwards.</p>"),
        calc: c(tr("Most <b>" + mw(p.P) + "</b> jut a hálózatra, másodpercenként " + qs(p.Q) + " m³ vízből.", "Now <b>" + mw(p.P) + "</b> reach the grid, from " + qs(p.Q) + " m³ of water per second.") + ex1) },
      { id: "store", cam: "lake", on: ["lake", "dam", "dim"], set: 100,
        kick: tr("A tározó", "The reservoir"), title: tr("A tó hónapokra elteszi a vizet", "The lake saves the water for months"),
        text: tr("<p>Hóolvadáskor és esőben a <b>tározó</b> telik, télen ürül. Az erőmű akkor termel, amikor kell, nem akkor, amikor esik.</p><p>Norvégia tavaiban 87 TWh fér el. Ez nagyjából Európa ilyen tárolásának fele.</p>", "<p>The <b>reservoir</b> fills when the snow melts and when it rains, and empties in winter. The plant generates when it is needed, not when it rains.</p><p>Norway's lakes can hold 87 TWh. This is about half of Europe's storage of this kind.</p>"),
        calc: c(tr("A tele tó ezzel a vízhozammal <b>" + nf(d.V / p.Q / 86400, 0) + " napig</b> elég egy gépnek.", "At this flow the full lake lasts one machine for <b>" + nf(d.V / p.Q / 86400, 0) + " days</b>.") + small(nf(d.V / 1e6, 0) + " millió m³, hozzáfolyás nélkül számolva. A valóságban több gép és erőmű osztozik rajta.", nf(d.V / 1e6, 0) + " million m³, calculated without inflow. In reality several machines and plants share it.")) },
      { id: "pen", cam: "pen", on: ["pen", "surge", "lake"],
        kick: tr("A nyomócső", "The penstock"), title: tr("Lent " + nf(p.bar, 0) + " bar nyomás vár", "At the bottom the pressure is " + nf(p.bar, 0) + " bar"),
        text: tr("<p>Minél magasabb a vízoszlop, annál nagyobb a nyomás a <b>nyomócső</b> alján. Ezért vastag acélból van.</p><p>Ha a gép hirtelen megáll, a mozgó víz a <b>kiegyenlítő aknába</b> szalad föl. Így nem éri ütés a csövet.</p>", "<p>The higher the column of water, the greater the pressure at the foot of the <b>penstock</b>. That is why it is made of thick steel.</p><p>If the machine stops suddenly, the moving water runs up the <b>surge shaft</b>. This spares the pipe a blow.</p>"),
        calc: tr(nf(d.Hb, 0) + " m vízoszlop nyomása: <b>" + nf(p.bar, 0) + " bar</b>.", "The pressure of a " + nf(d.Hb, 0) + " m column of water: <b>" + nf(p.bar, 0) + " bar</b>.") + small("Álló vízre számolva. Egy autógumiban 2–3 bar van.", "Calculated for still water. A car tyre holds 2–3 bar.") },
      { id: "inl", cam: "pl", on: ["pl"], set: 60,
        kick: a ? tr("A vízsugár", "The water jet") : tr("A vezetőlapátok", "The guide vanes"), title: a ? tr("A nyomásból " + nf(p.c * 3.6, 0) + " km/h-s vízsugár lesz", "The pressure becomes a jet at " + nf(p.c * 3.6, 0) + " km/h") : tr("Lapátok állítják be, mennyi víz jut be", "Vanes set how much water gets in"),
        text: a ? tr("<p>A <b>fúvóka</b> végén a víz kilép a levegőre, és az összes nyomása sebességgé válik.</p><p>Öt fúvóka veszi körbe a kereket. Kisebb terheléskor kevesebb sugár jár.</p>", "<p>At the end of the <b>nozzle</b> the water comes out into the air, and all its pressure turns into speed.</p><p>Five nozzles surround the wheel. At a lower load fewer jets run.</p>")
          : tr("<p>A <b>csigaház</b> körbevezeti a vizet, és egyre szűkül, így mindenhol egyenletesen ömlik befelé.</p><p>A <b>vezetőlapátok</b> elfordulnak: nyitják vagy zárják az utat, és megpörgetik a vizet.</p>", "<p>The <b>spiral casing</b> leads the water round and gets narrower, so the water flows in evenly on every side.</p><p>The <b>guide vanes</b> turn: they open or close the way and make the water swirl.</p>"),
        calc: c(a ? tr("Most <b>" + p.jets + " sugár</b> jár, mindegyik " + nf(100 * p.dj, 0) + " cm vastag és <b>" + nf(p.c, 0) + " m/s</b> gyors.", "Now <b>" + p.jets + (p.jets > 1 ? " jets run" : " jet runs") + "</b>, " + nf(100 * p.dj, 0) + " cm thick at <b>" + nf(p.c, 0) + " m/s</b>.") + small("v = √(2 · g · H), " + nf(d.H, 0) + " m hasznos eséssel.", "v = √(2 · g · H), with a net head of " + nf(d.H, 0) + " m.")
          : tr("Most <b>" + nf(p.Q, 0) + " m³</b> víz ömlik be másodpercenként, a teljes vízhozam " + pc(p.q) + "-a.", "Now <b>" + nf(p.Q, 0) + " m³</b> of water flow in per second, " + pc(p.q) + " of the full flow.") + small("Ez " + nf(p.Q, 0) + " tonna víz minden másodpercben.", "That is " + nf(p.Q, 0) + " tonnes of water every second.")) },
      { id: "run", cam: "tur", on: ["run", "spir", "gv", "hous", "noz", "shaft"], set: 80,
        kick: a ? tr("A kanalas kerék", "The bucket wheel") : tr("A járókerék", "The runner"), title: a ? tr("A kanál visszafordítja a sugarat", "The bucket turns the jet back") : tr("A víz kívülről befelé forgatja a kereket", "The water turns the wheel from the outside in"),
        text: a ? tr("<p>A sugár középen kettéválik, és a két <b>kanál</b> visszafordítja. Így szinte minden erejét átadja.</p><p>A legjobb, ha a kanál sebessége fele a sugárénak: a víz ilyenkor sebesség nélkül hull le.</p>", "<p>The jet splits in the middle, and the two halves of the <b>bucket</b> turn it back. This way it hands over almost all its force.</p><p>It works best when the bucket moves at half the speed of the jet: the water then simply drops down.</p>")
          : tr("<p>A <b>járókereket</b> teljesen kitölti a víz. A lapátok között irányt vált, a nyomása csökken, és közben forgatja a kereket.</p><p>Alul a <b>szívócső</b> vezeti el. A gép az alvíz szintje alatt ül, hogy a víz ne szakadjon meg.</p>", "<p>Water fills the <b>runner</b> completely. It changes direction between the blades, its pressure falls, and it turns the wheel.</p><p>At the bottom the <b>draft tube</b> leads it away. The machine sits below the tailwater level so that the water stays in one piece.</p>"),
        calc: c(a ? tr("A sugár " + nf(p.c, 0) + " m/s, a kanál kb. " + nf(p.u, 0) + " m/s. A víz erejéből <b>" + pc(p.eta) + "</b> hasznosul: " + mw(p.P) + ".", "The jet moves at " + nf(p.c, 0) + " m/s, the bucket at about " + nf(p.u, 0) + " m/s. <b>" + pc(p.eta) + "</b> of the water's energy is used: " + mw(p.P) + ".") + small("Ebből a kerék átmérője kb. " + nf(p.dia, 0) + " m. Számolt példaérték.", "This gives a wheel about " + nf(p.dia, 0) + " m across. A calculated example value.")
          : tr("A víz energiájából <b>" + pc(p.eta) + "</b> hasznosul: " + mw(p.hyd) + "-ból " + mw(p.P) + ".", "<b>" + pc(p.eta) + "</b> of the water's energy is used: " + mw(p.P) + " out of " + mw(p.hyd) + ".") + small("Hatásfok a generátorral együtt, számolt példaérték.", "Efficiency including the generator, a calculated example value.")) },
      { id: "gov", cam: "ctl", on: ["pl"], set: 40,
        kick: tr("A szabályozás", "The control"), title: a ? tr("Előbb félretolja a sugarat, csak utána zár", "First it pushes the jet aside, then it closes") : tr("A lapátok lassan zárnak, hogy ne üssön a víz", "The vanes close slowly so that the water does not strike"),
        text: a ? tr("<p>A <b>tű</b> a fúvókában előre-hátra mozog, és ezzel vékonyítja a sugarat.</p><p>Vészleálláskor a <b>sugárelterelő</b> azonnal a sugárba áll. A tű utána lassan zár, így nem lesz káros nyomáslökés.</p>", "<p>The <b>needle</b> moves back and forth in the nozzle and makes the jet thinner.</p><p>In an emergency the <b>jet deflector</b> swings into the jet at once. The needle then closes slowly, so there is no harmful pressure surge.</p>")
          : tr("<p>Amikor kevesebb villamos energia kell, a <b>vezetőlapátok</b> egyszerre fordulnak zárás felé.</p><p>A hosszú csőben lefutó víz nagy tömeg. Ha túl gyorsan zárnának, veszélyes <b>nyomáslökés</b> futna végig rajta.</p>", "<p>When less electricity is needed, the <b>guide vanes</b> all turn towards closed together.</p><p>The water running down the long pipe is a great mass. If they closed too fast, a dangerous <b>pressure surge</b> would run along it.</p>"),
        calc: c(a ? tr("<b>" + p.jets + "</b> sugár, <b>" + mw(p.P) + "</b>. Teljes terheléskor öt sugár, " + mw(full.P) + ".", "<b>" + p.jets + "</b> " + (p.jets > 1 ? "jets" : "jet") + ", <b>" + mw(p.P) + "</b>. At full load five jets, " + mw(full.P) + ".") + small("A fordulat közben végig " + nf(d.n, 0) + " percenként.", "The speed stays at " + nf(d.n, 0) + " rpm throughout.")
          : tr("Most <b>" + mw(p.P) + "</b>, teljes nyitásnál " + mw(full.P) + ".", "Now <b>" + mw(p.P) + "</b>, fully open " + mw(full.P) + ".") + small("A fordulat közben végig " + nf(d.n, 0) + " percenként.", "The speed stays at " + nf(d.n, 0) + " rpm throughout.")) },
      { id: "part", cam: "ef", on: ["ef"], set: 30,
        kick: tr("Részterhelés", "Part load"), title: a ? tr("Kevés vízzel is jól dolgozik", "It works well even with little water") : tr("Kevés vízzel már sokat veszít", "With little water it loses a lot"),
        text: tr("<p>A <b>Francis</b> közel teljes erőnél a legjobb. Kevés vízzel a lapátok rossz szögben kapják az áramlást, és örvények keletkeznek.</p><p>A <b>Pelton</b> egyszerűen kevesebb sugárral jár, ezért a hatásfoka alig romlik.</p>", "<p>The <b>Francis</b> is best near full power. With little water the flow meets the blades at a poor angle, and eddies form.</p><p>The <b>Pelton</b> simply runs with fewer jets, so its efficiency hardly drops.</p>"),
        calc: c(tr(pc(p.q) + " vízhozamnál a hatásfok <b>" + pc(p.eta) + "</b>, a teljesítmény " + mw(p.P) + ".", "At " + pc(p.q) + " of the flow the efficiency is <b>" + pc(p.eta) + "</b> and the output " + mw(p.P) + ".") + small("Jellemző görbék, nem egy gép mérése.", "Typical curves, not a measurement of one machine.")) },
      { id: "gen", cam: "gen", on: ["gen", "shaft", "traf", "grid"], el: true, set: 100,
        kick: tr("A generátor", "The generator"), title: tr("Lassan forog, ezért sok pólusa van", "It turns slowly, so it has many poles"),
        text: tr("<p>A <b>generátor</b> a turbina fölött ül, ugyanazon a függőleges tengelyen. A hálózat másodpercenként ötvenszer lüktet, a gép fordulata ennél jóval kisebb.</p><p>Ezért a forgórészen sok <b>mágnespólus</b> van egymás mellett.</p>", "<p>The <b>generator</b> sits above the turbine on the same vertical shaft. The grid pulses fifty times a second, while the machine turns much more slowly.</p><p>That is why the rotor carries many <b>magnetic poles</b> side by side.</p>"),
        calc: c(tr("Percenként <b>" + nf(p.rpm, 0) + "</b> fordulat, " + nf(2 * d.pp, 0) + " pólus: <b>" + nf(p.hz, 0) + " Hz</b>, " + mw(p.P) + ".", "<b>" + nf(p.rpm, 0) + "</b> rpm and " + nf(2 * d.pp, 0) + " poles: <b>" + nf(p.hz, 0) + " Hz</b>, " + mw(p.P) + ".") + small("3000 ÷ " + d.pp + " póluspár = " + nf(d.n, 1) + " fordulat percenként.", "3,000 ÷ " + d.pp + " pole pairs = " + nf(d.n, 1) + " rpm.")) },
      { id: "kwh", cam: "kw", on: ["kw"], set: 100,
        kick: tr("Egy köbméter értéke", "What a cubic metre is worth"), title: tr("Minél nagyobb az esés, annál kevesebb víz kell", "The higher the head, the less water is needed"),
        text: tr("<p>A négyzetek területe azt mutatja, mennyi víz kell ugyanannyi villamos energiához.</p><p>A <b>síkvidéki folyón</b> sok víz esik keveset, a <b>hegyi tóból</b> kevés víz esik sokat. Ezért ér ott sokat egy tó.</p>", "<p>The area of the squares shows how much water is needed for the same amount of electricity.</p><p>On a <b>lowland river</b> much water falls a little; from a <b>mountain lake</b> little water falls a long way. That is why a lake is so valuable there.</p>"),
        calc: c(tr("Ez a gép most <b>" + nf(1000 * p.m3, 0) + " liter</b> vízből ad egy kilowattórát.", "This machine now makes one kilowatt-hour from <b>" + nf(1000 * p.m3, 0) + " litres</b> of water.") + small("Egy 9 m esésű folyami erőműnek ehhez " + nf(T.HYDRORES.riverM3, 0) + " m³ kell. Számolt értékek.", "A river plant with a 9 m head needs " + nf(T.HYDRORES.riverM3, 0) + " m³ for this. Calculated values.")) }
    ];
  }
  var ORDER = [0, 2, 4, 1, 3];                                                              // melyik fúvóka nyit először: a kerék terhelése így egyenletesebb
  function apply(st, c) {
    var key = st.variant === "pelton" ? "pelton" : "francis", p = T.hydroresPhysics(st.v, key), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); };
    each("rot", function (e) { e.classList.toggle("still", p.off); e.style.setProperty("--rs", "2.4s"); }); el.style.setProperty("--ad", (2 / Math.max(0.25, p.q)).toFixed(2) + "s");
    each("fl", function (e) { e.classList.toggle("off", p.off); }); each("el", function (e) { e.style.display = p.off ? "none" : ""; }); each("gv", function (e) { e.setAttribute("transform", "rotate(" + (p.off ? 0 : 6 + 34 * p.q).toFixed(1) + ")"); });
    ORDER.forEach(function (j, i) { var on = i < p.jets; each("j" + j, function (e) { e.style.display = on ? "" : "none"; e.style.strokeWidth = (3 + 4 * p.needle).toFixed(1) + "px"; }); each("nd" + j, function (e) { e.setAttribute("transform", "translate(" + (on ? -8 * p.needle : 4).toFixed(1) + " 0)"); }); });
    each("ja", function (e) { e.style.display = p.jets ? "" : "none"; }); each("jb", function (e) { e.style.display = p.jets > 1 ? "" : "none"; });
    each("ef", function (e) { e.style.display = p.off ? "none" : ""; e.setAttribute("cx", ex(p.q)); e.setAttribute("cy", ey(p.off ? 0.6 : p.eta)); });
  }

  T.register("hydrores", {
    camBase: 880, cam: CAM, svg: svg, steps: steps, apply: apply,
    variants: [{ id: "francis", hu: "Francis", en: "Francis" }, { id: "pelton", hu: "Pelton", en: "Pelton" }], variantsLabel: { hu: "Turbinafajta", en: "Turbine type" },
    param: { min: 0, max: 100, step: 5, def: 100, hu: "Vízhozam", en: "Water flow", fmt: function (v) { return nf(v, 0) + tr("\u00a0%", "%"); } },
    aria: function () { return tr("Tározós vízerőmű animált rajza a gáttal, a nyomócsővel, a turbinával és a generátorral, lépésenként nagyítva", "Animated drawing of a reservoir hydropower plant with its dam, penstock, turbine and generator, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagépek, közölt adatokhoz igazítva; számolt értékek, nem mérések.", "Illustrative example machines matched to published data; calculated values, not measurements."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
