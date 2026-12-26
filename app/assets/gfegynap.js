/* EuroPhase – Európa egy napja (E14, L2): 24 óra két egyforma térképen, közös órával. Balra a nappal és az éjszaka határa (számított napállás) és a
   naperőművek termelése, jobbra a másnapi ár. Alatta óránként ugyanaz oszlopokban, ország szerint is. Adat: countries.json, europe.json, engineer.json
   a gfeuropa.js közös modelljén át; térkép: gfeumap.js. A hiányzó óra vonalkázott, sosem nulla. A nap folyamatosan mozog, mert számított; a mért
   értékek óránként lépnek, mert óránkénti átlagok: köztük nem becsülünk. Global: GFEgyNap. */
(function (root, make) {
  const api = make(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GFEgyNap = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";
  const EU = root.GFEuropa || (typeof require === "function" ? require("./gfeuropa.js") : null), M = root.GFEuMap || (typeof require === "function" ? require("./gfeumap.js") : null);
  const rad = Math.PI / 180, H = 36e5, num = (v) => typeof v === "number" && isFinite(v), HEAVY = 0.1, DARK = -8, RISE = -0.833;

  // ================================================================ napállás (NOAA közelítő képlete, mint a gfsolarday.js-ben)
  /** Hol áll a nap: deklináció (rad) és az a hosszúság (fok), ahol éppen delel. */
  function sun(ms) {
    const d = new Date(ms), doy = Math.floor((ms - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5) + 1, h = (ms % 864e5) / H, g = 2 * Math.PI / 365 * (doy - 1 + (h - 12) / 24), c = Math.cos, s = Math.sin;
    const eqt = 229.18 * (0.000075 + 0.001868 * c(g) - 0.032077 * s(g) - 0.014615 * c(2 * g) - 0.040849 * s(2 * g));
    return { d: 0.006918 - 0.399912 * c(g) + 0.070257 * s(g) - 0.006758 * c(2 * g) + 0.000907 * s(2 * g) - 0.002697 * c(3 * g) + 0.00148 * s(3 * g), l: 180 - (h * 60 + eqt) / 4 };
  }
  const elev = (lat, lon, S) => Math.asin(Math.max(-1, Math.min(1, Math.sin(lat * rad) * Math.sin(S.d) + Math.cos(lat * rad) * Math.cos(S.d) * Math.cos((lon - S.l) * rad)))) / rad;
  /** A térkép koordinátáiból szélesség és hosszúság (az EU.project fordítottja). */
  function unproject(x, y) {
    const P = M.proj, c = P[0] * rad, a = (x - P[3]) / P[2], b = -(y - P[4]) / P[2], r = Math.hypot(a, b); if (!r) return [P[0], P[1]];
    const k = 2 * Math.asin(Math.min(1, r / 2));
    return [Math.asin(Math.cos(k) * Math.sin(c) + b * Math.sin(k) * Math.cos(c) / r) / rad, P[1] + Math.atan2(a * Math.sin(k), r * Math.cos(c) * Math.cos(k) - b * Math.sin(c) * Math.sin(k)) / rad];
  }
  /** Napkelte és napnyugta két időpont között, percre; ha nincs, null. */
  function rise(lat, lon, from, to) {
    const out = { up: null, down: null }; let was = elev(lat, lon, sun(from)) > RISE;
    for (let t = from + 6e4; t <= to; t += 6e4) { const on = elev(lat, lon, sun(t)) > RISE; if (on && !was && out.up == null) out.up = t; if (!on && was) out.down = t; was = on; }
    return out;
  }
  /** A nappal határa a térképen: pontok a napkelte, illetve a napnyugta vonalán (a h magasságú kör vetülete). */
  function edge(ms, h) {
    const S = sun(ms), c = (90 - (h == null ? RISE : h)) * rad, C = [55, 14], out = [];
    for (let a = 0; a <= 360; a += 2) {
      const b = a * rad, la = Math.asin(Math.sin(S.d) * Math.cos(c) + Math.cos(S.d) * Math.sin(c) * Math.cos(b)), lo = S.l * rad + Math.atan2(Math.sin(b) * Math.sin(c) * Math.cos(S.d), Math.cos(c) - Math.sin(S.d) * Math.sin(la));
      const far = Math.sin(la) * Math.sin(C[0] * rad) + Math.cos(la) * Math.cos(C[0] * rad) * Math.cos(lo - C[1] * rad); out.push(far > 0.4 ? { at: EU.project(la / rad, lo / rad), up: a > 180 } : null);
    }
    return out;
  }
  // országok közepe a feliratok helyéből; a felosztott országé a zónák mérettel súlyozott közepe (z: a legnagyobb zóna, ide kerül az országérték köre)
  const CENTER = {};
  Object.keys(M.labels).forEach((z) => { const c = EU.PARENT[z] || z, l = M.labels[z], q = CENTER[c] = CENTER[c] || { z, r: 0, x: 0, y: 0, w: 0 }, w = l[2] * l[2]; if (l[2] > q.r) { q.r = l[2]; q.z = z; } q.x += w * l[0]; q.y += w * l[1]; q.w += w; });
  Object.keys(CENTER).forEach((c) => { const q = CENTER[c], g = unproject(q.x / q.w, q.y / q.w); CENTER[c] = { z: q.z, lat: g[0], lon: g[1] }; });
  const isDark = (z, ms) => { const c = CENTER[z]; return !!c && Math.max(elev(c.lat, c.lon, sun(ms)), elev(c.lat, c.lon, sun(ms + H / 2)), elev(c.lat, c.lon, sun(ms + H))) < DARK; };

  // ================================================================ adat: egy helyi nap órái
  const F = { d: new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Budapest", year: "numeric", month: "2-digit", day: "2-digit" }) };
  const dayOf = (ms) => F.d.format(ms);
  /** Naperőművi termelés egy órára; felosztott országnál a közölt zónák összege. Ami nem jött meg, az null. */
  function solar(m, z, i) {
    const g = m.g[z]; if (i < 0) return null;
    if (g && g.solar) return num(g.solar[i]) ? g.solar[i] : null;
    let s = null; for (const p of EU.SPLIT[z] || []) { const a = m.g[p] && m.g[p].solar; if (!a) continue; if (!num(a[i])) return null; s = (s || 0) + a[i]; } return s;
  }
  const zoneList = (m) => Object.keys(m.price).filter((z) => EU.NAMES[z] && !EU.SPLIT[z]);
  /** A választható napok: ahol ár és naptermelés is van. ms: a helyi nap óráinak kezdete (23, 24 vagy 25), i: a hozzá tartozó oszlop vagy -1. */
  function days(m) {
    const at = {}, by = {}; m.ts.forEach((t, i) => { const ms = Date.parse(t); at[ms] = i; (by[dayOf(ms)] = by[dayOf(ms)] || []).push(i); });
    const zones = zoneList(m), sunny = EU.COUNTRIES.filter((z) => m.ts.some((t, i) => solar(m, z, i) != null));
    return Object.keys(by).sort().filter((k) => by[k].some((i) => zones.some((z) => EU.price(m, z, i) != null)) && by[k].some((i) => sunny.some((z) => solar(m, z, i) != null))).map((key) => {
      let t = Date.parse(m.ts[by[key][0]]); while (dayOf(t - H) === key) t -= H;
      const ms = []; for (; dayOf(t) === key; t += H) ms.push(t); return { key, ms, i: ms.map((x) => (x in at ? at[x] : -1)) };
    });
  }
  const median = (a) => { const s = a.slice().sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  /** Egy nap minden órája. state: full – minden szokásos ország megjött; part – a szokásos termelés legalább tizede hiányzik; none – semmi; wait – még nem jött adat.
      Ahol az óra alatt végig sötét van, ott a hiányzó naperőművi adat nem hiány (dark). */
  function build(m, day) {
    const set = EU.COUNTRIES.filter((z) => day.i.some((i) => solar(m, z, i) != null)), zones = zoneList(m).filter((z) => day.i.some((i) => i >= 0 && EU.price(m, z, i) != null));
    const top = {}; let last = -1; set.forEach((z) => { top[z] = 0; m.ts.forEach((t, i) => { const v = solar(m, z, i); if (v != null) { top[z] = Math.max(top[z], v); last = Math.max(last, i); } }); });
    const all = set.reduce((s, z) => s + top[z], 0) || 1;
    const hours = day.ms.map((ms, k) => {
      const i = day.i[k], h = { ms, i, by: {}, sum: null, miss: [], state: "none", lit: 0, price: null, pmiss: [] }; let n = 0, lost = 0;
      set.forEach((z) => { const v = solar(m, z, i); if (v != null) { h.by[z] = v; h.sum = (h.sum || 0) + v; n++; } else if (!isDark(z, ms)) { h.miss.push(z); lost += top[z]; } });
      h.n = n; h.state = n ? (lost / all >= HEAVY ? "part" : "full") : i < 0 || i > last ? "wait" : "none";
      const S = sun(ms + H / 2); h.lit = Object.keys(CENTER).filter((z) => elev(CENTER[z].lat, CENTER[z].lon, S) > RISE).length;
      const p = zones.map((z) => ({ z, v: i < 0 ? null : EU.price(m, z, i) })); h.pmiss = p.filter((x) => x.v == null).map((x) => x.z); const got = p.filter((x) => x.v != null).sort((a, b) => a.v - b.v);
      if (got.length) { const lo = got[0].v, hi = got[got.length - 1].v; h.price = { lo, hi, mid: median(got.map((x) => x.v)), n: got.length, loZ: got.filter((x) => x.v - lo < 0.005).map((x) => x.z), hiZ: got.filter((x) => hi - x.v < 0.005).map((x) => x.z) }; }
      return h;
    });
    return { key: day.key, hours, set, zones, countries: Object.keys(CENTER).length };
  }
  /** Ugyanazok az oszlopok egy országra; a felosztott ország ára a zónáinak sávja. */
  function pick(m, D, c) {
    const zs = (EU.SPLIT[c] || [c]).filter((z) => D.zones.indexOf(z) >= 0);
    return D.hours.map((h) => {
      const v = c in h.by ? h.by[c] : null, p = zs.map((z) => (h.i < 0 ? null : EU.price(m, z, h.i))).filter(num), has = D.set.indexOf(c) >= 0;
      return { ms: h.ms, sum: v, state: v != null ? "full" : !has ? "none" : h.miss.indexOf(c) < 0 ? "dark" : h.state === "wait" ? "wait" : "none", price: p.length ? { lo: Math.min(...p), hi: Math.max(...p), mid: median(p), n: p.length } : null };
    });
  }
  /** A megnyitáskor mutatott nap: az utolsó, amelyből már minden óra megjött; ennek híján az utolsó. */
  function first(list, m) { for (let k = list.length - 1; k >= 0; k--) if (build(m, list[k]).hours.every((h) => h.state !== "wait")) return k; return list.length - 1; }
  /** A megnyitáskor mutatott óra: amikor a nappal határa Európa közepén jár. */
  function dawn(D) { let best = 0, d = Infinity; D.hours.forEach((h, k) => { const x = Math.abs(h.lit - D.countries / 2); if (k < D.hours.length / 2 && x < d) { d = x; best = k; } }); return best; }

  // ================================================================ három mondat a napról
  function findings(D, en) {
    const t = (hu, e) => (en ? e : hu), out = [], nm = (z) => EU.name(z, en), hh = (ms) => EU.clock(ms), N = (v, d) => EU.nf(v, d, en), next = (h) => hh(h.ms + H);
    const from = D.hours[0].ms, to = D.hours[D.hours.length - 1].ms + H, up = Object.keys(CENTER).map((z) => ({ z, t: rise(CENTER[z].lat, CENTER[z].lon, from, to).up })).filter((x) => x.t != null).sort((a, b) => a.t - b.t);
    if (up.length > 1) {
      const a = up[0], b = up[up.length - 1], min = Math.round((b.t - a.t) / 6e4), h = Math.floor(min / 60);
      out.push({ id: "rise", title: t("A napkelte " + h + " óra " + (min % 60) + " perc alatt ért végig Európán", "Sunrise took " + h + " hours " + (min % 60) + " minutes to cross Europe"), text: t("Elsőként itt kelt fel: " + nm(a.z) + ", " + hh(a.t) + ". Utoljára: " + nm(b.z) + ", " + hh(b.t) + ". Számított idők az országok közepére, budapesti idő szerint.", "First: " + nm(a.z) + ", " + hh(a.t) + ". Last: " + nm(b.z) + ", " + hh(b.t) + ". Calculated for the centre of each country, in Budapest time.") });
    }
    const ok = D.hours.filter((h) => h.sum != null), sure = D.hours.every((h) => h.state === "full"), pk = ok.filter((h) => h.state === "full").sort((a, b) => b.sum - a.sum)[0];
    if (pk && pk.sum > 0) {
      const z = Object.keys(pk.by).sort((a, b) => pk.by[b] - pk.by[a])[0], sum = ok.reduce((s, h) => s + h.sum, 0);
      out.push({ id: "peak", title: t((sure ? "A naperőművek " : "A teljes órák közül ") + hh(pk.ms) + " és " + next(pk) + (sure ? " között adták a legtöbbet: " : " között volt a legtöbb naptermelés: ") + N(pk.sum / 1000, 1) + " GW", (sure ? "Solar plants peaked between " : "Of the complete hours, solar was highest between ") + hh(pk.ms) + " and " + next(pk) + (sure ? " at " : ": ") + N(pk.sum / 1000, 1) + " GW"),
        text: t("Ebből " + nm(z) + ": " + N(pk.by[z] / 1000, 1) + " GW. ", "Of this, " + nm(z) + ": " + N(pk.by[z] / 1000, 1) + " GW. ") + (sure ? t("Egész nap összesen " + N(sum / 1000) + " GWh.", "Total for the day: " + N(sum / 1000) + " GWh.") : t("Néhány órából hiányzik adat, ezért a valódi csúcs máskor is lehetett, és napi összeget nem írunk.", "Data are missing for some hours, so the true peak may have been at another time, and no daily total is given.")) });
      const eve = D.hours.filter((h) => h.price && h.ms > pk.ms && +hh(h.ms).slice(0, 2) >= 16).sort((a, b) => b.price.mid - a.price.mid)[0];
      if (pk.price && eve) {
        const more = D.zones.map((z2) => [z2, D.at(z2, pk), D.at(z2, eve)]).filter((x) => x[1] != null && x[2] != null), k = more.filter((x) => x[2] > x[1]).length;
        out.push({ id: "price", title: t("A középső ár " + hh(pk.ms) + "-kor " + N(pk.price.mid) + ", " + hh(eve.ms) + "-kor " + N(eve.price.mid) + " €/MWh volt", "The median price was " + N(pk.price.mid) + " €/MWh at " + hh(pk.ms) + " and " + N(eve.price.mid) + " €/MWh at " + hh(eve.ms)),
          text: t(more.length + " árzónából " + k + " volt este drágább. Az árat a fogyasztás és a többi erőmű is alakítja, nem csak a nap.", k + " of " + more.length + " zones were more expensive in the evening. Demand and other power plants shape the price too, not only the sun.") });
      }
    }
    const glue = (x) => x.replace(/ (?=(MW|GW|GWh|€\/MWh)(?![a-z]))/g, "\u00a0"); return out.map((x) => ({ id: x.id, title: glue(x.title), text: glue(x.text) }));
  }

  // ================================================================ felület
  const VB = { wide: [85, 136, 730, 532], narrow: [176, 136, 520, 532] }, STEP = 850, GRID = 8;
  const SKY = {                                                                 // a megvilágított térkép és az éjszaka színe
    d: { sea: [31, 58, 77], land: [104, 113, 92], none: [80, 88, 76], line: [24, 34, 42], night: [6, 9, 16], deep: 0.8, dusk: [232, 122, 52], hatch: [[72, 88, 85], [104, 113, 92]] },
    l: { sea: [214, 231, 240], land: [247, 240, 219], none: [226, 219, 200], line: [176, 184, 178], night: [22, 34, 66], deep: 0.72, dusk: [240, 128, 48], hatch: [[238, 232, 214], [203, 199, 186]] }
  };
  const rgb = (c, a) => (a == null ? "rgb(" + c.join(",") + ")" : "rgba(" + c.join(",") + "," + a + ")");

  function mount(doc) {
    const $ = (id) => doc.getElementById(id), sec = $("egy-nap"), esc = root.GF.esc, demo = new URLSearchParams(root.location.search).has("demo");
    const en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), N = (v, d) => EU.nf(v, d, en()), nm = (z) => EU.name(z, en()), dark = () => doc.documentElement.getAttribute("data-theme") !== "light";
    const still = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const st = { m: null, list: [], day: -1, D: null, k: 0, f: 0.5, run: 0, t0: 0, zone: "", scale: null, tip: null, failed: false };
    let P = null;                                                               // országok útvonalai, egyszer
    const paths = () => { if (P) return P; P = { by: {}, all: new Path2D(), far: new Path2D() }; Object.keys(M.ctx).forEach((z) => P.far.addPath(new Path2D(M.ctx[z]))); Object.keys(M.shapes).forEach((z) => { P.by[z] = new Path2D(M.shapes[z]); P.all.addPath(P.by[z]); }); return P; };

    // ---- egy térkép: állandó kép (országok), fölötte képkockánként csak a fény, a körök és a vonal
    function stage(id, still2, live) {
      const box = $(id), cv = doc.createElement("canvas"), tip = doc.createElement("div"), base = doc.createElement("canvas"), c = cv.getContext("2d"), b = base.getContext("2d"); let W = 0, HH = 0, dpr = 1, v = null, sig = "";
      cv.setAttribute("aria-hidden", "true"); tip.className = "eu-tip"; box.textContent = ""; box.append(cv, tip);
      const s = { box, tip, X: (x) => (x - v[0]) * s.k, Y: (y) => (y - v[1]) * s.k, k: 1, font: () => (W < 480 ? 11.5 : 12.5) };
      function size() {
        const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return false; if (w === W && h === HH) return true;
        W = w; HH = h; dpr = Math.min(2, root.devicePixelRatio || 1); [cv, base].forEach((x) => { x.width = Math.round(w * dpr); x.height = Math.round(h * dpr); });
        const f = w < 480 ? VB.narrow : VB.wide, k = Math.max(w / f[2], h / f[3]); v = [f[0] + f[2] / 2 - w / 2 / k, f[1] + f[3] / 2 - h / 2 / k]; s.k = k; s.v = v; s.W = w; s.H = h; sig = ""; return true;
      }
      const geo = (x) => { const k = s.k * dpr / 10; x.setTransform(k, 0, 0, k, -v[0] * s.k * dpr, -v[1] * s.k * dpr); x.lineJoin = "round"; x.lineWidth = 8 / s.k; };
      s.hatch = (x, a, bb) => { const p = doc.createElement("canvas"), g = p.getContext("2d"), q = 7 * dpr; p.width = p.height = q; g.fillStyle = a; g.fillRect(0, 0, q, q); g.strokeStyle = bb; g.lineWidth = 1.6 * dpr; g.beginPath(); [-1, 0, 1].forEach((o) => { g.moveTo(o * q, q); g.lineTo(o * q + q, 0); }); g.stroke(); const r = x.createPattern(p, "repeat"); if (r.setTransform) r.setTransform(new DOMMatrix().scale(10 / s.k / dpr)); return r; };
      s.draw = () => {
        if (!size()) return; const want = still2.key(); if (want !== sig) { sig = want; b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, base.width, base.height); geo(b); still2.paint(b, s); }
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(base, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0); live(c, s);
      };
      s.hit = (e) => { const r = box.getBoundingClientRect(), x = (e.clientX - r.left) / s.k + v[0], y = (e.clientY - r.top) / s.k + v[1]; c.setTransform(1, 0, 0, 1, 0, 0); const z = Object.keys(paths().by).find((q) => c.isPointInPath(paths().by[q], x * 10, y * 10)) || null; return { z, x: e.clientX - r.left, y: e.clientY - r.top }; };
      s.forget = () => { sig = ""; W = 0; }; return s;
    }
    const line = getLine();
    function getLine() {                                                        // a napkelte, napnyugta vonala; mindkét térképen ugyanaz
      return (c, s, ms, color, halo) => {
        const e = edge(ms), names = {}; c.lineCap = "round";
        [[halo, 4], [color, 1.6]].forEach((w) => { c.beginPath(); let on = false; e.forEach((p) => { if (!p) { on = false; return; } const x = s.X(p.at[0]), y = s.Y(p.at[1]); if (on) c.lineTo(x, y); else c.moveTo(x, y); on = true; }); c.strokeStyle = w[0]; c.lineWidth = w[1]; c.stroke(); });
        const y0 = s.H * 0.93; for (let k = 1; k < e.length; k++) { const a = e[k - 1], b = e[k]; if (!a || !b) continue; const ya = s.Y(a.at[1]), yb = s.Y(b.at[1]); if ((ya - y0) * (yb - y0) > 0 || ya === yb) continue; names[b.up ? "up" : "down"] = s.X(a.at[0]) + (s.X(b.at[0]) - s.X(a.at[0])) * (y0 - ya) / (yb - ya); }
        c.font = "600 " + s.font() + "px " + FONT; c.textBaseline = "middle"; c.lineJoin = "round";
        Object.keys(names).forEach((q) => { const txt = q === "up" ? t("napkelte", "sunrise") : t("napnyugta", "sunset"), w = c.measureText(txt).width, x = names[q] + 7; if (names[q] < 4 || x + w > s.W - 6) return; c.textAlign = "left"; c.strokeStyle = halo; c.lineWidth = 3.5; c.strokeText(txt, x, y0); c.fillStyle = color; c.fillText(txt, x, y0); });
      };
    }
    const FONT = root.getComputedStyle(doc.body).fontFamily || "sans-serif", now = () => (st.D ? st.D.hours[st.k].ms + st.f * H : 0);

    // ---- bal térkép: fény és naperőművek
    const veil = doc.createElement("canvas"), vc = veil.getContext("2d"); let gridOf = "", G = null, img = null;
    function light(s, ms) {                                                     // az éjszaka fátyla kis felbontáson számolva, simítva felnagyítva
      const w = Math.ceil(s.W / GRID) + 1, h = Math.ceil(s.H / GRID) + 1, key = [w, h, s.k].join();
      if (key !== gridOf) { gridOf = key; veil.width = w; veil.height = h; img = vc.createImageData(w, h); G = new Float32Array(w * h * 3); for (let y = 0, q = 0; y < h; y++) for (let x = 0; x < w; x++) { const g = unproject((x + 0.5) * GRID / s.k + s.v[0], (y + 0.5) * GRID / s.k + s.v[1]), la = g[0] * rad, lo = g[1] * rad; G[q++] = Math.sin(la); G[q++] = Math.cos(la) * Math.cos(lo); G[q++] = Math.cos(la) * Math.sin(lo); } }
      const S = sun(ms), a = Math.sin(S.d), b = Math.cos(S.d) * Math.cos(S.l * rad), d = Math.cos(S.d) * Math.sin(S.l * rad), K = SKY[dark() ? "d" : "l"], px = img.data;
      for (let q = 0, o = 0; o < px.length; q += 3, o += 4) {
        const e = Math.asin(Math.max(-1, Math.min(1, G[q] * a + G[q + 1] * b + G[q + 2] * d))) / rad, n = Math.max(0, Math.min(1, (1.5 - e) / 11)), sm = n * n * (3 - 2 * n), warm = Math.exp(-(e + 1) * (e + 1) / 14), al = Math.max(sm * K.deep, warm * 0.5), mix = al ? Math.min(1, warm * 0.75 * (1 - 0.35 * sm)) : 0;
        px[o] = K.night[0] + (K.dusk[0] - K.night[0]) * mix; px[o + 1] = K.night[1] + (K.dusk[1] - K.night[1]) * mix; px[o + 2] = K.night[2] + (K.dusk[2] - K.night[2]) * mix; px[o + 3] = 255 * al;
      }
      vc.putImageData(img, 0, 0);
    }
    function units(at) {                                                        // egy kör országonként; ahol a zónák külön közölnek, ott zónánként
      const h = at || (st.D && st.D.hours[st.k]), out = []; if (!h || h.i < 0) return out;
      EU.COUNTRIES.forEach((z) => {
        const own = st.m.g[z] && st.m.g[z].solar, part = own ? [] : (EU.SPLIT[z] || []).filter((q) => st.m.g[q] && st.m.g[q].solar && M.labels[q]);
        if (part.length) part.forEach((q) => { const v = st.m.g[q].solar[h.i]; if (num(v)) out.push({ z: q, v }); }); else if (z in h.by && CENTER[z]) out.push({ z: CENTER[z].z, v: h.by[z] });
      });
      return out.sort((a, b) => b.v - a.v);
    }
    const big = () => st.big || 1, radius = (v, s) => Math.sqrt(v / big()) * s.W * 0.075;
    const sunMap = stage("nnSunMap", {
      key: () => [st.day, st.D ? st.D.hours[st.k].miss.join() : "-", dark(), !!st.m].join("|"),
      paint(b, s) {
        const K = SKY[dark() ? "d" : "l"], p = paths(), has = {}; b.save(); b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = rgb(K.sea); b.fillRect(0, 0, 1e5, 1e5); b.restore();
        b.fillStyle = rgb(K.none); b.strokeStyle = rgb(K.line); b.fill(p.far); b.globalAlpha = 0.4; b.stroke(p.far); b.globalAlpha = 1;
        if (st.D) st.D.set.forEach((z) => { if (st.D.hours[st.k].miss.indexOf(z) < 0) has[z] = 1; });
        const hatch = s.hatch(b, rgb(K.hatch[0]), rgb(K.hatch[1]));
        Object.keys(p.by).forEach((z) => { b.fillStyle = !st.D || has[z] || has[EU.PARENT[z]] ? rgb(K.land) : hatch; b.fill(p.by[z]); }); b.stroke(p.all);
      }
    }, (c, s) => {
      if (!st.D) return; const ms = now(); light(s, ms); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(veil, 0, 0, veil.width * GRID, veil.height * GRID);
      line(c, s, ms, "rgba(255,226,178,.95)", "rgba(30,18,6,.35)");
      const put = []; units().forEach((u) => {
        const r = radius(u.v, s), x = s.X(M.labels[u.z][0]), y = s.Y(M.labels[u.z][1]); if (r < 1) return;
        c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = "rgba(255,196,46,.9)"; c.fill(); c.lineWidth = 1; c.strokeStyle = "rgba(70,40,0,.65)"; c.stroke(); put.push([u, x, y, r]);
      });
      c.font = "650 " + s.font() + "px " + FONT; c.textAlign = "center"; c.textBaseline = "middle"; const used = [];
      put.forEach((q) => { const txt = N(q[0].v / 1000, 1), w = c.measureText(txt).width, bx = [q[1] - w / 2, q[2] - 7, q[1] + w / 2, q[2] + 7]; if (q[3] * 2 < w + 5 || used.some((o) => bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1])) return; used.push(bx); c.fillStyle = "#241700"; c.fillText(txt, q[1], q[2] + 0.5); });
    });

    // ---- jobb térkép: másnapi ár, ugyanazzal a vonallal
    const priceMap = stage("nnPriceMap", {
      key: () => [st.day, st.k, dark(), !!st.m].join("|"),
      paint(b, s) {
        const p = paths(), q = root.getComputedStyle(s.box), css = (n) => q.getPropertyValue(n).trim(), hatch = s.hatch(b, css("--m-land"), css("--m-none")), i = st.D ? st.D.hours[st.k].i : -1;
        b.fillStyle = css("--m-land"); b.strokeStyle = css("--m-line"); b.globalAlpha = 0.45; b.fill(p.far); b.globalAlpha = 1; b.stroke(p.far);
        Object.keys(p.by).forEach((z) => { const v = i < 0 ? null : EU.price(st.m, z, i); b.fillStyle = v == null ? (st.D ? hatch : css("--m-land")) : EU.color("price", v, dark(), st.scale); b.fill(p.by[z]); }); b.stroke(p.all);
      }
    }, (c, s) => {
      if (!st.D) return; const i = st.D.hours[st.k].i, q = root.getComputedStyle(s.box); line(c, s, now(), q.getPropertyValue("--ink").trim(), q.getPropertyValue("--m-halo").trim());
      c.font = "650 " + s.font() + "px " + FONT; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; const used = []; if (i < 0) return;
      Object.keys(M.labels).map((z) => ({ z, l: M.labels[z], v: EU.price(st.m, z, i) })).filter((x) => x.v != null).sort((a, b) => (b.z === "HU") - (a.z === "HU") || b.l[2] - a.l[2]).forEach((x) => {
        const txt = N(x.v), w = c.measureText(txt).width, px = s.X(x.l[0]), py = s.Y(x.l[1]), bx = [px - w / 2 - 2, py - 7, px + w / 2 + 2, py + 7]; if (x.l[2] * s.k < 0.3 * w || used.some((o) => bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1])) return; used.push(bx);
        c.lineWidth = 2.5; c.strokeStyle = EU.color("price", x.v, dark(), st.scale); c.strokeText(txt, px, py + 0.5); c.fillStyle = EU.ink("price", x.v, dark(), st.scale); c.fillText(txt, px, py + 0.5);
      });
    });

    // ---- oszlopok: 24 óra egymás mellett; a hiányzó óra vonalkázott
    const rows = () => (st.zone ? pick(st.m, st.D, st.zone) : st.D.hours);
    const nice = (v) => { const p = Math.pow(10, Math.floor(Math.log10(v || 1))), q = v / p; return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 5 ? 5 : 10) * p; };
    function chart(id, kind) {
      const box = $(id), W = box.clientWidth; if (!W || !st.D) return; const R = rows(), n = R.length, Hh = 144, L = 40, top = 26, bot = Hh - 22, w = (W - L) / n, mw = kind === "sun", gw = mw && Math.max(...R.map((r) => r.sum || 0)) >= 1000;
      const V = R.map((r) => (mw ? (r.sum == null ? null : { lo: 0, hi: r.sum / (gw ? 1000 : 1) }) : r.price && { lo: r.price.n > 1 ? r.price.lo : Math.min(0, r.price.mid), hi: r.price.n > 1 ? r.price.hi : Math.max(0, r.price.mid), mid: r.price.mid })), got = V.filter(Boolean);
      const hi = Math.max(mw ? 0.001 : 10, ...got.map((x) => x.hi)), lo = Math.min(0, ...got.map((x) => x.lo)), step = nice((hi - lo) / 3), y0 = Math.floor(lo / step + 1e-9) * step, y1 = Math.ceil(hi / step - 1e-9) * step, y = (v) => bot - (v - y0) / (y1 - y0) * (bot - top), dg = step < 1 ? 1 : 0;
      let s = '<text x="0" y="11">' + (mw ? (gw ? "GW" : "MW") : "€/MWh") + "</text>"; for (let v = y0; v <= y1 + step / 2; v += step) s += '<line class="g' + (Math.abs(v) < step / 1e3 ? " z" : "") + '" x1="' + L + '" x2="' + W + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/><text x="' + (L - 7) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end">' + N(v, dg) + "</text>";
      R.forEach((r, k) => {
        const x = L + k * w, q = V[k], bad = mw ? r.state === "none" || r.state === "part" : !q; s += '<g data-k="' + k + '" data-s="' + (mw ? r.state : q ? "full" : "none") + '"' + (k === st.k ? ' class="on"' : "") + '><rect class="h" x="' + x.toFixed(1) + '" y="' + top + '" width="' + w.toFixed(1) + '" height="' + (bot - top) + '"/>';
        if (bad) s += '<rect class="m" x="' + (x + 1).toFixed(1) + '" y="' + top + '" width="' + (w - 2).toFixed(1) + '" height="' + (bot - top) + '" fill="url(#' + id + 'P)"/>';
        if (q) { const a = y(q.hi), b = y(q.lo); if (b - a > 0.4) s += '<rect class="b ' + kind + '" x="' + (x + 1).toFixed(1) + '" y="' + a.toFixed(1) + '" width="' + (w - 2).toFixed(1) + '" height="' + Math.max(1, b - a).toFixed(1) + '" rx="' + Math.min(2, w / 6).toFixed(1) + '"/>'; if (q.mid != null) s += '<line class="t" x1="' + (x + 1).toFixed(1) + '" x2="' + (x + w - 1).toFixed(1) + '" y1="' + y(q.mid).toFixed(1) + '" y2="' + y(q.mid).toFixed(1) + '"/>'; }
        s += "</g>";
      });
      R.forEach((r, k) => { const h = +EU.clock(r.ms).slice(0, 2); if (h % 6 === 0 && (!k || +EU.clock(R[k - 1].ms).slice(0, 2) !== h)) s += '<text x="' + (L + k * w).toFixed(1) + '" y="' + (Hh - 5) + '">' + h + ":00</text>"; });
      const what = mw ? t("Naperőművek termelése óránként", "Solar generation by hour") : t("Másnapi ár óránként", "Day-ahead price by hour");
      box.innerHTML = '<svg viewBox="0 0 ' + W + " " + Hh + '" width="' + W + '" height="' + Hh + '" role="img" aria-label="' + what + ", " + (mw ? (gw ? "GW" : "MW") : "€/MWh") + t(". Az értékek a lap alján táblázatban is olvashatók.", ". The values are also in the table at the bottom of the page.") + '"><defs><pattern id="' + id + 'P" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="p1" width="6" height="6"/><rect class="p2" width="2" height="6"/></pattern></defs>' + s + "</svg>";
      box.dataset.unit = mw ? (gw ? "GW" : "MW") : "€/MWh";
    }
    function mark() { ["nnSunBars", "nnPriceBars"].forEach((id) => [].forEach.call($(id).querySelectorAll("g[data-k]"), (g) => g.classList.toggle("on", +g.getAttribute("data-k") === st.k))); }
    function drag(id) {
      const box = $(id), set = (e) => { const b = box.getBoundingClientRect(), n = st.D.hours.length, k = Math.floor((e.clientX - b.left - 40) / ((b.width - 40) / n)); if (k >= 0 && k < n) { stop(); go(k); } }; let on = false;
      box.addEventListener("pointerdown", (e) => { if (!st.D) return; on = true; set(e); }); box.addEventListener("pointermove", (e) => { if (on && st.D) set(e); }); ["pointerup", "pointercancel", "pointerleave"].forEach((n) => box.addEventListener(n, () => { on = false; }));
    }

    // ---- fejlécek, óra, jelmagyarázat
    const hm = (h) => EU.clock(h.ms) + "–" + EU.clock(h.ms + H), names = (a) => (a.length > 4 ? a.slice(0, 3).map(nm).join(", ") + t(" és még ", " and ") + (a.length - 3) + t("", " more") : a.map(nm).join(", "));
    function heads() {
      const h = st.D && st.D.hours[st.k], r = h && (st.zone ? rows()[st.k] : h), none = '<span class="no">' + t("nincs adat", "no data") + "</span>", soon = '<span class="no">' + t("még nem jött adat", "no data yet") + "</span>";
      const mw = r && r.sum, dk = r && r.state === "dark";
      $("nnSunNum").innerHTML = !r ? "&nbsp;" : mw == null ? (r.state === "wait" ? soon : dk ? '<span class="no">' + t("éjszaka", "night") + "</span>" : none) : mw >= 1000 || !st.zone ? N(mw / 1000, 1) + " <small>GW</small>" : N(mw) + " <small>MW</small>";
      $("nnSunNote").textContent = !h ? "\u00a0" : (st.zone ? nm(st.zone) + ". " : h.state === "part" ? t("Hiányos összeg. ", "Incomplete total. ") : "") + t("Nappal van ", "Daylight in ") + h.lit + t(" országban a ", " of the ") + st.D.countries + t(" közül.", " countries.");
      const p = r && r.price; $("nnPriceNum").innerHTML = !r ? "&nbsp;" : p ? N(p.mid) + " <small>€/MWh</small>" : none;
      $("nnPriceNote").textContent = !h ? "\u00a0" : st.zone ? nm(st.zone) + (p && p.n > 1 ? t(": az árzónák középső ára, ", ": median of its zones, ") + N(p.lo) + "–" + N(p.hi) + "." : ".") : h.price ? t("Középső ár. Legolcsóbb: ", "Median price. Lowest: ") + EU.list(h.price.loZ, en()) + " (" + N(h.price.lo) + t("), legdrágább: ", "), highest: ") + EU.list(h.price.hiZ, en()) + " (" + N(h.price.hi) + ")." : t("Erre az órára nincs közölt ár.", "No published price for this hour.");
      const miss = h ? (h.state === "wait" ? t("Erre az órára még nem jött naperőművi adat.", "No solar data have arrived for this hour yet.") : h.miss.length ? t("Ebben az órában nincs naperőművi adat: ", "No solar data in this hour: ") + names(h.miss) + "." : "") + (h.price && h.pmiss.length ? t(" Nincs ár: ", " No price: ") + names(h.pmiss) + "." : "") : "";
      $("nnMiss").textContent = miss || "\u00a0"; $("nnMiss").classList.toggle("on", !!miss.trim());
    }
    const play = $("nnPlay"), btn = play.querySelector("button"), range = play.querySelector("input"), out = play.querySelector("output");
    function ctl() {
      const on = !!st.D; play.classList.toggle("off", !on); btn.disabled = range.disabled = !on; range.setAttribute("aria-label", t("Óra", "Hour")); btn.classList.toggle("run", !!st.run); btn.setAttribute("aria-label", st.run ? t("Lejátszás megállítása", "Pause playback") : t("A nap 24 órájának lejátszása", "Play the 24 hours of the day"));
      if (on) { range.max = st.D.hours.length - 1; range.value = st.k; out.innerHTML = "<small>" + short(st.day) + "</small> " + hm(st.D.hours[st.k]); range.setAttribute("aria-valuetext", dayName(st.day) + ", " + hm(st.D.hours[st.k])); }
    }
    function legend() {
      const s = st.scale, W = $("nnSunMap").clientWidth || 560, grad = [0, 0.25, 0.5, 0.75, 1].map((x) => rgb(EU.mix("price", x, dark()))).join(","), unit = (v) => { const p = Math.pow(10, Math.floor(Math.log10(v))); return (v / p >= 5 ? 5 : v / p >= 2 ? 2 : 1) * p; }, a = unit(big() / 11), dot = (v) => { const d = 2 * Math.sqrt(v / big()) * W * 0.075; return '<span class="d"><i style="width:' + d.toFixed(1) + "px;height:" + d.toFixed(1) + 'px"></i>' + (v >= 1000 ? N(v / 1000) + " GW" : N(v) + " MW") + "</span>"; };
      $("nnSunKey").innerHTML = (st.D ? dot(a) : "") + '<span><i class="s h"></i>' + t("nincs naperőművi adat", "no solar data") + '</span><span class="gq gq-measured"><span class="sw" aria-hidden="true"></span>' + t("MÉRT", "MEASURED") + '</span><span class="gq gq-calculated"><span class="sw" aria-hidden="true"></span>' + t("NAPÁLLÁS: SZÁMÍTOTT", "SUN POSITION: CALCULATED") + "</span>";
      $("nnPriceKey").innerHTML = s ? "<span>" + (s.min < s.lo ? "≤ " : "") + N(s.lo) + '</span><i class="r" style="background:linear-gradient(90deg,' + grad + ')"></i><span>' + (s.max > s.hi ? "≥ " : "") + N(s.hi) + ' €/MWh</span><span><i class="s h"></i>' + t("nincs ár", "no price") + "</span>" : "";
      $("nnBarsKey").textContent = st.zone && (!st.D || !(EU.SPLIT[st.zone] || []).length) ? t("Vonalkázott oszlop: abban az órában nincs adat. Kattints egy oszlopra, és a térképek arra az órára állnak.", "Hatched column: no data for that hour. Click a column to set both maps to that hour.") : t("Az ár oszlopa a legolcsóbb és a legdrágább árzóna közötti sáv, benne a középső ár. Vonalkázott oszlop: abban az órában nincs, vagy hiányos az adat. Kattints egy oszlopra, és a térképek arra az órára állnak.", "The price column is the band between the cheapest and the most expensive zone, with the median inside. Hatched column: data for that hour are missing or incomplete. Click a column to set both maps to that hour.");
    }
    const dayName = (k) => { const ms = st.list[k].ms[12] || st.list[k].ms[0]; return new Date(ms).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "long", day: "numeric", weekday: "long", timeZone: "Europe/Budapest" }); };
    const short = (k) => new Date(st.list[k].ms[12] || st.list[k].ms[0]).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "short", day: "numeric", timeZone: "Europe/Budapest" });
    function chips() {
      $("nnDays").innerHTML = st.list.map((d, k) => '<button type="button" data-k="' + k + '" aria-pressed="' + (k === st.day) + '" aria-label="' + esc(dayName(k)) + '">' + esc(short(k)) + "</button>").join(""); $("nnDays").setAttribute("aria-label", t("Melyik nap", "Which day"));
      const sel = $("nnZone"), all = st.D ? Array.from(new Set(st.D.set.concat(st.D.zones.map((z) => EU.PARENT[z] || z)))).filter((z) => EU.COUNTRIES.indexOf(z) >= 0).sort((a, b) => nm(a).localeCompare(nm(b), en() ? "en" : "hu")) : []; if (st.zone && all.indexOf(st.zone) < 0) st.zone = "";
      sel.innerHTML = '<option value="">' + t("Egész Európa", "All of Europe") + "</option>" + all.map((z) => '<option value="' + z + '"' + (z === st.zone ? " selected" : "") + ">" + esc(nm(z)) + "</option>").join(""); sel.setAttribute("aria-label", t("Az oszlopok országa", "Country shown in the columns"));
    }
    function text() { $("nnOdd").innerHTML = st.D ? findings(st.D, en()).map((x) => '<li data-r="' + x.id + '"><b>' + esc(x.title) + "</b><p>" + esc(x.text) + "</p></li>").join("") : "<li><p>" + (st.failed ? t("Az adatok most nem érhetők el.", "Data are not available right now.") : t("Az adatok betöltése…", "Loading data…")) + "</p></li>"; }
    function table() {
      if (!$("nnTab").open || !st.D) return; const c = (v, d) => (v == null ? '<td class="no">' + t("nincs", "none") + "</td>" : "<td>" + N(v, d) + "</td>");
      $("nnTabBody").innerHTML = '<table><thead><tr><th scope="col">' + t("Óra", "Hour") + "</th>" + [[t("Naperőművek", "Solar plants"), "MW"], [t("Középső ár", "Median price"), "€/MWh"], [t("Legolcsóbb", "Lowest"), "€/MWh"], [t("Legdrágább", "Highest"), "€/MWh"]].map((x) => '<th scope="col">' + x[0] + "<small>" + x[1] + "</small></th>").join("") + '<th scope="col" class="l">' + t("Hiányzó naperőművi adat", "Missing solar data") + "</th></tr></thead><tbody>" +
        rows().map((r, k) => { const p = r.price, h = st.D.hours[k]; return '<tr><th scope="row">' + hm(r) + "</th>" + c(r.sum) + c(p && p.mid) + c(p && p.lo) + c(p && p.hi) + '<td class="l">' + (h.state === "wait" ? t("még nem jött meg", "not yet available") : h.miss.map(nm).join(", ") || "–") + "</td></tr>"; }).join("") + "</tbody></table>";
    }

    // ---- óra, nap, lejátszás
    const maps = () => { sunMap.draw(); priceMap.draw(); };
    function bars() { chart("nnSunBars", "sun"); chart("nnPriceBars", "price"); }
    function go(k, f) { const was = st.k; st.k = k; st.f = f == null ? 0.5 : f; maps(); if (k !== was || f == null) { heads(); ctl(); mark(); hideTip(); } }
    function open(k) {
      const keep = st.D ? st.k : null; st.day = k; st.D = build(st.m, st.list[k]); st.D.at = (z, h) => (h.i < 0 ? null : EU.price(st.m, z, h.i));
      st.scale = EU.priceScale(Object.assign({}, st.m, { from: Math.max(0, st.D.hours[0].i), to: Math.max(...st.D.hours.map((h) => h.i)) }));
      st.k = keep == null ? dawn(st.D) : Math.min(keep, st.D.hours.length - 1); st.f = 0.5;
      chips(); all();
    }
    function all() { heads(); ctl(); legend(); bars(); maps(); text(); table(); }
    function stop() { if (!st.run) return; root.cancelAnimationFrame(st.run); st.run = 0; st.f = 0.5; maps(); ctl(); }
    function start() {
      const n = st.D.hours.length; let from = st.k >= n - 1 || !st.played ? 0 : st.k; st.played = true; st.t0 = root.performance.now(); let prev = 0;
      const tick = (ms) => {
        if (!st.run) return; const x = from + (ms - st.t0) / STEP; if (x >= n) { st.k = n - 1; st.run = 1; stop(); heads(); mark(); return; }
        st.run = root.requestAnimationFrame(tick); const k = Math.max(0, Math.floor(x)); if (ms - prev < 30 && k === st.k) return; prev = ms; if (still && k === st.k && st.f === 0.5) return; go(k, still ? 0.5 : Math.max(0, x - k));
      };
      st.k = from; st.run = root.requestAnimationFrame(tick); heads(); mark(); ctl();
    }
    btn.addEventListener("click", () => { if (!st.D) return; if (st.run) stop(); else start(); });
    range.addEventListener("input", () => { stop(); go(+range.value); });
    $("nnDays").addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) { stop(); open(+b.getAttribute("data-k")); } });
    $("nnZone").addEventListener("change", (e) => { st.zone = e.target.value; heads(); legend(); bars(); table(); });
    $("nnSeg").addEventListener("click", (e) => { const b = e.target.closest("[data-map]"); if (!b) return; $("nnFigs").setAttribute("data-map", b.getAttribute("data-map")); seg(); legend(); maps(); });
    function seg() { const on = $("nnFigs").getAttribute("data-map"); [].forEach.call($("nnSeg").children, (b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-map") === on))); }
    $("nnTab").addEventListener("toggle", table); drag("nnSunBars"); drag("nnPriceBars");

    // ---- rámutatás, koppintás: az ország mindkét értéke; koppintásra az oszlopok is arra az országra váltanak
    function hideTip() { [sunMap, priceMap].forEach((s) => { s.tip.className = "eu-tip"; }); }
    function showTip(s, h) {
      const c = EU.PARENT[h.z] || h.z, i = st.D.hours[st.k].i, zone = st.m.g[h.z] && st.m.g[h.z].solar ? h.z : c, v = solar(st.m, zone, i), p = i < 0 ? null : EU.price(st.m, h.z, i), none = "<small>" + t("nincs adat", "no data") + "</small>";
      s.tip.innerHTML = "<b>" + esc(nm(h.z)) + "</b><dl><dt>" + t("Naperőművek", "Solar plants") + "</dt><dd>" + (v == null ? none : N(v) + " MW") + "</dd><dt>" + t("Másnapi ár", "Day-ahead price") + "</dt><dd>" + (p == null ? none : N(p) + " €/MWh") + "</dd></dl>";
      s.tip.className = "eu-tip on"; const w = s.tip.offsetWidth, hh = s.tip.offsetHeight; s.tip.style.left = Math.min(Math.max(6, h.x + 14), s.W - w - 6) + "px"; s.tip.style.top = Math.max(4, h.y - hh - 12 < 4 ? h.y + 16 : h.y - hh - 12) + "px";
    }
    [sunMap, priceMap].forEach((s) => {
      s.box.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || !st.D || st.run) return; const h = s.hit(e); if (h.z) showTip(s, h); else hideTip(); }); s.box.addEventListener("pointerleave", hideTip);
      s.box.addEventListener("click", (e) => { if (!st.D) return; const h = s.hit(e); stop(); hideTip(); if (!h.z) return; const c = EU.PARENT[h.z] || h.z; showTip(s, h); if ([].some.call($("nnZone").options, (o) => o.value === c)) { $("nnZone").value = c; $("nnZone").dispatchEvent(new Event("change")); } });
    });

    // ---- indulás
    seg(); all(); chips();
    const get = (f) => root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null);
    Promise.all([get("countries.json"), get("europe.json"), get("engineer.json")]).then((a) => {
      st.m = EU.model(a[0], a[1], a[2]); st.list = st.m.ts.length ? days(st.m).slice(-3) : []; if (!st.list.length) { st.failed = true; $("nnSunNote").textContent = t("Az adatok most nem érhetők el.", "Data are not available right now."); text(); } else { st.big = Math.max(1, ...st.list.map((d) => build(st.m, d).hours).reduce((a, b) => a.concat(b), []).map((h) => (units(h)[0] || { v: 0 }).v)); open(first(st.list, st.m)); } sec.setAttribute("data-ready", "1");
    });
    doc.addEventListener("gf-language", () => { chips(); all(); });
    doc.addEventListener("gf-theme", () => { sunMap.forget(); priceMap.forget(); legend(); maps(); });
    let w = 0; const resize = () => { if ($("nnFigs").clientWidth === w) return; w = $("nnFigs").clientWidth; bars(); legend(); maps(); };
    if (root.ResizeObserver) new ResizeObserver(resize).observe($("nnFigs")); else root.addEventListener("resize", resize);
    if (root.IntersectionObserver) new IntersectionObserver((es) => { if (!es[es.length - 1].isIntersecting) stop(); }, { threshold: 0 }).observe($("nnFigs"));
    doc.addEventListener("visibilitychange", () => { if (doc.hidden) stop(); });
  }
  return { sun, elev, unproject, rise, edge, isDark, dayOf, solar, days, build, pick, first, dawn, findings, CENTER, mount };
});
