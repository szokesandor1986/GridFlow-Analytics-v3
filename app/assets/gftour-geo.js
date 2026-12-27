/* EuroPhase – vezetett jelenet: geotermikus erőmű (E28c), a GFTour nyilvántartásába regisztrálva.
   A csúszka a kút mélysége: vele nő a víz hőmérséklete és a teljesítmény. A fizika tiszta függvény (GFTour.geoPhysics); levezetés és források: docs/40.
   A turai kutak közölt adataihoz igazított példa, külön ábrán a toszkánai gőzös erőmű. Nem mérés. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // Ts: talajhőmérséklet (°C); z, Tw: a példakút mélysége (km) és vizének hőmérséklete; V: vízhozam (m³/h); Tr: ennyire hűl le a víz az erőműben; T0: a hűtés hőmérséklete (feltevés);
  // G, N: közölt bruttó és nettó teljesítmény (MW); hu, world: átlagos melegedés lefelé (°C/km); heat: az üvegház hője (MW)
  var D = { Ts: 11, z: 1.8, Tw: 125, V: 1000, Tr: 64, T0: 12, G: 7.7, N: 5.9, hu: 45, world: 30, heat: 7, own: 0 }, CP = 4.2;
  D.grad = (D.Tw - D.Ts) / D.z; D.own = D.G - D.N;
  function rho(t) { return 1000 * (1 - (t + 288.9414) / (508929.2 * (t + 68.12963)) * Math.pow(t - 3.9863, 2)); }        // a víz sűrűsége, kg/m³
  function tri(t) { return Math.max(0, (t - D.T0) / (t + D.T0 + 2 * 273.15)); }                                          // a lehűlő forrás legjobb elvi hatásfoka (háromszög-körfolyamat)
  function heatOf(t) { return Math.max(0, D.V * rho(t) / 3600 * CP * (t - D.Tr) / 1000); }
  D.rel = D.G / (heatOf(D.Tw) * tri(D.Tw));                                                                              // a közölt teljesítményből: az elvi legjobb hányad része
  T.geoPhysics = function (z) {
    z = Math.max(0, Math.min(3, +z || 0));
    var t = D.Ts + D.grad * z, H = heatOf(t), G = D.rel * tri(t) * H, on = G > D.own, m = D.V * rho(t) / 3600;
    return { z: z, T: t, hu: D.Ts + D.hu * z, world: D.Ts + D.world * z, m: m, heat: H, G: on ? G : 0, own: on ? D.own : 0, N: on ? G - D.own : 0, on: on, eta: on ? (G - D.own) / H : 0, cool: on ? H - G : 0, raw: G };
  };
  T.geoLimit = (function () { var a = 0.5, b = 1.8, i, c; for (i = 0; i < 40; i++) { c = (a + b) / 2; if (T.geoPhysics(c).on) b = c; else a = c; } return { z: b, T: D.Ts + D.grad * b }; })();
  T.GEO = D;
  // toszkánai gőzös gép (Valle Secolo, 2. gép; közölt tervezési adatok)
  var S = { m: 111.1, p: 5.5, t: 204, pc: 0.08, G: 57, N: 52.2, n: 2, P: 60 };
  T.GEODRY = S;

  // ---------------------------------------------------------------- rajz (felszín: y = 300; lefelé 1 km = 130 képpont)
  var Y0 = 300, KM = 130, XP = 210, XI = 1176;
  function yz(z) { return Y0 + KM * z; }
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }                                              // részletfelirat: telefonon az áttekintő lépésekben nem látszik
  function mu(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function pipe(d, cls) { return '<path class="pip ' + (cls || "") + '" d="' + d + '"/>'; }
  function flow(d, cls, id) { return '<path class="air fl ' + (cls || "hot") + '"' + (id ? ' data-k="' + id + '"' : "") + ' d="' + d + '"/>'; }
  function coil(x, y, w, n, h) { var s = "M" + x + " " + y, i; for (i = 0; i < n; i++) s += " h" + (i % 2 ? -w : w) + (i < n - 1 ? " v" + h : ""); return s; }

  function under() {
    var s = '<rect class="g-rock" x="-900" y="' + Y0 + '" width="3100" height="900"/>', i;
    s += '<path class="ln thin g-ly" d="M-900 352 Q-200 338 200 356 T900 346 T2200 356 M-900 448 Q-100 470 330 446 T1000 462 T2200 440 M-900 560 Q-200 540 260 566 T1040 548 T2200 566 M-900 668 Q0 690 420 664 T1100 680 T2200 660"/>';
    for (i = 0; i <= 3; i++) s += '<path class="ln thin gr" d="M-44 ' + yz(i) + ' h26"/>' + mu(-10, yz(i) + (i ? 5 : -8), i ? nf(i, 0) + " km" : tr("felszín", "surface"), "start");
    // víztartó réteg: a csúszkával együtt mozog
    s += '<g class="tlv" data-k="lay"><rect class="g-res" x="-900" y="-24" width="3100" height="48"/>';
    for (i = 0; i < 46; i++) s += '<circle class="g-dot" cx="' + (-40 + ((i * 0.7548777) % 1) * 1290).toFixed(0) + '" cy="' + (-17 + ((i * 0.569840291) % 1) * 34).toFixed(0) + '" r="' + (2 + (i % 3)) + '"/>';
    return s + flow("M" + (XI - 30) + " -8 H" + (XP + 26), "hot", "res") + flow("M" + (XI - 30) + " 9 H" + (XP + 26), "hot", "res") + "</g>";
  }
  function wells() {
    var s = "", c = function (x, id) { return '<path class="g-w1" data-k="' + id + '" d="M0 0"/><path class="g-w2" data-k="' + id + '" d="M0 0"/><path class="w" d="M' + (x - 13) + " 300 V286 H" + (x - 6) + " V268 H" + (x + 6) + " V286 H" + (x + 13) + ' V300 Z"/><path class="ln" d="M' + (x - 11) + " 277 H" + (x + 11) + '"/>'; };
    s += c(XP, "w1") + c(XI, "w2") + '<rect class="w m" x="' + (XP - 6) + '" y="338" width="12" height="26" rx="3"/>' + dt(XP - 18, 356, tr("szivattyú", "pump"), "end");
    return s + '<path class="air fl hot" data-k="f1" d="M0 0"/><path class="air fl wat" data-k="f2" d="M0 0"/>' + k(XP + 22, 0, "", "start", "tz") + k(XI - 22, 0, "", "end", "ti");
  }

  // ---- melegedés a mélységgel
  var CX = 70, CW = 440, CY = 856, CH = 216;
  function cx(t) { return (CX + CW * t / 200).toFixed(1); }
  function cy(z) { return (CY + CH * z / 3).toFixed(1); }
  function depthPanel() {
    var s = '<rect class="pnl" x="-24" y="800" width="564" height="314" rx="10"/>' + k(CX, 830, tr("hány fok van odalent?", "how hot is it down there?"), "start"), lim = T.geoLimit.T;
    s += '<rect class="g-use" x="' + cx(lim) + '" y="' + CY + '" width="' + (CX + CW - cx(lim)).toFixed(1) + '" height="' + CH + '"/>';
    [0, 1, 2, 3].forEach(function (z) { s += '<path class="ln thin gr" d="M' + CX + " " + cy(z) + " H" + (CX + CW) + '"/>' + mu(CX - 8, +cy(z) + 5, nf(z, 0) + " km", "end"); });
    [0, 50, 100, 150, 200].forEach(function (t) { s += mu(cx(t), CY + CH + 20, nf(t, 0) + " °C", "middle"); });
    [["world", D.world], ["hu", D.hu], ["tw", D.grad]].forEach(function (q) { var z1 = Math.min(3, (200 - D.Ts) / q[1]); s += '<path class="g-c g-' + q[0] + '" d="M' + cx(D.Ts) + " " + cy(0) + " L" + cx(D.Ts + q[1] * z1) + " " + cy(z1) + '"/><circle class="g-p g-' + q[0] + '" data-k="p-' + q[0] + '" r="6"/>'; });
    s += '<text class="g-t g-world" x="' + (+cx(D.Ts + D.world * 2.65) - 22) + '" y="' + cy(2.72) + '" text-anchor="end">' + tr("a világ átlaga", "world average") + '</text><text class="g-t g-hu" x="' + (+cx(D.Ts + D.hu * 2.2) + 10) + '" y="' + (+cy(2.2) + 18) + '" text-anchor="start">' + tr("Magyarország", "Hungary") + '</text><text class="g-t g-tw" x="' + (+cx(D.Ts + D.grad * 1.5) + 12) + '" y="' + cy(1.42) + '" text-anchor="start">Tura</text>';
    return s + '<path class="ln tc-m" data-k="pz" d="M0 0"/>' + mu(CX + CW - 8, CY + 20, tr("itt már termelhet az erőmű", "a plant can generate here"), "end");
  }
  // ---- mire megy el a víz hője
  var UX = 604, UW = 508;
  function usePanel() {
    var s = '<rect class="pnl" x="576" y="800" width="564" height="314" rx="10"/>' + k(UX, 830, tr("mire megy el a víz hője?", "where does the heat of the water go?"), "start");
    s += '<rect class="g-bh" x="' + UX + '" y="850" width="' + UW + '" height="56" rx="4"/><text class="k ib" x="' + (UX + 14) + '" y="884" text-anchor="start" data-k="u-h"></text>';
    s += '<g data-k="u-on"><rect class="g-bc" data-k="u-c" y="930" height="56" rx="4"/><rect class="g-bo" data-k="u-o" y="930" height="56"/><rect class="g-bn" data-k="u-n" y="930" height="56" rx="4"/><text class="k ib" data-k="u-ct" y="964" text-anchor="end"></text>';
    s += '<rect class="g-bn" x="' + UX + '" y="1012" width="14" height="14" rx="3"/>' + k(UX + 22, 1025, "", "start", "u-nt") + '<rect class="g-bo" x="' + UX + '" y="1040" width="14" height="14" rx="3"/>' + k(UX + 22, 1053, "", "start", "u-ot") + '<rect class="g-bc" x="' + UX + '" y="1068" width="14" height="14" rx="3"/>' + k(UX + 22, 1081, tr("a hűtő a levegőnek adja át", "given to the air by the cooler"), "start") + "</g>";
    return s + k(UX + UW / 2, 968, tr("a gép áll: túl langyos a víz", "the machine stands still: the water is too cool"), "middle", "u-off");
  }
  // ---- gőzös erőmű (Toszkána): a gőz egyenesen a turbinára megy
  function dryPanel() {
    var x = 1176, s = '<rect class="pnl" x="' + x + '" y="800" width="564" height="314" rx="10"/><rect class="g-rock" x="' + (x + 1) + '" y="1040" width="562" height="73"/>' + k(x + 22, 830, tr("gőzös erőmű (Toszkána)", "dry-steam plant (Tuscany)"), "start");
    s += pipe("M" + (x + 60) + " 1108 V930 H" + (x + 108)) + pipe("M" + (x + 156) + " 930 H" + (x + 196) + " V892 H" + (x + 224)) + flow("M" + (x + 60) + " 1108 V930 H" + (x + 108), "stm") + flow("M" + (x + 156) + " 930 H" + (x + 196) + " V892 H" + (x + 224), "stm");
    s += '<path class="w" d="M' + (x + 108) + " 906 h48 v44 l-16 16 h-16 l-16 -16 Z" + '"/><path class="w m" d="M' + (x + 224) + " 878 L" + (x + 286) + " 856 V928 L" + (x + 224) + ' 906 Z"/><path class="ln m" d="M' + (x + 214) + " 892 H" + (x + 316) + '"/><rect class="w" x="' + (x + 316) + '" y="868" width="66" height="48" rx="4"/>';
    s += pipe("M" + (x + 276) + " 926 V968", "stp") + flow("M" + (x + 276) + " 926 V968", "stm") + '<rect class="w" x="' + (x + 236) + '" y="968" width="80" height="44" rx="8"/><path class="ln thin" d="M' + (x + 250) + " 980 v10 M" + (x + 264) + " 978 v10 M" + (x + 278) + " 980 v10 M" + (x + 292) + ' 978 v10"/>';
    s += pipe("M" + (x + 316) + " 1002 H" + (x + 436), "wt") + pipe("M" + (x + 436) + " 978 H" + (x + 316), "wt") + flow("M" + (x + 316) + " 1002 H" + (x + 436), "warm") + flow("M" + (x + 436) + " 978 H" + (x + 316), "wat") + '<path class="w o" d="M' + (x + 436) + " 1040 L" + (x + 450) + " 926 H" + (x + 514) + " L" + (x + 528) + ' 1040 Z"/>' + flow("M" + (x + 470) + " 920 q-8 -22 4 -44 M" + (x + 494) + " 920 q8 -22 -4 -44", "vap");
    s += pipe("M" + (x + 482) + " 1040 V1108", "wt") + flow("M" + (x + 482) + " 1040 V1108", "wat");
    s += mu(x + 132, 896, tr("tisztító", "cleaner"), "middle") + mu(x + 226, 846, tr("turbina", "turbine"), "start") + mu(x + 349, 858, tr("generátor", "generator"), "middle") + mu(x + 228, 1030, tr("kondenzátor", "condenser"), "start") + mu(x + 482, 866, tr("hűtőtorony", "cooling tower"), "middle");
    return s + k(x + 74, 1066, nf(S.t, 0) + tr(" °C-os gőz", " °C steam"), "start") + mu(x + 470, 1076, tr("vissza a föld alá", "back underground"), "end");
  }

  function svg() {
    var s = '<defs><linearGradient id="geoG" x1="0" y1="' + Y0 + '" x2="0" y2="' + (Y0 + 420) + '" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1b2a2c"/><stop offset=".45" stop-color="#4a3022"/><stop offset="1" stop-color="#8a2f1c"/></linearGradient></defs>', EV = "M330 210 H440 V228 H356 V246 H440 V264 H372 V290 H1000";
    s += '<g data-p="under">' + under() + '</g><g data-p="wells">' + wells() + "</g>";
    s += '<path class="ground gl" d="M-900 300 H2200"/>';
    // forró víz: kút – hőcserélő – üvegház – visszasajtolás
    s += '<g data-p="water">' + pipe("M" + XP + " 268 V210 H330") + pipe(EV, "wrm") + flow("M" + XP + " 268 V210 H440", "hot", "wf") + flow("M440 210 V228 H356 V246 H440 V264 H372 V290 H1000", "warm", "wf") + pipe("M1128 290 H1150 V256 H" + XI + " V268", "wt") + flow("M1128 290 H1150 V256 H" + XI + " V268", "wat", "wf") + dt(XP + 14, 198, tr("forró víz", "hot water"), "start") + "</g>";
    // hőcserélő: a víz csövei között forr a bután
    s += '<g data-p="hx"><rect class="w o" x="336" y="170" width="124" height="108" rx="12"/><path class="g-but" d="M342 214 H454 V262 Q454 272 444 272 H352 Q342 272 342 262 Z"/><path class="pip" d="' + "M336 210 H440 V228 H356 V246 H440 V264 H372 V278" + '"/>' + flow("M336 210 H440 V228 H356 V246 H440 V264 H372 V278", "hot", "wf") + '<g data-k="bub">' + [[352, 236], [398, 219], [448, 240], [400, 255], [424, 219], [366, 256], [448, 222]].map(function (q, i) { return '<circle class="g-bb" cx="' + q[0] + '" cy="' + q[1] + '" r="' + (2.4 + i % 3) + '"/>'; }).join("") + "</g>" + dt(398, 194, tr("hőcserélő", "heat exchanger"), "middle") + "</g>";
    // bután köre
    s += '<g data-p="but">' + pipe("M400 170 V120 H548", "gs") + pipe("M604 154 V182 H770", "gs") + pipe("M770 198 H742 V252 H460", "gs") + flow("M400 170 V120 H548", "gas", "bf") + flow("M604 154 V182 H770", "gas", "bf") + flow("M770 198 H742 V252 H460", "gas", "bf") + '<circle class="w" cx="610" cy="252" r="15"/><path class="ln" d="M617 244 L601 252 L617 260 Z"/>' + dt(610, 284, tr("szivattyú", "pump"), "middle") + dt(474, 108, tr("butángőz", "butane vapour"), "middle") + "</g>";
    s += '<g data-p="turb"><path class="w" d="M548 134 V106 L612 82 V158 Z"/>' + [558, 574, 590, 606].map(function (x, i) { var h = 14 + i * 7; return '<g class="rot" data-k="rot" style="--rs:.6s"><path class="w bw" d="M' + (x - 3) + " " + (120 - h) + " h6 v" + 2 * h + ' h-6 Z"/></g>'; }).join("") + '<path class="ln m" d="M538 120 H640"/><rect class="w" x="640" y="94" width="76" height="52" rx="5"/><path class="ln thin" d="M654 94 V146 M668 94 V146 M682 94 V146 M696 94 V146"/>' + mu(580, 74, tr("turbina", "turbine"), "middle") + dt(690, 166, tr("generátor", "generator"), "middle") + "</g>";
    s += '<g data-p="grid" class="e"><path class="elb" d="M678 94 V44 H952"/><path class="el" data-k="el" d="M678 94 V44 H952"/><circle class="w" cx="784" cy="44" r="12"/><circle class="w" cx="800" cy="44" r="12"/><path class="ln" d="M944 300 L952 -24 L960 300 M930 -4 H974 M936 16 H968 M946 220 L959 190 M945 220 L956 160"/><path class="ln thin" d="M930 -4 Q800 26 560 6 M974 -4 Q1130 26 1500 4"/>' + mu(984, -14, tr("hálózat", "grid"), "start") + "</g>";
    // hűtő: ventilátorok a csőköteg fölött
    s += '<g data-p="cool"><path class="ln" d="M780 206 V300 M900 206 V300 M780 252 L900 206 M900 252 L780 206"/><rect class="w" x="770" y="174" width="140" height="32" rx="3"/><path class="ln thin" d="M776 182 H904 M776 190 H904 M776 198 H904"/>' + [804, 876].map(function (x) { return '<path class="w o" d="M' + (x - 30) + " 174 L" + (x - 26) + " 156 H" + (x + 26) + " L" + (x + 30) + ' 174 Z"/><g class="rot" data-k="rot" style="--rs:.9s"><path class="ln" d="M' + (x - 22) + " 160 H" + (x + 22) + '"/></g>'; }).join("") + flow("M804 288 V212 M876 288 V212", "vap", "af") + flow("M804 150 V100 M876 150 V100", "vap", "af") + dt(840, 92, tr("hűtő", "cooler"), "middle") + "</g>";
    // üvegház
    s += '<g data-p="green">' + [0, 1, 2].map(function (i) { var x = 1000 + i * 43; return '<path class="g-gh" d="M' + x + " 300 V252 L" + (x + 21.5) + " 232 L" + (x + 43) + ' 252 V300 Z"/><path class="g-pl" d="M' + (x + 10) + " 286 v-12 m-5 4 l5 -5 l5 5 M" + (x + 22) + " 286 v-14 m-5 5 l5 -5 l5 5 M" + (x + 34) + ' 286 v-12 m-5 4 l5 -5 l5 5"/>'; }).join("") + '<path class="pip wrm" d="M1000 290 H1128"/>' + flow("M1000 290 H1128", "warm", "wf") + mu(1064, 220, tr("üvegház", "greenhouse"), "middle") + "</g>";
    return s + '<g data-p="dep">' + depthPanel() + '</g><g data-p="use">' + usePanel() + '</g><g data-p="dry">' + dryPanel() + "</g>";
  }
  var CAM = { all: [-60, -56, 1320, 818.4], under: [-60, 176, 1320, 818.4], hx: [196, 84, 470, 291.4], turb: [440, 12, 520, 322.4], green: [760, 140, 470, 291.4], dep: [-24, 782, 564, 349.7], use: [576, 782, 564, 349.7], dry: [1176, 782, 564, 349.7] };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.geoPhysics(st.v), e = T.geoPhysics(D.z), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, mw = function (v) { return nf(v, 1) + " MW"; }, c0 = function (v) { return nf(v, 0) + " °C"; }, L = T.geoLimit, km = nf(p.z, 1) + " km", t0 = p.m * 1000;
    var off = tr("Ilyen langyos vízzel a gép nem termel: a szivattyúk többet vinnének el, mint amennyit ad.", "With water this cool the machine does not generate: the pumps would take more than it gives.");
    return [
      { id: "all", cam: "all", on: ["under", "wells", "water", "hx", "but", "turb", "grid", "cool", "green"], set: D.z,
        kick: tr("Az egész", "The whole"), title: tr("A Föld melege felhozza a vizet, a víz forgatja a gépet", "The heat of the Earth comes up with water and turns the machine"),
        text: tr("<p>Lefelé haladva a Föld egyre <b>melegebb</b>. Egy mély kút forró vizet hoz fel, a hője villamos energiát termel.</p><p>A lehűlt víz egy <b>második kúton</b> visszamegy a föld alá, és ott újra fölmelegszik.</p>", "<p>The deeper we go, the <b>hotter</b> the Earth is. A deep well brings up hot water, and its heat generates electricity.</p><p>The cooled water returns underground through a <b>second well</b> and warms up there again.</p>"),
        calc: (p.on ? tr(km + " mélyről " + c0(p.T) + "-os víz jön: <b>" + mw(p.N) + "</b> jut a hálózatra.", "Water of " + c0(p.T) + " comes from a depth of " + km + ": <b>" + mw(p.N) + "</b> reach the grid.") : off) + small("Számolt példa a turai kutak közölt adataival (óránként " + nf(D.V, 0) + " m³, " + nf(D.z, 1) + " km mélyen " + D.Tw + " °C). A csúszka a kút mélysége.", "Calculated example with published data of the wells at Tura, Hungary (" + nf(D.V, 0) + " m³ an hour, " + D.Tw + " °C at a depth of " + nf(D.z, 1) + " km). The slider is the depth of the well.") },
      { id: "depth", cam: "dep", on: ["dep"], set: 1,
        kick: tr("Melegszik lefelé", "Hotter with depth"), title: tr("Magyarország alatt másfélszer gyorsabban melegszik a föld", "Under Hungary the ground warms up one and a half times faster"),
        text: tr("<p>A világ átlagában egy kilométerrel lejjebb <b>30 fokkal</b> van melegebb. Magyarország alatt vékonyabb a földkéreg, ezért itt nagyjából <b>45 fokkal</b>.</p><p>Turán még ennél is többel. Mozgasd a csúszkát, és nézd, melyik hely ér előbb a zöld sávba!</p>", "<p>On world average it is <b>30 degrees</b> hotter one kilometre further down. The crust is thinner under Hungary, so here it is about <b>45 degrees</b>.</p><p>At Tura it is even more. Move the slider and see which place reaches the green band first.</p>"),
        calc: tr(km + " mélyen Turán <b>" + c0(p.T) + "</b>, országos átlagban " + c0(p.hu) + ", a világ átlagában " + c0(p.world) + ".", "At a depth of " + km + " it is <b>" + c0(p.T) + "</b> at Tura, " + c0(p.hu) + " on Hungarian average and " + c0(p.world) + " on world average.") + small("Közölt átlagok, egyenletes melegedéssel számolva. A zöld sáv " + c0(L.T) + "-nál kezdődik: a példaerőmű itt termel először többet, mint amennyit a szivattyúi elvisznek.", "Published averages, calculated with uniform warming. The green band starts at " + c0(L.T) + ": here the example plant first generates more than its pumps consume.") },
      { id: "wells", cam: "under", on: ["under", "wells"], set: D.z,
        kick: tr("Két kút", "Two wells"), title: tr("Az egyik kút felhozza a vizet, a másik visszaviszi", "One well brings the water up, the other takes it back"),
        text: tr("<p>A víz nem föld alatti tóban van, hanem a kőzet apró <b>réseiben</b>. Egy szivattyú a kútban segít felhozni.</p><p>A lehűlt vizet távolabb <b>visszasajtolják</b>. Így nem fogy el a víz, és a sós termálvíz nem kerül a patakokba.</p>", "<p>The water is not in an underground lake but in the tiny <b>gaps</b> of the rock. A pump in the well helps to bring it up.</p><p>The cooled water is <b>pushed back</b> further away. This way the water does not run out, and the salty thermal water does not end up in streams.</p>"),
        calc: tr("Másodpercenként <b>" + nf(t0 / 1000, 0) + " kg</b> víz jön fel, " + c0(p.T) + "-os.", "<b>" + nf(t0 / 1000, 0) + " kg</b> of water come up every second, at " + c0(p.T) + ".") + small("Közölt vízhozam: két turai kút együtt, óránként 300 és 700 m³. A csúszka mozgatásakor ugyanennyi vízzel számolunk. Tura visszasajtoló kútjai 2,0 és 2,1 km mélyek.", "Published flow: two wells at Tura together, 300 and 700 m³ an hour. When the slider moves we calculate with the same amount of water. The reinjection wells of Tura are 2.0 and 2.1 km deep.") },
      { id: "hx", cam: "hx", on: ["water", "hx", "but"], set: D.z,
        kick: tr("A hőcserélő", "The heat exchanger"), title: tr("A víz helyett bután forr: ehhez kevesebb hő is elég", "Butane boils instead of water: less heat is enough for it"),
        text: tr("<p>Ez a víz kevés gőzt adna. Ezért átadja a hőjét egy könnyen forró anyagnak, a <b>butánnak</b>: ez van az öngyújtóban is.</p><p>A kettő nem keveredik, csőfal választja el őket. A bután nyomás alatt elforr, és a gőze indul a turbinához.</p>", "<p>This water would give little steam. So it hands over its heat to a substance that boils easily, <b>butane</b>: the same that is in lighters.</p><p>The two do not mix, a tube wall separates them. The butane boils under pressure and its vapour sets off for the turbine.</p>"),
        calc: tr("A víz " + c0(p.T) + "-ról " + D.Tr + " °C-ra hűl, és közben <b>" + nf(p.heat, 0) + " MW</b> hőt ad át.", "The water cools from " + c0(p.T) + " to " + D.Tr + " °C and hands over <b>" + nf(p.heat, 0) + " MW</b> of heat.") + small("Hő = víztömeg · 4,2 kJ/(kg·°C) · hőmérséklet-különbség. A " + D.Tr + " °C a turai erőmű közölt átlaga; a munkaközeg ott is bután.", "Heat = mass of water · 4.2 kJ/(kg·°C) · temperature difference. The " + D.Tr + " °C is the published average of the Tura plant; its working fluid is butane too.") },
      { id: "turb", cam: "turb", on: ["but", "turb", "cool", "grid"], set: D.z,
        kick: tr("Turbina és hűtő", "Turbine and cooler"), title: tr("A butángőz forgat, lehűl, és kezdi elölről", "The butane vapour turns the machine, cools and starts again"),
        text: tr("<p>A butángőz megforgatja a <b>turbinát</b>, az pedig a generátort. Utána a <b>hűtőben</b> újra folyadék lesz belőle, és egy szivattyú visszanyomja a hőcserélőbe.</p><p>A kör zárt: a bután mindig ugyanaz marad, semmi sem ég el.</p>", "<p>The butane vapour turns the <b>turbine</b>, and the turbine turns the generator. After that it becomes liquid again in the <b>cooler</b>, and a pump pushes it back into the heat exchanger.</p><p>The loop is closed: the butane stays the same and nothing burns.</p>"),
        calc: (p.on ? tr("A generátor <b>" + mw(p.G) + "</b> teljesítményt ad, ebből az erőmű maga " + mw(p.own) + "-ot használ el.", "The generator gives <b>" + mw(p.G) + "</b>, of which the plant itself uses " + mw(p.own) + ".") : off) + small("Közölt: " + nf(D.G, 1) + " MW, ebből " + nf(D.N, 1) + " MW jut a hálózatra (a turai kutakra tervezett új erőmű). Más mélységnél a körfolyamat elvi legjobb hatásfokának " + nf(100 * D.rel, 0) + " %-ával számolunk. A mai turai gépben a gyártó szerint csavarok forognak turbina helyett.", "Published: " + nf(D.G, 1) + " MW, of which " + nf(D.N, 1) + " MW reach the grid (the new plant planned for the wells at Tura). At other depths we use " + nf(100 * D.rel, 0) + "% of the best theoretical efficiency of the cycle. According to its maker, today’s machine at Tura has rotating screws instead of a turbine.") },
      { id: "use", cam: "use", on: ["use"], set: D.z,
        kick: tr("Mennyi marad?", "How much is left?"), title: tr("A hőnek csak nagyjából a tizede lesz villamos energia", "Only about a tenth of the heat becomes electricity"),
        text: tr("<p>Minél <b>forróbb</b> a víz, annál jobban kihasználható. Egy szénerőmű gőze 600 fokos, ez a víz jóval hidegebb.</p><p>Ezért a legtöbb hő a hűtőben a levegőbe jut. Viszont a hő <b>ingyen</b> van, és éjjel-nappal érkezik.</p>", "<p>The <b>hotter</b> the water, the better it can be used. The steam of a coal plant is at 600 degrees, this water is much cooler.</p><p>So most of the heat goes into the air in the cooler. But the heat is <b>free</b> and arrives day and night.</p>"),
        calc: (p.on ? tr(nf(p.heat, 0) + " MW hőből <b>" + mw(p.N) + "</b> jut a hálózatra: ez <b>" + nf(100 * p.eta, 0) + " %</b>.", "Of " + nf(p.heat, 0) + " MW of heat <b>" + mw(p.N) + "</b> reach the grid: this is <b>" + nf(100 * p.eta, 0) + "%</b>.") : off) + small("Számolt érték a közölt teljesítményből és a víz hőjéből. Az elvi legjobb hatásfok itt (T − T₀)/(T + T₀), kelvinben, T₀ = " + D.T0 + " °C hűtéssel (feltevés).", "Calculated from the published power and the heat of the water. The best theoretical efficiency here is (T − T₀)/(T + T₀) in kelvin, with cooling at T₀ = " + D.T0 + " °C (assumption).") },
      { id: "green", cam: "green", on: ["water", "green", "wells"], set: D.z,
        kick: tr("Ami még jó valamire", "What is still useful"), title: tr("A langyos víz még üvegházat fűt", "The lukewarm water still heats a greenhouse"),
        text: tr("<p>Az erőműből kijövő víz még mindig <b>64 fokos</b>. Ez villamos energiához már kevés, fűtéshez viszont bőven elég.</p><p>Turán <b>üvegházat</b> fűtenek vele. Magyarországon a termálvíz nagy része eleve hőt ad: fürdőknek, lakásoknak, kertészeteknek.</p>", "<p>The water leaving the plant is still at <b>64 degrees</b>. This is too little for electricity but plenty for heating.</p><p>At Tura it heats a <b>greenhouse</b>. Most of the thermal water in Hungary is used for heat anyway: for baths, homes and gardens.</p>"),
        calc: tr("<b>" + D.heat + " MW</b> hő az üvegháznak: a víz " + nf(D.Tr, 0) + " °C-ról " + nf(D.Tr - D.heat * 1000 / (e.m * CP), 0) + " °C-ra hűl.", "<b>" + D.heat + " MW</b> of heat for the greenhouse: the water cools from " + nf(D.Tr, 0) + " to " + nf(D.Tr - D.heat * 1000 / (e.m * CP), 0) + " °C.") + small("Közölt hőteljesítmény (Tura); a lehűlés ebből és a két kút vizéből számolva.", "Published heat output (Tura); the cooling is calculated from it and from the water of the two wells.") },
      { id: "dry", cam: "dry", on: ["dry"], set: D.z,
        kick: tr("Ahol gőz jön fel", "Where steam comes up"), title: tr("Toszkánában maga a föld adja a gőzt", "In Tuscany the ground itself gives the steam"),
        text: tr("<p>Vulkáni vidéken a kútból <b>gőz</b> tör fel. Ott nem kell bután: a gőz tisztítás után egyenesen a turbinára megy.</p><p>Így működik az olaszországi <b>Larderello</b> környéke, ahol 1904-ben a világon először gyújtottak lámpát a föld gőzével.</p>", "<p>In volcanic areas <b>steam</b> bursts from the well. No butane is needed there: after cleaning, the steam goes straight to the turbine.</p><p>This is how the area of <b>Larderello</b> in Italy works, where lamps were first lit with steam from the ground in 1904.</p>"),
        calc: tr("Másodpercenként " + nf(S.m, 0) + " kg gőzből <b>" + nf(S.G, 0) + " MW</b>: egyetlen gép többszörösét adja a turai erőműnek.", nf(S.m, 0) + " kg of steam a second give <b>" + nf(S.G, 0) + " MW</b>: a single machine gives several times as much as the Tura plant.") + small("Közölt tervezési adat: a Valle Secolo erőmű 2. gépe, " + nf(S.p, 1) + " bar, " + nf(S.t, 0) + " °C, nettó " + nf(S.N, 0) + " MW. Az erőműben két ilyen gép van, összesen " + S.n * S.P + " MW.", "Published design data: unit 2 of the Valle Secolo plant, " + nf(S.p, 1) + " bar, " + nf(S.t, 0) + " °C, " + nf(S.N, 0) + " MW net. The plant has two such machines, " + S.n * S.P + " MW in total.") },
      { id: "why", cam: "all", on: ["under", "wells", "water", "hx", "but", "turb", "grid", "cool", "green"], set: D.z,
        kick: tr("Miért kevés?", "Why so few?"), title: tr("Éjjel-nappal dolgozik, de a fúrás drága és bizonytalan", "It works day and night, but drilling is costly and uncertain"),
        text: tr("<p>Nem függ a naptól és a széltől, ezért egész évben <b>egyenletesen</b> termel. Európában főleg Törökországban, Olaszországban és Izlandon van belőle.</p><p>A kutat viszont előre meg kell fúrni, és csak utána derül ki, hogy elég <b>forró</b> és elég <b>bő</b>-e a víz.</p>", "<p>It does not depend on the sun or the wind, so it generates <b>steadily</b> all year. In Europe most of it is in Turkey, Italy and Iceland.</p><p>The well, however, has to be drilled first, and only then does it turn out whether the water is <b>hot</b> and <b>plentiful</b> enough.</p>"),
        calc: tr("Európában <b>150</b> geotermikus erőmű működik, együtt 3,5 GW. Évente nagyjából <b>20 TWh</b>-t adnak: az idő kétharmadában mintha teljes erővel járnának.", "<b>150</b> geothermal power plants work in Europe, 3.5 GW together. They give about <b>20 TWh</b> a year: as if they ran at full power two thirds of the time.") + small("Közölt adat 2025 végéről (EGEC), Törökországgal és Izlanddal együtt; az arány ebből számolva.", "Published figures for the end of 2025 (EGEC), including Turkey and Iceland; the share is calculated from them.") }
    ];
  }

  function apply(st, c) {
    var p = T.geoPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, show = function (id, on) { each(id, function (e) { e.style.display = on ? "" : "none"; }); }, y = yz(p.z), txt = function (id, t) { each(id, function (e) { e.textContent = t; }); };
    each("lay", function (e) { e.style.transform = "translateY(" + y.toFixed(1) + "px)"; });
    each("w1", function (e) { e.setAttribute("d", "M" + XP + " 300 V" + (y + 14).toFixed(1)); }); each("w2", function (e) { e.setAttribute("d", "M" + XI + " 300 V" + (y + 14).toFixed(1)); });
    each("f1", function (e) { e.setAttribute("d", "M" + XP + " " + (y + 10).toFixed(1) + " V300"); }); each("f2", function (e) { e.setAttribute("d", "M" + XI + " 300 V" + (y + 10).toFixed(1)); });
    each("tz", function (e) { e.setAttribute("y", (y - 34).toFixed(1)); }); each("ti", function (e) { e.setAttribute("y", (y - 34).toFixed(1)); });
    txt("tz", nf(p.z, 1) + " km · " + nf(p.T, 0) + " °C"); txt("ti", tr("lehűlt víz vissza", "cooled water back"));
    each("rot", function (e) { e.classList.toggle("still", !p.on); }); show("el", p.on); show("bf", p.on); show("bub", p.on); show("af", p.on); show("u-on", p.on); show("u-off", !p.on);
    [["world", p.world], ["hu", p.hu], ["tw", p.T]].forEach(function (q) { each("p-" + q[0], function (e) { e.setAttribute("cx", cx(Math.min(200, q[1]))); e.setAttribute("cy", cy(p.z)); }); });
    each("pz", function (e) { e.setAttribute("d", "M" + CX + " " + cy(p.z) + " H" + (CX + CW)); });
    txt("u-h", tr("a víz hője: ", "heat of the water: ") + nf(p.heat, 0) + " MW");
    if (p.on) {
      var wn = UW * p.N / p.heat, wo = UW * p.own / p.heat;
      each("u-n", function (e) { e.setAttribute("x", UX); e.setAttribute("width", wn.toFixed(1)); }); each("u-o", function (e) { e.setAttribute("x", (UX + wn).toFixed(1)); e.setAttribute("width", wo.toFixed(1)); });
      each("u-c", function (e) { e.setAttribute("x", (UX + wn + wo).toFixed(1)); e.setAttribute("width", (UW - wn - wo).toFixed(1)); }); each("u-ct", function (e) { e.setAttribute("x", UX + UW - 14); });
      txt("u-ct", nf(p.cool, 0) + " MW"); txt("u-nt", tr("a hálózatra jut: ", "to the grid: ") + nf(p.N, 1) + " MW"); txt("u-ot", tr("az erőmű maga használja el: ", "used by the plant itself: ") + nf(p.own, 1) + " MW");
    }
  }

  T.register("geo", {
    camBase: 1100, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0.5, max: 3, step: 0.1, def: D.z, hu: "A kút mélysége", en: "Depth of the well", fmt: function (v) { return nf(v, 1) + " km"; } },
    insets: [],
    aria: function () { return tr("Geotermikus erőmű animált metszete: két mély kút, köztük a forró vizes kőzetréteg, a felszínen hőcserélő, turbina, hűtő és üvegház, lépésenként nagyítva", "Animated section of a geothermal power plant: two deep wells with the layer of hot water between them, and a heat exchanger, turbine, cooler and greenhouse on the surface, zoomed step by step"); },
    src: function () { return tr("A turai (Magyarország) és a Valle Secolo (Olaszország) erőmű közölt adataival számolt, szemléltető példa; nem mérés, és nem méretarányos rajz.", "Illustrative example calculated with published data of the plants at Tura (Hungary) and Valle Secolo (Italy); not a measurement, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
