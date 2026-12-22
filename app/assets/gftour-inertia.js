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
  var YB = 300;
  function el(d, cls) { return '<path class="elb' + (cls ? " " + cls : "") + '" d="' + d + '"/><path class="el' + (cls ? " " + cls : "") + '" d="' + d + '"/>'; }
  // Forgórész: gyűrű, négy küllő és két tömegcsomó (a forgás látható); a középpont körüli forgás a .spin osztállyal
  function rotor(x, y, r, secs, extra) {
    var k = r * 0.62, c = Math.cos(Math.PI / 4) * k;
    return '<g class="spin rt ' + (extra || "") + '" style="transform-origin:' + x + "px " + y + "px;--rs:" + secs + 's">' +
      '<circle class="w m t" cx="' + x + '" cy="' + y + '" r="' + (r * 0.72).toFixed(1) + '"/>' +
      '<path class="ln m" d="M' + (x - k) + " " + y + " H" + (x + k) + " M" + x + " " + (y - k) + " V" + (y + k) + " M" + (x - c).toFixed(1) + " " + (y - c).toFixed(1) + " L" + (x + c).toFixed(1) + " " + (y + c).toFixed(1) + " M" + (x - c).toFixed(1) + " " + (y + c).toFixed(1) + " L" + (x + c).toFixed(1) + " " + (y - c).toFixed(1) + '"/>' +
      '<circle class="w m" cx="' + (x + k).toFixed(1) + '" cy="' + y + '" r="5"/><circle class="w m" cx="' + (x - k).toFixed(1) + '" cy="' + y + '" r="5"/>' +
      '<circle class="w m" cx="' + x + '" cy="' + y + '" r="5"/></g>';
  }
  function brk(x, y, key) {
    return '<g class="' + key + '"><rect class="brk-c w" x="' + (x - 8) + '" y="' + (y - 8) + '" width="16" height="16" rx="2"/>' +
      '<path class="brk-o ln" d="M' + x + " " + (y - 8) + " V" + (y - 3) + " L" + (x + 11) + " " + (y + 7) + '"/><circle class="brk-o w t" cx="' + x + '" cy="' + (y + 8) + '" r="2.5"/></g>';
  }
  // Szinkrongép-egység: kapcsoló, generátor forgórésszel, tengely, turbina és az üzemanyag/közeg
  function unit(x, key, r, secs, medium, label, sub, o) {
    o = o || {};
    var yg = 420, yt = yg + r + 42, s = "";
    s += '<g data-p="' + key + '">';
    s += el("M" + x + " " + YB + " V" + (345 - 8), o.cls) + '<path class="ln m" d="M' + x + " 353 V" + (yg - r) + '"/>';
    s += brk(x, 345, "brk");
    s += '<circle class="w" cx="' + x + '" cy="' + yg + '" r="' + r + '"/>' + rotor(x, yg, r, secs);
    s += '<path class="ln m" d="M' + x + " " + (yg + r) + " V" + (yt - 26) + '"/>';
    s += '<path class="w m" d="M' + (x - 13) + " " + (yt - 28) + " L" + (x + 13) + " " + (yt - 28) + " L" + (x + 34) + " " + yt + " L" + (x - 34) + " " + yt + ' Z"/>';
    s += '<path class="air ' + medium + '" d="M' + (x - 78) + " " + (yt - 14) + " H" + (x - 30) + '"/><text x="' + (x - 78) + '" y="' + (yt - 20) + '" class="mu xs">' + (medium === "gas" ? tr("földgáz", "natural gas") : medium === "stm" ? tr("gőz", "steam") : tr("víz", "water")) + "</text>";
    s += '<text x="' + x + '" y="' + (yt + 24) + '" class="k" text-anchor="middle">' + label + '</text><text x="' + x + '" y="' + (yt + 40) + '" class="mu xs" text-anchor="middle">' + sub + '</text>';
    if (o.trip) s += '<text x="' + (x + 18) + '" y="352" class="trip-t" text-anchor="start">' + o.trip + "</text>";
    s += "</g>";
    return s;
  }
  // Frekvenciamérő: ±1 Hz-es félkör-skála, a mutató a kiesés után (felgyorsított időben) balra mozdul
  var GCX = 250, GCY = 205, GR = 92;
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
    s += '<text x="' + GCX + '" y="' + (GCY + 48) + '" class="rc" text-anchor="middle" data-k="rc"></text><text x="' + GCX + '" y="' + (GCY + 62) + '" class="rc rc2 mu xs" text-anchor="middle">' + tr("a mutató a 10. másodpercet mutatja, szabályozás nélkül", "the needle shows second 10, without control action") + "</text>";
    s += "</g>";
    return s;
  }
  function loadBlock() {
    var s = '<g data-p="load">';
    s += '<rect class="w" x="600" y="136" width="64" height="76" rx="3"/><path class="ln thin" d="M608 152 h20 M608 168 h20 M608 184 h20 M636 152 h20 M636 168 h20 M636 184 h20"/><rect class="w t" x="680" y="124" width="14" height="88"/><path class="ln thin" d="M672 212 H730"/>';
    s += '<path class="w" d="M730 212 V170 L760 146 L790 170 V212 Z"/><path class="w" d="M808 212 V176 L836 154 L864 176 V212 Z"/><rect class="w t" x="750" y="186" width="14" height="26"/><rect class="w t" x="826" y="190" width="14" height="22"/>';
    s += '<text x="760" y="84" class="k" text-anchor="middle">' + tr("fogyasztás", "consumption") + '</text><text x="760" y="100" class="mu xs" text-anchor="middle">' + tr("ipar, szolgáltatás, háztartások", "industry, services, households") + '</text>';
    s += '<circle class="w" cx="730" cy="238" r="13"/><circle class="w" cx="730" cy="256" r="13"/>';
    s += el("M730 212 V225") + el("M730 269 V" + YB);
    s += "</g>";
    return s;
  }
  function pvWind() {
    var x = 560, s = '<g data-p="pv">';
    s += el("M" + x + " " + YB + " V337") + '<path class="ln" d="M' + x + " 353 V388" + '"/>' + brk(x, 345, "brk-s");
    s += '<rect class="w" x="' + (x - 40) + '" y="388" width="80" height="52" rx="6"/><path class="ln" d="M' + (x - 28) + " 408 h14 m-14 8 h14 M" + (x - 6) + " 396 v36 M" + (x + 4) + " 414 q5 -10 10 0 t10 0" + '"/>';
    s += '<text x="' + x + '" y="458" class="mu xs" text-anchor="middle">' + tr("inverter", "inverter") + "</text>";
    // napelem és szélturbina az inverter alatt
    s += '<path class="ln" d="M' + (x - 24) + " 440 V478" + '"/><path class="w t" d="M' + (x - 58) + " 478 L" + (x - 8) + " 468 L" + (x + 2) + " 508 L" + (x - 52) + ' 518 Z"/><path class="ln thin" d="M' + (x - 44) + " 481 l8 34 M" + (x - 30) + " 478 l8 34 M" + (x - 54) + " 498 l52 -9" + '"/>';
    s += '<path class="ln" d="M' + (x + 34) + " 440 V522" + '"/><circle class="w t" cx="' + (x + 34) + '" cy="486" r="3"/><g class="spin" style="transform-origin:' + (x + 34) + "px 486px;--rs:2.4s" + '"><path class="ln" d="M' + (x + 34) + " 486 V452 M" + (x + 34) + " 486 L" + (x + 64) + " 503 M" + (x + 34) + " 486 L" + (x + 4) + ' 503"/></g>';
    s += '<path class="ref" d="M' + (x - 62) + " " + YB + " V" + 370 + " H" + (x - 40) + '"/><text x="' + (x - 68) + '" y="364" class="mu xs" text-anchor="end">' + tr("hálózati referencia (PLL)", "grid reference (PLL)") + "</text>";
    s += '<text x="' + x + '" y="552" class="k" text-anchor="middle">' + tr("nap és szél", "solar and wind") + '</text><text x="' + x + '" y="568" class="mu xs" text-anchor="middle">' + tr("hálózatkövető (GFL)", "grid-following (GFL)") + "</text>";
    s += "</g>";
    return s;
  }
  function gfm() {
    var x = 700, s = '<g data-p="gfm">';
    s += el("M" + x + " " + YB + " V337") + '<path class="ln" d="M' + x + " 353 V388" + '"/>' + brk(x, 345, "brk-s");
    s += '<rect class="w" x="' + (x - 40) + '" y="388" width="80" height="52" rx="6"/><path class="ln" d="M' + (x - 28) + " 408 h14 m-14 8 h14 M" + (x - 6) + " 396 v36 M" + (x + 4) + " 414 q5 -10 10 0 t10 0" + '"/>';
    s += '<rect class="w t" x="' + (x - 22) + '" y="364" width="44" height="18" rx="4"/><path class="ln thin" d="M' + (x - 14) + " 373 q4 -7 7 0 t7 0 t7 0" + '"/><text x="' + (x + 28) + '" y="378" class="mu xs">' + tr("saját referencia", "own reference") + "</text>";
    s += '<path class="ln" d="M' + x + " 440 V462" + '"/><rect class="w" x="' + (x - 36) + '" y="462" width="72" height="44" rx="5"/><path class="ln" d="M' + (x - 22) + " 484 h11 m-5.5 -5.5 v11 m20 -5.5 h11" + '"/><rect class="w t" x="' + (x + 36) + '" y="476" width="6" height="16" rx="1"/>';
    s += '<path class="sup" d="M' + (x - 12) + " 388 V" + (YB + 8) + '"/>';
    s += '<text x="' + x + '" y="552" class="k" text-anchor="middle">' + tr("akkumulátor", "battery") + '</text><text x="' + x + '" y="568" class="mu xs" text-anchor="middle">' + tr("hálózatformáló (GFM)", "grid-forming (GFM)") + "</text>";
    s += "</g>";
    return s;
  }
  function syncon() {
    var x = 850, r = 40, s = '<g data-p="syn">';
    s += el("M" + x + " " + YB + " V337") + '<path class="ln m" d="M' + x + " 353 V" + (420 - r) + '"/>' + brk(x, 345, "brk-s");
    s += '<circle class="w" cx="' + x + '" cy="420" r="' + r + '"/>' + rotor(x, 420, r, "1.2");
    s += '<path class="ln m" d="M' + x + " " + (420 + r) + ' V486"/><rect class="w t" x="' + (x - 30) + '" y="486" width="60" height="26" rx="4"/><text x="' + x + '" y="503" class="mu xs" text-anchor="middle">' + tr("gerjesztés", "excitation") + "</text>";
    s += '<text x="' + x + '" y="552" class="k" text-anchor="middle">' + tr("szinkronkompenzátor", "synchronous condenser") + '</text><text x="' + x + '" y="568" class="mu xs" text-anchor="middle">' + tr("termelés nélkül", "no generation") + "</text>";
    s += "</g>";
    return s;
  }
  function inertiaSvg() {
    var s = "", i;
    s += '<rect class="ground" x="-400" y="600" width="1800" height="400"/><path class="ln thin" d="M-400 600 H1400"/>';
    // gyűjtősín
    s += '<g data-p="bus"><path class="ln bus-ln" d="M60 ' + YB + ' H940"/>' +
      '<text x="64" y="' + (YB - 10) + '" class="k">' + tr("szinkron hálózat · 50 Hz", "synchronous grid · 50 Hz") + "</text></g>";
    s += gauge() + loadBlock();
    // kinetikus energia (a forgórészekből) és gyors pótlás a gyűjtősín felé: csak a megfelelő lépésekben látszik
    s += '<g class="kin-g">';
    [110, 410].forEach(function (x) { s += '<path class="kin" d="M' + (x + 24) + " 380 V" + (YB + 10) + '"/>'; });
    s += '<path class="kin" d="M874 380 V' + (YB + 10) + '"/>';
    s += "</g>";
    s += unit(110, "gas", 40, "1.1", "gas", tr("gázerőmű", "gas-fired plant"), tr("szinkrongép", "synchronous machine"));
    s += unit(260, "trip", 46, "1.5", "stm", tr("kiesett blokk", "tripped unit"), tr("nagy szinkrongép", "large synchronous machine"), { cls: "gb-el", trip: "−ΔP" });
    s += unit(410, "hyd", 40, "1.2", "wat", tr("vízerőmű", "hydro plant"), tr("szinkrongép", "synchronous machine"));
    s += pvWind() + gfm() + syncon();
    return s;
  }
  var CAM = {
    all: [30, 45, 920, 570], freq: [90, 70, 320, 198], gens: [30, 250, 520, 322], trip: [70, 280, 380, 236],
    inv: [430, 245, 532, 330], gfm: [470, 245, 532, 330]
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
      { id: "mass", cam: "gens", on: ["gas", "trip", "hyd", "syn"],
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
      { id: "first", cam: "all", on: ["gas", "hyd", "trip", "bus", "freq", "load"], inset: "curve",
        title: tr("Az első másodpercekben a forgórészek lassulva pótolnak", "In the first seconds the rotors compensate by slowing down"), kick: tr("Az első másodpercek", "The first seconds"),
        text: tr("<p>A többi gép a forgórészében tárolt mozgási energiából adja le a hiányzó teljesítményt, ezért <b>lassul</b>, és vele együtt csökken a frekvencia. Minél nagyobb a forgó tömeg, annál lassabban esik ugyanakkora kiesésnél.</p><p>A kezdeti szakaszban a csökkenés közel egyenletes: <b>df/dt = −ΔP · f₀ / (2 · E)</b>. Ezt a változási sebességet nevezik <b>RoCoF</b>-nak (rate of change of frequency).</p>",
          "<p>The other machines supply the missing power from the kinetic energy stored in their rotors, so they <b>slow down</b> and frequency falls with them. The larger the rotating mass, the slower frequency falls for the same loss.</p><p>In the initial period the fall is almost steady: <b>df/dt = −ΔP · f₀ / (2 · E)</b>. This rate of change is called <b>RoCoF</b> (rate of change of frequency).</p>"),
        calc: tr("<b>RoCoF = −" + rc + " Hz/s</b>; 2 s után kb. <b>" + f2 + " Hz</b>, a 49,8 Hz-et kb. <b>" + t198 + " s</b> alatt érné el.<small>f = f₀ − RoCoF · t; csillapítatlan kezdeti szakasz a szabályozás és a terhelés frekvenciafüggése nélkül, nem előrejelzés.</small>",
          "<b>RoCoF = −" + rc + " Hz/s</b>; after 2 s about <b>" + f2 + " Hz</b>, and 49.8 Hz would be reached in about <b>" + t198 + " s</b>.<small>f = f₀ − RoCoF · t; undamped initial period without control action and load frequency dependence, not a forecast.</small>") },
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
      { id: "data", cam: "all", on: ["gas", "trip", "hyd", "syn", "bus", "freq"], inset: "cls",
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

  // A mutató végállása (felgyorsított időben, legfeljebb 10 s eséssel) és a RoCoF-felirat a csúszkától és a változattól függ
  function apply(st, c) {
    var p = T.inertiaPhysics(eOf(st), st.v), svg = c.svg;
    if (!p) return;
    var drop = Math.min(MAX_DEV, p.rocof * 10), ang = -drop / 1.0 * 60;
    svg.style.setProperty("--fa", ang.toFixed(1) + "deg");
    var lab = svg.querySelector('[data-k="rc"]'); if (lab) lab.textContent = "RoCoF −" + nf(p.rocof, 3) + " Hz/s";
  }

  T.register("inertia", {
    camBase: 880, cam: CAM, svg: inertiaSvg, steps: steps, apply: apply,
    variants: [{ id: "now", hu: "Legutóbbi érvényes óra", en: "Latest valid hour" }, { id: "min", hu: "Az ablak legkisebb értéke", en: "Minimum of the window" }],
    variantsLabel: { hu: "Forgó tömeg", en: "Rotating mass" },
    param: { min: 500, max: 3000, step: 100, def: 1500, hu: "Kiesett teljesítmény (ΔP)", en: "Lost power (ΔP)", fmt: function (v) { return nf(v, 0) + " MW"; } },
    insets: [{ id: "curve", pos: "r", w: 250, dyn: true, html: curveInset }, { id: "curveS", pos: "l", w: 250, dyn: true, html: curveSInset }, { id: "cls", pos: "r", w: 250, dyn: true, html: clsInset }],
    aria: function () { return tr("A forgó tömeg és a frekvencia animált, elvi rajza: szinkrongépek, inverteres termelők, fogyasztás, frekvenciamérő; lépésenként nagyítva", "Animated schematic of rotating mass and frequency: synchronous machines, inverter-based generation, consumption and a frequency meter; zoomed step by step"); },
    src: function () { return tr("Elvi séma, nem egy konkrét rendszer rajza; a szöveg és a szám a legutóbbi becslést használja.", "Schematic principle, not a drawing of a specific system; the text and numbers use the latest estimate."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
