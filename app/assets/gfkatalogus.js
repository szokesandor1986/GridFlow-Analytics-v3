/* EuroPhase – a Tudásbázis technológiai katalógusa (E57): minden csoport nyitva, kártyánként a berendezés rajzával, és három rövid adatlap.
   A kártyákat a scripts/build_pages.py írja az oldalba (tech_cards); szöveg és csoportok: gftech.js (TECHS, SHELVES, BRIEFS); a darabszám és a teljesítmény a két erőműlistából való (gferomuvek.js, plants), névleges adat,
   nem mérés. A kártyák a lista nélkül is megjelennek, csak a számuk hiányzik. A rajz akkor töltődik, amikor a kártya a képernyő közelébe ér. Global: GFKatalogus. */
(function (root) {
  "use strict";
  function mount(doc) {
    const T = root.GFTech, EU = root.GFEuropa, P = root.GFEromuvek, esc = root.GF.esc, $ = (id) => doc.getElementById(id);
    const en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), two = (a) => (Array.isArray(a) ? a[en() ? 1 : 0] : a), N = (v, d) => EU.nf(v, d, en());
    const carry = (h) => root.GF.carry(h, root.location.search);
    let L = null, failed = false;
    const count = (v) => N(v.length) + t(" erőmű, ", v.length === 1 ? " plant, " : " plants, ") + P.power(T.sum(v));

    // a kártya sorai: darabszám és a legnagyobb; aminek nincs európai erőműve, arról egy rövid mondat
    function lines(x) {
      const v = L ? T.ofTech(L, x) : [], big = v.find((p) => !p.s) || v[0];
      if (big) return "<span>" + count(v) + "</span><span>" + t("A legnagyobb: ", "Largest: ") + esc(big.n) + ", " + N(big.mw) + "\u00a0MW</span>";
      if (!L && (x.types.length || x.ids) && !x.card) return failed ? t("Az erőművek száma most nem érhető el.", "The number of plants is not available right now.") : "&nbsp;";
      return x.links ? t("Nem termel: két hálózatot köt össze.", "It does not generate: it joins two grids.") : x.nations ? t("Országonként, éves adatokkal.", "By country, with annual data.") : x.card ? esc(two(x.card)) : t("Nem termel: átalakít és eloszt.", "It does not generate: it transforms and distributes.");
    }
    const cards = Array.from(doc.querySelectorAll(".em-card[data-tech]")), idOf = (a) => a.getAttribute("data-tech");
    const facts = () => cards.forEach((a) => { a.querySelector(".n").innerHTML = lines(T.byId(idOf(a))); });

    // rövid adatlapok: típusok külön rajz nélkül
    function sheets() {
      const box = $("emRest"), cell = (n) => '<div class="eu-num"><dt>' + esc(two(n[0])) + "</dt><dd>" + esc(two(n[1])) + " <small>" + esc(two(n[2])) + '</small></dd><dd class="n">' + esc(two(n[3])) + "</dd></div>";
      const cite = (k) => "<li>" + esc(two(T.SRC[k])) + ' <a href="' + T.SRC[k][2] + '" rel="noopener">' + new URL(T.SRC[k][2]).hostname + "</a></li>";
      if (box) box.innerHTML = T.BRIEFS.map((x) => '<article class="em-brief" id="adatlap-' + x.id + '" tabindex="-1"><h4>' + esc(two(x.t)) + '</h4><p class="cnt">' + (L ? count(T.ofTech(L, x)) : "&nbsp;") + "</p>" + x.text.map((p) => "<p>" + esc(two(p)) + "</p>").join("") + '<dl class="tc-nums">' + x.nums.map(cell).join("") + '</dl><div class="ft"><a class="ex-chip" href="' + carry("eromuvek.html?t=" + x.types[0] + "#eromuterkep") + '">' + t("Az erőművek térképén →", "On the map of plants →") + "</a><details><summary>" + t("Források", "Sources") + "</summary><ul>" + Array.from(new Set(x.nums.map((n) => n[4]).concat(x.src || []))).map(cite).join("") + "</ul></details></div></article>").join("");
    }

    // a rajzok: egymás után, abban a sorrendben, ahogy a kártyák a képernyőhöz érnek
    let queue = Promise.resolve();
    function draw(a) {
      queue = queue.then(() => P.drawing(T.byId(idOf(a)))).then((G) => {
        a.querySelector(".pic").innerHTML = '<svg viewBox="' + (G.viewBox ? G.viewBox() : "0 0 610 365") + '" focusable="false">' + P.bare(G, false) + "</svg>";
        return new Promise((r) => root.setTimeout(r, 20));
      }).catch(() => {});
    }
    if (root.IntersectionObserver) { const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); draw(e.target); } }), { rootMargin: "400px" }); cards.forEach((a) => io.observe(a)); } else cards.forEach(draw);

    // hivatkozás egy rövid adatlapra (#adatlap-oil): az adatlap a kód rajzolja, ezért ide kell görgetni
    function toSheet() { const el = /^#adatlap-\w+$/.test(root.location.hash) && $(root.location.hash.slice(1)); if (!el) return; el.scrollIntoView({ behavior: "instant", block: "start" }); el.focus({ preventScroll: true }); }
    const all = () => { facts(); sheets(); };
    all(); toSheet(); root.addEventListener("hashchange", toSheet); doc.addEventListener("gf-language", all);
    P.plants().then((a) => { L = a; }, () => { failed = true; }).then(() => { all(); $("katalogus").setAttribute("data-ready", "1"); });
  }
  root.GFKatalogus = { mount };
})(window);
