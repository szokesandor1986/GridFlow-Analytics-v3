// A fejezetek élén álló adatminőség-sor (GFQ.SEC_DATA) tesztje: létező fejezet, ismert címke, helyes szóhasználat.
// Futtatás: node tests/test_gfsecdata.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Error }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "assets/gfquality.js"), "utf8"), ctx);
const S = ctx.GFQ, Q = ctx.GFQ.Q, html = fs.readdirSync(path.join(ROOT, "scripts/pages")).filter(f => /^[^_].*\.html$/.test(f)).map(f => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
let n = 0, fail = 0;
function ok(c, m) { n++; if (!c) { fail++; console.log("  HIBA " + m); } }

console.log("[fejezet-adatsor]");
const ids = Object.keys(S.SEC_DATA);
ok(ids.length >= 6, "legalább hat fejezetnek van adatminőség-sora");
ids.forEach(id => {
  ok(new RegExp('<section id="' + id + '"[^>]*>\\s*<header class="sec-head">').test(html), id + ": valamelyik főoldalon van ilyen szakasz fejléccel");
  const rows = S.SEC_DATA[id];
  ok(rows.length >= 1 && rows.every(r => Q[r[0]] && Q[r[0]].id !== "missing"), id + ": minden címke a meglévő minőségi rendszerből való");
  ok(rows.every(r => typeof r[1] === "string" && r[1].length > 12 && r[1].length < 200), id + ": a szöveg értelmes hosszúságú");
  const h = S.secDataHTML(id, k => "<i>" + k + "</i>");
  ok(/class="sd-item"/.test(h) && /href="#modszertan"/.test(h), id + ": a sor tartalmazza a tételeket és a módszertani hivatkozást");
});
const i18n = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "assets/gfi18n.js"), "utf8"), { window: i18n, document: { readyState: "loading", addEventListener() {} }, location: { search: "?lang=en", href: "https://x/" }, localStorage: { getItem() { return "en"; }, setItem() {} }, URLSearchParams, URL, Intl, CustomEvent: class {} });
ids.forEach(id => S.SEC_DATA[id].forEach(r => ok(i18n.GFI18n.t(r[1]) !== r[1], id + ": van angol szövege: " + r[1])));
const all = JSON.stringify(S.SEC_DATA);
ok(!/villamos áram|áramtermel|áramrendszer|áramot term/i.test(all), "nincs „áram” az energia helyén");
ok(!/[<>]/.test(all.replace(/\\u003c/g, "")), "a szövegekben nincs HTML (a sor maga escape-el)");
ok(S.secDataHTML("nincsilyen", k => k) === "", "ismeretlen fejezetre üres a sor");
ok(/GFQ\.tagSections\(document\)/.test(fs.readFileSync(path.join(ROOT, "assets/gf.js"), "utf8")) && /<\/main>\s*<script>GF\.early\(\);<\/script>/.test(html), "a sor már az első megjelenés előtt felkerül (GF.early a lap értelmezése közben)");
console.log(fail ? `${fail} HIBA / ${n}` : `${n} ellenőrzés rendben.`);
process.exit(fail ? 1 : 0);
