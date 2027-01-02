"""Az adatvezérelt elemzés-oldalak (adatelemzesek/) előállítása. Az oldalak statikus HTML-ek, az ábrák böngészőben rajzolódnak a
history.json és a hist/ tár adatából. A szöveg és a számok az adatból számoltak; kézzel beírt statisztika nincs.
Futtatás: python scripts/build_adatelemzesek.py"""
import os, re, io

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAV = re.search(r"<noscript><nav class=\"nsnav\".*?</nav></noscript>", open(os.path.join(ROOT, "demo-elemzesek", "importfuggoseg.html"), encoding="utf-8").read(), re.S).group(0)

HEAD = """<!doctype html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>%(title)s – EuroPhase</title>
<link rel="icon" type="image/svg+xml" href="../assets/europhase-icon.svg">
<meta name="description" content="%(desc)s">
<link rel="stylesheet" href="../assets/gf.css">
<link rel="stylesheet" href="../assets/gfshare.css">
<script src="../assets/gf.js"></script>
<script src="../assets/gfquality.js"></script>
<script src="../assets/gfan.js"></script>
<script src="../assets/gfchart.js" defer></script>
<script src="../assets/gfi18n.js" defer></script>
<script src="../assets/gfshare.js" defer></script>
%(extra)s</head>
<body data-root="../" data-section="elemzesek" data-page="adatelemzesek/%(file)s">
%(nav)s
<main class="an">
<div id="banners"></div>
<header class="an-hero">
  <p class="eyebrow">Elemzés · %(topic)s</p>
  <h1>%(title)s</h1>
  <p class="an-lead">%(lead)s</p>
  <div class="an-meta" id="meta"></div>
</header>
<div class="an-key" id="keys"></div>
<div id="body"><p class="hint">Az elemzés betöltése…</p></div>
<footer class="an-src" id="src"></footer>
<p><a class="an-back" href="../magyar-elemzesek.html">← Összes elemzés</a></p>
</main>
<noscript><p style="padding:16px">Az ábrák JavaScript nélkül nem rajzolódnak ki. Az adatok a <a href="../historikus.html">Historikus adatok</a> oldalon táblázatként elérhetők.</p></noscript>
<script>
"""

COMMON = r"""
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var A = null, demo = new URLSearchParams(location.search).has("demo");
  var esc = function (t) { return GF.esc(t); }, nf = function (v, d) { return GF.nf(v, d); };
  function boot() {
    if (!window.GFAn || !window.GFChart || !window.GFQ) { setTimeout(boot, 20); return; }
    A = window.GFAn;
    A.load(demo, "../").then(function (r) {
      GF.loaded();
      GF.banners($("banners"), { demo: demo || !!(r.H && r.H.demo), generatedUtc: r.H.generated_utc, staleHours: 24 * 45, what: "a havi adatok", demoText: "A kitalált minta csak az oldal működését mutatja." });
      var show = function () { try { run(r.H, r); } catch (e) { A.nodata($("body"), T("Az elemzés most nem jeleníthető meg: ", "The analysis cannot be shown at the moment: ") + e.message); } };
      redraw(show); show();
    }, function () {
      GF.loaded();
      A.nodata($("body"), T("A havi adatfájl (history.json) most nem érhető el, ezért az elemzés nem készíthető el. Az adat a következő sikeres adatfrissítés után jelenik meg.", "The monthly data file (history.json) is not available at the moment, so the analysis cannot be produced. It will appear after the next successful data update."));
    });
  }
  function fig(id, cap) { return '<figure class="an-fig"><div class="chart" id="' + id + '"></div>' + (cap ? "<figcaption>" + esc(cap) + "</figcaption>" : "") + "</figure>"; }
  function sec(h, inner) { return '<section class="an-sec"><h2>' + esc(h) + "</h2>" + inner + "</section>"; }
  function src(list) { $("src").innerHTML = "<h2>" + esc(T("Adatforrások és módszertani korlátok", "Data sources and methodological limitations")) + "</h2><ul>" + list.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>"; }
  function keys(items) { $("keys").innerHTML = items.map(function (_, i) { return '<div class="an-keyc" id="kc' + i + '"></div>'; }).join(""); items.forEach(function (o, i) { A.key($("kc" + i), o); }); }
  function conc(list) { return '<ul class="an-conc">' + list.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>"; }
  var isEn = function () { return !!(window.GFI18n && GFI18n.language === "en"); };
  var T = function (hu, en) { return isEn() ? en : hu; };
  var per = function (k) { return isEn() ? A.monthLong(k) : k.replace("-", ". ") + "."; };
  var GEN_EN = { nuclear: "Nuclear", gas: "Natural gas", coal: "Coal and lignite", solar: "Solar", wind: "Wind", bio: "Biomass", hydro: "Hydro", other: "Other" };
  // Egyetlen figyelő az egész munkamenetben: az egyoldalas nézetben egymás után több elemzés is megnyílhat, mindig a legutóbbit rajzoljuk újra.
  function redraw(fn) { window.GFAnDraw = fn; if (window.GFAnLangWired) return; window.GFAnLangWired = true; document.addEventListener("gf-language", function () { if (window.GFAnDraw && document.getElementById("body")) window.GFAnDraw(); }); }
"""

TAIL = "\n  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();\n})();\n</script>\n</body>\n</html>\n"

