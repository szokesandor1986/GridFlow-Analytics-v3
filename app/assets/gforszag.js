/* EuroPhase – országoldal egy közös sablonból (E10): energiaút, fő számok, az elmúlt 24 óra, adatlefedettség, erőművek. Bármelyik országra
   és árzónára működik (orszagok.html?orszag=AT); a hiányos adatú országnál a hiányzó rész sávozott vagy szöveg áll a helyén, üres ábra nincs.
   Adat: countries.json, europe.json, engineer.json (Magyarország), plants-eu.json, plants3.json; térkép: gfeumap.js; közös számolás: gfeuropa.js.
   A nettó import a fogyasztás és a termelés különbsége, ezért „számított”; a határáramlás külön, mért adat.
   A számoló rész böngésző nélkül is fut (tests/test_gforszag.js). Magyar és angol. Global: GFCountry. */
(function (root, factory) {
  const api = factory(root, typeof require === "function" ? require("./gfeuropa.js") : root.GFEuropa);
  if (typeof module === "object" && module.exports) module.exports = api; else root.GFCountry = api;
})(typeof self !== "undefined" ? self : this, function (root, EU) {
  "use strict";
  const num = (v) => typeof v === "number" && isFinite(v), FUELS = ["nuclear", "hydro", "wind", "solar", "bio", "gas", "coal", "other"], DEFAULT = "AT";
  const known = (z) => Object.keys(EU.NAMES).indexOf(z) >= 0 && z !== "TR" && z !== "BY";
  const parts = (z) => EU.SPLIT[z] || [z];

  /** Az ország órája: az utolsó, amelyre termelés és fogyasztás is van. Ha az egyik hat óránál jobban késik, a másik utolsó órája; ha egyik sincs, -1. */
  function hour(m, z) {
    const last = (f) => { for (let i = m.ts.length - 1; i >= 0; i--) if (f(i)) return i; return -1; };
    const g = (i) => EU.gen(m, z, i) != null, l = (i) => EU.load(m, z, i) != null, both = last((i) => g(i) && l(i)), any = last((i) => g(i) || l(i));
    return both >= 0 && both >= any - 6 ? both : any;
  }
  /** Egy sor óránként: hány óra van meg az utolsó napból, és mikor jött utoljára (index, -1: a tárolt napokban nem). */
  function seen(m, i, f) {
    let n = 0, last = -1; const from = Math.max(0, i - 23);
    for (let k = from; k <= i; k++) if (f(k)) n++;
    for (let k = m.ts.length - 1; k >= 0 && last < 0; k--) if (f(k)) last = k;
    return { n, of: i - from + 1, last };
  }
  /** Mért áramlás az ország határain: szomszédonként összegezve; own: az ország árzónái közti áramlás nem számít bele. */
  function borders(m, z, i) {
    const own = {}; [z].concat(parts(z)).forEach((p) => { own[p] = 1; });
    const label = (p) => (EU.PARENT[z] ? p : EU.PARENT[p] || p), all = m.flows.filter((p) => !!own[p.a] !== !!own[p.b]), sum = {};
    let got = 0;
    all.forEach((p) => { const v = i >= 0 ? p.mw[i] : null; if (!num(v)) return; got++; const o = label(own[p.a] ? p.b : p.a); sum[o] = (sum[o] || 0) + (own[p.b] ? v : -v); });
    const list = Object.keys(sum).map((o) => ({ z: o, mw: sum[o] })).sort((a, b) => b.mw - a.mw);
    return { all: all.length, got, in: list.filter((x) => x.mw >= 0.5), out: list.filter((x) => x.mw <= -0.5).map((x) => ({ z: x.z, mw: -x.mw })).sort((a, b) => b.mw - a.mw) };
  }
  /** Minden, amit az oldal egy országról kiír. Hiányzó érték: null. */
  function view(m, z) {
    const i = hour(m, z), at = i >= 0 ? i : m.now, has = i >= 0, fuel = (f, k) => EU.part(m, z, k, [f]);
    const v = { z, i, at, late: has ? m.now - i : null, gen: has ? EU.gen(m, z, i) : null, load: has ? EU.load(m, z, i) : null, share: has ? EU.share(m, z, i) : null, co2: has ? EU.co2(m, z, i) : null };
    v.net = v.gen != null && v.load != null ? v.load - v.gen : null;
    const f = v.gen == null ? [] : FUELS.map((x) => ({ f: x, mw: fuel(x, i) })).filter((x) => num(x.mw));
    v.sources = f.filter((x) => x.mw >= 0.5).sort((a, b) => b.mw - a.mw);
    v.own = -f.reduce((s, x) => s + Math.min(0, x.mw), 0);                       // negatív termelés: szivattyúzás vagy önfogyasztás, a fogyasztói oldalon jelenik meg
    // az ár árzónánként van; több árzónás országnál a legkisebb és a legnagyobb
    const pz = parts(z).filter((p) => EU.price(m, p, at) != null), pv = pz.map((p) => EU.price(m, p, at)); if (!pv.length && EU.price(m, z, at) != null) pv.push(EU.price(m, z, at));
    v.price = pv.length ? { lo: Math.min(...pv), hi: Math.max(...pv), n: pv.length } : null;
    // a határadat később érkezhet: az utolsó hat órából az, amelyikben a legtöbb határ megvan
    v.borders = null; for (let k = at; k >= Math.max(0, at - 6); k--) { const b = Object.assign(borders(m, z, k), { i: k }); if (!v.borders || b.got > v.borders.got) v.borders = b; if (b.got === b.all) break; }
    if (!v.borders) v.borders = Object.assign(borders(m, z, -1), { i: -1 });
    v.total = v.sources.reduce((s, x) => s + x.mw, 0);
    const from = Math.max(0, at - 23), hours = at < 0 ? [] : Array.from({ length: at - from + 1 }, (_, k) => from + k);
    v.day = { hours, load: hours.map((k) => EU.load(m, z, k)), gen: hours.map((k) => EU.gen(m, z, k)), fuels: {} };
    FUELS.forEach((x) => { const a = hours.map((k) => fuel(x, k)); if (a.some((y) => y > 0)) v.day.fuels[x] = a; });
    v.peak = v.day.load.some(num) ? Math.max(...v.day.load.filter(num)) : null;
    const ws = (k) => EU.part(m, z, k, ["solar", "wind"]) != null;
    v.cover = at < 0 ? [] : [["gen", seen(m, at, (k) => EU.gen(m, z, k) != null)], ["ws", seen(m, at, ws)], ["load", seen(m, at, (k) => EU.load(m, z, k) != null)],
      ["price", seen(m, at, (k) => parts(z).concat(z).some((p) => EU.price(m, p, k) != null))], ["flow", seen(m, v.borders.i >= 0 ? v.borders.i : at, (k) => { const b = borders(m, z, k); return b.all > 0 && b.got === b.all; })]].map((x) => Object.assign({ id: x[0] }, x[1]));
    return v;
  }
  /** Az energiaút sávjai. A két oldal összege egyenlő: termelés + nettó import = fogyasztás + nettó export + szivattyúzás és önfogyasztás. */
  function bands(v) {
    const left = v.sources.map((x) => ({ id: x.f, mw: x.mw })), right = [];
    if (v.gen == null) left.push({ id: "gen", mw: null }); else if (v.net > 0) left.push({ id: "import", mw: v.net });
    right.push({ id: "load", mw: v.load });
    if (v.net < 0) right.push({ id: "export", mw: -v.net });
    if (v.own >= 0.5) right.push({ id: "own", mw: v.own });
    const sum = (a) => a.reduce((s, x) => s + (x.mw || 0), 0);
    return { left, right, total: Math.max(sum(left), sum(right)) };
  }
  /** Tengely: 3–5 osztás, kerek számokkal. */
  function scale(max) { const raw = Math.max(max, 1) / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => max / x <= 4.6) || 10 * p; return { step, top: Math.ceil(max / step - 1e-9) * step || step }; }
  const api = { DEFAULT, FUELS, known, hour, view, borders, bands, scale };

  // ================================================================ felület
  const NAME = { gen: ["Termelés", "Generation"], import: ["Nettó import (számított)", "Net import (calculated)"], load: ["Fogyasztás", "Demand"], export: ["Nettó export (számított)", "Net export (calculated)"], own: ["Szivattyúzás és önfogyasztás", "Pumping and own use"] };
  const LEAD = { nuclear: ["az atomenergia", "nuclear power"], hydro: ["a vízenergia", "hydropower"], wind: ["a szélenergia", "wind power"], solar: ["a napenergia", "solar power"], bio: ["a biomassza", "biomass"], gas: ["a földgáz", "natural gas"], coal: ["a szén", "coal"], other: ["az egyéb források csoportja", "other sources"] };
  const COVER = { gen: ["Termelés forrásonként", "Generation by source"], ws: ["Nap- és széltermelés", "Solar and wind generation"], load: ["Fogyasztás", "Demand"], price: ["Másnapi ár", "Day-ahead price"], flow: ["Áramlás minden határon", "Flow across every border"] };

  function mount(doc) {
    const $ = (id) => doc.getElementById(id), M = root.GFEuMap, esc = root.GF.esc, demo = new URLSearchParams(root.location.search).has("demo");
    const en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), two = (a) => a[en() ? 1 : 0], N = (v, d) => EU.nf(v, d, en()), nm = (z) => EU.name(z, en());
    const still = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches), wanted = () => { const z = new URLSearchParams(root.location.search).get("orszag"); return known(z) ? z : DEFAULT; };
    const st = { z: wanted(), m: null, v: null, raw: null, hu: false, near: false, plants: null }, fuel = (f) => (EU.FUEL[f] ? two(EU.FUEL[f]) : two(NAME[f])), col = (f) => (EU.FUEL[f] ? "var(--f-" + f + ")" : f === "load" ? "var(--ink2)" : "var(--muted)");
    const MW = (v) => N(v) + "\u00a0MW", big = (v) => (v == null ? null : Math.abs(v) >= 1000 ? [N(v / 1000, 1), "GW"] : [N(v), "MW"]), no = () => t("nincs adat", "no data");
    const when = (i) => new Date(st.m.ts[i]).toLocaleDateString(en() ? "en-GB" : "hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" }) + ", " + EU.clock(st.m.ts[i]);
    const brief = (i) => new Date(st.m.ts[i]).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "short", day: "numeric", timeZone: "Europe/Budapest" }) + " " + EU.clock(st.m.ts[i]);

    // ---- fejléc: cím, mondat, árzóna-választó, keresés
    function head() {
      const z = st.z, v = st.v, h = $("h-orszaglapok"), title = [EU.name(z) + ": honnan jön a villamos energia?", EU.name(z, 1) + ": where does its electricity come from?"], tab = title.map((x) => x + " | EuroPhase"), html = doc.documentElement;
      h.setAttribute("data-en", title[1]); h.setAttribute("data-hu", title[0]); h.textContent = two(title); html.setAttribute("data-title-hu", tab[0]); html.setAttribute("data-title-en", tab[1]); doc.title = two(tab);
      const c = EU.PARENT[z] || (EU.SPLIT[z] ? z : null);
      $("cxZones").innerHTML = c ? [c].concat(EU.SPLIT[c]).map((p) => '<a href="' + root.GF.carry("orszagok.html?orszag=" + p, root.location.search) + '" data-go="' + p + '"' + (p === z ? ' aria-current="true"' : "") + ">" + esc(p === c ? t("Az egész ország", "Whole country") : p.replace("_", "").replace(/^(NO|SE|DK)/, "$1").replace("IT", "IT ")) + "</a>").join("") : "";
      $("cxZones").hidden = !c;
      $("cxList").innerHTML = EU.COUNTRIES.map(nm).sort((a, b) => a.localeCompare(b, en() ? "en" : "hu")).map((n) => '<option value="' + esc(n) + '">').join("");
      const q = $("cxQ"); q.placeholder = t("Másik ország", "Another country"); q.setAttribute("aria-label", t("Másik ország keresése", "Find another country"));
      $("cxHu").innerHTML = z === "HU" ? '<a href="' + root.GF.carry("magyarorszag.html", root.location.search) + '">' + t("Magyarország részletes oldala →", "Detailed page on Hungary →") + "</a>" : "";
      if (!v) { $("cxWhen").textContent = "\u00a0"; $("cxLead").textContent = st.m ? "" : t("Az adatok betöltése…", "Loading data…"); return; }
      const late = v.i >= 0 && v.late > 6;
      $("cxWhen").textContent = v.at < 0 ? "" : (late ? t("Az utolsó közölt óra: ", "Last reported hour: ") : "") + when(v.at);
      const top = v.sources[0], one = top ? t("A termelés " + EU.pct(100 * top.mw / v.total) + "-át " + LEAD[top.f][0] + " adta. ", LEAD[top.f][1].replace(/^./, (x) => x.toUpperCase()) + " provided " + EU.pct(100 * top.mw / v.total, 1) + " of generation. ") : "";
      let s;
      if (v.net != null) s = one + (Math.abs(v.net) < 0.01 * v.load ? t("A termelés és a fogyasztás közel egyenlő volt.", "Generation and demand were almost equal.") : v.net > 0 ? t("A hiányzó " + MW(v.net) + " külföldről érkezett.", "The missing " + MW(v.net) + " came from abroad.") : t("A többlet, " + MW(-v.net) + ", külföldre ment.", "The surplus of " + MW(-v.net) + " went abroad."));
      else if (v.gen != null) s = one + t("A fogyasztásról nincs friss adat, ezért az egyenleg sem ismert.", "There are no recent demand data, so the balance is unknown.");
      else if (v.load != null) s = t("A fogyasztás " + MW(v.load) + " volt. A termelésről nincs friss adat, ezért a források sem ismertek.", "Demand was " + MW(v.load) + ". There are no recent generation data, so the sources are unknown.");
      else s = t("A termelésről és a fogyasztásról most nincs órás adat. Ami mégis látszik: ", "There are no hourly data on generation and demand right now. What is still available: ") + [v.price ? t("ár", "price") : "", v.borders.got ? t("határáramlás", "cross-border flows") : "", t("erőművek", "power plants")].filter(Boolean).join(", ") + ".";
      $("cxLead").textContent = s;
    }

    // ---- energiaút: a sáv szélessége a teljesítmény, a pontok sűrűsége szintén; a hiányzó oldal sávozott
    const SPEED = 45, LANE = 20, GAP = 90;
    function path() {
      const box = $("cxPath"), v = st.v; if (!v) return;
      const b = bands(v);
      if (!b.total) { box.innerHTML = '<p class="cx-none">' + t("Az energiaút a termelésből és a fogyasztásból rajzolható meg; ebből most egyik sincs meg.", "The energy path is drawn from generation and demand; neither is available right now.") + "</p>"; box.classList.add("none"); return; }
      box.classList.remove("none");
      const W = Math.round(box.clientWidth) || 1200, tall = W < 700, H = 400; let under = "", dots = "", text = "", marks = "";
      const lane = (p, w, dx, dy) => { const n = Math.max(1, Math.min(12, Math.round(w / LANE))), g = GAP * LANE / Math.max(0.5, w / n); for (let k = 0; k < n; k++) { const o = n === 1 ? 0 : ((k + 0.5) / n - 0.5) * w; dots += '<path class="eu-dt" d="' + p + '" transform="translate(' + (dx * o).toFixed(1) + " " + (dy * o).toFixed(1) + ')" stroke-dasharray="0 ' + g.toFixed(0) + '" style="--gap:' + g.toFixed(0) + "px;--dur:" + (g / SPEED).toFixed(2) + "s;animation-delay:-" + (((k * 0.37 + 0.15) % 1) * g / SPEED).toFixed(2) + 's"/>'; } };
      const band = (o, d, w, light) => { under += '<path d="' + d + '" fill="none" stroke="' + (o.mw == null ? "url(#cxHatch)" : col(o.id)) + '" stroke-opacity="' + (o.mw == null ? 1 : light ? 0.34 : 0.55) + '" stroke-width="' + w.toFixed(1) + '"/>'; if (o.mw != null) lane(d, w, tall ? 1 : 0, tall ? 0 : 1); };
      if (!tall) {
        const T = 240, k = T / b.total, x0 = 268, x3 = W - 200, x1 = x0 + (x3 - x0) * 0.46, x2 = x1 + 26, hy = (H - T) / 2, w = (o) => (o.mw == null ? T : Math.max(o.mw * k, 1.5)), tot = b.left.reduce((s, o) => s + w(o), 0);
        const gp = Math.min(44, (H - 24 - tot) / Math.max(1, b.left.length - 1)), c = (x1 - x0) / 2; let y = (H - tot - gp * (b.left.length - 1)) / 2, yh = hy;
        b.left.forEach((o) => {
          const s = w(o), a = y + s / 2, e = yh + s / 2; band(o, "M" + x0 + " " + a.toFixed(1) + "C" + (x0 + c) + " " + a.toFixed(1) + " " + (x1 - c) + " " + e.toFixed(1) + " " + x1.toFixed(1) + " " + e.toFixed(1), s);
          marks += '<rect x="' + (x0 - 7) + '" y="' + y.toFixed(1) + '" width="7" height="' + s.toFixed(1) + '" rx="2" fill="' + (o.mw == null ? "var(--m-none)" : col(o.id)) + '"/>';
          text += '<text class="cx-lab" x="' + (x0 - 18) + '" y="' + (a + 5).toFixed(1) + '" text-anchor="end">' + esc(fuel(o.id)) + ' <tspan class="b">' + (o.mw == null ? no() : N(o.mw)) + "</tspan>" + (o.mw == null ? "" : " MW") + "</text>"; y += s + gp; yh += o.mw == null ? T : o.mw * k;
        });
        // a fogyasztói oldal feliratai legalább 44 képpontra vannak egymástól
        const g2 = b.right.length > 1 ? 26 : 0, tr = b.right.reduce((s, o) => s + Math.max(w(o), b.right.length > 1 ? 44 : 0), 0) + g2 * (b.right.length - 1); let yo = hy, ye = (H - tr) / 2;
        b.right.forEach((o) => {
          const s = w(o), slot = Math.max(s, b.right.length > 1 ? 44 : 0), a = yo + s / 2, e = ye + slot / 2, c2 = (x3 - x2) / 2;
          band(o, "M" + x2.toFixed(1) + " " + a.toFixed(1) + "C" + (x2 + c2).toFixed(1) + " " + a.toFixed(1) + " " + (x3 - c2).toFixed(1) + " " + e.toFixed(1) + " " + x3 + " " + e.toFixed(1), s, 1);
          text += '<text class="cx-big" x="' + (x3 + 14) + '" y="' + (e - 1).toFixed(1) + '">' + (o.mw == null ? no() : MW(o.mw)) + '</text><text class="cx-cap" x="' + (x3 + 14) + '" y="' + (e + 18).toFixed(1) + '">' + esc(o.id === "own" ? t("Szivattyúzás, önfogyasztás", "Pumping, own use") : fuel(o.id)) + "</text>"; yo += o.mw == null ? T : o.mw * k; ye += slot + g2;
        });
        marks += '<rect class="cx-hub" x="' + x1.toFixed(1) + '" y="' + (hy - 6) + '" width="26" height="' + (T + 12) + '" rx="6"/>'; text += '<text class="cx-cap" x="' + (x1 + 13).toFixed(1) + '" y="' + (hy - 18) + '" text-anchor="middle">' + t("Hálózat", "Grid") + "</text>";
      } else {
        // telefonon felülről lefelé; a források neve a rajz alatti jelmagyarázatban áll
        const T = W - 24, k = T / b.total, w = (o) => (o.mw == null ? T : Math.max(o.mw * k, 2)), gp = 5, need = b.left.reduce((s, o) => s + w(o), 0) + gp * (b.left.length - 1), f = (W - 4) / need; let x = 2, xh = 12, xo = 12;
        b.left.forEach((o) => { const s = w(o), a = x + s * f / 2, e = xh + s / 2; band(o, "M" + a.toFixed(1) + " 10C" + a.toFixed(1) + " 100 " + e.toFixed(1) + " 90 " + e.toFixed(1) + " 170", s); marks += '<rect x="' + (a - s / 2).toFixed(1) + '" y="3" width="' + s.toFixed(1) + '" height="7" rx="2" fill="' + (o.mw == null ? "var(--m-none)" : col(o.id)) + '"/>'; x += (s + gp) * f; xh += o.mw == null ? T : o.mw * k; });
        marks += '<rect class="cx-hub" x="6" y="170" width="' + (W - 12) + '" height="26" rx="6"/>'; text += '<text class="cx-cap" x="' + W / 2 + '" y="188" text-anchor="middle">' + t("Hálózat", "Grid") + "</text>";
        b.right.forEach((o) => { const s = w(o), a = xo + s / 2; band(o, "M" + a.toFixed(1) + " 196V310", s, 1); xo += o.mw == null ? T : o.mw * k; });
        text += '<text class="cx-big" x="' + W / 2 + '" y="342" text-anchor="middle">' + (b.right[0].mw == null ? no() : MW(b.right[0].mw)) + '</text><text class="cx-cap" x="' + W / 2 + '" y="362" text-anchor="middle">' + two(NAME.load) + "</text>";
        b.right.slice(1).forEach((o, n) => { text += '<text class="cx-cap" x="' + W / 2 + '" y="' + (380 + 17 * n) + '" text-anchor="middle">' + esc(fuel(o.id)) + ": " + MW(o.mw) + "</text>"; });
      }
      const say = b.left.concat(b.right).map((o) => fuel(o.id) + ": " + (o.mw == null ? no() : N(o.mw) + " MW")).join(", ");
      box.innerHTML = '<div class="cx-draw"><svg role="img" aria-label="' + esc(t("Energiaút, ", "Energy path, ") + nm(st.z) + ". " + say) + '" viewBox="0 0 ' + W + " " + H + '"><defs><pattern id="cxHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--m-land)"/><path d="M0 0V7" stroke="var(--m-none)" stroke-width="3.4"/></pattern></defs>' + under + marks + text + '</svg><svg class="eu-over" aria-hidden="true" viewBox="0 0 ' + W + " " + H + '">' + (still ? "" : dots) + "</svg></div>" +
        (tall ? '<ul class="cx-leg">' + b.left.map((o) => '<li><i style="background:' + (o.mw == null ? "var(--m-none)" : col(o.id)) + '"></i>' + esc(fuel(o.id)) + " <b>" + (o.mw == null ? no() : MW(o.mw)) + "</b></li>").join("") + "</ul>" : "");
    }
    function flowsLine() {
      const b = st.v.borders, el = $("cxFlows"), one = (a, x) => a.map((p) => '<span>' + x + " " + esc(EU.PARENT[st.z] ? p.z.replace(/^(IT|NO|SE|DK)_/, "$1 ").replace(/^[A-Z]{2}(_LU)?$/, (c) => nm(c)) : nm(p.z)) + " <b>" + MW(p.mw) + "</b></span>").join("");
      el.innerHTML = !b.all ? "" : '<b class="k">' + t("A határokon ", "Across the borders ") + EU.clock(st.m.ts[b.i]) + "</b> " + '<span class="gq gq-measured"><span class="sw" aria-hidden="true"></span>' + t("mért", "measured") + "</span>" + (b.got ? one(b.in, "←") + one(b.out, "→") + (b.got < b.all ? "<span>" + t((b.all - b.got) + " határról nincs adat", "no data for " + (b.all - b.got) + (b.all - b.got > 1 ? " borders" : " border")) + "</span>" : "") : "<span>" + t("erre az órára nincs adat", "no data for this hour") + "</span>");
    }

    // ---- fő számok
    function numbers() {
      const v = st.v, one = (k, a, note) => '<div class="eu-num' + (a ? "" : " no") + '"><dt>' + k + "</dt><dd>" + (a ? a[0] + " <small>" + a[1] + "</small>" : no()) + '</dd><dd class="n">' + (note || "&nbsp;") + "</dd></div>", last = (id) => { const c = v.cover.find((x) => x.id === id); return c && c.last >= 0 ? t("utoljára: ", "last: ") + brief(c.last) : ""; };
      const P = v.price, pk = big(v.peak);
      $("cxNums").innerHTML = one(two(NAME.load), big(v.load), v.load == null ? last("load") : t("az elmúlt 24 óra csúcsa: ", "peak in the past 24 hours: ") + pk.join("\u00a0")) + one(two(NAME.gen), big(v.gen), v.gen == null ? last("gen") : t("mért, nettó", "measured, net")) +
        one(t("Nap és szél", "Solar and wind"), v.share == null ? null : [N(v.share), "%"], v.share == null ? (v.gen == null ? "" : t("erre nincs külön sor", "not reported separately")) : t("a termelésben", "of generation")) +
        one(t("CO₂-intenzitás", "CO₂ intensity"), v.co2 == null ? null : [N(v.co2), "g/kWh"], v.co2 == null ? t("a termelésből számolnánk", "calculated from generation") : t("becsült, életciklusra", "estimated, life cycle")) +
        one(t("Másnapi ár", "Day-ahead price"), P ? [N(P.lo) !== N(P.hi) ? N(P.lo) + "–" + N(P.hi) : N(P.lo), "€/MWh"] : null, P ? (P.n > 1 ? P.n + t(" árzónában, ", " bidding zones, ") : "") + EU.clock(st.m.ts[v.at]) : last("price"));
    }

    // ---- az elmúlt 24 óra: halmozott termelés, fölötte a fogyasztás; a hiányzó óra üres sáv
    function day() {
      const box = $("cxDay"), v = st.v, d = v.day, keys = FUELS.filter((f) => d.fuels[f]), any = d.load.some(num) || d.gen.some(num);
      if (!any) { box.innerHTML = '<p class="cx-none">' + t("Az elmúlt 24 órából sem termelés, sem fogyasztás nem érkezett.", "Neither generation nor demand was reported in the past 24 hours.") + "</p>"; return; }
      const W = Math.round(box.clientWidth) || 700, H = 300, n = d.hours.length, L = 46, R = 10, T = 12, B = 30, step = (W - L - R) / Math.max(1, n - 1), X = (k) => +(L + step * k).toFixed(1);
      const sum = (k) => keys.reduce((s, f) => s + Math.max(0, d.fuels[f][k] || 0), 0), S = scale(Math.max(...d.hours.map((_, k) => Math.max(d.gen[k] == null ? 0 : sum(k), d.load[k] || 0)))), g = S.top >= 2000, Y = (x) => +(H - B - (H - T - B) * x / S.top).toFixed(1); let s = "";
      for (let x = 0; x <= S.top + 1e-6; x += S.step) s += '<path class="cx-gl" d="M' + L + " " + Y(x) + "H" + (W - R) + '"/><text class="cx-ax" x="' + (L - 7) + '" y="' + (Y(x) + 4) + '" text-anchor="end">' + (g ? N(x / 1000, S.step % 1000 ? 1 : 0) : N(x)) + "</text>";
      // összefüggő szakaszok: a hiányzó óránál megszakad
      const runs = (ok) => { const out = []; let a = null; for (let k = 0; k <= n; k++) { if (k < n && ok(k)) { if (a == null) a = k; } else if (a != null) { out.push([a, k - 1]); a = null; } } return out; }, half = step / 2;
      const area = (a, b, up, lo) => { const ks = Array.from({ length: b - a + 1 }, (_, j) => a + j), x = (k, e) => (a === b ? X(k) + e * half : X(k)), P1 = [], P2 = []; ks.forEach((k) => { if (a === b) { P1.push(x(k, -1) + " " + Y(up(k)), x(k, 1) + " " + Y(up(k))); P2.unshift(x(k, 1) + " " + Y(lo(k)), x(k, -1) + " " + Y(lo(k))); } else { P1.push(X(k) + " " + Y(up(k))); P2.unshift(X(k) + " " + Y(lo(k))); } }); return "M" + P1.join("L") + "L" + P2.join("L") + "Z"; };
      runs((k) => d.gen[k] == null).forEach((r) => { const a = Math.max(L, X(r[0]) - half), b = Math.min(W - R, X(r[1]) + half); s += '<rect x="' + a + '" y="' + T + '" width="' + (b - a).toFixed(1) + '" height="' + (H - T - B) + '" fill="url(#cxHatch2)"/>'; });
      const base = d.hours.map(() => 0);
      keys.forEach((f) => { const up = base.map((b, k) => b + Math.max(0, d.fuels[f][k] || 0)), lo = base.slice(); runs((k) => d.gen[k] != null).forEach((r) => { s += '<path d="' + area(r[0], r[1], (k) => up[k], (k) => lo[k]) + '" fill="' + col(f) + '" fill-opacity=".86" stroke="var(--page)" stroke-width="1.2"/>'; }); up.forEach((u, k) => { base[k] = u; }); });
      runs((k) => d.gen[k] != null && d.load[k] != null).forEach((r) => { s += '<path d="' + area(r[0], r[1], (k) => Math.max(d.load[k], base[k]), (k) => base[k]) + '" fill="var(--muted)" fill-opacity=".24"/>'; });
      runs((k) => d.load[k] != null).forEach((r) => { const p = r[0] === r[1] ? "M" + (X(r[0]) - half) + " " + Y(d.load[r[0]]) + "h" + step : "M" + d.hours.slice(r[0], r[1] + 1).map((_, j) => X(r[0] + j) + " " + Y(d.load[r[0] + j])).join("L"); s += '<path d="' + p + '" fill="none" stroke="var(--page)" stroke-width="5"/><path d="' + p + '" fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/>'; });
      const every = W < 420 ? 8 : 6; d.hours.forEach((h, k) => { if (k % every === 0 || k === n - 1) s += '<text class="cx-ax" x="' + X(k) + '" y="' + (H - 9) + '" text-anchor="' + (k === 0 ? "start" : k === n - 1 ? "end" : "middle") + '">' + EU.clock(st.m.ts[h]) + "</text>"; });
      s += '<path class="cx-x" d="M' + X(n - 1) + " " + T + "V" + (H - B) + '"/>';
      const net = d.hours.some((_, k) => d.gen[k] != null && d.load[k] > base[k] + 0.5), hole = d.gen.some((x) => x == null);
      box.innerHTML = '<p class="cx-unit">' + (g ? "GW" : "MW") + t(", óránkénti átlag, az elmúlt 24 óra", ", hourly average, past 24 hours") + '</p><div class="cx-plot"><svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(nm(st.z) + t(": termelés forrásonként és fogyasztás az elmúlt 24 órában. Az értékek lentebb, az adattáblában is olvashatók.", ": generation by source and demand over the past 24 hours. The values are also in the data table below.")) + '"><defs><pattern id="cxHatch2" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--m-land)" fill-opacity=".5"/><path d="M0 0V7" stroke="var(--m-none)" stroke-opacity=".55" stroke-width="3.4"/></pattern></defs>' + s + '</svg><div class="eu-tip"></div></div><ul class="cx-leg">' +
        keys.slice().reverse().map((f) => '<li><i style="background:' + col(f) + '"></i>' + esc(fuel(f)) + "</li>").join("") + (d.load.some(num) ? '<li><i class="l"></i>' + two(NAME.load) + "</li>" : "") + (net ? '<li><i style="background:var(--muted);opacity:.45"></i>' + two(NAME.import) + "</li>" : "") + (hole ? '<li><i class="h"></i>' + t("a termelés hiányzik", "generation missing") + "</li>" : "") + "</ul>";
      const plot = box.querySelector(".cx-plot"), tip = plot.querySelector(".eu-tip"), xl = plot.querySelector(".cx-x");
      const show = (e) => { const r = plot.getBoundingClientRect(), k = Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left - L) / step))); xl.setAttribute("d", "M" + X(k) + " " + T + "V" + (H - B)); tip.innerHTML = "<b>" + brief(d.hours[k]) + "</b><dl><dt>" + two(NAME.load) + "</dt><dd>" + (d.load[k] == null ? no() : MW(d.load[k])) + "</dd>" + (d.gen[k] == null ? "<dt>" + two(NAME.gen) + "</dt><dd>" + no() + "</dd>" : keys.slice().reverse().map((f) => "<dt>" + esc(fuel(f)) + "</dt><dd>" + MW(d.fuels[f][k] || 0) + "</dd>").join("")) + "</dl>"; tip.className = "eu-tip on"; const w = tip.offsetWidth; tip.style.left = (X(k) + 14 + w > W ? Math.max(0, X(k) - w - 14) : X(k) + 14) + "px"; tip.style.top = "8px"; };
      plot.addEventListener("pointermove", show); plot.addEventListener("pointerdown", show); plot.addEventListener("pointerleave", () => { tip.className = "eu-tip"; xl.setAttribute("d", "M" + X(n - 1) + " " + T + "V" + (H - B)); });
    }

    /** A szivattyús tározók külön sora: az utolsó közölt óra mindkét iránya; null, ha az országnak nincs ilyen erőműve és adata sem. */
    function store() {
      const has = st.plants && plantsOf(st.z).some((p) => p.id === "phs"); let o = null;
      if (st.S) for (let i = st.v.at; i >= Math.max(0, st.v.at - 6); i--) { const x = EU.store(st.m, st.z, i); if (!x) break; o = o || x; if (x.gen != null || x.pump != null) { o = x; break; } }
      if (!o) return has ? { ok: "no", text: st.S ? t("az ország nem közli", "not reported by the country") : t("most nem érhető el", "not available right now") } : null;
      const one = (v, hu, e) => (v == null ? "" : t(hu, e) + EU.nf(v, 0, en()) + "\u00a0MW"), list = [one(o.gen, "termel ", "generating "), one(o.pump, "szivattyúz ", "pumping ")].filter(Boolean);
      return { ok: list.length === 2 ? "yes" : list.length ? "part" : "no", link: true, text: list.length ? list.join(", ") + (list.length < 2 && EU.oneWay(st.m, st.z) ? t("; óránként egy irányt közöl", "; reports one direction per hour") : "") : EU.oneWay(st.m, st.z) ? t("óránként csak az egyik irányt közli", "reports only one direction per hour") : t("nem érkezett", "not received") };
    }

    // ---- mi látszik, és mi nem
    function cover() {
      const v = st.v, li = (ok, a, b) => '<li class="' + ok + '"><span>' + a + "</span><b>" + b + "</b></li>";
      const rows = v.cover.map((c) => { const b = v.borders, name = c.id === "flow" && !b.all ? null : two(COVER[c.id]); if (!name) return li("no", t("Áramlás a határokon", "Cross-border flows"), EU.PARENT[v.z] ? t("csak az egész országra", "whole country only") : t("nincs figyelt határ", "no border monitored"));
        return li(c.n === c.of ? "yes" : c.n ? "part" : "no", name, c.n === c.of ? t("teljes", "complete") : c.n ? t(c.of + " órából " + c.n, c.n + " of " + c.of + " hours") : c.last >= 0 ? t("utoljára: ", "last: ") + brief(c.last) : t("nem érkezett", "not received")); });
      const s = store(); if (s) rows.push(li(s.ok, s.link ? '<a href="' + root.GF.carry("tarolas.html?tarozo=" + st.z + "#tarozo", root.location.search) + '">' + t("Szivattyús tározók külön", "Pumped storage separately") + "</a>" : t("Szivattyús tározók külön", "Pumped storage separately"), s.text));
      const why = EU.doubtNote(st.m, [v.z], Math.max(0, v.at - 23), st.m.ts.length, en()); if (why) rows.push('<li class="why">' + esc(why) + "</li>");
      const other = EU.source(st.m, [v.z].concat(EU.SPLIT[v.z] || []), en(), Math.max(0, v.at - 23), v.at, true); if (other) rows.push('<li class="why">' + other.trim() + "</li>");
      $("cxCover").innerHTML = rows.join("");
    }

    // ---- erőművek
    const code = (z) => { const c = EU.PARENT[z] || z; return c === "DE_LU" ? ["DE", "LU"] : [c]; }, plantsOf = (z) => (st.plants || []).filter((p) => code(z).indexOf(p.c) >= 0);
    function plants() {
      const c = EU.PARENT[st.z] || st.z, h = $("h-eromuvei"), box = $("cxMap"), top = $("cxTop");
      if (!st.plants) { h.textContent = t("Erőművek 100 MW-tól", "Power plants of 100 MW or more"); return; }
      const list = plantsOf(st.z), run = list.filter((p) => p.s !== "offline"); h.textContent = t((c !== st.z ? nm(c) + " erőművei" : "Erőművek") + " 100 MW-tól: " + list.length + " telephely", "Power plants of 100 MW or more" + (c !== st.z ? " in " + nm(c) : "") + ": " + list.length + (list.length === 1 ? " site" : " sites"));
      $("cxPlants").classList.toggle("none", !list.length);
      if (!list.length) { box.innerHTML = '<p class="cx-none">' + t("Az erőműlistában ebből az országból nincs 100 MW-os vagy nagyobb erőmű.", "The plant list has no plant of 100 MW or more in this country.") + "</p>"; top.innerHTML = ""; return; }
      const own = parts(c).filter((z) => M.shapes[z]), W = box.clientWidth || 560, H = box.clientHeight || 400, vb = EU.frame(own.map((z) => M.shapes[z]), W / H), k = vb[2] / W, mx = list[0].mw, r = (p) => Math.max(2.6 * k, (W < 420 ? 13 : 17) * k * Math.sqrt(p.mw / Math.max(mx, 1000)));
      const shape = (z, cls) => '<path class="eu-z' + cls + '" d="' + (M.shapes[z] || M.ctx[z]) + '"/>';
      box.innerHTML = '<svg viewBox="' + vb.map((x) => x.toFixed(2)).join(" ") + '" role="img" aria-label="' + esc(nm(c) + t(" erőművei a térképen; a tíz legnagyobb a táblázatban is olvasható.", " power plants on the map; the ten largest are also listed in the table.")) + '"><g transform="scale(.1)">' + Object.keys(M.ctx).map((z) => shape(z, "")).join("") + Object.keys(M.shapes).map((z) => shape(z, own.indexOf(z) >= 0 ? " own" : "")).join("") + "</g>" +
        list.map((p, i) => '<circle data-i="' + i + '" cx="' + p.at[0].toFixed(2) + '" cy="' + p.at[1].toFixed(2) + '" r="' + r(p).toFixed(2) + '" style="fill:' + (p.g === "storage" ? "var(--ink2)" : "var(--f-" + p.g + ")") + '"' + (p.s === "offline" ? ' class="off"' : "") + "/>").join("") + '</svg><div class="eu-tip"></div>';
      const groups = {}; run.forEach((p) => { groups[p.g] = (groups[p.g] || 0) + p.mw; });
      $("cxKey").innerHTML = Object.keys(groups).sort((a, b) => groups[b] - groups[a]).map((g) => '<li><i style="background:' + (g === "storage" ? "var(--ink2)" : "var(--f-" + g + ")") + '"></i>' + (g === "storage" ? t("Tárolás", "Storage") : esc(fuel(g))) + "</li>").join("") + "<li>" + t("a kör területe a teljesítmény", "circle area shows capacity") + "</li>";
      const tip = box.querySelector(".eu-tip"), svg = box.querySelector("svg");
      const show = (e) => { const b = box.getBoundingClientRect(), x = vb[0] + (e.clientX - b.left) * k, y = vb[1] + (e.clientY - b.top) * k, reach = (e.pointerType === "mouse" ? 4 : 14) * k; let best = null, bd = Infinity; list.forEach((p) => { const d = Math.hypot(p.at[0] - x, p.at[1] - y) - r(p); if (d < reach && (d < bd || (best && d < 0 && p.mw < best.mw))) { bd = d; best = p; } });
        if (!best) { tip.className = "eu-tip"; return; } tip.innerHTML = "<b>" + esc(best.n) + '</b><span class="v">' + N(best.mw) + " <small>MW</small></span>" + esc(two(best.t)) + (best.s === "offline" ? t(", tartósan nem termel", ", not operating") : best.s === "reserve" ? t(", tartalékban", ", in reserve") : best.s === "starting" ? t(", üzembe helyezés alatt", ", being commissioned") : ""); tip.className = "eu-tip on";
        tip.style.left = Math.max(4, Math.min(e.clientX - b.left + 14, W - tip.offsetWidth - 4)) + "px"; tip.style.top = Math.max(4, e.clientY - b.top - tip.offsetHeight - 12) + "px"; };
      svg.addEventListener("pointermove", show); svg.addEventListener("pointerdown", show); svg.addEventListener("pointerleave", () => { tip.className = "eu-tip"; });
      top.innerHTML = '<table><thead class="sr"><tr><th>#</th><th>' + t("Erőmű", "Plant") + "</th><th>" + t("Típus", "Type") + "</th><th>MW</th></tr></thead><tbody>" + list.slice(0, 10).map((p, i) => "<tr><td>" + (i + 1) + '</td><th scope="row">' + esc(p.n) + (p.s === "offline" ? " <small>" + t("(nem termel)", "(not operating)") + "</small>" : "") + "</th><td>" + esc(two(p.t)) + "</td><td>" + MW(p.mw) + "</td></tr>").join("") + "</tbody></table>";
    }
    function table() {
      if (!$("cxTab").open || !st.v) return;
      const d = st.v.day, keys = FUELS.filter((f) => d.fuels[f]), c = (x) => (x == null ? '<td class="no">' + t("nincs", "none") + "</td>" : "<td>" + N(x) + "</td>");
      $("cxTabBody").innerHTML = d.hours.length ? '<table><thead><tr><th scope="col">' + t("Óra", "Hour") + '</th><th scope="col">' + two(NAME.load) + '</th><th scope="col">' + two(NAME.gen) + "</th>" + keys.map((f) => '<th scope="col">' + esc(fuel(f)) + "</th>").join("") + "</tr></thead><tbody>" + d.hours.map((h, k) => '<tr><th scope="row">' + brief(h) + "</th>" + c(d.load[k]) + c(d.gen[k]) + keys.map((f) => c(d.gen[k] == null ? null : d.fuels[f][k])).join("") + '</tr>').join("") + '</tbody></table><p class="hint">MW</p>' : '<p class="hint">' + no() + "</p>";
    }

    function draw() { head(); if (!st.v) return; path(); flowsLine(); numbers(); day(); cover(); plants(); table(); $("orszaglapok").setAttribute("data-ready", st.z); }
    async function pick(z, push) {
      st.z = z; if (push) { const u = new URL(root.location.href); u.searchParams.set("orszag", z); u.hash = ""; root.history.pushState({ orszag: z }, "", u); }
      if (z === "HU" && !st.hu && st.raw) { st.hu = true; const X = await get("engineer.json"); if (X) st.m = EU.addStorage(EU.model(st.raw[0], st.raw[1], X), st.S); if (st.z !== z) return; }
      st.v = st.m ? view(st.m, z) : null; draw();
    }
    const get = (f) => root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null);
    const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    function find(loose) {
      const q = plain($("cxQ").value), old = $("cxFind").querySelector(".no"); if (old) old.remove(); if (!q) return;
      const z = EU.COUNTRIES.find((c) => EU.NAMES[c].some((n) => plain(n) === q)) || (loose && EU.COUNTRIES.find((c) => EU.NAMES[c].some((n) => plain(n).indexOf(q) === 0)));
      if (z) { $("cxQ").value = ""; $("cxQ").blur(); pick(z, true); } else if (loose) { const s = doc.createElement("span"); s.className = "no"; s.setAttribute("role", "status"); s.textContent = t("Nincs ilyen ország a listában.", "No such country in the list."); $("cxFind").append(s); }
    }
    $("cxFind").addEventListener("submit", (e) => { e.preventDefault(); find(true); });
    $("cxQ").addEventListener("input", (e) => { if (e.inputType === "insertReplacementText" || !e.inputType) find(false); });
    // országra mutató hivatkozás ezen az oldalon: újratöltés nélkül vált
    doc.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest('a[href*="orszag="]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; const z = new URL(a.href, root.location.href).searchParams.get("orszag"); if (!known(z)) return; e.preventDefault(); pick(z, true); $("orszaglapok").scrollIntoView({ block: "start" }); });
    root.addEventListener("popstate", () => { if (wanted() !== st.z) pick(wanted()); });
    $("cxTab").addEventListener("toggle", table);

    head();
    Promise.all([get("countries.json"), get("europe.json")]).then((a) => { st.raw = a; st.m = EU.addStorage(EU.model(a[0], a[1], null), st.S); return pick(st.z); });
    get("storage.json").then((S) => { st.S = S; if (st.m) EU.addStorage(st.m, S); if (st.v) cover(); });
    const loadPlants = () => EU.plants().then((a) => { st.plants = a; plants(); if (st.v) cover(); }, () => { $("cxMap").innerHTML = '<p class="cx-none">' + t("Az erőműlista most nem érhető el.", "The list of power plants is not available right now.") + "</p>"; $("cxPlants").classList.add("none"); });
    doc.addEventListener("gf-language", draw);
    let w = 0; const sec = $("orszaglapok"), resize = () => { if (sec.clientWidth === w) return; w = sec.clientWidth; if (st.v) { path(); day(); plants(); } };
    if (root.ResizeObserver) new ResizeObserver(resize).observe(sec); else root.addEventListener("resize", resize);
    if (root.IntersectionObserver) {
      new IntersectionObserver((es) => $("cxPath").classList.toggle("on", es[es.length - 1].isIntersecting), { threshold: 0.05 }).observe($("cxPath"));
      const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); loadPlants(); } }, { rootMargin: "700px" }); io.observe($("cxMap"));
    } else { $("cxPath").classList.add("on"); loadPlants(); }
  }
  return Object.assign(api, { mount });
});
