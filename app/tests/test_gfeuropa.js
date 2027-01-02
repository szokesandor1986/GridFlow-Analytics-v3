// A főoldal számai (assets/gfeuropa.js) böngésző nélkül: melyik óra a „most”, mi hiány és mi nulla, összegek, CO₂, áramlási irány, megállapítások.
"use strict";
const fs = require("fs"), path = require("path");
const M = require("../assets/gfeumap.js"), G = require("../assets/gfeuropa.js"), O = require("../assets/gfodd.js");
// a megállapítások az E82 óta a gfodd.js-ben készülnek; a három megjelenő, a minta órájára
const findings = (m, en) => O.pick(O.candidates(G, m, {}, en, m.now >= 0 ? Date.parse(m.ts[m.now]) + 36e5 : 0), 3);
let n = 0;
const check = (c, m) => { n++; if (!c) { console.error("HIBA:", m); process.exitCode = 1; } };
const near = (a, b, m) => check(typeof a === "number" && Math.abs(a - b) < 1e-6, m + " (" + a + " / " + b + ")");
const iso = (h) => new Date(Date.UTC(2026, 11, 20, h)).toISOString().replace(".000Z", "Z");
const fill = (v, len) => Array.from({ length: len }, (_, i) => (typeof v === "function" ? v(i) : v));

// ---- 60 óra, a 57. óra (20 + 57) az utolsó, amelyre a termelés 90 %-a megvan; a 58. órára csak egy kis ország jelentett
const H = 60, NOW = 57, ts = fill(iso, H), upTo = (k, v) => (i) => (i <= k ? (typeof v === "function" ? v(i) : v) : null);
const C = {
  hourly_ts: ts, names: { DE_LU: "Németország–Luxemburg", LT: "Litvánia", NO: "Norvégia", NO_1: "Norvégia NO1 (délkelet)", XK: "Koszovó", IT_NORD: "Észak-Olaszország", AL: "Albánia" },
  co2: { factors: { nuclear: 12, gas: 490, coal: 820, solar: 48, wind: 11, bio: 230, hydro: 24, other: 700 } },
  zones: {
    DE_LU: { generation: { wind: fill(upTo(NOW, 30000), H), solar: fill(upTo(NOW, -5), H), coal: fill(upTo(NOW, 20000), H) }, load: { actual: fill(upTo(NOW, 60000), H) } },
    LT: { generation: { wind: fill(upTo(NOW + 1, 900), H), gas: fill(upTo(NOW + 1, 300), H) }, load: { actual: fill(upTo(NOW, 1500), H) } },
    XK: { generation: { coal: fill(upTo(NOW - 3, 600), H) } },
    NO_1: { generation: { hydro: fill(upTo(NOW, 1000), H), wind: fill(upTo(NOW, 0), H) } }, NO_2: { generation: { hydro: fill(upTo(NOW, 3000), H), wind: fill(upTo(NOW, 1000), H) } },
    NO_3: { generation: { hydro: fill(upTo(NOW, 1000), H) } }, NO_4: { generation: { hydro: fill(upTo(NOW, 1000), H) } }, NO_5: { generation: { hydro: fill(upTo(NOW, 1000), H) } },
    AL: { generation: {} }
  }
};
C.zones.NO = { generation: { hydro: fill(upTo(NOW, 7000), H), wind: fill(upTo(NOW, 1000), H) } };
const X = { hourly_ts: ts, generation: { nuclear: fill(upTo(NOW, 2000), H), gas: fill(upTo(NOW, 1000), H), solar: fill(upTo(NOW, 0), H), wind: fill(upTo(NOW, 100), H) }, load: { actual: fill(upTo(NOW, 5000), H) } };
const E = {
  ts: ts, names: C.names, flow_ts: ts,
  zones: { HU: fill(100, H), DE_LU: fill(20, H), LT: fill(80, H), NO_1: fill(-5, H), RO: fill(100, H) },
  flows: [{ a: "HU", b: "SK", mw: fill(upTo(NOW, -3000), H) }, { a: "HU", b: "RS", mw: fill(upTo(NOW, 500), H) }, { a: "DE_LU", b: "FR", mw: fill(upTo(NOW, null), H) }, { a: "SE", b: "LT", mw: fill(upTo(NOW, 300), H) }]
};
const m = G.model(C, E, X);

