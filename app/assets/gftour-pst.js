/* EuroPhase – vezetett jelenet: fázistoló transzformátor (E28h), a GFTour nyilvántartásába regisztrálva.
   A csúszka az elfordítás szöge: ebből következik, hogyan oszlik meg a teljesítmény egy rövid és egy hosszú vezeték között. A fizika tiszta függvény (GFTour.pstPhysics); levezetés és források: docs/40.
   Példahálózat két úttal, közölt európai adatok nagyságrendjével. Nem mérés. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, RAD = Math.PI / 180;

  // ---------------------------------------------------------------- fizika
  // U: feszültség, kV; S: a készülék névleges teljesítménye, MVA, a: legnagyobb elfordítás, fok, t: üzemi tömeg, tonna (a német TenneT készülékei, közölt); P: a két úton együtt átvitt teljesítmény, MW, lim: egy vezeték határa, MW,
  // L: a két út hossza, km, x: egy kilométer reaktanciája, ohm, xT: a készülék reaktanciája a saját névleges teljesítményére (feltevések)
  var D = { U: 400, S: 1420, a: 24, t: 940, P: 2400, lim: 1400, L: [100, 250], x: 0.3, xT: 0.1, f: 50 };
  D.X = [D.L[0] * D.x, D.L[1] * D.x, D.xT * D.U * D.U / D.S];
  D.none = D.P * D.X[1] / (D.X[0] + D.X[1]);                                                   // a közvetlen útra jutó teljesítmény készülék nélkül
  T.pstPhysics = function (a) {
    a = Math.max(0, Math.min(D.a, a == null || isNaN(a) ? 0 : +a));
    // veszteség nélkül: P1 = U²/X1 · sin(θ − α), P2 = U²/X2 · sin θ, és a kettő összege adott; ebből θ zárt alakban
    var r = a * RAD, k1 = D.U * D.U / (D.X[0] + D.X[2]), k2 = D.U * D.U / D.X[1], th = Math.atan2(k1 * Math.sin(r), k1 * Math.cos(r) + k2) + Math.asin(D.P / Math.sqrt(k1 * k1 + k2 * k2 + 2 * k1 * k2 * Math.cos(r)));
    var p1 = k1 * Math.sin(th - r), p2 = k2 * Math.sin(th);
    return { a: a, on: a > 0, th: th / RAD, P1: p1, P2: p2, hot: p1 > D.lim, ms: a / 360 * 1000 / D.f, add: 200 * Math.sin(r / 2) };
  };
  T.PST = D;

  // ---------------------------------------------------------------- rajz: elöl a rövid út (y = 250), mögötte a dombokon át a hosszú
  var G = 300, Y = 250;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }
  function bez(t) { var u = 1 - t, c = [[126, 238], [230, 24], [840, 24], [944, 238]], w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1].map(function (i) { return c.reduce(function (s, p, j) { return s + p[i] * w[j]; }, 0); }); }
  function pylon(x, y, h) { var w = h * 0.17; return '<path class="ln thin" d="M' + (x - w).toFixed(1) + " " + (y + h) + " L" + x + " " + (y - 5) + " L" + (x + w).toFixed(1) + " " + (y + h) + " M" + (x - w * 1.5).toFixed(1) + " " + y + " H" + (x + w * 1.5).toFixed(1) + " M" + (x - w * 0.6).toFixed(1) + " " + (y + h * 0.6).toFixed(1) + " H" + (x + w * 0.6).toFixed(1) + '"/>'; }
  function mill(x, y, h, r, ph) {
    for (var b = "", i = 0; i < 3; i++) b += '<path class="w" d="M-2 0 L-1 ' + -r + " L1 " + -r + ' L2.4 0 Z" transform="translate(' + x + " " + (y - h) + ") rotate(" + (ph + i * 120) + ')"/>';
    return '<path class="w" d="M' + (x - 2.6) + " " + y + " L" + (x - 1.4) + " " + (y - h) + " H" + (x + 1.4) + " L" + (x + 2.6) + " " + y + ' Z"/><g class="spin" style="--rs:6s;transform-origin:' + x + "px " + (y - h) + 'px">' + b + '</g><circle class="w" cx="' + x + '" cy="' + (y - h) + '" r="3"/>';
  }
  function line(d, id) { return '<path class="p-l" data-k="l' + id + '" d="' + d + '"/><path class="air fl p-f" data-k="f' + id + '" d="' + d + '"/>'; }
  function land() {
    var i, q, s = '<g data-p="land"><path class="p-hill" d="M-900 ' + G + " C-300 210 -60 262 96 262 C260 150 420 112 535 112 C650 112 810 150 974 262 C1130 262 1400 210 2000 " + G + ' Z"/></g><path class="ground" d="M-900 ' + G + ' H4200 V1500 H-900 Z"/><g data-p="ends">';
    s += mill(18, G, 104, 40, 10) + mill(62, G, 124, 46, 50) + mill(104, G, 96, 36, 85) + '<path class="w" d="M948 ' + G + " V216 H972 V" + G + " Z M976 " + G + " V178 H1004 V" + G + " Z M1008 " + G + " V232 H1040 V" + G + ' Z"/><path class="ln thin" d="M953 228 H967 M953 242 H967 M953 256 H967 M953 270 H967 M982 192 H998 M982 208 H998 M982 224 H998 M982 240 H998 M982 256 H998 M1014 246 H1034 M1014 262 H1034 M1014 278 H1034"/>' + mu(62, 334, tr("sok szélerőmű", "many wind turbines"), "middle") + mu(992, 334, tr("nagy fogyasztó", "large consumer"), "middle") + k(992, 160, nf(D.P, 0) + " MW", "middle") + "</g>";
    s += '<g data-p="far">'; for (i = 1; i < 7; i++) { q = bez(i / 7); s += pylon(+q[0].toFixed(1), +q[1].toFixed(1), 26); }
    s += line("M126 238 C230 24 840 24 944 238", 2) + mu(535, 104, tr("kerülő út, ", "detour, ") + D.L[1] + " km", "middle") + k(535, 62, "", "middle", "p2") + '</g><g data-p="direct">';
    [170, 440, 560, 780, 890].forEach(function (x) { s += pylon(x, Y, 50); });
    return s + line("M126 " + Y + " H944", 1) + mu(668, 292, tr("közvetlen út, ", "direct path, ") + D.L[0] + " km", "middle") + k(668, 234, "", "middle", "p1") + "</g>" +
      '<g data-p="pst"><path class="w" d="M252 ' + G + " V264 H288 V" + G + " Z M300 " + G + " V256 H344 V" + G + ' Z"/><path class="p-cu" d="M258 272 h7 v22 h-7 Z M267 272 h7 v22 h-7 Z M276 272 h7 v22 h-7 Z M307 266 h8 v28 h-8 Z M318 266 h8 v28 h-8 Z M329 266 h8 v28 h-8 Z"/><path class="ln m" d="M288 280 H300 M270 264 V' + Y + " M311 256 V" + Y + " M333 256 V" + Y + '"/>' + sym(298, 226, 13) + mu(298, 205, tr("fázistoló transzformátor", "phase shifter"), "middle") + "</g>";
  }
  // a fázistoló rajzjele: kör, rajta ferde nyíllal
  function sym(x, y, r) { return '<g class="p-sym"><circle cx="' + x + '" cy="' + y + '" r="' + r + '"/><path d="M' + (x - r * 1.35) + " " + (y + r * 1.35) + " L" + (x + r * 1.35) + " " + (y - r * 1.35) + " m" + -r * 0.7 + " 0 h" + r * 0.7 + " v" + r * 0.7 + '"/></g>'; }
  function pnl(x) { return '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>'; }

  // ---- a hullám a készülék előtt és után: egy teljes lengés, 20 ezredmásodperc
  function wave(x0, y0, a, w, sh) { for (var d = "", i = 0; i <= 80; i++) d += (i ? " L" : "M") + (x0 + w * i / 80).toFixed(1) + " " + (y0 - a * Math.sin(2 * Math.PI * i / 80 - sh * RAD)).toFixed(1); return d; }
  function wavePanel() {
    var x = -26;
    return pnl(x) + '<path class="ln thin" d="M' + (x + 24) + " 812 H" + (x + 516) + '"/><path class="p-a" d="' + wave(x + 24, 812, 92, 492, 0) + '"/><path class="p-b" data-k="w" d=""/><path class="p-a" d="M' + (x + 40) + ' 684 h26"/>' + mu(x + 74, 689, tr("a készülék előtt", "before the device"), "start") + '<path class="p-b" d="M' + (x + 280) + ' 684 h26"/>' + mu(x + 314, 689, tr("utána", "after it"), "start") + k(x + 270, 946, "", "middle", "wt");
  }
  // ---- honnan jön az elfordítás: a másik két fázis különbsége épp merőleges az elsőre
  function phasePanel() {
    var x = 560, ox = x + 130, oy = 906, sx = x + 410, sy = 862, r = 74;
    return pnl(x) + '<path class="p-ref" d="M' + (ox - 60) + " " + oy + " H" + (ox + 130) + '"/><path class="p-a" d="M' + ox + " " + oy + " V" + (oy - 180) + '"/><path class="p-b" data-k="vb" d=""/><path class="p-c" data-k="vc" d=""/><circle class="p-dot" cx="' + ox + '" cy="' + oy + '" r="4"/>' + mu(ox + 10, 946, tr("a fázis elfordul", "the phase turns"), "middle") +
      '<path class="p-a" d="M' + (x + 262) + ' 672 h24"/>' + mu(x + 296, 677, tr("előtte", "before"), "start") + '<path class="p-b" d="M' + (x + 262) + ' 700 h24"/>' + mu(x + 296, 705, tr("utána", "after"), "start") + '<path class="p-c" d="M' + (x + 262) + ' 728 h24"/>' + mu(x + 296, 733, tr("a hozzáadott szelet", "the added slice"), "start") +
      '<path class="p-a" d="M' + sx + " " + sy + " V" + (sy - r) + '"/><path class="p-ref" d="M' + sx + " " + sy + " L" + (sx + r * 0.866).toFixed(1) + " " + (sy + r / 2) + " M" + sx + " " + sy + " L" + (sx - r * 0.866).toFixed(1) + " " + (sy + r / 2) + '"/><path class="p-c" d="M' + (sx - r * 0.866).toFixed(1) + " " + (sy + r / 2) + " H" + (sx + r * 0.866).toFixed(1) + '"/>' + mu(sx, 946, tr("a másik két fázisból", "from the other two"), "middle");
  }
  // ---- fokozatkapcsoló: a tekercs kivezetései és a rajtuk lépkedő érintkező
  function tapPanel() {
    var x = 1146, s = pnl(x), i, y, d = "M" + (x + 150) + " 696";
    for (i = 0; i < 13; i++) d += " a9 8 0 0 0 0 16";
    s += '<path class="p-coil" d="' + d + '"/>';
    for (i = 0; i < 13; i++) { y = 704 + i * 16; s += '<path class="ln thin" d="M' + (x + 150) + " " + y + " H" + (x + 194) + '"/><circle class="p-dot" cx="' + (x + 198) + '" cy="' + y + '" r="3.4"/>'; }
    s += '<path class="ln m" d="M' + (x + 262) + ' 696 V912"/><g class="p-arm" data-k="arm"><path class="p-b" style="stroke-dasharray:none" d="M' + (x + 206) + " 800 H" + (x + 262) + '"/><circle class="p-pt" cx="' + (x + 204) + '" cy="800" r="7"/></g>';
    return s + mu(x + 122, 709, tr("visszafog", "holds back"), "end") + mu(x + 122, 805, "0°", "end") + mu(x + 122, 901, tr("rásegít", "pushes on"), "end") + k(x + 400, 752, "", "middle", "deg") + mu(x + 400, 776, tr("elfordítás most", "phase shift now"), "middle") + k(x + 400, 846, "", "middle", "p1") + mu(x + 400, 870, tr("a közvetlen úton", "on the direct path"), "middle") + mu(x + 270, 950, tr("a tekercs kivezetései és a mozgó érintkező", "taps of the winding and the moving contact"), "middle");
  }
  // ---- a készülék: két tartály, a soros egység a vezetékben, a gerjesztő egység mellette
  function devPanel() {
    var x = 1732, B = 916, s = pnl(x) + '<path class="p-soil" d="M' + x + " " + B + " H" + (x + 540) + " V964 Q" + (x + 540) + " 974 " + (x + 530) + " 974 H" + (x + 10) + " Q" + x + " 974 " + x + ' 964 Z"/>', fins = function (x0, n, y) { for (var d = "", i = 0; i < n; i++) d += "M" + (x0 + i * 6) + " " + y + " V" + (B - 16); return '<path class="ln thin" d="' + d + '"/>'; }, bush = function (a, top, h) { return a.map(function (v) { return '<path class="p-bu" d="M' + (x + v) + " " + top + " V" + (top - h) + '"/>'; }).join(""); };
    s += '<g data-p="exc"><path class="w o" d="M' + (x + 74) + " 800 H" + (x + 222) + " V" + B + " H" + (x + 74) + ' Z"/>' + fins(x + 46, 5, 812) + bush([92, 124, 156], 800, 30); [86, 118, 150].forEach(function (v) { s += '<path class="p-cu" d="M' + (x + v) + " 822 h22 v78 h-22 Z" + '"/>'; });
    s += '<path class="w" d="M' + (x + 184) + " 782 h26 v18 h-26 Z M" + (x + 188) + " 800 h18 v92 h-18 Z" + '"/><path class="ln thin" d="M' + (x + 188) + " 816 h18 M" + (x + 188) + " 832 h18 M" + (x + 188) + " 848 h18 M" + (x + 188) + " 864 h18 M" + (x + 188) + ' 880 h18"/></g>';
    s += '<g data-p="ser"><path class="w o" d="M' + (x + 312) + " 780 H" + (x + 474) + " V" + B + " H" + (x + 312) + ' Z"/>' + fins(x + 480, 5, 796) + bush([330, 366, 420, 456], 780, 34); [324, 372, 420].forEach(function (v) { s += '<path class="p-cu" d="M' + (x + v) + " 804 h36 v96 h-36 Z" + '"/>'; });
    s += '<path class="w" d="M' + (x + 222) + " 836 H" + (x + 312) + " V858 H" + (x + 222) + ' Z"/><path class="air fl p-g" d="M' + (x + 222) + " 847 H" + (x + 312) + '"/></g>';
    s += '<g data-p="wire"><path class="p-l" d="M' + x + " 742 H" + (x + 348) + " V746 M" + (x + 438) + " 746 V742 H" + (x + 540) + '"/><path class="air fl p-f" d="M' + x + " 742 H" + (x + 348) + " M" + (x + 438) + " 742 H" + (x + 540) + '"/><path class="ln thin" d="M' + (x + 330) + " 746 H" + (x + 366) + " M" + (x + 420) + " 746 H" + (x + 456) + " M" + (x + 124) + " 742 V770 M" + (x + 92) + " 770 H" + (x + 156) + '"/></g>';
    return s + mu(x + 148, 950, tr("gerjesztő egység", "exciting unit"), "middle") + mu(x + 393, 950, tr("soros egység", "series unit"), "middle") + dt(x + 197, 772, tr("fokozatkapcsoló", "tap changer"), "middle") + mu(x + 20, 728, tr("távvezeték", "line"), "start") + dt(x + 267, 826, tr("kábel", "cable"), "middle");
  }
  // ---- körforgás a szomszéd országokon át (vázlat, nem térkép)
  function loopPanel() {
    var x = 2318, L = "M" + (x + 196) + " 716 H" + (x + 372) + " Q" + (x + 412) + " 716 " + (x + 412) + " 752 V848 Q" + (x + 412) + " 884 " + (x + 372) + " 884 H" + (x + 196), S = "M" + (x + 140) + " 744 V856", blob = function (a, b, w) { return '<ellipse class="p-land" cx="' + (x + a) + '" cy="' + b + '" rx="' + w + '" ry="28"/>'; };
    return pnl(x) + blob(140, 716, 62) + blob(140, 884, 62) + blob(412, 744, 80) + blob(412, 858, 80) + '<path class="p-ref" d="M' + (x + 272) + " 660 V930 M" + (x + 272) + " 800 H" + (x + 520) + '"/><path class="p-l big" d="' + S + '"/><path class="air fl p-f" d="' + S + '"/><path class="p-l lp" data-k="lp" d="' + L + '"/><path class="air fl p-g" d="' + L + '"/>' + sym(x + 272, 716, 13) + sym(x + 272, 884, 13) +
      mu(x + 140, 678, tr("Észak-Németország", "northern Germany"), "middle") + mu(x + 140, 930, tr("Dél-Németország", "southern Germany"), "middle") + mu(x + 412, 702, tr("Lengyelország", "Poland"), "middle") + mu(x + 412, 906, tr("Csehország", "Czechia"), "middle") + mu(x + 270, 960, tr("vázlat, nem térkép", "sketch, not a map"), "middle");
  }
  // ---- fázistoló és egyenáramú összeköttetés
  function cmpPanel() {
    var x = 2904, s = pnl(x) + k(x + 344, 684, tr("fázistoló", "phase shifter"), "middle") + k(x + 468, 684, "HVDC", "middle") + '<path class="ln thin" d="M' + (x + 20) + " 698 H" + (x + 520) + '"/>', y = 736;
    [[tr("irányítja a teljesítményt", "directs the power"), 1, 1], [tr("meglévő vonalba beköthető", "fits an existing line"), 1, 0], [tr("azonnal szabályoz", "controls at once"), 0, 1], [tr("külön hálózatokat köt össze", "links separate grids"), 0, 1]].forEach(function (r) { s += mu(x + 24, y + 5, r[0], "start"); [r[1], r[2]].forEach(function (v, i) { var c = x + 344 + i * 124; s += v ? '<path class="s-yes" d="M' + (c - 10) + " " + y + ' l7 8 l14 -16"/>' : '<path class="s-no" d="M' + (c - 9) + " " + y + ' h18"/>'; }); y += 56; });
    return s;
  }

  function svg() {
    return land() + '<g data-p="wave">' + wavePanel() + '</g><g data-p="phase">' + phasePanel() + '</g><g data-p="tap">' + tapPanel() + '</g><g data-p="dev">' + devPanel() + '</g><g data-p="loop">' + loopPanel() + '</g><g data-p="cmp">' + cmpPanel() + "</g>";
  }
  function pc(x) { return [x - 18, 628, 576, 357.1]; }
  var CAM = { all: [-40, -200, 1130, 700.6], path: [138, -80, 800, 496], wave: pc(-26), phase: pc(560), tap: pc(1146), dev: pc(1732), loop: pc(2318), cmp: pc(2904) };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.pstPhysics(st.v), n0 = T.pstPhysics(0), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, W = ["land", "ends", "far", "direct", "pst"], M = function (v) { return "<b>" + nf(v, 0) + " MW</b>"; }, dg = nf(p.a, 0) + "°";
    var split = p.hot ? tr("A közvetlen út túlterhelt: " + M(p.P1) + " megy rajta a megengedett " + nf(D.lim, 0) + " helyett.", "The direct path is overloaded: it carries " + M(p.P1) + " instead of the permitted " + nf(D.lim, 0) + ".") : tr(dg + " elfordításnál a közvetlen út " + M(p.P1) + "-ot visz, a kerülő " + M(p.P2) + "-ot.", "At a shift of " + dg + " the direct path carries " + M(p.P1) + " and the detour " + M(p.P2) + ".");
    var asm = small("Számolt példa, veszteség nélkül: összesen " + nf(D.P, 0) + " MW, két vezeték (" + D.L[0] + " és " + D.L[1] + " km), vezetékenként " + nf(D.lim, 0) + " MW határral. Ezek feltevések.", "Calculated example without losses: " + nf(D.P, 0) + " MW in all, two lines (" + D.L[0] + " and " + D.L[1] + " km), a limit of " + nf(D.lim, 0) + " MW per line. These are assumptions.");
    var idle = tr("Most nincs elfordítás: a hullám ugyanúgy jön ki, ahogy bement.", "There is no shift now: the wave leaves just as it came in.");
    return [
      { id: "all", cam: "all", on: W, inset: "load", set: 12,
        kick: tr("Az egész", "The whole"), title: tr("Terelő a távvezetéken", "A diverter on the power line"),
        text: tr("<p>Két út vezet a szélerőművektől a városig. A rövid gyorsan <b>megtelik</b>, a hosszún még volna hely.</p><p>A <b>fázistoló transzformátor</b> a rövid útból a hosszúra tereli a fölösleget. Nem termel, nem tárol, csak elosztja a terhet.</p>", "<p>Two paths lead from the wind turbines to the city. The short one <b>fills up</b> quickly, the long one still has room.</p><p>The <b>phase-shifting transformer</b> diverts the excess from the short path to the long one. It does not generate or store, it only shares out the load.</p>"),
        calc: split + asm },
      { id: "path", cam: "path", on: W, inset: "load", set: 0,
        kick: tr("Két út", "Two paths"), title: tr("Az energia a könnyebb úton megy", "Energy takes the easier path"),
        text: tr("<p>A hálózatban nem lehet megmondani, merre menjen a villamos energia. Minden úton megy egyszerre, de a <b>rövidebben</b> sokkal több.</p><p>Így fordulhat elő, hogy az egyik vezeték túlterhelt, miközben a másik félig üres.</p>", "<p>In the grid you cannot tell electricity which way to go. It takes every path at once, but far more goes along the <b>shorter</b> one.</p><p>This is how one line can be overloaded while the other is half empty.</p>"),
        calc: split + small("Számolva. Készülék nélkül " + nf(D.none, 0) + " MW jutna a közvetlen útra; a készülék már elfordítás nélkül is fékez egy kicsit, mert maga is ellenállást jelent a hullámnak.", "Calculated. Without the device the direct path would get " + nf(D.none, 0) + " MW; the device slows the flow a little even without a shift, because it resists the wave itself.") },
      { id: "wave", cam: "wave", on: ["wave"], set: 12,
        kick: tr("Hullám", "Wave"), title: tr("Egy parányi késés a kormány", "A tiny delay is the steering wheel"),
        text: tr("<p>A hálózat feszültsége másodpercenként ötvenszer leng. A teljesítmény onnan folyik, ahol a hullám <b>előbb</b> jár, oda, ahol <b>később</b>.</p><p>Ha a készülék késlelteti a hullámot, kisebb marad a különbség a vezeték két vége között, és kevesebb folyik át rajta.</p>", "<p>The voltage of the grid swings fifty times a second. Power flows from where the wave is <b>earlier</b> to where it is <b>later</b>.</p><p>If the device delays the wave, the difference between the two ends of the line gets smaller, and less flows through it.</p>"),
        calc: (p.on ? tr(dg + " elfordítás <b>" + nf(p.ms, 2) + " ezredmásodperc</b> késés.", "A shift of " + dg + " is a delay of <b>" + nf(p.ms, 2) + " milliseconds</b>.") : idle) + small("Számolva: egy teljes lengés 360°, és 20 ezredmásodpercig tart.", "Calculated: one full swing is 360° and takes 20 milliseconds.") },
      { id: "phase", cam: "phase", on: ["phase"], set: 18,
        kick: tr("A trükk", "The trick"), title: tr("Kölcsönvesz a másik két fázistól", "It borrows from the other two phases"),
        text: tr("<p>A távvezetéken három fázis fut, egymáshoz képest eltolva. A másik kettő különbsége épp <b>merőleges</b> az elsőre.</p><p>A készülék ebből ad hozzá egy szeletet. A hullám nagysága alig változik, de <b>elfordul</b>. Mindhárom fázissal ugyanezt teszi.</p>", "<p>A power line carries three phases, shifted relative to each other. The difference of the other two is exactly <b>perpendicular</b> to the first.</p><p>The device adds a slice of this. The size of the wave hardly changes, but it <b>turns</b>. It does the same with all three phases.</p>"),
        calc: (p.on ? tr(dg + "-hoz a hálózati feszültség <b>" + nf(p.add, 0) + " %-át</b> kell hozzáadni.", "For " + dg + ", <b>" + nf(p.add, 0) + "%</b> of the grid voltage has to be added.") : idle) + small("Számolva, olyan készülékre, amely a feszültség nagyságát nem változtatja.", "Calculated for a device that leaves the size of the voltage unchanged.") },
      { id: "tap", cam: "tap", on: ["tap"], set: 12,
        kick: tr("Fokozatkapcsoló", "Tap changer"), title: tr("Fokról fokra, terhelés alatt", "Step by step, under load"),
        text: tr("<p>A szelet nagyságát a <b>fokozatkapcsoló</b> állítja. A tekercsnek sok kivezetése van, és egy érintkező lépked közöttük, kikapcsolás nélkül.</p><p>A másik irányba is léphet: akkor nem visszafogja, hanem <b>rásegíti</b> a teljesítményt a vezetékre.</p>", "<p>The size of the slice is set by the <b>tap changer</b>. The winding has many taps, and a contact steps between them without switching off.</p><p>It can step the other way too: then it does not hold power back but <b>pushes</b> it onto the line.</p>"),
        calc: (p.on ? tr(dg + "-nál a közvetlen út " + M(p.P1) + "-ot visz, <b>" + nf(n0.P1 - p.P1, 0) + " MW-tal kevesebbet</b>, mint középállásban.", "At " + dg + " the direct path carries " + M(p.P1) + ", <b>" + nf(n0.P1 - p.P1, 0) + " MW less</b> than in the middle position.") : tr("A fokozatkapcsoló középen áll, ezért a hullám nem fordul el.", "The tap changer stands in the middle, so the wave does not turn.")) + small("Számolva. A lengyelországi Mikułowa készülékeinek egy szakcikk szerint 65 állása van.", "Calculated. The devices at Mikułowa in Poland have 65 positions, according to a published study.") },
      { id: "dev", cam: "dev", on: ["dev", "exc", "ser", "wire"], set: 12,
        kick: tr("A készülék", "The device"), title: tr("Két óriás egymás mellett", "Two giants side by side"),
        text: tr("<p>A <b>soros egység</b> magában a távvezetékben ül: a teljes teljesítmény átmegy rajta. A <b>gerjesztő egység</b> készíti el mellette a szeletet, és ebben van a fokozatkapcsoló is.</p><p>Az olajjal töltött tartályokat bordák és ventilátorok hűtik.</p>", "<p>The <b>series unit</b> sits in the power line itself: all of the power passes through it. Next to it the <b>exciting unit</b> makes the slice, and it also holds the tap changer.</p><p>The oil-filled tanks are cooled by fins and fans.</p>"),
        calc: tr("Egy német készülék <b>" + nf(D.S, 0) + " MVA</b>-t enged át, <b>±" + D.a + "°</b>-ot fordít, és üzemkészen <b>" + D.t + " tonna</b>.", "One German device lets <b>" + nf(D.S, 0) + " MVA</b> through, turns the phase by <b>±" + D.a + "°</b> and weighs <b>" + D.t + " tonnes</b> in operation.") + small("A gyártók (Siemens Energy, Reinhausen) közlése a német TenneT nyolc készülékéről; a tömeg a würgaui példányoké.", "Published by the manufacturers (Siemens Energy, Reinhausen) about eight devices of the German grid operator TenneT; the weight is that of the units at Wuergau.") },
      { id: "loop", cam: "loop", on: ["loop"], set: 16,
        kick: tr("A szomszédok", "The neighbours"), title: tr("Amikor a kerülő út egy másik ország", "When the detour is another country"),
        text: tr("<p>Az észak-németországi szél energiájának egy része <b>Lengyelországon és Csehországon át</b> jutott délre, mert arra is volt út. Ez az ottani vezetékeket terhelte.</p><p>Ezért a határokra fázistoló transzformátorokat tettek: ezek <b>visszafogják</b> a kerülő teljesítményt.</p>", "<p>Part of the wind energy of northern Germany reached the south <b>through Poland and Czechia</b>, because there was a path that way too. This loaded the lines there.</p><p>So phase-shifting transformers were placed at the borders: they <b>hold back</b> the power that takes the detour.</p>"),
        calc: tr("A lengyel–német határon a lengyel <b>Mikułowában</b> négy, a cseh–német határon a cseh <b>Hradecben</b> szintén négy ilyen készülék áll.", "Four such devices stand at <b>Mikułowa</b> on the Polish–German border and four at <b>Hradec</b> on the Czech–German border.") + small("Az ENTSO-E technológiai adatlapja szerint; a német oldalon Vierradenben és Röhrsdorfban is van. A nyilak vastagsága szemléltető.", "According to the ENTSO-E technology sheet; there are also some on the German side, at Vierraden and Roehrsdorf. The width of the arrows is illustrative.") },
      { id: "cmp", cam: "cmp", on: ["cmp"], set: 12,
        kick: tr("Mit nem tud?", "What can it not do?"), title: tr("Terel, de nem teremt helyet", "It diverts, but it makes no room"),
        text: tr("<p>Ha <b>minden út</b> megtelt, a fázistoló sem segít: akkor új vezeték kell, vagy kevesebb szállítás.</p><p>Az egyenáramú összeköttetés (<b>HVDC</b>) pontosabb és gyorsabb, de két átalakító állomás kell hozzá. A fázistolót elég a meglévő vonalba bekötni.</p>", "<p>If <b>every path</b> is full, the phase shifter does not help either: then a new line is needed, or less has to be moved.</p><p>A direct current link (<b>HVDC</b>) is more precise and faster, but it needs two converter stations. The phase shifter only has to be connected into the existing line.</p>"),
        calc: tr("A két út együtt most is " + M(p.P1 + p.P2) + "-ot visz: csak az elosztás változik.", "The two paths together still carry " + M(p.P1 + p.P2) + ": only the sharing changes.") + small("Számolva; a táblázat általános összevetés, nem egy adott készüléké.", "Calculated; the table is a general comparison, not of a given device.") },
      { id: "why", cam: "all", on: W, inset: "load", set: 16,
        kick: tr("Mire jó?", "What is it good for?"), title: tr("Több fér a meglévő vezetékekre", "More fits on the existing lines"),
        text: tr("<p>Új távvezetéket építeni sok évig tart. A fázistoló addig is <b>jobban kihasználja</b> azt, ami már megvan.</p><p>Így ritkábban kell leállítani a szélerőműveket azért, mert egyetlen vezeték megtelt.</p>", "<p>Building a new power line takes many years. Until then the phase shifter makes <b>better use</b> of what is already there.</p><p>So wind turbines have to be stopped less often just because a single line is full.</p>"),
        calc: split + asm }
    ];
  }
  function loadInset(st) {
    var p = T.pstPhysics(st.v), F = ' font-size="10.5" font-family="inherit"', s = 200 / 2000, row = function (y, t, v) { return '<text x="0" y="' + (y + 11) + '" fill="#a3b6b1"' + F + ">" + t + ": " + nf(v, 0) + ' MW</text><rect x="3" y="' + (y + 15) + '" width="200" height="10" rx="3" fill="#26323a"/><rect x="3" y="' + (y + 15) + '" width="' + (v * s).toFixed(1) + '" height="10" rx="3" fill="' + (v > D.lim ? "#ff8a5c" : "#7fd6a5") + '"/><path d="M' + (3 + D.lim * s) + " " + (y + 13) + ' v14" stroke="#dfe9ee"/>'; };
    return "<h4>" + tr("Terhelés", "Load") + '</h4><svg viewBox="0 0 210 76">' + row(0, tr("közvetlen út", "direct path"), p.P1) + row(30, tr("kerülő út", "detour"), p.P2) + '<text x="' + (3 + D.lim * s) + '" y="74" fill="#8ea3ad" text-anchor="middle"' + F + ">" + tr("határ: ", "limit: ") + nf(D.lim, 0) + "</text></svg>";
  }

  function apply(st, c) {
    var p = T.pstPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, txt = function (id, t) { each(id, function (e) { e.textContent = t; }); }, R = 180, ox = 690, oy = 906, r = p.a * RAD, tx = (ox + R * Math.sin(r)).toFixed(1), ty = (oy - R * Math.cos(r)).toFixed(1);
    [p.P1, p.P2].forEach(function (v, i) { each("l" + (i + 1), function (e) { e.style.strokeWidth = (1.5 + v / 260).toFixed(2) + "px"; e.classList.toggle("hot", v > D.lim); }); each("p" + (i + 1), function (e) { e.textContent = nf(v, 0) + " MW"; e.classList.toggle("hot", v > D.lim); }); });
    each("w", function (e) { e.setAttribute("d", wave(-2, 812, 92, 492, p.a)); }); txt("wt", p.on ? nf(p.a, 0) + "° = " + nf(p.ms, 2) + " ms" : tr("nincs késés", "no delay")); txt("deg", nf(p.a, 0) + "°");
    each("vb", function (e) { e.setAttribute("d", "M" + ox + " " + oy + " L" + tx + " " + ty); }); each("vc", function (e) { e.setAttribute("d", "M" + ox + " " + (oy - R) + " L" + tx + " " + ty); });
    each("arm", function (e) { e.style.transform = "translateY(" + (-96 * p.a / D.a).toFixed(1) + "px)"; }); each("lp", function (e) { e.style.strokeWidth = (7 - 5 * p.a / D.a).toFixed(2) + "px"; });
  }

  T.register("pst", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: D.a, step: 1, def: 12, hu: "Elfordítás", en: "Phase shift", fmt: function (v) { return nf(v, 0) + "°"; } },
    insets: [{ id: "load", pos: "l", w: 226, dyn: true, html: loadInset }],
    aria: function () { return tr("Fázistoló transzformátor animált rajza két párhuzamos távvezetékkel, lépésenként nagyítva", "Animated drawing of a phase-shifting transformer with two parallel power lines, zoomed step by step"); },
    src: function () { return tr("Szemléltető példa: egy rövid és egy hosszú 400 kV-os út két pont között; nem egy konkrét hálózat, és nem méretarányos rajz.", "Illustrative example: a short and a long 400 kV path between two points; not a specific grid, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
