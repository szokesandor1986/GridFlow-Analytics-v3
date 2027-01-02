/* A kereső tárgymutatója és keresési szabályai (E86). Futtatás:  node tests/test_gfkereso.js */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), S = require("../assets/gfkereso.js"), L = require("../assets/gfkeresolista.js"), B = require("../scripts/build_kereso.js"), T = require("../assets/gftech.js"), EU = require("../assets/gfeuropa.js");
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), plantsEu = json("plants-eu.json"), plantsHu = json("plants3.json");
let n = 0, bad = 0; const ok = (c, w) => { n++; if (!c) { bad++; console.log("  HIBA " + w); } else console.log("  ok   " + w); };
const P = S.plants(plantsEu, plantsHu, (c, e) => ({ HU: ["Magyarország", "Hungary"], FR: ["Franciaország", "France"] }[c] || [c, c])[e]), ix = S.index(L.concat(P)), find = (q, o) => S.find(ix, q, o), first = (q) => { const G = find(q); return G[0] ? G[0].items[0] : null; }, has = (q, re) => find(q, {}).some((g) => g.items.some((e) => re.test(e.href)));

// ---- a tárgymutató friss és teljes
ok(B.out() === fs.readFileSync(path.join(ROOT, "assets/gfkeresolista.js"), "utf8"), "a tárgymutató a mostani oldalakból épült (node scripts/build_kereso.js)");
const count = (k) => L.filter((x) => x[0] === k).length, Q = require("../assets/gfkerdeslista.js");
ok(count("k") === Q.length && Q.length >= 60, "minden kérdés kereshető (" + count("k") + ")"); ok(count("c") === EU.COUNTRIES.length, "mind a " + EU.COUNTRIES.length + " ország kereshető");
ok(count("t") === T.TECHS.length + T.BRIEFS.length, "minden technológia és adatlap kereshető (" + count("t") + ")"); ok(count("f") >= 30 && count("o") >= 28 && count("a") >= 50, "fogalmak, oldalak, ábrák: " + [count("f"), count("o"), count("a")].join(", "));
ok(L.every((x) => x.length === 7 && x[1] && x[2] && x.every((s) => typeof s === "string" && !/GridFlow|undefined|&[a-z]+;|<\w/.test(s))), "minden sorban van magyar és angol cím, nincs benne jelölés vagy régi név");
ok(L.filter((x) => x[0] === "f").every((x) => x[4].length > 25 && x[5].length > 25), "minden fogalomhoz van kétnyelvű meghatározás");
ok(new Set(L.map((x) => x[0] + x[1] + x[3])).size === L.length, "nincs kétszer ugyanaz a sor");

