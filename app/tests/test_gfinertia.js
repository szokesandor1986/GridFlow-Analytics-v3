// A forgó tömeg számítási rétegének tesztje (assets/gfinertia.js), böngésző nélkül.  Futtatás: node tests/test_gfinertia.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ctx = { console, module: undefined }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "assets", "gfinertia.js"), "utf8"), ctx);
const G = ctx.GFInertia; let fail = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  HIBA ") + m); if (!c) fail++; };
const near = (a, b, t = 1e-9) => Math.abs(a - b) <= t * Math.max(1, Math.abs(b));
const J = (x) => JSON.stringify(x);

console.log("[RoCoF]");
ok(near(G.rocof(2000, 3000), 0.0375), "2000 GWs, 3000 MW: 0,0375 Hz/s (ΔP·f0/(2E))");
ok(near(G.rocof(1000), 0.075), "alapértelmezett referencia-kiesés 3000 MW");
ok(near(G.rocof(1000, 1500, 50), 0.0375), "a kiesés mérete állítható");
ok(G.rocof(0) === null && G.rocof(null) === null && G.rocof(-3) === null && G.rocof(NaN) === null, "érvénytelen E: null (nem végtelen)");
ok(near(G.eAtRocof(0.5, 3000), 150), "a 0,5 Hz/s küszöbhöz 150 GWs tartozik 3000 MW-nál");
ok(near(G.rocof(G.eAtRocof(1.0, 2500), 2500), 1.0), "az E-küszöb és a RoCoF egymás inverze");
ok(G.reliefZone(0.04) === "alatta" && G.reliefZone(0.5) === "köztes" && G.reliefZone(1) === "köztes" && G.reliefZone(1.2) === "felette" && G.reliefZone(null) === null, "az ENTSO-E két küszöbéhez képest");

console.log("[érzékenységi sáv]");
const b = G.band(100, 0.10);
ok(near(b[0], 100 * 0.9 / 1.1) && near(b[1], 100 * 1.1 / 0.9), "E·(1−s)/(1+s) … E·(1+s)/(1−s) (azonos az inertia.py-val)");
ok(G.band(100, 0)[0] === 100 && G.band(100, 0)[1] === 100, "0 érzékenység: nincs sáv");
ok(near(G.band(100, 5)[0], 100 * 0.7 / 1.3), "a túl nagy érzékenység 30 %-ra vágva");
ok(G.band(null) === null && G.band(NaN) === null, "hiányzó érték: nincs sáv");
const bs = G.bandSeries([100, null, 50], 0.1);
ok(bs.lo[1] === null && bs.hi[1] === null && near(bs.lo[2], 50 * 0.9 / 1.1), "sorozat: a hiány megmarad");

console.log("[arányok]");
ok(near(G.share(30, 120), 25) && G.share(30, 0) === null && G.share(null, 10) === null && G.share(0, 10) === 0, "részarány (a nulla érvényes, a nulla nevező nem)");
ok(J(G.shareSeries([1, null, 3], [4, 4, 0])) === "[25,null,null]", "részarány-sorozat");

console.log("[történeti órák összehasonlítása]");
const d = {t:[0,3600,7200,10800,14400,18000,15*86400], total:[1500,600,300,100,700,null,500], gen:[280000,282000,280000,400000,280000,280000,280000], inv:[20000,170000,270000,390000,290000,20000,275000], nAll:[29,29,28,29,29,29,29], nCore:[20,20,20,20,20,20,20]};
const hours = G.pairedHours(d,20);
ok(hours.length===5 && hours[0].t===0 && hours.every(h=>h.share>=0 && h.share<=100), "csak érvényes közös adatok; nulla időbélyeg érvényes, hiány és >100% kizárása");
const pair = G.comparableHours(hours);
ok(pair.low.t===0 && pair.high.t===3600 && pair.genDiff<0.02, "azonos zónaszám, 14 nap, legfeljebb 2% termelési eltérés; max share gap");
ok(near(G.rocof(pair.high.e,3000)/G.rocof(pair.low.e,3000),2.5), "azonos kiesés, fordított energia/RoCoF-arány");
ok(G.comparableHours([])===null && G.comparableHours(hours.filter(x=>x.zones===28))===null, "nincs illeszkedő pár");
ok(G.pairedHours({...d,nCore:d.nCore.map(()=>19)},20).length===0, "hiányzó törzszóna nem pótolható");
ok(G.comparableHours([hours[0],{...hours[1],t:0}])===null, "azonos óra nem párosítható");
const tie=G.comparableHours([hours[0],hours[1],{...hours[1],t:7200}]);
ok(tie.high.t===3600,"azonos különbségnél kronológiai tie-break");
ok(G.comparableHours([{...hours[0],share:5},{...hours[1],share:5}])===null,"azonos részarány nem szemléltet összehasonlítást");

