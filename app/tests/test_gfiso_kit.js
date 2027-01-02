// Közös géprajz-készlet (assets/gfiso-kit.js): minden elem érvényes rajz, a mozgás mennyiséget és irányt jelent, a hiány nem nulla,
// és a készletre átállított két rajz (vízerőmű, atomerőmű) bitre azonos a korábbival – állva és mozgás közben is.
const assert = require("node:assert/strict"), crypto = require("node:crypto"), fs = require("node:fs"), path = require("node:path");
globalThis.GFI18n = { language: "hu" };
const K = require("../assets/gfiso-core.js"), Q = require("../assets/gfiso-kit.js");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const valid = (s, m) => { ok(typeof s === "string" && s.length > 60 && !/NaN|undefined|Infinity|null/.test(s), m + ": érvényes rajz"); ok((s.match(/<g\b/g) || []).length === (s.match(/<\/g>/g) || []).length, m + ": minden csoport lezárva"); return s; };
const count = (s, re) => (s.match(re) || []).length;

// 1. Az átállított rajzok ujjlenyomata a mozgó változatban is a régi (az állóét a test_gfiso_motion.js ellenőrzi).
const moving = {
  pwr: { hu: "6ec8c45152202ce29bdae5aac6f295b88cb3212bdedb3ef76161ad087688a866", en: "d93de58762303b82fc798265778870d0c84323be4b1d6c483b74c3f7e25df682" },
  hydro: { hu: "8261080633548465b4a15f7ce798c58390709052d2221d9a8d0ed2766d02a088", en: "fa1b660bb087ddab74311316034068cdce62c7517f8207e063702b2aa0d0607d" },
};
for (const [id, want] of Object.entries(moving)) {
  const src = fs.readFileSync(path.join(__dirname, "../assets/gfiso-" + id + ".js"), "utf8");
  ok(/GFIsoKit/.test(src) && count(src, /\bQ\.(turbine|runner|generator|pump|water|transformer|pipe)\(/g) >= 5, id + ": a rajz a készlet elemeit használja");
  for (const lang of ["hu", "en"]) {
    GFI18n.language = lang;
    assert.equal(crypto.createHash("sha256").update(require("../assets/gfiso-" + id + ".js").scene(true)).digest("hex"), want[lang], id + " mozgó rajz változatlan, " + lang); n++;
  }
}
GFI18n.language = "hu";

// 2. A koncepció szerinti kilenc elem megvan, két nyelvű névvel.
for (const k of ["turbine", "generator", "pump", "boiler", "basin", "cavern", "transformer", "pipe", "stream"]) ok(typeof Q[k] === "function" && Q.names[k].length === 2 && Q.names[k][0] !== Q.names[k][1], "készletelem: " + k);

// 3. Turbina, járókerék, generátor
const turb = { t0: 0, t1: 60, c1: 0, c2: 30, r0: 12, r1: 24, bands: [20, 40], stages: [5, 20, 35, 50] };
ok(count(valid(Q.turbine(turb), "zárt turbina"), /data-iso-rotor/g) === 0, "a zárt turbinaház nem forog");
ok(count(valid(Q.turbine({ ...turb, cut: true }), "nyitott turbina"), /data-iso-rotor/g) === 4, "a fölnyitott turbinában minden lapátsor forog");
assert.throws(() => Q.turbine({ ...turb, axis: "z", cut: true })); n++;
for (const kind of ["kaplan", "francis", "pelton", "impeller"]) {
  const a = valid(Q.runner({ kind, at: [0, 0, 0], r: 20 }), kind);
  ok(count(a, /data-iso-rotor/g) === 1 && !a.includes("gfiso-rev") && Q.runner({ kind, at: [0, 0, 0], r: 20, dir: -1 }).includes("gfiso-rotor gfiso-rev"), kind + ": forog, és a forgásirány megfordítható");
}
assert.throws(() => Q.runner({ kind: "x", at: [0, 0, 0], r: 1 })); n++;
for (const axis of ["x", "y", "z"]) ok(count(valid(Q.generator({ axis, t0: 0, t1: 40, c1: 0, c2: 0, r: 15, bands: [10], open: true }), "generátor " + axis), /data-iso-rotor/g) === 1, "a nyitott generátor forgórésze látszik (" + axis + ")");
ok(!Q.generator({ t0: 0, t1: 40, c1: 0, c2: 0, r: 15 }).includes("data-iso-rotor"), "a zárt generátor nem mutat forgást");
for (const form of ["side", "volute"]) ok(count(valid(Q.pump({ form, x: 0, y: 0, z: 20, r: 15, suction: 10 }), "szivattyú " + form), /data-iso-rotor/g) === 1, "a szivattyú járókereke forog: " + form);
valid(Q.pump({ form: "can", x: 0, y: 0, z: 0, h: 18, r: 5, mh: 12, mr: 4 }), "kis álló szivattyú");

// 4. Kazán: a láng a terhelést követi, nulla terhelésnél nincs láng
const boil = load => valid(Q.boiler({ x: 0, y: 0, w: 80, d: 60, h: 120, load }), "kazán " + load);
ok(count(boil(0), /gfiso-flame|gfiso-glow/g) === 0, "nulla terhelésnél nem ég");
ok(count(boil(.5), /class="gfiso-flame"/g) === 6 && boil(.5) !== boil(1), "a láng mérete a terheléssel nő");
const glow = s => +s.match(/class="gfiso-glow"[^>]* ry="([\d.]+)"/)[1];
ok(glow(boil(1)) > glow(boil(.3)), "nagyobb terhelésnél nagyobb a tűz");

// 5. Medence és kaverna: szint, sűrűség, hiány ≠ 0
const basin = level => valid(Q.basin({ x: 0, y: 0, z: 0, w: 170, d: 130, h: 46, level }), "medence " + level);
const waterTop = s => { const m = s.match(/<polygon points="([^"]+)" fill="#8fc3da"/); return m ? m[1].split(" ").map(p => +p.split(",")[1]).reduce((a, b) => a + b) / m[1].split(" ").length : null; };
ok(waterTop(basin(0)) === null && !basin(0).includes("gfiso-nodata"), "a 0 szint üres medence");
ok(waterTop(basin(null)) === null && basin(null).includes("gfiso-nodata") && basin(null) !== basin(0) && basin(undefined) === basin(null), "a hiányzó szint nem nulla: külön rajza van");
ok(waterTop(basin(.9)) < waterTop(basin(.5)) && waterTop(basin(.5)) < waterTop(basin(.1)), "magasabb szintnél följebb áll a víz");
ok(basin(1.7) === basin(1) && basin(-3) === basin(0) && basin("abc") === basin(null), "a tartományon kívüli érték a határra kerül, az értelmetlen hiánynak számít");
const cave = (fill, mode) => valid(Q.cavern({ x: 0, y: 0, z0: -185, z1: -55, r: 36, fill, mode, well: 8 }), "kaverna " + fill);
const dots = s => +(s.match(/data-dots="(\d+)"/) || [0, 0])[1];
ok(dots(cave(0)) === 0 && dots(cave(.5)) === 45 && dots(cave(1)) === 90, "a kaverna pontjainak száma a nyomással arányos");
ok(cave(null).includes("gfiso-nodata") && !cave(0).includes("gfiso-nodata"), "a kaverna hiányzó adata nem nulla nyomás");
ok(cave(.5, "liquid").includes("#5f93ae") && !cave(0, "liquid").includes("#5f93ae"), "folyadékos kaverna: szint, nullánál üres");
valid(Q.cavern({ shape: "hall", x: 0, y: 0, z: 0, w: 100, h: 60, d: 50 }), "gépterem"); valid(Q.ground({ x: 0, y: 0, z: 0, w: 50, d: 50, layers: [[10, "rock"], [5, ["#111111", "#222222", "#333333"]]] }), "földrétegek");

// 6. Részecskeáramlás: a sűrűség arányos, a sebesség állandó, az irány a pontsor iránya
const st = (rate, extra) => Q.stream({ pts: [[0, 0, 0], [200, 0, 0]], medium: "water", rate, ...extra });
const gap = s => +s.match(/--gap:([\d.]+)px/)[1], dur = s => +s.match(/--dur:([\d.]+)s/)[1];
ok(Math.abs(gap(st(.5)) / gap(st(1)) - 2) < 1e-9 && Math.abs(gap(st(.25)) / gap(st(1)) - 4) < 1e-9, "fele mennyiség: fele olyan sűrű részecskék");
ok([1, .5, .25, .1].every(r => Math.abs(gap(st(r)) / dur(st(r)) - 26) < .6), "a részecskék sebessége a mennyiségtől független");
ok(gap(st(.001)) === 100, "nagyon kis mennyiségnél is látszik részecske");
ok(!st(0).includes("gfiso-stream") && st(0).includes("gfiso-lane") && !st(0).includes("gfiso-nodata"), "nulla áramlás: üres pálya, mozgás nélkül");
ok(!st(null).includes("gfiso-stream") && st(null).includes("gfiso-nodata"), "hiányzó áramlás: szaggatott pálya, nem nulla");
const first = s => s.match(/class="gfiso-stream"[^>]*points="([^" ]+)/)[1];
ok(first(st(1)) !== first(st(1, { reverse: true })), "a fordított áramlás a pontsor végéről indul");
for (const id of Object.keys(Q.MEDIA)) ok(/^#[0-9a-f]{6}$/i.test(Q.MEDIA[id].pipe) && /^#[0-9a-f]{6}$/i.test(Q.MEDIA[id].dot) && valid(Q.pipe({ pts: [[0, 0, 0], [60, 0, 0]], medium: id, w: 3, flow: true, flowW: 2 }), "cső " + id).includes('data-iso-route="' + Q.MEDIA[id].kind + '"'), "közeg: " + id);
assert.throws(() => Q.pipe({ pts: [[0, 0, 0], [1, 0, 0]], medium: "ismeretlen", w: 1 })); n++;

// 7. Geometria: a domború vágás és a hasáb
const sq = [[0, 0], [10, 0], [10, 10], [0, 10]], area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
ok(area(Q.clip([[5, 5], [20, 5], [20, 20], [5, 20]], sq)) === 25 && area(Q.clip([[5, 5], [20, 5], [20, 20], [5, 20]], sq.slice().reverse())) === 25 && Q.clip([[20, 20], [30, 20], [30, 30]], sq).length === 0, "a vágás a közös területet adja, körüljárástól függetlenül");
ok(count(Q.extrude([[0, 0], [10, 0], [10, 10], [0, 10]], 0, 5), /<polygon/g) === 3 && Q.extrude(sq, 0, 5) === Q.extrude([[0, 0], [10, 0], [10, 10], [0, 10]], 0, 5), "négyzetes hasábból három lap látszik");

// 8. Ismételhetőség és a mozgás kikapcsolása
ok(cave(.7) === cave(.7) && boil(.7) === boil(.7) && st(.7) === st(.7), "ugyanaz a bemenet ugyanazt a rajzot adja");
const css = fs.readFileSync(path.join(__dirname, "../assets/gfnetwork-inspector.css"), "utf8");
ok(/html\[data-motion="off"\] \.gfiso-animated :is\(\.gfiso-stream,\.gfiso-flame\)\{animation:none!important\}/.test(css) && /prefers-reduced-motion:reduce\)\{\.gfiso-animated :is\(\.gfiso-stream,\.gfiso-flame\)/.test(css), "a mozgás kikapcsolható, a részecskék állva megmaradnak");
ok(/\.gfiso-stream\{animation:[^}]*paused\}/.test(css) && /gfiso-playing :is\(\.gfiso-stream/.test(css), "a mozgás csak látható ábrán indul");
console.log("OK · géprajz-készlet: " + n + " ellenőrzés; a vízerőmű és az atomerőmű rajza változatlan");
