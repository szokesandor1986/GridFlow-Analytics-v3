/* EuroPhase – vezetett jelenet: szinkronkompenzátor és STATCOM (E28g), a GFTour nyilvántartásába regisztrálva.
   A csúszka a hálózat feszültsége: ebből következik, mennyi meddő teljesítményt ad vagy nyel el a két készülék. A fizika tiszta függvény (GFTour.synPhysics); levezetés és források: docs/40.
   Példakészülékek, közölt európai adatok nagyságrendjével. Nem mérés. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // Q: mindkét készülék legnagyobb meddő teljesítménye (Mvar; a kusenhorsti STATCOM közölt ±300 Mvar-ja, a forgó gépnél feltevés); s: ennyi % eltérésnél adja a teljeset (feltevés);
  // x: a készülék és a hálózat közti reaktancia a névleges teljesítményre (feltevés); E: a moneypointi gép forgási energiája, MWs (közölt); f, r: hálózati frekvencia, és a példában másodpercenként ennyit esik (Hz, Hz/s)
  var D = { Q: 300, s: 3, x: 0.1, E: 4000, f: 50, r: 1, ms: [20, 40], sc: [1, 3], bat: 41 / 22 };
  T.synPhysics = function (V) {
    V = Math.max(95, Math.min(105, V == null || isNaN(V) ? 100 : +V));
    var u = V / 100, q = Math.max(-1, Math.min(1, (100 - V) / D.s)), full = Math.abs(q) === 1;
    var stat = D.Q * (full ? q * u : q), syn = D.Q * q;                                                                    // telítésben a STATCOM árama állandó, ezért a teljesítménye a feszültséggel arányos
    return { V: V, q: q, on: Math.abs(q) > 1e-9, full: full, syn: syn, stat: stat, E: 100 * (u + D.x * q / u), kV: 4 * V };
  };
  D.P = 2 * D.E * D.r / D.f; D.E05 = D.E * (1 - Math.pow((D.f - 0.5) / D.f, 2)); D.MWh = D.E / 3600; T.SYN = D;

  // ---------------------------------------------------------------- rajz: fent a gyűjtősín (y = 96), alatta a két készülék, a talaj y = 380
  var B = 96, G = 380, AY = 318;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }
  function ib(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="ib" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function pylon(x) { return '<path class="ln" d="M' + (x - 13) + " " + G + " L" + x + " 70 L" + (x + 13) + " " + G + " M" + (x - 26) + " " + (B - 4) + " H" + (x + 26) + " M" + (x - 18) + " " + (B + 24) + " H" + (x + 18) + " M" + (x - 10) + " 330 L" + (x + 6) + " 250 M" + (x + 10) + " 330 L" + (x - 6) + " 250 M" + (x - 6) + " 240 L" + (x + 4) + " 170 M" + (x + 6) + " 240 L" + (x - 4) + ' 170"/>'; }
  // két ellentétes nyílsor ugyanazon az úton: egyszerre csak az egyik látszik
  function q(x, y0, y1) { return '<path class="elb" d="M' + x + " " + y0 + " V" + y1 + '"/><path class="air fl s-up" data-k="up" d="M' + x + " " + y1 + " V" + y0 + '"/><path class="air fl s-dn" data-k="dn" d="M' + x + " " + y0 + " V" + y1 + '"/>'; }
  function trafo(x) { return '<g>' + q(x, B, 168) + '<circle class="w" cx="' + x + '" cy="184" r="17"/><circle class="ln" cx="' + x + '" cy="206" r="17"/><circle class="s-x" cx="' + x + '" cy="184" r="17"/></g>'; }
  function grid() {
    return '<g data-p="grid">' + pylon(40) + pylon(1010) + '<path class="s-bus" d="M-900 ' + B + ' H2400"/>' + mu(525, 82, tr("400 kV-os hálózat", "400 kV grid"), "middle") + k(112, 82, "", "start", "volt") + "</g>";
  }
  // forgó gép: motor nélküli, terhelés nélküli szinkrongép és mellette a lendkerék
  function machine() {
    var s = '<g data-p="syn">' + trafo(232) + q(232, 223, 270) + '<path class="w o" d="M168 270 H296 V366 H168 Z"/><path class="w" d="M182 366 H282 L290 ' + G + ' H174 Z"/><path class="s-st" d="M176 278 H288 V292 H176 Z M176 344 H288 V358 H176 Z"/>', i, r;
    s += '<path class="ln m" d="M150 ' + AY + ' H470"/><g class="rot" data-k="rot" style="--rs:.9s"><rect class="w" x="184" y="296" width="96" height="44" rx="4"/><path class="bs ln" d="M196 298 V338 M212 298 V338 M228 298 V338 M244 298 V338 M260 298 V338"/></g>';
    s += '<path class="w" d="M144 ' + G + " V330 H158 V" + G + " Z M306 " + G + " V330 H320 V" + G + ' Z"/>' + mu(232, 418, tr("szinkrongép", "rotating machine"), "middle") + "</g>";
    s += '<g data-p="fly"><path class="w o" d="M344 236 H452 V' + G + ' H344 Z"/><g class="rot" style="--rs:.9s"><path class="w" d="M380 252 H416 V' + (2 * AY - 252 - 8) + ' H380 Z"/><path class="bs ln" d="M386 256 V372 M398 256 V372 M410 256 V372"/></g><path class="w" d="M464 ' + G + " V330 H478 V" + G + ' Z"/>' + mu(398, 226, tr("lendkerék", "flywheel"), "middle") + dt(486, 350, tr("csapágy", "bearing"), "start") + "</g>";
    return s;
  }
  // STATCOM: három fázisoszlop, mindegyikben sok egyforma modul kondenzátorral
  function statcom() {
    var s = '<g data-p="stat">' + trafo(780) + q(780, 223, 262) + '<path class="w o" d="M648 ' + G + " V262 H912 V" + G + ' Z"/><path class="elb" d="M692 274 H868"/></g><g data-p="mod">', c, i, x, y;
    for (c = 0; c < 3; c++) { x = 672 + c * 80; s += '<path class="ln m" d="M' + (x + 28) + " 274 V" + (G - 8) + '"/>'; for (i = 0; i < 6; i++) { y = 280 + i * 15.6; s += '<rect class="s-mod" x="' + x + '" y="' + y.toFixed(1) + '" width="56" height="12.4" rx="2"/><rect class="s-on" data-k="mod" x="' + x + '" y="' + y.toFixed(1) + '" width="56" height="12.4" rx="2" style="animation-delay:-' + ((c / 3 + i / 9) % 1 * 1.8).toFixed(2) + 's"/>'; } }
    return s + "</g>" + '<g data-p="statl">' + mu(794, 253, "STATCOM", "start") + dt(804, 200, tr("transzformátor", "transformer"), "start") + dt(780, 418, tr("kondenzátoros modulok", "capacitor modules"), "middle") + "</g>";
  }

  // ---- a feszültség egy hosszú vezeték mentén, támasszal és nélküle
  function voltPanel() {
    var x = -26, s = '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/><path class="ln thin" d="M' + (x + 60) + " 716 V886 H" + (x + 516) + '"/>' + ib(x + 68, 778, "100 %", "start") + '<path class="s-ref" d="M' + (x + 60) + " 790 H" + (x + 510) + '"/>';
    s += '<path class="s-c0" data-k="c0" d=""/><path class="s-c1" d="M' + (x + 60) + " 790 Q" + (x + 285) + " 796 " + (x + 510) + ' 793"/><circle class="s-pt" cx="' + (x + 510) + '" cy="793" r="6"/>' + mu(x + 60, 912, tr("erőmű", "power plant"), "start") + mu(x + 510, 912, tr("távoli város", "distant city"), "end");
    return s + '<path class="s-c1" d="M' + (x + 70) + " 684 h26" + '"/>' + mu(x + 104, 689, tr("támasszal", "with support")) + '<path class="s-c0" d="M' + (x + 270) + " 684 h26" + '"/>' + mu(x + 304, 689, tr("támasz nélkül", "without support")) + mu(x + 285, 946, tr("a feszültség a vezeték mentén", "voltage along the line"), "middle");
  }
  // ---- hullámok: a készülék és a hálózat feszültsége
  function wavePath(x0, y0, a, w) { for (var d = "", i = 0; i <= 80; i++) d += (i ? " L" : "M") + (x0 + w * i / 80).toFixed(1) + " " + (y0 - a * Math.sin(4 * Math.PI * i / 80)).toFixed(1); return d; }
  function wavePanel() {
    var x = 560, s = '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/><path class="ln thin" d="M' + (x + 24) + " 816 H" + (x + 516) + '"/>';
    return s + '<path class="s-w0" d="' + wavePath(x + 24, 816, 70, 492) + '"/><path class="s-w1" data-k="w1" d=""/><path class="s-w0" d="M' + (x + 40) + ' 684 h26"/>' + mu(x + 74, 689, tr("a hálózat feszültsége", "grid voltage")) + '<path class="s-w1" d="M' + (x + 280) + ' 684 h26"/>' + mu(x + 314, 689, tr("a készüléké", "device voltage")) + k(x + 270, 946, "", "middle", "wt");
  }
  // ---- két készülék összevetése
  function cmpPanel() {
    var x = 1146, s = '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>' + k(x + 330, 684, tr("forgó gép", "rotating"), "middle") + k(x + 454, 684, "STATCOM", "middle") + '<path class="ln thin" d="M' + (x + 20) + " 698 H" + (x + 520) + '"/>', y = 734;
    [[tr("tartja a feszültséget", "holds the voltage"), 1, 1], [tr("forgó tömeget ad", "adds rotating mass"), 1, 0], [tr("zárlatkor sokat ad", "gives a lot in a fault"), 1, 0]].forEach(function (r) { s += mu(x + 24, y + 5, r[0], "start"); [r[1], r[2]].forEach(function (v, i) { var c = x + 330 + i * 124; s += v ? '<path class="s-yes" d="M' + (c - 10) + " " + y + " l7 8 l14 -16" + '"/>' : '<path class="s-no" d="M' + (c - 9) + " " + y + ' h18"/>'; }); y += 50; });
    return s + mu(x + 24, y + 5, tr("ennyi idő alatt szabályoz", "controls within"), "start") + k(x + 330, y + 5, D.sc.join("–") + " s", "middle") + k(x + 454, y + 5, D.ms.join("–") + " ms", "middle");
  }
  // ---- frekvencia egy kiesés után
  function freqPanel() {
    var x = 1732, s = '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/><path class="ln thin" d="M' + (x + 60) + " 700 V886 H" + (x + 516) + '"/>' + ib(x + 66, 754, "50 Hz", "start");
    s += '<path class="s-c0" d="M' + (x + 60) + " 728 H" + (x + 140) + " L" + (x + 230) + " 866 Q" + (x + 268) + " 890 " + (x + 320) + " 842 T" + (x + 510) + ' 790"/><path class="s-c1" d="M' + (x + 60) + " 728 H" + (x + 140) + " L" + (x + 270) + " 800 Q" + (x + 330) + " 822 " + (x + 390) + " 792 T" + (x + 510) + ' 764"/><path class="s-ref" d="M' + (x + 140) + " 704 V886" + '"/>' + mu(x + 146, 716, tr("kiesik egy erőmű", "a plant trips"), "start");
    return s + mu(x + 300, 750, tr("sok forgó tömeg", "much rotating mass"), "start") + mu(x + 316, 874, tr("kevés forgó tömeg", "little rotating mass"), "start") + mu(x + 285, 946, tr("a frekvencia másodpercről másodpercre", "frequency second by second"), "middle");
  }

  function svg() {
    return '<path class="ground" d="M-900 ' + G + ' H2700 V1500 H-900 Z"/>' + grid() + machine() + statcom() + '<g data-p="volt">' + voltPanel() + '</g><g data-p="wave">' + wavePanel() + '</g><g data-p="cmp">' + cmpPanel() + '</g><g data-p="freq">' + freqPanel() + "</g>";
  }
  var CAM = { all: [-40, -175, 1130, 700.6], syn: [40, 76, 580, 359.6], fly: [120, 170, 420, 260.4], stat: [560, 76, 580, 359.6], volt: [-44, 628, 576, 357.1], wave: [542, 628, 576, 357.1], cmp: [1128, 628, 576, 357.1], freq: [1714, 628, 576, 357.1] };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.synPhysics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, W = ["grid", "syn", "fly", "stat", "mod", "statl"], M = function (v) { return nf(Math.abs(v), 0) + " Mvar"; }, pc = nf(p.V, p.V % 1 ? 1 : 0) + tr("\u00a0%", "%");
    var idle = tr("A feszültség a helyén áll, ezért most egyik készülék sem avatkozik be.", "The voltage stands where it should, so neither device acts now."), say = function (v, hu, en) { return p.on ? tr("A feszültség <b>" + pc + "</b>: " + hu + " <b>" + M(v) + "</b> meddő teljesítményt " + (v > 0 ? "ad" : "nyel el") + ".", "The voltage is <b>" + pc + "</b>: " + en + " " + (v > 0 ? "supplies" : "absorbs") + " <b>" + M(v) + "</b> of reactive power.") : idle; };
    return [
      { id: "all", cam: "all", on: W, inset: "q", set: 98,
        kick: tr("Az egész", "The whole"), title: tr("Nem termelnek, mégis kellenek", "They generate nothing, yet they are needed"),
        text: tr("<p>Ez a két készülék nem állít elő villamos energiát. A <b>feszültséget</b> tartják a helyén, hogy az energia baj nélkül célba érjen.</p><p>Régen ezt a nagy erőművek végezték mellékesen. Ahol leállnak, ott külön gép kell rá: egy forgó <b>szinkronkompenzátor</b> vagy egy elektronikus <b>STATCOM</b>.</p>", "<p>These two devices do not make electricity. They keep the <b>voltage</b> in place, so that the energy arrives without trouble.</p><p>Large power plants used to do this on the side. Where they close, a separate machine is needed: a rotating <b>synchronous condenser</b> or an electronic <b>STATCOM</b>.</p>"),
        calc: say(p.stat, "a STATCOM", "the STATCOM") + small("Számolt példa ±" + D.Q + " Mvar-os készülékkel; a teljeset " + D.s + " % eltérésnél adja (feltevés). A csúszka a hálózat feszültsége.", "Calculated example with a device of ±" + D.Q + " Mvar; it gives all of it at a deviation of " + D.s + "% (assumption). The slider is the grid voltage.") },
      { id: "volt", cam: "volt", on: ["volt"], set: 97,
        kick: tr("Feszültség", "Voltage"), title: tr("Messze a feszültség elkalandozik", "Far away, the voltage strays"),
        text: tr("<p>A terhelt hosszú vezeték végén a feszültség <b>leesik</b>. Éjjel, kis terhelésnél ennek a fordítottja történik: <b>megemelkedik</b>.</p><p>A feszültséget <b>meddő teljesítménnyel</b> lehet tartani. Ez nem világít és nem fűt, csak ide-oda leng, de a hálózat nem működik nélküle.</p>", "<p>At the end of a long, loaded line the voltage <b>sags</b>. At night, with little load, the opposite happens: it <b>rises</b>.</p><p>The voltage is held with <b>reactive power</b>. It gives no light or heat, it only swings back and forth, but the grid does not work without it.</p>"),
        calc: (p.on ? tr("Most <b>" + nf(p.kV, 0) + " kV</b> van a 400 helyett, vagyis a névleges <b>" + pc + "</b>-a.", "There are now <b>" + nf(p.kV, 0) + " kV</b> instead of 400, which is <b>" + pc + "</b> of the rated voltage.") : idle) + small("A görbe szemléltető, a kilovolt a csúszkából számolva.", "The curve is illustrative; the kilovolts are calculated from the slider.") },
      { id: "syn", cam: "syn", on: ["syn", "grid"], inset: "q", set: 98,
        kick: tr("Szinkronkompenzátor", "Synchronous condenser"), title: tr("Generátor, amelyet semmi sem hajt", "A generator that nothing drives"),
        text: tr("<p>Ugyanolyan gép, mint az erőművek generátora, csak <b>nincs hozzá turbina</b>. A hálózattal együtt forog, és a mágnesezését állítják.</p><p>Erősebb mágnes: meddő teljesítményt <b>ad</b>. Gyengébb: <b>elnyel</b>. Cserébe folyamatosan fogyaszt egy keveset, mert forognia kell.</p>", "<p>It is the same machine as the generator of a power plant, but <b>without a turbine</b>. It turns together with the grid, and its magnet is adjusted.</p><p>A stronger magnet <b>supplies</b> reactive power, a weaker one <b>absorbs</b> it. In return it always uses a little energy, because it has to keep turning.</p>"),
        calc: say(p.syn, "a gép", "the machine") + small("Számolva; a ±" + D.Q + " Mvar a forgó gépnél feltevés, hogy a kettő összevethető legyen.", "Calculated; ±" + D.Q + " Mvar is an assumption for the rotating machine, so that the two can be compared.") },
      { id: "fly", cam: "fly", on: ["fly", "syn"], set: 98,
        kick: tr("Lendkerék", "Flywheel"), title: tr("Forgó tömeg, amely azonnal segít", "Rotating mass that helps at once"),
        text: tr("<p>A gép tengelyére <b>lendkereket</b> is tesznek. Ha kiesik egy erőmű, a frekvencia esni kezd, a kerék pedig a lendületéből ad át energiát, külön parancs nélkül.</p><p>Az írországi <b>Moneypointban</b>, egy volt széntüzelésű erőmű mellett 2022 óta forog egy ilyen óriás.</p>", "<p>A <b>flywheel</b> is put on the shaft of the machine. If a plant trips, the frequency starts to fall and the wheel gives energy from its momentum, without any command.</p><p>At <b>Moneypoint</b> in Ireland, next to a former coal plant, such a giant has been turning since 2022.</p>"),
        calc: tr("Amíg a frekvencia másodpercenként " + D.r + " Hz-et esik, a gép <b>" + nf(D.P, 0) + " MW</b>-ot ad.", "While the frequency falls by " + D.r + " Hz per second, the machine gives <b>" + nf(D.P, 0) + " MW</b>.") + small("Számolva a moneypointi gép közölt " + nf(D.E, 0) + " MWs forgási energiájából. Ez összesen csak " + nf(D.MWh, 1) + " MWh: egy akkumulátoros konténernél is kevesebb, de azonnal kéznél van.", "Calculated from the published " + nf(D.E, 0) + " MWs of rotational energy at Moneypoint. This is only " + nf(D.MWh, 1) + " MWh in all: less than one battery container, but it is there at once.") },
      { id: "stat", cam: "stat", on: ["stat", "mod", "statl", "grid"], inset: "q", set: 98,
        kick: tr("STATCOM-állomás", "STATCOM station"), title: tr("Forgás nélkül, kapcsolókkal", "With switches instead of rotation"),
        text: tr("<p>A STATCOM-ban nincs mozgó gép. Sok egyforma <b>modul</b> van benne, mindegyikben egy kondenzátor és néhány gyors kapcsoló.</p><p>A modulok lépcsőnként rakják össze a szükséges <b>feszültséghullámot</b>. Ezért sokkal gyorsabban szabályoz, mint a forgó gép.</p>", "<p>A STATCOM has no moving machine. It holds many identical <b>modules</b>, each with a capacitor and a few fast switches.</p><p>The modules build the <b>voltage wave</b> that is needed step by step. This is why it controls much faster than a rotating machine.</p>"),
        calc: say(p.stat, "a STATCOM", "the STATCOM") + small("Számolva. Létező példa: Kusenhorst (Németország), ±300 Mvar. Szabályozási idő: STATCOM " + D.ms.join("–") + " ms, forgó gép " + D.sc.join("–") + " s, gyártói adat.", "Calculated. An existing example: Kusenhorst (Germany), ±300 Mvar. Control time: STATCOM " + D.ms.join("–") + " ms, rotating machine " + D.sc.join("–") + " s, manufacturer's data.") },
      { id: "wave", cam: "wave", on: ["wave"], set: 98,
        kick: tr("A trükk", "The trick"), title: tr("Egy kicsit nagyobb hullám", "A slightly bigger wave"),
        text: tr("<p>Mindkét készülék ugyanazt teszi: a hálózattal <b>egyszerre</b> lengő feszültséget állít elő.</p><p>Ha az ő hulláma a nagyobb, meddő teljesítményt <b>ad</b>, és emeli a feszültséget. Ha a kisebb, <b>elnyel</b>, és csökkenti. Ha egyforma, nem történik semmi.</p>", "<p>Both devices do the same thing: they make a voltage that swings <b>in step</b> with the grid.</p><p>If their wave is the bigger one, they <b>supply</b> reactive power and raise the voltage. If it is the smaller one, they <b>absorb</b> it and lower the voltage. If the two are equal, nothing happens.</p>"),
        calc: (p.on ? tr("Hálózat: " + pc + ", a készülék hulláma: <b>" + nf(p.E, 1) + " %</b>.", "Grid: " + pc + ", wave of the device: <b>" + nf(p.E, 1) + "%</b>.") : idle) + small("Számolva " + nf(100 * D.x, 0) + " %-os reaktanciával (feltevés); a rajzon az eltérés ötszörösére nagyítva.", "Calculated with a reactance of " + nf(100 * D.x, 0) + "% (assumption); the difference is drawn five times larger.") },
      { id: "freq", cam: "freq", on: ["freq"], set: 98,
        kick: tr("Forgó tömeg", "Rotating mass"), title: tr("Időt nyer a hálózatnak", "It buys time for the grid"),
        text: tr("<p>Ha egy nagy erőmű kiesik, a frekvencia esni kezd. Minél több a <b>forgó tömeg</b>, annál lassabban esik.</p><p>Így marad idő, amíg az akkumulátorok és az erőművek <b>tartaléka</b> belép. A sok szél- és naperőmű mellett ezért kell máshonnan forgó tömeg.</p>", "<p>If a large plant trips, the frequency starts to fall. The more <b>rotating mass</b> there is, the slower it falls.</p><p>This leaves time for the <b>reserve</b> of batteries and power plants to step in. With a lot of wind and solar, rotating mass is therefore needed from elsewhere.</p>"),
        calc: tr("Fél hertz esés közben a moneypointi gép <b>" + nf(D.E05, 0) + " MWs</b> energiát ad le, a készletének " + nf(100 * D.E05 / D.E, 0) + " %-át.", "While the frequency falls by half a hertz, the machine at Moneypoint gives <b>" + nf(D.E05, 0) + " MWs</b>, " + nf(100 * D.E05 / D.E, 0) + "% of what it holds.") + small("Számolva; a két görbe szemléltető, nem mérés.", "Calculated; the two curves are illustrative, not measured.") },
      { id: "cmp", cam: "cmp", on: ["cmp"], set: 98,
        kick: tr("Összevetés", "Comparison"), title: tr("Az egyik erős, a másik gyors", "One is strong, the other is fast"),
        text: tr("<p>A forgó gép <b>zárlatkor</b> rövid ideig a névlegesnél jóval többet tud adni, és forgó tömege is van.</p><p>A STATCOM <b>gyors</b>, és nincs benne kopó gép, de zárlatkor nem adhat többet a névlegesnél. Az új, „hálózatképző” változat már forgó tömeget is <b>utánoz</b>.</p>", "<p>In a <b>fault</b> the rotating machine can give far more than its rating for a short time, and it has rotating mass.</p><p>The STATCOM is <b>fast</b> and has no machine that wears, but in a fault it cannot give more than its rating. The new “grid-forming” version can even <b>imitate</b> rotating mass.</p>"),
        calc: tr("Németországban, <b>Opladenben</b> a hálózatképző STATCOM akkor is tartotta a feszültséget, amikor a zárlati teljesítmény a szokásos <b>negyedére</b> csökkent.", "At <b>Opladen</b> in Germany the grid-forming STATCOM held the voltage even when the short-circuit strength fell to a <b>quarter</b> of the usual.") + small("A gyártó, a Hitachi Energy közlése egy ±300 Mvar-os készülékről.", "Stated by the manufacturer, Hitachi Energy, about a device of ±300 Mvar.") },
      { id: "why", cam: "all", on: W, inset: "q", set: 102,
        kick: tr("Mire jó?", "What is it good for?"), title: tr("Ahol bezár egy erőmű, hiány marad utána", "Where a plant closes, it leaves a gap"),
        text: tr("<p>A bezárt széntüzelésű erőművek helyén kész a hálózati csatlakozás. Sok helyen a régi <b>generátort</b> alakítják át, vagy új gépet tesznek mellé.</p><p>Egyik készülék sem pótolja a hiányzó <b>termelést</b>. Azt teszik lehetővé, hogy a szél és a nap energiája biztonságosan átjusson a hálózaton.</p>", "<p>Closed coal plants leave a ready grid connection behind. In many places the old <b>generator</b> is converted, or a new machine is put next to it.</p><p>Neither device replaces missing <b>generation</b>. They make it possible for the energy of wind and sun to get through the grid safely.</p>"),
        calc: say(p.stat, "a STATCOM", "the STATCOM") + small("Magas feszültségnél a készülék elnyeli a meddő teljesítményt, alacsonynál adja. Számolva.", "At high voltage the device absorbs reactive power, at low voltage it supplies it. Calculated.") }
    ];
  }
  function qInset(st) {
    var p = T.synPhysics(st.v), F = ' font-size="10.5" font-family="inherit"', row = function (y, t, v) { var w = Math.abs(v) / D.Q * 100; return '<text x="0" y="' + (y + 11) + '" fill="#a3b6b1"' + F + ">" + t + ": " + (p.on ? (v > 0 ? "+" : "\u2212") + nf(Math.abs(v), 0) : "0") + ' Mvar</text><rect x="3" y="' + (y + 15) + '" width="200" height="10" rx="3" fill="#26323a"/><rect x="' + (v < 0 ? 103 - w : 103).toFixed(1) + '" y="' + (y + 15) + '" width="' + w.toFixed(1) + '" height="10" rx="3" fill="' + (v < 0 ? "#c3a6ff" : "#ffcf6b") + '"/><path d="M103 ' + (y + 13) + ' v14" stroke="#dfe9ee"/>'; };
    return "<h4>" + tr("Meddő teljesítmény", "Reactive power") + '</h4><svg viewBox="0 0 210 76">' + row(0, tr("forgó gép", "rotating machine"), p.syn) + row(30, "STATCOM", p.stat) + '<text x="0" y="74" fill="#8ea3ad"' + F + ">" + tr("← elnyel", "← absorbs") + '</text><text x="206" y="74" fill="#8ea3ad" text-anchor="end"' + F + ">" + tr("ad →", "supplies →") + "</text></svg>";
  }

  function apply(st, c) {
    var p = T.synPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, show = function (id, on) { each(id, function (e) { e.style.display = on ? "" : "none"; }); };
    show("up", p.q > 0); show("dn", p.q < 0); each("volt", function (e) { e.textContent = nf(p.kV, 0) + " kV"; }); each("mod", function (e) { e.style.animationPlayState = p.on ? "" : "paused"; });
    var y = 790 + (100 - p.V) * 14, x = -26; each("c0", function (e) { e.setAttribute("d", "M" + (x + 60) + " 790 Q" + (x + 285) + " " + (790 + (y - 790) * 0.25).toFixed(1) + " " + (x + 510) + " " + y.toFixed(1)); });
    each("w1", function (e) { e.setAttribute("d", wavePath(584, 816, 70 * (1 + 5 * (p.E - p.V) / p.V), 492)); });
    each("wt", function (e) { e.textContent = p.q > 0 ? tr("nagyobb hullám: ad", "bigger wave: supplies") : p.q < 0 ? tr("kisebb hullám: elnyel", "smaller wave: absorbs") : tr("egyforma hullám: nem avatkozik be", "equal waves: it does not act"); });
    el.style.setProperty("--fl", (1.6 - 0.9 * Math.abs(p.q)).toFixed(2));
  }

  T.register("syn", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 95, max: 105, step: 0.5, def: 98, hu: "A hálózat feszültsége", en: "Voltage of the grid", fmt: function (v) { return nf(v, v % 1 ? 1 : 0) + tr("\u00a0%", "%"); } },
    insets: [{ id: "q", pos: "l", w: 226, dyn: true, html: qInset }],
    aria: function () { return tr("Szinkronkompenzátor lendkerékkel és egy STATCOM animált rajza egy 400 kV-os hálózaton, lépésenként nagyítva", "Animated drawing of a synchronous condenser with flywheel and a STATCOM on a 400 kV grid, zoomed step by step"); },
    src: function () { return tr("Szemléltető példa: két ±300 Mvar-os készülék egy 400 kV-os csomóponton; nem egy konkrét állomás, és nem méretarányos rajz.", "Illustrative example: two devices of ±300 Mvar at a 400 kV node; not a specific station, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
