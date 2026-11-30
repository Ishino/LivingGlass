/* =====================================================================
   BODIES — procedural animals. Each builder turns a species definition
   into a mesh whose materials expose userData.anim uniforms.
   ===================================================================== */
const FISH_DEFAULT = {
  depth: .28, width: .13, belly: 1, finFlex: .25, sil: 'fusiform', xs: 0,           // sil: body outline (see SILHOUETTES); xs 0 = outline's own cross-section
  head: { brow: .3, mouthY: 0 },                    // brow: forehead steepness 0..1; mouthY: mouth height, -1 belly .. +1 back
  barbels: null,                                     // { n, len } whiskers for catfish and loaches
  tail: { type: 'fork', len: .22, h: .3, droop: 0 },
  dorsal: { a: .36, b: .6, h: .14, sweep: .6, shape: 'tri' },
  anal: { a: .6, b: .8, h: .09, sweep: .6, shape: 'tri' },
  pelvic: { t: .42, h: .09 }, pect: { h: .11 },
  eye: { x: .1, y: .45, r: .034, iris: '#d8d0b0' }
};
function fishShape(sp) {
  const s = sp.shape || {}, o = {};
  for (const k in FISH_DEFAULT) { const d = FISH_DEFAULT[k]; o[k] = d && typeof d === 'object' ? Object.assign({}, d, s[k]) : (s[k] !== undefined ? s[k] : d); }
  if (s.barbels) o.barbels = s.barbels;
  return o;
}

/* Body silhouettes, drawn from real fish anatomy. Values at stations along the body (nose 0 -> tail base 1):
   top / bot = height of back / belly line as a share of maximum half-depth, w = half-width share. xs = cross-section
   exponent (1 ellipse, >1 tapers to a keel like angelfish and tangs, <1 rounder like armoured catfish). */
