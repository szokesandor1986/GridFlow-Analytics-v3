// A többoldalas váz közös kódja (gf.js): horgony → oldal, átirányítás, a paraméterek megtartása, menü, kétnyelvű szövegek.
// Futtatás: node tests/test_oldalak.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
let n = 0, fail = 0;
function ok(c, m) { n++; if (!c) { fail++; console.log("  HIBA " + m); } }
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ": " + JSON.stringify(a) + " ≠ " + JSON.stringify(b));

function boot({ page = "", search = "", hash = "", saved = null, folder = "", script = null, preview = null } = {}) {
  const stub = () => ({ setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, addEventListener() {}, appendChild() {}, classList: { add() {}, toggle() {} }, style: { setProperty() {} }, querySelector() { return null; }, querySelectorAll() { return []; }, getBoundingClientRect() { return { height: 0 }; } });
  const went = [], listeners = {}, root = Object.assign(stub(), { getAttribute: k => (k === "data-gf-page" ? page : null) });
  const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Error, Intl, Promise, RegExp, setTimeout, clearTimeout, setInterval() {}, URLSearchParams, decodeURIComponent, encodeURIComponent,
    location: { search, hash, href: "https://europhase.eu/" + folder + page + search + hash, pathname: "/" + folder + page, replace: u => went.push(u) },
    localStorage: { getItem: () => saved, setItem() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, removeEventListener() {}, requestAnimationFrame() {}, fetch() { return Promise.reject(new Error("nincs hálózat")); } };
  ctx.document = Object.assign(stub(), { readyState: "loading", documentElement: root, body: stub(), head: stub(), getElementById() { return null; }, createElement: stub, addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); }, dispatchEvent() {} });
  if (script) ctx.document.currentScript = { src: script };
  if (preview) ctx.GFPreview = { names: preview };
  ctx.window = ctx; ctx.self = ctx; ctx.URL = URL; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "assets/gf.js"), "utf8"), ctx);
  return { GF: ctx.GF, went, listeners };
}

console.log("[horgony helye]");
const { GF } = boot({ page: "index.html" });
same(GF.place("gaz"), { page: "magyar-foldgaz.html", id: "gaz" }, "gaz");
same(GF.place("terkepek"), { page: "piac.html", id: "piac" }, "régi álnév");
ok(GF.place("nincs-ilyen") === null && GF.place("") === null, "ismeretlen horgony: null");
ok(GF.place("constructor") === null && GF.place("__proto__") === null && GF.place("toString") === null, "az objektum beépített nevei nem számítanak horgonynak");

console.log("[átirányítás betöltéskor]");
same(boot({ page: "index.html", hash: "#gaz" }).went, ["magyar-foldgaz.html#gaz"], "régi mélyhivatkozás");
same(boot({ page: "index.html", search: "?demo&zone=HU&cat=generation&lang=en", hash: "#historikus" }).went, ["adattar.html?demo&zone=HU&cat=generation&lang=en#adattar"], "a szűrők megmaradnak, az álnév feloldódik");
same(boot({ page: "magyar-foldgaz.html", hash: "#gaz" }).went, [], "a saját szakaszra nem irányít át");
same(boot({ page: "index.html", hash: "#europa-most" }).went, [], "a főoldal saját szakasza");
same(boot({ page: "index.html", hash: "#ismeretlen" }).went, [], "ismeretlen horgony: marad");
same(boot({ page: "", hash: "#gaz" }).went, [], "modul- és elemzésoldal nem irányít át (nincs data-gf-page)");
same(boot({ page: "index.html", hash: "#%E0%A4%A" }).went, [], "hibás kódolású horgony nem okoz hibát");

