// Som 100% sintetizado: motor, pneu, vento, nitro, efeitos e música em loop. Sem AudioContext, tudo vira silêncio sem erro.
const n0 = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hz = m => 440 * 2 ** ((m - 69) / 12);
// Cada faixa: progressão (raiz MIDI) e um tocador por semicolcheia. bar conta compassos desde o início da faixa.
const TRACKS = [
  { name: 'Fio Desencapado', bpm: 138, roots: [28, 28, 31, 26, 28, 28, 24, 26], play: breakbeat },
  { name: 'Ferrugem no Dente', bpm: 152, roots: [26, 26, 29, 24, 26, 26, 22, 24], play: metal },
  { name: 'Grave no Porta-Malas', bpm: 88, roots: [29, 29, 25, 27, 29, 32, 25, 24], play: hiphop },
];
const MENU = { name: 'Garagem Acesa', bpm: 98, roots: [33, 29, 36, 31], play: menu };

export class GameAudio {
  constructor() { this.ctx = null; this.vol = { master: .8, motor: .7, musica: .6 }; this.mode = 'off'; this.track = ''; this.on = false; this._i = 0; this._last = { throttle: 0, gear: 1, load: 0 }; this._t = {}; this._pop = 0; }

  start() {
    if (this.ctx) { try { this.ctx.resume?.()?.catch?.(() => {}); } catch { /* segue mudo */ } return; }
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC({ latencyHint: 'interactive' });
      c.resume?.()?.catch?.(() => {});
      this.master = c.createGain();
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 16; lim.attack.value = .003; lim.release.value = .18;
      this.master.connect(lim).connect(c.destination);
      this.motor = this._gain(0, this.master); this.sfx = this._gain(.9, this.master); this.mus = this._gain(0, this.master);
      const b = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this._buildEngine(); this._buildMusic(); this._applyVol();
      this._startMusic();
    } catch (e) { this.ctx = null; }
  }
  _gain(v, to) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  _filter(type, f, q, to) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; }
  _shape(k, to) { const w = this.ctx.createWaveShaper(), a = new Float32Array(1025); for (let i = 0; i < 1025; i++) a[i] = Math.tanh((i / 512 - 1) * k); w.curve = a; w.connect(to); return w; }
  _loop(rate, to) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random()); return s; }
  _set(p, v, tau = .04) { p.setTargetAtTime(v, this.ctx.currentTime, tau); }

  _buildEngine() {
    const c = this.ctx, E = this.eng = {};
    E.out = this._gain(0, this.motor);
    E.lp = this._filter('lowpass', 500, 1.1, E.out);
    const body = this._filter('peaking', 180, 1, E.lp); body.gain.value = 6; // caixa do carro
    const drive = E.drive = this._shape(2.2, body);
    // harmônicos em relação à frequência de explosão: meia ordem dá o ronco, ordens altas dão o grito
    E.osc = [['sawtooth', .5, .34, 0], ['sawtooth', 1, .4, 6], ['sawtooth', 1.5, .13, -9], ['square', 2, .12, 4], ['sine', .5, .5, 0]].map(([type, mul, g, det]) => {
      const o = c.createOscillator(), a = this._gain(g, drive); o.type = type; o.detune.value = det; o.frequency.value = 40 * mul; o.connect(a); o.start(); return { o, mul, a };
    });
    // tremor irregular da marcha lenta
    E.lope = this._gain(0, E.out.gain); const lfo = E.lfo = c.createOscillator(); lfo.frequency.value = 13; lfo.connect(E.lope); lfo.start();
    const layer = (type, f, q, rate) => { const g = this._gain(0, this.motor), b = this._filter(type, f, q, g); this._loop(rate, b); return { g: g.gain, f: b.frequency }; };
    E.intake = layer('bandpass', 700, 1.4, .8); E.wind = layer('bandpass', 500, .5, .6); E.road = layer('lowpass', 180, .7, .5);
    E.jet = layer('bandpass', 1900, .8, 1.3); E.rain = layer('highpass', 4200, .5, 1);
    E.sk = this._gain(0, this.motor); // pneu: dois tons roucos + chiado
    const sf = E.skf = this._filter('bandpass', 1150, 5, E.sk); this._loop(.9, sf);
    E.sko = [780, 1130].map(f => { const o = c.createOscillator(), g = this._gain(.07, E.sk); o.type = 'triangle'; o.frequency.value = f; o.connect(g); o.start(); return o; });
    const wob = c.createOscillator(), wg = this._gain(35); wob.frequency.value = 23; wob.connect(wg); E.sko.forEach(o => wg.connect(o.frequency)); wob.start();
    E.tg = this._gain(0, this.motor); E.to = c.createOscillator(); E.to.type = 'sine'; E.to.connect(E.tg); E.to.start();
  }
  engine(on) { this.on = !!on; if (!on && this.ctx) this._quiet(); }
  _quiet() { const E = this.eng; for (const p of [E.out.gain, E.lope.gain, E.intake.g, E.wind.g, E.road.g, E.jet.g, E.rain.g, E.sk.gain, E.tg.gain]) this._set(p, 0, .08); }

  update(dt, s) {
    if (!this.ctx || !this.on || !s) return;
    try {
      const E = this.eng, L = this._last, r = cl(n0(s.rpm), 0, 1.1), th = cl(n0(s.throttle)), v = Math.max(0, Math.abs(n0(s.speed))), gear = n0(s.gear, 1), turbo = cl(n0(s.turbo), 0, 3), slip = cl(n0(s.slip)), now = this.ctx.currentTime;
      dt = cl(n0(dt, .016), .001, .1);
      const f = 30 + r * 235; // explosões por segundo de um 4 cilindros, 900 a 8000 rpm
      for (const o of E.osc) this._set(o.o.frequency, f * o.mul, .025);
      L.load += (th - L.load) * Math.min(1, dt * 9);
      const ld = L.load;
      this._set(E.lp.frequency, 260 + r * 1500 + ld * (900 + r * 3600));
      this._set(E.osc[4].a.gain, .35 + ld * .45 * (1 - r * .5));
      this._set(E.osc[3].a.gain, .05 + r * ld * .2);
      this._set(E.out.gain, .13 + ld * .17 + r * .06);
      const idle = cl(1 - r * 5); this._set(E.lope.gain, .05 * idle); this._set(E.lfo.frequency, 9 + r * 30);
      this._set(E.intake.g, ld * (.03 + r * .13)); this._set(E.intake.f, 420 + r * 1700);
      const w = cl(v / 320, 0, 1.4); this._set(E.wind.g, w * w * .16, .1); this._set(E.wind.f, 350 + w * 900, .1);
      this._set(E.road.g, cl(v / 120) * (s.offroad ? .5 : .1)); this._set(E.rain.g, cl(n0(+s.rain)) * (.02 + w * .05), .2);
      const sk = v > 12 ? cl((slip - .12) * 1.5) : 0;
      this._set(E.sk.gain, sk * (s.offroad ? .08 : .3) * (s.rain ? .6 : 1), .05); this._set(E.skf.frequency, 950 + sk * 350 + v);
      this._set(E.jet.g, s.nitro ? .26 : 0, .07); this._set(E.jet.f, s.nitro ? 2600 : 1300, .25);
      const sp = turbo ? ld * r : 0; this._set(E.tg.gain, sp * sp * .012 * turbo, .12); this._set(E.to.frequency, 2200 + r * 5200 + turbo * 300, .15);
      const lift = L.throttle > .6 && th < .25, shift = gear !== L.gear && gear > 0 && L.gear > 0;
      if (turbo && (lift || (shift && gear > L.gear)) && r > .35 && this._free('bov', .35)) this._hiss(now, .22 + turbo * .05, .07 * turbo, 5200, 1400, this.motor);
      if (lift && r > .5) this._pop = .55;
      if (shift && gear > L.gear && r > .6) this._bang(now + .03, .32);
      if (this._pop > 0) { this._pop -= dt; if (th > .4) this._pop = 0; else if (Math.random() < dt * 16 && this._free('pop', .045)) this._bang(now, .1 + Math.random() * .25); }
      L.throttle = th; L.gear = gear;
    } catch { /* som nunca derruba o jogo */ }
  }
  _free(k, gap) { const t = this.ctx.currentTime; if (t - (this._t[k] ?? -9) < gap) return false; this._t[k] = t; return true; }
  _bang(t, g) { this._burst(t, .07, g, 'lowpass', 900 + Math.random() * 900, 2, this.motor); this._tone(t, .08, 130, 55, g * .7, 'sine', this.motor); }
  // blocos básicos de som
  _env(t, dur, g, to, atk = .003) { const a = this.ctx.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + atk); a.gain.exponentialRampToValueAtTime(.0008, t + Math.max(dur, atk + .01)); a.connect(to); return a; }
  _tone(t, dur, f0, f1, g, type = 'sine', to = this.sfx, atk) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const a = this._env(t, dur, g, to, atk); o.connect(a); o.onended = () => a.disconnect(); o.start(t); o.stop(t + dur + .02); return o;
  }
  _burst(t, dur, g, type, f, q = 1, to = this.sfx, f1) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; const a = this._env(t, dur, g, to), b = this._filter(type, f, q, a);
    if (f1) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); }
    s.connect(b); s.onended = () => a.disconnect(); s.start(t, Math.random() * 1.5); s.stop(t + dur + .02);
  }
  _hiss(t, dur, g, f0, f1, to) { this._burst(t, dur, g, 'bandpass', f0, 1.6, to, f1); }

  play(name) {
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime + .005, T = (d, dur, a, b, g, ty) => this._tone(t + d, dur, a, b, g, ty);
      const gap = { hit: .09, near: .15, drift: .15, click: .03 }[name]; if (gap && !this._free(name, gap)) return;
      switch (name) {
        case 'click': T(0, .05, 1500, 900, .16, 'square'); this._burst(t, .025, .2, 'highpass', 3500); break;
        case 'back': T(0, .09, 700, 330, .16, 'square'); break;
        case 'buy': [660, 880, 1320].forEach((f, i) => T(i * .07, .22, f, f, .2, 'triangle')); this._burst(t + .02, .12, .22, 'bandpass', 5200, 3); this._burst(t + .16, .2, .15, 'highpass', 7000); break;
        case 'deny': T(0, .12, 190, 170, .22, 'sawtooth'); T(.13, .2, 140, 120, .22, 'sawtooth'); break;
        case 'count': T(0, .22, 440, 440, .3, 'square'); T(0, .16, 110, 60, .5); break;
        case 'go': T(0, .6, 880, 880, .28, 'square'); T(0, .6, 1320, 1320, .16, 'sawtooth'); T(0, .4, 140, 45, .6); break;
        case 'gear': this._burst(t, .05, .28, 'bandpass', 1500, 2); T(0, .06, 210, 90, .28); break;
        case 'perfect': T(0, .1, 988, 988, .2, 'triangle'); T(.07, .28, 1480, 1480, .22, 'triangle'); break;
        case 'hit': this._burst(t, .3, .85, 'lowpass', 1500, 1, this.sfx, 200); T(0, .22, 120, 38, .8); [611, 1373, 2210].forEach(f => T(.01, .3, f, f * .97, .06, 'square')); break;
        case 'nitro': this._burst(t, .7, .4, 'bandpass', 700, .8, this.sfx, 4500); T(0, .5, 60, 150, .4, 'sawtooth'); break;
        case 'win': [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => { T(i * .11, i > 5 ? .9 : .2, hz(64 + n), hz(64 + n), .17, 'sawtooth'); T(i * .11, .25, hz(52 + n), hz(52 + n), .18, 'square'); }); break;
        case 'lose': [0, -2, -5, -9].forEach((n, i) => T(i * .22, .45, hz(57 + n), hz(56.4 + n), .2, 'sawtooth')); break;
        case 'near': this._burst(t, .32, .4, 'bandpass', 2600, 1, this.sfx, 500); break;
        case 'drift': T(0, .14, 740, 1110, .13, 'triangle'); break;
      }
    } catch { /* idem */ }
  }
  setVolume(v = {}) { for (const k in this.vol) if (v && typeof v[k] === 'number') this.vol[k] = cl(n0(v[k], this.vol[k])); if (this.ctx) this._applyVol(); }
  _applyVol() { this._set(this.master.gain, this.vol.master); this._set(this.motor.gain, this.vol.motor * .9); this._set(this.mus.gain, this.vol.musica * .85); }

  // música
  _buildMusic() {
    const c = this.ctx, M = this.m = {};
    M.out = this._gain(1, this.mus); M.drum = this._gain(.9, M.out); M.duck = this._gain(1, M.out);
    // guitarra: distorção + caixa falante
    const cab = this._filter('lowpass', 3600, .8, this._gain(.2, M.duck)), hp = this._filter('highpass', 95, .7, cab); M.gtr = this._shape(9, hp);
    M.bass = this._shape(2.4, this._filter('lowpass', 900, 1, this._gain(.5, M.duck)));
    M.b808 = this._shape(1.8, this._gain(.75, M.out));
    M.syn = this._gain(.5, M.duck);
    const dl = c.createDelay(1), fb = this._gain(.34, dl); M.delay = dl; dl.connect(fb); dl.connect(this._gain(.4, M.duck)); M.send = this._gain(.5, dl); M.syn.connect(M.send);
  }
  music(mode) {
    if (!['menu', 'corrida', 'off'].includes(mode)) mode = 'off';
    if (mode === this.mode && (mode === 'off' || this._timer)) return;
    if (mode === 'corrida' && this.mode !== 'corrida') this._i = Math.floor(Math.random() * TRACKS.length);
    this.mode = mode; this._startMusic();
  }
  next() { if (this.mode === 'corrida') { this._i = (this._i + 1) % TRACKS.length; this._startMusic(); } return this.track; }
  _startMusic() {
    clearInterval(this._timer); this._timer = null;
    const T = this.mode === 'corrida' ? TRACKS[this._i] : this.mode === 'menu' ? MENU : null; this.track = T ? T.name : '';
    if (!this.ctx) return;
    try {
      // fecha a saída antiga: notas já agendadas somem em vez de atropelar a faixa nova
      const old = this.m; this._set(old.out.gain, 0, .05); setTimeout(() => { try { old.out.disconnect(); } catch { /* ok */ } }, 400);
      this._buildMusic(); if (!T) return;
      const sp = 60 / T.bpm / 4; this.m.delay.delayTime.value = sp * 3;
      let step = 0, at = this.ctx.currentTime + .15;
      const tick = () => {
        try {
          const now = this.ctx.currentTime;
          if (at < now) { const k = Math.ceil((now - at) / sp); at += k * sp; step += k; } // aba voltou do fundo: pula, não acumula
          while (at < now + .16) { const bar = Math.floor(step / 16); T.play(this, at, step % 16, bar, T.roots[bar % T.roots.length], sp); step++; at += sp; }
          if (this.mode === 'corrida' && step >= 16 * 96) this.next(); // ~96 compassos e troca de faixa
        } catch { /* passo perdido */ }
      };
      this._timer = setInterval(tick, 40); this._timer?.unref?.(); tick();
    } catch { /* sem música */ }
  }
  kick(t, g = 1) { this._tone(t, .24, 165, 42, g, 'sine', this.m.drum); this._burst(t, .012, g * .4, 'highpass', 2500, 1, this.m.drum); const d = this.m.duck.gain; d.setTargetAtTime(.5, t, .006); d.setTargetAtTime(1, t + .05, .07); }
  snare(t, g = .7) { this._burst(t, .17, g, 'highpass', 1300, .7, this.m.drum); this._tone(t, .1, 240, 165, g * .7, 'triangle', this.m.drum); }
  clap(t, g = .6) { for (const d of [0, .012, .026]) this._burst(t + d, d > .02 ? .16 : .02, g, 'bandpass', 1600, 1.3, this.m.drum); }
  hat(t, g = .2, open) { this._burst(t, open ? .2 : .04, g, 'highpass', 7800, 1, this.m.drum); }
  crash(t) { this._burst(t, 1.3, .3, 'highpass', 5000, .5, this.m.drum); }
  synth(t, dur, m, g, f0, f1, type = 'sawtooth') { const a = this._env(t, dur, g, this.m.syn, .006), f = this._filter('lowpass', f0, 7, a); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = hz(m); o.connect(f); o.onended = () => a.disconnect(); o.start(t); o.stop(t + dur + .02); }
  pad(t, dur, notes, g) { const a = this.ctx.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + dur * .3); a.gain.linearRampToValueAtTime(0, t + dur); const f = this._filter('lowpass', 1100, 1, a); a.connect(this.m.syn); notes.forEach((m, i) => { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = i % 2 ? 7 : -7; o.connect(f); if (!i) o.onended = () => a.disconnect(); o.start(t); o.stop(t + dur + .02); }); }
  chord(t, dur, m, g = .3) { for (const [d, det] of [[0, -6], [7, 5], [12, 0]]) { const o = this._tone(t, dur, hz(m + d), hz(m + d), g, 'sawtooth', this.m.gtr); o.detune.value = det; } }
}

