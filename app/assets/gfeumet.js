/* EuroPhase – GFEuMet: „Milyen idő van Európában?” (E50, kezdőlap). Mozgó időjárás-térkép: szél, hőmérséklet, napsütés, csapadék; 24 óra vissza, 48 óra előre.
   Adat: wxeu.json (wxeu.py, Open-Meteo időjárási modell, háromóránként, 1,5° × 2,5° rács). Modellérték, nem műszeres mérés; ezt az oldal kiírja.
   A rácspontok között simított (Catmull–Rom), két időpont között egyenletes átmenet; az ország értéke a térképen lefedett területének átlaga.
   Nem adat: a szélcsíkok és az esőcseppek pillanatnyi helye; az irányuk, a sebességük és a sűrűségük a modellből jön.
   Ami hiányzik, az üres marad, sosem nulla. A számoló rész tiszta (tests/test_gfeumet.js). Global: GFEuMet. */
(function (root, make) {
  const node = typeof module === "object" && module.exports, api = make(root, node ? require("./gfeuropa.js") : root.GFEuropa, node ? require("./gfeumap.js") : root.GFEuMap);
  if (node) module.exports = api; else root.GFEuMet = api;
})(typeof window !== "undefined" ? window : this, function (root, EU, M) {
  "use strict";
  const HOUR = 36e5, F = 4, LAYERS = ["wind", "temp", "sun", "rain"], num = (v) => typeof v === "number" && isFinite(v);

  // ================================================================ adat
  /** Catmull–Rom: a b és c közti t helyen; ha a külső szomszéd hiányzik, egyenesen folytatva, ha b vagy c hiányzik, NaN. */
  function spline(a, b, c, d, t) { if (!(b === b && c === c)) return t === 0 && b === b ? b : NaN; if (a !== a) a = 2 * b - c; if (d !== d) d = 2 * c - b; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }
  /** A durva rács (ny × nx) F-szeres sűrítése, sorfolytonosan. */
  function refine(row, ny, nx) {
    const wide = (nx - 1) * F + 1, high = (ny - 1) * F + 1, mid = new Float32Array(ny * wide), out = new Float32Array(high * wide), at = (a, i) => (i < 0 || i >= a.n ? NaN : a.g(i));
    const run = (n, g, put) => { const a = { n, g }, m = (n - 1) * F + 1; for (let k = 0; k < m; k++) { const i = Math.min(n - 2, Math.floor(k / F)), t = k / F - i; put(k, t === 1 ? at(a, i + 1) : spline(at(a, i - 1), at(a, i), at(a, i + 1), at(a, i + 2), t)); } };
    for (let j = 0; j < ny; j++) run(nx, (i) => { const v = row[j * nx + i]; return v == null ? NaN : v; }, (k, v) => { mid[j * wide + k] = v; });
    for (let i = 0; i < wide; i++) run(ny, (j) => mid[j * wide + i], (k, v) => { out[k * wide + i] = v; });
    return out;
  }
  /** A wxeu.json beolvasása. now: ezredmásodperc. Vissza: { ts, n, now (tört index), made, at(név, p), … } vagy null, ha a fájl hibás, vagy a mostani időt már nem fedi le. */
  function model(doc, now) {
    const g = doc && doc.grid, D = doc && doc.data, need = ["temperature_2m", "wind_speed_10m", "wind_direction_10m", "precipitation", "shortwave_radiation", "cloud_cover"];
    if (!g || !D || !Array.isArray(doc.ts) || doc.ts.length < 2 || !need.every((k) => Array.isArray(D[k]) && D[k].length === doc.ts.length && D[k][0].length === g.ny * g.nx)) return null;
    const ts = doc.ts.map((s) => Date.parse(s)), n = ts.length, step = ts[1] - ts[0], p = (now - ts[0]) / step; if (!(p >= 0 && p <= n - 1)) return null;
    const W = (g.nx - 1) * F + 1, H = (g.ny - 1) * F + 1, keep = {}, sc = (k) => (doc.vars[k] && doc.vars[k].scale) || 1, val = (k, i) => D[k][i].map((v) => (v == null ? null : v / sc(k)));
    const raw = {
      temp: (i) => val("temperature_2m", i), wind: (i) => val("wind_speed_10m", i), rain: (i) => val("precipitation", i), sun: (i) => val("shortwave_radiation", i), cloud: (i) => val("cloud_cover", i),
      u: (i) => val("wind_speed_10m", i).map((s, k) => { const d = D.wind_direction_10m[i][k]; return s == null || d == null ? null : -s * Math.sin(d * Math.PI / 180); }), v: (i) => val("wind_speed_10m", i).map((s, k) => { const d = D.wind_direction_10m[i][k]; return s == null || d == null ? null : -s * Math.cos(d * Math.PI / 180); })
    };
    /** Egy időlépés sűrített mezője; a nem negatív mennyiségekből a simítás alullövését levágja. */
    const fine = (k, i) => { const id = k + i; if (!keep[id]) { const f = refine(raw[k](i), g.ny, g.nx); if (k !== "temp" && k !== "u" && k !== "v") for (let q = 0; q < f.length; q++) if (f[q] < 0) f[q] = 0; keep[id] = f; } return keep[id]; };
    /** A mező a p (tört) időindexnél, új tömbben vagy a megadott tárolóban. */
    const field = (k, q, into) => { const x = Math.max(0, Math.min(n - 1, q)), i = Math.min(n - 2, Math.floor(x)), t = x - i, a = fine(k, i), out = into || new Float32Array(a.length); if (t < 1e-4) { out.set(a); return out; } const b = fine(k, i + 1); for (let z = 0; z < a.length; z++) out[z] = a[z] + (b[z] - a[z]) * t; return out; };
    const spot = (lat, lon) => [(lon - g.lon0) / g.dlon * F, (g.lat0 - lat) / g.dlat * F];           // [oszlop, sor] a sűrített rácson
    return { ts, n, step, now: p, made: Date.parse(doc.generated_utc), demo: !!doc.demo, W, H, field, spot, grid: g };
  }
  /** Bilineáris olvasás a sűrített rácsból; a rácson kívül a széle. */
  function read(f, W, H, x, y) { const cx = Math.max(0, Math.min(W - 1.001, x)), cy = Math.max(0, Math.min(H - 1.001, y)), i = Math.floor(cx), j = Math.floor(cy), a = cx - i, b = cy - j, q = j * W + i; return (f[q] * (1 - a) + f[q + 1] * a) * (1 - b) + (f[q + W] * (1 - a) + f[q + W + 1] * a) * b; }
  /** Egy hely értékei a p időpontban: { temp °C, wind m/s, from (honnan fúj, fok), rain mm/óra, sun W/m², cloud % } */
  function point(m, p, lat, lon) {
    const q = m.spot(lat, lon), o = {}; ["temp", "wind", "rain", "sun", "cloud"].forEach((k) => { const v = read(m.field(k, p), m.W, m.H, q[0], q[1]); o[k] = num(v) ? v : null; });
    const u = read(m.field("u", p), m.W, m.H, q[0], q[1]), v = read(m.field("v", p), m.W, m.H, q[0], q[1]); o.from = num(u) && num(v) ? (Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360 : null; return o;
  }
  /** Országonkénti átlag: spots = { ország: Float32Array [oszlop, sor, …] }. Ország -> érték; ahol nincs érték, ott nincs kulcs. */
  function means(m, k, p, spots) { const f = m.field(k, p), o = {}; Object.keys(spots).forEach((z) => { const s = spots[z]; let a = 0, n = 0; for (let i = 0; i < s.length; i += 2) { const v = read(f, m.W, m.H, s[i], s[i + 1]); if (v === v) { a += v; n++; } } if (n && n >= s.length / 4) o[z] = a / n; }); return o; }
  /** Az egész térkép átlaga (a vetület területtartó, így a mintapontok száma a területtel arányos) és a küszöb feletti terület aránya. */
  function whole(m, k, p, spots, over) { const f = m.field(k, p); let a = 0, n = 0, h = 0; Object.keys(spots).forEach((z) => { const s = spots[z]; for (let i = 0; i < s.length; i += 2) { const v = read(f, m.W, m.H, s[i], s[i + 1]); if (v === v) { a += v; n++; if (v >= over) h++; } } }); return n ? { mean: a / n, part: h / n } : null; }
  const ranked = (o) => Object.keys(o).map((z) => ({ z, v: o[z] })).sort((a, b) => b.v - a.v);
  /** A következő két nap csúcsa az országátlagokból: { z, v, i }; dir = -1: a legkisebb érték. */
  function ahead(m, k, spots, dir) { let b = null; for (let i = Math.ceil(m.now); i < m.n; i++) { const o = means(m, k, i, spots); Object.keys(o).forEach((z) => { if (!b || dir * o[z] > dir * b.v) b = { z, v: o[z], i }; }); } return b; }

  // ================================================================ színek
  // Mennyiség: egy árnyalat, a háttérhez közelitől a tőle távoliig; hőmérséklet: kék és narancs, 0 °C-nál semleges. [érték, vörös, zöld, kék, fedés]
  const SCALE = { wind: [0, 20], temp: [-20, 36], sun: [0, 900], rain: [0, 8] }, TICKS = { wind: [0, 20, 40, 60], temp: [-20, -10, 0, 10, 20, 30], sun: [0, 200, 400, 600, 800], rain: [0, 2, 4, 6, 8] };
  const TONES = {
    dark: {
      wind: [[0, 18, 42, 54, 0.4], [3, 22, 78, 90, 0.74], [6, 30, 124, 128, 0.86], [10, 82, 178, 160, 0.93], [14, 178, 226, 190, 0.96], [20, 246, 252, 226, 1]],
      temp: [[-20, 150, 200, 255, 0.95], [-10, 58, 124, 212, 0.9], [-3, 44, 74, 120, 0.84], [0, 58, 66, 80, 0.8], [3, 92, 74, 66, 0.82], [10, 154, 90, 48, 0.88], [20, 224, 136, 66, 0.93], [36, 255, 214, 160, 1]],
      sun: [[0, 9, 14, 32, 0.8], [40, 40, 36, 40, 0.8], [150, 118, 86, 36, 0.86], [350, 198, 144, 42, 0.92], [600, 250, 198, 82, 0.96], [900, 255, 238, 176, 1]],
      rain: [[0, 40, 90, 150, 0], [0.1, 38, 84, 146, 0.42], [0.5, 44, 110, 192, 0.76], [1.5, 82, 152, 236, 0.88], [4, 152, 204, 255, 0.95], [8, 228, 242, 255, 1]]
    },
    light: {
      wind: [[0, 226, 240, 238, 0.45], [3, 178, 220, 213, 0.8], [6, 104, 180, 176, 0.9], [10, 42, 132, 140, 0.94], [14, 14, 84, 104, 0.96], [20, 6, 44, 66, 1]],
      temp: [[-20, 20, 72, 156, 0.96], [-10, 92, 148, 214, 0.92], [-3, 184, 206, 232, 0.88], [0, 234, 234, 232, 0.86], [3, 246, 222, 200, 0.88], [10, 242, 186, 134, 0.92], [20, 218, 118, 56, 0.95], [36, 146, 54, 16, 1]],
      sun: [[0, 196, 205, 222, 0.92], [40, 244, 240, 226, 0.88], [150, 252, 226, 158, 0.9], [350, 248, 190, 72, 0.94], [600, 230, 138, 22, 0.97], [900, 190, 90, 10, 1]],
      rain: [[0, 150, 190, 236, 0], [0.1, 176, 206, 240, 0.5], [0.5, 128, 176, 232, 0.78], [1.5, 66, 126, 212, 0.88], [4, 26, 80, 168, 0.95], [8, 12, 38, 98, 1]]
    }
  };
  function tone(theme, k, v) { const s = TONES[theme][k]; if (!(v > s[0][0])) return s[0].slice(1); for (let i = 1; i < s.length; i++) if (v <= s[i][0]) { const a = s[i - 1], b = s[i], t = (v - a[0]) / (b[0] - a[0]); return [1, 2, 3, 4].map((j) => a[j] + (b[j] - a[j]) * t); } return s[s.length - 1].slice(1); }
  const table = (theme, k) => { const [lo, hi] = SCALE[k], o = new Uint8ClampedArray(1024); for (let i = 0; i < 256; i++) { const c = tone(theme, k, lo + (hi - lo) * i / 255); o.set([c[0], c[1], c[2], 255 * c[3]], 4 * i); } return o; };
  /** A mértékegység a látogatónak: a szél km/óra. */
  const shown = (k, v) => (k === "wind" ? v * 3.6 : v), DIGITS = { wind: 0, temp: 0, sun: 0, rain: 1 };
  const WINDS = [["északi", "north"], ["északkeleti", "northeast"], ["keleti", "east"], ["délkeleti", "southeast"], ["déli", "south"], ["délnyugati", "southwest"], ["nyugati", "west"], ["északnyugati", "northwest"]], side = (deg) => WINDS[Math.round(deg / 45) % 8];

  // ================================================================ térkép
  const VB = [130, 160, 730, 480], MIDDLE = 474;                                       // kivágat a térkép egységeiben; keskeny kijelzőn a közepe marad
  function chart(box, o) {
    const doc = box.ownerDocument, m = o.m, layer = (cls) => { const c = doc.createElement("canvas"); c.className = cls; c.setAttribute("aria-hidden", "true"); return c; }, base = layer("b"), air = layer("a"), top = layer("t"), tip = doc.createElement("div"), low = doc.createElement("canvas");
    const b = base.getContext("2d"), a = air.getContext("2d"), c = top.getContext("2d"), FONT = root.getComputedStyle(doc.body).fontFamily || "sans-serif", C = {}, N = (v, d) => EU.nf(v, d, o.en());
    tip.className = "eu-tip"; box.textContent = ""; box.append(base, air, top, tip);
    const far = new Path2D(), every = new Path2D(), own = {}; Object.keys(M.ctx).forEach((z) => far.addPath(new Path2D(M.ctx[z]))); Object.keys(M.shapes).forEach((z) => every.addPath(new Path2D(M.shapes[z])));
    EU.COUNTRIES.forEach((z) => { const s = M.shapes[z] ? [z] : (EU.SPLIT[z] || []).filter((q) => M.shapes[q]); if (!s.length) return; own[z] = new Path2D(); s.forEach((q) => own[z].addPath(new Path2D(M.shapes[q]))); });
    const list = Object.keys(own), tagAt = (z) => M.labels[z] || M.labels[(EU.CENTER[z] || {}).z] || null;
    let W = 0, H = 0, dpr = 1, k = 1, v = [0, 0], RW = 0, RH = 0, gx, gy, edge, img, stale = true, at = m.now, on = false, raf = 0, prev = 0, kind = "wind", theme = "dark", drops = [], seed = 7, S = 0, still = o.still;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, X = (x) => (x - v[0]) * k, Y = (y) => (y - v[1]) * k, geo = (x) => { const s = k * dpr / 10; x.setTransform(s, 0, 0, s, -v[0] * k * dpr, -v[1] * k * dpr); x.lineJoin = "round"; };
    /** Országonként a mintapontok: a térkép kis másolatán minden ország külön színnel, a képpontok helye a sűrített rácson. */
    const spots = (() => {
      const w = 260, h = Math.round(w * VB[3] / VB[2]), s = doc.createElement("canvas"); s.width = w; s.height = h; const g = s.getContext("2d", { willReadFrequently: true }), f = w / VB[2], out = {}; g.setTransform(f / 10, 0, 0, f / 10, -VB[0] * f, -VB[1] * f);
      list.forEach((z, i) => { g.fillStyle = "rgb(" + (i + 1) * 6 + ",0,255)"; g.fill(own[z]); }); const d = g.getImageData(0, 0, w, h).data, by = {};
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = 4 * (y * w + x); if (d[q + 3] !== 255 || d[q + 2] !== 255 || d[q] % 6) continue; const z = list[d[q] / 6 - 1]; if (!z) continue; const e = EU.unproject(VB[0] + (x + 0.5) / f, VB[1] + (y + 0.5) / f), r = m.spot(e[0], e[1]); (by[z] = by[z] || []).push(r[0], r[1]); }
      list.forEach((z) => { if (!by[z]) { const l = tagAt(z); if (!l) return; const e = EU.unproject(l[0], l[1]); by[z] = m.spot(e[0], e[1]); } out[z] = Float32Array.from(by[z]); }); return out;
    })();
    /** A kelet és az észak iránya a képernyőn, a sűrített rács minden pontjában: [kx, ky, éx, éy]. */
    const turn = (() => { const g = m.grid, t = new Float32Array(4 * m.W * m.H); for (let j = 0; j < m.H; j++) for (let i = 0; i < m.W; i++) { const lat = g.lat0 - j / F * g.dlat, lon = g.lon0 + i / F * g.dlon, p = EU.project(lat, lon), e = EU.project(lat, lon + 0.1), n = EU.project(lat + 0.1, lon), q = 4 * (j * m.W + i), de = Math.hypot(e[0] - p[0], e[1] - p[1]), dn = Math.hypot(n[0] - p[0], n[1] - p[1]); t[q] = (e[0] - p[0]) / de; t[q + 1] = (e[1] - p[1]) / de; t[q + 2] = (n[0] - p[0]) / dn; t[q + 3] = (n[1] - p[1]) / dn; } return t; })();
    const buf = {}, get = (n) => { const q = buf[n] = buf[n] || { p: -1 }; if (q.p !== at) { q.f = m.field(n, at, q.f); q.p = at; } return q.f; };
    function colors() { const q = root.getComputedStyle(box); theme = doc.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark"; ["land", "sea", "line"].forEach((n) => { C[n] = q.getPropertyValue("--m-" + n).trim(); }); C.halo = q.getPropertyValue("--m-halo").trim(); C.ink = q.getPropertyValue("--ink").trim(); C.lut = {}; stale = true; }
    const lut = (n) => (C.lut[n] = C.lut[n] || table(theme, n));
    function size() {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return false; if (w === W && h === H) return true;
      W = w; H = h; dpr = Math.min(2, root.devicePixelRatio || 1); [base, air, top].forEach((x) => { x.width = Math.round(w * dpr); x.height = Math.round(h * dpr); });
      k = Math.max(h / VB[3], w / VB[2]); v = [Math.max(VB[0], Math.min(VB[0] + VB[2] - w / k, MIDDLE - w / 2 / k)), VB[1] + VB[3] / 2 - h / 2 / k]; S = Math.max(3, W * 0.0046); stale = true;
      RW = Math.min(300, Math.round(w / 3)); RH = Math.max(8, Math.round(RW * h / w)); low.width = RW; low.height = RH; img = low.getContext("2d").createImageData(RW, RH); gx = new Float32Array(RW * RH); gy = new Float32Array(RW * RH); edge = new Float32Array(RW * RH);
      for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) { const e = EU.unproject(v[0] + (i + 0.5) / RW * w / k, v[1] + (j + 0.5) / RH * h / k), q = m.spot(e[0], e[1]), n = j * RW + i, off = Math.max(0, -q[0], q[0] - m.W + 1, -q[1], q[1] - m.H + 1) / F; gx[n] = q[0]; gy[n] = q[1]; edge[n] = Math.max(0, 1 - off / 2); }
      const want = Math.round(Math.max(260, Math.min(1500, w * h / 380)));
      drops = Array.from({ length: want }, () => ({ x: rnd() * W, y: rnd() * H, t: rnd() * 3, on: false })); return true;
    }
    /** A színezett mező a föld és a tenger fölé; a csapadéknál alatta a felhőzet halvány fátyla. */
    function ground() {
      if (!stale) return; stale = false; const L = lut(kind), f = get(kind), cl = kind === "rain" ? get("cloud") : null, [lo, hi] = SCALE[kind], D = img.data, veil = theme === "dark" ? [150, 164, 184, 0.34] : [120, 132, 150, 0.4];
      for (let n = 0; n < RW * RH; n++) {
        const x = read(f, m.W, m.H, gx[n], gy[n]), q = 4 * n; let r = 0, g = 0, e = 0, al = 0;
        if (x === x) { const i = 4 * Math.max(0, Math.min(255, Math.round((x - lo) / (hi - lo) * 255))); r = L[i]; g = L[i + 1]; e = L[i + 2]; al = L[i + 3] / 255; }
        if (cl) { const s = read(cl, m.W, m.H, gx[n], gy[n]), w = s === s ? veil[3] * Math.min(1, s / 100) : 0, z = al + w * (1 - al); if (z > 0) { r = (r * al + veil[0] * w * (1 - al)) / z; g = (g * al + veil[1] * w * (1 - al)) / z; e = (e * al + veil[2] * w * (1 - al)) / z; } al = z; }
        D[q] = r; D[q + 1] = g; D[q + 2] = e; D[q + 3] = 255 * al * edge[n];
      }
      low.getContext("2d").putImageData(img, 0, 0); b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = C.sea; b.fillRect(0, 0, base.width, base.height); geo(b); b.fillStyle = C.land; b.globalAlpha = 0.6; b.fill(far); b.globalAlpha = 1; b.fill(every);
      b.setTransform(1, 0, 0, 1, 0, 0); b.imageSmoothingEnabled = true; b.imageSmoothingQuality = "high"; b.drawImage(low, 0, 0, base.width, base.height);
      geo(b); b.strokeStyle = theme === "dark" ? "rgba(6,12,18,.75)" : "rgba(255,255,255,.9)"; b.lineWidth = 9 / k; b.stroke(every); b.globalAlpha = 0.5; b.lineWidth = 6 / k; b.stroke(far); b.globalAlpha = 1;
      labels();
    }
    /** Az országok értéke a térképen; ami nem fér ki ütközés nélkül, kimarad. */
    function labels() {
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); if (kind === "sun" && !(whole(m, "sun", at, spots, 1).part > 0.02)) return;
      const o1 = means(m, kind, at, spots), said = [], big = W > 700; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.font = "700 " + (big ? 16 : 13) + "px " + FONT;
      list.map((z) => ({ z, l: tagAt(z), v: o1[z], n: spots[z] ? spots[z].length : 0 })).filter((x) => x.l && num(x.v)).sort((x, y) => y.n - x.n).forEach((x) => {
        const q = shown(kind, x.v); if ((kind === "rain" && q < 0.1) || (kind === "sun" && q < 5)) return; const s = N(Math.abs(q) < 0.5 && kind !== "rain" ? 0 : q, DIGITS[kind]) + (kind === "temp" ? "°" : ""), w = c.measureText(s).width / 2 + 4, px = X(x.l[0]), py = Y(x.l[1]);
        if (px - w < 2 || px + w > W - 2 || py < 12 || py > H - 12 || said.some((r) => Math.abs(r[0] - px) < r[2] + w && Math.abs(r[1] - py) < (big ? 19 : 16))) return; said.push([px, py, w]); c.lineWidth = 4; c.strokeStyle = C.halo; c.strokeText(s, px, py); c.fillStyle = C.ink; c.fillText(s, px, py);
      });
    }
    // ---- mozgás: szélcsíkok (a hőmérsékletnél és a napsütésnél halványan), eső és hó
    const spot = (x, y) => { const i = Math.max(0, Math.min(RW - 1, Math.floor(x / W * RW))), n = Math.max(0, Math.min(RH - 1, Math.floor(y / H * RH))) * RW + i; return edge[n] > 0.5 ? n : -1; };
    function flow(p, dt, U, V, ink, soft) {
      p.t -= dt; const n = p.t > 0 ? spot(p.x, p.y) : -1; if (n < 0 || p.x < 0 || p.y < 0 || p.x > W || p.y > H) { p.x = rnd() * W; p.y = rnd() * H; p.t = 1.2 + rnd() * 2.6; p.age = 0; return; }
      const i = Math.round(Math.max(0, Math.min(m.W - 1, gx[n]))), j = Math.round(Math.max(0, Math.min(m.H - 1, gy[n]))), u = read(U, m.W, m.H, gx[n], gy[n]), w = read(V, m.W, m.H, gx[n], gy[n]), q = 4 * (j * m.W + i); if (!(u === u && w === w)) { p.t = 0; return; }
      const dx = (u * turn[q] + w * turn[q + 2]) * S * dt, dy = (u * turn[q + 1] + w * turn[q + 3]) * S * dt, sp = Math.hypot(u, w); p.age = (p.age || 0) + dt; const f = Math.min(1, p.age * 3, p.t * 2) * soft * Math.min(1, 0.25 + sp / 11);
      a.strokeStyle = "rgba(" + ink + "," + f.toFixed(2) + ")"; a.beginPath(); a.moveTo(p.x, p.y); p.x += dx; p.y += dy; a.lineTo(p.x, p.y); a.stroke();
    }
    function fall(p, dt, R, T) {
      p.t -= dt; if (!p.on || p.t <= 0 || p.y > H) { p.on = false; for (let q = 0; q < 5 && !p.on; q++) { p.x = rnd() * W; p.y = rnd() * H; const n = spot(p.x, p.y), r = n < 0 ? 0 : read(R, m.W, m.H, gx[n], gy[n]); if (r >= 0.1 && rnd() < 0.12 + r / 3) { p.on = true; p.snow = read(T, m.W, m.H, gx[n], gy[n]) <= 0.5; p.t = p.snow ? 0.9 + rnd() : 0.25 + rnd() * 0.3; } } if (!p.on) return; }
      if (p.snow) { p.y += 20 * dt; p.x += Math.sin(p.t * 5 + p.y) * 9 * dt; a.fillStyle = theme === "dark" ? "rgba(255,255,255,.92)" : "rgba(30,60,110,.75)"; a.beginPath(); a.arc(p.x, p.y, W > 700 ? 1.7 : 1.4, 0, 6.2832); a.fill(); }
      else { const l = W > 700 ? 9 : 7; a.strokeStyle = theme === "dark" ? "rgba(214,234,255,.8)" : "rgba(14,56,130,.7)"; a.lineWidth = 1.2; a.beginPath(); a.moveTo(p.x, p.y); a.lineTo(p.x - l * 0.28, p.y + l); a.stroke(); p.x -= 38 * dt; p.y += 135 * dt; }
    }
    function move(dt) {
      a.setTransform(dpr, 0, 0, dpr, 0, 0); a.lineCap = "round";
      if (kind === "rain") { a.clearRect(0, 0, W, H); const R = get("rain"), T = get("temp"); drops.forEach((p) => fall(p, dt, R, T)); return; }
      a.globalCompositeOperation = "destination-out"; a.fillStyle = "rgba(0,0,0," + Math.min(0.5, dt * 2.6).toFixed(3) + ")"; a.fillRect(0, 0, W, H); a.globalCompositeOperation = "source-over";
      const U = get("u"), V = get("v"), strong = kind === "wind", many = strong ? drops.length : Math.round(drops.length * 0.45); a.lineWidth = strong ? (W > 700 ? 1.6 : 1.3) : 1.1; const ink = theme === "dark" ? "238,250,246" : "6,46,62"; for (let i = 0; i < many; i++) flow(drops[i], dt, U, V, ink, strong ? 0.95 : 0.4);
    }
    /** Állókép: ugyanaz a mozgás előre kiszámolva, egyetlen képként (csökkentett mozgásnál és a képernyőn kívül). */
    function freeze() { a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, air.width, air.height); if (kind === "rain") { move(0.03); return; } for (let i = 0; i < 26; i++) move(0.033); }
    function paint() { if (!size()) return; if (!C.lut) colors(); ground(); if (!on) freeze(); }
    // ---- rámutatás, koppintás
    const hide = () => { tip.className = "eu-tip"; };
    function show(e) {
      const r = box.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, g = EU.unproject(px / k + v[0], py / k + v[1]), n = spot(px, py); if (n < 0) return hide(); const en = o.en(), t = (hu, x) => (en ? x : hu), q = point(m, at, g[0], g[1]); if (q.temp == null) return hide();
      b.setTransform(1, 0, 0, 1, 0, 0); const z = list.find((y) => b.isPointInPath(own[y], (px / k + v[0]) * 10, (py / k + v[1]) * 10)), row = (h, x) => "<dt>" + h + "</dt><dd>" + x + "</dd>", w = q.from == null ? null : side(q.from);
      tip.innerHTML = "<b>" + (z ? root.GF.esc(EU.name(z, en)) : t("Ezen a helyen", "At this spot")) + "</b><dl>" + row(t("Hőmérséklet", "Temperature"), N(q.temp) + " °C") + row(t("Szél", "Wind"), N(q.wind * 3.6) + " km/h" + (w && q.wind > 0.5 ? "<small>, " + t(w[0], "from the " + w[1]) + "</small>" : "")) + row(t("Csapadék", "Precipitation"), N(q.rain, 1) + " mm/" + t("óra", "h")) + row(t("Napsugárzás", "Sunshine"), N(q.sun) + " W/m²") + row(t("Felhőzet", "Cloud cover"), N(q.cloud) + (en ? "%" : " %")) + "</dl>"; tip.className = "eu-tip on";
      const x1 = tip.offsetWidth, y1 = tip.offsetHeight; tip.style.left = Math.min(Math.max(6, px + 14), W - x1 - 6) + "px"; tip.style.top = Math.max(4, py - y1 - 12 < 4 ? Math.min(H - y1 - 4, py + 16) : py - y1 - 12) + "px";
    }
    box.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") show(e); }); box.addEventListener("pointerleave", hide); box.addEventListener("click", show);
    // csak a képernyőn és csak engedett mozgásnál fut, másodpercenként legfeljebb 30 képpel
    const loop = (ts) => { if (!on) { raf = 0; return; } raf = root.requestAnimationFrame(loop); if (ts - prev < 32) return; const dt = Math.min(0.06, (ts - (prev || ts)) / 1000); prev = ts; if (!size()) return; if (!C.lut) colors(); if (o.step) o.step(dt); ground(); move(dt); };
    const s = { seen: false, spots, draw(p) { if (p !== at) { at = p; stale = true; } box.dataset.at = p.toFixed(2); if (!on) paint(); }, layer(n) { kind = n; stale = true; box.dataset.layer = n; a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, air.width, air.height); drops.forEach((p) => { p.on = false; }); hide(); if (!on) paint(); }, paint() { stale = true; paint(); }, hide };
    const wake = (yes) => { const want = yes && !still && !doc.hidden; if (want === on) return; on = want; if (on && !raf) { prev = 0; raf = root.requestAnimationFrame(loop); } };
    if (root.IntersectionObserver) new IntersectionObserver((es) => { s.seen = es[es.length - 1].isIntersecting; wake(s.seen); if (!s.seen && o.away) o.away(); }, { threshold: 0.15 }).observe(box); else { s.seen = true; wake(true); }
    doc.addEventListener("visibilitychange", () => wake(s.seen)); doc.addEventListener("gf-theme", () => { colors(); paint(); });
    colors(); return s;
  }

  // ================================================================ a kezdőlap szakasza
  /** host: a szakasz; o: { X: wxeu.json, now: ezredmásodperc (demónál elhagyható), power(ms, most): a közölt termelés }. Vissza: { layer, stop, map } vagy null, ha nincs friss fájl. */
  function mount(host, o) {
    const doc = host.ownerDocument, X = o.X, m = model(X, X && X.demo ? Date.parse(X.generated_utc) : o.now || Date.now()); if (!m) return null;
    const q = (s) => host.querySelector(s), en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), N = (v, d) => EU.nf(v, d, en()), nm = (z) => EU.name(z, en());
    const still = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches), box = q(".eh-map"), btn = q(".eu-play button"), range = q(".eu-play input"), out = q(".eu-play output"), home = Math.round(m.now * 10) / 10;
    let p = home, run = 0, kind = "wind", map = null, told = "";
    const zone = { timeZone: "Europe/Budapest" }, date = (ms) => new Date(ms).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "short", day: "numeric", ...zone }), clock = (ms) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", ...zone }), ms = (x) => m.ts[0] + x * m.step, near = (x) => Math.abs(x - m.now) < 0.06;
    const UNIT = () => ({ wind: "km/h", temp: "°C", sun: "W/m²", rain: t("mm/óra", "mm/h") })[kind], big = (v, d) => (num(v) ? N(shown(kind, v), d == null ? DIGITS[kind] : d) + " <small>" + UNIT() + "</small>" : '<span class="no">' + t("nincs adat", "no data") + "</span>"), cell = (k, h, v, n) => '<div class="eu-num" data-k="' + k + '"><dt>' + h + "</dt><dd>" + v + '</dd><dd class="n">' + n + "</dd></div>";
    /** A harmadik szám szélnél és napnál a közölt termelés: a múltban az az óra, most a legutóbbi teljes óra; előre nincs mérés. */
    const made = (f, h) => { const x = o.power && o.power(ms(p), near(p)); return cell("gen", h, x && x[f] != null ? N(x[f] / 1000, x[f] < 9950 ? 1 : 0) + " <small>GW</small>" : "–", x && x[f] != null ? (x.all ? t("a termelés " + N(100 * x[f] / x.all) + "\u00a0%\u2011a", N(100 * x[f] / x.all) + "% of generation") + ", " : "") + clock(x.ms) : p > m.now ? t("mérés csak a múltra van", "measured for the past only") : t("nincs adat", "no data")); };
    function words() {
      const R = ranked(means(m, kind, p, map.spots)), first = R[0], last = R[R.length - 1]; if (!first) return; const all = whole(m, kind, p, map.spots, 0.1), avg = t("Európa átlaga", "European average"), pc = (v) => N(v) + " <small>%</small>";
      q(".eh-nums").innerHTML = kind === "temp" ? cell("hi", t("Legmelegebb", "Warmest"), big(first.v), nm(first.z)) + cell("lo", t("Leghidegebb", "Coldest"), big(last.v), nm(last.z)) + cell("avg", avg, big(all.mean), t("a szárazföldön", "over land"))
        : kind === "wind" ? cell("hi", t("Legszelesebb", "Windiest"), big(first.v), nm(first.z)) + cell("avg", avg, big(all.mean), t("10 méter magasan", "10 metres above ground")) + made("wind", t("Szélerőművek", "Wind farms"))
          : kind === "sun" ? cell("hi", t("Legnaposabb", "Sunniest"), first.v < 1 ? "–" : big(first.v), first.v < 1 ? t("most mindenhol éjszaka van", "it is night everywhere") : nm(first.z)) + cell("avg", avg, big(all.mean), t("a talajra érkező sugárzás", "reaching the ground")) + made("solar", t("Naperőművek", "Solar plants"))
            : cell("hi", t("Legesősebb", "Wettest"), first.v < 0.05 ? "–" : big(first.v), first.v < 0.05 ? t("sehol sem esik", "it is dry everywhere") : nm(first.z)) + cell("part", t("Ennyi helyen esik", "Falling on"), pc(100 * all.part), t("a szárazföld aránya", "of the land area")) + cell("cloud", t("Felhőzet", "Cloud cover"), pc(whole(m, "cloud", p, map.spots, 0).mean), t("Európa átlaga", "European average"));
    }
    function facts() {
      const when = (x) => date(m.ts[x.i]) + " " + clock(m.ts[x.i]), s = (x) => N(shown(kind, x.v), DIGITS[kind]) + " " + UNIT(), hi = ahead(m, kind, map.spots, 1), lo = kind === "temp" ? ahead(m, kind, map.spots, -1) : null; if (!hi) return;
      q(".eh-say").textContent = kind === "temp" ? t("A következő két napban a legmelegebb: " + nm(hi.z) + ", " + s(hi) + " (" + when(hi) + "). A leghidegebb: " + nm(lo.z) + ", " + s(lo) + " (" + when(lo) + ").", "Warmest over the next two days: " + nm(hi.z) + ", " + s(hi) + " (" + when(hi) + "). Coldest: " + nm(lo.z) + ", " + s(lo) + " (" + when(lo) + ").")
        : kind === "wind" ? t("A következő két nap legerősebb szele: " + nm(hi.z) + ", " + s(hi) + " (" + when(hi) + ").", "Strongest wind over the next two days: " + nm(hi.z) + ", " + s(hi) + " (" + when(hi) + ").")
          : kind === "sun" ? t("A következő két nap legerősebb napsütése: " + nm(hi.z) + ", " + s(hi) + " (" + when(hi) + ").", "Strongest sunshine over the next two days: " + nm(hi.z) + ", " + s(hi) + " (" + when(hi) + ").")
            : t("A következő két nap legnagyobb csapadéka: " + nm(hi.z) + ", " + s(hi) + " (" + when(hi) + ").", "Heaviest precipitation over the next two days: " + nm(hi.z) + ", " + s(hi) + " (" + when(hi) + ").");
      const theme = doc.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark", [a, b] = SCALE[kind], f = kind === "wind" ? 3.6 : 1, bar = []; for (let i = 0; i <= 12; i++) { const c = tone(theme, kind, a + (b - a) * i / 12); bar.push("rgba(" + c.slice(0, 3).map(Math.round).join(",") + "," + Math.max(0.15, c[3]).toFixed(2) + ")"); }
      q(".em-key").innerHTML = '<i style="background:linear-gradient(90deg,' + bar.join(",") + ')"></i>' + TICKS[kind].map((x) => '<span style="left:' + (100 * (x / f - a) / (b - a)).toFixed(1) + '%">' + N(x) + "</span>").join("") + "<b>" + UNIT() + "</b>";
      q(".em-note").textContent = kind === "rain" ? t("Vonal: eső, pötty: hó. Szürke fátyol: felhő.", "Lines: rain, dots: snow. Grey veil: cloud.") : t("A csíkok a szél irányában mozognak, a szám az ország átlaga.", "The streaks move with the wind; the number is the country average.");
      q(".eh-src").innerHTML = t("Időjárási modell, nem műszeres mérés. Forrás: ", "Weather model, not instrument readings. Source: ") + '<a href="https://open-meteo.com/" rel="noopener">Open-Meteo.com</a> (CC BY 4.0), ' + date(m.made) + " " + clock(m.made) + ".";
      box.setAttribute("aria-label", t({ wind: "A szél térképe", temp: "A hőmérséklet térképe", sun: "A napsugárzás térképe", rain: "A csapadék térképe" }[kind], { wind: "Wind map", temp: "Temperature map", sun: "Solar radiation map", rain: "Precipitation map" }[kind]) + ". " + q(".eh-say").textContent);
    }
    function label() {
      const x = near(p) ? ms(m.now) : Math.round(ms(p) / HOUR) * HOUR, what = near(p) ? t("most", "now") : p < m.now ? t("elmúlt óra", "past hour") : t("előrejelzés", "forecast"); out.innerHTML = "<b>" + date(x) + " " + clock(x) + "</b><small>" + what + "</small>"; range.value = p; range.setAttribute("aria-valuetext", out.textContent.replace(/(\d\d:\d\d)/, "$1, "));
      btn.classList.toggle("run", !!run); btn.setAttribute("aria-label", run ? t("Megállítás", "Pause") : t("A három nap lejátszása", "Play the three days")); range.setAttribute("aria-label", t("Időpont", "Time"));
      const sig = kind + (p * 5 | 0) + en(); if (sig !== told) { told = sig; words(); }
    }
    const go = (x) => { p = x; map.draw(p); label(); }, stop = () => { run = 0; told = ""; go(Math.round(p * 10) / 10); };
    function start() { map.hide(); run = 1; if (near(p) || p >= m.n - 1.01) p = 0; if (still) { const tick = () => { if (!run) return; if (p >= m.n - 1) return stop(); go(Math.min(m.n - 1, Math.floor(p) + 1)); root.setTimeout(tick, 450); }; tick(); } label(); }
    map = chart(box, { m, en, still, step(dt) { if (!run) return; p = Math.min(m.n - 1, p + dt * 1.5); map.draw(p); label(); if (p >= m.n - 1) { stop(); } }, away() { if (run) { run = 0; go(home); } } });
    range.min = 0; range.max = m.n - 1; range.step = 0.1; q(".em-now").style.setProperty("--q", m.now / (m.n - 1)); q(".em-now").textContent = t("most", "now");
    btn.addEventListener("click", () => (run ? stop() : start())); range.addEventListener("input", () => { run = 0; go(Math.abs(+range.value - m.now) < 0.25 ? home : +range.value); });
    const redo = () => { told = ""; q(".em-now").textContent = t("most", "now"); facts(); label(); map.paint(); }; doc.addEventListener("gf-language", redo); doc.addEventListener("gf-theme", redo);
    let w = 0; const fit = () => { if (box.clientWidth !== w) { w = box.clientWidth; map.paint(); } }; if (root.ResizeObserver) new ResizeObserver(() => root.requestAnimationFrame(fit)).observe(box); else root.addEventListener("resize", fit);
    box.setAttribute("role", "img"); facts(); map.layer(kind); go(p); return { stop, map, m, layer(k) { if (k !== kind) { kind = k; told = ""; map.layer(k); facts(); } label(); } };
  }
  return { model, refine, spline, read, point, means, whole, ranked, ahead, tone, side, mount, LAYERS, SCALE, F };
});
