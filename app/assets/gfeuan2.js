/* EuroPhase – további kérdések Európáról (E27, A6–A8): mennyire mozognak együtt az árak a magyar árral, mekkora a termelés szén-dioxid-intenzitása
   és mi okozza a különbséget, hol a legkevesebb a forgó tömeg. Adat: history.json (havi árstatisztika), countries.json (óránkénti termelés) és a
   hist/ tár havi forgótömeg-becslése (inertia.py). A nézetet a gfeuan.js adja; ez a fájl a számolás, a szövegek és a három ábra.
   A hiányzó hónap nem nulla. A CO₂-intenzitás és a forgó tömeg becslés, a lap ki is írja. Tesztek: tests/test_gfeuan2.js. Global: GFEuAn2. */
(function (root, factory) {
  const api = factory(root); if (typeof module === "object" && module.exports) module.exports = api; else root.GFEuAn2 = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const need = (g, f) => root && root[g] || (typeof require === "function" ? require(f) : null);
  const EU = need("GFEuropa", "./gfeuropa.js"), A = need("GFEuAn", "./gfeuan.js");
  const num = (v) => typeof v === "number" && isFinite(v), sum = (a) => a.reduce((s, v) => s + v, 0), mean = (a) => (a.length ? sum(a) / a.length : null), median = A.median;
  const YEAR = 12, FEW = 9;                                                                         // az utolsó tizenkét teljes hónap; ennyi hónap kell az átlaghoz

  // ================================================================ A6: a zónaárak együttmozgása a magyar árral
  /** Hónapról hónapra a history.json-ból: corr = az óránkénti árak Pearson-korrelációja a magyar árral, same = az azonos árú órák aránya. */
  function prices(Hy) {
    const M = Hy && Hy.months || {}, keys = Object.keys(M).sort().filter((k) => M[k] && !M[k].partial), last = keys.slice(-YEAR), at = (k, z) => (M[k].z || {})[z] || {}, rows = [], out = [];
    const all = {}; keys.forEach((k) => Object.keys(M[k].z || {}).forEach((z) => { all[z] = 1; }));
    Object.keys(all).filter((z) => z !== "HU").forEach((z) => {
      const cells = keys.map((k) => (num(at(k, z).corr) ? at(k, z).corr : null)), c = last.map((k) => at(k, z).corr).filter(num), first = keys.filter((k) => k.slice(0, 4) === keys[0].slice(0, 4)).map((k) => at(k, z).corr).filter(num);
      if (c.length < FEW) { if (cells.some(num)) out.push(z); return; }
      const two = last.filter((k) => num(at(k, z).avg) && num(at(k, "HU").avg)), same = last.map((k) => at(k, z).same).filter(num);
      rows.push({ z, cells, corr: mean(c), n: c.length, was: first.length >= FEW ? mean(first) : null, gap: two.length >= FEW ? mean(two.map((k) => at(k, "HU").avg - at(k, z).avg)) : null, same: same.length >= FEW ? mean(same) : null });
    });
    rows.sort((a, b) => b.corr - a.corr); const g = rows.map((r) => r.gap).filter(num);
    const hole = keys.map((k) => k.slice(0, 4)).filter((y, i, a) => a.indexOf(y) === i).filter((y) => { const ix = keys.map((k, i) => (k.slice(0, 4) === y ? i : -1)).filter((i) => i >= 0); return rows.filter((r) => ix.filter((i) => num(r.cells[i])).length < ix.length / 2).length > rows.length / 2; });
    return { rows, out, hole, keys, last, hu: mean(last.map((k) => at(k, "HU").avg).filter(num)), gap: median(g), dearer: g.filter((v) => v > 0).length, priced: g.length };
  }

  // ================================================================ A7: a termelés szén-dioxid-intenzitása
  const SHORT = 85;                                                                                 // %: ennyit legalább fedeznie kell a termelésnek és az importnak a fogyasztásból
  const TINY = { nuclear: ["atom", "nuclear"], hydro: ["víz", "hydro"], wind: ["szél", "wind"], solar: ["nap", "solar"], bio: ["bio", "bio"], gas: ["gáz", "gas"], coal: ["szén", "coal"], other: ["egyéb", "other"] };
  const FUELS = ["coal", "other", "gas", "bio", "solar", "hydro", "nuclear", "wind"];
  /** Energiával súlyozott intenzitás erőműfajtánként: parts[f] = az adott fajta hozzájárulása g/kWh-ban; az összegük az intenzitás. */
  function carbon(m, C, home) {
    const nets = A.netRows(m, C, home), F = m.factors, rows = [], out = [], short = [], used = [], mix = {};
    EU.COUNTRIES.forEach((z) => {
      const list = m.g[z] ? [m.g[z]] : (EU.SPLIT[z] || []).map((p) => m.g[p]); if (!list.length || list.some((g) => !g)) return;
      const e = {}, day = A.days(m, "Europe/Budapest").filter((d) => d.at.length > 22 && d.at.every((q) => num(EU.gen(m, z, q.i)))).slice(-7); if (day.length < 4) { out.push(z); return; }
      const ix = [].concat(...day.map((d) => d.at.map((q) => q.i))), net = nets[z], fill = net ? ix.filter((i) => num(net[i]) && num(EU.load(m, z, i))).map((i) => (EU.gen(m, z, i) + net[i]) / EU.load(m, z, i)) : [];
      if (fill.length >= 48 && 100 * median(fill) < SHORT) { short.push(z); return; }                // a közölt termelés egy része hiányzik: az arányok sem igazak
      list.forEach((g) => Object.keys(g).forEach((f) => { if (num(F[f])) e[f] = (e[f] || 0) + sum(ix.map((i) => Math.max(0, g[f][i]))); }));
      const all = sum(Object.values(e)); if (!(all > 0)) return;
      const parts = {}; Object.keys(e).forEach((f) => { parts[f] = e[f] * F[f] / all; mix[f] = (mix[f] || 0) + e[f] / day.length; });
      ix.forEach((i) => used.push(i)); rows.push({ z, parts, v: sum(Object.values(parts)), gwh: all / 1000 / day.length, n: day.length, top: Object.keys(parts).sort((a, b) => parts[b] - parts[a])[0], checked: fill.length >= 48 });
    });
    rows.sort((a, b) => b.v - a.v || (a.z < b.z ? -1 : 1)); if (!rows.length) return { rows, out, short };
    const total = sum(Object.values(mix)), avg = sum(Object.keys(mix).map((f) => mix[f] * F[f])) / total, mid = mean(rows.map((r) => r.v)), spread = sum(rows.map((r) => (r.v - mid) * (r.v - mid)));
    // melyik erőműfajta mennyit magyaráz az országok közti szórásból: cov(hozzájárulás, intenzitás) / var(intenzitás); az összegük 1
    const why = {}; FUELS.forEach((f) => { const c = rows.map((r) => r.parts[f] || 0), k = mean(c); why[f] = spread > 0 ? sum(rows.map((r, i) => (r.v - mid) * (c[i] - k))) / spread : 0; });
    return { rows, out, short, avg, why, lead: FUELS.slice().sort((a, b) => why[b] - why[a])[0], other: rows.filter((r) => (r.parts.other || 0) > r.v / 2).map((r) => r.z), n: Math.max(...rows.map((r) => r.n)), from: Date.parse(m.ts[Math.min(...used)]), to: Date.parse(m.ts[Math.max(...used)]) + 36e5 };
  }

  // ================================================================ A8: forgó tömeg a termeléshez képest
  const LOW = 2, SENS = 0.1, NORTH = { NO: ["NO_1", "NO_2", "NO_3", "NO_4", "NO_5"], SE: ["SE_1", "SE_2", "SE_3", "SE_4"] }, SKIP = { CE: 1, NORD: 1 };   // LOW [s]: az ENTSO-E Project Inertia II ajánlása országonként; SENS: a gfinertia.js érzékenységi sávja
  /** Mely fájlok kellenek: ország → a részterületei. A két dán terület két külön szinkronhálózat része, ezért külön marad. */
  function massZones(zones) {
    const has = (z) => zones[z] && zones[z].cats && zones[z].cats.inertia && zones[z].cats.inv_gen, o = {}, inside = {};
    Object.keys(NORTH).forEach((z) => { if (NORTH[z].every(has)) o[z] = NORTH[z]; NORTH[z].forEach((p) => { inside[p] = 1; }); });
    Object.keys(zones).forEach((z) => { if (has(z) && !SKIP[z] && !inside[z]) o[z] = [z]; });
    return o;
  }
  /** T[terület] = { e: havi inertia tábla, g: havi inv_gen tábla }. H = mozgási energia / közölt termelés, másodpercben: eddig fedezné a gépek energiája a termelést. */
  function mass(T, map, nowMs, short) {
    const tab = {}, now = new Date(nowMs).toISOString().slice(0, 7), rows = [], out = [], bad = {}; (short || []).forEach((z) => { bad[z] = 1; });
    Object.keys(T).forEach((p) => {
      const e = T[p] && T[p].e, g = T[p] && T[p].g; if (!e || !g || !e.series.total || !g.series.gen) return; const o = tab[p] = {}, ix = {}; g.keys.forEach((k, i) => { ix[k] = i; });
      e.keys.forEach((k, i) => { const j = ix[k], E = e.series.total, G = g.series.gen; if (k >= now || j == null || !num(E.avg[i]) || !num(G.avg[j]) || !(G.avg[j] > 0) || E.n[i] < 0.7 * e.h[i]) return; o[k] = [E.avg[i], G.avg[j]]; });
    });
    const keys = Object.keys(tab).reduce((a, p) => { Object.keys(tab[p]).forEach((k) => { a[k] = 1; }); return a; }, {}), first = Object.keys(keys).sort()[0], all = [];
    if (first) for (let y = +first.slice(0, 4), q = +first.slice(5); ; q++) { if (q > 12) { q = 1; y++; } const k = y + "-" + String(q).padStart(2, "0"); if (k >= now) break; all.push(k); }
    const last = all.slice(-YEAR);
    Object.keys(map).forEach((z) => {
      if (bad[z]) return; const at = (k) => { let e = 0, g = 0; for (const p of map[z]) { const v = tab[p] && tab[p][k]; if (!v) return null; e += v[0]; g += v[1]; } return 1000 * e / g; };
      const cells = all.map(at), c = last.map(at).filter(num); if (c.length < FEW) { out.push(z); return; }
      const under = (f) => c.filter((v) => v * f < LOW).length, s = SENS, lo = Math.min(...c);
      rows.push({ z, cells, v: mean(c), n: c.length, low: under(1), least: under((1 + s) / (1 - s)), most: under((1 - s) / (1 + s)), lo, hi: Math.max(...c), when: all[cells.lastIndexOf(lo)] });
    });
    rows.sort((a, b) => b.low - a.low || a.v - b.v);
    return { rows, out, short: Object.keys(bad).filter((z) => map[z]), keys: all, last, hit: rows.filter((r) => r.low > 0).length, few: rows.filter((r) => r.least > 0).length, many: rows.filter((r) => r.most > 0).length };
  }

  // ================================================================ szövegek
  const glue = (x) => x.replace(/ (?=(MW|GWs|GW|GWh|MWh|%|s|g\/kWh|€\/MWh)(?![a-záéíóöőúüű]))/g, "\u00a0");
  const TITLE = {
    prices: ["Mennyire mozognak együtt az európai árak a magyar árral?", "How closely do European prices move with the Hungarian price?"],
    carbon: ["Mekkora a termelés szén-dioxid-intenzitása, és mi okozza a különbséget?", "How carbon-intensive is generation, and what causes the differences?"],
    mass: ["Hol fogy el a legtöbbször a forgó tömeg?", "Where does rotating mass run low most often?"]
  };
  const month = (k, en, s) => new Date(k + "-15T12:00:00Z").toLocaleDateString(en ? "en-GB" : "hu-HU", { year: "numeric", month: s || "long", timeZone: "UTC" });
  function answer(k, Q, en) {
    if (!Q || !Q.rows || Q.rows.length < 2) return null;
    const t = (hu, e) => (en ? e : hu), N = (v, d) => EU.nf(v, d, en), P = (v) => EU.pct(v, en), nm = (z) => EU.name(z, en), names = (a) => a.map(nm).join(", "), n = Q.rows.length, hu = Q.rows.find((r) => r.z === "HU"), p = [], meta = [], span = (a) => month(a[0], en) + " – " + month(a[a.length - 1], en); let a;
    if (k === "prices") {
      const f = Q.rows[0], l = Q.rows[n - 1], up = Q.rows.filter((r) => num(r.was)).sort((x, y) => (y.corr - y.was) - (x.corr - x.was))[0];
      a = t("A legszorosabban ez az ár mozog együtt a magyarral: " + nm(f.z) + " (" + N(f.corr, 2) + "). A leglazábban: " + nm(l.z) + " (" + N(l.corr, 2) + ").", "The price that moves most closely with Hungary’s: " + nm(f.z) + " (" + N(f.corr, 2) + "). The least closely: " + nm(l.z) + " (" + N(l.corr, 2) + ").");
      p.push(t("Az 1 teljes együttmozgást jelent, a 0 azt, hogy nincs kapcsolat.", "1 means moving fully together, 0 means no link."));
      if (up && up.corr - up.was > 0.03) p.push(t("2019 óta itt erősödött meg legjobban a kapcsolat: ", "The link has strengthened most since 2019 here: ").replace("2019", Q.keys[0].slice(0, 4)) + nm(up.z) + ", " + N(up.was, 2) + " → " + N(up.corr, 2) + ".");
      if (num(Q.gap)) p.push(t("A magyar ár " + Q.priced + " árzónából " + Q.dearer + " áránál volt magasabb, a középső eltérés " + N(Q.gap) + " €/MWh.", "The Hungarian price was higher than in " + Q.dearer + " of " + Q.priced + " zones; the median difference is " + N(Q.gap) + " €/MWh."));
      p.push(t("Az együttmozgás nem bizonyít okot: a közös időjárás és a gáz ára is mozgathatja egyszerre az árakat.", "Moving together does not prove a cause: shared weather and the gas price can also move prices at the same time."));
      meta.push([t("Időszak", "Period"), t("A válasz és az oszlopok: ", "The answer and the bars: ") + span(Q.last) + t(". A színes sáv: ", ". The coloured strip: ") + span(Q.keys) + "."]);
      meta.push([t("Lefedettség", "Coverage"), t(n + " árzóna, legalább " + FEW + " hónappal az utolsó tizenkettőből.", n + " bidding zones with at least " + FEW + " of the last twelve months.") + (Q.out.length ? t(" Kimarad: ", " Left out: ") + names(Q.out) + "." : "") + (Q.hole.length ? t(" A zónák többségére nincs adat ebben az évben: ", " No data for most zones in: ") + Q.hole.join(", ") + "." : "")]);
      meta.push([t("Számítás", "Method"), t("Minden hónapra az óránkénti másnapi árak Pearson-féle korrelációja a magyar árral, majd a hónapok átlaga. Az eltérés a havi átlagárak különbsége: magyar mínusz a másik zóna. Az azonos árú órák aránya a tizenkét hónap átlaga.", "For each month, the Pearson correlation of hourly day-ahead prices with the Hungarian price, then the mean of the months. The difference is between monthly average prices: Hungary minus the other zone. The share of hours with the same price is the twelve-month mean.")]);
    } else if (k === "carbon") {
      const f = Q.rows[0], l = Q.rows[n - 1], u = " g/kWh", fu = (x) => EU.FUEL[x][en ? 1 : 0].toLowerCase();
      a = t("A legnagyobb: " + nm(f.z) + ", " + N(f.v) + u + ". A legkisebb: " + nm(l.z) + ", " + N(l.v) + u + ".", "The highest: " + nm(f.z) + ", " + N(f.v) + u + ". The lowest: " + nm(l.z) + ", " + N(l.v) + u + ".");
      p.push(t("Az országok közti különbség " + P(100 * Q.why[Q.lead]) + "-át egyetlen forrás magyarázza: " + fu(Q.lead) + ".", "A single source explains " + P(100 * Q.why[Q.lead]) + " of the differences between countries: " + fu(Q.lead) + "."));
      p.push((hu ? t("Magyarország: " + N(hu.v) + u + ". ", "Hungary: " + N(hu.v) + u + ". ") : "") + t("A vizsgált országok közös átlaga " + N(Q.avg) + u + ".", "The combined average of these countries is " + N(Q.avg) + u + "."));
      p.push(t("Ez a saját termelésre igaz. Az import más összetételű lehet.", "This describes domestic generation. Imports may have a different mix."));
      meta.push([t("Időszak", "Period"), new Date(Q.from).toLocaleDateString(en ? "en-GB" : "hu-HU", { month: "long", day: "numeric", timeZone: "Europe/Budapest" }) + " – " + new Date(Q.to - 1).toLocaleDateString(en ? "en-GB" : "hu-HU", { month: "long", day: "numeric", timeZone: "Europe/Budapest" }) + t(". Egy hét: más évszakban más lehet a sorrend.", ". One week: the order can differ in other seasons.")]);
      meta.push([t("Lefedettség", "Coverage"), t(n + " ország, legalább 4 teljes nappal.", n + " countries with at least 4 complete days.") + (Q.out.length ? t(" Kimarad: ", " Left out: ") + names(Q.out) + "." : "")]);
      if (Q.short.length) meta.push([t("Hiányos termelés", "Incomplete generation"), names(Q.short) + t(": a közölt termelés és import a fogyasztás " + SHORT + " %-át sem éri el, ezért az összetétel nem megbízható.", ": reported generation and imports do not even reach " + SHORT + "% of demand, so the mix is not reliable.")]);
      const free = Q.rows.filter((r) => !r.checked).map((r) => r.z); if (free.length) meta.push([t("Nem ellenőrizhető", "Cannot be checked"), names(free) + t(": a fogyasztás vagy valamelyik határ adata hiányzik, ezért nem látszik, teljes-e a közölt termelés.", ": demand or some border data are missing, so it is not visible whether reported generation is complete.")]);
      meta.push([t("Számítás", "Method"), t("Becslés. Az erőműfajták termelése szorozva az IPCC életciklus-tényezőivel (AR5, középső értékek), osztva az összes termeléssel. A szivattyúzás nem számít bele. Az „egyéb” forrás tényezője feltevés.", "An estimate. Generation by source multiplied by the IPCC life-cycle factors (AR5, medians), divided by total generation. Pumping is not included. The factor for “other” is an assumption.") + (Q.other.length ? t(" Ez adja az érték nagyobb részét itt: ", " It makes up most of the value here: ") + names(Q.other) + "." : "")]);
    } else {
      const f = Q.rows[0], w = " s";
      a = f.low ? t("Itt volt a legtöbb hónapban " + LOW + w + " alatt: " + nm(f.z) + (f.low === f.n ? ", az utolsó " + f.n + " hónap mindegyikében." : ", az utolsó " + f.n + " hónapból " + f.low + " hónapban."), "Below " + LOW + w + " in the most months: " + nm(f.z) + (f.low === f.n ? ", in all of the last " + f.n + " months." : ", in " + f.low + " of the last " + f.n + " months.")) : t("Az utolsó tizenkét hónapban egyik országban sem ment a havi átlag " + LOW + w + " alá.", "In the last twelve months no country had a monthly average below " + LOW + w + ".");
      p.push(t("A mutató azt mondja meg, hány másodpercig fedezné a forgó gépek mozgási energiája az ország termelését.", "The figure shows for how many seconds the kinetic energy of the rotating machines would cover the country’s generation."));
      p.push(t("Az ENTSO-E országonként legalább " + LOW + " másodpercet javasol arra az esetre, ha a közös európai hálózat szétesik. " + n + " országból " + Q.hit + " helyen volt ennél alacsonyabb hónap.", "ENTSO-E recommends at least " + LOW + " seconds per country in case the interconnected European grid splits. " + Q.hit + " of " + n + " places had a lower month."));
      if (hu) p.push(t("Magyarország átlaga " + N(hu.v, 1) + w + ", a legalacsonyabb hónapja " + N(hu.lo, 1) + w + " (" + month(hu.when, false) + ").", "Hungary’s average is " + N(hu.v, 1) + w + ", its lowest month " + N(hu.lo, 1) + w + " (" + month(hu.when, true) + ")."));
      meta.push([t("Időszak", "Period"), t("A válasz: ", "The answer: ") + span(Q.last) + t(". A színes sáv: ", ". The coloured strip: ") + span(Q.keys) + "."]);
      meta.push([t("Lefedettség", "Coverage"), t(n + " ország vagy terület. Dánia két része két külön hálózathoz tartozik, ezért külön szerepel.", n + " countries or areas. The two parts of Denmark belong to different grids, so they are shown separately.") + (Q.out.length ? t(" Kevés adat miatt kimarad: ", " Left out for lack of data: ") + names(Q.out) + "." : "") + (Q.short.length ? t(" Hiányos termelési adat miatt kimarad: ", " Left out because generation data are incomplete: ") + names(Q.short) + "." : "")]);
      meta.push([t("Bizonytalanság", "Uncertainty"), t("Becslés, nem mérés. A gépek jellemzőinek ±" + N(100 * SENS) + " %-os eltérésével számolva " + Q.few + " és " + Q.many + " közé esik azoknak a helyeknek a száma, ahol volt " + LOW + w + " alatti hónap. A soroknál a kisebb szám ugyanezt a sávot mutatja.", "An estimate, not a measurement. Varying the machine parameters by ±" + N(100 * SENS) + "%, between " + Q.few + " and " + Q.many + " places had a month below " + LOW + w + ". The smaller figure in each row shows the same range.")]);
      meta.push([t("Számítás", "Method"), t("Az erőműfajták termeléséből és tipikus tehetetlenségi állandójából becsült mozgási energia osztva az összes közölt termeléssel, havi átlagban. A nap- és szélerőműveknek nincs a hálózathoz kötött forgó tömegük. A szinkronkompenzátorok, a motorok és a nem közölt erőművek nem szerepelnek benne. Az ENTSO-E ajánlása a gépek névleges teljesítményéhez is viszonyíthat, ezért a " + LOW + w + " itt tájékoztató határ.", "Kinetic energy estimated from generation by source and typical inertia constants, divided by all reported generation, as monthly averages. Solar and wind plants have no rotating mass tied to the grid. Synchronous condensers, motors and unreported plants are not included. The ENTSO-E recommendation may use rated capacity as its base, so the " + LOW + w + " line is indicative here.")]);
    }
    return { q: TITLE[k][en ? 1 : 0], a: glue(a), p: p.map(glue), meta: meta.map((x) => [x[0], glue(x[1])]) };
  }

  // ================================================================ ábrák: a gfeuan.js eszközeivel (kit)
  const depth = (c) => Math.max(0.06, Math.min(1, (c - 0.2) / 0.8)), full = (h) => Math.max(0.12, Math.min(1, (h - 1) / 5));
  function views(K) {
    const { t, N, sign, scale, grid, axis, strip, row, head, key, list, left, span, unit, en } = K;
    /** Évszámok a hónapsáv fölé; keskeny helyen minden második. */
    const years = (keys) => { const y = keys.map((k, i) => [k, i]).filter((x) => x[0].slice(5) === "01").map((x) => [x[0].slice(0, 4), x[1]]); return '<span class="ea-ax yr">' + y.filter((_, i) => y.length <= 5 || i % 2 === 0).map((x) => "<span " + left(100 * x[1] / keys.length) + ">" + x[0] + "</span>").join("") + "</span>"; };
    const fu = (f) => EU.FUEL[f][en() ? 1 : 0], ab = (f) => TINY[f][en() ? 1 : 0], months = () => t("Hónapról hónapra", "Month by month");
    return {
      keys: ["prices", "carbon", "mass"], ids: { prices: "kerdes-arak", carbon: "kerdes-co2", mass: "kerdes-forgotomeg" }, title: TITLE, answer,
      link: { prices: ["adatelemzesek/arak-europaban.html", "Árak Európában: a magyar ár és a többi zóna", "Prices in Europe: Hungary and the other zones"], mass: ["stabilitas.html#forgotomeg", "Forgó tömeg: magyarázat és részletes adatok", "Rotating mass: explanation and details"] },
      draw: {
        prices(Q) {
          const S = scale(Math.min(0, ...Q.rows.map((r) => r.gap).filter(num)), Math.max(1, ...Q.rows.map((r) => r.gap).filter(num)));
          return key([["c1", t("gyenge", "weak")], ["c9", t("szoros együttmozgás", "close link")], ["no", t("nincs adat", "no data")], ["", t("azonos: azonos árú órák aránya", "same: share of hours with the same price")]]) + list("prices", Q, { two: true, how: "ends", word: ["árzóna", "zones"] }, head([[months(), years(Q.keys)], [unit(t("Magyar ár a zónáéhoz képest", "Hungarian price compared with the zone")), axis(S, (v) => sign(v))]], t("Korreláció", "Correlation")),
            (r) => row(r, [strip(r.cells.map((v) => (num(v) ? ["c", depth(v)] : null))), num(r.gap) ? grid(S) + '<i class="br ' + (r.gap < 0 ? "p" : "g") + '" ' + span(S.at(0), S.at(r.gap)) + "></i>" : ""], N(r.corr, 2), num(r.same) ? t("azonos: ", "same: ") + EU.pct(r.same, en()) : ""));
        },
        carbon(Q) {
          const S = scale(0, Q.rows[0].v), on = FUELS.filter((f) => Q.rows.some((r) => (r.parts[f] || 0) >= 1));
          return key(on.map((f) => ["f-" + f, fu(f).toLowerCase()]).concat([["nn", t("közös átlag", "combined average")]])) + list("carbon", Q, { how: "ends" }, head([[t("Hozzájárulás forrásonként, g/kWh", "Contribution by source, g/kWh"), axis(S, (v) => N(v))]], "g/kWh"),
            (r) => { let x = 0; return row(r, [grid(S) + FUELS.filter((f) => r.parts[f] > 0).map((f) => { const a = x; x += r.parts[f]; return '<i class="br sg f-' + f + '" ' + span(S.at(a), S.at(x)) + "></i>"; }).join("") + '<i class="nn" ' + left(S.at(Q.avg)) + "></i>"], N(r.v), ab(r.top) + ": " + EU.pct(100 * r.parts[r.top] / r.v, en())); });
        },
        mass(Q) {
          const S = scale(0, Math.max(...Q.rows.map((r) => r.hi)));
          return key([["g", t(LOW + " s alatt", "below " + LOW + " s")], ["c1", t("kevés", "little")], ["c9", t("sok forgó tömeg", "much rotating mass")], ["no", t("nincs adat", "no data")], ["rg", t("legkisebb és legnagyobb hónap", "lowest and highest month")]]) + list("mass", Q, { two: true, how: "head", word: ["ország és terület", "countries and areas"] }, head([[months(), years(Q.keys)], [t("Az utolsó 12 hónap, másodperc", "Last 12 months, seconds"), axis(S, (v) => N(v))]], t(LOW + " s alatt", "Below " + LOW + " s")),
            (r) => row(r, [strip(r.cells.map((v) => (num(v) ? (v < LOW ? ["g", 1] : ["c", full(v)]) : null))), grid(S) + '<i class="nn" ' + left(S.at(LOW)) + '></i><i class="ln" ' + span(S.at(r.lo), S.at(r.hi)) + '></i><i class="dt ' + (r.v < LOW ? "g" : "p") + '" ' + left(S.at(r.v)) + "></i>"], r.low + t(" hónap", r.low === 1 ? " month" : " months"), r.least === r.most ? "" : t("sáv: ", "range: ") + r.least + "–" + r.most));
        }
      },
      table: {
        prices: (Q, h) => { const ys = Object.keys(Q.keys.reduce((o, k) => { o[k.slice(0, 4)] = 1; return o; }, {})); return h.th([t("Árzóna", "Zone"), t("Együttmozgás, 12 hónap", "Correlation, 12 months"), t("Magyar ár eltérése, €/MWh", "Hungarian price difference, €/MWh"), t("Azonos árú órák, %", "Hours with the same price, %")].concat(ys)) + Q.rows.map((r) => "<tr>" + h.z(r) + h.c(r.corr, 2) + h.c(r.gap, 1) + h.c(r.same, 1) + ys.map((y) => { const c = r.cells.filter((v, i) => num(v) && Q.keys[i].slice(0, 4) === y); return h.c(c.length >= 6 ? mean(c) : null, 2); }).join("") + "</tr>").join(""); },
        carbon: (Q, h) => h.th([t("Ország", "Country"), "g/kWh"].concat(FUELS.map((f) => fu(f) + ", g/kWh"), [t("Napi termelés, GWh", "Daily generation, GWh"), t("Teljes nap", "Complete days")])) + Q.rows.map((r) => "<tr>" + h.z(r) + h.c(r.v) + FUELS.map((f) => h.c(r.parts[f], 1)).join("") + h.c(r.gwh) + h.c(r.n) + "</tr>").join(""),
        mass: (Q, h) => h.th([t("Ország, terület", "Country, area"), t("Átlag, s", "Average, s"), t("Legkisebb hónap, s", "Lowest month, s"), t("Legnagyobb hónap, s", "Highest month, s"), t("Hónap " + LOW + " s alatt", "Months below " + LOW + " s"), t("Sáv", "Range")].concat(Q.last)) + Q.rows.map((r) => "<tr>" + h.z(r) + h.c(r.v, 2) + h.c(r.lo, 2) + h.c(r.hi, 2) + h.c(r.low) + "<td>" + r.least + "–" + r.most + "</td>" + r.cells.slice(-Q.last.length).map((v) => h.c(v, 1)).join("") + "</tr>").join("")
      },
      tip: (k, Q, r, i) => { const v = r.cells[i]; return k === "prices" ? { v: N(v, 2), u: t("együttmozgás", "correlation"), x: month(Q.keys[i], en()) } : { v: N(v, 1), u: t("s forgó tömeg", "s of rotating mass"), x: month(Q.keys[i], en()) }; },
      /** Ígéret kérdésenként; a havi forgótömeg-táblák (kb. 80 kis fájl) csak akkor töltődnek, amikor a kérdés a képernyő közelébe ér (lazy). */
      lazy: { mass: 1 },
      load: {
        prices: (get) => get("history.json").then(prices),
        carbon: (get, m, C, home) => Promise.resolve(carbon(m, C, home)),
        mass: (get, m, C, home) => get("hist/manifest.json").then((M) => {
          const map = massZones(M && M.zones || {}), parts = [].concat(...Object.values(map)), T = {}, one = (p, c) => { const f = "m/" + p + "/" + c + ".json", h = M.files && M.files[f]; return get("hist/" + f + (h ? "?v=" + h : "")); };
          return Promise.all(parts.map((p) => Promise.all([one(p, "inertia"), one(p, "inv_gen")]).then((x) => { T[p] = { e: x[0], g: x[1] }; }))).then(() => mass(T, map, Date.parse(M.generated_utc) || Date.now(), carbon(m, C, home).short));
        })
      }
    };
  }
  A.more.push(views);
  return { prices, carbon, mass, massZones, answer, month, FUELS, TITLE, LOW, SENS, SHORT, YEAR, FEW };
});
