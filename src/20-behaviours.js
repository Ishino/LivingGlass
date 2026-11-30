/* =====================================================================
   BEHAVIOURS — how an animal moves. A behaviour only talks to the
   enclosure context (ctx): bounds, surfaceY(), solids, food, anchors.
   ===================================================================== */

/** Body volume as a capsule along the spine: half-length and radius, fins included where they stick out. */
function capsuleOf(sp, len) {
  if (sp.cap) return { half: len * sp.cap[0], rad: len * sp.cap[1] };          // explicit volume for rigged models
  if (sp.body === 'shrimp') return { half: len * .32, rad: len * .14 };
  const s = sp.shape || {}, d = (s.depth || .28) * Math.max(1, s.belly || 1), w = s.width || .13;
  const fins = Math.max((s.dorsal && s.dorsal.h) || .14, (s.anal && s.anal.h) || .09) * .45, tail = ((s.tail && s.tail.len) || .22) * .45;
  return { half: len * (.36 + tail * .5), rad: len * Math.max(d * .5 * .9 + fins * .5, w * .5) };
}

/** A shoal's shared wandering point. Members steer to it plus a personal offset. */
class School {
  constructor(ctx, sp) { this.ctx = ctx; this.sp = sp; this.wait = 0; this.pick(); this.x = this.tx; this.y = this.ty; this.z = this.tz; }
  pick() {
    const b = this.ctx.bounds, sp = this.sp, m = sp.len * sp.school + 2;
    this.tx = rnd(b.x0 + m, b.x1 - m); this.tz = rnd(b.z0 + m * .6, b.z1 - m * .6);
    this.ty = lerp(b.yLo, b.yHi, rnd(sp.zone[0], sp.zone[1]));
  }
  update(dt) {
    if (this.wait > 0) { this.wait -= dt; return; }
    const dx = this.tx - this.x, dy = this.ty - this.y, dz = this.tz - this.z, d = Math.hypot(dx, dy, dz);
    if (d < 3) { this.wait = rnd(.5, 4); this.pick(); return; }
    const k = Math.min(1, this.sp.speed * this.sp.len * .75 * dt / d);
    this.x += dx * k; this.y += dy * k; this.z += dz * k;
  }
}

