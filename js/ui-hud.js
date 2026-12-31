// HUD da corrida: DOM criado uma vez, depois só troca texto/transform quando muda.
import { MODES } from './data.js';
export const tempo = t => { if (t == null || !isFinite(t)) return '--'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(2).padStart(5, '0').replace('.', ','); };
const pol = (r, a) => [100 + r * Math.cos(a), 100 + r * Math.sin(a)], A0 = Math.PI * .75, A1 = Math.PI * 1.5; // início e abertura do arco
const arco = (r, a, b) => { const p = pol(r, a), q = pol(r, b); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; };
const marcas = () => { let s = ''; for (let i = 0; i <= 36; i++) { const a = A0 + A1 * i / 36, g = i % 4 === 0, p = pol(g ? 76 : 81, a), q = pol(88, a); s += `<path d="M${p}L${q}" stroke="${i >= 31 ? '#ff5a43' : '#eef1ea'}" stroke-width="${g ? 2.6 : 1}"/>`; if (g) { const t = pol(65, a); s += `<text x="${t[0]}" y="${t[1] + 4.5}" text-anchor="middle" font-size="13" font-weight="800" font-style="italic" font-family="Saira,Arial Black,Verdana,sans-serif" fill="${i >= 31 ? '#ff5a43' : '#eef1ea'}">${i / 4}</text>`; } } return s; };
export class Hud {
  constructor(root) {
    const d = this.el = document.createElement('div'); d.className = 'hud'; d.hidden = true;
    d.innerHTML = `<div class="h-pos" data-h="posb"><b class="b" data-h="pos"></b><span class="b" data-h="tot"></span></div><div class="h-gap" data-h="gap">${'<div><span></span><span></span><em></em></div>'.repeat(6)}</div>
<div class="h-pro" data-h="prob"><i data-h="pro"></i></div><div class="h-tmp"><b class="b" data-h="time"></b><span class="b" data-h="lap"></span></div><canvas class="h-map" data-h="map"></canvas>
<div class="h-rpm"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="94" fill="#0a0d0b" fill-opacity=".78"/><path d="${arco(91, A0, A0 + A1)}" fill="none" stroke="#3a423d" stroke-width="5"/><path d="${arco(91, A0 + A1 * .86, A0 + A1)}" fill="none" stroke="#ff5a43" stroke-width="5"/><path data-h="arc" d="${arco(91, A0, A0 + A1)}" pathLength="100" stroke-dasharray="100 200" fill="none" stroke="var(--ac)" stroke-width="5"/>${marcas()}<g data-h="ag" style="transform-origin:100px 100px"><path d="M92 97L184 100L92 103Z" fill="#ff5a43"/></g><circle cx="100" cy="100" r="27" fill="#141816" stroke="#59635c" stroke-width="2"/></svg><b class="b h-mar" data-h="gear"></b><div class="h-kmh"><b class="b" data-h="kmh"></b><span class="b">km/h</span></div></div>
<div class="h-nit"><i data-h="nit"></i></div><div class="h-luz" data-h="luz">${'<i></i>'.repeat(6)}</div><div class="h-dri" data-h="dri"><b class="b" data-h="sco"></b><span class="b" data-h="com"></span></div>
<div class="h-cen"><b class="b h-cnt" data-h="cnt" style="display:block"></b><b class="b h-con" data-h="con">Contramão</b><div class="b h-msg" data-h="msg"></div></div>`;
    root.append(d); this.$ = {}; this.c = {}; d.querySelectorAll('[data-h]').forEach(e => this.$[e.dataset.h] = e); this.gaps = [...this.$.gap.children]; this.luz = [...this.$.luz.children];
  }
  t(k, v) { if (this.c[k] !== v) { this.c[k] = v; this.$[k].textContent = v; return true; } }
  vis(k, on) { on = !!on; if (this.c['v' + k] !== on) { this.c['v' + k] = on; this.$[k].hidden = !on; } }
  tf(k, v) { if (this.c['f' + k] !== v) { this.c['f' + k] = v; this.$[k].style.transform = v; } }
  update(h, mini) {
    if (!h) { this.el.hidden = true; return; } if (this.el.hidden) this.el.hidden = false;
    const livre = h.mode === 'livre', drift = h.mode === 'drift', rpm = Math.max(0, Math.min(1.02, h.rpm || 0));
    this.vis('posb', !livre); this.vis('gap', !livre); this.t('pos', String(h.position ?? '')); this.t('tot', '/' + (h.total ?? ''));
    this.t('time', livre ? 'Rolê livre' : tempo(h.time || 0));
    this.t('lap', livre ? 'Esc abre o menu' : h.laps > 1 ? `Volta ${Math.min(h.laps, Math.max(1, h.lap || 1))} de ${h.laps}${h.mode === 'eliminacao' && h.eliminIn > 0 ? ', corte em ' + Math.round(h.eliminIn / 10) * 10 + ' m' : ''}` : MODES[h.mode]?.name || '');
    this.vis('prob', !livre); this.tf('pro', `scaleX(${Math.max(0, Math.min(1, h.progress || 0)).toFixed(3)})`);
    this.t('kmh', String(Math.round(Math.abs(h.kmh || 0)))); this.t('gear', h.gear === 0 ? 'R' : String(h.gear ?? 1));
    this.tf('ag', `rotate(${(135 + 270 * rpm).toFixed(1)}deg)`); const da = (Math.min(1, rpm) * 100).toFixed(1) + ' 200'; if (this.c.da !== da) this.$.arc.setAttribute('stroke-dasharray', this.c.da = da);
    this.tf('nit', `scaleX(${Math.max(0, Math.min(1, h.nitro || 0)).toFixed(3)})`);
    const now = performance.now(); if (!livre && !(now - this.tg < 200)) { this.tg = now; const g = h.gaps || [], eu = g.findIndex(x => x.isPlayer), i0 = Math.max(0, Math.min(g.length - 6, eu - 3)); this.gaps.forEach((r, i) => { const x = g[i0 + i]; r.hidden = !x; if (!x) return; r.className = x.isPlayer ? 'eu' : ''; const v = [x.position ?? i0 + i + 1, x.name, x.out ? 'fora' : x.isPlayer ? '' : drift ? (x.score == null ? '' : Math.round(x.score)) : typeof x.gap === 'number' ? (x.gap > 0 ? '+' : '') + x.gap.toFixed(1).replace('.', ',') : x.gap ?? '']; v.forEach((t, k) => { t = String(t); if (r.children[k].textContent !== t) r.children[k].textContent = t; }); }); }
    const arr = h.mode === 'arrancada'; this.vis('luz', arr); if (arr) { const st = rpm >= .995 ? 9 : rpm > .87 ? 8 : Math.floor((rpm - .35) / .1); if (this.c.st !== st) { this.c.st = st; this.luz.forEach((l, i) => l.className = st === 9 ? 'r' : st === 8 ? 'v' : i < st ? 'a' : ''); } }
    this.vis('dri', drift || h.combo > 1); this.t('sco', Math.round(h.score || 0).toLocaleString('pt-BR')); this.t('com', h.combo > 1 ? 'x' + (+h.combo).toFixed(1).replace(/\.0$/, '').replace('.', ',') : '');
    const cd = h.state === 'countdown', n = Math.ceil(h.count || 0); if (cd) this.ja = now + 900; const c = cd ? (n > 0 ? String(Math.min(3, n)) : 'JÁ') : h.state === 'running' && now < (this.ja || 0) ? 'JÁ' : ''; if (this.t('cnt', c)) { this.$.cnt.className = 'b h-cnt' + (c === 'JÁ' ? ' ja' : ''); void this.$.cnt.offsetWidth; if (c) this.$.cnt.classList.add('pula'); }
    this.vis('con', h.wrongway); this.t('msg', h.message || ''); if (mini?.track) this.mapa(mini);
  }
  mapa({ track, cars }) {
    const c = this.$.map, w = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!w) return; const g = c.getContext('2d');
    if (this.mt !== track || this.mw !== w) { this.mt = track; this.mw = w; c.width = c.height = w; let a = 1e9, b = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < track.x.length; i++) { a = Math.min(a, track.x[i]); b = Math.max(b, track.x[i]); d = Math.min(d, track.z[i]); e = Math.max(e, track.z[i]); } const k = w * .84 / Math.max(b - a, e - d); this.mx = [k, w / 2 - (a + b) / 2 * k, w / 2 - (d + e) / 2 * k]; const o = this.mc = document.createElement('canvas'); o.width = o.height = w; const q = o.getContext('2d'); q.beginPath(); for (let i = 0; i < track.x.length; i++) q.lineTo(track.x[i] * k + this.mx[1], track.z[i] * k + this.mx[2]); q.closePath(); q.lineJoin = 'round'; q.strokeStyle = 'rgba(8,11,9,.85)'; q.lineWidth = w * .06; q.stroke(); q.strokeStyle = '#d5dbd3'; q.lineWidth = w * .024; q.stroke(); }
    g.clearRect(0, 0, w, w); g.drawImage(this.mc, 0, 0); const [k, ox, oz] = this.mx, cor = this.cor || (this.cor = getComputedStyle(this.el).getPropertyValue('--ac') || '#ff7a1a');
    for (const p of [0, 1]) for (const v of cars || []) if (!!v.isPlayer == !!p) { g.beginPath(); g.arc(v.x * k + ox, v.z * k + oz, w * (p ? .042 : .03), 0, 7); g.fillStyle = p ? cor : '#ff5a43'; g.fill(); g.lineWidth = w * .009; g.strokeStyle = '#0a0c0b'; g.stroke(); }
  }
}
