(function () {
  "use strict";
  const tr = (a, b) => (window.GFI18n?.language === "en" ? b : a);
  const ns = "http://www.w3.org/2000/svg";
  // Every technology has two views: the schematic (detailed GFPlant scenes; the substation uses assets/gfblock.js) and the axonometric,
  // clickable one (assets/gfiso-*.js) with its optional animated equipment view. The axonometric substation also keeps its single-line diagram.
  const types = [
    ["ccgt", "Kombinált ciklusú gázturbinás erőmű", "Combined-cycle gas turbine power plant", "GFIsoCCGT"],
    ["nuclear", "Nyomottvizes atomerőmű", "Pressurised water reactor", "GFIsoPWR"],
    ["hydro", "Vízerőmű", "Hydropower plant", "GFIsoHydro"],
    ["wind", "Szélerőmű", "Wind turbine", "GFIsoWind"],
    ["solar", "Naperőmű", "Solar power plant", "GFIsoSolar"],
    ["sub", "Alállomás", "Substation", "GFIsoSubstation"],
    ["battery", "Akkumulátoros tároló", "Battery storage", "GFIsoBESS"],
  ];
  // Rövid gombfeliratok a típusváltó gombsorhoz (a hosszú név a rajz címe marad).
  const shortLabel = {
    ccgt: ["Gázerőmű", "Gas plant"], nuclear: ["Atomerőmű", "Nuclear"], hydro: ["Vízerőmű", "Hydro"], wind: ["Szélerőmű", "Wind"],
    solar: ["Naperőmű", "Solar"], sub: ["Alállomás", "Substation"], battery: ["Tároló", "Storage"],
  };
  function singleLine() {
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 640 300");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", tr("Alállomás egyvonalas rajza", "Substation single-line diagram"));
    svg.style.cssText = "width:100%;height:auto;max-height:360px;color:inherit";
    svg.classList.add("gfiso-one-line");
    const el = (tag, attrs, txt) => {
      const e = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      if (txt) e.textContent = txt;
      svg.append(e);
      return e;
    };
    const line = (d) => el("path", { d, fill: "none", stroke: "currentColor", "stroke-width": 2 });
    const label = (x, y, t) => el("text", { x, y, fill: "currentColor", "font-size": 12, "text-anchor": "middle" }, t);
    line("M80 30H560M320 30V65M320 85V110M320 140V165M320 205V235M80 235H560");
    el("rect", { x: 310, y: 65, width: 20, height: 20, fill: "none", stroke: "currentColor" });
    line("M320 110L335 130");
    for (const y of [110,140]) el("circle",{cx:320,cy:y,r:3,fill:"currentColor"});
    for (const y of [177, 193])
      el("circle", { cx: 320, cy: y, r: 12, fill: "none", stroke: "currentColor", "stroke-width": 2 });
    label(320, 18, tr("Nagyfeszültségű gyűjtősín", "High-voltage busbar"));
    label(430, 79, tr("Megszakító", "Circuit breaker"));
    label(430, 130, tr("Szakaszoló", "Disconnector"));
    label(430, 190, tr("Transzformátor", "Transformer"));
    label(320, 255, tr("Kisebb feszültségű gyűjtősín", "Lower-voltage busbar"));
    label(
      320,
      283,
      tr("Elvi jelképek – nem valós kapcsolási állapot", "Conceptual symbols – not actual switching state"),
    );
    const scroll = document.createElement("div");
    scroll.className = "engineering-scroll";
    scroll.tabIndex = 0;
    scroll.setAttribute("aria-label", tr("Görgethető műszaki ábra", "Scrollable technical diagram"));
    scroll.append(svg);
    return scroll;
  }
  function mount(host) {
    if (!host || host.querySelector(".gf-engineering")) return;
    const section = document.createElement("section");
    section.className = "gf-engineering";
    host.append(section);
    let selected = "ccgt", cleanup = null, blockScene = null;
    // Séma nézet: a részletes, animált jelenetek (gfplant-scenes*.js); az alállomásnak az egyvonalas rajz (gfblock.js) a sémája.
    const SCENE = { ccgt: "ccgt", nuclear: "nuclear", hydro: "hydro", wind: "wind", solar: "solar", battery: "storage" };
    // Vezetett animáció: a GFTour jelenetei (assets/gftour.js); csak ott jelenik meg a gomb, ahol a technológiához már van jelenet.
    const TOUR = { ccgt: "ccgt", nuclear: "nuclear", hydro: "hydro", wind: "wind", solar: "solar", sub: "substation", battery: "battery" };
    const hasTour = (id) => !!(TOUR[id] && window.GFTour?.has?.(TOUR[id]));
    const tourStates = {};
    const KEY = "gf-eng-view";
    let view = "iso";
    try { const v = localStorage.getItem(KEY); view = v === "block" || v === "tour" ? v : "iso"; } catch (e) { /* nincs tár: marad a térhatású */ }
    const views = [
      ["block", "Séma", "Schematic"],
      ["iso", "3D térhatású", "3D axonometric"],
      ["tour", "Vezetett animáció", "Guided animation"],
    ];
    // Térhatású nézet: technológiánkénti állapot (kijelölt elem, animáció, kisütés/töltés), a CCGT alapja a folyamatábra.
    const defaults={ccgt:"2",nuclear:"1",hydro:"3",wind:"2",solar:"1",sub:"5",battery:"1"};
    const states=Object.fromEntries(types.map(([id])=>[id,{view:id==="ccgt"?"flow":"original",part:defaults[id],animate:false,direction:"discharge",param:50}]));
    function render() {
      cleanup?.();cleanup=null;
      blockScene = null;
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
          selected = id;
          render();
          section.querySelector('button[data-tech="' + id + '"]').focus({ preventScroll: true });
        };
        tg.append(b);
      }
      bar.append(tg);
      const sw = document.createElement("span");
      sw.className = "gf-eng-view";
      sw.setAttribute("role", "group");
      sw.setAttribute("aria-label", tr("Ábra nézete", "Diagram view"));
      const shown = view === "tour" && !hasTour(selected) ? "iso" : view;
      for (const [id, hu, en] of views) {
        if (id === "tour" && !hasTour(selected)) continue;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ex-chip";
        b.dataset.view = id;
        b.textContent = tr(hu, en);
        b.setAttribute("aria-pressed", String(id === shown));
        b.onclick = () => {
          view = id;
          try { localStorage.setItem(KEY, id); } catch (e) { /* csak a munkamenetre érvényes */ }
          render();
          section.querySelector('button[data-view="' + id + '"]').focus({ preventScroll: true });
        };
        sw.append(b);
      }
      bar.append(sw);
      section.append(bar);
      const type = types.find((t) => t[0] === selected);
      const scene = SCENE[selected];
      const detailed = view === "block" && scene && window.GFPlant && window.GFPlantScenes?.[scene];
      const spatial = document.createElement("div");
      if (shown === "tour") {
        // Vezetett animáció: lépések, kamera, számolt érték; az állapot (lépés, érték, kivitel) a nézetváltás után is megmarad
        section.append(spatial);
        const t = window.GFTour.mount(spatial, { scene: TOUR[selected], state: (tourStates[selected] = tourStates[selected] || {}) });
        cleanup = () => t?.destroy();
        return;
      }
      if (view === "block") {
        // Séma: a részletes jelenet saját címet visel
        if (!detailed) {
          const h = document.createElement("h3");
          h.textContent = tr(type[1], type[2]);
          section.append(h);
        }
        section.append(spatial);
        if (detailed) blockScene = window.GFPlant.mount(spatial, window.GFPlantScenes[scene]);
        else if (window.GFBlock) window.GFBlock.mount(spatial, selected);
        else window[type[3]]?.mount(spatial);
        if (selected === "solar" && window.GFSolarDay) window.GFSolarDay.mount(section);
        return;
      }
      // Térhatású nézet (az eredeti ábrák és az animálható berendezésnézet)
      const state=states[selected];
      const h = document.createElement("h3");
      h.textContent = tr(type[1], type[2]);
      if (selected !== "ccgt") section.append(h);
      if (selected === "ccgt" ? window.GFIsoCCGTFlow : window.GFIsoMotion) {
        const modes = document.createElement("div");
        modes.className = "engineering-modes";
        modes.setAttribute("role", "group");
        modes.setAttribute("aria-label", tr("Műszaki nézet", "Technical view"));
        const basic=selected==="ccgt"?["flow","Folyamatábra","Flow diagram"]:["original","Eredeti műszaki ábra","Original technical view"];
        for (const [id, hu, en] of [basic,["spatial","Animálható berendezésnézet","Animatable equipment view"]]) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.dataset.engView = id;
          btn.setAttribute("aria-pressed", String(state.view === id));
          btn.textContent = tr(hu,en);
          btn.onclick = () => {
            if (state.view === id) return;
            state.view = id;
            render();
            section.querySelector('[data-eng-view="'+id+'"]').focus({preventScroll:true});
          };
          modes.append(btn);
        }
        bar.append(modes);
      }
      section.append(spatial);
      const options={defaultId:state.part,onSelect:id=>{state.part=id;},animate:state.animate,onAnimationChange:on=>{state.animate=on;}};
      if (selected === "ccgt") {
        const module = state.view === "flow" && window.GFIsoCCGTFlow ? window.GFIsoCCGTFlow : (window.GFIsoCCGTDetailed || window.GFIsoCCGT);
        const dispose = module?.mount(spatial,options);
        if(typeof dispose==="function")cleanup=dispose;
      } else {
        const animated=state.view==="spatial"&&!!window.GFIsoMotion;
        window[type[3]]?.mount(spatial,{...options,animated});
        if(animated)cleanup=window.GFIsoMotion.attach(spatial.firstElementChild,{...options,tech:selected,battery:selected==="battery",direction:state.direction,onDirectionChange:id=>{state.direction=id;}});
      }
      if(state.view==="spatial")window.GFIsoMotion?.parameter(spatial.firstElementChild,selected,{value:state.param,onChange:v=>{state.param=v;}});
      if (selected === "sub") section.append(singleLine());
    }
    function onLanguage() {
      if (!section.isConnected) { cleanup?.();return document.removeEventListener("gf-language", onLanguage); }
      // The detailed schematic owns its view/slider/selection state. Do not
      // remount it (or the solar-day replay) solely to change toolbar labels.
      if (blockScene) {
        const bar = section.querySelector(".gf-eng-bar");
        const tg = bar.querySelector(".gf-eng-types");
        tg.setAttribute("aria-label", tr("Technológia", "Technology"));
        for (const [id] of types) {
          const b = tg.querySelector('[data-tech="' + id + '"]');
          if (b) b.textContent = tr(shortLabel[id][0], shortLabel[id][1]);
        }
        const sw = bar.querySelector(".gf-eng-view");
        sw.setAttribute("aria-label", tr("Ábra nézete", "Diagram view"));
        for (const [id, hu, en] of views) {
          const b = sw.querySelector('[data-view="' + id + '"]');
          if (b) b.textContent = tr(hu, en);
        }
        blockScene.refreshLanguage();
      } else render();
    }
    document.addEventListener("gf-language", onLanguage);
    render();
  }
  window.GFEngineering = { mount };
  // Az Erőművek fejezetben a data-gf-engineering jelölésű elembe magától beépül (adatbetöltéstől függetlenül, a rajzok elviek).
  function auto() { document.querySelectorAll("[data-gf-engineering]").forEach(mount); }
  if (typeof document !== "undefined" && typeof document.querySelectorAll === "function") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auto); else auto();
  }
})();
