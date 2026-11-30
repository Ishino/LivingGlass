'use strict';
/* =====================================================================
   CORE — maths, procedural helpers, shader patching and the Registry.
   Nothing in this section knows about water, fish or tanks.
   ===================================================================== */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const wrapPi = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

/** Seeded RNG (mulberry32) so every tank is laid out the same way each visit. */
function RNG(seed) {
  let s = seed >>> 0 || 1;
  const f = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}

/* value noise + fbm, used for terrain, rocks and wood */
function h3(x, y, z) { let h = (Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = lerp(lerp(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), lerp(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v);
  const b = lerp(lerp(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), lerp(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v);
  return lerp(a, b, w);
}
function fbm(x, y, z, o = 4) { let a = .5, f = 1, s = 0; for (let i = 0; i < o; i++) { s += a * noise3(x * f, y * f, z * f); f *= 2; a *= .5; } return s; }

/* colour helpers — hex strings are sRGB, the renderer works in linear */
const C = hex => new THREE.Color(hex).convertSRGBToLinear();
const rgb = hex => { const c = C(hex); return [c.r, c.g, c.b]; };
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }

function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(cv, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rx !== 1 || ry !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
}
/** Layered speckle texture. layers: [count, rMin, rMax, palette, alpha, mode] with mode dot | blob | streak. */
function speckleTex(size, base, layers, seed = 1) {
  const cv = mkCanvas(size, size), g = cv.getContext('2d'), R = RNG(seed);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (const [n, r0, r1, pal, alpha = 1, mode = 'dot'] of layers) {
    for (let i = 0; i < n; i++) {
      const x = R() * size, y = R() * size, r = lerp(r0, r1, R()), c = R.pick(pal);
      g.globalAlpha = alpha;
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {       // wrap so the texture tiles
        const px = x + ox * size, py = y + oy * size;
        if (px < -r * 4 || px > size + r * 4 || py < -r * 12 || py > size + r * 12) continue;
        if (mode === 'blob') {
          const gr = g.createRadialGradient(px - r * .3, py - r * .3, r * .1, px, py, r);
          gr.addColorStop(0, '#ffffff'); gr.addColorStop(.25, c); gr.addColorStop(.85, c); gr.addColorStop(1, 'rgba(0,0,0,.85)');
          g.fillStyle = gr; g.beginPath(); g.ellipse(px, py, r, r * .8, R() * 3, 0, TAU); g.fill();
        } else if (mode === 'streak') {
          g.strokeStyle = c; g.lineWidth = r; g.beginPath(); g.moveTo(px, py); g.lineTo(px + r * 2, py + r * 24); g.stroke();
        } else { g.fillStyle = c; g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill(); }
      }
    }
  }
  g.globalAlpha = 1;
  return cv;
}

/** Tiny geometry builder: position, uv, colour and two free float channels (a, b). */
class GB {
  constructor() { this.p = []; this.uv = []; this.c = []; this.a = []; this.b = []; this.i = []; }
  v(x, y, z, u, v, r, g, b, a = 0, b2 = 0) { this.p.push(x, y, z); this.uv.push(u, v); this.c.push(r, g, b); this.a.push(a); this.b.push(b2); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build(aName, bName) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (aName) g.setAttribute(aName, new THREE.Float32BufferAttribute(this.a, 1));
    if (bName) g.setAttribute(bName, new THREE.Float32BufferAttribute(this.b, 1));
    g.setIndex(this.i); g.computeVertexNormals();
    return g;
  }
}

/** Tapered tube through a list of points — wood, coral, legs, antennae. */
function tubePath(gb, pts, rad, colFn, sides = 7, aFn = null) {
  const n = pts.length; let prev = null;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[Math.min(i + 1, n - 1)], o = pts[Math.max(i - 1, 0)];
    let tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let rx = 0, rz = 1; if (Math.abs(tz) > .9) { rx = 1; rz = 0; }
    const d = rx * tx + rz * tz; let ax = rx - tx * d, ay = -ty * d, az = rz - tz * d; const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
    const bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax;
    const t = n > 1 ? i / (n - 1) : 0, c = colFn(t), ring = [], fl = aFn ? aFn(t) : 0;
    for (let j = 0; j < sides; j++) {
      const a = j / sides * TAU, cs = Math.cos(a) * rad[i], sn = Math.sin(a) * rad[i];
      ring.push(gb.v(p[0] + ax * cs + bx * sn, p[1] + ay * cs + by * sn, p[2] + az * cs + bz * sn, j / sides * 2, t * 4, c[0], c[1], c[2], fl, 0));
    }
    if (prev) for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; gb.quad(prev[j], prev[k], ring[k], ring[j]); }
    prev = ring;
  }
}

