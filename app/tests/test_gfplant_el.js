// Az erőművek villamos egyvonalas rajzai (assets/gfplant-el.js), böngésző nélkül: minden erőműsémához van villamos rajz,
// minden elemének van adatlapja, a feliratok nem lógnak ki és nem takarják egymást, a működési sémában nincs kétszer a villamos nézet.
// Futtatás: node tests/test_gfplant_el.js
const fs = require("fs"), vm = require("vm"), path = require("path");
const ctx = { console, module: undefined }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ["gfplant.js", "gfplant-scenes.js", "gfplant-scenes2.js", "gfplant-scenes3.js", "gfplant-ke.js", "gfplant-el.js"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "assets", f), "utf8"), ctx);
const P = ctx.GFPlant, SC = ctx.GFPlantScenes; let fail = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  HIBA ") + m); if (!c) fail++; };
const vals = (s) => Object.fromEntries((s.controls || []).map((c) => [c.id, c.value]));
const ALL = [["ccgt"], ["nuclear"], ["kelenfold"], ["coal"], ["gt"], ["geo"], ["solar"], ["wind"], ["storage"], ["hydro"], ["bio", "steam"], ["bio", "gas"]];

ok([...SC.order, ...SC.order2].every((id) => ALL.some((a) => a[0] === id)), "minden erőműséma szerepel a vizsgáltak között");
ok(SC.electric("nincs") === null, "ismeretlen sémához nincs villamos rajz");
ok(SC.electric("bio", "steam") !== SC.electric("bio", "gas"), "a kazános biomassza-erőmű és a biogázüzem villamos rajza különbözik");

