/* EuroPhase – Európa országai egy táblázatban (E84), két nézetben:
     latest: országonként és mutatónként a legutóbbi érvényes érték, a saját időpontjával. Az időpontok eltérnek, ezért itt soha nincs összeg.
     same:   minden érték ugyanarra az órára szól; oszloponként látszik, hány ország közölt, és az összeg csak a közlőké.
   A hiány („nincs adat”), a hibásnak ítélt közlés („hibás közlés”) és a valódi nulla („0”) mindig más. Jelzések és küszöbök: gfstate.js (STATES, LIMIT).
   Adat: a gfeuropa.js órás modellje. A számoló rész böngésző nélkül is fut (tests/test_gffriss.js). Magyar és angol. Global: GFFresh. */
(function (root, factory) { const api = factory(root); if (typeof module === "object" && module.exports) module.exports = api; root.GFFresh = api; })(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";
  const H = 36e5, num = (v) => typeof v === "number" && isFinite(v), S = () => root.GFState || (typeof require === "function" ? require("./gfstate.js") : null);
  const inv = (f) => (EU, m, z, i) => (EU.gen(m, z, i) == null ? null : EU.part(m, z, i, [f]));
  /** Egy oszlop: get az érték (null: hiány), kind a frissesség küszöbe, add: összeadható-e, zero: a közölt 0 valódi érték-e. */
  const COLS = [
    { k: "load", kind: "gen", unit: "MW", add: true, t: ["Fogyasztás", "Demand"], get: (EU, m, z, i) => S().demand(EU, m, z, i) },
    { k: "gen", kind: "gen", unit: "MW", add: true, t: ["Termelés", "Generation"], get: (EU, m, z, i) => EU.gen(m, z, i) },
    { k: "wind", kind: "gen", unit: "MW", add: true, t: ["Szél", "Wind"], get: inv("wind") },
    { k: "solar", kind: "gen", unit: "MW", add: true, t: ["Nap", "Solar"], get: inv("solar") },
    { k: "net", kind: "flow", unit: "MW", t: ["Határáramlás egyenlege", "Net cross-border flow"], get: (EU, m, z, i) => { const b = EU.known(m, z, i); return b && b.full ? b.v : null; } },
    { k: "price", kind: "price", unit: "€/MWh", t: ["Másnapi ár", "Day-ahead price"], get: (EU, m, z, i) => price(EU, m, z, i) },
    { k: "co2", kind: "gen", unit: "g/kWh", t: ["CO₂-intenzitás", "CO₂ intensity"], est: true, get: (EU, m, z, i) => EU.co2(m, z, i) }
  ];
  /** Több árzónájú országnál csak akkor van egy ár, ha a zónáké azonos; különben a legkisebb és a legnagyobb. */
  function price(EU, m, z, i) { const own = EU.price(m, z, i); if (own != null || !EU.SPLIT[z]) return own; const a = EU.SPLIT[z].map((p) => EU.price(m, p, i)); if (!a.every(num)) return null; const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? lo : [lo, hi]; }
  const zones = (EU, z) => [z].concat(EU.SPLIT[z] || []);
  /** Hibásnak ítélt közlés: a forrás adott értéket, de az nem hihető (nappali 0 MW napenergia, pontosan 0 MW szél, egyszerre több eltűnt erőműfajta). Ez nem nulla és nem is hiány. */
  function rejected(EU, m, z, k, i) { if (k === "load" || k === "net" || k === "price") return false; return zones(EU, z).some((p) => { const o = m.odd[p]; if (!o) return false; const at = (q) => !!(o[q] && o[q][i]); return k === "solar" ? !!o.none || at("at") || at("drop") : k === "wind" ? at("wind") || at("drop") : at("at") || at("wind") || at("drop"); }); }
  /** Más forrásból pótolt óra (potlas.json, GF.fillIn). */
  function filled(EU, m, z, k, i) { return k !== "load" && k !== "net" && k !== "price" && !!m.filled && zones(EU, z).some((p) => m.filled[p] && m.filled[p].hours && m.filled[p].hours[i]); }
  const end = (m, i) => Date.parse(m.ts[i]) + H;
  /** Melyik óráig nézhető: a tényadat az utolsó közölt óráig, a másnapi ár a most érvényes óráig (a holnapi ár nem „legfrissebb érték”). */
  const limit = (m, c, now) => { let i = m.ts.length - 1; while (i >= 0 && Date.parse(m.ts[i]) > now) i--; return i; };
  /** Egy cella: { v, i, s: állapot, fill, est } vagy { v: null, s: "none"|"bad", last: az utolsó érvényes óra }. i: kötött óra (same) vagy null (latest). */
  function cell(EU, m, z, c, i, now) {
    const top = limit(m, c, now); let j = i == null ? top : i; if (i == null) while (j >= 0 && c.get(EU, m, z, j) == null) j--;
    const v = j >= 0 ? c.get(EU, m, z, j) : null;
    if (v == null) { let last = top; while (last >= 0 && c.get(EU, m, z, last) == null) last--; return { v: null, s: i != null && rejected(EU, m, z, c.k, i) ? "bad" : "none", last }; }
    return { v, i: j, s: S().state(c.kind, end(m, j), now), fill: filled(EU, m, z, c.k, j), est: !!c.est, newer: i == null && j < top && rejected(EU, m, z, c.k, top) };
  }
  /** Az összevetés órája: a modell „most”-ja, vagyis a legutóbbi óra, amelyre a szokásos termelés legalább 90 %-a megérkezett (gfeuropa.js latest). */
  function table(EU, m, view, now, hour) {
    const at = view === "same" ? (hour == null ? m.now : hour) : null, rows = EU.COUNTRIES.map((z) => ({ z, c: COLS.map((c) => cell(EU, m, z, c, at, now)) }));
    const live = rows.filter((r) => r.c.some((c) => c.v != null || c.last >= 0)), off = rows.filter((r) => live.indexOf(r) < 0).map((r) => r.z), out = { view, i: at, rows: live, off, all: rows.length };
    if (at != null) out.foot = COLS.map((c, k) => {
      const got = live.filter((r) => r.c[k].v != null), usual = (z) => { let s = 0, n = 0; for (let i = Math.max(0, at - 167); i <= at; i++) { const v = c.get(EU, m, z, i); if (num(v)) { s += Math.abs(v); n++; } } return n ? s / n : 0; };
      // súly: összeadhatónál a saját szokásos érték, másnál az ország szokásos nagysága; aki egész héten nem közölt, azt a láblécben név szerint írjuk ki
      const W = (z) => (c.add ? usual(z) : EU.usual(m, z)), all = live.reduce((s, r) => s + W(r.z), 0), have = got.reduce((s, r) => s + W(r.z), 0), cov = all > 0 ? have / all : 0;
      return { n: got.length, cov, s: !got.length ? "none" : cov < 0.9 ? "part" : S().state(c.kind, end(m, at), now), sum: c.add && got.length ? got.reduce((s, r) => s + r.c[k].v, 0) : null, fill: got.some((r) => r.c[k].fill) };
    });
    return out;
  }

  // ================================================================ felület
  function mount(host, o) {
    const EU = o.EU, doc = host.ownerDocument, GF = root.GF, ST = S().STATES, LIM = S().LIMIT, en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), two = (a) => a[en() ? 1 : 0], esc = GF.esc, N = (v, d) => EU.nf(v, d || 0, en());
    const st = { m: null, view: new URLSearchParams(root.location.search).get("nezet") === "azonos" ? "same" : "latest", by: null, at: null }, now = () => (o.demo && st.m ? end(st.m, st.m.now) : Date.now());
    const day = (ms) => new Date(ms).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "short", day: "numeric", timeZone: "Europe/Budapest" }), iso = (ms) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Europe/Budapest" });
    const slot = (i, full) => { const a = Date.parse(st.m.ts[i]); if (!full && iso(a) !== iso(now())) return day(a); return (full ? day(a) + " " : "") + EU.clock(a).slice(0, 2) + "–" + EU.clock(a + H).slice(0, 2) + (full ? t(" óra", " h") : "") };
    const word = (s) => (s === "bad" ? t("Hibás közlés", "Rejected value") : two(ST[s])), chip = (s) => '<i class="rs-st ' + s + '" title="' + word(s) + '"></i>';
    const val = (c, v) => (Array.isArray(v) ? N(v[0]) + "–" + N(v[1]) : c.k === "net" ? (Math.abs(v) < 0.5 ? "0" : (v > 0 ? "+" : "−") + N(Math.abs(v))) : N(v));
    function td(c, q) {
      if (q.v == null) { const was = q.last >= 0 ? t("utoljára ", "last: ") + slot(q.last) : t("egész héten nincs", "none all week"); return '<td class="no ' + q.s + '" title="' + esc(word(q.s) + ", " + was) + '"><span>' + (q.s === "bad" ? t("hibás közlés", "rejected") : t("nincs adat", "no data")) + "</span>" + "</td>"; }
      const tip = [word(q.s), slot(q.i, true), q.fill ? word("fill") : "", q.est ? word("est") : ""].filter(Boolean).join(", ");
      return '<td title="' + esc(tip) + '"><b>' + val(c, q.v) + "</b>" + (q.fill ? '<sup aria-label="' + word("fill") + '">P</sup>' : "") + (st.view === "latest" ? '<small class="' + q.s + '">' + chip(q.s) + '<span class="vh">' + word(q.s) + ", </span>" + slot(q.i) + "</small>" : "") + "</td>";
    }
    /** A léptetés határai: az elmúlt 24 óra, illetve a legutóbbi óra, amelyre legalább egy ország termelést közölt. */
    const top = () => { let i = limit(st.m, null, now()); while (i > st.m.now && !EU.COUNTRIES.some((z) => EU.gen(st.m, z, i) != null)) i--; return Math.max(i, st.m.now); }, first = () => Math.max(0, st.m.now - 23);
    const key = (q) => (q.v == null ? -Infinity : Array.isArray(q.v) ? q.v[1] : q.v);
    function draw() {
      const m = st.m; if (!m) { host.innerHTML = '<p class="nodata">' + t("Most nincs friss európai adat.", "No recent European data at the moment.") + "</p>"; host.dataset.ready = "0"; return; }
      const T = table(EU, m, st.view, now(), st.at), same = st.view === "same", rows = T.rows.slice().sort((a, b) => (st.by == null ? 0 : key(b.c[st.by]) - key(a.c[st.by])) || EU.name(a.z, en()).localeCompare(EU.name(b.z, en()), en() ? "en" : "hu"));
      const names = (L) => L.map((z) => EU.name(z, en())).join(", "), src = EU.source(m, null, en(), same ? T.i : null, same ? T.i : null, true).trim(), box = host.querySelector(".fr-t"), left = box ? box.scrollLeft : 0, down = box ? box.scrollTop : 0;
      const lead = same ? t("Minden érték ugyanarra az órára szól: <b>" + slot(T.i, true) + "</b>. Ezek egymással összevethetők. Az összeg csak a közlő országoké." + (T.i === m.now ? " Ez a legutóbbi óra, amelyre a szokásos termelés legalább 90 %-a megérkezett." : ""), "Every value is for the same hour: <b>" + slot(T.i, true) + "</b>, so they can be compared. The totals include only the countries that reported." + (T.i === m.now ? " This is the latest hour with at least 90% of usual generation reported." : ""))
        : t("Minden mezőben a legutóbbi érvényes érték áll, <b>a saját időpontjával</b>. Az időpontok eltérnek, ezért ebben a nézetben nincs európai összeg.", "Each cell shows the latest valid value <b>with its own time</b>. The times differ, so this view has no European total.");
      host.innerHTML = '<div class="fr-h"><div class="gf-sg" role="group" aria-label="' + t("Nézet", "View") + '">' + [["latest", t("Legfrissebb elérhető értékek", "Latest available values")], ["same", t("Összehasonlítható állapot", "Comparable state")]].map((x) => '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (x[0] === st.view) + '">' + x[1] + "</button>").join("") + "</div>" + (same ? '<div class="fr-s" role="group" aria-label="' + t("Óra", "Hour") + '"><button type="button" data-step="-1" aria-label="' + t("Egy órával korábban", "One hour earlier") + '"' + (T.i <= first() ? " disabled" : "") + '>‹</button><b aria-live="polite">' + slot(T.i, true) + '</b><button type="button" data-step="1" aria-label="' + t("Egy órával később", "One hour later") + '"' + (T.i >= top() ? " disabled" : "") + ">›</button></div>" : "") + "<p>" + lead + "</p></div>" +
        '<div class="fr-t" tabindex="0" role="region" aria-label="' + t("Európa országai, görgethető táblázat", "European countries, scrollable table") + '"><table><thead><tr><th scope="col"><button type="button" data-by="" aria-pressed="' + (st.by == null) + '">' + t("Ország", "Country") + "</button></th>" + COLS.map((c, k) => '<th scope="col"><button type="button" data-by="' + k + '" aria-pressed="' + (st.by === k) + '" title="' + t("Rendezés e szerint", "Sort by this") + '">' + two(c.t) + "</button><small>" + c.unit + (c.est ? ", " + word("est").toLowerCase() : "") + "</small></th>").join("") + "</tr></thead><tbody>" +
        rows.map((r) => '<tr data-z="' + r.z + '"><th scope="row"><a href="' + esc(GF.carry("orszagok.html?orszag=" + r.z, root.location.search.replace(/[?&](orszag|nezet)=[^&]*/g, ""))) + '">' + EU.name(r.z, en()) + "</a></th>" + r.c.map((q, k) => td(COLS[k], q)).join("") + "</tr>").join("") + "</tbody>" +
        (same ? '<tfoot><tr><th scope="row">' + t("A közlők összege", "Total of those reporting") + "</th>" + T.foot.map((f) => "<td>" + (f.sum == null ? "–" : "<b>" + N(f.sum) + "</b>") + "</td>").join("") + '</tr><tr><th scope="row">' + t("Lefedettség", "Coverage") + "</th>" + T.foot.map((f) => "<td>" + f.n + "/" + T.all + t(" ország", " countries") + "<small class=\"" + f.s + '">' + chip(f.s) + word(f.s) + "</small></td>").join("") + "</tr></tfoot>" : "") + "</table></div>" +
        '<p class="fr-n">' + (T.off.length ? t("Az elmúlt héten egyik mutatót sem közölte: ", "Reported none of these in the past week: ") + names(T.off) + ". " : "") + t("Határáramlás: a + behozatal, a − kivitel; csak akkor áll érték, ha az ország minden határáról van mérés. A 0 közölt nulla, a „nincs adat” hiány, a „hibás közlés” olyan érték, amelyet a forrás megadott, de nem hihető.", "Cross-border flow: + is import, − is export; a value appears only when every border of the country has a measurement. 0 is a reported zero, “no data” means missing, and “rejected” is a value the source gave but that is not credible.") + (src ? " <b>P</b>: " + word("fill").toLowerCase() + ". " + src : "") + "</p>" +
        '<details class="mod-fold"><summary>' + t("Mit jelentenek a jelzések?", "What do the labels mean?") + "</summary>" + legend() + "</details>";
      const nb = host.querySelector(".fr-t"), f2 = nb.querySelector("tfoot tr:last-child"); nb.scrollLeft = left; nb.scrollTop = down; if (f2) nb.style.setProperty("--fr-f", f2.offsetHeight + "px"); host.dataset.ready = "1"; host.dataset.view = st.view;
    }
    /** A küszöbök forrásonként, ugyanabból a táblából (GFState.LIMIT), amelyből a jelzés készül. */
    function legend() {
      const K = [["freq", t("Frekvencia", "Frequency"), t("percenként", "every minute")], ["gen", t("Termelés, fogyasztás, CO₂", "Generation, demand, CO₂"), t("óránként, néhány óra késéssel", "hourly, a few hours late")], ["flow", t("Határáramlás", "Cross-border flow"), t("óránként, később, mint a termelés", "hourly, later than generation")], ["price", t("Másnapi ár", "Day-ahead price"), t("naponta, előre a következő napra", "daily, for the day ahead")], ["gas", t("Gáztárolók", "Gas storage"), t("naponta egyszer", "once a day")]], h = (x) => (x >= 48 ? x / 24 + t(" napig", " days") : x === 0 ? t("az érvényes óra végéig", "the end of the current hour") : x + t(" óráig", x === 1 ? " hour" : " hours"));
      return '<div class="fr-l"><ul>' + [["fresh", t("a forrás szokásos ritmusán belül", "within the source’s usual rhythm")], ["late", t("a szokásosnál később jön, de még használható", "later than usual but still usable")], ["part", t("a közlők a szokásos mennyiség 90 %-ánál kevesebbet adnak", "those reporting cover less than 90% of the usual amount")], ["old", t("túl régi ahhoz, hogy a mostani állapotot mutassa", "too old to describe the present state")], ["none", t("nem érkezett érték; ez nem nulla", "no value received; this is not zero")], ["est", t("számítás feltevésekkel, nem mérés", "calculated with assumptions, not measured")], ["fill", t("az elsődleges forrásból hiányzik, más nyilvános forrásból való", "missing from the primary source, taken from another public source")]].map((x) => "<li>" + chip(x[0]) + "<b>" + word(x[0]) + "</b> " + x[1] + "</li>").join("") +
        '</ul><table><thead><tr><th scope="col">' + [t("Adat", "Data"), t("Mikor jön", "When it arrives"), t("Friss", "Fresh"), t("Késleltetett", "Delayed")].join('</th><th scope="col">') + "</th></tr></thead><tbody>" + K.map((r) => '<tr><th scope="row">' + r[1] + "</th><td>" + r[2] + "</td><td>" + h(LIM[r[0]][0]) + "</td><td>" + h(LIM[r[0]][1]) + "</td></tr>").join("") + "</tbody></table></div><p>" + t("Az idő az adat időszakának végétől számít. Ami a késleltetett határnál is régebbi, az elavult.", "Time counts from the end of the period the data describes. Anything older than the delayed limit is outdated.") + "</p>";
    }
    host.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v],button[data-by],button[data-step]"); if (!b) return;
      if (b.dataset.step) { st.at = Math.max(first(), Math.min(top(), (st.at == null ? st.m.now : st.at) + +b.dataset.step)); draw(); const n = host.querySelector('[data-step="' + b.dataset.step + '"]'); (n.disabled ? host.querySelector("[data-step]:not([disabled])") : n).focus({ preventScroll: true }); return; }
      const q = b.dataset.v != null ? '[data-v="' + b.dataset.v + '"]' : '[data-by="' + b.dataset.by + '"]';
      if (b.dataset.v != null) { st.view = b.dataset.v; const u = new URLSearchParams(root.location.search); if (st.view === "same") u.set("nezet", "azonos"); else u.delete("nezet"); const s = u.toString(); root.history.replaceState(root.history.state, "", root.location.pathname + (s ? "?" + s : "") + root.location.hash); } else st.by = b.dataset.by === "" ? null : +b.dataset.by;
      draw(); host.querySelector(q).focus({ preventScroll: true });
    });
    doc.addEventListener("gf-language", () => { if (host.dataset.ready) draw(); });
    return { st, model: (m) => { st.m = m && m.now >= 0 ? m : null; draw(); } };
  }
  const doc = root.document; if (doc && doc.getElementById) {
    const go = () => { const h = doc.getElementById("frHost"); if (!h || !root.GFEuropa) return; const demo = new URLSearchParams(root.location.search).has("demo"), get = (f) => root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null), v = mount(h, { EU: root.GFEuropa, demo });
      Promise.all([get("countries.json"), get("europe.json"), get("engineer.json")]).then((a) => v.model(a[0] || a[1] || a[2] ? root.GFEuropa.model(a[0], a[1], a[2]) : null)); };
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", go); else go();
  }
  return { COLS, cell, table, rejected, filled, mount };
});
