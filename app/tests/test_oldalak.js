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
same(GF.place("gaz"), { page: "magyarorszag.html", id: "gaz" }, "gaz");
same(GF.place("terkepek"), { page: "piac.html", id: "piac" }, "régi álnév");
ok(GF.place("nincs-ilyen") === null && GF.place("") === null, "ismeretlen horgony: null");
ok(GF.place("constructor") === null && GF.place("__proto__") === null && GF.place("toString") === null, "az objektum beépített nevei nem számítanak horgonynak");

console.log("[átirányítás betöltéskor]");
same(boot({ page: "index.html", hash: "#gaz" }).went, ["magyarorszag.html#gaz"], "régi mélyhivatkozás");
same(boot({ page: "index.html", search: "?demo&zone=HU&cat=generation&lang=en", hash: "#historikus" }).went, ["adatok.html?demo&zone=HU&cat=generation&lang=en#adattar"], "a szűrők megmaradnak, az álnév feloldódik");
same(boot({ page: "magyarorszag.html", hash: "#gaz" }).went, [], "a saját szakaszra nem irányít át");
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
fs.readdirSync(path.join(ROOT, "scripts/pages")).filter(f => /^[^_].*\.html$/.test(f)).forEach(f => {
  const m = /<nav class="mainnav" id="gf-menu"[^>]*><ul>(.*?)<\/ul><\/nav>/.exec(fs.readFileSync(path.join(ROOT, f), "utf8"));
  ok(m && m[1] === GF.menuHTML(f, ""), f + ": a kész oldal menüje azonos a gf.js menüjével");
  // a technológiaoldalnak és a 24 órás lejátszásnak nincs menüpontja: ott a szülő van kijelölve, és egyik pont sem az aktuális oldal
  const own = { "technologia.html": "eromuvek", "egynap.html": "index" }[f]; ok(m && (m[1].match(/aria-current="page"/g) || []).length === (own ? 0 : 1), f + ": pontosan egy pont az aktuális oldal");
  if (own) ok(m && m[1].indexOf('href="' + own + '.html" aria-current="true"') > 0 && (m[1].match(/aria-current/g) || []).length === 1, f + ": a szülő menüpont van kijelölve");
});
ok(/href="\.\.\/piac\.html"/.test(GF.menuHTML("elemzesek.html", "../")), "alkönyvtárból a menü a gyökérre mutat");
ok(/href="orszagok\.html" aria-current="true"/.test(GF.menuHTML("magyarorszag.html", "")), "az almenü oldala a szülőt is jelöli");

console.log("[nyelv]");
ok(boot({ search: "?lang=en", saved: "hu" }).GF.lang() === "en" && boot({ saved: "en" }).GF.lang() === "en" && boot({ search: "?lang=xx" }).GF.lang() === "hu", "a cím nyelve erősebb a mentettnél, ismeretlen érték: magyar");
const el = (en, text) => { const a = { "data-en": en }; return { textContent: text, hasAttribute: k => k in a, getAttribute: k => (k in a ? a[k] : null), setAttribute: (k, v) => { a[k] = v; } }; };
const nodes = [el("Countries", "Országok"), el("Data", "Adatok")], scope = { querySelectorAll: () => nodes };
GF.texts(scope, "en"); same(nodes.map(x => x.textContent), ["Countries", "Data"], "angolra");
GF.texts(scope, "en"); GF.texts(scope, "hu"); same(nodes.map(x => x.textContent), ["Országok", "Adatok"], "vissza magyarra, ismételve is");
console.log(fail ? `${fail} HIBA / ${n}` : `${n} ellenőrzés rendben.`);
process.exit(fail ? 1 : 0);
