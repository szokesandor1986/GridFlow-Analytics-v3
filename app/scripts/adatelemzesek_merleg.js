  // Energiamérleg és nap: (1) honnan jön és hová megy a villamos energia egy 12 hónapos időszakban (Sankey, GWh),
  // (2) a naperőművi termelés és a negatív árú órák havi összefüggése. history.json: months[k] = {gen{…}, load_gwh, imp_gwh, border{…}, price{neg_h}}.
  // A szöveg kétnyelvű (T), nyelvváltáskor az oldal újrarajzolódik.
  var T = function (hu, en) { return window.GFI18n && GFI18n.language === "en" ? en : hu; };
  var isEn = function () { return window.GFI18n && GFI18n.language === "en"; };
  var LAB_EN = { nuclear: "Nuclear", gas: "Natural gas", coal: "Coal and lignite", solar: "Solar", wind: "Wind", bio: "Biomass", hydro: "Hydro", other: "Other" };
  var CN = { AT: ["Ausztria", "Austria"], SK: ["Szlovákia", "Slovakia"], UA: ["Ukrajna", "Ukraine"], RO: ["Románia", "Romania"], RS: ["Szerbia", "Serbia"], HR: ["Horvátország", "Croatia"], SI: ["Szlovénia", "Slovenia"] };
  var ADJ = { AT: ["az osztrák", "Austrian"], SK: ["a szlovák", "Slovak"], UA: ["az ukrán", "Ukrainian"], RO: ["a román", "Romanian"], RS: ["a szerb", "Serbian"], HR: ["a horvát", "Croatian"], SI: ["a szlovén", "Slovenian"] };
  var pc = function (v) { return nf(Math.abs(v) < 0.05 ? 0 : v, 1); };
  var BORDERS = ["AT", "SK", "UA", "RO", "RS", "HR", "SI"];
  var MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var monthTxt = function (k) { return isEn() ? MONTH_EN[+k.slice(5) - 1] + " " + k.slice(0, 4) : A.monthLong(k); };
  var glabel = function (g) { return isEn() ? LAB_EN[g] : A.LABEL[g]; };
  var cname = function (c) { return CN[c][isEn() ? 1 : 0]; };
  var _H = null;
  function run(H) {
    _H = H;
    if (!run.wired) { run.wired = true; document.addEventListener("gf-language", function () { if (_H) try { draw(_H); } catch (e) { A.nodata($("body"), e.message); } }); }
    draw(H);
  }
  // Egy hónap akkor mérlegképes, ha mind a nyolc termelési csoport, a fogyasztás és a nettó import megvan, mind a hét határ szerepel,
  // és a mérleg nem tér el a fogyasztás 10 %-ánál jobban (különben a határadat hiányos vagy hibás, és a hónap kimarad).
  function balanceOk(m) {
    var g = A.genTotal(m);
    if (g == null || m.load_gwh == null || m.imp_gwh == null || !m.load_gwh || !m.border) return false;
    for (var i = 0; i < BORDERS.length; i++) if (m.border[BORDERS[i]] == null) return false;
    return Math.abs(g + m.imp_gwh - m.load_gwh) <= 0.10 * m.load_gwh;
  }
  // A legutóbbi 12 egymást követő lezárt hónap, amelyik mind mérlegképes (null, ha nincs ilyen).
  function balanceWindow(closed) {
    for (var e = closed.length; e >= 12; e--) {
      var w = closed.slice(e - 12, e), ok = true;
      for (var i = 0; i < 12; i++) if (!balanceOk(w[i]) || (i && +w[i].k.slice(0, 4) * 12 + w[i].mo !== +w[i - 1].k.slice(0, 4) * 12 + w[i - 1].mo + 1)) { ok = false; break; }
      if (ok) return w;
    }
    return null;
  }
  function draw(H) {
    if (!window.GFSankey) { setTimeout(function () { draw(H); }, 30); return; }
    var through = A.through(H), closed = A.closed(H);
    var win = balanceWindow(closed);
    var latest12 = closed.slice(-12);
    var sc = closed.filter(function (m) { return m.y >= 2020 && m.gen && m.gen.solar != null && m.price && m.price.neg_h != null; });
    if (!win && sc.length < 12) { A.nodata($("body"), T("Az energiamérleghez 12 egymást követő, hiánytalan (mind a hét határt tartalmazó) hónap, a szórásdiagramhoz legalább 12 hónap napenergia- és árad kell; jelenleg egyik sem áll rendelkezésre.", "The energy balance needs 12 consecutive complete months (all seven borders), and the scatter plot at least 12 months of solar and price data; neither is available yet.")); return; }
    var body = "", keyItems = [], pts = [], srcs = [];
    var period = "";

    // ------------------------------------------------------------ 1. energiamérleg
    var sum = null;
    if (win) {
      sum = { gen: {}, genT: 0, bord: {}, imp: 0, load: 0 };
      A.GROUPS.forEach(function (g) { sum.gen[g] = 0; });
      BORDERS.forEach(function (c) { sum.bord[c] = 0; });
      win.forEach(function (m) {
        A.GROUPS.forEach(function (g) { sum.gen[g] += m.gen[g]; sum.genT += m.gen[g]; });
        BORDERS.forEach(function (c) { sum.bord[c] += m.border[c]; });
        sum.imp += m.imp_gwh; sum.load += m.load_gwh;
      });
      var bordNet = BORDERS.reduce(function (a, c) { return a + sum.bord[c]; }, 0);
      var resid = sum.load - sum.genT - sum.imp;
      var wk0 = win[0].k, wk1 = win[11].k;
      period = monthTxt(wk0) + " – " + monthTxt(wk1);
      var stale = wk1 !== (closed[closed.length - 1] || {}).k;
      var model = {
        gen: A.GROUPS.map(function (g) { return { key: g, label: glabel(g), mw: sum.gen[g], color: "var(--f-" + g + ")" }; }),
        borders: BORDERS.map(function (c) { return { code: c, name: cname(c), net: sum.bord[c] }; }),
        load: sum.load, residual: resid,
        txt: { imp: T("Import: ", "Import: "), exp: T("Export: ", "Export: "), load: T("Hazai fogyasztás", "Domestic consumption"), loadShort: T("Fogyasztás", "Consumption"), res: T("Mérlegkülönbség", "Balance difference"), resShort: T("Különbözet", "Balance diff.") }
      };
      var impShare = A.share(sum.imp, sum.load), solShare = A.share(sum.gen.solar, sum.genT);
      keyItems.push({ v: nf(impShare, 1), u: "%", label: T("a nettó import a fogyasztás százalékában, ", "net imports as a share of consumption, ") + period, note: T("Pozitív: nettó import; negatív: nettó export.", "Positive: net import; negative: net export.") });
      keyItems.push({ v: nf(solShare, 1), u: "%", label: T("a napenergia részaránya a jelentett hazai termelésben", "solar share of reported domestic generation"), note: period });
      body += sec(T("Honnan jön és hová megy a villamos energia?", "Where does electricity come from and where does it go?"),
        "<p>" + esc(T("A bal oldalon a jelentett hazai termelés technológiánként és a határokon beérkező nettó import, a jobb oldalon a hazai fogyasztás és a kimenő nettó export. A sáv szélessége az energiával (GWh) arányos; az időszak: ", "On the left: reported domestic generation by technology and net imports across the borders; on the right: domestic consumption and net exports. Band width is proportional to energy (GWh); period: ") + period + ".") + "</p>" +
        (stale ? '<p class="an-note">' + esc(T("A legutóbbi 12 lezárt hónapra (" + monthTxt(latest12[0].k) + " – " + monthTxt(latest12[11].k) + ") a mérleg még nem számítható megbízhatóan, mert valamelyik hónap határáramlási adata hiányos; ezért az utolsó hiánytalan 12 hónap látszik.", "The balance cannot yet be calculated reliably for the latest 12 closed months (" + monthTxt(latest12[0].k) + " – " + monthTxt(latest12[11].k) + ") because border-flow data are incomplete in some month; the latest complete 12 months are shown instead.")) + "</p>" : "") +
        '<figure class="an-fig"><div id="mSk" class="an-sk"></div><figcaption>' + esc(T("Energiamérleg GWh-ban, 12 hónap összege. A források a nyolc jelentett termelési csoport és a határonkénti nettó import; a mérlegkülönbség a fogyasztás és a források eltérése, nem mért érték.", "Energy balance in GWh, 12-month total. Sources are the eight reported generation groups and net imports by border; the balance difference is the gap between consumption and sources, not a measured value.")) + '</figcaption></figure>' +
        '<div class="an-tw" id="mTbl"></div>');
      pts.push(T("A 12 hónapban (" + period + ") a jelentett hazai termelés " + nf(sum.genT, 0) + " GWh, a nettó import " + nf(sum.imp, 0) + " GWh, a fogyasztás " + nf(sum.load, 0) + " GWh volt.", "Over the 12 months (" + period + ") reported domestic generation was " + nf(sum.genT, 0) + " GWh, net imports " + nf(sum.imp, 0) + " GWh and consumption " + nf(sum.load, 0) + " GWh."));
      pts.push(T("A mérlegkülönbség " + nf(resid, 0) + " GWh (a fogyasztás " + pc(100 * resid / sum.load) + " %-a): a jelentés nem tartalmaz minden termelőt és fogyasztót, a szivattyús tárolás és a hálózati veszteség sem külön tétel.", "The balance difference is " + nf(resid, 0) + " GWh (" + pc(100 * resid / sum.load) + " % of consumption): the reporting does not cover every producer and consumer, and pumped storage and grid losses are not separate items."));
      var big = BORDERS.slice().sort(function (a, b) { return Math.abs(sum.bord[b]) - Math.abs(sum.bord[a]); })[0];
      pts.push(T("A legnagyobb nettó áramlás " + ADJ[big][0] + " határon volt: " + nf(sum.bord[big], 0) + " GWh (" + (sum.bord[big] >= 0 ? "import" : "export") + ").", "The largest net flow was across the " + ADJ[big][1] + " border: " + nf(sum.bord[big], 0) + " GWh (" + (sum.bord[big] >= 0 ? "import" : "export") + ")."));
    } else {
      body += sec(T("Honnan jön és hová megy a villamos energia?", "Where does electricity come from and where does it go?"),
        '<div class="nodata">' + esc(T("Az energiamérleg 12 egymást követő, hiánytalan hónapot kíván: mind a nyolc termelési csoport, a fogyasztás és mind a hét határ nettó áramlása kell hozzá, és a mérlegnek 10 %-on belül kell zárnia. Jelenleg nincs ilyen időszak a havi adatokban.", "The energy balance needs 12 consecutive complete months: all eight generation groups, consumption and net flows on all seven borders, with a balance closing within 10 %. No such period exists in the monthly data yet.")) + "</div>");
    }

    // ------------------------------------------------------------ 2. nap és negatív árak
    if (sc.length >= 12) {
      var xs = sc.map(function (m) { return m.gen.solar; }), ys = sc.map(function (m) { return m.price.neg_h; });
      var r = A.pearson(xs, ys, 12), lastY = sc[sc.length - 1].y;
      var top = sc.slice().sort(function (a, b) { return b.price.neg_h - a.price.neg_h; });
      var labelled = {}; top.slice(0, 3).forEach(function (m) { labelled[m.k] = 1; });
      var l12 = sc.slice(-12), p12 = sc.slice(-24, -12);
      var n12 = l12.reduce(function (a, m) { return a + m.price.neg_h; }, 0);
      var n12p = p12.length === 12 ? p12.reduce(function (a, m) { return a + m.price.neg_h; }, 0) : null;
      keyItems.push({ v: nf(n12, 0), u: T("óra", "hours"), label: T("negatív day-ahead árú óra az utolsó 12 lezárt hónapban", "negative day-ahead price hours in the last 12 closed months"), note: n12p != null ? T("Az előző 12 hónapban: " + nf(n12p, 0) + " óra.", "In the previous 12 months: " + nf(n12p, 0) + " hours.") : monthTxt(l12[0].k) + " – " + monthTxt(l12[11].k) });
      body += sec(T("Mikor lesz a napból negatív ár?", "When does solar turn into a negative price?"),
        "<p>" + esc(T("Minden pont egy lezárt hónap: a vízszintes tengelyen a jelentett napelemes termelés (GWh), a függőlegesen a negatív day-ahead árú órák száma. A kiemelt pontok az utolsó (" + lastY + ".) év hónapjai; a feliratos pontok a három legtöbb negatív órás hónap.", "Each point is a closed month: solar generation reported (GWh) on the horizontal axis, hours with a negative day-ahead price on the vertical axis. Highlighted points are months of the latest year (" + lastY + "); labelled points are the three months with the most negative hours.")) + "</p>" +
        '<figure class="an-fig"><div id="mSc"></div><figcaption>' + esc(T("Forrás: ENTSO-E, tény termelés és day-ahead ár, havi összesítés. A jelentett napelemes termelés nem tartalmazza a háztartási méretű rendszereket.", "Source: ENTSO-E, actual generation and day-ahead prices, monthly totals. Reported solar generation excludes household-scale systems.")) + "</figcaption></figure>");
      if (r != null) pts.push(T("A havi napelemes termelés és a negatív árú órák száma között a Pearson-korreláció " + nf(r, 2) + " (" + sc.length + " hónap). Ez együttmozgást mutat, nem okozatot: a negatív árakat a hazai és a szomszédos zónák napelemes termelése, a hétvégék és a kereslet együtt alakítja.", "The Pearson correlation between monthly solar generation and negative-price hours is " + nf(r, 2) + " (" + sc.length + " months). This shows co-movement, not causation: negative prices are shaped jointly by solar output at home and in neighbouring zones, weekends and demand."));
      pts.push(T("A legtöbb negatív árú órát " + monthTxt(top[0].k) + " hozta (" + nf(top[0].price.neg_h, 0) + " óra, " + nf(top[0].gen.solar, 0) + " GWh jelentett napelemes termelés mellett).", "The most negative-price hours came in " + monthTxt(top[0].k) + " (" + nf(top[0].price.neg_h, 0) + " hours, with " + nf(top[0].gen.solar, 0) + " GWh of reported solar generation)."));
    } else {
      body += sec(T("Mikor lesz a napból negatív ár?", "When does solar turn into a negative price?"), '<div class="nodata">' + esc(T("A szórásdiagramhoz legalább 12 lezárt hónap napelemes termelése és negatívár-óraszáma kell; jelenleg " + sc.length + " van.", "The scatter plot needs solar generation and negative-price hours for at least 12 closed months; currently " + sc.length + " are available.")) + "</div>");
    }
    A.meta($("meta"), { period: period || (sc.length ? monthTxt(sc[0].k) + " – " + monthTxt(sc[sc.length - 1].k) : ""), through: through, source: T("ENTSO-E Transparency Platform (termelés, fogyasztás, fizikai határáramlás, day-ahead ár)", "ENTSO-E Transparency Platform (generation, load, physical cross-border flows, day-ahead prices)"), kinds: ["measured", "calculated"] });
    keys(keyItems);
    body += sec(T("Megállapítások", "Findings"), pts.length ? conc(pts) : "<p>" + esc(T("Nincs elég adat a megállapításokhoz.", "Not enough data for findings.")) + "</p>");
    body += sec(T("Értelmezés", "Interpretation"), "<p>" + esc(T("A mérleg azt mutatja, hogy a hazai termelés és az import együtt fedezi a fogyasztást, és mekkora részt tesz ki ebből a napenergia. A negatív árak nem a termelés nagyságából önmagában, hanem abból adódnak, hogy napos, kis fogyasztású órákban a termelés a hazai és a szomszédos piacokon egyszerre nagy, a kereskedelem pedig a határkapacitások miatt nem tudja elvezetni.", "The balance shows how domestic generation and imports together cover consumption, and how much of it is solar. Negative prices do not follow from generation volume alone: they arise when, in sunny low-demand hours, generation is high at home and in neighbouring markets at once and cross-border trade cannot carry it away because of limited capacity.")) + "</p>");
    $("body").innerHTML = body;
    srcs = [
      T("ENTSO-E Transparency Platform: tény termelés típusonként, tény fogyasztás, fizikai határáramlások és day-ahead árak, a GridFlow havi összesítésében (history.json). Mért adat; a havi GWh érték számított (átlagteljesítmény × a hónap órái).", "ENTSO-E Transparency Platform: actual generation by type, actual load, physical cross-border flows and day-ahead prices, in the GridFlow monthly aggregate (history.json). Measured data; monthly GWh values are calculated (average power × hours of the month)."),
      T("Egy hónap csak akkor kerül az energiamérlegbe, ha mind a nyolc termelési csoport, a fogyasztás és mind a hét határ nettó áramlása megvan, és a mérleg a fogyasztás 10 %-ánál jobban nem tér el. A hiányzó adat nem nulla: az ilyen hónap kimarad, és az ábra az utolsó hiánytalan 12 hónapot mutatja.", "A month enters the energy balance only if all eight generation groups, consumption and net flows on all seven borders are present and the balance is within 10 % of consumption. Missing data is not zero: such a month is skipped and the figure shows the latest complete 12 months."),
      T("A határáramlás a fizikai nettó áramlás: pozitív az import, negatív az export. Az országos nettó import a hét határ összege.", "Cross-border flow is the physical net flow: positive is import, negative is export. National net import is the sum over the seven borders."),
      T("A jelentett termelés nem a teljes hazai termelés: a háztartási méretű kiserőművek és a kisebb, elosztói hálózatra kapcsolt egységek nagy része nem szerepel benne. A napenergia részaránya ezért alsó becslés a tényleges részarányra.", "Reported generation is not total domestic generation: household-scale plants and most smaller units on distribution grids are not included. The solar share is therefore a lower bound of the actual share."),
      T("A napelemes termelés és a negatív árú órák korrelációja nem okozati kapcsolat. A negatív ár a day-ahead piaci zóna ára, nem a végfelhasználók ára.", "The correlation between solar generation and negative-price hours is not causation. A negative price is a day-ahead market-zone price, not what end users pay.")
    ];
    src(srcs);

    // ------------------------------------------------------------ rajzolás
    if (win) {
      GFSankey.mount($("mSk"), model, { unit: " GWh", dec: 0, txt: { aria: T("Energiamérleg a 12 hónapos időszakra: a hazai termelés és az import a fogyasztásba és az exportba megy. A pontos értékek az ábra alatti táblázatban vannak.", "Energy balance for the 12-month period: domestic generation and imports go to consumption and exports. Exact values are in the table below the figure."), mid: T("magyar villamosenergia-rendszer", "Hungarian power system"), midC: T("rendszer", "system"), src: T("Források: termelés és import", "Sources: generation and imports"), srcC: T("Források", "Sources"), use: T("Felhasználás: fogyasztás és export", "Use: consumption and exports"), useC: T("Felhasználás", "Use"), resNote: T(" (számított különbözet)", " (calculated difference)") } });
      GFChart.download($("mSk"), $("mSk").querySelector("svg"), T("Energiamérleg, ", "Energy balance, ") + period, "GWh");
      var rows = GFSankey.nodes(model);
      var th = '<table class="an-tbl"><thead><tr><th>' + esc(T("Tétel", "Item")) + "</th><th>GWh</th><th>" + esc(T("Arány", "Share")) + "</th></tr></thead>";
      th += '<tbody><tr><th colspan="3" scope="colgroup">' + esc(T("Források", "Sources")) + "</th></tr>";
      rows.L.forEach(function (n) { th += "<tr><td>" + esc(n.label) + "</td><td>" + nf(n.mw, 0) + "</td><td>" + nf(100 * n.mw / rows.sumL, 1) + " %</td></tr>"; });
      th += '<tr><th colspan="3" scope="colgroup">' + esc(T("Felhasználás", "Use")) + "</th></tr>";
      rows.R.forEach(function (n) { th += "<tr><td>" + esc(n.label) + "</td><td>" + nf(n.mw, 0) + "</td><td>" + nf(100 * n.mw / rows.sumR, 1) + " %</td></tr>"; });
      $("mTbl").innerHTML = th + "</tbody></table>";
    }
    if (sc.length >= 12) {
      var sp = sc.map(function (m) { return { x: m.gen.solar, y: m.price.neg_h, k: m.k, hl: m.y === lastY, color: m.y === lastY ? "var(--c2, #e8903c)" : null }; });
      GFChart.scatter($("mSc"), { points: sp, xLabel: T("Jelentett napelemes termelés havonta", "Reported solar generation per month"), xUnit: "GWh", xDec: 0, yLabel: T("Negatív árú órák száma", "Negative-price hours"), yUnit: T("óra", "h"), pointText: function (p) { return labelled[p.k] ? monthTxt(p.k) : ""; }, pointLabel: function (p) { return monthTxt(p.k); }, trend: false, minCorrelationPoints: 999, height: 380, title: T("Napelemes termelés és negatív árú órák havonta", "Solar generation and negative-price hours by month") });
    }
  }
