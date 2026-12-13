// Arte do post de notícia para o feed do Instagram (canvas).
// Formatos: feed 4:5 (1080×1350, o que mais aparece no feed) e quadrado 1:1 (1080×1080).
// Modelos: foto inteira com título embaixo, foto em cima com faixa de cor, ou só texto.
import { mistura, luz, FONTES } from '../pesar/arte.js';

export const FORMATOS_N = { feed: { w: 1080, h: 1350, r: 'Feed 4:5' }, quadrado: { w: 1080, h: 1080, r: 'Quadrado 1:1' } };
export const MODELOS = [
  { v: 'foto', r: 'Foto inteira + título', foto: true },
  { v: 'faixa', r: 'Foto + faixa da marca', foto: true },
  { v: 'texto', r: 'Só texto (sem foto)', foto: false },
];

const fonte = (peso, tam, fam) => `${peso} ${Math.round(tam)}px "${fam}"`;
function rgba(hex, a) {
  let h = String(hex || '#000').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16) || 0; return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function quebra(ctx, texto, larg) {
  const linhas = [];
  for (const par of String(texto || '').split('\n')) {
    let atual = '';
    for (const p of par.split(/\s+/).filter(Boolean)) {
      const t = atual ? atual + ' ' + p : p;
      if (ctx.measureText(t).width <= larg || !atual) atual = t; else { linhas.push(atual); atual = p; }
    }
    if (atual) linhas.push(atual);
  }
  return linhas;
}
// Acha o maior tamanho de letra em que o texto cabe em até maxL linhas
function ajusta(ctx, texto, larg, { peso, fam, max, min, maxL }) {
  let t = max, l;
  for (; t >= min; t -= 2) { ctx.font = fonte(peso, t, fam); l = quebra(ctx, texto, larg); if (l.length <= maxL && l.every(x => ctx.measureText(x).width <= larg)) break; }
  if (l.length > maxL) { l = l.slice(0, maxL); l[maxL - 1] = l[maxL - 1].replace(/\s*\S*$/, '') + '…'; }
  return { t: Math.max(t, min), l };
}
// Foto cobrindo a área, com zoom e posição
function cobre(ctx, img, x, y, w, hh, aj = {}) {
  const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
  const e = Math.max(w / iw, hh / ih) * Math.max(1, Number(aj.zoom) || 1);
  const dw = iw * e, dh = ih * e;
  const dx = (Number(aj.x) || 0) / 100 * (dw - w) / 2, dy = (Number(aj.y) || 0) / 100 * (dh - hh) / 2;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, hh); ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2 - dx, y + (hh - dh) / 2 - dy, dw, dh); ctx.restore();
}
function pilula(ctx, texto, x, y, cor, tam) {
  ctx.font = fonte(800, tam, FONTES.titulo);
  const t = texto.toUpperCase(), pad = tam * 0.8, w = ctx.measureText(t).width + pad * 2 + tam * 0.1 * t.length, hh = tam * 2;
  ctx.fillStyle = cor; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, hh, hh / 2) : ctx.rect(x, y, w, hh); ctx.fill();
  ctx.fillStyle = luz(cor) > 0.45 ? '#0a1420' : '#ffffff'; ctx.textAlign = 'left';
  let cx = x + pad; for (const c of t) { ctx.fillText(c, cx, y + hh * 0.68); cx += ctx.measureText(c).width + tam * 0.1; }
  return hh;
}
function logoEm(ctx, logo, marca, x, y, maxW, maxH, fundoClaro) {
  if (!logo) return 0;
  const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight;
  const e = Math.min(maxH / lh, maxW / lw), w = lw * e, hh = lh * e;
  if (marca.logo_fundo === 'branco' || (marca.logo_fundo !== 'nenhum' && marca.logo_escuro && !fundoClaro)) {
    const p = 14; ctx.fillStyle = '#ffffff'; ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x - p, y - p, w + 2 * p, hh + 2 * p, 16) : ctx.rect(x - p, y - p, w + 2 * p, hh + 2 * p); ctx.fill();
  }
  ctx.drawImage(logo, x, y, w, hh);
  return hh;
}

