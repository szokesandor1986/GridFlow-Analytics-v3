// Segéd: a tíz részletes jelenet minden szövegét (statikus és számított) összegyűjti a fordítási szótárhoz.
// Használat: node tests/gfplant_keys.js [--out fájl]   (a test_gfplant_en.js is ezt használja)
globalThis.window = globalThis;
globalThis.GFI18n = { language: "hu" };
require("../assets/gfplant-scenes.js"); require("../assets/gfplant-scenes2.js"); require("../assets/gfplant-scenes3.js");
const I = require("../assets/gfplant-i18n.js");
const IDS = ["ccgt", "nuclear", "hydro", "wind", "solar", "storage", "coal", "gt", "geo", "bio"];
function samples(c) { const a = [c.min, c.value, c.max, c.min + (c.max - c.min) * 0.25, c.min + (c.max - c.min) * 0.75]; return [...new Set(a.map((v) => Math.round(v / (c.step || 1)) * (c.step || 1)))]; }
function exercise(id) {
  const spec = globalThis.GFPlantScenes[id];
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
module.exports = { IDS, exercise, I };
if (require.main === module) {
  I.record = true;
  for (const id of IDS) exercise(id);
  const keys = [...I.seen].filter((k) => /[A-Za-záéíóöőúüűÁÉÍÓÖŐÚÜŰ]{2}/.test(k.replace(/\{n\}/g, " "))).sort();
  const out = process.argv.indexOf("--out");
  if (out > 0) require("fs").writeFileSync(process.argv[out + 1], JSON.stringify(keys, null, 0)); else console.log(keys.length);
}
