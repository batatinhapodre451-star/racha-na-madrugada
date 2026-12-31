// node tools/test-career.js : regras, erros, save e simulação de carreiras inteiras.
import assert from 'node:assert/strict';
const mem = new Map(); globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
const { Career, loadSlots, saveSlot, eraseSlot, exportCode, importCode, carStats } = await import('../js/career.js');
const { CARS, MAPS, EVENTS, PERF, START_MONEY, brl } = await import('../js/data.js');
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const win = { position: 1, win: true, time: 60, topSpeed: 180, score: 100 };

for (const c of CARS.filter(c => c.starter)) {
  const k = Career.create({ name: 'Zé', carId: c.id, slot: 1 });
  assert.equal(k.money, START_MONEY - c.price);
  k.buyPerf('motor'); k.buyPerf('turbo'); assert.ok(k.money >= 0);
  assert.throws(() => k.buyPerf('motor'), /bloqueado/);
}
assert.throws(() => Career.create({ carId: 'supra' }), /início/);
const a = Career.create({ name: 'João', carId: 'gol', color: '#123456', slot: 2 });
assert.throws(() => a.buyCar('supra'), /bloqueado/); assert.throws(() => a.buyCar('gol'), /já tem/); assert.throws(() => a.buyCar('eclipse'), /Faltam/);
assert.throws(() => a.sellCar(a.active), /único/); assert.throws(() => a.claimBossPrize('carro'), /prêmio/); assert.throws(() => a.setActive(99), /garagem/);
assert.throws(() => a.applyVisual({ finish: 3 }), /bloqueado/); assert.throws(() => a.applyVisual({ color: 'azul' }), /inválida/);
let m = a.money; a.applyVisual({ ...a.car.visual, spoiler: 2, color: '#c4161c' }); assert.equal(m - a.money, 2000);
m = a.money; a.applyVisual({ spoiler: 0 }); a.applyVisual({ spoiler: 2 }); assert.equal(a.money, m, 'peça comprada é grátis');
assert.ok(a.styleOf() > 0); assert.deepEqual(Career.from(JSON.stringify(a)).toJSON(), a.toJSON());
assert.ok(saveSlot(a)); assert.equal(loadSlots()[1].name, 'João'); assert.equal(importCode(exportCode(a)).name, 'João'); eraseSlot(2); assert.equal(loadSlots()[1], null);
mem.set('racha:save:1', '{lixo'); assert.equal(loadSlots()[0], null);
assert.throws(() => importCode('abc'), /inválido/); assert.ok(Career.from({}).car); assert.ok(Career.from(null).car);
// ficar em último sempre não trava, e perder do chefe não rende mais que vencer
const z = Career.from(a); z.money = 0; for (let i = 0; i < 20; i++) z.finish('centro-0', { position: 4, win: false }); assert.equal(z.money, 0); assert.ok(z.events('centro')[0].unlocked);
assert.ok(z.finish('centro-chefe', { position: 2, win: false }).prize < 4500);
// rivais
for (const e of EVENTS) {
  const r = a.rivalsFor(e); assert.equal(r.length, e.rivals); assert.deepEqual(r, a.rivalsFor(e));
  assert.equal(new Set(r.map(x => x.name)).size, r.length);
  for (const x of r) assert.ok(x.skill > 0 && x.skill <= 1 && Object.values(x.stats).every(v => typeof v === 'string' || v > 0));
}
for (const id of ['gol', 'eclipse', 'supra', 'agera', 'f312t']) { const s = Career.from({ cars: [{ id }] }); console.log(id.padEnd(8), JSON.stringify(s.ratings()), brl(s.sellValue(s.car))); Object.values(s.ratings()).forEach(v => assert.ok(v >= 0 && v <= 100)); }

