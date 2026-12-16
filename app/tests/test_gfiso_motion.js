const assert=require("node:assert/strict"),crypto=require("node:crypto");
// Baseline hashes from the original unanimated diagrams at 54a86f3. A change to the original view requires explicit review.
const baseline={
  "pwr": {
    "hu": "74817eec15c5aa803e8d2c3dca162c8c0b32c755d5cbf3c14f06274f29772bb2",
    "en": "92cc250943dae02e056e2e2d82e4cb35fc0bd07f2015364db2f43debe2313046"
  },
  "hydro": {
    "hu": "ad3401ad1ccd7ebc258f5f458a325521b173076d0b90f91442fff82bf5bbb68b",
    "en": "319f3a95adaf53f209c3f0cf737bbbee3669b289ff38f42908343fb51857ef89"
  },
  "wind": {
    "hu": "caf7dc26e083ec4125c1232394f634bd3d61cf2d3716df914c0c81277c8ac989",
    "en": "a96506bd0b3680a837bd857ae50469e93d2cba81e5d5e085fcc2ac30826759d4"
  },
  "solar": {
    "hu": "fd7a04a0b1088880fef64b0f5fddfaf84e770ef594ae6c8f225e646af1e6492c",
    "en": "5cc6af2c67cd1accb089240a63fe1c22e1cd370bd3d2c93f2fbf84619d97774c"
  },
  "bess": {
    "hu": "86208119e8e63325080f4a1afc294d35324ed5a4daa0f121db6721563e7f50ee",
    "en": "d897cd9764d312d41b2420b9ff0329b203953c52ae8394c51f869be43d8f89fb"
  },
  "substation": {
    "hu": "9a00d141130c1119193412aa5225420922e6913523150d6c9ce2571079af2fa9",
    "en": "efee7c9a4c23c56cf4f811679a32c6ab095c98b1ff5815fc45b6964cf07bf42c"
  }
};
const expected={
  pwr:{parts:10,rotors:22,routes:["primaryHot","primaryCold","steam","water","energy"]},
  hydro:{parts:8,rotors:1,routes:["water","energy"]},
  wind:{parts:6,rotors:1,routes:["energy"]},
  solar:{parts:6,rotors:2,routes:["sun","dc","ac"]},
  bess:{parts:6,rotors:10,routes:["dc","ac"]},
  substation:{parts:6,rotors:0,routes:["energy"]}
};
for(const [id,conf] of Object.entries(expected)){
  const model=require("../assets/gfiso-"+id+".js");
  for(const lang of ["hu","en"]){
    globalThis.GFI18n={language:lang};
    const original=model.scene(),animated=model.scene(true);
    assert.equal(crypto.createHash("sha256").update(original).digest("hex"),baseline[id][lang],id+" original "+lang);
    assert.equal(model.scene(false),original);
    assert.equal(model.scene(),original,"static output not altered by animated call");
    assert.equal(model.scene(true),animated,"deterministic animation geometry");
    assert.equal((animated.match(/role="button"/g)||[]).length,conf.parts);
    assert.equal((animated.match(/data-iso-rotor=/g)||[]).length,conf.rotors);
    assert.doesNotMatch(animated,/NaN|undefined|Infinity/);
    assert.doesNotMatch(original,/data-iso-rotor=|data-iso-route=/);
    for(const r of conf.routes)assert.ok(animated.includes('data-iso-route="'+r+'"'),id+" "+r);
    const labels=s=>[...s.matchAll(/role="button" tabindex="0" aria-label="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(labels(animated),labels(original),"all clickable equipment names preserved");
  }
  console.log("OK · "+id+" · unchanged HU/EN original, "+conf.parts+" accessible parts, "+conf.rotors+" rotors");
}
const css=require("node:fs").readFileSync(require("node:path").join(__dirname,"../assets/gfnetwork-inspector.css"),"utf8");
assert.match(css,/gfiso-animated\[data-iso-direction="charge"\] \.gfiso-current\{animation-direction:reverse/);
assert.match(css,/prefers-reduced-motion:reduce\)\{\.gfiso-animated/);
