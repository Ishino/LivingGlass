// Behaviour check for the hero betta: 15 simulated minutes in the Betta tank, counting flares, air gulps and rest.
const bh=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:k===Symbol.iterator?undefined:k==='then'?undefined:bh(), apply:()=>bh(), construct:()=>bh()});
const T={}; global.THREE=new Proxy(T,{get:(t,k)=>k in t?t[k]:bh(), set:(t,k,v)=>{t[k]=v;return true;}}); global.__NO_ASSETS__=true; global.document=bh(); global.localStorage={getItem:()=>null,setItem(){}};
global.window=global; window.innerWidth=1600; window.innerHeight=900; window.addEventListener=()=>{}; window.matchMedia=()=>({matches:false});
const real=global.setTimeout; global.setTimeout=(f,ms)=>{ if(ms<1000) f(); return 0; }; global.clearTimeout=()=>{};
let frames=0; global.requestAnimationFrame=f=>{ if(frames++<5) real(()=>f(frames*16.7),0); }; global.performance={now:()=>frames*16.7};
(0,eval)(require('fs').readFileSync(__dirname+'/../dist/bundle.js','utf8')+`;globalThis.__V={Registry,App,Assets};`);
real(()=>{ const {App}=globalThis.__V; App.load('betta'); const enc=App.enc; const f=enc.entities.find(e=>e.sp.id==='bettablack'); enc.entities.forEach(e=>{e.len=e.sp.len; e.cap={rad:e.len*.2,half:e.len*.3};});
  let fl=0,gu=0,rest=0,wasF=false,wasG=false,topT=0,bad=0; const b=enc.bounds;
  for(let i=0;i<30*900;i++){ enc.update(1/30,i/30);
    if(f.flaring>0&&!wasF) fl++; wasF=f.flaring>0; if(f.gulp>0&&!wasG){gu++; topT+= (b.top-f.y)/f.len;} wasG=f.gulp>0; if(f.resting) rest+=1/30;
    if(![f.x,f.y,f.z,f.pitch].every(Number.isFinite)) bad++; }
  console.log('air',f.air,'breathT',f.breathT.toFixed(1),'y',f.y.toFixed(1),'top',b.top,'yHi',b.yHi,'L',f.len,'depth',f.depth,'speed',f.speed.toFixed(2),'lowT',f.lowT.toFixed(1),'hero',f.sp.hero,f.sp.labyrinth);console.log('15 min: flares',fl,'gulps',gu,'mean gap below top at gulp (body lengths)',(topT/Math.max(1,gu)).toFixed(2),'rest s',rest.toFixed(0),'non-finite',bad);
},50);