/** One leaf / blade / tentacle. prof: 0 blade, 1 oval leaf, 2 strap (kelp, tentacle). a = sway amount, b = phase. */
function leaf(gb, bx, by, bz, yaw, tilt, curl, len, wid, segs, c0, c1, prof, sw0, swK, ph, ruf = 0, tw = 0) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), wx = -sy, wz = cy, dl = len / segs; let px = bx, py = by, pz = bz, prev = null;
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, ang = tilt + curl * s;
    if (i) { px += Math.sin(ang) * cy * dl; py += Math.cos(ang) * dl; pz += Math.sin(ang) * sy * dl; }
    const pt = (s - .34) / .66;
    const w = wid * (1 + .07 * Math.sin(s * 23 + ph * 7)) * (prof === 1 ? Math.pow(Math.sin(Math.PI * (.06 + .93 * s)), .7)
      : prof === 3 ? (s < .34 ? .07 : Math.max(.07, Math.pow(Math.sin(Math.PI * (.03 + .96 * pt)), .6) * (1 - .25 * pt)))
      : prof === 2 ? (.8 + .2 * Math.sin(s * 9 + ph)) * Math.min(1, (1 - s) * 5 + .12)
        : Math.pow(1 - s, .45) * Math.min(1, .45 + s * 4));
    const n0x = Math.cos(ang) * cy, n0y = -Math.sin(ang), n0z = Math.cos(ang) * sy, ct = Math.cos(tw * s), st = Math.sin(tw * s);
    const ux = wx * ct + n0x * st, uy = n0y * st, uz = wz * ct + n0z * st;          // width direction, twisted round the midrib
    const nx = n0x * ct - wx * st, ny = n0y * ct, nz = n0z * ct - wz * st, cr = w * .22, rf = ruf ? Math.sin(s * 14 + ph) * ruf * w : 0;
    const sh = .5 + .5 * smooth(0, .4, s), cc = mix3(c0, c1, s), c = [cc[0] * sh, cc[1] * sh, cc[2] * sh], a = sw0 + swK * s * len;
    const A = gb.v(px - ux * w + nx * rf, py - uy * w + ny * rf, pz - uz * w + nz * rf, 0, s, c[0], c[1], c[2], a, ph);
    const M = gb.v(px - nx * cr, py - ny * cr, pz - nz * cr, .5, s, c[0], c[1], c[2], a, ph);
    const B = gb.v(px + ux * w - nx * rf, py + uy * w - ny * rf, pz + uz * w - nz * rf, 1, s, c[0], c[1], c[2], a, ph);
    if (prev) { gb.quad(prev[0], prev[1], M, A); gb.quad(prev[1], prev[2], B, M); }
    prev = [A, M, B];
  }
}

/* ---------------------------------------------------------------------
   Shader patching. Standard PBR materials get three optional add-ons:
     caustics — animated light network projected from above (under water)
     swim     — body wave + fin flutter for animals
     sway     — current-driven sway for plants, tentacles, kelp
   An air enclosure simply sets U.uCaustic to black.
   --------------------------------------------------------------------- */
