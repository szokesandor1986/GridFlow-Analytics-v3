// Sűrített levegős tározó (E16): a példagép fizikája (gftour-caes.js) független számítással és a huntorfi erőmű közölt adataival, a példanap, és a két változat térhatású rajza (gfiso-caes.js).
// Futtatás: node tests/test_gfcaes.js
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + " (" + a + " helyett " + b + ")");
globalThis.GFI18n = { language: "hu" };
globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-caes.js"); const T = globalThis.GFTour, F = T.caesPhysics, C = T.CAES;

console.log("[a példagép a huntorfi erőmű közölt adataihoz képest]");
near(C.dia.PT, 321, 3, "321 MW kisütéskor"); near(C.dia.PC1, 60, 2, "a kompresszor 60 MW körül, tele kavernánál"); near(C.TD, 3, 0.1, "teljes teljesítményen kb. 3 óra"); near(C.MT / C.MC, 4, 0.2, "a kisütés légárama kb. négyszeres");
near(C.dia.GAS, 1.56, 0.03, "1 kWh-hoz 1,56 kWh földgáz"); ok(C.dia.EL > 0.65 && C.dia.EL < 0.83, "1 kWh-hoz 0,7–0,8 kWh villamos energia"); ok(1 / (C.dia.EL + C.dia.GAS) > 0.42 && 1 / (C.dia.EL + C.dia.GAS) < 0.46, "a kettő együtt a közölt 42 %-hoz közeli, azt kevéssel meghaladó");
ok(C.adi.EL > 1 / 0.74 && C.adi.EL < 1 / 0.63 && C.adi.GAS === 0, "hőtárolós változat: 63–74 % között, földgáz nélkül"); ok(C.adi.T - 273 > 250 && C.adi.T - 273 < 550, "a hőtároló hőmérséklete a svájci kísérlet 550 °C-a alatt");

console.log("[független számítás]");
{ const ex = (T1, r, cp, k) => cp * T1 * 0.89 * (1 - Math.pow(r, -(k - 1) / k)), wt = ex(763, 41.3 / 12.8, 1.148, 1.333), T2 = 763 - wt / 1.148, wl = ex(1218, 12.8 / 1.013, 1.148, 1.333);
  near(C.dia.PT, 417 * (wt + wl) * 0.985 / 1000, 1e-6, "a két turbinafokozat teljesítménye"); near(C.dia.QG, 417 * (1.06 * (763 - 313) + 1.148 * (1218 - T2)) / 1000, 1e-6, "a két égőtér hőteljesítménye"); near(C.dia.GAS, C.dia.QG / C.dia.PT, 1e-9, "földgáz kWh-nként");
  const co = (p, N, T1) => { const r = Math.pow(p / 1.013, 1 / N); let w = 0; for (let i = 0; i < N; i++) w += 1.005 * (i ? T1 : 288) * (Math.pow(r, 0.4 / 1.4) - 1) / 0.8; return 108 * w / 0.985 / 1000; };
  near(C.dia.PC1, co(66, 3, 308), 1e-6, "kompresszor tele kavernánál"); near(F(1, "dia").P, -co(48, 3, 308), 1e-6, "kompresszor üres kavernánál"); near(F(1, "adi").P, -co(48, 2, 308), 1e-6, "ugyanez hőtárolóval, két fokozatban");
  const M = 310000 * 18e5 / (1.4 * 287 * 313); near(C.M, M, 1, "a használható levegő tömege"); near(C.TC, M / 108 / 3600, 1e-9, "töltési idő"); near(C.TD, M / 417 / 3600, 1e-9, "kisütési idő");
  let e = 0; for (let i = 0; i < 2000; i++) e += co(48 + 18 * (i + 0.5) / 2000, 3, 308) * C.TC / 2000; near(C.dia.IN, e, 0.05, "a töltés villamos energiája a nyomás szerint összegezve"); near(C.dia.EL, e / (C.dia.PT * C.TD), 1e-3, "villamos energia kWh-nként"); near(C.dia.CO2, C.dia.GAS * 3.6 * 56.1 / 1000, 1e-6, "szén-dioxid: 56,1 kg/GJ"); }
ok(C.adi.QOUT < C.adi.QIN && C.adi.QOUT > 0.7 * C.adi.QIN, "a hőtárolóból kevesebb hő jön ki, mint amennyi bement"); ok(C.adi.PT > 0.45 * C.dia.PT && C.adi.PT < 0.6 * C.dia.PT, "ugyanaz a levegő tüzelés nélkül nagyjából fele teljesítményt ad"); ok(C.COLD < -100, "melegítés nélkül a táguló levegő −100 °C alá hűlne");

