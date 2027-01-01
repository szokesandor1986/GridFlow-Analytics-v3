(function () {
  "use strict";
  const tr = (a, b) => (window.GFI18n?.language === "en" ? b : a);
  const types = [
    ["ccgt", "Kombinált ciklusú gázturbinás erőmű", "Combined-cycle gas turbine power plant", "GFIsoCCGT"],
    ["ocgt", "Nyílt ciklusú gázturbina", "Open-cycle gas turbine", "GFIsoOCGT"],
    ["nuclear", "Nyomottvizes atomerőmű", "Pressurised water reactor", "GFIsoPWR"],
    ["reactors", "Reaktortípusok", "Reactor types", "GFIsoReactors"],
    ["agr", "Gázhűtésű reaktor (AGR)", "Gas-cooled reactor (AGR)", "GFIsoAgr"],
    ["coal", "Szén- és lignittüzelésű erőmű", "Hard coal and lignite plant", "GFIsoCoal"],
    ["wte", "Hulladékhasznosító mű", "Waste-to-energy plant", "GFIsoWte"],
    ["bio", "Biomassza-erőmű és biogáz", "Biomass power plant and biogas", "GFIsoBio"],
    ["chp", "Kapcsolt hő- és villamosenergia-termelés", "Combined heat and power", "GFIsoCHP"],
    ["hydro", "Átfolyós vízerőmű", "Run-of-river hydropower plant", "GFIsoHydro"],
    ["hydrores", "Tározós vízerőmű", "Reservoir hydropower plant", "GFIsoHydroRes"],
    ["tidal", "Árapály-erőmű", "Tidal power plant", "GFIsoTidal"],
    ["geo", "Geotermikus erőmű", "Geothermal power plant", "GFIsoGeo"],
    ["phs", "Szivattyús tározó", "Pumped-storage plant", "GFIsoPHS"],
    ["wind", "Szélerőmű", "Wind turbine", "GFIsoWind"],
    ["offshore", "Tengeri szélerőmű", "Offshore wind turbine", "GFIsoOffshore"],
    ["solar", "Naperőmű", "Solar power plant", "GFIsoSolar"],
    ["csp", "Naphőerőmű", "Solar thermal plant", "GFIsoCSP"],
    ["hvdc", "Egyenáramú összeköttetés", "Direct-current link", "GFIsoHvdc"],
    ["sub", "Alállomás", "Substation", "GFIsoSubstation"],
    ["syn", "Szinkronkompenzátor és STATCOM", "Synchronous condenser and STATCOM", "GFIsoSyn"],
    ["pst", "Fázistoló transzformátor", "Phase-shifting transformer", "GFIsoPst"],
    ["battery", "Akkumulátoros tároló", "Battery storage", "GFIsoBESS"],
    ["caes", "Sűrített levegős tározó", "Compressed-air storage", "GFIsoCAES"],
    ["laes", "Folyékonylevegős tároló", "Liquid air energy storage", "GFIsoLaes"],
    ["fly", "Lendkerekes tároló", "Flywheel energy store", "GFIsoFly"],
    ["heat", "Hőtároló (kőtorony)", "Heat store (rock tower)", "GFIsoHeat"],
    ["flow", "Folyadékáramos akkumulátor", "Flow battery", "GFIsoFlow"],
    ["smr", "Kis moduláris reaktor (SMR)", "Small modular reactor (SMR)", "GFIsoSmr"],
    ["ccs", "Szén-dioxid-leválasztás és -tárolás (CCS)", "Carbon capture and storage (CCS)", "GFIsoCcs"],
    ["dual", "Úszó naperőmű és agrár-napelem", "Floating solar and agrivoltaics", "GFIsoDual"],
    ["inv", "Hálózatkövető és hálózatképző inverter", "Grid-following and grid-forming inverter", "GFIsoInv"],
    ["h2", "Hidrogénlánc", "Hydrogen chain", "GFIsoH2"],
  ];
  // Rövid gombfeliratok a típusváltó gombsorhoz (a hosszú név a rajz címe marad).
  const shortLabel = {
    ccgt: ["Gázerőmű", "Gas plant"], ocgt: ["Gázturbina", "Gas turbine"], nuclear: ["Atomerőmű", "Nuclear"], reactors: ["Reaktortípusok", "Reactor types"], agr: ["Gázhűtésű reaktor", "Gas-cooled reactor"], coal: ["Szénerőmű", "Coal plant"], wte: ["Hulladékból energia", "Energy from waste"], bio: ["Biomassza", "Biomass"], chp: ["Kapcsolt termelés", "Heat and power"], hydro: ["Folyami vízerőmű", "River hydro"], hydrores: ["Tározós vízerőmű", "Reservoir hydro"], tidal: ["Árapály", "Tidal"], geo: ["Geotermikus", "Geothermal"], phs: ["Szivattyús tározó", "Pumped storage"], wind: ["Szélerőmű", "Wind"], offshore: ["Tengeri szél", "Offshore wind"],
    solar: ["Naperőmű", "Solar"], csp: ["Naphőerőmű", "Solar thermal"], hvdc: ["Egyenáramú kábel", "HVDC link"], sub: ["Alállomás", "Substation"], syn: ["Feszültségtartás", "Voltage support"], pst: ["Terelés", "Flow control"], battery: ["Tároló", "Storage"], caes: ["Sűrített levegő", "Compressed air"], laes: ["Folyékony levegő", "Liquid air"], fly: ["Lendkerék", "Flywheel"], heat: ["Hőtárolás", "Heat storage"], flow: ["Folyadékáramos akku", "Flow battery"], smr: ["Kis reaktor (terv)", "Small reactor (plan)"], ccs: ["CO₂-leválasztás", "Carbon capture"], dual: ["Úszó és agrár-napelem", "Floating and farm solar"], inv: ["Kétféle inverter", "Two kinds of inverter"], h2: ["Hidrogén", "Hydrogen"],
  };
  // Technológia -> az európai erőműlista típusa (GFPlantScenes.EL_TYPES), amelynek a villamos rajza ide tartozik; utána, ha kell, mit nem mutat a rajz.
  // Ami nem erőmű (alállomás, HVDC, fázistoló, inverter, szinkronkompenzátor), annak a sémarajza maga is villamos rajz; a lendkerékhez, a hőtárolóhoz, a hidrogénhez, a folyékony levegőhöz és a folyadékáramos akkumulátorhoz nincs külön rajz.
  const CIRCUIT = {
    nuclear: ["nuclear"], reactors: ["nuclear"], agr: ["nuclear"], ccgt: ["ccgt"], ocgt: ["gas"], coal: ["hard_coal"], wte: ["waste"], hydro: ["hydro_ror"], hydrores: ["hydro_res"], tidal: ["tidal"], geo: ["geo"],
    phs: ["phs"], wind: ["wind_on"], offshore: ["wind_off"], solar: ["solar"], csp: ["csp"], battery: ["battery"], caes: ["caes"],
    smr: ["nuclear", "A rajz egy nagy atomerőművi blokké; a kis reaktorok egy része másképp oldja meg a biztonsági betáplálást.", "It shows a large nuclear unit; some small reactor designs supply their safety systems differently."],
    bio: ["bio", "A rajz a gőzturbinás biomassza-erőműé; a biogázüzemben gázmotorok hajtják a generátorokat.", "It shows a biomass plant with a steam turbine; in a biogas plant, gas engines drive the generators."],
    chp: ["ccgt", "A rajz gázturbinás fűtőerőművet mutat; a gázmotoros erőműben motorok hajtják a generátorokat.", "It shows a gas-turbine plant that also supplies heat; in a gas-engine plant, engines drive the generators."],
    ccs: ["ccgt", "A rajz a gázerőművi részé; a leválasztó és a kompresszor ezen felül nagy fogyasztó.", "It shows the gas plant; the capture unit and the compressor are large consumers on top of this."],
    dual: ["solar", "Az úszó és a szántó fölötti napelem ugyanígy csatlakozik a hálózathoz, mint a földre telepített.", "Floating panels and panels above farmland are connected to the grid the same way as panels on the ground."],
  };
  /** Egy technológia villamos egyvonalas rajza; ha nincs, null. */
  function circuit(id) { const S = window.GFPlantScenes; return CIRCUIT[id] && window.GFPlant && S && S.electricFor ? S.electricFor(CIRCUIT[id][0]) : null; }

  /** A nézetváltós rajz. A második paraméter nélkül a technológiák egymás után választhatók. Egy erőműhöz (Erőművek oldal):
      one = { tech, set, name, note(nézet), view, onView(nézet), load(nézet) -> Promise, electric(doboz) }; ilyenkor nincs típusváltó, és a rajzok szkriptjei a megnyitott nézethez töltődnek. */
  function mount(host, one) {
    if (!host || host.querySelector(".gf-engineering")) return;
    if (!one || !one.tech) one = null;
    const section = document.createElement("section");
    section.className = "gf-engineering";
    host.append(section);
    // A technológiaoldalon (technologia.html) a típust a cím ?t= része adja, a típusgombok az oldal tetején vannak, és a váltásról az oldal is értesül.
    const known = (id) => types.some((t) => t[0] === id), outer = host.dataset.types ? document.querySelector(host.dataset.types) : null;
    const asked = outer && new URLSearchParams(location.search).get("t");
    let selected = one ? one.tech : known(asked) ? asked : known(host.dataset.tech) ? host.dataset.tech : "ccgt", cleanup = null, gone = false, ready = {};
    const TOUR = { ccgt: "ccgt", ocgt: "ocgt", coal: "coal", wte: "wte", bio: "bio", chp: "chp", nuclear: "nuclear", reactors: "reactors", agr: "agr", hydro: "hydro", hydrores: "hydrores", tidal: "tidal", geo: "geo", phs: "phs", wind: "wind", offshore: "offshore", solar: "solar", csp: "csp", hvdc: "hvdc", sub: "substation", battery: "battery", caes: "caes", laes: "laes", fly: "fly", heat: "heat", flow: "flow", smr: "smr", ccs: "ccs", dual: "dual", inv: "inv", h2: "h2", syn: "syn", pst: "pst" };
    const hasScene = (id) => !!window.GFTour?.has?.(TOUR[id]);
    const tourStates = {};
    let view = one ? one.view : outer && new URLSearchParams(location.search).get("nezet") === "villamos" ? "elec" : ["schematic", "tour", "iso", "elec"].includes(host.dataset.view) ? host.dataset.view : "schematic";
    const views = [
      ["schematic", "Sémarajz", "Schematic"],
      ["tour", "Végigvezetett sémarajz", "Guided schematic"],
      ["iso", "3D animáció", "3D animation"],
      ["elec", "Villamos rajz", "Electrical diagram"],
    ];
    // Térhatású nézet: technológiánkénti állapot (kijelölt elem, animáció, kisütés/töltés), a CCGT alapja a folyamatábra.
    const defaults={ccgt:"2",ocgt:"2",coal:"3",wte:"2",bio:"3",chp:"3",nuclear:"1",reactors:"1",agr:"1",hydro:"3",hydrores:"3",tidal:"5",geo:"3",phs:"3",wind:"2",offshore:"4",solar:"1",csp:"4",hvdc:"4",sub:"5",battery:"1",caes:"1",laes:"2",fly:"1",heat:"1",flow:"1",smr:"1",ccs:"2",dual:"1",inv:"3",h2:"5",syn:"2",pst:"1"};
    // Ahol két elrendezés vagy változat van: a választógombok; mode: az üzemmódok (ha vannak); only: üzemmód, amelyre csak az egyik elrendezés képes.
    const CHOICE={
      phs:{set:["Gépelrendezés","Machine arrangement",[["rev","Reverzibilis gép","Reversible machine"],["tern","Háromgépes","Three-machine"]]],mode:[["turbine","Termel","Generating"],["pump","Szivattyúz","Pumping"]],only:{tern:["short","Mindkettő egyszerre","Both at once"]}},
      caes:{set:["Változat","Version",[["dia","Földgázzal","With natural gas"],["adi","Hőtárolóval","With heat store"]]],mode:[["run","Kisüt","Discharging"],["charge","Tölt","Charging"]]},
      reactors:{set:["Reaktor","Reactor",[["epr","EPR","EPR"],["bwr","Forralóvizes","Boiling water"],["cdu","CANDU","CANDU"]]]},
      hydrores:{set:["Turbina","Turbine",[["francis","Francis","Francis"],["pelton","Pelton","Pelton"]]]},
      ocgt:{set:["Géptípus","Machine type",[["frame","Ipari gép","Industrial"],["aero","Hajtóműből","Aircraft-derived"]]]},
      coal:{set:["Tüzelő","Fuel",[["hard","Kőszén","Hard coal"],["lig","Lignit","Lignite"]]]},
      chp:{set:["Géptípus","Machine type",[["bp","Ellennyomás","Back-pressure"],["ext","Gőzelvétel","Extraction"],["eng","Gázmotor","Gas engines"]]]},
      offshore:{set:["Alap","Foundation",[["fix","Rögzített","Fixed"],["flo","Úszó","Floating"]]]},
      solar:{set:["Tartó","Structure",[["fix","Rögzített","Fixed"],["track","Napkövető","Tracking"]]]},
      csp:{set:["Tükörmező","Mirror field",[["trough","Parabolavályú","Parabolic trough"],["tower","Torony","Tower"]]]},
      hvdc:{set:["Átalakító","Converter",[["vsc","Modulos (VSC)","Modular (VSC)"],["lcc","Tirisztoros (LCC)","Thyristor (LCC)"]]]},
    };
    const states=Object.fromEntries(types.map(([id])=>[id,{view:"spatial",part:defaults[id],animate:true,direction:"discharge",param:50,set:CHOICE[id]?.set[2][0][0],mode:CHOICE[id]?.mode?.[0][0]}]));
    // a cím ?v= része a változatot is megadhatja (pl. ?t=reactors&v=bwr): a rajz és a végigvezetett animáció is azzal nyílik
    const version = outer && new URLSearchParams(location.search).get("v");
    if (version && CHOICE[selected]?.set[2].some((s) => s[0] === version)) { states[selected].set = version; tourStates[selected] = { variant: version }; }
    if (one && one.set) { states[selected].set = one.set; tourStates[selected] = { variant: one.set }; }
    function render() {
      if (gone) return;
      cleanup?.();cleanup=null;
      section.replaceChildren();
      const bar = document.createElement("div");
      bar.className = "gf-eng-bar";
      bar.classList.add("engineering-toolbar");
      // Technológiaváltó: egy-egy gomb típusonként (nem csak a térképre kattintva vagy legördülő listából lehet váltani).
      const tg = document.createElement("span");
      tg.className = "gf-eng-types";
      tg.setAttribute("role", "group");
      tg.setAttribute("aria-label", tr("Technológia", "Technology"));
      for (const [id] of types) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ex-chip";
        b.dataset.tech = id;
        b.textContent = tr(shortLabel[id][0], shortLabel[id][1]);
        b.setAttribute("aria-pressed", String(id === selected));
        b.onclick = () => {
          if (selected === id) return;
          pick(id);
          (outer || section).querySelector('button[data-tech="' + id + '"]').focus({ preventScroll: true });
          host.dispatchEvent(new CustomEvent("gf-tech", { detail: id, bubbles: true }));
        };
        tg.append(b);
      }
      if (outer) { // telefonon a gombsor oldalra görgethető: a kiválasztott gomb mindig középen látszik
        outer.replaceChildren(tg); const on = tg.querySelector('[aria-pressed="true"]');
        if (on && outer.scrollWidth > outer.clientWidth) { const a = on.getBoundingClientRect(), o = outer.getBoundingClientRect(); outer.scrollLeft += a.left + a.width / 2 - o.left - o.width / 2; }
      } else if (!one) bar.append(tg);
      const sw = document.createElement("span");
      sw.className = "gf-eng-view";
      sw.hidden = !one && !hasScene(selected);
      sw.setAttribute("role", "group");
      sw.setAttribute("aria-label", tr("Ábra nézete", "Diagram view"));
      const shown = one ? view : view === "elec" ? (circuit(selected) ? view : hasScene(selected) ? "schematic" : "iso") : hasScene(selected) ? view : "iso";   // ahol nincs villamos rajz, ott a sémarajz látszik
      for (const [id, hu, en] of views) {
        if (one) { /* egy erőműnél mind a négy nézet megvan */ } else if (id === "elec" ? !circuit(selected) : id !== "iso" && !hasScene(selected)) continue;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ex-chip";
        b.dataset.view = id;
        b.textContent = tr(hu, en);
        b.setAttribute("aria-pressed", String(id === shown));
        b.onclick = () => { look(id); const now = section.querySelector('button[data-view="' + id + '"]'); now.focus({ preventScroll: true }); if (one) reveal(now); };
        sw.append(b);
      }
      bar.append(sw);
      section.append(bar);
      const kind = types.find((t) => t[0] === selected), type = one ? [selected, one.name[0], one.name[1], kind[3]] : kind;      // kind: a technológia; a videók címe ez, nem az erőmű neve
      if (one) {
        const say = one.note(shown), p = document.createElement("p"); if (say) { p.className = "hint gf-eng-note"; p.textContent = say; section.append(p); }
        if (!ready[shown]) {
          const w = document.createElement("p"); w.className = "hint gf-eng-wait"; w.setAttribute("role", "status"); w.textContent = tr("A rajz betöltése…", "Loading the drawing…"); section.append(w);
          one.load(shown).then(() => { ready[shown] = true; if (view === shown) refresh(); }, () => { if (!gone && view === shown) { w.className = "nodata"; w.textContent = tr("A rajz most nem tölthető be.", "The drawing cannot be loaded right now."); } });
          return;
        }
      }
      const spatial = document.createElement("div");
      if (shown === "schematic") {
        section.append(spatial);
        window.GFTour.mountOverview(spatial, {scene: TOUR[selected], state: tourStates[selected], label: tr(type[1], type[2]), name: kind.slice(1, 3)});
        return;
      }
      if (shown === "elec") {
        // Villamos egyvonalas rajz: ugyanaz, amelyik az Erőművek oldalon az ilyen típusú erőműveknél látszik (gfplant-el.js)
        section.append(spatial);
        if (one) return one.electric(spatial);
        const C = CIRCUIT[selected], spec = Object.assign({}, circuit(selected), { live: () => "<span>" + tr("<b>Típus szerinti, elvi rajz.</b> Az azonos típusú erőművek rajza egyforma, mert a tényleges villamos kapcsolásukat nem ismerjük. ", "<b>Conceptual drawing by type.</b> Plants of the same type share one drawing, because their actual electrical layout is not known to us. ") +
          (C[1] ? tr(C[1], C[2]) + " " : "") + tr("A mozgás a villamos energia útját mutatja, nem mérés.", "The motion shows the path of electricity; it is not a measurement.") + "</span>" });
        spec.live.localized = true; window.GFPlant.mount(spatial, spec, { plantName: tr(type[1], type[2]), compact: true, name: kind.slice(1, 3) });
        return;
      }
      if (shown === "tour") {
        // Vezetett animáció: lépések, kamera, számolt érték; az állapot (lépés, érték, kivitel) a nézetváltás után is megmarad
        section.append(spatial);
        const t = window.GFTour.mount(spatial, { scene: TOUR[selected], name: kind.slice(1, 3), state: (tourStates[selected] = tourStates[selected] || {}) });
        cleanup = () => t?.destroy();
        return;
      }
      // Térhatású nézet (az eredeti ábrák és az animálható berendezésnézet)
      const state=states[selected];
      const h = document.createElement("h3");
      h.textContent = tr(type[1], type[2]);
      if (selected !== "ccgt" && !one) section.append(h);   // egy erőműnél a név már a rajz fölött áll
      section.append(spatial);
      const options={defaultId:state.part,onSelect:id=>{state.part=id;},animate:state.animate,onAnimationChange:on=>{state.animate=on;}};
      if (selected === "ccgt") {
        const module = window.GFIsoCCGTDetailed || window.GFIsoCCGT;
        const dispose = module?.mount(spatial,options);
        if(typeof dispose==="function")cleanup=dispose;
      } else {
        const animated=state.view==="spatial"&&!!window.GFIsoMotion;
        if(CHOICE[selected])section.insertBefore(choices(state,CHOICE[selected]),spatial);
        window[type[3]]?.mount(spatial,{...options,animated,set:state.set,mode:state.mode});
        if(animated)cleanup=window.GFIsoMotion.attach(spatial.firstElementChild,{...options,tech:selected,set:state.set,battery:selected==="battery",direction:state.direction,onDirectionChange:id=>{state.direction=id;}});
      }
      if(state.view==="spatial")window.GFIsoMotion?.parameter(spatial.firstElementChild,selected,{value:state.param,onChange:v=>{state.param=v;}});
      if (selected === "solar" && window.GFSolarDay) window.GFSolarDay.mount(section);   // a nap menete: animált visszajátszás
    }
    function choices(state, C) {
      const box = document.createElement("div"), extra = C.only?.[state.set];
      box.className = "gf-eng-bar gf-eng-choice";
      const group = (key, label, list) => {
        const g = document.createElement("span");
        g.className = "gf-eng-view";
        g.setAttribute("role", "group");
        g.setAttribute("aria-label", label);
        for (const [id, hu, en] of list) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "ex-chip";
          b.dataset[key] = id;
          b.textContent = tr(hu, en);
          b.setAttribute("aria-pressed", String(state[key] === id));
          b.onclick = () => {
            state[key] = id;
            if (C.mode && !C.mode.concat([C.only?.[state.set] || []]).some((m) => m[0] === state.mode)) state.mode = C.mode[1][0];
            render();
            section.querySelector('button[data-' + key + '="' + id + '"]').focus({ preventScroll: true });
          };
          g.append(b);
        }
        box.append(g);
      };
      group("set", tr(C.set[0], C.set[1]), C.set[2]);
      if (C.mode) group("mode", tr("Üzemmód", "Operating mode"), extra ? C.mode.concat([extra]) : C.mode);
      return box;
    }
    function pick(id) { if (known(id) && id !== selected) { selected = id; render(); } }
    host.gfPick = pick;
    // nézetváltás; a technológiaoldal címében a villamos rajz megmarad (?nezet=villamos), így hivatkozni is lehet rá
    function look(id) {
      view = id;
      if (one) one.onView(id);
      if (outer) { const u = new URL(location.href); if (id === "elec") u.searchParams.set("nezet", "villamos"); else u.searchParams.delete("nezet"); history.replaceState(history.state, "", u); }
      render();
    }
    // egy erőmű rajzánál: ha a nézetgombok a képernyő közepén vagy lejjebb vannak, a menü alá gördülnek, hogy a választott rajz azonnal látsszon
    function reveal(b) {
      const y = b.getBoundingClientRect().top; if (y < innerHeight * .3) return;
      const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bar-h")) || 64;
      window.scrollBy({ top: y - bar - 12, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
    host.gfView = look;
    // újrarajzolás úgy, hogy a nézetgombon álló fókusz megmaradjon
    function refresh() { const at = section.contains(document.activeElement) && document.activeElement.dataset.view; render(); if (at) section.querySelector('button[data-view="' + at + '"]')?.focus({ preventScroll: true }); }
    function onLanguage() {
      if (gone || !section.isConnected) { cleanup?.();return document.removeEventListener("gf-language", onLanguage); }
      render();

    }
    document.addEventListener("gf-language", onLanguage);
    render();
    return { look, destroy() { gone = true; cleanup?.(); cleanup = null; document.removeEventListener("gf-language", onLanguage); section.remove(); } };
  }
  window.GFEngineering = { mount, circuit };
  // Az Erőművek fejezetben a data-gf-engineering jelölésű elembe magától beépül (adatbetöltéstől függetlenül, a rajzok elviek).
  function auto() { document.querySelectorAll("[data-gf-engineering]").forEach((h) => mount(h)); }
  if (typeof document !== "undefined" && typeof document.querySelectorAll === "function") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auto); else auto();
  }
})();
