#!/usr/bin/env node
/* A kereső tárgymutatója (E86): assets/gfkeresolista.js. Minden a repóból jön, külső szolgáltatás nincs: a kész oldalak magyar és angol címe és
   szakaszcímei, a menü, a kérdésgyűjtemény (gfkerdeslista.js), a technológiák (gftech.js), az országok (gfeuropa.js) és a kézzel írt fogalmak
   (kereso.json). Az erőműveket a kereső a térkép adatfájljaiból (plants-eu.json, plants3.json) olvassa, azok itt nem szerepelnek.
   Futtatás a build_pages.py után:  node scripts/build_kereso.js [--check]
   Sor: [fajta, magyar, angol, cél, magyar alcím, angol alcím, kereső szavak]; fajta: f fogalom, o oldal, a ábra, k kérdés, t technológia, c ország. */
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), A = (f) => path.join(ROOT, "assets", f), read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'" };
const text = (h) => h.replace(/<small[\s\S]*?<\/small>/g, "").replace(/<[^>]+>/g, "").replace(/&([a-z#0-9]+);/g, (m, k) => ENT[k] || m).replace(/\s+/g, " ").trim();
/** Az oldal címe és alcíme a <title> alapján: „Cím – alcím | EuroPhase”. */
function title(html) { const t = text(/<title>([\s\S]*?)<\/title>/.exec(html)[1]).replace(/ \| EuroPhase$/, ""), i = t.indexOf(" – "); return i < 0 ? [t, ""] : [t.slice(0, i), t[i + 3].toUpperCase() + t.slice(i + 4)]; }
/** A szakaszok címei: a h-<szakasz> azonosítójú címsorok; a cél maga a szakasz. */
function heads(html) { const out = {}; for (const m of html.matchAll(/<h[123][^>]*\bid="h-([\w-]+)"[^>]*>([\s\S]*?)<\/h[123]>/g)) if (new RegExp('\\bid="' + m[1] + '"').test(html)) out[m[1]] = text(m[2]); return out; }
/** A menü céljai (a panelekben álló hivatkozások). */
function menu(html) { const out = {}; for (const m of html.matchAll(/<a class="mi[^"]*" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) out[m[1]] = text(m[2]); return out; }

function build() {
  const hand = JSON.parse(read("scripts/kereso.json")), T = require(A("gftech.js")), EU = require(A("gfeuropa.js")), Q = require(A("gfkerdeslista.js")), EUT = JSON.parse(read("plants-eu.json")).types, list = [], seen = new Set();
  const add = (kind, hu, en, href, subHu, subEn, keys) => { const id = kind + "|" + href + "|" + hu; if (!hu || !en || seen.has(id)) return; seen.add(id); list.push([kind, hu, en, href, subHu || "", subEn || "", keys || ""]); };
  hand.fogalmak.forEach((f) => add("f", f[0], f[1], f[5], f[2], f[3], f[4]));
  const files = fs.readdirSync(path.join(ROOT, "scripts/pages")).filter((f) => /^[a-z].*\.html$/.test(f)).sort(), name = {}, section = new Map();
  files.forEach((f) => {
    const hu = read(f), en = read("en/" + f), a = title(hu), b = title(en), P = (name[f] = f === "index.html" ? [["Európa most", "Az európai villamosenergia-rendszer állapota"], ["Europe now", "The state of the European electricity system"]] : [a, b]);
    if (f !== "technologia.html") add("o", P[0][0], P[1][0], f, P[0][1], P[1][1], hand.oldalak[f]);
    const H = heads(hu), E = heads(en);
    Object.keys(H).forEach((id) => { if (["technologia.html", "kerdesek.html"].includes(f) || id === "tovabb" || (f === "orszagok.html" && id !== "orszagtabla")) return; section.set(f + "#" + id, [H[id], E[id], f]); });
  });
  const mh = menu(read("index.html")), me = menu(read("en/index.html"));
  Object.keys(mh).filter((h) => /[?#]/.test(h)).forEach((h) => section.set(h, [mh[h], me[h], h.split(/[?#]/)[0]]));   // a menüben rövidebb, ismerős név áll
  const taken = new Set(hand.fogalmak.map((f) => f[0].toLowerCase()));
  section.forEach((v, h) => { const P = name[v[2]]; if (v[0] !== P[0][0] && !taken.has(v[0].toLowerCase())) add("a", v[0], v[1], h, P[0][0], P[1][0], hand.abrak[h]); });
  Object.keys(hand.abrak).forEach((h) => { if (!section.has(h)) throw new Error("kereso.json: nincs ilyen szakasz: " + h); });
  Q.forEach((q) => add("k", q.t[0], q.t[1], q.href, q.d[0], q.d[1], [hand.technologiak[(/\?t=(\w+)/.exec(q.href) || [])[1]], hand.kerdesek[q.id]].filter(Boolean).join(" ")));
  const WORK = ["Működés, mozgó rajz, 3D és villamos rajz", "How it works, animated drawing, 3D and electrical diagram"];
  T.TECHS.forEach((x) => add("t", x.t[0], x.t[1], "technologia.html?t=" + x.id, WORK[0], WORK[1], hand.technologiak[x.id]));
  T.TECHS.filter((x) => x.types && x.types.length && x.map !== false).forEach((x) => x.types.forEach((y) => { const k = EUT[y]; if (k) add("a", k.hu + ": telephelyek a térképen", k.en + ": sites on the map", "eromuvek.html?t=" + y, "Európa, 100 MW-tól", "Europe, from 100 MW", hand.technologiak[x.id]); }));
  T.BRIEFS.forEach((x) => add("t", x.t[0], x.t[1], "tudasbazis.html#adatlap-" + x.id, "Rövid adatlap", "Short fact sheet", ""));
  EU.COUNTRIES.forEach((z) => add("c", EU.name(z, false), EU.name(z, true), "orszagok.html?orszag=" + z, "Termelés, fogyasztás, ár, határáramlás", "Generation, demand, price, cross-border flow", z.replace(/_/g, " ").toLowerCase() + (hand.orszagok && hand.orszagok[z] ? " " + hand.orszagok[z] : "")));
  return list;
}
const out = () => "/* A kereső tárgymutatója: scripts/build_kereso.js építi, kézzel ne szerkeszd. */\n(function (root, L) { if (typeof module === \"object\" && module.exports) module.exports = L; else root.GFSearchList = L; })(typeof self !== \"undefined\" ? self : this, [\n" + build().map((x) => JSON.stringify(x)).join(",\n") + "\n]);\n";
module.exports = { build, out };
if (require.main === module) {
  const f = A("gfkeresolista.js"), s = out(), old = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
  if (process.argv.includes("--check")) { if (s !== old) { console.error("A kereső tárgymutatója elavult: node scripts/build_kereso.js"); process.exit(1); } console.log("A kereső tárgymutatója friss."); }
  else { if (s !== old) fs.writeFileSync(f, s); console.log("Kereső: " + build().length + " bejegyzés, " + Math.round(s.length / 1024) + " KB"); }
}
