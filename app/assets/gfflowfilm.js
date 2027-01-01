/* EuroPhase – GFFlowFilm: az Európa-térkép Áramlás rétegének filmje a „Videó mentése" gombhoz (gfvideo.js). Csak gombnyomásra töltődik be.
   24 egymást követő óra közölt, mért fizikai áramlása a határokon (ENTSO-E): a nyíl vastagsága és a rajta futó hegyek sebessége a teljesítménnyel nő,
   az ország színe a határok egyenlege, ugyanazokkal a színekkel és szabályokkal, mint az oldalon (gfeuropa.js). Csak olyan határ szerepel, amelyiknek
   mind a 24 órája megvan: így az órák összehasonlíthatók, és a hiányzó adat nem lesz nulla. Ár nincs a videón.
   Az adatrész (day) Node-ban tesztelhető (tests/test_gfflowfilm.js). Global: GFFlowFilm. */
(function (root, make) {
  const api = make(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GFFlowFilm = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";
  const num = (v) => typeof v === "number" && isFinite(v), HOURS = 24, BIG = 300, sum = (a) => a.reduce((s, v) => s + v, 0), mean = (a) => sum(a) / a.length;

  // ================================================================ adat
  /** A nap: az utolsó 24 óra, amelyre a határok zöme teljes sort adott (a „most”-tól legfeljebb 12 órát lépünk vissza, óránként legalább 0,4 %-nyi teljesebb képért).
      pairs: a teljes sorú határok a nap átlaga szerint; left: a kimaradt, de jelentős határok; frames: óránként { ts, gen: { flow: összes áramlás }, mw: határonként, net: országonként (pozitív: behozatal) }. */
  function day(EU, m) {
    if (!m || !m.flows.length || m.now < HOURS - 1) return null;
    const usual = m.flows.map((p) => { const v = p.mw.filter(num); return v.length ? mean(v.map(Math.abs)) : 0; }), all = sum(usual); if (!(all > 0)) return null;
    const full = (p, to) => { for (let i = to - HOURS + 1; i <= to; i++) if (!num(p.mw[i])) return false; return true; };
    let best = null; for (let to = m.now; to >= Math.max(HOURS - 1, m.now - 12); to--) { const w = sum(m.flows.map((p, j) => (full(p, to) ? usual[j] : 0))) / all, worth = w - (m.now - to) * 0.004; if (w > 0 && (!best || worth > best.worth + 1e-9)) best = { to, w, worth }; }
    if (!best || best.w < 0.5) return null;
    const from = best.to - HOURS + 1, cut = (p) => p.mw.slice(from, best.to + 1), ok = m.flows.filter((p) => full(p, best.to));
    const pairs = ok.map((p) => { const mw = cut(p); return { a: p.a, b: p.b, key: p.key, mw, avg: mean(mw.map(Math.abs)) }; }).sort((x, y) => y.avg - x.avg);
    const left = m.flows.map((p, j) => ({ a: p.a, b: p.b, usual: usual[j], p })).filter((x) => ok.indexOf(x.p) < 0 && x.usual >= BIG && cut(x.p).some(num)).sort((x, y) => y.usual - x.usual).map((x) => [x.a, x.b]);
    const lands = [...new Set(pairs.flatMap((p) => [p.a, p.b]))], whole = lands.filter((z) => m.flows.every((p) => (p.a !== z && p.b !== z) || ok.indexOf(p) >= 0));
    const frames = Array.from({ length: HOURS }, (_, k) => { const mw = {}, net = {}; pairs.forEach((p) => { const v = p.mw[k]; mw[p.key] = v; net[p.b] = (net[p.b] || 0) + v; net[p.a] = (net[p.a] || 0) - v; }); return { ts: m.ts[from + k], gen: { flow: sum(pairs.map((p) => Math.abs(p.mw[k]))) }, mw, net }; });
    return { frames, pairs, left, lands, whole, from, to: best.to };
  }
  /** A záró kép három száma: a legnagyobb összes áramlás, a legnagyobb egyetlen áramlás és a legnagyobb kivitel órája. Kivitelt csak olyan ország kaphat, amelynek minden határa megvan. */
  function tops(D) {
    let one = null, out = null;
    D.frames.forEach((f) => { D.pairs.forEach((p) => { const v = f.mw[p.key]; if (!one || Math.abs(v) > one.v) one = { v: Math.abs(v), key: p.key, from: v >= 0 ? p.a : p.b, to: v >= 0 ? p.b : p.a, sign: v >= 0 ? 1 : -1 }; }); D.whole.forEach((z) => { const v = -f.net[z]; if (v > 0 && (!out || v > out.v)) out = { v, z }; }); });
    return { one, out };
  }
  const api = { day, tops };
  if (!root.document) return api;

  // ================================================================ rajz
  const C = { sea: "#0a1118", land: "#1b242d", edge: "#0a1118", none: "#2c3843", far: "#121a22", ink: "#f2f4f8", soft: "#b4bfd6", flow: "#ffffff", bar: "#5aa2e6" }, FONT = "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";      // a sötét téma színei (gfeuropa.css)
  // f: betűméret; area: a térkép helye; mid: a térkép közepére kerülő pont (térképegység); tall: ennyi térképegység fér el függőlegesen; line: a vonalak vastagsága az oldalhoz képest; floor: ennél kisebb áramlás nem látszik (MW)
  const LAY = {
    portrait: { film: true, w: 540, h: 467, x: 0, mid: [492, 378], tall: 566, f: 14.5, line: 1.15, floor: 200, legend: [16, 18], list: null },
    landscape: { film: true, w: 1280, h: 476, x: 420, mid: [492, 398], tall: 566, f: 13.5, line: 1.05, floor: 200, legend: [36, 352], list: [36, 34, 392] }
  };
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /** A gfvideo.js forrása. EU: a gfeuropa.js, m: a modellje. Ha nincs elég teljes óra, null. */
  function source(EU, m) {
    const D = day(EU, m), M = root.GFEuMap; if (!D) return null;
    const en = () => ((root.GFScene && root.GFScene.lang) || (root.GFI18n && root.GFI18n.language)) === "en", tr = (hu, e) => (en() ? e : hu), nm = (z) => EU.name(EU.short(z), en()), N = (v, d) => EU.nf(v, d, en()), GW = (v) => N(v / 1000, Math.abs(v) < 9950 ? 1 : 0) + " GW";
    const way = (a, b) => nm(a) + " → " + nm(b), T = tops(D), shapes = {}, ctx = [];
    Object.keys(M.shapes).forEach((z) => { shapes[z] = new Path2D(M.shapes[z]); }); Object.keys(M.ctx).forEach((z) => ctx.push(new Path2D(M.ctx[z])));
    const story = () => ({
      id: "europai-aramlasok", title: tr("Európai áramlások egy nap alatt", "European power flows over a day"), hook: tr("Merre folyt Európa villamos energiája egy nap alatt?", "Which way did Europe’s electricity flow over one day?"),
      sub: tr("A határokon átfolyó villamos energia 24 egymást követő órában, közölt mérésekből. Kék: az ország többet ad, mint kap; narancs: többet kap, mint ad.", "Electricity crossing the borders over 24 consecutive hours, from reported measurements. Blue: the country sends out more than it receives; orange: it receives more than it sends."),
      strip: [["flow", C.bar]], stripTitle: tr("Határokon átfolyó összes teljesítmény", "Total power crossing borders"), value: GW,
      facts: [[tr("Legnagyobb összes áramlás", "Highest total flow"), (f) => f.gen.flow]].concat(T.one ? [[tr("Legnagyobb egyetlen áramlás", "Largest single flow"), (f) => f.mw[T.one.key] * T.one.sign, "", way(T.one.from, T.one.to)]] : [], T.out ? [[tr("Legnagyobb kivitel", "Highest net exports"), (f) => -f.net[T.out.z], "", nm(T.out.z)]] : []),
      source: "ENTSO-E Transparency Platform", scope: tr(D.pairs.length + " határ mért áramlása", "measured flows on " + D.pairs.length + " borders"), stars: [],
      foot: D.left.length ? tr("Hiányos adat miatt kimaradt: ", "Left out because of gaps: ") + D.left.slice(0, 4).map((x) => nm(x[0]) + "–" + nm(x[1])).join(", ") + (D.left.length > 4 ? tr(" és még ", " and ") + (D.left.length - 4) + tr("", " more") : "") : ""
    });

    function film(canvas, shape) {
      const L = LAY[shape] || LAY.portrait, c = canvas.getContext("2d"), k = L.h / L.tall, dpr = canvas.width / L.w, W = L.w - L.x, ox = L.x + W / 2 - L.mid[0] * k, oy = L.h / 2 - L.mid[1] * k, at = (p) => [ox + p[0] * k, oy + p[1] * k], s = { L, ctx: c, t: 0, anim: 20, run: {} };
      // az álló háttér egyszer készül el: tenger és a távolabbi országok, kelet felé elhalványulva
      const back = root.document.createElement("canvas"); back.width = Math.round(L.w * dpr); back.height = Math.round(L.h * dpr); const b = back.getContext("2d");
      b.setTransform(dpr * k / 10, 0, 0, dpr * k / 10, dpr * ox, dpr * oy); ctx.forEach((p) => { b.fillStyle = C.far; b.strokeStyle = C.edge; b.lineWidth = 8 / k; b.fill(p); b.stroke(p); });
      b.setTransform(dpr, 0, 0, dpr, 0, 0); b.globalCompositeOperation = "destination-in"; const fx = at([740, 0])[0], g = b.createLinearGradient(fx, 0, Math.max(fx + 40, Math.min(L.w, at([860, 0])[0])), 0); g.addColorStop(0, "#000"); g.addColorStop(1, "transparent"); b.fillStyle = g; b.fillRect(0, 0, L.w, L.h);
      b.globalCompositeOperation = "destination-over"; b.fillStyle = C.sea; b.fillRect(0, 0, L.w, L.h);
      const hatch = (() => { const q = root.document.createElement("canvas"); q.width = q.height = 8; const e = q.getContext("2d"); e.strokeStyle = "rgba(10,17,24,.55)"; e.lineWidth = 2; e.beginPath(); e.moveTo(-2, 10); e.lineTo(10, -2); e.moveTo(-2, 2); e.lineTo(2, -2); e.moveTo(6, 10); e.lineTo(10, 6); e.stroke(); return c.createPattern(q, "repeat"); })();
      const text = (v, x, y, px, weight, color, align, halo, max) => { c.font = weight + " " + px + "px " + FONT; c.textAlign = align || "left"; c.textBaseline = "alphabetic"; while (max && c.measureText(v).width > max && px > 9) c.font = weight + " " + (px -= 0.5) + "px " + FONT; if (halo) { c.lineWidth = 3; c.lineJoin = "round"; c.strokeStyle = halo; c.strokeText(v, x, y); } c.fillStyle = color; c.fillText(v, x, y); return c.measureText(v).width; };
      // a határok vonalai: a két ország közepe között; a feliratok helye az egész napra rögzített, hogy a szám ne ugráljon
      const lines = D.pairs.map((p) => { const A = EU.hub(p.a), B = EU.hub(p.b); if (!A || !B) return null; const a = at(A), q = at(B), len = Math.hypot(q[0] - a[0], q[1] - a[1]); return { p, a, b: q, len, peak: Math.max(...p.mw.map(Math.abs)) }; }).filter((l) => l && l.peak >= L.floor && l.a.concat(l.b).every((v, j) => (j % 2 ? v > -40 && v < L.h + 40 : v > L.x - 40 && v < L.w + 40)));
      const hit = (list, r) => list.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]), rect = (x, y, w, h) => [x - w / 2, y - h / 2, x + w / 2, y + h / 2], codes = [], taken = [], seen = {};
      Object.keys(M.labels).sort((x, y) => M.labels[y][2] - M.labels[x][2]).forEach((z) => { const o = EU.PARENT[z] || z, code = EU.CODE[o] || o; if (seen[o] || !EU.hub(EU.node(o))) return; const q = at(EU.hub(EU.node(o))), r = rect(q[0], q[1], code.length * 0.72 * L.f, L.f); if (M.labels[z][2] * k < 0.22 * code.length * L.f || hit(codes, r) || q[0] < L.x + 8 || q[0] > L.w - 8 || q[1] < 8 || q[1] > L.h - 8) return; seen[o] = 1; codes.push(r); s.codes = (s.codes || []).concat({ z: EU.node(o), code, q }); });
      lines.forEach((l) => [l.p.a, l.p.b].forEach((z) => { if (seen[z]) return; const q = at(EU.hub(z)); if (M.labels[z] || q[0] > L.w - 12) return; seen[z] = 1; codes.push(rect(q[0], q[1], 1.5 * L.f, L.f)); s.codes.push({ z, code: z, q }); }));      // a térkép szélén túli szomszéd (Törökország)
      if (!L.list) taken.push([0, 0, 190, 92]);      // a jelmagyarázat helye
      lines.forEach((l) => { const w = (l.peak >= 9950 ? 6 : l.peak >= 995 ? 4.4 : 3) * 0.6 * L.f + 9, h = 1.36 * L.f; if (l.len < w * 1.5) return;      // rövid vonalon a szám eltakarná a nyilat
 for (const u of [0.5, 0.42, 0.58, 0.34, 0.66, 0.28, 0.72]) { const x = l.a[0] + (l.b[0] - l.a[0]) * u, y = l.a[1] + (l.b[1] - l.a[1]) * u, r = rect(x, y, w, h); if (r[0] < L.x + 3 || r[2] > L.w - 3 || r[1] < 3 || r[3] > L.h - 3 || hit(taken, r) || hit(codes, r)) continue; taken.push(r); l.tag = [x, y, h]; return; } });

      const hour = () => clamp(Math.floor(s.t), 0, HOURS - 1);
      /** Az érték most: az óra elején rövid átmenettel az előző óráéból; az óra nagy részében pontosan a közölt érték. */
      const now = (get) => { const i = hour(), v = get(D.frames[i]), q = ease(clamp((s.t - i) / 0.3, 0, 1)); if (!i || q >= 1) return v; const w = get(D.frames[i - 1]); return num(w) ? w + (v - w) * q : v; };
      const wide = (mw) => EU.thick(mw) * L.line, tip = (mw) => Math.max(0.95 * wide(mw), 4.2);
      s.step = (dt) => { lines.forEach((l) => { const v = now((f) => f.mw[l.p.key]); s.run[l.p.key] = (s.run[l.p.key] || 0) + (v >= 0 ? 1 : -1) * EU.pace(v) * 0.85 * dt; }); };
      function arrow(l, i) {
        const mw = now((f) => f.mw[l.p.key]), a = Math.abs(mw); if (a < L.floor * 0.5) return; const fwd = mw >= 0, A = fwd ? l.a : l.b, B = fwd ? l.b : l.a, h = tip(a), w = wide(a), end = l.len - Math.max(Math.min(8, 0.25 * l.len), Math.min(0.16 * l.len, 20)), T2 = end - Math.min(1.7 * h, 0.5 * end), gap = 30;
        c.save(); c.translate(A[0], A[1]); c.rotate(Math.atan2(B[1] - A[1], B[0] - A[0])); c.globalAlpha = clamp((a - L.floor * 0.5) / (L.floor * 0.5), 0, 1);
        const al = c.globalAlpha; c.globalAlpha = al * 0.4; c.fillStyle = C.sea; c.fillRect(0, -w / 2 - 1, T2, w + 2); c.globalAlpha = al * 0.45; c.fillStyle = C.flow; c.fillRect(0, -w / 2, T2, w); c.globalAlpha = al;
        c.strokeStyle = C.edge; c.lineWidth = 1.1; c.lineJoin = "round";
        c.save(); c.beginPath(); c.rect(0, -h - 2, T2, 2 * h + 4); c.clip(); c.beginPath(); const shift = (((fwd ? 1 : -1) * (s.run[l.p.key] || 0) + i * 7.3) % gap + gap) % gap;
        for (let q = shift - gap; q < T2 + gap; q += gap) { c.moveTo(q + 0.9 * h, 0); c.lineTo(q - 0.75 * h, 0.9 * h); c.lineTo(q - 0.25 * h, 0); c.lineTo(q - 0.75 * h, -0.9 * h); c.closePath(); } c.stroke(); c.fill(); c.restore();
        c.beginPath(); c.moveTo(end, 0); c.lineTo(T2, 1.1 * h); c.lineTo(T2, -1.1 * h); c.closePath(); c.stroke(); c.fill(); c.restore();
      }
      function legend() {
        if (s.part === "cover" && !L.list) return;      // ott a nyitókép címe áll
        const x = L.legend[0]; let y = L.legend[1]; if (!L.list) { c.globalAlpha = 0.72; c.fillStyle = C.sea; c.fillRect(x - 8, y - 10, 190, 84); c.globalAlpha = 1; }
        [[-3000, tr("többet ad, mint kap", "sends out more")], [3000, tr("többet kap, mint ad", "receives more")]].forEach((q) => { c.fillStyle = EU.balColor(q[0], true); c.fillRect(x, y, 15, 15); text(q[1], x + 22, y + 12.5, L.f, 500, C.soft); y += 23; });
        text(tr("nyilak: MW, " + L.floor + " MW fölött", "arrows: MW, above " + L.floor + " MW"), x, y + 11, L.f - 1, 400, C.soft);
      }
      // fekvő képen elfér az óra legnagyobb áramlásainak listája
      function list() {
        const cover = s.part === "cover", [x, y0, w] = L.list, y = y0 + (cover ? 72 : 0), i = hour(), f = D.frames[i], R = D.pairs.map((p) => ({ from: f.mw[p.key] >= 0 ? p.a : p.b, to: f.mw[p.key] >= 0 ? p.b : p.a, v: Math.abs(f.mw[p.key]) })).sort((p, q) => q.v - p.v).slice(0, cover ? 5 : 6), most = T.one.v;
        text(tr("A legnagyobb áramlások ebben az órában", "Largest flows in this hour"), x, y, 17, 600, C.ink, "left", null, w); R.forEach((r, j) => { const Y = y + 34 + j * 46; text(way(r.from, r.to), x, Y, 16, 500, C.ink, "left", null, w - 100); text(N(r.v) + " MW", x + w - 16, Y, 16, 700, C.ink, "right"); c.fillStyle = "rgba(255,255,255,.1)"; c.fillRect(x, Y + 9, w - 16, 5); c.fillStyle = C.bar; c.fillRect(x, Y + 9, (w - 16) * r.v / most, 5); });
      }
      s.draw = () => {
        c.drawImage(back, 0, 0, L.w, L.h); c.save(); c.beginPath(); c.rect(L.x, 0, W, L.h); c.clip(); c.translate(ox, oy); c.scale(k / 10, k / 10); c.lineJoin = "round"; c.strokeStyle = C.edge; c.lineWidth = 8 / k;
        Object.keys(shapes).forEach((z) => { const o = EU.node(z), has = D.lands.indexOf(o) >= 0; c.fillStyle = has ? EU.balColor(now((f) => f.net[o]), true) : C.none; c.fill(shapes[z]); c.stroke(shapes[z]); });
        c.restore(); c.save(); c.beginPath(); c.rect(L.x, 0, W, L.h); c.clip();
        Object.keys(shapes).forEach((z) => { const o = EU.node(z); if (D.lands.indexOf(o) >= 0 && D.whole.indexOf(o) >= 0) return; c.save(); c.translate(ox, oy); c.scale(k / 10, k / 10); c.clip(shapes[z]); c.scale(10 / k, 10 / k); c.translate(-ox, -oy); c.fillStyle = hatch; c.fillRect(L.x, 0, W, L.h); c.restore(); });
        lines.slice().reverse().forEach((l) => arrow(l, l.p.key.charCodeAt(0) + l.p.key.charCodeAt(1))); const i = hour();
        (s.codes || []).forEach((q) => text(q.code, q.q[0], q.q[1] + 0.36 * L.f, L.f, 700, C.ink, "center", C.sea));
        lines.forEach((l) => { const v = Math.abs(D.frames[i].mw[l.p.key]); if (!l.tag || v < L.floor) return; const [x, y, h] = l.tag, t = N(v); c.font = "600 " + L.f + "px " + FONT; const w = c.measureText(t).width + 10; c.fillStyle = "rgba(10,17,24,.9)"; c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 1; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, h / 2); c.fill(); c.stroke(); text(t, x, y + 0.36 * L.f, L.f, 600, C.ink, "center"); });
        c.restore(); if (L.list) { const q = c.createLinearGradient(L.x - 70, 0, L.x + 60, 0); q.addColorStop(0, "rgba(10,17,24,1)"); q.addColorStop(1, "rgba(10,17,24,0)"); c.fillStyle = q; c.fillRect(0, 0, L.x + 60, L.h); list(); } legend();
      };
      return s;
    }
    return { frames: D.frames, story, film, day: D };
  }
  return Object.assign(api, { source });
});
