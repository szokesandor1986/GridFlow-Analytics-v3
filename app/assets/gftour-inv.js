/* EuroPhase – vezetett jelenet: hálózatkövető és hálózatképző inverter, viselkedés hálózati zavarnál (E28q), a GFTour nyilvántartásába regisztrálva.
   A csúszka a hálózat ereje az inverter teljesítményéhez mérve (rövidzárási viszonyszám, 0–10); nullánál a hálózat kiesett. Balra a követő inverter napelemmel, jobbra a hálózatképző akkumulátorral, középen a hálózat és a fogyasztók.
   A fizika tiszta függvény (GFTour.invPhysics); levezetés, források és feltevések: docs/40. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- számítás
  // Feltevés: trip ennél kisebb feszültségnél a követő inverter lekapcsol; ang a hálózatképző legfeljebb ekkora szöget tart, fok; loc a környék fogyasztása az inverter teljesítményéhez mérve; jump a rajzolt ütemugrás, fok
  // Közölt: gfm, dc, fcr a három szabályozás leghosszabb ideje, s; mach, inv zárlati áram a névlegeshez mérve; ie, iet Írország korlátja és célja, %; deg egy fok ideje 50 Hz-en, ezredmásodperc
  var D = { trip: 0.9, ang: 45, loc: 0.3, jump: 40, gfm: 0.005, dc: 1, fcr: 30, mach: 6, inv: [1.2, 1.5], ie: 75, iet: 95, deg: 1000 / 50 / 360 };
  T.INV = D;
  T.invPhysics = function (v) {
    var s = Math.max(0, Math.min(10, v == null || isNaN(v) ? 8 : +v)), I2 = s >= 2 ? s * s / 2 * (1 - Math.sqrt(Math.max(0, 1 - 4 / (s * s)))) : 0, u = I2 ? 1 / Math.sqrt(I2) : 0, on = u >= D.trip, sn = Math.sin(D.ang * Math.PI / 180);
    return { s: s, gone: s === 0, off: !on, u: u, cur: I2 ? Math.sqrt(I2) : 0, fol: on ? 1 : 0, frm: s === 0 ? D.loc : Math.min(1, s * sn), ang: s === 0 ? 0 : Math.asin(Math.min(sn, 1 / s)) * 180 / Math.PI };
  };

  // ---------------------------------------------------------------- rajz: balra a követő, középen a hálózat és a házak, jobbra a hálózatképző; fölöttük egy-egy képernyő a hullámmal
  var G = 400, B = 250, YC = 95;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function part(id, s) { return '<g data-p="' + id + '">' + s + "</g>"; }
  function rect(x, y, w, h, c, r) { return '<rect class="' + (c || "w") + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }
  function wire(d, id, c) { return '<path class="elb' + (c || "") + '" d="' + d + '"/><path class="el' + (c || "") + '"' + (id ? ' data-k="' + id + '"' : "") + ' d="' + d + '"/>'; }
  // hullám: f(x) a fázis fokban, x a rajz egységében
  function curve(x0, w, y0, a, f) { for (var d = "", x = 0; x <= w; x += 4) d += (x ? " L" : "M") + (x0 + x) + " " + (y0 - a * Math.sin(f(x) * Math.PI / 180)).toFixed(1); return d; }
  function screen(id, x, title, inner) {
    return part(id, '<defs><clipPath id="iv-' + id + '"><rect x="' + (x + 4) + '" y="24" width="232" height="142"/></clipPath></defs>' + rect(x, 20, 240, 150, "iv-scr", 8) + '<path class="iv-ax" d="M' + (x + 8) + " " + YC + " H" + (x + 232) + '"/><g clip-path="url(#iv-' + id + ')">' + inner + "</g>" + mu(x + 120, 0, title, "middle"));
  }
  function wave(x, c, id) { return '<g data-k="' + id + '" style="transform-origin:0 ' + YC + 'px"><g class="iv-wv"><path class="' + c + '" d="' + curve(x - 84, 328, YC, 46, function (q) { return q * 4.5; }) + '"/></g></g>'; }
  function box(x) { return rect(x, 320, 80, 80, "w o", 6) + '<path class="ln" d="M' + (x + 14) + " 340 H" + (x + 34) + " M" + (x + 14) + " 347 H" + (x + 34) + " M" + (x + 70) + " 334 L" + (x + 12) + " 388 M" + (x + 42) + " 378 q6 -12 12 0 t12 0" + '"/>'; }
  function folBlock() {
    var s = "", i;
    for (i = 0; i < 3; i++) s += '<path class="ln thin" d="M' + (-22 + 44 * i) + " 400 V" + 376 + '"/><path class="iv-pv" d="M' + (-38 + 44 * i) + " 388 L" + (-6 + 44 * i) + ' 364"/>';
    return part("suno", s + wire("M94 382 H120", "ed", " dc") + mu(26, 340, tr("napelem", "solar"), "middle")) + part("foli", box(120) + wire("M160 320 V" + B + " H484", "ef") + mu(160, 442, tr("követő inverter", "following inverter"), "middle"));
  }
  function frmBlock() {
    var s = rect(910, 340, 120, 60, "w o", 4), i;
    for (i = 0; i < 5; i++) s += rect(920 + 21 * i, 352, 15, 36, "iv-cell", 2);
    return part("batt", s + wire("M910 370 H880", "", " dc") + mu(970, 314, tr("akkumulátor", "battery"), "middle")) + part("frmi", box(800) + wire("M840 320 V" + B + " H516", "ec") + mu(850, 442, tr("hálózatképző inverter", "forming inverter"), "middle"));
  }
  function middle() {
    var h = function (x, w) { return '<path class="w o" d="M' + x + " 400 V366 L" + (x + w / 2) + " 346 L" + (x + w) + ' 366 V400 Z"/>' + rect(x + 8, 374, 9, 11, "iv-win", 1) + rect(x + w - 17, 374, 9, 11, "iv-win", 1); };
    return part("pylo", '<path class="ln" d="M484 400 L500 214 L516 400 M472 ' + B + " H528 M478 232 H522 M488 352 L509 " + B + " M512 352 L491 " + B + '"/><g data-k="gx" style="display:none"><path class="iv-x" d="M478 270 L522 314 M522 270 L478 314"/></g>' + mu(480, 442, tr("hálózat", "grid"), "middle")) + part("home", wire("M622 " + B + " V346", "eh") + h(566, 46) + h(618, 52) + mu(612, 480, tr("fogyasztók", "consumers"), "middle"));
  }
  function screens() {
    return screen("scrf", 40, tr("másolat", "copy"), wave(40, "iv-g", "fg") + wave(40, "iv-f", "fw") + k(160, 84, tr("leállt", "stopped"), "middle", "f0")) +
      screen("scrg", 380, tr("a hálózat hulláma", "wave of the grid"), wave(380, "iv-g", "gw") + k(500, 84, tr("kiesett", "lost"), "middle", "g0")) +
      screen("scrc", 720, tr("saját ütem", "own rhythm"), wave(720, "iv-c", "cw")) +
      part("lkf", '<g data-k="lf"><path class="iv-lk" d="M372 95 H288"/><path class="ln" d="M298 86 L287 95 L298 104"/></g>') + part("lkc", '<g data-k="lc"><path class="iv-lk" d="M712 95 H628"/><path class="ln" d="M638 86 L627 95 L638 104"/></g>');
  }
  function pnl(x) { return '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>'; }
  function bars(x, rows, max, W, dy) { return rows.map(function (r, i) { var y = 684 + i * (dy || 68), w = Math.max(3, W * r[1] / max); return mu(x + 32, y, r[0], "start") + rect(x + 32, y + 12, w.toFixed(1), 26, r[2], 3) + k(x + 44 + w, y + 32, r[3], "start"); }).join(""); }
  // ---- az ugrás: a hálózat, a követő és a hálózatképző hulláma egymás alatt; 0 ms-nál a hálózat üteme D.jump fokot ugrik
  T.invPhase = function (who, ms) { return ms < 0 ? 0 : who === "grid" ? D.jump : D.jump * (1 - Math.exp(-ms / (who === "fol" ? 12 : 400))); };
  function jumpPanel() {
    var x = -26, W = 476, ms = function (q) { return q / W * 80 - 30; }, row = function (y, who, c, t) { return mu(x + 32, y - 34, t, "start") + '<path class="' + c + '" d="' + curve(x + 32, W, y, 24, function (q) { return ms(q) * 18 + T.invPhase(who, ms(q)); }) + '"/>'; }, X = x + 32 + W * 30 / 80;
    return pnl(x) + '<path class="ln thin" stroke-dasharray="5 5" d="M' + X + ' 676 V958"/>' + mu(X + 10, 672, tr("ugrás", "jump"), "start") + row(732, "grid", "iv-g", tr("hálózat", "grid")) + row(828, "fol", "iv-f", tr("követő", "following")) + row(924, "frm", "iv-c", tr("hálózatképző", "forming"));
  }
  // ---- ki mennyi idő alatt segít: tízszeres osztású időtengely 1 ms-tól 100 s-ig
  function timePanel() {
    var x = 560, X = function (s) { return x + 40 + 440 * (Math.log(s * 1000) / Math.LN10) / 5; }, rows = [[tr("hálózatképző inverter", "forming inverter"), D.gfm, "iv-b2", tr("5 ezredmásodperc", "5 milliseconds")], [tr("gyors akkumulátor, méréssel", "fast battery, by measurement"), D.dc, "iv-b1", tr("1 másodperc", "1 second")], [tr("elsődleges tartalék", "primary reserve"), D.fcr, "iv-b0", tr("30 másodperc", "30 seconds")]];
    return pnl(x) + rows.map(function (r, i) { var y = 686 + 74 * i, w = X(r[1]) - X(0.001), far = w > 300; return mu(x + 40, y, r[0], "start") + rect(x + 40, y + 12, w.toFixed(1), 24, r[2], 3) + (far ? k(x + 480, y, r[3], "end") : k(x + 50 + w, y + 30, r[3], "start")); }).join("") + '<path class="ln thin" d="M' + (x + 40) + " 912 H" + (x + 480) + [0, 1, 2, 3, 4, 5].map(function (i) { return " M" + (x + 40 + 88 * i) + " 906 V918"; }).join("") + '"/>' + [["1 ms", 0], ["10 ms", 1], [tr("0,1 s", "0.1 s"), 2], ["1 s", 3], ["10 s", 4], ["100 s", 5]].map(function (r) { return mu(x + 40 + 88 * r[1], 936, r[0], "middle"); }).join("") + mu(x + 270, 967, tr("minden osztás tízszer annyi idő", "each step is ten times longer"), "middle");
  }
  function limPanel() { var x = 1146, X = x + 32 + 380 / D.mach; return pnl(x) + bars(x, [[tr("erőmű forgó gépe", "rotating machine of a plant"), D.mach, "iv-b0", "6×"], [tr("inverter", "inverter"), D.inv[1], "iv-b2", tr("1,2–1,5×", "1.2–1.5×")]], D.mach, 380, 110) + '<path class="ln thin" stroke-dasharray="5 5" d="M' + X.toFixed(1) + ' 692 V880"/>' + mu(X - 30, 912, tr("névleges érték", "rated value"), "start") + mu(x + 270, 952, tr("ennyit ad zárlatkor", "what it gives in a short circuit"), "middle"); }
  function iePanel() {
    var x = 1732, bar = function (y, t, v) { var w = 476 * v / 100; return mu(x + 32, y, t, "start") + rect(x + 32, y + 12, w, 38, "iv-b1", 3) + rect(x + 32 + w, y + 12, 476 - w, 38, "iv-b0", 3) + k(x + 508, y, nf(v, 0) + tr(" %", "%"), "end"); }, key = function (cx, c, t) { return rect(cx, 914, 18, 18, c, 3) + mu(cx + 28, 929, t, "start"); };
    return pnl(x) + bar(700, tr("ma legfeljebb", "today at most"), D.ie) + bar(800, tr("cél 2030-ra", "target for 2030"), D.iet) + key(x + 32, "iv-b1", tr("szél, nap, kábel", "wind, solar, cable")) + key(x + 290, "iv-b0", tr("forgó gépek", "rotating machines"));
  }
  // ---- hol működik már: [hely, MW, mióta]
  T.invPlaces = [[["Blackhillock, Skócia", "Blackhillock, Scotland"], 200, 2025], [["Hornsdale, Ausztrália", "Hornsdale, Australia"], 150, 2022], [["Dalrymple, Ausztrália", "Dalrymple, Australia"], 30, 2018], [["Bordesholm, Németország", "Bordesholm, Germany"], 10, 2019]];
  function nowPanel() { var x = 2318; return pnl(x) + bars(x, T.invPlaces.map(function (r) { return [tr(r[0][0], r[0][1]) + ", " + r[2], r[1], "iv-b2", nf(r[1], 0) + " MW"]; }), 200, 360, 70); }

  function svg() { return '<path class="ground" d="M-900 ' + G + ' H3200 V1500 H-900 Z"/>' + screens() + folBlock() + middle() + frmBlock() + part("jmp", jumpPanel()) + part("tim", timePanel()) + part("lim", limPanel()) + part("irl", iePanel()) + part("nowi", nowPanel()); }
  function pc(x) { return [x - 18, 628, 576, 357.1]; }
  var CAM = { all: [-60, -100, 1120, 694.4], fol: [-60, -40, 800, 496], frm: [280, -40, 800, 496], weak: [-60, -90, 1110, 688.2], jmp: pc(-26), tim: pc(560), lim: pc(1146), irl: pc(1732), nowi: pc(2318) };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.invPhysics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, W = ["scrf", "scrg", "scrc", "lkf", "lkc", "suno", "foli", "batt", "frmi", "pylo", "home"], pct = function (v) { return nf(v, 0) + tr(" %", "%"); };
    var stop = tr("A követő inverter most <b>áll</b>, a hálózatképző tovább dolgozik.", "The following inverter now <b>stands still</b>, the forming one keeps working.");
    return [
      { id: "all", cam: "all", on: W, set: 8,
        kick: tr("Az egész", "The whole"), title: tr("Két inverter, két szerep", "Two inverters, two roles"),
        text: tr("<p>A napelem és az akkumulátor egyenáramot ad. Az <b>inverter</b> csinál belőle olyan hullámot, amilyet a hálózat használ.</p><p>Balra a <b>követő</b>: lemásolja a hálózat hullámát. Jobbra a <b>hálózatképző</b>: maga adja az ütemet. A csúszka a hálózat ereje.</p>", "<p>Solar panels and batteries give direct current. The <b>inverter</b> turns it into the wave that the grid uses.</p><p>On the left is the <b>following</b> one: it copies the wave of the grid. On the right is the <b>forming</b> one: it sets the rhythm itself. The slider is the strength of the grid.</p>"),
        calc: (p.off ? stop : tr("Most <b>mindkettő</b> dolgozik.", "<b>Both</b> are working now.")) + small("A hálózat ereje az inverter teljesítményéhez mérve: 3 fölött erős, 2 alatt nagyon gyenge (IEEE-szabvány).", "Strength of the grid compared with the power of the inverter: above 3 strong, below 2 very weak (IEEE standard).") },
      { id: "fol", cam: "fol", on: ["scrf", "scrg", "lkf", "suno", "foli"], set: 8,
        kick: tr("A követő", "The following one"), title: tr("Olyan, mint aki a zenére tapsol", "Like someone clapping to the music"),
        text: tr("<p>Folyamatosan <b>méri</b> a hálózat hullámát, és pontosan arra a ritmusra táplál be. Ezért jól kihasználja a napelemet.</p><p>A legtöbb inverter ma ilyen. Csak egy gondja van: ha elhallgat a zene, <b>nincs mire tapsolnia</b>.</p>", "<p>It constantly <b>measures</b> the wave of the grid and feeds in current exactly to that rhythm. So it makes good use of the panels.</p><p>Most inverters today are of this kind. It has only one problem: when the music stops, it has <b>nothing to clap to</b>.</p>"),
        calc: (p.off ? stop : tr("A feszültség a kapcsain most <b>" + pct(100 * p.u) + "</b>.", "The voltage at its terminals is now <b>" + pct(100 * p.u) + "</b>.")) + small("Egyszerű modellből számolva, teljes terhelésnél, feszültségtartás nélkül.", "Calculated from a simple model, at full load and without voltage support.") },
      { id: "frm", cam: "frm", on: ["scrc", "scrg", "lkc", "batt", "frmi"], set: 8,
        kick: tr("A hálózatképző", "The forming one"), title: tr("Ő maga a dobos", "This one is the drummer"),
        text: tr("<p>Belül <b>saját órája</b> van, és maga tartja a feszültséget. A hálózat hozzá igazodik, ahogy az erőművek forgó gépeihez is.</p><p>Ehhez <b>tartalék energia</b> kell, ezért többnyire akkumulátor áll mögötte.</p>", "<p>It has its <b>own clock</b> inside and holds the voltage itself. The grid adapts to it, just as it does to the rotating machines of power plants.</p><p>This takes <b>energy in reserve</b>, so there is mostly a battery behind it.</p>"),
        calc: (p.off ? stop + " " : "") + tr("A teljesítményének <b>" + pct(100 * p.frm) + "-át</b> adja.", "It delivers <b>" + pct(100 * p.frm) + "</b> of its power.") + small("Egyszerű modellből számolva; a környék fogyasztása feltevés.", "Calculated from a simple model; the local demand is an assumption.") },
      { id: "jmp", cam: "jmp", on: ["jmp"], set: 8,
        kick: tr("Zavar a hálózaton", "A disturbance"), title: tr("Megugrik az ütem", "The rhythm jumps"),
        text: tr("<p>Ha kiesik egy vezeték vagy egy erőmű, a hálózat hulláma <b>hirtelen arrébb ugrik</b>. A követő elkésik, aztán fölveszi az új ütemet.</p><p>A hálózatképző <b>tartja a régit</b>. A két hullám különbsége azonnal teljesítményt mozgat, és ez fékezi az ugrást.</p>", "<p>When a line or a power plant fails, the wave of the grid <b>suddenly shifts</b>. The following one is late, then picks up the new rhythm.</p><p>The forming one <b>keeps the old rhythm</b>. The difference between the two waves moves power at once, and this slows the jump.</p>"),
        calc: tr("A rajzon " + D.jump + " fok az ugrás: <b>" + nf(D.jump * D.deg, 1) + " ezredmásodperc</b>.", "The jump in the drawing is " + D.jump + " degrees: <b>" + nf(D.jump * D.deg, 1) + " milliseconds</b>.") + small("Számolva 50 hertzre. A hullámok szemléltetések, nem mérések.", "Calculated for 50 hertz. The waves are illustrations, not measurements.") },
      { id: "weak", cam: "weak", on: W, set: 2,
        kick: tr("Gyengül a hálózat", "The grid gets weaker"), title: tr("Az egyik leáll, a másik kitart", "One stops, the other holds on"),
        text: tr("<p>Kevés forgó géppel a hálózat <b>gyenge</b>: az inverter betáplálása maga is elrontja azt a hullámot, amelyet a követő másol.</p><p>Nullánál a hálózat <b>kiesett</b>. A hálózatképző ilyenkor is ellátja a környéket, amíg tart az akkumulátor.</p>", "<p>With few rotating machines the grid is <b>weak</b>: the power fed in by the inverter itself distorts the wave that the following one copies.</p><p>At zero the grid is <b>lost</b>. Even then the forming one supplies the neighbourhood as long as the battery lasts.</p>"),
        calc: (p.gone ? tr("Nincs hálózat: a követő <b>áll</b>, a hálózatképző a környéket látja el.", "There is no grid: the following one <b>stands still</b>, the forming one supplies the neighbourhood.") : p.off ? tr("A követő <b>áll</b>, a hálózatképző a teljesítménye <b>" + pct(100 * p.frm) + "-át</b> adja.", "The following one <b>stands still</b>, the forming one delivers <b>" + pct(100 * p.frm) + "</b> of its power.") : tr("Mindkettő dolgozik; a követőnél <b>" + pct(100 * p.u) + "</b> a feszültség.", "Both are working; the voltage at the following one is <b>" + pct(100 * p.u) + "</b>.")) + small("Feltevés: a követő " + pct(100 * D.trip) + " alatt lekapcsol. A valóságban a beállításoktól is függ.", "Assumption: the following one switches off below " + pct(100 * D.trip) + ". In reality this also depends on the settings.") },
      { id: "tim", cam: "tim", on: ["tim"], set: 8,
        kick: tr("Milyen gyors?", "How fast?"), title: tr("Kétszázszor gyorsabb a mérésnél", "Two hundred times faster than measuring"),
        text: tr("<p>A hálózatképző nem mér és nem számol előbb: a válasza <b>magától</b> jön. Ezt eddig csak a forgó gépek tudták.</p><p>A gyors akkumulátor előbb megméri a frekvenciát. Az <b>elsődleges tartalék</b> Európában fél perc alatt áll be teljesen.</p>", "<p>The forming one does not measure and calculate first: its response comes <b>by itself</b>. Until now only rotating machines could do this.</p><p>A fast battery measures the frequency first. The <b>primary reserve</b> in Europe takes half a minute to come in fully.</p>"),
        calc: tr("1 másodperc és 5 ezredmásodperc: <b>" + nf(D.dc / D.gfm, 0) + "-szoros</b> különbség.", "1 second and 5 milliseconds: a factor of <b>" + nf(D.dc / D.gfm, 0) + "</b>.") + small("Brit és uniós előírások: a leghosszabb megengedett idők, nem mért értékek.", "British and EU rules: the longest times allowed, not measured values.") },
      { id: "lim", cam: "lim", on: ["lim"], set: 8,
        kick: tr("A gyenge pontja", "Its weak point"), title: tr("Zárlatkor kevesebbet bír", "It can give less in a short circuit"),
        text: tr("<p>Egy forgó gép zárlatkor a névleges érték <b>többszörösét</b> adja. A védelem ebből veszi észre a hibát.</p><p>Az inverter félvezetői ettől tönkremennének, ezért <b>korlátoznak</b>. Emiatt a régi védelmeket is át kell állítani.</p>", "<p>In a short circuit a rotating machine delivers <b>several times</b> its rated value. This is how the protection notices the fault.</p><p>It would destroy the semiconductors of an inverter, so they <b>limit</b> it. This is why the old protection has to be adjusted too.</p>"),
        calc: tr("Forgó gép: kb. <b>6-szoros</b>. Inverter: <b>1,2–1,5-szeres</b>.", "Rotating machine: about <b>6 times</b>. Inverter: <b>1.2–1.5 times</b>.") + small("Közölt, jellemző értékek (NREL, SEL).", "Published, typical values (NREL, SEL).") },
      { id: "irl", cam: "irl", on: ["irl"], set: 8,
        kick: tr("Miért kell?", "Why is it needed?"), title: tr("Írország a háromnegyednél megáll", "Ireland stops at three quarters"),
        text: tr("<p>Az ír sziget kis hálózat, sok széllel. A forgó gép nélküli termelés aránya egyszerre legfeljebb <b>" + pct(D.ie) + "</b> lehet, a többi szélerőművet ilyenkor <b>visszafogják</b>.</p><p>A cél " + pct(D.iet) + ". A hálózatképző inverter az egyik eszköz, amely ehhez segíthet.</p>", "<p>The island of Ireland has a small grid with much wind. At any moment at most <b>" + pct(D.ie) + "</b> may come from sources without rotating machines; beyond that wind farms are <b>turned down</b>.</p><p>The target is " + pct(D.iet) + ". The forming inverter is one of the tools that can help.</p>"),
        calc: tr("Legalább <b>" + pct(100 - D.ie) + "</b> ma forgó gépekből jön.", "Today at least <b>" + pct(100 - D.ie) + "</b> comes from rotating machines.") + small("Közölt adatok: EirGrid, 2023 és 2025. Az arány a pillanatnyi fogyasztáshoz és kivitelhez mérve.", "Published data: EirGrid, 2023 and 2025. The share is measured against demand and exports at that moment.") },
      { id: "now", cam: "nowi", on: ["nowi"], set: 8,
        kick: tr("Hol tart ma?", "Where does it stand?"), title: tr("A nagy hálózatokon most indul", "It is just arriving on the large grids"),
        text: tr("<p>Bordesholmban egy órára <b>leválasztották</b> a várost a hálózatról, és az akkumulátor ellátta. Skóciában már stabilitási szolgáltatásért fizetnek.</p><p>Az Európai Unió új szabálya az új tárolóktól is kérné ezt; 2026 nyarán még <b>tervezet</b> volt. Magyarországon egy kis kísérleti tárolót próbáltak ki.</p>", "<p>In Bordesholm the town was <b>cut off</b> from the grid for an hour, and the battery supplied it. In Scotland it is already paid for stability services.</p><p>A new rule of the European Union would ask new storage for this too; in the summer of 2026 it was still a <b>draft</b>. In Hungary a small trial battery was tested.</p>"),
        calc: tr("A négy bemutatott telep együtt <b>" + nf(T.invPlaces.reduce(function (a, r) { return a + r[1]; }, 0), 0) + " MW</b>.", "The four sites shown have <b>" + nf(T.invPlaces.reduce(function (a, r) { return a + r[1]; }, 0), 0) + " MW</b> together.") + small("Közölt adatok (Zenobē, Neoen, ESIG, SMA); az év az indulásé.", "Published data (Zenobē, Neoen, ESIG, SMA); the year is the start.") }
    ];
  }
  function apply(st, c) {
    var p = T.invPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, vis = function (id, on) { each(id, function (e) { e.style.display = on ? "" : "none"; }); };
    vis("fw", !p.off); vis("ef", !p.off); vis("ed", !p.off); vis("f0", p.off); vis("g0", p.gone); vis("gx", p.gone); vis("gw", !p.gone); vis("fg", !p.off); vis("lf", !p.gone); vis("lc", !p.gone);
    each("fw", function (e) { e.style.transform = "scaleY(" + (p.off ? 1 : p.u).toFixed(3) + ")"; });
    el.style.setProperty("--fl", "1");
  }

  T.register("inv", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 10, step: 1, def: 8, hu: "A hálózat ereje", en: "Grid strength", fmt: function (v) { return nf(v, 0) + " · " + (v === 0 ? tr("kiesett", "lost") : v <= 2 ? tr("nagyon gyenge", "very weak") : v <= 3 ? tr("gyenge", "weak") : tr("erős", "strong")); } },
    aria: function () { return tr("Kétféle inverter animált rajza: balra napelem és követő inverter, középen a hálózat és a fogyasztók, jobbra akkumulátor és hálózatképző inverter; fölöttük a hullámuk, lépésenként nagyítva", "Animated drawing of two kinds of inverter: on the left solar panels and a following inverter, in the middle the grid and the consumers, on the right a battery and a forming inverter; above them their waves, zoomed step by step"); },
    src: function () { return tr("Szemléltető rajz; nem egy konkrét berendezés, és nem méretarányos.", "Illustrative drawing; not a specific device, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
