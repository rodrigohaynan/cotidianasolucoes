"""Gera os quadros PROVISÓRIOS da seção "scroll de vídeo" (video/quadros/).

Mostra "da ideia ao sistema no ar": rascunho em linhas -> tela do sistema
dentro do notebook -> celular entrando -> brilho final.
Quando houver um vídeo de verdade, troque pelos quadros dele (veja CLAUDE.md).

Uso: python3 scripts/gerar_quadros_placeholder.py
"""
import json
import os
from PIL import Image, ImageChops, ImageDraw, ImageFilter

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'video', 'quadros')
W, H, S = 1280, 720, 2          # tamanho final e superamostragem
TOTAL = 48
FUNDO = (5, 13, 24)
TEAL = (15, 192, 172)
AZUL = (47, 127, 208)

os.makedirs(SAIDA, exist_ok=True)
tela = Image.open(os.path.join(RAIZ, 'img', 'imovon-d.webp')).convert('RGB')
cel = Image.open(os.path.join(RAIZ, 'img', 'aspra-m.webp')).convert('RGB')


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def faixa(t, a, b):
    return ease((t - a) / (b - a))


def quadro(i):
    t = i / (TOTAL - 1)
    im = Image.new('RGB', (W * S, H * S), FUNDO)
    d = ImageDraw.Draw(im)
    # grade leve de fundo
    for x in range(0, W * S, 80 * S):
        d.line([(x, 0), (x, H * S)], fill=(12, 26, 42), width=S)
    for y in range(0, H * S, 80 * S):
        d.line([(0, y), (W * S, y)], fill=(12, 26, 42), width=S)

    zoom = 1.25 - 0.25 * faixa(t, 0.25, 0.7)
    lw, lh = int(760 * S * zoom), int(479 * S * zoom)
    lx, ly = (W * S - lw) // 2 - int(90 * S * faixa(t, 0.55, 0.9)), (H * S - lh) // 2 - int(30 * S)
    pad = int(14 * S * zoom)

    # 1) rascunho: contorno e blocos desenhados aos poucos
    r = faixa(t, 0.0, 0.3)
    cor = tuple(int(c * (0.35 + 0.65 * r)) for c in TEAL)
    d.rounded_rectangle([lx, ly, lx + lw, ly + lh], radius=18 * S, outline=cor, width=3 * S)
    blocos = [(0.05, 0.06, 0.95, 0.14), (0.05, 0.2, 0.55, 0.55), (0.6, 0.2, 0.95, 0.55),
              (0.05, 0.62, 0.3, 0.92), (0.35, 0.62, 0.62, 0.92), (0.67, 0.62, 0.95, 0.92)]
    for k, (a, b, c, e) in enumerate(blocos):
        p = faixa(r, k / len(blocos), (k + 1) / len(blocos))
        if p <= 0:
            continue
        x0, y0 = lx + int(lw * a), ly + int(lh * b)
        x1 = x0 + int((lw * (c - a)) * p)
        d.rounded_rectangle([x0, y0, max(x0 + 2, x1), ly + int(lh * e)], radius=8 * S,
                            outline=(40, 90, 120), width=2 * S)

    # 2) a tela real aparece dentro do notebook
    f = faixa(t, 0.28, 0.5)
    if f > 0:
        sw, sh = lw - 2 * pad, lh - 2 * pad
        img = tela.resize((sw, int(tela.height * sw / tela.width)))
        img = img.crop((0, 0, sw, min(sh, img.height)))
        base = im.crop((lx + pad, ly + pad, lx + pad + img.width, ly + pad + img.height))
        im.paste(Image.blend(base, img, f), (lx + pad, ly + pad))
        d.rounded_rectangle([lx, ly, lx + lw, ly + lh], radius=18 * S, outline=(30, 44, 58), width=pad)
        d.rounded_rectangle([lx - 40 * S, ly + lh, lx + lw + 40 * S, ly + lh + 16 * S], radius=10 * S,
                            fill=tuple(int(c * f) for c in (150, 168, 184)))

    # 3) o celular entra pela direita
    c = faixa(t, 0.55, 0.85)
    if c > 0:
        pw = int(200 * S)
        ph = int(pw * 844 / 390)
        px = int(W * S - (W * S - (lx + lw - 60 * S)) * c) - int(20 * S * (1 - c))
        py = (H * S - ph) // 2 + int(40 * S)
        d.rounded_rectangle([px, py, px + pw, py + ph], radius=30 * S, fill=(12, 22, 34))
        ci = cel.resize((pw - 14 * S, ph - 14 * S))
        im.paste(ci, (px + 7 * S, py + 7 * S))

    # 4) brilho final
    g = faixa(t, 0.82, 1.0)
    if g > 0:
        brilho = Image.new('RGB', im.size, (0, 0, 0))
        bd = ImageDraw.Draw(brilho)
        bd.ellipse([lx - 200 * S, ly + lh - 120 * S, lx + lw + 200 * S, ly + lh + 260 * S],
                   fill=tuple(int(v * 0.35 * g) for v in TEAL))
        brilho = brilho.resize((W // 4, H // 4)).filter(ImageFilter.GaussianBlur(18)).resize(im.size)
        im = ImageChops.add(im, brilho)
    return im.resize((W, H), Image.LANCZOS)


for i in range(TOTAL):
    quadro(i).save(os.path.join(SAIDA, f'q_{i + 1:04d}.webp'), 'WEBP', quality=72, method=4)

with open(os.path.join(RAIZ, 'video', 'quadros.json'), 'w') as fp:
    json.dump({'total': TOTAL, 'pasta': 'video/quadros/', 'prefixo': 'q_', 'digitos': 4,
               'extensao': 'webp', 'largura': W, 'altura': H, 'provisorio': True}, fp, indent=2)
print('ok', TOTAL, 'quadros')