// #safe in the address: a light rendering path for browsers or GPUs that struggle (no post chain, shadows or iridescence)
const MOBILE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
// Crash guard: the page records that it started; if the last visit never reached its first frames (the tab died), start safe.
// After a crash this device stays in light mode (#full in the address tries the full version again).
let CRASHED = false, LITE = false;
const HASH = typeof location !== 'undefined' ? location.hash : '';
try {
  CRASHED = localStorage.getItem('living-glass.booting') === '1';   // set when rendering starts, cleared after 90 good frames
  if (CRASHED) localStorage.setItem('living-glass.lite', '1');
  if (/(^|[#&])full\b/.test(HASH)) { localStorage.removeItem('living-glass.lite'); CRASHED = false; }
  LITE = localStorage.getItem('living-glass.lite') === '1';
} catch (e) { /* no storage */ }
const SAFE = /(^|[#&])safe\b/.test(HASH) || LITE;
const U = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uPx: { value: 450 }, uTank: { value: new THREE.Vector2(1e6, 1e6) }, uTime: { value: 0 }, uCaustic: { value: new THREE.Color(0, 0, 0) }, uWaterTop: { value: 1e6 },
  uAbsorb: { value: new THREE.Vector3() }, uScatter: { value: new THREE.Color(0, 0, 0) }, uScatK: { value: 0 }, uNear: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) } };
const GLSL_CAUSTIC = `
float vvCaustic(vec2 uv, float time){
  vec2 p = mod(uv*6.28318, 6.28318) - 250.0; vec2 i = p; float c = 1.0; float inten = .005;
  for (int n = 0; n < 4; n++){ float t = time*(1.0 - (3.5/float(n+1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0/length(vec2(p.x/(sin(i.x+t)/inten), p.y/(cos(i.y+t)/inten))); }
  c /= 4.0; c = 1.17 - pow(c, 1.4); return pow(abs(c), 8.0);
}
float vvH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
float vvNoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
  return mix(mix(mix(vvH(i), vvH(i + vec3(1,0,0)), f.x), mix(vvH(i + vec3(0,1,0)), vvH(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(vvH(i + vec3(0,0,1)), vvH(i + vec3(1,0,1)), f.x), mix(vvH(i + vec3(0,1,1)), vvH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const RIPPLE = { value: .00035 }, SMOKE = { value: new THREE.Color(2.3, 2.4, 2.7) };          // hero fin ripple amplitude, model units (0.35 mm)
function patchMaterial(mat, opt = {}) {
  const key = 'vv' + (opt.swim ? 'S' : '') + (opt.sway ? 'W' : '') + (opt.skin ? 'K' : '') + (opt.fin ? 'F' : '') + (opt.leaf ? 'L' : '') + (opt.grain ? 'G' : '') + (opt.ripple ? 'R' : '') + (opt.smoke ? 'M' : '');
  const extra = opt.uniforms || {};
  mat.fog = false;              // the patch does the water itself (absorption + in-scattering); three.js fog would add haze twice
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uCaustic = U.uCaustic; sh.uniforms.uWaterTop = U.uWaterTop;
    sh.uniforms.uAbsorb = U.uAbsorb; sh.uniforms.uScatter = U.uScatter; sh.uniforms.uScatK = U.uScatK; sh.uniforms.uNear = U.uNear; sh.uniforms.uLight = U.uLight; sh.uniforms.uTank = U.uTank; sh.uniforms.uSun = U.uSun;
    Object.assign(sh.uniforms, extra);
    let head = 'varying vec3 vvW;\nuniform float uTime;\nuniform vec2 uTank;\n', body = '';
    if (opt.swim) {
      head += 'uniform float uPhase; uniform float uAmp; uniform float uLen; uniform float uFin;\nattribute float aFlex;\n';
      body += `float vvS = clamp((uLen*0.5 - transformed.x)/uLen, 0.0, 1.6);
        transformed.z += sin(uPhase - vvS*5.0) * uAmp * uLen * (0.05 + vvS*vvS);
        float vvF = uPhase*1.3 - aFlex*2.5 + transformed.y*0.5;
        transformed.z += sin(vvF) * aFlex * uFin; transformed.x += cos(vvF) * aFlex * uFin * 0.35;\n`;
    }
    if (opt.ripple) {          // hero fins: travelling membrane ripple from _FINUV (x: base 0 .. tip 1, y: across the fin), before skinning
      head += 'attribute vec2 _finuv; uniform float uRipA;\n';
      body += `{ float vvX = _finuv.x; float vvR = sin(vvX*10.0 - uTime*7.0 + _finuv.y*25.0) + 0.5*sin(vvX*17.0 - uTime*11.0 + _finuv.y*41.0);
        transformed += normalize(normal) * uRipA * vvX * vvX * vvR; }\n`;
    }
    if (opt.sway) {
      head += 'attribute float aSway; attribute float aPhase;\n';
      body += `transformed.x += (sin(uTime*0.9 + aPhase + transformed.y*0.12)*0.07 + sin(uTime*0.37 + aPhase*1.7)*0.05) * aSway;
        transformed.z += cos(uTime*0.7 + aPhase*1.3 + transformed.y*0.1) * 0.05 * aSway;\n`;
    }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + head)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + body)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 vvP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          vvP = instanceMatrix * vvP;
        #endif
        vvW = (modelMatrix * vvP).xyz;${(opt.sway || opt.leaf) ? `
        // plants stay inside the glass: any part that would pass a wall is held just inside it (leaves press against the glass)
        vec3 vvIn = vec3(clamp(vvW.x, -uTank.x, uTank.x), vvW.y, clamp(vvW.z, -uTank.y, uTank.y));
        if (vvIn.x != vvW.x || vvIn.z != vvW.z) { vvW = vvIn; mvPosition = viewMatrix * vec4(vvW, 1.0); gl_Position = projectionMatrix * mvPosition; }` : ''}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vvW;\nuniform float uTime; uniform vec3 uCaustic; uniform float uWaterTop; uniform vec3 uAbsorb; uniform vec3 uScatter; uniform float uScatK; uniform vec2 uTank; uniform float uNear; uniform vec3 uLight; uniform vec3 uSun;\n' + (opt.skin ? 'uniform vec3 uSheen;\n' : '') + (opt.smoke ? 'uniform vec3 uSmoke;\n' : '') + GLSL_CAUSTIC)
      .replace('#include <tonemapping_fragment>', `{
          vec3 vvUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 vvL = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);              // towards the light, view space
          float vvIn = step(vvW.y, uWaterTop);
          // Caustics: two interfering layers, traced back along the light to the surface point that focused them,
          // spreading and fading with depth (light that has crossed more water is softer and dimmer).
          float vvDepth = max(uWaterTop - vvW.y, 0.0);
          vec2 vvS = vvW.xz + uSun.xz / max(uSun.y, 0.25) * vvDepth;
          float vvSoft = 1.0 + vvDepth * 0.01;
          float vvC = 0.0;
          if (dot(uCaustic, vec3(1.0)) > 0.0) {                          // safe mode only: in full mode the lamp's cookie carries the caustics
            float vvC1 = vvCaustic(vvS * 0.032 / vvSoft, uTime * 0.55);
            float vvC2 = vvCaustic(vvS.yx * 0.047 / vvSoft + 3.7, uTime * 0.43);
            vvC = sqrt(vvC1 * vvC2) * 1.25 * exp(-vvDepth * 0.006);
          }
          float vvN = clamp(dot(normal, vvL)*0.65 + 0.4, 0.0, 1.0);
          gl_FragColor.rgb += diffuseColor.rgb * uCaustic * vvC * vvN * vvIn;
          // light passing through thin tissue (fins, leaves): wrap lighting from behind, plus a forward glow when looking towards the light
          float vvBack = clamp(0.5 - dot(normal, vvL)*0.5, 0.0, 1.0);
          float vvThru = pow(clamp(dot(-normalize(vViewPosition), vvL), 0.0, 1.0), 3.0);
          ${opt.skin ? `float vvFr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
          gl_FragColor.rgb += vvFr * uSheen * (0.3 + 0.7*max(dot(normal, vvUp), 0.0));` : ''}
          ${opt.fin ? 'gl_FragColor.rgb += diffuseColor.rgb * uLight * (0.06 + 0.22*vvBack*vvBack + 0.45*vvThru) * vvIn;' : ''}
          ${opt.smoke ? `// dark membranes (black betta): smoky light through the tissue, independent of its near-black colour,
          // strongest backlit and toward the thin edges, so dense black fins still read against dark water
          // follows the fin texture (lighter rays, darker membrane, its slate-blue tint) with extra ray contrast,
          // and uses neutral light so the amber water light doesn't turn it tan
          float vvEdge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
          vec3 vvT = diffuseColor.rgb * clamp(dot(diffuseColor.rgb, vec3(0.333)) / 0.008, 0.3, 2.5);   // texture is linear here: membrane ~0.008, rays ~0.016
          gl_FragColor.rgb += vvT * uSmoke * (0.45 + 0.9*vvBack + 1.4*vvThru + 0.5*vvEdge) * vvIn;` : ''}
          ${opt.grain ? 'gl_FragColor.rgb *= 0.72 + 0.32*vvNoise(vvW*0.45) + 0.22*vvNoise(vvW*1.9) - 0.08*vvNoise(vvW*7.0);' : ''}
          ${opt.leaf ? `gl_FragColor.rgb += diffuseColor.rgb * uLight * vec3(1.0, 1.0, 0.5) * (0.06 + 0.4*vvBack*vvBack + 0.55*vvThru);` : ''}
          // water absorbs red first: tint by path length through the water and by depth below the surface
          // Water as a participating medium (Beer-Lambert + single in-scattering), per colour channel.
          // The view path is the exact length of the eye ray inside the water box (entry point to fragment), so it
          // stays right from the side and from above; light reaching the fragment has also crossed its depth.
          vec3 vvRay = vvW - cameraPosition; float vvDist = length(vvRay);
          vec3 vvDir = vvRay/max(vvDist, 1e-4); vvDir += sign(vvDir)*1e-5 + step(abs(vvDir), vec3(0.0))*1e-5;
          vec3 vvT1 = (vec3(-uTank.x, 0.0, -uTank.y) - cameraPosition)/vvDir, vvT2 = (vec3(uTank.x, uWaterTop, uTank.y) - cameraPosition)/vvDir;
          float vvEnter = max(max(max(min(vvT1.x, vvT2.x), min(vvT1.y, vvT2.y)), min(vvT1.z, vvT2.z)), 0.0);
          float vvView = max(0.0, vvDist - vvEnter);
          vec3 vvTa = exp(-uAbsorb*(vvView + vvDepth*0.5));                 // absorbed along the eye ray and on the way down
          float vvTs = exp(-uScatK*vvView);                                 // scattered out of the eye ray
          vec3 vvInsc = uScatter*exp(-uAbsorb*vvDepth*0.7);                 // light scattered into it: water body colour, darker with depth
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb*vvTa*vvTs + vvInsc*(1.0 - vvTs), vvIn);
        }
        #include <tonemapping_fragment>`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/* ---------------------------------------------------------------------
   REGISTRY — the extension point.
     enclosures : how a habitat is built and simulated (aquarium today;
                  terrarium / paludarium / aviary later)
     bodies     : species definition -> THREE.Mesh
     behaviours : class { constructor(ctx, species, mesh); update(dt, ctx) }
     species    : data
     habitats   : data (+ a decor(kit) layout function)
   Adding reptiles = register an enclosure 'terrarium', a body 'lizard',
   behaviours such as 'bask' / 'climb', then add habitat + species data.
   The app shell (camera, UI, stocking rules, feeding) needs no changes.
   --------------------------------------------------------------------- */
