/* GridFlow – adatminőség-jelölések és mozgás (v3 vizuális nyelv).
   Tiszta függvények (Node-ban tesztelhetők) + néhány kis DOM-segéd. Külső könyvtár nincs.

   Szabályok (docs/03-ux-design.md):
   - mért = tömör · számított = 45°-os vonalkázás · becsült = pontozott · előrejelzett = szaggatott kontúr · hiányzik = megszakított görbe
   - a hiányzó adat nem nulla: a görbe megszakad, az összegben sem szerepel nullaként
   - a minőséget mindig szó is jelzi (nem csak szín vagy minta). */
(function (root) {
  "use strict";

  var Q = {
    measured:   { id: "measured",   label: "MÉRT",         word: "mért",         glyph: "■", desc: "közvetlenül mért vagy hivatalosan közölt érték" },
    calculated: { id: "calculated", label: "SZÁMÍTOTT",    word: "számított",    glyph: "▨", desc: "mért adatokból, közölt képlettel számolt érték" },
    estimated:  { id: "estimated",  label: "BECSÜLT",      word: "becsült",      glyph: "⋯", desc: "feltevésekre épülő becslés, a feltevések közölve" },
    forecast:   { id: "forecast",   label: "ELŐREJELZETT", word: "előrejelzett", glyph: "◇", desc: "még be nem következett időszakra szóló előrejelzés" },
    missing:    { id: "missing",    label: "NINCS ADAT",   word: "hiányzik",     glyph: "⌀", desc: "nincs érték – ez nem nulla" }
  };

  function describe(q) {
    var d = Q[q];
    if (!d) throw new Error("ismeretlen adatminőség: " + q);
    return d;
  }

  // Adatfrissesség egy sorban, minden modulnál ugyanazokkal a nevekkel és sorrendben: jelleg, adat ideje, a forrás közlése, letöltés, késés, lefedettség, referenciaidő.
  // o: { q: minőség; data: az adat ideje szövegként, vagy to: az utolsó közölt időszak VÉGE (ISO vagy ms); pub: mikor közölte a forrás; got: mikor töltöttük le; cov: lefedettség;
  //      brief: az adat idejét a modul címe már mondja; ref: rögzített (nem időben változó) adat referenciaideje; every: a letöltések szokásos távolsága órában; now }
  // Késés = letöltés − az adat vége, ugyanúgy, mint a GF.timeMeta-nál. Amit a forrás nem közöl, az kimarad: kitalált időpont nem kerülhet ide. Ha a letöltés a szokásosnál háromszor régebbi, a sor jelzi.
  var EN = { measured: "MEASURED", calculated: "CALCULATED", estimated: "ESTIMATED", forecast: "FORECAST", missing: "NO DATA" };
  var forms = {};   // a dátumformázó előállítása drága, a frissességi sor pedig sok helyen áll
  function form(en, o) { var k = (en ? "en" : "hu") + o.timeZone; return forms[k] || (forms[k] = new Intl.DateTimeFormat(en ? "en-GB" : "hu-HU", o)); }
  function stampOf(x, en) {
    if (/^\d{4}-\d\d-\d\d$/.test(x)) return form(en, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(x + "T12:00:00Z"));
    return form(en, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Budapest" }).format(new Date(x)).replace(",", "");
  }
  function span(h, en) { var m = Math.round(h * 60), d = Math.round(h / 24), H = Math.floor(m / 60); return h >= 48 ? d + (en ? " days" : " nap") : m < 60 ? m + (en ? " min" : " perc") : H + (en ? " h" : " óra") + (m % 60 && h < 10 ? " " + m % 60 + (en ? " min" : " perc") : ""); }
  // a gáznap vége: a következő nap 6:00 közép-európai idő szerint
  function gasEnd(day) { var a = Date.parse(day + "T00:00:00Z") + 864e5; return [4, 5].map(function (h) { return a + h * 36e5; }).filter(function (t) { return new Date(t).toLocaleString("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Budapest" }) === "06"; })[0]; }
  function fresh(o, en) {
    var t = function (hu, e) { return en ? e : hu; }, end = o.to == null ? NaN : +new Date(o.to), got = o.got ? Date.parse(/^\d{4}-\d\d-\d\d$/.test(o.got) ? o.got + "T12:00:00Z" : o.got) : NaN, now = o.now == null ? Date.now() : +new Date(o.now), R = [];
    var put = function (k, v, c) { if (v) R.push('<span' + (c ? ' class="' + c + '"' : "") + "><i>" + k + "</i> " + String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</span>"); };
    if (!o.brief) put(t("Adat:", "Data:"), o.data || (isFinite(end) ? t(stampOf(end) + "-ig", "to " + stampOf(end, true)) : ""));
    put(t("Referenciaidő:", "Reference date:"), o.ref && /^\d{4}-\d\d-\d\d$/.test(o.ref) ? stampOf(o.ref, en) : o.ref);
    put(t("A forrás közlése:", "Published:"), o.pub && stampOf(o.pub, en));
    put(t("Letöltve:", "Downloaded:"), isFinite(got) ? stampOf(o.got, en) : "");
    put(t("Késés:", "Delay:"), isFinite(end) && isFinite(got) && got >= end ? span((got - end) / 36e5, en) : "");
    put(t("Lefedettség:", "Coverage:"), o.cov);
    if (o.every && isFinite(got) && now - got > 3 * o.every * 36e5) put(t("Nem frissült:", "Not updated for:"), span((now - got) / 36e5, en), "w");
    return '<span class="gq-fresh" title="' + t("A késés a közölt időszak vége és a letöltés között eltelt idő. Az időpontok budapesti idő szerint.", "Delay is the time between the end of the reported period and our download. Times are in Budapest time.") + '">' + (o.q ? '<span class="gq gq-' + describe(o.q).id + '"><span class="sw" aria-hidden="true"></span>' + (en ? EN[o.q] : Q[o.q].label) + "</span>" : "") + R.join("") + "</span>";
  }

  // Az adat állapota, mindenhol ugyanezekkel a szavakkal (rendszerállapot-sáv, országtáblázat, lefedettség; E80, E84).
  var STATES = { fresh: ["Friss", "Fresh"], late: ["Késleltetett", "Delayed"], part: ["Hiányos", "Incomplete"], old: ["Elavult", "Outdated"], none: ["Nincs adat", "No data"], est: ["Becsült", "Estimated"], fill: ["Pótló forrásból", "Substitute source"] };
  // Mennyi idős adat még friss, illetve csak késleltetett (óra, az adat időszakának végétől). A küszöb forrásonként más, mert a közlés ritmusa is más:
  // a frekvencia percenként, a termelés és a fogyasztás órákkal később, a határáramlás még később, a gáztárolók naponta egyszer jön. A 12 óra a coverage.py LATE_H értéke.
  var LIMIT = { freq: [1, 3], gen: [3, 12], flow: [4, 24], price: [0, 2], gas: [48, 96] };
  function state(kind, end, now) { if (typeof end !== "number" || !isFinite(end)) return "none"; var h = (now - end) / 36e5, L = LIMIT[kind]; return h <= L[0] ? "fresh" : h <= L[1] ? "late" : "old"; }

  // Vonalstílus: a szaggatásmintát és a vonalvéget a kirajzoló SVG-attribútumként használja.
  // A kerek végű „0.1 4” minta pontsorozatot ad (becsült); a „7 5” hosszú szaggatás az előrejelzett.
  var LINES = {
    measured:   { dash: "",           cap: "butt",  width: 2 },
    calculated: { dash: "7 3 1.5 3",  cap: "butt",  width: 2 },
    estimated:  { dash: "0.1 4.2",    cap: "round", width: 2.4 },
    forecast:   { dash: "7 5",        cap: "butt",  width: 2 },
    missing:    null
  };
  function lineStyle(q) {
    describe(q);
    return LINES[q] ? { dash: LINES[q].dash, cap: LINES[q].cap, width: LINES[q].width } : null;
  }

  // SVG <pattern> definíciók színenként (a minták a sorozat színét használják, halvány alappal).
  // A szín CSS-érték is lehet (pl. "var(--s-gas)"), ezért style-attribútumként kerül a mintába: így a téma és a színpad váltásával együtt változik.
  function patternDefs(prefix, colors) {
    var out = "";
    Object.keys(colors).forEach(function (k) {
      var c = colors[k];
      out += '<pattern id="' + prefix + "-calculated-" + k + '" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
             '<rect width="6" height="6" style="fill:' + c + ';fill-opacity:.18"/><line x1="0" y1="0" x2="0" y2="6" style="stroke:' + c + ';stroke-width:2.2"/></pattern>';
      out += '<pattern id="' + prefix + "-estimated-" + k + '" width="6" height="6" patternUnits="userSpaceOnUse">' +
             '<rect width="6" height="6" style="fill:' + c + ';fill-opacity:.12"/><circle cx="3" cy="3" r="1.3" style="fill:' + c + '"/></pattern>';
    });
    return out;
  }

  // Területek/oszlopok kitöltése minőség szerint.
  function areaStyle(q, color, prefix, key) {
    describe(q);
    switch (q) {
      case "measured":   return { fill: color, stroke: "none", strokeWidth: 0, dash: "" };
      case "calculated": return { fill: "url(#" + prefix + "-calculated-" + key + ")", stroke: color, strokeWidth: 1, dash: "" };
      case "estimated":  return { fill: "url(#" + prefix + "-estimated-" + key + ")", stroke: color, strokeWidth: 1, dash: "1 3" };
      case "forecast":   return { fill: "none", stroke: color, strokeWidth: 1.6, dash: "5 3" };
      default:           return { fill: "none", stroke: "none", strokeWidth: 0, dash: "" };
    }
  }

  var isNum = function (v) { return typeof v === "number" && isFinite(v); };

  // Egybefüggő, érvényes értékű szakaszok [kezdő, záró] indexei; a null/undefined/NaN hiányzó adat.
  function segments(values) {
    var out = [], start = -1;
    for (var i = 0; i < values.length; i++) {
      if (isNum(values[i])) { if (start < 0) start = i; }
      else if (start >= 0) { out.push([start, i - 1]); start = -1; }
    }
    if (start >= 0) out.push([start, values.length - 1]);
    return out;
  }

  // SVG-útvonal megszakításokkal: a hiányzó pont (x vagy y nem szám) új „M” szakaszt indít, nem húz átkötő vonalat.
  function linePath(xs, ys) {
    var d = "", pen = false, n = Math.min(xs.length, ys.length);
    for (var i = 0; i < n; i++) {
      if (!isNum(xs[i]) || !isNum(ys[i])) { pen = false; continue; }
      var next = i + 1 < n && isNum(xs[i + 1]) && isNum(ys[i + 1]);
      var p = round2(xs[i]) + " " + round2(ys[i]);
      if (!pen) { d += (d ? " " : "") + "M" + p; pen = true; if (!next) d += " L" + p; }   // különálló pont: nulla hosszúságú szakasz (kerek véggel látszik)
      else d += " L" + p;
    }
    return d;
  }
  function round2(v) { return Math.round(v * 100) / 100; }

  // Elemenkénti összeg: ha bármelyik tag hiányzik, az összeg is hiányzik (nem nulla).
  function sumNullable(arrays) {
    if (!arrays.length) return [];
    var n = arrays[0].length, out = new Array(n);
    for (var i = 0; i < n; i++) {
      var s = 0, ok = true;
      for (var j = 0; j < arrays.length; j++) {
        var v = arrays[j][i];
        if (!isNum(v)) { ok = false; break; }
        s += v;
      }
      out[i] = ok ? s : null;
    }
    return out;
  }

  // Budapesti időállapot kiírása („2026-11-28 11:00 CET”): az adat UTC-ben tárolódik, a megjelenítés helyi idő, a zóna kiírva.
  function localTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    var f = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Budapest", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false, timeZoneName: "short" });
    var parts = {};
    f.formatToParts(d).forEach(function (p) { parts[p.type] = p.value; });
    var zone = (parts.timeZoneName || "").replace("GMT+1", "CET").replace("GMT+2", "CEST");
    var hh = parts.hour === "24" ? "00" : parts.hour;
    return parts.year + "-" + parts.month + "-" + parts.day + " " + hh + ":" + parts.minute + " " + zone;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }

  // Címke szövege (képernyőolvasóhoz és eszköztipphez is): „■ MÉRT · ENTSO-E · 2026-11-28 11:00 CET”.
  function label(q, source, timeText) {
    var d = describe(q), t = d.glyph + " " + d.label;
    if (source) t += " · " + source;
    if (timeText) t += " · " + timeText;
    return t;
  }

  // Címke HTML-je (a .gq osztályokat a gf.css adja). A forrás és az idő a címke mellé, külön elembe kerül.
  function chipHTML(q, source, timeText) {
    var d = describe(q);
    var h = '<span class="gq gq-' + d.id + '" title="' + esc(d.desc) + '"><span class="sw" aria-hidden="true"></span>' + esc(d.label) + "</span>";
    var extra = [];
    if (source) extra.push(esc(source));
    if (timeText) extra.push(esc(timeText));
    if (extra.length) h += '<span class="gqsrc">' + extra.join(" · ") + "</span>";
    return h;
  }

  // ---- mozgás ---------------------------------------------------------------------------------------
  function easeOutBack(t) {          // enyhe túllendülés a felfutás végén
    var c1 = 1.2, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  function reducedMotion() {
    return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  // A képernyőn kívüli elemek animációja szünetel (.offscreen); alacsony teljesítményű eszközön lassabb a folyás.
  function pauseOffscreen(scope) {
    var doc = root.document;
    if (!doc) return;
    var nav = root.navigator || {};
    if ((nav.hardwareConcurrency && nav.hardwareConcurrency <= 2) || (nav.deviceMemory && nav.deviceMemory <= 2)) doc.documentElement.classList.add("lowpower");
    var els = (scope || doc).querySelectorAll("[data-anim]");
    if (!("IntersectionObserver" in root)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle("offscreen", !e.isIntersecting); });
    }, { rootMargin: "80px" });
    for (var i = 0; i < els.length; i++) { els[i].classList.add("offscreen"); io.observe(els[i]); }
  }

  // Számfelfutás nulláról az értékig, egyszer, látható állapotban; csökkentett mozgásnál azonnali érték.
  function countUp(el, to, fmt, ms) {
    fmt = fmt || function (v) { return String(Math.round(v)); };
    if (reducedMotion() || !root.requestAnimationFrame) { el.textContent = fmt(to); return; }
    var t0 = null, dur = ms || 1700;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var t = Math.min(1, (ts - t0) / dur);
      el.textContent = fmt(to * easeOutBack(t));
      if (t < 1) root.requestAnimationFrame(step); else el.textContent = fmt(to);
    }
    root.requestAnimationFrame(step);
  }

  // ---------------------------------------------------------------- adatminőség a fejezetek élén
  // Minden fejezet fejléce alatt kis sor mondja meg, milyen minőségű adat van a fejezetben (a meglévő MÉRT / SZÁMÍTOTT / BECSÜLT / ELŐREJELZETT
  // címkékkel, lásd a Módszertan „Adatminőségi címkék” részét) és honnan jön. Egy sor = [címke-fajta, rövid szöveg].
  var SEC_DATA = {
    eromuvek: [["measured", "ENTSO-E blokkszintű termelés, a 100 MW feletti egységekről"], ["estimated", "a többi erőmű mozgása a típus átlagos kihasználtságából jön, nem saját mérés"]],
    piac: [["measured", "ENTSO-E: day-ahead zónaár és fizikai határáramlás"], ["calculated", "nettó import, rangsorok és havi trendek az ENTSO-E adatokból"]],
    europa: [["measured", "ENTSO-E: day-ahead zónaár és fizikai határáramlás"], ["calculated", "nettó import, rangsorok és havi trendek az ENTSO-E adatokból"]],
    halozat: [["measured", "közölt kiesések (ENTSO-E, HUPX)"], ["calculated", "másnapi piaci korlátok (JAO Core)"]],
    kiegyenlites: [["measured", "kiegyenlítő energia és eltérési ár (ENTSO-E)"], ["calculated", "a Stresszradar helyezése a korábbi napok között, a mért adatokból"]],
    orszagtabla: [["measured", "ENTSO-E: ár, termelés, fogyasztás és fizikai határáramlás"], ["estimated", "a CO₂-intenzitás életciklus-tényezőkkel becsült"]],
    forgotomeg: [["estimated", "a forgó tömeg becslés, a feltevések közölve"]],
    idojaras: [["forecast", "Open-Meteo modell: a jövőbeli órák előrejelzés, a múltbeliek modellértékek, nem műszeres mérés"], ["measured", "aszály és talajnedvesség: OVF mérőállomások"]],
    gaz: [["measured", "tárolók töltöttsége (GIE AGSI+, ALSI) és határponti áramlás (ENTSOG), napi adat; a hazai vezetékrendszer rajza OpenStreetMap-adat, nem hatósági térkép"]],
    elemzesek: [["calculated", "valódi adatokból számolt válaszok; az előzetes vagy végleges állapot az alapadatból öröklődik"]],
    adattar: [["measured", "ENTSO-E és Energy-Charts idősorok UTC rácson"], ["calculated", "az összesítés csak akkor érvényes, ha az elemi értékek legalább 70 %-a megvan"]]
  };
  // A sor HTML-je. chip(kind): a címke HTML-je (a böngészőben GF.q(kind, "", true)).
  function secDataHTML(id, chip) {
    var rows = SEC_DATA[id]; if (!rows) return "";
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    return rows.map(function (r) { return '<span class="sd-item">' + chip(r[0]) + '<span class="gqsrc">' + esc(r[1]) + "</span></span>"; }).join("") +
      '<a class="sd-more" href="' + (root.GF && root.GF.href ? root.GF.href("modszertan") : "#modszertan") + '">Mit jelentenek a címkék?</a>';
  }
  // A lap értelmezése közben fut (GF.early), hogy a sor ne utólag tolja le a tartalmat.
  function tagSections(doc) {
    if (!root.GF || !root.GF.q) return;
    Object.keys(SEC_DATA).forEach(function (id) {
      var sec = doc.getElementById(id), head = sec && sec.querySelector(".sec-head");
      if (!head || head.querySelector(".sec-data")) return;
      var p = doc.createElement("p"); p.className = "sec-data"; p.setAttribute("aria-label", "Az adatok minősége ebben a fejezetben");
      p.innerHTML = secDataHTML(id, function (k) { return root.GF.q(k, "", true); });
      head.appendChild(p);
    });
  }

  root.GFQ = {
    Q: Q, STATES: STATES, LIMIT: LIMIT, state: state, describe: describe, fresh: fresh, when: stampOf, gasEnd: gasEnd, lineStyle: lineStyle, patternDefs: patternDefs, areaStyle: areaStyle,
    segments: segments, linePath: linePath, sumNullable: sumNullable, localTime: localTime,
    label: label, chipHTML: chipHTML, easeOutBack: easeOutBack, easeOutCubic: easeOutCubic,
    reducedMotion: reducedMotion, pauseOffscreen: pauseOffscreen, countUp: countUp,
    SEC_DATA: SEC_DATA, secDataHTML: secDataHTML, tagSections: tagSections
  };
})(typeof window !== "undefined" ? window : this);
