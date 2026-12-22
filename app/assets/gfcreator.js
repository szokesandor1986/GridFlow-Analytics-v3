/* GridFlow – készítői megjelenés (global GFCreator).
   A „Készítette” blokk a láblécben és a Rólunk oldal „Készítő” kártyája. Minden `[data-gf-creator="footer|card"]` elemet kitölt,
   magyarul és angolul (explicit tr), és nyelvváltáskor újrarajzolja. Nem tölt be külső erőforrást: a LinkedIn-hivatkozás csak kattintásra nyit külső oldalt.
   A név és a profil egy helyen, az alábbi konfigurációban szerkeszthető. Üres `linkedin` esetén a hivatkozás nem jelenik meg. */
(function () {
  "use strict";
  var CFG = {
    name: "Szőke Sándor",
    linkedin: "",   // teljes profil-URL: https://www.linkedin.com/in/… (üresen a hivatkozás nem jelenik meg)
    role: { hu: "villamosmérnök", en: "electrical engineer" },
    line: {
      hu: "A GridFlow Analytics készítője és fenntartója. Háttere az erőművi villamos karbantartás és az ipari villamos üzemeltetés.",
      en: "Creator and maintainer of GridFlow Analytics. Background in power plant electrical maintenance and industrial electrical operations."
    }
  };
  var LI_RE = /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/(in|company)\/[A-Za-z0-9\-_%.\/]+\/?$/i;

  function lang() {
    var l = window.GFI18n && window.GFI18n.language;
    if (l !== "en" && l !== "hu") l = (document.documentElement.getAttribute("lang") || "hu").slice(0, 2);
    return l === "en" ? "en" : "hu";
  }
  function tr(hu, en) { return lang() === "en" ? en : hu; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function initials(n) { return n.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join(""); }
  function liUrl() { return LI_RE.test(CFG.linkedin) ? CFG.linkedin : ""; }

  function mark(size) {
    return '<span class="gfcr-mark" aria-hidden="true" style="--s:' + size + 'px">' + esc(initials(CFG.name)) + "</span>";
  }
  function linkedin(cls) {
    var u = liUrl();
    if (!u) return "";
    var lab = tr("Szőke Sándor LinkedIn-profilja (új lapon nyílik)", "Szőke Sándor on LinkedIn (opens in a new tab)");
    return '<a class="gfcr-li ' + cls + '" href="' + esc(u) + '" target="_blank" rel="me noopener noreferrer" aria-label="' + esc(lab) + '">LinkedIn<span aria-hidden="true"> ↗</span></a>';
  }
  function about() { return '<a class="gfcr-about" href="#modszertan" data-gf-about>' + tr("Rólunk", "About us") + "</a>"; }
  function method() { return '<a href="#modszertan">' + tr("Módszertan és adatforrások", "Methodology and data sources") + "</a>"; }

  function html(kind) {
    var role = esc(tr(CFG.role.hu, CFG.role.en));
    if (kind === "card") {
      return '<div class="gfcr-card">' + mark(64) +
        '<div class="gfcr-body"><p class="gfcr-k">' + tr("Készítő", "Creator") + "</p>" +
        '<h2 class="gfcr-n" id="h-keszito">' + esc(CFG.name) + "</h2>" +
        '<p class="gfcr-r">' + role + "</p>" +
        '<p class="gfcr-l">' + esc(tr(CFG.line.hu, CFG.line.en)) + "</p>" +
        (liUrl() ? '<p class="gfcr-act">' + linkedin("gfcr-btn") + "</p>" : "") + "</div></div>";
    }
    return '<div class="gfcr-foot">' + mark(40) +
      '<div class="gfcr-body"><p class="gfcr-k">' + tr("Készítette", "Created by") + "</p>" +
      '<p class="gfcr-n"><b>' + esc(CFG.name) + "</b> · " + role + "</p>" +
      '<p class="gfcr-nav">' + linkedin("gfcr-txt") + (liUrl() ? " · " : "") + about() + " · " + method() + "</p></div></div>";
  }

  function render(el) {
    var kind = el.getAttribute("data-gf-creator") === "card" ? "card" : "footer";
    el.innerHTML = html(kind);
    el.setAttribute("data-gf-i18n-ignore", "");
    el.setAttribute("data-i18n-ignore", "");
    el.setAttribute("data-gf-lang", lang());
  }
  function all() { return document.querySelectorAll("[data-gf-creator]"); }
  function refresh(force) {
    var l = lang();
    [].forEach.call(all(), function (el) { if (force || el.getAttribute("data-gf-lang") !== l || !el.firstChild) render(el); });
  }

  // A „Rólunk” a Módszertan szakasz összecsukható része: megnyitjuk, és a készítő kártyájához görgetünk.
  function openAbout(e) {
    var det = [].slice.call(document.querySelectorAll("details.mod-fold")).filter(function (d) { return d.querySelector('[data-src="rolunk.html"]'); })[0];
    if (!det) return;
    e.preventDefault();
    det.open = true;
    var tries = 0, reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    (function go() {
      var t = document.getElementById("keszito");
      if (t) { t.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); return; }
      if (++tries < 40) setTimeout(go, 100); else det.scrollIntoView();
    })();
  }
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("[data-gf-about]"); if (a) openAbout(e); });
  document.addEventListener("gf-language", function () { refresh(true); });

  var queued = false;
  function schedule() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; refresh(false); }); }
  function start() {
    refresh(false);
    new MutationObserver(function (m) {
      for (var i = 0; i < m.length; i++) if (m[i].addedNodes.length) { schedule(); return; }
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();

  window.GFCreator = { config: CFG, linkedinUrl: liUrl, isValidLinkedin: function (u) { return LI_RE.test(u); }, html: html };
})();
