"""Gera os quadros PROVISÓRIOS da seção "scroll de vídeo" (video/quadros/), com o Newhous.

Composição: notebook à direita (o lado esquerdo fica livre para as legendas no computador).
- 0 a 35%: a tela nasce como rascunho (linhas em turquesa) e ganha cor
- 30 a 80%: a página do Newhous rola dentro do notebook
- 55 a 95%: o celular entra e também rola; aparecem avisos de reserva e pagamento
Quando houver um vídeo de verdade, troque pelos quadros dele (veja CLAUDE.md).

Uso: python3 scripts/gerar_quadros_placeholder.py
"""
import json
import os
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'video', 'quadros')
W, H, S = 1440, 810, 2
TOTAL = 54
FUNDO = (5, 13, 24)
TEAL = (15, 192, 172)
FONTE = '/usr/share/fonts/truetype/google-fonts/ofl/montserrat/Montserrat[wght].ttf'

os.makedirs(SAIDA, exist_ok=True)
for f in os.listdir(SAIDA):
    if f.startswith('q_'):
        os.remove(os.path.join(SAIDA, f))

pag = Image.open(os.path.join(RAIZ, 'capturas', 'newhous-d-inteira.png')).convert('RGB')
pag_cel = Image.open(os.path.join(RAIZ, 'capturas', 'newhous-m-inteira.png')).convert('RGB')

# geometria (coordenadas do quadro final)
LX, LY, LW = 600, 150, 690                 # notebook
BORDA = 12
SW = LW - 2 * BORDA
SH = round(SW * 860 / 1366)
PX, PY, PW = 1175, 300, 176                # celular
PH = round(PW * 844 / 390)

tela_cor = pag.resize((SW * S, round(pag.height * SW * S / pag.width)), Image.LANCZOS)
cinza = ImageOps.grayscale(tela_cor).filter(ImageFilter.FIND_EDGES)
cinza = ImageOps.autocontrast(cinza, cutoff=2)
tela_rasc = Image.merge('RGB', [cinza.point(lambda v, c=c: int(FUNDO[i] + (c - FUNDO[i]) * v / 255)) for i, c in enumerate(TEAL)])
cel_img = pag_cel.resize(((PW - 12) * S, round(pag_cel.height * (PW - 12) * S / pag_cel.width)), Image.LANCZOS)

RC = (28 - 6) * S                          # canto da tela = canto do aparelho menos a borda
mask_cel = Image.new('L', ((PW - 12) * S, (PH - 12) * S), 0)
ImageDraw.Draw(mask_cel).rounded_rectangle([0, 0, mask_cel.width - 1, mask_cel.height - 1], radius=RC, fill=255)
# menu do celular, que no aparelho fica sempre preso embaixo
topo_cel = Image.open(os.path.join(RAIZ, 'capturas', 'newhous-m.png')).convert('RGB')
menu_cel = topo_cel.crop((0, 793 * 2, topo_cel.width, topo_cel.height))
menu_cel = menu_cel.resize((mask_cel.width, round(menu_cel.height * mask_cel.width / menu_cel.width)), Image.LANCZOS)


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def faixa(t, a, b):
    return ease((t - a) / (b - a))


