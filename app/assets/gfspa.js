/* GridFlow – egyoldalas felület: a meglévő modulok (a modul-HTML <main> tartalma és beágyazott szkriptjei) betöltése a szakaszokba.
   Működés:
   - a modulfájlt (pl. hatarok.html) lekéri, a <main> tartalmát a szakasz egy konténerébe másolja, a stíluslapját egyszer a <head>-be teszi;
   - a modul szkriptjét saját függvény-hatókörben futtatja, ahol a `document` egy szűkített nézet: a getElementById/querySelector(All)
     csak a modul konténerében keres, így az azonos azonosítójú elemek (banners, meta, tbl…) nem ütköznek;
   - a modulok közti hivatkozásokat (hatarok.html, historikus.html#…) a megfelelő szakaszra görgetésre cseréli;
   - a modulok a képernyő közelébe érve töltődnek be (IntersectionObserver), a lenyitható modulok az első lenyitáskor.
   Tiszta segédek (modulTérkép, hrefCél) Node-ban tesztelhetők. Nem tölt le külső szolgáltatásból semmit. */
(function (root) {
  "use strict";
  var S = {};

  // modulfájl -> szakasz azonosító (a modulok közti hivatkozások átírásához; a modulfájlok átirányítása is ide visz,
  // az egyezést a tests/test_oldalak.py ellenőrzi). Azt, hogy a szakasz melyik oldalon van, a GF.place mondja meg.
  var SECTION_OF = {
    "figyelo.html": "most", "fooldal.html": "most", "muszaki.html": "most",
    "modul-eromuvek.html": "eromuvek",
    "europa.html": "europa", "nemzetkozi.html": "orszagtabla", "hatarok.html": "hatarok",
    "rendszerkep.html": "halozat", "magyarazo.html": "magyarazo", "forgotomeg.html": "forgotomeg", "stresszradar.html": "kiegyenlites",
    "idojaras.html": "idojaras", "aszaly.html": "aszaly", "foldgaz.html": "gaz",
    "modul-elemzesek.html": "elemzesek", "historikus.html": "adattar",
    "modszertan.html": "modszertan", "rolunk.html": "rolunk"            // a stilus.html önálló lap, nem egy szakasz
  };
  S.SECTION_OF = SECTION_OF;

  // Szakasz címe a mostani oldalról nézve: ugyanazon az oldalon "#piac", máshonnan "piac.html#piac".
  S.href = function (id) { return root.GF && root.GF.href ? root.GF.href(id) : "#" + id; };
  // Egy modulhivatkozás célja: "hatarok.html" -> "piac.html#hatarok"; ismeretlen vagy külső cím: null.
  S.hrefCel = function (href) {
    if (!href || /^(https?:|mailto:|tel:|#|data:)/i.test(href)) return null;
    var f = href.split("#")[0].split("?")[0].replace(/^(\.\.?\/)+/, "");
    if (/^(adatelemzesek|elemzesek|demo-elemzesek)\//.test(f)) return null;   // az egyedi elemzések nyílnak az elemzés-szakaszban
    if (SECTION_OF[f]) {
      var h = href.split("#")[1], at = h && root.GF && root.GF.place ? root.GF.place(h) : null;   // a modulon belüli cél (modszertan.html#minoseg) is megmarad
      return S.href(at ? h : SECTION_OF[f]);
    }
    // főoldal az elemzések "../" gyökerével: a főoldalak mind egy szinten vannak
    return /^\.\.\//.test(href) && /^[\w-]+\.html$/.test(f) ? href.replace(/^(\.\.\/)+/, "") : null;
  };

  // ---------------------------------------------------------------- szűkített document
  function scopedDocument(box) {
    var real = document;
    return new Proxy(real, {
      get: function (t, k) {
        if (k === "getElementById") return function (id) { return box.querySelector("#" + String(id).replace(/([^\w-])/g, "\\$1")) || null; };
        if (k === "querySelector") return function (sel) { return box.querySelector(sel); };
        if (k === "querySelectorAll") return function (sel) { return box.querySelectorAll(sel); };
        if (k === "readyState") return "complete";
        if (k === "addEventListener") return function (ev, fn, o) { if (ev === "DOMContentLoaded") { setTimeout(fn, 0); return; } t.addEventListener(ev, fn, o); };
        if (k === "title") return "";
        var v = t[k];
        return typeof v === "function" ? v.bind(t) : v;
      },
      set: function (t, k, v) { if (k === "title") return true; t[k] = v; return true; }
    });
  }

  // ---------------------------------------------------------------- letöltés és értelmezés
  var pages = {};
  function load(url) {
    if (!pages[url]) pages[url] = fetch(root.GF && root.GF.at ? root.GF.at(url) : url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status + " " + url);
      return r.text();
    }).then(function (html) {
      var d = new DOMParser().parseFromString(html, "text/html"), scripts = [];
      Array.prototype.forEach.call(d.querySelectorAll("script"), function (sc) {
        if (sc.src || sc.hasAttribute("src") || sc.hasAttribute("data-spa-skip")) return;
        if (sc.type && sc.type !== "text/javascript" && sc.type !== "module") return;
        // alkönyvtárból (adatelemzesek/, elemzesek/) betöltött oldal "../" adatgyökere az egyoldalas nézetben a gyökér
        scripts.push(/\//.test(url) ? sc.textContent.replace(/(\.load\([^)]*?,\s*)"\.\.\/"/g, '$1""') : sc.textContent);
      });
      var styles = Array.prototype.map.call(d.querySelectorAll("style"), function (st) { return st.textContent; });
      return { main: d.querySelector("main"), scripts: scripts, styles: styles };
    });
    return pages[url];
  }
  var styled = {};
  function addStyles(list) {
    list.forEach(function (css) {
      if (styled[css]) return; styled[css] = true;
      var st = document.createElement("style"); st.setAttribute("data-spa-mod", ""); st.textContent = css; document.head.appendChild(st);
    });
  }

  // Betölti az url modult a box konténerbe. Ismételt hívás nem tölti be újra.
  S.mount = function (box, url) {
    if (box.__mounted) return box.__mounted;
    box.setAttribute("aria-busy", "true");
    box.__mounted = load(url).then(function (pg) {
      if (!pg.main) throw new Error("nincs <main> a modulban: " + url);
      addStyles(pg.styles);
      var frag = document.createDocumentFragment();
      Array.prototype.forEach.call(pg.main.childNodes, function (n) { frag.appendChild(document.importNode(n, true)); });
      // a modul képei a gyökérhez viszonyulnak, az angol lap viszont az /en/ mappában van
      if (root.GF && root.GF.at) Array.prototype.forEach.call(frag.querySelectorAll("img[src]"), function (n) { n.setAttribute("src", root.GF.at(n.getAttribute("src"))); });
      Array.prototype.forEach.call(frag.querySelectorAll(".tbl"), function (n) { n.tabIndex = 0; });       // az oldalra görgethető táblázat billentyűzettel is elérhető
      box.textContent = "";
      box.appendChild(frag);
      Array.prototype.forEach.call(box.querySelectorAll("noscript"), function (n) { n.parentNode.removeChild(n); });
      // a modul saját h1 címe h3 lesz (a szakasz kapja a h2-t); a hosszú alcím a lenyitható leírásba kerül (CSS rejti)
      Array.prototype.forEach.call(box.querySelectorAll("h1:not([data-keep])"), function (h) {
        var n = document.createElement("h3"); n.className = "mod-title"; n.id = h.id || ""; n.innerHTML = h.innerHTML; h.parentNode.replaceChild(n, h);
      });
      S.relink(box);
      S.partition(box);
      S.group(box);
      var doc = scopedDocument(box);
      pg.scripts.forEach(function (code, i) {
        try { (new Function("document", code))(doc); }
        catch (e) {
          if (root.console) console.error("[gfspa] " + url + " szkript #" + (i + 1) + ": ", e);
          var m = document.createElement("p"); m.className = "nodata"; m.setAttribute("role", "alert");
          m.textContent = "Ez a rész most nem tölthető be (" + url + ").";
          box.appendChild(m);
        }
      });
      box.removeAttribute("aria-busy");
      return box;
    }).catch(function (e) {
      if (root.console) console.error("[gfspa] " + url + ": ", e);
      box.textContent = ""; var m = document.createElement("p"); m.className = "nodata"; m.setAttribute("role", "alert");
      m.textContent = "Ez a rész most nem érhető el."; box.appendChild(m); box.removeAttribute("aria-busy");
    });
    return box.__mounted;
  };

  // Ugyanaz a modulfájl több helyen is megjelenhet, eltérő részekkel: data-only="#a,#b" csak a megnevezett kártyákat mutatja,
  // data-hide="#x" a megnevezetteket rejti. A rejtett elemek a DOM-ban maradnak (a modul szkriptje azonosító szerint hivatkozik rájuk), csak nem látszanak.
  S.partition = function (box) {
    var only = box.getAttribute("data-only"), hide = box.getAttribute("data-hide");
    if (only) {
      var sel = only.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
      Array.prototype.forEach.call(box.children, function (c) {
        if (!sel.some(function (q) { return c.matches(q) || c.querySelector(q); })) c.setAttribute("hidden", "");
      });
    }
    if (hide) hide.split(",").forEach(function (q) { q = q.trim(); if (q) Array.prototype.forEach.call(box.querySelectorAll(q), function (n) { n.setAttribute("hidden", ""); }); });
  };

  // Modulok közti hivatkozások átírása szakaszra görgetésre
  S.relink = function (scope) {
    Array.prototype.forEach.call(scope.querySelectorAll("a[href]"), function (a) {
      var tgt = S.hrefCel(a.getAttribute("href")); if (tgt) { a.setAttribute("href", tgt); a.removeAttribute("target"); }
    });
  };

  // Gyors ugrás a hosszú részeken: a modul látható kártyáiból (cím szerint) gombsor készül; a kártyák aszinkron töltődnek, ezért többször frissül.
  S.navLabel = function (t, full) {
    t = String(t || "").replace(/\s+/g, " ").trim();
    if (full) return t;
    t = t.split(/ [–-] |: /)[0].replace(/[?.]+$/, "");
    return t.length > 30 ? t.slice(0, 29) + "…" : t;
  };
  S.nav = function (box) {
    var full = box.getAttribute("data-nav") === "full";
    var cards = Array.prototype.filter.call(box.querySelectorAll("section.card[id], .card[id]"), function (c) {
      if (c.closest("[hidden]") || c.hidden || !c.offsetHeight || c.offsetHeight < 120) return false;
      var h = c.querySelector("h2, h3"); return h && S.navLabel(h.textContent, full);
    });
    var prev = box.previousElementSibling, nav = prev && prev.classList && prev.classList.contains("fold-nav") && prev.hasAttribute("data-auto") ? prev : null;
    if (cards.length < 4) { if (nav) nav.remove(); return; }
    if (!nav) { nav = document.createElement("nav"); nav.className = "fold-nav"; nav.setAttribute("data-auto", ""); box.parentNode.insertBefore(nav, box); nav.addEventListener("click", function (e) { var b = e.target.closest("button[data-goto]"); if (!b) return; var t = Array.from(box.querySelectorAll("[id]")).find(function (card) { return card.id === b.getAttribute("data-goto"); }); if (!t) return; var rm = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches; t.scrollIntoView({ behavior: rm ? "auto" : "smooth", block: "start" }); }); }
    nav.setAttribute("aria-label", root.GFI18n?.t("Ugrás a részhez") || "Ugrás a részhez");
    nav.toggleAttribute("data-full-labels", full);
    var seen = {}, html = "";
    cards.forEach(function (c) {
      var l = S.navLabel(c.querySelector("h2, h3").textContent, full); if (seen[l]) return; seen[l] = 1;
      html += '<button type="button" data-goto="' + c.id.replace(/"/g, "") + '">' + l.replace(/[&<>]/g, "") + "</button>";
    });
    if (nav.__html !== html) { nav.innerHTML = html; nav.__html = html; }
  };

  // ---------------------------------------------------------------- fülek
  // <div class="pg-tabs" role="tablist"><button role="tab" aria-controls="x" aria-selected="true">…</button>…</div> <div id="x" role="tabpanel">…</div> <div id="y" role="tabpanel" hidden>…</div>
  // A rejtett fül tartalma az első megnyitáskor indul (rejtve a méretek 0-k lennének). A tabpanel "gf-tab-show" eseményt kap.
  function tabsOf(list) { return Array.prototype.slice.call(list.querySelectorAll("[role=tab]")); }
  // Egy hosszú modul kártyái fülekre osztva: <div class="pg-tabs" role="tablist" data-for="modul"><button role="tab" aria-controls="p1" data-cards="#cA,#cB">…</button>…</div> <div class="mod" id="modul" data-src="…">
  // A paneleket a modulban, a szkriptje futása előtt hozza létre. A fel nem sorolt kártya (pl. a közös beállítások) a fülek fölött marad; a több fülnél
  // is felsorolt a mindenkori nyitott fülre kerül. A rejtett panel (.mod-pane, gfpages.css) megtartja a szélességét, így az ábrák ott is jó méretben készülnek el.
  function cardsOf(b, box) { return b.getAttribute("data-cards").split(",").map(function (sel) { return box.querySelector(sel); }).filter(Boolean); }   // a felsorolás sorrendjében
  function fill(b, panel, box) {
    cardsOf(b, box).forEach(function (c, i) { if (c.parentElement !== panel) panel.insertBefore(c, panel.children[i] || null); });
  }
  S.group = function (box) {
    var list = box.id && document.querySelector('.pg-tabs[data-for="' + box.id + '"]'); if (!list) return;
    var made = tabsOf(list).map(function (b) {
      var p = document.createElement("div"); p.className = "mod-pane"; p.id = b.getAttribute("aria-controls"); p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", b.id);
      p.hidden = b.getAttribute("aria-selected") !== "true"; return p;
    });
    made.forEach(function (p) { box.appendChild(p); });
    tabsOf(list).forEach(function (b, i) { if (made[i].hidden) fill(b, made[i], box); });
    tabsOf(list).forEach(function (b, i) { if (!made[i].hidden) fill(b, made[i], box); });   // a nyitott fülé az elsőbbség
  };
  S.showTab = function (btn) {
    tabsOf(btn.closest("[role=tablist]")).forEach(function (b) {
      var on = b === btn, panel = document.getElementById(b.getAttribute("aria-controls"));
      b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1;
      if (!panel || panel.hidden === !on) return;
      var pane = panel.classList.contains("mod-pane");
      if (on && pane) fill(b, panel, panel.parentElement);
      panel.hidden = !on;
      if (on) { panel.dispatchEvent(new Event("gf-tab-show")); if (!pane) root.dispatchEvent(new Event("resize")); }   // a modul panelje rejtve is jó széles volt
    });
  };
  // A választott fül a címbe kerül: megosztható, és a Vissza gombbal visszatérve is ez a fül nyílik. Új böngészési lépés nem keletkezik.
  S.address = function (btn) {
    var id = btn.getAttribute("aria-controls"); if (!id || !root.history || !root.history.replaceState) return;
    try { root.history.replaceState(root.history.state, "", location.pathname + location.search + "#" + id); } catch (e) { /* helyi fájlból nyitva nem írható */ }
  };
  S.tabs = function (scope) {
    Array.prototype.forEach.call((scope || document).querySelectorAll(".pg-tabs[role=tablist]"), function (list) {
      if (list.__tabs) return; list.__tabs = true;
      tabsOf(list).forEach(function (b) { b.tabIndex = b.getAttribute("aria-selected") === "true" ? 0 : -1; var p = document.getElementById(b.getAttribute("aria-controls")); if (p && b.id) p.setAttribute("aria-labelledby", b.id); });
      list.addEventListener("click", function (e) { var b = e.target.closest("[role=tab]"); if (b) { S.showTab(b); S.address(b); } });
      list.addEventListener("keydown", function (e) {
        var all = tabsOf(list), i = all.indexOf(e.target), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
        if (i < 0 || to == null) return;
        e.preventDefault(); to = (to + all.length) % all.length; S.showTab(all[to]); S.address(all[to]); all[to].focus();
      });
    });
  };
  /** Rejtett fülben lévő doboznál az első megnyitáskor futtatja a függvényt, különben azonnal. */
  S.whenShown = function (box, fn) {
    var p = box.closest("[role=tabpanel][hidden]");
    if (p) p.addEventListener("gf-tab-show", function () { fn(); }, { once: true }); else fn();
  };
  /** Egy elem láthatóvá tétele: kinyitja az őt rejtő füleket és lenyílókat (hivatkozás, keresés). */
  S.reveal = function (el) {
    for (var n = el; n && n !== document.body; n = n.parentElement) {
      if (n.matches("[role=tabpanel][hidden]")) { var b = document.querySelector('[role=tab][aria-controls="' + n.id + '"]'); if (b) S.showTab(b); }
      if (n !== el && n.tagName === "DETAILS" && !n.open) n.open = true;
    }
  };

  // ---------------------------------------------------------------- lusta betöltés
  // .mod[data-src]: a képernyő közelébe érve tölt; a <details class="mod-fold"> az első lenyitáskor.
  S.lazy = function (scope) {
    var mods = Array.prototype.slice.call((scope || document).querySelectorAll(".mod[data-src]"));
    function go(m) { if (!m.__started) { m.__started = true; var pr = S.mount(m, m.getAttribute("data-src")); if (m.hasAttribute("data-nav") && pr && pr.then) pr.then(function () { [700, 2500, 6000].forEach(function (t) { setTimeout(function () { S.nav(m); }, t); }); }); } }
    var io = "IntersectionObserver" in window ? new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); go(e.target); } });
    }, { rootMargin: "1400px 0px" }) : null;
    mods.forEach(function (m) {
      var fold = m.closest("details.mod-fold"), tabp = m.closest("[role=tabpanel][hidden]");
      if (fold && !fold.open) { fold.addEventListener("toggle", function () { if (fold.open) go(m); }); return; }
      if (tabp) { tabp.addEventListener("gf-tab-show", function () { go(m); }, { once: true }); return; }   // rejtett fül: az első megnyitáskor tölt
      if (io) io.observe(m); else go(m);
    });
    // horgonyra ugrás: a célszakasz moduljai azonnal betöltődnek
    S.ensure = function (sectionId) {
      var sec = document.getElementById(sectionId); if (!sec) return;
      Array.prototype.forEach.call(sec.querySelectorAll(".mod[data-src]"), function (m) { var f = m.closest("details.mod-fold"); if ((!f || f.open) && !m.closest("[role=tabpanel][hidden]")) go(m); });
    };
    // egy modul azonnali betöltése (hivatkozás a modul egy ábrájára); a rejtett fülét és lenyílóját előbb ki kell nyitni
    S.start = go;
    return { go: go, mods: mods };
  };


  // ---------------------------------------------------------------- elemzés-olvasó: az egyedi elemzések a szakaszon belül nyílnak meg
  // A szakaszban lévő, adatelemzesek/… elemzesek/… demo-elemzesek/… oldalra mutató hivatkozások kattintásra a `reader` dobozba töltődnek.
  S.isAnalysis = function (href) { return !!href && /^(\.\/)?(adatelemzesek|elemzesek|demo-elemzesek)\/[^#?]+\.html/.test(href); };
  S.reader = function (section, reader) {
    section.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[href]");
      if (!a || reader.contains(a) || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      var href = a.getAttribute("href"); if (root.GF && root.GF.local) href = root.GF.local(href);
      if (!S.isAnalysis(href)) return;
      e.preventDefault(); S.open(reader, href);
    });
  };
  S.open = function (reader, href) {
    reader.hidden = false; reader.textContent = "";
    var bar = document.createElement("div"); bar.className = "reader-bar";
    var b = document.createElement("button"); b.type = "button"; b.className = "reader-close"; b.textContent = "Elemzés bezárása";
    b.addEventListener("click", function () { reader.hidden = true; reader.textContent = ""; reader.__open = null; });
    bar.appendChild(b); reader.appendChild(bar);
    var box = document.createElement("div"); box.className = "mod an-inline"; box.setAttribute("data-analysis", href); reader.appendChild(box);
    reader.__open = href;
    S.mount(box, href).then(function () {
      try { if (root.GFPub && root.GFPub.run) root.GFPub.run(box); } catch (e) { if (root.console) console.error("[gfspa] ábrák: ", e); }
      if (reader.scrollIntoView) reader.scrollIntoView({ behavior: "smooth", block: "start" }); });
  };


  if (typeof document !== "undefined") {
    document.addEventListener("gf-language", function () {
      requestAnimationFrame(function () {
        document.querySelectorAll(".mod[data-nav]").forEach(function (box) {
          if (box.__mounted && box.offsetHeight) S.nav(box);
        });
      });
    });
  }

  if (typeof module !== "undefined" && module.exports) module.exports = S;
  root.GFSpa = S;
})(typeof window !== "undefined" ? window : globalThis);