console.log("[paraméterek megtartása]");
same(GF.carry("piac.html", "?demo&lang=en&zone=HU"), "piac.html?demo&lang=en", "a demó és a nyelv megy tovább, a szűrő nem");
same(GF.carry("piac.html#europa", "?lang=hu"), "piac.html?lang=hu#europa", "horgonnyal");
same(GF.carry("eromuvek.html?p=1#eromuvek", "?demo=1"), "eromuvek.html?p=1&demo=1#eromuvek", "meglévő paraméterrel");
same(GF.carry("piac.html?lang=hu", "?lang=en"), "piac.html?lang=hu", "a hivatkozás saját nyelve erősebb");
same(GF.carry("../elemzesek.html", "?lang=en"), "../elemzesek.html?lang=en", "alkönyvtárból");
["https://example.com/a.html", "//example.com/a.html", "mailto:a@b.hu", "#gaz", "adat.csv", "data.json", "", null].forEach(h => same(GF.carry(h, "?demo&lang=en"), h, "változatlan"));
same(GF.carry("piac.html", ""), "piac.html", "paraméter nélkül változatlan");

console.log("[angol címek, E29]");
const SCRIPT = "https://europhase.eu/assets/gf.js", huPage = boot({ page: "piac.html", search: "?demo&zone=HU", hash: "#ar", script: SCRIPT }).GF, enPage = boot({ page: "piac.html", search: "?demo&zone=HU", hash: "#ar", folder: "en/", script: SCRIPT }).GF;
ok(huPage.lang() === "hu" && enPage.lang() === "en", "az /en/ alatti cím angol, a gyökérbeli magyar");
ok(boot({ page: "piac.html", folder: "en/", script: SCRIPT, saved: "hu" }).GF.lang() === "en" && boot({ page: "piac.html", folder: "en/", script: SCRIPT, search: "?lang=hu" }).GF.lang() === "hu", "az angol cím erősebb a mentettnél, a kért nyelv a címnél");
same([huPage.address("en"), huPage.address("hu")], ["https://europhase.eu/en/piac.html?demo&zone=HU#ar", "https://europhase.eu/piac.html?demo&zone=HU#ar"], "a lap címe a másik nyelven, a szűrővel és a horgonnyal");
same([enPage.address("en"), enPage.address("hu")], [huPage.address("en"), huPage.address("hu")], "az angol lapról is ugyanaz a kettő");
same(boot({ page: "index.html", search: "?lang=en&demo", script: SCRIPT }).GF.address("en"), "https://europhase.eu/en/index.html?demo", "a régi ?lang=en a cím része lesz");
same(boot({ page: "" }).GF.address("en"), null, "nem főoldalnak nincs angol címe");
same(enPage.carry("orszagok.html?orszag=AT#x", "?demo&zone=HU"), "orszagok.html?orszag=AT&demo#x", "főoldalról főoldalra a könyvtár adja a nyelvet");
same(enPage.carry("orszagok.html?lang=en", ""), "orszagok.html", "a fölösleges nyelvi jelző elmarad");
same(enPage.carry("../modszertan.html?lang=en#gaz", "?demo"), "https://europhase.eu/modszertan.html?demo&lang=en#gaz", "gyökérbeli lap: teljes cím és lang=en");
same(enPage.carry("adatelemzesek/nap-es-szel.html", ""), "https://europhase.eu/adatelemzesek/nap-es-szel.html?lang=en", "önálló elemzés angolul");
same(enPage.carry("https://europhase.eu/modszertan.html?demo&lang=en#gaz", "?demo"), "https://europhase.eu/modszertan.html?demo&lang=en#gaz", "ismételve nem változik");
same([huPage.carry("piac.html", "?demo"), huPage.carry("modszertan.html", "?demo")], ["piac.html?demo", "modszertan.html?demo"], "magyar lapról minden marad");
same([enPage.at("data.json"), huPage.at("assets/gfmap.js"), enPage.at("https://pelda.hu/a.js"), enPage.at("#ar")], ["https://europhase.eu/data.json", "https://europhase.eu/assets/gfmap.js", "https://pelda.hu/a.js", "#ar"], "az adat és a szkript a gyökérből jön");
const uj = boot({ page: "piac.html", folder: "uj/en/", script: "https://europhase.eu/uj/assets/gf.js", preview: ["data.json", "hist"] }).GF;
same([uj.at("data.json?1"), uj.at("hist/manifest.json"), uj.at("assets/a.js"), uj.address("hu")], ["https://europhase.eu/data.json?1", "https://europhase.eu/hist/manifest.json", "https://europhase.eu/uj/assets/a.js", "https://europhase.eu/uj/piac.html"], "előnézetben az adat a főoldalról, a többi az előnézetből");

