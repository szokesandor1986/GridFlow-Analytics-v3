/* EuroPhase – kérdések Európáról (E26, A1–A4): mikor töltenek a szivattyús tározók, hogyan vonul végig a napenergia, kinek mekkora a nettó
   importja, és hol a legnagyobb az esti rámpa. Adat: countries.json, europe.json, storage.json, engineer.json, data.json (ENTSO-E) a gfeuropa.js közös
   modelljén át. Minden válasz számított, mindig a letöltött utolsó napokból; mindegyiknél ott az időszak, a lefedettség és a számítás módja.
   A hiányzó óra nem nulla: a hiányos nap, illetve a hiányos ország kimarad, és a lap kiírja, hány. Az együttmozgás nem bizonyít okot.
   A számoló rész böngésző nélkül is fut (tests/test_gfeuan.js). Magyar és angol. A további kérdéseket (gfeuan2.js) a more lista
   adja: mind ugyanabban a nézetben jelenik meg. Global: GFEuAn. */
(function (root, factory) {
  const api = factory(root); if (typeof module === "object" && module.exports) module.exports = api; else root.GFEuAn = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const need = (g, f) => root && root[g] || (typeof require === "function" ? require(f) : null);
  const EU = need("GFEuropa", "./gfeuropa.js"), TZ = need("GFTarozo", "./gftarozo.js");
  const num = (v) => typeof v === "number" && isFinite(v), H = 36e5, rad = Math.PI / 180;
  const sum = (a) => a.reduce((s, v) => s + v, 0), mean = (a) => (a.length ? sum(a) / a.length : null);
  const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

  // ================================================================ helyi idő: az este mindenhol a saját óra szerint este
  const ZONE = { PT: "Europe/Lisbon", IE: "Europe/Dublin", GB: "Europe/London", FI: "Europe/Helsinki", EE: "Europe/Tallinn", LV: "Europe/Riga", LT: "Europe/Vilnius", RO: "Europe/Bucharest", BG: "Europe/Sofia",
    GR: "Europe/Athens", MD: "Europe/Chisinau", UA: "Europe/Kiev", CY: "Asia/Nicosia" }, HOME = "Europe/Budapest", FMT = {};
  const tzOf = (z) => ZONE[z] || HOME;
  function local(ms, tz) {
    const f = FMT[tz] = FMT[tz] || new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }), p = {};
    f.formatToParts(ms).forEach((x) => { p[x.type] = x.value; }); return { day: p.year + "-" + p.month + "-" + p.day, h: +p.hour };
  }
  /** A modell órái helyi napokra bontva: [{ day, at: [{ i, h, ms }] }]. */
  function days(m, tz, utc) {
    const by = {}, out = [];
    m.ts.forEach((t, i) => { const ms = Date.parse(t), q = utc ? { day: t.slice(0, 10), h: new Date(ms).getUTCHours() } : local(ms, tz); if (!by[q.day]) out.push(by[q.day] = { day: q.day, at: [] }); by[q.day].at.push({ i, h: q.h, ms }); });
    return out;
  }
  const period = (m, list) => { const a = list.filter((i) => i >= 0); return a.length ? { from: Date.parse(m.ts[Math.min(...a)]), to: Date.parse(m.ts[Math.max(...a)]) + H } : null; };

  /** Fogyasztás egy órára; ahol országsor nincs (Olaszország), ott az árzónák összege, ha mind megvan. */
  function loadAt(m, z, i) {
    if (m.l[z]) return EU.load(m, z, i);
    let s = null; for (const p of EU.SPLIT[z] || []) { const v = EU.load(m, p, i); if (v == null) return null; s = (s || 0) + v; } return s;
  }
  const hasLoad = (m, z) => !!m.l[z] || (EU.SPLIT[z] || []).some((p) => m.l[p]);

  // ================================================================ A1: szivattyús tározók
  const MINE = 500, NEED = 1 / (TZ.ET * TZ.EP);                                 // MWh mindkét irányban; ennyiszer drágábban kell eladni, hogy a veszteség megtérüljön
  function pumped(m) {
    const all = TZ.zones(m), rows = [], out = [];
    all.forEach((q) => {
      const D = q.D; if (!(D.pump >= MINE && D.gen >= MINE) || D.buy == null || D.sell == null) { out.push(D.z); return; }
      const cell = Array.from({ length: 24 }, () => []);
      D.hours.forEach((h) => {
        const a = num(h.gen), b = num(h.pump); if (!(a && b) && !(D.alt && (a || b))) return;                   // aki óránként egy irányt közöl, annál az az egy a mérleg
        cell[local(h.ms, HOME).h].push((a ? h.gen : 0) - (b ? h.pump : 0));
      });
      const net = cell.map(mean), top = Math.max(1, ...net.filter(num).map(Math.abs));
      rows.push({ z: D.z, buy: D.buy, sell: D.sell, diff: D.sell - D.buy, pays: D.sell >= D.buy * NEED, gen: D.gen, pump: D.pump, net, top, miss: D.miss, from: D.hours[0].ms, to: D.hours[D.hours.length - 1].ms + H });
    });
    rows.sort((a, b) => b.diff - a.diff); if (!rows.length) return { rows, out };
    const spikes = []; Object.keys(m.spike || {}).forEach((z) => Object.keys(m.spike[z]).forEach((i) => spikes.push({ z, ms: Date.parse(m.ts[i]), v: m.spike[z][i] })));
    const flow = (h) => rows.reduce((o, r) => { const v = r.net[h]; if (num(v)) { if (v < 0) o.pump -= v; else o.gen += v; } return o; }, { h, gen: 0, pump: 0 }), hours = Array.from({ length: 24 }, (_, h) => flow(h));
    return { rows, out, spikes, hours, inTop: hours.reduce((a, b) => (b.pump > a.pump ? b : a)), outTop: hours.reduce((a, b) => (b.gen > a.gen ? b : a)), diff: median(rows.map((r) => r.diff)), pays: rows.filter((r) => r.pays).length,
      from: Math.min(...rows.map((r) => r.from)), to: Math.max(...rows.map((r) => r.to)) };
  }

  // ================================================================ A2: a naphullám és az ár
  const FLEET = 100, CORE = 1, DIM = 10;                                        // MW: ennél kisebb csúcsú országból nem számolunk; a termelés súlypontja körüli óra ± ennyi; %: ennyinél több sötétben közölt naptermelés mellett a hullám nem mérhető
  function solarAt(m, z, i) {
    const g = m.g[z]; if (g && g.solar) return num(g.solar[i]) ? g.solar[i] : null;
    let s = null; for (const p of EU.SPLIT[z] || []) { const a = m.g[p] && m.g[p].solar; if (!a) continue; if (!num(a[i])) return null; s = (s || 0) + a[i]; } return s;
  }
  const priceAt = (m, z, i) => { const v = (EU.SPLIT[z] || [z]).concat(z).filter((p, k, a) => a.indexOf(p) === k).map((p) => EU.price(m, p, i)).filter(num); return mean(v); };
  /** A delelés pillanata a nap UTC-órájában, az ország közepén. */
  const noon = (z, ms) => { const c = EU.CENTER[z], t = ms - ms % 864e5 + 432e5, l = EU.sun(t).l; return 12 + (l - c.lon) / 15; };
  function wave(m) {
    const D = days(m, null, true), rows = [], out = [], dim = []; let used = [];
    EU.COUNTRIES.forEach((z) => {
      const c = EU.CENTER[z]; if (!c || !m.ts.some((_, i) => (solarAt(m, z, i) || 0) >= FLEET)) { if (c && m.ts.some((_, i) => solarAt(m, z, i) != null)) out.push(z); return; }
      let all = 0, night = 0; m.ts.forEach((t, i) => { const v = solarAt(m, z, i), ms = Date.parse(t); if (!v) return; all += v; if (Math.max(EU.elev(c.lat, c.lon, EU.sun(ms)), EU.elev(c.lat, c.lon, EU.sun(ms + H))) < -6) night += v; });
      if (100 * night > DIM * all) { dim.push(z); return; }
      const cell = Array.from({ length: 24 }, () => []), mid = [], drop = [], share = [], good = [];
      D.forEach((d) => {
        if (d.at.length !== 24) return;
        const v = d.at.map((q) => solarAt(m, z, q.i)), lit = d.at.map((q) => Math.max(EU.elev(c.lat, c.lon, EU.sun(q.ms)), EU.elev(c.lat, c.lon, EU.sun(q.ms + H / 2)), EU.elev(c.lat, c.lon, EU.sun(q.ms + H))) > 0);
        if (v.some((x, k) => lit[k] && x == null)) return;                                                         // nappali óra hiányzik: a súlypont nem számítható
        const u = v.map((x, k) => (lit[k] ? x : 0)), s = sum(u); if (!(s > 0)) return;                              // csak a nappali órák: sötétben nincs naptermelés
        const t = sum(u.map((x, k) => x * (k + 0.5))) / s; mid.push([t, s]); good.push(d.day); u.forEach((x, k) => cell[k].push(x)); d.at.forEach((q, k) => { if (lit[k]) used.push(q.i); });       // a mérési időszak is csak a nappali órákból áll: az éjfél utáni óra nem tartozik hozzá
        const a = Math.max(0, Math.floor(t) - CORE), core = d.at.slice(a, a + 2 * CORE + 1), p = d.at.map((q) => priceAt(m, z, q.i));
        if (p.every(num)) drop.push(mean(core.map((q) => p[q.h])) - mean(p));
        const g = core.map((q) => EU.gen(m, z, q.i)), so = core.map((q) => solarAt(m, z, q.i)); if (g.every(num) && so.every(num)) share.push(100 * sum(so) / sum(g));
      });
      if (!mid.length) { out.push(z); return; }
      const w = sum(mid.map((x) => x[1])), t = sum(mid.map((x) => x[0] * x[1])) / w, avg = cell.map(mean), top = Math.max(...avg), last = Date.parse(good[good.length - 1] + "T00:00:00Z");
      rows.push({ z, lon: c.lon, mid: t, noon: noon(z, last), avg, top, peak: Math.max(...m.ts.map((_, i) => solarAt(m, z, i) || 0)), days: good.length, last, share: mean(share), drop: mean(drop), dropDays: drop.length });
    });
    rows.sort((a, b) => b.lon - a.lon); if (rows.length < 2) return { rows, out, dim };
    const P = period(m, used), both = rows.filter((r) => num(r.drop) && num(r.share)), hi = both.filter((r) => r.share >= 20), lo = both.filter((r) => r.share < 20);
    return { rows, out, dim, from: P.from, to: P.to, first: rows.reduce((a, b) => (b.mid < a.mid ? b : a)), end: rows.reduce((a, b) => (b.mid > a.mid ? b : a)), hi: { n: hi.length, v: median(hi.map((r) => r.drop)) }, lo: { n: lo.length, v: median(lo.map((r) => r.drop)) }, both: both.length };
  }

  // ================================================================ A3: nettó import a fogyasztáshoz képest
  const WEEK = 7, GOOD = 4, OPEN = 15;                                          // az utolsó ennyi teljes nap; ennyi megbízható nap kell; %: ennél jobban nem térhet el a mérleg
  /** Nettó import soronként a modell óráira: csak azok az országok, amelyeknek minden határa ismert; Magyarországé a data.json-ból, a hiányos órák nélkül. */
  function netRows(m, C, home) {
    const out = {};
    Object.keys(C && C.zones || {}).forEach((z) => { const r = C.zones[z]; if (EU.COUNTRIES.indexOf(z) < 0 || !Array.isArray(r.net_import_mw)) return; const b = r.net_borders; if (b && b[0] !== b[1]) return; out[z] = EU.align(m.ts, C.hourly_ts, r.net_import_mw); });
    if (home && home.hourly_ts && home.net_import_mw) out.HU = EU.align(m.ts, home.hourly_ts, home.net_import_mw.map((v, i) => (home.complete && home.complete[i] === false ? null : v)));
    return out;
  }
  /** Egy nap akkor számít, ha minden órája megvan, és a termelés + nettó import − fogyasztás legfeljebb 15 %-kal tér el a fogyasztástól: egy hibás határadat így nem torzít. */
  function trade(m, C, home) {
    const N = netRows(m, C, home), rows = [], out = [], open = []; let used = [];
    const has = EU.COUNTRIES.filter((z) => hasLoad(m, z)), every = (d, z, f) => d.at.every((q) => num(f(z, q.i)));
    const full = days(m, HOME).filter((d) => d.at.length >= 23 && has.some((z) => N[z] && every(d, z, (c, i) => N[c][i]) && every(d, z, (c, i) => loadAt(m, c, i)))).slice(-WEEK);
    has.forEach((z) => {
      if (!N[z]) { out.push(z); return; } let bad = 0;
      const day = full.map((d) => {
        const l = d.at.map((q) => loadAt(m, z, q.i)), n = d.at.map((q) => N[z][q.i]), g = d.at.map((q) => EU.gen(m, z, q.i)); if (!l.every(num) || !n.every(num) || !g.every(num)) return null;
        const L = sum(l), I = sum(n), off = 100 * (sum(g) + I - L) / L; if (Math.abs(off) > OPEN) { bad++; return null; } return { day: d.day, net: I / 1000, load: L / 1000, pct: 100 * I / L, off };
      }), ok = day.filter(Boolean);
      if (ok.length < GOOD) { (bad > full.length - GOOD ? open : out).push(z); return; }
      full.forEach((d, k) => { if (day[k]) d.at.forEach((q) => used.push(q.i)); }); const net = sum(ok.map((q) => q.net)), l = sum(ok.map((q) => q.load)), p = ok.map((q) => q.pct);
      rows.push({ z, v: 100 * net / l, net, load: l, day, n: ok.length, lo: Math.min(...p), hi: Math.max(...p), sum: { net, load: l } });
    });
    rows.sort((a, b) => b.v - a.v); const P = period(m, used); return { rows, out, open, n: full.length, from: P && P.from, to: P && P.to, imp: rows.filter((r) => r.v > 0).length };
  }

  // ================================================================ A4: esti rámpa
  const FROM = 14, LAST = 22, SPAN = 3;                                         // helyi idő: a rámpa kezdete legkorábban, a vége legkésőbb; óra
  /** Maradék terhelés: fogyasztás mínusz nap- és szélerőművek. null, ha bármelyik tag hiányzik, vagy az ország egyiket sem közli. */
  function rest(m, z, i) {
    const l = loadAt(m, z, i); if (l == null) return null; const g = m.g[z] ? [m.g[z]] : (EU.SPLIT[z] || []).map((p) => m.g[p]).filter(Boolean); let v = null;
    for (const f of ["solar", "wind"]) for (const q of g) if (q[f]) { if (!num(q[f][i])) return null; v = (v || 0) + q[f][i]; }
    return v == null ? null : l - v;
  }
  function ramps(m) {
    const rows = [], out = []; let used = [], nDays = 0;
    EU.COUNTRIES.forEach((z) => {
      if (!hasLoad(m, z)) return; const list = [];
      days(m, tzOf(z)).forEach((d) => {
        const L = d.at.map((q) => loadAt(m, z, q.i)).filter(num); if (L.length < 23) return; let best = null, holes = 0;
        d.at.forEach((q, k) => {
          const e = d.at[k + SPAN]; if (q.h < FROM || !e || e.h > LAST || e.h < q.h || e.ms - q.ms !== SPAN * H) return;
          const r = d.at.slice(k, k + SPAN + 1).map((x) => rest(m, z, x.i)); if (!r.every(num)) { holes++; return; }
          const up = r[SPAN] - r[0]; if (!best || up > best.mw) best = { mw: up, h: q.h };
        });
        if (!best || holes) return; const avg = mean(L); list.push({ day: d.day, mw: best.mw, h: best.h, avg, pct: 100 * best.mw / avg }); d.at.forEach((q) => used.push(q.i));
      });
      if (list.length < 3) { out.push(z); return; }
      const by = {}; list.forEach((q) => { by[q.h] = (by[q.h] || 0) + 1; }); nDays = Math.max(nDays, list.length);
      rows.push({ z, days: list, pct: median(list.map((q) => q.pct)), mw: median(list.map((q) => q.mw)), avg: mean(list.map((q) => q.avg)), h: +Object.keys(by).sort((a, b) => by[b] - by[a] || a - b)[0] });
    });
    rows.sort((a, b) => b.pct - a.pct); const P = period(m, used); return { rows, out, n: nDays, from: P && P.from, to: P && P.to };
  }

  // ================================================================ válaszok: csak azt mondják, amit az adat mutat
  const glue = (x) => x.replace(/ (?=(MW|GW|GWh|MWh|%|€\/MWh)(?![a-z]))/g, "\u00a0");
  const TITLE = {
    pumped: ["Mikor töltenek és mikor termelnek a szivattyús tározók?", "When do pumped-storage plants pump, and when do they generate?"],
    wave: ["Hogyan vonul végig a napenergia keletről nyugatra, és mit tesz az árral?", "How does solar power cross Europe from east to west, and what does it do to the price?"],
    trade: ["Kinek mekkora az importfüggősége?", "How dependent is each country on imports?"],
    ramps: ["Hol a legnagyobb az esti rámpa a fogyasztáshoz képest?", "Where is the evening ramp largest compared with demand?"]
  };
  /** Egy kérdés szövege: a = a válasz egy mondatban, p = további mondatok, meta = időszak, lefedettség, számítás. null, ha nincs elég adat. */
  function answer(k, Q, en) {
    if (!Q || Q.rows.length < 2) return null;
    const t = (hu, e) => (en ? e : hu), N = (v, d) => EU.nf(v, d, en), P = (v) => EU.pct(v, en), nm = (z) => EU.name(z, en), n = Q.rows.length, p = [], meta = [];
    const day = (ms) => new Date(ms).toLocaleDateString(en ? "en-GB" : "hu-HU", { month: "long", day: "numeric", timeZone: HOME }), names = (a) => a.map(nm).join(", ");
    const when = (from, to) => { const a = day(from), b = day(to - 1); return a === b ? a : a + " – " + b; }, p2 = (h) => String(h % 24).padStart(2, "0"), hr = (h) => (en ? p2(h) + ":00 and " + p2(h + 1) + ":00" : p2(h) + "–" + p2(h + 1)), hm = (utc, ms) => EU.clock(ms + utc * H);
    let a = ""; meta.push([t("Időszak", "Period"), when(Q.from, Q.to)]);
    if (k === "pumped") {
      a = t("Együtt " + hr(Q.inTop.h) + " óra között szivattyúztak a legtöbbet, és " + hr(Q.outTop.h) + " óra között termeltek a legtöbbet.", "Together they pumped most between " + hr(Q.inTop.h) + " and generated most between " + hr(Q.outTop.h) + ".");
      p.push(t("Termeléskor " + N(Math.abs(Q.diff)) + " €/MWh-val volt " + (Q.diff >= 0 ? "magasabb" : "alacsonyabb") + " az ár, mint szivattyúzáskor (az országok középső értéke).", "The price was " + N(Math.abs(Q.diff)) + " €/MWh " + (Q.diff >= 0 ? "higher" : "lower") + " while generating than while pumping (median)."));
      p.push(t("A tárolás vesztesége miatt legalább " + N(NEED, 2) + "-szor drágábban kell eladni. Ez " + (Q.pays === n ? "mindenhol" : n + " helyből " + Q.pays + " helyen") + " teljesült.", "Because of storage losses, the selling price must be at least " + N(NEED, 2) + " times higher. This held " + (Q.pays === n ? "everywhere" : "in " + Q.pays + " of " + n + " places") + "."));
      meta.push([t("Lefedettség", "Coverage"), t(n + " ország vagy árzóna. Kimarad, ahol valamelyik irányban " + MINE + " MWh-nál kevesebb a közölt energia, vagy nincs ár: ", n + " countries or bidding zones. Left out where less than " + MINE + " MWh is reported in either direction, or there is no price: ") + (names(Q.out) || "–") + "."]);
      if (Q.spikes && Q.spikes.length) meta.push([t("Kiszűrt érték", "Filtered value"), Q.spikes.map((x) => nm(x.z) + ", " + day(x.ms) + " " + EU.clock(x.ms) + ": " + N(x.v) + " MW").join("; ") + t(". Ez nem lehet valódi, ezért hiánynak számít.", ". This cannot be real, so it counts as missing.")]);
      meta.push([t("Számítás", "Method"), t("Az árat az energiával súlyoztuk. A színes sáv az óránkénti átlag: termelés mínusz szivattyúzás. Az idő budapesti idő.", "Prices are weighted by energy. The coloured strip is the hourly average of generation minus pumping. Times are Budapest time.")]);
    } else if (k === "wave") {
      const min = Math.round((Q.end.mid - Q.first.mid) * 60), long = Math.floor(min / 60), rest2 = min % 60;
      a = t("A naptermelés súlypontja " + (long ? long + " óra " : "") + rest2 + " perc alatt ért végig Európán.", "The centre of solar generation took " + (long ? long + (long === 1 ? " hour " : " hours ") : "") + rest2 + " minutes to cross Europe.");
      p.push(t("Elsőként itt: " + nm(Q.first.z) + ", " + hm(Q.first.mid, Q.first.last) + ". Utoljára itt: " + nm(Q.end.z) + ", " + hm(Q.end.mid, Q.end.last) + ".", "First: " + nm(Q.first.z) + ", " + hm(Q.first.mid, Q.first.last) + ". Last: " + nm(Q.end.z) + ", " + hm(Q.end.mid, Q.end.last) + "."));
      const dif = (v) => (Math.abs(v) < 0.5 ? t("a napi átlaggal egyezett", "matched the daily average") : v < 0 ? t("a napi átlagnál " + N(-v) + " €/MWh-val olcsóbb volt", "was " + N(-v) + " €/MWh below the daily average") : t("a napi átlagnál " + N(v) + " €/MWh-val drágább volt", "was " + N(v) + " €/MWh above the daily average"));
      if (Q.hi.n) p.push(t("Ahol délben a termelés legalább ötöde napenergia volt (" + Q.hi.n + " ország), ott a déli ár " + dif(Q.hi.v) + ".", "Where solar made up at least a fifth of generation at midday (" + Q.hi.n + (Q.hi.n === 1 ? " country" : " countries") + "), the midday price " + dif(Q.hi.v) + ".") + (Q.lo.n ? " " + t("A többi országban " + dif(Q.lo.v) + " (középső értékek).", "In the other countries it " + dif(Q.lo.v) + " (medians).") : ""));
      p.push(t("Az együttmozgás nem bizonyít okot: a fogyasztás és az időjárás is változik napközben.", "Moving together does not prove a cause: demand and weather also change during the day."));
      meta.push([t("Lefedettség", "Coverage"), t(n + " ország, ahol a csúcs legalább " + FLEET + " MW volt. Kimarad: ", n + " countries where the peak reached at least " + FLEET + " MW. Left out: ") + (names(Q.out) || "–") + "."]);
      if (Q.dim.length) meta.push([t("Nem mérhető", "Not measurable"), names(Q.dim) + t(": a forrás sötétben is jelentős naptermelést közöl. Ennek oka lehet a naperőművek mellé épített tároló.", ": the source reports sizeable solar output in the dark. Storage built next to the solar plants may be the reason.")]);
      meta.push([t("Számítás", "Method"), t("A súlypont az órák energiával súlyozott átlaga: Σ(óra közepe × termelés) / Σ termelés, a nappali órákból, minden teljes napra együtt. Nem az a pillanat, amikor a napi energia fele megvan. A függőleges jel a számított delelés. A déli ár a súlypont körüli három óra átlaga, a több árzónás országnál a zónák egyszerű átlaga. A számítás UTC-órákkal megy, a kiírás budapesti idő, óraátállításkor az utolsó nap szerint.", "The centre is the energy-weighted average of the hours: Σ(mid-hour × output) / Σ output, from daylight hours, over all complete days together. It is not the moment when half of the day’s energy has been produced. The vertical mark is the calculated solar noon. The midday price is the average of the three hours around the centre; for countries with several zones, the plain average of the zones. The calculation uses UTC hours; times are shown in Budapest time, after a clock change by the last day.")]);
    } else if (k === "trade") {
      const f = Q.rows[0], hu = Q.rows.find((r) => r.z === "HU"), last = Q.rows[n - 1];
      a = f.v > 0 ? t("A fogyasztásához képest ez az ország importált a legtöbbet: " + nm(f.z) + ", " + P(f.v) + ".", "The largest importer relative to demand: " + nm(f.z) + ", " + P(f.v) + ".") : t("Ebben az időszakban egyik ország sem importált összességében.", "No country was a net importer in this period.");
      if (hu && f.z !== "HU") p.push(hu.v >= 0 ? t("Magyarországon a nettó import a fogyasztás " + P(hu.v) + "-a volt.", "In Hungary net imports were " + P(hu.v) + " of demand.") : t("Magyarország összességében exportált: a fogyasztás " + P(-hu.v) + "-át.", "Hungary was a net exporter: " + P(-hu.v) + " of demand."));
      p.push(t(n + " országból " + Q.imp + " importált, " + (n - Q.imp) + " exportált összességében.", "Of " + n + " countries, " + Q.imp + " were net importers and " + (n - Q.imp) + " net exporters.") + (last.v < 0 ? " " + t("A legnagyobb exportőr a fogyasztásához képest: " + nm(last.z) + ", " + P(-last.v) + ".", "The largest exporter relative to demand: " + nm(last.z) + ", " + P(-last.v) + ".") : ""));
      p.push(t("Az import nem feltétlenül hiány: gyakran egyszerűen olcsóbb, mint a saját termelés.", "Imports do not necessarily mean a shortage: they are often simply cheaper than domestic generation."));
      meta.push([t("Lefedettség", "Coverage"), t(n + " ország, legalább " + GOOD + " megbízható nappal. Kimarad, ahol valamelyik adat hiányos: ", n + " countries with at least " + GOOD + " reliable days. Left out because some data are incomplete: ") + (names(Q.out) || "–") + "."]);
      if (Q.open.length) meta.push([t("Nem zárul a mérleg", "Balance does not close"), names(Q.open) + t(": a közölt termelés, import és fogyasztás több mint " + OPEN + " %-kal eltér egymástól.", ": reported generation, imports and demand differ by more than " + OPEN + "%.")]);
      meta.push([t("Számítás", "Method"), t("Nettó import osztva a fogyasztással, teljes napokra. A vékony vonal a legkisebb és a legnagyobb napi érték.", "Net imports divided by demand, for complete days. The thin line runs from the lowest to the highest daily value.")]);
    } else {
      const f = Q.rows[0], hi = Q.rows.findIndex((r) => r.z === "HU"), hu = Q.rows[hi];
      a = t("A legnagyobb: " + nm(f.z) + ", ahol három óra alatt a napi átlagfogyasztás " + P(f.pct) + "-ával nőtt a maradék terhelés.", "The largest: " + nm(f.z) + ", where residual load rose by " + P(f.pct) + " of average daily demand within three hours.");
      p.push(t("Ez " + N(f.mw) + " MW. ", "That is " + N(f.mw) + " MW. ") + (hu && hi ? t("Magyarországon " + P(hu.pct) + ", azaz " + N(hu.mw) + " MW: ez " + n + " országból a " + (hi + 1) + ". legnagyobb.", "In Hungary it is " + P(hu.pct) + ", or " + N(hu.mw) + " MW: number " + (hi + 1) + " of " + n + " countries.") : ""));
      p.push(t("A maradék terhelés a fogyasztás a nap- és szélerőművek termelése nélkül. Naplementekor ezt más erőműveknek, a tárolóknak vagy az importnak kell pótolnia.", "Residual load is demand without solar and wind generation. At sunset other plants, storage or imports have to cover it."));
      meta.push([t("Lefedettség", "Coverage"), t(n + " ország, legalább 3 teljes nappal.", n + " countries with at least 3 complete days.") + (Q.out.length ? t(" Kimarad: ", " Left out: ") + names(Q.out) + "." : "")]);
      meta.push([t("Számítás", "Method"), t("A legnagyobb háromórás növekedés helyi idő szerint " + FROM + " és " + LAST + " óra között. Az oszlop a napok középső értéke, a pontok az egyes napok.", "The largest three-hour increase between " + FROM + ":00 and " + LAST + ":00 local time. The bar is the median of the days, the dots are single days.")]);
    }
    return { q: TITLE[k][en ? 1 : 0], a: glue(a), p: p.map(glue), meta: meta.map((x) => [x[0], glue(x[1])]) };
  }

  // ================================================================ felület
  const KEYS = ["pumped", "wave", "trade", "ramps"], ID = { pumped: "kerdes-tarozo", wave: "kerdes-naphullam", trade: "kerdes-import", ramps: "kerdes-rampa" }, TOP = 12, MORE = [];
  /** Kerek beosztás a két szélső érték közé, legfeljebb öt osztással. */
  function scale(lo, hi) {
    const d = Math.max(1e-9, hi - lo), p = Math.pow(10, Math.floor(Math.log10(d / 4))), s = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => d / x <= 4.6), a = Math.floor(lo / s + 1e-9) * s, b = Math.ceil(hi / s - 1e-9) * s, ticks = [];
    for (let v = a; v <= b + s / 1e6; v += s) ticks.push(Math.round(v * 1e6) / 1e6);
    return { lo: a, hi: b, ticks, at: (v) => 100 * (v - a) / (b - a) };
  }
  /** Rövid lista: a megadott számú sor és mindig Magyarország. head: az elejéről, ends: a két végéről, even: egyenletesen, a két szélsővel. A sorrend nem változik. */
  function cut(rows, n, how) {
    if (rows.length <= n + 2) return rows; const L = rows.length, on = {};
    for (let i = 0; i < n; i++) on[how === "ends" ? (i < n / 2 ? i : L - n + i) : how === "even" ? Math.round(i * (L - 1) / (n - 1)) : i] = 1;
    return rows.filter((r, i) => on[i] || r.z === "HU");
  }
  function mount(host, given) {
    const doc = host.ownerDocument, esc = root.GF.esc, demo = new URLSearchParams(root.location.search).has("demo"), en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu);
    const N = (v, d) => EU.nf(v, d, en()), nm = (z) => EU.name(z, en()), st = { Q: null, all: {}, failed: false }, sign = (v, d) => (v > 0 && +v.toFixed(d || 0) > 0 ? "+" : "") + N(v, d);
    const left = (v) => 'style="left:' + v.toFixed(2) + '%"', span = (a, b) => 'style="left:' + Math.min(a, b).toFixed(2) + "%;width:" + Math.abs(b - a).toFixed(2) + '%"';
    const grid = (S) => S.ticks.map((v) => '<i class="t' + (v === 0 ? " z" : "") + '" ' + left(S.at(v)) + "></i>").join(""), axis = (S, f) => '<span class="ea-ax">' + S.ticks.map((v) => "<span " + left(S.at(v)) + ">" + f(v) + "</span>").join("") + "</span>";
    const strip = (cells, from) => '<svg class="ea-st" data-from="' + (from || 0) + '" viewBox="0 0 ' + cells.length + ' 10" preserveAspectRatio="none" aria-hidden="true">' + cells.map((c, x) => (c ? '<rect class="b" x="' + (x + 0.03) + '" y="0" width=".94" height="10"/><rect class="' + c[0] + '" x="' + (x + 0.03) + '" y="0" width=".94" height="10" fill-opacity="' + c[1].toFixed(2) + '" data-h="' + x + '"/>' : '<rect class="no" x="' + (x + 0.2) + '" y="4.3" width=".6" height="1.4"/>')).join("") + "</svg>";
    const hours = (a, b, step) => { const o = []; for (let h = a; h <= b; h += step) o.push('<span ' + left(100 * (h - a) / (b - a)) + ">" + h + "</span>"); return '<span class="ea-ax">' + o.join("") + "</span>"; };
    const row = (r, plots, val, sub, k) => '<li data-z="' + r.z + '"' + (r.z === "HU" ? ' class="hu"' : "") + '><span class="nm">' + esc(nm(r.z)) + "</span>" + plots.map((x) => '<span class="pl">' + x + "</span>").join("") + '<span class="vl"><b>' + val + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</span></li>";
    const head = (cols, last) => '<li class="hd" aria-hidden="true"><span class="nm"></span>' + cols.map((c) => '<span class="pl"><em>' + c[0] + "</em>" + c[1] + "</span>").join("") + '<span class="vl">' + last + "</span></li>";
    const key = (a) => '<p class="ea-key">' + a.map((x) => "<span>" + (x[0] ? '<i class="' + x[0] + '"></i>' : "") + x[1] + "</span>").join("") + "</p>", eur = (v) => N(v), unit = (x) => x + ", €/MWh";
    const small = root.matchMedia ? root.matchMedia("(max-width: 700px)") : { matches: false };
    /** A sorok; ha sok van, előbb csak egy részük, alatta gomb a többihez. A tengely mindig az összes sorhoz tartozik. */
    const list = (k, Q, o, hd, one) => {
      const two = o.two, R = small.matches ? cut(Q.rows, 8, o.how) : Q.rows.length > 20 ? cut(Q.rows, TOP, o.how) : Q.rows, more = R.length < Q.rows.length, n = Q.rows.length;
      return '<ol class="ea-rows' + (two ? " two" : "") + '">' + hd + (st.all[k] ? Q.rows : R).map(one).join("") + "</ol>" + (more ? '<button type="button" class="ea-more" data-more="' + k + '" aria-expanded="' + !!st.all[k] + '">' + (st.all[k] ? t("Rövidebb lista", "Shorter list") : t("Mind " + (/^5/.test(n) ? "az " : "a ") + n, "All " + n) + " " + (o.word ? t(o.word[0], o.word[1]) : t("ország", "countries"))) + "</button>" : "");
    };
    const draw = {
      pumped(Q) {
        const S = scale(Math.min(...Q.rows.map((r) => Math.min(r.buy, r.sell))), Math.max(...Q.rows.map((r) => Math.max(r.buy, r.sell))));
        return key([["p", t("szivattyúz", "pumping")], ["g", t("termel", "generating")], ["no", t("nincs adat", "no data")]]) + list("pumped", Q, { two: true, how: "head", word: ["ország és árzóna", "countries and zones"] }, head([[t("Melyik órában", "Hour of day"), hours(0, 24, 6)], [unit(t("Ár szivattyúzáskor és termeléskor", "Price when pumping and generating")), axis(S, eur)]], unit(t("Különbség", "Difference"))),
          (r) => row(r, [strip(r.net.map((v) => (num(v) ? [v < 0 ? "p" : "g", Math.min(1, Math.abs(v) / r.top)] : null))), grid(S) + '<i class="ln" ' + span(S.at(r.buy), S.at(r.sell)) + '></i><i class="dt p" ' + left(S.at(r.buy)) + '></i><i class="dt g" ' + left(S.at(r.sell)) + "></i>"], sign(r.diff), ""));
      },
      wave(Q) {
        const off = local(Q.to - H, HOME).h - new Date(Q.to - H).getUTCHours(), sh = (off + 24) % 24, on = Q.rows.reduce((s, r) => { r.avg.forEach((v, h) => { if (v > 0.005 * r.top) { s[0] = Math.min(s[0], h); s[1] = Math.max(s[1], h); } }); return s; }, [23, 0]), a = on[0], b = on[1] + 1, d = Q.rows.map((r) => r.drop).filter(num);
        const S = scale(Math.min(0, ...d), Math.max(1, ...d)), pos = (h) => left(100 * (h - a) / (b - a)), ax = '<span class="ea-ax">' + Array.from({ length: b - a + 1 }, (_, i) => a + i + sh).filter((h) => h % 3 === 0).map((h) => "<span " + pos(h - sh) + ">" + h + "</span>").join("") + "</span>";
        return key([["s", t("naptermelés, a saját csúcsához képest", "solar output relative to its own peak")], ["md", t("a termelés súlypontja", "centre of generation")], ["nn", t("delelés (számított)", "solar noon (calculated)")], ["", t("nap: a napenergia aránya délben", "solar: share of solar at midday")]]) + list("wave", Q, { two: true, how: "even" }, head([[t("Melyik órában", "Hour of day"), ax], [unit(t("Déli ár a napi átlaghoz képest", "Midday price against the daily average")), axis(S, (v) => sign(v))]], t("Súlypont", "Centre")),
          (r) => row(r, [strip(r.avg.slice(a, b).map((v) => ["s", Math.min(1, v / r.top)]), a) + '<i class="nn" ' + pos(r.noon) + '></i><i class="md" ' + pos(r.mid) + "></i>", num(r.drop) ? grid(S) + '<i class="br ' + (r.drop < 0 ? "p" : "g") + '" ' + span(S.at(0), S.at(r.drop)) + "></i>" : '<small class="nd">' + t("nincs teljes napi ár", "no complete daily prices") + "</small>"], EU.clock(r.last + r.mid * H), num(r.share) ? t("nap: ", "solar: ") + EU.pct(r.share, en()) : ""));
      },
      trade(Q) {
        const S = scale(Math.min(0, ...Q.rows.map((r) => r.lo)), Math.max(0, ...Q.rows.map((r) => r.hi)));
        return key([["i", t("nettó import", "net imports")], ["e", t("nettó export", "net exports")], ["rg", t("napi legkisebb és legnagyobb", "lowest and highest day")]]) + list("trade", Q, { how: "ends" }, head([[t("A fogyasztás százalékában", "Per cent of demand"), axis(S, (v) => sign(v))]], ""),
          (r) => row(r, [grid(S) + '<i class="br ' + (r.v < 0 ? "e" : "i") + '" ' + span(S.at(0), S.at(r.v)) + '></i><i class="rg" ' + span(S.at(r.lo), S.at(r.hi)) + "></i>"], sign(r.v) + (en() ? "%" : "\u00a0%"), sign(r.net) + " GWh"));
      },
      ramps(Q) {
        const S = scale(Math.min(0, ...Q.rows.map((r) => Math.min(...r.days.map((q) => q.pct)))), Math.max(1, ...Q.rows.map((r) => Math.max(...r.days.map((q) => q.pct)))));
        return key([["r", t("középső érték", "median")], ["dy", t("egy-egy nap", "single days")]]) + list("ramps", Q, { how: "head" }, head([[t("Három óra alatti növekedés a napi átlagfogyasztás százalékában", "Three-hour rise, per cent of average daily demand"), axis(S, (v) => N(v))]], ""),
          (r) => row(r, [grid(S) + '<i class="br r" ' + span(S.at(0), S.at(r.pct)) + "></i>" + r.days.map((q) => '<i class="dy" ' + left(S.at(q.pct)) + "></i>").join("")], EU.pct(r.pct, en()), N(r.mw) + " MW"));
      }
    };
    // data-q: csak ezek a kérdések; data-solo: a szakasz címe maga a kérdés, ezért a válasz és az ábra kártya nélkül, nyitva áll (Energiatárolás oldal)
    const only = (host.getAttribute("data-q") || "").split(" ").filter(Boolean), here = (k) => !only.length || only.indexOf(k) >= 0, solo = host.hasAttribute("data-solo");
    const extra = {}, all = KEYS.filter(here).map((k) => ({ k, id: ID[k], title: TITLE[k] }));
    MORE.map((f) => f({ t, N, nm, sign, scale, grid, axis, strip, row, head, key, list, left, span, unit, en })).forEach((v) => v.keys.filter(here).forEach((k) => { extra[k] = v; draw[k] = v.draw[k]; all.push({ k, id: v.ids[k], title: v.title[k] }); }));
    const say = (k, Q) => (Q ? (extra[k] ? extra[k].answer : answer)(k, Q, en()) : null), LINK = Object.assign({ trade: ["adatelemzesek/importfuggoseg-2020-2026.html", "Magyarország importfüggősége 2020 óta", "Hungary’s import dependence since 2020"] }, ...Object.values(extra).map((v) => v.link));
    /** Ugyanaz számokkal: a színes sávok óránkénti értékei is olvashatók. */
    function table(k, Q) {
      const c = (v, d) => (num(v) ? "<td>" + N(v, d) + "</td>" : '<td class="no">–</td>'), th = (a) => "<thead><tr>" + a.map((x) => '<th scope="col">' + x + "</th>").join("") + "</tr></thead>", z = (r) => '<th scope="row">' + esc(nm(r.z)) + "</th>", hh = Array.from({ length: 24 }, (_, h) => h);
      const T = { pumped: () => th([t("Ország, árzóna", "Country, zone"), t("Szivattyúzott, MWh", "Pumped, MWh"), t("Termelt, MWh", "Generated, MWh"), t("Ár szivattyúzáskor", "Price when pumping"), t("Ár termeléskor", "Price when generating")].concat(hh.map((h) => h + t(" h, MW", ":00, MW")))) + Q.rows.map((r) => "<tr>" + z(r) + c(r.pump) + c(r.gen) + c(r.buy, 1) + c(r.sell, 1) + r.net.map((v) => c(v)).join("") + "</tr>").join(""),
        wave: () => th([t("Ország", "Country"), t("Termelés súlypontja", "Centre of output"), t("Delelés", "Solar noon"), t("Legnagyobb, MW", "Peak, MW"), t("Déli arány, %", "Midday share, %"), t("Déli ár eltérése, €/MWh", "Midday price difference, €/MWh"), t("Teljes nap", "Complete days")]) + Q.rows.map((r) => "<tr>" + z(r) + "<td>" + EU.clock(r.last + r.mid * H) + "</td><td>" + EU.clock(r.last + r.noon * H) + "</td>" + c(r.peak) + c(r.share) + c(r.drop, 1) + c(r.days) + "</tr>").join(""),
        trade: () => th([t("Ország", "Country"), t("Nettó import, GWh", "Net imports, GWh"), t("Fogyasztás, GWh", "Demand, GWh"), t("Arány, %", "Share, %"), t("Legkisebb nap, %", "Lowest day, %"), t("Legnagyobb nap, %", "Highest day, %"), t("Megbízható nap", "Reliable days")]) + Q.rows.map((r) => "<tr>" + z(r) + c(r.net) + c(r.load) + c(r.v, 1) + c(r.lo, 1) + c(r.hi, 1) + c(r.n) + "</tr>").join(""),
        ramps: () => th([t("Ország", "Country"), t("Középső, %", "Median, %"), t("Középső, MW", "Median, MW"), t("Átlagfogyasztás, MW", "Average demand, MW"), t("Kezdete, helyi idő", "Start, local time"), t("Nap", "Days")]) + Q.rows.map((r) => "<tr>" + z(r) + c(r.pct, 1) + c(r.mw) + c(r.avg) + "<td>" + r.h + ":00</td>" + c(r.days.length) + "</tr>").join("") };
      return "<table>" + (extra[k] ? extra[k].table[k](Q, { c, th, z }) : T[k]()) + "</table>";
    }
    let open = null;
    // ---- kis kép a kérdés mellett: térkép (egy szín, az erőssége az érték) vagy az órák oszlopai; ugyanabból a sorból, mint a részletes ábra
    const SEEN = { trade: ["v", t2('<span><i style="background:var(--imp)"></i>import</span> <span><i style="background:var(--exp)"></i>export</span>', '<span><i style="background:var(--imp)"></i>imports</span> <span><i style="background:var(--exp)"></i>exports</span>')], ramps: ["pct", t2("erősebb szín: nagyobb rámpa", "stronger colour: larger ramp"), "--f-solar"], prices: ["corr", t2("erősebb szín: szorosabb együttmozgás", "stronger colour: closer to Hungary"), "--p"], carbon: ["v", t2("erősebb szín: több szén-dioxid", "stronger colour: more CO₂"), "--f-coal"], mass: ["v", t2("erősebb szín: kevesebb forgó tömeg", "stronger colour: less rotating mass"), "--f-nuclear", 1], pumped: ["", t2("0–24 óra; kék: tölt, narancs: termel", "0–24 h; blue: pumping, orange: generating")], wave: ["", t2("0–24 óra; soronként egy ország, keletről nyugatra", "0–24 h; one country per row, east to west")] };
    function t2(hu, e) { return [hu, e]; }
    const mini = (k, A) => '<span class="ea-m"><canvas data-mini="' + k + '" aria-hidden="true"></canvas><small>' + (A ? SEEN[k][1][en() ? 1 : 0] : "") + "</small></span>";
    const VB = [176, 190, 600, 450], P2 = {}, path = (z) => (P2[z] = P2[z] || new root.Path2D(root.GFEuMap.shapes[z]));
    function minis(cv) {
      const k = cv.getAttribute("data-mini"), Q = st.Q && st.Q[k], w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, root.devicePixelRatio || 1); if (!w || !h) return; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); const c = cv.getContext("2d"), css = root.getComputedStyle(cv), v = (n) => css.getPropertyValue(n).trim(), R = Q && Q.rows || [];
      if (k === "pumped") { const s = Array.from({ length: 24 }, (_, i) => R.reduce((a, r) => a + (num(r.net[i]) ? r.net[i] : 0), 0)), top = Math.max(1, ...s.map(Math.abs)), b = w / 24, mid = h / 2; c.scale(dpr, dpr); c.fillStyle = v("--grid"); c.fillRect(0, mid - 0.5, w, 1); if (R.length) s.forEach((x, i) => { const q = (mid - 6) * Math.abs(x) / top; c.fillStyle = v(x < 0 ? "--p" : "--g"); c.fillRect(i * b + 1, x < 0 ? mid : mid - q, b - 2, q); }); return; }
      if (k === "wave") { const L = R.length > 9 ? Array.from({ length: 9 }, (_, i) => R[Math.round(i * (R.length - 1) / 8)]) : R, b = w / 24, q = h / Math.max(1, L.length); c.scale(dpr, dpr); c.fillStyle = v("--f-solar"); L.forEach((r, j) => r.avg.forEach((x, i) => { c.globalAlpha = num(x) ? 0.06 + 0.94 * Math.min(1, Math.max(0, x) / r.top) : 0; c.fillRect(i * b, j * q + 1.5, b + 0.4, q - 3); })); return; }
      const f = Math.max(w / VB[2], h / VB[3]) * dpr, all = root.GFEuMap.shapes, S = SEEN[k], x = R.map((r) => r[S[0]]).filter(num), lo = Math.min(...x), hi = Math.max(...x), far = Math.max(Math.abs(lo), Math.abs(hi)) || 1; c.setTransform(f / 10, 0, 0, f / 10, cv.width / 2 - (VB[0] + VB[2] / 2) * f, cv.height / 2 - (VB[1] + VB[3] / 2) * f); c.lineJoin = "round"; c.lineWidth = 9 * dpr / f; c.strokeStyle = v("--m-line"); c.fillStyle = v("--m-land"); Object.keys(all).forEach((z) => c.fill(path(z)));
      R.forEach((r) => { const y = r[S[0]]; if (!num(y)) return; const s = S[2] ? (hi > lo ? (y - lo) / (hi - lo) : 1) : Math.pow(Math.abs(y) / far, 0.7); c.globalAlpha = 0.14 + 0.86 * (S[3] ? 1 - s : s); c.fillStyle = v(S[2] || (y > 0 ? "--imp" : "--exp")); (all[r.z] ? [r.z] : (EU.SPLIT[r.z] || []).filter((z) => all[z])).forEach((z) => c.fill(path(z))); }); c.globalAlpha = 1; Object.keys(all).forEach((z) => c.stroke(path(z)));
    }
    function article(q) {
      const k = q.k, Q = st.Q && st.Q[k], A = say(k, Q), none = st.failed || Q ? t("Ehhez most nincs elég adat.", "There are not enough data for this right now.") : t("Az adatok betöltése…", "Loading data…"), fold = (id, title, cls, inner) => '<details class="mod-fold ' + cls + '" data-d="' + id + '"' + (open[id] ? " open" : "") + "><summary>" + title + "</summary>" + inner + "</details>";
      const top = '<article class="ea" id="' + q.id + '" data-k="' + k + '" data-s="' + (Q || st.failed ? 1 : 0) + '">' + (A ? '<details class="ea-q" data-d="q-' + k + '"' + (open["q-" + k] ? " open" : "") + '><summary class="ea-s">' : '<div class="ea-s">') + mini(k, A) + "<h3>" + esc(q.title[en() ? 1 : 0]) + '</h3><span class="' + (A ? 'ea-a">' + esc(A.a) : 'ea-w">' + none) + "</span>" + (A ? "" : "</div></article>");
      const body = () => '<div class="ea-b"><div class="ea-t">' + A.p.map((x) => "<p>" + esc(x) + "</p>").join("") +
        (LINK[k] ? '<p><a href="' + LINK[k][0] + '">' + t(LINK[k][1], LINK[k][2]) + "</a></p>" : "") + '</div><div class="ea-c">' + draw[k](Q) + '<div class="eu-tip" aria-hidden="true"></div></div>' +
        fold("h-" + k, t("Időszak, lefedettség, számítás", "Period, coverage, method"), "ea-how", "<dl>" + A.meta.map((x) => "<dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd>").join("") + "<dt>" + t("Forrás", "Source") + "</dt><dd>" + t("ENTSO-E Transparency Platform, előzetes adatok; az eredmény saját számítás.", "ENTSO-E Transparency Platform, preliminary data; the result is our own calculation.") + (["wave", "trade", "ramps", "carbon"].indexOf(k) >= 0 ? EU.source(st.m, null, en(), null, null, true) : "") + "</dd></dl>") +
          fold("t-" + k, t("Minden érték táblázatban", "Every value in a table"), "ea-tab", '<div data-t="' + k + '" tabindex="0">' + (open["t-" + k] ? table(k, Q) : "") + "</div>") + "</div>";
      if (solo) return '<div class="ea solo" data-k="' + k + '"><p class="' + (A ? 'ea-a">' + esc(A.a) : 'ea-w">' + none) + "</p>" + (A ? body() : "") + "</div>";
      return !A ? top : top + "</summary>" + body() + "</details></article>";
    }
    /** A címben megadott kérdés; ha nincs ilyen, null. */
    const asked = () => all.find((x) => "#" + x.id === root.location.hash) || null;
    /** Mindet vagy csak egy kérdést rajzol újra. Zárva is látszik a kérdés és a válasz; elsőre csak a címben megadott kérdés van nyitva, utána az marad nyitva, amit a látogató kinyitott. */
    function render(only) {
      if (!open) { open = {}; if (asked()) open["q-" + asked().k] = 1; }
      host.querySelectorAll("details").forEach((d) => { open[d.getAttribute("data-d")] = d.open ? 1 : 0; });
      const on = doc.activeElement, held = on && on.tagName === "SUMMARY" && host.contains(on) && on.parentNode.getAttribute("data-d");
      const q = typeof only === "string" && all.find((x) => x.k === only), el = !solo && q && doc.getElementById(q.id);
      if (el) { const box = doc.createElement("div"); box.innerHTML = article(q); el.replaceWith(box.firstChild); } else host.innerHTML = all.map((x) => article(x)).join("");
      host.setAttribute("data-ready", st.Q ? "1" : "0"); host.querySelectorAll(".ea-m canvas").forEach(minis); watch();
      if (held && !host.contains(doc.activeElement)) { const d = host.querySelector('[data-d="' + held + '"]>summary'); if (d) d.focus({ preventScroll: true }); }
    }
    host.addEventListener("click", (e) => { const b = e.target.closest("[data-more]"); if (!b) return; const k = b.getAttribute("data-more"); st.all[k] = !st.all[k]; render(k); const n = host.querySelector('[data-more="' + k + '"]'); if (n) n.focus({ preventScroll: true }); });
    host.addEventListener("toggle", (e) => { const b = e.target.matches && e.target.matches(".ea-tab") && e.target.querySelector("[data-t]"); if (b && e.target.open && !b.firstChild) { const k = b.getAttribute("data-t"); b.innerHTML = table(k, st.Q[k]); } }, true);
    // rámutatás vagy koppintás egy órára: mennyi volt akkor
    function tip(e) {
      const c = e.target.closest && e.target.closest("[data-h]"), art = e.target.closest && e.target.closest(".ea"), k = art && art.getAttribute("data-k");
      host.querySelectorAll(".eu-tip.on").forEach((x) => { if (!c || !art.contains(x)) x.className = "eu-tip"; }); if (!c || !st.Q) return;
      const r = st.Q[k].rows.find((x) => x.z === c.closest("[data-z]").getAttribute("data-z")), box = art.querySelector(".ea-c"), el = art.querySelector(".eu-tip"), n = +c.getAttribute("data-h"), a = box.getBoundingClientRect(), b = c.getBoundingClientRect(); let h, v, w;
      if (extra[k]) { const x = extra[k].tip(k, st.Q[k], r, n); put("<b>" + esc(nm(r.z)) + '</b><span class="v">' + x.v + " <small>" + x.u + "</small></span>" + x.x); return; }
      if (k === "pumped") { h = n; v = r.net[n]; w = v < 0 ? t("szivattyúzás", "pumping") : t("termelés", "generation"); } else { const on = +c.ownerSVGElement.getAttribute("data-from") || 0; h = +EU.clock(r.last + (on + n) * H).slice(0, 2); v = r.avg[on + n]; w = t("naptermelés", "solar output"); }
      const p2 = (x) => String(x % 24).padStart(2, "0"); put("<b>" + esc(nm(r.z)) + '</b><span class="v">' + N(Math.abs(v)) + " <small>MW " + w + "</small></span>" + t("átlagosan ", "on average, ") + p2(h) + "–" + p2(h + 1) + t(" óra között", ""));
      function put(html) {
        el.innerHTML = html; el.className = "eu-tip on"; el.style.left = Math.max(0, Math.min(a.width - el.offsetWidth, b.left - a.left + b.width / 2 - el.offsetWidth / 2)) + "px"; const top = b.top - a.top - el.offsetHeight - 6; el.style.top = (top < 0 ? b.bottom - a.top + 6 : top) + "px";
      }
    }
    host.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") tip(e); }); host.addEventListener("click", tip); host.addEventListener("pointerleave", () => tip({ target: host }));
    // a sok kis fájlból álló kérdés csak akkor töltődik, amikor a közelébe érnek
    let near = null, start = {};
    function watch() {
      const wait = all.filter((x) => start[x.k]); if (near) near.disconnect(); if (!wait.length) return;
      if (!root.IntersectionObserver) { wait.forEach((x) => begin(x.k)); return; }
      near = new root.IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) begin(e.target.getAttribute("data-k")); }), { rootMargin: "200px 0px" }); wait.forEach((x) => near.observe(doc.getElementById(x.id)));
    }
    function begin(k) { const f = start[k]; if (!f) return null; delete start[k]; return f().catch(() => null).then((Q) => { st.Q[k] = Q || { rows: [] }; render(k); aim(); }); }
    let moved = false; ["wheel", "touchstart", "keydown", "pointerdown"].forEach((e) => root.addEventListener(e, () => { moved = true; }, { passive: true, once: true }));
    /** A kérdésre mutató cím: a dobozok csak betöltés után kapják meg a tartalmukat, ezért utána újra odagörget, amíg a látogató nem mozdul. */
    function aim() { const x = root.location.hash && doc.getElementById(root.location.hash.slice(1)); if (!moved && x && host.contains(x) && x !== host) x.scrollIntoView({ behavior: "instant" }); }
    root.addEventListener("hashchange", () => { const q = asked(), d = q && doc.querySelector("#" + q.id + ">details"); if (d && !d.open) { d.open = true; doc.getElementById(q.id).scrollIntoView(); } });
    doc.addEventListener("gf-theme", () => root.setTimeout(() => host.querySelectorAll(".ea-m canvas").forEach(minis), 0));
    const redraw = () => render(); doc.addEventListener("gf-language", redraw); if (small.addEventListener) small.addEventListener("change", redraw); render();
    const get = (f) => (given ? Promise.resolve(given[f]) : root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null));
    return Promise.all(["countries.json", "europe.json", "engineer.json", here("pumped") && "storage.json", (here("trade") || Object.keys(extra).length) && "data.json"].map((f) => f && get(f))).then((a) => {
      const m = EU.model(a[0], a[1], a[2]); st.m = m; if (a[3]) EU.addStorage(m, a[3]); if (!m.ts.length) st.failed = true; else { const Q = { pumped: () => (a[3] ? pumped(m) : { rows: [] }), wave: () => wave(m), trade: () => trade(m, a[0], a[4]), ramps: () => ramps(m) }; st.Q = {}; KEYS.filter(here).forEach((k) => { st.Q[k] = Q[k](); }); }
      if (st.Q) Object.keys(extra).forEach((k) => { start[k] = () => extra[k].load[k](get, m, a[0], a[4]); });
      render(); aim(); if (st.Q) Object.keys(extra).filter((k) => !extra[k].lazy[k]).forEach(begin);
      return st.Q;
    });
  }

  return { local, days, loadAt, pumped, wave, trade, ramps, netRows, rest, noon, solarAt, priceAt, median, answer, scale, cut, mount, more: MORE, TITLE, MINE, NEED, FLEET, SPAN, tzOf };
});
