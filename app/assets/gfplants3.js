/* GridFlow Analytics – egységes erőműnézet (GFPlants3).
   Egyetlen nézet minden erőműtípusra: technológiai összesítő, térkép, lista és erőmű-közelkép.
   Egyetlen animációs nyelv: a szaggatott vonal az energia haladási irányát mutatja, sebessége és vastagsága a MÉRT teljesítményből jön.
   Ahol nincs mérés (az ENTSO-E csak a 100 MW feletti egységekről közöl egységszintű adatot), a vonal áll és szürke: nem találunk ki értéket.

   Adatok: plants3.json (OSM + ENTSO-E egységszerkezet, scripts/build_plants3.py), engineer.json (ENTSO-E: egységek, kiesések, beépített teljesítmény).
   Párosítás és állapot: a tesztelt GFPlants.plantStates (névtőszavak; hiány ≠ nulla). A tiszta számítások Node-ban tesztelhetők (tests/test_gfplants3.js). */
(function (root) {
  "use strict";
  var P3 = {};
  function num(v) { return v != null && isFinite(v); }
  function sum(a, f) { return a.reduce(function (s, x) { return s + (f(x) || 0); }, 0); }

  // ------------------------------------------------------------------ szöveges leírások (laikusnak érthető, mérnöknek pontos)
  var HOW = {
    nuclear: { chain: ["Reaktor", "Gőzfejlesztő", "Gőzturbina", "Generátor", "Blokktranszformátor", "Hálózat"],
      t: "A hasadás hője a nyomottvizes reaktor elsődleges körében vizet melegít. A gőzfejlesztő ebből a másodlagos körben gőzt állít elő, a gőz a turbinát, a turbina a generátort hajtja. A blokktranszformátor a generátor feszültségét a hálózat szintjére emeli. A gőzt a kondenzátorban hűtővíz csapja le: Paksnál ez a Duna vize." },
    coal: { chain: ["Lignit", "Kazán", "Gőzturbina", "Generátor", "Transzformátor", "Hálózat"],
      t: "A lignit égése a kazánban nagynyomású gőzt termel, ez hajtja a turbinát és a vele összekapcsolt szinkrongenerátort. A gőzkör ugyanaz, mint az atomerőműben, csak a hőforrás más." },
    gas: { chain: ["Földgáz", "Gázturbina", "Generátor", "Hőhasznosító kazán", "Gőzturbina", "Hálózat és távhő"],
      t: "A gázturbina közvetlenül generátort hajt. Kombinált ciklusú erőműben a kipufogógáz hője a hőhasznosító kazánban gőzt termel, ez gőzturbinát hajt. A fűtőerőmű a hő egy részét távhőként adja ki. A csak gázturbinás egységek gyorsan indíthatók, ezért csúcsidőszakban és tartalékként is használják őket." },
    hydro: { chain: ["Vízfolyás", "Duzzasztás", "Vízturbina", "Generátor", "Hálózat"],
      t: "A duzzasztott víz esése forgatja a turbinát. A teljesítmény a vízhozamtól és az esésmagasságtól függ; a magyar vízerőművek többsége kis esésű, folyóvízi, ezért termelésük a vízjárással változik." },
    wind: { chain: ["Szél", "Rotor", "Generátor és átalakító", "Hálózat"],
      t: "A szél forgatja a rotort, a generátor villamos energiává alakítja, az átalakító a hálózat frekvenciájához igazítja. A szélben rejlő teljesítmény a szélsebesség köbével arányos. A tényleges termelést a gép teljesítménygörbéje határozza meg." },
    solar: { chain: ["Napsugárzás", "Napelem", "Inverter", "Hálózat"],
      t: "A napelem a fényt egyenáramú villamos energiává alakítja, az inverter váltakozó áramúvá alakítja és a hálózat frekvenciájához szinkronizálja. A termelés a besugárzással együtt változik, éjszaka nulla." },
    bio: { chain: ["Biomassza, biogáz vagy hulladék", "Kazán vagy gázmotor", "Turbina vagy motor", "Generátor", "Hálózat"],
      t: "A tüzelőanyag égése (vagy a biogáz gázmotorban) hőt és mozgási energiát ad; a generátor ebből villamos energiát termel. Sok ilyen erőmű hőt is szolgáltat." },
    storage: { chain: ["Hálózat", "Inverter", "Akkumulátor"],
      t: "Az akkumulátoros tároló az inverteren át tölt a hálózatból és ad vissza oda. A névleges teljesítmény (MW) azt mutatja, milyen gyorsan tud tölteni vagy termelni; a tárolt energia (MWh) külön adat." },
    other: { chain: ["Földhő", "Hőcserélő", "Turbina", "Generátor", "Hálózat"],
      t: "A mélyből feltörő meleg víz hője egy másodlagos közegben gőzt termel, az turbinát hajt." }
  };
  P3.HOW = HOW;

  // ------------------------------------------------------------------ erőműsémák (GFPlantScenes) és a mozgás valós alapja
  // Melyik séma tartozik az erőműhöz.
  //  SCENE_PLANT: az erőmű azonosítója szerint (ha ismert a szerkezete: a kelenföldi erőmű általános szerkezete, kombinált ciklusú gázerőmű, gázturbinás csúcserőmű, geotermikus erőmű).
  //  SCENE_KIND: különben a típusa szerint (elvi séma; ilyenkor a séma ezt ki is mondja).
  //  A kombinált ciklusú sémához azok a gázerőművek tartoznak, ahol gáz- és gőzturbina is van (OSM, ENTSO-E egységnevek, üzemeltetői közlés).
  var SCENE_PLANT = { gonyu: "ccgt", csepel: "ccgt", dunamenti: "ccgt", kispest: "ccgt", kelenfold: "kelenfold", sajoszoged: "gt", liter: "gt", lorinci: "gt", tura_geo: "geo" };
  var SCENE_KIND = { nuclear: "nuclear", hydro: "hydro", coal: "coal", gas: "ccgt", solar: "solar", wind: "wind", storage: "storage", bio: "bio" };
  var BIOGAS = { szarvas_biogaz: 1, nagykoros_biogaz: 1, zoldforras: 1, csongrad_biogaz: 1 };
  P3.sceneFor = function (p, SC) {
    var id = (p && (SCENE_PLANT[p.id] || SCENE_KIND[p.kind])) || null;
    return id && SC && SC[id] ? id : null;
  };
  // A séma nézete (csak a két nézetű biomassza-sémánál): biogázüzem vagy kazános, gőzturbinás erőmű.
  P3.sceneVariant = function (p) { return p && p.kind === "bio" ? (BIOGAS[p.id] ? "gas" : "steam") : null; };
  // Pontosan ennek az erőműnek ismert a szerkezete, vagy csak a típusa szerinti elvi séma tartozik hozzá?
  P3.sceneExact = function (p) { return !!(p && (SCENE_PLANT[p.id] || p.kind === "nuclear")); };
  // A séma mozgásának valós alapja. Hiány ≠ nulla.
  //  unit: az erőmű egységszintű ENTSO-E mérése (st.mw);  kind: csak a típus országos összesítése (ks.gen);  none: nincs adat.
  //  frac: a terhelés a beépített teljesítmény törtrésze (0..1), ha ismert. run: true (mozog) / false (áll) / null (nincs adat).
  P3.liveBasis = function (st, ks) {
    st = st || {};
    if (st.mw != null && (st.state === "producing" || st.state === "idle")) {
      var f = num(st.frac) ? Math.max(0, Math.min(1, st.frac)) : null;
      return { basis: "unit", mw: st.mw, frac: f, run: st.mw > 0 };
    }
    if (ks && num(ks.gen) && num(ks.frac)) return { basis: "kind", mw: ks.gen, frac: Math.max(0, Math.min(1, ks.frac)), run: ks.gen > 0 };
    return { basis: "none", mw: null, frac: null, run: null };
  };
  // Blokkok összegzése (ahol az egységek blokkba vannak sorolva): hány blokk termel az utolsó közölt órában.
  P3.blocks = function (p, unitsLive) {
    if (!p || !p.units || !p.units.some(function (u) { return u.b != null; })) return null;
    var by = {}, order = [];
    p.units.forEach(function (u) {
      if (u.b == null) return;
      if (!by[u.b]) { by[u.b] = { b: u.b, mw: 0, known: 0, n: 0 }; order.push(u.b); }
      var x = unitsLive && unitsLive[u.n]; by[u.b].n++;
      if (x && x.latest && num(x.latest.mw)) { by[u.b].mw += x.latest.mw; by[u.b].known++; }
    });
    var items = order.map(function (k) { var o = by[k]; return { b: o.b, mw: o.known ? o.mw : null, on: o.mw > 0 ? true : o.known === o.n ? false : null, complete: o.known === o.n }; });
    return { n: items.length, running: items.filter(function (i) { return i.on === true; }).length, unknown: items.filter(function (i) { return i.on === null; }).length, items: items };
  };
  // Mozgássebesség-tényező a terheléshez (0,5 … 2,0); ismeretlen terhelésnél 1.
  P3.speedFactor = function (frac) { return num(frac) ? 0.5 + 1.5 * Math.max(0, Math.min(1, frac)) : 1; };

  // ------------------------------------------------------------------ adatbetöltés (egyszer, a kezdőképernyő és az erőműnézet közösen)
  var cache = null;
  const HOW_EN = {
  "nuclear": {
    "chain": [
      "Reactor",
      "Steam generator",
      "Steam turbine",
      "Generator",
      "Generator step-up transformer",
      "Grid"
    ],
    "t": "Fission heats water in the pressurised primary circuit. Steam generators transfer heat to a separate circuit. Steam drives a turbine coupled to a generator. A transformer raises the voltage for transmission. At Paks, Danube water cools the condenser."
  },
  "coal": {
    "chain": [
      "Lignite",
      "Boiler",
      "Steam turbine",
      "Generator",
      "Transformer",
      "Grid"
    ],
    "t": "Burning lignite in a boiler produces high-pressure steam that drives a turbine coupled to a synchronous generator. The steam cycle resembles that of a nuclear plant, with a different heat source."
  },
  "gas": {
    "chain": [
      "Natural gas",
      "Gas turbine",
      "Generator",
      "Heat recovery steam generator",
      "Steam turbine",
      "Grid and district heating"
    ],
    "t": "A gas turbine drives a generator. In a combined cycle, exhaust heat produces steam for a steam turbine. Cogeneration plants can also supply district heating. Fast-start simple-cycle units can cover peaks or supply reserves."
  },
  "hydro": {
    "chain": [
      "Water flow",
      "Impoundment",
      "Water turbine",
      "Generator",
      "Grid"
    ],
    "t": "Water drives the turbine. Output depends on flow and hydraulic head. Most Hungarian hydro plants are low-head run-of-river facilities, so generation varies with river conditions."
  },
  "wind": {
    "chain": [
      "Wind",
      "Rotor",
      "Generator and converter",
      "Grid"
    ],
    "t": "Wind turns the rotor. The generator produces electricity and the converter matches grid frequency. Available wind power scales with the cube of wind speed. Actual output follows the turbine power curve."
  },
  "solar": {
    "chain": [
      "Sunlight",
      "Solar cell",
      "Inverter",
      "Grid"
    ],
    "t": "Solar cells convert light into DC electricity. An inverter supplies AC synchronised with the grid. Output varies with irradiance and falls to zero at night."
  },
  "bio": {
    "chain": [
      "Biomass, biogas or waste",
      "Boiler or gas engine",
      "Turbine or engine",
      "Generator",
      "Grid"
    ],
    "t": "Combustion supplies heat or mechanical power. A generator converts shaft power into electricity. Many such plants also supply heat."
  },
  "storage": {
    "chain": [
      "Grid",
      "Bidirectional inverter",
      "Battery"
    ],
    "t": "Storage charges from the grid and discharges through the inverter. The MW rating describes power. Stored energy is a separate quantity expressed in MWh."
  },
  "other": {
    "chain": [
      "Geothermal heat",
      "Heat exchanger",
      "Turbine",
      "Generator",
      "Grid"
    ],
    "t": "Hot water from underground vaporises a secondary working fluid which drives a turbine."
  }
};
  var SHORT = { nuclear: "Atomerőmű", gas: "Gáztüzelésű", coal: "Széntüzelésű", solar: "Naperőmű", wind: "Szélerőmű", bio: "Biomassza", hydro: "Vízerőmű", storage: "Tároló", other: "Geotermikus" };
  // Only the hosted preview can read the sibling site's published JSON.
  // Never update a single half of the balance; frequency has its own clock.
  function hostedPreview() {
    return location.origin === "https://szokesandor1986.github.io" &&
      location.pathname.startsWith("/GridFlow-Analytics-v3/");
  }

  async function preferRecent(s) {
    if (s.demo || !hostedPreview() || !root.GFSystem) return s;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const read = name => GF.getJson("/GridFlow-Analytics-v2/" + name + ".json", { signal: controller.signal });
    const stamp = doc => Date.parse(doc?.generated_utc);
    const now = Date.now();
    const newer = (doc, old) => !doc?.demo && stamp(doc) <= now &&
      (!Number.isFinite(stamp(old)) || stamp(doc) > stamp(old));
    try {
      // Frequency updates independently from the slower system-balance publication.
      const pair = read("status").then(status =>
        newer(status, s.D) && newer(status, s.E)
          ? Promise.all([read("data").catch(() => null), read("engineer").catch(() => null)])
          : [null, null]).catch(() => [null, null]);
      const [[D, E], F] = await Promise.all([pair, read("frequency").catch(() => null)]);
      const out = { ...s };
      if (newer(F, s.F) && Array.isArray(F.minute?.mean) && F.minute.step === 60) {
        const last = f => {
          const a = f?.minute?.mean;
          if (!Array.isArray(a)) return -Infinity;
          for (let i = a.length - 1; i >= 0; i--) {
            if (Number.isFinite(a[i])) return Date.parse(f.minute.t0) + i * (f.minute.step || 60) * 1000;
          }
          return -Infinity;
        };
        const end = last(F);
        if (end > last(s.F) && end <= now) { out.F = F; out.frequencyOrigin = "v2"; }
      }
      const validGrid = a => Array.isArray(a) && a.length > 0 &&
        a.every((t, i) => Number.isFinite(Date.parse(t)) && (!i || Date.parse(t) > Date.parse(a[i-1])));
      if (!newer(D, s.D) || !newer(E, s.E) || Math.abs(stamp(D) - stamp(E)) > 15 * 60000 ||
          !validGrid(D.hourly_ts) || !Array.isArray(D.borders) ||
          !validGrid(D.prices?.ts) || !Array.isArray(D.prices?.zones?.HU) ||
          D.prices.ts.length !== D.prices.zones.HU.length ||
          !validGrid(E.hourly_ts) || !Array.isArray(E.load?.actual) ||
          E.hourly_ts.length !== E.load.actual.length || !E.generation) return out;
      const before = root.GFSystem.model({ D: s.D, E: s.E, nowMs: now });
      const next = root.GFSystem.model({ D, E, nowMs: now });
      if (!next || !(Date.parse(next.ts) <= now) || !D.hourly_ts.includes(next.ts) ||
          (before && (Date.parse(next.ts) < Date.parse(before.ts) ||
           next.genN < before.genN || next.netKnown < before.netKnown))) return out;
      const currentPrice = root.GFNow?.priceNow;
      if (currentPrice && currentPrice(s.D, now) && !currentPrice(D, now)) return out;
      return { ...out, D, E, ref: D.generated_utc, origin: "v2" };
    } catch (_) {
      return s;
    } finally {
      clearTimeout(timer);
    }
  }

  P3.shared = function () {
    if (cache) return cache;
    var demo = /[?&]demo\b/.test(location.search);
    var j = function (u, o) { return GF.getJson(u, o).catch(function () { return null; }); };
    cache = Promise.all([j(demo ? "demo-data.json" : "data.json"), j(demo ? "demo-engineer.json" : "engineer.json"), j(demo ? "demo-frequency.json" : "frequency.json"),
      j(demo ? "demo-history.json" : "history.json"), j(demo ? "demo-hupx.json" : "hupx.json"), j("plants3.json", { static: true })]).then(function (r) {
      var ref = (r[0] && r[0].generated_utc) || (r[1] && r[1].generated_utc);
      var X = r[4]; if (!demo && X && X.demo) X = null; // demo-fájl soha nem jelenhet meg valós módban
      return { D: r[0], E: r[1], F: r[2], H: r[3], X: X, P: r[5], demo: demo || !!((r[0] && r[0].demo) || (r[1] && r[1].demo)), ref: ref, nowMs: demo && ref ? Date.parse(ref) : Date.now() };
    }).then(preferRecent);
    // Later-loaded panels must use the same selected balance as the overview.
    if (!demo && hostedPreview()) GF.overviewSnapshot = cache;
    return cache;
  };

  // ------------------------------------------------------------------ tiszta számítások
  // Állapotok a GFPlants.plantStates-ből; plusz a térképi címke szövege.
  P3.STATE = { producing: "termel", idle: "0 MW az utolsó közölt órában", stale: "nincs friss érték", nodata: "nincs élő mérés" };
  P3.states = function (doc, E, nowMs) {
    if (!doc || !root.GFPlants) return { states: {}, unmatched: [], ambiguous: [] };
    return root.GFPlants.plantStates(doc.plants, E || {}, { now: nowMs });
  };

  // Technológiai összesítő: ENTSO-E csoport szerinti beépített teljesítmény és az adott óra termelése; a térképen szereplő (OSM) névleges összeg.
  // idx: a pillanatkép órája (GFSystem.pickIdx). Hiány ≠ nulla: ha nincs adat, null.
  P3.kindSummary = function (doc, E, idx) {
    return doc.kinds.map(function (k) {
      var list = doc.plants.filter(function (p) { return p.kind === k.k; });
      var g = k.entsoe, inst = g && E && E.installed_mw && num(E.installed_mw[g]) ? E.installed_mw[g] : null;
      var gen = g && E && E.generation && E.generation[g] && idx >= 0 && num(E.generation[g][idx]) ? E.generation[g][idx] : null;
      return { k: k.k, label: k.l, n: list.length, mapped: sum(list, function (p) { return p.mw; }), unknownMw: list.filter(function (p) { return !num(p.mw); }).length, installed: inst, gen: gen, group: g,
        frac: inst && gen != null && inst > 0 ? gen / inst : null };
    });
  };

  // Lefedettség: ENTSO-E országos beépített teljesítmény a térképen szereplő (OSM) névleges összeghez képest, ENTSO-E csoportonként.
  P3.coverage = function (doc, E) {
    var groups = [["nuclear", "Atomenergia"], ["gas", "Földgáz és olaj"], ["coal", "Szén és lignit"], ["solar", "Napenergia"], ["wind", "Szélenergia"], ["bio", "Biomassza és hulladék"], ["hydro", "Vízenergia"]];
    return groups.map(function (gl) {
      var ks = doc.kinds.filter(function (k) { return k.entsoe === gl[0]; }).map(function (k) { return k.k; });
      var list = doc.plants.filter(function (p) { return ks.indexOf(p.kind) >= 0; });
      var mapped = sum(list, function (p) { return p.mw; });
      var inst = E && E.installed_mw && num(E.installed_mw[gl[0]]) ? E.installed_mw[gl[0]] : null;
      return { group: gl[0], label: gl[1], n: list.length, mapped: mapped, installed: inst,
        rest: inst != null ? Math.max(0, inst - mapped) : null, over: inst != null && mapped > inst * 1.02, share: inst ? Math.min(1, mapped / inst) : null };
    });
  };

  // Egy egység legutóbbi n órája (a közölt, nem jövőbeli rácsponttal bezárólag). Kimenet: {v:[érték|null], t0:ts, max, n}
  P3.series = function (unit, ts, upToMs, n) {
    var end = -1, i;
    for (i = Math.min(unit.mw.length, ts.length) - 1; i >= 0; i--) if (unit.mw[i] != null && +new Date(ts[i]) <= upToMs) { end = i; break; }
    if (end < 0) return null;
    var from = Math.max(0, end - (n || 72) + 1), v = [], mx = 0, cnt = 0;
    for (i = from; i <= end; i++) { var x = unit.mw[i]; v.push(num(x) ? x : null); if (num(x)) { cnt++; if (x > mx) mx = x; } }
    return { v: v, t0: ts[from], t1: ts[end], max: mx, n: cnt };
  };
  // Vonal path d a megadott méretre; a hiányzó érték megszakítja a vonalat (nem húzunk át rajta).
  P3.sparkPath = function (v, w, h, mx) {
    if (!v.length) return "";
    var hi = mx > 0 ? mx : 1, d = "", pen = false, dx = v.length > 1 ? w / (v.length - 1) : 0;
    v.forEach(function (x, i) {
      if (!num(x)) { pen = false; return; }
      var X = (i * dx).toFixed(1), Y = (h - 2 - (h - 4) * Math.max(0, Math.min(1, x / hi))).toFixed(1);
      d += (pen ? "L" : "M") + X + "," + Y; pen = true;
    });
    return d;
  };
  // Egységek blokkonkénti csoportosítása (a plants3.json units[].b mezőjéből): [{b, units:[...]}]; blokk nélküli egységek egy csoportba.
  P3.group = function (units) {
    var order = [], by = {};
    units.forEach(function (u) { var k = u.b == null ? "-" : String(u.b); if (!by[k]) { by[k] = { b: u.b, units: [] }; order.push(k); } by[k].units.push(u); });
    return order.map(function (k) { return by[k]; });
  };
  // Az ENTSO-E kiesések közül az éppen érvényesek (kezdet <= most < vég) és a legfeljebb 7 napja véget értek közül a közelgők.
  P3.outageNow = function (o, nowMs) { return +new Date(o.start) <= nowMs && +new Date(o.end) > nowMs; };

  // ------------------------------------------------------------------ nézet
  function esc(s) { return root.GF ? root.GF.esc(s) : String(s); }
  function nf(v, d) { return root.GF ? root.GF.nf(v, d) : String(v); }
  function tr(hu,en) { return root.GFI18n?.language === "en" ? en : hu; }
  function translate(s) { return root.GFI18n?.t(s) || s; }
  function mwTxt(v) { return !num(v) ? "–" : new Intl.NumberFormat(tr("hu-HU","en-GB"), {maximumFractionDigits:1}).format(v); }
  function when(d) {
    return new Intl.DateTimeFormat(tr("hu-HU","en-GB"), {timeZone:"Europe/Budapest", dateStyle:"short", timeStyle:"short"}).format(new Date(d));
  }
  P3.statusText = function (st) {
    st = st || {};
    const state = {
      producing:tr("Termel","Generating"),
      idle:tr("0 MW a közölt órában","0 MW in the reported hour"),
      stale:tr("Nincs friss érték","Stale or missing reading"),
      nodata:tr("Nincs egységszintű mérés","No unit measurement")
    };
    const label = st.partial ? tr("Részleges közlés","Partial reporting") + " (" + st.reporting + "/" + st.units.length + ")" :
      st.state === "nodata" && num(st.mw) ? tr("Nettó vételezés","Net consumption") : state[st.state] || state.nodata;
    return st.partial && st.state === "stale" ? state.stale + " · " + label : label;
  };
  P3.mapText = function (p) {
    const st = p.st || {};
    const lines = [p.name, P3.statusText(st)];
    if (num(st.mw)) lines.push(tr("Utolsó közlés: ","Last reported: ") + mwTxt(st.mw) + " MW" +
      (st.t != null ? " · " + when(st.t) + tr(" (budapesti idő)"," (Budapest time)") : ""));
    lines.push(num(p.mw) ? tr("Névleges: ","Nameplate: ") + mwTxt(p.mw) + " MW" : tr("Névleges teljesítmény nem ismert","Nameplate capacity unknown"));
    if (p.out) lines.push(root.GFOutage.markerText(p.out));
    return lines;
  };
  P3.tipHTML = function (p) {
    return P3.mapText(p).map((text,i) => i ? '<span class="t2">' + esc(text) + '</span>' : '<b>' + esc(text) + '</b>').join("") +
      '<span class="t3">' + tr("Kattintásra az erőmű műszaki adatlapja jelenik meg.","Select to view plant technical data.") + '</span>';
  };
  P3.refreshLabels = function (map,plants) {
    const byId = new Map(plants.map(p => [p.id,p]));
    map.tip.hide();
    map.layers.plants.querySelectorAll(".gm-p").forEach(g => {
      const p = byId.get(g.dataset.id);
      if (p) g.setAttribute("aria-label", P3.mapText(p).join(". "));
    });
  };
  function symSvg(kind, r) { var R = r || 6; return '<svg viewBox="-9 -9 18 18" aria-hidden="true" focusable="false"><path class="gm-sym" d="' + root.GFMap.shapePath(kind, R) + '" fill="var(--kc)" stroke="none"/></svg>'; }

  // Egységsor-jelző: STATIKUS sáv, hossza a legutóbbi 72 órás csúcshoz viszonyított terhelés (nincs mozgás: az erőműnél a mozgást a séma mutatja).
  function flowLine(mw, kind, cap) {
    var live = mw != null && mw > 0, frac = live ? Math.min(1, cap ? mw / cap : 1) : 0;
    var x2 = live ? (6 + 188 * Math.max(0.03, frac)).toFixed(1) : "194";
    var sw = live ? (1.6 + 2.6 * Math.min(1, cap ? mw / cap : Math.sqrt(mw) / 16)).toFixed(2) : "1.5";
    return '<svg class="pv-line pv-k-' + kind + '" viewBox="0 0 200 18" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      '<line class="rail" x1="6" y1="9" x2="194" y2="9" vector-effect="non-scaling-stroke"/>' +
      '<line class="fl' + (live ? "" : " off") + '" x1="6" y1="9" x2="' + x2 + '" y2="9" style="' + (live ? "stroke-width:" + sw + "px" : "") + '" vector-effect="non-scaling-stroke"/>' +
      '<circle class="nd" cx="6" cy="9" r="3.4" vector-effect="non-scaling-stroke"/><circle class="nd" cx="194" cy="9" r="3.4" vector-effect="non-scaling-stroke"/></svg>';
  }

  function sceneLive(p, st, L, bl, ks, kl) {
    var h = "";
    if (root.GFI18n?.language === "en") {
      if (L.basis === "unit") {
        h = "<span><b>" + P3.statusText(st) + ":</b> " + mwTxt(L.mw) + " MW" +
          (L.frac == null ? "" : " (" + mwTxt(100 * L.frac) + "% of reported installed capacity)") +
          ", ENTSO-E, " + esc(when(st.t)) + " (Budapest time). Motion follows reported output.</span>";
        if (bl) h += "<span><b>Units:</b> " + bl.running + "/" + bl.n + " generating. Unknown: " + bl.unknown + ". " +
          bl.items.map(i => i.b + ". " + (i.mw == null ? "no data" : mwTxt(i.mw) + " MW" + (i.complete ? "" : " (partial)"))).join(", ") + "</span>";
      } else if (L.basis === "kind") {
        h = "<span><b>National total:</b> " + esc(translate(kl.l)) + " · " + mwTxt(L.mw) +
          " MW (ENTSO-E). Motion reflects the national technology total. No current individual measurement is available.</span>";
      } else h = "<span>" + (p.kind === "storage" ? "No charge or discharge measurements." : "No current unit or national technology data.") + " Motion paused.</span>";
      if (!P3.sceneExact(p)) h += "<span>Conceptual diagram. The actual plant layout may differ.</span>";
      if (p.kind === "gas" && /olaj/i.test(p.note || "")) h += "<span>OSM lists oil as fuel. The diagram shows a generic gas turbine.</span>";
      return h;
    }
    if (L.basis === "unit") {
      h += '<span><b>' + (st.partial ? 'Részleges közlés' : 'Mért terhelés') + ':</b> <b>' + mwTxt(L.mw) + ' MW</b>' + (L.frac != null ? " (a közölt beépített teljesítmény " + Math.round(100 * L.frac) + "%-a)" : "") + ", ENTSO-E, " + esc(when(st.t)) + " (budapesti idő). A séma mozgása ezt követi.</span>";
      if (bl && bl.unknown === bl.n) h += "<span><b>Blokkok:</b> " + bl.n + " blokk van; blokkonkénti mérés most nincs, csak az erőmű összege.</span>";
      else if (bl) h += '<span><b>Blokkok:</b> ' + bl.n + " blokkból " + bl.running + " termel" + (bl.unknown ? ", " + bl.unknown + " blokkhoz nincs adat" : "") + ": " + bl.items.map(function (i) { return i.b + ". " + (i.mw == null ? "nincs adat" : mwTxt(i.mw) + " MW" + (i.complete ? "" : " (részleges)")); }).join(", ") + ".</span>";
    } else if (L.basis === "kind") {
      h += '<span><b>Típus szintű adat:</b> a hazai ' + esc(kl.l.toLowerCase()) + "-típus együtt most " + mwTxt(L.mw) + " MW (ENTSO-E). Ehhez az erőműhöz önálló mérés nincs, ezért a séma mozgása a típus terheléséhez igazodik, nem ennek az erőműnek a mért értékéhez.</span>";
    } else if (p.kind === "storage") {
      h += "<span><b>Töltés és kisütés:</b> az egyes tárolókról nincs nyilvános, erőművenkénti mérés, ezért a séma áll.</span>";
    } else {
      h += "<span><b>Nincs élő mérés</b> ehhez az erőműhöz és típusához sem, ezért a séma áll. Egységszintű adatot az ENTSO-E csak a 100 MW feletti egységekről közöl.</span>";
    }
    if (!P3.sceneExact(p)) h += "<span><b>Séma:</b> elvi, a típus szerint; ennek az erőműnek a konkrét felépítését nem ismerjük.</span>";
    if (p.kind === "gas" && /olaj/i.test(p.note || "")) h += "<span>Az OSM szerint a tüzelőanyaga olaj; a séma a gázturbinás erőmű elvi felépítését mutatja.</span>";
    return h;
  }
  // Az erőműhöz legközelebbi időjárási pont és a "most" órájához tartozó szélsebesség (120 m, m/s). Tiszta függvény: W az időjárás-adat.
  P3.windNow = function (W, lat, lon, nowMs) {
    if (!W || !W.places || !W.ts || !W.places.length || !isFinite(lat) || !isFinite(lon)) return null;
    var best = null, bd = 1e9;
    W.places.forEach(function (q) { var dx = (q.lon - lon) * Math.cos(lat * Math.PI / 180), dy = q.lat - lat, dd = dx * dx + dy * dy; if (q.hourly && q.hourly.wind_speed_120m && dd < bd) { bd = dd; best = q; } });
    if (!best) return null;
    var bi = -1, bt = 1e18; W.ts.forEach(function (t, i) { var d = Math.abs(Date.parse(t) - nowMs); if (d < bt) { bt = d; bi = i; } });
    var v = bi >= 0 ? best.hourly.wind_speed_120m[bi] : null;
    return typeof v === "number" && isFinite(v) && bt <= 3 * 3600e3 ? { v: v, place: best.name, t: W.ts[bi], km: Math.sqrt(bd) * 111 } : null;
  };
  // A séma kirajzolása a box-ba. ctx: {doc, ST, kindBy}. Kimenet: a GFPlant példány, vagy null, ha ehhez az erőműhöz nincs séma.
  P3.renderScene = function (box, p, ctx) {
    var doc = ctx.doc, ST = ctx.ST, kindBy = ctx.kindBy, sceneBox = box;
    var SC = root.GFPlantScenes, id = P3.sceneFor(p, SC);
    if (!id || !root.GFPlant) return null;
    var st = ST[p.id] || {}, kl = doc.kinds.filter(function (k) { return k.k === p.kind; })[0];
    var L = P3.liveBasis(st, p.kind === "storage" ? null : kindBy[p.kind]);
    if (p.kind === "storage") L = { basis: "none", mw: null, frac: null, run: null };
    var unitsLive = {}; (st.units || []).forEach(function (x) { unitsLive[x.unit.name] = x; });
    for (const [key,x] of Object.entries(unitsLive)) {
      if (!x.latest || +x.latest.t !== +st.t || st.state === "stale") delete unitsLive[key];
    }
    var bl = P3.blocks(p, unitsLive);
    var base = SC[id], spec = {}; for (var k in base) spec[k] = base[k];
    var vw = P3.sceneVariant(p);
    if (vw && base.variants) { spec.variants = base.variants.filter(function (v) { return v.id === vw; }); spec.variant = vw; if (base.single && base.single[vw]) { spec.lead = base.single[vw].lead; spec.intro = base.single[vw].intro; } }
    if (id === "nuclear" && L.basis === "unit" && L.frac != null) {
      spec.controls = base.controls.map(function (c) { var o = {}; for (var q in c) o[q] = c[q]; if (c.id === "pct") o.value = Math.max(c.min, Math.min(c.max, Math.round(100 * L.frac / (c.step || 1)) * (c.step || 1))); return o; });
    }
    spec.live = function () { return sceneLive(p, st, L, bl, kindBy[p.kind], kl); };
    sceneBox.hidden = false; sceneBox.innerHTML = "";
    var tourHost = null;
    if (id === "wind" && root.GFTour) {
      sceneBox.innerHTML = '<div class="tr-host"></div><h4 class="tr-det">' + tr("Részletek: kattintható rajz az elemek adatlapjaival", "Details: clickable drawing with data sheets of the parts") + '</h4><div class="tr-scene"></div>';
      tourHost = sceneBox.querySelector(".tr-host"); sceneBox = sceneBox.querySelector(".tr-scene");
    }
    var inst = root.GFPlant.mount(sceneBox, spec, { plantName: p.name });
    if (tourHost) {
      var tour = root.GFTour.mount(tourHost, { scene: "wind", v: 9 });
      root.document.addEventListener("gf-language", function relabel() { var h = sceneBox && sceneBox.parentNode && sceneBox.parentNode.querySelector(".tr-det"); if (!h || !h.isConnected) return root.document.removeEventListener("gf-language", relabel); h.textContent = tr("Részletek: kattintható rajz az elemek adatlapjaival", "Details: clickable drawing with data sheets of the parts"); });
      var demoW = /[?&]demo\b/.test(location.search);
      GF.getJson(demoW ? "demo-weather.json" : "weather.json").then(function (W) {
        var w = P3.windNow(W, p.lat, p.lon, ctx.nowMs != null ? ctx.nowMs : Date.now());
        if (!w) return;
        tour.set(Math.max(0, Math.min(30, Math.round(w.v * 2) / 2)));
        tour.src(function () { return tr("Szemléltető példagép: 2 MW, 90 m rotor. A szélsebesség a legközelebbi időjárási pont (" + esc(w.place) + ", kb. " + Math.round(w.km) + " km) <b>előrejelzett</b> értéke 120 m magasságban: " + nf(w.v, 1) + " m/s (Open-Meteo, CC BY 4.0). Modellérték, nem az erőmű mérése.",
          "Illustrative example machine: 2 MW, 90 m rotor. The wind speed is the <b>forecast</b> value of the nearest weather point (" + esc(w.place) + ", about " + Math.round(w.km) + " km away) at 120 m height: " + nf(w.v, 1) + " m/s (Open-Meteo, CC BY 4.0). A model value, not a measurement at the plant."); });
      }).catch(function () {});
    }
    inst.motion(L.run === true, L.run === true ? null : (L.run === false ? (L.basis === "kind" ? "Áll: a típus most nem termel (a mért érték 0 MW vagy kisebb)" : "Áll: a mért termelés 0 MW") : (p.kind === "storage" ? "Áll: töltési és kisütési mérés nincs" : "Nincs élő mérés: a séma áll")));
    inst.speed(P3.speedFactor(L.frac));
    return inst;
  };

  // Egy erőmű működési sémája tetszőleges helyre (pl. a Most fejezetbe): az adatokat a közös betöltés adja. Kimenet: ígéret a GFPlant példánnyal (vagy null).
  P3.mountScene = function (box, id) {
    box.innerHTML = '<p class="hint">A működési séma betöltése…</p>';
    return P3.shared().then(function (S) {
      if (!S.P || !S.P.plants || !root.GFPlant) { box.innerHTML = ""; return null; }
      var doc = S.P, E = S.E || {}, idx = root.GFSystem ? root.GFSystem.pickIdx(E, S.nowMs) : -1;
      var R = P3.states(doc, E, S.nowMs), KS = P3.kindSummary(doc, E, idx), kindBy = {}; KS.forEach(function (k) { kindBy[k.k] = k; });
      var p = doc.plants.filter(function (q) { return q.id === id; })[0];
      if (!p) { box.innerHTML = ""; return null; }
      box.innerHTML = "";
      return P3.renderScene(box, p, { doc: doc, ST: R.states, kindBy: kindBy, nowMs: S.nowMs });
    });
  };

  // host: konténer; o: {state, onSelect}. A nézet saját életciklusát kezeli; újrahívás előtt a hívó üríti a host-ot.
  P3.mount = function (host) {
    host.innerHTML = '<p class="hint">Az erőművek betöltése…</p>';
    P3.shared().then(function (S) {
      if (!S.P || !S.P.plants) { host.innerHTML = '<p class="hint">Az erőműadatbázis (plants3.json) most nem érhető el, ezért az erőműnézet nem rajzolható.</p>'; return; }
      build(host, S);
    });
  };

  function build(host, S) {
    var doc = S.P, E = S.E || {}, nowMs = S.nowMs, plants = doc.plants, byId = {};
    plants.forEach(function (p) { byId[p.id] = p; });
    var idx = root.GFSystem ? root.GFSystem.pickIdx(E, nowMs) : -1;
    var R = P3.states(doc, E, nowMs), ST = R.states, KS = P3.kindSummary(doc, E, idx);
    var kindBy = {}; KS.forEach(function (k) { kindBy[k.k] = k; });
    var active = {}; doc.kinds.forEach(function (k) { active[k.k] = true; });
    var selected = null, map = null;
    var upTo = Math.min(nowMs, E.generated_utc ? Date.parse(E.generated_utc) + 36e5 : nowMs);

    host.innerHTML =
      '<p class="pv-intro" id="pvTypeTime"></p>' +
      '<div class="pv-types" id="pvTypes" role="group" aria-label="Erőműtípusok szűrése"></div>' +
      '<div class="pv-wrap"><div class="pv-mapcol"><div id="pvMap" aria-label="Erőművek térképe"></div><div class="pv-jump" role="group" aria-label="Térképnézet"><button type="button" data-j="all">Egész ország</button><button type="button" data-j="bp">Budapest és környéke</button><button type="button" data-j="eu">Európa</button><label class="pv-gridchk"><input type="checkbox" id="pvGrid"> Átviteli hálózat</label></div><div id="pvGridLg" hidden></div>' +
      '<p class="gm-key" id="pvKey"></p></div>' +
      '<div class="pv-side" id="pvSide" aria-live="polite"></div></div>' +
      '<div class="pv-scenehead" id="pvSceneHead" hidden><h3>Működés közben</h3><p>A rajz a kijelölt erőművet mutatja (alapból a paksit); a mozgás a mért termelést követi. Másikat a térképen, a listán vagy az alábbi gombokkal választhatsz.</p>' +
      '<div class="pv-scenetypes" id="pvSceneTypes" role="group" aria-label="Erőműtípus a rajzhoz"></div></div>' +
      '<div class="pv-scenebox" id="pvScene" hidden></div>' +
      '<div class="pv-cov" id="pvCov"></div>';

    // ---- típusösszesítő (egyben szűrő)
    var T = host.querySelector("#pvTypes");
    function filters() {
    var typeTime = idx >= 0 ? new Date(E.hourly_ts[idx]) : null;
    host.querySelector("#pvTypeTime").textContent = tr("Országos termelés és beépített teljesítmény az ENTSO-E közléséből.", "National generation and installed capacity as reported by ENTSO-E.") +
      (typeTime ? " " + tr("Termelési óra (budapesti idő): ", "Generation hour (Budapest time): ") + when(typeTime) + "." : "") +
      (S.demo ? " · DEMO" : "");
    T.innerHTML = KS.filter(function (k) { return k.n > 0; }).map(function (k) {
      var reported = num(k.gen), hasCapacity = num(k.installed);
      var output = k.group ? (reported ? mwTxt(k.gen) + "<small>MW " + tr("termelés", "generation") + "</small>" : tr("Nincs adat", "No data")) :
        mwTxt(k.mapped) + "<small>MW " + tr("névleges", "nameplate") + "</small>";
      var capacity = k.group ? tr("Beépítve: ", "Installed: ") + (hasCapacity ? mwTxt(k.installed) + " MW" : tr("nincs adat", "no data")) :
        k.n + tr(" erőmű a térképen", " mapped plants");
      return '<button type="button" class="pv-t pv-k-' + k.k + '" aria-pressed="true" data-k="' + k.k + '">' +
        '<span class="pn">' + symSvg(k.k, 6) + esc(translate(SHORT[k.k] || k.label)) + '</span>' +
        '<span class="pv">' + output + "</span>" +
        '<span class="ps">' + capacity + "</span>" +
        (num(k.frac) ? '<span class="ps">' + tr("Számított kihasználtság: ", "Calculated utilisation: ") + mwTxt(100 * k.frac) + '%</span>' +
          '<span class="bar" aria-hidden="true"><i style="width:' + Math.round(100 * Math.max(0, Math.min(1, k.frac))) + '%"></i></span>' : "") + "</button>";
    }).join("");
    T.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(active[b.dataset.k])));
    }
    filters();
    T.addEventListener("click", function (e) {
      var b = e.target.closest(".pv-t"); if (!b) return; var k = b.getAttribute("data-k");
      active[k] = !active[k]; b.setAttribute("aria-pressed", String(active[k])); applyFilter();
    });

    // ---- térkép
    var mp = host.querySelector("#pvMap");
    map = root.GFMap.create(mp, { label: "Magyarország erőművei típus és teljesítmény szerint", cities: "major", world: true });
    var OM = root.GFOutage ? root.GFOutage.markers(E, S.X, nowMs, plants, root.GFPlants && root.GFPlants.matchName) : {};
    var mapPlants = plants.map(function (p) { var o = {}; for (var k in p) o[k] = p[k]; o.st = ST[p.id]; o.out = OM[p.id] || null; o.label = P3.mapText(o).join(". "); return o; });
    map.setPlants(mapPlants, { onSelect: function (id) { select(id, true); }, tipHTML: P3.tipHTML });
    host.querySelector(".pv-jump").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.getAttribute("data-j") === "all") { map.reset(); return; }
      if (b.getAttribute("data-j") === "eu") { map.europe(); return; }
      var c = map.project(47.46, 19.06), w = 70, h = w * 617 / 1000;
      map.fit(c[0] - w, c[1] - h, c[0] + w, c[1] + h);
    });
    var gchk = host.querySelector("#pvGrid"), glg = host.querySelector("#pvGridLg");
    if (gchk) gchk.addEventListener("change", function () {
      if (gchk.checked && !glg.innerHTML) { glg.innerHTML = root.GFMap.gridLegendHTML(); root.GFMap.bindGridLegend(map, glg.querySelector("ul")); }
      glg.hidden = !gchk.checked; map.setGrid(gchk.checked);
    });
    function applyFilter() { map.setVisible(function (id) { return active[byId[id].kind]; }); renderList(); }

    // ---- jelmagyarázat: a típusgombok egyben jelmagyarázatok; itt az állapotjelek
    host.querySelector("#pvKey").innerHTML =
      '<span><svg viewBox="-9 -9 18 18" aria-hidden="true"><circle r="5" fill="var(--ink2)"/><circle r="8" fill="none" stroke="var(--ink2)" opacity=".55"/></svg>termel (gyűrűvel)</span>' +
      '<span><svg viewBox="-9 -9 18 18" aria-hidden="true"><circle r="5" fill="none" stroke="var(--ink2)" stroke-width="2"/></svg>0 MW a közölt órában</span>' +
      '<span><svg viewBox="-9 -9 18 18" aria-hidden="true"><circle r="5" fill="var(--ink2)" fill-opacity=".38" stroke="var(--ink2)"/></svg>nincs élő mérés, csak névleges adat</span>' +
      '<span>A jel mérete a névleges teljesítménnyel nő.</span>';

    // ---- oldalsáv: lista vagy közelkép
    var side = host.querySelector("#pvSide");
    function stateText(p) {
      var st = ST[p.id] || {};
      if (st.mw != null) return mwTxt(st.mw) + " MW<small>" + (st.state === "stale" ? tr("korábbi","stale") : tr("közölt","reported")) + "</small>";
      return (p.mw != null ? mwTxt(p.mw) + " MW" : "–") + "<small>névleges</small>";
    }
    function renderList(keepScene) {
      var rows = plants.filter(function (p) { return active[p.kind]; }).sort(function (a, b) {
        var sa = ST[a.id] && ST[a.id].mw != null ? 1 : 0, sb = ST[b.id] && ST[b.id].mw != null ? 1 : 0;
        return (sb - sa) || ((b.mw || 0) - (a.mw || 0)) || a.name.localeCompare(b.name, "hu");
      });
      side.innerHTML = '<ul class="pv-list" role="list">' + rows.map(function (p) {
        var kl = doc.kinds.filter(function (k) { return k.k === p.kind; })[0], st = ST[p.id] || {};
        return '<li><button type="button" class="pv-li pv-k-' + p.kind + '" data-id="' + esc(p.id) + '"' + (selected === p.id ? ' aria-current="true"' : "") + ">" + symSvg(p.kind, 6) +
          '<span><span class="nm">' + esc(p.name) + '</span><span class="sb">' + esc(translate(kl.l)) + " · " + esc(P3.statusText(st)) + "</span></span>" +
          '<span class="mw">' + stateText(p) + "</span></button></li>";
      }).join("") + "</ul>" + '<p class="pv-more">' + rows.length + tr(" erőmű a szűrés szerint. A közölt értékkel rendelkezők elöl vannak."," plants match. Plants with reported values appear first.") + "</p>";
      if (!keepScene) { map.select(null); showFeatured(); }
    }
    side.addEventListener("click", function (e) {
      var b = e.target.closest(".pv-li"); if (b) { select(b.getAttribute("data-id"), true); return; }
      if (e.target.closest(".pv-back")) { selected = null; renderList(); }
    });

    function unitLabel(label) {
      if (root.GFI18n?.language !== "en") return label;
      return label.replace(/^(\d+)\. turbógenerátor$/, "Turbogenerator $1")
        .replace(/^(\d+)\. gázturbina$/, "Gas turbine $1").replace("gáz- és gőzturbina (együtt jelentve)", "Gas and steam turbines (reported together)")
        .replace("gázturbina","Gas turbine").replace("gőzturbina","Steam turbine").replace("gép ","unit ");
    }
    function unitBlock(p, st) {
      var catalog = p.units || [], assigned = st.units || [];
      if (!catalog.length && !assigned.length) return "";
      var unitsLive = new Map(assigned.map(function (x) { return [x.unit.name, x]; }));
      var extra = assigned.filter(function (x) {
        return !catalog.some(function (u) { return u.n === x.unit.name; });
      });
      var groups = P3.group(catalog);
      var referencesOnly = extra.length && !catalog.some(function (u) { return unitsLive.has(u.n); });
      var reportedGroups = extra.length ? [{ b: null, units: extra.map(function (x) { return { n: x.unit.name }; }) }] : [];
      function atPlantHour(u) {
        var latest = unitsLive.get(u.n)?.latest;
        return latest && +latest.t === +st.t && st.state !== "stale" && num(latest.mw) ? latest.mw : null;
      }
      function unitGroups(list) { return list.map(function (g) {
        var body = g.units.map(function (u) {
          var x = unitsLive.get(u.n), ser = x ? P3.series(x.unit, E.hourly_ts || [], upTo, 72) : null;
          var mw = atPlantHour(u), cap = num(x?.cap) && x.cap > 0 ? x.cap : null, label = u.l ? unitLabel(u.l) : u.n;
          return '<li class="pv-u pv-k-' + p.kind + '"><span class="un">' + esc(label) + (u.l ? "<small>" + esc(u.n) + "</small>" : "") + "</span>" +
            "<span>" + flowLine(mw, p.kind, ser?.max) +
            (ser ? '<svg class="pv-spark" viewBox="0 0 200 34" preserveAspectRatio="none" role="img" aria-label="' + esc(label) + tr(": az elmúlt " + ser.v.length + " óra teljesítménye", ": output over the last " + ser.v.length + " hours") + '"><line class="z" x1="0" y1="32" x2="200" y2="32" vector-effect="non-scaling-stroke"/><path d="' + P3.sparkPath(ser.v, 200, 34, ser.max) + '"/></svg>' : "") + "</span>" +
            '<span class="uw">' + (mw != null ? mwTxt(mw) + " MW" : tr("nincs adat", "no data")) +
            (cap != null ? "<small>" + tr("Beépítve: ", "Installed: ") + mwTxt(cap) + " MW</small>" : "") +
            (cap != null && mw != null ? "<small>" + tr("Számított: ", "Calculated: ") + mwTxt(100 * mw / cap) + "%</small>" : "") +
            (ser ? "<small>" + tr("Csúcs: ", "Peak: ") + mwTxt(ser.max) + " MW</small>" : "") + "</span></li>";
        }).join("");
        var values = g.units.map(atPlantHour);
        var blockSum = values.every(num) ? values.reduce(function (a, b) { return a + b; }, 0) : null;
        return '<div class="pv-block">' + (g.b != null ? '<p class="bh">' + tr(g.b + ". blokk", "Unit " + g.b) + (blockSum != null ? ": " + mwTxt(blockSum) + " MW" + (blockSum === 0 ? tr(", közölt nulla", ", reported zero") : "") : "") + "</p>" : "") + '<ul class="pv-units" role="list">' + body + "</ul></div>";
      }).join(""); }
      var catalogRows = unitGroups(groups);
      if (referencesOnly && catalogRows) catalogRows = '<details class="pv-unit-reference"><summary>' +
        tr("Nyilvántartott egységek közlés nélkül", "Listed units without reported data") + '</summary>' + catalogRows + '</details>';
      return '<h4 class="pv-h">' + tr("Egységek (ENTSO-E, óránként)", "Generating units (ENTSO-E, hourly)") + '</h4>' + unitGroups(reportedGroups) + catalogRows +
        '<p class="pv-note">' + tr("A beépített teljesítmény és a számított kihasználtság az egyértelműen egyeztetett egységeknél látható.", "Installed capacity and calculated utilisation are shown for uniquely matched units.") + '</p>';
    }

    function detail(p) {
      var st = ST[p.id] || {}, kl = doc.kinds.filter(function (k) { return k.k === p.kind; })[0], H = tr(HOW, HOW_EN)[p.kind];
      var caps = (E.unit_capacity || []).filter(function (c) { var m = root.GFPlants.matchName(plants, c.name, c.group); return m && m.plant && m.plant.id === p.id; });
      var h = '<button type="button" class="pv-back">‹ Vissza a listához</button><div class="pv-d pv-k-' + p.kind + '"><h3>' + esc(p.name) + '</h3><p class="pv-kind">' + esc(translate(kl.l)) +
        (p.op ? tr(", üzemeltető: ",", operator: ") + esc(p.op) : "") + (p.since ? tr(", kezdés: ",", commissioned: ") + p.since : "") + "</p>";
      const measured = num(st.mw);
      const note = measured ? tr("Utolsó közlés: ", "Last reported: ") + when(st.t) + tr(" (budapesti idő)", " (Budapest time)") + ", ENTSO-E" +
        (st.frac != null ? tr(" · Kihasználtság: "," · Utilisation: ") + mwTxt(100 * st.frac) + "%" : "") +
        (st.mwh != null ? tr(" · Energia: ", " · Energy: ") + mwTxt(st.mwh) + " MWh (" + st.mwhN + "/24 h)" : "") :
        tr("Nincs közölt termelési érték ehhez az erőműhöz.", "No generation value reported for this plant.");
      h += '<div class="pv-state"><span class="lbl"><span class="pv-dot s-' + (st.state || "nodata") + '" aria-hidden="true"></span>' +
        esc(P3.statusText(st)) + "<small>" + esc(note) + "</small></span>" +
        '<span class="big">' + (measured ? mwTxt(st.mw) + "<small>MW</small>" : (p.mw != null ? mwTxt(p.mw) + "<small>MW névleges</small>" : "–")) + "</span></div>";
      const ks = kindBy[p.kind];
      if (!measured && ks && ks.gen != null) h += '<p class="pv-note">' + tr("Országos típusösszeg, nem erőművi adat: ", "National total by type, not plant output: ") +
        esc(translate(kl.l)) + " · " + mwTxt(ks.gen) + " MW" + (ks.installed != null ? tr(", beépítve: ",", installed: ") + mwTxt(ks.installed) + " MW" : "") + ".</p>";
      var sceneId = P3.sceneFor(p, root.GFPlantScenes);
      if (sceneId) h += '<p class="pv-toscene-w"><button type="button" class="pv-toscene">Működési séma és mozgás ↓</button></p>';
      h += unitBlock(p, st);
      if (!p.units || !p.units.length) h += '<h4 class="pv-h">Energiaút</h4><div class="pv-u pv-k-' + p.kind + '" style="grid-template-columns:minmax(0,1fr) 78px"><span>' + flowLine(null, p.kind) + '</span><span class="uw">' + (p.mw != null ? mwTxt(p.mw) + " MW" : "–") + "<small>névleges</small></span></div>";
      h += '<h4 class="pv-h">Hogyan termel?</h4><p class="pv-how">' + esc(H.t) + '</p><ol class="pv-chain" aria-label="Energiaút">' + H.chain.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ol>";
      var facts = (p.facts || []).map(function (f) { return '<li>' + esc(translate(f.t)) + '<span class="src">' + tr("Forrás: ","Source: ") + esc(translate(f.s)) + "</span></li>"; }).join("");
      if (p.note) facts += '<li>' + esc(translate(p.note)) + '<span class="src">Megjegyzés</span></li>';
      if (facts) h += '<h4 class="pv-h">Tények</h4><ul class="pv-facts">' + facts + "</ul>";
      var outs = (st.outages || []);
      if (outs.length) h += '<h4 class="pv-h">Közölt kiesések</h4><ul class="pv-out">' + outs.map(function (o) {
        return "<li><b>" + esc(o.planned ? "Tervezett" : "Nem tervezett") + "</b>: " + esc(when(o.start)) + " – " + esc(when(o.end)) + tr(", elérhető: ",", available: ") + mwTxt(o.avail_mw) + " MW" + (num(o.nominal_mw) ? tr(" a "," of ") + mwTxt(o.nominal_mw) + tr(" MW-ból"," MW") : "") + (o.name ? " (" + esc(o.name) + ")" : "") + "</li>";
      }).join("") + "</ul>";
      h += '<h4 class="pv-h">Adatok és források</h4><dl class="pv-kv">' +
        "<dt>Névleges (OSM)</dt><dd>" + (p.mw != null ? mwTxt(p.mw) + " MW, közösségi adat, tájékoztató" : "nem ismert") + "</dd>" +
        (caps.length ? "<dt>ENTSO-E beépített</dt><dd>" + caps.map(function (c) { return esc(c.name) + ": " + mwTxt(c.mw) + " MW (" + esc(c.type) + ")"; }).join("<br>") + "</dd>" : "") +
        "<dt>Helyzet</dt><dd>" + p.lat.toFixed(3) + "° É, " + p.lon.toFixed(3) + "° K</dd>" +
        "<dt>Azonosító</dt><dd>" + (p.osm ? "OpenStreetMap " + esc(p.osm) : "") + (p.wd ? ", Wikidata " + esc(p.wd) : "") + "</dd></dl></div>";
      side.innerHTML = h;
    }

    // ---- működési séma a kijelölt erőműhöz (a kirajzolás a modul szintjén: P3.renderScene)
    var sceneBox = host.querySelector("#pvScene"), FEATURED = "paks";
    var ctx = { doc: doc, ST: ST, kindBy: kindBy, nowMs: nowMs };
    let sceneInstance;
    var sceneHead = host.querySelector("#pvSceneHead");
    function hideScene() { sceneInstance = null; sceneBox.hidden = true; sceneBox.innerHTML = ""; sceneHead.hidden = true; }
    function showScene(p) { sceneBox.hidden = false; sceneHead.hidden = false; sceneBox.innerHTML = ""; var inst = sceneInstance = P3.renderScene(sceneBox, p, ctx); if (!inst) hideScene(); else markSceneKind(p.kind); return inst; }
    // Típusgombok a „Működés közben” rajzhoz: térkép nélkül is váltható az erőműtípus. Típusonként a legnagyobb mért (különben névleges)
    // teljesítményű erőmű jelenik meg, amelyhez van séma.
    var sceneTypes = host.querySelector("#pvSceneTypes"), sceneKind = null;
    var SCENE_BTN = { nuclear: ["Atomerőmű", "Nuclear"], gas: ["Gáz", "Gas"], coal: ["Szén", "Coal"], solar: ["Naperőmű", "Solar"], wind: ["Szélerőmű", "Wind"],
      bio: ["Biomassza", "Biomass"], hydro: ["Vízerőmű", "Hydro"], storage: ["Tároló", "Storage"], other: ["Geotermikus", "Geothermal"] };
    function sceneKinds() { return doc.kinds.filter(function (k) { return plants.some(function (q) { return q.kind === k.k && P3.sceneFor(q, root.GFPlantScenes); }); }); }
    function repFor(kind) {
      var c = plants.filter(function (q) { return q.kind === kind && P3.sceneFor(q, root.GFPlantScenes); });
      var key = function (q) { var m = (ST[q.id] || {}).mw; return [num(m) ? m : -1, q.mw != null ? q.mw : -1]; };
      c.sort(function (a, b) { var x = key(a), y = key(b); return y[0] - x[0] || y[1] - x[1]; });
      return c[0] || null;
    }
    function renderSceneTypes() {
      sceneTypes.innerHTML = sceneKinds().map(function (k) {
        var sl = SCENE_BTN[k.k];
        return '<button type="button" class="ex-chip" data-sk="' + k.k + '" aria-pressed="' + String(k.k === sceneKind) + '">' + esc(sl ? tr(sl[0], sl[1]) : translate(k.l)) + "</button>";
      }).join("");
    }
    function markSceneKind(kind) {
      sceneKind = kind;
      sceneTypes.querySelectorAll("[data-sk]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.sk === kind)); });
    }
    sceneTypes.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sk]"); if (!b) return;
      var q = repFor(b.dataset.sk); if (!q) return;
      // A gombsor fölött (részletlap, lista) típusonként más a magasság: a gombsort a képernyőn ugyanazon a helyen tartjuk,
      // különben a kattintott gomb elugrik az egér alól (az atomerőműnél akár több ezer pixelt).
      var y0 = sceneTypes.getBoundingClientRect().top;
      function hold() { var d = sceneTypes.getBoundingClientRect().top - y0; if (Math.abs(d) > 1) window.scrollBy({ top: d, left: 0, behavior: "instant" }); }
      select(q.id, false, true); hold();
      if (root.requestAnimationFrame) root.requestAnimationFrame(function () { hold(); root.requestAnimationFrame(hold); });
      var nb = sceneTypes.querySelector('[data-sk="' + b.dataset.sk + '"]'); if (nb) nb.focus({ preventScroll: true });
    });
    // Alapnézet: kijelölés nélkül is mindig látszik egy működő séma (a paksi atomerőmű), hogy az animáció ne rejtőzzön el.
    function showFeatured() { var p = byId[selected] || byId[FEATURED] || plants.filter(function (q) { return P3.sceneFor(q, root.GFPlantScenes); })[0]; if (p) showScene(p); else hideScene(); }
    side.addEventListener("click", function (e) { if (e.target.closest(".pv-toscene")) sceneBox.scrollIntoView({ block: "start", behavior: "smooth" }); });

    function select(id, zoom, keepView) {
      if (!byId[id]) return;
      if (!active[byId[id].kind]) { active[byId[id].kind] = true; T.querySelector('[data-k="' + byId[id].kind + '"]').setAttribute("aria-pressed", "true"); map.setVisible(function (i) { return active[byId[i].kind]; }); }
      selected = id; detail(byId[id]); showScene(byId[id]); map.select(id, !!zoom);
      var sd = host.querySelector(".pv-side"); if (!keepView && sd && sd.getBoundingClientRect().top < 0) sd.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    // ---- lefedettség és kiesések
    var cov = P3.coverage(doc, E), covEl = host.querySelector("#pvCov");
    covEl.innerHTML = '<h4 class="pv-h">Mennyit mutat a térkép az országos kapacitásból?</h4>' +
      '<table><thead><tr><th scope="col">Típus</th><th scope="col" class="r">ENTSO-E beépített, MW</th><th scope="col" class="r">Térképen (OSM névleges), MW</th><th scope="col">Megjegyzés</th></tr></thead><tbody>' +
      cov.map(function (c) {
        var note = c.installed == null ? "nincs országos adat" : c.over ? "a két forrás eltér: az OSM névleges összege nagyobb (pl. leállított egységek)" : c.rest > 0 ? "nem térképezett: " + mwTxt(c.rest) + " MW (" + Math.round(100 * (1 - c.share)) + "%)" : "teljes";
        return "<tr><th scope=\"row\" style=\"font-weight:500\">" + esc(c.label) + '</th><td class="r">' + mwTxt(c.installed) + '</td><td class="r">' + mwTxt(c.mapped) + " (" + c.n + " erőmű)</td><td>" + esc(note) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      '<p class="pv-note">Az országos adat az ENTSO-E 14.1.A táblázatából jön, a térképi a közösségi OpenStreetMap-adatokból; a két forrás definíciója eltér, ezért a különbség tájékoztató. A háztartási és kis napelemek jórészt nem szerepelnek a térképen. Az ENTSO-E „egyéb” csoportjában (' + mwTxt(E.installed_mw && E.installed_mw.other) + " MW) túlnyomórészt gyűjtő (szabályozási központ) tételek vannak, ezeket nem tudjuk erőműhöz kötni.</p>";

    renderSceneTypes();
    renderList();
    function language() {
      if (!host.isConnected || !mp.isConnected) return document.removeEventListener("gf-language", language);
      P3.refreshLabels(map, mapPlants);
      renderSceneTypes(); markSceneKind(sceneKind);
      sceneInstance?.refreshLanguage?.();
      filters();
      if (side.querySelector(".pv-d") && byId[selected]) detail(byId[selected]);
      else renderList(true);
    }
    document.addEventListener("gf-language", language);
    host.addEventListener("gf-plant-select", function (e) { select(e.detail && e.detail.id, true); });
    host._pv = { select: select };
    if (S.pending) { select(S.pending, true); S.pending = null; }
  }

  // A kezdőképernyő térképéről: az erőmű kijelölése az erőműnézetben (ha még nincs felépítve, megjegyezzük).
  P3.requestSelect = function (id) {
    var h = document.getElementById("pvHost");
    P3.shared().then(function (S) { if (h && h._pv) h._pv.select(id, true); else S.pending = id; });
  };

  root.GFPlants3 = P3;
  if (typeof module !== "undefined" && module.exports) module.exports = P3;
})(typeof window !== "undefined" ? window : globalThis);
