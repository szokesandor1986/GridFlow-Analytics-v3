/* EuroPhase – egyenáramú (HVDC) összeköttetések Európában (E18): a két végpont közötti, 300 MW-os és nagyobb, üzemelő összeköttetések, amelyek országhatárt
   vagy tengert kereszteznek. Nem szerepelnek: a tengeri szélparkok csatlakozásai és a vezeték nélküli („back-to-back”) átalakítók.
   Forrás: PyPSA-Eur (CC BY 4.0) listái, az újabbaknál az üzemeltetők közlései; tételesen: docs/40-technologia-adatok.md. A pontok helye az átalakítóállomás.
   Csak adat és tiszta számolás, felület nélkül. Teszt: tests/test_gfhvdc.js. Global: GFHvdc. */
(function (root, factory) {
  const api = factory(); if (typeof module === "object" && module.exports) module.exports = api; else root.GFHvdc = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  // azonosító, név, végpontok [ország, szélesség, hosszúság], MW, kV, hossz km, az első üzembe helyezés éve, átalakító
  const LINKS = [
    ["western", "Western HVDC Link", ["GB", 55.72, -4.89], ["GB", 53.23, -3.03], 2200, 600, 422, 2017, "lcc"],
    ["ifa", "IFA (Cross-Channel)", ["GB", 51.11, 0.98], ["FR", 50.9, 1.78], 2000, 270, 73, 1986, "lcc"],
    ["inelfe", "INELFE", ["FR", 42.73, 2.8], ["ES", 42.23, 2.94], 2000, 320, 64, 2015, "vsc"],
    ["skagerrak", "Skagerrak 1–4", ["DK", 56.48, 9.57], ["NO", 58.26, 7.9], 1700, 500, 244, 1976, "mix"],
    ["nordlink", "NordLink", ["NO", 58.67, 6.75], ["DE", 53.92, 9.34], 1400, 525, 623, 2020, "vsc"],
    ["nsl", "North Sea Link", ["NO", 59.52, 6.64], ["GB", 55.13, -1.51], 1400, 515, 720, 2021, "vsc"],
    ["viking", "Viking Link", ["DK", 55.51, 9.18], ["GB", 52.94, -0.2], 1400, 525, 765, 2023, "vsc"],
    ["savoy", "Savoie–Piemont", ["FR", 45.47, 6.05], ["IT", 44.99, 7.47], 1200, 320, 190, 2022, "vsc"],
    ["caithness", "Caithness–Moray", ["GB", 58.47, -3.47], ["GB", 57.55, -2.93], 1200, 320, 160, 2018, "vsc"],
    ["fennoskan", "Fenno-Skan 1–2", ["FI", 61.15, 21.63], ["SE", 60.42, 17.06], 1200, 500, 303, 1989, "lcc"],
    ["britned", "BritNed", ["GB", 51.44, 0.72], ["NL", 51.96, 4.02], 1000, 450, 260, 2011, "lcc"],
    ["sapei", "SAPEI", ["IT", 41.43, 12.81], ["IT", 40.84, 8.31], 1000, 500, 435, 2011, "lcc"],
    ["nemo", "Nemo Link", ["GB", 51.3, 1.32], ["BE", 51.25, 3.23], 1000, 400, 140, 2019, "vsc"],
    ["alegro", "ALEGrO", ["BE", 50.76, 5.68], ["DE", 50.87, 6.47], 1000, 320, 90, 2020, "vsc"],
    ["ifa2", "IFA2", ["FR", 49.08, -0.17], ["GB", 50.84, -1.28], 1000, 320, 204, 2021, "vsc"],
    ["eleclink", "ElecLink", ["GB", 51.11, 0.98], ["FR", 50.9, 1.78], 1000, 320, 72, 2022, "vsc"],
    ["crete", "Attica–Crete", ["GR", 38.02, 23.6], ["GR", 35.36, 24.94], 1000, 500, null, 2025, "vsc"],
    ["kontiskan", "Konti-Skan 1–2", ["DK", 57.06, 10.09], ["SE", 57.61, 12.11], 715, 285, 149, 1965, "lcc"],
    ["norned", "NorNed", ["NO", 58.28, 6.87], ["NL", 53.43, 6.87], 700, 450, 580, 2008, "lcc"],
    ["nordbalt", "NordBalt", ["SE", 56.77, 15.85], ["LT", 55.68, 21.26], 700, 300, 450, 2015, "vsc"],
    ["cobra", "COBRAcable", ["DK", 55.52, 8.72], ["NL", 53.44, 6.84], 700, 320, 325, 2019, "vsc"],
    ["estlink2", "Estlink 2", ["FI", 60.38, 25.37], ["EE", 59.37, 27.07], 650, 450, 171, 2014, "lcc"],
    ["baltic", "Baltic Cable", ["SE", 55.5, 13.15], ["DE", 53.9, 10.8], 600, 450, 262, 1994, "lcc"],
    ["kontek", "Kontek", ["DK", 55.45, 12.01], ["DE", 54.1, 12.22], 600, 400, 170, 1996, "lcc"],
    ["swepol", "SwePol", ["SE", 56.15, 14.84], ["PL", 54.5, 16.89], 600, 450, 245, 2000, "lcc"],
    ["storebaelt", "Storebælt", ["DK", 55.37, 10.51], ["DK", 55.53, 11.32], 600, 400, 56, 2010, "lcc"],
    ["monita", "MON.ITA", ["IT", 42.39, 14.12], ["ME", 42.32, 18.79], 600, 500, 445, 2019, "lcc"],
    ["shetland", "Shetland HVDC", ["GB", 60.27, -1.29], ["GB", 58.47, -3.05], 600, 320, 260, 2024, "vsc"],
    ["grita", "GRITA", ["GR", 39.18, 20.96], ["IT", 40.16, 18.13], 500, 400, 310, 2001, "lcc"],
    ["moyle", "Moyle", ["GB", 55.07, -4.98], ["GB", 54.84, -5.77], 500, 250, 64, 2001, "lcc"],
    ["ewic", "East–West Interconnector", ["IE", 53.47, -6.57], ["GB", 53.23, -3.07], 500, 200, 261, 2012, "vsc"],
    ["greenlink", "Greenlink", ["IE", 52.26, -6.99], ["GB", 51.69, -4.99], 500, 320, 200, 2025, "vsc"],
    ["cometa", "Cometa", ["ES", 39.64, -0.24], ["ES", 39.53, 2.51], 400, 250, 247, 2011, "lcc"],
    ["estlink1", "Estlink 1", ["FI", 60.2, 24.55], ["EE", 59.38, 24.56], 350, 150, 105, 2006, "vsc"],
    ["sacoi", "SACOI 2", ["IT", 43.05, 10.7], ["IT", 40.66, 8.68], 300, 200, 422, 1992, "lcc"],
  ].map((r) => ({ id: r[0], n: r[1], a: r[2], b: r[3], mw: r[4], kv: r[5], km: r[6], y: r[7], type: r[8] }));
  const byId = (id) => LINKS.find((x) => x.id === id) || null;
  /* Határok, amelyeket csak egyenáramú összeköttetés keresztez: itt a mért határáramlás maga a kábelek átvitele. Ahol váltakozó áramú vezeték is van
     (pl. Dánia–Németország, Franciaország–Spanyolország), ott a kettő nem választható szét, ezért kimarad. */
  const BORDERS = [["GB", "FR", ["ifa", "ifa2", "eleclink"]], ["GB", "IE", ["ewic", "greenlink", "moyle"]], ["GB", "NO", ["nsl"]], ["GB", "DK", ["viking"]], ["GB", "NL", ["britned"]], ["GB", "BE", ["nemo"]], ["DK", "NO", ["skagerrak"]], ["DK", "NL", ["cobra"]],
    ["NO", "DE_LU", ["nordlink"]], ["NO", "NL", ["norned"]], ["SE", "DE_LU", ["baltic"]], ["SE", "PL", ["swepol"]], ["SE", "LT", ["nordbalt"]], ["FI", "EE", ["estlink1", "estlink2"]]];
  const cap = (ids) => ids.reduce((s, id) => s + byId(id).mw, 0);

  /** Egy óra mért átvitele határonként. rows: ahol folyt energia; idle: ahol legfeljebb 5 MW (az átalakító saját fogyasztása); none: nincs adat. */
  function at(m, i) {
    const rows = [], idle = [], none = [];
    BORDERS.forEach((q) => {
      const f = ((m && m.flows) || []).find((p) => (p.a === q[0] && p.b === q[1]) || (p.a === q[1] && p.b === q[0])), v = f ? f.mw[i] : null, o = { a: q[0], b: q[1], ids: q[2], cap: cap(q[2]) };
      if (v == null || !Number.isFinite(v)) none.push(o);
      else if (Math.abs(v) <= 5) idle.push(o);
      else { const fwd = v > 0; rows.push(Object.assign(o, { from: fwd ? f.a : f.b, to: fwd ? f.b : f.a, mw: Math.abs(v) })); }
    });
    return { i, rows: rows.sort((x, y) => y.mw - x.mw), idle, none, total: rows.reduce((s, x) => s + x.mw, 0) };
  }
  /** Az utolsó hat óra közül az, amelyről a legtöbb határ adata megvan; azonos számnál a frissebb. */
  function now(m) {
    let best = null; if (!m || m.now == null || m.now < 0) return null;
    for (let i = m.now; i >= Math.max(0, m.now - 5); i--) { const r = at(m, i); if (!best || r.none.length < best.none.length) best = r; }
    return best && best.none.length < BORDERS.length ? best : null;
  }
  /** Térképelemek: a vonal két vége és a felezőpontja a térkép koordinátáiban. */
  const same = (x, y) => [1, 2].every((i) => x.a[i] === y.a[i] && x.b[i] === y.b[i]), twin = (x) => { const g = LINKS.filter((y) => same(x, y)); return g.length < 2 ? 0 : g.indexOf(x) - (g.length - 1) / 2; };   // azonos végpontú párok egymás mellett
  const items = (project) => LINKS.map((x) => { const p = project(x.a[1], x.a[2]), q = project(x.b[1], x.b[2]); return Object.assign({}, x, { ends: [p, q], at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], k: "l", s: "", dash: x.type === "lcc", off: twin(x) }); }).sort((a, b) => b.mw - a.mw || a.y - b.y);
  return { LINKS, BORDERS, byId, cap, at, now, items };
});
