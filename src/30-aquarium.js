/* =====================================================================
   ENCLOSURE: AQUARIUM — glass box, water, light, décor kit, food and the
   per-frame simulation. It doubles as the `ctx` that behaviours talk to.
   A future Terrarium class implements the same small surface:
     frame, bounds, surfaceY, inSolid, group, school, anchor, food,
     setCount, feed, update, onCamera, dispose
   ===================================================================== */
const PLANT = {
  vallis:  { n: [13, 19], len: [.55, 1.02], rel: true, wid: .42, tilt: [.02, .24], curl: [.1, .55], prof: 0, c0: '#1d4f1c', c1: '#5fa838', segs: 16, jit: 1.6, sway: 1, tw: [1.5, 6] },
  sword:   { n: [11, 16], len: [13, 24], wid: 2.3, tilt: [.1, .85], curl: [.3, 1.0], prof: 3, c0: '#1b4f20', c1: '#4f9632', segs: 14, jit: .5, sway: .7, ruf: .12, tw: [-.5, .5] },
  crypt:   { n: [9, 14], len: [6, 11], wid: 1.3, tilt: [.3, 1.0], curl: [.4, 1.1], prof: 3, c0: '#3a421c', c1: '#6f7a36', segs: 10, jit: .6, sway: .6, ruf: .22, tw: [-.6, .6] },
  anubias: { n: [6, 9], len: [5, 9], wid: 1.9, tilt: [.5, 1.2], curl: [.2, .7], prof: 3, c0: '#0e3517', c1: '#27622b', segs: 10, jit: .5, sway: .35, ruf: .08, tw: [-.4, .4] },
  carpet:  { n: [6, 9], len: [1.2, 2.8], wid: .17, tilt: [0, .7], curl: [0, .6], prof: 0, c0: '#2a7020', c1: '#7cc84a', segs: 3, jit: 1.0, sway: .8, noShadow: true },
  fern:    { n: [10, 15], len: [8, 16], wid: 1.05, tilt: [.25, 1.0], curl: [.2, .8], prof: 1, c0: '#143f19', c1: '#3a7c30', segs: 12, jit: .6, sway: .6, ruf: .3, tw: [-.8, .8] },
  stem:    { stem: true, len: [14, 28], gap: 1.5, leafLen: 2.4, leafWid: .7, c0: '#2a702a', c1: '#86c446' },
  kelp:    { n: [3, 5], len: [.65, 1.05], rel: true, wid: 2.3, tilt: [.02, .2], curl: [.1, .45], prof: 2, c0: '#3a3510', c1: '#8f7d24', segs: 20, jit: 1.5, sway: 1.3, ruf: .28, tw: [.5, 2.5] },
  wrack:   { n: [8, 12], len: [7, 15], wid: .9, tilt: [.2, .9], curl: [.2, .8], prof: 2, c0: '#39330f', c1: '#77692a', segs: 10, jit: 1, sway: .9, ruf: .2, tw: [-1.5, 1.5] },
  lettuce: { n: [6, 9], len: [3, 6], wid: 2.2, tilt: [.1, 1.0], curl: [.2, .9], prof: 1, c0: '#3f8a2a', c1: '#a6e05a', segs: 8, jit: .8, sway: 1.2, ruf: .4, tw: [-1, 1] },
  macro:   { n: [12, 18], len: [4, 8], wid: .45, tilt: [.1, 1.1], curl: [-.3, .8], prof: 2, c0: '#5a1220', c1: '#c23a4a', segs: 7, jit: .8, sway: 1, tw: [-2, 2] },
  zoa:     { n: [3, 5], len: [.8, 1.6], wid: .5, tilt: [0, .5], curl: [0, .3], prof: 1, c0: '#1f6a3a', c1: '#ff8a2a', segs: 3, jit: .8, sway: .5, noShadow: true, plain: true }
};

class Aquarium {
  constructor(app, hab) {
    this.app = app; this.hab = hab; this.root = new THREE.Group(); app.scene.add(this.root);
    const [W, H, D] = hab.dims; this.W = W; this.H = H; this.D = D; this.top = H - 3; this.R = RNG(hashStr(hab.id));
    this.frame = { w: W, h: H, d: D, cy: H / 2 };
    this.solids = []; this.anchors = {}; this.entities = []; this.groups = {}; this.schools = {}; this.mats = {}; this.bubblers = [];
    const s = hab.substrate;
    const seed = hashStr(hab.id) % 50, rip = s.type === 'sand' ? (s.ripple === undefined ? .28 : s.ripple) : 0;
    this.groundY = (x, z) => s.depth * (.75 + (.5 - z / D) * s.slope) + (fbm(x * .045 + 7, z * .045 + 3, seed, 3) - .47) * s.rough * s.depth
      + (rip ? (Math.sin(x * .8 + z * .3 + fbm(x * .04, z * .04, seed + 9, 2) * 9) * .5 + .5) * rip : 0);
    this.bounds = { x0: -W / 2 + 1, x1: W / 2 - 1, z0: -D / 2 + 1, z1: D / 2 - 1, top: this.top, yLo: s.depth * (1 + s.slope * .5) + 2, yHi: this.top - 2 };
    this.food = {
      list: [],
      nearest: (x, y, z, bottom) => {
        let best = null, bd = 1e9;
        for (const f of this.food.list) {
          if (f.dead || f.age < f.notice) continue;
          if (bottom ? !(f.landed || f.y < this.bounds.yLo + 5) : f.landed) continue;
          const d = (f.x - x) * (f.x - x) + (f.y - y) * (f.y - y) + (f.z - z) * (f.z - z); if (d < bd) { bd = d; best = f; }
        }
        return best;
      },
      eat: f => { f.dead = true; Sound.eat(f, this.top); }
    };
    this.buildLight(); this.buildTextures(); this.buildShell(); this.buildSubstrate();
    hab.decor(this, W, H, D);
    this.bakeAO();
    this.buildWater(); this.buildParticles(); this.buildFood();
  }

  /* ---------- context API used by behaviours ---------- */
  group(id) { return this.groups[id] || (this.groups[id] = []); }
  school(sp) { return this.schools[sp.id] || (this.schools[sp.id] = new School(this, sp)); }
  anchor(name) { const a = this.anchors[name]; return a && a.length ? a[Math.floor(Math.random() * a.length)] : null; }
  surfaceY(x, z) {
    let y = this.groundY(x, z);
    for (const s of this.solids) { if (!s.perch) continue; const dx = (x - s.x) / s.rx, dz = (z - s.z) / s.rz, q = dx * dx + dz * dz; if (q < 1) { const t = s.y + s.ry * Math.sqrt(1 - q); if (t > y) y = t; } }
    return y;
  }
  inSolid(x, y, z, pad) {
    for (const s of this.solids) { const qx = (x - s.x) / (s.rx + pad), qy = (y - s.y) / (s.ry + pad), qz = (z - s.z) / (s.rz + pad); if (qx * qx + qy * qy + qz * qz < 1) return true; }
    return false;
  }

  /* ---------- construction ---------- */
  fx(o) { o.layers.set(1); return o; }   // see-through: drawn, but kept out of the depth-of-field pass
  add(mesh, cast = true, receive = true) { mesh.castShadow = cast; mesh.receiveShadow = receive; this.root.add(mesh); return mesh; }
  mat(key, make) { return this.mats[key] || (this.mats[key] = make()); }

