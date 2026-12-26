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
    let x = T.byId(wanted()), L = null, failed = false, m = null, late = null, map = null, run = true, seen = false, sto = null, breath = null, shown = false;
    const host = $("engHost");

    // ---- cím, három szám, mozgó rajz
    function head() {
      const h = $("h-technologia"), tab = x.t.map((n, i) => n + (i ? " – how does it work? | EuroPhase" : " – hogyan működik? | EuroPhase")), html = doc.documentElement;
      h.setAttribute("data-hu", x.q[0]); h.setAttribute("data-en", x.q[1]); h.textContent = two(x.q); html.setAttribute("data-title-hu", tab[0]); html.setAttribute("data-title-en", tab[1]); doc.title = two(tab);
      $("tcLead").textContent = two(x.lead);
      $("tcNums").innerHTML = x.nums.map((n) => '<div class="eu-num"><dt>' + esc(two(n[0])) + "</dt><dd>" + esc(two(n[1])) + " <small>" + esc(two(n[2])) + '</small></dd><dd class="n">' + esc(two(n[3])) + "</dd></div>").join("");
      $("tcTyp").innerHTML = t("Jellemző értékek, nem egy konkrét erőmű adatai. ", "Typical values, not data of a specific plant. ") + '<a href="#forrasok">' + t("Források", "Sources") + "</a>";
    }
    function picture() {
      const box = $("tcPic"), want = x;
      P.drawing(x).then((G) => { if (want !== x) return; box.innerHTML = P.svg(G, two(x.t) + t(", térhatású, mozgó rajz", ", spatial, moving drawing")); motion(); }, () => { box.innerHTML = '<p class="nodata">' + t("A rajz most nem tölthető be.", "The drawing cannot be loaded right now.") + "</p>"; });
    }
    function motion() { const on = run && seen && !P.still() && !doc.hidden; $("tcPic").className = "tc-pic gfiso-animated ccgt-detailed" + (on ? " gfiso-playing ccgt-playing" : ""); const b = $("tcRun"); b.hidden = P.still(); b.textContent = run ? t("Mozgás szüneteltetése", "Pause motion") : t("Mozgás indítása", "Start motion"); }

    // ---- hol van Európában
    function where() {
      const has = x.types.length > 0; $("hol").hidden = !has; if (!has || !L) return;
      const v = T.pick(L, { t: x.types[0] }), top = v.slice(0, 10), where = new Set(v.map((p) => p.c)).size;
      $("tcCount").innerHTML = "<b>" + N(v.length) + "</b> " + t("erőmű " + where + " országban, összesen ", v.length === 1 ? "plant, " : "plants in " + where + (where === 1 ? " country, " : " countries, ")) + "<b>" + P.power(T.sum(v)) + "</b>" + t(" beépített teljesítmény. ", " installed in total. ") + esc(two(x.map));
      if (!map) { map = root.GFPlantMap.create($("tcMap"), { tip: P.tipHTML, hint: P.hint, onSelect: (p) => chosen(p), onView: (z) => $("tcMap").parentNode.classList.toggle("in", z > 1.01) }); P.wireZoom($("tcZoom"), map); }
      map.set(v); map.select(null); map.home(0);
      map.label(two(x.t) + t(": hol van Európában. A legnagyobbak a térkép mellett listában is olvashatók.", ": where in Europe. The largest are also listed next to the map."));
      $("tcZoom").innerHTML = P.zoomBar(); $("tcTopH").textContent = top.length === 10 ? t("A tíz legnagyobb", "The ten largest") : top.length === 1 ? t("Az egyetlen", "The only one") : t("A legnagyobbak", "The largest"); $("tcTop").innerHTML = top.map((p) => P.row(p, P.land(p.c) + (p.s ? ", " + two(P.STATE[p.s]) : ""))).join(""); chosen(null);
      const see = (x.see || []).map((g) => [g[0], g[1].map((id) => L.find((p) => p.id === id)).filter(Boolean)]).filter((g) => g[1].length); $("tcSee").hidden = !see.length;
      $("tcSee").innerHTML = see.map((g) => "<span>" + esc(two(g[0])) + ": " + g[1].map((p) => '<button type="button" data-id="' + p.id + '">' + esc(P.nameOf(p)) + "</button> (" + esc(P.land(p.c)) + ")").join(", ") + ".</span>").join(" ");
    }
    function chosen(p) { map.select(p); $("tcSel").innerHTML = p ? "<b>" + esc(P.nameOf(p)) + "</b>, " + esc(P.land(p.c)) + ": " + N(p.mw) + " MW" + (p.y ? t(", az első üzembe helyezés éve ", ", first commissioned in ") + p.y : "") : t("Kattints egy pontra vagy egy névre.", "Click a dot or a name."); [].forEach.call($("tcTop").querySelectorAll("[data-id]"), (b) => b.setAttribute("aria-pressed", String(!!p && b.getAttribute("data-id") === p.id))); }

    // ---- szivattyús tározó: külön adatfájl (storage.json), csak ennél a technológiánál töltődik be
    // odagördül, és ott is marad, amíg a fölötte lévő részek betöltődnek: a néző első mozdulatáig, legfeljebb 4 másodpercig
    function land(sec) {
      const to = () => sec.scrollIntoView({ block: "start", behavior: "instant" }), ev = ["wheel", "touchstart", "keydown", "pointerdown"]; to(); if (!root.ResizeObserver) return;
      const ro = new ResizeObserver(to), end = () => { ro.disconnect(); ev.forEach((n) => root.removeEventListener(n, end)); };
      [$("technologia"), $("engHead")].forEach((e) => ro.observe(e)); ev.forEach((n) => root.addEventListener(n, end, { passive: true })); root.setTimeout(end, 4000);
    }
    function reservoir() {
      const sec = $("tarozo"), z = new URLSearchParams(root.location.search).get("tarozo"); sec.hidden = !x.storage; if (breath) { breath.destroy(); breath = null; } if (!x.storage || !m) return;
      if (!sto) { sto = get("storage.json").then((S) => { EU.addStorage(m, S); if (x.storage) { reservoir(); output(); } }); return; }
      if (!m.sto) return;
      breath = root.GFTarozo.mount($("tzHost"), m, { zone: z, onPick: (c) => { const u = new URL(root.location.href); u.searchParams.set("tarozo", c); root.history.replaceState(null, "", u); } });
      if (!shown && (z || root.location.hash === "#tarozo")) land(sec); shown = true;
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

    // ---- mennyit termel most
    function output() {
      const box = $("tcNow"), when = $("tcWhen"), h = $("h-termeles"), H = x.storage ? ["Mennyit termel, és mennyit szivattyúz most?", "How much is it generating and pumping now?"] : ["Mennyit termel most?", "How much is it generating now?"]; h.setAttribute("data-hu", H[0]); h.setAttribute("data-en", H[1]); h.textContent = two(H); $("termeles").hidden = x.id === "sub"; if (x.id === "sub") return; if (x.storage) return both(when, box);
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
      const used = Array.from(new Set(x.nums.map((n) => n[4]))), scene = { nuclear: "nuclear", ccgt: "ccgt", hydro: "hydro", phs: "phs", wind: "wind", offshore: "offshore", solar: "solar", battery: "battery", caes: "caes", sub: "substation" }[x.id], S = root.GFTour && root.GFTour.scenes[scene];
      $("tcSrc").innerHTML = "<li>" + (S && S.src ? S.src() : "") + "</li>" + used.map((k) => "<li><b>" + esc(x.nums.filter((n) => n[4] === k).map((n) => two(n[0])).join(", ")) + ":</b> " + esc(two(T.SRC[k])) + (T.SRC[k][2] ? ' <a href="' + T.SRC[k][2] + '" rel="noopener">' + new URL(T.SRC[k][2]).hostname + "</a>" : "") + "</li>").join("") +
        (x.types.length ? "<li><b>" + t("Térkép és lista:", "Map and list:") + "</b> " + t("powerplantmatching (CC BY 4.0), 100 MW-tól; Magyarország: © OpenStreetMap-közreműködők. Névleges, tájékoztató adat. Az országok alakja: Natural Earth.", "powerplantmatching (CC BY 4.0), from 100 MW; Hungary: © OpenStreetMap contributors. Nameplate data for orientation. Country shapes: Natural Earth.") + "</li>" : "") +
        (x.now ? "<li><b>" + t("Termelés most:", "Generation now:") + "</b> ENTSO-E Transparency Platform" + t(", az utolsó óra, amelyről a legtöbb ország közölt.", ", the last hour most countries reported.") + "</li>" : "") + "<li>" + t("A rajz és az animáció elvi, nem méretarányos; nem egy konkrét erőmű és nem kapcsolási utasítás.", "The drawing and the animation are conceptual and not to scale; not a specific plant and not a switching instruction.") + "</li>";
    }
    function all() { head(); picture(); reservoir(); where(); output(); text(); }
    function go(id, push) {
      const n = T.byId(id); if (!n || n === x) return; x = n;
      if (push) { const u = new URL(root.location.href); u.searchParams.set("t", id); u.hash = ""; root.history.pushState(null, "", u); }
      host.gfPick(id); all();
    }
    host.addEventListener("gf-tech", (e) => go(e.detail, true));
    root.addEventListener("popstate", () => go(wanted(), false));
    $("tcRun").addEventListener("click", () => { run = !run; motion(); });
    ["tcTop", "tcSee"].forEach((id) => $(id).addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (!b) return; const p = L.find((q) => q.id === b.getAttribute("data-id")); chosen(p); map.fit([p.at[0] - 90, p.at[1] - 70, 180, 140], 900); }));
    doc.addEventListener("visibilitychange", motion);
    if (root.IntersectionObserver) new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; motion(); }).observe($("tcPic")); else seen = true;
    doc.addEventListener("gf-language", () => { head(); motion(); const s = $("tcPic").firstElementChild; if (s && s.tagName === "svg") s.setAttribute("aria-label", two(x.t) + t(", térhatású, mozgó rajz", ", spatial, moving drawing")); where(); output(); text(); if (breath) breath.redraw(); });
    if (host.gfPick) host.gfPick(x.id); else host.setAttribute("data-tech", x.id);
    all();
    P.plants().then((a) => { L = a; where(); }, () => { $("tcCount").textContent = t("Az erőműlista most nem érhető el.", "The list of power plants is not available right now."); });
    const get = (f) => root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null);
    Promise.all([get("countries.json"), get("europe.json"), get("engineer.json")]).then((a) => { m = EU.model(a[0], a[1], a[2]); failed = m.now < 0; reservoir(); output(); $("technologia").setAttribute("data-ready", "1"); });
  }
  root.GFTechPage = { mount };
})(window);
