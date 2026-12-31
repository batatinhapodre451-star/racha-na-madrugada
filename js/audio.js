// Som do jogo. Motor: laços de combustão sintetizados (audio-motor.js) cruzados por giro e carga. Efeitos: camadas renderizadas por código
// (audio-efeitos.js). Música: som/*.mp3 sob demanda, ou globalThis.RACHA_SOM = { nome: dataURI }. Sem AudioContext, tudo vira silêncio sem erro.
import { TIPOS, FAIXAS, SR as SRM, laco, giroDaFaixa, engineTypeOf } from './audio-motor.js';
import { EFEITOS, SR as SRE, rua } from './audio-efeitos.js';
export { engineTypeOf };
const n0 = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
// g iguala todas em cerca de -12 LUFS
const TRACKS = [
  { name: 'Fio Desencapado', arq: 'fio', g: 0.71, dur: 44 * 240 / 136 },
  { name: 'Ferrugem no Dente', arq: 'ferrugem', g: 0.56, dur: 48 * 240 / 148 },
  { name: 'Grave no Porta-Malas', arq: 'porta-malas', g: 0.85, dur: 28 * 240 / 90 },
  { name: 'Viaduto a Duzentos', arq: 'viaduto', g: 0.69, dur: 56 * 240 / 174 },
];
const MENU = { name: 'Garagem Acesa', arq: 'garagem', g: 0.72, dur: 28 * 240 / 100 };
const INI = .2; // sobra gravada antes e depois do laço, esconde o atraso do MP3
const NIVEL = { click: .5, back: .5, buy: .6, deny: .55, count: .85, go: 1, gear: .5, perfect: .6, hit: 1, nitro: .85, win: .9, lose: .8, near: .6, drift: .4 };
const MOLHO = { count: .3, go: .4, hit: .35, hit2: .35, hit3: .35, win: .3, lose: .35, near: .15, perfect: .2, nitro: .2, buy: .12 };
const espera = ms => new Promise(r => setTimeout(r, ms));

export class GameAudio {
  constructor() {
    this.ctx = null; this.vol = { master: .8, motor: .7, musica: .6 }; this.mode = 'off'; this.track = ''; this.on = false; this.tipo = 'i4'; this.carro = '';
    this._i = 0; this._last = { throttle: 0, gear: 1 }; this._t = {}; this._pop = 0; this._sfx = {}; this._mot = new Map(); this._arq = {}; this._pend = 0; this._ses = 0; this._novo();
  }
  _novo() { this.st = { load: 0, spool: 0, corte: 0, tranco: 9, rpm: .1, fase: 0, raspa: 0 }; }

