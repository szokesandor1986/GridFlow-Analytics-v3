// A részletes erőművi sémák angol fordítása: minden szöveg szerepel a szótárban, angolul nincs magyar ékezetes betű, a számok angol formátumúak.
const assert = require("assert");
globalThis.window = globalThis;
require("../assets/gfplant-en.js");
const { IDS, exercise, I } = require("./gfplant_keys.js");
globalThis.GFI18n.language = "en"; // a gfplant_keys.js magyarra állítja
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log("  ok  ", m); };
const NAMES = /Kelenföld\w*|Paks\w*|Magyarország\w*/g; // tulajdonnevek maradnak
const H = /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/;
const HUN = { test: (s) => H.test(String(s).replace(NAMES, "")) };

I.missing.clear();
for (const id of IDS) {
  exercise(id);
  ok(I.missing.size === 0, id + ": minden szöveg szerepel a szótárban" + (I.missing.size ? " – hiányzik: " + [...I.missing].slice(0, 5).join(" | ") : ""));
}

// A lokalizált spec minden szövege, a kirajzolt SVG és a számított kimenetek: nincs magyar ékezetes betű
function strings(o, acc, k) {
  if (typeof o === "string") { if (!["id", "color", "viewBox"].includes(k)) acc.push(o); }
  else if (Array.isArray(o)) o.forEach((x) => strings(x, acc, k));
  else if (o && typeof o === "object") for (const key in o) if (typeof o[key] !== "function") strings(o[key], acc, key);
  return acc;
}
for (const id of IDS) {
  const L = I.localize(globalThis.GFPlantScenes[id]);
  const st = strings(L, []);
  const bad = st.filter((s) => HUN.test(s));
  ok(bad.length === 0, id + ": a lokalizált spec " + st.length + " szövegében nincs magyar ékezetes betű" + (bad.length ? " – " + bad[0].slice(0, 60) : ""));
  const vars = (L.variants || [{ id: "" }]).map((v) => v.id);
  const vals = {}; (L.controls || []).forEach((c) => (vals[c.id] = c.value));
  for (const v of vars) {
    const svg = L.scene(vals, v);
    const segs = (svg.match(/>([^<>]+)</g) || []).concat(svg.match(/(?:aria-label|title|alt)="[^"]*"/g) || []);
    ok(!segs.some((s) => HUN.test(s)), id + "/" + (v || "-") + ": az SVG szövegei angolok");
  }
  if (L.calc) {
    const out = JSON.stringify(L.calc(vals));
    ok(!HUN.test(out) && !/\d,\d/.test(out.replace(/\d,\d{3}\b/g, "")), id + ": a számított kimenet angol, tizedespont");
  }
}

// A rajzok ékezet nélküli rövid magyar feliratai (turbinaházak, por) sem maradhatnak
for (const id of IDS) {
  const L = I.localize(globalThis.GFPlantScenes[id]), vals = {}; (L.controls || []).forEach((c) => (vals[c.id] = c.value));
  const left = (L.variants || [{ id: "" }]).flatMap((v) => (L.scene(vals, v.id).match(/>([^<>]+)</g) || []).filter((t) => /\b(NYH|KYH|AYH|por|gipsz|hideg|meleg)\b/.test(t)));
  ok(left.length === 0, id + ": nincs magyar rövidítés az angol rajzon " + left.slice(0, 3).join(" "));
}

// Számformátum és helyőrző
globalThis.GFI18n.language = "en";
ok(I.tr("2,84 MW") === "2.84 MW", "tizedesvessző → pont");
ok(I.tr("1 234,5 MW") === "1,234.5 MW", "ezres elválasztó → vessző");
ok(I.tr("kb. 80 és 100 m között") === "between about 80 and 100 m", "számos kifejezés fordítása");
globalThis.GFI18n.language = "hu";
ok(I.tr("kb. 80 és 100 m között") === "kb. 80 és 100 m között", "magyarul a szöveg változatlan");
const spec = globalThis.GFPlantScenes.wind;
ok(I.localize(spec) === spec, "magyarul a spec nem másolódik");
globalThis.GFI18n.language = "en";
ok(I.localize(spec) !== spec && spec.title.includes("Szélerőmű"), "angolul másolat készül, az eredeti spec érintetlen");
const live = () => "<span><b>Generating:</b> 1,952.2 MW</span>";
live.localized = true;
ok(I.localize({ live }).live() === "<span><b>Generating:</b> 1,952.2 MW</span>", "a már angol szöveg számai nem alakulnak át újra");

console.log("\n" + n + " ellenőrzés rendben");
