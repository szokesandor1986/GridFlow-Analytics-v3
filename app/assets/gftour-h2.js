/* EuroPhase – vezetett jelenet: hidrogénlánc (E28f), a GFTour nyilvántartásába regisztrálva: elektrolizáló, sókaverna, gázturbina.
   A csúszka a fölösleges villamos teljesítmény: ettől függ, mennyi hidrogén készül, és ebből később mennyi villamos energia lesz. A fizika tiszta függvény (GFTour.h2Physics); levezetés és források: docs/40.
   Példarendszer, nem egy konkrét telep; Európában ilyen teljes lánc nagyban még nem működik. Nem mérés. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // PM: az elektrolizáló névleges teljesítménye (MW); e: villamos energia egy kg hidrogénhez (kWh); H: alsó fűtőérték (kWh/kg); eta: a kombinált ciklusú gázturbina hatásfoka (a koncepció 10. fejezete);
  // cav: egy sókaverna használható készlete (t); wat, ox: víz és oxigén egy kg hidrogénhez a kémiai egyenletből; comp: sűrítés 30-ról 170 barra, kWh/kg (számolt, nincs a körhatásfokban)
  var D = { PM: 100, e: 52, H: 33.33, eta: 0.55, cav: 1000, wat: 18.015 / 2.016, ox: 15.999 / 2.016, rho: 0.0899, gas: { v: 10, m: 13.3 }, bat: 91, phs: 75 };
  D.comp = 8.314 * 300 * Math.log(170 / 30) / 2.016e-3 / 3.6e6 / 0.65;
  D.el = D.H / D.e; D.round = D.el * D.eta;
  T.h2Physics = function (P) {
    P = Math.max(0, Math.min(D.PM, +P || 0));
    var m = P * 1000 / D.e;                                                                                               // kg/h
    return { P: P, on: P > 0, m: m, water: m * D.wat, ox: m * D.ox, chem: P * D.el, heat: P * (1 - D.el), back: P * D.round, stack: P * D.el * (1 - D.eta), days: P ? D.cav * 1000 / m / 24 : Infinity };
  };
  D.store = D.cav * D.H / 1000; D.out = D.store * D.eta; T.H2 = D;                                                          // GWh a kavernában, és ennyi villamos energia lesz belőle

  // ---------------------------------------------------------------- rajz (talajszint y = 350)
  var G = 350, AX = 262;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }                                            // részletfelirat: telefonon az áttekintő lépésekben nem látszik
  function ib(x, y, t, a, id, dk) { return '<text x="' + x + '" y="' + y + '" class="ib' + (dk ? " dk" : "") + '" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function pipe(d, cls) { return '<path class="pip ' + (cls || "") + '" d="' + d + '"/>'; }
  function flow(d, cls, id) { return '<path class="air fl ' + cls + '"' + (id ? ' data-k="' + id + '"' : "") + ' d="' + d + '"/>'; }
  function both(d, p, f, id) { return pipe(d, p) + flow(d, f, id); }
  function wire(d, id) { return '<g class="e"><path class="elb" d="' + d + '"/><path class="el"' + (id ? ' data-k="' + id + '"' : "") + ' d="' + d + '"/></g>'; }
  function frac(i, a) { return (0.37 + i * a) % 1; }
  function pylon(x, h) { return '<path class="ln" d="M' + (x - 11) + " " + G + " L" + x + " " + (G - h) + " L" + (x + 11) + " " + G + " M" + (x - 17) + " " + (G - h + 16) + " H" + (x + 17) + " M" + (x - 12) + " " + (G - h + 32) + " H" + (x + 12) + " M" + (x - 8) + " " + (G - 34) + " L" + (x + 5) + " " + (G - 70) + " M" + (x + 8) + " " + (G - 34) + " L" + (x - 5) + " " + (G - 70) + '"/>'; }
  function mill(x, h, r, ph) {
    var y = G - h, b = ""; for (var i = 0; i < 3; i++) b += '<path class="w" d="M0 0 C' + (r * 0.05).toFixed(1) + " " + (-r * 0.14).toFixed(1) + " " + (r * 0.07).toFixed(1) + " " + (-r * 0.5).toFixed(1) + " 0 " + -r + " C" + (-r * 0.03).toFixed(1) + " " + (-r * 0.6).toFixed(1) + " " + (-r * 0.03).toFixed(1) + " " + (-r * 0.2).toFixed(1) + ' 0 0 Z" transform="translate(' + x + " " + y + ") rotate(" + (ph + i * 120) + ')"/>';
    return '<path class="w" d="M' + (x - 4) + " " + G + " L" + (x - 2) + " " + y + " H" + (x + 2) + " L" + (x + 4) + " " + G + ' Z"/><g class="spin" data-k="spin" style="--rs:6s;transform-origin:' + x + "px " + y + 'px">' + b + '</g><circle class="w" cx="' + x + '" cy="' + y + '" r="4"/>';
  }
  // elektrolizáló csarnok: négy cellaköteg, alul víz, fölül két gáz
  function hall() {
    var s = '<g data-p="hall"><path class="w o" d="M196 ' + G + ' V236 L300 212 L404 236 V350 Z"/><path class="ln thin" d="M196 236 H404"/></g><g data-p="stack">', i, j, x;
    for (i = 0; i < 4; i++) { x = 214 + i * 46; s += '<rect class="w" x="' + x + '" y="276" width="34" height="52" rx="2"/>'; for (j = 1; j < 9; j++) s += '<path class="ln thin" d="M' + (x + j * 3.8).toFixed(1) + ' 279 V325"/>'; s += '<path class="ln m" d="M' + (x - 3) + " 273 H" + (x + 37) + " M" + (x - 3) + " 331 H" + (x + 37) + '"/>'; }
    s += both("M150 372 H390 M231 372 V331 M277 372 V331 M323 372 V331 M369 372 V331", "wt", "wat", "hf") + both("M223 273 V256 H176 V196 M269 273 V256 H223 M315 273 V256 H269 M361 273 V256 H315", "ox", "oxy", "hf") + both("M239 273 V262 H430 M285 273 V262 M331 273 V262 M377 273 V262", "hy", "h2f", "hf");
    return s + dt(142, 377, tr("víz", "water"), "end") + dt(170, 180, tr("oxigén a levegőbe", "oxygen to the air"), "start") + mu(312, 204, tr("elektrolizáló", "electrolyser"), "middle") + "</g>";
  }
  function field() {
    return '<g data-p="wind">' + mill(22, 190, 74, 14) + mill(104, 158, 62, 52) + mu(60, 62, tr("fölösleges szélenergia", "surplus wind energy"), "middle") + '</g><g data-p="feed">' + wire("M30 356 H176 V310 H210", "ef") + k(112, 344, "", "middle", "pin") + "</g>";
  }
  // sűrítő, kút, sókaverna: a pontok a hidrogén
  function cave() {
    var s = '<g data-p="salt"><path class="h-salt" d="M-900 402 H2400 V596 H-900 Z"/>' + dt(168, 424, tr("sóréteg", "salt layer"), "middle") + "</g>", i, a, r, pts = "";
    s += '<g data-p="comp"><circle class="w" cx="450" cy="262" r="20"/><path class="ln" d="M434 252 L466 258 M434 272 L466 266"/><path class="w" d="M428 ' + G + " V322 H472 V" + G + ' Z M446 322 V282 H454 V322 Z"/>' + mu(450, 232, tr("sűrítő", "compressor"), "middle") + "</g>";
    s += '<g data-p="cav">' + both("M470 262 H520 V430", "hy", "h2f", "hf") + '<path class="w" d="M510 350 H530 V334 H510 Z"/><path class="h-cav" d="M520 420 C536 428 566 446 572 482 C578 526 560 572 520 578 C480 572 462 526 468 482 C474 446 504 428 520 420 Z"/><g data-k="gas">';
    for (i = 0; i < 90; i++) { a = 2 * Math.PI * frac(i, 0.7548777); r = Math.sqrt(frac(i, 0.5698403)); pts += '<circle class="h-dot" cx="' + (520 + 45 * r * Math.cos(a)).toFixed(1) + '" cy="' + (506 + 62 * r * Math.sin(a)).toFixed(1) + '" r="' + (1.5 + (i % 3) * 0.5) + '"/>'; }
    return s + pts + "</g>" + mu(586, 500, tr("sókaverna", "salt cavern"), "start") + k(586, 520, nf(D.cav, 0) + " t", "start") + "</g>";
  }
  function plant() {
    var s = '<g data-p="draw">' + both("M520 412 V300 H706 V282", "hy", "h2f", "bf") + "</g>", i, x, q = "";
    s += '<g data-p="turb"><path class="ln m" d="M628 ' + AX + ' H868"/><path class="w" d="M640 ' + (AX - 34) + " L690 " + (AX - 16) + " V" + (AX + 16) + " L640 " + (AX + 34) + ' Z"/><path class="w" d="M722 ' + (AX - 16) + " L790 " + (AX - 38) + " V" + (AX + 38) + " L722 " + (AX + 16) + ' Z"/><path class="w o" d="M690 ' + (AX - 24) + " H722 V" + (AX + 24) + ' H690 Z"/>';
    for (i = 1; i < 6; i++) { x = 640 + i * 8.6; q += "M" + x.toFixed(1) + " " + (AX - 34 + i * 3 + 3) + " V" + (AX + 34 - i * 3 - 3) + " "; } for (i = 1; i < 6; i++) { x = 722 + i * 11.6; q += "M" + x.toFixed(1) + " " + (AX - 16 - i * 3.7 + 3).toFixed(1) + " V" + (AX + 16 + i * 3.7 - 3).toFixed(1) + " "; }
    s += '<g class="rot" data-k="rot" style="--rs:.8s"><path class="bs ln" d="' + q + '"/></g><path class="flame" d="M698 276 c12 -4 22 -10 22 -14 c0 -5 -10 -9 -22 -12 Z"/>' + flow("M604 236 H640 M604 288 H640", "wat", "bf") + '<path class="w" d="M630 ' + G + " V" + (AX + 44) + " H870 V" + G + ' Z"/>' + mu(706, 206, tr("gázturbina", "gas turbine"), "middle") + dt(600, 240, tr("levegő", "air"), "end") + "</g>";
    s += '<g data-p="exh">' + both("M790 " + (AX - 8) + " H806 V150", "ex", "exg", "bf") + dt(806, 138, tr("vízgőz és nitrogén", "water vapour and nitrogen"), "middle") + "</g>";
    return s + '<g data-p="gen"><rect class="w" x="836" y="' + (AX - 24) + '" width="58" height="48" rx="4"/><circle class="ln" cx="865" cy="' + AX + '" r="13"/><path class="ln" d="M858 ' + AX + ' q3.5 -8 7 0 t7 0"/>' + mu(865, 226, tr("generátor", "generator"), "middle") + '</g><g data-p="grid">' + wire("M894 " + AX + " H920 V188 H950", "bw") + pylon(958, 178) + mu(958, 160, tr("hálózat", "grid"), "middle") + "</g>";
  }

  // ---- egy cella közelről: bal oldalon oxigén, jobb oldalon hidrogén
  function cellPanel() {
    var x = -32, s = '<rect class="pnl" x="' + x + '" y="640" width="540" height="300" rx="10"/>' + k(x + 24, 670, tr("egy cella közelről", "one cell up close"), "start"), i;
    s += '<path class="h-wat" d="M100 700 H236 V880 H100 Z M244 700 H380 V880 H244 Z"/><path class="w" d="M92 692 H104 V888 H92 Z M376 692 H388 V888 H376 Z"/><path class="h-mem" d="M234 692 H246 V888 H234 Z"/>';
    s += '<path class="ln m" d="M98 692 V678 H190 M382 692 V678 H290"/><rect class="w" x="190" y="668" width="100" height="20" rx="3"/>' + ib(202, 683, "+") + ib(278, 683, "−") + mu(240, 662, tr("áramforrás", "power supply"), "middle") + '<g data-k="bub">';
    for (i = 0; i < 9; i++) s += '<circle class="h-o" cx="' + (112 + (i % 3) * 10) + '" cy="' + (872 - i * 17) + '" r="6.5" style="animation-delay:-' + (2.4 * frac(i, 0.618)).toFixed(2) + 's"/>';
    for (i = 0; i < 18; i++) s += '<circle class="h-h" cx="' + (344 + (i % 4) * 8) + '" cy="' + (874 - i * 9) + '" r="4.2" style="animation-delay:-' + (2.4 * frac(i, 0.618)).toFixed(2) + 's"/>';
    for (i = 0; i < 4; i++) s += flow("M170 " + (730 + i * 40) + " H318", "h2f", "hf");
    s += "</g>" + mu(84, 790, tr("oxigén", "oxygen"), "end") + mu(396, 790, tr("hidrogén", "hydrogen"), "start") + mu(240, 912, tr("hártya: csak a hidrogén magja jut át", "membrane: only the hydrogen nucleus gets through"), "middle");
    return s;
  }
  // ---- mennyi marad: 100 egységből
  var RX = 760, RS = 2.9;
  function roundPanel() {
    var s = '<rect class="pnl" x="548" y="640" width="540" height="300" rx="10"/>' + k(572, 670, tr("mi marad 100 kWh-ból?", "what is left of 100 kWh?"), "start");
    [[tr("fölösleges energia", "surplus energy"), 100, "h-b0"], [tr("hidrogénben", "in hydrogen"), 100 * D.el, "h-b1"], [tr("újra a hálózaton", "back on the grid"), 100 * D.round, "h-b2"]].forEach(function (q, i) { var y = 690 + i * 44; s += k(RX - 12, y + 21, q[0], "end") + '<rect class="' + q[2] + '" x="' + RX + '" y="' + y + '" width="' + (q[1] * RS).toFixed(1) + '" height="30" rx="3"/>' + (i ? '<rect class="h-lost" x="' + (RX + q[1] * RS + 2).toFixed(1) + '" y="' + y + '" width="' + ((100 - q[1]) * RS - 2).toFixed(1) + '" height="30" rx="3"/>' : "") + ib(RX + q[1] * RS - 8, y + 21, nf(q[1], 0), "end", "", true); });
    s += '<path class="ln thin" d="M572 832 H1064"/>' + mu(572, 854, tr("összehasonlításul, oda-vissza:", "for comparison, there and back:"), "start");
    [[tr("szivattyús tározó", "pumped storage"), D.phs], [tr("akkumulátor", "battery"), D.bat]].forEach(function (q, i) { var y = 866 + i * 32; s += mu(RX - 12, y + 16, q[0], "end") + '<rect class="wc-f" x="' + RX + '" y="' + y + '" width="' + (q[1] * RS).toFixed(1) + '" height="22" rx="3"/>' + ib(RX + q[1] * RS - 8, y + 16, nf(q[1], 0), "end"); });
    return s;
  }
  // ---- mire jó még: gyárak
  function usePanel() {
    var x = 1128, s = '<rect class="pnl" x="' + x + '" y="640" width="540" height="300" rx="10"/><path class="ln" d="M' + (x + 14) + " 880 H" + (x + 526) + '"/>', q = [x + 80, x + 270, x + 450];
    s += '<rect class="w o" x="' + (x + 236) + '" y="672" width="68" height="40" rx="5"/>' + ib(x + 270, 698, "H₂") + both("M" + (x + 236) + " 692 H" + q[0] + " V768", "hy", "h2f", "hf") + both("M" + q[1] + " 712 V768", "hy", "h2f", "hf") + both("M" + (x + 304) + " 692 H" + q[2] + " V768", "hy", "h2f", "hf");
    s += '<path class="w" d="M' + (q[0] - 26) + " 880 L" + (q[0] - 18) + " 776 H" + (q[0] + 18) + " L" + (q[0] + 26) + ' 880 Z"/><path class="h-hot" d="M' + (q[0] - 20) + " 874 h40 l-3 -26 h-34 Z" + '"/>' + mu(q[0], 904, tr("acél", "steel"), "middle");
    s += '<path class="w" d="M' + (q[1] - 34) + " 880 V796 Q" + (q[1] - 20) + " 776 " + (q[1] - 6) + " 796 V880 Z M" + (q[1] + 4) + " 880 V796 Q" + (q[1] + 18) + " 776 " + (q[1] + 32) + ' 796 V880 Z"/><path class="b-tr" d="M' + (q[1] - 20) + " 862 q-12 -8 -8 -24 q14 4 10 22 q2 -16 14 -16 q-2 14 -14 18 Z" + '"/>' + mu(q[1], 904, tr("műtrágya", "fertiliser"), "middle");
    s += '<path class="w" d="M' + (q[2] - 30) + " 880 V782 h14 V880 Z M" + (q[2] - 8) + " 880 V802 h16 V880 Z M" + (q[2] + 14) + " 880 V772 h12 V880 Z" + '"/><path class="ln" d="M' + (q[2] - 16) + " 820 h8 M" + (q[2] + 8) + " 812 h6 M" + (q[2] - 16) + " 846 h8 M" + (q[2] + 8) + ' 846 h6"/>' + mu(q[2], 904, tr("finomító", "refinery"), "middle");
    return s;
  }

  function svg() {
    return '<path class="ground" d="M-900 ' + G + ' H2400 V1500 H-900 Z"/>' + cave() + field() + hall() + plant() + '<g data-p="cell">' + cellPanel() + '</g><g data-p="round">' + roundPanel() + '</g><g data-p="use">' + usePanel() + "</g>";
  }
  var CAM = { all: [-66, -72, 1110, 688.2], hall: [130, 158, 380, 235.6], cav: [244, 208, 640, 396.8], turb: [560, 94, 520, 322.4], cell: [-46, 615, 568, 352.2], round: [534, 615, 568, 352.2], use: [1114, 615, 568, 352.2] };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.h2Physics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, pc = function (v) { return nf(v, 0) + tr("\u00a0%", "%"); }, W = ["wind", "feed", "hall", "stack", "comp", "cav", "salt", "draw", "turb", "exh", "gen", "grid"];
    var off = tr("Most nincs fölösleges energia, ezért az elektrolizáló áll.", "There is no surplus energy now, so the electrolyser stands still."), mw = nf(p.P, 0) + " MW", t = function (kg) { return nf(kg / 1000, 1) + tr(" tonna", " tonnes"); };
    return [
      { id: "all", cam: "all", on: W, inset: "split", set: 80,
        kick: tr("Az egész", "The whole"), title: tr("Szélből gáz, gázból újra villamos energia", "From wind to gas, and from gas back to electricity"),
        text: tr("<p>Erős szélben néha több villamos energia készül, mint amennyi kell. A fölöslegből <b>hidrogént</b> lehet gyártani vízből.</p><p>A gáz hetekig eláll egy föld alatti üregben. Szélcsendben egy <b>gázturbina</b> elégeti, és újra villamos energia lesz belőle.</p>", "<p>In strong wind there is sometimes more electricity than needed. The surplus can be used to make <b>hydrogen</b> from water.</p><p>The gas keeps for weeks in an underground cavern. When there is no wind, a <b>gas turbine</b> burns it and it becomes electricity again.</p>"),
        calc: (p.on ? tr("<b>" + mw + "</b> fölöslegből óránként <b>" + t(p.m) + "</b> hidrogén lesz.", "<b>" + mw + "</b> of surplus make <b>" + t(p.m) + "</b> of hydrogen per hour.") : off) + small("Számolt példa, egy kg hidrogénhez " + D.e + " kWh-val. Európában ilyen teljes lánc nagyban még nem működik, csak a részei. A csúszka a fölösleges teljesítmény.", "Calculated example with " + D.e + " kWh per kg of hydrogen. No complete chain of this size works in Europe yet, only its parts. The slider is the surplus power.") },
      { id: "cell", cam: "cell", on: ["cell"], set: 80,
        kick: tr("Vízbontás", "Splitting water"), title: tr("A villamos energia szétszedi a vizet", "Electricity takes water apart"),
        text: tr("<p>A víz hidrogénből és oxigénből áll. Ha feszültséget kapcsolunk rá, <b>szétválik</b>: az egyik oldalon oxigén, a másikon hidrogén buborékol.</p><p>A kettő közt vékony <b>hártya</b> van. Ez tartja külön a két gázt, mert együtt robbanásveszélyesek.</p>", "<p>Water is made of hydrogen and oxygen. When a voltage is applied, it <b>splits</b>: oxygen bubbles up on one side and hydrogen on the other.</p><p>Between the two there is a thin <b>membrane</b>. It keeps the two gases apart, because together they can explode.</p>"),
        calc: tr("Egy kg hidrogénhez <b>" + nf(D.wat, 0) + " kg víz</b> kell, és <b>" + nf(D.ox, 0) + " kg oxigén</b> marad mellette.", "One kg of hydrogen needs <b>" + nf(D.wat, 0) + " kg of water</b> and leaves <b>" + nf(D.ox, 0) + " kg of oxygen</b>.") + small("A kémiai egyenletből számolva; a valóságban a tisztítás és a hűtés miatt több víz kell.", "Calculated from the chemical equation; in reality more water is needed for cleaning and cooling.") },
      { id: "hall", cam: "hall", on: ["feed", "hall", "stack"], inset: "split", set: 80,
        kick: tr("Elektrolizáló", "Electrolyser"), title: tr("Sok száz cella egymás mellé préselve", "Many hundreds of cells pressed together"),
        text: tr("<p>Egy cella keveset termel, ezért sokat <b>kötegbe</b> fognak, a kötegekből pedig csarnokot töltenek meg.</p><p>Jól követi a szelet: gyorsan fel és le lehet szabályozni. A felhasznált energia harmada viszont <b>hővé</b> válik.</p>", "<p>One cell makes little, so many are bound into a <b>stack</b>, and a hall is filled with stacks.</p><p>It follows the wind well: it can be turned up and down quickly. But a third of the energy used becomes <b>heat</b>.</p>"),
        calc: (p.on ? tr(mw + "-ból <b>" + nf(p.chem, 0) + " MW</b> kerül a hidrogénbe, " + nf(p.heat, 0) + " MW hő. Hatásfok: <b>" + pc(100 * D.el) + "</b>.", "Of " + mw + ", <b>" + nf(p.chem, 0) + " MW</b> goes into the hydrogen and " + nf(p.heat, 0) + " MW is heat. Efficiency: <b>" + pc(100 * D.el) + "</b>.") : off) + small("33,3 kWh/kg fűtőérték és " + D.e + " kWh/kg felvétel. Létező példa: Ludwigshafen (BASF), 54 MW, 72 köteg, 2025 óta.", "33.3 kWh/kg calorific value and " + D.e + " kWh/kg consumed. An existing example: Ludwigshafen (BASF), 54 MW, 72 stacks, since 2025.") },
      { id: "cav", cam: "cav", on: ["comp", "cav", "salt"], inset: "split", set: 80,
        kick: tr("Sókaverna", "Salt cavern"), title: tr("Egy üreg a sóban, hetekre elegendő energiával", "A cavern in the salt with energy for weeks"),
        text: tr("<p>A hidrogént összenyomják, és mélyen a föld alatt, <b>sórétegbe mosott</b> üregben tárolják. A só jól zár, ezért a gáz nem szökik el.</p><p>Az angliai Teesside-ban <b>1970</b> óta tartanak így hidrogént a vegyiparnak.</p>", "<p>The hydrogen is compressed and stored deep underground in a cavern <b>washed into a salt layer</b>. Salt seals well, so the gas does not escape.</p><p>At Teesside in England hydrogen has been kept like this for the chemical industry since <b>1970</b>.</p>"),
        calc: tr("Egy " + nf(D.cav, 0) + " tonnás üregben <b>" + nf(D.store, 0) + " GWh</b> van.", "A cavern of " + nf(D.cav, 0) + " tonnes holds <b>" + nf(D.store, 0) + " GWh</b>.") + " " + (p.on ? tr(mw + " fölösleggel <b>" + nf(p.days, 0) + " nap</b> alatt telik meg.", "With " + mw + " of surplus it fills in <b>" + nf(p.days, 0) + " days</b>.") : off) + small("A tervezett angliai HySecure-kaverna több mint 1000 tonnás. A sűrítés kilogrammonként még kb. " + nf(D.comp, 0) + " kWh (számolva).", "The planned HySecure cavern in England is for more than 1,000 tonnes. Compression takes about " + nf(D.comp, 0) + " kWh more per kilogram (calculated).") },
      { id: "turb", cam: "turb", on: ["draw", "turb", "exh", "gen", "grid"], inset: "split", set: 80,
        kick: tr("Gázturbina", "Gas turbine"), title: tr("Ha elég, újra víz lesz belőle", "When it burns, it turns back into water"),
        text: tr("<p>A hidrogén égésekor <b>vízgőz</b> keletkezik, szén-dioxid nem. A forró gáz megforgatja a turbinát, akárcsak egy gázerőműben.</p><p>A hidrogén gyorsabban ég a földgáznál, ezért más égő kell hozzá. Franciaországban egy <b>12 MW-os</b> próbaturbina már tiszta hidrogénnel is járt.</p>", "<p>Burning hydrogen gives <b>water vapour</b> and no carbon dioxide. The hot gas turns the turbine just as in a gas plant.</p><p>Hydrogen burns faster than natural gas, so it needs a different burner. In France a <b>12 MW</b> test turbine has already run on pure hydrogen.</p>"),
        calc: (p.on ? tr("Az egy óra alatt készült hidrogénből <b>" + nf(p.back, 0) + " MWh</b> villamos energia lesz.", "The hydrogen made in one hour gives <b>" + nf(p.back, 0) + " MWh</b> of electricity.") : off) + small("Számolva, " + pc(100 * D.eta) + "-os kombinált ciklusú erőművel (feltevés). A próbaturbina: HYFLEXPOWER, Saillat.", "Calculated with a combined-cycle plant of " + pc(100 * D.eta) + " (assumption). The test turbine: HYFLEXPOWER, Saillat.") },
      { id: "round", cam: "round", on: ["round"], set: 80,
        kick: tr("Mennyi marad?", "How much is left?"), title: tr("Százból harmincöt jön vissza", "Of a hundred, thirty-five come back"),
        text: tr("<p>Kétszer alakítjuk át az energiát, és mindkétszer <b>veszítünk</b>. Ezért napi tárolásra nem ez a jó megoldás: az akkumulátor és a szivattyús tározó sokkal többet ad vissza.</p><p>A hidrogén ott erős, ahol <b>hetekre</b> kell eltenni az energiát.</p>", "<p>The energy is converted twice, and we <b>lose</b> some both times. So this is not the right choice for daily storage: batteries and pumped storage give back much more.</p><p>Hydrogen is strong where energy has to be kept for <b>weeks</b>.</p>"),
        calc: tr("Körhatásfok: " + pc(100 * D.el) + " · " + pc(100 * D.eta) + " = <b>" + nf(100 * D.round, 1) + " %</b>.", "Round trip: " + pc(100 * D.el) + " · " + pc(100 * D.eta) + " = <b>" + nf(100 * D.round, 1) + "%</b>.") + small("Sűrítés és tárolás nélkül számolva. A szivattyús tározó 75, az akkumulátor " + D.bat + " %-a a Dán Energiaügynökség adata.", "Calculated without compression and storage. The 75% of pumped storage and " + D.bat + "% of batteries are from the Danish Energy Agency.") },
      { id: "vol", cam: "cav", on: ["cav", "salt", "comp"], inset: "vol", set: 80,
        kick: tr("Könnyű gáz", "A light gas"), title: tr("Kilóra erős, köbméterre gyenge", "Strong by the kilogram, weak by the cubic metre"),
        text: tr("<p>A hidrogén a <b>legkönnyebb</b> gáz. Egy kilogrammban sok energia van, de ez a kilogramm óriási helyet foglal.</p><p>Ezért kell összenyomni, és ezért jó hozzá egy akkora üreg, amelybe egy <b>toronyház</b> is beleférne.</p>", "<p>Hydrogen is the <b>lightest</b> gas. A kilogram holds a lot of energy, but this kilogram takes up a huge space.</p><p>This is why it has to be compressed, and why a cavern that could hold a <b>tower block</b> suits it.</p>"),
        calc: tr("Egy köbméter hidrogénben <b>" + nf(D.rho * D.H, 0) + " kWh</b> van, ugyanennyi földgázban nagyjából <b>" + D.gas.v + " kWh</b>.", "A cubic metre of hydrogen holds <b>" + nf(D.rho * D.H, 0) + " kWh</b>, the same amount of natural gas roughly <b>" + D.gas.v + " kWh</b>.") + small("Rendes légköri nyomáson; 0,09 kg/m³ és 33,3 kWh/kg.", "At normal air pressure; 0.09 kg/m³ and 33.3 kWh/kg.") },
      { id: "use", cam: "use", on: ["use"], set: 80,
        kick: tr("A gyáraknak", "For factories"), title: tr("Sokszor jobb nem visszaalakítani", "Often it is better not to turn it back"),
        text: tr("<p>A <b>műtrágyagyárak</b> és a <b>finomítók</b> ma is rengeteg hidrogént használnak, és azt szinte mind földgázból készítik.</p><p>Az <b>acélgyártásban</b> a kokszot válthatja ki. Itt az első helyen spórol szén-dioxidot, és nem kell még egyszer átalakítani.</p>", "<p><b>Fertiliser plants</b> and <b>refineries</b> already use a lot of hydrogen, and nearly all of it is made from natural gas.</p><p>In <b>steelmaking</b> it can replace coke. Here it saves carbon dioxide directly, without a second conversion.</p>"),
        calc: tr("Ha gyárba megy, a befektetett energia <b>" + pc(100 * D.el) + "</b>-a hasznosul, ha villamos energiát csinálunk belőle, <b>" + pc(100 * D.round) + "</b>-a.", "In a factory <b>" + pc(100 * D.el) + "</b> of the energy put in is used; turned back into electricity, <b>" + pc(100 * D.round) + "</b>.") + small("Ugyanabból a számításból, a hidrogén fűtőértékére.", "From the same calculation, based on the calorific value of hydrogen.") },
      { id: "why", cam: "all", on: W, set: 80,
        kick: tr("Mire jó?", "What is it good for?"), title: tr("Nem a holnapi estére, hanem a téli szélcsendre", "Not for tomorrow evening but for a windless winter week"),
        text: tr("<p>Egy <b>borús, szélcsendes</b> téli hetet akkumulátorral nem lehet áthidalni. Egy sókaverna sok ezer akkumulátoros konténernyi energiát őriz.</p><p>Drága, és ma még alig van belőle. Az első nagy üzemek most épülnek Európában.</p>", "<p>A <b>cloudy, windless</b> winter week cannot be bridged with batteries. A salt cavern keeps the energy of many thousands of battery containers.</p><p>It is expensive, and there is hardly any of it today. The first large plants are being built in Europe now.</p>"),
        calc: tr("Egy teli üregből <b>" + nf(D.out, 0) + " GWh</b> villamos energia lesz: egy 41 MWh-s akkumulátortelep <b>" + nf(Math.round(D.out * 1000 / 41 / 50) * 50, 0) + "-szerese</b>.", "A full cavern gives <b>" + nf(D.out, 0) + " GWh</b> of electricity: <b>" + nf(Math.round(D.out * 1000 / 41 / 50) * 50, 0) + " times</b> a 41 MWh battery plant.") + small("Számolva; az akkumulátortelep az oldal 22 konténeres példagépe.", "Calculated; the battery plant is the example machine of this site with 22 containers.") }
    ];
  }
  function bars(rows, mx) {
    var F = ' font-size="10.5" font-family="inherit"';
    return '<svg viewBox="0 0 210 ' + (rows.length * 30 + 2) + '">' + rows.map(function (q, i) { var y = i * 30; return '<text x="0" y="' + (y + 11) + '" fill="#a3b6b1"' + F + ">" + q[0] + '</text><rect x="0" y="' + (y + 15) + '" width="206" height="10" rx="3" fill="#26323a"/><rect x="0" y="' + (y + 15) + '" width="' + Math.max(0, 206 * q[1] / mx).toFixed(1) + '" height="10" rx="3" fill="' + q[2] + '"/>'; }).join("") + "</svg>";
  }
  function splitInset(st) {
    var p = T.h2Physics(st.v), c = "#7fd0c8";
    return "<h4>" + tr("Egy óra alatt", "In one hour") + "</h4>" + bars([[tr("hidrogén: ", "hydrogen: ") + nf(p.m / 1000, 1) + " t", p.m, c], [tr("víz: ", "water: ") + nf(p.water / 1000, 0) + " t", p.water, "#5aa8ff"], [tr("később villamos energia: ", "electricity later: ") + nf(p.back, 0) + " MWh", p.back * 480, "#ffcf6b"]], 17600);
  }
  function volInset() {
    return "<h4>" + tr("Mennyi energia van benne?", "How much energy is in it?") + "</h4>" + bars([[tr("1 kg hidrogén: 33 kWh", "1 kg of hydrogen: 33 kWh"), 33.3, "#7fd0c8"], [tr("1 kg földgáz: 13 kWh", "1 kg of natural gas: 13 kWh"), D.gas.m, "#8ea3ad"], [tr("1 m³ hidrogén: 3 kWh", "1 m³ of hydrogen: 3 kWh"), 3, "#7fd0c8"], [tr("1 m³ földgáz: 10 kWh", "1 m³ of natural gas: 10 kWh"), D.gas.v, "#8ea3ad"]], 34);
  }

  function apply(st, c) {
    var p = T.h2Physics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, show = function (id, on) { each(id, function (e) { e.style.display = on ? "" : "none"; }); };
    ["hf", "ef", "bub"].forEach(function (id) { show(id, p.on); }); each("spin", function (e) { e.style.animationPlayState = p.on ? "" : "paused"; });
    each("pin", function (e) { e.textContent = p.on ? nf(p.P, 0) + " MW" : tr("nincs fölösleg", "no surplus"); });
    el.style.setProperty("--fl", ".9");
  }

  T.register("h2", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: D.PM, step: 5, def: 80, hu: "Fölösleges teljesítmény", en: "Surplus power", fmt: function (v) { return nf(v, 0) + " MW"; } },
    insets: [{ id: "split", pos: "l", w: 226, dyn: true, html: splitInset }, { id: "vol", pos: "l", w: 226, html: volInset }],
    aria: function () { return tr("Hidrogénlánc animált rajza szélerőművekkel, elektrolizálóval, sókavernával és gázturbinával, lépésenként nagyítva", "Animated drawing of a hydrogen chain with wind turbines, electrolyser, salt cavern and gas turbine, zoomed step by step"); },
    src: function () { return tr("Szemléltető példarendszer: 100 MW-os elektrolizáló, 1000 tonnás sókaverna, 55 %-os gázturbinás erőmű; nem egy konkrét telep, és nem méretarányos rajz.", "Illustrative example system: electrolyser of 100 MW, salt cavern of 1,000 tonnes, gas turbine plant of 55%; not a specific site, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
