/* Európa országai egy táblázatban (E84): a legfrissebb értékek és az egy órára szóló, összehasonlítható állapot; hiány, hibás közlés és valódi nulla. Futtatás: node tests/test_gffriss.js */
"use strict";
const fs = require("fs"), path = require("path"), EU = require("../assets/gfeuropa.js"), F = require("../assets/gffriss.js"), Q = require("../assets/gfquality.js").GFQ, H = 36e5;
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b) => Math.abs(a - b) < 1e-6;
const j = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", f), "utf8")), C = j("demo-countries.json"), E = j("demo-europe.json"), X = j("demo-engineer.json"), m = EU.model(C, E, X), now = Date.parse(m.ts[m.now]) + H, K = Object.fromEntries(F.COLS.map((c, i) => [c.k, i]));

// ---- összehasonlítható állapot: egyetlen óra, dokumentált lefedettség
const S = F.table(EU, m, "same", now), L = F.table(EU, m, "latest", now);
ok(S.i === m.now && S.rows.every((r) => r.c.every((c) => c.v == null || c.i === m.now)), "az összehasonlítható nézetben minden érték ugyanarra az órára szól");
ok(S.rows.length + S.off.length === EU.COUNTRIES.length && S.rows.length > 20, "minden ország a táblázatban vagy a nem közlők listáján van");
["load", "gen", "wind", "solar"].forEach((k) => { const V = S.rows.map((r) => r.c[K[k]].v).filter((v) => v != null), f = S.foot[K[k]]; ok(f.n === V.length && near(f.sum, V.reduce((a, b) => a + b, 0)), k + ": az összeg a közlők összege, a darabszám a közlőké"); });
ok(["net", "price", "co2"].every((k) => S.foot[K[k]].sum == null), "egyenleget, árat, intenzitást nem adunk össze"); ok(near(S.foot[K.gen].sum, EU.totals(m, m.now).gen), "a termelés összege azonos a kezdőlapéval");
ok(L.i == null && !("foot" in L), "a legfrissebb értékek nézetében nincs összeg és nincs közös időpont");

// ---- legfrissebb értékek: mindegyik a saját idejével, a legutolsó érvényes
ok(L.rows.every((r) => r.c.every((c, k) => c.v == null || (F.COLS[k].get(EU, m, r.z, c.i) != null && Array.from({ length: m.ts.length }, (_, i) => i).filter((i) => i > c.i && Date.parse(m.ts[i]) <= now).every((i) => F.COLS[k].get(EU, m, r.z, i) == null)))), "nincs nála későbbi érvényes érték"); ok(L.rows.every((r) => r.c.every((c) => c.v == null || Date.parse(m.ts[c.i]) <= now)), "a holnapi ár nem legfrissebb érték");

