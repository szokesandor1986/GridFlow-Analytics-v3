// A többoldalas váz közös kódja (gf.js): horgony → oldal, átirányítás, a paraméterek megtartása, menü, kétnyelvű szövegek.
// Futtatás: node tests/test_oldalak.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
let n = 0, fail = 0;
function ok(c, m) { n++; if (!c) { fail++; console.log("  HIBA " + m); } }
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ": " + JSON.stringify(a) + " ≠ " + JSON.stringify(b));

function boot({ page = "", search = "", hash = "", saved = null } = {}) {
  const stub = () => ({ setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, addEventListener() {}, appendChild() {}, classList: { add() {}, toggle() {} }, style: { setProperty() {} }, querySelector() { return null; }, querySelectorAll() { return []; }, getBoundingClientRect() { return { height: 0 }; } });
  const went = [], listeners = {}, root = Object.assign(stub(), { getAttribute: k => (k === "data-gf-page" ? page : null) });
  const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Error, Intl, Promise, RegExp, setTimeout, clearTimeout, setInterval() {}, URLSearchParams, decodeURIComponent, encodeURIComponent,
    location: { search, hash, href: "https://europhase.eu/" + page + search + hash, replace: u => went.push(u) },
    localStorage: { getItem: () => saved, setItem() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, removeEventListener() {}, requestAnimationFrame() {}, fetch() { return Promise.reject(new Error("nincs hálózat")); } };
  ctx.document = Object.assign(stub(), { readyState: "loading", documentElement: root, body: stub(), head: stub(), getElementById() { return null; }, createElement: stub, addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); }, dispatchEvent() {} });
  ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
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

console.log("[menü]");
fs.readdirSync(path.join(ROOT, "scripts/pages")).filter(f => f[0] !== "_").forEach(f => {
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
