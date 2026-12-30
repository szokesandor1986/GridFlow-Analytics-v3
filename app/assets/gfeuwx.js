/* EuroPhase – GFEuWx: „Szél és nap Európában” (E47, kezdőlap). Mozgó térkép az elmúlt 24 óráról a szél- és naperőművek közölt termeléséből (ENTSO-E).
   Adat: a rotor mérete a szélerőművek teljesítménye, a forgása az elmúlt napok csúcsához mért arány; az ország sárgája a naperőműveké ugyanígy; az éjszaka a nap
   csillagászati állásából számolt. Nem adat: a rotor formája és a lapátok pillanatnyi helye. Szélirányt nem mutat, mert azt nem gyűjtjük.
   Ami hiányzik, az üres marad, sosem nulla. A számoló rész tiszta (tests/test_gfeuwx.js). Global: GFEuWx. */
(function (root, make) {
  const api = make(root, typeof module === "object" && module.exports ? require("./gfeuropa.js") : root.GFEuropa, typeof module === "object" && module.exports ? require("./gfeumap.js") : root.GFEuMap);
  if (typeof module === "object" && module.exports) module.exports = api; else root.GFEuWx = api;
})(typeof window !== "undefined" ? window : this, function (root, EU, M) {
  "use strict";
  const num = (v) => typeof v === "number" && isFinite(v), FUELS = ["wind", "solar"], MIN = { wind: 50, solar: 50 };      // MW: ennél kisebb heti csúcsú flotta nem kap jelet

  /** A térkép egységei: ahol az árzónáknak saját soruk van, ott a zóna, máshol az ország. { id, shapes, lat, lon, x, y, wind:{v,top}, solar:{v,top} } */
  function units(m) {
    const has = (z, f) => m.g[z] && m.g[z][f] && m.g[z][f].some(num), out = [], n = m.ts.length;
    EU.COUNTRIES.forEach((c) => {
      const zones = EU.SPLIT[c] || [], own = zones.length && zones.every((z) => M.shapes[z]) && zones.some((z) => has(z, "wind") || has(z, "solar")), list = own ? zones : [c];
      list.forEach((z) => {
        const shapes = M.shapes[z] ? [z] : zones.filter((q) => M.shapes[q]), l = M.labels[z] || M.labels[(EU.CENTER[z] || {}).z]; if (!shapes.length || !l) return;
        const at = EU.unproject(l[0], l[1]), u = { id: z, c, shapes, lat: at[0], lon: at[1], x: l[0], y: l[1] }; let any = false;
        FUELS.forEach((f) => { const v = Array(n).fill(null); let top = 0; if (z === c || has(z, f)) for (let i = 0; i < n; i++) { const p = EU.part(m, z, i, [f]); if (num(p)) { v[i] = p; if (i <= m.to) top = Math.max(top, p); } } u[f] = { v, top }; any = any || top >= MIN[f]; });
        if (any) out.push(u);
      });
    });
    return out;
  }
  /** Két óra között egyenletesen; ha a kettő közül egy hiányzik, a megvan órához közelebb eső fél órában annak az értéke, egyébként null. */
  function between(v, p) { const a = Math.floor(p), k = p - a, x = v[a], y = v[a + 1]; if (k < 1e-6) return num(x) ? x : null; if (num(x) && num(y)) return x + (y - x) * k; if (num(x) && k < 0.5) return x; return num(y) && k >= 0.5 ? y : null; }
  /** Európa összege egy órában: csak azok az országok, amelyek abban az órában közöltek. { wind, solar, all, n } */
  function total(m, i) {
    const o = { wind: null, solar: null, all: null, n: 0 }; EU.COUNTRIES.forEach((z) => { const a = EU.made(m, z, i); if (a == null) return; o.n++; o.all = (o.all || 0) + a; FUELS.forEach((f) => { const p = EU.part(m, z, i, [f]); if (num(p)) o[f] = (o[f] || 0) + Math.max(0, p); }); }); return o;
  }
  /** Az óra legerősebb országa egy forrásból. { z, mw, of (a heti csúcs aránya) } vagy null */
  function best(m, i, f) {
    let b = null; EU.COUNTRIES.forEach((z) => { const p = EU.part(m, z, i, [f]); if (num(p) && p >= MIN[f] && (!b || p > b.mw)) b = { z, mw: p }; }); if (!b) return null;
    let top = 0; for (let k = 0; k <= m.to; k++) top = Math.max(top, EU.part(m, b.z, k, [f]) || 0); b.of = top ? b.mw / top : null; return b;
  }

  // ================================================================ térkép
  const VB = [176, 190, 600, 470], NIGHT = [6, -12];                                  // kivágat a térkép egységeiben; a nap magassága, ahol a sötétedés kezdődik és teljes
  const dark = (h) => Math.max(0, Math.min(1, (NIGHT[0] - h) / (NIGHT[0] - NIGHT[1])));
  function chart(box, o) {
    const doc = box.ownerDocument, m = o.m, U = units(m), cv = doc.createElement("canvas"), base = doc.createElement("canvas"), sky = doc.createElement("canvas"), tip = doc.createElement("div"), c = cv.getContext("2d"), b = base.getContext("2d");
    cv.setAttribute("aria-hidden", "true"); tip.className = "eu-tip"; box.textContent = ""; box.append(cv, tip);
    const far = new Path2D(), every = new Path2D(); Object.keys(M.ctx).forEach((z) => far.addPath(new Path2D(M.ctx[z]))); Object.keys(M.shapes).forEach((z) => every.addPath(new Path2D(M.shapes[z])));
    U.forEach((u) => { u.path = new Path2D(); u.shapes.forEach((z) => u.path.addPath(new Path2D(M.shapes[z]))); u.turn = (u.x * 7 + u.y * 3) % 6.28; });
    const peak = Math.max(1, ...U.map((u) => u.wind.top)), FONT = root.getComputedStyle(doc.body).fontFamily || "sans-serif", C = {}, N = (v, d) => EU.nf(v, d, o.en());
    let W = 0, H = 0, dpr = 1, k = 1, v = [0, 0], sig = "", at = m.to, on = false, raf = 0, prev = 0;
    const X = (x) => (x - v[0]) * k, Y = (y) => (y - v[1]) * k, geo = (x) => { const s = k * dpr / 10; x.setTransform(s, 0, 0, s, -v[0] * k * dpr, -v[1] * k * dpr); x.lineJoin = "round"; };
    function colors() { const q = root.getComputedStyle(box); C.halo = q.getPropertyValue("--m-halo").trim(); ["land", "line", "sea", "sun", "night", "rotor"].forEach((n) => { C[n] = q.getPropertyValue("--wx-" + n).trim(); }); C.ink = q.getPropertyValue("--ink").trim(); }
    function size() {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return false; if (w === W && h === H) return true;
      W = w; H = h; dpr = Math.min(2, root.devicePixelRatio || 1); [cv, base].forEach((x) => { x.width = Math.round(w * dpr); x.height = Math.round(h * dpr); });
      k = Math.max(w / VB[2], h / VB[3]); v = [VB[0] + VB[2] / 2 - w / 2 / k, VB[1] + VB[3] / 2 - h / 2 / k]; sig = "";
      sky.width = 48; sky.height = Math.max(8, Math.round(48 * h / w)); sky.geo = []; for (let j = 0; j < sky.height; j++) for (let i = 0; i < 48; i++) sky.geo.push(EU.unproject(v[0] + (i + 0.5) / 48 * w / k, v[1] + (j + 0.5) / sky.height * h / k)); return true;
    }
    function ground() {
      const want = [W, H, C.land].join("|"); if (want === sig) return; sig = want;
      b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = C.sea; b.fillRect(0, 0, base.width, base.height); geo(b); b.lineWidth = 8 / k; b.fillStyle = C.land; b.strokeStyle = C.line; b.globalAlpha = 0.45; b.fill(far); b.globalAlpha = 1; b.stroke(far); b.fill(every); b.stroke(every);
    }
    /** Az éj árnyéka: a nap állásából, 48 oszlopos rácson, simítva. */
    function night(p) {
      const i = Math.floor(p), ms = m.ts[i], t = (typeof ms === "number" ? ms : Date.parse(ms)) + (p - i) * 36e5, S = EU.sun(t), g = sky.getContext("2d"), im = g.createImageData(sky.width, sky.height), rgb = C.night.match(/\d+/g).map(Number);
      sky.geo.forEach((q, n) => { im.data[4 * n] = rgb[0]; im.data[4 * n + 1] = rgb[1]; im.data[4 * n + 2] = rgb[2]; im.data[4 * n + 3] = Math.round(255 * (rgb[3] == null ? 0.5 : rgb[3] / 100) * dark(EU.elev(q[0], q[1], S))); });
      g.putImageData(im, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(sky, 0, 0, W, H);
    }
    const radius = (mw) => Math.max(5.5, Math.sqrt(mw / peak) * Math.max(20, Math.min(34, W * 0.052)));
    function rotor(x, y, r, a, u) {
      c.lineCap = "round"; const tall = r * 1.5; [[C.halo, 3], [C.rotor, 0]].forEach((s) => {
        c.strokeStyle = c.fillStyle = s[0]; c.lineWidth = Math.max(1.2, r * 0.1) + s[1]; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + tall); c.stroke();
        for (let n = 0; n < 3; n++) { const q = a + n * 2.0944, ux = Math.sin(q), uy = -Math.cos(q), w = Math.max(1.1, r * 0.13) + s[1] * 0.4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + ux * r * 0.35 - uy * w * 1.5, y + uy * r * 0.35 + ux * w * 1.5, x + ux * r, y + uy * r); c.quadraticCurveTo(x + ux * r * 0.4 + uy * w * 0.5, y + uy * r * 0.4 - ux * w * 0.5, x, y); c.closePath(); c.fill(); if (s[1]) { c.lineWidth = s[1]; c.stroke(); } }
        c.beginPath(); c.arc(x, y, Math.max(1.5, r * 0.12) + s[1] * 0.4, 0, 6.2832); c.fill();
      });
      // a lapátvégek nyoma: annál hosszabb, minél közelebb jár az ország a heti csúcshoz
      if (u > 0.08) { c.strokeStyle = C.rotor; c.lineWidth = 1.3; for (let n = 0; n < 3; n++) { const q = a + n * 2.0944 - Math.PI / 2; c.globalAlpha = 0.5; c.beginPath(); c.arc(x, y, r * 1.02, q - 0.12 - 1.2 * u, q - 0.12); c.stroke(); } c.globalAlpha = 1; }
      c.lineCap = "butt";
    }
    function paint(dt) {
      if (!size()) return; if (!C.land) colors(); ground(); const p = at;
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(base, 0, 0); night(p);
      geo(c); U.forEach((u) => { const s = u.solar.top >= MIN.solar ? between(u.solar.v, p) : null; if (!s) return; c.globalAlpha = 0.92 * Math.pow(Math.min(1, s / u.solar.top), 0.75); c.fillStyle = C.sun; c.fill(u.path); }); c.globalAlpha = 1; c.lineWidth = 7 / k; c.strokeStyle = C.line; c.stroke(every);
      c.setTransform(dpr, 0, 0, dpr, 0, 0); const list = U.filter((u) => u.wind.top >= MIN.wind).map((u) => ({ u, w: between(u.wind.v, p) })).filter((x) => x.w != null).sort((a, e) => a.u.y - e.u.y), said = [];
      list.forEach((x) => { const q = Math.min(1, x.w / x.u.wind.top), r = radius(x.w); x.r = r; x.u.turn += (dt || 0) * (0.25 + 5.2 * q); rotor(X(x.u.x), Y(x.u.y) - r * 0.35, r, x.u.turn, o.still ? 0 : q); });
      c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; list.sort((a, e) => e.w - a.w).slice(0, 8).forEach((x) => { if (x.w < 950) return; const s = N(x.w / 1000, x.w < 9950 ? 1 : 0), px = X(x.u.x), py = Y(x.u.y) + x.r * 1.15 + 9; c.font = "700 " + (x.r > 18 ? 15 : 12.5) + "px " + FONT; const w = c.measureText(s).width / 2 + 3; if (said.some((q) => Math.abs(q[0] - px) < q[2] + w && Math.abs(q[1] - py) < 15)) return; said.push([px, py, w]); c.lineWidth = 3.5; c.strokeStyle = C.halo; c.strokeText(s, px, py); c.fillStyle = C.ink; c.fillText(s, px, py); });
    }
    function hit(e) { const r = box.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; c.setTransform(1, 0, 0, 1, 0, 0); const x = (px / k + v[0]) * 10, y = (py / k + v[1]) * 10; return { u: U.find((u) => c.isPointInPath(u.path, x, y)) || null, x: px, y: py }; }
    const hide = () => { tip.className = "eu-tip"; };
    function show(h) {
      const en = o.en(), t = (hu, e) => (en ? e : hu), i = Math.round(at), row = (f, name) => { const q = h.u[f], x = q.v[i]; return "<dt>" + name + "</dt><dd>" + (x == null ? "<small>" + t("nincs adat", "no data") + "</small>" : N(x) + " MW") + "</dd>" + (x == null || q.top < MIN[f] ? "" : '<dt class="s">' + t("a hét csúcsához képest", "of the week's peak") + '</dt><dd class="s">' + N(100 * x / q.top) + (en ? "%" : " %") + "</dd>"); };
      tip.innerHTML = "<b>" + root.GF.esc(EU.name(h.u.id, en)) + "</b><dl>" + row("wind", t("Szél", "Wind")) + row("solar", t("Nap", "Solar")) + "</dl>"; tip.className = "eu-tip on";
      const a = tip.offsetWidth, d = tip.offsetHeight; tip.style.left = Math.min(Math.max(6, h.x + 14), W - a - 6) + "px"; tip.style.top = Math.max(4, h.y - d - 12 < 4 ? Math.min(H - d - 4, h.y + 16) : h.y - d - 12) + "px";
    }
    box.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const h = hit(e); if (h.u) show(h); else hide(); }); box.addEventListener("pointerleave", hide); box.addEventListener("click", (e) => { const h = hit(e); if (h.u) show(h); else hide(); });
    // csak a képernyőn és csak kért mozgásnál fut, másodpercenként legfeljebb 30 képpel
    const loop = (ts) => { if (!on) { raf = 0; return; } raf = root.requestAnimationFrame(loop); if (ts - prev < 32) return; const dt = Math.min(0.1, (ts - (prev || ts)) / 1000); prev = ts; if (o.step) o.step(dt); paint(dt); };
    const s = { seen: false, units: U, draw(p) { at = p; box.dataset.at = p.toFixed(2); if (!on) paint(0); }, paint: () => paint(0), hide }, wake = (yes) => { on = yes && !o.still && !doc.hidden; if (on && !raf) { prev = 0; raf = root.requestAnimationFrame(loop); } };
    if (root.IntersectionObserver) new IntersectionObserver((es) => { s.seen = es[es.length - 1].isIntersecting; wake(s.seen); if (s.seen ? o.seen : o.away) (s.seen ? o.seen : o.away)(); }, { threshold: 0.3 }).observe(box); else { s.seen = true; wake(true); }
    doc.addEventListener("visibilitychange", () => wake(s.seen)); doc.addEventListener("gf-theme", () => { colors(); sig = ""; paint(0); });
    return s;
  }

  // ================================================================ a kezdőlap sávja
  /** host: a szakasz doboza; o: { m } – a gfeuropa.js modellje. Vissza: { stop } vagy null, ha nincs mit mutatni. */
  function mount(host, o) {
    const doc = host.ownerDocument, m = o.m, q = (s) => host.querySelector(s), en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), N = (v, d) => EU.nf(v, d, en());
    const still = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches), box = q(".eh-map"), btn = q(".eu-play button"), range = q(".eu-play input"), out = q(".eu-play output");
    if (!m || m.to < 1 || total(m, m.to).n === 0) return null; let p = m.to, run = 0, done = false, map = null, shown = -1;
    const clock = (i) => new Date(m.ts[i]).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" }), day = (i) => new Date(m.ts[i]).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "short", day: "numeric", timeZone: "Europe/Budapest" });
    const gw = (v) => (v == null ? '<span class="no">' + t("nincs adat", "no data") + "</span>" : N(v / 1000, v < 9950 ? 1 : 0) + " <small>GW</small>");
    function words() {
      const i = Math.round(p), T = total(m, i), share = (x) => (x == null || !T.all ? "" : t("a termelés " + N(100 * x / T.all) + "\u00a0%\u2011a", N(100 * x / T.all) + "% of generation")); shown = i;
      q(".eh-nums").innerHTML = '<div class="eu-num" data-k="wind"><dt>' + t("Szélerőművek", "Wind farms") + "</dt><dd>" + gw(T.wind) + '</dd><dd class="n">' + share(T.wind) + '</dd></div><div class="eu-num" data-k="solar"><dt>' + t("Naperőművek", "Solar plants") + "</dt><dd>" + gw(T.solar) + '</dd><dd class="n">' + share(T.solar) + "</dd></div>";
      const w = best(m, i, "wind"), s = best(m, i, "solar"), nm = (z) => EU.name(z, en());
      q(".eh-say").textContent = [w && t("A legtöbb szélenergia ebben az órában: " + nm(w.z) + ", a hét csúcsának " + N(100 * w.of) + "\u00a0%\u2011a.", "Most wind power this hour: " + nm(w.z) + ", at " + N(100 * w.of) + "% of its peak this week."), s ? t("A legtöbb napenergia: " + nm(s.z) + ", " + N(s.mw / 1000, 1) + " GW.", "Most solar power: " + nm(s.z) + ", " + N(s.mw / 1000, 1) + " GW.") : t("Napenergia ebben az órában szinte sehol nincs.", "Almost no solar power anywhere this hour.")].filter(Boolean).join(" ");
      q(".eh-src").textContent = t("ENTSO-E, " + T.n + " ország. Az éjszaka határa számított.", "ENTSO-E, " + T.n + " countries. The edge of night is calculated.");
    }
    function label() { const i = Math.round(p); out.textContent = day(i) + " " + clock(i); range.value = i - m.from; range.setAttribute("aria-valuetext", out.textContent); btn.classList.toggle("run", !!run); btn.setAttribute("aria-label", run ? t("Megállítás", "Pause") : t("Az elmúlt 24 óra lejátszása", "Play the last 24 hours")); range.setAttribute("aria-label", t("Óra", "Hour")); if (i !== shown) words(); }
    const go = (x) => { p = x; label(); map.draw(p); }, stop = () => { run = 0; if (map) go(Math.round(p)); };
    function start() { map.hide(); run = 1; if (p >= m.to - 0.01) p = m.from; if (still) { const tick = () => { if (!run) return; if (p >= m.to) return stop(); go(p + 1); root.setTimeout(tick, 450); }; tick(); } label(); }
    map = chart(box, { m, en, still, step(dt) { if (!run) return; p = Math.min(m.to, p + dt * 2.2); label(); map.draw(p); if (p >= m.to) stop(); }, seen() { if (!done && !still) { done = true; start(); } }, away() { if (run) { run = 0; go(m.to); } } });
    range.min = 0; range.max = m.to - m.from; btn.addEventListener("click", () => { done = true; if (run) stop(); else start(); }); range.addEventListener("input", () => { done = true; run = 0; go(m.from + +range.value); });
    doc.addEventListener("gf-language", () => { words(); label(); map.paint(); }); let w = 0; const fit = () => { if (box.clientWidth !== w) { w = box.clientWidth; map.paint(); } }; if (root.ResizeObserver) new ResizeObserver(() => root.requestAnimationFrame(fit)).observe(box); else root.addEventListener("resize", fit);
    words(); go(p); return { stop, map };
  }
  return { units, between, total, best, dark, chart, mount, MIN };
});
