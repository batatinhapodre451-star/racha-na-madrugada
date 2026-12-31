// node tools/test-race.js : roda todos os eventos com piloto automático e confere as regras
import { CARS, EVENTS } from '../js/data.js';
import { getTrack } from '../js/tracks.js';
import { CarBody } from '../js/physics.js';
import { Career, carStats } from '../js/career.js';
import { Race, autopilot } from '../js/race.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('  FALHA', m); } };
const kit = (c, n) => ({ hp: c.hp * (1 + .37 * n), mass: c.mass * (1 - .05 * n), grip: c.grip * (1 + .09 * n), brake: 1 + .15 * n, nitro: 1 + .34 * n, steer: 1 + .06 * n, shift: 1 + .22 * n, gears: c.gears, drive: c.drive });
const car = id => CARS.find(c => c.id === id), flat = { length: 1e9, half: 1e6, wall: 1e6, idx: () => 0, at: (s, o = 0) => ({ x: s, y: 0, z: o, h: 0, k: 0 }), near: (x, z) => ({ i: 0, s: x, off: z, h: 0, y: 0, k: 0, slope: 0 }) };
const G = { throttle: 1, brake: 0, steer: 0 };
for (const [n, st] of [['gol 120', kit(car('gol'), 0)], ['300cv', kit(car('wrx'), 0)], ['500cv', { ...kit(car('m3'), 0), hp: 500 }], ['1200cv', kit(car('veyron'), 0)], ['veyron full', kit(car('veyron'), 3)]]) {
  const b = new CarBody(st, flat); let t = 0, t100 = 0, tb; while (t < 120) { b.step(1 / 60, G); t += 1 / 60; if (!t100 && b.v > 27.78) t100 = t; } const vm = b.v * 3.6; const a = new CarBody(st, flat); a.nitro = 1; for (let i = 0; i < 400; i++) a.step(1 / 20, { ...G }); 
  console.log(n.padEnd(12), '0-100', t100.toFixed(1) + 's', 'vmax', vm.toFixed(0), 'km/h'); ok(t100 > 1.5 && t100 < 8, '0-100 ' + n); if (n === 'veyron full') ok(vm > 450, 'vmax full'); ok(Math.abs(a.v) < 300, 'dt 1/20');
}
{ // curva de raio, ré, drift, parede
  const b = new CarBody(kit(car('gol'), 0), flat); b.vx = b.v = 25; let w = 0; for (let i = 0; i < 90; i++) { b.vx *= 25 / Math.hypot(b.vx, b.vz) || 1; b.vz *= 25 / Math.hypot(b.vx, b.vz) || 1; b.step(1 / 60, { throttle: .5, brake: 0, steer: 1 }); w = b.yaw; } console.log('raio a 90 km/h', (25 / w).toFixed(1) + 'm'); ok(25 / w < 31, 'raio');
  const r = new CarBody(kit(car('gol'), 0), flat); for (let i = 0; i < 120; i++) r.step(1 / 60, { throttle: 0, brake: 1, steer: 0 }); ok(r.v < -4 && r.gear === 0, 're ' + r.v);
  const d = new CarBody(kit(car('240sx'), 0), flat); d.vx = d.v = 28; let mx = 0; const lg = []; for (let i = 0; i < 180; i++) { d.step(1 / 60, { throttle: 1, brake: 0, steer: 1, hand: i < 24 }); mx = Math.max(mx, Math.abs(d.slip)); if (i % 45 === 44) lg.push((d.slip * 57.3).toFixed(0) + 'g/' + (Math.hypot(d.vx, d.vz) * 3.6).toFixed(0)); } console.log('drift', lg.join(' ')); ok(d.drifting && mx > .25 && mx < 1.2, 'drift'); for (let i = 0; i < 90; i++) d.step(1 / 60, { ...G }); ok(!d.drifting, 'drift realinha');
  for (const dt of [1 / 60, 1 / 20]) for (const th of ['centro', 'serra', 'anel']) for (const st of [-1, 0, 1]) { const T = getTrack(th, 'a'), c = new CarBody(kit(car('veyron'), 3), T); c.vx = Math.cos(c.h) * 139; c.vz = Math.sin(c.h) * 139; let far = 0; for (let i = 0; i < 20 / dt; i++) { c.step(dt, { throttle: 1, brake: 0, steer: st, nitro: true }); far = Math.max(far, Math.abs(c.off)); } ok(far <= T.wall - .94 && Number.isFinite(c.x + c.z + c.v), `parede ${th} ${far}`); const s0 = c.s; let moved = 0, l = s0; for (let i = 0; i < 3 / dt; i++) { c.step(dt, { throttle: 1, brake: 0, steer: 0 }); moved += Math.abs(c.s - l); l = c.s; } ok(moved > 15, `travou ${th} ${st} dt${dt.toFixed(3)} v${c.v}`); }
}
{ // segurar a seta contra o muro não pode matar a velocidade
  for (const sg of [-1, 1]) for (const dt of [1 / 60, 1 / 20]) { const W = { ...flat, half: 10, wall: 12, near: (x, z) => ({ ...flat.near(x, z) }) }, c = new CarBody(kit(car('supra'), 0), W); c.place(0, sg * 9); c.h = sg * .262; c.vx = 55 * Math.cos(c.h); c.vz = 55 * Math.sin(c.h); let mn = 99; const at = [];
    for (let i = 1; i <= 6 / dt; i++) { c.step(dt, { throttle: 1, brake: 0, steer: sg }); mn = Math.min(mn, c.v); if (Math.abs(i * dt % 2) < 1e-6 || i === Math.round(3 / dt)) at.push((c.v * 3.6).toFixed(0)); } const end = c.v; for (let i = 0; i < 1 / dt; i++) c.step(dt, { throttle: 1, brake: 0, steer: -sg * .3 });
    console.log('muro seta presa', at.join(' '), 'mín', (mn * 3.6).toFixed(0), 'soltou', (c.v * 3.6).toFixed(0)); ok(mn > 33 && end > mn + 1 && c.v > end * .97 && Math.abs(c.off) < 11, 'raspar no muro'); }
  const W = { ...flat, half: 10, wall: 12 }, c = new CarBody(kit(car('supra'), 0), W); c.h = 1.4; c.vx = 55 * Math.cos(1.4); c.vz = 55 * Math.sin(1.4); for (let i = 0; i < 60; i++) c.step(1 / 60, G); console.log('de frente 198 ->', (c.v * 3.6).toFixed(0)); ok(c.v < 25, 'batida de frente');
}
const mine = ['240sx', '350z', 'supra', 'm3', 'gallardo'];
const run = (ev, pace, id, lvl, seed) => {
  const T = getTrack(ev.map, ev.layout), rivals = Career.prototype.rivalsFor.call({}, ev);
  const R = new Race({ event: ev, track: T, seed, player: { name: 'Eu', carId: id, stats: kit(car(id), lvl), visual: {} }, rivals }); let t = 0, nan = 0, far = 0; const dt = seed % 2 ? 1 / 60 : 1 / 30, log = {};
  while (R.state !== 'finished' && t < 600) { R.step(dt, autopilot(R, R.me, { pace })); t += dt; for (const e of R.drain()) log[e.type] = (log[e.type] || 0) + 1; for (const r of R.racers) { if (!Number.isFinite(r.body.x + r.body.z + r.body.v + r.progress)) nan++; far = Math.max(far, Math.abs(r.body.off) - T.wall); } R.hud(); }
  return { R, t, nan, far, log, T };
};
const [part, parts] = (process.argv[2] || '0/1').split('/').map(Number); // node tools/test-race.js 0/4 divide em processos
for (const ev of EVENTS.filter((_, i) => i % parts === part)) {
  const wins = [.8, .97].map(p => [1, 2, 3].map(s => run(ev, p, mine[ev.stage], ev.need >= 2 ? Math.min(3, 1 + ev.stage * .3) : ev.stage ? 1 : 0, s))), o = wins[1][0], res = o.R.result; for (const g of wins.flat()) { ok(g.R.result, ev.id + ' não terminou'); ok(!g.nan, ev.id + ' NaN'); ok(g.far <= 0, ev.id + ' fora ' + g.far); if (!g.R.result) continue;
    const v = g.R.goal / g.R.result.time; ok(ev.mode === 'eliminacao' || (v > 14 && v < 130), ev.id + ' tempo ' + g.R.result.time); if (ev.mode === 'eliminacao') { const out = g.R.racers.filter(r => r.eliminated).length; ok(g.R.me.finished ? out === ev.rivals : g.R.me.eliminated, ev.id + ' eliminação ' + out); } if (ev.mode === 'arrancada') ok(g.R.racers.every(r => Math.abs(r.body.off - r.lane) < 1.5), ev.id + ' faixa'); }
  if (res) console.log(ev.id.padEnd(13), ev.mode.padEnd(11), res.time.toFixed(1).padStart(6) + 's', String(res.topSpeed).padStart(4) + 'km/h', 'mediano', wins[0].map(g => g.R.result?.position).join(''), 'bom', wins[1].map(g => g.R.result?.position).join(''), ev.mode === 'drift' ? `bom ${wins[1].map(g => g.R.me.score)} mediano ${wins[0].map(g => g.R.me.score)} dist ${o.T.length | 0} drifts ${o.log.drift || 0} pts ${res.table.map(r => (r.isPlayer ? '*' : '') + r.score)}` : 'gap ' + (res.table.find(r => !r.isPlayer).time - res.time).toFixed(1), 'bat', o.log.hit || 0, 'fina', o.log.near || 0);
}
for (const m of ['centro', 'serra']) { // passeio livre, dt grande, dirigindo na contramão e trânsito
  const R = new Race({ event: { id: 'l', map: m, mode: 'livre', difficulty: .3 }, track: getTrack(m, 'a'), seed: 5, player: { name: 'Eu', carId: 'gol', stats: kit(car('gol'), 0) } }); const log = {}; let gapMin = 1e9;
  for (let i = 0; i < 20 * 240; i++) { R.step(1 / 20, i < 3600 ? autopilot(R, R.me, { pace: .9 }) : { throttle: 1, brake: 0, steer: Math.sin(i / 25), hand: i % 90 < 10, nitro: true }); for (const e of R.drain()) log[e.type] = (log[e.type] || 0) + 1; ok(Number.isFinite(R.me.body.x) && R.traffic.every(t => Number.isFinite(t.x + t.v)), 'livre NaN'); }
  if (R.state !== 'running' || R.traffic.length < 8 || !R.me.lapsDone) ok(false, 'livre'); console.log('livre', m, 'voltas', R.me.lapsDone, JSON.stringify(log));
  R.me.body.place(100, 0); R.me.body.h += Math.PI; for (let i = 0; i < 180; i++) R.step(1 / 60, { throttle: 1, brake: 0, steer: 0 }); ok(R.hud().wrongway, 'contramão');
}
{ // chefão com carro no máximo que a região permite
  for (const [i, id, l] of [[0, 'gol', 1], [3, 'm3', 2.5], [4, 'agera', 2], [4, 'veyron', 3]]) { const e = EVENTS.filter(v => v.stage === i), c = e.filter(v => v.mode !== 'drift').map(v => v.id.split('-')[1] + ':' + [1, 2].map(s => run(v, .9, id, l, s).R.result.position).join('')); console.log('preparado', id, 'nível', l, c.join(' ')); }
}
console.log(bad ? bad + ' falhas' : 'tudo certo'); process.exitCode = bad ? 1 : 0;
