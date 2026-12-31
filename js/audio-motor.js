// Motor por síntese física: ciclos de combustão -> coletor e cano (guia de onda) -> saturação, em laços sem emenda por faixa de giro.
export const SR = 32000;
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// cil: ângulo de cada explosão no ciclo de 720 graus, com banco de escape (0/1). cano: comprimento em metros. aspero: variação ciclo a ciclo.
const reg = (n, bank = () => 0) => Array.from({ length: n }, (_, i) => [720 / n * i, bank(i)]);
const V8 = [0, 1, 0, 0, 1, 0, 1, 1]; // virabrequim em cruz: cada banco explode em intervalos desiguais, daí o borbulho
export const TIPOS = {
  i4:    { cil: reg(4), idle: 900, red: 7600, cano: [.42, 1.5], fecha: 2600, grave: 150, aspero: .13, drive: 1.9, chiado: .32, desig: .10 },
  i4t:   { cil: reg(4), idle: 950, red: 7400, cano: [.36, 2.0], fecha: 2100, grave: 125, aspero: .15, drive: 2.3, chiado: .42, desig: .14 },
  vtec:  { cil: reg(4), idle: 900, red: 8800, cano: [.5, 1.3], fecha: 3600, grave: 175, aspero: .10, drive: 2.3, chiado: .38, desig: .08 },
  boxer: { cil: [[0, 0], [180, 1], [360, 0], [540, 1]], idle: 850, red: 7400, cano: [.38, 1.9], fecha: 1900, grave: 105, aspero: .17, drive: 2.3, chiado: .36, desig: .2, atraso: .0052, banco: .62 },
  i6:    { cil: reg(6, i => i % 2), idle: 800, red: 7600, cano: [.4, 2.1], fecha: 2500, grave: 115, aspero: .09, drive: 2.3, chiado: .36, desig: .07, atraso: .0003, banco: .95 },
  v6:    { cil: reg(6, i => i % 2), idle: 800, red: 7000, cano: [.46, 1.7], fecha: 2300, grave: 135, aspero: .12, drive: 2.0, chiado: .3, desig: .16, atraso: .0023, banco: .8 },
  rot:   { cil: reg(4), idle: 1000, red: 8800, cano: [.3, 1.2], fecha: 4200, grave: 190, aspero: .24, drive: 3.4, chiado: .55, desig: .05, curto: .55 },
  v8:    { cil: reg(8, i => V8[i]), idle: 720, red: 6400, cano: [.55, 2.4], fecha: 1900, grave: 82, aspero: .16, drive: 2.6, chiado: .34, desig: .2, atraso: .0018, banco: .85 },
  v8r:   { cil: reg(8, i => V8[i]), idle: 1000, red: 8400, cano: [.45, 1.1], fecha: 3800, grave: 130, aspero: .1, drive: 2.9, chiado: .4, desig: .1, atraso: .0006, banco: .9 },
  v8t:   { cil: reg(8, i => i % 2), idle: 850, red: 7600, cano: [.4, 1.5], fecha: 3000, grave: 100, aspero: .1, drive: 2.7, chiado: .42, desig: .09, atraso: .0004, banco: .9 },
  v10:   { cil: Array.from({ length: 10 }, (_, i) => [72 * i + (i % 2 ? 9 : -9), i % 2]), idle: 1000, red: 8600, cano: [.42, 1.1], fecha: 4400, grave: 150, aspero: .08, drive: 2.6, chiado: .36, desig: .08, atraso: .0002, banco: .9 },
  w16:   { cil: reg(16, i => i % 2), idle: 800, red: 6600, cano: [.35, 2.2], fecha: 1900, grave: 80, aspero: .16, drive: 2.5, chiado: .55, desig: .24, atraso: .0005, banco: .85 },
  f12:   { cil: reg(12, i => i % 2), idle: 1700, red: 12400, cano: [.5, .7], fecha: 6200, grave: 190, aspero: .07, drive: 2.8, chiado: .15, desig: .07, atraso: .00012, banco: .9 },
  dfv:   { cil: reg(8, i => i % 2), idle: 1700, red: 10800, cano: [.55, .7], fecha: 5400, grave: 165, aspero: .1, drive: 3.1, chiado: .24, desig: .09, atraso: .0002, banco: .92 },
};
const CARRO = { gol: 'i4', civic: 'vtec', miata: 'i4', '240sx': 'i4', eclipse: 'i4t', jetta: 'v6', s2000: 'vtec', '350z': 'v6', wrx: 'boxer', evo: 'i4t', rx7: 'rot', charger: 'v8', supra: 'i6', skyline: 'i6', m3: 'v8r', gt500: 'v8', gallardo: 'v10', veyron: 'w16', agera: 'v8t', f312t: 'f12', m23: 'dfv' };
export const engineTypeOf = id => CARRO[id] || (TIPOS[id] ? id : 'i4');
export const FAIXAS = 6;
export const giroDaFaixa = (T, i) => T.idle * (T.red * .97 / T.idle) ** (i / (FAIXAS - 1));

