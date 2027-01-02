/* EuroPhase – a nyitótérkép jobb oldali panelje (E83): a választott réteghez, országhoz vagy vezetékhez tartozó számok.
   Az eleje felület nélkül is fut (tests/test_gfeupanel.js). Minden érték a betöltött fájlokból jön; ami nincs meg, ott „nincs adat” áll, nem nulla. */
(function (root, factory) { const api = factory(root); if (typeof module === "object" && module.exports) module.exports = api; root.GFEuPanel = api; })(typeof window === "undefined" ? globalThis : window, function (root) {
  "use strict";
  const num = (v) => typeof v === "number" && isFinite(v);
  const FUELS = ["nuclear", "hydro", "wind", "solar", "bio", "gas", "coal", "other"], GREEN = ["hydro", "wind", "solar", "bio"];
  const NAME = { nuclear: ["Atom", "Nuclear"], hydro: ["Víz", "Hydro"], wind: ["Szél", "Wind"], solar: ["Nap", "Solar"], bio: ["Biomassza", "Biomass"], gas: ["Földgáz", "Gas"], coal: ["Szén", "Coal"], other: ["Egyéb", "Other"], storage: ["Akkumulátor, levegő", "Battery, air"] };
  const PLANT = Object.assign({}, NAME, { gas: ["Gáz és olaj", "Gas and oil"], hydro: ["Víz, szivattyús is", "Hydro incl. pumped"] });

  // ================================================================ számok
  /** Erőművek: darab, ismert teljesítmény, megoszlás, legnagyobbak, országok száma; stop: a tartósan álló erőművek teljesítménye. c: csak egy ország (DE és LU együtt). */
  const home = (p) => (p.c === "DE" || p.c === "LU" ? "DE_LU" : p.c);
  function plants(list, c) {
    const L = c ? list.filter((p) => home(p) === c) : list, by = {}, sum = (a) => a.reduce((s, p) => s + p.mw, 0); L.forEach((p) => { by[p.g] = (by[p.g] || 0) + p.mw; });
    return { n: L.length, mw: sum(L), by: Object.keys(by).map((g) => ({ g, k: L.find((p) => p.g === g).k, mw: by[g] })).sort((a, b) => b.mw - a.mw), top: L.slice().sort((a, b) => b.mw - a.mw).slice(0, 3), countries: new Set(L.map(home)).size, stop: sum(L.filter((p) => p.s === "offline")) };
  }
  /** Termelés összetétele egy országra, vagy z nélkül a közlők összegére: [{ f, mw }], a megújulók aránya. Akinek egy forrása hiányzik, annak az egész órája hiányzik: kimarad, nem nulla. */
  function mix(EU, m, i, z) {
    const Z = z ? [z] : EU.COUNTRIES.filter((c) => EU.gen(m, c, i) != null), out = {}; let all = 0;
    Z.forEach((c) => FUELS.forEach((f) => { const v = EU.part(m, c, i, [f]); if (v == null) return; out[f] = (out[f] || 0) + Math.max(0, v); all += Math.max(0, v); }));
    const rows = FUELS.filter((f) => out[f] > 0).map((f) => ({ f, mw: out[f] })).sort((a, b) => b.mw - a.mw);
    return all > 0 ? { rows, all, green: 100 * GREEN.reduce((s, f) => s + (out[f] || 0), 0) / all, n: Z.length } : null;
  }
  const has = (m, EU, c, f) => (m.g[c] ? [c] : EU.SPLIT[c] || []).some((q) => m.g[q] && m.g[q][f] && m.g[q][f].some((v) => v > 0));
  /** Sorrend egy mutatóból: { all: [{ z, v }] növekvő sorrendben }. */
  function rank(Z, f) { return Z.map((z) => ({ z, v: f(z) })).filter((x) => num(x.v)).sort((a, b) => a.v - b.v); }
  const bidding = (EU, m) => Object.keys(m.price).filter((z) => EU.NAMES[z] && !EU.SPLIT[z]);
  function prices(EU, m, i) { const all = rank(bidding(EU, m), (z) => EU.price(m, z, i)); return all.length ? { all, lo: all.slice(0, 3), hi: all.slice(-3).reverse(), gap: all[all.length - 1].v - all[0].v, neg: all.filter((x) => x.v < 0) } : null; }
  /** Nettó kivitel és behozatal, országonként, csak ahol minden határ adata megvan. */
  function trade(EU, m, i) { const all = rank(EU.COUNTRIES, (z) => { return EU.balance(m, z, i); }); return { out: all.filter((x) => x.v < 0).slice(0, 3).map((x) => ({ z: x.z, v: -x.v })), into: all.filter((x) => x.v > 0).slice(-3).reverse(), n: all.length }; }
  /** Egy határ órái a betöltött két napból; pozitív az a → b irány. */
  function link(m, key) { const p = m.flows.find((q) => q.key === key); if (!p) return null; const from = Math.max(0, m.flowFrom), v = []; for (let i = from; i <= m.flowNow; i++) v.push({ i, v: num(p.mw[i]) ? p.mw[i] : null }); return v.some((x) => x.v != null) ? { a: p.a, b: p.b, v } : null; }
  /** A mai (budapesti) nap árai egy zónára: a másnapi piac a teljes napra megadja. */
  function today(EU, m, z, i) { const d = (k) => new Date(m.ts[k]).toLocaleDateString("en-CA", { timeZone: "Europe/Budapest" }), at = d(i), v = []; m.ts.forEach((_, k) => { if (d(k) === at) v.push({ i: k, v: EU.price(m, z, k) }); }); const ok = v.filter((x) => num(x.v)); return ok.length < 2 ? null : { v, lo: ok.reduce((a, b) => (b.v < a.v ? b : a)), hi: ok.reduce((a, b) => (b.v > a.v ? b : a)) }; }
  /** Szél- vagy naperőművek kihasználtsága: csak azok, akiknek a termelése és az ismert kapacitása is megvan. cap: gfeucap.js, hu: a magyar kapacitás. */
  function use(EU, m, i, f, cap, hu) { let g = 0, c = 0, n = 0; EU.COUNTRIES.forEach((z) => { const k = z === "HU" && hu && num(hu[f]) ? hu[f] : cap && cap.data[z] && cap.data[z][f] && cap.data[z][f][0], v = EU.part(m, z, i, [f]); if (!(k > 0) || v == null || !has(m, EU, z, f)) return; g += v; c += k; n++; }); return c > 0 ? { pct: 100 * g / c, n, g, c } : null; }
  /** A hálózat rajza: szintenként a nyomvonalak hossza km-ben (a vetületből visszaszámolva). */
  let kmMemo = null;
  function km(EU, G) {
    if (kmMemo) return kmMemo; const R = Math.PI / 180, far = (a, b) => { const h = Math.pow(Math.sin((b[0] - a[0]) * R / 2), 2) + Math.cos(a[0] * R) * Math.cos(b[0] * R) * Math.pow(Math.sin((b[1] - a[1]) * R / 2), 2); return 12742 * Math.asin(Math.sqrt(h)); }, out = {};
    G.levels.forEach((l) => l.d.split("M").slice(1).forEach((q) => { const v = q.match(/-?\d+/g).map(Number); let x = v[0], y = v[1], a = EU.unproject(x / 10, y / 10); for (let j = 2; j < v.length; j += 2) { x += v[j]; y += v[j + 1]; const b = EU.unproject(x / 10, y / 10); out[l.k] = (out[l.k] || 0) + far(a, b); a = b; } }));
    return (kmMemo = out);
  }

  // ================================================================ felület
  /** c: { EU, layer, m, i, z (kijelölt ország), wire, key (kijelölt határ), list (erőművek), net, off, cap, hu, en, gone, esc, href(z) } → HTML */
  function html(c) {
    const { EU, layer, m, z, esc } = c, en = c.en, t = (hu, e) => (en ? e : hu), two = (a) => a[en ? 1 : 0], N = (v, d) => EU.nf(v, d, en), nm = (q) => esc(EU.name(EU.short(q), en)), i = c.i, ok = m && i >= 0;
    const eur = (v) => N(v, Math.abs(v) < 9.95 ? 1 : 0), gw = (mw) => N(mw / 1000, Math.abs(mw) < 9950 ? 1 : 0), at = (k) => EU.clock(m.ts[k]), span = (k) => at(k) + "–" + EU.clock(new Date(Date.parse(m.ts[k]) + 36e5).toISOString());
    const no = '<span class="no">' + t("nincs adat", "no data") + "</span>";
    const head = (title, sub, back) => '<div class="pn-h">' + (back ? '<button type="button" class="pn-back" data-back>← ' + t("Európa", "Europe") + "</button>" : "") + "<h2>" + title + "</h2>" + (sub ? "<p>" + sub + "</p>" : "") + "</div>";
    const big = (a) => '<dl class="pn-k">' + a.map((x) => '<div class="eu-num' + (x[1] == null ? " no" : "") + '"><dt>' + x[0] + "</dt><dd>" + (x[1] == null ? t("nincs adat", "no data") : x[1] + (x[2] ? " <small>" + x[2] + "</small>" : "")) + "</dd></div>").join("") + "</dl>";
    const rows = (title, a, cls) => (a.length ? '<div class="pn-b' + (cls ? " " + cls : "") + '"><h3>' + title + "</h3><ol>" + a.map((x) => "<li" + (x[3] ? ' style="--w:' + x[3].toFixed(1) + "%;--c:" + x[4] + '"' : "") + "><span>" + x[0] + "</span>" + (x[3] ? "<i></i>" : "") + "<b>" + x[1] + (x[2] ? " <small>" + x[2] + "</small>" : "") + "</b></li>").join("") + "</ol></div>" : "");
    const note = (s) => (s ? '<p class="pn-n">' + s + "</p>" : "");
    const bars = (title, M, unit) => { const top = M.rows[0].mw; return rows(title, M.rows.slice(0, 6).map((r) => [two(NAME[r.f]), unit === "%" ? N(100 * r.mw / M.all, 0) : gw(r.mw), unit, Math.max(1, 100 * r.mw / top), "var(--f-" + r.f + ")"]), "bar"); };
    /** Kis idősor: a görbe alatt az első és az utolsó óra; a hiányzó óra szakadás. mid: nullavonal. */
    function trace(title, v, unit, d, mark) {
      const a = v.filter((x) => num(x.v)); if (a.length < 2) return ""; const W = 200, H = 46, lo = Math.min(...a.map((x) => x.v)), hi = Math.max(...a.map((x) => x.v)), zero = lo < 0 && hi > 0, lo2 = zero ? lo : Math.min(lo, lo >= 0 && lo < 0.35 * hi ? 0 : lo), R = hi - lo2 || 1, X = (j) => (W * j / (v.length - 1)).toFixed(1), Y = (q) => (3 + (H - 6) * (1 - (q - lo2) / R)).toFixed(1); let p = "", on = false;
      v.forEach((x, j) => { if (!num(x.v)) { on = false; return; } p += (on ? "L" : "M") + X(j) + " " + Y(x.v); on = true; });
      const k = mark == null ? -1 : v.findIndex((x) => x.i === mark), e = k >= 0 && num(v[k].v) ? v[k] : null;
      return '<div class="pn-b ts"><h3>' + title + '</h3><svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' + t("legkisebb ", "lowest ") + N(lo, d) + t(", legnagyobb ", ", highest ") + N(hi, d) + " " + unit + '">' + (zero ? '<path class="z" d="M0 ' + Y(0) + "H" + W + '"/>' : "") + '<path class="l" d="' + p + '"/>' + (e ? '<path class="x" d="M' + X(k) + " 0V" + H + '"/>' : "") + '</svg><p class="ax"><span>' + EU.clock(m.ts[v[0].i]) + "</span><span>" + N(lo, d) + " … " + N(hi, d) + " " + unit + "</span><span>" + EU.clock(m.ts[v[v.length - 1].i]) + "</span></p></div>";
    }
    const series = (f, from, to) => { const v = []; for (let k = Math.max(0, from); k <= to; k++) v.push({ i: k, v: f(k) }); return v; };
    const arrow = (f) => nm(f.from) + " → " + nm(f.to);
    if (c.gone) return head(t("Európa", "Europe")) + note(no);

    // ---- egy ország: a réteg mutatója elöl, alatta a többi alapadat
    if (z) {
      const g = EU.PARENT[z] || z, L = m ? EU.of(EU.gen, m, z, i) : null, P = m ? EU.partners(m, g === "IT" ? "IT_NORD" : g, i) : null, zs = (EU.SPLIT[z] || [z]).filter((q) => m && m.price[q]), co = ok ? EU.of(EU.co2, m, z, i) : null, cost = (k) => { const a = zs.map((q) => EU.price(m, q, k)).filter(num); return !a.length ? null : Math.min(...a) === Math.max(...a) ? eur(a[0]) : eur(Math.min(...a)) + "–" + eur(Math.max(...a)); };
      const price = ok ? cost(i) : null, title = head(esc(EU.name(z, en)), layer === "plants" ? t("100 MW-tól", "100 MW or more") : ok && layer !== "grid" ? span(i) + t(" óra", "") : "", true);
      // a többi alapadat: az árnál, amely a mostani óráig ismert, a termelés legutóbbi órája áll mellette, a saját idejével
      const facts = (k) => { const G = EU.of(EU.gen, m, z, k), D = load(EU, m, g, k), B = EU.balance(m, g, k), S = EU.of(EU.share, m, z, k), O = EU.of(EU.co2, m, z, k); return [["gen", t("Termelés", "Generation"), G == null ? null : gw(G), "GW"], ["load", t("Fogyasztás", "Demand"), D == null ? null : gw(D), "GW"], ["flow", B != null && B < 0 ? t("Nettó kivitel", "Net export") : t("Nettó behozatal", "Net import"), B == null ? null : gw(Math.abs(B)), "GW"], ["price", t("Másnapi ár", "Day-ahead price"), cost(k), "€/MWh"], ["share", t("Nap és szél", "Solar and wind"), S == null ? null : N(S), "%"], ["co2", t("CO₂, becslés", "CO₂, estimate"), O == null ? null : N(O), "g/kWh"]]; };
      const base = (skip) => { if (!ok) return ""; const k = Math.min(i, m.now), same = k === i && layer !== "plants" && layer !== "grid"; return rows(same ? t("Ugyanez az óra", "The same hour") : t("A legutóbbi közös óra, ", "Latest common hour, ") + span(k), facts(k).filter((f) => skip.indexOf(f[0]) < 0).map((f) => [f[1], f[2] == null ? no : f[2], f[2] == null ? "" : f[3]])); };
      const go = '<p class="pn-go"><a data-gf-nocap href="' + c.href(g) + '">' + t("Az ország részletesen", "Country in detail") + " →</a></p>";
      if (layer === "plants" && c.list) { const Q = plants(c.list, g); return title + big([[t("Erőmű", "Plants"), N(Q.n)], [t("Ismert kapacitás", "Known capacity"), Q.n ? gw(Q.mw) : null, "GW"]]) + (Q.n ? rows(t("Megoszlás", "By type"), Q.by.slice(0, 5).map((r) => [two(PLANT[r.g]), gw(r.mw), "GW", Math.max(1, 100 * r.mw / Q.by[0].mw), "var(--f-" + { n: "nuclear", f: "gas", r: "wind" }[r.k] + ")"]), "bar") + rows(t("Legnagyobbak", "Largest"), Q.top.map((p) => [esc(p.n), N(p.mw), "MW"])) : "") + go; }
      if (!ok) return title + note(no) + go;
      if (layer === "flow") return title + big([facts(i)[2].slice(1)]) + (P ? rows(t("Behozatal", "Imports from"), P.in.map((x) => [nm(x.z), N(x.mw), "MW"]), "in") + rows(t("Kivitel", "Exports to"), P.out.map((x) => [nm(x.z), N(x.mw), "MW"]), "out") + (P.net == null ? note(t("Egy-egy határ adata hiányzik, ezért nincs összeg.", "Some borders are missing, so there is no total.")) : "") : note(no)) + go;
      if (layer === "price") { const q = zs.length === 1 ? zs[0] : EU.PARENT[z] ? z : null, D = q ? today(EU, m, q, i) : null; return title + big([[t("Másnapi ár", "Day-ahead price"), price, "€/MWh"]]) + (D ? trace(t("A nap árai", "Prices of the day"), D.v, "€/MWh", 0, i) + rows("", [[t("Legolcsóbb óra, ", "Cheapest hour, ") + at(D.lo.i), eur(D.lo.v), "€/MWh"], [t("Legdrágább óra, ", "Dearest hour, ") + at(D.hi.i), eur(D.hi.v), "€/MWh"]]) : "") + (zs.length > 1 ? rows(t("Árzónák", "Bidding zones"), rank(zs, (s) => EU.price(m, s, i)).map((x) => [nm(x.z), eur(x.v), "€/MWh"])) : "") + base(["price"]) + go; }
      const M = mix(EU, m, i, EU.gen(m, z, i) == null && EU.PARENT[z] ? g : z), F = (fn) => series((k) => EU.of(fn, m, z, k), i - 23, i);
      if (layer === "gen") return title + big([[t("Termelés", "Generation"), L == null ? null : gw(L), "GW"], [t("Megújuló", "Renewable"), M ? N(M.green) : null, "%"]]) + (M ? bars(t("Összetétel", "Mix"), M, "%") : "") + trace(t("Az elmúlt 24 óra, GW", "Past 24 hours, GW"), F(EU.gen).map((x) => ({ i: x.i, v: x.v == null ? null : x.v / 1000 })), "GW", 1) + base(["gen", "co2"]) + go;
      if (layer === "co2") { const A = rank(EU.COUNTRIES, (q) => EU.co2(m, q, i)), k = A.findIndex((x) => x.z === g); return title + big([[t("CO₂-intenzitás, becslés", "CO₂ intensity, estimate"), co == null ? null : N(co), "g/kWh"]]) + (k >= 0 ? note(t("A legtisztábbtól számítva a ", "Number ") + (k + 1) + t(". a " + A.length + " ország közül.", " of " + A.length + " countries, cleanest first.")) : "") + (M ? bars(t("Összetétel", "Mix"), M, "%") : "") + trace(t("Az elmúlt 24 óra, g/kWh", "Past 24 hours, g/kWh"), F(EU.co2), "g/kWh", 0) + base(["gen", "co2", "share"]) + go; }
      return title + base([]) + go;
    }

    // ---- Európa
    if (layer === "plants") {
      if (!c.list) return head(t("Erőművek", "Power plants"), "&nbsp;"); const Q = plants(c.list);
      return head(t("Erőművek", "Power plants"), t("100 MW-tól", "100 MW or more")) + big([[t("Erőmű", "Plants"), N(Q.n)], [t("Ismert kapacitás", "Known capacity"), gw(Q.mw), "GW"]]) +
        rows(t("Megoszlás", "By type"), Q.by.slice(0, 6).map((r) => [two(PLANT[r.g]), gw(r.mw), "GW", Math.max(1, 100 * r.mw / Q.by[0].mw), "var(--f-" + { n: "nuclear", f: "gas", r: "wind" }[r.k] + ")"]), "bar") +
        rows(t("Legnagyobbak", "Largest"), Q.top.map((p) => [esc(p.n) + ' <abbr title="' + esc(nm(home(p))) + '">' + esc(String(home(p)).slice(0, 2)) + "</abbr>" + (p.s === "offline" ? t(" (nem termel)", " (not producing)") : ""), N(p.mw), "MW"])) +
        note(Q.countries + t(" ország, a 100 MW alattiak (a legtöbb nap- és szélpark) és a tartósan állók nélkül.", " countries, without plants below 100 MW (most solar and wind farms) or out of service."));
    }
    if (layer === "grid") {
      const KV = [["750", "500–750 kV"], ["400", "380–400 kV"], ["330", "300–330 kV"], ["220", "220 kV"], ["110", "132–150 kV"]], K = c.net && c.grid ? km(EU, c.grid) : null, W = c.wire, dc = c.net ? c.net.dc : [], top = K ? Math.max(...KV.map((x) => K[x[0]] || 0)) : 1;
      if (!K) return head(t("Átviteli hálózat", "Transmission grid"), "&nbsp;");
      const sel = W ? (W.dc ? rows(t("Kijelölt elem", "Selected element"), [[esc(W.dc.n), N(W.dc.mw), "MW"], [t("egyenáramú, ±", "direct current, ±") + N(W.dc.kv) + " kV", W.dc.km ? N(W.dc.km) : no, W.dc.km ? "km" : ""], [t("üzemben", "in service since"), W.dc.y, ""]], "sel") : rows(t("Kijelölt elem", "Selected element"), [[t("váltakozó áramú vezeték", "AC line"), W.v, "kV"]], "sel")) : "";
      return head(t("Átviteli hálózat", "Transmission grid")) + sel + rows(t("Nyomvonal a rajzon, ezer km", "Route length on the map, thousand km"), KV.filter((x) => K[x[0]]).map((x) => [x[1], N(K[x[0]] / 1000, K[x[0]] < 9950 ? 1 : 0), "", Math.max(1, 100 * K[x[0]] / top), "var(--gv-" + x[0] + ")"]), "bar") +
        rows(t("Egyenáramú összeköttetés", "DC links"), [[t("darab", "number"), N(dc.length), ""], [t("teljesítmény összesen", "total capacity"), gw(dc.reduce((s, d) => s + d.mw, 0)), "GW"]]) +
        note(t("A párhuzamos vezetékek egy nyomvonalnak számítanak. A forrásrajz az alállomások adatait nem tartalmazza." + (W ? "" : " Kattints egy vezetékre a részleteiért."), "Parallel circuits count as one route. The source drawing has no substation data." + (W ? "" : " Click a line for its details.")));
    }
    if (!ok) return head(t("Európa", "Europe")) + note(c.ready ? no : "&nbsp;");
    const sub = span(i) + t(" óra", "");
    if (layer === "flow") {
      const F = EU.flows(m, i), T = trade(EU, m, i), key = c.key && F.some((f) => f.key === c.key) ? c.key : F.length ? F[0].key : null, S = key ? link(m, key) : null, f = F.find((x) => x.key === key), turn = f && S && f.from !== S.a ? -1 : 1;
      return head(t("Áramlások", "Cross-border flows"), sub) + rows(t("Legnagyobb nettó kivitel", "Largest net exports"), T.out.map((x) => [nm(x.z), gw(x.v), "GW"]), "out") + rows(t("Legnagyobb nettó behozatal", "Largest net imports"), T.into.map((x) => [nm(x.z), gw(x.v), "GW"]), "in") +
        rows(t("Legnagyobb határáramlások", "Largest border flows"), F.slice(0, 4).map((x) => ['<button type="button" data-link="' + x.key + '" aria-pressed="' + (x.key === key) + '">' + arrow(x) + "</button>", N(x.mw), "MW"]), "lk") + (F.length ? "" : note(no)) + (S ? trace(arrow(f) + ", MW", S.v.map((x) => ({ i: x.i, v: x.v == null ? null : turn * x.v })), "MW", 0, i) : "");
    }
    if (layer === "price") {
      const P = prices(EU, m, i); if (!P) return head(t("Másnapi árak", "Day-ahead prices"), sub) + note(no);
      return head(t("Másnapi árak", "Day-ahead prices"), sub + ", " + P.all.length + t(" árzóna", " bidding zones")) + rows(t("Legdrágább, €/MWh", "Highest, €/MWh"), P.hi.map((x) => [nm(x.z), eur(x.v), ""])) + rows(t("Legolcsóbb, €/MWh", "Lowest, €/MWh"), P.lo.map((x) => [nm(x.z), eur(x.v), ""])) +
        rows("", [[t("Különbség", "Spread"), eur(P.gap), "€/MWh"], [t("Negatív árú zóna", "Zones with negative price"), N(P.neg.length), ""]]) + (P.neg.length ? note(P.neg.slice(0, 4).map((x) => nm(x.z)).join(", ") + (P.neg.length > 4 ? t(" és még ", " and ") + (P.neg.length - 4) + t("", " more") : "")) : "");
    }
    const T = EU.totals(m, i), M = mix(EU, m, i), miss = T.missing.length ? t("Nincs benne: ", "Not included: ") + esc(EU.absent(m, T, en)) + "." : "";
    // ha Európa nagyobb részének nincs adata, abból nem lesz európai szám
    if (T.gen == null) return head(layer === "co2" ? t("CO₂-intenzitás", "CO₂ intensity") : t("Termelés", "Generation"), sub) + big([[t("Európa összesen", "Europe in total"), null]]) + note(t("Most nincs elég ország friss adata.", "Too few countries have fresh data right now."));
    if (layer === "gen") {
      const top = rank(EU.COUNTRIES, (q) => EU.gen(m, q, i)).slice(-3).reverse(), U = ["wind", "solar"].map((f) => [f, c.cap ? use(EU, m, i, f, c.cap, c.hu) : null]);
      return head(t("Termelés", "Generation"), sub + ", " + T.n + t(" ország", " countries")) + big([[t("Nap és szél együtt", "Solar and wind together"), T.share == null ? null : N(T.share), "%"], [t("Megújuló", "Renewable"), M ? N(M.green) : null, "%"]]) + (M ? bars(t("Összetétel, GW", "Mix, GW"), M, "") : "") + rows(t("Legnagyobb termelők", "Largest producers"), top.map((x) => [nm(x.z), gw(x.v), "GW"])) +
        rows(t("Kihasználtság", "Utilisation"), U.filter((u) => u[1]).map((u) => [two(NAME[u[0]]) + t(", ", ", ") + u[1].n + t(" ország", " countries"), N(u[1].pct), "%"])) + note(miss);
    }
    if (layer === "co2") {
      const A = rank(EU.COUNTRIES, (q) => EU.co2(m, q, i)); let s = 0, w = 0; A.forEach((x) => { const g = EU.made(m, x.z, i); s += x.v * g; w += g; });
      return head(t("CO₂-intenzitás", "CO₂ intensity"), sub + ", " + A.length + t(" ország, becslés", " countries, estimate")) + big([[t("Termeléssel súlyozva", "Weighted by generation"), w ? N(s / w) : null, "g/kWh"]]) + rows(t("Legalacsonyabb", "Lowest"), A.slice(0, 3).map((x) => [nm(x.z), N(x.v), ""])) + rows(t("Legmagasabb", "Highest"), A.slice(-3).reverse().map((x) => [nm(x.z), N(x.v), ""])) + note(miss) +
        '<p class="pn-go"><a data-gf-nocap href="' + c.link("modszertan.html") + '">' + t("Módszertan", "Methodology") + " →</a></p>";
    }
    return "";
  }
  const load = (EU, m, z, i) => { const S = root.GFState; return S && S.demand ? S.demand(EU, m, z, i) : m.l[z] && m.l[z][i] > 0 ? m.l[z][i] : null; };
  return { html, plants, mix, prices, trade, link, today, use, km, rank };
});