# ---------------------------------------------------------------------------------------------------------- C: termelési szerkezet
C = r"""
  function run(H) {
    var through = A.through(H), G = A.GROUPS, L = isEn() ? GEN_EN : A.LABEL;
    var ms = A.closed(H).filter(function (m) { return m.y >= 2020; });
    var okm = ms.filter(function (m) { return A.genTotal(m) != null; });
    if (okm.length < 24) { A.nodata($("body"), T("A termelési szerkezethez legalább 24 lezárt hónap teljes (mind a nyolc csoportot tartalmazó) adata kell; jelenleg ", "The generation mix needs at least 24 closed months with complete data (all eight groups); there are ") + okm.length + T(" van.", ".")); return; }
    var yr = A.yearly(H, { from: 2020 }), full = yr.filter(function (r) { return r.complete; });
    var last = yr[yr.length - 1], lastFull = full[full.length - 1], firstFull = full[0];
    var lastMo = last.months.length ? +last.months[last.months.length - 1].slice(5) : 12;
    var upto = last.complete ? 12 : lastMo;
    var same = A.yearly(H, { from: 2020, upto: upto }).filter(function (r) { return r.complete; });
    A.meta($("meta"), { period: per(okm[0].k) + " – " + per(okm[okm.length - 1].k), through: through, source: T("ENTSO-E Transparency Platform (típusonkénti tény termelés), havi összesítés", "ENTSO-E Transparency Platform (actual generation by type), monthly aggregation"), kinds: ["measured", "calculated"], partialNote: last.complete ? "" : last.y + T(" még nem teljes év (", " is not a full year yet (") + last.n + T(" hónap)", " months)") });
    keys([
      { v: lastFull && lastFull.share.solar != null ? nf(lastFull.share.solar, 1) : null, u: "%", label: T("A napenergia részaránya a jelentett termelésben, ", "Share of solar in reported generation, ") + (lastFull ? lastFull.y : ""), note: firstFull && lastFull && firstFull.y !== lastFull.y ? firstFull.y + T("-ben ", ": ") + nf(firstFull.share.solar, 1) + T(" % volt (teljes évek).", " % (full years).") : "" },
      { v: lastFull && firstFull ? nf(lastFull.total, 0) : null, u: "GWh", label: T("A jelentett hazai termelés összesen, ", "Total reported domestic generation, ") + (lastFull ? lastFull.y : ""), note: firstFull && lastFull ? firstFull.y + T("-ben ", ": ") + nf(firstFull.total, 0) + " GWh." : "" }
    ]);
    var sers = G.map(function (g) { return { id: g, label: L[g], color: "var(--f-" + g + ")", values: ms.map(function (m) { return A.genTotal(m) == null ? null : m.gen[g]; }) }; });
    var body = sec(T("Hogyan alakult a termelés havonta?", "How did generation develop month by month?"),
      T("<p>Havi termelés GWh-ban, a nyolc jelentett csoport szerint. A nap termelése nyáron kiugrik, a szélé és a vízé alig látszik; az atomenergia gyakorlatilag állandó alap. Ahol egy hónap valamelyik csoportja hiányzik, ott a terület megszakad, nem nulla.</p>", "<p>Monthly generation in GWh by the eight reported groups. Solar peaks in summer, wind and hydro are barely visible, and nuclear is a practically constant base. Where any group is missing for a month the area is interrupted, not set to zero.</p>") +
      fig("cMain", T("Forrás: ENTSO-E, típusonkénti tény termelés, havi összesítés GWh-ban (átlagteljesítmény × a hónap órái). Mért adatból számított érték.", "Source: ENTSO-E, actual generation by type, monthly aggregation in GWh (average power × hours of the month). Calculated from measured data."))) +
      sec(T("Hogyan változott a szerkezet?", "How did the mix change?"),
      T('<p>Az egyes technológiák részaránya a jelentett termelésben. A teljes évek összevetése mellett az azonos időszakot (január–', "<p>Share of each technology in reported generation. Besides comparing full years, we also show the same period (January–") + esc(A.monthName(upto)) + T(") is megmutatjuk, mert egy félévnyi adat az évszakhatás miatt nem hasonlítható a teljes évhez.</p>", "), because part of a year cannot be compared with a full year due to seasonal effects.</p>") +
      '<div class="chips" role="group" aria-label="' + T("Összevetés módja", "Comparison mode") + '" id="cMode"></div>' + fig("cShare", "") +
      '<div class="an-tw" id="cTbl"></div>');
    // fordulópontok
    var pts = [], cs = A.crossYear(full, "solar", "coal"), cg = A.crossYear(full, "solar", "gas");
    if (cs) pts.push(T("A napenergia éves részaránya ", "In ") + cs + T("-ben haladta meg először a szén és lignit részarányát (teljes évek alapján).", " the annual share of solar first exceeded that of coal and lignite (based on full years)."));
    if (cg) pts.push(T("A napenergia ", "In ") + cg + T("-ben előzte meg először a földgázt a jelentett termelésben.", " solar overtook natural gas in reported generation for the first time."));
    var gs = full.slice().sort(function (a, b) { return b.share.gas - a.share.gas; });
    if (gs.length > 1) pts.push(T("A földgáz részaránya ", "The share of natural gas was highest in ") + gs[0].y + T("-ben volt a legnagyobb (", " (") + nf(gs[0].share.gas, 1) + " %), " + gs[gs.length - 1].y + T("-ben a legkisebb (", " saw the lowest (") + nf(gs[gs.length - 1].share.gas, 1) + " %).");
    var ns = full.slice().sort(function (a, b) { return b.share.nuclear - a.share.nuclear; });
    if (ns.length > 1) pts.push(T("Az atomenergia részaránya ", "The share of nuclear was highest in ") + ns[0].y + T("-ben volt a legmagasabb (", " (") + nf(ns[0].share.nuclear, 1) + " %), " + ns[ns.length - 1].y + T("-ben a legalacsonyabb (", " saw the lowest (") + nf(ns[ns.length - 1].share.nuclear, 1) + " %).");
    if (firstFull && lastFull && firstFull.y !== lastFull.y) pts.push(T("Az összes jelentett termelés ", "Total reported generation from ") + firstFull.y + T(" és ", " to ") + lastFull.y + T(" között ", " changed by ") + nf(100 * (lastFull.total / firstFull.total - 1), 1) + T(" %-kal változott (", " % (") + nf(firstFull.total, 0) + T(" GWh → ", " GWh → ") + nf(lastFull.total, 0) + " GWh).");
    var inst = H.annual && lastFull && H.annual[lastFull.y] && H.annual[lastFull.y].inst, inst0 = H.annual && firstFull && H.annual[firstFull.y] && H.annual[firstFull.y].inst;
    if (inst && inst0 && inst.solar != null && inst0.solar != null) pts.push(T("Az ENTSO-E szerint a beépített naperőművi kapacitás ", "According to ENTSO-E, installed solar capacity from ") + firstFull.y + T(" és ", " to ") + lastFull.y + T(" között ", " grew from ") + nf(inst0.solar, 0) + T(" MW-ról ", " MW to ") + nf(inst.solar, 0) + T(" MW-ra nőtt.", " MW."));
    body += sec(T("Fordulópontok", "Turning points"), pts.length ? conc(pts) : T("<p>A teljes évek száma nem elég a fordulópontok kijelöléséhez.</p>", "<p>There are not enough full years to identify turning points.</p>"));
    body += sec(T("Értelmezés", "Interpretation"),
      T("<p>A szerkezet változását két folyamat együtt adja: a naperőművi termelés megnövekedett, a többi csoport pedig részben ezzel szemben, részben más okból (üzemi leállások, a vízállás, a gázárak) mozgott. Az adatból a részarányok változása látszik, az okok nem; azt, hogy egy technológia részaránya miért változott, ez a számítás nem mutatja meg.</p>", "<p>Two processes together shape the change in the mix: solar generation grew, while the other groups moved partly in response and partly for other reasons (plant outages, water levels, gas prices). The data show how the shares changed, not why; this calculation does not explain why the share of a given technology changed.</p>") +
      T('<p class="an-note">A jelentett termelés nem a teljes hazai termelés: a rendszerirányítói jelentésben nem szereplő, háztartási méretű kiserőművek (HMKE) és kisebb, elosztói hálózatra kapcsolt egységek termelése nincs benne, ezért a napenergia valós részaránya nagyobb lehet a kimutatottnál.</p>', "<p class=\"an-note\">Reported generation is not total domestic generation: household-scale plants and smaller units connected to the distribution grid that are not in the system operator's reports are not included, so the real share of solar may be higher than shown.</p>"));
    $("body").innerHTML = body;
    src([
      T("ENTSO-E Transparency Platform: tény termelés típusonként (A75), az EuroPhase havi összesítésében (history.json). Mért adat; a havi GWh érték számított (átlagteljesítmény × a hónap órái).", "ENTSO-E Transparency Platform: actual generation by type (A75), in EuroPhase's monthly aggregation (history.json). Measured data; the monthly GWh value is calculated (average power × hours of the month)."),
      T("Nyolc csoport: atom, földgáz, szén és lignit, napenergia, szél, biomassza, víz, egyéb. A részarány a nyolc csoport összegéhez viszonyít; ha egy hónapból bármelyik csoport hiányzik, a hónap kimarad az összegből (hiányzó érték nem nulla).", "Eight groups: nuclear, natural gas, coal and lignite, solar, wind, biomass, hydro, other. Shares are relative to the sum of the eight groups; if any group is missing for a month, the month is left out of the total (a missing value is not zero)."),
      T("A vizsgált időszak 2020-tól indul: a 2019-es adatból a napenergia több hónapra hiányzik.", "The period starts in 2020: solar is missing for several months in the 2019 data."),
      T("A ", "") + (last.complete ? T("legutóbbi év teljes", "The latest year is complete") : last.y + T(" nem teljes év: csak a lezárt hónapok szerepelnek, és a teljes évekkel csak az azonos időszak összevetése hasonlítható", " is not a full year: only closed months are included, and it can be compared with full years only over the same period")) + T(". Adatok állása: ", ". Data through: ") + A.monthLong(through) + ".",
      T("A beépített kapacitás az ENTSO-E éves adata; a kapacitás és a termelés nem azonos: a részarányt a kihasználtság is alakítja.", "Installed capacity is ENTSO-E's annual figure; capacity and generation are not the same: utilisation also shapes the share.")
    ]);
    GFChart.stack($("cMain"), { labels: A.monthLabels(ms), series: sers, unit: "GWh", dec: 0, height: 380, ticks: A.ticksYears(ms), title: T("Havi villamosenergia-termelés csoportonként", "Monthly electricity generation by group"), longLabel: function (i) { return A.monthLong(ms[i].k); } });
    var mode = "full";
    function drawShare() {
      var rows = mode === "full" ? full : same;
      var labels = rows.map(function (r) { return String(r.y) + (mode === "same" ? "" : ""); });
      var s = G.map(function (g) { return { id: g, label: L[g], color: "var(--f-" + g + ")", values: rows.map(function (r) { return r.share[g]; }) }; });
      if (!rows.length) { A.nodata($("cShare"), T("Nincs elég teljes év az összevetéshez.", "There are not enough full years to compare.")); $("cTbl").innerHTML = ""; return; }
      GFChart.bars($("cShare"), { labels: labels, series: s, stacked: true, unit: "%", dec: 1, max: 100, height: 360, title: mode === "full" ? T("A termelés szerkezete teljes években", "Generation mix in full years") : T("A termelés szerkezete január–", "Generation mix January–") + A.monthName(upto) + T(" (azonos időszak)", " (same period)"), resetHidden: false });
      var h = T('<table class="an-tbl"><thead><tr><th>Év</th>', "<table class=\"an-tbl\"><thead><tr><th>Year</th>") + G.map(function (g) { return "<th>" + esc(L[g]) + " (%)</th>"; }).join("") + T("<th>Összesen (GWh)</th></tr></thead><tbody>", "<th>Total (GWh)</th></tr></thead><tbody>");
      rows.forEach(function (r) { h += "<tr><td>" + r.y + "</td>" + G.map(function (g) { return "<td>" + nf(r.share[g], 1) + "</td>"; }).join("") + "<td>" + nf(r.total, 0) + "</td></tr>"; });
      $("cTbl").innerHTML = h + "</tbody></table>";
    }
    var mb = $("cMode");
    [["full", T("Teljes évek", "Full years")], ["same", T("Azonos időszak: január–", "Same period: January–") + A.monthName(upto)]].forEach(function (x) {
      var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = x[1]; b.setAttribute("aria-pressed", String(x[0] === mode));
      b.addEventListener("click", function () { mode = x[0]; Array.prototype.forEach.call(mb.children, function (c) { c.setAttribute("aria-pressed", String(c === b)); }); drawShare(); });
      mb.appendChild(b);
    });
    drawShare();
  }
"""

