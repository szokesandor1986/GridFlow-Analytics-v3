// A nyitótérkép jobb oldali panelje (assets/gfeupanel.js) böngésző nélkül: a számok a modellből, kézzel kiszámolható mintán; hiány, nulla, kijelölt ország, határ és vezeték.
"use strict";
const P = require("../assets/gfeupanel.js"), G = require("../assets/gfeuropa.js"), S = require("../assets/gfstate.js");
let n = 0;
const check = (c, m) => { n++; if (!c) { console.error("HIBA:", m); process.exitCode = 1; } }, near = (a, b, m, e) => check(typeof a === "number" && Math.abs(a - b) < (e || 1e-6), m + " (" + a + " / " + b + ")");
// 60 óra 2027. január 1. 00 UTC-től; a termelés a 36. óráig, a határadat a 34.-ig, az ár végig
const N = 60, NOW = 36, FLOW = 34, ts = Array.from({ length: N }, (_, h) => new Date(Date.UTC(2027, 0, 1, h)).toISOString().replace(".000Z", "Z")), till = (k, v) => Array.from({ length: N }, (_, i) => (i > k ? null : typeof v === "function" ? v(i) : v)), sun = (i) => (i % 24 >= 7 && i % 24 <= 14 ? 3000 : 0);
const C = { hourly_ts: ts, zones: {
  FR: { generation: { nuclear: till(NOW, 40000), wind: till(NOW, 5000), solar: till(NOW, sun) }, load: { actual: till(NOW, 50000) } },
  PL: { generation: { coal: till(NOW, 12000), gas: till(NOW, 2000), wind: till(NOW, 1000) }, load: { actual: till(NOW, 16000) } },
  BE: { generation: { gas: till(NOW, 4000), wind: till(NOW, (i) => (i === NOW ? null : 500)) }, load: { actual: till(NOW, 9000) } },
  NO_1: { generation: { hydro: till(NOW, 3000) } }, NO_2: { generation: { hydro: till(NOW, 7000) } }, NO_3: { generation: { hydro: till(NOW, 1000) } }, NO_4: { generation: { hydro: till(NOW, 1000) } }, NO_5: { generation: { hydro: till(NOW, 1000) } } } };
const E = { ts, flow_ts: ts, zones: { FR: till(N, (i) => 50 + i), PL: till(N, 90), BE: till(N, -5), HU: till(N, (i) => 100 + 10 * (i % 24)), NO_1: till(N, 20), NO_2: till(N, 200) },
  flows: [{ a: "BE", b: "FR", mw: till(FLOW, (i) => (i < 30 ? 800 : -2500)) }, { a: "DE_LU", b: "FR", mw: till(FLOW, 1000) }, { a: "DE_LU", b: "PL", mw: till(FLOW, 1500) }, { a: "PL", b: "SK", mw: till(FLOW, 400) }] };
const at = Date.parse(ts[41]) + 20 * 6e4, m = G.model(C, E, null, at);
check(m.now === NOW && m.flowNow === FLOW, "a mintában a termelés a 36., a határadat a 34. óráig friss (" + m.now + ", " + m.flowNow + ")");
check(m.priceNow === 41, "az ár rétege a most érvényes órán áll, nem a termelés órájáén (" + m.priceNow + ")");
{ const E2 = JSON.parse(JSON.stringify(E)); ["PL", "BE", "HU"].forEach((z) => { E2.zones[z][41] = null; }); check(G.model(C, E2, null, at).priceNow === 40, "ha az óra árainak nincs meg a 80 %-a, a legutóbbi teljes óra az ár órája"); }

