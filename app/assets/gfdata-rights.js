/* Data reuse planning register; no automatic clearance or data collection. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GFDataRights = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";
  const esc = x => String(x).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const labels = {
    listed: ["Feltételesen listázott", "Conditionally listed"],
    pending: ["Külön engedély tisztázandó", "Separate permission to clarify"],
    review: ["Forrás / hatály ellenőrzendő", "Source / scope to check"],
    excluded: ["Kizárt az ingyenes listából", "Excluded from the free list"]
  };
  function html(d, zone, en) {
    const i = en ? 1 : 0, l = en ? "en" : "hu", t = (h,e) => en ? e : h;
    const candidate = d.provider_candidates[d.zones[zone].country] || "—";
    const source = d.sources.entsoe_tp, fg = d.sources.fingrid_open_data;
    const option = (id, z) => '<option value="' + esc(id) + '"' + (zone === id ? ' selected' : '') + '>' + esc(z[l]) + ' (' + esc(id) + ')</option>';
    const link = (url, name) => '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(name) + '</a>';
    let out = '<div class="rights-intro"><p>' + t(
      "A nyilvántartás az újrafelhasználási feltételek áttekintése, nem automatikus közzétételi engedély. A listázott tételeknél is az adott szolgáltató, pontos adatsor, terület, forrás és licenc ellenőrzése szükséges. A lefedettség nem felhasználási jog.",
      "This register is an overview of reuse conditions, not automatic publication clearance. Even listed items require verification of the provider, exact series, area, source and licence. Coverage does not establish reuse rights.") + '</p><p class="hint">' +
      t("Felülvizsgálat: ", "Reviewed: ") + esc(d.reviewed_on) + ' · ' + link(source.terms, t("ENTSO-E feltételek", "ENTSO-E terms")) + ' · ' +
      link(source.list, t("Ingyenesen újrafelhasználható tételek listája", "List of freely reusable items")) + ' · ' +
      link(fg.terms, "Fingrid Open Data") + '</p></div>';
    out += '<label for="rights-zone">' + t("Ország / ajánlattételi zóna", "Country / bidding zone") +
      '</label> <select id="rights-zone">' + Object.entries(d.zones).sort((a,b) => a[1][l].localeCompare(b[1][l], l)).map(([id,z]) => option(id,z)).join("") + '</select>';
    out += '<p class="hint">' + t("Lehetséges illetékes szereplő (nem igazolt adatszolgáltató): ", "Potential contact (not a verified data provider): ") + esc(candidate) +
      (zone === "FI" ? t(" · Másnapi árak: Nord Pool / EPEX SPOT, külön tisztázandó.", " · Day-ahead prices: Nord Pool / EPEX SPOT, separate clarification required.") : "") + '</p>';
    out += '<div class="rights-scroll"><table><caption>' + t("ENTSO-E / egyéb források – tájékoztató kategóriák", "ENTSO-E / other sources – indicative categories") +
      '</caption><thead><tr><th scope="col">' + t("Adatkategória", "Data category") + '</th><th scope="col">' + t("Hatály / cikk", "Scope / article") +
      '</th><th scope="col">' + t("Újrafelhasználás állapota", "Reuse status") + '</th></tr></thead><tbody>';
    Object.entries(d.categories).forEach(([id,c]) => {
      const s = d.matrix[zone][id];
      out += '<tr><th scope="row">' + esc(c[l]) + '</th><td>' + esc(c.article) +
        (c.scope === "border" ? '<small>' + t("Mindkét határvéget és az összekötő szolgáltatóját ellenőrizni kell.", "Check both border ends and the interconnector provider.") + '</small>' : '') +
        (c.list_items.length ? '<small>' + t("Lista: ", "List: ") + esc(c.list_items.join(", ")) + '</small>' : '') +
        '</td><td><span class="rights-state rights-' + esc(s) + '">' + esc(labels[s][i]) + '</span></td></tr>';
    });
    out += '</tbody></table></div><p class="hint">' + t(
      "Kivételek: Moldova és Türkiye adatai; Ukrajna és BritNed egyes tételei (24, 26, 29, 30, 32–35); IFA és Nemo Link adatai. A táblázat nem helyettesíti a pontos tétel- és összekötő-ellenőrzést.",
      "Exceptions: Moldova and Türkiye data; selected Ukraine and BritNed items (24, 26, 29, 30, 32–35); IFA and Nemo Link data. The table cannot replace checks of exact items and interconnectors.") + '</p>';
    if (zone === "FI" || zone === "NORD") {
      const datasets = Object.entries(d.fingrid_datasets).filter(([id,x]) => x.zone === zone);
      out += '<h3>' + t("Közvetlen Fingrid Open Data – CC BY 4.0", "Direct Fingrid Open Data – CC BY 4.0") + '</h3><p>' +
        t("Ezek a közvetlenül elérhető adatsorok külön forrást jelentenek. Forrásmegjelölés, licenchivatkozás, változtatások jelzése és meglévő közlemények megőrzése szükséges. Az ENTSO-E útvonalat ez nem igazolja.", 
          "These directly available datasets constitute a separate source. Attribution, licence link, indication of changes and retention of existing notices are required. This does not clear the ENTSO-E route.") +
        ' ' + link(fg.license, "CC BY 4.0") + '</p><ul>' + datasets.map(([id,x]) => '<li>' +
        link(fg.dataset_base + id, d.categories[x.category][l] + " – " + id +
          (x.series ? " (" + (x.series === "nuclear" ? t("atomenergia","nuclear") : t("vízenergia","hydro")) + ")" : "")) + '</li>').join("") + '</ul>';
    }
    return out;
  }
  function mount(box) {
    let d, zone = "HU";
    const en = () => root.GFI18n ? root.GFI18n.language === "en" : document.documentElement.lang === "en";
    box.setAttribute("data-i18n-ignore", "");
    box.setAttribute("data-gf-i18n-ignore", "");
    const draw = () => {
      if (!d) return;
      const focus = document.activeElement && document.activeElement.id === "rights-zone";
      box.innerHTML = html(d, zone, en());
      if (focus) box.querySelector("#rights-zone").focus({preventScroll:true});
    };
    box.addEventListener("change", e => {
      if (e.target.id === "rights-zone" && d && Object.hasOwn(d.zones,e.target.value)) { zone = e.target.value; draw(); }
    });
    document.addEventListener("gf-language", draw);
    // Resolve against this static script rather than the live-data API base.
    const script = Array.from(document.scripts).find(s => /\/gfdata-rights\.js(?:\?|$)/.test(s.src));
    const url = script && new URL("gfdata-rights.json", script.src);
    return Promise.resolve().then(() => {
      if (!url) throw Error("missing static asset");
      return root.fetch(url).then(r => { if (!r.ok) throw Error("missing register"); return r.json(); });
    }).then(data => { d = data; draw(); }).catch(() => {
      const say = () => { box.textContent = en() ? "The reuse register is unavailable." : "Az adatjogosultsági nyilvántartás nem érhető el."; };
      say(); document.addEventListener("gf-language", say);
    });
  }
  return {html, mount};
});
