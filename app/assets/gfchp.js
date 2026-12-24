/* EuroPhase – kapcsolt hő- és villamosenergia-termelés (CHP) és hulladékhő: oktatási kalkulátor. Nem mérés és nem egy konkrét erőmű.
   Források: (EU) 2023/1791 irányelv III. melléklet (primerenergia-megtakarítás, 10 % küszöb, 270 g CO2/kWh);
   (EU) 2015/2402 rendelet a (EU) 2023/2104 módosítással (referencia-hatásfokok, alsó fűtőérték, 2024-től épült egység);
   földgáz CO2-tényező: IPCC 2006, 56 100 kg/TJ (kb. 202 g/kWh tüzelőhő). Tesztek: tests/test_gfchp.js. */
(function (root) {
  "use strict";
  var G = {};
  G.REF_E = 53;                                             // földgáz, külön villamosenergia-termelés, %
  G.REF_H = { hot: 92, steam: 87, direct: 84 };             // földgáz, külön hőtermelés, %
  G.CO2_GAS = 202;                                          // g CO2 / kWh tüzelőhő
  G.ETA_I = 0.8;                                            // feltételezett belső turbinahatásfok a gőzelvételnél
  G.GRADE = 0.5;                                            // feltételezett hőszivattyú-jósági fok (a Carnot-érték hányada)

  // Energiamérleg és primerenergia-megtakarítás. Hatásfokok %-ban; érvénytelen bemenetre null.
  G.balance = function (fuel, etaE, etaH, refE, refH) {
    if (!(fuel > 0 && etaE >= 0 && etaH >= 0 && etaE + etaH > 0 && etaE + etaH <= 100 && refE > 0 && refH > 0)) return null;
    var e = fuel * etaE / 100, h = fuel * etaH / 100, sep = e / (refE / 100) + h / (refH / 100);
    return { e: e, h: h, loss: fuel - e - h, total: etaE + etaH, sep: sep, pes: (1 - fuel / sep) * 100, co2: G.CO2_GAS / ((etaE + etaH) / 100) };
  };
  // Elvételes turbina: az elvett hő exergiája ≈ a kieső villamos munka. beta = MWh villamos energia / MWh hő.
  G.extraction = function (tExt, tCond, etaI) {
    if (!(tExt > tCond && etaI > 0)) return null;
    var beta = etaI * (1 - (tCond + 273.15) / (tExt + 273.15));
    return { beta: beta, cop: 1 / beta };
  };
  // Hulladékhő megemelése hőszivattyúval.
  G.heatPump = function (tSrc, tSup, grade) {
    if (!(tSup > tSrc && grade > 0)) return null;
    var cop = grade * (tSup + 273.15) / (tSup - tSrc);
    return { cop: cop, elPerHeat: 1 / cop };
  };

  G.PRESETS = [
    { id: "engine", e: 42, h: 46, hu: "Gázmotor", en: "Gas engine" },
    { id: "gt", e: 33, h: 50, hu: "Gázturbina hőhasznosító kazánnal", en: "Gas turbine with heat recovery" },
    { id: "ccgt", e: 46, h: 40, hu: "Kombinált ciklus hőkiadással", en: "Combined cycle with heat output" },
    { id: "bp", e: 22, h: 65, hu: "Ellennyomású gőzturbina", en: "Back-pressure steam turbine" }
  ];

  function tr(hu, en) { return root.GFI18n?.language === "en" ? en : hu; }
  function f(v, d) { return new Intl.NumberFormat(tr("hu-HU", "en-GB"), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v); }
  function tile(k, v, unit) { return '<div class="tile"><div class="k">' + k + '</div><div class="v num">' + v + (unit ? " <small>" + unit + "</small>" : "") + "</div></div>"; }
  function slider(key, label, min, max, step, value, unit) {
    return '<label class="chp-sl"><span>' + label + '</span><input type="range" data-k="' + key + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + value + '"><output data-o="' + key + '">' + f(value, 0) + " " + unit + "</output></label>";
  }

  G.verdict = function (r) {
    if (!r) return tr("A villamos és a hőhatásfok együtt 0-nál nagyobb, és legfeljebb 100 % lehet.", "Electrical plus heat efficiency must be above 0 and at most 100%.");
    if (r.pes >= 10) return tr("Eléri a nagy hatásfokú kapcsolt termelés 10 %-os megtakarítási küszöbét.", "Meets the 10% savings threshold for high-efficiency cogeneration.");
    if (r.pes > 0) return tr("Van megtakarítás, de 10 % alatti: az irányelv szerint ez csak kis- és mikroegységnél lehet nagy hatásfokú.", "There are savings below 10%: under the directive only small and micro units may still qualify.");
    return tr("Nincs primerenergia-megtakarítás a külön termeléshez képest.", "No primary energy savings compared with separate production.");
  };

  G.resultsHtml = function (s) {
    var r = G.balance(100, s.e, s.h, G.REF_E, G.REF_H[s.heat]), x = G.extraction(s.tExt, s.tCond, G.ETA_I), p = G.heatPump(s.tSrc, s.tSup, G.GRADE);
    var main = r ? '<div class="tiles">' +
      tile(tr("Villamos teljesítmény", "Electric output"), f(r.e, 0), "MW") + tile(tr("Hasznos hő", "Useful heat"), f(r.h, 0), "MW") +
      tile(tr("Veszteség", "Losses"), f(r.loss, 0), "MW") + tile(tr("Teljes hatásfok", "Total efficiency"), f(r.total, 0), "%") +
      tile(tr("Külön termeléshez szükséges tüzelőhő", "Fuel needed for separate production"), f(r.sep, 1), "MW") +
      tile(tr("Primerenergia-megtakarítás", "Primary energy savings"), f(r.pes, 1), "%") +
      tile(tr("CO₂ a hasznos energiára", "CO₂ per useful energy"), f(r.co2, 0), "g/kWh") + "</div>" : "";
    var co2 = r ? " " + (r.co2 < 270 ? tr("A CO₂-érték a 270 g/kWh határ alatt van (új, fosszilis tüzelésű egységre ez is feltétel).", "CO₂ is below the 270 g/kWh limit that also applies to new fossil-fired units.")
      : tr("A CO₂-érték eléri a 270 g/kWh határt: új, fosszilis tüzelésű egység így nem lehetne nagy hatásfokú.", "CO₂ reaches the 270 g/kWh limit: a new fossil-fired unit could not qualify.")) : "";
    return {
      main: main + '<p class="note" role="status"><b>' + G.verdict(r) + "</b>" + co2 + "</p>",
      ext: x ? '<div class="tiles">' + tile(tr("Kieső villamos energia 1 MWh hőért", "Electricity given up per MWh of heat"), f(x.beta, 3), "MWh") +
        tile(tr("Ez egy ekkora jóságú „virtuális hőszivattyú”", "Equivalent “virtual heat pump” COP"), f(x.cop, 1), "") + "</div>" : "<p class=\"note\">" + tr("Az elvételi hőmérséklet legyen a kondenzátoré fölött.", "Extraction temperature must exceed condenser temperature.") + "</p>",
      pump: p ? '<div class="tiles">' + tile(tr("A hőszivattyú jósági száma (COP)", "Heat pump COP"), f(p.cop, 1), "") +
        tile(tr("Villamosenergia-igény 1 MWh hőhöz", "Electricity per MWh of heat"), f(p.elPerHeat, 2), "MWh") + "</div>" : "<p class=\"note\">" + tr("A kívánt hőmérséklet legyen a forrásé fölött.", "Supply temperature must exceed source temperature.") + "</p>"
    };
  };

  G.mount = function (host) {
    if (!host) return;
    var s = { preset: "engine", e: 42, h: 46, heat: "hot", tExt: 110, tCond: 30, tSrc: 35, tSup: 80 }, open = false;
    host.setAttribute("data-i18n-ignore", "");
    function update() {
      var out = G.resultsHtml(s);
      host.querySelector("[data-r=main]").innerHTML = out.main;
      host.querySelector("[data-r=ext]").innerHTML = out.ext;
      host.querySelector("[data-r=pump]").innerHTML = out.pump;
      host.querySelectorAll("input[data-k]").forEach(function (i) {
        var k = i.getAttribute("data-k"), unit = k === "e" || k === "h" ? "%" : "°C";
        if (+i.value !== s[k]) i.value = s[k];
        host.querySelector('[data-o="' + k + '"]').textContent = f(s[k], 0) + " " + unit;
      });
      host.querySelectorAll("button[data-preset]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-preset") === s.preset)); });
    }
    function draw() {
      var lex = "https://eur-lex.europa.eu/eli/";
      host.innerHTML = '<header class="sub-head"><h3>' + tr("Kapcsolt hő- és villamosenergia-termelés", "Combined heat and power") + '</h3><p class="sec-sub">' +
        tr("Ha egy erőmű a hulladékhőt is hasznosítja, kevesebb tüzelőből ad ugyanannyi villamos energiát és hőt. Oktatási számítás, nem mérés.",
          "A plant that also uses its waste heat delivers the same electricity and heat from less fuel. Educational calculation, not a measurement.") + "</p></header>" +
        '<details class="mod-fold"' + (open ? " open" : "") + "><summary>" + tr("Kalkulátor: megtakarítás, gőzelvétel, hulladékhő", "Calculator: savings, steam extraction, waste heat") + "</summary>" +
        "<h4>" + tr("1. Energiamérleg 100 MW tüzelőhőre (földgáz)", "1. Energy balance for 100 MW of fuel (natural gas)") + "</h4>" +
        '<p class="hint">' + tr("A példák kerekített, szemléltető hatásfokok, nem egy konkrét erőmű adatai.", "The examples are rounded, illustrative efficiencies, not data of a specific plant.") + "</p>" +
        '<div class="chips" role="group" aria-label="' + tr("Példák", "Examples") + '">' + G.PRESETS.map(function (p) { return '<button type="button" class="chip" data-preset="' + p.id + '">' + tr(p.hu, p.en) + "</button>"; }).join("") + "</div>" +
        slider("e", tr("Villamos hatásfok", "Electrical efficiency"), 0, 60, 1, s.e, "%") + slider("h", tr("Hőhatásfok", "Heat efficiency"), 0, 90, 1, s.h, "%") +
        '<label class="chp-sl"><span>' + tr("A kiadott hő formája", "Form of heat delivered") + '</span><select data-heat><option value="hot">' + tr("forró víz (referencia 92 %)", "hot water (reference 92%)") +
        '</option><option value="steam">' + tr("gőz (referencia 87 %)", "steam (reference 87%)") + '</option><option value="direct">' + tr("füstgáz közvetlenül (referencia 84 %)", "direct exhaust gas (reference 84%)") + "</option></select></label>" +
        '<div data-r="main"></div>' +
        "<h4>" + tr("2. Gőzelvétel: mennyi villamos energiát adunk fel a hőért?", "2. Steam extraction: how much electricity is given up for heat?") + "</h4>" +
        '<p class="hint">' + tr("Az elvett gőz még dolgozhatna a turbinában. Minél melegebb hőt kérünk, annál több villamos energia marad el.", "Extracted steam could still work in the turbine. The hotter the heat required, the more electricity is lost.") + "</p>" +
        slider("tExt", tr("Elvételi hőmérséklet", "Extraction temperature"), 60, 180, 5, s.tExt, "°C") + slider("tCond", tr("Kondenzátor-hőmérséklet", "Condenser temperature"), 20, 55, 1, s.tCond, "°C") +
        '<div data-r="ext"></div>' +
        "<h4>" + tr("3. Hulladékhő megemelése hőszivattyúval", "3. Upgrading waste heat with a heat pump") + "</h4>" +
        slider("tSrc", tr("Hulladékhő hőmérséklete", "Waste heat temperature"), 10, 70, 5, s.tSrc, "°C") + slider("tSup", tr("Kívánt előremenő hőmérséklet", "Required supply temperature"), 40, 130, 5, s.tSup, "°C") +
        '<div data-r="pump"></div>' +
        "<h4>" + tr("Feltevések és források", "Assumptions and sources") + "</h4><ul class=\"hint\">" +
        "<li>" + tr("Megtakarítás = 1 − 1 / (hőhatásfok / referencia + villamos hatásfok / referencia). ", "Savings = 1 − 1 / (heat efficiency / reference + electrical efficiency / reference). ") +
        '<a href="' + lex + 'dir/2023/1791/oj" target="_blank" rel="noopener">(EU) 2023/1791, ' + tr("III. melléklet", "Annex III") + "</a></li>" +
        "<li>" + tr("Referencia (földgáz, 2024-től épült egység, alsó fűtőérték): villamos energia 53 %, hő 92 / 87 / 84 %. Az éghajlati és hálózati veszteség-korrekciót nem alkalmazzuk. ",
          "References (natural gas, units built from 2024, net calorific value): electricity 53%, heat 92 / 87 / 84%. Climate and grid-loss corrections are not applied. ") +
        '<a href="' + lex + 'reg_del/2023/2104/oj" target="_blank" rel="noopener">(EU) 2023/2104</a></li>' +
        "<li>" + tr("CO₂: 202 g/kWh tüzelőhő (IPCC 2006, földgáz). Gőzelvétel: 80 % belső turbinahatásfok, ideális hőforgalommal. Hőszivattyú: a Carnot-érték 50 %-a. Ezek egyszerűsítő feltevések; valós berendezésnél a gyártói adat számít.",
          "CO₂: 202 g/kWh of fuel (IPCC 2006, natural gas). Extraction: 80% internal turbine efficiency, ideal heat transfer. Heat pump: 50% of the Carnot value. These are simplifications; real equipment data govern.") + "</li></ul></details>";
      host.querySelector("select[data-heat]").value = s.heat;
      host.querySelector("details").addEventListener("toggle", function (ev) { open = ev.target.open; });
      update();
    }
    host.addEventListener("input", function (ev) {
      var k = ev.target.getAttribute && ev.target.getAttribute("data-k"); if (!k) return;
      s[k] = +ev.target.value; if (k === "e" || k === "h") s.preset = null; update();
    });
    host.addEventListener("change", function (ev) { if (ev.target.matches("select[data-heat]")) { s.heat = ev.target.value; update(); } });
    host.addEventListener("click", function (ev) {
      var b = ev.target.closest("button[data-preset]"); if (!b) return;
      var p = G.PRESETS.find(function (x) { return x.id === b.getAttribute("data-preset"); });
      s.preset = p.id; s.e = p.e; s.h = p.h; update();
    });
    document.addEventListener("gf-language", draw);
    draw();
  };

  root.GFChp = G;
  if (typeof module !== "undefined" && module.exports) module.exports = G;
})(typeof window !== "undefined" ? window : globalThis);
