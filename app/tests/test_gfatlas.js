// A nagyítható adattérképek közös motorja (E72): színskála, beosztás, ütközés nélküli feliratok, két időpont közötti érték.  Futtatás: node tests/test_gfatlas.js
"use strict";
const A = require("../assets/gfatlas.js"), EU = require("../assets/gfeuropa.js"), M = require("../assets/gfeumap.js"), M10 = require("../assets/gfeumap10.js");
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } };
const light = (c) => { const [r, g, b] = c.match(/\d+/g).map(Number); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

console.log("[színskála]");
{
  const s = A.scale({ max: 50, pow: 0.5, colors: ["#e6f1f1", "#55aebb", "#062f40"] }); ok(s.color(null) === null && s.color(undefined) === null && s.color(NaN) === null, "a hiányzó értéknek nincs színe"); ok(s.color(0) === "rgb(230,241,241)" && s.color(50) === "rgb(6,47,64)", "a két vég a megadott szín");
  let last = 999, fall = true; for (let v = 0; v <= 50; v += 0.5) { const l = light(s.color(v)); if (l > last + 0.6) fall = false; last = l; } ok(fall, "a nagyobb érték sosem világosabb (egyirányú skála)"); ok(s.color(80) === s.color(50) && s.color(-3) === s.color(0), "a skálán kívüli érték a végszínt kapja");
  const t = s.ticks(); ok(t[0] === 0 && t[t.length - 1] === 50 && t.every((v, i) => !i || s.pos(v) - s.pos(t[i - 1]) >= 0.129), "a beosztás a két végtől indul, és nem ér össze: " + t);
  const d = A.scale({ div: true, max: 10, pow: 0.5, colors: ["#b4541a", "#ecebe6", "#0f6f8c"] }); ok(d.pos(0) === 0.5 && Math.abs(d.pos(4) + d.pos(-4) - 1) < 1e-9, "az eltérésskála közepe a nulla, a két oldal tükrös"); ok(d.color(0) !== d.color(1) && d.color(1) !== d.color(-1), "a csökkenés és a növekedés más szín"); const q = d.ticks(); ok(q.includes(0) && q.every((v) => q.includes(-v) || v === 0), "a beosztás is tükrös: " + q);
  ok([0.3, 7, 11, 26, 47, 930, 0].map(A.nice).join() === "0.3,8,12,30,50,1000,1", "kerek felső határ: " + [0.3, 7, 11, 26, 47, 930, 0].map(A.nice));
}
console.log("[két időpont között]");
ok(A.between([10, 20, null, 40], 0.5) === 15 && A.between([10, 20, null, 40], 1.4) === 20 && A.between([10, 20, null, 40], 1.6) === null && A.between([10, 20, null, 40], 2) === null && A.between([0, 0], 0.5) === 0, "a hiányzó óra hiány marad, a valódi nulla nulla");
console.log("[feliratok]");
{
  const list = [{ x: 50, y: 50, w: 40, h: 20, rank: 1, id: "a" }, { x: 60, y: 55, w: 40, h: 20, rank: 5, id: "b" }, { x: 150, y: 50, w: 40, h: 20, rank: 2, id: "c" }, { x: 5, y: 50, w: 40, h: 20, rank: 9, id: "d" }, { x: 250, y: 50, w: 40, h: 20, rank: 9, id: "e" }], got = A.place(list, 400, 200, [[230, 30, 270, 70]]).map((q) => q.id);
  ok(got.join() === "b,c", "az ütköző kisebb, a kilógó és a doboz alatti felirat kimarad: " + got);
}
console.log("[részletes alaptérkép]");
{
  ok(Object.keys(M.shapes).every((z) => M10.shapes[z] || z === "DE_LU"), "minden alak megvan a részletes készletben is"); ok(["NO", "SE", "DK", "IT"].every((c) => M.outline[c] && M10.shapes[c]), "a zónákra bontott országok egyben is megvannak"); ok(M10.scale > 0 && M10.lakes.length > 1000, "van léptéke és tavai");
  const box = (d, f) => { const p = d.match(/-?\d+(\.\d+)?/g); return p && f; }; ok(box(M10.shapes.HU, 1), "Magyarország alakja nem üres"); ok(M10.labels.HU && Math.hypot(M10.labels.HU[0] - M.labels.HU[0], M10.labels.HU[1] - M.labels.HU[1]) < 12, "a két térkép egy vetületben van: " + M10.labels.HU); ok(EU.EU27.length === 25 && !EU.EU27.includes("NO") && !EU.EU27.includes("CH") && EU.EU27.every((z) => EU.COUNTRIES.includes(z)), "az EU-27 sorai: Németország és Luxemburg együtt, Málta nélkül 25");
}
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