// carreira completa: vence 75%, repete corrida se faltar dinheiro, compra carro e peças
let regions = 0, short = 0, maxExtra = 0;
function career(seed, carId, log) {
  const r = rnd(seed), k = Career.create({ name: 'Bot', carId, slot: 1 }); let races = 0;
  // mexe no carro só até empatar com o chefe da região, o resto fica para o próximo carro
  const ratio = s => s.hp / s.mass, foe = () => ratio(k.rivalsFor(EVENTS.find(e => e.boss && e.stage === Math.min(4, k.stage)))[0].stats);
  const upgrade = reserve => { for (let go = true; go;) { go = false; for (const p of PERF) { const n = k.car.perf[p.id] + 1; if (ratio(k.statsOf()) < foe() && n <= 3 && n - 1 <= k.stage && k.money - k.perfPrice(k.car, p.id, n) >= reserve) { k.buyPerf(p.id); go = true; } } } };
  upgrade(0);
  for (const map of MAPS) {
    const start = races; let earned = 0;
    assert.ok(k.mapUnlocked(map.id));
    for (let guard = 0; !k.bosses.includes(map.id); guard++) {
      assert.ok(guard < 80, 'preso em ' + map.id);
      const ev = k.events(map.id).filter(e => e.unlocked); assert.ok(ev.length);
      const boss = ev.find(e => e.boss), e = ev.find(e => !e.won && !e.boss) || boss, ok = r() < .75;
      const o = k.finish(e, ok ? { ...win, topSpeed: 180 + k.stage * 50 } : { position: 2 + Math.floor(r() * 3), win: false, time: 70 }); races++; earned += o.prize; if (!k.bosses.includes(map.id)) upgrade(0);
    }
    const pre = k.statsOf(), cash = k.claimBossPrize('grana').money; earned += cash;
    const next = CARS.filter(c => c.stage === k.stage && !k.cars.some(x => x.id === c.id)).sort((x, y) => x.price - y.price);
    const best = next.filter(c => c.price <= k.money && c.hp > k.spec().hp).pop();
    const p = pre, b = k.rivalsFor(EVENTS.find(e => e.map === map.id && e.boss))[0].stats;
    if (log) console.log(`${map.name.padEnd(14)} corridas ${String(races - start).padStart(2)}  ganhou ${brl(earned).padStart(13)}  caixa ${brl(k.money).padStart(13)}  cv/t jogador ${Math.round(p.hp / p.mass * 1000)} x chefe ${Math.round(b.hp / b.mass * 1000)}  compra: ${best ? best.name : '-'}`);
    assert.ok(p.hp / p.mass > b.hp / b.mass * .75, 'chefe forte demais em ' + map.id);
    if (k.stage < 5) { // quem gastou demais em peça repete corrida até dar
      let extra = 0; for (; !next.some(c => c.price <= k.money); extra++) { assert.ok(extra < 6, `sem carro para a região ${k.stage}`); if (r() < .75) k.finish(`${map.id}-6`, win); }
      regions++; if (extra) { short++; maxExtra = Math.max(maxExtra, extra); races += extra; }
      if (best) k.buyCar(best.id); upgrade(0); }
  }
  assert.equal(k.stage, 5); assert.ok(k.shop().find(c => c.id === 'f312t').unlocked);
  return races;
}
career(11, 'gol', true);
const all = []; for (let s = 1; s <= 200; s++) all.push(career(s * 7919, CARS.filter(c => c.starter)[s % 5].id));
console.log(`trocas de região sem dinheiro na hora: ${short} de ${regions} (no máximo ${maxExtra} corridas repetidas para resolver)`);
console.log(`200 carreiras: ${Math.min(...all)} a ${Math.max(...all)} corridas, média ${(all.reduce((x, y) => x + y) / 200).toFixed(1)}`);
// prêmio do chefe em carro
const q = Career.create({ carId: 'gol' }); for (let i = 0; i < 7; i++) q.finish(`centro-${i}`, win); const f = q.finish('centro-chefe', win);
assert.equal(f.bossBeaten, 'centro'); const c2 = Career.from(JSON.stringify(q)); c2.claimBossPrize('carro'); assert.equal(c2.cars[1].id, 'eclipse'); assert.throws(() => c2.claimBossPrize('grana')); assert.equal(c2.finish('centro-chefe', win).bossBeaten, null);
console.log(f.unlocked.join(' | ')); console.log('OK');
