(function () {
  "use strict";
  const tr = (a, b) => (window.GFI18n?.language === "en" ? b : a);
  const ns = "http://www.w3.org/2000/svg";
  // Every technology has two views: the axonometric, clickable one (assets/gfiso-*.js) and the schematic with animated energy flow
  // and step-by-step explanation (assets/gfblock.js). The substation's schematic view is its single-line diagram.
  const types = [
    ["ccgt", "Kombinált ciklusú gázturbinás erőmű", "Combined-cycle gas turbine power plant", "GFIsoCCGT"],
    ["nuclear", "Nyomottvizes atomerőmű", "Pressurised water reactor", "GFIsoPWR"],
    ["hydro", "Vízerőmű", "Hydropower plant", "GFIsoHydro"],
    ["wind", "Szélerőmű", "Wind turbine", "GFIsoWind"],
    ["solar", "Naperőmű", "Solar power plant", "GFIsoSolar"],
    ["sub", "Alállomás", "Substation", "GFIsoSubstation"],
    ["battery", "Akkumulátoros tároló", "Battery storage", "GFIsoBESS"],
  ];
  function mount(host) {
    if (!host || host.querySelector(".gf-engineering")) return;
    const section = document.createElement("section");
    section.className = "gf-engineering";
    host.append(section);
    let selected = "ccgt";
    // A részletes, animált sémák (gfplant-scenes*.js); az alállomásnak az egyvonalas rajz (gfblock.js) a sémája.
    const SCENE = { ccgt: "ccgt", nuclear: "nuclear", hydro: "hydro", wind: "wind", solar: "solar", battery: "storage" };
    const KEY = "gf-eng-view";
    let view = "iso";
    try { view = localStorage.getItem(KEY) === "block" ? "block" : "iso"; } catch (e) { /* nincs tár: marad a térhatású */ }
    const views = [
      ["block", "Séma", "Schematic"],
      ["iso", "Térhatású", "Axonometric"],
    ];
    function render() {
      section.replaceChildren();
      const bar = document.createElement("div");
      bar.className = "gf-eng-bar";
      const select = document.createElement("select");
      select.setAttribute("aria-label", tr("Technológia", "Technology"));
      for (const [id, hu, en] of types) select.add(new Option(tr(hu, en), id));
      select.value = selected;
      select.onchange = () => {
        selected = select.value;
        render();
        section.querySelector("select").focus({ preventScroll: true });
      };
      bar.append(select);
      const sw = document.createElement("span");
      sw.className = "gf-eng-view";
      sw.setAttribute("role", "group");
      sw.setAttribute("aria-label", tr("Ábra nézete", "Diagram view"));
      for (const [id, hu, en] of views) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ex-chip";
        b.dataset.view = id;
        b.textContent = tr(hu, en);
        b.setAttribute("aria-pressed", String(id === view));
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
      if (!detailed) { // a részletes séma saját címet visel
        const h = document.createElement("h3");
        h.textContent = tr(type[1], type[2]);
        section.append(h);
      }
      const spatial = document.createElement("div");
      section.append(spatial);
      if (detailed) window.GFPlant.mount(spatial, window.GFPlantScenes[scene]);
      else if (view === "block" && window.GFBlock) window.GFBlock.mount(spatial, selected);
      else window[type[3]]?.mount(spatial);
    }
    function onLanguage() {
      if (!section.isConnected) return document.removeEventListener("gf-language", onLanguage);
      render();
    }
    document.addEventListener("gf-language", onLanguage);
    render();
  }
  window.GFEngineering = { mount };
})();