console.log("[menü]");
// oldal -> a témája (a téma első oldala)
const TOPIC = { "index.html": "index.html", "magyarorszag.html": "index.html", "orszagok.html": "index.html", "orszagok-tablazat.html": "index.html", "egynap.html": "index.html", "eromuvek.html": "eromuvek.html", "magyar-eromuvek.html": "eromuvek.html", "piac.html": "piac.html", "magyar-piac.html": "piac.html",
  "stabilitas.html": "stabilitas.html", "gaz.html": "gaz.html", "gaz-halozat.html": "gaz.html", "magyar-foldgaz.html": "gaz.html", "elemzesek.html": "elemzesek.html", "magyar-elemzesek.html": "elemzesek.html", "tudasbazis.html": "tudasbazis.html", "egyensuly.html": "tudasbazis.html", "kerdesek.html": "tudasbazis.html",
  "magyar-idojaras.html": "index.html", "magyar-aszaly.html": "index.html", "magyar-halozat.html": "piac.html", "frekvencia.html": "stabilitas.html", "kiegyenlites.html": "stabilitas.html", "rampak.html": "stabilitas.html", "tarolas.html": "stabilitas.html", "magyar-evek.html": "elemzesek.html", "magyar-rendszerallapot.html": "index.html", "magyar-kiesesek.html": "eromuvek.html" };
