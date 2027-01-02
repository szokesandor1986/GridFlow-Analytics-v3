/* EuroPhase – GFAtlas: a nagyítható adattérképek közös motorja (E72). Országok kitöltése folytonos, számszerű színskálával, jelmagyarázat, feliratok ütközés nélkül,
   nagyítás és mozgatás (egér, ujj, billentyűzet), idővonal a térképpel együtt mozgó görbékkel, teljes képernyő. Adatot nem ismer: a hívó adja a számokat (gfeuwx.js, gfeugaz.js, gfgaznet.js).
   Térkép: gfeumap.js; nagyításkor a részletes gfeumap10.js (Natural Earth). A számoló rész tiszta (tests/test_gfatlas.js). Global: GFAtlas. */
(function (root, make) {
  const node = typeof module === "object" && module.exports, api = make(root, node ? require("./gfeumap.js") : root.GFEuMap);
  if (node) module.exports = api; root.GFAtlas = api;
})(typeof window !== "undefined" ? window : globalThis, function (root, M) {
  "use strict";
  const num = (v) => typeof v === "number" && isFinite(v), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ================================================================ színskála
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)), gam = (v) => Math.round(255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055, 0, 1));
  const toLab = (h) => { const [r, g, b] = hex(h).map(lin), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
  const fromLab = ([L, a, b]) => { const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3); return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(gam); };
  /** Színsor 256 lépésben; a közbenső színek egyenletes világossággal (OKLab) váltanak. Vissza: [[r,g,b], …] */
  function ramp(list) { const q = list.map(toLab), n = q.length - 1; return Array.from({ length: 256 }, (_, i) => { const x = i / 255 * n, a = Math.min(n - 1, Math.floor(x)), t = x - a; return fromLab(q[a].map((v, j) => v + (q[a + 1][j] - v) * t)); }); }
  /** Kerek felső határ: legalább v, két értékes jeggyel. */
  function nice(v) { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((x) => +(x * p).toPrecision(3)).find((x) => x >= v - 1e-9); }
  /** Számszerű színskála. o: { min, max, colors, pow, div }. pow < 1: a kis értékek jobban szétválnak, ezért a jelmagyarázat beosztása nem egyenletes. div: nulla középpontú. */
  function scale(o) {
    const lut = ramp(o.colors), css = lut.map((c) => "rgb(" + c.join() + ")"), pw = o.pow || 1, lo = o.div ? -o.max : o.min || 0, hi = o.max;
    const pos = (v) => (o.div ? 0.5 + 0.5 * Math.sign(v) * Math.pow(clamp(Math.abs(v) / hi, 0, 1), pw) : Math.pow(clamp((v - lo) / (hi - lo), 0, 1), pw)), at = (v) => Math.round(pos(v) * 255);
    /** Beosztás: kerek számok, legalább gap távolságra egymástól (a sáv hosszának aránya). */
    function ticks(gap) {
      const g = gap || 0.13, out = o.div ? [0] : [lo], add = (v) => { if (v <= hi + 1e-9 && out.every((q) => Math.abs(pos(q) - pos(v)) >= g)) out.push(+v.toPrecision(4)); }; add(hi); const top = Math.floor(Math.log10(hi - Math.max(0, lo)));
      for (let e = top; e >= top - 2; e--) [5, 2, 1, 3, 4].forEach((d) => add(d * Math.pow(10, e))); const all = o.div ? out.concat(out.filter((v) => v > 0).map((v) => -v)) : out; return all.sort((a, b) => a - b);
    }
    return { min: lo, max: hi, div: !!o.div, pos, ticks, color: (v) => (num(v) ? css[at(v)] : null), rgb: (v) => lut[at(v)], css: (dir) => "linear-gradient(" + (dir || "90deg") + "," + Array.from({ length: 17 }, (_, i) => css[Math.round(i * 255 / 16)]).join() + ")" };
  }
  /** Melyik felirat fér ki: elsőbbség szerint, egymást nem takarva. list: [{x, y, w, h, rank}], taken: már foglalt téglalapok [x1, y1, x2, y2] → a megmaradók. */
  function place(list, W, H, taken) {
    const used = (taken || []).slice(); return list.slice().sort((a, b) => b.rank - a.rank).filter((q) => {
      const r = [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2]; if (!q.must && (r[0] < 2 || r[1] < 2 || r[2] > W - 2 || r[3] > H - 2)) return false; if (used.some((u) => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) return false; used.push(r); return true;
    });
  }
  /** Két időpont között egyenletesen; ha az egyik hiányzik, a megvan időponthoz közelebb eső félben annak értéke, egyébként null. */
  function between(v, p) { const a = Math.floor(p), k = p - a, x = v[a], y = v[a + 1]; if (k < 1e-6) return num(x) ? x : null; if (num(x) && num(y)) return x + (y - x) * k; if (num(x) && k < 0.5) return x; return num(y) && k >= 0.5 ? y : null; }

  // ================================================================ térkép
  /** Egy terület alakjainak kulcsai: a részletes alaptérképen Németország és Luxemburg külön alak; a terület „fine” listája mondja meg, ha ott más kell. */
  const APART = { DE_LU: ["DE", "LU"] }, keys = (u, hi) => (hi ? u.fine || u.shapes.reduce((a, q) => a.concat(APART[q] || q), []) : u.shapes);
  let fine = null;                                                                 // a részletes alakok: egyszer töltődik, minden térkép közösen használja
  const loadFine = () => fine || (fine = new Promise((ok) => { const s = root.document.createElement("script"); s.src = root.GF.at("assets/gfeumap10.js"); s.onload = () => ok(root.GFEuMap10 || null); s.onerror = () => { fine = null; ok(null); }; root.document.head.append(s); }));
  /**
   * Térkép egy dobozban. o: { en(), still, view:{wide,narrow:[x,y,w,h]}, units:[{id, shapes, x, y, r}], fill(u) → css | null (nincs adat) | undefined (nem tartozik ide), label(u) → {v, n, rank}|null,
   *   under(c,g), over(c,g), tip(u, pt) → html, point(px,py,touch) → {html, id, x, y}|null, pick(id|null, hit), lines, moving(), step(dt), zoomed(z), max }
   * Vissza: { paint, select, zoom, fit, view, seen, hide, units }
   */
  function map(box, o) {
    const doc = box.ownerDocument, mk = (t, c) => { const e = doc.createElement(t); if (c) e.className = c; return e; }, cv = mk("canvas"), base = mk("canvas"), ink = mk("canvas"), tip = mk("div", "eu-tip"), c = cv.getContext("2d"), b = base.getContext("2d"), l = ink.getContext("2d");
    const ctl = mk("div", "at-zoom"); ctl.setAttribute("data-gf-nocap", ""); ctl.setAttribute("role", "group"); cv.setAttribute("aria-hidden", "true"); box.textContent = ""; box.append(cv, ctl, tip); box.tabIndex = 0; box.setAttribute("role", "application");
    ctl.innerHTML = '<button type="button" data-z="in">+</button><button type="button" data-z="out">−</button><button type="button" data-z="all"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>';
    let W = 0, H = 0, dpr = 1, k0 = 1, k = 1, v = [0, 0], z = 1, at = null, sig = "", C = {}, sel = null, hot = null, raf = 0, prev = 0, on = false, set = null, U = o.units, want = 0; const max = o.max || 9, t = (hu, e) => (o.en() ? e : hu);
    // ---- alakok: a durva vagy a részletes készlet
    function shapes(D, hi) {
      const s = { hi, f: hi ? D.scale : 0.1, far: new Path2D(), all: new Path2D(), lakes: hi ? new Path2D(D.lakes) : null, p: {} }, whole = D.outline || {}; Object.keys(D.ctx).forEach((q) => s.far.addPath(new Path2D(D.ctx[q])));
      s.of = (key) => s.p[key] || (s.p[key] = new Path2D(D.shapes[key] || whole[key] || "")); const kids = new Set(Object.keys(M.parent || {})); Object.keys(D.shapes).filter((q) => !kids.has(q)).concat(hi ? [] : Object.keys(whole)).forEach((q) => s.all.addPath(s.of(q)));
      s.unit = (u) => { const list = keys(u, hi), id = "§" + list.join(); if (!s.p[id]) { s.p[id] = new Path2D(); list.forEach((q) => s.p[id].addPath(s.of(q))); } return s.p[id]; }; return s;
    }
    const low = shapes(M, false); set = low;
    function colors() { const q = root.getComputedStyle(box); ["sea", "land", "far", "line", "coast", "none", "halo", "ink", "ink2", "sel", "grat"].forEach((n) => { C[n] = q.getPropertyValue("--at-" + n).trim(); }); C.font = q.fontFamily || "sans-serif"; }
    function size() {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return false; if (w === W && h === H) return true; W = w; H = h; dpr = Math.min(2, root.devicePixelRatio || 1);
      [cv, base, ink].forEach((x) => { x.width = Math.round(w * dpr); x.height = Math.round(h * dpr); }); const f = frame(); k0 = Math.min(w / f[2], h / f[3]); if (!at) at = [f[0] + f[2] / 2, f[1] + f[3] / 2]; move(z, at); return true;
    }
    const frame = () => (W < 700 ? o.view.narrow : o.view.wide);
    function move(nz, to) {
      const f = frame(); z = clamp(nz, 1, max); k = k0 * z; const hw = W / 2 / k, hh = H / 2 / k, lim = (q, a, n, half) => (half * 2 >= n ? a + n / 2 : clamp(q, a + half, a + n - half)); at = [lim(to[0], f[0] - 30, f[2] + 60, hw), lim(to[1], f[1] - 20, f[3] + 40, hh)]; if (z <= 1.001) at = [f[0] + f[2] / 2, f[1] + f[3] / 2]; v = [at[0] - hw, at[1] - hh]; sig = "";
      ctl.children[0].disabled = z >= max - 0.01; ctl.children[1].disabled = ctl.children[2].disabled = z <= 1.001; box.classList.toggle("zoomed", z > 1.001); box.dataset.zoom = z.toFixed(2); if (!set.hi && k >= 2.1) loadFine().then((D) => { if (D && !set.hi) { set = shapes(D, true); sig = ""; paint(); box.dataset.fine = "1"; } });
    }
    const g = { get W() { return W; }, get H() { return H; }, get k() { return k; }, get z() { return z; }, get v() { return v; }, get dpr() { return dpr; }, C, X: (x) => (x - v[0]) * k, Y: (y) => (y - v[1]) * k, geo(x, f) { const s = k * dpr * (f || 1); x.setTransform(s, 0, 0, s, -v[0] * k * dpr, -v[1] * k * dpr); }, flat(x) { x.setTransform(dpr, 0, 0, dpr, 0, 0); }, path: (u) => set.unit(u), get fine() { return set.hi; }, get f() { return set.f; } };
    const geo = (x) => { g.geo(x, set.f); x.lineJoin = "round"; }, px = (n) => n / k / set.f;
    function hatch(x) { const p = doc.createElement("canvas"), q = Math.round(7 * dpr), h = p.getContext("2d"); p.width = p.height = q; h.fillStyle = C.land; h.fillRect(0, 0, q, q); h.strokeStyle = C.none; h.lineWidth = 1.2 * dpr; h.beginPath(); [-1, 0, 1].forEach((e) => { h.moveTo(e * q, q); h.lineTo(e * q + q, 0); }); h.stroke(); const r = x.createPattern(p, "repeat"), a = x.getTransform(); r.setTransform(new root.DOMMatrix([a.a, a.b, a.c, a.d, a.e, a.f]).inverse()); return r; }
    /** A mozdulatlan részek (tenger, fokhálózat, háttérországok; határok): csak nézet- vagy témaváltáskor rajzolódnak. */
    function ground() {
      const s = [W, H, z.toFixed(4), v.map((q) => q.toFixed(2)), C.land, set.hi, o.border && o.border()].join("|"); if (s === sig) return; sig = s; b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = C.sea; b.fillRect(0, 0, base.width, base.height);
      if (o.grid) { g.geo(b, 1); b.strokeStyle = C.grat; b.lineWidth = 0.7 / k; b.beginPath(); o.grid.forEach((q) => q.forEach((p, i) => (i ? b.lineTo(p[0], p[1]) : b.moveTo(p[0], p[1])))); b.stroke(); }
      geo(b); b.fillStyle = C.far; b.fill(set.far, "evenodd"); b.fillStyle = C.land; b.fill(set.all, "evenodd");
      l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, ink.width, ink.height); geo(l); if (set.lakes) { l.fillStyle = C.sea; l.fill(set.lakes, "evenodd"); } l.strokeStyle = C.coast; l.lineWidth = px(0.6); l.globalAlpha = 0.5; l.stroke(set.far); l.globalAlpha = 1; l.strokeStyle = (o.border && o.border()) || C.line; l.lineWidth = px(z > 2.5 ? 1.2 : 0.9); l.stroke(set.all);
    }
    function outline(id, w, color) { const u = U.filter((q) => q.id === id || q.c === id); if (!u.length) return; geo(c); u.forEach((q) => { const p = set.unit(q); c.lineWidth = px(w + 2.6); c.strokeStyle = C.halo; c.stroke(p); }); u.forEach((q) => { c.lineWidth = px(w); c.strokeStyle = color; c.stroke(set.unit(q)); }); }
    function paint() {
      if (!size()) return; if (!C.land) colors(); ground(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.drawImage(base, 0, 0); if (o.under) { g.flat(c); o.under(c, g); }
      geo(c); let pat = null; under = {}; U.forEach((u) => { const q = o.fill(u); if (q === undefined) return; under[u.id] = q; c.fillStyle = q || (pat = pat || hatch(c)); c.fill(set.unit(u), "evenodd"); });
      if (o.field) { g.flat(c); o.field(c, g); } c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(ink, 0, 0); if (hot && hot !== sel) outline(hot, 1.1, C.ink2); if (sel) outline(sel, 2, C.sel); g.flat(c); if (o.over) o.over(c, g); labels(); bar();
    }
    /** A felirat színe: sötét kitöltésen világos, világoson sötét; a szegélye a kitöltés színe, így a szám nem mosódik el. */
    let under = {}; const tone = (id) => { const a = under[id] && String(under[id]).match(/[\d.]+/g); if (!a || a.length < 3) return { ink: C.ink, soft: C.ink2, halo: C.halo }; const l = (0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]) / 255, dark = l < 0.47; return { ink: dark ? "#ffffff" : "#0d141b", soft: dark ? "#eef2f6" : "#2a3640", halo: under[id] }; };
    function labels() {
      if (!o.label) return; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; const list = [];
      U.forEach((u) => {
        const q = o.label(u, g); if (!q) return; const room = u.r * k, big = clamp(room * 0.62, 11.5, z > 2 ? 19 : 17), own = u.id === sel || u.c === sel; c.font = "650 " + big.toFixed(1) + "px " + C.font; const w = c.measureText(q.v).width; let name = "", nw = 0, ns = 11; if (q.n && room > 15) { c.font = "500 " + ns + "px " + C.font; name = q.n; nw = c.measureText(name).width; if (nw > room * 2.15 && q.s) { name = q.s; nw = c.measureText(name).width; } }
        if (!own && Math.max(w, nw) > room * 2.5) return; const bar_ = q.parts ? 5 : 0; let sub = "", sw = 0; if (q.d && name && room > 21) { c.font = "500 11px " + C.font; sw = c.measureText(q.d).width; if (sw < room * 2.3) sub = q.d; else sw = 0; } let h = big + (name ? ns + 2 : 0) + bar_; if (sub) { if (g.Y(u.y) - h / 2 < 11 || g.Y(u.y) + h / 2 > H - 11) { sub = ""; sw = 0; } else h += 13; } list.push({ t: tone(u.id), sub, x: g.X(u.x), y: g.Y(u.y), w: Math.max(w, nw, sw, q.parts ? 24 : 0) + 6, h: h + 2, rank: (own ? 1e9 : 0) + (q.rank || 0), q, big, name, ns, bar: bar_ });
      });
      place(list, W, H, panels()).forEach((p) => {
        let y = p.y - p.h / 2 + 1; if (p.name) { c.font = "500 " + p.ns + "px " + C.font; say(p.name, p.x, y + p.ns / 2, p.t.soft, 2.6, p.t.halo); y += p.ns + 2; } c.font = "650 " + p.big.toFixed(1) + "px " + C.font; say(p.q.v, p.x, y + p.big / 2, p.t.ink, 3.2, p.t.halo); y += p.big; if (p.sub) { c.font = "500 11px " + C.font; say(p.sub, p.x, y + 6.5, p.t.soft, 2.6, p.t.halo); y += 13; }
        if (p.bar) { let x = p.x - 11; const all = p.q.parts.reduce((s, a) => s + Math.max(0, a[0]), 0); if (all > 0) { c.fillStyle = C.halo; c.fillRect(x - 1, y, 24, 5); p.q.parts.forEach((a) => { const w = 22 * Math.max(0, a[0]) / all; c.fillStyle = a[1]; c.fillRect(x, y + 1, w, 3); x += w; }); } }
      });
    }
    /** A térkép fölött álló dobozok (jelmagyarázat, nagyító): alájuk nem kerül felirat. */
    const panels = () => [box.parentNode.querySelector(".at-key"), ctl].filter((e) => e && root.getComputedStyle(e).position === "absolute").map((e) => [e.offsetLeft - 4, e.offsetTop - 4, e.offsetLeft + e.offsetWidth + 4, e.offsetTop + e.offsetHeight + 4]);
    function say(s, x, y, color, halo, edge) { c.lineWidth = halo; c.strokeStyle = edge || C.halo; c.globalAlpha = 0.85; c.strokeText(s, x, y); c.globalAlpha = 1; c.fillStyle = color; c.fillText(s, x, y); } g.say = say;
    /** Lépték a jobb alsó sarokban; a vetület területtartó, ezért a térkép közepén pontos. */
    function bar() { if (W < 520 || o.bar === false) return; const km = 7.4263, n = [25, 50, 100, 200, 500].filter((q) => q / km * k < 130).pop() || 25, w = n / km * k, x = W - 62 - w, y = H - 16; c.strokeStyle = C.ink2; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y - 4); c.stroke(); c.font = "500 11px " + C.font; c.textAlign = "center"; c.textBaseline = "alphabetic"; say(n + " km", x + w / 2, y - 5, C.ink2, 2.5); }
    // ---- mutató, érintés, billentyűzet
    const spot = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, world = (p) => [p[0] / k + v[0], p[1] / k + v[1]];
    function hit(p, touch) { const q = o.point && o.point(p[0], p[1], touch, g); if (q) return q; c.setTransform(1, 0, 0, 1, 0, 0); const a = world(p).map((x) => x / set.f), u = U.find((x) => c.isPointInPath(set.unit(x), a[0], a[1], "evenodd")); return u ? { u, id: u.c || u.id } : null; }
    const hide = () => { tip.className = "eu-tip"; if (hot) { hot = null; paint(); } };
    function show(h, p) { const html = h.html || (h.u && o.tip ? o.tip(h.u) : ""); if (!html) return hide(); tip.innerHTML = html; tip.className = "eu-tip on"; const a = tip.offsetWidth, d = tip.offsetHeight; tip.style.left = clamp(p[0] + 14 + a > W - 6 ? p[0] - a - 14 : p[0] + 14, 6, Math.max(6, W - a - 6)) + "px"; tip.style.top = clamp(p[1] - d - 12, 4, Math.max(4, H - d - 4)) + "px"; const id = h.id || null; if (id !== hot) { hot = id; paint(); } }
    const fingers = new Map(); let drag = null, moved = false;
    box.addEventListener("pointerdown", (e) => { if (e.target.closest(".at-zoom")) return; fingers.set(e.pointerId, spot(e)); moved = false; if (fingers.size === 2) { const q = [...fingers.values()]; drag = { two: Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]), z, w: world([(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2]) }; } else if (fingers.size === 1 && e.button === 0) drag = { p: spot(e), at: at && at.slice() }; });
    box.addEventListener("pointermove", (e) => {
      const p = spot(e); if (fingers.has(e.pointerId)) fingers.set(e.pointerId, p);
      if (drag && drag.two && fingers.size === 2) { const q = [...fingers.values()], d = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]), m = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2]; moved = true; const nz = clamp(drag.z * d / drag.two, 1, max), nk = k0 * nz; move(nz, [drag.w[0] - (m[0] - W / 2) / nk, drag.w[1] - (m[1] - H / 2) / nk]); hide(); paint(); return; }
      if (drag && drag.p && z > 1.001) { const dx = p[0] - drag.p[0], dy = p[1] - drag.p[1]; if (!moved && Math.hypot(dx, dy) < 5) return; if (!moved) { moved = true; box.classList.add("drag"); try { box.setPointerCapture(e.pointerId); } catch (x) { /* már elengedte */ } } tip.className = "eu-tip"; move(z, [drag.at[0] - dx / k, drag.at[1] - dy / k]); paint(); return; }
      if (e.pointerType !== "mouse" || e.target.closest(".at-zoom")) return; const h = hit(p); box.style.cursor = h ? "pointer" : ""; if (h) show(h, p); else hide();
    });
    const up = (e) => { fingers.delete(e.pointerId); if (!fingers.size) { drag = null; box.classList.remove("drag"); } }; box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up); box.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hide(); });
    box.addEventListener("click", (e) => { if (e.target.closest(".at-zoom") || moved) return; const p = spot(e), h = hit(p, e.pointerType !== "mouse"); if (o.pick) o.pick(h ? h.id || null : null, h); if (h) show(h, p); else hide(); });
    box.addEventListener("dblclick", (e) => { if (!e.target.closest(".at-zoom")) { e.preventDefault(); by(2, spot(e)); } });
    box.addEventListener("wheel", (e) => { if (!e.ctrlKey && !box.closest(".at.full")) return; e.preventDefault(); by(Math.exp(-clamp(e.deltaY, -60, 60) / 200), spot(e)); }, { passive: false });
    function by(f, p) { const nz = clamp(z * f, 1, max), q = p || [W / 2, H / 2], w = world(q), nk = k0 * nz; hide(); move(nz, [w[0] - (q[0] - W / 2) / nk, w[1] - (q[1] - H / 2) / nk]); paint(); if (o.zoomed) o.zoomed(z); }
    ctl.addEventListener("click", (e) => { const q = e.target.closest("[data-z]"); if (!q) return; const a = q.getAttribute("data-z"); if (a === "all") { move(1, at); paint(); if (o.zoomed) o.zoomed(z); } else by(a === "in" ? 1.7 : 1 / 1.7); });
    box.addEventListener("keydown", (e) => { const s = 60 / k, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (m && z > 1.001) move(z, [at[0] + m[0], at[1] + m[1]]), paint(); else if (e.key === "+" || e.key === "=") by(1.7); else if (e.key === "-") by(1 / 1.7); else if (e.key === "0") by(1 / z); else if (e.key === "Escape" && sel) { if (o.pick) o.pick(null, null); } else return; e.preventDefault(); });
    function words() { ctl.setAttribute("aria-label", t("A térkép nagyítása", "Map zoom")); ["Nagyítás", "Kicsinyítés", "Egész Európa"].forEach((s, i) => { const x = t(s, ["Zoom in", "Zoom out", "All of Europe"][i]); ctl.children[i].setAttribute("aria-label", x); ctl.children[i].title = x; }); box.setAttribute("aria-label", (o.name ? o.name() + ". " : "") + t("Térkép. Nagyítás: plusz és mínusz gomb; mozgatás: nyilak. Országot a térkép melletti listából is választhatsz.", "Map. Zoom with plus and minus, pan with the arrow keys. You can also choose a country from the list beside the map.")); }
    // ---- mozgás: csak a képernyőn, csak ha kell, másodpercenként legfeljebb 30 kép
    const loop = (ts) => { raf = 0; if (!on || !(o.moving && o.moving())) { prev = 0; return; } raf = root.requestAnimationFrame(loop); if (ts - prev < 32) return; const dt = Math.min(0.1, (ts - (prev || ts)) / 1000); prev = ts; if (o.step) o.step(dt); paint(); }, wake = () => { if (on && !raf && !doc.hidden && o.moving && o.moving()) { prev = 0; raf = root.requestAnimationFrame(loop); } };
    const s = { seen: false, paint, hide, wake, g, get zoom() { return z; }, get sel() { return sel; }, set units(list) { U = list; }, get units() { return U; }, select(id) { sel = id || null; box.dataset.sel = sel || ""; paint(); }, by, fine: () => loadFine(), words,
      view(nz, to) { size(); move(nz, to); paint(); if (o.zoomed) o.zoomed(z); }, center: () => at && at.slice(),
      /** Egy ország kitöltse a térképet. */
      /** A terület most látható kitöltése: [r, g, b], vagy null, ha nincs adata. */
      fillOf(id) { const a = under[id] && String(under[id]).match(/[\d.]+/g); return a && a.length > 2 ? a.slice(0, 3).map(Number) : null; },
      fit(id) { const u = U.find((q) => q.id === id || q.c === id); if (!u || !size()) return; s.view(clamp(Math.min(W, H) * 0.3 / (u.r * k0), 1, max), [u.x, u.y]); } };
    if (root.IntersectionObserver) new IntersectionObserver((es) => { on = s.seen = es[es.length - 1].isIntersecting; if (on) { paint(); wake(); } else if (o.away) o.away(); }, { threshold: 0.05 }).observe(box); else on = s.seen = true;
    doc.addEventListener("visibilitychange", () => { if (!doc.hidden) wake(); }); doc.addEventListener("gf-theme", () => { C.land = ""; sig = ""; if (o.theme) o.theme(); paint(); }); doc.addEventListener("gf-language", () => { words(); });
    let was = ""; const fit = () => { const q = box.clientWidth + "x" + box.clientHeight; if (q !== was) { was = q; paint(); } }; if (root.ResizeObserver) new ResizeObserver(() => root.requestAnimationFrame(fit)).observe(box); else root.addEventListener("resize", fit);
    words(); return s;
  }

  // ================================================================ jelmagyarázat
  /** host: doboz; o: { s (scale), title, unit, fmt(v), none (a hiány felirata), mark (érték) , over (a skála vége nyitott) } */
  function legend(host, o) {
    const esc = root.GF.esc; if (!o.s) { host.innerHTML = o.html || ""; return; }
    host.innerHTML = '<p class="h"><b>' + esc(o.title) + "</b> <span>" + esc(o.unit) + '</span></p><div class="bar" style="background:' + o.s.css() + '"><i hidden></i></div><div class="ax">' + o.s.ticks(o.gap).map((v) => '<span style="left:' + (100 * o.s.pos(v)).toFixed(1) + '%">' + o.fmt(v) + "</span>").join("") + "</div>" + (o.none ? '<p class="n"><i></i>' + esc(o.none) + "</p>" : "") + (o.extra || "");
    mark(host, o.s, o.mark);
  }
  function mark(host, s, v) { const i = host.querySelector(".bar i"); if (!i) return; i.hidden = !num(v); if (num(v)) i.style.left = (100 * s.pos(v)).toFixed(1) + "%"; }

  // ================================================================ idővonal: görbe és csúszka egyben
  /**
   * host: doboz. o: { en(), n (utolsó index), from, series:[{id, color, v, area, dash}], unit, fmt(v), label(i) (időpont), ticks(W) → [{i, text}], zero (nulla középvonal), max, min, bands:[[a,b]], go(i), at, aria }
   * Vissza: { set(p), draw() }. A csúszka valódi input, ezért billentyűzettel és képernyőolvasóval is működik.
   */
  function time(host, get) {
    const doc = host.ownerDocument, pic = doc.createElement("div"), range = doc.createElement("input"), tip = doc.createElement("div"); pic.className = "pic"; tip.className = "eu-tip"; range.type = "range"; range.step = 1; host.textContent = ""; host.append(pic, range, tip); let o = null, X = null, Y = null, top = 8, bot = 0, L = 40, R = 12;
    function draw() {
      o = get(); const W = host.clientWidth, H = host.clientHeight; if (!W || !o) return; bot = H - 20; L = o.left || 40; let hi = o.max, lo = o.min; if (hi == null) { hi = 0; o.series.forEach((s) => { for (let i = o.from; i <= o.n; i++) if (num(s.v[i])) hi = Math.max(hi, s.v[i]); }); hi = nice(hi || 1); } if (lo == null) { lo = 0; if (o.zero) { o.series.forEach((s) => { for (let i = o.from; i <= o.n; i++) if (num(s.v[i])) lo = Math.min(lo, s.v[i]); }); lo = lo < 0 ? -nice(-lo) : 0; } }
      X = (i) => L + (W - L - R) * (i - o.from) / Math.max(1, o.n - o.from); Y = (v) => bot - (bot - top) * (v - lo) / (hi - lo); let s = ""; (o.bands || []).forEach((q) => { s += '<rect class="band" x="' + X(q[0]).toFixed(1) + '" y="' + top + '" width="' + Math.max(0, X(q[1]) - X(q[0])).toFixed(1) + '" height="' + (bot - top) + '"/>'; });
      const marks = lo < 0 ? [lo, 0, hi] : H > 84 ? [0, hi / 2, hi].map((q) => lo + q * (hi - lo) / hi) : [lo, hi]; marks.forEach((q) => { s += '<line class="g' + (q === 0 && lo < 0 ? " z" : "") + '" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(q).toFixed(1) + '" y2="' + Y(q).toFixed(1) + '"/><text class="y" x="' + (L - 6) + '" y="' + (Y(q) + 4).toFixed(1) + '">' + o.fmt(q) + "</text>"; });
      let far = -99; o.ticks(W - L - R).forEach((q) => { const x = X(q.i); s += '<line class="t" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + bot + '" y2="' + (bot + 4) + '"/>'; if (x - far > (q.w || 40) && x < W - R - 8) { s += '<text class="' + (q.b ? "b" : "") + '" x="' + (x + 3).toFixed(1) + '" y="' + (H - 4) + '">' + q.text + "</text>"; far = x; } });
      o.series.forEach((q) => { let d = "", a = "", open = -1; for (let i = o.from; i <= o.n + 1; i++) { const v = i <= o.n && num(q.v[i]) ? q.v[i] : null; if (v == null) { if (open >= 0) { a += "L" + X(i - 1).toFixed(1) + " " + Y(Math.max(0, lo)).toFixed(1) + "L" + X(open).toFixed(1) + " " + Y(Math.max(0, lo)).toFixed(1) + "Z"; if (open === i - 1) s += '<circle cx="' + X(open).toFixed(1) + '" cy="' + Y(q.v[open]).toFixed(1) + '" r="1.6" style="fill:' + q.color + '"/>'; } open = -1; continue; } const p = X(i).toFixed(1) + " " + Y(v).toFixed(1); d += (open < 0 ? "M" : "L") + p; a += (open < 0 ? "M" : "L") + p; if (open < 0) open = i; } s += (q.area ? '<path class="a" style="fill:' + q.color + '" d="' + a + '"/>' : "") + '<path class="l' + (q.dash ? " dash" : "") + '" style="stroke:' + q.color + '" d="' + d + '"/>'; });
      pic.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img">' + s + '<g class="p"><line y1="' + (top - 5) + '" y2="' + bot + '"/>' + o.series.map((q) => '<circle r="3.6" style="fill:' + q.color + '"/>').join("") + "</g></svg>"; pic.firstChild.setAttribute("aria-label", o.aria || ""); range.min = o.from; range.max = o.n; range.style.left = (L - 9) + "px"; range.style.width = (W - L - R + 18) + "px"; range.setAttribute("aria-label", o.slider || ""); set(o.at);
    }
    function set(p) { if (!o || !X) return; const i = Math.round(p), a = pic.querySelector(".p"); if (!a) return; a.setAttribute("transform", "translate(" + X(p).toFixed(1) + ",0)"); o.series.forEach((q, j) => { const v = between(q.v, p), e = a.children[j + 1]; e.style.display = v == null ? "none" : ""; if (v != null) e.setAttribute("cy", Y(v).toFixed(1)); }); if (+range.value !== i) range.value = i; range.setAttribute("aria-valuetext", o.label(i)); }
    range.addEventListener("input", () => { if (o) o.go(+range.value); });
    host.addEventListener("pointermove", (e) => { if (!o || e.pointerType !== "mouse" || e.buttons) { tip.className = "eu-tip"; return; } const r = host.getBoundingClientRect(), W = host.clientWidth, i = Math.round(o.from + (e.clientX - r.left - L) / (W - L - R) * (o.n - o.from)); if (i < o.from || i > o.n) { tip.className = "eu-tip"; return; } tip.innerHTML = o.tip ? o.tip(i) : ""; tip.className = "eu-tip on"; const w = tip.offsetWidth; tip.style.left = clamp(X(i) + 12 + w > W ? X(i) - w - 12 : X(i) + 12, 0, Math.max(0, W - w)) + "px"; tip.style.top = Math.min(0, host.clientHeight - tip.offsetHeight) + "px"; });
    host.addEventListener("pointerleave", () => { tip.className = "eu-tip"; }); let w = 0; const fit = () => { const q = host.clientWidth * 1e4 + host.clientHeight; if (q !== w) { w = q; draw(); } }; if (root.ResizeObserver) new ResizeObserver(() => root.requestAnimationFrame(fit)).observe(host);
    return { set, draw, get max() { return Y ? null : null; } };
  }

  // ================================================================ a modul kerete
  /** host: a szakasz .at doboza. Felépíti a részeket; vissza: { bar, map, key, side, time, play, full } */
  function shell(host, o) {
    const doc = host.ownerDocument, t = (hu, e) => (o.en() ? e : hu), q = (s) => host.querySelector(s);
    host.innerHTML = '<div class="at-bar" data-gf-nocap></div><div class="at-now" aria-hidden="true" data-gf-nocap></div><div class="at-stage"><div class="at-map"></div><div class="at-key"></div></div><aside class="at-side"></aside><div class="at-time"><div class="at-play" data-gf-nocap><button type="button" class="run"></button><button type="button" class="spd"></button></div><output></output><div class="at-line"></div></div>';
    const full = doc.createElement("button"); full.type = "button"; full.className = "at-full"; full.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="o" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><path class="c" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
    const say = () => { const on = host.classList.contains("full"), s = on ? t("Kilépés a teljes képernyőből", "Exit full screen") : t("Teljes képernyő", "Full screen"); full.title = s; full.setAttribute("aria-label", s); full.setAttribute("aria-pressed", String(on)); };
    const turn = (on) => { host.classList.toggle("full", on); doc.documentElement.classList.toggle("at-lock", on && !doc.fullscreenElement); say(); if (o.resized) o.resized(); };
    // ahol a böngésző nem ad teljes képernyőt egy lapelemnek (iPhone), ott az ablakot tölti ki
    full.addEventListener("click", () => { const on = !host.classList.contains("full"); if (on && host.requestFullscreen) host.requestFullscreen().then(() => turn(true), () => turn(true)); else if (!on && doc.fullscreenElement) doc.exitFullscreen(); else turn(on); });
    doc.addEventListener("fullscreenchange", () => { if (doc.fullscreenElement === host) turn(true); else if (host.classList.contains("full")) turn(false); }); host.addEventListener("keydown", (e) => { if (e.key === "Escape" && host.classList.contains("full") && !doc.fullscreenElement) { turn(false); full.focus(); } }); doc.addEventListener("gf-language", say); say();
    if (root.GF.tapNote) root.GF.tapNote(q(".at-stage"), "Koppints a részletekért", "Tap for details");
    /** Telefonon a panel a térkép alatt van: a fő értéke a térkép fölött is látszik. A panel minden frissítése után hívandó. */
    const now = () => { const big = q(".at-side .at-big"), sel = q(".at-side .at-area select"), n = q(".at-now"); n.innerHTML = big ? "<span></span><b>" + big.querySelector("b").innerHTML + "</b>" : ""; if (big) n.firstChild.textContent = sel && big.hasAttribute("data-k") ? sel.options[sel.selectedIndex].text : big.querySelector("span").textContent; };
    return { now, host, full, bar: q(".at-bar"), map: q(".at-map"), key: q(".at-key"), side: q(".at-side"), when: q(".at-time output"), play: q(".at-play .run"), speed: q(".at-play .spd"), line: q(".at-line"), timebox: q(".at-time") };
  }
  /** Gombsor: egy kérdés, több válasz. list: [[id, hu, en, tiltott?]] */
  function seg(host, name, list, now, en) { return '<div class="at-seg" role="group" aria-label="' + root.GF.esc(name) + '" data-k="' + host + '">' + list.map((q) => '<button type="button" data-v="' + q[0] + '" aria-pressed="' + (q[0] === now) + '"' + (q[3] ? " disabled" : "") + ">" + root.GF.esc(q[en ? 2 : 1]) + "</button>").join("") + "</div>"; }
  /** Az eszköztár gombsorai: telefonon, ahol nem férnek ki, oldalra húzhatók (GF.edges); az egyválasztós sorban a kijelölt gomb látszik. */
  function rows(bar) { if (!root.GF || !root.GF.edges) return; [].forEach.call(bar.querySelectorAll(".at-seg"), (r) => { const on = r.querySelectorAll('[aria-pressed="true"]'); if (on.length === 1 && r.scrollWidth > r.clientWidth) { const a = on[0].getBoundingClientRect(), b = r.getBoundingClientRect(); r.scrollLeft += a.left - b.left - (b.width - a.width) / 2; } root.GF.edges(r); }); }
  /** Országválasztó: legördülő lista, csoportokkal. groups: [[cím|null, [[id, név], …]], …] */
  function areas(label, groups, now) { const e = root.GF.esc, op = (q) => '<option value="' + q[0] + '"' + (q[0] === now ? " selected" : "") + ">" + e(q[1]) + "</option>"; return '<label class="at-area"><span>' + e(label) + "</span><select>" + groups.map((g) => (g[0] ? '<optgroup label="' + e(g[0]) + '">' + g[1].map(op).join("") + "</optgroup>" : g[1].map(op).join(""))).join("") + "</select></label>"; }
  /** Sötét-e a téma a dobozban: dark(). A választ megjegyzi, mert rajzoláskor országonként kell; témaváltáskor azonnal újraolvassa. */
  function dark(box) { let v = false, at = -1e9; const read = () => { const n = root.performance.now(); if (n - at > 1000) { at = n; v = root.getComputedStyle(box).getPropertyValue("--at-dark").trim() === "1"; } return v; }; box.ownerDocument.addEventListener("gf-theme", () => { at = -1e9; }, true); return read; }
  /** A lejátszás órája: start, stop, sebesség. o: { from(), to(), rate() (lépés másodpercenként 1×-en), at(), go(p), ctl() } */
  function player(o) {
    const SP = [0.5, 1, 2, 4], s = { run: false, speed: 1 }; let id = 0, last = 0;
    // másodpercenként legfeljebb 30 kép, mint a térkép mozgásánál
    const tick = (ts) => { if (!s.run) return; id = root.requestAnimationFrame(tick); if (last && ts - last < 32) return; const dt = Math.min(0.1, (ts - (last || ts)) / 1000); last = ts; const p = Math.min(o.to(), o.at() + dt * o.rate() * s.speed); o.go(p); if (p >= o.to()) s.stop(); };
    s.stop = () => { if (!s.run) return; s.run = false; root.cancelAnimationFrame(id); o.go(Math.round(o.at())); o.ctl(); }; s.start = () => { if (o.at() >= o.to() - 0.01) o.go(o.from()); s.run = true; last = 0; o.ctl(); id = root.requestAnimationFrame(tick); }; s.toggle = () => (s.run ? s.stop() : s.start()); s.next = () => { s.speed = SP[(SP.indexOf(s.speed) + 1) % SP.length]; o.ctl(); }; return s;
  }
  return { ramp, scale, nice, place, between, map, legend, mark, time, shell, seg, rows, areas, player, dark, num, clamp, keys };
});