  buildLight() {
    const { W, H, D } = this, w = this.hab.water, scene = this.app.scene;
    scene.background = C('#050608'); scene.fog = new THREE.Fog(C(w.fog).multiplyScalar(1.6), 100, 100 + w.vis * .7);
    this.root.add(new THREE.HemisphereLight(C(w.light), C(w.fog), .3 * Math.PI));   // x PI: r155+ physically based light units
    // Overhead lamp. Full mode: a spot light carrying an animated caustic cookie (SpotLight.map), so caustics are
    // shadowed by rocks, wood and leaves like real ones. Safe mode: the old directional light with caustics in the materials.
    const sunPos = new THREE.Vector3(W * .06, H + 70, D * .35); U.uSun.value.copy(sunPos).normalize();
    let sun;
    if (!SAFE) {
      const reach = Math.hypot(W * .56 + Math.abs(sunPos.x), D * .56 + Math.abs(sunPos.z));     // farthest tank corner, horizontally
      const ang = Math.min(1.25, Math.atan2(reach, sunPos.y) * 1.12);
      sun = new THREE.SpotLight(C(w.light), (w.sun || 1.25) * Math.PI, 0, ang, .12, 0);         // no distance falloff: behaves like the old sun
      this.cookie = this.buildCookie(sunPos.y * Math.tan(ang), w);
      sun.map = this.cookie.rt.texture;
      sun.shadow.camera.near = 20; sun.shadow.camera.far = sunPos.y + 40;
    } else {
      sun = new THREE.DirectionalLight(C(w.light), (w.sun || 1.25) * Math.PI);
      const sc = sun.shadow.camera; sc.left = -W * .56; sc.right = W * .56; sc.top = D * .7; sc.bottom = -D * .7; sc.near = 10; sc.far = H + 90; sc.updateProjectionMatrix();
    }
    sun.position.copy(sunPos); sun.target.position.set(0, 0, 0); this.root.add(sun, sun.target); this.sun = sun;
    sun.castShadow = true; sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
    sun.shadow.bias = -.0006; sun.shadow.normalBias = .35; sun.shadow.radius = 3;   // light scattered in water softens shadows
    if (w.rim) {                                                    // back light from behind and above: rims fins and body edges in dark tanks
      const rim = new THREE.DirectionalLight(C(w.rimColor || w.light), w.rim * Math.PI);
      rim.position.set(-W * .25, H * .9, -D * 2.2); rim.target.position.set(0, H * .1, 0); this.root.add(rim, rim.target);
    }
    // with the cookie the lamp itself carries the caustics
    U.uCaustic.value.copy(C(w.light)).multiplyScalar(this.cookie ? 0 : w.caustic * 1.5); U.uWaterTop.value = this.top; U.uTank.value.set(this.W / 2 - .35, this.D / 2 - .35); U.uLight.value.copy(C(w.light));
    const ab = w.absorb || [.0045, .0018, .0032]; U.uAbsorb.value.set(ab[0], ab[1], ab[2]);
    U.uScatter.value.copy(C(w.fog)).multiplyScalar(1.6); U.uScatK.value = (w.scatter || 1.3) / (w.vis * .7);   // haze matches the old fog's colour and reach
    // image-based light: bright surface above, dim substrate below — gives scales their sheen
    const es = new THREE.Scene(), g = new THREE.SphereGeometry(50, 24, 16), p = g.attributes.position, col = [], e = w.env.map(rgb);
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 50, c = t > 0 ? mix3(e[1], e[0], Math.pow(t, .6)) : mix3(e[1], e[2], Math.pow(-t, .5)), k = t > .5 ? 2.2 : 1; col.push(c[0] * k, c[1] * k, c[2] * k); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    es.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const pm = new THREE.PMREMGenerator(this.app.renderer); this.envRT = pm.fromScene(es, .02); scene.environment = this.envRT.texture;
    // the glass is outside the water: it reflects the room, not the tank's own light
    if (THREE.RoomEnvironment) { const room = new THREE.RoomEnvironment(); this.roomRT = pm.fromScene(room, .04); room.dispose && room.dispose(); }
    pm.dispose(); g.dispose();
  }

