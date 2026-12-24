/* EuroPhase – kép készítése és megosztás előkészítése (global GFShare).
   Minden fejezet és minden adatvezérelt elemzés fejlécében egy kis fényképezőgép-gomb. Kattintásra a fejezet látható felső része 1920×1080 px-es PNG-vé készül
   (EuroPhase-arculat, adatforrás, készítő, időpont feliratokkal), előnézettel, szerkeszthető posztszöveggel, letöltéssel és
   a LinkedIn szerkesztőjének megnyitásával, SVG-exporttal, hivatkozásmásolással és másodlagos Reddit-hivatkozással. SEMMI nem megy ki automatikusan: a képet a felhasználó tölti le és csatolja, a posztot
   a felhasználó küldi el. Nincs külső erőforrás, token vagy bejelentkezés.
   A kép előállítása: a fejezet DOM-jának másolata (számított stílusokkal) egy SVG foreignObject-be kerül, ezt rajzoljuk vászonra.
   Ismert korlát: a WebKit (Safari, iOS) a foreignObject-es képet „szennyezettnek” tekinti, ott a PNG nem készíthető. */
(function (root) {
  "use strict";
  var W = 1920, H = 1080, TOP = 92, BOT = 76, PAD = 40;
  var CFG = {
    creator: "Szőke Sándor",
    site: "szokesandor1986.github.io/GridFlow-Analytics-v3",
    linkedinShare: "https://www.linkedin.com/feed/?shareActive=true&text=",
    redditSubmit: "https://www.reddit.com/submit?"
  };
  var SRC = {
    most: ["ENTSO-E Transparency Platform, HUPX, Open-Meteo", "ENTSO-E Transparency Platform, HUPX, Open-Meteo"],
    halozat: ["ENTSO-E Transparency Platform; térkép: ENTSO-E, © OpenStreetMap-közreműködők (ODbL)", "ENTSO-E Transparency Platform; map: ENTSO-E, © OpenStreetMap contributors (ODbL)"],
    eromuvek: ["ENTSO-E Transparency Platform, Global Power Plant Database, © OpenStreetMap-közreműködők", "ENTSO-E Transparency Platform, Global Power Plant Database, © OpenStreetMap contributors"],
    piac: ["HUPX, ENTSO-E Transparency Platform, JAO Publication Tool", "HUPX, ENTSO-E Transparency Platform, JAO Publication Tool"],
    europa: ["ENTSO-E Transparency Platform, Energy-Charts (Fraunhofer ISE, CC BY 4.0)", "ENTSO-E Transparency Platform, Energy-Charts (Fraunhofer ISE, CC BY 4.0)"],
    forgotomeg: ["ENTSO-E történeti adattár; a forgó tömeg becslés, a feltevések a fejezetben", "ENTSO-E historical data; rotational energy is an estimate, assumptions in the chapter"],
    idojaras: ["Open-Meteo (CC BY 4.0), Országos Vízügyi Főigazgatóság (OVF) Aszálymonitoring", "Open-Meteo (CC BY 4.0), National Water Directorate (OVF) drought monitoring"],
    gaz: ["GIE AGSI+ és ALSI, ENTSOG", "GIE AGSI+ and ALSI, ENTSOG"],
    elemzesek: ["ENTSO-E, Energy-Charts, GIE, HUPX – az egyes elemzések szerint", "ENTSO-E, Energy-Charts, GIE, HUPX – per analysis"],
    adattar: ["ENTSO-E Transparency Platform, Energy-Charts, Open-Meteo, GIE", "ENTSO-E Transparency Platform, Energy-Charts, Open-Meteo, GIE"],
    modszertan: ["Az adatforrások és a módszertan a fejezetben", "Data sources and methodology in the chapter"]
  };
  var HASHTAGS = "#villamosenergia #energetika #EuroPhase";
  var MARK_URI = "data:image/png;base64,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";
  var CAM = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" d="M4 8.5h3l1.4-2.2h7.2L17 8.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.4" r="3.6" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';

  function lang() {
    var l = root.GFI18n && root.GFI18n.language;
    if (l !== "en" && l !== "hu") l = (document.documentElement.getAttribute("lang") || "hu").slice(0, 2);
    return l === "en" ? "en" : "hu";
  }
  function tr(hu, en) { return lang() === "en" ? en : hu; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---- tiszta segédfüggvények (tesztelhetők) ---- */
  function source(id, l) { var r = SRC[id] || SRC.modszertan; return l === "en" ? r[1] : r[0]; }
  function permalink(href, id) {   // a nézet állapota (zóna, időszak…) megmarad, a demó jelző nem kerül a megosztott hivatkozásba
    var h = String(href).replace(/#.*$/, ""), q = h.indexOf("?");
    if (q >= 0) {
      var kept = h.slice(q + 1).split("&").filter(function (x) { return x && !/^(demo|lang)(=|$)/.test(x); });
      h = h.slice(0, q) + (kept.length ? "?" + kept.join("&") : "");
    }
    return h + "#" + id;
  }
  function postText(o) {   // o: {title, sub, url, source, lang}
    var en = o.lang === "en";
    var head = o.sub ? o.title + " – " + o.sub : o.title;
    return head + "\n\n" + (en ? "Live view: " : "Élő nézet: ") + o.url + "\n" + (en ? "Source: " : "Adatforrás: ") + o.source + "\n\n" + HASHTAGS;
  }
  function linkedinHref(text) { return CFG.linkedinShare + encodeURIComponent(text); }
  function redditHref(url, title) { return CFG.redditSubmit + "url=" + encodeURIComponent(url) + "&title=" + encodeURIComponent(title); }   // másodlagos: hivatkozásos poszt, kép nélkül
  function fileBase(id, d) { return "europhase-" + id + "-" + d.toISOString().slice(0, 10); }
  // Vektoros export: a EuroPhase-sáv és a láblécfelirat valódi SVG-szöveg, a fejezet tartalma beágyazott (foreignObject-es) kép.
  // o: {pal, reg, title, lines, byLine, metaLine, contentB64}
  function svgDoc(o) {
    var p = o.pal, r = o.reg, w = r.W, h = r.H, f = "-apple-system,Segoe UI,Roboto,Inter,system-ui,sans-serif", y = h - r.bot + 34, t = "", i;
    function tx(x, yy, anchor, size, weight, fill, str) { return '<text x="' + x + '" y="' + yy + '" text-anchor="' + anchor + '" font-size="' + size + '" font-weight="' + weight + '" fill="' + fill + '">' + esc(str) + "</text>"; }
    for (i = 0; i < o.lines.length; i++) t += tx(PAD, y + i * 23, "start", 17, 400, p.muted, o.lines[i]);
    if (!r.portrait) t += tx(w - PAD, y, "end", 17, 600, p.ink2, o.byLine) + tx(w - PAD, y + 23, "end", 17, 400, p.muted, o.metaLine);
    else { y += o.lines.length * 23 + 4; t += tx(PAD, y, "start", 17, 600, p.ink2, o.byLine) + tx(PAD, y + 23, "start", 17, 400, p.muted, o.metaLine); }
    return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" font-family="' + f + '">' +
      "<title>" + esc(o.title) + " – EuroPhase</title>" +
      '<rect width="' + w + '" height="' + h + '" fill="' + p.bg + '"/>' +
      '<image x="' + PAD + '" y="' + TOP + '" width="' + r.aw + '" height="' + r.ah + '" xlink:href="data:image/svg+xml;base64,' + o.contentB64 + '"/>' +
      '<image x="' + PAD + '" y="24" width="44" height="44" xlink:href="' + MARK_URI + '"/>' +
      tx(PAD + 62, 46, "start", 28, 700, p.ink, "EuroPhase") + tx(PAD + 62, 68, "start", 16, 400, p.muted, "European Energy Intelligence") +
      (o.titleLines && o.titleLines.length > 1 ? o.titleLines.map(function (ln, k) { return tx(w - PAD, 44 + k * 24, "end", 18, 600, p.ink2, ln); }).join("") : tx(w - PAD, 55, "end", 22, 600, p.ink2, o.title)) +
      '<line x1="' + PAD + '" y1="' + (h - r.bot + 6) + '" x2="' + (w - PAD) + '" y2="' + (h - r.bot + 6) + '" stroke="' + p.grid + '" stroke-width="2"/>' + t + "</svg>\n";
  }
  // A vászon mérete és tartalmi területe. Keskeny (telefonos) szakaszból álló kép 4:5 álló kép (1080×1350), különben 16:9 (1920×1080).
  function region(secWidth) {
    var por = secWidth < 700, w = por ? 1080 : W, h = por ? 1350 : H, bot = por ? 138 : BOT;
    var aw = w - 2 * PAD, ah = h - TOP - bot, k = aw / Math.max(1, secWidth);
    return { portrait: por, W: w, H: h, bot: bot, k: k, aw: aw, ah: ah, cssH: Math.max(100, Math.floor(ah / k)) };
  }
  function stamp(d) {
    var f = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Budapest", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), o = {};
    f.formatToParts(d).forEach(function (x) { o[x.type] = x.value; });
    return o.year + "-" + o.month + "-" + o.day + " " + o.hour + ":" + o.minute;
  }

  /* ---- DOM → SVG foreignObject ---- */
  var PROPS = ["display", "position", "top", "left", "right", "bottom", "z-index", "float", "clear", "width", "height", "min-width", "max-width", "min-height", "max-height",
    "box-sizing", "margin-top", "margin-right", "margin-bottom", "margin-left", "padding-top", "padding-right", "padding-bottom", "padding-left",
    "border-top-width", "border-right-width", "border-bottom-width", "border-left-width", "border-top-style", "border-right-style", "border-bottom-style", "border-left-style",
    "border-top-color", "border-right-color", "border-bottom-color", "border-left-color",
    "border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius", "overflow-x", "overflow-y",
    "flex-direction", "flex-wrap", "flex-grow", "flex-shrink", "flex-basis", "justify-content", "align-items", "align-self", "align-content", "order", "row-gap", "column-gap",
    "grid-template-columns", "grid-template-rows", "grid-column-start", "grid-column-end", "grid-row-start", "grid-row-end", "grid-auto-flow", "grid-auto-columns", "grid-auto-rows",
    "color", "background-color", "background-image", "background-size", "background-position", "background-repeat", "opacity", "visibility",
    "font-family", "font-size", "font-weight", "font-style", "font-variant-numeric", "font-stretch", "line-height", "letter-spacing", "word-spacing", "text-align", "text-transform",
    "text-decoration-line", "text-decoration-color", "text-overflow", "white-space", "overflow-wrap", "word-break", "vertical-align", "list-style-type", "list-style-position",
    "transform", "transform-origin", "box-shadow", "filter", "mix-blend-mode", "fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-dashoffset", "stroke-linecap", "stroke-linejoin",
    "stroke-opacity", "fill-opacity", "stop-color", "stop-opacity", "text-anchor", "dominant-baseline", "clip-path", "object-fit", "aspect-ratio", "table-layout", "border-collapse", "border-spacing"];

  function styleText(cs, extra) {
    var s = "", i, v;
    for (i = 0; i < PROPS.length; i++) { v = cs.getPropertyValue(PROPS[i]); if (v) s += PROPS[i] + ":" + v + ";"; }
    return s + "animation:none;transition:none;" + (extra || "");
  }
  function pseudo(src, dst, which) {
    var cs = getComputedStyle(src, which), c = cs.getPropertyValue("content");
    if (!c || c === "none" || c === "normal") return;
    var span = dst.ownerDocument.createElement("span"), m = /^"([\s\S]*)"$/.exec(c);
    if (/^(url|counter|attr|open-quote|close-quote)/.test(c)) return;
    span.textContent = m ? m[1].replace(/\\(.)/g, "$1") : "";
    span.setAttribute("style", styleText(cs));
    if (which === "::before") dst.insertBefore(span, dst.firstChild); else dst.appendChild(span);
  }
  function imgData(img) {
    try {
      var c = document.createElement("canvas"); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
      if (!c.width || !c.height) return null;
      c.getContext("2d").drawImage(img, 0, 0); return c.toDataURL("image/png");
    } catch (e) { return null; }
  }
  function cloneStyled(src) {
    var dst = src.cloneNode(false), cs, kids, i, k, drop = [];
    if (src.nodeType !== 1) return dst;
    cs = getComputedStyle(src);
    if (cs.display === "none" || src.hasAttribute("data-gf-nocap") || /^(SCRIPT|STYLE|IFRAME|NOSCRIPT|TEMPLATE|VIDEO|AUDIO)$/.test(src.tagName)) return null;
    if (src.tagName === "CANVAS") {
      var im = document.createElement("img"), u = null;
      try { u = src.toDataURL("image/png"); } catch (e) { /* szennyezett vászon */ }
      if (u) im.setAttribute("src", u);
      im.setAttribute("style", styleText(cs)); return im;
    }
    dst.removeAttribute("id"); dst.removeAttribute("class");
    if (src.tagName === "IMG") { var d = imgData(src); if (d) dst.setAttribute("src", d); }
    dst.setAttribute("style", styleText(cs));
    if (src.tagName === "DETAILS" && !src.open) dst.removeAttribute("open");
    pseudo(src, dst, "::before");
    kids = src.childNodes;
    for (i = 0; i < kids.length; i++) {
      if (kids[i].nodeType === 3) dst.appendChild(kids[i].cloneNode(false));
      else if (kids[i].nodeType === 1) { k = cloneStyled(kids[i]); if (k) dst.appendChild(k); }
    }
    pseudo(src, dst, "::after");
    return dst;
  }
  function renderRegion(sec, width, bg, offset, cssH) {
    var clone = cloneStyled(sec), box, ser;
    clone.style.width = width + "px";
    box = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
    box.setAttribute("style", "width:" + width + "px;height:" + cssH + "px;overflow:hidden;background:" + bg + ";position:relative");
    var inner = document.createElementNS("http://www.w3.org/1999/xhtml", "div");
    inner.setAttribute("style", "width:" + width + "px;transform:translateY(" + (-offset) + "px)");
    inner.appendChild(clone); box.appendChild(inner);
    ser = new XMLSerializer().serializeToString(box);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + cssH + '" viewBox="0 0 ' + width + " " + cssH + '"><foreignObject width="100%" height="100%">' + ser + "</foreignObject></svg>";
  }
  function loadImage(svg, isDataUri) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error("render")); };
      im.src = isDataUri ? svg : "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }

  /* ---- összeállítás ---- */
  function pal() {
    var cs = getComputedStyle(document.documentElement), dark = document.documentElement.getAttribute("data-theme") !== "light";
    function v(n, d) { var x = cs.getPropertyValue(n).trim(); return x || d; }
    return { bg: v("--page", dark ? "#0d0d0d" : "#f9f9f7"), ink: v("--ink", dark ? "#f0efec" : "#0b0b0b"), ink2: v("--ink2", dark ? "#c3c2b7" : "#52514e"), muted: v("--muted", dark ? "#a9a89f" : "#6b6a65"), grid: v("--grid", dark ? "#2c2c2a" : "#e1e0d9"), amber: dark ? "#e0a21b" : "#a86a00" };
  }
  function fit(ctx, text, maxW) {
    var words = String(text).split(" "), lines = [], cur = "", i;
    for (i = 0; i < words.length; i++) {
      var t = cur ? cur + " " + words[i] : words[i];
      if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = t;
    }
    if (cur) lines.push(cur); return lines;
  }
  function compose(contentImg, ctxInfo, markImg) {
    var c = document.createElement("canvas"), g, p = ctxInfo.pal, r = ctxInfo.reg, w = r.W, h = r.H, font = "-apple-system,'Segoe UI',Roboto,Inter,system-ui,sans-serif";
    c.width = w; c.height = h; g = c.getContext("2d");
    g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
    g.drawImage(contentImg, PAD, TOP, r.aw, r.ah);
    // fejléc sáv
    g.drawImage(markImg, PAD, 24, 44, 44);
    g.textBaseline = "middle";
    g.textAlign = "left"; g.fillStyle = p.ink; g.font = "700 28px " + font; g.fillText("EuroPhase", PAD + 62, 38);
    g.fillStyle = p.muted; g.font = "400 16px " + font; g.fillText("European Energy Intelligence", PAD + 62, 63);
    // a cím a márkanév mellé fér: ha egy sorban nem megy, kisebb betűvel két sor (a hosszabb vége „…”)
    var tMax = w - 2 * PAD - 62 - 300, titles;
    g.textAlign = "right"; g.fillStyle = p.ink2; g.font = "600 22px " + font; titles = fit(g, ctxInfo.title, tMax);
    if (titles.length > 1) {
      g.font = "600 18px " + font; titles = fit(g, ctxInfo.title, tMax);
      if (titles.length > 2) titles = [titles[0], titles[1] + "…"];
      titles.forEach(function (ln, i) { g.fillText(ln, w - PAD, 36 + i * 24); });
    } else g.fillText(ctxInfo.title, w - PAD, 47);
    c.gfTitle = titles;
    g.strokeStyle = p.grid; g.lineWidth = 2; g.beginPath(); g.moveTo(PAD, h - r.bot + 6); g.lineTo(w - PAD, h - r.bot + 6); g.stroke();
    // lábléc sáv
    g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = p.muted; g.font = "400 17px " + font;
    var y = h - r.bot + 34, lines;
    c.gfLines = fit(g, ctxInfo.sourceLine, w - 2 * PAD - (r.portrait ? 0 : 620)).slice(0, 2);
    if (!r.portrait) {
      lines = fit(g, ctxInfo.sourceLine, w - 2 * PAD - 620).slice(0, 2);
      lines.forEach(function (ln, i) { g.fillText(ln, PAD, y + i * 23); });
      g.textAlign = "right"; g.fillStyle = p.ink2; g.font = "600 17px " + font; g.fillText(ctxInfo.byLine, w - PAD, y);
      g.fillStyle = p.muted; g.font = "400 17px " + font; g.fillText(ctxInfo.metaLine, w - PAD, y + 23);
    } else {
      lines = fit(g, ctxInfo.sourceLine, w - 2 * PAD).slice(0, 2);
      lines.forEach(function (ln, i) { g.fillText(ln, PAD, y + i * 23); });
      y += lines.length * 23 + 4;
      g.fillStyle = p.ink2; g.font = "600 17px " + font; g.fillText(ctxInfo.byLine, PAD, y);
      g.fillStyle = p.muted; g.font = "400 17px " + font; g.fillText(ctxInfo.metaLine, PAD, y + 23);
    }
    return c;
  }
  function defaultOffset(sec) { return Math.max(0, Math.round(parseFloat(getComputedStyle(sec).paddingTop) || 0) - 28); }
  /* ---- mit osztunk meg: fejezet vagy elemzés ---- */
  function chapterInfo(sec, l, href) {
    var h2 = sec.querySelector(".sec-head h2"), sub = sec.querySelector(".sec-head .sec-sub"), src = source(sec.id, l);
    var cited = sec.id === "gaz" && sec.querySelector("[data-entsog]");     // ENTSOG: a letöltés napjával idézendő
    if (cited) src = src.replace("ENTSOG", cited.getAttribute("data-entsog"));
    return { id: sec.id, title: h2 ? h2.textContent.trim() : sec.id, sub: sub ? sub.textContent.trim() : "", url: permalink(href, sec.id),
      source: src, sourceLine: (l === "en" ? "Source: " : "Adatforrás: ") + src, pending: ".mod > .hint" };
  }
  // o: {title, meta: [időszak, adatok állása, forrás] a lap pillanatnyi nyelvén, href, demo, lang}
  function analysisInfo(o) {
    var url = permalink(o.href, "").replace(/#.*$/, ""), name = url.replace(/\?.*$/, "").replace(/^.*\//, "").replace(/\.html$/, "");
    var m = o.meta || [], en = o.lang === "en", mark = o.demo ? (en ? "DEMO data · " : "DEMO adat · ") : "";
    var src = m[2] || (en ? "Sources: listed in the analysis" : "Adatforrás: az elemzésben felsorolva");     // forrást nem találunk ki
    var rest = [m[0], m[1]].filter(Boolean);
    return { id: "elemzes-" + name, title: o.title || name, sub: "", url: url,
      source: mark + [src.replace(/^[^:]+:\s*/, "")].concat(rest).join(" · "),
      sourceLine: mark + [src].concat(rest).join(" · "), pending: "#body > .hint", skip: "header.an-hero" };
  }
  function readAnalysis(box, l) {
    var h1 = box.querySelector(".an-hero h1, .an-hero .mod-title"), meta = box.querySelector(".an-hero .an-meta"), holder = box.closest("[data-analysis]"), banners = box.querySelector("#banners");
    var spans = meta ? [].filter.call(meta.children, function (x) { return !x.classList.contains("an-chips"); }).map(function (x) { return x.textContent.replace(/\s+/g, " ").trim(); }) : [];
    return analysisInfo({ title: h1 ? h1.textContent.trim() : "", meta: spans, lang: l,
      href: holder ? new URL(holder.getAttribute("data-analysis"), location.href).href : location.href,      // a főoldalon belül is az elemzés saját címe
      demo: new URLSearchParams(location.search).has("demo") || !!(banners && /demo/i.test(banners.textContent)) });
  }

  function build(sec, offset, info0) {
    var l = lang(), ci = info0 || chapterInfo(sec, l, location.href), id = ci.id;
    var width = Math.round(sec.getBoundingClientRect().width), reg = region(width), p = pal();
    // elemzésnél a fejléc nem kerül a képbe (a cím a kép tetején, a forrás és az időszak a láblécben van); a demó- és elavultadat-jelzés marad
    var hidden = ci.skip ? [].slice.call(sec.querySelectorAll(ci.skip)) : [];
    var max = Math.max(0, Math.round(sec.getBoundingClientRect().height) - reg.cssH), off = Math.min(Math.max(0, (offset == null ? defaultOffset(sec) : offset) | 0), max);
    var svg, d = new Date();
    hidden.forEach(function (n) { n.setAttribute("data-gf-nocap", ""); });
    try { svg = renderRegion(sec, width, p.bg, off, reg.cssH); } finally { hidden.forEach(function (n) { n.removeAttribute("data-gf-nocap"); }); }
    return Promise.all([loadImage(svg), loadImage(MARK_URI, true)]).then(function (images) {
      var im = images[0];
      var info = {
        pal: p, reg: reg, title: ci.title,
        sourceLine: ci.sourceLine,
        byLine: tr("Készítette: ", "By ") + CFG.creator,
        metaLine: stamp(d) + " (" + tr("budapesti idő", "Budapest time") + ") · " + CFG.site
      }, canvas = compose(im, info, images[1]);
      return { canvas: canvas, max: max, offset: off, title: info.title, sub: ci.sub, id: id, date: d,
        svg: function () { return svgDoc({ pal: p, reg: reg, title: info.title, titleLines: canvas.gfTitle, lines: canvas.gfLines, byLine: info.byLine, metaLine: info.metaLine, contentB64: btoa(unescape(encodeURIComponent(svg))) }); } };
    });
  }

  /* ---- felület ---- */
  var dlg = null, lastFocus = null, cur = null, timer = null;
  function el(tag, attrs, html) { var e = document.createElement(tag), k; for (k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function close() {
    if (!dlg) return; dlg.remove(); dlg = null; document.removeEventListener("keydown", onKey, true);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab" || !dlg) return;
    var f = [].slice.call(dlg.querySelectorAll("button:not([disabled]),a[href],textarea,input")).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  function fileName(id) { return fileBase(id, new Date()) + ".png"; }
  function open(sec, btn, info) {
    close(); lastFocus = btn;
    var l = lang(), ci = info || chapterInfo(sec, l, location.href);
    dlg = el("div", { "class": "gfsh-ov", "data-gf-nocap": "" },
      '<div class="gfsh" role="dialog" aria-modal="true" aria-labelledby="gfshT">' +
      '<div class="gfsh-h"><h2 id="gfshT">' + esc(tr("Kép és megosztás", "Image and sharing")) + '</h2><button type="button" class="gfsh-x" data-act="close" aria-label="' + esc(tr("Bezárás", "Close")) + '">×</button></div>' +
      '<div class="gfsh-pv" aria-live="polite"><p class="gfsh-wait">' + esc(tr("A kép készül…", "Rendering the image…")) + '</p></div>' +
      '<label class="gfsh-off" hidden><span>' + esc(tr("Kivágás helye a fejezetben", "Position of the crop in the chapter")) + '</span><input type="range" min="0" max="0" value="0" data-act="off"></label>' +
      '<label class="gfsh-tl" for="gfshTxt">' + esc(tr("Posztszöveg (szerkeszthető)", "Post text (editable)")) + '</label>' +
      '<textarea id="gfshTxt" rows="6"></textarea>' +
      '<div class="gfsh-bt"><button type="button" class="gfsh-p" data-act="dl" disabled>' + esc(tr("PNG letöltése", "Download PNG")) + '</button>' +
      '<a class="gfsh-b" data-act="li" target="_blank" rel="noopener noreferrer">' + esc(tr("LinkedIn megnyitása", "Open LinkedIn")) + '</a>' +
      '<button type="button" class="gfsh-b" data-act="svg" disabled>' + esc(tr("SVG letöltése", "Download SVG")) + '</button>' +
      '<button type="button" class="gfsh-b" data-act="copy">' + esc(tr("Szöveg másolása", "Copy text")) + '</button>' +
      '<button type="button" class="gfsh-b" data-act="link">' + esc(tr("Hivatkozás másolása", "Copy link")) + '</button>' +
      '<a class="gfsh-b" data-act="rd" target="_blank" rel="noopener noreferrer">' + esc(tr("Reddit (hivatkozás)", "Reddit (link)")) + '</a>' +
      '<button type="button" class="gfsh-b" data-act="share" hidden>' + esc(tr("Megosztás…", "Share…")) + '</button></div>' +
      '<p class="gfsh-note" role="status"></p>' +
      '<p class="gfsh-hint">' + esc(tr("Nincs automatikus közzététel: töltsd le a képet, a LinkedIn szerkesztőjében csatold (kép ikon), és te küldöd el a posztot. Céges oldalon a „Közzététel mint” menüben válaszd ki az oldalt.", "Nothing is published automatically: download the image, attach it in the LinkedIn editor (image icon) and you send the post yourself. For a company page, pick the page in the “Post as” menu.")) + '</p>' +
      '</div>');
    document.body.appendChild(dlg); document.addEventListener("keydown", onKey, true);
    dlg.addEventListener("click", function (e) { if (e.target === dlg) close(); });
    var ta = dlg.querySelector("textarea"), note = dlg.querySelector(".gfsh-note"), range = dlg.querySelector("input"), li = dlg.querySelector('[data-act="li"]'), rd = dlg.querySelector('[data-act="rd"]'), plink = ci.url;
    dlg.querySelector('[data-act="close"]').focus();
    function say(t) { note.textContent = t; }
    function refreshLi() { li.setAttribute("href", linkedinHref(ta.value)); }
    function clip(txt, ok, manual) { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { say(ok); }, function () { say(manual + " " + txt); }); }
    function render(offset) {
      var dl = dlg && dlg.querySelector('[data-act="dl"]'), sv = dlg && dlg.querySelector('[data-act="svg"]'); if (dl) dl.disabled = true; if (sv) sv.disabled = true;
      return build(sec, offset, ci).then(function (r) {
        if (!dlg) return; cur = r;
        var pv = dlg.querySelector(".gfsh-pv"), url = r.canvas.toDataURL("image/png");   // szennyezett vászonnál itt kivétel
        pv.innerHTML = ""; pv.appendChild(el("img", { src: url, alt: tr("A kész kép előnézete: ", "Preview of the finished image: ") + r.title }));
        range.max = r.max; range.value = r.offset; dlg.querySelector(".gfsh-off").hidden = r.max < 40;
        dl.disabled = false; sv.disabled = false; say("");
      }).catch(function () {
        if (!dlg) return;
        dlg.querySelector(".gfsh-pv").innerHTML = '<p class="gfsh-wait">' + esc(tr("A kép ebben a böngészőben nem készíthető el (Safari/iOS korlát). Használd a készülék képernyőképét, a posztszöveg és a LinkedIn-gomb így is működik.", "The image cannot be created in this browser (Safari/iOS limitation). Use the device screenshot; the post text and the LinkedIn button still work.")) + "</p>";
      });
    }
    ta.value = postText({ title: ci.title, sub: ci.sub, url: ci.url, source: ci.source, lang: l });
    rd.setAttribute("href", redditHref(plink, ta.value.split("\n")[0].slice(0, 290)));
    refreshLi(); ta.addEventListener("input", refreshLi);
    dlg.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("[data-act]"); if (!a) return; var act = a.getAttribute("data-act");
      if (act === "close") close();
      else if (act === "copy") { (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(function () { say(tr("A szöveg a vágólapon.", "Text copied.")); }, function () { ta.select(); say(tr("Jelöld ki és másold a szöveget (Ctrl+C).", "Select and copy the text (Ctrl+C).")); }); }
      else if (act === "link") clip(plink, tr("A hivatkozás a vágólapon.", "Link copied."), tr("Másold ki a hivatkozást:", "Copy the link:"));
      else if (act === "svg" && cur) {
        var sb = new Blob([cur.svg()], { type: "image/svg+xml" }), su = URL.createObjectURL(sb), sx = el("a", { href: su, download: fileBase(cur.id, new Date()) + ".svg" });
        document.body.appendChild(sx); sx.click(); sx.remove(); setTimeout(function () { URL.revokeObjectURL(su); }, 4000);
        say(tr("Az SVG letöltődött (böngészőben és a legtöbb megjelenítőben nyílik; a tartalom beágyazott kép).", "SVG downloaded (opens in browsers and most viewers; the content is an embedded image)."));
      } else if (act === "dl" && cur) {
        cur.canvas.toBlob(function (b) {
          var u = URL.createObjectURL(b), x = el("a", { href: u, download: fileName(cur.id) }); document.body.appendChild(x); x.click(); x.remove();
          setTimeout(function () { URL.revokeObjectURL(u); }, 4000); say(tr("A PNG letöltődött. Csatold a LinkedIn-posztodhoz.", "PNG downloaded. Attach it to your LinkedIn post."));
        }, "image/png");
      } else if (act === "share" && cur) {
        cur.canvas.toBlob(function (b) {
          var f = new File([b], fileName(cur.id), { type: "image/png" });
          navigator.share({ files: [f], text: ta.value }).catch(function () { /* mégse */ });
        }, "image/png");
      }
    });
    range.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { render(+range.value); }, 250); });
    if (navigator.canShare && navigator.canShare({ files: [new File([new Blob(["x"])], "x.png", { type: "image/png" })] })) dlg.querySelector('[data-act="share"]').hidden = false;
    if (sec.querySelector(ci.pending)) say(tr("A tartalom még töltődik, a kép üres részt is tartalmazhat.", "The content is still loading; the image may contain empty parts."));
    // a rajzolás a párbeszédablak megjelenése után indul
    setTimeout(function () { render(null); }, 60);
  }

  function labelAnalysis(b) { var t = tr("Kép készítése erről az elemzésről", "Create an image of this analysis"); b.setAttribute("aria-label", t); b.setAttribute("title", t); }
  function mount() {
    [].forEach.call(document.querySelectorAll("main section.spa-sec > .sec-head"), function (head) {
      if (head.querySelector(".gf-cam")) return;
      var sec = head.parentNode, b = el("button", { type: "button", "class": "gf-cam", "data-gf-nocap": "" }, CAM);
      function lab() { var t = tr("Kép készítése erről a fejezetről", "Create an image of this chapter"); b.setAttribute("aria-label", t); b.setAttribute("title", t); }
      lab(); document.addEventListener("gf-language", lab);
      b.addEventListener("click", function () { open(sec, b); });
      head.appendChild(b);
    });
    // elemzés-oldalak (külön megnyitva és a főoldalon belül): a gomb az elemzés fejlécében
    [].forEach.call(document.querySelectorAll("main.an header.an-hero, .an-inline header.an-hero"), function (head) {
      if (head.querySelector(".gf-cam")) return;
      var box = head.closest("main.an, .an-inline"), b = el("button", { type: "button", "class": "gf-cam", "data-gf-nocap": "", "data-kind": "analysis" }, CAM);
      labelAnalysis(b);
      b.addEventListener("click", function () { open(box, b, readAnalysis(box, lang())); });
      head.classList.add("has-cam"); head.appendChild(b);
    });
  }
  root.GFShare = { analysisInfo: analysisInfo, source: source, permalink: permalink, postText: postText, linkedinHref: linkedinHref, redditHref: redditHref, svgDoc: svgDoc, fileBase: fileBase, region: region, stamp: stamp, defaultOffset: defaultOffset, mount: mount, open: open, config: CFG };
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
    // egyetlen figyelő az elemzés-gombokhoz: az egyoldalas nézetben az elemzés újra és újra megnyílhat
    document.addEventListener("gf-language", function () { [].forEach.call(document.querySelectorAll('.gf-cam[data-kind="analysis"]'), labelAnalysis); });
    if (root.MutationObserver) new MutationObserver(function () { mount(); }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  }
})(typeof window !== "undefined" ? window : globalThis);
