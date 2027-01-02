/* EuroPhase – vezetett jelenet: hulladékhasznosító mű (E28a), a GFTour nyilvántartásába regisztrálva.
   A csúszka a távhőigény; a tűz közben egyformán ég, mert a hulladék mindig érkezik. A fizika tiszta függvény (GFTour.wtePhysics); levezetés és források: docs/40.
   Szemléltető példamű, közölt adatokhoz igazítva; nem egy konkrét mű mérése. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // W: hulladék (t/h); H: fűtőérték (MJ/kg); eb: a kazán hatásfoka; e0: nettó villamos hatásfok távhő nélkül; own: önfogyasztás (MWh/t); Q: legnagyobb távhő (MW);
  // beta: ennyi MW villamos teljesítmény vész el 1 MW távhőért; dh: a gőz és a tápvíz hőtartalmának különbsége (kJ/kg); slag, res: salak és szűrőmaradék a tömeg részeként; co2: t/t; bio: a növényi eredetű rész
  var D = { W: 60, H: 9.8, eb: 0.82, e0: 0.22, own: 0.1, Q: 80, beta: 0.18, dh: 2659, p: 45, t: 400, slag: 0.21, res: 0.05, co2: 1, bio: 0.63, truck: 8 };
  T.wtePhysics = function (v) {
    var x = Math.max(0, Math.min(100, +v || 0)) / 100, F = D.W * D.H / 3.6, St = F * D.eb, own = D.W * D.own, Q = x * D.Q, G = D.e0 * F + own - D.beta * Q, P = G - own, co2 = D.W * D.co2, fos = co2 * (1 - D.bio);
    return { x: x, W: D.W, F: F, St: St, steam: St * 3.6 / D.dh * 1000, loss: F - St, own: own, Q: Q, G: G, P: P, cond: St - G - Q, use: (P + Q) / F, eta: P / F, slag: D.W * D.slag, res: D.W * D.res, gas: D.W * (1 - D.slag - D.res), co2: co2, bio: co2 * D.bio, fos: fos, perUse: 1000 * fos / (P + Q) };
  };
  T.WTE = D;

  // ---------------------------------------------------------------- rajz (talajszint y = 350; balról jobbra: bunker, tűztér és kazán, füstgáztisztítás, kémény, turbina, távhő; a pincében a salak)
  var G = 350, AX = 214;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function far(x, y, t, a) { return mu(x, y, t, a).replace('class="mu"', 'class="mu z1"'); }   // kis kijelzőn az áttekintő képen nem fér el; a saját lépésénél látszik
  function pipe(d, cls) { return '<path class="pip ' + (cls || "") + '" d="' + d + '"/>'; }
  function flow(d, cls, id) { return '<path class="air fl ' + cls + '"' + (id ? ' data-k="' + id + '"' : "") + ' d="' + d + '"/>'; }
  function both(d, p, f, id) { return pipe(d, p) + flow(d, f, id); }
  function flame(x, y, k) { return '<path class="flame" d="M' + x + " " + y + " c" + (-9 * k) + " " + (-10 * k) + " " + (-4 * k) + " " + (-20 * k) + " 0 " + (-30 * k) + " c" + (2 * k) + " " + (8 * k) + " " + (12 * k) + " " + (14 * k) + " " + (10 * k) + " " + (24 * k) + " c" + (-1 * k) + " " + (5 * k) + " " + (-6 * k) + " " + (7 * k) + " " + (-10 * k) + " " + (6 * k) + ' Z"/>'; }
  // szemét: négyféle folt, mindig ugyanazon a helyen (nem véletlen)
  function bags(x, y, w, h, n, r) { var s = "", i, a, b; for (i = 0; i < n; i++) { a = (0.37 + i * 0.7548777) % 1; b = (0.61 + i * 0.5698403) % 1; s += '<circle class="wb w' + ((i * i + (i >> 1)) % 4) + '" cx="' + (x + w * a).toFixed(1) + '" cy="' + (y + h * b).toFixed(1) + '" r="' + (r + (i % 3) * 0.9).toFixed(1) + '"/>'; } return s; }
  function turb(x, l, y0, y1) { var s = "", i, u, r; for (i = 1; i < 5; i++) { u = i / 5; r = y0 + (y1 - y0) * u; s += "M" + (x + l * u).toFixed(1) + " " + (AX - r + 3).toFixed(1) + " V" + (AX + r - 3).toFixed(1); } return '<path class="w" d="M' + x + " " + (AX - y0) + " L" + (x + l) + " " + (AX - y1) + " V" + (AX + y1) + " L" + x + " " + (AX + y0) + ' Z"/><path class="ln thin" d="' + s + '"/>'; }

  function ib(x, y, t, id) { return '<text x="' + x + '" y="' + y + '" class="ib" text-anchor="middle"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  // egy tonna hulladék tömege a pince alatt: 0–1000 kg = 296 képpont
  function massPanel() {
    var x = 362, w = 296, y = 486, a = w * D.slag, b = w * D.res, kg = function (q) { return nf(1000 * q, 0) + " kg"; };
    return '<rect class="wm-s" x="' + x + '" y="' + y + '" width="' + (a - 1) + '" height="18" rx="1.5"/><rect class="wm-r" x="' + (x + a) + '" y="' + y + '" width="' + (b - 1) + '" height="18" rx="1"/><rect class="wm-g" x="' + (x + a + b) + '" y="' + y + '" width="' + (w - a - b) + '" height="18" rx="1.5"/>' +
      k(x + a / 2, y - 4, tr("salak", "bottom ash")) + ib(x + a / 2, y + 11, kg(D.slag)) + k(x + a + b + (w - a - b) / 2, y - 4, tr("elég, gázzá alakul", "burns and turns into gas")) + ib(x + a + b + (w - a - b) / 2, y + 11, kg(1 - D.slag - D.res)) +
      '<path class="ln thin" d="M' + (x + a + b / 2) + " " + (y + 19) + " V" + (y + 27) + " H" + (x + a + b / 2 + 5) + '"/>' + k(x + a + b / 2 + 7, y + 29, tr("szűrőmaradék, ", "filter residue, ") + kg(D.res), "start") + mu(x + w, y + 29, tr("egy tonna hulladékból", "from one tonne of waste"), "end");
  }
  // a tűz hőjéből hasznosított rész a távhőigény függvényében
  var EX = 590, EY = 706, EW = 420, EH = 180;
  function ex(v) { return (EX + EW * v / 100).toFixed(1); }
  function ey(e) { return (EY - EH * e / 80).toFixed(1); }
  function usePanel() {
    var s = '<rect class="pnl" x="524" y="470" width="540" height="291" rx="10"/>' + mu(548, 498, tr("a tűz hőjéből hasznosul, %", "share of the fire’s heat that is used, %"), "start"), v, top = "", mid = "";
    [0, 20, 40, 60, 80].forEach(function (q) { s += '<path class="ln thin gr" d="M' + EX + " " + ey(q) + " H" + (EX + EW) + '"/>' + mu(EX - 8, +ey(q) + 4, nf(q, 0), "end"); });
    for (v = 0; v <= 100; v += 10) { var p = T.wtePhysics(v); top += (v ? " L" : "M") + ex(v) + " " + ey(100 * p.use); mid = " L" + ex(v) + " " + ey(100 * p.eta) + mid; }
    s += '<path class="wa-q" d="' + top + mid + ' Z"/><path class="wa-e" d="M' + ex(0) + " " + ey(0) + mid.trim().replace(/^L/, " L").split(" L").filter(Boolean).reverse().map(function (q) { return " L" + q; }).join("") + " L" + ex(100) + " " + ey(0) + ' Z"/>';
    [0, 50, 100].forEach(function (q) { s += mu(ex(q), EY + 19, nf(q, 0), "middle"); });
    s += mu(EX + EW, EY + 38, tr("távhőigény, %", "district heat demand, %"), "end") + ib(+ex(80), +ey(34), tr("távhő", "district heat")) + ib(+ex(24), +ey(7), tr("villamos energia", "electricity"));
    return s + '<path class="ln" data-k="us-c" d="M0 0"/><circle class="pq-d" data-k="us-d" cx="0" cy="0" r="6.5"/>';
  }
  // szén-dioxid: egy tonna hulladékból, és egy hasznos MWh-ra
  var CX = 1290, CS = 220 / 700;
  function co2Panel() {
    var x = 1114, w = 420, s = '<rect class="pnl" x="1090" y="470" width="470" height="291" rx="10"/>' + mu(x, 500, tr("szén-dioxid egy tonna hulladékból", "carbon dioxide from one tonne of waste"), "start"), f = tr("fosszilis eredetű", "fossil origin");
    s += '<rect class="wc-b" x="' + x + '" y="536" width="' + (w * D.bio - 2) + '" height="46" rx="3"/><rect class="wc-f" x="' + (x + w * D.bio) + '" y="536" width="' + w * (1 - D.bio) + '" height="46" rx="3"/>' + k(x, 526, tr("növényi eredetű", "plant origin"), "start") + k(x + w, 526, f, "end") + ib(x + w * D.bio / 2, 564, nf(1000 * D.bio, 0) + " kg") + ib(x + w * (1 + D.bio) / 2, 564, nf(1000 * (1 - D.bio), 0) + " kg");
    s += mu(x, 624, tr("fosszilis rész egy hasznos MWh-ra", "fossil part per useful MWh"), "start");
    [["w0", tr("távhő nélkül", "no district heat")], ["w1", tr("most", "now")]].forEach(function (r, i) { var y = 642 + i * 48; s += k(CX - 10, y + 22, r[1], "end") + '<rect class="wc-f" data-k="' + r[0] + '" x="' + CX + '" y="' + y + '" width="0" height="32" rx="3"/>' + k(CX, y + 22, "", "start", r[0] + "t"); });
    return s;
  }

  function svg() {
    var s = '<path class="ground" d="M-600 ' + G + ' H2200 V1000 H-600 Z"/>', i, L = "M";
    // bunker, daru
    s += '<g data-p="bunk"><path class="cut" d="M84 ' + G + " H226 V446 H84 Z" + '"/><path class="w" d="M76 ' + G + " H84 V446 H226 V262 H234 V454 H76 Z" + '"/><path class="ln" d="M84 ' + G + " V84 L160 66 L292 84 V126" + '"/><path class="ln thin" d="M84 ' + G + ' V262"/>' + bags(94, 352, 124, 86, 74, 6.4) + bags(112, 326, 88, 34, 24, 6.2) + mu(155, 472, tr("bunker", "bunker"), "middle") + "</g>";
    s += '<g data-p="truck"><path class="w" d="M18 326 V272 L74 250 V326 Z"/><path class="w o" d="M-6 326 V296 H14 V326 Z"/><circle class="w" cx="8" cy="338" r="11"/><circle class="w" cx="58" cy="338" r="11"/>' + bags(76, 290, 16, 34, 6, 4) + mu(34, 236, tr("kukásautó", "waste truck"), "middle") + "</g>";
    s += '<g data-p="crane"><path class="ln m" d="M92 106 H290"/><rect class="w" x="138" y="97" width="34" height="14" rx="3"/><path class="ln" d="M149 111 V206 M161 111 V206"/><path class="w o" d="M138 206 H172 L182 232 L166 250 L155 236 L144 250 L128 232 Z"/>' + bags(140, 232, 30, 14, 7, 4.4) + far(182, 200, tr("markoló", "grab"), "start") + "</g>";
    // garat, rostély, tűztér
    s += '<g data-p="grate"><path class="w o" d="M246 128 H300 L284 172 V236 H262 V172 Z"/>' + bags(256, 136, 32, 28, 9, 4.6) + bags(264, 178, 16, 54, 9, 4.4) + far(238, 122, tr("garat", "hopper"), "end") + '<path class="w o" style="stroke:none" d="M262 236 V268 L388 326 H414 V262 L394 236 Z"/><path class="ln" d="M306 236 H262 V268 L388 326 H414 V262 L394 236 H352"/>';
    for (i = 0; i < 6; i++) s += '<circle class="w" cx="' + (280 + i * 19) + '" cy="' + (276 + i * 9) + '" r="9.4"/><path class="ln thin" d="M' + (274 + i * 19) + " " + (276 + i * 9) + " h12 M" + (280 + i * 19) + " " + (270 + i * 9) + ' v12"/>';
    s += bags(268, 252, 18, 10, 5, 4.2) + bags(288, 262, 22, 8, 5, 3.8) + '<path class="air fl hot" d="M270 296 L276 288 M306 316 L312 304 M344 332 L350 320"/>' + far(306, 340, tr("levegő", "air"), "middle") + "</g>";
    s += '<g data-p="fire">' + flame(322, 272, 1.5) + flame(340, 282, 1.9) + flame(358, 288, 1.4) + flame(374, 296, 0.9) + flow("M329 218 V96", "exg") + "</g>";
    // kazán: három huzam
    s += '<g data-p="boil"><path class="w o" style="stroke:none" d="M306 236 V62 Q306 50 318 50 H452 Q464 50 464 62 V212 L446 232 L428 212 H414 L396 232 L378 212 V94 Q378 84 368 84 H362 Q352 84 352 94 V236 Z"/><path class="ln" d="M306 236 V62 Q306 50 318 50 H452 Q464 50 464 62 V212 L446 232 L428 212 H414 L396 232 L378 212 V94 Q378 84 368 84 H362 Q352 84 352 94 V236 M421 60 V188"/><path class="ln thin" d="M312 72 V232 M318 72 V232 M340 90 V232 M346 90 V232"/><path class="ln" d="M386 104 H413 V114 H386 V124 H413 V134 H386 V144 H413 V154 H386"/><path class="ln" d="M429 92 H457 V102 H429 V112 H457 V122 H429 V132 H457 V142 H429"/>' +
      flow("M329 96 Q329 66 366 66 Q398 66 398 90 V196 Q400 212 420 208 Q443 204 443 190 V80 H470", "exg") + '<ellipse class="w" cx="382" cy="36" rx="22" ry="12"/><path class="ln thin" d="M362 38 H402"/>' + mu(382, 16, tr("kazán", "boiler"), "middle") + "</g>";
    // füstgáztisztítás
    s += '<g data-p="clean">' + both("M464 80 H514 V112", "ex", "exg") + '<path class="w o" d="M486 128 Q486 112 502 112 H526 Q542 112 542 128 V256 L522 296 H506 L486 256 Z"/><path class="ln thin" d="M514 124 L494 168 M514 124 L504 172 M514 124 V176 M514 124 L524 172 M514 124 L534 168"/>' + both("M542 238 H574", "ex", "exg") + '<path class="w o" d="M574 150 H660 V252 L646 290 L632 252 L617 290 L602 252 L588 290 L574 252 Z"/>';
    for (i = 0; i < 7; i++) s += '<path class="ln thin" d="M' + (581 + i * 11) + " 166 V238 M" + (586 + i * 11) + ' 166 V238"/>';
    s += '<path class="ln" d="M574 162 H660"/>' + far(514, 326, tr("mosótorony", "spray tower"), "middle") + far(617, 142, tr("zsákos szűrő", "bag filter"), "middle") + both("M514 296 V306 H646 V290", "dsp", "dst") + "</g>";
    s += '<g data-p="stk"><path class="w o" d="M716 ' + G + " L722 -74 H740 L746 " + G + ' Z"/><path class="ln thin" d="M721 -40 H741 M721 -18 H741"/>' + both("M660 158 H684 V322 H718", "ex", "exg") + '<circle class="w" cx="684" cy="240" r="15"/><path class="ln thin" d="M684 226 V254 M670 240 H698"/>' + flow("M731 316 V-70 M731 -80 C731 -92 738 -96 748 -102", "exg") + mu(752, -56, tr("kémény", "stack"), "start") + "</g>";
    // salak a pincében: vizes fürdő, szalag, mágnes
    s += '<g data-p="slag"><path class="cut" d="M360 ' + G + ' H660 V449 H360 Z"/><path class="w o" d="M378 326 H424 V362 L412 392 H378 Z"/><path class="wtr" d="M379 366 H421 L412 391 H379 Z"/>' + '<path class="ln m" d="M404 396 L560 372"/><circle class="w" cx="404" cy="398" r="5"/><circle class="w" cx="560" cy="374" r="5"/>';
    for (i = 0; i < 9; i++) s += '<circle class="sl" cx="' + (414 + i * 17) + '" cy="' + (389 - i * 2.6).toFixed(1) + '" r="' + (3.4 + (i % 3) * 0.6) + '"/>';
    s += '<path class="w" d="M478 352 H518 V362 H478 Z"/><path class="ln" d="M488 362 V370 M498 362 V368 M508 362 V367"/><path class="sl" d="M556 448 L586 404 L616 448 Z"/><path class="ir" d="M622 448 L636 424 L652 448 Z"/>' + mu(400, 420, tr("vízfürdő", "water bath"), "middle") + mu(522, 360, tr("mágnes", "magnet"), "start") + mu(586, 462, tr("salak", "ash"), "middle") + mu(636, 462, tr("vas", "iron"), "middle") + "</g>";
    // gőz és tápvíz a csőhídon
    s += '<g data-p="stm">' + both("M404 34 H700 V-6 H792 V188", "stp", "stm") + mu(560, 26, "400 °C", "middle") + "</g>";
    s += '<g data-p="feed">' + both("M868 318 V332 H770 V64 H466", "wt", "wat") + "</g>";
    // turbina, generátor, kondenzátor
    s += '<g data-p="turb"><path class="ln m" d="M776 ' + AX + ' H940"/>' + turb(782, 34, 12, 24) + turb(822, 62, 20, 42) + mu(852, 160, tr("turbina", "turbine"), "middle") + "</g>";
    s += '<g data-p="gen" class="e"><rect class="w" x="908" y="193" width="52" height="42" rx="4"/><circle class="ln" cx="934" cy="214" r="12"/><path class="ln" d="M928 214 q3 -7 6 0 t6 0"/><path class="elb" d="M960 214 H984 V120"/><path class="el" data-k="el" d="M960 214 H984 V120"/>' + k(934, 184, "", "middle", "pw") + mu(984, 110, tr("hálózat", "grid"), "middle") + "</g>";
    s += '<g data-p="cond">' + both("M868 256 V288", "stp", "stm", "cs") + '<rect class="w o" x="844" y="288" width="52" height="30" rx="6"/><path class="ln thin" d="M850 296 H890 M850 303 H890 M850 310 H890"/>' + both("M896 296 H916 M916 310 H896", "wt", "cw", "cs") + mu(902, 336, tr("hűtés", "cooling"), "middle") + "</g>";
    // távhő: hőcserélő és vezetékpár a talajban, házak
    s += '<g data-p="heat">' + both("M826 236 V292", "stp", "stm", "hs") + '<rect class="w o" x="792" y="292" width="44" height="34" rx="5"/><path class="ln" d="M798 318 L806 300 L814 318 L822 300 L830 318"/>' + both("M808 326 V372 H966 V350", "ho", "hot", "hs") + both("M986 350 V388 H796 V326", "wt", "cw", "hs");
    [[934, 300, 34], [970, 282, 34], [1006, 306, 30]].forEach(function (h) { s += '<path class="w" d="M' + h[0] + " " + G + " V" + h[1] + " l" + h[2] / 2 + " -16 l" + h[2] / 2 + " 16 V" + G + ' Z"/><path class="win" d="M' + (h[0] + 6) + " " + (h[1] + 10) + " h7 v8 h-7 Z M" + (h[0] + h[2] - 13) + " " + (h[1] + 10) + ' h7 v8 h-7 Z"/>'; });
    s += k(886, 407, "", "middle", "qh") + "</g>";
    return s + '<g data-p="mass">' + massPanel() + '</g><g data-p="use">' + usePanel() + '</g><g data-p="cotwo">' + co2Panel() + "</g>";
  }
  var CAM = { all: [-24, -128, 1090, 675.8], bunk: [-34, 78, 620, 384.4], grate: [204, 180, 272, 168.6], boil: [250, -10, 400, 248], heat: [736, 168, 392, 243], heatp: [512, 446, 564, 349.7], clean: [446, 84, 400, 248], slag: [342, 322, 336, 208.3], co: [1082, 463, 486, 301.3] };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.wtePhysics(st.v), z = T.wtePhysics(0), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, mw = function (v) { return nf(v, 0) + " MW"; }, pc = function (v) { return nf(100 * v, 0) + tr("\u00a0%", "%"); }, t = function (v, n) { return nf(v, n || 0) + tr(" tonna", " tonnes"); };
    return [
      { id: "all", cam: "all", on: ["bunk", "grate", "boil", "turb", "gen", "heat", "clean", "stk"], inset: "now", set: 50,
        kick: tr("Az egész", "The whole"), title: tr("Szemétből gőz, gőzből villamos energia és távhő", "From rubbish to steam, from steam to electricity and heat"),
        text: tr("<p>A mű a <b>vegyes hulladékot</b> égeti el, azt, ami a szelektív gyűjtés után megmarad. A tűz hője <b>gőzt</b> fejleszt.</p><p>A gőz turbinát hajt, és közben lakásokat is fűt. A hulladék mindennap érkezik, ezért a mű <b>éjjel-nappal</b> dolgozik.</p>", "<p>The plant burns <b>mixed waste</b>, what is left after separate collection. The heat of the fire makes <b>steam</b>.</p><p>The steam drives a turbine and also heats homes. Waste arrives every day, so the plant works <b>day and night</b>.</p>"),
        calc: tr("Most <b>" + mw(p.P) + "</b> villamos teljesítmény és <b>" + mw(p.Q) + "</b> távhő, óránként " + t(p.W) + " hulladékból.", "Now <b>" + mw(p.P) + "</b> of electric power and <b>" + mw(p.Q) + "</b> of district heat from " + t(p.W) + " of waste per hour.") + small("Példamű: négy kazán, egyenként óránként 15 tonna, mint a budapesti műben. A többi érték számolt.", "Example plant: four boilers of 15 tonnes per hour each, as in the Budapest plant. The other values are calculated.") },
      { id: "bunk", cam: "bunk", on: ["bunk", "truck", "crane"], set: 50,
        kick: tr("A bunker", "The bunker"), title: tr("A daru nemcsak emel, hanem kever is", "The crane does not only lift, it also mixes"),
        text: tr("<p>A kukásautók mély <b>bunkerbe</b> ürítenek. A száraz papír jól ég, a nedves konyhai hulladék rosszul.</p><p>A darukezelő ezért folyton <b>keveri</b> a szemetet: így egyenletes a tűz.</p>", "<p>The trucks empty into a deep <b>bunker</b>. Dry paper burns well, wet kitchen waste burns badly.</p><p>So the crane operator keeps <b>mixing</b> the rubbish: this makes the fire even.</p>"),
        calc: tr("Óránként <b>" + t(p.W) + "</b> fogy: nagyjából " + nf(60 * D.truck / p.W, 0) + " percenként egy teli autó.", "<b>" + t(p.W) + "</b> are used per hour: about one full truck every " + nf(60 * D.truck / p.W, 0) + " minutes.") + small("Egy autóban " + D.truck + " tonnával számolva (példaérték).", "Assuming " + D.truck + " tonnes per truck (example value).") },
      { id: "fire", cam: "grate", on: ["grate", "fire"], set: 50,
        kick: tr("A rostély", "The grate"), title: tr("Lassan gurul végig a tűzön", "It rolls slowly through the fire"),
        text: tr("<p>A <b>rostély</b> forgó hengerekből áll. A szemét ezeken halad lefelé: előbb megszárad, aztán ég, végül kiég belőle minden éghető.</p><p>Az égéshez a levegőt <b>alulról</b> fújják be.</p>", "<p>The <b>grate</b> is made of turning rollers. The waste travels down on them: first it dries, then it burns, and at the end nothing burnable is left.</p><p>The air for the fire is blown in <b>from below</b>.</p>"),
        calc: tr("A tűz hője <b>" + mw(p.F) + "</b>, és nem függ attól, mennyi távhő kell.", "The heat of the fire is <b>" + mw(p.F) + "</b>, no matter how much district heat is needed.") + small("Fűtőérték " + nf(D.H, 1) + " MJ/kg, az európai művek átlaga. Szabály: a füstgáznak legalább 2 másodpercig 850 °C fölött kell maradnia, hogy a káros anyagok elbomoljanak.", "Heating value " + nf(D.H, 1) + " MJ/kg, the average of European plants. By law the flue gas must stay above 850 °C for at least 2 seconds, so that harmful substances break down.") },
      { id: "boil", cam: "boil", on: ["boil", "fire", "stm", "feed"], set: 50,
        kick: tr("A kazán", "The boiler"), title: tr("Itt szándékosan hidegebb a gőz", "Here the steam is kept cooler on purpose"),
        text: tr("<p>A forró füstgáz három aknán halad át, és a <b>csövekben</b> vizet forral.</p><p>A szemét füstgázában sok a <b>klór</b>, ez forró csövön gyorsan rozsdásít. Ezért a gőz csak nagyjából 400 °C-os, míg egy szénerőműben 600 °C-os.</p>", "<p>The hot flue gas passes through three shafts and boils water in the <b>tubes</b>.</p><p>Flue gas from waste contains a lot of <b>chlorine</b>, which quickly corrodes hot tubes. So the steam is only about 400 °C, while in a coal plant it is 600 °C.</p>"),
        calc: tr("Óránként <b>" + t(p.steam) + "</b> gőz, " + D.p + "\u00a0bar, " + D.t + "\u00a0°C.", "<b>" + t(p.steam) + "</b> of steam per hour, " + D.p + " bar, " + D.t + " °C.") + small("Számolva: a kazán a tűz hőjének " + nf(100 * D.eb, 0) + " %-át adja át a gőznek (példaérték).", "Calculated: the boiler passes " + nf(100 * D.eb, 0) + "% of the fire’s heat to the steam (example value).") },
      { id: "heat", cam: "heat", on: ["heat", "turb", "gen", "cond"], set: 50,
        kick: tr("A turbina és a távhő", "The turbine and district heat"), title: tr("Egy gőz, két haszon", "One steam, two uses"),
        text: tr("<p>A gőz megforgatja a <b>turbinát</b>. Félúton egy részét kiveszik: a <b>hőcserélőben</b> ez melegíti a távfűtés vizét.</p><p>A forró víz szigetelt csövön jut a házakhoz, és lehűlve jön vissza. A maradék gőzt <b>hűtővíz</b> csapja le.</p>", "<p>The steam turns the <b>turbine</b>. Halfway through, part of it is taken out and warms the district heating water in the <b>heat exchanger</b>.</p><p>The hot water reaches the homes in insulated pipes and comes back cooled. The remaining steam is condensed by <b>cooling water</b>.</p>"),
        calc: tr("Most <b>" + mw(p.P) + "</b> jut a hálózatra, <b>" + mw(p.Q) + "</b> a házakba, és " + mw(p.cond) + " vész el a hűtéssel.", "Now <b>" + mw(p.P) + "</b> go to the grid, <b>" + mw(p.Q) + "</b> to the homes, and " + mw(p.cond) + " are lost to cooling.") + small("Számolt értékek; a csúszka a távhőigényt állítja.", "Calculated values; the slider sets the demand for district heat.") },
      { id: "use", cam: "heatp", on: ["use"], set: 100,
        kick: tr("Mennyi hasznosul?", "How much is used?"), title: tr("Fűtéssel csaknem háromszor annyi hő hasznosul", "With heating, almost three times as much heat is used"),
        text: tr("<p>Csak villamos energiát termelve a hő nagy része a <b>hűtésen</b> elvész. Ha a gőz egy részével házakat fűtenek, kicsit kevesebb jut a hálózatra, de sokkal több hő hasznosul.</p><p>Told el a csúszkát: nyáron kevés távhő kell, télen sok.</p>", "<p>If the plant makes only electricity, most of the heat is lost to <b>cooling</b>. If part of the steam heats homes, slightly less goes to the grid, but far more heat is used.</p><p>Move the slider: little district heat is needed in summer, a lot in winter.</p>"),
        calc: tr("Most <b>" + mw(p.P) + "</b> villamos teljesítmény és <b>" + mw(p.Q) + "</b> távhő: a hő <b>" + pc(p.use) + "</b>-a hasznosul, távhő nélkül " + pc(z.use) + ".", "Now <b>" + mw(p.P) + "</b> of electric power and <b>" + mw(p.Q) + "</b> of district heat: <b>" + pc(p.use) + "</b> of the heat is used, without district heat " + pc(z.use) + ".") + small("Számolt érték: 1 MW távhő " + nf(D.beta, 2) + " MW villamos teljesítménybe kerül.", "Calculated: 1 MW of district heat costs " + nf(D.beta, 2) + " MW of electric power.") },
      { id: "clean", cam: "clean", on: ["clean", "stk"], set: 50,
        kick: tr("A füstgáz tisztítása", "Cleaning the flue gas"), title: tr("Három anyag és egy szűrő tisztítja", "Three substances and a filter clean it"),
        text: tr("<p>A <b>karbamid</b> még a kazánban elbontja a nitrogén-oxidokat. A <b>mészpép</b> a savas gázokat köti meg, a finom <b>aktív szén</b> a nehézfémeket és a dioxint.</p><p>A por végül a <b>szűrőzsákokon</b> marad.</p>", "<p><b>Urea</b> breaks down the nitrogen oxides in the boiler itself. A <b>slurry of lime</b> binds the acid gases, fine <b>activated carbon</b> binds heavy metals and dioxins.</p><p>The dust is finally caught on the <b>filter bags</b>.</p>"),
        calc: tr("Óránként nagyjából <b>" + t(p.res) + "</b> maradék gyűlik össze. Ez <b>veszélyes hulladék</b>, külön lerakóba kerül.", "About <b>" + t(p.res) + "</b> of residue collect every hour. This is <b>hazardous waste</b> and goes to a special landfill.") + small("Tonnánként " + nf(1000 * D.res, 0) + " kg; az uniós útmutató 40–65 kg-ot ad meg erre az eljárásra.", nf(1000 * D.res, 0) + " kg per tonne; the EU reference document gives 40–65 kg for this process.") },
      { id: "slag", cam: "slag", on: ["slag", "mass"], set: 50,
        kick: tr("Ami megmarad", "What is left"), title: tr("A tömeg ötödéből salak lesz", "One fifth of the mass becomes ash"),
        text: tr("<p>A rostély végén a <b>salak</b> vízfürdőbe hullik és lehűl. Kő, üveg, fém és hamu keveréke.</p><p>A vasat <b>mágnes</b> húzza ki belőle, és újra acél lehet. A többi útalapba vagy lerakóba kerül.</p>", "<p>At the end of the grate the <b>bottom ash</b> drops into a water bath and cools. It is a mix of stone, glass, metal and ash.</p><p>A <b>magnet</b> pulls out the iron, which can become steel again. The rest goes into road beds or to landfill.</p>"),
        calc: tr("Óránként <b>" + t(p.slag, 1) + "</b> salak marad " + t(p.W) + " hulladékból.", "<b>" + t(p.slag, 1) + "</b> of ash remain per hour from " + t(p.W) + " of waste.") + small("A budapesti mű közölt aránya: " + nf(100 * D.slag, 0) + " %.", "Published share of the Budapest plant: " + nf(100 * D.slag, 0) + "%.") },
      { id: "co", cam: "co", on: ["cotwo"], set: 100,
        kick: tr("A szén-dioxid", "Carbon dioxide"), title: tr("Nagyobb része növényből, kisebb része műanyagból jön", "Most of it comes from plants, less of it from plastics"),
        text: tr("<p>A papír, a fa és az ételmaradék szenét a növények nemrég a <b>levegőből</b> vették fel. A műanyag kőolajból készül: ez <b>fosszilis</b> kibocsátás.</p><p>Minél több hő hasznosul, annál kevesebb szén-dioxid jut egy hasznos egységre.</p>", "<p>Plants recently took the carbon in paper, wood and food scraps from the <b>air</b>. Plastics are made from oil: this is <b>fossil</b> emission.</p><p>The more heat is used, the less carbon dioxide falls on each useful unit.</p>"),
        calc: tr("Óránként <b>" + t(p.fos) + "</b> fosszilis szén-dioxid; egy hasznos MWh-ra most <b>" + nf(p.perUse, 0) + " kg</b>.", "<b>" + t(p.fos) + "</b> of fossil carbon dioxide per hour; now <b>" + nf(p.perUse, 0) + " kg</b> per useful MWh.") + small("Számolt érték. A növényi rész 63 % (európai átlag), tonnánként 1 tonna szén-dioxiddal (példaérték). Hasznos: a villamos energia és a távhő együtt.", "Calculated. The plant share is 63% (European average), with 1 tonne of carbon dioxide per tonne (example value). Useful: electricity and district heat together.") }
    ];
  }
  function nowInset(st) {
    var p = T.wtePhysics(st.v), rows = [[tr("villamos", "electricity"), p.P, "#c98a12"], [tr("távhő", "heat"), p.Q, "#c2452f"], [tr("hűtés", "cooling"), p.cond, "#3f8fe8"], [tr("egyéb", "other"), p.loss + p.own, "#55656c"]], F = ' font-size="10" font-family="inherit"';
    return "<h4>" + tr("Hova jut a tűz hője, MW", "Where the heat goes, MW") + '</h4><svg viewBox="0 0 250 96">' + rows.map(function (r, i) { var y = 2 + i * 24, b = 130 * r[1] / 100; return '<text x="0" y="' + (y + 13) + '" fill="#a3b6b1"' + F + ">" + r[0] + '</text><rect x="62" y="' + y + '" width="' + Math.max(1, b).toFixed(1) + '" height="16" rx="3" fill="' + r[2] + '"/><text x="' + (68 + b).toFixed(1) + '" y="' + (y + 12) + '" fill="#e9f1ee"' + F + ">" + nf(r[1], 0) + "</text>"; }).join("") + "</svg>";
  }

  function apply(st, c) {
    var p = T.wtePhysics(st.v), z = T.wtePhysics(0), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, txt = function (id, t) { each(id, function (e) { e.textContent = t; }); };
    each("hs", function (e) { e.classList.toggle("off", !p.Q); }); each("cs", function (e) { e.style.opacity = (0.25 + 0.6 * p.cond / z.cond).toFixed(2); });
    txt("pw", nf(p.P, 0) + " MW"); txt("qh", p.Q ? tr("távhő: ", "heat: ") + nf(p.Q, 0) + " MW" : tr("nem kell távhő", "no heat needed"));
    each("us-c", function (e) { e.setAttribute("d", "M" + ex(st.v) + " " + EY + " V" + ey(100 * p.use)); }); each("us-d", function (e) { e.setAttribute("cx", ex(st.v)); e.setAttribute("cy", ey(100 * p.use)); });
    [["w0", z.perUse], ["w1", p.perUse]].forEach(function (r) { var w = r[1] * CS; each(r[0], function (e) { e.setAttribute("width", w.toFixed(1)); }); each(r[0] + "t", function (e) { e.setAttribute("x", (CX + w + 8).toFixed(1)); e.textContent = nf(r[1], 0) + " kg"; }); });
  }

  T.register("wte", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 100, step: 5, def: 50, hu: "Távhőigény", en: "Heat demand", fmt: function (v) { return nf(v, 0) + tr("\u00a0%", "%"); } },
    insets: [{ id: "now", pos: "l", w: 240, dyn: true, html: nowInset }],
    aria: function () { return tr("Hulladékhasznosító mű animált rajza a bunkerrel, a rostéllyal, a kazánnal, a turbinával, a távhővel és a füstgáztisztítással, lépésenként nagyítva", "Animated drawing of a waste-to-energy plant with its bunker, grate, boiler, turbine, district heating and flue gas cleaning, zoomed step by step"); },
    src: function () { return tr("Szemléltető példamű, közölt adatokhoz igazítva; számolt értékek, nem mérések.", "Illustrative example plant matched to published data; calculated values, not measurements."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