console.log("[gyors frekvenciatámogatás – tiszta demonstráció]");
const at=(t, peak=1500)=>G.supportAt(1000,3000,peak,0.2,0.5,t);
ok(near(at(0).frequency,50) && at(0).power===0 && at(0).energyMWh===0, "kezdeti 50 Hz, támogatás még nincs");
ok(at(0.1).power===0 && near(at(0.1).frequency,at(0.1).baseline), "késleltetés előtt azonos pálya");
ok(near(at(0.45).power,750) && near(at(0.45).energyMWh,93.75/3600), "lineáris ramp és háromszög-integrál");
ok(near(at(0.7).power,1500) && near(at(0.7).energyMWh,375/3600), "ramp végpont folytonos");
ok(near(at(2).energyMWh,2325/3600) && near(at(2).deficit,1500), "tartott támogatás, integrált energia és maradék hiány");
ok(near(at(2).frequency,49.908125) && near(at(2).baseline,49.85), "energiaegyensúly alapján f(t)");
ok(near(at(2,0).frequency,at(2,0).baseline) && at(2,0).energyMWh===0 && at(2,0).power===0, "nulla támogatás: azonos görbe");
ok(at(2,3000).deficit===0 && at(2,3000).rocof===0 && near(at(1,3000).frequency,at(2,3000).frequency), "teljes pótlás: a további esés megáll a leegyszerűsített modellben");
ok([G.supportAt(0,3000,100,0.2,0.5,2),G.supportAt(1000,3000,3100,0.2,0.5,2),G.supportAt(1000,3000,10,0.2,0,2),G.supportAt(1000,3000,10,0.2,0.5,3)].every(x=>x===null), "érvénytelen paraméter, extrapoláció nincs");

console.log("[törzszóna archívumfrissesség]");
const now=2e9, m={zones:{A:{cats:{inertia:{last:now-3600}}}, B:{cats:{inertia:{last:now-3600-2*86400}}}, C:{cats:{inertia:{last:null}}}, D:{cats:{inertia:{last:now+3600}}}}};
const lag=G.coreFreshness(m,["A","B","C","D","E"],now);
ok(J(lag.map(x=>[x.code,x.days]))==='[["B",2],["C",null],["D",null],["E",null]]', "késő és ismeretlen zóna elkülönítve; jövőidejű metaadat nem érvényes");
ok(G.coreFreshness({...m,demo:true},["B"],now).length===0 && G.coreFreshness(null,["B"],now).length===0, "demó és hiányzó manifest nem valós adatriasztás");

console.log("[partíció]");
const p = { t0: 1000000, step: 3600, n: 6, series: { total: [10, null, 12, 13, null, null], nuclear: [1, 1, 1, 1, 1, 1] } };
ok(J(G.range(p, 1000000 + 3600, 1000000 + 4 * 3600)) === "[1,4]", "időablak -> index-tartomány");
ok(J(G.range(p, 0, 10)) === "[0,0]" && J(G.range(p, 9e9, 9e9 + 5)) === "[0,0]", "a tartományon kívüli ablak üres");
ok(J(G.column(p, "total", 0, 6)) === "[10,null,12,13,null,null]" && J(G.column(p, "nincs", 0, 2)) === "[null,null]", "oszlop: hiány = null, hiányzó sorozat = null");
const lv = G.lastValid(p, "total");
ok(lv.i === 3 && lv.t === 1000000 + 3 * 3600 && lv.v === 13, "az utolsó érvényes óra");
ok(G.lastValid(p, "nincs") === null && G.lastValid({ t0: 0, step: 1, n: 2, series: { a: [null, null] } }, "a") === null, "nincs érvényes óra: null");
ok(J(G.epochs(p, 1, 3)) === "[1003600,1007200]", "időbélyegek");