  start() {
    if (this.ctx) { try { this.ctx.resume?.()?.catch?.(() => {}); } catch { /* segue mudo */ } return; }
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC({ latencyHint: 'interactive' }); c.resume?.()?.catch?.(() => {});
      this.master = this._gain(0);
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.knee.value = 5; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .16;
      this.master.connect(lim); lim.connect(this._gain(.72, c.destination)); // desconta o ganho automático do compressor
      this.motor = this._gain(0, this.master); this.sfx = this._gain(.8, this.master); this.mus = this._gain(0, this.master); this.duck = this._gain(1, this.mus);
      const ir = rua(c.sampleRate), b = c.createBuffer(2, ir[0].length, c.sampleRate); ir.forEach((d, i) => b.copyToChannel(d, i));
      const rv = c.createConvolver(); rv.normalize = false; rv.buffer = b; rv.connect(this._gain(.5, this.master)); this.rua = rv; this.motor.connect(this._gain(.09, rv)); // depois do volume: motor mudo não deixa eco
      const nb = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this._build(); this._applyVol(); this._startMusic(); this._aquece(); this._monta(this.tipo);
    } catch (e) { this.ctx = null; }
  }
  _gain(v, to) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  _filter(type, f, q, to, gain) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (gain !== undefined) b.gain.value = gain; if (to) b.connect(to); return b; }
  _set(p, v, tau = .04) { if (Math.abs((p._v ?? 1e9) - v) <= Math.abs(v) * 1e-3) return; p._v = v; p.setTargetAtTime(v, this.ctx.currentTime, tau); }
  _buf(data, sr) { const b = this.ctx.createBuffer(1, data.length, sr); b.copyToChannel(data, 0); return b; }
  _loop(buffer, rate, to) { const s = this.ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * buffer.duration); return s; }
  _efeito(n) { return this._sfx[n] ||= this._buf(EFEITOS[n](), SRE); }
  async _aquece() { // renderiza os efeitos um por vez, sem segurar o quadro
    for (const n of Object.keys(EFEITOS)) { await espera(12); try { this._efeito(n); if (n === 'cambio') this._camadas(); } catch { /* segue */ } }
  }

  // ---- motor
  _build() {
    const E = this.eng = {};
    E.out = this._gain(0, this.motor);
    E.lp = this._filter('lowpass', 6000, .5, E.out); E.pres = this._filter('peaking', 1500, .8, E.lp, 0); E.bus = this._gain(1, E.pres);
    const ch = (type, f, q, buf, rate) => { const g = this._gain(0, this.motor), b = this._filter(type, f, q, g), s = this._loop(buf, rate, b); return { g: g.gain, f: b.frequency, r: s.playbackRate }; };
    E.rain = ch('highpass', 3800, .5, this.noise, 1); E.tb = ch('bandpass', 3000, 22, this.noise, 1); E.tb2 = ch('bandpass', 1200, 1.2, this.noise, 1);
  }
  _camadas() { // laços contínuos entram quando prontos
    const E = this.eng, ch = (n, type, f, q) => { const g = this._gain(0, this.motor), b = this._filter(type, f, q, g), s = this._loop(this._efeito(n), 1, b); return { g: g.gain, f: b.frequency, r: s.playbackRate }; };
    E.wind = ch('vento', 'lowpass', 1500, .4); E.road = ch('vento', 'lowpass', 190, .7); E.jet = ch('gas', 'lowpass', 5200, .6); E.sk = ch('pneu', 'lowpass', 3600, .5);
    E.ras = ch('raspa', 'lowpass', 5000, .5); E.gear = ch('cambio', 'lowpass', 2600, .5); E.blow = ch('cambio', 'bandpass', 2200, .6); E.ok = true;
  }
  async _monta(tipo) { // gera os 12 laços do tipo (6 giros, com e sem carga) em fatias curtas e troca sem corte
    if (!this.ctx || this._montado === tipo) return; const meu = ++this._pend, c = this.ctx, T = TIPOS[tipo];
    try {
      let L = this._mot.get(tipo);
      if (!L) { L = []; for (let i = 0; i < FAIXAS; i++) { const rpm = giroDaFaixa(T, i), par = { rpm }; for (const k of [1, 0]) { par[k ? 'on' : 'off'] = this._buf(laco(tipo, rpm, k), SRM); await espera(4); if (meu !== this._pend) return; } L.push(par); } this._mot.set(tipo, L); if (this._mot.size > 4) this._mot.delete(this._mot.keys().next().value); }
      const E = this.eng, velho = E.voz, t = c.currentTime + .02, bus = this._gain(0, E.bus), rpm = giroDaFaixa(T, 0) * 1.1;
      const voz = { T, bus, faixas: L.map(l => { const f = { rpm: l.rpm }; for (const k of ['on', 'off']) { const g = this._gain(0, bus), s = c.createBufferSource(); s.buffer = l[k]; s.loop = true; s.playbackRate.value = rpm / l.rpm; s.connect(g); s.start(t); f[k] = { g: g.gain, r: s.playbackRate, s }; } return f; }) }; // todos partem juntos: os ciclos ficam em fase no cruzamento
      this._set(bus.gain, 1, .06); E.voz = voz; this._montado = tipo;
      if (velho) { this._set(velho.bus.gain, 0, .05); setTimeout(() => { for (const f of velho.faixas) for (const k of ['on', 'off']) { try { f[k].s.stop(); } catch { /* ok */ } } velho.bus.disconnect(); }, 500); }
    } catch { /* sem motor, o jogo segue */ }
  }
  // tipo é opcional: aceita tipo de motor ('v8') ou id de carro ('charger')
  engine(on, tipo) { if (tipo) this._tipo(tipo); if (on && !this.on) this._novo(); this.on = !!on; if (!on && this.ctx) this._quiet(); }
  _tipo(x) { if (x === this._pedido) return; this._pedido = x; this.carro = x; this.tipo = engineTypeOf(x); this._monta(this.tipo); }
  _quiet() { const E = this.eng; this._set(E.out.gain, 0, .08); for (const k of ['wind', 'road', 'jet', 'rain', 'sk', 'ras', 'gear', 'blow', 'tb', 'tb2']) if (E[k]) this._set(E[k].g, 0, .08); }

  update(dt, s) {
    if (!this.ctx || !this.on || !s) return;
    try {
      if (s.engineType) this._tipo(s.engineType);
      const E = this.eng, L = this._last, S = this.st, V = E.voz, r = cl(n0(s.rpm), 0, 1.1), th = cl(n0(s.throttle)), v = Math.max(0, Math.abs(n0(s.speed))), gear = n0(s.gear, 1), turbo = cl(n0(s.turbo), 0, 3), slip = cl(n0(s.slip));
      dt = cl(n0(dt, .016), .001, .1);
      const lift = L.throttle > .6 && th < .25, shift = gear !== L.gear && gear > 0 && L.gear > 0, up = shift && gear > L.gear;
      if (shift) { S.corte = up ? .12 : .05; S.tranco = 0; }
      S.corte -= dt; S.tranco += dt; const cortado = S.corte > 0;
      const alvo = cortado ? 0 : Math.max(th, s.nitro ? 1 : 0); S.load += (alvo - S.load) * (1 - Math.exp(-dt * (cortado ? 45 : 14)));
      S.rpm += (r - S.rpm) * (1 - Math.exp(-dt * 26)); S.fase += dt;
      const ld = S.load, x = cl((S.rpm - .1) / .9, 0, 1.08);
      if (V) {
        const T = V.T, vivo = 1 + (1 - x) ** 6 * .022 * Math.sin(S.fase * 5.1 + Math.sin(S.fase * 2.3) * 2) + .004 * Math.sin(S.fase * 11), tranco = 1 + (up || S.tranco < .4 ? .028 * Math.exp(-Math.max(0, S.tranco - .1) * 9) * Math.sin(Math.max(0, S.tranco - .1) * 58) : 0);
        const rpm = (T.idle + x * (T.red - T.idle)) * vivo * tranco, topo = V.faixas[FAIXAS - 1].rpm, p = cl(Math.log(rpm / T.idle) / Math.log(topo / T.idle), 0, 1) * (FAIXAS - 1);
        const on = Math.sin(Math.PI / 2 * cl(ld * 1.15)), off = Math.cos(Math.PI / 2 * cl(ld * 1.05));
        V.faixas.forEach((f, i) => { const w = Math.cos(Math.PI / 2 * cl(Math.abs(p - i))), q = rpm / f.rpm; for (const [k, g] of [['on', on], ['off', off]]) { this._set(f[k].r, q, .016); this._set(f[k].g, w * g < .001 ? 0 : w * g, .02); } });
        this._set(E.lp.frequency, 1500 + ld * 5200 + x * 5200, .05); this._set(E.pres.gain, ld * x * 4, .06);
        this._set(E.out.gain, (.8 + .14 * ld + .2 * x) * (cortado ? .5 : 1) * (s.nitro ? 1.12 : 1), .025);
      }
      const w = cl(v / 320, 0, 1.4), corrida = /v8r|f12|dfv|v10/.test(this.tipo);
      S.spool += ((turbo ? ld * cl(x * 1.5) : 0) - S.spool) * (1 - Math.exp(-dt * (ld > S.spool ? 2.6 : 7))); const sp = S.spool;
      this._set(E.tb.g, sp * sp * (.06 + .04 * turbo), .05); this._set(E.tb.f, 1500 + sp * 2500 + x * 1200 + turbo * 150, .06); this._set(E.tb2.g, sp * (.012 + .008 * turbo), .06); this._set(E.tb2.f, 900 + sp * 1500, .06);
      this._set(E.rain.g, cl(n0(+s.rain)) * (.018 + w * .05), .2);
      if (E.ok) {
        const sk = v > 12 ? cl((slip - .12) * 1.4) : 0; S.raspa = Math.max(0, S.raspa - dt * 3.2); const ras = Math.max(cl(n0(+s.scrape)), S.raspa) * cl(v / 60);
        this._set(E.wind.g, w * w * .5, .1); this._set(E.wind.f, 500 + w * 2300, .1); this._set(E.wind.r, .8 + w * .45, .1);
        this._set(E.road.g, cl(v / 110) * (s.offroad ? 1.1 : .32), .06); this._set(E.road.f, s.offroad ? 520 : 170 + w * 90, .06);
        this._set(E.sk.g, Math.sqrt(sk) * (s.offroad ? .08 : .62) * (s.rain ? .6 : 1), .05); this._set(E.sk.r, .86 + sk * .16 + cl(v / 250) * .12, .06); this._set(E.sk.f, 1900 + sk * 2100, .06);
        this._set(E.ras.g, Math.max(ras * .75, s.offroad ? cl(v / 90) * .12 : 0), .03); this._set(E.ras.r, .7 + cl(v / 200) * .5, .06);
        this._set(E.jet.g, s.nitro ? .55 : 0, s.nitro ? .04 : .1); this._set(E.jet.f, s.nitro ? 5600 : 900, .15);
        this._set(E.gear.g, cl(v / 90) * (corrida ? .075 : .022) * (.5 + ld * .5), .06); this._set(E.gear.r, .35 + v / 95 * (1.25 - gear * .07), .04);
        this._set(E.blow.g, this.carro === 'gt500' ? x * (.03 + ld * .16) : 0, .05); this._set(E.blow.r, .7 + x * 3.2, .03);
      }
      if (turbo && (lift || up) && r > .35 && sp > .2 && this._free('bov', .35)) this._toca('bov', (.22 + turbo * .1) * (lift ? 1 : .55), .9 + Math.random() * .25, this.motor);
      if (lift && r > .5) this._pop = .7;
      if (up && r > .6 && this._free('pop', .1)) this._toca('estalo', .3 + ld * .2, .8 + Math.random() * .3, this.motor, .05);
      if (this._pop > 0) { this._pop -= dt; if (th > .4) this._pop = 0; else if (Math.random() < dt * 13 && this._free('pop', .055)) this._toca(Math.random() < .3 ? 'estalo2' : 'estalo', .16 + Math.random() * .38, .7 + Math.random() * .6, this.motor); }
      L.throttle = th; L.gear = gear;
    } catch { /* som nunca derruba o jogo */ }
  }
  _free(k, gap) { const t = this.ctx.currentTime; if (t - (this._t[k] ?? -9) < gap) return false; this._t[k] = t; return true; }
  _toca(n, g, rate = 1, to = this.sfx, em = 0) {
    const s = this.ctx.createBufferSource(), a = this._gain(g, to); s.buffer = this._efeito(n); s.playbackRate.value = rate; s.connect(a); if (to === this.sfx && MOLHO[n]) a.connect(this._gain(MOLHO[n], this.rua));
    s.onended = () => a.disconnect(); s.start(this.ctx.currentTime + em); return s;
  }
  // força é opcional (0 a 1), hoje só usada em 'hit'
  play(name, forca) {
    if (!this.ctx || !(name in NIVEL)) return;
    try {
      const gap = { hit: .11, near: .15, drift: .15, click: .03 }[name]; if (gap && !this._free(name, gap)) return;
      let n = name, g = NIVEL[name], r = 1;
      if (name === 'hit') { n = ['hit', 'hit2', 'hit3'][Math.random() * 3 | 0]; r = .85 + Math.random() * .3; g *= typeof forca === 'number' ? .35 + .65 * cl(forca) : .85; this.st.raspa = 1; }
      else if (['click', 'back', 'gear', 'near'].includes(name)) r = .95 + Math.random() * .1;
      this._toca(n, g, r);
      const cai = { win: [.22, 3.6], lose: [.25, 2.4], go: [.5, .7], hit: [.6, .25] }[name]; if (cai) { const d = this.duck.gain, t = this.ctx.currentTime; d.cancelScheduledValues(t); d.setTargetAtTime(cai[0], t, .03); d.setTargetAtTime(1, t + cai[1], .35); }
    } catch { /* idem */ }
  }
  setVolume(v = {}) { for (const k in this.vol) if (v && typeof v[k] === 'number') this.vol[k] = cl(n0(v[k], this.vol[k])); if (this.ctx) this._applyVol(); }
  _applyVol() { this._set(this.master.gain, this.vol.master); this._set(this.motor.gain, this.vol.motor * .85); this._set(this.mus.gain, this.vol.musica * .95); }

  // ---- música
  music(mode) {
    if (!['menu', 'corrida', 'off'].includes(mode)) mode = 'off';
    if (mode === this.mode) return;
    if (mode === 'corrida') this._i = Math.floor(Math.random() * TRACKS.length);
    this.mode = mode; this._startMusic();
  }
  next() { if (this.mode === 'corrida') { this._i = (this._i + 1) % TRACKS.length; this._startMusic(); } return this.track; }
  async _bytes(arq) { // devolve cópia nova: decodeAudioData consome o buffer
    let b = this._arq[arq];
    if (!b) {
      const uri = globalThis.RACHA_SOM?.[arq];
      if (uri) { const t = atob(uri.slice(uri.indexOf(',') + 1)); b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); b = b.buffer; }
      else { if (globalThis.location?.protocol === 'file:') return null; const r = await fetch('som/' + arq + '.mp3'); if (!r.ok) return null; b = await r.arrayBuffer(); }
      this._arq[arq] = b;
    }
    return b.slice(0);
  }
  async _startMusic() {
    const T = this.mode === 'corrida' ? TRACKS[this._i] : this.mode === 'menu' ? MENU : null, meu = ++this._ses; this.track = T ? T.name : ''; clearTimeout(this._timer);
    if (!this.ctx) return;
    try {
      const c = this.ctx, old = this._tocando; this._tocando = null;
      if (old) { this._set(old.g.gain, 0, .18); old.s.stop(c.currentTime + 1.2); old.s.onended = () => old.g.disconnect(); }
      if (!T) return;
      const by = await this._bytes(T.arq); if (!by || meu !== this._ses) return;
      const buf = await c.decodeAudioData(by); if (meu !== this._ses) return;
      const g = this._gain(0, this.duck), s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = INI; s.loopEnd = INI + T.dur; s.connect(g); s.start(0, INI); this._set(g.gain, T.g, .05); this._tocando = { s, g };
      if (this.mode === 'corrida') { this._timer = setTimeout(() => { if (meu === this._ses) this.next(); }, T.dur * 2000 - 400); this._timer?.unref?.(); }
    } catch { /* sem música */ }
  }
}