# ---------------------------------------------------------------------------------------------------------- B: importfüggőség
B = r"""
  var NB_HU = { AT: "Ausztria", SK: "Szlovákia", UA: "Ukrajna", RO: "Románia", RS: "Szerbia", HR: "Horvátország", SI: "Szlovénia" };
  var NB_EN = { AT: "Austria", SK: "Slovakia", UA: "Ukraine", RO: "Romania", RS: "Serbia", HR: "Croatia", SI: "Slovenia" };
  function run(H) {
    var NB = isEn() ? NB_EN : NB_HU;
    var through = A.through(H);
    var ms = A.closed(H).filter(function (m) { return m.imp_gwh != null && m.load_gwh != null; });
    if (ms.length < 24) { A.nodata($("body"), T("Az importfüggőség megítéléséhez legalább 24 lezárt hónap import- és fogyasztási adata kell; jelenleg ", "Assessing import dependence needs at least 24 closed months of import and consumption data; there are ") + ms.length + T(" van.", ".")); return; }
    var l12 = A.last12(H), yr = A.yearly(H, { from: 2020 }), sh = ms.map(function (m) { return A.share(m.imp_gwh, m.load_gwh); }), roll = A.rolling(ms);
    A.meta($("meta"), { period: per(ms[0].k) + " – " + per(ms[ms.length - 1].k), through: through, source: T("ENTSO-E Transparency Platform (fizikai határáramlás, tényleges terhelés)", "ENTSO-E Transparency Platform (physical cross-border flow, actual load)"), kinds: ["measured", "calculated"] });
    var yComplete = yr.filter(function (r) { return r.impComplete; });
    var hi = yComplete.slice().sort(function (a, b) { return b.impShare - a.impShare; }), lo = hi.slice().reverse();
    keys([{ v: l12 ? nf(l12.share, 1) : null, u: "%", label: T("A nettó import a fogyasztás százalékában", "Net imports as a share of consumption"), note: l12 ? T("Az utolsó 12 lezárt hónap: ", "Last 12 closed months: ") + A.monthLong(l12.from) + " – " + A.monthLong(l12.to) + "." : T("Nincs 12 egymást követő lezárt hónap teljes import- és fogyasztási adattal.", "There are no 12 consecutive closed months with complete import and consumption data.") }]);
    var body = sec(T("Mekkora az import szerepe az elmúlt években?", "How large has the role of imports been in recent years?"),
      T("<p>A havi nettó import a fogyasztás százalékában, és a gördülő 12 hónapos érték. Negatív érték: a hónapban az ország nettó exportőr volt. A gördülő érték kiszűri az évszakhatást.</p>", "<p>Monthly net imports as a share of consumption, and the rolling 12-month value. A negative value means the country was a net exporter that month. The rolling value filters out the seasons.</p>") + fig("bMain", T("Nettó import = a szomszédos országok felé és felől mért fizikai áramlások különbsége, a hónapra összegezve. Számított érték.", "Net imports = the difference of measured physical flows to and from neighbouring countries, summed over the month. Calculated value.")));
    body += sec(T("Hogyan viszonyul a fogyasztáshoz és a hazai termeléshez?", "How does it compare with consumption and domestic generation?"),
      T("<p>Éves fogyasztás, jelentett hazai termelés és nettó import GWh-ban. A kettő összege nem pontosan a fogyasztás: a jelentett termelés nem teljes (HMKE, kisebb egységek hiányoznak), és a mérések eltérő pontosságúak.</p>", "<p>Annual consumption, reported domestic generation and net imports in GWh. The last two do not add up exactly to consumption: reported generation is incomplete (household-scale and smaller units are missing), and the measurements differ in accuracy.</p>") + fig("bYear", T("Csak azok az évek szerepelnek, amelyeknél a termelés és az import ugyanazokból a hónapokból áll; a nem teljes év jelölve van.", "Only years where generation and imports cover the same months are shown; incomplete years are marked.")) +
      T('<h3>Évszakos minta</h3><p>A havi import-részarány évek és hónapok szerint. A világos (nulla körüli) vagy negatív cellák az exportos hónapok.</p>', "<h3>Seasonal pattern</h3><p>Monthly import share by year and month. Pale (around zero) or negative cells are export months.</p>") + fig("bHeat", ""));
    body += sec(T("Honnan jön az import?", "Where do the imports come from?"),
      T("<p>Az éves nettó áramlás szomszédonként, GWh-ban. A pozitív érték import, a negatív export. Ez a fizikai áramlás: nem azonos a kereskedelmi menetrenddel, és a tranzit is benne van.</p>", "<p>Annual net flow by neighbour, in GWh. A positive value is import, a negative one export. This is the physical flow: it is not the same as the commercial schedule, and transit is included.</p>") + fig("bBord", ""));
    body += sec(T("Árkülönbségek a szomszédokkal", "Price differences with neighbours"),
      T("<p>A magyar és a szomszédos zónák havi átlagos day-ahead árának különbsége (magyar ár mínusz a szomszédé). Pozitív érték: Magyarországon drágább volt a villamos energia.</p>", "<p>Difference between the monthly average day-ahead price in Hungary and in neighbouring zones (Hungarian price minus the neighbour's). A positive value means electricity was more expensive in Hungary.</p>") + fig("bPrice", T("Havi átlagár-különbség, €/MWh. Átlagok különbsége, nem volumennel súlyozott.", "Monthly average price gap, €/MWh. Difference of averages, not volume-weighted.")) + '<div class="an-tw" id="bPT"></div>');
    var pts = [];
    if (l12) pts.push(T("Az utolsó 12 lezárt hónapban a nettó import a fogyasztás ", "Over the last 12 closed months net imports equalled ") + nf(l12.share, 1) + T(" %-át tette ki (", " % of consumption (") + nf(l12.imp, 0) + T(" GWh a ", " GWh of ") + nf(l12.load, 0) + T(" GWh-ból).", " GWh)."));
    if (hi.length > 1) pts.push(T("A teljes évek közül ", "Among full years the import share was highest in ") + hi[0].y + T("-ben volt a legnagyobb az import-részarány (", " (") + nf(hi[0].impShare, 1) + " %), " + lo[0].y + T("-ben a legkisebb (", " saw the lowest (") + nf(lo[0].impShare, 1) + " %).");
    var exp = ms.filter(function (m, i) { return sh[i] < 0; }).length;
    pts.push(exp ? T("A vizsgált ", "Of the ") + ms.length + T(" hónapból ", " months examined, ") + exp + T(" hónapban volt nettó export.", " had net exports.") : T("A vizsgált ", "None of the ") + ms.length + T(" hónap egyikében sem volt nettó export.", " months examined had net exports."));
    body += sec(T("Következtetések", "Conclusions"), conc(pts));
    body += sec(T("Módszer: mi a nevező?", "Method: what is the denominator?"),
      T('<p class="an-note"><b>Import-részarány = nettó import (GWh) ÷ fogyasztás (GWh).</b> A nettó import a hét szomszédos határon mért fizikai áramlás (import mínusz export) hónapra összegzett energiája. A fogyasztás az ENTSO-E tényleges terhelése, amely a hálózati veszteséget is tartalmazza. Mivel a havi összegzés kiegyenlíti az oda-vissza áramlást, az érték kisebb, mint az összes behozott energia.</p>', "<p class=\"an-note\"><b>Import share = net imports (GWh) ÷ consumption (GWh).</b> Net imports are the physical flows measured on the seven neighbouring borders (import minus export), summed over the month. Consumption is ENTSO-E's actual total load, which includes grid losses. Because the monthly sum nets out flows in opposite directions, the value is smaller than all energy brought in.</p>"));
    $("body").innerHTML = body;
    src([T("ENTSO-E Transparency Platform: fizikai határáramlások (A11) és tényleges terhelés (A65), havi összesítés a history.json-ban. Mért adatból számított érték.", "ENTSO-E Transparency Platform: physical cross-border flows (A11) and actual total load (A65), monthly aggregation in history.json. Calculated from measured data."),
      T("A fizikai áramlás nem azonos a kereskedelmi menetrenddel; a tranzit az áramlásban benne van. A havi nettó összegzés az oda-vissza áramlás egy részét kioltja.", "Physical flow is not the same as the commercial schedule; transit is included. Monthly netting cancels part of the flows in opposite directions."),
      T("A termelési összehasonlításban a jelentett termelés szerepel (nyolc csoport); a háztartási méretű kiserőművek termelése nincs benne.", "The generation comparison uses reported generation (eight groups); household-scale plants are not included."),
      T("Az árkülönbség a havi átlagárak különbsége a day-ahead piacon; az ENTSO-E ajánlati zónáinak árára épül. Ahol egy zóna ára egy hónapból hiányzik, ott nincs érték.", "The price gap is the difference of monthly average day-ahead prices; it is based on ENTSO-E bidding zone prices. Where a zone's price is missing for a month there is no value."),
      T("Adatok állása: ", "Data through: ") + A.monthLong(through) + T(". A nem teljes évek jelölve vannak.", ". Incomplete years are marked.")]);
    GFChart.line($("bMain"), { labels: A.monthLabels(ms), series: [{ id: "m", label: T("Havi nettó import a fogyasztás %-ában", "Monthly net imports, % of consumption"), values: sh }, { id: "r", label: T("Gördülő 12 hónap", "Rolling 12 months"), values: roll }], unit: "%", dec: 1, height: 360, zero: true, ticks: A.ticksYears(ms), title: T("Nettó import a fogyasztás százalékában", "Net imports as a share of consumption"), longLabel: function (i) { return A.monthLong(ms[i].k); } });
    var ry = yr.filter(function (r) { return r.n === r.nImp && r.n > 0; });
    GFChart.bars($("bYear"), { labels: ry.map(function (r) { return r.y + (r.complete ? "" : " (" + r.n + T(" hó)", " mo.)")); }), series: [
      { id: "l", label: T("Fogyasztás", "Consumption"), values: ry.map(function (r) { return r.load; }), color: "var(--c1)" },
      { id: "g", label: T("Jelentett hazai termelés", "Reported domestic generation"), values: ry.map(function (r) { return r.total; }), color: "var(--c2)" },
      { id: "i", label: T("Nettó import", "Net imports"), values: ry.map(function (r) { return r.imp; }), color: "var(--c3)" }], unit: "GWh", dec: 0, height: 340, title: T("Éves fogyasztás, termelés és nettó import", "Annual consumption, generation and net imports") });
    var yrs = {}, mos = {}; ms.forEach(function (m, i) { yrs[m.y] = true; mos[m.y + "-" + m.mo] = sh[i]; });
    var ylist = Object.keys(yrs).sort();
    GFChart.heat($("bHeat"), { rowLabels: ylist, colLabels: isEn() ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] : ["jan", "feb", "már", "ápr", "máj", "jún", "júl", "aug", "szep", "okt", "nov", "dec"], values: ylist.map(function (y) { var r = []; for (var m = 1; m <= 12; m++) r.push(mos[y + "-" + m] != null ? mos[y + "-" + m] : null); return r; }), unit: "%", dec: 1, diverging: true, title: T("Havi import-részarány évek és hónapok szerint", "Monthly import share by year and month"), rowTitle: T("Év", "Year") });
    var cs = Object.keys(NB), byb = yr.filter(function (r) { return r.nImp > 0; });
    GFChart.bars($("bBord"), { labels: byb.map(function (r) { return r.y + (r.impComplete ? "" : " (" + r.nImp + T(" hó)", " mo.)")); }), series: cs.map(function (c, i) { return { id: c, label: NB[c], values: byb.map(function (r) { return r.border[c] != null ? r.border[c] : null; }) }; }), stacked: true, unit: "GWh", dec: 0, height: 360, title: T("Éves nettó áramlás szomszédonként", "Annual net flow by neighbour") });
    var pm = A.months(H).filter(function (m) { return !m.partial && m.z && m.z.HU && m.z.HU.avg != null; }), pn = ["AT", "SK", "RO", "HR"];
    var diff = function (m, c) { return m.z[c] && m.z[c].avg != null ? m.z.HU.avg - m.z[c].avg : null; };
    if (pm.length >= 12) {
      GFChart.line($("bPrice"), { labels: A.monthLabels(pm), series: pn.map(function (c) { return { id: c, label: "HU − " + NB[c], values: pm.map(function (m) { return diff(m, c); }) }; }), unit: "€/MWh", dec: 1, height: 340, zero: true, ticks: A.ticksYears(pm), title: T("Havi átlagár-különbség (magyar ár mínusz a szomszédé)", "Monthly average price gap (Hungary minus neighbour)"), longLabel: function (i) { return A.monthLong(pm[i].k); } });
      var yy = {}; pm.forEach(function (m) { pn.forEach(function (c) { var d = diff(m, c); if (d != null) { var o = (yy[m.y] = yy[m.y] || {}); (o[c] = o[c] || []).push(d); } }); });
      var th = T('<table class="an-tbl"><thead><tr><th>Év</th>', "<table class=\"an-tbl\"><thead><tr><th>Year</th>") + pn.map(function (c) { return "<th>HU − " + esc(NB[c]) + " (€/MWh)</th>"; }).join("") + "</tr></thead><tbody>";
      Object.keys(yy).sort().forEach(function (y) { th += "<tr><td>" + y + "</td>" + pn.map(function (c) { var a = yy[y][c]; return "<td>" + (a && a.length ? nf(a.reduce(function (p, q) { return p + q; }, 0) / a.length, 1) : T("nincs adat", "no data")) + "</td>"; }).join("") + "</tr>"; });
      $("bPT").innerHTML = th + "</tbody></table>";
    } else { A.nodata($("bPrice"), T("A zónaárakból nincs elég lezárt hónap (legalább 12 kell).", "There are not enough closed months of zone prices (at least 12 are needed).")); }
  }
"""

