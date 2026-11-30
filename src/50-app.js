/* =====================================================================
   APP SHELL — renderer, camera, input, stocking rules and UI.
   It only speaks to the Registry and to the enclosure interface, so new
   enclosure kinds appear in the UI without changes here.
   ===================================================================== */
const App = {
  post: true, close: false, yaw: 0, pitch: .04, zoom: 1, yawT: 0, pitchT: .04, zoomT: 1, dist: 200, t: 0, saved: { hab: 'community', stock: {} },

  init() {
    const canvas = document.getElementById('view');
    try { this.renderer = new THREE.WebGLRenderer({ canvas, antialias: SAFE, powerPreference: 'high-performance' }); }   // the post chain does its own anti-aliasing; a multisampled canvas would be wasted memory
    catch (e) { return fatal('This browser could not start WebGL, which the tank needs. Try a current version of Chrome, Edge, Firefox or Safari.'); }
    const r = this.renderer; r.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOBILE ? 1.25 : 2)); r.outputColorSpace = THREE.SRGBColorSpace;   // phones: far less GPU memory per buffer
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08; r.shadowMap.enabled = !SAFE; r.shadowMap.type = THREE.PCFShadowMap; if (SAFE) this.post = false;   // r182+: PCF is soft (Vogel disk), PCFSoftShadowMap was removed in r186
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, 5, 4000); this.camera.layers.enable(1); this.ray = new THREE.Raycaster();
    r.shadowMap.autoUpdate = false;
    try { const s = JSON.parse(localStorage.getItem('living-glass.v1')); if (s && s.stock && Registry.habitats[s.hab]) this.saved = s; } catch (e) { /* storage is optional */ }
    try { this.toneMode = +localStorage.getItem('living-glass.tone') || 0; } catch (e) { this.toneMode = 0; }
    this.initPost(); this.bindInput(canvas); this.buildTankList();
    window.addEventListener('resize', () => this.resize()); this.resize();
    this.load(this.saved.hab, true);
    let last = performance.now(), frames = 0;
    if (LITE) setTimeout(() => toast(CRASHED ? 'The last visit stopped while starting, so the aquarium now runs in light mode on this device (no lens effects or shadows). Add #full to the address to try the full version.'
      : 'Light mode on this device (no lens effects or shadows). Add #full to the address to try the full version.'), 1500);
    const loop = now => {
      requestAnimationFrame(loop);
      const dt = Math.min(.05, (now - last) / 1000); last = now; this.t += dt; U.uTime.value = this.t;
      if (!this.enc) return;
      this.enc.update(dt, this.t); this.updateCamera(dt); this.render();
      if (++frames === 1) { try { localStorage.setItem('living-glass.booting', '1'); } catch (e) { /* no storage */ } }
      if (frames === 90) { try { localStorage.removeItem('living-glass.booting'); } catch (e) { /* no storage */ } }   // started fine: clear the crash guard
    };
    requestAnimationFrame(loop);
  },

  /** Small post chain: scene -> bright pass -> separable blur -> composite with grade and vignette. Press P to toggle. */
  initPost() {
    const r = this.renderer;
    const lin = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    // Since r153 render targets get linear, un-tone-mapped colour: keep HDR in half float, then tone-map explicitly (mTone).
    this.rtScene = new THREE.WebGLRenderTarget(4, 4, SAFE ? { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } : { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType, samples: MOBILE ? 0 : 4 });
    this.rtLDR = new THREE.WebGLRenderTarget(4, 4, lin);
    // bloom works on HDR values (threshold above 1.0, before tone mapping), so its targets keep half float
    const hdr = SAFE ? lin : Object.assign({ type: THREE.HalfFloatType }, lin);
    this.rtA = new THREE.WebGLRenderTarget(4, 4, hdr); this.rtB = new THREE.WebGLRenderTarget(4, 4, hdr);
    this.rtD1 = new THREE.WebGLRenderTarget(4, 4, lin); this.rtD2 = new THREE.WebGLRenderTarget(4, 4, lin);
    this.rtZ = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    this.mCopy = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }', uniforms: { t: { value: null } }, depthTest: false, depthWrite: false });
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    // ACES filmic (three.js's fitted curve, identical in r128 and r186) + sRGB encoding: what r128 wrote into the scene target.
    this.mTone = mk(`uniform sampler2D t; uniform sampler2D tB; uniform sampler2D tO; uniform float uExp; uniform float uBloom; uniform float uAO; uniform int uMode; varying vec2 vUv;
      // AgX (three.js r160+ / Blender): handles saturated highlights such as caustics and blue water without hue skew
      vec3 agxC(vec3 x){ vec3 x2 = x*x; vec3 x4 = x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
      vec3 agx(vec3 c){
        const mat3 S2R = mat3(vec3(0.6274, 0.0691, 0.0164), vec3(0.3293, 0.9195, 0.0880), vec3(0.0433, 0.0113, 0.8956));
        const mat3 R2S = mat3(vec3(1.6605, -0.1246, -0.0182), vec3(-0.5876, 1.1329, -0.1006), vec3(-0.0728, -0.0083, 1.1187));
        const mat3 IN = mat3(vec3(0.856627153315983, 0.137318972929847, 0.11189821299995), vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903), vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859));
        const mat3 OUT = mat3(vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826), vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294), vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405));
        c *= uExp*1.6; c = IN*(S2R*c); c = clamp((log2(max(c, 1e-10)) + 12.47393)/16.5, 0.0, 1.0);
        c = OUT*agxC(c); c = pow(max(c, 0.0), vec3(2.2)); return clamp(R2S*c, 0.0, 1.0); }
      // Khronos PBR Neutral (three.js r162+): keeps material colours, e.g. fish colouration
      vec3 neutral(vec3 c){ c *= uExp; float x = min(c.r, min(c.g, c.b)); c -= x < 0.08 ? x - 6.25*x*x : 0.04;
        float pk = max(c.r, max(c.g, c.b)); if (pk < 0.76) return c; float d = 0.24, np = 1.0 - d*d/(pk + d - 0.76); c *= np/pk;
        return mix(c, vec3(np), 1.0 - 1.0/(0.15*(pk - np) + 1.0)); }
      vec3 rrt(vec3 v){ vec3 a = v*(v + 0.0245786) - 0.000090537; vec3 b = v*(0.983729*v + 0.4329510) + 0.238081; return a/b; }
      vec3 aces(vec3 c){
        const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
        const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
        c *= uExp/0.6; c = I*c; c = rrt(c); c = O*c; return clamp(c, 0.0, 1.0); }
      vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }
      void main(){
        vec3 c = texture2D(t, vUv).rgb;
        c *= mix(1.0, texture2D(tO, vUv).r, uAO);                  // ambient occlusion (contact shading among plants and rocks)
        c += texture2D(tB, vUv).rgb*uBloom;                         // HDR bloom, added before the curve like a real lens
        c = uMode == 1 ? agx(c) : uMode == 2 ? clamp(neutral(c), 0.0, 1.0) : aces(c);
        gl_FragColor = vec4(srgb(c), 1.0); }`, { t: { value: null }, tB: { value: null }, tO: { value: null }, uExp: { value: 1 }, uBloom: { value: 0 }, uAO: { value: 0 }, uMode: { value: 0 } });
    // bright pass on HDR scene light: only what is brighter than white (speculars, caustic peaks, the lamp) blooms
    this.mBright = mk('uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c*clamp((l - 0.9)/1.6, 0.0, 1.0), vec3(8.0)), 1.0); }', { t: { value: null } });
    this.mBlur = mk(`uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb*.227;
        c += (texture2D(t, vUv + d*1.385).rgb + texture2D(t, vUv - d*1.385).rgb)*.316;
        c += (texture2D(t, vUv + d*3.231).rgb + texture2D(t, vUv - d*3.231).rgb)*.0703;
        gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    // Final: slight barrel distortion, edge chromatic aberration, depth of field, bloom, grade, vignette, film grain.
    this.mFinal = mk(`#include <packing>
      uniform sampler2D tS; uniform sampler2D tD; uniform sampler2D tZ;
      uniform float uFocus; uniform float uBand; uniform float uRange; uniform float uNear; uniform float uFar; uniform float uTime; uniform vec2 uRes;
      varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
      void main(){
        vec2 cc = vUv - .5; vec2 uv = .5 + cc*(1.0 - .035*dot(cc, cc));
        vec2 ca = cc*.0028;
        vec3 sharp = vec3(texture2D(tS, uv + ca).r, texture2D(tS, uv).g, texture2D(tS, uv - ca).b);
        float z = -perspectiveDepthToViewZ(unpackRGBAToDepth(texture2D(tZ, uv)), uNear, uFar);
        // only what lies behind the focus softens: nearer things (the glass, the front of the tank) always stay sharp
        float coc = clamp((z - uFocus - uBand)/uRange, 0.0, 1.0);
        vec3 c = mix(sharp, texture2D(tD, uv).rgb, coc*.75);
        float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, .96);
        c = c*c*(3.0 - 2.0*c)*.22 + c*.78;
        c *= 1.0 - .42*pow(length(cc)*1.3, 2.4);
        c += (hash(vUv*uRes + fract(uTime)*91.7) - .5)*.035;
        gl_FragColor = vec4(c, 1.0); }`, { tS: { value: null }, tD: { value: null }, tZ: { value: null },
      uFocus: { value: 200 }, uBand: { value: 20 }, uRange: { value: 60 }, uNear: { value: 5 }, uFar: { value: 4000 }, uTime: U.uTime, uRes: { value: new THREE.Vector2(1, 1) } });
    // Screen-space ambient occlusion from the half-resolution depth pass (opaque things only, so glass and particles
    // don't occlude): positions rebuilt from depth, 12 spiral taps within a few centimetres, then blurred.
    this.rtO1 = new THREE.WebGLRenderTarget(4, 4, lin); this.rtO2 = new THREE.WebGLRenderTarget(4, 4, lin);
    this.mAO = mk(`#include <packing>
      uniform sampler2D tZ; uniform vec2 uRes; uniform float uNear; uniform float uFar; uniform mat4 uPInv; uniform float uRad; uniform float uPScale;
      varying vec2 vUv;
      vec3 vpos(vec2 uv){ float d = unpackRGBAToDepth(textureLod(tZ, uv, 0.0)); vec4 p = uPInv*vec4(uv*2.0 - 1.0, d*2.0 - 1.0, 1.0); return p.xyz/p.w; }
      void main(){
        float d0 = unpackRGBAToDepth(texture2D(tZ, vUv));
        if (d0 > 0.9999) { gl_FragColor = vec4(1.0); return; }
        vec3 P = vpos(vUv), N = normalize(cross(dFdx(P), dFdy(P)));
        float r = uRad*uPScale/max(-P.z, 1.0), a0 = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453)*6.2832, occ = 0.0;
        for (int i = 0; i < 12; i++) {
          float f = (float(i) + 0.5)/12.0, a = a0 + float(i)*2.3999;
          vec3 v = vpos(vUv + vec2(cos(a), sin(a))*r*f/uRes) - P; float l = length(v);
          occ += max(dot(v, N)/max(l, 1e-3) - 0.08, 0.0)*(1.0 - smoothstep(uRad*0.6, uRad*1.6, l));
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - occ/12.0*1.6, 0.0, 1.0)), 1.0); }`,
      { tZ: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: 5 }, uFar: { value: 4000 }, uPInv: { value: new THREE.Matrix4() }, uRad: { value: 2.5 }, uPScale: { value: 1 } });
    this.pScene = new THREE.Scene(); this.pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mFinal); this.quad.frustumCulled = false; this.pScene.add(this.quad);
  },
  pass(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.pScene, this.pCam); },
  render() {
    const r = this.renderer;
    r.shadowMap.needsUpdate = true;
    if (!this.post) { r.setRenderTarget(null); r.render(this.scene, this.camera); return; }
    r.setRenderTarget(this.rtScene); r.render(this.scene, this.camera);
    // depth pass (opaque things only, half resolution): feeds ambient occlusion and depth of field
    const bg = this.scene.background, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    this.camera.layers.disable(1); this.scene.overrideMaterial = this.depthMat; this.scene.background = null; r.setClearColor(0xffffff, 1);
    r.setRenderTarget(this.rtZ); r.clear(); r.render(this.scene, this.camera);
    this.camera.layers.enable(1); this.scene.overrideMaterial = null; this.scene.background = bg; r.setClearColor(cc, ca);
    const A = this.mAO.uniforms;
    A.tZ.value = this.rtZ.texture; A.uRes.value.set(this.rtZ.width, this.rtZ.height); A.uNear.value = this.camera.near; A.uFar.value = this.camera.far;
    A.uPInv.value.copy(this.camera.projectionMatrixInverse); A.uPScale.value = this.camera.projectionMatrix.elements[5] * this.rtZ.height / 2;
    this.pass(this.mAO, this.rtO1);
    this.mBlur.uniforms.t.value = this.rtO1.texture; this.mBlur.uniforms.d.value.set(1.2 / this.rtO1.width, 0); this.pass(this.mBlur, this.rtO2);
    this.mBlur.uniforms.t.value = this.rtO2.texture; this.mBlur.uniforms.d.value.set(0, 1.2 / this.rtO1.height); this.pass(this.mBlur, this.rtO1);
    // bloom from HDR scene light
    this.mBright.uniforms.t.value = this.rtScene.texture; this.pass(this.mBright, this.rtA);
    for (let i = 0; i < 2; i++) {
      const s = 1 + i * 1.5;
      this.mBlur.uniforms.t.value = this.rtA.texture; this.mBlur.uniforms.d.value.set(s / this.rtA.width, 0); this.pass(this.mBlur, this.rtB);
      this.mBlur.uniforms.t.value = this.rtB.texture; this.mBlur.uniforms.d.value.set(0, s / this.rtA.height); this.pass(this.mBlur, this.rtA);
    }
    const T = this.mTone.uniforms;
    T.t.value = this.rtScene.texture; T.tB.value = this.rtA.texture; T.tO.value = this.rtO1.texture; T.uExp.value = r.toneMappingExposure;
    T.uBloom.value = .55; T.uAO.value = .75; T.uMode.value = this.toneMode || 0;
    this.pass(this.mTone, this.rtLDR);
    this.mCopy.uniforms.t.value = this.rtLDR.texture; this.pass(this.mCopy, this.rtD1);
    for (let i = 0; i < 2; i++) {
      this.mBlur.uniforms.t.value = this.rtD1.texture; this.mBlur.uniforms.d.value.set((1 + i) / this.rtD1.width, 0); this.pass(this.mBlur, this.rtD2);
      this.mBlur.uniforms.t.value = this.rtD2.texture; this.mBlur.uniforms.d.value.set(0, (1 + i) / this.rtD1.height); this.pass(this.mBlur, this.rtD1);
    }
    const f = this.enc.frame, U2 = this.mFinal.uniforms;
    U2.uFocus.value = this.camera.position.distanceTo(new THREE.Vector3(0, f.cy, 0)) - f.d * .05; U2.uBand.value = f.d * .45; U2.uRange.value = f.d * 2.2;   // gentler depth of field
    U2.uNear.value = this.camera.near; U2.uFar.value = this.camera.far; U2.tD.value = this.rtD1.texture; U2.tZ.value = this.rtZ.texture;
    this.mFinal.uniforms.tS.value = this.rtLDR.texture; this.pass(this.mFinal, null);
  },

  save() { try { localStorage.setItem('living-glass.v1', JSON.stringify(this.saved)); } catch (e) { /* optional */ } },

  /** Swap habitat: dispose the old enclosure, build the new one from the Registry, restock. */
  load(id, first) {
    const veil = document.getElementById('veil'); veil.classList.add('on');
    setTimeout(() => {
      if (this.enc) this.enc.dispose();
      const hab = Registry.habitats[id]; this.hab = hab; this.species = Registry.speciesFor(id);
      this.enc = new Registry.enclosures[hab.enclosure](this, hab); Sound.setHabitat(hab, this.enc);
      const stock = this.saved.stock[id] || hab.stock;
      for (const sp of this.species) this.enc.setCount(sp.id, Math.min(sp.max, stock[sp.id] || 0));
      this.saved.hab = id; this.save();
      this.yawT = 0; this.pitchT = .04; this.zoomT = this.close ? .7 : 1; this.fit();
      document.getElementById('habName').textContent = hab.name;
      document.getElementById('habTags').textContent = hab.tags.concat(hab.params).join('  ·  ');
      document.querySelectorAll('.tank').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
      this.buildStockList(); veil.classList.remove('on');
      if (first) {
        const bad = Object.keys(Assets.status).filter(n => Assets.status[n] !== 'loaded');
        toast(bad.length ? `3D ${bad.join(', ')} model ${Assets.status[bad[0]]}. Using the simple model instead.` : 'Click the water to feed. Drag to look around.');
      }
    }, first ? 30 : 320);
  },

  resize() {
    const w = window.innerWidth, h = window.innerHeight; this.renderer.setSize(w, h, false);
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2()); this.rtScene.setSize(s.x, s.y); this.rtLDR.setSize(s.x, s.y); this.rtA.setSize(Math.ceil(s.x / 4), Math.ceil(s.y / 4)); this.rtB.setSize(Math.ceil(s.x / 4), Math.ceil(s.y / 4));
    const hx = Math.ceil(s.x / 2), hy = Math.ceil(s.y / 2); this.rtD1.setSize(hx, hy); this.rtD2.setSize(hx, hy); this.rtZ.setSize(hx, hy); this.rtO1.setSize(hx, hy); this.rtO2.setSize(hx, hy); this.mFinal.uniforms.uRes.value.set(s.x, s.y); U.uPx.value = s.y / 2;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.enc) this.fit(); },
  fit() { const f = this.enc.frame, t = Math.tan(this.camera.fov * Math.PI / 360), m = 1.07; this.dist = Math.max(f.h / 2 * m / t, f.w / 2 * m / (t * this.camera.aspect)); },
  updateCamera(dt) {
    const k = Math.min(1, dt * 5), f = this.enc.frame, calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
    this.yaw += (this.yawT + Math.sin(this.t * .11) * .025 * calm - this.yaw) * k; this.pitch += (this.pitchT + Math.sin(this.t * .07) * .008 * calm - this.pitch) * k; this.zoom += (this.zoomT - this.zoom) * k;
    const d = this.dist * this.zoom + f.d / 2, cp = Math.cos(this.pitch);
    this.camera.position.set(Math.sin(this.yaw) * cp * d, f.cy + Math.sin(this.pitch) * d, Math.cos(this.yaw) * cp * d);
    this.camera.lookAt(0, f.cy, 0); this.enc.onCamera(this.camera);
  },

  bindInput(canvas) {
    let down = null, moved = 0;
    canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; moved += Math.abs(dx) + Math.abs(dy); down.x = e.clientX; down.y = e.clientY;
      this.yawT = clamp(this.yawT - dx * .0022, -.5, .5); this.pitchT = clamp(this.pitchT + dy * .0018, -.1, .32);
    });
    canvas.addEventListener('pointerup', e => { if (down && moved < 6 && performance.now() - down.t < 500) this.feedAt(e.clientX, e.clientY); down = null; });
    canvas.addEventListener('pointercancel', () => { down = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoomT = clamp(this.zoomT * (1 + Math.sign(e.deltaY) * .08), .5, 1.3); }, { passive: false });
    let idle; const wake = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => { if (!document.querySelector('.panel.open')) document.body.classList.add('idle'); }, 7000); };
    ['pointermove', 'pointerdown', 'keydown'].forEach(n => window.addEventListener(n, wake)); wake();
    const panels = { btnTanks: 'panelTanks', btnStock: 'panelStock' };
    for (const b in panels) document.getElementById(b).addEventListener('click', () => this.togglePanel(panels[b], b));
    document.querySelectorAll('.close').forEach(c => c.addEventListener('click', () => this.togglePanel(null)));
    document.getElementById('btnFeed').addEventListener('click', () => this.feedAt());
    document.getElementById('btnView').addEventListener('click', () => this.toggleView());
    Sound.init(this); const sb = document.getElementById('btnSound'), showSound = () => { sb.textContent = Sound.on ? 'Sound on' : 'Sound off'; sb.setAttribute('aria-pressed', Sound.on); }; showSound();
    sb.addEventListener('click', () => { Sound.toggle(); showSound(); });
    window.addEventListener('keydown', e => { if ((e.key === 'm' || e.key === 'M') && !e.metaKey && !e.ctrlKey) { Sound.toggle(); showSound(); toast(Sound.on ? 'Sound on' : 'Sound off'); } });
    document.getElementById('btnFull').addEventListener('click', () => {
      const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      if (p && p.catch) p.catch(() => toast('Full screen is blocked here. Open the page in its own tab and try again.'));
    });
    window.addEventListener('keydown', e => { if (e.key === 'Escape') this.togglePanel(null); if ((e.key === 'f' || e.key === 'F') && !e.metaKey && !e.ctrlKey) this.feedAt();
      if (e.key === 'c' || e.key === 'C') this.toggleView();
      if ((e.key === 'p' || e.key === 'P') && !SAFE) { this.post = !this.post; toast(this.post ? 'Lens effects on' : 'Lens effects off'); }
      if ((e.key === 't' || e.key === 'T') && !e.metaKey && !e.ctrlKey && !SAFE) {        // compare tone curves: ACES filmic / AgX / Khronos PBR Neutral
        this.toneMode = ((this.toneMode || 0) + 1) % 3; try { localStorage.setItem('living-glass.tone', String(this.toneMode)); } catch (err) { /* optional */ }
        toast('Tone curve: ' + ['ACES filmic', 'AgX', 'PBR Neutral'][this.toneMode]); } });
  },
  /** Close-up frames the water only, the way most aquarium photos are taken. */
  toggleView() { this.close = !this.close; this.zoomT = this.close ? .7 : 1; const b = document.getElementById('btnView'); b.textContent = this.close ? 'Whole tank' : 'Close-up'; b.setAttribute('aria-pressed', this.close); },
  togglePanel(id, btn) {
    document.querySelectorAll('.panel').forEach(p => { const open = p.id === id && !p.classList.contains('open'); p.classList.toggle('open', open); p.setAttribute('aria-hidden', !open); if ('inert' in p) p.inert = !open; });
    document.querySelectorAll('#dock button[aria-expanded]').forEach(b => b.setAttribute('aria-expanded', b.id === btn && document.getElementById(id).classList.contains('open')));
  },

  /** Feed where the pointer is (or a random spot). The enclosure decides what food means. */
  feedAt(cx, cy) {
    if (!this.enc) return; const f = this.enc.frame; let x = rnd(-f.w * .3, f.w * .3);
    if (cx !== undefined) {
      this.ray.setFromCamera({ x: cx / window.innerWidth * 2 - 1, y: -(cy / window.innerHeight) * 2 + 1 }, this.camera);
      const hit = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3());
      if (hit) x = clamp(hit.x, -f.w * .46, f.w * .46);
    }
    this.enc.feed(x, rnd(-f.d * .2, f.d * .25)); Sound.feed(this.hab.food.type, x);
  },

  /* ---------- stocking rules ---------- */
  load_() { return this.species.reduce((s, sp) => s + this.enc.count(sp.id) * sp.load, 0); },
  blocked(sp) {
    const n = this.enc.count(sp.id);
    if (n >= sp.max) return sp.max === 1 ? 'One per tank' : 'Group limit reached';
    if (sp.exclusive && this.species.some(o => o.exclusive === sp.exclusive && this.enc.count(o.id) > 0)) return 'Only one betta per tank';
    if (this.load_() + sp.load > this.hab.capacity * 1.15) return 'Tank is fully stocked';
    return '';
  },
  change(sp, d) {
    const n = this.enc.count(sp.id) + d; if (n < 0 || (d > 0 && this.blocked(sp))) return;
    this.enc.setCount(sp.id, n);
    const st = {}; this.species.forEach(s => { st[s.id] = this.enc.count(s.id); }); this.saved.stock[this.hab.id] = st; this.save(); this.refreshStock();
  },

  /* ---------- UI ---------- */
  buildTankList() {
    const root = document.getElementById('tankList'), groups = {};
    Object.values(Registry.habitats).forEach(h => (groups[h.group] || (groups[h.group] = [])).push(h));
    for (const g in groups) {
      root.appendChild(el('h3', '', g)); const grid = el('div', 'tanks'); root.appendChild(grid);
      for (const h of groups[g]) {
        const b = el('button', 'tank'); b.type = 'button'; b.dataset.id = h.id; b.setAttribute('aria-pressed', 'false');
        const sw = el('span', 'sw'); sw.style.background = `linear-gradient(160deg, ${h.water.light} -40%, ${h.water.back[0]} 45%, ${h.water.fog} 100%)`;
        b.append(sw, el('span', 'tn', h.name), el('span', 'tb', h.blurb), el('span', 'tt', h.tags.join(' · ')));
        b.addEventListener('click', () => { if (h.id !== this.hab.id) this.load(h.id); });
        grid.appendChild(b);
      }
    }
  },
  buildStockList() {
    const root = document.getElementById('stockList'); root.textContent = ''; this.rows = [];
    for (const sp of this.species) {
      const row = el('div', 'sp'), info = el('div', 'spi'), warn = el('small', 'warn'), step = el('div', 'step'), out = el('output', '', '0');
      const meta = `${sp.len} cm` + (sp.min > 1 ? `  ·  group of ${sp.min}+` : '') + (sp.max === 1 ? '  ·  one only' : '')
        + (sp.asset ? (Assets.ready(sp.asset) ? '  ·  rigged 3D model' : `  ·  3D model unavailable (${Assets.status[sp.asset] || 'not loaded'})`) : '');
      info.append(el('b', '', sp.name), el('i', '', sp.latin), el('small', 'meta', meta), el('small', '', sp.note || ''), warn);
      const minus = el('button', '', '−'), plus = el('button', '', '+'); minus.type = plus.type = 'button';
      minus.setAttribute('aria-label', 'Remove one ' + sp.name); plus.setAttribute('aria-label', 'Add one ' + sp.name);
      minus.addEventListener('click', () => this.change(sp, -1)); plus.addEventListener('click', () => this.change(sp, 1));
      step.append(minus, out, plus); row.append(info, step); root.appendChild(row); this.rows.push({ sp, row, warn, out, minus, plus });
    }
    this.refreshStock();
  },
  refreshStock() {
    for (const r of this.rows) {
      const n = this.enc.count(r.sp.id), why = this.blocked(r.sp);
      r.out.textContent = n; r.minus.disabled = n === 0; r.plus.disabled = !!why; r.plus.title = why; r.row.classList.toggle('in', n > 0);
      r.warn.textContent = n > 0 && n < r.sp.min ? `Add ${r.sp.min - n} more. They need a group of ${r.sp.min}.` : (why && n === 0 ? why + '.' : '');
    }
    const pct = Math.round(this.load_() / this.hab.capacity * 100), m = document.getElementById('meter');
    m.querySelector('i').style.width = Math.min(100, pct / 1.15) + '%';
    m.dataset.state = pct > 100 ? 'over' : pct > 85 ? 'full' : 'ok';
    document.getElementById('meterText').textContent = `${pct}% stocked` + (pct > 100 ? ', overstocked' : pct > 85 ? ', near capacity' : pct < 40 ? ', lightly stocked' : '');
    document.getElementById('stockCount').textContent = this.species.reduce((s, sp) => s + this.enc.count(sp.id), 0) + ' animals';
  }
};
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
let toastT; function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 5200); }
function fatal(msg) { const f = document.getElementById('fatal'); f.textContent = msg; f.hidden = false; }

window.Vivarium = { Registry, App, patchMaterial, GB, leaf, tubePath };   // handle for extensions and the console
Assets.load().then(() => App.init(), () => App.init());