// ---- termelés
{ const M = P.mix(G, m, NOW), by = {}; M.rows.forEach((r) => { by[r.f] = r.mw; }); near(by.nuclear, 40000, "atom"); near(by.hydro, 13000, "víz: Norvégia az árzónáiból"); near(by.wind, 6000, "szél a két közlőtől"); near(by.solar, 3000, "nap");
  check(M.rows.every((r, k) => !k || M.rows[k - 1].mw >= r.mw), "nagyság szerint"); near(M.all, 40000 + 13000 + 6000 + 3000 + 12000 + 2000, "összesen"); near(M.all, G.totals(m, NOW).gen, "ugyanannyi, mint a fő szám"); near(M.green, 100 * 22000 / 76000, "megújuló arány"); check(M.n === 3, "Belgium szele hiányzik, ezért az egész órája kimarad, nem nullával számol"); check(P.mix(G, m, NOW + 1) === null, "termelés nélküli órára nincs összetétel"); }
{ const cap = { data: { FR: { wind: [20000, 2024], solar: [12000, 2024] }, PL: { wind: [10000, 2024] }, BE: { wind: [5000, 2024] }, ES: { wind: [30000, 2024] } } }, U = P.use(G, m, NOW, "wind", cap, null); near(U.pct, 100 * 6000 / 30000, "kihasználtság: csak akinek a termelése és a kapacitása is megvan"); check(U.n === 2 && P.use(G, m, NOW, "solar", null, null) === null, "a közlők száma; kapacitás nélkül nincs érték"); }
// ---- ár
{ const Q = P.prices(G, m, 41); check(Q.hi[0].z === "HU" && Q.hi[0].v === 270 && Q.hi[1].z === "NO_2" && Q.lo[0].z === "BE", "legdrágább és legolcsóbb árzóna"); near(Q.gap, 275, "különbség"); check(Q.neg.length === 1 && Q.neg[0].z === "BE" && Q.all.length === 6, "negatív árú zóna"); check(P.prices(G, { price: {}, ts }, 3) === null, "ár nélkül nincs érték"); }
{ const D = P.today(G, m, "HU", 41); check(D.v.length === 24 && ts[D.v[0].i] === "2027-01-01T23:00:00Z", "a nap budapesti éjféltől éjfélig tart"); check(D.lo.v === 100 && D.hi.v === 330, "a nap legolcsóbb és legdrágább órája"); }
// ---- áramlás
{ const T = P.trade(G, m, FLOW); check(T.into.map((x) => x.z + x.v).join() === "BE2500,PL1100,SK400" && T.out.map((x) => x.z + x.v).join() === "DE_LU2500,FR1500", "nettó kivitel és behozatal (" + JSON.stringify(T) + ")"); const E2 = JSON.parse(JSON.stringify(E)); E2.flows[1].mw[FLOW] = null; const q = P.trade(G, G.model(C, E2, null, at), FLOW); check(!q.out.concat(q.into).some((x) => x.z === "FR" || x.z === "DE_LU"), "akinek egy határa hiányzik, nem kerül a sorrendbe"); }
{ const L = P.link(m, "BE-FR"); check(L.a === "BE" && L.v[0].v === 800 && L.v[L.v.length - 1].v === -2500 && L.v[L.v.length - 1].i === FLOW, "egy határ órái előjellel"); check(P.link(m, "XX-YY") === null, "ismeretlen határ"); }
// ---- erőművek
const list = [{ n: "A", mw: 6000, c: "UA", g: "nuclear", k: "n", s: "offline" }, { n: "B", mw: 5000, c: "FR", g: "nuclear", k: "n" }, { n: "C", mw: 900, c: "LU", g: "hydro", k: "r" }, { n: "D", mw: 800, c: "DE", g: "gas", k: "f" }, { n: "E", mw: 300, c: "DE", g: "gas", k: "f" }];
{ const Q = P.plants(list), D = P.plants(list, "DE_LU"); check(Q.n === 5 && Q.mw === 13000 && Q.countries === 3 && Q.by[0].g === "nuclear" && Q.by[0].mw === 11000 && Q.stop === 6000 && Q.top[0].n === "A", "darab, teljesítmény, megoszlás, országok"); check(D.n === 3 && D.mw === 2000 && D.by[1].g === "hydro", "Németország és Luxemburg együtt"); }
// ---- hálózat: a nyomvonal hossza a vetületből visszaszámolva
{ const g = require("../assets/gfeugrid.js"), K = P.km(G, g); check(K["400"] > 100000 && K["400"] < 200000 && K["220"] > 90000 && K["750"] < 40000, "a nyomvonalak hossza hihető (" + Object.keys(K).map((k) => k + ": " + Math.round(K[k])).join(", ") + ")"); }

