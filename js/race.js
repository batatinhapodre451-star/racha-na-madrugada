// Regras de corrida, IA, trânsito e pontuação. Sem THREE.
import { CarBody, clamp, wrap } from './physics.js';
const IDLE = { throttle: 0, brake: 0, steer: 0, hand: false, nitro: false, up: false, down: false, manual: false };
const TCOL = ['#e8e8e6', '#8b1a1a', '#2b3a55', '#9aa0a6', '#c9b458', '#1f1f22'];
const curv = new WeakMap(); // curvatura suavizada por pista
function smoothK(t) {
  let a = curv.get(t); if (a) return a; a = new Float32Array(t.n);
  for (let i = 0; i < t.n; i++) { let q = 0; for (let j = -3; j <= 3; j++) q += t.k[(i + j + t.n) % t.n]; a[i] = q / 7; }
  curv.set(t, a); return a;
}
// Piloto: devolve o input para o carro. pace ~.7 (fraco) .. 1 (limite). Também dirige o jogador nos testes.
export function autopilot(race, r, { pace = .9, nitro = true, drift = race.mode === 'drift' } = {}) {
  const b = r.body, T = b.track, K = smoothK(T), v = Math.max(b.v, 0), drag = race.mode === 'arrancada', m = r.mind || (r.mind = { lane: 0, off: b.off });
  const ab = 11 * b.stats.brake * Math.sqrt(b.stats.grip), reach = v * v / (2 * ab) + 25, n = Math.min(T.n >> 1, Math.ceil(reach / T.step)); let vt = 999;
  for (let j = 0; j <= n; j += 1) { const k = Math.abs(K[(b.i + j) % T.n]); if (k < .0012) continue; const vc = Math.sqrt(b.latMax(v) * .86 * pace * pace / k), d = Math.max(0, j * T.step - 6), q = Math.sqrt(vc * vc + 2 * ab * d); if (q < vt) vt = q; }
  const la = 7 + v * .42, kk = K[T.idx(b.s + la)], edge = T.half - 1.6; let want = drag ? r.lane : clamp(kk * 220, -edge * .75, edge * .75) + m.lane, slow = 999;
  if (!drag) {
    let bd = 1e9, bo = 0, bv = 0;
    for (const o of race.obstacles) {
      if (o === b) continue; const ds = wrapS(o.s - b.s, T.length), rel = v - (o.dir ? o.dir * o.v : o.v); if (ds < 1 || ds > 14 + Math.max(0, rel) * 1.5) continue;
      if (Math.abs(o.off - want) < 2.7 && ds < bd) { bd = ds; bo = o.off; bv = o.dir ? o.dir * o.v : o.v; }
    }
    if (bd < 1e9) { const R = bo + 3.1, L = bo - 3.1; want = R > edge ? L : L < -edge ? R : Math.abs(R - b.off) < Math.abs(L - b.off) ? R : L; if (bd < 9 && Math.abs(bo - b.off) < 1.9) slow = Math.max(4, bv); }
  }
  want = clamp(want, -edge, edge); m.off += clamp(want - m.off, -.12, .12) * Math.min(1.5, .5 + v / 30);
  const p = T.at(b.s + la, m.off), e = wrap(Math.atan2(p.z - b.z, p.x - b.x) - (drift && b.drifting ? Math.atan2(b.vz, b.vx) : b.h)), yaw = 2 * Math.max(v, 3) * Math.sin(e) / la;
  const steer = clamp(Math.abs(e) > 1.4 ? Math.sign(e) : yaw / Math.max(.05, b.yawMax(Math.max(v, 3))), -1, 1); if (drift) vt *= .92;
  vt = Math.min(vt, slow); const d = vt - v, kNow = Math.abs(kk); let hand = false;
  if (drift) { m.dt = Math.max(0, (m.dt || 0) - 1 / 60); if (!m.dt && kNow > .005 && v > 12 && Math.abs(b.slip) < .2 && Math.abs(steer) > .15) m.dt = .55; hand = m.dt > .1; }
  return { throttle: d > 0 ? clamp(d / 2, .25, 1) : 0, brake: d < -1 ? clamp(-d / 5, 0, 1) : 0, steer, hand, nitro: nitro && d > 14 && kNow < .004 && v > 12 && (b.nitro > .35 || b.nitroOn), up: false, down: false, manual: false };
}
const wrapS = (d, L) => ((d + L / 2) % L + L) % L - L / 2;

