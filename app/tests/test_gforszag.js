// Az országoldal számai (assets/gforszag.js) böngésző nélkül: melyik óra látszik, energiamérleg, hiányos országok, határáramlás, lefedettség, tengely, térképkivágás.
"use strict";
const M = require("../assets/gfeumap.js"), EU = require("../assets/gfeuropa.js"), G = require("../assets/gforszag.js");
let n = 0;
const check = (c, m) => { n++; if (!c) { console.error("HIBA:", m); process.exitCode = 1; } };
const near = (a, b, m) => check(typeof a === "number" && Math.abs(a - b) < 1e-6, m + " (" + a + " / " + b + ")");
const iso = (h) => new Date(Date.UTC(2026, 11, 20, h)).toISOString().replace(".000Z", "Z");
const H = 60, NOW = 57, ts = Array.from({ length: H }, (_, i) => iso(i)), row = (k, v, from) => ts.map((_, i) => (i <= k && i >= (from || 0) ? (typeof v === "function" ? v(i) : v) : null));

const C = {
  hourly_ts: ts, names: {}, co2: { factors: { nuclear: 12, gas: 490, coal: 820, solar: 48, wind: 11, bio: 230, hydro: 24, other: 700 } },
  zones: {
    AT: { generation: { hydro: row(NOW, 3000), gas: row(NOW, 1000), solar: row(NOW, -10), wind: row(NOW, 0) }, load: { actual: row(NOW, 5000) } },           // importál, a naperőmű éjjel fogyaszt
    FR: { generation: { nuclear: row(NOW, 40000), hydro: row(NOW, -500), wind: row(NOW, 5000) }, load: { actual: row(NOW + 1, 42000) } },                      // exportál, szivattyúz
    DK: { generation: {}, load: { actual: row(NOW, 3500, NOW - 9) } },                                                                                         // csak fogyasztás, abból is 10 óra
    IE: { generation: { gas: row(NOW, 2000), wind: row(NOW, 1000) }, load: { actual: row(NOW - 40, 4000) } },                                                  // a fogyasztás 40 órája elakadt
    RS: { generation: { coal: row(NOW - 30, 2500) }, load: { actual: row(NOW - 30, 3000) } },                                                                  // minden 30 órája áll
    NO: { generation: { hydro: row(NOW, 9000) }, load: { actual: row(NOW, 8000) } }, NO_1: { generation: { hydro: row(NOW, 9000) }, load: { actual: row(NOW, 8000) } },
    DE_LU: { generation: { coal: row(NOW, 60000) }, load: { actual: row(NOW, 60000) } }
  }
};
const E = {
  ts, names: {}, flow_ts: ts, zones: { AT: row(H, 80), NO_1: row(H, 10), NO_2: row(H, 30), UA: row(H, 130) },
  flows: [{ a: "AT", b: "HU", mw: row(NOW - 1, 400) }, { a: "CZ", b: "AT", mw: row(NOW - 1, 900) }, { a: "AT", b: "IT_NORD", mw: row(NOW - 1, 100) }, { a: "DE_LU", b: "NO", mw: row(NOW, -700) }, { a: "NO", b: "SE", mw: row(NOW, 200) }, { a: "UA", b: "HU", mw: row(NOW, 250) }]
};
const m = EU.model(C, E, null), v = (z) => G.view(m, z), balance = (z) => { const b = G.bands(v(z)), s = (a) => a.reduce((x, o) => x + (o.mw || 0), 0); return [s(b.left), s(b.right), b]; };
check(m.now === NOW, "az európai „most” (" + m.now + ")");

