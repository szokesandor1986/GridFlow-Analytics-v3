"use strict";
require("../assets/gfoutlook.js");
const O = globalThis.GFOutlook;
let fail = 0;
const check = (ok, name) => { console.log((ok ? "  OK   " : "  HIBA ") + name); if (!ok) fail++; };

const g = O.grid([{ ts: "2026-12-16T00:00Z", v: 5 }, { ts: "2026-12-16T02:00Z", v: 7 }], 36e5);
check(JSON.stringify(g.v) === "[5,null,7]", "a hiányzó óra null, nem nulla");
check(O.grid([], 36e5).ts.length === 0, "üres sorozat");

const p = { rows: [
  { ts: "2026-12-16T00:00Z", dir: "up", mw: 1 }, { ts: "2026-12-16T01:00Z", dir: "up", mw: 2 },
  { ts: "2026-12-16T05:00Z", dir: "up", mw: 9 }, { ts: "2026-12-16T00:00Z", dir: "down", mw: 3 } ] };
const l = O.latestReserve(p, Date.parse("2026-12-16T02:00Z"));
check(l.up.mw === 2 && l.down.mw === 3, "irányonként az utolsó, nem jövőbeli óra");
check(Object.keys(O.latestReserve(undefined, 0)).length === 0, "hiányzó termék");
process.exit(fail ? 1 : 0);