# ---------------------------------------------------------------------------------------------------------- A: nap, maradék terhelés, árak
A_ = r"""
  var HR = demo ? "../demo-hist/" : "../hist/";
  function hhmm(k) { return new Intl.DateTimeFormat("hu-HU", { timeZone: "Europe/Budapest", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(k * 1000)); }
  function run(H) {
    var through = A.through(H), ms = A.closed(H).filter(function (m) { return m.y >= 2020; });
    var have = ms.filter(function (m) { return m.ramp_p99 != null; });
    if (have.length < 24) { A.nodata($("body"), T("Az esti rámpa vizsgálatához legalább 24 lezárt hónap kell; jelenleg ", "Examining the evening ramp needs at least 24 closed months; there are ") + have.length + T(" van.", ".")); return; }
    var jun = A.sameMonth(H, 6, function (m) { return m.ramp_p99; }), junFirst = jun[0], junLast = jun[jun.length - 1];
    var summer = A.summerAvg(H, "ramp_p99"), sFirst = summer[0], sLast = summer[summer.length - 1];
    A.meta($("meta"), { period: per(ms[0].k) + " – " + per(ms[ms.length - 1].k), through: through, source: T("ENTSO-E Transparency Platform; HUPX day-ahead ár az ENTSO-E zónaárából", "ENTSO-E Transparency Platform; HUPX day-ahead price from the ENTSO-E zone price"), kinds: ["measured", "calculated"] });
    keys([{ v: sLast ? nf(sLast.v, 0) : null, u: "MW/h", label: T("Esti rámpa, ", "Evening ramp, ") + (sLast ? sLast.y : "") + T(" nyara (május–augusztus): a havi 99. percentilisek átlaga", " summer (May–August): mean of the monthly 99th percentiles"), note: sFirst && sLast && sFirst.y !== sLast.y ? sFirst.y + T(" nyarán ", " summer: ") + nf(sFirst.v, 0) + T(" MW/h volt. Kapacitásra vetített érték nincs: a beépített kapacitás a háztartási méretű rendszereket is tartalmazza, a mért termelés nem.", " MW/h. No capacity-normalised value is given: installed capacity includes household-scale systems, measured generation does not.") : "" }]);
    var P = function (id, title, series, o) { return '<h3>' + esc(title) + "</h3>" + fig(id, ""); };
    var body = sec(T("Hogyan kapcsolódik a nap, a maradék terhelés és az ár?", "How are solar, residual load and price connected?"),
      T("<p>Az ábrák azonos időtengelyen futnak, hogy a mutatók egymás mellett olvashatók legyenek. A nyári hónapokban a naperőművi csúcs nő, a déli maradék terhelés (fogyasztás mínusz nap és szél) csökken, a délutáni-esti felfutás pedig meredekebb. Az ár ezzel együtt mozog: délben olcsó, este drága, és több órán negatív is lehet.</p>", "<p>The charts share one time axis so the indicators can be read side by side. In summer months the solar peak grows, midday residual load (consumption minus solar and wind) falls, and the afternoon-to-evening rise gets steeper. Price moves with it: cheap at midday, expensive in the evening, and negative in some hours.</p>") +
      '<div class="an-panels">' + P("pSolar", T("Naperőművi termelési csúcs (MW)", "Peak solar generation (MW)")) + P("pRes", T("Déli (9–16 óra) maradék terhelés havi minimuma (MW)", "Monthly minimum of midday (9–16 h) residual load (MW)")) + P("pRamp", T("Esti rámpa: a pozitív óránkénti emelkedések 99. percentilise 15–21 óra között (MW/h)", "Evening ramp: 99th percentile of positive hourly increases between 15 and 21 h (MW/h)")) + P("pPrice", T("Day-ahead ár: déli (10–15 óra) és esti (18–21 óra) átlag (€/MWh)", "Day-ahead price: midday (10–15 h) and evening (18–21 h) average (€/MWh)")) + P("pNeg", T("Negatív árú órák száma havonta", "Negative-price hours per month")) + P("pImp", T("Nettó import havonta (GWh, pozitív: import)", "Net imports per month (GWh, positive: import)")) + "</div>");
    body += sec(T("Az esti rámpa ellenőrzése: mit lehet összehasonlítani?", "Checking the evening ramp: what can be compared?"),
      T('<p class="an-note">A rámpa két különböző mutatóval mérhető, és a két érték nem hasonlítható össze. (1) <b>Havi 99. percentilis</b>: egy hónap összes, 15–21 óra közötti, pozitív óránkénti maradék terhelés-emelkedésének 99. percentilise. A <b>nyári átlag</b> a május–augusztus négy havi 99. percentilisének átlaga, ha mind a négy hónap lezárt és teljes. (2) <b>Napi legnagyobb emelkedés</b>: az adott nap egyetlen legnagyobb egyórás emelkedése ugyanebben az idősávban. Az első a hónap szélsőségét, a második a napokét írja le; a napelemes termelés évről évre nő, ezért két különböző év értéke csak azonos hónapokra hasonlítható. Kapacitásra vetített arányt nem adunk, mert a beépített kapacitás a háztartási méretű rendszereket is tartalmazza, a közölt termelés viszont nem. A 99. percentilis a hónap szélsőséges emelkedését írja le (kb. a hónap két legnagyobb pozitív óraváltása), egy-egy szokatlan nap erősen befolyásolja; nem a tipikus esti rámpa.</p><div class="an-tw" id="rTbl"></div>', "<p class=\"an-note\">The ramp can be measured with two different indicators, and the two values are not comparable. (1) <b>Monthly 99th percentile</b>: the 99th percentile of all positive hour-to-hour increases in residual load between 15 and 21 h within a month. The <b>summer average</b> is the mean of the four monthly 99th percentiles of May–August, when all four months are closed and complete. (2) <b>Largest daily increase</b>: the single largest one-hour increase of a day in the same window. The first describes the extreme of a month, the second that of the days; solar generation grows year by year, so values of two years are comparable only for the same months. No capacity-normalised ratio is given, because installed capacity includes household-scale systems while published generation does not. The 99th percentile describes the extreme increase of a month (roughly the two largest positive hourly changes), is strongly affected by individual unusual days, and is not the typical evening ramp.</p><div class=\"an-tw\" id=\"rTbl\"></div>"));
    var pts = [];
    if (sFirst && sLast && sFirst.y !== sLast.y) pts.push(T("A nyári (május–augusztus) esti rámpa ", "The summer (May–August) evening ramp from ") + sFirst.y + T(" és ", " to ") + sLast.y + T(" között ", " grew from ") + nf(sFirst.v, 0) + T(" MW/h-ról ", " MW/h to ") + nf(sLast.v, 0) + T(" MW/h-ra nőtt (", " MW/h (×") + nf(sLast.v / sFirst.v, 1) + T("-szeresére).", ").") + T(" A rámpa és a napelemes kapacitás nyers arányát nem számoljuk: a beépített kapacitás a háztartási méretű rendszereket is tartalmazza, a mért (közölt) termelés nem.", " We do not compute a raw ratio of ramp to solar capacity: installed capacity includes household-scale systems, measured (published) generation does not."));
    var ng = ms.filter(function (m) { return m.price && m.price.neg_h != null; }), nyr = {}; ng.forEach(function (m) { nyr[m.y] = (nyr[m.y] || 0) + m.price.neg_h; });
    var ny = Object.keys(nyr).sort(); if (ny.length > 1) pts.push(T("A negatív árú órák száma évenként: ", "Negative-price hours by year: ") + ny.map(function (y) { return y + ": " + nyr[y] + T(" óra", " h"); }).join(", ") + (ms[ms.length - 1].y === +ny[ny.length - 1] && ms[ms.length - 1].mo < 12 ? T(" (a legutóbbi év nem teljes).", " (the latest year is incomplete).") : "."));
    pts.push(T("Az ábrák együttmozgást mutatnak, ez nem bizonyít okságot: az árat a szomszédos piacok és a határkeresztező kapacitások is alakítják.", "The charts show co-movement, which does not prove causation: neighbouring markets and cross-border capacities also shape the price."));
    body += sec(T("Következtetések", "Conclusions"), conc(pts));
    body += sec(T("Egy nap részletesen", "One day in detail"),
      T("<p>Válassz egy napot: a négy ábra ugyanazt a napot mutatja, óránkénti bontásban, helyi idővel. Alapértelmezés: az elmúlt év legnagyobb esti rámpájú napja.</p>", "<p>Pick a day: the four charts show the same day, hour by hour, in local time. Default: the day with the largest evening ramp in the past year.</p>") +
      T('<div class="an-day"><label for="dDay">Nap:</label><input type="date" id="dDay"><button type="button" class="chip" id="dMax">Legnagyobb esti rámpájú nap</button></div><p id="dTxt" class="an-note" aria-live="polite"></p>', "<div class=\"an-day\"><label for=\"dDay\">Day:</label><input type=\"date\" id=\"dDay\"><button type=\"button\" class=\"chip\" id=\"dMax\">Day with the largest evening ramp</button></div><p id=\"dTxt\" class=\"an-note\" aria-live=\"polite\"></p>") +
      '<div class="an-panels">' + P("dSolar", T("Napenergia (MW)", "Solar (MW)")) + P("dRes", T("Maradék terhelés (MW)", "Residual load (MW)")) + P("dPrice", T("Day-ahead ár (€/MWh)", "Day-ahead price (€/MWh)")) + P("dImp", T("Nettó import (MW, pozitív: import)", "Net imports (MW, positive: import)")) + "</div>");
    $("body").innerHTML = body;
    src([T("ENTSO-E Transparency Platform: tényleges terhelés, tény termelés típusonként, fizikai határáramlás és day-ahead zónaár. Az idősorok mért adatok; a maradék terhelés, a rámpa és a havi összesítések számítottak.", "ENTSO-E Transparency Platform: actual total load, actual generation by type, physical cross-border flow and day-ahead zone price. The time series are measured data; residual load, ramp and monthly aggregates are calculated."),
      T("Maradék terhelés = fogyasztás − napenergia − szél (óránként). Rámpa: a szomszédos órák különbsége; csak egymást követő óráknál számít. Az időzóna: Europe/Budapest.", "Residual load = consumption − solar − wind (hourly). Ramp: the difference between adjacent hours; counted only for consecutive hours. Time zone: Europe/Budapest."),
      T("A háztartási méretű kiserőművek (HMKE) és az elosztói betáplálás termelése a közölt adatban nincs benne (a MAVIR is így közli), ezért a napenergia és a maradék terhelés a valóságtól eltér: a maradék terhelés a valóságosnál magasabb. A beépített kapacitás ezzel szemben a háztartási méretű rendszereket is tartalmazza, ezért kihasználtságot és kapacitásra vetített mutatót nem számolunk.", "Generation of household-scale plants and distribution-level infeed is not included in the published data (MAVIR publishes it the same way), so solar and residual load differ from reality: residual load is higher than the true value. Installed capacity, on the other hand, includes household-scale systems, so we compute neither utilisation nor capacity-normalised indicators."),
      T("Az ár a day-ahead ár óránkénti átlaga (a négy negyedórás érték átlaga); a fizikai áramlás nem azonos a kereskedelmi menetrenddel.", "The price is the hourly average of the day-ahead price (average of the four quarter-hour values); physical flow is not the same as the commercial schedule."),
      T("A korreláció nem bizonyít okságot. Adatok állása: ", "Correlation does not prove causation. Data through: ") + A.monthLong(through) + "."]);
    var lab = A.monthLabels(ms), tk = A.ticksYears(ms), lg = function (i) { return A.monthLong(ms[i].k); }, v = function (f) { return ms.map(f); };
    var base = { labels: lab, ticks: tk, height: 190, longLabel: lg };
    GFChart.line($("pSolar"), Object.assign({ series: [{ id: "s", label: T("Napenergia csúcs", "Solar peak"), values: v(function (m) { return m.solar_peak; }), color: "var(--f-solar)" }], unit: "MW", dec: 0, title: T("Naperőművi termelési csúcs", "Peak solar generation") }, base));
    GFChart.line($("pRes"), Object.assign({ series: [{ id: "r", label: T("Déli maradék terhelés minimuma", "Minimum midday residual load"), values: v(function (m) { return m.res_min_mid; }) }], unit: "MW", dec: 0, zero: true, title: T("Déli maradék terhelés havi minimuma", "Monthly minimum of midday residual load") }, base));
    GFChart.line($("pRamp"), Object.assign({ series: [{ id: "p", label: T("Esti rámpa, 99. percentilis", "Evening ramp, 99th percentile"), values: v(function (m) { return m.ramp_p99; }), color: "var(--c3)" }], unit: "MW/h", dec: 0, title: T("Esti rámpa", "Evening ramp") }, base));
    GFChart.line($("pPrice"), Object.assign({ series: [{ id: "mid", label: T("Déli átlagár", "Midday average price"), values: v(function (m) { return m.price ? m.price.mid : null; }), color: "var(--c1)" }, { id: "eve", label: T("Esti átlagár", "Evening average price"), values: v(function (m) { return m.price ? m.price.eve : null; }), color: "var(--c4)" }], unit: "€/MWh", dec: 1, zero: true, title: T("Déli és esti átlagár", "Midday and evening average price") }, base, { height: 230 }));
    GFChart.bars($("pNeg"), Object.assign({ series: [{ id: "n", label: T("Negatív árú órák", "Negative-price hours"), values: v(function (m) { return m.price ? m.price.neg_h : null; }), color: "var(--c2)" }], unit: T("óra", "hours"), dec: 0, title: T("Negatív árú órák száma", "Number of negative-price hours") }, base, { ticks: undefined }));
    GFChart.bars($("pImp"), Object.assign({ series: [{ id: "i", label: T("Nettó import", "Net imports"), values: v(function (m) { return m.imp_gwh; }), color: "var(--c5)" }], unit: "GWh", dec: 0, title: T("Nettó import havonta", "Net imports per month") }, base, { ticks: undefined }));
    ramp(H, ms);
  }
  function ramp(H, ms) {
    // éves táblázat: havi p99 (history.json) + kapacitásra vetített érték; a napi statisztika a hist/ tárból, ha elérhető
    function table(daily) {
      var ys = {}, dm = {}; (daily || []).forEach(function (d) { dm[d.y] = d; });
      ms.forEach(function (m) { if (m.ramp_p99 != null) (ys[m.y] = ys[m.y] || []).push(m); });
      var jun = {}, sm = {}; A.sameMonth(H, 6, function (m) { return m.ramp_p99; }).forEach(function (x) { jun[x.y] = x.v; }); A.summerAvg(H, "ramp_p99").forEach(function (x) { sm[x.y] = x.v; });
      var h = T('<table class="an-tbl"><thead><tr><th>Év</th><th>Nyár (máj–aug) átlag (MW/h)</th><th>Június: havi p99 (MW/h)</th><th>Napi legnagyobb emelkedés: medián / p99 / max (MW/h)</th></tr></thead><tbody>', "<table class=\"an-tbl\"><thead><tr><th>Year</th><th>Summer (May–Aug) average (MW/h)</th><th>June: monthly p99 (MW/h)</th><th>Largest daily increase: median / p99 / max (MW/h)</th></tr></thead><tbody>");
      Object.keys(ys).sort().forEach(function (y) {
        var j = jun[y], sv = sm[y], d = dm[y];
        h += "<tr><td>" + y + (ys[y].length < 12 ? " (" + ys[y].length + T(" hó)", " mo.)") : "") + "</td><td>" + (sv != null ? nf(sv, 0) : T("nincs adat", "no data")) + "</td><td>" + (j != null ? nf(j, 0) : T("nincs adat", "no data")) + "</td><td>" + (d ? nf(d.p50, 0) + " / " + nf(d.p99, 0) + " / " + nf(d.max, 0) + " (" + d.n + T(" nap)", " days)") : T("nincs adat", "no data")) + "</td></tr>";
      });
      $("rTbl").innerHTML = h + "</tbody></table>";
    }
    table(null);
    if (!window.GFHist) { var w = setInterval(function () { if (window.GFHist) { clearInterval(w); day(H, table); } }, 30); } else day(H, table);
  }
  function day(H, table) {
    var Hs = window.GFHist, tier = null;
    Hs.init({ root: HR }).then(function (info) {
      if (!info || info.mode !== "hist" || !Hs.avail("HU", "ramp")) { $("dTxt").textContent = T("Az óránkénti történeti tár most nem érhető el, ezért a napi nézet nem jeleníthető meg.", "The hourly history store is not available at the moment, so the daily view cannot be shown."); ["dSolar", "dRes", "dPrice", "dImp"].forEach(function (id) { A.nodata($(id), T("Nincs adat.", "No data.")); }); return; }
      return Hs.tier("HU", "ramp", "d").then(function (t) {
        tier = t; table(A.rampByYear(t));
        var s = t.series.ramp_eve, best = -1, bk = null;
        t.keys.forEach(function (k, i) { var v = s.avg[i]; if (v != null && k >= t.keys[Math.max(0, t.keys.length - 365)] && v > best) { best = v; bk = k; } });
        var inp = $("dDay"); inp.min = t.keys[0]; inp.max = t.keys[t.keys.length - 1];
        function go(d) { inp.value = d; draw(d); }
        inp.addEventListener("change", function () { if (inp.value) draw(inp.value); });
        $("dMax").addEventListener("click", function () { if (bk) go(bk); });
        go(bk || t.keys[t.keys.length - 1]);
      });
    }).catch(function (e) { $("dTxt").textContent = T("A napi nézet most nem jeleníthető meg: ", "The daily view cannot be shown at the moment: ") + e.message; });
    function draw(d) {
      var q = function (cat, id) { return Hs.avail("HU", cat) ? Hs.query({ zone: "HU", cat: cat, res: "h", from: d, to: d, series: [id], stat: "avg" }).then(function (r) { return r; }, function () { return null; }) : Promise.resolve(null); };
      Promise.all([q("generation", "solar"), q("residual", "residual"), q("price_da", "price"), q("net_import", "net")]).then(function (r) {
        var base = r.filter(Boolean)[0];
        if (!base || !base.keys.length) { $("dTxt").textContent = T("Erre a napra nincs óránkénti adat.", "There is no hourly data for this day."); ["dSolar", "dRes", "dPrice", "dImp"].forEach(function (id) { A.nodata($(id), T("Nincs adat erre a napra.", "No data for this day.")); }); return; }
        var ks = base.keys, labels = ks.map(hhmm), at = function (res, id) { var o = {}; if (res) res.keys.forEach(function (k, i) { o[k] = res.series[id][i]; }); return ks.map(function (k) { return k in o ? o[k] : null; }); };
        var sol = at(r[0], "solar"), res = at(r[1], "residual"), pr = at(r[2], "price"), im = at(r[3], "net");
        var o = { labels: labels, height: 210, ticks: labels.map(function (l, i) { return { i: i, label: l.slice(0, 2) }; }).filter(function (t) { return +t.label % 3 === 0; }) };
        GFChart.line($("dSolar"), Object.assign({ series: [{ id: "s", label: T("Napenergia", "Solar"), values: sol, color: "var(--f-solar)" }], unit: "MW", dec: 0, title: T("Napenergia, ", "Solar, ") + d }, o));
        GFChart.line($("dRes"), Object.assign({ series: [{ id: "r", label: T("Maradék terhelés", "Residual load"), values: res }], unit: "MW", dec: 0, zero: true, title: T("Maradék terhelés, ", "Residual load, ") + d }, o));
        GFChart.line($("dPrice"), Object.assign({ series: [{ id: "p", label: T("Day-ahead ár", "Day-ahead price"), values: pr, color: "var(--c4)" }], unit: "€/MWh", dec: 1, zero: true, title: T("Day-ahead ár, ", "Day-ahead price, ") + d }, o));
        GFChart.bars($("dImp"), Object.assign({ series: [{ id: "i", label: T("Nettó import", "Net imports"), values: im, color: "var(--c5)" }], unit: "MW", dec: 0, title: T("Nettó import, ", "Net imports, ") + d }, o));
        var best = null, bi = -1; for (var i = 1; i < res.length; i++) { if (res[i] != null && res[i - 1] != null && +labels[i].slice(0, 2) >= 15 && +labels[i].slice(0, 2) <= 21 && (best == null || res[i] - res[i - 1] > best)) { best = res[i] - res[i - 1]; bi = i; } }
        var mn = null, mi = -1; pr.forEach(function (v, i) { if (v != null && (mn == null || v < mn)) { mn = v; mi = i; } });
        $("dTxt").textContent = d + ": " + (best != null ? T("a legnagyobb egyórás esti emelkedés a maradék terhelésben ", "the largest one-hour evening increase in residual load was ") + nf(best, 0) + T(" MW (", " MW (") + labels[bi - 1] + " → " + labels[bi] + ")" : T("esti rámpa nem számítható (hiányzó adat)", "the evening ramp cannot be calculated (missing data)")) + "; " + (mn != null ? T("a legalacsonyabb óránkénti ár ", "the lowest hourly price was ") + nf(mn, 1) + T(" €/MWh ", " €/MWh at ") + labels[mi] + T("-kor.", ".") : T("ár nincs adat.", "no price data."));
      });
    }
  }
"""

