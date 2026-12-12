"""Gera audio/trilha.mp3: trilha ORIGINAL de impacto (estilo trailer), sem direitos de terceiros.
Ré menor, 100 BPM, ~48 s em loop: batida grave, tambores, ostinato, acordes de metais e subidas (risers).

Uso: python3 scripts/gerar_trilha.py   (precisa de numpy, scipy e ffmpeg)
"""
import os
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 44100
BPM = 100
BAT = 60 / BPM                 # 1 tempo
COMP = 4 * BAT                 # 1 compasso
N_COMP = 20
DUR = N_COMP * COMP + 3.0
rng = np.random.default_rng(7)
mix = np.zeros((int(DUR * SR), 2))


def nota(n):                   # n em semitons a partir de A4 = 440
    return 440.0 * 2 ** (n / 12)


D2, F2, G2, A2, Bb2 = nota(-31), nota(-28), nota(-26), nota(-24), nota(-23)
ACORDES = [  # 2 compassos cada: Rém, Si♭, Solm, Lá
    [nota(-19), nota(-16), nota(-12)], [nota(-23), nota(-19), nota(-16)],
    [nota(-14), nota(-11), nota(-7)], [nota(-12), nota(-8), nota(-5)]]
BAIXOS = [D2, Bb2 / 2 * 2, G2, A2]


def lp(x, fc, ordem=2):
    return sosfilt(butter(ordem, fc, 'low', fs=SR, output='sos'), x)


def hp(x, fc):
    return sosfilt(butter(2, fc, 'high', fs=SR, output='sos'), x)


def saw(f, dur, detune=(0, -7, 7)):
    t = np.arange(int(dur * SR)) / SR
    s = sum(2 * ((t * f * 2 ** (d / 1200)) % 1) - 1 for d in detune)
    return s / len(detune)


def por(sinal, t0, ganho=1.0, pan=0.0):
    i = int(t0 * SR)
    j = min(len(mix), i + len(sinal))
    if j <= i:
        return
    s = sinal[: j - i] * ganho
    mix[i:j, 0] += s * (1 - pan) / 1.0 if pan > 0 else s
    mix[i:j, 1] += s * (1 + pan) / 1.0 if pan < 0 else s


def boom(t0, g=1.0):                       # batida grave de impacto
    n = int(2.2 * SR); t = np.arange(n) / SR
    f = 32 + 70 * np.exp(-t * 9)
    corpo = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.2)
    estalo = lp(rng.standard_normal(n), 2500) * np.exp(-t * 35) * .6
    por(np.tanh((corpo + estalo) * 1.6), t0, .9 * g)


def taiko(t0, g=1.0, f0=95):
    n = int(.9 * SR); t = np.arange(n) / SR
    f = f0 * (1 + .6 * np.exp(-t * 30))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7)
    s += lp(rng.standard_normal(n), 1200) * np.exp(-t * 25) * .5
    por(s, t0, .45 * g, pan=rng.uniform(-.3, .3))


def estalo(t0, g=1.0):                      # caixa/estalo seco
    n = int(.4 * SR); t = np.arange(n) / SR
    s = hp(rng.standard_normal(n), 900) * np.exp(-t * 18) + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25) * .5
    por(s, t0, .22 * g)