// a mondat szavai: az „áram” csak áramerősségként vagy egyenáram, váltakozó áram alakban állhat
const BAD = /áramtermel|áramrendszer|villamos áram(?!\p{L})|(?<!váltakozó )(?<!\p{L})áramot (?:termel|ad|szolgáltat|állít)/iu, BADJS = /NaN|undefined|Infinity/;
const ELECTRIC = /generátor|inverter|gyűjtősín|hálózat|sín/i;
// az európai erőműlista minden típusának van rajza; a típus szerinti rajzok közül mindegyik új is sorra kerül
const EU = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "plants-eu.json"), "utf8")), kinds = [...new Set(EU.plants.map((p) => p.t))];
ok(kinds.length >= 18 && kinds.every((k) => SC.electricFor(k, "x")), "mind a " + EU.plants.length + " európai erőműhöz van villamos rajz (" + kinds.length + " típus)" + kinds.filter((k) => !SC.electricFor(k, "x")).join());
ok(Object.keys(EU.types).filter((k) => k !== "other").every((k) => SC.electricFor(k)), "a lista minden megnevezett típusához van rajz"); ok(SC.electricFor("other") === null, "ismeretlen típushoz nincs rajz");
ok(SC.electricFor("nuclear", "Paks").id === "nuclear-el" && SC.electricFor("nuclear", "Dukovany").id === "nuclear-el" && SC.electricFor("nuclear", "Gravelines").id === "npp-el" && SC.electricFor("ccgt", "Kelenföld", "kelenfold").id === SC.electric("kelenfold").id, "VVER-440: két turbógenerátor; más atomerőmű: általános rajz; Kelenföld: a saját rajza");
const SPECS = ALL.map(([id, v]) => SC.electric(id, v)); for (const k in SC.EL_TYPES) { const s = SC.electricFor(k); if (!SPECS.some((x) => x.id === s.id)) SPECS.push(s); }
ok(SPECS.length === 21, "huszonegy különböző villamos rajz (" + SPECS.length + ")");
for (const s of SPECS) {
  const tag = s.id, svg = s.scene(vals(s)), used = P.sceneParts(svg), ids = Object.keys(s.parts);
  ok(s.title === "Villamos egyvonalas séma" && s.alt.length > 40 && ELECTRIC.test(s.alt) && s.intro.length > 60 && /nem|szemlélteti/.test(s.note), tag + ": cím, leírás, bevezető és korlátozó megjegyzés");
  ok(used.length >= 10 && used.every((x) => s.parts[x]) && ids.every((x) => used.includes(x)), tag + ": minden kattintható elemnek van adatlapja, és minden adatlapnak rajza (" + used.length + ")");
  const raw = (svg.match(/data-part="[^"]+"/g) || []); ok(raw.length === new Set(raw).size, tag + ": egy elem egyszer szerepel");
  ok(ids.every((x) => { const p = s.parts[x]; return p.name && p.group && p.role.length > 40 && (p.links || []).length && p.links.every((l) => s.parts[l] && l !== x); }), tag + ": az adatlapok teljesek, a hivatkozásaik élnek");
  ok(!BAD.test(JSON.stringify(s.parts) + s.intro + s.alt) && !BADJS.test(svg) && !BADJS.test(JSON.stringify(s.parts)), tag + ": nincs „áram” az energia helyén, nincs NaN vagy undefined");
  ok(s.tour.length === new Set(s.tour).size && ids.every((x) => s.tour.includes(x)), tag + ": a végigvezetés teljes és ismétlés nélküli");
  const L = typeof s.layers === "function" ? s.layers() : s.layers, tok = new Set((svg.match(/data-l="([^"]*)"/g) || []).flatMap((x) => x.slice(8, -1).split(/\s+/)));
  ok(L.every((l) => tok.has(l.id)) && [...tok].every((t) => L.some((l) => l.id === t)), tag + ": a rétegszűrők és a rajz rétegei fedik egymást");
  ok((svg.match(/<g[ >]/g) || []).length === (svg.match(/<\/g>/g) || []).length, tag + ": a csoportok kiegyensúlyozottak");
  // legalább két helyen mozog: a hálózat felé és a segédüzem felé
  ok((svg.match(/class="pl-run/g) || []).length >= 2, tag + ": a rajz mutatja a villamos energia útját");
  // feliratok: a rajzon belül vannak, és nem takarják egymást (becsült szélesség: 0,56 em)
  const [x0, y0, w, h] = s.viewBox.split(" ").map(Number), box = [];
  for (const m of svg.matchAll(/<text class="pl-t ([^"]*)" x="([\d.-]+)" y="([\d.-]+)" text-anchor="(\w+)">([^<]*)</g)) {
    const fs = /xs/.test(m[1]) ? 10 : /mu/.test(m[1]) ? 11.5 : 12.5, len = m[5].length * fs * 0.56, x = +m[2] - (m[4] === "middle" ? len / 2 : m[4] === "end" ? len : 0);
    box.push({ t: m[5], x, r: x + len, y: +m[3] - fs * 0.75, b: +m[3] + fs * 0.2 });
  }
  const out = box.filter((q) => q.x < x0 - 1 || q.r > x0 + w + 1 || q.y < y0 || q.b > y0 + h), hit = box.flatMap((a, i) => box.slice(i + 1).filter((q) => a.x < q.r - 1 && q.x < a.r - 1 && a.y < q.b - 0.5 && q.y < a.b - 0.5).map((q) => a.t + " | " + q.t));
  ok(out.length === 0, tag + ": minden felirat a rajzon belül van" + (out.length ? ": " + out.map((q) => q.t).join(", ") : ""));
  ok(hit.length === 0, tag + ": a feliratok nem takarják egymást (" + box.length + ")" + (hit.length ? ": " + hit.join("; ") : ""));
}

// a tároló rajza a kisütés irányát mutatja, és ezt ki is mondja
ok(/kisütés irányát/.test(SC.electric("storage").intro), "a tárolónál a bevezető megmondja, melyik irányt mutatja a mozgás");
// a működési rajz a villamos nézet nélkül: a többi nézet, csúszka és adatlap megmarad
for (const id of ["ccgt", "nuclear", "kelenfold"]) {
  const a = SC[id], t = SC.technical(a);
  ok(a.variants.some((v) => v.id === "el") && !t.variants.some((v) => v.id === "el") && t.variants.length === a.variants.length - 1, id + ": a működési rajz nézetei közül csak a villamos marad ki");
  ok(t.variant === t.variants[0].id && !/másik nézetben|váltsd át|három nézet/i.test(t.lead + t.intro) && /villamos rajz/i.test(t.lead), id + ": a bevezető a rajz alatti villamos rajzra utal, nem a nézetváltóra");
  ok(t.controls.length === (a.controls || []).filter((c) => c.view !== "el").length && t.parts === a.parts && t.scene(vals(t), t.variant) === a.scene(vals(a), t.variant), id + ": a rajz, a csúszkák és az adatlapok változatlanok");
}
ok(SC.technical(SC.coal) === SC.coal, "ahol nem volt külön villamos nézet, a séma változatlan");
const ke = SC.electric("kelenfold"); ok(ke.controls.length === 1 && ke.controls[0].id === "load" && ke.calc(vals(ke)).rows.length === 5, "kelenföldi erőmű: a terhelés csúszkája és számítása a villamos rajznál van");
console.log(fail ? "\n" + fail + " HIBA" : "\nminden teszt rendben"); process.exit(fail ? 1 : 0);
