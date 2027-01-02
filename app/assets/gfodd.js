/* EuroPhase – „Mi a különös ma?” (E82): a letöltött mérésekből szabály választja ki a három legnagyobb eltérést.
   Mindegyik jelenséget a saját közelmúltjához mérjük (a legtöbbet az elmúlt hét nap óráihoz); a pont azt mondja meg, mennyire tér el a megszokottól.
   Egy témából legfeljebb egy megállapítás jelenik meg. Mindegyikhez tartozik érték, mértékegység, időszak, összevetési alap, forrás és hivatkozás a részletes ábrára.
   „Rekord” szó nincs: egy hét óráiból az nem derül ki. Kézzel írt állítás nincs; hiányzó adatból nem lesz megállapítás.
   A candidates és a pick Node-ban tesztelhető (tests/test_gfodd.js). Global: GFOdd. */
(function (root, make) {
  const api = make(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GFOdd = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";
  const H = 36e5, DAY = 24 * H, WEEK = 168, TZ = "Europe/Budapest", num = (v) => typeof v === "number" && isFinite(v), KEEP = "gf-odd", GAS = "gf-odd-gaz";
  const TOPIC = { ren: ["Nap és szél", "Solar and wind"], price: ["Árak", "Prices"], flow: ["Határáramlás", "Cross-border flows"], co2: ["CO₂-intenzitás", "CO₂ intensity"], gen: ["Termelés", "Generation"], ramp: ["Esti rámpa", "Evening ramp"], load: ["Fogyasztás", "Demand"], freq: ["Frekvencia", "Frequency"], out: ["Kiesés", "Outage"], year: ["Egy éve és most", "A year ago and now"], gas: ["Gáztárolók", "Gas storage"] };
  const KIND = { wind: ["a szélenergia", "wind power"], solar: ["a napenergia", "solar power"], hydro: ["a vízerőművek termelése", "hydro generation"], gas: ["a gázerőművek termelése", "gas-fired generation"], coal: ["a szénerőművek termelése", "coal-fired generation"], nuclear: ["az atomerőművek termelése", "nuclear generation"] };

  // ================================================================ számítás
  /** Egy érték a saját előzményéhez mérve: átlag, szórás, szélső értékek, és az órák hány százaléka volt kisebb. 48 érték alatt nincs összevetés. */
  function stat(list, x, least) {
    const a = list.filter(num); if (a.length < (least || 48) || !num(x)) return null;
    const avg = a.reduce((s, v) => s + v, 0) / a.length, sd = Math.sqrt(a.reduce((s, v) => s + (v - avg) * (v - avg), 0) / a.length);
    return { n: a.length, avg, sd, lo: Math.min(...a), hi: Math.max(...a), below: a.filter((v) => v < x).length / a.length, dev: sd > 0 ? (x - avg) / sd : 0 };
  }
  const range = (from, to) => { const a = []; for (let k = Math.max(0, from); k <= to; k++) a.push(k); return a; };
  /** Azok az országok, amelyek a get adatát az időszak szinte minden órájára (legfeljebb három hiány) és az utolsó órára is közlik; az idősor ezek összege, hiányos órára null. */
  function whole(EU, get, hours) {
    const Z = EU.COUNTRIES.filter((z) => get(z, hours[hours.length - 1]) != null && hours.filter((k) => get(z, k) == null).length <= 3);
    return { Z, v: hours.map((k) => { let s = 0; for (const z of Z) { const v = get(z, k); if (v == null) return null; s += v; } return Z.length ? s : null; }) };
  }
  const load = (EU, m, z, k) => { const S = root.GFState || (typeof require === "function" ? require("./gfstate.js") : null); return S.demand(EU, m, z, k); };
  const day = (ms) => new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ });
  /** Az árzónák átlagára óránként, a szokásos fogyasztással súlyozva; csak az az óra, amelyre a súly legalább 90 %-a megvan. */
  function mean(EU, m) {
    const w = {}; Object.keys(m.price).filter((z) => EU.NAMES[z] && !EU.SPLIT[z]).forEach((z) => { const a = (m.l[z] || []).filter((v) => v > 0); if (a.length >= 24) w[z] = a.reduce((s, v) => s + v, 0) / a.length; });
    const all = Object.values(w).reduce((s, v) => s + v, 0);
    return m.ts.map((_, k) => { let a = 0, b = 0; for (const z in w) { const p = EU.price(m, z, k); if (p != null) { a += w[z] * p; b += w[z]; } } return b > 0 && b >= 0.9 * all ? a / b : null; });
  }
  /** A gázadat rövid kivonata a böngészőben: a nagy fájlt a gáztárolói térkép tölti le, ide csak az eredménye jön át. G: a GFEuGaz modellje. */
  function gas(G) {
    const i = G && G.n, a = i > 0 ? G.net("EU", i) : null, f = i > 0 ? G.full("EU", i) : null, q = i > 0 ? G.ago(i) : -1; if (!a || f == null) return null;
    return { d: G.dates[i], out: a.v, last: range(i - 30, i - 1).map((k) => G.net("EU", k)).filter(Boolean).map((x) => x.v), full: f, ago: q >= 0 ? G.full("EU", q) : null };
  }
  const store = (k, v) => { try { const s = root.localStorage; if (v === undefined) return JSON.parse(s.getItem(k)); s.setItem(k, JSON.stringify(v)); } catch (e) { /* privát ablakban nincs tároló */ } return null; };

  /** Minden megállapítás, amelyhez most van elég adat. EU: GFEuropa, m: az órás modell, x: { F: frequency.json, X: engineer.json, E: eu-energy.json, gas: gas() kivonata }, now: ms. */
  function candidates(EU, m, x, en, now) {
    const out = [], i = m ? m.now : -1, t = (hu, e) => (en ? e : hu), N = (v, d) => EU.nf(v, d || 0, en), nm = (z) => EU.name(z, en), pct = (v) => EU.pct(v, en), C = (ms) => EU.clock(ms), at = (k) => Date.parse(m.ts[k]); x = x || {};
    if (i < 0) return out;
    const fix = (v, d) => String(+v.toFixed(d)), gw = (v) => N(v / 1000, Math.abs(v) < 9950 ? 1 : 0) + " GW";
    const date = (ms) => new Date(ms).toLocaleDateString(en ? "en-GB" : "hu-HU", { month: "short", day: "numeric", timeZone: TZ }), span = (a, b) => (day(a) === day(now) ? "" : date(a) + " ") + C(a).slice(0, 2) + "–" + C(b).slice(0, 2) + t(" óra", " h"), hour = (k) => span(at(k), at(k) + H);
    const add = (id, score, title, text, o) => out.push(Object.assign({ id, topic: id.split(":")[0], score: +score.toFixed(3), title, text, src: "ENTSO-E" }, o)), base = (S, x1, unit, d, label) => ({ v: +fix(x1, d), unit, d, base: { lo: S.lo, hi: S.hi, avg: S.avg, n: S.n, label } });
    const W = range(i - WEEK + 1, i), big = (z) => Math.min(1, 0.6 + 0.4 * EU.usual(m, z) / 30000), week = t("az elmúlt hét nap", "the past seven days");

    // Más forrásból pótolt termelés (m.filled): a felirat azt a forrást nevezi meg, amelyből a szám van, és azt a területet, amelyre szól (a német pótlás Luxemburg nélküli).
    // Egy ország a saját múltjával csak azonos forrású órákban vethető össze, különben a forrásváltás látszana eltérésnek.
    const fill = (z, k) => { const f = m.filled && m.filled[z]; return f && f.hours && f.hours[k] ? f : null; }, own1 = (s) => String(s).replace(/ \(.*\)$/, ""), same = (z, k, q) => fill(z, k) === fill(z, q);
    const place = (z, k) => { const f = fill(z, k); return f ? own1(en ? f.covers_en : f.covers) : nm(z); }, src = (Z, K) => { const o = {}; Z.forEach((z) => K.forEach((k) => { if (EU.gen(m, z, k) == null) return; const f = fill(z, k); o[f ? own1(f.source) : "ENTSO-E"] = 1; })); return Object.keys(o).sort((a, b) => (b === "ENTSO-E") - (a === "ENTSO-E") || a.localeCompare(b)).join(", ") || "ENTSO-E"; };

    // ---- nap és szél: Európa együttes aránya a hét óráihoz mérve; a hét csak olyan órákból vethető össze, amelyekből ugyanazok a nagy termelők hiányoznak
    const T = EU.totals(m, i);
    if (T.share != null) {
      const large = (q) => q.missing.filter((z) => EU.usual(m, z) >= 10000).join(), v = W.map((k) => { const w = EU.totals(m, k); return w.share != null && w.n >= T.n - 2 && w.missing.length <= T.missing.length + 2 && large(w) === large(T) ? w.share : null; }), S = stat(v, T.share, 96);
      const best = EU.COUNTRIES.map((z) => ({ z, v: EU.share(m, z, i), g: EU.gen(m, z, i) })).filter((q) => q.v != null && q.g >= 1000).sort((a, b) => b.v - a.v)[0], lead = best && best.v >= 1 ? t(" A legnagyobb arány: " + place(best.z, i) + ", " + pct(best.v) + ".", " The highest share: " + place(best.z, i) + ", " + pct(best.v) + ".") : "";
      if (S && Math.abs(T.share - S.avg) >= 5 && (S.below >= 0.9 || S.below <= 0.1)) {
        const top = T.share > S.avg, ext = top ? T.share >= S.hi - 1e-9 : T.share <= S.lo + 1e-9;
        add(ext ? "ren:record" : "ren:week", Math.abs(S.dev) + (ext ? 0.3 : 0), ext ? (top ? t("A hét legnagyobb nap- és szélaránya Európában: ", "This week's highest solar and wind share in Europe: ") : t("A hét legkisebb nap- és szélaránya Európában: ", "This week's lowest solar and wind share in Europe: ")) + pct(T.share) : (top ? t("Magas a nap- és szélenergia aránya: ", "High solar and wind share: ") : t("Alacsony a nap- és szélenergia aránya: ", "Low solar and wind share: ")) + pct(T.share),
          t("Az elmúlt hét nap átlaga " + pct(S.avg) + ".", "The average of the past seven days is " + pct(S.avg) + ".") + lead, Object.assign(base(S, T.share, "%", 0, week), { src: src(EU.COUNTRIES, W), when: hour(i), href: "index.html#szel-nap", go: t("Szél és nap térképen", "Wind and solar on the map") }));
      } else if (best && best.v >= 1) {
        const w = EU.part(m, best.z, i, ["wind"]), all = EU.part(m, best.z, i, ["wind", "solar"]), only = w != null && w >= 0.95 * all ? t("Ez szinte teljes egészében szélenergia. ", "Almost all of it is wind. ") : "", own = stat(W.map((k) => (same(best.z, k, i) ? EU.share(m, best.z, k) : null)), best.v, 96);
        add("ren:top", 0.35 + (own ? 0.2 * Math.max(0, own.dev) : 0), t(place(best.z, i) + " termelésének " + pct(best.v) + "-a nap- és szélenergia", place(best.z, i) + ": " + pct(best.v) + " of generation from solar and wind"), t("A legnagyobb arány a közlő országok között. ", "The highest share among the reporting countries. ") + only + t(T.n + " ország együttes aránya " + pct(T.share) + ".", "The share of " + T.n + " countries together is " + pct(T.share) + "."),
          Object.assign(own ? base(own, best.v, "%", 0, week) : { v: Math.round(best.v), unit: "%", d: 0 }, { src: src(EU.COUNTRIES, [i]), when: hour(i), href: "orszagok.html?orszag=" + best.z, go: t("Az ország részletesen", "Country in detail") }));
      }
      const A = whole(EU, (z, k) => { const g = EU.gen(m, z, k); return g == null ? null : EU.part(m, z, k, ["wind"]) || 0; }, W), y = A.v[A.v.length - 1], Q = stat(A.v, y, 96);
      if (Q && Q.avg >= 5000 && (Q.below >= 0.92 || Q.below <= 0.08) && Math.abs(y / Q.avg - 1) >= 0.25) {
        const top = y > Q.avg, ext = top ? y >= Q.hi : y <= Q.lo;
        add("ren:wind", Math.abs(Q.dev) + (ext ? 0.25 : 0), (top ? t("Erős szél Európában: ", "Strong wind across Europe: ") : t("Gyenge szél Európában: ", "Weak wind across Europe: ")) + gw(y), t("A szélerőművek termelése " + (ext ? "a hét órái közül most a leg" + (top ? "nagyobb" : "kisebb") : top ? "a hét legtöbb órájánál nagyobb" : "a hét legtöbb órájánál kisebb") + "; a heti átlag " + gw(Q.avg) + ". " + A.Z.length + " ország mérése.", (ext ? "This is the " + (top ? "highest" : "lowest") + " hour of wind generation this week" : "Wind generation is " + (top ? "above" : "below") + " most hours of the week") + "; the weekly average is " + gw(Q.avg) + ". Measured in " + A.Z.length + " countries."),
          Object.assign(base(Q, y, "MW", 0, week), { src: src(A.Z, W), when: hour(i), href: "index.html#szel-nap", go: t("Szél és nap térképen", "Wind and solar on the map") }));
      }
    }

    // ---- ár: negatív ár, a zónák közötti különbség, a mai és a tegnapi átlag; az ár órája a most érvényes óra
    const j = m.priceNow == null ? i : m.priceNow, neg = {}; let low = null;
    Object.keys(m.price).forEach((z) => { if (!EU.NAMES[z] || EU.SPLIT[z]) return; range(j - 23, j).forEach((k) => { const v = EU.price(m, z, k); if (v != null && v < 0) { neg[z] = (neg[z] || 0) + 1; if (!low || v < low.v) low = { v, z, k }; } }); });
    const cnt = Object.keys(neg).length, hrs = Object.values(neg).reduce((s, v) => s + v, 0), to = { href: "piac.html#prHost", go: t("Az árak térképen, óránként", "Prices on the map, hour by hour") };
    const near0 = low && low.v > -0.5 ? 1 : 0, lowP = low ? N(low.v, near0) : "";
    if (low) add("price:negative", 0.7 + Math.min(1, cnt / 12) + Math.min(0.9, -low.v / 60), t("Negatív ár " + cnt + " árzónában az elmúlt 24 órában", "Negative prices in " + cnt + (cnt === 1 ? " bidding zone" : " bidding zones") + " in the past 24 hours"),
      t("A legalacsonyabb: " + nm(low.z) + ", " + C(at(low.k)) + ", " + lowP + " €/MWh. Ilyenkor a termelő fizet azért, hogy átvegyék a villamos energiát.", "The lowest: " + nm(low.z) + ", " + C(at(low.k)) + ", " + lowP + " €/MWh. At such times generators pay to have their electricity taken."), Object.assign({ v: +fix(low.v, near0), unit: "€/MWh", d: near0, when: hour(low.k), hours: hrs }, to));
    const P = EU.extremes(m, j);
    if (P && P.hi.v - P.lo.v >= 1) {
      const gap = P.hi.v - P.lo.v, S = stat(m.ts.map((_, k) => { const q = EU.extremes(m, k); return q ? q.hi.v - q.lo.v : null; }), gap), r = P.hi.v / P.lo.v, times = P.lo.v >= 5 && r >= 1.5, wide = S && S.below >= 0.9 && gap >= 1.3 * S.avg;
      const sides = t("A legdrágább: ", "The highest: ") + EU.list(P.hi.zones, en) + ", " + N(P.hi.v) + t(" €/MWh; a legolcsóbb: ", " €/MWh; the lowest: ") + EU.list(P.lo.zones, en) + ", " + N(P.lo.v) + " €/MWh.";
      add("price:spread", 0.35 + (S ? 0.45 * Math.max(0, S.dev) : 0), wide ? t("Szokatlanul nagy árkülönbség Európán belül: ", "Unusually wide price gap across Europe: ") + N(gap) + " €/MWh" : times ? t(N(r, 1) + "-szeres árkülönbség Európán belül", "Prices differ by a factor of " + N(r, 1) + " across Europe") : t("Az árkülönbség Európán belül " + N(gap) + " €/MWh", "The price difference across Europe is " + N(gap) + " €/MWh"),
        sides + (S ? t(" A különbség háromnapos átlaga " + N(S.avg) + " €/MWh.", " The three-day average gap is " + N(S.avg) + " €/MWh.") : ""), Object.assign(S ? base(S, gap, "€/MWh", 0, t("a betöltött három nap", "the three days loaded")) : { v: Math.round(gap), unit: "€/MWh", d: 0 }, { when: hour(j) }, to));
    }
    const M = mean(EU, m), days = {}; M.forEach((v, k) => { const d = day(at(k)); (days[d] = days[d] || []).push(v); });
    const avg = (d) => { const a = days[d]; return a && a.length >= 23 && a.every(num) ? a.reduce((s, v) => s + v, 0) / a.length : null; }, a1 = avg(day(at(j))), a0 = avg(day(at(j) - DAY));
    if (a1 != null && a0 != null && Math.abs(a0) >= 10 && Math.abs(a1 / a0 - 1) >= 0.2) {
      const p = 100 * (a1 / a0 - 1);
      add("price:day", 0.55 + Math.min(1.4, Math.abs(p) / 40), t("Ma " + N(Math.abs(p)) + " %-kal " + (p > 0 ? "drágább" : "olcsóbb") + " a villamos energia, mint tegnap", "Electricity is " + pct(Math.abs(p)) + (p > 0 ? " dearer" : " cheaper") + " today than yesterday"), t("Az európai árzónák napi átlaga " + N(a1) + " €/MWh, tegnap " + N(a0) + " €/MWh volt. Másnapi (day-ahead) árak, a fogyasztással súlyozva.", "The daily average of the European bidding zones is " + N(a1) + " €/MWh; yesterday it was " + N(a0) + " €/MWh. Day-ahead prices, weighted by demand."), Object.assign({ v: Math.round(p), unit: "%", d: 0, when: t("egész nap", "the whole day") }, to));
    }

    // ---- áramlás: megfordult vagy szokatlanul erős határ, egyetlen határon beáramló nagy rész, szokatlan nettó behozatal
    const f = m.flowNow == null ? i : m.flowNow, R = range(f - 47, f), map = { href: "index.html?r=flow#europa-most", go: t("Az áramlások térképen", "Flows on the map") }; let odd = null, one = null, buy = null;
    m.flows.forEach((p) => {
      const v = p.mw[f], S = stat(R.map((k) => p.mw[k]), v, 36); if (!S) return; const turn = v * S.avg < 0 && Math.abs(v) >= 500 && Math.abs(S.avg) >= 400, much = Math.abs(v) >= 1000 && Math.abs(v) >= 1.5 * Math.abs(S.avg) && Math.abs(S.dev) >= 1.5; if (!turn && !much) return;
      const q = (turn ? 0.4 : 0) + Math.min(2.4, 0.45 * Math.abs(S.dev)) * Math.min(1.2, 0.5 + Math.abs(v - S.avg) / 3000); if (!odd || q > odd.q) odd = { p, v, S, turn, q };
    });
    if (odd) {
      const s = odd.v < 0 ? -1 : 1, a = s > 0 ? odd.p.a : odd.p.b, b = s > 0 ? odd.p.b : odd.p.a, S = { n: odd.S.n, avg: s * odd.S.avg, lo: s > 0 ? odd.S.lo : -odd.S.hi, hi: s > 0 ? odd.S.hi : -odd.S.lo };
      add(odd.turn ? "flow:turn" : "flow:strong", odd.q, (odd.turn ? t("Megfordult az áramlás: ", "The flow has reversed: ") : t("Erős határáramlás: ", "Strong cross-border flow: ")) + nm(a) + " → " + nm(b), odd.turn ? t(N(Math.abs(odd.v)) + " MW folyik át; a két nap átlaga " + N(-S.avg) + " MW volt az ellenkező irányban.", N(Math.abs(odd.v)) + " MW is flowing; the two-day average was " + N(-S.avg) + " MW in the other direction.") : t(N(Math.abs(odd.v)) + " MW, a két nap átlaga " + N(S.avg) + " MW" + (S.avg < 0 ? " (ellenkező irányban)" : "") + ".", N(Math.abs(odd.v)) + " MW; the two-day average is " + N(S.avg) + " MW."), Object.assign(base(S, Math.abs(odd.v), "MW", 0, t("az elmúlt két nap", "the past two days")), { when: hour(f) }, map));
    }
    const F = EU.flows(m, f);
    F.forEach((q) => { const l = load(EU, m, q.to, f); if (l >= 1000 && q.mw / l >= 0.4 && (!one || q.mw / l > one.r)) one = { f: q, l, r: q.mw / l }; });
    if (one) {
      const back = EU.partners(m, one.f.to, f).out.reduce((s, q) => s + q.mw, 0), p = m.flows.find((q) => q.key === one.f.key), s = p.a === one.f.from ? 1 : -1, S = stat(R.map((k) => { const l = load(EU, m, one.f.to, k); return l > 0 && num(p.mw[k]) ? 100 * s * p.mw[k] / l : null; }), 100 * one.r, 36);
      add("flow:single", 0.45 + (S ? 0.35 * Math.max(0, S.dev) : 0), t(nm(one.f.to) + " fogyasztásának " + pct(100 * one.r) + "-a egyetlen határon áramlott be", nm(one.f.to) + ": inflow over one border equals " + pct(100 * one.r) + " of demand"), t(nm(one.f.from) + " felől " + N(one.f.mw) + " MW érkezett, a fogyasztás " + N(one.l) + " MW volt.", N(one.f.mw) + " MW arrived from " + nm(one.f.from) + "; demand was " + N(one.l) + " MW.") + (back >= 100 ? t(" Közben más határokon " + N(back) + " MW ki is áramlott.", " Meanwhile " + N(back) + " MW flowed out over other borders.") : ""), Object.assign(S ? base(S, 100 * one.r, "%", 0, t("az elmúlt két nap", "the past two days")) : { v: Math.round(100 * one.r), unit: "%", d: 0 }, { when: hour(f), href: "orszagok.html?orszag=" + one.f.to, go: t("Az ország részletesen", "Country in detail") }));
    } else if (F.length && F[0].mw >= 100) {
      const p = m.flows.find((q) => q.key === F[0].key), s = p.a === F[0].from ? 1 : -1, S = stat(R.map((k) => (num(p.mw[k]) ? s * p.mw[k] : null)), F[0].mw, 36);
      add("flow:largest", 0.25, t("A legnagyobb határáramlás: ", "The largest cross-border flow: ") + nm(F[0].from) + " → " + nm(F[0].to), N(F[0].mw) + " MW." + (F[1] ? t(" A második: ", " The second: ") + nm(F[1].from) + " → " + nm(F[1].to) + ", " + N(F[1].mw) + " MW." : ""), Object.assign(S ? base(S, F[0].mw, "MW", 0, t("az elmúlt két nap", "the past two days")) : { v: Math.round(F[0].mw), unit: "MW", d: 0 }, { when: hour(f) }, map));
    }
    EU.COUNTRIES.forEach((z) => {
      const r = (k) => { const b = EU.balance(m, z, k), l = load(EU, m, z, k); return b != null && l >= 2000 ? 100 * b / l : null; }, v = r(f); if (v == null || v < 20) return; const S = stat(R.map(r), v, 36); if (!S || v - S.avg < 12 || S.dev < 1.3) return;
      const q = (0.3 + 0.5 * S.dev) * big(z); if (!buy || q > buy.q) buy = { z, v, S, q };
    });
    if (buy) add("flow:import", buy.q, t(nm(buy.z) + " fogyasztásának " + pct(buy.v) + "-át nettó behozatal adta", nm(buy.z) + ": net imports covered " + pct(buy.v) + " of demand"), t("A két nap átlaga " + pct(buy.S.avg) + ". Ez egy óra határegyenlege, nem az ország tartós importfüggősége.", "The two-day average is " + pct(buy.S.avg) + ". This is the border balance of one hour, not the country's lasting import dependence."), Object.assign(base(buy.S, buy.v, "%", 0, t("az elmúlt két nap", "the past two days")), { when: hour(f), href: "elemzesek.html#kerdes-import", go: t("Importfüggőség országonként", "Import dependence by country") }));

    // ---- CO₂: a nagy termelők közül, amelyik a saját hetétől a leginkább eltér
    let dirty = null; const all = [];
    EU.COUNTRIES.forEach((z) => { const v = EU.co2(m, z, i), g = EU.gen(m, z, i); if (v == null || g < 1000) return; all.push({ z, v }); if (EU.usual(m, z) < 4000) return; const S = stat(W.map((k) => (same(z, k, i) ? EU.co2(m, z, k) : null)), v, 96); if (!S || Math.abs(S.dev) < 1.5 || Math.abs(v - S.avg) < 40) return; const q = Math.abs(S.dev) * 0.85 * big(z); if (!dirty || q > dirty.q) dirty = { z, v, S, q }; });
    const est = t("Becslés a termelés összetételéből.", "Estimated from the generation mix."), co = { when: hour(i), href: "elemzesek.html#kerdes-co2", go: t("CO₂-intenzitás országonként", "CO₂ intensity by country") };
    if (dirty) add("co2:week", dirty.q, t(place(dirty.z, i) + ": szokatlanul " + (dirty.v > dirty.S.avg ? "magas" : "alacsony") + " CO₂-intenzitás, ", place(dirty.z, i) + ": unusually " + (dirty.v > dirty.S.avg ? "high" : "low") + " CO₂ intensity, ") + N(dirty.v) + " g/kWh", t("Az ország heti átlaga " + N(dirty.S.avg) + " g/kWh. ", "The country's weekly average is " + N(dirty.S.avg) + " g/kWh. ") + est, Object.assign(base(dirty.S, dirty.v, "g/kWh", 0, week), co, { src: src([dirty.z], [i]) }));
    all.sort((a, b) => a.v - b.v);
    if (all.length > 1) add("co2:range", 0.2, t("A legkisebb CO₂-intenzitás: ", "The lowest CO₂ intensity: ") + place(all[0].z, i) + ", " + N(all[0].v) + " g/kWh", t("A legnagyobb: ", "The highest: ") + place(all[all.length - 1].z, i) + ", " + N(all[all.length - 1].v) + " g/kWh. " + est, Object.assign({ v: Math.round(all[0].v), unit: "g/kWh", d: 0 }, co, { src: src(all.map((q) => q.z), [i]) }));

    // ---- termelés: a legnagyobb órás változás egy országban, a saját heti változásaihoz mérve; ami a következő órában visszaugrik, az adathiba gyanús, kimarad
    let jump = null;
    EU.COUNTRIES.filter((z) => EU.usual(m, z) >= 4000).forEach((z) => Object.keys(KIND).forEach((q) => {
      const v = W.map((k) => EU.part(m, z, k, [q])), d = v.map((a, k) => (k && num(a) && num(v[k - 1]) && same(z, W[k], W[k - 1]) ? a - v[k - 1] : null)), n = d.length;
      for (let k = Math.max(1, n - 24); k < n - 1; k++) {
        const back = (a) => a != null && a * d[k] < 0 && Math.abs(a) > 0.6 * Math.abs(d[k]); if (d[k] == null || Math.abs(d[k]) < 1500 || d[k + 1] == null || back(d[k + 1]) || back(d[k - 1])) continue;
        const rest = d.filter((a, r) => a != null && r !== k).map(Math.abs).sort((a, b) => a - b); if (rest.length < 96) continue; const p95 = rest[Math.floor(0.95 * rest.length)], r = Math.abs(d[k]) / Math.max(200, p95); if (r < 1.5) continue;
        const s = Math.min(2.2, 0.5 * r) * big(z); if (!jump || s > jump.s) jump = { z, q, k: W[k], d: d[k], a: v[k - 1], b: v[k], p95, s };
      }
    }));
    if (jump) add("gen:jump", jump.s, t(place(jump.z, jump.k) + ": egy óra alatt " + gw(Math.abs(jump.d)) + "-tal " + (jump.d > 0 ? "nőtt " : "csökkent ") + KIND[jump.q][0], place(jump.z, jump.k) + ": " + KIND[jump.q][1] + (jump.d > 0 ? " rose by " : " fell by ") + gw(Math.abs(jump.d)) + " in one hour"), t(gw(jump.a) + " után " + gw(jump.b) + ". A hét óráinak 95 %-ában a változás " + gw(jump.p95) + " alatt maradt.", "From " + gw(jump.a) + " to " + gw(jump.b) + ". In 95% of the week's hours the change stayed below " + gw(jump.p95) + "."), { v: Math.round(jump.d), unit: "MW", d: 0, src: src([jump.z], [jump.k]), when: hour(jump.k), href: "orszagok.html?orszag=" + jump.z + "#cxDay", go: t("Az ország napja forrásonként", "The country's day by source") });

    // ---- esti rámpa: a nap és a szél nélküli fogyasztás legnagyobb háromórás növekedése délután kettő és este tíz között, napról napra
    const D = range(i - 191, i), A2 = whole(EU, (z, k) => { const l = load(EU, m, z, k); return l == null || EU.gen(m, z, k) == null ? null : l - (EU.part(m, z, k, ["wind", "solar"]) || 0); }, D), eve = {};
    A2.v.forEach((v, n) => { const ms = at(D[n]), h = +C(ms).slice(0, 2); if (v != null && h >= 14 && h <= 21) (eve[day(ms)] = eve[day(ms)] || []).push({ v, k: D[n] }); });
    const ramps = Object.keys(eve).sort().filter((d) => eve[d].length === 8).map((d) => { let b = null; for (let k = 3; k < 8; k++) { const s = eve[d][k].v - eve[d][k - 3].v; if (!b || s > b.v) b = { v: s, a: eve[d][k - 3].k, b: eve[d][k].k }; } return b; }), now1 = ramps[ramps.length - 1];
    if (ramps.length >= 5 && A2.Z.length >= 12 && now1.v > 5000 && at(now1.b) > now - 30 * H) {
      const S = stat(ramps.slice(0, -1).map((r) => r.v), now1.v, 4), more = now1.v > S.hi && now1.v >= 1.1 * S.avg;
      add("ramp:evening", more ? 0.5 + Math.min(1.5, 0.5 * S.dev) : 0.3, (more ? t("A hét legmeredekebb esti rámpája: ", "This week's steepest evening ramp: ") : t("Esti rámpa: ", "Evening ramp: ")) + t("három óra alatt ", "") + gw(now1.v) + t("", " in three hours"), t("Ennyivel kellett többet termelnie a szabályozható erőműveknek és a behozatalnak, ahogy lement a nap és nőtt a fogyasztás. Az előző napok átlaga " + gw(S.avg) + ".", "This is how much more dispatchable plants and imports had to deliver as the sun set and demand rose. The average of the previous days is " + gw(S.avg) + "."), Object.assign(base(S, now1.v, "MW", 0, t("az előző " + (ramps.length - 1) + " nap", "the previous " + (ramps.length - 1) + " days")), { src: src(A2.Z, D), when: span(at(now1.a), at(now1.b)), href: "elemzesek.html#kerdes-rampa", go: t("Esti rámpa országonként", "Evening ramp by country") }));
    }

    // ---- fogyasztás: az utolsó 24 óra csúcsa az előző hat nap csúcsaihoz mérve
    const L = whole(EU, (z, k) => load(EU, m, z, k), W), peak = (a, b) => { let p = null; for (let k = a; k <= b; k++) if (L.v[k] != null && (!p || L.v[k] > p.v)) p = { v: L.v[k], k: W[k] }; return p; }, len = L.v.length;
    if (len === WEEK && L.Z.length >= 12) {
      const p = peak(len - 24, len - 1), rest = [1, 2, 3, 4, 5, 6].map((d) => peak(len - 24 * (d + 1), len - 24 * d - 1)).filter(Boolean), S = p ? stat(rest.map((q) => q.v), p.v, 5) : null;
      if (S && (p.v > S.hi && p.v >= 1.04 * S.avg || p.v < S.lo && p.v <= 0.94 * S.avg)) { const top = p.v > S.hi; add("load:peak", 0.45 + Math.min(1.5, 0.45 * Math.abs(S.dev)), top ? t("A hét legnagyobb fogyasztási csúcsa: ", "This week's highest demand peak: ") + gw(p.v) : t("A napi csúcsfogyasztás a hét legalacsonyabbja: ", "The daily demand peak is the lowest of the week: ") + gw(p.v), t("Az előző hat nap csúcsainak átlaga " + gw(S.avg) + ". " + L.Z.length + " ország mérése.", "The average peak of the previous six days is " + gw(S.avg) + ". Measured in " + L.Z.length + " countries."), Object.assign(base(S, p.v, "MW", 0, t("az előző hat nap csúcsai", "peaks of the previous six days")), { when: hour(p.k), href: "index.html#nap", go: t("Európa egy napja mozgásban", "A day in Europe in motion") })); }
    }

    // ---- frekvencia: a nap legnagyobb kilengése az elmúlt egy év napjaihoz mérve
    const Y = x.F && x.F.daily, keys = Y ? Object.keys(Y).sort() : [];
    if (keys.length > 60) {
      const far = (d) => { const q = Y[d]; if (!q || !num(q.min) || !num(q.max)) return null; return 50 - q.min > q.max - 50 ? { v: q.min, ms: Date.parse(q.min_ts) } : { v: q.max, ms: Date.parse(q.max_ts) }; }, mhz = (q) => Math.abs(q.v - 50) * 1000;
      const two = keys.slice(-2).map(far).filter((q) => q && q.ms > now - 30 * H).sort((a, b) => mhz(b) - mhz(a))[0], past = keys.slice(-367, -2).filter((d) => Y[d].cov >= 0.9).map(far).filter(Boolean).map(mhz), S = two ? stat(past, mhz(two), 60) : null;
      if (S && S.below >= 0.9) add("freq:swing", 1.1 + 12 * (S.below - 0.9), t("Nagyobb frekvenciakilengés a megszokottnál: ", "A larger frequency swing than usual: ") + N(two.v, 3) + " Hz", t("Eltérés az 50 Hz-től: " + N(mhz(two)) + " mHz. Az elmúlt " + S.n + " nap " + N(100 * S.below) + " %-ában ennél kisebb volt a legnagyobb kilengés.", "Deviation from 50 Hz: " + N(mhz(two)) + " mHz. On " + pct(100 * S.below) + " of the past " + S.n + " days the largest swing was smaller."), Object.assign(base(S, mhz(two), "mHz", 0, t("az elmúlt egy év napjai", "the days of the past year")), { when: (day(two.ms) === day(now) ? "" : date(two.ms) + " ") + C(two.ms), href: "frekvencia.html#fq_cEvents", go: t("A legnagyobb kilengések", "The largest swings"), src: "Energy-Charts" }));
    }

    // ---- jelentős magyarországi kiesés: csak nem tervezett, most is tartó, közölt esemény
    const O = {}; ((x.X && x.X.outages_gen) || []).forEach((o) => { const a = Date.parse(o.start), b = Date.parse(o.end), miss = o.nominal_mw - o.avail_mw; if (o.planned || !(a <= now && b > now) || !(miss >= 150)) return; const q = O[o.name]; if (!q || miss > q.miss) O[o.name] = { n: o.name, miss, a, b, mw: o.nominal_mw }; });
    const o = Object.values(O).sort((a, b) => b.miss - a.miss)[0];
    if (o) { const fresh = now - o.a < 3 * DAY; add("out:unit", (fresh ? 0.9 : 0.3) + Math.min(1, o.miss / 600), t("Nem tervezett kiesés Magyarországon: ", "Unplanned outage in Hungary: ") + o.n + ", " + N(o.miss) + " MW", t("A közlés szerint " + date(o.a) + " " + C(o.a) + " óta tart, a várható visszatérés " + date(o.b) + " " + C(o.b) + ".", "According to the notice it began on " + date(o.a) + " at " + C(o.a) + "; the expected return is " + date(o.b) + " at " + C(o.b) + "."), { v: Math.round(o.miss), unit: "MW", d: 0, when: t("most is tart", "ongoing"), href: "magyar-kiesesek.html#outHost", go: t("Minden közölt kiesés", "All reported outages"), hu: true }); }

    // ---- egy éve és most: az EU-27 havi termelése forrásonként (Eurostat); lassú adat, ezért csak csendes napon kerül elő
    const Z = x.E && x.E.data && x.E.data.EU27, per = x.E && x.E.periods || [];
    if (Z && per.length > 12) {
      const k = per.length - 1; let b = null; Object.keys(KIND).forEach((q) => { const a = Z[q], v = a && a[k], u = a && a[k - 12]; if (!(v > 0) || !(u >= 3000)) return; const d = 100 * (v / u - 1); if (!b || Math.abs(d) > Math.abs(b.d)) b = { q, d, v, u }; });
      if (b && Math.abs(b.d) >= 5) { const mon = (p) => new Date(p + "-15T12:00:00Z").toLocaleDateString(en ? "en-GB" : "hu-HU", { year: "numeric", month: "long", timeZone: "UTC" }); add("year:month", 0.3 + Math.min(0.35, Math.abs(b.d) / 100), t("Egy év alatt " + N(Math.abs(b.d)) + " %-kal " + (b.d > 0 ? "nőtt " : "csökkent ") + KIND[b.q][0] + " az EU-ban", "EU " + KIND[b.q][1] + (b.d > 0 ? " up " : " down ") + pct(Math.abs(b.d)) + " in a year"), t(mon(per[k]) + ": " + N(b.v / 1000, 1) + " TWh, egy évvel korábban " + N(b.u / 1000, 1) + " TWh. Ez a legfrissebb lezárt hónap.", mon(per[k]) + ": " + N(b.v / 1000, 1) + " TWh, against " + N(b.u / 1000, 1) + " TWh a year earlier. This is the latest complete month."), { v: Math.round(b.d), unit: "%", d: 0, when: mon(per[k]), href: "index.html#valtozas", go: t("Mi változott 2017 óta?", "What has changed since 2017?"), src: "Eurostat" }); }
    }

    // ---- gáztárolók: a napi kitárolás az előző harminc naphoz, vagy a készlet az egy évvel korábbihoz mérve (legfeljebb négynapos adat)
    const g = x.gas;
    if (g && num(g.out) && num(g.full) && now - Date.parse(g.d + "T00:00:00Z") < 4 * DAY) {
      const S = stat(g.last || [], g.out, 20), dd = date(Date.parse(g.d + "T12:00:00Z")), go = { href: "gaz.html#gaz-terkep", go: t("A gáztárolók térképe", "Gas storage map"), src: "GIE AGSI+", when: dd + t(", gáznap", ", gas day") }, full = t("A tárolók " + N(g.full, 1) + " %-on állnak.", "Storage stands at " + EU.nf(g.full, 1, en) + "%.");
      if (S && S.dev >= 1.3 && g.out > 0) add("gas:fast", 0.4 + Math.min(1.6, 0.6 * S.dev), t("Gyorsan fogy a gáz az EU tárolóiból: ", "EU gas storage is emptying fast: ") + N(g.out) + t(" GWh egy nap alatt", " GWh in a day"), t("Az előző 30 nap átlaga " + N(S.avg) + " GWh. ", "The average of the previous 30 days is " + N(S.avg) + " GWh. ") + full, Object.assign(base(S, g.out, t("GWh/nap", "GWh/d"), 0, t("az előző 30 nap", "the previous 30 days")), go));
      else if (num(g.ago) && Math.abs(g.full - g.ago) >= 5) { const d = g.full - g.ago; add("gas:year", 0.45 + Math.min(0.9, Math.abs(d) / 20), t("Az EU gáztárolói " + N(Math.abs(d), 1) + " százalékponttal " + (d < 0 ? "üresebbek" : "teltebbek") + ", mint egy éve", "EU gas storage is " + N(Math.abs(d), 1) + " percentage points " + (d < 0 ? "lower" : "higher") + " than a year ago"), full + t(" Egy éve " + N(g.ago, 1) + " % volt.", " A year ago it was " + N(g.ago, 1) + "%."), Object.assign({ v: +fix(d, 1), unit: t("százalékpont", "pp"), d: 1 }, go)); }
    }
    const glue = (s) => s.replace(/ (?=(MW|GW|GWh|TWh|Hz|mHz|€\/MWh|g\/kWh|%)(?![a-z]))/g, "\u00a0");
    return out.map((q) => Object.assign(q, { title: glue(q.title), text: glue(q.text) })).sort((a, b) => b.score - a.score);      // a szám és a mértékegysége egy sorban marad
  }

  /** A legnagyobb pontszámúak, témánként egy. seen: a legutóbbi látogatáson mutatott témák; ha az eltérés nem kiugró (1,5 alatt), az új téma kerül előre. */
  function pick(list, n, seen) {
    const rank = (q) => (seen && q.score < 1.5 && seen.indexOf(q.topic) >= 0 ? 0.7 : 1) * q.score, out = [], had = {};
    list.slice().sort((a, b) => rank(b) - rank(a)).forEach((q) => { if (out.length < n && !had[q.topic]) { had[q.topic] = 1; out.push(q); } });
    return out;
  }

  // ================================================================ felület
  /** A tartomány-vonal: az összevetés legkisebb és legnagyobb értéke, az átlag és a mostani érték. */
  function scale(EU, q, en) {
    const b = q.base; if (!b) return ""; const lo = Math.min(b.lo, q.v), hi = Math.max(b.hi, q.v), X = (v) => (100 * (v - lo) / (hi - lo || 1)).toFixed(1), big = q.unit === "MW" && Math.max(Math.abs(lo), Math.abs(hi)) >= 10000, N = (v) => (big ? EU.nf(v / 1000, 0, en) : EU.nf(v, q.d, en)), u = big ? "GW" : q.unit;
    return '<div class="od-s"><div class="od-r" aria-hidden="true"><i class="a" style="left:' + X(b.avg) + '%"></i><i class="n" style="left:' + X(q.v) + '%"></i></div><p><span>' + N(lo) + '</span><span style="--x:' + Math.min(76, Math.max(24, X(b.avg))) + '%">' + (en ? "average " : "átlag ") + N(b.avg) + "</span><span>" + N(hi) + " " + u + "</span></p></div>";
  }
  /** host: a <ul>; o: { EU, m, F, X, E, gas, now, demo, link } */
  function mount(host, o) {
    const en = () => !!(root.GFI18n && root.GFI18n.language === "en"), esc = root.GF.esc, note = host.parentNode.querySelector("#euOddNote"), old = store(KEEP), stale = old && o.now - old.at > 30 * 6e4, seen = old ? (stale ? old.t : old.prev) : null; let shown = [];
    function draw() {
      const E = en(), t = (hu, e) => (E ? e : hu), L = candidates(o.EU, o.m, o, E, o.now), P = shown.length ? shown.map((id) => L.find((q) => q.id === id)).filter(Boolean) : pick(L, 3, o.demo ? null : seen); shown = P.map((q) => q.id);
      host.innerHTML = P.length ? P.map((q) => '<li data-r="' + q.id + '"><p class="od-k"><span>' + TOPIC[q.topic][E ? 1 : 0] + "</span><span>" + esc(q.when) + "</span></p><b>" + esc(q.title) + "</b>" + scale(o.EU, q, E) + "<p>" + esc(q.text) + '</p><p class="od-f"><a data-gf-nocap href="' + o.link(q.href) + '">' + esc(q.go) + " →</a><small>" + esc(q.src) + "</small></p></li>").join("") : "<li><p>" + t("Most nincs elég friss adat a megállapításokhoz.", "There are not enough recent data for findings right now.") + "</p></li>";
      if (note) note.textContent = P.length ? t("A legfrissebb mérésekből szabály választja ki, a saját közelmúltjához képest. Megvizsgált jelenség most: ", "Chosen by rule from the latest measurements, compared with their own recent past. Phenomena checked now: ") + L.length + "." : "";
      return P;
    }
    const P = draw(); if (!o.demo && P.length) store(KEEP, { at: old && !stale ? old.at : o.now, t: P.map((q) => q.topic), prev: seen });
    root.document.addEventListener("gf-language", draw);
    return { draw, topics: P.map((q) => q.id) };
  }
  return { stat, candidates, pick, gas, mean, mount, store, GAS, TOPIC };
});
