/* GridFlow – GFPulse: a nap egy pillantásra.
   Egymondatos összefoglaló, ellátási sáv, változás az előző órához, „mikor olcsó a villamos energia” órarács, árnaptár, éjszakai égbolt.
   Hiányzó adat nem nulla: amiről nincs adat, arról nem állítunk semmit. A szövegek itt, két nyelven élnek (data-i18n-ignore). */
(function (root) {
  "use strict";
  var P = root.GFPulse = root.GFPulse || {};
  var H = 36e5;

  function num(v) { return typeof v === "number" && isFinite(v); }

  /* Ellátási mix: a közölt termelés csoportonként és a nettó behozatal (ha minden határ közölt és behozatal van).
     A részarányok a sáv egészére vonatkoznak. */
  P.mix = function (m) {
    if (!m || !m.genN) return null;
    var parts = m.gen.filter(function (g) { return num(g.mw) && g.mw > 0; })
      .map(function (g) { return { key: g.key, label: g.label, mw: g.mw }; })
      .sort(function (a, b) { return b.mw - a.mw; });
    var imp = m.netComplete && num(m.net) && m.net > 0 ? m.net : null;
    if (imp != null) parts.push({ key: "import", label: "Nettó behozatal", mw: imp });
    var total = parts.reduce(function (s, p) { return s + p.mw; }, 0);
    if (!total) return null;
    parts.forEach(function (p) { p.share = 100 * p.mw / total; });
    return { parts: parts, total: total, complete: !!m.genComplete, netComplete: !!m.netComplete,
      exportMw: m.netComplete && num(m.net) && m.net < 0 ? -m.net : null };
  };

  /* Egy helyi (budapesti) nap órái UTC-ben; óraátállításkor 23 vagy 25 elem. */
  P.dayHours = function (day, localDate) {
    var out = [], start = Date.parse(day + "T00:00:00Z") - 3 * H;
    for (var t = start; t < start + 30 * H; t += H) {
      var iso = new Date(t).toISOString().replace(".000Z", "Z");
      if (localDate(iso) === day) out.push(iso);
    }
    return out;
  };

  /* A legolcsóbb (cheap=true) vagy legdrágább n egymást követő óra; hiányzó órán át nem számolunk. */
  P.window = function (values, n, cheap) {
    var best = null;
    for (var i = 0; i + n <= values.length; i++) {
      var sum = 0, ok = true;
      for (var j = i; j < i + n; j++) { if (!num(values[j])) { ok = false; break; } sum += values[j]; }
      if (ok && (!best || (cheap ? sum / n < best.mean : sum / n > best.mean))) best = { from: i, n: n, mean: sum / n };
    }
    return best;
  };

  /* Napon belüli harmadok: low / mid / high; negatív ár külön; hiány null. */
  P.classify = function (values) {
    var s = values.filter(num).sort(function (a, b) { return a - b; });
    if (!s.length) return values.map(function () { return null; });
    var lo = s[Math.floor((s.length - 1) / 3)], hi = s[Math.ceil(2 * (s.length - 1) / 3)];
    return values.map(function (v) {
      if (!num(v)) return null;
      if (v < 0) return "neg";
      if (hi === lo) return "mid";
      return v <= lo ? "low" : v >= hi ? "high" : "mid";
    });
  };

  /* Változás az előző órához: csak pontosan egy órával korábbi, ugyanolyan lefedettségű adatból. */
  P.delta = function (m, prev) {
    var out = { load: null, gen: null, net: null };
    if (!m || !prev || Date.parse(m.ts) - Date.parse(prev.ts) !== H) return out;
    if (num(m.load) && num(prev.load)) out.load = m.load - prev.load;
    if (m.genComplete && prev.genComplete) out.gen = m.genTotal - prev.genTotal;
    if (m.netComplete && prev.netComplete && num(m.net) && num(prev.net)) out.net = m.net - prev.net;
    return out;
  };

  /* A mondat tényei; a szöveget a nyelv szerint a rajzoló rakja össze. */
  P.facts = function (m, priceNow, today) {
    var f = { importPct: null, exportMw: null, top: null, price: null, rank: null };
    if (m) {
      if (m.netComplete && num(m.net) && num(m.load) && m.load > 0) {
        if (m.net > 0) f.importPct = 100 * m.net / m.load; else f.exportMw = -m.net;
      }
      var mix = P.mix(m);
      if (mix && m.genComplete) {
        var dom = mix.parts.filter(function (p) { return p.key !== "import"; })[0];
        if (dom) f.top = { key: dom.key, label: dom.label, mw: dom.mw };
      }
    }
    if (priceNow && num(priceNow.v)) {
      f.price = priceNow.v;
      var vals = ((today && today.values) || []).filter(num);
      if (vals.length >= 23) {
        var below = vals.filter(function (v) { return v < priceNow.v; }).length / vals.length;
        f.rank = below >= 0.75 ? "high" : below <= 0.25 ? "low" : "mid";
      }
    }
    return f;
  };

  /* Árnaptár: naponta az átlagár; negatív órát tartalmazó nap jelölve. Csak teljes nap kap értéket. */
  P.calendar = function (D, localDate, hourlyPrice) {
    var T = D && D.prices && D.prices.ts;
    if (!T || !T.length) return [];
    var days = [], seen = {};
    T.forEach(function (ts) { var d = localDate(ts); if (!seen[d]) { seen[d] = 1; days.push(d); } });
    return days.sort().map(function (d) {
      var hours = P.dayHours(d, localDate), v = hourlyPrice(D, hours), full = v.every(num);
      return { day: d, mean: full ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null,
        negative: v.filter(function (x) { return num(x) && x < 0; }).length };
    });
  };

  /* A „Mikor olcsó?” panel állapota a magyar másnapi árból. Hiányzó ár nem nulla: az állapot mondja meg, mit lehet kimondani.
     nosource = nincs ársor egyáltalán; none = se mára, se holnapra nincs magyar ár; tomorrow = mára nincs, holnapra van;
     partial = mára van, de nem minden órára; full = mára minden órára van. A holnapi nap hiánya külön nem állapot (az normális a közzététel előtt). */
  P.priceState = function (D, nowMs, localDate, hourlyPrice) {
    var Z = D && D.prices && D.prices.zones, none = { state: "nosource", today: null, tomorrow: null, missing: 0 };
    if (!Z || !D.prices.ts || !D.prices.ts.length || typeof localDate !== "function" || typeof hourlyPrice !== "function" || !num(nowMs)) return none;
    function block(day) { var hours = P.dayHours(day, localDate); return { day: day, hours: hours, values: hourlyPrice(D, hours) }; }
    var day = localDate(new Date(nowMs).toISOString());
    var today = block(day), tomorrow = block(localDate(new Date(Date.parse(day + "T12:00:00Z") + 24 * H).toISOString()));
    var have = today.values.filter(num).length, tHave = tomorrow.values.some(num);
    var state = have === today.values.length && have > 0 ? "full" : have > 0 ? "partial" : tHave ? "tomorrow" : "none";
    return { state: state, today: today, tomorrow: tomorrow, missing: today.values.length - have };
  };

  /* Éjszaka: csillagok és holdsarló a fejléc rajzán. Szemléltetés: a közölt órában alig van naptermelés (50 MW alatt), és a helyi óra reggel 9 előtti vagy 15 utáni. */
  P.isNight = function (solarMw, localHour) { return num(solarMw) && solarMw < 50 && (localHour < 9 || localHour >= 15); };

  if (!root.document) return;

  var TECH_EN = { nuclear: "Nuclear", gas: "Natural gas", coal: "Coal and lignite", solar: "Solar", wind: "Wind", bio: "Biomass",
    hydro: "Hydro", other: "Other", "import": "Net imports" };

  function en() { return !!(root.GFI18n && root.GFI18n.language === "en"); }
  function tr(hu, e) { return en() ? e : hu; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(v, d) { return new Intl.NumberFormat(tr("hu-HU", "en-GB"), { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(v); }
  function clock(iso) { return new Intl.DateTimeFormat(tr("hu-HU", "en-GB"), { timeZone: "Europe/Budapest", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)); }
  function dayName(iso, long) {
    return new Intl.DateTimeFormat(tr("hu-HU", "en-GB"), long ? { timeZone: "Europe/Budapest", month: "long", day: "numeric", weekday: "long" }
      : { timeZone: "Europe/Budapest", month: "short", day: "numeric" }).format(new Date(iso));
  }
  function label(p) { return en() ? TECH_EN[p.key] || p.key : p.label; }
  function color(key) { return "var(--s-" + key + ",var(--brass))"; }

  function dayPrices(D, day) {
    var hours = P.dayHours(day, root.GFDay.localDate);
    return { day: day, hours: hours, values: root.GFDay.hourlyPrice(D, hours) };
  }

  function sentence(m, f) {
    var out = [];
    if (m) {
      var at = clock(m.ts);
      if (f.importPct != null) out.push(tr("A legutóbbi közölt órában (" + at + ") a fogyasztás <b>" + fmt(f.importPct) + "%-át behozatal</b> fedezte.",
        "In the latest reported hour (" + at + ") <b>imports covered " + fmt(f.importPct) + "%</b> of demand."));
      else if (f.exportMw != null) out.push(tr("A legutóbbi közölt órában (" + at + ") <b>" + fmt(f.exportMw) + " MW nettó kivitel</b> volt.",
        "In the latest reported hour (" + at + ") there were <b>" + fmt(f.exportMw) + " MW of net exports</b>."));
      if (f.top) out.push(tr("A legnagyobb hazai forrás: <b>" + esc(f.top.label.toLowerCase()) + "</b>, " + fmt(f.top.mw) + " MW.",
        "The largest domestic source was <b>" + esc(label(f.top).toLowerCase()) + "</b> at " + fmt(f.top.mw) + " MW."));
    }
    if (f.price != null) {
      var rank = f.rank === "high" ? tr(" – a mai nap drágább negyedébe esik", " – in today's most expensive quarter")
        : f.rank === "low" ? tr(" – a mai nap olcsóbb negyedébe esik", " – in today's cheapest quarter")
        : f.rank === "mid" ? tr(" – a napi középmezőnyben", " – mid-range for today") : "";
      out.push(tr("Most a másnapi piaci ár <b>" + fmt(f.price) + " €/MWh</b>", "The day-ahead price right now is <b>" + fmt(f.price) + " €/MWh</b>") + rank + ".");
    }
    return out.join(" ");
  }

  function pulseHtml(s) {
    var f = P.facts(s.m, s.price, s.today), text = sentence(s.m, f), mix = P.mix(s.m);
    if (!text && !mix) return "";
    var html = '<p class="pu-say">' + text + "</p>";
    if (mix) {
      var title = tr("Miből jött a villamos energia", "Where the power came from") + " · " + clock(s.m.ts) +
        (mix.complete ? "" : " · " + tr("csak a közölt csoportok", "reported groups only")) +
        (mix.netComplete ? "" : " · " + tr("behozatal nélkül (hiányos határadat)", "imports omitted (incomplete border data)"));
      html += '<div class="pu-mix"><p class="pu-cap">' + title + '</p><div class="pu-bar" role="img" aria-label="' +
        esc(title + ": " + mix.parts.map(function (p) { return label(p) + " " + fmt(p.share) + "%"; }).join(", ")) + '">' +
        mix.parts.map(function (p) {
          return '<span class="pu-seg pu-' + p.key + '" style="flex:' + p.mw + " 1 0;--c:" + color(p.key) + '" title="' + esc(label(p) + " · " + fmt(p.mw) + " MW") + '">' +
            (p.share >= 9 ? "<b>" + fmt(p.share) + "%</b>" : "") + "</span>";
        }).join("") + '</div><ul class="pu-key">' + mix.parts.map(function (p) {
          return '<li style="--c:' + color(p.key) + '"><span>' + esc(label(p)) + "</span> " + (p.share < 0.5 ? "&lt;1" : fmt(p.share)) + "% <small>" + fmt(p.mw) + " MW</small></li>";
        }).join("") + "</ul>" + (mix.exportMw != null ? '<p class="pu-cap">' + tr("Ebből nettó kivitel: ", "Of which net exports: ") + fmt(mix.exportMw) + " MW</p>" : "") + "</div>";
    }
    return html;
  }

  function dayBlock(title, d, nowMs, isToday) {
    var cls = P.classify(d.values);
    if (!d.values.some(num)) return '<div class="pc-day"><h3>' + esc(title) + '</h3><p class="pc-nd">' + (isToday
      ? tr("Mára még nincs közzétett magyar másnapi ár az adatforrásban (ENTSO-E). Becslést nem mutatunk, a hiányzó ár nem nulla.",
        "No Hungarian day-ahead price for today has been published in the data source (ENTSO-E) yet. No estimate is shown; a missing price is not zero.")
      : tr("Erre a napra még nincs teljes árlista.", "No complete price list for this day yet.")) + "</p></div>";
    var names = { low: tr("olcsó", "cheap"), mid: tr("átlagos", "average"), high: tr("drága", "expensive"), neg: tr("negatív ár", "negative price") };
    var cells = d.hours.map(function (iso, i) {
      var v = d.values[i], now = nowMs >= Date.parse(iso) && nowMs < Date.parse(iso) + H;
      var text = clock(iso) + " · " + (num(v) ? fmt(v) + " €/MWh · " + names[cls[i]] : tr("nincs adat", "no data")) + (now ? " · " + tr("most", "now") : "");
      return '<li class="pc-' + (cls[i] || "nd") + (now ? " pc-now" : "") + '" title="' + esc(text) + '"><span class="pc-h">' + clock(iso).slice(0, 2) + "</span>" +
        '<span class="pc-v">' + (num(v) ? fmt(v, v < 0 && v > -1 ? 1 : 0) : "–") + '</span><span class="vh">' + esc(text) + "</span></li>";
    }).join("");
    function span(w) { return clock(d.hours[w.from]) + "–" + clock(new Date(Date.parse(d.hours[w.from + w.n - 1]) + H).toISOString()); }
    var lo = P.window(d.values, 3, true), hi = P.window(d.values, 3, false);
    var best = lo && hi ? '<p class="pc-best"><span><span class="pc-dot pc-low"></span>' + tr("Legolcsóbb 3 óra: ", "Cheapest 3 hours: ") + "<b>" + span(lo) + "</b> (" + fmt(lo.mean) + " €/MWh)</span>" +
      '<span><span class="pc-dot pc-high"></span>' + tr("Legdrágább: ", "Most expensive: ") + "<b>" + span(hi) + "</b> (" + fmt(hi.mean) + " €/MWh)</span></p>" : "";
    var miss = d.values.filter(function (v) { return !num(v); }).length;
    var gap = miss ? '<p class="pc-nd">' + tr(miss + " órának nincs ára az adatforrásban; ezek üresek (szaggatott keret), nem nullák.",
      miss + " hour(s) have no price in the data source; they are left empty (dashed border), not zero.") + "</p>" : "";
    return '<div class="pc-day"><h3>' + esc(title) + '</h3><ol class="pc-grid">' + cells + "</ol>" + gap + best + "</div>";
  }

  function clockHtml(s) {
    var head = function (key) {
      return '<header class="pc-head"><h2>' + tr("Mikor olcsó a villamos energia?", "When is power cheap?") + "</h2><p>" +
        tr("Másnapi (day-ahead) nagykereskedelmi ár órás átlaga, €/MWh. A színek az adott napon belül hasonlítanak; ez nem a lakossági tarifa.",
          "Hourly mean of the day-ahead wholesale price, €/MWh. Colours compare hours within the same day; this is not a household tariff.") + "</p>" + (key || "") + "</header>";
    };
    if (!s.today) return head("") + '<p class="pc-nd">' + tr("Ehhez a nézethez nincs másnapi ársor az adatcsomagban, ezért nem mutatunk árat.",
      "The data package has no day-ahead price series for this view, so no price is shown.") + "</p>";
    var tomorrowHas = s.tomorrow && s.tomorrow.values.some(num);
    var key = '<ul class="pc-key">' + ["low", "mid", "high", "neg"].map(function (k) {
      return '<li><span class="pc-dot pc-' + k + '"></span>' + { low: tr("olcsó óra", "cheap hour"), mid: tr("átlagos", "average"), high: tr("drága óra", "expensive hour"), neg: tr("negatív ár", "negative price") }[k] + "</li>";
    }).join("") + "</ul>";
    var todayHas = s.today.values.some(num);
    return head(todayHas || tomorrowHas ? key : "") +
      dayBlock(tr("Ma", "Today") + " · " + dayName(s.today.hours[0], true), s.today, s.nowMs, true) +
      (tomorrowHas ? dayBlock(tr("Holnap", "Tomorrow") + " · " + dayName(s.tomorrow.hours[0], true), s.tomorrow, s.nowMs, false)
        : '<p class="pc-nd">' + tr("A holnapi árak még nem jelentek meg.", "Tomorrow's prices have not been published yet.") + "</p>");
  }

  function calendarHtml(cal) {
    var vals = cal.map(function (c) { return c.mean; }).filter(num);
    if (vals.length < 7) return "";
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var level = function (v) { return hi === lo ? 3 : 1 + Math.min(4, Math.floor(5 * (v - lo) / (hi - lo))); };
    var weekday = function (d) { return (new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7; };
    var cells = "";
    for (var i = 0; i < weekday(cal[0].day); i++) cells += '<li class="gfcal-pad" aria-hidden="true"></li>';
    cells += cal.map(function (c) {
      var date = dayName(c.day + "T12:00:00Z");
      var text = date + " · " + (c.mean == null ? tr("hiányos nap", "incomplete day") : tr("átlag ", "mean ") + fmt(c.mean) + " €/MWh") +
        (c.negative ? " · " + tr("negatív árú órák: ", "negative-price hours: ") + c.negative : "");
      return '<li class="gfcal-' + (c.mean == null ? "nd" : level(c.mean)) + (c.negative ? " gfcal-neg" : "") + '" title="' + esc(text) + '"><span aria-hidden="true">' +
        (Number(c.day.slice(8)) === 1 ? esc(new Intl.DateTimeFormat(tr("hu-HU", "en-GB"), { month: "short" }).format(new Date(c.day + "T12:00:00Z"))) + " 1" : Number(c.day.slice(8))) + '</span><span class="vh">' + esc(text) + "</span></li>";
    }).join("");
    var names = en() ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : ["H", "K", "Sze", "Cs", "P", "Szo", "V"];
    return '<header class="sub-head"><h3>' + tr("Árnaptár", "Price calendar") + '</h3><p class="sec-sub">' +
      tr("A magyar másnapi ár napi átlaga az utolsó hetekben. Sötétebb = olcsóbb, világosabb = drágább; a pont negatív árú órát jelez.",
        "Daily mean Hungarian day-ahead price over recent weeks. Darker is cheaper, brighter is more expensive; a dot marks negative-price hours.") + "</p></header>" +
      '<ol class="gfcal-week" aria-hidden="true">' + names.map(function (n) { return "<li>" + n + "</li>"; }).join("") + '</ol><ol class="gfcal-grid">' + cells + "</ol>" +
      '<p class="gfcal-scale"><span>' + fmt(lo) + " €/MWh</span><i></i><span>" + fmt(hi) + " €/MWh</span></p>";
  }

  function deltas(host, m, prev) {
    var d = P.delta(m, prev), cards = host.querySelectorAll("#nowNums > .nk-live");   // 10/K: a napi összesítő kártyákon nincs óránkénti változás; csak az aktuális órát mutató kártyákon
    [d.load, d.gen, d.net].forEach(function (v, i) {
      var card = cards[i];
      if (!card) return;
      var el = card.querySelector(".kpi-delta");
      if (v == null) { if (el) el.remove(); return; }
      if (!el) { el = root.document.createElement("p"); el.className = "kpi-delta"; el.setAttribute("data-i18n-ignore", ""); card.appendChild(el); }
      var r = Math.round(v), sign = r > 0 ? "▲ +" : r < 0 ? "▼ −" : "■ ";
      var dir = i === 2 && r ? (r > 0 ? tr(" a behozatal felé", " towards import") : tr(" a kivitel felé", " towards export")) : "";
      el.textContent = sign + fmt(Math.abs(r)) + " MW" + dir + tr(" 1 óra alatt", " in 1 hour");
    });
  }


  function sky(host, m) {
    var svg = host.querySelector("#dtPano .pano-svg");
    if (!svg || !m || svg.querySelector(".pano-stars")) return;
    var solar = m.gen.filter(function (g) { return g.key === "solar"; })[0];
    if (!solar || !P.isNight(solar.mw, root.GFDay.localHour(m.ts))) return;
    var NS = "http://www.w3.org/2000/svg", g = root.document.createElementNS(NS, "g");
    g.setAttribute("class", "pano-stars"); g.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 46; i++) {
      var c = root.document.createElementNS(NS, "circle");
      c.setAttribute("cx", (i * 263 + 41) % 1190 + 5); c.setAttribute("cy", (i * 37 + 11) % 62 + 4); c.setAttribute("r", i % 7 === 0 ? 1.4 : 0.8);
      g.appendChild(c);
    }
    var moon = root.document.createElementNS(NS, "path");
    moon.setAttribute("d", "M1010 14a13 13 0 1 0 12 22a11 11 0 1 1 -12 -22z");
    g.appendChild(moon);
    svg.insertBefore(g, svg.firstChild);
  }

  P.clockHtml = clockHtml; // a tesztek hívják (document nélküli környezetben is)

  P.mount = function (o) {
    var doc = root.document, host = o.host, D = o.D, m = o.m;
    var pulse = host.querySelector("#nowPulse"), priceClock = host.querySelector("#nowPriceClock"), cal = doc.getElementById("gfPriceCal");
    var prev = m && root.GFSystem && m.idx > 0 ? root.GFSystem.model({ E: o.E, D: D, F: o.F, P: o.plants, idx: m.idx - 1 }) : null;
    var ps = root.GFDay && D ? P.priceState(D, o.nowMs, root.GFDay.localDate, root.GFDay.hourlyPrice) : { state: "nosource", today: null, tomorrow: null, missing: 0 };
    var today = ps.today, tomorrow = ps.tomorrow;
    var calendar = root.GFDay && D ? P.calendar(D, root.GFDay.localDate, root.GFDay.hourlyPrice) : [];
    function show(el, html, state) { if (!el) return; el.innerHTML = html; el.hidden = !html; if (state) el.setAttribute("data-pc-state", state); }
    function draw() {
      var s = { m: m, price: o.price, today: today, tomorrow: tomorrow, nowMs: o.nowMs };
      show(pulse, pulseHtml(s));
      show(priceClock, D ? clockHtml(s) : "", ps.state);
      show(cal, calendarHtml(calendar));
      deltas(host, m, prev);
    }
    draw();
    sky(host, m);
    doc.addEventListener("gf-language", draw, o.signal ? { signal: o.signal } : undefined);
  };

  /* Az árnaptár önállóan (Piac és hálózat oldal): az áttekintés doboza nélkül, a közös adatcsomagból. */
  P.mountCalendar = function (box) {
    return root.GFPlants3.shared().then(function (S) {
      var cal = S && S.D && root.GFDay ? P.calendar(S.D, root.GFDay.localDate, root.GFDay.hourlyPrice) : [];
      function draw() {
        box.innerHTML = calendarHtml(cal) || '<p class="nodata">' + tr("Az árnaptárhoz legalább egy hét ár kell; most nincs ennyi adat.", "The price calendar needs at least a week of prices; not enough data right now.") + "</p>";
        box.hidden = false;
      }
      draw(); root.document.addEventListener("gf-language", draw);
    });
  };
})(typeof window !== "undefined" ? window : globalThis);
