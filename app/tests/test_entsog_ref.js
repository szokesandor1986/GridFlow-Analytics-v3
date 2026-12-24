// GF.entsogRef: az ENTSOG TP által kért forrásjelölés (letöltés napja budapesti idő szerint).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const window = { matchMedia: null };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../assets/gf.js"), "utf8"), {
  window, console, Intl, Date,
  document: { readyState: "loading", documentElement: { getAttribute: () => "dark", setAttribute() {}, removeAttribute() {} }, addEventListener() {}, dispatchEvent() {} },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, setTimeout() {}, location: { search: "" }, URLSearchParams,
});
const ref = window.GF.entsogRef;
assert.equal(ref("2026-12-24T15:08:53Z"), "ENTSOG TP 24-12-2026 https://transparency.entsog.eu/");
assert.equal(ref("2026-12-31T23:30:00Z"), "ENTSOG TP 01-01-2027 https://transparency.entsog.eu/");   // budapesti nap
for (const bad of [undefined, null, "", "nem dátum", 0]) assert.equal(ref(bad), "", String(bad));
console.log("OK · ENTSOG-forrásjelölés");
