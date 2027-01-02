/* EuroPhase – kereső az egész oldalhoz (E86). A fejléc gombja (gf.js) az első megnyitáskor tölti be, a tárgymutatóval (gfkeresolista.js) együtt.
   Helyben dolgozik, külső szolgáltatás nincs. Az erőművek a térkép adatfájljaiból jönnek (plants-eu.json, plants3.json), szintén csak megnyitáskor.
   Mindkét nyelven, ékezet nélkül, rövidítéssel és rokon szóval is keres. Tiszta számolás: plain, index, find. Global: GFSearch. */
(function (root, factory) {
  const api = factory(root); if (typeof module === "object" && module.exports) module.exports = api; else root.GFSearch = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const KINDS = { f: ["Fogalmak", "Terms"], o: ["Oldalak", "Pages"], c: ["Országok", "Countries"], p: ["Erőművek", "Power plants"], t: ["Technológiák és rajzok", "Technologies and drawings"], a: ["Ábrák és elemzések", "Charts and analyses"], k: ["Kérdések", "Questions"] };
  const PRIOR = { f: 7, o: 6, c: 5, t: 4, p: 2, a: 2, k: 1 }, ORDER = Object.keys(KINDS), FEW = 4;
  const ODD = { "ł": "l", "ø": "o", "đ": "d", "ð": "d", "ħ": "h", "ı": "i", "æ": "a", "œ": "o", "ß": "s", "þ": "t", "₂": "2", "₃": "3", "²": "2" };
  /** Kisbetűs, ékezet nélküli alak; karakterenként egy karakter, így a találat helye az eredeti szövegben is ugyanott van. */
  function plain(s) { let o = ""; for (const ch of String(s)) { const c = ch.toLowerCase(), b = ODD[c] || c.normalize("NFD")[0]; o += (/[a-z0-9]/.test(b) ? b : /[\u0370-\u04ff]/.test(b) ? b : " ") + (ch.length > 1 ? " " : ""); } return o; }
  const words = (s) => plain(s).split(/\s+/).filter(Boolean);
  /** Tárgymutató a sorokból; a cím, a rokon szavak és az alcím külön, mert mást érnek. */
  function index(list) { return list.map((x) => ({ kind: x[0], t: [x[1], x[2]], a: [x[1], x[2]].map((s) => words(s.split(/[,(–]/)[0]).join(" ")), href: x[3], s: [x[4], x[5]], mw: x[7] || 0, T: [words(x[1]), words(x[2])], K: words(x[6]), S: words(x[4] + " " + x[5]) })); }
  /** Legfeljebb egy betű az eltérés (csere, hiány, többlet vagy két szomszédos betű fölcserélve). */
  function near(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  }
  /** Egy beírt szó és egy szó egyezése, 0–1. A magyar ragok miatt a hosszabb beírt szó is egyezhet a rövidebb szótővel (tárolók – tároló). */
  function match(q, w) {
    if (q === w) return 1; if (w.startsWith(q)) return q.length === 1 ? 0.3 : 0.6 + 0.3 * q.length / w.length;
    if (w.length >= 4 && q.startsWith(w) && q.length - w.length <= 4) return 0.55;
    if (q.length >= 5) { let n = 0; while (n < w.length && q[n] === w[n]) n++; if (n >= 5 && q.length - n <= 3 && w.length - n <= 3) return 0.5; }
    if (q.length >= 4 && w.length > q.length && w.includes(q)) return 0.42;
    return q.length >= 5 && w.length >= 5 && near(q, w) ? 0.3 : 0;
  }
  const best = (q, W) => { let m = 0; for (const w of W) { const v = match(q, w); if (v > m) { m = v; if (v === 1) break; } } return m; };
  /** Egy bejegyzés pontszáma; minden beírt szónak egyeznie kell valahol, különben 0. */
  function score(e, Q, whole) {
    let sum = 0, inTitle = 0;
    for (const q of Q) { const a = Math.max(best(q, e.T[0]), best(q, e.T[1])) * 100, k = best(q, e.K) * 78, s = e.S.length ? best(q, e.S) * 34 : 0, v = Math.max(a, k, s); if (!v) return 0; if (a >= v) inTitle++; sum += v; }
    sum /= Q.length; const full = [e.T[0].join(" "), e.T[1].join(" ")].concat(e.a), head = Math.max(...full.map((f) => (f === whole ? 40 : f.startsWith(whole + " ") ? 22 : f.startsWith(whole) ? 18 : 0))), key = (" " + e.K.join(" ") + " ").includes(" " + whole + " ") ? 26 : 0;
    return sum + Math.max(head, key) + PRIOR[e.kind] + (inTitle === Q.length ? 6 : 0) + (e.mw ? Math.min(5, Math.log10(e.mw + 1)) : 0) - Math.min(6, Math.max(0, e.T[0].length - Q.length) * 0.8);
  }
  /** Találatok fajtánként: a legjobb találatú fajta áll elöl. few: fajtánként ennyi, all: ebből a fajtából mind. */
  function find(ix, text, opt) {
    const Q = words(text), few = opt && opt.few || FEW; if (!Q.length) return [];
    const whole = Q.join(" "), G = {}; for (const e of ix) { const v = score(e, Q, whole); if (v) (G[e.kind] = G[e.kind] || []).push({ e, v }); }
    const top = Math.max(0, ...Object.values(G).map((a) => a.reduce((m, x) => Math.max(m, x.v), 0)));
    return ORDER.filter((k) => G[k]).map((k) => { const a = G[k].sort((x, y) => y.v - x.v || (x.e.t[0] < y.e.t[0] ? -1 : 1)), good = a.filter((x) => x.v >= Math.max(0.42 * top, 0.45 * a[0].v)); return { kind: k, v: a[0].v, n: good.length, items: (opt && opt.all === k ? good.slice(0, 200) : good.slice(0, few)).map((x) => x.e) }; }).filter((g) => g.n).sort((a, b) => b.v - a.v);
  }
  /** A cím egyező részei: [kezdet, vég] párok. */
  function marks(title, text) {
    const P = plain(title), out = []; words(text).forEach((q) => { const re = /\S+/g; let m, hit = null; while ((m = re.exec(P))) { if (m[0].startsWith(q)) { hit = [m.index, m.index + q.length]; break; } if (!hit && match(q, m[0]) > 0.3) { const i = m[0].indexOf(q); hit = i > 0 ? [m.index + i, m.index + i + q.length] : [m.index, m.index + Math.min(m[0].length, q.length)]; } } if (hit) out.push(hit); });
    return out.sort((a, b) => a[0] - b[0]).filter((x, i, a) => !i || x[0] >= a[i - 1][1]);
  }
  const KIND_EN = { nuclear: "Nuclear power plant", gas: "Gas- and oil-fired plant", coal: "Lignite-fired plant", solar: "Solar power plant", wind: "Wind farm", bio: "Biomass, biogas and waste", hydro: "Hydro power plant", storage: "Battery storage", other: "Other (geothermal)" };
  /** Az erőművek sorai a két adatfájlból (GFTech.join nélkül, mert az a vetítést is igényelné). */
  function plants(eu, hu, land) {
    const out = []; if (eu && Array.isArray(eu.plants)) eu.plants.forEach((p) => { const T = eu.types[p.t] || { hu: "Erőmű", en: "Power plant" }; if (p.mw != null && p.lat != null) out.push(["p", p.n, p.n, "eromuvek.html?e=" + encodeURIComponent(p.id), [T.hu, land(p.c, 0), p.mw], [T.en, land(p.c, 1), p.mw], "", p.mw]); });
    if (hu && Array.isArray(hu.plants)) hu.plants.forEach((p) => { const T = [(hu.kinds.find((k) => k.k === p.kind) || { l: "Erőmű" }).l, KIND_EN[p.kind] || "Power plant"]; if (p.mw != null && p.lat != null && !/^Névtelen/.test(p.name)) out.push(["p", p.name, p.name, "eromuvek.html?e=" + encodeURIComponent(p.id), [T[0], "Magyarország", p.mw], [T[1], "Hungary", p.mw], "", p.mw]); });
    return out;
  }

  const api = { KINDS, plain, words, index, near, match, find, marks, plants };
  if (!root || !root.document) return api;

  // ================================================================ felület
  const doc = root.document, GF = root.GF, esc = GF.esc, en = () => GF.lang() === "en", t = (hu, e) => (en() ? e : hu), two = (a) => a[en() ? 1 : 0];
  const TRY = [["Paks", "Paks"], ["frekvencia", "frequency"], ["RoCoF", "RoCoF"], ["CCGT", "CCGT"], ["negatív ár", "negative price"], ["gáztároló", "gas storage"], ["LNG", "LNG"], ["erőművi kiesés", "outages"]];
  let box = null, ix = null, ready = false, lost = false, open = null, hits = [], at = -1, back = null;
  const base = () => doc.body.getAttribute("data-root") || "", num = (v) => Math.round(v).toLocaleString(en() ? "en-GB" : "hu-HU").replace(/^(\d)\s(\d{3})$/, en() ? "$1,$2" : "$1$2");
  const sub = (e) => { const s = two(e.s); return Array.isArray(s) ? s[0] + ", " + s[1] + ", " + num(s[2]) + " MW" : s; };
  function mark(title, text) { let o = "", i = 0; marks(title, text).forEach((m) => { o += esc(title.slice(i, m[0])) + "<mark>" + esc(title.slice(m[0], m[1])) + "</mark>"; i = m[1]; }); return o + esc(title.slice(i)); }
  const $ = (s) => box.querySelector(s);

  function shell() {
    box = doc.createElement("dialog"); box.className = "gk"; box.id = "gfFind"; box.setAttribute("data-i18n-ignore", "");
    box.innerHTML = '<form class="gk-f" role="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L22 22"/></svg><input type="text" id="gkQ" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="gkR" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button type="button" class="gk-x"></button></form><div class="gk-r" id="gkR" role="listbox"></div><p class="gk-k" aria-hidden="true"></p><p class="gk-s" role="status"></p>';
    doc.body.append(box); let wait = 0;
    $("input").addEventListener("input", () => { open = null; clearTimeout(wait); wait = setTimeout(draw, 60); });
    box.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (hits.length) go(at < 0 && e.key === "ArrowUp" ? hits.length - 1 : (at + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    });
    $("form").addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(wait); draw(true); const a = hits[Math.max(0, at)]; if (a) a.click(); });
    box.addEventListener("click", (e) => {
      if (e.target === box || e.target.closest(".gk-x")) return close();
      const s = e.target.closest("[data-try]"), m = e.target.closest("[data-all]");
      if (s) { $("input").value = s.dataset.try; open = null; draw(); $("input").focus(); return; }
      if (m) { const k = m.dataset.all; open = k; draw(); const first = box.querySelector('[data-kind="' + k + '"] a'); if (first) go(hits.indexOf(first)); $("input").focus({ preventScroll: true }); return; }
      if (e.target.closest("a") && !(e.ctrlKey || e.metaKey || e.shiftKey)) { try { root.sessionStorage.setItem("gf-kereso", $("input").value); } catch (x) { /* privát ablak */ } close(true); }
    });
    box.addEventListener("close", () => { doc.documentElement.classList.remove("gk-open"); });
    doc.addEventListener("gf-language", () => { if (box.open) draw(); });
    texts();
  }
  function texts() {
    box.setAttribute("aria-label", t("Keresés az oldalon", "Search the site")); $("input").placeholder = t("Erőmű, ország, fogalom…", "Plant, country, term…"); $("input").setAttribute("aria-label", t("Keresett szó", "Search term"));
    $(".gk-x").textContent = t("Bezárás", "Close"); $("#gkR").setAttribute("aria-label", t("Találatok", "Results")); $(".gk-k").innerHTML = "<span><kbd>↑</kbd> <kbd>↓</kbd> " + t("léptetés", "move") + "</span><span><kbd>Enter</kbd> " + t("megnyitás", "open") + "</span><span><kbd>Esc</kbd> " + t("bezárás", "close") + "</span>";
  }
  function go(i) {
    if (hits[at]) hits[at].setAttribute("aria-selected", "false"); at = i; const a = hits[i], q = $("input"); if (!a) { q.removeAttribute("aria-activedescendant"); return; }
    a.setAttribute("aria-selected", "true"); q.setAttribute("aria-activedescendant", a.id); a.scrollIntoView({ block: "nearest" });
  }
  function draw(now) {
    texts(); const q = $("input").value.trim(), R = $("#gkR"), say = (s) => { $(".gk-s").textContent = s; }; at = -1; $("input").removeAttribute("aria-activedescendant");
    if (!q) { hits = []; R.innerHTML = '<div class="gk-t"><p>' + t("Például", "For example") + "</p>" + TRY.map((x) => '<button type="button" data-try="' + esc(two(x)) + '">' + esc(two(x)) + "</button>").join("") + "</div>"; $("input").setAttribute("aria-expanded", "false"); say(""); return; }
    const G = find(ix, q, { all: open }), n = G.reduce((s, g) => s + g.n, 0); let i = 0;
    R.innerHTML = G.map((g) => '<div role="group" data-kind="' + g.kind + '" aria-labelledby="gk-' + g.kind + '"><h2 id="gk-' + g.kind + '">' + two(KINDS[g.kind]) + "</h2>" + g.items.map((e) => '<a role="option" aria-selected="false" tabindex="-1" id="gk' + i++ + '" href="' + esc(GF.carry(base() + e.href, root.location.search)) + '"><b>' + mark(two(e.t), q) + "</b>" + (sub(e) ? "<span>" + esc(sub(e)) + "</span>" : "") + "</a>").join("") +
      (g.n > g.items.length ? '<button type="button" class="gk-m" data-all="' + g.kind + '">' + t("Összes találat (" + g.n + ")", "All results (" + g.n + ")") + "</button>" : "") + "</div>").join("") ||
      '<p class="gk-n">' + t("Nincs találat erre: ", "No results for ") + "<b>" + esc(q) + "</b>. " + t("Próbáld rövidebb szóval, vagy nézd meg az", "Try a shorter word, or see") + ' <a href="' + esc(GF.carry(base() + "kerdesek.html", root.location.search)) + '">' + t("összes kérdést", "all questions") + "</a>.</p>";
    if (!ready || lost) R.insertAdjacentHTML("beforeend", '<p class="gk-n">' + (ready ? t("Az erőművek listája most nem érhető el, ezért csak a többi találat látszik.", "The list of power plants is not available now, so only the other results are shown.") : t("Az erőművek listája még töltődik…", "The list of power plants is still loading…")) + "</p>");
    hits = Array.from(R.querySelectorAll('a[role="option"]')); R.scrollTop = 0; $("input").setAttribute("aria-expanded", String(hits.length > 0)); if (hits.length) go(0);
    say(n ? t(n + " találat", n === 1 ? "1 result" : n + " results") : t("Nincs találat", "No results"));
  }
  function close(stay) { if (box && box.open) box.close(); if (!stay && back) back.focus({ preventScroll: true }); }
  /** Megnyitás; from: ahová bezáráskor a fókusz visszatér. */
  function show(from) {
    back = from || doc.activeElement; if (!box) shell(); if (box.open) { $("input").select(); return; }
    if (!ix) {
      ix = index(root.GFSearchList || []); const land = {}; (root.GFSearchList || []).forEach((x) => { if (x[0] === "c") land[x[3].split("=")[1]] = [x[1], x[2]]; }); land.DE = ["Németország", "Germany"]; land.LU = ["Luxemburg", "Luxembourg"];
      const get = (f) => GF.getJson(f, { static: true }).catch(() => null);
      Promise.all([get("plants-eu.json"), get("plants3.json")]).then((a) => { ix = ix.concat(index(plants(a[0], a[1], (c, e) => (land[c] || [c, c])[e])));
        ready = true; lost = !a[0] || !a[1]; if (box.open && $("input").value.trim()) { const keep = at; draw(); if (keep > 0 && hits[keep]) go(keep); } });
    }
    try { $("input").value = root.sessionStorage.getItem("gf-kereso") || ""; } catch (x) { /* privát ablak */ }
    doc.documentElement.classList.add("gk-open"); box.showModal(); draw(); $("input").focus(); $("input").select();
  }
  return Object.assign(api, { show, close });
});
