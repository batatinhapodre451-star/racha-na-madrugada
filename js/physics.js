// Física arcade. Metros, segundos, radianos. Sem limitador: velocidade final = potência contra arrasto.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const CV = 735.5, DRAG = .397, ROLL = 360, HALF_W = .95;
const TRACTION = { FWD: .74, RWD: .84, AWD: 1.05 };
const BASE = { hp: 120, mass: 1000, grip: 1, brake: 1, nitro: 1, steer: 1, shift: 1, gears: 5, drive: 'RWD' };
// velocidade final teórica (m/s) para a potência
export function topSpeed(hp) { let v = 60; for (let i = 0; i < 30; i++) v += (Math.cbrt(Math.max(1, (hp * CV - ROLL * v) / DRAG)) - v) * .6; return v; }

export class CarBody {
  constructor(stats, track) {
    this.stats = { ...BASE, ...stats }; this.track = track; this.vtop = topSpeed(this.stats.hp) * 1.06;
    this.boost = 1; // ajuste fino usado pelo elástico da IA
    this.nitro = 1; this.place(0, 0);
  }
  place(s, off = 0) {
    const p = this.track.at(s, off); this.x = p.x; this.y = p.y; this.z = p.z; this.h = p.h;
    this.v = this.vx = this.vz = this.slip = this.steer = this.rpm = this.throttle = this.brake = 0;
    this.gear = 1; this.shiftT = this.kick = this.yaw = this.pitch = this.roll = this.spin = this.hit = this.driftT = this.slope = this.accel = 0; this.wallT = 9;
    this.drifting = this.nitroOn = this.offroad = false; this.perfect = this.shifted = false; this.i = this.track.idx(s); this.project();
  }
  // aceleração lateral disponível e giro máximo na velocidade v
  latMax(v) { return 22.5 * this.stats.grip * (1 + Math.min(v, 200) / 320); }
  yawMax(v) { v = Math.abs(v); return Math.min(v / 6, this.latMax(v) * .96 / Math.max(v, 1)); }
  gearTop(g) { const n = this.stats.gears; return this.vtop * Math.pow(clamp(g, 1, n) / n, .85); }
  project() {
    const p = this.track.near(this.x, this.z, this.i); this.i = p.i; this.s = p.s; this.off = p.off; this.y = p.y; this.th = p.h;
    this.slope = p.slope; this.offroad = Math.abs(p.off) > this.track.half; return p;
  }
  // barreira: tira só a velocidade contra o muro, o resto desliza
  collideWall(dt) {
    this.wallT += dt; // tempo desde o último contato
    const lim = this.track.wall - HALF_W; let p = this.project(), touched = false;
    for (let k = 0; k < 4 && Math.abs(p.off) > lim; k++) {
      const sg = Math.sign(p.off), nx = -Math.sin(p.h) * sg, nz = Math.cos(p.h) * sg;
      if (!touched) {
        touched = true; const vn = this.vx * nx + this.vz * nz;
        if (vn > 0) {
          const sp = Math.hypot(this.vx, this.vz) || 1, sin = vn / sp, first = this.wallT > .25; this.vx -= nx * vn * 1.02; this.vz -= nz * vn * 1.02;
          // perda por ângulo só no primeiro toque; raspando, atrito leve
          const keep = first ? Math.max(.35, 1 - .55 * sin) : Math.max(0, 1 - .06 * dt); this.vx *= keep; this.vz *= keep;
          if (first || vn > 4) this.hit = Math.max(this.hit, clamp(vn / 14, 0, 1));
          const along = Math.cos(this.h - p.h) >= 0 ? p.h : p.h + Math.PI, e = wrap(along - this.h); // aponta de volta para a pista
          if (Math.sign(Math.sin(along - this.h)) !== sg) { this.h += e * clamp(dt * 14 + (first ? sin * .35 : 0), 0, 1); if (this.yaw * e < 0) this.yaw *= Math.exp(-30 * dt); } // frente alinha com o muro
          if (sin > .35) this.drifting = false;
        }
        this.wallT = 0;
      }
      const over = Math.abs(p.off) - lim + .01; this.x -= nx * over; this.z -= nz * over; p = this.project();
    }
    if (Math.abs(p.off) > lim) { const q = this.track.at(p.s, Math.sign(p.off) * (lim - .02)); this.x = q.x; this.z = q.z; this.project(); this.off = clamp(this.off, -lim, lim); }
  }
  shift(d, manual) {
    const n = this.stats.gears, g = clamp(this.gear + d, 1, n); if (g === this.gear) return;
    this.perfect = d > 0 && manual && this.rpm > .87 && this.rpm < .995; this.shifted = true; this.gear = g;
    this.shiftT = this.perfect ? .04 : (d > 0 ? .24 : .1) / this.stats.shift; if (this.perfect) this.kick = .55;
  }
  step(dt, input) {
    dt = clamp(dt || 0, 0, .1); this.hit = 0; this.shifted = false; if (!dt) return;
    if (input.manual && this.gear > 0) { if (input.up) this.shift(1, true); if (input.down) this.shift(-1, true); }
    const n = Math.max(1, Math.ceil(dt * 90), Math.ceil(Math.hypot(this.vx, this.vz) * dt / 1.6)); for (let i = 0; i < n; i++) this.sub(dt / n, input);
  }
  sub(dt, inp) {
    const S = this.stats, th = clamp(+inp.throttle || 0, 0, 1), br = clamp(+inp.brake || 0, 0, 1), want = clamp(+inp.steer || 0, -1, 1);
    const back = want === 0 || want * this.steer < 0; this.steer += clamp(want - this.steer, -(back ? 11 : 6.5) * dt, (back ? 11 : 6.5) * dt);
    this.throttle = th; this.brake = br;
    let c = Math.cos(this.h), sn = Math.sin(this.h), vf = this.vx * c + this.vz * sn, vl = -this.vx * sn + this.vz * c;
    const sp = Math.hypot(vf, vl), av = Math.abs(vf), lat = this.latMax(sp);
    // drift: freio de mão solta a traseira; sai quando o carro realinha
    if (inp.hand && vf > 8) { if (!this.drifting && Math.abs(this.steer) > .15) { this.drifting = true; this.driftT = 0; } }
    this.driftT += dt; const ang = sp > 2 ? Math.atan2(vl, av) : 0;
    if (this.drifting && (vf < 5 || (!inp.hand && this.driftT > .35 && Math.abs(ang) < .11))) this.drifting = false;
    // direção
    let yaw = this.steer * this.yawMax(vf) * Math.sign(vf || 1), rate = 11 * S.steer;
    if (this.drifting) {
      const ref = lat / Math.max(sp, 8); yaw = this.steer * ref * 1.5 * (inp.hand ? 1.15 : 1) + ang * (1.15 + (th > .3 ? 0 : 1.3)); rate = 7;
      if (Math.abs(ang) > .85) yaw += (ang - Math.sign(ang) * .85) * 7; // contra-esterço automático, não deixa rodar
    }
    this.yaw += (yaw - this.yaw) * (1 - Math.exp(-rate * dt)); this.h += this.yaw * dt;
    c = Math.cos(this.h); sn = Math.sin(this.h); vf = this.vx * c + this.vz * sn; vl = -this.vx * sn + this.vz * c;
    // lateral
    const maxL = this.drifting ? lat * (inp.hand ? .62 : .8) : lat * 1.12, before = Math.hypot(vf, vl), dl = clamp(-vl * (1 - Math.exp(-(this.drifting ? 1.9 : 13) * dt)), -maxL * dt, maxL * dt);
    vl += dl; const af = Math.hypot(vf, vl); if (af > 1) { const rec = this.drifting ? .8 * th : .9, f = 1 + (before - af) / af * rec; vf *= f; vl *= f; }
    // câmbio
    this.shiftT = Math.max(0, this.shiftT - dt); this.kick = Math.max(0, this.kick - dt); const top = S.gears;
    if (vf < -.3) this.gear = 0; else if (this.gear === 0) this.gear = 1;
    const wheel = this.gear ? av / this.gearTop(this.gear) : av / 14;
    if (!inp.manual && this.gear && !this.shiftT) { if (wheel > .97 && this.gear < top) this.shift(1); else if (this.gear > 1 && vf < this.gearTop(this.gear - 1) * .78) this.shift(-1); }
    const rt = clamp(Math.max(wheel, th * (av < 4 ? .55 : .15) + .12), 0, 1); this.rpm += (rt - this.rpm) * (1 - Math.exp(-18 * dt));
    // força para a frente
    const mass = S.mass, trac = 9.2 * (TRACTION[S.drive] || .84) * Math.pow(S.grip, .8); let a = 0;
    if (vf < -.3 && th > 0) a += 16 * th;
    else if (th > 0) {
      let p = S.hp * CV * this.boost * clamp(.5 + .67 * wheel, .5, 1); if (this.shiftT > 0) p *= .2; if (wheel > 1.02 && this.gear < top) p *= .3; // giro cortando fora da última marcha
      const e = p / (mass * Math.max(av, 4)); a += th * e * trac / Math.pow(Math.pow(e, 4) + Math.pow(trac, 4), .25);
    }
    if (this.kick > 0) a += 2.5;
    this.nitroOn = !!inp.nitro && this.nitro > 0 && th > .1 && vf > 2 && (this.nitroOn || this.nitro > .04);
    if (this.nitroOn) { this.nitro = Math.max(0, this.nitro - dt / (4.2 * Math.sqrt(S.nitro))); a += Math.min(6.5 * S.nitro, (S.hp * CV * .55 + 38000) * S.nitro / (mass * Math.max(av, 5))); }
    else this.nitro = Math.min(1, this.nitro + dt * (this.drifting ? .07 : .012));
    if (br > 0) { if (vf > .5) a -= br * 14.5 * S.brake * Math.sqrt(S.grip); else if (!th) a -= 7 * br * clamp(1 + vf / 13, 0, 1); }
    if (inp.hand) a -= clamp(vf, -1, 1) * (this.drifting ? 2.2 : 7);
    const res = (DRAG * vf * av + (av > .2 ? ROLL * Math.sign(vf) : 0)) / mass + (th || av < .2 ? 0 : Math.sign(vf) * 1.1) + (this.offroad ? clamp(vf, -1, 1) * 1.2 : 0);
    a -= res + 4.5 * this.slope * Math.cos(this.h - this.th); const v0 = vf; vf += a * dt;
    if (!th && !br && Math.abs(vf) < .25) vf = 0; if (br > 0 && v0 > .5 && vf < 0) vf = 0;
    this.accel += (a - this.accel) * (1 - Math.exp(-8 * dt));
    this.vx = vf * c - vl * sn; this.vz = vf * sn + vl * c; this.x += this.vx * dt; this.z += this.vz * dt; this.collideWall(dt);
    c = Math.cos(this.h); sn = Math.sin(this.h); this.v = this.vx * c + this.vz * sn; vl = -this.vx * sn + this.vz * c;
    this.slip = Math.hypot(this.v, vl) > 2 ? Math.atan2(vl, Math.abs(this.v)) : 0; this.spin += this.v * dt / .33;
    this.pitch = clamp(this.accel * .0045, -.06, .05); this.roll += (clamp(-this.yaw * this.v * .0028, -.08, .08) - this.roll) * (1 - Math.exp(-7 * dt));
  }
}