const SIL_T = [0, .02, .05, .1, .17, .25, .35, .45, .55, .65, .75, .85, .93, 1];
const SILHOUETTES = {   // deepest just behind the head (~.3), long taper into a narrow caudal peduncle
  fusiform: { xs: 1,    top: [0, .22, .40, .62, .82, .95, 1, .97, .87, .70, .51, .37, .32, .31], bot: [0, .18, .34, .55, .76, .91, .99, 1, .93, .77, .56, .39, .33, .31], w: [0, .32, .52, .74, .92, 1, .97, .86, .70, .53, .37, .25, .19, .17] },
  oval:     { xs: 1.05, top: [0, .24, .44, .66, .86, .97, 1, .96, .87, .71, .53, .38, .32, .31], bot: [0, .18, .36, .58, .80, .93, .99, 1, .95, .81, .59, .40, .33, .31], w: [0, .36, .57, .78, .93, 1, .97, .88, .74, .57, .41, .28, .21, .18] },
  disc:     { xs: 1.2,  top: [0, .10, .22, .42, .66, .86, .98, 1, .97, .87, .68, .42, .27, .24], bot: [0, .12, .26, .46, .68, .87, .98, 1, .98, .88, .70, .42, .27, .24], w: [0, .25, .45, .68, .86, .98, 1, .95, .84, .68, .50, .32, .22, .19] },
  // measured from a photo of P. scalare: high snout, straight shallow forehead, steep throat, back line falling to a low tail stalk
  diamond:  { xs: 1.2,  top: [.51, .53, .56, .61, .68, .77, .87, .96, .98, .82, .58, .30, .10, .02], bot: [-.51, -.41, -.27, -.02, .32, .71, .98, 1, .90, .80, .69, .62, .58, .57], w: [0, .25, .45, .68, .86, .98, 1, .95, .84, .68, .50, .32, .22, .19] },
  tang:     { xs: 1.15, top: [0, .12, .28, .52, .76, .92, 1, .99, .96, .89, .76, .55, .38, .32], bot: [0, .14, .30, .52, .74, .90, .98, 1, .98, .91, .78, .56, .38, .32], w: [0, .28, .48, .70, .88, .98, 1, .94, .84, .68, .50, .32, .22, .19] },
  carp:     { xs: 1,    top: [0, .20, .38, .60, .80, .94, 1, .98, .90, .76, .58, .42, .35, .33], bot: [0, .16, .32, .52, .72, .88, .97, 1, .95, .82, .62, .44, .35, .33], w: [0, .34, .54, .75, .91, 1, .98, .90, .76, .59, .43, .30, .23, .20] },
  fancy:    { xs: .95,  top: [0, .26, .46, .68, .86, .97, 1, .96, .86, .70, .50, .36, .30, .28], bot: [0, .24, .46, .70, .88, .98, 1, .98, .90, .74, .52, .36, .30, .28], w: [0, .40, .62, .82, .95, 1, .97, .90, .77, .60, .43, .30, .23, .20] },
  betta:    { xs: 1,    top: [0, .18, .34, .54, .74, .88, .97, 1, .97, .88, .74, .59, .51, .49], bot: [0, .24, .44, .64, .82, .94, 1, .98, .92, .80, .65, .53, .49, .49], w: [0, .30, .50, .72, .90, 1, .98, .90, .78, .64, .50, .38, .30, .26] },
  cory:     { xs: .85,  top: [0, .22, .42, .66, .88, .99, 1, .94, .82, .66, .50, .38, .33, .31], bot: [0, .30, .52, .72, .86, .94, .98, 1, .95, .82, .62, .42, .34, .31], w: [0, .45, .66, .84, .96, 1, .96, .86, .71, .55, .40, .28, .21, .18] },
  pleco:    { xs: .8,   top: [0, .16, .30, .48, .66, .82, .94, 1, .96, .85, .70, .52, .40, .35], bot: [0, .40, .65, .82, .92, .97, 1, 1, .96, .85, .68, .50, .39, .35], w: [0, .55, .78, .92, 1, 1, .94, .83, .68, .53, .40, .29, .21, .18] },
  goby:     { xs: .95,  top: [0, .30, .50, .70, .85, .94, 1, 1, .96, .88, .76, .61, .50, .46], bot: [0, .25, .45, .65, .80, .90, .97, 1, .97, .90, .78, .63, .51, .46], w: [0, .45, .68, .85, .95, 1, .98, .91, .80, .68, .54, .41, .32, .27] },
  eel:      { xs: 1,    top: [0, .35, .55, .75, .88, .95, 1, 1, 1, .98, .92, .80, .62, .50], bot: [0, .35, .55, .75, .88, .95, 1, 1, 1, .98, .92, .80, .62, .50], w: [0, .40, .60, .80, .92, 1, 1, .98, .95, .90, .80, .66, .50, .40] },
  stick:    { xs: 1,    top: [0, .25, .45, .65, .80, .92, 1, 1, .95, .80, .55, .32, .20, .18], bot: [0, .25, .45, .65, .80, .92, 1, 1, .95, .80, .55, .32, .20, .18], w: [0, .40, .60, .78, .90, 1, 1, .95, .82, .62, .40, .24, .16, .14] }
};
/** Smooth curve through stations without overshoot (monotone cubic / PCHIP). */
function pchip(X, Y) {
  const n = X.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  }
  return t => {
    t = clamp(t, 0, 1); let i = 0; while (i < n - 2 && t > X[i + 1]) i++;
    const h = X[i + 1] - X[i], s = (t - X[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * Y[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * Y[i + 1] + (s3 - s2) * h * m[i + 1];
  };
}
/** Side profile and cross-section from the species' silhouette. Back and belly lines meet at the mouth. */
function fishProfile(sp, S) {
  const L = sp.len, Hh = L * S.depth / 2, Wh = L * S.width / 2, K = L * S.depth * Math.max(1, S.belly);
  const sil = SILHOUETTES[S.sil] || SILHOUETTES.fusiform, xs = S.xs || sil.xs;
  const up = pchip(SIL_T, sil.top), lo = pchip(SIL_T, sil.bot), wf = pchip(SIL_T, sil.w);
  const mo = S.head.mouthY * Hh * .8, fade = t => 1 - smooth(0, .3, t);
  const top = t => mo * fade(t) + Hh * up(t), bot = t => mo * fade(t) - Hh * S.belly * lo(t), ww = t => Wh * wf(t);
  const section = (sy, cz) => Math.sign(cz) * Math.pow(Math.abs(cz), xs) * (1 - .18 * sy - .06 * sy * sy);
  const zAt = (t, y) => {
    const m = (top(t) + bot(t)) / 2, h = Math.max(1e-4, (top(t) - bot(t)) / 2), sy = clamp((y - m) / h, -1, 1);
    return ww(t) * section(sy, Math.sqrt(1 - sy * sy));
  };
  return { L, Hh, Wh, K, top, bot, ww, zAt, mo, section };
}
function fishEye(sp, S, P) {
  const e = S.eye, t = e.x, r = e.r * sp.len, m = (P.top(t) + P.bot(t)) / 2, h = (P.top(t) - P.bot(t)) / 2;
  const y = clamp((.5 - e.y) * P.K, m - h * .62, m + h * .62);
  return { x: P.L * (.5 - t), y, z: P.zAt(t, y), r, u: t, v: .5 - y / P.K };
}

/** Flank texture (colour) and a scale map (roughness in G, metalness in B) for the reflective guanine scales. */
function paintFish(sp, S, E) {
  const W = 512, H = 256, cv = mkCanvas(W, H), g = cv.getContext('2d'), R = RNG(hashStr(sp.id));
  const blob = (x, y, rx, ry, c, a = 1, hard = .55) => {
    g.save(); g.translate(x * W, y * H); g.scale(rx * W, ry * H);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, c); gr.addColorStop(hard, c); gr.addColorStop(1, rgba(c, 0));
    g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
  };
  const ry = r => r * H / (S.depth * Math.max(1, S.belly));
  g.fillStyle = '#888888'; g.fillRect(0, 0, W, H);
  let ownScales = false;
  for (const op of sp.paint) {
    const k = op[0];
    if (k === 'grad') {
      const gr = g.createLinearGradient(0, 0, 0, H), n = op.length - 1;
      for (let i = 1; i <= n; i++) gr.addColorStop(n === 1 ? 0 : .1 + .8 * (i - 1) / (n - 1), op[i]);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    } else if (k === 'blob') blob(op[1], op[2], op[3], op[4], op[5], op[6], op[7]);
    else if (k === 'vbars') {
      const [, xs, w, c, a = 1, y0 = 0, y1 = 1, slant = 0] = op;
      for (const x0 of xs) {                                            // bars wobble a little, like real pigment bands
        g.globalAlpha = a; g.fillStyle = c; g.beginPath();
        for (let i = 0; i <= 16; i++) { const yy = lerp(y0, y1, i / 16), x = x0 + slant * (yy - .5), wob = (noise3(x0 * 9, yy * 4, 1) - .5) * w * .8; g.lineTo((x - w + wob) * W, yy * H); }
        for (let i = 16; i >= 0; i--) { const yy = lerp(y0, y1, i / 16), x = x0 + slant * (yy - .5), wob = (noise3(x0 * 9 + 3, yy * 4, 2) - .5) * w * .8; g.lineTo((x + w + wob) * W, yy * H); }
        g.fill();
      }
      g.globalAlpha = 1;
    } else if (k === 'spots') {
      const [, n, r0, r1, c, a = 1, x0 = 0, x1 = 1, y0 = 0, y1 = 1] = op;
      g.fillStyle = c; g.globalAlpha = a;
      for (let i = 0; i < n; i++) { const r = lerp(r0, r1, R()); g.beginPath(); g.ellipse(lerp(x0, x1, R()) * W, lerp(y0, y1, R()) * H, r * W, ry(r) * R.range(.7, 1.1), R() * 3, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    } else if (k === 'scales') ownScales = true;
  }
  if ('filter' in g) {                                                 // soften clip-art edges in the pattern
    const tmp = mkCanvas(W, H), tg = tmp.getContext('2d'); tg.filter = 'blur(2px)'; tg.drawImage(cv, 0, 0); g.drawImage(tmp, 0, 0);
  }
  for (let i = 0; i < 160; i++) blob(R(), R(), R.range(.02, .07), R.range(.04, .14), R() < .5 ? '#ffffff' : '#000000', R.range(.03, .07), .2);   // mottling
  const scaled = !sp.smooth, x0 = Math.round(.21 * W);
  if (scaled) {                                                        // scale pockets: each one slightly different, darker rims
    const ea = ownScales ? .11 : .07;
    for (let y = -4, row = 0; y < H + 8; y += 8, row++) for (let x = x0 + (row % 2) * 5; x < W + 10; x += 10) {
      const v = R(); g.fillStyle = v < .5 ? `rgba(0,0,0,${(.5 - v) * .14})` : `rgba(255,255,255,${(v - .5) * .14})`;
      g.beginPath(); g.ellipse(x - 2, y, 5.5, 4.4, 0, 0, TAU); g.fill();
      g.strokeStyle = `rgba(0,0,0,${ea})`; g.lineWidth = 1.3; g.beginPath(); g.arc(x, y, 6, -1.1, 1.1); g.stroke();
    }
  }
  blob(.45, .36, .42, .1, '#ffffff', sp.sheen === undefined ? .14 : sp.sheen);
  blob(.5, .97, .6, .16, '#ffffff', .2);
  blob(.5, .02, .6, .12, '#000000', .24);
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3; g.beginPath(); g.ellipse(.17 * W, .5 * H, .055 * W, .3 * H, 0, -1.2, 1.2); g.stroke();     // gill cover
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2; g.beginPath(); g.ellipse(.163 * W, .5 * H, .055 * W, .3 * H, 0, -1.15, 1.15); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.22)'; for (let x = .24; x < .96; x += .016) { g.beginPath(); g.arc(x * W, (.46 + .03 * Math.pow((x - .24) / .72, 2)) * H, 1.1, 0, TAU); g.fill(); }  // lateral line pores
  const ex = E.u * W, ey = (1 - E.v) * H, er = E.r / sp.len;
  g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(ex, ey, er * W * 1.25, ry(er) * 1.25, 0, 0, TAU); g.fill();     // eye socket

  const rc = mkCanvas(W, H), rg = rc.getContext('2d');
  rg.fillStyle = 'rgb(0,120,100)'; rg.fillRect(0, 0, W, H);
  if (scaled) for (let y = -4, row = 0; y < H + 8; y += 8, row++) for (let x = x0 + (row % 2) * 5; x < W + 10; x += 10) {
    const v = R(); rg.fillStyle = `rgb(0,${70 + v * 50 | 0},${130 + v * 110 | 0})`; rg.beginPath(); rg.ellipse(x - 2, y, 5, 4, 0, 0, TAU); rg.fill();
    rg.strokeStyle = 'rgb(0,175,50)'; rg.lineWidth = 1.4; rg.beginPath(); rg.arc(x, y, 6, -1.1, 1.1); rg.stroke();
  }
  rg.fillStyle = 'rgb(0,95,150)'; rg.beginPath(); rg.ellipse(.15 * W, .55 * H, .06 * W, .3 * H, 0, 0, TAU); rg.fill();   // shiny gill plate
  const rm = new THREE.CanvasTexture(rc); rm.anisotropy = 4;

  const bc = mkCanvas(W, H), b = bc.getContext('2d');                  // height map
  b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  if (scaled) {
    b.lineWidth = 2.2;
    for (let y = 0, row = 0; y < H + 8; y += 8, row++) for (let x = x0 + (row % 2) * 5; x < W + 10; x += 10) {
      b.strokeStyle = 'rgba(0,0,0,.5)'; b.beginPath(); b.arc(x, y, 6, -1.2, 1.2); b.stroke();
      b.strokeStyle = 'rgba(255,255,255,.45)'; b.beginPath(); b.arc(x - 2.2, y, 6, -1.2, 1.2); b.stroke();
    }
  }
  b.strokeStyle = 'rgba(0,0,0,.8)'; b.lineWidth = 4; b.beginPath(); b.ellipse(.17 * W, .5 * H, .055 * W, .3 * H, 0, -1.2, 1.2); b.stroke();
  b.strokeStyle = 'rgba(255,255,255,.7)'; b.lineWidth = 3; b.beginPath(); b.ellipse(.155 * W, .5 * H, .055 * W, .3 * H, 0, -1.15, 1.15); b.stroke();
  return { map: canvasTex(cv), bump: canvasTex(bc), rm, canvas: cv };
}

/** Fin membrane: segmented rays that fork towards the tip, thin translucent webbing between them, a frayed edge. */
let _finTex = null;
function finTex() {
  if (_finTex) return _finTex;
  const cv = mkCanvas(128, 256), g = cv.getContext('2d'), R = RNG(5);
  const gr = g.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.88)'); gr.addColorStop(.5, 'rgba(255,255,255,.5)'); gr.addColorStop(.9, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,.12)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
  for (let x = 3; x < 128; x += 6) {
    const fork = 256 * R.range(.3, .5), dx = R.range(1.2, 2.2), draw = (x0, y0, x1, y1, w) => {
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = 'rgba(30,30,30,.35)'; g.lineWidth = w * .45; g.beginPath(); g.moveTo(x0 + w * .5, y0); g.lineTo(x1 + w * .5, y1); g.stroke();
    };
    draw(x, 256, x, fork, 1.8);
    draw(x, fork, x - dx, 0, 1.2); draw(x, fork, x + dx, 0, 1.2);
    g.fillStyle = 'rgba(0,0,0,.25)'; for (let y = 250; y > 0; y -= R.range(9, 14)) g.fillRect(x - 1.5, y, 3.5, 1);     // ray segments
  }
  g.globalCompositeOperation = 'destination-out';
  for (let x = 0; x < 128; x += 6) { g.beginPath(); g.ellipse(x, 0, 2.4, 4 + R() * 12, 0, 0, TAU); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  _finTex = new THREE.CanvasTexture(cv); _finTex.colorSpace = THREE.SRGBColorSpace; _finTex.anisotropy = 4;
  return _finTex;
}

let _eyeGeo = null;
/** Eye: a real ball whose pole faces outwards; the texture is rings around that pole (pupil, iris, limbal ring). Glossy cornea via clearcoat. */
function eyeGeo() {
  if (_eyeGeo) return _eyeGeo;
  const a = new THREE.SphereGeometry(1, 20, 14); a.rotateX(Math.PI / 2);
  const b = new THREE.SphereGeometry(1, 20, 14); b.rotateX(-Math.PI / 2);
  return (_eyeGeo = [b, a]);
}
function eyeMat(iris) {
  const cv = mkCanvas(64, 128), g = cv.getContext('2d'), R = RNG(hashStr(iris));
  g.fillStyle = '#0d0c0a'; g.fillRect(0, 0, 64, 128);
  const ig = g.createLinearGradient(0, 18, 0, 46); ig.addColorStop(0, iris); ig.addColorStop(.7, iris); ig.addColorStop(1, '#1a1612');
  g.fillStyle = ig; g.fillRect(0, 18, 64, 28);
  for (let i = 0; i < 70; i++) { g.fillStyle = R() < .5 ? 'rgba(255,240,200,.35)' : 'rgba(0,0,0,.3)'; g.fillRect(R() * 64, 18 + R() * 26, 1, 2 + R() * 8); }
  g.fillStyle = '#020202'; g.fillRect(0, 0, 64, 18);
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 17, 64, 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return patchMaterial(new THREE.MeshPhysicalMaterial({ map: t, roughness: .35, metalness: .1, clearcoat: 1, clearcoatRoughness: .03 }));
}

function flankSampler(cv) {
  try {
    const W = cv.width, H = cv.height, d = cv.getContext('2d').getImageData(0, 0, W, H).data;
    if (!d || d.length !== W * H * 4) return null;
    const lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); };
    return (u, v) => { const x = clamp(Math.round(u * (W - 1)), 0, W - 1), y = clamp(Math.round(v * (H - 1)), 0, H - 1), i = (y * W + x) * 4; return [lin(d[i]), lin(d[i + 1]), lin(d[i + 2])]; };
  } catch (e) { return null; }
}

