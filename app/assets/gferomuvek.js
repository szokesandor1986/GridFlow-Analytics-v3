/* EuroPhase – Erőművek oldal (E13): európai erőműtérkép szűrővel, a kameraút (L3) és a technológiai katalógus.
   Adat: plants-eu.json (powerplantmatching, 100 MW-tól) és plants3.json (Magyarország minden erőműve). A listák névleges adatok, nem mérések.
   Térkép: gfplantmap.js; technológiák és szűrés: gftech.js; vetület és országnevek: gfeuropa.js. Magyar és angol. Global: GFEromuvek. */
(function (root) {
  "use strict";
  const T = root.GFTech, EU = root.GFEuropa, OWN = { DE: ["Németország", "Germany"], LU: ["Luxemburg", "Luxembourg"] }, STEPS = 4, HOLD = 3400;
  const en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), two = (a) => (Array.isArray(a) ? a[en() ? 1 : 0] : a), N = (v, d) => EU.nf(v, d, en());
  const land = (c) => (OWN[c] ? two(OWN[c]) : EU.name(c, en())), zones = (c) => (c === "DE" || c === "LU" ? ["DE_LU"] : EU.SPLIT[c] || [c]);
  const still = () => !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const power = (v) => (v >= 1000 ? N(v / 1000, v >= 99500 ? 0 : 1) + "\u00a0GW" : N(v) + "\u00a0MW"), STATE = { offline: ["tartósan nem termel", "not generating for a long time"], reserve: ["tartalékban áll", "kept in reserve"], starting: ["üzembe helyezés alatt", "being commissioned"] };
  let list = null;
  /** A két erőműlista közös alakban; kérésre töltődik, egyszer. */
  function plants() {
    if (!list) list = Promise.all([root.GF.getJson("plants-eu.json", { static: true }), root.GF.getJson("plants3.json", { static: true }).catch(() => null)]).then((a) => Object.assign(T.join(a[0], a[1], EU.project), { eu: a[0], hu: !!a[1] }), (e) => { list = null; throw e; });
    return list;
  }
  // a rajzok szkriptjei csak akkor töltődnek, amikor kellenek
  const wait = {};
  function script(f) {
    if (f === "gftour.js" && root.GFTour) return Promise.resolve();
    return (wait[f] = wait[f] || new Promise((res, rej) => {
      const s = document.createElement("script"); s.src = root.GF.at("assets/" + f); s.async = false; s.onload = res; s.onerror = () => { delete wait[f]; rej(new Error(f)); }; document.head.append(s);
    }));
  }
  const drawing = (tech) => (root[tech.iso] ? Promise.resolve(root[tech.iso]) : Promise.all(["gfiso-core.js", "gfiso-motion.js", "gfiso-kit.js"].concat(tech.files).map(script)).then(() => root[tech.iso]));
  // a rajz elemei itt nem gombok (azok a végigvezetett nézetben kattinthatók), ezért a billentyűzet sem áll meg rajtuk
  const bare = (G, move, set) => G.scene(move, set ? { set } : undefined).replace(/ role="button" tabindex="0"( aria-label="[^"]*")?/g, "");
  const svg = (G, label, set) => '<svg viewBox="' + (G.viewBox ? G.viewBox() : "0 0 610 365") + '" ' + (label ? 'role="img" aria-label="' + root.GF.esc(label) + '"' : 'aria-hidden="true"') + ' focusable="false">' + bare(G, true, set) + "</svg>";
  const key = (chosen) => (chosen ? [] : T.CLASSES).map((x) => '<span><i class="s c" style="background:var(--f-' + x[2] + ')"></i>' + two(x[1]) + "</span>").join("") + '<span><i class="s c o"></i>' + t("nem üzemel, tartalék vagy most indul", "not operating, reserve or starting") + "</span>";
  const nameOf = (p) => (en() ? p.n.replace(/^Névtelen \S+/, "Unnamed plant") : p.n);   // a név nélküli magyar kiserőművek
  const tipHTML = (p) => "<b>" + root.GF.esc(nameOf(p)) + '</b><span class="v">' + N(p.mw) + " <small>MW</small></span>" + root.GF.esc(two(p.type) + ", " + land(p.c)) + (p.s ? "<br>" + two(STATE[p.s]) : "");
  const row = (p, more) => '<li><button type="button" data-id="' + root.GF.esc(p.id) + '"><i class="em-d ' + p.k + (p.s ? " o" : "") + '" aria-hidden="true"></i><span>' + root.GF.esc(nameOf(p)) + "<small>" + root.GF.esc(more) + "</small></span><b>" + N(p.mw) + "\u00a0MW</b></button></li>";
  const zoomBar = () => '<div class="pm-btns" role="group" aria-label="' + t("Térképnézet", "Map view") + '"><button type="button" data-z="in" aria-label="' + t("Nagyítás", "Zoom in") + '">+</button><button type="button" data-z="out" aria-label="' + t("Kicsinyítés", "Zoom out") + '">−</button><button type="button" data-z="home" class="w">' + t("Egész Európa", "All of Europe") + "</button></div>";
  function wireZoom(bar, map) { bar.addEventListener("click", (e) => { const b = e.target.closest("[data-z]"); if (!b) return; const z = b.getAttribute("data-z"); if (z === "home") map.home(700); else map.zoomBy(z === "in" ? 1.8 : 1 / 1.8); }); }
  const hint = () => t("Nagyítás: Ctrl + görgő, dupla kattintás vagy a + és − gomb", "Zoom: Ctrl + wheel, double-click or the + and − buttons");
  const country = (c, ratio) => EU.frame(zones(c).map((z) => root.GFEuMap.shapes[z]).filter(Boolean), ratio);
  /** A rajz egy berendezésének kivágata, vagy null, ha az a rajz nagy részét elfoglalja. */
  function closeUp(sv, id) {
    let b = null; sv.querySelectorAll('[data-iso-part="' + id + '"]').forEach((g) => { const q = g.getBBox(); if (q.width) b = b ? [Math.min(b[0], q.x), Math.min(b[1], q.y), Math.max(b[2], q.x + q.width), Math.max(b[3], q.y + q.height)] : [q.x, q.y, q.x + q.width, q.y + q.height]; });
    const f = sv.viewBox.baseVal; if (!b) return null; let w = Math.max((b[2] - b[0]) * 1.5, f.width * 0.4), h = w * f.height / f.width; if (h < (b[3] - b[1]) * 1.35) { h = (b[3] - b[1]) * 1.35; w = h * f.width / f.height; }
    return w > f.width * 0.85 ? null : [(b[0] + b[2]) / 2 - w / 2, (b[1] + b[3]) / 2 - h / 2, w, h];
  }

  function mount(doc) {
    const $ = (id) => doc.getElementById(id), esc = root.GF.esc, side = $("emSide"), carry = (h) => root.GF.carry(h, root.location.search), q0 = new URLSearchParams(root.location.search), t0 = q0.get("t");
    const f = { g: null, t: null, c: "", min: 0, q: "" }; if (T.groupOf(t0)) { f.t = t0; f.g = T.groupOf(t0)[0]; } else if (T.GROUPS.some((g) => g[0] === t0)) f.g = t0;
    let L = null, sel = null, tour = null;
    $("emMap").innerHTML = ""; const map = root.GFPlantMap.create($("emMap"), { tip: tipHTML, hint, onSelect: (p) => { if (tour) return; select(p); }, onView: (z) => { $("emMap").parentNode.classList.toggle("in", z > 1.01); } });
    const byId = (id) => L.find((p) => p.id === id);

    // ---- szűrő
    const vis = () => T.pick(L, f), without = (k) => T.pick(L, Object.assign({}, f, k));
    function chips() {
      const base = L ? without({ g: null, t: null }) : [], b = (on, attr, text, n) => '<button type="button" class="ex-chip" ' + attr + ' aria-pressed="' + on + '"' + (L && !n ? " disabled" : "") + ">" + esc(text) + (L ? " <small>" + N(n) + "</small>" : "") + "</button>";
      $("emG").setAttribute("aria-label", t("Energiahordozó", "Energy source"));
      $("emG").innerHTML = b(!f.g, 'data-g=""', t("Mind", "All"), base.length) + T.GROUPS.map((g) => b(f.g === g[0], 'data-g="' + g[0] + '"', two(g[1]), base.filter((p) => g[2].indexOf(p.t) >= 0).length)).join("");
      const g = f.g && T.GROUPS.find((x) => x[0] === f.g), ty = L && L.eu.types, box = $("emT");
      box.innerHTML = (g && g[2].length > 1 ? '<span class="lb">' + t("Pontosabban:", "More exactly:") + "</span>" + b(!f.t, 'data-t=""', t("Mind", "All"), base.filter((p) => g[2].indexOf(p.t) >= 0).length) + g[2].map((x) => b(f.t === x, 'data-t="' + x + '"', ty ? two([ty[x].hu, ty[x].en]) : x, base.filter((p) => p.t === x).length)).join("") : "") + '<div class="eu-key">' + key(!!g) + "</div>";
    }
    function form() {
      const box = $("emForm"), all = L ? Array.from(new Set(L.map((p) => p.c))).sort((a, b) => land(a).localeCompare(land(b), en() ? "en" : "hu")) : [];
      box.innerHTML = '<label class="eu-find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L22 22"/></svg><input type="search" id="emQ" autocomplete="off" placeholder="' + t("Erőmű neve", "Plant name") + '" aria-label="' + t("Erőmű keresése név szerint", "Find a plant by name") + '"></label>' +
        '<label><span class="vh">' + t("Ország", "Country") + '</span><select id="emC"><option value="">' + t("Minden ország", "Every country") + "</option>" + all.map((c) => '<option value="' + c + '">' + esc(land(c)) + "</option>").join("") + "</select></label>" +
        '<label><span class="vh">' + t("Legkisebb teljesítmény", "Minimum capacity") + '</span><select id="emM">' + [[0, t("Bármekkora", "Any size")], [300, "≥ 300 MW"], [1000, "≥ 1 GW"], [2000, "≥ 2 GW"]].map((x) => '<option value="' + x[0] + '">' + x[1] + "</option>").join("") + "</select></label>";
      $("emQ").value = f.q; $("emC").value = f.c; $("emM").value = f.min;
    }
    function apply(fly) { const v = vis(); chips(); map.show(v); if (sel && v.indexOf(sel) < 0) { sel = null; map.select(null); } drawings(); panel(); under(); if (fly) frame(700); }
    function frame(ms) { map.highlight(f.c ? zones(f.c) : []); return f.c ? map.fit(country(f.c, map.ratio()), ms) : map.home(ms); }

    // ---- oldalsáv: lista, egy erőmű adatai, vagy a kameraút állomása
    function panel() {
      if (!L) return; if (tour) return stop(); side.className = "em-side";
      const v = vis(); $("emForm").hidden = !!sel;
      if (sel) return void (side.innerHTML = detail(sel));
      const all = [f.g && !f.t ? two(T.GROUPS.find((g) => g[0] === f.g)[1]) : "", f.c ? land(f.c) : ""].filter(Boolean).join(", ");
      side.innerHTML = '<p class="em-n"><b>' + N(v.length) + "</b> " + t("erőmű", v.length === 1 ? "plant" : "plants") + ", <b>" + power(T.sum(v)) + "</b>" + (all ? '<span class="vh"> – ' + esc(all) + "</span>" : "") + "</p>" +
        (v.length ? '<p class="hint em-el">' + t("Válassz egy erőművet: a <b>rajzai</b> a térkép alatt jelennek meg.", "Choose a plant: its <b>drawings</b> appear below the map.") + "</p>" : "") +
        (v.length ? '<ol class="em-list">' + v.slice(0, 9).map((p) => row(p, two(p.type) + ", " + land(p.c))).join("") + "</ol>" + (v.length > 9 ? '<p class="hint">' + t("A kilenc legnagyobb. A többi a térképen és a szűrővel érhető el.", "The nine largest. The rest are on the map and through the filter.") + "</p>" : "") : '<p class="hint">' + t("Nincs ilyen erőmű a listában. Próbálj kevesebb szűrőt.", "No such plant in the list. Try fewer filters.") + "</p>") + tourButton(target());
    }
    // a kameraút célja: a kijelölt erőmű, különben a szűrés legnagyobb rajzolt technológiájú tagja; szűrés nélkül Paks
    const target = () => (sel && T.ofPlant(sel) ? sel : sel ? null : (!f.g && !f.t && !f.c && !f.q && byId("paks")) || vis().find((p) => T.ofPlant(p) && !p.s) || vis().find((p) => T.ofPlant(p)) || null);
    const tourButton = (p) => (p ? '<button type="button" class="em-go" data-tour="' + esc(p.id) + '">' + t("Kameraút: Európától a gépekig", "Camera tour: from Europe to the machines") + (sel ? "" : "<small>" + t("Példa: ", "Example: ") + esc(p.n) + "</small>") + "</button>" : "");
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1), techLink = (p) => { const k = T.kindOf(p); return "technologia.html?t=" + T.ofPlant(p).id + (k ? "&v=" + k[0] : ""); };
    function detail(p) {
      const same = L.filter((x) => x.c === p.c && x.t === p.t && !x.s), r = same.indexOf(p) + 1, tech = T.ofPlant(p), kind = T.kindOf(p), brief = T.briefOf(p.t);
      const rows = [[t("Beépített teljesítmény", "Installed capacity"), N(p.mw, p.mw < 10 ? 1 : 0) + " MW"], [t("Első üzembe helyezés", "First commissioned"), p.y || t("nem ismert", "not known")], p.units ? [t("Egységek száma", "Number of units"), N(p.units)] : null, kind ? [t("Reaktorok", "Reactors"), two(kind[2])] : null, p.w ? [t("Közös erőmű", "Shared with"), land(p.w)] : null, p.s ? [t("Állapot", "Status"), two(STATE[p.s])] : null, r && same.length > 1 ? [t("Nagyság szerint az országban, típusán belül", "By size within its type in the country"), t(r + ". (" + same.length + " közül)", "no. " + r + " of " + same.length)] : null].filter(Boolean);
      return '<button type="button" class="em-back">' + t("‹ Vissza a listához", "‹ Back to the list") + '</button><h3 tabindex="-1">' + esc(nameOf(p)) + '</h3><p class="em-ty"><i class="em-d ' + p.k + (p.s ? " o" : "") + '" aria-hidden="true"></i>' + esc(two(p.type) + ", " + land(p.c)) + "</p><dl>" + rows.map((x) => "<dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd>").join("") + "</dl>" + tourButton(target()) +
        (tech ? '<p class="em-ln"><a href="' + carry(techLink(p)) + '">' + t("Hogyan működik? ", "How does it work? ") + esc(kind ? cap(two(kind[1])) : two(tech.t)) + " →</a></p>" : brief ? '<p class="em-ln"><a href="#adatlap-' + brief.id + '">' + t("Rövid adatlap: ", "Short data sheet: ") + esc(two(brief.t)) + " ↓</a></p>" : "") +
        (T.drawingOf(p) ? '<p class="em-ln"><a class="em-toel" href="#emElec">' + t("Rajzok: sémarajz, 3D, villamos ↓", "Drawings: schematic, 3D, electrical ↓") + "</a></p>" : "") +
        (p.c === "HU" ? '<p class="em-ln"><a href="' + carry("magyar-eromuvek.html?p=" + encodeURIComponent(p.id) + "#eromuvek") + '">' + t("Mennyit termel most? →", "How much is it generating now? →") + "</a></p>" : "");
    }
    // ---- a kijelölt erőmű rajzai a térkép alatt, négy nézetben (gfengineering.js); kijelölés nélkül a szűrés legnagyobb működő erőműve a példa
    const VIEW = { semarajz: "schematic", vezetett: "tour", "3d": "iso", villamos: "elec" }, viewName = (v) => Object.keys(VIEW).find((k) => VIEW[k] === v);
    let shown = null, view = VIEW[q0.get("nezet")] || (root.location.hash === "#villamos" ? "elec" : "schematic"), near = false;
    const circuit = (p) => (p && root.GFPlantScenes && root.GFPlantScenes.electricFor ? root.GFPlantScenes.electricFor(p.t, p.n, p.id) : null);
    const example = () => { const v = vis(); return v.find((p) => !p.s && T.drawingOf(p)) || v.find((p) => T.drawingOf(p)) || null; };
    // típusválasztó a rajzokhoz: a típus legnagyobb működő erőműve nyílik ki (ha nincs ilyen, a legnagyobb)
    const biggest = (ty) => { const v = L.filter((p) => p.t === ty).sort((a, b) => b.mw - a.mw); return v.find((p) => !p.s) || v[0] || null; };
    const SHORT = { nuclear: ["Atom", "Nuclear"], lignite: ["Lignit", "Lignite"], hard_coal: ["Kőszén", "Hard coal"], oil_shale: ["Olajpala", "Oil shale"], ccgt: ["Kombinált ciklus", "Combined cycle"], gas: ["Gázturbina", "Gas turbine"], oil: ["Olaj", "Oil"], hydro_ror: ["Folyami víz", "Run-of-river"], hydro_res: ["Tározós víz", "Reservoir hydro"], phs: ["Szivattyús tározó", "Pumped storage"],
      tidal: ["Árapály", "Tidal"], wind_on: ["Szél", "Onshore wind"], wind_off: ["Tengeri szél", "Offshore wind"], solar: ["Napelem", "Solar PV"], csp: ["Naphő", "Solar thermal"], bio: ["Biomassza", "Biomass"], waste: ["Hulladék", "Waste"], geo: ["Geotermikus", "Geothermal"], battery: ["Akkumulátor", "Battery"], caes: ["Sűrített levegő", "Compressed air"] };
    function circuits() {
      const box = $("emElT"), KEYS = Object.keys((root.GFPlantScenes || {}).EL_TYPES || {}); box.setAttribute("aria-label", t("Erőműtípus a rajzhoz", "Power plant type for the drawings"));
      box.innerHTML = L ? KEYS.map((k) => [k, biggest(k)]).filter((x) => x[1]).map((x) => '<button type="button" class="ex-chip" data-el="' + x[0] + '" aria-pressed="' + (!!shown && shown.p.t === x[0]) + '">' + esc(two(SHORT[x[0]] || x[1].type)) + "</button>").join("") : "";
    }
    function openCircuit(ty) { const p = biggest(ty); if (!p) return; near = true; f.t = null; f.g = null; f.c = ""; f.min = 0; f.q = ""; form(); apply(); select(p, true); }
    // az oldal „Rajzok” gombja és a kívülről jövő hivatkozás (#villamos) a villamos nézetet nyitja, ha a cím nem kér másikat (?nezet=3d#villamos)
    function toCircuit() { if (root.location.hash !== "#villamos" || !L) return; near = true; look(VIEW[new URLSearchParams(root.location.search).get("nezet")] || "elec"); $("villamos").scrollIntoView({ behavior: "instant", block: "start" }); }
    function look(v) { if (shown && shown.inst) { if (view !== v) shown.inst.look(v); } else { view = v; drawings(); } }
    // a cím a kijelölt erőművet és a nézetet is őrzi, így minden erőmű rajzára lehet hivatkozni
    function address() { const u = new URL(root.location.href), set = (k, v) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k)); set("e", sel && sel.id); set("nezet", view === "schematic" && root.location.hash !== "#villamos" ? "" : viewName(view)); if (u.href !== root.location.href) root.history.replaceState(root.history.state, "", u); }
    const OFF = () => t("Az erőmű tartósan nem termel, ezért a villamos rajza áll.", "The plant has not been generating for a long time, so its electrical diagram stands still.");
    function electric(box, p) {
      const off = p.s === "offline", spec = Object.assign({}, circuit(p), { live: () => "<span>" + (p.id === "kelenfold" ? t("<b>Elvi rajz.</b> A Kelenföldi Erőmű felépítését követi, de nem a pontos kapcsolási rajza. ", "<b>Conceptual drawing.</b> It follows the structure of the Kelenföld plant, but is not its exact circuit diagram. ") : t("<b>Típus szerinti, elvi rajz.</b> Az erőmű tényleges villamos kapcsolását nem ismerjük, ezért az azonos típusú erőművek rajza egyforma. ", "<b>Conceptual drawing by type.</b> The actual electrical layout of the plant is not known to us, so plants of the same type share one drawing. ")) +
        (off ? t("Az erőmű tartósan nem termel, ezért a rajz áll.", "The plant has not been generating for a long time, so the drawing stands still.") : t("A mozgás a villamos energia útját mutatja, nem mérés.", "The motion shows the path of electricity; it is not a measurement.")) + "</span>" });
      spec.live.localized = true; const inst = root.GFPlant.mount(box, spec, { plantName: nameOf(p), compact: true }); if (off) inst.motion(false, "Áll: az erőmű tartósan nem termel");
    }
    const facts = (p) => [two(p.type), land(p.c), N(p.mw, p.mw < 10 ? 1 : 0) + "\u00a0MW", p.units ? t(N(p.units) + " egység", N(p.units) + (p.units === 1 ? " unit" : " units")) : "", p.y ? t("az első üzembe helyezés éve ", "first commissioned in ") + p.y : "", p.s ? two(STATE[p.s]) : ""].filter(Boolean).join(" · ");
    function head() {
      const p = shown.p; $("emPlH").innerHTML = "<h3>" + (sel ? "" : '<span class="ex">' + t("Példa: ", "Example: ") + "</span>") + esc(nameOf(p)) + "</h3><p>" + esc(facts(p)) + "</p>";
    }
    function drawings() {
      if (!L) return;
      const p = sel || example(), box = $("emElec"), was = shown && shown.p; address();
      if (!p || !near) { if (shown) { shown.inst.destroy(); shown = null; } box.hidden = !p; if (!p) $("emPlH").innerHTML = ""; circuits(); return; }
      box.hidden = false; if (was === p) { head(); circuits(); return; }
      if (shown) shown.inst.destroy();
      const D = T.drawingOf(p); shown = { p }; head(); circuits();
      script("gfengineering.js").then(() => {
        if (!shown || shown.p !== p || shown.inst) return;
        shown.inst = root.GFEngineering.mount($("emDraw"), { tech: D.tech.id, set: D.set, name: [p.n, p.n.replace(/^Névtelen \S+/, "Unnamed plant")], view, electric: (b) => electric(b, p), onView: (v) => { view = v; address(); },
          note: (v) => (v === "elec" ? "" : [D.note ? two(D.note) : t("Típus szerinti, elvi rajz: az erőmű saját tervrajzát nem ismerjük, ezért az ilyen típusú erőművek felépítését mutatja.", "Conceptual drawing by type: the plant's own plans are not known to us, so it shows how plants of this type are built."), p.s === "offline" ? OFF() : ""].filter(Boolean).join(" ")),
          load: (v) => (v === "elec" ? Promise.resolve() : v === "iso" ? drawing(D.tech) : script("gftour.js").then(() => (root.GFTour.has(D.tech.id) ? null : script("gftour-" + D.tech.id + ".js")))) });
      }, () => { if (shown && shown.p === p) { shown = null; $("emDraw").innerHTML = '<p class="nodata">' + t("A rajz most nem tölthető be.", "The drawing cannot be loaded right now.") + "</p>"; } });
    }
    function select(p, fly) { if (tour) stop(); sel = p || null; map.select(sel); panel(); drawings(); if (p && fly) map.fit([p.at[0] - 90, p.at[1] - 70, 180, 140], 900); }
    function under() {
      const src = L ? L.eu.retrieved : "", lost = L ? L.eu.plants.filter((p) => p.lat == null).length : 0;
      $("emUnder").innerHTML = "<p>" + t("Névleges, tájékoztató adat, nem mérés. A pont területe a teljesítménnyel arányos. Forrás: powerplantmatching (CC BY 4.0), " + src + ", 100 MW-tól; Magyarországról a kisebb erőművek is, © OpenStreetMap-közreműködők.", "Nameplate data for orientation, not measurements. The area of a dot is proportional to capacity. Source: powerplantmatching (CC BY 4.0), " + src + ", from 100 MW; for Hungary smaller plants too, © OpenStreetMap contributors.") + (lost ? t(" " + lost + " további erőmű helyét nem ismerjük, ezek nincsenek a térképen.", " The location of " + lost + " more plants is not known, so they are not on the map.") : "") + "</p>";
    }

    // ================================================================ kameraút (L3): Európa → ország → erőmű → a berendezés belseje, egyetlen ráközelítéssel
    const iso = $("emIso");
    function caption(p, i) {
      const tech = T.ofPlant(p), kind = T.kindOf(p), all = T.kin(L, p).filter((x) => !x.s), own = all.filter((x) => x.c === p.c), G = root[tech.iso], part = G && G.parts && G.parts.find((x) => x[0] === tech.core), name = kind ? two(kind[1]) : two(tech.ids ? tech.t : p.type).toLowerCase();
      if (kind && i < 2) return i === 0 ? [t("Európa", "Europe"), t("A listában " + N(all.length) + " erőműben van ilyen reaktor. Típus: " + name + ".", (all.length === 1 ? "One plant" : N(all.length) + " plants") + " in the list " + (all.length === 1 ? "has" : "have") + " a reactor of this kind. Type: " + name + ".")] : [land(p.c), t("Ebből " + N(own.length) + " van itt.", N(own.length) + " of them " + (own.length === 1 ? "is" : "are") + " here.")];
      if (i === 0) return [t("Európa", "Europe"), t(N(all.length) + " ilyen erőmű szerepel a listában, összesen " + power(T.sum(all)) + ". Típus: " + name + ".", N(all.length) + " such plants are in the list, " + power(T.sum(all)) + " in total. Type: " + name + ".")];
      if (i === 1) return [land(p.c), own.length ? t("Ebből " + N(own.length) + " van itt, összesen " + power(T.sum(own)) + ".", N(own.length) + " of them " + (own.length === 1 ? "is" : "are") + " here, " + power(T.sum(own)) + " in total.") : t("Itt van a kiválasztott erőmű.", "The chosen plant is here.")];
      if (i === 2) return [nameOf(p), N(p.mw) + " MW" + (p.y ? t(", az első üzembe helyezés éve " + p.y, ", first commissioned in " + p.y) : "") + "." + (p.s ? " " + t("Állapot: ", "Status: ") + two(STATE[p.s]) + "." : "") + (kind ? " " + t("Reaktorok: ", "Reactors: ") + two(kind[2]) + "." : "")];
      return [kind ? cap(two(kind[1])) : two(tech.t), (part ? t("Kiemelve: ", "Highlighted: ") + (en() ? part[2] : part[1]) + ". " : "") + t("Szemléltető példagép, nem a kiválasztott erőmű rajza.", "An illustrative example machine, not a drawing of the chosen plant.")];
    }
    function start(p) {
      sel = p; drawings(); map.show(T.kin(L, p)); map.select(p); $("emForm").hidden = true; tour = { p, i: -1, run: !still(), id: Symbol("tour") }; $("emStage").classList.add("tour"); drawing(T.ofPlant(p)).catch(() => {}); step(0);
      const at = $("emStage").getBoundingClientRect(); if (at.top < 60 || at.bottom > root.innerHeight) $("emStage").scrollIntoView({ behavior: still() ? "instant" : "smooth", block: "start" });
      const h = side.querySelector("h3"); if (h) h.focus({ preventScroll: true });
    }
    function stop() { if (!tour) return; root.clearTimeout(tour.timer); root.cancelAnimationFrame(tour.raf); tour = null; iso.className = "em-iso"; iso.innerHTML = ""; $("emStage").classList.remove("tour"); map.show(vis()); panel(); frame(700); }
    function board() {
      const { p, i, run } = tour, c = caption(p, i), tech = T.ofPlant(p), names = [t("Európa", "Europe"), t("Ország", "Country"), t("Erőmű", "Plant"), t("Berendezés", "Equipment")], had = side.contains(doc.activeElement) && doc.activeElement.getAttribute("data-s");
      side.className = "em-side go"; side.innerHTML = '<ol class="em-steps">' + names.map((n, k) => '<li><button type="button" data-s="' + k + '"' + (k === i ? ' aria-current="step"' : "") + ">" + n + "</button></li>").join("") + '</ol><h3 tabindex="-1">' + esc(c[0]) + "</h3><p>" + esc(c[1]) + '</p><div class="em-btns"><button type="button" class="ex-chip" data-s="prev"' + (i ? "" : " disabled") + ">" + t("‹ Előző", "‹ Back") + "</button>" +
        (still() ? "" : '<button type="button" class="ex-chip" data-s="run">' + (run ? t("Szünet", "Pause") : i === STEPS - 1 ? t("Újra", "Again") : t("Lejátszás", "Play")) + "</button>") + '<button type="button" class="ex-chip" data-s="next"' + (i < STEPS - 1 ? "" : " disabled") + ">" + t("Következő ›", "Next ›") + "</button></div>" +
        (i === STEPS - 1 ? '<p class="em-ln"><a href="' + carry(techLink(p)) + '">' + t("Végigvezetve, lépésenként →", "Guided, step by step →") + "</a></p>" : "") + '<button type="button" class="em-back" data-s="stop">' + t("Kilépés a kameraútból", "Leave the camera tour") + "</button>";
      if (had) { const b = side.querySelector('[data-s="' + had + '"]:not([disabled])') || side.querySelector("h3"); b.focus({ preventScroll: true }); }
    }
    function step(i) {
      const me = tour, p = me.p, back = i < me.i; root.clearTimeout(me.timer); root.cancelAnimationFrame(me.raf); me.i = i; me.ready = false; board();
      const go = i < 3 ? hide().then(() => (me !== tour || me.i !== i ? null : i === 0 ? (map.highlight([]), map.home(back ? 900 : 700)) : i === 1 ? (map.highlight(zones(p.c)), map.fit(country(p.c, map.ratio()), 1500)) : (map.highlight(zones(p.c)), map.fit([p.at[0] - 22, p.at[1] - 17, 44, 34], 1700)))) : inside(me);
      Promise.resolve(go).then(() => { if (me !== tour || me.i !== i) return; me.ready = true; if (me.run && i < STEPS - 1) me.timer = root.setTimeout(() => step(i + 1), HOLD); else if (me.run) { me.run = false; board(); } });
    }
    const delay = (ms) => new Promise((r) => root.setTimeout(r, ms));
    function hide() { if (!iso.classList.contains("on")) return Promise.resolve(); iso.classList.remove("on"); return delay(still() ? 0 : 500).then(() => { if (!iso.classList.contains("on")) iso.innerHTML = ""; }); }
    /** Az utolsó állomás: a térkép tovább közelít, a pontból kör nyílik, benne a rajz; utána a kivágat a fő berendezésre fut rá. */
    function inside(me) {
      const p = me.p, tech = T.ofPlant(p), kind = T.kindOf(p), live = () => me === tour && me.i === 3;
      return drawing(tech).then((G) => {
        if (!live()) return; board();
        const near = map.fit([p.at[0] - 22, p.at[1] - 17, 44, 34], 0), at = map.point(p) || [200, 200, 10];
        iso.innerHTML = svg(G, (kind ? cap(two(kind[1])) : two(tech.t)) + t(", térhatású rajz", ", spatial drawing"), kind && kind[0]); const sv = iso.firstChild; iso.style.setProperty("--x", at[0].toFixed(1) + "px"); iso.style.setProperty("--y", at[1].toFixed(1) + "px"); iso.style.setProperty("--r", at[2].toFixed(1) + "px");
        const lit = () => sv.querySelectorAll('[data-iso-part="' + tech.core + '"]').forEach((g) => { g.style.filter = "drop-shadow(0 0 2px #ffd166) drop-shadow(0 0 5px rgba(255,209,102,.75))"; });
        if (still()) { iso.classList.add("on"); lit(); return near; }
        void iso.offsetWidth; iso.classList.add("on"); map.fit([p.at[0] - 7, p.at[1] - 5.5, 14, 11], 1100);
        return delay(2600).then(() => { if (!live()) return; lit(); const b = closeUp(sv, tech.core); if (!b) return delay(900); const a = sv.getAttribute("viewBox").split(" ").map(Number), t1 = root.performance.now(), D = 1700;
          return new Promise((done) => { const fr = (n) => { if (!live()) return done(); const k = Math.min(1, (n - t1) / D), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; sv.setAttribute("viewBox", a.map((v, j) => (v + (b[j] - v) * e).toFixed(2)).join(" ")); if (k < 1) me.raf = root.requestAnimationFrame(fr); else done(); }; me.raf = root.requestAnimationFrame(fr); }); });
      }, () => { if (!live()) return; me.run = false; iso.innerHTML = '<p class="nodata">' + t("A rajz most nem tölthető be.", "The drawing cannot be loaded right now.") + "</p>"; iso.classList.add("on"); });
    }

    // ================================================================ katalógus
    // egy polc saját címe: #polc-tar; a menü „Tárolási technológiák” és „Hálózati berendezések” pontja ide visz
    const wantedShelf = () => { const m = /^#polc-(\w+)$/.exec(root.location.hash); return m && T.SHELVES.some((s) => s.id === m[1]) ? m[1] : null; };
    let drawn = false, shelf = wantedShelf() || T.SHELVES[0].id;
    function catalogue() {
      if (!L) return;
      $("emCat").innerHTML = T.TECHS.map((x) => { const v = T.ofTech(L, x), big = v.find((p) => !p.s); return '<a class="em-card" href="' + carry("technologia.html?t=" + x.id) + '" data-tech="' + x.id + '"' + (T.shelfOf(x.id).id === shelf ? "" : " hidden") + '><span class="pic" aria-hidden="true"></span><b>' + esc(two(x.t)) + "</b><span>" + (v.length ? N(v.length) + t(" erőmű, ", " plants, ") + power(T.sum(v)) + "</span><span>" + t("A legnagyobb: ", "Largest: ") + esc(big.n) + ", " + N(big.mw) + "\u00a0MW" : (x.links ? t("Nem termel: két hálózatot köt össze.", "It does not generate: it joins two grids.") : x.nations ? t("Országonként, éves adatokkal.", "By country, with annual data.") : x.card ? esc(two(x.card)) : t("Nem termel: átalakít és eloszt.", "It does not generate: it transforms and distributes."))) + "</span></a>"; }).join("");
      // rövid adatlapok: típusok külön rajz nélkül (gftech.js BRIEFS)
      const cell = (n) => '<div class="eu-num"><dt>' + esc(two(n[0])) + "</dt><dd>" + esc(two(n[1])) + " <small>" + esc(two(n[2])) + '</small></dd><dd class="n">' + esc(two(n[3])) + "</dd></div>", cite = (k) => "<li>" + esc(two(T.SRC[k])) + ' <a href="' + T.SRC[k][2] + '" rel="noopener">' + new URL(T.SRC[k][2]).hostname + "</a></li>";
      $("emRest").innerHTML = "<h3>" + t("Rövid adatlapok", "Short data sheets") + "</h3><p>" + t("Ezekhez nem készült külön animáció.", "These have no animation of their own.") + '</p><div class="em-briefs">' + T.BRIEFS.map((x) => { const v = T.ofTech(L, x); return '<article class="em-brief" id="adatlap-' + x.id + '" tabindex="-1"><h4>' + esc(two(x.t)) + '</h4><p class="cnt">' + N(v.length) + t(" erőmű, ", " plants, ") + power(T.sum(v)) + "</p>" + x.text.map((p) => "<p>" + esc(two(p)) + "</p>").join("") + '<dl class="tc-nums">' + x.nums.map(cell).join("") + '</dl><div class="ft"><button type="button" class="ex-chip" data-type="' + x.types[0] + '">' + t("A térképen ↑", "On the map ↑") + "</button><details><summary>" + t("Források", "Sources") + "</summary><ul>" + Array.from(new Set(x.nums.map((n) => n[4]).concat(x.src || []))).map(cite).join("") + "</ul></details></div></article>"; }).join("") + "</div>";
      if (drawn) pictures();
    }
    function shelves() { $("emPolc").setAttribute("aria-label", t("Technológiák csoportjai", "Groups of technologies")); $("emPolc").innerHTML = T.SHELVES.map((s) => '<button type="button" class="ex-chip" id="polc-' + s.id + '" data-polc="' + s.id + '" aria-pressed="' + (s.id === shelf) + '">' + esc(two(s.t)) + " <small>" + s.has.length + "</small></button>").join("") + '<button type="button" class="ex-chip" data-polc="lap" aria-pressed="' + (shelf === "lap") + '">' + t("Más tüzelőanyagok", "Other fuels") + " <small>" + T.BRIEFS.length + "</small></button>"; }
    // a polcok közül egy látszik; az utolsó a rajz nélküli típusok rövid adatlapjaié (#emRest)
    function showShelf(id) { shelf = id; shelves(); $("emCat").hidden = id === "lap"; $("emRest").hidden = id !== "lap"; $("emCat").querySelectorAll("[data-tech]").forEach((a) => { a.hidden = id === "lap" || T.shelfOf(a.getAttribute("data-tech")).id !== id; }); }
    // hivatkozás egy rövid adatlapra (#adatlap-oil): előbb a polca nyílik ki
    function toSheet() { const el = /^#adatlap-\w+$/.test(root.location.hash) && doc.getElementById(root.location.hash.slice(1)); if (!el) return; showShelf("lap"); el.scrollIntoView({ behavior: "instant", block: "start" }); el.focus({ preventScroll: true }); }
    function pictures() { drawn = true; T.TECHS.reduce((p, x) => p.then(() => drawing(x)).then((G) => { const pic = $("emCat").querySelector('[data-tech="' + x.id + '"] .pic'); if (pic && !pic.firstChild) pic.innerHTML = '<svg viewBox="' + (G.viewBox ? G.viewBox() : "0 0 610 365") + '" focusable="false">' + bare(G, false) + "</svg>"; return delay(30); }, () => {}), Promise.resolve()); }

    // ---- események
    $("emG").addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (!b) return; f.g = b.getAttribute("data-g") || null; f.t = null; keep($("emG"), "data-g", f.g || "", () => apply()); });
    $("emT").addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (!b) return; f.t = b.getAttribute("data-t") || null; keep($("emT"), "data-t", f.t || "", () => apply()); });
    function keep(box, attr, v, fn) { fn(); const b = box.querySelector("[" + attr + '="' + v + '"]'); if (b) b.focus({ preventScroll: true }); }
    $("emForm").addEventListener("input", (e) => { if (e.target.id === "emQ") { f.q = e.target.value; apply(); } });
    $("emForm").addEventListener("change", (e) => { if (e.target.id === "emC") { f.c = e.target.value; apply(true); } if (e.target.id === "emM") { f.min = +e.target.value; apply(); } });
    $("emForm").addEventListener("submit", (e) => { e.preventDefault(); const v = vis(); if (f.q && v.length) { select(v[0], true); const h = side.querySelector("h3"); if (h) h.focus({ preventScroll: true }); } });
    side.addEventListener("click", (e) => {
      const s = e.target.closest("[data-s]"), p = e.target.closest("[data-id]"), go = e.target.closest("[data-tour]");
      if (s && tour) { const k = s.getAttribute("data-s"); if (k === "stop") { stop(); const h = side.querySelector("h3"); if (h) h.focus({ preventScroll: true }); return; } if (k === "run") { tour.run = !tour.run; if (tour.run) { if (tour.i === STEPS - 1) step(0); else if (tour.ready) step(tour.i + 1); else board(); } else { root.clearTimeout(tour.timer); board(); } return; } tour.run = false; return step(k === "prev" ? tour.i - 1 : k === "next" ? tour.i + 1 : +k); }
      if (p) { select(byId(p.getAttribute("data-id")), true); side.querySelector("h3").focus({ preventScroll: true }); return; }
      if (go) return start(byId(go.getAttribute("data-tour")));
      if (e.target.closest(".em-back")) { select(null); frame(700); }
    });
    doc.addEventListener("keydown", (e) => { if (e.key === "Escape" && tour) stop(); });
    $("emPolc").addEventListener("click", (e) => { const b = e.target.closest("[data-polc]"); if (!b) return; const id = b.getAttribute("data-polc"); keep($("emPolc"), "data-polc", id, () => showShelf(id)); });
    root.addEventListener("hashchange", () => { const p = wantedShelf(); if (p) showShelf(p); toSheet(); }); root.addEventListener("hashchange", toCircuit);
    $("emElT").addEventListener("click", (e) => { const b = e.target.closest("[data-el]"); if (b) keep($("emElT"), "data-el", b.getAttribute("data-el"), () => openCircuit(b.getAttribute("data-el"))); });
    side.addEventListener("click", (e) => { const a = e.target.closest('a[href^="#adatlap-"]'); if (a && a.hash === root.location.hash) toSheet(); });
    $("emRest").addEventListener("click", (e) => { const b = e.target.closest("[data-type]"); if (!b) return; f.t = b.getAttribute("data-type"); f.g = T.groupOf(f.t)[0]; sel = null; map.select(null); apply(); $("eromuterkep").scrollIntoView({ behavior: still() ? "instant" : "smooth", block: "start" }); });
    const words = () => { const box = $("emZoom"); box.innerHTML = zoomBar(); map.label(t("Európa erőművei a térképen. A nyilakkal mozgatható, a + és a − billentyűvel nagyítható. Ugyanezek az erőművek a térkép melletti listában is szerepelnek.", "Power plants of Europe on the map. Move with the arrow keys, zoom with + and −. The same plants are listed next to the map.")); };
    words(); wireZoom($("emZoom"), map); chips(); form(); shelves();
    doc.addEventListener("gf-language", () => { words(); chips(); form(); under(); if (tour) board(); else panel(); shelves(); catalogue(); if (shown) head(); circuits(); });

    plants().then((a) => {
      L = a; map.set(L); form(); apply(); catalogue(); toSheet(); const e0 = byId(q0.get("e")); if (e0) select(e0, true); else drawings(); toCircuit(); $("emHost").setAttribute("data-ready", "1");
      if (root.IntersectionObserver) { const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); pictures(); } }, { rootMargin: "300px" }); io.observe($("emCat")); const id = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { id.disconnect(); near = true; drawings(); } }, { rootMargin: "200px" }); id.observe($("emElec")); } else { pictures(); near = true; drawings(); }
    }, () => { side.innerHTML = '<p class="nodata" role="alert">' + t("Az erőműlista most nem érhető el.", "The list of power plants is not available right now.") + "</p>"; $("emCat").innerHTML = ""; });
    api.map = map; api.tour = () => tour && { step: tour.i, ready: tour.ready, run: tour.run };
  }
  const api = { STATE, mount, plants, drawing, svg, tipHTML, row, key, zoomBar, wireZoom, hint, land, nameOf, zones, power, closeUp, still };
  root.GFEromuvek = api;
})(window);
