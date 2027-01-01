/* EuroPhase – GFGazMap: „Mennyi gáz van a tárolókban?” (E73). Elemzőtérkép: töltöttség, tárolt energia, munkagáz-kapacitás, napi nettó be- és kitárolás,
   eltérés az előző év azonos napjától, LNG-terminálok hálózati betáplálása. Ugyanez a modul áll a kezdőlapon és a Földgáz oldal tetején.
   Adat: gas.json (GIE AGSI+ és ALSI, naponta), a modell a gfeugaz.js-ben. Az EU sora a GIE által közölt EU-összesítés, nem a mi összegünk.
   A nettó mozgás előjele: + betárolás (a készlet nő), − kitárolás (a készlet csökken); ahol a forrás nem közli, a készlet napi változása, „számított” jelzéssel.
   Az LNG-nél a hálózatba adott gáz szerepel; a hajón érkező mennyiséget nem gyűjtjük, ezért nincs rá szám. Hiányzó adat: csíkozott, sosem nulla. Motor: gfatlas.js. Global: GFGazMap. */
(function (root, make) {
  const node = typeof module === "object" && module.exports, api = make(root, node ? require("./gfeuropa.js") : root.GFEuropa, node ? require("./gfeumap.js") : root.GFEuMap, node ? require("./gfatlas.js") : root.GFAtlas, node ? require("./gfeugaz.js") : root.GFEuGaz);
  if (node) module.exports = api; else root.GFGazMap = api;
})(typeof window !== "undefined" ? window : this, function (root, EU, M, A, GAZ) {
  "use strict";
  const num = A.num, nb = "\u00a0";
  const Q = [["full", "Töltöttség", "Fullness"], ["twh", "Tárolt energia", "Energy stored"], ["cap", "Munkagáz-kapacitás", "Working gas capacity"], ["net", "Be- és kitárolás", "Injection, withdrawal"], ["diff", "Egy évhez képest", "Against a year ago"], ["lng", "LNG a hálózatba", "LNG into the grid"]];

  // ================================================================ számítás
  /** Egy terület egy mutatójának napi sora; a hiányzó nap null. made: a nettó mozgás a készletváltozásból számított. */
  function rows(m) {
    const memo = {}, n = m.dates.length;
    /** Az LNG utolsó közölt napja után a forrás az előző napot ismétli: az nem új mérés, ezért kimarad. */
    const L = m.G && m.G.lng, last = L && L.last_day && m.at[L.last_day] != null ? m.at[L.last_day] : n - 1;
    function row(z, q) {
      const k = z + "." + q; if (memo[k]) return memo[k]; const v = Array(n).fill(null); let made = false;
      for (let i = 0; i < n; i++) {
        if (q === "full") v[i] = m.full(z, i); else if (q === "twh") v[i] = m.twh(z, i); else if (q === "cap") v[i] = m.cap(z, i); else if (q === "lng") v[i] = i <= last ? m.lng(z, i) : null;
        else if (q === "net") { const b = m.net(z, i); if (!b) continue; const c = m.cap(z, i); made = made || b.made;
          // egy nap alatt a kapacitás 3 %-ánál nagyobb ugrás (100 GWh fölött) átsorolás vagy pótolt adat, nem be- vagy kitárolás: kimarad
          if (!(b.made && Math.abs(b.v) >= 100 && c && Math.abs(b.v) / 1000 / c > 0.03)) v[i] = -b.v; }
        else if (q === "diff") { const a = m.ago(i), x = m.full(z, i), y = a >= 0 ? m.full(z, a) : null; if (x != null && y != null) v[i] = x - y; }
      }
      return (memo[k] = { v, made, some: v.some(num) });
    }
    /** Az utolsó nap, amelyre a mutatónak van értéke (legfeljebb öt nappal a kért nap előtt); enélkül −1. */
    const near = (z, q, i) => { const r = row(z, q).v; for (let k = i; k >= 0 && k > i - 6; k--) if (num(r[k])) return k; return -1; };
    return { row, near, last };
  }

  const INK = {
    light: { gas: ["#eceef5", "#c3cbe4", "#8d9dd0", "#5a6db4", "#37488c", "#1b2658"], lng: ["#e5f1f6", "#aed3e3", "#62a9c8", "#2b7ea6", "#155777", "#0a3048"], more: "#0f6f8c", less: "#b4541a", mid: "#ecebe6", now: "#4257a6", ago: "#7a848e", lngl: "#1f7ba4" },
    dark: { gas: ["#1e2432", "#2b3860", "#4055a0", "#6f86d8", "#a9baf2", "#e9eeff"], lng: ["#1a2831", "#1c4a61", "#237594", "#3ba3c6", "#8acfe4", "#dff5fb"], more: "#4fb9d3", less: "#ee8a4a", mid: "#2b333a", now: "#8fa3ee", ago: "#9aa6b0", lngl: "#56b9da" }
  };
  const GRID = (() => { const out = [], line = (f) => { const q = []; for (let i = 0; i <= 60; i++) q.push(f(i / 60)); out.push(q); }; for (let la = 35; la <= 75; la += 5) line((t) => EU.project(la, -40 + 100 * t)); for (let lo = -40; lo <= 60; lo += 10) line((t) => EU.project(30 + 47 * t, lo)); return out; })();

  /** host: szakasz egy üres .at dobozzal; o: { m (GFEuGaz.model), pick(z), win, sites (GFGasSites) }. Vissza: { stop, map, st, go } vagy null. */
  function mount(host, o) {
    const m = o.m, box = host.querySelector(".at"), doc = host.ownerDocument; if (!m || !box || m.n < 1) return null; const R = rows(m), esc = root.GF.esc;
    const en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), N = (v, d) => EU.nf(v, d, en()), still = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const st = { q: "full", z: "EU", p: m.n, win: o.win || "year", open: false }, shown = { i: -1 }, ZS = m.list.concat(m.lngs.filter((z) => m.list.indexOf(z) < 0)), id = (z) => GAZ.zones(z)[0] && (EU.SPLIT[z] ? z : GAZ.zones(z)[0]);
    const ask = new URLSearchParams(root.location.search).get("gaz"); if (ask) { const a = ask.split("."); if (Q.some((x) => x[0] === a[0])) st.q = a[0]; if (ZS.indexOf(a[1]) >= 0) st.z = a[1]; }
    const nm = (z) => GAZ.name(z, en()), loc = () => (en() ? "en-GB" : "hu-HU"), dt = (s, opt) => new Date(s + "T00:00:00Z").toLocaleDateString(loc(), Object.assign({ timeZone: "UTC" }, opt || { year: "numeric", month: "short", day: "numeric" })), day = (i) => dt(m.dates[i]), sd = (i) => dt(m.dates[i], { month: "short", day: "numeric" });
    const from = () => { const y = m.dates[m.n]; return st.win === "winter" ? Math.max(0, m.at[GAZ.gasYear(y) + "-10-01"] || 0) : st.win === "year" ? Math.max(0, m.ago(m.n)) : 0; }, idx = () => Math.round(st.p), dark = () => root.getComputedStyle(box).getPropertyValue("--at-dark").trim() === "1", P = () => INK[dark() ? "dark" : "light"];
    const U = { full: "%", twh: "TWh", cap: "TWh", diff: () => t("százalékpont", "percentage points") }, unit = (q) => (q === "net" || q === "lng" ? t("GWh/nap", "GWh/day") : typeof U[q] === "function" ? U[q]() : U[q]), sg = (v) => (v > 0 ? "+" : v < 0 ? "−" : ""), none = () => '<span class="no">' + t("nincs adat", "no data") + "</span>";
    /** Szám a mutató szabálya szerint, mértékegység nélkül. */
    const val = (q, v) => (q === "full" ? N(v, 1) : q === "diff" ? (Math.abs(v) < 0.05 ? "0" : sg(v) + N(Math.abs(v), 1)) : q === "net" ? (Math.abs(v) < 0.5 ? "0" : sg(v) + N(Math.abs(v))) : q === "lng" ? N(v) : N(v, v < 1 ? 2 : v < 100 ? 1 : 0)), short = (q) => (q === "diff" ? t("szp", "pp") : unit(q)), full = (q, v) => (v == null ? none() : val(q, v) + (q === "full" && en() ? "%" : nb + "<small>" + short(q) + "</small>"));
    const sh = A.shell(box, { en, resized: () => { if (line) { line.draw(); side(); } } });

    // ---- szín: a skála a teljes, 2021 óta tartó adatsorhoz igazodik
    const tops = {}; function top(q) { if (tops[q]) return tops[q]; let v = 0; ZS.forEach((z) => R.row(z, q).v.forEach((x) => { if (num(x)) v = Math.max(v, Math.abs(x)); })); if (q === "net") { const a = []; ZS.forEach((z) => R.row(z, q).v.forEach((x) => { if (num(x)) a.push(Math.abs(x)); })); a.sort((x, y) => x - y); v = a[Math.floor(0.995 * a.length)] || v; } return (tops[q] = A.nice(v)); }
    let sc = null, sk = ""; function scale() { const k = st.q + dark(); if (k === sk) return sc; sk = k; const c = P(), q = st.q; return (sc = q === "full" ? A.scale({ max: 100, colors: c.gas }) : q === "net" || q === "diff" ? A.scale({ div: true, max: q === "diff" ? 60 : top(q), pow: q === "net" ? 0.5 : 0.75, colors: [c.less, c.mid, c.more] }) : A.scale({ max: top(q), pow: 0.5, colors: q === "lng" ? c.lng : c.gas })); }
    /** LNG: a legutóbbi közölt napig; utána az utolsó közölt érték áll, a napja ki van írva. */
    const at = (q, p) => (q === "lng" ? Math.min(p, R.last) : p), value = (z, q) => A.between(R.row(z, q || st.q).v, at(q || st.q, st.p));
    const spot = (z) => { const c = GAZ.zones(z), l = (EU.SPLIT[z] && M.labels[EU.CENTER[z].z]) || M.labels[c[0]] || [0, 0, 0]; return { x: l[0], y: l[1], r: l[2] }; };
    const units = EU.COUNTRIES.map((c) => { const z = c === "DE_LU" ? "DE" : c; return Object.assign({ id: z, c: z, shapes: z === "DE" ? ["DE_LU"] : [z], fine: [z] }, spot(z)); }).filter((u) => M.shapes[u.shapes[0]] || M.outline[u.shapes[0]]), LN = new Set(m.lngs);

    // ---- pontok: tárolók és LNG-terminálok valódi koordinátán (OpenStreetMap)
    const pts = {}; const site = (k) => ((o.sites && o.sites[k]) || []).map(([n, c, la, lo]) => { const q = EU.project(la, lo); return { n, c, x: q[0], y: q[1] }; }); pts.lng = site("lng"); pts.ugs = site("ugs");
    /** Az LNG-terminálok a saját rétegükön mindig, a tárolók a többi rétegen nagyítva látszanak. */
    const shownPts = (g) => (st.q === "lng" ? pts.lng.map((p) => [p, "lng"]) : g.z >= 1.5 ? pts.ugs.map((p) => [p, "ugs"]).concat(pts.lng.map((p) => [p, "lng"])) : []);
    function marks(c, g) {
      shownPts(g).forEach(([p, kind]) => { const x = g.X(p.x), y = g.Y(p.y), r = g.z >= 3 ? 5.5 : 4.2; if (x < -9 || y < -9 || x > g.W + 9 || y > g.H + 9) return; c.beginPath(); if (kind === "lng") { c.moveTo(x, y - r * 1.25); c.lineTo(x + r * 1.15, y + r * 0.85); c.lineTo(x - r * 1.15, y + r * 0.85); c.closePath(); } else c.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); c.lineWidth = 2.4; c.strokeStyle = g.C.halo; c.stroke(); c.fillStyle = kind === "lng" ? P().lngl : g.C.ink; c.fill(); });
    }
    const map = A.map(sh.map, { en, view: { wide: [70, 186, 800, 498], narrow: [176, 214, 560, 462] }, units, grid: GRID, name: () => (host.querySelector("h1,h2") || {}).textContent, theme: () => { sk = ""; },
      // az LNG rétegen a terminál nélküli ország nem hiány: ott egyszerűen nincs mit mutatni
      fill(u) { if (st.q === "lng" && !LN.has(u.id)) return undefined; const v = value(u.id); return v == null ? null : scale().color(v); }, over: marks,
      label(u, g) { const v = value(u.id), q = st.q; if (v == null) return null; return { v: q === "full" ? N(v) + (en() ? "%" : nb + "%") : val(q, v), n: nm(u.id), s: u.id, d: q === "full" && num(value(u.id, "twh")) ? N(value(u.id, "twh"), value(u.id, "twh") < 1 ? 2 : value(u.id, "twh") < 100 ? 1 : 0) + nb + "TWh" : "", rank: q === "full" ? u.r : Math.abs(v) }; },
      tip(u) { const f = (q) => value(u.id, q), r = (a, q) => (R.row(u.id, q).some ? "<dt>" + a + "</dt><dd>" + full(q, f(q)) + "</dd>" : ""), s = r(t("Töltöttség", "Fullness"), "full") + r(t("Tárolt energia", "Energy stored"), "twh") + r(t("Egy évhez képest", "Against a year ago"), "diff") + r(t("Be- (+) vagy kitárolás (−)", "Injection (+), withdrawal (−)"), "net") + r(t("LNG a hálózatba", "LNG into the grid"), "lng"); return "<b>" + esc(nm(u.id)) + "</b>" + (s ? "<dl>" + s + "</dl>" : "<small>" + t("Nem közöl tárolói adatot, vagy nem gyűjtjük.", "Reports no storage data, or we do not collect it.") + "</small>"); },
      point(x, y, touch, g) { let b = null, d = touch ? 18 : 9; shownPts(g).forEach(([p, kind]) => { const q = Math.hypot(g.X(p.x) - x, g.Y(p.y) - y); if (q < d) { d = q; b = [p, kind]; } }); return b && { id: ZS.indexOf(b[0].c) >= 0 ? b[0].c : null, html: "<b>" + esc(b[0].n) + "</b><small>" + (b[1] === "lng" ? t("LNG-terminál", "LNG terminal") : t("Földgáztároló", "Gas storage site")) + ", " + esc(nm(b[0].c)) + "<br>" + t("Hely: OpenStreetMap; az üzemi állapotot nem közli", "Location: OpenStreetMap, which gives no operating status") + "</small>" }; },
      pick(z) { st.open = !!z; choose(!z || z === st.z || ZS.indexOf(z) < 0 ? "EU" : z); } });

    // ---- jelmagyarázat
    const title = (q) => ({ full: t("Tárolók töltöttsége", "Storage fullness"), twh: t("Tárolt energia", "Energy stored"), cap: t("Munkagáz-kapacitás", "Working gas capacity"), net: t("Napi nettó mozgás", "Daily net movement"), diff: t("Eltérés az előző év azonos napjától", "Difference from the same day a year earlier"), lng: t("LNG-terminálok hálózati betáplálása", "LNG terminal send-out into the grid") }[q]);
    function legend() {
      const q = st.q, ends = q === "net" ? '<p class="k e"><span>← ' + t("kitárolás", "withdrawal") + "</span><span>" + t("betárolás", "injection") + " →</span></p>" : q === "diff" ? '<p class="k e"><span>← ' + t("üresebb", "emptier") + "</span><span>" + t("teltebb", "fuller") + " →</span></p>" : "", pt = pts.lng.length ? '<p class="k">' + (q === "lng" ? '<b class="at-sym">▲</b>' + t("LNG-terminál", "LNG terminal") : '<b class="at-sym">■</b>' + t("tároló", "storage site") + ' <b class="at-sym">▲</b>' + t("LNG-terminál, nagyítva", "LNG terminal, when zoomed in")) + "</p>" : "";
      A.legend(sh.key, { s: scale(), title: title(q), unit: unit(q), fmt: (v) => (q === "net" || q === "diff" ? (q === "net" && Math.abs(v) >= scale().max ? (v < 0 ? "≤ " : "≥ ") : "") + sg(v) + N(Math.abs(v)) : N(v, v && v < 1 ? 1 : 0)), none: t("nem közölt vagy nem gyűjtött adat", "not reported, or not collected"), extra: ends + pt, gap: q === "net" ? 0.19 : q === "diff" ? 0.16 : 0.13 }); mark();
    }
    const mark = () => A.mark(sh.key, scale(), st.z === "EU" ? null : value(st.z));

    // ---- elemzőpanel: most, egy éve, különbség
    function side() {
      const i = idx(), z = st.z, a = m.ago(i), c = { lng: m.lngs.indexOf(z) >= 0 || z === "EU", ugs: z === "EU" || m.list.indexOf(z) >= 0 }, r = (q) => { const k = at(q, i); return R.row(z, q).v[k]; }, old = (q) => (a >= 0 ? R.row(z, q).v[q === "lng" ? m.ago(at(q, i)) : a] : null), q = st.q, made = R.row(z, "net").made;
      const row = (k, h, sub, d) => { const v = r(k), w = old(k), x = v == null || w == null ? null : v - w; return '<tr data-k="' + k + '"' + (k === q ? ' class="on"' : "") + '><th scope="row">' + h + (sub ? "<small>" + sub + "</small>" : "") + "</th><td>" + full(k, v).replace(/<small>(?!.*<small>).*$/, "") + "</td><td>" + (w == null ? "–" : val(k, w)) + "</td><td>" + (x == null ? "–" : d ? d(x) : Math.abs(x) < 0.05 ? "0" : sg(x) + val(k === "net" || k === "diff" ? "lng" : k, Math.abs(x))) + "</td></tr>"; };
      const big = r(q), L = m.L && m.L.series[z], lk = m.L ? m.L.dates.indexOf(m.dates[at("lng", i)]) : -1, g = (k) => (L && L[k] && lk >= 0 && num(L[k][lk]) ? L[k][lk] : null), use = r("lng") != null && g("dtrs") ? 100 * r("lng") / g("dtrs") : null, fillT = g("inv") != null && g("dtmi") ? 100 * g("inv") / g("dtmi") : null, pc = (v) => N(v) + (en() ? "%" : nb + "%");
      sh.side.innerHTML = A.areas(t("Terület", "Area"), [[null, [["EU", t("EU-27, a GIE összesítése", "EU-27, GIE aggregate")]]], [t("Országok", "Countries"), ZS.map((k) => [k, nm(k)]).sort((x, y) => x[1].localeCompare(y[1], loc()))]], z) +
        '<div class="at-big" data-k="' + q + '"><span>' + esc(title(q)) + "</span><b>" + full(q, big) + "</b><em>" + day(at(q, i)) + (q === "net" && big != null ? ", " + (big > 0.5 ? t("betárolás", "injection") : big < -0.5 ? t("kitárolás", "withdrawal") : t("nincs nettó mozgás", "no net movement")) + (made ? t(", számított", ", calculated") : "") : "") + "</em></div>" +
        '<table class="at-tab g"><thead><tr><td></td><th scope="col">' + sd(i) + '</th><th scope="col">' + t("egy éve", "a year ago") + '</th><th scope="col">' + t("eltérés", "change") + "</th></tr></thead><tbody>" + (c.ugs ? row("full", t("Töltöttség, %", "Fullness, %")) + row("twh", t("Tárolt energia, TWh", "Energy stored, TWh")) + row("cap", t("Munkagáz-kapacitás, TWh", "Working gas capacity, TWh")) + row("net", t("Nettó mozgás, GWh/nap", "Net movement, GWh/day"), t("+ betárolás, − kitárolás", "+ injection, − withdrawal") + (made ? t("; számított", "; calculated") : "")) : "") + (c.lng ? row("lng", t("LNG a hálózatba, GWh/nap", "LNG into the grid, GWh/day"), at("lng", i) < i ? sd(at("lng", i)) : "") : "") + "</tbody></table>" +
        (q === "lng" && c.lng ? '<dl class="at-dl">' + (use == null ? "" : "<div><dt>" + t("Terminálok kihasználtsága*", "Terminal utilisation*") + "</dt><dd>" + pc(use) + "</dd></div>") + (fillT == null ? "" : "<div><dt>" + t("LNG a tartályokban", "LNG in the tanks") + "</dt><dd>" + N(g("inv") / 1000, 1) + nb + "TWh, " + pc(fillT) + "</dd></div>") + "<div><dt>" + t("Hajón érkezett LNG", "LNG arriving by ship") + "</dt><dd class=\"no\">" + t("nem gyűjtött adat", "not collected") + "</dd></div></dl>" : "") +
        '<button type="button" class="at-more" aria-expanded="' + st.open + '">' + (st.open ? t("Kevesebb", "Less") : t("Kapacitás, be- és kitárolás, LNG, sorrend", "Capacity, injection, LNG, ranking")) + "</button>" + ranks() + '<p class="at-cov">' + cover(i) + "</p>";
      sh.side.classList.toggle("open", st.open); if (root.getComputedStyle(sh.side).overflowY === "auto") { const l = sh.side.querySelectorAll(".at-rank li"); for (let k = l.length - 1; k > 2 && sh.side.scrollHeight > sh.side.clientHeight + 1; k--) l[k].hidden = true; }
    }
    function cover(i) { const star = st.q === "lng" && (m.lngs.indexOf(st.z) >= 0 || st.z === "EU") ? t(" * Számított: betáplálás a legnagyobb közölt teljesítményhez.", " * Calculated: send-out against the reported maximum.") : "", two = st.q === "net" && (st.z === "EU" || R.row(st.z, "net").made) ? t(" Ahol a forrás nem közöl be- és kitárolást, a készlet napi változása áll.", " Where the source reports no injection and withdrawal, the daily change in stock is shown.") : ""; const q = st.q, L = q === "lng" ? m.lngs : m.list, n = L.filter((z) => R.row(z, q).v[at(q, i)] != null).length; return t(n + "/" + L.length + " ország közölt erre a napra.", n + "/" + L.length + " countries reported for this day.") + star + two; }
    function ranks() {
      const i = at(st.q, idx()), q = st.q, v = ZS.map((z) => ({ z, v: R.row(z, q).v[i] })).filter((x) => num(x.v)).sort((a, b) => (q === "full" ? b.v - a.v : Math.abs(b.v) - Math.abs(a.v))), l = v.slice(0, 8); if (st.z !== "EU" && !l.some((x) => x.z === st.z)) { const own = v.find((x) => x.z === st.z); if (own) l.splice(7, 1, own); } const hi = q === "full" ? 100 : Math.max(1e-9, ...l.map((x) => Math.abs(x.v)));
      return '<ol class="at-rank" aria-label="' + t("Sorrend", "Ranking") + '">' + l.map((x) => '<li><button type="button" data-z="' + x.z + '" aria-pressed="' + (x.z === st.z) + '"><span>' + esc(nm(x.z)) + '</span><i><u style="width:' + (100 * Math.abs(x.v) / hi).toFixed(1) + "%;background:" + scale().color(x.v) + '"></u></i><b>' + (q === "full" ? pcts(x.v) : val(q, x.v)) + "</b></button></li>").join("") + "</ol>";
    }
    const pcts = (v) => N(v) + (en() ? "%" : nb + "%");

    // ---- idővonal: a kiválasztott mutató napi sora, mellette az egy évvel korábbi
    const lag = {}; const before = (z, q) => { const k = z + q; if (lag[k]) return lag[k]; const r = R.row(z, q).v; return (lag[k] = m.dates.map((_, i) => { const a = m.ago(i); return a >= 0 ? r[a] : null; })); };
    const ticks = (w) => { const out = [], a = from(), span = m.n - a; for (let i = a; i <= m.n; i++) { const d = m.dates[i], mo = +d.slice(5, 7); if (d.slice(8) !== "01") continue; if (span > 800 ? mo === 1 : span > 200 ? w > 760 || mo % 3 === 1 : true) out.push({ i, text: span > 800 ? d.slice(0, 4) : dt(d, mo === 1 ? { year: "numeric" } : { month: "short" }), b: mo === 1, w: 42 }); } return out; };
    const line = A.time(sh.line, () => {
      const q = st.q, z = st.z, c = P(), r = R.row(z, q), two = q !== "diff" && q !== "net" && q !== "cap", div = q === "net" || q === "diff", a = from(); let hi = 0; [r.v, two ? before(z, q) : []].forEach((v) => { for (let i = a; i <= m.n; i++) if (num(v[i])) hi = Math.max(hi, Math.abs(v[i])); }); const mx = q === "full" ? 100 : A.nice(hi || 1);
      return { at: st.p, from: a, n: m.n, left: 50, max: mx, min: div ? -mx : 0, zero: div, ticks, fmt: (v) => (div ? sg(v) + N(Math.abs(v)) : N(v, mx < 5 && v ? 1 : 0)) + (q === "full" ? "%" : ""), go: (i) => { play.stop(); go(i); }, label: day, slider: t("Nap", "Day"), aria: nm(z) + ": " + title(q) + ", " + unit(q), series: (two ? [{ id: "ago", color: c.ago, v: before(z, q), dash: true }] : []).concat({ id: "now", color: q === "lng" ? c.lngl : c.now, v: r.v, area: !div }),
        tip: (i) => "<b>" + day(i) + "</b><dl><dt>" + t("aznap", "that day") + "</dt><dd>" + full(q, r.v[i]) + "</dd>" + (two ? "<dt>" + t("egy évvel korábban", "a year earlier") + "</dt><dd>" + full(q, before(z, q)[i]) + "</dd>" : "") + "</dl>" };
    });

    // ---- vezérlés
    function bar() { sh.bar.innerHTML = A.seg("q", t("Mutató", "Measure"), Q, st.q, en()) + '<a class="at-link" href="' + esc(t("gaz-halozat.html", "gaz-halozat.html")) + '">' + t("Gázhálózat, áramlás →", "Gas network, flows →") + '</a><span class="at-gap"></span>' + A.seg("win", t("Időszak", "Period"), [["winter", "Ez a tél", "This winter"], ["year", "Egy év", "One year"], ["all", "2021 óta", "Since 2021"]], st.win, en()); sh.bar.append(sh.full); if (!o.net) sh.bar.querySelector(".at-link").remove(); }
    function ctl() { sh.play.classList.toggle("on", play.run); sh.play.setAttribute("aria-label", play.run ? t("Megállítás", "Pause") : t("Lejátszás", "Play")); sh.speed.textContent = N(play.speed, play.speed < 1 ? 1 : 0) + "×"; sh.speed.setAttribute("aria-label", t("Sebesség: ", "Speed: ") + N(play.speed, play.speed < 1 ? 1 : 0) + "×"); }
    function go(p) { st.p = p; const i = idx(); map.paint(); line.set(p); mark(); if (i !== shown.i) { shown.i = i; const c = P(), two = ["full", "twh", "lng"].indexOf(st.q) >= 0; sh.when.innerHTML = "<b>" + day(i) + '</b><span class="lg"><i style="background:' + (st.q === "lng" ? c.lngl : c.now) + '"></i>' + t("aznap", "that day") + (two ? ' <i style="background:' + c.ago + '"></i>' + t("egy éve", "a year ago") : "") + "<br>" + unit(st.q) + "</span>"; side(); host.dataset.at = m.dates[i]; } }
    function foot() { const e = host.querySelector(".eh-src"); if (e) e.innerHTML = t("Tárolók: GIE AGSI+, LNG: GIE ALSI, naponta, gáznap szerint; utolsó nap ", "Storage: GIE AGSI+, LNG: GIE ALSI, daily by gas day; latest day ") + day(m.n).replace(/\.$/, "") + "." + t(" Az EU-adat a GIE közölt összesítése. ", " The EU figure is GIE’s published aggregate. ") + (pts.lng.length ? t("Telephelyek: ", "Sites: ") + '<a href="https://www.openstreetmap.org/copyright" rel="noopener">© OpenStreetMap</a>' + t("-közreműködők (ODbL); csak azok, amelyeket név szerint tartalmaz.", " contributors (ODbL); only sites it holds by name.") : ""); }
    const keep = () => { try { const u = new URL(root.location.href); u.searchParams.set("gaz", st.q + "." + st.z); u.hash = host.id; root.history.replaceState(root.history.state, "", u); } catch (e) { /* beágyazva */ } };
    function all() { shown.i = -1; map.select(st.z === "EU" ? null : st.z); legend(); line.draw(); go(st.p); ctl(); foot(); box.dataset.layer = st.q; }
    function choose(z) { st.z = z; all(); keep(); if (o.pick) o.pick(z); }
    const play = A.player({ from, to: () => m.n, at: () => st.p, rate: () => Math.max(8, (m.n - from()) / 16), go, ctl });
    sh.bar.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; const k = b.parentNode.getAttribute("data-k"), v = b.getAttribute("data-v"); if (k === "q") { st.q = v; if (st.z !== "EU" && !R.row(st.z, v).some) { st.z = "EU"; if (o.pick) o.pick("EU"); } } else { st.win = v; if (st.p < from()) st.p = m.n; } bar(); all(); keep(); const n = sh.bar.querySelector('[data-k="' + k + '"] [data-v="' + v + '"]'); if (n) n.focus({ preventScroll: true }); });
    sh.side.addEventListener("change", (e) => { if (e.target.tagName === "SELECT") { choose(e.target.value); sh.side.querySelector("select").focus({ preventScroll: true }); } });
    sh.side.addEventListener("click", (e) => { if (e.target.closest(".at-more")) { st.open = !st.open; side(); sh.side.querySelector(".at-more").focus({ preventScroll: true }); return; } const b = e.target.closest("[data-z]"); if (!b) return; const z = b.getAttribute("data-z"); choose(z === st.z ? "EU" : z); const n = sh.side.querySelector('[data-z="' + z + '"]'); if (n) n.focus({ preventScroll: true }); });
    sh.play.addEventListener("click", () => { map.hide(); play.toggle(); }); sh.speed.addEventListener("click", () => play.next());
    doc.addEventListener("gf-language", () => { bar(); all(); }); doc.addEventListener("gf-theme", () => root.setTimeout(() => { sk = ""; legend(); line.draw(); shown.i = -1; go(st.p); }, 0)); doc.addEventListener("visibilitychange", () => { if (doc.hidden) play.stop(); });
    if (root.IntersectionObserver) new IntersectionObserver((es) => { if (!es[es.length - 1].isIntersecting) play.stop(); }, { threshold: 0.05 }).observe(sh.map);
    bar(); all(); if (o.pick && st.z !== "EU") o.pick(st.z); return { stop: () => play.stop(), map, st, go, R, choose };
  }
  return { rows, mount, INK, Q };
});
