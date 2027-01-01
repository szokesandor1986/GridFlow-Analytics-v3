/* EuroPhase – GFVideo: a mozgó jelenetek mentése videóba (MP4, H.264), közösségi oldalakra szánt alakban.
   Nem tud az egyes oldalakról: bármely jelenet menthető, amelynek van film(vászon, alak) és story() tagja (gfscene.js, gfeuday.js).
   A videó a látogató gépén készül, képkockánként, ugyanabból a rajzból és ugyanazokból a közölt számokból, mint az oldalon látható jelenet;
   semmi nem megy ki a gépről. Ár nincs a videón: a tőzsdei ár továbbadásának joga nincs tisztázva (docs/29-adatforras-matrix.md).
   A vonalas rajzok (erőművi sémák, villamos rajzok, 3D nézetek) filmjét a gfdrawfilm.js adja, ugyanezzel az ablakkal és kódolóval.
   Felépítés: nyitókép (a legtöbbet termelő óra) -> 24 óra -> záró kép három számmal. Hiányzó óra hiányzó marad.
   Ha a böngésző nem tud képkockánként H.264-et kódolni, valós idejű felvétel készül (MP4, ennek hiányában WebM).
   A tiszta részek (plan, mp4, peak, totals) Node-ban tesztelhetők (tests/test_gfvideo.js). Global: GFVideo. */
