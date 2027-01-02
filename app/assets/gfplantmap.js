/* EuroPhase – erőműtérkép vászonra rajzolva (E13): kb. 2000 pont, folyamatos mozgatással és nagyítással telefonon is. Ugyanez a térkép van az
   Erőművek oldalon és a technológiaoldalakon. Alap: gfeumap.js (országok, területtartó vetület); a pontok helye ugyanabban a koordinátarendszerben van.
   Egyenáramú összeköttetés (E18): ha egy elemnek két végpontja van (ends), pont helyett vonal készül belőle; szaggatott, ha dash.
   Az országok és a pontok képkockánként újrarajzolódnak, ezért a vonalak nagyítva is élesek. A pont területe a teljesítménnyel arányos.
   A vászon képernyőolvasóval nem bejárható: ugyanezek az adatok mindig szerepelnek listában is a térkép mellett. Global: GFPlantMap. */
(function (root) {
  "use strict";
  const HOME = { wide: [100, 128, 700, 560], narrow: [168, 128, 520, 560] }, MAX = 60, TIERS = [2500, 900, 300, 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const still = () => !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let land = null;
  function shapes() {
    if (land) return land;
    const M = root.GFEuMap, by = {}, all = new Path2D(), far = new Path2D();
    Object.keys(M.ctx).forEach((z) => far.addPath(new Path2D(M.ctx[z])));
    Object.keys(M.shapes).forEach((z) => { by[z] = new Path2D(M.shapes[z]); all.addPath(by[z]); });
    return (land = { all, far, by });
  }

  /** opt: onSelect(p | null), onView(nagyítás), tip(p) -> html, label, hint; vissza: a térkép vezérlője. */
  function create(host, opt) {
    opt = opt || {};
    const doc = host.ownerDocument, box = doc.createElement("div"), cv = doc.createElement("canvas"), tip = doc.createElement("div"), hint = doc.createElement("div"), S = shapes();
    box.className = "pm"; box.tabIndex = 0; box.setAttribute("role", "application"); tip.className = "eu-tip"; hint.className = "pm-hint"; hint.hidden = true;
    box.append(cv, tip, hint); host.append(box);
    const c = cv.getContext("2d"), st = { list: [], vis: [], sel: null, hi: [], one: null }, col = {};
    let W = 0, H = 0, dpr = 1, home = { x: 450, y: 400, s: 1 }, v = null, raf = 0, fly = 0, goal = null, dead = false;

    function colors() { const g = root.getComputedStyle(box), q = (n) => g.getPropertyValue(n).trim(); Object.assign(col, { land: q("--m-land"), line: q("--m-line"), far: q("--m-far") || q("--m-land"), hi: q("--m-none"), ink: q("--ink"), halo: q("--m-halo"), n: q("--f-nuclear"), f: q("--f-gas"), r: q("--f-wind"), l: q("--link"), font: g.fontFamily }); }
    function size() {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h || (w === W && h === H)) return !!W;
      const kept = v && v.s > home.s * 1.01 ? { x: v.x, y: v.y, z: v.s / home.s } : null, b = w < 560 ? HOME.narrow : HOME.wide;
      W = w; H = h; dpr = Math.min(2, root.devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      home = { x: b[0] + b[2] / 2, y: b[1] + b[3] / 2, s: Math.min(w / b[2], h / b[3]) }; v = kept ? { x: kept.x, y: kept.y, s: home.s * kept.z } : Object.assign({}, home); hold(v); return true;
    }
    // a térkép nem húzható ki a keretből, és nem kicsinyíthető a kezdőnézet alá
    function hold(q) {
      q.s = clamp(q.s, home.s, home.s * MAX); const b = W < 560 ? HOME.narrow : HOME.wide, hw = W / 2 / q.s, hh = H / 2 / q.s, bw = Math.max(b[2], W / home.s) / 2, bh = Math.max(b[3], H / home.s) / 2;
      q.x = clamp(q.x, home.x - Math.max(0, bw - hw), home.x + Math.max(0, bw - hw)); q.y = clamp(q.y, home.y - Math.max(0, bh - hh), home.y + Math.max(0, bh - hh)); return q;
    }
    const zoom = () => v.s / home.s, grow = () => Math.min(4.2, Math.sqrt(zoom())), least = () => (st.vis.length > 700 ? 1.25 : st.vis.length > 150 ? 2 : st.vis.length > 12 ? 2.8 : 6), rad = (p) => p.ends ? 5 : Math.max(least(), Math.sqrt(p.mw) / 11.5) * grow() * (W < 560 ? 0.86 : 1);   // kevés pontnál a legkisebb is jól látszik
    const X = (p) => (p.at[0] - v.x) * v.s + W / 2, Y = (p) => (p.at[1] - v.y) * v.s + H / 2;
    // összeköttetés (p.ends: a két végpont): vonal, a vastagsága a teljesítménnyel nő; p.off: az azonos végpontú vonalak egymás mellé kerülnek
    const thick = (p) => (1 + Math.sqrt(p.mw) / 17) * Math.min(2, grow()) * (W < 560 ? 0.8 : 1);
    function seg(p) { const a = X({ at: p.ends[0] }), b = Y({ at: p.ends[0] }), d = X({ at: p.ends[1] }), e = Y({ at: p.ends[1] }), n = Math.hypot(d - a, e - b) || 1, o = (p.off || 0) * (thick(p) + 1.4), ox = -(e - b) / n * o, oy = (d - a) / n * o; return [a + ox, b + oy, d + ox, e + oy]; }
    function links() {
      const list = st.vis.filter((p) => p.ends); if (!list.length) return; c.lineCap = "round";
      const go = (p, w, color, dash) => { const q = seg(p); c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.lineWidth = w; c.strokeStyle = color; c.setLineDash(dash || []); c.stroke(); };
      list.slice().sort((a, b) => (a === st.sel) - (b === st.sel) || b.mw - a.mw).forEach((p) => {
        const w = thick(p), on = p === st.sel; go(p, w + (on ? 7 : 2.4), on ? col.ink : col.halo); if (on) go(p, w + 3, col.halo); go(p, w, st.one || col.l, p.dash ? [w * 1.6, w * 2] : null); c.setLineDash([]);
        const q = seg(p); [[q[0], q[1]], [q[2], q[3]]].forEach((z) => { c.beginPath(); c.arc(z[0], z[1], w * 0.5 + (W < 560 ? 0.9 : 1.6), 0, 6.2832); c.fillStyle = col.halo; c.fill(); c.lineWidth = W < 560 ? 1.1 : 1.5; c.strokeStyle = st.one || col.l; c.stroke(); });
      });
    }

    function draw() {
      raf = 0; if (dead || !size()) return;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
      const k = v.s * dpr / 10; c.setTransform(k, 0, 0, k, dpr * (W / 2 - v.x * v.s), dpr * (H / 2 - v.y * v.s));
      c.lineJoin = "round"; c.lineWidth = 8 / v.s * Math.min(1.6, grow()); c.strokeStyle = col.line;
      c.globalAlpha = 0.45; c.fillStyle = col.far; c.fill(S.far); c.stroke(S.far); c.globalAlpha = 1; c.fillStyle = col.land; c.fill(S.all);
      c.fillStyle = col.hi; st.hi.forEach((z) => S.by[z] && c.fill(S.by[z])); c.stroke(S.all);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      links();
      const seen = st.vis.filter((p) => { const x = X(p), y = Y(p), r = rad(p) + 2; return x > -r && y > -r && x < W + r && y < H + r; });
      // nagyság szerint négy rétegben, színenként egy menetben: így a kicsi pont sosem kerül a nagy alá, és kevés a rajzolási lépés
      TIERS.forEach((lo, i) => ["f", "r", "n"].forEach((g) => {
        const part = seen.filter((p) => p.k === g && p.mw >= lo && (!i || p.mw < TIERS[i - 1])); if (!part.length) return;
        const ring = (a) => { c.beginPath(); a.forEach((p) => { const x = X(p), y = Y(p), r = rad(p); c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832); }); };
        const on = part.filter((p) => !p.s), off = part.filter((p) => p.s);
        if (on.length) { ring(on); c.globalAlpha = 0.86; c.fillStyle = st.one || col[g]; c.fill(); c.globalAlpha = 1; c.lineWidth = 0.7; c.strokeStyle = col.line; c.stroke(); }
        if (off.length) { ring(off); c.lineWidth = 1.5; c.strokeStyle = st.one || col[g]; c.stroke(); }
      }));
      if (st.sel && !st.sel.ends) { c.beginPath(); c.arc(X(st.sel), Y(st.sel), rad(st.sel) + 3.5, 0, 6.2832); c.lineWidth = 2.2; c.strokeStyle = col.ink; c.stroke(); }
      names(seen);
    }
    // nevek: csak ráközelítve, a legnagyobbaktól, amíg elférnek
    function names(seen) {
      const sr = st.sel && rad(st.sel) + 5, taken = st.sel ? [[X(st.sel) - sr, Y(st.sel) - sr, X(st.sel) + sr, Y(st.sel) + sr]] : [], list = (st.sel && st.vis.indexOf(st.sel) >= 0 ? [st.sel] : []).concat(zoom() >= 2.4 ? seen.filter((p) => p !== st.sel && !/^Névtelen/.test(p.n)).slice(0, 40) : []); let n = 0;
      c.textBaseline = "middle"; c.lineWidth = 3.5; c.strokeStyle = col.halo; c.fillStyle = col.ink; c.lineJoin = "round";
      for (const p of list) {
        c.font = (p === st.sel ? "650 13.5px " : "500 12.5px ") + col.font; const w = c.measureText(p.n).width, r = rad(p) + (p === st.sel ? 9 : 6), y = Y(p), x = X(p) + r + w > W - 4 ? X(p) - r - w : X(p) + r, b = [x - 3, y - 9, x + w + 3, y + 9];
        if (x < 4 || y < 12 || y > H - 12 || taken.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
        taken.push(b); c.strokeText(p.n, x, y); c.fillText(p.n, x, y); if (++n >= 16) break;
      }
    }
    function later() { if (!raf && !dead) raf = root.requestAnimationFrame(draw); }
    function changed() { const z = zoom(); box.classList.toggle("in", z > 1.01); if (opt.onView) opt.onView(z); later(); }

    /** Repülés: a célpont végig egyenletesen közelít a képernyő közepéhez, a nagyítás logaritmikusan nő. Csökkentett mozgásnál ugrás. */
    function go(to, ms) {
      root.cancelAnimationFrame(fly); if (!size()) return Promise.resolve(false); to = hold(Object.assign({}, to)); goal = to; hideTip();
      if (!ms || still()) { v = to; changed(); return Promise.resolve(true); }
      const a = Object.assign({}, v), t0 = root.performance.now(), L = Math.log(to.s / a.s), into = to.s >= a.s;
      return new Promise((done) => {
        const step = (t) => {
          if (dead) return done(false);
          const k = clamp((t - t0) / ms, 0, 1), e = ease(k), s = a.s * Math.exp(L * e), mix = (p, q) => (into ? q - (q - p) * a.s * (1 - e) / s : p + (q - p) * to.s * e / s);
          v = { s, x: mix(a.x, to.x), y: mix(a.y, to.y) }; changed(); if (k < 1) fly = root.requestAnimationFrame(step); else { fly = 0; v = to; changed(); done(true); }
        };
        fly = root.requestAnimationFrame(step);
      });
    }
    const boxView = (b) => ({ x: b[0] + b[2] / 2, y: b[1] + b[3] / 2, s: Math.min(W / b[2], H / b[3]) });
    function zoomAt(f, px, py) { root.cancelAnimationFrame(fly); const s = clamp(v.s * f, home.s, home.s * MAX), x = v.x + (px - W / 2) / v.s, y = v.y + (py - H / 2) / v.s; v = hold({ s, x: x - (px - W / 2) / s, y: y - (py - H / 2) / s }); changed(); }

    // ---- egér, ujj, billentyű
    const at = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const far = (q, s) => { const x = s[2] - s[0], y = s[3] - s[1], k = clamp(((q[0] - s[0]) * x + (q[1] - s[1]) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(q[0] - s[0] - k * x, q[1] - s[1] - k * y); };   // egy pont távolsága egy szakasztól
    function find(q, reach) { let best = null, bd = Infinity; st.vis.forEach((p) => { const d = p.ends ? far(q, seg(p)) - thick(p) / 2 : Math.hypot(X(p) - q[0], Y(p) - q[1]) - rad(p); if (d < reach && d < bd) { bd = d; best = p; } }); return best; }
    function hideTip() { tip.className = "eu-tip"; }
    function showTip(p) { if (!opt.tip) return; tip.innerHTML = opt.tip(p); tip.className = "eu-tip on"; const w = tip.offsetWidth, h = tip.offsetHeight, x = X(p), y = Y(p); tip.style.left = clamp(x + 14, 6, Math.max(6, W - w - 6)) + "px"; tip.style.top = clamp(y - h - 12 < 4 ? y + 16 : y - h - 12, 4, Math.max(4, H - h - 4)) + "px"; }
    const ptr = new Map(); let moved = 0, two = null;
    cv.addEventListener("pointerdown", (e) => { if (e.button) return; root.cancelAnimationFrame(fly); ptr.set(e.pointerId, at(e)); if (ptr.size === 1) moved = 0; two = null; });
    cv.addEventListener("pointermove", (e) => {
      const q = at(e), p = ptr.get(e.pointerId);
      if (!p) { if (e.pointerType === "mouse") { const h = find(q, 5); cv.style.cursor = h ? "pointer" : ""; if (h) showTip(h); else hideTip(); } return; }
      moved += Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]);
      if (ptr.size === 1) { if (moved > 4) { if (cv.setPointerCapture && !cv.hasPointerCapture(e.pointerId)) cv.setPointerCapture(e.pointerId); hideTip(); v = hold({ s: v.s, x: v.x - (q[0] - p[0]) / v.s, y: v.y - (q[1] - p[1]) / v.s }); changed(); } ptr.set(e.pointerId, q); return; }
      ptr.set(e.pointerId, q); const a = Array.from(ptr.values()), d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), m = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2]; moved = 99; hideTip();
      if (two && two.d > 0) { v = hold({ s: v.s, x: v.x - (m[0] - two.m[0]) / v.s, y: v.y - (m[1] - two.m[1]) / v.s }); zoomAt(d / two.d, m[0], m[1]); } two = { d, m };
    });
    const up = (e) => { const had = ptr.delete(e.pointerId); two = null; if (had && e.type === "pointerup" && moved <= 6 && !ptr.size && opt.onSelect) { const p = find(at(e), e.pointerType === "mouse" ? 5 : 18); hideTip(); opt.onSelect(p, true); } };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("pointerleave", (e) => { if (!ptr.size && e.pointerType === "mouse") hideTip(); });
    cv.addEventListener("dblclick", (e) => { const q = at(e); zoomAt(2, q[0], q[1]); });
    let ht = 0; cv.addEventListener("wheel", (e) => {                            // sima görgetés az oldalt görgeti
      if (!(e.ctrlKey || e.metaKey)) { if (opt.hint) { hint.textContent = opt.hint(); hint.hidden = false; clearTimeout(ht); ht = setTimeout(() => { hint.hidden = true; }, 1400); } return; }
      e.preventDefault(); const q = at(e); zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0022)), q[0], q[1]);
    }, { passive: false });
    box.addEventListener("keydown", (e) => {
      if (e.target !== box || e.ctrlKey || e.metaKey || e.altKey) return; const pan = (dx, dy) => { root.cancelAnimationFrame(fly); v = hold({ s: v.s, x: v.x + dx * 70 / v.s, y: v.y + dy * 70 / v.s }); changed(); };
      const act = { "+": () => zoomAt(1.5, W / 2, H / 2), "=": () => zoomAt(1.5, W / 2, H / 2), "-": () => zoomAt(1 / 1.5, W / 2, H / 2), 0: () => go(home, 500), ArrowLeft: () => pan(-1, 0), ArrowRight: () => pan(1, 0), ArrowUp: () => pan(0, -1), ArrowDown: () => pan(0, 1) }[e.key];
      if (!act || (/^Arrow/.test(e.key) && zoom() <= 1.01)) return; e.preventDefault(); act();
    });
    const recolor = () => { colors(); later(); }; doc.addEventListener("gf-theme", recolor);
    const ro = root.ResizeObserver ? new ResizeObserver(() => { if (size()) changed(); }) : null; if (ro) ro.observe(box); else root.addEventListener("resize", later);
    colors(); if (size()) later(); if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(later);

    return {
      box, canvas: cv,
      set(list) { st.list = st.vis = list; later(); }, show(list) { st.vis = list; hideTip(); later(); }, one(color) { st.one = color ? root.getComputedStyle(box).getPropertyValue(color).trim() || null : null; later(); },
      select(p) { st.sel = p || null; later(); }, highlight(zones) { st.hi = zones || []; later(); }, label(text) { box.setAttribute("aria-label", text); },
      home: (ms) => go(home, ms), fit: (b, ms) => (size() ? go(boxView(b), ms) : Promise.resolve(false)), zoomBy: (f) => { if (!size()) return; const a = fly && goal ? goal : v; go({ x: a.x, y: a.y, s: a.s * f }, 220); }, zoom: () => (v ? zoom() : 1),
      ratio: () => (size() ? W / H : 1.4), point: (p) => (size() ? [X(p), Y(p), rad(p)] : null), view: () => Object.assign({}, v), shown: () => st.vis, draw, redraw: later,
      destroy() { dead = true; root.cancelAnimationFrame(fly); root.cancelAnimationFrame(raf); doc.removeEventListener("gf-theme", recolor); if (ro) ro.disconnect(); box.remove(); },
    };
  }
  root.GFPlantMap = { create, HOME };
})(window);
