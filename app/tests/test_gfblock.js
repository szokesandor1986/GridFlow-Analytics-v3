// Elvi sémák (gfblock.js): szerkezet, kétnyelvűség, hivatkozások épsége, nincs kitalált szám, érvényes geometria.
const assert = require("assert");
globalThis.GFI18n = { language: "hu" };
const B = require("../assets/gfblock.js");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log("  ok  ", m); };

ok(JSON.stringify(B.ids) === JSON.stringify(["ccgt", "nuclear", "hydro", "wind", "solar", "sub", "battery"]), "mind a hét technológia megvan, a választó sorrendjében");

for (const id of B.ids) {
  const sc = B.schemes[id];
  console.log(id);
  const nodeIds = sc.nodes.map((x) => x.id);
  const flowIds = sc.flows.map((f) => f.id);
  ok(new Set(nodeIds).size === nodeIds.length, id + ": nincs ismétlődő csomópont-azonosító");
  ok(new Set(flowIds).size === flowIds.length, id + ": nincs ismétlődő folyamat-azonosító");
  ok(sc.steps.length >= 4, id + ": legalább négy magyarázó lépés");
  ok(sc.steps.every((s) => s.n.every((x) => nodeIds.includes(x)) && s.f.every((x) => flowIds.includes(x))), id + ": minden lépés létező elemekre és folyamatokra hivatkozik");
  ok(nodeIds.every((x) => sc.steps.some((s) => s.n.includes(x))), id + ": minden csomóponthoz tartozik magyarázó lépés");
  ok(sc.flows.every((f) => f.kind in B.kinds), id + ": minden folyamat ismert közegű");
  ok(sc.nodes.every((x) => x.bus || x.icon in B.icons), id + ": minden csomópont ikonja létezik");

  const pair = (p) => Array.isArray(p) && p.length === 2 && p.every((t) => typeof t === "string" && t.length > 1);
  ok(pair(sc.title) && pair(sc.intro) && pair(sc.note), id + ": a cím, a bevezető és a megjegyzés kétnyelvű");
  ok(sc.nodes.every((x) => pair(x.l)) && sc.steps.every((s) => pair(s.t) && pair(s.b)), id + ": minden felirat és lépés kétnyelvű");
  ok(sc.nodes.every((x) => x.l[0] !== x.l[1] || /^(BMS|Rotor|Inverter)$/.test(x.l[0])), id + ": a feliratok magyarul és angolul eltérnek (kivéve a közös szakszavakat)");
  ok(sc.steps.every((s) => s.b[0] !== s.b[1]), id + ": a magyar és az angol lépésleírás különbözik");
  ok(sc.steps.every((s) => !/\d/.test(s.b[0] + s.b[1] + s.t[0] + s.t[1])), id + ": a magyarázatokban nincs kitalált számadat");
  ok(sc.steps.every((s) => !/\báram(ot|ból|ra|nak|ú)?\b/i.test(s.b[0].replace(/(egyen|váltakozó) ?áram(ú)?|zárlati áram|túláram|terhelő- és zárlati áram|terhelőáram|egyenáramot|váltakozó áramot|váltakozó áram|egyenáram/gi, ""))), id + ": a magyar szöveg nem használja az „áram” szót energiára");

  for (const lang of ["hu", "en"]) {
    globalThis.GFI18n.language = lang;
    const svg = B.svg(id);
    ok(!/NaN|undefined|Infinity/.test(svg), id + "/" + lang + ": a rajzban nincs érvénytelen koordináta");
    ok(/^<svg[^>]*viewBox="\d+ \d+ \d+ \d+"/.test(svg) && svg.includes('role="group"'), id + "/" + lang + ": viewBox és csoport-szerep");
    ok((svg.match(/role="button"/g) || []).length === nodeIds.length, id + "/" + lang + ": csomópontonként egy gomb szerepű csoport");
    ok((svg.match(/tabindex="0"/g) || []).length === nodeIds.length, id + "/" + lang + ": csomópontonként egy billentyűzettel elérhető csoport");
    ok(nodeIds.every((x) => svg.includes('data-n="' + x + '"')) && flowIds.every((x) => svg.includes('data-f="' + x + '"')), id + "/" + lang + ": minden elem és folyamat megjelenik a rajzban");
    ok(B.svg(id) === svg, id + "/" + lang + ": ismételt kirajzolás ugyanazt adja");
    const legend = B.legendItems(id);
    ok(legend.length >= 1 && legend.every((l) => l.text.length >= 3 && /^#[0-9a-f]{6}$/i.test(l.color)), id + "/" + lang + ": a jelmagyarázat közegenként szöveges és színes");
  }
  globalThis.GFI18n.language = "hu";
  const hu = B.svg(id), en = (globalThis.GFI18n.language = "en", B.svg(id));
  globalThis.GFI18n.language = "hu";
  ok(hu !== en, id + ": az angol rajz felirata eltér a magyartól");
  const enOnly = (globalThis.GFI18n.language = "en", B.svg(id));
  globalThis.GFI18n.language = "hu";
  ok(!/[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/.test(enOnly.replace(/<text class="gfb-g"[^>]*>.*?<\/text>/g, "")), id + ": angolul a rajzban nincs magyar ékezetes betű");
}

// akkumulátor: töltésnél a kétirányú ágak iránya megfordul
globalThis.GFI18n.language = "hu";
const dis = B.svg("battery", { mode: "discharge", uid: "t" }), chg = B.svg("battery", { mode: "charge", uid: "t" });
ok(dis !== chg, "akkumulátor: töltés és kisütés eltérő rajzot ad");
const firstD = (s, f) => s.match(new RegExp('data-f="' + f + '"[^]*?<path class="gfb-pipe" d="([^"]+)"'))[1];
const pts = (d) => d.slice(1).split("L");
ok(JSON.stringify(pts(firstD(dis, "d1"))) === JSON.stringify(pts(firstD(chg, "d1")).reverse()), "akkumulátor: a DC ág útvonala töltéskor pontosan fordított");
ok(firstD(dis, "a2") !== firstD(chg, "a2"), "akkumulátor: a hálózati ág iránya is megfordul");
ok(B.schemes.battery.modes.length === 2, "akkumulátor: két működési mód");
ok(["hydro", "ccgt", "nuclear", "wind", "solar", "sub"].every((id) => !B.schemes[id].modes), "csak az akkumulátornak vannak működési módjai");

// az útvonal-szerkesztő: ismeretlen csomópont hibát ad, a pontok érvényesek
assert.throws(() => B.route(B.prepNodes(B.schemes.wind), ["nincs.l.5", "gen.l.5"]));
ok(true, "ismeretlen csomópontra hivatkozó útvonal hibát ad");
const nodes = B.prepNodes(B.schemes.wind);
const d = B.route(nodes, ["rotor.r.5", "gen.l.5"]);
ok(/^M[\d.]+ [\d.]+L[\d.]+ [\d.]+$/.test(d), "az útvonal érvényes M…L… szakasz: " + d);

// a CSS-ben a mozgás csak a (prefers-reduced-motion: no-preference) mögött fut
const css = require("fs").readFileSync(require("path").join(__dirname, "../assets/gfblock.css"), "utf8");
const anim = css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})+\s*\}/g, "");
const outside = anim.replace(/@media \(prefers-reduced-motion: no-preference\)\{(?:[^{}]*\{[^{}]*\})+\s*\}/g, "");
ok(!/animation\s*:/.test(outside), "a CSS-ben csak a no-preference blokkban van animáció");
ok(/@media \(prefers-reduced-motion: reduce\)/.test(css), "van álló kép a csökkentett mozgáshoz");

console.log("\n" + n + " ellenőrzés rendben");