# ---------------------------------------------------------------------------------------------------------- D: nap és szél
D = r"""
  var HR = demo ? "../demo-hist/" : "../hist/";
  var ZN = ["HU", "AT", "SK", "RO", "HR", "SI", "CZ", "DE_LU", "RS"];
  var ZNAMES = { HU: ["Magyarország", "Hungary"], AT: ["Ausztria", "Austria"], SK: ["Szlovákia", "Slovakia"], RO: ["Románia", "Romania"], HR: ["Horvátország", "Croatia"], SI: ["Szlovénia", "Slovenia"], CZ: ["Csehország", "Czechia"], DE_LU: ["Németország–Luxemburg", "Germany–Luxembourg"], RS: ["Szerbia", "Serbia"] };
  var ZNAME = {};
  var THR = [30, 50, 70], MON = ["jan", "feb", "már", "ápr", "máj", "jún", "júl", "aug", "szep", "okt", "nov", "dec"];
  var f1 = function (v) { return v == null ? T("nincs adat", "no data") : nf(v, 1); };
  var rtxt = function (v) { return v == null ? T("nincs adat", "no data") : nf(v, 2); };
  function when(sec) { return new Intl.DateTimeFormat(isEn() ? "en-GB" : "hu-HU", { timeZone: "Europe/Budapest", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(sec * 1000)); }
  function waitHist(f) { if (window.GFHist) f(); else setTimeout(function () { waitHist(f); }, 30); }
  function run(H) {
    ZN.forEach(function (z) { ZNAME[z] = ZNAMES[z][isEn() ? 1 : 0]; });
    var through = A.through(H), yr = A.yearly(H, { from: 2020 }), full = yr.filter(function (r) { return r.complete; });
    if (full.length < 2) { A.nodata($("body"), T("Az elemzéshez legalább két teljes év (mind a nyolc termelési csoporttal és fogyasztással) kell; jelenleg ", "The analysis needs at least two full years (with all eight generation groups and consumption); there are ") + full.length + T(" van.", ".")); return; }
    var first = full[0], last = full[full.length - 1], inst = function (y, g) { return H.annual && H.annual[y] && H.annual[y].inst ? H.annual[y].inst[g] : null; };
    A.meta($("meta"), { period: (isEn() ? yr[0].y : yr[0].y + ".") + " – " + per(through), through: through, source: T("ENTSO-E Transparency Platform (tény termelés, terhelés); a forgó tömeg az EuroPhase becslése", "ENTSO-E Transparency Platform (actual generation, load); rotating mass is a EuroPhase estimate"), kinds: ["measured", "calculated", "estimated"] });
    keys([
      { v: A.shareOfLoad(last, "solar") == null ? null : nf(A.shareOfLoad(last, "solar"), 1), u: "%", label: T("A közölt napelemes termelés a fogyasztás százalékában, ", "Published solar generation as a share of consumption, ") + last.y, note: first.y + T("-ben ", ": ") + f1(A.shareOfLoad(first, "solar")) + T(" % volt. A háztartási méretű rendszerek nélküli érték, a tényleges arány ennél nagyobb.", " %. Excludes household-scale systems, so the actual share is higher.") },
      { v: A.shareOfLoad(last, "wind") == null ? null : nf(A.shareOfLoad(last, "wind"), 1), u: "%", label: T("A szélerőművi termelés a fogyasztás százalékában, ", "Wind generation as a share of consumption, ") + last.y, note: first.y + T("-ben ", ": ") + f1(A.shareOfLoad(first, "wind")) + T(" % volt.", " %.") + (inst(first.y, "wind") != null && inst(last.y, "wind") != null ? (nf(inst(first.y, "wind"), 0) === nf(inst(last.y, "wind"), 0) ? T(" A beépített szélerőművi kapacitás változatlanul ", " Installed wind capacity is unchanged at ") + nf(inst(last.y, "wind"), 0) + " MW." : T(" A beépített szélerőművi kapacitás ", " Installed wind capacity changed from ") + nf(inst(first.y, "wind"), 0) + T(" MW-ról ", " MW to ") + nf(inst(last.y, "wind"), 0) + T(" MW-ra változott.", " MW.")) : "") }
    ]);
    var body = sec(T("Mekkora a nap és a szél szerepe a fogyasztáshoz képest?", "How large is the role of solar and wind relative to consumption?"),
      T("<p>A két technológia éves termelése a fogyasztás százalékában. A nem teljes évnél csak a lezárt hónapok szerepelnek (a nevezőben is). A közölt termelés a háztartási méretű rendszereket nem tartalmazza, ezért a napelemes arány alsó becslés.</p>", "<p>Annual generation of the two technologies as a share of consumption. For incomplete years only closed months are counted (in the denominator too). Published generation does not include household-scale systems, so the solar share is a lower estimate.</p>") +
      fig("dMain", T("Termelés (GWh) ÷ fogyasztás (GWh), éves összesítés a lezárt hónapokból. Számított érték a közölt (ENTSO-E) adatból.", "Generation (GWh) ÷ consumption (GWh), annual totals of closed months. Calculated from published (ENTSO-E) data."))) +
      sec(T("Milyen magas lehet az inverteres arány egy-egy órában?", "How high can the inverter-based share get in a single hour?"),
      T("<p>A napelemes és szélerőművi termelés összege az összes közölt termelés százalékában, óránként, Magyarországon. Ezek az inverteres források: nincs forgó tömegük, ezért a rendszer tehetetlensége szempontjából a magas arányú órák a lényegesek.</p>", "<p>Solar and wind generation together as a share of all published generation, hourly, in Hungary. These are inverter-based sources with no rotating mass, so the hours with a high share matter for system inertia.</p>") +
      '<div id="dST" class="an-tw"></div>' + fig("dMon", T("Havi maximum és medián. Óránkénti közölt termelésből számított érték; hiányzó órák kimaradnak.", "Monthly maximum and median. Calculated from hourly published generation; missing hours are left out.")));
    body += sec(T("Kiegészíti-e egymást a nap és a szél?", "Do solar and wind complement each other?"),
      T("<p>A nap nyáron és napközben termel, a szél inkább télen és éjjel-hajnalban erősebb. Két mutatót nézünk: az <b>évszakos</b> kiegészítést (a 12 naptári havi átlag korrelációja) és az <b>időjárási</b> kiegészítést (az évszakot és a lassú trendet kivonva a napi értékek korrelációja). Negatív érték: az egyik akkor termel többet, amikor a másik kevesebbet. A simítási mutató azt mondja meg, mennyivel ingadozik kevésbé a két forrás összege, mint külön-külön.</p>", "<p>Solar produces in summer and daytime, wind is stronger in winter and at night. We look at two indicators: <b>seasonal</b> complementarity (correlation of the 12 calendar-month averages) and <b>weather</b> complementarity (correlation of daily values after removing the season and slow trend). A negative value means one produces more when the other produces less. The smoothing indicator tells how much less the sum of the two sources fluctuates than they do separately.</p>") +
      '<div class="chips" role="group" aria-label="' + T("Zóna", "Zone") + '" id="dZone"></div>' + fig("dSeason", T("A naptári havi átlagok a zóna saját éves átlagának százalékában (100 = az éves átlag). Napi átlagokból számított érték.", "Calendar-month averages as a percentage of the zone's own annual average (100 = annual average). Calculated from daily averages.")) + '<div id="dCT" class="an-tw"></div>');
    body += sec(T("Hogyan függ össze az inverteres arány és a forgó tömeg?", "How are the inverter-based share and rotating mass related?"),
      T("<p>A kontinentális-európai szinkronterület óránkénti inverteres aránya szerinti sávokban a becsült forgó tömeg középértéke (medián) és a 10–90 %-os sáv. Azt mutatja, hogyan alakult a mozgási energia az egyes arányoknál az elmúlt években; nem állít határértéket vagy stabilitási küszöböt.</p>", "<p>Median and 10–90 % band of estimated rotating mass in bins of the hourly inverter-based share of the continental European synchronous area. It shows how kinetic energy behaved at various shares in recent years; it does not set a limit or stability threshold.</p>") +
      fig("dIn", T("Becsült érték: a forgó tömeg a típusonkénti tény termelésből és az ENTSO-E tipikus H és terhelési tényező értékeiből számolt alsó becslés. A kevés órás sávok nem kapnak értéket.", "Estimated value: rotating mass is a lower estimate from actual generation by type and ENTSO-E typical H and load-factor values. Bins with few hours get no value.")) + '<p id="dInTxt" class="an-note"></p>');
    body += '<section class="an-sec" id="dConcSec"></section>';
    body += sec(T("Módszer és korlátok", "Method and limitations"),
      T('<p class="an-note"><b>Penetráció</b> = a technológia éves termelése ÷ a fogyasztás. <b>Inverteres arány</b> = (nap + szél) ÷ az összes közölt termelés, óránként. <b>Kiegészítés</b>: a napi átlagteljesítményből, 2024. január 1-jétől (az óránkénti tár kezdete), a 31 napos mozgóátlag kivonásával. Ha az egyik forrás súlya kicsi (Magyarországon a szél), akkor is mérsékelheti az összeg ingadozását, de az abszolút hatás kicsi, a korreláció pedig zajosabb; a táblázat ezért a szél súlyát is mutatja. A korreláció az időjárási együttmozgást írja le, nem okságot.</p>', "<p class=\"an-note\"><b>Penetration</b> = annual generation of the technology ÷ consumption. <b>Inverter-based share</b> = (solar + wind) ÷ all published generation, hourly. <b>Complementarity</b>: from daily average power since 1 January 2024 (start of the hourly store), after removing a 31-day moving average. Even if one source has a small weight (wind in Hungary) it can dampen the fluctuation of the sum, but the absolute effect is small and the correlation noisier; the table therefore also shows the weight of wind. Correlation describes weather co-movement, not causation.</p>"));
    $("body").innerHTML = body;
    var shared = [T("ENTSO-E Transparency Platform: tény termelés típusonként (A75) és tényleges terhelés (A65). Mért adatból számított érték.", "ENTSO-E Transparency Platform: actual generation by type (A75) and actual total load (A65). Calculated from measured data."),
      T("A közölt termelés a háztartási méretű kiserőműveket és az elosztói betáplálás egy részét nem tartalmazza; a napelemes arányok ezért alsó becslések. A beépített kapacitásból kihasználtságot nem számolunk, mert a kapacitás a háztartási méretű rendszereket is tartalmazza.", "Published generation does not include household-scale plants and part of distribution-level infeed, so solar shares are lower estimates. We do not compute utilisation from installed capacity, because capacity includes household-scale systems."),
      T("A forgó tömeg az EuroPhase becslése (ENTSO-E „Inertia and RoCoF” tipikus értékekkel), alsó becslés; a terhelés forgó tömegét nem tartalmazza. Az érzékenységi sáv paraméteres forgatókönyv, nem konfidencia-intervallum.", "Rotating mass is a EuroPhase estimate (with typical values from ENTSO-E's “Inertia and RoCoF”), a lower estimate; it excludes the rotating mass of load. The sensitivity band is a parametric scenario, not a confidence interval."),
      T("Az óránkénti történeti tár 2024-től indul, ezért az inverteres és kiegészítési mutatók csak erre az időszakra készülnek; néhány zónánál a közlés hiányos (a hiányzó érték nem nulla).", "The hourly history store starts in 2024, so inverter-based and complementarity indicators cover only that period; publication is incomplete for some zones (a missing value is not zero)."),
      T("Adatok állása: ", "Data through: ") + A.monthLong(through) + "."];
    src(shared);
    var ys = yr.filter(function (r) { return r.n > 0; });
    GFChart.bars($("dMain"), { labels: ys.map(function (r) { return r.y + (r.complete ? "" : " (" + r.n + T(" hó)", " mo.)")); }), series: [
      { id: "s", label: T("Napenergia", "Solar"), values: ys.map(function (r) { return A.shareOfLoad(r, "solar"); }), color: "var(--f-solar)" },
      { id: "w", label: T("Szél", "Wind"), values: ys.map(function (r) { return A.shareOfLoad(r, "wind"); }), color: "var(--f-wind)" }], stacked: true, unit: "%", dec: 1, height: 340, title: T("A nap és a szél termelése a fogyasztás százalékában", "Solar and wind generation as a share of consumption") });
    var cc = { first: first, last: last, inst: inst, pts: [] };
    waitHist(function () { hist(H, cc); });
  }
  function noHist(msg) { ["dMon", "dCT", "dSeason", "dIn"].forEach(function (id) { A.nodata($(id), msg); }); $("dST").innerHTML = ""; }
  function finishConc(c) {
    var pts = c.pts.slice(), a = c.first, b = c.last;
    pts.unshift(T("A közölt napelemes termelés a fogyasztás ", "Published solar generation rose from ") + f1(A.shareOfLoad(a, "solar")) + T(" %-áról (", " % of consumption (") + a.y + ") " + f1(A.shareOfLoad(b, "solar")) + T(" %-ára (", " % (") + b.y + T(") nőtt; a szél aránya ", "); the share of wind changed from ") + f1(A.shareOfLoad(a, "wind")) + T(" %-ról ", " % to ") + f1(A.shareOfLoad(b, "wind")) + T(" %-ra változott.", " %."));
    $("dConcSec").innerHTML = T("<h2>Következtetések</h2>", "<h2>Conclusions</h2>") + conc(pts);
  }
  function hist(H, c) {
    var Hs = window.GFHist;
    Hs.init({ root: HR }).then(function (info) {
      if (!info || info.mode !== "hist") { noHist(T("Az óránkénti történeti tár most nem érhető el, ezért ez a rész nem jeleníthető meg.", "The hourly history store is not available at the moment, so this section cannot be shown.")); finishConc(c); return; }
      var jobs = [shareHU(Hs, c), complement(Hs, c), inertiaCE(Hs, c)];
      Promise.all(jobs.map(function (p) { return p.catch(function (e) { return { err: e.message }; }); })).then(function () { finishConc(c); });
    }, function () { noHist(T("Az óránkénti történeti tár most nem érhető el, ezért ez a rész nem jeleníthető meg.", "The hourly history store is not available at the moment, so this section cannot be shown.")); finishConc(c); });
  }
  function hourly(Hs, zone, cat, ids) {
    var a = Hs.avail(zone, cat);
    if (!a || a.first == null) return Promise.resolve(null);
    return Hs.query({ zone: zone, cat: cat, res: "h", from: Hs.day(a.first), to: Hs.day(a.last), series: ids, stat: "avg" });
  }
  function shareHU(Hs, c) {
    return hourly(Hs, "HU", "inv_gen", ["inv", "gen"]).then(function (r) {
      if (!r || !r.keys.length) { A.nodata($("dMon"), T("A magyar inverteres arányhoz nincs óránkénti adat.", "There is no hourly data for the Hungarian inverter-based share.")); $("dST").innerHTML = ""; return; }
      var sh = A.invShare(r.series.inv, r.series.gen), by = A.shareByYear(r.keys, sh, THR), bm = A.shareByMonth(r.keys, sh);
      var h = T('<table class="an-tbl"><thead><tr><th>Év</th><th>Érvényes órák</th><th>Legmagasabb arány (%)</th><th>Mikor (helyi idő)</th><th>Medián (%)</th><th>95. percentilis (%)</th>', "<table class=\"an-tbl\"><thead><tr><th>Year</th><th>Valid hours</th><th>Highest share (%)</th><th>When (local time)</th><th>Median (%)</th><th>95th percentile (%)</th>") + THR.map(function (t) { return T("<th>Órák ≥ ", "<th>Hours ≥ ") + t + " %</th>"; }).join("") + "</tr></thead><tbody>";
      by.forEach(function (x) { h += "<tr><td>" + x.y + "</td><td>" + nf(x.n, 0) + "</td><td>" + f1(x.max) + "</td><td>" + esc(when(x.maxAt)) + "</td><td>" + f1(x.p50) + "</td><td>" + f1(x.p95) + "</td>" + THR.map(function (t) { return "<td>" + nf(x.over[t], 0) + "</td>"; }).join("") + "</tr>"; });
      $("dST").innerHTML = h + "</tbody></table>";
      GFChart.line($("dMon"), { labels: bm.map(function (m) { return m.k.slice(0, 4) + "." + m.k.slice(5); }), series: [{ id: "mx", label: T("Legmagasabb óra", "Highest hour"), values: bm.map(function (m) { return m.max; }), color: "var(--c3)" }, { id: "md", label: T("Medián", "Median"), values: bm.map(function (m) { return m.p50; }), color: "var(--c1)" }], unit: "%", dec: 1, zero: true, yMax: 100, height: 320, ticks: bm.map(function (m, i) { return m.k.slice(5) === "01" ? { i: i, label: m.k.slice(0, 4) } : null; }).filter(Boolean), title: T("Az inverteres arány havi legmagasabb és medián értéke, Magyarország", "Monthly highest and median inverter-based share, Hungary"), longLabel: function (i) { return A.monthLong(bm[i].k); } });
      var lastY = by[by.length - 1], fullY = by.filter(function (x) { return x.n >= 8000; }), ref = fullY[fullY.length - 1] || lastY;
      c.pts.push(T("Magyarországon a nap és a szél együtt a közölt termelés legfeljebb ", "In Hungary solar and wind together supplied at most ") + f1(ref.max) + T(" %-át adta egy órában ", " % of published generation in a single hour in ") + ref.y + T("-ben (", " (") + when(ref.maxAt) + T("), és ", "), and reached or exceeded 50 % in ") + nf(ref.over[50], 0) + T(" órában érte el vagy haladta meg az 50 %-ot.", " hours."));
      return r;
    });
  }
  function complement(Hs, c) {
    return Promise.all(ZN.map(function (z) {
      if (!Hs.avail(z, "generation")) return Promise.resolve({ z: z, miss: true });
      return Hs.tier(z, "generation", "d").then(function (t) {
        var keys = [], sol = [], wnd = []; if (!t.series.solar || !t.series.wind) return { z: z, miss: true };
        t.keys.forEach(function (k, i) { if (k >= "2024-01-01") { keys.push(k); sol.push(t.series.solar.avg[i]); wnd.push(t.series.wind.avg[i]); } });
        return { z: z, keys: keys, c: A.complement(keys, sol, wnd) };
      }, function () { return { z: z, miss: true }; });
    })).then(function (rs) {
      var ok = rs.filter(function (r) { return r.c && r.c.ok; });
      if (!ok.length) { A.nodata($("dCT"), T("A nap és a szél napi adatából nincs elég hosszú időszak (legalább 90 nap kell).", "There is not a long enough period of daily solar and wind data (at least 90 days are needed).")); A.nodata($("dSeason"), T("Nincs elég adat.", "Not enough data.")); return; }
      var h = T('<table class="an-tbl"><thead><tr><th>Zóna</th><th>Nap átlag (MW)</th><th>Szél átlag (MW)</th><th>Szél az összegben (%)</th><th>Évszakos korreláció</th><th>Napi (időjárási) korreláció</th><th>Simítás</th><th>Napok</th></tr></thead><tbody>', "<table class=\"an-tbl\"><thead><tr><th>Zone</th><th>Solar average (MW)</th><th>Wind average (MW)</th><th>Wind in the sum (%)</th><th>Seasonal correlation</th><th>Daily (weather) correlation</th><th>Smoothing</th><th>Days</th></tr></thead><tbody>");
      rs.forEach(function (r) { var q = r.c; h += "<tr><td>" + esc(ZNAME[r.z]) + "</td>" + (q && q.ok ? "<td>" + nf(q.avgS, 0) + "</td><td>" + nf(q.avgW, 0) + "</td><td>" + (q.avgS + q.avgW > 0 ? nf(100 * q.avgW / (q.avgS + q.avgW), 0) : T("nincs adat", "no data")) + "</td><td>" + rtxt(q.rSeason) + "</td><td>" + rtxt(q.rDaily) + "</td><td>" + rtxt(q.smooth) + "</td><td>" + nf(q.n, 0) + "</td>" : T('<td colspan="7">nincs elég adat</td>', "<td colspan=\"7\">not enough data</td>")) + "</tr>"; });
      $("dCT").innerHTML = h + "</tbody></table>";
      var sel = ok.some(function (r) { return r.z === "DE_LU"; }) ? "DE_LU" : ok[0].z, zb = $("dZone");
      function draw() {
        var q = ok.filter(function (r) { return r.z === sel; })[0].c, ms = A.mean(q.mS), mw = A.mean(q.mW);
        GFChart.line($("dSeason"), { labels: isEn() ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] : MON, series: [{ id: "s", label: T("Napenergia", "Solar"), values: q.mS.map(function (v) { return v == null || !ms ? null : 100 * v / ms; }), color: "var(--f-solar)" }, { id: "w", label: T("Szél", "Wind"), values: q.mW.map(function (v) { return v == null || !mw ? null : 100 * v / mw; }), color: "var(--f-wind)" }], unit: "%", dec: 0, zero: true, height: 300, title: T("Havi átlagok a saját éves átlag százalékában – ", "Monthly averages as a percentage of the own annual average – ") + ZNAME[sel] });
      }
      zb.innerHTML = "";
      ok.forEach(function (r) {
        var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = ZNAME[r.z]; b.setAttribute("aria-pressed", String(r.z === sel));
        b.addEventListener("click", function () { sel = r.z; Array.prototype.forEach.call(zb.children, function (x) { x.setAttribute("aria-pressed", String(x === b)); }); draw(); });
        zb.appendChild(b);
      });
      draw();
      var by = ok.filter(function (r) { return r.c.rSeason != null; }).sort(function (a, b) { return a.c.rSeason - b.c.rSeason; }), hu = ok.filter(function (r) { return r.z === "HU"; })[0];
      if (by.length) c.pts.push(T("Az évszakos kiegészítés (a havi átlagok korrelációja) a vizsgált zónák közül a legerősebb: ", "Seasonal complementarity (correlation of monthly averages) is strongest among the zones examined in: ") + ZNAME[by[0].z] + " (r = " + rtxt(by[0].c.rSeason) + T("), a leggyengébb: ", "), weakest: ") + ZNAME[by[by.length - 1].z] + " (r = " + rtxt(by[by.length - 1].c.rSeason) + ").");
      if (hu && hu.c.avgS && hu.c.avgW != null) c.pts.push(T("Magyarországon a szél átlagteljesítménye (", "In Hungary the average output of wind (") + nf(hu.c.avgW, 0) + T(" MW) a nap ", " MW) is ") + nf(100 * hu.c.avgW / hu.c.avgS, 0) + T(" %-a (", " % of that of solar (") + nf(hu.c.avgS, 0) + T(" MW).", " MW).") + (hu.c.sdS != null && hu.c.sdSum != null ? T(" A megtisztított napi értékek szórása: nap ", " Standard deviation of the detrended daily values: solar ") + nf(hu.c.sdS, 0) + T(" MW, szél ", " MW, wind ") + nf(hu.c.sdW, 0) + T(" MW, a kettő összege ", " MW, their sum ") + nf(hu.c.sdSum, 0) + T(" MW, vagyis a szél a nap önmagában vett ingadozását ", " MW, so wind ") + (hu.c.sdS >= hu.c.sdSum ? T("", "reduces the variability of solar alone by ") : T("", "increases the variability of solar alone by ")) + nf(Math.abs(hu.c.sdS - hu.c.sdSum), 0) + T(" MW-tal (", " MW (") + nf(100 * Math.abs(hu.c.sdS - hu.c.sdSum) / hu.c.sdS, 0) + (hu.c.sdS >= hu.c.sdSum ? T(" %-kal) csökkenti.", " %).") : T(" %-kal) növeli.", " %).")) : ""));
    });
  }
  function inertiaCE(Hs, c) {
    return Promise.all([hourly(Hs, "CE", "inv_gen", ["inv", "gen"]), hourly(Hs, "CE", "inertia", ["total"])]).then(function (r) {
      if (!r[0] || !r[1]) { A.nodata($("dIn"), T("A kontinentális-európai összegből nincs óránkénti adat.", "There is no hourly data for the continental European total.")); return; }
      var im = {}; r[1].keys.forEach(function (k, i) { im[k] = r[1].series.total[i]; });
      var sh = A.invShare(r[0].series.inv, r[0].series.gen), iner = r[0].keys.map(function (k) { return k in im ? im[k] : null; });
      var bins = A.binBy(sh, iner, 5, 48).filter(function (b) { return b.n > 0; }), pop = bins.filter(function (b) { return b.p50 != null; });
      if (pop.length < 3) { A.nodata($("dIn"), T("Nincs elég óra a sávokhoz.", "There are not enough hours for the bins.")); return; }
      GFChart.line($("dIn"), { labels: pop.map(function (b) { return b.lo + "–" + b.hi + " %"; }), series: [{ id: "m", label: T("Medián", "Median"), values: pop.map(function (b) { return b.p50; }) }], ranges: [{ of: "m", lo: pop.map(function (b) { return b.p10; }), hi: pop.map(function (b) { return b.p90; }), label: T("10–90 %-os sáv", "10–90 % band") }], unit: "GWs", dec: 0, zero: true, height: 320, title: T("Becsült forgó tömeg az inverteres arány szerint – kontinentális-európai terület", "Estimated rotating mass by inverter-based share – continental European area") });
      var lo = pop[0], hi = pop[pop.length - 1];
      $("dInTxt").textContent = T("A sávok: ", "At ") + lo.lo + "–" + lo.hi + T(" % inverteres aránynál ", " % inverter-based share there were ") + nf(lo.n, 0) + T(" óra volt, a becsült forgó tömeg mediánja ", " hours with a median estimated rotating mass of ") + nf(lo.p50, 0) + " GWs; " + hi.lo + "–" + hi.hi + T(" %-nál ", " % there were ") + nf(hi.n, 0) + T(" óra, mediánja ", " hours with a median of ") + nf(hi.p50, 0) + T(" GWs. A két sáv az időszak más-más szakaszait is tükrözi (évszak, terhelés), ezért a különbség nem tisztán az inverteres arány hatása. Részben definíciószerű is: a magasabb inverteres arányhoz kevesebb szinkron termelő tartozik.", " GWs. The two bins also reflect different parts of the period (season, load), so the difference is not purely the effect of the inverter-based share. It is also partly definitional: a higher inverter-based share goes with fewer synchronous generators.");
      c.pts.push(T("A kontinentális-európai területen az inverteres arány ", "In the continental European area the inverter-based share ranged between ") + lo.lo + "–" + lo.hi + T(" % és ", " % and ") + hi.lo + "–" + hi.hi + T(" % között mozgott; a becsült forgó tömeg mediánja a legalsó sávban ", " %; the median estimated rotating mass in the lowest bin was ") + nf(lo.p50, 0) + T(" GWs, a legfelsőben ", " GWs, in the highest ") + nf(hi.p50, 0) + T(" GWs. Az összefüggést az évszak és a terhelés is alakítja, ezért ez nem ok-okozati kapcsolat.", " GWs. Season and load also shape the relationship, so this is not causal."));
    });
  }
"""

