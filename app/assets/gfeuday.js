/* EuroPhase – GFEuDay: „Európa egy nap mozgásban”, animált jelenet az utolsó 24 teljesen közölt óráról (kezdőlap).
   Európa keresztmetszete nyugatról keletre: tengeri szél, atomerőmű, gáz és szén, hegyvidék vízerőművel és szivattyús tározóval, biomassza, város, naperőmű.
   A forgás, a füst, a gőz, a víz, a fény és a pontok sűrűsége az adott óra közölt értékeihez igazodik. A nap helye számított, ezért a hajnal és az este
   keletről nyugatra vonul végig a képen. Egy sor összegébe csak az az ország kerül, amelynek abban a sorban mind a 24 órája megvan: így az órák
   összehasonlíthatók, és hiányzó adat sosem lesz nulla. A lejátszó a gfscene.js-é. Az adatrész tiszta (tests/test_gfeuday.js). Global: GFEuDay. */
(function (root, make) {
  const api = make(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GFEuDay = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";
  const num = (v) => typeof v === "number" && isFinite(v), H = 36e5, HOURS = 24;
  const FUELS = ["nuclear", "wind", "solar", "hydro", "gas", "coal", "bio", "other"];
  const LON = [-9, 28], LAT = 50;                                                 // a kép két széle: Lisszabon és Helsinki hosszúsága

  // ================================================================ adat
  /** Egy ország egy erőműfajtája egy órában. undefined: ilyen erőmű nincs a közlésben; null: volna, de abban az órában nincs adat. */
  function fuel(EU, m, z, f, i) {
    const one = (a) => (a ? (num(a[i]) ? Math.max(0, a[i]) : null) : undefined), g = m.g[z];
    if (g) return one(g[f]);
    let s, any = false; for (const p of EU.SPLIT[z] || []) { const v = m.g[p] ? one(m.g[p][f]) : undefined; if (v === undefined) continue; any = true; if (v === null) return null; s = (s || 0) + v; }
    return any ? s : undefined;
  }
  function demand(EU, m, z, i) {
    if (m.l[z]) return EU.load(m, z, i);
    const parts = (EU.SPLIT[z] || []).filter((p) => m.l[p]); if (!parts.length) return undefined;
    let s = 0; for (const p of parts) { const v = EU.load(m, p, i); if (v == null) return null; s += v; } return s;
  }
  /** Egy sor összege a [from, to] órákra: csak azok az országok, amelyeknek minden órájuk megvan. miss: akiknek van ilyen sora, de hiányos; w: a megtartott rész aránya. */
  function row(zones, get, from, to) {
    const out = { v: [], set: [], miss: [], w: 1 }; let kept = 0, all = 0;
    zones.forEach((z) => {
      const a = []; for (let i = from; i <= to; i++) a.push(get(z, i));
      const got = a.filter(num); if (!a.some((v) => v !== undefined) || !got.length) return;
      const mean = got.reduce((s, v) => s + v, 0) / got.length; all += mean;
      if (got.length === a.length) { kept += mean; out.set.push(z); a.forEach((v, k) => { out.v[k] = (out.v[k] || 0) + v; }); } else out.miss.push([z, mean, got.length]);
    });
    out.w = all > 0 ? kept / all : out.set.length ? 1 : 0; out.miss = out.miss.sort((a, b) => b[1] - a[1]).map((x) => x[0]);
    if (!out.set.length) out.v = Array.from({ length: to - from + 1 }, () => null);
    return out;
  }
  const median = (a) => { const s = a.slice().sort((x, y) => x - y), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  /** Az utolsó 24 óra, amelyre a legtöbb ország teljes sort adott: a „most”-tól legfeljebb 12 órát lépünk vissza, és minden óra visszalépésnek legalább 0,4 %-kal
      teljesebb képet kell hoznia (egy nagy ország kiesése egyetlen sorból 1,5–2 %). Így nem marad ki például Németország fogyasztása csak azért, mert az utolsó órája még nem érkezett meg. */
  function frames(EU, m) {
    if (!m || m.now < HOURS - 1 || !m.whole) return null;
    const zones = EU.COUNTRIES, rows = (to) => { const o = { gen: {}, to }; let w = 0; FUELS.forEach((f) => { o.gen[f] = row(zones, (z, i) => fuel(EU, m, z, f, i), to - HOURS + 1, to); w += o.gen[f].set.length ? o.gen[f].w : 0; }); o.load = row(zones, (z, i) => demand(EU, m, z, i), to - HOURS + 1, to); o.w = (w + o.load.w) / (FUELS.length + 1); return o; };
    let best = null; for (let to = m.now; to >= Math.max(HOURS - 1, m.now - 12); to--) { const o = rows(to); o.worth = o.w - (m.now - to) * 0.004; if (!best || o.worth > best.worth + 1e-9) best = o; }
    if (!best.load.set.length || !FUELS.some((f) => best.gen[f].set.length)) return null;
    const from = best.to - HOURS + 1, prices = Object.keys(m.price).filter((z) => EU.NAMES[z] && !EU.SPLIT[z]);
    const sto = m.sto ? ["gen", "pump"].map((k) => { const other = k === "gen" ? "pump" : "gen"; return row(zones, (z, i) => { const s = EU.store(m, z, i); if (!s) return undefined; return s[k] != null ? s[k] : s[other] != null ? 0 : null; }, from, best.to); }) : null;   // aki egy órára csak az egyik irányt közli, annál a másik irányban nem volt mit közölni (gfeuropa.js, oneWay)
    const borders = m.flows.filter((p) => { for (let i = from; i <= best.to; i++) if (!num(p.mw[i])) return false; return true; });
    const list = []; let level = 0;
    for (let k = 0; k < HOURS; k++) {
      const i = from + k, f = { ts: m.ts[i], i, load: best.load.v[k], gen: {}, sto: null, price: null, trade: borders.length ? borders.reduce((s, p) => s + Math.abs(p.mw[i]), 0) : null };
      FUELS.forEach((x) => { f.gen[x] = best.gen[x].v[k]; });
      if (sto && sto[0].set.length) { f.sto = { gen: sto[0].v[k], pump: sto[1].v[k] }; level += f.sto.pump * 0.75 - f.sto.gen; f.sto.level = level; }
      const p = prices.map((z) => EU.price(m, z, i)).filter(num); if (p.length) f.price = { lo: Math.min(...p), mid: median(p), hi: Math.max(...p), n: p.length };
      list.push(f);
    }
    const lv = list.map((f) => (f.sto ? f.sto.level : 0)), lo = Math.min(...lv), hi = Math.max(...lv); list.forEach((f) => { if (f.sto) f.sto.level = hi > lo ? (f.sto.level - lo) / (hi - lo) : 0.5; });
    return { list, from, to: best.to, gen: best.gen, load: best.load, sto: sto && sto[0].set.length ? sto[0] : null, borders: borders.length };
  }
  /** A látvány viszonyítási alapja: ugyanannak az országkörnek a legnagyobb órája a fájl teljes (nagyjából egyhetes) időszakában. */
  function peaks(EU, m, F) {
    const top = (set, get) => { let p = 0; for (let i = 0; i < m.ts.length; i++) { let s = 0, ok = set.length > 0; for (const z of set) { const v = get(z, i); if (!num(v)) { ok = false; break; } s += v; } if (ok) p = Math.max(p, s); } return p; };
    const out = { cap: {}, load: top(F.load.set, (z, i) => demand(EU, m, z, i)) };
    FUELS.forEach((f) => { out.cap[f] = Math.max(top(F.gen[f].set, (z, i) => fuel(EU, m, z, f, i)), ...F.list.map((x) => x.gen[f] || 0)) || 1; });
    out.sto = Math.max(1, ...F.list.map((x) => (x.sto ? Math.max(x.sto.gen, x.sto.pump) : 0))); out.trade = Math.max(1, ...F.list.map((x) => x.trade || 0)); out.load = Math.max(out.load, ...F.list.map((x) => x.load || 0)) || null;
    return out;
  }
  /** A lényeges hiányok, amelyeknek magán a képen is ott a helyük (a videón nincs alatta magyarázat): a nagy szél- és naptermelők (BIG), illetve ahol a sor legalább tizede hiányzik. */
  function holes(EU, F) {
    return FUELS.concat("load").map((key) => { const r = key === "load" ? F.load : F.gen[key], big = (EU.BIG[key] || "").split(" "); return { key, zones: r.miss.filter((z, j) => big.indexOf(z) >= 0 || (r.w < 0.9 && j === 0)) }; }).filter((x) => x.zones.length);
  }
  /** A futó pontok száma: nagyjából 4 GW-onként egy, de közölt termelésnél legalább egy; 0 vagy hiány: nincs pont. */
  const dots = (mw) => (num(mw) && Math.abs(mw) >= 50 ? Math.max(1, Math.min(30, Math.round(Math.abs(mw) / 4000))) : 0);
  const share = (v, cap) => (num(v) && cap > 0 ? Math.max(0, Math.min(1, v / cap)) : 0);
  /** A nap vízszintes helye a képen (0 nyugat, 1 kelet): ahol a legmagasabban áll, onnan számítva; keletről nyugatra halad. */
  const sunX = (l) => { const d = ((l - (LON[0] + LON[1]) / 2 + 540) % 360) - 180; return 0.5 + d / 90 * 0.46; };
  const api = { FUELS, LON, LAT, frames, holes, peaks, dots, share, sunX, fuel, demand };
  if (!root.document) return api;

  // ================================================================ rajz
  const COL = { nuclear: "#9b8cff", gas: "#e8844f", coal: "#b6a59a", solar: "#f2b632", wind: "#3fc1a0", bio: "#86b84a", hydro: "#5aa2e6", sto: "#7cc4ff", other: "#6f7a94", city: "#ffd08a" };
  const NAMES = { nuclear: ["Atom", "Nuclear"], gas: ["Földgáz", "Gas"], coal: ["Szén", "Coal"], solar: ["Nap", "Solar"], wind: ["Szél", "Wind"], bio: ["Biomassza", "Biomass"], hydro: ["Víz", "Hydro"], other: ["Egyéb", "Other"], city: ["Fogyasztás", "Demand"], sto: ["Tározó", "Storage"] };
  const KEYS = ["wind", "nuclear", "gas", "coal", "hydro", "sto", "bio", "solar"];
  const en = () => ((root.GFScene && root.GFScene.lang) || (root.GFI18n && root.GFI18n.language)) === "en", tr = (hu, e) => (en() ? e : hu), name = (k) => NAMES[k][en() ? 1 : 0];
  let EU = null;
  const N = (v, d) => EU.nf(v, d, en()), GW = (v) => (num(v) ? N(v / 1000, Math.abs(v) < 9950 ? 1 : 0) + " GW" : tr("nincs adat", "no data"));

  function layout(w) {
    const c = root.GFScene.kit.clamp;
    if (w < 820) return { narrow: true, h: 500, g1: 214, g2: 410, k: c(w / 620, 0.56, 0.95), foot: 90,
      at: { wind: [0.14, 0], nuclear: [0.4, 0], hydro: [0.66, 0], sto: [0.88, 0], gas: [0.1, 1], coal: [0.28, 1], bio: [0.482, 1], city: [0.7, 1], solar: [0.905, 1] } };
    const h = Math.round(c(w * 0.315, 364, 440));
    return { narrow: false, h, g1: h - 86, g2: h - 86, k: c(w / 1180, 0.68, 1.15), foot: 86,
      at: { wind: [0.085, 0], nuclear: [0.248, 0], gas: [0.358, 0], coal: [0.443, 0], hydro: [0.535, 0], sto: [0.62, 0], bio: [0.697, 0], city: [0.818, 0], solar: [0.938, 0] } };
  }

  function make(host, F, scale, m, signal) {
    const S = root.GFScene, K = S.kit;
    function Day() { this.F = F; this.m = m; S.Scene.call(this, host, F.list, scale, signal); }
    Day.prototype = Object.create(S.Scene.prototype); const P = Day.prototype;
    P.head = () => '<p class="ed-lead"></p>';
    P.layout = layout;
    // ---- videó (gfvideo.js): elrendezés nagyobb feliratokkal, és a képre írt szövegek
    P.filmLayout = (shape) => (shape === "portrait"
      ? { film: true, narrow: true, w: 540, h: 467, g1: 172, g2: 368, k: 0.82, fs: 16, foot: 98, at: { wind: [0.14, 0], nuclear: [0.4, 0], hydro: [0.66, 0], sto: [0.88, 0], gas: [0.1, 1], coal: [0.275, 1], bio: [0.44, 1], city: [0.64, 1], solar: [0.848, 1] } }
      : { film: true, narrow: false, w: 1280, h: 476, g1: 372, g2: 372, k: 1.12, fs: 17, foot: 104, at: layout(1280).at });
    P.story = () => {
      const names = () => Object.keys(m.filled || {}).map((z) => m.filled[z]).filter((x) => Object.keys(x.hours).some((i) => i >= F.from && i <= F.to)).map((x) => x.source).filter((s, i, a) => a.indexOf(s) === i);
      const H2 = holes(EU, F), nm = (k) => name(k === "load" ? "city" : k);
      return { id: "europa-egy-nap", title: tr("Európa egy nap mozgásban", "Europe: a day in motion"), hook: tr("Honnan jött Európa villamos energiája egy nap alatt?", "Where did Europe’s electricity come from over one day?"),
        sub: tr("Az erőművek, a fogyasztás és a nappal vonulása 24 egymást követő órában, közölt mérésekből.", "24 consecutive hours of power plants, demand and daylight, from reported measurements."),
        strip: ["nuclear", "hydro", "bio", "other", "coal", "gas", "wind", "solar"].map((k) => [k, COL[k]]), value: GW,
        facts: [[tr("Legnagyobb fogyasztás", "Highest demand"), (f) => f.load, "load"], [tr("Legtöbb napenergia", "Highest solar output"), (f) => f.gen.solar, "solar"], [tr("Legtöbb szélenergia", "Highest wind output"), (f) => f.gen.wind, "wind"]],
        source: ["ENTSO-E Transparency Platform"].concat(names()).join(", "), scope: tr(F.gen.wind.set.length + " ország közölt mérései, fogyasztás: " + F.load.set.length + " ország", "reported measurements from " + F.gen.wind.set.length + " countries, demand: " + F.load.set.length),
        stars: H2.map((x) => x.key), foot: H2.length ? "* " + tr("Hiányos adat miatt kimaradt – ", "Left out because of gaps – ") + H2.map((x) => nm(x.key) + ": " + x.zones.map((z) => EU.name(z, en())).join(", ")).join("; ") : "" };
    };

    P.texts = function () {
      const h = this.host, f = this.frames, first = f[0], last = f[f.length - 1];
      if (!h.querySelector(".ed-strip")) {
        const s = root.document.createElement("div"); s.className = "ed-strip"; h.querySelector(".sc-stage").append(s);
        s.addEventListener("click", (e) => { const r = s.querySelector("svg").getBoundingClientRect(), k = Math.floor((e.clientX - r.left) / r.width * f.length); this.userPaused = true; this.setPlaying(false); this.t = K.clamp(k, 0, f.length - 1); this.level = null; this.draw(); });
      }
      const span = K.day(Date.parse(first.ts)) + " " + K.clock(Date.parse(first.ts)) + " – " + K.day(Date.parse(last.ts)) + " " + K.clock(Date.parse(last.ts) + H);
      h.querySelector(".ed-lead").textContent = tr("Termelés, fogyasztás és a nappal vonulása: ", "Generation, demand and the passage of daylight: ") + span + tr(" (budapesti idő).", " (Budapest time).");
      const lost = FUELS.concat("load").map((k) => { const r = k === "load" ? F.load : F.gen[k]; return r.miss.length && r.w < 0.98 ? (k === "load" ? name("city") : name(k)) + ": " + r.miss.slice(0, 3).map((z) => EU.name(z, en())).join(", ") + (r.miss.length > 3 ? tr(" és még " + (r.miss.length - 3), " and " + (r.miss.length - 3) + " more") : "") : ""; }).filter(Boolean);
      const sun = F.gen.solar.miss.filter((z) => m.odd[z] && m.odd[z].at), doubt = EU.once([sun.length ? EU.doubtNote(m, sun, F.from, F.to, en(), "at") : "", F.gen.wind.miss.length ? EU.doubtNote(m, F.gen.wind.miss, F.from, F.to, en(), "wind") : ""].filter(Boolean).join(" "), en());
      if (sun.length && !lost.some((x) => x.indexOf(name("solar") + ":") === 0)) lost.push(name("solar") + ": " + sun.map((z) => EU.name(z, en())).join(", "));
      h.querySelector(".sc-note").textContent = tr("Szemléltető rajz, nem térkép: balra nyugat, jobbra kelet. A számok közölt mérések (ENTSO-E) " + F.gen.wind.set.length + " ország összegéből; a fogyasztás " + F.load.set.length + " országé.",
        "Illustrative drawing, not a map: west on the left, east on the right. Figures are reported measurements (ENTSO-E) summed over " + F.gen.wind.set.length + " countries; demand covers " + F.load.set.length + ".") +
        (lost.length ? tr(" Hiányos adat miatt kimaradt – ", " Left out because of gaps – ") + lost.join("; ") + "." : "") + (doubt ? " " + doubt : "") + EU.source(m, null, en(), F.from, F.to, false, true);
      this.range.setAttribute("aria-label", tr("Óra kiválasztása", "Choose an hour"));
      h.querySelector(".sc-table summary").textContent = tr("Óránkénti adatok táblázatban, a mozgás magyarázata", "Hourly data in a table, how the motion works");
      let how = h.querySelector(".sc-how"); if (!how) { how = root.document.createElement("p"); how.className = "sc-how"; h.querySelector(".sc-scroll").before(how); }
      how.textContent = tr("A mozgás, a fény és a pontok sűrűsége az elmúlt napok legnagyobb órájához viszonyul. A nap helye számított, a felhő díszítés.", "Motion, light and dot density are relative to the highest hour of recent days. The position of the Sun is calculated; clouds are decoration.");
      const g1 = (v) => (num(v) ? N(v / 1000, 1) : "–");
      h.querySelector("thead").innerHTML = "<tr><th>" + tr("Óra", "Hour") + "</th><th>" + name("city") + " GW</th>" + FUELS.map((k) => "<th>" + name(k) + " GW</th>").join("") + (F.sto ? "<th>" + tr("Tározó termel GW", "Storage generating GW") + "</th><th>" + tr("Tározó tölt GW", "Storage pumping GW") + "</th>" : "") + "<th>" + tr("Határokon át GW", "Across borders GW") + "</th><th>" + tr("Középső ár €/MWh", "Median price €/MWh") + "</th></tr>";
      h.querySelector("tbody").innerHTML = f.map((x) => '<tr><th scope="row">' + K.clock(Date.parse(x.ts)) + "</th><td>" + g1(x.load) + "</td>" + FUELS.map((k) => "<td>" + g1(x.gen[k]) + "</td>").join("") + (F.sto ? "<td>" + g1(x.sto.gen) + "</td><td>" + g1(x.sto.pump) + "</td>" : "") + "<td>" + g1(x.trade) + "</td><td>" + (x.price ? N(x.price.mid) : "–") + "</td></tr>").join("");
      this.strip(); this.label();
    };
    // a nap 24 oszlopa: erőműfajták egymásra rakva; kattintásra odaugrik a jelenet
    P.strip = function () {
      const f = this.frames, order = ["nuclear", "hydro", "bio", "other", "coal", "gas", "wind", "solar"], tot = f.map((x) => order.reduce((s, k) => s + (x.gen[k] || 0), 0)), top = Math.max(...tot) || 1, W = 1000, Hh = 74, bw = W / f.length;
      this.host.querySelector(".ed-strip").innerHTML = '<p><b>' + tr("Termelés óránként", "Generation by hour") + "</b> " + tr("a legtöbb: ", "highest: ") + GW(top) + ", " + K.clock(Date.parse(f[tot.indexOf(top)].ts)) + '</p><svg viewBox="0 0 ' + W + " " + Hh + '" preserveAspectRatio="none" aria-hidden="true">' + f.map((x, i) => { let y = Hh; return order.map((k) => { const v = (x.gen[k] || 0) / top * (Hh - 4); if (v < 0.2) return ""; y -= v; return '<rect x="' + (i * bw + 1.5).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (bw - 3).toFixed(1) + '" height="' + v.toFixed(1) + '" fill="' + COL[k] + '"/>'; }).join(""); }).join("") + '<rect class="cur" x="0" y="0" width="' + bw.toFixed(1) + '" height="' + Hh + '"/></svg>';
    };

    P.step = function (dt) {
      const f = this.frames[Math.floor(this.t)], cap = this.scales.cap;
      if (num(f.gen.wind)) this.angle += dt * (0.4 + 5 * Math.pow(share(f.gen.wind, cap.wind), 0.8));
      ["gas", "coal", "bio", "nuclear"].forEach((k) => { const s = share(f.gen[k], cap[k]); if (s > 0.01 && Math.random() < dt * (k === "nuclear" ? 3 + 9 * s : 1 + 8 * s)) this.puffs.push({ k, age: 0, seed: Math.random() }); });
      this.puffs.forEach((p) => { p.age += dt; }); this.puffs = this.puffs.filter((p) => p.age < 2.8);
    };

    P.draw = function () {
      const L = this.L, w = this.w, c = this.ctx; if (!L) return;
      const n = this.frames.length, i = K.clamp(Math.floor(this.t), 0, n - 1), f = this.frames[i], frac = this.playing ? this.t - i : 0.5, ms = Date.parse(f.ts) + frac * H, k = L.k, cap = this.scales.cap, A = this.anim, line = (p) => K.line(c, p), g1 = L.g1, cs = L.fs ? L.fs / 12.5 : 1;
      const sun = EU.sun(ms), el = (x) => EU.elev(LAT, LON[0] + (LON[1] - LON[0]) * x, sun), nightAt = (x) => K.clamp((2 - el(x)) / 9, 0, 1), mid = el(0.5), night = nightAt(0.5);
      const target = { load: share(f.load, this.scales.load), level: f.sto ? f.sto.level : 0.5 }; KEYS.forEach((x) => { if (x !== "sto") target[x] = share(f.gen[x], cap[x]); });
      if (!this.level || !this.playing) this.level = target; else Object.keys(target).forEach((x) => { this.level[x] += (target[x] - this.level[x]) * 0.1; });
      const lv = this.level, rgb = (a, b, t) => "rgb(" + a.map((v, j) => Math.round(v + (b[j] - v) * t)).join(",") + ")";
      this.boxes = [];
      // ég: oszloponként a helyi napmagasság szerint, ezért a hajnal keletről nyugatra halad
      // (kicsiben készül, és nagyítva kerül a képre: így az átmenet sima, és a helyi napállás csak kétpercenként számolódik újra)
      const COLS = 48, tick = Math.round(ms / 12e4); if (!this.sky) { this.sky = root.document.createElement("canvas"); this.sky.width = COLS; this.sky.height = 32; }
      if (this.tick !== tick) { this.tick = tick; const q = this.sky.getContext("2d"); for (let x = 0; x < COLS; x++) { const s = K.sky(el((x + 0.5) / COLS)), g = q.createLinearGradient(0, 0, 0, 32); g.addColorStop(0, s[0]); g.addColorStop(1, s[1]); q.fillStyle = g; q.fillRect(x, 0, 1, 32); } }
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(this.sky, 0.5, 0.5, COLS - 1, 31, 0, 0, w, L.narrow ? L.g2 : g1);
      for (let s = 0; s < 110; s++) { const x = K.rnd(s), a = nightAt(x); if (a < 0.25) continue; c.globalAlpha = a * (0.3 + 0.55 * Math.abs(Math.sin(A * (0.5 + K.rnd(s + 9)) + s))); c.fillStyle = "#fff"; c.fillRect(x * w, K.rnd(s + 40) * g1 * 0.6, 1.4, 1.4); }
      c.globalAlpha = 1;
      const sx = K.clamp(sunX(sun.l), 0.02, 0.98) * w, sy = g1 - 20 - K.clamp(mid, 0, 60) / 60 * (g1 - 50);
      if (mid > -2) {
        const halo = c.createRadialGradient(sx, sy, 3, sx, sy, 92); halo.addColorStop(0, "rgba(255,220,130,.9)"); halo.addColorStop(0.3, "rgba(255,206,110,.35)"); halo.addColorStop(1, "rgba(255,206,110,0)"); c.fillStyle = halo; c.fillRect(sx - 92, sy - 92, 184, 184);
        c.fillStyle = "#ffdf8a"; c.beginPath(); c.arc(sx, sy, 15 * Math.max(k, 0.8), 0, 7); c.fill();
      } else { const mx = w * 0.7, my = 44; c.fillStyle = "#e9edf8"; c.beginPath(); c.arc(mx, my, 11, 0, 7); c.fill(); c.fillStyle = K.sky(el(0.7))[0]; c.beginPath(); c.arc(mx + 6, my - 4, 10, 0, 7); c.fill(); }
      c.fillStyle = "rgba(255,255,255," + (0.05 + 0.2 * (1 - night)).toFixed(3) + ")";
      for (let q = 0; q < 6; q++) { const x = ((K.rnd(q + 3) * w + A * (6 + 5 * K.rnd(q))) % (w + 200)) - 100, y = 26 + K.rnd(q + 17) * g1 * 0.28, r = 12 + 11 * K.rnd(q + 5); c.beginPath(); [[0, 0, 1], [1, 3, 0.8], [-1, 4, 0.7], [1.9, 6, 0.5]].forEach((e) => { c.moveTo(x + e[0] * r + e[2] * r, y + e[1]); c.arc(x + e[0] * r, y + e[1], e[2] * r, 0, 2 * Math.PI); }); c.fill(); }

      const pos = (key) => { const a = L.at[key]; return { x: a[0] * w, g: a[1] ? L.g2 : g1 }; }, has = (key) => num(f.gen[key]) && f.gen[key] > 1;
      // ---- távoli dombok és a határokat átszelő távvezeték
      const ridge = (base, amp, seed, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, g1); for (let x = 0; x <= w; x += 8) c.lineTo(x, g1 - base - amp * (0.5 + 0.5 * Math.sin(x / (120 * k) + seed)) * (0.6 + 0.4 * Math.sin(x / (47 * k) + seed * 2.3))); c.lineTo(w, g1); c.fill(); };
      ridge(24 * k, 40 * k, 1.2, rgb([112, 138, 164], [17, 25, 46], night)); ridge(10 * k, 26 * k, 4.1, rgb([84, 112, 122], [14, 21, 38], night));
      const step = w / (L.narrow ? 5 : 10), py = g1 - 34 * k, ph = 34 * k; c.strokeStyle = "rgba(226,234,248," + (0.5 - 0.2 * night).toFixed(2) + ")"; c.lineWidth = 1.2;
      for (let x = step / 2; x < w; x += step) { line([[x - 7 * k, py], [x, py - ph], [x + 7 * k, py]]); line([[x - 11 * k, py - ph * 0.78], [x + 11 * k, py - ph * 0.78]]); line([[x - 5 * k, py - ph * 0.3], [x + 5 * k, py - ph * 0.3]]); }
      const sag = (x) => { const u = ((x - step / 2) % step + step) % step / step; return py - ph * 0.78 + 4 * u * (1 - u) * 11 * k; };
      c.beginPath(); for (let x = 0; x <= w; x += 6) c[x ? "lineTo" : "moveTo"](x, sag(x)); c.globalAlpha = 0.7; c.stroke(); c.globalAlpha = 1;
      const tn = num(f.trade) ? Math.round(6 + 26 * f.trade / this.scales.trade) : 0; c.fillStyle = "#ffe2a6"; for (let d = 0; d < tn; d++) { const u = (K.rnd(d + 60) + (d % 2 ? 1 : -1) * A * 0.045 + 20) % 1; c.beginPath(); c.arc(u * w, sag(u * w), 1.9, 0, 7); c.fill(); }

      // ---- hegyvidék: völgyzáró gát (víz) és a felső medence (szivattyús tározó)
      const ph1 = pos("hydro"), ps = pos("sto"), mt = (x, y) => [ph1.x + x * k, g1 - y * k], poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, j) => c[j ? "lineTo" : "moveTo"](p[0], p[1])); c.closePath(); c.fill(); };
      const dx = (ps.x - ph1.x) / k, rock = rgb([96, 112, 128], [30, 38, 58], night), rock2 = rgb([76, 92, 108], [23, 30, 48], night), snow = rgb([238, 243, 250], [120, 134, 166], night);
      poly([mt(-74, 0), mt(-48, 62), mt(-30, 92), mt(-14, 138), mt(4, 108), mt(22, 150), mt(46, 112), mt(dx - 46, 114), mt(dx - 34, 122), mt(dx + 22, 122), mt(dx + 33, 138), mt(dx + 46, 102), mt(dx + 58, 62), mt(dx + 78, 0)], rock); poly([mt(dx + 33, 138), mt(dx + 46, 102), mt(dx + 58, 62), mt(dx + 78, 0), mt(dx + 36, 0), mt(dx + 26, 70)], rock2); poly([mt(dx + 33, 138), mt(dx + 26, 128), mt(dx + 31, 130), mt(dx + 35, 124), mt(dx + 38.5, 123)], snow);
      poly([mt(-14, 138), mt(-22, 115), mt(-15, 119), mt(-9, 111), mt(-4, 118.5)], snow); poly([mt(22, 150), mt(11, 128), mt(18, 131), mt(24, 123), mt(29, 131), mt(37, 125.5)], snow);
      poly([mt(4, 108), mt(22, 150), mt(46, 112), mt(52, 0), mt(20, 0)], rock2);
      // felső medence: a vízszint a betárolt és a kivett energia egyenlege
      const by = 122, lvl = 3 + 11 * lv.level, sto = f.sto; poly([mt(dx - 34, by), mt(dx - 26, by - 18), mt(dx + 14, by - 18), mt(dx + 22, by)], rgb([58, 70, 84], [16, 22, 36], night)); poly([mt(dx - 26 - lvl * 0.44, by - 18 + lvl), mt(dx - 26, by - 18), mt(dx + 14, by - 18), mt(dx + 14 + lvl * 0.44, by - 18 + lvl)], sto ? COL.sto : "#667085");
      const pen = [mt(dx - 6, by - 18), mt(dx + 8, 60), mt(dx + 14, 14)]; c.strokeStyle = "#aebbd0"; c.lineWidth = 5 * k; line(pen); c.strokeStyle = "#1b2740"; c.lineWidth = 2.6 * k; line(pen);
      c.fillStyle = "#2b3350"; c.fillRect(ps.x - 4 * k, g1 - 16 * k, 36 * k, 16 * k); c.globalAlpha = sto ? 0.9 : 0.12; c.fillStyle = COL.sto; for (let q = 0; q < 4; q++) c.fillRect(ps.x + q * 8 * k, g1 - 11 * k, 5 * k, 5 * k); c.globalAlpha = 1;
      const net = sto ? sto.gen - sto.pump : 0; if (sto) { const cnt = 2 + Math.round(7 * share(Math.abs(net), this.scales.sto)); c.fillStyle = "#d9efff"; for (let d = 0; d < cnt; d++) { const u = (d / cnt + A * 0.35) % 1, q = K.along(pen, net >= 0 ? u : 1 - u); c.beginPath(); c.arc(q[0], q[1], 1.9 * k, 0, 7); c.fill(); } }
      // gát, mögötte a tó, előtte a lezúduló víz
      poly([mt(-64, 24), mt(-52, 56), mt(-26, 56), mt(-26, 24)], num(f.gen.hydro) ? rgb([92, 164, 226], [36, 74, 120], night) : "#667085");
      poly([mt(-30, 0), mt(-27, 60), mt(-19, 60), mt(-6, 0)], rgb([214, 220, 228], [112, 122, 142], night)); poly([mt(-6, 0), mt(-6, 14), mt(16, 14), mt(16, 0)], "#2b3350"); c.globalAlpha = has("hydro") ? 0.9 : 0.12; c.fillStyle = COL.hydro; for (let q = 0; q < 3; q++) c.fillRect(ph1.x + (-3 + q * 6) * k, g1 - 9 * k, 4 * k, 4 * k); c.globalAlpha = 1;
      if (has("hydro")) { const s = lv.hydro, cnt = 5 + Math.round(16 * s); for (let d = 0; d < cnt; d++) { const u = (K.rnd(d + 5) + A * (0.7 + 0.7 * s)) % 1, x = -19 + u * 12.5 + (K.rnd(d + 31) - 0.5) * 3; c.globalAlpha = 0.9 - 0.5 * u; c.fillStyle = "#eaf6ff"; c.fillRect(ph1.x + x * k, g1 - (58 - 56 * u) * k, 1.7 * k, (4 + 5 * s) * k); } c.globalAlpha = 1; }

      // ---- föld
      const grounds = L.narrow ? [g1, L.g2] : [g1]; grounds.forEach((g, q) => { c.fillStyle = "#111827"; c.fillRect(0, g, w, q === grounds.length - 1 ? L.h - g : L.foot); c.strokeStyle = "rgba(255,255,255,.16)"; c.lineWidth = 1; line([[0, g + 0.5], [w, g + 0.5]]); });
      // ---- tenger és tengeri szélerőművek
      const pw = pos("wind"), sea = Math.min(pw.x + 98 * k, w * (L.narrow ? 0.29 : 0.19)), sg = c.createLinearGradient(0, g1 - 20 * k, 0, g1 + 12); sg.addColorStop(0, rgb([74, 138, 182], [22, 44, 78], nightAt(0.05))); sg.addColorStop(1, "#0f1a30");
      const T = [[-74, 84, 0.72], [-46, 122, 1], [-14, 96, 0.8], [18, 132, 1.06], [50, 90, 0.74], [76, 112, 0.9]];
      T.forEach((t, j) => { const x = pw.x + t[0] * k, base = g1 - (t[2] < 0.85 ? 13 : 5) * k, hy = base - t[1] * k, r = 36 * t[2] * k; if (x < 4 || x > sea - 6 * k) return; c.strokeStyle = num(f.gen.wind) ? "#e8eef7" : "#667085"; c.lineWidth = 3 * t[2] * k; line([[x, base], [x, hy]]); c.strokeStyle = "#f2c94c"; c.lineWidth = 4.4 * t[2] * k; line([[x, base], [x, base - 9 * k]]); const a = (has("wind") ? this.angle * (1.1 - 0.12 * j % 0.4) : 0) + j * 1.4; c.strokeStyle = num(f.gen.wind) ? "#ffffff" : "#667085"; c.lineCap = "round"; c.lineWidth = 3.2 * t[2] * k; for (let b = 0; b < 3; b++) line([[x, hy], [x + Math.cos(a + b * 2.094) * r, hy + Math.sin(a + b * 2.094) * r]]); c.lineCap = "butt"; c.fillStyle = COL.wind; c.beginPath(); c.arc(x, hy, 3.6 * t[2] * k, 0, 7); c.fill(); if (nightAt(0.08) > 0.6 && Math.sin(A * 3 + j) > 0.2) { c.fillStyle = "#ff6b5e"; c.beginPath(); c.arc(x, hy - 5 * k, 1.8, 0, 7); c.fill(); } });
      c.fillStyle = sg; c.beginPath(); c.moveTo(0, g1 - 16 * k); c.lineTo(sea - 16 * k, g1 - 16 * k); c.quadraticCurveTo(sea, g1 - 8 * k, sea + 10 * k, g1); c.lineTo(0, g1); c.fill();
      c.strokeStyle = "rgba(190,224,246,.55)"; c.lineWidth = 1.3; for (let q = 0; q < 3; q++) { c.beginPath(); for (let x = 0; x <= sea - (18 - q * 6) * k; x += 5) c[x ? "lineTo" : "moveTo"](x, g1 - (12 - q * 4.4) * k + Math.sin(x / (10 + q * 3) + A * (1.6 + q * 0.4) + q * 2) * 1.6); c.stroke(); }

      // ---- atomerőmű két hűtőtoronnyal
      const pn = pos("nuclear"), tower = (x, hh, r) => { const y = pn.g; c.beginPath(); c.moveTo(x - r, y); c.bezierCurveTo(x - r * 0.66, y - hh * 0.5, x - r * 0.62, y - hh * 0.7, x - r * 0.72, y - hh); c.lineTo(x + r * 0.72, y - hh); c.bezierCurveTo(x + r * 0.62, y - hh * 0.7, x + r * 0.66, y - hh * 0.5, x + r, y); c.closePath(); const g = c.createLinearGradient(x - r, 0, x + r, 0); g.addColorStop(0, rgb([150, 160, 176], [52, 60, 84], night)); g.addColorStop(0.45, rgb([222, 228, 236], [92, 102, 130], night)); g.addColorStop(1, rgb([128, 138, 156], [40, 48, 70], night)); c.fillStyle = g; c.fill(); };
      tower(pn.x - 44 * k, 92 * k, 27 * k); tower(pn.x + 4 * k, 82 * k, 24 * k);
      c.fillStyle = "#2b3350"; c.fillRect(pn.x + 26 * k, pn.g - 30 * k, 50 * k, 30 * k); c.fillStyle = "#3a4470"; c.fillRect(pn.x + 34 * k, pn.g - 44 * k, 28 * k, 44 * k); c.beginPath(); c.arc(pn.x + 48 * k, pn.g - 44 * k, 14 * k, Math.PI, 0); c.fill();
      c.globalAlpha = has("nuclear") ? 0.35 + 0.65 * lv.nuclear : 0.08; c.fillStyle = COL.nuclear; c.fillRect(pn.x + 41 * k, pn.g - 40 * k, 14 * k, 8 * k); for (let q = 0; q < 4; q++) c.fillRect(pn.x + (30 + q * 11) * k, pn.g - 20 * k, 6 * k, 8 * k); c.globalAlpha = 1;

      // ---- gáz, szén, biomassza
      const stack = (x, g, hh, wd) => { c.fillStyle = "#5b6480"; c.fillRect(x - wd / 2, g - hh, wd, hh); c.fillStyle = "#c9ced9"; c.fillRect(x - wd / 2, g - hh, wd, 4 * k); c.fillStyle = "#c4574a"; c.fillRect(x - wd / 2, g - hh + 10 * k, wd, 4 * k); };
      const hall = (x, g, wd, hh, key) => { c.fillStyle = "#2b3350"; c.fillRect(x, g - hh, wd, hh); c.globalAlpha = has(key) ? 0.4 + 0.6 * lv[key] : 0.1; c.fillStyle = COL[key]; for (let y = 8; y < hh / k - 8; y += 13) for (let z = 6 * k; z < wd - 7 * k; z += 12 * k) c.fillRect(x + z, g - hh + y * k, 6 * k, 6 * k); c.fillRect(x, g - hh, wd, 3 * k); c.globalAlpha = 1; };
      const mouths = { nuclear: [[pn.x - 44 * k, pn.g - 92 * k], [pn.x + 4 * k, pn.g - 82 * k]] }; let p = pos("gas");
      hall(p.x - 44 * k, p.g, 58 * k, 38 * k, "gas"); stack(p.x + 22 * k, p.g, 86 * k, 10 * k); stack(p.x + 38 * k, p.g, 72 * k, 10 * k); mouths.gas = [[p.x + 22 * k, p.g - 86 * k], [p.x + 38 * k, p.g - 72 * k]];
      p = pos("coal"); hall(p.x - 34 * k, p.g, 26 * k, 54 * k, "coal"); hall(p.x - 8 * k, p.g, 24 * k, 28 * k, "coal"); stack(p.x + 27 * k, p.g, 96 * k, 12 * k); mouths.coal = [[p.x + 27 * k, p.g - 96 * k]];
      c.fillStyle = "#1b1f2b"; c.beginPath(); c.moveTo(p.x - 56 * k, p.g); c.lineTo(p.x - 46 * k, p.g - 13 * k); c.lineTo(p.x - 36 * k, p.g); c.fill();
      p = pos("bio"); c.fillStyle = "#33452f"; c.beginPath(); c.arc(p.x - 14 * k, p.g, 18 * k, Math.PI, 0); c.fill(); c.beginPath(); c.arc(p.x + 15 * k, p.g, 13 * k, Math.PI, 0); c.fill(); c.globalAlpha = has("bio") ? 0.4 + 0.6 * lv.bio : 0.12; c.strokeStyle = COL.bio; c.lineWidth = 2; c.beginPath(); c.arc(p.x - 14 * k, p.g, 18 * k, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(p.x + 15 * k, p.g, 13 * k, Math.PI, 0); c.stroke(); c.globalAlpha = 1; stack(p.x + 33 * k, p.g, 42 * k, 6 * k); mouths.bio = [[p.x + 33 * k, p.g - 42 * k]];
      this.puffs.forEach((q) => { const o = mouths[q.k], m0 = o[Math.floor(q.seed * o.length)], a = q.age / 2.8, big = q.k === "nuclear" ? 1.9 : 1, x = m0[0] + a * 34 * k + Math.sin(q.age * 3 + q.seed * 9) * 4 * big + (big > 1 ? (q.seed * 7 % 1 - 0.5) * 22 * k : 0), y = m0[1] - 4 - a * 52 * k; c.globalAlpha = (1 - a) * (q.k === "coal" ? 0.5 : q.k === "nuclear" ? 0.3 : 0.36); c.fillStyle = q.k === "coal" ? "#7f838e" : night > 0.6 ? "#aab4cc" : "#eef2f8"; c.beginPath(); c.arc(x, y, (4 + a * 11) * k * big, 0, 7); c.fill(); }); c.globalAlpha = 1;

      // ---- város: a világító ablakok aránya a fogyasztást követi
      p = pos("city"); const hs = L.narrow ? [40, 62, 50, 88, 58, 74, 46] : [38, 56, 48, 70, 60, 104, 66, 88, 54, 76, 50, 42], bw = 19 * k, x0 = p.x - hs.length * bw / 2, nc = nightAt(p.x / w); let id = 0;
      if (nc > 0.3) { const g = c.createRadialGradient(p.x, p.g, 10, p.x, p.g, 150 * k); g.addColorStop(0, "rgba(255,196,96," + (0.3 * nc * lv.load).toFixed(3) + ")"); g.addColorStop(1, "rgba(255,196,96,0)"); c.fillStyle = g; c.fillRect(p.x - 150 * k, p.g - 150 * k, 300 * k, 150 * k); }
      hs.forEach((hh, b) => {
        const bx = x0 + b * bw, top = p.g - hh * k, wd = bw - 2.5 * k; c.fillStyle = b % 2 ? "#2f3859" : "#262e4b"; c.fillRect(bx, top, wd, hh * k);
        if (hh > 86) { c.beginPath(); c.moveTo(bx, top); c.lineTo(bx + wd / 2, top - 24 * k); c.lineTo(bx + wd, top); c.fill(); c.strokeStyle = "#7a86a8"; c.lineWidth = 1.2; line([[bx + wd / 2, top - 24 * k], [bx + wd / 2, top - 38 * k]]); if (nc > 0.4 && Math.sin(A * 2.4 + b) > 0) { c.fillStyle = "#ff6b5e"; c.beginPath(); c.arc(bx + wd / 2, top - 38 * k, 1.8, 0, 7); c.fill(); } }
        else if (b % 4 === 2) { c.beginPath(); c.arc(bx + wd / 2, top, wd / 2, Math.PI, 0); c.fill(); }
        for (let y = top + 6 * k; y < p.g - 7 * k; y += 10 * k) for (let q = 0; q < 2; q++) { const on = num(f.load) && K.rnd(++id) < lv.load * 0.94; c.fillStyle = on ? "rgba(255,206,112," + (0.4 + 0.55 * nc).toFixed(2) + ")" : "rgba(255,255,255,.07)"; c.fillRect(bx + 3 * k + q * 7 * k, y, 4.4 * k, 5.4 * k); }
      });
      // ---- naperőmű: a táblák a Nap felé fordulnak
      p = pos("solar"); const lean = K.clamp((sx - p.x) / (w * 0.5), -1, 1), glow = has("solar") ? 0.05 + 0.95 * Math.pow(lv.solar, 0.6) : 0.04, SR = L.narrow ? 2 : 3;
      for (let r = SR - 1; r >= 0; r--) for (let q = 0; q < 4; q++) { const s = 1 - r * 0.14, x = p.x + (q - 2) * 34 * k * s + 4 * k, y = p.g - (7 + r * 23) * k, d = 9 * lean * k, up = 17 * k * s; c.strokeStyle = "#8b95ac"; c.lineWidth = 1.6 * k; line([[x + 13 * k * s, y - up / 2], [x + 13 * k * s, y + 6 * k]]); c.beginPath(); c.moveTo(x - d / 2, y); c.lineTo(x + 27 * k * s - d / 2, y); c.lineTo(x + 27 * k * s + d / 2, y - up); c.lineTo(x + d / 2, y - up); c.closePath(); c.fillStyle = "#1d2b4a"; c.fill(); c.globalAlpha = glow; c.fillStyle = COL.solar; c.fill(); c.globalAlpha = 1; c.strokeStyle = "rgba(255,255,255,.45)"; c.lineWidth = 1; c.stroke(); line([[x + 13.5 * k * s - d / 2, y], [x + 13.5 * k * s + d / 2, y - up]]); }

      // ---- vezetékek a városig, rajtuk a pontok
      const city = pos("city"), gapY = 60 * cs, lane = (key) => (KEYS.indexOf(key) - 3.5) * 3.2;
      const path = (key) => { const a = pos(key), y = a.g + gapY + lane(key); if (L.narrow && a.g === g1) { const e = w - 6 - (KEYS.indexOf(key)) * 3; return [[a.x, a.g + 46 * cs], [a.x, y], [e, y], [e, city.g + gapY + lane(key)], [city.x, city.g + gapY + lane(key)], [city.x, city.g + 46 * cs]]; } return [[a.x, a.g + 46 * cs], [a.x, y], [city.x, y], [city.x, city.g + 46 * cs]]; };
      KEYS.forEach((key) => { const v = key === "sto" ? (f.sto ? net : null) : f.gen[key], cnt = dots(v), pts = path(key), back = key === "sto" && net < 0; c.strokeStyle = COL[key]; c.globalAlpha = cnt ? 0.4 : 0.14; c.lineWidth = 1.6; c.setLineDash(cnt ? [] : [3, 4]); line(pts); c.setLineDash([]); c.globalAlpha = 1; c.fillStyle = COL[key]; const len = cnt ? K.along(pts, 0)[2] : 0; for (let d = 0; d < cnt; d++) { const u = (d / cnt + A * 85 / len) % 1, q = K.along(pts, back ? 1 - u : u); c.beginPath(); c.arc(q[0], q[1], 2.7, 0, 7); c.fill(); } });

      // ---- feliratok
      c.textAlign = "center"; c.textBaseline = "alphabetic"; const fs = L.fs || (L.narrow ? 12 : 13);
      const star = (key) => (this.stars && this.stars.indexOf(key) >= 0 ? "*" : ""), caps = KEYS.map((key) => (key === "sto" ? [key, sto ? (net >= 0 ? tr("Tározó termel", "From storage") : tr("Tározó tölt", "Pumping")) : name(key), sto ? GW(Math.abs(net)) : "–"] : [key, name(key) + star(key), num(f.gen[key]) ? GW(f.gen[key]) : "–"])).concat([["city", name("city") + star("load"), num(f.load) ? GW(f.load) : "–"]]);
      const font = (px) => { c.font = "600 " + px + "px system-ui,sans-serif"; }, fits = () => grounds.every((g) => caps.reduce((q, x) => q + (pos(x[0]).g === g ? Math.max(c.measureText(x[1]).width, c.measureText(x[2]).width) + 7 : 0), 2) <= w);
      font(fs); if (!fits()) font(L.fs ? L.fs - 3 : 11);                                              // széles betűkészlettel, 320 képponton
      const boxes = caps.map((q) => { const a = pos(q[0]); return { key: q[0], title: q[1], value: q[2], g: a.g, x: a.x + (q[0] === "sto" ? 8 * k : 0), half: Math.max(c.measureText(q[1]).width, c.measureText(q[2]).width) / 2 + 3 }; });
      // egy sorban a feliratok annyira húzódnak odébb, hogy ne érjenek össze; keskeny képen a jobb szélen a vezetékeknek is marad hely
      grounds.forEach((g) => { const r = boxes.filter((b) => b.g === g).sort((a, b) => a.x - b.x), need = r.reduce((q, b) => q + 2 * b.half + 1, 2), end = w - (L.narrow && g === L.g2 ? Math.max(1, Math.min(27, w - need)) : 1); let at = 1; r.forEach((b) => { b.x = Math.max(b.x, at + b.half); at = b.x + b.half + 1; }); at = end; r.slice().reverse().forEach((b) => { b.x = Math.min(b.x, at - b.half); at = b.x - b.half - 1; }); });
      boxes.forEach((b) => { c.fillStyle = "#111827"; c.globalAlpha = 0.9; c.fillRect(b.x - b.half, b.g + 11 * cs, b.half * 2, 33 * cs); c.globalAlpha = 1; c.fillStyle = COL[b.key]; c.fillText(b.title, b.x, b.g + 25 * cs); c.fillStyle = "#f2f4f8"; c.fillText(b.value, b.x, b.g + 41 * cs); this.boxes.push([b.key, b.x - b.half, b.g + 12, b.x + b.half, b.g + 45]); });
      this.hud(f, i, sto, net);
    };
    P.hud = function (f, i, sto, net) {
      const n = this.frames.length;
      if (i !== this.shown || !this.playing) {
        this.shown = i; const t0 = Date.parse(f.ts), q = (s) => this.host.querySelector(s), price = f.price ? N(f.price.mid) + " €/MWh" : tr("nincs adat", "no data");
        q(".sc-clock").textContent = K.clock(t0); q(".sc-day").textContent = K.day(t0); q(".sc-load").textContent = name("city") + tr(" (" + F.load.set.length + " ország): ", " (" + F.load.set.length + " countries): ") + GW(f.load); q(".sc-price").textContent = tr("Középső ár: ", "Median price: ") + price;
        q(".sc-imp").hidden = false; q(".sc-imp").textContent = tr("Határokon át: ", "Across borders: ") + GW(f.trade);
        this.range.value = String(i); this.range.setAttribute("aria-valuetext", K.clock(t0)); q("output").textContent = K.clock(t0);
        const cur = q(".ed-strip .cur"); if (cur) cur.setAttribute("x", (i * 1000 / n).toFixed(1));
        this.canvas.setAttribute("aria-label", tr("Szemléltető jelenet Európáról, ", "Illustrative scene of Europe, ") + K.day(t0) + " " + K.clock(t0) + ": " + name("city") + " " + GW(f.load) + "; " + KEYS.filter((x) => x !== "sto").map((x) => name(x) + " " + GW(f.gen[x])).join("; ") + (sto ? "; " + (net >= 0 ? tr("a tározók termelnek: ", "storage generating: ") : tr("a tározók töltenek: ", "storage pumping: ")) + GW(Math.abs(net)) : "") + "; " + tr("középső ár ", "median price ") + price);
      }
    };
    return new Day();
  }

  /** o: { EU, m, signal }; m a gfeuropa.js modellje (a tárolókkal: addStorage). Ha nincs elég teljes óra, null. */
  api.mount = (host, o) => {
    EU = o.EU; const F = frames(EU, o.m); if (!host || !F || !root.GFScene || !root.GFScene.Scene) return null;
    return make(host, F, peaks(EU, o.m, F), o.m, o.signal);
  };
  return api;
});