// ---- importáló ország
{
  const a = v("AT"); check(a.i === NOW && a.late === 0, "Ausztria: az utolsó óra, amelyre termelés és fogyasztás is van");
  near(a.gen, 4000, "a naperőmű éjszakai önfogyasztása termelésként 0 (a gfeuropa.js közös szabálya)"); near(a.net, 1000, "nettó import = fogyasztás − termelés"); near(a.own, 0, "nincs szivattyúzás");
  check(a.sources.map((x) => x.f).join() === "hydro,gas", "források nagyság szerint, a nulla és a negatív nem kap sávot (" + a.sources.map((x) => x.f) + ")");
  const [l, r, b] = balance("AT"); near(l, r, "az energiaút két oldala egyenlő"); near(b.total, 5000, "a rajz léptéke az összes átvitt teljesítmény");
  check(b.left[b.left.length - 1].id === "import" && b.right.map((x) => x.id).join() === "load", "import a bal, fogyasztás a jobb oldalon");
  check(a.borders.i === NOW - 1 && a.borders.got === 3 && a.borders.all === 3, "a később érkező határadatból a legutóbbi teljes óra");
  check(a.borders.in.map((x) => x.z + x.mw).join() === "CZ900" && a.borders.out.map((x) => x.z + x.mw).join() === "HU400,IT100", "áramlási irányok; az olasz árzóna Olaszországként (" + JSON.stringify(a.borders) + ")");
  check(a.cover.every((c) => c.id !== "gen" || (c.n === 24 && c.of === 24)), "teljes termelési sor: 24 / 24"); near(a.peak, 5000, "az elmúlt nap csúcsa");
  check(a.price.lo === 80 && a.price.hi === 80, "ár");
}
// ---- exportáló ország, szivattyúzással
{
  const a = v("FR"), [l, r, b] = balance("FR"); check(a.i === NOW, "Franciaország: a fogyasztás egy órával előbbre jár, a közös óra számít");
  near(a.gen, 44500, "termelés a szivattyúzás levonása után"); near(a.net, -2500, "többlet"); near(l, r, "a két oldal egyenlő"); check(b.right.map((x) => x.id).join() === "load,export,own", "fogyasztás, nettó export, szivattyúzás"); near(a.total, 45000, "a részarány alapja a tényleges termelés");
  check(a.price === null && a.borders.all === 0, "ahol nincs ár vagy figyelt határ, ott hiány, nem nulla");
}
// ---- hiányos országok
{
  const d = v("DK"), b = G.bands(d); check(d.gen === null && d.net === null && d.co2 === null && d.share === null && d.sources.length === 0, "Dánia: termelés nélkül sem egyenleg, sem arány, sem CO₂");
  check(b.left.length === 1 && b.left[0].mw === null && b.right.length === 1 && b.right[0].mw === 3500, "Dánia: a termelés oldala hiányként jelölt, nem üres");
  const c = Object.fromEntries(d.cover.map((x) => [x.id, x])); check(c.gen.n === 0 && c.gen.last === -1 && c.load.n === 10 && c.load.of === 24, "Dánia: a lefedettség óraszáma (" + JSON.stringify(c.load) + ")");
  check(d.day.load.filter((x) => x == null).length === 14 && d.day.hours.length === 24, "a hiányzó órák helye megmarad");
}
{
  const i = v("IE"), c = i.cover.find((x) => x.id === "load"); check(i.i === NOW && i.gen === 3000 && i.load === null && i.net === null, "Írország: az elakadt fogyasztás miatt nem áll vissza az oldal 40 órával");
  check(c.n === 0 && c.last === NOW - 40, "Írország: látszik, mikor jött utoljára"); const b = G.bands(i); check(b.right[0].mw === null && b.total === 3000, "Írország: a fogyasztás oldala hiányként jelölt");
}
{ const r = v("RS"); check(r.i === NOW - 30 && r.late === 30 && r.net === 500, "Szerbia: az utolsó közölt óra, a késés kiírható"); }
{
  const u = v("UA"), b = G.bands(u); check(u.i === -1 && u.at === NOW && u.gen === null && u.load === null && b.total === 0, "Ukrajna: órás adat nélkül nincs energiaút"); check(u.price.lo === 130 && u.borders.out[0].z === "HU", "Ukrajna: az ár és az áramlás mégis látszik");
  const g = v("GB"); check(g.price === null && g.borders.got === 0 && g.day.load.every((x) => x === null), "Egyesült Királyság: minden hiányzik, hiba nélkül");
}
// ---- árzónákra bontott ország
{ const o = v("NO"), z = v("NO_1"); check(o.price.lo === 10 && o.price.hi === 30 && o.price.n === 2, "Norvégia: az árzónák legkisebb és legnagyobb ára"); check(o.borders.in.length === 0 && o.borders.out.map((x) => x.z + x.mw).join() === "DE_LU700,SE200", "Norvégia: a német–norvég kábel iránya"); check(z.price.n === 1 && z.gen === 9000, "NO1 saját adata"); }
// ---- adat nélkül, minden zónára
{
  const e = EU.model(null, null, null);
  Object.keys(EU.NAMES).filter(G.known).forEach((z) => { let ok = true; try { const a = G.view(e, z), b = G.view(m, z); G.bands(a); G.bands(b); ok = a.gen === null && a.load === null && a.price === null; } catch (x) { ok = false; } check(ok, z + ": adatfájl nélkül sincs hiba, és nincs kitalált szám"); });
  check(G.known("AT") && !G.known("XX") && !G.known("") && !G.known("__proto__") && !G.known("toString") && G.known(G.DEFAULT), "ismeretlen kód nem nyit oldalt");
}
// ---- tengely és térképkivágás
[[3, 3], [999, 1000], [5089, 6000], [61000, 80000], [8.2, 10]].forEach(([x, top]) => { const s = G.scale(x); check(s.top === top && s.top >= x && s.top / s.step >= 2.9 && s.top / s.step <= 5.01, "tengely " + x + " → " + s.top + " / " + s.step); });
Object.keys(M.shapes).forEach((z) => { const f = EU.frame([M.shapes[z]], 1.4); check(f.every(isFinite) && f[2] > 0 && Math.abs(f[2] / f[3] - 1.4) < 1e-6, z + ": érvényes kivágás"); });
{ const f = EU.frame(["M0 0L1000 0L1000 1000L0 1000ZM9000 9000L9100 9000L9100 9100Z"], 1); check(f[2] < 130, "a távoli sziget nem kicsinyíti le az országot (" + f[2] + ")"); }
Object.keys(EU.SPLIT).forEach((c) => { const all = EU.frame(EU.SPLIT[c].map((z) => M.shapes[z]), 1.4), inside = (z) => { const f = EU.frame([M.shapes[z]], 1.4), x = f[0] + f[2] / 2, y = f[1] + f[3] / 2; return x > all[0] && y > all[1] && x < all[0] + all[2] && y < all[1] + all[3]; }; check(EU.SPLIT[c].every(inside), c + ": több árzónánál mindegyik zóna a képen van"); });

console.log(process.exitCode ? "HIBA" : "MINDEN OK · " + n + " ellenőrzés");
