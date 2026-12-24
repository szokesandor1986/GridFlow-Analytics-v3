// GF.getJson: az egyszerre kért adatfájl egyszer töltődik le, minden kérő saját példányt kap. Futtatás: node tests/test_gfjson.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const stub = () => ({ setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, addEventListener() {}, appendChild() {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, style: {}, querySelector() { return null; }, querySelectorAll() { return []; } });
let now = 1_000_000, calls = 0, fail = false;
class Clock extends Date { static now() { return now; } }
const ctx = { console, Math, Date: Clock, JSON, Object, Array, Number, String, Error, Intl, Promise, setTimeout, clearTimeout, URLSearchParams, location: { search: "", hash: "" }, localStorage: { getItem() { return null; }, setItem() {} }, matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; }, addEventListener() {}, navigator: { userAgent: "node" },
  fetch: async (url) => { calls++; return fail ? { ok: false, status: 503 } : { ok: true, text: async () => JSON.stringify({ url, generation: { solar: [-1, 2] } }) }; } };
ctx.document = Object.assign(stub(), { readyState: "complete", documentElement: stub(), body: stub(), head: stub(), getElementById() { return null; }, createElement: stub, addEventListener() {} });
ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.resolve(__dirname, "../assets/gf.js"), "utf8"), ctx);
const GF = ctx.GF;
(async () => {
  const [a, b] = await Promise.all([GF.getJson("data.json"), GF.getJson("data.json")]);
  assert.strictEqual(calls, 1, "egyszerre kért fájl: egy letöltés");
  a.generation.solar[1] = 99;
  assert.deepStrictEqual(Array.from(b.generation.solar), [0, 2], "saját példány, a szűrés mindkettőn lefut");
  now += 61000; await GF.getJson("data.json");
  assert.strictEqual(calls, 2, "egy perc után újra lekéri");
  await GF.getJson("data.json", { signal: {} });
  assert.strictEqual(calls, 3, "megszakítható kérés nem osztozik");
  fail = true;
  await assert.rejects(GF.getJson("engineer.json"));
  fail = false;
  await GF.getJson("engineer.json");
  assert.strictEqual(calls, 5, "a hiba nem marad a gyorsítótárban");
  console.log("test_gfjson: 5 ellenőrzés OK");
})().catch((e) => { console.error(e); process.exit(1); });