E = io.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "adatelemzesek_ar_eu.js"), encoding="utf-8").read()

M = io.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "adatelemzesek_merleg.js"), encoding="utf-8").read()

PAGES = [
    dict(file="napenergia-es-arak.html", topic="Napenergia és árak", title="Mit tesz a napenergia a délutáni maradék terheléssel és az árakkal?",
         lead="Hogyan nő a naperőművi termelés, mi történik a maradék terheléssel és az esti felfutással, és hogyan követi mindezt a HUPX day-ahead ár, a negatív árú órák és a határkeresztező import.",
         desc="A napenergia, a maradék terhelés, az esti rámpa és a day-ahead ár kapcsolata a magyar villamosenergia-rendszerben, valódi ENTSO-E adatból.",
         extra='<script src="../assets/gfhist.js" defer></script>\n', js=A_),
    dict(file="importfuggoseg-2020-2026.html", topic="Import", title="Mekkora részben függ Magyarország az importtól?",
         lead="A nettó import a fogyasztáshoz viszonyítva, az évszakos mintázat, az import származása és az árkülönbségek a szomszédos piacokkal.",
         desc="Magyarország villamosenergia-importfüggősége a fogyasztás és a hazai termelés tükrében, az ENTSO-E fizikai áramlásaiból.",
         extra="", js=B),
    dict(file="termelesi-mix-2020-2026.html", topic="Termelési mix", title="Hogyan változott a magyar villamosenergia-termelés összetétele 2020 és 2026 között?",
         lead="Az atom-, nap-, szél-, gáz-, szén- és egyéb termelés havi GWh-ban és részarányban, a fordulópontokkal. A 2026-os év csak a lezárt hónapokat tartalmazza.",
         desc="A magyar villamosenergia-termelés szerkezetének változása 2020 és 2026 között technológiánként, ENTSO-E adatból.",
         extra="", js=C),
    dict(file="nap-es-szel.html", topic="Nap és szél", title="Mekkora a nap és a szél szerepe a rendszerben, és kiegészítik-e egymást?",
         lead="A napelemes és szélerőművi termelés aránya a fogyasztáshoz képest, a legmagasabb inverteres arány egy-egy órában, a két forrás évszakos és időjárási kiegészítése, és a kapcsolat a becsült forgó tömeggel.",
         desc="A nap- és szélenergia penetrációja, komplementaritása és kapcsolata a forgó tömeggel Magyarországon és a környező zónákban, valódi ENTSO-E adatból.",
         extra='<script src="../assets/gfhist.js" defer></script>\n', js=D),
    dict(file="arak-europaban.html", topic="Árak Európában", title="Mennyivel drágább vagy olcsóbb a villamos energia nálunk, mint a környező zónákban?",
         lead="A magyar day-ahead ár összevetése a szomszédos és a távolabbi európai zónákéval: az utolsó 12 hónap átlaga, a havi magyar felár hőtérképe és az árak együttmozgása.",
         desc="A magyar és az európai day-ahead villamosenergia-árak összevetése zónánként: átlagár, havi felár és árkapcsolat, ENTSO-E adatból.",
         extra="", js=E),
    dict(file="energiamerleg-es-nap.html", topic="Energiamérleg és nap", title="Honnan jön a magyar villamos energia, és mikor lesz a napból negatív ár?",
         lead="A hazai termelés, az import és a fogyasztás 12 hónapos energiamérlege (Sankey-diagram), és a napelemes termelés összefüggése a negatív árú órák számával.",
         desc="A magyar villamosenergia-rendszer 12 hónapos energiamérlege és a napelemes termelés kapcsolata a negatív day-ahead árú órákkal, ENTSO-E adatból.",
         extra='<script src="../assets/gfsankey.js" defer></script>\n', js=M),
]

def main():
    out = os.path.join(ROOT, "adatelemzesek"); os.makedirs(out, exist_ok=True)
    for p in PAGES:
        html = HEAD % dict(p, nav=NAV, extra=p["extra"]) + COMMON + p["js"] + TAIL
        with io.open(os.path.join(out, p["file"]), "w", encoding="utf-8", newline="\n") as f:
            f.write(html)
        print("írva:", p["file"], len(html), "bájt")

if __name__ == "__main__":
    main()
