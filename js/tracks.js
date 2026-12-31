// Traçados: cada layout é um laço fechado, amostrado a cada ~4 m. Mundo e física usam a MESMA amostragem.
// Unidades: metros. x leste, z sul, y cima. heading h: frente = (cos h, 0, sin h). lateral positiva = direita = (-sin h, 0, cos h)
const P = {
  centro: { half: 8.5, a: [[0, 0], [260, 0], [340, 50], [350, 170], [450, 230], [460, 380], [360, 440], [180, 430], [130, 350], [10, 330], [-90, 270], [-100, 60]], b: [[0, 0], [380, 0], [450, 70], [440, 240], [330, 270], [300, 380], [380, 460], [360, 580], [180, 600], [90, 520], [110, 360], [30, 260], [-110, 220], [-120, 50]] },
  porto: { half: 10, a: [[0, 0], [480, 0], [560, 80], [540, 230], [400, 260], [360, 360], [430, 460], [380, 560], [120, 560], [20, 480], [40, 300], [-110, 220], [-120, 50]], b: [[0, 0], [600, 0], [700, 90], [690, 330], [580, 400], [440, 330], [320, 380], [300, 560], [180, 640], [-20, 620], [-110, 500], [-60, 330], [-140, 200], [-120, 40]] },
  orla: { half: 10, a: [[0, 0], [300, -30], [640, 10], [900, -20], [1000, 70], [940, 190], [740, 200], [620, 300], [420, 290], [330, 190], [130, 220], [-60, 210], [-120, 90]], b: [[0, 0], [380, -40], [800, 0], [1100, -30], [1210, 80], [1160, 250], [980, 300], [900, 430], [700, 440], [600, 320], [400, 330], [300, 460], [80, 440], [-20, 300], [-150, 220], [-140, 50]] },
  serra: { half: 7.5, a: [[0, 0, 0], [220, -20, 4], [360, 60, 14], [300, 190, 24], [420, 290, 36], [600, 230, 48], [740, 320, 56], [690, 480, 60], [500, 500, 52], [380, 430, 44], [250, 540, 34], [90, 480, 24], [130, 320, 14], [10, 220, 6], [-110, 110, 1]], b: [[0, 0, 0], [260, 20, 8], [420, -60, 20], [600, 10, 34], [620, 170, 46], [470, 220, 54], [480, 350, 64], [660, 390, 72], [700, 540, 74], [560, 640, 66], [380, 580, 56], [330, 440, 46], [190, 400, 36], [120, 540, 28], [-40, 540, 18], [-90, 390, 10], [0, 260, 6], [-120, 130, 2]] },
  anel: { half: 12, a: [[0, 0, 8], [500, 0, 8], [860, 60, 14], [1010, 260, 16], [930, 480, 10], [700, 540, 8], [520, 430, 12], [320, 470, 14], [180, 640, 10], [-60, 640, 8], [-220, 460, 8], [-210, 180, 8]], b: [[0, 0, 8], [700, 0, 8], [1080, 90, 16], [1220, 340, 18], [1090, 580, 12], [800, 610, 8], [640, 760, 10], [380, 800, 16], [160, 680, 14], [60, 460, 8], [-160, 420, 8], [-290, 230, 8], [-200, 50, 8]] },
};
const reta = y => [[0, 0, y], [500, 0, y], [1000, 0, y], [1500, 0, y], [1620, 90, y], [1500, 200, y], [1000, 210, y], [500, 210, y], [0, 210, y], [-300, 200, y], [-400, 95, y], [-300, 0, y]];
const cache = {};
export function getTrack(theme, layout) {
  const key = theme + '/' + layout; if (cache[key]) return cache[key];
  const T = P[theme], pts = (layout === 'reta' ? reta(theme === 'anel' ? 8 : 0) : T[layout]).map(p => [p[0], p[2] || 0, p[1]]);
  return cache[key] = new Track(key, theme, layout, pts, layout === 'reta' ? Math.max(9, T.half) : T.half);
}
export class Track {
  constructor(key, theme, layout, pts, half) {
    this.key = key; this.theme = theme; this.layout = layout; this.half = half; this.wall = half + 2.2; // wall = distância do centro até a barreira/guia
    const n = pts.length, raw = []; // Catmull-Rom centrípeta
    for (let i = 0; i < n; i++) {
      const p = [pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]], t = [0]; for (let k = 1; k < 4; k++) t[k] = t[k - 1] + Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][2] - p[k - 1][2]));
      for (let j = 0; j < 80; j++) { const u = t[1] + (t[2] - t[1]) * j / 80, L = (a, b, ta, tb) => a.map((v, q) => v + (b[q] - v) * (u - ta) / (tb - ta)); const A1 = L(p[0], p[1], t[0], t[1]), A2 = L(p[1], p[2], t[1], t[2]), A3 = L(p[2], p[3], t[2], t[3]); raw.push(L(L(A1, A2, t[0], t[2]), L(A2, A3, t[1], t[3]), t[1], t[2])); }
    }
    const cum = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[2] - a[2])); }
    this.length = cum[raw.length]; const N = this.n = Math.round(this.length / 4); this.step = this.length / N; this.x = new Float32Array(N); this.y = new Float32Array(N); this.z = new Float32Array(N); this.h = new Float32Array(N); this.k = new Float32Array(N); // k = curvatura (1/raio, + = direita)
    for (let i = 0, j = 0; i < N; i++) { const s = i * this.step; while (cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j]), a = raw[j], b = raw[(j + 1) % raw.length]; this.x[i] = a[0] + (b[0] - a[0]) * f; this.y[i] = a[1] + (b[1] - a[1]) * f; this.z[i] = a[2] + (b[2] - a[2]) * f; }
    for (let i = 0; i < N; i++) { const a = (i - 1 + N) % N, b = (i + 1) % N; this.h[i] = Math.atan2(this.z[b] - this.z[a], this.x[b] - this.x[a]); }
    for (let i = 0; i < N; i++) { let d = this.h[(i + 2) % N] - this.h[(i - 2 + N) % N]; d = Math.atan2(Math.sin(d), Math.cos(d)); this.k[i] = d / (4 * this.step); }
  }
  idx(s) { return ((Math.floor(s / this.step) % this.n) + this.n) % this.n; }
  // ponto na distância s (metros, dá a volta) com deslocamento lateral
  at(s, off = 0) { const f0 = s / this.step, i = ((Math.floor(f0) % this.n) + this.n) % this.n, j = (i + 1) % this.n, f = f0 - Math.floor(f0); let dh = this.h[j] - this.h[i]; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); const h = this.h[i] + dh * f; return { x: this.x[i] + (this.x[j] - this.x[i]) * f - Math.sin(h) * off, y: this.y[i] + (this.y[j] - this.y[i]) * f, z: this.z[i] + (this.z[j] - this.z[i]) * f + Math.cos(h) * off, h, k: this.k[i] }; }
  // projeção de (x,z) na pista; hint = índice anterior (busca local barata). Sem hint faz busca completa.
  near(x, z, hint = -1) {
    let best = 1e18, bi = 0; const N = this.n, t = i => { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < best) { best = d; bi = i; } };
    if (hint >= 0) for (let q = -10; q <= 18; q++) t((hint + q + N) % N); else for (let i = 0; i < N; i++) t(i);
    const h0 = this.h[bi], along = (x - this.x[bi]) * Math.cos(h0) + (z - this.z[bi]) * Math.sin(h0), s = ((bi * this.step + along) % this.length + this.length) % this.length, c = this.at(s);
    return { i: bi, s, off: -(x - c.x) * Math.sin(c.h) + (z - c.z) * Math.cos(c.h), h: c.h, y: c.y, k: c.k, slope: (this.y[(bi + 1) % N] - this.y[bi]) / this.step };
  }
}