def riser(t0, dur, g=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    ruido = rng.standard_normal(n)
    blocos = np.array_split(np.arange(n), 40)
    out = np.zeros(n)
    for k, b in enumerate(blocos):
        out[b] = lp(ruido[b], 300 + 9000 * (k / 40) ** 2)
    tom = np.sin(2 * np.pi * np.cumsum(200 + 900 * (t / dur) ** 2) / SR) * .3
    por((out * .5 + tom) * (t / dur) ** 2, t0, .35 * g)


def drone(t0, dur, freqs, g=1.0):
    s = sum(saw(f, dur) for f in freqs) / len(freqs)
    s = lp(s, 900)
    n = len(s); env = np.minimum(1, np.arange(n) / (.8 * SR)) * np.minimum(1, (n - np.arange(n)) / (.8 * SR))
    por(s * env, t0, .22 * g)


def ostinato(t0, dur, f, g=1.0):           # cordas em semicolcheia
    passo = BAT / 4
    for k in range(int(dur / passo)):
        n = int(passo * .9 * SR); t = np.arange(n) / SR
        nota_f = f * (2 if k % 4 == 2 else 1)
        s = lp(saw(nota_f, passo * .9), 1800) * np.exp(-t * 14)
        por(s, t0 + k * passo, .16 * g * (1.0 if k % 4 == 0 else .7), pan=.25 if k % 2 else -.25)


def metais(t0, freqs, dur=1.4, g=1.0):     # acorde "brass" de impacto
    s = sum(saw(f, dur, (0, -9, 9)) for f in freqs) / len(freqs)
    n = len(s); t = np.arange(n) / SR
    s = lp(s, 1400) * (1 - np.exp(-t * 40)) * np.exp(-t * 1.6)
    por(np.tanh(s * 2), t0, .30 * g)


for c in range(N_COMP):
    t = c * COMP
    ac = ACORDES[(c // 2) % 4]
    baixo = ACORDES[(c // 2) % 4][0] / 2
    if c < 18:
        drone(t, COMP + .4, [baixo, ac[0], ac[2]], 1.0 if c >= 4 else .8)
    # 1) introdução: pulso grave
    if c < 4:
        boom(t, .6 + .1 * c)
        taiko(t + 2 * BAT, .5)
    # 2) crescendo
    elif c < 8:
        boom(t, .85)
        ostinato(t, COMP, ac[0], .6 + .1 * (c - 4))
        for b in (0, 1.5, 2, 3, 3.5):
            taiko(t + b * BAT, .7)
        if c == 7:
            riser(t, COMP, 1.0)
    # 3) pico: tudo junto
    elif c < 16:
        boom(t, 1.0); boom(t + 2.5 * BAT, .6)
        metais(t, [f * 2 for f in ac] + [ac[0]], 1.6)
        ostinato(t, COMP, ac[0], 1.0)
        for b in np.arange(0, 4, .5):
            taiko(t + b * BAT, .9 if b % 1 == 0 else .55, 90 if b % 2 == 0 else 120)
        estalo(t + BAT); estalo(t + 3 * BAT)
        if c == 15:
            riser(t + 2 * BAT, 2 * BAT, .8)
    # 4) respiro e retorno
    elif c < 19:
        if c == 16:
            boom(t, 1.0); metais(t, [f * 2 for f in ac], 2.4, .9)
        ostinato(t, COMP, ac[0], .5)
        if c == 18:
            riser(t, COMP, 1.0)
    else:
        boom(t, 1.1); metais(t, [f * 2 for f in ACORDES[0]] + [ACORDES[0][0]], 3.0, 1.0)

# reverberação de sala grande
ir_n = int(2.6 * SR)
tir = np.arange(ir_n) / SR
for ch in range(2):
    ir = rng.standard_normal(ir_n) * np.exp(-tir * 2.4)
    ir = lp(ir, 5000)
    ir /= np.sqrt(np.sum(ir ** 2))
    molhado = fftconvolve(mix[:, ch], ir)[: len(mix)]
    mix[:, ch] = mix[:, ch] * .8 + molhado * .35

mix = hp(mix.T, 28).T
mix = np.tanh(mix * 1.2)
mix /= np.max(np.abs(mix)) * 1.05
fade = int(2.5 * SR)
mix[-fade:] *= np.linspace(1, 0, fade)[:, None]

os.makedirs(os.path.join(RAIZ, 'audio'), exist_ok=True)
wav = '/tmp/trilha.wav'
from scipy.io import wavfile
wavfile.write(wav, SR, (mix * 32767).astype(np.int16))
saida = os.path.join(RAIZ, 'audio', 'trilha.mp3')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '128k', saida], check=True)
print('ok', saida, round(DUR, 1), 's')