function buildFishGeo(sp, S, P, flank) {
  const L = sp.len, gb = new GB(), NS = 40, NR = 24, samp = flank ? flankSampler(flank) : null, pat = sp.finPattern === undefined ? .35 : sp.finPattern;
  const UV = (x, y) => [.5 - x / L, .5 + y / P.K];
  let prev = null;
  for (let i = 0; i <= NS; i++) {                                    // lofted body
    const t = Math.pow(i / NS, 1.1), x = L * (.5 - t), tp = P.top(t), bt = P.bot(t), m = (tp + bt) / 2, h = (tp - bt) / 2, w = P.ww(t), ring = [];
    for (let j = 0; j < NR; j++) {
      const a = j / NR * TAU, sy = Math.sin(a), cz = Math.cos(a), y = m + h * sy;
      const z = w * P.section(sy, cz), uv = UV(x, y);
      ring.push(gb.v(x, y, z, uv[0], uv[1], 1, 1, 1));
    }
    if (prev) for (let j = 0; j < NR; j++) { const k = (j + 1) % NR; gb.quad(prev[j], prev[k], ring[k], ring[j]); }
    prev = ring;
  }
  if (S.barbels) {                                                    // whiskers at the mouth
    const B = S.barbels, v0 = gb.p.length / 3;
    for (let k = 0; k < B.n; k++) {
      // hang from the lips: mostly downwards, a little forwards and outwards
      const side = k % 2 ? 1 : -1, row = k >> 1, bx = L * .485 - row * L * .02, by = P.mo - P.Hh * (.08 + row * .1), bz = side * P.Wh * (.15 + row * .18), bl = L * B.len * (1 - row * .15), pts = [];
      for (let i = 0; i <= 5; i++) { const s = i / 5; pts.push([bx + s * bl * (B.fwd || .3), by - s * bl * .85 + s * s * bl * .15, bz + side * s * bl * .35]); }
      tubePath(gb, pts, pts.map((_, i) => L * .0065 * (1 - i / 6.5)), () => [1, 1, 1], 5);
    }
    for (let i = v0; i < gb.p.length / 3; i++) { gb.uv[i * 2] = .02; gb.uv[i * 2 + 1] = .45; }
  }
  const finStart = gb.i.length, FC = sp.fins || {}, defc = sp.fin || ['#c8d0d0', '#f0f4f4'];
  const cols = n => (FC[n] || defc).map(rgb);
  const grid = (nu, nv, pos, cc, flexK = 1, pleat = 0, at = null) => {
    const ids = [];
    for (let u = 0; u <= nu; u++) for (let v = 0; v <= nv; v++) {
      const fv = v / nv, Q = pos(u / nu, fv), sc = samp && at ? samp(at[0](u / nu), at[1](u / nu)) : null;
      const c = sc ? mix3(mix3(cc[0], sc, pat), cc[1], Math.pow(fv, 1.6) * (1 - .6 * pat)) : mix3(cc[0], cc[1], Math.pow(fv, 1.3));
      ids.push(gb.v(Q[0], Q[1], Q[2] + (pleat ? Math.cos(u * Math.PI) * fv * Q[3] * pleat : 0), u / nu, fv, c[0], c[1], c[2], fv * Q[3] * S.finFlex * flexK));
    }
    for (let u = 0; u < nu; u++) for (let v = 0; v < nv; v++) { const a = u * (nv + 1) + v; gb.quad(ids[a], ids[a + nv + 1], ids[a + nv + 2], ids[a + 1]); }
  };
  const T = S.tail, t1 = P.top(1), b1 = P.bot(1), m1 = (t1 + b1) / 2, ph = (t1 - b1) / 2, tl = L * T.len, th = L * T.h / 2;
  grid(18, 8, (u, v) => {                                            // caudal fin, pleated like a real fan of rays
    const s = u * 2 - 1, as = Math.abs(s);
    const Lr = T.type === 'lyre' ? tl * (1 + .05 * as + .55 * Math.pow(as, 7)) : T.type === 'fork' ? tl * (.45 + .55 * Math.pow(as, 1.4)) : T.type === 'round' ? tl * Math.sqrt(Math.max(.05, 1 - .55 * s * s)) : T.type === 'veil' ? tl * (.8 + .2 * Math.cos(s * 2.2)) : tl * (1 + .06 * as);
    return [-L / 2 - v * Lr + L * .015, m1 + s * lerp(ph * .95, th, Math.pow(v, .8)) - T.droop * v * v * tl, 0, Lr];
  }, cols('tail'), 1, .025, [() => .985, u => .5 - (u * 2 - 1) * .4]);
  const medFin = (d, sgn, cc) => grid(d.shape === 'trail' ? 20 : 14, 6, (u, v) => {     // dorsal (sgn 1) and anal (sgn -1)
    const t = lerp(d.a, d.b, u), base = sgn > 0 ? P.top(t) - P.Hh * .03 : P.bot(t) + P.Hh * .03;
    if (d.shape === 'trail') {
      const edge = (sgn > 0 ? 1 : S.belly) * P.Hh * lerp(d.e0, d.e1, u), h = Math.max(L * .015, edge - sgn * base) * Math.min(1, u * 5 + .08);
      return [L * (.5 - t) - v * h * d.sweep, base + sgn * v * h, 0, h];
    }
    const hs = d.shape === 'low' ? Math.pow(Math.sin(Math.PI * clamp(u * .9 + .05, 0, 1)), .4)
      : d.shape === 'sail' ? Math.pow(Math.sin(Math.PI * Math.pow(u, .8)), .5) * (.7 + .5 * u)
        : Math.pow(1 - u, .6) * Math.pow(Math.min(1, u * 6 + .15), .5);
    const h = L * d.h * hs;
    return [L * (.5 - t) - v * h * d.sweep, base + sgn * v * h, 0, h];
  }, cc, 1, .03, [u => lerp(d.a, d.b, u), () => sgn > 0 ? .05 : .95]);
  if (S.dorsal.h > 0) medFin(S.dorsal, 1, cols('dorsal'));
  if (S.anal.h > 0) medFin(S.anal, -1, cols('anal'));
  for (const side of [-1, 1]) {                                      // paired fins
    const pt = S.pelvic.t, phh = L * S.pelvic.h, py0 = P.bot(pt) * .85, pz0 = P.ww(pt) * .4;
    const pw = L * (S.pelvic.w || .04);
    const pd = S.pelvic.dir || [.6, .8];
    if (phh > 0) grid(3, 6, (u, v) => [L * (.5 - pt) - u * pw * (1 - v * .7) - v * phh * pd[0], py0 - v * phh * pd[1], side * (pz0 + v * phh * .2), phh], cols('pelvic'));
    const qt = .26, qh = L * S.pect.h, qm = (P.top(qt) + P.bot(qt)) / 2 - (P.top(qt) - P.bot(qt)) * .14, qz0 = P.zAt(qt, qm) * .92;
    if (qh > 0) grid(5, 5, (u, v) => [L * (.5 - qt) - v * qh * .85, qm + (u - .5) * qh * .5 * (.35 + v), side * (qz0 + v * qh * .45), qh], cols('pect'), 1.6);
  }
  const geo = gb.build('aFlex');
  geo.addGroup(0, finStart, 0); geo.addGroup(finStart, gb.i.length - finStart, 1);
  return geo;
}

