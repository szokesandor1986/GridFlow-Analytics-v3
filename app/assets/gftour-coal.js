/* EuroPhase – vezetett jelenet: kőszén- és lignittüzelésű gőzerőműblokk (E21), a GFTour nyilvántartásába regisztrálva.
   hard: kőszén; lig: lignit. A csúszka a terhelés. A fizika tiszta függvény (GFTour.coalPhysics); levezetés és források: docs/40.
   Szemléltető példablokkok, közölt adatokhoz igazítva; nem egy konkrét erőmű mérése. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // P: nettó, G: bruttó teljesítmény (MW); e: nettó hatásfok; H: fűtőérték (MJ/kg); c: kg CO2/GJ; w: víztartalom; s: kéntartalom; st: füstgázveszteség; lo: legkisebb terhelés (%); cold: hidegindítás (óra)
  var D = {
    hard: { P: 850, G: 912, e: 0.46, H: 27.3, c: 94.3, w: 0.08, s: 0.01, st: 0.06, lo: 25, cold: 6, p: 275, t: 600, rh: 620 },
    lig: { P: 1050, G: 1100, e: 0.43, H: 8.85, c: 113.1, w: 0.55, s: 0.005, st: 0.10, lo: 40, cold: 9, p: 272, t: 600, rh: 605 }
  };
  var A = 0.06, DESOX = 0.97, WAGON = 60, GAS = { e: 0.59, c: 56.1 };        // A: a tüzelő terheléstől független része; GAS: kombinált ciklusú gázerőmű összehasonlításnak
  T.coalPhysics = function (v, k) {
    var d = D[k] || D.hard, L = Math.max(0, Math.min(100, +v || 0)) / 100, run = 100 * L >= d.lo - 1e-9, x = run ? 1 : 0;
    var P = x * d.P * L, F = x * d.P / d.e * (A + (1 - A) * L), own = x * (d.G - d.P) * (0.4 + 0.6 * L), stack = d.st * F, t = F / d.H * 3.6, co2 = F * d.c * 3.6 / 1000;
    return { L: L, run: run, P: P, G: P + own, fuel: F, own: own, stack: stack, cool: F - P - own - stack, eta: F ? P / F : 0, coal: t, water: t * d.w, wagons: t / WAGON, co2: co2, perMWh: P ? 1000 * co2 / P : 0, so2: t * d.s * 2, so2out: t * d.s * 2 * (1 - DESOX), Pmin: d.P * d.lo / 100 };
  };
  T.COAL = { D: D, A: A, DESOX: DESOX, WAGON: WAGON, GAS: GAS, gasPerMWh: GAS.c * 3.6 / GAS.e };

  // ---------------------------------------------------------------- rajz (talajszint y = 350; balról jobbra: kémény, füstgáztisztítás, kazán, szén, turbinasor, hűtőtorony; alatta két ábra)
  var G = 350, AX = 222;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function pipe(d, cls) { return '<path class="pip ' + (cls || "") + '" d="' + d + '"/>'; }
  function flow(d, cls) { return '<path class="air fl ' + cls + '" data-k="fl" d="' + d + '"/>'; }
  function both(d, p, f) { return pipe(d, p) + flow(d, f); }
  function turb(x, l, y0, y1) { var s = "", i, u, r; for (i = 1; i < 5; i++) { u = i / 5; r = y0 + (y1 - y0) * u; s += "M" + (x + l * u).toFixed(1) + " " + (AX - r + 3).toFixed(1) + " V" + (AX + r - 3).toFixed(1); } return '<path class="w" d="M' + x + " " + (AX - y0) + " L" + (x + l) + " " + (AX - y1) + " V" + (AX + y1) + " L" + x + " " + (AX + y0) + ' Z"/><path class="ln thin" d="' + s + '"/>'; }
  function flame(x, y, k) { return '<path class="flame" data-k="on" d="M' + x + " " + y + " c" + (-9 * k) + " " + (-10 * k) + " " + (-4 * k) + " " + (-20 * k) + " 0 " + (-30 * k) + " c" + (2 * k) + " " + (8 * k) + " " + (12 * k) + " " + (14 * k) + " " + (10 * k) + " " + (24 * k) + " c" + (-1 * k) + " " + (5 * k) + " " + (-6 * k) + " " + (7 * k) + " " + (-10 * k) + " " + (6 * k) + ' Z"/>'; }
  function lumps(pts, r) { return pts.map(function (q, i) { return '<circle class="cl" cx="' + q[0] + '" cy="' + q[1] + '" r="' + (r + (i % 3) * 0.6) + '"/>'; }).join(""); }

  // szén-dioxid: kg/MWh, 0–1200 = 330 képpont
  var CX = 170, CS = 300 / 1200;
  function co2Panel() {
    var s = '<rect class="pnl" x="30" y="470" width="470" height="291" rx="10"/>' + mu(54, 498, tr("szén-dioxid, kg minden MWh villamos energiára", "carbon dioxide, kg per MWh of electricity"), "start"), rows = [["lig", tr("lignit", "lignite")], ["hard", tr("kőszén", "hard coal")], ["gas", tr("gázerőmű", "gas plant")]];
    [0, 400, 800, 1200].forEach(function (v) { var x = CX + v * CS; s += '<path class="ln thin gr" d="M' + x + ' 516 V712"/>' + mu(x, 734, nf(v, 0), "middle"); });
    rows.forEach(function (r, i) { var y = 528 + i * 62; s += k(CX - 10, y + 24, r[1], "end") + '<rect class="co-' + r[0] + '" data-k="co-' + r[0] + '" x="' + CX + '" y="' + y + '" width="0" height="38" rx="3"/>' + mu(CX, y + 24, "", "start", "ct-" + r[0]).replace('class="mu"', 'class="mu hl"'); });
    return s;
  }
  // hatásfok a terhelés függvényében
  var EX = 584, EY = 706, EW = 440, EH = 190;
  function ex(l) { return (EX + EW * l / 100).toFixed(1); }
  function ey(e) { return (EY - EH * e / 50).toFixed(1); }
  function effPanel() {
    var s = '<rect class="pnl" x="524" y="470" width="540" height="291" rx="10"/>' + mu(548, 498, tr("nettó hatásfok, %", "net efficiency, %"), "start");
    [0, 10, 20, 30, 40, 50].forEach(function (v) { s += '<path class="ln thin gr" d="M' + EX + " " + ey(v) + " H" + (EX + EW) + '"/>' + (v % 20 ? "" : mu(EX - 8, +ey(v) + 4, nf(v, 0), "end")); });
    [0, 25, 50, 75, 100].forEach(function (v) { s += mu(ex(v), EY + 19, nf(v, 0), "middle"); }); s += mu(EX + EW, EY + 38, tr("terhelés, %", "load, %"), "end");
    ["hard", "lig"].forEach(function (id) { var d = "", l; for (l = D[id].lo; l <= 100; l += 5) d += (d ? " L" : "M") + ex(l) + " " + ey(100 * T.coalPhysics(l, id).eta); s += '<path class="crv c-' + id + '" data-k="ln-' + id + '" d="' + d + '"/><path class="ln thin" d="M' + ex(D[id].lo) + " " + (EY - 5) + " V" + (EY + 3) + '"/>'; });
    s += k(+ex(62), +ey(47.5), tr("kőszén", "hard coal"), "end") + k(+ex(75), +ey(35.5), tr("lignit", "lignite"), "start");
    return s + '<path class="ln thin" data-k="ef-c" d="M0 0"/><circle class="pq-d" data-k="ef-d" cx="0" cy="0" r="6.5"/>';
  }

  function svg() {
    var s = '<path class="ground" d="M-600 ' + G + ' H1800 V1000 H-600 Z"/>', i;
    // hűtés
    s += '<g data-p="cond">' + pipe("M622 262 V288 M682 262 V288", "stp") + flow("M622 262 V288", "stm") + flow("M682 262 V288", "stm") + both("M688 298 H836", "wt", "cw") + both("M836 316 H688", "wt", "cw") + '<rect class="w o" x="614" y="288" width="76" height="36" rx="6"/><path class="ln thin" d="M620 297 H684 M620 306 H684 M620 315 H684"/>' + mu(652, 342, tr("kondenzátor", "condenser"), "middle") + "</g>";
    s += '<g data-p="twr"><path class="w o" d="M820 ' + G + " C838 290 850 240 848 196 C847 172 842 158 838 146 H934 C930 158 925 172 924 196 C922 240 934 290 952 " + G + ' Z"/><path class="ln thin" d="M836 306 H936 M840 296 V306 M856 296 V306 M872 296 V306 M888 296 V306 M904 296 V306 M920 296 V306"/><path class="ln" d="M826 ' + G + " L836 332 L846 " + G + " L856 332 L866 " + G + " L876 332 L886 " + G + " L896 332 L906 " + G + " L916 332 L926 " + G + " L936 332 L946 " + G + '"/>' + flow("M868 292 C862 240 874 180 866 104", "vap") + flow("M902 292 C908 240 896 180 910 98", "vap") + mu(886, 266, tr("hűtőtorony", "cooling tower"), "middle") + "</g>";
    // hálózat
    s += '<g data-p="grid" class="e"><path class="w t" style="fill:none" d="M782 ' + G + " L791 188 H795 L804 " + G + '"/><path class="ln" d="M768 202 H818 M774 217 H812 M787 290 L798 240 M799 290 L788 240"/><path class="elb" d="M770 222 H777 V202"/><path class="el" data-k="el" d="M770 222 H777 V202"/>' + mu(793, 179, tr("hálózat", "grid"), "middle") + "</g>";
    // füstgáztisztítás, jobbról balra
    s += '<g data-p="stk"><path class="w o" d="M32 ' + G + " L38 84 H52 L58 " + G + ' Z"/>' + flow("M45 80 C38 56 54 40 46 14", "vap") + mu(66, 100, tr("kémény", "stack")) + "</g>";
    s += '<g data-p="fgd">' + both("M176 306 H138", "ex", "exg") + both("M112 212 V190 H76 V290 H56", "ex", "vap") + '<rect class="w o" x="88" y="212" width="48" height="138" rx="5"/><path class="ln thin" d="M94 236 H130 M94 250 H130 M94 264 H130"/><path class="air fl wat" data-k="fl" d="M100 238 V312 M112 238 V312 M124 238 V312"/><rect class="tk-c" x="91" y="318" width="42" height="29"/>' + both("M112 350 V376 H76", "", "gyp") + mu(70, 380, tr("gipsz", "gypsum"), "end") + mu(118, 204, tr("kéntelenítő", "desulphurisation"), "start") + "</g>";
    s += '<g data-p="esp">' + both("M268 288 H250", "ex", "exg") + '<path class="w o" d="M176 262 H250 V318 L238 338 L226 318 L213 338 L200 318 L188 338 L176 318 Z"/><path class="ln thin" d="M184 268 V314 M194 268 V314 M204 268 V314 M214 268 V314 M224 268 V314 M234 268 V314 M244 268 V314"/>' + mu(213, 254, tr("porszűrő", "dust filter"), "middle") + "</g>";
    s += '<g data-p="scr">' + both("M328 118 H284 V148", "ex", "exg") + both("M284 208 V262", "ex", "exg") + '<rect class="w o" x="262" y="148" width="44" height="60" rx="4"/><path class="ln thin" d="M266 164 H302 M266 168 H302 M266 180 H302 M266 184 H302 M266 196 H302 M266 200 H302"/><g class="rot" data-k="rot"><circle class="w" cx="284" cy="282" r="17"/><path class="ln thin" d="M284 266 V298 M268 282 H300 M273 271 L295 293 M295 271 L273 293"/></g>' + mu(256, 150, tr("nitrogén-oxid-", "nitrogen oxide"), "end") + mu(256, 167, tr("mentesítő", "removal"), "end") + "</g>";
    s += '<g data-p="air">' + both("M284 299 V330 H328", "wrm", "warm") + mu(276, 330, tr("forró levegő", "hot air"), "end") + "</g>";
    // vízkör
    s += '<g data-p="feed">' + both("M614 308 H594 V378 H398 V350", "wt", "wat") + '<rect class="w o" x="528" y="369" width="30" height="18" rx="8"/><rect class="w o" x="488" y="369" width="30" height="18" rx="8"/><circle class="w" cx="575" cy="378" r="9"/><path class="ln" d="M580 373 L569 378 L580 383"/>' + mu(522, 402, tr("előmelegítők", "feedwater heaters"), "middle") + "</g>";
    // szén: szalag, bunker, malom, égők
    s += '<g data-p="coal"><path class="ln m" d="M462 58 L604 30"/><circle class="w" cx="464" cy="60" r="5"/>' + lumps([[486, 48], [500, 46], [515, 42], [530, 40], [546, 36], [562, 34], [577, 30], [592, 28]], 3.4) + mu(540, 22, tr("szén", "coal"), "middle") + '<path class="w o" d="M438 72 H480 V108 L466 132 H452 L438 108 Z"/>' + lumps([[446, 82], [456, 79], [466, 83], [474, 80], [448, 93], [458, 92], [468, 95], [452, 105], [462, 106], [459, 118]], 3.8) + mu(486, 100, tr("bunker", "bunker")) + "</g>";
    // gőz: friss gőz, hideg és meleg újrahevítés
    s += '<g data-p="stm">' + both("M416 158 H526 V202", "stp", "stm") + both("M538 246 V254 H416", "stp", "stm") + both("M416 178 H566 V198", "stp", "stm") + mu(496, 150, tr("600 °C", "600 °C"), "middle") + "</g>";
    s += '<g data-p="mill">' + pipe("M459 132 V296") + '<path class="air fl dst" data-k="fl" d="M459 132 V296"/><g class="hard-only">' + both("M284 330 V366 H430 V338 H440", "wrm", "warm") + '</g><g class="lig-only">' + both("M416 212 H432 V338 H440", "ex", "exg") + mu(468, 208, tr("forró füstgáz", "hot flue gas")) + "</g>" + pipe("M448 298 V288 H416 M448 288 V266 H416", "dsp") + '<path class="air fl dst" data-k="fl" d="M448 298 V288 H416"/><path class="air fl dst" data-k="fl" d="M448 288 V266 H416"/><path class="w o" d="M440 304 Q440 296 448 296 H470 Q478 296 478 304 V346 H440 Z"/><g class="rot" data-k="rot"><circle class="ln" cx="459" cy="324" r="13"/><path class="ln thin" d="M459 311 V337 M446 324 H472 M450 315 L468 333 M468 315 L450 333"/></g>' + mu(486, 330, tr("malom", "mill")) + "</g>";
    // kazán
    s += '<g data-p="boil"><g class="hard-only"><path class="w o" d="M328 92 H416 V318 L388 ' + G + " H356 L328 318 Z" + '"/></g><g class="lig-only"><path class="w o" d="M322 60 H416 V318 L388 ' + G + " H350 L322 318 Z" + '"/></g>' +
      '<path class="ln thin" d="M336 104 V310 M342 104 V310 M402 104 V310 M408 104 V310"/><path class="ln" d="M348 112 H396 V122 H348 V132 H396 V142 H348 V152 H396"/><path class="ln" d="M348 170 H396 V180 H348 V190 H396"/>' + flame(372, 300, 2.1) + flame(388, 288, 1.4) + flame(354, 292, 1.4) + flow("M372 238 V160 H352 V118 H330", "exg") + mu(372, 84, tr("kazán", "boiler"), "middle", "kz") + "</g>";
    // turbinasor, generátor
    s += '<g data-p="turb"><path class="ln m" d="M506 222 H718"/>' + both("M590 188 V172 H652 V198", "stp", "stm") + turb(516, 30, 13, 22) + turb(558, 36, 19, 33) + '<path class="w" d="M610 176 L652 200 L694 176 V268 L652 244 L610 268 Z"/><path class="ln thin" d="M620 185 V259 M630 191 V253 M640 197 V247 M664 197 V247 M674 191 V253 M684 185 V259"/>' + mu(606, 164, tr("turbina", "turbine"), "end") + "</g>";
    s += '<g data-p="gen" class="e"><rect class="w" x="716" y="201" width="54" height="42" rx="4"/><circle class="ln" cx="743" cy="222" r="12"/><path class="ln" d="M737 222 q3 -7 6 0 t6 0"/>' + k(743, 263, "", "middle", "pw") + "</g>";
    return s + '<g data-p="cot">' + co2Panel() + '</g><g data-p="eff">' + effPanel() + "</g>";
  }
  var CAM = { all: [4, -96, 970, 601.4], fuel: [280, -56, 660, 409.2], mill: [322, 150, 330, 204.6], fire: [296, 34, 490, 303.8], turb: [482, 134, 330, 204.6], cool: [580, 88, 420, 260.4], gas: [18, 76, 420, 260.4], cot: [22, 463, 486, 301.3], eff: [516, 456, 556, 344.7] };
  

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var key = st.variant === "lig" ? "lig" : "hard", l = key === "lig", d = D[key], p = T.coalPhysics(st.v, key), f = T.coalPhysics(100, key), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, mw = function (v) { return nf(v, 0) + " MW"; }, pc = function (v, n) { return nf(100 * v, n || 0) + tr("\u00a0%", "%"); }, t = function (v, n) { return nf(v, n || 0) + tr(" tonna", " tonnes"); };
    var idle = tr("Ilyen kis terhelésen a tűz már nem ég biztosan: a blokk <b>áll</b>.", "At such a low load the fire is no longer stable: the unit <b>stands still</b>.") + small("A példablokk legkisebb terhelése " + d.lo + " %, " + mw(p.Pmin) + ".", "The minimum load of the example unit is " + d.lo + "%, " + mw(p.Pmin) + ".");
    return [
      { id: "all", cam: "all", on: ["boil", "turb", "gen", "grid", "twr", "stk"], set: 100,
        kick: tr("Az egész", "The whole"), title: l ? tr("A lignit fele víz, ezért sok kell belőle", "Half of lignite is water, so a lot of it is needed") : tr("Szénből gőz, gőzből villamos energia", "From coal to steam, from steam to electricity"),
        text: l ? tr("<p>A <b>lignit</b> fiatal, nedves szén. Kevés energia van benne, ezért nem éri meg messzire vinni: az erőmű a bánya mellé épül.</p><p>A nedves tüzelőhöz nagyobb <b>kazán</b> és több füstgáz tartozik, mint egy ugyanekkora kőszénblokkhoz.</p>", "<p><b>Lignite</b> is young, wet coal. It holds little energy, so it is not worth carrying far: the plant is built next to the mine.</p><p>The wet fuel needs a larger <b>boiler</b> and gives more flue gas than hard coal does in a unit of the same size.</p>")
          : tr("<p>A <b>kőszén</b> hője vizet forral, a gőz turbinát forgat, a turbina pedig generátort. Ezt a kört kell sok gépnek kiszolgálnia.</p><p>A kőszén sok energiát tárol, ezért hajóval is érkezhet, akár más földrészről.</p>", "<p>The heat of <b>hard coal</b> boils water, the steam turns a turbine and the turbine turns a generator. Many machines serve this loop.</p><p>Hard coal holds a lot of energy, so it can also arrive by ship, even from another continent.</p>"),
        calc: !p.run ? idle : tr("Most <b>" + mw(p.P) + "</b> jut a hálózatra " + mw(p.fuel) + " tüzelőhőből: <b>" + pc(p.eta) + "</b>.", "Now <b>" + mw(p.P) + "</b> reach the grid from " + mw(p.fuel) + " of fuel heat: <b>" + pc(p.eta) + "</b>.") + small(l ? "Példablokk, a neurathi F és G blokk közölt adataihoz igazítva." : "Példablokk, a karlsruhei RDK 8 közölt adataihoz igazítva.", l ? "Example unit, matched to the published data of units F and G at Neurath." : "Example unit, matched to the published data of RDK 8 in Karlsruhe.") },
      { id: "fuel", cam: "fuel", on: ["coal", "boil"], inset: "now", set: 100,
        kick: tr("A tüzelő", "The fuel"), title: l ? tr("Óránként egy egész szerelvény lignit fogy", "A whole train of lignite every hour") : tr("Óránként néhány vagon kőszén is elég", "A few wagons of hard coal last an hour"),
        text: tr("<p>A szenet szállítószalag viszi a <b>bunkerbe</b>. Ez néhány órára elég, ha a szalag megáll.</p>", "<p>A conveyor belt carries the coal to the <b>bunker</b>. It lasts a few hours if the belt stops.</p>") + (l ? tr("<p>Ugyanannyi hőhöz háromszor annyi lignit kell, mint kőszén.</p>", "<p>The same heat takes three times as much lignite as hard coal.</p>") : tr("<p>Egy kilogramm kőszén annyi hőt ad, mint három kilogramm lignit.</p>", "<p>One kilogram of hard coal gives as much heat as three kilograms of lignite.</p>")),
        calc: !p.run ? idle : tr("Most óránként <b>" + t(p.coal) + "</b> fogy, " + nf(p.wagons, 0) + " vagon.", "Now <b>" + t(p.coal) + "</b> are used per hour, " + nf(p.wagons, 0) + " wagons.") + (l ? small("Ebből " + t(p.water) + " víz. Fűtőérték " + nf(d.H, 1) + " MJ/kg, víztartalom " + nf(100 * d.w, 0) + " % (példaérték), egy vagon 60 tonna.", t(p.water) + " of this is water. Heating value " + nf(d.H, 1) + " MJ/kg, water content " + nf(100 * d.w, 0) + "% (example value), 60 tonnes per wagon.") : small("Fűtőérték " + nf(d.H, 1) + " MJ/kg, egy vagon 60 tonna (példaérték).", "Heating value " + nf(d.H, 1) + " MJ/kg, 60 tonnes per wagon (example value).")) },
      { id: "mill", cam: "mill", on: ["mill", "coal", "boil", "air"], set: 100,
        kick: tr("A malom", "The mill"), title: tr("A szenet lisztfinomra őrlik", "The coal is ground as fine as flour"),
        text: tr("<p>A <b>malom</b> porrá őrli a szenet. A finom por úgy ég, mint a gáz: lebegve, másodpercek alatt.</p>", "<p>The <b>mill</b> grinds the coal to dust. Fine dust burns like gas: floating, within seconds.</p>") + (l ? tr("<p>A nedves lignitet a kazánból visszaszívott, forró <b>füstgáz</b> szárítja.</p>", "<p>The wet lignite is dried by hot <b>flue gas</b> drawn back from the boiler.</p>") : tr("<p>A por szárítását és szállítását forró <b>levegő</b> végzi.</p>", "<p>Hot <b>air</b> dries the dust and carries it along.</p>")),
        calc: !p.run ? idle : l ? tr("A malmokban óránként <b>" + t(p.water) + "</b> víz párolog el.", "In the mills <b>" + t(p.water) + "</b> of water evaporate per hour.") + small("Ezt a hőt a tűz adja, ezért rosszabb a lignitblokk hatásfoka.", "The fire supplies this heat, which is why the efficiency of a lignite unit is lower.") : tr("Percenként <b>" + t(p.coal / 60, 1) + "</b> szénport fújnak a tűztérbe.", "<b>" + t(p.coal / 60, 1) + "</b> of coal dust are blown into the furnace every minute.") + small("Több malom dolgozik egyszerre; kis terhelésnél néhányat leállítanak.", "Several mills work at the same time; some are stopped at low load.") },
      { id: "fire", cam: "fire", on: ["boil", "stm", "turb"], inset: null, set: 100,
        kick: tr("A kazán", "The boiler"), title: tr("Ekkora nyomáson a víz már nem buborékol", "At this pressure water no longer bubbles"),
        text: tr("<p>A tűztér falai <b>csövekből</b> állnak, bennük víz fut fölfelé. Olyan nagy a nyomás, hogy a víz buborékok nélkül válik gőzzé.</p><p>A gőz a nagynyomású turbina után visszajön, és <b>újra felhevül</b>. Így több munkát végez.</p>", "<p>The walls of the furnace are made of <b>tubes</b> in which water rises. The pressure is so high that the water turns into steam without boiling.</p><p>After the high-pressure turbine the steam comes back and is <b>reheated</b>. This way it does more work.</p>"),
        calc: !p.run ? idle : tr("Friss gőz: <b>" + d.p + "\u00a0bar, " + d.t + "\u00a0°C</b>, újrahevítve " + d.rh + "\u00a0°C.", "Live steam: <b>" + d.p + " bar, " + d.t + " °C</b>, reheated to " + d.rh + " °C.") + small("Közölt adat teljes terhelésre. A víz 221 bar fölött nem forr buborékolva.", "Published data for full load. Above 221 bar water does not boil with bubbles.") },
      { id: "cool", cam: "cool", on: ["cond", "twr", "turb", "gen", "grid"], el: true, set: 80,
        kick: tr("A hűtés", "The cooling"), title: tr("A hő közel fele a hűtőtoronyban távozik", "Nearly half of the heat leaves through the cooling tower"),
        text: tr("<p>A turbinából kilépő gőz a <b>kondenzátorban</b> lecsapódik, a víz visszamegy a kazánba.</p><p>A hűtővíz a <b>hűtőtoronyban</b> adja le a hőjét. A torony fölött fehér pára látszik, nem füst.</p>", "<p>The steam leaving the turbine condenses in the <b>condenser</b>, and the water returns to the boiler.</p><p>The cooling water gives off its heat in the <b>cooling tower</b>. What you see above the tower is white mist, not smoke.</p>"),
        calc: !p.run ? idle : tr("Most <b>" + mw(p.cool) + "</b> hő távozik a hűtővízzel, a tüzelőhő <b>" + pc(p.cool / p.fuel) + "</b>-a.", "Now <b>" + mw(p.cool) + "</b> of heat leave with the cooling water, <b>" + pc(p.cool / p.fuel) + "</b> of the fuel heat.") + small("A füstgázzal további " + mw(p.stack) + " távozik.", "Another " + mw(p.stack) + " leave with the flue gas.") },
      { id: "gas", cam: "gas", on: ["scr", "esp", "fgd", "stk"], set: 100,
        kick: tr("A füstgáz", "The flue gas"), title: tr("Három gép tisztítja a füstgázt", "Three machines clean the flue gas"),
        text: tr("<p>Először a <b>nitrogén-oxidokat</b> bontják le egy katalizátoron. Utána a porszűrő elektromos tere kihúzza a <b>pernyét</b>.</p><p>Végül mészköves víz mossa ki a <b>kén-dioxidot</b>. Ebből gipsz lesz, amelyből gipszkarton készül.</p>", "<p>First <b>nitrogen oxides</b> are broken down on a catalyst. Then the electric field of the dust filter pulls out the <b>fly ash</b>.</p><p>Finally, water with limestone washes out the <b>sulphur dioxide</b>. This becomes gypsum, used for plasterboard.</p>"),
        calc: !p.run ? idle : tr("Óránként " + t(p.so2, 1) + " kén-dioxidból <b>" + nf(1000 * p.so2out, 0) + " kg</b> marad.", "Of " + t(p.so2, 1) + " of sulphur dioxide per hour, <b>" + nf(1000 * p.so2out, 0) + " kg</b> remain.") + small("Példa " + nf(100 * d.s, 1) + " % kéntartalommal és 97 %-os leválasztással. A szén-dioxidot ezek a gépek nem fogják meg.", "Example with " + nf(100 * d.s, 1) + "% sulphur and 97% removal. These machines do not capture carbon dioxide.") },
      { id: "co2", cam: "cot", on: ["cot"], set: 100,
        kick: tr("Az ára", "The price"), title: l ? tr("A három közül a lignit adja a legtöbb szén-dioxidot", "Of the three, lignite gives the most carbon dioxide") : tr("Több mint kétszer annyi szén-dioxid, mint földgázból", "More than twice as much carbon dioxide as from natural gas"),
        text: tr("<p>A szén égésekor főleg <b>szén-dioxid</b> keletkezik. A földgázban sok a hidrogén is, abból víz lesz.</p><p>Kisebb terhelésen a hatásfok romlik, ezért minden megawattóra többe kerül a légkörnek.</p>", "<p>Burning coal gives mostly <b>carbon dioxide</b>. Natural gas also contains a lot of hydrogen, which turns into water.</p><p>At lower load the efficiency drops, so every megawatt-hour costs the atmosphere more.</p>"),
        calc: !p.run ? idle : tr("Most óránként <b>" + t(p.co2) + "</b> szén-dioxid, minden MWh-ra <b>" + nf(p.perMWh, 0) + " kg</b>.", "Now <b>" + t(p.co2) + "</b> of carbon dioxide per hour, <b>" + nf(p.perMWh, 0) + " kg</b> for every MWh.") + small("Német hivatali tényezőkkel számolva. A gázerőmű kombinált ciklusú, 59 %-os hatásfokkal.", "Calculated with factors of the German environment agency. The gas plant is combined-cycle, with 59% efficiency.") },
      { id: "flex", cam: "eff", on: ["eff"], set: 50,
        kick: tr("A terhelés", "The load"), title: tr("Lassan indul, de menet közben tud alkalmazkodni", "It starts slowly, but can adapt while running"),
        text: tr("<p>Hidegen nagyjából " + d.cold + " óráig tart, mire elindul: a vastag falú csöveket csak lassan szabad felmelegíteni.</p>", "<p>A cold start takes about " + d.cold + " hours: the thick-walled tubes may only be heated slowly.</p>") + (l ? tr("<p>Ha már forró, gyors is lehet: a neurathi blokkok 15 perc alatt 500 MW-ot változtatnak.</p>", "<p>Once hot, it can also be fast: the units at Neurath change their output by 500 MW in 15 minutes.</p>") : tr("<p>Ezért sokszor inkább <b>kis terhelésen</b> tartják, mint hogy leállítsák. Az ábra mutatja, mennyit ront ez a hatásfokon.</p>", "<p>This is why it is often kept at <b>low load</b> rather than shut down. The chart shows how much this costs in efficiency.</p>")),
        calc: !p.run ? idle : tr("Most " + nf(st.v, 0) + "\u00a0% terhelésen a hatásfok <b>" + pc(p.eta, 1) + "</b>, teljes terhelésen " + pc(f.eta, 1) + ".", "Now at " + nf(st.v, 0) + "% load the efficiency is <b>" + pc(p.eta, 1) + "</b>, at full load " + pc(f.eta, 1) + ".") + small("Számolt érték: a tüzelő 6 %-a a terheléstől függetlenül kell (példaérték).", "Calculated: 6% of the fuel is needed regardless of the load (example value).") }
    ];
  }
  function nowInset(st) {
    var p = T.coalPhysics(st.v, st.variant), rows = [[tr("tüzelő", "fuel"), p.fuel, "#8fa3ad"], [tr("hálózatra", "to the grid"), p.P, "#c98a12"], [tr("hűtés", "cooling"), p.cool, "#3f8fe8"], [tr("füstgáz, saját", "flue gas, own"), p.stack + p.own, "#55656c"]], F = ' font-size="10" font-family="inherit"';
    return "<h4>" + tr("Most, MW", "Now, MW") + '</h4><svg viewBox="0 0 250 96">' + rows.map(function (r, i) { var y = 2 + i * 24, b = 130 * r[1] / 2500; return '<text x="0" y="' + (y + 13) + '" fill="#a3b6b1"' + F + ">" + r[0] + '</text><rect x="76" y="' + y + '" width="' + Math.max(1, b).toFixed(1) + '" height="16" rx="3" fill="' + r[2] + '"/><text x="' + (82 + b).toFixed(1) + '" y="' + (y + 12) + '" fill="#e9f1ee"' + F + ">" + nf(r[1], 0) + "</text>"; }).join("") + "</svg>";
  }

  function apply(st, c) {
    var key = st.variant === "lig" ? "lig" : "hard", p = T.coalPhysics(st.v, key), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, txt = function (id, t) { each(id, function (e) { e.textContent = t; }); };
    each("fl", function (e) { e.classList.toggle("off", !p.run); }); each("el", function (e) { e.style.display = p.run ? "" : "none"; }); each("on", function (e) { e.style.display = p.run ? "" : "none"; e.style.opacity = 0.45 + 0.55 * p.L; }); each("rot", function (e) { e.style.opacity = p.run ? 1 : 0.4; });
    txt("pw", p.run ? nf(p.P, 0) + " MW" : tr("áll", "stopped")); each("kz", function (e) { e.setAttribute("y", key === "lig" ? 52 : 84); });
    [["lig", key === "lig" && p.run ? p.perMWh : T.coalPhysics(100, "lig").perMWh], ["hard", key === "hard" && p.run ? p.perMWh : T.coalPhysics(100, "hard").perMWh], ["gas", T.COAL.gasPerMWh]].forEach(function (r) { var w = r[1] * CS; each("co-" + r[0], function (e) { e.setAttribute("width", w.toFixed(1)); e.classList.toggle("faint", r[0] !== key); }); each("ct-" + r[0], function (e) { e.setAttribute("x", (CX + w + 8).toFixed(1)); e.textContent = nf(r[1], 0); }); });
    ["hard", "lig"].forEach(function (id) { each("ln-" + id, function (e) { e.classList.toggle("faint", id !== key); }); });
    each("ef-d", function (e) { e.style.display = p.run ? "" : "none"; e.setAttribute("cx", ex(100 * p.L)); e.setAttribute("cy", ey(100 * p.eta)); }); each("ef-c", function (e) { e.setAttribute("d", p.run ? "M" + EX + " " + ey(100 * p.eta) + " H" + ex(100 * p.L) + " V" + EY : "M0 0"); });
  }

  T.register("coal", {
    camBase: 880, cam: CAM, svg: svg, steps: steps, apply: apply,
    variants: [{ id: "hard", hu: "Kőszén", en: "Hard coal" }, { id: "lig", hu: "Lignit", en: "Lignite" }], variantsLabel: { hu: "Tüzelő", en: "Fuel" },
    param: { min: 0, max: 100, step: 5, def: 100, hu: "Terhelés", en: "Load", fmt: function (v) { return nf(v, 0) + tr("\u00a0%", "%"); } },
    insets: [{ id: "now", pos: "l", w: 240, dyn: true, html: nowInset }],
    aria: function () { return tr("Széntüzelésű erőműblokk animált rajza a malommal, a kazánnal, a turbinával, a hűtőtoronnyal és a füstgáztisztítással, lépésenként nagyítva", "Animated drawing of a coal-fired power unit with its mill, boiler, turbine, cooling tower and flue gas cleaning, zoomed step by step"); },
    src: function () { return tr("Szemléltető példablokk, közölt adatokhoz igazítva; számolt értékek, nem mérések.", "Illustrative example unit matched to published data; calculated values, not measurements."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
