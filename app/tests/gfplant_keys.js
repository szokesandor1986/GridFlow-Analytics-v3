// Segéd: a tíz részletes jelenet és a tizenkét villamos egyvonalas rajz minden szövegét (statikus és számított) összegyűjti a fordítási szótárhoz.
// Használat: node tests/gfplant_keys.js [--out fájl]   (a test_gfplant_en.js is ezt használja)
globalThis.window = globalThis;
globalThis.GFI18n = { language: "hu" };
require("../assets/gfplant-scenes.js"); require("../assets/gfplant-scenes2.js"); require("../assets/gfplant-scenes3.js"); require("../assets/gfplant-ke.js"); require("../assets/gfplant-el.js");
const I = require("../assets/gfplant-i18n.js");
const IDS = ["ccgt", "nuclear", "hydro", "wind", "solar", "storage", "coal", "gt", "geo", "bio"];
const SCN = globalThis.GFPlantScenes, EL = {};   // coal-el, gt-el…: villamos rajzok; ccgt-m, nuclear-m, kelenfold-m: a működési rajz, ha a villamos külön látszik
for (const [id, v] of [["ccgt"], ["nuclear"], ["kelenfold"], ["coal"], ["gt"], ["geo"], ["solar"], ["wind"], ["storage"], ["hydro"], ["bio", "steam"], ["bio", "gas"]]) { const e = SCN.electric(id, v); EL[e.id] = e; }
for (const t of Object.keys(SCN.EL_TYPES)) { const e = SCN.electricFor(t); EL[e.id] = e; }   // az európai erőműlista minden típusa
for (const id of ["ccgt", "nuclear", "kelenfold"]) EL[id + "-m"] = SCN.technical(SCN[id]);
IDS.push(...Object.keys(EL));
const specOf = (id) => EL[id] || SCN[id];
function samples(c) { const a = [c.min, c.value, c.max, c.min + (c.max - c.min) * 0.25, c.min + (c.max - c.min) * 0.75]; return [...new Set(a.map((v) => Math.round(v / (c.step || 1)) * (c.step || 1)))]; }
function exercise(id) {
  const spec = specOf(id);
  const L = I.localize(spec);               // rögzítő módban minden szöveg áthalad a tr()-en
  const variants = (spec.variants || [{ id: "" }]).map((v) => v.id);
  const ctl = spec.controls || [];
  const grids = ctl.length ? ctl.reduce((acc, c) => acc.flatMap((o) => samples(c).map((v) => ({ ...o, [c.id]: v }))), [{}]) : [{}];
  const take = grids.filter((_, i) => i % Math.max(1, Math.floor(grids.length / 40)) === 0);
  for (const v of variants) {
    if (typeof L.layers === "function") L.layers(v);
    for (const vals of take) { L.scene(vals, v); if (L.calc) { try { L.calc(vals, v); } catch (e) { } } }
  }
  for (const k in L.parts || {}) { const p = L.parts[k]; if (typeof p.live === "function") try { p.live(); } catch (e) { } }
}
module.exports = { IDS, EL, specOf, exercise, I };
if (require.main === module) {
  I.record = true;
  for (const id of IDS) exercise(id);
  const keys = [...I.seen].filter((k) => /[A-Za-záéíóöőúüűÁÉÍÓÖŐÚÜŰ]{2}/.test(k.replace(/\{n\}/g, " "))).sort();
  const out = process.argv.indexOf("--out");
  if (out > 0) require("fs").writeFileSync(process.argv[out + 1], JSON.stringify(keys, null, 0)); else console.log(keys.length);
}
