// Az előnézet (/uj/) átirányító rétege: a főoldal adatfájljait olvassa, minden más hivatkozás marad (E01a).
// Futtatás:  node tests/test_preview_shim.js
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const source = fs.readFileSync(path.join(__dirname, "..", "scripts", "preview_shim.js"), "utf8");

function load(href, root, names) {
  const seen = [], listeners = {};
  const window = { location: { href }, fetch: (u, init) => { seen.push([typeof u === "string" ? u : u.url, init]); return "válasz"; },
    document: { baseURI: href, addEventListener: (type, fn) => { listeners[type] = fn; } } };
  vm.runInNewContext(source.replace("__ROOT__", root).replace("__NAMES__", JSON.stringify(names)), { window, URL, Request });
  return { window, seen, click: listeners.click };
}
const NAMES = ["data.json", "hist", "elemzesek"];
const top = load("https://europhase.eu/uj/index.html?lang=en#x", "./", NAMES), map = top.window.GFPreview.map;
assert.equal(map("data.json"), "https://europhase.eu/data.json");
assert.equal(map("data.json?t=1"), "https://europhase.eu/data.json?t=1");
assert.equal(map("hist/h/2026/12/price.json"), "https://europhase.eu/hist/h/2026/12/price.json");
for (const own of ["plants3.json", "assets/gf.js", "mydata.json", "europa.html", "https://pelda.hu/uj/data.json", "/data.json"]) assert.equal(map(own), own, own + " nem változik");
const sub = load("https://europhase.eu/uj/adatelemzesek/a.html", "../", NAMES).window.GFPreview.map;
assert.equal(sub("../data.json"), "https://europhase.eu/data.json");
assert.equal(sub("data.json"), "data.json", "az aloldal mappájában lévő azonos nevű fájl nem a főoldalé");

const init = { cache: "no-cache" };
assert.equal(top.window.fetch("data.json", init), "válasz");
assert.deepEqual(top.seen.pop(), ["https://europhase.eu/data.json", init], "a fetch beállításai megmaradnak");
top.window.fetch(new Request("https://europhase.eu/uj/hist/manifest.json"));
assert.equal(top.seen.pop()[0], "https://europhase.eu/hist/manifest.json");
top.window.fetch("plants3.json");
assert.equal(top.seen.pop()[0], "plants3.json");

const link = { href: "https://europhase.eu/uj/elemzesek/negativ-arak.html" };
top.click({ target: { closest: () => link } });
assert.equal(link.href, "https://europhase.eu/elemzesek/negativ-arak.html", "a közzétételkor készülő elemzésre mutató hivatkozás a főoldalra visz");
console.log("OK · előnézeti átirányítás: adatfájl, almappa, saját fájl, idegen cím, hivatkozás");
