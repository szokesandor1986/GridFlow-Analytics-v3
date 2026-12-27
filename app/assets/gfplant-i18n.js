/* GridFlow – a részletes erőművi sémák (GFPlant, gfplant-scenes*.js) angol nyelvű megjelenítése.
   A jelenetek magyarul készültek. Angol nyelven a mount() előtt a spec minden szövege a szótáron (gfplant-en.js, GFPlantEN) megy át:
   – a kulcs a magyar szöveg, a számok {n} helyőrzővel (így a számított értékek „2,84 MW” → „2.84 MW” is fordíthatók);
   – az SVG-ben és a számított kimenetekben ugyanez a szabály érvényes, a függvényeket becsomagoljuk;
   – ami nincs a szótárban, magyarul marad, és bekerül a GFPlantI18n.missing halmazba (a teszt ezt nézi).
   A tiszta részek Node-ban tesztelhetők (tests/test_gfplant_en.js). */
(function (root) {
  "use strict";
  const I = { missing: new Set(), seen: new Set(), record: false };
  const NUM = /\d+(?:[  ]\d{3})*(?:,\d+)?/g;
  const en = () => root.GFI18n?.language === "en";
  const dict = () => root.GFPlantEN || {};
  const HUN = /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]|\bpl\./;

  // magyar szám → angol: tizedesvessző → pont, nem törhető szóköz vagy szóköz ezres elválasztó → vessző
  const fmt = (v) => String(v).replace(/[  ](?=\d{3}\b)/g, ",").replace(",", ".").replace(/(\d),(\d{3})(?!\d)/g, "$1,$2");
  const numFmt = (v) => (/[  ]\d{3}/.test(v) ? v.replace(/[  ](?=\d{3})/g, ",").replace(/,(\d+)$/, ".$1") : v.replace(",", "."));

  function tr(s) {
    if ((!en() && !I.record) || typeof s !== "string" || !s) return s;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    const core = m[2];
    if (!core) return s;
    const nums = [];
    const key = core.replace(NUM, (x) => { nums.push(x); return "{n}"; });
    if (I.record) I.seen.add(key);
    if (!en()) return s;
    let e = dict()[key];
    if (e === undefined) {
      if (HUN.test(key) || /[a-záéíóöőúüű]{4,}/i.test(key.replace(/\{n\}/g, " "))) I.missing.add(key);
      return m[1] + core.replace(NUM, numFmt) + m[3];
    }
    let i = 0;
    e = e.replace(/\{(\d+|n)\}/g, (_, k) => {
      const v = k === "n" ? nums[i++] : nums[+k - 1];
      return v === undefined ? "" : numFmt(v);
    });
    return m[1] + e + m[3];
  }

  // SVG- vagy HTML-részlet: a tagek közötti szövegek és a feliratot hordozó attribútumok fordítása
  function markup(s) {
    if (typeof s !== "string" || (!en() && !I.record)) return s;
    return s
      .replace(/>([^<>]+)</g, (m, t) => (/\S/.test(t) ? ">" + tr(t) + "<" : m))
      .replace(/\b(aria-label|title|alt)="([^"]*)"/g, (m, a, v) => a + '="' + tr(v) + '"');
  }
  const text = (s) => (/<[a-z/]/i.test(s) && !/^<sub>|<sub>|<sup>/.test(s) ? markup(s) : tr(s));

  const SKIP = new Set(["id", "color", "viewBox", "k", "cls", "layer", "links", "tour", "tourOrder", "variant", "view", "partIdsByView"]);
  function out(r, k) {
    if (typeof r === "string") return text(r);
    return deep(r, k);
  }
  function deep(o, k) {
    if (o == null || SKIP.has(k)) return o;
    if (typeof o === "string") return text(o);
    // localized: a modul maga adja a kiválasztott nyelven; újrafordítva az angol "1,952.2" "1.952.2" lenne
    if (typeof o === "function" && o.localized) return o;
    if (typeof o === "function") return function () { return out(o.apply(this, arguments), k); };
    if (Array.isArray(o)) return o.map((x) => deep(x, k));
    if (typeof o === "object") { const c = {}; for (const key in o) c[key] = deep(o[key], key); return c; }
    return o;
  }

  I.tr = tr;
  I.markup = markup;
  I.localize = function (spec) {
    if (!spec || (!en() && !I.record)) return spec;
    const o = {};
    for (const k in spec) o[k] = SKIP.has(k) ? spec[k] : k === "scene" && typeof spec[k] === "function"
      ? (function (f) { return function () { return markup(f.apply(this, arguments)); }; })(spec[k])
      : deep(spec[k], k);
    return o;
  };
  I.ui = (html) => markup(html);
  root.GFPlantI18n = I;
  if (typeof module !== "undefined" && module.exports) module.exports = I;
})(typeof window !== "undefined" ? window : globalThis);
