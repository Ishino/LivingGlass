// Smoke test: run the bundle against a "black hole" stub of THREE and the DOM to catch typos and bad references.
const bh=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:k===Symbol.iterator?undefined:k==='then'?undefined:bh(), apply:()=>bh(), construct:()=>bh(), set:()=>true});
global.THREE=bh(); global.__NO_ASSETS__=true; global.document=bh(); global.localStorage={getItem:()=>null,setItem(){}};
global.window=global; window.innerWidth=1600; window.innerHeight=900; window.addEventListener=()=>{}; window.matchMedia=()=>({matches:false});
const real=global.setTimeout; global.setTimeout=(f,ms)=>{ if(ms<1000) f(); return 0; }; global.clearTimeout=()=>{};
let frames=0; global.requestAnimationFrame=f=>{ if(frames++<40) real(()=>f(frames*16.7),0); };
global.performance={now:()=>frames*16.7};
// code hidden behind a // comment never runs: fail fast (see lint_comments.py)
require('child_process').execFileSync('python3', [__dirname+'/../tools/lint_comments.py'], { cwd: __dirname+'/../src', stdio: 'inherit' });
const src=require('fs').readFileSync(__dirname+'/../dist/bundle.js','utf8');
(0,eval)(src+`;globalThis.__V={Registry,App,U};`);
real(()=>{ const {Registry,App,U}=globalThis.__V; let n=0;
  for(const id in Registry.habitats){ App.load(id); App.feedAt(); for(let i=0;i<30;i++) App.enc.update(0.03,i*.03); n++;
    const sp=Registry.speciesFor(id); const load=sp.reduce((s,x)=>s+(Registry.habitats[id].stock[x.id]||0)*x.load,0);
    for(const k in Registry.habitats[id].stock) if(!sp.find(s=>s.id===k)) throw new Error('unknown stock '+k+' in '+id);
    // the water uniforms must hold this tank's values (a stray comment once left the surface at its 1e6 default: all black)
    const top=Registry.habitats[id].dims[1]-3; if(U.uWaterTop.value!==top) throw new Error('uWaterTop not set for '+id+': '+U.uWaterTop.value);
    if(!(U.uScatK.value>0&&U.uScatK.value<1)) throw new Error('uScatK bad for '+id+': '+U.uScatK.value);
    console.log(id.padEnd(10), 'species',sp.length,'default load',load.toFixed(1),'/',Registry.habitats[id].capacity); }
  console.log('habitats ok', n, 'species', Object.keys(Registry.species).length, 'frames', frames); },100);
