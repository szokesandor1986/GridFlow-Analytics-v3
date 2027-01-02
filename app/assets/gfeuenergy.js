/* EuroPhase – GFEuEnergy: mennyi villamos energiát termel Európa, forrásonként és országonként (kezdőlap).
   Két forrásból dolgozik: az elmúlt 24 óra és a hét az ENTSO-E óránkénti adataiból (countries.json, a gfeuropa.js modellje), a hónapok, az év és a hosszú távú
   változás az Eurostat havi nettó termeléséből (eu-energy.json, EU-27 és országok, GWh; scripts/build_eu_energy.py).
   Hiányzó adat sosem nulla: ha egy tagállam egy forrást nem közöl (Olaszország 2022 előtt a gázt, a szenet és a biomasszát), az EU összegéből hiányzik, az oldal megnevezi, a változást pedig
   csak azokra az országokra számolja, amelyek mindkét időszakra közöltek. Az óránkénti összegbe csak a közölt óra számít bele.
   Két terület közül lehet választani, és ez minden számra, listára, táblázatra és grafikonra egyszerre hat: EU-27, illetve Európa. Az órákban Európa minden közlő ország; a havi adatban az EU-27 és azok az
   országok, amelyek a teljes idősorra közöltek (region), hogy a hónapok és az évek összevethetők maradjanak. Aki ezért kimarad, azt az oldal megnevezi.
   Az „egyéb” az összes és a nevesített források különbsége, ezért a le nem bontott termelés is itt jelenik meg. A számoló rész tiszta (tests/test_gfeuenergy.js). Global: GFEuEnergy. */
