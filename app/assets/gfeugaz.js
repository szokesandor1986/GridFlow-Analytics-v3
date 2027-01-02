/* EuroPhase – európai földgáz (E46, E73): a tárolók és az LNG napi modellje, gázévek, havi LNG, gáz az erőművekben; a Földgáz oldal alsó részei.
   A térképet, az elemzőpanelt és az idővonalat a gfgazmap.js rajzolja (gfatlas.js), a kezdőlapon is.
   Adat: gas.json (GIE AGSI+ és ALSI, naponta), countries.json (termelés). Hiányzó nap és ország: null, sosem nulla. Global: GFEuGaz. */
(function (root, make) {
  const api = make(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.GFEuGaz = api;
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";
  const EU = root.GFEuropa || (typeof require === "function" ? require("./gfeuropa.js") : null), M = root.GFEuMap || (typeof require === "function" ? require("./gfeumap.js") : null);
  const num = (v) => typeof v === "number" && isFinite(v), DAY = 864e5, ms = (s) => Date.parse(s + "T00:00:00Z"), iso = (t) => new Date(t).toISOString().slice(0, 10);
  // a gázadatok országkódja -> a térkép és a névlista kódja
  const MAPZ = { DE: "DE_LU" }, onMap = (z) => MAPZ[z] || z, zones = (z) => (EU.SPLIT[onMap(z)] || [onMap(z)]).filter((q) => M.shapes[q]);
  // Németország a gázban önálló: a villamos árzóna neve (Németország–Luxemburg) itt félrevezetne
  const OWN = { EU: ["Európai Unió", "European Union"], DE: ["Németország", "Germany"] }, name = (z, en) => (OWN[z] ? OWN[z][en ? 1 : 0] : EU.name(onMap(z), en));

  // ================================================================ számítás
  const yearAgo = (s, k) => { const y = +s.slice(0, 4) - (k || 1), md = s.slice(5); return y + "-" + (md === "02-29" ? "02-28" : md); };
  const gasYear = (s) => (+s.slice(5, 7) >= 10 ? +s.slice(0, 4) : +s.slice(0, 4) - 1), gyName = (y) => y + "/" + String(y + 1).slice(2);

  function model(G) {
    const A = G && G.agsi, L = G && G.lng; if (!A || !A.dates || !A.dates.length || !A.series || !A.series.EU) return null;
    const dates = A.dates, at = {}; dates.forEach((d, i) => { at[d] = i; });
    const same = L && L.dates && L.dates.length, lat = {}; if (same) L.dates.forEach((d, i) => { lat[d] = i; });
    const full = (z, i) => { const s = A.series[z], v = s && s.full ? s.full[i] : null; return num(v) ? v : null; }, twh = (z, i) => { const s = A.series[z], v = s && s.gis ? s.gis[i] : null; return num(v) ? v : null; };
    const cap = (z, i) => { const s = A.series[z], v = s && s.wgv; const q = Array.isArray(v) ? v[i] : v; return num(q) && q > 0 ? q : null; };
    /** A tárolók napi egyenlege, GWh: pozitív, ha gáz jön ki. A közölt ki- és betárolásból; ahol az nincs, a készlet napi változásából. */
    const net = (z, i) => { const s = A.series[z]; if (!s) return null; if (s.wdr && s.inj && num(s.wdr[i]) && num(s.inj[i])) return { v: s.wdr[i] - s.inj[i], made: false }; const a = i > 0 ? twh(z, i - 1) : null, b = twh(z, i); return a == null || b == null ? null : { v: (a - b) * 1000, made: true }; };
    // az LNG utolsó közölt napja után a forrás az előző értéket ismétli: az nem új mérés
    const lng = (z, i) => { const s = L && L.series && L.series[z], k = same && !(L.last_day && dates[i] > L.last_day) ? lat[dates[i]] : null, v = s && s.send && k != null ? s.send[k] : null; return num(v) ? v : null; };
    const some = (z) => A.series[z].full && A.series[z].full.some(num), list = Object.keys(A.series).filter((z) => z !== "EU" && some(z) && zones(z).length);
    const lngs = Object.keys((L && L.series) || {}).filter((z) => z !== "EU" && L.series[z].send && L.series[z].send.some(num));
    let n = dates.length - 1; while (n > 0 && full("EU", n) == null) n--;
    const ago = (i, k) => { const q = at[yearAgo(dates[i], k)]; return q == null ? -1 : q; };
    return { G, dates, at, n, list, lngs, full, twh, cap, net, lng, ago, vals: (z) => A.series[z].full, L: same ? L : null };
  }
  /** Gázévenként (október 1. – szeptember 30.) egy sor: 365 nap, a hiányzó nap null; a legalacsonyabb pont is. */
  function seasons(m, z) {
    const by = {}; m.dates.forEach((d, i) => { const y = gasYear(d), k = Math.round((ms(d) - ms(y + "-10-01")) / DAY); (by[y] = by[y] || { y, name: gyName(y), v: Array(366).fill(null), i: Array(366).fill(-1) }).v[k] = m.full(z, i); by[y].i[k] = i; });
    return Object.keys(by).map((y) => { const s = by[y]; let low = null; s.v.forEach((v, k) => { if (v != null && k > 60 && k < 300 && (!low || v < low.v)) low = { v, k }; }); s.low = low; s.done = s.i[300] >= 0; return s; }).filter((s) => s.v.some((v) => v != null));
  }
  /** LNG havonta: a napi beszállítás átlaga országonként, GWh/nap. Csak az a hónap teljes, amelynek minden napja megvan az EU-összegben. */
  function months(m, top) {
    if (!m.L) return null; const S = m.L.series, D = m.L.dates, by = {}, sum = {};
    D.forEach((d, i) => { const q = by[d.slice(0, 7)] = by[d.slice(0, 7)] || { m: d.slice(0, 7), n: 0, eu: 0, e: 0, z: {} }; q.n++; if (S.EU && num(S.EU.send[i])) { q.eu += S.EU.send[i]; q.e++; } m.lngs.forEach((z) => { const v = S[z].send[i]; if (num(v)) { const c = q.z[z] = q.z[z] || { s: 0, n: 0 }; c.s += v; c.n++; sum[z] = (sum[z] || 0) + v; } }); });
    const order = Object.keys(sum).sort((a, b) => sum[b] - sum[a]), own = order.slice(0, top || 5);
    const list = Object.keys(by).sort().map((k) => { const q = by[k], days = new Date(Date.UTC(+k.slice(0, 4), +k.slice(5), 0)).getUTCDate(), eu = q.e ? q.eu / q.e : null, v = own.map((z) => (q.z[z] ? q.z[z].s / q.n : null)); return { m: k, whole: q.e === days, eu, v, rest: eu == null ? null : Math.max(0, eu - v.reduce((s, x) => s + (x || 0), 0)) }; });
    return { own, list };
  }
  /** A földgáz részaránya a termelésben, az elmúlt 24 óra átlaga országonként. */
  function burn(e) {
    if (!e || !e.ts || !e.ts.length) return []; const out = [];
    EU.COUNTRIES.forEach((z) => { let g = 0, a = 0, k = 0; for (let i = e.from; i <= e.to; i++) { const all = EU.gen(e, z, i), gas = EU.part(e, z, i, ["gas"]); if (all == null || gas == null) continue; g += gas; a += all; k++; } if (k >= 18 && a > 0) out.push({ z, v: 100 * g / a, mw: g / k }); });
    return out.sort((x, y) => y.v - x.v);
  }
  /** A nap két-három mondata a teljes EU-ról. */
  function facts(m, i, en) {
    const t = (hu, e) => (en ? e : hu), N = (v, d) => EU.nf(v, d, en), out = [], a = m.full("EU", i), q = m.ago(i), b = q >= 0 ? m.full("EU", q) : null; if (a == null) return out;
    if (b != null) { const d = a - b; out.push({ id: "eu", title: Math.abs(d) < 0.5 ? t("Az EU tárolói ugyanott állnak, mint egy éve", "EU storage stands where it did a year ago") : t("Az EU tárolói " + N(Math.abs(d), 1) + " százalékponttal " + (d < 0 ? "üresebbek" : "teltebbek") + ", mint egy éve", "EU storage is " + N(Math.abs(d), 1) + " percentage points " + (d < 0 ? "lower" : "higher") + " than a year ago"), text: t("Most " + N(a, 1) + " %, egy éve " + N(b, 1) + " % volt.", "Now " + N(a, 1) + "%; a year ago " + N(b, 1) + "%.") }); }
    const r = m.list.filter((z) => z !== "UA").map((z) => ({ z, v: m.full(z, i) })).filter((x) => x.v != null).sort((x, y) => y.v - x.v);
    if (r.length > 1) { const h = r[0], l = r[r.length - 1]; out.push({ id: "range", title: t("A legteltebb: ", "The fullest: ") + name(h.z, en) + ", " + N(h.v) + (en ? "%" : " %"), text: t("A legüresebb: " + name(l.z) + ", " + N(l.v) + " %. A " + r.length + " uniós ország közül, amelynek adatát gyűjtjük.", "The emptiest: " + name(l.z, 1) + ", " + N(l.v) + "%. Among the " + r.length + " EU countries we collect data for.") }); }
    let k = i; while (k >= 0 && k > i - 10 && m.lng("EU", k) == null) k--;
    const o = k >= 0 ? m.ago(k) : -1, x = k >= 0 ? m.lng("EU", k) : null, y = o >= 0 ? m.lng("EU", o) : null;
    if (x != null && y) {
      const d = 100 * (x - y) / y, on = new Intl.DateTimeFormat(en ? "en-GB" : "hu-HU", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" }).format(ms(m.dates[k])), same = Math.abs(d) < 0.5;
      out.push({ id: "lng", title: same ? t("Az LNG-terminálok ugyanannyi gázt adnak a hálózatba, mint egy éve", "LNG terminals feed as much gas into the grid as a year ago") : t("Az LNG-terminálok " + N(Math.abs(d)) + " százalékkal " + (d < 0 ? "kevesebb" : "több") + " gázt adnak a hálózatba, mint egy éve", "LNG terminals feed " + N(Math.abs(d)) + "% " + (d < 0 ? "less" : "more") + " gas into the grid than a year ago"), text: t("Az utolsó közölt napon (" + on + ") " + N(x) + " GWh, egy évvel korábban " + N(y) + " GWh. A hajón érkező mennyiség ettől eltérhet.", N(x) + " GWh on the latest reported day (" + on + "); a year earlier " + N(y) + " GWh. Arrivals by ship can differ from this.") });
    }
    const glue = (s) => s.replace(/ (?=(GWh|TWh|%)(?![a-z]))/g, "\u00a0"); return out.map((f) => ({ id: f.id, title: glue(f.title), text: glue(f.text) }));
  }

  // ================================================================ a Földgáz oldal
  function mount(doc) {
    const $ = (id) => doc.getElementById(id), esc = root.GF.esc, demo = new URLSearchParams(root.location.search).has("demo"), en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), N = (v, d) => EU.nf(v, d, en());
    const st = { m: null, e: null, z: "EU" }, loc = () => (en() ? "en-GB" : "hu-HU"), fmt = {};
    const date = (s, o) => { const k = loc() + JSON.stringify(o); return (fmt[k] = fmt[k] || new Intl.DateTimeFormat(loc(), Object.assign({ timeZone: "UTC" }, o))).format(ms(s)); };
    const unit = () => t("GWh/nap", "GWh/day"), no = () => '<span class="no">' + t("nincs adat", "no data") + "</span>", box = $("egMap"), sec = $("gaz-terkep");

    // ---- telek egymáson: október 1-től szeptember 30-ig
    function winters() {
      const m = st.m, host = $("egYears"), W = host.clientWidth; if (!W) return; const S = seasons(m, st.z), Hh = W < 520 ? 300 : 360, l = 36, r = 12, top = 14, bot = Hh - 26, x = (k) => l + (W - l - r) * k / 365, y = (v) => bot - (bot - top) * v / 100, cur = S[S.length - 1], was = S[S.length - 2];
      $("egYearsOf").textContent = name(st.z, en()); if (!cur) { host.innerHTML = '<p class="nodata">' + t("Nincs adat.", "No data.") + "</p>"; return; }
      const cls = (s) => (s === cur ? "now" : s === was ? "was" : "old"), path = (s) => { let d = "", on = false; s.v.forEach((v, k) => { if (v == null) { on = false; return; } d += (on ? "L" : "M") + x(k).toFixed(1) + " " + y(v).toFixed(1); on = true; }); return d; };
      let s = ""; [0, 25, 50, 75, 100].forEach((v) => { s += '<line class="g" x1="' + l + '" x2="' + (W - r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="y" x="' + (l - 6) + '" y="' + (y(v) + 4) + '">' + v + "</text>"; });
      const step = W < 520 ? 2 : 1; for (let q = 0; q < 12; q++) { const at = (q < 3 ? "2024-" : "2025-") + String((q + 9) % 12 + 1).padStart(2, "0") + "-01", k = Math.round((ms(at) - ms("2024-10-01")) / DAY); s += '<line class="t" x1="' + x(k).toFixed(1) + '" x2="' + x(k).toFixed(1) + '" y1="' + bot + '" y2="' + (bot + 4) + '"/>'; if (q % step === 0) s += '<text x="' + (x(k) + 3).toFixed(1) + '" y="' + (Hh - 7) + '">' + date(at, { month: "short" }) + "</text>"; }
      S.slice().reverse().sort((a, b) => (a === cur) - (b === cur) || (a === was) - (b === was)).forEach((q) => { s += '<path class="s ' + cls(q) + '" data-y="' + q.y + '" d="' + path(q) + '"/>'; });
      const lab = S.filter((q) => q !== cur && q.low).map((q) => ({ q, x: x(q.low.k), y: y(q.low.v) })).sort((a, b) => a.y - b.y), at = lab.map((a) => a.y);
      // a mélypont neve fölé kerül, ha fölötte van hely, különben alá; az egymás alá szorulók lejjebb csúsznak
      lab.forEach((a, k) => { a.y = !k || at[k] - at[k - 1] > 34 ? at[k] - 9 : at[k] + 18; if (k && a.y - lab[k - 1].y < 15) a.y = lab[k - 1].y + 15; if (a.y > bot - 5) a.y = bot - 5; });
      for (let k = lab.length - 2; k >= 0; k--) if (lab[k + 1].y - lab[k].y < 15) lab[k].y = lab[k + 1].y - 15;
      lab.forEach((a) => { s += '<circle class="m ' + cls(a.q) + '" cx="' + a.x.toFixed(1) + '" cy="' + y(a.q.low.v).toFixed(1) + '" r="3.5"/><text class="w ' + cls(a.q) + '" x="' + Math.min(W - 62, a.x + 8).toFixed(1) + '" y="' + a.y.toFixed(1) + '">' + a.q.name + ": " + N(a.q.low.v) + (en() ? "%" : " %") + "</text>"; });
      let e = 365; while (e > 0 && cur.v[e] == null) e--;
      // a mostani tél neve oda kerül, ahol egyik mélypont nevét sem takarja
      const cap = cur.name + ": " + N(cur.v[e]) + (en() ? "%" : " %"), wide = cap.length * 8.6, X = x(e), Y = y(cur.v[e]), free = (q) => { const a = q[2] ? q[0] - wide : q[0]; return a >= l && a + wide <= W && q[1] <= bot - 5 && lab.every((o) => { const b = Math.min(W - 62, o.x + 8); return a + wide < b || a > b + 98 || Math.abs(q[1] - o.y) > 15; }); };
      const spots = [[X + 10, Y - 9, false], [X + 10, Y + 20, false], [X - 6, Y + 22, true], [l + 4, Y + 28, false], [X - 10, Y - 9, true]], spot = spots.find(free) || spots[X < W * 0.72 ? 0 : 4];
      s += '<circle class="m now" cx="' + X.toFixed(1) + '" cy="' + Y.toFixed(1) + '" r="5"/><text class="w now" x="' + spot[0].toFixed(1) + '" y="' + spot[1].toFixed(1) + '"' + (spot[2] ? ' text-anchor="end"' : "") + ">" + cap + "</text>";
      host.innerHTML = '<svg viewBox="0 0 ' + W + " " + Hh + '" width="' + W + '" height="' + Hh + '" role="img" aria-label="' + esc(name(st.z, en()) + t(": a tárolók töltöttsége gázévenként egymáson", ": storage fullness, gas years overlaid")) + '">' + s + '<line class="h" y1="' + top + '" y2="' + bot + '"/></svg><div class="eu-tip"></div>'; host.dataset.years = S.length;
      const tip = host.lastChild, h = host.querySelector(".h"), move = (ev) => { const b = host.getBoundingClientRect(), k = Math.max(0, Math.min(365, Math.round((ev.clientX - b.left - l) / (W - l - r) * 365))), rows = S.slice().reverse().filter((q) => q.v[k] != null); if (!rows.length) return; h.setAttribute("x1", x(k)); h.setAttribute("x2", x(k)); h.style.opacity = 1; tip.innerHTML = "<b>" + date(iso(ms("2024-10-01") + k * DAY), { month: "long", day: "numeric" }) + "</b><dl>" + rows.map((q) => "<dt>" + q.name + "</dt><dd>" + N(q.v[k], 1) + " %</dd>").join("") + "</dl>"; tip.className = "eu-tip on"; const w = tip.offsetWidth; tip.style.left = (x(k) + 14 + w > W ? Math.max(0, x(k) - w - 14) : x(k) + 14) + "px"; tip.style.top = "8px"; }, away = () => { tip.className = "eu-tip"; h.style.opacity = 0; };
      host.onpointermove = move; host.onpointerdown = move; host.onpointerleave = away;
      const lows = S.filter((q) => q.done && q.low).sort((a, b) => a.low.v - b.low.v); $("egYearsSay").textContent = lows.length > 1 ? t("A legmélyebb tél végi pont: " + N(lows[0].low.v) + " % (" + lows[0].name + "). A legmagasabb: " + N(lows[lows.length - 1].low.v) + " % (" + lows[lows.length - 1].name + ").", "Storage was emptiest at the end of the " + lows[0].name + " winter, down to " + N(lows[0].low.v) + "%. Most was left in " + lows[lows.length - 1].name + ": " + N(lows[lows.length - 1].low.v) + "%.") : "";
    }
    // ---- LNG havonta, országonként egymásra rakva
    function lng() {
      const host = $("egLng"), W = host.clientWidth, D = st.m && months(st.m, 5); if (!W) return; if (!D || !D.list.some((q) => q.eu != null)) { host.innerHTML = '<p class="nodata">' + t("Nincs LNG-adat.", "No LNG data.") + "</p>"; return; }
      const Hh = W < 520 ? 270 : 320, l = 46, r = 8, top = 22, bot = Hh - 24, hi = Math.max(...D.list.map((q) => q.eu || 0)), step = hi > 4000 ? 1000 : 500, mx = Math.ceil(hi / step) * step, w = (W - l - r) / D.list.length, y = (v) => bot - (bot - top) * v / mx; let s = '<text x="0" y="11">' + unit() + "</text>";
      for (let v = 0; v <= mx; v += step) s += '<line class="g" x1="' + l + '" x2="' + (W - r) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/><text class="y" x="' + (l - 6) + '" y="' + (y(v) + 4).toFixed(1) + '">' + N(v) + "</text>";
      D.list.forEach((q, k) => {
        const x = l + k * w; let up = 0; s += '<g data-k="' + k + '"' + (q.whole ? "" : ' class="part"') + '><rect class="hit" x="' + x.toFixed(1) + '" y="' + top + '" width="' + w.toFixed(1) + '" height="' + (bot - top) + '"/>'; if (q.eu != null) q.v.concat(q.rest).forEach((v, j) => { if (!v) return; const a = y(up), b = y(up += v); s += '<rect class="c' + (j + 1) + '" x="' + (x + w * 0.1).toFixed(1) + '" y="' + b.toFixed(1) + '" width="' + (w * 0.8).toFixed(1) + '" height="' + Math.max(0.5, a - b - (a - b > 3 ? 1 : 0)).toFixed(1) + '"/>'; });
        s += "</g>"; if (q.m.slice(5) === "01") s += '<text x="' + (x + 2).toFixed(1) + '" y="' + (Hh - 6) + '">' + q.m.slice(0, 4) + "</text>";
      });
      host.innerHTML = '<svg viewBox="0 0 ' + W + " " + Hh + '" width="' + W + '" height="' + Hh + '" role="img" aria-label="' + t("LNG-beszállítás havonta, országonként, napi átlag, GWh. Az értékek a táblázatban is olvashatók.", "LNG send-out by month and country, daily average, GWh. The values are also in the table.") + '">' + s + '</svg><div class="eu-tip"></div>'; host.dataset.months = D.list.length;
      const names = D.own.map((z) => name(z, en())).concat(t("Többi ország", "Other countries")); $("egLngKey").innerHTML = names.map((n, j) => '<span><i class="c' + (j + 1) + '"></i>' + esc(n) + "</span>").join("");
      const mon = (q) => date(q.m + "-01", { year: "numeric", month: "long" }), tip = host.lastChild, off = () => { tip.className = "eu-tip"; [].forEach.call(host.querySelectorAll("g.on"), (g) => g.classList.remove("on")); };
      const move = (ev) => { const b = host.getBoundingClientRect(), k = Math.floor((ev.clientX - b.left - l) / w), q = D.list[k]; if (!q) return off(); off(); host.querySelector('g[data-k="' + k + '"]').classList.add("on"); tip.innerHTML = "<b>" + mon(q) + '</b><span class="v">' + (q.eu == null ? no() : N(q.eu) + " <small>" + unit() + "</small>") + "</span><dl>" + names.map((n, j) => "<dt>" + esc(n) + "</dt><dd>" + (j < 5 ? (q.v[j] == null ? "–" : N(q.v[j])) : q.rest == null ? "–" : N(q.rest)) + "</dd>").join("") + "</dl>" + (q.whole ? "" : "<small>" + t("Még nem teljes hónap.", "Month not complete yet.") + "</small>"); tip.className = "eu-tip on"; const X = l + k * w, tw = tip.offsetWidth; tip.style.left = (X + w + 8 + tw > W ? Math.max(0, X - tw - 8) : X + w + 8) + "px"; tip.style.top = "8px"; };
      host.onpointermove = move; host.onpointerdown = move; host.onpointerleave = off;
      const tab = $("egLngTab"); if (tab.parentNode.open) tab.innerHTML = "<table><thead><tr><th>" + t("Hónap", "Month") + "</th>" + names.map((n) => "<th>" + esc(n) + "</th>").join("") + "<th>" + t("EU összesen", "EU total") + "</th></tr></thead><tbody>" + D.list.slice().reverse().map((q) => "<tr><td>" + mon(q) + (q.whole ? "" : "*") + "</td>" + q.v.concat(q.rest, q.eu).map((v) => "<td>" + (v == null ? "–" : N(v)) + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
    }
    // ---- gáz az erőművekben
    function plants() {
      const host = $("egBurn"); if (!st.e) { host.innerHTML = '<li><p class="nodata">' + t("A termelési adatok most nem érhetők el.", "Generation data is not available right now.") + "</p></li>"; return; }
      const a = burn(st.e), hu = a.findIndex((x) => x.z === "HU"), show = a.slice(0, 14); if (hu >= 14) show[13] = a[hu]; host.innerHTML = show.map((x) => '<li><a href="orszagok.html?orszag=' + x.z + '"><span class="c">' + esc(EU.name(x.z, en())) + '</span><span class="b"><i style="width:' + Math.min(100, x.v).toFixed(1) + '%"></i></span><b>' + N(x.v) + (en() ? "%" : " %") + "</b><small>" + N(x.mw) + " MW</small></a></li>").join("");
      const none = a.filter((x) => x.v < 0.5).length; $("egBurnSay").textContent = a.length ? t("Szinte semmi földgáz: " + none + " ország a " + a.length + " közül, amely közöl gázerőművi adatot.", "Almost no natural gas: " + none + " of the " + a.length + " countries that report gas-fired generation.") + EU.source(st.e, null, en(), st.e.from, st.e.to) : "";
    }
    const said = () => { $("egFacts").innerHTML = facts(st.m, st.m.n, en()).map((f) => "<li><b>" + esc(f.title) + "</b><span>" + esc(f.text) + "</span></li>").join(""); };
    function hungary() { const m = st.m, f = m.full("HU", m.n), a = $("egHuNow"); if (a) a.textContent = f == null ? "" : t("A magyar tárolók most " + N(f, 1) + " %-on állnak.", "Hungarian storage now stands at " + N(f, 1) + "%."); }

    $("egLngTab").parentNode.addEventListener("toggle", lng);
    const get = (f) => root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null), all = () => { if (!st.m) return; said(); winters(); lng(); hungary(); };
    get("gas.json").then((G) => {
      if (G && G.lng && G.lng.series && $("lngHost") && root.GFGas3 && !root.GFGas3.hasTerminals(G)) root.GFGas3.noTerminals($("lngHost"));     // már betöltéskor eltűnik, hogy görgetés közben ne mozduljon el a lap
      st.m = model(G); if (!st.m) { sec.classList.add("off"); box.innerHTML = '<p class="nodata">' + t("A gázadatok most nem érhetők el; a következő gyűjtés újra megpróbálja.", "Gas data is not available right now; the next collection run will try again.") + "</p>"; return; }
      // a térkép, az elemzőpanel és az idővonal: gfgazmap.js; a kiválasztott ország a telek ábráját is váltja
      sec.atlas = root.GFGazMap.mount(sec, { m: st.m, win: "all", sites: root.GFGasSites, pick(z) { st.z = z; winters(); } }); all(); box.setAttribute("data-ready", "1");
    });
    Promise.all([get("countries.json"), get("engineer.json")]).then((a) => { try { st.e = a[0] ? EU.model(a[0], null, a[1]) : null; } catch (x) { st.e = null; } plants(); });
    doc.addEventListener("gf-language", () => { all(); plants(); });
    let w = 0; const fit = () => { const q = $("egYears").clientWidth; if (q === w || !st.m) return; w = q; winters(); lng(); }; if (root.ResizeObserver) new ResizeObserver(() => root.requestAnimationFrame(fit)).observe($("egYears")); else root.addEventListener("resize", fit);
  }

  return { yearAgo, gasYear, gyName, model, seasons, months, burn, facts, name, zones, mount };
});