fs.readdirSync(path.join(ROOT, "scripts/pages")).filter(f => /^[^_].*\.html$/.test(f)).forEach(f => {
  const m = /<nav class="mainnav" id="gf-menu"[^>]*>(.*?)<\/nav>/.exec(fs.readFileSync(path.join(ROOT, f), "utf8"));
  ok(m && m[1] === GF.menuHTML(f, ""), f + ": a kész oldal menüje azonos a gf.js menüjével");
  const on = m ? [...m[1].matchAll(/<a class="(\w+)[^"]*" href="([^"]*)"[^>]*? aria-current="(\w+)"/g)].map(x => x.slice(1)) : [];
  // a téma és a menüpont van kijelölve; az Adatok nem téma, a technológiai lapoknak nincs saját pontjuk (a katalógus van kijelölve). Az aszály, az országtáblázat és az
  // éves elemzés a második sorban van, a panelben nem; a két nyitónézet a telefonos menü tetején is.
  const start = ["index.html", "magyarorszag.html"].includes(f) ? [["mq", f, "page"]] : [], row = ["magyar-aszaly.html", "magyar-evek.html", "orszagok-tablazat.html"].includes(f);
  const want = f === "adatok.html" ? [] : f === "adattar.html" ? [["ma", f, "page"]] : f === "technologia.html" ? [["mt", "tudasbazis.html", "true"], ["mi", "tudasbazis.html", "true"]] : [...start, ["mt", TOPIC[f], "true"], ...(row ? [] : [["mi", f, "page"]])];
  same(on, want, f + ": a téma és az oldal menüpontja van kijelölve");
  // a második sor: a kész oldalé azonos a gf.js soraival, és az oldal a saját sorában is ki van jelölve
  const r = /<nav class="tp" id="tpNav"[^>]*>(.*?)<\/nav>/.exec(fs.readFileSync(path.join(ROOT, f), "utf8")), at = GF.spot(f, "");
  ok(r && r[1] === GF.rowHTML(at, f), f + ": a második sor azonos a gf.js sorával");
  ok(r && new RegExp('href="' + f.replace(".", "\\.") + '"[^>]*aria-current="page"').test(r[1]) || f === "technologia.html", f + ": az oldal a második sorban is ki van jelölve");
});
ok(/href="\.\.\/piac\.html"/.test(GF.menuHTML("elemzesek.html", "../")) && !/href="(?!\.\.\/)/.test(GF.menuHTML("elemzesek.html", "../")), "alkönyvtárból a menü a gyökérre mutat");
ok(!/aria-current/.test(GF.menuHTML("", "")), "ismeretlen oldalon nincs kijelölt menüpont");

console.log("[nyelv]");
ok(boot({ search: "?lang=en", saved: "hu" }).GF.lang() === "en" && boot({ saved: "en" }).GF.lang() === "en" && boot({ search: "?lang=xx" }).GF.lang() === "hu", "a cím nyelve erősebb a mentettnél, ismeretlen érték: magyar");
const el = (en, text) => { const a = { "data-en": en }; return { textContent: text, hasAttribute: k => k in a, getAttribute: k => (k in a ? a[k] : null), setAttribute: (k, v) => { a[k] = v; } }; };
const nodes = [el("Countries", "Országok"), el("Data", "Adatok")], scope = { querySelectorAll: () => nodes };
GF.texts(scope, "en"); same(nodes.map(x => x.textContent), ["Countries", "Data"], "angolra");
GF.texts(scope, "en"); GF.texts(scope, "hu"); same(nodes.map(x => x.textContent), ["Országok", "Adatok"], "vissza magyarra, ismételve is");

// ---- a cél az oldalból, a horgonyból és a jelentéses paraméterből áll össze (E55)
[["magyar-eromuvek.html", "chpHost", "tudasbazis", "magyar-eromuvek.html#chpHost"], ["magyar-eromuvek.html", "", "eromuvek", "magyar-eromuvek.html"], ["magyar-eromuvek.html", "plant-production", "eromuvek", "magyar-eromuvek.html#plant-production"],
  ["eromuvek.html", "villamos", "eromuvek", "eromuvek.html?nezet=semarajz#villamos"], ["tudasbazis.html", "polc-tar", "tudasbazis", "tudasbazis.html#polc-tar"], ["tudasbazis.html", "polc-ter", "tudasbazis", "tudasbazis.html"], ["adattar.html", "archive-browser", "adatok", "adattar.html"],
  ["piac.html", "ismeretlen", "piac", "piac.html"]].forEach(x => { const s = GF.spot(x[0], x[1]); same([s.topic, s.own], x.slice(2), x[0] + "#" + x[1] + ": a téma és a cél"); });
ok(GF.spot("nincs.html", "") === null, "ismeretlen oldalnak nincs helye a menüben");

// ---- az országok listája az Országok oldalon: a lista és az adatok állapota
const EU = require(path.join(ROOT, "assets/gfeuropa.js"));
same(GF.COUNTRIES.filter(c => c[3]).map(c => c[0]).sort(), EU.COUNTRIES.slice().sort(), "minden ország, amelynek oldala van, a listában is benne van");
ok(GF.COUNTRIES.every(c => !EU.NAMES[c[0]] || (EU.NAMES[c[0]][0] === c[1] && EU.NAMES[c[0]][1] === c[2])), "a lista ugyanazokat a neveket használja, mint a térkép");
{
  const T = ["2026-12-24T10:00:00Z", "2026-12-26T10:00:00Z", "2026-12-26T11:00:00Z", "2026-12-26T12:00:00Z"], now = Date.parse("2026-12-26T11:30:00Z");
  const C = { hourly_ts: T, zones: { AT: { load: { actual: [1, 2, null, null] }, generation: { gas: [null, null, 0, null] } }, FR: { load: { actual: [5, null, null, null] }, generation: { gas: [1, null, null, null] } }, DK_1: { load: { actual: [1, 1, 1, null] } }, PL: { load: { actual: [null, null, null, 7] } } } };
  const E = { ts: T, zones: { AT: [1, 1, 1, 1], DK_2: [null, -3, null, null] } }, st = GF.countryStates(C, E, now);
  same(st.AT, { s: "ok", miss: [] }, "ár, fogyasztás és termelés: rendben; a mért nulla is adat");
  same(st.FR, { s: "none", miss: ["price", "load", "gen"] }, "48 óránál régebbi érték nem számít adatnak");
  same(st.DK, { s: "part", miss: ["gen"] }, "több zónájú ország: a zónák együtt, a hiányzó termelés jelölve");
  ok(st.PL.s === "none", "a jövőbeli érték (előrejelzés) nem mért adat"); ok(st.TR.s === "none" && st.HU.s === "ok" && st.DE_LU.s === "none", "oldal nélküli és teljesen hiányzó ország: nincs adat");
}
console.log(fail ? `${fail} HIBA / ${n}` : `${n} ellenőrzés rendben.`);
process.exit(fail ? 1 : 0);
