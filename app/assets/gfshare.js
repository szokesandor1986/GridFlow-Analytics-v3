/* GridFlow – kép készítése és megosztás előkészítése (global GFShare).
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
    site: "europhase.eu",
    linkedinShare: "https://www.linkedin.com/feed/?shareActive=true&text=",
    redditSubmit: "https://www.reddit.com/submit?"
  };
  var SRC = {
    "egy-nap": ["ENTSO-E Transparency Platform; térkép: Natural Earth; napállás: számított", "ENTSO-E Transparency Platform; map: Natural Earth; sun position: calculated"],
    "nap-tanulsag": ["ENTSO-E Transparency Platform; napállás: számított", "ENTSO-E Transparency Platform; sun position: calculated"],
    eromuterkep: ["powerplantmatching (CC BY 4.0), © OpenStreetMap-közreműködők", "powerplantmatching (CC BY 4.0), © OpenStreetMap contributors"],
    hol: ["powerplantmatching (CC BY 4.0), © OpenStreetMap-közreműködők", "powerplantmatching (CC BY 4.0), © OpenStreetMap contributors"],
    termeles: ["ENTSO-E Transparency Platform", "ENTSO-E Transparency Platform"],
    katalogus: ["EuroPhase, elvi rajzok; powerplantmatching (CC BY 4.0)", "EuroPhase, conceptual drawings; powerplantmatching (CC BY 4.0)"],
    engHead: ["EuroPhase, szemléltető példagép", "EuroPhase, illustrative example machine"],
    elonyok: ["EuroPhase", "EuroPhase"],
    most: ["ENTSO-E Transparency Platform, HUPX, Open-Meteo", "ENTSO-E Transparency Platform, HUPX, Open-Meteo"],
    halozat: ["ENTSO-E Transparency Platform; térkép: ENTSO-E, © OpenStreetMap-közreműködők (ODbL)", "ENTSO-E Transparency Platform; map: ENTSO-E, © OpenStreetMap contributors (ODbL)"],
    eromuvek: ["ENTSO-E Transparency Platform, Global Power Plant Database, © OpenStreetMap-közreműködők", "ENTSO-E Transparency Platform, Global Power Plant Database, © OpenStreetMap contributors"],
    piac: ["HUPX, ENTSO-E Transparency Platform, JAO Publication Tool", "HUPX, ENTSO-E Transparency Platform, JAO Publication Tool"],
    "europa-most": ["ENTSO-E Transparency Platform, Energy-Charts (Fraunhofer ISE, CC BY 4.0); térkép: Natural Earth", "ENTSO-E Transparency Platform, Energy-Charts (Fraunhofer ISE, CC BY 4.0); map: Natural Earth"],
    orszaglapok: ["ENTSO-E Transparency Platform; erőművek: powerplantmatching (CC BY 4.0), Magyarország: OpenStreetMap; térkép: Natural Earth", "ENTSO-E Transparency Platform; plants: powerplantmatching (CC BY 4.0), Hungary: OpenStreetMap; map: Natural Earth"],
    kulonos: ["ENTSO-E Transparency Platform", "ENTSO-E Transparency Platform"],
    europa: ["ENTSO-E Transparency Platform, Energy-Charts (Fraunhofer ISE, CC BY 4.0)", "ENTSO-E Transparency Platform, Energy-Charts (Fraunhofer ISE, CC BY 4.0)"],
    forgotomeg: ["ENTSO-E történeti adattár; a forgó tömeg becslés, a feltevések a fejezetben", "ENTSO-E historical data; rotational energy is an estimate, assumptions in the chapter"],
    idojaras: ["Open-Meteo (CC BY 4.0), Országos Vízügyi Főigazgatóság (OVF) Aszálymonitoring", "Open-Meteo (CC BY 4.0), National Water Directorate (OVF) drought monitoring"],
    gaz: ["GIE AGSI+ és ALSI, ENTSOG", "GIE AGSI+ and ALSI, ENTSOG"],
    rampak: ["ENTSO-E Transparency Platform", "ENTSO-E Transparency Platform"],
    elemzesek: ["ENTSO-E, Energy-Charts, GIE, HUPX – az egyes elemzések szerint", "ENTSO-E, Energy-Charts, GIE, HUPX – per analysis"],
    adattar: ["ENTSO-E Transparency Platform, Energy-Charts, Open-Meteo, GIE", "ENTSO-E Transparency Platform, Energy-Charts, Open-Meteo, GIE"],
    modszertan: ["Az adatforrások és a módszertan a fejezetben", "Data sources and methodology in the chapter"]
  };
  var HASHTAGS = "#villamosenergia #energetika #EuroPhase";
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
    return head + "\n\n" + (en ? "Live view: " : "Élő nézet: ") + o.url + "\n" + (/^(Forrás|Source): /.test(o.source) ? "" : en ? "Source: " : "Adatforrás: ") + o.source + "\n\n" + HASHTAGS;
  }
  function linkedinHref(text) { return CFG.linkedinShare + encodeURIComponent(text); }
  function redditHref(url, title) { return CFG.redditSubmit + "url=" + encodeURIComponent(url) + "&title=" + encodeURIComponent(title); }   // másodlagos: hivatkozásos poszt, kép nélkül
  function fileBase(id, d) { return "europhase-" + id + "-" + d.toISOString().slice(0, 10); }
  // EuroPhase jel: ugyanaz a vektor, mint az assets/europhase-icon.svg (négyzetes kivágás).
  var MARK = { x: -5.2, y: 6.3, side: 245.5, bg: "#01122a", paths: [["#03fafc", "M206.1 89.8C201.5 89.1 197.2 85.8 187.5 75.6C178.3 65.8 174 61.9 166.6 56.7C161.4 53 153 48.4 148.2 46.7C147.5 46.4 146.3 46 145.5 45.7C143.8 45.1 141.3 44.3 139.1 43.8C138.2 43.6 137.2 43.3 136.9 43.2C136.6 43.1 135.5 42.9 134.5 42.7C133.5 42.5 132 42.3 131.1 42.1C125.4 41.1 117 40.7 111.1 41.4C109 41.6 106.9 41.8 106.3 41.8C105.8 41.8 104.6 42 103.7 42.2C102.8 42.4 101.3 42.7 100.4 42.8C99.5 42.9 98.2 43.2 97.5 43.4C96.7 43.6 95.9 43.8 95.7 43.8C95.4 43.8 94.7 44 94 44.2C93.4 44.4 92.5 44.7 91.9 44.8C91.3 44.9 90.6 45.1 90.2 45.3C89.8 45.4 88.4 45.9 87.1 46.3C70.8 51.4 53.7 61.9 37.2 76.7C31.1 82.2 30.7 82.2 34.1 76.8C46.1 57.6 64.8 42.4 85.7 34.8C90.5 33 91.4 32.7 93.4 32.2C95.9 31.6 97.4 31.2 99.3 30.7C100.3 30.4 101.5 30.2 101.9 30.2C102.4 30.2 103.4 30 104.2 29.8C105 29.6 106.9 29.3 108.4 29.2C109.9 29.1 112.3 28.9 113.8 28.7C117.2 28.3 120.1 28.3 123.9 28.7C125.5 28.9 128.1 29.1 129.6 29.2C131.1 29.3 133 29.6 133.9 29.8C134.8 30 135.8 30.2 136.3 30.2C136.7 30.2 137.9 30.4 138.9 30.7C141.2 31.3 143 31.8 144.5 32.1C145.2 32.3 147.1 32.9 148.8 33.5C151.7 34.5 152.7 34.9 156.2 36.3C161.8 38.5 170.5 43.5 176.4 47.9C180.7 51.1 183.6 53.5 187.7 57.7C196 65.9 201.8 74.1 207.2 84.9C208.3 87.1 209 88.8 209.1 89.2L209.1 89.9L208.1 89.9C207.6 89.9 206.7 89.9 206.1 89.8Z"], ["#9be5fa", "M159.1 138.8C150.1 137.7 141.3 133.8 133.1 127.2C129.3 124.2 126.7 121.6 116.6 110.7C105.7 99.1 96.6 92.9 85 89.5C79.9 88 71.7 88 65.7 89.4C64.8 89.6 63.8 89.8 63.4 89.9C50 92.5 30 107.5 19.6 122.8C17.7 125.5 17 125.5 17.3 122.5C18.4 111.8 19.6 107.7 23.3 102.6C30.5 92.4 45.4 81.9 58.5 77.7C62.2 76.5 63.4 76.2 65 76C65.8 75.9 67 75.6 67.6 75.4C69.3 74.9 81.8 74.9 84 75.5C84.8 75.7 86 75.9 86.7 76C89.6 76.5 95.6 78.6 99.6 80.6C109 85.2 117.3 92.1 127.8 104C149.3 128.2 166.7 132 188.7 117.3C194 113.8 198.8 109.6 206.1 102.3C212.3 96.1 212.3 96.1 212.9 98.2C213 98.5 213.2 99.4 213.5 100.3C214 102 214.7 104.6 215.4 107.5C216 110.1 216.1 109.9 210.7 115.3C198.4 127.6 185.8 135.5 175.1 137.7C174.3 137.9 172.9 138.2 171.9 138.4C169.9 138.9 161.9 139.1 159.1 138.8Z"], ["#07caaf", "M112.7 229.7C112.3 229.6 110.8 229.5 109.4 229.3C108 229.1 106.4 229 105.7 228.9C105 228.8 103 228.5 101.1 228.1C99.2 227.7 97.1 227.2 96.4 227.1C94 226.7 87.3 224.4 82.9 222.7C63.4 214.9 45.4 199.6 34.1 181.3C28.9 173 28.8 172.4 31.3 172.7C37.6 173.4 43.3 177.1 54.9 187.8C68.9 200.8 76.4 206 88.6 211.2C91.7 212.5 99.5 215 100.5 215C100.7 215 101.4 215.1 102 215.3C109.1 217.3 124.2 217.9 131.3 216.6C131.8 216.5 133.3 216.3 134.5 216.1C135.7 215.9 137 215.7 137.4 215.6C137.8 215.5 138.9 215.2 139.8 215C143.4 214.2 144.8 213.9 149.3 212.4C151.2 211.7 152.7 211.2 154.2 210.6C154.7 210.4 156 209.9 157.2 209.4C158.3 209 159.4 208.5 159.6 208.4C159.7 208.3 161.9 207.3 164.3 206.1C173.7 201.5 183.3 195.4 194.7 186.6C200.6 182.1 201.3 182 198.6 186C192.5 194.8 184.5 203.3 176.4 209.5C174.6 210.9 167.2 216 167 216C166.9 216 165.8 216.6 164.6 217.3C157.1 221.6 145.2 226.3 140 227.1C139.5 227.2 138.8 227.4 138.4 227.5C138 227.6 136.9 227.9 136.1 228C135.2 228.1 133.6 228.4 132.6 228.6C128.5 229.4 116.7 230.1 112.7 229.7ZM154.4 189.9C154 189.8 153 189.7 152.2 189.5C151.4 189.3 149.9 189.1 149 188.9C144.6 188.1 141.3 187.1 135.4 184.5C132.1 183 124.8 178.5 121.6 176C121 175.5 119.9 174.6 119.1 174C116.8 172.3 114.5 170.1 107.5 163.4C94.9 151.3 91.2 148.3 83.1 143.9C74 138.9 61.4 137.5 53.3 140.6C52.8 140.8 51.5 141.3 50.6 141.6C49.7 142 48.5 142.4 48.1 142.7C47.7 142.9 46.7 143.5 45.9 143.9C40.6 146.7 35.7 150.7 29.1 157.4C26.5 160.1 24.8 161.6 24.6 161.6C24 161.5 23 158.9 21.5 153.7C21.2 152.7 20.8 151.1 20.5 150.2C19.8 147.8 19.8 147.8 23 144.5C32.4 135 45 127.3 53.5 125.9C53.9 125.8 55 125.6 55.9 125.4C58.4 124.8 63.8 124.6 67.5 124.8C71.1 125 71.2 125.1 74.5 125.8C80.7 127.3 84.3 128.6 89.5 131.5C97.2 135.7 103.3 140.4 113.5 150.4C124.1 160.8 129.3 165 136.1 169C152.5 178.6 167.6 178.3 183.8 168.1C186 166.7 187.6 165.5 190.9 163C198.6 157.1 209.3 145.4 215.5 136.1C217.3 133.4 218.1 133.3 217.9 135.9C217.7 138.1 216.8 144.5 216.5 145.6C216.4 146.2 216.1 147.4 216 148.1C215.9 148.9 215.5 150.5 215.1 151.5C214.7 152.6 214.2 153.9 214.1 154.3C210.5 164.3 197.1 177.2 183.4 183.9C176.9 187.1 171.5 188.8 164 189.8C162.8 190 156 190 154.4 189.9Z"]] };
  function markSvg(x, y, size) {
    return '<svg x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '" viewBox="' + [MARK.x, MARK.y, MARK.side, MARK.side].join(" ") + '">' +
      '<rect x="' + MARK.x + '" y="' + MARK.y + '" width="' + MARK.side + '" height="' + MARK.side + '" rx="' + (MARK.side * 0.22).toFixed(1) + '" fill="' + MARK.bg + '"/>' +
      MARK.paths.map(function (m) { return '<path fill="' + m[0] + '" d="' + m[1] + '"/>'; }).join("") + "</svg>";
  }
  function drawMark(g, x, y, size) {
    var k = size / MARK.side;
    g.save(); g.translate(x, y); g.scale(k, k); g.translate(-MARK.x, -MARK.y);
    g.fillStyle = MARK.bg; g.beginPath(); g.roundRect ? g.roundRect(MARK.x, MARK.y, MARK.side, MARK.side, MARK.side * 0.22) : g.rect(MARK.x, MARK.y, MARK.side, MARK.side); g.fill();
    MARK.paths.forEach(function (m) { g.fillStyle = m[0]; g.fill(new Path2D(m[1])); });
    g.restore();
  }
  // Vektoros export: a GridFlow-sáv és a láblécfelirat valódi SVG-szöveg, a fejezet tartalma beágyazott (foreignObject-es) kép.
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
      markSvg(PAD, 24, 44) +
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
    "stroke-opacity", "fill-opacity", "paint-order", "vector-effect", "stop-color", "stop-opacity", "text-anchor", "dominant-baseline", "clip-path", "object-fit", "aspect-ratio", "table-layout", "border-collapse", "border-spacing"];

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
    var def = src.ownerSVGElement && /^(defs|pattern|mask|clipPath|marker|linearGradient|radialGradient|symbol)$/.test(src.tagName);   // nem látszanak, de a rajz hivatkozik rájuk
    if ((cs.display === "none" && !def) || src.hasAttribute("data-gf-nocap") || /^(SCRIPT|STYLE|IFRAME|NOSCRIPT|TEMPLATE|VIDEO|AUDIO)$/.test(src.tagName)) return null;
    if (src.tagName === "CANVAS") {
      var im = document.createElement("img"), u = null;
      try { u = src.toDataURL("image/png"); } catch (e) { /* szennyezett vászon */ }
      if (u) im.setAttribute("src", u);
      im.setAttribute("style", styleText(cs)); return im;
    }
    if (!src.ownerSVGElement) dst.removeAttribute("id");
    dst.removeAttribute("class");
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
  function loadImage(svg) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error("render")); };
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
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
  function compose(contentImg, ctxInfo) {
    var c = document.createElement("canvas"), g, p = ctxInfo.pal, r = ctxInfo.reg, w = r.W, h = r.H, font = "-apple-system,'Segoe UI',Roboto,Inter,system-ui,sans-serif";
    c.width = w; c.height = h; g = c.getContext("2d");
    g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
    g.drawImage(contentImg, PAD, TOP, r.aw, r.ah);
    // fejléc sáv
    drawMark(g, PAD, 24, 44);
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
    var h2 = sec.querySelector(".sec-head :is(h1,h2)"), sub = sec.querySelector(".sec-head .sec-sub"), src = source(sec.id, l);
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
      href: holder ? new URL(root.GF && root.GF.at ? root.GF.at(holder.getAttribute("data-analysis")) : holder.getAttribute("data-analysis"), location.href).href : location.href,      // a főoldalon belül is az elemzés saját címe
      demo: new URLSearchParams(location.search).has("demo") || !!(banners && /demo/i.test(banners.textContent)) });
  }

  function build(sec, offset, info0) {
    if (root.GF && root.GF.flush) root.GF.flush();   // az elhalasztott újrarajzolások a képre már elkészülnek
    var l = lang(), ci = info0 || chapterInfo(sec, l, location.href), id = ci.id;
    var width = Math.round(sec.getBoundingClientRect().width), reg = region(width), p = pal();
    // elemzésnél a fejléc nem kerül a képbe (a cím a kép tetején, a forrás és az időszak a láblécben van); a demó- és elavultadat-jelzés marad
    var hidden = ci.skip ? [].slice.call(sec.querySelectorAll(ci.skip)) : [];
    var max = Math.max(0, Math.round(sec.getBoundingClientRect().height) - reg.cssH), off = Math.min(Math.max(0, (offset == null ? defaultOffset(sec) : offset) | 0), max);
    var svg, d = new Date();
    hidden.forEach(function (n) { n.setAttribute("data-gf-nocap", ""); });
    try { svg = renderRegion(sec, width, p.bg, off, reg.cssH); } finally { hidden.forEach(function (n) { n.removeAttribute("data-gf-nocap"); }); }
    return loadImage(svg).then(function (im) {
      var info = {
        pal: p, reg: reg, title: ci.title,
        sourceLine: ci.sourceLine,
        byLine: tr("Készítette: ", "By ") + CFG.creator,
        metaLine: stamp(d) + " (" + tr("budapesti idő", "Budapest time") + ") · " + CFG.site
      }, canvas = compose(im, info);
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
    [].forEach.call(document.querySelectorAll("main section.spa-sec > .sec-head, main section.spa-sec > .eu-fig > .sec-head"), function (head) {
      if (head.querySelector(".gf-cam")) return;
      var sec = head.closest("section"), b = el("button", { type: "button", "class": "gf-cam", "data-gf-nocap": "" }, CAM);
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
  root.GFShare = { analysisInfo: analysisInfo, source: source, permalink: permalink, postText: postText, linkedinHref: linkedinHref, redditHref: redditHref, svgDoc: svgDoc, fileBase: fileBase, region: region, stamp: stamp, defaultOffset: defaultOffset, mark: drawMark, mount: mount, open: open, config: CFG };
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
    // egyetlen figyelő az elemzés-gombokhoz: az egyoldalas nézetben az elemzés újra és újra megnyílhat
    document.addEventListener("gf-language", function () { [].forEach.call(document.querySelectorAll('.gf-cam[data-kind="analysis"]'), labelAnalysis); });
    if (root.MutationObserver) new MutationObserver(function () { mount(); }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  }
})(typeof window !== "undefined" ? window : globalThis);
