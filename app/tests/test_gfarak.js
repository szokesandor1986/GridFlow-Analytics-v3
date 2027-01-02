// Villamosenergia-árak Európában (E48): havi film, megállapítások, sorrend, az akkumulátor legjobb menetrendje.  Futtatás: node tests/test_gfarak.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), A = require("../assets/gfarak.js"), EU = require("../assets/gfeuropa.js"), read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(typeof a === "number" && Math.abs(a - b) <= e, m + " (" + a + " ~ " + b + ")"), num = (v) => typeof v === "number" && isFinite(v);
const H = read("demo-history.json"), m = A.film(H), keys = Object.keys(H.months).sort();

console.log("[havi film]");
{
  ok(m.keys.join() === keys.join() && m.last === keys.length - 1, "minden hónap egyszer, sorrendben (" + keys.length + ")"); ok(!m.partial[m.full] && m.partial.slice(m.full + 1).every(Boolean), "az utolsó teljes hónap: " + m.keys[m.full]);
  ok(m.zones.length >= 20 && m.zones.every((z) => A.shapesOf(z).length && A.spot(z)), "minden zónának van alakja és helye (" + m.zones.length + ")"); ok(m.zones.every((z) => keys.every((k, i) => { const v = (H.months[k].z[z] || {}).avg; return m.avg[z][i] === (num(v) ? v : null); })), "az átlagár a nyers érték");
  const i = keys.length - 5, v = m.core.map((z) => H.months[keys[i]].z[z].avg).sort((a, b) => a - b), h = v.length >> 1; near(m.price.mid[i], v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2, 1e-9, "a középső ár a medián"); near(m.price.hi[i], v[v.length - 1], 0, "a legdrágább zóna"); near(m.price.lo[i], v[0], 0, "a legolcsóbb zóna");
  near(m.hours.mid[i], m.core.reduce((s, z) => s + H.months[keys[i]].z[z].neg, 0) / m.core.length, 1e-9, "negatív órák zónánként átlagosan");
  const cut = JSON.parse(JSON.stringify(H)); keys.slice(0, 30).forEach((k) => { cut.months[k].z.RO = { neg: 0 }; }); delete cut.months[keys[40]].z.FR; const q = A.film(cut);
  ok(q.avg.RO[3] === null && q.neg.RO[3] === null, "ahol nincs átlagár, ott a nulla negatív óra sem adat"); ok(!q.core.includes("RO") && m.core.includes("RO"), "a később belépő zóna nincs az összehasonlításban"); ok(q.avg.FR[40] === null && q.avg.FR[41] !== null, "a kimaradó hónap null"); ok(A.year(q, "RO", 0, 11) === null && num(A.year(m, "RO", 0, 11)), "kilenc hónap alatt nincs éves összeg");
  ok(A.film({ months: {} }) === null && A.film(null) === null, "üres adat: null");
  ok(A.blend([10, 20, null, 40], 0.5) === 15 && A.blend([10, 20, null, 40], 1.6) === null && A.blend([10, 20, null, 40], 2.6) === 40, "két hónap között egyenletes, a hiányzó körül nincs kitalált érték");
}
console.log("[megállapítások]");
{
  const mk = (f) => { const M = {}; for (let y = 2019; y <= 2021; y++) for (let k = 1; k <= 12; k++) { const i = (y - 2019) * 12 + k - 1, z = {}; ["HU", "AT", "SK", "FR"].forEach((c, j) => { z[c] = { avg: f(i) + j, neg: y === 2021 ? 10 + j : 1 }; }); M[y + "-" + String(k).padStart(2, "0")] = { z }; } return A.film({ months: M }); };
  const f = A.facts(mk((i) => (i === 7 ? 400 : i === 35 ? 200 : 100 - i)), false), by = (id) => f.find((x) => x.id === id); ok(by("top").title === "A legdrágább hónap: 2019. augusztus" && /402\u00a0€\/MWh/.test(by("top").text) && /400, a legdrágábban 403/.test(by("top").text), "csúcs: " + by("top").text);
  ok(by("now").title.startsWith("2021. december: 202") && /157\u00a0%-kal drágább/.test(by("now").text) && /2019\. augusztusban volt/.test(by("now").text), "legutóbbi: " + by("now").text); ok(/Franciaország/.test(by("neg").title) && /156 óra/.test(by("neg").text) && /2019-ben még csak 12/.test(by("neg").text), "negatív árak: " + by("neg").text);
  const e = A.facts(mk((i) => 100 - i), true); ok(/January 2019/.test(e[0].title) && /less than a year earlier/.test(e[1].text) && !/last more expensive/.test(e[1].text) && !e.some((x) => /[őűáéíóú]/.test(x.text)), "angolul: " + e[1].text);
  const inn = ["2022-01", "2022-04", "2022-05", "2022-06", "2022-07", "2022-08", "2022-09", "2022-12"].map(A.inside).join(); ok(inn === "2022. januárban,2022. áprilisban,2022. májusban,2022. júniusban,2022. júliusban,2022. augusztusban,2022. szeptemberben,2022. decemberben", inn);
}
console.log("[sorrend]");
{
  const v = { A: 100, B: 102, C: 110, D: null }, g = (z) => v[z]; ok(A.order(["A", "B", "C", "D"], g, false).join("") === "CBAD", "állva pontos"); ok(A.order(["A", "B", "C", "D"], g, true).join("") === "CAB" + "D", "lejátszás közben 4 % alatt nincs csere"); ok(A.order(["D", "A"], g, true).join("") === "AD", "a hiányzó hátul");
}
console.log("[akkumulátor]");
{
  // nyers erővel ellenőrzött optimum rövid árakon: minden töltés–várás–termelés sorozat
  const brute = (p) => { let best = 0; const go = (i, s, e) => { if (i === p.length) { best = Math.max(best, e); return; } go(i + 1, s, e); if (s < A.HOURS) go(i + 1, s + 1, e - p[i] / A.EFF); if (s > 0) go(i + 1, s - 1, e + p[i]); }; go(0, 0, 0); return best; };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 12; k++) { const p = Array.from({ length: 10 }, () => Math.round(200 * rnd() - 30)), P = A.plan(p); near(P.sum, brute(p), 1e-9, "legjobb menetrend, " + p.join(" ")); }
  const p = [50, 20, 10, 10, 20, 60, 70, 80, 60, 50, 40, 30, 25, 25, 30, 40, 80, 120, 150, 140, 100, 70, 60, 50], P = A.plan(p); let s = 0, e = 0; P.act.forEach((a, i) => { s -= a; e += a > 0 ? p[i] : a < 0 ? -p[i] / A.EFF : 0; ok(s >= 0 && s <= A.HOURS && P.level[i] === s, i + ". óra: a töltés 0 és " + A.HOURS + " MWh között (" + s + ")"); }); near(e, P.sum, 1e-9, "a bevétel a lépések összege"); ok(P.buy < P.sell && P.out <= P.act.filter((a) => a < 0).length, "olcsón vesz, drágán ad");
  ok(A.plan(Array(24).fill(80)).sum === 0 && A.plan(Array(24).fill(80)).act.every((a) => a === 0) && A.plan(Array(24).fill(80)).buy === null, "egyforma áraknál nem éri meg"); ok(A.plan([-20, -20, 50]).sum > 50, "negatív árnál a töltés is bevétel");
  const E = EU.model(read("demo-countries.json"), read("demo-europe.json"), read("demo-engineer.json")), B = A.battery(E); ok(B.rows.length > 20 && B.rows.every((r, i) => !i || B.rows[i - 1].eur >= r.eur), "zónák a bevétel sorrendjében (" + B.rows.length + ")");
  const r = B.rows[3]; near(r.eur, r.days.reduce((t, d) => t + A.plan(d.p).sum, 0) / r.days.length, 1e-9, "a napok átlaga"); ok(r.days.length <= 7 && r.days.every((d) => d.p.length >= 23 && d.p.every(num)), "csak teljes nap"); near(r.prof.reduce((t, v) => t + v, 0) / 24, 0, 1e-6, "a napi lefutás a napi átlaghoz mért"); ok(B.from <= B.to && B.rows.every((q) => EU.NAMES[q.z] && !EU.SPLIT[q.z]), "csak árzónák");
  const X = JSON.parse(JSON.stringify(E)); X.price = Object.assign({}, X.price, { FR: X.price.FR.map((v, i) => (i % 24 === 5 ? null : v)) }); ok(!A.battery(Object.assign(E, { price: X.price })).rows.some((q) => q.z === "FR"), "hiányos napokból nem számol");
}
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
