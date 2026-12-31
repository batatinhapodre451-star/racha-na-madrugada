#!/usr/bin/env python3
# Compõe e renderiza a trilha original do jogo (som/*.mp3). Uso: python3 tools/som-musica.py [nome...]
import numpy as np, subprocess, sys, os, tempfile
from scipy.signal import butter, sosfilt, lfilter, fftconvolve
from scipy.io import wavfile
SR = 44100; R = np.random.default_rng(2004); RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'som')
hz = lambda m: 440 * 2 ** ((np.asarray(m, float) - 69) / 12)
def F(x, t, f, o=2): return sosfilt(butter(o, f, t, fs=SR, output='sos'), x, axis=0)
def lp(x, f, o=2): return F(x, 'low', f, o)
def hp(x, f, o=2): return F(x, 'high', f, o)
def bp(x, a, b, o=2): return F(x, 'band', [a, b], o)
def pk(x, f, g, q=1.):
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / 2 / q; a0 = 1 + al / A
    return lfilter(np.array([1 + al * A, -2 * np.cos(w), 1 - al * A]) / a0, np.array([a0, -2 * np.cos(w), 1 - al / A]) / a0, x, axis=0)
T = lambda s: np.arange(int(s * SR)) / SR
noise = lambda s: R.uniform(-1, 1, int(s * SR))
def fade(x, n=300): n = min(n, len(x) // 3); x = x.copy(); r = np.linspace(1, 0, n); x[-n:] *= r[:, None] if x.ndim > 1 else r; return x
def norm(x, p=1.): return x * p / (np.abs(x).max() + 1e-9)
def saw(f, n, ph=0.): # f escalar ou vetor; serra com polyBLEP
    f = np.broadcast_to(np.asarray(f, float), (n,)); dt = f / SR; p = (ph + np.cumsum(dt)) % 1; y = 2 * p - 1
    a = p < dt; t = p[a] / dt[a]; y[a] -= t + t - t * t - 1; b = p > 1 - dt; t = (p[b] - 1) / dt[b]; y[b] -= t * t + t + t + 1; return y
# --- bateria
def kick(f0=200, f1=47, d=.34, k=34, drv=2.2, clk=.5):
    t = T(d); x = np.sin(2 * np.pi * (f1 * t + (f0 - f1) / k * (1 - np.exp(-k * t)))) * np.exp(-t * 7.5)
    c = hp(noise(d), 2200) * np.exp(-t * 420) * clk + np.sin(2 * np.pi * 1100 * t) * np.exp(-t * 300) * clk * .7
    return fade(norm(np.tanh((x + c) * drv)))
def snare(f=196, d=.3, br=1., drv=1.9, cauda=15):
    t = T(d); body = (np.sin(2 * np.pi * (f * t + 2.2 * (1 - np.exp(-t * 60)))) + .55 * np.sin(2 * np.pi * f * 1.78 * t)) * np.exp(-t * 24)
    n = noise(d); nz = bp(n, 1500, 9500) * np.exp(-t * cauda) * 1.3 * br + bp(n, 500, 1500) * np.exp(-t * 30) * .9
    return fade(norm(np.tanh((body * .9 + nz + hp(n, 3000) * np.exp(-t * 300)) * drv)))
def clap(d=.32):
    t = T(d); e = sum(np.where(t >= o, np.exp(-(t - o) * 190), 0) for o in (0, .011, .023)) + np.where(t > .031, np.exp(-(t - .031) * 17), 0) * .75
    return fade(norm(np.tanh(bp(noise(d), 900, 5200) * e * 3)))
def prato(d, dec, lo=6500):
    t = T(d); x = sum(np.sign(np.sin(2 * np.pi * f * t + R.uniform(0, 6))) for f in (2050, 3075, 3697, 4180, 5441, 8117)) / 6
    return fade(norm(hp(x * .55 + noise(d) * .8, lo, 3) * np.exp(-t * dec)))
def crash(d=2.4): t = T(d); return fade(norm(hp(noise(d) + .4 * prato(d, .1, 2500), 2600) * (np.exp(-t * 2.4) + .5 * np.exp(-t * 18))), 4000)
def tom(f, d=.4): t = T(d); return fade(norm(np.tanh((np.sin(2 * np.pi * (f * t + f * .02 * (1 - np.exp(-t * 25)))) * np.exp(-t * 9) + bp(noise(d), 400, 3000) * np.exp(-t * 60) * .4) * 2)))
def metalb(d=.5): t = T(d); return fade(norm(np.tanh(sum(np.sin(2 * np.pi * f * t + R.uniform(0, 6)) * np.exp(-t * q) for f, q in ((317, 14), (529, 12), (871, 16), (1433, 20), (2391, 25), (3671, 32))) * 1.5 + noise(d) * np.exp(-t * 90))))
# --- instrumentos
def ks(f, d, br=.5, dec=.9985, mute=0.): # corda pulsada: pente com média no laço
    n = int(d * SR); P = SR / f; L = int(P - .5); fr = P - .5 - L; ex = np.zeros(n); e = R.uniform(-1, 1, L); e = lfilter([br], [1, br - 1], e); ex[:min(L, n)] = e[:min(L, n)]
    g = dec * (1 - mute * .12); a = np.zeros(L + 3); a[0] = 1; b0, b1 = 1 - fr, fr; a[L] -= g * .5 * b0; a[L + 1] -= g * .5 * (b0 + b1); a[L + 2] -= g * .5 * b1
    return lfilter([1], a, ex)
def ampli(x, dr=14): # pré, válvula, caixa de som
    x = pk(hp(x, 110), 750, 7, .8); y = np.tanh(x * dr + .15) - .149; y = np.tanh(hp(y, 60) * 2.2); y = lp(hp(y, 85), 4600, 4); return pk(pk(pk(y, 115, 4, 1), 420, -5, .9), 2500, 4, 1.1)
class Mix:
    def __init__(s, bpm, bars): s.sp = 15 / bpm; s.L = int(round(bars * 16 * s.sp * SR)); s.st = {}; s.kicks = []
    def bus(s, k): return s.st.setdefault(k, np.zeros((s.L + SR * 4, 2)))
    def add(s, k, step, x, g=1., pan=0.):
        i = int(round(step * s.sp * SR)); b = s.bus(k); 
        if x.ndim == 1: a = (pan + 1) * np.pi / 4; x = np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
        n = min(len(x), len(b) - i); b[i:i + n] += x[:n] * g
    def duck(s, amt, rel=.13):
        e = np.ones(s.L + SR * 4); t = T(rel * 2.2); c = 1 - amt * np.exp(-(t / rel) ** 2 * 1.6)
        for k in s.kicks: i = int(k * s.sp * SR); n = min(len(c), len(e) - i); e[i:i + n] = np.minimum(e[i:i + n], c[:n])
        return e[:, None]
def varre(x, cor, fs, q=0): # filtro móvel: cruza versões filtradas; cor em 0..1
    p = np.clip(cor, 0, 1) * (len(fs) - 1); y = np.zeros_like(x)
    for i, f in enumerate(fs):
        w = np.clip(1 - np.abs(p - i), 0, 1); v = lp(x, f, 3); v = pk(v, f * .85, q, 3) if q else v; y += v * (w[:, None] if x.ndim > 1 else w)
    return y
def comp(x, th=.3, ra=3.5, a=.004, r=.12, mk=1.):
    m = np.abs(x).max(1); k = np.exp(-1 / (SR * r)); e = np.maximum(lfilter([1 - np.exp(-1 / (SR * a))], [1, -np.exp(-1 / (SR * a))], m), lfilter([1 - k], [1, -k], m)); g = np.minimum(1, (np.maximum(e, 1e-5) / th) ** (1 / ra - 1)); return x * g[:, None] * mk
def sala(s=1.2, brilho=5200): t = T(s); ir = np.stack([lp(noise(s), brilho) * np.exp(-t * 6 / s) for _ in '12'], 1); ir[:int(.012 * SR)] = 0; return hp(ir, 220) / np.sqrt((ir ** 2).sum(0))
def rev(x, s=1.2, b=5200): return fftconvolve(x, sala(s, b), axes=0)[:len(x)]
def eco(x, d, fb=.42, n=5):
    y = np.zeros_like(x); i = int(d * SR)
    for k in range(1, n + 1): y[i * k:] += (x[:-i * k] if k % 2 else x[:-i * k, ::-1]) * fb ** k
    return lp(hp(y, 300), 4200)
def supersaw(n, d, vozes=5, det=.16, at=.004, rel=.05, f=6000):
    N = int(d * SR); e = np.minimum(1, T(d)[:N] / at) * np.minimum(1, (N - np.arange(N)) / (rel * SR)); return lp(np.stack([sum(saw(hz(n + det * (v / (vozes - 1) * 2 - 1) + R.uniform(-.02, .02)), N, R.random()) for v in range(vozes)) for _ in '12'], 1) / vozes ** .6, f) * e[:, None]
def grave808(n, d, desl=0, drv=2.6): t = T(d); f = hz(n + desl * np.clip((t - d * .45) / (d * .2), 0, 1)) * (1 + 1.2 * np.exp(-t * 55)); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.5); return fade(np.tanh(x * drv) * .62 + lp(np.tanh(x * 7), 900) * .14, 900)
def riser(d): t = T(d); u = t / d; n = noise(d); return fade(varre(hp(n, 300), u, [500, 1200, 3000, 7000, 12000]) * u ** 2.2, 200)
def queda(d=1.6): t = T(d); return fade(np.tanh(np.sin(2 * np.pi * (34 * t + 14 * (1 - np.exp(-t * 6)))) * np.exp(-t * 2.4) * 2) * .8, 2000)
def fecha(m, nome, bus, titulo, br):
    x = sum(bus); x = hp(x, 28); x = x[:m.L + SR * 4]; y = x[:m.L].copy(); c = x[m.L:]; y[:len(c)] += c  # cauda dobra para o começo: laço perfeito
    lo = lp(y, 130); s = y - lo; y = s + lo.mean(1, keepdims=True); lo = lp(y, 85); y = y - lo * .5; y += hp(np.tanh(bp(y, 32, 140) * 5 / (np.percentile(np.abs(y), 99) + 1e-9)), 110) * np.percentile(np.abs(y), 99) * .16  # grave ganha harmônico: aparece em caixa pequena
    y = pk(pk(pk(y, 280, -1.5, .8), 1500, 4, .5), 9000, 3, .6)
    j = int(SR * 1.6); e = np.sqrt(fftconvolve(np.tile((y ** 2).mean(1), 3), np.hanning(j) / np.hanning(j).sum(), 'same')[m.L:2 * m.L].clip(1e-9)); y *= ((np.median(e) / e).clip(.5, 6) ** .5)[:, None]  # partes calmas não somem
    y /= np.percentile(np.abs(y), 99.5)
    y = comp(y, .34, 2.6, .012, .16, 1.55); y = np.tanh(y * 1.15); y = norm(y, .8)
    pre = int(.15 * SR); z = np.concatenate([y[-pre:], y, y[:pre]]); w = os.path.join(tempfile.gettempdir(), nome + '.wav'); wavfile.write(w, SR, (z * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-af', 'volume=-1.2dB', '-c:a', 'libmp3lame', '-b:a', br, '-metadata', 'title=' + titulo, os.path.join(RAIZ, nome + '.mp3')], check=True); os.remove(w); print(nome, 'duracao do laço', m.L / SR, flush=True)
K = dict

def fio(): # breakbeat/electro, mi menor frígio
    m = Mix(136, 44); k, s, gh, h, oh, cr = kick(), snare(), snare(230, .14, .7, 1.2, 40), prato(.07, 75), prato(.3, 13), crash()
    # riff: (passo, nota, duração) em 2 compassos
    riff = [(0, 28, 2), (3, 28, 1), (4, 40, 1), (6, 28, 2), (9, 31, 1), (10, 33, 2), (13, 34, 1), (14, 33, 1.6), (16, 28, 2), (19, 28, 1), (20, 40, 1), (22, 28, 2), (25, 38, 1), (26, 36, 2), (29, 31, 1), (30, 29, 1.8)]
    tema = [(0, 76, 3), (3, 79, 3), (6, 81, 2), (8, 82, 3), (11, 81, 3), (14, 79, 2), (16, 77, 5), (22, 76, 2), (24, 74, 3), (27, 71, 5)]
    sec = lambda b: ('intro' if b < 4 else 'riff' if b < 12 else 'tema' if b < 20 else 'quebra' if b < 28 else 'tema2' if b < 36 else 'fim')
    for b in range(44):
        q, o = sec(b), b * 16
        if q != 'quebra' or b >= 26:
            if b >= 2 or q != 'intro':
                for p in ([0, 7, 10] if b % 2 else [0, 3, 10]): m.add('d', o + p, k); m.kicks.append(o + p)
                for p in (4, 12): m.add('d', o + p, s, .85)
                for p, g in ((7, .2), (9, .26), (15, .3)): m.add('d', o + p, gh, g, .1)
                if b % 4 == 3: [m.add('d', o + 12 + i * .5, gh, .3 + i * .07) for i in range(8)]
            for p in range(16): m.add('h', o + p + (.12 if p % 2 else 0), h, (.3, .12, .5, .16)[p % 4], .25)
            m.add('h', o + 14, oh, .4, -.25)
        elif b % 2 == 0: m.add('d', o, k); m.kicks.append(o); m.add('d', o + 12, s, .4)
        if b in (4, 12, 20, 28, 36): m.add('c', o, crash(), .55); m.add('d', o, queda(), .7)
        if b in (2, 10, 26, 34): m.add('fx', o, riser(m.sp * 32), .4)
        if b % 2 == 0 and q != 'quebra':
            for p, n, d in riff:
                N = int(d * m.sp * SR * .95); x = sum(saw(hz(n + e), N, R.random()) for e in (-.09, .1)) * .5 + np.sin(2 * np.pi * hz(n) * np.arange(N) / SR); m.add('b', o + p, fade(x, 200), .8)
                if q in ('tema2', 'fim'): m.add('g', o + p, np.stack([ks(hz(n + 12), d * m.sp, .6, .998) + ks(hz(n + 19), d * m.sp, .6, .998) for _ in '12'], 1) * .6)
        if b % 2 == 0 and q in ('tema', 'tema2', 'quebra'):
            for p, n, d in tema: m.add('l', o + p, supersaw(n - (12 if q == 'quebra' else 0), d * m.sp * .92, f=7000), .42)
        if q in ('riff', 'fim') and b % 4 in (1, 3): [m.add('st', o + p, supersaw(n, .11, 3, .1), .4) for p in (6, 9, 12) for n in (64, 67, 71)]
        if q == 'quebra' or q == 'intro': [m.add('p', o, supersaw(n, m.sp * 16, 5, .14, .25, .3, 1500), .22) for n in ([52, 59, 64, 67] if b % 4 < 2 else [53, 60, 65, 69])]
    for z in ('b', 'g', 'l', 'st', 'p', 'fx', 'c', 'h', 'd'): m.bus(z)
    t = np.arange(len(m.st['b'])) / SR / m.sp; e = m.duck(.72); x = np.tanh(m.st['b'] * 2.4); cor = .28 + .3 * np.abs(np.sin(np.pi * t / 6)) + .25 * np.clip((t / 16 - 4) / 40, 0, 1) - .2 * (t < 64)
    B = lp(x, 110) * .75 + varre(hp(x, 110), cor, [250, 600, 1300, 2800, 5200], 7) * .5
    D = comp(m.st['d'], .35, 4, .008, .1, 1.5); D = D + rev(hp(m.st['d'], 250), .5) * .16
    return m, [D * .95, m.st['h'] * .34, m.st['c'] * .4, B * e * .85, ampli(m.st['g'], 9) * e * .2, (m.st['l'] + eco(m.st['l'], m.sp * 3) * .6 + rev(m.st['l'], 1.6) * .35) * e * .36, (m.st['st'] + eco(m.st['st'], m.sp * 3) * .7) * e * .3, (m.st['p'] + rev(m.st['p'], 2) * .5) * m.duck(.5) * .5, m.st['fx'] * .35]

def ferrugem(): # rock industrial, ré menor, guitarra dobrada
    m = Mix(148, 48); k, s, h, oh, mt = kick(180, 52, .28, 40, 2.8, .9), snare(180, .36, 1.1, 2.3, 12), prato(.06, 80), prato(.5, 7, 4500), metalb()
    ri = [(0, 26, 1, 1), (1, 26, 1, 1), (2, 26, 1, 1), (4, 29, 2, 0), (6, 26, 1, 1), (7, 26, 1, 1), (8, 32, 2, 0), (10, 31, 2, 0), (12, 26, 1, 1), (13, 26, 1, 1), (14, 27, 2, 0)]
    ref = [26, 34, 29, 36]; mel = [(0, 74, 6), (6, 77, 4), (10, 76, 6), (16, 74, 4), (20, 70, 8), (28, 69, 4), (32, 69, 6), (38, 72, 4), (42, 74, 6), (48, 72, 6), (54, 67, 10)]
    sec = lambda b: 'intro' if b < 4 else 'riff' if b < 12 else 'ref' if b < 20 else 'riff' if b < 24 else 'quebra' if b < 32 else 'ref' if b < 40 else 'riff'
    def gt(o, n, d, mu, g=1.):
        d2 = min(d * m.sp * (.8 if mu else .98), 5); m.add('g', o, fade(np.stack([sum(ks(hz(n + i) * (1 + c * .0025), d2, .35 if mu else .6, .999 if not mu else .985, mu) for i in (0, 7, 12)) for c in (-1, 1)], 1), 250), g)
        N = int(d2 * SR); m.add('b', o, fade(saw(hz(n), N) * .5 + np.sin(2 * np.pi * hz(n) * np.arange(N) / SR) * .8, 250), .9)
    for b in range(48):
        q, o = sec(b), b * 16
        if b in (4, 12, 20, 24, 32, 40): m.add('c', o, crash(), .7); m.add('d', o, queda(1.2), .5)
        if q in ('intro', 'riff'):
            if q == 'riff' or b > 1:
                for p, n, d, mu in ri: gt(o + p, n + (5 if b % 4 == 3 and p >= 8 else 0) + 0, d, mu)
            ks_ = [0, 2, 6, 7, 10, 13] if q == 'riff' else [0, 4, 8, 12]
            sn = (4, 12) if q == 'riff' else (); hh = range(0, 16, 2)
        elif q == 'ref':
            gt(o, ref[(b // 2) % 4] + 0, 15.5, 0, 1.) if b % 2 == 0 else [gt(o + p, ref[(b // 2) % 4], 3.6, 0) for p in (0, 4, 8, 12)]
            ks_, sn, hh = [0, 3, 8, 10, 11], (4, 12), range(0, 16, 4)
        else:
            ks_, sn, hh = ([0, 10], (8,), range(0, 16, 4)); 
            if b >= 28: [gt(o + p, 26 + (1 if p == 14 else 0), 2, 1) for p in range(0, 16, 2)]
        for p in ks_: m.add('d', o + p, k, .95); m.kicks.append(o + p)
        for p in sn: m.add('d', o + p, s, .95)
        if b % 4 == 3 and q != 'intro': [m.add('d', o + 12 + i, tom(150 - i * 22), .8, .5 - i * .33) for i in range(4)]
        for p in hh: m.add('h', o + p, oh if q == 'ref' else h, .5 if p % 4 == 0 else .3, .3)
        for p in (3, 11, 14): m.add('m', o + p, mt, .5 if p == 3 else .3, -.5 if p == 3 else .5)
        if b in (2, 10, 30): m.add('fx', o, riser(m.sp * 32), .5)
        if q == 'ref' and (b - 12) % 4 == 0 and b % 4 == 0: [m.add('l', o + p, supersaw(n, d * m.sp, 5, .12, .01, .06, 6500), .5) for p, n, d in mel]
        # sequência eletrônica pulsante
        if q in ('intro', 'quebra', 'riff'): [m.add('q', o + p, supersaw(50 + [0, 0, 12, 0, 3, 0, 12, 1][p % 8], m.sp * .8, 3, .08, .002, .03, 1200 + 260 * (b % 8)), .35 if q != 'riff' else .16) for p in range(16)]
    for z in 'dhcmgblq': m.bus(z)
    m.bus('fx'); e = m.duck(.35, .08); D = comp(m.st['d'], .3, 5, .009, .09, 1.7); D += rev(hp(m.st['d'], 200), .8) * .24
    g = m.st['g']; G = ampli(g, 13); BB = np.tanh(m.st['b'] * 3); B = lp(BB, 160) * .7 + bp(BB, 160, 1600) * .3
    return m, [D * .95, m.st['h'] * .3, m.st['c'] * .42, (m.st['m'] + rev(m.st['m'], .9) * .6) * .2, G * e * .42, B * e * .62, (m.st['l'] + eco(m.st['l'], m.sp * 6) * .5 + rev(m.st['l'], 2) * .4) * .42, np.tanh(m.st['q'] * 3) * e * .22, m.st['fx'] * .35]

def porta(): # hip hop, 808 pesado, fá menor
    m = Mix(90, 28); k, c, s, h, oh = kick(170, 50, .26, 38, 2.4, .7), clap(), snare(205, .22, .8, 1.7, 22), prato(.05, 90, 7500), prato(.28, 13)
    pad = {0: [(0, 29, 6, 0), (6, 29, 1.5, 0), (10, 29, 4, 3)], 1: [(0, 29, 3, 0), (3, 32, 3, 0), (10, 27, 5, -3)], 2: [(0, 25, 6, 0), (7, 25, 2, 0), (10, 25, 5, 2)], 3: [(0, 24, 5, 0), (6, 24, 2, 0), (10, 28, 3, 0), (13, 31, 3, -7)]}
    mel = [(0, 72, 2), (3, 68, 2), (6, 73, 1), (7, 72, 3), (11, 65, 4), (16, 72, 2), (19, 68, 2), (22, 75, 1), (23, 73, 4), (28, 72, 4), (32, 73, 2), (35, 68, 2), (38, 77, 1), (39, 75, 3), (43, 73, 4), (48, 72, 2), (51, 67, 2), (54, 70, 1), (55, 68, 3), (59, 64, 5)]
    ac = [[53, 56, 60], [53, 56, 60], [49, 53, 56], [48, 52, 55]]
    for b in range(28):
        q, o = ('intro' if b < 4 else 'A' if b < 12 else 'B' if b < 16 else 'quebra' if b < 20 else 'A2'), b * 16
        cheio = q in ('A', 'B', 'A2')
        if cheio or b in (3, 19):
            for p, n, d, ds in pad[b % 4]: m.add('s', o + p, grave808(n, d * m.sp, ds)); m.add('d', o + p, k, .9); m.kicks.append(o + p)
            for p in (4, 12): m.add('d', o + p, c, .75); m.add('d', o + p, s, .55)
            for p in range(0, 16, 1 if q == 'B' else 2): m.add('h', o + p + (.22 if p % 2 else 0), h, .5 if p % 4 == 0 else .32, .2)
            r = [(14, 6, 1 / 3)] if b % 2 else [(6, 4, .5)]; r += [(10, 8, .25)] if b % 4 == 3 else []
            for p, n, dd in r: [m.add('h', o + p + i * dd, h, .16 + .3 * i / n, -.4 + .8 * i / n) for i in range(n)]
            m.add('h', o + 2 + 8 * (b % 2), oh, .3, -.3)
        if b in (4, 12, 20): m.add('c', o, crash(), .5); m.add('d', o, queda(2), .6)
        if b in (3, 11, 19): m.add('fx', o, riser(m.sp * 16), .45)
        if b % 4 == 0 and q != 'B':
            for p, n, d in mel: # corda dedilhada em oitavas
                x = np.stack([ks(hz(n + w), 1.5, .7, .9965) for w in (-.03, .03)], 1) + .5 * np.stack([ks(hz(n - 12), 1.5, .5, .997)] * 2, 1); m.add('k', o + p, fade(x, 3000), .55)
        if q in ('B', 'A2'): # metais em coro
            for p, d in (((0, 3), (3, 2), (6, 5)) if b % 2 == 0 else ((0, 3), (7, 2), (10, 5))): [m.add('t', o + p, supersaw(n, d * m.sp * .9, 4, .1, .025, .06, 2600 + 900 * (q == 'B')), .4) for n in [ac[b % 4][0] - 12] + ac[b % 4] + [ac[b % 4][0] + 12]]
        [m.add('p', o, supersaw(n, m.sp * 16, 4, .1, .3, .3, 1100), .25) for n in ac[b % 4]]
    for z in 'sdhcktp': m.bus(z)
    m.bus('fx'); D = comp(m.st['d'], .4, 3.5, .01, .1, 1.4) + rev(hp(m.st['d'], 300), .6) * .14; e = m.duck(.45, .1)
    return m, [D * .85, m.st['h'] * .32, m.st['c'] * .35, m.st['s'] * m.duck(.55, .045) * .95, (m.st['k'] + eco(m.st['k'], m.sp * 3, .4) * .7 + rev(m.st['k'], 1.8) * .35) * e * .62, (np.tanh(m.st['t'] * 1.4) + rev(m.st['t'], 1.3) * .4) * e * .4, (m.st['p'] + rev(m.st['p'], 2) * .5) * e * .36, m.st['fx'] * .3]

def viaduto(): # drum and bass, sol menor, baixo reese
    m = Mix(174, 56); k, s, gh, h, ride, oh = kick(190, 54, .24, 42, 2.4, .8), snare(212, .26, 1.1, 2.2, 18), snare(250, .12, .7, 1.2, 45), prato(.05, 85), prato(.6, 6, 5200), prato(.2, 18)
    raiz = [31, 31, 27, 29]; tema = [(0, 74, 6), (6, 70, 4), (10, 72, 6), (16, 74, 6), (22, 77, 10), (32, 75, 6), (38, 74, 4), (42, 70, 6), (48, 72, 6), (54, 69, 10)]
    for b in range(56):
        q, o = ('intro' if b < 8 else 'A' if b < 24 else 'quebra' if b < 32 else 'B' if b < 48 else 'fim'), b * 16; r = raiz[(b // 2) % 4]
        if q in ('A', 'B', 'fim') or 4 <= b < 8:
            for p in ((0, 10) if b % 2 == 0 else (0, 9, 11)): m.add('d', o + p, k); m.kicks.append(o + p)
            for p in (4, 12): m.add('d', o + p, s, .95)
            for p in ((7, 9, 15) if b % 2 == 0 else (2, 6, 7, 14)): m.add('d', o + p + .1, gh, .28, .15)
            if b % 8 == 7: [m.add('d', o + 8 + i, s if i % 3 == 0 else gh, .3 + i * .07) for i in range(8)]
        for p in range(16): m.add('h', o + p + (.13 if p % 2 else 0), h, (.5, .14, .36, .2)[p % 4] * (.6 if q == 'quebra' else 1), .25)
        if q in ('B', 'fim'): [m.add('h', o + p, ride, .3, -.35) for p in range(0, 16, 4)]
        if b in (8, 16, 24, 32, 40, 48): m.add('c', o, crash(), .6); m.add('d', o, queda(1.8), .6)
        if b in (6, 30): m.add('fx', o, riser(m.sp * 32), .5)
        if q in ('A', 'B', 'fim'):
            fr = ((0, 0, 3), (3, 0, 3), (6, 12, 1), (7, 0, 3), (11, 3, 2), (13, 0, 3)) if b % 2 == 0 else ((0, 0, 6), (6, 7, 2), (8, 5, 3), (11, 3, 2), (13, -2, 3))
            for p, i, d in fr: 
                N = int(d * m.sp * SR); x = np.stack([sum(saw(hz(r + i + e), N, R.random()) for e in (-.22, .02, .2 + c * .05)) / 2 for c in (0, 1)], 1); m.add('b', o + p, fade(x, 250)); m.add('s', o + p, fade(np.sin(2 * np.pi * hz(r + i) * np.arange(N) / SR), 250), .8)
        ac = [[55, 58, 62, 65], [55, 58, 62, 65], [51, 55, 58, 62], [53, 57, 60, 65]][(b // 2) % 4]
        if b % 2 == 0: [m.add('p', o, supersaw(n + 0, m.sp * 32, 5, .13, .4, .4, 1900 if q in ('quebra', 'intro') else 1200), .25) for n in ac]
        if q in ('B', 'quebra') and b % 4 == 0: [m.add('l', o + p, supersaw(n, d * m.sp * .95, 5, .14, .006, .08, 6500), .45) for p, n, d in tema]
        if q in ('A', 'intro', 'fim'): [m.add('a', o + p, fade(ks(hz(ac[i % 4] + 12), .5, .8, .994), 2000), .5, -.4 + .8 * (i % 2)) for i, p in enumerate((0, 3, 6, 8, 11, 14))]
    for z in 'dhcbspla': m.bus(z)
    m.bus('fx'); e = m.duck(.6, .09); t = np.arange(len(m.st['b'])) / SR / m.sp; x = np.tanh(hp(m.st['b'], 100) * 2.2); B = varre(x, .42 + .34 * np.sin(np.pi * t / 8) + .16 * np.sin(np.pi * t / 1.5) * (t % 64 > 32), [260, 520, 1100, 2300, 4600], 6); B = np.tanh(B * 1.8)
    D = comp(m.st['d'], .32, 4.5, .007, .08, 1.6) + rev(hp(m.st['d'], 300), .5) * .15
    return m, [D * .92, m.st['h'] * .34, m.st['c'] * .4, B * e * .42, m.st['s'] * e * .62, (m.st['p'] + rev(m.st['p'], 2.4) * .6) * e * .42, (m.st['l'] + eco(m.st['l'], m.sp * 6) * .6 + rev(m.st['l'], 2) * .4) * e * .4, (m.st['a'] + eco(m.st['a'], m.sp * 3, .5) * .8) * e * .4, m.st['fx'] * .32]

def garagem(): # menu: groove de garagem, lá menor
    m = Mix(100, 28); k, c, s, h, oh = kick(160, 48, .3, 32, 1.9, .4), clap(), snare(190, .2, .7, 1.4, 26), prato(.05, 85), prato(.25, 15)
    ac = [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65], [52, 56, 59, 62]]; rz = [33, 29, 31, 28]
    lic = [(0, 69, 1.5), (2, 72, 1.5), (3, 74, 3), (7, 76, 3), (11, 74, 1), (12, 72, 3), (16, 69, 5), (23, 67, 1), (24, 69, 6), (32, 74, 2), (35, 76, 2), (38, 79, 2), (40, 76, 4), (46, 74, 2), (48, 71, 5), (54, 68, 8)]
    for b in range(28):
        q, o = ('intro' if b < 4 else 'A' if b < 12 else 'B' if b < 20 else 'quebra' if b < 24 else 'B'), b * 16; a, r = ac[b % 4], rz[b % 4]
        if q in 'AB':
            for p in ((0, 7, 10) if b % 2 == 0 else (0, 6, 10)): m.add('d', o + p, k, .9); m.kicks.append(o + p)
            for p in (4, 12): m.add('d', o + p, c, .4); m.add('d', o + p, s, .6)
            for p in (9, 15): m.add('d', o + p + .15, s, .14)
        if q != 'intro' or b > 1: [m.add('h', o + p + (.2 if p % 2 else 0), h, (.4, .13, .5, .17)[p % 4], .3) for p in range(16)]; m.add('h', o + 14, oh, .28, -.3)
        if b in (4, 12, 20, 24): m.add('c', o, crash(), .4)
        if q != 'intro': 
            for p, i, d in ((0, 0, 2.6), (3, 0, 1), (6, 12, 1), (7, 10, 1), (10, 0, 2), (13, 7, 1), (14, 10, 1.6)): 
                N = int(d * m.sp * SR); t = np.arange(N) / SR; m.add('b', o + p, fade(lp(saw(hz(r + i), N), 900) * np.exp(-t * 4) * .8 + np.sin(2 * np.pi * hz(r + i) * t) * .9, 300))
        for p, d in ((0, 2.5), (3, 1.2), (6, 3), (11, 1.2)): # piano elétrico: seno com modulação
            for j, n in enumerate(a): t = T(1.1); m.add('e', o + p, fade(np.sin(2 * np.pi * hz(n) * t + (1.6 * np.exp(-t * 9) + .3) * np.sin(2 * np.pi * hz(n) * 2 * t)) * np.exp(-t * (1.6 + 2 / d)), 3000), .3, -.5 + j * .33)
        [m.add('p', o, supersaw(n, m.sp * 16, 5, .13, .3, .35, 1400), .2) for n in a]
        if q in ('B', 'quebra') and b % 4 == 0: [m.add('l', o + p, fade(np.tanh(ks(hz(n) , d * m.sp + .15, .7, .999) * 7), 1200), .3) for p, n, d in lic]
    for z in 'dhcbepl': m.bus(z)
    e = m.duck(.5, .12); D = comp(m.st['d'], .35, 3.5, .009, .1, 1.4) + rev(hp(m.st['d'], 300), .7) * .16; l = lp(m.st['l'], 4200)
    return m, [D * .8, m.st['h'] * .3, m.st['c'] * .3, np.tanh(m.st['b'] * 1.5) * e * .62, (m.st['e'] + eco(m.st['e'], m.sp * 3) * .4 + rev(m.st['e'], 1.6) * .3) * e * .5, (m.st['p'] + rev(m.st['p'], 2.4) * .5) * e * .5, (l + eco(l, m.sp * 3) * .6 + rev(l, 2) * .4) * .5]

TUDO = {'fio': (fio, 'Fio Desencapado'), 'ferrugem': (ferrugem, 'Ferrugem no Dente'), 'porta-malas': (porta, 'Grave no Porta-Malas'), 'viaduto': (viaduto, 'Viaduto a Duzentos'), 'garagem': (garagem, 'Garagem Acesa')}
if __name__ == '__main__':
    os.makedirs(RAIZ, exist_ok=True)
    for n in sys.argv[1:] or TUDO: f, t = TUDO[n]; m, b = f(); fecha(m, n, b, t, '128k')
