const assert=require("node:assert/strict");
const M=require("../assets/gfiso-motion.js");
assert.equal(M.clamp(-5),0);assert.equal(M.clamp(105),100);assert.equal(M.clamp(NaN),50);
for(const kind of ["reservoir","wind","sun","storage"]){
  const outputs=[0,25,50,75,100].map(v=>M.demoShapes(kind,v));
  assert.equal(new Set(outputs).size,5,kind);
  for(const s of outputs)assert.doesNotMatch(s,/NaN|Infinity|undefined/);
}
assert.equal(M.demoShapes("wind",0),"");
for(const [id,kind] of [["hydro","reservoir"],["wind","wind"],["solar","sun"],["bess","storage"]]){
  const m=require("../assets/gfiso-"+id+".js");
  assert.doesNotMatch(m.scene(),/data-iso-demo/);
  assert.ok(m.scene(true).includes('data-iso-demo="'+kind+'"'));
}
const paths=M.flow([[0,0,0],[50,0,0]],"energy");
assert.match(paths,/gfiso-chevron gfiso-forward/);assert.match(paths,/gfiso-chevron gfiso-reverse/);
assert.match(paths,/data-iso-route="energy"/);
console.log("OK · distinct parameter geometry, static direction, clamping, original views preserved");