check(m.ts[m.now] === ts[NOW], "a „most” az utolsó óra, amelyre a termelés 90 %-a megjött");
check(m.from === m.now - 23 && m.to === m.now, "a csúszka 24 órát fog át");
// ---- hiány és nulla
check(G.share(m, "AL", m.now) === null && G.gen(m, "AL", m.now) === null, "üres termelés: hiány, nem nulla");
check(G.gen(m, "XK", m.now) === null && G.gen(m, "XK", m.now - 3) === 600, "a lemaradó ország a lemaradt órában hiányzik");
check(G.share(m, "XK", m.now - 3) === null, "akinél nincs nap- és szélsor, annál az arány hiányzik, nem 0 %");
near(G.share(m, "NO_1", m.now), 0, "a közölt nulla az nulla");
near(G.gen(m, "DE_LU", m.now), 50000, "a naperőművek éjszakai önfogyasztása (−5 MW) termelésként 0");
near(G.share(m, "DE_LU", m.now), 60, "nap és szél aránya");
check(G.gen(m, "HU", m.now) === 3100 && G.load(m, "HU", m.now) === 5000, "Magyarország az engineer.json-ból");
{
  const c2 = JSON.parse(JSON.stringify(C)); c2.zones.DE_LU.generation.coal[NOW] = null;
  check(G.gen(G.model(c2, E, X), "DE_LU", NOW) === null, "ha egy máskor közölt erőműfajta hiányzik, az összeg is hiányzik");
}
// ---- CO₂: az aggregate.py képlete, a negatív érték kimarad
near(G.co2(m, "DE_LU", m.now), (30000 * 11 + 20000 * 820) / 50000, "CO₂-intenzitás a közölt tényezőkkel");
// ---- összesen: egy ország egyszer számít, akkor is, ha árzónákra bomlik
const t = G.totals(m, m.now);
check(G.totals(G.model(null, E, X), NOW).gen === null && G.totals(G.model(null, E, X), NOW).share === null, "az európai fájl nélkül a magyar termelés nem lehet európai összeg");
near(t.gen, 50000 + 1200 + 8000 + 3100, "összes termelés: Norvégia egyszer");
near(t.share, 100 * (30000 + 900 + 1000 + 100) / (50000 + 1200 + 8000 + 3100), "európai arány");
check(t.n === 4 && t.missing.join() === "XK,AL", "hány ország, és ki hiányzik; az is, aki sosem közölt (" + t.n + ", " + t.missing + ")");
{ // E77: aki napok óta nem közöl, az is hiányzik, és a nagyság szerint elöl áll (2027. január 2-án Németország és Dánia kimaradt a kezdőlap felsorolásából)
  const H2 = 120, ts2 = Array.from({ length: H2 }, (_, k) => new Date(Date.UTC(2026, 11, 28) + k * 36e5).toISOString().replace(".000", "")), flat = (v, until) => ts2.map((_, k) => (until == null || k < until ? v : null));
  const z = { DE_LU: { generation: { gas: flat(50000, 30) } }, DK: { generation: {}, load: { actual: flat(4700) } }, GB: { generation: {} }, FR: { generation: { nuclear: flat(60000), wind: flat(20000) } }, ES: { generation: { gas: flat(30000) } }, MK: { generation: { coal: flat(500, 40) } }, AL: { generation: { hydro: flat(600, 40) } } };
  const g = G.model({ hourly_ts: ts2, zones: z }, null, null), T = G.totals(g, 119);
  check(T.missing.join() === "DE_LU,GB,DK,AL,MK" && T.n === 2, "a régóta hiányzó ország is hiányzik (" + T.missing + ")"); check(T.low && T.gen === 110000, "a közlők a szokásos termelés kevesebb mint 80 %-át adják: alsó becslés");
  check(G.absent(g, T, false) === "Németország–Luxemburg, Egyesült Királyság, Dánia és még 2" && G.absent(g, T, true) === "Germany–Luxembourg, United Kingdom, Denmark and 2 more", "a nagyok névvel, a többi darabra: " + G.absent(g, T, false));
  const T1 = G.totals(g, 20); check(T1.missing.join() === "GB,DK" && !T1.low && G.absent(g, T1, false) === "Egyesült Királyság és Dánia", "ha Németország közöl, az összeg nem alsó becslés (" + T1.missing + ")");
  check(G.absent(g, { missing: ["MK"] }, false) === "Észak-Macedónia" && G.absent(g, { missing: ["AL", "MK"] }, true) === "Albania and North Macedonia", "egy-két kicsi név szerint");
  const F = findings(g, false).map((x) => x.title + " " + x.text).join(" "); check(!/Európában|európai arány/i.test(F) && /\d ország együttes aránya \d/.test(F), "a megállapítás megmondja, hány országra szól: " + F.slice(0, 200));
}
{
  const c3 = JSON.parse(JSON.stringify(C)); delete c3.zones.NO;
  near(G.totals(G.model(c3, E, X), NOW).gen, t.gen, "országösszeg nélkül az árzónák összege számít");
  c3.zones.NO_5.generation.hydro[NOW] = null;
  check(G.totals(G.model(c3, E, X), NOW).missing.indexOf("NO") >= 0, "hiányzó árzónával az ország hiányzik, nem kisebb");
}
// ---- ár: legdrágább, legolcsóbb, holtverseny
const pr = G.extremes(m, m.now);
check(pr.hi.v === 100 && pr.hi.zones.join() === "HU,RO" && pr.lo.v === -5 && pr.lo.zones.join() === "NO_1", "szélső árak, egyenlőségnél mindegyik zóna");
// ---- áramlás: + a-ból b-be
const fl = G.flows(m, m.now);
check(fl.length === 3 && fl[0].from === "SK" && fl[0].to === "HU" && fl[0].mw === 3000 && fl[0].key === "HU-SK", "irány és sorrend: Szlovákia → Magyarország");
check(!fl.some((f) => f.key === "DE_LU-FR"), "hiányzó áramlás nem jelenik meg nullaként");
const hu = G.partners(m, "HU", m.now);
near(hu.net, 2500, "nettó import: be − ki"); check(hu.in[0].z === "SK" && hu.out[0].z === "RS", "partnerek");
check(G.partners(m, "FR", m.now) === null, "ismeretlen határnál nincs nettó érték");
// ---- pontsűrűség: a teljesítménnyel arányos, állandó sebességgel
check(G.gap(4000) * 2 === G.gap(2000) || Math.abs(G.gap(4000) * 2 - G.gap(2000)) / G.gap(2000) < 0.13, "kétszeres teljesítmény: feleakkora távolság");
check(G.gap(0) === null && G.gap(null) === null && G.gap(20) === null, "nulla, hiányzó és elhanyagolható áramlásnál nincs pont");
near(G.dur(2000) * G.SPEED, G.gap(2000), "a pontok sebessége állandó");
// ---- megállapítások
for (const en of [false, true]) {
  const f = findings(m, en);
  check(f.length === 3 && new Set(f.map((x) => x.id.split(":")[0])).size === 3, "három különböző téma (" + f.map((x) => x.id) + ")");
  check(f.every((x) => x.title && x.text && !/undefined|NaN|null/.test(x.title + x.text)), "kész mondatok: " + JSON.stringify(f));
  check(en ? !/[őűáéíóú]/i.test(f.map((x) => x.title + x.text).join("").replace(/Németország–Luxemburg|Litvánia|Szlovákia/g, "")) : true, "angolul nincs magyar szöveg: " + JSON.stringify(f));
}
{
  const f = findings(m, false), by = Object.fromEntries(f.map((x) => [x.id.split(":")[0], x]));
  check(/Litvánia termelésének 75/.test(by.ren.title), "a legnagyobb arányú ország: " + by.ren.title);
  check(/Magyarország/.test(by.flow.title) && /60/.test(by.flow.title) && /3000 MW/.test(by.flow.text.replace(/\s/g, " ")) && /500 MW/.test(by.flow.text.replace(/\s/g, " ")), "egy határ a fogyasztáshoz mérve: " + by.flow.title + " " + by.flow.text);
  check(by.price.id === "price:negative" && /−5/.test(by.price.text), "negatív ár: " + by.price.title + " " + by.price.text);
  const e2 = JSON.parse(JSON.stringify(E)); delete e2.zones.NO_1;
  check(/5-szörös|5,0-szeres/.test(findings(G.model(C, e2, X), false).find((x) => x.id === "price:spread").title), "árkülönbség aránya");
  const e3 = JSON.parse(JSON.stringify(E)); e3.zones = {};
  const f3 = findings(G.model(C, e3, X), false);
  check(!f3.some((x) => /^price/.test(x.id)) && f3.length === 3, "ár nélkül más téma lép a helyére: " + f3.map((x) => x.id));
  check(findings(G.model(null, Object.assign({}, e3, { flows: [] }), null), false).length === 0, "adat nélkül nincs megállapítás"); check(findings(G.model(null, e3, null), false).every((x) => x.topic === "flow"), "ha csak határadat van, csak arról van megállapítás");
}
// ---- részleges adatfájlok
check(G.model(null, E, null).now >= 0 && G.gen(G.model(null, E, null), "DE_LU", 5) === null, "csak árral is van időtengely");
// hamis nulla: a forrás fényes nappalra is pontosan 0 MW naptermelést közöl (a valóságban 2026. december 25-én fordult elő, Németországgal)
{
  const T0 = Date.UTC(2026, 11, 23), ts = Array.from({ length: 96 }, (_, k) => new Date(T0 + k * 36e5).toISOString().replace(".000", "")), day = (k) => k % 24 >= 7 && k % 24 <= 15;
  const make = (peak) => ts.map((_, k) => (day(k) ? peak * Math.sin(Math.PI * (k % 24 - 6) / 10) : 0)), wind = ts.map(() => 1000), zone = (a) => ({ generation: { solar: a, wind } });
  const bad = make(8000); for (let k = 48; k < 82; k++) bad[k] = 0;                                      // december 25. egész nap és 26. 10 óráig
  const c = { hourly_ts: ts, zones: { DE_LU: zone(bad), FR: zone(make(6000)), IE: zone(make(0)), BA: zone(make(60).map((v, k) => (k === 11 ? 0 : v))), FI: zone(make(300)) } }, d = G.model(c, null, null), de = d.g.DE_LU.solar;
  check(de[59] === null && de[56] === null && de[80] === null, "a nappali nullasor hiány, nem nulla");
  check(de[50] === 0 && de[69] === 0 && de[2] === 0 && de[11] > 7000 && de[84] > 0, "az éjszakai nulla és a valódi érték marad");
  check(G.gen(d, "DE_LU", 59) === null && G.share(d, "DE_LU", 59) === null && G.gen(d, "DE_LU", 50) === 1000, "a kétes órában az ország összege és aránya sem ismert");
  check(G.totals(d, 80).missing.join() === "DE_LU" && G.totals(d, 80).n === 4, "az európai összegből Németország hiányzik, megnevezve");
  check(d.now === 95, "a legfrissebb óra látszik, ha minden megjött (" + d.now + ")");
  { const z = JSON.parse(JSON.stringify(c)); for (let k = 82; k < 96; k++) z.zones.DE_LU.generation.solar[k] = 0; Object.values(z.zones).forEach((x) => Object.values(x.generation).forEach((a) => a.splice(84, 12, ...Array(12).fill(null))));
    const w = G.model(z, null, null); check(w.now === 83 && G.totals(w, w.now).missing[0] === "DE_LU", "a hibás német adat nem tartja vissza a legfrissebb órát (" + w.now + ")"); }
  const pump = G.model({ hourly_ts: ts, zones: { IT_SICI: { generation: { wind, gas: ts.map(() => 100), hydro: ts.map(() => -300) } } } }, null, null);
  near(G.share(pump, "IT_SICI", 60), 100 * 1000 / 1100, "a szivattyúzás nem emeli az arányt 100 % fölé"); check(G.gen(pump, "IT_SICI", 60) === 800, "a nettó termelés ettől nem változik");
  check(!d.g.IE.solar && G.gen(d, "IE", 59) === 1000 && d.odd.IE.none, "ahol minden óra nulla, ott az ország nem közöl naptermelést");
  check(d.g.BA.solar[11] === 0 && !d.odd.BA && !d.odd.FR && !d.odd.FI, "kis erőműparknál és hibátlan sornál nincs beavatkozás");
  check(/0 MW-nak közli/.test(G.doubtNote(d, ["DE_LU"], 59, 59, false)) && /not credible/.test(G.doubtNote(d, ["DE_LU"], 59, 59, true)) && G.doubtNote(d, ["DE_LU"], 0, 23, false) === "" && /Németország/.test(G.doubtNote(d, ["DE_LU", "FR"], 59, 59, false)), "magyarázat két nyelven, csak az érintett órákra");
  const two = { hourly_ts: ts, zones: { ME: { generation: { coal: wind.map((v, k) => (k < 48 ? 200 : 0)), hydro: wind.map((v, k) => (k < 48 || k > 80 ? 300 : 0)), wind } }, HR: { generation: { coal: wind.map((v, k) => (k < 48 ? 200 : 0)), hydro: wind } } } }, w = G.model(two, null, null);
  check(w.g.ME.coal[48] === null && w.g.ME.hydro[80] === null && w.g.ME.hydro[81] === 300 && G.gen(w, "ME", 60) === null && G.gen(w, "ME", 47) === 1500, "ha két erőműfajta ugyanabban az órában esik nullára, az hiány");
  check(w.g.HR.coal[60] === 0 && G.gen(w, "HR", 60) === 1000 && !w.odd.HR, "egyetlen erőműfajta leállása valódi nulla marad");
  check(/több erőműfajtára/.test(G.doubtNote(w, ["ME"], 50, 60, false)) && G.doubtNote(w, ["ME"], 0, 20, false) === "", "ennek is van magyarázata");
  const J = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "demo-" + f), "utf8")), demo = G.model(J("countries.json"), J("europe.json"), J("engineer.json")); check(Object.keys(demo.odd).length === 0, "a demóadatban nincs kétes sor");
}
check(G.model(null, null, null).now === -1, "adat nélkül nincs „most”");
// ---- színskála: hiányzó értékre nincs szín, a határon túli érték a szélső színt kapja
check(G.color("share", null, true) === null && G.color("share", 500, true) === G.color("share", 80, true), "skála");
check(G.priceScale(m).lo === 0 && G.priceScale(m).hi >= 100 && G.priceScale(m).hi % 25 === 0 && G.priceScale(m).min <= -5, "az árskála nullától a 24 óra áraihoz igazodik: " + JSON.stringify(G.priceScale(m)));
{
  const s = { lo: 0, hi: 200 }, rgb = (v, d) => G.color("price", v, d, s).match(/\d+/g).map(Number), sum = (c) => c[0] + c[1] + c[2];
  for (const d of [true, false]) {
    const c = [0, 50, 100, 150, 200].map((v) => rgb(v, d)); check(c.every((x, i) => x[2] > x[0] && (!i || sum(x) < sum(c[i - 1]))), "ár: világoskéktől sötétkékig, a sötétebb a drágább");
    check(rgb(-1, d)[0] > rgb(-1, d)[2] + 60 && rgb(-1, d).join() === rgb(-500, d).join(), "a negatív ár narancs"); check(rgb(900, d).join() === rgb(200, d).join(), "a skálán felüli ár a legsötétebb");
  }
  check([0, 50, 100, 200].every((v) => rgb(v, true).join() === rgb(v, false).join()), "az ár színe mindkét témában ugyanaz");
  const piac = fs.readFileSync(path.join(__dirname, "..", "europa.html"), "utf8").match(/const RAMP = (\[[^\]]+\])/)[1], M3 = require("../assets/gfmarket3.js"), hx = (c) => "#" + c.map((x) => x.toString(16).padStart(2, "0")).join("");
  check(JSON.parse(piac).every((h, i) => hx(rgb(200 * i / 12, true)) === h && hx(M3.RAMP[i]) === h), "a három ártérkép (kezdőlap, zónatérkép, országtérkép) színei azonosak");
}
// ---- a térkép alapja és az adatok zónái
const shapes = Object.keys(M.shapes);
check(shapes.length === 50 && shapes.every((z) => M.labels[z] && M.labels[z].length === 3 && G.NAMES[z]), "minden alaknak van felirathelye és neve");
check(Object.values(M.links).every((l) => l.length === 4 && l.every(Number.isFinite)), "határszakaszok");
const src = fs.readFileSync(path.join(__dirname, "..", "collector.py"), "utf8").match(/EUROPE_PAIRS = \[([\s\S]*?)\n\]/)[1];
const pairs = [...src.matchAll(/\("(\w+)", "(\w+)"\)/g)].map((x) => x[1] + "-" + x[2]);
check(pairs.length > 80 && pairs.filter((k) => !M.links[k]).join() === "TR-GE", "minden gyűjtött határ rajta van, a kivágáson kívüli kivételével: " + pairs.filter((k) => !M.links[k]));
// a vetület a térkép alakjaihoz illeszkedik: Budapest a magyar felirat közelében, Lisszabon Portugália partján
const bp = G.project(47.4979, 19.0402), li = G.project(38.72, -9.14);
check(Math.hypot(bp[0] - M.labels.HU[0], bp[1] - M.labels.HU[1]) < 12, "vetület: Budapest " + bp);
check(Math.hypot(li[0] - M.labels.PT[0], li[1] - M.labels.PT[1]) < 45, "vetület: Lisszabon " + li);
// ---- a térkép kivágása: minden ablakméretnél elfér Európa, a jobb oldali számok mellett is; az arány a dobozé
for (const [W, H, side] of [[1440, 766, 336], [1920, 816, 576], [2560, 1100, 896], [1280, 586, 256], [1010, 634, 256], [820, 700, 0]]) {
  const v = G.view(W, H, side), s = W / v[2], px = (x) => (x - v[0]) * s, py = (y) => (y - v[1]) * s;
  near(v[2] / v[3], W / H, "a kivágás aránya a dobozé"); check(px(203) >= 0 && px(748) <= W - side && py(118) >= -0.01 && py(682) <= H + 0.01, "Európa elfér: " + [W, H, side]);
}
check(G.view(1440, 766, 336)[2] < 1180, "nagyobb, mint a korábbi 1180 egységes kivágás");
// ---- egyenleg a határokon és a színe; a nyíl vastagsága
{
  const m = { flows: [{ a: "AT", b: "HU", key: "AT-HU", mw: [700, 700] }, { a: "HU", b: "RS", key: "HU-RS", mw: [200, null] }, { a: "DK", b: "SE", key: "DK-SE", mw: [-900, 100] }, { a: "IT_NORD", b: "SI", key: "IT_NORD-SI", mw: [-400, 0] }] };
  check(G.balance(m, "HU", 0) === 500 && G.balance(m, "AT", 0) === -700 && G.balance(m, "HU", 1) === null && G.balance(m, "PL", 0) === null, "egyenleg: behozatal pluszban; egyetlen hiányzó határnál nincs érték");
  check(G.balance(m, "SE_3", 0) === -900 && G.balance(m, "DK_1", 0) === 900 && G.balance(m, "IT_SUD", 0) === 400, "az árzóna az ország egyenlegét kapja");
  const rgb = (v, d) => G.balColor(v, d).match(/\d+/g).map(Number);
  for (const d of [true, false]) { const e = rgb(-4000, d), i = rgb(4000, d); check(e[2] > e[0] + 40 && i[0] > i[2] + 40, "kivitel kék, behozatal narancs"); check(rgb(0, d).join() === rgb(1e-9, d).join() && rgb(9000, d).join() === i.join(), "nulla a semleges szín, 4 GW fölött nem telítődik tovább"); }
  check(G.balColor(null, true) === null, "hiányzó egyenlegnek nincs színe");
  check(G.thick(50) >= 1.4 && G.thick(3000) > G.thick(1000) && G.thick(9000) === G.thick(5000), "a vonal a teljesítménnyel vastagszik, felső határral");
  check(G.pace(50) > 0 && G.pace(3000) > 2 * G.pace(200) && G.pace(9000) === G.pace(4000), "a nyílhegyek nagyobb áramlásnál gyorsabban haladnak, felső határral");
  check(G.known(m, "HU", 0).v === 500 && G.known(m, "HU", 0).full === true && G.known(m, "HU", 1).v === 700 && G.known(m, "HU", 1).full === false && G.known(m, "PL", 0) === null, "a közölt határok összege: hiányzó határnál megjelölve, adat nélkül nincs");
}
// ---- az áramlás órája: a legfrissebb, amelyre a megszokott forgalom legalább 80 %-a megérkezett
{
  const row = (mw, miss) => Array.from({ length: 24 }, (_, i) => (miss.includes(i) ? null : mw)), at = (...p) => G.flowHour({ now: 23, from: 0, to: 23, flows: p.map((x) => ({ mw: x })) });
  check(at(row(500, []), row(-500, [])) === 23, "teljes adatnál a legutolsó óra");
  check(at(row(500, []), row(-500, [22, 23])) === 21, "a fele hiányzik: visszalép az utolsó teljes órára");
  check(at(row(900, []), row(100, [20, 21, 22, 23])) === 23, "egy kis határ hiánya (10 %) nem számít");
  check(at(row(100, []), row(900, [20, 21, 22, 23])) === 19, "a nagyé igen: a teljesítmény a súly, nem a darabszám");
  check(at(row(500, []), row(500, Array.from({ length: 24 }, (_, i) => i))) === 23, "az egész nap néma határ nem számít bele");
  check(at(row(500, [23]), row(500, [...Array(24).keys()].filter((i) => i % 2 === 0)), row(300, [...Array(24).keys()].filter((i) => i % 2))) === 21, "ha egyik óra sem elég teljes, a legteljesebb közül a legfrissebb");
  check(G.flowHour({ now: 23, from: 0, to: 23, flows: [] }) === 23 && G.flowHour({ now: -1, from: 0, to: 0, flows: [] }) === -1, "határadat vagy óra nélkül nem mozdul");
}
// ---- hamis nulla a szélben: sok szélerőműnél mindig, máshol erős szél után vagy nagy előrejelzés mellett a pontos 0 MW hiány; a csendes óra nullája marad (E65, E67)
{
  const ts = Array.from({ length: 24 }, (_, i) => new Date(Date.UTC(2026, 11, 28, i)).toISOString()), at = (wind, plan, z) => G.model({ hourly_ts: ts, zones: { [z || "DE_LU"]: { generation: { gas: ts.map(() => 5000), wind }, solar_wind_forecast: plan && { wind: plan }, load: { actual: ts.map(() => 50000) } } } }, null, null, Date.parse(ts[23]));
  const a = at(ts.map((_, i) => (i < 10 ? 37000 : 0)));
  check(a.g.DE_LU.wind[9] === 37000 && a.g.DE_LU.wind.slice(10).every((v) => v === null) && G.gen(a, "DE_LU", 20) === null && G.co2(a, "DE_LU", 20) === null, "37 000 MW után a 0 hiány, és az összeg sem ismert");
  const P = "Ez nem hihető, ezért hiánynak számít."; check(G.once("A. " + P + " B. " + P, false) === "A. B. " + P && G.once("A. " + P, false) === "A. " + P && G.once("A. " + P + " C.", false) === "A. " + P + " C." && G.once("", false) === "", "a közös magyarázat egyszer szerepel, a többi szöveg változatlan");
  check(/szél/.test(G.doubtNote(a, ["DE_LU"], 0, 23, false)) && /wind output for Germany/.test(G.doubtNote(a, ["DE_LU", "AT"], 0, 23, true, "wind")) && G.doubtNote(a, ["DE_LU", "AT"], 0, 23, true) === "" && G.doubtNote(a, ["DE_LU"], 0, 5, false) === "", "a hiány okát leírja, csak az érintett órákra");
  check(at(ts.map(() => 0), ts.map(() => 40000)).g.DE_LU.wind === undefined || at(ts.map(() => 0), ts.map(() => 40000)).g.DE_LU.wind.every((v) => v === null), "végig nulla, 40 000 MW-os előrejelzés mellett: hiány");
  const b = at(ts.map((_, i) => (i < 5 ? 60 - 12 * i : i < 12 ? 0 : 30)), ts.map(() => 90), "RO"); check(b.g.RO.wind[7] === 0 && !b.odd.RO, "fokozatosan elcsendesedő szélnél a nulla valódi");
  const w = at(ts.map(() => 0)); check(w.g.DE_LU.wind.every((v) => v === null) && G.gen(w, "DE_LU", 20) === null && !!w.odd.DE_LU.wind[20], "végig nulla német szél előrejelzés nélkül is hiány, nem valódi nulla");
  const sun = (z) => G.model({ hourly_ts: ts, zones: { [z]: { generation: { gas: ts.map(() => 5000), solar: ts.map(() => 0) }, load: { actual: ts.map(() => 50000) } } } }, null, null, Date.parse(ts[23])), de = sun("DE_LU"), ie = sun("IE");
  check(de.g.DE_LU.solar[12] === null && de.g.DE_LU.solar[2] === 0 && G.gen(de, "DE_LU", 12) === null && !ie.g.IE.solar && G.gen(ie, "IE", 12) === 5000, "végig nulla naptermelés: Németországnál a nappal hiány, ahol kevés a naperőmű, ott a sor kimarad");
}
// ---- a valódi és a demó fájl szerkezete
for (const pre of ["demo-"]) {
  const rd = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", pre + f), "utf8"));
  const d = G.model(rd("countries.json"), rd("europe.json"), rd("engineer.json"));
  check(d.now >= 23 && G.totals(d, d.now).n >= 25 && G.flows(d, d.now).length > 40 && findings(d, false).length === 3, "demó adat: " + G.totals(d, d.now).n + " ország, " + G.flows(d, d.now).length + " határ");
}
if (!process.exitCode) console.log("OK · főoldal számai:", n, "ellenőrzés");