// ---- mesterséges hiányok
const copy = () => EU.model(JSON.parse(JSON.stringify(C)), JSON.parse(JSON.stringify(E)), JSON.parse(JSON.stringify(X)));
const at = (q, z, k, view, hour) => F.cell(EU, q, z, F.COLS[K[k]], view === "same" ? (hour == null ? q.now : hour) : null, now);
{ const q = copy(); for (let i = q.now - 2; i < q.ts.length; i++) Object.keys(q.g.AT).forEach((f) => { q.g.AT[f][i] = null; }); const a = at(q, "AT", "gen", "latest"), b = at(q, "AT", "gen", "same"); ok(a.v > 0 && a.i === q.now - 3, "három órája hallgató ország: az utolsó érték a saját, régebbi idejével"); ok(a.s === Q.state("gen", Date.parse(q.ts[a.i]) + H, now), "az állapot a közös küszöbből jön"); ok(b.v === null && b.s === "none" && b.last === q.now - 3, "az összehasonlítható nézetben nincs adat, nem nulla és nem régi érték");
  const T = F.table(EU, q, "same", now); ok(T.foot[K.gen].n === S.foot[K.gen].n - 1 && near(T.foot[K.gen].sum, S.foot[K.gen].sum - S.rows.find((r) => r.z === "AT").c[K.gen].v), "a hiányzó ország kimarad az összegből és a darabszámból"); }
{ const q = copy(); ["FR", "ES", "IT", "PL", "SE", "NO"].forEach((z) => [z].concat(EU.SPLIT[z] || []).forEach((p) => q.g[p] && Object.keys(q.g[p]).forEach((f) => { q.g[p][f][q.now] = null; }))); ok(F.table(EU, q, "same", now).foot[K.gen].s === "part", "ha a nagy országok hiányoznak, a lefedettség „Hiányos”"); }
{ const q = copy(); q.g.PT.solar[q.now] = 0; ok(at(q, "PT", "solar", "same").v === 0 && at(q, "PT", "solar", "same").s !== "none", "a közölt nulla érték, nem hiány"); q.g.PT.wind[q.now] = null; q.odd.PT = { wind: { [q.now]: true } }; const c = at(q, "PT", "wind", "same"); ok(c.v === null && c.s === "bad", "a hibásnak ítélt közlés külön jelölést kap"); ok(at(q, "PT", "load", "same").s !== "bad", "a fogyasztást a termelés hibája nem érinti"); }
{ const q = copy(); q.filled = { CZ: { hours: { [q.now]: true } } }; ok(at(q, "CZ", "gen", "same").fill && at(q, "CZ", "co2", "same").fill && !at(q, "CZ", "load", "same").fill && !at(q, "CZ", "gen", "same", q.now - 1).fill, "a pótolt óra termelése jelölve, a fogyasztás és a nem pótolt óra nem"); }
{ const q = copy(); const b = q.flows.filter((p) => p.a === "HU" || p.b === "HU"); b.forEach((p, i) => { p.mw[q.flowNow] = 100 * (i + 1); }); ok(b.length > 3 && at(q, "HU", "net", "same", q.flowNow).v != null, "minden határ mérve: van egyenleg"); b[0].mw[q.flowNow] = null; ok(at(q, "HU", "net", "same", q.flowNow).v === null, "ha egy határ hiányzik, nincs egyenleg, mert félrevezető lenne"); }
{ const q = copy(), Z = EU.SPLIT.SE || []; if (Z.length && Z.every((z) => q.price[z])) { Z.forEach((z, i) => { q.price[z][q.now] = 10 * i; }); delete q.price.SE; const v = at(q, "SE", "price", "same").v; ok(Array.isArray(v) && v[0] === 0 && v[1] === 10 * (Z.length - 1), "több árzónánál a legkisebb és a legnagyobb ár áll ott"); } else ok(true, "–"); }
ok(F.table(EU, EU.model({ hourly_ts: [], zones: {} }, null, null), "latest", now).rows.length === 0, "adat nélkül üres, hiba nélkül");

// ---- egységes jelzések
ok(["fresh", "late", "part", "old", "none", "est", "fill"].every((s) => Q.STATES[s].length === 2) && require("../assets/gfstate.js").STATES === Q.STATES, "egy szótár: a rendszerállapot-sáv ugyanazt használja"); const G = require("../assets/gfcoverage.js"); ok(["late", "part", "old", "none"].every((s) => G.STATES[s][0] === Q.STATES[s][0].toLowerCase() && G.STATES[s][1] === Q.STATES[s][1].toLowerCase()) && G.STATES.ok[0] === "friss", "a lefedettségi táblázat szavai is ezek");
{ const t = "2027-01-02T12:00:00Z", D = G.grade({ generated_utc: t, countries: [[2, 2], [6, 6], [20, 20]].map(([a, b]) => ({ d: { gen: { s: a > 12 ? "old" : "ok", l: new Date(Date.parse(t) - (a + 1) * H).toISOString() }, flow: { s: b > 12 ? "old" : "ok", l: new Date(Date.parse(t) - (b + 1) * H).toISOString() }, price: { s: "ok", l: "2027-01-02T22:00Z" }, load: { s: "part", l: t } } })) }); ok(D.countries.map((c) => c.d.gen.s).join() === "ok,late,old" && D.countries.map((c) => c.d.flow.s).join() === "ok,late,late" && D.countries.every((c) => c.d.price.s === "ok" && c.d.load.s === "part"), "a lefedettség állapota is a közös küszöbökből"); }
const py = fs.readFileSync(path.join(__dirname, "..", "coverage.py"), "utf8").match(/^LATE_H = (\d+)/m); ok(+py[1] === Q.LIMIT.gen[1], "a coverage.py határa azonos a közös küszöbbel");
console.log(bad ? bad + " hiba / " + n : n + " ellenőrzés rendben"); process.exit(bad ? 1 : 0);
