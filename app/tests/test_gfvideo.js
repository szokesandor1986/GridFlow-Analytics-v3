"use strict";
// Videó mentése (E68): az idővonal, a számolt összegek és az MP4-fájl szerkezete, böngésző nélkül.
const V = require("../assets/gfvideo.js");
let fail = 0; const check = (ok, name) => { console.log((ok ? "  OK   " : "  HIBA ") + name); if (!ok) fail++; };

// ---- idővonal
const P = V.plan(24), parts = Array.from({ length: P.frames }, (_, i) => P.at(i));
check(P.seconds >= 15 && P.seconds <= 25 && P.frames === Math.round(P.seconds * V.FPS), "24 óra videója 15 és 25 másodperc között: " + P.seconds.toFixed(1));
check(parts[0].part === "cover" && parts[P.dayFrom].part === "day" && parts[P.dayFrom].t === 0 && parts[P.frames - 1].part === "end", "nyitókép, a nap 0. órától, záró kép");
const hours = new Set(parts.filter((p) => p.part === "day").map((p) => Math.floor(p.t))); check(hours.size === 24 && Math.max(...hours) === 23, "mind a 24 óra sorra kerül, a végén nem fordul át");
check(parts.every((p, i) => i === 0 || p.part !== "day" || parts[i - 1].part !== "day" || p.t > parts[i - 1].t), "az idő csak előre halad");
check(V.plan(24, 10).seconds === P.seconds && V.plan(6).frames < P.frames, "más képsebességgel ugyanannyi ideig tart; kevesebb óra rövidebb");
check(V.SHAPES.portrait.w * V.SHAPES.portrait.k === 1080 && V.SHAPES.portrait.h * V.SHAPES.portrait.k === 1350 && V.SHAPES.landscape.w * V.SHAPES.landscape.k === 1920 && V.SHAPES.landscape.h * V.SHAPES.landscape.k === 1080, "4:5 álló (1080 × 1350) és 16:9 fekvő (1920 × 1080)");

// ---- számok: a hiány nem nulla
const F = [{ ts: "a", load: 5, gen: { wind: 3, gas: 4, sun: null } }, { ts: "b", load: null, gen: { wind: null, gas: 6, sun: null } }, { ts: "c", load: 7, gen: { wind: null, gas: null, sun: null } }, { ts: "d", load: 7, gen: { wind: -2, gas: 1, sun: null } }];
const T = V.totals(F, ["wind", "gas", "sun"]); check(T[0].sum === 7 && T[0].whole && T[1].sum === 6 && !T[1].whole, "hiányos óra összege jelölve van");
check(T[2].sum === null && !T[2].whole, "adat nélküli óra: nincs összeg, nem 0"); check(T[3].sum === 1 && T[3].whole, "a negatív érték nem von le a többi erőmű termeléséből; az egész nap hiányzó fajta nem számít hiányos órának");
const q = V.peak(F, (f) => f.load); check(q.v === 7 && q.i === 2 && q.ts === "c" && V.peak(F, (f) => f.gen.sun) === null, "a legnagyobb közölt érték és órája; adat nélkül nincs");

// ---- az MP4 dobozai
const avcC = Uint8Array.from([1, 100, 0, 40, 255, 225, 0, 2, 9, 9, 1, 0, 1, 8]), data = [40, 7, 9, 300, 5].map((n, i) => new Uint8Array(n).fill(i + 1));
const build = (o) => Buffer.concat(V.mp4(Object.assign({ width: 1080, height: 1350, fps: 30, avcC, color: { primaries: "bt709", transfer: "iec61966-2-1", matrix: "bt709", fullRange: true }, samples: data.map((d, i) => ({ data: d, key: i === 0 || i === 3, pts: i })) }, o)).map((x) => Buffer.from(x)));
const NEST = { moov: 0, trak: 0, mdia: 0, minf: 0, dinf: 0, stbl: 0, stsd: 8, avc1: 78, dref: 8 };
function read(b, from, to, out) {
  for (let p = from; p < to;) { const n = b.readUInt32BE(p), type = b.toString("latin1", p + 4, p + 8); if (n < 8 || p + n > to) throw new Error("hibás doboz: " + type); out[type] = { at: p + 8, end: p + n }; if (type in NEST) read(b, p + 8 + NEST[type], p + n, out); p += n; }
  return out;
}
let b = build(), X = read(b, 0, b.length, {}); const u32 = (n, k) => b.readUInt32BE(X[n].at + 4 * k);
check(["ftyp", "moov", "mvhd", "tkhd", "mdhd", "hdlr", "vmhd", "url ", "avc1", "avcC", "colr", "stts", "stss", "stsc", "stsz", "stco", "mdat"].every((n) => X[n]), "minden szükséges doboz megvan, és a méretük összeáll");
check(X.moov.at < X.mdat.at, "a fejléc az adat előtt áll: letöltés közben is lejátszható");
check(b.subarray(X.avcC.at, X.avcC.end).equals(Buffer.from(avcC)) && b.readUInt16BE(X.avc1.at + 24) === 1080 && b.readUInt16BE(X.avc1.at + 26) === 1350, "a kódoló beállítása és a képméret");
check(u32("stsz", 2) === 5 && [40, 7, 9, 300, 5].every((n, i) => u32("stsz", 3 + i) === n), "a képkockák mérete");
const at = u32("stco", 2); check(at === X.mdat.at && b[at] === 1 && b[at + 39] === 1 && b[at + 40] === 2 && X.mdat.end - X.mdat.at === 361, "az adat ott kezdődik, ahová a fejléc mutat");
check(u32("stss", 1) === 2 && u32("stss", 2) === 1 && u32("stss", 3) === 4, "a teljes képkockák sorszáma (ide lehet tekerni)");
check(u32("stts", 2) === 5 && u32("stts", 3) === 1000 && u32("mdhd", 3) === 30000 && u32("mdhd", 4) === 5000 && u32("mvhd", 4) === 167, "másodpercenként 30 kép, a hossz egyezik");
check(!X.ctts && b.toString("latin1", X.colr.at, X.colr.at + 4) === "nclx" && b.readUInt16BE(X.colr.at + 4) === 1 && b.readUInt16BE(X.colr.at + 6) === 13 && b.readUInt16BE(X.colr.at + 8) === 1 && b[X.colr.at + 10] === 128, "a színtér kódja");
b = build({ color: null, samples: [[0, 0], [2, 1], [1, 2]].map((s, i) => ({ data: data[i], key: !i, pts: s[0] })) }); X = read(b, 0, b.length, {});
check(X.ctts && b.readInt32BE(X.ctts.at + 12) === 0 && b.readInt32BE(X.ctts.at + 20) === 1000 && b.readInt32BE(X.ctts.at + 28) === -1000 && b.readUInt16BE(X.colr.at + 4) === 2, "átrendezett képkockáknál a megjelenítés sorrendje is benne van; ismeretlen színtér: nem meghatározott");
process.exit(fail ? 1 : 0);
