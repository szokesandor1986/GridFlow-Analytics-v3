/* „Kezdd egy kérdéssel” (E81): a kérdések listája, a választás szabályai és a friss adatból készülő képek. Futtatás: node tests/test_gfkerdes.js */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), G = require("../assets/gfkerdes.js"), L = G.LIST;
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } };

// ---- a lista
ok(L.length >= 40, "legalább negyven kérdés: " + L.length);
ok(new Set(L.map((q) => q.id)).size === L.length, "minden azonosító egyedi"); for (const i of [0, 1]) ok(new Set(L.map((q) => q.t[i])).size === L.length, "minden cím egyedi, nyelv: " + i);
const pages = {}, page = (f) => pages[f] || (pages[f] = fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), "utf8") : ""), code = fs.readdirSync(path.join(ROOT, "assets")).filter((f) => f.endsWith(".js") && f !== "gfkerdeslista.js").map((f) => fs.readFileSync(path.join(ROOT, "assets", f), "utf8")).join("\n");
for (const q of L) {
  ok(/^[a-z0-9-]+$/.test(q.id) && G.TOPIC[q.s] && G.KINDS.includes(q.k), q.id + ": azonosító, téma és fajta rendben");
  ok(q.t.length === 2 && q.d.length === 2 && [...q.t, ...q.d].every((t) => t.trim() === t && t.length > 9), q.id + ": magyar és angol cím, leírás"); ok(q.t[0].endsWith("?") && q.t[1].endsWith("?") && !q.d.some((d) => d.endsWith("?")), q.id + ": a cím kérdés, a leírás nem");
  ok(Math.max(...q.t.map((t) => t.length)) <= 72 && Math.max(...q.d.map((t) => t.length)) <= 120, q.id + ": a cím és a leírás elfér a kártyán");
  ok(!/GridFlow|áramtermelés|áramfogyasztás|[\u{1F300}-\u{1FAFF}]/u.test(JSON.stringify(q)), q.id + ": szóhasználat");
  const [file, hash] = q.href.split("#"), f = file.split("?")[0]; ok(page(f) && (hash || file.includes("?") || f === "egynap.html"), q.id + ": létező oldalra és azon belül egy helyre visz (" + q.href + ")");      // a ?paraméterek értékét a test_hivatkozasok.py ellenőrzi
  if (hash) ok(page(f).includes('id="' + hash + '"') || code.includes(hash), q.id + ": a horgony létezik (" + q.href + ")");
  const [kind, name] = q.pic.split(":");
  if (kind === "kep") ok(["dark", "light"].every((t) => fs.existsSync(path.join(ROOT, "assets/elonezet", name + "-" + t + ".webp"))), q.id + ": a kép mindkét témában megvan"); else if (kind === "kep1") ok(fs.existsSync(path.join(ROOT, "assets/elonezet", name + ".webp")), q.id + ": a kép megvan"); else ok(kind === "elo" ? typeof G.DRAW[name] === "function" : kind === "rajz" && typeof G.SKETCH[name] === "function", q.id + ": van rajzolója (" + q.pic + ")");
}
ok(Object.keys(G.DRAW).every((k) => L.some((q) => q.pic === "elo:" + k)), "nincs használaton kívüli rajzoló"); ok(fs.readdirSync(path.join(ROOT, "assets/elonezet")).every((f) => L.some((q) => f.startsWith(q.pic.split(":")[1]))), "nincs használaton kívüli előnézeti kép");
for (const k of G.KINDS) ok(new Set(L.filter((q) => q.k === k).map((q) => q.s)).size >= 3, "a(z) " + k + " fajtából legalább három téma van");
ok(["Mi történik, ha kiesik egy blokk?", "Hogyan működik egy kombinált ciklusú gázerőmű?", "Hogyan vonul végig a napenergia Európán?"].every((t) => L.some((q) => q.t[0] === t)), "a korábbi három kérdés a gyűjteményben maradt");

