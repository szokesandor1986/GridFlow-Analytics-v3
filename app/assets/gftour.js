/* GridFlow – vezetett, lépéses jelenet (GFTour): bal oldalt szöveg és számolt érték, jobb oldalt animált rajz, a kamera lépésenként a tárgyalt részre közelít.
   Guided step-by-step scene: text and a calculated value on the left, an animated drawing on the right; the camera zooms to the part being discussed.
   A jelenetek nyilvántartásban vannak (GFTour.register / GFTour.scenes); a szélerőmű az első. Minden szöveg magyarul és angolul készül (tr), nyelvváltáskor a jelenet újraépül.
   A fizika tiszta függvény (GFTour.windPhysics), a rajz szemléltető, nem egy konkrét gép adata. */
(function (root) {
  "use strict";
  var T = root.GFTour = root.GFTour || {};
  var NF = {}; function nf(v, d) { d = d || 0; var k = d; NF[k] = NF[k] || (root.GF?.numberFormatter?.({ minimumFractionDigits: d, maximumFractionDigits: d }) || new Intl.NumberFormat("hu-HU", { minimumFractionDigits: d, maximumFractionDigits: d })); return NF[k].format(v); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function tr(hu, en) { return root.GFI18n && root.GFI18n.language === "en" ? en : hu; }
  T.nf = nf; T.tr = tr; T.esc = esc; T.clamp = clamp;

  // ---------------------------------------------------------------- a jelenetek nyilvántartása
  // Egy jelenet: { id, camBase, cam:{név:[x,y,w,h]}, svg(), steps(st) [egy lépés set mezője a csúszka ajánlott értéke], variants?, variantsLabel?{hu,en}, param, insets?, apply(st, ctx), aria(), src() }
  var SC = T.scenes = T.scenes || {};
  T.register = function (id, def) { def.id = id; SC[id] = def; return def; };
  T.has = function (id) { return !!SC[id]; };

  // ---------------------------------------------------------------- fizika (példagép: 2 MW, 90 m rotor)
  var RHO = 1.225, CPE = 0.42, VCI = 3, VCO = 25, LAM = 8;
  T.windPhysics = function (v, Pn, D) {
    v = Math.max(0, +v); Pn = Pn || 2; D = D || 90;
    var A = Math.PI * D * D / 4, avail = 0.5 * RHO * A * v * v * v / 1e6;
    var vr = clamp(Math.cbrt(2 * Pn * 1e6 / (RHO * A * CPE)), VCI + 1, VCO - 1), rpmR = 60 * LAM * vr / (Math.PI * D), rpmMin = 0.55 * rpmR;
    var off = v < VCI || v >= VCO, el = off ? 0 : Math.min(Pn, avail * CPE);
    var rpm = off ? 0 : clamp(60 * LAM * v / (Math.PI * D), rpmMin, rpmR);
    var pitch = (!off && v > vr) ? 26 * Math.sqrt(Math.max(0, 1 - Math.pow(vr / v, 3))) : 0;
    return { avail: avail, el: el, rpm: rpm, pitch: pitch, vr: vr, off: off, tip: Math.PI * D * rpm / 60, A: A };
  };
  T.curvePath = function (Pn, D, x0, y0, w, h) { var d = "", k; for (k = 0; k <= 60; k++) { var v = k * 0.5, e = T.windPhysics(v, Pn, D).el; d += (k ? "L" : "M") + (x0 + w * v / 30).toFixed(1) + " " + (y0 + h - h * e / Pn).toFixed(1) + " "; } return d; };

  // ---------------------------------------------------------------- a szélerőmű rajza (viewBox 1000 × 620, a szél balról jön)
  var HUB = [322, 250];
  // A rotor síkja merőleges a képernyőre (oldalnézet): a lapát függőleges, a látszó hossza a forgás szögének koszinuszával változik.
  function blade() { return '<path class="w bw" d="M-8 -16 C-7 -50 -5 -110 -1 -150 C0 -170 0 -186 0 -196 C1 -186 1 -170 2 -150 C5 -110 8 -50 9 -16 Z"/><path class="ln thin" d="M0 -22 L0 -170"/>'; }
  // A közös színátmenetek egyszer, láthatatlan SVG-ben kerülnek az oldalra (a CSS url(#trG…) hivatkozásai ide mutatnak; display:none alatt nem működnének).
  var DEFS = '<defs><linearGradient id="trG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fa9bf" stop-opacity=".34"/><stop offset="1" stop-color="#1b2a35" stop-opacity=".5"/></linearGradient>' +
      '<linearGradient id="trGm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8a9ff" stop-opacity=".32"/><stop offset="1" stop-color="#241f45" stop-opacity=".55"/></linearGradient>' +
      '<linearGradient id="trGo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3f4d"/><stop offset=".5" stop-color="#18262f"/><stop offset="1" stop-color="#0e171d"/></linearGradient>' +
      '<linearGradient id="trGt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#16222a"/><stop offset=".32" stop-color="#3a5262"/><stop offset=".7" stop-color="#1a2832"/><stop offset="1" stop-color="#0e171d"/></linearGradient>' +
      '<linearGradient id="trGb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d90a3"/><stop offset=".45" stop-color="#eef3f8"/><stop offset="1" stop-color="#8da0b3"/></linearGradient>' +
      '<linearGradient id="trGg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22343e"/><stop offset="1" stop-color="#0a1318"/></linearGradient>' +
      '<linearGradient id="trGd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6f8294" stop-opacity=".0"/><stop offset=".5" stop-color="#9fb4c8" stop-opacity=".22"/><stop offset="1" stop-color="#6f8294" stop-opacity=".0"/></linearGradient></defs>';
  T.ensureDefs = function () {
    if (typeof document === "undefined" || document.getElementById("trG")) return;
    var d = document.createElement("div"); d.className = "tr-defs"; d.setAttribute("aria-hidden", "true");
    d.style.cssText = "position:absolute;width:0;height:0;overflow:hidden"; d.innerHTML = '<svg width="0" height="0" focusable="false">' + DEFS + '</svg>'; document.body.appendChild(d);
  };
  function windSvg() {
    var s = "", i, y;

    s += '<rect class="ground" x="-400" y="585" width="1800" height="400"/><path class="ln thin" d="M-400 585 H1400"/>';
    // szél: a rotor előtt gyors, mögötte lassabb (a rotor energiát vesz ki a szélből)
    for (y = 30; y <= 570; y += 30) {
      var inRotor = y > 40 && y < 460;
      s += '<path class="air" d="M-40 ' + y + ' H' + (inRotor ? 292 : 1040) + '"/>';
      if (inRotor) s += '<path class="air slow" d="M' + (y > 206 && y < 294 ? 612 : 352) + ' ' + y + ' H1040"/>';
    }
    // torony és kábel
    s += '<g data-p="tower"><path class="w o" d="M526 294 H554 L570 585 H510 Z"/><path class="ln thin" d="M540 300 V585"/></g>';
    s += '<g data-p="ctl"><rect class="w" x="508" y="294" width="64" height="9" rx="2"/><rect class="w" x="514" y="303" width="10" height="8" rx="1"/><rect class="w" x="556" y="303" width="10" height="8" rx="1"/><text x="590" y="304" class="mu">' + tr("azimutállítás", "yaw drive") + '</text>' +
      '<path class="ln thin" d="M566 206 V176"/><g class="spin" style="transform-origin:566px 170px;--rs:1.1s"><path class="ln" d="M566 170 m-11 0 h22 M566 170 m0 -11 v22"/></g><circle class="w" cx="566" cy="170" r="3"/><circle class="w t" cx="555" cy="170" r="2.6"/><circle class="w t" cx="577" cy="170" r="2.6"/>' +
      '<path class="ln thin" d="M590 206 V184"/><path class="w t" d="M572 186 L606 186 L598 181 M606 186 L598 191"/><text x="588" y="160" class="mu">' + tr("szél-érzékelő", "wind sensor") + '</text></g>';
    // gondola
    s += '<g data-p="nacelle"><rect class="w o" x="336" y="206" width="270" height="88" rx="14"/></g>';
    // főtengely és csapágy
    s += '<g data-p="shaft"><rect class="w m" x="388" y="232" width="24" height="36" rx="3"/><path class="ln m" d="M338 250 H448"/><text x="400" y="224" class="mu" text-anchor="middle">' + tr("főcsapágy", "main bearing") + '</text></g>';
    // hajtómű, fék, gyors tengely, generátor (hajtóműves)
    s += '<g data-p="gear" class="gear-only"><rect class="w m" x="448" y="224" width="62" height="52" rx="5"/><circle class="w m t" cx="468" cy="250" r="14"/><circle class="w m t" cx="494" cy="250" r="9"/><text x="479" y="289" class="mu" text-anchor="middle">' + tr("hajtómű 1 : 100", "gearbox 1 : 100") + '</text>' +
      '<path class="ln m" d="M510 250 H544"/><rect class="w t" x="522" y="228" width="6" height="44"/><rect class="w t" x="518" y="224" width="14" height="6" rx="1"/><text x="525" y="221" class="mu" text-anchor="middle">' + tr("fék", "brake") + '</text></g>';
    s += '<g data-p="gen" class="gear-only e"><rect class="w" x="544" y="226" width="52" height="48" rx="6"/><circle class="w t" cx="570" cy="250" r="15"/><path class="ln" d="M562 252 q4 -7 8 0 t8 0"/><text x="570" y="223" class="mu" text-anchor="middle">' + tr("generátor", "generator") + '</text></g>';
    // direkt hajtás
    s += '<g data-p="gen" class="dir-only e"><path class="ln m" d="M412 250 H424"/><rect class="w" x="424" y="214" width="76" height="72" rx="8"/><ellipse class="w t" cx="462" cy="250" rx="26" ry="26"/><path class="ln" d="M452 252 q5 -8 10 0 t10 0"/><text x="462" y="210" class="mu" text-anchor="middle">' + tr("gyűrű alakú generátor (nincs hajtómű)", "ring generator (no gearbox)") + '</text></g>';
    // kábel a toronyban
    s += '<path class="elb" d="M570 274 V300 H540 V548 H610"/><path class="el gear-only" d="M570 274 V300 H540 V548 H610"/>';
    s += '<path class="elb dir-only" d="M462 286 V302 H540 V548 H610"/><path class="el dir-only" d="M462 286 V302 H540 V548 H610"/>';
    // frekvenciaváltó
    s += '<g data-p="conv" class="e"><rect class="w" x="610" y="516" width="92" height="64" rx="7"/><path class="ln" d="M622 540 q5 -9 10 0 t10 0"/><path class="ln thin" d="M650 540 h12"/><path class="ln" d="M672 534 h14 M672 542 h14"/><text x="656" y="566" class="k" text-anchor="middle">' + tr("frekvenciaváltó", "frequency converter") + '</text><text x="656" y="510" class="mu" text-anchor="middle">AC → DC → AC</text></g>';
    // transzformátor és hálózat
    s += '<path class="elb" d="M702 548 H736"/><path class="el" d="M702 548 H736"/>';
    s += '<g data-p="trafo" class="e"><circle class="w" cx="752" cy="538" r="16"/><circle class="w" cx="752" cy="558" r="16"/><text x="752" y="590" class="mu" text-anchor="middle" dy="14">' + tr("transzformátor 0,69 / 20 kV", "transformer 0.69 / 20 kV") + '</text></g>';
    s += '<path class="elb" d="M768 548 H850 V474 H900"/><path class="el" d="M768 548 H850 V474 H900"/>';
    s += '<g data-p="grid"><path class="w t" d="M888 585 L898 440 H902 L912 585"/><path class="ln" d="M870 462 H930 M876 484 H924 M892 520 L908 480 M908 520 L892 480"/><path class="ln thin" d="M870 462 Q820 470 760 458 M930 462 Q990 470 1060 458"/><text x="900" y="428" class="mu" text-anchor="middle">' + tr("20 kV gyűjtőhálózat", "20 kV collector grid") + '</text></g>';
    // forgórész: három lapát; a lapátszög a lapát látszó szélességét változtatja
    s += '<g data-p="blades"><ellipse class="disc" cx="' + HUB[0] + '" cy="' + HUB[1] + '" rx="9" ry="196"/><g class="rot" data-k="rot" style="--rs:5s">' +
      [0, -0.3333, -0.6667].map(function (ph) { return '<g class="bs" style="--ph:' + ph + ';transform-origin:' + HUB[0] + 'px ' + HUB[1] + 'px"><g transform="translate(' + HUB[0] + " " + HUB[1] + ')"><g class="pi">' + blade() + '</g></g></g>'; }).join("") + '</g></g>';
    s += '<g data-p="hub"><path class="w" d="M306 230 Q284 236 278 250 Q284 264 306 270 Z"/><rect class="w" x="304" y="226" width="36" height="48" rx="9"/><path class="ln thin" d="M322 228 V272"/>' +
      '<path class="pitch-arrow" d="M304 212 q18 -12 36 0 M340 212 l-8 -3 M340 212 l-5 7"/><path class="pitch-arrow" d="M304 288 q18 12 36 0 M340 288 l-8 3 M340 288 l-5 -7"/></g>';
    // méretvonal
    s += '<g data-p="dim"><path class="ln thin" d="M150 54 V446 M142 54 H158 M142 446 H158"/><text x="140" y="250" text-anchor="middle" transform="rotate(-90 140 250)">' + tr("rotorátmérő ≈ 90 m", "rotor diameter ≈ 90 m") + '</text>' +
      '<path class="ln thin" d="M960 250 V585 M952 250 H968 M952 585 H968"/><text x="950" y="420" text-anchor="middle" transform="rotate(-90 950 420)">' + tr("agymagasság ≈ 100 m", "hub height ≈ 100 m") + '</text><text x="500" y="604" text-anchor="middle" class="mu">' + tr("A rajz nem méretarányos: a gondola a láthatóság miatt nagyított.", "Not to scale: the nacelle is enlarged for visibility.") + '</text></g>';
    return s;
  }
  var CAM = {
    all: [60, 0, 880, 546], blades: [110, 20, 700, 434], hub: [170, 150, 330, 205], shaft: [300, 172, 270, 167], gear: [380, 168, 260, 161], gen: [420, 168, 250, 155], gend: [350, 168, 250, 155],
    conv: [500, 452, 300, 186], trafo: [620, 400, 400, 248], ctl: [400, 128, 320, 198]
  };

  // ---------------------------------------------------------------- a lépések (szöveg + a kiemelt elemek + a kamera), magyarul és angolul
  function windSteps(st) {
    var p = T.windPhysics(st.v), I = p.el * 1e6 / (Math.sqrt(3) * 20e3 * 0.98), dd = st.variant === "direct";
    var rpmU = tr("1/min", "rpm");
    return [
      { id: "blades", cam: "blades", on: ["blades", "dim"], inset: "foil",
        title: tr("A lapát szárny, nem vitorla", "The blade is a wing, not a sail"), kick: tr("A szél és a lapátok", "Wind and blades"),
        text: tr("<p>A szél nem tolja el a lapátot: körbeáramlik rajta, ahogy a repülőgép szárnyán. A lapát egyik oldalán gyorsabban fut a levegő, mint a másikon, és ez a különbség <b>felhajtóerőt</b> ad, ez forgatja a rotort.</p><p>A szélben sok energia van, és a sebességgel meredeken nő: kétszer erősebb szélben <b>nyolcszor</b> annyi teljesítmény áramlik át a rotoron (P ~ v³). A lapátok ennek csak egy részét veszik ki, ezért mögöttük a szél lassabb.</p>",
          "<p>The wind does not simply push the blade away: it flows around it, as it does around an aircraft wing. Air runs faster over one side of the blade than over the other, and this difference produces <b>lift</b>, which turns the rotor.</p><p>Wind carries a lot of energy, and it grows steeply with speed: in a wind twice as strong, <b>eight times</b> as much power flows through the rotor (P ~ v³). The blades extract only part of it, which is why the wind behind them is slower.</p>"),
        calc: tr("A rotorkörön most áthaladó szél teljesítménye: <b>" + nf(p.avail, 2) + " MW</b>, ebből a gép villamos teljesítménye <b>" + nf(p.el, 2) + " MW</b>.<small>P = ½ · ρ · A · v³; ρ = " + nf(RHO, 3) + " kg/m³, A = " + nf(p.A, 0) + " m² (90 m átmérő). Példagép, szemléltető.</small>",
          "Power of the wind passing through the rotor circle now: <b>" + nf(p.avail, 2) + " MW</b>, of which the machine's electrical output is <b>" + nf(p.el, 2) + " MW</b>.<small>P = ½ · ρ · A · v³; ρ = " + nf(RHO, 3) + " kg/m³, A = " + nf(p.A, 0) + " m² (90 m diameter). Illustrative example machine.</small>") },
      { id: "hub", cam: "hub", on: ["hub", "blades"],
        title: tr("Az agy forgatja a lapátot a saját tengelye körül", "The hub turns each blade about its own axis"), kick: tr("Agy és lapátszög", "Hub and pitch angle"),
        text: tr("<p>Az agyban motorok állítják a lapátszöget. Gyenge szélben a lapát teljes felületével fogja a szelet. <b>Névleges szél fölött</b> kiforgatják, hogy a teljesítmény ne nőjön tovább, vészleállításkor pedig zászló állásba, így a rotor lefékeződik.</p>",
          "<p>Motors in the hub set the blade pitch angle. In light wind the blade presents its full surface to the wind. <b>Above the rated wind speed</b> it is turned out so that the power stops rising, and in an emergency stop it is turned to the feathered position, which brakes the rotor.</p>"),
        calc: p.pitch > 0.05
          ? tr("Ennél a szélnél a gép névleges teljesítményen van, a lapátszög kb. <b>" + nf(p.pitch, 0) + "°</b>.<small>Közelítő képlet, gépenként eltér.</small>", "At this wind speed the machine is at rated power and the pitch angle is about <b>" + nf(p.pitch, 0) + "°</b>.<small>Approximate formula; it differs from machine to machine.</small>")
          : tr("Ennél a szélnél a lapátszög <b>0°</b> (teljes teljesítmény felé), a névleges szélsebesség <b>" + nf(p.vr, 1) + " m/s</b>.", "At this wind speed the pitch angle is <b>0°</b> (towards full power); the rated wind speed is <b>" + nf(p.vr, 1) + " m/s</b>.") },
      { id: "shaft", cam: "shaft", on: ["shaft", "hub", "nacelle"],
        title: tr("Lassú, de nagy nyomatékú főtengely", "A slow main shaft carrying a high torque"), kick: tr("Főtengely és főcsapágy", "Main shaft and main bearing"),
        text: tr("<p>A rotor másodpercenként csak ötödfordulatot tesz meg, ezért a főtengely nagy nyomatékot visz. A <b>főcsapágy</b> a rotor súlyát és a szél tolóerejét tartja; a csapágykárok a jellemző hibaforrások közé tartoznak.</p>",
          "<p>The rotor makes only about a fifth of a revolution per second, so the main shaft carries a high torque. The <b>main bearing</b> supports the weight of the rotor and the thrust of the wind; bearing damage is among the typical sources of failure.</p>"),
        calc: tr("A rotor fordulata most <b>" + nf(p.rpm, 1) + " " + rpmU + "</b>, a lapátcsúcs sebessége <b>" + nf(p.tip, 0) + " m/s</b>.<small>λ = 8 gyorsjárási tényezőre és a névleges fordulat korlátjára szemléltetve.</small>",
          "The rotor now turns at <b>" + nf(p.rpm, 1) + " " + rpmU + "</b>, and the blade tip moves at <b>" + nf(p.tip, 0) + " m/s</b>.<small>Illustrated for a tip-speed ratio λ = 8 and the rated-speed limit.</small>") },
      dd ? { id: "gear", cam: "gen", on: ["shaft", "gen", "nacelle"],
        title: tr("Hajtómű nélkül: a generátor a rotor fordulatán forog", "No gearbox: the generator turns at rotor speed"), kick: tr("Direkt hajtás", "Direct drive"),
        text: tr("<p>A közvetlen hajtású gépnél nincs hajtómű és nincs gyors tengely. A generátor ezért nagy átmérőjű, sok pólusú gyűrű, amely a lassú fordulatot is képes feldolgozni. Nincs olajkenésű hajtómű, de a generátor nagyobb és nehezebb.</p>",
          "<p>A direct-drive machine has no gearbox and no high-speed shaft. The generator is therefore a large-diameter ring with many poles that can work at the slow rotor speed. There is no oil-lubricated gearbox, but the generator is larger and heavier.</p>"),
        calc: tr("A generátor fordulata megegyezik a rotoréval: <b>" + nf(p.rpm, 1) + " " + rpmU + "</b>.", "The generator speed equals the rotor speed: <b>" + nf(p.rpm, 1) + " " + rpmU + "</b>.") }
      : { id: "gear", cam: "gear", on: ["gear", "shaft", "nacelle"],
        title: tr("Százszoros gyorsítás", "A hundredfold speed-up"), kick: tr("Hajtómű és fék", "Gearbox and brake"),
        text: tr("<p>A hajtómű a lassú tengelyt a generátornak megfelelő, kb. <b>százszoros</b> fordulatra gyorsítja. A gyors tengelyen tárcsafék áll: a szervizelésnél rögzíti a rotort, vészleállításnál segít a lapátszög mellett. A normál fékezést a lapátok kiforgatása végzi.</p>",
          "<p>The gearbox speeds the slow shaft up by roughly <b>a hundred times</b>, to the speed the generator needs. A disc brake sits on the high-speed shaft: it locks the rotor during service and, in an emergency stop, helps the blade pitch. Normal braking is done by turning the blades out of the wind.</p>"),
        calc: tr("A gyors tengely fordulata kb. <b>" + nf(p.rpm * 100, 0) + " 1/min</b> (a rotoré " + nf(p.rpm, 1) + " 1/min).<small>Áttétel 1 : 100, szemléltető.</small>",
          "The high-speed shaft turns at about <b>" + nf(p.rpm * 100, 0) + " rpm</b> (the rotor at " + nf(p.rpm, 1) + " rpm).<small>Gear ratio 1 : 100, illustrative.</small>") },
      { id: "gen", cam: dd ? "gend" : "gen", on: ["gen", "nacelle"], el: true,
        title: tr("A forgás villamos energiává alakul", "Rotation becomes electrical energy"), kick: tr("Generátor", "Generator"),
        text: tr("<p>A generátor a forgási energiát <b>villamos energiává</b> alakítja, kb. 690 V kapocsfeszültségen. A fordulata a széllel változik, ezért a frekvenciája nem 50 Hz: ezt oldja meg a következő elem.</p>",
          "<p>The generator converts the rotational energy into <b>electrical energy</b> at a terminal voltage of about 690 V. Its speed varies with the wind, so its frequency is not 50 Hz; the next element solves that.</p>"),
        calc: tr("A generátor most <b>" + nf(p.el, 2) + " MW</b> villamos teljesítményt ad.<small>Hűtés: a gondola léghűtő köre viszi el a veszteségi hőt.</small>",
          "The generator now delivers <b>" + nf(p.el, 2) + " MW</b> of electrical power.<small>Cooling: an air-cooling loop in the nacelle carries away the heat losses.</small>") },
      { id: "conv", cam: "conv", on: ["conv", "tower"], el: true,
        title: tr("Változó frekvenciából 50 Hz", "From variable frequency to 50 Hz"), kick: tr("Frekvenciaváltó", "Frequency converter"),
        text: tr("<p>A kábel a toronyban lefut a frekvenciaváltóhoz. Az egyenirányító és az inverter együtt a változó fordulatú generátor villamos energiáját a hálózat <b>50 Hz-es</b> frekvenciájához és feszültségéhez igazítja. A hálózat és a forgó gép így nem kapcsolódik közvetlenül egymáshoz.</p>",
          "<p>The cable runs down the tower to the frequency converter. The rectifier and the inverter together adapt the electrical energy of the variable-speed generator to the <b>50 Hz</b> frequency and the voltage of the grid. The grid and the rotating machine are therefore not coupled directly.</p>"),
        calc: tr("Kimenet: <b>690 V, 50 Hz</b>, teljesítmény <b>" + nf(p.el, 2) + " MW</b>.<small>A hálózati szabályzat szerinti meddőteljesítmény-szabályozást és a hibán való átvezetést is a konverter adja.</small>",
          "Output: <b>690 V, 50 Hz</b>, power <b>" + nf(p.el, 2) + " MW</b>.<small>Reactive-power control as required by the grid code, and fault ride-through, are also provided by the converter.</small>") },
      { id: "trafo", cam: "trafo", on: ["trafo", "grid", "conv"], el: true,
        title: tr("Fel a középfeszültségre", "Up to medium voltage"), kick: tr("Transzformátor és hálózat", "Transformer and grid"),
        text: tr("<p>A transzformátor a 690 V-ot a szélpark gyűjtőhálózatának <b>20 kV</b>-os szintjére emeli. A magasabb feszültségen ugyanakkora teljesítményt kisebb árammal lehet szállítani, ezért kisebb a veszteség. A kábel a park alállomásához fut.</p>",
          "<p>The transformer raises the 690 V to the <b>20 kV</b> level of the wind farm's collector network. At the higher voltage the same power can be carried with a smaller current, so the losses are smaller. The cable runs to the farm's substation.</p>"),
        calc: tr("Az áram a 20 kV-os oldalon: <b>" + nf(I, 1) + " A</b>.<small>I = P / (√3 · U · cos φ), cos φ = 0,98.</small>",
          "Current on the 20 kV side: <b>" + nf(I, 1) + " A</b>.<small>I = P / (√3 · U · cos φ), cos φ = 0.98.</small>") },
      { id: "ctl", cam: "ctl", on: ["ctl", "nacelle", "tower"], inset: "curve",
        title: tr("A gép maga dönt: forduljon, álljon, leálljon", "The machine decides for itself: turn, stand, shut down"), kick: tr("Szabályozás", "Control"),
        text: tr("<p>A gondola tetején a szélsebesség- és szélirányjel alapján a vezérlő a gépet a szélbe fordítja (azimutállítás), a lapátszöggel a teljesítményt szabályozza, és <b>25 m/s</b> fölött leállítja. 3 m/s alatt nem indul be, mert nem érné meg.</p>",
          "<p>On top of the nacelle, the controller uses the wind-speed and wind-direction signals to turn the machine into the wind (yaw drive), regulates the power with the blade pitch, and shuts the machine down above <b>25 m/s</b>. Below 3 m/s it does not start, because it would not pay off.</p>"),
        calc: p.off ? tr("Ennél a szélnél a gép áll.", "At this wind speed the machine is stopped.")
          : tr("A teljesítménygörbe pontja: <b>" + nf(st.v, 1) + " m/s → " + nf(p.el, 2) + " MW</b>.<small>Névleges szélsebesség: " + nf(p.vr, 1) + " m/s.</small>",
            "Point on the power curve: <b>" + nf(st.v, 1) + " m/s → " + nf(p.el, 2) + " MW</b>.<small>Rated wind speed: " + nf(p.vr, 1) + " m/s.</small>") }
    ];
  }

  // A lapát keresztmetszete és a teljesítménygörbe: a kamera melletti kis ablakok
  function foilInset() {
    return '<h4>' + tr("A lapát keresztmetszete", "Blade cross-section") + '</h4><svg viewBox="0 0 230 110"><path d="M20 66 C60 40 110 36 160 48 C190 55 205 62 214 66 C150 78 70 80 20 66 Z" fill="rgba(138,180,255,.14)" stroke="#8ab4ff" stroke-width="1.3"/><path d="M8 40 H60 M8 56 H44 M14 86 H70 M30 96 H120" stroke="#7fc4e6" stroke-width="1" stroke-dasharray="8 6" opacity=".6"/><path d="M100 44 V12" stroke="#f2b84b" stroke-width="1.8"/><path d="M100 12 l-4 8 h8 z" fill="#f2b84b"/><text x="108" y="22" fill="#f2b84b" font-size="11" font-family="inherit">' + tr("felhajtóerő", "lift") + '</text><text x="8" y="106" fill="#a3b6b1" font-size="10.5" font-family="inherit">' + tr("szél →   a felső oldalon gyorsabb az áramlás", "wind →   the flow is faster over the upper side") + '</text></svg>';
  }
  function curveInset(st) {
    var p = T.windPhysics(st.v), x0 = 28, y0 = 10, w = 206, h = 96, px = x0 + w * clamp(st.v, 0, 30) / 30, py = y0 + h - h * p.el / 2, s = "";
    s += '<path d="M' + x0 + " " + y0 + " V" + (y0 + h) + " H" + (x0 + w) + '" fill="none" stroke="#2a3d45"/>';
    s += '<path d="' + T.curvePath(2, 90, x0, y0, w, h) + '" fill="none" stroke="#8ab4ff" stroke-width="2"/>';
    [[VCI, "3"], [p.vr, nf(p.vr, 1)], [VCO, "25"]].forEach(function (q) { var x = x0 + w * q[0] / 30; s += '<path d="M' + x + " " + y0 + " V" + (y0 + h) + '" stroke="#2a3d45" stroke-dasharray="3 3"/><text x="' + x + '" y="' + (y0 + h + 12) + '" text-anchor="middle" fill="#6f8680" font-size="10" font-family="inherit">' + q[1] + "</text>"; });
    s += '<text x="' + (x0 + w) + '" y="' + (y0 + h + 24) + '" text-anchor="end" fill="#6f8680" font-size="10" font-family="inherit">' + tr("szélsebesség (m/s)", "wind speed (m/s)") + '</text><text x="' + (x0 - 4) + '" y="' + (y0 + 8) + '" text-anchor="end" fill="#6f8680" font-size="10" font-family="inherit">2 MW</text>';
    s += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="5" fill="#f2b84b" stroke="#090f14" stroke-width="2"/>';
    return '<h4>' + tr("Teljesítménygörbe (szemléltető)", "Power curve (illustrative)") + '</h4><svg viewBox="-12 0 262 130">' + s + '</svg>';
  }

  // A szél sebessége hajtja a rotort, a légáramot és a lapátszöget (a gondola és a rotor elemei a rajzon)
  function windApply(st, c) {
    var p = T.windPhysics(st.v), svg = c.svg, rot = svg.querySelector('[data-k="rot"]');
    var secs = p.rpm > 0 ? clamp(60 / p.rpm, 1.4, 9) : 0;
    if (rot) { if (p.rpm > 0) { rot.style.setProperty("--rs", secs.toFixed(2) + "s"); rot.classList.remove("still"); } else rot.classList.add("still"); }
    var ad = st.v < 0.5 ? 0 : clamp(7 / Math.max(st.v, 1) * 1.6, 0.6, 5);
    svg.style.setProperty("--ad", ad.toFixed(2) + "s");
    svg.querySelectorAll(".air").forEach(function (e) { e.style.animationPlayState = st.v < 0.5 || st.paused ? "paused" : ""; });
    var sx = Math.max(0.28, Math.cos(p.pitch * 1.9 * Math.PI / 180));
    svg.querySelectorAll(".pi").forEach(function (g) { g.setAttribute("transform", "scale(" + sx.toFixed(3) + " 1)"); });
  }

  T.register("wind", {
    camBase: 880, cam: CAM, svg: windSvg, steps: windSteps, apply: windApply,
    variants: [{ id: "gear", hu: "Hajtóműves", en: "Geared" }, { id: "direct", hu: "Direkt hajtású", en: "Direct drive" }],
    param: { min: 0, max: 30, step: 0.5, def: 9, hu: "Szélsebesség", en: "Wind speed", fmt: function (v) { return nf(v, 1) + " m/s"; } },
    insets: [{ id: "foil", pos: "r", html: foilInset }, { id: "curve", pos: "l", w: 250, dyn: true, html: curveInset }],
    aria: function () { return tr("Szélturbina animált rajza, lépésenként nagyítva", "Animated drawing of a wind turbine, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagép: 2 MW, 90 m rotor; nem egy konkrét erőmű adata.", "Illustrative example machine: 2 MW, 90 m rotor; not data of a specific plant."); }
  });

  // ---------------------------------------------------------------- feliratok kis kijelzőn
  // A rajz a kijelzővel együtt kicsinyedik, a felirat csak addig, amíg olvasható (MINPX). Ami a nagyobb betűvel összeérne vagy kilógna,
  // azt először odébb tesszük, legfeljebb egy sornyit; ha úgy sem fér el, elmarad: előbb a kiegészítő, utoljára a kiemelt felirat.
  var MINPX = 10, XS = 10.5;
  function sizeOf(svg) { svg._wh = [svg.clientWidth || svg.getBoundingClientRect().width, svg.clientHeight || svg.getBoundingClientRect().height]; }
  function textScale(svg, sc, c) {
    if (!svg._wh) sizeOf(svg);
    var base = c[2] / sc.camBase, px = Math.min(svg._wh[0] / c[2], svg._wh[1] / c[3]), k = px > 0 ? Math.max(base, MINPX / (XS * px)) : base;
    svg.style.setProperty("--k", k.toFixed(3)); svg.toggleAttribute("data-small", k > base * 1.02);
  }
  function settle(svg) {
    svg.removeAttribute("data-fly");
    var all = [].slice.call(svg.querySelectorAll("text"));
    all.forEach(function (e) { e.style.visibility = ""; e.style.translate = ""; });
    if (!svg.hasAttribute("data-small")) return;
    var m = svg.getScreenCTM(), R = svg.getBoundingClientRect(), used = [];
    if (!m || !m.a || !R.width) return;
    all.map(function (e, i) {
      var o = 1, x = e, b = e.getBoundingClientRect(), g = e.closest("[data-p]");
      for (; x && x !== svg; x = x.parentElement) o *= +root.getComputedStyle(x).opacity;
      return { e: e, i: i, b: b, see: o > .5 && b.width > 0, rank: (g && g.classList.contains("on") ? 4 : 0) + (e.classList.contains("k") ? 2 : 0) - (e.classList.contains("xs") || e.classList.contains("mu") ? 1 : 0) };
    }).sort(function (a, b) { return b.rank - a.rank || a.i - b.i; }).forEach(function (q) {
      var b = q.b, h = Math.min(b.height, b.width), to = null;
      if (q.see) {
        var x0 = clamp(b.left, R.left + 3, R.right - 3 - b.width) - b.left, y0 = clamp(b.top, R.top + 2, R.bottom - 2 - b.height) - b.top;
        if (b.width <= R.width - 6 && Math.abs(x0) <= b.width / 2 && Math.abs(y0) <= h) [0, -.5, .5, -1, 1].some(function (s) {
          var dy = clamp(y0 + s * h, R.top + 2 - b.top, R.bottom - 2 - b.bottom), l = b.left + x0, t = b.top + dy;
          if (used.some(function (u) { return l < u[2] + 2 && l + b.width > u[0] - 2 && t < u[3] && t + b.height > u[1]; })) return false;
          to = [x0, dy]; used.push([l, t, l + b.width, t + b.height]); return true;
        });
      }
      if (!to) q.e.style.visibility = "hidden";
      else if (to[0] || to[1]) q.e.style.translate = (to[0] / m.a).toFixed(2) + "px " + (to[1] / m.a).toFixed(2) + "px";
    });
  }

  // A sémarajzon minden rész egyszerre látszik: a nagyobb felirat egy később rajzolt elem alá csúszhat. Ezért a látszó feliratokat a rajz
  // fölé tesszük, ugyanarra a helyre; a számmal kezdődő kiegészítő adatok (0,69 kV) kis kijelzőn a vezetett nézetre maradnak.
  function lift(svg) {
    if (svg._top || !svg.hasAttribute("data-small")) return;
    var top = svg._top = document.createElementNS("http://www.w3.org/2000/svg", "g"), all = [].slice.call(svg.querySelectorAll("text"));
    svg.appendChild(top);
    var inv = top.getCTM() && top.getCTM().inverse();
    all.forEach(function (e) { e.toggleAttribute("data-more", e.classList.contains("xs") && /^\s*\d/.test(e.textContent)); });
    if (inv) all.filter(function (e) { return e.getBoundingClientRect().width > 0; }).map(function (e) { return [e, inv.multiply(e.getCTM())]; })
      .forEach(function (q) { var m = q[1]; q[0].setAttribute("transform", "matrix(" + [m.a, m.b, m.c, m.d, m.e, m.f].map(function (x) { return +x.toFixed(4); }).join(" ") + ")"); top.appendChild(q[0]); });
  }

  // The guided view and the overview draw the same equipment, pipes and cables.
  function sceneSvg(sc, camera, label, variant) {
    return '<svg class="tr-svg' + (variant ? ' v-' + esc(variant) : '') +
      '" data-k="svg" viewBox="' + camera.join(" ") + '" role="img" aria-label="' + esc(label) + '">' + sc.svg() + '</svg>';
  }

  // ---------------------------------------------------------------- videó (gfdrawfilm.js)
  /* Ugyanaz a rajz és ugyanazok a lépések, a csúszka alapértékével: élő vagy előrejelzett adat nem kerül a videóra.
     name: a technológia neve [magyar, angol]; a nyelvet a hívó állítja be (GFI18n.within), ezért itt minden szöveg újra elkészül. */
  T.reel = function (id, state, name) {
    // sc.film (elhagyható): { skip: a csak az oldalra való (friss adatot mutató) lépések azonosítói, src: a filmre írt forrás }; ilyenkor a nézet neve sem kerül a filmre
    var sc = SC[id], FM = sc.film || {}, variant = sc.film ? sc.variants[0].id : (state && state.variant) || (sc.variants ? sc.variants[0].id : "");
    var nth = sc.steps({ i: 0, v: sc.param.def, variant: variant, paused: false }).map(function (s, i) { return (FM.skip || []).indexOf(s.id) < 0 ? i : -1; }).filter(function (i) { return i >= 0; });
    // az állapot a k. lépésnél: a lépések sorban állítják a csúszkát, mint az oldalon végiglépkedve
    function at(k) { var st = { i: 0, v: sc.param.def, variant: variant, paused: false }, i, to; for (i = 0; i <= k; i++) { st.i = i; to = sc.steps(st)[i].set; if (to != null) st.v = to; } return st; }
    return {
      draw: true,
      story: function () {
        var all = sc.steps(at(-1)), S = nth.map(function (i) { return all[i]; }), n = name ? tr(name[0], name[1]) : S[0].kick, v = (sc.variants || []).filter(function (x) { return x.id === variant; })[0], d = document.createElement("div");
        d.innerHTML = FM.src ? FM.src() : sc.src ? sc.src() : ""; if (sc.film) v = null;
        return { id: "rajz-" + id + (v && sc.variants.length > 1 ? "-" + v.id : ""), title: n, kind: tr("Végigvezetett rajz", "Guided drawing"), says: tr("Így működik", "How it works"), hook: n + tr(": így működik", ": how it works"),
          sub: tr(S.length + " lépésben", "In " + S.length + " steps") + (v && sc.variants.length > 1 ? " · " + tr(v.hu, v.en) : ""), post: S.map(function (s, i) { return (i + 1) + ". " + s.title; }).join("\n"),
          source: tr("Forrás: az EuroPhase saját rajza. ", "Source: EuroPhase’s own drawing. ") + d.textContent };
      },
      stage: function (host, w, h) {
        T.ensureDefs();
        host.innerHTML = '<div class="tr" style="display:block;height:100%;min-height:0;border:0;border-radius:0;background:none">' + sceneSvg(sc, sc.cam.all, "", variant) + "</div>";
        var svg = host.querySelector(".tr-svg"); svg.style.cssText = "position:absolute;left:0;top:0;max-height:none;aspect-ratio:auto;width:" + w + "px;height:" + h + "px";
        return { svg: svg, dark: true, relabel: true, whole: sc.cam.all, shots: nth.map(function (k) { var s = sc.steps(at(k))[k]; return { kick: s.kick, title: s.title, cam: sc.cam[s.cam] }; }),
          show: function (j) {
            var k = j < 0 ? -1 : nth[j], st = at(k), s = k < 0 ? null : sc.steps(st)[k], c = s ? sc.cam[s.cam] : sc.cam.all;
            svg.setAttribute("class", "tr-svg" + (s ? " has-focus" : "") + (variant ? " v-" + variant : "") + (s ? " s" + (k + 1) : ""));
            svg.querySelectorAll("[data-p]").forEach(function (g) { g.classList.toggle("on", !!s && s.on.indexOf(g.getAttribute("data-p")) >= 0); });
            sc.apply(st, { svg: svg }); svg.setAttribute("viewBox", c.join(" ")); sizeOf(svg); textScale(svg, sc, c); settle(svg);
          } };
      }
    };
  };
  function clip(btn, source) { if (root.GF && root.GF.clip) root.GF.clip(btn, ["gfdrawfilm.js"], source); else btn.hidden = true; }

  T.mountOverview = function (host, opt) {
    var sc = SC[opt.scene];
    if (!sc) return;
    T.ensureDefs();
    var st = { i: 0, v: opt.state?.v ?? sc.param.def,
      variant: opt.state?.variant || sc.variants?.[0]?.id || "", paused: true };
    var src = sc.src ? sc.src() : "";
    var parts = [...new Set(sc.steps(st).map(function (step) { return step.kick; }))];
    var legend = '<ol class="tr-overview-parts" aria-label="' + esc(tr("A folyamat elemei", "Process components")) + '">' +
      parts.map(function (part) { return "<li>" + esc(part) + "</li>"; }).join("") + "</ol>";
    host.innerHTML = '<figure class="tr tr-overview paused"><figcaption class="tr-overview-caption"><h3>' +
      esc(opt.label) + '</h3><p class="tr-src">' + src + '</p><button class="tr-btn" data-k="clip" type="button"></button></figcaption><div class="tr-main">' +
      sceneSvg(sc, sc.cam.all, opt.label, st.variant) + '</div>' + legend + '</figure>';
    var svg = host.querySelector(".tr-svg");
    clip(host.querySelector('[data-k="clip"]'), function () { return T.reel(opt.scene, st, opt.name); });
    sc.apply(st, { svg: svg });
    var fit = function () { sizeOf(svg); textScale(svg, sc, sc.cam.all); lift(svg); settle(svg); };
    fit();
    if (root.ResizeObserver) new root.ResizeObserver(fit).observe(svg);
  };

  // ---------------------------------------------------------------- a mount (minden jelenetre közös)
  // opt: { scene:"wind", name: [magyar, angol] a videó címéhez, v, src: string | függvény, state: közös állapotobjektum (a nézetváltás után is megmarad) }
  T.mount = function (host, opt) {
    opt = opt || {};
    var sc = SC[opt.scene || "wind"];
    if (!sc) return null;
    T.ensureDefs();
    var reduce = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var st = opt.state || {};
    if (st.i == null) st.i = 0;
    if (st.v == null) st.v = opt.v != null ? opt.v : sc.param.def;
    if (!st.variant) st.variant = sc.variants ? sc.variants[0].id : "";
    if (st.paused == null) st.paused = reduce;
    var srcOver = opt.src, cam = sc.cam.all.slice(), raf = 0, dead = false, n = 0;
    var $ = function (k) { return host.querySelector('[data-k="' + k + '"]'); };
    function srcHtml() { var s = srcOver != null ? srcOver : sc.src && sc.src(); return typeof s === "function" ? s() : (s || ""); }
    function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function setCam(svg, c) { cam = c; svg.setAttribute("viewBox", c.map(function (x) { return +x.toFixed(1); }).join(" ")); textScale(svg, sc, c); }
    // a feliratok rendezése: megérkezés után, és ha a csúszka változtatott a szövegeken
    var later = 0, flying = false, ro = null;
    function tidy(ms) { clearTimeout(later); later = setTimeout(function () { var svg = $("svg"); if (!dead && !flying && svg && svg.isConnected) settle(svg); }, ms); }
    function flyTo(c, instant) {
      var svg = $("svg"); cancelAnimationFrame(raf);
      flying = false;
      if (instant || reduce) { setCam(svg, c.slice()); settle(svg); return tidy(550); }
      var from = cam.slice(), t0 = performance.now(), dur = 900;
      flying = true; svg.toggleAttribute("data-fly", from.join() !== c.join());
      (function tick(now) { var t = clamp((now - t0) / dur, 0, 1), e = ease(t); setCam(svg, from.map(function (a, i) { return a + (c[i] - a) * e; })); if (t < 1) raf = requestAnimationFrame(tick); else { flying = false; settle(svg); } })(t0);
    }
    function insetsUpdate(all) { (sc.insets || []).forEach(function (o) { var el = host.querySelector('[data-inset="' + o.id + '"]'); if (el && (all || o.dyn)) el.innerHTML = o.html(st); }); }
    function physics() {
      var P = sc.param;
      sc.apply(st, { svg: $("svg") });
      $("vv").textContent = P.fmt(st.v); $("v").value = st.v;
      if ($("svg").hasAttribute("data-small")) tidy(60);
    }
    function render(instant) {
      var S = sc.steps(st), cur = S[st.i], svg = $("svg"), dots = host.querySelectorAll(".tr-dot");
      $("kick").innerHTML = "<b>" + (st.i + 1) + " / " + n + "</b> · " + esc(cur.kick);
      $("title").textContent = cur.title; $("text").innerHTML = cur.text; $("calc").innerHTML = cur.calc;
      $("prev").disabled = st.i === 0; $("next").textContent = st.i === n - 1 ? tr("Elölről ↺", "Start over ↺") : tr("Tovább →", "Next →");
      dots.forEach(function (d, i) { if (i === st.i) d.setAttribute("aria-current", "step"); else d.removeAttribute("aria-current"); });
      svg.setAttribute("class", "tr-svg has-focus" + (st.variant ? " v-" + st.variant : "") + " s" + (st.i + 1));
      svg.querySelectorAll("[data-p]").forEach(function (g) { g.classList.toggle("on", cur.on.indexOf(g.getAttribute("data-p")) >= 0); });
      (sc.insets || []).forEach(function (o) { var el = host.querySelector('[data-inset="' + o.id + '"]'); if (el) el.classList.toggle("on", cur.inset === o.id); });
      flyTo(sc.cam[cur.cam], instant);
    }
    // set: a lépés a saját mondanivalójához állítja a csúszkát (pl. szivattyúzás); a néző utána szabadon mozgathatja
    function go(i) { st.i = ((i % n) + n) % n; var to = sc.steps(st)[st.i].set; if (to != null && to !== st.v) { st.v = to; physics(); insetsUpdate(false); } render(); }
    function build() {
      cancelAnimationFrame(raf);
      var P = sc.param, S0 = sc.steps(st), k;
      n = S0.length; if (st.i >= n) st.i = 0;
      cam = sc.cam.all.slice();
      var variants = sc.variants ? '<div class="tr-seg" role="group" aria-label="' + esc(sc.variantsLabel ? tr(sc.variantsLabel.hu, sc.variantsLabel.en) : tr("Kivitel", "Design")) + '">' + sc.variants.map(function (v) { return '<button type="button" data-d="' + v.id + '" aria-pressed="' + (v.id === st.variant) + '">' + esc(tr(v.hu, v.en)) + '</button>'; }).join("") + '</div>' : "";
      var insets = (sc.insets || []).map(function (o) { return '<div class="tr-inset' + (o.pos === "l" ? " l" : "") + '" data-inset="' + o.id + '"' + (o.w ? ' style="width:' + o.w + 'px"' : "") + '></div>'; }).join("");
      host.innerHTML = '<div class="tr" data-k="root" tabindex="0"><div class="tr-side"><div aria-live="polite"><p class="tr-kick" data-k="kick"></p><h3 class="tr-title" data-k="title"></h3><div class="tr-text" data-k="text"></div></div><div class="tr-calc" data-k="calc"></div>' +
        '<div class="tr-nav"><button class="tr-btn" data-k="prev" type="button">' + tr("← Előző", "← Previous") + '</button><button class="tr-btn pri" data-k="next" type="button"></button><button class="tr-btn" data-k="clip" type="button"></button></div><p class="tr-src" data-k="src"></p></div>' +
        '<div class="tr-main">' + variants +
        sceneSvg(sc, cam, sc.aria(), st.variant) +
        '<div class="tr-dots" data-k="dots" role="group" aria-label="' + esc(tr("Lépések", "Steps")) + '"></div>' + insets +
        '<div class="tr-ctl"><label><span>' + esc(tr(P.hu, P.en)) + '</span><input data-k="v" type="range" min="' + P.min + '" max="' + P.max + '" step="' + P.step + '"></label><b data-k="vv"></b></div>' +
        '<button class="tr-pause" data-k="pause" type="button"></button></div></div>';
      var dots = $("dots");
      for (k = 0; k < n; k++) { var b = document.createElement("button"); b.type = "button"; b.className = "tr-dot"; b.setAttribute("aria-label", tr("Lépés ", "Step ") + (k + 1)); b.dataset.i = k; dots.appendChild(b); }
      $("src").innerHTML = srcHtml();
      var root_ = $("root"); root_.classList.toggle("paused", st.paused);
      var pb = $("pause"), pbLabel = function () { pb.textContent = st.paused ? "▶" : "❚❚"; pb.setAttribute("aria-label", st.paused ? tr("Mozgás indítása", "Start motion") : tr("Mozgás szüneteltetése", "Pause motion")); pb.setAttribute("aria-pressed", String(st.paused)); };
      pbLabel();
      clip($("clip"), function () { return T.reel(opt.scene || "wind", st, opt.name); });
      $("prev").addEventListener("click", function () { go(st.i - 1); });
      $("next").addEventListener("click", function () { go(st.i + 1); });
      dots.addEventListener("click", function (e) { var d = e.target.closest(".tr-dot"); if (d) go(+d.dataset.i); });
      $("v").addEventListener("input", function (e) { st.v = +e.target.value; physics(); $("calc").innerHTML = sc.steps(st)[st.i].calc; insetsUpdate(false); });
      host.querySelectorAll(".tr-seg button").forEach(function (bt) { bt.addEventListener("click", function () { st.variant = bt.dataset.d; host.querySelectorAll(".tr-seg button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === bt)); }); render(); physics(); insetsUpdate(false); }); });
      pb.addEventListener("click", function () { st.paused = !st.paused; root_.classList.toggle("paused", st.paused); pbLabel(); physics(); });
      root_.addEventListener("keydown", function (e) { if (e.target.matches("input")) return; if (e.key === "ArrowRight") { go(st.i + 1); e.preventDefault(); } if (e.key === "ArrowLeft") { go(st.i - 1); e.preventDefault(); } });
      insetsUpdate(true); physics(); render(true);
      if (ro) ro.disconnect();
      if (root.ResizeObserver) { ro = new root.ResizeObserver(function () { var svg = $("svg"); if (!svg) return; sizeOf(svg); textScale(svg, sc, cam); if (!flying) settle(svg); }); ro.observe($("svg")); }
    }
    function onLang() { if (dead) return; if (!host.isConnected) return destroy(); build(); }
    function destroy() { dead = true; cancelAnimationFrame(raf); clearTimeout(later); if (ro) ro.disconnect(); document.removeEventListener("gf-language", onLang); }
    document.addEventListener("gf-language", onLang);
    build();
    return {
      go: go, destroy: destroy, state: st,
      set: function (v) { st.v = clamp(+v, sc.param.min, sc.param.max); physics(); $("calc").innerHTML = sc.steps(st)[st.i].calc; insetsUpdate(false); },
      src: function (s) { srcOver = s; var e = $("src"); if (e) e.innerHTML = srcHtml(); }
    };
  };
})(typeof window !== "undefined" ? window : globalThis);
