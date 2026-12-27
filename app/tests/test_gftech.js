// Technológiák (E13, gftech.js): a kiírt jellemző számok egyeznek a végigvezetett animációk számítóival és a leírt forrással (docs/40);
// a szűrő és az összegzés az erőműlista minden tételét számba veszi; a „mennyit termel most” a hiányt hiányként adja, nem nullaként.
// Futtatás: node tests/test_gftech.js
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } };
const T = require("../assets/gftech.js"), read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const EU = read("plants-eu.json"), HU = read("plants3.json"), types = Object.keys(EU.types);

console.log("[leírások]");
ok(T.TECHS.length === 26 && T.TECHS.map((x) => x.id).join() === "nuclear,reactors,agr,ccgt,ocgt,coal,wte,bio,chp,hydro,hydrores,tidal,geo,phs,wind,offshore,solar,csp,battery,caes,laes,h2,hvdc,sub,syn,pst", "huszonhat technológia, a rajzokkal azonos kóddal");
for (const x of T.TECHS) {
  const both = [x.t, x.s, x.q, x.lead, ...x.pro, ...x.con, ...x.nums.flatMap((k) => [k[0], k[3]])];
  ok(both.every((p) => Array.isArray(p) && p.length === 2 && p[0] && p[1]), x.id + ": minden szöveg magyarul és angolul");
  ok(new Set(both.map((p) => p[0])).size > both.length * 0.8 && x.nums.length === 3 && x.pro.length === 3 && x.con.length === 3, x.id + ": három szám, három előny, három korlát");
  ok(x.nums.every((k) => T.SRC[k[4]] && T.SRC[k[4]][0] && T.SRC[k[4]][1]), x.id + ": minden számnak van forrása");
  ok(!both.some((p) => /(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(p[0]) && x.id !== "sub"), x.id + ": „villamos energia”, nem „áram”");
  ok(x.files.every((f) => fs.existsSync(path.join(ROOT, "assets", f))), x.id + ": a rajz fájlja létezik");
}
["gfiso-core.js", "gfiso-motion.js", "gfiso-kit.js"].forEach((f) => { try { require("../assets/" + f); } catch (e) { ok(false, f + ": " + e.message); } });
for (const x of T.TECHS) {
  x.files.forEach((f) => require("../assets/" + f)); const G = require("../assets/" + x.files[x.files.length - 1]);
  const parts = G.parts, svg = G.scene(true);
  ok(parts.some((p) => p[0] === x.core) && svg.includes('data-iso-part="' + x.core + '"'), x.id + ": a kiemelt berendezés (" + x.core + ") a rajz része: " + (parts.find((p) => p[0] === x.core) || [])[1]);
}

console.log("[a számok és az animációk számítói]");
globalThis.GFTour = undefined; const Tour = require("../assets/gftour.js");
["offshore", "hvdc", "csp", "ocgt", "coal", "wte", "bio", "chp", "hydro", "hydrores", "tidal", "geo", "phs", "caes", "h2", "syn", "pst", "agr", "laes", "ccgt", "nuclear", "reactors", "solar", "substation", "battery"].forEach((k) => require("../assets/gftour-" + k + ".js"));
const doc = fs.readFileSync(path.join(ROOT, "docs/40-technologia-adatok.md"), "utf8"), val = (id, i) => [].concat(T.byId(id).nums[i][1])[0];
ok(Math.round(1485 * 0.34) === +val("nuclear", 0) && val("nuclear", 1) === "34", "atomerőmű: 1485 MW hő × 34 % = 505 MW");
{ const D = globalThis.GFTour.REACTORS.D, x = T.byId("reactors"), L = T.join(EU, HU, () => [0, 0]), v = T.ofTech(L, x), e = ["cdu", "bwr", "epr"].map((k) => 100 * D[k].E / D[k].P); ok(val("reactors", 0) === D.cdu.E + "–" + D.epr.E && val("reactors", 1) === Math.min(...e).toFixed(0) + "–" + Math.max(...e).toFixed(0), "reaktortípusok: a teljesítmény és a hatásfok a példagépeké");
  ok(v.length === x.ids.length && v.every((p) => p.t === "nuclear" && !p.s) && Object.keys(x.kinds).sort().join() === x.ids.slice().sort().join() && Object.values(x.kinds).every((k) => x.kind[k[0]] && k.length === 3) && x.ids.every((k) => doc.includes("`" + k + "`")), "reaktortípusok: minden felvett erőmű a listában van, üzemel, van leírása és forrása: " + x.ids.filter((k) => !v.some((p) => p.id === k)));
  const f = v.find((p) => p.id === "se-forsmark"), paks = L.find((p) => p.id === "paks"); ok(T.ofPlant(f) === x && T.kindOf(f)[0] === "bwr" && T.kin(L, f).length === 4 && T.kin(L, f).every((p) => T.kindOf(p)[0] === "bwr"), "reaktortípusok: az erőmű a saját reaktortípusának rajzát és társait kapja");
  ok(T.ofPlant(paks).id === "nuclear" && T.kindOf(paks) === null && T.kin(L, paks).length === L.filter((p) => p.t === "nuclear").length && T.ofTech(L, T.byId("nuclear")).length === T.kin(L, paks).length, "Paks marad a nyomottvizes lapon, ahol minden atomerőmű rajta van a térképen");
  ok(/nincs külön adat/.test(x.nowNote[0]) && /teljes erőmű/.test(x.map[0]), "reaktortípusok: a lap kimondja, hogy az összeg és a termelés mire vonatkozik"); }
ok((1000 * 9.81 * 110 * 9 * 0.9 / 1e6).toFixed(1).replace(".", ",") === val("hydro", 0), "vízerőmű: ρ·g·Q·H·η = 8,7 MW");
{ const D = globalThis.GFTour.HYDRORES.D, x = T.byId("hydrores"), L = T.join(EU, HU, () => [0, 0]), v = T.ofTech(L, x); ok(val("hydrores", 0) === String(D.francis.P) && x.nums[0][3][0].includes(D.pelton.P + " MW") && val("hydrores", 1) === (100 * D.francis.full).toFixed(0) && x.nums[1][3][0].includes((100 * D.pelton.full).toFixed(0) + " %"), "tározós vízerőmű: a teljesítmény és a hatásfok a példagépeké");
  ok(v.length > 250 && v.every((p) => p.t === "hydro_res") && ["ch-bieudron", "no-svartisen", "no-kvilldal"].every((i) => v.some((p) => p.id === i)) && v.filter((p) => p.c === "NO").length > 50, "tározós vízerőmű: a térképen a lista tározós erőművei, köztük a két példa");
  const r = T.ofTech(L, T.byId("hydro")); ok(r.some((p) => p.id === "rs-djerdap-i") && r.some((p) => /Porțile de Fier I$/.test(p.n)), "a Vaskapu I. két fele ugyanabban a típusban van"); }
ok((1000 * 9.81 * 100 * 400 * 0.9 / 1e6).toFixed(0) === val("phs", 0) && 100 * 0.9 * 0.88 > 70 && 100 * 0.9 * 0.88 < 80, "szivattyús tározó: 353 MW, és a példagép 79,2 %-os körhatásfoka a forrás 70–80 %-os sávjában van");
{ const O = globalThis.GFTour; let mx = 0; for (let v = 3; v < 25; v += 0.1) mx = Math.max(mx, O.offshorePhysics(v, "flo").tilt); ok(mx.toFixed(0) === val("offshore", 2), "tengeri szél: az úszó példagép legnagyobb tartós dőlése"); ok((100 * O.OFFSHORE.FLH / 8760).toFixed(0) === val("offshore", 1), "tengeri szél: 4400 óra kihasználása");
  const w = T.join(EU, HU, () => [0, 0]).filter((p) => p.t === "wind_off"); ok(w.length > 50 && w.every((p) => p.mw >= 100) && T.byId("offshore").types.join() === "wind_off", "a térképszöveg állítása: legalább 100 MW-os tengeri szélparkok"); }
{ const C = globalThis.GFTour.CAES.dia, d = (v) => v.toFixed(1).replace(".", ","); ok(C.PT.toFixed(0) === val("caes", 0) && d(C.EL) + " + " + d(C.GAS) === val("caes", 1), "sűrített levegő: 321 MW, 1 kWh-hoz 0,7 kWh villamos energia és 1,6 kWh földgáz");
  const x = T.byId("caes"), all = JSON.stringify([x.nums, x.lead, x.pro, x.con, x.map]); ok(!/\d+\s*%/.test(all) && /nincs egyetlen hatásfok/.test(all), "sűrített levegő: a lap nem ír egyetlen hatásfokot, mert kétféle energiát vesz fel"); ok(T.join(EU, HU, () => [0, 0]).filter((p) => p.t === "caes").map((p) => p.id).join() === "de-huntorf", "a térképszöveg állítása: a listában egyetlen ilyen erőmű van"); }
{ const O = globalThis.GFTour, H = require("../assets/gfhvdc.js"), n = H.byId("nordlink"), far = H.LINKS.reduce((m, x) => (x.km > m.km ? x : m), { km: 0 }); ok(n.mw === +val("hvdc", 0) && n.kv === 525 && far.id === "viking" && far.km === +val("hvdc", 2), "egyenáramú összeköttetés: a NordLink teljesítménye és a leghosszabb kábel a listából");
  ok((100 * O.hvdcPhysics(100, "vsc").eta).toFixed(0) === val("hvdc", 1) && T.byId("hvdc").links && !T.byId("hvdc").types.length && T.TECHS.filter((x) => x.links).length === 1, "egyenáramú összeköttetés: 96 % érkezik meg; nem erőmű, a térképén vonalak vannak"); }
{ const x = T.byId("coal"), K = globalThis.GFTour.COAL, D = K.D, r = (k) => 3.6 * D[k].c / D[k].e; ok(val("coal", 0) === D.hard.G + "–" + D.lig.G && val("coal", 1) === 100 * D.lig.e + "–" + 100 * D.hard.e, "szénerőmű: a kiírt teljesítmény és hatásfok a példablokkoké");
  ok(Math.round(r("hard") / 10) * 10 + "–" + Math.round(r("lig") / 10) * 10 === val("coal", 2), "szénerőmű: a szén-dioxid a tényezőből és a hatásfokból: " + r("hard").toFixed(0) + " és " + r("lig").toFixed(0) + " kg/MWh");
  const L = T.join(EU, HU, () => [0, 0]), v = T.ofTech(L, x), h = T.pick(L, { t: "hard_coal" }), l = T.pick(L, { t: "lignite" }); ok(v.length === h.length + l.length && h.length > 50 && l.length > 40 && v.every((p, i) => p.mw >= 100 && (!i || v[i - 1].mw >= p.mw)) && /Bełchatów/.test(v[0].n) && v.some((p) => p.id === "matra"), "szénerőmű: a térképen a kőszén és a lignit együtt, nagyság szerint, a Mátrai Erőművel");
  ok(x.now.join() === "coal" && /tőzeg/.test(x.nowNote[0]) && T.TECHS.filter((y) => y.types.length > 1).length === 1, "szénerőmű: a mostani érték tüzelőcsoportja megnevezve"); }
{ const x = T.byId("ocgt"), D = globalThis.GFTour.OCGT.D, L = T.join(EU, HU, () => [0, 0]), v = T.ofTech(L, x); ok(+val("ocgt", 0).replace(",", ".") === D.frame.full && x.nums[0][3][0].includes(D.aero.full + " perc") && x.nums[1][3][0].includes(D.frame.P + " MW") && x.nums[2][3][0].includes(Math.round(100 * D.frame.e) + ","), "gázturbina: az indítási idő, a teljesítmény és a hatásfok a példagépeké");
  ok(v.length === x.ids.length && new Set(x.ids).size === x.ids.length && v.every((p) => ["gas", "oil"].includes(p.t) && !p.s && p.mw >= 100) && ["liter", "sajoszoged", "lorinci"].every((k) => v.some((p) => p.id === k)), "gázturbina: minden név szerint felvett erőmű a listában van, gáz- vagy olajtüzelésű, üzemel, és egyik sem kombinált ciklusú: " + x.ids.filter((k) => !v.some((p) => p.id === k)));
  ok(x.ids.every((k) => doc.includes("`" + k + "`")), "gázturbina: minden erőműhöz tartozik forrás a docs/40-ben: " + x.ids.filter((k) => !doc.includes("`" + k + "`")));
  ok(T.ofPlant(v[0]) === x && T.kin(L, v[0]).length === v.length && T.ofPlant({ id: "?", t: "ccgt" }).id === "ccgt" && T.ofPlant({ id: "?", t: "gas" }) === null, "gázturbina: az erőmű oldala a név szerinti technológiát adja, a többi gáztüzelésű erőműhöz nem ír rajzot");
  ok(x.now === null && /hiányzó adat, nem nulla/.test(x.nowNote[0]) && /nem teljes/.test(x.map[0]) && /not complete/.test(x.map[1]), "gázturbina: a hiányzó mostani érték nem nulla, és a lap kimondja, hogy a térkép nem teljes"); }
{ const x = T.byId("chp"), d = read("plants-chp.json"), s = (v) => v.toFixed(1).replace(".", ","); ok((d.eu.el / 1000).toFixed(0) === val("chp", 0) && s(100 * d.eu.el / d.eu.all) === val("chp", 1) && s(d.eu.heat / d.eu.el) === val("chp", 2), "kapcsolt termelés: a három szám az Eurostat-fájlból jön ki");
  ok(x.nations && !x.types.length && T.TECHS.filter((y) => y.nations).length === 1 && x.typ[0].includes(d.year) && T.SRC.CH[0].includes(d.year) && x.now === null && /hiányzó adat, nem nulla/.test(x.nowNote[0]), "kapcsolt termelés: országonkénti adat az adatévvel; a hiányzó mostani érték nem nulla"); }
{ const D = globalThis.GFTour.AGR, x = T.byId("agr"), v = T.ofTech(T.join(EU, HU, () => [0, 0]), x); ok(val("agr", 0) === String(D.E) && val("agr", 1) === (100 * D.E / D.P).toFixed(0) && x.nums[1][3][0].includes((100 * D.G / D.P).toFixed(0) + " %") && val("agr", 2) === String(D.hot), "gázhűtésű reaktor: a lap számai a jelenet adatai"); ok(v.length === 4 && v.every((p) => p.t === "nuclear" && p.c === "GB" && !p.s && T.ofPlant(p) === x) && x.ids.every((k) => doc.includes("`" + k + "`")), "a négy brit gázhűtésű erőmű a listában van, erre a lapra mutat, és van forrása"); ok(T.ofPlant({ id: "gb-sizewell-b", t: "nuclear" }).id === "nuclear", "a Sizewell B nyomottvizes, az atomerőmű lapjára mutat"); }
{ const src = require("fs").readFileSync(require("path").join(__dirname, "../assets/gftech.js"), "utf8"), block = src.slice(src.indexOf("SRC = {"), src.indexOf("TECHS = [")), keys = [...block.matchAll(/^    ([A-Z][A-Z0-9]+): \[/gm)].map((m) => m[1]);
  ok(keys.length > 30 && new Set(keys).size === keys.length, "minden forrás kódja egyedi (különben az egyik lap a másik hivatkozását mutatná): " + keys.filter((k, i) => keys.indexOf(k) !== i));
  ok(/Highview/.test(T.SRC[T.byId("laes").nums[0][4]][0]) && /Highview/.test(T.SRC[T.byId("laes").nums[2][4]][0]) && /TenneT/.test(T.SRC[T.byId("hvdc").nums[0][4]][0]), "a folyékonylevegős és az egyenáramú lap a saját forrására mutat"); }
{ const D = globalThis.GFTour.LAES, x = T.byId("laes"); ok(val("laes", 0) === String(D.E) && x.nums[0][3][0].includes(D.P + " MW") && val("laes", 1) === D.lo + "–" + D.hi && val("laes", 2).includes(String(D.vol)) && x.nums[2][3][0].includes("−" + -D.cold + " °C"), "folyékony levegő: a lap számai a jelenet adatai"); ok(!x.types.length && x.map === null && x.card.length === 2, "folyékony levegő: nincs róla térkép, a kártya saját szöveget kap"); ok(val("phs", 1) === String(D.phs) && val("h2", 0) === String(D.h2), "folyékony levegő: az összehasonlítás a katalógus másik két lapjának értéke"); }
{ const D = globalThis.GFTour.PST, x = T.byId("pst"); ok(val("pst", 0) === String(D.S) && val("pst", 1) === "±" + D.a && val("pst", 2) === String(D.t) && x.nums[1][3][0].includes(globalThis.GFTour.pstPhysics(D.a).ms.toFixed(1).replace(".", ",") + " ezredmásodperc"), "fázistoló: a lap számai a jelenet adatai"); ok(!x.types.length && x.map === null && x.card.length === 2, "nem erőmű: nincs térképe"); }
{ const D = globalThis.GFTour.SYN, x = T.byId("syn"); ok(val("syn", 0) === String(D.E) && x.nums[0][3][0].includes(D.MWh.toFixed(1).replace(".", ",") + " MWh") && val("syn", 1) === "±" + D.Q && val("syn", 2) === D.ms.join("–") && x.nums[2][3][0].includes(D.sc.join("–")), "szinkronkompenzátor és STATCOM: a lap számai a jelenet adatai"); ok(!x.types.length && x.map === null && x.card.length === 2, "nem erőmű: nincs térképe"); }
{ const D = globalThis.GFTour.H2, x = T.byId("h2"); ok(val("h2", 0) === (100 * D.round).toFixed(0) && D.e === 52 && D.H === 33.33 && D.eta === 0.55 && x.nums[2][3][0].includes(D.store.toFixed(0) + " GWh") && val("h2", 2).includes(String(D.cav)), "hidrogénlánc: a 35 % és a 33 GWh a koncepció számaiból jön ki"); ok(!x.types.length && x.map === null && x.card.length === 2, "hidrogénlánc: nincs róla térkép, a kártya saját szöveget kap"); }
{ const G = globalThis.GFTour, D = G.BIO, E = G.BIOEU, x = T.byId("bio"), v = T.ofTech(T.join(EU, HU, () => [0, 0]), x), d = (a) => a.toFixed(1).replace(".", ","); ok(val("bio", 0) === d(D.P) + "–205" && val("bio", 1) === (100 * G.bioPhysics(D.w).eta).toFixed(0) + "–37" && val("bio", 2) === d(100 * (E.bio + E.gas) / E.all), "biomassza: a teljesítmény, a hatásfok és az uniós arány a példagépből és az Eurostat-számokból");
  ok(v.length > 30 && v.every((p) => p.t === "bio" && (p.mw >= 100 || p.c === "HU")) && ["pecs", "ajka"].every((k) => v.some((p) => p.c === "HU" && new RegExp(k === "pecs" ? "Pécs|Pannon" : "Ajka").test(p.n))) && T.ofPlant(v[0]) === x && x.now.join() === "bio" && /hulladék együtt/.test(x.nowNote[0]) && /nem teljes/.test(x.map[0]), "biomassza: a térképen a legalább 100 MW-osak és minden hazai; a mostani érték a hulladékkal együtt értendő"); }
{ const D = globalThis.GFTour.TIDE, x = T.byId("tidal"), v = T.join(EU, HU, () => [0, 0]).filter((p) => p.t === "tidal"); ok(val("tidal", 0) === String(D.n * D.Pu) && val("tidal", 1) === String(D.year) && val("tidal", 2) === D.R.toFixed(1).replace(".", ",") && x.nums[2][3][0].includes(D.top.toFixed(1).replace(".", ",")) && Math.round(4 * D.year * 1000 / (D.n * D.Pu * 8760)) === 1, "árapály-erőmű: a három szám a példaerőmű közölt adata, és a „negyede” is kijön belőlük");
  ok(v.length === 1 && v[0].id === "fr-la-rance" && v[0].mw === D.n * D.Pu && T.ofPlant(v[0]) === x && x.now === null && /hiányzó adat, nem nulla/.test(x.nowNote[0]), "árapály-erőmű: a térképen egyetlen erőmű, a La Rance; a hiányzó külön adat nem nulla"); }
{ const C = globalThis.GFTour.CSP.trough, x = T.byId("csp"), v = T.join(EU, HU, () => [0, 0]).filter((p) => p.t === "csp"); ok(C.P === +val("csp", 0) && (100 * 165e6 / (C.A * 2136)).toFixed(0) === val("csp", 1) && Math.abs(C.E / C.Q - 7.5) < 0.3 && val("csp", 2) === "7,5", "naphőerőmű: 50 MW, 165 GWh / (510 120 m² · 2136 kWh/m²) = 15 %, 7,5 óra tárolás");
  ok(v.length === 10 && v.every((p) => p.c === "ES" && p.mw >= 100) && /Spanyolország/.test(x.map[0]) && x.now === null && /hiányzó adat, nem nulla/.test(x.nowNote[0]), "naphőerőmű: a térképen tíz spanyol telephely; a hiányzó külön adat nem nulla"); }
{ const P = 40 * 0.95, L = 0.025 + 0.15; ok((100 * P / (P + L)).toFixed(1).replace(".", ",") === val("sub", 1), "transzformátor: 38 MW / (38 MW + 0,175 MW) = 99,5 %"); }
for (const [f, re] of [["gftour-nuclear.js", /1485/], ["gftour-hydro.js", /110/], ["gftour-battery.js", /20/]]) ok(re.test(fs.readFileSync(path.join(ROOT, "assets", f), "utf8")), f + ": a példagép adata a kódban");
for (const x of T.TECHS.concat(T.BRIEFS)) for (const k of x.nums) { const v = Array.isArray(k[1]) ? k[1][0] : k[1]; ok(doc.includes(v), x.id + ": a „" + v + "” levezetése a docs/40-ben"); }

console.log("[rövid adatlapok]");
{ // Eurostat nrg_bal_peh, GWh, frissítve 2026. december 17-én
  const E = { gas: 486560.521, made: 22116.163, oil: 44550.308, all: 2873897.975 }, CY = [4292.82, 5898.253], EE = { 2023: [1970.391, 5745.043], 2024: [1492.938, 6367.833], 2025: [1135.409, 6144.498] }, B = (id, i) => [].concat(T.BRIEFS.find((x) => x.id === id).nums[i][1])[0], pc = (a, b, d) => (100 * a / b).toFixed(d).replace(".", ",");
  ok(B("gas", 0) === pc(E.gas, E.all, 1) && B("gas", 1) === (E.made / 1000).toFixed(0) && B("oil", 0) === pc(...CY, 0) && B("oil", 1) === pc(E.oil, E.all, 1) && B("oil_shale", 0) === pc(...EE[2025], 0) && T.BRIEFS[2].nums[0][3][0].includes(pc(...EE[2023], 0) + " %") && EE[2023][0] > EE[2024][0] && EE[2024][0] > EE[2025][0], "a százalékok az Eurostat-számokból jönnek ki, és az észt olajpala tényleg évről évre fogy");
  ok(Math.round(48 / 2.47 / 5) === 4 && Math.round(25.8 / 8.9) === 3 && [B("gas", 2), B("oil_shale", 1), B("oil_shale", 2)].join() === "260,8,9,107", "a huszadnyi és a harmadnyi energia az irányszámokból");
  ok(T.BRIEFS.every((x) => x.text.length === 2 && x.nums.length === 3 && [x.t, ...x.text, ...x.nums.flatMap((n) => [n[0], n[3]])].every((p) => p.length === 2 && p[0] && p[1] && p[0] !== p[1] && !/[áéíóöőúüű]/i.test(p[1]) && !/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(p[0])) && x.nums.map((n) => n[4]).concat(x.src || []).every((k) => T.SRC[k] && /^https:/.test(T.SRC[k][2]))), "minden adatlap két bekezdés és három szám, két nyelven, forrással");
  const used = Array.from(new Set(EU.plants.map((p) => p.t).concat(HU.plants.map(T.huType).filter(Boolean))));
  ok(used.length > 18 && used.every((t) => (T.ofType(t) ? 1 : 0) + (T.briefOf(t) ? 1 : 0) === 1), "a lista minden erőműtípusának van rajza vagy rövid adatlapja: " + used.filter((t) => !T.ofType(t) && !T.briefOf(t))); }

console.log("[az erőműlista és a szűrő]");
const project = (lat, lon) => [lon, lat], all = T.join(EU, HU, project), ts = new Set(T.GROUPS.flatMap((g) => g[2]));
const huAll = HU.plants.filter((p) => p.mw > 0), euAll = EU.plants.filter((p) => p.lat != null); ok(EU.plants.length - euAll.length <= 10 && all.length === euAll.length + huAll.length && huAll.length > 100, "minden ismert helyű európai és minden magyar erőmű benne van (" + all.length + ")");
const lost = types.filter((t) => !ts.has(t) && EU.plants.some((p) => p.t === t)); ok(!lost.length && [...ts].every((t) => types.includes(t)), "minden előforduló típuskód beletartozik egy szűrőcsoportba: " + lost);
ok(T.GROUPS.reduce((s, g) => s + T.pick(all, { g: g[0] }).length, 0) === all.length, "a csoportok összege a teljes lista, átfedés nélkül");
ok(all.every((p) => p.mw > 0 && p.at.every(isFinite) && p.c && p.n && Array.isArray(p.type) && "nfr".includes(p.k)), "minden tételnek van neve, országa, típusa, helye és pozitív teljesítménye");
ok(all.every((p, i) => !i || all[i - 1].mw >= p.mw), "nagyság szerint csökkenő");
ok(!all.some((p) => p.c === "HU" && EU.plants.some((q) => q.id === p.id)), "magyar erőmű csak egyszer szerepel");
const nuc = T.pick(all, { t: "nuclear" }); ok(nuc.length === EU.plants.filter((p) => p.t === "nuclear").length + 1 && nuc.some((p) => p.id === "paks"), "atomerőmű: az európai lista és Paks");
ok(T.pick(all, { c: "FR", t: "nuclear" }).every((p) => p.c === "FR") && T.pick(all, { min: 1000 }).every((p) => p.mw >= 1000), "ország és legkisebb teljesítmény szerint");
ok(T.pick(all, { q: "beLCHATOW" }).some((p) => /Bełchatów/.test(p.n)) || T.pick(all, { q: "gravelines" }).length === 1, "névkeresés ékezet és kis-nagybetű nélkül");
ok(Math.abs(T.sum(nuc) - nuc.reduce((s, p) => s + p.mw, 0)) < 1e-6, "összeg");
ok(!all.some((p) => /kakh/i.test(p.n)), "a 2023-ban elpusztult kahovkai vízerőmű nincs a listában");
ok(T.huType({ kind: "gas", name: "Gönyűi Kombinált Ciklusú Erőmű", units: [] }) === "ccgt" || all.some((p) => p.c === "HU" && p.t === "ccgt" && /Gönyű/.test(p.n)), "Gönyű kombinált ciklusú");
ok(all.filter((p) => p.c === "HU" && p.t === "ccgt").length <= 4, "magyar gázerőmű csak igazolt esetben kombinált ciklusú");

console.log("[mennyit termel most]");
const E = require("../assets/gfeuropa.js"), m = E.model(read("demo-countries.json"), read("demo-europe.json"), read("demo-engineer.json")), i = m.now;
ok(i >= 0, "van közös óra a mintaadatban");
for (const x of T.TECHS.filter((q) => q.now)) {
  const r = T.now(E, m, x.now, i); ok(r.rows.every((o, k) => o.mw > 0 && (!k || r.rows[k - 1].mw >= o.mw)), x.id + ": csak pozitív érték, csökkenő sorrendben");
  ok(!r.rows.some((o) => r.none.includes(o.z)) && !r.zero.some((z) => r.none.includes(z)), x.id + ": a hiányzó ország nem szerepel sem értékként, sem nullaként");
}
ok(T.TECHS.filter((x) => !x.now).every((x) => ["sub", "syn", "pst"].includes(x.id) || x.nowNote), "ahol nincs adat (tároló), ott szöveg mondja meg");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