def fundo():
    im = Image.new('RGB', (W, H), FUNDO)
    luz = Image.new('RGB', (W // 4, H // 4), (0, 0, 0))
    d = ImageDraw.Draw(luz)
    d.ellipse([170, 40, 360, 200], fill=(10, 70, 80))
    d.ellipse([-40, -60, 140, 90], fill=(14, 40, 80))
    luz = luz.filter(ImageFilter.GaussianBlur(30)).resize((W, H), Image.BICUBIC)
    im = ImageChops.add(im, luz)
    g = ImageDraw.Draw(im)
    for x in range(0, W, 72):
        g.line([(x, 0), (x, H)], fill=(11, 24, 38))
    for y in range(0, H, 72):
        g.line([(0, y), (W, y)], fill=(11, 24, 38))
    return im.resize((W * S, H * S), Image.BICUBIC)


FUNDO_IMG = fundo()
fonte = ImageFont.truetype(FONTE, 15 * S)
fonte.set_variation_by_axes([700])


def aviso(im, x, y, texto, a):
    if a <= 0:
        return
    camada = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(camada)
    tw = d.textlength(texto, font=fonte)
    w, h = int(tw + 58 * S), 44 * S
    y = y + int((1 - a) * 18 * S)
    d.rounded_rectangle([x, y, x + w, y + h], radius=22 * S, fill=(11, 28, 48, int(235 * a)), outline=(63, 224, 203, int(160 * a)), width=S)
    d.ellipse([x + 16 * S, y + 15 * S, x + 30 * S, y + 29 * S], fill=TEAL + (int(255 * a),))
    d.text((x + 40 * S, y + 12 * S), texto, font=fonte, fill=(234, 242, 248, int(255 * a)))
    im.paste(Image.alpha_composite(im.convert('RGBA'), camada).convert('RGB'))


def quadro(i):
    t = i / (TOTAL - 1)
    im = FUNDO_IMG.copy()
    d = ImageDraw.Draw(im)
    z = 1.12 - 0.12 * faixa(t, 0.05, 0.6)      # aproximação inicial que se afasta
    cx, cy = (LX + LW / 2) * S, (LY + 260) * S

    def T(x, y):
        return int(cx + (x * S - cx) * z), int(cy + (y * S - cy) * z)

    # notebook
    x0, y0 = T(LX, LY)
    x1, y1 = T(LX + LW, LY + SH + 2 * BORDA)
    d.rounded_rectangle([x0, y0, x1, y1], radius=int(16 * S * z), fill=(16, 26, 38), outline=(52, 72, 92), width=S)
    sx0, sy0 = T(LX + BORDA, LY + BORDA)
    sw, sh = int(SW * S * z), int(SH * S * z)
    rolagem = int((pag.height * SW / pag.width - SH) * 0.33 * faixa(t, 0.3, 0.8) * S)
    cor = faixa(t, 0.12, 0.36)
    corte = (0, rolagem, SW * S, rolagem + SH * S)
    cont = Image.blend(tela_rasc.crop(corte), tela_cor.crop(corte), cor) if cor < 1 else tela_cor.crop(corte)
    mask = Image.new('L', (sw, sh), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, sw - 1, sh - 1], radius=int(6 * S * z), fill=255)
    im.paste(cont.resize((sw, sh), Image.BILINEAR), (sx0, sy0), mask)
    bx0, by0 = T(LX - 46, LY + SH + 2 * BORDA)
    bx1, by1 = T(LX + LW + 46, LY + SH + 2 * BORDA + 16)
    d.rounded_rectangle([bx0, by0, bx1, by1], radius=int(10 * S * z), fill=(150, 166, 182))

    # brilho embaixo do notebook
    g = 0.5 + 0.5 * faixa(t, 0.7, 1.0)
    luz = Image.new('RGB', (W // 4, H // 4), (0, 0, 0))
    ImageDraw.Draw(luz).ellipse([(LX - 40) // 4, (LY + SH + 10) // 4, (LX + LW + 60) // 4, (LY + SH + 150) // 4],
                                fill=tuple(int(v * 0.45 * g) for v in TEAL))
    im = ImageChops.add(im, luz.filter(ImageFilter.GaussianBlur(12)).resize(im.size, Image.BICUBIC))
    d = ImageDraw.Draw(im)

    # celular
    c = faixa(t, 0.52, 0.8)
    if c > 0:
        px = int((PX + (1 - c) * 320) * S)
        py = PY * S
        d.rounded_rectangle([px, py, px + PW * S, py + PH * S], radius=28 * S, fill=(12, 20, 30), outline=(60, 80, 100), width=S)
        rc = int((cel_img.height / S - (PH - 12)) * 0.25 * faixa(t, 0.62, 0.98) * S)
        tela = cel_img.crop((0, rc, mask_cel.width, rc + mask_cel.height))
        tela.paste(menu_cel, (0, tela.height - menu_cel.height))
        im.paste(tela, (px + 6 * S, py + 6 * S), mask_cel)

    aviso(im, (LX - 120) * S, (LY + SH - 40) * S, 'Pré-reserva confirmada', faixa(t, 0.68, 0.78))
    aviso(im, (LX + 330) * S, (LY - 70) * S, 'Pagamento aprovado', faixa(t, 0.8, 0.9))
    return im.resize((W, H), Image.LANCZOS)


for i in range(TOTAL):
    quadro(i).save(os.path.join(SAIDA, f'q_{i + 1:04d}.webp'), 'WEBP', quality=66, method=4)

with open(os.path.join(RAIZ, 'video', 'quadros.json'), 'w') as fp:
    json.dump({'total': TOTAL, 'pasta': 'video/quadros/', 'prefixo': 'q_', 'digitos': 4, 'extensao': 'webp',
               'largura': W, 'altura': H, 'foco_x': [0.36, 0.95], 'provisorio': True}, fp, indent=2)
print('ok', TOTAL, 'quadros')
