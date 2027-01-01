/* EuroPhase – európai földgáz (E46): mennyi gáz van a tárolókban, mennyi LNG érkezik hajón, és mennyi gáz ég el az erőművekben.
   Térkép: az ország területének annyi része telik meg, ahány százalékon a tárolói állnak (a szint a terület szerint számított, nem a magasság szerint);
   a szaggatott vonal az egy évvel korábbi szint. A kék körök az LNG-terminálokról a hálózatba adott napi mennyiség országonként; a helyük jelképes.
   Adat: gas.json (GIE AGSI+ és ALSI, naponta), countries.json (termelés). Hiányzó nap és ország: vonalkázott, sosem nulla. Global: GFEuGaz. */
(function (root, make) {
  const api = make(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GFEuGaz = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";
  const EU = root.GFEuropa || (typeof require === "function" ? require("./gfeuropa.js") : null), M = root.GFEuMap || (typeof require === "function" ? require("./gfeumap.js") : null);
  const num = (v) => typeof v === "number" && isFinite(v), DAY = 864e5, ms = (s) => Date.parse(s + "T00:00:00Z"), iso = (t) => new Date(t).toISOString().slice(0, 10);
  // a gázadatok országkódja -> a térkép és a névlista kódja
  const MAPZ = { DE: "DE_LU" }, onMap = (z) => MAPZ[z] || z, zones = (z) => (EU.SPLIT[onMap(z)] || [onMap(z)]).filter((q) => M.shapes[q]);
  // Németország a gázban önálló: a villamos árzóna neve (Németország–Luxemburg) itt félrevezetne
  const OWN = { EU: ["Európai Unió", "European Union"], DE: ["Németország", "Germany"] }, name = (z, en) => (OWN[z] ? OWN[z][en ? 1 : 0] : EU.name(onMap(z), en));
  // az LNG-jelek helye a tengeren, az ország partja előtt (szélesség, hosszúság): jelképes, mert az adat országos összeg
  const SEA = { ES: [39.2, 1.2], PT: [36.7, -9.7], FR: [46.6, -3.6], BE: [50.6, 0.2], NL: [53.2, 3.4], DE: [55.1, 6.9], PL: [55.1, 16.2], LT: [55.9, 19.6], FI: [59.6, 24.2], IT: [41.2, 10.9], HR: [43.9, 14.0], GR: [36.8, 24.2] };

  // ================================================================ számítás
  /** Az ország területének eloszlása alulról felfelé: hány százalék terület van egy adott vonal alatt. A d: a térkép útvonalai (egész számok, tizedes nélkül). */
  function profile(list, rows) {
    const edges = [], n = rows || 200, box = [Infinity, Infinity, -Infinity, -Infinity];
    list.forEach((d) => d.split("M").filter(Boolean).forEach((r) => {
      const rel = /[a-z]/.test(r.replace(/z/gi, "")), a = (r.match(/-?\d+\.?\d*/g) || []).map(Number), pts = []; let x = 0, y = 0;
      for (let k = 0; k + 1 < a.length; k += 2) { if (rel && k) { x += a[k]; y += a[k + 1]; } else { x = a[k]; y = a[k + 1]; } pts.push([x, y]); box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }
      pts.forEach((p, k) => edges.push([p, pts[(k + 1) % pts.length]]));
    }));
    const h = (box[3] - box[1]) / n, at = Array.from({ length: n }, () => []);
    edges.forEach(([a, b]) => { if (a[1] === b[1]) return; const lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]); for (let k = Math.max(0, Math.ceil((lo - box[1]) / h - 0.5)); k < n; k++) { const y = box[1] + (k + 0.5) * h; if (y >= hi) break; at[k].push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); } });
    const w = at.map((x) => { x.sort((p, q) => p - q); let s = 0; for (let k = 0; k + 1 < x.length; k += 2) s += x[k + 1] - x[k]; return s; }), all = w.reduce((s, v) => s + v, 0);
    const cum = [0]; for (let k = n - 1; k >= 0; k--) cum.push(cum[cum.length - 1] + w[k] / all);
    return { box, h, cum, area: all * h };
  }
  /** Melyik magasságban legyen a szint, hogy alatta a terület q hányada (0–1) legyen. */
  function level(p, q) {
    const v = Math.max(0, Math.min(1, q)); let k = 1; while (k < p.cum.length - 1 && p.cum[k] < v) k++;
    const a = p.cum[k - 1], b = p.cum[k]; return p.box[3] - (k - 1 + (b > a ? (v - a) / (b - a) : 0)) * p.h;
  }
  const yearAgo = (s, k) => { const y = +s.slice(0, 4) - (k || 1), md = s.slice(5); return y + "-" + (md === "02-29" ? "02-28" : md); };
  const gasYear = (s) => (+s.slice(5, 7) >= 10 ? +s.slice(0, 4) : +s.slice(0, 4) - 1), gyName = (y) => y + "/" + String(y + 1).slice(2);

  function model(G) {
    const A = G && G.agsi, L = G && G.lng; if (!A || !A.dates || !A.dates.length || !A.series || !A.series.EU) return null;
    const dates = A.dates, at = {}; dates.forEach((d, i) => { at[d] = i; });
    const same = L && L.dates && L.dates.length, lat = {}; if (same) L.dates.forEach((d, i) => { lat[d] = i; });
    const full = (z, i) => { const s = A.series[z], v = s && s.full ? s.full[i] : null; return num(v) ? v : null; }, twh = (z, i) => { const s = A.series[z], v = s && s.gis ? s.gis[i] : null; return num(v) ? v : null; };
    const cap = (z, i) => { const s = A.series[z], v = s && s.wgv; const q = Array.isArray(v) ? v[i] : v; return num(q) && q > 0 ? q : null; };
    /** A tárolók napi egyenlege, GWh: pozitív, ha gáz jön ki. A közölt ki- és betárolásból; ahol az nincs, a készlet napi változásából. */
    const net = (z, i) => { const s = A.series[z]; if (!s) return null; if (s.wdr && s.inj && num(s.wdr[i]) && num(s.inj[i])) return { v: s.wdr[i] - s.inj[i], made: false }; const a = i > 0 ? twh(z, i - 1) : null, b = twh(z, i); return a == null || b == null ? null : { v: (a - b) * 1000, made: true }; };
    const lng = (z, i) => { const s = L && L.series && L.series[z], k = same ? lat[dates[i]] : null, v = s && s.send && k != null ? s.send[k] : null; return num(v) ? v : null; };
    const some = (z) => A.series[z].full && A.series[z].full.some(num), list = Object.keys(A.series).filter((z) => z !== "EU" && some(z) && zones(z).length);
    const lngs = Object.keys((L && L.series) || {}).filter((z) => z !== "EU" && L.series[z].send && L.series[z].send.some(num));
    let n = dates.length - 1; while (n > 0 && full("EU", n) == null) n--;
    const ago = (i, k) => { const q = at[yearAgo(dates[i], k)]; return q == null ? -1 : q; };
    return { G, dates, at, n, list, lngs, full, twh, cap, net, lng, ago, vals: (z) => A.series[z].full, L: same ? L : null };
  }
  /** Gázévenként (október 1. – szeptember 30.) egy sor: 365 nap, a hiányzó nap null; a legalacsonyabb pont is. */
  function seasons(m, z) {
    const by = {}; m.dates.forEach((d, i) => { const y = gasYear(d), k = Math.round((ms(d) - ms(y + "-10-01")) / DAY); (by[y] = by[y] || { y, name: gyName(y), v: Array(366).fill(null), i: Array(366).fill(-1) }).v[k] = m.full(z, i); by[y].i[k] = i; });
    return Object.keys(by).map((y) => { const s = by[y]; let low = null; s.v.forEach((v, k) => { if (v != null && k > 60 && k < 300 && (!low || v < low.v)) low = { v, k }; }); s.low = low; s.done = s.i[300] >= 0; return s; }).filter((s) => s.v.some((v) => v != null));
  }
  /** LNG havonta: a napi beszállítás átlaga országonként, GWh/nap. Csak az a hónap teljes, amelynek minden napja megvan az EU-összegben. */
  function months(m, top) {
    if (!m.L) return null; const S = m.L.series, D = m.L.dates, by = {}, sum = {};
    D.forEach((d, i) => { const q = by[d.slice(0, 7)] = by[d.slice(0, 7)] || { m: d.slice(0, 7), n: 0, eu: 0, e: 0, z: {} }; q.n++; if (S.EU && num(S.EU.send[i])) { q.eu += S.EU.send[i]; q.e++; } m.lngs.forEach((z) => { const v = S[z].send[i]; if (num(v)) { const c = q.z[z] = q.z[z] || { s: 0, n: 0 }; c.s += v; c.n++; sum[z] = (sum[z] || 0) + v; } }); });
    const order = Object.keys(sum).sort((a, b) => sum[b] - sum[a]), own = order.slice(0, top || 5);
    const list = Object.keys(by).sort().map((k) => { const q = by[k], days = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5), 0)).getUTCDate(), eu = q.e ? q.eu / q.e : null, v = own.map((z) => (q.z[z] ? q.z[z].s / q.n : null)); return { m: k, whole: q.e === days, eu, v, rest: eu == null ? null : Math.max(0, eu - v.reduce((s, x) => s + (x || 0), 0)) }; });
    return { own, list };
  }
  /** A földgáz részaránya a termelésben, az elmúlt 24 óra átlaga országonként. */
  function burn(e) {
    if (!e || !e.ts || !e.ts.length) return []; const out = [];
    EU.COUNTRIES.forEach((z) => { let g = 0, a = 0, k = 0; for (let i = e.from; i <= e.to; i++) { const all = EU.gen(e, z, i), gas = EU.part(e, z, i, ["gas"]); if (all == null || gas == null) continue; g += gas; a += all; k++; } if (k >= 18 && a > 0) out.push({ z, v: 100 * g / a, mw: g / k }); });
    return out.sort((x, y) => y.v - x.v);
  }
  /** A nap két-három mondata a teljes EU-ról. */
  function facts(m, i, en) {
    const t = (hu, e) => (en ? e : hu), N = (v, d) => EU.nf(v, d, en), out = [], a = m.full("EU", i), q = m.ago(i), b = q >= 0 ? m.full("EU", q) : null; if (a == null) return out;
    if (b != null) { const d = a - b; out.push({ id: "eu", title: Math.abs(d) < 0.5 ? t("Az EU tárolói ugyanott állnak, mint egy éve", "EU storage stands where it did a year ago") : t("Az EU tárolói " + N(Math.abs(d), 1) + " százalékponttal " + (d < 0 ? "üresebbek" : "teltebbek") + ", mint egy éve", "EU storage is " + N(Math.abs(d), 1) + " percentage points " + (d < 0 ? "lower" : "higher") + " than a year ago"), text: t("Most " + N(a, 1) + " %, egy éve " + N(b, 1) + " % volt.", "Now " + N(a, 1) + "%; a year ago " + N(b, 1) + "%.") }); }
    const r = m.list.filter((z) => z !== "UA").map((z) => ({ z, v: m.full(z, i) })).filter((x) => x.v != null).sort((x, y) => y.v - x.v);
    if (r.length > 1) { const h = r[0], l = r[r.length - 1]; out.push({ id: "range", title: t("A legteltebb: ", "The fullest: ") + name(h.z, en) + ", " + N(h.v) + (en ? "%" : " %"), text: t("A legüresebb: " + name(l.z) + ", " + N(l.v) + " %. A " + r.length + " uniós ország közül, amelynek adatát gyűjtjük.", "The emptiest: " + name(l.z, 1) + ", " + N(l.v) + "%. Among the " + r.length + " EU countries we collect data for.") }); }
    const x = m.lng("EU", i), y = q >= 0 ? m.lng("EU", q) : null; if (x != null && y) { const d = 100 * (x - y) / y; out.push({ id: "lng", title: t("Hajón " + N(Math.abs(d)) + " százalékkal " + (d < 0 ? "kevesebb" : "több") + " gáz érkezik, mint egy éve", N(Math.abs(d)) + "% " + (d < 0 ? "less" : "more") + " gas arrives by ship than a year ago"), text: t("Az LNG-terminálok " + N(x) + " GWh-t adtak a hálózatba ezen a napon, egy éve " + N(y) + " GWh-t.", "LNG terminals fed " + N(x) + " GWh into the grid that day; a year ago " + N(y) + " GWh.") }); }
    const glue = (s) => s.replace(/ (?=(GWh|TWh|%)(?![a-z]))/g, "\u00a0"); return out.map((f) => ({ id: f.id, title: glue(f.title), text: glue(f.text) }));
  }

  // ================================================================ térkép
  const VB = { wide: [205, 300, 552, 372], narrow: [232, 300, 494, 376] };
  /** Rajzolt térkép egy dobozban. o: {m, en(), still, pick(z)}; vissza: draw(i, z), resize(). A hullámzás és az LNG futó jele szemléltetés, a szint és a kör mérete adat. */
  function chart(box, o) {
    const doc = box.ownerDocument, m = o.m, cv = doc.createElement("canvas"), base = doc.createElement("canvas"), tip = doc.createElement("div"), c = cv.getContext("2d"), b = base.getContext("2d");
    cv.setAttribute("aria-hidden", "true"); tip.className = "eu-tip"; box.textContent = ""; box.append(cv, tip);
    const P = {}, prof = {}, far = new Path2D(), every = new Path2D(); Object.keys(M.ctx).forEach((z) => far.addPath(new Path2D(M.ctx[z]))); Object.keys(M.shapes).forEach((z) => every.addPath(new Path2D(M.shapes[z])));
    m.list.forEach((z) => { P[z] = new Path2D(); zones(z).forEach((q) => P[z].addPath(new Path2D(M.shapes[q]))); prof[z] = profile(zones(z).map((q) => M.shapes[q])); });
    const top = Math.max(1, ...m.lngs.map((z) => { let q = 0; for (let i = 0; i <= m.n; i++) q = Math.max(q, m.lng(z, i) || 0); return q; }));
    const FONT = root.getComputedStyle(doc.body).fontFamily || "sans-serif", N = (v, d) => EU.nf(v, d, o.en());
    let W = 0, H = 0, dpr = 1, k = 1, v = VB.wide, sig = "", C = {}, now = m.n, sel = "", clock = 0, raf = 0, on = false, prev = 0;
    const X = (x) => (x - v[0]) * k, Y = (y) => (y - v[1]) * k, geo = (x) => { const s = k * dpr / 10; x.setTransform(s, 0, 0, s, -v[0] * k * dpr, -v[1] * k * dpr); x.lineJoin = "round"; };
    function colors() { const q = root.getComputedStyle(box); ["land", "line", "none", "sea", "halo"].forEach((n) => { C[n] = q.getPropertyValue("--m-" + n).trim(); }); ["gas", "gas2", "lng", "ago", "on"].forEach((n) => { C[n] = q.getPropertyValue("--eg-" + n).trim(); }); C.ink = q.getPropertyValue("--ink").trim(); }
    function size() {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return false; if (w === W && h === H) return true;
      W = w; H = h; dpr = Math.min(2, root.devicePixelRatio || 1); [cv, base].forEach((x) => { x.width = Math.round(w * dpr); x.height = Math.round(h * dpr); });
      const f = w < 700 ? VB.narrow : VB.wide; k = Math.max(w / f[2], h / f[3]); v = [f[0] + f[2] / 2 - w / 2 / k, f[1] + f[3] / 2 - h / 2 / k]; sig = ""; return true;
    }
    function hatch(x) { const p = doc.createElement("canvas"), g = p.getContext("2d"), q = 7 * dpr; p.width = p.height = q; g.fillStyle = C.land; g.fillRect(0, 0, q, q); g.strokeStyle = C.none; g.lineWidth = 1.6 * dpr; g.beginPath(); [-1, 0, 1].forEach((e) => { g.moveTo(e * q, q); g.lineTo(e * q + q, 0); }); g.stroke(); const r = x.createPattern(p, "repeat"), a = x.getTransform(); r.setTransform(new root.DOMMatrix([a.a, a.b, a.c, a.d, a.e, a.f]).inverse()); return r; }
    function ground(i) {
      const gap = m.list.filter((z) => m.full(z, i) == null).join(), want = [gap, W, H, C.land].join("|"); if (want === sig) return; sig = want;
      b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = C.sea; b.fillRect(0, 0, base.width, base.height); geo(b); b.lineWidth = 8 / k;
      b.fillStyle = C.land; b.strokeStyle = C.line; b.globalAlpha = 0.45; b.fill(far); b.globalAlpha = 1; b.stroke(far); const pat = hatch(b);
      b.fillStyle = pat; b.fill(every); b.fillStyle = C.land; m.list.forEach((z) => { if (m.full(z, i) != null) b.fill(P[z]); }); b.stroke(every);
    }
    function wave(z, y, t, amp, shift) { const q = prof[z].box, L = 260 / Math.sqrt(k), s = 13; c.beginPath(); c.moveTo(q[0], q[3] + 20); for (let x = q[0]; x <= q[2] + s; x += s) c.lineTo(x, y + amp * Math.sin(x / L * 6.283 + t + shift) + 0.5 * amp * Math.sin(x / L * 11 - t * 1.4 + shift)); c.lineTo(q[2] + s, q[3] + 20); c.closePath(); }
    function paint() {
      if (!size()) return; if (!C.land) colors(); const i = now, t = clock; ground(i);
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(base, 0, 0); const q = m.ago(i), amp = o.still ? 0 : 24 / k;
      m.list.forEach((z, n) => {
        const f = m.full(z, i); if (f == null) return; const y = level(prof[z], f / 100), w = q >= 0 ? m.full(z, q) : null;
        geo(c); c.save(); c.clip(P[z]); c.fillStyle = C.gas2; wave(z, y, t * 0.9, amp * 1.2, n + 2.2); c.fill(); c.fillStyle = C.gas; wave(z, y + 0.4 * amp, t * 1.3, amp, n); c.fill();
        if (w != null) { const h = level(prof[z], w / 100); c.setLineDash([60 / k, 42 / k]); c.lineWidth = 17 / k; c.strokeStyle = C.ago; c.beginPath(); c.moveTo(prof[z].box[0], h); c.lineTo(prof[z].box[2], h); c.stroke(); c.setLineDash([]); }
        c.restore();
      });
      geo(c); c.lineWidth = 8 / k; c.strokeStyle = C.line; m.list.forEach((z) => c.stroke(P[z])); if (sel && P[sel]) { c.lineWidth = 22 / k; c.strokeStyle = C.ink; c.stroke(P[sel]); }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); ships(i, t); labels(i);
    }
    const radius = (g) => Math.sqrt(g / top) * Math.max(15, Math.min(30, W * 0.032));
    function ships(i, t) {
      m.lngs.forEach((z) => {
        const g = m.lng(z, i); if (!g || !SEA[z]) return; const p = EU.project(SEA[z][0], SEA[z][1]), l = M.labels[EU.CENTER[onMap(z)] ? EU.CENTER[onMap(z)].z : onMap(z)], x = X(p[0]), y = Y(p[1]), r = radius(g); if (!l || x < -r || y < -r || x > W + r) return;
        const dx = X(l[0]) - x, dy = Y(l[1]) - y, d = Math.hypot(dx, dy) || 1, to = Math.min(d - 14, r + 34 * Math.max(0.7, W / 900)), ux = dx / d, uy = dy / d;
        c.strokeStyle = C.lng; c.lineCap = "round"; c.lineWidth = Math.max(2, r * 0.24); c.setLineDash([1, c.lineWidth * 2.4]); c.lineDashOffset = -t * 9; c.beginPath(); c.moveTo(x + ux * r, y + uy * r); c.lineTo(x + ux * to, y + uy * to); c.stroke(); c.setLineDash([]); c.lineCap = "butt";
        c.beginPath(); c.arc(x, y, Math.max(2, r), 0, 6.2832); c.fillStyle = C.lng; c.fill(); c.lineWidth = 1.5; c.strokeStyle = C.halo; c.stroke();
        if (r > 15) { c.font = "650 11.5px " + FONT; c.textAlign = "center"; c.textBaseline = "middle"; const s = N(g); if (c.measureText(s).width < 2 * r - 4) { c.fillStyle = C.on; c.fillText(s, x, y + 0.5); } }
      });
    }
    function labels(i) {
      c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; const used = [];
      m.list.map((z) => ({ z, l: M.labels[(EU.CENTER[onMap(z)] || { z: onMap(z) }).z], f: m.full(z, i) })).filter((x) => x.l && x.f != null).sort((a, e) => (e.z === sel) - (a.z === sel) || e.l[2] - a.l[2]).forEach((x) => {
        const size = Math.max(12, Math.min(19, x.l[2] * k * 0.62)), s = N(x.f), px = X(x.l[0]), py = Y(x.l[1]); c.font = "700 " + size.toFixed(1) + "px " + FONT; const w = c.measureText(s).width, bx = [px - w / 2 - 2, py - size * 0.6, px + w / 2 + 2, py + size * 0.6];
        if (x.l[2] * k * 1.7 < w * 0.72 || used.some((u) => bx[0] < u[2] && bx[2] > u[0] && bx[1] < u[3] && bx[3] > u[1])) return; used.push(bx); c.lineWidth = 3.5; c.strokeStyle = C.halo; c.strokeText(s, px, py + 0.5); c.fillStyle = C.ink; c.fillText(s, px, py + 0.5);
      });
    }
    function hit(e) { const r = box.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; c.setTransform(1, 0, 0, 1, 0, 0); const x = (px / k + v[0]) * 10, y = (py / k + v[1]) * 10; return { z: m.list.find((z) => c.isPointInPath(P[z], x, y)) || null, x: px, y: py }; }
    function hide() { tip.className = "eu-tip"; }
    function show(h) {
      const en = o.en(), t = (hu, e) => (en ? e : hu), i = now, f = m.full(h.z, i), q = m.ago(i), w = q >= 0 ? m.full(h.z, q) : null, g = m.lng(h.z, i), none = "<small>" + t("nincs adat", "no data") + "</small>", row = (a, e) => "<dt>" + a + "</dt><dd>" + e + "</dd>";
      tip.innerHTML = "<b>" + root.GF.esc(name(h.z, en)) + '</b><span class="v">' + (f == null ? none : N(f, 1) + " <small>%</small>") + "</span><dl>" + row(t("Tárolt gáz", "Gas in storage"), m.twh(h.z, i) == null ? none : N(m.twh(h.z, i), 1) + " TWh") + row(t("Egy éve", "A year ago"), w == null ? none : N(w, 1) + " %") + (g == null ? "" : row("LNG", N(g) + " " + t("GWh/nap", "GWh/day"))) + "</dl>";
      tip.className = "eu-tip on"; const a = tip.offsetWidth, d = tip.offsetHeight; tip.style.left = Math.min(Math.max(6, h.x + 14), W - a - 6) + "px"; tip.style.top = Math.max(4, h.y - d - 12 < 4 ? h.y + 16 : h.y - d - 12) + "px";
    }
    box.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const h = hit(e); box.style.cursor = h.z ? "pointer" : ""; if (h.z) show(h); else hide(); }); box.addEventListener("pointerleave", hide);
    box.addEventListener("click", (e) => { const h = hit(e); hide(); if (o.pick) o.pick(h.z && h.z !== sel ? h.z : "EU"); if (h.z) show(h); });
    // a hullámzás csak a képernyőn és csak kért mozgásnál fut, másodpercenként legfeljebb 30 képpel
    const loop = (ts) => { if (!on) { raf = 0; return; } raf = root.requestAnimationFrame(loop); if (ts - prev < 32) return; clock += Math.min(0.1, (ts - (prev || ts)) / 1000) * 1.6; prev = ts; paint(); };
    const wake = (yes) => { on = yes && !o.still && !doc.hidden; if (on && !raf) { prev = 0; raf = root.requestAnimationFrame(loop); } };
    if (root.IntersectionObserver) new IntersectionObserver((es) => { s.seen = es[es.length - 1].isIntersecting; wake(s.seen); if (o.away && !s.seen) o.away(); }, { threshold: 0.05 }).observe(box); else wake(true);
    doc.addEventListener("visibilitychange", () => wake(!!s.seen)); doc.addEventListener("gf-theme", () => { colors(); sig = ""; paint(); });
    const s = { draw(i, z) { now = i; sel = z && z !== "EU" ? z : ""; box.dataset.day = m.dates[i]; paint(); }, paint, hide, seen: false }; return s;
  }

  // ================================================================ az oldal
  function mount(doc) {
    const $ = (id) => doc.getElementById(id), esc = root.GF.esc, demo = new URLSearchParams(root.location.search).has("demo"), en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), N = (v, d) => EU.nf(v, d, en());
    const still = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches), st = { m: null, e: null, i: 0, z: "EU", win: "all", from: 0, run: 0, failed: false }, loc = () => (en() ? "en-GB" : "hu-HU"), fmt = {};
    const date = (s, o) => { const k = loc() + JSON.stringify(o); return (fmt[k] = fmt[k] || new Intl.DateTimeFormat(loc(), Object.assign({ timeZone: "UTC" }, o))).format(ms(s)); }, long = (s) => date(s, { year: "numeric", month: "short", day: "numeric" });
    const unit = () => t("GWh/nap", "GWh/day"), no = () => '<span class="no">' + t("nincs adat", "no data") + "</span>", box = $("egMap"), range = $("egRange"), btn = $("egPlay"); let map = null;

    // ---- számok: a kijelölt terület és nap
    function numbers() {
      const m = st.m, i = st.i, z = st.z, f = m.full(z, i), q = m.ago(i), w = q >= 0 ? m.full(z, q) : null, g = m.twh(z, i), cap = m.cap(z, i), b = m.net(z, i), l = m.lng(z, i), out = b && b.v >= 0;
      const cell = (k, dt, dd, u, n, big) => '<div class="eg-num' + (big ? " big" : "") + '" data-k="' + k + '"><dt>' + dt + "</dt><dd>" + (dd == null ? no() : dd + " <small>" + u + "</small>") + '</dd><dd class="n">' + n + "</dd></div>";
      $("egNums").innerHTML = cell("full", esc(name(z, en())) + t(": a tárolók töltöttsége", ": storage fullness"), f == null ? null : N(f, 1), "%", w == null ? t("Az egy évvel korábbi érték nem ismert.", "The value a year earlier is not known.") : t("Egy éve ilyenkor ", "A year earlier ") + N(w, 1) + (en() ? "%." : " %."), 1) +
        cell("twh", t("Tárolt gáz", "Gas in storage"), g == null ? null : N(g, g < 100 ? 1 : 0), "TWh", cap == null ? "" : t("A tárolók legfeljebb ", "Storage holds up to ") + N(cap, cap < 100 ? 1 : 0) + " TWh" + t("-t fogadnak.", ".")) +
        cell("net", b && !out ? t("Betárolás", "Net injection") : t("Kitárolás", "Net withdrawal"), b == null ? null : N(Math.abs(b.v)), unit(), b == null ? "" : (out ? t("Ennyi gáz jön ki a tárolókból.", "This much gas leaves storage.") : t("Ennyi gáz kerül a tárolókba.", "This much gas goes into storage.")) + (b.made ? t(" A készlet napi változásából.", " From the daily change in stock.") : "")) +
        cell("lng", t("LNG a hálózatba", "LNG into the grid"), l == null ? null : N(l), unit(), l == null ? (z === "EU" ? "" : t("Nincs terminálja, vagy nem közöl adatot.", "No terminal, or no data reported.")) : t("Hajón érkezett, vissza\u00adgázosított gáz.", "Gas shipped as liquid and regasified."));
    }
    // ---- országsor: a sorrend a legutóbbi napé, így lejátszás közben nem ugrálnak a sorok
    function ranks() {
      const m = st.m, last = m.list.map((z) => ({ z, v: m.full(z, m.n) })).sort((a, b) => (b.v == null ? -1 : b.v) - (a.v == null ? -1 : a.v));
      $("egRank").setAttribute("aria-label", t("Országok", "Countries"));
      $("egRank").innerHTML = [{ z: "EU" }].concat(last).map((x) => '<li><button type="button" data-z="' + x.z + '"><span class="c">' + esc(name(x.z, en())) + '</span><span class="b"><i></i><u></u></span><b></b></button></li>').join(""); rankNow();
    }
    function rankNow() {
      const m = st.m, q = m.ago(st.i); [].forEach.call($("egRank").querySelectorAll("button"), (b) => {
        const z = b.getAttribute("data-z"), v = m.full(z, st.i), w = q >= 0 ? m.full(z, q) : null, i = b.querySelector("i"), u = b.querySelector("u"); i.style.width = (v == null ? 0 : Math.min(100, v)) + "%"; u.style.display = w == null ? "none" : ""; if (w != null) u.style.left = Math.min(100, w) + "%";
        b.querySelector("b").textContent = v == null ? "–" : N(v) + (en() ? "%" : " %"); b.setAttribute("aria-pressed", String(z === st.z)); b.setAttribute("aria-label", name(z, en()) + ": " + (v == null ? t("nincs adat", "no data") : N(v, 1) + " %") + (w == null ? "" : t(", egy éve ", ", a year earlier ") + N(w, 1) + " %"));
      });
    }
    // ---- idősor: egyben a csúszka is; a mutató a térkép napja
    const L = 34, R = 10; let head = null;
    function line() {
      const m = st.m, host = $("egLine"), W = host.clientWidth; if (!W) return; const Hh = W < 520 ? 116 : 128, top = 10, bot = Hh - 22, a = st.from, n = m.n, x = (i) => L + (W - L - R) * (i - a) / Math.max(1, n - a), y = (v) => bot - (bot - top) * Math.min(100, v) / 100, V = m.vals(st.z);
      let d = "", f = "", open = -1; for (let i = a; i <= n; i++) { const v = num(V[i]) ? V[i] : null; if (v == null) { if (open >= 0) f += "L" + x(i - 1).toFixed(1) + " " + bot + "L" + x(open).toFixed(1) + " " + bot + "Z"; open = -1; continue; } const p = x(i).toFixed(1) + " " + y(v).toFixed(1); d += (open < 0 ? "M" : "L") + p; f += (open < 0 ? "M" : "L") + p; if (open < 0) open = i; } if (open >= 0) f += "L" + x(n).toFixed(1) + " " + bot + "L" + x(open).toFixed(1) + " " + bot + "Z";
      let s = ""; [0, 50, 100].forEach((v) => { s += '<line class="g" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="y" x="' + (L - 6) + '" y="' + (y(v) + 4) + '">' + v + "</text>"; });
      const span = n - a, tick = (i) => { const q = m.dates[i]; return span > 800 ? q.slice(5) === "01-01" : span > 200 ? q.slice(8) === "01" && (+q.slice(5, 7) % 3 === 1) : q.slice(8) === "01"; }; let far = -99;
      for (let i = a; i <= n; i++) if (tick(i)) { const X = x(i), q = m.dates[i], w = span > 800 ? q.slice(0, 4) : date(q, { month: "short" }); s += '<line class="t" x1="' + X.toFixed(1) + '" x2="' + X.toFixed(1) + '" y1="' + top + '" y2="' + bot + '"/>'; if (X - far > 38 && X < W - 26) { s += '<text x="' + (X + 4).toFixed(1) + '" y="' + (Hh - 6) + '">' + w + "</text>"; far = X; } }
      host.innerHTML = '<svg viewBox="0 0 ' + W + " " + Hh + '" width="' + W + '" height="' + Hh + '" role="img" aria-label="' + esc(name(st.z, en()) + t(": a tárolók töltöttsége naponta, százalék", ": storage fullness by day, per cent")) + '">' + s + '<path class="a" d="' + f + '"/><path class="l" d="' + d + '"/><g class="p"><line y1="' + (top - 4) + '" y2="' + bot + '"/><circle r="5"/></g></svg>';
      range.min = a; range.max = n; range.style.left = (L - 11) + "px"; range.style.width = (W - L - R + 22) + "px"; head = (i) => { const g = host.querySelector(".p"), v = num(V[i]) ? V[i] : null; g.setAttribute("transform", "translate(" + x(i).toFixed(1) + ",0)"); g.lastChild.setAttribute("cy", y(v || 0).toFixed(1)); g.lastChild.style.display = v == null ? "none" : ""; }; head(st.i);
    }
    // ---- óra
    function ctl() {
      const m = st.m; range.value = st.i; range.setAttribute("aria-valuetext", long(m.dates[st.i]) + ", " + (m.full(st.z, st.i) == null ? t("nincs adat", "no data") : N(m.full(st.z, st.i), 1) + " %")); $("egWhen").textContent = long(m.dates[st.i]);
      btn.classList.toggle("run", !!st.run); btn.setAttribute("aria-label", st.run ? t("Megállítás", "Pause") : t("Lejátszás", "Play"));
      [].forEach.call($("egWin").children, (b) => b.setAttribute("aria-pressed", String(b.getAttribute("data-w") === st.win)));
    }
    function go(i) { st.i = i; map.draw(i, st.z); if (head) head(i); numbers(); rankNow(); ctl(); }
    function stop() { if (!st.run) return; root.cancelAnimationFrame(st.run); st.run = 0; ctl(); }
    function start() {
      const m = st.m, a = st.i >= m.n ? st.from : st.i, len = m.n - st.from, rate = len / Math.max(8, Math.min(32, len / 60)); let t0 = 0; map.hide();
      const tick = (ts) => { if (!st.run) return; if (!t0) t0 = ts; const i = Math.min(m.n, a + Math.floor((ts - t0) / 1000 * rate)); st.run = root.requestAnimationFrame(tick); if (i !== st.i) go(i); if (i >= m.n) stop(); };
      st.run = root.requestAnimationFrame(tick); go(a);
    }
    function pick(z) { st.z = z; go(st.i); line(); winters(); }
    function window_(w) { const m = st.m, now = m.dates[m.n]; st.win = w; st.from = w === "winter" ? Math.max(0, m.at[gasYear(now) + "-10-01"] || 0) : w === "year" ? Math.max(0, m.ago(m.n)) : 0; stop(); if (st.i < st.from) st.i = m.n; line(); go(st.i); }

    // ---- telek egymáson: október 1-től szeptember 30-ig
    function winters() {
      const m = st.m, host = $("egYears"), W = host.clientWidth; if (!W) return; const S = seasons(m, st.z), Hh = W < 520 ? 300 : 360, l = 36, r = 12, top = 14, bot = Hh - 26, x = (k) => l + (W - l - r) * k / 365, y = (v) => bot - (bot - top) * v / 100, cur = S[S.length - 1], was = S[S.length - 2];
      $("egYearsOf").textContent = name(st.z, en()); if (!cur) { host.innerHTML = '<p class="nodata">' + t("Nincs adat.", "No data.") + "</p>"; return; }
      const cls = (s) => (s === cur ? "now" : s === was ? "was" : "old"), path = (s) => { let d = "", on = false; s.v.forEach((v, k) => { if (v == null) { on = false; return; } d += (on ? "L" : "M") + x(k).toFixed(1) + " " + y(v).toFixed(1); on = true; }); return d; };
      let s = ""; [0, 25, 50, 75, 100].forEach((v) => { s += '<line class="g" x1="' + l + '" x2="' + (W - r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="y" x="' + (l - 6) + '" y="' + (y(v) + 4) + '">' + v + "</text>"; });
      const step = W < 520 ? 2 : 1; for (let q = 0; q < 12; q++) { const at = (q < 3 ? "2024-" : "2025-") + String((q + 9) % 12 + 1).padStart(2, "0") + "-01", k = Math.round((ms(at) - ms("2024-10-01")) / DAY); s += '<line class="t" x1="' + x(k).toFixed(1) + '" x2="' + x(k).toFixed(1) + '" y1="' + bot + '" y2="' + (bot + 4) + '"/>'; if (q % step === 0) s += '<text x="' + (x(k) + 3).toFixed(1) + '" y="' + (Hh - 7) + '">' + date(at, { month: "short" }) + "</text>"; }
      S.slice().reverse().sort((a, b) => (a === cur) - (b === cur) || (a === was) - (b === was)).forEach((q) => { s += '<path class="s ' + cls(q) + '" data-y="' + q.y + '" d="' + path(q) + '"/>'; });
      const lab = S.filter((q) => q !== cur && q.low).map((q) => ({ q, x: x(q.low.k), y: y(q.low.v) })).sort((a, b) => a.y - b.y), at = lab.map((a) => a.y);
      // a mélypont neve fölé kerül, ha fölötte van hely, különben alá; az egymás alá szorulók lejjebb csúsznak
      lab.forEach((a, k) => { a.y = !k || at[k] - at[k - 1] > 34 ? at[k] - 9 : at[k] + 18; if (k && a.y - lab[k - 1].y < 15) a.y = lab[k - 1].y + 15; if (a.y > bot - 5) a.y = bot - 5; });
      for (let k = lab.length - 2; k >= 0; k--) if (lab[k + 1].y - lab[k].y < 15) lab[k].y = lab[k + 1].y - 15;
      lab.forEach((a) => { s += '<circle class="m ' + cls(a.q) + '" cx="' + a.x.toFixed(1) + '" cy="' + y(a.q.low.v).toFixed(1) + '" r="3.5"/><text class="w ' + cls(a.q) + '" x="' + Math.min(W - 62, a.x + 8).toFixed(1) + '" y="' + a.y.toFixed(1) + '">' + a.q.name + ": " + N(a.q.low.v) + (en() ? "%" : " %") + "</text>"; });
      let e = 365; while (e > 0 && cur.v[e] == null) e--;
      // a mostani tél neve oda kerül, ahol egyik mélypont nevét sem takarja
      const cap = cur.name + ": " + N(cur.v[e]) + (en() ? "%" : " %"), wide = cap.length * 8.6, X = x(e), Y = y(cur.v[e]), free = (q) => { const a = q[2] ? q[0] - wide : q[0]; return a >= l && a + wide <= W && q[1] <= bot - 5 && lab.every((o) => { const b = Math.min(W - 62, o.x + 8); return a + wide < b || a > b + 98 || Math.abs(q[1] - o.y) > 15; }); };
      const spots = [[X + 10, Y - 9, false], [X + 10, Y + 20, false], [X - 6, Y + 22, true], [l + 4, Y + 28, false], [X - 10, Y - 9, true]], spot = spots.find(free) || spots[X < W * 0.72 ? 0 : 4];
      s += '<circle class="m now" cx="' + X.toFixed(1) + '" cy="' + Y.toFixed(1) + '" r="5"/><text class="w now" x="' + spot[0].toFixed(1) + '" y="' + spot[1].toFixed(1) + '"' + (spot[2] ? ' text-anchor="end"' : "") + ">" + cap + "</text>";
      host.innerHTML = '<svg viewBox="0 0 ' + W + " " + Hh + '" width="' + W + '" height="' + Hh + '" role="img" aria-label="' + esc(name(st.z, en()) + t(": a tárolók töltöttsége gázévenként egymáson", ": storage fullness, gas years overlaid")) + '">' + s + '<line class="h" y1="' + top + '" y2="' + bot + '"/></svg><div class="eu-tip"></div>'; host.dataset.years = S.length;
      const tip = host.lastChild, h = host.querySelector(".h"), move = (ev) => { const b = host.getBoundingClientRect(), k = Math.max(0, Math.min(365, Math.round((ev.clientX - b.left - l) / (W - l - r) * 365))), rows = S.slice().reverse().filter((q) => q.v[k] != null); if (!rows.length) return; h.setAttribute("x1", x(k)); h.setAttribute("x2", x(k)); h.style.opacity = 1; tip.innerHTML = "<b>" + date(iso(ms("2024-10-01") + k * DAY), { month: "long", day: "numeric" }) + "</b><dl>" + rows.map((q) => "<dt>" + q.name + "</dt><dd>" + N(q.v[k], 1) + " %</dd>").join("") + "</dl>"; tip.className = "eu-tip on"; const w = tip.offsetWidth; tip.style.left = (x(k) + 14 + w > W ? Math.max(0, x(k) - w - 14) : x(k) + 14) + "px"; tip.style.top = "8px"; }, away = () => { tip.className = "eu-tip"; h.style.opacity = 0; };
      host.onpointermove = move; host.onpointerdown = move; host.onpointerleave = away;
      const lows = S.filter((q) => q.done && q.low).sort((a, b) => a.low.v - b.low.v); $("egYearsSay").textContent = lows.length > 1 ? t("A legmélyebb tél végi pont: " + N(lows[0].low.v) + " % (" + lows[0].name + "). A legmagasabb: " + N(lows[lows.length - 1].low.v) + " % (" + lows[lows.length - 1].name + ").", "Storage was emptiest at the end of the " + lows[0].name + " winter, down to " + N(lows[0].low.v) + "%. Most was left in " + lows[lows.length - 1].name + ": " + N(lows[lows.length - 1].low.v) + "%.") : "";
    }
    // ---- LNG havonta, országonként egymásra rakva
    function lng() {
      const host = $("egLng"), W = host.clientWidth, D = st.m && months(st.m, 5); if (!W) return; if (!D || !D.list.some((q) => q.eu != null)) { host.innerHTML = '<p class="nodata">' + t("Nincs LNG-adat.", "No LNG data.") + "</p>"; return; }
      const Hh = W < 520 ? 270 : 320, l = 46, r = 8, top = 22, bot = Hh - 24, hi = Math.max(...D.list.map((q) => q.eu || 0)), step = hi > 4000 ? 1000 : 500, mx = Math.ceil(hi / step) * step, w = (W - l - r) / D.list.length, y = (v) => bot - (bot - top) * v / mx; let s = '<text x="0" y="11">' + unit() + "</text>";
      for (let v = 0; v <= mx; v += step) s += '<line class="g" x1="' + l + '" x2="' + (W - r) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/><text class="y" x="' + (l - 6) + '" y="' + (y(v) + 4).toFixed(1) + '">' + N(v) + "</text>";
      D.list.forEach((q, k) => {
        const x = l + k * w; let up = 0; s += '<g data-k="' + k + '"' + (q.whole ? "" : ' class="part"') + '><rect class="hit" x="' + x.toFixed(1) + '" y="' + top + '" width="' + w.toFixed(1) + '" height="' + (bot - top) + '"/>'; if (q.eu != null) q.v.concat(q.rest).forEach((v, j) => { if (!v) return; const a = y(up), b = y(up += v); s += '<rect class="c' + (j + 1) + '" x="' + (x + w * 0.1).toFixed(1) + '" y="' + b.toFixed(1) + '" width="' + (w * 0.8).toFixed(1) + '" height="' + Math.max(0.5, a - b - (a - b > 3 ? 1 : 0)).toFixed(1) + '"/>'; });
        s += "</g>"; if (q.m.slice(5) === "01") s += '<text x="' + (x + 2).toFixed(1) + '" y="' + (Hh - 6) + '">' + q.m.slice(0, 4) + "</text>";
      });
      host.innerHTML = '<svg viewBox="0 0 ' + W + " " + Hh + '" width="' + W + '" height="' + Hh + '" role="img" aria-label="' + t("LNG-beszállítás havonta, országonként, napi átlag, GWh. Az értékek a táblázatban is olvashatók.", "LNG send-out by month and country, daily average, GWh. The values are also in the table.") + '">' + s + '</svg><div class="eu-tip"></div>'; host.dataset.months = D.list.length;
      const names = D.own.map((z) => name(z, en())).concat(t("Többi ország", "Other countries")); $("egLngKey").innerHTML = names.map((n, j) => '<span><i class="c' + (j + 1) + '"></i>' + esc(n) + "</span>").join("");
      const mon = (q) => date(q.m + "-01", { year: "numeric", month: "long" }), tip = host.lastChild, off = () => { tip.className = "eu-tip"; [].forEach.call(host.querySelectorAll("g.on"), (g) => g.classList.remove("on")); };
      const move = (ev) => { const b = host.getBoundingClientRect(), k = Math.floor((ev.clientX - b.left - l) / w), q = D.list[k]; if (!q) return off(); off(); host.querySelector('g[data-k="' + k + '"]').classList.add("on"); tip.innerHTML = "<b>" + mon(q) + '</b><span class="v">' + (q.eu == null ? no() : N(q.eu) + " <small>" + unit() + "</small>") + "</span><dl>" + names.map((n, j) => "<dt>" + esc(n) + "</dt><dd>" + (j < 5 ? (q.v[j] == null ? "–" : N(q.v[j])) : q.rest == null ? "–" : N(q.rest)) + "</dd>").join("") + "</dl>" + (q.whole ? "" : "<small>" + t("Még nem teljes hónap.", "Month not complete yet.") + "</small>"); tip.className = "eu-tip on"; const X = l + k * w, tw = tip.offsetWidth; tip.style.left = (X + w + 8 + tw > W ? Math.max(0, X - tw - 8) : X + w + 8) + "px"; tip.style.top = "8px"; };
      host.onpointermove = move; host.onpointerdown = move; host.onpointerleave = off;
      const tab = $("egLngTab"); if (tab.parentNode.open) tab.innerHTML = "<table><thead><tr><th>" + t("Hónap", "Month") + "</th>" + names.map((n) => "<th>" + esc(n) + "</th>").join("") + "<th>" + t("EU összesen", "EU total") + "</th></tr></thead><tbody>" + D.list.slice().reverse().map((q) => "<tr><td>" + mon(q) + (q.whole ? "" : "*") + "</td>" + q.v.concat(q.rest, q.eu).map((v) => "<td>" + (v == null ? "–" : N(v)) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
    }
    // ---- gáz az erőművekben
    function plants() {
      const host = $("egBurn"); if (!st.e) { host.innerHTML = '<li><p class="nodata">' + t("A termelési adatok most nem érhetők el.", "Generation data is not available right now.") + "</p></li>"; return; }
      const a = burn(st.e), hu = a.findIndex((x) => x.z === "HU"), show = a.slice(0, 14); if (hu >= 14) show[13] = a[hu]; host.innerHTML = show.map((x) => '<li><a href="orszagok.html?orszag=' + x.z + '"><span class="c">' + esc(EU.name(x.z, en())) + '</span><span class="b"><i style="width:' + Math.min(100, x.v).toFixed(1) + '%"></i></span><b>' + N(x.v) + (en() ? "%" : " %") + "</b><small>" + N(x.mw) + " MW</small></a></li>").join("");
      const none = a.filter((x) => x.v < 0.5).length; $("egBurnSay").textContent = a.length ? t("Szinte semmi földgáz: " + none + " ország a " + a.length + " közül, amely közöl gázerőművi adatot.", "Almost no natural gas: " + none + " of the " + a.length + " countries that report gas-fired generation.") : "";
    }
    const said = () => { $("egFacts").innerHTML = facts(st.m, st.m.n, en()).map((f) => "<li><b>" + esc(f.title) + "</b><span>" + esc(f.text) + "</span></li>").join(""); };
    function hungary() { const m = st.m, f = m.full("HU", m.n), a = $("egHuNow"); if (a) a.textContent = f == null ? "" : t("A magyar tárolók most " + N(f, 1) + " %-on állnak.", "Hungarian storage now stands at " + N(f, 1) + "%."); }

    btn.addEventListener("click", () => { if (!st.m) return; if (st.run) stop(); else start(); });
    range.addEventListener("input", () => { if (!st.m) return; const v = +range.value; stop(); go(v); });
    $("egWin").addEventListener("click", (e) => { const b = e.target.closest("[data-w]"); if (b && st.m) window_(b.getAttribute("data-w")); });
    $("egRank").addEventListener("click", (e) => { const b = e.target.closest("[data-z]"); if (b) pick(b.getAttribute("data-z") === st.z ? "EU" : b.getAttribute("data-z")); });
    $("egLngTab").parentNode.addEventListener("toggle", lng);
    const get = (f) => root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null), all = () => { if (!st.m) return; said(); ranks(); line(); go(st.i); winters(); lng(); hungary(); };
    get("gas.json").then((G) => {
      st.m = model(G); if (!st.m) { st.failed = true; $("gaz-terkep").classList.add("off"); $("egNums").innerHTML = '<p class="nodata">' + t("A gázadatok most nem érhetők el; a következő gyűjtés újra megpróbálja.", "Gas data is not available right now; the next collection run will try again.") + "</p>"; return; }
      st.i = st.m.n; map = chart(box, { m: st.m, en, still, pick, away: stop }); all(); box.setAttribute("data-ready", "1");
    });
    Promise.all([get("countries.json"), get("engineer.json")]).then((a) => { try { st.e = a[0] ? EU.model(a[0], null, a[1]) : null; } catch (x) { st.e = null; } plants(); });
    doc.addEventListener("gf-language", () => { all(); plants(); });
    let w = 0; const fit = () => { const q = $("gaz-terkep").clientWidth; if (q === w || !st.m) return; w = q; line(); map.paint(); winters(); lng(); }; if (root.ResizeObserver) new ResizeObserver(() => root.requestAnimationFrame(fit)).observe($("gaz-terkep")); else root.addEventListener("resize", fit);
    doc.addEventListener("visibilitychange", () => { if (doc.hidden) stop(); });
  }

  // ================================================================ a kezdőlap sávja: ugyanaz a térkép, az elmúlt egy év lejátszható
  /** host: a szakasz doboza; o: { G } – a gas.json. Vissza: { stop } vagy null, ha nincs mit mutatni. */
  function card(host, o) {
    const m = model(o.G); if (!m) return null; const doc = host.ownerDocument, q = (s) => host.querySelector(s), en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), N = (v, d) => EU.nf(v, d, en());
    const still = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches), box = q(".eh-map"), btn = q(".eu-play button"), range = q(".eu-play input"), out = q(".eu-play output"), from = Math.max(0, m.ago(m.n)); let i = m.n, z = "EU", run = 0, map = null;
    const date = (s) => new Date(s).toLocaleDateString(en() ? "en-GB" : "hu-HU", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }), pc = en() ? () => "%" : () => " %", no = () => '<span class="no">' + t("nincs adat", "no data") + "</span>";
    function show() {
      const f = m.full(z, i), a = m.ago(i), w = a >= 0 ? m.full(z, a) : null, l = m.lng("EU", i), g = m.twh(z, i);
      q(".eh-nums").innerHTML = '<div class="eu-num" data-k="full"><dt>' + (z === "EU" ? t("Az EU tárolóiban", "In EU storage") : root.GF.esc(name(z, en())) + t(" tárolóiban", ": in storage")) + "</dt><dd>" + (f == null ? no() : N(f, 1) + " <small>%</small>") + '</dd><dd class="n">' + (w == null ? "" : t("egy éve " + N(w, 1) + " %", "a year ago " + N(w, 1) + "%")) + (g == null ? "" : (w == null ? "" : "; ") + N(g, g < 100 ? 1 : 0) + "\u00a0TWh") + '</dd></div><div class="eu-num" data-k="lng"><dt>' + t("Hajón érkező gáz, EU", "Gas arriving by ship, EU") + "</dt><dd>" + (l == null ? no() : N(l) + " <small>" + t("GWh/nap", "GWh/day") + "</small>") + '</dd><dd class="n">' + t("LNG, a hálózatba adva", "LNG, sent into the grid") + "</dd></div>";
      out.textContent = date(m.dates[i]); range.value = i - from; range.setAttribute("aria-valuetext", out.textContent); map.draw(i, z);
    }
    function words() { const F = facts(m, m.n, en()); q(".eh-say").textContent = F.length ? F.slice(0, 2).map((x) => x.title + (/[.!?]$/.test(x.title) ? "" : ".")).join(" ") : ""; btn.setAttribute("aria-label", run ? t("Megállítás", "Pause") : t("Az elmúlt egy év lejátszása", "Play the past year")); range.setAttribute("aria-label", t("Nap", "Day")); q(".eh-src").textContent = t("GIE, naponta. Vonalkázva: nem gyűjtött adat.", "GIE, daily. Hatched: data not collected."); }
    const stop = () => { if (run) root.cancelAnimationFrame(run); run = 0; btn.classList.remove("run"); words(); };
    function start() { const a = i >= m.n ? from : i, rate = (m.n - from) / 14; let t0 = 0; map.hide(); btn.classList.add("run"); const tick = (ts) => { if (!run) return; t0 = t0 || ts; const k = Math.min(m.n, a + Math.floor((ts - t0) / 1000 * rate)); run = root.requestAnimationFrame(tick); if (k !== i) { i = k; show(); } if (i >= m.n) stop(); }; run = root.requestAnimationFrame(tick); i = a; show(); words(); }
    map = chart(box, { m, en, still, pick(x) { z = x; show(); }, away: stop }); range.min = 0; range.max = m.n - from; range.value = range.max;
    btn.addEventListener("click", () => { if (run) stop(); else start(); }); range.addEventListener("input", () => { const v = +range.value; if (run) stop(); i = from + v; show(); });
    doc.addEventListener("gf-language", () => { words(); show(); }); let w = 0; const fit = () => { if (box.clientWidth !== w) { w = box.clientWidth; map.paint(); } }; if (root.ResizeObserver) new ResizeObserver(() => root.requestAnimationFrame(fit)).observe(box); else root.addEventListener("resize", fit);
    words(); show(); return { stop, map };
  }
  return { profile, level, yearAgo, gasYear, gyName, model, seasons, months, burn, facts, name, zones, SEA, chart, mount, card };
});
