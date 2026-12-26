/* Látványterv (E03) – közös rajzoló. Csak a terv kipróbálásához készült, éles oldal nem tölti be.
   Adat: adat.js (egy valódi nap), határok: terkep.js. Hiányzó érték: sraffozott terület és „nincs adat”, soha nem 0. */
(function () {
  "use strict";
  var D = window.TERV, G = window.TERV_MAP, $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var nf = function (v, d) { return v == null ? "–" : new Intl.NumberFormat("hu-HU", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(v); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var dark = function () { return document.documentElement.dataset.theme !== "light"; }, small = function () { return innerWidth <= 760; };
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var q = new URLSearchParams(location.search), HOUR = 20;
  var hh = function (h) { return (h < 10 ? "0" : "") + h + ":00"; };
  var FUEL = { nuclear: "Atomenergia", hydro: "Vízenergia", wind: "Szél", solar: "Nap", bio: "Biomassza", gas: "Földgáz", coal: "Szén", other: "Egyéb" };
  var ORDER = ["nuclear", "hydro", "wind", "solar", "bio", "gas", "coal", "other"];
  var NM = D.names, SUB = { NO_1: "Norvégia, NO1", NO_2: "Norvégia, NO2", NO_3: "Norvégia, NO3", NO_4: "Norvégia, NO4", NO_5: "Norvégia, NO5", SE_1: "Svédország, SE1", SE_2: "Svédország, SE2", SE_3: "Svédország, SE3", SE_4: "Svédország, SE4", DK_1: "Dánia, DK1", DK_2: "Dánia, DK2", CY: "Ciprus", MT: "Málta", TR: "Törökország", DE_LU: "Németország és Luxemburg" };
  var name = function (z) { return SUB[z] || NM[z] || z; };

  // ---------- szín: egy árnyalat, a kicsi érték a háttérhez simul (világosban halvány, sötétben sötét)
  var RAMP = {
    price: { l: ["#fbe6d8", "#f3bd97", "#e58f56", "#c2632b", "#873d16"], d: ["#38241a", "#6b3b20", "#a85526", "#e07c3d", "#ffc592"] },
    share: { l: ["#dcf1e8", "#a3dac3", "#58b996", "#218a69", "#0c5943"], d: ["#18302a", "#205848", "#24876b", "#3fc19a", "#aef2d8"] },
    co2: { l: ["#ede6f4", "#cfbde3", "#a78bcc", "#7a5cab", "#4c3478"], d: ["#2a2337", "#483865", "#70559c", "#a187d5", "#decfff"] } };
  var hex = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); };
  function ramp(k, t) { var r = RAMP[k][dark() ? "d" : "l"], x = Math.max(0, Math.min(1, t)) * 4, i = Math.min(3, Math.floor(x)), a = hex(r[i]), b = hex(r[i + 1]); return a.map(function (v, j) { return Math.round(v + (b[j] - v) * (x - i)); }); }
  var rgb = function (c) { return "rgb(" + c.join(",") + ")"; };
  var ink = function (c) { var f = c.map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2] > .3 ? "#0b0b0b" : "#ffffff"; };

  // ---------- fejléc, felső sáv, lábléc
  var MENU = [["europa.html", "Európa"], ["orszag.html?z=AT", "Országok"], ["technologia.html", "Erőművek"], ["#", "Piac és hálózat"], ["#", "Elemzések"], ["#", "Tudásbázis"], ["#", "Adatok"]];
  function chrome() {
    var cur = +document.body.dataset.menu;
    var h = document.createElement("header"); h.className = "site spa-head";
    h.innerHTML = '<div class="gfbar"><a class="brand" href="europa.html"><img src="../../assets/europhase-icon.svg" width="30" height="30" alt=""><span class="bt"><span class="bn">Euro<i>Phase</i></span><span class="bs">European Energy Intelligence</span></span></a>' +
      '<button type="button" class="menu-toggle" aria-expanded="false">Menü</button><nav class="mainnav"><ul>' + MENU.map(function (m, i) { return '<li><a href="' + m[0] + '"' + (i === cur ? ' aria-current="page"' : "") + ">" + m[1] + "</a></li>"; }).join("") + '</ul></nav><span class="gftools"><button type="button" class="themebtn" id="tb"></button></span></div>';
    document.body.prepend(h);
    var n = document.createElement("p"); n.className = "deco"; n.innerHTML = "Látványterv valódi mintaadattal: 2026. december 24. Még nem az éles oldal.";
    h.after(n);
    var tb = $("#tb"), lab = function () { tb.textContent = "Téma: " + (dark() ? "sötét" : "világos"); }; lab();
    tb.onclick = function () { document.documentElement.dataset.theme = dark() ? "light" : "dark"; lab(); document.dispatchEvent(new Event("terv-redraw")); };
    $(".menu-toggle").onclick = function () { var o = $(".mainnav").classList.toggle("open"); this.setAttribute("aria-expanded", o); };
  }

  // ---------- számok egy órára
  var share = function (z, h) { var r = D.zones[z]; return r && r.inv && r.gen[h] && r.inv[h] != null ? 100 * r.inv[h] / r.gen[h] : null; };
  function totals(h) { var g = 0, i = 0, n = 0, gi = 0; Object.keys(D.zones).forEach(function (z) { var r = D.zones[z]; if (r.gen[h] != null) { g += r.gen[h]; n++; if (r.inv && r.inv[h] != null) { i += r.inv[h]; gi += r.gen[h]; } } }); return { gen: g, inv: i, share: 100 * i / gi, n: n }; }
  var price = D.price_month.zones, PZ = Object.keys(price).sort(function (a, b) { return price[a] - price[b]; });

  // ---------- térkép
  var CTX = ["RU", "BY", "TR", "IS", "MT"];
  var LAB = small() ? ["ES", "FR", "DE_LU", "PL", "IT", "RO", "FI", "SE_2", "NO_3", "HU", "GR", "AT"] : ["PT", "ES", "FR", "BE", "NL", "CH", "DE_LU", "AT", "CZ", "PL", "SK", "HU", "SI", "HR", "RS", "BA", "RO", "BG", "GR", "IT", "FI", "SE_1", "SE_2", "SE_3", "NO_2", "NO_3", "NO_4", "EE", "LV", "LT", "AL", "MK", "MD"];
  var LPOS = { FR: [372, 497], IT: [474, 556], HR: [508, 527], NO_4: [492, 200], BA: [534, 545], SE_3: [493, 318], NL: [418, 422], ES: [292, 580], DE_LU: [459, 447], PL: [545, 427], FI: [580, 262] };
  var FOSSIL = { nuclear: "n", gas: "f", coal: "f", other: "f", hydro: "r", wind: "r", solar: "r", bio: "r", storage: "r" };
  var DOTC = { n: "var(--f-nuclear)", f: "var(--f-gas)", r: "var(--f-wind)" };

  function europe(box) {
    var LAYERS = {
      price: { k: "price", v: function (z) { return z === "IT" ? price.IT_NORD : price[z]; }, min: 50, max: 320, unit: "€/MWh", what: "Másnapi ár, " + D.price_month.label, d: 0, src: "Az órás európai ár a mintában nincs meg, ezért itt havi átlag látszik; élesben óránként változik." },
      flow: { what: "Fizikai áramlás a határokon, MW", src: "A mintában csak a magyar határok órás áramlása van meg; élesben minden határ látszik." },
      gen: { k: "share", v: function (z, h) { return share(z, h); }, min: 0, max: 80, unit: "%", d: 0, what: "A nap- és szélerőművek aránya a termelésben", time: 1, src: "" },
      co2: { k: "co2", v: function (z, h) { var r = D.zones[z]; return r && r.co2 ? r.co2[h] : null; }, min: 0, max: 700, unit: "g/kWh", d: 0, what: "A termelés CO₂-intenzitása", time: 1, src: "A mintában kilenc országra van meg; élesben minden közölt ország látszik." },
      plants: { what: "Erőművek 100 MW-tól", src: "Forrás: powerplantmatching (CC BY 4.0). A pont területe a beépített teljesítménnyel arányos." } };
    var cur = q.get("r") || "gen", hour = q.has("h") ? +q.get("h") : HOUR, timer = 0, raf = 0;
    var tip = document.createElement("div"); tip.className = "tip"; box.append(tip);
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); box.prepend(svg);
    var vb = small() ? [228, 92, 536, 572] : [-20, 78, 1180, 590];
    svg.setAttribute("viewBox", vb.join(" ")); svg.setAttribute("role", "group"); svg.setAttribute("aria-label", "Európa térképe");
    var px = function () { return vb[2] / (svg.getBoundingClientRect().width || vb[2]); };
    function draw() {
      vb = small() ? (cur === "flow" ? [440, 412, 220, 235] : [228, 92, 536, 572]) : cur === "flow" ? [250, 392, 600, 300] : [-20, 78, 1180, 590]; svg.setAttribute("viewBox", vb.join(" "));
      var L = LAYERS[cur], k = px(), s = '<defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="var(--m-land)"/><path d="M0 0V5" stroke="var(--m-none)" stroke-width="2.6"/></pattern>' +
        '<linearGradient id="fg" gradientUnits="userSpaceOnUse" x1="' + (small() ? 700 : 740) + '" x2="' + (small() ? 764 : 850) + '" y1="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="fade" maskUnits="userSpaceOnUse" x="-50" y="0" width="1300" height="900"><rect x="-50" y="0" width="1300" height="900" fill="url(#fg)"/></mask></defs><g mask="url(#fade)">';
      CTX.forEach(function (z) { s += '<path class="z" d="' + G.shapes[z] + '"/>'; }); s += "</g>";
      var lab = "";
      Object.keys(G.shapes).forEach(function (z) {
        if (CTX.indexOf(z) >= 0) return;
        var v = L.v ? L.v(z, hour) : null, c = v == null ? null : ramp(L.k, (v - L.min) / (L.max - L.min));
        var plain = !L.v;
        s += '<path class="z has' + (v == null && !plain ? " none" : "") + '" tabindex="' + (LAB.indexOf(z) >= 0 ? 0 : -1) + '" role="button" aria-label="' + esc(name(z)) + ": " + (plain ? "" : v == null ? "nincs adat" : nf(v, L.d) + " " + L.unit) + '" data-z="' + z + '" d="' + G.shapes[z] + '"' + (c ? ' style="fill:' + rgb(c) + '"' : "") + "/>";
        if (c && LAB.indexOf(z) >= 0) { var p = LPOS[z] || G.labels[z]; if (p) lab += '<text class="z-lab" x="' + p[0] + '" y="' + (p[1] + 4 * k) + '" style="font-size:' + (small() ? 11.5 : 12.5) * k + "px;fill:" + ink(c) + '">' + nf(v, L.d) + "</text>"; }
      });
      if (cur === "plants") D.plants.slice().sort(function (a, b) { return b[2] - a[2]; }).forEach(function (p, i) { s += '<circle class="pl" data-p="' + D.plants.indexOf(p) + '" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (Math.sqrt(p[2]) / (small() ? 15 : 13)).toFixed(2) + '" style="fill:' + DOTC[FOSSIL[p[3]]] + '"/>'; });
      s += lab + '<g id="fl"></g>'; svg.innerHTML = s; flows();
      $("#what").textContent = L.what + (L.time ? ", " + hh(hour) : ""); $("#src").textContent = L.src;
      $("#scale").innerHTML = L.k ? "<span>" + nf(L.min) + '</span><i style="background:linear-gradient(90deg,' + [0, .25, .5, .75, 1].map(function (t) { return rgb(ramp(L.k, t)); }).join(",") + ')"></i><span>' + nf(L.max) + " " + L.unit + '</span><span><i class="sw" style="background:repeating-linear-gradient(135deg,var(--m-land) 0 3px,var(--m-none) 3px 6px)"></i>nincs adat</span>' :
        cur === "plants" ? [["n", "atomerőmű"], ["f", "fosszilis"], ["r", "megújuló és tárolás"]].map(function (x) { return '<span><i class="sw" style="background:' + DOTC[x[0]] + '"></i>' + x[1] + "</span>"; }).join("") : "<span>A pontok sűrűsége a teljesítmény, a mozgás iránya az áramlás iránya.</span>";
      var pl = $(".play"); pl.setAttribute("aria-disabled", !L.time && cur !== "flow"); $("output", pl).textContent = hh(hour); $("input", pl).value = hour;
      $$(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.l === cur); });
      nums(hour);
    }
    function flows() {                                   // valódi fizikai áramlás a magyar határokon: + befelé
      cancelAnimationFrame(raf); var g = $("#fl", svg), A = G.labels.HU, items = [], strong = cur === "flow";
      if (cur === "plants") return;
      Object.keys(D.flows_hu).forEach(function (z) {
        var mw = D.flows_hu[z][hour], B = z === "UA" ? [612, 470] : G.labels[z]; if (mw == null || Math.abs(mw) < 20) return;
        var a = mw > 0 ? B : A, b = mw > 0 ? A : B, mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * .16, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * .16;
        var p = document.createElementNS(svg.namespaceURI, "path"); p.setAttribute("class", "flow"); p.setAttribute("d", "M" + a + "Q" + mx + "," + my + " " + b); if (strong) p.style.cssText = "stroke-opacity:.45;stroke-width:" + (1 + Math.abs(mw) / 700); g.append(p);
        var n = Math.max(1, Math.round(Math.abs(mw) / (strong ? 330 : 800))), len = p.getTotalLength();
        for (var i = 0; i < n; i++) { var c = document.createElementNS(svg.namespaceURI, "circle"); c.setAttribute("class", "dot"); c.setAttribute("r", strong ? (small() ? 1 : 1.5) : small() ? 2 : 1.9); g.append(c); items.push({ c: c, p: p, len: len, o: i / n }); }
        if (strong) { var t = document.createElementNS(svg.namespaceURI, "text"), m = p.getPointAtLength(mw > 0 ? 0 : len), dx = { SI: -10, HR: -4, AT: -10, RO: 12, UA: 4 }[z] || 0; t.setAttribute("class", "z-lab"); t.setAttribute("text-anchor", dx < 0 ? "end" : "middle"); t.setAttribute("x", m.x + dx * (small() ? .4 : 1)); t.setAttribute("y", m.y + ({ SK: -5, UA: -4, SI: 2, AT: 1, HR: 9, RS: 9, RO: 6 }[z] || 0) * (small() ? .7 : 1)); t.style.cssText = "fill:var(--ink);text-anchor:" + (dx < 0 ? "end" : "middle") + ";font-size:" + (small() ? 11.5 : 13.5) * px() + "px"; t.textContent = (z === "UA" ? "Ukrajna" : name(z)) + " " + nf(Math.abs(mw)); g.append(t); }
      });
      var t0 = performance.now(); (function step(t) { items.forEach(function (it) { var u = .12 + .62 * (((t - t0) / 3600 + it.o) % 1), m = it.p.getPointAtLength(u * it.len); it.c.setAttribute("cx", m.x); it.c.setAttribute("cy", m.y); }); if (!reduce && !document.hidden) raf = requestAnimationFrame(step); })(t0);
    }
    function show(e) {
      var t = e.target.closest("[data-p],[data-z]"); if (!t || (t.dataset.z && !t.classList.contains("has"))) return tip.classList.remove("on");
      var L = LAYERS[cur], b = box.getBoundingClientRect(), x, y;
      if (t.dataset.p) { var p = D.plants[+t.dataset.p]; tip.innerHTML = "<b>" + esc(p[5]) + '</b><span class="v">' + nf(p[2]) + " MW</span><br>" + (FUEL[p[3]] || "Szivattyús tározó") + ", " + esc(name(p[4] === "DE" ? "DE_LU" : p[4])); }
      else { var z = t.dataset.z, v = L.v ? L.v(z, hour) : cur === "flow" ? (z === "HU" ? null : D.flows_hu[z] && D.flows_hu[z][hour]) : null; tip.innerHTML = "<b>" + esc(z === "IT" && cur === "price" ? "Olaszország, északi zóna" : name(z)) + "</b>" + (v == null ? "nincs adat" : '<span class="v">' + nf(cur === "flow" ? Math.abs(v) : v, L.d) + " " + (L.unit || "MW") + "</span>" + (cur === "flow" ? "<br>" + (v > 0 ? "Magyarország felé" : "Magyarország felől") : "")) + (D.zones[z] && cur === "gen" ? "<br>Termelés: " + nf(D.zones[z].gen[hour]) + " MW" : ""); }
      var r = t.getBoundingClientRect(); x = (e.clientX || r.left + r.width / 2) - b.left; y = (e.clientY || r.top + r.height / 2) - b.top;
      tip.classList.add("on"); tip.style.left = Math.min(Math.max(6, x + 14), b.width - tip.offsetWidth - 6) + "px"; tip.style.top = Math.max(4, y - tip.offsetHeight - 12) + "px";
    }
    svg.addEventListener("pointermove", show); svg.addEventListener("pointerdown", show); svg.addEventListener("focusin", show); svg.addEventListener("pointerleave", function () { tip.classList.remove("on"); });
    svg.addEventListener("dblclick", function (e) { var t = e.target.closest("[data-z]"); if (t) location.href = "orszag.html?z=" + t.dataset.z; });
    $$(".seg button").forEach(function (b) { b.onclick = function () { cur = b.dataset.l; draw(); }; });
    $(".play input").oninput = function () { hour = +this.value; draw(); };
    $(".play button").onclick = function () { var b = this; if (timer) { clearInterval(timer); timer = 0; b.textContent = "▶"; return; } b.textContent = "❚❚"; timer = setInterval(function () { hour = (hour + 1) % 24; draw(); }, 700); };
    document.addEventListener("terv-redraw", draw); draw();
  }
  function nums(h) {
    var t = totals(h), hi = PZ[PZ.length - 1], lo = PZ[0], el = $("#nums"); if (!el) return;
    el.innerHTML = '<div class="num big"><dt>Termelés</dt><dd>' + nf(t.gen / 1000) + " <small>GW</small></dd><p>" + t.n + " ország és árzóna összege</p></div>" +
      '<div class="num"><dt>Nap és szél</dt><dd>' + nf(t.share) + " <small>%</small></dd><p>a termelésben, " + hh(h) + "-kor</p></div>" +
      '<div class="num"><dt>Legdrágább</dt><dd>' + nf(price[hi]) + " <small>€/MWh</small></dd><p>" + name(hi) + ", dec. 1–23. átlaga</p></div>" +
      '<div class="num"><dt>Legolcsóbb</dt><dd>' + nf(price[lo]) + " <small>€/MWh</small></dd><p>" + name(lo) + ", dec. 1–23. átlaga</p></div>" +
      '<div class="num nodata"><dt>Frekvencia</dt><dd>nincs a mintában</dd><p>élesben másodperces adat, Hz</p></div>';
  }
  function odd(ul) {                                     // szabályból számolt megállapítások; mindegyikhez számpár tartozik
    var h = HOUR, best = Object.keys(D.zones).filter(function (z) { return share(z, h) != null && D.zones[z].gen[h] > 1000; }).sort(function (a, b) { return share(b, h) - share(a, h); })[0];
    var hi = PZ[PZ.length - 1], lo = PZ[0], f = D.flows_hu, imp = Object.keys(f).sort(function (a, b) { return f[b][h] - f[a][h]; })[0], hu = D.zones.HU;
    ul.innerHTML = [["A nap és a szél " + name(best) + " területén adta a legtöbbet: " + nf(share(best, h)) + " %", "Este nyolckor ez szinte teljes egészében szélenergia. Európában ugyanekkor " + nf(totals(h).share) + " % volt az arány."],
      [nf(price[hi] / price[lo], 1) + "-szeres árkülönbség Európán belül", "December 1–23. között " + name(hi) + " átlagára " + nf(price[hi]) + ", " + name(lo) + " átlagára " + nf(price[lo]) + " €/MWh volt."],
      ["Magyarország fogyasztásának " + nf(100 * f[imp][h] / hu.load[h]) + " %-a egyetlen határon érkezett", name(imp) + " felől " + nf(f[imp][h]) + " MW áramlott be, miközben a hazai fogyasztás " + nf(hu.load[h]) + " MW volt. A villamos energia egy része továbbhaladt dél felé."]]
      .map(function (x) { return "<li><b>" + x[0] + "</b><p>" + x[1] + "</p></li>"; }).join("");
  }
  function mix(z, h) { var m = D.zones[z].mix, a = ORDER.filter(function (f) { return m[f] && m[f][h] > 0; }).map(function (f) { return [f, m[f][h]]; }); return a.sort(function (x, y) { return y[1] - x[1]; }); }
  function mixbar(el, z, h) {
    var a = mix(z, h), s = a.reduce(function (t, x) { return t + x[1]; }, 0);
    el.innerHTML = '<div class="mixbar" role="img" aria-label="Termelés forrásonként">' + a.map(function (x) { return '<i style="flex:' + x[1] / s + ' 1 0;background:var(--f-' + x[0] + ')"></i>'; }).join("") + '</div><ul class="leg">' + a.slice(0, 4).map(function (x) { return '<li><i style="background:var(--f-' + x[0] + ')"></i>' + FUEL[x[0]] + " <b>" + nf(100 * x[1] / s) + " %</b></li>"; }).join("") + "</ul>";
  }

  // ---------- energiaút: termelés → hálózat → fogyasztás; a szalag szélessége a teljesítmény
  function path(el, z, h) {
    var R = D.zones[z], src, load = R.load ? R.load[h] : null, m = small(), gen = R.gen[h];
    if (R.mix) src = mix(z, h).filter(function (x) { return x[1] >= 1; }).map(function (x) { return { n: FUEL[x[0]], v: x[1], c: "var(--f-" + x[0] + ")" }; });
    else src = R.inv && R.inv[h] != null ? [{ n: "Nap és szél", v: R.inv[h], c: "var(--f-wind)" }, { n: "Minden más erőmű", v: gen - R.inv[h], c: "var(--ink2)" }] : [{ n: "Összes erőmű", v: gen, c: "var(--ink2)" }];
    var g = src.reduce(function (t, x) { return t + x.v; }, 0), net = load == null ? null : load - g, out = [];
    if (net > 0) src.push({ n: "Nettó import", v: net, c: "var(--muted)", calc: 1 });
    if (load != null) out.push({ n: "Fogyasztás", v: load }); else out.push({ n: "Fogyasztás", v: null });
    if (net < 0) out.push({ n: "Nettó export", v: -net, calc: 1 });
    var tot = Math.max(g + Math.max(0, net || 0), 1), W = m ? 358 : 1200, H = m ? 640 : 400, T = m ? 200 : 250, gap = m ? 0 : 34, s = "", dots = [];
    var bg = m ? 10 : 0, span = m ? W - 8 : H - 20, k = T / tot;
    if (!m) {
      var hy = (H - T) / 2, need = src.reduce(function (t, x) { return t + Math.max(x.v * k, 1.5); }, 0), gp = Math.min(44, (H - 24 - need) / Math.max(1, src.length - 1)), y = (H - need - gp * (src.length - 1)) / 2, yh = hy, x0 = 260, x1 = 600, x2 = 626, x3 = 990;
      src.forEach(function (o, i) { var w = Math.max(o.v * k, 1.5), a = y + w / 2, b = yh + w / 2, d = "M" + x0 + "," + a + "C" + (x0 + 170) + "," + a + " " + (x1 - 170) + "," + b + " " + x1 + "," + b;
        s += '<path d="' + d + '" fill="none" stroke="' + o.c + '" stroke-opacity=".55" stroke-width="' + w + '"/><path id="p' + i + '" d="' + d + '" fill="none"/><rect x="' + (x0 - 7) + '" y="' + y + '" width="7" height="' + w + '" rx="2" fill="' + o.c + '"/>' +
          '<text class="lab" x="' + (x0 - 18) + '" y="' + (a + 5) + '" text-anchor="end">' + o.n + (o.calc ? " (számított)" : "") + '  <tspan font-weight="650">' + nf(o.v) + "</tspan> MW</text>"; dots.push(["p" + i, o.v, w, 0]); y += w + gp; yh += o.v * k; });
      var yo = hy; out.forEach(function (o, i) { var w = o.v == null ? T : o.v * k, a = yo + w / 2, b = a + (out.length > 1 ? (i ? 40 : -20) : 0), d = "M" + x2 + "," + a + "C" + (x2 + 130) + "," + a + " " + (x3 - 130) + "," + b + " " + x3 + "," + b;
        s += '<path d="' + d + '" fill="none" stroke="' + (o.v == null ? "url(#hx)" : i ? "var(--muted)" : "var(--ink2)") + '" stroke-opacity="' + (o.v == null ? 1 : i ? .5 : .32) + '" stroke-width="' + w + '"/><path id="o' + i + '" d="' + d + '" fill="none"/>' +
          '<text class="lab" x="' + (x3 + 18) + '" y="' + (b - 2) + '" font-size="17"><tspan font-weight="650" font-size="26">' + (o.v == null ? "nincs adat" : nf(o.v) + " MW") + '</tspan></text><text class="cap" x="' + (x3 + 18) + '" y="' + (b + 19) + '">' + o.n + (o.calc ? ", számított egyenleg" : "") + "</text>"; if (o.v != null) dots.push(["o" + i, o.v, w, 0]); yo += w; });
      s = '<rect class="hub" x="600" y="' + (hy - 6) + '" width="26" height="' + (T + 12) + '" rx="6"/>' + s + '<text class="hk" x="613" y="' + (hy - 18) + '">Hálózat</text>';
    } else {
      // telefonon felülről lefelé: a források feliratai külön listában, alatta a hálózat és a fogyasztás
      var kx = 300 / tot, xs = 29, xh = 29, rows = "";
      var gp2 = 5, needx = src.reduce(function (t, x) { return t + Math.max(x.v * kx, 2); }, 0) + gp2 * (src.length - 1), sc = 330 / needx; xs = 14;
      src.forEach(function (o, i) { var w = Math.max(o.v * kx, 2), a = xs + w * sc / 2, b = xh + w / 2, d = "M" + a + ",24C" + a + ",120 " + b + ",110 " + b + ",196";
        s += '<path d="' + d + '" fill="none" stroke="' + o.c + '" stroke-opacity=".55" stroke-width="' + w + '"/><path id="p' + i + '" d="' + d + '" fill="none"/><rect x="' + (a - w / 2) + '" y="17" width="' + w + '" height="7" rx="2" fill="' + o.c + '"/>'; dots.push(["p" + i, o.v, w, 1]); xs += w * sc + gp2 * sc; xh += o.v * kx; });
      s += '<rect class="hub" x="23" y="196" width="312" height="24" rx="6"/><text class="hk" x="179" y="213">Hálózat</text>';
      var xo = 29; out.forEach(function (o, i) { var w = o.v == null ? 300 : o.v * kx, a = xo + w / 2, d = "M" + a + ",220V330"; s += '<path d="' + d + '" fill="none" stroke="' + (o.v == null ? "url(#hx)" : i ? "var(--muted)" : "var(--ink2)") + '" stroke-opacity="' + (o.v == null ? 1 : i ? .5 : .32) + '" stroke-width="' + w + '"/><path id="o' + i + '" d="' + d + '" fill="none"/>'; if (o.v != null) dots.push(["o" + i, o.v, w, 1]); xo += w; });
      s += '<text class="hv" x="179" y="364" font-size="26">' + (out[0].v == null ? "nincs adat" : nf(out[0].v) + " MW") + '</text><text class="hk" x="179" y="384">Fogyasztás</text>'; H = out[1] ? 412 : 392; if (out[1]) s += '<text class="hk" x="179" y="404">Nettó export (számított): ' + nf(out[1].v) + " MW</text>";
    }
    el.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Energiaút: ' + esc(src.map(function (o) { return o.n + " " + nf(o.v) + " MW"; }).join(", ")) + '"><defs><pattern id="hx" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--m-land)"/><path d="M0 0V6" stroke="var(--m-none)" stroke-width="3"/></pattern></defs>' + s + '<g id="pd"></g></svg>' +
      (m ? '<ul class="leg">' + src.map(function (o) { return '<li><i style="background:' + o.c + '"></i>' + o.n + (o.calc ? " (számított)" : "") + " <b>" + nf(o.v) + " MW</b></li>"; }).join("") + "</ul>" : "");
    var gd = $("#pd", el), it = []; dots.forEach(function (d) { var p = $("#" + d[0], el), len = p.getTotalLength(), lanes = Math.max(1, Math.min(9, Math.round(d[2] / 20))), n = Math.max(1, Math.round(3 * d[1] / tot * 12 / lanes)) * lanes; for (var i = 0; i < n; i++) { var off = lanes === 1 ? 0 : ((i % lanes) + .5) / lanes * d[2] - d[2] / 2; var c = document.createElementNS("http://www.w3.org/2000/svg", "circle"); c.setAttribute("r", 2.1); c.setAttribute("class", "dot"); gd.append(c); it.push({ c: c, p: p, l: len, o: i / n + (i % lanes) * .37, dx: d[3] ? off : 0, dy: d[3] ? 0 : off }); } });
    (function step(t) { it.forEach(function (x) { var u = (t / 4200 + x.o) % 1, q = x.p.getPointAtLength(u * x.l); x.c.setAttribute("cx", q.x + x.dx); x.c.setAttribute("cy", q.y + x.dy); }); if (!reduce && el.isConnected && gd.isConnected) requestAnimationFrame(step); })(0);
    return { gen: g, load: load, net: net };
  }

  // ---------- egy nap: halmozott termelés, fölötte a fogyasztás vonala
  function dayChart(el, z, h) {
    var R = D.zones[z], m = small(), W = m ? 358 : 720, H = m ? 250 : 300, L = 46, Rr = 8, T = 14, B = 28, keys = R.mix ? ORDER.filter(function (f) { return R.mix[f] && Math.max.apply(0, R.mix[f]) > 5; }) : ["rest", "ws"];
    var ser = R.mix ? R.mix : { ws: R.inv || [], rest: R.gen.map(function (v, i) { return v == null || !R.inv || R.inv[i] == null ? v : v - R.inv[i]; }) };
    var col = function (k) { return k === "ws" ? "var(--f-wind)" : k === "rest" ? "var(--muted)" : "var(--f-" + k + ")"; }, nm = function (k) { return k === "ws" ? "Nap és szél" : k === "rest" ? "Minden más erőmű" : FUEL[k]; };
    var tops = R.gen.map(function (v, i) { return Math.max(v || 0, R.load ? R.load[i] || 0 : 0); }), mx = Math.max.apply(0, tops), st = [500, 1000, 2000, 2500, 5000, 10000, 20000, 25000].find(function (x) { return mx / x <= 4.6; }), top = Math.ceil(mx / st) * st;
    var X = function (i) { return L + (W - L - Rr) * i / 23; }, Y = function (v) { return H - B - (H - T - B) * v / top; }, base = R.gen.map(function () { return 0; }), s = "";
    for (var v = 0; v <= top; v += st) s += '<path class="gl" d="M' + L + "," + Y(v) + "H" + (W - Rr) + '"/><text class="ax" x="' + (L - 7) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + nf(v / 1000, st < 1000 ? 1 : 0) + "</text>";
    keys.forEach(function (k) { var up = base.map(function (b, i) { return b + Math.max(0, ser[k][i] || 0); }); s += '<path d="M' + up.map(function (u, i) { return X(i).toFixed(1) + "," + Y(u).toFixed(1); }).join("L") + "L" + base.map(function (b, i) { return [X(i).toFixed(1), Y(b).toFixed(1)]; }).reverse().join("L") + 'Z" fill="' + col(k) + '" fill-opacity=".86" stroke="var(--page)" stroke-width="1.5"/>'; base = up; });
    if (R.load) { s += '<path d="M' + R.load.map(function (u, i) { return X(i).toFixed(1) + "," + Y(Math.max(u, base[i])).toFixed(1); }).join("L") + "L" + base.map(function (b, i) { return [X(i).toFixed(1), Y(b).toFixed(1)]; }).reverse().join("L") + 'Z" fill="var(--muted)" fill-opacity=".22"/>'; }
    if (R.load) s += '<path d="M' + R.load.map(function (u, i) { return X(i).toFixed(1) + "," + Y(u).toFixed(1); }).join("L") + '" fill="none" stroke="var(--page)" stroke-width="5"/><path d="M' + R.load.map(function (u, i) { return X(i).toFixed(1) + "," + Y(u).toFixed(1); }).join("L") + '" fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round"/>';
    [0, 6, 12, 18, 23].forEach(function (i) { s += '<text class="ax" x="' + X(i) + '" y="' + (H - 8) + '" text-anchor="' + (i === 23 ? "end" : i ? "middle" : "start") + '">' + hh(i) + "</text>"; });
    s += '<path id="xh" d="M' + X(h) + "," + T + "V" + (H - B) + '" stroke="var(--ink)" stroke-width="1.2" stroke-dasharray="3 3"/>';
    el.innerHTML = '<p class="hint">GW, óránkénti átlag</p><svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Termelés és fogyasztás egy napon">' + s + '</svg><div class="tip"></div><ul class="leg" style="margin-top:8px">' + keys.slice().reverse().map(function (k) { return '<li><i style="background:' + col(k) + '"></i>' + nm(k) + "</li>"; }).join("") + (R.load ? '<li><i style="background:var(--ink);height:3px;vertical-align:4px;width:16px"></i>Fogyasztás</li><li><i style="background:var(--muted);opacity:.4"></i>Nettó import (számított)</li>' : "") + "</ul>";
    var svg = $("svg", el), tip = $(".tip", el); svg.onpointermove = svg.onpointerdown = function (e) { var b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(23, Math.round(((e.clientX - b.left) / b.width * W - L) / (W - L - Rr) * 23))); $("#xh", svg).setAttribute("d", "M" + X(i) + "," + T + "V" + (H - B)); tip.innerHTML = "<b>" + hh(i) + "</b>" + (R.load ? "Fogyasztás: " + nf(R.load[i]) + " MW<br>" : "") + keys.slice().reverse().map(function (k) { return nm(k) + ": " + nf(ser[k][i]) + " MW"; }).join("<br>"); tip.classList.add("on"); var x = X(i) / W * b.width; tip.style.left = Math.min(Math.max(0, x + 12), b.width - tip.offsetWidth) + "px"; tip.style.top = "30px"; };
    svg.onpointerleave = function () { tip.classList.remove("on"); };
  }

  // ---------- kistérkép pontokkal (ország vagy technológia)
  function dotMap(el, vb, list, shapes, color, maxR) {
    var mx = Math.max.apply(0, list.map(function (p) { return p[2]; }));
    el.innerHTML = '<svg viewBox="' + vb.join(" ") + '" role="group" aria-label="Erőművek térképe">' + Object.keys(G.shapes).map(function (z) { return '<path class="z' + (shapes && shapes.indexOf(z) >= 0 ? " own" : "") + '" d="' + G.shapes[z] + '"/>'; }).join("") +
      list.slice().sort(function (a, b) { return b[2] - a[2]; }).map(function (p) { return '<circle class="pl" tabindex="0" role="img" aria-label="' + esc(p[5]) + ", " + nf(p[2]) + ' MW" data-i="' + D.plants.indexOf(p) + '" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (maxR * Math.sqrt(p[2] / mx)).toFixed(2) + '" style="fill:' + color(p) + '"/>'; }).join("") + '</svg><div class="tip"></div>';
    var tip = $(".tip", el); var sh = function (e) { var t = e.target.closest("[data-i]"); if (!t) return tip.classList.remove("on"); var p = D.plants[+t.dataset.i], b = el.getBoundingClientRect(), r = t.getBoundingClientRect(); tip.innerHTML = "<b>" + esc(p[5]) + '</b><span class="v">' + nf(p[2]) + " MW</span><br>" + (FUEL[p[3]] || "Szivattyús tározó"); tip.classList.add("on"); tip.style.left = Math.max(0, Math.min(r.left - b.left + 12, b.width - tip.offsetWidth)) + "px"; tip.style.top = Math.max(0, r.top - b.top - tip.offsetHeight - 6) + "px"; };
    $("svg", el).onpointermove = sh; $("svg", el).onpointerdown = sh; $("svg", el).addEventListener("focusin", sh);
  }
  function boxOf(z) { var n = (G.shapes[z].match(/-?\d+\.?\d*/g) || []).map(Number), x = n.filter(function (_, i) { return i % 2 === 0; }), y = n.filter(function (_, i) { return i % 2; }), a = Math.min.apply(0, x), b = Math.min.apply(0, y), w = Math.max.apply(0, x) - a, h = Math.max.apply(0, y) - b, p = Math.max(w, h) * .08, W = Math.max(w, h * 1.2); a -= (W - w) / 2; w = W; return [a - p, b - p, w + 2 * p, h + 2 * p]; }
  function top10(el, list) { el.innerHTML = '<table class="top10"><tbody>' + list.slice().sort(function (a, b) { return b[2] - a[2]; }).slice(0, 10).map(function (p, i) { return "<tr><td>" + (i + 1) + "</td><td>" + esc(p[5]) + (p[6] === "offline" ? ' <span class="hint">(nem termel)</span>' : "") + "</td><td>" + (el.dataset.by === "country" ? esc(name(p[4] === "DE" ? "DE_LU" : p[4])) : FUEL[p[3]] || "Szivattyús tározó") + "</td><td>" + nf(p[2]) + " MW</td></tr>"; }).join("") + "</tbody></table>"; }

  window.Terv = { D: D, G: G, $: $, $$: $$, nf: nf, hh: hh, HOUR: HOUR, q: q, name: name, FUEL: FUEL, share: share, totals: totals, small: small, chrome: chrome, europe: europe, odd: odd, mixbar: mixbar, path: path, dayChart: dayChart, dotMap: dotMap, boxOf: boxOf, top10: top10, price: price };
})();
