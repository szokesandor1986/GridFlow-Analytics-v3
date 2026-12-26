/* EuroPhase – vezetett jelenet: szivattyús tározó két gépelrendezéssel (E15), a GFTour nyilvántartásába regisztrálva.
   rev: reverzibilis szivattyú-turbina (egy járókerék, két forgásirány); tern: háromgépes gépcsoport (külön turbina és szivattyú egy tengelyen).
   A csúszka a hálózat igénye: hiány (+) vagy többlet (−); a gép a hozzá legközelebbi megvalósítható üzemállapotot veszi fel.
   A fizika tiszta függvény (GFTour.phsPhysics); a rajz szemléltető, nem egy konkrét erőmű adata. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika (példagép: H = 400 m, Q = 100 m³/s, η = 0,90 / 0,88, V = 4 millió m³)
  // A nyomócső áramlási vesztesége NINCS benne; a hatásfok a gépcsoporté. MINT: a turbina legkisebb tartós terhelése, feltevés.
  var RHO = 1000, G = 9.81, H = 400, QN = 100, ET = 0.90, EP = 0.88, VOL = 4e6, MINT = 0.4, POLEPAIRS = 9, UN = 400, COSF = 0.95;
  var HYD = RHO * G * QN * H / 1e6, PT = HYD * ET, PP = HYD / EP, EWATER = RHO * G * VOL * H / 3.6e9;
  /** v: a hálózat igénye MW-ban (+ hiány, − többlet). P: a gép villamos teljesítménye a hálózat felől (+ betáplál, − felvesz). */
  T.phsPhysics = function (v, variant) {
    v = +v || 0; var tern = variant === "tern", best = null;
    function near(mode, lo, hi) { var P = clamp(v, lo, hi), d = Math.abs(v - P); if (!best || d < best.d - 1e-9) best = { mode: mode, P: P, d: d }; }
    near("stop", 0, 0); near("turbine", PT * MINT, PT); near("pump", -PP, -PP); if (tern) near("short", -PP + PT * MINT, -PP + PT);
    if (v === 0) best = { mode: "stop", P: 0, d: 0 };
    var m = best.mode, Qp = m === "pump" || m === "short" ? QN : 0, Qt = m === "turbine" ? QN * best.P / PT : m === "short" ? QN * (best.P + PP) / PT : 0;
    var hydT = RHO * G * Qt * H / 1e6, hydP = RHO * G * Qp * H / 1e6, Pt = hydT * ET, Pp = hydP / EP, net = Qp - Qt;
    return { mode: m, P: best.P, miss: v - best.P, Qt: Qt, Qp: Qp, net: net, Pt: Pt, Pp: Pp, hydT: hydT, hydP: hydP, loss: (hydT - Pt) + (Pp - hydP),
      rpm: m === "stop" ? 0 : 60 * 50 / POLEPAIRS, dir: m === "pump" && !tern ? -1 : 1, hours: net ? VOL / Math.abs(net) / 3600 : null, i: Math.abs(best.P) * 1e6 / (Math.sqrt(3) * UN * 1e3 * COSF) };
  };
  T.PHS = { H: H, Q: QN, ET: ET, EP: EP, V: VOL, PT: PT, PP: PP, HYD: HYD, MINT: MINT, ROUND: ET * EP, OUT: EWATER * ET, IN: EWATER / EP, HOURS: VOL / QN / 3600, BAR: RHO * G * H / 1e5, N: 60 * 50 / POLEPAIRS, POLEPAIRS: POLEPAIRS };
  var C = T.PHS;

  // ---------------------------------------------------------------- a rajz (hosszmetszet: balra fent a felső, jobbra lent az alsó tározó)
  var CX = 627, CY = 503, AX = 466;
  function chev(cls, x, y, a) { return '<path class="ar ' + cls + '" transform="translate(' + x + " " + y + ") rotate(" + a + ')" d="M-5 -6 L5 0 L-5 6"/>'; }
  function vanes(cls, x, y, n, d) { var s = "", i; for (i = 0; i < n; i++) s += '<g class="' + cls + '" style="--ph:' + (-i / n).toFixed(3) + ";transform-origin:" + x + "px " + y + 'px"><g transform="translate(' + x + " " + y + ')"><path class="w bw" d="' + d + '"/></g></g>'; return s; }
  function svg() {
    var s = "";
    s += '<path class="ground" d="M-500 150 H430 L650 322 H775 L818 440 H1500 V1000 H-500 Z"/>';
    // felső tározó
    s += '<g data-p="up"><path class="w o" d="M44 150 L68 134 H82 L112 212 H254 L284 134 H298 L322 150"/><path class="wtr" d="M90 156 L111 210 H255 L276 156 Z"/><path class="ln thin" d="M90 156 H276"/><text x="183" y="122" class="k" text-anchor="middle">' + tr("felső tározó", "upper reservoir") + '</text>' +
      '<text x="183" y="186" class="mu lv lv-d" text-anchor="middle">' + tr("ürül ▼", "emptying ▼") + '</text><text x="183" y="186" class="mu lv lv-u" text-anchor="middle">' + tr("telik ▲", "filling ▲") + "</text></g>";
    // alsó tározó
    s += '<g data-p="low"><path class="wtr" d="M826 452 L848 500 H966 L988 452 Z"/><path class="ln thin" d="M826 452 H988"/><path class="w o" d="M818 440 L826 452 L848 500 H966 L988 452 L996 440" style="fill:none"/><text x="907" y="428" class="k" text-anchor="middle">' + tr("alsó tározó", "lower reservoir") + '</text>' +
      '<text x="907" y="482" class="mu lv lv-d" text-anchor="middle">' + tr("telik ▲", "filling ▲") + '</text><text x="907" y="482" class="mu lv lv-u" text-anchor="middle">' + tr("ürül ▼", "emptying ▼") + "</text></g>";
    // vízutak: bevezető alagút, kiegyenlítő akna, nyomócső, alvízi alagút
    s += '<g data-p="surge"><rect class="wtr" x="394" y="156" width="16" height="48"/><path class="ln" d="M394 204 V116 H410 V204"/><text x="418" y="126" class="mu">' + tr("kiegyenlítő akna", "surge shaft") + "</text></g>";
    s += '<g data-p="pen"><path class="tun" d="M250 204 H404 L505 404"/><path class="tun rv-only" d="M505 404 V503 H604"/><path class="tun tn-only" d="M505 404 H713 V442 M566 404 V442"/><text x="446" y="330" class="mu" text-anchor="end">' + tr("nyomócső", "penstock") + "</text></g>";
    s += '<g data-p="tail"><path class="tun rv-only" d="M627 520 V562 H834 L858 496"/><path class="tun tn-only" d="M566 490 V562 H834 L858 496 M713 490 V562"/><text x="770" y="584" class="mu" text-anchor="middle">' + tr("alvízi alagút", "tailrace tunnel") + "</text></g>";
    // gépterem
    s += '<g data-p="cav"><path class="w o cave" d="M520 526 V392 Q627 346 734 392 V526 Z"/><path class="ln thin" d="M548 380 H706"/></g>';
    // újrarajzolt vízút a géptermen belül, hogy a gépek alatt is látszódjon
    s += '<path class="tun in rv-only" d="M520 503 H604"/><path class="tun in tn-only" d="M520 404 H713 V442 M566 404 V442 M566 490 V526 M713 490 V526"/>';
    // vízáramlás: n = a tározók közti nettó, t = turbinaág, p = szivattyúág
    s += '<path class="air fl n rv-only" d="M190 176 L256 204 H404 L505 404 V503 H604"/><path class="air fl n rv-only" d="M627 526 V562 H834 L880 474"/>';
    s += '<path class="air fl n tn-only" d="M190 176 L256 204 H404 L505 404"/><path class="air fl n tn-only" d="M713 562 H834 L880 474"/>';
    s += '<path class="air fl t tn-only" d="M505 404 H566 V444"/><path class="air fl t tn-only" d="M566 490 V562 H713"/><path class="air fl p tn-only" d="M713 562 V490"/><path class="air fl p tn-only" d="M713 442 V404 H505"/>';
    s += chev("d", 455, 305, 63) + chev("u", 455, 305, 243) + chev("d", 330, 204, 0) + chev("u", 330, 204, 180) + chev("d", 790, 562, 0) + chev("u", 790, 562, 180);
    // reverzibilis gép: csigaház, járókerék, tengely, motor-generátor egymás fölött
    s += '<g data-p="valve"><g class="rv-only"><circle class="w" cx="544" cy="503" r="12"/><path class="ln" d="M534 503 H554"/></g><g class="tn-only"><circle class="w" cx="566" cy="424" r="9"/><circle class="w" cx="713" cy="424" r="9"/></g></g>';
    s += '<g data-p="mach" class="rv-only"><rect class="wtr" x="572" y="486" width="30" height="34"/><rect class="wtr" x="652" y="486" width="30" height="34"/><rect class="wtr" x="600" y="484" width="54" height="38"/><g class="rot" data-k="rotr" style="--rs:1.4s">' + vanes("bsx", CX, CY, 5, "M6 -14 C18 -14 25 -8 26 1 L17 14 C11 12 7 5 6 -3 Z") +
      '</g><circle class="w m" cx="' + CX + '" cy="' + CY + '" r="7"/><text x="646" y="477" class="mu">' + tr("járókerék", "runner") + "</text></g>";
    s += '<g data-p="shaft" class="rv-only"><path class="ln m" d="M627 456 V494"/><rect class="w m" x="614" y="468" width="26" height="9" rx="2"/></g>';
    s += '<g data-p="gen" class="rv-only e"><rect class="w" x="582" y="402" width="22" height="58" rx="3"/><rect class="w" x="650" y="402" width="22" height="58" rx="3"/><rect class="w t" x="608" y="408" width="38" height="46" rx="3"/><path class="pole" d="M611 419 H643 M611 431 H643 M611 443 H643"/><text x="627" y="394" class="k" text-anchor="middle">' + tr("motor-generátor", "motor-generator") + "</text></g>";
    // háromgépes gépcsoport: turbina – motor-generátor – tengelykapcsoló – szivattyú vízszintes tengelyen
    s += '<g data-p="turb" class="tn-only"><rect class="w" x="546" y="442" width="40" height="48" rx="9"/><g class="rot" data-k="rott" style="--rs:1.4s">' + vanes("bs", 566, AX, 5, "M-12 -5 C-12 -15 -5 -20 3 -20 L13 -14 C11 -8 5 -5 -3 -5 Z") + '</g><circle class="w m" cx="566" cy="' + AX + '" r="5"/><text x="576" y="512" class="mu">' + tr("turbina", "turbine") + "</text></g>";
    s += '<g data-p="gen" class="tn-only e"><rect class="w" x="608" y="436" width="54" height="60" rx="6"/><path class="pole" d="M616 448 H654 M616 460 H654 M616 472 H654 M616 484 H654"/><text x="635" y="430" class="k" text-anchor="middle">' + tr("motor-generátor", "motor-generator") + "</text></g>";
    s += '<g data-p="shaft" class="tn-only"><path class="ln m" d="M586 466 H608 M662 466 H698"/><rect class="w m" data-k="clutch" x="674" y="452" width="11" height="28" rx="2"/><text x="680" y="446" class="mu" text-anchor="middle">' + tr("kapcsoló", "clutch") + "</text></g>";
    s += '<g data-p="pump" class="tn-only"><rect class="w" x="696" y="442" width="34" height="48" rx="5"/><path class="ln thin" d="M707 444 V488 M719 444 V488"/><g class="rot" data-k="rotp" style="--rs:1.4s">' + vanes("bs", 713, AX, 5, "M-8 -5 L-10 -17 L10 -19 L8 -5 Z") + '</g><circle class="w m" cx="713" cy="' + AX + '" r="5"/><text x="704" y="512" class="mu" text-anchor="end">' + tr("szivattyú", "pump") + "</text></g>";
    // villamos kivezetés
    s += '<path class="elb rv-only" d="M672 430 H752 V314"/><path class="el fe rv-only" d="M672 430 H752 V314"/><path class="elb tn-only" d="M662 440 L676 430 H752 V314"/><path class="el fe tn-only" d="M662 440 L676 430 H752 V314"/>';
    s += '<g data-p="trafo" class="e"><circle class="w" cx="752" cy="302" r="12"/><circle class="w" cx="752" cy="286" r="12"/><text x="736" y="298" class="mu" text-anchor="end">' + tr("transzformátor", "transformer") + "</text></g>";
    s += '<path class="elb" d="M752 274 V232 H790"/><path class="el fe" d="M752 274 V232 H790"/>';
    s += '<g data-p="grid"><path class="w t" d="M806 408 L816 220 H820 L830 408" style="fill:none"/><path class="ln" d="M790 232 H846 M796 252 H840 M811 330 L826 290 M825 330 L810 290"/><path class="ln thin" d="M846 232 Q900 242 1010 228 M790 232 L752 236"/><text x="818" y="208" class="mu" text-anchor="middle">' + tr("400 kV hálózat", "400 kV grid") + "</text></g>";
    // esésmagasság
    s += '<g data-p="dim"><path class="ln thin ctl" d="M276 156 H944 M944 452 H988"/><path class="ln thin" d="M930 156 V452 M922 156 H938 M922 452 H938"/><text x="922" y="330" text-anchor="middle" transform="rotate(-90 922 330)">' + tr("esésmagasság H = 400 m", "head H = 400 m") + "</text></g>";
    s += '<text x="300" y="640" text-anchor="middle" class="mu">' + tr("A rajz nem méretarányos: a gépterem nagyított.", "Not to scale: the machine hall is enlarged.") + "</text>";
    return s;
  }
  // minden kamera 1000 : 620 arányú
  var CAM = { all: [10, 60, 1000, 620], pen: [240, 95, 520, 322.4], unit: [480, 342, 300, 186], mach: [512, 380, 230, 142.6], tur: [500, 385, 230, 142.6], pum: [572, 385, 230, 142.6], gen: [532, 372, 200, 124], hall: [440, 330, 400, 248], grid: [560, 190, 400, 248] };

  // ---------------------------------------------------------------- a lépések
  var MODE = { turbine: ["Termel", "Generating"], pump: ["Szivattyúz", "Pumping"], short: ["Hidraulikus rövidzár", "Hydraulic short circuit"], stop: ["Áll", "Standing still"] };
  function state(p) {
    if (p.mode === "stop") return tr("A gép <b>áll</b>.", "The machine is <b>standing still</b>.");
    if (p.mode === "turbine") return tr("A gép <b>" + nf(p.P, 0) + " MW</b>-ot ad a hálózatba, " + nf(p.Qt, 0) + " m³/s vízzel.", "The machine feeds <b>" + nf(p.P, 0) + " MW</b> into the grid, using " + nf(p.Qt, 0) + " m³/s of water.");
    if (p.mode === "pump") return tr("A gép <b>" + nf(-p.P, 0) + " MW</b>-ot vesz fel, és " + nf(p.Qp, 0) + " m³/s vizet emel fel.", "The machine takes <b>" + nf(-p.P, 0) + " MW</b> and lifts " + nf(p.Qp, 0) + " m³/s of water.");
    return tr("A szivattyú " + nf(p.Pp, 0) + " MW-ot vesz fel, a turbina " + nf(p.Pt, 0) + " MW-ot visszaad: a hálózatból <b>" + nf(-p.P, 0) + " MW</b> hiányzik.", "The pump takes " + nf(p.Pp, 0) + " MW, the turbine returns " + nf(p.Pt, 0) + " MW: the grid supplies <b>" + nf(-p.P, 0) + " MW</b>.");
  }
  function steps(st) {
    var tern = st.variant === "tern", p = T.phsPhysics(st.v, st.variant), rpmU = tr("1/min", "rpm"), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; };
    return [
      { id: "store", cam: "all", on: ["up", "low", "dim", "pen", "cav"], set: 350,
        kick: tr("Két tározó", "Two reservoirs"), title: tr("Magasra emelt víz: ez a tárolt energia", "Water held high up: this is the stored energy"),
        text: tr("<p>A szivattyús tározó két medence, köztük nagy szintkülönbséggel. Amikor sok a villamos energia, a gép vizet emel a felső tározóba. Amikor kevés, a víz lezúdul, és villamos energiát termel.</p><p>A tárolt energia két dologtól függ: mennyi víz van fent, és milyen magasan.</p>",
          "<p>A pumped-storage plant is two reservoirs with a large difference in level. When there is plenty of electricity, the machine lifts water to the upper reservoir. When there is little, the water rushes down and generates electricity.</p><p>The stored energy depends on two things: how much water is up there, and how high.</p>"),
        calc: tr("Tele felső tározóból <b>" + nf(C.OUT, 0) + " MWh</b> villamos energia nyerhető, teljes teljesítményen <b>" + nf(C.HOURS, 1) + " óra</b> alatt.", "A full upper reservoir yields <b>" + nf(C.OUT, 0) + " MWh</b> of electricity, in <b>" + nf(C.HOURS, 1) + " hours</b> at full power.") +
          small("E = ρ · g · V · H · η; V = 4 millió m³, H = 400 m, η = " + nf(ET, 2) + ". Példagép.", "E = ρ · g · V · H · η; V = 4 million m³, H = 400 m, η = " + nf(ET, 2) + ". Example machine.") },
      { id: "pen", cam: "pen", on: ["pen", "surge", "up", "valve"],
        kick: tr("Nyomócső", "Penstock"), title: tr("A nyomócső alján hatalmas a nyomás", "The pressure at the foot of the penstock is enormous"),
        text: tr("<p>A víz alagúton és <b>nyomócsövön</b> jut a mélyen fekvő gépterembe. Itt ugyanaz a cső szolgál le- és fölfelé is.</p><p>Ha a gép hirtelen megáll, a mozgó víz lökést adna a csőnek. Ezt a <b>kiegyenlítő akna</b> fogja fel: a víz ide szalad föl.</p>",
          "<p>The water reaches the deep machine hall through a tunnel and the <b>penstock</b>. The same pipe serves both ways, down and up.</p><p>If the machine stops suddenly, the moving water would jolt the pipe. The <b>surge shaft</b> absorbs this: the water runs up into it.</p>"),
        calc: tr("A nyomás a cső alján, álló vízben <b>" + nf(C.BAR, 1) + " bar</b>.", "The pressure at the foot of the pipe, in still water, is <b>" + nf(C.BAR, 1) + " bar</b>.") +
          small("p = ρ · g · H. A csőben áramló víz súrlódási veszteségét a példa nem számolja: a valódi erőmű valamivel kevesebbet ad vissza.", "p = ρ · g · H. The friction loss of the flowing water is not included in the example: a real plant returns somewhat less.") },
      { id: "turbine", cam: tern ? "tur" : "unit", on: tern ? ["turb", "gen", "shaft", "valve"] : ["mach", "gen", "shaft", "valve"], el: true, set: 350,
        kick: tr("Termelés", "Generating"), title: tr("Hiány van: a víz lefelé fut", "There is a shortage: the water runs down"),
        text: tern ? tr("<p>A háromgépes elrendezésben három gép ül egy tengelyen: <b>turbina</b>, <b>motor-generátor</b> és <b>szivattyú</b>. Termeléskor a víz csak a turbinán megy át. A szivattyút a <b>tengelykapcsoló</b> leválasztja, ezért áll.</p>",
            "<p>In the three-machine arrangement, three machines share one shaft: a <b>turbine</b>, a <b>motor-generator</b> and a <b>pump</b>. When generating, the water passes only through the turbine. The <b>clutch</b> disconnects the pump, so it stands still.</p>")
          : tr("<p>A reverzibilis gépben egyetlen <b>járókerék</b> van. Termeléskor a víz kívülről befelé áramlik rajta, forgatja, majd lefelé távozik az alsó tározó felé. A tengely a gép fölött ülő motor-generátort hajtja, amely most generátor.</p>",
            "<p>The reversible machine has a single <b>runner</b>. When generating, the water flows through it from the outside in, turns it, and leaves downwards towards the lower reservoir. The shaft drives the motor-generator above, which now works as a generator.</p>"),
        calc: state(p) + small("P = ρ · g · Q · H · η, η = " + nf(ET, 2) + ". Teljes vízhozamnál " + nf(PT, 1) + " MW. A legkisebb tartós terhelés 40 % (feltevés).", "P = ρ · g · Q · H · η, η = " + nf(ET, 2) + ". At full flow " + nf(PT, 1) + " MW. The lowest steady load is 40 % (assumption).") },
      { id: "pump", cam: tern ? "pum" : "mach", on: tern ? ["pump", "gen", "shaft", "valve"] : ["mach", "gen", "shaft", "valve"], el: true, set: -450,
        kick: tr("Szivattyúzás", "Pumping"), title: tr("Többlet van: a víz fölfelé megy", "There is a surplus: the water goes up"),
        text: tern ? tr("<p>Most a motor-generátor motor, és a <b>szivattyút</b> hajtja. A turbina ugyanazon a tengelyen forog tovább, de a házából kiszorították a vizet, ezért alig fékez.</p><p>A tengely <b>ugyanarra</b> forog, mint termeléskor.</p>",
            "<p>The motor-generator is now a motor and drives the <b>pump</b>. The turbine keeps turning on the same shaft, but the water has been forced out of its casing, so it hardly brakes.</p><p>The shaft turns in the <b>same</b> direction as when generating.</p>")
          : tr("<p>Ugyanaz a járókerék most <b>fordítva</b> forog, és szivattyú lesz belőle: a vizet kifelé hajtja, föl a nyomócsőbe. A motor-generátor motorként a hálózatból veszi fel a teljesítményt.</p>",
            "<p>The same runner now turns the <b>other way</b> and becomes a pump: it drives the water outwards, up into the penstock. The motor-generator takes its power from the grid as a motor.</p>"),
        calc: state(p) + small("P = ρ · g · Q · H / η, η = " + nf(EP, 2) + ". Ugyanahhoz a vízhez szivattyúzáskor " + nf(PP, 1) + " MW kell, termeléskor csak " + nf(PT, 1) + " MW jön vissza.", "P = ρ · g · Q · H / η, η = " + nf(EP, 2) + ". For the same water, pumping needs " + nf(PP, 1) + " MW, while generating returns only " + nf(PT, 1) + " MW.") },
      { id: "gen", cam: "gen", on: ["gen", "shaft", "cav"], el: true, set: -450,
        kick: tr("Motor-generátor", "Motor-generator"), title: tr("Egy gép, két szerep", "One machine, two roles"),
        text: tr("<p>A <b>szinkrongép</b> generátor és motor is lehet. Az dönt, hogy a víz hajtja-e a tengelyt, vagy a tengely a vizet. A fordulatszámot mindkét üzemben a hálózat frekvenciája tartja.</p><p>A nagy forgó tömeg mindkét irányban segíti a frekvencia tartását.</p>",
          "<p>The <b>synchronous machine</b> can be a generator or a motor. What decides is whether the water drives the shaft or the shaft drives the water. In both modes the grid frequency holds the speed.</p><p>In both directions, the large rotating mass helps to hold the frequency.</p>"),
        calc: tr(POLEPAIRS + " póluspárral a fordulatszám <b>" + nf(C.N, 1) + " " + rpmU + "</b>.", "With " + POLEPAIRS + " pole pairs the speed is <b>" + nf(C.N, 1) + " " + rpmU + "</b>.") + " " + (p.mode === "stop" ? tr("Most áll.", "It is standing still now.") : (p.P > 0 ? tr("Most <b>generátor</b>", "It is now a <b>generator</b>") : tr("Most <b>motor</b>", "It is now a <b>motor</b>")) + (p.dir < 0 ? tr(", és fordított irányban forog.", ", turning in the reverse direction.") : tr(", és a termelés irányában forog.", ", turning in the generating direction."))) +
          small("n = 60 · f / p, f = 50 Hz.", "n = 60 · f / p, f = 50 Hz.") },
      { id: "switch", cam: "hall", on: tern ? ["shaft", "turb", "pump", "gen", "valve"] : ["mach", "shaft", "valve", "gen"],
        kick: tr("Átállás", "Changing over"), title: tern ? tr("Átállás forgás közben", "Changing over while turning") : tr("Átálláskor meg kell állni", "Changing over means stopping"),
        text: tern ? tr("<p>Mivel a forgásirány nem változik, a gépcsoportnak nem kell megállnia. A turbina fordulaton tartja a tengelyt, a tengelykapcsoló felpörgeti és összekapcsolja a szivattyút, majd a turbina elzár.</p><p>Az átállás ezért gyorsabb. Cserébe két vízgép, több cső és nagyobb gépterem kell.</p>",
            "<p>As the direction of rotation does not change, the set need not stop. The turbine keeps the shaft at speed, the clutch spins up and couples the pump, and then the turbine closes.</p><p>This makes the changeover faster. In return it needs two hydraulic machines, more pipes and a larger hall.</p>")
          : tr("<p>A két üzem között a gép <b>megáll</b>, és az ellenkező irányba indul. Szivattyúzás előtt sűrített levegővel kiszorítják a vizet a járókerékből, a gépet villamosan felpörgetik, a hálózathoz kapcsolják, és csak ezután engedik rá a vizet.</p><p>Ez perceket vesz igénybe. Cserébe egyetlen vízgép elég, ezért ez a legelterjedtebb megoldás.</p>",
            "<p>Between the two modes the machine <b>stops</b> and starts in the opposite direction. Before pumping, compressed air forces the water out of the runner, the machine is spun up electrically, connected to the grid, and only then is the water let in.</p><p>This takes minutes. In return a single hydraulic machine is enough, so this is the most common solution.</p>"),
        calc: tr("Üzemállapot most: <b>" + MODE[p.mode][0] + "</b>.", "Mode now: <b>" + MODE[p.mode][1] + "</b>.") + small("Húzd a csúszkát hiányról többletre, és figyeld a forgásirányt.", "Move the slider from shortage to surplus and watch the direction of rotation.") },
      { id: "control", cam: "hall", on: tern ? ["turb", "pump", "gen", "shaft", "tail"] : ["mach", "gen", "valve", "tail"], inset: "band", set: -200,
        kick: tr("Szabályozás", "Control"), title: tern ? tr("Hidraulikus rövidzár: egyszerre szivattyúz és termel", "Hydraulic short circuit: pumping and generating at once") : tr("Szivattyúzni csak teljes teljesítményen tud", "It can pump only at full power"),
        text: tern ? tr("<p>A szivattyú teljesítménye rögzített, a turbináé állítható. Ha <b>egyszerre</b> működnek, a felszivattyúzott víz egy része rögtön visszafut a turbinán. A hálózat csak a különbséget érzi, és az finoman szabályozható.</p><p>Az ára: a körbejáró vízen minden körben veszteség keletkezik.</p>",
            "<p>The pump's power is fixed, the turbine's is adjustable. When they run <b>at the same time</b>, part of the pumped water runs straight back through the turbine. The grid only sees the difference, and that can be finely controlled.</p><p>The price: the circulating water loses energy in every round.</p>")
          : tr("<p>Termeléskor a vezetőlapátok állítják a teljesítményt. Szivattyúzáskor viszont az állandó fordulatszám és az emelőmagasság szabja meg: a gép vagy teljes teljesítményt vesz fel, vagy áll.</p><p>Ezt a <b>változtatható fordulatszámú</b> motor-generátor oldja meg, vagy a háromgépes elrendezés.</p>",
            "<p>When generating, the guide vanes set the power. When pumping, however, the constant speed and the lift decide it: the machine either takes full power or stands still.</p><p>A <b>variable-speed</b> motor-generator solves this, or the three-machine arrangement.</p>"),
        calc: state(p) + " " + (Math.abs(p.miss) < 0.5 ? tr("Pontosan ennyi kellett.", "This is exactly what was needed.") : tr("Marad <b>" + nf(Math.abs(p.miss), 0) + " MW</b> " + (p.miss > 0 ? "hiány" : "többlet") + ", ezt más erőmű egyenlíti ki.", "A <b>" + (p.miss > 0 ? "shortage" : "surplus") + " of " + nf(Math.abs(p.miss), 0) + " MW</b> remains for other plants to balance.")) +
          (p.mode === "short" ? small("Turbinaág: " + nf(p.Qt, 0) + " m³/s, szivattyúág: " + nf(p.Qp, 0) + " m³/s, a felső tározóba nettó " + nf(p.net, 0) + " m³/s jut.", "Turbine branch: " + nf(p.Qt, 0) + " m³/s, pump branch: " + nf(p.Qp, 0) + " m³/s, net " + nf(p.net, 0) + " m³/s reaches the upper reservoir.") : "") },
      { id: "grid", cam: "grid", on: ["trafo", "grid", "gen"], el: true, set: 350,
        kick: tr("Hálózat", "Grid"), title: tr("Erőmű és fogyasztó egy helyen", "Power plant and consumer in one place"),
        text: tr("<p>A hálózat felől nézve a szivattyús tározó egyszer erőmű, másszor nagy fogyasztó. A kettő közötti váltás nagyobb, mint a gép névleges teljesítménye: a hiányból a többletbe a teljes sáv kihasználható.</p>",
          "<p>Seen from the grid, a pumped-storage plant is sometimes a power plant and sometimes a large consumer. The swing between the two is larger than the rated power of the machine: the whole range from shortage to surplus can be used.</p>"),
        calc: tr("Teljes átállás: +" + nf(PT, 0) + " MW-tól −" + nf(PP, 0) + " MW-ig, vagyis <b>" + nf(PT + PP, 0) + " MW</b>. Az áram a 400 kV-os oldalon most <b>" + nf(p.i, 0) + " A</b>.", "Full swing: from +" + nf(PT, 0) + " MW to −" + nf(PP, 0) + " MW, that is <b>" + nf(PT + PP, 0) + " MW</b>. The current on the 400 kV side is now <b>" + nf(p.i, 0) + " A</b>.") +
          small("I = P / (√3 · U · cos φ), cos φ = " + nf(COSF, 2) + ".", "I = P / (√3 · U · cos φ), cos φ = " + nf(COSF, 2) + ".") },
      { id: "round", cam: "all", on: ["up", "low", "pen", "tail", "cav"], inset: "energy", set: 350,
        kick: tr("Mérleg", "Balance"), title: tr("Kevesebbet ad vissza, mint amennyit felvesz", "It returns less than it takes"),
        text: tr("<p>A tározó nem termel energiát, hanem időben eltolja. Oda és vissza is van veszteség, ezért a felvett energia nagyjából <b>négyötöde</b> jön vissza.</p><p>Akkor éri meg, ha elég nagy az árkülönbség: olcsó órában szivattyúz, drága órában termel. Hogy ez a valóságban így van-e, azt az oldal alján mért adatok mutatják.</p>",
          "<p>The plant does not produce energy, it shifts it in time. There are losses both ways, so roughly <b>four fifths</b> of the energy taken comes back.</p><p>It pays off when the price difference is large enough: it pumps in cheap hours and generates in expensive ones. Measured data further down the page show whether this holds in practice.</p>"),
        calc: tr("Körhatásfok: 0,90 · 0,88 = <b>" + nf(100 * C.ROUND, 1) + " %</b>. Ha 50 €/MWh áron szivattyúz, legalább <b>" + nf(50 / C.ROUND, 1) + " €/MWh</b> áron kell eladnia.", "Round-trip efficiency: 0.90 · 0.88 = <b>" + nf(100 * C.ROUND, 1) + " %</b>. If it pumps at 50 €/MWh, it must sell at <b>" + nf(50 / C.ROUND, 1) + " €/MWh</b> or more.") +
          small("Díjak, karbantartás és a nyomócső vesztesége nélkül.", "Without fees, maintenance and the penstock loss.") }
    ];
  }

  // a megvalósítható teljesítménysávok és a kért érték (a kis ablak)
  function bandInset(st) {
    var tern = st.variant === "tern", p = T.phsPhysics(st.v, st.variant), x = function (v) { return 14 + 222 * (v + 460) / 820; }, s = "";
    function bar(y, a, b, on) { return '<rect x="' + x(a).toFixed(1) + '" y="' + y + '" width="' + Math.max(4, x(b) - x(a)).toFixed(1) + '" height="12" rx="3" fill="' + (on ? "#8ab4ff" : "#3a5262") + '"/>'; }
    [[tr("reverzibilis", "reversible"), 24, !tern, [[-PP, -PP], [0, 0], [PT * MINT, PT]]], [tr("háromgépes", "three-machine"), 58, tern, [[-PP, -PP], [-PP + PT * MINT, -PP + PT], [0, 0], [PT * MINT, PT]]]].forEach(function (r) {
      s += '<text x="14" y="' + (r[1] - 5) + '" fill="' + (r[2] ? "#e9f1ee" : "#6f8680") + '" font-size="10.5" font-family="inherit">' + r[0] + '</text><path d="M14 ' + (r[1] + 6) + ' H236" stroke="#2a3d45"/>' + r[3].map(function (b) { return bar(r[1], b[0], b[1], r[2]); }).join("");
    });
    s += '<path d="M' + x(st.v).toFixed(1) + ' 8 V78" stroke="#f2b84b" stroke-width="1.6" stroke-dasharray="3 3"/><circle cx="' + x(p.P).toFixed(1) + '" cy="' + (tern ? 64 : 30) + '" r="5" fill="#f2b84b" stroke="#090f14" stroke-width="2"/>';
    s += '<text x="14" y="94" fill="#6f8680" font-size="10" font-family="inherit">' + tr("felvesz", "takes") + '</text><text x="' + x(0).toFixed(1) + '" y="94" text-anchor="middle" fill="#6f8680" font-size="10" font-family="inherit">0 MW</text><text x="236" y="94" text-anchor="end" fill="#6f8680" font-size="10" font-family="inherit">' + tr("betáplál", "feeds in") + "</text>";
    return "<h4>" + tr("Tartósan elérhető teljesítmény; szaggatott: a kért érték", "Power it can hold; dashed: the value requested") + '</h4><svg viewBox="0 0 250 100">' + s + "</svg>";
  }
  function energyInset() {
    var w = function (v) { return 226 * v / C.IN; }, row = function (y, v, c, t) { return '<rect x="12" y="' + y + '" width="' + w(v).toFixed(1) + '" height="14" rx="3" fill="' + c + '"/><text x="12" y="' + (y - 4) + '" fill="#a3b6b1" font-size="10.5" font-family="inherit">' + t + "</text>"; };
    return "<h4>" + tr("Egy teljes töltés és ürítés", "One full filling and emptying") + '</h4><svg viewBox="0 0 250 84">' + row(18, C.IN, "#8ab4ff", tr("felvett: ", "taken: ") + nf(C.IN, 0) + " MWh") + row(56, C.OUT, "#f2b84b", tr("visszaadott: ", "returned: ") + nf(C.OUT, 0) + " MWh") + "</svg>";
  }

  // az üzemállapot adja az áramlás irányát, a forgást és a feliratokat
  function apply(st, c) {
    var tern = st.variant === "tern", p = T.phsPhysics(st.v, st.variant), svg = c.svg, all = function (q) { return svg.querySelectorAll(q); };
    svg.setAttribute("data-mode", p.mode); svg.setAttribute("data-net", p.net > 0.5 ? "up" : p.net < -0.5 ? "down" : "none"); svg.setAttribute("data-spin", p.dir < 0 ? "back" : "fore");
    svg.style.setProperty("--rs", "1.4s"); svg.style.setProperty("--ad", clamp(3 - 2 * Math.max(p.Qt, p.Qp) / QN, 0.9, 3).toFixed(2) + "s");
    function flow(q, on, back) { [].forEach.call(all(q), function (e) { e.classList.toggle("off", !on); e.classList.toggle("back", !!back); }); }
    flow(".fl.n", Math.abs(p.net) > 0.5, p.net > 0); flow(".fl.t", p.Qt > 0); flow(".fl.p", p.Qp > 0); flow(".fe", p.mode !== "stop", p.P < 0);
    [["rotr", p.mode !== "stop"], ["rott", p.mode !== "stop"], ["rotp", p.Qp > 0]].forEach(function (r) { var g = svg.querySelector('[data-k="' + r[0] + '"]'); if (g) g.classList.toggle("still", !r[1]); });
    [].forEach.call(all(".pole"), function (e) { e.classList.toggle("off", p.mode === "stop"); });
    var k = svg.querySelector('[data-k="clutch"]'); if (k) k.setAttribute("transform", tern && p.Qp > 0 ? "translate(0 0)" : "translate(-4 0)");
  }

  T.register("phs", {
    camBase: 1000, cam: CAM, svg: svg, steps: steps, apply: apply,
    variants: [{ id: "rev", hu: "Reverzibilis", en: "Reversible" }, { id: "tern", hu: "Háromgépes", en: "Three-machine" }], variantsLabel: { hu: "Elrendezés", en: "Arrangement" },
    param: { min: -450, max: 350, step: 10, def: 350, hu: "A hálózaton", en: "On the grid", fmt: function (v) { return nf(Math.abs(v), 0) + " MW" + (v > 0 ? tr(" hiány", " short") : v < 0 ? tr(" többlet", " surplus") : tr(", egyensúly", ", balance")); } },
    insets: [{ id: "band", pos: "l", w: 262, dyn: true, html: bandInset }, { id: "energy", pos: "l", w: 262, html: energyInset }],
    aria: function () { return tr("Szivattyús tározó metszetének animált rajza, lépésenként nagyítva", "Animated section drawing of a pumped-storage plant, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagép: esés 400 m, vízhozam 100 m³/s, tározótérfogat 4 millió m³, hatásfok 90 % (turbina) és 88 % (szivattyú); a nyomócső vesztesége nincs benne. Nem egy konkrét erőmű adata.", "Illustrative example machine: head 400 m, flow 100 m³/s, reservoir volume 4 million m³, efficiency 90 % (turbine) and 88 % (pump); the penstock loss is not included. Not data of a specific plant."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
