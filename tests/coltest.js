const bh=()=>new Proxy(function(){}, {get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='length'?0:k===Symbol.iterator?undefined:k==='then'?undefined:bh(), apply:()=>bh(), construct:()=>bh(), set:()=>true});
global.THREE=bh(); global.__NO_ASSETS__=true; global.document=bh(); global.localStorage={getItem:()=>null,setItem(){}};
global.window=global; window.innerWidth=1600; window.innerHeight=900; window.addEventListener=()=>{}; window.matchMedia=()=>({matches:false});
global.setTimeout=(f,ms)=>{ if(ms<1000) f(); return 0; }; global.clearTimeout=()=>{}; global.requestAnimationFrame=()=>{}; global.performance={now:()=>0};
(0,eval)(require('fs').readFileSync(__dirname+'/../dist/bundle.js','utf8')+';globalThis.__V={Registry,App};');
const {App,Registry}=globalThis.__V;
const fake=()=>({ scale:{x:1,setScalar(k){this.x=k;}}, position:{set(){}}, rotation:{set(){}}, material:{dispose(){}}, userData:{anim:{uPhase:{value:0},uAmp:{value:0}}} });
for (const k in Registry.bodies) Registry.bodies[k]=fake;
// capsule overlap depth between two entities (same maths as the game, measured independently)
function seg(e){const cp=Math.cos(e.pitch||0),h=e.cap.half;return [[e.x+Math.cos(e.yaw)*cp*h,e.y+Math.sin(e.pitch||0)*h,e.z-Math.sin(e.yaw)*cp*h],[e.x-Math.cos(e.yaw)*cp*h,e.y-Math.sin(e.pitch||0)*h,e.z+Math.sin(e.yaw)*cp*h]];}
function dist(A,B){let best=1e9;const [a0,a1]=seg(A),[b0,b1]=seg(B);for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){const s=i/20,t=j/20;const p=a0.map((v,k)=>v+(a1[k]-v)*s),q=b0.map((v,k)=>v+(b1[k]-v)*t);best=Math.min(best,Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]));}return best;}
function run(id, on){ App.load(id); const enc=App.enc; if(!on) enc.collide=()=>{}; App.feedAt(); let frames=0,bad=0,worst=0;
  for(let f=0;f<900;f++){ if(f%300===0) App.feedAt(); enc.update(1/60,f/60);
    if(f>120 && f%10===0){ const E=enc.entities; for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){ const d=dist(E[i],E[j]), m=E[i].cap.rad+E[j].cap.rad; if(d<m*.8){bad++; worst=Math.max(worst,1-d/m);} } frames++; } }
  return `${id.padEnd(9)} collisions ${on?'on ':'off'}: deep overlaps per check ${(bad/frames).toFixed(2)}, worst ${(worst*100).toFixed(0)}%`; }
Promise.resolve().then(()=>{ for (const id of ['community','reef','goldfish','malawi','shrimp']) { console.log(run(id,false)); console.log(run(id,true)); } });
