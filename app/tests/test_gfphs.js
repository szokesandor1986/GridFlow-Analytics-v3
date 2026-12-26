// Szivattyús tározó (E15): a példagép fizikája (gftour-phs.js) független számítással, az üzemállapotok, és a két gépelrendezés térhatású rajza (gfiso-phs.js).
// Futtatás: node tests/test_gfphs.js
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + " (" + a + " helyett " + b + ")");
globalThis.GFI18n = { language: "hu" };
globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-phs.js"); const T = globalThis.GFTour, F = T.phsPhysics, C = T.PHS;

console.log("[a koncepció számpéldája]");
near(C.PT, 1000 * 9.81 * 100 * 400 * 0.9 / 1e6, 1e-9, "termelés"); near(C.PT, 353.2, 0.05, "353,2 MW"); near(C.PP, 445.9, 0.05, "szivattyúzás 445,9 MW"); near(100 * C.ROUND, 79.2, 1e-9, "körhatásfok");
near(C.OUT, 3924, 0.5, "3924 MWh"); near(C.HOURS, 11.1, 0.05, "11,1 óra"); near(C.OUT / C.IN, 0.792, 1e-9, "a visszaadott és a felvett energia aránya a körhatásfok"); near(C.OUT / C.PT, C.HOURS, 1e-9, "energia = teljesítmény · idő"); near(C.BAR, 39.24, 1e-9, "39,2 bar"); near(C.N, 333.3, 0.05, "fordulatszám");

console.log("[üzemállapotok]");
for (const v of ["rev", "tern"]) for (let P = -450; P <= 350; P += 10) {
  const p = F(P, v), tag = v + " " + P;
  ok(p.Qt >= 0 && p.Qp >= 0 && p.Qt <= 100 + 1e-9 && p.Qp <= 100 && Math.abs(p.net - (p.Qp - p.Qt)) < 1e-9, tag + ": a vízhozam 0 és 100 m³/s között, a nettó a kettő különbsége");
  near(p.P, p.Pt - p.Pp, 1e-9, tag + ": a hálózat a turbina és a szivattyú különbségét érzi"); near(p.P + p.miss, P, 1e-9, tag + ": ami nem teljesül, az a maradék");
  near(p.hydT - p.Pt + p.Pp - p.hydP, p.loss, 1e-9, tag + ": energiamérleg"); ok(p.loss >= 0, tag + ": a veszteség nem negatív");
  ok(p.mode !== "turbine" || p.Qt >= 40 - 1e-9, tag + ": a turbina nem megy 40 % alá"); ok(v === "tern" || p.mode !== "short", tag + ": hidraulikus rövidzár csak a háromgépes elrendezésben");
  ok((p.dir < 0) === (v === "rev" && p.mode === "pump"), tag + ": csak a reverzibilis gép vált forgásirányt");
}
ok(F(0, "rev").mode === "stop" && F(0, "tern").mode === "stop" && F(0, "rev").rpm === 0 && F(0, "rev").hours === null, "egyensúlyban áll, nincs kitalált idő");
ok(F(-200, "rev").mode === "stop" && Math.abs(F(-200, "rev").miss) === 200, "reverzibilis: 200 MW többletet nem tud pontosan felvenni"); { const s = F(-200, "tern"); ok(s.mode === "short" && Math.abs(s.miss) < 1e-9 && s.net > 0, "háromgépes: a 200 MW-ot hidraulikus rövidzárban pontosan felveszi, közben tölt"); near(s.Pt, 445.909 - 200, 0.001, "a turbina ennyit ad vissza"); }
ok(F(-450, "rev").mode === "pump" && F(-450, "tern").mode === "pump" && F(350, "rev").mode === "turbine", "a két vég mindkét elrendezésben szivattyúzás és termelés");

console.log("[jelenet]");
const S = T.scenes.phs; ok(S.variants.map((x) => x.id).join() === "rev,tern" && S.param.min === -450 && S.param.max === 350, "két elrendezés, a csúszka hiánytól többletig");
for (const variant of ["rev", "tern"]) { const st = S.steps({ v: 350, variant, i: 0 }), get = (id) => st.find((x) => x.id === id); ok(st.length === 9 && get("turbine").set === 350 && get("pump").set === -450 && get("control").set === -200, variant + ": a termelés, a szivattyúzás és a szabályozás lépése a hozzá tartozó értékre állít");
  ok(st.every((x) => x.set == null || (x.set >= S.param.min && x.set <= S.param.max)), variant + ": az ajánlott érték a csúszka határain belül"); }
ok(/79,2/.test(S.steps({ v: 0, variant: "rev" })[8].calc) && /63,1/.test(S.steps({ v: 0, variant: "rev" })[8].calc), "mérleg: 79,2 %, 50 €/MWh-ból legalább 63,1 €/MWh"); ok(/3924|3 924|3 924/.test(S.steps({ v: 0, variant: "rev" })[0].calc), "tárolt energia a lapon");
ok(/nyomócső vesztesége nincs benne/.test(S.src()), "a forrássor kimondja, hogy a nyomócső vesztesége nincs benne");

console.log("[térhatású rajz]");
const G = require("../assets/gfiso-phs.js"), seen = {};
for (const lang of ["hu", "en"]) { globalThis.GFI18n.language = lang; for (const [set, mode] of [["rev", "turbine"], ["rev", "pump"], ["tern", "turbine"], ["tern", "pump"], ["tern", "short"]]) {
  const s = G.scene(true, { set, mode }), P = set === "tern" ? G.partsTern : G.parts; ok(!/NaN|undefined|Infinity/.test(s), set + "/" + mode + ": érvényes koordináták"); ok(P.every((p) => s.includes('data-iso-part="' + p[0] + '"')), set + "/" + mode + ": minden megnevezett rész megvan"); ok(/data-iso-rotor/.test(s) && /data-iso-route="water"/.test(s) && /data-iso-route="energy"/.test(s), set + "/" + mode + ": forgó járókerék, víz és energia útja"); seen[set + mode] = s;
} }
ok(new Set(Object.values(seen)).size === 5, "az öt üzemállapot rajza különbözik"); ok(G.scene(true, { set: "rev", mode: "short" }) === G.scene(true, { set: "rev", mode: "turbine" }), "hidraulikus rövidzár a reverzibilis gépre nem kérhető");
ok((seen.revpump.match(/gfiso-rev"/g) || []).length > (seen.revturbine.match(/gfiso-rev"/g) || []).length, "szivattyúzáskor a reverzibilis gép fordítva forog"); ok(!/gfiso-current|gfiso-rev"/.test(G.scene(false)), "álló rajzon nincs mozgó elem");
ok(G.partsTern.length === G.parts.length && G.partsTern[2][1] !== G.parts[2][1] && G.partsTern.every((p) => p.slice(1).every((t) => t.length > 3 && !/\d/.test(t))), "a háromgépes elrendezésnek saját leírása van, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
