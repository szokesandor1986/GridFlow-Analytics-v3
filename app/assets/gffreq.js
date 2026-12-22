/* GFFreq – a Forgó tömeg oldal frekvenciagörbéinek közös rajzolója (idő–frekvencia ábra, 0–T másodperc).
   Ugyanazt az ábrát használja a „Mi történik a kiesés utáni első másodpercekben?”, az „Azonos nagyságrendű termelés, eltérő tehetetlenség”
   és a „Frekvenciatámogatás” kártya. Tiszta SVG, nincs külső függőség; a színek a lap CSS-változói (sötét/világos téma).

   GFFreq.plot(host, {
     W, H, T, fmin, fmax, yStep, xStep, fmtF(f), fmtT(t), unitY, nominal,
     series:[{id,label,color,width,dash,f:(t)=>Hz,area,end}],
     band:{lo,hi,color}, between:{a,b,color,label}, hlines:[{f,label,color}], vmarks:[{t,label,color}],
     aria, hover:true, onHover:(t|null)=>void
   }) -> {svg, x, y, setT(t|null), reveal(t|null), destroy()}
   A számolt görbék a hívó függvényei (f(t)); ez a modul csak rajzol, fizikát nem tartalmaz. */
(function () {
  "use strict";
  var NS = "http://www.w3.org/2000/svg", seq = 0, GFFreq = (window.GFFreq = {});
  function num(v) { return Math.round(v * 100) / 100; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  GFFreq.plot = function (host, o) {
    var id = "gff" + (++seq), W = o.W || 640, H = o.H || 290, T = o.T || 2;
    var L = o.L || 62, R = o.R || 22, Tp = o.Tp || 38, B = o.B || 44;
    var fmin = o.fmin, fmax = o.fmax == null ? 50.0 : o.fmax;
    var x = function (t) { return L + (t / T) * (W - L - R); };
    var y = function (f) { return Tp + ((fmax - f) / (fmax - fmin)) * (H - Tp - B); };
    var fmtF = o.fmtF || function (f) { return f.toFixed(2); }, fmtT = o.fmtT || function (t) { return t.toFixed(1); };
    var N = o.samples || 80, series = o.series || [];
    function pts(s, t1) {
      var out = [], n = Math.max(2, Math.round(N * (t1 / T))), i, t;
      for (i = 0; i <= n; i++) { t = t1 * i / n; out.push([x(t), y(s.f(t))]); }
      return out;
    }
    function line(p) { return p.map(function (q, i) { return (i ? "L" : "M") + num(q[0]) + "," + num(q[1]); }).join(" "); }
    function areaTo50(p) { return line(p) + " L" + num(p[p.length - 1][0]) + "," + num(y(50)) + " L" + num(p[0][0]) + "," + num(y(50)) + " Z"; }

    var defs = "", g = "", i, f, t;
    series.forEach(function (s, k) {
      var c = s.color || "var(--c" + (k + 1) + ")";
      s._c = c;
      defs += '<linearGradient id="' + id + 'a' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:' + c + ';stop-opacity:.34"/><stop offset="1" style="stop-color:' + c + ';stop-opacity:0"/></linearGradient>';
    });
    defs += '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:' + ((o.band && o.band.color) || "var(--c1)") + ';stop-opacity:.26"/><stop offset="1" style="stop-color:' + ((o.band && o.band.color) || "var(--c1)") + ';stop-opacity:.08"/></linearGradient>';
    defs += '<clipPath id="' + id + 'c"><rect x="' + L + '" y="' + Tp + '" width="' + (W - L - R) + '" height="' + (H - Tp - B) + '" rx="4"/></clipPath>';
    defs += '<filter id="' + id + 'g" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>';

    // háttér és rács
    g += '<rect x="' + L + '" y="' + Tp + '" width="' + (W - L - R) + '" height="' + (H - Tp - B) + '" rx="6" style="fill:var(--ink);fill-opacity:.035"/>';
    var yStep = o.yStep || 0.1, f0 = Math.floor(fmin / yStep) * yStep;
    for (f = f0; f <= fmax + 1e-9; f += yStep) {
      if (f < fmin - 1e-9) continue;
      g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + num(y(f)) + '" y2="' + num(y(f)) + '" style="stroke:var(--ink);stroke-opacity:.10" stroke-dasharray="' + (Math.abs(f - 50) < 1e-9 ? "none" : "2 5") + '"/>';
      g += '<text x="' + (L - 9) + '" y="' + num(y(f) + 4) + '" text-anchor="end" style="fill:var(--ink2);font-size:12px;font-variant-numeric:tabular-nums">' + esc(fmtF(f)) + '</text>';
    }
    var xStep = o.xStep || T / 4;
    for (t = 0; t <= T + 1e-9; t += xStep) {
      g += '<line x1="' + num(x(t)) + '" x2="' + num(x(t)) + '" y1="' + Tp + '" y2="' + (H - B) + '" style="stroke:var(--ink);stroke-opacity:.06"/>';
      g += '<text x="' + num(x(t)) + '" y="' + (H - B + 19) + '" text-anchor="middle" style="fill:var(--ink2);font-size:12px;font-variant-numeric:tabular-nums">' + esc(fmtT(t)) + '</text>';
    }
    g += '<text x="' + (W - R) + '" y="' + (H - 7) + '" text-anchor="end" style="fill:var(--muted);font-size:11px">' + esc(o.unitX || "s") + '</text>';
    g += '<text x="' + L + '" y="' + (Tp - 13) + '" style="fill:var(--muted);font-size:11px;font-weight:600;letter-spacing:.04em">' + esc(o.unitY || "Hz") + '</text>';

    // sáv és két görbe közötti terület
    var inner = "";
    if (o.band) {
      var lo = [], hi = [], n = N;
      for (i = 0; i <= n; i++) { t = T * i / n; lo.push([x(t), y(o.band.lo(t))]); hi.push([x(t), y(o.band.hi(t))]); }
      inner += '<path id="' + id + 'band" d="' + line(lo) + " " + hi.reverse().map(function (q) { return "L" + num(q[0]) + "," + num(q[1]); }).join(" ") + ' Z" fill="url(#' + id + 'b)"/>';
    }
    if (o.between) {
      var sa = series.filter(function (s) { return s.id === o.between.a; })[0], sb = series.filter(function (s) { return s.id === o.between.b; })[0];
      if (sa && sb) {
        var pa = pts(sa, T), pb = pts(sb, T).reverse();
        inner += '<path id="' + id + 'bt" d="' + line(pa) + " " + pb.map(function (q) { return "L" + num(q[0]) + "," + num(q[1]); }).join(" ") + ' Z" style="fill:' + (o.between.color || "var(--c1)") + ';fill-opacity:.16"/>';
      }
    }
    // 50 Hz és vízszintes küszöbök
    if (o.nominal !== false && 50 <= fmax + 1e-9) {
      inner += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + num(y(50)) + '" y2="' + num(y(50)) + '" style="stroke:var(--ink2);stroke-opacity:.55" stroke-width="1.2"/>';
    }
    (o.hlines || []).forEach(function (h) {
      if (h.f < fmin) return;
      inner += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + num(y(h.f)) + '" y2="' + num(y(h.f)) + '" style="stroke:' + (h.color || "var(--c4)") + '" stroke-width="1.3" stroke-dasharray="6 4"/>';
    });
    g += '<g clip-path="url(#' + id + 'c)">' + inner + '</g>';
    (o.hlines || []).forEach(function (h) {
      if (h.f < fmin) return;
      var w = Math.max(60, h.label.length * 6.1 + 16);
      g += '<g><rect x="' + num(W - R - w - 6) + '" y="' + num(y(h.f) - 22) + '" width="' + num(w) + '" height="18" rx="9" style="fill:var(--surface);stroke:' + (h.color || "var(--c4)") + ';stroke-opacity:.8"/><text x="' + num(W - R - w / 2 - 6) + '" y="' + num(y(h.f) - 9.5) + '" text-anchor="middle" style="fill:var(--ink);font-size:11px;font-weight:600">' + esc(h.label) + '</text></g>';
    });
    (o.vmarks || []).forEach(function (m) {
      if (m.t < 0 || m.t > T) return;
      g += '<line x1="' + num(x(m.t)) + '" x2="' + num(x(m.t)) + '" y1="' + (Tp + 2) + '" y2="' + (H - B) + '" style="stroke:' + (m.color || "var(--ink2)") + '" stroke-width="1" stroke-dasharray="3 4" stroke-opacity=".8"/>';
      var w = Math.max(40, m.label.length * 6.1 + 14), px = Math.min(W - R - w / 2, Math.max(L + w / 2, x(m.t)));
      g += '<g><rect x="' + num(px - w / 2) + '" y="' + (Tp - 29) + '" width="' + num(w) + '" height="18" rx="9" style="fill:var(--surface);stroke:' + (m.color || "var(--ink2)") + ';stroke-opacity:.8"/><text x="' + num(px) + '" y="' + (Tp - 16.5) + '" text-anchor="middle" style="fill:var(--ink);font-size:11px;font-weight:600">' + esc(m.label) + '</text></g>';
    });

    // görbék: terület, ragyogás, vonal
    var body = "";
    series.forEach(function (s, k) {
      var p = pts(s, T);
      s._d = line(p);
      if (s.area !== false) body += '<path data-a="' + k + '" d="' + areaTo50(p) + '" fill="url(#' + id + 'a' + k + ')"/>';
    });
    series.forEach(function (s, k) {
      var w = s.width || 3;
      body += '<path data-g="' + k + '" d="' + s._d + '" fill="none" style="stroke:' + s._c + '" stroke-width="' + (w + 4) + '" stroke-opacity=".28" filter="url(#' + id + 'g)"' + (s.dash ? ' stroke-dasharray="' + s.dash + '"' : "") + ' stroke-linecap="round"/>';
      body += '<path data-s="' + k + '" d="' + s._d + '" fill="none" style="stroke:' + s._c + '" stroke-width="' + w + '"' + (s.dash ? ' stroke-dasharray="' + s.dash + '"' : "") + ' stroke-linecap="round" stroke-linejoin="round"/>';
    });
    g += '<g clip-path="url(#' + id + 'c)">' + body + '</g>';

    // közvetlen végfeliratok
    series.forEach(function (s, k) {
      if (!s.end) return;
      var yy = y(s.f(T)), lab = s.end;
      s._endy = yy;
      var below = s.endPos === "below", ly = below ? yy + 22 : yy - 24;
      g += '<g data-e="' + k + '"><circle cx="' + num(x(T)) + '" cy="' + num(yy) + '" r="4.5" style="fill:' + s._c + ';stroke:var(--surface)" stroke-width="2"/>' +
        (typeof lab === "string" ? '<text x="' + num(x(T) - 4) + '" y="' + num(ly) + '" text-anchor="end" style="fill:' + s._c + ';font-size:12.5px;font-weight:700;stroke:var(--surface);stroke-width:4px;paint-order:stroke;stroke-linejoin:round">' + esc(lab) + '</text>' : "") + '</g>';
    });

    // kurzor
    g += '<g id="' + id + 'cur" style="display:none"><line y1="' + Tp + '" y2="' + (H - B) + '" style="stroke:var(--ink);stroke-opacity:.55" stroke-width="1" stroke-dasharray="3 3"/>' +
      series.map(function (s, k) { return '<circle data-d="' + k + '" r="5.5" style="fill:' + s._c + ';stroke:var(--surface)" stroke-width="2.2"/>'; }).join("") +
      '<g data-tip><rect rx="8" style="fill:var(--surface);stroke:var(--ink);stroke-opacity:.35"/>' + '<text style="fill:var(--ink2);font-size:11px" data-t0></text>' +
      series.map(function (s, k) { return '<text data-t' + (k + 1) + ' style="fill:' + s._c + ';font-size:12px;font-weight:700;font-variant-numeric:tabular-nums"></text>'; }).join("") + '</g></g>';
    g += '<rect data-hit x="' + L + '" y="' + Tp + '" width="' + (W - L - R) + '" height="' + (H - Tp - B) + '" fill="transparent" style="cursor:crosshair"/>';

    host.innerHTML = '<svg class="ff" viewBox="0 0 ' + W + " " + H + '" ' + (o.aria ? 'role="img" aria-label="' + esc(o.aria) + '"' : 'role="presentation"') + '><defs>' + defs + '</defs>' + g + '</svg>';
    var svg = host.querySelector("svg"), cur = svg.querySelector("#" + id + "cur"), tip = cur.querySelector("[data-tip]"), hit = svg.querySelector("[data-hit]");

    function setT(tt, quiet) {
      if (tt == null) { cur.style.display = "none"; return; }
      tt = Math.max(0, Math.min(T, tt));
      cur.style.display = "";
      var xx = x(tt), ln = cur.querySelector("line");
      ln.setAttribute("x1", xx); ln.setAttribute("x2", xx);
      var lines = [], ys = [];
      series.forEach(function (s, k) {
        var v = s.f(tt), dot = cur.querySelector('[data-d="' + k + '"]');
        dot.setAttribute("cx", xx); dot.setAttribute("cy", y(v)); ys.push(y(v));
        lines.push((s.short || s.label || "") + "  " + fmtF(v) + " " + (o.unitY || "Hz"));
      });
      var head = fmtT(tt) + " " + (o.unitX || "s"), w = 0;
      lines.concat([head]).forEach(function (l) { w = Math.max(w, l.length * 6.6); });
      w += 18;
      var h = 14 + 17 * (lines.length + 1), tx = xx + 12, ty = Tp + 6;
      if (tx + w > W - R) tx = xx - w - 12;
      tip.querySelector("rect").setAttribute("x", tx); tip.querySelector("rect").setAttribute("y", ty);
      tip.querySelector("rect").setAttribute("width", w); tip.querySelector("rect").setAttribute("height", h);
      var t0 = tip.querySelector("[data-t0]"); t0.setAttribute("x", tx + 9); t0.setAttribute("y", ty + 17); t0.textContent = head;
      lines.forEach(function (l, k) { var te = tip.querySelector("[data-t" + (k + 1) + "]"); te.setAttribute("x", tx + 9); te.setAttribute("y", ty + 17 + 17 * (k + 1)); te.textContent = l; });
      tip.style.display = quiet || o.tooltip === false ? "none" : "";
    }
    function reveal(tt) {
      series.forEach(function (s, k) {
        var t1 = tt == null ? T : Math.max(0, Math.min(T, tt)), d = t1 <= 0 ? "M" + x(0) + "," + y(s.f(0)) : line(pts(s, t1));
        ["s", "g"].forEach(function (a) { var e = svg.querySelector("[data-" + a + '="' + k + '"]'); if (e) e.setAttribute("d", d); });
        var ar = svg.querySelector('[data-a="' + k + '"]');
        if (ar) { if (t1 <= 0) ar.setAttribute("d", ""); else { var p = pts(s, t1); ar.setAttribute("d", areaTo50(p)); } }
        var en = svg.querySelector('[data-e="' + k + '"]');
        if (en) en.style.display = tt == null || tt >= T ? "" : "none";
      });
    }
    var tOf = function (e) { var b = svg.getBoundingClientRect(), px = (e.clientX - b.left) * (W / b.width); return Math.max(0, Math.min(T, (px - L) / (W - L - R) * T)); };
    if (o.hover !== false) {
      hit.addEventListener("pointermove", function (e) { var tt = tOf(e); setT(tt); if (o.onHover) o.onHover(tt); });
      hit.addEventListener("pointerleave", function () { setT(null); if (o.onHover) o.onHover(null); });
    }
    return { svg: svg, x: x, y: y, setT: setT, reveal: reveal, T: T, destroy: function () { host.innerHTML = ""; } };
  };
})();