// ---- a választás
const q = (id) => G.by[id], same = (a, b) => a.join() === b.join(), good = (c) => c.length === 3 && same(c.map((id) => q(id).k), G.KINDS) && new Set(c.map((id) => q(id).s)).size === 3;
ok(same(G.choose(L, { seed: 7 }), G.choose(L, { seed: 7 })), "azonos bemenetre azonos hármas (nincs véletlen)"); ok(new Set(Array.from({ length: 14 }, (_, i) => G.choose(L, { seed: i }).join())).size >= 12, "két hét alatt naponta más hármas");
let seen = [], rep = 0; for (let i = 0; i < 20; i++) { const c = G.choose(L, { seed: 3, seen }); ok(good(c), "egy műszaki, egy adatos, egy kipróbálható, három témából: " + c); if (i < 14) rep += c.filter((id) => seen.includes(id)).length; seen = seen.filter((id) => !c.includes(id)).concat(c); }
ok(rep === 0, "az első tizennégy hármasban nincs ismétlés: " + rep); ok(new Set(seen).size === 60 || new Set(seen).size >= 55, "húsz hármas alatt legalább 55 különböző kérdés: " + new Set(seen).size);
const tagged = [...new Set(L.filter((x) => x.o).map((x) => x.o))]; ok(tagged.length >= 4, "a „Mi a különös ma?” témáihoz kötött kérdések jelölve vannak: " + tagged); for (let i = 0; i < 20; i++) ok(G.choose(L, { seed: i, avoid: tagged }).every((id) => !q(id).o), "amiről a „Mi a különös ma?” már szól, az nem kerül elő kérdésként");
ok(G.choose(L, { seed: 2, ok: (x) => !x.pic.startsWith("elo:") }).every((id) => !q(id).pic.startsWith("elo:")), "adat nélkül nem kínál adathoz kötött képet"); ok(G.choose(L.filter((x) => x.k === "tech"), { seed: 1 }).length === 1, "ha egy fajtából nincs kérdés, a többi megmarad");

// ---- keresés
const hit = (t) => L.filter((x) => G.match(x, t)).map((x) => x.id); ok(hit("atomeromu").length && same(hit("atomeromu"), hit("ATOMERŐMŰ")), "ékezet és nagybetű nélkül is talál"); ok(hit("nuclear").length > 0, "angolul is talál"); ok(hit("").length === L.length && hit("zzqx").length === 0, "üres keresés mindent, értelmetlen szó semmit nem ad");

// ---- élő képek: hiányzó adatnál nincs rajz, a valódi nulla viszont érték
const H = 36e5, now = Date.parse("2026-06-10T12:00:00Z"), F = (mean) => ({ now, F: { minute: { t0: "2026-06-10T10:00:00Z", step: 60, mean } } });
ok(G.DRAW.freq(F(Array.from({ length: 120 }, (_, i) => 50 + 0.02 * Math.sin(i / 9))), false).when === "60 perc, 14:00-ig", "frekvencia: az utolsó mért perc vége a felirat"); ok(G.DRAW.freq(F(Array(120).fill(null)), false) === null && G.DRAW.freq({ now, F: null }, false) === null, "frekvencia: adat nélkül nincs rajz");
const gap = G.DRAW.freq(F(Array.from({ length: 120 }, (_, i) => (i > 80 && i < 90 ? null : 50.01))), false).s; ok((gap.match(/class="ln k1" d="[^"]*"/)[0].match(/M/g) || []).length === 2, "frekvencia: a hiányzó perceknél megszakad a görbe");
const EU = { part: (m, z, i) => m.v[i], load: () => null, COUNTRIES: [], nf: (v) => String(v) }, run = (v) => G.DRAW.gasPower({ now, EU, m: { now: 167, ts: [], v } }, false);
ok(run(Array(168).fill(null)) === null, "hiányzó termelésből nem lesz nullás görbe"); ok(run(Array.from({ length: 168 }, (_, i) => (i % 24 > 6 ? 300 : 0))) !== null, "a valódi nulla érték"); ok(run(Array.from({ length: 168 }, (_, i) => (i < 100 ? null : 5))) === null, "félig hiányzó hétből nincs görbe"); ok(G.DRAW.load({ now, EU, m: { now: 167, ts: [] } }, false) === null, "fogyasztás: adat nélkül nincs rajz");
ok(G.DRAW.reserve({ now, EU, O: { data: {} } }, false) === null && G.DRAW.out({ now, EU, X: { outages_gen: [] } }, false) === null && G.DRAW.years({ E: { periods: [], data: {} } }, false) === null && G.DRAW.gasYears({ G: {} }, false) === null && G.DRAW.lng({ G: {} }, true) === null && G.DRAW.gasHu({ G: {} }, true) === null, "tartalék, kiesés, évek, gáz: adat nélkül nincs rajz");
ok(Object.values(G.SKETCH).every((f) => [false, true].every((en) => { const t = (f(en).match(/<text[^>]*>[^<]*/g) || []).map((x) => x.replace(/<[^>]*>/, "")).filter((x) => x !== "50 Hz"); return t.length && !t.some((x) => /\d/.test(x)); })), "az elvi görbéken a névleges 50 Hz-en kívül nincs szám");
console.log(bad ? bad + " hiba / " + n : n + " ellenőrzés rendben (" + L.length + " kérdés)"); process.exit(bad ? 1 : 0);
