
  // Árak Európában: a magyar day-ahead ár és a többi zóna összevetése (history.json: months[k].z[zóna] = {avg, neg, corr, same}).
  // A szöveg kétnyelvű (T), nyelvváltáskor az oldal újrarajzolódik.
  var T = function (hu, en) { return window.GFI18n && GFI18n.language === "en" ? en : hu; };
  var NAMES = { HU: ["Magyarország", "Hungary"], AT: ["Ausztria", "Austria"], SK: ["Szlovákia", "Slovakia"], RO: ["Románia", "Romania"], HR: ["Horvátország", "Croatia"], SI: ["Szlovénia", "Slovenia"], RS: ["Szerbia", "Serbia"], CZ: ["Csehország", "Czechia"], DE_LU: ["Németország–Luxemburg", "Germany–Luxembourg"], PL: ["Lengyelország", "Poland"], BG: ["Bulgária", "Bulgaria"], IT_NORD: ["Észak-Olaszország", "Northern Italy"], FR: ["Franciaország", "France"], CH: ["Svájc", "Switzerland"], NL: ["Hollandia", "Netherlands"], BE: ["Belgium", "Belgium"], ES: ["Spanyolország", "Spain"], GR: ["Görögország", "Greece"], PT: ["Portugália", "Portugal"], DK: ["Dánia", "Denmark"], NO: ["Norvégia", "Norway"], SE: ["Svédország", "Sweden"], FI: ["Finnország", "Finland"], EE: ["Észtország", "Estonia"], LV: ["Lettország", "Latvia"], LT: ["Litvánia", "Lithuania"], IE: ["Írország", "Ireland"], UA: ["Ukrajna", "Ukraine"] };
  var isEn = function () { return window.GFI18n && GFI18n.language === "en"; };
  var zn = function (H, z) { var n = NAMES[z]; return n ? n[isEn() ? 1 : 0] : ((H.names && H.names[z]) || z); };
  var zcode = function (z) { return z === "DE_LU" ? "DE" : z === "IT_NORD" ? "IT-N" : z; };
  var MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var monthTxt = function (k) { return isEn() ? MONTH_EN[+k.slice(5) - 1] + " " + k.slice(0, 4) : A.monthLong(k); };
  var hup = function (m) { return m.z && m.z.HU && m.z.HU.avg != null ? m.z.HU.avg : (m.price && m.price.avg != null ? m.price.avg : null); };
  var hneg = function (m) { return m.z && m.z.HU && m.z.HU.neg != null ? m.z.HU.neg : (m.price && m.price.neg_h != null ? m.price.neg_h : 0); };
  var _H = null;
  function run(H) {
    _H = H;
    if (!run.wired) { run.wired = true; document.addEventListener("gf-language", function () { if (_H) try { draw(_H); } catch (e) { A.nodata($("body"), e.message); } }); }
    draw(H);
  }
  function bars(H, rows, huAvg) {
    var max = Math.max.apply(null, rows.map(function (r) { return r.v; }));
    return '<div class="an-hb" role="list">' + rows.map(function (r) {
      return '<div class="an-hbr' + (r.hu ? " an-hbhu" : "") + '" role="listitem"><span class="an-hbn">' + esc(zn(H, r.z)) + '</span><span class="an-hbt"><i style="width:' + (100 * r.v / max).toFixed(1) + '%"></i></span><span class="an-hbv">' + nf(r.v, 0) + " €/MWh</span></div>";
    }).join("") + "</div>";
  }
  function draw(H) {
    var through = A.through(H);
    var all = A.closed(H).filter(function (m) { return hup(m) != null && m.z; });
    var win = all.slice(-12), w24 = all.slice(-24);
    if (all.length < 12) { A.nodata($("body"), T("Az európai árösszevetéshez legalább 12 lezárt hónap magyar és külföldi árára van szükség; jelenleg " + all.length + " van.", "The European price comparison needs at least 12 closed months of Hungarian and foreign prices; there are " + all.length + " now.")); return; }
    var firstK = win[0].k, lastK = win[win.length - 1].k;
    var zs = [], seen = {};
    win.forEach(function (m) { Object.keys(m.z).forEach(function (z) { if (z !== "HU") seen[z] = 1; }); });
    Object.keys(seen).forEach(function (z) {
      var gap = [], px = [], sm = [], co = [], neg = 0;
      win.forEach(function (m) { var o = m.z[z], h = hup(m); if (!o || o.avg == null || h == null) return; gap.push(h - o.avg); px.push(o.avg); if (o.same != null) sm.push(o.same); if (o.corr != null) co.push(o.corr); if (o.neg != null) neg += o.neg; });
      if (gap.length >= 9) zs.push({ z: z, n: gap.length, gap: A.mean(gap), px: A.mean(px), same: sm.length >= 9 ? A.mean(sm) : null, corr: co.length >= 9 ? A.mean(co) : null, neg: neg });
    });
    var huAvg = A.mean(win.map(hup)), huNeg = win.reduce(function (a, m) { return a + hneg(m); }, 0);
    if (zs.length < 4) { A.nodata($("body"), T("A 12 hónapos összevetéshez legalább négy külföldi zóna teljes (legalább 9 hónapos) ára kell; jelenleg " + zs.length + " van.", "The 12-month comparison needs at least four foreign zones with at least 9 months of prices; there are " + zs.length + " now.")); return; }
    zs.sort(function (a, b) { return b.gap - a.gap; });
    var cheaper = zs.filter(function (r) { return r.gap > 0; }), dearer = zs.filter(function (r) { return r.gap < 0; }).reverse();
    var top = zs[0], coupled = zs.filter(function (r) { return r.corr != null; }).sort(function (a, b) { return b.corr - a.corr; })[0];
    var period = monthTxt(firstK) + " – " + monthTxt(lastK);
    A.meta($("meta"), { period: period, through: through, source: T("ENTSO-E Transparency Platform (day-ahead árak, havi átlag)", "ENTSO-E Transparency Platform (day-ahead prices, monthly average)"), kinds: ["measured", "calculated"] });
    keys([
      { v: nf(huAvg, 0), u: "€/MWh", label: T("A magyar day-ahead átlagár az utolsó 12 lezárt hónapban", "Average Hungarian day-ahead price over the last 12 closed months"), note: period },
      { v: cheaper.length + " / " + zs.length, u: "", label: T("zónában volt olcsóbb a villamos energia, mint nálunk", "zones had cheaper electricity than Hungary"), note: T("A legnagyobb különbség: ", "Largest gap: ") + zn(H, top.z) + ", " + nf(top.gap, 0) + " €/MWh" },
      coupled ? { v: nf(coupled.corr, 2), u: "", label: T("az óránkénti árak korrelációja a legszorosabban együttmozgó zónával (" + zn(H, coupled.z) + ")", "correlation of hourly prices with the zone that moves most closely with Hungary (" + zn(H, coupled.z) + ")"), note: T("Havi Pearson-korrelációk átlaga; leíró együttjárás. Nem jelenti az árak azonosságát.", "Mean of monthly Pearson correlations; descriptive co-movement. It does not mean identical prices.") } : { v: null, label: T("az árak korrelációja", "price correlation") }
    ]);
    var body = sec(T("Mennyibe kerül a villamos energia nálunk és a szomszédoknál?", "What does electricity cost here and in neighbouring zones?"),
      "<p>" + esc(T("A day-ahead átlagár zónánként az utolsó 12 lezárt hónapban, az olcsóbbtól a drágábbig. A narancssárga sáv Magyarország.", "Average day-ahead price by zone over the last 12 closed months, from cheapest to most expensive. The orange bar is Hungary.")) + "</p>" +
      '<figure class="an-fig"><div id="eBar"></div><figcaption>' + esc(T("Átlagos day-ahead ár, €/MWh. Mért adatból számított érték; nem a fogyasztók által fizetett végső ár.", "Average day-ahead price, €/MWh. Calculated from measured data; not the final price paid by consumers.")) + "</figcaption></figure>");
    body += sec(T("Mikor volt nagy a magyar felár?", "When was the Hungarian premium large?"),
      "<p>" + esc(T("A havi átlagár-különbség (magyar mínusz zóna), €/MWh, az utolsó 24 lezárt hónapban. A meleg színű cella: nálunk drágább volt; a hideg: nálunk olcsóbb. Az üres cella hiányzó adat, nem nulla. A keretezett cella a legnagyobb, a szaggatottan keretezett a legkisebb érték.", "Monthly average price gap (Hungary minus zone), €/MWh, over the last 24 closed months. A warm cell means more expensive here; a cool one means cheaper here. An empty cell is missing data, not zero. The solid outline marks the largest value, the dashed one the smallest.")) + "</p>" + fig("eHeat", ""));
    body += sec(T("Mennyire követik egymást az árak?", "How closely do prices move together?"),
      "<p>" + esc(T("Minden pont egy zóna. A vízszintes tengelyen az óránkénti árak havi Pearson-korrelációjának átlaga látszik a magyar árral (1 = tökéletes együttmozgás), a függőlegesen az átlagos magyar felár. A jobbra álló zónák ára a miénkkel együtt mozog; ez nem jelenti, hogy az ár azonos: a felár ugyanakkor lehet jelentős. A korreláció leíró összefüggés, nem ok-okozati kapcsolat.", "Each point is a zone. The horizontal axis is the mean of monthly Pearson correlations of hourly prices with the Hungarian price (1 = perfect co-movement), the vertical axis the average Hungarian premium. Zones further right move together with our price; this does not mean the price is identical, and the premium can still be large. Correlation is a descriptive association, not causation.")) + "</p>" + fig("eSc", ""));
    body += sec(T("Hol és mikor voltak negatív árú órák?", "Where and when were there negative-price hours?"),
      "<p>" + esc(T("A negatív árú órák száma havonta, zónánként, az utolsó 24 lezárt hónapban. Negatív áron a termelők fizetnek azért, hogy villamos energiát adhassanak le: ez jellemzően a napos, szeles, alacsony fogyasztású órákban fordul elő. Az üres cella hiányzó adat, nem nulla.", "Number of negative-price hours per month and zone over the last 24 closed months. At a negative price producers pay to feed electricity in; this typically happens in sunny, windy, low-demand hours. An empty cell is missing data, not zero.")) + "</p>" + fig("eNeg", ""));
    var pts = [];
    pts.push(T("Az utolsó 12 lezárt hónapban (" + period + ") a magyar day-ahead átlagár " + nf(huAvg, 0) + " €/MWh volt; a vizsgált " + zs.length + " zóna közül " + cheaper.length + "-ban volt olcsóbb a villamos energia.", "Over the last 12 closed months (" + period + ") the Hungarian day-ahead average was " + nf(huAvg, 0) + " €/MWh; electricity was cheaper in " + cheaper.length + " of the " + zs.length + " zones examined."));
    if (top.gap > 0) pts.push(T("A legnagyobb átlagos különbség " + zn(H, top.z) + " irányában volt: ott átlagosan " + nf(top.px, 0) + " €/MWh volt az ár, " + nf(top.gap, 0) + " €/MWh-val (" + nf(100 * top.gap / huAvg, 0) + " %-kal) a magyar alatt.", "The largest average gap was towards " + zn(H, top.z) + ": its average price was " + nf(top.px, 0) + " €/MWh, " + nf(top.gap, 0) + " €/MWh (" + nf(100 * top.gap / huAvg, 0) + " %) below the Hungarian one."));
    if (dearer.length) pts.push(T("Nálunk olcsóbb volt a villamos energia a következő zónákban: " + dearer.slice(0, 4).map(function (r) { return zn(H, r.z) + " (" + nf(-r.gap, 0) + " €/MWh)"; }).join(", ") + ".", "Electricity was cheaper here than in: " + dearer.slice(0, 4).map(function (r) { return zn(H, r.z) + " (" + nf(-r.gap, 0) + " €/MWh)"; }).join(", ") + "."));
    else pts.push(T("Egyik vizsgált zónában sem volt drágább az átlagár, mint nálunk.", "None of the zones examined had a higher average price than Hungary."));
    if (coupled) pts.push(T("A magyar árral az óránkénti árak korrelációja " + zn(H, coupled.z) + " zónában a legnagyobb (" + nf(coupled.corr, 2) + ")" + (coupled.same != null ? "; az órák " + nf(coupled.same, 0) + " %-ában a két ár ténylegesen azonos volt" : "") + ".", "Hourly prices correlate most strongly with the Hungarian price in " + zn(H, coupled.z) + " (" + nf(coupled.corr, 2) + ")" + (coupled.same != null ? "; in " + nf(coupled.same, 0) + " % of hours the two prices were actually identical" : "") + "."));
    var negz = zs.slice().sort(function (a, b) { return b.neg - a.neg; })[0];
    pts.push(T("Negatív árú óra Magyarországon " + nf(huNeg, 0) + " volt az időszakban; a vizsgált zónák közül a legtöbb " + zn(H, negz.z) + " területén (" + nf(negz.neg, 0) + ").", "Hungary had " + nf(huNeg, 0) + " negative-price hours in the period; among the zones examined the most was in " + zn(H, negz.z) + " (" + nf(negz.neg, 0) + ")."));
    body += sec(T("Megállapítások", "Findings"), conc(pts));
    body += sec(T("Módszer", "Method"), '<p class="an-note">' + esc(T("Az ár az ENTSO-E nap előtti (day-ahead) piaci ára ajánlati zónánként; a havi átlag az óránkénti árakból készül. A magyar felár a magyar és a zóna havi átlagának különbsége; a 12 hónapos érték ezek átlaga azokból a hónapokból, ahol mindkét ár ismert (legalább 9 hónap kell). A korreláció az óránkénti árak havi Pearson-együtthatója, amelyet 12 hónapra átlagolunk (legalább 9 hónap kell). Az „azonos ár” aránya azon órák hányada, ahol a két ár 0,01 €/MWh-nál kisebb mértékben tér el. Az átlagár nem fogyasztással súlyozott, és nem a végső fogyasztói ár: abban nincs benne a hálózati díj, az adó és a kereskedői árrés.", "Prices are the ENTSO-E day-ahead market prices per bidding zone; the monthly average is built from hourly prices. The Hungarian premium is the difference between the Hungarian and the zone's monthly average; the 12-month value averages the months where both prices are known (at least 9 months are required). The correlation is the monthly Pearson coefficient of hourly prices, averaged over 12 months (at least 9 months required). The “same price” share is the fraction of hours where the two prices differ by less than 0.01 €/MWh. The average is not consumption-weighted and is not the final consumer price: it excludes network charges, taxes and supplier margins.")) + "</p>");
    $("body").innerHTML = body;
    src([T("ENTSO-E Transparency Platform: day-ahead árak (A44) ajánlati zónánként, havi összesítés a history.json-ban. Mért adatból számított érték.", "ENTSO-E Transparency Platform: day-ahead prices (A44) per bidding zone, monthly aggregation in history.json. Calculated from measured data."),
      T("A többzónás országoknál (Dánia, Norvégia, Svédország) az ENTSO-E zónánkénti ára szerepel; Írország az egységes ír piac ára. Ahol egy zóna ára egy hónapból hiányzik, ott nincs érték.", "For multi-zone countries (Denmark, Norway, Sweden) the zone prices from ENTSO-E are used; Ireland is the single all-island market. Where a zone's price is missing for a month there is no value."),
      T("Csak euróban közölt ár szerepel: Ukrajna árát az ENTSO-E hrivnyában, Lengyelországét (2019 novemberéig), Romániáét (2021 júniusáig) és Bulgáriáét (2022 januárjáig) saját pénznemben közölte. Átváltást nem végzünk, ezért ezek hiányzó adatok.", "Only prices published in euros are used: ENTSO-E published Ukraine's price in hryvnia, and Poland's (until November 2019), Romania's (until June 2021) and Bulgaria's (until January 2022) in national currency. We do not convert currencies, so these are treated as missing."),
      T("Egy zóna csak akkor szerepel, ha a 12 hónapból legalább 9-ben megvan az ára. Ezért egyes, újabban bevont zónák (hiányos árú hónapok miatt) még nem látszanak.", "A zone is included only if its price exists for at least 9 of the 12 months. Some recently added zones with incomplete prices are therefore not shown yet."),
      T("Adatok állása: " + monthTxt(through) + ".", "Data through: " + monthTxt(through) + ".")]);
    var barRows = zs.map(function (r) { return { z: r.z, v: r.px, hu: false }; }).concat([{ z: "HU", v: huAvg, hu: true }]).sort(function (a, b) { return a.v - b.v; });
    $("eBar").innerHTML = bars(H, barRows, huAvg);
    var hz = zs.map(function (r) { return r.z; });
    GFChart.heat($("eHeat"), { rowLabels: hz.map(function (z) { return zcode(z); }), colLabels: w24.map(function (m) { return m.k.slice(2, 4) + "/" + m.k.slice(5); }), values: hz.map(function (z) { return w24.map(function (m) { var o = m.z[z], h = hup(m); return o && o.avg != null && h != null ? h - o.avg : null; }); }), diverging: true, unit: "€/MWh", dec: 0, height: Math.max(300, 22 * hz.length), title: T("Magyar felár zónánként és havonta", "Hungarian premium by zone and month"), extremes: true });
    var nz = ["HU"].concat(hz).filter(function (z) { return w24.some(function (m) { return m.z[z] && m.z[z].neg != null; }); });
    var tot = {}; nz.forEach(function (z) { tot[z] = w24.reduce(function (a, m) { return a + (m.z[z] && m.z[z].neg != null ? m.z[z].neg : 0); }, 0); });
    nz.sort(function (a, b) { return tot[b] - tot[a]; });
    GFChart.heat($("eNeg"), { rowLabels: nz.map(function (z) { return zcode(z); }), colLabels: w24.map(function (m) { return m.k.slice(2, 4) + "/" + m.k.slice(5); }), values: nz.map(function (z) { return w24.map(function (m) { var o = m.z[z]; return o && o.neg != null ? o.neg : null; }); }), unit: T("óra", "hours"), dec: 0, height: Math.max(300, 22 * nz.length), title: T("Negatív árú órák havonta és zónánként", "Negative-price hours per month and zone"), extremes: true });
    var sp = zs.filter(function (r) { return r.corr != null; }).map(function (r) { return { x: r.corr, y: r.gap, z: r.z }; });
    GFChart.scatter($("eSc"), { points: sp, xLabel: T("Óránkénti ár-korreláció a magyar árral (havi átlag)", "Hourly price correlation with the Hungarian price (monthly mean)"), xDec: 2, yLabel: T("Átlagos magyar felár", "Average Hungarian premium"), yUnit: "€/MWh", pointText: function (p) { return zcode(p.z); }, pointLabel: function (p) { return zn(H, p.z); }, trend: false, minCorrelationPoints: 999, height: 380, title: T("Árak együttmozgása és árkülönbség zónánként", "Price co-movement and price gap by zone") });
  }