console.log("[a példanap]");
for (const v of ["dia", "adi"]) { let last = null; for (let h = 0; h <= 24; h += 0.25) {
  const p = F(h, v), tag = v + " " + h; ok(p.p >= 48 - 1e-9 && p.p <= 66 + 1e-9 && p.soc >= 0 && p.soc <= 1, tag + ": a nyomás a határok között"); ok((p.mode === "charge") === (p.P < 0) && (p.mode === "run") === (p.P > 0), tag + ": előjel");
  ok(p.mode === "run" || p.gas === 0, tag + ": földgáz csak kisütéskor"); ok(v === "dia" || p.gas === 0, tag + ": a hőtárolós változat sosem éget földgázt"); ok(!(p.mc && p.mt), tag + ": egyszerre nem tölt és nem süt ki");
  if (last) ok(last.mode === "charge" ? p.p >= last.p : last.mode === "run" ? p.p <= last.p : true, tag + ": töltéskor nő, kisütéskor csökken a nyomás"); last = p; } }
ok(F(0, "dia").mode === "stop" && F(24, "dia").mode === "stop" && F(6, "dia").mode === "charge" && F(19, "dia").mode === "run", "éjfélkor áll, reggel tölt, este kisüt"); near(F(15, "dia").p, 66, 1e-9, "délután tele"); near(F(24, "dia").p, 48, 1e-9, "éjfélre kiürül"); near(F(0, "dia").p, F(24, "dia").p, 1e-9, "a nap körbeér");

console.log("[jelenet]");
const S = T.scenes.caes; ok(S.variants.map((x) => x.id).join() === "dia,adi" && S.param.min === 0 && S.param.max === 24, "két változat, a csúszka egy nap"); ok(S.param.fmt(18.5).startsWith("18:30") && S.param.fmt(24).startsWith("24:00"), "a csúszka órát ír ki");
for (const lang of ["hu", "en"]) { globalThis.GFI18n.language = lang; for (const variant of ["dia", "adi"]) { const st = S.steps({ v: 19, variant, i: 0 }), all = st.map((x) => x.title + x.text + x.calc).join(" "); ok(st.length === 9 && new Set(st.map((x) => x.title)).size === 9 && st.every((x) => S.cam[x.cam]), lang + " " + variant + ": kilenc különböző lépés, létező kamera");
  ok(st.every((x) => x.set == null || (F(x.set, variant).mode === (x.want || F(x.set, variant).mode))), lang + " " + variant + ": az ajánlott óra a mondanivalóhoz illik"); ok(!/NaN|undefined|Infinity/.test(all + S.svg() + S.insets.map((i) => i.html({ v: 19, variant })).join("")), lang + " " + variant + ": nincs hibás érték");
  const end = st[8].text + st[8].calc; if (variant === "dia") ok(!/(körhatásfok|round-trip efficiency)[^.]*\d/i.test(end) && /(földgáz|natural gas)/.test(end), lang + ": a földgázos változatnál nincs egyetlen körhatásfok, a két bemenő energia külön áll"); else ok(/(körhatásfok|round-trip)/i.test(end) && /69/.test(end), lang + ": a hőtárolós változatnak van körhatásfoka"); } }
globalThis.GFI18n.language = "hu"; ok(/nem egy konkrét erőmű/i.test(S.src()) && /Huntorf/i.test(S.src()), "a forrássor megnevezi a kiindulást, és kimondja, hogy ez példagép");
for (const [lang, w] of [["hu", "áll"], ["en", "still"]]) { globalThis.GFI18n.language = lang; ok(S.steps({ v: 0, variant: "dia" })[4].calc.includes(w), lang + ": éjfélkor a lap is azt írja, hogy áll"); }

console.log("[térhatású rajz]");
const G = require("../assets/gfiso-caes.js"), seen = {};
for (const lang of ["hu", "en"]) { globalThis.GFI18n.language = lang; for (const set of ["dia", "adi"]) for (const mode of ["charge", "run"]) {
  const s = G.scene(true, { set, mode }), P = set === "adi" ? G.partsAdi : G.parts, tag = lang + " " + set + "/" + mode; ok(!/NaN|undefined|Infinity/.test(s), tag + ": érvényes koordináták"); ok(P.every((p) => s.includes('data-iso-part="' + p[0] + '"')), tag + ": minden megnevezett rész megvan"); ok(/data-iso-rotor/.test(s) && /data-iso-route="air"/.test(s) && /data-iso-route="energy"/.test(s), tag + ": forgó gép, levegő és energia útja");
  ok(/gfiso-flame/.test(s) === (set === "dia" && mode === "run"), tag + ": láng csak a földgázos változat kisütésekor"); seen[set + mode] = s; } }
ok(new Set(Object.values(seen)).size === 4, "a négy üzemállapot rajza különbözik"); ok(!/gfiso-current|gfiso-flame/.test(G.scene(false)), "álló rajzon nincs mozgó elem"); ok(G.partsAdi.length === G.parts.length && G.parts.concat(G.partsAdi).every((p) => p.slice(1).every((t) => t.length > 3 && !/\d/.test(t))), "a részek leírásában nincs kitalált szám");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
