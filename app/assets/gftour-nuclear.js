/* GridFlow – vezetett jelenet: atomerőmű (nyomottvizes blokk, VVER-440 típusú elv), a GFTour nyilvántartásába regisztrálva.
   Guided scene: nuclear power plant (pressurised-water unit, VVER-440 type principle), registered in the GFTour scene registry. HU/EN.
   A számolás tiszta függvény (GFTour.nuclearPhysics); a rajz és az értékek szemléltetők, nem egy konkrét erőmű adatai. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika (példagép: 1485 MW hő, 34 % bruttó hatásfok; a meglévő részletes sémával egyező nagyságrend)
  var PTH0 = 1485, ETA = 0.34, PMIN = 30, MFLOW = 8800, CPW = 5300, TCOLD = 267, TSAT = 328, DH = 1830, QW = 25, TRIVER = 14, RHO = 1000, CW = 4186;
  var EFISS = 3.204e-11, NA = 6.022e23, MU235 = 0.235, DECAY0 = 0.065, DECAY1H = 0.015, DECAY1D = 0.004;
  T.nuclearPhysics = function (pct) {
    pct = clamp(+pct, 0, 100);
    var off = pct < PMIN, th = off ? 0 : PTH0 * pct / 100, el = ETA * th, waste = th - el;
    var fiss = th * 1e6 / EFISS;                                                      // hasadás / s
    return {
      pct: pct, off: off, th: th, el: el, waste: waste,
      fiss: fiss, kgDay: fiss * 86400 / NA * MU235,                                   // elhasadó hasadóanyag, kg/nap
      dTcore: th * 1e6 / (MFLOW * CPW), tHot: TCOLD + th * 1e6 / (MFLOW * CPW), tCold: TCOLD, margin: TSAT - (TCOLD + th * 1e6 / (MFLOW * CPW)),
      steam: th * 1e3 / DH,                                                           // kg/s
      dTcond: waste * 1e6 / (RHO * CW * QW), rpm: off ? 0 : 3000, f: off ? 0 : 50,
      decay0: DECAY0 * (off ? PTH0 * 0.3 : th), decay1h: DECAY1H * (off ? PTH0 * 0.3 : th), decay1d: DECAY1D * (off ? PTH0 * 0.3 : th)
    };
  };
  function sci(x) {                                                                   // 4,6 · 10¹⁹ alakú szöveg, a nyelv számformátumával
    if (!(x > 0)) return "0";
    var e = Math.floor(Math.log10(x)), m = x / Math.pow(10, e);
    return nf(m, 1) + " · 10<sup>" + e + "</sup>";
  }

  // ---------------------------------------------------------------- a rajz (viewBox 1000 × 620; balra a hermetikus tér, jobbra a turbinacsarnok, lent a folyó)
  var TY = 250;                                                                       // a turbina tengelyének magassága
  function blades(xs, hh, off, cy, k) {
    return xs.map(function (x, i) {
      var r = hh(x) - off, ph = -((i * k + 0.2) % 1);
      return '<g class="bs" style="--ph:' + ph.toFixed(2) + ";transform-origin:" + x + "px " + cy + 'px"><path class="ln bl" d="M' + x + " " + (cy - r).toFixed(1) + " V" + (cy + r).toFixed(1) + '"/></g>';
    }).join("");
  }
  function nucSvg() {
    var s = "";
    s += '<rect class="ground" x="-400" y="500" width="1800" height="400"/><path class="ln thin" d="M-400 500 H1400"/>';
    // folyó
    s += '<g data-p="river"><rect class="wtr" x="480" y="500" width="460" height="80"/><path class="ln thin" d="M480 500 H940"/><path class="air cw slow" d="M490 540 H930"/><text x="928" y="570" class="mu" text-anchor="end">' + tr("folyó", "river") + '</text></g>';
    // hermetikus tér
    s += '<g data-p="cont"><path class="w o" d="M60 500 V170 Q60 120 130 120 H370 Q440 120 440 170 V500 Z"/><text x="250" y="142" class="mu" text-anchor="middle">' + tr("hermetikus tér", "containment") + '</text></g>';
    // térfogatkiegyenlítő
    s += '<g data-p="prz"><rect class="w" x="214" y="222" width="30" height="84" rx="10"/><path class="ln thin" d="M214 272 H244"/><path class="ln m" d="M220 290 H238"/><path class="ln thin" d="M229 306 V330"/>' +
      '<text x="229" y="212" class="mu" text-anchor="middle">' + tr("térfogatkiegyenlítő", "pressuriser") + '</text></g>';
    // gőzfejlesztő (fekvő hengeres)
    s += '<g data-p="sg"><rect class="w" x="266" y="320" width="140" height="60" rx="28"/><path class="ln thin" d="M284 336 H388 M280 346 H392 M280 356 H392 M284 366 H388"/><path class="ln thin" d="M276 340 H396" stroke-dasharray="3 4"/>' +
      '<text x="336" y="402" class="mu" text-anchor="middle">' + tr("gőzfejlesztő", "steam generator") + '</text></g>';
    // reaktortartály, zóna, szabályozó kazetták
    s += '<g data-p="rpv"><rect class="w" x="110" y="296" width="60" height="174" rx="14"/><text x="140" y="490" class="mu" text-anchor="middle">' + tr("reaktor", "reactor") + '</text></g>';
    s += '<g data-p="core"><rect class="glow" x="120" y="358" width="40" height="88" rx="3"/><path class="ln" d="M126 364 V440 M133 364 V440 M140 364 V440 M147 364 V440 M154 364 V440"/></g>';
    s += '<g data-p="ctrl"><rect class="w t" x="118" y="258" width="8" height="18" rx="2"/><rect class="w t" x="136" y="258" width="8" height="18" rx="2"/><rect class="w t" x="154" y="258" width="8" height="18" rx="2"/>' +
      '<path class="ln m" d="M122 276 V352 M140 276 V352 M158 276 V352"/><text x="140" y="248" class="mu" text-anchor="middle">' + tr("szabályozó kazetták", "control assemblies") + '</text></g>';
    // primer kör: forró ág, hideg ág, főkeringtető szivattyú
    s += '<g data-p="loop"><path class="ln thin" d="M170 330 H236 V350 H266"/><path class="air hot" d="M170 330 H236 V350 H266"/>' +
      '<path class="ln thin" d="M406 350 H424 V440 H380 M344 440 H170"/><path class="air wat" d="M406 350 H424 V440 H380 M344 440 H170"/>' +
      '<text x="203" y="322" class="mu" text-anchor="middle">' + tr("forró ág", "hot leg") + '</text><text x="258" y="432" class="mu" text-anchor="middle">' + tr("hideg ág", "cold leg") + '</text></g>';
    s += '<g data-p="pump"><circle class="w m" cx="362" cy="440" r="15"/><path class="ln" d="M354 432 L372 440 L354 448 Z"/><text x="362" y="470" class="mu" text-anchor="middle">' + tr("főkeringtető szivattyú", "main coolant pump") + '</text></g>';
    // szekunder kör: főgőz és tápvíz
    s += '<g data-p="steam"><path class="ln thin" d="M340 320 V250 H540"/><path class="air stm" d="M340 320 V250 H540"/><text x="462" y="242" class="mu" text-anchor="middle">' + tr("főgőz", "main steam") + '</text></g>';
    s += '<g data-p="feed"><path class="ln thin" d="M560 410 H480 V276 H392 V320"/><path class="air wat" d="M560 410 H480 V276 H392 V320"/><circle class="w t" cx="520" cy="410" r="9"/><path class="ln" d="M515 405 L525 410 L515 415"/>' +
      '<text x="436" y="296" class="mu" text-anchor="middle">' + tr("tápvíz", "feed water") + '</text></g>';
    // turbina és generátor
    s += '<g data-p="turb"><path class="w" d="M540 232 V268 L700 302 V198 Z"/><g class="rot">' +
      blades([562, 590, 618, 646, 674], function (x) { return 18 + 0.2125 * (x - 540); }, 4, TY, 0.31) + '</g><path class="ln m" d="M540 250 H712"/>' +
      '<text x="620" y="190" class="mu" text-anchor="middle">' + tr("gőzturbina", "steam turbine") + '</text></g>';
    s += '<g data-p="gen" class="e"><rect class="w" x="712" y="214" width="70" height="72" rx="4"/><g class="rot"><path class="pole" d="M722 232 H772 M722 250 H772 M722 268 H772"/></g>' +
      '<text x="747" y="204" class="mu" text-anchor="middle">' + tr("generátor", "generator") + '</text></g>';
    s += '<g data-p="trafo" class="e"><circle class="w" cx="840" cy="238" r="14"/><circle class="w" cx="840" cy="256" r="14"/><path class="elb" d="M782 250 H826"/><path class="el" d="M782 250 H826"/>' +
      '<text x="840" y="212" class="mu" text-anchor="middle">' + tr("transzformátor", "transformer") + '</text></g>';
    s += '<g data-p="grid"><path class="elb" d="M854 247 H866 V324 H880"/><path class="el" d="M854 247 H866 V324 H880"/><path class="w t" d="M890 500 L900 312 H908 L918 500"/><path class="ln" d="M876 324 H932 M882 348 H926 M892 480 L906 354 M912 480 L898 354"/>' +
      '<text x="904" y="300" class="mu" text-anchor="middle">' + tr("hálózat", "grid") + '</text></g>';
    // kondenzátor és hűtővíz
    s += '<g data-p="cond"><path class="w t" d="M620 286 L700 302 V380 H620 Z"/><path class="ln thin" d="M660 300 V382"/><path class="air stm" d="M660 300 V382"/>' +
      '<rect class="w" x="560" y="380" width="180" height="60" rx="3"/><path class="ln thin" d="M572 406 H728 M572 416 H728 M572 426 H728"/><text x="650" y="398" class="mu" text-anchor="middle">' + tr("kondenzátor", "condenser") + '</text></g>';
    s += '<g data-p="cw"><path class="ln thin" d="M560 560 V470 H600 V440"/><path class="air cw" d="M560 560 V470 H600 V440"/><circle class="w t" cx="580" cy="470" r="8"/>' +
      '<path class="ln thin" d="M690 440 V470 H850 V560"/><path class="air cw" d="M690 440 V470 H850 V560"/><text x="770" y="464" class="mu" text-anchor="middle">' + tr("hűtővíz", "cooling water") + '</text></g>';
    // dízelgenerátor és a biztonsági ellátás
    s += '<g data-p="safe" class="e"><rect class="w" x="452" y="452" width="60" height="46" rx="4"/><path class="ln thin" d="M462 475 H502"/><path class="ln thin" d="M470 462 V488 M482 462 V488 M494 462 V488"/>' +
      '<path class="elb" d="M452 474 H362 V456"/><path class="el" d="M452 474 H362 V456"/><text x="482" y="446" class="mu" text-anchor="middle">' + tr("dízelgenerátor", "diesel generator") + '</text></g>';
    s += '<g data-p="dim"><text x="500" y="604" text-anchor="middle" class="mu xs">' + tr("A rajz nem méretarányos; egy primer hurok és egy turbógenerátor látható.", "Not to scale; one primary loop and one turbine-generator are shown.") + '</text></g>';
    return s;
  }

  // az aspektus minden kameránál 880 : 546 (≈ 1,612)
  var CAM = {
    all: [40, 64, 900, 558], rpv: [20, 236, 420, 261], loop: [40, 230, 420, 261], prz: [110, 190, 300, 186], sg: [240, 230, 300, 186],
    turb: [430, 170, 540, 335], cond: [330, 300, 640, 397]
  };

  // ---------------------------------------------------------------- a lépések, magyarul és angolul
  function steps(st) {
    var p = T.nuclearPhysics(st.v), off = p.off, pct = nf(p.pct, 0), rpmU = tr("1/min", "rpm");
    var low = tr("A blokk áll: a reaktor hőteljesítménye a legkisebb üzemi érték (" + PMIN + " %) alatt van.", "The unit is stopped: the reactor thermal power is below the minimum operating value (" + PMIN + " %).");
    var mw = function (x) { return nf(x, 0) + " MW"; };
    return [
      { id: "cycle", cam: "all", on: ["dim", "river", "cont", "prz", "sg", "rpv", "core", "ctrl", "loop", "pump", "steam", "feed", "turb", "gen", "trafo", "grid", "cond", "cw"],
        title: tr("Három kör választja el a reaktort a folyótól", "Three circuits separate the reactor from the river"), kick: tr("A nyomottvizes blokk", "The pressurised-water unit"),
        text: tr("<p>A reaktorban az urán hasadása hőt termel. Ezt a hőt a <b>primer kör</b> nagy nyomású vize viszi a gőzfejlesztőbe, ahol a <b>szekunder kör</b> vizét gőzzé forralja. A gőz a turbinát forgatja, majd a kondenzátorban lecsapódik; a lecsapódáskor felszabaduló hőt a <b>hűtővíz</b> a folyóba viszi.</p><p>A radioaktív primer víz nem jut ki a hermetikus térből: a körök csak hőt adnak át egymásnak, anyagot nem.</p>",
          "<p>In the reactor, the fission of uranium produces heat. The high-pressure water of the <b>primary circuit</b> carries this heat to the steam generator, where it boils the water of the <b>secondary circuit</b> into steam. The steam turns the turbine and then condenses in the condenser; the heat released on condensation is carried by the <b>cooling water</b> to the river.</p><p>The radioactive primary water does not leave the containment: the circuits only pass heat to each other, not material.</p>"),
        calc: off ? low : tr("A reaktor hőteljesítménye most <b>" + mw(p.th) + "</b> (a névleges " + PTH0 + " MW " + pct + " %-a), a blokk bruttó villamos teljesítménye <b>" + mw(p.el) + "</b>: a hatásfok kb. <b>" + nf(100 * ETA, 0) + " %</b>.<small>P_el = η · P_th. A maradék " + mw(p.waste) + " hulladékhő a kondenzátorban távozik. Példagép, szemléltető.</small>",
          "The reactor thermal power is now <b>" + mw(p.th) + "</b> (" + pct + " % of the rated " + PTH0 + " MW), the gross electrical power of the unit <b>" + mw(p.el) + "</b>: the efficiency is about <b>" + nf(100 * ETA, 0) + " %</b>.<small>P_el = η · P_th. The remaining " + mw(p.waste) + " of waste heat leaves in the condenser. Illustrative example machine.</small>") },
      { id: "rpv", cam: "rpv", on: ["rpv", "core", "ctrl", "cont"],
        title: tr("A hasadás hőt termel", "Fission produces heat"), kick: tr("Reaktor és zóna", "Reactor and core"),
        text: tr("<p>A <b>zónában</b> az urán-dioxid üzemanyagpálcákat kazettákba kötegelik. Az urán-235 atommagját a lassú neutron széthasítja; a hasadás hőt és újabb neutronokat ad, így <b>láncreakció</b> alakul ki. A víz egyszerre <b>lassítja</b> a neutronokat (moderátor) és <b>viszi a hőt</b> (hűtőközeg).</p><p>A <b>szabályozó kazetták</b> neutronelnyelő anyagot tartalmaznak: beengedésükkel a reakció lassul, gyorsleállításkor mind egyszerre beesik. A lassú szabályozást a vízbe oldott bórsav adja.</p>",
          "<p>In the <b>core</b>, fuel rods of uranium dioxide are bundled into assemblies. A slow neutron splits the nucleus of uranium-235; fission gives heat and further neutrons, so a <b>chain reaction</b> arises. The water at the same time <b>slows down</b> the neutrons (moderator) and <b>carries the heat away</b> (coolant).</p><p>The <b>control assemblies</b> contain a neutron-absorbing material: inserting them slows the reaction, and in a scram they all drop in at once. Slow control is provided by boric acid dissolved in the water.</p>"),
        calc: off ? low : tr("Egy hasadás kb. 200 MeV energiát ad: ez másodpercenként <b>" + sci(p.fiss) + "</b> hasadás, naponta kb. <b>" + nf(p.kgDay, 1) + " kg</b> elhasadó anyag.<small>N = P_th / E; E ≈ 200 MeV ≈ 3,2 · 10<sup>−11</sup> J; a tömeg a hasadó atommagok számából (M ≈ 235 g/mol). Nagyságrend, szemléltető.</small>",
          "One fission gives about 200 MeV of energy: that is <b>" + sci(p.fiss) + "</b> fissions per second and about <b>" + nf(p.kgDay, 1) + " kg</b> of fissioned material per day.<small>N = P_th / E; E ≈ 200 MeV ≈ 3.2 · 10<sup>−11</sup> J; the mass follows from the number of fissioned nuclei (M ≈ 235 g/mol). Order of magnitude, illustrative.</small>") },
      { id: "loop", cam: "loop", on: ["loop", "pump", "rpv", "sg", "cont"],
        title: tr("A primer kör viszi a hőt", "The primary circuit carries the heat"), kick: tr("Primer kör és főkeringtető szivattyú", "Primary circuit and main coolant pump"),
        text: tr("<p>A <b>főkeringtető szivattyú</b> a primer vizet a zónán át a <b>forró ágon</b> a gőzfejlesztőbe, onnan a <b>hideg ágon</b> vissza a reaktorba nyomja. A víz nagy nyomáson (itt kb. 12,5 MPa) van, ezért <b>nem forr fel</b>, pedig a zónából kb. 300 °C-on lép ki: ilyen nyomáson a telítési hőmérséklet kb. " + TSAT + " °C.</p><p>A keringetés a zóna hűtésének alapja. A szivattyúk állandó fordulaton járnak, a hőteljesítményt a víz felmelegedése követi.</p>",
          "<p>The <b>main coolant pump</b> drives the primary water through the core, along the <b>hot leg</b> to the steam generator, and from there along the <b>cold leg</b> back to the reactor. The water is at high pressure (here about 12.5 MPa), so it does <b>not boil</b>, although it leaves the core at about 300 °C: at this pressure the saturation temperature is about " + TSAT + " °C.</p><p>Circulation is the basis of cooling the core. The pumps run at constant speed, and the warming of the water follows the thermal power.</p>"),
        calc: off ? low : tr("A primer víz árama <b>" + nf(MFLOW, 0) + " kg/s</b>, a zónán <b>" + nf(p.dTcore, 1) + " K</b>-nel melegszik: a hideg ág " + TCOLD + " °C, a forró ág <b>" + nf(p.tHot, 0) + " °C</b>.<small>ΔT = P_th / (ṁ · c); c ≈ 5,3 kJ/(kg·K). Állandó áramlás, a hideg ág hőmérsékletét állandónak vesszük. Szemléltető.</small>",
          "The primary water flows at <b>" + nf(MFLOW, 0) + " kg/s</b> and warms by <b>" + nf(p.dTcore, 1) + " K</b> in the core: the cold leg is at " + TCOLD + " °C, the hot leg at <b>" + nf(p.tHot, 0) + " °C</b>.<small>ΔT = P_th / (ṁ · c); c ≈ 5.3 kJ/(kg·K). Constant flow; the cold-leg temperature is taken as constant. Illustrative.</small>") },
      { id: "prz", cam: "prz", on: ["prz", "loop", "rpv", "sg", "cont"],
        title: tr("A térfogatkiegyenlítő tartja a nyomást", "The pressuriser holds the pressure"), kick: tr("Térfogatkiegyenlítő", "Pressuriser"),
        text: tr("<p>A <b>térfogatkiegyenlítő</b> a forró ághoz kapcsolódó tartály, felül gőzpárnával, alul vízzel. Ha a primer nyomás csökken, <b>fűtőszálak</b> gőzt fejlesztenek; ha nő, a hideg ágból érkező víz <b>befecskendezése</b> lehűti a gőzpárnát. Így tartja a nyomást, és a víz hőtágulását is felveszi.</p><p>A nyomás mindig a telítési nyomás fölött marad, ezért a primer víz nem forrhat fel a zónában.</p>",
          "<p>The <b>pressuriser</b> is a tank connected to the hot leg, with a steam cushion on top and water below. If the primary pressure falls, <b>heaters</b> generate steam; if it rises, <b>spraying</b> in water from the cold leg cools the steam cushion. This is how it holds the pressure, and it also takes up the thermal expansion of the water.</p><p>The pressure always stays above the saturation pressure, so the primary water cannot boil in the core.</p>"),
        calc: off ? low : tr("A forró ág <b>" + nf(p.tHot, 0) + " °C</b>, a telítési hőmérséklet kb. <b>" + TSAT + " °C</b>: a tartalék <b>" + nf(p.margin, 0) + " K</b>.<small>12,5 MPa-on t_telítési ≈ " + TSAT + " °C. Szemléltető érték.</small>",
          "The hot leg is at <b>" + nf(p.tHot, 0) + " °C</b>, the saturation temperature is about <b>" + TSAT + " °C</b>: the margin is <b>" + nf(p.margin, 0) + " K</b>.<small>At 12.5 MPa, t_sat ≈ " + TSAT + " °C. Illustrative value.</small>") },
      { id: "sg", cam: "sg", on: ["sg", "steam", "feed", "loop", "cont"],
        title: tr("A gőzfejlesztő gőzt termel", "The steam generator makes steam"), kick: tr("Gőzfejlesztő", "Steam generator"),
        text: tr("<p>A <b>gőzfejlesztőben</b> a forró primer víz csöveken áramlik, a csöveken kívül a szekunder víz forr. A csőfal választja el a két kört: <b>hő átmegy, anyag nem</b>. A szekunder oldalon kisebb a nyomás (itt kb. 4,6 MPa), ezért a víz már 260 °C körül gőzzé válik. A telített gőz a főgőzvezetéken a turbinához megy, a tápvizet szivattyú viszi vissza.</p><p>A csövek a primer és a szekunder kör közötti határ, ezért épségüket rendszeresen ellenőrzik.</p>",
          "<p>In the <b>steam generator</b>, the hot primary water flows inside tubes, and the secondary water boils on the outside. The tube wall separates the two circuits: <b>heat passes through, material does not</b>. The pressure on the secondary side is lower (here about 4.6 MPa), so the water turns to steam at around 260 °C. The saturated steam goes to the turbine through the main steam line, and a pump brings the feed water back.</p><p>The tubes form the boundary between the primary and the secondary circuit, so their integrity is checked regularly.</p>"),
        calc: off ? low : tr("A gőzfejlesztők együtt <b>" + nf(p.steam, 0) + " kg/s</b> gőzt adnak (kb. " + nf(p.steam * 3.6, 0) + " t/h).<small>ṁ = P_th / Δh; Δh ≈ " + nf(DH, 0) + " kJ/kg (225 °C-os tápvízből 4,6 MPa-os telített gőz). Szemléltető.</small>",
          "The steam generators together deliver <b>" + nf(p.steam, 0) + " kg/s</b> of steam (about " + nf(p.steam * 3.6, 0) + " t/h).<small>ṁ = P_th / Δh; Δh ≈ " + nf(DH, 0) + " kJ/kg (saturated steam at 4.6 MPa from feed water at 225 °C). Illustrative.</small>") },
      { id: "turb", cam: "turb", on: ["steam", "turb", "gen", "trafo", "grid"],
        title: tr("A gőz forgatja a turbinát", "The steam turns the turbine"), kick: tr("Turbógenerátor és hálózat", "Turbine-generator and grid"),
        text: tr("<p>A telített gőz a turbinán kitágul és forgatja a tengelyt. Az atomerőművi gőz <b>kisebb nyomású és hőmérsékletű</b>, mint a hagyományos erőműben, ezért kisebb a hatásfok (kb. 32–34 %). A nagynyomású rész után a gőzt <b>szeparátor-túlhevítőben</b> megszárítják és újra felmelegítik, hogy a vízcseppek ne koptassák a kisnyomású lapátokat.</p><p>A generátor 50 Hz-hez 3000 1/min fordulaton forog; a transzformátor a hálózat feszültségére emeli a villamos energiát.</p>",
          "<p>The saturated steam expands in the turbine and turns the shaft. Nuclear steam is at a <b>lower pressure and temperature</b> than in a conventional plant, so the efficiency is lower (about 32–34 %). After the high-pressure section the steam is dried and reheated in a <b>moisture separator-reheater</b>, so that water droplets do not erode the low-pressure blades.</p><p>The generator turns at 3000 rpm for 50 Hz; the transformer raises the electrical energy to the grid voltage.</p>"),
        calc: off ? low : tr("A turbógenerátor bruttó teljesítménye <b>" + mw(p.el) + "</b> (η = " + nf(100 * ETA, 0) + " %). Fordulat: <b>" + nf(p.rpm, 0) + " " + rpmU + "</b>, f = <b>" + nf(p.f, 0) + " Hz</b>.<small>η = P_el / P_th. Egy VVER-440 blokknak két turbógenerátora van; a rajzon egy látható, a teljesítmény a blokk egészére vonatkozik.</small>",
          "The gross power of the turbine-generator is <b>" + mw(p.el) + "</b> (η = " + nf(100 * ETA, 0) + " %). Speed: <b>" + nf(p.rpm, 0) + " " + rpmU + "</b>, f = <b>" + nf(p.f, 0) + " Hz</b>.<small>η = P_el / P_th. A VVER-440 unit has two turbine-generators; one is shown in the drawing, and the power refers to the whole unit.</small>") },
      { id: "cond", cam: "cond", on: ["cond", "cw", "river", "feed", "turb"], inset: "temp",
        title: tr("A hulladékhő a folyóba megy", "The waste heat goes to the river"), kick: tr("Kondenzátor és hűtővíz", "Condenser and cooling water"),
        text: tr("<p>A kisnyomású turbinából távozó gőz a <b>kondenzátorban</b> lecsapódik. A kondenzátort a folyóból kivett <b>hűtővíz</b> hűti, és a lecsapódás vákuumot hoz létre (kb. 30 °C-os telítési hőmérséklet). A bevitt hő kb. kétharmada itt távozik hulladékhőként.</p><p>A hűtővíz felmelegedve visszatér a folyóba; a hőterhelését hatósági előírások korlátozzák. Hűtőtoronnyal a folyó terhelése kisebb.</p>",
          "<p>The steam leaving the low-pressure turbine <b>condenses</b> in the condenser. The condenser is cooled by <b>cooling water</b> taken from the river, and the condensation creates a vacuum (a saturation temperature of about 30 °C). About two thirds of the heat input leaves here as waste heat.</p><p>The cooling water returns to the river warmed up; its heat load is limited by regulation. With a cooling tower the load on the river is smaller.</p>"),
        calc: off ? low : tr("A kondenzátor <b>" + mw(p.waste) + "</b> hulladékhőt ad át, a hűtővíz (" + QW + " m³/s) <b>" + nf(p.dTcond, 1) + " K</b>-nel melegszik: a kivezetés kb. <b>" + nf(TRIVER + p.dTcond, 1) + " °C</b>, ha a kivételnél " + TRIVER + " °C.<small>ΔT = Q / (ρ · c · V̇); ρ = 1000 kg/m³, c = 4186 J/(kg·K). A kivezetés hőmérséklete az átkeveredés előtti érték.</small>",
          "The condenser passes <b>" + mw(p.waste) + "</b> of waste heat on; the cooling water (" + QW + " m³/s) warms by <b>" + nf(p.dTcond, 1) + " K</b>: the discharge is at about <b>" + nf(TRIVER + p.dTcond, 1) + " °C</b> if the intake is at " + TRIVER + " °C.<small>ΔT = Q / (ρ · c · V̇); ρ = 1000 kg/m³, c = 4186 J/(kg·K). The discharge temperature is the value before mixing.</small>") },
      { id: "safe", cam: "all", on: ["cont", "rpv", "core", "ctrl", "loop", "pump", "safe", "prz"],
        title: tr("A leállított reaktort is hűteni kell", "A shut-down reactor must still be cooled"), kick: tr("Biztonság és maradékhő", "Safety and decay heat"),
        text: tr("<p>A reaktor leállítása (a szabályozó kazetták beesése) a láncreakciót másodpercek alatt megállítja, de a hasadási termékek bomlása tovább termel hőt: ez a <b>maradékhő</b>. Ezért a leállított zónát is hosszan hűteni kell, akkor is, ha a keringetés vagy a külső villamos ellátás kiesik.</p><p>A biztonságot több gát és redundáns rendszer adja: az üzemanyag-burkolat, a primer kör, a <b>hermetikus tér</b>, a zónahűtő rendszerek és a <b>dízelgenerátorok</b>, amelyek a hálózat kiesésekor villamos energiát adnak a biztonsági rendszereknek.</p>",
          "<p>Shutting down the reactor (dropping the control assemblies) stops the chain reaction within seconds, but the decay of the fission products keeps producing heat: this is the <b>decay heat</b>. A shut-down core therefore has to be cooled for a long time, even if the circulation or the external electricity supply is lost.</p><p>Safety rests on several barriers and redundant systems: the fuel cladding, the primary circuit, the <b>containment</b>, the core cooling systems and the <b>diesel generators</b>, which supply the safety systems with electricity when the grid is lost.</p>"),
        calc: off ? tr("A blokk áll, de a leállított reaktor maradékhője még hűtést igényel: közvetlenül a leállítás után a hőteljesítmény kb. " + nf(100 * DECAY0, 1) + " %-a, egy nap múlva kb. " + nf(100 * DECAY1D, 1) + " %-a.", "The unit is stopped, but the decay heat of the shut-down reactor still needs cooling: right after shutdown it is about " + nf(100 * DECAY0, 1) + " % of the thermal power, after one day about " + nf(100 * DECAY1D, 1) + " %.")
          : tr("Ha a reaktort most leállítanák, a maradékhő közvetlenül utána kb. <b>" + mw(p.decay0) + "</b> lenne, egy óra múlva kb. <b>" + mw(p.decay1h) + "</b>, egy nap múlva kb. <b>" + mw(p.decay1d) + "</b>.<small>Becslés a leállítás előtti hőteljesítményből: kb. " + nf(100 * DECAY0, 1) + " % → " + nf(100 * DECAY1H, 1) + " % → " + nf(100 * DECAY1D, 1) + " %; hosszú üzem után érvényes nagyságrend.</small>",
            "If the reactor were shut down now, the decay heat right afterwards would be about <b>" + mw(p.decay0) + "</b>, after one hour about <b>" + mw(p.decay1h) + "</b>, after one day about <b>" + mw(p.decay1d) + "</b>.<small>Estimated from the thermal power before shutdown: about " + nf(100 * DECAY0, 1) + " % → " + nf(100 * DECAY1H, 1) + " % → " + nf(100 * DECAY1D, 1) + " %; an order of magnitude valid after long operation.</small>") }
    ];
  }

  // A hőmérséklet-lépcső a három körben (a kis ablak)
  function tempInset(st) {
    var p = T.nuclearPhysics(st.v), rows = [
      [tr("primer forró ág", "primary hot leg"), p.tHot, "#ff9f6b"], [tr("primer hideg ág", "primary cold leg"), TCOLD, "#5aa8ff"], [tr("gőz (szekunder)", "steam (secondary)"), 260, "#e9f1ee"],
      [tr("kondenzátor", "condenser"), 30, "#4fd1c5"], [tr("hűtővíz ki", "cooling water out"), TRIVER + p.dTcond, "#4fd1c5"], [tr("hűtővíz be", "cooling water in"), TRIVER, "#4fd1c5"]
    ], s = "";
    rows.forEach(function (r, i) {
      var y = 4 + i * 21, w = 130 * clamp(r[1], 0, 330) / 330;
      s += '<text x="0" y="' + (y + 11) + '" fill="#a3b6b1" font-size="10" font-family="inherit">' + r[0] + '</text><rect x="92" y="' + y + '" width="' + w.toFixed(1) + '" height="14" rx="3" fill="' + r[2] + '" opacity=".75"/>' +
        '<text x="' + (92 + w + 4).toFixed(1) + '" y="' + (y + 11) + '" fill="#e9f1ee" font-size="10" font-family="inherit">' + nf(r[1], 0) + " °C</text>";
    });
    return "<h4>" + tr("Hőmérséklet-lépcső a körökben (szemléltető)", "Temperature steps through the circuits (illustrative)") + '</h4><svg viewBox="0 0 262 134">' + s + "</svg>";
  }

  // a hőteljesítmény hajtja a zóna izzását, a turbina és a generátor forgását, a közegáramok sebességét; a minimum alatt a blokk áll
  function apply(st, c) {
    var p = T.nuclearPhysics(st.v), svg = c.svg, q = p.th / PTH0;
    svg.querySelectorAll(".rot").forEach(function (g) { g.classList.toggle("still", p.off); });
    svg.style.setProperty("--rs", "0.5s");
    svg.style.setProperty("--ad", (p.off ? 0 : clamp(3.4 - 1.6 * q, 1.6, 3.4)).toFixed(2) + "s");
    svg.style.setProperty("--fl", p.off ? "0.12" : (0.45 + 0.55 * q).toFixed(2));
    svg.querySelectorAll(".air, .el").forEach(function (e) { e.style.animationPlayState = p.off || st.paused ? "paused" : ""; });
  }

  T.register("nuclear", {
    camBase: 880, cam: CAM, svg: nucSvg, steps: steps, apply: apply,
    param: { min: 0, max: 100, step: 5, def: 80, hu: "Hőteljesítmény", en: "Thermal power", fmt: function (v) { return nf(v, 0) + " %"; } },
    insets: [{ id: "temp", pos: "l", w: 250, dyn: true, html: tempInset }],
    aria: function () { return tr("Nyomottvizes atomerőmű animált rajza, lépésenként nagyítva", "Animated drawing of a pressurised-water nuclear power plant, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagép: nyomottvizes blokk, " + PTH0 + " MW hőteljesítmény, " + nf(100 * ETA, 0) + " % bruttó hatásfok; nem egy konkrét erőmű adata.", "Illustrative example machine: pressurised-water unit, " + PTH0 + " MW thermal power, " + nf(100 * ETA, 0) + " % gross efficiency; not data of a specific plant."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
