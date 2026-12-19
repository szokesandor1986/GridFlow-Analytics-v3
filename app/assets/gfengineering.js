(function () {
  "use strict";
  const tr = (a, b) => (window.GFI18n?.language === "en" ? b : a);
  const ns = "http://www.w3.org/2000/svg";
  // 10/K.4: every technology shows only animated views: the axonometric (3D) equipment view (assets/gfiso-*.js, animation on) and, where a
  // scene exists, the guided animation (assets/gftour.js). The static schematic and the static 3D drawing were removed by owner decision.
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
  function mount(host) {
    if (!host || host.querySelector(".gf-engineering")) return;
    const section = document.createElement("section");
    section.className = "gf-engineering";
    host.append(section);
    let selected = "ccgt", cleanup = null;
    // Vezetett animáció: a GFTour jelenetei (assets/gftour.js); csak ott jelenik meg a gomb, ahol a technológiához már van jelenet.
    const TOUR = { ccgt: "ccgt", nuclear: "nuclear", hydro: "hydro", wind: "wind", solar: "solar", sub: "substation", battery: "battery" };
    const hasTour = (id) => !!(TOUR[id] && window.GFTour?.has?.(TOUR[id]));
    const tourStates = {};
    // 10/K.4 (tulajdonosi döntés): nincs álló séma és nincs álló 3D kép; csak az animált nézetek maradnak:
    // a térhatású (3D) berendezésnézet mozgó animációval, és ahol van jelenet, a vezetett animáció.
    let view = "iso";
    const views = [
      ["iso", "3D animáció", "3D animation"],
      ["tour", "Vezetett animáció", "Guided animation"],
    ];
    // Térhatású nézet: technológiánkénti állapot (kijelölt elem, animáció, kisütés/töltés), a CCGT alapja a folyamatábra.
    const defaults={ccgt:"2",nuclear:"1",hydro:"3",wind:"2",solar:"1",sub:"5",battery:"1"};
    const states=Object.fromEntries(types.map(([id])=>[id,{view:"spatial",part:defaults[id],animate:true,direction:"discharge",param:50}]));
    function render() {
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
          selected = id;
          render();
          section.querySelector('button[data-tech="' + id + '"]').focus({ preventScroll: true });
        };
        tg.append(b);
      }
      bar.append(tg);
      const sw = document.createElement("span");
      sw.className = "gf-eng-view";
      sw.hidden = !hasTour(selected);       // egyetlen animált nézetnél nincs mit választani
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
          render();
          section.querySelector('button[data-view="' + id + '"]').focus({ preventScroll: true });
        };
        sw.append(b);
      }
      bar.append(sw);
      section.append(bar);
      const type = types.find((t) => t[0] === selected);
      const spatial = document.createElement("div");
      if (shown === "tour") {
        // Vezetett animáció: lépések, kamera, számolt érték; az állapot (lépés, érték, kivitel) a nézetváltás után is megmarad
        section.append(spatial);
        const t = window.GFTour.mount(spatial, { scene: TOUR[selected], state: (tourStates[selected] = tourStates[selected] || {}) });
        cleanup = () => t?.destroy();
        return;
      }
      // Térhatású nézet (az eredeti ábrák és az animálható berendezésnézet)
      const state=states[selected];
      const h = document.createElement("h3");
      h.textContent = tr(type[1], type[2]);
      if (selected !== "ccgt") section.append(h);
      section.append(spatial);
      const options={defaultId:state.part,onSelect:id=>{state.part=id;},animate:state.animate,onAnimationChange:on=>{state.animate=on;}};
      if (selected === "ccgt") {
        const module = window.GFIsoCCGTDetailed || window.GFIsoCCGT;
        const dispose = module?.mount(spatial,options);
        if(typeof dispose==="function")cleanup=dispose;
      } else {
        const animated=state.view==="spatial"&&!!window.GFIsoMotion;
        window[type[3]]?.mount(spatial,{...options,animated});
        if(animated)cleanup=window.GFIsoMotion.attach(spatial.firstElementChild,{...options,tech:selected,battery:selected==="battery",direction:state.direction,onDirectionChange:id=>{state.direction=id;}});
      }
      if(state.view==="spatial")window.GFIsoMotion?.parameter(spatial.firstElementChild,selected,{value:state.param,onChange:v=>{state.param=v;}});
      if (selected === "solar" && window.GFSolarDay) window.GFSolarDay.mount(section);   // a nap menete: animált visszajátszás
    }
    function onLanguage() {
      if (!section.isConnected) { cleanup?.();return document.removeEventListener("gf-language", onLanguage); }
      render();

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
