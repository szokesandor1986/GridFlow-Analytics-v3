/* EuroPhase – vezetett jelenet: napkövető tartó és kétoldalas napelem (E19a), a GFTour nyilvántartásába regisztrálva.
   Egy észak–déli tengelyű, egytengelyes napkövető sorai dél felé nézve (balra kelet, jobbra nyugat), a rajz arányos: 2,3 m széles tábla, 1,5 m magas tengely,
   6,6 m sorköz. Változat: derült júniusi vagy decemberi nap; a csúszka a napszak, valódi napidőben. Az összehasonlítás alapja egy délre néző, 30 fokos rögzített tábla.
   A fizika tiszta függvény (GFTour.trackAt, GFTour.trackDay); levezetés és források: docs/40. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika (példaerőmű: 5 MWp, a naperőmű-jelenet moduljával; 37,2° északi szélesség)
  var LAT = 37.2, R = Math.PI / 180, W = 2.3, H = 1.5, GCR = 0.35, PITCH = W / GCR, MAX = 60, TILT = 30, BIF = 0.75, RHO = 0.2, PN = 5, NT = 96;
  var DAYS = { jun: 172, dec: 355 }, SOIL = { grass: 0.2, sand: 0.36, snow: 0.82 };
  function sun(h, day) { // west: nyugati, south: déli összetevő; dni: Meinel, légtömeg: Kasten és Young; theta: a kelet–nyugati síkra vetített irány (nyugat felé pozitív)
    var d = 23.45 * Math.sin(2 * Math.PI * (284 + day) / 365) * R, f = LAT * R, w = 15 * (h - 12) * R, up = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(w), el = Math.asin(up) / R;
    var am = el > 0 ? 1 / (up + 0.50572 * Math.pow(el + 6.07995, -1.6364)) : 0, west = Math.cos(d) * Math.sin(w);
    return { el: el, up: up, west: west, south: Math.cos(d) * Math.cos(w) * Math.sin(f) - Math.sin(d) * Math.cos(f), dni: el > 0 ? 1353 * Math.pow(0.7, Math.pow(am, 0.678)) : 0, theta: Math.atan2(west, Math.max(1e-6, up)) / R };
  }
  /* A tábla szöge: a Nap felé fordul, legfeljebb 60 fokig. Ha közben a sorok árnyékolnák egymást (cos θ < sorkitöltés), annyival visszabillen, hogy az árnyék
     épp ne érje a szomszédot. */
  function angle(s) {
    if (s.el <= 0) return { a: 0, back: false };
    var c = Math.cos(s.theta * R), back = c < GCR, a = back ? s.theta - Math.sign(s.theta) * Math.acos(c / GCR) / R : s.theta;
    return { a: Math.max(-MAX, Math.min(MAX, a)), back: back };
  }
  function frontOf(s, a, rho) { var c = Math.cos(a * R), dhi = 0.1 * s.dni; return s.el > 0 ? s.dni * Math.max(0, s.up * c + s.west * Math.sin(a * R)) + dhi * (1 + c) / 2 + rho * (s.dni * s.up + dhi) * (1 - c) / 2 : 0; }
  function fixedOf(s, rho) { var c = Math.cos(TILT * R), dhi = 0.1 * s.dni; return s.el > 0 ? s.dni * Math.max(0, s.up * c + s.south * Math.sin(TILT * R)) + dhi * (1 + c) / 2 + rho * (s.dni * s.up + dhi) * (1 - c) / 2 : 0; }
  /* A hátoldal síkbeli sugárkövetéssel: öt pontból 60 irányban nézzük, mit lát: talajt (napos vagy árnyékos), égboltot vagy szomszéd sort.
     g: ennyi fény jönne vissza tökéletesen fehér talajról (ezt szorozza a talaj fényvisszaverése), sky: az égboltról közvetlenül érkező rész. */
  function rearOf(s, a) {
    if (s.el <= 0) return { g: 0, sky: 0 };
    var ca = Math.cos(a * R), sa = Math.sin(a * R), dhi = 0.1 * s.dni, k = s.west / s.up, g = 0, sky = 0, N = 60, i, j, m;
    function lit(x) { for (var m = Math.floor(x / PITCH - 8); m <= Math.ceil(x / PITCH + 8); m++) { var den = ca + k * sa, u = (x + k * H - m * PITCH) / den; if (Math.abs(den) > 1e-6 && Math.abs(u) <= W / 2) return 0; } return 1; }
    for (j = -2; j <= 2; j++) for (i = 0; i < N; i++) {
      var u0 = j * 0.2 * W, x = u0 * ca, z = H - u0 * sa, q = (-90 + 180 * (i + 0.5) / N) * R, w = 0.5 * Math.cos(q) * Math.PI / N / 5;
      var dx = -sa * Math.cos(q) + ca * Math.sin(q), dz = -ca * Math.cos(q) - sa * Math.sin(q), t = dz < 0 ? -z / dz : 1e9, hit = false;
      for (m = -4; m <= 4; m++) if (m) { var det = dx * sa + dz * ca, tt = Math.abs(det) < 1e-9 ? -1 : ((m * PITCH - x) * sa + (H - z) * ca) / det; if (tt > 1e-6 && tt < t && Math.abs((x + tt * dx - m * PITCH) * ca - (z + tt * dz - H) * sa) <= W / 2) { t = tt; hit = true; } }
      if (hit) continue; if (dz < 0) g += w * (s.dni * s.up * lit(x + t * dx) + dhi * (1 - GCR)); else sky += w * dhi;
    }
    return { g: g, sky: sky };
  }
  function mw(G) { return G <= 0 ? 0 : PN * G / 1000 * Math.max(0, 1 - 0.0035 * G * 25 / 800) * 0.96 * 0.98; }   // mint a naperőmű-jelenetben (GFTour.solarPhysics)
  T.trackAt = function (h, season, rho) {
    rho = rho == null ? RHO : rho; h = Math.max(0, Math.min(24, +h)); var s = sun(h, DAYS[season] || DAYS.jun), A = angle(s), front = frontOf(s, A.a, rho), r = rearOf(s, A.a), rear = rho * r.g + r.sky, fix = fixedOf(s, rho);
    return { h: h, el: s.el, up: s.up, theta: s.theta, dni: s.dni, a: A.a, back: A.back, night: s.el <= 0, front: front, rear: rear, fix: fix, pf: mw(fix), pt: mw(front), pb: mw(front + BIF * rear), g: r.g, sky: r.sky };
  };
  var memo = {};
  T.trackDay = function (season, rho) { // egy nap negyedórás lépésekben, MW és MWh
    rho = rho == null ? RHO : rho; var key = season + rho; if (memo[key]) return memo[key];
    var out = [], i, f = 24 / NT, sum = function (k) { return out.slice(0, NT).reduce(function (s, x) { return s + x[k] * f; }, 0); };
    for (i = 0; i <= NT; i++) out.push(T.trackAt(i * f, season, rho));
    out.fix = sum("pf"); out.trk = sum("pt"); out.bif = sum("pb"); return (memo[key] = out);
  };
  T.TRACK = { sun: sun, angle: angle, rear: rearOf, W: W, H: H, PITCH: PITCH, GCR: GCR, MAX: MAX, BIF: BIF, RHO: RHO, SOIL: SOIL, DAYS: DAYS, TILT: TILT };

  // ---------------------------------------------------------------- rajz: 40 képpont = 1 m; a tengely y = 300, a talaj y = 360; a szélső sorok azért vannak, hogy az árnyékuk is meglegyen
  var G = 360, AY = 300, HW = 46, MX = 393, ROW = [-133, 130, 393, 656, 919], SUNR = 245;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function table(w) { var d = "", i; for (i = 1; i < 6; i++) d += "M" + (-w + 2 * w * i / 6).toFixed(1) + " -5 V0 "; return '<rect class="pvm" x="' + -w + '" y="-5" width="' + 2 * w + '" height="5" rx="1"/><path class="ln thin" d="' + d + 'M-' + w * 0.7 + " 2 H" + w * 0.7 + '"/>'; }
  function post(x) { return '<path class="ln m" d="M' + x + " " + G + " V" + (AY + 3) + '"/>'; }
  var BX = 872, BW = 330, BY = 806, BH = 28;                                              // napi görbék: BH képpont = 1 MW
  function curve(key) {
    var a = T.trackDay(key), out = "";
    [["pf", "c-fix"], ["pt", "c-trk"], ["pb", "c-bif"]].forEach(function (q) { out += '<path class="crv ' + q[1] + '" d="' + a.map(function (r, i) { return (i ? "L" : "M") + (BX + BW * r.h / 24).toFixed(1) + " " + (BY - BH * r[q[0]]).toFixed(1); }).join(" ") + '"/>'; });
    return '<g class="' + key + '-only">' + out + "</g>";
  }
  function svg() {
    var s = '<path class="ground" d="M-600 ' + G + " H1600 V600 H-600 Z" + '"/>', arc = "", i;
    for (i = -90; i <= 90; i += 6) arc += (arc ? " L" : "M") + (MX + SUNR * Math.sin(i * R)).toFixed(1) + " " + (AY - SUNR * Math.cos(i * R)).toFixed(1);
    s += '<g data-p="sun"><path class="ln thin arc" d="' + arc + '"/>' + '<g data-k="sun"><circle class="glow" style="fill:#ffd166" cx="0" cy="0" r="22"/><circle cx="0" cy="0" r="13" fill="#ffd166"/></g></g>';
    s += '<g data-p="way">' + mu(-30, 388, tr("← kelet", "← east")) + k(MX, 388, tr("napkövető sorok", "tracker rows")) + mu(816, 388, tr("nyugat →", "west →"), "end") + "</g>";
    s += '<g data-p="shd"><path class="lit" data-k="lit" d=""/>' + mu(MX, 382, tr("sárga: napos talaj", "yellow: sunlit ground"), "middle") + "</g>";
    s += '<g data-p="row"><g class="rays">' + ROW.map(function (x, j) { return '<path class="air sun" data-ray="' + j + '" d=""/>'; }).join("") + "</g>" + ROW.map(function (x) { return post(x) + '<g transform="translate(' + x + " " + AY + ')"><g data-k="tab">' + table(HW) + '</g><circle class="w" cx="0" cy="0" r="3.4"/></g>'; }).join("") + "</g>";
    s += '<g data-p="gho"><g transform="translate(' + MX + " " + AY + ')"><rect class="gho" data-k="gho" x="' + -HW + '" y="-5" width="' + 2 * HW + '" height="5" rx="1"/></g>' + mu(524, 384, tr("szaggatott: így árnyékolná a következő sort", "dashed: this would shade the next row"), "middle") + "</g>";
    s += '<g data-p="bnc" class="rays"><path class="air sun bn" data-k="bnl" d=""/><path class="air sun bn" data-k="bnr" d=""/></g>';
    s += '<g data-p="drv"><circle class="w o" cx="' + MX + '" cy="' + AY + '" r="8"/><path class="ln" d="M' + (MX - 4) + " " + (AY - 2) + " a4.6 4.6 0 0 1 8 0 M" + (MX + 1.6) + " " + (AY - 2.4) + " L" + (MX + 4) + " " + (AY - 2) + " L" + (MX + 4.6) + " " + (AY - 4.6) + '"/><rect class="w" x="' + (MX - 6) + '" y="' + (AY + 8) + '" width="12" height="9" rx="1.6"/>' + [[AY + 1.5, tr("csőtengely", "torque tube")], [AY + 14, tr("motor", "motor")]].map(function (q) { return '<text class="mu" data-k="lbl" x="' + (MX + 12) + '" y="' + q[0] + '">' + q[1] + "</text>"; }).join("") + "</g>";
    // összevetés: rögzített és követő tábla
    s += '<g data-p="cmp"><rect class="pnl" x="30" y="620" width="370" height="230" rx="10"/><path class="ln" d="M56 806 H192 M238 806 H374"/><path class="ln m" d="M106 806 V776 M142 806 V758"/><g transform="translate(124 762) rotate(-30)">' + table(42) + "</g>" + k(124, 660, tr("rögzített", "fixed")) + mu(124, 832, tr("délre néz, " + TILT + "°", "faces south, " + TILT + "°"), "middle") +
      '<path class="ln m" d="M306 806 V757"/><g transform="translate(306 754)"><g opacity=".32"><g transform="rotate(-52)">' + table(42) + '</g><g transform="rotate(52)">' + table(42) + "</g></g>" + table(42) + '<circle class="w" cx="0" cy="0" r="3.4"/></g>' + k(306, 660, tr("napkövető", "tracking")) + mu(306, 832, tr("reggel keletre, este nyugatra", "east at dawn, west at dusk"), "middle") + "</g>";
    // a kétoldalas modul rétegei
    s += '<g data-p="lay"><rect class="pnl" x="430" y="620" width="370" height="230" rx="10"/><path class="air sun" style="stroke-width:2.4" d="M486 640 L502 692 M526 640 L542 692 M566 640 L582 692 M606 640 L622 692"/><path class="air sun bn" d="M500 812 L514 750 M552 812 L566 750 M604 812 L618 750"/><rect class="gls" x="462" y="696" width="196" height="13" rx="2"/>' + [0, 1, 2, 3, 4, 5, 6].map(function (j) { return '<rect class="pvm" x="' + (464 + j * 28) + '" y="714" width="24" height="7"/>'; }).join("") + '<rect class="gls" x="462" y="726" width="196" height="13" rx="2"/><path class="lit" d="M456 814 H664"/>' +
      mu(670, 706, tr("üveg", "glass")) + k(670, 721, tr("napelemcellák", "solar cells"), "start") + mu(670, 737, tr("üveg a hátoldalon", "glass on the rear")) + mu(670, 660, tr("napfény", "sunlight")) + mu(670, 790, tr("a talajról", "light from")) + mu(670, 798, tr("visszavert fény", "the ground")) + "</g>";
    // napi görbék
    s += '<g data-p="day"><rect class="pnl" x="830" y="620" width="390" height="236" rx="10"/>' + [0, 2, 4].map(function (v) { return '<path class="ln thin" d="M' + BX + " " + (BY - BH * v) + " H" + (BX + BW) + '"/>' + mu(BX - 5, BY - BH * v + 2, v + (v === 4 ? " MW" : ""), "end"); }).join("") + curve("jun") + curve("dec") +
      [["c-fix", tr("rögzített", "fixed"), 0], ["c-trk", tr("napkövető", "tracking"), 92], ["c-bif", tr("napkövető, kétoldalas", "tracking, bifacial"), 190]].map(function (q) { return '<path class="crv ' + q[0] + '" d="M' + (BX + q[2]) + ' 642 h16"/>' + mu(BX + q[2] + 21, 644, q[1]); }).join("") +
      [0, 6, 12, 18, 24].map(function (h) { return mu(BX + BW * h / 24, BY + 14, h + (h === 24 ? " h" : ""), "middle"); }).join("") + '<path class="cur" data-k="cur" d="M' + BX + " 656 V" + BY + '"/></g>';
    return s;
  }
  var CAM = { all: [-60, -80, 910, 564.2], near: [283, 238, 220, 136.4], two: [315, 185, 420, 260.4], gnd: [243, 212, 300, 186], cmp: [20, 612, 390, 241.8], lay: [420, 612, 390, 241.8], day: [820, 612, 410, 254.2] };

  // ---------------------------------------------------------------- lépések
  function clock(h) { var m = Math.round(h * 60), a = Math.floor(m / 60), b = m % 60; return (a < 10 ? "0" : "") + a + ":" + (b < 10 ? "0" : "") + b; }
  function pct(a, b) { var v = 100 * (a / b - 1); return (v < 0 ? "−" : "+") + nf(Math.abs(v), 0) + " %"; }
  function pctEn(a, b) { return pct(a, b).replace(" %", "%"); }
  function steps(st) {
    var dec = st.variant === "dec", key = dec ? "dec" : "jun", p = T.trackAt(st.v, key), d = T.trackDay(key), at = clock(p.h), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, deg = nf(Math.abs(p.a), 0), gain = function (r) { var q = T.trackDay(key, SOIL[r]); return nf(100 * (q.bif / q.trk - 1), 0); };
    var dark = tr("Most <b>" + at + "</b> van, a Nap a látóhatár alatt. A táblák vízszintesen várják a reggelt.", "It is <b>" + at + "</b> and the Sun is below the horizon. The panels lie flat until morning."), side = p.a < -0.5 ? tr(" kelet felé", " to the east") : p.a > 0.5 ? tr(" nyugat felé", " to the west") : "";
    return [
      { id: "path", cam: "all", on: ["sun", "row", "way"], set: 9,
        kick: tr("A Nap útja", "Path of the Sun"), title: tr("A tábla egész nap a Nap felé fordul", "The panel turns with the Sun all day"),
        text: tr("<p>Az <b>egytengelyes napkövető</b> sorai észak–déli irányban állnak. Reggel kelet felé billennek, délben vízszintesek, este nyugat felé néznek.</p><p>Így a napfény reggel és este is meredekebben éri a táblát, és ugyanaz a modul több villamos energiát ad.</p>",
          "<p>The rows of a <b>single-axis tracker</b> run north to south. They tilt to the east in the morning, lie flat at noon and face west in the evening.</p><p>Sunlight therefore meets the panel at a steeper angle in the morning and evening too, and the same module gives more electrical energy.</p>"),
        calc: p.night ? dark : tr("<b>" + at + "</b>: a Nap " + nf(p.el, 0) + "° magasan áll, " + (deg === "0" ? "a tábla <b>vízszintes</b>." : "a tábla <b>" + deg + "°</b>‑ban dől" + side + "."), "<b>" + at + "</b>: the Sun stands " + nf(p.el, 0) + "° high and " + (deg === "0" ? "the panel lies <b>flat</b>." : "the panel is tilted by <b>" + deg + "°</b>" + side + ".")) + small("Számolt érték: derült nap, 37° északi szélesség, valódi napidő (délben delel a Nap).", "Calculated: a clear day, 37° north, true solar time (the Sun is highest at noon).") },
      { id: "fix", cam: "cmp", on: ["cmp"], inset: "now", set: dec ? 12 : 8,
        kick: tr("Összevetés", "Comparison"), title: dec ? tr("Télen, délben a rögzített tábla jár jobban", "At noon in winter the fixed panel does better") : tr("A rögzített tábla csak dél körül van jó helyen", "A fixed panel is well placed only around noon"),
        text: tr("<p>A <b>rögzített</b> tábla ferdén, dél felé néz. Délben kapja a legtöbb fényt, reggel és este alig valamit.</p><p>A <b>napkövető</b> ilyenkor is sokat termel. Dél felé viszont nem tud dőlni, ezért télen, alacsony napállásnál délben elmarad.</p>",
          "<p>The <b>fixed</b> panel is tilted towards the south. It gets the most light at noon and hardly any in the morning and evening.</p><p>The <b>tracker</b> still generates a lot at those hours. But it cannot tilt to the south, so in winter, with a low Sun, it falls behind at noon.</p>"),
        calc: p.night ? dark : tr("<b>" + at + "</b>: a rögzített erőmű <b>" + nf(p.pf, 1) + " MW</b>, a napkövető <b>" + nf(p.pt, 1) + " MW</b> teljesítményt ad.", "<b>" + at + "</b>: the fixed plant delivers <b>" + nf(p.pf, 1) + " MW</b>, the tracking one <b>" + nf(p.pt, 1) + " MW</b>.") + small("Két egyforma, " + PN + " MW-os példaerőmű; számolt érték derült napra.", "Two identical " + PN + " MW example plants; calculated for a clear day.") },
      { id: "drive", cam: "near", on: ["row", "drv"], set: 15,
        kick: tr("A forgatómű", "The drive"), title: tr("Egy motor egy egész sort forgat", "One motor turns a whole row"),
        text: tr("<p>A modulok egy hosszú <b>csőtengelyre</b> vannak szerelve. A sort egy kis motor fordítja, olyan lassan, hogy szemmel alig látszik.</p><p>Erős szélben a vezérlés <b>szélvédő állásba</b> fordítja a táblákat. Hogy ez vízszintes vagy meredekebb, az gyártónként más.</p>",
          "<p>The modules are mounted on a long <b>torque tube</b>. A small motor turns the row, so slowly that the eye hardly sees it.</p><p>In strong wind the controller turns the panels to a <b>stow position</b>. Whether this is flat or steeper depends on the manufacturer.</p>"),
        calc: p.night ? dark : tr("A tábla most <b>" + deg + "°</b>‑ban áll. A példában legfeljebb <b>" + MAX + "°</b>‑ig dől.", "The panel is now at <b>" + deg + "°</b>. In this example it tilts to <b>" + MAX + "°</b> at most.") + small("Példaérték; a végállás gyártónként más.", "Example value; the end position depends on the manufacturer.") },
      { id: "back", cam: "two", on: ["row", "gho"], set: dec ? 8.5 : 6,
        kick: tr("Visszabillenés", "Backtracking"), title: tr("Alacsony napállásnál kitér a saját árnyéka elől", "With a low Sun it dodges its own shadow"),
        text: tr("<p>Reggel és este a sorok egymásra vetnének árnyékot. Már egy keskeny árnyékcsík is sokat elvesz, mert a cellák <b>sorba vannak kötve</b>.</p><p>A vezérlés ezért ilyenkor laposabbra állítja a táblákat, épp annyira, hogy a fény a következő sort is érje.</p>",
          "<p>In the morning and evening the rows would shade each other. Even a narrow strip of shadow costs a lot, because the cells are <b>connected in series</b>.</p><p>So the controller sets the panels flatter at these hours, just enough for the light to reach the next row as well.</p>"),
        calc: p.night ? dark : p.back ? tr("<b>" + at + "</b>: a Nap felé " + nf(Math.abs(p.theta), 0) + "°‑ban kellene dőlnie, mégis csak <b>" + deg + "°</b>‑ban áll.", "<b>" + at + "</b>: facing the Sun would take " + nf(Math.abs(p.theta), 0) + "°, yet it stands at only <b>" + deg + "°</b>.") : tr("<b>" + at + "</b>: a Nap elég magasan jár, nem kell visszabillenni.", "<b>" + at + "</b>: the Sun is high enough, no backtracking is needed.") },
      { id: "rear", cam: "lay", on: ["lay"], set: 11,
        kick: tr("Két oldal", "Two sides"), title: tr("A hátoldal is termel", "The rear side generates too"),
        text: tr("<p>A <b>kétoldalas modul</b> hátlapja is üveg. A talajról visszavert és az égboltról érkező fény hátulról is eléri a cellákat, és azok ezt is hasznosítják.</p><p>A hátoldal valamivel gyengébb: a példában ugyanannyi fényből az előoldal termelésének háromnegyedét adja.</p>",
          "<p>The rear of a <b>bifacial module</b> is glass too. Light reflected by the ground and coming from the sky also reaches the cells from behind, and they use it.</p><p>The rear is somewhat weaker: in this example it gives three quarters of what the front would from the same light.</p>"),
        calc: p.night ? dark : tr("<b>" + at + "</b>: elölről <b>" + nf(p.front, 0) + " W/m²</b>, hátulról <b>" + nf(p.rear, 0) + " W/m²</b> fény éri.", "<b>" + at + "</b>: <b>" + nf(p.front, 0) + " W/m²</b> of light arrives at the front and <b>" + nf(p.rear, 0) + " W/m²</b> at the rear.") + small("Számolt érték füves talajjal; a háromnegyed példaérték.", "Calculated for grassy ground; the three quarters are an example value.") },
      { id: "ground", cam: "gnd", on: ["row", "bnc", "shd"], inset: "soil", set: dec ? 11 : 10,
        kick: tr("A talaj", "The ground"), title: tr("Világos talajon többet ad a hátoldal", "Over light ground the rear gives more"),
        text: tr("<p>A fű a fénynek csak egy részét veri vissza, a száraz homok többet, a friss hó a nagy részét.</p><p>Az is számít, milyen magasan van a tábla, és milyen messze a következő sor. Az <b>árnyékos talajról</b> alig jön fény.</p>",
          "<p>Grass reflects only part of the light, dry sand more and fresh snow most of it.</p><p>It also matters how high the panel is and how far away the next row stands. Hardly any light comes from <b>shaded ground</b>.</p>"),
        calc: tr("Ezen a napon a hátoldal füvön <b>" + gain("grass") + " %</b>‑kal, homokon <b>" + gain("sand") + " %</b>‑kal, friss havon <b>" + gain("snow") + " %</b>‑kal növeli a termelést.", "On this day the rear adds <b>" + gain("grass") + "%</b> over grass, <b>" + gain("sand") + "%</b> over sand and <b>" + gain("snow") + "%</b> over fresh snow.") + small("Számolt értékek 20, 36 és 82 % fényvisszaveréssel.", "Calculated with 20, 36 and 82% of the light reflected.") },
      { id: "day", cam: "day", on: ["day"], set: dec ? 12 : 17,
        kick: tr("Egy nap", "One day"), title: dec ? tr("Télen, derült napon a követő kevesebbet ad", "On a clear winter day the tracker gives less") : tr("Nyáron reggel és este nyer a legtöbbet", "In summer it gains most in the morning and evening"),
        text: tr("<p>A napkövető nem a déli csúcsot emeli, hanem a <b>termelés idejét szélesíti</b>: reggel hamarabb felfut, és este tovább kitart.</p><p>Mérések és számítások szerint éves szinten a követés 15–25 százalékot ad, a kétoldalas modul erre még 4–15 százalékot. A pontos érték a helytől és a talajtól függ.</p>",
          "<p>The tracker does not raise the noon peak but <b>widens the hours of generation</b>: it ramps up earlier in the morning and lasts longer in the evening.</p><p>According to measurements and models, tracking adds 15–25 percent over a year, and bifacial modules another 4–15 percent. The exact value depends on the site and the ground.</p>"),
        calc: tr("Rögzített: <b>" + nf(d.fix, 1) + " MWh</b>. Napkövető: <b>" + nf(d.trk, 1) + " MWh</b> (" + pct(d.trk, d.fix) + "). Kétoldalas is: <b>" + nf(d.bif, 1) + " MWh</b>.", "Fixed: <b>" + nf(d.fix, 1) + " MWh</b>. Tracking: <b>" + nf(d.trk, 1) + " MWh</b> (" + pctEn(d.trk, d.fix) + "). Bifacial too: <b>" + nf(d.bif, 1) + " MWh</b>.") + small("Számolt értékek egy " + PN + " MW-os példaerőműre, derült " + (dec ? "decemberi" : "júniusi") + " napra.", "Calculated for a " + PN + " MW example plant on a clear day in " + (dec ? "December" : "June") + ".") }
    ];
  }

  // ---------------------------------------------------------------- beszúrt ábrák: vízszintes sávok
  function bars(title, rows, top, d, unit) {
    var F = ' font-size="10" font-family="inherit"';
    return "<h4>" + title + '</h4><svg viewBox="0 0 250 74">' + rows.map(function (r, i) { var y = 2 + i * 24, b = 118 * r[1] / top; return '<text x="0" y="' + (y + 12) + '" fill="#a3b6b1"' + F + ">" + r[0] + '</text><rect x="86" y="' + y + '" width="' + Math.max(1, b).toFixed(1) + '" height="16" rx="3" fill="' + r[2] + '"/><text x="' + (91 + b).toFixed(1) + '" y="' + (y + 12) + '" fill="#e9f1ee"' + F + ">" + nf(r[1], d) + unit + "</text>"; }).join("") + "</svg>";
  }
  function nowInset(st) { var p = T.trackAt(st.v, st.variant); return bars(tr("Teljesítmény most, MW", "Power now, MW"), [[tr("rögzített", "fixed"), p.pf, "#3f8fe8"], [tr("napkövető", "tracking"), p.pt, "#c98a12"], [tr("és kétoldalas", "and bifacial"), p.pb, "#2aa48d"]], 5, 1, ""); }
  function soilInset() { return bars(tr("Ennyi fényt ver vissza a talaj", "Share of light the ground reflects"), [[tr("fű", "grass"), 100 * SOIL.grass, "#c98a12"], [tr("száraz homok", "dry sand"), 100 * SOIL.sand, "#c98a12"], [tr("friss hó", "fresh snow"), 100 * SOIL.snow, "#c98a12"]], 100, 0, tr(" %", "%")); }

  function apply(st, c) {
    var p = T.trackAt(st.v, st.variant), el = c.svg, a = p.a * R, th = p.theta * R, sx = Math.sin(th), sy = -Math.cos(th), each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, F = function (v) { return v.toFixed(1); };
    el.classList.toggle("night", p.night); each("sun", function (e) { e.setAttribute("transform", "translate(" + F(MX + SUNR * sx) + " " + F(AY + SUNR * sy) + ")"); });
    each("tab", function (e) { e.setAttribute("transform", "rotate(" + F(p.a) + ")"); }); each("cur", function (e) { e.setAttribute("d", "M" + F(BX + BW * p.h / 24) + " 656 V" + BY); });
    ROW.forEach(function (x, j) { // a fénysugarak a táblán érnek véget
      el.querySelector('[data-ray="' + j + '"]').setAttribute("d", [-32, 0, 32].map(function (u) { var X = x + u * Math.cos(a), Y = AY + u * Math.sin(a) - 4; return "M" + F(X + 140 * sx) + " " + F(Y + 140 * sy) + " L" + F(X) + " " + F(Y); }).join(" "));
    });
    each("gho", function (e) { e.setAttribute("transform", "rotate(" + F(p.night ? 0 : Math.max(-MAX, Math.min(MAX, p.theta))) + ")"); });
    var side = p.a > 0 ? -1 : 1; each("lbl", function (e) { e.setAttribute("x", MX + 12 * side); e.setAttribute("text-anchor", side < 0 ? "end" : "start"); });   // a feliratok a tábla fölemelt fele alatt
    // árnyék a talajon: a két táblaszél vetülete; ami közte van, sötét
    var tan = Math.tan(th), sh = ROW.map(function (x) { return [-1, 1].map(function (q) { return x + q * HW * Math.cos(a) - (G - AY - q * HW * Math.sin(a)) * tan; }).sort(function (m, n) { return m - n; }); }).sort(function (m, n) { return m[0] - n[0]; });
    var at = -400, lit = ""; sh.concat([[1300, 1300]]).forEach(function (q) { if (q[0] > at + 0.5) lit += "M" + F(at) + " " + (G + 1.5) + " H" + F(q[0]) + " "; at = Math.max(at, q[1]); });
    each("lit", function (e) { e.setAttribute("d", p.night ? "" : lit); });
    // visszavert fény a középső tábla hátoldalára
    var mine = [-1, 1].map(function (q) { return MX + q * HW * Math.cos(a) - (G - AY - q * HW * Math.sin(a)) * tan; }).sort(function (m, n) { return m - n; });
    [["bnl", mine[0] - 14, -20], ["bnr", mine[1] + 14, 20]].forEach(function (q) {
      var X = MX + q[2] * Math.cos(a), Y = AY + q[2] * Math.sin(a) + 3, see = (q[1] - X) * -Math.sin(a) + (G - Y) * Math.cos(a) > 0 && Math.abs(q[1] - MX) < 210 && !sh.some(function (s) { return q[1] > s[0] && q[1] < s[1]; });
      each(q[0], function (e) { e.setAttribute("d", see && !p.night ? "M" + F(q[1] + 170 * sx) + " " + F(G + 170 * sy) + " L" + F(q[1]) + " " + G + " L" + F(X) + " " + F(Y) : ""); });
    });
  }

  T.register("solartrack", {
    camBase: 880, cam: CAM, svg: svg, steps: steps, apply: apply,
    variants: [{ id: "jun", hu: "Június", en: "June" }, { id: "dec", hu: "December", en: "December" }], variantsLabel: { hu: "Évszak", en: "Season" },
    param: { min: 0, max: 24, step: 0.25, def: 9, hu: "Napszak", en: "Time of day", fmt: clock },
    insets: [{ id: "now", pos: "l", w: 236, dyn: true, html: nowInset }, { id: "soil", pos: "l", w: 236, html: soilInset }],
    aria: function () { return tr("Napkövető napelemsorok animált rajza a Nap napi útjával, lépésenként nagyítva", "Animated drawing of solar tracker rows with the daily path of the Sun, zoomed step by step"); },
    src: function () { return tr("Szemléltető példa, arányos rajz: 2,3 m széles tábla, 6,6 m sorköz. A görbék számolt értékek derült napra, nem mérések.", "Illustrative example, drawn to scale: panels 2.3 m wide, rows 6.6 m apart. The curves are calculated for a clear day, not measured."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
