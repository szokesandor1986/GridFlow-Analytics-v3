"use strict";
// Az ENTSO-E kiesésekor is látható értékek és a figyelmeztetés szövege (gfsystem.latestFreq, gfnow.latestNet, gfnow.outageNote).
require("../assets/gfsystem.js");
require("../assets/gfnow.js");
const S = globalThis.GFSystem, N = globalThis.GFNow;
let fail = 0;
const check = (ok, name) => { console.log((ok ? "  OK   " : "  HIBA ") + name); if (!ok) fail++; };

const F = { minute: { t0: "2026-12-17T03:00:00Z", step: 60, mean: [49.99, 50.01, null] } };
check(S.latestFreq(F).hz === 50.01 && S.latestFreq(F).ts === "2026-12-17T03:01:00.000Z", "frekvencia: a legutóbbi mért perc");
check(S.latestFreq(null) === null && S.latestFreq({ minute: { t0: F.minute.t0, mean: [null] } }) === null, "mért perc nélkül nincs frekvencia");

const D = { hourly_ts: ["2026-12-17T00:00:00Z", "2026-12-17T01:00:00Z", "2026-12-17T02:00:00Z", "2026-12-17T09:00:00Z"],
  net_import_mw: [1000, 1100, 900, 800], complete: [true, true, false, true] };
const now = Date.parse("2026-12-17T03:00:00Z");
check(N.latestNet(D, now).net === 1100, "nettó áramlás: a legutóbbi teljes, nem jövőbeli óra");
check(N.latestNet({ ...D, complete: undefined }, now) === null && N.latestNet(null, now) === null, "teljességi jelzés nélkül nem ad értéket");

const t = hu => hu, stamp = x => String(x);
const whole = { load: { actual: [1] }, generation: {}, generated_utc: "G" };
check(N.outageNote(whole, { ts: "T" }, stamp, t) === "", "teljes adatnál nincs figyelmeztetés");
check(N.outageNote({ load: { actual: null }, generation: {}, generated_utc: "G" }, null, stamp, t).includes("nem adta át"), "hiányzó adatnál jelzi");
const held = N.outageNote({ ...whole, filled: { load: { sources: ["archive"] } } }, { ts: "2026-12-16T14:00:00Z" }, stamp, t);
check(held.includes("megőrzött mérések") && held.includes("2026-12-16T14:00:00Z"), "pótolt adatnál kiírja a mérés óráját");
check(N.outageNote({ ...whole, demo: true, filled: { load: {} } }, { ts: "T" }, stamp, t) === "", "demóban nincs figyelmeztetés");
process.exit(fail ? 1 : 0);