  /** Caustic cookie: the same two interfering caustic layers the materials used, rendered each frame into a small HDR
   *  texture that the lamp projects. radius: half-width of the cone at the floor (cm), so the pattern keeps its world scale. */
  buildCookie(radius, w) {
    const rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const k = w.caustic * 1.5 / (w.sun || 1.25);                           // caustic strength relative to the lamp, as before
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: U.uTime, uR: { value: radius }, uK: { value: k } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform float uTime; uniform float uR; uniform float uK; varying vec2 vUv;${GLSL_CAUSTIC}
        void main(){
          vec2 p = (vUv - 0.5)*2.0*uR;
          float c = sqrt(vvCaustic(p*0.032, uTime*0.55)*vvCaustic(p.yx*0.047 + 3.7, uTime*0.43))*1.25;
          gl_FragColor = vec4(vec3(0.86 + uK*c*2.6), 1.0); }`,   // averages ~1.0: the lamp keeps its old brightness, caustic lines peak ~2.4x
      depthTest: false, depthWrite: false
    });
    const scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
    return { rt, scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mat };
  }

  buildTextures() {
    const s = this.hab.substrate, r = this.hab.rock || { base: '#5e5c58', pal: ['#77736c', '#4a4844', '#8a857c'] }, W = this.W;
    const sub = s.type === 'gravel' ? speckleTex(512, s.base, [[900, 7, 13, s.pal, 1, 'blob'], [800, 4, 8, s.pal, 1, 'blob']], 11)
      : s.type === 'soil' ? speckleTex(256, s.base, [[2200, 2, 4.5, s.pal, 1, 'blob']], 12)
        : speckleTex(256, s.base, [[60, 20, 50, s.pal, .12, 'blob'], [7000, .4, 1.2, s.pal, .9], [260, .8, 2.2, s.pal.concat(['#7a6a58']), .7, 'blob']], 13);
    this.tex = {
      sub: canvasTex(sub, W / (s.type === 'gravel' ? 26 : 12), this.D / (s.type === 'gravel' ? 26 : 12)),
      rock: canvasTex(speckleTex(256, r.base, [[50, 14, 40, r.pal, .25], [1600, .5, 1.7, r.pal, .7], [26, .8, 1.6, ['#000000'], .22, 'streak']], 21), 3, 2),
      bark: canvasTex(speckleTex(256, '#5a3c26', [[260, 1, 2.4, ['#3a2416', '#7a5636', '#2a1a10'], .6, 'streak'], [400, .5, 1.5, ['#8a6a48', '#2a1a10'], .5]], 22), 2, 3),
      leafBroad: canvasTex(this.leafTex(true)), leafStrap: canvasTex(this.leafTex(false)),
      polyp: canvasTex(speckleTex(128, '#d8d8d8', [[500, 1.2, 2.4, ['#ffffff', '#8a8a8a', '#b0b0b0'], .9, 'blob']], 24), 3, 6),
      moss: canvasTex(speckleTex(128, '#1f5a1e', [[900, .8, 2.2, ['#2f7a26', '#184a18', '#4c9a34'], .9]], 23), 3, 2)
    };
  }

  /** Leaf surface: mottled tissue, a pale midrib, side veins (broad leaves) or parallel veins (grasses), blemishes. Tinted by vertex colour. */
  leafTex(broad) {
    const w = 64, h = 256, cv = mkCanvas(w, h), g = cv.getContext('2d'), R = RNG(broad ? 31 : 32);
    g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = R() < .5 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.1)'; g.beginPath(); g.ellipse(R() * w, R() * h, 2 + R() * 7, 3 + R() * 14, 0, 0, TAU); g.fill(); }
    const eg = g.createLinearGradient(0, 0, w, 0); eg.addColorStop(0, 'rgba(0,0,0,.3)'); eg.addColorStop(.22, 'rgba(0,0,0,0)'); eg.addColorStop(.78, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,.3)');
    g.fillStyle = eg; g.fillRect(0, 0, w, h);
    if (broad) {
      for (let y = 4; y < h; y += 11) for (const sd of [-1, 1]) {
        g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + sd * w * .25, y - 9, w / 2 + sd * w * .5, y - 24); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 1; g.beginPath(); g.moveTo(w / 2, y + 1.5); g.quadraticCurveTo(w / 2 + sd * w * .25, y - 7.5, w / 2 + sd * w * .5, y - 22.5); g.stroke();
      }
    } else for (let x = 5; x < w; x += 7) { g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + R() * 2, 0); g.lineTo(x + R() * 2, h); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,220,.55)'; g.lineWidth = broad ? 3 : 2; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(70,50,10,${.12 + R() * .2})`; g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 3, 0, TAU); g.fill(); }   // algae and age spots
    return cv;
  }

  buildShell() {
    const { W, H, D } = this, w = this.hab.water, t = .9;
    const box = (sx, sy, sz, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); this.root.add(b); return b; };
    const dark = new THREE.MeshStandardMaterial({ color: C('#0e1012'), roughness: .5, metalness: .25, fog: false });
    box(W + 8, 120, D + 8, 0, -60 - t, 0, dark);                      // cabinet
    box(W * .92, 2.2, D * .5, 0, H + 16, 0, dark);                    // light unit
    box(W * .86, .3, D * .36, 0, H + 14.8, 0, new THREE.MeshBasicMaterial({ color: C(w.light), fog: false }));
    const wc = mkCanvas(256, 256), wg = wc.getContext('2d'), gr = wg.createRadialGradient(128, 118, 8, 128, 128, 128);
    gr.addColorStop(0, rgba(w.light, .38)); gr.addColorStop(.35, rgba(w.fog, .5)); gr.addColorStop(1, 'rgba(4,5,6,1)');
    wg.fillStyle = '#040506'; wg.fillRect(0, 0, 256, 256); wg.fillStyle = gr; wg.fillRect(0, 0, 256, 256);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(W * 7, H * 9), new THREE.MeshBasicMaterial({ map: canvasTex(wc), fog: false }));
    wall.position.set(0, H * .6, -D / 2 - 45); this.root.add(wall);
    const bc = mkCanvas(8, 128), bg = bc.getContext('2d'), bgr = bg.createLinearGradient(0, 0, 0, 128);
    bgr.addColorStop(0, w.back[0]); bgr.addColorStop(1, w.back[1]); bg.fillStyle = bgr; bg.fillRect(0, 0, 8, 128);
    const glow = bg.createLinearGradient(0, 0, 0, 128); glow.addColorStop(0, rgba(w.light, .2)); glow.addColorStop(.25, rgba(w.fog, .55)); glow.addColorStop(1, rgba(w.fog, 0)); bg.fillStyle = glow; bg.fillRect(0, 0, 8, 128);   // light scattered in the water column
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: canvasTex(bc) }));
    back.position.set(0, H / 2, -D / 2 + .05); this.root.add(back);
    box(W + t, t, D + t, 0, -t / 2, 0, dark);
    // r186 blends transparency in linear light (r128 blended after tone mapping), which makes thin, faint layers look far milkier;
    // the glass opacity is lowered to match the old look, and drawn in one pass as before (r150+ draws double-sided transparency twice).
    // Thin glass (no transmission pass): a faint tint plus Fresnel reflections of the room. Reflections are not scaled by
    // opacity, as a real pane reflects by angle (4% face-on, far more at grazing angles) however clear it is. Premultiplied
    // output: rgb = tint*alpha + reflection, blended ONE / ONE_MINUS_SRC_ALPHA.
    const glass = o => {
      const m = new THREE.MeshPhysicalMaterial({ color: C('#bfe6dc'), transparent: true, opacity: o * .28, roughness: .03, metalness: 0, ior: 1.5, specularIntensity: 1,
        depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true, premultipliedAlpha: true,
        envMap: this.roomRT ? this.roomRT.texture : null, envMapIntensity: this.roomRT ? .07 : .12 });   // a dim room: faint reflections, mostly at grazing angles
      m.onBeforeCompile = sh => {
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <opaque_fragment>', `vec3 vvSpec = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
            vec3 vvDiff = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
            gl_FragColor = vec4(vvDiff*diffuseColor.a + vvSpec, diffuseColor.a);`)
          .replace('#include <premultiplied_alpha_fragment>', '');
      };
      m.customProgramCacheKey = () => 'vvGlass';
      return m;
    };
    for (const sx of [-1, 1]) { const g = new THREE.Mesh(new THREE.PlaneGeometry(D, H), glass(.12)); g.rotation.y = Math.PI / 2; g.position.set(sx * W / 2, H / 2, 0); g.renderOrder = 5; this.root.add(this.fx(g)); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W, H), glass(.045)); front.position.set(0, H / 2, D / 2); front.renderOrder = 6; this.root.add(this.fx(front));
    // glass edges: dark teal like real float glass seen edge-on; the bright line comes from reflections, not the base colour
    const edge = new THREE.MeshStandardMaterial({ color: C('#1c3a33'), transparent: true, opacity: .55, roughness: .08, metalness: 0, envMapIntensity: 1.2, fog: false });
    // edges stay out of the effects layer so the depth pass sees them at their real distance and depth of field keeps them sharp
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(t, H, t, sx * W / 2, H / 2, sz * D / 2, edge);
    for (const sz of [-1, 1]) box(W, t * .45, t, 0, H, sz * D / 2, edge);
    for (const sx of [-1, 1]) box(t, t * .45, D, sx * W / 2, H, 0, edge);
    const line = new THREE.MeshBasicMaterial({ color: C('#e8fff8'), transparent: true, opacity: .12, fog: false });   // waterline (linear blending: lower than r128's .4)
    this.fx(box(W - t, .18, .12, 0, this.top, D / 2 - .1, line));
  }

  buildSubstrate() {
    const { W, D } = this, nx = 96, nz = 46, gb = new GB(), gy = this.groundY, ts = 12, ids = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -W / 2 + W * i / nx, z = -D / 2 + D * j / nz; ids.push(gb.v(x, gy(x, z), z, i / nx, j / nz, 1, 1, 1)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; gb.quad(ids[a], ids[a + nx + 1], ids[a + nx + 2], ids[a + 1]); }
    const skirt = (n, f) => { let prev = null; for (let i = 0; i <= n; i++) { const p = f(i / n), y = gy(p[0], p[1]), A = gb.v(p[0], y, p[1], i / n, y / ts / 4, .8, .8, .8), B = gb.v(p[0], 0, p[1], i / n, 0, .55, .55, .55); if (prev) gb.quad(prev[0], prev[1], B, A); prev = [A, B]; } };
    skirt(nx, u => [-W / 2 + W * u, D / 2 - .02]); skirt(nz, u => [-W / 2 + .02, -D / 2 + D * u]); skirt(nz, u => [W / 2 - .02, -D / 2 + D * u]);
    const s = this.hab.substrate;
    const m = patchMaterial(new THREE.MeshStandardMaterial({ map: this.tex.sub, bumpMap: this.tex.sub, bumpScale: s.type === 'sand' ? .16 : .35, vertexColors: true, roughness: .95, metalness: 0, side: THREE.DoubleSide }));
    this.subGeo = gb.build(); this.add(new THREE.Mesh(this.subGeo, m), false, true);
  }

  /** Contact shadows: darken the substrate under and around rock, wood and coral, and along the back and side glass. */
  bakeAO() {
    const P = this.subGeo.attributes.position, Cc = this.subGeo.attributes.color, W = this.W, D = this.D;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let ao = 1;
      for (const s of this.solids) {
        const dx = (x - s.x) / s.rx, dz = (z - s.z) / s.rz, q = Math.hypot(dx, dz); if (q > 2) continue;
        const lift = (s.y - s.ry) - y, hf = 1 - smooth(0, s.ry * 2 + 4, lift);
        ao *= 1 - (1 - smooth(.55, 1.9, q)) * .55 * hf;
      }
      ao *= .8 + .2 * smooth(0, 7, Math.min(x + W / 2, W / 2 - x, z + D / 2));
      Cc.setXYZ(i, Cc.getX(i) * ao, Cc.getY(i) * ao, Cc.getZ(i) * ao);
    }
    Cc.needsUpdate = true;
  }

  buildWater() {
    const { W, H, D } = this, w = this.hab.water;
    // Surface: from below it is a rippling mirror with a bright window overhead; from above, clear with lamp glints.
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(W - .2, D - .2), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: false,
      uniforms: { uTime: U.uTime, uA: { value: C(w.fog) }, uB: { value: C(w.light) } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 p = modelMatrix*vec4(position,1.0); vW = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
      fragmentShader: `uniform float uTime; uniform vec3 uA; uniform vec3 uB; varying vec3 vW;
        float n(vec2 p){ return sin(p.x*1.1+uTime*.9)*sin(p.y*1.3-uTime*.7) + .5*sin(p.x*2.3-uTime*1.3+p.y*1.9) + .25*sin(p.x*4.1+p.y*3.7+uTime*1.9); }
        void main(){
          vec2 p = vW.xz*0.16; float e = .1; float h = n(p);
          vec3 N = normalize(vec3(-(n(p+vec2(e,0.))-h)/e*.3, 1.0, -(n(p+vec2(0.,e))-h)/e*.3));
          vec3 V = normalize(cameraPosition - vW);
          float below = step(V.y, 0.0);
          // from above: clear water with a Fresnel sheen and lamp glints
          float fr = pow(1.0 - clamp(dot(N, V), 0., 1.), 3.0);
          vec3 R = reflect(-V, N); float spec = pow(clamp(R.y, 0., 1.), 60.0);
          vec3 over = uA*1.2 + uB*(fr*.3 + spec*1.3);
          // from below: Snell's window. Rays steeper than the critical angle (48.6 deg) refract out to the room and lamp;
          // shallower rays are totally internally reflected, mirroring the tank's own water and plants.
          vec3 I = -V;                                             // viewing ray, travelling up to the surface
          vec3 T = refract(I, -N, 1.333);
          float cosI = clamp(dot(I, N), 0.0, 1.0);
          float edge = clamp(1.0 - 1.777*(1.0 - cosI*cosI), 0.0, 1.0);   // 1 straight up, 0 at the critical angle
          float trans = step(1e-4, dot(T, T)) * pow(edge, .35);          // Fresnel transmission, gone past the critical angle
          vec3 room = mix(vec3(.05, .055, .06), uB*1.15, pow(clamp(T.y, 0., 1.), 5.0));
          vec3 mirror = (uA*2.6 + uB*.05) * (0.75 + 0.5*clamp(N.x*.9 + N.z*.6 + .5, 0., 1.));
          vec3 under = mix(mirror, room, trans) + uB*.35*pow(1.0 - edge, 10.0)*step(1e-4, dot(T, T));   // bright rim at the window edge
          vec3 c = mix(over, under, below);
          float a = mix(.22 + fr*.5 + spec, .92, below);
          gl_FragColor = vec4(max(c, vec3(0.)), clamp(a, 0., 1.)); }`   // linear: the post chain tone-maps and encodes (r186)
    }));
    surf.rotation.x = -Math.PI / 2; surf.position.y = this.top; this.root.add(this.fx(surf));
    if (w.rays > 0) {                                                // light shafts
      const rm = () => new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uTime: U.uTime, uC: { value: C(w.light).multiplyScalar(w.rays * 2.2) }, uP: { value: rnd(TAU) }, uSun: U.uSun, uTop: { value: this.top } },
        // vFace fades a sheet seen edge-on, so shafts never read as flat slabs from the side
        vertexShader: `varying vec2 vUv; varying float vFace; varying vec3 vW;
          void main(){ vUv = uv; vW = (modelMatrix*vec4(position,1.0)).xyz; vec4 mv = modelViewMatrix*vec4(position,1.0);
            vFace = abs(dot(normalize(normalMatrix*normal), normalize(-mv.xyz))); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform float uTime; uniform vec3 uC; uniform float uP; uniform vec3 uSun; uniform float uTop; varying vec2 vUv; varying float vFace; varying vec3 vW;${GLSL_CAUSTIC}
          void main(){ float x = vUv.x; float s = sin(x*17.0+uP+uTime*.3)*.5+.5; s *= sin(x*5.0-uTime*.17+uP*2.)*.5+.5;
            // flicker with the caustic field where this light entered the water (broad scale, same timing as the lamp's cookie)
            vec2 q = vW.xz + uSun.xz/max(uSun.y, .25)*(uTop - vW.y);
            s *= .45 + 1.1*clamp(sqrt(vvCaustic(q*0.011, uTime*0.55)*vvCaustic(q.yx*0.016 + 3.7, uTime*0.43))*3.0, 0.0, 1.0);
            float a = smoothstep(0.,.25,x)*(1.-smoothstep(.75,1.,x))*pow(vUv.y,1.6)*(.35+.65*s)*(.7+.3*sin(uTime*.5+uP));
            a *= 1.0 - smoothstep(.93, 1.0, vUv.y);            // soft entry just under the surface, no hard top edge
            a *= smoothstep(.12, .55, vFace) * .7;            // two crossed sheets per shaft share the brightness
            gl_FragColor = vec4(uC*a, 1.0); }`
      });
      // A shaft sheet whose top edge lies exactly on the water surface and whose sides slant down with the light.
      // axis 'x': sheet across the tank (in XY); axis 'z': sheet front-to-back (in ZY). Kept inside the glass.
      const top = this.top, m = 1.2; this.shafts = [];
      const sheet = (axis, c0, width, slant, other, otherSlant = 0) => {
        const g = new THREE.BufferGeometry(), P = [], L = axis === 'x' ? W : D;
        const lo = -L / 2 + m, hi = L / 2 - m, a0 = clamp(c0, lo - Math.min(0, slant), hi - width - Math.max(0, slant));
        const pt = (u, y) => { const k = 1 - y / top, t = a0 + u * width + slant * k, o = other + otherSlant * k; return axis === 'x' ? [t, y, o] : [o, y, t]; };
        P.push(...pt(0, 0), ...pt(1, 0), ...pt(1, top), ...pt(0, top));
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
        return g;
      };
      for (let i = 0; i < 6; i++) {
        const rw = rnd(W * .12, W * .26), x = rnd(-W * .42, W * .42), z = rnd(-D * .35, D * .3), lean = rnd(.06, .22) * top;   // the light leans the same way everywhere
        const mat = rm(), xc = clamp(x, -W / 2 + m + rw / 2, W / 2 - m - rw / 2 - lean);   // whole shaft, top to bottom, inside the glass
        const a = new THREE.Mesh(sheet('x', xc - rw / 2, rw, lean, z), mat); a.renderOrder = 3; this.root.add(this.fx(a));
        this.shafts.push(xc, z, rw / 2, lean);
        const dw = Math.min(rw * .8, D * .5), b = new THREE.Mesh(sheet('z', z - dw / 2, dw, 0, xc, lean), mat); b.renderOrder = 3; this.root.add(this.fx(b));   // crossed sheet leans with it
      }
    }
  }

  /** Points lit like particles in water: bright only inside the light shafts (and towards the light), dark elsewhere. */
  particleMat(size, base, gain, color) {
    const sh = new Float32Array(24); (this.shafts || []).slice(0, 24).forEach((v, i) => { sh[i] = v; });
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uSh: { value: sh }, uN: { value: Math.min(6, (this.shafts || []).length / 4) }, uTop: { value: this.top }, uSun: U.uSun, uPx: U.uPx,
        uSize: { value: size }, uBase: { value: base }, uGain: { value: gain }, uC: { value: C(color) } },
      vertexShader: `uniform float uSh[24]; uniform float uN; uniform float uTop; uniform vec3 uSun; uniform float uPx; uniform float uSize; uniform float uBase; uniform float uGain;
        varying float vB;
        void main(){
          vec4 mv = modelViewMatrix*vec4(position, 1.0); gl_Position = projectionMatrix*mv;
          float lit = 0.0, k = clamp((uTop - position.y)/uTop, 0.0, 1.0);
          for (int i = 0; i < 6; i++) { if (float(i) >= uN) break;
            float cx = uSh[i*4] + uSh[i*4+3]*k, dx = abs(position.x - cx)/uSh[i*4+2], dz = abs(position.z - uSh[i*4+1])/max(uSh[i*4+2]*.8, 1.0);
            lit = max(lit, (1.0 - smoothstep(.55, 1.0, dx))*(1.0 - smoothstep(.55, 1.0, dz))); }
          vec3 wp = (modelMatrix*vec4(position, 1.0)).xyz; vec3 v = normalize(wp - cameraPosition);
          float glint = pow(clamp(dot(v, uSun), 0.0, 1.0), 6.0);            // forward scattering towards the light
          vB = uBase + uGain*lit*(0.6 + 0.4*(1.0 - k)) + glint*.6*lit;
          gl_PointSize = uSize*uPx/max(-mv.z, 1.0); }`,
      fragmentShader: `uniform vec3 uC; varying float vB;
        void main(){ float d = length(gl_PointCoord - .5)*2.0; float a = 1.0 - smoothstep(.35, 1.0, d); gl_FragColor = vec4(uC*a*vB, 1.0); }`
    });
  }

  buildParticles() {
    const { W, D } = this, w = this.hab.water, n = w.motes || 220, pos = new Float32Array(n * 3); this.motes = [];
    for (let i = 0; i < n; i++) this.motes.push({ x: rnd(-W / 2, W / 2), y: rnd(2, this.top), z: rnd(-D / 2, D / 2), p: rnd(TAU), v: rnd(.15, .6) });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.motePts = new THREE.Points(geo, this.particleMat(.5, .025, .55, w.light));
    this.motePts.frustumCulled = false; this.root.add(this.fx(this.motePts));
    // micro-bubbles: oxygen pearling off the plants in planted tanks, rising slowly and catching the light
    const pearl = w.pearl !== undefined ? w.pearl : (this.hab.food === FLAKES && /planted|Nature|plant/i.test(this.hab.blurb + this.hab.tags) ? 90 : 0);
    this.pearls = [];
    if (pearl) {
      const pp = new Float32Array(pearl * 3);
      for (let i = 0; i < pearl; i++) this.pearls.push({ x: rnd(-W * .46, W * .46), z: rnd(-D * .44, D * .3), y: rnd(3, this.top), y0: rnd(3, this.top * .55), v: rnd(1.2, 3.2), p: rnd(TAU) });
      const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(pp, 3));
      this.pearlPts = new THREE.Points(g2, this.particleMat(.22, .35, 1.2, '#ffffff')); this.pearlPts.frustumCulled = false; this.root.add(this.fx(this.pearlPts));
    }
  }


  buildFood() {
    const cap = 260, m = patchMaterial(new THREE.MeshStandardMaterial({ roughness: .8 }));
    this.foodMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), m, cap); this.foodMesh.frustumCulled = false; this.foodMesh.castShadow = true;
    const pal = this.hab.food.colors.map(C); this.foodPal = pal;
    for (let i = 0; i < cap; i++) this.foodMesh.setColorAt(i, pal[i % pal.length]);
    this.foodMesh.count = 0; this.foodCap = cap; this.dummy = new THREE.Object3D(); this.root.add(this.foodMesh);
  }

  /* ---------- décor kit (called from habitat.decor) ---------- */
  rock(x, z, r, o = {}) {
    const R = this.R, sx = o.sx || R.range(.9, 1.3), sy = o.sy || R.range(.6, .95), sz = o.sz || R.range(.8, 1.15), craggy = o.style === 'craggy', f = o.freq || (craggy ? 1.6 : 1.1), sd = R() * 90;
    const WS = 44, HS = 30, g = new THREE.SphereGeometry(1, WS, HS), P = g.attributes.position, col = [], c0 = rgb(o.color || '#8a8780'), c1 = rgb(o.tint || o.color || '#8a8780'), ta = o.tintAmt || 0;
    const ry = r * sy, cy = this.surfaceY(x, z) + ry * (1 - 2 * (o.sink === undefined ? .3 : o.sink));
    for (let i = 0; i < P.count; i++) {
      const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), n = fbm(px * f + sd, py * f + sd * .3, pz * f, 4);
      const fine = fbm(px * 5.5 + sd, py * 5.5, pz * 5.5 + sd, 3) - .47;                                     // small pits and ridges
      const d = (craggy ? .78 + Math.abs(n * 2 - .95) * .75 : .8 + n * .45) + fine * (craggy ? .16 : .07), sh = clamp(.5 + (d - .75) * 1.5 + fine * 1.2, .4, 1.25) * 1.75;
      const tn = ta ? smooth(.42, .6, fbm(px * 2.3 + sd, py * 2.3, pz * 2.3, 2)) * ta * (o.tintTop ? smooth(-.2, .6, py) : 1) : 0, c = mix3(c0, c1, tn);
      const lx = px * d * r * sx, ly = py * d * r * sy, lz = pz * d * r * sz;
      const hg = cy + ly - this.surfaceY(x + lx, z + lz), ao = (.35 + .65 * smooth(-r * .1, r * .6, hg)) * (.72 + .28 * smooth(-.8, .5, py));
      col.push(c[0] * sh * ao, c[1] * sh * ao, c[2] * sh * ao); P.setXYZ(i, lx, ly, lz);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const N = g.attributes.normal;                                   // weld the sphere seam so shading is continuous
    for (let iy = 0; iy <= HS; iy++) { const a = iy * (WS + 1), b = a + WS, nx = N.getX(a) + N.getX(b), ny = N.getY(a) + N.getY(b), nz = N.getZ(a) + N.getZ(b), l = Math.hypot(nx, ny, nz) || 1; N.setXYZ(a, nx / l, ny / l, nz / l); N.setXYZ(b, nx / l, ny / l, nz / l); }
    const m = this.mat('rock', () => patchMaterial(new THREE.MeshStandardMaterial({ map: this.tex.rock, bumpMap: this.tex.rock, bumpScale: .7, vertexColors: true, roughness: .86, metalness: 0, envMapIntensity: .45 }), { grain: true }));
    const mesh = this.add(new THREE.Mesh(g, m)); mesh.position.set(x, cy, z);
    const solid = { x, y: cy, z, rx: r * sx * .9, ry: ry * .9, rz: r * sz * .9, perch: true }; this.solids.push(solid);
    if (r > 5) (this.anchors.rock || (this.anchors.rock = [])).push({ x, y: cy + ry, z });
    return solid;
  }
  rockPile(x, z, n, r, spread, o = {}) { const R = this.R; for (let i = 0; i < n; i++) this.rock(clamp(x + R.range(-1, 1) * spread, this.bounds.x0 + r, this.bounds.x1 - r), clamp(z + R.range(-1, 1) * spread * .5, this.bounds.z0 + r, this.bounds.z1 - r * 1.4), r * R.range(.6, 1.15), Object.assign({ sink: .22 }, o)); }

  wood(x, z, o = {}) {
    const R = this.R, gb = new GB(), h = o.h || 20, n = o.n || 4, c0 = rgb(o.color || '#4a3020'), c1 = rgb(o.color2 || '#8a6a44'), b = this.bounds, pts = [];
    for (let k = 0; k < n; k++) {
      let px = x + R.range(-2, 2), py = this.groundY(x, z) - 1, pz = z + R.range(-2, 2), a = (o.dir === undefined ? R() * TAU : o.dir + R.range(-.9, .9)), el = R.range(.5, 1.1);
      const len = h * R.range(.75, 1.25), segs = 10, r0 = (o.r || 2.2) * R.range(.6, 1), P = [], Rd = [], sd = R() * 50;
      for (let i = 0; i <= segs; i++) {
        const rr = r0 * (1 - i / segs * .82) * (1 + .3 * (noise3(px * .3, py * .3, pz * .3) - .5)); P.push([px, py, pz]); Rd.push(rr);
        if (i % 3 === 2) { this.solids.push({ x: px, y: py, z: pz, rx: rr * 1.3, ry: rr * 1.3, rz: rr * 1.3, perch: false }); pts.push([px, py + rr * .8, pz]); }
        a += R.range(-.35, .35); el = clamp(el + R.range(-.28, .2), .05, 1.3); const dl = len / segs;
        px = clamp(px + Math.cos(a) * Math.cos(el) * dl, b.x0 + 2, b.x1 - 2); py = Math.min(py + Math.sin(el) * dl, this.top - 3); pz = clamp(pz + Math.sin(a) * Math.cos(el) * dl * .6, b.z0 + 2, b.z1 - 3);
      }
      tubePath(gb, P, Rd, t => mix3(c0, c1, noise3(t * 6, sd, 0)), 8);
    }
    const m = this.mat('wood', () => patchMaterial(new THREE.MeshStandardMaterial({ map: this.tex.bark, bumpMap: this.tex.bark, bumpScale: .3, vertexColors: true, roughness: .88, metalness: 0, envMapIntensity: .4, side: THREE.DoubleSide }), { grain: true }));
    this.add(new THREE.Mesh(gb.build(), m));
    return pts;
  }

  /** Leaves are matte, veined and let light through. kind: 'broad' | 'strap' | 'plain' (tentacles, polyps). */
  plantMat(kind = 'plain') {
    return this.mat('plant-' + kind, () => {
      const t = kind === 'broad' ? this.tex.leafBroad : kind === 'strap' ? this.tex.leafStrap : null;
      return patchMaterial(new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: .12, vertexColors: true, roughness: kind === 'plain' ? .6 : .82, metalness: 0, envMapIntensity: kind === 'plain' ? .6 : .25, side: THREE.DoubleSide }), { sway: true, leaf: true });
    });
  }
  /** where: list of [x, z, scale?, y?] or a region { x0, x1, z0, z1, n }. */
  plants(type, where, o = {}) {
    const T = Object.assign({}, PLANT[type], o), R = this.R, gb = new GB(), c0 = rgb(T.c0), c1 = rgb(T.c1);
    const spots = Array.isArray(where) ? where : Array.from({ length: where.n }, () => [R.range(where.x0, where.x1), R.range(where.z0, where.z1)]);
    for (const [x, z, sc = T.scale || 1, yy] of spots) {
      const y = (yy === undefined ? this.surfaceY(x, z) : yy) - .3, ph = R() * TAU;
      if (T.stem) {
        const h = Math.min(R.range(T.len[0], T.len[1]) * sc, this.top - y - 1), lean = R.range(-.12, .12), ly = R() * TAU;
        leaf(gb, x, y, z, ly, lean, 0, h, .13, 6, c0, c0, 2, 0, 1, ph);
        for (let s = 2; s < h; s += T.gap) {
          const bx = x + Math.sin(lean) * Math.cos(ly) * s, by = y + Math.cos(lean) * s, bz = z + Math.sin(lean) * Math.sin(ly) * s, c = mix3(c0, c1, Math.pow(s / h, 1.5)), ll = T.leafLen * (.55 + .45 * Math.min(1, (h - s) / 5));
          for (let k = 0; k < 3; k++) { const v = R.range(.75, 1.15), cv = [c[0] * v, c[1] * v, c[2] * v * R.range(.6, 1)]; leaf(gb, bx, by, bz, s * 2.4 + k * TAU / 3 + R.range(-.3, .3), R.range(.8, 1.4), R.range(.2, .8), ll * R.range(.8, 1.15), T.leafWid, 5, cv, cv, 1, s, 1, ph, .15, R.range(-.6, .6)); }
        }
      } else {
        const n = Math.round(R.range(T.n[0], T.n[1]));
        for (let i = 0; i < n; i++) {
          // no two leaves alike: brightness, a drift toward yellow in older leaves, the odd browning tip
          const len = R.range(T.len[0], T.len[1]) * sc * (T.rel ? this.top - y : 1), v = R.range(.7, 1.15), yl = T.plain ? 0 : R() * R() * .5, old = !T.plain && R() < .12;
          const a0 = [c0[0] * v * (1 + yl * .5), c0[1] * v, c0[2] * v * (1 - yl * .6)], a1 = old ? [c1[0] * v * .9, c1[1] * v * .6, c1[2] * v * .3] : [c1[0] * v * (1 + yl * .6), c1[1] * v, c1[2] * v * (1 - yl * .7)];
          const tw = T.tw ? R.range(T.tw[0], T.tw[1]) * (R() < .5 ? -1 : 1) : 0;
          leaf(gb, x + R.range(-1, 1) * T.jit, y, z + R.range(-1, 1) * T.jit, R() * TAU, R.range(T.tilt[0], T.tilt[1]), R.range(T.curl[0], T.curl[1]), len * (old ? .8 : 1), T.wid * sc * R.range(.7, 1.2), T.segs,
            a0, a1, T.prof, 0, T.sway, ph + i * 1.7, T.ruf || 0, tw);
        }
      }
    }
    return this.add(new THREE.Mesh(gb.build('aSway', 'aPhase'), this.plantMat(T.plain ? 'plain' : T.stem || T.prof === 1 || T.prof === 3 ? 'broad' : 'strap')), !T.noShadow, true);
  }

  moss(points, r) {
    const R = this.R, m = this.mat('moss', () => patchMaterial(new THREE.MeshStandardMaterial({ map: this.tex.moss, bumpMap: this.tex.moss, bumpScale: .5, roughness: 1, metalness: 0 })));
    if (!this.mossGeo) { const g = this.mossGeo = new THREE.SphereGeometry(1, 14, 10), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), d = .82 + fbm(x * 2.5, y * 2.5, z * 2.5, 3) * .4; P.setXYZ(i, x * d, y * d, z * d); } g.computeVertexNormals(); }
    for (const p of points) { const s = r * R.range(.7, 1.2), mesh = this.add(new THREE.Mesh(this.mossGeo, m)); mesh.position.set(p[0], p[1], p[2]); mesh.scale.set(s * R.range(1, 1.5), s * .8, s * R.range(.9, 1.3)); mesh.rotation.y = R() * TAU; }
  }
  mossBall(x, z, r) { const y = this.surfaceY(x, z) + r * .7; this.moss([[x, y, z]], r); this.solids.push({ x, y, z, rx: r, ry: r * .8, rz: r, perch: true }); }

  coralBranch(gb, p, d, len, rad, depth, c0, c1, flat) {
    const R = this.R, mid = [p[0] + d[0] * len * .5 + R.range(-1, 1) * len * .08, p[1] + d[1] * len * .5, p[2] + d[2] * len * .5 + (flat ? 0 : R.range(-1, 1) * len * .08)], end = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len];
    const r1 = depth ? rad * .72 : rad * .3;
    tubePath(gb, [p, mid, end], [rad, (rad + r1) / 2, r1], t => depth ? c0 : mix3(c0, c1, t), 5);
    if (depth > 0) {
      const n = R() < .45 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const nd = [d[0] + R.range(-.85, .85), d[1] + R.range(.1, .6), flat ? d[2] * .2 + R.range(-.08, .08) : d[2] + R.range(-.85, .85)], l = Math.hypot(nd[0], nd[1], nd[2]);
        this.coralBranch(gb, end, [nd[0] / l, nd[1] / l, nd[2] / l], len * .72, r1, depth - 1, c0, c1, flat);
      }
    }
  }
  coral(kind, x, z, s, color, tip) {
    const R = this.R, y = this.surfaceY(x, z) - .4, gb = new GB(), c0 = rgb(color), c1 = rgb(tip || '#ffffff'), flat = kind === 'fan';
    const n = flat ? 2 : 4;
    for (let k = 0; k < n; k++) { const a = R() * TAU, d = [Math.cos(a) * .5, 1, flat ? 0 : Math.sin(a) * .5], l = Math.hypot(d[0], d[1], d[2]); this.coralBranch(gb, [x, y, z], [d[0] / l, d[1] / l, d[2] / l], s * (flat ? .3 : .34), s * (flat ? .035 : .07), flat ? 4 : 3, c0, c1, flat); }
    const m = this.mat('coral', () => patchMaterial(new THREE.MeshStandardMaterial({ map: this.tex.polyp, bumpMap: this.tex.polyp, bumpScale: .25, vertexColors: true, roughness: .9, metalness: 0, envMapIntensity: .3, side: THREE.DoubleSide })));
    this.add(new THREE.Mesh(gb.build(), m));
    this.solids.push({ x, y: y + s * .5, z, rx: s * .5, ry: s * .55, rz: flat ? s * .12 : s * .5, perch: false });
  }
  anemone(x, z, s, color, tip, host = true) {
    const R = this.R, y = this.surfaceY(x, z) - .3, gb = new GB(), c0 = rgb(color), c1 = rgb(tip), cb = [c0[0] * .5, c0[1] * .5, c0[2] * .5];
    tubePath(gb, [[x, y, z], [x, y + s * .3, z], [x, y + s * .45, z]], [s * .38, s * .42, s * .55], () => cb, 10);
    for (let i = 0; i < 80; i++) { const a = R() * TAU, k = Math.sqrt(R()), rr = k * s * .5; leaf(gb, x + Math.cos(a) * rr, y + s * .45, z + Math.sin(a) * rr, a, k * 1.0 + R.range(-.1, .2), R.range(-.2, .5), s * R.range(.6, 1.1), s * .085, 5, c0, c1, 2, 0, 1.7, R() * TAU); }
    this.add(new THREE.Mesh(gb.build('aSway', 'aPhase'), this.plantMat()));
    if (host) (this.anchors.anemone || (this.anchors.anemone = [])).push({ x, y: y + s * 1.1, z });
  }

  pebbles(n, pal, r0, r1, reg) {
    const R = this.R, b = reg || this.bounds, m = this.mat('pebble', () => patchMaterial(new THREE.MeshStandardMaterial({ roughness: .55, metalness: 0 })));
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), m, n), d = new THREE.Object3D(), cols = pal.map(C);
    for (let i = 0; i < n; i++) {
      const x = R.range(b.x0, b.x1), z = R.range(b.z0, b.z1), r = R.range(r0, r1);
      d.position.set(x, this.groundY(x, z) + r * .2, z); d.scale.set(r * R.range(.8, 1.4), r * R.range(.45, .7), r); d.rotation.set(R.range(-.3, .3), R() * TAU, R.range(-.3, .3)); d.updateMatrix();
      im.setMatrixAt(i, d.matrix); im.setColorAt(i, R.pick(cols));
    }
    im.receiveShadow = true; im.frustumCulled = false; this.root.add(im);
  }
  floaters(n) {
    const R = this.R, gb = new GB(), b = this.bounds, g0 = rgb('#3f8a2a'), g1 = rgb('#9ad65a'), r0 = rgb('#6a5a3a'), r1 = rgb('#c8b890');
    for (let i = 0; i < n; i++) {
      const x = R.range(b.x0 + 3, b.x1 - 3), z = R.range(b.z0 + 3, b.z1 - 3), y = this.top + .06, ph = R() * TAU;
      for (let k = 0; k < 6; k++) leaf(gb, x, y, z, k * TAU / 6 + ph, R.range(1.45, 1.58), 0, R.range(1.5, 2.6), 1.0, 4, g0, g1, 1, 0, .15, ph);
      for (let k = 0; k < 5; k++) leaf(gb, x + R.range(-.5, .5), y, z + R.range(-.5, .5), R() * TAU, Math.PI + R.range(-.2, .2), R.range(-.2, .2), R.range(3, 9), .07, 5, r0, r1, 0, 0, 1.4, ph + k);
    }
    this.add(new THREE.Mesh(gb.build('aSway', 'aPhase'), this.plantMat('broad')));
  }
  litter(n, c0 = '#5a3418', c1 = '#8a5a2a') {
    const R = this.R, gb = new GB(), b = this.bounds, a = rgb(c0), d = rgb(c1);
    for (let i = 0; i < n; i++) { const x = R.range(b.x0 + 5, b.x1 - 5), z = R.range(b.z0 + 5, b.z1 - 4); leaf(gb, x, this.surfaceY(x, z) + .35, z, R() * TAU, R.range(1.4, 1.6), R.range(-.2, .15), R.range(5, 8), 2, 8, a, d, 1, 0, 0, i * 2, .25, R.range(-.5, .5)); }
    this.add(new THREE.Mesh(gb.build('aSway', 'aPhase'), this.plantMat('broad')));
  }
  bubbles(x, z) { this.bubblers.push({ x, y: this.groundY(x, z) + 1, z }); }

  /* ---------- livestock ---------- */
  count(id) { return this.group(id).length; }
  setCount(id, n) {
    const sp = Registry.species[id], g = this.group(id);
    while (g.length < n) {
      const mesh = Registry.bodies[sp.asset && Assets.ready(sp.asset) ? (sp.assetBody || 'gltf') : sp.body](sp), k = rnd(.84, 1.08); mesh.scale.setScalar(k);
      const e = new Registry.behaviours[sp.behaviour](this, sp, mesh); this.root.add(mesh); g.push(e); this.entities.push(e);
    }
    while (g.length > n) {
      const e = g.pop(); this.entities.splice(this.entities.indexOf(e), 1); this.root.remove(e.mesh);
      if (e.mesh.userData.rig) e.mesh.userData.rig.dispose();
      else (Array.isArray(e.mesh.material) ? e.mesh.material : [e.mesh.material]).forEach(m => m && m.dispose());
    }
  }
  /** Drop a pinch of food at (x, z) on the surface. */
  feed(x, z) {
    const b = this.bounds, F = this.hab.food, list = this.food.list;
    for (let i = 0; i < (F.n || 14) && list.length < this.foodCap; i++) {
      list.push({
        x: clamp(x + rnd(-5, 5), b.x0 + 1, b.x1 - 1), y: this.top - .15, z: clamp(z + rnd(-4, 4), b.z0 + 1, b.z1 - 1), age: 0, notice: rnd(.2, 1.4), landed: false, dead: false,
        float: F.type === 'flakes' ? rnd(.6, 3.5) : rnd(0, .5), sink: rnd(F.sink[0], F.sink[1]), p: rnd(TAU), s: rnd(F.size[0], F.size[1]), flat: F.type === 'flakes' ? .25 : .8
      });
    }
  }

  /** Hard collision pass: animals are capsules; overlapping pairs are pushed apart (the bigger one moves less). Swimmers are also kept out of rock. */
  collide() {
    const E = this.entities, b = this.bounds, n = E.length, ax = new Float64Array(n * 6);
    for (let i = 0; i < n; i++) {
      const e = E[i], cp = Math.cos(e.pitch || 0), h = e.cap.half, dx = Math.cos(e.yaw) * cp * h, dy = Math.sin(e.pitch || 0) * h, dz = -Math.sin(e.yaw) * cp * h;
      ax.set([e.x + dx, e.y + dy, e.z + dz, e.x - dx, e.y - dy, e.z - dz], i * 6);
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const A = E[i], B = E[j], min = A.cap.rad + B.cap.rad, reach = min + A.cap.half + B.cap.half;
      if (Math.abs(A.x - B.x) > reach || Math.abs(A.y - B.y) > reach || Math.abs(A.z - B.z) > reach) continue;
      const o = i * 6, p = j * 6;
      const d1x = ax[o + 3] - ax[o], d1y = ax[o + 4] - ax[o + 1], d1z = ax[o + 5] - ax[o + 2];
      const d2x = ax[p + 3] - ax[p], d2y = ax[p + 4] - ax[p + 1], d2z = ax[p + 5] - ax[p + 2];
      const rx = ax[o] - ax[p], ry = ax[o + 1] - ax[p + 1], rz = ax[o + 2] - ax[p + 2];
      const a = d1x * d1x + d1y * d1y + d1z * d1z, e2 = d2x * d2x + d2y * d2y + d2z * d2z, f = d2x * rx + d2y * ry + d2z * rz, c = d1x * rx + d1y * ry + d1z * rz, bb = d1x * d2x + d1y * d2y + d1z * d2z;
      const den = a * e2 - bb * bb; let s = den > 1e-9 ? clamp((bb * f - c * e2) / den, 0, 1) : 0, t = (bb * s + f) / e2;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((bb - c) / a, 0, 1); }
      let nx = (ax[o] + d1x * s) - (ax[p] + d2x * t), ny = (ax[o + 1] + d1y * s) - (ax[p + 1] + d2y * t), nz = (ax[o + 2] + d1z * s) - (ax[p + 2] + d2z * t);
      let d = Math.hypot(nx, ny, nz); if (d >= min) continue;
      if (d < 1e-4) { nx = 0; ny = 1; nz = 0; d = 0; } else { nx /= d; ny /= d; nz /= d; }
      if (A.grounded && B.grounded) {                                   // two walkers: separate them sideways
        const hl = Math.hypot(nx, nz); if (hl < .2) { const ang = (i * 7.3 + j * 3.1) % TAU; nx = Math.cos(ang); nz = Math.sin(ang); } else { nx /= hl; nz /= hl; } ny = 0;
      }
      const ov = (min - d) * .6, ma = A.len * A.len * A.len, mb = B.len * B.len * B.len, wa = mb / (ma + mb), wb = 1 - wa;
      A.x += nx * ov * wa; A.z += nz * ov * wa; if (!A.grounded) A.y += ny * ov * wa;
      B.x -= nx * ov * wb; B.z -= nz * ov * wb; if (!B.grounded) B.y -= ny * ov * wb;
    }
    for (const e of E) {
      if (!e.grounded) for (const s of this.solids) {
        const qx = (e.x - s.x) / (s.rx + e.cap.rad), qy = (e.y - s.y) / (s.ry + e.cap.rad), qz = (e.z - s.z) / (s.rz + e.cap.rad), q = Math.hypot(qx, qy, qz);
        if (q < 1 && q > 1e-3) { const k = 1 / q; e.x = s.x + (e.x - s.x) * k; e.y = s.y + (e.y - s.y) * k; e.z = s.z + (e.z - s.z) * k; }
      }
      e.x = clamp(e.x, b.x0 + e.cap.half, b.x1 - e.cap.half); e.z = clamp(e.z, b.z0 + e.cap.rad + 1, b.z1 - e.cap.rad - 1);
      if (!e.grounded) e.y = clamp(e.y, this.surfaceY(e.x, e.z) + e.cap.rad * .8, b.top - e.cap.rad);
      e.mesh.position.set(e.x, e.y, e.z);
    }
  }

  update(dt, t) {
    if (this.cookie) {                                                     // animate the lamp's caustic cookie
      const r = this.app.renderer, prev = r.getRenderTarget(); r.setRenderTarget(this.cookie.rt); r.render(this.cookie.scene, this.cookie.cam); r.setRenderTarget(prev);
    }
    for (const k in this.schools) this.schools[k].update(dt);
    for (const e of this.entities) e.update(dt);
    this.collide(); this.collide();
    for (const e of this.entities) if (e.mesh.userData.rig) e.mesh.userData.rig.update(dt, e);
    const list = this.food.list, d = this.dummy; let n = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const f = list[i]; f.age += dt;
      if (f.float > 0) { f.float -= dt; f.x += Math.sin(f.age * 2 + f.p) * .4 * dt; }
      else if (!f.landed) {
        f.y -= f.sink * dt; f.x += Math.sin(f.age * 1.7 + f.p) * .9 * dt; f.z += Math.cos(f.age * 1.3 + f.p) * .5 * dt;
        const g = this.surfaceY(f.x, f.z) + .25; if (f.y <= g) { f.y = g; f.landed = true; f.landAge = f.age; }
      } else if (f.age - f.landAge > 45) f.dead = true;
      if (f.dead) list.splice(i, 1);
    }
    for (const f of list) { d.position.set(f.x, f.y, f.z); d.scale.set(f.s, f.s * f.flat, f.s); d.rotation.set(f.landed ? 0 : f.age * 1.3 + f.p, f.p, f.landed ? 0 : f.age * .9); d.updateMatrix(); this.foodMesh.setMatrixAt(n++, d.matrix); }
    this.foodMesh.count = n; this.foodMesh.instanceMatrix.needsUpdate = true;
    const P = this.motePts.geometry.attributes.position, { W, D } = this;
    this.motes.forEach((m, i) => { m.y += Math.sin(t * .3 + m.p) * m.v * dt * .6; m.x += Math.cos(t * .2 + m.p * 2) * m.v * dt; if (m.y > this.top) m.y = 2; if (m.y < 1) m.y = this.top - 1; P.setXYZ(i, clamp(m.x, -W / 2 + 1, W / 2 - 1), m.y, m.z); });
    P.needsUpdate = true;
    if (this.pearls.length) {
      const Q = this.pearlPts.geometry.attributes.position;
      this.pearls.forEach((b, i) => { b.y += b.v * dt; if (b.y > this.top - .3) { b.y = b.y0; b.x = rnd(-this.W * .46, this.W * .46); b.z = rnd(-this.D * .44, this.D * .3); }
        Q.setXYZ(i, b.x + Math.sin(b.y * .9 + b.p) * .25, b.y, b.z + Math.cos(b.y * .7 + b.p) * .25); });
      Q.needsUpdate = true;
    }
    if (this.bub) {
      const B = this.bubPts.geometry.attributes.position;
      this.bub.forEach((b, i) => { b.y += b.v * dt; if (b.y > this.top) { b.y = b.s.y; b.p = rnd(TAU); } B.setXYZ(i, b.s.x + Math.sin(b.y * .4 + b.p) * .8, b.y, b.s.z + Math.cos(b.y * .33 + b.p) * .8); });
      B.needsUpdate = true;
    }
  }
  /** Water haze starts at the front glass, wherever the camera is. */
  onCamera(cam) { const d = cam.position.distanceTo(new THREE.Vector3(0, this.H / 2, 0)), f = this.app.scene.fog; f.near = d - this.D * .55; f.far = f.near + this.hab.water.vis * .7; U.uNear.value = f.near; }
  dispose() {
    this.app.scene.remove(this.root); this.app.scene.environment = null; this.envRT.dispose();
    if (this.cookie) { this.cookie.rt.dispose(); this.cookie.mat.dispose(); }
    if (this.roomRT) this.roomRT.dispose();
    this.root.traverse(o => { if (o.userData.rig) o.userData.rig.dispose(); if (o.userData.shared) return; if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
  }
}
Registry.enclosure('aquarium', Aquarium);