const Registry = {
  enclosures: {}, bodies: {}, behaviours: {}, species: {}, habitats: {},
  enclosure(name, cls) { this.enclosures[name] = cls; },
  body(name, fn) { this.bodies[name] = fn; },
  behaviour(name, cls) { this.behaviours[name] = cls; },
  addSpecies(def) { this.species[def.id] = def; return def; },
  addHabitat(def) { this.habitats[def.id] = def; return def; },
  speciesFor(habId) { return Object.values(this.species).filter(s => s.habitats.includes(habId)); }
};

/* ---------------------------------------------------------------------
   ASSETS — rigged glTF animals embedded in the page as base64 GLB.
   A species with `asset: 'name'` uses the model once it has loaded and
   falls back to its procedural body if the loader is unavailable.
   --------------------------------------------------------------------- */
const Assets = {
  gltf: {}, status: {},
  ready(name) { return !!this.gltf[name]; },
  // Models are published beside the page as models/<name>.js (base64 in ASSET_DATA), loaded by script tags,
  // because the page itself has a 16 MiB cap and the host serves only web file types.
  files: ['angelfish', 'gourami', 'amano', 'rummynose', 'betta', 'harlequin'],
  /** Fetch the model files in parallel (they are large; a slow phone connection can take a while), showing progress, then parse. */
  load() {
    if (window.__NO_ASSETS__) return Promise.resolve();
    const data = window.ASSET_DATA = window.ASSET_DATA || {}, need = this.files.filter(n => !(n in data));
    const msg = document.createElement('div'); msg.id = 'loading';
    msg.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);padding:8px 14px;border-radius:10px;background:rgba(10,14,16,.72);color:#cfe3dc;font:13px system-ui,sans-serif;z-index:20;pointer-events:none';
    let got = this.files.length - need.length;
    const show = () => { msg.textContent = `Loading the 3D animals… ${got} of ${this.files.length}`; };
    if (need.length) { show(); document.body.appendChild(msg); }
    // a content fingerprint per model: a changed model gets a new URL, so browsers never show a cached old one
    const ver = n => (typeof MODEL_VER !== 'undefined' && MODEL_VER[n]) ? '?v=' + MODEL_VER[n] : '';
    // Raw binary first (published as .wasm, the binary type the host serves): about a quarter smaller and no base64 text in memory.
    // The base64 .js copy is the fallback.
    const viaScript = (n, q) => new Promise(res => {
      const s = document.createElement('script'); s.src = `models/${n}.js` + q; s.async = true;
      s.onload = () => { got++; show(); res(); };
      s.onerror = () => { if (q) res(viaScript(n, '')); else { this.status[n] = `its model file (models/${n}.js) did not load`; res(); } };   // last try: no fingerprint
      document.head.appendChild(s);
    });
    const binary = (n, q) => fetch(`models/${n}.wasm` + q).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); });
    const scripts = Promise.all(need.map(n => binary(n, ver(n)).catch(() => binary(n, ''))
      .then(ab => { if (new Uint32Array(ab, 0, 1)[0] !== 0x46546C67) throw new Error('not a GLB'); data[n] = ab; got++; show(); })
      .catch(() => viaScript(n, ver(n)))));
    return Promise.race([scripts, new Promise(r => setTimeout(r, 180000))]).then(() => { msg.remove(); return this.parseAll(data); });
  },
  parseAll(data) {
    for (const n of this.files) if (!(n in data) && !this.status[n]) this.status[n] = `its model file (models/${n}.js) did not arrive in time`;
    if (!THREE.GLTFLoader || !THREE.SkeletonUtils) {
      for (const n in data) this.status[n] = 'the glTF loader script from cdn.jsdelivr.net did not load';
      console.warn('[assets]', 'GLTFLoader/SkeletonUtils missing'); return Promise.resolve();
    }
    const jobs = Object.keys(data).map(name => new Promise(done => {
      try {
        const src = data[name], get = src instanceof ArrayBuffer ? Promise.resolve(src) : /\.glb$/.test(src)
          ? fetch(src).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + src); return r.arrayBuffer(); })
          : Promise.resolve((() => { const bin = atob(src), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b.buffer; })());
        get.then(ab => {
        // Chrome's loader path fetch()es blob: URLs for textures, which the page policy may refuse; the <img> path is allowed.
        const cib = window.createImageBitmap; try { window.createImageBitmap = undefined; } catch (e) { /* read-only */ }
        const loader = new THREE.GLTFLoader(); if (THREE.MeshoptDecoder) loader.setMeshoptDecoder(THREE.MeshoptDecoder);   // EXT_meshopt_compression models
        loader.parse(ab, '', g => { try { this.prepare(name, g); this.status[name] = 'loaded'; console.info('[assets]', name, 'loaded'); } catch (e) { this.status[name] = 'setup failed: ' + e.message; console.warn('[assets]', e); } done(); },
          err => { this.status[name] = 'could not be read: ' + (err && err.message || err); console.warn('[assets]', name, err); done(); });
        try { window.createImageBitmap = cib; } catch (e) { /* read-only */ }
        }).catch(err => { this.status[name] = 'could not be fetched: ' + err.message; console.warn('[assets]', name, err); done(); });
      } catch (err) { this.status[name] = 'failed: ' + err.message; console.warn('[assets]', name, err); done(); }
    }));
    return Promise.race([Promise.all(jobs), new Promise(r => setTimeout(() => { for (const n in data) if (!this.status[n]) this.status[n] = 'timed out while loading'; r(); }, 30000))]);
  },
  // Material upgrades that r186 makes possible: thin-film iridescence on silvery or iridescent skin (subtle by design).
  fx: {
    rummynose: { body: { iridescence: .45, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 420] } },
    angelfish: { body: { iridescence: .3, iridescenceIOR: 1.33, iridescenceThicknessRange: [200, 480] } },
    gourami:   { body: { iridescence: .35, iridescenceIOR: 1.35, iridescenceThicknessRange: [250, 520] } },
    betta:     { body: { iridescence: .4, iridescenceIOR: 1.33, iridescenceThicknessRange: [300, 600] } }   // black betta: steel-blue sheen
  },
  /** Copy a standard material into a MeshPhysicalMaterial with extra settings (glTF core gives standard materials). */
  physical(m, extra) {
    const p = new THREE.MeshPhysicalMaterial();
    for (const k of ['name', 'color', 'map', 'normalMap', 'normalScale', 'roughness', 'roughnessMap', 'metalness', 'metalnessMap', 'emissive',
      'emissiveMap', 'emissiveIntensity', 'aoMap', 'aoMapIntensity', 'envMapIntensity', 'side', 'transparent', 'opacity', 'alphaTest', 'alphaMap',
      'vertexColors', 'depthWrite', 'flatShading']) {
      const v = m[k]; if (v === undefined) continue;
      if (v && v.isColor) p[k].copy(v); else if (v && v.isVector2) p[k].copy(v); else p[k] = v;
    }
    Object.assign(p, extra); return p;
  },
  prepare(name, g) {
    const fx = SAFE ? {} : (this.fx[name] || {}), swapped = new Map();
    g.scene.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true; o.frustumCulled = false; o.userData.shared = true;        // geometry/materials shared by every clone
      const mn = o.material.name || '', up = Object.keys(fx).find(k => mn.startsWith(k));
      if (up && !o.material.isMeshPhysicalMaterial) {
        if (!swapped.has(o.material)) swapped.set(o.material, this.physical(o.material, fx[up]));
        o.material = swapped.get(o.material);
      }
      const m = o.material, n = m.name || '';
      if (m.userData.vv) return; m.userData.vv = true;
      // Underwater the skin meets water, not air (relative IOR ~1.05 instead of ~1.4): surface Fresnel reflection is far
      // weaker and a clearcoat 'wet look' doesn't apply. Scale both down, but iridescence (the scales' own reflectors) stays.
      if (m.isMeshStandardMaterial && name !== 'amano' && !/cornea|eye/.test(n)) {
        if ('specularIntensity' in m) m.specularIntensity *= .7;
        if (m.clearcoat) m.clearcoat *= .35;
      }
      if (n.startsWith('body')) patchMaterial(m, { skin: true, uniforms: { uSheen: { value: C('#a8d4ec').multiplyScalar(.12) } } });
      else if (n.startsWith('fin') || n === 'pelvic' || n === 'beard') {
        m.depthWrite = false; o.castShadow = false;
        const rip = !SAFE && !!o.geometry.getAttribute('_finuv') && (n === 'fin_membrane' || n === 'beard');
        const hero = !!o.geometry.getAttribute('_finuv') && (n === 'fin_membrane' || n === 'beard');
        if (hero && n === 'fin_membrane') m.opacity = .82;              // smoky, slightly see-through membrane
        patchMaterial(m, hero ? { fin: true, ripple: rip, smoke: true, uniforms: { uRipA: RIPPLE, uSmoke: SMOKE } } : { fin: true });
      }
      else if (n === 'cornea') { m.depthWrite = false; m.envMapIntensity = 1.6; o.castShadow = false; patchMaterial(m); }
      else patchMaterial(m);
    });
    this.gltf[name] = { scene: g.scene, clips: g.animations };
  }
};

