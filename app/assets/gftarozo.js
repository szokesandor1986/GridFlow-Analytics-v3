/* EuroPhase – a lélegző tározó (E15, L4): egy ország szivattyús tározói és a másnapi ár egymás alatt, közös időtengellyel, mozgó tározóképpel.
   Adat: storage.json (termelés és szivattyúzás külön, ENTSO-E) és europe.json (ár), a közös modellből (gfeuropa.js: m.sto, m.price).
   Mért: a két teljesítmény. Közölt: az ár. Számított: a készlet változása (szivattyúzás · 0,88 − termelés / 0,90); a valódi vízállás nem nyilvános,
   a természetes hozzáfolyást a számítás nem látja. Hiányzó óra soha nem nulla: ott a készletvonal is megszakad.
   A számoló rész böngésző nélkül is fut (tests/test_gftarozo.js). Magyar és angol. Global: GFTarozo. */
(function (root, factory) {
  const api = factory(root); if (typeof module === "object" && module.exports) module.exports = api; else root.GFTarozo = api;
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  const EU = root && root.GFEuropa || (typeof require === "function" ? require("./gfeuropa.js") : null);
  const num = (v) => typeof v === "number" && isFinite(v), ET = 0.90, EP = 0.88, MINRUN = 24, SPAN = 72;

  // ================================================================ számolás
  /** Az ablak: a legkorábbi óra, amelyre már ár is van, és az utolsó, amelyre tárolási adat érkezett; ár nélkül az utolsó 72 óra. */
  function series(m, z) {
    const S = m && m.sto && m.sto[z]; if (!S) return null;
    let to = -1; m.ts.forEach((_, i) => { if (S.gen && num(S.gen[i]) || S.pump && num(S.pump[i])) to = i; }); if (to < 0) return null;
    const P = m.price[z] || null; let from = P ? P.findIndex(num) : -1; if (from < 0 || from > to - MINRUN) from = Math.max(0, to - SPAN + 1);
    const hours = []; for (let i = from; i <= to; i++) hours.push({ i, ms: Date.parse(m.ts[i]), gen: S.gen ? S.gen[i] : null, pump: S.pump ? S.pump[i] : null, price: P && num(P[i]) ? P[i] : null, level: null });
    const both = !!(S.gen && S.pump), alt = both && EU.oneWay(m, z), ok = (h) => num(h.gen) && num(h.pump);
    // a készlet csak az utolsó olyan, megszakítás nélküli szakaszon számítható, ahol mindkét irány ismert
    let run = 0, since = 0; if (both) { let a = hours.length; while (a > 0 && ok(hours[a - 1])) a--; run = hours.length - a; if (run < MINRUN) { let best = [0, 0], s = -1; hours.forEach((h, k) => { if (ok(h)) { if (s < 0) s = k; if (k - s + 1 > best[1] - best[0]) best = [s, k + 1]; } else s = -1; }); run = best[1] - best[0]; a = best[0]; }
      if (run >= MINRUN) { let q = 0; since = a; for (let k = a; k < a + run; k++) { q += hours[k].pump * EP - hours[k].gen / ET; hours[k].level = q; } } else run = 0; }
    const lv = hours.map((h) => h.level).filter(num), lo = lv.length ? Math.min(...lv) : null, hi = lv.length ? Math.max(...lv) : null;
    const E = (k) => (S[k] && hours.some((h) => num(h[k])) ? hours.reduce((s, h) => s + (num(h[k]) ? h[k] : 0), 0) : null);
    const avg = (k) => { let e = 0, c = 0; hours.forEach((h) => { if (num(h[k]) && num(h.price)) { e += h[k]; c += h[k] * h.price; } }); return e > 0 ? c / e : null; };
    const top = (k) => hours.filter((h) => num(h[k]) && h[k] > 0).sort((a, b) => b[k] - a[k])[0] || null;
    return { z, hours, odd: m.spike && m.spike[z] || {}, both, alt, since, has: { gen: !!S.gen, pump: !!S.pump }, run, lo, hi, gen: E("gen"), pump: E("pump"), miss: hours.filter((h) => gap(h, S, alt)).length,
      buy: avg("pump"), sell: avg("gen"), topPump: top("pump"), topGen: top("gen"), priced: hours.some((h) => num(h.price)) };
  }
  /** Hiányzó óra: ahol a máskor közölt irány kimaradt. Aki óránként csak az egyik irányt közli, annál az az óra hiányzik, amelyről egyik sincs meg. */
  const gap = (h, has, alt) => (alt ? !num(h.gen) && !num(h.pump) : !!(has.gen && !num(h.gen) || has.pump && !num(h.pump)));
  /** Az óra, amelyben biztosan több volt a szivattyúzás, mint a termelés. */
  const pumping = (h, D) => num(h.pump) && h.pump > 0 && (num(h.gen) ? h.pump > h.gen : D.alt || !D.has.gen);
  /** A tározókép vízszintje 0 és 1 között; null, ha nem számítható. Az ablak legkisebb és legnagyobb készlete közt mozog, nem a tényleges telítettséget mutatja. */
  const fill = (D, h) => (!h || !num(h.level) || D.hi - D.lo < 1 ? null : (h.level - D.lo) / (D.hi - D.lo));
  /** Azok az országok, árzónák, amelyek közölnek; elöl, ahol mindkét irány és ár is van, azon belül a szivattyúzott energia szerint. */
  function zones(m) {
    return Object.keys(m && m.sto || {}).map((z) => series(m, z)).filter(Boolean).map((D) => ({ z: D.z, full: D.run > 0 && D.priced && D.pump > 0, e: (D.pump || 0) + (D.gen || 0), D })).sort((a, b) => b.full - a.full || b.e - a.e);
  }
  const range = (D) => Math.max(1, ...D.hours.map((h) => Math.max(h.gen || 0, h.pump || 0)));

  /** Legfeljebb három megállapítás az ablakról; csak azt mondja, amit az adat mutat. */
  function findings(D, en) {
    const t = (hu, e) => (en ? e : hu), N = (v, d) => EU.nf(v, d, en), out = [], at = (h) => EU.clock(h.ms);
    if (D.buy != null && D.sell != null) {
      const d = D.sell - D.buy, need = D.buy > 0 ? D.buy / (ET * EP) : null;
      out.push({ id: "price", title: t("Szivattyúzáskor átlagosan " + N(D.buy) + ", termeléskor " + N(D.sell) + " €/MWh volt az ár", "The price averaged " + N(D.buy) + " €/MWh while pumping and " + N(D.sell) + " €/MWh while generating"),
        text: d <= 0 ? t("Ebben az időszakban tehát nem az olcsó órákban szivattyúzott. Az árat az energiával súlyoztuk.", "So in this period it did not pump in the cheap hours. The prices are weighted by energy.")
          : need == null ? t("Az árat az energiával súlyoztuk.", "The prices are weighted by energy.") : D.sell >= need ? t("A különbség fedezi a tárolás veszteségét: 79 %-os példahatásfokkal legalább " + N(need) + " €/MWh eladási ár kellett.", "The difference covers the storage losses: at an example efficiency of 79% a selling price of at least " + N(need) + " €/MWh was needed.")
          : t("A különbség kisebb, mint a tárolás vesztesége: 79 %-os példahatásfokkal " + N(need) + " €/MWh eladási ár kellett volna. A tározó tartalékot is nyújt, azért külön fizetnek.", "The difference is smaller than the storage losses: at an example efficiency of 79% a selling price of " + N(need) + " €/MWh would have been needed. Storage also provides reserves, which are paid for separately.") });
    }
    const mute = D.alt && (D.gen == null) !== (D.pump == null), g = D.gen != null, only = D.both && !mute ? null : g ? D.sell : D.buy;      // mute: óránként egy irányt közöl, és ebben az időszakban csak az egyik fordult elő
    if (only != null) out.push({ id: "one", title: g ? t("Termeléskor átlagosan " + N(only) + " €/MWh volt az ár", "The price averaged " + N(only) + " €/MWh while generating") : t("Szivattyúzáskor átlagosan " + N(only) + " €/MWh volt az ár", "The price averaged " + N(only) + " €/MWh while pumping"),
      text: mute ? (g ? t("Ebben az időszakban szivattyúzást nem közölt, ezért a két árat nem lehet összevetni.", "No pumping was reported in this period, so the two prices cannot be compared.") : t("Ebben az időszakban termelést nem közölt, ezért a két árat nem lehet összevetni.", "No generation was reported in this period, so the two prices cannot be compared.")) : g ? t("A szivattyúzást ez az ország nem közli, ezért a két árat nem lehet összevetni.", "This country does not report pumping, so the two prices cannot be compared.") : t("A termelést ez az ország nem közli, ezért a két árat nem lehet összevetni.", "This country does not report generation, so the two prices cannot be compared.") });
    if (D.both && !mute && D.pump > 0 && !D.miss) {
      const r = 100 * D.gen / D.pump;
      out.push({ id: "energy", title: t(N(D.pump / 1000, 1) + " GWh-t vett fel, " + N(D.gen / 1000, 1) + " GWh-t adott vissza", "It took " + N(D.pump / 1000, 1) + " GWh and returned " + N(D.gen / 1000, 1) + " GWh"),
        text: r > 100 * ET * EP + 5 ? t("Ez több, mint amennyi a felvett energiából visszajöhet: fogyott a korábbi készlet, vagy a felső tározóba folyó is ömlik.", "This is more than the energy taken can return: earlier stock was used, or a river also feeds the upper reservoir.") : r < 60 ? t("A különbség egy része veszteség, más része a felső tározóban maradt.", "Part of the difference is loss, and part stayed in the upper reservoir.") : t("A különbség nagy része a tárolás vesztesége.", "Most of the difference is the loss of storage.") });
    }
    if (D.topPump && D.topGen) out.push({ id: "peak", title: t("A legtöbbet " + at(D.topPump) + "-kor szivattyúzott, " + at(D.topGen) + "-kor termelt", "It pumped most at " + at(D.topPump) + " and generated most at " + at(D.topGen)),
      text: t("Szivattyúzás: " + N(D.topPump.pump) + " MW" + (num(D.topPump.price) ? ", " + N(D.topPump.price) + " €/MWh áron" : "") + ". Termelés: " + N(D.topGen.gen) + " MW" + (num(D.topGen.price) ? ", " + N(D.topGen.price) + " €/MWh áron" : "") + ".", "Pumping: " + N(D.topPump.pump) + " MW" + (num(D.topPump.price) ? " at " + N(D.topPump.price) + " €/MWh" : "") + ". Generation: " + N(D.topGen.gen) + " MW" + (num(D.topGen.price) ? " at " + N(D.topGen.price) + " €/MWh" : "") + ".") });
    const glue = (x) => x.replace(/ (?=(MW|GWh|€\/MWh)(?![a-z]))/g, "\u00a0"); return out.map((x) => ({ id: x.id, title: glue(x.title), text: glue(x.text) }));
  }

  // ================================================================ felület
  const STEP = 420, H1 = 150, H2 = 120, GAP = 34, L = 46, R = 8, T0 = 18, XB = 24;
  function mount(host, m, opt) {
    const doc = host.ownerDocument, esc = root.GF.esc, en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), N = (v, d) => EU.nf(v, d, en()), nm = (z) => EU.name(z, en());
    const still = () => !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches), list = zones(m);
    const st = { z: null, D: null, k: 0, run: false, timer: 0, w: 0, on: false };
    const when = (h) => new Date(h.ms).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "short", day: "numeric", weekday: "short", timeZone: "Europe/Budapest" }) + ", " + EU.clock(h.ms);
    if (!list.length) { host.innerHTML = '<p class="tc-none">' + t("A szivattyús tározók külön adata most nem érhető el.", "Separate data for pumped storage are not available right now.") + "</p>"; return { destroy() {}, redraw() {} }; }
    host.innerHTML = '<div class="tz-ctl"><label class="nn-zone" data-gf-nocap><span></span><select></select></label><div class="eu-play"><button type="button"></button><input type="range" min="0" step="1"><output></output></div></div>' +
      '<div class="tz-body"><div class="tz-pic"><svg viewBox="0 0 400 300" role="img"></svg><p class="tz-lvl"></p></div><div class="tz-plot"></div></div><ul class="eu-odd tz-odd"></ul>' +
      '<details class="mod-fold eu-tab tz-tab"><summary></summary><div></div></details><details class="mod-fold tz-how"><summary></summary><ul></ul></details>';
    const q = (s) => host.querySelector(s), sel = q("select"), btn = q(".eu-play button"), rng = q(".eu-play input"), out = q("output"), pic = q(".tz-pic svg"), plot = q(".tz-plot");

    // ---- a tározó képe: két medence, két vízút; a vonal vastagsága a teljesítménnyel arányos
    function picture() {
      const lab = (x, y, a, c) => '<text x="' + x + '" y="' + y + '"' + (c ? ' class="' + c + '"' : "") + ">" + a + "</text>";
      pic.setAttribute("aria-label", t("A felső és az alsó tározó számított vízszintje, köztük a termelés és a szivattyúzás", "Calculated water level of the upper and lower reservoirs, with generation and pumping between them"));
      pic.innerHTML = '<defs><clipPath id="tzUp"><path d="M22 34H178L156 92H44Z"/></clipPath><clipPath id="tzLow"><path d="M224 214H384L362 272H246Z"/></clipPath><pattern id="tzNo" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V8" class="tz-ht"/></pattern></defs>' +
        '<path class="tz-gr" d="M0 30H20L43 94H157L180 30H206L236 206H222L245 274H363L386 210H400V300H0Z"/>' +
        '<g clip-path="url(#tzUp)"><rect class="tz-w" data-w="up" x="20" y="34" width="160" height="58"/></g><g clip-path="url(#tzLow)"><rect class="tz-w" data-w="low" x="222" y="214" width="164" height="58"/></g>' +
        '<path class="tz-pp" d="M96 92V178Q96 196 114 196H132"/><path class="tz-pp" d="M188 196H262Q280 196 280 214"/>' +
        '<g class="tz-f g"><path d="M90 92V180Q90 202 112 202H132"/><path d="M188 202H256Q274 202 274 214"/></g><g class="tz-f p"><path d="M132 190H118Q102 190 102 174V92"/><path d="M286 214Q286 190 264 190H188"/></g>' +
        '<circle class="tz-m" cx="160" cy="196" r="30"/><g class="tz-r">' + [0, 60, 120, 180, 240, 300].map((a) => '<path d="M160 188C168 184 176 180 184 184L181 192C174 189 168 192 163 196Z" transform="rotate(' + a + ' 160 196)"/>').join("") + '</g><circle class="tz-h" cx="160" cy="196" r="6"/>' +
        lab(100, 22, t("felső tározó", "upper reservoir"), "k") + lab(304, 292, t("alsó tározó", "lower reservoir"), "k") + lab(214, 132, "", "v g") + lab(214, 150, "", "s g") + lab(56, 246, "", "v p") + lab(56, 264, "", "s p");
    }
    function paint() {
      const D = st.D, h = D.hours[st.k], f = fill(D, h), mx = range(D), set = (cl, v) => { const g = pic.querySelector(".tz-f." + cl); g.style.strokeWidth = v > 0 ? (2 + 8 * v / mx).toFixed(1) : 0; g.setAttribute("class", "tz-f " + cl + (v > 0 ? "" : " off")); };
      const w = (k, v) => { const r = pic.querySelector('[data-w="' + k + '"]'), top = k === "up" ? 34 : 214, hh = 58; r.setAttribute("class", "tz-w" + (v == null ? " no" : "")); r.style.transform = "translateY(" + (v == null ? 0 : (hh * (1 - (0.15 + 0.75 * v))).toFixed(1)) + "px)"; r.setAttribute("y", top); };
      w("up", f); w("low", f == null ? null : 1 - f); set("g", h.gen); set("p", h.pump);
      const net = (h.gen || 0) - (h.pump || 0), known = num(h.gen) || num(h.pump); pic.querySelector(".tz-r").setAttribute("class", "tz-r" + (!known || Math.max(h.gen || 0, h.pump || 0) < 0.5 ? " off" : net < 0 ? " back" : ""));
      const say = (k, name, dir) => { const v = pic.querySelector(".v." + k), s = pic.querySelector(".s." + k); v.textContent = num(h[dir]) ? N(h[dir]) + " MW" : D.has[dir] && gap(h, D.has, D.alt) ? t("nincs adat", "no data") : t("nincs közölve", "not reported"); s.textContent = name; };
      say("g", t("termel ▼", "generating ▼"), "gen"); say("p", t("szivattyúz ▲", "pumping ▲"), "pump");
      out.textContent = when(h); rng.value = st.k; rng.setAttribute("aria-valuetext", when(h) + ", " + read(h));
      q(".tz-lvl").innerHTML = f == null ? esc(D.run ? t("Ebben az órában a készlet nem számítható.", "The stock cannot be calculated for this hour.") : D.alt ? t("A készlet nem számítható: itt óránként csak az egyik irányt közlik, azt, amerre a tározó épp dolgozik.", "The stock cannot be calculated: only one direction is reported each hour, the one the reservoir is working in.") : t("A készlet nem számítható: ehhez mindkét irány adata kell, legalább 24 egymást követő órára.", "The stock cannot be calculated: it needs data for both directions for at least 24 consecutive hours."))
        : (D.since > 0 ? t("A készlet változása ", "Change in stock since ") + esc(when(D.hours[D.since])) + t(" óta: ", ": ") : t("A készlet változása az időszak kezdete óta: ", "Change in stock since the start of the period: ")) + "<b>" + (h.level > 0 ? "+" : "") + N(h.level / 1000, 1) + ' GWh</b> <span class="gq gq-calculated"><span class="sw" aria-hidden="true"></span>' + t("SZÁMÍTOTT", "CALCULATED") + "</span>";
      const x = plot.querySelector(".tz-now"); if (x) { const X = st.X(st.k); x.setAttribute("transform", "translate(" + X.toFixed(1) + " 0)"); const p = plot.querySelector(".tz-pt"); if (num(h.price)) { p.setAttribute("cy", st.Y(h.price).toFixed(1)); p.style.display = ""; } else p.style.display = "none";
        const l = plot.querySelector(".tz-tag"), right = X > st.w * 0.72; l.setAttribute("text-anchor", right ? "end" : "start"); l.setAttribute("x", right ? -7 : 7); l.textContent = num(h.price) ? N(h.price) + " €/MWh" : t("nincs ár", "no price"); }
    }
    const read = (h) => { const D = st.D, a = [], none = gap(h, D.has, D.alt) ? t("nincs adat", "no data") : t("nincs közölve", "not reported"); if (D.has.gen) a.push(t("termelés ", "generation ") + (num(h.gen) ? N(h.gen) + " MW" : none)); if (D.has.pump) a.push(t("szivattyúzás ", "pumping ") + (num(h.pump) ? N(h.pump) + " MW" : none)); a.push(t("ár ", "price ") + (num(h.price) ? N(h.price) + " €/MWh" : t("nincs adat", "no data"))); return a.join(", "); };

    // ---- két ábra egymás alatt, közös időtengellyel: felül a teljesítmény két iránya, alul az ár; a háttérsáv a szivattyúzás óráit jelöli mindkettőn
    function nice(v) { const e = Math.pow(10, Math.floor(Math.log10(v))), k = v / e; return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * e; }
    function chart() {
      const D = st.D, W = st.w = Math.max(260, Math.round(plot.clientWidth)), n = D.hours.length, step = (W - L - R) / n, bw = Math.max(1, step - (step > 6 ? 2 : 1)), X = st.X = (k) => L + step * (k + 0.5), top = nice(range(D)), y1 = (v) => T0 + H1 / 2 - v / top * (H1 / 2);
      const P = D.hours.map((h) => h.price).filter(num), hi = P.length ? nice(Math.max(10, ...P)) : 100, lo = P.length && Math.min(...P) < 0 ? -nice(Math.max(10, -Math.min(...P))) : 0, b = T0 + H1 + GAP, Y = st.Y = (v) => b + (hi - v) / (hi - lo) * H2, HH = b + H2 + XB; let s = "";
      const band = (k0, k1) => '<rect class="bd" x="' + (L + step * k0).toFixed(1) + '" width="' + (step * (k1 - k0)).toFixed(1) + '" y="' + T0 + '" height="' + (HH - XB - T0) + '"/>'; let a = -1;
      D.hours.concat([{}]).forEach((h, k) => { const on = pumping(h, D); if (on && a < 0) a = k; if (!on && a >= 0) { s += band(a, k); a = -1; } });
      [top, 0, -top].forEach((v) => { s += '<path class="gl' + (v ? "" : " z") + '" d="M' + L + " " + y1(v) + "H" + (W - R) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (y1(v) + 4) + '">' + N(Math.abs(v)) + "</text>"; });
      [hi, hi / 2, 0].concat(lo < 0 ? [lo] : []).forEach((v) => { if (v < 0 && Y(v) - Y(0) < 12) return; s += '<path class="gl' + (v ? "" : " z") + '" d="M' + L + " " + Y(v).toFixed(1) + "H" + (W - R) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '">' + N(v) + "</text>"; });
      D.hours.forEach((h, k) => {
        const x = X(k) - bw / 2, bar = (v, up, c) => { const y = y1(up ? v : -v), z = y1(0), r = Math.min(2, bw / 2, Math.abs(z - y)); return v > 0 ? '<path class="' + c + '" d="M' + x.toFixed(1) + " " + z + "V" + (up ? y + r : y - r).toFixed(1) + "Q" + x.toFixed(1) + " " + y.toFixed(1) + " " + (x + r).toFixed(1) + " " + y.toFixed(1) + "H" + (x + bw - r).toFixed(1) + "Q" + (x + bw).toFixed(1) + " " + y.toFixed(1) + " " + (x + bw).toFixed(1) + " " + (up ? y + r : y - r).toFixed(1) + "V" + z + 'Z"/>' : ""; };
        s += bar(h.gen, true, "g") + bar(h.pump, false, "p"); if (D.has.gen && !num(h.gen) && gap(h, D.has, D.alt)) s += '<rect class="no" x="' + x.toFixed(1) + '" y="' + T0 + '" width="' + bw.toFixed(1) + '" height="' + H1 / 2 + '"/>'; if (D.has.pump && !num(h.pump) && gap(h, D.has, D.alt)) s += '<rect class="no" x="' + x.toFixed(1) + '" y="' + (T0 + H1 / 2) + '" width="' + bw.toFixed(1) + '" height="' + H1 / 2 + '"/>';
        const d = new Date(h.ms).toLocaleTimeString("en-GB", { hour: "2-digit", timeZone: "Europe/Budapest" }); if (d === "00" && k > 0) s += '<path class="dy" d="M' + (L + step * k).toFixed(1) + " " + T0 + "V" + (HH - XB + 6) + '"/>';
        if (d === "12" && X(k) > L + 30 && X(k) < W - R - 30) s += '<text class="tx" x="' + X(k).toFixed(1) + '" y="' + (HH - 5) + '">' + esc(new Date(h.ms).toLocaleDateString(en() ? "en-GB" : "hu-HU", { month: "short", day: "numeric", timeZone: "Europe/Budapest" })) + "</text>";
      });
      let d = "", on = false; D.hours.forEach((h, k) => { if (!num(h.price)) { on = false; return; } const x0 = (L + step * k).toFixed(1), y = Y(h.price).toFixed(1); d += (on ? "V" + y : "M" + x0 + " " + y) + "H" + (L + step * (k + 1)).toFixed(1); on = true; });
      if (!D.both) s += '<text class="tx" x="' + ((L + W - R) / 2).toFixed(1) + '" y="' + (T0 + H1 * (D.has.gen ? 0.75 : 0.25) + 4) + '">' + (D.has.gen ? t("a szivattyúzást nem közli", "pumping is not reported") : t("a termelést nem közli", "generation is not reported")) + "</text>";
      s += '<path class="pr" d="' + d + '"/><text class="hd" x="' + L + '" y="11">' + (W < 460 ? t("Termelés ↑, szivattyúzás ↓, MW", "Generation ↑, pumping ↓, MW") : t("Termelés (fölfelé) és szivattyúzás (lefelé), MW", "Generation (up) and pumping (down), MW")) + '</text><text class="hd" x="' + L + '" y="' + (b - 9) + '">' + t("Másnapi ár, €/MWh", "Day-ahead price, €/MWh") + "</text>";
      s += '<g class="tz-now"><path d="M0 ' + T0 + "V" + (HH - XB) + '"/><circle class="tz-pt" r="4.5"/><text class="tz-tag" y="' + (b + 12) + '"></text></g>';
      plot.innerHTML = '<svg viewBox="0 0 ' + W + " " + HH + '" width="' + W + '" height="' + HH + '" role="img" aria-label="' + esc(t("Óránkénti termelés és szivattyúzás, alatta a másnapi ár", "Hourly generation and pumping, with the day-ahead price below")) + ": " + esc(nm(st.z)) + '"><defs><pattern id="tzMiss" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" class="tz-ht"/></pattern></defs>' + s + "</svg>" +
        '<p class="tz-key">' + (D.has.gen ? '<span><i class="g"></i>' + t("termelés", "generation") + "</span>" : "") + (D.has.pump ? '<span><i class="p"></i>' + t("szivattyúzás", "pumping") + "</span>" : "") + '<span><i class="l"></i>' + t("ár", "price") + "</span>" + (D.both ? '<span><i class="b"></i>' + (D.alt ? t("ezekben az órákban szivattyúzást közölt", "hours with reported pumping") : t("ezekben az órákban többet szivattyúzott, mint amennyit termelt", "hours when it pumped more than it generated")) + "</span>" : "") + (D.miss ? '<span><i class="n"></i>' + t("nincs adat", "no data") + "</span>" : "") + ' <span class="gq gq-measured"><span class="sw" aria-hidden="true"></span>' + t("MÉRT", "MEASURED") + "</span></p>";
    }
    function text() {
      const D = st.D; q(".nn-zone span").textContent = t("Ország:", "Country:"); sel.setAttribute("aria-label", t("Ország vagy árzóna", "Country or bidding zone"));
      sel.innerHTML = list.map((o) => '<option value="' + o.z + '"' + (o.z === st.z ? " selected" : "") + ">" + esc(nm(o.z)) + (o.D.both ? "" : o.D.has.gen ? t(" (csak termelés)", " (generation only)") : t(" (csak szivattyúzás)", " (pumping only)")) + "</option>").join("");
      q(".tz-odd").innerHTML = findings(D, en()).map((f) => "<li><b>" + esc(f.title) + "</b><p>" + esc(f.text) + "</p></li>").join("");
      q(".tz-tab summary").textContent = t("Minden óra táblázatban", "Every hour in a table"); q(".tz-how summary").textContent = t("Források és számítás", "Sources and calculation");
      const cell = (v, d) => "<td>" + (num(v) ? N(v, d) : "–") + "</td>";
      q(".tz-tab div").innerHTML = '<table><thead><tr><th class="l">' + t("Óra kezdete", "Hour starting") + "</th><th>" + t("Termelés, MW", "Generation, MW") + "</th><th>" + t("Szivattyúzás, MW", "Pumping, MW") + "</th><th>" + t("Ár, €/MWh", "Price, €/MWh") + "</th><th>" + t("Készletváltozás, GWh", "Change in stock, GWh") + "</th></tr></thead><tbody>" + D.hours.slice().reverse().map((h) => '<tr><td class="l">' + esc(when(h)) + "</td>" + cell(h.gen) + cell(h.pump) + cell(h.price, 1) + cell(num(h.level) ? h.level / 1000 : null, 1) + "</tr>").join("") + "</tbody></table>";
      const wide = EU.SPLIT[st.z]; q(".tz-how ul").innerHTML = [
        t("Termelés és szivattyúzás: ENTSO-E Transparency Platform, a szivattyús tározók mindkét iránya külön, órás átlag. Előzetes adat, később változhat.", "Generation and pumping: ENTSO-E Transparency Platform, both directions of pumped storage separately, hourly averages. Preliminary data that may change later."),
        t("Ár: másnapi piac, ENTSO-E.", "Price: day-ahead market, ENTSO-E.") + (wide ? t(" Ennek az országnak több árzónája van, itt ezek egyszerű átlaga szerepel.", " This country has several bidding zones; their simple average is shown.") : "") + t(" Az időszak addig nyúlik vissza, ameddig az ár az oldal adatában megvan.", " The period goes back as far as the price is available in the data of this page."),
        t("Készletváltozás: szivattyúzás · 0,88 − termelés / 0,90, óráról órára összeadva. A két hatásfok a példagépé. A medencék tényleges vízállását nem közlik, ezért a kép csak a mozgás irányát és arányát mutatja, nem azt, hogy mennyire van tele a tározó.", "Change in stock: pumping · 0.88 − generation / 0.90, added up hour by hour. The two efficiencies are those of the example machine. The actual water levels are not published, so the picture shows only the direction and proportion of the movement, not how full the reservoir is."),
        t("A felső tározókba folyó patakok és folyók vizét a számítás nem látja. Ahol ilyen van, ott a valódi készlet lassabban fogy.", "The calculation does not see water flowing into the upper reservoirs from streams and rivers. Where there is such inflow, the real stock falls more slowly."),
        t("Ahol egy óra adata hiányzik, ott az ábra vonalkázott, és a készlet nem számítható. A hiány nem nulla.", "Where an hour is missing, the chart is hatched and the stock is not calculated. Missing is not zero.")].concat(Object.keys(D.odd).map((i) => t("Egy órára (" + when({ ms: Date.parse(m.ts[i]) }) + ") a forrás " + N(D.odd[i]) + " MW-ot közöl. Ez nem lehet valódi, ezért hiánynak számít.", "For one hour (" + when({ ms: Date.parse(m.ts[i]) }) + ") the source reports " + N(D.odd[i]) + " MW. This cannot be real, so it counts as missing."))).map((x) => "<li>" + esc(x) + "</li>").join("");
      btn.setAttribute("aria-label", st.run ? t("Lejátszás szüneteltetése", "Pause playback") : t("Az időszak lejátszása", "Play the period")); rng.setAttribute("aria-label", t("Óra", "Hour"));
    }
    function all() { picture(); text(); chart(); paint(); }
    function stop() { clearInterval(st.timer); st.timer = 0; st.run = false; btn.className = ""; btn.setAttribute("aria-label", t("Az időszak lejátszása", "Play the period")); }
    function play() { if (st.k >= st.D.hours.length - 1) st.k = 0; st.run = true; btn.className = "run"; btn.setAttribute("aria-label", t("Lejátszás szüneteltetése", "Pause playback")); paint(); st.timer = setInterval(() => { if (doc.hidden || !st.on) return; if (st.k >= st.D.hours.length - 1) return stop(); st.k++; paint(); }, STEP); }
    function pick(z) { const o = list.find((x) => x.z === z) || list.find((x) => EU.PARENT[x.z] === z) || list[0]; stop(); st.z = o.z; st.D = o.D; st.k = o.D.hours.length - 1; rng.max = st.k; all(); }
    sel.addEventListener("change", () => { pick(sel.value); if (opt && opt.onPick) opt.onPick(sel.value); });
    btn.addEventListener("click", () => (st.run ? stop() : play())); rng.addEventListener("input", () => { stop(); st.k = +rng.value; paint(); });
    const at = (e) => { const s = plot.querySelector("svg"); if (!s || !s.contains(e.target)) return; const r = s.getBoundingClientRect(), k = Math.floor((e.clientX - r.left - L) / (st.w - L - R) * st.D.hours.length); if (k < 0 || k >= st.D.hours.length) return; stop(); if (k !== st.k) { st.k = k; paint(); } };
    plot.addEventListener("pointerdown", at); plot.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && !st.run || e.buttons) at(e); });
    const seen = root.IntersectionObserver ? new IntersectionObserver((es) => { st.on = es[es.length - 1].isIntersecting; host.classList.toggle("on", st.on && !still()); }) : null; if (seen) seen.observe(q(".tz-body")); else { st.on = true; host.classList.toggle("on", !still()); }
    const size = root.ResizeObserver ? new ResizeObserver(() => { if (st.D && Math.round(plot.clientWidth) !== st.w && plot.clientWidth) { chart(); paint(); } }) : null; if (size) size.observe(plot);
    pick(opt && opt.zone); host.setAttribute("data-ready", "1");
    return { redraw: all, pick, destroy() { stop(); if (seen) seen.disconnect(); if (size) size.disconnect(); host.textContent = ""; host.removeAttribute("data-ready"); } };
  }
  return { series, fill, zones, findings, range, mount, ET, EP };
});
