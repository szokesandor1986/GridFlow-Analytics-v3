// Axonometric plant views (gfiso-core + scenes): structure, bilingual text, no fabricated numbers, valid geometry.
const assert = require("assert");
globalThis.GFI18n = { language: "hu" };
const K = require("../assets/gfiso-core.js");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log("  ok  ", m); };

const scenes = [
  ["CCGT", require("../assets/gfiso-ccgt.js"), 9, "Gázturbina", "Gas turbine"],
  ["PWR", require("../assets/gfiso-pwr.js"), 10, "Reaktor", "Reactor"],
  ["Reactors", require("../assets/gfiso-reactors.js"), 9, "Négy hurok: gőzfejlesztők és szivattyúk", "Four loops: steam generators and pumps"],
  ["Wind", require("../assets/gfiso-wind.js"), 6, "Rotor: lapátok és agy", "Rotor: blades and hub"],
  ["Solar", require("../assets/gfiso-solar.js"), 6, "PV-modulok", "PV modules"],
  ["BESS", require("../assets/gfiso-bess.js"), 6, "Akkumulátorkonténerek", "Battery containers"],
  ["Hydro", require("../assets/gfiso-hydro.js"), 8, "Duzzasztómű és felvíz", "Dam and headwater"],
  ["HydroRes", require("../assets/gfiso-hydrores.js"), 8, "Francis-turbina", "Francis turbine"],
  ["PHS", require("../assets/gfiso-phs.js"), 7, "Felső tározó", "Upper reservoir"],
  ["CAES", require("../assets/gfiso-caes.js"), 7, "Sókavernák", "Salt caverns"],
  ["Offshore", require("../assets/gfiso-offshore.js"), 7, "Rotor: lapátok és agy", "Rotor: blades and hub"],
  ["CSP", require("../assets/gfiso-csp.js"), 8, "Két sótartály", "Two salt tanks"],
  ["OCGT", require("../assets/gfiso-ocgt.js"), 7, "Gázturbina egy tengelyen", "Gas turbine on a single shaft"],
  ["Coal", require("../assets/gfiso-coal.js"), 8, "Gőzturbina három részben", "Steam turbine in three parts"],
  ["Geo", require("../assets/gfiso-geo.js"), 8, "Termelőkút", "Production well"],
  ["Bio", require("../assets/gfiso-bio.js"), 8, "Fatelep", "Wood yard"],
  ["H2", require("../assets/gfiso-h2.js"), 7, "Sókaverna", "Salt cavern"],
  ["Syn", require("../assets/gfiso-syn.js"), 6, "Lendkerék", "Flywheel"],
  ["Pst", require("../assets/gfiso-pst.js"), 6, "Fokozatkapcsoló", "Tap changer"],
  ["Agr", require("../assets/gfiso-agr.js"), 8, "Gázkeringtetők", "Gas circulators"],
  ["Laes", require("../assets/gfiso-laes.js"), 7, "Szigetelt tartályok", "Insulated tanks"],
  ["Fly", require("../assets/gfiso-fly.js"), 7, "Acélkorong", "Steel disc"],
  ["Heat", require("../assets/gfiso-heat.js"), 7, "Forró kőzúzalék", "Hot crushed rock"],
  ["Flow", require("../assets/gfiso-flow.js"), 7, "Cellakötegek", "Cell stacks"],
  ["Smr", require("../assets/gfiso-smr.js"), 7, "Reaktortartály", "Reactor vessel"],
  ["Ccs", require("../assets/gfiso-ccs.js"), 7, "Gázerőmű és kémény", "Gas plant and chimney"],
  ["Dual", require("../assets/gfiso-dual.js"), 7, "Úszó napelemek", "Floating panels"],
  ["Inv", require("../assets/gfiso-inv.js"), 7, "Követő inverter", "Following inverter"],
  ["Tidal", require("../assets/gfiso-tidal.js"), 8, "Tenger", "The sea"],
  ["Wte", require("../assets/gfiso-wte.js"), 8, "Garat és rostély", "Hopper and grate"],
  ["CHP", require("../assets/gfiso-chp.js"), 8, "Fűtési hőcserélő", "Heating condenser"],
  ["Hvdc", require("../assets/gfiso-hvdc.js"), 7, "Tenger alatti kábelpár", "Submarine cable pair"],
];
for (const [name, M, count, huName, enName] of scenes) {
  console.log(name);
  globalThis.GFI18n.language = "hu";
  const ids = M.parts.map(p => p[0]);
  ok(M.parts.length === count, name + ": " + count + " kattintható elem");
  ok(ids.every((id, i) => id === String(i + 1)), name + ": az azonosítók sorban 1–" + count);
  ok(M.parts.every(p => p.slice(1).every(t => typeof t === "string") && p[1].length >= 4 && p[2].length >= 4 && p[3].length > 40 && p[4].length > 40), name + ": minden elemnek magyar és angol neve és leírása van");
  ok(M.parts.every(p => p[1] !== p[2] && p[3] !== p[4]), name + ": a magyar és az angol szöveg különbözik");
  ok(M.parts.every(p => !/\d/.test((p[3] + p[4]).replace(/VVER-\d+/g, ""))), name + ": a leírásokban nincs kitalált számadat");
  ok(M.parts.every(p => !/\báram\b/i.test(p[3])), name + ": a magyar leírás nem használja az „áram” szót energiára");
  ok(new Set(ids).size === ids.length, name + ": nincs ismétlődő azonosító");

  const svg = M.scene();
  ok(!/NaN|undefined|Infinity/.test(svg), name + ": a rajzban nincs érvénytelen koordináta");
  ok(ids.every(id => svg.includes('data-iso-part="' + id + '"')), name + ": minden elemhez tartozik kattintható csoport");
  { const first = {}; for (const m of svg.matchAll(/<g data-iso-part="(\w+)"( role="button")?/g)) if (!(m[1] in first)) first[m[1]] = !!m[2]; ok(ids.every(id => first[id]), name + ": minden elem legelső darabja a billentyűzettel elérhető gomb"); }
  ok(ids.every(id => svg.includes(">" + id + "</text>")), name + ": minden elemnek van sorszámjelzője");
  ok((svg.match(/tabindex="0"/g) || []).length === count, name + ": elemenként pontosan egy billentyűzettel elérhető csoport");
  ok((svg.match(/role="button"/g) || []).length === count, name + ": elemenként egy gomb szerepű csoport");
  ok(svg.includes('aria-label="' + huName + '"'), name + ": magyar hozzáférhetőségi név");
  ok(/^-?\d+ -?\d+ \d+ \d+$/.test(M.viewBox()), name + ": a viewBox négy szám");
  ok(M.scene() === svg, name + ": ismételt kirajzolás ugyanazt adja (nincs maradék állapot)");

  globalThis.GFI18n.language = "en";
  const en = M.scene();
  ok(en.includes('aria-label="' + enName + '"') && !en.includes('aria-label="' + huName + '"'), name + ": angolul az angol hozzáférhetőségi név");
}
console.log("Core");
ok(K.P(0, 0, 0).every(Number.isFinite) && K.P(10, 0, 0)[0] > K.P(0, 0, 0)[0] && K.P(0, 0, 10)[1] < K.P(0, 0, 0)[1], "a vetítés: x jobbra, z felfelé");
const g = K.grouper([["1", "a", "A", "x", "X"]]);
ok(/tabindex="0"/.test(g.group("1", "")) && /aria-hidden="true"/.test(g.group("1", "")), "az ismételt darab nem külön billentyűzet-megálló");
assert.throws(() => g.group("9", "")); n++; console.log("  ok   ismeretlen azonosítóra hibát dob");
console.log("\n" + n + " ellenőrzés rendben.");