// Um laço: número inteiro de ciclos; filtros rodam duas voltas para o fim casar com o começo.
export function laco(tipo, rpm, carga, seed = 7) {
  const T = TIPOS[tipo] || TIPOS.i4, R = rng(seed + rpm * 3 + carga * 977 | 0), nc = T.cil.length;
  const ciclos = Math.max(8, Math.round(1.5 * rpm / 120)), N = Math.round(ciclos * 120 / rpm * SR), porGrau = N / ciclos / 720;
  const banks = [new Float32Array(N), new Float32Array(N)], env = new Float32Array(N), adm = new Float32Array(N);
  const ganho = T.cil.map(() => 1 + (R() * 2 - 1) * T.desig * Math.min(1, 6 / nc) * 1.3 * (1.2 - .7 * rpm / T.red)), fora = T.cil.map(() => (R() * 2 - 1) * T.desig * 14);
  const g0 = carga ? 1 : .5, asp = T.aspero * (carga ? 1 : 2.1) * (1.25 - .7 * Math.min(1, rpm / T.red));
  const a = (.0002 + 9 / (6 * rpm)) * (T.curto || 1) * SR * (carga ? 1 : 1.25);
  for (let c = 0; c < ciclos; c++) for (let k = 0; k < nc; k++) {
    const [ang, b] = T.cil[k], t0 = (c * 720 + ang + fora[k] + (R() - .5) * asp * 22) * porGrau;
    const falha = !carga && R() < .1 ? .25 : 1, amp = g0 * ganho[k] * falha * (1 + (R() + R() - 1) * asp * 1.6) * (b ? T.banco || 1 : 1), d = t0 + (b ? (T.atraso || 0) * SR : 0);
    const L = Math.ceil(a * 14), i0 = Math.ceil(d);
    for (let i = i0; i < i0 + L; i++) { const x = (i - d) / a, j = ((i % N) + N) % N, p = x * Math.exp(1 - x); banks[b][j] += amp * (p - .42 * (x / 2.6) * Math.exp(1 - x / 2.6)); env[j] += amp * p; adm[j] += amp * Math.exp(-x * .5); }
  }
  const nz = new Float32Array(N); for (let i = 0; i < N; i++) nz[i] = R() * 2 - 1;
  const out = new Float32Array(N), lin = new Float32Array(N), c0 = 520, dl = T.cano.map(m => 2 * m / c0 * SR), size = 1024, m = size - 1;
  const l1 = [new Float32Array(size), new Float32Array(size)], l2 = new Float32Array(size), lp = [0, 0], w = Math.PI * 2 / SR;
  const rd = (l, n, d) => { const f = Math.floor(d), u = d - f; return l[(n - f) & m] * (1 - u) + l[(n - f - 1) & m] * u; };
  const cut = f => 1 - Math.exp(-w * f), corte = T.fecha * (carga ? 1.5 : .8) * (.75 + .6 * rpm / T.red), kA = cut(corte), kB = cut(corte * 1.9), kG = cut(Math.max(T.grave * .5, 32)), kN = cut(900), kR = cut(2600);
  const rs = (f, q) => { const r = Math.exp(-Math.PI * f / q / SR); return { a: 2 * r * Math.cos(w * f), b: -r * r, g: (1 - r) * 2, y: 0, z: 0 }; }, step = (s, x) => { const y = x * s.g + s.a * s.y + s.b * s.z; s.z = s.y; s.y = y; return y; };
  const corpo = rs(T.grave, 1.6), meio = rs(T.grave * 3.1, 2.2), adR = rs(420 + rpm * .06, 2.4), val = rs(3300, 2.5);
  const ign = rpm / 120 * nc, kD = cut(Math.min(900, 260 + ign * 1.1)); const kT = cut(550); let ar = 0, rad = 0, s1 = 0, s2 = 0, dc = 0, dcy = 0, nl = 0, l2lp = 0, n = 0, px = 0;
  for (let v = 0; v < 2; v++) for (let i = 0; i < N; i++, n++) {
    nl += (nz[i] - nl) * kN; const ch = (nz[i] - nl) * env[i] * T.chiado * (carga ? 2.2 : 1) * (.5 + .8 * rpm / T.red); let s = 0;
    for (let b = 0; b < 2; b++) { const r = rd(l1[b], n, dl[0] * (b ? 1.07 : 1)); lp[b] += (r - lp[b]) * kR; const y = banks[b][i] + ch * (b ? .5 : .5) - .52 * lp[b]; l1[b][n & m] = y; s += y; }
    const r2 = rd(l2, n, Math.min(dl[1], 1000)); l2lp += (r2 - l2lp) * kR * .7; const y2 = s - .48 * l2lp; l2[n & m] = y2;
    rad += (y2 - rad) * kD; const y3 = (y2 - rad) * 1.9 + y2 * .2; // boca do cano irradia a derivada da pressão: abre o timbre
    let y = y3 + 1.1 * step(corpo, y3) + 1.2 * step(meio, y3);
    dc += (y - dc) * kG; if (v) lin[i] = y - dc; // tira a pressão média
  }
  let e0 = 0; for (const x of lin) e0 += x * x; const pre = T.drive * (carga ? .5 : .28) / Math.sqrt(e0 / N || 1); // nível igual antes da saturação: aquece sem virar onda quadrada
  for (let v = 0; v < 2; v++) for (let i = 0; i < N; i++) {
    let y = lin[i] * pre;
    y = (Math.tanh(y + .16) - .158) * 1.3; // assimetria gera harmônico par
    s1 += (y - s1) * kA; s2 += (s1 - s2) * kB;
    const ad = carga ? step(adR, (nz[i] * .7 + .5) * adm[i]) * .3 : 0, vt = step(val, nz[i] * (env[(i * 2) % N] > .4 ? 1 : .15)) * .09;
    ar += (s2 - ar) * kT; const q = s2 + (s2 - ar) * (carga ? 1.9 : .9) + ad + vt; dcy = q - px + .995 * dcy; px = q; if (v) out[i] = dcy; // ar: presença acima de 550 Hz
  }
  let e = 0; for (const x of out) e += x * x; const k = (carga ? .2 : .13) / Math.sqrt(e / N || 1); for (let i = 0; i < N; i++) out[i] = Math.tanh(out[i] * k * 1.1) / 1.1;
  return out;
}
