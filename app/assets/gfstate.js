/* EuroPhase – európai rendszerállapot (E80): a kezdőlap tetején a frekvencia és hat fő mutató.
   Adat: frequency.json (Energy-Charts percsor) és a gfeuropa.js órás modellje (countries.json, europe.json, engineer.json, potlas.json).
   Szabályok: minden szám közölt vagy közölt adatból számolt; a hiányzó adat nem nulla, a görbe ott megszakad; minden mutató a saját időszakával áll;
   a fogyasztás és a termelés különbségéből nem számolunk importot, mert nem ugyanazok az országok közlik; semmi sem frissül az adat érkezésénél sűrűbben.
   A számoló rész böngésző nélkül is fut (tests/test_gfstate.js). Magyar és angol. Global: GFState. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api; else root.GFState = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const num = (v) => typeof v === "number" && isFinite(v), H = 36e5, MIN = 6e4;

  // ================================================================ egységes állapotjelzések
  const STATES = { fresh: ["Friss", "Fresh"], late: ["Késleltetett", "Delayed"], part: ["Hiányos", "Incomplete"], old: ["Elavult", "Outdated"], none: ["Nincs adat", "No data"], est: ["Becsült", "Estimated"], fill: ["Pótló forrásból", "Substitute source"] };
  /** Mennyi idős adat még friss, illetve csak késleltetett (óra, az adat időszakának végétől). A küszöb forrásonként más, mert a közlés ritmusa is más:
      a frekvencia percenként, a termelés és a fogyasztás órákkal később, a határáramlás még később, a gáztárolók naponta egyszer jön. */
  const LIMIT = { freq: [1, 3], gen: [3, 9], flow: [4, 24], price: [0, 2], gas: [48, 96] };
  function state(kind, end, now) { if (!num(end)) return "none"; const h = (now - end) / H, L = LIMIT[kind]; return h <= L[0] ? "fresh" : h <= L[1] ? "late" : "old"; }

  // ================================================================ frekvencia: ugyanaz a percsor és ugyanazok a sávok, mint a Frekvencia oldalon (muszaki.html, FQ)
  const BAND = 50, FAR = 200;                                                   // mHz: a normál sáv és a tartalékok teljes aktiválásának határa; a kettő nem ugyanaz
  /** F: frequency.json. A legutóbbi percátlag (t: a perc kezdete), az eltérés mHz-ben, az utolsó 60 perc percről percre (a hiányzó perc null), és a 24 óra másodperces szélső értékei. */
  function freq(F, now) {
    const M = F && F.minute, a = M && M.mean; if (!a) return null;
    let j = a.length - 1; while (j >= 0 && !num(a[j])) j--; if (j < 0) return null;
    const step = (M.step || 60) * 1000, t0 = Date.parse(M.t0), at = (k) => t0 + k * step, n = Math.round(60 * MIN / step), hour = [];
    for (let k = j - n + 1; k <= j; k++) hour.push({ t: at(k), v: k >= 0 && num(a[k]) ? a[k] : null, lo: k >= 0 && M.min && num(M.min[k]) ? M.min[k] : null, hi: k >= 0 && M.max && num(M.max[k]) ? M.max[k] : null });
    const first = Math.max(0, j - Math.round(24 * H / step) + 1), day = { lo: null, hi: null, n: 0, out: 0, from: at(first), to: at(j) + step };
    for (let k = first; k <= j; k++) {
      const lo = M.min && num(M.min[k]) ? M.min[k] : null, hi = M.max && num(M.max[k]) ? M.max[k] : null;
      if (lo != null && (!day.lo || lo < day.lo.v)) day.lo = { v: lo, t: at(k) };
      if (hi != null && (!day.hi || hi > day.hi.v)) day.hi = { v: hi, t: at(k) };
      if (num(a[k])) { day.n++; if (Math.abs(a[k] - 50) * 1000 > BAND) day.out++; }
    }
    const dev = (a[j] - 50) * 1000, ab = Math.abs(dev), end = at(j) + step;
    return { f: a[j], dev, t: at(j), end, hour, got: hour.filter((p) => p.v != null).length, day, band: ab <= BAND ? "in" : ab <= FAR ? "out" : "far", state: state("freq", end, now), got_utc: F.generated_utc || null };
  }
  /** A 60 perces görbe w × h képponton. A lépték az 50 Hz-re szimmetrikus, legalább ±60 mHz, és a másodperces szélső értékek is beleférnek.
      line: a percátlagok törött vonala (hiányzó percnél megszakad); env: a percen belüli legkisebb és legnagyobb érték közötti terület. */
  function trace(hour, w, h) {
    const all = []; hour.forEach((p) => [p.v, p.lo, p.hi].forEach((v) => { if (num(v)) all.push(Math.abs(v - 50) * 1000); }));
    const R = Math.max(60, Math.ceil((Math.max(0, ...all) + 4) / 10) * 10), n = hour.length, x = (k) => (n > 1 ? k / (n - 1) : 1) * w, y = (v) => h / 2 - (v - 50) * 1000 / R * (h / 2), f = (v) => v.toFixed(2);
    let line = "", pen = false, env = "", run = [];
    const close = () => { if (run.length > 1) env += "M" + run.map((q) => f(q[0]) + " " + f(q[1])).join("L") + "L" + run.slice().reverse().map((q) => f(q[0]) + " " + f(q[2])).join("L") + "Z"; run = []; };
    hour.forEach((p, k) => {
      if (num(p.v)) { const lone = !pen && !(hour[k + 1] && num(hour[k + 1].v)); line += (pen ? "L" : "M") + f(x(k)) + " " + f(y(p.v)) + (lone ? "h.01" : ""); pen = true; } else pen = false;
      if (num(p.lo) && num(p.hi)) run.push([x(k), y(p.hi), y(p.lo)]); else close();
    });
    close(); return { line, env, R, x, y };
  }

  // ================================================================ a hat mutató az órás modellből
  /** Fogyasztás: a közölt országsor, ennek híján az összes árzónájának összege. A pontosan 0 MW fogyasztás nem lehet valódi, ezért hiány. */
  function demand(EU, m, z, i) {
    const own = (q) => { const v = EU.load(m, q, i); return v > 0 ? v : null; }, v = own(z); if (v != null || !EU.SPLIT[z]) return v;
    let s = 0; for (const q of EU.SPLIT[z]) { const p = own(q); if (p == null) return null; s += p; } return s;
  }
  const both = (EU, kind) => (m, z, i) => { const g = EU.gen(m, z, i); return g == null ? null : EU.part(m, z, i, [kind]) || 0; };
  /** Egy összeadható mutató egy órára: v az összeg (MW), n a közlő országok száma.
      delta: változás az előző órához, csak azokból az országokból, amelyek mindkét órára közöltek, és csak ha ők az összeg legalább 90 %-át adják.
      line: 24 óra, csak azokból az országokból, amelyek mind a 24 órára közöltek (lineN), és csak ha ők az összeg legalább 80 %-át adják. */
  function sum(EU, m, get, i) {
    const L = EU.COUNTRIES.map((z) => ({ z, v: get(m, z, i) })).filter((q) => q.v != null); if (!L.length) return null;
    const v = L.reduce((s, q) => s + q.v, 0), out = { v, n: L.length, zones: L.map((q) => q.z), i, delta: null, line: null, lineN: 0 }, share = (a) => (v > 0 ? a / v : 1);
    if (i > 0) { let a = 0, b = 0; L.forEach((q) => { const p = get(m, q.z, i - 1); if (p != null) { a += q.v; b += p; } }); if (share(a) >= 0.9) out.delta = a - b; }
    if (i >= 23) {
      const full = L.map((q) => { const r = []; for (let k = i - 23; k <= i; k++) { const p = get(m, q.z, k); if (p == null) return null; r.push(p); } return r; }).filter(Boolean), part = full.reduce((s, r) => s + r[23], 0);
      if (full.length && share(part) >= 0.8) { out.lineN = full.length; out.line = full[0].map((_, k) => full.reduce((s, r) => s + r[k], 0)); }
    }
    return out;
  }
  /** Európai CO₂-intenzitás: az országok becsült értéke a termelésükkel súlyozva (az összes kibocsátás / az összes termelés). */
  function carbon(EU, m, i) {
    const at = (k, only) => { let a = 0, b = 0, n = 0; (only || EU.COUNTRIES).forEach((z) => { const c = EU.co2(m, z, k), g = EU.made(m, z, k); if (c != null && g > 0) { a += c * g; b += g; n++; } }); return b > 0 ? { v: a / b, n, b } : null; };
    const now = at(i); if (!now) return null; const whole = (k) => EU.COUNTRIES.filter((z) => EU.co2(m, z, k) != null && EU.co2(m, z, i) != null);
    const same = i > 0 ? whole(i - 1) : [], a = same.length ? at(i, same) : null, b = same.length ? at(i - 1, same) : null, out = { v: now.v, n: now.n, i, delta: a && a.b >= 0.9 * now.b ? a.v - b.v : null, line: null, lineN: 0 };
    if (i >= 23) { const full = EU.COUNTRIES.filter((z) => { for (let k = i - 23; k <= i; k++) if (EU.co2(m, z, k) == null) return false; return true; }), q = full.length && at(i, full); if (q && q.b >= 0.8 * now.b) { out.lineN = full.length; out.line = Array.from({ length: 24 }, (_, k) => at(i - 23 + k, full).v); } }
    return out;
  }
  /** Az európai átlagár a most érvényes órára: árzónák másnapi ára a zóna szokásos fogyasztásával súlyozva (a betöltött napok átlaga, legalább 24 óra).
      A súly az egész időszakra ugyanaz, így az átlag csak az ártól változik. Zóna fogyasztás nélkül nem számít bele; zones: hány zóna közölt árat. */
  function market(EU, m, now) {
    const Z = Object.keys(m.price).filter((z) => EU.NAMES[z] && !EU.SPLIT[z]), w = {};
    Z.forEach((z) => { const a = (m.l[z] || []).filter((v) => v > 0); if (a.length >= 24) w[z] = a.reduce((s, v) => s + v, 0) / a.length; });
    let i = -1; m.ts.forEach((t, k) => { if (Date.parse(t) <= now) i = k; }); while (i >= 0 && !Z.some((z) => EU.price(m, z, i) != null)) i--; if (i < 0) return null;
    const mean = (k, L) => { let a = 0, b = 0; L.forEach((z) => { const p = EU.price(m, z, k); a += w[z] * p; b += w[z]; }); return b ? a / b : null; }, have = (k) => Object.keys(w).filter((z) => EU.price(m, z, k) != null);
    const L = have(i); if (!L.length) return null; const both = i > 0 ? L.filter((z) => EU.price(m, z, i - 1) != null) : [], out = { v: mean(i, L), n: L.length, zones: Z.filter((z) => EU.price(m, z, i) != null).length, i, delta: both.length >= 0.9 * L.length ? mean(i, both) - mean(i - 1, both) : null, line: null, lineN: 0, ends: EU.extremes(m, i) };
    if (i >= 23) { const full = L.filter((z) => { for (let k = i - 23; k <= i; k++) if (EU.price(m, z, k) == null) return false; return true; }); if (full.length >= 0.8 * L.length) { out.lineN = full.length; out.line = Array.from({ length: 24 }, (_, k) => mean(i - 23 + k, full)); } }
    return out;
  }
  /** A hat mutató. A fogyasztás, a termelés, a szél, a nap és a CO₂ ugyanarra az órára szól (m.now), az ár a most érvényes órára.
      Arány csak azokból az országokból, amelyek a nap- vagy széltermelésüket is közlik (EU.totals). */
  function model(EU, m, now) {
    if (!m || m.now < 0) return null;
    const i = m.now, T = EU.totals(m, i), end = Date.parse(m.ts[i]) + H, age = state("gen", end, now), part = (x) => (x && T.low ? "part" : x ? age : "none"), pr = market(EU, m, now), out = { i, end };
    out.load = sum(EU, m, (q, z, k) => demand(EU, q, z, k), i); out.gen = m.whole ? sum(EU, m, EU.gen, i) : null;
    ["wind", "solar"].forEach((k) => { const s = m.whole ? sum(EU, m, both(EU, k), i) : null; if (s) s.share = T.base > 0 ? 100 * s.v / T.base : null; out[k] = s; });
    out.co2 = m.whole ? carbon(EU, m, i) : null; out.price = pr;
    ["load", "gen", "wind", "solar", "co2"].forEach((k) => { if (out[k]) { out[k].state = part(out[k]); out[k].from = Date.parse(m.ts[i]); out[k].end = end; } });
    if (pr) { pr.from = Date.parse(m.ts[pr.i]); pr.end = pr.from + H; pr.state = state("price", pr.end, now); }
    return out;
  }

  // ================================================================ felület
  const api = { STATES, LIMIT, BAND, state, freq, trace, demand, sum, carbon, market, model };
  const KPI = [
    { k: "load", unit: "GW", href: "index.html#nap", t: ["Fogyasztás", "Demand"], zero: false },
    { k: "gen", unit: "GW", href: "index.html#energia", t: ["Termelés", "Generation"], zero: false },
    { k: "wind", unit: "GW", href: "index.html#szel-nap", t: ["Szél", "Wind"], zero: true },
    { k: "solar", unit: "GW", href: "index.html#szel-nap", t: ["Nap", "Solar"], zero: true },
    { k: "price", unit: "€/MWh", href: "piac.html", t: ["Piaci ár", "Market price"], zero: false },
    { k: "co2", unit: "g/kWh", href: "elemzesek.html#kerdes-co2", t: ["CO₂-intenzitás", "CO₂ intensity"], zero: false }
  ];
  /** A 24 órás kis vonal w × h képponton: csak az alakot mutatja, a szélnél és a napnál nulláról indul. */
  function spark(a, w, h, zero) {
    const lo = zero ? 0 : Math.min(...a), hi = Math.max(...a), span = hi - lo || 1, p = a.map((v, k) => [k / (a.length - 1) * (w - 5) + 1, h - 3 - (v - lo) / span * (h - 6)]), d = "M" + p.map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L"), e = p[p.length - 1];
    return '<svg viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="' + d + "L" + e[0].toFixed(1) + " " + h + "L1 " + h + 'Z"/><path class="l" d="' + d + '"/><circle cx="' + e[0].toFixed(1) + '" cy="' + e[1].toFixed(1) + '" r="2.4"/></svg>';
  }

  function mount(host, o) {
    const EU = o.EU, doc = host.ownerDocument, en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), two = (a) => a[en() ? 1 : 0], N = (v, d) => EU.nf(v, d, en()), esc = root.GF.esc, clock = EU.clock;
    const st = { F: null, m: null, f: undefined, M: undefined, at: {} }, $ = (q) => host.querySelector(q), now = (k) => (o.demo && st.at[k] || Date.now()), link = (h) => root.GF.carry(h, root.location.search);
    const day = (ms) => new Date(ms).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "short", day: "numeric", timeZone: "Europe/Budapest" }), iso = (ms) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Europe/Budapest" }), today = (ms, k) => iso(ms) === iso(now(k || "m"));
    const hour = (ms) => clock(ms).slice(0, 2), when = (q, brief) => (today(q.from) ? "" : day(q.from) + " ") + hour(q.from) + "–" + hour(q.end) + (brief ? "\u00a0h" : t(" óra", " h"));
    const sign = (v, d) => (v > 0 ? "+" : "") + N(v, d), word = (s) => two(STATES[s]), chip = (s) => '<i class="rs-st ' + s + '" title="' + word(s) + '"></i>';
    const nb = (s) => s.replace(/ /g, "\u00a0");

    function freqDraw() {
      host.setAttribute("aria-label", t("Európai rendszerállapot", "European system state"));
      const a = $(".rs-f"), f = st.f; a.setAttribute("href", link("frekvencia.html"));
      const head = '<span class="k">' + t("Frekvencia", "Frequency") + " <small>" + t("kontinentális európai szinkronterület", "Continental European synchronous area") + "</small></span>";
      if (!f) { a.innerHTML = head + '<span class="v no">' + (f === undefined ? "&nbsp;" : t("nincs adat", "no data")) + '</span><span class="d">&nbsp;</span><span class="w">&nbsp;</span><span class="g"></span>'; a.setAttribute("aria-label", t("Hálózati frekvencia, kontinentális európai szinkronterület: ", "Grid frequency, Continental European synchronous area: ") + (f === undefined ? "…" : t("nincs adat", "no data"))); return; }
      const band = { in: t("a ±50 mHz-es normál sávban", "within the ±50 mHz normal range"), out: t("a normál sávon kívül", "outside the normal range"), far: t("a ±200 mHz-es határon túl", "beyond ±200 mHz") }[f.band], brief = { in: t("normál sávban", "in normal range"), out: t("sávon kívül", "out of range"), far: t("±200 mHz-en túl", "beyond ±200 mHz") }[f.band], time = (today(f.t, "f") ? "" : day(f.t) + " ") + clock(f.t);
      a.innerHTML = head + '<span class="v" data-k="hz"><b>' + N(f.f, 3) + "</b> Hz</span>" + '<span class="d"><b>' + nb(sign(Math.round(f.dev), 0) + " mHz") + '</b> <span title="' + band + '">' + brief + "</span></span>" +
        '<span class="w"><span>' + time + "</span> " + chip(f.state) + "<span>" + word(f.state) + '</span></span><span class="g" data-i18n-ignore></span>';
      a.setAttribute("aria-label", t("Hálózati frekvencia a kontinentális európai szinkronterületen: ", "Grid frequency in the Continental European synchronous area: ") + N(f.f, 3) + " Hz, " + sign(Math.round(f.dev), 0) + t(" mHz az 50 Hz-hez képest, ", " mHz from 50 Hz, ") + band + ". " + t("Percátlag, ", "Minute average, ") + time + ", " + word(f.state).toLowerCase() + ". " + t("Részletesen a Frekvencia oldalon.", "Details on the Frequency page."));
      curve();
    }
    /** A 60 perces görbe a doboz valódi képpontjain: a felirat mérete és a vonal vastagsága így minden kijelzőn ugyanakkora. */
    function curve() {
      const g = $(".rs-f .g"), f = st.f; if (!g || !f) return; const W = Math.round(g.clientWidth), Hh = Math.round(g.clientHeight); if (W < 40 || Hh < 30) return;
      const L = 40, B = 15, w = W - L - 4, h = Hh - B - 2, T = trace(f.hour, w, h), last = f.hour.length - 1, Y = (mhz) => (h / 2 - mhz / T.R * (h / 2)).toFixed(1), row = (mhz, c) => '<path class="' + c + '" d="M0 ' + Y(mhz) + "H" + w + '"/>', lab = (mhz) => '<text x="-6" y="' + (+Y(mhz) + 4).toFixed(1) + '" text-anchor="end">' + N(50 + mhz / 1000, 2) + "</text>";
      g.innerHTML = '<svg width="' + W + '" height="' + Hh + '" viewBox="0 0 ' + W + " " + Hh + '" aria-hidden="true" data-r="' + T.R + '" data-w="' + w + '" data-h="' + h + '"><g transform="translate(' + L + ' 1)">' + row(BAND, "b") + row(-BAND, "b") + '<path class="e" d="' + T.env + '"/>' + row(0, "o") + '<path class="l" d="' + T.line + '"/>' +
        '<circle cx="' + T.x(last).toFixed(1) + '" cy="' + T.y(f.hour[last].v).toFixed(1) + '" r="3.2"/>' + (h > 46 ? lab(BAND) + lab(-BAND) : "") + lab(0) + '<text class="t" x="0" y="' + (h + 13) + '">' + clock(f.hour[0].t) + '</text><text class="t" x="' + w + '" y="' + (h + 13) + '" text-anchor="end">' + clock(f.t) + '</text><g class="c"></g></g></svg>';
      g.view = { L, w, h, T };
    }
    /** Rámutatva a percátlag ideje és értéke; csak mért perc választható. */
    function probe(e) {
      const g = $(".rs-f .g"), V = g && g.view, c = g && g.querySelector(".c"); if (!c) return; if (!e) { c.innerHTML = ""; return; }
      const H60 = st.f.hour, k = Math.max(0, Math.min(H60.length - 1, Math.round((e.clientX - g.getBoundingClientRect().left - V.L) / V.w * (H60.length - 1)))), p = H60[k]; if (p.v == null) { c.innerHTML = ""; return; }
      const x = V.T.x(k), y = V.T.y(p.v), s = clock(p.t) + "  " + N(p.v, 3) + " Hz", W = s.length * 6.5 + 12, at = Math.max(W / 2, Math.min(V.w - W / 2, x));
      c.innerHTML = '<path d="M' + x.toFixed(1) + " 0V" + V.h + '"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.2"/><rect x="' + (at - W / 2).toFixed(1) + '" y="' + (y > V.h / 2 ? 0 : V.h - 18) + '" width="' + W.toFixed(1) + '" height="18" rx="5"/><text x="' + at.toFixed(1) + '" y="' + (y > V.h / 2 ? 13 : V.h - 5) + '" text-anchor="middle">' + s + "</text>";
    }

    const big = (k, v) => (k === "price" || k === "co2" ? N(v) : N(v / 1000, Math.abs(v) < 9950 ? 1 : 0)), small = (k, v) => (k === "price" || k === "co2" ? N(Math.abs(v)) : N(Math.abs(v) / 1000, 1));
    /** Változás az előző órához: irány jellel, szín nélkül, mert sem a növekedés, sem a csökkenés nem jó vagy rossz önmagában. */
    function move(k, q) { if (q.delta == null) return ""; const s = small(k, q.delta), flat = !/[1-9]/.test(s); return '<span class="m" title="' + t("Változás az előző órához képest", "Change from the previous hour") + '">' + (flat ? "±0" : (q.delta > 0 ? "▲\u2009" : "▼\u2009") + s) + "</span>"; }
    const scope = (k, q) => (k === "price" ? q.n + t(" árzóna", " zones") : k === "co2" ? t("becsült", "estimated") : q.n + t(" ország", " countries"));
    function cells() {
      KPI.forEach((c) => {
        const a = $('[data-k="' + c.k + '"]'), q = st.M && st.M[c.k]; a.setAttribute("href", link(c.href));
        if (!q) { a.innerHTML = '<span class="k">' + two(c.t) + '</span><span class="v no">' + (st.M === undefined ? "&nbsp;" : t("nincs adat", "no data")) + '</span><span class="g"></span><span class="w">&nbsp;</span>'; a.setAttribute("aria-label", two(c.t) + ": " + (st.M === undefined ? "…" : t("nincs adat", "no data"))); return; }
        const extra = num(q.share) ? " <em>" + EU.pct(q.share, en()) + "</em>" : "", d = q.delta == null ? "" : t(", az előző órához képest ", ", change from the previous hour: ") + (q.delta > 0 ? "+" : q.delta < 0 ? "−" : "") + small(c.k, q.delta) + " " + c.unit;
        a.innerHTML = '<span class="k"><span>' + chip(q.state) + two(c.t) + "</span> " + move(c.k, q) + '</span><span class="v"><b>' + big(c.k, q.v) + "</b> <small>" + c.unit + "</small>" + extra + '</span><span class="g">' + (q.line ? spark(q.line, 116, 24, c.zero) : "") + '</span><span class="w">' + when(q, true) + ", " + scope(c.k, q) + "</span>";
        a.setAttribute("aria-label", two(c.t) + ": " + big(c.k, q.v) + " " + c.unit + (num(q.share) ? t(", a közölt termelés ", ", ") + EU.pct(q.share, en()) + t("-a", " of reported generation") : "") + d + ". " + when(q) + ", " + scope(c.k, q) + ", " + word(q.state).toLowerCase() + ".");
      });
    }

    /** A részletek: a frekvencia 24 órája, és mutatónként az időszak, az állapot, a lefedettség, a számítás és a forrás. Csak kinyitva készül el. */
    function more() {
      const box = host.parentNode.querySelector("#rsMore"); if (!box) return; box.querySelector("summary").textContent = t("A mutatók táblázatban: források, módszer, a frekvencia 24 órája", "The indicators in a table: sources, method, 24 hours of frequency"); if (!box.open) return;
      const f = st.f, M = st.M || {}, ext = (q) => '<b>' + N(q.v, 3) + " Hz</b> <span>" + (today(q.t, "f") ? "" : day(q.t) + " ") + clock(q.t) + "</span>", no = '<span class="nodata">' + t("nincs adat", "no data") + "</span>";
      const how = {
        load: [t("A közlő országok mért fogyasztásának összege.", "Sum of the measured demand of the reporting countries."), "ENTSO-E"], gen: [t("A közlő országok nettó termelésének összege.", "Sum of the net generation of the reporting countries."), "ENTSO-E"],
        wind: [t("Szárazföldi és tengeri szélerőművek együtt; az arány a közölt termelésből.", "Onshore and offshore wind together; the share is of reported generation."), "ENTSO-E"], solar: [t("Naperőművek közölt termelése; az arány a közölt termelésből. Éjszaka a 0 valódi érték.", "Reported solar generation; the share is of reported generation. At night 0 is a true value."), "ENTSO-E"],
        price: [t("A másnapi (day-ahead) ár átlaga az árzónák szokásos fogyasztásával súlyozva.", "Average day-ahead price weighted by each bidding zone’s usual demand."), "ENTSO-E"], co2: [t("Becslés: a termelés összetétele × IPCC életciklus-tényezők, a termeléssel súlyozva.", "Estimate: generation mix × IPCC life-cycle factors, weighted by generation."), t("ENTSO-E, IPCC", "ENTSO-E, IPCC")] };
      const row = (name, v, per, s, cov, calc, src) => '<tr><th scope="row">' + name + "</th><td>" + v + "</td><td>" + per + "</td><td>" + (s ? chip(s) + word(s) : "") + "</td><td>" + cov + "</td><td>" + calc + "</td><td>" + src + "</td></tr>";
      const src = st.m && EU.source(st.m, null, en(), M.i, M.i, true).trim();
      box.querySelector(".rs-in").innerHTML = '<div class="rs-24"><h3>' + t("Frekvencia az utolsó 24 órában", "Frequency over the last 24 hours") + "</h3>" + (f ? "<dl><div><dt>" + t("Legkisebb", "Lowest") + "</dt><dd>" + (f.day.lo ? ext(f.day.lo) : no) + "</dd></div><div><dt>" + t("Legnagyobb", "Highest") + "</dt><dd>" + (f.day.hi ? ext(f.day.hi) : no) + "</dd></div><div><dt>" + t("A ±50 mHz-es normál sávon kívül", "Outside the ±50 mHz normal range") + "</dt><dd><b>" + f.day.out + t(" perc", " min") + "</b> <span>" + t("a " + N(f.day.n) + " percátlagból", "of " + N(f.day.n) + " minute averages") + "</span></dd></div></dl>" : "<p>" + no + "</p>") +
        "<p>" + t("A két szélső érték másodperces mérés. A ±50 mHz a mindennapi szabályozás sávja, nem üzemzavari határ: a frekvenciatartó tartalék ±200 mHz-nél aktiválódik teljesen. A frekvencia a kontinentális európai szinkronterületé; Nagy-Britannia, Írország, az északi országok (Kelet-Dániával együtt), Izland és Ciprus külön szinkronterület, ott más érték mérhető.", "The two extremes are one-second measurements. ±50 mHz is the everyday control range, not a disturbance limit: the frequency containment reserve is fully activated at ±200 mHz. This is the frequency of the Continental European synchronous area; Great Britain, Ireland, the Nordic countries (with eastern Denmark), Iceland and Cyprus are separate synchronous areas with their own values.") + '</p><p><a href="' + link("frekvencia.html") + '">' + t("A frekvencia részletesen →", "Frequency in detail →") + "</a></p></div>" +
        '<div class="rs-tb"><table><thead><tr>' + [["Mutató", "Indicator"], ["Érték", "Value"], ["Időszak", "Period"], ["Állapot", "State"], ["Lefedettség", "Coverage"], ["Számítás", "Method"], ["Forrás", "Source"]].map((h) => '<th scope="col">' + two(h) + "</th>").join("") + "</tr></thead><tbody>" +
        row(t("Frekvencia", "Frequency"), f ? N(f.f, 3) + " Hz" : no, f ? (today(f.t, "f") ? "" : day(f.t) + " ") + clock(f.t) + t(", egy perc", ", one minute") : "–", f ? f.state : "none", t("egy mérés az egész szinkronterületre", "one measurement for the whole synchronous area"), t("Másodperces mérések percátlaga.", "Minute average of one-second measurements."), "Energy-Charts (Fraunhofer ISE)") +
        KPI.map((c) => { const q = M[c.k]; return row(two(c.t), q ? big(c.k, q.v) + " " + c.unit : no, q ? when(q) : "–", q ? q.state : "none", q ? (c.k === "price" ? q.n + t(" árzóna a ", " of ") + q.zones + t(" árat közlőből", " zones with a price") : q.n + t(" ország", " countries")) : "–", how[c.k][0], how[c.k][1]); }).join("") + "</tbody></table></div>" +
        '<p class="rs-nb">' + t("A fogyasztást és a termelést nem ugyanazok az országok közlik, ezért a kettő különbsége nem behozatal és nem hiány. A ▲ és a ▼ az előző órához mért változás, csak azokból az országokból, amelyek mindkét órára közöltek; a kis vonal az elmúlt 24 óra alakja.", "Demand and generation are not reported by the same countries, so the difference between them is neither imports nor a shortfall. ▲ and ▼ show the change from the previous hour, using only countries that reported both hours; the small line is the shape of the past 24 hours.") + (src ? " " + src : "") + "</p>";
    }
    /** Az állapot az idő múlásával adat nélkül is változhat (friss → késleltetett): percenként csak ezt számoljuk újra, kérés nélkül. */
    function refresh() { if (st.F) st.f = freq(st.F, now("f")); if (st.m) st.M = model(EU, st.m, now("m")); freqDraw(); cells(); more(); }
    host.addEventListener("pointermove", (e) => { if (st.f && e.target.closest && e.target.closest(".rs-f .g")) probe(e); else probe(null); });
    host.addEventListener("pointerleave", () => probe(null));
    const box = host.parentNode.querySelector("#rsMore"); if (box) box.addEventListener("toggle", more);
    doc.addEventListener("gf-language", refresh);
    if (root.ResizeObserver) new ResizeObserver(curve).observe($(".rs-f"));
    if (!o.demo && root.setInterval) root.setInterval(() => { if (!doc.hidden) refresh(); }, MIN);
    freqDraw(); cells(); more();
    return { st, refresh, freq: (F) => { st.F = F; if (F) st.at.f = Date.parse(F.generated_utc); st.f = F ? freq(F, now("f")) : null; freqDraw(); more(); }, model: (m) => { st.m = m; if (m.now >= 0) st.at.m = Date.parse(m.ts[m.now]) + H; st.M = model(EU, m, now("m")) || null; cells(); more(); } };
  }
  return Object.assign(api, { KPI, spark, mount });
});