console.log("[statisztika]");
const s = G.stats([5, null, 3, 9, NaN]);
ok(s.n === 3 && s.min === 3 && s.max === 9 && s.imin === 2 && s.imax === 3 && near(s.mean, 17 / 3), "n, min, max, helyük, átlag");
ok(G.stats([null]).n === 0 && G.stats([null]).mean === null, "üres: null");
ok(G.quantile([1, 2, 3, 4, 5], 0.5) === 3 && G.quantile([], 0.5) === null, "kvantilis");
ok(near(G.pearson([1, 2, 3, 4], [2, 4, 6, 8]), 1) && near(G.pearson([1, 2, 3, 4], [8, 6, 4, 2]), -1) && G.pearson([1, 1, 1], [1, 2, 3]) === null && G.pearson([1, 2], [1, 2]) === null, "korreláció (állandó vagy 2 pont: null)");

console.log("[összevetés a Fingrid-becsléssel]");
const est = [100, 110, null, 150, 200], ref = [200, 220, 300, 250, null];
const c = G.compare(est, ref);
ok(c.n === 3 && near(c.ratioMed, 0.5, 1e-9) && c.belowShare === 1, "csak a mindkét oldalon érvényes párok; arány 0,5; mindig alatta");
ok(near(c.corr, 1, 1e-9) || c.corr === null || c.corr > 0.9, "korreláció");
ok(c.refInTypical === 1, "a párosított referenciák (200, 220, 250) mind a jellemző 120–280 sávban; a 300 mellett nincs becslés, nem számít");
const c2 = G.compare([100, 100, 100], [100, 200, 300]);
ok(c2.n === 3 && near(c2.refInTypical, 1 / 3) && near(c2.belowShare, 2 / 3), "a 100 és 300 referencia a sávon kívül (1/3 marad bent); a becslés 2 párnál kisebb a referenciánál: " + J([c2.refInTypical, c2.belowShare]));
ok(G.compare([1], [1]).n === 1 && G.compare([], []).n === 0 && G.compare([], []).ratioMed === null && G.compare([], []).belowShare === null, "üres bemenet");
ok(G.compare([5], [0]).n === 0, "nulla referencia nem párosítható (nincs osztás nullával)");
const tp = G.typicalPosition([100, 150, 280, 300, null, 120]);
ok(tp.n === 5 && tp.below === 1 && tp.within === 3 && tp.above === 1, "helyzet a jellemző sávhoz képest: " + J(tp));
ok(G.NORD_TYPICAL[0] === 120 && G.NORD_TYPICAL[1] === 280, "a Fingrid által közölt jellemző sáv");

console.log("[zónák hozzájárulása]");
const z = G.zoneRows([{ code: "FR", name: "Franciaország", v: 300 }, { code: "HU", name: "Magyarország", v: 25 }, { code: "UA", name: "Ukrajna", v: null }, { code: "DE_LU", name: "DE", v: 175 }]);
ok(z.rows.map(r => r.code).join() === "FR,DE_LU,HU" && near(z.total, 500) && near(z.rows[0].share, 60) && z.missing.length === 1 && z.missing[0].code === "UA", "rendezés, részarány, hiányzó zóna külön");
ok(G.zoneRows([{ code: "A", name: "A", v: null }]).total === null && G.zoneRows([]).rows.length === 0, "nincs érvényes zóna: összeg null");

console.log("[állandók]");
ok(G.REF_INCIDENT_MW === 3000 && G.F0 === 50 && G.SENS === 0.1 && G.RELIEF.survived === 0.5 && G.RELIEF.unmanageable === 1.0, "a forrásokból átvett értékek");
ok(G.CLASSES.join() === "nuclear,coal,gas,hydro,bio,other" && G.LABELS.total === "Összesen", "osztályok");

console.log(fail ? `\nHIBA: ${fail}` : "\nMINDEN OK");
process.exit(fail ? 1 : 0);