Registry.body('fish', function (sp) {
  let c = sp._c;
  if (!c) {
    const S = fishShape(sp), P = fishProfile(sp, S), E = fishEye(sp, S, P), t = paintFish(sp, S, E);
    c = sp._c = { geo: buildFishGeo(sp, S, P, t.canvas), map: t.map, bump: t.bump, rm: t.rm, eye: E, eyeMat: eyeMat(S.eye.iris) };
  }
  const u = { uPhase: { value: rnd(TAU) }, uAmp: { value: sp.wag || .11 }, uLen: { value: sp.len }, uFin: { value: 1 }, uSheen: { value: C(sp.sheenColor || '#cfeaff').multiplyScalar(sp.sheenK || .16) } };
  const body = patchMaterial(new THREE.MeshPhysicalMaterial({
    map: c.map, bumpMap: c.bump, bumpScale: sp.len * .006, roughnessMap: c.rm, metalnessMap: c.rm,
    roughness: (sp.rough === undefined ? .42 : sp.rough) / .47, metalness: (sp.metal === undefined ? .12 : sp.metal) / .6,
    clearcoat: .35, clearcoatRoughness: .3, side: THREE.DoubleSide
  }), { swim: true, skin: true, uniforms: u });
  body.color.setScalar(rnd(.9, 1.04));
  const fin = patchMaterial(new THREE.MeshStandardMaterial({ map: finTex(), vertexColors: true, transparent: true, opacity: sp.finOpacity === undefined ? .85 : sp.finOpacity, alphaTest: .03, roughness: .4, depthWrite: false, side: THREE.DoubleSide }), { swim: true, fin: true, uniforms: u });
  const m = new THREE.Mesh(c.geo, [body, fin]); m.castShadow = true; m.rotation.order = 'YZX'; m.userData.anim = u;
  const E = c.eye, [gl, gr] = eyeGeo();
  for (const side of [-1, 1]) {
    const em = new THREE.Mesh(side < 0 ? gl : gr, c.eyeMat); em.position.set(E.x, E.y, side * (E.z - E.r * .3)); em.scale.set(E.r, E.r, E.r * .8); m.add(em);
  }
  return m;
});

