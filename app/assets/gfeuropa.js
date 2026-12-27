/* EuroPhase – a főoldal élő Európa-térképe (E09, L1): rétegváltó, 24 órás visszajátszás, keresés, fő számok, „Mi a különös ma?”.
   Adat: countries.json (termelés, fogyasztás), europe.json (ár, áramlás), engineer.json (Magyarország), frequency.json; az erőművek
   plants-eu.json és plants3.json, csak a réteg megnyitásakor. Térkép: gfeumap.js.
   Szabályok: a hiányzó adat nem nulla (sraffozott terület, „nincs adat”); a „most” az az óra, amelyre a termelés nagy része már megérkezett;
   a pontok sűrűsége a teljesítménnyel arányos, a sebességük állandó, az irányuk az áramlásé.
   A számoló rész böngésző nélkül is fut (tests/test_gfeuropa.js). Magyar és angol. Global: GFEuropa. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api; else root.GFEuropa = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const num = (v) => typeof v === "number" && isFinite(v), H = 36e5, rad = Math.PI / 180;
  const MAP = root && root.GFEuMap || (typeof require === "function" ? require("./gfeumap.js") : null);

  // ================================================================ országok és árzónák
  const NAMES = {
    AL: ["Albánia", "Albania"], AT: ["Ausztria", "Austria"], BA: ["Bosznia-Hercegovina", "Bosnia and Herzegovina"], BE: ["Belgium", "Belgium"], BG: ["Bulgária", "Bulgaria"],
    CH: ["Svájc", "Switzerland"], CY: ["Ciprus", "Cyprus"], CZ: ["Csehország", "Czechia"], DE_LU: ["Németország–Luxemburg", "Germany–Luxembourg"], DK: ["Dánia", "Denmark"],
    EE: ["Észtország", "Estonia"], ES: ["Spanyolország", "Spain"], FI: ["Finnország", "Finland"], FR: ["Franciaország", "France"], GB: ["Egyesült Királyság", "United Kingdom"],
    GR: ["Görögország", "Greece"], HR: ["Horvátország", "Croatia"], HU: ["Magyarország", "Hungary"], IE: ["Írország", "Ireland"], IT: ["Olaszország", "Italy"], LT: ["Litvánia", "Lithuania"],
    LV: ["Lettország", "Latvia"], MD: ["Moldova", "Moldova"], ME: ["Montenegró", "Montenegro"], MK: ["Észak-Macedónia", "North Macedonia"], NL: ["Hollandia", "Netherlands"],
    NO: ["Norvégia", "Norway"], PL: ["Lengyelország", "Poland"], PT: ["Portugália", "Portugal"], RO: ["Románia", "Romania"], RS: ["Szerbia", "Serbia"], SE: ["Svédország", "Sweden"],
    SI: ["Szlovénia", "Slovenia"], SK: ["Szlovákia", "Slovakia"], UA: ["Ukrajna", "Ukraine"], XK: ["Koszovó", "Kosovo"], TR: ["Törökország", "Türkiye"], BY: ["Belarusz", "Belarus"],
    NO_1: ["Norvégia NO1 (délkelet)", "Norway NO1 (south-east)"], NO_2: ["Norvégia NO2 (délnyugat)", "Norway NO2 (south-west)"], NO_3: ["Norvégia NO3 (közép)", "Norway NO3 (centre)"],
    NO_4: ["Norvégia NO4 (észak)", "Norway NO4 (north)"], NO_5: ["Norvégia NO5 (nyugat)", "Norway NO5 (west)"],
    SE_1: ["Svédország SE1 (észak)", "Sweden SE1 (north)"], SE_2: ["Svédország SE2 (közép-észak)", "Sweden SE2 (centre-north)"], SE_3: ["Svédország SE3 (közép-dél)", "Sweden SE3 (centre-south)"],
    SE_4: ["Svédország SE4 (dél)", "Sweden SE4 (south)"], DK_1: ["Dánia DK1 (nyugat)", "Denmark DK1 (west)"], DK_2: ["Dánia DK2 (kelet)", "Denmark DK2 (east)"],
    IT_NORD: ["Észak-Olaszország", "Northern Italy"], IT_CNOR: ["Olaszország, közép-észak", "Italy, centre-north"], IT_CSUD: ["Olaszország, közép-dél", "Italy, centre-south"],
    IT_SUD: ["Olaszország, dél", "Italy, south"], IT_CALA: ["Calabria", "Calabria"], IT_SICI: ["Szicília", "Sicily"], IT_SARD: ["Szardínia", "Sardinia"]
  };
  const SPLIT = { NO: ["NO_1", "NO_2", "NO_3", "NO_4", "NO_5"], SE: ["SE_1", "SE_2", "SE_3", "SE_4"], DK: ["DK_1", "DK_2"], IT: ["IT_NORD", "IT_CNOR", "IT_CSUD", "IT_SUD", "IT_CALA", "IT_SICI", "IT_SARD"] };
  const PARENT = {}; Object.keys(SPLIT).forEach((c) => SPLIT[c].forEach((z) => { PARENT[z] = c; }));
  const COUNTRIES = Object.keys(NAMES).filter((z) => !PARENT[z] && z !== "TR" && z !== "BY");
  const name = (z, en) => (NAMES[z] ? NAMES[z][en ? 1 : 0] : z);

  // ================================================================ napállás (NOAA közelítő képlete, mint a gfsolarday.js-ben)
  /** Hol áll a nap: deklináció (rad) és az a hosszúság (fok), ahol éppen delel. */
  function sun(ms) {
    const d = new Date(ms), doy = Math.floor((ms - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1, h = (ms % 864e5) / H, g = 2 * Math.PI / 365 * (doy - 1 + (h - 12) / 24), c = Math.cos, s = Math.sin;
    const eqt = 229.18 * (0.000075 + 0.001868 * c(g) - 0.032077 * s(g) - 0.014615 * c(2 * g) - 0.040849 * s(2 * g));
    return { d: 0.006918 - 0.399912 * c(g) + 0.070257 * s(g) - 0.006758 * c(2 * g) + 0.000907 * s(2 * g) - 0.002697 * c(3 * g) + 0.00148 * s(3 * g), l: 180 - (h * 60 + eqt) / 4 };
  }
  const elev = (lat, lon, S) => Math.asin(Math.max(-1, Math.min(1, Math.sin(lat * rad) * Math.sin(S.d) + Math.cos(lat * rad) * Math.cos(S.d) * Math.cos((lon - S.l) * rad)))) / rad;
  /** A térkép koordinátáiból szélesség és hosszúság (a project fordítottja). */
  function unproject(x, y) {
    const P = MAP.proj, c = P[0] * rad, a = (x - P[3]) / P[2], b = -(y - P[4]) / P[2], r = Math.hypot(a, b); if (!r) return [P[0], P[1]];
    const k = 2 * Math.asin(Math.min(1, r / 2));
    return [Math.asin(Math.cos(k) * Math.sin(c) + b * Math.sin(k) * Math.cos(c) / r) / rad, P[1] + Math.atan2(a * Math.sin(k), r * Math.cos(c) * Math.cos(k) - b * Math.sin(c) * Math.sin(k)) / rad];
  }
  // országok közepe a feliratok helyéből; a felosztott országé a zónák mérettel súlyozott közepe (z: a legnagyobb zóna, ide kerül az országérték köre)
  const CENTER = {};
  if (MAP) Object.keys(MAP.labels).forEach((z) => { const c = PARENT[z] || z, l = MAP.labels[z], q = CENTER[c] = CENTER[c] || { z, r: 0, x: 0, y: 0, w: 0 }, w = l[2] * l[2]; if (l[2] > q.r) { q.r = l[2]; q.z = z; } q.x += w * l[0]; q.y += w * l[1]; q.w += w; });
  Object.keys(CENTER).forEach((c) => { const q = CENTER[c], g = unproject(q.x / q.w, q.y / q.w); CENTER[c] = { z: q.z, lat: g[0], lon: g[1] }; });

  // ================================================================ hamis nulla: a forrás fényes nappalra is pontosan 0 MW naptermelést közöl
  const BRIGHT = 5, FLEET = 100;                                              // fok a látóhatár fölött; MW, ekkora csúcs fölött a déli nulla nem lehet valódi
  /** A naperőművi sor a hihetetlen nullák nélkül. Ahol a tárolt napokban volt legalább 100 MW, ott egy napsütéses órát is tartalmazó nullasor nappali órái hiánynak
      számítanak; ahol az egész sor nulla, ott az ország valójában nem közöl naptermelést (null). Az éjszakai nulla marad. A kihagyott órák: m.odd. */
  function doubt(m, z, a) {
    const l = MAP && MAP.labels[z], g = l ? unproject(l[0], l[1]) : CENTER[z] ? [CENTER[z].lat, CENTER[z].lon] : null; if (!g) return a;
    const top = Math.max(...a.filter(num)), up = (i, add) => elev(g[0], g[1], sun(Date.parse(m.ts[i]) + add * H)), bright = (i) => a[i] === 0 && up(i, 0.5) >= BRIGHT;
    if (top > 0 && top < FLEET) return a;
    if (!top) { if (a.filter((v, i) => bright(i)).length < 3) return a; m.odd[z] = { none: true }; return null; }
    const out = a.slice();
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== 0) continue;
      let j = i, on = false; while (j < a.length && a[j] === 0) { on = on || bright(j); j++; }
      for (let k = i; on && k < j; k++) if (Math.max(up(k, 0), up(k, 1)) > 0) { out[k] = null; (m.odd[z] = m.odd[z] || { at: {} }).at[k] = 1; }
      i = j;
    }
    return out;
  }

  /** Ha legalább két erőműfajta ugyanabban az órában legalább 100 MW-ról pontosan 0-ra esik, az nem leállás, hanem adathiba: amíg a sor nulla, hiánynak számít. */
  function drops(m, z, g) {
    const F = Object.keys(g).filter((f) => f !== "solar");
    for (let i = 1; i < m.ts.length; i++) {
      const hit = F.filter((f) => g[f][i] === 0 && g[f][i - 1] >= FLEET); if (hit.length < 2) continue;
      hit.forEach((f) => { const a = g[f] = g[f].slice(); for (let k = i; k < a.length && a[k] === 0; k++) { a[k] = null; const o = m.odd[z] = m.odd[z] || {}; (o.drop = o.drop || {})[k] = 1; } });
    }
  }
  /** Magyarázat a kihagyott nullákhoz egy vagy több országra, a [from, to] órákra; ha nincs ilyen, üres. */
  function doubtNote(m, zones, from, to, en) {
    const at = (z, k) => m.odd[z] && m.odd[z][k] && Object.keys(m.odd[z][k]).some((i) => i >= from && i <= to), hit = (z) => at(z, "at"), some = zones.filter(hit), none = zones.filter((z) => m.odd[z] && m.odd[z].none);
    if (some.length) return en ? "The source reports 0 MW of solar output even in daylight" + (zones.length > 1 ? " for " + some.map((z) => name(z, en)).join(", ") : "") + ". That is not credible, so it counts as missing."
      : "A forrás " + (zones.length > 1 ? some.map((z) => name(z, en)).join(", ") + " naptermelését" : "a naptermelést") + " nappalra is 0 MW-nak közli. Ez nem hihető, ezért hiánynak számít.";
    if (zones.length > 1) return "";
    return [at(zones[0], "drop") && (en ? "The source reports 0 MW for several plant types at once. That is not credible, so it counts as missing." : "A forrás egyszerre több erőműfajtára is 0 MW-ot közöl. Ez nem hihető, ezért hiánynak számít."),
      none.length && (en ? "The source reports 0 MW of solar output for every hour, so it is not shown." : "A forrás a naptermelést minden órára 0 MW-nak közli, ezért nem mutatjuk.")].filter(Boolean).join(" ");
  }

  // ================================================================ adatmodell: minden sor ugyanarra az órasorra igazítva
  const FACTORS = { nuclear: 12, gas: 490, coal: 820, solar: 48, wind: 11, bio: 230, hydro: 24, other: 700 };
  function align(ts, from, arr) {
    if (!arr) return null;
    if (from === ts) return arr;
    const at = {}; from.forEach((t, i) => { at[t] = i; });
    return ts.map((t) => (t in at ? arr[at[t]] : null));
  }
  function model(C, E, X, nowMs) {
    const ts = C && C.hourly_ts || X && X.hourly_ts || E && E.ts || [];
    const m = { ts, g: {}, l: {}, price: {}, flows: [], odd: {}, factors: C && C.co2 && C.co2.factors || X && X.co2 && X.co2.factors || FACTORS, now: -1, from: 0, to: 0, whole: !!(C && C.zones) };   // whole: megvan az európai termelés; enélkül csak Magyarországé ismert, és az nem Európa összege
    const add = (z, src, gen, load) => {
      const g = {}; Object.keys(gen || {}).forEach((f) => {
        const a = align(ts, src, gen[f]); if (!a || !a.some(num)) return;
        g[f] = f === "solar" || f === "wind" ? a.map((v) => (num(v) ? Math.max(0, v) : null)) : a;       // az éjszakai önfogyasztás nem termelés
        if (f === "solar" && !(g[f] = doubt(m, z, g[f]))) delete g[f];
      });
      drops(m, z, g);
      if (Object.keys(g).length) m.g[z] = g;
      const l = load && align(ts, src, load.actual); if (l && l.some(num)) m.l[z] = l;
    };
    if (C) Object.keys(C.zones || {}).forEach((z) => add(z, ts, C.zones[z].generation, C.zones[z].load));
    if (X) add("HU", X.hourly_ts, X.generation, X.load);
    if (E) {
      Object.keys(E.zones || {}).forEach((z) => { const a = align(ts, E.ts, E.zones[z]); if (a && a.some(num)) m.price[z] = a; });
      (E.flows || []).forEach((p) => { const a = align(ts, E.flow_ts || E.ts, p.mw); if (a && a.some(num)) m.flows.push({ a: p.a, b: p.b, key: p.a + "-" + p.b, mw: a }); });
    }
    m.now = latest(m, nowMs); m.to = m.now; m.from = Math.max(0, m.now - 23);
    return m;
  }
  /** Összes termelés egy sorból; ha egy máskor közölt erőműfajta hiányzik, az összeg sem ismert. */
  function row(g, i) {
    if (!g) return null;
    let s = 0;
    for (const f in g) { if (!num(g[f][i])) return null; s += g[f][i]; }
    return s > 0 ? s : null;
  }
  /** Ország termelése: a közölt országsor, ennek híján az összes árzónájának összege. */
  function gen(m, z, i) {
    const own = row(m.g[z], i);
    if (own != null || !SPLIT[z]) return own;
    let s = 0; for (const p of SPLIT[z]) { const v = row(m.g[p], i); if (v == null) return null; s += v; }
    return s;
  }
  function part(m, z, i, fuels) {
    const g = m.g[z];
    if (g && row(g, i) != null) { const has = fuels.filter((f) => g[f]); return has.length ? has.reduce((s, f) => s + g[f][i], 0) : null; }
    if (!SPLIT[z]) return null;
    let s = null; for (const p of SPLIT[z]) { const v = part(m, p, i, fuels); if (v != null) s = (s || 0) + v; }
    return gen(m, z, i) == null ? null : s;
  }
  /** Az arányok alapja: a termelő erőműfajták összege. A szivattyúzás és az önfogyasztás negatív sora nem csökkenti, különben az arány 100 % fölé mehetne. */
  function made(m, z, i) {
    if (gen(m, z, i) == null) return null;
    const list = row(m.g[z], i) != null ? [m.g[z]] : SPLIT[z].map((p) => m.g[p]);
    return list.reduce((s, g) => Object.keys(g).reduce((a, f) => a + Math.max(0, g[f][i]), s), 0);
  }
  const share = (m, z, i) => { const a = made(m, z, i), v = a == null ? null : part(m, z, i, ["solar", "wind"]); return v == null ? null : 100 * v / a; };
  const load = (m, z, i) => { const l = m.l[z]; return l && num(l[i]) ? l[i] : null; };
  function co2(m, z, i) {
    const list = m.g[z] ? [m.g[z]] : (SPLIT[z] || []).map((p) => m.g[p]);
    let a = 0, b = 0;
    for (const g of list) { if (!g || row(g, i) == null) return null; for (const f in g) if (m.factors[f] != null) { const v = Math.max(0, g[f][i]); a += v * m.factors[f]; b += v; } }
    return b > 0 ? a / b : null;
  }
  const price = (m, z, i) => (m.price[z] && num(m.price[z][i]) ? m.price[z][i] : null);
  /** Szivattyús tározók (storage.json) a modell óráihoz igazítva: m.sto[z] = { gen, pump }; mindkettő ≥ 0, a hiányzó óra null, a nem közölt irány maga null. */
  function addStorage(m, S) {
    m.sto = {}; m.spike = {};
    Object.keys(S && S.zones || {}).forEach((z) => { const o = {}; ["gen", "pump"].forEach((k) => { const a = credible(m, z, align(m.ts, S.hourly_ts, S.zones[z][k])); o[k] = a && a.some(num) ? a : null; }); if (o.gen || o.pump) m.sto[z] = o; });
    return m;
  }
  /** Egy-egy órára a forrás lehetetlenül nagy tározóértéket is közöl (2026-12-26: Ausztria 60 061 MW). 15 000 MW fölött, vagy ha legalább 1000 MW és a sor szokásos
      nagy értékének (a nem nulla órák 95. százaléka) ötszörösénél is több, az érték hiánynak számít. A kihagyott érték: m.spike[z][óra]. */
  const CAP = 15000, JUMP = 5;
  function credible(m, z, a) {
    if (!a) return a; const v = a.filter((x) => num(x) && x > 0).sort((x, y) => x - y), q = v.length >= 12 ? v[Math.floor(0.95 * (v.length - 1))] : Infinity;
    return a.map((x, i) => { if (!num(x) || !(x > CAP || x >= 1000 && x > JUMP * q)) return x; (m.spike[z] = m.spike[z] || {})[i] = x; return null; });
  }
  /** Egy ország szivattyús tározói egy órában: { gen, pump } (null: abban az órában nem közölt irány); null, ha az ország egyáltalán nem közöl ilyen adatot. */
  function store(m, z, i) {
    const S = m && m.sto || {}, list = S[z] ? [z] : (SPLIT[z] || []).filter((p) => S[p]); if (!list.length) return null;
    const sum = (k) => { const h = list.filter((p) => S[p][k]); if (!h.length) return null; let s = 0; for (const p of h) { if (!num(S[p][k][i])) return null; s += S[p][k][i]; } return s; };
    return { gen: sum("gen"), pump: sum("pump") };
  }
  /** Van, aki egy órára csak az egyik irányt közli: azt, amerre a tározó épp dolgozik (2026-ban Szlovákia, Belgium, Norvégia és az olasz zónák).
      Ott a másik irány hiánya a közlés módja, nem kimaradt óra; nullának ettől még nem vesszük. */
  function oneWay(m, z) {
    const S = m && m.sto || {}, list = S[z] ? [z] : (SPLIT[z] || []).filter((p) => S[p]);
    return list.some((p) => { const g = S[p].gen, u = S[p].pump; if (!g || !u) return false; let one = 0, any = 0; g.forEach((v, i) => { const a = num(v), b = num(u[i]); if (a || b) any++; if (a !== b) one++; }); return any > 0 && one >= any / 2; });
  }
  /** Az alak értéke; ha az árzónára nincs termelési adat, de az országra van, az ország értéke áll ott. */
  const of = (fn, m, z, i) => { const v = fn(m, z, i); return v == null && PARENT[z] && fn !== price ? fn(m, PARENT[z], i) : v; };

  /** A „most”: a legutóbbi óra, amelyre a szokásos termelés legalább 90 %-a megérkezett. Egy-egy kimaradó ország nem tartja vissza az egészet:
      legfeljebb hat órát lépünk vissza attól az órától, amelyre az országok fele már jelentett. A hamis nulla megjött, csak hibás: arra nem érdemes várni. */
  function latest(m, nowMs) {
    const bad = (z, i) => { const o = m.odd[z]; return !!o && !!(o.at && o.at[i] || o.drop && o.drop[i]); }, came = (z, i) => gen(m, z, i) != null || bad(z, i);
    const n = m.ts.length; if (!n) return -1;
    const W = {};
    COUNTRIES.forEach((z) => { let s = 0, k = 0; for (let i = 0; i < n; i++) { const v = gen(m, z, i); if (v != null) { s += v; k++; } } if (k) W[z] = s / k; });
    const list = Object.keys(W), all = list.reduce((s, z) => s + W[z], 0);
    let top = -1;
    for (let i = n - 1; i >= 0 && top < 0; i--) if (list.filter((z) => came(z, i)).length * 2 >= list.length && list.length) top = i;
    if (top < 0) { const t = nowMs || Date.now(); for (let i = n - 1; i >= 0; i--) if (Date.parse(m.ts[i]) <= t) return i; return n - 1; }
    let best = top, cov = -1;
    for (let i = top; i >= Math.max(0, top - 6); i--) {
      const c = list.reduce((s, z) => s + (came(z, i) ? W[z] : 0), 0) / all;
      if (c >= 0.9) return i;
      if (c > cov + 0.001) { cov = c; best = i; }
    }
    return best;
  }
  /** Európai összeg egy órára: melyik ország van benne, és ki hiányzik a szokásosak közül. */
  function totals(m, i) {
    const out = { gen: 0, inv: 0, base: 0, n: 0, missing: [], share: null };
    COUNTRIES.forEach((z) => {
      const v = gen(m, z, i);
      if (v == null) { for (let k = Math.max(0, m.now - 47); k <= m.now; k++) { const w = gen(m, z, k); if (w != null) { out.missing.push([z, w]); break; } } return; }
      out.gen += v; out.n++;
      const p = part(m, z, i, ["solar", "wind"]); if (p != null) { out.inv += p; out.base += made(m, z, i); }
    });
    out.missing = out.missing.sort((a, b) => b[1] - a[1]).map((x) => x[0]);     // a legnagyobb hiányzó áll elöl
    if (out.base) out.share = 100 * out.inv / out.base;
    if (!out.n || !m.whole) out.gen = out.share = null;
    return out;
  }
  function extremes(m, i) {
    const list = Object.keys(m.price).filter((z) => NAMES[z] && !SPLIT[z] && price(m, z, i) != null);
    if (!list.length) return null;
    const v = list.map((z) => price(m, z, i)), at = (x) => ({ v: x, zones: list.filter((z) => Math.abs(price(m, z, i) - x) < 0.005) });
    return { hi: at(Math.max(...v)), lo: at(Math.min(...v)) };
  }
  /** Áramlások egy órára, nagyság szerint: from → to, pozitív MW. A hiányzó határ kimarad, nem nulla. */
  function flows(m, i) {
    return m.flows.filter((p) => num(p.mw[i])).map((p) => (p.mw[i] >= 0 ? { key: p.key, from: p.a, to: p.b, mw: p.mw[i] } : { key: p.key, from: p.b, to: p.a, mw: -p.mw[i] })).sort((a, b) => b.mw - a.mw);
  }
  const short = (z) => (z === "IT_NORD" ? "IT" : z);
  /** Egy ország határai: honnan jön, hová megy, és a kettő különbsége (ha minden határáról van adat). */
  function partners(m, z, i) {
    const all = m.flows.filter((p) => p.a === z || p.b === z), got = flows(m, i).filter((f) => f.from === z || f.to === z);
    if (!got.length) return null;
    const inn = got.filter((f) => f.to === z).map((f) => ({ z: f.from, mw: f.mw })), out = got.filter((f) => f.from === z).map((f) => ({ z: f.to, mw: f.mw }));
    const sum = (a) => a.reduce((s, x) => s + x.mw, 0);
    return { in: inn, out: out, net: all.length === got.length ? sum(inn) - sum(out) : null };
  }

  // ================================================================ a mozgás: K / teljesítmény a pontok távolsága, a sebesség állandó
  const SPEED = 15, K = 26000, STEP = 1.12, MIN_MW = 50;
  const gap = (mw) => (num(mw) && mw >= MIN_MW ? Math.pow(STEP, Math.round(Math.log(K / mw) / Math.log(STEP))) : null);     // lépcsőzve, hogy lejátszáskor ne ugráljon
  const dur = (mw) => gap(mw) / SPEED;

  // ================================================================ színskálák: egy árnyalat, a kis érték a háttérhez simul
  const RAMP = {
    price: { l: ["#fbe6d8", "#f3bd97", "#e58f56", "#c2632b", "#873d16"], d: ["#38241a", "#6b3b20", "#a85526", "#e07c3d", "#ffc592"], lo: 0, hi: 200 },
    share: { l: ["#dcf1e8", "#a3dac3", "#58b996", "#218a69", "#0c5943"], d: ["#18302a", "#205848", "#24876b", "#3fc19a", "#aef2d8"], lo: 0, hi: 80 },
    co2: { l: ["#ede6f4", "#cfbde3", "#a78bcc", "#7a5cab", "#4c3478"], d: ["#2a2337", "#483865", "#70559c", "#a187d5", "#decfff"], lo: 0, hi: 800 }
  };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
  function mix(kind, t, dark) {
    const r = RAMP[kind][dark ? "d" : "l"], x = Math.max(0, Math.min(1, t)) * 4, i = Math.min(3, Math.floor(x)), a = hex(r[i]), b = hex(r[i + 1]);
    return a.map((v, j) => Math.round(v + (b[j] - v) * (x - i)));
  }
  const css = (c) => "rgb(" + c.join(",") + ")";
  function color(kind, v, dark, scale) { const s = scale || RAMP[kind]; return num(v) ? css(mix(kind, (v - s.lo) / (s.hi - s.lo || 1), dark)) : null; }
  function ink(kind, v, dark, scale) {                  // felirat a kitöltésen: amelyikkel nagyobb a kontraszt
    const s = scale || RAMP[kind], f = mix(kind, (v - s.lo) / (s.hi - s.lo || 1), dark).map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2] > 0.18 ? "#0b0b0b" : "#ffffff";
  }
  /** Az ár skálája a megjelenített 24 órából: a szélső 2-2 % nem húzza szét. */
  function priceScale(m) {
    const v = []; Object.keys(m.price).forEach((z) => { if (NAMES[z] && !SPLIT[z]) for (let i = m.from; i <= m.to; i++) if (num(m.price[z][i])) v.push(m.price[z][i]); });
    if (!v.length) return { lo: 0, hi: 200, min: 0, max: 200 };
    v.sort((a, b) => a - b);
    const q = (p) => v[Math.min(v.length - 1, Math.max(0, Math.round(p * (v.length - 1))))], lo = Math.floor(q(0.02) / 10) * 10, hi = Math.max(lo + 20, Math.ceil(q(0.98) / 10) * 10);
    return { lo, hi, min: v[0], max: v[v.length - 1] };
  }

  // ================================================================ szöveg
  const nf = (v, d, en) => (v == null ? "–" : new Intl.NumberFormat(en ? "en-GB" : "hu-HU", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(v === 0 ? 0 : v).replace(/^-(?=[0.,]+$)/, "").replace("-", "−"));
  const clock = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" });
  const pct = (v, en) => nf(v, 0, en) + (en ? "%" : "\u00a0%");
  const list = (zones, en) => { const a = zones.slice(0, 2).map((z) => name(z, en)); return zones.length > 2 ? name(zones[0], en) + (en ? " and " + (zones.length - 1) + " more zones" : " és még " + (zones.length - 1) + " árzóna") : a.join(en ? " and " : " és "); };

  /** Három megállapítás a „most” órájáról, mindegyik más témából. Szabály írja, kézi szöveg nincs benne; ha egy témához nincs adat, a CO₂ lép be. */
  function findings(m, en) {
    const i = m.now, out = [], t = (hu, e) => (en ? e : hu); if (i < 0) return out;
    const at = clock(m.ts[i]), T = totals(m, i), nm = (z) => name(z, en);
    // --- termelés: heti szélsőérték Európában, különben a legnagyobb nap- és szélarányú ország
    const best = COUNTRIES.map((z) => ({ z, v: share(m, z, i), g: gen(m, z, i) })).filter((x) => x.v != null && x.g >= 1000).sort((a, b) => b.v - a.v)[0];
    if (T.share != null && best && best.v >= 1) {
      const week = []; for (let k = Math.max(0, i - 167); k <= i; k++) { const w = totals(m, k); if (w.share != null && w.gen > 0.8 * T.gen && w.missing.length <= T.missing.length + 2) week.push(w.share); }
      const avg = week.reduce((s, v) => s + v, 0) / week.length, max = Math.max(...week), min = Math.min(...week), top = T.share >= max - 1e-9 && max - avg >= 5, low = T.share <= min + 1e-9 && avg - min >= 5;
      const lead = t("A legnagyobb arány: " + nm(best.z) + ", " + pct(best.v) + ".", "The highest share: " + nm(best.z) + ", " + pct(best.v, 1) + ".");
      if (week.length >= 96 && (top || low)) out.push({ id: "gen:record", title: top ? t("A hét legnagyobb nap- és szélaránya Európában: " + pct(T.share), "This week's highest solar and wind share in Europe: " + pct(T.share, 1)) : t("A hét legkisebb nap- és szélaránya Európában: " + pct(T.share), "This week's lowest solar and wind share in Europe: " + pct(T.share, 1)),
        text: t("Az elmúlt hét nap átlaga " + pct(avg) + ". ", "The average of the past seven days is " + pct(avg, 1) + ". ") + lead });
      else {
        const w = part(m, best.z, i, ["wind"]), all = part(m, best.z, i, ["wind", "solar"]), only = w != null && w >= 0.95 * all ? t("Ez szinte teljes egészében szélenergia. ", "Almost all of it is wind. ") : "";
        out.push({ id: "gen:top", title: t(nm(best.z) + " termelésének " + pct(best.v) + "-a nap- és szélenergia", nm(best.z) + ": " + pct(best.v, 1) + " of generation from solar and wind"),
          text: t(at + "-kor ez volt a legnagyobb arány Európában. ", "This was the highest share in Europe at " + at + ". ") + only + t("Az európai arány " + pct(T.share) + ".", "The European share is " + pct(T.share, 1) + ".") });
      }
    }
    // --- ár: negatív ár az elmúlt 24 órában, különben a legdrágább és a legolcsóbb árzóna
    const neg = {}; let low = null;
    Object.keys(m.price).forEach((z) => { if (!NAMES[z] || SPLIT[z]) return; for (let k = m.from; k <= i; k++) { const v = price(m, z, k); if (v != null && v < 0) { neg[z] = 1; if (!low || v < low.v) low = { v, z, k }; } } });
    const p = extremes(m, i), cnt = Object.keys(neg).length;
    if (low) out.push({ id: "price:negative", title: t("Negatív ár " + cnt + " árzónában az elmúlt 24 órában", "Negative prices in " + cnt + (cnt === 1 ? " bidding zone" : " bidding zones") + " in the past 24 hours"),
      text: t("A legalacsonyabb: " + nm(low.z) + ", " + clock(m.ts[low.k]) + ", " + nf(low.v, 0) + " €/MWh. Ilyenkor a termelő fizet azért, hogy átvegyék a villamos energiát.", "The lowest: " + nm(low.z) + ", " + clock(m.ts[low.k]) + ", " + nf(low.v, 0, 1) + " €/MWh. At such times generators pay to have their electricity taken.") });
    else if (p && p.hi.v - p.lo.v >= 1) {
      const r = p.hi.v / p.lo.v, big = p.lo.v >= 5 && r >= 1.5;
      out.push({ id: "price:spread", title: big ? t(nf(r, 1) + "-szeres árkülönbség Európán belül", "Prices differ by a factor of " + nf(r, 1, 1) + " across Europe") : t("Az árkülönbség Európán belül " + nf(p.hi.v - p.lo.v, 0) + " €/MWh", "The price difference across Europe is " + nf(p.hi.v - p.lo.v, 0, 1) + " €/MWh"),
        text: t(at + "-kor a legdrágább: ", "At " + at + " the highest: ") + list(p.hi.zones, en) + ", " + nf(p.hi.v, 0, en) + t(" €/MWh; a legolcsóbb: ", " €/MWh; the lowest: ") + list(p.lo.zones, en) + ", " + nf(p.lo.v, 0, en) + " €/MWh." });
    }
    // --- áramlás: ahol egyetlen határ a fogyasztás nagy részével ér fel, különben a legnagyobb áramlás
    const F = flows(m, i); let one = null;
    F.forEach((f) => { const l = load(m, f.to, i); if (l >= 1000 && f.mw / l >= 0.4 && (!one || f.mw / l > one.r)) one = { f, l, r: f.mw / l }; });
    if (one) {
      const back = partners(m, one.f.to, i).out.reduce((s, x) => s + x.mw, 0);
      out.push({ id: "flow:single", title: t(nm(one.f.to) + " fogyasztásának " + pct(100 * one.r) + "-a egyetlen határon áramlott be", nm(one.f.to) + ": inflow over one border equals " + pct(100 * one.r, 1) + " of demand"),
        text: t(nm(one.f.from) + " felől " + nf(one.f.mw) + " MW érkezett, a fogyasztás " + nf(one.l) + " MW volt.", nf(one.f.mw, 0, 1) + " MW arrived from " + nm(one.f.from) + "; demand was " + nf(one.l, 0, 1) + " MW.") +
          (back >= 100 ? t(" Közben más határokon " + nf(back) + " MW ki is áramlott.", " Meanwhile " + nf(back, 0, 1) + " MW flowed out over other borders.") : "") });
    } else if (F.length && F[0].mw >= 100) out.push({ id: "flow:largest", title: t("A legnagyobb határáramlás: ", "The largest cross-border flow: ") + nm(F[0].from) + " → " + nm(F[0].to), text: t(nf(F[0].mw) + " MW, " + at + "-kor.", nf(F[0].mw, 0, 1) + " MW at " + at + ".") + (F[1] ? t(" A második: ", " The second: ") + nm(F[1].from) + " → " + nm(F[1].to) + ", " + nf(F[1].mw, 0, en) + " MW." : "") });
    if (out.length < 3) {
      const c = COUNTRIES.map((z) => ({ z, v: co2(m, z, i), g: gen(m, z, i) })).filter((x) => x.v != null && x.g >= 1000).sort((a, b) => a.v - b.v);
      if (c.length > 1) out.push({ id: "co2:range", title: t("A legkisebb CO₂-intenzitás: ", "The lowest CO₂ intensity: ") + nm(c[0].z) + ", " + nf(c[0].v, 0, en) + " g/kWh", text: t("A legnagyobb: ", "The highest: ") + nm(c[c.length - 1].z) + ", " + nf(c[c.length - 1].v, 0, en) + " g/kWh. " + t("Becslés a termelés összetételéből.", "Estimated from the generation mix.") });
    }
    const glue = (x) => x.replace(/ (?=(MW|GW|€\/MWh)(?![a-z]))/g, "\u00a0"); return out.map((x) => ({ id: x.id, title: glue(x.title), text: glue(x.text) }));   // a szám és a mértékegysége egy sorban marad
  }

  /** Szélesség–hosszúság a térkép koordinátáira (területtartó azimutális vetület, a gfeumap.js proj sorával azonos állandókkal). */
  const PROJ = [55.1485, 13.9083, 857.9, 492.4336, 382.9486];
  function project(lat, lon) {
    const a = lat * rad, c = PROJ[0] * rad, d = (lon - PROJ[1]) * rad, k = Math.sqrt(2 / (1 + Math.sin(c) * Math.sin(a) + Math.cos(c) * Math.cos(a) * Math.cos(d)));
    return [PROJ[2] * k * Math.cos(a) * Math.sin(d) + PROJ[3], -PROJ[2] * k * (Math.cos(c) * Math.sin(a) - Math.sin(c) * Math.cos(a) * Math.cos(d)) + PROJ[4]];
  }

  /** Az ország kerete a térképen: árzónánként a legnagyobb darab és a közeli szigetek; a távoli szigetek (Kanári-szigetek, Azori-szigetek) nem kicsinyítik le. */
  function frame(shapes, ratio) {
    const join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], area = (b) => (b[2] - b[0]) * (b[3] - b[1]);
    const box = shapes.map((d) => {
      const rings = d.split("M").filter(Boolean).map((r) => {
        const rel = /[a-z]/.test(r.replace(/z/gi, "")), b = [Infinity, Infinity, -Infinity, -Infinity]; let x = 0, y = 0;
        (r.match(/-?\d+\.?\d*/g) || []).map(Number).forEach((n, k, a) => { if (k % 2) return; if (rel && k) { x += n; y += a[k + 1]; } else { x = n; y = a[k + 1]; } b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }); return b; });
      const main = rings.reduce((a, b) => (area(b) > area(a) ? b : a)), far = 0.45 * Math.max(main[2] - main[0], main[3] - main[1]);
      return rings.filter((b) => b[0] > main[0] - far && b[1] > main[1] - far && b[2] < main[2] + far && b[3] < main[3] + far).reduce(join, main);
    }).reduce(join);
    let W = box[2] - box[0], H = box[3] - box[1]; const pad = 0.07 * Math.max(W, H); let x = box[0] - pad, y = box[1] - pad; W += 2 * pad; H += 2 * pad;
    if (W / H < ratio) { x -= (H * ratio - W) / 2; W = H * ratio; } else { y -= (W / ratio - H) / 2; H = W / ratio; }
    return [x / 10, y / 10, W / 10, H / 10];
  }
  const api = { NAMES, SPLIT, PARENT, COUNTRIES, name, model, sun, elev, unproject, CENTER, doubtNote, gen, share, load, co2, price, of, part, totals, extremes, flows, partners, gap, dur, SPEED, RAMP, mix, color, ink, priceScale, nf, clock, pct, list, findings, project, short, frame, align, addStorage, store, oneWay };
  // ================================================================ erőművek: közös lista Európára és Magyarországra (kérésre töltődik)
  const FUEL = { nuclear: ["Atomenergia", "Nuclear"], hydro: ["Vízenergia", "Hydro"], wind: ["Szél", "Wind"], solar: ["Nap", "Solar"], bio: ["Biomassza", "Biomass"], gas: ["Földgáz", "Natural gas"], coal: ["Szén", "Coal"], other: ["Egyéb", "Other"] };
  const CLASS = { nuclear: "n", gas: "f", coal: "f", other: "f", hydro: "r", wind: "r", solar: "r", bio: "r", storage: "r" };
  const HU_TYPES = { nuclear: ["Atomerőmű", "Nuclear"], gas: ["Gáztüzelésű", "Gas-fired"], coal: ["Széntüzelésű", "Coal-fired"], solar: ["Naperőmű", "Solar PV"], wind: ["Szélpark", "Wind farm"], hydro: ["Vízerőmű", "Hydro"], bio: ["Biomassza", "Biomass"], other: ["Egyéb", "Other"] };
  let plantList = null;
  /** Az erőművek nagyság szerint: név, MW, ország, típus két nyelven, energiahordozó-csoport (g), színosztály (k), hely (at), állapot (s), típuskód (id). */
  function plants() {
    if (!plantList) plantList = Promise.all([root.GF.getJson("plants-eu.json", { static: true }), root.GF.getJson("plants3.json", { static: true })]).then((a) => a[0].plants.filter((p) => p.lat != null).map((p) => { const T = a[0].types[p.t]; return { n: p.n, mw: p.mw, c: p.c, t: [T.hu, T.en], g: T.group, k: CLASS[T.group] || "f", id: p.t, s: p.s, at: project(p.lat, p.lon) }; })
      .concat(a[1].plants.filter((p) => p.mw >= 100 && p.lat).map((p) => ({ n: p.name, mw: p.mw, c: "HU", t: HU_TYPES[p.fuel] || HU_TYPES.other, g: p.fuel, k: CLASS[p.fuel] || "f", id: p.fuel, at: project(p.lat, p.lon) }))).sort((x, y) => y.mw - x.mw), (e) => { plantList = null; throw e; });
    return plantList;
  }

  // ================================================================ felület
  const VB = { wide: [-20, 78, 1180, 590], narrow: [206, 92, 556, 572] };
  const LAYERS = {
    price: { kind: "price", unit: "€/MWh", get: price, q: "measured", t: ["Másnapi ár", "Day-ahead price"], src: ["ENTSO-E, árzónánként.", "ENTSO-E, by bidding zone."] },
    flow: { unit: "MW", q: "measured", t: ["Fizikai áramlás a határokon, GW", "Physical flow across borders, GW"], src: ["ENTSO-E. A vonal vastagsága a teljesítménnyel arányos, a nyíl az áramlás iránya.", "ENTSO-E. Line width is proportional to power; the arrow shows the direction of flow."] },
    gen: { kind: "share", unit: "%", get: share, q: "measured", t: ["A nap- és szélerőművek aránya a termelésben", "Share of solar and wind in generation"], src: ["ENTSO-E, előzetes.", "ENTSO-E, preliminary."] },
    co2: { kind: "co2", unit: "g/kWh", get: co2, q: "estimated", t: ["A termelés CO₂-intenzitása", "CO₂ intensity of generation"], src: ["Az ENTSO-E termeléséből és az IPCC életciklus-tényezőiből.", "From ENTSO-E generation and IPCC life-cycle factors."] },
    plants: { unit: "MW", t: ["Erőművek 100 MW-tól", "Power plants of 100 MW or more"], src: ["Forrás: powerplantmatching (CC BY 4.0), Magyarország: OpenStreetMap, ENTSO-E. A kör területe a beépített teljesítménnyel arányos.", "Source: powerplantmatching (CC BY 4.0); Hungary: OpenStreetMap, ENTSO-E. The circle area is proportional to installed capacity."] }
  };
  const PLANT_KEY = [["n", "atomerőmű", "nuclear"], ["f", "fosszilis és egyéb", "fossil and other"], ["r", "megújuló és tárolás", "renewable and storage"]];
  // a nap technológiája: naponta más, mindig valamelyik kész rajz
  const TECH = [
    { id: "nuclear", js: "gfiso-pwr.js", g: "GFIsoPWR", t: ["Hogyan működik az atomerőmű?", "How does a nuclear plant work?"], f: ["Térhatású rajz, a hasadástól a hálózatig.", "A 3D drawing, from fission to the grid."] },
    { id: "reactors", js: "gfiso-reactors.js", g: "GFIsoReactors", t: ["Hányféle atomreaktor működik Európában?", "How many kinds of nuclear reactor work in Europe?"], f: ["Négy hurok, egyetlen kör vagy fekvő csövek: három reaktor belülről.", "Four loops, a single circuit or horizontal tubes: three reactors from the inside."] },
    { id: "agr", js: "gfiso-agr.js", g: "GFIsoAgr", t: ["Hogyan hűt egy reaktort a szén-dioxid?", "How does carbon dioxide cool a reactor?"], f: ["Grafittéglák, izzó gáz és egyetlen nagy betontartály.", "Graphite bricks, glowing gas and one big concrete vessel."] },
    { id: "ccgt", js: "gfiso-ccgt.js", g: "GFIsoCCGT", t: ["Hogyan működik a kombinált ciklusú gázerőmű?", "How does a combined-cycle gas plant work?"], f: ["Egy gázturbina és egy gőzturbina ugyanabból a tüzelőanyagból.", "A gas turbine and a steam turbine from the same fuel."] },
    { id: "ocgt", js: "gfiso-ocgt.js", g: "GFIsoOCGT", t: ["Melyik erőmű indul el percek alatt?", "Which power plant starts within minutes?"], f: ["Nyílt ciklusú gázturbina, levegőszűrőtől a kéményig.", "An open-cycle gas turbine, from the air filter to the stack."] },
    { id: "hydro", js: "gfiso-hydro.js", g: "GFIsoHydro", t: ["Hogyan működik a vízerőmű?", "How does a hydropower plant work?"], f: ["A víz útja a duzzasztótól a turbináig.", "The path of water from the dam to the turbine."] },
    { id: "hydrores", js: "gfiso-hydrores.js", g: "GFIsoHydroRes", t: ["Mire jó egy hegyi tó az erőműnek?", "What is a mountain lake good for in a power plant?"], f: ["Tó, nyomócső, és a hegyben Francis- vagy Pelton-turbina.", "A lake, a penstock and, inside the mountain, a Francis or Pelton turbine."] },
    { id: "tidal", js: "gfiso-tidal.js", g: "GFIsoTidal", t: ["Hogyan lesz a dagályból villamos energia?", "How does the tide become electricity?"], f: ["Gát a tenger és egy öböl között, kapukkal és víz alatti géppel.", "A dam between the sea and a bay, with gates and an underwater machine."] },
    { id: "geo", js: "gfiso-geo.js", g: "GFIsoGeo", t: ["Hogyan lesz a Föld melegéből villamos energia?", "How does the heat of the Earth become electricity?"], f: ["Két mély kút, hőcserélő, turbina, és a végén egy üvegház.", "Two deep wells, a heat exchanger, a turbine and a greenhouse at the end."] },
    { id: "phs", js: "gfiso-phs.js", g: "GFIsoPHS", t: ["Hogyan tárol energiát a hegyre emelt víz?", "How does water lifted up a mountain store energy?"], f: ["Két medence, köztük egy gép, amely termelni és szivattyúzni is tud.", "Two reservoirs with a machine between them that can both generate and pump."] },
    { id: "wte", js: "gfiso-wte.js", g: "GFIsoWte", t: ["Mi lesz a szemétből az erőműben?", "What happens to rubbish in a power plant?"], f: ["Bunker, rostély, kazán, turbina, távhő, füstgáztisztítás.", "Bunker, grate, boiler, turbine, district heat and flue gas cleaning."] },
    { id: "bio", js: "gfiso-bio.js", g: "GFIsoBio", t: ["Hogyan lesz a fából és a trágyából villamos energia?", "How do wood and slurry become electricity?"], f: ["Fatelep, lebegő forró homok, turbina, távhő, és mellette egy biogázüzem.", "A wood yard, floating hot sand, a turbine, district heating, and a biogas plant next to them."] },
    { id: "coal", js: "gfiso-coal.js", g: "GFIsoCoal", t: ["Mi történik a szénnel?", "What happens to coal?"], f: ["Malom, kazán, turbina, füstgáztisztítás, hűtőtorony.", "Mill, boiler, turbine, flue gas cleaning and cooling tower."] },
    { id: "chp", js: "gfiso-chp.js", g: "GFIsoCHP", t: ["Hogyan fűt egy erőmű egy várost?", "How does a power plant heat a town?"], f: ["Turbina vagy gázmotor, hőcserélő, hőtároló, távhő.", "A turbine or gas engines, a heat exchanger, a heat store and district heating."] },
    { id: "wind", js: "gfiso-wind.js", g: "GFIsoWind", t: ["Hogyan működik a szélerőmű?", "How does a wind turbine work?"], f: ["Mi van a gondolában, és mit csinál.", "What is inside the nacelle and what it does."] },
    { id: "offshore", js: "gfiso-offshore.js", g: "GFIsoOffshore", t: ["Hogyan áll meg a szélerőmű a tengeren?", "How does a wind turbine stand at sea?"], f: ["Cölöpön vagy úszótesten, kábellel a partig.", "On a pile or on a floating hull, with a cable to the shore."] },
    { id: "solar", js: "gfiso-solar.js", g: "GFIsoSolar", t: ["Hogyan működik a naperőmű?", "How does a solar plant work?"], f: ["A cellától az inverteren át a hálózatig.", "From the cell through the inverter to the grid."] },
    { id: "dual", js: "gfiso-dual.js", g: "GFIsoDual", t: ["Elfér a napelem a tó és a szántó fölött?", "Can solar panels share a lake or a field?"], f: ["Egy terület, két haszon: úszó naperőmű és magas állvány a szántóföldön.", "One area, two uses: a floating plant and a tall frame on farmland."] },
    { id: "battery", js: "gfiso-bess.js", g: "GFIsoBESS", t: ["Hogyan működik az akkumulátoros tároló?", "How does battery storage work?"], f: ["Töltés és kisütés, konténerről konténerre.", "Charging and discharging, container by container."] },
    { id: "caes", js: "gfiso-caes.js", g: "GFIsoCAES", t: ["Hogyan tárol energiát a sűrített levegő?", "How does compressed air store energy?"], f: ["Sókavernák a föld alatt, fölöttük kompresszor és turbina.", "Salt caverns underground, with a compressor and a turbine above them."] },
    { id: "laes", js: "gfiso-laes.js", g: "GFIsoLaes", t: ["Hogyan tárol villamos energiát a folyékony levegő?", "How does liquid air store electricity?"], f: ["Mínusz 196 fokra hűtött levegő egy óriási termoszban.", "Air cooled to minus 196 degrees in a giant thermos flask."] },
    { id: "fly", js: "gfiso-fly.js", g: "GFIsoFly", t: ["Hogyan tárol energiát egy forgó korong?", "How does a spinning disc store energy?"], f: ["Öttonnás acélkorong légüres térben. Másodpercekre jó, de azonnal kész.", "A five-tonne steel disc in a vacuum. Good for seconds, but ready at once."] },
    { id: "heat", js: "gfiso-heat.js", g: "GFIsoHeat", t: ["Hogyan fűt egy falut egy halom forró kő?", "How does a pile of hot rock heat a village?"], f: ["Az olcsó órák villamos energiájából hő lesz, és napokig meleg marad.", "Electricity from the cheap hours becomes heat and stays warm for days."] },
    { id: "flow", js: "gfiso-flow.js", g: "GFIsoFlow", t: ["Hogyan tárol energiát két tartály színes folyadék?", "How do two tanks of coloured liquid store energy?"], f: ["A folyadékban oldott fém tölthető, a tartály mérete adja az időt.", "The metal dissolved in the liquid can be charged, and the size of the tank gives the time."] },
    { id: "smr", js: "gfiso-smr.js", g: "GFIsoSmr", t: ["Mitől más egy kis atomreaktor?", "What makes a small nuclear reactor different?"], f: ["Tervezett típus: félig a föld alatt áll, és villamos energia nélkül is hűti magát.", "A planned type: it stands half underground and cools itself even without electricity."] },
    { id: "ccs", js: "gfiso-ccs.js", g: "GFIsoCcs", t: ["Hová lehet tenni az erőmű szén-dioxidját?", "Where can a plant's carbon dioxide go?"], f: ["Fejlesztés alatt: kimosni a füstből, összesűríteni és mélyen a kőzetbe nyomni.", "In development: wash it out of the flue gas, compress it and press it deep into the rock."] },
    { id: "h2", js: "gfiso-h2.js", g: "GFIsoH2", t: ["Hogyan tárol a hidrogén villamos energiát?", "How does hydrogen store electricity?"], f: ["Elektrolizáló, sókaverna és gázturbina: százból harmincöt jön vissza.", "Electrolyser, salt cavern and gas turbine: of a hundred, thirty-five come back."] },
    { id: "csp", js: "gfiso-csp.js", g: "GFIsoCSP", t: ["Hogyan termel a Nap éjszaka is?", "How can the Sun generate at night?"], f: ["Tükrök, két sótartály és egy gőzturbina.", "Mirrors, two salt tanks and a steam turbine."] },
    { id: "hvdc", js: "gfiso-hvdc.js", g: "GFIsoHvdc", t: ["Hogyan jut át az energia a tenger alatt?", "How does energy cross under the sea?"], f: ["Két átalakítóállomás, köztük több száz kilométer kábel.", "Two converter stations with hundreds of kilometres of cable between them."] },
    { id: "syn", js: "gfiso-syn.js", g: "GFIsoSyn", t: ["Mi tartja a feszültséget, ha nincs ott erőmű?", "What holds the voltage where there is no power plant?"], f: ["Egy generátor, amelyet semmi sem hajt, és egy elektronikus társa.", "A generator that nothing drives, and its electronic partner."] },
    { id: "inv", js: "gfiso-inv.js", g: "GFIsoInv", t: ["Mit tesz az inverter, ha megzavarodik a hálózat?", "What does an inverter do when the grid is disturbed?"], f: ["Az egyik követi a hálózat ütemét, a másik maga adja.", "One follows the rhythm of the grid, the other sets it."] },
    { id: "pst", js: "gfiso-pst.js", g: "GFIsoPst", t: ["Hogyan terelik a teljesítményt egyik vezetékről a másikra?", "How is power diverted from one line to another?"], f: ["Egy transzformátor, amely elfordítja a hullámot.", "A transformer that turns the wave."] }
  ];

  function mount(doc) {
    const M = root.GFEuMap, $ = (id) => doc.getElementById(id), box = $("euMap"), sec = $("europa-most"), esc = root.GF.esc, demo = new URLSearchParams(root.location.search).has("demo");
    const en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), two = (a) => a[en() ? 1 : 0], N = (v, d) => nf(v, d, en()), nm = (z) => name(z, en());
    const dark = () => doc.documentElement.getAttribute("data-theme") !== "light", still = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const mq = root.matchMedia("(max-width:760px)"), narrow = () => mq.matches, wanted = new URLSearchParams(root.location.search).get("r");
    const st = { layer: LAYERS[wanted] ? wanted : "gen", m: null, i: -1, scale: null, F: undefined, sel: null, pin: false, timer: 0, plants: null, failed: false };
    const NS = "http://www.w3.org/2000/svg", GEN = ["nuclear", "hydro", "wind", "solar", "bio", "gas", "coal", "other"];

    // ---- rajz: az országok egyszer készülnek el, később csak a kitöltésük változik
    const p10 = (d, cls, z) => '<path class="eu-z' + cls + '"' + (z ? ' data-z="' + z + '"' : "") + ' d="' + d + '"/>';
    box.innerHTML = '<svg class="eu-base" role="img"><defs><pattern id="euHatch" width="52" height="52" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="52" height="52" fill="var(--m-land)"/><path d="M0 0V52" stroke="var(--m-none)" stroke-width="26"/></pattern>' +
      '<linearGradient id="euFade" gradientUnits="userSpaceOnUse" x1="740" x2="850" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="euMask" maskUnits="userSpaceOnUse" x="-50" y="0" width="1300" height="900"><rect x="-50" y="0" width="1300" height="900" fill="url(#euFade)"/></mask></defs>' +
      '<g mask="url(#euMask)"><g transform="scale(.1)">' + Object.keys(M.ctx).map((z) => p10(M.ctx[z], "")).join("") + '</g></g><g transform="scale(.1)" id="euZ">' + Object.keys(M.shapes).map((z) => p10(M.shapes[z], "", z)).join("") + '</g><g id="euP"></g></svg>' +
      '<svg class="eu-over" aria-hidden="true"><g class="eu-hi" id="euHi" transform="scale(.1)"></g><g id="euFl"></g><g id="euLb"></g></svg><div class="eu-tip" role="status"></div>';
    const base = box.querySelector(".eu-base"), over = box.querySelector(".eu-over"), tip = box.querySelector(".eu-tip"), paths = {};
    [].forEach.call(box.querySelectorAll("[data-z]"), (p) => { paths[p.getAttribute("data-z")] = p; });
    let vb = VB.wide;
    const unit = () => vb[2] / (box.clientWidth || vb[2]);                       // hány térképegység egy képpont
    function frame() {
      vb = narrow() ? VB.narrow : VB.wide; [base, over].forEach((s) => s.setAttribute("viewBox", vb.join(" ")));
      const g = box.querySelector("#euFade"); g.setAttribute("x1", narrow() ? 700 : 740); g.setAttribute("x2", narrow() ? 764 : 850);
    }
    const zones = (z) => (SPLIT[z] ? SPLIT[z].filter((s) => paths[s]) : paths[z] ? [z] : []);
    const value = (z) => { const L = LAYERS[st.layer]; return L.get && st.m && st.i >= 0 ? of(L.get, st.m, z, st.i) : null; };

    function fill() {
      const L = LAYERS[st.layer], ready = st.m && st.i >= 0;
      Object.keys(paths).forEach((z) => {
        const v = value(z), c = L.get ? color(L.kind, v, dark(), L.kind === "price" ? st.scale : null) : null;
        paths[z].style.fill = c || ""; paths[z].classList.toggle("none", !!(L.get && ready && c == null));
      });
      const T = LAYERS[st.layer].t; base.setAttribute("aria-label", t("Európa térképe. ", "Map of Europe. ") + two(T) + (ready && st.layer !== "plants" ? ", " + when(st.i) : "") + t(". Az értékek a térkép alatti táblázatban is olvashatók.", ". The values are also in the table below the map."));
    }
    // feliratok: nagyság szerint, csak ahol elfér és nem takar másikat
    function labels() {
      const g = box.querySelector("#euLb"), L = LAYERS[st.layer], k = unit(), fs = (narrow() ? 11.5 : 12.5) * k, taken = []; let out = "";
      const free = (x, y, w, h) => { const b = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; if (taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return false; taken.push(b); return true; };
      if (L.get && st.m) {
        const seen = {};
        Object.keys(paths).map((z) => ({ z, v: value(z), l: M.labels[z] })).filter((x) => x.v != null).sort((a, b) => (b.z === "HU") - (a.z === "HU") || b.l[2] - a.l[2]).forEach((x) => {
          const whole = PARENT[x.z] && L.get(st.m, x.z, st.i) == null; if (whole) { if (seen[PARENT[x.z]]) return; seen[PARENT[x.z]] = 1; }      // országérték: egyszer elég
          const s = N(x.v), w = s.length * 0.57 * fs; if (x.l[2] < 0.3 * w || !free(x.l[0], x.l[1], w + 2 * k, fs)) return;
          const sc = L.kind === "price" ? st.scale : null, f = color(L.kind, x.v, dark(), sc);
          out += '<text class="eu-lab" data-c="' + x.z + '" x="' + x.l[0] + '" y="' + (x.l[1] + 0.36 * fs).toFixed(1) + '" style="font-size:' + fs.toFixed(2) + "px;fill:" + ink(L.kind, x.v, dark(), sc) + ";stroke:" + f + ";stroke-width:" + (2.5 * k).toFixed(2) + '">' + s + "</text>";
        });
      } else if (st.layer === "flow" && st.m) flows(st.m, st.i).forEach((f) => {
        const p = line(f); if (!p || f.mw < (narrow() ? 500 : 150)) return;
        const s = N(f.mw / 1000, 1), w = s.length * 0.55 * fs, nx = -(p.y2 - p.y1) / p.len, ny = (p.x2 - p.x1) / p.len, off = 0.55 * fs + f.mw / 2600 + 1.5 * k;
        const at = [1, -1].map((d) => [p.mx + d * nx * (off + 0.28 * w * Math.abs(nx)), p.my + d * ny * off]).find((q) => free(q[0], q[1], w + 3 * k, fs)); if (!at) return;
        out += '<text class="eu-lab f" x="' + at[0].toFixed(1) + '" y="' + (at[1] + 0.36 * fs).toFixed(1) + '" style="font-size:' + fs.toFixed(2) + "px;stroke-width:" + (3 * k).toFixed(2) + '">' + s + "</text>";
      });
      g.innerHTML = out;
    }
    // a határt keresztező szakasz, az áramlás irányába fordítva
    function line(f) {
      const l = M.links[f.key]; if (!l) return null;
      const r = f.key.indexOf(f.from + "-") === 0 ? l : [l[2], l[3], l[0], l[1]], len = Math.hypot(r[2] - r[0], r[3] - r[1]);
      return { x1: r[0], y1: r[1], x2: r[2], y2: r[3], mx: (r[0] + r[2]) / 2, my: (r[1] + r[3]) / 2, len };
    }
    const kept = {};
    function flowsDraw() {
      const g = box.querySelector("#euFl"), strong = st.layer === "flow", k = Math.max(1, unit()), min = strong ? MIN_MW : narrow() ? 300 : 150, live = {};
      if (st.m && st.i >= 0 && st.layer !== "plants") flows(st.m, st.i).forEach((f) => {
        const p = line(f), gp = gap(f.mw); if (!p || f.mw < min || gp == null) return;
        const sig = [f.from, gp.toFixed(1), strong, Math.round(f.mw / 100)].join(); live[f.key] = 1;
        if (kept[f.key] && kept[f.key].sig === sig) return;                     // ami nem változott, az folyamatosan fut tovább
        const w = 1.2 + f.mw / 700, head = 3 + w * 0.8, ux = (p.x2 - p.x1) / p.len, uy = (p.y2 - p.y1) / p.len, ex = strong ? p.x2 - ux * head : p.x2, ey = strong ? p.y2 - uy * head : p.y2;
        const d = "M" + p.x1 + " " + p.y1 + "L" + ex.toFixed(1) + " " + ey.toFixed(1), dash = 'stroke-dasharray="0 ' + gp.toFixed(1) + '" style="--gap:' + gp.toFixed(1) + "px;--dur:" + (gp / SPEED).toFixed(2) + "s;stroke-width:";
        const el = kept[f.key] ? kept[f.key].el : g.appendChild(doc.createElementNS(NS, "g"));
        el.innerHTML = (strong ? '<path class="eu-ln" d="' + d + '" stroke-width="' + w.toFixed(1) + '"/><path class="eu-ar" d="M' + [[p.x2, p.y2], [ex - uy * head * 0.75, ey + ux * head * 0.75], [ex + uy * head * 0.75, ey - ux * head * 0.75]].map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L") + 'Z"/>' : "") +
          '<path class="eu-dt o" d="' + d + '" ' + dash + (3.6 * k).toFixed(1) + '"/><path class="eu-dt" d="' + d + '" ' + dash + (2.3 * k).toFixed(1) + '"/>';
        el.setAttribute("data-f", f.from + ">" + f.to); kept[f.key] = { el, sig };
      });
      Object.keys(kept).forEach((key) => { if (!live[key]) { kept[key].el.remove(); delete kept[key]; } });
    }
    function highlight(z) { box.querySelector("#euHi").innerHTML = z ? zones(z).map((s) => '<path d="' + M.shapes[s] + '"/>').join("") : ""; }

    // ---- erőművek: csak a réteg megnyitásakor töltődnek
    const plantsLoad = () => plants().then((a) => a.filter((p) => !p.s));       // ami tartósan nem termel, az a térképen nem szerepel
    const rad10 = (mw) => Math.max(narrow() ? 1.1 : 0.9, Math.sqrt(mw) / (narrow() ? 15 : 13));
    function plantsDraw() {
      const g = box.querySelector("#euP");
      if (st.layer !== "plants") { g.textContent = ""; st.list = null; return; }
      plantsLoad().then((list) => {
        if (st.layer !== "plants") return;
        st.list = list; g.innerHTML = list.map((p) => '<circle class="eu-pl ' + p.k + '" cx="' + p.at[0].toFixed(1) + '" cy="' + p.at[1].toFixed(1) + '" r="' + rad10(p.mw).toFixed(2) + '"/>').join(""); under();
      }, () => { st.list = null; $("euUnder").firstChild.innerHTML = '<span class="nodata">' + t("Az erőműlista most nem érhető el.", "The list of power plants is not available right now.") + "</span>"; });
    }

    // ---- szövegek a térkép körül
    function when(i) { const d = new Date(st.m.ts[i]); return d.toLocaleDateString(en() ? "en-GB" : "hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" }) + ", " + clock(st.m.ts[i]); }
    function day(i) { const f = (x) => new Date(x).toLocaleDateString("en-CA", { timeZone: "Europe/Budapest" }); return f(st.m.ts[i]) === f(st.m.ts[st.m.to]) ? "" : new Date(st.m.ts[i]).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "short", day: "numeric", timeZone: "Europe/Budapest" }) + " "; }
    function under() {
      const L = LAYERS[st.layer], timed = st.layer !== "plants", grad = L.kind && [0, 0.25, 0.5, 0.75, 1].map((x) => css(mix(L.kind, x, dark()))).join(",");
      const sc = L.kind === "price" ? st.scale || RAMP.price : L.kind ? { lo: 0, hi: RAMP[L.kind].hi, min: 0, max: Infinity } : null;
      const key = L.kind ? "<span>" + (sc.min < sc.lo ? "≤ " : "") + N(sc.lo) + '</span><i class="r" style="background:linear-gradient(90deg,' + grad + ')"></i><span>' + (sc.max > sc.hi ? "≥ " : "") + N(sc.hi) + " " + L.unit + '</span><span><i class="s h"></i>' + t("nincs adat", "no data") + "</span>"
        : st.layer === "plants" ? PLANT_KEY.map((x) => '<span><i class="s c" style="background:var(--f-' + { n: "nuclear", f: "gas", r: "wind" }[x[0]] + ')"></i>' + t(x[1], x[2]) + "</span>").join("") : "";
      const dots = L.kind && !still ? t(" A mozgó pontok a határáramlást mutatják: sűrűbben, ahol több.", " The moving dots show cross-border flow: denser where there is more.") : "";
      $("euUnder").innerHTML = "<p><b>" + esc(two(L.t)) + (timed && st.m && st.i >= 0 ? ", " + clock(st.m.ts[st.i]) : "") + ".</b> " + (L.q ? '<span class="gq gq-' + L.q + '"><span class="sw" aria-hidden="true"></span>' + (L.q === "measured" ? t("MÉRT", "MEASURED") : t("BECSÜLT", "ESTIMATED")) + "</span> " : "") + esc(two(L.src)) + (st.layer === "plants" && st.list ? " " + N(st.list.length) + t(" erőmű.", " plants.") : "") + dots + "</p>" + (key ? '<div class="eu-key">' + key + "</div>" : "");
    }
    function number(cls, k, v, u, note) { return '<div class="eu-num' + cls + '"><dt>' + k + "</dt><dd>" + v + (u ? " <small>" + u + "</small>" : "") + '</dd><dd class="n">' + note + "</dd></div>"; }
    function numbers() {
      const no = (k, note) => number(" no", k, t("nincs adat", "no data"), "", note || "&nbsp;"), m = st.m, T = m && st.i >= 0 ? totals(m, st.i) : null, P = m && st.i >= 0 ? extremes(m, st.i) : null, at = m && st.i >= 0 ? clock(m.ts[st.i]) : "";
      const miss = T && T.missing.length ? t("; hiányzik: ", "; missing: ") + (T.missing.length > 2 ? nm(T.missing[0]) + t(" és még ", " and ") + (T.missing.length - 1) + t("", " more") : T.missing.map(nm).join(", ")) : "";
      let F = no(t("Frekvencia", "Frequency"));
      if (st.F) { const a = st.F.minute.mean; let j = a.length - 1; while (j >= 0 && !num(a[j])) j--; if (j >= 0) F = number("", t("Frekvencia", "Frequency"), N(a[j], 3), "Hz", clock(Date.parse(st.F.minute.t0) + j * st.F.minute.step * 1000) + t(", percátlag (Energy-Charts)", ", minute average (Energy-Charts)")); }
      $("euNums").innerHTML = (T && T.gen != null ? number(" big", t("Termelés", "Generation"), N(T.gen / 1000), "GW", T.n + t(" ország összege", " countries in total") + miss) : no(t("Termelés", "Generation")).replace("eu-num no", "eu-num big no")) +
        (T && T.share != null ? number("", t("Nap és szél", "Solar and wind"), N(T.share), "%", t("a termelésben, ", "of generation, ") + at) : no(t("Nap és szél", "Solar and wind"))) +
        (P ? number("", t("Legdrágább", "Highest price"), N(P.hi.v), "€/MWh", esc(list(P.hi.zones, en()))) + number("", t("Legolcsóbb", "Lowest price"), N(P.lo.v), "€/MWh", esc(list(P.lo.zones, en()))) : no(t("Legdrágább", "Highest price")) + no(t("Legolcsóbb", "Lowest price"))) + F;
    }
    function head() {
      const late = !demo && st.m && st.m.now >= 0 && Date.now() - Date.parse(st.m.ts[st.m.now]) > 9 * 36e5;
      $("euWhen").textContent = st.i >= 0 ? when(st.i) + (late ? t(" – az adatok késnek", " – data are delayed") : "") : st.failed ? t("Az adatok most nem érhetők el.", "Data are not available right now.") : "\u00a0";
    }

    // ---- egy ország adatai: rámutatáskor és kijelöléskor
    function detail(z, plant) {
      const m = st.m, i = st.i, own = (fn, d, u) => { const v = zones(z).length > 1 && fn === price ? null : of(fn, m, z, i); return v == null ? null : N(v, d) + " " + u; };
      if (plant) return "<b>" + esc(plant.n) + '</b><span class="v">' + N(plant.mw) + " <small>MW</small></span>" + esc(two(plant.t)) + ", " + esc(nm(NAMES[plant.c] ? plant.c : plant.c === "DE" || plant.c === "LU" ? "DE_LU" : plant.c));
      if (!m || i < 0) return "<b>" + esc(nm(z)) + "</b>" + t("nincs adat", "no data");
      const ps = (SPLIT[z] || []).map((s) => price(m, s, i)).filter(num), rows = [], c = PARENT[z] || z, link = "orszagok.html?orszag=" + c, E2 = c === "IT" ? "IT_NORD" : c, P = partners(m, E2, i);
      const pr = ps.length ? (Math.min(...ps) === Math.max(...ps) ? N(ps[0]) : N(Math.min(...ps)) + "–" + N(Math.max(...ps))) + " €/MWh" : own(price, 0, "€/MWh"), g = of(gen, m, z, i);
      const all = { price: [t("Másnapi ár", "Day-ahead price"), pr], gen: [t("Nap és szél", "Solar and wind"), own(share, 0, "%")], co2: [t("CO₂-intenzitás", "CO₂ intensity"), own(co2, 0, "g/kWh")], total: [t("Termelés", "Generation"), g == null ? null : N(g) + " MW"],
        flow: P && P.net != null ? [P.net >= 0 ? t("Nettó import", "Net import") : t("Nettó export", "Net export"), N(Math.abs(P.net)) + " MW"] : [t("Nettó import", "Net import"), null] };
      const first = all[st.layer] || all.total; Object.keys(all).forEach((k) => { if (all[k] !== first) rows.push(all[k]); });
      const partner = st.layer === "flow" && P ? P.in.slice(0, 3).map((x) => ["← " + nm(short(x.z)), N(x.mw) + " MW"]).concat(P.out.slice(0, 3).map((x) => ["→ " + nm(short(x.z)), N(x.mw) + " MW"])) : rows;
      return "<b>" + esc(nm(z)) + "</b>" + '<span class="v">' + (first[1] || "<small>" + t("nincs adat", "no data") + "</small>") + " <small>" + esc(first[0]) + "</small></span><dl>" + partner.map((r) => "<dt>" + esc(r[0]) + "</dt><dd>" + (r[1] || t("nincs adat", "no data")) + "</dd>").join("") + "</dl>" +
        '<a data-gf-nocap href="' + root.GF.carry(link, root.location.search) + '">' + t("Az ország részletesen", "Country in detail") + ' →</a><button type="button" data-gf-nocap aria-label="' + t("Bezárás", "Close") + '">×</button>';
    }
    function showTip(html, x, y, pin) {
      st.pin = !!pin; tip.innerHTML = html; tip.className = "eu-tip on" + (pin ? " pin" + (y > box.clientHeight / 2 ? " up" : "") : "");
      const W = box.clientWidth, w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = Math.min(Math.max(6, x + 14), W - w - 6) + "px"; tip.style.top = Math.max(4, Math.min(y - h - 12 < 4 ? y + 16 : y - h - 12, box.clientHeight - h - 4)) + "px";
    }
    function unpin() { st.sel = null; st.pin = false; tip.className = "eu-tip"; highlight(null); }
    const local = (e) => { const b = box.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    function plantAt(e) {                                                       // a kicsi pontokat ujjal is el lehet találni
      const k = unit(), p = local(e), x = vb[0] + p[0] * k, y = vb[1] + p[1] * k, reach = (e.pointerType === "mouse" ? 5 : 16) * k; let best = null, bd = Infinity;
      st.list.forEach((q) => { const d = Math.hypot(q.at[0] - x, q.at[1] - y) - rad10(q.mw); if (d < reach && d < bd) { bd = d; best = q; } }); return best;
    }
    function hover(e) {
      if (st.pin) return;
      const pl = st.list ? plantAt(e) : null, el = e.target.closest && e.target.closest("[data-z]"), z = el && el.getAttribute("data-z"), p = local(e);
      if (pl) { highlight(null); showTip(detail(null, pl), p[0], p[1]); } else if (z && !st.list) { highlight(z); showTip(detail(z), p[0], p[1]); } else unpin();
    }
    base.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") hover(e); });
    base.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !st.pin) unpin(); });
    base.addEventListener("click", (e) => {
      const pl = st.list ? plantAt(e) : null, el = e.target.closest("[data-z]"), z = el && el.getAttribute("data-z"), p = local(e); stop();
      if (pl) { unpin(); showTip(detail(null, pl), p[0], p[1], true); } else if (z && !st.list && z !== st.sel) { st.sel = z; highlight(z); showTip(detail(z), p[0], p[1], true); } else unpin();
    });
    tip.addEventListener("click", (e) => { if (e.target.closest("button")) unpin(); });
    doc.addEventListener("keydown", (e) => { if (e.key === "Escape" && st.pin) unpin(); });

    // ---- keresés: a kiválasztott országot a térkép kijelöli
    function options() { $("euList").innerHTML = COUNTRIES.map(nm).sort((a, b) => a.localeCompare(b, en() ? "en" : "hu")).map((n) => '<option value="' + esc(n) + '">').join(""); const q = $("euQ"); q.placeholder = t("Ország keresése", "Find a country"); q.setAttribute("aria-label", q.placeholder); }
    const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    function find(loose) {
      const q = plain($("euQ").value), old = $("euFind").querySelector(".no"); if (old) old.remove(); if (!q) return;
      const all = COUNTRIES.filter((z) => zones(z).length), z = all.find((c) => NAMES[c].some((n) => plain(n) === q)) || (loose && all.find((c) => NAMES[c].some((n) => plain(n).indexOf(q) === 0)));
      if (!z) { if (loose) { const s = doc.createElement("span"); s.className = "no"; s.setAttribute("role", "status"); s.textContent = t("Nincs ilyen ország a térképen.", "No such country on the map."); $("euFind").append(s); } return; }
      stop(); if (st.layer === "plants") layer("gen");
      const l = zones(z).map((s) => M.labels[s]).sort((a, b) => b[2] - a[2])[0], k = unit(); st.sel = z; highlight(z); showTip(detail(z), (l[0] - vb[0]) / k, (l[1] - vb[1]) / k, true);
    }
    $("euFind").addEventListener("submit", (e) => { e.preventDefault(); find(true); });
    $("euQ").addEventListener("input", (e) => { if (e.inputType === "insertReplacementText" || !e.inputType) find(false); });

    // ---- réteg, óra, lejátszás
    const play = $("euPlay"), btn = play.querySelector("button"), range = play.querySelector("input"), out = play.querySelector("output");
    function ctl() {
      const on = !!(st.m && st.i >= 0 && st.layer !== "plants" && st.m.to > st.m.from); play.classList.toggle("off", !on); btn.disabled = range.disabled = !on;
      if (st.m && st.i >= 0) { range.max = st.m.to - st.m.from; range.value = st.i - st.m.from; out.textContent = day(st.i) + clock(st.m.ts[st.i]); range.setAttribute("aria-valuetext", when(st.i)); }
      btn.classList.toggle("run", !!st.timer); btn.setAttribute("aria-label", st.timer ? t("Lejátszás megállítása", "Pause playback") : t("Az elmúlt 24 óra lejátszása", "Play the past 24 hours")); range.setAttribute("aria-label", t("Óra", "Hour"));
      [].forEach.call($("euSeg").children, (b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-layer") === st.layer)));
    }
    function hour() { head(); fill(); labels(); flowsDraw(); numbers(); under(); ctl(); table(); if (st.pin && st.sel) tip.innerHTML = detail(st.sel); }
    function layer(l) { st.layer = l; unpin(); if (l === "plants") stop(); fill(); labels(); flowsDraw(); plantsDraw(); under(); ctl(); }
    function stop() { if (!st.timer) return; clearInterval(st.timer); st.timer = 0; ctl(); }
    $("euSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-layer]"); if (b) layer(b.getAttribute("data-layer")); });
    range.addEventListener("input", () => { stop(); st.i = st.m.from + +range.value; hour(); });
    btn.addEventListener("click", () => {
      if (st.timer) return stop();
      if (st.i >= st.m.to) st.i = st.m.from;
      st.timer = setInterval(() => { if (st.i >= st.m.to) return stop(); st.i++; hour(); }, 800); hour();
    });

    // ---- táblázat: ugyanazok az értékek szövegként; csak kinyitva épül
    function table() {
      if (!$("euTab").open || !st.m || st.i < 0) return;
      const m = st.m, i = st.i, cell = (v, d) => (v == null ? '<td class="no">' + t("nincs", "none") + "</td>" : "<td>" + N(v, d) + "</td>"), rows = Object.keys(paths).sort((a, b) => nm(a).localeCompare(nm(b), en() ? "en" : "hu"));
      $("euTabBody").innerHTML = '<table><thead><tr><th scope="col">' + t("Ország, árzóna", "Country, zone") + "</th>" + [[t("Ár", "Price"), "€/MWh"], [t("Nap és szél", "Solar and wind"), "%"], [t("CO₂", "CO₂"), "g/kWh"], [t("Termelés", "Generation"), "MW"]].map((c) => '<th scope="col">' + c[0] + "<small>" + c[1] + "</small></th>").join("") + "</tr></thead><tbody>" +
        rows.map((z) => '<tr><th scope="row">' + esc(nm(z)) + "</th>" + cell(price(m, z, i)) + cell(of(share, m, z, i)) + cell(of(co2, m, z, i)) + cell(gen(m, z, i)) + "</tr>").join("") + "</tbody></table>";
    }
    $("euTab").addEventListener("toggle", table);

    // ---- megállapítások és kártyák
    function odd() {
      const f = st.m ? findings(st.m, en()) : [];
      $("euOdd").innerHTML = f.length ? f.map((x) => '<li data-r="' + x.id + '"><b>' + esc(x.title) + "</b><p>" + esc(x.text) + "</p></li>").join("") : "<li><p>" + t("Most nincs elég friss adat a megállapításokhoz.", "There are not enough recent data for findings right now.") + "</p></li>";
    }
    const card = (k, h, pic, f) => '<span class="k">' + k + '</span><span class="t">' + h + "</span>" + pic + '<span class="f">' + f + "</span>";
    function cards() {
      const m = st.m, i = m ? m.now : -1, g = m && i >= 0 ? gen(m, "HU", i) : null, l = m && i >= 0 ? load(m, "HU", i) : null;
      let pic = '<div class="pic"><span class="nodata">' + t("A magyar adatok most nem érhetők el.", "Hungarian data are not available right now.") + "</span></div>", h = t("Így áll most a magyar rendszer", "The Hungarian system now"), f = "";
      if (g != null && l != null) {
        const net = l - g, s = GEN.filter((x) => m.g.HU[x] && m.g.HU[x][i] > 0).map((x) => [x, m.g.HU[x][i]]).sort((a, b) => b[1] - a[1]), all = s.reduce((a, x) => a + x[1], 0), pr = price(m, "HU", i), c = co2(m, "HU", i);
        h = net >= 0 ? t("A fogyasztás " + pct(100 * g / l) + "-át termelte meg az ország", "The country generated " + pct(100 * g / l, 1) + " of its demand") : t("Az ország többet termelt, mint amennyit fogyasztott", "The country generated more than it used");
        pic = '<div><div class="eu-split"><span>' + t("Fogyasztás", "Demand") + "</span><b>" + N(l) + ' MW</b></div><div class="eu-mix">' + (net > 0 ? '<i style="flex:' + g + ' 1 0;background:var(--ink2)"></i><i style="flex:' + net + ' 1 0;background:var(--muted);opacity:.55"></i>' : '<i style="flex:1;background:var(--ink2)"></i>') + "</div>" +
          '<div class="eu-split" style="margin:-2px 0 14px"><span>' + t("hazai termelés", "own generation") + "</span><span>" + (net > 0 ? t("nettó import (számított)", "net import (calculated)") : t("nettó export: ", "net export: ") + N(-net) + " MW") + "</span></div>" +
          '<div class="eu-split"><span>' + t("A hazai termelés forrásai", "Sources of own generation") + '</span></div><div class="eu-mix">' + s.map((x) => '<i style="flex:' + x[1] + " 1 0;background:var(--f-" + x[0] + ')"></i>').join("") + '</div><div class="eu-leg">' + s.slice(0, 4).map((x) => '<span><i style="background:var(--f-' + x[0] + ')"></i>' + two(FUEL[x[0]]) + " <b>" + pct(100 * x[1] / all, en()) + "</b></span>").join("") + "</div></div>";
        f = [pr != null ? t("Másnapi ár: ", "Day-ahead price: ") + N(pr) + " €/MWh" : "", c != null ? t("becsült CO₂-intenzitás: ", "estimated CO₂ intensity: ") + N(c) + " g/kWh" : ""].filter(Boolean).join(", ") + ".";
      }
      $("euHu").innerHTML = card(t("Magyarország", "Hungary") + (i >= 0 ? ", " + clock(m.ts[i]) : ""), h, pic, f);
      // elemzés: az elmúlt 24 óra átlagára
      const pick = ["RO", "HU", "AT", "CZ", "DE_LU", "FR", "ES", "FI"].map((z) => { const v = []; if (m && i >= 0) for (let k = m.from; k <= m.to; k++) if (price(m, z, k) != null) v.push(price(m, z, k)); return { z, v: v.length >= 20 ? v.reduce((a, b) => a + b, 0) / v.length : null }; }).filter((x) => x.v != null).sort((a, b) => b.v - a.v), top = Math.max(1, ...pick.map((x) => x.v));
      $("euAn").innerHTML = card(t("Elemzés", "Analysis"), t("Mennyibe kerül a villamos energia Európában?", "What does electricity cost in Europe?"), pick.length ? '<div class="eu-bars">' + pick.map((x) => "<span>" + esc(nm(x.z)) + '</span><i class="' + (x.z === "HU" ? "hu" : "") + '" style="width:' + Math.max(0, 100 * x.v / top).toFixed(1) + '%"></i><b>' + N(x.v) + "</b>").join("") + "</div>" : '<div class="pic"><span class="nodata">' + t("nincs adat", "no data") + "</span></div>",
        t("A másnapi ár átlaga az elmúlt 24 órában, €/MWh.", "Average day-ahead price over the past 24 hours, €/MWh."));
      tech();
    }
    // a magyar rendszer mozgó rajza: a gépek a legutóbbi közölt óra termeléséhez igazodva járnak (gfpano.js); csak akkor töltődik, ha közel van a képernyőhöz
    let panoNear = false;
    function pano() {
      const h = $("euPano"); if (!h || !panoNear || !st.ready) return;
      if (!root.GFPano || !root.GFSystem) { if (!pano.asked) { pano.asked = true; Promise.all(["gfsystem.js", "gfpano.js"].map(script)).then(pano, () => {}); } return; }
      const m = st.E ? root.GFSystem.model({ E: st.E, nowMs: Date.now() }) : null;
      root.GFPano.mount(h, m, { when: m ? new Date(m.ts).toLocaleString(en() ? "en-GB" : "hu-HU", { timeZone: "Europe/Budapest", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "" });
      if (root.GFQ && root.GFQ.pauseOffscreen) root.GFQ.pauseOffscreen(h);
    }
    // erőművek működés közben: a technológia oldal végigvezetett rajza, egyszerre egy; a szkriptje csak a kiválasztott típusnak töltődik be, és csak ha a sáv közel van
    const KINDS = [["nuclear", "Atomerőmű", "Nuclear"], ["ccgt", "Gázerőmű", "Gas"], ["wind", "Szélerőmű", "Wind"], ["solar", "Naperőmű", "Solar"], ["hydro", "Vízerőmű", "Hydro"], ["coal", "Szénerőmű", "Coal"], ["bio", "Biomassza", "Biomass"], ["geo", "Geotermikus", "Geothermal"], ["battery", "Akkumulátor", "Battery"], ["phs", "Szivattyús tározó", "Pumped storage"]];
    const run = { id: "nuclear", near: false, tour: null, states: {}, asked: {} };
    function kinds() {
      $("euKinds").innerHTML = KINDS.map((k) => '<button type="button" class="ex-chip" data-kind="' + k[0] + '" aria-pressed="' + (k[0] === run.id) + '">' + t(k[1], k[2]) + "</button>").join("");
    }
    function plant() {
      const h = $("euPlant"), id = run.id; if (!run.near) return;
      if (!(root.GFTour && root.GFTour.has && root.GFTour.has(id))) {
        if (run.asked[id]) return; run.asked[id] = true;
        const first = root.GFTour ? Promise.resolve() : script("gftour.js");
        first.then(() => (root.GFTour.has(id) ? null : script("gftour-" + id + ".js"))).then(() => { if (run.id === id) plant(); }, () => { run.asked[id] = false; h.innerHTML = '<p class="nodata">' + t("A rajz most nem tölthető be.", "The drawing cannot be loaded right now.") + "</p>"; });
        return;
      }
      if (run.tour) run.tour.destroy();
      h.textContent = ""; const box2 = doc.createElement("div"); h.append(box2);
      run.tour = root.GFTour.mount(box2, { scene: id, state: (run.states[id] = run.states[id] || {}) });
      if (root.GFQ && root.GFQ.pauseOffscreen) root.GFQ.pauseOffscreen(box2);
    }
    $("euKinds").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b || b.dataset.kind === run.id) return; run.id = b.dataset.kind; run.near = true; $("euKinds").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); plant(); });
    // a nap technológiája: a rajz szkriptjei csak akkor töltődnek, ha a kártya közel van a képernyőhöz
    const T0 = TECH[Math.floor(Date.now() / 864e5) % TECH.length]; let near = false;
    const script = (src) => new Promise((res, rej) => { const s = doc.createElement("script"); s.src = root.GF.at("assets/" + src); s.async = false; s.onload = res; s.onerror = rej; doc.head.append(s); });
    function tech() {
      const G = root[T0.g], pic = G ? '<svg viewBox="' + G.viewBox() + '" aria-hidden="true" focusable="false">' + G.scene(false).replace(/ role="button" tabindex="0"( aria-label="[^"]*")?/g, "") + "</svg>" : "";
      $("euTech").setAttribute("href", root.GF.carry("technologia.html?t=" + T0.id, root.location.search));
      $("euTech").innerHTML = card(t("A nap technológiája", "Technology of the day"), two(T0.t), '<div class="pic">' + pic + "</div>", two(T0.f));
      if (!G && near) { near = false; Promise.all(["gfiso-core.js", "gfiso-motion.js", "gfiso-kit.js", T0.js].map(script)).then(tech, () => {}); }
    }

    // ---- indulás
    frame(); options(); fill(); under(); ctl(); cards(); kinds();
    const get = (f) => root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null);
    Promise.all([get("countries.json"), get("europe.json"), get("engineer.json")]).then((a) => {
      st.m = model(a[0], a[1], a[2]); st.i = st.m.now; st.E = a[2]; st.ready = true; st.failed = st.i < 0; st.scale = priceScale(st.m); hour(); odd(); cards(); pano();
      if (st.layer === "plants") plantsDraw();
      box.setAttribute("data-ready", "1");
    });
    get("frequency.json").then((F) => { st.F = F && F.minute && F.minute.mean ? F : null; if (st.m) numbers(); });
    doc.addEventListener("gf-language", () => { options(); hour(); odd(); cards(); pano(); kinds(); plant(); if (st.pin && !st.sel) unpin(); });
    doc.addEventListener("gf-theme", () => { fill(); labels(); under(); });
    let w = 0; const resize = () => { if (box.clientWidth === w) return; w = box.clientWidth; frame(); labels(); Object.keys(kept).forEach((k) => { kept[k].sig = ""; }); flowsDraw(); if (st.list) plantsDraw(); if (!st.sel) unpin(); };
    if (root.ResizeObserver) new ResizeObserver(resize).observe(box); else root.addEventListener("resize", resize);
    if (root.IntersectionObserver) {
      new IntersectionObserver((es) => { const on = es[es.length - 1].isIntersecting; box.classList.toggle("on", on); if (!on) stop(); }, { threshold: 0.05 }).observe(box);
      const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); near = true; tech(); } }, { rootMargin: "500px" }); io.observe($("euTech"));
      const ip = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { ip.disconnect(); panoNear = true; pano(); } }, { rootMargin: "500px" }); ip.observe($("euPano"));
      const ir = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { ir.disconnect(); run.near = true; plant(); } }, { rootMargin: "500px" }); ir.observe($("euPlant"));
    } else { box.classList.add("on"); near = true; tech(); panoNear = true; pano(); run.near = true; plant(); }
  }
  Object.assign(api, { mount, plants, FUEL });
  return api;
});
