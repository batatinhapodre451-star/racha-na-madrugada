// Texturas procedurais (canvas) do mundo.
import * as THREE from 'three';
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true, rep = true, an = 8) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; return t; };
const FONT = 'Impact, "Arial Narrow", "Arial Black", sans-serif';
// u = largura toda da pista (-half..half), v = 16 m
export function roadTex(half, theme) {
  const W = 1024, H = 1024, [c, g] = cv(W, H), r = rng(7), px = m => m / (2 * half) * W;
  g.fillStyle = theme === 'serra' ? '#3b3e45' : theme === 'orla' ? '#40424c' : '#353842'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26000; i++) { const v = 30 + r() * 75 | 0; g.fillStyle = `rgba(${v},${v},${v + 8},.4)`; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(12,13,18,${.15 + r() * .2})`; g.fillRect(r() * W, r() * H, 60 + r() * 160, 40 + r() * 200); }
  g.strokeStyle = 'rgba(10,10,14,.55)'; g.lineWidth = 2; for (let i = 0; i < 12; i++) { let x = r() * W, y = r() * H; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += (r() - .5) * 60, y += r() * 40); g.stroke(); }
  const lanes = half > 9 ? 6 : 4, lw = (half - .5) * 2 / lanes; // rastro de pneu nas faixas
  for (let l = 0; l < lanes; l++) for (const o of [-.8, .8]) { const x = W / 2 + px((l - lanes / 2 + .5) * lw + o), gr = g.createLinearGradient(x - 18, 0, x + 18, 0); gr.addColorStop(0, 'rgba(10,10,14,0)'); gr.addColorStop(.5, 'rgba(10,10,14,.35)'); gr.addColorStop(1, 'rgba(10,10,14,0)'); g.fillStyle = gr; g.fillRect(x - 18, 0, 36, H); }
  const line = (m, w, col, dash) => { g.fillStyle = col; const x = W / 2 + px(m) - px(w) / 2; for (const d of dash ? [0, 512] : [0]) g.fillRect(x, d, px(w), dash ? 230 : H); };
  line(-.18, .16, '#ffc21f'); line(.18, .16, '#ffc21f'); line(-half + .4, .18, '#eceef2'); line(half - .4, .18, '#eceef2');
  for (let l = 1; l < lanes; l++) if (l !== lanes / 2) line((l - lanes / 2) * lw, .16, '#e6e9f0', true);
  for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(40,42,50,.6)'; g.fillRect(r() * W, r() * H, 3, 2 + r() * 5); }
  return tex(c, true, true, 16);
}
export function wetTex(wet) { // verde = rugosidade
  const [c, g] = cv(512, 512), r = rng(3), dry = 235 - wet * 90 | 0; g.fillStyle = `rgb(0,${dry},0)`; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40 + wet * 90; i++) { const x = r() * 512, y = r() * 512, R = 14 + r() * 60; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R); gr.addColorStop(0, `rgba(0,${40 + r() * 30 | 0},0,.85)`); gr.addColorStop(.6, 'rgba(0,60,0,.6)'); gr.addColorStop(1, 'rgba(0,90,0,0)'); g.fillStyle = gr; g.fillRect(x + dx - R, y + dy - R, 2 * R, 2 * R); } }
  return tex(c, false);
}
// 8x8 janelas; retorna {map, emissive}. uv: 1 = 28 m
export function facadeTex(kind) {
  const S = 1024, [a, A] = cv(S, S), [b, B] = cv(S, S), r = rng(kind === 'glass' ? 11 : 5), n = kind === 'glass' ? 16 : 10, q = S / n;
  A.fillStyle = kind === 'glass' ? '#31456a' : '#8d8791'; A.fillRect(0, 0, S, S); B.fillStyle = kind === 'glass' ? '#060b18' : '#0b0a10'; B.fillRect(0, 0, S, S);
  const warm = ['#ffcf7a', '#ffe2ab', '#ffb14d', '#fff0cf', '#a9d4ff', '#ff9440'], cool = ['#8fd0ff', '#d5ecff', '#5aa9ff', '#fff1cc', '#66f0ff', '#ffcf7a'];
  for (let y = 0; y < n; y++) { const rowOn = r() < .2; for (let x = 0; x < n; x++) {
    const X = x * q, Y = y * q, on = r() < (kind === 'glass' ? rowOn ? .9 : .28 : .42), pad = kind === 'glass' ? 3 : q * .2, w = q - pad * 2, h = kind === 'glass' ? q - 8 : q * .56;
    if (kind !== 'glass') { A.fillStyle = 'rgba(0,0,0,.35)'; A.fillRect(X, Y + q - 6, q, 6); A.fillStyle = `rgba(255,255,255,${r() * .08})`; A.fillRect(X, Y, q, q); if (kind === 'hotel') { A.fillStyle = '#d8dbe6'; A.fillRect(X + 6, Y + q * .72, q - 12, q * .16); } }
    A.fillStyle = on ? '#dcae62' : '#141a2a'; A.fillRect(X + pad, Y + pad * .8, w, h);
    if (on) { B.globalAlpha = .35 + r() * .65; B.fillStyle = (kind === 'glass' ? cool : warm)[r() * 6 | 0]; B.fillRect(X + pad, Y + pad * .8, w, h); B.globalAlpha = 1; B.fillStyle = 'rgba(0,0,0,.5)'; if (r() < .5) B.fillRect(X + pad, Y + pad * .8, w * (.2 + r() * .4), h); B.fillRect(X + pad + w / 2 - 2, Y + pad * .8, 4, h); if (r() < .4) B.fillRect(X + pad, Y + pad * .8 + h * .6, w, h * .4); }
    else { B.fillStyle = kind === 'glass' ? '#0c1c3c' : '#0d1220'; B.fillRect(X + pad, Y + pad * .8, w, h); if (r() < .1) { A.fillStyle = '#b8b8bb'; A.fillRect(X + q * .6, Y + q * .62, q * .22, q * .16); } }
  } }
  return { map: tex(a), emissive: tex(b) };
}
export const SIGNS = [['BAR DO TONHÃO', '#ff3b2f'], ['PASTELARIA LUA', '#ffd21a'], ['HOTEL REAL', '#ff2f8f'], ['BORRACHARIA 24H', '#ff7a1a'], ['LANCHES DO ZECA', '#35ff8a'], ['CINE ÍRIS', '#b45aff'], ['AUTO PEÇAS LÉO', '#26c8ff'], ['KARAOKÊ', '#ff3bd0'], ['FARMÁCIA VIDA', '#3bff6a'], ['PADARIA AURORA', '#ffae35'], ['SOM & RODAS', '#24e0ff'], ['DROGA MIL', '#ff4a4a'], ['MOTEL DELÍRIO', '#ff2f6a'], ['PIZZA DA NENA', '#ff9a2a'], ['ESTACIONAMENTO', '#4a9aff'], ['CHOPERIA 13', '#ffc52a'], ['QUIOSQUE SOL', '#ffdd3a'], ['GALERIA NOVE', '#8a6aff'], ['TURBO CENTER', '#ff5a1a'], ['REI DO AÇAÍ', '#c04aff']];
export const cell = (k, p = .004) => { const x = k % 4, y = k / 4 | 0; return [x / 4 + p, 1 - (y + 1) / 8 + p, (x + 1) / 4 - p, 1 - y / 8 - p]; }; // u0,v0,u1,v1
// 0-19 letreiros, 20-23 vitrines, 24 branco, 25 seta, 26 LARGADA, 27 CHEGADA, 28-31 LED
export const WHITE = [.06, 1 - 6.5 / 8, .07, 1 - 6.45 / 8];
export function signTex() {
  const [c, g] = cv(2048, 2048), r = rng(9); g.fillStyle = '#05050a'; g.fillRect(0, 0, 2048, 2048); g.textAlign = 'center'; g.textBaseline = 'middle';
  const at = (k, f) => { g.save(); g.translate(k % 4 * 512, (k / 4 | 0) * 256); g.beginPath(); g.rect(0, 0, 512, 256); g.clip(); f(); g.restore(); };
  const fit = (s, y, w, px, st) => { g.font = `${px}px ${FONT}`; const m = g.measureText(s).width; if (m > w) g.font = `${px * w / m | 0}px ${FONT}`; st ? g.strokeText(s, 256, y) : g.fillText(s, 256, y); };
  SIGNS.forEach(([s, col], k) => at(k, () => {
    if (k % 3 === 0) { g.fillStyle = col; g.fillRect(0, 0, 512, 256); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 200, 512, 56); g.fillStyle = k % 2 ? '#1a0c06' : '#fff'; fit(s, 128, 440, 130); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(10, 10, 492, 236); }
    else { g.fillStyle = '#0a0812'; g.fillRect(0, 0, 512, 256); g.shadowColor = col; g.shadowBlur = 34; g.strokeStyle = col; g.lineWidth = 9; g.strokeRect(24, 24, 464, 208); g.fillStyle = col; fit(s, 128, 410, 130); fit(s, 128, 410, 130); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.75)'; fit(s, 128, 402, 124); }
  }));
  for (let k = 20; k < 24; k++) at(k, () => { // vitrines
    const col = ['#ffd9a0', '#ff9fd8', '#a8e4ff', '#ffc070'][k - 20]; const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, col); gr.addColorStop(1, '#3a2418'); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 26; i++) { g.fillStyle = `hsla(${r() * 360},70%,${25 + r() * 40}%,.8)`; g.fillRect(r() * 490, 80 + (r() * 3 | 0) * 50, 10 + r() * 30, 20 + r() * 25); } g.fillStyle = '#15131c'; for (let x = 0; x < 5; x++) g.fillRect(x * 126, 0, 9, 256); g.fillRect(0, 0, 512, 14); g.fillRect(0, 232, 512, 24);
    if (k === 22) { g.fillStyle = '#39465c'; g.fillRect(260, 0, 252, 240); for (let y = 0; y < 240; y += 12) { g.fillStyle = '#222b3b'; g.fillRect(260, y, 252, 4); } g.fillStyle = '#ff4ab0'; g.font = 'italic 80px ' + FONT; g.fillText('RUA!', 386, 130); }
  });
  at(24, () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 256); });
  at(25, () => { g.fillStyle = '#141008'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#ffc414'; for (const x of [20, 190, 360]) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x + 60, 20); g.lineTo(x + 130, 128); g.lineTo(x + 60, 236); g.lineTo(x, 236); g.lineTo(x + 70, 128); g.fill(); } });
  [['LARGADA', '#0fbf5a'], ['CHEGADA', '#e01c2c']].forEach(([s, col], i) => at(26 + i, () => { g.fillStyle = col; g.fillRect(0, 0, 512, 256); for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#fff' : '#111'; g.fillRect(x * 32, y * 24, 32, 24); g.fillRect(x * 32, 208 + y * 24, 32, 24); } g.fillStyle = '#fff'; fit(s, 130, 440, 130); }));
  [['MADRUGADA FM', '#ff2f8f', '#3a1aff'], ['GUARANÁ TUPÃ', '#1ad06a', '#0a4a9a'], ['PNEUS JAGUAR', '#ffb01a', '#d01a1a'], ['BANCO NORTE', '#1ac8ff', '#5a1ad0']].forEach(([s, a, b], i) => at(28 + i, () => { const gr = g.createLinearGradient(0, 0, 512, 256); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(420, 60, 110, 0, 7); g.fill(); g.fillStyle = '#fff'; fit(s, 128, 450, 120); g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < 256; y += 6) g.fillRect(0, y, 512, 2); }));
  return tex(c, true, false);
}
export function glowTex() { const [c, g] = cv(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.45)'); gr.addColorStop(.7, 'rgba(255,255,255,.1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return tex(c, true, false); }
export function waveTex() { const [c, g] = cv(256, 256); g.fillStyle = '#d9d6cc'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#24242b'; g.lineWidth = 34; for (let k = -1; k < 5; k++) { g.beginPath(); for (let y = -20; y <= 276; y += 4) g.lineTo(k * 64 + 20 + Math.sin(y / 256 * Math.PI * 2) * 26, y); g.stroke(); } return tex(c); }
export function skyTex(theme, S) { // equiretangular; -z fica em u=.25
  const W = 2048, H = 1024, [c, g] = cv(W, H), r = rng(21), gr = g.createLinearGradient(0, 0, 0, H); S.sky.forEach((k, i) => gr.addColorStop([0, .3, .44, .5][i], k)); gr.addColorStop(.52, S.fog); gr.addColorStop(1, S.fog); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(255,255,255,${r() * .7})`; const s = r() < .1 ? 2 : 1; g.fillRect(r() * W, r() ** 1.3 * H * .4, s, s); }
  for (let i = 0; i < 70; i++) { const x = r() * W, y = H * (.28 + r() * .2), w = 80 + r() * 260, h = 10 + r() * 26, q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, S.cloud + '40'); q.addColorStop(1, S.cloud + '00'); for (const dx of [0, -W, W]) { g.save(); g.translate(x + dx, y); g.scale(w, h); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); } }
  if (S.moon) { const x = W * .25 + 60, y = H * .37, q = g.createRadialGradient(x, y, 4, x, y, 170); q.addColorStop(0, 'rgba(210,225,255,.75)'); q.addColorStop(1, 'rgba(150,180,255,0)'); g.fillStyle = q; g.fillRect(x - 170, y - 170, 340, 340); g.fillStyle = '#f6f4e6'; g.beginPath(); g.arc(x, y, 21, 0, 7); g.fill(); g.fillStyle = 'rgba(160,165,185,.5)'; g.beginPath(); g.arc(x - 6, y - 4, 6, 0, 7); g.arc(x + 8, y + 7, 4, 0, 7); g.fill(); }
  const sea = theme === 'orla' || theme === 'porto'; // silhueta distante
  if (theme !== 'serra') for (let layer = 0; layer < 2; layer++) for (let x = 0; x < W;) { const w = 14 + r() * 34, inSea = sea && x > W * .06 && x < W * .44, h = (inSea ? 3 : 1) && (inSea ? 0 : (layer ? 14 : 24) + r() ** 2 * (theme === 'anel' ? 120 : 70)); if (h) { g.fillStyle = layer ? S.sil[1] : S.sil[0]; g.fillRect(x, H * .5 - h, w, h + 6); for (let k = 0; k < h * w / 70; k++) { g.fillStyle = ['#ffcf7a', '#ffe9b8', '#7fc4ff', '#ff8a4a'][r() * 4 | 0]; g.globalAlpha = .4 + r() * .6; g.fillRect(x + 2 + r() * (w - 4), H * .5 - r() * h, 2, 2); } g.globalAlpha = 1; if (r() < .12) { g.fillStyle = '#ff3030'; g.fillRect(x + w / 2, H * .5 - h - 3, 3, 3); } } x += w + r() * 5; }
  else for (let l = 0; l < 3; l++) { g.fillStyle = S.sil[l]; g.beginPath(); g.moveTo(0, H * .53); for (let x = 0; x <= W; x += 8) { const a = x / W * Math.PI * 2; g.lineTo(x, H * .5 - (3 - l) * 16 * (1 + .6 * Math.sin(a * (3 + l) + l) + .3 * Math.sin(a * 11 + l * 3) + .12 * Math.sin(a * 37)) * (1 - .75 * Math.max(0, Math.min(1, (.19 - Math.abs(x / W - .25)) * 14)))); } g.lineTo(W, H * .53); g.fill(); }
  const t = tex(c, true, false); t.mapping = THREE.EquirectangularReflectionMapping; return t;
}