/** Free swimmer: heading-based steering, burst-and-glide, shoaling, homing, hovering, food chasing. */
class Swimmer {
  constructor(ctx, sp, mesh) {
    this.ctx = ctx; this.sp = sp; this.mesh = mesh; this.len = sp.len * mesh.scale.x; this.anim = mesh.userData.anim; this.cap = capsuleOf(sp, this.len);
    this.mates = ctx.group(sp.id); this.school = sp.school ? ctx.school(sp) : null;
    this.home = sp.home ? ctx.anchor(sp.home) : null;
    this.depth = (sp.shape && sp.shape.depth) || .28;
    const p = this.pick(); this.x = p[0]; this.y = p[1]; this.z = p[2];
    if (this.school) { this.x = this.school.x + rnd(-6, 6); this.y = this.school.y + rnd(-3, 3); this.z = this.school.z + rnd(-4, 4); }
    const t = this.pick(); this.tx = t[0]; this.ty = t[1]; this.tz = t[2];
    this.yaw = rnd(TAU); this.pitch = 0; this.roll = 0; this.speed = 0;
    this.timer = rnd(4, 10); this.pause = 0; this.full = rnd(0, 1.5); this.bt = rnd(TAU); this.offT = 0; this.ox = this.oy = this.oz = 0;
    // hero behaviours (rigged body plays the matching clips): flare at intruders or now and then,
    // rise to gulp air (labyrinth fish), rest with drooping fins in long pauses
    this.flaring = 0; this.flareCd = rnd(4, 10); this.flareT = rnd(20, 60); this.near = null; this.nearD = 1e9;
    this.air = false; this.gulp = 0; this.breathT = rnd(40, 120); this.lowT = 0; this.resting = false;
  }
  heroTick(dt) {
    const sp = this.sp, L = this.len;
    this.flareCd -= dt; this.flareT -= dt; if (this.flaring > 0) this.flaring -= dt;
    if (this.flaring <= 0 && this.flareCd <= 0 && (this.flareT <= 0 || this.nearD < 2.2 * L)) {
      this.flaring = rnd(3, 5); this.flareCd = this.flaring + rnd(10, 22); this.flareT = rnd(20, 60);
    }
    if (sp.labyrinth) {
      if (this.gulp > 0) { this.gulp -= dt; if (this.gulp <= 0) { this.gulp = 0; this.breathT = rnd(60, 180); } }
      else if (!this.air) { this.breathT -= dt; if (this.breathT <= 0) this.air = true; }
    }
    this.lowT = this.speed < L * .3 ? this.lowT + dt : 0;
    this.resting = this.lowT > 4 && !this.air && this.gulp <= 0;
  }
  pick() {
    const b = this.ctx.bounds, sp = this.sp, m = this.len * .8 + 1; let x = 0, y = 0, z = 0;
    for (let k = 0; k < 8; k++) {
      if (this.home) { const r = sp.homeR || 10; x = this.home.x + rnd(-1, 1) * r; z = this.home.z + rnd(-1, 1) * r * .6; y = this.home.y + rnd(-.2, 1) * r * .6; }
      else { x = rnd(b.x0 + m, b.x1 - m); z = rnd(b.z0 + m, b.z1 - m); y = lerp(b.yLo, b.yHi, rnd(sp.zone[0], sp.zone[1])); }
      x = clamp(x, b.x0 + m, b.x1 - m); z = clamp(z, b.z0 + m, b.z1 - m); y = clamp(y, this.ctx.surfaceY(x, z) + this.len * .5, b.yHi);
      if (!this.ctx.inSolid(x, y, z, this.len * .6)) break;
    }
    return [x, y, z];
  }
  update(dt) {
    const ctx = this.ctx, sp = this.sp, L = this.len, b = ctx.bounds; let gx, gy, gz, boost = 1, seeking = false;
    this.full -= dt;
    const f = this.full <= 0 ? ctx.food.nearest(this.x, this.y, this.z, false) : null;
    if (f) {
      gx = f.x; gy = f.y; gz = f.z; boost = 1.9; seeking = true;
      if (Math.hypot(gx - this.x, gy - this.y, gz - this.z) < L * .5 + .8) { ctx.food.eat(f); this.full = rnd(.6, 2.4); }
    } else if (this.school) {
      const s = this.school; this.offT -= dt;
      if (this.offT < 0) { const r = sp.school * L; this.ox = rnd(-1, 1) * r; this.oy = rnd(-1, 1) * r * .45; this.oz = rnd(-1, 1) * r * .7; this.offT = rnd(3, 8); }
      gx = s.x + this.ox; gy = s.y + this.oy; gz = s.z + this.oz;
    } else {
      this.timer -= dt; if (this.pause > 0) this.pause -= dt;
      if (Math.hypot(this.tx - this.x, this.ty - this.y, this.tz - this.z) < L * 1.2 || this.timer < 0) {
        if (Math.random() < (sp.pauseP || 0)) this.pause = rnd(1.5, 5);
        const t = this.pick(); this.tx = t[0]; this.ty = t[1]; this.tz = t[2]; this.timer = rnd(6, 14);
      }
      gx = this.tx; gy = this.ty; gz = this.tz;
    }
    if (sp.hero) {
      this.heroTick(dt);
      if (this.air && !seeking) {                      // rise straight up for a gulp of air; at the top the gulp starts
        gx = this.x; gy = b.top; gz = this.z; seeking = true; boost = 1.2;
        if (this.y > b.top - L * (this.depth * .55 + .35)) { this.air = false; this.gulp = 2; }
      } else if (this.gulp > 0) { gx = this.x; gy = b.top; gz = this.z; seeking = true; }
      else if (this.flaring > 0 && this.near && !seeking) { gx = this.near.x; gy = this.near.y; gz = this.near.z; }
    }
    let dx = gx - this.x, dy = gy - this.y, dz = gz - this.z; const d = Math.hypot(dx, dy, dz) || 1e-6;
    const cruise = sp.speed * L * boost, dart = sp.dart || .3;
    let sf = clamp(d / (3 * L), .15, 1.4); if (this.pause > 0 && !seeking) sf = .04;
    this.bt += dt * (1.2 + dart * 2); const beat = 1 + dart * .6 * Math.sin(this.bt + Math.sin(this.bt * .37) * 2); sf *= beat;
    if (sp.hero && (this.gulp > 0 || this.flaring > 0)) sf = Math.min(sf, this.gulp > 0 ? .04 : .12);   // hold still to gulp or display
    this.thrust = sf * (seeking ? 1.3 : 1); this.seekD = seeking && !(sp.hero && (this.air || this.gulp > 0)) ? d : 1e9;
    let ax = dx / d * cruise * sf, ay = dy / d * cruise * sf, az = dz / d * cruise * sf;
    let hx = 0, hz = 0, hn = 0; this.nearD = 1e9;
    for (const o of ctx.entities) {                                  // keep clear of every animal; match shoal-mates' heading
      if (o === this) continue;
      const ex = this.x - o.x, ey = this.y - o.y, ez = this.z - o.z, e2 = ex * ex + ey * ey + ez * ez;
      const r = (this.cap.rad + o.cap.rad) * 1.7 + (this.cap.half + o.cap.half) * .55;
      if (sp.hero && o.len > L * .5 && e2 < this.nearD * this.nearD) { this.nearD = Math.sqrt(e2); this.near = o; }
      if (e2 < r * r && e2 > 1e-6) { const e = Math.sqrt(e2), k = (r - e) / r * cruise * 1.5 / e, big = o.len > L * 1.5 ? 1.6 : 1; ax += ex * k * big; ay += ey * k * big * .7; az += ez * k * big; }
      if (this.school && o.sp === sp && e2 < L * L * 36) { hx += Math.cos(o.yaw); hz -= Math.sin(o.yaw); hn++; }
    }
    if (hn && !seeking) { const al = cruise * .55 * Math.min(1, this.speed / (cruise + 1e-6) + .3) / hn; ax += hx * al; az += hz * al; }
    for (const s of ctx.solids) {                                    // steer round rock, wood and coral
      const qx = (this.x - s.x) / (s.rx + L * .6), qy = (this.y - s.y) / (s.ry + L * .5), qz = (this.z - s.z) / (s.rz + L * .6), q2 = qx * qx + qy * qy + qz * qz;
      if (q2 < 1.69) { const q = Math.sqrt(q2) || 1e-3, k = (1.3 - q) / 1.3 * cruise * 3 / q; ax += qx * k; ay += qy * k + (1.3 - q) * cruise; az += qz * k; }
    }
    const m = L * 1.2 + 1.5, w = cruise * 2 / m;                     // glass, surface and floor
    if (this.x < b.x0 + m) ax += (b.x0 + m - this.x) * w; if (this.x > b.x1 - m) ax -= (this.x - b.x1 + m) * w;
    if (this.z < b.z0 + m) az += (b.z0 + m - this.z) * w; if (this.z > b.z1 - m) az -= (this.z - b.z1 + m) * w;
    if (this.y > b.top - m * .6 && !seeking) ay -= (this.y - b.top + m * .6) * w;
    const floor = ctx.surfaceY(this.x, this.z) + L * this.depth * .6 + .3;
    if (this.y < floor + m * .5) ay += (floor + m * .5 - this.y) * w;

    const want = Math.hypot(ax, ay, az), hs = Math.hypot(ax, az);
    const dyaw = want > 1e-4 ? wrapPi(Math.atan2(-az, ax) - this.yaw) : 0, turn = (sp.turn || 2.6) * (seeking ? 1.6 : 1) * dt;
    this.yaw += clamp(dyaw, -turn, turn);
    const pmax = sp.pitchMax || .55, pT = clamp(Math.atan2(ay, hs + .2 * cruise), -pmax, pmax);
    this.pitch += (pT - this.pitch) * Math.min(1, dt * 3);
    if (this.gulp > 0) this.pitch += (.45 * Math.sin(Math.PI * clamp(1 - this.gulp / 2, 0, 1)) - this.pitch) * Math.min(1, dt * 5);   // head up to the air
    this.roll += (clamp(-dyaw * .35, -.35, .35) - this.roll) * Math.min(1, dt * 3);
    this.speed += (want * Math.max(.25, Math.cos(dyaw)) - this.speed) * Math.min(1, dt * 2.2);
    const cp = Math.cos(this.pitch);
    this.x += Math.cos(this.yaw) * cp * this.speed * dt; this.y += Math.sin(this.pitch) * this.speed * dt; this.z -= Math.sin(this.yaw) * cp * this.speed * dt;
    this.x = clamp(this.x, b.x0 + L * .55, b.x1 - L * .55); this.z = clamp(this.z, b.z0 + L * .55, b.z1 - L * .55);
    this.y = clamp(this.y, floor, b.top - L * this.depth * .55);
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.set(this.roll, this.yaw, this.pitch);
    const rel = this.speed / L;
    this.anim.uPhase.value += dt * (sp.beat || 1) * (2 + 9 * rel);
    this.anim.uAmp.value += ((sp.wag || .11) * (.45 + Math.min(1.1, rel / (sp.speed || 1))) - this.anim.uAmp.value) * Math.min(1, dt * 3);
  }
}
Registry.behaviour('swim', Swimmer);

