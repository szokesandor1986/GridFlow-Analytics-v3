/* EuroPhase – GFScene: „Egy nap mozgásban” – animált jelenet az utolsó 24 közölt óráról.
   A rajz szemléltet: a gépek forgása, a füst, a panelek fénye, az ablakok és a vezetéken futó pontok az adott óra közölt értékeihez igazodnak.
   A nap helye számított (Budapest), a felhő díszítés. Hiányzó adatnál az elem szürke és áll; hiányzó nem nulla.
   Mozgás: a GFMotion kapcsoló / prefers-reduced-motion esetén nincs lejátszás, csak álló kép; képernyőn kívül megáll; mindig megállítható.
   Videóba is menthető (gfvideo.js, csak gombnyomásra töltődik): a film() ugyanezt a rajzot adja saját vászonra, a story() a feliratait.
   A tiszta részek (sun, frames, scales, dots) Node-ban tesztelhetők (tests/test_gfscene.js). */
(function (root) {
  "use strict";
  var C = root.GFScene = root.GFScene || {};
  var H = 36e5, RAD = Math.PI / 180, LAT = 47.5, LON = 19.05;

  function num(v) { return typeof v === "number" && isFinite(v); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* A nap magassága és azimutja fokban (egyszerűsített csillagászati képlet, fokos pontosság alatt). */
  C.sun = function (ms, lat, lon) {
    var d = ms / 864e5 - 10957.5;
    var g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
    var L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * d) * RAD;
    var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
    var ha = (((18.697374558 + 24.06570982441908 * d) % 24) * 15 + (lon == null ? LON : lon)) * RAD - ra;
    var p = (lat == null ? LAT : lat) * RAD;
    var el = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(ha));
    var az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(p) - Math.tan(dec) * Math.cos(p)) / RAD + 180;
    return { el: el / RAD, az: (az + 360) % 360 };
  };

  /* Az utolsó n óra a pillanatkép órájáig. A számok a GFSystem modellből jönnek; hiányzó óra hiányzó marad. */
  C.frames = function (o, n) {
    var S = root.GFSystem, E = o && o.E;
    if (!S || !E || !E.hourly_ts) return [];
    var last = S.pickIdx(E, o.nowMs);
    if (last < 0) return [];
    var out = [];
    for (var i = Math.max(0, last - (n || 24) + 1); i <= last; i++) {
      var m = S.model({ E: E, D: o.D, F: o.F, idx: i }), ts = E.hourly_ts[i];
      var price = root.GFDay && o.D ? root.GFDay.hourlyPrice(o.D, [ts])[0] : null;
      var f = { ts: ts, load: null, gen: {}, net: null, price: num(price) ? price : null };
      if (m) {
        f.load = m.load;
        m.gen.forEach(function (g) { f.gen[g.key] = num(g.mw) ? g.mw : null; });
        f.net = m.netComplete || m.netOnly ? m.net : null;
      }
      out.push(f);
    }
    return out;
  };

  /* A látvány viszonyítási alapjai: technológiánként a beépített teljesítmény (ha közölt), különben a 24 óra csúcsa. */
  C.scales = function (frames, installed) {
    var peak = {}, load = 0;
    frames.forEach(function (f) {
      if (num(f.load)) load = Math.max(load, f.load);
      for (var k in f.gen) if (num(f.gen[k])) peak[k] = Math.max(peak[k] || 0, f.gen[k]);
    });
    var cap = {};
    Object.keys(peak).forEach(function (k) { cap[k] = installed && num(installed[k]) && installed[k] > 0 ? installed[k] : peak[k] || 1; });
    return { cap: cap, load: load || null };
  };

  C.share = function (mw, cap) { return num(mw) && num(cap) && cap > 0 ? clamp(mw / cap, 0, 1) : 0; };
  /* A vezetéken futó pontok száma: nagyjából 130 MW-onként egy, de közölt termelésnél legalább egy; 0 vagy hiány: nincs pont. */
  C.dots = function (mw) { return num(mw) && Math.abs(mw) >= 1 ? clamp(Math.round(Math.abs(mw) / 130), 1, 24) : 0; };

  if (!root.document) return;

  // C.lang: a videó nyelve (csak egy-egy képkocka rajzolása alatt él); egyébként az oldal nyelve számít
  function en() { return (C.lang || (root.GFI18n && root.GFI18n.language)) === "en"; }
  function tr(hu, e) { return en() ? e : hu; }
  function fmt(v) { return num(v) ? new Intl.NumberFormat(tr("hu-HU", "en-GB"), { maximumFractionDigits: 0 }).format(v) : "–"; }
  function clock(ms) { return new Intl.DateTimeFormat(tr("hu-HU", "en-GB"), { timeZone: "Europe/Budapest", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms)); }
  function day(ms) { return new Intl.DateTimeFormat(tr("hu-HU", "en-GB"), { timeZone: "Europe/Budapest", month: "long", day: "numeric", weekday: "long" }).format(new Date(ms)); }
  function mw(v) { return num(v) ? fmt(v) + " MW" : tr("nincs adat", "no data"); }

  // a jelenet földje mindkét témában sötét, ezért a technológiák színe itt rögzített, világos árnyalat
  var COL = { nuclear: "#9b8cff", gas: "#e8844f", coal: "#c46a6a", solar: "#f2b632", wind: "#3fc1a0", bio: "#86b84a", hydro: "#5aa2e6", "import": "#e2a24a" };
  var NAMES = { nuclear: ["Atom", "Nuclear"], gas: ["Földgáz", "Gas"], coal: ["Szén", "Coal"], solar: ["Nap", "Solar"], wind: ["Szél", "Wind"],
    bio: ["Biomassza", "Biomass"], hydro: ["Víz", "Hydro"], city: ["Fogyasztás", "Demand"], "import": ["Import", "Imports"], "export": ["Export", "Exports"] };
  function name(k) { return tr(NAMES[k][0], NAMES[k][1]); }

  // égszín a nap magassága szerint: [magasság, felső szín, alsó szín]
  var SKY = [[-12, [6, 10, 26], [16, 23, 46]], [-5, [18, 28, 66], [86, 62, 92]], [0, [48, 72, 128], [214, 122, 84]], [7, [62, 112, 176], [226, 188, 150]], [20, [66, 130, 204], [176, 208, 236]]];
  function mix(a, b, t) { return "rgb(" + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(",") + ")"; }
  function sky(el) {
    var i = 0; while (i < SKY.length - 2 && el > SKY[i + 1][0]) i++;
    var a = SKY[i], b = SKY[i + 1], t = clamp((el - a[0]) / (b[0] - a[0]), 0, 1);
    return [mix(a[1], b[1], t), mix(a[2], b[2], t)];
  }
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function layout(w) {
    if (w < 640) return { narrow: true, h: 462, g1: 208, g2: 382, k: clamp(w / 560, 0.56, 0.9),
      at: w < 330 ? { wind: [0.16, 0], solar: [0.5, 0], nuclear: [0.82, 0], gas: [0.12, 1], coal: [0.35, 1], bio: [0.585, 1], city: [0.825, 1] }
        : { wind: [0.16, 0], solar: [0.5, 0], nuclear: [0.83, 0], gas: [0.13, 1], coal: [0.36, 1], bio: [0.55, 1], city: [0.8, 1] } };
    var h = Math.round(clamp(w * 0.34, 330, 420));
    return { narrow: false, h: h, g1: h - 82, g2: h - 82, k: clamp(w / 1100, 0.66, 1),
      at: { wind: [0.085, 0], solar: [0.235, 0], nuclear: [0.385, 0], gas: [0.525, 0], coal: [0.63, 0], bio: [0.705, 0], city: [0.855, 0] } };
  }

  function line(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); }
  function along(pts, u) {
    var len = [], total = 0, i;
    for (i = 1; i < pts.length; i++) { var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); len.push(l); total += l; }
    var d = u * total;
    for (i = 0; i < len.length; i++) {
      if (d <= len[i] || i === len.length - 1) { var t = len[i] ? d / len[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t, total]; }
      d -= len[i];
    }
    return [pts[0][0], pts[0][1], total];
  }

  function Scene(host, frames, scales, signal) {
    var doc = root.document, self = this;
    this.frames = frames; this.scales = scales; this.host = host;
    this.reduced = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    this.t = this.reduced ? frames.length - 1 : 0; this.playing = false; this.userPaused = false; this.visible = false;
    this.anim = 0; this.angle = 0; this.puffs = []; this.shown = -1; this.level = null;
    host.innerHTML = this.head() + '<div class="sc-stage"><canvas role="img"></canvas><div class="sc-hud" aria-hidden="true"><b class="sc-clock"></b><span class="sc-day"></span><span class="sc-load"></span><span class="sc-price"></span><span class="sc-imp"></span></div></div>' +
      '<div class="sc-ctl"><button type="button" class="sc-play"></button><input type="range" min="0" max="' + (frames.length - 1) + '" step="1"><output></output><button type="button" class="sc-video"></button></div>' +
      '<p class="sc-note"></p><details class="sc-table"><summary></summary><div class="sc-scroll"><table><thead></thead><tbody></tbody></table></div></details>';
    this.canvas = host.querySelector("canvas"); this.ctx = this.canvas.getContext("2d");
    this.button = host.querySelector(".sc-play"); this.range = host.querySelector("input"); this.button.hidden = this.reduced;
    this.clip = host.querySelector(".sc-video"); this.clip.hidden = !(root.VideoEncoder || root.MediaRecorder);
    var on = signal ? { signal: signal } : undefined;
    this.button.addEventListener("click", function () { self.userPaused = self.playing; self.setPlaying(!self.playing); }, on);
    this.clip.addEventListener("click", function () { self.saveVideo(); }, on);
    this.range.addEventListener("input", function () { self.userPaused = true; self.setPlaying(false); self.t = +self.range.value; self.level = null; self.draw(); }, on);
    doc.addEventListener("gf-language", function () { self.texts(); self.shown = -1; self.draw(); }, on);
    this.texts(); this.resize();
    if (root.ResizeObserver) { this.ro = new root.ResizeObserver(function () { self.resize(); }); this.ro.observe(host); }
    if (root.IntersectionObserver) {
      this.io = new root.IntersectionObserver(function (es) {
        self.visible = es[es.length - 1].isIntersecting;
        if (!self.reduced && !self.userPaused) self.setPlaying(self.visible);
        else if (!self.visible) self.setPlaying(false);
      }, { threshold: 0.3 });
      this.io.observe(this.canvas);
    }
    if (signal) signal.addEventListener("abort", function () { self.setPlaying(false); if (self.ro) self.ro.disconnect(); if (self.io) self.io.disconnect(); });
  }

  // felülírható részek: az európai jelenet (gfeuday.js) ugyanezt a lejátszót használja, saját fejléccel, elrendezéssel, szöveggel és rajzzal
  Scene.prototype.head = function () { return '<header class="sc-head"><h2></h2><p></p></header>'; };
  Scene.prototype.layout = layout;
  Scene.prototype.texts = function () {
    var h = this.host, f = this.frames;
    h.querySelector("h2").textContent = tr("Egy nap mozgásban", "A day in motion");
    h.querySelector(".sc-head p").textContent = tr("Az utolsó " + f.length + " közölt óra lejátszva: ki termelt, mennyit fogyasztottunk, és mikor kellett villamos energia a határon túlról.",
      "The last " + f.length + " reported hours replayed: who generated, how much was used, and when power came from abroad.");
    h.querySelector(".sc-note").textContent = tr("Szemléltető rajz, nem térkép. A számok közölt mérések; a forgás, a füst, a fény és a pontok sűrűsége ezekhez igazodik (nem méretarányos). Az ablakok a 24 óra legnagyobb fogyasztásához viszonyítanak. A nap helye számított, a felhő díszítés.",
      "Illustrative drawing, not a map. Figures are reported measurements; rotation, smoke, light and dot density follow them (not to scale). Windows are relative to the 24-hour demand peak. The sun position is calculated; clouds are decoration.");
    this.range.setAttribute("aria-label", tr("Óra kiválasztása", "Choose an hour"));
    h.querySelector(".sc-table summary").textContent = tr("Adattábla és szöveges megfelelő", "Data table and text equivalent");
    var keys = ["nuclear", "gas", "solar", "wind", "coal", "bio"];
    h.querySelector("thead").innerHTML = "<tr><th>" + tr("Óra", "Hour") + "</th><th>" + name("city") + " MW</th>" + keys.map(function (k) { return "<th>" + name(k) + " MW</th>"; }).join("") +
      "<th>" + tr("Nettó import MW", "Net imports MW") + "</th><th>€/MWh</th></tr>";
    h.querySelector("tbody").innerHTML = f.map(function (x) {
      var ms = Date.parse(x.ts);
      return "<tr><th scope=\"row\">" + clock(ms) + "</th><td>" + fmt(x.load) + "</td>" + keys.map(function (k) { return "<td>" + fmt(x.gen[k]) + "</td>"; }).join("") +
        "<td>" + fmt(x.net) + "</td><td>" + fmt(x.price) + "</td></tr>";
    }).join("");
    this.label();
  };
  Scene.prototype.label = function () {
    this.button.textContent = this.playing ? tr("❚❚ Szünet", "❚❚ Pause") : tr("▶ Lejátszás", "▶ Play");
    this.button.setAttribute("aria-pressed", String(this.playing));
    this.clip.textContent = tr("Videó mentése", "Save video");
  };

  // ---- videó: a gfvideo.js csak az első gombnyomáskor töltődik be
  Scene.prototype.saveVideo = function () {
    var self = this, doc = root.document, b = this.clip, note = function (on) { b.disabled = on; b.textContent = on ? tr("Betöltés…", "Loading…") : tr("Videó mentése", "Save video"); };
    if (root.GFVideo) { root.GFVideo.open(this, b); return; }
    note(true);
    var s = doc.createElement("script"); s.src = root.GF && root.GF.at ? root.GF.at("assets/gfvideo.js") : "assets/gfvideo.js";
    s.onload = function () { note(false); root.GFVideo.open(self, b); };
    s.onerror = function () { s.remove(); note(false); b.textContent = tr("Most nem tölthető be, próbáld újra", "Could not be loaded, try again"); };
    doc.head.appendChild(s);
  };
  /* Ugyanaz a jelenet ugyanazokkal az adatokkal, saját vászonra és elrendezéssel; az oldalon látható példányhoz nem nyúl. */
  Scene.prototype.film = function (canvas, shape) {
    var s = Object.create(this);
    s.canvas = canvas; s.ctx = canvas.getContext("2d"); s.L = this.filmLayout(shape); s.w = s.L.w;
    s.hud = function () { /* a videó feliratait a gfvideo.js rajzolja */ };
    s.playing = true; s.t = 0; s.anim = 0; s.angle = 0; s.puffs = []; s.shown = -1; s.level = null; s.sky = null; s.tick = null;
    return s;
  };
  // fs: a feliratok betűmérete; ehhez igazodik a földsáv és a vezetékek helye
  Scene.prototype.filmLayout = function (shape) {
    if (shape === "portrait") return { film: true, narrow: true, w: 540, h: 467, g1: 172, g2: 369, k: 0.84, fs: 16, foot: 98,
      at: { wind: [0.16, 0], solar: [0.5, 0], nuclear: [0.82, 0], gas: [0.1, 1], coal: [0.29, 1], bio: [0.475, 1], city: [0.705, 1] } };
    return { film: true, narrow: false, w: 1280, h: 476, g1: 374, g2: 374, k: 1.25, fs: 17, foot: 102,
      at: { wind: [0.085, 0], solar: [0.235, 0], nuclear: [0.39, 0], gas: [0.53, 0], coal: [0.632, 0], bio: [0.715, 0], city: [0.865, 0] } };
  };
  Scene.prototype.story = function () {
    var K = ["nuclear", "hydro", "bio", "other", "coal", "gas", "wind", "solar"];
    return { id: "magyarorszag-egy-nap", title: tr("Magyarország egy nap mozgásban", "Hungary: a day in motion"),
      hook: tr("Honnan jött a magyar villamos energia egy nap alatt?", "Where did Hungary’s electricity come from over one day?"),
      sub: tr("Az erőművek, a fogyasztás és a határokon átfolyó villamos energia 24 egymást követő órája, közölt mérésekből.", "24 consecutive hours of power plants, demand and cross-border flows, from reported measurements."),
      strip: K.map(function (k) { return [k, COL[k] || "#6f7a94"]; }), value: mw,
      facts: [[tr("Legnagyobb fogyasztás", "Highest demand"), function (f) { return f.load; }], [tr("Legtöbb napenergia", "Highest solar output"), function (f) { return f.gen.solar; }],
        [tr("Legnagyobb nettó import", "Highest net imports"), function (f) { return num(f.net) && f.net > 0 ? f.net : null; }]],
      source: "ENTSO-E Transparency Platform", scope: tr("közölt mérések", "reported measurements") };
  };

  Scene.prototype.resize = function () {
    var w = Math.round(this.host.querySelector(".sc-stage").clientWidth);
    if (!w) return;
    var L = this.layout(w), dpr = Math.min(2, root.devicePixelRatio || 1);
    this.w = w; this.L = L;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(L.h * dpr);
    this.canvas.style.height = L.h + "px";
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  };

  Scene.prototype.setPlaying = function (on) {
    var self = this;
    if (on === this.playing) return;
    this.playing = on; this.label();
    if (!on) { root.cancelAnimationFrame(this.raf); return; }
    var last = null;
    this.raf = root.requestAnimationFrame(function tick(now) {
      if (!self.playing) return;
      self.raf = root.requestAnimationFrame(tick);
      if (last != null && now - last < 26) return;
      var dt = last == null ? 0 : Math.min(100, now - last); last = now;
      self.anim += dt / 1000;
      self.t = (self.t + dt / 1300) % self.frames.length;
      self.step(dt / 1000);
      self.draw();
    });
  };

  // a füst és a forgás állapota: csak lejátszás közben halad
  Scene.prototype.step = function (dt) {
    var f = this.frames[Math.floor(this.t)], cap = this.scales.cap;
    var wind = C.share(f.gen.wind, cap.wind);
    if (num(f.gen.wind) && f.gen.wind > 0.5) this.angle += dt * (0.5 + 5 * Math.pow(wind, 0.7));
    var self = this;
    ["gas", "coal", "bio"].forEach(function (k) {
      var s = C.share(f.gen[k], cap[k]);
      if (num(f.gen[k]) && f.gen[k] > 0.5 && Math.random() < dt * (1.2 + 7 * s)) self.puffs.push({ k: k, age: 0, seed: Math.random() });
    });
    this.puffs.forEach(function (p) { p.age += dt; });
    this.puffs = this.puffs.filter(function (p) { return p.age < 2.6; });
  };

  Scene.prototype.draw = function () {
    var L = this.L, w = this.w, ctx = this.ctx;
    if (!L) return;
    var n = this.frames.length, i = clamp(Math.floor(this.t), 0, n - 1), f = this.frames[i], frac = this.playing ? this.t - i : 0.5, cs = L.fs ? L.fs / 12 : 1;
    var ms = Date.parse(f.ts) + frac * H, sun = C.sun(ms), col = COL, cap = this.scales.cap, k = L.k, self = this;
    var night = clamp((2 - sun.el) / 8, 0, 1);
    // az erősségek lágyan követik az óra értékét; a feliratok mindig a közölt értéket mutatják
    var target = { solar: C.share(f.gen.solar, cap.solar), nuclear: C.share(f.gen.nuclear, cap.nuclear),
      load: this.scales.load && num(f.load) ? f.load / this.scales.load : 0 };
    if (!this.level || !this.playing) this.level = target;
    else Object.keys(target).forEach(function (key) { self.level[key] += (target[key] - self.level[key]) * 0.12; });
    var lv = this.level;

    var colsky = sky(sun.el), grad = ctx.createLinearGradient(0, 0, 0, L.h);
    grad.addColorStop(0, colsky[0]); grad.addColorStop(L.g1 / L.h, colsky[1]); grad.addColorStop(1, colsky[1]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, L.h);
    // csillagok
    if (night > 0.2) for (var s = 0; s < 70; s++) {
      ctx.globalAlpha = night * (0.35 + 0.5 * Math.abs(Math.sin(this.anim * (0.6 + rnd(s + 9)) + s)));
      ctx.fillStyle = "#fff"; ctx.fillRect(rnd(s) * w, rnd(s + 40) * L.g1 * 0.62, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
    // nap vagy hold
    var sx = w * clamp((sun.az - 80) / 200, 0.04, 0.96), sy = L.g1 - 26 - clamp(sun.el, 0, 45) / 45 * (L.g1 - 70);
    if (sun.el > -1) {
      var halo = ctx.createRadialGradient(sx, sy, 2, sx, sy, 62);
      halo.addColorStop(0, "rgba(255,214,120,.85)"); halo.addColorStop(1, "rgba(255,214,120,0)");
      ctx.fillStyle = halo; ctx.fillRect(sx - 62, sy - 62, 124, 124);
      ctx.fillStyle = "#ffd56b"; ctx.beginPath(); ctx.arc(sx, sy, 13, 0, 7); ctx.fill();
    } else {
      var mx = w * 0.62, my = 46;
      ctx.fillStyle = "#e9edf8"; ctx.beginPath(); ctx.arc(mx, my, 11, 0, 7); ctx.fill();
      ctx.fillStyle = colsky[0]; ctx.beginPath(); ctx.arc(mx + 6, my - 4, 10, 0, 7); ctx.fill();
    }
    // felhők
    ctx.fillStyle = "rgba(255,255,255," + (0.05 + 0.2 * (1 - night)).toFixed(3) + ")";
    for (var c = 0; c < 5; c++) {
      var cx = ((rnd(c + 3) * w + this.anim * (6 + 5 * rnd(c))) % (w + 180)) - 90, cy = 30 + rnd(c + 17) * L.g1 * 0.3, r = 12 + 10 * rnd(c + 5);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.arc(cx + r, cy + 3, r * 0.8, 0, 7); ctx.arc(cx - r, cy + 4, r * 0.7, 0, 7); ctx.fill();
    }
    // föld (mindkét sor)
    var grounds = L.narrow ? [L.g1, L.g2] : [L.g1];
    grounds.forEach(function (g, idx) {
      ctx.fillStyle = "#111827"; ctx.fillRect(0, g, w, idx === grounds.length - 1 ? L.h - g : L.foot || 74);
      ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 1; line(ctx, [[0, g + 0.5], [w, g + 0.5]]);
    });

    function pos(key) { var a = L.at[key]; return { x: a[0] * w, g: a[1] ? L.g2 : L.g1 }; }
    function has(key) { return num(f.gen[key]) && f.gen[key] > 0.5; }

    // szélturbinák
    var p = pos("wind");
    [[-46, 92], [0, 118], [46, 80]].forEach(function (t, j) {
      var x = p.x + t[0] * k, hy = p.g - t[1] * k;
      ctx.strokeStyle = num(f.gen.wind) ? "#e5ecf6" : "#667085"; ctx.lineWidth = 3 * k; line(ctx, [[x, p.g], [x, hy]]);
      var a = (has("wind") ? self.angle : 0) + j * 1.4;
      ctx.lineWidth = 3.4 * k; ctx.lineCap = "round";
      for (var b = 0; b < 3; b++) line(ctx, [[x, hy], [x + Math.cos(a + b * 2.094) * 36 * k, hy + Math.sin(a + b * 2.094) * 36 * k]]);
      ctx.lineCap = "butt"; ctx.fillStyle = col.wind; ctx.beginPath(); ctx.arc(x, hy, 4 * k, 0, 7); ctx.fill();
    });
    // napelemek
    p = pos("solar");
    for (var row = 0; row < 2; row++) for (var q = 0; q < 4; q++) {
      var px = p.x + (q - 2) * 30 * k + row * 8 * k, py = p.g - 8 * k - row * 24 * k, glow = has("solar") ? 0.25 + 0.75 * Math.pow(lv.solar, 0.5) : 0.1;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 24 * k, py); ctx.lineTo(px + 31 * k, py - 17 * k); ctx.lineTo(px + 7 * k, py - 17 * k); ctx.closePath();
      ctx.fillStyle = "#1d2b4a"; ctx.fill();
      ctx.globalAlpha = glow; ctx.fillStyle = col.solar; ctx.fill(); ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1; ctx.stroke();
    }
    // atomerőmű a Duna partján: négy blokk, a fényük a termeléssel arányos
    p = pos("nuclear");
    ctx.fillStyle = "#2b3350"; ctx.fillRect(p.x - 62 * k, p.g - 46 * k, 124 * k, 46 * k);
    for (var u = 0; u < 4; u++) {
      var ux = p.x + (u - 2) * 31 * k + 3 * k;
      ctx.fillStyle = "#3a4470"; ctx.fillRect(ux, p.g - 66 * k, 25 * k, 22 * k);
      ctx.globalAlpha = has("nuclear") ? 0.35 + 0.65 * lv.nuclear : 0.08; ctx.fillStyle = col.nuclear;
      ctx.fillRect(ux + 5 * k, p.g - 58 * k, 15 * k, 9 * k); ctx.fillRect(ux + 5 * k, p.g - 30 * k, 15 * k, 12 * k); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = "#596180"; ctx.fillRect(p.x + 66 * k, p.g - 88 * k, 6 * k, 88 * k);
    ctx.strokeStyle = col.hydro; ctx.lineWidth = 2;
    for (var wv = 0; wv < 2; wv++) {
      ctx.beginPath();
      for (var xx = -70; xx <= 70; xx += 5) ctx[xx === -70 ? "moveTo" : "lineTo"](p.x + xx * k, p.g + 4 + wv * 5 + Math.sin(xx / 9 + self.anim * 2.2 + wv) * 1.8);
      ctx.stroke();
    }
    // gáz, szén, biomassza
    function stack(x, g, hgt, wid) { ctx.fillStyle = "#5b6480"; ctx.fillRect(x - wid / 2, g - hgt, wid, hgt); ctx.fillStyle = "#c9ced9"; ctx.fillRect(x - wid / 2, g - hgt, wid, 4 * k); }
    function hall(x, g, wd, hgt, key) {
      ctx.fillStyle = "#2b3350"; ctx.fillRect(x, g - hgt, wd, hgt);
      ctx.globalAlpha = has(key) ? 0.9 : 0.12; ctx.fillStyle = col[key];
      for (var z = 6 * k; z < wd - 8 * k; z += 13 * k) ctx.fillRect(x + z, g - hgt + 8 * k, 6 * k, 6 * k);
      ctx.fillRect(x, g - hgt, wd, 3 * k); ctx.globalAlpha = 1;
    }
    var mouths = {};
    p = pos("gas"); hall(p.x - 40 * k, p.g, 56 * k, 36 * k, "gas"); stack(p.x + 22 * k, p.g, 82 * k, 10 * k); stack(p.x + 38 * k, p.g, 68 * k, 10 * k);
    mouths.gas = [[p.x + 22 * k, p.g - 82 * k], [p.x + 38 * k, p.g - 68 * k]];
    p = pos("coal"); hall(p.x - 24 * k, p.g, 36 * k, 30 * k, "coal"); stack(p.x + 18 * k, p.g, 70 * k, 11 * k);
    mouths.coal = [[p.x + 18 * k, p.g - 70 * k]];
    p = pos("bio");
    ctx.fillStyle = "#33452f"; ctx.beginPath(); ctx.arc(p.x - 10 * k, p.g, 17 * k, Math.PI, 0); ctx.arc(p.x + 18 * k, p.g, 12 * k, Math.PI, 0); ctx.fill();
    ctx.globalAlpha = has("bio") ? 1 : 0.15; ctx.strokeStyle = col.bio; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x - 10 * k, p.g, 17 * k, Math.PI, 0); ctx.stroke(); ctx.globalAlpha = 1;
    stack(p.x + 36 * k, p.g, 38 * k, 6 * k); mouths.bio = [[p.x + 36 * k, p.g - 38 * k]];
    this.puffs.forEach(function (pf) {
      var ms2 = mouths[pf.k], m0 = ms2[Math.floor(pf.seed * ms2.length)];
      var a = pf.age / 2.6, x = m0[0] + a * 26 * k + Math.sin(pf.age * 3 + pf.seed * 9) * 3, y = m0[1] - 6 - a * 46 * k;
      ctx.globalAlpha = (1 - a) * (pf.k === "coal" ? 0.5 : 0.38); ctx.fillStyle = pf.k === "coal" ? "#8b8f99" : "#e8ebf2";
      ctx.beginPath(); ctx.arc(x, y, (3 + a * 10) * k, 0, 7); ctx.fill();
    });
    ctx.globalAlpha = 1;
    // város: a világító ablakok aránya a fogyasztást követi
    p = pos("city");
    var heights = [44, 66, 52, 92, 60, 74, 48], bw = 22 * k, x0 = p.x - heights.length * bw / 2, id = 0;
    heights.forEach(function (hh, b) {
      var bx = x0 + b * bw, top = p.g - hh * k;
      ctx.fillStyle = b % 2 ? "#2f3859" : "#262e4b"; ctx.fillRect(bx, top, bw - 3 * k, hh * k);
      if (b === 3) { ctx.beginPath(); ctx.moveTo(bx, top); ctx.lineTo(bx + (bw - 3 * k) / 2, top - 20 * k); ctx.lineTo(bx + bw - 3 * k, top); ctx.fill(); }
      for (var wy = top + 6 * k; wy < p.g - 8 * k; wy += 11 * k) for (var wx = 0; wx < 2; wx++) {
        var on = rnd(++id) < lv.load * 0.92;
        ctx.fillStyle = on ? "rgba(255,206,112," + (0.45 + 0.5 * night) + ")" : "rgba(255,255,255,.07)";
        ctx.fillRect(bx + 3 * k + wx * 8 * k, wy, 5 * k, 6 * k);
      }
    });

    // vezetékek és a rajtuk futó pontok
    var city = pos("city"), busGap = 56 * cs, lanes = { wind: -6, solar: -3, nuclear: 0, gas: 3, coal: 6, bio: 9 };
    function path(key) {
      var a = pos(key), bus = a.g + busGap + lanes[key];
      if (L.narrow && a.g === L.g1) return [[a.x, a.g + 40 * cs], [a.x, bus], [w - 9 - lanes[key], bus], [w - 9 - lanes[key], city.g + busGap + lanes[key]], [city.x, city.g + busGap + lanes[key]], [city.x, city.g + 40 * cs]];
      return [[a.x, a.g + 40 * cs], [a.x, bus], [city.x, bus], [city.x, city.g + 40 * cs]];
    }
    function flow(pts, color, count, reverse) {
      ctx.strokeStyle = color; ctx.globalAlpha = count ? 0.34 : 0.14; ctx.lineWidth = 1.5; ctx.setLineDash(count ? [] : [3, 4]); line(ctx, pts); ctx.setLineDash([]);
      ctx.globalAlpha = 1; ctx.fillStyle = color;
      var total = count ? along(pts, 0)[2] : 0;
      for (var d = 0; d < count; d++) {
        var u = (d / count + self.anim * 70 / total) % 1, q2 = along(pts, reverse ? 1 - u : u);
        ctx.beginPath(); ctx.arc(q2[0], q2[1], 2.6, 0, 7); ctx.fill();
      }
    }
    ["wind", "solar", "nuclear", "gas", "coal", "bio"].forEach(function (key) { flow(path(key), col[key], C.dots(f.gen[key]), false); });
    var by = city.g + busGap + 14, exporting = num(f.net) && f.net < 0;
    flow([[w + 6, by], [city.x + 7, by], [city.x + 7, city.g + 40 * cs]], col["import"], C.dots(f.net), exporting);

    // feliratok a földön
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    function caption(x, g, title, value, color) {
      ctx.font = "600 " + 12 * cs + "px system-ui,sans-serif"; var half = Math.max(ctx.measureText(title).width, ctx.measureText(value).width) / 2 + 3;
      var cx2 = clamp(x, half, w - half);
      ctx.fillStyle = "#111827"; ctx.globalAlpha = 0.86; ctx.fillRect(cx2 - half, g + 13 * cs, half * 2, 30 * cs); ctx.globalAlpha = 1;
      ctx.fillStyle = color; ctx.fillText(title, cx2, g + 25 * cs);
      ctx.fillStyle = "#f2f4f8"; ctx.font = "500 " + 12 * cs + "px system-ui,sans-serif"; ctx.fillText(value, cx2, g + 39 * cs);
    }
    ["wind", "solar", "nuclear", "gas", "coal", "bio"].forEach(function (key) {
      var a = pos(key); caption(a.x, a.g, name(key), num(f.gen[key]) ? fmt(f.gen[key]) + " MW" : "–", col[key]);
    });
    caption(city.x + (L.narrow ? (w < 330 ? 8 : -4) : -30), city.g, name("city"), num(f.load) ? fmt(f.load) + " MW" : "–", "#ffd08a");
    var impTitle = (exporting ? "▶ " + name("export") : "◀ " + name("import"));
    // keskeny nézetben a behozatal a bal felső dobozban olvasható, hogy a feliratok ne fussanak egymásra (a videón nincs ilyen doboz)
    if (!L.narrow || L.film) caption(w - 44 * cs, city.g, impTitle, num(f.net) ? fmt(Math.abs(f.net)) + " MW" : "–", col["import"]);
    this.hud(f, i, impTitle, exporting);
  };

  // a rajz fölötti doboz, a csúszka és a képernyőolvasó szövege
  Scene.prototype.hud = function (f, i, impTitle, exporting) {
    var imp = this.host.querySelector(".sc-imp");
    imp.hidden = !this.L.narrow;
    imp.textContent = impTitle + ": " + mw(num(f.net) ? Math.abs(f.net) : null);
    if (i !== this.shown) {
      this.shown = i;
      var hs = Date.parse(f.ts);
      this.host.querySelector(".sc-clock").textContent = clock(hs);
      this.host.querySelector(".sc-day").textContent = day(hs);
      this.host.querySelector(".sc-load").textContent = name("city") + ": " + mw(f.load);
      this.host.querySelector(".sc-price").textContent = tr("Másnapi ár: ", "Day-ahead price: ") + (num(f.price) ? fmt(f.price) + " €/MWh" : tr("nincs adat", "no data"));
      this.range.value = String(i);
      this.range.setAttribute("aria-valuetext", clock(hs));
      this.host.querySelector("output").textContent = clock(hs);
      this.canvas.setAttribute("aria-label", tr("Szemléltető jelenet, ", "Illustrative scene, ") + day(hs) + " " + clock(hs) + ": " + name("city") + " " + mw(f.load) + "; " +
        ["nuclear", "gas", "solar", "wind"].map(function (key) { return name(key) + " " + mw(f.gen[key]); }).join("; ") + "; " +
        (exporting ? name("export") : name("import")) + " " + mw(num(f.net) ? Math.abs(f.net) : null));
    }
  };

  C.Scene = Scene;
  C.kit = { sky: sky, rnd: rnd, line: line, along: along, clamp: clamp, clock: clock, day: day };

  C.mount = function (host, o) {
    if (!host) return null;
    var frames = C.frames(o, 24);
    if (frames.length < 6) { host.hidden = true; return null; }
    host.hidden = false;
    return (host.scene = new Scene(host, frames, C.scales(frames, o.E.installed_mw), o.signal));
  };
})(typeof window !== "undefined" ? window : globalThis);
