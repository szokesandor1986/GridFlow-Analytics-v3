// A v3 oldal kizárólag a saját közzétett adatfájljait kéri: nincs kérés a v2 (GridFlow-Analytics-v2) címre.
// (A korábbi test_gffresh.js a kivezetett előnézeti v2-adatátvételt tesztelte, 10/R.3.)
"use strict";
const fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const assert = require("node:assert/strict");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const now = Date.parse("2026-12-16T08:13:00Z");
const iso = minutes => new Date(now + minutes * 60000).toISOString();
function pack(time, hour) {
  const base = {generated_utc: iso(time), hourly_ts: [iso(hour)]};
  const generation = Object.fromEntries("nuclear gas coal solar wind bio hydro other".split(" ").map(k => [k, [100]]));
  return {
    data: {...base, borders: [], prices: {ts: [iso(-13)], zones: {HU: [0]}}},
    engineer: {...base, load: {actual: [900]}, generation, flows: {SK: {phys_net: [100]}}},
    frequency: {generated_utc: iso(time), minute: {mean: [49.99, null], step: 60, t0: iso(time - 1)}}
  };
}
async function run(location) {
  const own = pack(-130, -193), urls = [];
  const ctx = {
    Date: class extends Date {static now() {return now;}}, AbortController,
    location: {origin: "https://szokesandor1986.github.io", pathname: "/GridFlow-Analytics-v3/", search: "", ...location},
    setTimeout, clearTimeout,
    GF: {getJson: async url => {
      urls.push(url);
      const key = path.basename(url, ".json").replace(/^demo-/, "");
      return own[key] || null;
    }}
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const name of ["gfsystem", "gfnow", "gfplants3"]) vm.runInContext(read("assets/" + name + ".js"), ctx);
  const first = ctx.GFPlants3.shared();
  assert.equal(first, ctx.GFPlants3.shared(), "a közös ígéret egyszer jön létre");
  const s = await first;
  return {s, own, urls};
}
(async () => {
  let n = 0;
  for (const location of [{}, {pathname: "/"}, {origin: "http://localhost", pathname: "/"}, {search: "?demo"}]) {
    const {s, own, urls} = await run(location);
    assert.ok(urls.length > 0, "betöltött adatfájlokat");
    for (const u of urls) {
      assert.ok(!/GridFlow-Analytics-v2/i.test(u), "v2 címre kért: " + u);
      assert.ok(!u.startsWith("/") && !/^https?:/.test(u), "nem saját, relatív fájl: " + u);
    }
    if (!location.search) {
      assert.equal(s.D, own.data, "a saját data.json marad");
      assert.equal(s.E, own.engineer, "a saját engineer.json marad");
      assert.equal(s.F, own.frequency, "a saját frequency.json marad");
    }
    assert.equal(s.origin, undefined);
    assert.equal(s.frequencyOrigin, undefined);
    n++;
  }
  assert.ok(!/GridFlow-Analytics-v2/.test(read("assets/gfplants3.js")), "a gfplants3.js nem hivatkozik a v2 címre");
  console.log("OK  " + n + " eset · a v3 csak a saját adatait kéri, nincs kérés a v2 címre");
})().catch(e => { console.error(e); process.exit(1); });
