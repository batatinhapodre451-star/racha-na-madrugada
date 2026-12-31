#!/usr/bin/env python3
# Mede laços de motor e efeitos despejados em .f32: pico, RMS, emenda, centroide, bandas e harmônico dominante; salva espectrogramas.
import numpy as np, json, sys
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
D = sys.argv[1]; M = json.load(open(D + 'm.json')); L = lambda n: np.fromfile(D + n + '.f32', 'f4')
def esp(x, sr): X = np.abs(np.fft.rfft(x)) ** 2; return np.fft.rfftfreq(len(x), 1 / sr), X
for n, (sr, r, nc) in M.items():
    x = L(n); f, X = esp(x, sr); s = X[1:].sum(); b = lambda a, c: 100 * X[(f >= a) & (f < c)].sum() / s; d = np.abs(np.diff(x)); em = abs(x[0] - x[-1]) / np.percentile(d, 99)
    if n[0] == 'm':
        ig = r / 120 * nc; dom = f[1 + np.argmax(X[1:])] / ig; print(f"{n:12s} rpm{r:6.0f} ign{ig:5.0f}Hz pico{np.abs(x).max():.2f} rms{x.std():.3f} emenda{em:.2f} cent{(f*X).sum()/s:5.0f} 60-400:{b(60,400):3.0f}% 400-2k:{b(400,2000):3.0f}% >2k:{b(2000,16000):4.1f}% dom{dom:.2f}x")
    else: print(f"{n:12s} dur{len(x)/sr:.2f} pico{np.abs(x).max():.2f} rms{x.std():.3f} emenda{em:.2f} cent{(f*X).sum()/s:5.0f} <250:{b(20,250):3.0f}% 250-2k:{b(250,2000):3.0f}% >2k:{b(2000,20000):3.0f}%")
ts = ['i4t', 'boxer', 'i6', 'rot', 'v8', 'v10', 'w16', 'f12']; fig, ax = plt.subplots(4, 8, figsize=(22, 11))
for j, t in enumerate(ts):
    for q, i in enumerate((1, 4)):
        x = L(f'm_{t}_{i}_1'); sr = M[f'm_{t}_{i}_1'][0]; r = M[f'm_{t}_{i}_1'][1]; ax[q * 2, j].plot(x[:int(sr * 240 / r)], lw=.7); ax[q * 2, j].set_title(f'{t} {r:.0f}rpm 2 ciclos'); ax[q * 2 + 1, j].specgram(np.tile(x, 1), 1024, sr, noverlap=768, vmin=-120); ax[q * 2 + 1, j].set_ylim(0, 6000)
plt.tight_layout(); plt.savefig(D + 'motor.png', dpi=60)
