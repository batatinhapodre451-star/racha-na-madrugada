// Modo carreira: puro, sem DOM nem THREE. Todo método que não pode acontecer lança Error com texto para mostrar ao jogador.
import { START_MONEY, brl, CARS, PERF, VISUAL, COLOR_PRICE, SWATCHES, defaultVisual, MAPS, RIVALS, MODES, EVENTS, BOSS_NEED } from './data.js';

const COLOR_NAMES = { color: 'Cor da pintura', vinylColor: 'Cor do vinil', wheelColor: 'Cor da roda', neonColor: 'Cor do neon', lightColor: 'Cor do farol' };
const COLOR_KEYS = Object.keys(COLOR_NAMES), LEVEL_COST = [1, 2, 3.6];
const PLACE = [1, .4, .2], REPEAT = .45, SELL = .65, SELL_PRIZE = .4, SELL_PARTS = .35, BOSS_CASH = .45;
const KEY = 'racha:save:';
const byId = Object.fromEntries(CARS.map(c => [c.id, c]));
const evById = Object.fromEntries(EVENTS.map(e => [e.id, e]));
const mapIdx = id => MAPS.findIndex(m => m.id === id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const isHex = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const round50 = v => Math.round(v / 50) * 50;
const zeroPerf = () => Object.fromEntries(PERF.map(p => [p.id, 0]));
const cleanPerf = p => Object.fromEntries(PERF.map(q => [q.id, clamp(Math.floor(num(obj(p)[q.id])), 0, 3)]));
function cleanVisual(v, spec) {
  const out = defaultVisual(spec); v = obj(v);
  for (const k in VISUAL) if (Number.isInteger(v[k]) && VISUAL[k].items[v[k]]) out[k] = v[k];
  for (const k of COLOR_KEYS) if (isHex(v[k])) out[k] = v[k];
  return out;
}
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const eventName = e => `${MODES[e.mode].name} em ${MAPS[mapIdx(e.map)].name}`;
const unlockText = stage => `Vença ${MAPS[stage - 1].boss.name}, chefe da região ${MAPS[stage - 1].name}`;

export function carStats(id, perf = {}) {
  const c = byId[id] || CARS[0], s = { hp: c.hp, mass: c.mass, grip: c.grip, brake: 1, nitro: 1, steer: 1, shift: 1, gears: c.gears, drive: c.drive };
  for (const p of PERF) {
    const n = perf[p.id] || 0;
    if (n) for (const k of ['hp', 'mass', 'grip', 'brake', 'nitro', 'steer', 'shift']) if (p[k]) s[k] *= 1 + p[k] * n;
  }
  return s;
}
export function ratingsOf(s) {
  const pw = s.hp / s.mass, pct = v => Math.round(clamp(v, 0, 1) * 100);
  return {
    velocidade: pct(.15 + .85 * (Math.cbrt(s.hp) - 4.8) / 7.2),
    aceleracao: pct(.12 + .88 * (Math.sqrt(pw * (s.drive === 'AWD' ? 1.1 : s.drive === 'FWD' ? .95 : 1)) - .32) / .85 + (s.shift - 1) * .06),
    controle: pct(.25 + (s.grip * s.steer - .94) * .85),
    freio: pct(.25 + (s.brake * Math.sqrt(s.grip) - .97) * .85 + (1400 - s.mass) / 9000),
  };
}

export class Career {
  constructor() {
    Object.assign(this, { v: 1, name: 'Piloto', money: 0, rep: 0, cars: [], active: 0, done: {}, bosses: [], pendingBoss: null, stats: { races: 0, wins: 0, topSpeed: 0, driftBest: 0, km: 0 }, slot: 1, savedAt: 0 });
  }
  static create({ name, carId, color, slot = 1 } = {}) {
    const spec = byId[carId];
    if (!spec || !spec.starter) throw new Error('Escolha um dos carros de início.');
    if (spec.price > START_MONEY) throw new Error('Esse carro passa do dinheiro inicial.');
    const c = new Career();
    c.name = String(name || '').trim().slice(0, 18) || 'Piloto';
    c.slot = clamp(Math.floor(num(slot, 1)), 1, 3);
    c.money = START_MONEY - spec.price;
    c.active = c._add(spec, color).uid;
    return c;
  }
  static from(json) {
    const j = obj(typeof json === 'string' ? JSON.parse(json) : json), c = new Career(), st = obj(j.stats);
    c.name = String(j.name || 'Piloto').slice(0, 18);
    c.money = Math.max(0, Math.round(num(j.money))); c.rep = Math.max(0, num(j.rep));
    c.slot = clamp(Math.floor(num(j.slot, 1)), 1, 3); c.savedAt = num(j.savedAt);
    const used = new Set();
    for (const r of Array.isArray(j.cars) ? j.cars : []) {
      const spec = r && byId[r.id]; if (!spec) continue;
      let uid = Number.isInteger(r.uid) && r.uid > 0 ? r.uid : 1; while (used.has(uid)) uid++; used.add(uid);
      const car = { uid, id: r.id, visual: cleanVisual(r.visual, spec), perf: cleanPerf(r.perf), owned: { ...obj(r.owned) }, wins: Math.max(0, num(r.wins)) };
      for (const k in VISUAL) if (car.visual[k]) car.owned[`${k}:${car.visual[k]}`] = true;
      if (r.prize) car.prize = true;
      c.cars.push(car);
    }
    if (!c.cars.length) c._add(CARS[0]);
    c.active = c.cars.some(x => x.uid === j.active) ? j.active : c.cars[0].uid;
    for (const [id, d] of Object.entries(obj(j.done))) if (evById[id]) c.done[id] = { wins: Math.max(0, num(obj(d).wins)), best: typeof obj(d).best === 'number' ? d.best : null, position: num(obj(d).position) || null };
    // chefes caem em ordem: só vale a sequência contínua
    const b = Array.isArray(j.bosses) ? j.bosses : [];
    for (const m of MAPS) { if (!b.includes(m.id)) break; c.bosses.push(m.id); }
    c.pendingBoss = c.bosses.includes(j.pendingBoss) ? j.pendingBoss : null;
    for (const k in c.stats) c.stats[k] = Math.max(0, num(st[k]));
    return c;
  }
  toJSON() {
    const { v, name, money, rep, cars, active, done, bosses, pendingBoss, stats, slot, savedAt } = this;
    return JSON.parse(JSON.stringify({ v, name, money, rep, cars, active, done, bosses, pendingBoss, stats, slot, savedAt }));
  }
  _add(spec, color) {
    const visual = defaultVisual(spec); if (isHex(color)) visual.color = color;
    const car = { uid: this.cars.reduce((m, c) => Math.max(m, c.uid), 0) + 1, id: spec.id, visual, perf: zeroPerf(), owned: {}, wins: 0 };
    this.cars.push(car); return car;
  }
  _pay(v) {
    if (v > this.money) throw new Error(`Faltam ${brl(v - this.money)} para fechar a compra.`);
    this.money -= v;
  }
  _car(uid) { const c = this.cars.find(x => x.uid === uid); if (!c) throw new Error('Esse carro não está na sua garagem.'); return c; }

  get car() { return this.cars.find(c => c.uid === this.active) || this.cars[0]; }
  spec(car = this.car) { return byId[typeof car === 'string' ? car : car.id]; }
  get stage() { return this.bosses.length; }
  mapUnlocked(id) { const i = mapIdx(id); return i >= 0 && i <= this.stage; }
  mapProgress(id) {
    const list = EVENTS.filter(e => e.map === id && !e.boss), wins = list.filter(e => this.done[e.id]?.wins > 0).length;
    return { wins, need: BOSS_NEED, bossReady: this.mapUnlocked(id) && wins >= BOSS_NEED, bossBeaten: this.bosses.includes(id), total: list.length };
  }
  events(mapId) {
    const open = this.mapUnlocked(mapId), { wins } = this.mapProgress(mapId);
    return EVENTS.filter(e => e.map === mapId).map(e => {
      const d = this.done[e.id], miss = e.need - wins, unlocked = open && miss <= 0;
      const reason = unlocked ? '' : !open ? unlockText(mapIdx(mapId)) : `Falta${miss > 1 ? 'm' : ''} ${miss} vitória${miss > 1 ? 's' : ''} em corridas diferentes da região`;
      return { ...e, unlocked, won: !!(d && d.wins > 0), best: d ? d.best : null, reason };
    });
  }

  shop() {
    return CARS.map(c => {
      const unlocked = c.stage <= this.stage, affordable = this.money >= c.price, owned = this.cars.some(x => x.id === c.id);
      return { ...c, unlocked, owned, affordable, reason: owned ? 'Já está na garagem' : !unlocked ? unlockText(c.stage) : affordable ? '' : `Faltam ${brl(c.price - this.money)}` };
    });
  }
  buyCar(id, color) {
    const c = byId[id];
    if (!c) throw new Error('Carro não encontrado na loja.');
    if (c.stage > this.stage) throw new Error(`${c.name} ainda está bloqueado. ${unlockText(c.stage)}.`);
    if (this.cars.some(x => x.id === id)) throw new Error('Você já tem esse carro na garagem.');
    this._pay(c.price);
    const car = this._add(c, color); this.active = car.uid; return car;
  }
  sellValue(car) {
    let parts = 0;
    for (const p of PERF) for (let n = 1; n <= (car.perf[p.id] || 0); n++) parts += this.perfPrice(car, p.id, n);
    for (const k in car.owned) { const [key, i] = k.split(':'); parts += this.visualPrice(key, +i); }
    // carro ganho do chefe vale menos na venda, senão pegar e revender seria sempre melhor que a grana
    return round50(this.spec(car).price * (car.prize ? SELL_PRIZE : SELL) + (car.prize ? 0 : parts * SELL_PARTS));
  }
  sellCar(uid) {
    const car = this._car(uid);
    if (this.cars.length < 2) throw new Error('Esse é o seu único carro. Sem ele não tem corrida.');
    const v = this.sellValue(car);
    this.cars.splice(this.cars.indexOf(car), 1); this.money += v;
    if (this.active === uid) this.active = this.cars[0].uid;
    return v;
  }
  setActive(uid) { this.active = this._car(uid).uid; return this.car; }

  perfPrice(car, partId, level) {
    const p = PERF.find(x => x.id === partId);
    if (!p || !(level >= 1 && level <= 3)) return 0;
    return round50(Math.max(p.min, this.spec(car).price * p.f) * LEVEL_COST[level - 1]);
  }
  buyPerf(partId) {
    const p = PERF.find(x => x.id === partId), car = this.car;
    if (!p) throw new Error('Peça não encontrada.');
    const n = (car.perf[partId] || 0) + 1;
    if (n > 3) throw new Error(`${p.name} já está no nível máximo.`);
    if (this.stage < n - 1) throw new Error(`${p.name} nível ${n} ainda está bloqueado. ${unlockText(n - 1)}.`);
    this._pay(this.perfPrice(car, partId, n));
    car.perf[partId] = n; return n;
  }
  visualPrice(key, idx) { return VISUAL[key]?.items[idx]?.price || 0; }
  quoteVisual(nv) {
    const car = this.car, items = [], locked = [];
    for (const k in VISUAL) {
      const i = nv?.[k]; if (i === undefined || i === car.visual[k]) continue;
      const it = VISUAL[k].items[i]; if (!it) throw new Error(`Opção inválida em ${VISUAL[k].name}.`);
      if (i === 0 || car.owned[`${k}:${i}`]) continue;
      const name = `${VISUAL[k].name}: ${it.name}`;
      if ((it.stage || 0) > this.stage) locked.push({ key: k, name, reason: unlockText(it.stage) });
      else items.push({ key: k, name, price: it.price });
    }
    for (const k of COLOR_KEYS) {
      const c = nv?.[k]; if (c === undefined || String(c).toLowerCase() === car.visual[k].toLowerCase()) continue;
      if (!isHex(c)) throw new Error(`${COLOR_NAMES[k]} inválida.`);
      items.push({ key: k, name: COLOR_NAMES[k], price: COLOR_PRICE });
    }
    return { total: items.reduce((s, i) => s + i.price, 0), items, locked };
  }
  applyVisual(nv) {
    const q = this.quoteVisual(nv), car = this.car;
    if (q.locked.length) throw new Error(`${q.locked[0].name} ainda está bloqueado. ${q.locked[0].reason}.`);
    this._pay(q.total);
    for (const k in VISUAL) if (nv?.[k] !== undefined) { car.visual[k] = nv[k]; if (nv[k]) car.owned[`${k}:${nv[k]}`] = true; }
    for (const k of COLOR_KEYS) if (nv?.[k] !== undefined) car.visual[k] = nv[k];
    return q;
  }

  statsOf(car = this.car) { return carStats(car.id, car.perf); }
  ratings(car = this.car) { return ratingsOf(this.statsOf(car)); }
  styleOf(car = this.car) {
    let s = 0, max = 0;
    for (const k in VISUAL) { s += VISUAL[k].items[car.visual[k]]?.style || 0; max += Math.max(...VISUAL[k].items.map(i => i.style || 0)); }
    return Math.round(s / max * 100);
  }

  rivalsFor(event) {
    const stage = clamp(Math.floor(num(event.stage, Math.max(0, mapIdx(event.map)))), 0, 4), dif = clamp(num(event.difficulty, .12 + stage * .18), 0, 1), r = rng(hash(event.id || event.map + event.mode));
    const b = MAPS[stage].boss, bossPerf = zeroPerf(), blv = [1, 2, 2, 3, 1][stage], pw = s => s.hp / s.mass; // preparo do chefe: forte, mas alcançável com o dinheiro da região
    for (const p of PERF) bossPerf[p.id] = (stage < 4 ? ['turbo', 'ecu', 'peso'] : ['ecu', 'peso']).includes(p.id) ? blv - 1 : blv;
    if (event.boss || event.mode === 'chefe') {
      const perf = bossPerf;
      return [{ name: b.name, carId: b.car, stats: carStats(b.car, perf), visual: cleanVisual(b.visual, byId[b.car]), skill: dif }];
    }
    const k = +(String(event.id).split('-').pop()) || 0; // corridas finais da região puxam carro melhor
    let pool = stage === 0 ? CARS.filter(c => c.starter && (c.id !== 'eclipse' || k >= 4)) : CARS.filter(c => c.stage <= 4 && (c.stage === stage || (c.stage === stage - 1 && !c.starter)));
    if (stage === 4 && k < 4) pool = pool.filter(c => c.hp < 1000);
    const names = [...RIVALS], n = num(event.rivals, 3), out = [];
    for (let i = 0; i < n; i++) {
      const spec = pool[Math.floor(r() * pool.length)], perf = zeroPerf(), old = Math.max(0, stage - spec.stage);
      const lv = clamp(stage * .35 + k * .1 + old * .6, 0, 3);
      for (const p of PERF) perf[p.id] = clamp(Math.floor(lv + r() * .9), 0, Math.min(3, stage + 1));
      // ninguém da região anda mais que o chefe dela
      for (const id of ['turbo', 'motor', 'ecu', 'peso', 'turbo', 'motor', 'turbo', 'motor']) if (perf[id] && pw(carStats(spec.id, perf)) > pw(carStats(b.car, bossPerf)) * (.8 + k * .025)) perf[id]--;
      const v = defaultVisual(spec); v.color = r() < .5 ? spec.colors[Math.floor(r() * spec.colors.length)] : SWATCHES[Math.floor(r() * SWATCHES.length)];
      for (const key in VISUAL) if (r() < .25 + stage * .16) {
        const ok = VISUAL[key].items.map((it, j) => [it, j]).filter(([it, j]) => j && (it.stage || 0) <= stage);
        if (ok.length) v[key] = ok[Math.floor(r() * ok.length)][1];
      }
      v.vinylColor = SWATCHES[Math.floor(r() * SWATCHES.length)]; v.neonColor = SWATCHES[Math.floor(r() * 11)];
      out.push({ name: names.splice(Math.floor(r() * names.length), 1)[0] || `Corredor ${i + 1}`, carId: spec.id, stats: carStats(spec.id, perf), visual: v, skill: clamp(dif + (r() - .5) * .12 - i * .03, .05, 1) });
    }
    return out;
  }

  finish(event, result) {
    const ev = evById[typeof event === 'string' ? event : event?.id];
    if (!ev) throw new Error('Essa corrida não faz parte da carreira.');
    result = result || {};
    const pos = Math.max(1, Math.floor(num(result.position, 99))), win = result.win === undefined ? pos === 1 : !!result.win;
    const before = this.events(ev.map), wasReady = this.mapProgress(ev.map).bossReady, d = this.done[ev.id] || { wins: 0, best: null, position: null };
    const firstWin = win && !d.wins, rate = d.wins ? REPEAT : 1, share = win ? 1 : pos === 1 ? PLACE[1] : PLACE[pos - 1] || 0;
    // perder do chefe paga como corrida comum (o prêmio dele é 5x), senão valeria a pena perder de propósito
    const base = ev.boss && !win ? ev.prize / 5 : ev.prize;
    let prize = round50(base * share * rate);
    const bonus = [], unlocked = [];
    const add = (name, value) => { value = round50(value); if (value > 0) { bonus.push({ name, value }); prize += value; } };
    if (win) add('Estilo do carro', ev.prize / (ev.boss ? 5 : 1) * rate * .3 * this.styleOf() / 100);
    const top = num(result.topSpeed), score = num(result.score), S = this.stats;
    if (Math.floor(top / 100) > Math.floor(S.topSpeed / 100) && top >= 200) add(`Passou de ${Math.floor(top / 100) * 100} km/h`, 1000 * Math.floor(top / 100));
    S.races++; S.topSpeed = Math.max(S.topSpeed, Math.round(top)); S.km += Math.max(0, num(result.km));
    if (ev.mode === 'drift') S.driftBest = Math.max(S.driftBest, Math.round(score));
    if (win) { S.wins++; d.wins++; this.car.wins++; }
    d.position = d.position ? Math.min(d.position, pos) : pos;
    if (ev.mode === 'drift') { if (score > 0) d.best = Math.max(d.best || 0, score); }
    else if (num(result.time) > 0 && pos < 99) d.best = d.best ? Math.min(d.best, result.time) : result.time;
    this.done[ev.id] = d;
    const rep = Math.round(ev.rep * share * rate); this.rep += rep;

    const out = { prize, rep, bonus, firstWin, unlocked, bossBeaten: null, bossCar: null, bossLine: null }, map = MAPS[mapIdx(ev.map)];
    if (ev.boss) out.bossLine = win ? map.boss.lose : map.boss.line;
    this.money += prize;
    if (ev.boss && win && !this.bosses.includes(ev.map) && MAPS[this.stage]?.id === ev.map) {
      if (this.pendingBoss) this.claimBossPrize('grana'); // prêmio esquecido não se perde
      this.bosses.push(ev.map); this.pendingBoss = ev.map; out.bossBeaten = ev.map; out.bossCar = map.boss.car;
      const st = this.stage;
      if (MAPS[st]) unlocked.push(`Nova região: ${MAPS[st].name}`);
      else unlocked.push('Você zerou a carreira. A cidade é sua.');
      const cars = CARS.filter(c => c.stage === st).map(c => c.name); if (cars.length) unlocked.push(`Na loja: ${cars.join(', ')}`);
      if (st < 3) unlocked.push(`Peças de desempenho nível ${st + 1}`);
      if (Object.values(VISUAL).some(g => g.items.some(i => i.stage === st))) unlocked.push('Peças novas de visual');
    } else if (firstWin) {
      this.events(ev.map).forEach((e, i) => { if (e.unlocked && !before[i].unlocked && !e.boss) unlocked.push(`Nova corrida: ${eventName(e)}`); });
      if (!wasReady && this.mapProgress(ev.map).bossReady) unlocked.push(`${map.boss.name}, chefe do ${map.boss.team}, aceitou o desafio`);
    }
    return out;
  }
  claimBossPrize(kind) {
    if (!this.pendingBoss) throw new Error('Não tem prêmio de chefe para receber.');
    if (kind !== 'carro' && kind !== 'grana') throw new Error('Escolha o carro ou a grana.');
    const b = MAPS[mapIdx(this.pendingBoss)].boss, spec = byId[b.car];
    this.pendingBoss = null;
    if (kind === 'grana') { const money = round50(spec.price * BOSS_CASH); this.money += money; return { money, car: null }; }
    const car = this._add(spec); car.prize = true; car.visual = cleanVisual(b.visual, spec);
    for (const k in VISUAL) if (car.visual[k]) car.owned[`${k}:${car.visual[k]}`] = true;
    return { money: 0, car };
  }
}

// Três vagas de save. loadSlots() devolve [Career|null, Career|null, Career|null] (vaga 1 no índice 0).
export function loadSlots() {
  return [1, 2, 3].map(n => { try { const t = localStorage.getItem(KEY + n); if (!t) return null; const c = Career.from(t); c.slot = n; return c; } catch { return null; } });
}
export function saveSlot(career) {
  try { career.savedAt = Date.now(); localStorage.setItem(KEY + career.slot, JSON.stringify(career)); return true; } catch { return false; }
}
export function eraseSlot(n) { try { localStorage.removeItem(KEY + n); return true; } catch { return false; } }
export function exportCode(career) {
  let s = ''; for (const b of new TextEncoder().encode(JSON.stringify(career))) s += String.fromCharCode(b);
  return 'RACHA1.' + btoa(s);
}
export function importCode(txt) {
  try {
    const t = String(txt).replace(/\s+/g, ''); if (!t.startsWith('RACHA1.')) throw 0;
    const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.slice(7)), c => c.charCodeAt(0))));
    if (!Array.isArray(j.cars) || !j.cars.length) throw 0;
    return Career.from(j);
  } catch { throw new Error('Código de save inválido. Copie o texto inteiro e tente de novo.'); }
}
