/* EuroPhase – technológiaoldal egy közös sablonból (E13): technologia.html?t=nuclear. Hét elem: mozgó térhatású rajz, három jellemző szám,
   végigvezetett animáció (gfengineering.js), hol van Európában, mennyit termel most, előnyök és korlátok, források.
   Szöveg és szám: gftech.js; térkép: gfplantmap.js; erőműlista: gferomuvek.js. A termelési érték mért (ENTSO-E), minden más névleges vagy
   szemléltető, és így is van jelölve. Global: GFTechPage. */
(function (root) {
  "use strict";
  function mount(doc) {
    const T = root.GFTech, EU = root.GFEuropa, P = root.GFEromuvek, $ = (id) => doc.getElementById(id), esc = root.GF.esc, demo = new URLSearchParams(root.location.search).has("demo");
    const en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), two = (a) => (Array.isArray(a) ? a[en() ? 1 : 0] : a), N = (v, d) => EU.nf(v, d, en());
    const carry = (h) => root.GF.carry(h, root.location.search), wanted = () => { const x = new URLSearchParams(root.location.search).get("t"); return T.byId(x) ? x : "nuclear"; };
    // a lélegző tározó az Energiatárolás oldalra költözött (E63): a kiválasztott országgal elmentett régi cím odavisz
    const old = new URLSearchParams(root.location.search).get("tarozo");
    if (old) { root.location.replace(carry("tarolas.html?tarozo=" + encodeURIComponent(old) + "#tarozo")); return; }
    let x = T.byId(wanted()), L = null, failed = false, m = null, late = null, map = null, run = true, seen = false, sto = null, hv = null, chp = null, nat = null, trk = null, landed = false; const trkState = {};
    const host = $("engHost");

    // ---- cím, három szám, mozgó rajz
    function head() {
      const h = $("h-technologia"), tab = x.t.map((n, i) => n + (i ? " – how does it work? | EuroPhase" : " – hogyan működik? | EuroPhase")), html = doc.documentElement;
      h.setAttribute("data-hu", x.q[0]); h.setAttribute("data-en", x.q[1]); h.textContent = two(x.q); html.setAttribute("data-title-hu", tab[0]); html.setAttribute("data-title-en", tab[1]); doc.title = two(tab);
      $("tcLead").textContent = two(x.lead);
      $("tcNums").innerHTML = x.nums.map((n) => '<div class="eu-num"><dt>' + esc(two(n[0])) + "</dt><dd>" + esc(two(n[1])) + " <small>" + esc(two(n[2])) + '</small></dd><dd class="n">' + esc(two(n[3])) + "</dd></div>").join("");
      $("tcTyp").innerHTML = (x.typ ? esc(two(x.typ)) : x.links ? t("Két létező összeköttetés közölt adata és egy számolt példa. ", "Published data of two existing links and a calculated example. ") : t("Jellemző értékek, nem egy konkrét erőmű adatai. ", "Typical values, not data of a specific plant. ")) + '<a href="#forrasok">' + t("Források", "Sources") + "</a>";
    }
    function picture() {
      const box = $("tcPic"), want = x;
      P.drawing(x).then((G) => { if (want !== x) return; box.innerHTML = P.svg(G, two(x.t) + t(", térhatású, mozgó rajz", ", spatial, moving drawing")); motion(); }, () => { box.innerHTML = '<p class="nodata">' + t("A rajz most nem tölthető be.", "The drawing cannot be loaded right now.") + "</p>"; });
    }
    function motion() { const on = run && seen && !P.still() && !doc.hidden; $("tcPic").className = "tc-pic gfiso-animated ccgt-detailed" + (on ? " gfiso-playing ccgt-playing" : ""); const b = $("tcRun"); b.hidden = P.still(); b.textContent = run ? t("Mozgás szüneteltetése", "Pause motion") : t("Mozgás indítása", "Start motion"); }

    // ---- hol van Európában
    function ready() { if (!map) { map = root.GFPlantMap.create($("tcMap"), { tip: (p) => (p.ends ? lineTip(p) : p.nation ? nationTip(p) : P.tipHTML(p)), hint: P.hint, onSelect: (p) => chosen(p), onView: (z) => $("tcMap").parentNode.classList.toggle("in", z > 1.01) }); P.wireZoom($("tcZoom"), map); } }
    // egyenáramú összeköttetések: vonalak a térképen, a lista mellettük (gfhvdc.js)
    const HV = root.GFHvdc, KIND = { vsc: ["modulos (VSC)", "modular (VSC)"], lcc: ["tirisztoros (LCC)", "thyristor (LCC)"], mix: ["három LCC és egy VSC", "three LCC and one VSC"] };
    const route = (p) => (p.a[0] === p.b[0] ? P.land(p.a[0]) + t(", belföldi", ", domestic") : P.land(p.a[0]) + " – " + P.land(p.b[0]));
    const lineTip = (p) => "<b>" + esc(p.n) + '</b><span class="v">' + N(p.mw) + " <small>MW</small></span>" + esc(route(p)) + "<br>" + esc(two(KIND[p.type]));
    function lines() {
      const v = hv = hv || HV.items(EU.project), top = v.slice(0, 10); ready(); map.set(v); map.select(null); map.home(0);
      $("tcCount").innerHTML = "<b>" + N(v.length) + "</b> " + t("összeköttetés, együtt ", "links, together ") + "<b>" + P.power(T.sum(v)) + "</b>" + t(" átviteli teljesítmény. ", " of transfer capacity. ") + esc(two(x.map));
      map.label(two(x.t) + t(": hol van Európában. A legnagyobbak a térkép mellett listában is olvashatók.", ": where in Europe. The largest are also listed next to the map."));
      $("tcZoom").innerHTML = P.zoomBar(); $("tcTopH").textContent = t("A tíz legnagyobb", "The ten largest");
      $("tcTop").innerHTML = top.map((p) => '<li><button type="button" data-id="' + p.id + '"><i class="em-d l' + (p.dash ? " d" : "") + '" aria-hidden="true"></i><span>' + esc(p.n) + "<small>" + esc(route(p)) + "</small></span><b>" + N(p.mw) + "\u00a0MW</b></button></li>").join(""); chosen(null);
      $("tcSee").hidden = false; $("tcSee").innerHTML = '<span class="tc-lk"><i class="em-d l" aria-hidden="true"></i>' + t("modulos (VSC) vagy vegyes", "modular (VSC) or mixed") + '</span><span class="tc-lk"><i class="em-d l d" aria-hidden="true"></i>' + t("tirisztoros (LCC)", "thyristor (LCC)") + "</span><span>" + t("A vonal a két átalakítóállomást köti össze, nem a kábel nyomvonalát mutatja.", "The line joins the two converter stations; it is not the route of the cable.") + "</span>";
    }
    // kapcsolt termelés: országonkénti éves adat (Eurostat, plants-chp.json); a kör területe a hővel együtt termelt villamos energia
    const TWH = (v) => N(v / 1000, v < 9950 ? 1 : 0) + "\u00a0TWh", pct = (v, d) => N(v, d) + (en() ? "%" : "\u00a0%"), nationTip = (p) => "<b>" + esc(P.land(p.c)) + '</b><span class="v">' + TWH(p.mw) + "</span>" + pct(100 * p.mw / p.all, 1) + t(" az ország termeléséből", " of the country's generation");
    function nations() {
      if (chp === null) { chp = false; root.GF.getJson("plants-chp.json", { static: true }).then((d) => { chp = d; if (x.nations) { where(); text(); } }, () => { if (x.nations) $("tcCount").textContent = t("Az országonkénti adat most nem érhető el.", "The data by country are not available right now."); }); }
      if (!chp) return; const SMALL = { LU: { lat: 49.8, lon: 6.1 }, MT: { lat: 35.9, lon: 14.4 } }, at = (c) => { const g = EU.CENTER[c] || EU.CENTER[c + "_LU"] || SMALL[c]; return EU.project(g.lat, g.lon); };
      nat = nat || chp.rows.map((r) => ({ id: "chp-" + r.c, c: r.c, n: r.c, nation: r, k: "f", mw: r.el, all: r.all, at: at(r.c) })); ready(); map.set(nat); map.select(null); map.home(0);
      $("tcCount").innerHTML = "<b>" + TWH(chp.eu.el) + "</b> " + t("villamos energia hővel együtt az Európai Unióban " + chp.year + "-ben, a teljes termelés ", "of electricity generated together with heat in the European Union in " + chp.year + ", ") + "<b>" + pct(100 * chp.eu.el / chp.eu.all, 1) + "</b>" + t("-a. ", " of total generation. ") + esc(two(x.map));
      map.label(two(x.t) + t(": hol van Európában. A legnagyobbak a térkép mellett listában is olvashatók.", ": where in Europe. The largest are also listed next to the map."));
      $("tcZoom").innerHTML = P.zoomBar(); $("tcTopH").textContent = t("A tíz legnagyobb", "The ten largest");
      $("tcTop").innerHTML = nat.slice(0, 10).map((p) => '<li><button type="button" data-id="' + p.id + '"><i class="em-d f" aria-hidden="true"></i><span>' + esc(P.land(p.c)) + "<small>" + pct(100 * p.mw / p.all, 1) + t(" a hazai termelésből", " of its generation") + "</small></span><b>" + TWH(p.mw) + "</b></button></li>").join(""); chosen(null);
      const tech = chp.eu.tech; $("tcSee").hidden = false; $("tcSee").innerHTML = "<span>" + t("Gépfajta szerint az Európai Unióban: ", "By type of machine in the European Union: ") + split(tech, chp.eu.el) + ".</span>";
    }
    const split = (tech, all) => chp.types.map((q) => [q, tech[q[0]]]).filter((q) => q[1] >= 0.005 * all).sort((a, b) => b[1] - a[1]).map((q) => esc(two([q[0][1], q[0][2]])) + " " + pct(100 * q[1] / all, 0)).join(", ");
    const nationText = (p) => "<b>" + esc(P.land(p.c)) + "</b>, " + chp.year + ": " + TWH(p.mw) + t(" villamos energia hővel együtt, az ország termelésének ", " of electricity generated together with heat, ") + pct(100 * p.mw / p.all, 1) + t("-a", " of the country's generation") + (p.nation.heat ? t("; hozzá ", "; with it ") + TWH(p.nation.heat) + t(" hő", " of heat") : "") + ". " + (p.nation.tech ? t("Gépfajta szerint: ", "By type of machine: ") + split(p.nation.tech, p.mw) + "." : t("A gépfajták szerinti bontás hiányos.", "The breakdown by type of machine is incomplete."));
    /** Hivatkozás a technológia villamos rajzára: a lenti nézetváltó negyedik nézete (gfengineering.js). */
    function circuit() {
      const has = !!root.GFEngineering.circuit(x.id); $("tcVil").hidden = !has;
      $("tcEl").innerHTML = has ? '<a href="' + root.GF.carry("technologia.html?t=" + x.id + "&nezet=villamos#engHost", root.location.search) + '">' + t("Villamos egyvonalas rajz ↓", "Electrical single-line diagram ↓") + "</a>" : "&nbsp;";
    }
    function where() {
      circuit();
      const has = x.types.length > 0 || !!x.ids || !!x.links || !!x.nations; $("hol").hidden = !has; if (!has) return; if (x.links) return lines(); if (x.nations) return nations(); if (!L) return;
      const v = T.ofTech(L, x), top = v.slice(0, 10), where = new Set(v.map((p) => p.c)).size;
      $("tcCount").innerHTML = "<b>" + N(v.length) + "</b> " + t("erőmű " + where + " országban, összesen ", v.length === 1 ? "plant, " : "plants in " + where + (where === 1 ? " country, " : " countries, ")) + "<b>" + P.power(T.sum(v)) + "</b>" + t(" beépített teljesítmény. ", " installed in total. ") + esc(two(x.map));
      ready();
      map.set(v); map.select(null); map.home(0);
      map.label(two(x.t) + t(": hol van Európában. A legnagyobbak a térkép mellett listában is olvashatók.", ": where in Europe. The largest are also listed next to the map."));
      $("tcZoom").innerHTML = P.zoomBar(); $("tcTopH").textContent = top.length === 10 ? t("A tíz legnagyobb", "The ten largest") : top.length === 1 ? t("Az egyetlen", "The only one") : t("A legnagyobbak", "The largest"); $("tcTop").innerHTML = top.map((p) => P.row(p, P.land(p.c) + (p.s ? ", " + two(P.STATE[p.s]) : "") + (x.kinds ? ", " + two(T.kindOf(p)[2]) : ""))).join(""); chosen(null);
      const see = (x.see || []).map((g) => [g[0], g[1].map((id) => L.find((p) => p.id === id)).filter(Boolean)]).filter((g) => g[1].length); $("tcSee").hidden = !see.length;
      if (x.types.length > 1) {
        const kinds = x.types.map((k) => [k, v.filter((p) => p.t === k)]).filter((g) => g[1].length); $("tcSee").hidden = false;
        $("tcSee").innerHTML = "<span>" + kinds.map((g) => "<b>" + esc(two(g[1][0].type)) + "</b>: " + N(g[1].length) + t(" erőmű, ", g[1].length === 1 ? " plant, " : " plants, ") + P.power(T.sum(g[1]))).join("; ") + ".</span>";
      } else $("tcSee").innerHTML = see.map((g) => "<span>" + esc(two(g[0])) + ": " + g[1].map((p) => '<button type="button" data-id="' + p.id + '">' + esc(P.nameOf(p)) + "</button> (" + esc(P.land(p.c)) + ")").join(", ") + ".</span>").join(" ");
    }
    function chosen(p) { map.select(p); $("tcSel").innerHTML = p && p.nation ? nationText(p) : p && p.ends ? "<b>" + esc(p.n) + "</b>, " + esc(route(p)) + ": " + N(p.mw) + " MW, " + (p.kv >= 1000 ? "" : N(p.kv) + " kV, ") + (p.km ? N(p.km) + " km, " : "") + esc(two(KIND[p.type])) + t(", az első üzembe helyezés éve ", ", first commissioned in ") + p.y + "." : p ? "<b>" + esc(P.nameOf(p)) + "</b>, " + esc(P.land(p.c)) + ": " + N(p.mw) + " MW" + (p.y ? t(", az első üzembe helyezés éve ", ", first commissioned in ") + p.y : "") + (x.kinds ? "; " + esc(two(T.kindOf(p)[2])) : "") + (p.s ? "; <b>" + two(P.STATE[p.s]) + "</b>" : "") : (x.links ? t("Kattints egy vonalra vagy egy névre.", "Click a line or a name.") : t("Kattints egy pontra vagy egy névre.", "Click a dot or a name.")); [].forEach.call($("tcTop").querySelectorAll("[data-id]"), (b) => b.setAttribute("aria-pressed", String(!!p && b.getAttribute("data-id") === p.id))); }

    // odagördül, és ott is marad, amíg a fölötte lévő részek betöltődnek: a néző első mozdulatáig, legfeljebb 4 másodpercig
    function land(sec) {
      const to = () => sec.scrollIntoView({ block: "start", behavior: "instant" }), ev = ["wheel", "touchstart", "keydown", "pointerdown"]; to(); if (!root.ResizeObserver) return;
      const ro = new ResizeObserver(to), end = () => { ro.disconnect(); ev.forEach((n) => root.removeEventListener(n, end)); };
      [$("technologia"), $("engHead")].forEach((e) => ro.observe(e)); ev.forEach((n) => root.addEventListener(n, end, { passive: true })); root.setTimeout(end, 4000);
    }
    // ---- naperőmű: a napkövető, kétoldalas változat külön vezetett animációja (gftour-solartrack.js)
    function tracker() {
      const sec = $("napkoveto"); sec.hidden = !x.track; if (!x.track) { if (trk) { trk.destroy(); trk = null; $("tkHost").replaceChildren(); } return; }
      if (trk) return; trk = root.GFTour.mount($("tkHost"), { scene: "solartrack", name: ["Napkövető naperőmű", "Solar power plant with trackers"], state: trkState }); if (!landed && root.location.hash === "#napkoveto") land(sec); landed = true;
    }
    /** Szivattyús tározó: a két irány külön fájlban van (storage.json), csak ennél a technológiánál töltődik be. */
    function stock() { if (x.storage && m && !sto) sto = get("storage.json").then((S) => { EU.addStorage(m, S); if (x.storage) output(); }); }
    /** Tárolók: a számítások és az élő adatok az Energiatárolás oldalon vannak, itt csak az oda vezető út. */
    function live() {
      const p = $("tcStore"), on = T.shelfOf(x.id).id === "tar"; p.hidden = !on; if (!on) return;
      p.innerHTML = ({ phs: [["#tarozo", "A lélegző tározó: mikor telik és mikor ürül, az árral együtt", "The breathing reservoir: when it fills and empties, together with the price"], ["#kerdes-tarozo", "Mikor töltenek és mikor termelnek Európában?", "When do they pump and when do they generate in Europe?"]],
        battery: [["#akku", "Mennyit keresne egy akkumulátor?", "How much would a battery earn?"], ["#nowBattery", "Mennyit vágna le a magyar csúcsterhelésből?", "How much would it cut from Hungary's peak?"]] }[x.id] || [["", "Energiatárolás: számítások és élő adatok", "Energy storage: calculations and live data"]])
        .map((a) => '<a href="' + carry("tarolas.html" + a[0]) + '">' + esc(t(a[1], a[2])) + " →</a>").join(" ");
    }
    function both(when, box) {
      if (!m || !m.sto) { when.textContent = ""; box.innerHTML = '<p class="hint">' + (failed ? t("A termelési adatok most nem érhetők el.", "Generation data are not available right now.") : t("Az adatok betöltése…", "Loading data…")) + "</p>"; return; }
      let i = m.now; const cnt = (k) => { const s = T.storage(EU, m, k); return s.rows.length + s.zero.length; };
      for (let k = m.now, best = -1; k >= Math.max(0, m.now - 5); k--) { const c = cnt(k); if (c > best) { best = c; i = k; } }                   // az az óra, amelyre a legtöbb ország tárolási adata megérkezett
      const r = T.storage(EU, m, i), nm = (c) => EU.name(c, en()), mx = Math.max(1, ...r.rows.map((o) => Math.max(o.gen || 0, o.pump || 0)));
      if (!r.any) { when.textContent = ""; box.innerHTML = '<p class="tc-none">' + esc(two(x.nowNote)) + "</p>"; return; }
      when.innerHTML = esc(new Date(m.ts[i]).toLocaleDateString(en() ? "en-GB" : "hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" }) + ", " + EU.clock(m.ts[i])) + ', MW <span class="gq gq-measured"><span class="sw" aria-hidden="true"></span>' + t("MÉRT", "MEASURED") + "</span>";
      const side = (v, c) => '<span class="' + c + '"><i style="width:' + (v > 0 ? Math.max(0.8, 100 * v / mx).toFixed(1) : 0) + '%"></i></span><b class="' + c + '">' + (v == null ? "–" : N(v)) + "</b>";
      box.innerHTML = (r.rows.length ? '<p class="tz-sides"><span>' + t("szivattyúz", "pumping") + "</span><span>" + t("termel", "generating") + '</span></p><ol class="tz-two">' + r.rows.map((o) => '<li><span class="z">' + esc(nm(o.z)) + "</span>" + side(o.pump, "p") + side(o.gen, "g") + "</li>").join("") + "</ol>" : '<p class="tc-none">' + t("Ebben az órában egyik ország sem szivattyúzott és nem is termelt így.", "In this hour no country pumped or generated this way.") + "</p>") +
        '<p class="hint">' + t("Együtt: szivattyúzás ", "Together: pumping ") + N(r.pump) + t(" MW, termelés ", " MW, generation ") + N(r.gen) + " MW. " + (r.zero.length ? t("Állt: ", "Standing still: ") + esc(r.zero.map(nm).join(", ")) + ". " : "") + (r.none.length ? t("Nincs friss adat: ", "No recent data: ") + esc(r.none.map(nm).join(", ")) + ". " : "") + t("A „–” azt jelenti, hogy az ország azt az irányt nem közölte. Nagy-Britannia ide nem közöl adatot.", "“–” means the country did not report that direction. Great Britain does not report to this source.") + "</p>";
    }

    // ---- egyenáramú összeköttetések: mért határáramlás ott, ahol a határt csak ilyen kábel keresztezi
    function carried(when, box) {
      const r = HV.now(m), nm = (z) => EU.name(z, en()), pair = (o) => nm(o.a) + "–" + nm(o.b);
      if (!r) { when.textContent = ""; box.innerHTML = '<p class="hint">' + (m || failed ? t("A határáramlási adatok most nem érhetők el.", "Cross-border flow data are not available right now.") : t("Az adatok betöltése…", "Loading data…")) + "</p>"; return; }
      const top = Math.max(1, ...r.rows.map((o) => Math.max(o.cap, o.mw)));
      when.innerHTML = esc(new Date(m.ts[r.i]).toLocaleDateString(en() ? "en-GB" : "hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" }) + ", " + EU.clock(m.ts[r.i])) + ', MW <span class="gq gq-measured"><span class="sw" aria-hidden="true"></span>' + t("MÉRT", "MEASURED") + "</span>";
      box.innerHTML = '<p class="hint tc-hvk">' + t("Teli sáv: az átvitt teljesítmény. Keret: a határ összes ilyen kábelének névleges teljesítménye.", "Solid bar: the power carried. Outline: the rated power of all such cables on the border.") + '</p><ol class="tc-hv">' + r.rows.map((o) => '<li><span class="z">' + esc(nm(o.from)) + ' <i aria-hidden="true">→</i><span class="sr">' + t(" felől ide: ", " to ") + "</span> " + esc(nm(o.to)) + "<small>" + esc(o.ids.map((id) => HV.byId(id).n).join(", ")) + '</small></span><span class="b"><i class="c" style="width:' + (100 * o.cap / top).toFixed(1) + '%"></i><i class="f" style="width:' + Math.max(0.4, 100 * o.mw / top).toFixed(1) + '%"></i></span><b>' + N(o.mw) + "<small>" + N(100 * o.mw / o.cap) + (en() ? "%" : " %") + "</small></b></li>").join("") + "</ol>" +
        '<p class="hint">' + t("Ezen a " + r.rows.length + " határon együtt ", "Over these " + r.rows.length + " borders together ") + N(r.total) + " MW. " + (r.idle.length ? t("Most nem visz energiát: ", "Carrying nothing now: ") + esc(r.idle.map(pair).join(", ")) + ". " : "") + (r.none.length ? t("Nincs friss adat: ", "No recent data: ") + esc(r.none.map(pair).join(", ")) + ". " : "") + t("Csak azok a határok szerepelnek, amelyeket kizárólag egyenáramú kábel keresztez; másutt a mérés nem választja szét a kétféle vezetéket. Forrás: ENTSO-E Transparency Platform, fizikai határáramlás.", "Only borders crossed solely by direct-current cables are shown; elsewhere the measurement does not separate the two kinds of line. Source: ENTSO-E Transparency Platform, physical cross-border flows.") + "</p>";
    }

    // ---- mennyit termel most
    function output() {
      const box = $("tcNow"), when = $("tcWhen"), h = $("h-termeles"), H = x.storage ? ["Mennyit termel, és mennyit szivattyúz most?", "How much is it generating and pumping now?"] : x.links ? ["Mennyit visz most?", "How much is it carrying now?"] : ["Mennyit termel most?", "How much is it generating now?"]; h.setAttribute("data-hu", H[0]); h.setAttribute("data-en", H[1]); h.textContent = two(H); $("termeles").hidden = !x.now && !x.nowNote; if ($("termeles").hidden) return; if (x.storage) return both(when, box); if (x.links) return carried(when, box);
      if (!x.now) { when.textContent = ""; box.innerHTML = '<p class="tc-none">' + esc(two(x.nowNote)) + "</p>"; return; }
      if (!m || failed) { when.textContent = ""; box.innerHTML = '<p class="hint">' + (failed ? t("A termelési adatok most nem érhetők el.", "Generation data are not available right now.") : t("Az adatok betöltése…", "Loading data…")) + "</p>"; return; }
      const i = m.now, r = T.now(EU, m, x.now, i), top = r.rows.slice(0, 10), mx = top.length ? top[0].mw : 1, nm = (z) => EU.name(z, en()), rest = r.rows.slice(10);
      when.innerHTML = i < 0 ? "" : esc(new Date(m.ts[i]).toLocaleDateString(en() ? "en-GB" : "hu-HU", { year: "numeric", month: "long", day: "numeric", timeZone: "Europe/Budapest" }) + ", " + EU.clock(m.ts[i])) + ', MW <span class="gq gq-measured"><span class="sw" aria-hidden="true"></span>' + t("MÉRT", "MEASURED") + "</span>";
      box.innerHTML = (top.length ? '<ol class="tc-bars">' + top.map((o) => "<li><span>" + esc(nm(o.z)) + '</span><i style="width:' + Math.max(0.6, 100 * o.mw / mx).toFixed(1) + "%;background:var(--f-" + x.fuel + ')"></i><b>' + N(o.mw) + "</b></li>").join("") + "</ol>" : '<p class="tc-none">' + (i < 0 ? t("Most nincs friss adat.", "There are no recent data.") : t("Ebben az órában egyik ország sem közölt termelést ebből a forrásból.", "No country reported generation from this source in this hour.")) + "</p>") +
        '<p class="hint">' + (rest.length ? t("További " + rest.length + " ország együtt: ", "Another " + rest.length + (rest.length === 1 ? " country: " : " countries together: ")) + N(rest.reduce((s, o) => s + o.mw, 0)) + " MW. " : "") + (x.nowNote ? esc(two(x.nowNote)) + " " : "") + (r.none.length && i >= 0 ? t("Nincs friss, forrásonkénti adat: ", "No recent data by source: ") + esc(r.none.map(nm).join(", ")) + "." : "") + t(" Forrás: ENTSO-E Transparency Platform.", " Source: ENTSO-E Transparency Platform.") + "</p>";
    }

    // ---- előnyök, korlátok, források
    function text() {
      const li = (a) => a.map((p) => "<li>" + esc(two(p)) + "</li>").join(""); $("tcPro").innerHTML = li(x.pro); $("tcCon").innerHTML = li(x.con);
      const used = Array.from(new Set(x.nums.map((n) => n[4]))), scene = { nuclear: "nuclear", reactors: "reactors", agr: "agr", ccgt: "ccgt", ocgt: "ocgt", coal: "coal", wte: "wte", bio: "bio", chp: "chp", hydro: "hydro", hydrores: "hydrores", tidal: "tidal", geo: "geo", phs: "phs", wind: "wind", offshore: "offshore", solar: "solar", csp: "csp", battery: "battery", caes: "caes", laes: "laes", fly: "fly", heat: "heat", flow: "flow", smr: "smr", ccs: "ccs", dual: "dual", inv: "inv", h2: "h2", syn: "syn", pst: "pst", hvdc: "hvdc", sub: "substation" }[x.id], S = root.GFTour && root.GFTour.scenes[scene];
      $("tcSrc").innerHTML = "<li>" + (S && S.src ? S.src() : "") + "</li>" + used.map((k) => "<li><b>" + esc(x.nums.filter((n) => n[4] === k).map((n) => two(n[0])).join(", ")) + ":</b> " + esc(two(T.SRC[k])) + (T.SRC[k][2] ? ' <a href="' + T.SRC[k][2] + '" rel="noopener">' + new URL(T.SRC[k][2]).hostname + "</a>" : "") + "</li>").join("") +
        (x.types.length || x.ids ? "<li><b>" + t("Térkép és lista:", "Map and list:") + "</b> " + t("powerplantmatching (CC BY 4.0), 100 MW-tól; Magyarország: © OpenStreetMap-közreműködők. Névleges, tájékoztató adat. Az országok alakja: Natural Earth.", "powerplantmatching (CC BY 4.0), from 100 MW; Hungary: © OpenStreetMap contributors. Nameplate data for orientation. Country shapes: Natural Earth.") + "</li>" : "") +
        (x.nations && chp ? "<li><b>" + t("Térkép és lista:", "Map and list:") + "</b> " + t("Eurostat, nrg_chp_cpfe (kapcsolt egységek, frissítve ", "Eurostat, nrg_chp_cpfe (CHP units, updated ") + esc(String(chp.updated.nrg_chp_cpfe).slice(0, 10)) + t(") és nrg_ind_peh (teljes termelés), " + chp.year + "-es adatév, CC BY 4.0. Éves, közölt adat. Az országok alakja: Natural Earth.", ") and nrg_ind_peh (total generation), data year " + chp.year + ", CC BY 4.0. Annual published data. Country shapes: Natural Earth.") + "</li>" : "") +
        (x.links ? "<li><b>" + t("Térkép és lista:", "Map and list:") + "</b> " + t("PyPSA-Eur (CC BY 4.0), az újabbaknál az üzemeltetők közlései. Névleges, tájékoztató adat; 300 MW-tól, a tengeri szélparkok csatlakozásai nélkül. Az országok alakja: Natural Earth.", "PyPSA-Eur (CC BY 4.0), for newer links the statements of the operators. Nameplate data for orientation; from 300 MW, without the connections of offshore wind farms. Country shapes: Natural Earth.") + "</li><li><b>" + t("Átvitel most:", "Transfer now:") + "</b> ENTSO-E Transparency Platform" + t(", mért fizikai határáramlás.", ", measured physical cross-border flows.") + "</li>" : "") +
        (x.track ? "<li><b>" + t("Napkövető és kétoldalas napelem:", "Tracking and bifacial panels:") + "</b> " + root.GFTour.scenes.solartrack.src() + " " + t("Éves többlet: NREL, mérések és számítások.", "Annual gain: NREL, measurements and models.") + ' <a href="https://www.osti.gov/biblio/1514849" rel="noopener">OSTI 1514849</a></li>' : "") +
        (x.now ? "<li><b>" + t("Termelés most:", "Generation now:") + "</b> ENTSO-E Transparency Platform" + t(", az utolsó óra, amelyről a legtöbb ország közölt.", ", the last hour most countries reported.") + (m && m.now >= 0 ? EU.source(m, null, en(), m.now, m.now, true) : "") + "</li>" : "") + "<li>" + t("A rajz és az animáció elvi, nem méretarányos; nem egy konkrét erőmű és nem kapcsolási utasítás.", "The drawing and the animation are conceptual and not to scale; not a specific plant and not a switching instruction.") + "</li>";
    }
    function all() { head(); picture(); tracker(); stock(); live(); where(); output(); text(); }
    function spot(id) {      // a menüben a technológia polca a kijelölt: erőművek, tárolás vagy hálózati berendezések
      const shelf = (T.shelfOf(id) || {}).id; doc.body.setAttribute("data-spot", "tudasbazis.html" + ({ tar: "#polc-tar", hal: "#polc-hal" }[shelf] || "")); doc.dispatchEvent(new Event("gf-jump"));
    }
    function go(id, push) {
      const n = T.byId(id); if (!n || n === x) return; x = n;
      spot(id);
      if (push) { const u = new URL(root.location.href); u.searchParams.set("t", id); u.searchParams.delete("v"); u.hash = ""; root.history.pushState(null, "", u); }
      host.gfPick(id); all();
    }
    host.addEventListener("gf-tech", (e) => go(e.detail, true));
    root.addEventListener("popstate", () => go(wanted(), false)); spot(x.id);
    $("tcEl").addEventListener("click", (e) => { if (!e.target.closest("a") || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); host.gfView("elec"); host.scrollIntoView({ behavior: P.still() ? "instant" : "smooth", block: "start" }); host.querySelector('[data-view="elec"]').focus({ preventScroll: true }); });
    $("tcRun").addEventListener("click", () => { run = !run; motion(); });
    ["tcTop", "tcSee"].forEach((id) => $(id).addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (!b) return; const p = (x.links ? hv : x.nations ? nat : L).find((q) => q.id === b.getAttribute("data-id")); chosen(p); if (p.ends) { const g = 60 + Math.hypot(p.ends[0][0] - p.ends[1][0], p.ends[0][1] - p.ends[1][1]); return map.fit([p.at[0] - g, p.at[1] - g * 0.78, 2 * g, 1.56 * g], 900); } map.fit([p.at[0] - 90, p.at[1] - 70, 180, 140], 900); }));
    doc.addEventListener("visibilitychange", motion);
    if (root.IntersectionObserver) new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; motion(); }).observe($("tcPic")); else seen = true;
    doc.addEventListener("gf-language", () => { head(); motion(); picture(); live(); where(); output(); text(); });
    if (host.gfPick) host.gfPick(x.id); else host.setAttribute("data-tech", x.id);
    all();
    P.plants().then((a) => { L = a; where(); }, () => { $("tcCount").textContent = t("Az erőműlista most nem érhető el.", "The list of power plants is not available right now."); });
    const get = (f) => root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null);
    Promise.all([get("countries.json"), get("europe.json"), get("engineer.json")]).then((a) => { m = EU.model(a[0], a[1], a[2]); failed = m.now < 0; stock(); output(); if (m.filled) text(); $("technologia").setAttribute("data-ready", "1"); });
  }
  root.GFTechPage = { mount };
})(window);
