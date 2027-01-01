"use strict";
// A rajzok videója (E70): idővonal, kameramozgás, az SVG-alakzatok útvonala, árnyékok, és hogy melyik felirat fér ki. Böngésző nélkül.
const F = require("../assets/gfdrawfilm.js");
let fail = 0; const check = (ok, name) => { console.log((ok ? "  OK   " : "  HIBA ") + name); if (!ok) fail++; }, near = (a, b) => Math.abs(a - b) < 1e-6;

// ---- idővonal: minden lépés sorra kerül, a videó hossza a lépések számától alig függ
for (const n of [4, 6, 8, 10]) {
  const P = F.plan(n, 30), at = Array.from({ length: P.frames }, (_, i) => P.at(i));
  check(P.seconds >= 18 && P.seconds <= 33 && [...new Set(at.map((p) => p.k))].join() === Array.from({ length: n + 2 }, (_, k) => k).join(), n + " lépés: nyitókép, minden lépés sorban, záró kép; " + P.seconds.toFixed(1) + " mp");
  check(at.every((p, i) => p.s >= 0 && p.left > 0 && (i === 0 || p.k !== at[i - 1].k || p.s > at[i - 1].s)), n + " lépés: az idő csak előre halad");
}
check(Math.abs(F.plan(7, 10).seconds - F.plan(7, 30).seconds) < 0.5, "más képsebességgel ugyanannyi ideig tart");

// ---- kamera
const a = F.view([0, 0, 1000, 500], 500, 500), b = F.view([400, 100, 100, 100], 500, 500);
check(a.s === 0.5 && a.x === 500 && a.y === 250 && b.s === 5 && b.x === 450, "a kért részlet teljesen kifér, középen");
const p0 = F.between(a, b, 0), p1 = F.between(a, b, 1), mid = F.between(a, b, 0.5);
check(near(p0.s, a.s) && near(p0.x, a.x) && near(p1.s, b.s) && near(p1.x, b.x) && near(p1.y, b.y) && near(mid.s, Math.sqrt(a.s * b.s)), "a közelítés a két végén pontos, közben arányos");
const same = F.between(a, { s: a.s, x: 600, y: 250 }, 0.25); check(near(same.x, 525) && near(same.s, a.s), "azonos nagyításnál egyenletes oldalmozgás");

// ---- alakzatok
const get = (o) => (k) => (k in o ? String(o[k]) : null);
check(F.outline("line", get({ x1: 1, y1: 2, x2: 3, y2: 4 })) === "M1 2L3 4" && F.outline("polygon", get({ points: "0,0 10,0 10,5" })) === "M0 0L10 0 10 5Z" && F.outline("polyline", get({ points: "0 0 10 0" })) === "M0 0L10 0", "vonal, törtvonal, sokszög");
check(F.outline("rect", get({ x: 1, y: 2, width: 10, height: 4 })) === "M1 2h10v4h-10Z" && F.outline("rect", get({ width: 0, height: 4 })) === "" && /a3 3 /.test(F.outline("rect", get({ width: 20, height: 6, rx: 9 }))) === false, "téglalap; nulla méretből nincs rajz");
check(/a10 3 /.test(F.outline("rect", get({ width: 20, height: 6, rx: 99 }))) && /a2 2 /.test(F.outline("rect", get({ width: 20, height: 6, ry: 2 }))), "lekerekítés: legfeljebb a fél oldal, egyik sugárból a másik is");
check(F.outline("circle", get({ cx: 5, cy: 5, r: 2 })) === "M3 5a2 2 0 1 1 4 0a2 2 0 1 1 -4 0Z" && F.outline("circle", get({ r: 0 })) === "" && F.outline("path", get({ d: "M0 0" })) === "M0 0" && F.outline("text", get({})) === "", "kör, útvonal; ismeretlen elem üres");
const s = F.shadows("drop-shadow(rgba(0, 0, 0, 0.5) 0px 5px 6px) drop-shadow(rgb(1, 2, 3) -1px 0px 2.5px)");
check(s.length === 2 && s[0].color === "rgba(0, 0, 0, 0.5)" && s[0].y === 5 && s[1].x === -1 && s[1].blur === 2.5 && F.shadows("none").length === 0 && F.shadows(null).length === 0, "árnyékok a CSS-ből");

// ---- feliratok: ami egymásra csúszna vagy félbe lenne vágva, abból a fontosabb marad
const area = [0, 0, 100, 100], L = (b, rank) => ({ b, rank });
check(F.fits([L([0, 0, 50, 10], 1), L([30, 2, 80, 12], 2), L([0, 50, 50, 60], 1)], area).join() === "false,true,true", "két egymásra csúszó feliratból a fontosabb marad");
check(F.fits([L([80, 0, 130, 10], 5), L([10, 95, 60, 105], 5), L([-2, 0, 40, 10], 1)], area).join() === "false,false,true", "a kép szélén félbevágott felirat kimarad, a hajszálnyi kilógás nem számít");
check(F.fits([L([0, 0, 50, 10], 1), L([0, 9, 50, 19], 1)], area).join() === "true,true" && F.fits([], area).length === 0, "az egymáshoz épp hozzáérő sorok maradnak");
process.exit(fail ? 1 : 0);