/** Rigged walker (shrimp): plays the asset's in-place clips from what the behaviour is doing.
    walk is matched to ground speed (stride per cycle from the asset), turns to yaw rate, pauses become graze, idle or
    groom, hops swim, and frights play the escape tail-flip while the behaviour throws the animal backwards. */
Registry.body('gltf-walker', function (sp) {
  const A = Assets.gltf[sp.asset], model = THREE.SkeletonUtils.clone(A.scene), outer = new THREE.Group();
  model.scale.setScalar(sp.len * (sp.assetScale || 1)); outer.add(model); outer.rotation.order = 'YZX';
  model.traverse(o => { if (o.isMesh) o.renderOrder = 2; });
  const mixer = new THREE.AnimationMixer(model), act = {}, w = {};
  for (const clip of A.clips) {
    const a = mixer.clipAction(clip); act[clip.name] = a; w[clip.name] = 0;
    if (clip.name === 'escape') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else { a.play(); a.time = rnd(clip.duration); }
    a.setEffectiveWeight(0);
  }
  const W = sp.walk || {}, stride = (W.stride || .012) * (sp.assetScale || 1), turnRate = W.turnRate || .873;   // cm per body length; rad/s per playback 1
  const st = { cur: 'idle', px: null, pz: null, yaw: null, v: 0, yr: 0, pause: 'idle', resting: false, esc: false, fresh: 0 };
  w.idle = 1;
  outer.userData.lift = 0;                                            // the model's origin is on the ground under its legs
  outer.userData.anim = { uPhase: { value: 0 }, uAmp: { value: 0 }, uLen: { value: sp.len }, uFin: { value: 1 } };
  const pick = (full) => { const r = Math.random(); return full ? (r < .8 ? 'graze' : 'groom') : r < .6 ? 'graze' : r < .82 ? 'idle' : 'groom'; };
  outer.userData.rig = {
    mixer,
    update(dt, e) {
      if (dt <= 0) return;
      const L = e.len || sp.len;
      if (st.px === null) { st.px = e.x; st.pz = e.z; st.yaw = e.yaw; }
      const v = e.hop > 0 || e.escape > 0 ? 0 : e.spd !== undefined ? e.spd : Math.hypot(e.x - st.px, e.z - st.pz) / dt, yr = wrapPi(e.yaw - st.yaw) / dt;   // legs follow intended speed, not collision nudges
      st.px = e.x; st.pz = e.z; st.yaw = e.yaw;
      st.v += (v - st.v) * Math.min(1, dt * 8); st.yr += (yr - st.yr) * Math.min(1, dt * 8);
      // choose the clip
      let want;
      if (e.escape > 0) want = 'escape';
      else if (e.hop > 0) want = 'swim';
      else if (st.v > .06 * L) want = 'walk';
      else if (Math.abs(st.yr) > .25) want = st.yr > 0 ? 'turn_L' : 'turn_R';      // +yaw = counter-clockwise from above = the shrimp's left
      else { if (!st.resting) { st.pause = pick(e.full > 0); st.resting = true; } want = st.pause; }
      if (want !== st.pause && want !== 'idle' && want !== 'graze' && want !== 'groom') st.resting = false;
      if (!act[want]) want = act.idle ? 'idle' : Object.keys(act)[0];
      if (want === 'escape' && !st.esc) { st.esc = true; act.escape.reset().setEffectiveWeight(1).play(); for (const n in w) w[n] = 0; w.escape = 1; }
      if (want !== 'escape') st.esc = false;
      // cross-fade weights toward the wanted clip
      const k = Math.min(1, dt * (want === 'escape' ? 30 : 6));
      let sum = 0; for (const n in act) { w[n] += ((n === want ? 1 : 0) - w[n]) * k; sum += w[n]; }
      for (const n in act) act[n].setEffectiveWeight(w[n] / Math.max(sum, 1e-3));
      // playback speeds: feet keep pace with the ground, turns with the yaw rate
      const scale = L / sp.len;
      if (act.walk) act.walk.setEffectiveTimeScale(clamp(st.v / (stride * scale), .3, 5));
      const tr = clamp(Math.abs(st.yr) / turnRate, .4, 3); if (act.turn_L) act.turn_L.setEffectiveTimeScale(tr); if (act.turn_R) act.turn_R.setEffectiveTimeScale(tr);
      if (act.swim) act.swim.setEffectiveTimeScale(1.15);
      mixer.update(dt);
    },
    dispose() { mixer.stopAllAction(); mixer.uncacheRoot(model); }
  };
  return outer;
});