(function (root, make) {
  const api = make(root);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.GFVideo = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";
  const num = (v) => typeof v === "number" && isFinite(v), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const FPS = 30, COVER = 2, HOUR = 0.7, END = 3.6, FADE = 0.35, BITRATE = 5e6;
  // w, h: rajzolási egység; k: nagyítás a kész képhez. scene: a jelenet teteje
  const SHAPES = {
    portrait: { w: 540, h: 675, k: 2, scene: 106 },       // 1080 × 1350
    landscape: { w: 1280, h: 720, k: 1.5, scene: 88 }     // 1920 × 1080
  };

  // ================================================================ tiszta számítások
  /** Az idővonal n órához. at(i): az i. képkocka szakasza ("cover" | "day" | "end"), a szakaszon belüli idő és az óra. */
  function plan(n, fps) {
    fps = fps || FPS;
    const a = Math.round(COVER * fps), b = a + Math.round(n * HOUR * fps), frames = b + Math.round(END * fps);
    return { fps, frames, seconds: frames / fps, dayFrom: a, endFrom: b,
      at: (i) => (i < a ? { part: "cover", s: i / fps, left: (a - i) / fps, t: null } : i < b ? { part: "day", s: (i - a) / fps, left: (b - i) / fps, t: Math.min(n - 1e-6, (i - a) / (b - a) * n) } : { part: "end", s: (i - b) / fps, left: (frames - i) / fps, t: n - 0.5 }) };
  }
  /** A legnagyobb közölt érték és az órája; ha egy órában sincs adat, null. */
  function peak(frames, get) {
    let best = null;
    frames.forEach((f, i) => { const v = get(f); if (num(v) && (!best || v > best.v)) best = { v, i, ts: f.ts }; });
    return best;
  }
  /** Óránként az erőműfajták összege; whole: minden fajta megvan, amelyik a nap során bármikor közölt adatot. Adat nélküli óra összege null. */
  function totals(frames, keys) {
    const used = keys.filter((k) => frames.some((f) => num(f.gen[k])));
    return frames.map((f) => { const v = used.map((k) => f.gen[k]).filter(num); return { sum: v.length ? v.reduce((a, b) => a + Math.max(0, b), 0) : null, whole: used.length > 0 && v.length === used.length }; });
  }

  // ================================================================ MP4-fájl a kódolt képkockákból (egy H.264 sáv, hang nélkül)
  function bytes() {
    const out = [];
    const o = {
      u8: (...v) => { out.push(...v.map((x) => x & 255)); return o; }, u16: (...v) => { v.forEach((x) => o.u8(x >> 8, x)); return o; }, u32: (...v) => { v.forEach((x) => o.u8(x >>> 24, x >>> 16, x >>> 8, x)); return o; },
      str: (s) => o.u8(...Array.from(s, (c) => c.charCodeAt(0))), put: (a) => { for (const x of a) out.push(x); return o; }, done: () => out
    };
    return o;
  }
  const box = (type, ...parts) => { let n = 8; parts.forEach((p) => { n += p.length; }); const o = bytes().u32(n).str(type); parts.forEach((p) => o.put(p)); return o.done(); };
  const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000];
  // ISO/IEC 23001-8 kódok; ismeretlen vagy hiányzó érték: 2 (nem meghatározott)
  const PRIM = { bt709: 1, bt470bg: 5, smpte170m: 6 }, TRC = { bt709: 1, smpte170m: 6, "iec61966-2-1": 13 }, MTX = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };
  /** o: { width, height, fps, avcC, color, samples: [{ data, key, pts }] } (a minták dekódolási sorrendben, a pts képkocka-sorszám) -> darabok a Blobhoz */
  function mp4(o) {
    const S = o.samples, n = S.length, unit = 1000, scale = o.fps * unit, dur = n * unit, ms = Math.round(n / o.fps * 1000), reorder = S.some((s, i) => s.pts !== i);
    const full = (type, ver, flags, ...p) => box(type, bytes().u8(ver, flags >> 16, flags >> 8, flags).done(), ...p), b = bytes, col = o.color || {};
    const ftyp = box("ftyp", b().str("isom").u32(512).str("isomiso2avc1mp41").done());
    const entry = box("avc1", b().u32(0).u16(0, 1).u32(0, 0, 0, 0).u16(o.width, o.height).u32(0x480000, 0x480000, 0).u16(1).put(new Array(32).fill(0)).u16(24, 0xffff).done(),
      box("avcC", o.avcC), box("colr", b().str("nclx").u16(PRIM[col.primaries] || 2, TRC[col.transfer] || 2, col.matrix in MTX ? MTX[col.matrix] : 2).u8(col.fullRange ? 128 : 0).done()));
    const keys = S.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean);
    const moov = (at) => {
      const sizes = b().u32(0, n); S.forEach((s) => sizes.u32(s.data.length));
      const parts = [entryBox(), full("stts", 0, 0, b().u32(1, n, unit).done())];
      if (reorder) { const c = b().u32(n); S.forEach((s, i) => c.u32(1, (s.pts - i) * unit)); parts.push(full("ctts", 1, 0, c.done())); }
      parts.push(full("stss", 0, 0, b().u32(keys.length, ...keys).done()), full("stsc", 0, 0, b().u32(1, 1, n, 1).done()), full("stsz", 0, 0, sizes.done()), full("stco", 0, 0, b().u32(1, at).done()));
      return box("moov", full("mvhd", 0, 0, b().u32(0, 0, 1000, ms, 0x10000).u16(0x100, 0).u32(0, 0, ...MATRIX, 0, 0, 0, 0, 0, 0, 2).done()),
        box("trak", full("tkhd", 0, 3, b().u32(0, 0, 1, 0, ms, 0, 0).u16(0, 0, 0, 0).u32(...MATRIX, o.width << 16, o.height << 16).done()),
          box("mdia", full("mdhd", 0, 0, b().u32(0, 0, scale, dur).u16(0x55c4, 0).done()), full("hdlr", 0, 0, b().u32(0).str("vide").u32(0, 0, 0).str("EuroPhase").u8(0).done()),
            box("minf", full("vmhd", 0, 1, b().u16(0, 0, 0, 0).done()), box("dinf", full("dref", 0, 0, b().u32(1).done(), full("url ", 0, 1))), box("stbl", ...parts)))));
      function entryBox() { return full("stsd", 0, 0, b().u32(1).done(), entry); }
    };
    // a fejléc a fájl elején áll, így a videó már letöltés közben lejátszható
    const head = moov(0).length, size = S.reduce((a, s) => a + s.data.length, 0);
    return [new Uint8Array(ftyp), new Uint8Array(moov(ftyp.length + head + 8)), new Uint8Array(bytes().u32(size + 8).str("mdat").done())].concat(S.map((s) => s.data));
  }

  const api = { plan, peak, totals, mp4, SHAPES, FPS };
  if (!root.document) return api;

  // ================================================================ a képkockák
  const doc = root.document, FONT = "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
  const INK = "#f2f4f8", SOFT = "#b4bfd6", GOLD = "#ffd08a", BACK = "#0b1120", GROUND = "#111827";
  const pageLang = () => (root.GFI18n && root.GFI18n.language === "en" ? "en" : "hu");
  /** Közös tollak egy vászonhoz: szöveg (szükség szerint kisebb betűvel), sortörés, az EuroPhase jele. */
  const pens = (c) => ({
    text: (s, x, y, px, weight, color, align, max) => { c.fillStyle = color; c.textAlign = align || "left"; c.textBaseline = "alphabetic"; let q = px; do c.font = weight + " " + q + "px " + FONT; while (max && c.measureText(s).width > max && (q -= 0.5) > 9); c.fillText(s, x, y); return c.measureText(s).width; },
    wrap: (s, px, weight, max) => { c.font = weight + " " + px + "px " + FONT; const L = [""]; s.split(" ").forEach((w) => { const t = L[L.length - 1] ? L[L.length - 1] + " " + w : w; if (L[L.length - 1] && c.measureText(t).width > max) L.push(w); else L[L.length - 1] = t; }); return L; },
    mark: (x, y, size) => { if (root.GFShare && root.GFShare.mark) root.GFShare.mark(c, x, y, size); }
  });
  const KIT = { SHAPES, FPS, INK, SOFT, GOLD, BACK, GROUND, pens };

  /** A videó képkockái sorban: draw(i) a canvas-ra rajzolja az i.-t (csak előre; a kihagyott képkockák mozgása is végigszámolódik). */
  function film(scene, o) {
    if (scene.draw === true) return root.GFDrawFilm.film(scene, o, KIT);      // vonalas rajz: gfdrawfilm.js
    const sh = SHAPES[o.shape] || SHAPES.portrait, en = o.lang === "en", tr = (hu, e) => (en ? e : hu), canvas = doc.createElement("canvas"); canvas.width = sh.w * sh.k; canvas.height = sh.h * sh.k;
    const K = root.GFScene.kit, c = canvas.getContext("2d", { alpha: false }), F = scene.frames, P = plan(F.length, o.fps), tall = o.shape !== "landscape";
    const spoken = (fn) => { const was = root.GFScene.lang; root.GFScene.lang = en ? "en" : "hu"; try { return fn(); } finally { root.GFScene.lang = was; } };
    const { text, wrap, mark } = pens(c);
    const Y = spoken(() => scene.story()), keys = Y.strip.map((x) => x[0]), T = totals(F, keys), top = peak(F.map((f, i) => ({ ts: f.ts, v: T[i].sum })), (x) => x.v), first = Date.parse(F[0].ts), last = Date.parse(F[F.length - 1].ts) + 36e5;
    const day = (ms, y) => new Intl.DateTimeFormat(en ? "en-GB" : "hu-HU", { timeZone: "Europe/Budapest", year: y ? "numeric" : undefined, month: y ? "short" : "long", day: "numeric", weekday: y ? undefined : "long" }).format(ms);
    const span = spoken(() => day(first, 1) + " " + K.clock(first) + " – " + day(last, 1) + " " + K.clock(last)) + tr(" (budapesti idő)", " (Budapest time)");
    const stars = Y.stars || [], foot = Y.foot || "";      // csillag: lényeges hiány, a lábjegyzet minden képkockán ott van
    const facts = Y.facts.map((x) => [x[0] + (stars.indexOf(x[2]) >= 0 ? "*" : ""), peak(F, x[1]), x[3]]).filter((x) => x[1]), broken = T.some((t) => !t.whole);

    let s = null, at = -1;
    const start = (t) => { s = scene.film(canvas, o.shape); s.ctx = c; s.stars = stars; s.t = t; s.anim = 20; for (let j = 0; j < 84; j++) s.step(1 / 30); };      // a füst már az első képkockán is ott van
    const scenery = () => { c.save(); c.beginPath(); c.rect(0, sh.scene, sh.w, s.L.h); c.clip(); c.translate(0, sh.scene); s.draw(); c.restore(); };

    function header(i, clock) {
      c.fillStyle = BACK; c.fillRect(0, 0, sh.w, sh.scene); const ms = Date.parse(F[i].ts), r = sh.w - (tall ? 20 : 36);
      if (tall) {
        mark(20, 14, 32); text("EuroPhase", 61, 29, 18, 700, INK); text("European Energy Intelligence", 61, 44, 12, 400, SOFT); if (!clock) return;
        const cw = text(K.clock(ms), r, 56, 46, 700, INK, "right"); text(Y.title, 20, 74, 25, 700, INK, "left", sh.w - 54 - cw); text(day(ms), 20, 95, 15, 500, SOFT, "left", sh.w - 40);
      } else {
        mark(36, 20, 48); text("EuroPhase", 98, 43, 25, 700, INK); text("European Energy Intelligence", 98, 64, 14, 400, SOFT); if (!clock) return;
        text(Y.title, 340, 43, 29, 700, INK, "left", 600); text(day(ms), 340, 67, 17, 500, SOFT); text(K.clock(ms), r, 64, 56, 700, INK, "right");
      }
    }
    // az órák oszlopai: erőműfajták egymásra rakva; ami még nem jött el, halványabb
    function strip(i) {
      const y0 = sh.scene + s.L.h, x0 = tall ? 20 : 36, W = sh.w - 2 * x0, h = tall ? (foot ? 30 : 38) : foot ? 60 : 78, y = y0 + (tall ? (foot ? 49 : 58) : foot ? 96 : 116), bw = W / F.length, fs = tall ? 14 : 18; c.fillStyle = GROUND; c.fillRect(0, y0, sh.w, sh.h - y0);
      text(Y.stripTitle || tr("Termelés óránként", "Generation by hour"), x0, y - h - (tall ? 8 : 14), fs, 600, INK);
      if (top) text(tr("legtöbb: ", "highest: ") + spoken(() => Y.value(top.v)) + ", " + K.clock(Date.parse(top.ts)), sh.w - x0, y - h - (tall ? 8 : 14), fs, 500, SOFT, "right");
      F.forEach((f, j) => {
        let v = y; const x = x0 + j * bw, past = j <= i;
        if (T[j].sum == null) { c.fillStyle = "rgba(255,255,255,.16)"; c.fillRect(x + 1, y - 2, bw - 2, 2); return; }      // nincs adat: csak az alapvonal
        Y.strip.forEach((q) => { const g = f.gen[q[0]]; if (!num(g) || g <= 0) return; const d = g / top.v * h; v -= d; c.globalAlpha = (past ? 1 : 0.28) * (T[j].whole ? 1 : 0.55); c.fillStyle = q[1]; c.fillRect(x + 1, v, bw - 2, Math.max(0, d - 0.6)); }); c.globalAlpha = 1;
        if (j === i) { c.fillStyle = INK; c.fillRect(x + 1, y + 2, bw - 2, 2.4); }
      });
      const gap = broken ? tr(" · halványabb oszlop: hiányos óra", " · fainter column: incomplete hour") : "";
      const a = tr("Forrás: ", "Source: ") + Y.source, b = Y.scope + " · " + tr("szemléltető rajz", "illustrative drawing") + gap, L = tall ? [a + " · europhase.eu", b] : [a + " · " + b + " · europhase.eu"];
      if (foot) L.push(foot); L.forEach((q, j) => text(q, x0, y + (tall ? 18 + j * 14 : 28 + j * 20), tall ? 12 : 15, j ? 400 : 500, q === foot ? GOLD : SOFT, "left", W));
    }
    function cover() {
      let px = tall ? 33 : 42; const y = tall ? 58 : 84, x = tall ? 20 : 36, fit = () => wrap(Y.hook, px, 700, sh.w - 2 * x); while (fit().length > (tall ? 2 : 1) && px > 24) px--; const L = fit(), lh = px * 1.18, end = y + L.length * lh + (tall ? 32 : 38);
      c.fillStyle = BACK; c.fillRect(0, y - 2, sh.w, Math.max(0, sh.scene - y + 2)); c.fillStyle = "rgba(11,17,32,.88)"; c.fillRect(0, sh.scene, sh.w, Math.max(0, end - sh.scene));
      L.forEach((q, j) => text(q, x, y + (j + 0.82) * lh, px, 700, GOLD)); text(span, x, end - (tall ? 11 : 13), tall ? 15 : 19, 500, INK, "left", sh.w - 2 * x);
    }
    function closing(a) {
      c.globalAlpha = a; c.fillStyle = "rgba(8,12,24,.965)"; c.fillRect(0, 0, sh.w, sh.h); const m = sh.w / 2, W = tall ? 460 : 760, x = m - W / 2; let y = tall ? 46 : 42; const size = tall ? 74 : 70;
      mark(m - size / 2, y, size); y += size + (tall ? 42 : 40); text("EuroPhase", m, y, tall ? 36 : 38, 700, INK, "center"); text("European Energy Intelligence", m, y + 25, tall ? 16 : 18, 400, SOFT, "center"); y += tall ? 76 : 70;
      text(Y.title, m, y, tall ? 24 : 28, 700, INK, "center", W); text(span, m, y + 24, tall ? 14.5 : 17, 400, SOFT, "center", sh.w - 40); y += tall ? 48 : 50; const row = tall ? 66 : 72;
      facts.forEach((f) => { const q = Date.parse(f[1].ts); c.globalAlpha = a; c.fillStyle = "rgba(255,255,255,.08)"; c.fillRect(x, y, W, row - 8); text(f[0], x + 16, y + (row - 8) / 2 - 3, tall ? 17 : 20, 600, INK, "left", W - 140); text((f[2] ? f[2] + " · " : "") + day(q) + ", " + K.clock(q), x + 16, y + (row - 8) / 2 + 17, tall ? 13.5 : 15, 400, SOFT, "left", W - 140); text(spoken(() => Y.value(f[1].v)), x + W - 16, y + (row - 8) / 2 + 11, tall ? 30 : 34, 700, GOLD, "right"); y += row; });
      const z = sh.h - (tall ? 84 : 76); text("europhase.eu", m, z, tall ? 28 : 30, 700, INK, "center"); text(tr("Forrás: ", "Source: ") + Y.source + " · " + Y.scope, m, z + 24, tall ? 12.5 : 15, 400, SOFT, "center", sh.w - 40); if (foot) text(foot, m, z + (tall ? 41 : 43), tall ? 12 : 14, 400, GOLD, "center", sh.w - 40);
      if (root.GFShare) text(tr("Készítette: ", "By ") + root.GFShare.config.creator, m, z + (foot ? 61 : 46), tall ? 13 : 15, 500, SOFT, "center"); c.globalAlpha = 1;
    }

    function move(i) {
      const p = P.at(i); if (i === 0) start(top ? top.i + 0.5 : 0); else if (i === P.dayFrom) start(0);
      const dt = i === 0 ? 0 : 1 / P.fps; s.anim += dt; s.part = p.part; if (p.part === "day") s.t = p.t; s.step(dt); return p;
    }
    return { canvas, fps: P.fps, frames: P.frames, seconds: P.seconds, plan: P, story: Y, span, lang: o.lang, shape: o.shape,
      draw: (i) => {
        if (i <= at) at = -1; let p; while (at < i) p = move(++at); const h = clamp(Math.floor(s.t), 0, F.length - 1);
        c.setTransform(sh.k, 0, 0, sh.k, 0, 0); c.globalAlpha = 1; spoken(scenery); header(h, p.part !== "cover"); strip(p.part === "cover" ? F.length : h);
        if (p.part === "cover") cover(); if (p.part === "end") closing(clamp(p.s / 0.5, 0, 1));
        // rövid elsötétülés a nyitókép és a nap kezdete között
        const dim = p.part === "cover" ? 1 - p.left / FADE : p.part === "day" ? 1 - p.s / FADE : 0; if (dim > 0) { c.globalAlpha = clamp(dim, 0, 1); c.fillStyle = BACK; c.fillRect(0, 0, sh.w, sh.h); c.globalAlpha = 1; }
      } };
  }

  // ================================================================ kódolás
  const stopped = () => Object.assign(new Error("stopped"), { name: "AbortError" });
  async function codec(w, h, fps) {
    if (!root.VideoEncoder || !root.VideoFrame) return null;
    for (const id of ["avc1.640028", "avc1.4d0028", "avc1.42e028"]) {
      const cfg = { codec: id, width: w, height: h, framerate: fps, bitrate: BITRATE, bitrateMode: "variable", latencyMode: "quality", avc: { format: "avc" } };
      try { if ((await root.VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch (e) { /* a következőt próbáljuk */ }
    }
    return null;
  }
  // képkockánként: nem függ a gép sebességétől, egyetlen kép sem marad ki
  async function encode(f, cfg, o) {
    const samples = []; let desc = null, color = null, bad = null;
    const enc = new root.VideoEncoder({ error: (e) => { bad = e; }, output: (chunk, meta) => {
      const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); samples.push({ data: d, key: chunk.type === "key", pts: Math.round(chunk.timestamp * f.fps / 1e6) });
      const q = meta && meta.decoderConfig; if (q && q.description) { desc = new Uint8Array(ArrayBuffer.isView(q.description) ? q.description.buffer.slice(q.description.byteOffset, q.description.byteOffset + q.description.byteLength) : q.description.slice(0)); color = q.colorSpace; }
    } });
    enc.configure(cfg);
    try {
      for (let i = 0; i < f.frames; i++) {
        if (o.signal && o.signal.aborted) throw stopped(); if (bad) throw bad;
        f.draw(i); const v = new root.VideoFrame(f.canvas, { timestamp: Math.round(i * 1e6 / f.fps), duration: Math.round(1e6 / f.fps) }); enc.encode(v, { keyFrame: i % (f.fps * 2) === 0 }); v.close();
        if (o.progress) o.progress((i + 1) / f.frames);
        await new Promise((r) => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0); });                                     // közben az oldal él
        while (enc.encodeQueueSize > 6 && !bad) await new Promise((r) => { enc.addEventListener("dequeue", r, { once: true }); setTimeout(r, 60); });
      }
      await enc.flush(); if (bad) throw bad;
    } finally { if (enc.state !== "closed") enc.close(); }
    if (!desc || samples.length !== f.frames) throw new Error("incomplete");
    return { blob: new Blob(mp4({ width: cfg.width, height: cfg.height, fps: f.fps, avcC: desc, color, samples }), { type: "video/mp4" }), ext: "mp4" };
  }
  // tartalék: valós idejű felvétel; háttérbe tett lapon szünetel
  function record(f, o) {
    const type = root.MediaRecorder && ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1.42e028", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => root.MediaRecorder.isTypeSupported(t));
    if (!type || !f.canvas.captureStream) return Promise.reject(Object.assign(new Error("unsupported"), { name: "NotSupportedError" }));
    return new Promise((res, rej) => {
      f.draw(0); const stream = f.canvas.captureStream(f.fps), rec = new root.MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITRATE }), parts = []; let t0 = null, gone = 0, raf = 0, done = false;
      const end = () => { root.cancelAnimationFrame(raf); doc.removeEventListener("visibilitychange", hide); stream.getTracks().forEach((t) => t.stop()); };
      const hide = () => { if (doc.hidden) { gone = performance.now(); if (rec.state === "recording") rec.pause(); } else if (gone) { if (t0 != null) t0 += performance.now() - gone; gone = 0; if (rec.state === "paused") rec.resume(); } };
      rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; rec.onerror = (e) => { end(); rej(e.error || new Error("recorder")); };
      rec.onstop = () => { end(); if (done) res({ blob: new Blob(parts, { type: type.split(";")[0] }), ext: /mp4/.test(type) ? "mp4" : "webm" }); else rej(stopped()); };
      doc.addEventListener("visibilitychange", hide); rec.start(1000); let was = 0;
      raf = root.requestAnimationFrame(function tick(now) {
        if (o.signal && o.signal.aborted) { rec.stop(); return; } if (t0 == null) t0 = now; raf = root.requestAnimationFrame(tick);
        const i = Math.min(f.frames - 1, Math.floor((now - t0) / 1000 * f.fps)); if (i > was) { was = i; f.draw(i); if (o.progress) o.progress((i + 1) / f.frames); }
        if (now - t0 > f.seconds * 1000 + 150 && !done) { done = true; rec.stop(); }
      });
    });
  }
  /** A kész videó: { blob, ext, film }. o: { shape, lang, fps, signal, progress, live } (live: a valós idejű felvétel kérése, tesztekhez) */
  async function render(scene, o) {
    const run = async (how) => { const f = film(scene, o); try { return Object.assign(await how(f), { film: f }); } finally { if (f.close) f.close(); } };
    const sh = SHAPES[o.shape] || SHAPES.portrait, cfg = o.live ? null : await codec(sh.w * sh.k, sh.h * sh.k, o.fps || FPS);
    if (cfg) try { return await run((f) => encode(f, cfg, o)); } catch (e) { if (e.name === "AbortError") throw e; /* a kódoló menet közben állt le: marad a felvétel */ }
    return run((f) => record(f, o));
  }

  // ================================================================ felület
  const esc = (s) => String(s).replace(/[&<>"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[x]));
  let box2 = null;
  function open(scene, btn) {
    if (box2) box2.close();
    const ui = pageLang(), t = (hu, en) => (ui === "en" ? en : hu), was = [scene.userPaused, scene.playing], moves = !!scene.setPlaying, st = { shape: "portrait", lang: ui, url: null, out: null, job: null }, ov = doc.createElement("div"), sec = btn.closest("section[id]"), S = root.GFShare;
    const seg = (name, label, list) => '<fieldset class="gfv-seg"><legend>' + esc(label) + "</legend>" + list.map((x) => '<label><input type="radio" name="gfv-' + name + '" value="' + x[0] + '"' + (st[name] === x[0] ? " checked" : "") + "><span>" + esc(x[1]) + "</span></label>").join("") + "</fieldset>";
    ov.className = "gfsh-ov gfv"; ov.setAttribute("data-gf-nocap", "");
    ov.innerHTML = '<div class="gfsh" role="dialog" aria-modal="true" aria-labelledby="gfvT"><div class="gfsh-h"><h2 id="gfvT">' + esc(t("Videó mentése", "Save video")) + '</h2><button type="button" class="gfsh-x" data-act="close" aria-label="' + esc(t("Bezárás", "Close")) + '">×</button></div>' +
      '<div class="gfv-body"><div class="gfsh-pv gfv-pv"></div><div class="gfv-side">' + seg("shape", t("Alak", "Shape"), [["portrait", t("Álló (LinkedIn, telefon)", "Portrait (LinkedIn, phone)")], ["landscape", t("Fekvő (bemutató, honlap)", "Landscape (slides, website)")]]) + seg("lang", t("A videó nyelve", "Video language"), [["hu", "Magyar"], ["en", "English"]]) +
      '<div class="gfsh-bt"><button type="button" class="gfsh-p" data-act="make">' + esc(t("Videó készítése", "Create video")) + '</button><button type="button" class="gfsh-b" data-act="stop" hidden>' + esc(t("Mégse", "Cancel")) + '</button><a class="gfsh-p" data-act="get" hidden>' + esc(t("Videó letöltése", "Download video")) + '</a><button type="button" class="gfsh-b" data-act="share" hidden>' + esc(t("Megosztás…", "Share…")) + "</button></div>" +
      '<progress class="gfv-bar" max="1" value="0" hidden aria-label="' + esc(t("A videó készül", "Creating the video")) + '"></progress><p class="gfsh-note" role="status"></p></div></div>' +
      '<label class="gfsh-tl" for="gfvTxt">' + esc(t("Posztszöveg (szerkeszthető)", "Post text (editable)")) + '</label><textarea id="gfvTxt" rows="5"></textarea><div class="gfsh-bt"><button type="button" class="gfsh-b" data-act="copy">' + esc(t("Szöveg másolása", "Copy text")) + '</button><a class="gfsh-b" data-act="li" target="_blank" rel="noopener noreferrer">' + esc(t("LinkedIn megnyitása", "Open LinkedIn")) + "</a></div>" +
      '<p class="gfsh-hint">' + esc(t("A videó a te eszközödön készül, és semmi nem megy ki magától: töltsd le, a LinkedIn szerkesztőjében csatold, és te küldöd el a posztot. Nincs hangja; a LinkedIn némítva indítja a videókat, ezért minden szöveg a képen van.",
        "The video is created on your device and nothing is published automatically: download it, attach it in the LinkedIn editor and send the post yourself. It has no sound; LinkedIn starts videos muted, so all text is in the picture.")) + "</p></div>";
    const $ = (a) => ov.querySelector('[data-act="' + a + '"]'), pv = ov.querySelector(".gfv-pv"), bar = ov.querySelector("progress"), note = ov.querySelector(".gfsh-note"), ta = ov.querySelector("textarea"), say = (x) => { note.textContent = x; };
    const link = () => { if (S) $("li").href = S.linkedinHref(ta.value); }, name = () => "europhase-" + st.out.film.story.id + "-" + (st.shape === "portrait" ? "4x5" : "16x9") + "-" + st.lang + (scene.frames ? "-" + String(scene.frames[scene.frames.length - 1].ts).slice(0, 10) : "") + "." + st.out.ext;
    const drop = () => { if (st.url) URL.revokeObjectURL(st.url); st.url = st.out = null; $("get").hidden = $("share").hidden = true; $("make").hidden = false; };
    // nyitókép: azonnal látszik, milyen lesz a videó; a posztszöveg a videó nyelvén szól
    function preview() {
      drop(); say(""); const f = film(scene, st); f.draw(0); if (f.close) f.close(); pv.textContent = ""; f.canvas.setAttribute("role", "img"); f.canvas.setAttribute("aria-label", t("A videó nyitóképe: ", "Opening picture of the video: ") + f.story.hook); pv.append(f.canvas); pv.setAttribute("data-shape", st.shape);
      if (S) ta.value = S.postText({ title: f.story.hook, sub: "", url: S.permalink(location.href, sec ? sec.id : ""), source: f.story.source, lang: st.lang }).replace("\n\n", "\n" + (f.story.post || f.story.sub) + (f.span ? "\n" + f.span : "") + (f.story.foot ? "\n" + f.story.foot : "") + "\n\n"); link();
      say(t("Hossza " + Math.round(f.seconds) + " másodperc, mérete " + f.canvas.width + " × " + f.canvas.height + " képpont.", "Length " + Math.round(f.seconds) + " seconds, size " + f.canvas.width + " × " + f.canvas.height + " pixels.") + (f.still ? t(" A mozgás ezen az eszközön ki van kapcsolva, ezért a videóban is áll a rajz.", " Motion is switched off on this device, so the drawing stands still in the video too.") : ""));
    }
    function busy(on) { $("make").hidden = on; $("stop").hidden = bar.hidden = !on; ov.querySelectorAll("input").forEach((x) => { x.disabled = on; }); bar.value = 0; }
    async function start() {
      const job = st.job = new AbortController(); busy(true); $("stop").focus(); say(t("A videó készül. Hagyd nyitva ezt a lapot.", "Creating the video. Keep this page open."));
      try {
        const r = await render(scene, { shape: st.shape, lang: st.lang, signal: job.signal, progress: (p) => { bar.value = p; } }); if (!box2 || st.job !== job) return;
        busy(false); $("make").hidden = true; st.out = r; st.url = URL.createObjectURL(r.blob); const v = doc.createElement("video"); Object.assign(v, { src: st.url, controls: true, muted: true, playsInline: true, loop: true }); v.setAttribute("aria-label", t("A kész videó: ", "The finished video: ") + r.film.story.title); pv.textContent = ""; pv.append(v);
        const g = $("get"); g.href = st.url; g.download = name(); g.hidden = false; g.focus(); let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [new File([r.blob], name(), { type: r.blob.type })] })); } catch (e) { /* nincs megosztás */ } $("share").hidden = !can;
        const mb = new Intl.NumberFormat(ui === "en" ? "en-GB" : "hu-HU", { maximumFractionDigits: 1 }).format(r.blob.size / 1e6);
        say(t("Kész: " + r.ext.toUpperCase() + ", " + mb + " MB.", "Done: " + r.ext.toUpperCase() + ", " + mb + " MB.") + (r.ext === "webm" ? t(" Ez a böngésző MP4-et nem tud készíteni; Chrome-ban, Edge-ben vagy Safariban MP4 lesz.", " This browser cannot create MP4; Chrome, Edge or Safari can.") : ""));
      } catch (e) {
        if (!box2 || st.job !== job) return; busy(false); $("make").focus();
        say(e.name === "AbortError" ? t("Megszakítva.", "Cancelled.") : e.name === "NotSupportedError" ? t("Ez a böngésző nem tud videót készíteni. Próbáld Chrome-ban, Edge-ben vagy Safariban.", "This browser cannot create videos. Try Chrome, Edge or Safari.") : t("A videó most nem készült el. Próbáld újra.", "The video could not be created. Please try again."));
      }
    }
    const key = (e) => {
      if (e.key === "Escape") { e.preventDefault(); close(); return; } if (e.key !== "Tab") return;
      const f = [...ov.querySelectorAll("button,a[href],textarea,input,video")].filter((x) => !x.disabled && x.offsetParent), a = doc.activeElement; if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    function close() { if (st.job) st.job.abort(); drop(); ov.remove(); doc.removeEventListener("keydown", key, true); box2 = null; if (moves) scene.userPaused = was[0]; if (btn.isConnected) { btn.focus(); if (moves && was[1]) scene.setPlaying(true); } }
    ov.addEventListener("change", (e) => { const m = /^gfv-(shape|lang)$/.exec(e.target.name || ""); if (m) { st[m[1]] = e.target.value; preview(); } }); ta.addEventListener("input", link);
    ov.addEventListener("click", (e) => {
      if (e.target === ov && !(st.job && $("make").hidden && !st.out)) { close(); return; } const q = e.target.closest("[data-act]"), a = q && q.getAttribute("data-act"); if (!a) return;
      if (a === "close") close(); else if (a === "make") start(); else if (a === "stop") st.job.abort();
      else if (a === "copy") (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(() => say(t("A szöveg a vágólapon.", "Text copied.")), () => { ta.select(); say(t("Jelöld ki és másold a szöveget.", "Select and copy the text.")); });
      else if (a === "share" && st.out) navigator.share({ files: [new File([st.out.blob], name(), { type: st.out.blob.type })], text: ta.value }).catch(() => { /* mégse */ });
    });
    if (moves) { scene.userPaused = true; scene.setPlaying(false); }           // két mozgás egyszerre fölösleges terhelés
    doc.body.append(ov); doc.addEventListener("keydown", key, true); box2 = { close }; $("close").focus(); preview();
  }

  return Object.assign(api, { film, render, open });
});
