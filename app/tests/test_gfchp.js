// Kapcsolt termelés kalkulátor: kézzel utánaszámolt értékek. Futtatás: node tests/test_gfchp.js
"use strict";
const assert = require("assert"), path = require("path");
global.window = global;
const G = require(path.join(__dirname, "../assets/gfchp.js"));
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log("  ok   " + m); };
const near = (a, b, e) => Math.abs(a - b) <= (e || 0.05);

const r = G.balance(100, 42, 46, G.REF_E, G.REF_H.hot);
ok(near(r.sep, 129.25, 0.01) && near(r.pes, 22.63, 0.01), "gázmotor: 42/0,53 + 46/0,92 = 129,25 MW; megtakarítás 22,6 %");
ok(near(r.loss, 12, 1e-9) && r.total === 88 && near(r.co2, 202 / 0.88), "veszteség, teljes hatásfok, CO2");
ok(G.balance(100, 53, 0, 53, 92).pes === 0 || near(G.balance(100, 53, 0, 53, 92).pes, 0, 1e-9), "referencia-hatásfokkal nincs megtakarítás");
ok(G.balance(100, 30, 30, 53, 92).pes < 0, "rosszabb a külön termelésnél: negatív");
ok(G.balance(100, 60, 50, 53, 92) === null && G.balance(0, 40, 40, 53, 92) === null && G.balance(100, 0, 0, 53, 92) === null, "érvénytelen bemenetre null");
const x = G.extraction(100, 30, 0.8);
ok(near(x.beta, 0.150, 0.001) && near(x.cop, 6.66, 0.02), "100 °C-os elvétel 30 °C-os kondenzátorral: kb. 0,15 MWh áram / MWh hő");
ok(G.extraction(150, 30, 0.8).beta > x.beta && G.extraction(30, 30, 0.8) === null, "melegebb elvétel több áramot visz; azonos hőmérsékletre null");
const p = G.heatPump(30, 80, 0.5);
ok(near(p.cop, 3.53, 0.01) && near(p.elPerHeat, 0.283, 0.001) && G.heatPump(80, 30, 0.5) === null, "hőszivattyú jósági száma");
ok(/10 %/.test(G.verdict(r)) && /100 %/.test(G.verdict(null)), "értékelő mondat");
const html = G.resultsHtml({ e: 42, h: 46, heat: "hot", tExt: 110, tCond: 30, tSrc: 35, tSup: 80 });
ok(!/NaN|undefined|Infinity/.test(html.main + html.ext + html.pump), "a kimenetben nincs NaN vagy undefined");
for (const q of G.PRESETS) ok(G.balance(100, q.e, q.h, G.REF_E, G.REF_H.hot).pes > 0, "példa: " + q.id);
// A projekt szóhasználati szabálya (test_site, test_spa): az energia nem „áram”. Itt böngésző nélkül is ellenőrizzük.
const src = require("fs").readFileSync(path.join(__dirname, "../assets/gfchp.js"), "utf8");
ok(!/villamos áram|áramtermel|áramfogyaszt|áramrendszer|áramot|áramár|áramimport|áramexport|áramigény|(^|[^\p{L}])áram($|[^\p{L}])/iu.test(src), "nincs „áram” az energia helyén");
console.log("\n" + n + " ellenőrzés rendben");