(function (root, make) {
  const api = make(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GFEuEnergy = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";
  const num = (v) => typeof v === "number" && isFinite(v);
  const SRC = ["nuclear", "wind", "solar", "hydro", "bio", "gas", "coal", "other"], STACK = ["coal", "hydro", "gas", "nuclear", "bio", "other", "solar", "wind"];      // a lista sorrendje; az oszlopban alulról fölfelé (így a szomszédos színek mindkét témában színtévesztőnek is elválnak, a szén pedig az alapvonalról mérhető)
  const NAME = { nuclear: ["Atomenergia", "Nuclear"], wind: ["Szél", "Wind"], solar: ["Nap", "Solar"], hydro: ["Víz", "Hydro"], bio: ["Biomassza", "Biomass"], gas: ["Földgáz", "Natural gas"], coal: ["Szén", "Coal"], other: ["Egyéb", "Other"] };
  const LONG = { nuclear: ["atomenergia", "nuclear"], wind: ["szélenergia", "wind"], solar: ["napenergia", "solar"], hydro: ["vízenergia", "hydro"], bio: ["biomassza", "biomass"], gas: ["földgáz", "natural gas"], coal: ["szén", "coal"] };
  // az Eurostat néhány területe az óránkénti adatban nem szerepel
  const AREA = { DE: ["Németország", "Germany"], LU: ["Luxemburg", "Luxembourg"], GE: ["Grúzia", "Georgia"], IS: ["Izland", "Iceland"], MT: ["Málta", "Malta"], TR: ["Törökország", "Türkiye"], UA: ["Ukrajna", "Ukraine"] };
  const inYear = (y) => y + (/[368]$|[236]0$/.test(String(y)) ? "-ban" : "-ben");

  // ================================================================ terület
  /** Az EU-n kívüli országok, amelyek a havi összegbe beleszámíthatók: ismert az óránkénti adatból is (known), és az idősor minden hónapjára közölt. */
  const joins = (D, known) => Object.keys(D.data).filter((c) => c !== "EU27" && !D.eu27.includes(c) && known.includes(c) && D.data[c].total.every(num));
  /** A havi adat a választott területre szűkítve vagy bővítve. Az „EU27” sor mindig a terület összege, az eu27 lista pedig az összegbe számító országoké, ezért minden további számítás változatlan.
      area: „EU” (csak a tagállamok) vagy „EUR” (az EU-27 és a joins országai; a többi ország a listában megmarad, out néven). */
  function region(D, area, known) {
    const o = Object.assign({}, D); if (area === "EU") { o.data = {}; ["EU27"].concat(D.eu27).forEach((c) => { if (D.data[c]) o.data[c] = D.data[c]; }); o.more = []; o.out = []; return o; }
    o.more = joins(D, known); o.eu27 = D.eu27.concat(o.more); o.out = Object.keys(D.data).filter((c) => c !== "EU27" && !o.eu27.includes(c));
    const all = {}; Object.keys(D.data.EU27).forEach((k) => { all[k] = D.data.EU27[k].map((v, i) => (num(v) ? o.more.reduce((s, c) => s + (num(D.data[c][k][i]) ? D.data[c][k][i] : 0), v) : null)); }); o.data = Object.assign({}, D.data, { EU27: all }); return o;
  }

  // ================================================================ Eurostat: hónapok
  /** Az EU-összegből is hiányzó hónapok országonként: { ország: { hónap: becsült érték } }. Egy-egy hiányzó szakasz nem számít hiánynak, ha az EU-összeg láthatóan tartalmazza a (bizalmas) értéket, vagyis az EU és
      a közölt országok különbsége eléri az ország szokásos értékének felét, és akkor sem, ha az összeg fél százalékánál kisebb. A szokásos érték a legközelebbi 12 közölt hónap átlaga; csak a súly eldöntésére szolgál, sehol nem jelenik meg. */
  const memo = new WeakMap();
  function absent(D, src) {
    let M = memo.get(D); if (!M) memo.set(D, M = {}); if (M[src]) return M[src];
    const n = D.periods.length, out = M[src] = {}, eu = D.data.EU27[src], part = D.periods.map((_, i) => D.eu27.reduce((s, c) => s + (D.data[c] && num(D.data[c][src][i]) ? D.data[c][src][i] : 0), 0));
    D.eu27.forEach((c) => {
      const r = D.data[c] ? D.data[c][src] : Array(n).fill(null);
      for (let i = 0; i < n; i++) {
        if (num(r[i])) continue; let j = i; while (j < n && !num(r[j])) j++;
        const near = []; for (let d = 1; d < n && near.length < 12; d++) [i - d, j - 1 + d].forEach((k) => { if (near.length < 12 && num(r[k])) near.push(r[k]); });
        const g = near.length ? near.reduce((a, b) => a + b, 0) / near.length : 0; let rest = 0, all = 0; for (let k = i; k < j; k++) { rest += num(eu[k]) ? eu[k] - part[k] : 0; all += num(eu[k]) ? eu[k] : part[k]; }
        if (g * (j - i) > 0.005 * all && rest < 0.5 * g * (j - i)) for (let k = i; k < j; k++) (out[c] = out[c] || {})[k] = g;
        i = j;
      }
    });
    return out;
  }
  /** Egy terület egy forrásának összege a [from, to] hónapokra. miss: kinek hány hónapja hiányzik (az EU-nál a tagállamok közül). Ha az EU-összeg maga hiányzik, a közölt tagállamok összege áll helyette. */
  function sum(D, area, src, from, to) {
    if (src === "other") { const all = sum(D, area, "total", from, to); if (all.v == null) return all; let v = all.v; SRC.forEach((k) => { if (k !== "other") v -= sum(D, area, k, from, to).v || 0; }); return { v: Math.max(0, v), miss: {} }; }
    const row = D.data[area] && D.data[area][src], out = { v: 0, miss: {} }, eu = area === "EU27", gone = eu ? absent(D, src) : null; let got = 0;
    for (let i = from; i <= to; i++) {
      let part = 0, any = false; if (eu) D.eu27.forEach((c) => { const x = D.data[c] && D.data[c][src][i]; if (num(x)) { part += x; any = true; } else if (gone[c] && i in gone[c]) out.miss[c] = (out.miss[c] || 0) + 1; });
      const v = row && num(row[i]) ? row[i] : any ? part : null; if (v != null) { out.v += v; got++; } else if (!eu) out.miss[area] = (out.miss[area] || 0) + 1;
    }
    if (!got) out.v = null; return out;
  }
  /** Az EU egy forrásának két időszaka azok nélkül a tagállamok nélkül (out), amelyek valamelyikből hiányoznak. */
  function pair(D, src, a, b) {
    const S = [a, b].map((s) => sum(D, "EU27", src, s[0], s[1])); if (S[0].v == null || S[1].v == null) return null;
    const out = D.eu27.filter((c) => S[0].miss[c] || S[1].miss[c]), v = S.map((x, k) => out.reduce((q, c) => q - (sum(D, c, src, [a, b][k][0], [a, b][k][1]).v || 0), x.v));
    return { a: v[0], b: v[1], out };
  }
  const MATTERS = 0.02;                                                     // az EU-összeg 2 %-ánál nagyobb hiány számottevő
  /** Egy forrás 12 hónapos összege az i. hónapig. state: full (teljes), out (egy-egy ország végig hiányzik: without), mix (menet közben lép be: nem összevethető). */
  function year12(D, src, i) {
    const gone = absent(D, src), x = sum(D, "EU27", src, i - 11, i), o = { v: x.v, state: "full", without: [] };
    Object.keys(x.miss).forEach((c) => { let g = 0; for (let j = i - 11; j <= i; j++) g += gone[c][j] || 0; if (g <= MATTERS * (x.v || 0)) return; o.without.push(c); if (x.miss[c] < 12) o.state = "mix"; else if (o.state === "full") o.state = "out"; }); return o;
  }
  /** A számottevő, legalább egyéves hiányok országonként: { c, from, to (hónapok), src: [forrás] }. */
  function holes(D) {
    const H = {}; ["gas", "coal", "bio", "nuclear", "wind", "solar", "hydro"].forEach((k) => { const A = absent(D, k); Object.keys(A).forEach((c) => { const n = Object.keys(A[c]).map(Number), a = n[0], b = n[n.length - 1]; if (n.length < 12 || 12 * A[c][a] <= MATTERS * sum(D, "EU27", k, a, Math.min(a + 11, last(D))).v) return; const id = c + a + "-" + b; (H[id] = H[id] || { c, from: a, to: b, src: [] }).src.push(k); }); }); return Object.keys(H).map((k) => H[k]);
  }
  const last = (D) => D.periods.length - 1, years = (D) => { const n = {}; D.periods.forEach((p) => { n[p.slice(0, 4)] = (n[p.slice(0, 4)] || 0) + 1; }); return Object.keys(n).filter((y) => n[y] === 12).map(Number); };
  /** Az időszak két szélső hónapja. kind: month (at: hónap sorszáma), year (at: évszám), roll (a legfrissebb 12 hónap). */
  function span(D, kind, at) {
    if (kind === "month") return [at, at]; if (kind === "roll") return [last(D) - 11, last(D)];
    const a = D.periods.indexOf(at + "-01"); return a < 0 ? null : [a, a + 11];
  }
  /** Az EU termelése forrásonként egy időszakra, az egy évvel korábbihoz mért változással. */
  function mix(D, s) {
    const all = sum(D, "EU27", "total", s[0], s[1]), before = s[0] >= 12 ? [s[0] - 12, s[1] - 12] : null, diff = (k) => { const p = before && pair(D, k, before, s); return p && p.a > 0 ? 100 * (p.b / p.a - 1) : null; };
    const parts = SRC.map((k) => { const x = sum(D, "EU27", k, s[0], s[1]); return { k, v: x.v, miss: x.miss, share: all.v ? 100 * x.v / all.v : null, change: k === "other" ? null : diff(k) }; });
    return { total: all.v, change: diff("total"), parts };
  }
  /** Az országok egy forrásra, nagyság szerint; csak akinek minden hónapja megvan. none: akiknek nincs teljes adata. */
  function ranking(D, src, s) {
    const rows = [], none = []; Object.keys(D.data).forEach((c) => { if (c === "EU27") return; const all = sum(D, c, "total", s[0], s[1]), x = src === "other" ? all : sum(D, c, src, s[0], s[1]); if (x.v == null || Object.keys(x.miss).length || Object.keys(all.miss).length) { none.push(c); return; } rows.push({ c, v: src === "other" ? sum(D, c, src, s[0], s[1]).v : x.v, eu: D.eu27.includes(c) }); });
    return { rows: rows.sort((a, b) => b.v - a.v), none };
  }
  /** Tizenkét hónapos gördülő összeg minden hónapra (az évszakok hullámzása nélkül mutatja a változást); az első 11 hónapra nincs érték. */
  const rolling = (D, src) => D.periods.map((_, i) => (i < 11 ? null : year12(D, src, i)));
  /** Három mondat a hosszú távú változásról: a legnagyobb növekedés, a legnagyobb csökkenés, és a hónap, amikor a nap a legtöbbet adta. */
  function facts(D, en, nf, month, nm0) {
    const t = (hu, e) => (en ? e : hu), Y = years(D), a = Y[0], b = Y[Y.length - 1], out = []; if (Y.length < 3) return out;
    const two = ["wind", "solar", "hydro", "nuclear", "gas", "coal", "bio"].map((k) => { const p = pair(D, k, span(D, "year", a), span(D, "year", b)); return p && p.a > 0 ? { k, a: p.a, b: p.b, d: p.b - p.a, out: p.out } : null; }).filter(Boolean).sort((x, y) => y.d - x.d);
    const less = (x) => (x.out.length ? t(" " + x.out.map(nm0).join(" és ") + " nélkül, mert nem minden évre " + (x.out.length > 1 ? "közöltek" : "közölt") + " adatot.", " Excludes " + x.out.map(nm0).join(" and ") + ", which did not publish every year.") : "");
    const nm = (k) => LONG[k][en ? 1 : 0], tw = (v) => nf(v / 1000, 0) + " TWh", up = two[0], down = two[two.length - 1];
    if (up && up.d > 0) out.push({ id: "up", title: t("A legtöbbet nőtt: ", "The biggest rise: ") + nm(up.k) + ", +" + tw(up.d), text: t(inYear(a) + " " + tw(up.a) + ", " + inYear(b) + " " + tw(up.b) + ": " + nf(up.b / up.a, 1) + "\u2011szeres." + less(up), tw(up.a) + " in " + a + ", " + tw(up.b) + " in " + b + ": " + nf(up.b / up.a, 1) + " times as much." + less(up)) });
    if (down && down.d < 0) out.push({ id: "down", title: t("A legtöbbet csökkent: ", "The biggest fall: ") + nm(down.k) + ", −" + tw(-down.d), text: t(inYear(a) + " " + tw(down.a) + ", " + inYear(b) + " " + tw(down.b) + "." + less(down), tw(down.a) + " in " + a + ", " + tw(down.b) + " in " + b + "." + less(down)) });
    const S = D.data.EU27.solar, W = D.data.EU27.wind, top = (r) => r.reduce((m, v, i) => (num(v) && (m < 0 || v > r[m]) ? i : m), -1), i = top(S), j = top(W);
    if (i >= 0 && j >= 0) out.push({ id: "record", title: t("A legnagyobb naphónap: ", "The best month for solar: ") + month(i) + ", " + nf(S[i] / 1000, 1) + " TWh", text: t("A termelés " + nf(100 * S[i] / D.data.EU27.total[i], 0) + " %-a. A legszelesebb hónap " + month(j) + " volt: " + nf(W[j] / 1000, 1) + " TWh.", nf(100 * S[i] / D.data.EU27.total[i], 0) + "% of generation. The windiest month was " + month(j) + ": " + nf(W[j] / 1000, 1) + " TWh.") });
    return out;
  }

  // ================================================================ ENTSO-E: órák
  /** Az utolsó n óra termelése forrásonként, MWh. Csak a közölt óra számít bele. have: a közölt rész becsült aránya; a hiányzó óra súlya az ország azonos napszakának átlaga a fájl többi napjáról
      (a nap éjjel nulla, ezért a puszta átlag elrejtené a nappali hiányt). miss: kiknél hiányzik a forrás összegének legalább fél százaléka.
      zones: a terület országai (elhagyva mind); silent: akik közülük semmit sem közöltek. */
  function hours(EU, Day, m, to, n, zones) {
    const from = Math.max(0, to - n + 1), len = to - from + 1, out = { from, to, n: len, parts: [], hour: {}, zones: {}, total: 0, have: 1 }; let lost = 0; const seen = {};
    SRC.forEach((k) => {
      let v = 0, gap = 0; const H = Array(len).fill(null), miss = [], Z = {};
      (zones || EU.COUNTRIES).forEach((z) => {
        const row = [], hs = Array(24).fill(0), hn = Array(24).fill(0); let all = 0, cnt = 0, s = 0, c = 0; for (let i = 0; i < m.ts.length; i++) { const x = Day.fuel(EU, m, z, k, i); row.push(x); if (num(x)) { hs[i % 24] += x; hn[i % 24]++; all += x; cnt++; } }
        if (!cnt) return; let g = 0; for (let i = from; i <= to; i++) { const x = row[i]; if (num(x)) { s += x; c++; H[i - from] = (H[i - from] || 0) + x; } else g += hn[i % 24] ? hs[i % 24] / hn[i % 24] : all / cnt; }
        v += s; gap += g; if (g > 0) miss.push([z, g]); if (c) { seen[z] = 1; Z[z] = { v: s, n: c, part: g > 0.02 * (s + g) }; }
      });
      out.parts.push({ k, v: Object.keys(Z).length ? v : null, have: v + gap > 0 ? v / (v + gap) : 1, miss: miss.filter((x) => x[1] > 0.005 * (v + gap)).sort((a, b) => b[1] - a[1]).map((x) => x[0]) }); out.hour[k] = H; out.zones[k] = Z; out.total += v; lost += gap;
    });
    out.parts.forEach((p) => { p.share = out.total ? 100 * (p.v || 0) / out.total : null; p.change = null; }); out.have = out.total + lost > 0 ? out.total / (out.total + lost) : 0; out.countries = Object.keys(seen).length; out.silent = (zones || EU.COUNTRIES).filter((z) => !seen[z]); return out.countries ? out : null;
  }
  /** Az elmúlt 24 óra fő számai. F: a GFEuDay.frames eredménye (a fogyasztás csak a teljes sort közlő országokkal), X: ugyanennek a 24 órának a termelése (hours). */
  function daily(EU, m, F, X, Day, only) {
    const zones = only || EU.COUNTRIES, home = (z) => Object.keys(EU.SPLIT).find((c) => EU.SPLIT[c].includes(z)) || z, mine = (z) => zones.includes(home(z));
    const load = { set: F.load.set.filter(mine), miss: F.load.miss.filter(mine) }; load.v = only ? F.load.v.map((_, i) => (load.set.length ? load.set.reduce((s, z) => s + Day.demand(EU, m, z, F.from + i), 0) : null)) : F.load.v;
    const peak = (v) => { let j = -1; v.forEach((x, i) => { if (num(x) && (j < 0 || x > v[j])) j = i; }); return j < 0 ? null : { v: v[j], ts: m.ts[F.from + j] }; }, add = (v) => (v.some(num) ? v.reduce((s, x) => s + (x || 0), 0) : null), row = (r) => ({ v: add(r.v), n: r.set.length, miss: r.miss, peak: peak(r.v) });
    const src = (k) => { const p = X.parts.find((q) => q.k === k); return { v: p.v, n: Object.keys(X.zones[k]).length, miss: p.miss, peak: peak(X.hour[k]) }; };
    const P = Object.keys(m.price).filter((z) => EU.NAMES[z] && !EU.SPLIT[z] && mine(z)).map((z) => { const v = []; for (let i = F.from; i <= F.to; i++) { const x = EU.price(m, z, i); if (x != null) v.push(x); } return { z, v }; }).filter((x) => x.v.length === F.to - F.from + 1).map((x) => ({ z: x.z, avg: x.v.reduce((a, b) => a + b, 0) / x.v.length, neg: x.v.filter((q) => q < 0).length })).sort((a, b) => a.avg - b.avg);
    const B = m.flows.filter((p) => { if (!mine(p.a) || !mine(p.b)) return false; for (let i = F.from; i <= F.to; i++) if (!num(p.mw[i])) return false; return true; }); let trade = 0; B.forEach((p) => { for (let i = F.from; i <= F.to; i++) trade += Math.abs(p.mw[i]); });
    let c = 0, w = 0; const cz = {}; zones.forEach((z) => { for (let i = F.from; i <= F.to; i++) { const g = EU.gen(m, z, i), x = EU.co2(m, z, i); if (x != null && g > 0) { c += x * g; w += g; cz[z] = 1; } } });
    return { load: row(load), gen: { v: X.total, n: X.countries, have: X.have }, wind: src("wind"), solar: src("solar"), trade: B.length ? { v: trade, n: B.length } : null,
      price: P.length ? { avg: P.reduce((s, x) => s + x.avg, 0) / P.length, lo: P[0], hi: P[P.length - 1], n: P.length } : null, neg: P.length ? { zones: P.filter((x) => x.neg > 0).length, top: P.slice().sort((a, b) => b.neg - a.neg)[0], n: P.length } : null, co2: w ? { v: c / w, n: Object.keys(cz).length, miss: zones.filter((z) => !cz[z] && SRC.some((k) => X.zones[k][z])).map((z) => [z, SRC.reduce((q, k) => q + (X.zones[k][z] ? X.zones[k][z].v : 0), 0)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]) } : null };
  }

  // ================================================================ felület
  /** o: { EU, Day, m (az óránkénti modell vagy null), D (eu-energy.json vagy null) } */
  function mount(doc, o) {
    const EU = o.EU, m = o.m, KEY = "gf-area", kept = () => { try { return root.localStorage.getItem(KEY); } catch (e) { return null; } }; let area = kept() === "EUR" ? "EUR" : "EU", D = o.D && region(o.D, area, EU.COUNTRIES); const $ = (id) => doc.getElementById(id), en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), N = (v, d) => EU.nf(v, d || 0, en()), esc = root.GF.esc, two = (a) => a[en() ? 1 : 0], nm = (c) => (AREA[c] ? two(AREA[c]) : EU.name(c, en()));
    const F = m && m.now >= 23 && o.Day ? o.Day.frames(EU, m) : null, lang = () => (en() ? "en-GB" : "hu-HU"), BP = "Europe/Budapest";
    const month = (i, short) => { const d = new Date(D.periods[i] + "-15T12:00:00Z"); return d.toLocaleDateString(lang(), { year: "numeric", month: short ? "short" : "long" }); }, stamp = (ts) => new Date(ts).toLocaleDateString(lang(), { month: "short", day: "numeric", timeZone: BP }) + " " + EU.clock(ts);
    const wide = () => area === "EUR", zones = () => (wide() ? EU.COUNTRIES : EU.EU27), and = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + t(" és ", " and ") + a[a.length - 1]);
    /** A terület neve a havi adatokhoz: hány ország van az összegben. */
    const whole = () => (wide() ? t("Európa, ", "Europe, ") + D.eu27.length + t(" ország", " countries") : "EU\u201127");
    /** Kikkel bővebb az összeg az EU-nál, és melyik európai ország marad ki belőle. */
    const scope = () => (wide() ? t("Európa itt: az EU\u201127 és ", "Europe here means the EU\u201127 plus ") + and(D.more.map(nm)) + t(", vagyis akik 2017 óta minden hónapra közöltek. Nincs benne: ", ", the countries with data for every month since 2017. Not included: ") + and(EU.COUNTRIES.filter((z) => !EU.EU27.includes(z) && !D.more.includes(z)).concat(D.out.filter((c) => !EU.COUNTRIES.includes(c))).map(nm)) + ". " : "");
    const fresh = (x) => (root.GFQ ? root.GFQ.fresh(x, en()) : "");
    const few = (a) => (a.length > 3 ? a.slice(0, 2).map(nm).join(", ") + t(" és még ", " and ") + (a.length - 2) + t("", " more") : a.map(nm).join(", "));
    /** Akik egyetlen órára sem közöltek termelést: a nagyok névvel, a többi darabra (EU.absent). */
    const mute = (a) => EU.absent(m, { missing: a.slice().sort((x, y) => EU.usual(m, y) - EU.usual(m, x)) }, en());
    /** Az energia egysége a lista legnagyobb értékéhez (MWh-ban): TWh, GWh vagy MWh. */
    const unit = (top) => (top >= 2e7 ? [1e6, "TWh", 0] : top >= 1e6 ? [1e6, "TWh", 1] : top >= 2e4 ? [1e3, "GWh", 0] : top >= 1e3 ? [1e3, "GWh", 1] : [1, "MWh", 0]), fmt = (v, u) => { const x = v / u[0]; return v > 0 && x < 0.5 * Math.pow(10, -u[2]) ? "< " + N(Math.pow(10, -u[2]), u[2]) : N(x, u[2]); };
    /** Hol hiányos az óránkénti termelés: csak a forrás legalább 2 %-a, és ahol a forrás hihetetlen nullát közöl, ott az ok is. */
    const lacking = (X, short) => {
      const L = X.parts.filter((p) => p.miss.length && p.have < 0.98), odd = (k, f) => { const p = X.parts.find((q) => q.k === k); return p.miss.filter((z) => { const o = m.odd[z] && m.odd[z][f]; return o && Object.keys(o).some((i) => i >= X.from && i <= X.to); }); }, sun = odd("solar", "at"), wind = odd("wind", "wind");
      const zero = Array.from(new Set(sun.concat(wind))).map((z) => t(nm(z) + " " + (sun.includes(z) ? wind.includes(z) ? "nap- és széltermelését" : "naptermelését" : "széltermelését"), (sun.includes(z) ? wind.includes(z) ? "solar and wind" : "solar" : "wind") + " output for " + nm(z)));
      return (L.length && !short ? t(" Hiányos: ", " Incomplete: ") + L.map((p) => two(LONG[p.k] || NAME[p.k]).toLowerCase() + " (" + few(p.miss) + ")").join("; ") + "." : "") + (zero.length ? t(" A forrás " + zero.join(", ") + " tartósan 0 MW-nak közli; ez nem hihető, ezért hiánynak számít.", " The source keeps reporting 0 MW of " + zero.join(", ") + "; that is not credible, so it counts as missing.") : "");
    };
    /** Melyik forrásnál kinek hány hónapja hiányzik az EU összegéből. */
    const gaps = (P) => { const L = P.filter((p) => Object.keys(p.miss).length); return L.length ? t(" Nem közölték külön, ezért az „egyéb” részben szerepel: ", " Not published separately and therefore counted under “other”: ") + L.map((p) => two(LONG[p.k]) + " – " + Object.keys(p.miss).map((c) => nm(c) + " (" + p.miss[c] + t(" hónap)", p.miss[c] === 1 ? " month)" : " months)")).join(", ")).join("; ") + "." : ""; };
    /** A hosszú hiányok mondatban, a grafikonokhoz. */
    const holed = () => holes(D).map((h) => { const a = D.periods[h.from], b = D.periods[h.to], when = a.endsWith("-01") && b.endsWith("-12") ? a.slice(0, 4) + "–" + b.slice(0, 4) : month(h.from) + " – " + month(h.to), what = h.src.map((k) => two(LONG[k])).join(", "); return { c: h.c, when, what }; });
    const no = () => '<span class="no">' + t("nincs adat", "no data") + "</span>";

    // ---- az elmúlt 24 óra csempéi
    function tiles() {
      const h = $("enTiles"); if (!h) return; const H = F && hours(EU, o.Day, m, F.to, 24, zones()), X = H && daily(EU, m, F, H, o.Day, wide() ? null : zones()), tile = (id, k, v, u, n, q) => '<div class="en-tile" data-k="' + id + '"><dt>' + (q ? '<i style="background:var(--f-' + id + ')"></i>' : "") + k + "</dt><dd>" + (v == null ? no() : v + (u ? "<small> " + u + "</small>" : "")) + '</dd><dd class="n">' + (v == null ? "&nbsp;" : n) + "</dd></div>";
      const lack = (a) => (a.length ? t("; hiányos: ", "; incomplete: ") + esc(few(a)) : ""), gwh = (r) => (r && r.v != null ? N(r.v / 1000) : null), top = (r) => (r.peak ? t("csúcs: ", "peak: ") + N(r.peak.v / 1000, r.peak.v < 9950 ? 1 : 0) + " GW, " + EU.clock(r.peak.ts) : "") + lack(r.miss);
      const short = H ? lacking(H, true) : "";
      $("enWhen").innerHTML = F ? (H ? fresh({ q: "measured", data: stamp(m.ts[F.from]) + " – " + stamp(Date.parse(m.ts[F.to]) + 36e5), to: Date.parse(m.ts[F.to]) + 36e5, got: m.got.gen, every: 2, cov: H.countries + "/" + zones().length + t(" ország", " countries") }) : "") + t("A fogyasztásban csak az az ország szerepel, amelynek mind a 24 órája megvan; a termelés a közölt órák összege.", "Consumption only includes countries with all 24 hours reported; generation is the sum of the reported hours.") + short + t(" Forrás: ENTSO-E.", " Source: ENTSO-E.") + (F ? EU.source(m, null, en(), F.from, F.to, true, true) : "") : t("Az óránkénti adatok most nem érhetők el.", "Hourly data are not available right now.");
      h.innerHTML = tile("load", t("Fogyasztás", "Consumption"), X && gwh(X.load), "GWh", X ? X.load.n + t(" ország; ", " countries; ") + top(X.load) : "") + tile("gen", t("Megtermelt villamos energia", "Electricity generated"), X && X.gen.v != null ? N(X.gen.v / 1000) : null, "GWh", X ? X.gen.n + t(" ország, minden forrás; becslésünk szerint a termelésük " + N(100 * X.gen.have) + " %-a", " countries, all sources; by our estimate " + N(100 * X.gen.have) + "% of their output") + (H.silent.length ? t("; nincs benne: ", "; not included: ") + esc(mute(H.silent)) : "") : "") +
        tile("wind", t("Ebből szél", "Of which wind"), X && gwh(X.wind), "GWh", X ? top(X.wind) : "", true) + tile("solar", t("Ebből nap", "Of which solar"), X && gwh(X.solar), "GWh", X ? top(X.solar) : "", true) +
        tile("trade", wide() ? t("Országhatárokon áthaladt", "Crossed national borders") : t("Tagállamok között áthaladt", "Crossed between member states"), X && X.trade ? N(X.trade.v / 1000) : null, "GWh", X && X.trade ? X.trade.n + t(" határ mért áramlása összesen", " borders, measured flow in total") : "") +
        tile("price", t("Másnapi ár, az árzónák átlaga", "Day-ahead price, zone average"), X && X.price ? N(X.price.avg) : null, "€/MWh", X && X.price ? t("legolcsóbb: ", "lowest: ") + esc(nm(X.price.lo.z)) + ", " + N(X.price.lo.avg) + t("; legdrágább: ", "; highest: ") + esc(nm(X.price.hi.z)) + ", " + N(X.price.hi.avg) : "") +
        tile("neg", t("Negatív ár", "Negative prices"), X && X.neg ? N(X.neg.zones) : null, t("árzónában", "price zones"), X && X.neg ? (X.neg.zones ? t("a legtöbb óra: ", "most hours: ") + esc(nm(X.neg.top.z)) + ", " + X.neg.top.neg : t("egyik órában sem volt nulla alatt", "no hour was below zero")) + t("; összesen ", "; out of ") + X.neg.n + t(" árzóna", " zones") : "") +
        tile("co2", t("CO₂-intenzitás, becslés", "CO₂ intensity, estimate"), X && X.co2 ? N(X.co2.v) : null, "g/kWh", X && X.co2 ? t("a termeléssel súlyozva, ", "weighted by generation, ") + X.co2.n + t(" ország", " countries") + lack(X.co2.miss) : "");
    }

    // ---- mennyi energia: időszak, források, országok, idősor
    const st = { kind: D ? "roll" : F ? "week" : "day", at: 0, src: "solar", lit: false }, Y = D ? years(D) : [];
    const live = () => st.kind === "day" || st.kind === "week";
    /** A látható időszak: { total, parts, rank: {rows, none}, title, say, change } MWh-ban. */
    function view() {
      if (live()) {
        if (!F) return null; const X = hours(EU, o.Day, m, F.to, st.kind === "day" ? 24 : 168, zones()), no = hours(EU, o.Day, m, F.to, st.kind === "day" ? 24 : 168, ["NO"]); if (!X) return null; const Z = X.zones[st.src], rows = Object.keys(Z).map((c) => ({ c, v: Z[c].v, part: Z[c].part })).sort((a, b) => b.v - a.v);
        return { fresh: { q: "measured", to: Date.parse(m.ts[X.to]) + 36e5, got: m.got.gen, every: 2, cov: X.countries + "/" + zones().length + t(" ország", " countries") }, X, total: X.total, parts: X.parts, change: null, rows, none: [], title: stamp(m.ts[X.from]) + " – " + stamp(Date.parse(m.ts[X.to]) + 36e5), norway: no && no.zones.hydro.NO ? no.zones.hydro.NO.v : null, area: wide() ? t("Európa, ", "Europe, ") + X.countries + t(" ország", " countries") : "EU\u201127",
          note: t("Forrás: ENTSO-E, óránkénti termelés. A közölt órák összege, becslésünk szerint a teljes termelés " + N(100 * X.have) + " %-a; a hiányzó órák nincsenek beleszámítva.", "Source: ENTSO-E, hourly generation. Sum of the reported hours, by our estimate " + N(100 * X.have) + "% of all generation; missing hours are not counted.") + lacking(X) + (wide() ? (X.silent.length ? t(" Nem közölt óránkénti termelést: ", " No hourly generation reported by: ") + and(X.silent.map(nm)) + "." : "") : t(" Málta nem közöl óránkénti adatot", " Malta does not report hourly data") + (X.silent.length ? t("; most hiányzik: ", "; missing now: ") + and(X.silent.map(nm)) : "") + ".") + EU.source(m, null, en(), X.from, X.to) };
      }
      if (!D) return null; const s = span(D, st.kind, st.at), M = mix(D, s), R = ranking(D, st.src, s), no = o.D.data.NO ? sum(o.D, "NO", "hydro", s[0], s[1]) : null;
      const e = D.periods[s[1]].split("-"), all = ["EU27"].concat(D.eu27).slice(1);
      return { fresh: { q: "measured", data: D.periods[s[0]] === D.periods[s[1]] ? month(s[0]) : month(s[0], true) + " – " + month(s[1], true), to: Date.UTC(+e[0], +e[1], 1), pub: D.updated, got: D.retrieved, cov: all.filter((c) => D.data[c] && !Object.keys(sum(D, c, "total", s[0], s[1]).miss).length).length + "/" + all.length + t(" ország", " countries") }, s, total: M.total * 1000, change: M.change, parts: M.parts.map((p) => Object.assign({}, p, { v: p.v == null ? null : p.v * 1000 })), rows: R.rows.map((r) => ({ c: r.c, v: r.v * 1000, out: !r.eu })), none: R.none, area: whole(), norway: no && no.v != null && !no.miss.NO ? no.v * 1000 : null,
        title: st.kind === "month" ? month(s[0]) : st.kind === "year" ? t(st.at + ".", String(st.at)) : month(s[0]) + " – " + month(s[1]),
        note: t("Forrás: Eurostat (" + D.dataset + "), nettó termelés. A legfrissebb teljes hónap: ", "Source: Eurostat (" + D.dataset + "), net generation. Latest complete month: ") + month(last(D)) + ". " + scope().trim() + gaps(M.parts) + holed().map((h) => t(" " + nm(h.c) + " " + h.when + " között nem bontotta források szerint: " + h.what + "; a grafikonon ez az „egyéb” részben van.", " " + nm(h.c) + " did not break down " + h.what + " in " + h.when + "; in the chart it is part of “other”.")).join("") + t(" Az „egyéb”: olaj, hulladék, geotermikus és a nem részletezett rész. A víz a szivattyús tározókkal együtt.", " “Other” covers oil, waste, geothermal and anything not broken down. Hydro includes pumped storage.") };
    }
    const pct = (v) => (v == null ? "" : (v > 0 ? "+" : v < 0 ? "−" : "") + N(Math.abs(v), Math.abs(v) < 9.95 ? 1 : 0) + (en() ? "%" : " %"));
    function panel() {
      const V = view(), A = $("enSum"), B = $("enWhere"); doc.querySelectorAll("[data-area-seg] [data-a]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.a === area))); doc.querySelectorAll("#enSeg [data-p]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.p === st.kind)));
      const step = $("enStep"), can = st.kind === "month" ? [st.at > 0, st.at < last(D)] : st.kind === "year" ? [Y.indexOf(st.at) > 0, Y.indexOf(st.at) < Y.length - 1] : null; step.classList.toggle("none", !can);
      if (can) { const b = step.querySelectorAll("button"); b[0].disabled = !can[0]; b[1].disabled = !can[1]; b[0].setAttribute("aria-label", t("Előző időszak", "Previous period")); b[1].setAttribute("aria-label", t("Következő időszak", "Next period")); step.querySelector("output").textContent = V ? V.title : ""; }
      if (!V) { A.innerHTML = '<p class="nodata">' + t("Erre az időszakra most nincs adat.", "There are no data for this period right now.") + "</p>"; B.innerHTML = ""; $("enNote").textContent = ""; $("enChart").innerHTML = ""; $("enTabBody").innerHTML = ""; return; }
      const U = unit(Math.max(...V.parts.map((p) => p.v || 0))), big = unit(V.total), top = Math.max(1, ...V.parts.map((p) => p.v || 0)), hrs = live() ? V.X.n : (Date.UTC(+D.periods[V.s[1]].slice(0, 4), +D.periods[V.s[1]].slice(5), 1) - Date.parse(D.periods[V.s[0]] + "-01T00:00:00Z")) / 36e5, vr = V.parts.filter((p) => p.k === "wind" || p.k === "solar").reduce((s, p) => s + (p.v || 0), 0);
      A.innerHTML = '<div class="en-big"><p class="k">' + V.area + ", " + esc(V.title) + '</p><p class="v">' + fmt(V.total, big) + "<small> " + big[1] + '</small></p><p class="m">' + N(V.total) + " MWh</p><p class=\"f\">" + t("átlagosan ", "on average ") + N(V.total / hrs / 1000) + " GW" + (V.change != null ? "; " + pct(V.change) + t(" az egy évvel korábbihoz képest", " on a year earlier") : "") + t("; nap és szél együtt ", "; solar and wind together ") + N(100 * vr / V.total) + (en() ? "%" : " %") + "</p></div>" +
        '<ol class="en-src">' + V.parts.slice().sort((a, b) => (a.k === "other") - (b.k === "other") || (b.v || 0) - (a.v || 0)).map((p) => '<li><button type="button" data-k="' + p.k + '" aria-pressed="' + (p.k === st.src) + '"><span class="n"><i style="background:var(--f-' + p.k + ')"></i>' + two(NAME[p.k]) + '</span><span class="b"><i style="width:' + (100 * (p.v || 0) / top).toFixed(1) + "%;background:var(--f-" + p.k + ')"></i></span><b>' + (p.v == null ? no() : fmt(p.v, U) + " " + U[1]) + "</b><span class=\"s\">" + (p.share == null ? "" : N(p.share, p.share < 9.95 ? 1 : 0) + (en() ? "%" : " %")) + '</span><span class="c">' + (live() ? "" : pct(p.change)) + "</span></button></li>").join("") + "</ol>" +
        '<p class="en-hint">' + t("Energia, részarány", "Energy, share") + (live() ? "" : "<span class=\"w\">" + t(", változás egy év alatt", ", change on a year earlier") + "</span>") + ". " + t("Válassz forrást: a lista az országait mutatja.", "Pick a source to see its countries.") + "</p>";
      const R = V.rows.filter((r) => r.v > 0), n = Math.min(8, R.length), rest = R.slice(n), RU = unit(R.length ? R[0].v : 0), sumR = rest.reduce((s, r) => s + r.v, 0);
      const hy = st.src === "hydro" && V.norway ? V.parts.find((p) => p.k === "hydro").v : null, wo = hy == null ? null : wide() ? [hy, hy - V.norway] : [hy + V.norway, hy], HU = wo && unit(wo[1]);
      B.innerHTML = '<h3><i style="background:var(--f-' + st.src + ')"></i>' + t("Hol termelik? ", "Where is it generated? ") + two(NAME[st.src]) + "</h3>" + (n ? '<div class="en-rows">' + R.slice(0, n).map((r) => "<span>" + esc(nm(r.c)) + (r.out ? " *" : r.part ? " †" : "") + '</span><span class="b"><i style="width:' + (100 * r.v / R[0].v).toFixed(1) + "%;background:var(--f-" + st.src + ')"></i></span><b>' + fmt(r.v, RU) + " " + RU[1] + "</b>").join("") + "</div>" : '<p class="nodata">' + t("Erre a forrásra nincs közölt termelés.", "No generation is reported for this source.") + "</p>") +
        (wo ? '<p class="en-nor">' + t("Norvégiával ", "With Norway ") + "<b>" + fmt(wo[0], HU) + " " + HU[1] + "</b>" + t(", nélküle ", ", without it ") + "<b>" + fmt(wo[1], HU) + " " + HU[1] + "</b></p>" : "") + '<p class="en-hint">' + (rest.length ? t("További " + rest.length + " ország együtt: ", "Another " + rest.length + " countries together: ") + fmt(sumR, unit(sumR)) + " " + unit(sumR)[1] + ". " : "") + (R.slice(0, n).some((r) => r.out) ? t("* Az összegben nincs benne. ", "* Not part of the total. ") : "") + (R.slice(0, n).some((r) => r.part) ? t("† Néhány órája hiányzik. ", "† Some hours are missing. ") : "") + (V.none.length ? t("Nincs teljes adat: ", "No complete data: ") + esc(few(V.none)) + "." : "") + "</p>";
      $("enNote").innerHTML = fresh(V.fresh) + esc(V.note); chart(V); table(V);
    }
    // ---- az idősor oszlopai: órák, hónapok vagy évek
    let bars = [], geo = null;
    function series(V) {
      const pick = (s) => { const o2 = {}; let all = 0; SRC.forEach((k) => { const x = sum(D, "EU27", k, s[0], s[1]).v; o2[k] = x == null ? null : x * 1000; all += x || 0; }); return { v: o2, all: all * 1000 }; };
      if (live()) { const X = V.X; return Array.from({ length: X.n }, (_, i) => { const v = {}; let all = 0; SRC.forEach((k) => { v[k] = X.hour[k][i]; all += v[k] || 0; }); const ts = m.ts[X.from + i]; return { v, all, label: stamp(ts), tick: X.n <= 24 ? (i % 3 ? "" : EU.clock(ts)) : EU.clock(ts) === "00:00" ? new Date(ts).toLocaleDateString(lang(), { month: "short", day: "numeric", timeZone: BP }) : "" }; }); }
      if (st.kind === "month") return D.periods.map((p, i) => Object.assign(pick([i, i]), { label: month(i), tick: p.endsWith("-01") ? p.slice(0, 4) : "", on: i === st.at, go: ["month", i] }));
      return Y.map((y) => Object.assign(pick(span(D, "year", y)), { label: String(y), tick: String(y), on: st.kind === "year" && st.at === y, go: ["year", y], top: true })).concat([Object.assign(pick(span(D, "roll")), { label: month(last(D) - 11, true) + " – " + month(last(D), true), tick: t("12 hónap", "12 months"), on: st.kind === "roll", go: ["roll", 0], top: true, gap: true })]);
    }
    function chart(V) {
      const h = $("enChart"), W = h.clientWidth; if (!W) return; bars = series(V); const small = W < 600, H = small ? 250 : 224, L = 44, R = 6, T = 22, B = 26, n = bars.length, U = live() ? [1e3, "GW", 0] : unit(Math.max(...bars.map((b) => b.all))), max = Math.max(...bars.map((b) => b.all)) / U[0], step = [1, 2, 2.5, 5, 10].map((x) => x * Math.pow(10, Math.floor(Math.log10(max / 4)))).find((x) => max / x <= 5) || max, top = Math.ceil(max / step) * step;
      const cw = (W - L - R) / (n + (bars[n - 1].gap ? 0.35 : 0)), wide = cw > 14, x = (i) => L + cw * (i + (bars[i].gap ? 0.35 : 0)), y = (v) => T + (H - T - B) * (1 - v / U[0] / top), f = (v) => v.toFixed(1); geo = { L, cw, x, H }; let s = "";
      for (let g = 0; g <= top + 1e-9; g += step) s += '<line class="g" x1="' + L + '" x2="' + (W - R) + '" y1="' + f(y(g * U[0])) + '" y2="' + f(y(g * U[0])) + '"/><text class="a" x="' + (L - 8) + '" y="' + f(y(g * U[0]) + 4) + '" text-anchor="end">' + N(g, step % 1 ? 1 : 0) + "</text>";
      let lastTick = -1e9; bars.forEach((b, i) => {
        const gap = wide ? Math.min(14, cw * 0.22) : cw > 4 ? 1 : 0, a = x(i) + gap / 2, w = Math.max(0.6, cw - gap + (gap ? 0 : 0.3)); let at = 0;
        s += '<g class="c' + (b.on ? " on" : "") + '">' + (b.on && !wide ? '<rect class="m" x="' + f(a - 2) + '" y="' + (T - 8) + '" width="' + f(w + 4) + '" height="' + (H - T - B + 8) + '"/>' : "") + STACK.map((k) => { const v = b.v[k]; if (!v) return ""; const y1 = y(at + v), y0 = y(at); at += v; return '<rect data-k="' + k + '"' + (st.lit && k !== st.src ? ' class="dim"' : "") + ' x="' + f(a) + '" y="' + f(y1) + '" width="' + f(w) + '" height="' + f(Math.max(0, y0 - y1 - (wide ? 1 : 0))) + '" fill="var(--f-' + k + ')"/>'; }).join("") +
          (b.top && cw > 36 ? '<text class="v" x="' + f(a + w / 2) + '" y="' + f(y(b.all) - 6) + '" text-anchor="middle">' + N(b.all / U[0]) + "</text>" : "") + (b.on && wide ? '<rect class="u" x="' + f(a) + '" y="' + (H - B + 1) + '" width="' + f(w) + '" height="3"/>' : "") + "</g>";
        if (b.tick) { const tx = b.top || n <= 24 ? a + w / 2 : a, len = b.tick.length * 6.6; if (tx - (b.top || n <= 24 ? len / 2 : 0) > lastTick + 14 && (b.top || n <= 24 ? tx + len / 2 < W + 14 : tx + len < W + 4)) { s += '<text class="a" x="' + f(Math.min(tx, W - R - (b.top || n <= 24 ? len / 2 : len))) + '" y="' + (H - 7) + '"' + (b.top || n <= 24 ? ' text-anchor="middle"' : "") + ">" + b.tick + "</text>"; lastTick = tx + (b.top || n <= 24 ? len / 2 : len); } }
      });
      const what = live() ? V.area + t(": termelés óráról órára, GW", ": generation hour by hour, GW") : st.kind === "month" ? whole() + t(": termelés havonta 2017 óta, TWh", ": generation by month since 2017, TWh") : whole() + t(": termelés évente, TWh", ": generation by year, TWh");
      h.innerHTML = '<div class="en-head"><h3>' + what + '</h3><ul class="en-leg">' + STACK.slice().reverse().map((k) => '<li><i style="background:var(--f-' + k + ')"></i>' + two(NAME[k]) + "</li>").join("") + '</ul></div><svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + what + t(". Az értékek a táblázatban is olvashatók.", ". The values are also in the table.") + '">' + s + '<rect class="h" y="' + T + '" height="' + (H - T - B) + '"/></svg><div class="eu-tip"></div>';
      h.classList.toggle("pick", !live());
    }
    const at = (e) => { const h = $("enChart"), svg = h.querySelector("svg"); if (!svg || !geo || !svg.contains(e.target)) return -1; const px = e.clientX - svg.getBoundingClientRect().left; for (let i = bars.length - 1; i >= 0; i--) if (px >= geo.x(i)) return px <= geo.x(i) + geo.cw + 1 ? i : -1; return -1; };
    function tipAt(e) {
      const h = $("enChart"), i = at(e), tip = h.querySelector(".eu-tip"), hl = h.querySelector(".h"); if (!tip) return; if (i < 0) { tip.className = "eu-tip"; hl.setAttribute("width", 0); return; }
      const b = bars[i], u = live() ? [1e3, "GW", 1] : unit(Math.max(...SRC.map((k) => b.v[k] || 0))), svg = h.querySelector("svg"); hl.setAttribute("x", geo.x(i).toFixed(1)); hl.setAttribute("width", geo.cw.toFixed(1));
      tip.innerHTML = "<b>" + esc(b.label) + "</b><dl>" + STACK.slice().reverse().map((k) => '<dt><i style="background:var(--f-' + k + ')"></i>' + two(NAME[k]) + "</dt><dd>" + (b.v[k] == null ? t("nincs adat", "no data") : fmt(b.v[k], u) + " " + u[1]) + "</dd>").join("") + '<dt class="t">' + t("Összesen", "Total") + '</dt><dd class="t">' + N(b.all / u[0], b.all / u[0] < 100 ? 1 : 0) + " " + u[1] + "</dd></dl>"; tip.className = "eu-tip on";
      const px = geo.x(i) + geo.cw / 2, w = tip.offsetWidth; tip.style.left = (px + 14 + w > svg.clientWidth ? Math.max(0, px - w - 14) : px + 14) + "px"; tip.style.top = svg.offsetTop + 8 + "px";
    }
    /** Országok és források táblázata a látható időszakra. */
    function table(V) {
      const box = $("enTabBody"); if (!$("enTab").open) { box.innerHTML = ""; return; } const rows = live() ? zones().filter((z) => SRC.some((k) => V.X.zones[k][z])).map((z) => ({ c: z, v: SRC.map((k) => (V.X.zones[k][z] ? V.X.zones[k][z].v : null)) })) : Object.keys(D.data).filter((c) => c !== "EU27").map((c) => { const all = sum(D, c, "total", V.s[0], V.s[1]); return { c, v: SRC.map((k) => { const x = sum(D, c, k, V.s[0], V.s[1]); return Object.keys(all.miss).length || Object.keys(x.miss).length ? null : x.v * 1000; }) }; });
      rows.forEach((r) => { r.all = r.v.every((x) => x == null) ? null : r.v.reduce((s, x) => s + (x || 0), 0); }); rows.sort((a, b) => (b.all || 0) - (a.all || 0)); const cell = (v) => "<td>" + (v == null ? "–" : N(v / 1000)) + "</td>";
      box.innerHTML = '<table><caption>' + esc(V.title) + ", GWh. " + t("A kötőjel: nincs (teljes) adat.", "A dash means no (complete) data.") + '</caption><thead><tr><th scope="col">' + t("Ország", "Country") + "</th>" + SRC.map((k) => '<th scope="col">' + two(NAME[k]) + "</th>").join("") + '<th scope="col">' + t("Összesen", "Total") + "</th></tr></thead><tbody>" + (live() ? "" : '<tr class="t"><th scope="row">' + whole() + "</th>" + V.parts.map((p) => cell(p.v)).join("") + cell(V.total) + "</tr>") + rows.map((r) => '<tr><th scope="row">' + esc(nm(r.c)) + "</th>" + r.v.map(cell).join("") + cell(r.all) + "</tr>").join("") + "</tbody></table>";
    }

    // ---- hosszú táv: 12 hónapos gördülő összegek
    const LINES = ["nuclear", "wind", "solar", "hydro", "gas", "coal", "bio"]; let roll = null, tgeo = null;
    function trend() {
      const h = $("enTrend"), W = h.clientWidth; if (!D) { h.innerHTML = '<p class="nodata">' + t("A hosszú távú adatok most nem érhetők el.", "Long-term data are not available right now.") + "</p>"; $("enFacts").innerHTML = ""; return; } if (!W) return;
      roll = roll || LINES.map((k) => ({ k, v: rolling(D, k) })); const small = W < 600, H = small ? 300 : 304, L = 44, R = small ? 92 : 132, T = 12, B = 26, n = D.periods.length, max = Math.ceil(Math.max(...roll.map((r) => Math.max(...r.v.map((q) => (q ? q.v : 0))))) / 1e5) * 1e5, x = (i) => L + (W - L - R) * (i - 11) / (n - 12), y = (v) => T + (H - T - B) * (1 - v / max), f = (v) => v.toFixed(1); tgeo = { x, W, L, R, n, T, H, B }; let s = "";
      for (let g = 0; g <= max; g += 2e5) s += '<line class="g" x1="' + L + '" x2="' + (W - R) + '" y1="' + f(y(g)) + '" y2="' + f(y(g)) + '"/><text class="a" x="' + (L - 8) + '" y="' + f(y(g) + 4) + '" text-anchor="end">' + N(g / 1000) + "</text>";
      D.periods.forEach((p, i) => { if (i >= 11 && p.endsWith("-12") && (!small || +p.slice(0, 4) % 2)) s += '<text class="a" x="' + f(x(i)) + '" y="' + (H - 7) + '" text-anchor="middle">' + p.slice(0, 4) + "</text>"; });
      const ends = roll.map((r) => ({ k: r.k, v: r.v[n - 1].v, y: y(r.v[n - 1].v) })).sort((a, b) => a.y - b.y); ends.forEach((e, i) => { if (i && e.y - ends[i - 1].y < 16) e.y = ends[i - 1].y + 16; }); const over = ends[ends.length - 1].y - (H - B); if (over > 0) for (let i = ends.length - 1; i >= 0; i--) { const lim = i === ends.length - 1 ? H - B : ends[i + 1].y - 16; if (ends[i].y > lim) ends[i].y = lim; }
      s += roll.map((r) => ["full", "out"].map((w) => { let on = false; const d = r.v.map((q, i) => { if (!q || q.state !== w) { on = false; return ""; } const c = (on ? "L" : "M") + f(x(i)) + " " + f(y(q.v)); on = true; return c; }).join(""); return d ? '<path class="l' + (w === "out" ? " part" : "") + '" data-k="' + r.k + '" stroke="var(--f-' + r.k + ')" d="' + d + '"/>' : ""; }).join("")).join("") + ends.map((e) => '<circle cx="' + f(x(n - 1)) + '" cy="' + f(y(e.v)) + '" r="3.5" fill="var(--f-' + e.k + ')"/><text class="e" x="' + f(x(n - 1) + 10) + '" y="' + f(e.y + 4) + '">' + two(NAME[e.k]) + (small ? "" : " " + N(e.v / 1000)) + "</text>").join("");
      h.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + whole() + t(": termelés forrásonként, 12 hónapos összegek, TWh; az éves értékek a táblázatban.", ": generation by source, 12-month totals, TWh; yearly values are in the table.") + '">' + s + '<line class="x" y1="' + T + '" y2="' + (H - B) + '" x1="-9" x2="-9"/><rect class="p" x="' + L + '" y="0" width="' + (W - L - R) + '" height="' + H + '"/></svg><div class="eu-tip"></div>';
      const nf = (v, d) => N(v, d); $("enFacts").innerHTML = facts(D, en(), nf, (i) => month(i), nm).map((x2) => '<li data-id="' + x2.id + '"><b>' + esc(x2.title) + "</b><p>" + esc(x2.text) + "</p></li>").join("");
      const gone = holed(); $("enTrendNote").textContent = whole() + t(", TWh. Minden pont az addigi 12 hónap összege, így az évszakok hullámzása nem látszik. Forrás: Eurostat (" + D.dataset + "). ", ", TWh. Each point is the total of the 12 months up to it, which removes the seasonal swing. Source: Eurostat (" + D.dataset + "). ") + (wide() ? t("Az országkör ugyanaz, mint a fenti összegben. ", "The countries are the same as in the total above. ") : "") + (gone.length ? t("A szaggatott vonal nem teljes: ", "The dashed lines are incomplete: ") + gone.map((h) => t(nm(h.c) + " " + h.when + " között nem közölte külön (" + h.what + ")", nm(h.c) + " did not publish " + h.what + " separately in " + h.when)).join("; ") + t(". Ahol a hiány megszűnik, a vonal megszakad, mert a két rész nem vethető össze.", ". The line breaks where the gap ends, because the two parts cannot be compared.") : "");
      const c = (k, yv) => { const q = sum(D, "EU27", k, ...span(D, "year", yv)); return "<td>" + (q.v == null ? "–" : N(q.v / 1000) + (Object.keys(q.miss).length ? "*" : "")) + "</td>"; };
      $("enYearsBody").innerHTML = "<table><caption>" + whole() + ", TWh. " + t("* Egyes országok nem közölték külön; ott az „egyéb” részben szerepel.", "* Some countries did not publish it separately; there it is part of “other”.") + '</caption><thead><tr><th scope="col">' + t("Év", "Year") + "</th>" + SRC.map((k) => '<th scope="col">' + two(NAME[k]) + "</th>").join("") + '<th scope="col">' + t("Összesen", "Total") + "</th></tr></thead><tbody>" + Y.slice().reverse().map((yv) => '<tr><th scope="row">' + yv + "</th>" + SRC.concat("total").map((k) => c(k, yv)).join("") + "</tr>").join("") + "</tbody></table>";
    }
    function trendTip(e) {
      const h = $("enTrend"), svg = h.querySelector("svg"), tip = h.querySelector(".eu-tip"); if (!svg || !tgeo) return; const px = e.clientX - svg.getBoundingClientRect().left, i = Math.round((px - tgeo.L) / (tgeo.W - tgeo.L - tgeo.R) * (tgeo.n - 12)) + 11, line = svg.querySelector(".x");
      if (i < 11 || i >= tgeo.n || !svg.contains(e.target)) { tip.className = "eu-tip"; line.setAttribute("x1", -9); line.setAttribute("x2", -9); return; }
      const X = tgeo.x(i); line.setAttribute("x1", X); line.setAttribute("x2", X); tip.innerHTML = "<b>" + month(i - 11, true) + " – " + month(i, true) + "</b><dl>" + roll.map((r) => ({ k: r.k, q: r.v[i], v: r.v[i].v })).sort((a, b) => b.v - a.v).map((r) => '<dt><i style="background:var(--f-' + r.k + ')"></i>' + two(NAME[r.k]) + "</dt><dd>" + (r.q.state === "mix" ? t("nem összevethető", "not comparable") : N(r.v / 1000) + " TWh" + (r.q.state === "out" ? " *" : "")) + "</dd>").join("") + "</dl>" + (roll.some((r) => r.v[i].state === "out") ? '<span class="s">* ' + Array.from(new Set([].concat(...roll.map((r) => (r.v[i].state === "out" ? r.v[i].without : []))))).map(nm).join(", ") + t(" nélkül", " not included") + "</span>" : ""); tip.className = "eu-tip on";
      const w = tip.offsetWidth; tip.style.left = (X + 14 + w > tgeo.W - tgeo.R ? Math.max(0, X - w - 14) : X + 14) + "px"; tip.style.top = "8px";
    }

    // ---- kezelés
    function choose(kind, v) { st.kind = kind; st.at = kind === "month" ? (v != null ? v : last(D)) : kind === "year" ? (v != null ? v : Y[Y.length - 1]) : 0; panel(); }
    /** A terület mindhárom szakaszban ugyanaz; a választást a böngésző megjegyzi. */
    function place(a) { if (a === area) return; area = a; try { root.localStorage.setItem(KEY, a); } catch (e) { /* nem tárolható: a választás ezen a lapon így is él */ } D = o.D && region(o.D, area, EU.COUNTRIES); roll = null; all(); }
    doc.querySelectorAll("[data-area-seg]").forEach((g) => g.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (b) place(b.dataset.a); }));
    const C = $("enChart"), again = (q) => { const b = doc.querySelector(q); if (b) b.focus(); };
    $("enSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) choose(b.dataset.p); });
    $("enStep").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset.d === "next" ? 1 : -1; if (st.kind === "month") choose("month", Math.max(0, Math.min(last(D), st.at + d))); else choose("year", Y[Math.max(0, Math.min(Y.length - 1, Y.indexOf(st.at) + d))]); });
    $("enSum").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (!b) return; const k = b.dataset.k; st.lit = !(st.lit && st.src === k); st.src = k; panel(); again('#enSum [data-k="' + k + '"]'); });
    C.addEventListener("pointermove", tipAt); C.addEventListener("pointerdown", tipAt); C.addEventListener("pointerleave", () => { const q = C.querySelector(".eu-tip"); if (q) { q.className = "eu-tip"; C.querySelector(".h").setAttribute("width", 0); } });
    C.addEventListener("click", (e) => { const i = at(e), b = bars[i]; if (b && b.go) choose(b.go[0], b.go[1]); });
    const TR = $("enTrend"); TR.addEventListener("pointermove", trendTip); TR.addEventListener("pointerdown", trendTip); TR.addEventListener("pointerleave", () => { const q = TR.querySelector(".eu-tip"); if (q) { q.className = "eu-tip"; const l = TR.querySelector(".x"); l.setAttribute("x1", -9); l.setAttribute("x2", -9); } });
    $("enTab").addEventListener("toggle", panel); const all = () => { tiles(); panel(); trend(); }; all();
    doc.addEventListener("gf-language", all); let w0 = C.clientWidth; const fit = () => { if (C.clientWidth !== w0) { w0 = C.clientWidth; panel(); trend(); } }; if (root.ResizeObserver) new ResizeObserver(() => root.requestAnimationFrame(fit)).observe(C); else root.addEventListener("resize", fit);
    return { st, choose, place, area: () => area };
  }
  return { SRC, STACK, NAME, region, joins, sum, pair, absent, year12, holes, years, span, mix, ranking, rolling, facts, hours, daily, mount };
});