/** Bottom dweller / crawler: follows the surface (substrate, rocks, moss), rests, scoots, optionally hops. */
class Bottom {
  constructor(ctx, sp, mesh) {
    this.ctx = ctx; this.sp = sp; this.mesh = mesh; this.len = sp.len * mesh.scale.x; this.anim = mesh.userData.anim; this.cap = capsuleOf(sp, this.len); this.grounded = true;
    const b = ctx.bounds, m = this.len;
    this.x = rnd(b.x0 + m, b.x1 - m); this.z = rnd(b.z0 + m, b.z1 - m); this.lift = mesh.userData.lift !== undefined ? mesh.userData.lift : (sp.lift === undefined ? .16 : sp.lift) * this.len; this.escape = 0; this.escT = 0;
    this.y = ctx.surfaceY(this.x, this.z) + this.lift; this.yaw = rnd(TAU); this.pitch = 0; this.rest = rnd(0, 4); this.hop = 0; this.hopT = 0; this.full = 0;
    this.tx = this.x; this.tz = this.z;
  }
  update(dt) {
    const ctx = this.ctx, sp = this.sp, L = this.len, b = ctx.bounds; let moving = false, fast = 1;
    this.spd = 0;                                       // intended ground speed this frame (drives a rigged walk cycle)
    this.full -= dt;
    const f = this.full <= 0 ? ctx.food.nearest(this.x, this.y, this.z, true) : null;
    if (f) { this.tx = f.x; this.tz = f.z; this.rest = 0; fast = 1.6; if (Math.hypot(f.x - this.x, f.z - this.z) < L * .6 + .6 && Math.abs(f.y - this.y) < L + 2) { ctx.food.eat(f); this.full = rnd(1.5, 4); this.rest = rnd(.5, 2); } }
    if (this.escape > 0) {
      // caridean tail flip: about two body lengths backwards, most of it in the first 0.4 s, then settle
      this.escape -= dt; this.escT += dt; const d = 2 * L * (1 - Math.exp(-this.escT / .16));
      this.x = this.escX - Math.cos(this.yaw) * d; this.z = this.escZ + Math.sin(this.yaw) * d; this.tx = this.x; this.tz = this.z;
      if (this.escape <= 0) this.rest = rnd(1, 3);
    } else if (this.rest > 0) this.rest -= dt;
    else {
      const dx = this.tx - this.x, dz = this.tz - this.z, d = Math.hypot(dx, dz);
      if (d < L * .4) {
        const r = sp.range || 18, m = L;
        this.rest = rnd(sp.rest ? sp.rest[0] : 1, sp.rest ? sp.rest[1] : 5);
        this.tx = clamp(this.x + rnd(-r, r), b.x0 + m, b.x1 - m); this.tz = clamp(this.z + rnd(-r, r) * .6, b.z0 + m, b.z1 - m);
        if (sp.hop && Math.random() < sp.hop) {
          if (sp.escape && Math.random() < sp.escape) { this.escape = 1.2; this.escT = 0; this.escX = this.x; this.escZ = this.z; }   // tail-flip backwards
          else { this.hopT = 0; this.hop = rnd(3, 9); }
        }
      } else {
        moving = true;
        const dyaw = wrapPi(Math.atan2(-dz, dx) - this.yaw), turn = (sp.turnRate || 3.5) * dt; this.yaw += clamp(dyaw, -turn, turn);
        const v = sp.speed * L * fast * (this.hop > 0 ? 2.2 : 1) * Math.max(.15, Math.cos(dyaw)) * dt;
        this.x += Math.cos(this.yaw) * v; this.z -= Math.sin(this.yaw) * v; this.spd = v / dt;
      }
    }
    this.x = clamp(this.x, b.x0 + L * .5, b.x1 - L * .5); this.z = clamp(this.z, b.z0 + L * .5, b.z1 - L * .5);
    let hopY = this.escape > 0 ? Math.sin(Math.min(Math.PI, this.escT * 3)) * L * .35 : 0; if (this.hop > 0) { this.hopT += dt * 1.1; hopY = Math.sin(Math.min(Math.PI, this.hopT)) * this.hop; if (this.hopT >= Math.PI) this.hop = 0; }
    const sy = ctx.surfaceY(this.x, this.z), ahead = ctx.surfaceY(this.x + Math.cos(this.yaw) * L * .5, this.z - Math.sin(this.yaw) * L * .5);
    this.y += (Math.min(sy + this.lift + hopY, b.top - L) - this.y) * Math.min(1, dt * 5);
    this.pitch += (clamp(Math.atan2(ahead - sy, L * .5), -.8, .8) * (hopY > 0 ? .2 : 1) - this.pitch) * Math.min(1, dt * 4);
    this.mesh.position.set(this.x, this.y, this.z); this.mesh.rotation.set(0, this.yaw, this.pitch);
    this.anim.uPhase.value += dt * (moving || hopY > 0 ? 13 : 4.5) * (sp.beat || 1);
    this.anim.uAmp.value += ((sp.wag || 0) * (moving ? 1 : .12) - this.anim.uAmp.value) * Math.min(1, dt * 4);
  }
}
Registry.behaviour('bottom', Bottom);
