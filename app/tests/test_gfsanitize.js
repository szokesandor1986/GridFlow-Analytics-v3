// A nem eurós (ukrán, hrivnyás) ár kizárása: akkor is működnie kell, ha az europe.json hiányos (nincs benne HU-sor).
// 2026-12-20: a hiányos gyűjtés után az UA 6259 „€/MWh” ára elnyomta az európai ártérkép színskáláját.
// Futtatás: node tests/test_gfsanitize.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const elStub = () => ({ setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, addEventListener() {}, appendChild() {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, style: {}, querySelector() { return null; }, querySelectorAll() { return []; } });
const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Error, Intl, setTimeout, clearTimeout, URLSearchParams, location: { search: "", hash: "" }, localStorage: { getItem() { return null; }, setItem() {} }, matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; }, addEventListener() {}, navigator: { userAgent: "node" } };
ctx.document = Object.assign(elStub(), { readyState: "complete", documentElement: elStub(), body: elStub(), head: elStub(), getElementById() { return null; }, createElement: elStub, addEventListener() {} });
ctx.document = Object.assign(elStub(), { readyState: "complete", documentElement: elStub(), body: elStub(), head: elStub(), getElementById() { return null; }, createElement: elStub, addEventListener() {} });
ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.resolve(__dirname, "../assets/gf.js"), "utf8"), ctx);
const GF = ctx.GF;
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log("  ok   " + m); };
ok(GF && typeof GF.sanitizePrices === "function", "a GF.sanitizePrices elérhető");
const ts = ["2026-12-20T20:00:00Z", "2026-12-20T21:00:00Z"];
const broken = { ts, names: { HU: "Magyarország", UA: "Ukrajna", FR: "Franciaország" }, zones: { FR: [80, 82], UA: [6259, 6300] }, flows: [] };
const out = GF.sanitizePrices(broken);
ok(!("UA" in out.zones) && out.zones.FR.length === 2, "hiányos europe.json (nincs HU-sor): az UA ár kikerül, a többi marad");
ok(out.price_excluded && out.price_excluded.UA === "UAH", "a kizárás jelölve van (price_excluded.UA = UAH)");
const full = { ts, names: { HU: "x" }, zones: { HU: [150, 151], UA: [5900, 5950] } };
ok(!("UA" in GF.sanitizePrices(full).zones), "teljes europe.json: az UA kikerül");
const data = { prices: { ts, zones: { HU: [150, 151], UA: [5900, 5950] } } };
ok(!("UA" in GF.sanitizePrices(data).prices.zones), "data.json: az UA kikerül");
const hist = { zones: ["HU", "UA"], names: { HU: "x" }, ts };
ok(Array.isArray(GF.sanitizePrices(hist).zones), "a history.json zónalistája (tömb) érintetlen");
const clean = { ts, names: { HU: "x" }, zones: { HU: [1, 2] } };
ok(!GF.sanitizePrices(clean).price_excluded, "UA nélkül nincs kizárás-jelölés");
console.log(n + " ellenőrzés rendben.");