const pick = (seed, n) => { const x = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return Math.floor((x - Math.floor(x)) * n); }; // variação repetível
const PENTA = [0, 3, 5, 7, 10, 12, 15];

function breakbeat(a, t, s, bar, root, sp) {
  const sec = Math.floor(bar / 8) % 4, brk = sec === 2 && bar % 8 < 4, fill = bar % 8 === 7 && s >= 12;
  if (!s && bar % 8 === 0) a.crash(t);
  if (!brk) {
    if ([0, 10].includes(s) || (bar % 2 && s === 7)) a.kick(t);
    if (s === 4 || s === 12) a.snare(t, .75); else if (fill || (sec && [7, 9, 14].includes(s) && pick(bar * 16 + s, 3))) a.snare(t, fill ? .3 + (s - 12) * .1 : .16);
  } else if (s === 0) a.kick(t, .8);
  a.hat(t, s % 4 === 2 ? .22 : .09, s === 14 && bar % 2);
  if ([0, 3, 6, 10, 13].includes(s)) for (const det of [0, .13]) a._tone(t, sp * 2.4, hz(root + 12 + det + (s === 13 ? 3 : 0)), hz(root + 12 + det), brk ? .16 : .32, 'sawtooth', a.m.bass);
  if (sec && s % 2 === 0 && pick(bar % 4 * 16 + s, 5) > 1) a.synth(t, sp * 1.8, root + 36 + PENTA[pick(s + bar % 4 * 3, 5)], .15, 900 + sec * 900 + pick(s, 4) * 350, 260);
  if (s === 0 && bar % 2 === 0 && sec !== 0) a.pad(t, sp * 30, [root + 36, root + 43, root + 48], .05);
}
function metal(a, t, s, bar, root, sp) {
  const sec = Math.floor(bar / 8) % 4, chorus = sec === 2, half = sec === 3;
  if (!s && bar % 4 === 0) a.crash(t);
  const riff = [[0, 0], [2, 0], [3, 0], [6, 3], [8, 0], [10, 0], [11, 0], [14, 1]];
  if (chorus) { if (s === 0 || s === 8) a.chord(t, sp * 7.5, root + 14 + (s ? 5 : 0), .34); }
  else for (const [p, d] of riff) if (p === s) a.chord(t, d ? sp * 1.8 : sp * .75, root + 14 + (d && bar % 4 === 3 ? d + 4 : d), d ? .34 : .28);
  if (half ? s === 0 || s === 3 : chorus ? s % 2 === 0 : riff.some(r => r[0] === s)) a.kick(t, .85);
  if (half ? s === 8 : s === 4 || s === 12) a.snare(t, .85); else if (bar % 8 === 7 && s > 11) a.snare(t, .5);
  if (s % 4 === 0) a.hat(t, .26, chorus || half);
  if (s % 2 === 0) a._tone(t, sp * 1.8, hz(root + 14), hz(root + 14), .4, 'square', a.m.bass);
  if (chorus && s % 4 === 0) a.synth(t, sp * 4, root + 50 + PENTA[pick(bar % 4 * 4 + s / 4, 7)], .2, 3400, 1200);
  if (half && s % 2 === 1) a.synth(t, sp, root + 38 + PENTA[pick(bar % 2 * 16 + s, 5)], .13, 2200, 300, 'square');
}
function hiphop(a, t, s, bar, root, sp) {
  const sec = Math.floor(bar / 8) % 3, k = bar % 2 ? [0, 3, 10] : [0, 6, 7, 10];
  if (k.includes(s)) { a.kick(t, .9); const f = hz(root + (s === 10 && bar % 4 === 3 ? 3 : 0)); a._tone(t, sp * (s === 0 ? 5 : 3.4), f * 1.5, f, .85, 'sine', a.m.b808); }
  if (s === 4 || s === 12) { a.clap(t, .5); a.snare(t, .3); }
  if (s % 2 === 0 || sec === 1) a.hat(t, s % 4 ? .13 : .2, s === 14 && bar % 4 === 1);
  if (s === 14 && bar % 2) for (let i = 1; i < 4; i++) a.hat(t + i * sp / 2, .1 + i * .02); // rolinho
  const mel = [0, 3, 6, 8, 11, 14]; if (mel.includes(s) && (sec !== 2 || bar % 2 === 0)) { const m = root + 36 + PENTA[pick(bar % 4 * 7 + s, 6)]; a._tone(t, .5, hz(m), hz(m), .15, 'triangle', a.m.syn); a._tone(t, .2, hz(m + 12) * 1.003, hz(m + 12), .05, 'sine', a.m.syn); }
  if (!s) a.pad(t, sp * 16, [root + 24, root + 27 + (root % 12 === 1 || root % 12 === 3 || root % 12 === 8 ? 1 : 0), root + 31], .09);
}
function menu(a, t, s, bar, root, sp) {
  const third = root === 33 ? 3 : 4, ch = [0, third, 7, 12, 12 + third, 19], sec = Math.floor(bar / 8) % 3;
  if (!s) a.pad(t, sp * 17, [root + 24, root + 24 + third, root + 31, root + 36], .1);
  if (s % 8 === 0) a.kick(t, .6); if (s === 4 || s === 12) a.clap(t, .22);
  if (s % 4 === 2) a.hat(t, .13, s === 10);
  if ([0, 3, 6, 11].includes(s)) a._tone(t, sp * 2.6, hz(root), hz(root), .55, 'triangle', a.m.bass);
  if (s % 2 === 0 || (sec === 2 && s % 4 === 3)) a.synth(t, sp * 2, root + 36 + ch[(s / 2 + bar * (sec + 1) | 0) % 6], .1, 1300 + sec * 500, 400);
}
