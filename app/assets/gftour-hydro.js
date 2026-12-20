/* GridFlow – vezetett jelenet: vízerőmű (kis esésű, Kaplan-turbinás folyami erőmű, egy turbinaegység), a GFTour nyilvántartásába regisztrálva.
   Guided scene: low-head Kaplan run-of-river hydropower plant (one turbine unit), registered in the GFTour scene registry. HU/EN.
   A fizika tiszta függvény (GFTour.hydroPhysics); a rajz szemléltető, nem egy konkrét erőmű adata. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika (példagép: H = 9 m, η = 0,90, névleges hozam 110 m³/s, 6 m-es járókerék, 80 pólus, 50 Hz)
  var RHO = 1000, G = 9.81, H0 = 9, ETA = 0.9, QMAX = 110, QMIN = 15, D = 6, NSYN = 75, POLEPAIRS = 40, UG = 6.3, UN = 120, COSF = 0.9;
  T.hydroPhysics = function (Q, H, eta) {
    Q = Math.max(0, +Q); H = H == null ? H0 : H; eta = eta == null ? ETA : eta;
    var off = Q < QMIN, hyd = RHO * G * Q * H / 1e6, el = off ? 0 : eta * hyd, q = clamp(Q / QMAX, 0, 1);
    var rpm = off ? 0 : NSYN, tip = Math.PI * D * rpm / 60;
    return { hyd: hyd, el: el, loss: off ? hyd : hyd - el, q: q, off: off, rpm: rpm, tip: tip, f: POLEPAIRS * rpm / 60,
      eKJ: RHO * G * H / 1e3, eKWh: RHO * G * H / 3.6e6, iG: el * 1e6 / (Math.sqrt(3) * UG * 1e3 * COSF), iN: el * 1e6 / (Math.sqrt(3) * UN * 1e3 * COSF), H: H, eta: eta };
  };

  // ---------------------------------------------------------------- a rajz (viewBox 1000 × 620, metszet: balról a felvíz, jobbról az alvíz)
  var CX = 500, CY = 345; // a járókerék közepe
  function blade() { return '<path class="w bw" d="M8 -5 C16 -7 28 -6 33 -1 L33 1 C28 6 16 7 8 5 Z"/>'; }
  function hydroSvg() {
    var s = "", i;
    s += '<rect class="ground" x="-400" y="520" width="1800" height="400"/><path class="ln thin" d="M-400 520 H1400"/>';
    s += '<path class="w o" d="M860 214 H1400 V520 H860 Z"/>';
    // felvíz és alvíz
    s += '<g data-p="head"><rect class="wtr" x="60" y="140" width="256" height="380"/><path class="ln" d="M60 140 H316"/><text x="84" y="164" class="mu">' + tr("felvíz", "headwater") + '</text></g>';
    s += '<g data-p="tail"><rect class="wtr" x="700" y="230" width="160" height="290"/><path class="ln" d="M700 230 H860"/><text x="722" y="254" class="mu">' + tr("alvíz", "tailwater") + '</text></g>';
    // gát és gépház
    s += '<g data-p="dam"><path class="w o" d="M316 110 H344 V215 H700 V520 H316 Z"/></g>';
    s += '<g data-p="hall"><rect class="w" x="392" y="64" width="216" height="151" rx="3"/><path class="ln thin" d="M400 86 H600"/><rect class="w t" x="430" y="86" width="30" height="10" rx="2"/><path class="ln thin" d="M445 96 V108"/></g>';
    // gereb és zsilip
    s += '<g data-p="rack"><rect class="w" x="298" y="298" width="12" height="96" rx="1"/><path class="ln thin" d="M304 300 V392 M298 322 H310 M298 346 H310 M298 370 H310"/><text x="304" y="288" class="mu" text-anchor="middle">' + tr("gereb", "trash rack") + '</text></g>';
    s += '<g data-p="gate"><rect class="w t" x="324" y="236" width="14" height="60" rx="1"/><path class="ln thin" d="M331 116 V236"/><rect class="w t" x="318" y="102" width="26" height="14" rx="2"/><text x="352" y="270" class="mu">' + tr("zsilip", "gate") + '</text></g>';
    // vízutak: bevezető csatorna, spirálház
    s += '<g data-p="spiral"><rect class="wtr" x="316" y="300" width="72" height="92"/><rect class="wtr" x="388" y="292" width="64" height="108"/><rect class="wtr" x="548" y="300" width="64" height="92"/>' +
      '<path class="wtr-ch" d="M404 298 Q500 250 596 300 V346 H548"/><text x="500" y="266" class="mu" text-anchor="middle">' + tr("spirálház", "spiral casing") + '</text></g>';
    // vízáramlás (animált)
    s += '<path class="air" d="M70 346 H452 L474 345"/><path class="air slow" d="M404 298 Q500 250 596 300 V346 H548 L526 345"/><path class="air" d="M500 372 V420 Q506 470 600 484 H860"/>';
    // vezetőlapátok
    s += '<g data-p="wicket">';
    [[452, 322], [452, 346], [452, 370]].forEach(function (p) { s += '<path class="ln m vane" d="M' + (p[0] - 8) + " " + p[1] + " H" + (p[0] + 8) + '"/>'; });
    [[548, 322], [548, 346], [548, 370]].forEach(function (p) { s += '<path class="ln m vane r" d="M' + (p[0] - 8) + " " + p[1] + " H" + (p[0] + 8) + '"/>'; });
    s += '<text x="446" y="418" class="mu" text-anchor="end">' + tr("vezetőlapátok", "guide vanes") + '</text><path class="ln thin" d="M448 414 L456 380"/></g>';
    // szívócső
    s += '<g data-p="draft"><path class="wtr" d="M468 368 H532 L540 424 L582 458 L700 466 V508 H556 L510 472 L468 428 Z"/><text x="590" y="494" class="mu" text-anchor="middle">' + tr("szívócső", "draft tube") + '</text></g>';
    // járókerék: kamra, agy, négy állítható lapát (oldalnézet: a látszó hossz a forgásszög koszinusza)
    s += '<g data-p="runner"><rect class="wtr" x="468" y="322" width="64" height="46"/><g class="rot" data-k="rot" style="--rs:1.6s">' +
      [0, -0.25, -0.5, -0.75].map(function (ph) { return '<g class="bsx" style="--ph:' + ph + ";transform-origin:" + CX + "px " + CY + 'px"><g transform="translate(' + CX + " " + CY + ')"><g class="pi">' + blade() + "</g></g></g>"; }).join("") +
      '</g><circle class="w m" cx="' + CX + '" cy="' + CY + '" r="9"/><text x="' + CX + '" y="392" class="mu" text-anchor="middle">' + tr("járókerék (Kaplan)", "runner (Kaplan)") + '</text></g>';
    // tengely és csapágy
    s += '<g data-p="shaft"><path class="ln m" d="M500 190 V336"/><rect class="w m" x="486" y="226" width="28" height="16" rx="3"/><text x="524" y="238" class="mu">' + tr("támcsapágy", "thrust bearing") + '</text></g>';
    // generátor: álló- és forgórész, a pólusok mozgása
    s += '<g data-p="gen" class="e"><rect class="w" x="446" y="124" width="24" height="84" rx="3"/><rect class="w" x="530" y="124" width="24" height="84" rx="3"/>' +
      '<rect class="w t" x="474" y="132" width="52" height="68" rx="3"/><path class="pole" d="M478 148 H522 M478 166 H522 M478 184 H522"/><text x="500" y="116" class="k" text-anchor="middle">' + tr("generátor · 80 pólus", "generator · 80 poles") + '</text></g>';
    // szabályozó
    s += '<g data-p="gov"><rect class="w" x="404" y="150" width="40" height="52" rx="4"/><text x="424" y="180" class="k" text-anchor="middle">GOV</text><text x="424" y="142" class="mu" text-anchor="middle">' + tr("szabályozó", "governor") + '</text>' +
      '<path class="ln thin ctl" d="M424 202 V282 H458 V316"/></g>';
    // villamos kivezetés: generátor → transzformátor → hálózat
    s += '<path class="elb" d="M554 170 H620 V193 H656"/><path class="el" d="M554 170 H620 V193 H656"/>';
    s += '<g data-p="trafo" class="e"><circle class="w" cx="670" cy="184" r="14"/><circle class="w" cx="670" cy="202" r="14"/><text x="670" y="160" class="mu" text-anchor="middle">' + tr("transzformátor 6,3 / 120 kV", "transformer 6.3 / 120 kV") + '</text></g>';
    s += '<path class="elb" d="M684 193 H760 V122"/><path class="el" d="M684 193 H760 V122"/>';
    s += '<g data-p="grid"><path class="w t" d="M868 214 L877 110 H883 L892 214"/><path class="ln" d="M852 124 H908 M858 146 H902 M874 186 L886 150 M886 186 L874 150"/><path class="ln thin" d="M852 124 Q806 134 760 122 M908 124 Q960 134 1040 122"/><text x="880" y="96" class="mu" text-anchor="middle">' + tr("120 kV hálózat", "120 kV grid") + '</text></g>';
    // esésmagasság méretvonal
    s += '<g data-p="dim"><path class="ln thin ctl" d="M690 140 H812"/><path class="ln thin" d="M800 140 V230 M792 140 H808 M792 230 H808"/><text x="822" y="186" text-anchor="middle" transform="rotate(-90 822 186)">' + tr("esésmagasság H ≈ 9 m", "head H ≈ 9 m") + '</text></g>';
    s += '<text x="500" y="540" text-anchor="middle" class="mu">' + tr("A rajz nem méretarányos; egy turbinaegység metszete.", "Not to scale; section through one turbine unit.") + '</text>';
    return s;
  }

  // az aspektus minden kameránál 880 : 546 (≈ 1,612)
  var CAM = {
    all: [60, 30, 880, 546], dim: [280, 90, 560, 347], intake: [250, 170, 360, 223], spiral: [330, 240, 330, 205], runner: [400, 270, 200, 124],
    gen: [380, 60, 260, 161], gov: [240, 100, 450, 279], draft: [440, 300, 420, 260], trafo: [540, 80, 420, 260]
  };

  // ---------------------------------------------------------------- a lépések, magyarul és angolul
  function steps(st) {
    var p = T.hydroPhysics(st.v), Q = st.v, pct = nf(100 * p.q, 0);
    var rpmU = tr("1/min", "rpm"), off = p.off;
    var lowFlow = tr("A gép áll: a vízhozam a legkisebb üzemi érték (" + QMIN + " m³/s) alatt van.", "The unit is stopped: the flow is below the minimum operating value (" + QMIN + " m³/s).");
    return [
      { id: "head", cam: "all", on: ["head", "tail", "dam", "dim"],
        title: tr("A duzzasztás esést teremt", "Damming the river creates a head"), kick: tr("Esés és vízhozam", "Head and flow"),
        text: tr("<p>A duzzasztómű felemeli a víz szintjét, így a felvíz és az alvíz között <b>esés</b> (H) keletkezik. A víz helyzeti energiáját ez az esés adja: lefelé áramolva leadja.</p><p>A teljesítmény két dologtól függ: az esésmagasságtól (H, m) és az átfolyó vízhozamtól (Q, m³/s). A víz mennyisége nem fogy el, csak az esés energiáját vesszük ki.</p>",
          "<p>The dam raises the water level, so a <b>head</b> (H) arises between the headwater and the tailwater. The head gives the water its potential energy, which it releases as it flows down.</p><p>The power depends on two things: the head (H, m) and the flow through the turbine (Q, m³/s). The water is not used up; only the energy of the head is taken out.</p>"),
        calc: tr("Minden átfolyó 1 m³ víz <b>" + nf(p.eKJ, 0) + " kJ</b>-t (≈ " + nf(p.eKWh, 3) + " kWh) ad le " + nf(p.H, 0) + " m esésen. A hidraulikus teljesítmény most <b>" + nf(p.hyd, 1) + " MW</b>, a villamos <b>" + nf(p.el, 1) + " MW</b>.<small>P = η · ρ · g · Q · H; ρ = 1000 kg/m³, g = 9,81 m/s², H = " + nf(p.H, 0) + " m, η = " + nf(p.eta, 2) + " (turbina és generátor együtt). Példagép, szemléltető.</small>",
          "Every 1 m³ of water flowing through releases <b>" + nf(p.eKJ, 0) + " kJ</b> (≈ " + nf(p.eKWh, 3) + " kWh) over a " + nf(p.H, 0) + " m head. The hydraulic power is now <b>" + nf(p.hyd, 1) + " MW</b>, the electrical power <b>" + nf(p.el, 1) + " MW</b>.<small>P = η · ρ · g · Q · H; ρ = 1000 kg/m³, g = 9.81 m/s², H = " + nf(p.H, 0) + " m, η = " + nf(p.eta, 2) + " (turbine and generator together). Illustrative example machine.</small>") },
      { id: "rack", cam: "intake", on: ["rack", "gate", "dam", "head"],
        title: tr("A víz a gerebnél és a zsilipnél lép be", "Water enters past the trash rack and the gate"), kick: tr("Gereb és zsilip", "Trash rack and gate"),
        text: tr("<p>A <b>gereb</b> rácsa megfogja az uszadékot (ágakat, jeget, hulladékot), hogy az ne jusson a turbinába. A <b>zsilip</b> a vízbevezető elzárója: szervizeléshez vagy vészhelyzetben lezárja a turbina vízútját.</p><p>A teljesítményt nem a zsilip szabályozza, hanem a turbina vezetőlapátjai.</p>",
          "<p>The bars of the <b>trash rack</b> catch floating debris (branches, ice, waste) so that it cannot reach the turbine. The <b>gate</b> closes the intake: for maintenance or in an emergency it shuts the water path to the turbine.</p><p>The power is not regulated by the gate but by the guide vanes of the turbine.</p>"),
        calc: tr("A turbinán most <b>" + nf(Q, 0) + " m³/s</b> víz folyik át (a névleges hozam " + pct + " %-a).<small>Szemléltető egység: egy turbinaegység, névleges vízhozam " + QMAX + " m³/s.</small>",
          "<b>" + nf(Q, 0) + " m³/s</b> of water now flows through the turbine (" + pct + " % of the rated flow).<small>Illustrative unit: one turbine unit, rated flow " + QMAX + " m³/s.</small>") },
      { id: "spiral", cam: "spiral", on: ["spiral", "wicket", "runner", "dam"],
        title: tr("A spirálház és a vezetőlapátok", "The spiral casing and the guide vanes"), kick: tr("Spirálház és vezetőlapátok", "Spiral casing and guide vanes"),
        text: tr("<p>A csigaház alakú <b>spirálház</b> egyenletesen körbeosztja a vizet a járókerék körül. A <b>vezetőlapátok</b> a vizet megfelelő szögben a járókerékre terelik, és nyitásukkal szabályozzák a hozamot: ezzel áll be a gép teljesítménye.</p>",
          "<p>The snail-shaped <b>spiral casing</b> distributes the water evenly around the runner. The <b>guide vanes</b> direct the water onto the runner at the right angle, and by opening or closing they regulate the flow, which sets the output of the machine.</p>"),
        calc: off ? lowFlow : tr("A vezetőlapátok nyitása most kb. <b>" + pct + " %</b>.<small>Elvi egyszerűsítés: a nyitás és a hozam kapcsolata gépenként eltér.</small>", "The guide vanes are now open to about <b>" + pct + " %</b>.<small>Simplified: the relation between opening and flow differs from machine to machine.</small>") },
      { id: "runner", cam: "runner", on: ["runner", "wicket", "shaft", "dam"],
        title: tr("A Kaplan-járókerék forog", "The Kaplan runner turns"), kick: tr("Járókerék", "Runner"),
        text: tr("<p>A víz a járókerék lapátjain átáramolva nyomásából és sebességéből energiát ad le, és forgatja a járókereket. A <b>Kaplan</b>-turbina lapátjai állíthatók: a vezetőlapátokkal együtt (kettős szabályozás) kis esésnél és változó vízhozamnál is jó hatásfokot tartanak.</p><p>A fordulatszámot nem a víz, hanem a hálózat tartja: a generátor szinkron gép, ezért a járókerék <b>állandó fordulatszámon</b> forog.</p>",
          "<p>Flowing through the runner blades, the water gives up energy from its pressure and its speed and turns the runner. The blades of a <b>Kaplan</b> turbine are adjustable: together with the guide vanes (double regulation) they keep a good efficiency at low head and varying flow.</p><p>The speed is held not by the water but by the grid: the generator is a synchronous machine, so the runner turns at a <b>constant speed</b>.</p>"),
        calc: off ? lowFlow : tr("A járókerék fordulata <b>" + nf(p.rpm, 0) + " " + rpmU + "</b>, a lapátcsúcs sebessége kb. <b>" + nf(p.tip, 1) + " m/s</b> (" + D + " m átmérő).<small>A fordulatszámot a hálózati frekvencia köti meg (lásd a következő lépést); a lapátszög a terheléssel változik.</small>",
          "The runner turns at <b>" + nf(p.rpm, 0) + " " + rpmU + "</b>, the blade tip moves at about <b>" + nf(p.tip, 1) + " m/s</b> (" + D + " m diameter).<small>The speed is tied to the grid frequency (see the next step); the blade angle changes with the load.</small>") },
      { id: "gen", cam: "gen", on: ["shaft", "gen", "hall"], el: true,
        title: tr("Lassú, sok pólusú generátor", "A slow generator with many poles"), kick: tr("Tengely és generátor", "Shaft and generator"),
        text: tr("<p>A függőleges tengely a járókerék forgását közvetlenül a generátorhoz viszi. A hajtómű nélküli, lassú gép miatt a generátor <b>sok pólusú</b>, nagy átmérőjű szinkron gép. A támcsapágy a forgó rész súlyát és a víz lefelé ható erejét tartja.</p><p>A generátor frekvenciája: f = p · n / 60, ahol p a póluspárok száma, n a fordulatszám.</p>",
          "<p>The vertical shaft carries the rotation of the runner straight to the generator. Because the machine is slow and has no gearbox, the generator is a large-diameter synchronous machine with <b>many poles</b>. The thrust bearing carries the weight of the rotating parts and the downward force of the water.</p><p>The generator frequency is f = p · n / 60, where p is the number of pole pairs and n the speed.</p>"),
        calc: off ? lowFlow : tr("p = " + POLEPAIRS + " pólusp. (80 pólus), n = " + nf(p.rpm, 0) + " " + rpmU + " → f = " + POLEPAIRS + " · " + nf(p.rpm, 0) + " / 60 = <b>" + nf(p.f, 0) + " Hz</b>. A generátor most <b>" + nf(p.el, 2) + " MW</b> villamos teljesítményt ad.<small>Kapocsfeszültség: " + nf(UG, 1) + " kV (szemléltető).</small>",
          "p = " + POLEPAIRS + " pole pairs (80 poles), n = " + nf(p.rpm, 0) + " " + rpmU + " → f = " + POLEPAIRS + " · " + nf(p.rpm, 0) + " / 60 = <b>" + nf(p.f, 0) + " Hz</b>. The generator now delivers <b>" + nf(p.el, 2) + " MW</b> of electrical power.<small>Terminal voltage: " + nf(UG, 1) + " kV (illustrative).</small>") },
      { id: "draft", cam: "draft", on: ["draft", "tail", "runner", "dam"],
        title: tr("A szívócső visszanyeri a maradék mozgási energiát", "The draft tube recovers the remaining kinetic energy"), kick: tr("Szívócső és alvíz", "Draft tube and tailwater"),
        text: tr("<p>A járókerék után a víz még sebességgel távozik. A fokozatosan bővülő <b>szívócső</b> lelassítja, és így visszanyeri a mozgási energiát; ettől a turbina az alvízszintig „szív”. A víz az alvízbe folyik vissza.</p><p>Az esést az alvízszint is meghatározza: áradáskor az alvíz emelkedik, az esés és vele a teljesítmény csökken.</p>",
          "<p>After the runner the water still leaves with some speed. The gradually widening <b>draft tube</b> slows it down and so recovers the kinetic energy, which also lets the turbine \"suck\" down to the tailwater level. The water flows back into the river.</p><p>The head also depends on the tailwater level: in a flood the tailwater rises, and the head, and with it the power, falls.</p>"),
        calc: tr("Hidraulikus teljesítmény <b>" + nf(p.hyd, 1) + " MW</b>, villamos <b>" + nf(p.el, 1) + " MW</b> (η = " + nf(p.eta, 2) + "): a veszteség <b>" + nf(p.loss, 1) + " MW</b>.<small>A veszteség a turbinában, a generátorban és a vízutakban keletkezik; egyetlen hatásfokkal közelítve.</small>",
          "Hydraulic power <b>" + nf(p.hyd, 1) + " MW</b>, electrical <b>" + nf(p.el, 1) + " MW</b> (η = " + nf(p.eta, 2) + "): the loss is <b>" + nf(p.loss, 1) + " MW</b>.<small>The loss arises in the turbine, the generator and the water passages; approximated with a single efficiency.</small>") },
      { id: "trafo", cam: "trafo", on: ["trafo", "grid", "gen", "dam"], el: true,
        title: tr("Fel a hálózat feszültségére", "Up to grid voltage"), kick: tr("Transzformátor és hálózat", "Transformer and grid"),
        text: tr("<p>A generátor feszültsége (itt " + nf(UG, 1) + " kV) nem alkalmas a szállításra: a blokktranszformátor a hálózat szintjére, itt " + UN + " kV-ra emeli. Ugyanakkora teljesítményhez magasabb feszültségen kisebb áram tartozik, ezért kisebb a veszteség.</p>",
          "<p>The generator voltage (here " + nf(UG, 1) + " kV) is not suitable for transmission: the unit transformer raises it to the grid level, here " + UN + " kV. For the same power a higher voltage means a smaller current, so the losses are smaller.</p>"),
        calc: off ? lowFlow : tr("Az áram a generátor oldalán <b>" + nf(p.iG, 0) + " A</b>, a " + UN + " kV-os oldalon <b>" + nf(p.iN, 0) + " A</b>.<small>I = P / (√3 · U · cos φ), cos φ = 0,9. Szemléltető feszültségek.</small>",
          "The current on the generator side is <b>" + nf(p.iG, 0) + " A</b>, on the " + UN + " kV side <b>" + nf(p.iN, 0) + " A</b>.<small>I = P / (√3 · U · cos φ), cos φ = 0.9. Illustrative voltages.</small>") },
      { id: "gov", cam: "gov", on: ["gov", "wicket", "gen", "hall"], inset: "curve",
        title: tr("A szabályozó gyorsan követi a hálózat igényét", "The governor follows the grid's needs quickly"), kick: tr("Szabályozás", "Control"),
        text: tr("<p>A turbinaszabályozó a vezetőlapátok és a Kaplan-lapátok állításával másodpercek–percek alatt változtatja a teljesítményt, ezért a vízerőmű jól használható frekvenciaszabályozásra és tartalékként. A folyami erőmű termelését viszont a folyó pillanatnyi vízhozama korlátozza: kisvíznél kisebb a teljesítmény, és az élővilág miatt vízhozam- és vízszint-előírások is szólhatnak bele.</p>",
          "<p>By adjusting the guide vanes and the Kaplan blades, the turbine governor changes the output within seconds to minutes, which is why hydropower is well suited to frequency control and as reserve. The output of a run-of-river plant, however, is limited by the current flow of the river: at low water the output is smaller, and flow and water-level rules to protect wildlife may also apply.</p>"),
        calc: off ? lowFlow : tr("A munkapont: <b>" + nf(Q, 0) + " m³/s → " + nf(p.el, 1) + " MW</b>.<small>A teljesítmény a vízhozammal egyenesen arányos; az esés változása az egyenes meredekségét változtatja (szaggatott: 6 és 12 m).</small>",
          "The operating point: <b>" + nf(Q, 0) + " m³/s → " + nf(p.el, 1) + " MW</b>.<small>The power is directly proportional to the flow; a change of the head changes the slope of the line (dashed: 6 and 12 m).</small>") }
  ];
  }

  // A teljesítmény a vízhozam függvényében, három esésnél (a kis ablak)
  function curveInset(st) {
    var x0 = 30, y0 = 10, w = 204, h = 96, pm = T.hydroPhysics(QMAX, 12).el, sx = function (q) { return x0 + w * q / QMAX; }, sy = function (e) { return y0 + h - h * e / pm; }, s = "";
    s += '<path d="M' + x0 + " " + y0 + " V" + (y0 + h) + " H" + (x0 + w) + '" fill="none" stroke="#2a3d45"/>';
    [[6, "6 m", true], [12, "12 m", true], [9, "9 m", false]].forEach(function (c) {
      var a = T.hydroPhysics(QMIN, c[0]).el, b = T.hydroPhysics(QMAX, c[0]).el;
      s += '<path d="M' + sx(QMIN).toFixed(1) + " " + sy(a).toFixed(1) + " L" + sx(QMAX).toFixed(1) + " " + sy(b).toFixed(1) + '" fill="none" stroke="' + (c[2] ? "#6f8680" : "#8ab4ff") + '" stroke-width="' + (c[2] ? 1.2 : 2) + '"' + (c[2] ? ' stroke-dasharray="4 3"' : "") + '/>';
      s += '<text x="' + (sx(QMAX) + 3).toFixed(1) + '" y="' + (sy(b) + 3).toFixed(1) + '" fill="#6f8680" font-size="9.5" font-family="inherit">' + c[1] + '</text>';
    });
    [[QMIN, "" + QMIN], [QMAX, "" + QMAX]].forEach(function (q) { var x = sx(q[0]); s += '<path d="M' + x + " " + y0 + " V" + (y0 + h) + '" stroke="#2a3d45" stroke-dasharray="3 3"/><text x="' + x + '" y="' + (y0 + h + 12) + '" text-anchor="middle" fill="#6f8680" font-size="10" font-family="inherit">' + q[1] + "</text>"; });
    s += '<text x="' + (x0 + w) + '" y="' + (y0 + h + 24) + '" text-anchor="end" fill="#6f8680" font-size="10" font-family="inherit">' + tr("vízhozam (m³/s)", "flow (m³/s)") + '</text><text x="' + (x0 - 4) + '" y="' + (y0 + 8) + '" text-anchor="end" fill="#6f8680" font-size="10" font-family="inherit">' + nf(pm, 0) + " MW</text>";
    var pe = T.hydroPhysics(st.v).el;
    s += '<circle cx="' + sx(clamp(st.v, 0, QMAX)).toFixed(1) + '" cy="' + sy(pe).toFixed(1) + '" r="5" fill="#f2b84b" stroke="#090f14" stroke-width="2"/>';
    return "<h4>" + tr("Teljesítmény a vízhozam függvényében (szemléltető)", "Power versus flow (illustrative)") + '</h4><svg viewBox="-12 0 282 130">' + s + "</svg>";
  }

  // a vízhozam hajtja a vezetőlapátok nyitását, a lapátszöget, a vízáramlás sebességét és a járókerék forgását
  function apply(st, c) {
    var p = T.hydroPhysics(st.v), svg = c.svg, rot = svg.querySelector('[data-k="rot"]');
    if (rot) { if (p.rpm > 0) { rot.style.setProperty("--rs", "1.6s"); rot.classList.remove("still"); } else rot.classList.add("still"); }
    svg.style.setProperty("--rs", "1.6s");
    svg.style.setProperty("--va", (p.off ? 85 : 80 * (1 - p.q)).toFixed(1) + "deg");
    var ad = p.off ? 0 : clamp(3.2 - 2.4 * p.q, 0.7, 3.2);
    svg.style.setProperty("--ad", ad.toFixed(2) + "s");
    svg.querySelectorAll(".air").forEach(function (e) { e.style.animationPlayState = p.off || st.paused ? "paused" : ""; });
    var k = 0.45 + 0.55 * p.q;
    svg.querySelectorAll(".pi").forEach(function (g) { g.setAttribute("transform", "scale(1 " + k.toFixed(3) + ")"); });
  }

  T.register("hydro", {
    camBase: 880, cam: CAM, svg: hydroSvg, steps: steps, apply: apply,
    param: { min: 0, max: QMAX, step: 5, def: 70, hu: "Vízhozam", en: "Flow", fmt: function (v) { return nf(v, 0) + " m³/s"; } },
    insets: [{ id: "curve", pos: "l", w: 250, dyn: true, html: curveInset }],
    aria: function () { return tr("Folyami vízerőmű metszetének animált rajza, lépésenként nagyítva", "Animated section drawing of a run-of-river hydropower plant, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagép: egy Kaplan-turbinaegység, esés " + H0 + " m, névleges vízhozam " + QMAX + " m³/s; nem egy konkrét erőmű adata.", "Illustrative example machine: one Kaplan turbine unit, head " + H0 + " m, rated flow " + QMAX + " m³/s; not data of a specific plant."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
