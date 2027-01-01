/* EuroPhase – GFDrawFilm: a vonalas rajzok (végigvezetett séma, villamos rajz, 3D nézet) képkockái a „Videó mentése" gombhoz (gfvideo.js).
   Nem ismeri az erőműveket: bármely olyan SVG-rajzot filmre visz, amelyhez a komponens forrást ad:
     { draw: true, id, story() -> { title, says, sub, kind, hook, source }, stage(doboz, szélesség, magasság) -> { svg, shots: [{ kick, title, text, cam }], whole, show(i), lit(i) } }
   A rajz egy láthatatlan, a videó méretéhez illő példányban épül fel, a videó nyelvén; a film lépésenként egyszer beolvassa az alakzatait és a kiszámolt
   stílusát, aztán képkockánként csak a mozgó részeket olvassa újra. Így a videón ugyanaz a rajz és ugyanaz a mozgás látszik, mint az oldalon.
   Felépítés: nyitókép (az egész rajz) -> részenként egy-egy közelítés nagy felirattal -> záró kép. Mérési adat és ár nincs rajta.
   A tiszta részek (plan, view, outline, shadows) Node-ban tesztelhetők (tests/test_gfdrawfilm.js). Global: GFDrawFilm. */
(function (root, make) {
  const api = make(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GFDrawFilm = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";
  const COVER = 2.2, END = 3.8, FLY = 0.85, SWAP = 0.45, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2), val = (v) => parseFloat(v) || 0;

  // ================================================================ tiszta számítások
  /** Az idővonal n lépéshez: minél több a lépés, annál rövidebb egy-egy, hogy a videó 20–30 másodperc maradjon. at(i): az i. képkocka jelenete (0: nyitókép, 1…n: lépések, n+1: záró kép). */
  function plan(n, fps) {
    const each = clamp(22 / Math.max(1, n), 2.6, 3.6), a = Math.round(COVER * fps), one = Math.round(each * fps), b = a + n * one, frames = b + Math.round(END * fps);
    return { fps, frames, seconds: frames / fps, each, at: (i) => (i < a ? { k: 0, s: i / fps, left: (a - i) / fps } : i < b ? { k: 1 + Math.floor((i - a) / one), s: ((i - a) % one) / fps, left: (one - (i - a) % one) / fps } : { k: n + 1, s: (i - b) / fps, left: (frames - i) / fps }) };
  }
  /** Kamera: a rajz [x, y, szélesség, magasság] része a w × h méretű helyre, középre illesztve -> { x, y: a közép, s: nagyítás }. */
  const view = (cam, w, h) => ({ x: cam[0] + cam[2] / 2, y: cam[1] + cam[3] / 2, s: Math.min(w / cam[2], h / cam[3]) });
  /** Két kamera között: a nagyítás arányosan változik, így a közelítés végig egyenletesnek látszik. */
  const between = (a, b, t) => { const s = a.s * Math.pow(b.s / a.s, t), q = Math.abs(1 / b.s - 1 / a.s) < 1e-9 ? t : (1 / s - 1 / a.s) / (1 / b.s - 1 / a.s); return { s, x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q }; };
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const inv = (m) => { const d = m[0] * m[3] - m[1] * m[2]; return Math.abs(d) < 1e-12 ? null : [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
  /** Az SVG-alakzat útvonala (a "d" szövege); get: a tulajdonság értéke név szerint. */
  function outline(name, get) {
    const g = (k) => val(get(k));
    if (name === "path") return get("d") || "";
    if (name === "line") return "M" + g("x1") + " " + g("y1") + "L" + g("x2") + " " + g("y2");
    if (name === "polyline" || name === "polygon") { const p = (get("points") || "").trim().split(/[\s,]+/); return p.length < 4 ? "" : "M" + p.slice(0, 2).join(" ") + "L" + p.slice(2).join(" ") + (name === "polygon" ? "Z" : ""); }
    if (name === "circle" || name === "ellipse") { const a = name === "circle" ? g("r") : g("rx"), b = name === "circle" ? a : g("ry"), x = g("cx"), y = g("cy"); return a > 0 && b > 0 ? "M" + (x - a) + " " + y + "a" + a + " " + b + " 0 1 1 " + 2 * a + " 0a" + a + " " + b + " 0 1 1 " + -2 * a + " 0Z" : ""; }
    if (name === "rect") {
      const x = g("x"), y = g("y"), w = g("width"), h = g("height"), ox = get("rx"), oy = get("ry"); if (!(w > 0 && h > 0)) return "";
      const rx = Math.min(w / 2, val(ox != null ? ox : oy)), ry = Math.min(h / 2, val(oy != null ? oy : ox)); if (!(rx > 0 && ry > 0)) return "M" + x + " " + y + "h" + w + "v" + h + "h" + -w + "Z";
      const c = (dx, dy) => "a" + rx + " " + ry + " 0 0 1 " + dx + " " + dy; return "M" + (x + rx) + " " + y + "h" + (w - 2 * rx) + c(rx, ry) + "v" + (h - 2 * ry) + c(-rx, ry) + "h" + -(w - 2 * rx) + c(-rx, -ry) + "v" + -(h - 2 * ry) + c(rx, -ry) + "Z";
    }
    return "";
  }
  /** "drop-shadow(rgba(…) 0px 5px 6px) …" -> [{ color, x, y, blur }] */
  function shadows(f) {
    return String(f || "").split("drop-shadow(").slice(1).map((s) => { const m = /^((?:[a-z]+\([^)]*\))|#\w+|[a-z]+)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/.exec(s.trim()); return m && { color: m[1], x: +m[2], y: +m[3], blur: +m[4] }; }).filter(Boolean);
  }

  /** Melyik felirat férjen ki: list = [{ b: [x0, y0, x1, y1], rank }], area: a látható rész ugyanilyen alakban -> igaz/hamis soronként.
      Ami egy fontosabb feliratra csúszna vagy a kép szélén félbe lenne vágva, az kimarad: úgysem lehetne elolvasni. */
  function fits(list, area) {
    const kept = [], out = list.map(() => false);
    list.map((q, i) => i).sort((a, b) => list[b].rank - list[a].rank || a - b).forEach((i) => {
      const b = list[i].b, tol = (b[3] - b[1]) * 0.3; if (b[0] < area[0] - tol || b[1] < area[1] - tol || b[2] > area[2] + tol || b[3] > area[3] + tol) return;
      if (kept.some((k) => Math.min(b[2], k[2]) - Math.max(b[0], k[0]) > tol && Math.min(b[3], k[3]) - Math.max(b[1], k[1]) > tol)) return; kept.push(b); out[i] = true;
    });
    return out;
  }

  const api = { plan, view, between, outline, shadows, fits };
  const doc = root.document; if (!doc) return api;

  // ================================================================ a rajz beolvasása
  const LEAF = { path: 1, rect: 1, circle: 1, ellipse: 1, line: 1, polyline: 1, polygon: 1 }, arr = (m) => [m.a, m.b, m.c, m.d, m.e, m.f];
  /** A megadott elem mozgó tulajdonságai: melyik elem mit animál (a CSS-animációk kulcskockáiból). */
  function movers(svg) {
    const M = new Map(), list = svg.getAnimations ? svg.getAnimations({ subtree: true }) : [];
    list.forEach((a) => {
      const t = a.effect && a.effect.target; if (!t || a.effect.pseudoElement) return; a.pause(); const f = M.get(t) || {};
      a.effect.getKeyframes().forEach((k) => { if ("transform" in k || "translate" in k || "rotate" in k || "scale" in k) f.tf = 1; if ("opacity" in k) f.op = 1; if ("strokeDashoffset" in k) f.dash = 1; if ("strokeWidth" in k) f.sw = 1; }); M.set(t, f);
    });
    return { M, seek: (ms) => list.forEach((a) => { a.currentTime = ms; }) };
  }
  /** A rajz pillanatképe: fa a csoportokból és az alakzatokból; a mozgó elemek élő kiszámolt stílusa a live listában. */
  function read(svg, probe) {
    const mv = movers(svg), live = [], ids = {}; mv.seek(10137);
    const byId = (u) => { const m = /url\(["']?#([^"')]+)/.exec(u); return m && (ids[m[1]] = ids[m[1]] || svg.querySelector("#" + root.CSS.escape(m[1])) || doc.getElementById(m[1])); };
    const ctm = (el) => { const m = el.getCTM && el.getCTM(); return m ? arr(m) : null; };
    // színátmenet: a befoglaló doboz arányában vagy a rajz egységében megadva
    function paint(v, alpha, el) {
      if (!v || v === "none" || !(alpha > 0)) return null; if (v.indexOf("url(") !== 0) return { c: v, a: alpha };
      const g = byId(v); if (!g || !/Gradient$/.test(g.localName)) return null; const user = g.getAttribute("gradientUnits") === "userSpaceOnUse", b = user ? { x: 0, y: 0, width: 1, height: 1 } : el.getBBox(), at = (k, d) => { const q = g.getAttribute(k); return q == null ? d : /%$/.test(q) ? val(q) / 100 : val(q); };
      const X = (u) => b.x + u * b.width, Y = (u) => b.y + u * b.height, stops = [].map.call(g.querySelectorAll("stop"), (s) => { const q = root.getComputedStyle(s), o = s.getAttribute("offset") || "0"; return [clamp(/%$/.test(o) ? val(o) / 100 : val(o), 0, 1), q.stopColor, val(q.stopOpacity)]; });
      return { a: alpha, make: (c) => { const q = c.createLinearGradient(X(at("x1", 0)), Y(at("y1", 0)), X(at("x2", 1)), Y(at("y2", 0))); stops.forEach((s) => q.addColorStop(s[0], fade(c, s[1], s[2]))); return q; } };
    }
    function walk(el, parent, up) {
      const cs = root.getComputedStyle(el); if (cs.display === "none") return null;
      const f = mv.M.get(el), n = { el, op: val(cs.opacity), m: null, up, spins: !!(f && f.tf) }, moved = el.hasAttribute("transform") || cs.transform !== "none" || (cs.translate && cs.translate !== "none") || (cs.rotate && cs.rotate !== "none") || (cs.scale && cs.scale !== "none");
      let own = parent; if (moved) { own = ctm(el) || parent; const back = inv(parent); n.m = back ? mul(back, own) : [1, 0, 0, 1, 0, 0]; }
      if (f) { n.f = f; n.cs = cs; live.push(n); }
      if (cs.filter && cs.filter !== "none") { const s = shadows(cs.filter); if (s.length) n.glow = s; }
      if (cs.clipPath && cs.clipPath.indexOf("url(") === 0) { const q = byId(cs.clipPath); if (q) { n.clip = new Path2D(); [].forEach.call(q.children, (e) => { const d = outline(e.localName, (k) => e.getAttribute(k)); if (!d) return; const t = e.transform && e.transform.baseVal.consolidate(); n.clip.addPath(new Path2D(d), t ? t.matrix : undefined); }); } }
      if (el.localName === "g" || el.localName === "a") { n.kids = [].map.call(el.children, (e) => walk(e, own, n)).filter(Boolean); n.spins = !!(f && f.tf) || n.kids.some((q) => q.spins); return n.kids.length ? n : null; }
      if (cs.visibility === "hidden") return null; const text = el.localName === "text", path = LEAF[el.localName] ? outline(el.localName, (k) => el.getAttribute(k)) : ""; if (!text && !path) return null;
      let b = null; try { b = el.getBBox(); n.b = [b.x, b.y, b.x + b.width, b.y + b.height]; n.fill = paint(cs.fill, val(cs.fillOpacity), el); n.stroke = paint(cs.stroke, val(cs.strokeOpacity), el); } catch (e) { return null; }
      n.sw = val(cs.strokeWidth); if (!(n.sw > 0)) n.stroke = null;
      if (n.stroke || (f && f.sw)) { n.fixed = cs.vectorEffect === "non-scaling-stroke"; n.cap = cs.strokeLinecap; n.join = cs.strokeLinejoin; n.miter = val(cs.strokeMiterlimit) || 4; n.dash = cs.strokeDasharray && cs.strokeDasharray !== "none" ? cs.strokeDasharray.split(/[\s,]+/).map(val) : null; n.off = val(cs.strokeDashoffset); }
      if (text) {
        n.text = el.textContent.replace(/\s+/g, " ").trim(); if (!n.text || !n.fill) return null; n.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily; n.first = /^\s*stroke/.test(cs.paintOrder);
        try { const q = el.getStartPositionOfChar(0); n.x = q.x; n.y = q.y; } catch (e) { return null; }
      } else { n.path = new Path2D(path); n.rule = cs.fillRule === "evenodd" ? "evenodd" : "nonzero"; }
      return n.fill || n.stroke ? n : null;
    }
    const own = ctm(probe), items = [].map.call(svg.children, (e) => (e === probe || e.localName === "defs" || e.localName === "title" ? null : walk(e, own, null))).filter(Boolean);
    /** A mozgó elemek állása s másodpercnél. */
    function sample(s) {
      mv.seek(10000 + s * 1000);
      live.forEach((n) => {
        if (n.f.op) n.op = val(n.cs.opacity); if (n.f.dash) n.off = val(n.cs.strokeDashoffset); if (n.f.sw) n.sw = val(n.cs.strokeWidth);
        if (n.f.tf) { const a = ctm(n.up ? n.up.el : probe), b = ctm(n.el), back = a && inv(a); n.m = back && b ? mul(back, b) : [0, 0, 0, 0, 0, 0]; }
      });
    }
    return { items, sample, moving: live.length };
  }
  function fade(c, color, a) { if (a >= 1) return color; const q = c.fillStyle; c.fillStyle = color; const s = c.fillStyle; c.fillStyle = q; if (s[0] === "#") return s + Math.round(a * 255).toString(16).padStart(2, "0"); return s.replace(/^rgba?\(([^)]+)\)$/, (_, x) => { const p = x.split(","); return "rgba(" + p.slice(0, 3).join(",") + "," + val(p[3] == null ? 1 : p[3]) * a + ")"; }); }

  // ================================================================ rajzolás a vászonra
  /** c: vászon, M: a rajz egységéből a vászon képpontjába, o: { px: egy CSS-képpont a vásznon, w, h: a látható rész, label: a feliratok erőssége, top: a feliratok a rajz fölött } */
  function draw(c, n, M, al, o) {
    al *= o.mix ? o.mix(n) : n.op; if (!(al > 0.004)) return; if (n.m) M = mul(M, n.m);
    if (n.up && n.glow && o.halo && !o.words) o.halo(n, M, al);      // egy csoporton belüli kiemelt rész fénye
    if (n.clip) { c.save(); c.setTransform(...M); c.clip(n.clip); }
    if (n.kids) n.kids.forEach((k) => draw(c, k, M, al, o)); else leaf(c, n, M, al, o);
    if (n.clip) c.restore();
  }
  function leaf(c, n, M, al, o) {
    if (n.text ? !o.label || o.words === false : o.words) return; if (n.text) al *= o.label * (o.word ? o.word(n) : 1); if (!(al > 0.004)) return;
    const det = Math.abs(M[0] * M[3] - M[1] * M[2]), s = Math.sqrt(det), p = (n.fixed ? n.sw * o.px / Math.max(s, 1e-6) : n.sw) + 1;
    if (det < 1e-9 && !(n.fixed && n.stroke)) return;
    const xs = [n.b[0] - p, n.b[2] + p], ys = [n.b[1] - p, n.b[3] + p]; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;      // ami a képen kívül esik, azt nem rajzoljuk
    xs.forEach((x) => ys.forEach((y) => { const u = M[0] * x + M[2] * y + M[4], v = M[1] * x + M[3] * y + M[5]; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }));
    if (det > 1e-9 && (x1 < o.x || y1 < o.y || x0 > o.x + o.w || y0 > o.y + o.h)) return;
    c.setTransform(...M); const ink = (q) => q.c || (q.g = q.g || q.make(c));
    const fill = () => { if (!n.fill || det < 1e-9) return; c.globalAlpha = al * n.fill.a; c.fillStyle = ink(n.fill); if (n.text) c.fillText(n.text, n.x, n.y); else c.fill(n.path, n.rule); };
    const stroke = () => {
      if (!n.stroke || !(n.sw > 0)) return; c.globalAlpha = al * n.stroke.a; c.strokeStyle = ink(n.stroke); c.lineCap = n.cap; c.lineJoin = n.join; c.miterLimit = n.miter;
      const even = Math.abs(M[0] * M[0] + M[1] * M[1] - M[2] * M[2] - M[3] * M[3]) < 0.02 * (det || 1e-9) && Math.abs(M[0] * M[2] + M[1] * M[3]) < 0.02 * (det || 1e-9), k = n.fixed ? (even ? o.px / s : o.px) : 1;
      c.lineWidth = n.sw * k; if (n.dash) { c.setLineDash(n.dash.map((d) => d * k)); c.lineDashOffset = n.off * k; }
      if (n.text) c.strokeText(n.text, n.x, n.y); else if (!n.fixed || even) c.stroke(n.path); else { const q = new Path2D(); q.addPath(n.path, { a: M[0], b: M[1], c: M[2], d: M[3], e: M[4], f: M[5] }); c.setTransform(1, 0, 0, 1, 0, 0); c.stroke(q); }
      if (n.dash) c.setLineDash([]);
    };
    if (n.text) { c.font = n.font; c.textAlign = "left"; c.textBaseline = "alphabetic"; }
    if (n.first) { stroke(); fill(); } else { fill(); stroke(); }
  }

  const sheet = (w, h) => { const q = doc.createElement("canvas"); q.width = Math.ceil(w); q.height = Math.ceil(h); return q; };
  /** A rajz egy jelenete a vászon megadott részére. glow(n): a csoport fényudvarának erőssége; a halvány csoportok közös, áttetsző rétegre kerülnek. */
  function painter(c, box) {
    const Q = 4, lay = sheet(box.w, box.h), lc = lay.getContext("2d"), sm = sheet(box.w / Q, box.h / Q), sc = sm.getContext("2d");
    /** A csoport helye a vásznon, R: [x0, y0, x1, y1] bővítve. */
    const reach = (n, M, px, R) => {
      if (n.m) M = mul(M, n.m); if (n.kids) { n.kids.forEach((q) => reach(q, M, px, R)); return R; }
      const s = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])), p = (n.fixed ? n.sw * px / Math.max(s, 1e-6) : n.sw) + 1;
      [n.b[0] - p, n.b[2] + p].forEach((x) => [n.b[1] - p, n.b[3] + p].forEach((y) => { const u = M[0] * x + M[2] * y + M[4], v = M[1] * x + M[3] * y + M[5]; R[0] = Math.min(R[0], u); R[1] = Math.min(R[1], v); R[2] = Math.max(R[2], u); R[3] = Math.max(R[3], v); })); return R;
    };
    /** Fényudvar és árnyék negyed méretben, csak a csoport környékén: elmosódott, ezért nem látszik a különbség, és sokszorta gyorsabb. Álló kameránál egyszer készül el, kivéve ha a csoportban forgó rész van. */
    function halo(n, M, al, list, o) {
      const key = M.join(), had = n.halo; if (!had || had.key !== key || had.list !== list || n.spins) {
        const k = 1 / Q, m = mul([k, 0, 0, k, -box.x * k, -box.y * k], M), s = Math.sqrt(Math.abs(M[0] * M[3] - M[1] * M[2])) * k, pic = had ? had.pic : sheet(box.w / Q, box.h / Q), hc = pic.getContext("2d");
        sc.setTransform(1, 0, 0, 1, 0, 0); sc.globalAlpha = 1; sc.clearRect(0, 0, sm.width, sm.height); draw(sc, n, m, 1, Object.assign({}, o, { px: o.px * k, x: 0, y: 0, w: sm.width, h: sm.height, halo: null, mix: (q) => (q === n ? 1 : q.op) }));
        const R = reach(n, m, o.px * k, [Infinity, Infinity, -Infinity, -Infinity]), far = 2 + Math.max(...list.map((g) => (3 * g.blur + Math.max(Math.abs(g.x), Math.abs(g.y))) * s)), x = Math.max(0, Math.floor(R[0] - far)), y = Math.max(0, Math.floor(R[1] - far)), w = Math.min(pic.width, Math.ceil(R[2] + far)) - x, h = Math.min(pic.height, Math.ceil(R[3] + far)) - y;
        hc.clearRect(0, 0, pic.width, pic.height); if (w > 0 && h > 0) list.slice().reverse().forEach((g) => { hc.save(); hc.shadowColor = g.color; hc.shadowBlur = 2 * g.blur * s; hc.shadowOffsetX = pic.width + g.x * s; hc.shadowOffsetY = g.y * s; hc.drawImage(sm, x, y, w, h, x - pic.width, y, w, h); hc.restore(); });
        n.halo = { key, list, pic, x, y, w, h };
      }
      const H = n.halo; if (!(H.w > 0 && H.h > 0)) return; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = al; const u = box.w / sm.width, v = box.h / sm.height; c.drawImage(H.pic, H.x, H.y, H.w, H.h, box.x + H.x * u, box.y + H.y * v, H.w * u, H.h * v);
    }
    return (items, M, o) => {
      o = Object.assign({ x: box.x, y: box.y, w: box.w, h: box.h, words: false }, o); o.halo = (n, m, al) => halo(n, m, al, n.glow, o); const op = (n) => (o.mix ? o.mix(n) : n.op), dim = {};
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip();
      const put = (n, w) => { const g = o.glow ? o.glow(n) : n.glow && { list: n.glow, a: 1 }; if (!w && g && g.a > 0.01) halo(n, M, op(n) * g.a, g.list, o); draw(c, n, M, 1, Object.assign({}, o, { words: w })); };
      const flush = () => {
        Object.keys(dim).sort((a, b) => a - b).forEach((k) => {      // csoportonként áttetsző: a részei egymást ne üssék át
          lc.setTransform(1, 0, 0, 1, 0, 0); lc.globalAlpha = 1; lc.clearRect(0, 0, lay.width, lay.height); const m = mul([1, 0, 0, 1, -box.x, -box.y], M);
          dim[k].forEach((n) => draw(lc, n, m, 1, Object.assign({}, o, { x: 0, y: 0, mix: (q) => (q === n ? 1 : op(q)), words: undefined, halo: null })));
          c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = +k; c.drawImage(lay, box.x, box.y); delete dim[k];
        });
      };
      // a sorrend a rajzé: ami ott elöl van, a videón is elöl marad; az egymás utáni halvány csoportok közös rétegre kerülnek
      items.forEach((n) => { const a = op(n); if (n.kids && a <= 0.995) { if (a > 0.004) (dim[a.toFixed(2)] = dim[a.toFixed(2)] || []).push(n); return; } flush(); put(n, false); if (!o.top) put(n, true); });
      flush(); if (o.top) items.forEach((n) => put(n, true)); c.restore();
    };
  }

  // ================================================================ a film
  /** src: a komponens forrása (lásd fent), o: { shape, lang, fps }, kit: a gfvideo.js közös eszközei. Ugyanazt adja vissza, mint a gfvideo.js film() függvénye, és close()-zal eltakarítja a láthatatlan rajzot. */
  function film(src, o, kit) {
    const sh = kit.SHAPES[o.shape] || kit.SHAPES.portrait, en = o.lang === "en", tr = (hu, e) => (en ? e : hu), tall = o.shape !== "landscape", canvas = doc.createElement("canvas"); canvas.width = sh.w * sh.k; canvas.height = sh.h * sh.k;
    const c = canvas.getContext("2d", { alpha: false }), { text, wrap, mark } = kit.pens(c), { INK, SOFT, GOLD, BACK, GROUND } = kit, I18 = root.GFI18n, say = (fn) => (I18 && I18.within ? I18.within(en ? "en" : "hu", fn) : fn());
    // A: a rajz helye; css: ekkora szélességben épül fel a rajz (ettől függ a feliratok mérete a képen)
    const A = tall ? { x: 0, y: 156, w: 540, h: 458, css: 400 } : { x: 428, y: 88, w: 852, h: 562, css: 600 }, zoom = A.w / A.css, k = sh.k;
    const host = doc.createElement("div"); host.className = "gfv-stage"; host.setAttribute("data-i18n-ignore", ""); host.setAttribute("aria-hidden", "true"); host.inert = true;
    host.style.cssText = "position:fixed;left:-12000px;top:0;overflow:hidden;pointer-events:none;width:" + A.css + "px;height:" + A.h / zoom + "px"; doc.body.append(host);
    const Y = say(() => src.story()), S = say(() => src.stage(host, A.css, A.h / zoom)), n = S.shots.length, P = plan(n, o.fps || kit.FPS), box = { x: A.x * k, y: A.y * k, w: A.w * k, h: A.h * k }, put = painter(c, box);
    const probe = doc.createElementNS("http://www.w3.org/2000/svg", "g"), whole = view(S.whole, A.w, A.h), cams = [whole].concat(S.shots.map((s) => view(s.cam || S.whole, A.w, A.h)), whole);
    // a sötét színek a rajz beolvasásának idejére: a videó háttere mindig sötét, az oldal témája közben nem változik
    const dark = (fn) => { const r = doc.documentElement, was = r.getAttribute("data-theme"); if (S.dark || was === "dark") return fn(); r.setAttribute("data-theme", "dark"); try { return fn(); } finally { if (was == null) r.removeAttribute("data-theme"); else r.setAttribute("data-theme", was); } };
    let cur = -1, tree = null, before = new WeakMap(), hidden = new WeakSet(), gone = new WeakSet(), off = new WeakSet(), at = 0;
    /** A most beolvasott rajzból azok a feliratok, amelyek ezen a kameraálláson nem férnek el. */
    function crowd(j) {
      const list = [], v = cams[j], x = A.w / v.s / 2, y = A.h / v.s / 2, out = new WeakSet();
      const look = (q, M, al) => { al *= q.op; if (q.m) M = mul(M, q.m); if (q.kids) return q.kids.forEach((w) => look(w, M, al)); if (!q.text || al < 0.05) return; const X = [q.b[0], q.b[2]].map((u) => M[0] * u + M[4]), Z = [q.b[1], q.b[3]].map((u) => M[3] * u + M[5]), h = Z[1] - Z[0], b = [X[0], Z[0] + h * 0.14, X[1], Z[1] - h * 0.14], last = list[list.length - 1];
        // a többsoros felirat egy egész: együtt marad vagy együtt marad ki
        if (last && last.up === q.up && last.els[0].parentNode === q.el.parentNode && b[1] - last.b[3] < h * 0.5 && b[1] - last.b[3] > -h * 0.3 && Math.min(b[2], last.b[2]) > Math.max(b[0], last.b[0])) { last.els.push(q.el); last.b = [Math.min(b[0], last.b[0]), last.b[1], Math.max(b[2], last.b[2]), b[3]]; return; }
        list.push({ els: [q.el], up: q.up, b, rank: (al > 0.5 ? 2 : 0) + (/(^|\s)[6-9]00\s/.test(q.font) ? 1 : 0) }); };
      tree.items.forEach((q) => look(q, [1, 0, 0, 1, 0, 0], 1)); fits(list, [v.x - x, v.y - y, v.x + x, v.y + y]).forEach((ok, i) => { if (!ok) list[i].els.forEach((e) => out.add(e)); }); return out;
    }
    /** Az egész rajzot mutató képen nem lóg be félig a rajz alá vagy mellé tett külön ábra. */
    function aside(j) {
      const w = S.whole, cam = j > 0 && j <= n ? S.shots[j - 1].cam || w : w, out = new WeakSet(); if (S.lit || cam.some((q, i) => q !== w[i])) return out;
      tree.items.forEach((q) => { if (!q.kids) return; const b = q.el.getBBox(), t = 0.02 * w[3]; if (b.y > w[1] + w[3] - t || b.x > w[0] + w[2] - t || b.y + b.height < w[1] + t || b.x + b.width < w[0] + t) out.add(q.el); }); return out;
    }
    const lit = (j, el) => (j < 1 || j > n || !S.lit ? false : S.lit(j - 1, el));
    function pose(j) {
      if (j === cur) return; const old = tree; before = new WeakMap(); if (old && j === cur + 1) { const keep = (x) => { before.set(x.el, off.has(x.el) ? 0 : x.op); if (x.kids) x.kids.forEach(keep); }; old.items.forEach(keep); }
      cur = j; say(() => S.show(j < 1 || j > n ? -1 : j - 1)); S.svg.append(probe); tree = dark(() => read(S.svg, probe)); gone = hidden; hidden = S.lit ? new WeakSet() : crowd(j); off = aside(j);
    }

    function scene(p) {
      const s = p.s, j = p.k, t = j === 0 || j === n + 1 && s > FLY ? 1 : ease(clamp(s / FLY, 0, 1)), v = j === 0 ? cams[0] : between(cams[j - 1], cams[j], t), q = j === 0 ? 1 : clamp(s / SWAP, 0, 1), Z = v.s * k;
      const g = c.createRadialGradient(box.x + box.w * 0.3, box.y + box.h * 0.2, 0, box.x + box.w * 0.3, box.y + box.h * 0.2, box.w * 1.05); g.addColorStop(0, "#10202a"); g.addColorStop(0.55, "#0b141c"); g.addColorStop(1, "#080d13"); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(box.x, box.y, box.w, box.h);
      const same = j > 0 && Math.abs(Math.log(cams[j].s / cams[j - 1].s)) < 0.02 && Math.hypot(cams[j].x - cams[j - 1].x, cams[j].y - cams[j - 1].y) * cams[j].s < 8;
      // ahol a feliratok lépésenként új méretet és helyet kapnak (relabel), ott a közelítés közben elhalványodnak
      const label = !S.relabel ? 1 : j === 0 ? clamp(p.left / 0.18, 0, 1) : Math.min(same ? 1 : clamp((s - 0.62 * FLY) / 0.3, 0, 1), j > n ? 1 : clamp(p.left / 0.18, 0, 1));
      const mix = (x) => { const now = off.has(x.el) ? 0 : x.op; if (q >= 1) return now; const was = before.get(x.el); return was == null || x.f && x.f.op ? now : was + (now - was) * q; };
      const late = j === 0 ? 1 : clamp((s - 0.4 * FLY) / 0.45, 0, 1), early = j === 0 ? 0 : 1 - clamp(s / 0.3, 0, 1), word = (x) => (!hidden.has(x.el) ? (gone.has(x.el) ? late : 1) : gone.has(x.el) ? 0 : early);
      const M = [Z, 0, 0, Z, box.x + box.w / 2 - v.x * Z, box.y + box.h / 2 - v.y * Z]; tree.sample(at); put(tree.items, M, { px: zoom * k, label, word, mix, top: j === 0 || j > n });
      // ahol a rajz maga nem emel ki semmit (3D), ott az éppen tárgyalt rész kap fényt: a többi kissé elsötétül, a rész takarás nélkül fölé kerül
      if (S.lit) {
        const on = tree.items.filter((x) => lit(j, x.el)), was = tree.items.filter((x) => q < 1 && lit(j - 1, x.el)), level = Math.max(on.length ? q : 0, was.length ? 1 - q : 0);
        if (level > 0) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 0.42 * level; c.fillStyle = "#0b141c"; c.fillRect(box.x, box.y, box.w, box.h); [[was, 1 - q], [on, q]].forEach((g) => { if (g[0].length && g[1] > 0) put(g[0], M, { px: zoom * k, label, glow: () => ({ list: S.halo, a: g[1] }), mix: (x) => (x.up ? x.op : x.op * g[1]) }); });
          const tag = S.tag && j >= 1 && j <= n ? tree.items.filter((x) => S.tag(j - 1, x.el)) : []; if (tag.length) put(tag, M, { px: zoom * k, label, mix: (x) => (x.up ? x.op : x.op * q) }); }      // a rész száma a tetejére
      }
      c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1;
    }
    // ---- feliratok
    const brand = () => { if (tall) { mark(20, 14, 32); text("EuroPhase", 61, 29, 18, 700, INK); text("European Energy Intelligence", 61, 44, 12, 400, SOFT); } else { mark(36, 20, 48); text("EuroPhase", 98, 43, 25, 700, INK); text("European Energy Intelligence", 98, 64, 14, 400, SOFT); } };
    const block = (s, x, y, px, max, lines, color, weight) => { let q = px, L = wrap(s, q, weight || 700, max); while (L.length > lines && q > px * 0.66) L = wrap(s, --q, weight || 700, max); L.forEach((z, j) => text(z, x, y + (j + 0.82) * q * 1.2, q, weight || 700, color, "left", max)); return y + L.length * q * 1.2; };
    function frame(p) {
      const j = p.k, x = tall ? 20 : 36, shot = S.shots[clamp(j - 1, 0, n - 1)], W = tall ? sh.w - 40 : A.x - 36 - 24; c.fillStyle = BACK; if (tall) c.fillRect(0, 0, sh.w, A.y); else { c.fillRect(0, 0, sh.w, A.y); c.fillRect(0, A.y, A.x, sh.h - A.y); }
      c.fillStyle = tall ? GROUND : BACK; c.fillRect(0, A.y + A.h, sh.w, sh.h - A.y - A.h); brand();
      if (tall) text(j === 0 ? Y.kind : Y.title, sh.w - 20, 36, 15, 600, SOFT, "right", 270); else text(j === 0 ? Y.kind : Y.title, sh.w - 36, 56, 21, 600, SOFT, "right", 760);
      if (j === 0) {
        if (tall) { const y = block(Y.title, x, 56, 36, W, 1, GOLD); text(Y.says, x, y + 21, 23, 700, INK, "left", W); text(Y.sub, x, y + 45, 16, 400, SOFT, "left", W); } else { let y = block(Y.title, x, 118, 44, W, 3, GOLD); y = block(Y.says, x, y + 8, 28, W, 3, INK); steps(0, x, Math.max(y + 26, 330), W); }
      } else if (j <= n) {
        const a = clamp(p.s / 0.3, 0, 1), head = j + " / " + n + (shot.kick ? " · " + shot.kick : ""); c.globalAlpha = a;
        if (tall) { text(head, x, 72, 15, 600, "#8ab4ff", "left", W); const y = block(shot.title, x, 78, shot.text ? 25 : 29, W, shot.text ? 1 : 2, INK); if (shot.text) block(shot.text, x, y + 2, 16, W, 2, SOFT, 400); }
        else { text(head, x, 128, 18, 600, "#8ab4ff", "left", W); let y = block(shot.title, x, 140, 33, W, 4, INK); if (shot.text) y = block(shot.text, x, y + 10, 19, W, 4, SOFT, 400); c.globalAlpha = 1; steps(j, x, Math.max(y + 26, 330), W); }
        c.globalAlpha = 1;
      }
      // haladás: lépésenként egy szakasz; alatta a forrás végig látszik
      const y = A.y + A.h + (tall ? 11 : 14), X = tall ? 20 : 36, T = sh.w - 2 * X, gap = 5, w = (T - gap * (n - 1)) / n; for (let q = 1; q <= n; q++) { c.fillStyle = "rgba(255,255,255,.18)"; c.fillRect(X + (q - 1) * (w + gap), y, w, 4); const f = q < j ? 1 : q === j ? clamp(p.s / P.each, 0, 1) : 0; if (f) { c.fillStyle = GOLD; c.fillRect(X + (q - 1) * (w + gap), y, w * f, 4); } }
      const O = origin(T); O.rows.forEach((z, q) => text(z, X, y + (tall ? 21 : 26) - O.up + q * O.gap, O.px, 400, SOFT, "left", T));
    }
    // a forrás egy sorban, ha kicsit kisebb betűvel elfér, különben kettőben (ehhez a betű legfeljebb hatodával kisebb), végső esetben három sűrűbb sorban: { px, rows, gap, up }
    const origin = (w) => { const px = tall ? 12 : 15; if (wrap(Y.source, px * 0.92, 400, w).length < 2) return { px, rows: [Y.source], gap: 0, up: 0 }; let q = px, rows = wrap(Y.source, q, 400, w); while (rows.length > 2 && q > px * 0.84) rows = wrap(Y.source, q -= 0.25, 400, w); const three = rows.length > 2; return { px: q, rows, gap: tall ? (three ? 12.3 : 15) : 18, up: three ? 3 : 0 }; };
    // fekvő képen a lépések neve is elfér, az éppen mutatott kiemelve
    function steps(j, x, y, W) { const room = A.y + A.h - 8 - y, row = Math.min(30, room / n); if (row < 20) return; S.shots.forEach((s, q) => { const on = q === j - 1; if (on) { c.fillStyle = "rgba(255,208,138,.14)"; c.fillRect(x - 8, y + q * row, W + 8, row - 3); } text(q + 1 + ". " + (s.kick || s.title), x, y + q * row + row * 0.64, Math.min(17, row * 0.6), on ? 700 : 400, on ? GOLD : SOFT, "left", W - 8); }); }
    function closing(a) {
      c.globalAlpha = a; c.fillStyle = "rgba(8,12,24,.975)"; c.fillRect(0, 0, sh.w, sh.h); const m = sh.w / 2, W = tall ? 470 : 900, size = tall ? 74 : 70; let y = tall ? 40 : 40;
      mark(m - size / 2, y, size); y += size + (tall ? 42 : 40); text("EuroPhase", m, y, tall ? 36 : 38, 700, INK, "center"); text("European Energy Intelligence", m, y + 25, tall ? 16 : 18, 400, SOFT, "center"); y += tall ? 74 : 72;
      text(Y.title, m, y, tall ? 25 : 30, 700, GOLD, "center", W); y += tall ? 20 : 24;
      const two = !tall && n > 5, rows = Math.ceil(n / (two ? 2 : 1)), cw = two ? W / 2 : W, row = Math.min(tall ? 42 : 46, (sh.h - (tall ? 108 : 118) - y) / rows), fs = Math.min(tall ? 17 : 19, row * 0.56), names = S.shots.map((s) => s.kick || s.title);
      c.font = "500 " + fs + "px system-ui"; const wide = Math.max(...names.map((q) => c.measureText(q).width)) + fs * 1.6, off = two ? 4 : Math.max(0, (W - wide) / 2);
      S.shots.forEach((s, q) => { const X = m - W / 2 + Math.floor(q / rows) * cw + off, Z = y + (q % rows) * row + row * 0.66; text(String(q + 1), X, Z, fs, 700, GOLD); text(s.kick || s.title, X + fs * 1.6, Z, fs, 500, INK, "left", cw - off - fs * 1.6 - 4); });
      const z = sh.h - (tall ? 76 : 78); text("europhase.eu", m, z, tall ? 28 : 30, 700, INK, "center"); const O = origin(sh.w - 40); O.rows.forEach((q, r) => text(q, m, z + 22 - O.up + r * O.gap, O.px, 400, SOFT, "center", sh.w - 30));
      if (root.GFShare) text(tr("Készítette: ", "By ") + root.GFShare.config.creator, m, z + (tall ? 56 : 62), tall ? 13 : 15, 500, SOFT, "center"); c.globalAlpha = 1;
    }
    pose(0); const still = !tree.moving;
    return { canvas, fps: P.fps, frames: P.frames, seconds: P.seconds, plan: P, story: Y, span: "", lang: o.lang, shape: o.shape, still, stage: { host, svg: S.svg, shots: S.shots, area: A, cams, pose }, close: () => host.remove(),
      draw: (i) => { const p = P.at(i); at = i / P.fps; pose(p.k); scene(p); frame(p); if (p.k > n) closing(clamp((p.s - 0.35) / 0.5, 0, 1)); } };
  }

  return Object.assign(api, { film, read, painter });
});
