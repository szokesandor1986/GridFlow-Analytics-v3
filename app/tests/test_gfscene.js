"use strict";
// A „Egy nap mozgásban” jelenet tiszta részei: napállás, órakockák, viszonyítási alapok, pontsűrűség.
const D = require("../assets/gfday.js").GFDay;
globalThis.GFDay = D;
require("../assets/gfsystem.js");
require("../assets/gfscene.js");
const C = globalThis.GFScene;
let fail = 0;
const check = (ok, name) => { console.log((ok ? "  OK   " : "  HIBA ") + name); if (!ok) fail++; };

const noon = C.sun(Date.parse("2026-12-16T10:45:00Z")), night = C.sun(Date.parse("2026-12-16T22:00:00Z")), summer = C.sun(Date.parse("2026-06-21T10:45:00Z"));
check(noon.el > 18 && noon.el < 20.5 && Math.abs(noon.az - 180) < 4, "téli dél Budapesten: alacsony nap délen");
check(night.el < -40, "este tízkor a nap mélyen a horizont alatt");
check(summer.el > 64 && summer.el < 67, "nyári napfordulón magasan");
check(C.sun(Date.parse("2026-12-16T07:00:00Z")).az < 180 && C.sun(Date.parse("2026-12-16T14:00:00Z")).az > 180, "reggel keleten, délután nyugaton");

const ts = Array.from({ length: 30 }, (_, i) => new Date(Date.parse("2026-12-15T00:00:00Z") + i * 36e5).toISOString().replace(".000Z", "Z"));
const full = v => ts.map(() => v);
const E = { hourly_ts: ts, load: { actual: ts.map((_, i) => 5000 + i * 10) }, installed_mw: { wind: 330 },
  generation: { nuclear: full(1500), gas: full(2000), coal: full(200), solar: ts.map((_, i) => i % 24 === 12 ? 900 : 0), wind: full(33), bio: full(200), hydro: full(20), other: full(80) },
  flows: {} };
["SK", "UA", "RO", "RS", "HR", "SI", "AT"].forEach(c => { E.flows[c] = { phys_net: full(100) }; });
const nowMs = Date.parse(ts[29]) + 1000;
const fr = C.frames({ E, D: null, nowMs }, 24);
check(fr.length === 24 && fr[23].ts === ts[29] && fr[0].ts === ts[6], "az utolsó 24 óra a pillanatkép órájáig");
check(fr[23].load === 5290 && fr[23].gen.gas === 2000 && fr[23].net === 700 && fr[23].price === null, "értékek a modellből; ár nélkül null");
E.flows.AT.phys_net = ts.map((_, i) => i === 29 ? null : 100);
const gap = C.frames({ E, D: null, nowMs }, 24);
check(gap[gap.length - 1].net === null || gap[gap.length - 1].ts !== ts[29], "hiányos határadatból nincs nettó import");
check(C.frames({ E: { hourly_ts: ts }, nowMs }, 24).length === 0 && C.frames(null).length === 0, "adat nélkül nincs jelenet");

const sc = C.scales(fr, E.installed_mw);
check(sc.cap.wind === 330 && sc.cap.gas === 2000 && sc.load === 5290, "beépített teljesítmény, különben a csúcs");
check(C.share(33, 330) === 0.1 && C.share(null, 330) === 0 && C.share(500, 330) === 1, "arány 0 és 1 között, hiány 0 látvány");
check(C.dots(2329) === 18 && C.dots(39) === 1 && C.dots(0) === 0 && C.dots(null) === 0 && C.dots(-1300) === 10 && C.dots(9000) === 24, "pontsűrűség a teljesítménnyel");
process.exit(fail ? 1 : 0);
