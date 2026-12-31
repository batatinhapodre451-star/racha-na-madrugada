// Renderiza uma corrida sintética no Chromium em OfflineAudioContext e grava WAVs (motor, música, efeitos, tudo). Uso: node tools/som-jogo.mjs <pasta> [carro]
import { createRequire } from 'module'; import fs from 'fs'; const out = process.argv[2], carro = process.argv[3] || 'supra'; process.env.PORT ||= 8171; await import('./serve.js');
const b = await createRequire('/opt/')('playwright').chromium.launch(), p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
await p.route('**/vazio', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,"><body>' })); await p.goto('http://localhost:' + process.env.PORT + '/vazio');
for (const [nome, vol] of Object.entries({ motor: { motor: .7, musica: 0 }, musica: { motor: 0, musica: .6 }, tudo: { motor: .7, musica: .6 } })) {
  const r = await p.evaluate(async ({ vol, carro, nome }) => {
    const { GameAudio } = await import('/js/audio.js'), DUR = 24, sr = 44100, off = new OfflineAudioContext(2, sr * DUR, sr); window.AudioContext = function () { return off; };
    const a = new GameAudio(); a.setVolume(vol); a.engine(true, carro); a._i = 0; Math.random = (r => () => (r = (r * 16807) % 2147483647) / 2147483647)(77); a.mode = 'corrida'; a.start();
    for (let i = 0; i < 400 && !(a._montado && a.eng.ok && a._tocando); i++) await new Promise(r => setTimeout(r, 25));
    const pronto = !!(a._montado && a.eng.ok && a._tocando); let gear = 1, v = 0, custo = 0, n = 0; const top = [0, 62, 100, 145, 190, 240, 300], log = [];
    const quadro = t => { // parado 2 s, acelera, alivia aos 14, freia em drift, reacelera com nitro aos 18
      const th = t < 2 ? 0 : t < 14 ? 1 : t < 18 ? 0 : 1; v = Math.max(0, v + (th ? 23 * (1 - v / 330) : t < 14 ? 0 : -22) / 50); if (gear < 6 && v > top[gear] * .98 && th) { gear++; if (nome === 'tudo') a.play('gear'); } if (gear > 1 && v < top[gear - 1] * .6) gear--;
      const s = { rpm: Math.max(.12, Math.min(1, v / top[gear])), throttle: th, speed: v, gear, slip: t > 15 && t < 17.4 ? .8 : 0, nitro: t > 19 && t < 22, turbo: 2, rain: 0 }; log.push([t, s.rpm, gear, v]); const q = performance.now(); a.update(.02, s); custo += performance.now() - q; n++;
      if (nome === 'tudo') for (const [e, T] of [['count', .5], ['count', 1.2], ['go', 2], ['near', 9], ['hit', 12.5], ['nitro', 19], ['win', 22.4]]) if (Math.abs(t - T) < .01) a.play(e); };
    for (let k = 1; k < DUR * 50; k++) off.suspend(k / 50).then(() => { quadro(k / 50); off.startRendering && off.resume(); });
    const t0 = performance.now(), buf = await off.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), i16 = new Int16Array(L.length * 2); let pk = 0; for (let i = 0; i < L.length; i++) { pk = Math.max(pk, Math.abs(L[i])); i16[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; i16[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
    let s = ''; const u = new Uint8Array(i16.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { pronto, pk, msRender: performance.now() - t0, custo: custo / n, b64: btoa(s), log: log.filter((_, i) => i % 50 === 0) };
  }, { vol, carro, nome });
  const d = Buffer.from(r.b64, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(`${out}/${nome}.wav`, Buffer.concat([h, d]));
  console.log(nome, 'pronto', r.pronto, 'pico', r.pk.toFixed(2), 'CPU do áudio', (r.msRender / 240).toFixed(1) + '% do tempo real', 'update', r.custo.toFixed(3) + 'ms'); if (nome === 'motor') console.log(r.log.map(l => l.map(x => +x.toFixed(2)).join('/')).join(' '));
}
console.log('erros:', errs.length ? errs.slice(0, 6) : 'nenhum'); await b.close(); process.exit(0);