/** Shrimp and prawns: curled segmented body, tail fan, antennae, walking legs and fluttering swimmerets. */
function buildShrimpGeo(sp) {
  const L = sp.len, K = sp.shrimp, gb = new GB(), base = rgb(K.body), leg = rgb(K.legs || K.body), bands = (K.bands || []).map(b => [b[0], b[1], rgb(b[2])]);
  const colAt = t => { for (const b of bands) if (t >= b[0] && t <= b[1]) return b[2]; return base; };
  const spine = t => {
    if (t < .42) return [L * (.5 - t), 0, 0, 1];
    const a = (t - .42) / .58 * 1.15, Rr = L * .58 / 1.15;
    return [L * .08 - Rr * Math.sin(a), -Rr * (1 - Math.cos(a)), -Math.sin(a), Math.cos(a)];
  };
  let prev = null; const NS = 18, NR = 8;
  for (let i = 0; i <= NS; i++) {
    const t = i / NS, s = spine(t), k = t < .1 ? Math.pow(t / .1, .6) : t < .42 ? 1 : lerp(.92, .34, (t - .42) / .58);
    const r = L * .085 * k * (t > .42 ? 1 + .07 * Math.pow(Math.sin((t - .42) / .58 * 6 * Math.PI), 2) : 1), c = colAt(t), ring = [];
    for (let j = 0; j < NR; j++) { const a = j / NR * TAU, cs = Math.cos(a) * r, sn = Math.sin(a) * r * .72; ring.push(gb.v(s[0] + s[2] * cs, s[1] + s[3] * cs, sn, t, j / NR, c[0], c[1], c[2])); }
    if (prev) for (let j = 0; j < NR; j++) { const k2 = (j + 1) % NR; gb.quad(prev[j], prev[k2], ring[k2], ring[j]); }
    prev = ring;
  }
  const end = spine(1), tc = colAt(.98);
  for (let f = -2; f <= 2; f++) {                                    // tail fan
    const a = f * .32;
    tubePath(gb, [[end[0], end[1], 0], [end[0] - L * .09 * Math.cos(a) + end[2] * L * .02, end[1] - L * .08, L * .09 * Math.sin(a)]], [L * .03, L * .012], () => tc, 4);
  }
  tubePath(gb, [[L * .46, L * .05, 0], [L * .62, L * .075, 0]], [L * .02, L * .003], () => base, 4);    // rostrum
  const dark = rgb('#0b0b0b');
  for (const side of [-1, 1]) {
    tubePath(gb, [[L * .42, L * .04, side * L * .04], [L * .44, L * .055, side * L * .075]], [L * .022, L * .026], () => dark, 5);        // eye
    const an = [];
    for (let i = 0; i <= 6; i++) { const s = i / 6; an.push([L * .45 + s * L * .55, L * .03 + Math.sin(s * 2.2) * L * .3, side * (L * .03 + s * L * .45)]); }
    tubePath(gb, an, an.map((_, i) => L * .008 * (1 - i / 7)), () => rgb(K.antennae || K.legs || K.body), 3, t => t * L * .12);            // antenna
    tubePath(gb, [[L * .45, 0, side * L * .02], [L * .62, L * .08, side * L * .1], [L * .78, L * .05, side * L * .16]], [L * .006, L * .005, L * .002], () => leg, 3, t => t * L * .05);
    for (let k = 0; k < 5; k++) {                                    // walking legs
      const x = L * (.36 - k * .055);
      tubePath(gb, [[x, -L * .05, side * L * .03], [x + L * .02, -L * .13, side * L * .11], [x - L * .01, -L * .22, side * L * .13]], [L * .009, L * .007, L * .004], () => leg, 3, t => t * L * .035);
    }
    for (let k = 0; k < 5; k++) {                                    // swimmerets
      const s = spine(.46 + k * .09);
      tubePath(gb, [[s[0], s[1] - L * .05, side * L * .02], [s[0] - L * .02, s[1] - L * .13, side * L * .035]], [L * .012, L * .004], () => leg, 3, t => t * L * .09);
    }
  }
  return gb.build('aFlex');
}
Registry.body('shrimp', function (sp) {
  if (!sp._c) sp._c = { geo: buildShrimpGeo(sp) };
  const u = { uPhase: { value: rnd(TAU) }, uAmp: { value: 0 }, uLen: { value: sp.len }, uFin: { value: 1 } };
  const mat = patchMaterial(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, metalness: .05, clearcoat: .6, clearcoatRoughness: .2, transparent: true, opacity: sp.shrimp.opacity || .93, side: THREE.DoubleSide }), { swim: true, fin: true, uniforms: u });
  const m = new THREE.Mesh(sp._c.geo, mat); m.castShadow = true; m.rotation.order = 'YZX'; m.userData.anim = u;
  return m;
});