export class Race {
  constructor({ event, track, player, rivals = [], seed = (Math.random() * 1e9) | 0 }) {
    this.event = event; this.track = track; this.mode = event.mode; this.rs = seed | 0; this.time = 0; this.events = []; this.result = null; this.message = ''; this.msgT = 0; this.wrongT = 0; this.wrong = false;
    const free = this.free = this.mode === 'livre', L = track.length, diff = this.diff = event.difficulty ?? .3; if (free) rivals = [];
    this.laps = free ? 0 : this.mode === 'eliminacao' ? Math.max(1, rivals.length) : ['sprint', 'arrancada', 'drift'].includes(this.mode) ? 1 : event.laps || 1;
    this.goal = free ? Infinity : this.mode === 'arrancada' ? 400 + 125 * clamp(event.stage || 0, 0, 4) : this.mode === 'sprint' ? L * .92 : L * this.laps;
    this.state = free ? 'running' : 'countdown'; this.cd = 3; this.count = free ? 0 : 3; if (!free) this.emit('count', { n: 3 });
    let bend = 0; for (const k of smoothK(track)) bend += Math.min(1, Math.abs(k) / .012) * track.step; // metros de curva: base da meta de drift
    const N = rivals.length + 1, lw = Math.min(4.4, (track.half * 2 - 2) / N);
    this.racers = [...rivals, player].map((c, k) => {
      const isPlayer = k === N - 1, body = new CarBody(c.stats, track); let s, off, lane = 0;
      if (this.mode === 'arrancada') { s = 0; const slot = isPlayer ? N >> 1 : k < N >> 1 ? k : k + 1; off = lane = (slot - (N - 1) / 2) * lw; }
      else { s = (this.mode === 'sprint' ? 0 : -6) - k * (this.mode === 'drift' ? 16 : 7); off = N === 1 ? 0 : (k % 2 ? 1 : -1) * track.half * .38; }
      if (N === 2 && this.mode === 'chefe') s = -6;
      body.place(s, off); const skill = clamp(c.skill ?? .5, 0, 1);
      return { name: c.name, carId: c.carId, visual: c.visual, body, isPlayer, skill, lap: 1, progress: s, finished: false, finishTime: 0, eliminated: false, score: 0, position: k + 1, lane, lastS: body.s, lapsDone: 0, lapStart: 0, bestLap: 0, top: 0,
        target: bend * (2.6 + 2.2 * diff) * (.82 + .3 * skill), mind: { lane: (this.rnd() - .5) * 2.4, off, err: 3 + this.rnd() * 6, slip: 0 }, pace: .685 + .13 * skill + .12 * diff };
    });
    this.me = this.racers[N - 1]; this.order = [...this.racers]; this.drift = { pool: 0, t: 0, idle: 0, combo: 1 };
    this.traffic = []; if (free || event.traffic) { const q = 8 + Math.round(this.rnd() * 5); for (let i = 0; i < q; i++) { const t = { id: i }; this.spawn(t, 110 + i * Math.min(48, L * .06)); this.traffic.push(t); } }
    this.obstacles = [...this.racers.map(r => r.body), ...this.traffic]; this.rank(); this.lastPos = this.me.position;
  }
  rnd() { this.rs = (this.rs + 0x6D2B79F5) | 0; let t = Math.imul(this.rs ^ this.rs >>> 15, 1 | this.rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  emit(type, o) { this.events.push({ type, ...o }); if (this.events.length > 200) this.events.shift(); }
  drain() { const e = this.events; this.events = []; return e; }
  say(m, t = 2) { this.message = m; this.msgT = t; }
  // ---- trânsito ----
  spawn(t, ahead) {
    const L = this.track.length; for (let k = 0; k < 6; k++) { t.s = ((this.me.body.s + ahead) % L + L) % L; if (!this.traffic.some(o => o !== t && Math.abs(wrapS(o.s - t.s, L)) < 18)) break; ahead += 20; }
    t.dir = this.rnd() < .55 ? 1 : -1; t.lane = t.dir * this.track.half * .5; t.off = t.lane; t.v = t.cruise = 11 + this.rnd() * 6; t.kind = (this.rnd() * 5) | 0; t.color = TCOL[(this.rnd() * TCOL.length) | 0]; t.push = 0; t.hitT = 0; t.near = 99; t.last = ahead; t.twist = 0; this.poseT(t);
  }
  poseT(t) { const p = this.track.at(t.s, t.off); t.x = p.x; t.y = p.y; t.z = p.z; t.h = p.h + (t.dir < 0 ? Math.PI : 0) + t.twist; t.i = this.track.idx(t.s); }
  stepTraffic(dt) {
    const L = this.track.length, me = this.me.body, lim = this.track.wall - 1;
    for (const t of this.traffic) {
      t.hitT = Math.max(0, t.hitT - dt); let goal = t.hitT > 0 ? 3 : t.cruise; for (const o of this.traffic) if (o !== t && o.dir === t.dir) { const d = wrapS(o.s - t.s, L) * t.dir; if (d > 0 && d < 14) goal = Math.min(goal, o.v * .9); }
      t.v += clamp(goal - t.v, -9 * dt, 4 * dt); t.s = ((t.s + t.v * t.dir * dt) % L + L) % L; t.push *= Math.exp(-2.5 * dt); t.twist *= Math.exp(-1.2 * dt);
      t.off = clamp(t.off + t.push * dt + (t.hitT > 0 ? 0 : clamp(t.lane - t.off, -1.2, 1.2) * dt), -lim, lim);
      const d = wrapS(t.s - me.s, L); if (d < -90 || d > Math.min(620, L * .48)) { this.spawn(t, Math.min(L * .4, 260 + this.rnd() * 260)); continue; }
      if (Math.abs(d) < 5) t.near = Math.min(t.near, Math.abs(t.off - me.off)); // tirou fina
      if (t.last > 0 && d <= 0 && d > -12 && t.hitT <= 0 && me.v > 20 && t.near < 3.1) { me.nitro = Math.min(1, me.nitro + .09); this.emit('near', { points: Math.round(40 + me.v) }); }
      if (Math.abs(d) > 12) t.near = 99; t.last = d; this.poseT(t);
    }
  }
  // caixa contra caixa, empurra pelo eixo de menor invasão
  bump(a, o, mb, dynamic, len = 4.3) {
    const dx = o.x - a.x, dz = o.z - a.z; if (dx * dx + dz * dz > 30) return 0; const c = Math.cos(a.h), s = Math.sin(a.h), f = dx * c + dz * s, l = -dx * s + dz * c, pf = len - Math.abs(f), pl = 1.95 - Math.abs(l); if (pf <= 0 || pl <= 0) return 0;
    const side = pl < pf * .8, sg = Math.sign(side ? l : f) || 1, nx = side ? -s * sg : c * sg, nz = side ? c * sg : s * sg, pen = Math.min(side ? pl : pf, 1.2);
    const ovx = dynamic ? o.vx : Math.cos(o.h) * o.v, ovz = dynamic ? o.vz : Math.sin(o.h) * o.v, ma = a.stats.mass, vr = (a.vx - ovx) * nx + (a.vz - ovz) * nz, sh = mb / (ma + mb);
    a.x -= nx * pen * sh; a.z -= nz * pen * sh; if (dynamic) { o.x += nx * pen * (1 - sh); o.z += nz * pen * (1 - sh); }
    if (vr > 0) { const j = vr * 1.15, ja = Math.min(j * sh, dynamic ? 1e9 : Math.max(4, Math.abs(a.v) * .45)); a.vx -= nx * ja; a.vz -= nz * ja; if (dynamic) { o.vx += nx * j * (1 - sh); o.vz += nz * j * (1 - sh); } }
    const pw = clamp(vr / 14, 0, 1); a.hit = Math.max(a.hit, pw);
    if (dynamic) { o.hit = Math.max(o.hit, pw); o.collideWall(1 / 60); } else { // carro comum: joga de lado e destrava o caminho
      const lat = side ? sg : (o.off >= a.off ? 1 : -1); o.push = clamp(lat * (3 + Math.max(0, vr) * .35), -14, 14); o.twist = clamp(o.twist + lat * vr * .015, -.7, .7); o.hitT = 2.5; o.off += lat * .12; if (!side) o.v = Math.max(0, clamp(o.v + vr * .4 * (Math.cos(a.h - o.h) > 0 ? 1 : -1), 0, Math.max(15, a.v))); this.poseT(o);
    }
    a.collideWall(1 / 60); a.v = a.vx * Math.cos(a.h) + a.vz * Math.sin(a.h); return pw;
  }
  aiInput(r, dt) {
    const m = r.mind, gap = r.progress - this.me.progress; let pace = r.pace; m.err -= dt; m.slip = Math.max(0, m.slip - dt);
    if (m.err <= 0) { m.err = 5 + this.rnd() * 7 + r.skill * 8; if (this.rnd() > .35 + r.skill * .5) m.slip = .7 + this.rnd() * .8; m.lane = (this.rnd() - .5) * 3; }
    // elástico moderado: alivia na frente, até 8% de fôlego atrás
    const band = this.me.finished || this.mode === 'arrancada' ? 0 : clamp((Math.abs(gap) - 20) / (this.mode === 'sprint' ? 110 : 170), 0, 1) * -Math.sign(gap); r.body.boost = 1 + (band > 0 ? .12 : .16) * band; pace *= 1 + .08 * band; if (m.slip > 0) pace *= .86;
    const inp = autopilot(this, r, { pace, nitro: this.mode !== 'drift' && (gap < 40 || r.skill > .8) }); if (m.slip > 0) inp.throttle *= .55; else if (this.mode === 'arrancada') inp.throttle *= .8 + .08 * r.skill + .1 * this.diff; else inp.throttle *= .9 + .1 * Math.min(1, r.skill * .6 + this.diff * .6);
    return inp;
  }
  step(dt, input = IDLE) {
    dt = clamp(dt || 0, 0, .25); const n = Math.max(1, Math.ceil(dt * 60 - 1e-6)); for (let i = 0; i < n; i++) this.sub(dt / n, i ? { ...input, up: false, down: false } : input);
    return this.state;
  }
  sub(dt, input) {
    this.msgT = Math.max(0, this.msgT - dt); if (!this.msgT) this.message = ''; const me = this.me, mb = me.body, L = this.track.length;
    if (this.state === 'countdown') {
      this.cd -= dt; const c = Math.max(0, Math.ceil(this.cd)); mb.throttle = input.throttle || 0; mb.rpm += ((.12 + mb.throttle * .8) - mb.rpm) * Math.min(1, dt * 7);
      if (c !== this.count) { this.count = c; if (c > 0) this.emit('count', { n: c }); } if (this.cd <= 0) { this.state = 'running'; this.emit('go'); this.say('Vai!', 1); } return;
    }
    this.time += dt; const nit = mb.nitroOn; let power = 0;
    for (const r of this.racers) {
      if (r.eliminated && !r.isPlayer) { if (r.body.v > .3) r.body.step(dt, { ...autopilot(this, r, { pace: .5, nitro: false, drift: false }), throttle: 0, brake: .5 }); continue; }
      let inp; if (r.finished || r.eliminated) inp = { ...autopilot(this, r, { pace: .5, nitro: false, drift: false }), throttle: 0, brake: r.body.v > 12 ? .55 : r.body.v > .6 ? .2 : 0 }; else inp = r.isPlayer ? input : this.aiInput(r, dt);
      r.body.step(dt, inp); if (r.isPlayer) { power = r.body.hit; if (r.body.shifted) this.emit('gear', { perfect: r.body.perfect }); if (r.body.perfect && r.body.shifted) { this.say('Troca perfeita', .9); if (this.mode === 'arrancada') r.score += 100; } }
    }
    this.stepTraffic(dt); const R = this.racers;
    for (let i = 0; i < R.length; i++) {
      if (R[i].eliminated) continue;
      for (let j = i + 1; j < R.length; j++) if (!R[j].eliminated) { const p = this.bump(R[i].body, R[j].body, R[j].body.stats.mass, true); if (p && (R[i] === me || R[j] === me)) power = Math.max(power, p); }
      for (const t of this.traffic) { const p = this.bump(R[i].body, t, 1300, false, t.kind >= 3 ? 5 : 4.4); if (p && R[i] === me) power = Math.max(power, p); }
    }
    this.hitCd = Math.max(0, (this.hitCd || 0) - dt); if (power > .05 && !this.hitCd) { this.emit('hit', { power }); this.hitCd = .18; } if (mb.nitroOn && !nit) this.emit('nitro');
    for (const r of R) {
      const b = r.body; r.progress += wrapS(b.s - r.lastS, L); r.lastS = b.s; r.top = Math.max(r.top, b.v); if (r.finished || r.eliminated) continue;
      if (r.progress >= (r.lapsDone + 1) * L) { r.lapsDone++; const t = this.time - r.lapStart; r.lapStart = this.time; r.bestLap = r.bestLap ? Math.min(r.bestLap, t) : t; if (r.isPlayer && (this.free || r.lapsDone < this.laps)) { this.emit('lap', { n: r.lapsDone + 1, time: t }); this.say(!this.free && r.lapsDone === this.laps - 1 ? 'Última volta' : 'Volta ' + (r.lapsDone + 1)); } }
      r.lap = this.free ? r.lapsDone + 1 : clamp(r.lapsDone + 1, 1, this.laps);
      if (this.mode === 'drift' && !r.isPlayer) r.score = Math.round(r.target * clamp(r.progress / this.goal, 0, 1));
    }
    if (this.state === 'running') this.stepDrift(dt);
    if (this.mode === 'eliminacao') this.stepElim(L);
    for (const r of R) if (!r.finished && !r.eliminated && r.progress >= this.goal) { r.finished = true; r.finishTime = this.time - Math.min(dt, (r.progress - this.goal) / Math.max(r.body.v, 1)); if (r.isPlayer) this.bank(); }
    this.rank(); if (this.state !== 'running') return;
    if (me.position < this.lastPos && this.time > 2.5 && !me.finished) this.emit('overtake'); this.lastPos = me.position;
    const wrong = mb.v > 4 && Math.cos(mb.h - mb.th) < -.3; this.wrongT = wrong ? this.wrongT + dt : 0; const w = this.wrongT > .8; if (w && !this.wrong) this.emit('wrongway'); this.wrong = w;
    if (me.finished || me.eliminated) this.finish();
  }
  stepDrift(dt) {
    const b = this.me.body, D = this.drift; if (this.me.finished) return;
    if (b.hit > .22 && D.pool > 0) { D.pool = 0; D.t = 0; D.combo = 1; this.say('Bateu, perdeu o combo', 1.2); }
    if (b.drifting && Math.abs(b.slip) > .14 && b.v > 8) { D.idle = 0; D.t += dt; D.combo = Math.min(5, 1 + Math.floor(D.t / 1.4)); D.pool += Math.min(Math.abs(b.slip), .95) * b.v * dt * 10; } else if (D.pool > 0 && (D.idle += dt) > 1.1) this.bank();
  }
  bank() { const D = this.drift, p = Math.round(D.pool * D.combo); D.pool = D.t = D.idle = 0; D.combo = 1; if (p > 25) { this.me.score += p; this.emit('drift', { points: p }); } }
  stepElim(L) {
    const act = this.racers.filter(r => !r.eliminated && !r.finished); if (act.length < 2) return; const n = this.racers.length - act.length + 1; // volta que está valendo
    if (act.filter(r => r.progress >= n * L).length < act.length - 1) return; const out = act.reduce((a, r) => r.progress < a.progress ? r : a);
    out.eliminated = true; out.finishTime = this.time; out.outOrder = n; this.emit('eliminated', { name: out.name }); this.say(out.isPlayer ? 'Você foi eliminado' : out.name + ' está fora');
    if (act.length === 2) { const w = act.find(r => r !== out); w.finished = true; w.finishTime = this.time; if (w.isPlayer) this.bank(); }
  }
  rank() {
    const d = this.mode === 'drift'; this.order.sort((a, b) => d ? b.score - a.score || b.progress - a.progress : a.eliminated !== b.eliminated ? (a.eliminated ? 1 : -1) : a.eliminated ? b.outOrder - a.outOrder : a.finished !== b.finished ? (a.finished ? -1 : 1) : a.finished ? a.finishTime - b.finishTime : b.progress - a.progress);
    this.order.forEach((r, i) => { r.position = i + 1; });
  }
  finish() {
    const me = this.me; if (this.mode === 'drift') { for (const r of this.racers) if (!r.isPlayer) r.score = Math.round(r.target); this.rank(); }
    const est = r => r.finished || r.eliminated ? r.finishTime : this.time + Math.max(.05, (this.goal - r.progress) / Math.max(10, r.progress / this.time));
    this.state = 'finished'; this.wrong = false; this.result = { position: me.position, win: me.position === 1, time: me.finishTime, bestLap: me.bestLap || me.finishTime, topSpeed: Math.round(me.top * 3.6), score: me.score,
      table: this.order.map(r => ({ name: r.name, carId: r.carId, time: est(r), score: r.score, position: r.position, isPlayer: r.isPlayer, out: r.eliminated })) }; this.emit('finish');
  }
  hud() {
    const me = this.me, b = me.body, L = this.track.length, D = this.drift, alive = this.racers.reduce((n, r) => n + !r.eliminated, 0);
    return { mode: this.mode, position: me.position, total: this.racers.length, lap: me.lap, laps: this.laps, time: me.finished ? me.finishTime : this.time, kmh: Math.abs(b.v) * 3.6, rpm: b.rpm, gear: b.gear, nitro: b.nitro, score: Math.round(me.score + D.pool * D.combo), combo: D.pool > 0 ? D.combo : 1, progress: this.free ? 0 : clamp(me.progress / this.goal, 0, 1),
      gaps: this.order.map(r => ({ name: r.name, gap: r.isPlayer ? 0 : (r.progress - me.progress) / Math.max(12, b.v), position: r.position, isPlayer: r.isPlayer, score: Math.round(r.score || 0) })), count: this.count, state: this.state, wrongway: this.wrong, message: this.message, eliminIn: this.mode === 'eliminacao' && alive > 1 ? Math.max(0, (this.racers.length - alive + 1) * L - me.progress) : null };
  }
}
