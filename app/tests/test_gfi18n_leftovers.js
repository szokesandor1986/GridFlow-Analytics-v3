// A 2026-12-25-i teljes átvizsgálás angol fordítási maradékai, és a nyelv megtartása a megosztható címben.
// Futtatás: node tests/test_gfi18n_leftovers.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const window = {}, document = { readyState: "loading", addEventListener() {}, documentElement: { getAttribute: () => null, setAttribute() {}, removeAttribute() {} } };
const ctx = vm.createContext({ window, document, URL, location: { href: "https://example.test/?lang=en" }, localStorage: { getItem: () => null } });
for (const f of ["assets/gf.js", "assets/gfi18n.js"]) vm.runInContext(read(f), ctx);
const t = window.GFI18n.t;
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log("  ok   " + m); };
const HU = /[őűáéíóúöü]/i;
for (const s of [
  "Adatminőség: 3 lekérdezés nem adott adatot, 1 hiba",
  "24 órás átlag: 22 % (669 MW) · rendelkezésre álló: 3,063 MW (bejelentett kiesés: 2 MW)",
  "nem elérhető · 24 Dec – 25 Dec, 1 órán belül véget ér ·",
  "❚❚ Szünet",
  "Adatforrás: ENTSO-E Transparency Platform. Frissítés: az adatgyűjtő futtatásakor.",
  "Forrás: Országos Vízügyi Főigazgatóság (OVF) – Operatív Vízhiány Értékelő és Előrejelző Rendszer, Aszálymonitoring API",
]) ok(t(s) !== s && !HU.test(t(s)), "angol: " + s.slice(0, 40));
ok(t("Franciaország, Németország–Luxemburg, Belgium") === "France, Germany–Luxembourg, Belgium", "országlista");
const w = read("nemzetkozi.html").match(/function writeUrl\(\) \{[\s\S]*?\n  \}/)[0];
ok(/new URL\(location\.href\)/.test(w) && !/new URLSearchParams\(\)/.test(w), "a nemzetközi modul a meglévő címet egészíti ki: a lang és az orszag paraméter megmarad (böngészőben: test_orszag_browser.py)");
console.log("\n" + n + " ellenőrzés rendben");