/** Rigged body: clone the asset, blend idle/swim/burst by speed, then layer motion driven by behaviour on top:
    the body bends into turns, the tail beats in bursts and rests in glides, fins trail, and the mouth breathes. */
Registry.body('gltf', function (sp) {
  const A = Assets.gltf[sp.asset], model = THREE.SkeletonUtils.clone(A.scene), outer = new THREE.Group();
  model.scale.setScalar(sp.len * (sp.assetScale || 1)); outer.add(model); outer.rotation.order = 'YZX';
  const mixer = new THREE.AnimationMixer(model), act = {};
  for (const clip of A.clips) { const a = mixer.clipAction(clip); a.play(); a.time = rnd(clip.duration); a.setEffectiveWeight(0); act[clip.name] = a; }
  const bone = n => model.getObjectByName(n);
  const B = { chain: ['spine1', 'spine2', 'spine3', 'spine4', 'peduncle', 'tail'].map(bone), head: bone('head'), jaw: bone('jaw'), lip: bone('lip_up'),
    opL: bone('operc_L'), opR: bone('operc_R'), dors: [bone('dorsal1'), bone('dorsal2')], anal: [bone('anal1'), bone('anal2')],
    pelv: ['pelv_L1', 'pelv_L2', 'pelv_L3', 'pelv_R1', 'pelv_R2', 'pelv_R3'].map(bone), pect: [bone('pect_L'), bone('pect_R')] };
  const BEND = [.022, .036, .044, .044, .036, .028];                      // share of the turn each spine joint takes (head stays steady)
  const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion();
  // Turn axes are given in model space; each bone gets them in its own frame, so rigs with any bone orientation
  // (hand-built or Blender's Y-along-the-bone) bend the same way.
  model.updateMatrixWorld(true);
  const mInv = new THREE.Quaternion(), bq = new THREE.Quaternion(), axes = new Map();
  model.getWorldQuaternion(mInv); mInv.invert();
  const axisIn = (b, axis) => {
    let m = axes.get(b); if (!m) axes.set(b, m = new Map());
    let v = m.get(axis); if (!v) { b.getWorldQuaternion(bq); bq.premultiply(mInv).invert(); m.set(axis, v = axis.clone().applyQuaternion(bq).normalize()); }
    return v;
  };
  const add = (b, axis, a) => { if (b && a) b.quaternion.multiply(q.setFromAxisAngle(axisIn(b, axis), a)); };
  // Every bone this layer touches is put back to its rest pose before the mixer runs, so bones without clip tracks
  // don't accumulate rotation, and the layer always adds on top of whatever the clips did.
  const driven = [...B.chain, B.head, B.jaw, B.lip, B.opL, B.opR, ...B.dors, ...B.anal, ...B.pelv, ...B.pect].filter(Boolean);
  const rest = driven.map(b => [b, b.quaternion.clone(), b.position.clone()]);
  const unit = 1 / (sp.assetScale || 1);
  // Hero fins: fin_<fin>_<ray>_<seg> chains. Segment 1 is keyed by the clips; segments >= 2 are owned by a
  // spring/damper with drag (per-fin k, c, drag, thetaMax), driven by each segment midpoint's velocity in its own frame.
  const FINPHYS = Object.assign({ caudal: [22, 3, 2.6, .45], dorsal: [30, 3.4, 2.2, .42], anal: [28, 3.4, 2.4, .42], pelv: [40, 4, 1.8, .4], pect: [90, 6, 1, .3], beard: [70, 5, 1.2, .35] }, sp.finPhys || {});
  const segs = [];
  model.traverse(o => {
    const m = /^fin_([a-zA-Z]+)_(\d+)_(\d+)$/.exec(o.name || ''); if (!m || +m[3] < 2) return;
    const next = model.getObjectByName(`fin_${m[1]}_${m[2]}_${+m[3] + 1}`), p = FINPHYS[m[1]] || FINPHYS[m[1].replace(/[LR]$/, '')] || FINPHYS.dorsal;
    segs.push({ b: o, seg: +m[3], len: (next ? next.position.length() : o.position.length()) || 1e-3, rest: o.quaternion.clone(), p, tx: 0, tz: 0, vx: 0, vz: 0, prev: new THREE.Vector3(), has: false });
  });
  segs.sort((a, b) => a.seg - b.seg);                     // parents before children
  const physOn = !SAFE && segs.length > 0;
  const X = new THREE.Vector3(1, 0, 0), _m = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Vector3(), qx = new THREE.Quaternion(), qz = new THREE.Quaternion();
  const finStep = dt => {
    if (dt <= 0) return;
    const reset = dt > .1; dt = Math.min(dt, 1 / 20);     // after a stall, start fresh instead of whipping the fins
    outer.updateMatrixWorld(true);
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (const s of segs) {
      const e = s.b.matrixWorld.elements;
      _m.set(0, s.len * .5, 0).applyMatrix4(s.b.matrixWorld);
      if (!s.has || reset) { s.prev.copy(_m); s.has = true; continue; }
      _v.subVectors(_m, s.prev).divideScalar(dt); s.prev.copy(_m);
      const sY = Math.hypot(e[4], e[5], e[6]), lenW = s.len * sY;            // world length: velocity / length is scale-free
      _c.set(e[0], e[1], e[2]).normalize(); const vX = _v.dot(_c);
      _c.set(e[8], e[9], e[10]).normalize(); const vZ = _v.dot(_c);
      const [k, c, drag, tmax] = s.p, fx = drag * vZ / lenW, fz = drag * vX / lenW;
      for (let i = 0; i < n; i++) {
        s.vx += (-k * s.tx - c * s.vx - fx) * h; s.vz += (-k * s.tz - c * s.vz + fz) * h;
        s.tx += s.vx * h; s.tz += s.vz * h;
        if (Math.abs(s.tx) > tmax) { s.tx = Math.sign(s.tx) * tmax; s.vx *= -.2; }
        if (Math.abs(s.tz) > tmax) { s.tz = Math.sign(s.tz) * tmax; s.vz *= -.2; }
      }
      s.b.quaternion.copy(s.rest).multiply(qx.setFromAxisAngle(X, s.tx)).multiply(qz.setFromAxisAngle(Z, s.tz));
      s.b.updateMatrixWorld(true);
    }
  };
  const hero = !!sp.hero;
  const addX = (b, a) => { if (b && a) b.quaternion.multiply(q.setFromAxisAngle(X, a)); };   // hero rig: rotations about the bone's own X                       // model units per body length
  const fwd = new THREE.Vector3(1, 0, 0), lipOff = new THREE.Vector3(), lipDir = B.lip ? (() => {
    const pq = new THREE.Quaternion(); B.lip.parent.getWorldQuaternion(pq); pq.premultiply(mInv).invert(); return fwd.clone().applyQuaternion(pq).normalize();
  })() : null;
  const ownBreath = A.clips.some(c => c.tracks.some(t => t.name.startsWith('jaw.')));   // clips already breathe: the layer only adds feeding
  const st = { idle: 1, swim: 0, burst: 0, yaw: null, turn: 0, gait: rnd(.9, 1.1), breathF: rnd(.9, 1.35), breathP: rnd(TAU), t: rnd(10), full: 0, snap: 0, thrust: 1, flare: 0, breathe: 0, rest: 0, gulping: false };
  outer.userData.anim = { uPhase: { value: 0 }, uAmp: { value: 0 }, uLen: { value: sp.len }, uFin: { value: 1 } };
  outer.userData.rig = {
    mixer,
    update(dt, e) {
      st.t += dt; const L = e.len || 1, rel = (e.speed || 0) / L;
      // turn rate, smoothed: drives the body bend
      if (st.yaw === null) st.yaw = e.yaw;
      const yr = dt > 0 ? wrapPi(e.yaw - st.yaw) / dt : 0; st.yaw = e.yaw;
      st.turn += (clamp(yr, -2.2, 2.2) - st.turn) * Math.min(1, dt * 4);
      st.thrust += ((e.thrust === undefined ? 1 : e.thrust) - st.thrust) * Math.min(1, dt * 3);
      // clip weights from speed; tail beat rate from thrust, so glides really glide
      const tIdle = clamp(1 - rel / .5, 0, 1), tBurst = clamp((rel - 1.5) / 1.1, 0, 1), tSwim = Math.max(0, 1 - tIdle - tBurst), k = Math.min(1, dt * 2.5);
      st.idle += (tIdle - st.idle) * k; st.swim += (tSwim - st.swim) * k; st.burst += (tBurst - st.burst) * k;
      const beat = clamp(.35 + .75 * st.thrust, .25, 1.5);
      // hero behaviour clips: flare (display), breathe (gulp at the surface, played once), rest (fins droop)
      st.flare += ((e.flaring > 0 ? 1 : 0) - st.flare) * Math.min(1, dt * 3);
      st.rest += ((e.resting && !(e.flaring > 0) ? 1 : 0) - st.rest) * Math.min(1, dt * .8);
      if (e.gulp > 0 && !st.gulping && act.breathe) { act.breathe.reset(); act.breathe.setLoop(THREE.LoopOnce, 1); act.breathe.clampWhenFinished = true; act.breathe.play(); }
      st.gulping = e.gulp > 0;
      st.breathe += ((st.gulping ? 1 : 0) - st.breathe) * Math.min(1, dt * 5);
      const layer = Math.min(1, st.flare + st.breathe + st.rest), base = 1 - layer;
      if (act.flare) act.flare.setEffectiveWeight(st.flare);
      if (act.breathe) act.breathe.setEffectiveWeight(st.breathe);
      if (act.rest) act.rest.setEffectiveWeight(Math.max(0, layer - st.flare - st.breathe));
      if (act.idle) act.idle.setEffectiveWeight(st.idle * base);
      if (act.swim) { act.swim.setEffectiveWeight(st.swim * base); act.swim.setEffectiveTimeScale(clamp(.45 + rel * .6, .45, 1.8) * beat * st.gait); }
      if (act.burst) { act.burst.setEffectiveWeight(st.burst * base); act.burst.setEffectiveTimeScale(clamp(.9 + (rel - 1.5) * .3, .9, 1.5) * st.gait); }
      for (const [b, q0, p0] of rest) { b.quaternion.copy(q0); b.position.copy(p0); }
      mixer.update(dt);
      // body bends into the turn (C-shape toward the inside), fins and filaments trail
      const bend = -st.turn;
      B.chain.forEach((b, i) => add(b, Y, bend * BEND[i]));
      add(B.head, Y, bend * .03);
      B.dors.forEach((b, i) => add(b, Y, bend * (.12 + .1 * i))); B.anal.forEach((b, i) => add(b, Y, bend * (.12 + .1 * i)));
      B.pelv.forEach((b, i) => add(b, Y, bend * (.08 + .06 * (i % 3))));
      B.pect.forEach((b, i) => add(b, Y, (i ? 1 : -1) * clamp(Math.abs(st.turn) * .25, 0, .35)));   // brake/steer with the pectorals
      // mouth: steady breathing, gill covers flare just after each gulp; opens on approach to food, snaps when eating
      if ((e.full || 0) > st.full + .3) st.snap = .32;
      st.full = e.full || 0; st.snap = Math.max(0, st.snap - dt);
      const ph = TAU * st.breathF * st.t + st.breathP, breathe = .5 - .5 * Math.cos(ph), gill = .5 - .5 * Math.cos(ph - 1.3);
      const reach = e.seekD < 5 * L ? clamp(1 - e.seekD / (5 * L), 0, 1) : 0;
      const snap = st.snap > 0 ? Math.sin(Math.PI * (1 - st.snap / .32)) : 0;
      // a gentle rhythmic gape at rest, wider as it closes in on food, a quick wide snap when it eats;
      // the upper lip pushes forward as the jaw drops (angelfish protrude their mouths to feed)
      const br = ownBreath ? 0 : hero ? .3 : 1;
      if (hero) {                                 // betta: jaw opens about its own -X, gill covers flare about +X (both sides)
        const g = e.gulp > 0 ? Math.max(0, Math.sin(Math.PI * clamp(1 - e.gulp / 2, 0, 1))) : 0;
        addX(B.jaw, -clamp(.12 * breathe * br + .35 * reach + .45 * snap + .12 * st.flare + .35 * g, 0, .5));
        const opH = clamp(.085 * gill * br + .08 * snap + .38 * st.flare + .12 * g, 0, .4);
        addX(B.opL, opH); addX(B.opR, opH);
        if (physOn) finStep(dt);
        return;
      }
      const open = clamp(.12 * breathe * br + .35 * reach + .45 * snap, 0, .5);
      add(B.jaw, Z, -open);
      if (B.lip) { lipOff.copy(lipDir).multiplyScalar((.004 * breathe * br + .012 * reach + .018 * snap) * unit); B.lip.position.add(lipOff); add(B.lip, Z, .03 * breathe * br + .08 * reach + .12 * snap); }
      const op = .085 * gill * br + .08 * snap;
      add(B.opL, Y, op); add(B.opR, Y, -op);
      if (physOn) finStep(dt);
    },
    dispose() { mixer.stopAllAction(); mixer.uncacheRoot(model); }
  };
  return outer;
});

