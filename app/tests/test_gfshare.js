// GFShare tiszta függvényei: forrás-feliratok, hivatkozás, posztszöveg, LinkedIn-hivatkozás, vászon-geometria, időbélyeg.
const fs = require("fs"), vm = require("vm");
const ctx = { window: {}, globalThis: {} }; ctx.globalThis = ctx.window;
vm.createContext(ctx); vm.runInContext(fs.readFileSync(__dirname + "/../assets/gfshare.js", "utf8"), ctx);
const S = ctx.window.GFShare; let fails = 0;
function check(ok, msg) { console.log((ok ? "ok   " : "HIBA ") + msg); if (!ok) fails++; }
check(!!S, "a GFShare létrejön DOM nélkül is");
check(/ENTSO-E/.test(S.source("europa", "hu")) && /ENTSO-E/.test(S.source("europa", "en")), "minden fejezethez van adatforrás-felirat (HU/EN)");
check(S.source("ismeretlen", "hu") === S.source("modszertan", "hu"), "ismeretlen fejezetnél a módszertani felirat az alap");
["most", "halozat", "eromuvek", "piac", "europa", "forgotomeg", "idojaras", "gaz", "elemzesek", "adattar", "modszertan"].forEach(id =>
  check(S.source(id, "hu").length > 10 && S.source(id, "en").length > 10, "forrás-felirat: " + id));
check(S.permalink("https://x.hu/app/index.html?demo&zone=HU&lang=en#piac", "europa") === "https://x.hu/app/index.html?zone=HU#europa", "a hivatkozásból kimarad a demo és a lang, a nézetállapot megmarad");
check(S.permalink("https://x.hu/a/#most", "gaz") === "https://x.hu/a/#gaz", "hivatkozás lekérdezés nélkül");
check(S.permalink("https://x.hu/a?demo#most", "gaz") === "https://x.hu/a#gaz", "csak demo paraméternél nem marad kérdőjel");
const t = S.postText({ title: "Európa", sub: "Árak.", url: "https://x.hu/#europa", source: "ENTSO-E", lang: "hu" });
check(/^Európa – Árak\./.test(t) && /Élő nézet: https:\/\/x\.hu\/#europa/.test(t) && /Adatforrás: ENTSO-E/.test(t) && /#villamosenergia/.test(t), "magyar posztszöveg");
const te = S.postText({ title: "Europe", sub: "", url: "u", source: "ENTSO-E", lang: "en" });
check(/^Europe\n/.test(te) && /Live view: u/.test(te) && /Source: ENTSO-E/.test(te), "angol posztszöveg, alcím nélkül");
const h = S.linkedinHref("a b&c\nd");
check(h.indexOf("https://www.linkedin.com/feed/?shareActive=true&text=") === 0 && h.indexOf("a%20b%26c%0Ad") > 0, "LinkedIn-hivatkozás: a szöveg kódolva, csak a saját szerkesztőt nyitja");
const r = S.region(1240);
check(r.aw === 1840 && r.ah === 912 && Math.abs(r.k - 1840 / 1240) < 1e-9 && r.cssH === Math.floor(912 / r.k), "vászon-geometria: " + JSON.stringify(r));
check(S.region(390).portrait && S.region(390).W === 1080 && S.region(390).H === 1350 && S.region(390).ah === 1350 - 92 - 138, "keskeny szakasz: 4:5 álló kép (1080×1350)");
check(!r.portrait && r.W === 1920 && r.H === 1080, "széles szakasz: 16:9 kép (1920×1080)");
check(S.region(0).cssH > 0, "nulla szélességnél sem omlik össze");
check(S.stamp(new Date(Date.UTC(2026, 11, 23, 7, 5))) === "2026-12-23 08:05", "időbélyeg budapesti idő szerint (téli idő)");
check(S.stamp(new Date(Date.UTC(2026, 6, 1, 7, 5))) === "2026-07-01 09:05", "időbélyeg budapesti idő szerint (nyári idő)");
const rh = S.redditHref("https://x.hu/#piac?a=1&b=2", "Piac & határok");
check(rh.indexOf("https://www.reddit.com/submit?url=") === 0 && rh.indexOf("url=https%3A%2F%2Fx.hu%2F%23piac%3Fa%3D1%26b%3D2") > 0 && /&title=Piac%20%26%20hat%C3%A1rok$/.test(rh), "Reddit-hivatkozás: csak a saját beküldő oldalt nyitja, kódolt hivatkozással és címmel");
check(S.fileBase("piac", new Date(Date.UTC(2026, 11, 23, 8, 0))) === "gridflow-piac-2026-12-23", "fájlnév-alap");
const pal = { bg: "#0d0d0d", ink: "#fff", ink2: "#ccc", muted: "#999", grid: "#333", amber: "#e0a21b" };
const sv = S.svgDoc({ pal, reg: S.region(1240), title: "Piac & <határok>", lines: ["Adatforrás: HUPX", "ENTSO-E"], byLine: "Készítette: Szőke Sándor", metaLine: "2026-12-23 08:05 (budapesti idő) · x.hu", contentB64: "QUJD" });
check(/^<\?xml/.test(sv) && /viewBox="0 0 1920 1080"/.test(sv) && /xlink:href="data:image\/svg\+xml;base64,QUJD"/.test(sv), "SVG-export: 1920×1080, beágyazott tartalom");
check(/Piac &amp; &lt;határok&gt;/.test(sv) && !/<határok>/.test(sv), "SVG-export: a szöveg elmenekítve");
check(/Készítette: Szőke Sándor/.test(sv) && /Adatforrás: HUPX/.test(sv) && /budapesti idő/.test(sv) && /GridFlow Analytics/.test(sv), "SVG-export: arculat, forrás, készítő, időbélyeg valódi szövegként");
const svp = S.svgDoc({ pal, reg: S.region(390), title: "Gáz", lines: ["a"], byLine: "b", metaLine: "c", contentB64: "QQ==" });
check(/viewBox="0 0 1080 1350"/.test(svp), "SVG-export: telefonon 1080×1350");
console.log(fails ? fails + " HIBA" : "MINDEN OK"); process.exit(fails ? 1 : 0);