// ---- a panel szövege: hiány, nulla, nyelv, vissza gomb
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"), plain = (h) => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;|\u00a0/g, " ").replace(/\s+/g, " "), base = { EU: G, m, i: NOW, ready: true, en: false, esc, href: (z) => "orszagok.html?orszag=" + z, link: (h) => h, list, net: null, cap: null };
globalThis.GFState = S;
["plants", "flow", "price", "gen", "co2"].forEach((layer) => [false, true].forEach((en) => ["", "FR", "NO", "NO_2", "BE", "HU", "AL"].forEach((z) => { const h = P.html(Object.assign({}, base, { layer, en, z: z || null, i: layer === "flow" ? FLOW : layer === "price" ? 41 : NOW })), t = plain(h);
  check(!/NaN|undefined|Infinity|null/.test(h) && t.length > 20, layer + " " + (z || "Európa") + (en ? " en" : " hu") + ": nincs hibás szöveg"); check(!en || !/[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/.test(t), layer + " " + z + ": angolul nincs magyar szöveg: " + t.slice(0, 120)); check(!!z === /data-back/.test(h), layer + " " + z + ": vissza gomb csak országnál"); })));
{ const t = plain(P.html(Object.assign({}, base, { layer: "gen", z: "AL" }))); check(/nincs adat/.test(t) && !/\b0 GW/.test(t), "termelést nem közlő ország: nincs adat, nem nulla (" + t.slice(0, 160) + ")"); }
{ const t = plain(P.html(Object.assign({}, base, { layer: "price", z: "FR", i: 41 }))); check(/A legutóbbi közös óra, 13:00–14:00/.test(t) && /Termelés 48 GW/.test(t) && /Másnapi ár 91 €\/MWh/.test(t), "az ár mellett a termelés a saját órájával áll (" + t + ")"); }
{ const h = P.html(Object.assign({}, base, { layer: "flow", i: FLOW })), t = plain(h); check(/Franciaország → Belgium 2500 MW/.test(t) && (h.match(/data-link/g) || []).length === 4 && /aria-pressed="true"/.test(h) && /class="l"/.test(h), "a legnagyobb határ az alapértelmezett, az időbeli menete látszik"); const q = P.html(Object.assign({}, base, { layer: "flow", i: FLOW, key: "PL-SK" })); check(/Lengyelország → Szlovákia, MW/.test(plain(q)), "választott határ menete"); }
{ const dc = [{ n: "Alfa", mw: 1400, kv: 525, km: 623, y: 2021 }, { n: "Béta", mw: 600, kv: 250, y: 1999 }], g = require("../assets/gfeugrid.js"), c = Object.assign({}, base, { layer: "grid", net: { dc }, grid: g }); check(/darab 2/.test(plain(P.html(c))) && /2,0 GW/.test(plain(P.html(c))), "egyenáramú összeköttetések száma és teljesítménye"); const t = plain(P.html(Object.assign({}, c, { wire: { dc: dc[1] } }))); check(/Kijelölt elem Béta 600 MW/.test(t) && /nincs adat/.test(t), "kijelölt összeköttetés; az ismeretlen hossz hiányként"); check(/váltakozó áramú vezeték 400 kV/.test(plain(P.html(Object.assign({}, c, { wire: { v: "400" } })))), "kijelölt vezeték"); }
check(/nincs adat/.test(plain(P.html(Object.assign({}, base, { layer: "gen", m: null, i: -1 })))) && /nincs adat/.test(plain(P.html(Object.assign({}, base, { layer: "plants", gone: true })))), "adat nélkül ezt írja ki");
{ const m2 = G.model(null, E, { hourly_ts: ts, generation_mw: { nuclear: till(NOW, 2000), gas: till(NOW, 1000) } }, at), t = plain(P.html(Object.assign({}, base, { m: m2, layer: "gen" }))); check(!m2.whole && /nincs adat/.test(t) && !/GW/.test(t), "egyetlen ország adatából nem lesz európai szám (" + t + ")"); }
console.log("gfeupanel: " + n + " ellenőrzés");
