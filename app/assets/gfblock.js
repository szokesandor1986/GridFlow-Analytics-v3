/* GridFlow – elvi sémák (GFBlock): blokkvázlatok animált energiaúttal, lépésenkénti magyarázattal, magyar és angol felirattal.
   A térhatású nézetek (gfiso-*.js) mellett ez a „séma” nézet: dobozok, ikonok és közegenként színezett útvonalak.
   Nincs mért vagy kitalált üzemi adat; a mozgás csak az irányt és a közeget mutatja. A mozgást a gfblock.css
   a (prefers-reduced-motion: no-preference) feltétel mögé teszi, így a „Mozgás” kapcsoló (GFMotion) is leállítja.
   Tiszta részek (svg, schemes) Node-ban tesztelhetők: tests/test_gfblock.js. */
(function (root) {
  "use strict";
  const tr = (hu, en) => (root.GFI18n?.language === "en" ? en : hu);
  const pick = (pair) => tr(pair[0], pair[1]);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const f1 = (v) => (Math.round(v * 10) / 10).toString();

  // Közegek: [szín, magyar név, angol név, rajzstílus]. A szín mellett a jelmagyarázat és a nyilak is hordozzák az információt.
  const KINDS = {
    air: ["#8ea0aa", "Levegő", "Air"],
    wind: ["#8ea0aa", "Szél", "Wind"],
    sun: ["#e8b923", "Napsugárzás", "Sunlight"],
    fuel: ["#c7673a", "Földgáz", "Natural gas"],
    flue: ["#d39a55", "Forró égéstermék, füstgáz", "Hot combustion gas, flue gas"],
    primary: ["#d9822b", "Primer hűtőközeg (nyomás alatti víz)", "Primary coolant (pressurised water)"],
    steam: ["#9b8fd0", "Gőz", "Steam"],
    water: ["#4f9fc0", "Víz, kondenzátum", "Water, condensate"],
    cool: ["#4fb3a3", "Hűtővíz", "Cooling water"],
    ac: ["#d9a521", "Villamos energia – váltakozó áramú ág (AC)", "Electrical energy – AC side"],
    dc: ["#4d8fd6", "Villamos energia – egyenáramú ág (DC)", "Electrical energy – DC side"],
    shaft: ["#7d8a92", "Tengely (mechanikai teljesítmény)", "Shaft (mechanical power)"],
    signal: ["#7d8a92", "Mérő- és vezérlőjel", "Measurement and control signal"],
  };

  // Ikonok: a (0,0) körül, kb. ±30 × ±26 egységen belül. A „gfb-spin”, „gfb-flame”, „gfb-puff” osztályok mozognak (CSS).
  const ROT = (a) => 'transform="rotate(' + a + ')"';
  const I = {
    comp: '<path d="M-27-17L27-9V9L-27 17Z"/><path d="M-19-14V14M-10-12V12M-1-11V11M8-10V10M17-9V9"/>',
    turb: '<path d="M-27-8L27-18V18L-27 8Z"/><path d="M-19-7V7M-10-8V8M-1-10V10M8-12V12M17-14V14"/>',
    comb: '<rect x="-24" y="-17" width="48" height="34" rx="12"/><path class="gfb-flame" fill="#e8803a" stroke="#c7532a" d="M0 12C-10 6-5-1-2-9C2-3 9 0 6 7C5 10 3 11 0 12Z"/>',
    gen: '<circle r="19"/><circle class="gfb-ring gfb-spin" r="24" stroke-dasharray="3 7" opacity=".55"/><text class="gfb-g" y="6" text-anchor="middle">G</text>',
    trafo: '<circle cx="-9" r="14"/><circle cx="9" r="14"/><path d="M-30 0H-23M23 0H30"/>',
    hrsg: '<rect x="-26" y="-20" width="52" height="40" rx="4"/><path d="M-19-12H15Q20-12 20-7.5Q20-3 15-3H-15Q-20-3-20 1.5Q-20 6-15 6H19"/><path d="M-19 13H19" opacity=".55"/>',
    stack: '<path d="M-9 24L-5-14H5L9 24Z"/><path d="M-5-8H5M-6 2H6"/><circle class="gfb-puff" cx="0" cy="-20" r="4"/><circle class="gfb-puff gfb-puff2" cx="4" cy="-20" r="3"/><circle class="gfb-puff gfb-puff3" cx="-3" cy="-20" r="3.4"/>',
    cond: '<rect x="-26" y="-16" width="52" height="32" rx="4"/><path d="M-19-7H19M-19 0H19M-19 7H19"/><path d="M-30-7H-26M26 7H30" opacity=".7"/>',
    pump: '<circle r="12"/><path d="M5-7L-8 0L5 7Z" fill="currentColor"/>',
    react: '<path d="M-17-24Q-17-32 0-32Q17-32 17-24V22Q17 32 0 32Q-17 32-17 22Z"/><path d="M-9-24V-8M0-24V-8M9-24V-8"/><rect x="-12" y="-4" width="24" height="22" rx="2" fill="#d9822b" fill-opacity=".35"/><path d="M-8 0V14M-3 0V14M3 0V14M8 0V14" opacity=".6"/>',
    sg: '<path d="M-17-24Q-17-32 0-32Q17-32 17-24V22Q17 32 0 32Q-17 32-17 22Z"/><path d="M-17-12H17" opacity=".55"/><path d="M-10 24V4Q-10-4-5-4T0 4V24M0 24V4Q0-4 5-4T10 4V24" stroke="#d9822b"/>',
    prz: '<path d="M-10-13Q-10-20 0-20Q10-20 10-13V15Q10 20 0 20Q-10 20-10 15Z"/><path d="M-6 12H6M-6 7H6" stroke="#d9822b"/><path d="M0-20V-24" opacity=".6"/>',
    rotor: '<g class="gfb-spin"><circle class="gfb-hit" r="29" fill="none" stroke="none"/><path d="M-3-3L-4-27Q0-30 4-27L3-3Z"/><path d="M-3-3L-4-27Q0-30 4-27L3-3Z" ' + ROT(120) + '/><path d="M-3-3L-4-27Q0-30 4-27L3-3Z" ' + ROT(240) + '/></g><circle r="4.5" fill="currentColor"/>',
    gear: '<circle cx="-9" r="10"/><circle cx="11" r="7.5"/><circle cx="-9" r="3"/><circle cx="11" r="2.5"/><path d="M-9-14V-18M-9 14V18M-23 0H-19M5 0H1" opacity=".7"/>',
    conv: '<path d="M-27 0q3.5-9 7 0t7 0"/><path d="M-9 0H7M3.5-3.5L7 0L3.5 3.5"/><path d="M12-3.5H27M12 3.5H27"/>',
    inv: '<path d="M-27-3.5H-12M-27 3.5H-12"/><path d="M-9 0H7M3.5-3.5L7 0L3.5 3.5"/><path d="M12 0q3.5-9 7 0t7 0"/>',
    pv: '<path d="M-27 18L-16-16H28L17 18Z"/><path d="M-22 5H22M-12-5H25M-7 18L2-16M6 18L15-16M-18 18L-9-16" opacity=".6"/>',
    dcc: '<rect x="-24" y="-16" width="48" height="32" rx="4"/><path d="M-24-6H-12M-24 6H-12M12 0H24M-12-9V9M-12-9H0V9H-12ZM0-6H12M0 6H12" opacity=".9"/>',
    bat: '<rect x="-25" y="-15" width="46" height="30" rx="4"/><rect x="21" y="-6" width="5" height="12" rx="1"/><path d="M-18-8V8M-10-8V8M-2-8V8" stroke="#4fb35f" stroke-width="3.4"/><path d="M6-8V8" stroke="currentColor" opacity=".35" stroke-width="3.4"/>',
    pcs: '<rect x="-26" y="-17" width="52" height="34" rx="5"/><path d="M-18-6H3M-0-9.5L4-6L0-2.5M18 6H-3M0 2.5L-4 6L0 9.5" opacity=".95"/>',
    bms: '<rect x="-17" y="-15" width="34" height="30" rx="3"/><path d="M-9-15V-21M0-15V-21M9-15V-21M-9 15V21M0 15V21M9 15V21"/><path d="M-9 4L-4-4L0 3L4-8L9 1" stroke="#4fb35f"/>',
    grid: '<path d="M0-25L-11 25M0-25L11 25M-7-6H7M-9 8H9M-4-16H4"/><path d="M-16-18H16M-12-10H12" opacity=".8"/>',
    wave: '<path d="M-27-4q5-6 9 0t9 0t9 0t9 0" stroke="#4f9fc0"/><path d="M-27 6q5-6 9 0t9 0t9 0t9 0" stroke="#4f9fc0" opacity=".6"/><path d="M-26-16V16H-18" opacity=".7"/>',
    rack: '<path d="M-16-22V22M-8-22V22M0-22V22M8-22V22M16-22V22"/><path d="M-20-12H20M-20 0H20M-20 12H20" opacity=".5"/>',
    kaplan: '<path d="M-22-14H22M-22 14H22" opacity=".7"/><circle class="gfb-hit" r="16" fill="none" stroke="none"/><g class="gfb-spin"><circle class="gfb-hit" r="16" fill="none" stroke="none"/><path d="M0 0L-7-12Q0-15 7-12Z"/><path d="M0 0L-7-12Q0-15 7-12Z" ' + ROT(90) + '/><path d="M0 0L-7-12Q0-15 7-12Z" ' + ROT(180) + '/><path d="M0 0L-7-12Q0-15 7-12Z" ' + ROT(270) + '/></g><circle r="3" fill="currentColor"/>',
    dtube: '<path d="M-24-14H-8L22 6V20H-24Z"/><path d="M-24 0H-12" opacity=".5"/>',
    pylon: '<path d="M0-26L-10 26M0-26L10 26M-6-6H6M-8 8H8M-4-16H4"/><path d="M-17-19H17M-13-11H13" opacity=".8"/>',
    disc: '<path d="M0-24V-6M0 24V6"/><path d="M0-6L10 8"/><circle cx="0" cy="-6" r="2.2" fill="currentColor"/><circle cx="0" cy="6" r="2.2" fill="currentColor"/>',
    brk: '<path d="M0-24V-10M0 24V10"/><rect x="-10" y="-10" width="20" height="20"/><path d="M-10-10L10 10" opacity=".5"/>',
    trafo2: '<path d="M0-30V-20M0 30V20"/><circle cy="-9" r="14"/><circle cy="9" r="14"/>',
  };

  // Kis segédek az útvonalakhoz: "csomópont.oldal.arány" (oldal: l, r, t, b), vagy [x, y] pont.
  function anchor(N, ref) {
    if (typeof ref !== "string") return ref;
    const [id, side, t] = ref.split(".");
    const n = N[id];
    if (!n) throw new Error("ismeretlen csomópont: " + id);
    const k = t === undefined ? 0.5 : Number("0." + t);
    if (side === "l") return [n.x, n.y + n.h * k];
    if (side === "r") return [n.x + n.w, n.y + n.h * k];
    if (side === "t") return [n.x + n.w * k, n.y];
    return [n.x + n.w * k, n.y + n.h];
  }
  const route = (N, pts) => "M" + pts.map((p) => anchor(N, p)).map(([x, y]) => f1(x) + " " + f1(y)).join("L");

  // ——— A sémák ———
  const S = {};

  S.ccgt = {
    title: ["Kombinált ciklusú gázturbinás erőmű", "Combined-cycle gas turbine power plant"],
    vb: [894, 395, 0, 10],
    intro: [
      "Két körfolyamat egymás után: a gázturbina kipufogógázának hője gőzt termel, amely a gőzturbinát hajtja. Válassz egy lépést, vagy kattints egy elemre.",
      "Two cycles in series: the exhaust heat of the gas turbine makes steam, which drives the steam turbine. Pick a step, or click a part.",
    ],
    note: ["Elvi kapcsolás · nem konkrét erőmű · nem üzemi mérés", "Conceptual diagram · not a specific plant · not operational measurements"],
    nodes: [
      { id: "comp", x: 20, y: 60, icon: "comp", l: ["Kompresszor", "Compressor"] },
      { id: "comb", x: 144, y: 60, icon: "comb", l: ["Égéstér", "Combustor"] },
      { id: "gt", x: 268, y: 60, icon: "turb", l: ["Gázturbina", "Gas turbine"] },
      { id: "g1", x: 392, y: 60, icon: "gen", l: ["Generátor|(gázturbina)", "Generator|(gas turbine)"] },
      { id: "stack", x: 144, y: 214, icon: "stack", l: ["Kémény", "Stack"] },
      { id: "hrsg", x: 268, y: 214, icon: "hrsg", l: ["Hőhasznosító|kazán (HRSG)", "Heat-recovery|boiler (HRSG)"] },
      { id: "st", x: 392, y: 214, icon: "turb", l: ["Gőzturbina", "Steam turbine"] },
      { id: "g2", x: 516, y: 214, icon: "gen", l: ["Generátor|(gőzturbina)", "Generator|(steam turbine)"] },
      { id: "cond", x: 392, y: 326, h: 64, icon: "cond", l: ["Kondenzátor", "Condenser"] },
      { id: "pump", inline: true, x: 354, y: 358, icon: "pump", l: ["Tápszivattyú", "Feedwater pump"] },
      { id: "trafo", x: 660, y: 137, icon: "trafo", l: ["Transzformátor", "Transformer"] },
      { id: "grid", x: 790, y: 137, w: 84, icon: "grid", l: ["Hálózat", "Grid"] },
    ],
    flows: [
      { id: "air", kind: "air", p: [[[2, 85.8], "comp.l.3"]] },
      { id: "fuel", kind: "fuel", p: [[[192, 34], "comb.t.5"]] },
      { id: "ca", kind: "air", p: [["comp.r.3", "comb.l.3"]] },
      { id: "cg", kind: "flue", p: [["comb.r.3", "gt.l.3"]] },
      { id: "shaft1", kind: "shaft", p: [["comp.r.8", "comb.l.8"], ["comb.r.8", "gt.l.8"], ["gt.r.8", "g1.l.8"]] },
      { id: "eg", kind: "flue", p: [["gt.b.5", "hrsg.t.5"]] },
      { id: "es", kind: "flue", p: [["hrsg.l.3", "stack.r.3"]] },
      { id: "steam", kind: "steam", p: [["hrsg.r.3", "st.l.3"]] },
      { id: "shaft2", kind: "shaft", p: [["st.r.8", "g2.l.8"]] },
      { id: "ex", kind: "steam", p: [["st.b.5", "cond.t.5"]] },
      { id: "cw", kind: "water", p: [["cond.l.5", [316, 358], "hrsg.b.5"]] },
      { id: "cin", kind: "cool", p: [[[548, 377], "cond.r.8"]] },
      { id: "cout", kind: "cool", p: [["cond.r.25", [548, 342]]] },
      { id: "e1", kind: "ac", p: [["g1.r.5", [708, 103], "trafo.t.5"]] },
      { id: "e2", kind: "ac", p: [["g2.r.5", [708, 257], "trafo.b.5"]] },
      { id: "e3", kind: "ac", p: [["trafo.r.5", "grid.l.5"]] },
    ],
    ext: [
      { x: 20, y: 52, a: "start", t: ["Levegő", "Air"] },
      { x: 192, y: 28, a: "middle", t: ["Földgáz", "Natural gas"] },
      { x: 556, y: 363, a: "start", t: ["Hűtővíz", "Cooling water"] },
    ],
    steps: [
      { n: ["comp"], f: ["air", "ca"], t: ["Levegő sűrítése", "Compressing the air"],
        b: ["A kompresszor beszívja a levegőt, és az égéstér nyomására sűríti.", "The compressor draws in air and raises its pressure to that of the combustor."] },
      { n: ["comb"], f: ["fuel", "ca", "cg"], t: ["Égés", "Combustion"],
        b: ["Az égéstérbe földgáz érkezik, és a sűrített levegőben elég. Forró, nagynyomású égéstermék keletkezik.", "Natural gas enters the combustor and burns in the compressed air. Hot, high-pressure combustion gas is produced."] },
      { n: ["gt", "g1", "comp"], f: ["cg", "shaft1"], t: ["Gázturbina és generátor", "Gas turbine and generator"],
        b: ["Az égéstermék a gázturbinában kitágul, és forgatja a tengelyt. A tengely hajtja a kompresszort és az első generátort is.", "The gas expands in the gas turbine and turns the shaft. The shaft drives both the compressor and the first generator."] },
      { n: ["hrsg", "stack"], f: ["eg", "es"], t: ["Hőhasznosítás", "Heat recovery"],
        b: ["A kipufogógáz még forró. A hőhasznosító kazánban vizet gőzzé alakít, majd lehűlve a kéményen át távozik.", "The exhaust is still hot. In the heat-recovery boiler it turns water into steam, then leaves cooled through the stack."] },
      { n: ["st", "g2"], f: ["steam", "shaft2"], t: ["Gőzturbina", "Steam turbine"],
        b: ["A gőz a gőzturbinát hajtja, amely a második generátoron további villamos energiát termel. Így a tüzelőanyag hőjéből több hasznosul, mint a gázturbinával egyedül.", "The steam drives the steam turbine, which produces more electrical energy in the second generator. More of the fuel's heat is used than with the gas turbine alone."] },
      { n: ["cond", "pump"], f: ["ex", "cw", "cin", "cout"], t: ["Kondenzátor és tápszivattyú", "Condenser and feedwater pump"],
        b: ["A kondenzátorban a gőz vízzé csapódik le, a hőt a hűtővíz viszi el. A tápszivattyú a vizet visszanyomja a hőhasznosító kazánba.", "In the condenser the steam turns back into water and the cooling water carries the heat away. The feedwater pump returns the water to the boiler."] },
      { n: ["trafo", "grid", "g1", "g2"], f: ["e1", "e2", "e3"], t: ["Hálózatra adás", "Delivery to the grid"],
        b: ["Mindkét generátor villamos energiáját a transzformátor a hálózat feszültségére emeli.", "The transformer raises the voltage of both generators' output to the grid voltage."] },
    ],
  };

  S.nuclear = {
    title: ["Nyomottvizes atomerőmű", "Pressurised water reactor"],
    vb: [900, 355, 0, 0],
    intro: [
      "Két elválasztott vízkör: a reaktort hűtő primer kör és a gőzt adó szekunder kör. A gőzfejlesztő adja át közöttük a hőt. Válassz egy lépést, vagy kattints egy elemre.",
      "Two separate water circuits: the primary circuit cooling the reactor and the secondary circuit making steam. The steam generator transfers heat between them. Pick a step, or click a part.",
    ],
    note: ["Elvi ábra · a biztonsági rendszerek, a konténment és a hűtővízkör részletei nincsenek ábrázolva", "Conceptual diagram · safety systems, containment and cooling-water details are omitted"],
    nodes: [
      { id: "react", x: 20, y: 96, w: 112, h: 130, icon: "react", l: ["Reaktor", "Reactor"] },
      { id: "prz", x: 131, y: 8, w: 80, h: 70, icon: "prz", l: ["Nyomástartó", "Pressuriser"] },
      { id: "sg", x: 210, y: 96, w: 112, h: 130, icon: "sg", l: ["Gőzfejlesztő", "Steam|generator"] },
      { id: "cpump", inline: true, x: 171, y: 200, icon: "pump", l: ["Keringtető|szivattyú", "Coolant|pump"] },
      { id: "turb", x: 420, y: 103, w: 112, icon: "turb", l: ["Gőzturbina", "Steam turbine"] },
      { id: "gen", x: 560, y: 103, icon: "gen", l: ["Generátor", "Generator"] },
      { id: "trafo", x: 684, y: 103, icon: "trafo", l: ["Transzformátor", "Transformer"] },
      { id: "grid", x: 808, y: 103, w: 84, icon: "grid", l: ["Hálózat", "Grid"] },
      { id: "cond", x: 420, y: 270, w: 112, h: 70, icon: "cond", l: ["Kondenzátor", "Condenser"] },
      { id: "fpump", inline: true, x: 370, y: 305, icon: "pump", l: ["Tápszivattyú", "Feedwater pump"] },
    ],
    flows: [
      { id: "hot", kind: "primary", p: [["react.r.25", "sg.l.25"]] },
      { id: "cold", kind: "primary", p: [["sg.l.8", "react.r.8"]] },
      { id: "surge", kind: "primary", plain: true, p: [[[171, 78], [171, 128.5]]] },
      { id: "steam", kind: "steam", p: [["sg.r.25", "turb.l.3"]] },
      { id: "shaft", kind: "shaft", p: [["turb.r.8", "gen.l.8"]] },
      { id: "ex", kind: "steam", p: [["turb.b.5", "cond.t.5"]] },
      { id: "cw", kind: "water", p: [["cond.l.5", [266, 305], "sg.b.5"]] },
      { id: "cout", kind: "cool", p: [["cond.r.25", [592, 287.5]]] },
      { id: "cin", kind: "cool", p: [[[592, 322.5], "cond.r.75"]] },
      { id: "e1", kind: "ac", p: [["gen.r.5", "trafo.l.5"]] },
      { id: "e2", kind: "ac", p: [["trafo.r.5", "grid.l.5"]] },
    ],
    ext: [
      { x: 20, y: 258, a: "start", t: ["Primer kör – zárt hűtőközeg", "Primary circuit – closed coolant loop"] },
      { x: 336, y: 258, a: "start", t: ["Szekunder víz–gőz kör", "Secondary water–steam circuit"] },
      { x: 600, y: 309, a: "start", t: ["Hűtővíz", "Cooling water"] },
    ],
    steps: [
      { n: ["react"], f: ["hot"], t: ["Hőtermelés a reaktorban", "Heat from the reactor"],
        b: ["A maghasadás a reaktor zónájában hőt termel. A primer kör vize átáramlik a zónán, felmelegszik, és elviszi a hőt.", "Nuclear fission produces heat in the reactor core. Primary water flows through the core, warms up and carries the heat away."] },
      { n: ["prz"], f: ["surge"], t: ["Nyomástartás", "Pressure control"],
        b: ["A nyomástartó szabályozza a primer kör nyomását. A nagy nyomás miatt a víz a magas hőmérsékleten sem forr fel.", "The pressuriser controls the pressure of the primary circuit. At that high pressure the water does not boil even at high temperature."] },
      { n: ["sg", "cpump"], f: ["hot", "cold"], t: ["Gőzfejlesztő", "Steam generator"],
        b: ["A forró primer víz a gőzfejlesztőben átadja a hőt a szekunder körnek, majd a keringtető szivattyú visszanyomja a reaktorba. A két kör vize nem keveredik.", "The hot primary water gives its heat to the secondary circuit in the steam generator, then the coolant pump returns it to the reactor. The water of the two circuits does not mix."] },
      { n: ["turb", "gen"], f: ["steam", "shaft"], t: ["Gőzturbina és generátor", "Steam turbine and generator"],
        b: ["A szekunder körben keletkező gőz a gőzturbinát hajtja, a turbina pedig a generátort.", "The steam made in the secondary circuit drives the steam turbine, and the turbine drives the generator."] },
      { n: ["cond", "fpump"], f: ["ex", "cw", "cin", "cout"], t: ["Kondenzátor és tápszivattyú", "Condenser and feedwater pump"],
        b: ["A kondenzátorban a gőz vízzé csapódik le, a hűtővíz elviszi a hőt. A tápszivattyú visszanyomja a vizet a gőzfejlesztőbe.", "In the condenser the steam turns back into water and cooling water carries the heat away. The feedwater pump returns the water to the steam generator."] },
      { n: ["trafo", "grid"], f: ["e1", "e2"], t: ["Hálózatra adás", "Delivery to the grid"],
        b: ["A transzformátor a generátor feszültségét a hálózat feszültségére emeli.", "The transformer raises the generator voltage to the grid voltage."] },
    ],
  };

  S.wind = {
    title: ["Szélerőmű", "Wind turbine"],
    vb: [780, 162, 0, 44],
    intro: [
      "A szél mozgási energiáját a rotor mechanikai teljesítménnyé, a generátor és az átalakító hálózati villamos energiává alakítja. Válassz egy lépést, vagy kattints egy elemre.",
      "The rotor turns the kinetic energy of the wind into mechanical power; the generator and the converter turn it into grid-compatible electrical energy. Pick a step, or click a part.",
    ],
    note: ["Példa teljes teljesítményű átalakítós típusra · elvi ábra · nem üzemi mérés", "Example of a full-converter type · conceptual diagram · not operational measurements"],
    nodes: [
      { id: "rotor", x: 20, y: 80, w: 104, icon: "rotor", l: ["Rotor", "Rotor"] },
      { id: "gb", x: 148, y: 80, icon: "gear", dashed: true, l: ["Hajtómű", "Gearbox"] },
      { id: "gen", x: 272, y: 80, icon: "gen", l: ["Generátor", "Generator"] },
      { id: "conv", x: 396, y: 80, icon: "conv", l: ["Teljes|átalakító", "Full|converter"] },
      { id: "trafo", x: 520, y: 80, icon: "trafo", l: ["Transzformátor", "Transformer"] },
      { id: "grid", x: 644, y: 80, w: 84, icon: "grid", l: ["Hálózat", "Grid"] },
    ],
    flows: [
      { id: "wind", kind: "wind", p: [[[2, 105.8], "rotor.l.3"]] },
      { id: "shaft", kind: "shaft", p: [["rotor.r.8", "gb.l.8"], ["gb.r.8", "gen.l.8"]] },
      { id: "acv", kind: "ac", p: [["gen.r.3", "conv.l.3"]] },
      { id: "acg", kind: "ac", p: [["conv.r.3", "trafo.l.3"]] },
      { id: "e3", kind: "ac", p: [["trafo.r.3", "grid.l.3"]] },
    ],
    ext: [
      { x: 20, y: 70, a: "start", t: ["Szél", "Wind"] },
      { x: 196, y: 188, a: "middle", t: ["nem minden típusnál", "not in all designs"] },
      { x: 382, y: 70, a: "middle", t: ["változó|frekvencia", "variable|frequency"] },
      { x: 506, y: 70, a: "middle", t: ["hálózati|frekvencia", "grid|frequency"] },
    ],
    steps: [
      { n: ["rotor"], f: ["wind"], t: ["Rotor", "Rotor"],
        b: ["A szél a lapátokon felhajtóerőt hoz létre, és forgatja a rotort. A lapátszög állításával szabályozható, mennyi teljesítményt vesz fel a rotor.", "Wind creates lift on the blades and turns the rotor. Changing the blade angle controls how much power the rotor takes up."] },
      { n: ["gb"], f: ["shaft"], t: ["Tengely és hajtómű", "Shaft and gearbox"],
        b: ["A tengely a forgást a generátorhoz viszi. Ha van hajtómű, a rotor lassú forgását a generátornak megfelelő fordulatszámra gyorsítja. A közvetlen hajtású típusoknál nincs hajtómű.", "The shaft carries the rotation to the generator. If there is a gearbox, it speeds the slow rotor up to the generator speed. Direct-drive designs have no gearbox."] },
      { n: ["gen"], f: ["shaft", "acv"], t: ["Generátor", "Generator"],
        b: ["A generátor a mechanikai teljesítményt villamos teljesítménnyé alakítja. Változó fordulatszámnál a kimenet frekvenciája is változik.", "The generator turns mechanical power into electrical power. At variable speed the output frequency varies as well."] },
      { n: ["conv"], f: ["acv", "acg"], t: ["Átalakító", "Converter"],
        b: ["A teljes teljesítményű átalakító a változó frekvenciájú kimenetet a hálózat frekvenciájára és fázisára illeszti.", "The full-power converter matches the variable-frequency output to the frequency and phase of the grid."] },
      { n: ["trafo", "grid"], f: ["acg", "e3"], t: ["Hálózatra adás", "Delivery to the grid"],
        b: ["A transzformátor a hálózat feszültségére emeli a feszültséget.", "The transformer raises the voltage to the grid voltage."] },
    ],
  };

  S.solar = {
    title: ["Naperőmű", "Solar power plant"],
    vb: [640, 150, 0, 30],
    intro: [
      "A PV-modulok egyenáramú villamos energiát adnak, az inverter ebből hálózati váltakozó áramú energiát készít. Válassz egy lépést, vagy kattints egy elemre.",
      "PV modules deliver direct-current electrical energy; the inverter turns it into grid-compatible alternating-current energy. Pick a step, or click a part.",
    ],
    note: ["Elvi ábra · nem üzemi mérés", "Conceptual diagram · not operational measurements"],
    nodes: [
      { id: "pv", x: 20, y: 80, w: 104, icon: "pv", l: ["PV-modulok", "PV modules"] },
      { id: "dcc", x: 148, y: 80, icon: "dcc", l: ["DC gyűjtő|és védelem", "DC combiner|and protection"] },
      { id: "inv", x: 272, y: 80, icon: "inv", l: ["Inverter", "Inverter"] },
      { id: "trafo", x: 396, y: 80, icon: "trafo", l: ["Transzformátor", "Transformer"] },
      { id: "grid", x: 520, y: 80, w: 84, icon: "grid", l: ["Hálózat", "Grid"] },
    ],
    flows: [
      { id: "sun", kind: "sun", p: [[[72, 48], "pv.t.5"]] },
      { id: "dc1", kind: "dc", p: [["pv.r.3", "dcc.l.3"]] },
      { id: "dc2", kind: "dc", p: [["dcc.r.3", "inv.l.3"]] },
      { id: "ac1", kind: "ac", p: [["inv.r.3", "trafo.l.3"]] },
      { id: "ac2", kind: "ac", p: [["trafo.r.3", "grid.l.3"]] },
    ],
    ext: [{ x: 72, y: 40, a: "middle", t: ["Napsugárzás", "Sunlight"] }],
    steps: [
      { n: ["pv"], f: ["sun", "dc1"], t: ["Fény és modulok", "Sunlight and modules"],
        b: ["A modulok a napsugárzás energiájának egy részét egyenáramú villamos energiává alakítják. A teljesítmény a besugárzástól függ.", "The modules turn part of the energy of sunlight into direct-current electrical energy. The power depends on the irradiance."] },
      { n: ["dcc"], f: ["dc1", "dc2"], t: ["DC gyűjtés és védelem", "DC collection and protection"],
        b: ["A DC gyűjtő összevonja a modulsorok kimenetét, biztosítók és kapcsolók védik a vezetékeket.", "The DC combiner joins the outputs of the module strings; fuses and switches protect the cables."] },
      { n: ["inv"], f: ["dc2", "ac1"], t: ["Inverter", "Inverter"],
        b: ["Az inverter az egyenáramot a hálózattal szinkron váltakozó árammá alakítja, és a modulok munkapontját a legnagyobb teljesítményre állítja (MPPT).", "The inverter converts direct current into alternating current synchronised with the grid and keeps the modules at their maximum-power point (MPPT)."] },
      { n: ["trafo", "grid"], f: ["ac1", "ac2"], t: ["Hálózatra adás", "Delivery to the grid"],
        b: ["A transzformátor a hálózat feszültségére emeli a feszültséget.", "The transformer raises the voltage to the grid voltage."] },
    ],
  };

  S.battery = {
    title: ["Akkumulátoros tároló", "Battery storage"],
    vb: [640, 270, 0, 40],
    intro: [
      "A tároló két irányban működik: töltéskor a hálózatból vesz fel, kisütéskor a hálózatnak ad villamos energiát. Válts irányt, vagy válassz egy lépést.",
      "The storage works in two directions: it takes energy from the grid when charging and gives energy to the grid when discharging. Switch direction, or pick a step.",
    ],
    note: ["Elvi ábra · nem üzemi mérés · a töltöttségi szint nincs ábrázolva", "Conceptual diagram · not operational measurements · state of charge is not shown"],
    modes: [
      { id: "discharge", t: ["Kisütés", "Discharging"], d: ["Kisütés: az energia a tárolóból a hálózat felé áramlik.", "Discharging: energy flows from the storage towards the grid."] },
      { id: "charge", t: ["Töltés", "Charging"], d: ["Töltés: az energia a hálózatból a tároló felé áramlik.", "Charging: energy flows from the grid towards the storage."] },
    ],
    nodes: [
      { id: "bat", x: 20, y: 60, icon: "bat", l: ["Akkumulátor", "Battery"] },
      { id: "dcp", x: 144, y: 60, icon: "dcc", l: ["DC védelem", "DC protection"] },
      { id: "pcs", x: 268, y: 60, icon: "pcs", l: ["Kétirányú|PCS", "Bidirectional|PCS"] },
      { id: "trafo", x: 392, y: 60, icon: "trafo", l: ["Transzformátor", "Transformer"] },
      { id: "grid", x: 516, y: 60, w: 84, icon: "grid", l: ["Hálózat", "Grid"] },
      { id: "bms", x: 20, y: 214, h: 78, icon: "bms", l: ["BMS", "BMS"] },
    ],
    flows: [
      { id: "d1", kind: "dc", bi: true, p: [["bat.r.3", "dcp.l.3"]] },
      { id: "d2", kind: "dc", bi: true, p: [["dcp.r.3", "pcs.l.3"]] },
      { id: "a1", kind: "ac", bi: true, p: [["pcs.r.3", "trafo.l.3"]] },
      { id: "a2", kind: "ac", bi: true, p: [["trafo.r.3", "grid.l.3"]] },
      { id: "s1", kind: "signal", plain: true, p: [["bms.t.5", "bat.b.5"]] },
      { id: "s2", kind: "signal", plain: true, p: [["bms.r.5", [316, 253], "pcs.b.5"]] },
    ],
    ext: [{ x: 124, y: 247, a: "start", t: ["Mérés és korlátok", "Measurement and limits"] }],
    steps: [
      { n: ["bat"], f: ["d1"], t: ["Akkumulátor", "Battery"],
        b: ["A cellák az energiát kémiai formában tárolják. Az akkumulátor egyenáramú oldalon csatlakozik.", "The cells store the energy in chemical form. The battery connects on the direct-current side."] },
      { n: ["dcp"], f: ["d1", "d2"], t: ["DC védelem", "DC protection"],
        b: ["Biztosítók és kapcsolók védik az egyenáramú ágat a zárlat és a túláram ellen, és szükség esetén leválasztják a tárolót.", "Fuses and switches protect the direct-current side against short circuits and overcurrent and can disconnect the storage."] },
      { n: ["pcs"], f: ["d2", "a1"], t: ["Kétirányú PCS", "Bidirectional PCS"],
        b: ["A teljesítményátalakító (PCS) kisütéskor egyenáramból váltakozó áramot, töltéskor váltakozó áramból egyenáramot készít. Ugyanaz az eszköz mindkét irányt kezeli.", "The power conversion system (PCS) makes alternating current from direct current when discharging and the reverse when charging. The same device handles both directions."] },
      { n: ["bms", "pcs"], f: ["s1", "s2"], t: ["BMS", "BMS"],
        b: ["Az akkumulátor-felügyeleti rendszer (BMS) figyeli a cellák feszültségét és hőmérsékletét, és korlátokat ad a PCS-nek, hogy a cellák ne sérüljenek.", "The battery management system (BMS) monitors cell voltage and temperature and gives the PCS limits so that the cells are not damaged."] },
      { n: ["trafo", "grid"], f: ["a1", "a2"], t: ["Hálózati csatlakozás", "Grid connection"],
        b: ["A transzformátor a hálózat feszültségére illeszt. Az energia iránya a működési módtól függ: töltéskor befelé, kisütéskor kifelé.", "The transformer matches the grid voltage. The direction of the energy depends on the mode: inwards when charging, outwards when discharging."] },
    ],
  };

  S.hydro = {
    title: ["Vízerőmű", "Hydropower plant"],
    vb: [700, 285, 0, 28],
    intro: [
      "A felvíz és az alvíz szintkülönbsége forgatja a turbinát; a függőleges tengely a fölötte lévő generátort hajtja. Válassz egy lépést, vagy kattints egy elemre.",
      "The level difference between headwater and tailwater turns the turbine; the vertical shaft drives the generator above it. Pick a step, or click a part.",
    ],
    note: ["Folyóvízi, Kaplan-turbinás elrendezés · elvi ábra · nem üzemi mérés", "Run-of-river layout with a Kaplan turbine · conceptual diagram · not operational measurements"],
    nodes: [
      { id: "gen", x: 290, y: 40, icon: "gen", l: ["Generátor", "Generator"] },
      { id: "trafo", x: 414, y: 40, icon: "trafo", l: ["Transzformátor", "Transformer"] },
      { id: "grid", x: 538, y: 40, w: 84, icon: "grid", l: ["Hálózat", "Grid"] },
      { id: "head", x: 20, y: 204, w: 104, icon: "wave", l: ["Felvíz", "Headwater"] },
      { id: "rack", x: 148, y: 204, icon: "rack", l: ["Gereb és|zsilip", "Trash rack|and gate"] },
      { id: "turb", x: 290, y: 204, icon: "kaplan", l: ["Kaplan-|turbina", "Kaplan|turbine"] },
      { id: "dt", x: 414, y: 204, icon: "dtube", l: ["Szívócső", "Draft tube"] },
      { id: "tail", x: 538, y: 204, w: 84, icon: "wave", l: ["Alvíz", "Tailwater"] },
    ],
    flows: [
      { id: "w1", kind: "water", p: [["head.r.5", "rack.l.5"]] },
      { id: "w2", kind: "water", p: [["rack.r.5", "turb.l.5"]] },
      { id: "w3", kind: "water", p: [["turb.r.5", "dt.l.5"]] },
      { id: "w4", kind: "water", p: [["dt.r.5", "tail.l.5"]] },
      { id: "shaft", kind: "shaft", p: [["turb.t.5", "gen.b.5"]] },
      { id: "e1", kind: "ac", p: [["gen.r.5", "trafo.l.5"]] },
      { id: "e2", kind: "ac", p: [["trafo.r.5", "grid.l.5"]] },
    ],
    ext: [],
    steps: [
      { n: ["head", "rack"], f: ["w1", "w2"], t: ["Felvíz és gereb", "Headwater and trash rack"],
        b: ["A duzzasztott felvíz a gereben át jut a beömlőhöz. A gereb a lebegő szennyeződést tartja vissza, a zsilip a vízhozamot szabályozza.", "The impounded headwater reaches the intake through a trash rack. The rack holds back floating debris, the gate regulates the flow."] },
      { n: ["turb"], f: ["w2", "w3"], t: ["Kaplan-turbina", "Kaplan turbine"],
        b: ["A víz a turbina járókerekét forgatja. A Kaplan-turbina lapátjai állíthatók, így kis szintkülönbségnél és változó vízhozamnál is jó a hatásfoka.", "The water turns the turbine runner. The blades of a Kaplan turbine are adjustable, so efficiency stays good at low head and varying flow."] },
      { n: ["dt", "tail"], f: ["w3", "w4"], t: ["Szívócső és alvíz", "Draft tube and tailwater"],
        b: ["A szívócső lassítja a kilépő vizet, így több energiát nyer vissza, majd az alvízbe vezeti.", "The draft tube slows the outflowing water, recovering more energy, and leads it into the tailwater."] },
      { n: ["gen", "turb"], f: ["shaft"], t: ["Tengely és generátor", "Shaft and generator"],
        b: ["A turbina függőleges tengelye hajtja a generátort, amely villamos energiát termel.", "The vertical shaft of the turbine drives the generator, which produces electrical energy."] },
      { n: ["trafo", "grid"], f: ["e1", "e2"], t: ["Hálózatra adás", "Delivery to the grid"],
        b: ["A transzformátor a generátor feszültségét a hálózat feszültségére emeli.", "The transformer raises the generator voltage to the grid voltage."] },
    ],
  };

  S.sub = {
    title: ["Alállomás (egyvonalas séma)", "Substation (single-line diagram)"],
    vb: [760, 340, 0, 32],
    intro: [
      "Egyvonalas rajz: egy vonal jelöli a háromfázisú rendszert. Az energia a nagyfeszültségű gyűjtősínről a transzformátoron át a kisebb feszültségű sínre jut. Válassz egy lépést, vagy kattints egy elemre.",
      "A single-line diagram: one line stands for the three-phase system. Energy passes from the high-voltage busbar through the transformer to the lower-voltage busbar. Pick a step, or click a part.",
    ],
    note: ["Elvi egyvonalas rajz, nem kapcsolási utasítás", "Conceptual single-line diagram, not switching instructions"],
    nodes: [
      { id: "line", inline: true, x: 62, y: 70, icon: "pylon", side: "b", l: ["Bejövő|távvezeték", "Incoming|line"] },
      { id: "hv", bus: true, x: 130, y: 56, w: 520, h: 7, l: ["Nagyfeszültségű gyűjtősín", "High-voltage busbar"] },
      { id: "disc", inline: true, x: 390, y: 104, icon: "disc", side: "r", l: ["Szakaszoló", "Disconnector"] },
      { id: "brk", inline: true, x: 390, y: 160, icon: "brk", side: "r", l: ["Megszakító", "Circuit breaker"] },
      { id: "trafo", inline: true, x: 390, y: 228, icon: "trafo2", side: "r", l: ["Transzformátor", "Transformer"] },
      { id: "lv", bus: true, x: 130, y: 297, w: 520, h: 7, l: ["Kisebb feszültségű gyűjtősín", "Lower-voltage busbar"] },
    ],
    flows: [
      { id: "in", kind: "ac", p: [[[84, 59.5], "hv.l.5"]] },
      { id: "bay", kind: "ac", p: [[[390, 63], [390, 297]]] },
      { id: "out", kind: "ac", p: [[[520, 304], [520, 346]], [[610, 304], [610, 346]]] },
    ],
    ext: [
      { x: 390, y: 46, a: "middle", t: ["Nagyfeszültségű gyűjtősín", "High-voltage busbar"] },
      { x: 390, y: 326, a: "middle", t: ["Kisebb feszültségű gyűjtősín", "Lower-voltage busbar"] },
      { x: 565, y: 364, a: "middle", t: ["Leágazások", "Feeders"] },
    ],
    steps: [
      { n: ["line", "hv"], f: ["in"], t: ["Betáplálás és gyűjtősín", "Incoming line and busbar"],
        b: ["A távvezeték a nagyfeszültségű gyűjtősínre érkezik. A gyűjtősín közös csomópont, amelyről az állomás mezői ágaznak le.", "The line arrives at the high-voltage busbar. The busbar is a common node from which the bays of the substation branch off."] },
      { n: ["disc"], f: ["bay"], t: ["Szakaszoló", "Disconnector"],
        b: ["A szakaszoló látható szakadást hoz létre, így a berendezés biztonságosan leválasztható. Terhelés alatt nem kapcsolható, ezt a megszakító végzi.", "The disconnector creates a visible isolating gap so equipment can be isolated safely. It must not be operated under load; the circuit breaker does that."] },
      { n: ["brk"], f: ["bay"], t: ["Megszakító", "Circuit breaker"],
        b: ["A megszakító terhelő- és zárlati áramot is képes megszakítani. A védelmek jelére kapcsol ki.", "The circuit breaker can interrupt load current and fault current. It opens on the signal of the protection relays."] },
      { n: ["trafo"], f: ["bay"], t: ["Transzformátor", "Transformer"],
        b: ["A transzformátor a nagyfeszültségű oldalról a kisebb feszültségű oldalra viszi át a teljesítményt, a feszültség átalakításával.", "The transformer transfers power from the high-voltage side to the lower-voltage side while changing the voltage."] },
      { n: ["lv"], f: ["out"], t: ["Kisebb feszültségű sín és leágazások", "Lower-voltage busbar and feeders"],
        b: ["A kisebb feszültségű gyűjtősínről indulnak a leágazások, amelyek a fogyasztókat és a további hálózatot látják el.", "The feeders to consumers and the downstream network start from the lower-voltage busbar."] },
    ],
  };

  const ORDER = ["ccgt", "nuclear", "hydro", "wind", "solar", "sub", "battery"];

  // ——— Kirajzolás ———
  function prepNodes(sc) {
    const N = {};
    for (const n of sc.nodes) {
      const d = n.inline ? { w: 24, h: 24 } : n.bus ? { w: n.w, h: n.h } : { w: 96, h: 86 };
      N[n.id] = Object.assign({}, d, n);
      if (n.inline) { N[n.id].x = n.x - 12; N[n.id].y = n.y - 12; N[n.id].cx = n.x; N[n.id].cy = n.y; }
    }
    return N;
  }
  const lines = (pair) => pick(pair).split("|");
  let uid = 0;

  function nodeSvg(n) {
    const L = lines(n.l);
    const label = L.join(" ");
    if (n.bus) {
      return '<g class="gfb-node gfb-bus" data-n="' + n.id + '" role="button" tabindex="0" aria-label="' + esc(label) + '"><rect class="gfb-busbar" x="' + f1(n.x) + '" y="' + f1(n.y) + '" width="' + f1(n.w) + '" height="' + f1(n.h) + '" rx="3"/><rect class="gfb-hit" x="' + f1(n.x) + '" y="' + f1(n.y - 10) + '" width="' + f1(n.w) + '" height="' + f1(n.h + 20) + '" fill="transparent"/></g>';
    }
    if (n.inline) {
      const cx = n.cx, cy = n.cy, below = n.side !== "r";
      let t = "";
      if (n.side === "r") t = '<text class="gfb-l" x="' + f1(cx + 26) + '" y="' + f1(cy + 4) + '" text-anchor="start">' + L.map((s, i) => '<tspan x="' + f1(cx + 26) + '" dy="' + (i ? 14 : 0) + '">' + esc(s) + "</tspan>").join("") + "</text>";
      else t = '<text class="gfb-l gfb-ls" text-anchor="middle">' + L.map((s, i) => '<tspan x="' + f1(cx) + '" y="' + f1(cy + 30 + i * 13) + '">' + esc(s) + "</tspan>").join("") + "</text>";
      const sc = n.icon === "pylon" ? 0.8 : 1;
      return '<g class="gfb-node gfb-inline" data-n="' + n.id + '" role="button" tabindex="0" aria-label="' + esc(label) + '"><circle class="gfb-halo' + (n.icon === "pylon" ? " gfb-nohalo" : "") + '" cx="' + f1(cx) + '" cy="' + f1(cy) + '" r="' + (n.icon === "pylon" ? 28 : 21) + '"/><g class="gfb-ic" transform="translate(' + f1(cx) + " " + f1(cy) + ") scale(" + sc + ')">' + I[n.icon] + "</g>" + t + "</g>";
    }
    const cy = n.y + (n.h - 14 * L.length - 6) / 2 + 2, cx = n.x + n.w / 2;
    const sc = n.icon === "rotor" ? 1.15 : n.icon === "react" || n.icon === "sg" ? 1 : 1;
    const txt = L.map((s, i) => '<tspan x="' + f1(cx) + '" y="' + f1(n.y + n.h - 8 - (L.length - 1 - i) * 14) + '">' + esc(s) + "</tspan>").join("");
    return '<g class="gfb-node" data-n="' + n.id + '" role="button" tabindex="0" aria-label="' + esc(label) + '"><rect class="gfb-box' + (n.dashed ? " gfb-dashed" : "") + '" x="' + f1(n.x) + '" y="' + f1(n.y) + '" width="' + n.w + '" height="' + n.h + '" rx="9"/><g class="gfb-ic" transform="translate(' + f1(cx) + " " + f1(cy) + ") scale(" + sc + ')">' + I[n.icon] + '</g><text class="gfb-l" text-anchor="middle">' + txt + "</text></g>";
  }

  function flowSvg(f, N, ids, mode, biRev) {
    const k = KINDS[f.kind];
    const rev = f.bi && biRev;
    const paths = f.p.map((pts) => route(N, rev ? pts.slice().reverse() : pts));
    if (f.kind === "shaft") {
      return '<g class="gfb-f gfb-k-shaft" data-f="' + f.id + '">' + paths.map((d) => '<path class="gfb-shaft" d="' + d + '"/><path class="gfb-shaft-in" d="' + d + '"/>').join("") + "</g>";
    }
    if (f.plain) {
      return '<g class="gfb-f gfb-k-' + f.kind + '" data-f="' + f.id + '">' + paths.map((d) => '<path class="gfb-line' + (f.kind === "signal" ? " gfb-sig" : "") + '" d="' + d + '" stroke="' + k[0] + '"/>').join("") + "</g>";
    }
    return '<g class="gfb-f gfb-k-' + f.kind + '" data-f="' + f.id + '">' + paths.map((d) => '<path class="gfb-pipe" d="' + d + '" stroke="' + k[0] + '"/><path class="gfb-p" d="' + d + '" stroke="' + k[0] + '" marker-end="url(#' + ids + "-" + f.kind + ')"/>').join("") + "</g>";
  }

  // A teljes svg-jelölés (tesztelhető): mode csak az akkumulátornál számít ("charge" fordítja a kétirányú ágakat).
  function svg(id, o) {
    const sc = S[id];
    if (!sc) throw new Error("ismeretlen séma: " + id);
    o = o || {};
    const N = prepNodes(sc);
    const ids = o.uid || "gfbm" + id;
    const biRev = o.mode === "charge";
    const used = [];
    for (const f of sc.flows) if (f.kind !== "shaft" && !f.plain && !used.includes(f.kind)) used.push(f.kind);
    const defs = "<defs>" + used.map((kk) => '<marker id="' + ids + "-" + kk + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10Z" fill="' + KINDS[kk][0] + '"/></marker>').join("") + "</defs>";
    const flows = sc.flows.map((f) => flowSvg(f, N, ids, o.mode, biRev)).join("");
    const nodes = sc.nodes.map((n) => nodeSvg(N[n.id])).join("");
    const ext = (sc.ext || []).map((e) => { const L = lines(e.t); return '<text class="gfb-x" text-anchor="' + e.a + '">' + L.map((t, i) => '<tspan x="' + e.x + '" y="' + (e.y - (L.length - 1 - i) * 13) + '">' + esc(t) + "</tspan>").join("") + "</text>"; }).join("");
    const title = pick(sc.title);
    return '<svg class="gfb-svg" viewBox="' + (sc.vb[2] || 0) + " " + (sc.vb[3] || 0) + " " + sc.vb[0] + " " + sc.vb[1] + '" role="group" aria-label="' + esc(title) + '" data-gfb="' + id + '" xmlns="http://www.w3.org/2000/svg">' + defs + flows + nodes + ext + "</svg>";
  }

  function legendItems(id) {
    const sc = S[id], seen = [];
    for (const f of sc.flows) if (!seen.includes(f.kind)) seen.push(f.kind);
    return seen.map((k) => ({ kind: k, color: KINDS[k][0], text: pick([KINDS[k][1], KINDS[k][2]]) }));
  }

  // ——— Felület ———
  function reduced() {
    try { return !!root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }

  function mount(host, id) {
    if (!host || !S[id]) return null;
    const sc = S[id];
    const wrap = document.createElement("div");
    wrap.className = "gfb";
    wrap.dataset.scheme = id;
    const bar = document.createElement("div");
    bar.className = "gfb-bar";
    const stage = document.createElement("div");
    stage.className = "engineering-scroll gfb-stage";
    stage.tabIndex = 0;
    const text = document.createElement("p");
    text.className = "gfb-text";
    text.setAttribute("aria-live", "polite");
    const legend = document.createElement("ul");
    legend.className = "gfb-legend";
    const note = document.createElement("small");
    note.className = "gfb-note";
    wrap.append(bar, stage, text, legend, note);
    host.append(wrap);

    let step = -1, mode = sc.modes ? sc.modes[0].id : "", timer = 0;
    const uidv = "gfbm" + id + ++uid;
    const still = reduced();

    function stopPlay() { if (timer) { clearInterval(timer); timer = 0; } const pb = bar.querySelector(".gfb-play"); if (pb) { pb.setAttribute("aria-pressed", "false"); pb.textContent = tr("▶ Lejátszás", "▶ Play"); } }
    function startPlay() {
      stopPlay();
      const pb = bar.querySelector(".gfb-play");
      if (pb) { pb.setAttribute("aria-pressed", "true"); pb.textContent = tr("❚❚ Szünet", "❚❚ Pause"); }
      timer = setInterval(() => go(step + 1 >= sc.steps.length ? 0 : step + 1, true), 6500);
      if (step < 0) go(0, true);
    }
    function centerOn(el) {
      if (!el || stage.scrollWidth <= stage.clientWidth + 1) return;
      const a = el.getBoundingClientRect(), b = stage.getBoundingClientRect();
      const left = stage.scrollLeft + (a.left + a.width / 2) - (b.left + b.width / 2);
      try { stage.scrollTo({ left: Math.max(0, left), behavior: reduced() ? "auto" : "smooth" }); } catch (e) { stage.scrollLeft = Math.max(0, left); }
    }
    function apply() {
      const s = stage.querySelector("svg");
      if (!s) return;
      const cur = step >= 0 ? sc.steps[step] : null;
      s.classList.toggle("gfb-stepping", !!cur);
      s.querySelectorAll("[data-n]").forEach((e) => { const on = !!cur && cur.n.includes(e.dataset.n); e.classList.toggle("gfb-on", on); e.setAttribute("aria-pressed", String(on)); });
      s.querySelectorAll("[data-f]").forEach((e) => e.classList.toggle("gfb-on", !!cur && cur.f.includes(e.dataset.f)));
      const idx = bar.querySelector(".gfb-idx");
      if (idx) idx.textContent = cur ? (step + 1) + " / " + sc.steps.length : sc.steps.length + tr(" lépés", " steps");
      const md = sc.modes && sc.modes.find((m) => m.id === mode);
      text.replaceChildren();
      if (cur) {
        const b = document.createElement("strong");
        b.textContent = (step + 1) + ". " + pick(cur.t) + " – ";
        text.append(b, document.createTextNode(pick(cur.b)));
      } else {
        text.textContent = pick(sc.intro) + (md ? " " + pick(md.d) : "");
      }
      bar.querySelector(".gfb-prev").disabled = step < 0;
      bar.querySelector(".gfb-all").disabled = step < 0;
      if (cur) centerOn(s.querySelector("[data-n].gfb-on"));
    }
    function go(i, keepPlaying) {
      if (!keepPlaying) stopPlay();
      step = i < -1 ? -1 : i >= sc.steps.length ? -1 : i;
      apply();
    }
    function build() {
      const wasPlaying = !!timer;
      stage.innerHTML = svg(id, { mode, uid: uidv });
      const s = stage.querySelector("svg");
      const full = sc.vb[0];
      s.style.minWidth = Math.round(full * 0.86) + "px";
      s.querySelectorAll("[data-n]").forEach((e) => {
        const pick1 = () => { const i = sc.steps.findIndex((st) => st.n[0] === e.dataset.n); const j = i >= 0 ? i : sc.steps.findIndex((st) => st.n.includes(e.dataset.n)); if (j >= 0) go(j); };
        e.addEventListener("click", pick1);
        e.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick1(); } });
      });
      bar.replaceChildren();
      const mk = (cls, label, fn, extra) => { const b = document.createElement("button"); b.type = "button"; b.className = "ex-chip gfb-btn " + cls; b.textContent = label; b.addEventListener("click", fn); if (extra) extra(b); bar.append(b); return b; };
      mk("gfb-prev", tr("◀ Előző", "◀ Previous"), () => go(step <= 0 ? -1 : step - 1));
      const idx = document.createElement("span"); idx.className = "gfb-idx"; idx.setAttribute("aria-hidden", "true"); bar.append(idx);
      mk("gfb-next", tr("Következő ▶", "Next ▶"), () => go(step + 1));
      mk("gfb-play", tr("▶ Lejátszás", "▶ Play"), () => (timer ? stopPlay() : startPlay()), (b) => { b.setAttribute("aria-pressed", "false"); if (still) { b.disabled = true; b.title = tr("A csökkentett mozgás miatt nincs automatikus lejátszás.", "No automatic playback because reduced motion is on."); } });
      mk("gfb-all", tr("Teljes ábra", "Whole diagram"), () => go(-1));
      if (sc.modes) {
        const g = document.createElement("span"); g.className = "gfb-modes"; g.setAttribute("role", "group"); g.setAttribute("aria-label", tr("Működési mód", "Operating mode"));
        for (const m of sc.modes) {
          const b = document.createElement("button"); b.type = "button"; b.className = "ex-chip gfb-btn gfb-mode"; b.dataset.mode = m.id; b.textContent = pick(m.t); b.setAttribute("aria-pressed", String(m.id === mode));
          b.addEventListener("click", () => { mode = m.id; build(); });
          g.append(b);
        }
        bar.append(g);
      }
      legend.replaceChildren();
      for (const it of legendItems(id)) {
        const li = document.createElement("li");
        const sw = document.createElement("span"); sw.className = "gfb-sw gfb-sw-" + it.kind; sw.style.background = it.color; sw.setAttribute("aria-hidden", "true");
        li.append(sw, document.createTextNode(" " + it.text));
        legend.append(li);
      }
      note.textContent = pick(sc.note);
      apply();
      if (wasPlaying) startPlay();
    }
    function onLang() {
      if (!wrap.isConnected) { stopPlay(); document.removeEventListener("gf-language", onLang); return; }
      build();
    }
    document.addEventListener("gf-language", onLang);
    build();
    return { go, destroy() { stopPlay(); document.removeEventListener("gf-language", onLang); wrap.remove(); } };
  }

  const api = { ids: ORDER, schemes: S, kinds: KINDS, icons: I, svg, mount, legendItems, route, prepNodes };
  root.GFBlock = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