// ---- minden cél létezik
const pages = {}, page = (f) => (pages[f] = pages[f] || fs.readFileSync(path.join(ROOT, f), "utf8")), techs = new Set(T.TECHS.map((t) => t.id)), types = new Set(Object.keys(plantsEu.types)), briefs = new Set(T.BRIEFS.map((b) => "adatlap-" + b.id)), ids = new Set(Q.map((q) => q.id));
const scripts = fs.readdirSync(path.join(ROOT, "assets")).filter((f) => f.endsWith(".js") && !/^gfke(resolista|rdeslista)/.test(f)).map((f) => fs.readFileSync(path.join(ROOT, "assets", f), "utf8")).join("\n");   // a lapok scriptjei által rajzolt szakaszok
const made = (id) => new RegExp("['\"`\\s=]" + id + "['\"`\\s]").test(scripts) || (/^(fq|gz)_/.test(id) && made(id.slice(3)));
const wrong = []; L.forEach((x) => {
  const m = /^([\w-]+\.html)(?:\?([^#]*))?(?:#(.+))?$/.exec(x[3]); if (!m || !fs.existsSync(path.join(ROOT, m[1])) || !fs.existsSync(path.join(ROOT, "en", m[1]))) return wrong.push(x[3]);
  if (m[3] && !new RegExp('\\bid="' + m[3] + '"').test(page(m[1])) && !briefs.has(m[3]) && !made(m[3])) wrong.push(x[3]);
  const q = new URLSearchParams(m[2] || ""); if (m[1] === "technologia.html" && !techs.has(q.get("t"))) wrong.push(x[3]); if (m[1] === "eromuvek.html" && q.has("t") && !types.has(q.get("t"))) wrong.push(x[3]); if (m[1] === "orszagok.html" && q.has("orszag") && !EU.COUNTRIES.includes(q.get("orszag"))) wrong.push(x[3]);
});
ok(!wrong.length, "minden találat létező oldalra, szakaszra, technológiára, országra mutat " + [...new Set(wrong)].join(" "));

// ---- a megbízás példái: a legelső találat a várt helyre vezet
[["Paks", /eromuvek\.html\?e=/, "Paksi Atomerőmű"], ["Kelenföld", /eromuvek\.html\?e=/, "Kelenföldi Erőmű"], ["CCGT", /technologia\.html\?t=ccgt/], ["Frekvencia", /^frekvencia\.html/], ["Inertia", /^stabilitas\.html#forgotomeg/], ["RoCoF", /^stabilitas\.html#cRoc/], ["Forgó tömeg", /^stabilitas\.html#forgotomeg/],
  ["Negatív ár", /^piac\.html#cZone/], ["Import", /^piac\.html#europa/], ["LNG", /^gaz\.html#gaz-lng/], ["Gáztároló", /^gaz\.html#gaz-terkep/], ["Szivattyús tározó", /technologia\.html\?t=phs/], ["Erőművi kiesés", /^magyar-kiesesek\.html/]].forEach(([q, re, name]) => { const e = first(q); ok(e && re.test(e.href) && (!name || e.t[0] === name), q + " → " + (e ? e.t[0] + " (" + e.href + ")" : "nincs")); });
// ---- ékezet nélkül, rövidítéssel, rokon szóval, angolul, elgépelve
[["kelenfold", "Kelenföld"], ["gaztarolo", "Gáztároló"], ["szivattyus tarozo", "Szivattyús tározó"], ["NEGATIV AR", "Negatív ár"], ["eromuvi kieses", "Erőművi kiesés"]].forEach(([a, b]) => { const x = first(a), y = first(b); ok(x && y && x.href === y.href, a + " = " + b); });
[["inercia", /forgotomeg/], ["tehetetlenség", /forgotomeg/], ["PHS", /t=phs/], ["pumped storage", /t=phs/], ["BESS", /t=battery|^tarolas/], ["atomerőmű", /t=nuclear/], ["nuclear", /t=nuclear/], ["HVDC", /t=hvdc/], ["kacsagörbe", /^rampak/], ["duck curve", /^rampak/], ["tőzsdei ár", /^piac/], ["gas storage", /^gaz\.html#gaz-terkep/], ["negative price", /cZone/],
  ["frequency", /^frekvencia/], ["CO2", /kerdes-co2/], ["aFRR", /gfReserves/], ["Németország", /orszag=DE_LU/], ["germany", /orszag=DE_LU/], ["Csehország", /orszag=CZ/], ["frekvecia", /^frekvencia/], ["nemetorszg", /orszag=DE_LU/], ["tárolókban", /gaz|tarolas/], ["Gravelines", /eromuvek\.html\?e=/], ["adattár", /^adattar/], ["villamos rajz", /nezet=villamos/]].forEach(([q, re]) => { const e = first(q); ok(e && re.test(e.href), q + " → " + (e ? e.href : "nincs")); });
ok(has("Erőművi kiesés", /^stabilitas/) && has("gáztároló", /^magyar-foldgaz/) && has("Paks", /technologia\.html\?t=nuclear/), "a rokon tartalom is a találatok között van");
ok(find("asdfqwer").length === 0 && find("  ").length === 0 && find("?!").length === 0 && find("paks asdfqwer").length === 0, "értelmetlen szóra nincs találat; minden beírt szónak egyeznie kell");
{ const G = find("solar"), g = G.find((x) => x.kind === "p"), A = find("solar", { all: "p" }).find((x) => x.kind === "p"); ok(g.items.length === 4 && g.n > 50 && A.items.length === Math.min(200, g.n), "fajtánként négy találat, kérésre az összes (" + g.n + ")"); }
{ const G = find("frekvencia"); ok(new Set(G.map((g) => g.kind)).size === G.length && G.length >= 3 && G.every((g, i) => !i || G[i - 1].v >= g.v), "a találatok fajtánként, a legjobb fajta elöl"); }

// ---- erőművek: hiányzó teljesítmény nem nulla, hanem kimarad
ok(P.length === plantsEu.plants.filter((p) => p.mw != null && p.lat != null).length + plantsHu.plants.filter((p) => p.mw != null && p.lat != null && !/^Névtelen/.test(p.name)).length && P.every((p) => p[7] > 0), "az erőművek a térkép két adatfájljából jönnek, mind közölt teljesítménnyel (" + P.length + ")");
ok(new Set(P.map((p) => p[3])).size === P.length, "minden erőműnek saját címe van"); ok(S.plants(null, null, () => "").length === 0 && S.plants({ types: {}, plants: [{ id: "x", n: "X", t: "q", c: "HU", mw: null, lat: 1 }] }, null, () => "").length === 0, "hiányzó fájl vagy teljesítmény: nincs kitalált sor");

// ---- segédek
ok(["Árvíztűrő tükörfúrógép", "Łódź", "CO₂ – 50 Hz", "Ørsted"].every((s) => S.plain(s).length === s.length) && S.plain("ŐŰ Łø CO₂") === "ou lo co2", "az egyszerűsített alak karakterre pontosan olyan hosszú, mint az eredeti");
ok(S.near("frekvecia", "frekvencia") && S.near("abcd", "abdc") && !S.near("paks", "pécsi") && !S.near("abcd", "badc"), "legfeljebb egy betű eltérés");
{ const m = S.marks("Kelenföldi Erőmű", "kelenfold"); ok(m.length === 1 && m[0][0] === 0 && m[0][1] === 9, "a kiemelés az ékezetes címben is a helyén van"); }
{ const t = Date.now(); for (let i = 0; i < 20; i++) ["f", "fr", "frekvencia", "szivattyús tározó", "ko"].forEach((q) => find(q)); const ms = (Date.now() - t) / 100; ok(ms < 25, "egy keresés átlagosan " + ms.toFixed(1) + " ms"); }
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
