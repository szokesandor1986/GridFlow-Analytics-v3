"use strict";
// A készítői blokk (assets/gfcreator.js) tiszta logikájának ellenőrzése, böngésző nélkül.
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "assets", "gfcreator.js"), "utf8");
let fails = 0;
function ok(c, m) { console.log((c ? "  ok   " : "  HIBA ") + m); if (!c) fails++; }

function load(lang) {
  const doc = { readyState: "complete", documentElement: { getAttribute: () => lang || "hu" }, body: {}, addEventListener() {}, querySelectorAll: () => [], getElementById: () => null };
  const win = { GFI18n: lang ? { language: lang } : undefined, matchMedia: () => ({ matches: false }) };
  const ctx = { window: win, document: doc, MutationObserver: function () { this.observe = () => {}; }, requestAnimationFrame: (f) => f(), setTimeout, matchMedia: win.matchMedia };
  vm.runInNewContext(src, ctx);
  return win.GFCreator;
}

const hu = load("hu"), en = load("en");
ok(hu.config.name === "Szőke Sándor", "a név a konfigurációban van");
ok(hu.isValidLinkedin("https://www.linkedin.com/in/pelda-profil/") && hu.isValidLinkedin("https://hu.linkedin.com/in/pelda"), "érvényes LinkedIn-profilcím elfogadva");
["javascript:alert(1)", "http://www.linkedin.com/in/x", "https://evil.example/linkedin.com/in/x", "https://www.linkedin.com.evil.example/in/x", "https://www.linkedin.com/in/x\"onmouseover=\"y", "", "https://www.linkedin.com/feed/"].forEach((u) => ok(!hu.isValidLinkedin(u), "elutasítva: " + (u || "(üres)")));
ok(hu.isValidLinkedin(hu.config.linkedin) && hu.config.linkedin.includes("455774105"), "a beállított profilcím érvényes");
hu.config.linkedin = "";
ok(hu.linkedinUrl() === "" && !/linkedin\.com/i.test(hu.html("footer")), "üres URL-nél nincs LinkedIn-hivatkozás");
hu.config.linkedin = "https://www.linkedin.com/in/pelda-profil/";
const f = hu.html("footer"), c = hu.html("card");
ok(f.includes("Készítette") && f.includes("villamosmérnök") && f.includes("Rólunk") && f.includes("Módszertan és adatforrások"), "magyar lábléc-blokk");
ok(/rel="me noopener noreferrer"/.test(f) && /target="_blank"/.test(f) && /href="https:\/\/www\.linkedin\.com\/in\/pelda-profil\/"/.test(f), "a LinkedIn-hivatkozás biztonságos attribútumokkal");
ok(c.includes("Készítő") && c.includes('id="h-keszito"'), "magyar kártya");
en.config.linkedin = hu.config.linkedin;
const fe = en.html("footer"), ce = en.html("card");
ok(fe.includes("Created by") && fe.includes("electrical engineer") && fe.includes("About us") && fe.includes("Methodology and data sources"), "angol lábléc-blokk");
ok(ce.includes("Creator") && ce.includes("Creator of GridFlow Analytics"), "angol kártya");
ok(!/Készít|villamosm/.test(fe + ce), "az angol blokkban nincs magyar szöveg (a név kivételével)");
hu.config.name = '<img src=x onerror=alert(1)>';
ok(!hu.html("footer").includes("<img"), "a név HTML-escape-elve");
console.log(fails ? fails + " hiba" : "minden ellenőrzés rendben");
process.exit(fails ? 1 : 0);