// opts: { canvas, formato, modelo, titulo, chapeu, subtitulo, marca, logo, imagem, ajuste }
export function desenhaNoticia(opts) {
  const { canvas, marca = {}, logo = null, imagem = null, ajuste = {} } = opts;
  const F = FORMATOS_N[opts.formato] || FORMATOS_N.feed;
  let modelo = opts.modelo || 'foto';
  if (!imagem && modelo !== 'texto') modelo = 'texto';
  canvas.width = F.w; canvas.height = F.h;
  const ctx = canvas.getContext('2d');
  const W = F.w, H = F.h, M = 72, larg = W - 2 * M, quad = H === W;
  const c1 = marca.cor1 || '#0f2d52', c2 = marca.cor2 || '#0fc0ac';
  const escuro = mistura(c1, '#000', 0.55), maisEscuro = mistura(c1, '#000', 0.82);
  const destaque = luz(c2) < 0.06 ? '#e9e2cf' : c2;
  const titulo = String(opts.titulo || 'Título da notícia').trim();
  const chapeu = String(opts.chapeu || '').trim().slice(0, 28);
  const rod = String(marca.rodape || marca.nome || '').trim();
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';

  // rodapé comum: barra de destaque + nome/rodapé
  const rodape = (cor) => {
    ctx.fillStyle = destaque; ctx.fillRect(M, H - 78, 56, 5);
    if (rod) { ctx.fillStyle = cor; ctx.font = fonte(500, 26, FONTES.texto); ctx.fillText(quebra(ctx, rod, larg - 80)[0] || '', M + 76, H - 66); }
  };

  if (modelo === 'foto') {
    cobre(ctx, imagem, 0, 0, W, H, ajuste);
    const g = ctx.createLinearGradient(0, H * 0.28, 0, H);
    g.addColorStop(0, rgba(maisEscuro, 0)); g.addColorStop(0.45, rgba(maisEscuro, 0.72)); g.addColorStop(1, rgba(maisEscuro, 0.96));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const gt = ctx.createLinearGradient(0, 0, 0, 220); gt.addColorStop(0, 'rgba(0,0,0,.35)'); gt.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gt; ctx.fillRect(0, 0, W, 220);
    logoEm(ctx, logo, marca, M, 64, 260, 96, false);
    const T = ajusta(ctx, titulo, larg, { peso: 800, fam: FONTES.titulo, max: quad ? 78 : 86, min: 44, maxL: quad ? 4 : 5 });
    const lh = T.t * 1.1, base = H - 130;
    let y = base - T.l.length * lh;
    if (chapeu) pilula(ctx, chapeu, M, y - 78, destaque, 24);
    ctx.fillStyle = '#ffffff'; ctx.font = fonte(800, T.t, FONTES.titulo);
    T.l.forEach((l, i) => ctx.fillText(l, M, y + (i + 0.82) * lh));
    rodape('rgba(255,255,255,.82)');
  } else if (modelo === 'faixa') {
    const hf = Math.round(H * (quad ? 0.52 : 0.56));
    cobre(ctx, imagem, 0, 0, W, hf, ajuste);
    const g = ctx.createLinearGradient(0, hf, 0, H); g.addColorStop(0, escuro); g.addColorStop(1, maisEscuro);
    ctx.fillStyle = g; ctx.fillRect(0, hf, W, H - hf);
    ctx.fillStyle = destaque; ctx.fillRect(0, hf - 4, W, 8);
    logoEm(ctx, logo, marca, M, 60, 240, 88, false);
    let y = hf + 40;
    if (chapeu) y += pilula(ctx, chapeu, M, hf - 24, destaque, 22) / 2 + 10;
    const disp = H - 120 - y;
    const maxL = Math.max(2, Math.floor(disp / (quad ? 66 : 74)));
    const T = ajusta(ctx, titulo, larg, { peso: 800, fam: FONTES.titulo, max: quad ? 64 : 72, min: 38, maxL });
    const lh = T.t * 1.12;
    y += Math.max(0, (disp - T.l.length * lh) / 2 - 10);
    ctx.fillStyle = '#ffffff'; ctx.font = fonte(800, T.t, FONTES.titulo);
    T.l.forEach((l, i) => ctx.fillText(l, M, y + (i + 0.82) * lh));
    rodape('rgba(255,255,255,.8)');
  } else {
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, mistura(c1, '#000', 0.25)); g.addColorStop(1, maisEscuro);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const rg = ctx.createRadialGradient(W * 0.85, H * 0.1, 20, W * 0.85, H * 0.1, W * 0.9);
    rg.addColorStop(0, rgba(destaque.startsWith('#') ? destaque : '#ffffff', 0.22)); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
    // aspas grandes de fundo
    ctx.fillStyle = rgba(destaque.startsWith('#') ? destaque : '#ffffff', 0.13); ctx.font = fonte(800, 520, FONTES.titulo); ctx.fillText('“', W - 360, 520);
    const hl = logoEm(ctx, logo, marca, M, 72, 280, 100, false);
    if (!logo && (marca.sigla || marca.nome)) { ctx.fillStyle = '#ffffff'; ctx.font = fonte(800, 34, FONTES.titulo); ctx.fillText(String(marca.sigla || marca.nome).toUpperCase(), M, 110); }
    const topo = 72 + Math.max(hl, 50) + 70;
    const sub = String(opts.subtitulo || '').trim();
    ctx.font = fonte(400, 36, FONTES.texto);
    const ls = sub ? quebra(ctx, sub, larg).slice(0, quad ? 2 : 4) : [];
    const lhS = 50, hSub = ls.length ? ls.length * lhS + 40 : 0;
    const disp = H - 150 - topo - (chapeu ? 80 : 0) - hSub;
    const curto = [...titulo].length <= 28;
    const T = ajusta(ctx, titulo, larg, { peso: 800, fam: FONTES.titulo, max: curto ? (quad ? 120 : 132) : (quad ? 84 : 96), min: 44, maxL: Math.max(3, Math.floor(disp / 90)) });
    const lh = T.t * 1.1;
    let y = topo + Math.max(0, (disp - T.l.length * lh) / 2);
    if (chapeu) { pilula(ctx, chapeu, M, y, destaque, 24); y += 80; }
    ctx.fillStyle = '#ffffff'; ctx.font = fonte(800, T.t, FONTES.titulo);
    T.l.forEach((l, i) => ctx.fillText(l, M, y + (i + 0.82) * lh));
    y += T.l.length * lh + 40;
    if (ls.length) { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = fonte(400, 36, FONTES.texto); ls.forEach((l, i) => ctx.fillText(l, M, y + (i + 0.78) * lhS)); }
    rodape('rgba(255,255,255,.78)');
  }
  return canvas;
}
