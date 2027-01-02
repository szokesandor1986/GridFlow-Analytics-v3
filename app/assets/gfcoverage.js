/* EuroPhase – lefedettségi táblázat az Adatok oldalon (E07). Országonként kilenc adatfajta: mi van meg, mi nincs, milyen friss.
   Adat: coverage.json (coverage.py, a közzététel számolja), demóban demo-coverage.json. Az állapotok jelentése a coverage.py fejlécében.
   Magyar és angol; nyelvváltáskor újrarajzol, a nyitott ország és a szűrő megmarad. Global: GFCoverage. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api; else root.GFCoverage = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  // a közös szavak és küszöbök: gfquality.js (GFQ.STATES, GFQ.LIMIT)
  const Q = root.GFQ || require("./gfquality.js").GFQ, low = (s) => Q.STATES[s].map((w) => w.toLowerCase());
  const STATES = {
    ok: low("fresh"), late: low("late"), part: low("part"), old: low("old"), none: low("none"),
    miss: ["most kimaradt", "missed this time"],
    off: ["még nem gyűjtjük", "not collected yet"], na: ["nem értelmezhető", "not applicable"]
  };
  // alakok: teli kör, fél kör, óra, homokóra, vonal, visszatérő nyíl, szaggatott kör, üres
  const SHAPE = {
    ok: '<circle class="f" cx="8" cy="8" r="6"/>', part: '<circle cx="8" cy="8" r="5.6"/><path class="f" d="M8 2.4a5.6 5.6 0 0 0 0 11.2z"/>',
    late: '<circle cx="8" cy="8" r="5.6"/><path d="M8 4.8V8l2.2 1.6"/>', old: '<path d="M4 2.6h8M4 13.4h8M5 2.6c0 3.4 6 7.4 6 10.8M11 2.6c0 3.4-6 7.4-6 10.8"/>', none: '<path d="M4 8h8"/>',
    miss: '<path d="M12.6 6.2A5 5 0 1 0 13 8.6M12.9 3v3.3H9.6"/>', off: '<circle cx="8" cy="8" r="5.4"/>', na: ""
  };
  /** Az óránkénti tényadatok állapota a közös küszöbökkel, a táblázat készültének idejéhez mérve: a coverage.py csak a 12 óránál régebbit jelöli, a három–tizenkét órásat itt választjuk le. */
  const HOURLY = { load: "gen", gen: "gen", flow: "flow" };
  function grade(D) { const now = Date.parse(D.generated_utc); D.countries.forEach((c) => Object.keys(HOURLY).forEach((k) => { const x = c.d[k]; if (x && (x.s === "ok" || x.s === "old") && /T/.test(x.l || "")) x.s = { fresh: "ok", late: "late", old: "old" }[Q.state(HOURLY[k], Date.parse(x.l) + 36e5, now)]; })); return D; }
  const STALE_MS = 6 * 36e5;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = (s) => '<svg class="cov-i ' + s + '" viewBox="0 0 16 16" aria-hidden="true">' + SHAPE[s] + "</svg>";
  const word = (s, en) => STATES[s][en ? 1 : 0];

  // óra („…T20:00Z”), hónap („2026-09”) vagy év („2019”), budapesti idő szerint
  function when(l, en) {
    const loc = en ? "en-GB" : "hu-HU";
    if (/^\d{4}$/.test(l)) return l;
    if (/^\d{4}-\d{2}$/.test(l)) return new Date(l + "-15T12:00:00Z").toLocaleDateString(loc, { year: "numeric", month: "long", timeZone: "UTC" });
    return new Date(l).toLocaleString(loc, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Budapest" });
  }

  const UNIT = { zone: ["zóna", "zones"], border: ["határ", "borders"], series: ["adatsor", "series"] };
  /** Egy cella mondata: állapot, majd az, ami az állapotot magyarázza. */
  function describe(kind, c, en) {
    const t = (hu, e) => (en ? e : hu), last = c.l ? when(c.l, en) : "", bits = [];
    if (c.s === "na") return t("Nem ismerünk ott 100 MW-os szivattyús tározót.", "We know of no pumped storage plant of 100 MW there.");
    if (c.s === "off") return t("Még nem gyűjtjük.", "Not collected yet.");
    if (c.s === "miss") return t("Ebből a frissítésből kimaradt, a következőnél újra lekérjük.", "Missed in this update; we ask for it again in the next one.");
    if (c.s === "none") {
      if (kind === "hist") return t("Nincs a tárban.", "Not in the archive.");
      if (kind === "plants") return t("A forrásban nincs 100 MW-os vagy nagyobb erőmű.", "The source lists no plant of 100 MW or more.");
      return t("A forrás most nem közöl adatot.", "The source publishes no data at the moment.");
    }
    if (kind === "plants") return c.n + t(" erőmű", c.n === 1 ? " power plant" : " power plants") + ".";
    const what = c.unit === "inv" ? t("csak az összes termelés és a nap–szél rész", "only total generation and the solar–wind share")
      : c.unit && (c.s === "part" || c.have < c.all) ? c.have + (c.all ? "/" + c.all : "") + " " + UNIT[c.unit][en ? 1 : 0] : "";
    if (what) bits.push(what);
    if (c.p !== undefined && c.p < 90) bits.push(t("az utolsó 48 óra " + c.p + " %-a van meg", c.p + "% of the last 48 hours"));
    const head = word(c.s, en), time = !last ? "" : kind === "hist" ? t(", " + last + " óta", ", since " + last) : t(", utolsó adat: ", ", latest: ") + last;
    return (head.charAt(0).toUpperCase() + head.slice(1) + (bits.length ? " (" + bits.join("; ") + ")" : "") + time + ".").replace(/\.\.$/, ".");
  }

  function rows(D, euOnly, en) {
    const k = en ? "en" : "hu";
    return D.countries.filter((c) => !euOnly || c.eu).sort((a, b) => a[k].localeCompare(b[k], k));
  }
  /** Adatfajtánként hány országnál friss az adat, és hánynál értelmezhető egyáltalán. */
  function totals(D, list) {
    const out = {};
    D.kinds.forEach((k) => { const s = list.map((c) => c.d[k.id].s); out[k.id] = { ok: s.filter((x) => x === "ok").length, of: s.filter((x) => x !== "na").length }; });
    return out;
  }

  function html(D, view, en, nowMs) {
    const t = (hu, e) => (en ? e : hu), list = rows(D, view.eu, en), sum = totals(D, list), name = en ? "en" : "hu";
    const made = Date.parse(D.generated_utc), late = nowMs - made > STALE_MS;
    const head = D.kinds.map((k) => '<th scope="col"><span>' + esc(k[name]) + " <small>" + sum[k.id].ok + "/" + sum[k.id].of + "</small></span></th>").join("");
    const body = list.map((c) => {
      const open = view.open === c.c;
      const cells = D.kinds.map((k) => { const d = c.d[k.id]; return '<td title="' + esc(k[name] + " – " + describe(k.id, d, en)) + '">' + icon(d.s) + '<span class="sr">' + word(d.s, en) + "</span></td>"; }).join("");
      const detail = open ? '<tr class="x" id="cov-' + c.c + '"><td colspan="' + (D.kinds.length + 1) + '"><dl class="cov-d">' + D.kinds.map((k) =>
        "<div>" + icon(c.d[k.id].s) + "<dt>" + esc(k[name]) + "</dt><dd>" + esc(describe(k.id, c.d[k.id], en)) + "<small>" + t("Forrás: ", "Source: ") + esc(k.source) + "</small></dd></div>").join("") + "</dl></td></tr>" : "";
      return '<tr class="r"><th scope="row"><button type="button" data-c="' + c.c + '" aria-expanded="' + open + '"' + (open ? ' aria-controls="cov-' + c.c + '"' : "") + ">" + esc(c[name]) + "</button></th>" + cells + "</tr>" + detail;
    }).join("");
    return '<div class="cov-top"><button type="button" class="themebtn" data-eu aria-pressed="' + view.eu + '">' + t("Csak EU-27", "EU-27 only") + "</button>" +
      '<ul class="cov-leg" aria-label="' + t("Jelmagyarázat", "Legend") + '">' + Object.keys(STATES).map((s) => "<li>" + (s === "na" ? t("üres: ", "blank: ") : icon(s)) + word(s, en) + "</li>").join("") + "</ul>" +
      '<p class="cov-when">' + t("Állapot: ", "As of ") + esc(when(D.generated_utc, en)) + (late && !D.demo ? t(" (régi)", " (old)") : "") + "</p></div>" +
      '<table class="cov"><caption class="sr">' + t("Országonként melyik adat van meg. Az ország nevére kattintva a részletek is megnyílnak.", "Which data we have for each country. Select a country for the details.") + "</caption>" +
      '<thead><tr><th scope="col">' + t("Ország", "Country") + " <small>" + t("friss / összes", "fresh / all") + "</small></th>" + head + "</tr></thead><tbody>" + body + "</tbody></table>";
  }

  function mount(box) {
    const demo = new URLSearchParams(root.location.search).has("demo"), view = { eu: false, open: null };
    const isEn = () => (root.GFI18n ? root.GFI18n.language === "en" : document.documentElement.lang === "en");
    let D = null;
    const draw = () => {
      if (!D) return;
      const f = document.activeElement, key = box.contains(f) ? (f.dataset.c ? '[data-c="' + f.dataset.c + '"]' : "[data-eu]") : null;
      box.innerHTML = html(D, view, isEn(), Date.now());
      if (key && box.querySelector(key)) box.querySelector(key).focus({ preventScroll: true });
    };
    box.setAttribute("data-gf-i18n-ignore", ""); box.setAttribute("data-i18n-ignore", "");
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-eu")) view.eu = !view.eu; else view.open = view.open === b.dataset.c ? null : b.dataset.c;
      draw();
    });
    document.addEventListener("gf-language", draw);
    return root.GF.getJson(demo ? "demo-coverage.json" : "coverage.json").then((d) => { D = grade(d); draw(); }).catch(() => {
      const say = () => { box.innerHTML = '<p class="nodata" role="alert">' + (isEn() ? "The coverage table is not available at the moment." : "A lefedettségi táblázat most nem érhető el.") + "</p>"; };
      say(); document.addEventListener("gf-language", say);
    });
  }

  return { mount, grade, describe, when, totals, rows, html, STATES };
});
