/* EuroPhase – a főoldal élő Európa-térképe (E09, L1): rétegváltó, 24 órás visszajátszás, keresés, fő számok, „Mi a különös ma?”.
   Adat: countries.json (termelés, fogyasztás), europe.json (ár, áramlás), engineer.json (Magyarország), frequency.json. Térkép: gfeumap.js.
   Az erőművek (plants-eu.json, plants3.json) csak az Erőművek réteg megnyitásakor töltődnek; az országoldal is innen kéri őket.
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
  // az Európai Unió tagállamai az ENTSO-E sorai szerint (Németország és Luxemburg közös sor; Málta nem közöl)
  const EU27 = "AT BE BG CY CZ DE_LU DK EE ES FI FR GR HR HU IE IT LT LV NL PL PT RO SE SI SK".split(" ");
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
  // ahol az átlagos termelés legalább 1000 MW (Eurostat, 2025. október – 2026. szeptember), ott a pontos 0 MW szél, illetve déli nap sosem valódi; ugyanez a lista: gf.js (GF.BIG)
  const BIG = { wind: "BE DE_LU ES FI FR GR IE NL NO PL PT SE", solar: "AT BE DE_LU ES FR NL PL PT" }, big = (f, z) => BIG[f].split(" ").indexOf(z) >= 0;
  /** A naperőművi sor a hihetetlen nullák nélkül. Ahol a tárolt napokban volt legalább 100 MW, ott egy napsütéses órát is tartalmazó nullasor nappali órái hiánynak
      számítanak; ahol az egész sor nulla, ott az ország valójában nem közöl naptermelést (null). Az éjszakai nulla marad. A kihagyott órák: m.odd. */
  function doubt(m, z, a) {
    const l = MAP && MAP.labels[z], g = l ? unproject(l[0], l[1]) : CENTER[z] ? [CENTER[z].lat, CENTER[z].lon] : null; if (!g) return a;
    const top = Math.max(...a.filter(num)), up = (i, add) => elev(g[0], g[1], sun(Date.parse(m.ts[i]) + add * H)), bright = (i) => a[i] === 0 && up(i, 0.5) >= BRIGHT;
    if (top > 0 && top < FLEET && !big("solar", z)) return a;
    if (!top && !big("solar", z)) { if (a.filter((v, i) => bright(i)).length < 3) return a; m.odd[z] = { none: true }; return null; }
    const out = a.slice();
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== 0) continue;
      let j = i, on = false; while (j < a.length && a[j] === 0) { on = on || bright(j); j++; }
      for (let k = i; on && k < j; k++) if (Math.max(up(k, 0), up(k, 1)) > 0) { out[k] = null; const o = m.odd[z] = m.odd[z] || {}; (o.at = o.at || {})[k] = 1; }
      i = j;
    }
    return out;
  }

  /** A szélerőművi sor a hihetetlen nullák nélkül (2026-12-28-tól a forrás napokig pontosan 0 MW német szelet közölt, 43 GW-os előrejelzés mellett). Egy nullasor hiánynak számít,
      ha a zónában sok a szélerőmű (BIG), ha legalább 100 MW-ról esett egyik óráról a másikra pontosan 0-ra, vagy ha az óráinak felére legalább 1000 MW volt az előrejelzés. A csendes óra nullája marad. A kihagyott órák: m.odd[z].wind. */
  function calm(m, z, a, plan) {
    const out = a.slice();
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== 0) continue; let j = i, due = 0; while (j < a.length && a[j] === 0) { if (plan && plan[j] >= 10 * FLEET) due++; j++; }
      if (big("wind", z) || i && a[i - 1] >= FLEET || due * 2 >= j - i) for (let k = i; k < j; k++) { out[k] = null; const o = m.odd[z] = m.odd[z] || {}; (o.wind = o.wind || {})[k] = 1; }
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
  /** A más forrásból pótolt termelés megjelölése (GF.filledNote) az i–k. órákra; zones: null = minden pótolt ország. Szóközzel kezdődik, vagy üres. */
  function source(m, zones, en, i, k, html) { const s = m && m.filled && root.GF && root.GF.filledNote ? root.GF.filledNote(m.filled, zones, en, i, k, html) : ""; return s ? " " + s : ""; }
  /** Ha egy magyarázatban többször állna a „nem hihető” mondat, csak a végén marad meg. */
  function once(s, en) { const P = en ? " That is not credible, so it counts as missing." : " Ez nem hihető, ezért hiánynak számít.", a = s.split(P), z = a.pop(); return a.length < 2 ? s : a.join("") + P + z; }
  /** Magyarázat a kihagyott nullákhoz egy vagy több országra, a [from, to] órákra; ha nincs ilyen, üres. Több országnál egy forrásról szól: kind „at” (nap) vagy „wind” (szél); ilyenkor az ország neve egyetlen országnál is benne van. */
  function doubtNote(m, zones, from, to, en, kind) {
    const at = (z, k) => m.odd[z] && m.odd[z][k] && Object.keys(m.odd[z][k]).some((i) => i >= from && i <= to), one = zones.length === 1 && !kind, who = (L) => (one ? "" : L.map((z) => name(z, en)).join(", "));
    const sun = kind === "wind" ? [] : zones.filter((z) => at(z, "at")), wind = one || kind === "wind" ? zones.filter((z) => at(z, "wind")) : [], none = zones.filter((z) => m.odd[z] && m.odd[z].none), out = [];
    if (sun.length) out.push(en ? "The source reports 0 MW of solar output even in daylight" + (one ? "" : " for " + who(sun)) + ". That is not credible, so it counts as missing."
      : "A forrás " + (one ? "a naptermelést" : who(sun) + " naptermelését") + " nappalra is 0 MW-nak közli. Ez nem hihető, ezért hiánynak számít.");
    if (wind.length) out.push(en ? "The source reports exactly 0 MW of wind output" + (kind === "wind" ? " for " + wind.map((z) => name(z, en)).join(", ") : "") + ". That is not credible, so it counts as missing."
      : "A forrás " + (kind === "wind" ? wind.map((z) => name(z, en)).join(", ") + " széltermelését" : "a széltermelést") + " pontosan 0 MW-nak közli. Ez nem hihető, ezért hiánynak számít.");
    if (one && !out.length && at(zones[0], "drop")) out.push(en ? "The source reports 0 MW for several plant types at once. That is not credible, so it counts as missing." : "A forrás egyszerre több erőműfajtára is 0 MW-ot közöl. Ez nem hihető, ezért hiánynak számít.");
    if (one && none.length) out.push(en ? "The source reports 0 MW of solar output for every hour, so it is not shown." : "A forrás a naptermelést minden órára 0 MW-nak közli, ezért nem mutatjuk.");
    return once(out.join(" "), en);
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
    const m = { ts, g: {}, l: {}, price: {}, flows: [], odd: {}, asked: {}, factors: C && C.co2 && C.co2.factors || X && X.co2 && X.co2.factors || FACTORS, now: -1, from: 0, to: 0, got: { gen: (C || X || {}).generated_utc || null, flow: E && E.generated_utc || null }, whole: !!(C && C.zones), filled: C && C.filled || null };   // filled: más forrásból pótolt zónák (GF.fillIn); whole: megvan az európai termelés; enélkül csak Magyarországé ismert, és az nem Európa összege
    const add = (z, src, gen, load, plan) => {
      m.asked[z] = true; const g = {}; Object.keys(gen || {}).forEach((f) => {
        const a = align(ts, src, gen[f]); if (!a || !a.some(num)) return;
        const b = f === "solar" ? doubt(m, z, a) : f === "wind" ? calm(m, z, a, plan && align(ts, src, plan.wind)) : a; if (!b) return;
        g[f] = f !== "solar" && f !== "wind" ? a : b.map((v) => (num(v) ? Math.max(0, v) : null));       // az éjszakai önfogyasztás nem termelés
      });
      drops(m, z, g);
      if (Object.keys(g).length) m.g[z] = g;
      const l = load && align(ts, src, load.actual); if (l && l.some(num)) m.l[z] = l;
    };
    if (C) Object.keys(C.zones || {}).forEach((z) => add(z, ts, C.zones[z].generation, C.zones[z].load, C.zones[z].solar_wind_forecast));
    if (X) add("HU", X.hourly_ts, X.generation, X.load, X.solar_wind_forecast);
    if (E) {
      Object.keys(E.zones || {}).forEach((z) => { const a = align(ts, E.ts, E.zones[z]); if (a && a.some(num)) m.price[z] = a; });
      (E.flows || []).forEach((p) => { const a = align(ts, E.flow_ts || E.ts, p.mw); if (a && a.some(num)) m.flows.push({ a: p.a, b: p.b, key: p.a + "-" + p.b, mw: a }); });
    }
    m.now = latest(m, nowMs); m.to = m.now; m.from = Math.max(0, m.now - 23); m.flowNow = flowHour(m); m.priceNow = priceHour(m, nowMs);
    m.flowFrom = Math.min(m.from, Math.max(0, m.now - 47, m.flows.length ? Math.min(...m.flows.map((p) => p.mw.findIndex(num))) : m.from));     // a határadat két napra van meg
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
    const bad = (z, i) => { const o = m.odd[z]; return !!o && !!(o.at && o.at[i] || o.drop && o.drop[i] || o.wind && o.wind[i]); }, came = (z, i) => gen(m, z, i) != null || bad(z, i);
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
  /** A most érvényes óra a másnapi árakhoz: az árak a mai nap végéig előre ismertek, ezért nem kell a termelésre várni. Ha az óra árainak nincs meg a 80 %-a, a termelés órája marad. */
  function priceHour(m, nowMs) {
    const t = nowMs || Date.now(), Z = Object.keys(m.price).filter((z) => NAMES[z] && !SPLIT[z]);
    for (let i = m.ts.length - 1; i > m.now; i--) if (Date.parse(m.ts[i]) <= t && Z.filter((z) => num(m.price[z][i])).length >= 0.8 * Z.length && Z.length) return i;
    return m.now;
  }
  /** A legfrissebb óra, amelyre a határáramlások zöme megérkezett: a megszokott forgalom legalább 80 %-a, a határok átlagos teljesítményével súlyozva.
      A határadatok órákkal a termelés után érkeznek; enélkül a térkép félig üresen nyílna. Ha egyik óra sem ilyen, a legteljesebb. */
  function flowHour(m) {
    if (m.now < 0) return m.now;
    const W = m.flows.map((p) => { let s = 0, k = 0; for (let i = m.from; i <= m.to; i++) if (num(p.mw[i])) { s += Math.abs(p.mw[i]); k++; } return k ? s / k : 0; }), all = W.reduce((s, w) => s + w, 0);
    let best = m.now, cov = 0;
    if (all) for (let i = m.now; i >= m.from; i--) { const c = m.flows.reduce((s, p, j) => s + (num(p.mw[i]) ? W[j] : 0), 0) / all; if (c >= 0.8) return i; if (c > cov + 0.001) { cov = c; best = i; } }
    return best;
  }
  /** Egy ország szokásos termelése, MW: a betöltött napok átlaga; ha nincs, a fogyasztásé; ha az sincs, közismert nagyságrend (éves termelés / 8760 óra).
      Csak arra való, hogy a hiányzók sorrendje és súlya megállapítható legyen; a lapon nem jelenik meg. */
  const ROUGH = { GB: 30000, UA: 11000, DE_LU: 55000, DK: 4000 };
  function usual(m, z) {
    const U = m.usual || (m.usual = {}); if (U[z] != null) return U[z];
    const mean = (f) => { let s = 0, k = 0; for (let i = 0; i < m.ts.length; i++) { const v = f(m, z, i); if (v != null) { s += v; k++; } } return k ? s / k : null; };
    return (U[z] = mean(gen) || mean(load) || ROUGH[z] || 0);
  }
  /** Európai összeg egy órára: melyik ország van benne, és ki nincs. Az is hiányzik, aki napok óta nem közöl: a hiány attól nem szűnik meg, hogy régi.
      low: a közlők a szokásos termelés 80 %-át sem adják, ezért az összeg csak alsó becslés (ugyanaz a határ, mint a szél- és naptérképen). */
  function totals(m, i) {
    const out = { gen: 0, inv: 0, base: 0, n: 0, missing: [], share: null, low: false };
    COUNTRIES.forEach((z) => {
      const v = gen(m, z, i);
      if (v == null) { if (m.asked[z] || (SPLIT[z] || []).some((p) => m.asked[p])) out.missing.push([z, usual(m, z)]); return; }
      out.gen += v; out.n++;
      const p = part(m, z, i, ["solar", "wind"]); if (p != null) { out.inv += p; out.base += made(m, z, i); }
    });
    const gone = out.missing.reduce((s, x) => s + x[1], 0), here = COUNTRIES.reduce((s, z) => s + (gen(m, z, i) == null ? 0 : usual(m, z)), 0);
    out.low = gone > 0 && here / (here + gone) < 0.8;
    out.missing = out.missing.sort((a, b) => b[1] - a[1]).map((x) => x[0]);     // a legnagyobb hiányzó áll elöl
    if (out.base) out.share = 100 * out.inv / out.base;
    if (!out.n || !m.whole) out.gen = out.share = null;
    return out;
  }
  /** A hiányzók felsorolása: a nagyok (szokásosan legalább 4000 MW, legfeljebb öt) névvel, a többi darabszámmal. */
  function absent(m, T, en) {
    const n = Math.min(5, Math.max(1, T.missing.filter((z) => usual(m, z) >= 4000).length)), rest = T.missing.length - n, a = T.missing.slice(0, rest === 1 ? n + 1 : n).map((z) => name(z, en)), last = rest > 1 ? rest + (en ? " more" : "") : a.length > 1 ? a.pop() : null;
    return a.join(", ") + (last == null ? "" : (rest > 1 ? (en ? " and " : " és még ") : en ? " and " : " és ") + last);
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

  /** Nettó import a határokon, MW (negatív: kivitel). Az árzónákra bontott országoknál az ország értéke; null, ha bármelyik határáról hiányzik az adat. */
  const node = (z) => { const c = PARENT[z] || z; return c === "IT" ? "IT_NORD" : c; };
  function balance(m, z, i) { const p = partners(m, node(z), i); return p ? p.net : null; }
  /** A közölt határok egyenlege akkor is, ha valamelyik határ adata hiányzik; full: minden határ megvan-e. Ha egy sincs, null. */
  function known(m, z, i) { const p = partners(m, node(z), i), sum = (a) => a.reduce((s, x) => s + x.mw, 0); return p ? { v: sum(p.in) - sum(p.out), full: p.net != null } : null; }

  // ================================================================ a mozgás: K / teljesítmény a pontok távolsága, a sebesség állandó
  const SPEED = 15, K = 26000, STEP = 1.12, MIN_MW = 50;
  const gap = (mw) => (num(mw) && mw >= MIN_MW ? Math.pow(STEP, Math.round(Math.log(K / mw) / Math.log(STEP))) : null);     // lépcsőzve, hogy lejátszáskor ne ugráljon
  const dur = (mw) => gap(mw) / SPEED;

  // ================================================================ színskálák: egy árnyalat, a kis érték a háttérhez simul
  const PRICE = ["#cde2fb", "#b7d3f6", "#9ec5f4", "#86b6ef", "#6da7ec", "#5598e7", "#3987e5", "#2a78d6", "#256abf", "#1c5cab", "#184f95", "#104281", "#0d366b"], MINUS = { l: "#eb6834", d: "#d95926" };
  const RAMP = {
    // ár: világoskéktől sötétkékig, mint a Piac oldal zónatérképén (europa.html); mindkét témában a sötétebb a drágább, a negatív ár narancs (MINUS)
    price: { l: PRICE, d: PRICE, lo: 0, hi: 200 },
    share: { l: ["#dcf1e8", "#a3dac3", "#58b996", "#218a69", "#0c5943"], d: ["#18302a", "#205848", "#24876b", "#3fc19a", "#aef2d8"], lo: 0, hi: 80 },
    co2: { l: ["#ede6f4", "#cfbde3", "#a78bcc", "#7a5cab", "#4c3478"], d: ["#2a2337", "#483865", "#70559c", "#a187d5", "#decfff"], lo: 0, hi: 800 }
  };
  // egyenleg: két árnyalat, középen a szárazföld semleges színe; kék a kivitel, narancs a behozatal (mint a Piac oldal áramlási térképén)
  const BAL = { l: ["#e9e8e1", "#2a78d6", "#eb6834"], d: ["#1b242d", "#3987e5", "#d95926"], top: 4000 };
  /** Az egyenleg színe: a telítettség a nagysággal nő, 4 GW fölött már nem. */
  function balColor(v, dark) { if (!num(v)) return null; const c = BAL[dark ? "d" : "l"], a = hex(c[0]), b = hex(c[v < 0 ? 1 : 2]), t = 0.78 * Math.pow(Math.min(1, Math.abs(v) / BAL.top), 0.7); return css(a.map((x, j) => Math.round(x + (b[j] - x) * t))); }
  /** Az áramlás vonalának vastagsága (képpont) és a rajta futó nyílhegyek sebessége (képpont/s): a teljesítménnyel egyenesen nőnek, 5, illetve 4 GW fölött már nem. */
  const thick = (mw) => 1.4 + 1.1 * Math.min(5, Math.abs(mw) / 1000), pace = (mw) => 20 + 64 * Math.min(1, Math.abs(mw) / 4000);
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
  function mix(kind, t, dark) {
    const r = RAMP[kind][dark ? "d" : "l"], n = r.length - 1, x = Math.max(0, Math.min(1, t)) * n, i = Math.min(n - 1, Math.floor(x)), a = hex(r[i]), b = hex(r[i + 1]);
    return a.map((v, j) => Math.round(v + (b[j] - v) * (x - i)));
  }
  const css = (c) => "rgb(" + c.join(",") + ")";
  const shade = (kind, v, dark, s) => (kind === "price" && v < 0 ? hex(MINUS[dark ? "d" : "l"]) : mix(kind, (v - s.lo) / (s.hi - s.lo || 1), dark));
  function color(kind, v, dark, scale) { return num(v) ? css(shade(kind, v, dark, scale || RAMP[kind])) : null; }
  function ink(kind, v, dark, scale) {                  // felirat a kitöltésen: amelyikkel nagyobb a kontraszt
    const f = shade(kind, v, dark, scale || RAMP[kind]).map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2] > 0.18 ? "#0b0b0b" : "#ffffff";
  }
  /** Az ár skálája a megjelenített 24 órából: nullától a felső 2 % alatti legnagyobb árig, 25 euróra kerekítve. A negatív ár külön színt kap. */
  function priceScale(m) {
    const v = []; Object.keys(m.price).forEach((z) => { if (NAMES[z] && !SPLIT[z]) for (let i = m.from; i <= m.to; i++) if (num(m.price[z][i])) v.push(m.price[z][i]); });
    if (!v.length) return { lo: 0, hi: 200, min: 0, max: 200 };
    v.sort((a, b) => a - b);
    return { lo: 0, hi: Math.max(50, Math.ceil(v[Math.round(0.98 * (v.length - 1))] / 25) * 25), min: v[0], max: v[v.length - 1] };
  }

  // ================================================================ szöveg
  const forms = {}, form = (d, en) => forms[d + (en ? "e" : "h")] || (forms[d + (en ? "e" : "h")] = new Intl.NumberFormat(en ? "en-GB" : "hu-HU", { minimumFractionDigits: d, maximumFractionDigits: d }));   // lejátszás közben képkockánként kell, az előállítása drága
  const nf = (v, d, en) => (v == null ? "–" : form(d || 0, en).format(v === 0 ? 0 : v).replace(/^-(?=[0.,]+$)/, "").replace("-", "−"));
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
      const large = (q) => q.missing.filter((z) => usual(m, z) >= 10000).join();        // a hét csak olyan órákból vethető össze, amelyekből ugyanazok a nagy termelők hiányoznak: Németországgal és nélküle más az arány
      const week = []; for (let k = Math.max(0, i - 167); k <= i; k++) { const w = totals(m, k); if (w.share != null && w.gen > 0.8 * T.gen && w.missing.length <= T.missing.length + 2 && large(w) === large(T)) week.push(w.share); }
      const avg = week.reduce((s, v) => s + v, 0) / week.length, max = Math.max(...week), min = Math.min(...week), top = T.share >= max - 1e-9 && max - avg >= 5, low = T.share <= min + 1e-9 && avg - min >= 5;
      const lead = t("A legnagyobb arány: " + nm(best.z) + ", " + pct(best.v) + ".", "The highest share: " + nm(best.z) + ", " + pct(best.v, 1) + ".");
      if (week.length >= 96 && (top || low)) out.push({ id: "gen:record", title: top ? t("A hét legnagyobb nap- és szélaránya Európában: " + pct(T.share), "This week's highest solar and wind share in Europe: " + pct(T.share, 1)) : t("A hét legkisebb nap- és szélaránya Európában: " + pct(T.share), "This week's lowest solar and wind share in Europe: " + pct(T.share, 1)),
        text: t("Az elmúlt hét nap átlaga " + pct(avg) + ". ", "The average of the past seven days is " + pct(avg, 1) + ". ") + lead });
      else {
        const w = part(m, best.z, i, ["wind"]), all = part(m, best.z, i, ["wind", "solar"]), only = w != null && w >= 0.95 * all ? t("Ez szinte teljes egészében szélenergia. ", "Almost all of it is wind. ") : "";
        out.push({ id: "gen:top", title: t(nm(best.z) + " termelésének " + pct(best.v) + "-a nap- és szélenergia", nm(best.z) + ": " + pct(best.v, 1) + " of generation from solar and wind"),
          text: t(at + "-kor ez volt a legnagyobb arány a közlő országok között. ", "This was the highest share among the reporting countries at " + at + ". ") + only + t(T.n + " ország együttes aránya " + pct(T.share) + ".", "The share of " + T.n + " countries together is " + pct(T.share, 1) + ".") });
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
  /** Az ország középpontja, ahonnan az áramlás vonalai indulnak; az árzónákra bontott országoknál a legnagyobb forgalmú zóna. */
  const HUB = MAP && MAP.labels ? { NO: MAP.labels.NO_1, SE: MAP.labels.SE_3, DK: MAP.labels.DK_1, TR: project(40.6, 29.6), BY: project(53.6, 27.6) } : {}, hub = (z) => HUB[z] || (MAP && MAP.labels && MAP.labels[z]) || null;
  const CODE = { DE_LU: "DE" };                                                  // az országkód a térképen, ahol eltér az adat jelétől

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
  const api = { BIG, NAMES, SPLIT, PARENT, COUNTRIES, EU27, name, model, sun, elev, unproject, CENTER, doubtNote, source, once, gen, made, share, load, co2, price, of, part, usual, totals, absent, extremes, flows, partners, balance, known, balColor, thick, pace, flowHour, gap, dur, SPEED, RAMP, mix, color, ink, priceScale, nf, clock, pct, list, findings, project, short, frame, align, addStorage, store, oneWay, node, hub, CODE };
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
  const NARROW = [206, 92, 556, 572], LAND = [203, 118, 748, 682];                // telefonos kivágás; Európa szélei a térképen (a távoli szigetek és Oroszország nélkül)
  /** A térkép kivágása a doboz méretéhez: Európa kitölti a magasságot, és a jobb oldali számok (panel képpont) nem takarják. */
  function view(W, H, panel) {
    const w = LAND[2] - LAND[0], h = LAND[3] - LAND[1], free = W - (panel || 0), s = Math.min(H / h, (free - 24) / w), cx = Math.min(W / 2, free - 12 - s * w / 2);
    return [(LAND[0] + LAND[2]) / 2 - cx / s, (LAND[1] + LAND[3]) / 2 - H / 2 / s, W / s, H / s];
  }
  const LAYERS = {
    price: { kind: "price", unit: "€/MWh", get: price, q: "measured", t: ["Másnapi ár", "Day-ahead price"], src: ["ENTSO-E, árzónánként.", "ENTSO-E, by bidding zone."] },
    flow: { unit: "MW", fill: (m, z, i) => { const b = known(m, z, i); return b && b.v; }, q: "measured", t: ["Európai áramlási térkép, MW", "European flow map, MW"], src: ["ENTSO-E. Vastagabb és gyorsabb, ahol több a teljesítmény. Kattints egy országra: kiemeli, honnan kap és hová ad.", "ENTSO-E. Thicker and faster where there is more power. Click a country to highlight where it gets power from and where it sends it."] },
    grid: { still: true, unit: "kV", ref: "2024", t: ["Az európai villamosenergia-hálózat", "The European electricity grid"], src: ["Forrás: ENTSO-E hálózati térkép (2024), a rajzból kiolvasva; az egyenáramú összeköttetések helye: PyPSA-Eur (CC BY 4.0). Nem hivatalos adatállomány, a vezetékek terhelését nem mutatja.", "Source: ENTSO-E grid map (2024), read from the drawing; DC links: PyPSA-Eur (CC BY 4.0). Not an official dataset; line loading is not shown."] },
    gen: { kind: "share", unit: "%", get: share, q: "measured", t: ["A nap- és szélerőművek aránya a termelésben", "Share of solar and wind in generation"], src: ["ENTSO-E, előzetes.", "ENTSO-E, preliminary."] },
    co2: { kind: "co2", unit: "g/kWh", get: co2, q: "estimated", t: ["A termelés CO₂-intenzitása", "CO₂ intensity of generation"], src: ["Az ENTSO-E termeléséből és az IPCC életciklus-tényezőiből.", "From ENTSO-E generation and IPCC life-cycle factors."] },
    plants: { still: true, unit: "MW", ref: "2026", got: "2025-12-25", t: ["Erőművek 100 MW-tól", "Power plants of 100 MW or more"], src: ["Forrás: powerplantmatching (CC BY 4.0), Magyarország: OpenStreetMap, ENTSO-E. A kör területe a beépített teljesítménnyel arányos.", "Source: powerplantmatching (CC BY 4.0); Hungary: OpenStreetMap, ENTSO-E. The circle area is proportional to installed capacity."] }
  };
  const PLANT_KEY = [["n", "atomerőmű", "nuclear"], ["f", "fosszilis és egyéb", "fossil and other"], ["r", "megújuló és tárolás", "renewable and storage"]];

  function mount(doc) {
    const M = root.GFEuMap, $ = (id) => doc.getElementById(id), box = $("euMap"), sec = $("europa-most"), esc = root.GF.esc, demo = new URLSearchParams(root.location.search).has("demo");
    const en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), two = (a) => a[en() ? 1 : 0], N = (v, d) => nf(v, d, en()), nm = (z) => name(z, en());
    const dark = () => doc.documentElement.getAttribute("data-theme") !== "light", still = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const mq = root.matchMedia("(max-width:760px)"), narrow = () => mq.matches, wanted = new URLSearchParams(root.location.search).get("r");
    // a két kapcsoló állását a böngésző megjegyzi, közösen a Piac oldal áramlási térképével (europa.html)
    function pref(k) { try { return root.localStorage.getItem("gf-fm-" + k) !== "0"; } catch (e) { return true; } }
    const st = { layer: LAYERS[wanted] ? wanted : "plants", m: null, i: -1, zoom: 1, at: null, scale: null, sel: null, pin: false, timer: 0, plants: null, failed: false, moved: false, vals: pref("vals"), move: pref("move"), off: {} };       // moved: a látogató már választott órát; vals, move: az áramlás két kapcsolója; off: a hálózat kikapcsolt szintjei
    const NS = "http://www.w3.org/2000/svg", GEN = ["nuclear", "hydro", "wind", "solar", "bio", "gas", "coal", "other"];

    // ---- rajz: az országok egyszer készülnek el, később csak a kitöltésük változik
    const p10 = (d, cls, z) => '<path class="eu-z' + cls + '"' + (z ? ' data-z="' + z + '"' : "") + ' d="' + d + '"/>';
    box.innerHTML = '<svg class="eu-base" role="img"><defs><pattern id="euHatch" width="52" height="52" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="52" height="52" fill="var(--m-land)"/><path d="M0 0V52" stroke="var(--m-none)" stroke-width="26"/></pattern>' +
      '<pattern id="euPart" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V60" stroke="var(--m-line)" stroke-opacity=".5" stroke-width="14"/></pattern>' +
      '<linearGradient id="euFade" gradientUnits="userSpaceOnUse" x1="740" x2="850" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="euMask" maskUnits="userSpaceOnUse" x="-50" y="0" width="1300" height="900"><rect x="-50" y="0" width="1300" height="900" fill="url(#euFade)"/></mask></defs>' +
      '<g mask="url(#euMask)"><g transform="scale(.1)">' + Object.keys(M.ctx).map((z) => p10(M.ctx[z], "")).join("") + '</g></g><g transform="scale(.1)" id="euZ">' + Object.keys(M.shapes).map((z) => p10(M.shapes[z], "", z)).join("") + '</g><g class="eu-inc" id="euInc" transform="scale(.1)"></g><g mask="url(#euMask)"><g class="eu-net" id="euG" transform="scale(.1)"></g></g><g id="euP"></g></svg>' +
      '<svg class="eu-over" aria-hidden="true"><g class="eu-hi" id="euHi" transform="scale(.1)"></g><g id="euFl"></g><g id="euLb"></g></svg><div class="eu-tip" role="status"></div>';
    box.append($("euZoom"));
    if (root.GF.tapNote) root.GF.tapNote(box, "Koppints egy országra vagy erőműre", "Tap a country or a plant");
    const base = box.querySelector(".eu-base"), over = box.querySelector(".eu-over"), tip = box.querySelector(".eu-tip"), paths = {};
    [].forEach.call(box.querySelectorAll("[data-z]"), (p) => { paths[p.getAttribute("data-z")] = p; });
    let vb = NARROW, whole = NARROW;                                             // a látható rész és az egész Európa kivágása
    const unit = () => vb[2] / (box.clientWidth || vb[2]);                       // hány térképegység egy képpont
    const show = () => [base, over].forEach((s) => s.setAttribute("viewBox", vb.map((v) => +v.toFixed(2)).join(" ")));
    function frame() {
      const nums = $("euNums"), side = root.matchMedia("(min-width:1001px)").matches ? box.getBoundingClientRect().right - nums.getBoundingClientRect().left : 0;
      whole = narrow() || !box.clientHeight ? NARROW : view(box.clientWidth, box.clientHeight, side);
      const g = box.querySelector("#euFade"), end = narrow() ? 764 : Math.max(790, whole[0] + (box.clientWidth - side + 60) * whole[2] / (box.clientWidth || 1)); g.setAttribute("x1", end - (narrow() ? 64 : 120)); g.setAttribute("x2", end);
      zoomTo(st.zoom, st.at);
    }
    /** Nagyítás z-szeresre az at pont köré (térképegység); a kivágás Európa keretén belül marad. */
    function zoomTo(z, at) {
      st.zoom = Math.max(1, Math.min(6, z)); if (st.zoom < 1.02) st.zoom = 1;
      const w = whole[2] / st.zoom, h = whole[3] / st.zoom, mid = at || [545, 470], keep = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      vb = st.zoom === 1 ? whole : [keep(mid[0] - w / 2, whole[0], whole[0] + whole[2] - w), keep(mid[1] - h / 2, whole[1], whole[1] + whole[3] - h), w, h];
      st.at = st.zoom === 1 ? null : [vb[0] + w / 2, vb[1] + h / 2]; show(); box.classList.toggle("zoomed", st.zoom > 1);
      [].forEach.call($("euZoom").children, (b) => { const k = b.getAttribute("data-zoom"); b.disabled = k === "in" ? st.zoom >= 6 : st.zoom === 1; });
    }
    const redraw = () => { labels(); kept = { "": undefined }; flowsDraw(); if (st.list) plantsDraw(); };
    const zones = (z) => (SPLIT[z] ? SPLIT[z].filter((s) => paths[s]) : paths[z] ? [z] : []);
    const value = (z) => { const L = LAYERS[st.layer]; return L.get && st.m && st.i >= 0 ? of(L.get, st.m, z, st.i) : null; };

    function fill() {
      const L = LAYERS[st.layer], ready = st.m && st.i >= 0;
      Object.keys(paths).forEach((z) => {
        const v = L.fill && ready ? L.fill(st.m, z, st.i) : value(z), c = L.fill ? balColor(v, dark()) : L.get ? color(L.kind, v, dark(), L.kind === "price" ? st.scale : null) : null;
        paths[z].style.fill = c || ""; paths[z].classList.toggle("none", !!((L.get || L.fill) && ready && c == null));
      });
      box.querySelector("#euInc").innerHTML = L.fill && ready ? Object.keys(paths).filter((z) => { const b = known(st.m, z, st.i); return b && !b.full; }).map((z) => '<path d="' + M.shapes[z] + '"/>').join("") : "";      // egy-egy határ adata hiányzik: a szín fölött csíkozás
      const T = LAYERS[st.layer].t; base.setAttribute("aria-label", t("Európa térképe. ", "Map of Europe. ") + two(T) + (ready && !L.still ? ", " + when(st.i) : "") + t(". Az értékek a térkép alatti táblázatban is olvashatók.", ". The values are also in the table below the map."));
    }
    // feliratok: nagyság szerint, csak ahol elfér és nem takar másikat
    function labels() {
      const g = box.querySelector("#euLb"), L = LAYERS[st.layer], k = unit(), fs = (narrow() ? 11.5 : 12.5) * k, taken = [], gap = narrow() ? 7 : 4; let out = "";                       // telefonon nagyobb hely marad a feliratok között
      const free = (x, y, w, h) => { const b = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; if (taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return false; taken.push(b); return true; };
      if (L.get && st.m) {
        const seen = {};
        Object.keys(paths).map((z) => ({ z, v: value(z), l: M.labels[z] })).filter((x) => x.v != null).sort((a, b) => (b.z === "HU") - (a.z === "HU") || b.l[2] - a.l[2]).forEach((x) => {
          const whole = PARENT[x.z] && L.get(st.m, x.z, st.i) == null; if (whole) { if (seen[PARENT[x.z]]) return; seen[PARENT[x.z]] = 1; }      // országérték: egyszer elég
          const s = N(x.v), w = s.length * 0.57 * fs; if (x.l[2] < 0.3 * w || !free(x.l[0], x.l[1], w + gap * k, fs + (gap - 2) * k)) return;
          const sc = L.kind === "price" ? st.scale : null, f = color(L.kind, x.v, dark(), sc);
          out += '<text class="eu-lab" data-c="' + x.z + '" x="' + x.l[0] + '" y="' + (x.l[1] + 0.36 * fs).toFixed(1) + '" style="font-size:' + fs.toFixed(2) + "px;fill:" + ink(L.kind, x.v, dark(), sc) + ";stroke:" + f + ";stroke-width:" + (2.5 * k).toFixed(2) + '">' + s + "</text>";
        });
      } else if (st.layer === "flow" && st.m) {
        // országkódok a középpontokban, utána a vonalakon a MW-értékek: elöl a kijelölt országéi, aztán a nagyobbak; ahol nem fér el, másik helyet keres
        const codes = [], hit = (L2, x, y, w, h) => L2.some((o) => x - w / 2 < o[2] && x + w / 2 > o[0] && y - h / 2 < o[3] && y + h / 2 > o[1]), put = (L2, x, y, w, h) => L2.push([x - w / 2, y - h / 2, x + w / 2, y + h / 2]), foc = focus(), seen = {};
        Object.keys(M.labels).sort((a, b) => M.labels[b][2] - M.labels[a][2]).forEach((z) => {
          const c = PARENT[z] || z, code = CODE[c] || c, p = hub(node(c)) || M.labels[z], w = code.length * 0.72 * fs; if (seen[c] || M.labels[z][2] < 0.3 * w || hit(codes, p[0], p[1], w + (gap - 2) * k, fs + (gap - 2) * k)) return; seen[c] = 1; put(codes, p[0], p[1], w, fs);
          const f = balColor(L.fill(st.m, node(c), st.i), dark());
          out += '<text class="eu-lab c" x="' + p[0] + '" y="' + (p[1] + 0.36 * fs).toFixed(1) + '" style="font-size:' + fs.toFixed(2) + "px;stroke-width:" + (3 * k).toFixed(2) + (f ? ";stroke:" + f : "") + '">' + code + "</text>";
        });
        if (st.vals) flows(st.m, st.i).filter((f) => f.mw >= floor()).map((f) => ({ f, p: line(f), o: f.to === foc ? 1 : f.from === foc ? 2 : 0 })).filter((x) => x.p && x.p.len > (x.o ? 16 : narrow() ? 30 : 44) * k).sort((a, b) => !!b.o - !!a.o || b.f.mw - a.f.mw).forEach(({ f, p, o }) => {
          const s = (o === 1 ? "import " : o === 2 ? "export " : "") + N(f.mw), w = s.length * 0.58 * fs + 8 * k, h = 1.34 * fs, at = (u, all) => { const x = p.x1 + (p.hx - p.x1) * u, y = p.y1 + (p.hy - p.y1) * u; return hit(taken, x, y, w, h) || all && hit(codes, x, y, w, h) ? null : [x, y]; };
          let q = null; for (const u of [0.46, 0.36, 0.56, 0.28, 0.64, 0.2, 0.72]) if ((q = at(u, true))) break; if (!q && o) for (const u of [0.46, 0.36, 0.56, 0.28, 0.64]) if ((q = at(u, false))) break; if (!q) return; put(taken, q[0], q[1], w, h);
          out += '<g class="eu-mw' + ["", " in", " out"][o] + '"><rect x="' + (q[0] - w / 2).toFixed(1) + '" y="' + (q[1] - h / 2).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + (h / 2).toFixed(1) + '" style="stroke-width:' + (1.3 * k).toFixed(2) + '"/><text class="eu-lab f" x="' + q[0].toFixed(1) + '" y="' + (q[1] + 0.36 * fs).toFixed(1) + '" style="font-size:' + fs.toFixed(2) + 'px">' + s + "</text></g>";
        });
      }
      g.innerHTML = out;
    }
    const focus = () => (st.sel && st.layer === "flow" ? node(st.sel) : null);
    /** Egy áramlás vonala: x1, y1 a kiinduló ország közepe, hx, hy a fogadóé; a nyíl hegye (x2, y2) kicsivel előtte áll meg. */
    function line(f) {
      const a = hub(f.from), b = hub(f.to); if (!a || !b) return null;
      const k = unit(), len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len; let from = 0, end = len - (len < 36 * k ? Math.max(0.1 * len, 9 * k - 0.6 * (36 * k - len)) : Math.max(9 * k, Math.min(0.16 * len, 22 * k)));      // rövid határon a hegy közelebb áll meg, hogy maga a vonal is látsszon
      if (narrow()) {                                                            // telefonon a vonal az országkódok szélétől a széléig tart, így a nyílhegy nem takar betűt
        const edge = Math.min(10.5 * k / (Math.abs(ux) || 1e-6), 8 * k / (Math.abs(uy) || 1e-6)), room = Math.max(len - 2 * edge, 6 * k); end = len - edge; from = end - room;
      }
      return { x1: a[0] + ux * from, y1: a[1] + uy * from, x2: a[0] + ux * end, y2: a[1] + uy * end, hx: b[0], hy: b[1], len: end - from, ux, uy };
    }
    let kept = {}; const floor = () => (narrow() ? 200 : MIN_MW);                 // telefonon a kisebb áramlások vonalai összeérnének
    /** Áramlás: halványabb pálya, rajta a teljesítménnyel sűrűbben és gyorsabban futó nyílhegyek, a végén álló nyíl. A kijelölt országnál narancs a behozatal, kék a kivitel. */
    function flowsDraw() {
      const g = box.querySelector("#euFl"), k = unit(), live = {}, foc = focus();
      box.classList.toggle("calm", !st.move);
      if (kept[""] !== foc) { g.textContent = ""; kept = { "": foc }; }          // új kijelölés: a kiemelt vonalak kerülnek fölülre
      if (st.m && st.i >= 0 && st.layer === "flow") flows(st.m, st.i).filter((f) => f.mw >= floor()).map((f) => ({ f, o: f.to === foc ? 1 : f.from === foc ? 2 : 0 })).sort((a, b) => a.o - b.o || a.f.mw - b.f.mw).forEach(({ f, o }, n) => {
        const p = line(f); if (!p) return;
        const sig = [f.from, Math.round(f.mw / 50), o].join(); live[f.key] = 1;
        if (kept[f.key] && kept[f.key].sig === sig) return;                     // ami nem változott, az folyamatosan fut tovább
        const w = thick(f.mw) * (narrow() ? 0.62 : 1) * k, h = Math.max(0.95 * w, (narrow() ? 3.4 : 4.6) * k), tip = Math.min(1.7 * h, 0.5 * p.len), T = p.len - tip, sp = (narrow() ? 24 : 32) * k, id = "euC" + f.key, x = (v) => v.toFixed(2);
        let run = ""; if (!narrow() || T > 20 * k) for (let q = -0.5 * sp; q < T + sp; q += sp) run += "M" + x(q + 0.9 * h) + " 0L" + x(q - 0.75 * h) + " " + x(0.9 * h) + "L" + x(q - 0.25 * h) + " 0L" + x(q - 0.75 * h) + " " + x(-0.9 * h) + "Z";
        const el = kept[f.key] ? kept[f.key].el : g.appendChild(doc.createElementNS(NS, "g"));
        el.setAttribute("class", "eu-fw" + (foc ? [" dim", " in", " out"][o] : ""));
        el.innerHTML = '<g transform="translate(' + x(p.x1) + " " + x(p.y1) + ") rotate(" + x(Math.atan2(p.uy, p.ux) / rad) + ')"><clipPath id="' + id + '"><rect y="' + x(-h - k) + '" width="' + x(T) + '" height="' + x(2 * h + 2 * k) + '"/></clipPath><path class="eu-tr b" d="M0 0H' + x(T) + '" style="stroke-width:' + x(w + 2 * k) + '"/><path class="eu-tr" d="M0 0H' + x(T) + '" style="stroke-width:' + x(w) + '"/>' +
          '<g clip-path="url(#' + id + ')"><path class="eu-ch" d="' + run + '" style="--sp:' + x(sp) + "px;--dur:" + (sp / k / pace(f.mw)).toFixed(2) + "s;--at:" + (-0.37 * n % 1.5).toFixed(2) + "s;stroke-width:" + x(0.8 * k) + '"/></g><path class="eu-ar" d="M' + x(p.len) + " 0L" + x(T) + " " + x(1.1 * h) + "V" + x(-1.1 * h) + 'Z" style="stroke-width:' + x(1.2 * k) + '"/></g>';
        el.setAttribute("data-f", f.from + ">" + f.to); el.setAttribute("data-w", x(w / k)); kept[f.key] = { el, sig };
      });
      Object.keys(kept).forEach((key) => { if (key && !live[key]) { kept[key].el.remove(); delete kept[key]; } });
    }
    /** A mutatóhoz legközelebbi vonal: az áramlás két ország között. */
    const away = (x, y, a, b, c, d) => { const q = (c - a) * (c - a) + (d - b) * (d - b), u = q ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / q)) : 0; return Math.hypot(x - a - u * (c - a), y - b - u * (d - b)); };
    function flowAt(x, y, reach) { let best = null, bd = reach; if (st.m && st.i >= 0) flows(st.m, st.i).filter((f) => f.mw >= floor()).forEach((f) => { const p = line(f), d = p ? away(x, y, p.x1, p.y1, p.x2, p.y2) : Infinity; if (d < bd) { bd = d; best = f; } }); return best; }

    // ---- hálózat: az ENTSO-E térképének vezetékei feszültségszintenként és az egyenáramú összeköttetések; csak a réteg megnyitásakor töltődik
    const KV = [["750", "500–750 kV"], ["400", "380–400 kV"], ["330", "300–330 kV"], ["220", "220 kV"], ["110", "132–150 kV"], ["dc", ""]];
    let net = null;
    function gridLoad() {
      if (!net) net = Promise.all([root.GFEuGrid || script("gfeugrid.js"), root.GFHvdc || script("gfhvdc.js")]).then(() => {
        const segs = [];                                                          // a rámutatáshoz: szakaszok a térkép egységében
        root.GFEuGrid.levels.forEach((l) => l.d.split("M").slice(1).forEach((q) => { const v = q.match(/-?\d+/g).map(Number); let x = v[0], y = v[1]; for (let j = 2; j < v.length; j += 2) { const a = x, b = y; x += v[j]; y += v[j + 1]; segs.push({ k: l.k, v: l.v, p: [a / 10, b / 10, x / 10, y / 10] }); } }));
        const dc = root.GFHvdc.items(project); dc.forEach((d) => segs.push({ k: "dc", dc: d, p: [].concat(d.ends[0], d.ends[1]) })); return { segs, dc };
      }, (e) => { net = null; throw e; });
      return net;
    }
    function gridDraw() {
      const g = box.querySelector("#euG"); if (st.layer !== "grid") { g.textContent = ""; st.net = null; return; }
      gridLoad().then((a) => {
        if (st.layer !== "grid") return; st.net = a; gone.grid = false;
        g.innerHTML = root.GFEuGrid.levels.slice().reverse().map((l) => '<path class="eu-gl g' + l.k + '" d="' + l.d + '"/>').join("") + '<path class="eu-gl gdc" d="' + a.dc.map((d) => "M" + d.ends.map((q) => q.map((v) => (10 * v).toFixed(0)).join(" ")).join("L")).join("") + '"/>'; under(); numbers();
      }, () => { gone.grid = true; under(); numbers(); });
    }
    function wireAt(x, y, reach) { let best = null, bd = reach; if (st.net) st.net.segs.forEach((q) => { if (st.off[q.k] || Math.min(q.p[0], q.p[2]) > x + reach || Math.max(q.p[0], q.p[2]) < x - reach) return; const d = away(x, y, q.p[0], q.p[1], q.p[2], q.p[3]); if (d < bd) { bd = d; best = q; } }); return best; }
    function highlight(z) { box.querySelector("#euHi").innerHTML = z ? zones(z).map((s) => '<path d="' + M.shapes[s] + '"/>').join("") : ""; }

    // ---- erőművek: csak a réteg megnyitásakor töltődnek
    const plantsLoad = () => plants().then((a) => a.filter((p) => !p.s));       // ami tartósan nem termel, az a térképen nem szerepel
    const rad10 = (mw) => Math.max(narrow() ? 1.2 : 1.05, Math.sqrt(mw) / (narrow() ? 14 : 11.5));
    function plantsDraw() {
      const g = box.querySelector("#euP");
      if (st.layer !== "plants") { g.textContent = ""; st.list = null; return; }
      plantsLoad().then((list) => {
        if (st.layer !== "plants") return;
        gone.plants = false; st.list = list; g.innerHTML = list.map((p) => '<circle class="eu-pl ' + p.k + '" cx="' + p.at[0].toFixed(1) + '" cy="' + p.at[1].toFixed(1) + '" r="' + rad10(p.mw).toFixed(2) + '"/>').join(""); under(); numbers();
      }, () => { st.list = null; gone.plants = true; under(); numbers(); });
    }

    // ---- szövegek a térkép körül
    function when(i) { const d = new Date(st.m.ts[i]); return d.toLocaleDateString(en() ? "en-GB" : "hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" }) + ", " + clock(st.m.ts[i]); }
    function day(i) { const f = (x) => new Date(x).toLocaleDateString("en-CA", { timeZone: "Europe/Budapest" }); return f(st.m.ts[i]) === f(st.m.ts[last()]) ? "" : new Date(st.m.ts[i]).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "short", day: "numeric", timeZone: "Europe/Budapest" }) + " "; }
    const gone = {}, GONE = { plants: ["Az erőműlista most nem érhető el.", "The list of power plants is not available right now."], grid: ["A hálózat térképe most nem érhető el.", "The grid map is not available right now."] };      // betöltési hiba rétegenként
    /** Az adatfrissesség sora a látható réteghez és órához: az országok, az árzónák vagy a határok közül mennyi közölt erre az órára. */
    function fresh(L) {
      if (!root.GFQ) return ""; if (L.still) return root.GFQ.fresh({ ref: L.ref, got: L.got }, en()); const m = st.m, i = st.i; if (!m || i < 0) return ""; const e = Date.parse(m.ts[i]) + 36e5, P = Object.keys(m.price);
      const c = L.fill ? [m.flows.filter((p) => num(p.mw[i])).length, m.flows.length, t(" határ", " borders")] : L.kind === "price" ? [P.filter((z) => num(m.price[z][i])).length, P.length, t(" árzóna", " zones")] : [COUNTRIES.filter((z) => L.get(m, z, i) != null).length, COUNTRIES.length, t(" ország", " countries")];
      return root.GFQ.fresh({ q: L.q, brief: true, to: e, got: L.fill || L.kind === "price" ? m.got.flow : m.got.gen, every: 2, cov: c[0] + "/" + c[1] + c[2] }, en());
    }
    function under() {
      if (gone[st.layer]) { $("euUnder").innerHTML = '<p><span class="nodata">' + two(GONE[st.layer]) + "</span></p>"; return; }
      const L = LAYERS[st.layer], timed = !L.still, grad = L.kind && RAMP[L.kind].l.map((_, j, a) => j / (a.length - 1)).map((x) => css(mix(L.kind, x, dark()))).join(",");
      const sc = L.kind === "price" ? st.scale || RAMP.price : L.kind ? { lo: 0, hi: RAMP[L.kind].hi, min: 0, max: Infinity } : null;
      const key = L.kind ? "<span>" + N(sc.lo) + '</span><i class="r" style="background:linear-gradient(90deg,' + grad + ')"></i><span>' + (sc.max > sc.hi ? "≥ " : "") + N(sc.hi) + " " + L.unit + "</span>" + (L.kind === "price" && sc.min < 0 ? '<span><i class="s" style="background:' + MINUS[dark() ? "d" : "l"] + '"></i>' + t("negatív ár", "negative price") + "</span>" : "") + '<span><i class="s h"></i>' + t("nincs adat", "no data") + "</span>"
        : L.fill ? "<span>" + t("kivitel", "exporting") + '</span><i class="r" style="background:linear-gradient(90deg,' + [-1, -0.5, -0.15, 0, 0.15, 0.5, 1].map((x) => balColor(x * BAL.top, dark())).join(",") + ')"></i><span>' + t("behozatal", "importing") + '</span><span><i class="s h"></i>' + t("egy-egy határ adata hiányzik", "some borders missing") + "</span>"
        : st.layer === "grid" ? KV.map((x) => '<button type="button" data-kv="' + x[0] + '" aria-pressed="' + !st.off[x[0]] + '"><i class="l g' + x[0] + '"></i>' + (x[1] || t("egyenáramú", "direct current")) + "</button>").join("")
        : st.layer === "plants" ? PLANT_KEY.map((x) => '<span><i class="s c" style="background:var(--f-' + { n: "nuclear", f: "gas", r: "wind" }[x[0]] + ')"></i>' + t(x[1], x[2]) + "</span>").join("") : "";
      const dots = L.fill && narrow() ? t(" Ezen a méreten csak a 200 MW fölötti áramlások látszanak.", " At this size only flows above 200 MW are shown.") : "";
      // az áramláshoz: a két kapcsoló
      const more = L.fill ? '<div class="eu-opt" role="group" aria-label="' + t("Megjelenítés", "Display") + '">' + [["vals", t("Értékek (MW)", "Values (MW)")], ["move", t("Mozgó nyilak", "Moving arrows")]].map((x) => '<button type="button" data-opt="' + x[0] + '" aria-pressed="' + (st[x[0]] && !(x[0] === "move" && still)) + '"' + (x[0] === "move" && still ? " disabled" : "") + ">" + x[1] + "</button>").join("") + "</div>" : "";
      const late = !L.fill || !st.m || st.i < 0 || st.i < st.m.flowNow ? "" : st.i > st.m.flowNow ? t(" Erre az órára még nem érkezett meg minden határ adata.", " Not every border has reported for this hour yet.") : st.m.flowNow < st.m.now ? t(" A határadatok órákkal később érkeznek: ez a legfrissebb óra, amelyre a zömük megvan.", " Border data arrive hours late: this is the latest hour with most of them in.") : "";
      $("euUnder").innerHTML = "<p><b>" + esc(two(L.t)) + (timed && st.m && st.i >= 0 ? ", " + clock(st.m.ts[st.i]) : "") + ".</b> " + esc(two(L.src)) + (st.layer === "gen" || st.layer === "co2" ? source(st.m, null, en(), st.i, st.i, true) : "") + dots + late + " " + fresh(L) + "</p>" + (key ? '<div class="eu-key' + (st.layer === "grid" ? " kv" : "") + '">' + key + "</div>" : "") + more;
      const row = $("euUnder").querySelector(".eu-opt"); if (row && st.m && st.i >= 0) row.append(clip());
    }
    // az áramlás 24 órája videóban (gfflowfilm.js); a gomb egyszer készül el, a sor újraírásakor is ugyanaz marad
    let clipBtn = null, flowFilm = null;
    function clip() {
      if (!clipBtn) { clipBtn = doc.createElement("button"); clipBtn.className = "eu-clip"; root.GF.clip(clipBtn, () => (root.GFScene ? [] : ["gfscene.js"]).concat("gfflowfilm.js"), () => { if (!flowFilm || flowFilm.m !== st.m) flowFilm = { m: st.m, src: root.GFFlowFilm.source(api, st.m) }; return flowFilm.src; }); }
      else if (!clipBtn.disabled) clipBtn.textContent = t("Videó mentése", "Save video");
      return clipBtn;
    }
    $("euUnder").addEventListener("click", (e) => {
      const o = e.target.closest("[data-opt]"), v = e.target.closest("[data-kv]"), back = (q) => { const b = $("euUnder").querySelector(q); if (b) b.focus(); };
      if (o) { const k = o.getAttribute("data-opt"); st[k] = !st[k]; try { root.localStorage.setItem("gf-fm-" + k, st[k] ? "1" : "0"); } catch (x) { /* tárolás nélkül is működik */ } labels(); flowsDraw(); under(); back('[data-opt="' + k + '"]'); }
      if (v) { const k = v.getAttribute("data-kv"); st.off[k] = !st.off[k]; box.querySelector("#euG").setAttribute("class", "eu-net" + KV.map((x) => (st.off[x[0]] ? " x" + x[0] : "")).join("")); under(); back('[data-kv="' + k + '"]'); }
    });
    /** A jobb oldali panel (gfeupanel.js): a réteghez, a kijelölt országhoz vagy vezetékhez tartozó számok. */
    function numbers() {
      const P = root.GFEuPanel, el = $("euNums"), m = st.m, had = el.contains(doc.activeElement) ? doc.activeElement.getAttribute("data-link") || "*" : "";
      if (P) el.innerHTML = P.html({ EU: api, layer: st.layer, m, i: m ? st.i : -1, z: st.pin ? st.sel : null, wire: st.wire, key: st.key, list: st.list || null, net: st.net, grid: root.GFEuGrid, cap: root.GFEuCap || null, hu: st.cap, ready: st.ready, gone: gone[st.layer], en: en(), esc,
        href: (z) => root.GF.carry("orszagok.html?orszag=" + z, root.location.search), link: (h) => root.GF.carry(h, root.location.search) });
      el.setAttribute("aria-label", t("A térkép rétegének adatai", "Data for this map layer"));
      if (had) (el.querySelector('[data-link="' + had + '"]') || el).focus({ preventScroll: true });        // újraíráskor a billentyűzet helye megmarad
      if (st.layer === "gen" && !root.GFEuCap && !st.capAsk) { st.capAsk = true; lib("gfeucap.js").then(numbers, () => { st.capAsk = false; }); }      // a kihasználtsághoz a beépített teljesítmény; csak ezen a rétegen töltődik
      const more = source(m, null, en(), st.i, st.i, true).trim(), p = $("euFill"); p.innerHTML = more; p.hidden = !more;
    }
    $("euNums").addEventListener("click", (e) => {
      if (e.target.closest("[data-back]")) { unpin(); $("euNums").focus({ preventScroll: true }); return; }
      const b = e.target.closest("[data-link]"); if (b) { st.key = b.getAttribute("data-link"); numbers(); pick(); }
    });
    /** A panelen kiválasztott határ a térképen is kiemelve. */
    function pick() { [].forEach.call(box.querySelectorAll("#euFl [data-f]"), (g) => { const f = g.getAttribute("data-f").split(">"); g.classList.toggle("pick", !!st.key && (st.key === f[0] + "-" + f[1] || st.key === f[1] + "-" + f[0])); }); }
    function head() {
      const late = !demo && st.m && st.m.now >= 0 && Date.now() - Date.parse(st.m.ts[st.m.now]) > 9 * 36e5;
      if (st.i >= 0 && LAYERS[st.layer].still && !late) { $("euWhen").textContent = new Date(demo ? st.m.ts[st.m.now] : Date.now()).toLocaleDateString(en() ? "en-GB" : "hu-HU", { dateStyle: "long", timeZone: "Europe/Budapest" }); return; }      // az erőművek és a hálózat rétege nem egy óra képe
      $("euWhen").textContent = st.i >= 0 ? when(st.i) + (late ? t(" – az adatok késnek", " – data are delayed") : "") : st.failed ? t("Az adatok most nem érhetők el.", "Data are not available right now.") : "\u00a0";
    }

    // ---- egy ország adatai: rámutatáskor és kijelöléskor
    const wire = (q) => (q.dc ? "<b>" + esc(q.dc.n) + '</b><span class="v">' + N(q.dc.mw) + " <small>MW</small></span>" + t("egyenáramú, ±", "direct current, ±") + N(q.dc.kv) + " kV" + (q.dc.km ? ", " + N(q.dc.km) + " km" : "") + t(", üzemben: ", ", in service since ") + q.dc.y + t(" óta", "") : "<b>" + q.v + " kV</b>" + t("átviteli vezeték, váltakozó áramú", "transmission line, alternating current"));
    const arrow = (f) => "<b>" + esc(nm(short(f.from))) + " → " + esc(nm(short(f.to))) + '</b><span class="v">' + N(f.mw) + " <small>MW</small></span>" + t("fizikai áramlás, mért", "physical flow, measured");
    function detail(z, plant) {
      const m = st.m, i = st.i, own = (fn, d, u) => { const v = zones(z).length > 1 && fn === price ? null : of(fn, m, z, i); return v == null ? null : N(v, d) + " " + u; };
      if (plant) return "<b>" + esc(plant.n) + '</b><span class="v">' + N(plant.mw) + " <small>MW</small></span>" + esc(two(plant.t)) + ", " + esc(nm(NAMES[plant.c] ? plant.c : plant.c === "DE" || plant.c === "LU" ? "DE_LU" : plant.c));
      if (!m || i < 0) return "<b>" + esc(nm(z)) + "</b>" + t("nincs adat", "no data");
      const ps = (SPLIT[z] || []).map((s) => price(m, s, i)).filter(num), rows = [], c = PARENT[z] || z, link = "orszagok.html?orszag=" + c, E2 = c === "IT" ? "IT_NORD" : c, P = partners(m, E2, i);
      const pr = ps.length ? (Math.min(...ps) === Math.max(...ps) ? N(ps[0]) : N(Math.min(...ps)) + "–" + N(Math.max(...ps))) + " €/MWh" : own(price, 0, "€/MWh"), g = of(gen, m, z, i);
      const all = { price: [t("Másnapi ár", "Day-ahead price"), pr], gen: [t("Nap és szél", "Solar and wind"), own(share, 0, "%")], co2: [t("CO₂-intenzitás", "CO₂ intensity"), own(co2, 0, "g/kWh")], total: [t("Termelés", "Generation"), g == null ? null : N(g) + " MW"],
        flow: P && P.net != null ? [P.net >= 0 ? t("Nettó import", "Net import") : t("Nettó export", "Net export"), N(Math.abs(P.net)) + " MW"] : st.layer === "flow" && P ? [known(m, z, i).v >= 0 ? t("nettó import a közölt határokon", "net import over the reported borders") : t("nettó export a közölt határokon", "net export over the reported borders"), N(Math.abs(known(m, z, i).v)) + " MW"] : [t("Nettó import", "Net import"), null] };
      const own100 = st.layer === "plants" && st.list ? st.list.filter((p) => (p.c === "DE" || p.c === "LU" ? "DE_LU" : p.c) === c) : null;      // az Erőművek rétegen: mennyi erőmű van az országban
      if (own100) all.plants = [t("beépítve, ", "installed, ") + N(own100.length) + t(" erőműben (100 MW-tól)", " plants (100 MW or more)"), own100.length ? N(own100.reduce((s, p) => s + p.mw, 0) / 1000, 1) + " GW" : null];
      const first = all[st.layer] || all.total; Object.keys(all).forEach((k) => { if (all[k] !== first) rows.push(all[k]); });
      const partner = st.layer === "flow" && P ? P.in.slice(0, st.pin ? 99 : 4).map((x) => ["← " + nm(short(x.z)), N(x.mw) + " MW"]).concat(P.out.slice(0, st.pin ? 99 : 4).map((x) => ["→ " + nm(short(x.z)), N(x.mw) + " MW"])) : rows;
      return "<b>" + esc(nm(z)) + "</b>" + '<span class="v">' + (first[1] || "<small>" + t("nincs adat", "no data") + "</small>") + " <small>" + esc(first[0]) + "</small></span><dl>" + partner.map((r) => "<dt>" + esc(r[0]) + "</dt><dd>" + (r[1] || t("nincs adat", "no data")) + "</dd>").join("") + "</dl>" +
        '<a data-gf-nocap href="' + root.GF.carry(link, root.location.search) + '">' + t("Az ország részletesen", "Country in detail") + ' →</a><button type="button" data-gf-nocap aria-label="' + t("Bezárás", "Close") + '">×</button>';
    }
    function showTip(html, x, y, pin) {
      st.pin = !!pin; tip.innerHTML = html; tip.className = "eu-tip on" + (pin ? " pin" + (y > box.clientHeight / 2 ? " up" : "") + (st.layer === "flow" ? " dock" : "") : "");      // az áramlásnál a kártya oldalt áll, hogy a kijelölt ország vonalait ne takarja
      const W = box.clientWidth, w = tip.offsetWidth, h = tip.offsetHeight;
      tip.style.left = Math.min(Math.max(6, x + 14), W - w - 6) + "px"; tip.style.top = Math.max(4, Math.min(y - h - 12 < 4 ? y + 16 : y - h - 12, box.clientHeight - h - 4)) + "px";
    }
    function unpin() { const was = st.sel; st.sel = null; st.pin = false; tip.className = "eu-tip"; highlight(null); if (was && st.layer === "flow") { labels(); flowsDraw(); } if (was) numbers(); }
    /** Ország kijelölése: kerete és kártyája; az áramlásnál a behozatala és a kivitele is kiemelve. */
    function choose(z, x, y) { st.sel = z; st.pin = true; st.pinAt = [x, y]; highlight(z); if (st.layer === "flow") { labels(); flowsDraw(); } showTip(detail(z), x, y, true); numbers(); }
    const local = (e) => { const b = box.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    function plantAt(e) {                                                       // a kicsi pontokat ujjal is el lehet találni
      const k = unit(), p = local(e), x = vb[0] + p[0] * k, y = vb[1] + p[1] * k, reach = (e.pointerType === "mouse" ? 5 : 16) * k; let best = null, bd = Infinity;
      st.list.forEach((q) => { const d = Math.hypot(q.at[0] - x, q.at[1] - y) - rad10(q.mw); if (d < reach && d < bd) { bd = d; best = q; } }); return best;
    }
    /** Az áramlás vagy a vezeték kártyája, ha a mutató közel van hozzá. */
    function near(e) { const k = unit(), p = local(e), x = vb[0] + p[0] * k, y = vb[1] + p[1] * k, reach = (e.pointerType === "mouse" ? 6 : 12) * k, f = st.layer === "flow" ? flowAt(x, y, reach) : null, w = st.layer === "grid" ? wireAt(x, y, reach) : null; return f ? arrow(f) : w ? wire(w) : null; }
    function hover(e) {
      if (st.pin) return;
      const pl = st.list ? plantAt(e) : null, el = e.target.closest && e.target.closest("[data-z]"), z = el && el.getAttribute("data-z"), p = local(e), thing = pl ? detail(null, pl) : near(e);
      if (thing) { highlight(null); showTip(thing, p[0], p[1]); } else if (z) { highlight(z); showTip(detail(z), p[0], p[1]); } else unpin();
    }
    base.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && !(drag && drag.on)) hover(e); });
    base.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !st.pin) unpin(); });
    base.addEventListener("click", (e) => {
      if (dragged) return;                                                         // húzás vége, nem kattintás (lassú gépen is: a következő lenyomásig)
      const pl = st.list ? plantAt(e) : null, el = e.target.closest("[data-z]"), z = el && el.getAttribute("data-z"), p = local(e), w = st.layer === "grid" ? near(e) : null, k = unit(), at = [vb[0] + p[0] * k, vb[1] + p[1] * k], reach = (e.pointerType === "mouse" ? 6 : 12) * k, f = st.layer === "flow" ? flowAt(at[0], at[1], reach) : null; stop();
      if (f) { unpin(); st.key = f.key; numbers(); pick(); if (narrow()) showTip(arrow(f), p[0], p[1], true); return; }      // egy határ áramlása: az időbeli menete a panelen
      if (w) { unpin(); st.wire = wireAt(at[0], at[1], reach); numbers(); showTip(w, p[0], p[1], narrow()); return; }
      if (pl) { unpin(); showTip(detail(null, pl), p[0], p[1], true); } else if (z && z !== st.sel) choose(z, p[0], p[1]); else unpin();
    });
    tip.addEventListener("click", (e) => { if (e.target.closest("button")) unpin(); });
    doc.addEventListener("keydown", (e) => { if (e.key === "Escape" && st.pin) unpin(); });

    // ---- nagyítás: gombokkal, dupla kattintással vagy Ctrl + görgővel; nagyítva egérrel húzható, a gombokon állva a nyilakkal léptethető
    const place = (e) => { const p = local(e), k = unit(); return [vb[0] + p[0] * k, vb[1] + p[1] * k]; };
    function zoomBy(f, q) { const z = Math.max(1, Math.min(6, st.zoom * f)), c = [vb[0] + vb[2] / 2, vb[1] + vb[3] / 2], r = st.zoom / z; unpin(); zoomTo(z, q ? [q[0] + (c[0] - q[0]) * r, q[1] + (c[1] - q[1]) * r] : st.zoom === 1 ? null : c); redraw(); }
    $("euZoom").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const k = b.getAttribute("data-zoom"); zoomBy(k === "in" ? 1.6 : k === "out" ? 1 / 1.6 : 0.01); if (b.disabled) $("euZoom").firstChild.focus(); });
    $("euZoom").addEventListener("keydown", (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || st.zoom === 1) return; e.preventDefault(); unpin(); zoomTo(st.zoom, [st.at[0] + d[0] * vb[2] / 6, st.at[1] + d[1] * vb[3] / 6]); redraw(); });
    base.addEventListener("dblclick", (e) => { if (!narrow()) { e.preventDefault(); zoomBy(1.8, place(e)); } });
    base.addEventListener("wheel", (e) => { if (!e.ctrlKey || narrow()) return; e.preventDefault(); zoomBy(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 200), place(e)); }, { passive: false });
    let drag = null, dragged = false;
    const fingers = new Map(), two2 = () => { const q = [...fingers.values()], r = box.getBoundingClientRect(); return { d: Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) || 1, m: [(q[0][0] + q[1][0]) / 2 - r.left, (q[0][1] + q[1][1]) / 2 - r.top] }; };
    base.addEventListener("pointerdown", (e) => {
      dragged = false; if (e.pointerType !== "mouse") fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) { const q = two2(), k = unit(); drag = { d: q.d, z: st.zoom, w: [vb[0] + q.m[0] * k, vb[1] + q.m[1] * k], on: false }; }      // két ujj: nagyítás
      else if (st.zoom > 1 && e.button === 0 && fingers.size < 2) drag = { x: e.clientX, y: e.clientY, at: st.at.slice(), on: false };
    });
    root.addEventListener("pointermove", (e) => {
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (drag && drag.d) { if (fingers.size < 2) return; if (!drag.on) { drag.on = true; unpin(); } const q = two2(), z = Math.max(1, Math.min(6, drag.z * q.d / drag.d)), k = whole[2] / z / box.clientWidth; zoomTo(z, [drag.w[0] - q.m[0] * k + whole[2] / z / 2, drag.w[1] - q.m[1] * k + whole[3] / z / 2]); return; }
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.on && Math.hypot(dx, dy) < 5) return; if (!drag.on) { drag.on = true; unpin(); box.classList.add("drag"); } zoomTo(st.zoom, [drag.at[0] - dx * unit(), drag.at[1] - dy * unit()]); });
    const lift = (e) => { fingers.delete(e.pointerId); if (fingers.size) return; if (drag && drag.on) { dragged = true; box.classList.remove("drag"); redraw(); } drag = null; };
    root.addEventListener("pointerup", lift); root.addEventListener("pointercancel", lift);

    // ---- keresés: a kiválasztott országot a térkép kijelöli
    function options() { $("euList").innerHTML = COUNTRIES.map(nm).sort((a, b) => a.localeCompare(b, en() ? "en" : "hu")).map((n) => '<option value="' + esc(n) + '">').join(""); const q = $("euQ"); q.placeholder = t("Ország keresése", "Find a country"); q.setAttribute("aria-label", q.placeholder); }
    const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    function find(loose) {
      const q = plain($("euQ").value), old = $("euFind").querySelector(".no"); if (old) old.remove(); if (!q) return;
      const all = COUNTRIES.filter((z) => zones(z).length), z = all.find((c) => NAMES[c].some((n) => plain(n) === q)) || (loose && all.find((c) => NAMES[c].some((n) => plain(n).indexOf(q) === 0)));
      if (!z) { if (loose) { const s = doc.createElement("span"); s.className = "no"; s.setAttribute("role", "status"); s.textContent = t("Nincs ilyen ország a térképen.", "No such country on the map."); $("euFind").append(s); } return; }
      stop(); if (st.zoom > 1) { zoomTo(1); redraw(); }
      const l = zones(z).map((s) => M.labels[s]).sort((a, b) => b[2] - a[2])[0], k = unit(); choose(z, (l[0] - vb[0]) / k, (l[1] - vb[1]) / k);
    }
    $("euFind").addEventListener("submit", (e) => { e.preventDefault(); find(true); });
    $("euQ").addEventListener("input", (e) => { if (e.inputType === "insertReplacementText" || !e.inputType) find(false); });

    // ---- réteg, óra, lejátszás
    const play = $("euPlay"), btn = play.querySelector("button"), range = play.querySelector("input"), out = play.querySelector("output");
    function ctl() {
      const timed = !LAYERS[st.layer].still, on = !!(st.m && st.i >= 0 && timed && last() > first()); play.classList.toggle("none", !timed); play.classList.toggle("off", !on); btn.disabled = range.disabled = !on;
      if (st.m && st.i >= 0) { range.max = last() - first(); range.value = st.i - first(); out.textContent = day(st.i) + clock(st.m.ts[st.i]); range.setAttribute("aria-valuetext", when(st.i)); }
      btn.classList.toggle("run", !!st.timer); btn.setAttribute("aria-label", st.timer ? t("Lejátszás megállítása", "Pause playback") : st.layer === "flow" ? t("Az elmúlt 48 óra lejátszása", "Play the past 48 hours") : t("Az elmúlt 24 óra lejátszása", "Play the past 24 hours")); range.setAttribute("aria-label", t("Óra", "Hour"));
      [].forEach.call($("euSeg").children, (b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-layer") === st.layer)));
    }
    function hour() { head(); fill(); labels(); flowsDraw(); numbers(); under(); ctl(); table(); if (st.pin && st.sel) tip.innerHTML = detail(st.sel); }
    /** Amíg a látogató nem választ órát, minden réteg a saját legfrissebb használható óráján áll. */
    const start = () => (st.layer === "flow" ? st.m.flowNow : st.layer === "price" ? st.m.priceNow : st.m.now), first = () => (st.layer === "flow" ? st.m.flowFrom : st.layer === "price" ? Math.max(0, st.m.priceNow - 23) : st.m.from), last = () => (st.layer === "price" ? st.m.priceNow : st.m.to);      // a határadat két napra van meg, a többi réteg egy napot játszik le; az ár a most érvényes óráig ismert
    function layer(l) { const keep = st.pin && st.sel; st.layer = l; st.wire = null; unpin();      // a kijelölt ország rétegváltáskor is kijelölve marad
      if (LAYERS[l].still) stop(); if (st.m && st.i >= 0) { const to = st.moved ? Math.min(last(), Math.max(first(), st.i)) : start(); if (to !== st.i) { st.i = to; table(); } } head(); numbers(); fill(); labels(); flowsDraw(); plantsDraw(); gridDraw(); under(); ctl(); if (keep) choose(keep, st.pinAt[0], st.pinAt[1]); }
    function stop() { if (!st.timer) return; clearInterval(st.timer); st.timer = 0; ctl(); }
    $("euSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-layer]"); if (b) layer(b.getAttribute("data-layer")); });
    range.addEventListener("input", () => { const v = +range.value; stop(); st.moved = true; st.i = first() + v; hour(); });
    btn.addEventListener("click", () => {
      if (st.timer) return stop();
      if (st.i >= last() || !st.moved) st.i = first(); st.moved = true;
      st.timer = setInterval(() => { if (st.i >= last()) return stop(); st.i++; hour(); }, 800); hour();
    });

    // ---- táblázat: ugyanazok az értékek szövegként; csak kinyitva épül
    function table() {
      if (!$("euTab").open || !st.m || st.i < 0) return;
      const m = st.m, i = st.i, cell = (v, d) => (v == null ? '<td class="no">' + t("nincs", "none") + "</td>" : "<td>" + N(v, d) + "</td>"), rows = Object.keys(paths).sort((a, b) => nm(a).localeCompare(nm(b), en() ? "en" : "hu"));
      $("euTabBody").innerHTML = '<table><thead><tr><th scope="col">' + t("Ország, árzóna", "Country, zone") + "</th>" + [[t("Ár", "Price"), "€/MWh"], [t("Nap és szél", "Solar and wind"), "%"], [t("CO₂", "CO₂"), "g/kWh"], [t("Termelés", "Generation"), "MW"]].map((c) => '<th scope="col">' + c[0] + "<small>" + c[1] + "</small></th>").join("") + "</tr></thead><tbody>" +
        rows.map((z) => '<tr><th scope="row">' + esc(nm(z)) + "</th>" + cell(price(m, z, i)) + cell(of(share, m, z, i)) + cell(of(co2, m, z, i)) + cell(gen(m, z, i)) + "</tr>").join("") + "</tbody></table>";
      const T = totals(m, i); if (T.missing.length) $("euTabBody").insertAdjacentHTML("beforeend", '<p class="hint" id="euGone">' + t(clock(m.ts[i]) + "-ra nincs közölt vagy hihető termelési adat: ", "No reported or credible generation data for " + clock(m.ts[i]) + ": ") + T.missing.map((z) => esc(nm(z))).join(", ") + ".</p>");
      const more = source(m, null, en(), i, i, true); if (more) $("euTabBody").insertAdjacentHTML("beforeend", '<p class="hint" id="euFilled">' + more.trim() + "</p>");
    }
    $("euTab").addEventListener("toggle", table);

    // ---- megállapítások és kártyák
    function odd() {
      const f = st.m ? findings(st.m, en()) : [];
      $("euOdd").innerHTML = f.length ? f.map((x) => '<li data-r="' + x.id + '"><b>' + esc(x.title) + "</b><p>" + esc(x.text) + "</p></li>").join("") : "<li><p>" + t("Most nincs elég friss adat a megállapításokhoz.", "There are not enough recent data for findings right now.") + "</p></li>";
    }
    const card = (k, h, pic, f) => '<span class="k">' + k + '</span><span class="t">' + h + "</span>" + pic + '<span class="f">' + f + "</span>";
    /** A legnagyobb nettó exportőrök és importőrök a határáramlásokból; csak az az ország, amelynek minden határáról van adat. */
    function balance() {
      const m = st.m, i = m ? m.flowNow : -1, all = m && i >= 0 ? COUNTRIES.map((z) => ({ z, p: partners(m, z, i) })).filter((x) => x.p && x.p.net != null && Math.abs(x.p.net) >= 1).map((x) => ({ z: x.z, v: -x.p.net })).sort((a, b) => b.v - a.v) : [];
      const pick = all.length > 6 ? all.filter((x) => x.v > 0).slice(0, 3).concat(all.filter((x) => x.v < 0).slice(-3)) : all, top = Math.max(1, ...pick.map((x) => Math.abs(x.v)));
      $("euBal").setAttribute("href", root.GF.carry("orszagok.html", root.location.search));
      $("euBal").innerHTML = card(t("Országok", "Countries") + (i >= 0 ? ", " + clock(m.ts[i]) : ""), t("Ki ad el, és ki vesz villamos energiát?", "Who is selling and who is buying electricity?"), pick.length ? '<div class="eu-bars">' + pick.map((x) => "<span>" + esc(nm(x.z)) + '</span><i class="' + (x.v > 0 ? "sell" : "buy") + '" style="width:' + (100 * Math.abs(x.v) / top).toFixed(1) + '%"></i><b>' + (x.v > 0 ? "+" : "") + N(x.v / 1000, 1) + "</b>").join("") + "</div>" : '<div class="pic"><span class="nodata">' + t("A határáramlások most nem érhetők el.", "Cross-border flows are not available right now.") + "</span></div>",
        t("A határokon mért egyenleg, GW: + kivitel, − behozatal.", "Balance measured at the borders, GW: + export, − import."));
    }
    function cards() {
      const m = st.m, i = m ? m.now : -1; balance();
      // elemzés: az elmúlt 24 óra átlagára
      const pick = ["RO", "HU", "AT", "CZ", "DE_LU", "FR", "ES", "FI"].map((z) => { const v = []; if (m && i >= 0) for (let k = m.from; k <= m.to; k++) if (price(m, z, k) != null) v.push(price(m, z, k)); return { z, v: v.length >= 20 ? v.reduce((a, b) => a + b, 0) / v.length : null }; }).filter((x) => x.v != null).sort((a, b) => b.v - a.v), top = Math.max(1, ...pick.map((x) => x.v));
      $("euAn").innerHTML = card(t("Elemzés", "Analysis"), t("Mennyibe kerül a villamos energia Európában?", "What does electricity cost in Europe?"), pick.length ? '<div class="eu-bars">' + pick.map((x) => "<span>" + esc(nm(x.z)) + '</span><i style="width:' + Math.max(0, 100 * x.v / top).toFixed(1) + '%"></i><b>' + N(x.v) + "</b>").join("") + "</div>" : '<div class="pic"><span class="nodata">' + t("nincs adat", "no data") + "</span></div>",
        t("A másnapi ár átlaga az elmúlt 24 órában, €/MWh.", "Average day-ahead price over the past 24 hours, €/MWh."));
    }
    // A harmadik kérdés előnézete (E55): soronként egy ország, keletről nyugatra; ugyanaz a számítás, mint az elemzésben (gfeuan.js)
    let askNear = false, wave = null;
    function ask() {
      const h = $("euWave"); if (!h || !askNear || !st.ready) return;
      const draw = (A) => {
        const Q = A && A.wave(st.m), a = Q && A.answer("wave", Q, en()), R = a ? Q.rows : [], n = Math.min(8, R.length), L = Array.from({ length: n }, (_, i) => R[Math.round(i * (R.length - 1) / Math.max(1, n - 1))]);
        h.innerHTML = n ? L.map((r) => "<i>" + esc(nm(r.z)) + '</i><svg viewBox="0 0 24 10" preserveAspectRatio="none" aria-hidden="true">' + r.avg.map((v, x) => (num(v) ? '<rect x="' + (x + 0.04) + '" width=".92" height="10" opacity="' + (0.08 + 0.92 * Math.min(1, Math.max(0, v) / r.top)).toFixed(2) + '"/>' : "")).join("") + "</svg>").join("") + "<i></i><small><span>0</span><span>6</span><span>12</span><span>18</span><span>24 " + t("óra", "h") + "</span></small>" : '<span class="nodata">' + t("nincs adat", "no data") + "</span>";
        $("euWaveNote").textContent = a ? a.a + t(" Mért termelés, ", " Measured generation, ") + a.meta[0][1].replace(/\.$/, "") + "." : t("Az európai naptermelés keletről nyugatra, óránként.", "Solar generation across Europe from east to west, hour by hour."); h.setAttribute("data-ready", n ? "1" : "0");
      };
      wave = wave || (root.GFEuAn ? Promise.resolve() : script("gftarozo.js").then(() => script("gfeuan.js"))); wave.then(() => draw(root.GFEuAn), () => draw(null));
    }
    // Európa egy nap mozgásban (gfeuday.js): a jelenet és a tárolók adata csak akkor töltődik, ha a sáv közel van a képernyőhöz
    let sceneNear = false, scene = null;
    function day24() {
      const h = $("euScene"); if (!sceneNear || !st.ready || scene) return;
      scene = Promise.all([get("storage.json"), lib("gfscene.js").then(() => lib("gfeuday.js"))]).then((a) => {
        if (a[0]) addStorage(st.m, a[0]);
        const s = root.GFEuDay.mount(h, { EU: api, m: st.m }); h.scene = s; if (s) h.setAttribute("data-ready", "1");
        else h.innerHTML = '<p class="nodata">' + t("Most nincs elég teljes órányi adat az animációhoz.", "There are not enough complete hours of data for the animation right now.") + "</p>";
      }, () => { scene = null; h.innerHTML = '<p class="nodata">' + t("Az animáció most nem tölthető be.", "The animation cannot be loaded right now.") + "</p>"; });
    }
    // Szél és nap (gfatlas.js, gfeuwx.js), földgáz (gfeugaz.js, gfgazmap.js): a nagy adattérképek; a gázadat és a fájlok csak akkor töltődnek, ha a sáv közel van a képernyőhöz
    let duoNear = false; const duo = {}, lost = (h) => { h.querySelector(".at").innerHTML = '<p class="nodata">' + t("Ez az adat most nem érhető el; a következő gyűjtés újra megpróbálja.", "This data is not available right now; the next collection run will try again.") + "</p>"; h.classList.add("off"); h.setAttribute("data-ready", "0"); };
    function maps() {
      if (!duoNear) return; const a = $("szel-nap"), b = $("gaz-tarolok"), up = (h, x) => { if (x) h.setAttribute("data-ready", "1"); else lost(h); };
      if (st.ready && !duo.wx) duo.wx = Promise.all([lib("gfatlas.js"), lib("gfeucap.js"), lib("gfeuwx.js")]).then(() => up(a, a.atlas = root.GFEuWx.mount(a, { m: st.m, hu: st.cap, get })), () => lost(a));
      if (!duo.gas) duo.gas = Promise.all([get("gas.json"), lib("gfatlas.js"), lib("gfgassites.js"), lib("gfeugaz.js").then(() => lib("gfgazmap.js"))]).then((x) => { const m = root.GFEuGaz.model(x[0]); up(b, b.atlas = m && root.GFGazMap.mount(b, { m, sites: root.GFGasSites })); }, () => lost(b));
    }
    // Megtermelt energia (gfeuenergy.js): a fő számok, az időszakok és a hosszú távú változás; a havi adat csak akkor töltődik, ha a sáv közel van
    let energyNear = false, energy = null;
    function power() {
      if (!energyNear || !st.ready || energy) return; const h = $("szamokban");
      energy = Promise.all([root.GF.getJson("eu-energy.json", { static: true }).catch(() => null), lib("gfeuday.js"), lib("gfeuenergy.js")]).then((a) => { h.energy = root.GFEuEnergy.mount(doc, { EU: api, Day: root.GFEuDay, m: st.m, D: a[0] }); h.setAttribute("data-ready", "1"); },
        () => { energy = null; h.setAttribute("data-ready", "1"); ["enTiles", "enSum", "enTrend"].forEach((id) => { $(id).innerHTML = '<p class="nodata">' + t("Ez a rész most nem tölthető be; az oldal frissítésével újra próbálhatod.", "This part cannot be loaded right now; refresh the page to try again.") + "</p>"; }); });
    }
    const libs = {}, lib = (src) => (libs[src] = libs[src] || script(src).catch((e) => { delete libs[src]; throw e; }));
    const script = (src) => new Promise((res, rej) => { const s = doc.createElement("script"); s.src = root.GF.at("assets/" + src); s.async = false; s.onload = res; s.onerror = rej; doc.head.append(s); });

    // ---- indulás
    const words = () => { const z = $("euZoom"), b = z.children; z.setAttribute("aria-label", t("A térkép nagyítása", "Map zoom")); [t("Nagyítás", "Zoom in"), t("Kicsinyítés", "Zoom out"), t("Egész Európa", "All of Europe")].forEach((x, j) => { b[j].setAttribute("aria-label", x); b[j].title = x; }); };
    words(); frame(); options(); fill(); under(); numbers(); ctl(); cards(); plantsDraw(); gridDraw();      // az erőművek és a hálózat nem függ az óránkénti adattól
    const get = (f) => root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null);
    const strip = root.GFState && $("rsHost") ? root.GFState.mount($("rsHost"), { EU: api, demo }) : null;      // a rendszerállapot-sáv: a frekvencia nem vár az órás adatokra
    if (strip) get("frequency.json").then(strip.freq);
    Promise.all([get("countries.json"), get("europe.json"), get("engineer.json")]).then((a) => {
      st.m = model(a[0], a[1], a[2]); if (demo && st.m.now >= 0) st.m.priceNow = priceHour(st.m, Date.parse(st.m.ts[st.m.now]) + 1); st.cap = a[2] && a[2].installed_mw; st.i = start(); st.ready = true; st.failed = st.i < 0; st.scale = priceScale(st.m); if (strip) strip.model(st.m); hour(); odd(); cards(); ask(); power(); day24(); maps();
      box.setAttribute("data-ready", "1");
    });
    doc.addEventListener("gf-language", () => { words(); options(); hour(); odd(); cards(); ask(); if (st.pin && !st.sel) unpin(); });
    doc.addEventListener("gf-theme", () => { fill(); labels(); under(); });
    let size = ""; const resize = () => { const now = box.clientWidth + "x" + box.clientHeight; if (now === size) return; size = now; frame(); redraw(); if (!st.sel) unpin(); };
    if (root.ResizeObserver) new ResizeObserver(resize).observe(box); else root.addEventListener("resize", resize);
    if (root.IntersectionObserver) {
      new IntersectionObserver((es) => { const on = es[es.length - 1].isIntersecting; box.classList.toggle("on", on); if (!on) stop(); }, { threshold: 0.05 }).observe(box);
      const ia = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { ia.disconnect(); askNear = true; ask(); } }, { rootMargin: "300px" }); ia.observe($("euWave"));
      const ie = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { ie.disconnect(); energyNear = true; power(); } }, { rootMargin: "700px" }); ie.observe($("szamokban"));
      const ip = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { ip.disconnect(); sceneNear = true; day24(); } }, { rootMargin: "500px" }); ip.observe($("euScene"));
      const iq = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { iq.disconnect(); duoNear = true; maps(); } }, { rootMargin: "500px" }); iq.observe($("szel-nap"));
    } else { box.classList.add("on"); askNear = energyNear = sceneNear = duoNear = true; ask(); power(); day24(); maps(); }
  }
  Object.assign(api, { mount, plants, FUEL, view });
  return api;
});
