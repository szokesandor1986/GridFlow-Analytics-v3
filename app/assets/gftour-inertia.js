/* GridFlow – vezetett jelenet: rendszer-tehetetlenség (forgó tömeg) és a frekvencia az első másodpercekben, a GFTour nyilvántartásába regisztrálva.
   Guided scene: system inertia (rotational energy) and the frequency in the first seconds after a loss of generation, registered in the GFTour scene registry. HU/EN.
   A számolás tiszta függvény (GFTour.inertiaPhysics, GFTour.inertiaSupport); a rajz elvi séma, nem egy konkrét rendszer rajza.
   A forgó tömeg (E) a Forgó tömeg oldal becslése (ENTSO-E 16.1.B&C × H és LF); a jelenet ezt kapja meg a state.ctx mezőben:
   { E, Emin, cls:{nuclear,coal,gas,hydro,bio,other}, stamp, area, demo }. Ha nincs adat, a jelenet egy jelölt példaértéket használ. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika
  // E: forgó tömeg GWs-ban, dp: kiesett teljesítmény MW-ban. A kezdeti szakasz csillapítatlan: df/dt = −ΔP · f0 / (2 · E).
  var F0 = 50, EX = 1400, FCR_DEV = 0.2, MAX_DEV = 0.8, FCR_SEC = 30, REF_MW = 3000;
  T.inertiaPhysics = function (e, dp) {
    e = +e; dp = +dp;
    if (!(e > 0) || !(dp >= 0)) return null;
    var rocof = dp / 1000 * F0 / (2 * e);                      // Hz/s, pozitív szám (a frekvencia csökkenésének sebessége)
    return {
      e: e, dp: dp, rocof: rocof, mwh: e * 1000 / 3600,
      at: function (t) { return F0 - rocof * t; },
      tDev: function (df) { return rocof > 0 ? df / rocof : null; },
      tFcr: rocof > 0 ? FCR_DEV / rocof : null, tMax: rocof > 0 ? MAX_DEV / rocof : null
    };
  };
  // Feltételezett gyors teljesítménypótlás (ugyanaz a modell, mint a Forgó tömeg oldal GFInertia.supportAt függvénye): késleltetés után rámpával nő, nincs túlpótlás.
  T.inertiaSupport = function (e, dp, peak, delay, ramp, t) {
    if (![e, dp, peak, delay, ramp, t].every(function (x) { return typeof x === "number" && isFinite(x); }) || e <= 0 || dp <= 0 || peak < 0 || peak > dp || delay < 0 || ramp <= 0 || t < 0) return null;
    var active = Math.max(0, t - delay), rise = Math.min(active, ramp), power = peak * rise / ramp;
    var energy = peak * (rise * rise / (2 * ramp) + Math.max(0, active - ramp));
    return { power: power, deficit: dp - power, frequency: F0 - F0 * (dp * t - energy) / (2000 * e), baseline: F0 - F0 * dp * t / (2000 * e) };
  };
  var SUP = { frac: 0.5, delay: 0.2, ramp: 0.5 };              // ugyanaz az alapérték, mint az oldal kézi szimulációjában

  function ctxOf(st) { return st.ctx || {}; }
  function eOf(st) {
    var c = ctxOf(st), v = st.variant === "min" && c.Emin > 0 ? c.Emin : c.E;
    return v > 0 ? v : EX;
  }
  function example(st) { return !(ctxOf(st).E > 0); }

  var LAB = { nuclear: ["Atomerőmű", "Nuclear"], coal: ["Szén", "Coal"], gas: ["Földgáz", "Natural gas"], hydro: ["Víz", "Hydro"], bio: ["Biomassza és hulladék", "Biomass and waste"], other: ["Egyéb", "Other"] };
  var CLS = ["nuclear", "gas", "coal", "hydro", "bio", "other"];

  // ---------------------------------------------------------------- rajzelemek (viewBox 1000 × 620, a szinkron hálózat gyűjtősínje vízszintesen középen)
  // A gépek oldalnézeti, műszaki rajzok (kúpos házak, lapátsorok, csapágyak, generátor), ugyanazzal a megjelenéssel, mint a többi vezetett jelenetben.
  // A forgás látszik (lapátsorok és pólusok), a szinkrongépeké a hálózat frekvenciájával lassul (a „sync” csoport, lásd syncDriver).
  var YB = 300, AX = 420;
  function el(d, cls) { return '<path class="elb' + (cls ? " " + cls : "") + '" d="' + d + '"/><path class="el' + (cls ? " " + cls : "") + '" d="' + d + '"/>'; }
  function f1(v) { return (+v).toFixed(1); }
  // lapátsor: egy-egy függőleges vonal, amelynek látszó hossza a forgással változik (oldalnézetben forgó lapátkör)
  function rows(xs, cy, hh, off, rs, seed) {
    return xs.map(function (x, i) {
      var r = hh(x) - off, ph = -(((i * 0.31) + seed) % 1);
      return '<g class="bs" style="--rs:' + rs + "s;--ph:" + ph.toFixed(2) + ";transform-origin:" + f1(x) + "px " + cy + 'px"><path class="ln bl" d="M' + f1(x) + " " + f1(cy - r) + " V" + f1(cy + r) + '"/></g>';
    }).join("");
  }
  // kúpos turbina- vagy kompresszorház (x0 → x1, a félmagasság h0 → h1), n lapátsorral és állólapát-ékekkel
  function casing(x0, x1, cy, h0, h1, n, rs, seed, cls) {
    var hh = function (x) { return h0 + (h1 - h0) * (x - x0) / (x1 - x0); }, xs = [], vs = "", i, x, hv;
    for (i = 0; i < n; i++) xs.push(x0 + (i + 0.62) * (x1 - x0) / (n + 0.12));
    for (i = 0; i < n; i++) { x = x0 + (i + 0.12) * (x1 - x0) / (n + 0.12); hv = hh(x); vs += "M" + f1(x) + " " + f1(cy - hv) + " v6 M" + f1(x) + " " + f1(cy + hv) + " v-6 "; }
    return '<path class="w ' + (cls || "") + '" d="M' + x0 + " " + f1(cy - h0) + " L" + x1 + " " + f1(cy - h1) + " V" + f1(cy + h1) + " L" + x0 + " " + f1(cy + h0) + ' Z"/>' +
      '<path class="ln thin" d="' + vs + '"/>' + rows(xs, cy, hh, 7, rs, seed);
  }
  // generátor oldalnézetben: váz, hűtőbordák, ablakban a forgórész pólusai (mozgó szaggatás), kapocsdoboz
  function gen(x, cy, w, h, rs, tb) {
    var y0 = cy - h / 2, s = "", i;
    s += '<rect class="w o" x="' + x + '" y="' + y0 + '" width="' + w + '" height="' + h + '" rx="7"/>';
    for (i = 0; i < Math.floor((w - 14) / 7); i++) s += '<path class="ln thin" d="M' + (x + 9 + i * 7) + " " + (y0 + 4) + " v8 M" + (x + 9 + i * 7) + " " + (y0 + h - 4) + ' v-8"/>';
    s += '<rect class="w t" x="' + (x + 7) + '" y="' + f1(cy - h * 0.27) + '" width="' + (w - 14) + '" height="' + f1(h * 0.54) + '" rx="3"/>';
    s += '<path class="ln thin" d="M' + (x + 7) + " " + f1(cy - h * 0.27) + " h-5 M" + (x + 7) + " " + f1(cy + h * 0.27) + " h-5 M" + (x + w - 7) + " " + f1(cy - h * 0.27) + " h5 M" + (x + w - 7) + " " + f1(cy + h * 0.27) + ' h5"/>';
    s += '<path class="rp" style="--rs:' + rs + 's" d="M' + (x + 11) + " " + f1(cy - h * 0.15) + " H" + (x + w - 11) + " M" + (x + 11) + " " + cy + " H" + (x + w - 11) + " M" + (x + 11) + " " + f1(cy + h * 0.15) + " H" + (x + w - 11) + '"/>';
    if (tb !== false) s += '<rect class="w t" x="' + f1(x + w / 2 - 11) + '" y="' + (y0 - 9) + '" width="22" height="9" rx="2"/>';
    return s;
  }
  // csapágyház a tengely alatt, a turbinaasztalig (a házak mögé rajzolva: csak az alsó része látszik)
  function pedestal(x) { return '<path class="w t" d="M' + (x - 8) + " " + (AX + 50) + " V" + (AX + 12) + " Q" + x + " " + (AX + 2) + " " + (x + 8) + " " + (AX + 12) + " V" + (AX + 50) + ' Z"/>'; }
  function coupling(x) { return '<rect class="w m t" x="' + (x - 3) + '" y="' + (AX - 6) + '" width="6" height="12" rx="1"/>'; }
  // betonalap (turbinaasztal) két lábbal
  function table(x0, x1, y) {
    var s = '<rect class="w o t" x="' + x0 + '" y="' + y + '" width="' + (x1 - x0) + '" height="9" rx="2"/>', x;
    s += '<path class="ln thin" d="M' + (x0 + 10) + " " + (y + 9) + " V" + (y + 34) + " M" + (x1 - 10) + " " + (y + 9) + " V" + (y + 34) + '"/>';
    s += '<path class="ln thin" d="M' + (x0 - 6) + " " + (y + 34) + " H" + (x1 + 6) + '"/>';
    for (x = x0; x < x1; x += 12) s += '<path class="ln thin" d="M' + x + " " + (y + 34) + " l-6 6" + '" opacity=".5"/>';
    return s;
  }
  function brk(x, y, key) {
    return '<g class="' + key + '"><rect class="brk-c w" x="' + (x - 8) + '" y="' + (y - 8) + '" width="16" height="16" rx="2"/>' +
      '<path class="brk-o ln" d="M' + x + " " + (y - 8) + " V" + (y - 3) + " L" + (x + 11) + " " + (y + 7) + '"/><circle class="brk-o w t" cx="' + x + '" cy="' + (y + 8) + '" r="2.5"/></g>';
  }
  function flame(cx, cy, k) {
    return '<path class="flame" d="M' + cx + " " + cy + " c" + (-9 * k) + " " + (-10 * k) + " " + (-4 * k) + " " + (-20 * k) + " 0 " + (-30 * k) + " c" + (2 * k) + " " + (8 * k) + " " + (12 * k) + " " + (14 * k) + " " + (10 * k) + " " + (24 * k) + " c" + (-2 * k) + " " + (4 * k) + " " + (-6 * k) + " " + (6 * k) + " " + (-10 * k) + " " + (6 * k) + ' Z"/>';
  }
  // ---- gázturbinás szinkrongép: generátor, kompresszor, égőtér, turbina, kipufogó
  function gasUnit() {
    var x = 36, s = '<g data-p="gas" class="sync">';
    s += el("M" + (x + 33) + " " + YB + " V332") + '<path class="ln m" d="M' + (x + 33) + " 346 V" + (AX - 44) + '"/>' + brk(x + 33, 338, "brk");
    s += table(30, 292, AX + 50);
    s += gen(x, AX, 66, 88, "1.2");
    s += pedestal(x + 72) + pedestal(x + 128) + pedestal(x + 196);
    s += '<path class="ln m" d="M' + (x + 66) + " " + AX + " H" + (x + 76) + '"/>' + coupling(x + 69);
    s += casing(x + 78, 198, AX, 38, 25, 6, "1.2", 0.1);
    s += '<rect class="w" x="202" y="' + (AX - 21) + '" width="24" height="42" rx="9"/>' + flame(214, AX + 14, 0.5) + flame(214, AX + 16, 0.35);
    s += casing(230, 268, AX, 25, 38, 3, "1.2", 0.4);
    s += '<path class="w" d="M268 ' + (AX - 38) + " L290 " + (AX - 46) + " V" + (AX + 46) + " L268 " + (AX + 38) + ' Z"/>';
    s += '<path class="ln m" d="M' + (x + 76) + " " + AX + ' H268"/>';
    // közegek: levegő a kompresszorba, gáz az égőtérbe, forró gáz a kipufogóba
    s += '<path class="air slow" d="M138 ' + (AX - 72) + " V" + (AX - 40) + '"/><text x="146" y="' + (AX - 70) + '" class="mu xs">' + tr("levegő", "air") + "</text>";
    s += '<path class="air gas" d="M214 ' + (AX - 70) + " V" + (AX - 21) + '"/><text x="222" y="' + (AX - 62) + '" class="mu xs">' + tr("földgáz", "natural gas") + "</text>";
    s += '<path class="air hot" d="M284 ' + (AX - 46) + " V" + (AX - 84) + '"/>';
    s += '<text x="162" y="' + (AX + 100) + '" class="k" text-anchor="middle">' + tr("gázerőmű", "gas-fired plant") + '</text><text x="162" y="' + (AX + 116) + '" class="mu xs" text-anchor="middle">' + tr("gázturbina + szinkrongenerátor", "gas turbine + synchronous generator") + "</text>";
    return s + "</g>";
  }
  // ---- gőzturbinás nagy blokk (ez esik ki): nagy-, közép- és kisnyomású ház, generátor, gerjesztő, kondenzátor
  function steamUnit() {
    var gx = 506, s = '<g data-p="trip" class="sync">';
    s += el("M" + (gx + 33) + " " + YB + " V332", "gb-el") + '<path class="ln m" d="M' + (gx + 33) + " 346 V" + (AX - 44) + '"/>' + brk(gx + 33, 338, "brk");
    s += '<text x="' + (gx + 51) + '" y="326" class="trip-t" text-anchor="start">−ΔP</text>';
    s += table(312, 606, AX + 50);
    s += '<rect class="w" x="414" y="' + (AX + 66) + '" width="80" height="24" rx="3"/><path class="ln thin" d="M420 ' + (AX + 74) + " H488 M420 " + (AX + 82) + ' H488"/>';
    s += '<path class="ln thin" d="M432 ' + (AX + 59) + " V" + (AX + 66) + " M476 " + (AX + 59) + " V" + (AX + 66) + '"/>';
    s += '<text x="454" y="' + (AX + 104) + '" class="mu xs" text-anchor="middle">' + tr("kondenzátor", "condenser") + "</text>";
    s += pedestal(369) + pedestal(412) + pedestal(497) + pedestal(580);
    s += casing(326, 366, AX, 16, 21, 3, "1.5", 0.05);
    s += coupling(369) + casing(372, 410, AX, 24, 30, 3, "1.5", 0.3);
    // kisnyomású, kétáramú ház: középen belép a gőz, kétfelé áramlik
    s += '<path class="w" d="M414 ' + (AX - 46) + " L454 " + (AX - 32) + " L494 " + (AX - 46) + " V" + (AX + 46) + " L454 " + (AX + 32) + " L414 " + (AX + 46) + ' Z"/>';
    s += '<path class="ln thin" d="M426 ' + (AX - 41) + " v6 M440 " + (AX - 36) + " v6 M468 " + (AX - 36) + " v6 M482 " + (AX - 41) + " v6 M426 " + (AX + 41) + " v-6 M440 " + (AX + 36) + " v-6 M468 " + (AX + 36) + " v-6 M482 " + (AX + 41) + ' v-6"/>';
    s += rows([432, 446, 462, 476], AX, function (x) { return x < 454 ? 40 - (454 - x) * -0.18 : 32 + (x - 454) * 0.3; }, 7, "1.5", 0.55);
    s += coupling(497);
    s += '<path class="ln m" d="M326 ' + AX + " H" + (gx + 4) + '"/>';
    s += gen(gx, AX, 70, 92, "1.5") + '<rect class="w" x="582" y="' + (AX - 20) + '" width="22" height="40" rx="4"/><path class="ln thin" d="M587 ' + (AX - 12) + " H599 M587 " + AX + " H599 M587 " + (AX + 12) + ' H599"/>';
    s += '<path class="ln m" d="M' + (gx + 70) + " " + AX + ' H582"/>';
    // gőz a kazánból (főgőz) a nagynyomású házba, átvezető csövek a ház fölött, kipufogó a kondenzátorba
    s += '<path class="air stm" d="M346 ' + (AX - 96) + " V" + (AX - 16) + '"/><text x="354" y="' + (AX - 92) + '" class="mu xs">' + tr("főgőz (kazánból)", "live steam (from boiler)") + "</text>";
    s += '<path class="air stm" d="M391 ' + (AX - 30) + " V" + (AX - 58) + " H454 V" + (AX - 36) + '"/>';
    s += '<path class="air vap" d="M432 ' + (AX + 46) + " V" + (AX + 66) + " M476 " + (AX + 46) + " V" + (AX + 66) + '"/>';
    s += '<text x="462" y="' + (AX + 132) + '" class="k" text-anchor="middle">' + tr("kiesett blokk", "tripped unit") + '</text><text x="462" y="' + (AX + 148) + '" class="mu xs" text-anchor="middle">' + tr("gőzturbina + nagy szinkrongenerátor", "steam turbine + large synchronous generator") + "</text>";
    return s + "</g>";
  }
  // ---- vízerőmű: függőleges tengelyű generátor, Kaplan-járókerék, spirálház, szívócső
  function hydroUnit() {
    var cx = 676, s = '<g data-p="hyd" class="sync">', i, ph;
    s += el("M" + (cx - 32) + " " + YB + " V332") + '<path class="ln m" d="M' + (cx - 32) + " 346 V370 H" + (cx - 24) + '"/>' + brk(cx - 32, 338, "brk");
    // generátor: állórész és a forgórész pólusai
    s += '<rect class="w o" x="' + (cx - 28) + '" y="342" width="56" height="64" rx="5"/><rect class="w t" x="' + (cx - 21) + '" y="352" width="42" height="44" rx="2"/>';
    for (i = 0; i < 5; i++) { ph = -(((i * 0.2) + 0.1) % 1); s += '<g class="bsx" style="--rs:1.4s;--ph:' + ph.toFixed(2) + ";transform-origin:" + cx + 'px 374px"><path class="ln bl" d="M' + (cx + 17) + " 355 V393" + '"/></g>'; }
    s += '<path class="ln thin" d="M' + (cx - 28) + " 354 h-5 M" + (cx + 28) + " 354 h5 M" + (cx - 28) + " 394 h-5 M" + (cx + 28) + ' 394 h5"/>';
    s += '<rect class="w t" x="' + (cx - 14) + '" y="408" width="28" height="12" rx="2"/>';
    s += '<path class="ln m" d="M' + cx + " 420 V" + (AX + 60) + '"/>';
    // spirálház és kopasz zsilip (vezetőlapátok), járókerék
    s += '<path class="w" d="M' + (cx - 54) + " " + (AX + 34) + " Q" + (cx - 54) + " " + (AX + 12) + " " + (cx - 30) + " " + (AX + 12) + " H" + (cx + 30) + " Q" + (cx + 56) + " " + (AX + 12) + " " + (cx + 56) + " " + (AX + 36) + " V" + (AX + 68) + " Q" + (cx + 56) + " " + (AX + 92) + " " + (cx + 30) + " " + (AX + 92) + " H" + (cx - 30) + " Q" + (cx - 54) + " " + (AX + 92) + " " + (cx - 54) + " " + (AX + 68) + ' Z"/>';
    s += '<path class="ln thin" d="M' + (cx - 30) + " " + (AX + 38) + " l12 8 M" + (cx - 30) + " " + (AX + 78) + " l12 -8 M" + (cx + 30) + " " + (AX + 38) + " l-12 8 M" + (cx + 30) + " " + (AX + 78) + ' l-12 -8"/>';
    s += '<path class="w m" d="M' + (cx - 11) + " " + (AX + 50) + " Q" + cx + " " + (AX + 38) + " " + (cx + 11) + " " + (AX + 50) + " V" + (AX + 66) + " Q" + cx + " " + (AX + 80) + " " + (cx - 11) + " " + (AX + 66) + ' Z"/>';
    for (i = 0; i < 3; i++) { ph = -(i / 3); s += '<g class="bsx" style="--rs:1.4s;--ph:' + ph.toFixed(2) + ";transform-origin:" + cx + "px " + (AX + 58) + 'px"><path class="ln bl" d="M' + cx + " " + (AX + 58) + " H" + (cx + 24) + '"/></g>'; }
    // szívócső és alvíz
    s += '<path class="w" d="M' + (cx - 12) + " " + (AX + 92) + " L" + (cx - 20) + " " + (AX + 128) + " Q" + (cx - 20) + " " + (AX + 148) + " " + (cx + 4) + " " + (AX + 150) + " H" + (cx + 62) + " V" + (AX + 126) + " H" + (cx + 22) + " Q" + (cx + 14) + " " + (AX + 124) + " " + (cx + 12) + " " + (AX + 112) + " L" + (cx + 12) + " " + (AX + 92) + ' Z"/>';
    s += '<path class="air wat" d="M' + (cx + 70) + " " + (AX + 52) + " H" + (cx + 56) + '"/><path class="air wat" d="M' + cx + " " + (AX + 98) + " V" + (AX + 126) + " Q" + cx + " " + (AX + 138) + " " + (cx + 14) + " " + (AX + 138) + " H" + (cx + 62) + '"/>';
    s += '<text x="' + (cx + 62) + '" y="' + (AX + 44) + '" class="mu xs">' + tr("víz", "water") + "</text>";
    s += '<text x="' + cx + '" y="' + (AX + 172) + '" class="k" text-anchor="middle">' + tr("vízerőmű", "hydro plant") + '</text><text x="' + cx + '" y="' + (AX + 188) + '" class="mu xs" text-anchor="middle">' + tr("Kaplan-turbina + generátor", "Kaplan turbine + generator") + "</text>";
    return s + "</g>";
  }
  // ---- szinkronkompenzátor: termelés nélküli szinkrongép, nehéz lendkerékkel, gerjesztőgéppel
  function syncon() {
    var x = 806, s = '<g data-p="syn" class="sync">';
    s += el("M" + (x + 56) + " " + YB + " V332") + '<path class="ln m" d="M' + (x + 56) + " 346 V" + (AX - 47) + '"/>' + brk(x + 56, 338, "brk-s");
    s += table(790, 960, AX + 50);
    s += pedestal(x + 4) + pedestal(x + 122);
    s += '<rect class="w" x="796" y="' + (AX - 34) + '" width="10" height="68" rx="3"/><path class="ln thin" d="M801 ' + (AX - 28) + " V" + (AX + 28) + '"/>';
    s += '<path class="ln m" d="M806 ' + AX + ' H' + (x + 126) + '"/>';
    s += gen(x + 2, AX, 112, 90, "1.2");
    s += '<rect class="w" x="' + (x + 128) + '" y="' + (AX - 20) + '" width="26" height="40" rx="4"/><path class="ln thin" d="M' + (x + 133) + " " + (AX - 12) + " h16 M" + (x + 133) + " " + AX + " h16 M" + (x + 133) + " " + (AX + 12) + ' h16"/>';
    s += '<path class="ln m" d="M' + (x + 116) + " " + AX + " H" + (x + 128) + '"/>';
    s += '<text x="' + (x + 77) + '" y="' + (AX + 100) + '" class="k" text-anchor="middle">' + tr("szinkronkompenzátor", "synchronous condenser") + '</text><text x="' + (x + 77) + '" y="' + (AX + 116) + '" class="mu xs" text-anchor="middle">' + tr("termelés nélkül forgó gép", "spinning without generation") + "</text>";
    s += '<text x="801" y="' + (AX - 42) + '" class="mu xs" text-anchor="middle">' + tr("lendkerék (opcionális)", "flywheel (optional)") + "</text>";
    return s + "</g>";
  }
  // Frekvenciamérő: ±1 Hz-es félkör-skála, a mutató a kiesés után (felgyorsított időben) balra mozdul
  var GCX = 142, GCY = 196, GR = 88;
  function pt(a, r) { var t = a * Math.PI / 180; return [GCX + r * Math.sin(t), GCY - r * Math.cos(t)]; }
  function arc(a0, a1, r) { var p0 = pt(a0, r), p1 = pt(a1, r); return "M" + p0[0].toFixed(1) + " " + p0[1].toFixed(1) + " A" + r + " " + r + " 0 0 1 " + p1[0].toFixed(1) + " " + p1[1].toFixed(1); }
  function gauge() {
    var s = '<g data-p="freq">', a, p, q;
    s += '<path class="ln thin" d="' + arc(-62, 62, GR) + '"/><path class="g-ok" d="' + arc(-6, 6, GR) + '"/><path class="g-bad" d="' + arc(-62, -50, GR) + '"/>';
    [[-60, "49,0"], [-30, "49,5"], [0, "50,0"], [30, "50,5"], [60, "51,0"]].forEach(function (t) {
      p = pt(t[0], GR - 2); q = pt(t[0], GR - 14);
      s += '<path class="ln thin" d="M' + p[0].toFixed(1) + " " + p[1].toFixed(1) + " L" + q[0].toFixed(1) + " " + q[1].toFixed(1) + '"/>';
      a = pt(t[0], GR + 15); s += '<text x="' + a[0].toFixed(1) + '" y="' + (a[1] + 3).toFixed(1) + '" class="mu xs" text-anchor="middle">' + (tr(t[1], t[1].replace(",", "."))) + "</text>";
    });
    s += '<g class="needle" style="transform-origin:' + GCX + "px " + GCY + 'px"><path class="ln nd" d="M' + GCX + " " + GCY + " L" + GCX + " " + (GCY - GR + 10) + '"/></g><circle class="w" cx="' + GCX + '" cy="' + GCY + '" r="7"/>';
    s += '<text x="' + GCX + '" y="' + (GCY + 30) + '" class="k" text-anchor="middle">' + tr("frekvencia · névleges 50 Hz", "frequency · nominal 50 Hz") + '</text>';
    s += '<text x="' + GCX + '" y="' + (GCY + 48) + '" class="rc" text-anchor="middle" data-k="rc"></text><text x="' + GCX + '" y="' + (GCY + 62) + '" class="rc rc2 mu xs" text-anchor="middle">' + tr("a mutató a 10. másodpercet mutatja", "the needle shows second 10") + "</text>";
    s += "</g>";
    return s;
  }
  // ---- fogyasztás: lakóház, üzem kéményrel és sheddtetős csarnokkal, családi házak; transzformátor a gyűjtősínre
  function win(x, y, w, h) { return '<rect class="w t" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1"/>'; }
  function loadBlock() {
    var s = '<g data-p="load">', r, c, y0 = 262;
    s += '<path class="ln thin" d="M722 ' + y0 + " H962" + '"/>';
    s += '<rect class="w o" x="732" y="128" width="52" height="134" rx="2"/>';
    for (r = 0; r < 8; r++) for (c = 0; c < 3; c++) s += win(738 + c * 15, 136 + r * 15, 9, 9);
    s += '<path class="w o" d="M796 262 V176 L812 164 V176 L828 164 V176 L844 164 V176 L860 164 V262 Z"/><rect class="w o" x="866" y="104" width="12" height="158" rx="1"/><path class="ln thin" d="M866 118 h12 M866 138 h12"/>';
    s += '<path class="air vap" d="M872 100 q-6 -10 2 -18 q8 -8 0 -18"/>';
    s += win(806, 196, 10, 14) + win(826, 196, 10, 14) + win(846, 196, 10, 14) + '<rect class="w t" x="818" y="232" width="24" height="30"/>';
    s += '<path class="w o" d="M892 262 V222 L918 198 L944 222 V262 Z"/>' + win(906, 226, 10, 12) + win(922, 226, 10, 12) + '<rect class="w t" x="910" y="244" width="16" height="18"/>';
    s += '<text x="846" y="40" class="k" text-anchor="middle">' + tr("fogyasztás", "consumption") + '</text><text x="846" y="56" class="mu xs" text-anchor="middle">' + tr("ipar, szolgáltatás, háztartások", "industry, services, households") + "</text>";
    s += '<circle class="w" cx="840" cy="274" r="9"/><circle class="w" cx="840" cy="289" r="9"/>';
    s += el("M840 262 V265") + el("M840 298 V" + YB);
    s += "</g>";
    return s;
  }
  // ---- nap és szél: hálózatkövető inverter (GFL), a forgás NEM követi a hálózat frekvenciáját (állandó sebességű)
  function blade3() {
    var b = '<path class="w bw" d="M-3 -7 C-6 -20 -4 -40 -1 -56 C0 -58 1 -58 1 -56 C4 -40 6 -20 3 -7 Z"/>';
    return b + '<g transform="rotate(120)">' + b + '</g><g transform="rotate(240)">' + b + "</g>";
  }
  function pvWind() {
    var s = '<g data-p="pv">', hx = 318, hy = 126;
    s += '<path class="ln thin" d="M286 262 H514"/>';
    // szélturbina: torony, gondola, forgó három lapát
    s += '<path class="w o" d="M' + (hx - 5) + " " + (hy + 8) + " H" + (hx + 5) + " L" + (hx + 8) + " 262 H" + (hx - 8) + ' Z"/><rect class="w" x="' + (hx - 9) + '" y="' + (hy - 5) + '" width="26" height="12" rx="4"/>';
    s += '<g class="spin gflrot" style="transform-origin:' + hx + "px " + hy + 'px;--rs:2.6s"><g transform="translate(' + hx + " " + hy + ')">' + blade3() + '</g></g><circle class="w m t" cx="' + hx + '" cy="' + hy + '" r="4"/>';
    // napelemtáblák
    [[360, 0], [404, 0]].forEach(function (p) {
      var x = p[0];
      s += '<path class="w" d="M' + x + " 236 l36 -9 v26 l-36 9 Z\"/><path class=\"ln thin\" d=\"M" + (x + 12) + " 233 v26 M" + (x + 24) + " 230 v26 M" + x + " 249 l36 -9\"/><path class=\"ln thin\" d=\"M" + (x + 18) + " 250 V262\"/>";
    });
    // inverter (egyenirányító + inverter), a turbina generátora is ide csatlakozik
    s += '<rect class="w" x="458" y="196" width="48" height="62" rx="5"/><path class="ln" d="M466 218 h12 m-12 7 h12 M486 206 v26 M490 224 q4 -8 8 0 t8 0"/><text x="482" y="248" class="mu xs" text-anchor="middle">' + tr("inverter", "inverter") + "</text>";
    s += '<path class="ln thin dcw" d="M' + hx + " 262 V270 H466 V258" + '"/><path class="ln thin dcw" d="M446 244 H458"/>';
    s += el("M482 258 V272") + brk(482, 281, "brk-s") + el("M482 290 V" + YB);
    s += '<path class="ref" d="M510 ' + YB + " V222 H506" + '"/><text x="512" y="284" class="mu xs">' + tr("hálózati referencia (PLL)", "grid reference (PLL)") + "</text>";
    s += '<text x="400" y="40" class="k" text-anchor="middle">' + tr("nap és szél", "solar and wind") + '</text><text x="400" y="56" class="mu xs" text-anchor="middle">' + tr("hálózatkövető (GFL)", "grid-following (GFL)") + "</text>";
    s += "</g>";
    return s;
  }
  // ---- akkumulátor + hálózatformáló inverter (GFM): saját feszültség-referencia
  function gfm() {
    var s = '<g data-p="gfm">', i;
    s += '<path class="ln thin" d="M548 262 H714"/>';
    s += '<rect class="w" x="558" y="196" width="50" height="62" rx="5"/><path class="ln" d="M566 218 h12 m-12 7 h12 M586 206 v26 M590 224 q4 -8 8 0"/><text x="583" y="248" class="mu xs" text-anchor="middle">' + tr("inverter", "inverter") + "</text>";
    s += '<rect class="w t" x="562" y="152" width="42" height="20" rx="4"/><path class="ln thin" d="M568 162 q4 -8 7 0 t7 0 t7 0"/><text x="612" y="166" class="mu xs">' + tr("saját referencia", "own reference") + "</text>";
    s += '<path class="ln thin" d="M583 172 V196"/>';
    s += '<rect class="w o" x="624" y="206" width="86" height="52" rx="4"/>';
    for (i = 0; i < 6; i++) s += '<rect class="w t" x="' + (630 + i * 13) + '" y="212" width="9" height="40" rx="1"/>';
    s += '<rect class="w t" x="706" y="224" width="6" height="16" rx="1"/><path class="ln" d="M608 232 H624"/>';
    s += '<path class="ln thin" d="M629 236 h0"/>';
    s += el("M583 258 V272") + brk(583, 281, "brk-s") + el("M583 290 V" + YB);
    s += '<path class="sup" d="M594 262 V' + (YB - 6) + '"/>';
    s += '<text x="632" y="40" class="k" text-anchor="middle">' + tr("akkumulátor", "battery") + '</text><text x="632" y="56" class="mu xs" text-anchor="middle">' + tr("hálózatformáló (GFM)", "grid-forming (GFM)") + "</text>";
    s += "</g>";
    return s;
  }
  function inertiaSvg() {
    var s = "";
    s += '<rect class="ground" x="-400" y="616" width="1800" height="400"/><path class="ln thin" d="M-400 616 H1400"/>';
    // gyűjtősín
    s += '<g data-p="bus"><path class="ln bus-ln" d="M30 ' + YB + ' H970"/>' +
      '<text x="36" y="' + (YB - 9) + '" class="k">' + tr("szinkron hálózat · 50 Hz", "synchronous grid · 50 Hz") + "</text></g>";
    s += gauge() + loadBlock() + pvWind() + gfm();
    // kinetikus energia (a forgórészekből) a gyűjtősín felé: csak a megfelelő lépésekben látszik
    s += '<g class="kin-g">';
    [78, 548, 656, 862].forEach(function (x) { s += '<path class="kin" d="M' + x + " " + (AX - 54) + " V" + (YB + 12) + '"/>'; });
    s += "</g>";
    s += gasUnit() + steamUnit() + hydroUnit() + syncon();
    return s;
  }
  var CAM = {
    all: [10, 6, 980, 608], allR: [-20, -10, 1130, 700], freq: [20, 92, 270, 167], gens: [20, 130, 800, 496], trip: [236, 292, 450, 279],
    inv: [262, 50, 400, 248], gfm: [400, 140, 600, 372]
  };

  // ---------------------------------------------------------------- szövegek és számok
  function eTxt(st) { return nf(eOf(st), 0) + " GWs"; }
  function srcLine(st) {
    var c = ctxOf(st);
    if (example(st)) return tr("Szemléltető példaérték (E = " + EX + " GWs): a Forgó tömeg adata nem érhető el.", "Illustrative example value (E = " + EX + " GWs): rotational-energy data is not available.");
    return tr("A forgó tömeg a Forgó tömeg oldal becslése" + (c.area ? " (" + c.area + ")" : "") + (c.stamp ? ", " + c.stamp : "") + ": ENTSO-E 16.1.B&C × típusátlagos H és LF." + (c.demo ? " DEMÓ adat." : "") + " Elvi séma, nem egy konkrét erőmű rajza.",
      "The rotational energy is the estimate of the Rotational energy page" + (c.area ? " (" + c.area + ")" : "") + (c.stamp ? ", " + c.stamp : "") + ": ENTSO-E 16.1.B&C × plant-type average H and LF." + (c.demo ? " DEMO data." : "") + " Schematic principle, not a drawing of a specific plant.");
  }
  function estNote(st) { return example(st) ? tr("Példaérték.", "Example value.") : tr("Becsült érték, nem mérés.", "Estimate, not a measurement."); }
  function steps(st) {
    var E = eOf(st), dp = st.v, p = T.inertiaPhysics(E, dp), sup = T.inertiaSupport(E, dp, dp * SUP.frac, SUP.delay, SUP.ramp, 2), c = ctxOf(st);
    var rc = nf(p.rocof, 3), f2 = nf(p.at(2), 3), t198 = nf(p.tFcr, 1), t192 = nf(p.tMax, 1);
    var tot = 0, top = [];
    CLS.forEach(function (k) { var v = c.cls && c.cls[k]; if (v > 0) { tot += v; top.push([k, v]); } });
    top.sort(function (a, b) { return b[1] - a[1]; });
    var share = top.slice(0, 3).map(function (r) { return tr(LAB[r[0]][0], LAB[r[0]][1]) + " " + nf(100 * r[1] / tot, 0) + " %"; }).join(", ");
    var Emin = c.Emin > 0 ? c.Emin : null, pMin = Emin ? T.inertiaPhysics(Emin, dp) : null;
    return [
      { id: "balance", cam: "all", on: ["gas", "trip", "hyd", "pv", "gfm", "syn", "bus", "load", "freq"],
        title: tr("A frekvencia a termelés és a fogyasztás egyensúlyát mutatja", "Frequency shows the balance between generation and consumption"), kick: tr("Egyensúly", "Balance"),
        text: tr("<p>A villamosenergia-rendszerben minden pillanatban annyit kell termelni, amennyit a fogyasztók felvesznek (a veszteségekkel együtt). Ennek <b>közös mérőszáma a frekvencia</b>: ha a termelés meghaladja a fogyasztást, a szinkrongépek gyorsulnak, a frekvencia nő; ha kevesebb, lassulnak, és csökken.</p><p>A kontinentális szinkronzónában a névleges érték <b>50 Hz</b>: minden szinkrongép ugyanabban a ritmusban forog.</p>",
          "<p>In an electricity system, generation must equal consumption (losses included) at every instant. Their <b>common indicator is frequency</b>: if generation exceeds consumption the synchronous machines speed up and frequency rises; if it falls short they slow down and frequency drops.</p><p>In the continental synchronous area the nominal value is <b>50 Hz</b>: every synchronous machine turns in the same rhythm.</p>"),
        calc: tr("Az ábra a rendszer becsült forgó tömegével számol: <b>E = " + eTxt(st) + "</b>.<small>" + estNote(st) + " E = Σ H · P / LF (ENTSO-E „Inertia and RoCoF”). Elvi séma, nem egy konkrét erőmű rajza.</small>",
          "The drawing uses the estimated rotating mass of the system: <b>E = " + eTxt(st) + "</b>.<small>" + estNote(st) + " E = Σ H · P / LF (ENTSO-E “Inertia and RoCoF”). Schematic principle, not a drawing of a specific plant.</small>") },
      { id: "mass", cam: "gens", on: ["gas", "trip", "hyd"],
        title: tr("A forgórészek mozgási energiát tárolnak", "Rotors store kinetic energy"), kick: tr("Forgó tömeg", "Rotating mass"),
        text: tr("<p>A szinkrongép forgórésze (turbina és generátor) nagy tömegű és gyorsan forog, ezért <b>mozgási energiát</b> tárol. A hálózathoz csatolva a forgórész a hálózat frekvenciáján forog: nem tud a többitől függetlenül gyorsulni vagy lassulni.</p><p>A gép <b>H tehetetlenségi állandója</b> azt adja meg, hány másodpercig fedezné a névleges látszólagos teljesítményét a forgórész mozgási energiájából. A rendszer forgó tömege a bekapcsolt szinkrongépek tárolt energiájának összege.</p>",
          "<p>The rotor of a synchronous machine (turbine and generator) is heavy and spins fast, so it stores <b>kinetic energy</b>. Coupled to the grid, it turns at the grid frequency: it cannot speed up or slow down independently of the others.</p><p>A machine's <b>inertia constant H</b> tells for how many seconds it could supply its rated apparent power from the kinetic energy of its rotor. The rotating mass of the system is the sum of the stored energy of the synchronous machines that are connected.</p>"),
        calc: tr("A rendszerben most <b>" + eTxt(st) + "</b> (≈ <b>" + nf(p.mwh, 0) + " MWh</b>) mozgási energia van.<small>1 GWs = 1000 MWs. " + estNote(st) + "</small>",
          "The system now holds <b>" + eTxt(st) + "</b> (≈ <b>" + nf(p.mwh, 0) + " MWh</b>) of kinetic energy.<small>1 GWs = 1000 MWs. " + estNote(st) + "</small>") },
      { id: "trip", cam: "trip", on: ["trip", "bus"], el: true,
        title: tr("Hirtelen kiesik egy nagy blokk", "A large unit suddenly trips"), kick: tr("Kiesés", "Loss of generation"),
        text: tr("<p>Zárlat vagy hiba miatt a védelem lekapcsolja a blokkot a hálózatról. A <b>termelés ugrásszerűen csökken ΔP-vel</b>, a fogyasztás ugyanannyi marad: hiány keletkezik.</p><p>A hiányt a rendszer ugyanabban a pillanatban fedezi, mert másképp nem lehet: a többi gép forgórészeiből. Ez fizikai törvényszerűség, nem vezérlés kérdése.</p>",
          "<p>Because of a fault, protection disconnects the unit from the grid. <b>Generation drops abruptly by ΔP</b> while consumption stays the same, so a deficit appears.</p><p>The system covers the deficit in the same instant, because it cannot do otherwise: from the rotors of the other machines. This is physics, not a control action.</p>"),
        calc: tr("A példa-kiesés: <b>ΔP = " + nf(dp, 0) + " MW</b>.<small>A kontinentális Európa referencia-kiesése " + REF_MW + " MW (SO GL). A csúszkával állítható.</small>",
          "The example loss: <b>ΔP = " + nf(dp, 0) + " MW</b>.<small>The reference incident of continental Europe is " + REF_MW + " MW (SO GL). Adjustable with the slider.</small>") },
      { id: "first", cam: "allR", on: ["gas", "hyd", "trip", "bus", "freq", "load"], inset: "curve",
        title: tr("Az első másodpercekben a forgórészek lassulva pótolnak", "In the first seconds the rotors compensate by slowing down"), kick: tr("Az első másodpercek", "The first seconds"),
        text: tr("<p>A többi gép a forgórészében tárolt mozgási energiából adja le a hiányzó teljesítményt, ezért <b>lassul</b>, és vele együtt csökken a frekvencia. Minél nagyobb a forgó tömeg, annál lassabban esik ugyanakkora kiesésnél.</p><p>A kezdeti szakaszban a csökkenés közel egyenletes: <b>df/dt = −ΔP · f₀ / (2 · E)</b>. Ezt a változási sebességet nevezik <b>RoCoF</b>-nak (rate of change of frequency).</p>",
          "<p>The other machines supply the missing power from the kinetic energy stored in their rotors, so they <b>slow down</b> and frequency falls with them. The larger the rotating mass, the slower frequency falls for the same loss.</p><p>In the initial period the fall is almost steady: <b>df/dt = −ΔP · f₀ / (2 · E)</b>. This rate of change is called <b>RoCoF</b> (rate of change of frequency).</p>"),
        calc: tr("<b>RoCoF = −" + rc + " Hz/s</b>; 2 s után kb. <b>" + f2 + " Hz</b>, a 49,8 Hz-et kb. <b>" + t198 + " s</b> alatt érné el.<small>f = f₀ − RoCoF · t; csillapítatlan kezdeti szakasz a szabályozás és a terhelés frekvenciafüggése nélkül, nem előrejelzés. A forgórész lassulása szemléltetésül eltúlzott: a valós fordulatszám-esés 0,8 Hz-nél csak 1,6 %.</small>",
          "<b>RoCoF = −" + rc + " Hz/s</b>; after 2 s about <b>" + f2 + " Hz</b>, and 49.8 Hz would be reached in about <b>" + t198 + " s</b>.<small>f = f₀ − RoCoF · t; undamped initial period without control action and load frequency dependence, not a forecast. The rotor slowdown is exaggerated for illustration: the real speed drop at 0.8 Hz is only 1.6 %.</small>") },
      { id: "inv", cam: "inv", on: ["pv", "bus"],
        title: tr("A nap- és szélerőmű inverteren át csatlakozik", "Solar and wind connect through an inverter"), kick: tr("Inverteres termelők", "Inverter-based generation"),
        text: tr("<p>A napelem egyenáramot ad, a modern szélturbinák többsége frekvenciaváltón át csatlakozik. Az inverter a hálózat feszültségét <b>követi</b> (hálózatkövető, GFL): a hálózat frekvenciájához szinkronizálja magát, és a kiadott teljesítményt szabályozza.</p><p>A szélturbina forgórésze az inverter mögött elszigetelt, a napelemnek pedig nincs forgórésze, ezért az ilyen termelő <b>nem ad fizikai tehetetlenséget</b>. Gyors teljesítménypótlást az inverter vezérlése adhat, de ezt külön elő kell írni és energiatartalék kell hozzá.</p>",
          "<p>A solar panel produces direct current, and most modern wind turbines connect through a frequency converter. The inverter <b>follows</b> the grid voltage (grid-following, GFL): it synchronises to the grid frequency and controls the delivered power.</p><p>The rotor of a wind turbine is decoupled behind the inverter, and a solar panel has no rotor, so such generation <b>provides no physical inertia</b>. Fast power response can be provided by the inverter control, but it must be specified separately and needs an energy reserve.</p>"),
        calc: tr("A becslés nem rendel hozzájuk szinkron tehetetlenséget: <b>0 GWs</b>. Ugyanakkora termelés inverteren át kisebb forgó tömeget jelent.<small>A tényleges támogatás a vezérléstől és az energiatartaléktól függ, ezt a termelési adatokból képzett becslés nem mutatja.</small>",
          "The estimate assigns no synchronous inertia to them: <b>0 GWs</b>. The same generation through inverters means a smaller rotating mass.<small>Actual support depends on control and energy reserve; the estimate derived from generation data does not show it.</small>") },
      { id: "gfm", cam: "gfm", on: ["gfm", "syn", "bus"], inset: "curveS",
        title: tr("Hálózatformáló inverter és szinkronkompenzátor", "Grid-forming inverter and synchronous condenser"), kick: tr("Frekvenciatámogatás", "Frequency support"),
        text: tr("<p>A <b>hálózatformáló (GFM) inverter</b> saját feszültség-referenciát állít elő, és az energiaforrásból (például akkumulátorból) a frekvencia változására gyorsan teljesítményt adhat. Ez <b>szabályozott</b> válasz: a gyorsasága hasonló lehet a fizikai tehetetlenségéhez, de az energia, a tartalék és az áramkorlát határolja.</p><p>A <b>szinkronkompenzátor</b> termelés nélkül forgó gép: valódi forgó tömeget és feszültségtámogatást ad, de villamos energiát nem termel.</p>",
          "<p>A <b>grid-forming (GFM) inverter</b> produces its own voltage reference and can quickly deliver power from its energy source (for example a battery) when frequency changes. This is a <b>controlled</b> response: it can be as fast as physical inertia, but energy, reserve and the current limit bound it.</p><p>A <b>synchronous condenser</b> is a rotating machine without generation: it provides real rotating mass and voltage support, but produces no electrical energy.</p>"),
        calc: sup ? tr("Feltételezett " + nf(100 * SUP.frac, 0) + " %-os pótlás " + nf(SUP.delay, 1) + " s késleltetéssel: 2 s-nál <b>" + nf(sup.frequency, 3) + " Hz</b> a pótlás nélküli <b>" + nf(sup.baseline, 3) + " Hz</b> helyett.<small>Szemléltető modell, nem mért vagy lekötött tartalék, nem konkrét GFL/GFM válasz.</small>",
          "With an assumed " + nf(100 * SUP.frac, 0) + " % support after a " + nf(SUP.delay, 1) + " s delay: <b>" + nf(sup.frequency, 3) + " Hz</b> at 2 s instead of <b>" + nf(sup.baseline, 3) + " Hz</b> without support.<small>Illustrative model, not a measured or contracted reserve, not a specific GFL/GFM response.</small>") : "" },
      { id: "control", cam: "all", on: ["gas", "trip", "hyd", "pv", "gfm", "syn", "bus", "load", "freq"],
        title: tr("Utána a szabályozás veszi át", "After that, control takes over"), kick: tr("Szabályozás", "Control"),
        text: tr("<p>A tehetetlenség csak időt nyer. A frekvenciatartó tartalék (<b>FCR</b>) a frekvenciaeltéréssel arányosan aktiválódik: a kontinentális Európában <b>±200 mHz</b> eltérésnél teljes a válasz, legfeljebb <b>" + FCR_SEC + " s</b> alatt. Később az automatikus és a kézi tartalék állítja vissza a frekvenciát és a névleges értéket.</p><p>Ha a kezdeti RoCoF nagy, a frekvencia az FCR teljes aktiválása előtt mélyebbre eshet. Ezért számít a forgó tömeg.</p>",
          "<p>Inertia only buys time. The frequency containment reserve (<b>FCR</b>) activates in proportion to the frequency deviation: in continental Europe the response is full at a deviation of <b>±200 mHz</b>, within at most <b>" + FCR_SEC + " s</b>. Later automatic and manual reserves restore the frequency to its nominal value.</p><p>If the initial RoCoF is high, frequency can fall deeper before the FCR is fully activated. That is why rotating mass matters.</p>"),
        calc: tr("Önmagában a tehetetlenség 49,8 Hz-ig kb. <b>" + t198 + " s</b>, a megengedett legnagyobb pillanatnyi eltérésig (800 mHz, 49,2 Hz) kb. <b>" + t192 + " s</b> alatt jutna.<small>Idealizált idő FCR és terhelésváltozás nélkül; a valós görbe az FCR miatt laposabb.</small>",
          "Inertia alone would reach 49.8 Hz in about <b>" + t198 + " s</b> and the maximum instantaneous deviation (800 mHz, 49.2 Hz) in about <b>" + t192 + " s</b>.<small>Idealised time without FCR and load response; the real curve is flatter because of the FCR.</small>") },
      { id: "data", cam: "allR", on: ["gas", "trip", "hyd", "syn", "bus", "freq"], inset: "cls",
        title: tr("Mennyi forgó tömeg van most?", "How much rotating mass is there now?"), kick: tr("Mit mutat az adat", "What the data shows"),
        text: tr("<p>A becslés a tényleges termelésből (ENTSO-E, típusonként) és a típusonkénti átlagos H és LF értékekből készül. A jobb oldali ábra osztályonként mutatja a forgó tömeget.</p><p>Kevesebb bekapcsolt szinkrongépnél ugyanakkora kiesésnél gyorsabban esik a frekvencia. Váltsd át a nézetet az ablak legkisebb értékére, és nézd meg a RoCoF-ot.</p>",
          "<p>The estimate is built from actual generation (ENTSO-E, by type) and plant-type average H and LF values. The chart on the right shows the rotating mass by class.</p><p>With fewer synchronous machines connected, frequency falls faster for the same loss. Switch the view to the minimum of the window and compare the RoCoF.</p>"),
        calc: tr("<b>E = " + eTxt(st) + "</b>" + (share ? " (" + share + ")" : "") + "; ΔP = " + nf(dp, 0) + " MW esetén <b>RoCoF = −" + rc + " Hz/s</b>." + (pMin ? " Az ablak legkisebb értékénél (" + nf(Emin, 0) + " GWs): <b>−" + nf(pMin.rocof, 3) + " Hz/s</b>." : "") + "<small>" + estNote(st) + " Az érzékenységi sáv és a módszer az oldal alján.</small>",
          "<b>E = " + eTxt(st) + "</b>" + (share ? " (" + share + ")" : "") + "; for ΔP = " + nf(dp, 0) + " MW, <b>RoCoF = −" + rc + " Hz/s</b>." + (pMin ? " At the minimum of the window (" + nf(Emin, 0) + " GWs): <b>−" + nf(pMin.rocof, 3) + " Hz/s</b>." : "") + "<small>" + estNote(st) + " The sensitivity range and the method are at the bottom of the page.</small>") }
    ];
  }

  // ---------------------------------------------------------------- beszúrt ábrák
  function curveInset(st) {
    var E = eOf(st), p = T.inertiaPhysics(E, st.v), x0 = 36, y0 = 8, w = 200, h = 92, tmax = 10, fmin = 49.2, s = "", k, d = "";
    var X = function (t) { return x0 + w * t / tmax; }, Y = function (f) { return y0 + h * (50 - clamp(f, fmin, 50)) / (50 - fmin); };
    s += '<path d="M' + x0 + " " + y0 + " V" + (y0 + h) + " H" + (x0 + w) + '" fill="none" stroke="#2a3d45"/>';
    [[49.8, "#8ab4ff", "49,8"], [49.2, "#ff9f6b", "49,2"]].forEach(function (q) {
      s += '<path d="M' + x0 + " " + Y(q[0]).toFixed(1) + " H" + (x0 + w) + '" stroke="' + q[1] + '" stroke-dasharray="3 3" opacity=".7"/><text x="' + (x0 - 4) + '" y="' + (Y(q[0]) + 3).toFixed(1) + '" text-anchor="end" fill="' + q[1] + '" font-size="9" font-family="inherit">' + tr(q[2], q[2].replace(",", ".")) + "</text>";
    });
    s += '<text x="' + (x0 - 4) + '" y="' + (y0 + 4) + '" text-anchor="end" fill="#a3b6b1" font-size="9" font-family="inherit">50</text>';
    for (k = 0; k <= 60; k++) { var t = tmax * k / 60, f = p.at(t); if (f < fmin) { d += "L" + X(p.tMax).toFixed(1) + " " + Y(fmin).toFixed(1); break; } d += (k ? "L" : "M") + X(t).toFixed(1) + " " + Y(f).toFixed(1) + " "; }
    s += '<path d="' + d + '" fill="none" stroke="#e9f1ee" stroke-width="2"/>';
    [0, 2, 4, 6, 8, 10].forEach(function (t) { s += '<text x="' + X(t).toFixed(1) + '" y="' + (y0 + h + 12) + '" text-anchor="middle" fill="#6f8680" font-size="9" font-family="inherit">' + t + "</text>"; });
    s += '<text x="' + (x0 + w) + '" y="' + (y0 + h + 24) + '" text-anchor="end" fill="#6f8680" font-size="9" font-family="inherit">' + tr("a kiesés óta eltelt idő (s)", "time since the loss (s)") + "</text>";
    return "<h4>" + tr("A frekvencia az első 10 másodpercben (Hz)", "Frequency in the first 10 seconds (Hz)") + '</h4><svg viewBox="-6 0 250 126">' + s + "</svg>";
  }
  function curveSInset(st) {
    var E = eOf(st), dp = st.v, x0 = 36, y0 = 8, w = 200, h = 92, tmax = 2, a = [], b = [], k, s = "", fmin;
    for (k = 0; k <= 40; k++) { var t = tmax * k / 40, q = T.inertiaSupport(E, dp, dp * SUP.frac, SUP.delay, SUP.ramp, t); if (q) { a.push([t, q.baseline]); b.push([t, q.frequency]); } }
    if (!a.length) return "";
    fmin = Math.min(a[a.length - 1][1], b[b.length - 1][1]); fmin = Math.floor(fmin * 100) / 100 - 0.005;
    var X = function (t) { return x0 + w * t / tmax; }, Y = function (f) { return y0 + h * (50 - clamp(f, fmin, 50)) / (50 - fmin); };
    var path = function (arr) { return arr.map(function (p, i) { return (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); }).join(" "); };
    s += '<path d="M' + x0 + " " + y0 + " V" + (y0 + h) + " H" + (x0 + w) + '" fill="none" stroke="#2a3d45"/>';
    s += '<path d="' + path(a) + '" fill="none" stroke="#ff9f6b" stroke-width="2" stroke-dasharray="5 3"/><path d="' + path(b) + '" fill="none" stroke="#8ab4ff" stroke-width="2"/>';
    s += '<text x="' + (x0 - 4) + '" y="' + (y0 + 4) + '" text-anchor="end" fill="#a3b6b1" font-size="9" font-family="inherit">50</text><text x="' + (x0 - 4) + '" y="' + (y0 + h + 3) + '" text-anchor="end" fill="#a3b6b1" font-size="9" font-family="inherit">' + nf(fmin, 2) + "</text>";
    [0, 0.5, 1, 1.5, 2].forEach(function (t) { s += '<text x="' + X(t).toFixed(1) + '" y="' + (y0 + h + 12) + '" text-anchor="middle" fill="#6f8680" font-size="9" font-family="inherit">' + nf(t, 1) + "</text>"; });
    s += '<text x="' + (x0 + 6) + '" y="' + (y0 + h + 24) + '" fill="#ff9f6b" font-size="9" font-family="inherit">' + tr("pótlás nélkül", "without support") + '</text><text x="' + (x0 + 112) + '" y="' + (y0 + h + 24) + '" fill="#8ab4ff" font-size="9" font-family="inherit">' + tr("feltételezett pótlással", "with assumed support") + "</text>";
    return "<h4>" + tr("Frekvencia (Hz) pótlás nélkül és pótlással, 2 s", "Frequency (Hz) without and with support, 2 s") + '</h4><svg viewBox="-6 0 250 132">' + s + "</svg>";
  }
  function clsInset(st) {
    var c = ctxOf(st), rows = [], tot = 0, max = 0, s = "", y = 6;
    CLS.forEach(function (k) { var v = c.cls && c.cls[k]; if (v > 0) { rows.push([k, v]); tot += v; max = Math.max(max, v); } });
    if (!rows.length) return "<h4>" + tr("Forgó tömeg osztályonként", "Rotating mass by class") + '</h4><p style="margin:0;color:#a3b6b1;font-size:11px">' + tr("Az osztályonkénti bontás nem érhető el.", "The class breakdown is not available.") + "</p>";
    rows.sort(function (a, b) { return b[1] - a[1]; });
    rows.forEach(function (r) {
      var bw = 110 * r[1] / max;
      s += '<text x="102" y="' + (y + 10) + '" text-anchor="end" fill="#a3b6b1" font-size="10" font-family="inherit">' + tr(LAB[r[0]][0], LAB[r[0]][1]) + '</text><rect x="108" y="' + y + '" width="' + bw.toFixed(1) + '" height="12" rx="2" fill="#b8a9ff"/>' +
        '<text x="' + (112 + bw).toFixed(1) + '" y="' + (y + 10) + '" fill="#e9f1ee" font-size="10" font-family="inherit">' + nf(r[1], 0) + "</text>";
      y += 19;
    });
    return "<h4>" + tr("Becsült forgó tömeg osztályonként (GWs)", "Estimated rotating mass by class (GWs)") + '</h4><svg viewBox="0 0 250 ' + (y + 4) + '">' + s + "</svg>";
  }

  // A szinkrongépek forgása a hálózat frekvenciáját követi: a kiesés után (a mutatóval azonos, 6 s-os felgyorsított ciklusban) lassulnak, és a pótlás után visszagyorsulnak.
  // A lassulás látványosan nagyított (valóságban a 0,8 Hz is csak 1,6 % fordulatszám-csökkenés); az inverteres szélturbina forgása nem követi a hálózatot.
  var DRV_PERIOD = 6000, DRV_SLOW = { sync: ["gas", "hyd", "syn"], trip: ["trip"] };
  function drvShape(t) { return t < 0.55 ? Math.pow(t / 0.55, 2) : t < 0.92 ? 1 : 1 - (t - 0.92) / 0.08; }
  function drive(svg, drop) {
    var d = svg.__gfdrv;
    if (!d) d = svg.__gfdrv = { raf: 0, list: null, drop: 0, slowed: false };
    d.drop = drop; d.list = null;
    if (d.raf || !svg.getAnimations) return;
    function collect() {
      var out = [];
      svg.getAnimations({ subtree: true }).forEach(function (a) {
        var tg = a.effect && a.effect.target, g = tg && tg.closest && tg.closest("[data-p]"), id = g && g.getAttribute("data-p"), nm = a.animationName;
        if (nm !== "tr-side" && nm !== "tr-sidex" && nm !== "tr-rp") return;
        if (DRV_SLOW.sync.indexOf(id) >= 0) out.push([a, "sync"]); else if (DRV_SLOW.trip.indexOf(id) >= 0) out.push([a, "trip"]);
      });
      return out;
    }
    function setRate(a, r) { if (a.updatePlaybackRate) a.updatePlaybackRate(r); else a.playbackRate = r; }
    function tick() {
      if (!svg.isConnected) { d.raf = 0; return; }
      d.raf = requestAnimationFrame(tick);
      var root = svg.closest && svg.closest(".tr");
      if (root && root.classList.contains("paused")) return;
      var run = /(^|\s)s[4567](\s|$)/.test(svg.getAttribute("class") || "");
      if (!run && !d.slowed) return;
      if (!d.list) d.list = collect();
      var f = 0, k = d.drop;
      if (run) {
        var nd = svg.querySelector(".needle"), an = nd && nd.getAnimations && nd.getAnimations()[0], ct = an && an.currentTime;
        f = typeof ct === "number" ? drvShape((ct % DRV_PERIOD) / DRV_PERIOD) : 0;
      }
      var slow = (0.1 + 0.4 * clamp(k / MAX_DEV, 0, 1)) * f;
      d.list.forEach(function (e) { setRate(e[0], 1 - slow * (e[1] === "trip" ? 0.4 : 1)); });
      d.slowed = run;
    }
    d.raf = requestAnimationFrame(tick);
  }
  // A mutató végállása (felgyorsított időben, legfeljebb 10 s eséssel) és a RoCoF-felirat a csúszkától és a változattól függ
  function apply(st, c) {
    var p = T.inertiaPhysics(eOf(st), st.v), svg = c.svg;
    if (!p) return;
    var drop = Math.min(MAX_DEV, p.rocof * 10), ang = -drop / 1.0 * 60;
    svg.style.setProperty("--fa", ang.toFixed(1) + "deg");
    var lab = svg.querySelector('[data-k="rc"]'); if (lab) lab.textContent = "RoCoF −" + nf(p.rocof, 3) + " Hz/s";
    drive(svg, drop);
  }

  T.register("inertia", {
    camBase: 880, cam: CAM, svg: inertiaSvg, steps: steps, apply: apply,
    variants: [{ id: "now", hu: "Legutóbbi érvényes óra", en: "Latest valid hour" }, { id: "min", hu: "Az ablak legkisebb értéke", en: "Minimum of the window" }],
    variantsLabel: { hu: "Forgó tömeg", en: "Rotating mass" },
    param: { min: 500, max: 3000, step: 100, def: 1500, hu: "Kiesett teljesítmény (ΔP)", en: "Lost power (ΔP)", fmt: function (v) { return nf(v, 0) + " MW"; } },
    insets: [{ id: "curve", pos: "r", w: 250, dyn: true, html: curveInset }, { id: "curveS", pos: "l", w: 250, dyn: true, html: curveSInset }, { id: "cls", pos: "r", w: 250, dyn: true, html: clsInset }],
    aria: function () { return tr("A forgó tömeg és a frekvencia animált, elvi rajza: szinkrongépek, inverteres termelők, fogyasztás, frekvenciamérő; lépésenként nagyítva", "Animated schematic of rotating mass and frequency: synchronous machines, inverter-based generation, consumption and a frequency meter; zoomed step by step"); },
    film: { skip: ["data"], src: function () { return tr("Elvi séma, nem egy konkrét rendszer rajza.", "Schematic principle, not a drawing of a specific system."); } },      // a videón nincs friss becslés
    src: function () { return tr("Elvi séma, nem egy konkrét rendszer rajza; a szöveg és a szám a legutóbbi becslést használja.", "Schematic principle, not a drawing of a specific system; the text and numbers use the latest estimate."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
