// Arte do post de notícia para o feed do Instagram (canvas).
// Formatos: feed 4:5 (1080×1350, o que mais aparece no feed), quadrado 1:1 (1080×1080) e
// story/reels 9:16 (1080×1920, com margem segura: o Instagram cobre ~250 px em cima e ~340 px embaixo).
// Modelos: padrão da marca, foto inteira com título embaixo, foto com faixa, só texto e nota oficial (texto completo na arte).
import { mistura, luz, FONTES } from '../pesar/arte.js';

export const FORMATOS_N = { feed: { w: 1080, h: 1350, r: 'Feed 4:5' }, quadrado: { w: 1080, h: 1080, r: 'Quadrado 1:1' }, story: { w: 1080, h: 1920, r: 'Story / Reels 9:16' } };
// Área que o Instagram cobre no story/reels (nome do perfil em cima; legenda, curtir e responder embaixo)
const SEGURO = { story: { topo: 250, base: 340 } };
export const MODELOS = [
  { v: 'marca', r: 'Padrão da marca (institucional)', foto: false },
  { v: 'foto', r: 'Foto inteira + título', foto: true },
  { v: 'faixa', r: 'Foto + faixa da marca', foto: true },
  { v: 'texto', r: 'Só texto (sem foto)', foto: false },
  { v: 'nota', r: 'Nota oficial / repúdio (texto na arte)', foto: false },
];

const fonte = (peso, tam, fam, ital = false) => `${ital ? 'italic ' : ''}${peso} ${Math.round(tam)}px "${fam}"`;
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
  if (!imagem && (modelo === 'foto' || modelo === 'faixa')) modelo = 'texto';
  canvas.width = F.w; canvas.height = F.h;
  const ctx = canvas.getContext('2d');
  const W = F.w, M = 72, larg = W - 2 * M, quad = F.h === F.w;
  const seg = SEGURO[opts.formato] || { topo: 0, base: 0 };
  // H = altura útil (o que fica abaixo dela é coberto pelo Instagram no story/reels); HT = altura total do canvas
  const HT = F.h, H = HT - seg.base, T0 = seg.topo;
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

  if (modelo === 'marca') {
    desenhaMarca(ctx, { ...opts, W, H: HT, c1, c2, titulo, chapeu, rod, seg });
  } else if (modelo === 'nota') {
    desenhaNota(ctx, { ...opts, W, H: HT, c1, c2, titulo, chapeu, rod, seg });
  } else if (modelo === 'foto') {
    cobre(ctx, imagem, 0, 0, W, HT, ajuste);
    const g = ctx.createLinearGradient(0, H * 0.28, 0, H);
    g.addColorStop(0, rgba(maisEscuro, 0)); g.addColorStop(0.45, rgba(maisEscuro, 0.72)); g.addColorStop(1, rgba(maisEscuro, 0.96));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HT);
    const gt = ctx.createLinearGradient(0, 0, 0, T0 + 220); gt.addColorStop(0, 'rgba(0,0,0,.35)'); gt.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gt; ctx.fillRect(0, 0, W, T0 + 220);
    logoEm(ctx, logo, marca, M, T0 + 64, 260, 96, false);
    const T = ajusta(ctx, titulo, larg, { peso: 800, fam: FONTES.titulo, max: quad ? 78 : 86, min: 44, maxL: quad ? 4 : 5 });
    const lh = T.t * 1.1, base = H - 130;
    let y = base - T.l.length * lh;
    if (chapeu) pilula(ctx, chapeu, M, y - 78, destaque, 24);
    ctx.fillStyle = '#ffffff'; ctx.font = fonte(800, T.t, FONTES.titulo);
    T.l.forEach((l, i) => ctx.fillText(l, M, y + (i + 0.82) * lh));
    rodape('rgba(255,255,255,.82)');
  } else if (modelo === 'faixa') {
    const hf = Math.round(T0 ? HT * 0.5 : H * (quad ? 0.52 : 0.56));
    cobre(ctx, imagem, 0, 0, W, hf, ajuste);
    const g = ctx.createLinearGradient(0, hf, 0, HT); g.addColorStop(0, escuro); g.addColorStop(1, maisEscuro);
    ctx.fillStyle = g; ctx.fillRect(0, hf, W, HT - hf);
    ctx.fillStyle = destaque; ctx.fillRect(0, hf - 4, W, 8);
    logoEm(ctx, logo, marca, M, T0 + 60, 240, 88, false);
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
    const g = ctx.createLinearGradient(0, 0, W, HT); g.addColorStop(0, mistura(c1, '#000', 0.25)); g.addColorStop(1, maisEscuro);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HT);
    const rg = ctx.createRadialGradient(W * 0.85, HT * 0.1, 20, W * 0.85, HT * 0.1, W * 0.9);
    rg.addColorStop(0, rgba(destaque.startsWith('#') ? destaque : '#ffffff', 0.22)); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, HT);
    // aspas grandes de fundo
    ctx.fillStyle = rgba(destaque.startsWith('#') ? destaque : '#ffffff', 0.13); ctx.font = fonte(800, 520, FONTES.titulo); ctx.fillText('“', W - 360, T0 + 520);
    const hl = logoEm(ctx, logo, marca, M, T0 + 72, 280, 100, false);
    if (!logo && (marca.sigla || marca.nome)) { ctx.fillStyle = '#ffffff'; ctx.font = fonte(800, 34, FONTES.titulo); ctx.fillText(String(marca.sigla || marca.nome).toUpperCase(), M, T0 + 110); }
    const topo = T0 + 72 + Math.max(hl, 50) + 70;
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

// ---------- padrão da marca (institucional) ----------
// Inspirado no feed da ASPRA-MS: fundo na cor principal com brilho no centro, ondas com filete dourado
// em cima e embaixo, brasão/logo centralizado, chamada em caixa alta, número/oferta grande em degradê,
// foto com moldura, selo branco com o logo do parceiro, botão dourado e a assinatura da marca.
function desenhaMarca(ctx, o) {
  const { W, H, c1, c2, marca = {}, logo, imagem, ajuste = {}, parceiro, seg = { topo: 0, base: 0 } } = o;
  const cx = W / 2, quad = H === W, k = seg.topo ? 1 : H / 1350;
  const claro = mistura(c1, '#ffffff', 0.14), escuro = mistura(c1, '#000000', 0.45), fundo = mistura(c1, '#000000', 0.62);
  const ouro = luz(c2) < 0.06 ? '#e9d48a' : c2;
  const ouroE = mistura(ouro, '#000000', 0.3), ouroC = mistura(ouro, '#ffffff', 0.55);
  const tinta = mistura(c1, '#000000', 0.55);
  // fundo
  const rg = ctx.createRadialGradient(cx, H * 0.38, 20, cx, H * 0.4, W * 0.95);
  rg.addColorStop(0, claro); rg.addColorStop(0.45, c1); rg.addColorStop(0.8, escuro); rg.addColorStop(1, fundo);
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  const brilho = ctx.createRadialGradient(cx, H * 0.42, 10, cx, H * 0.42, W * 0.45);
  brilho.addColorStop(0, rgba(ouroC, 0.16)); brilho.addColorStop(1, rgba(ouroC, 0));
  ctx.fillStyle = brilho; ctx.fillRect(0, 0, W, H);
  // ondas
  const gOuro = ctx.createLinearGradient(0, 0, W, 0); gOuro.addColorStop(0, ouroE); gOuro.addColorStop(0.5, ouroC); gOuro.addColorStop(1, ouro);
  const onda = (y0, y1, a, b, topo) => {
    ctx.beginPath();
    if (topo) { ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, y1); ctx.bezierCurveTo(W * 0.76, y1 + a, W * 0.39, y1 + b, 0, y0); }
    else { ctx.moveTo(0, H); ctx.lineTo(W, H); ctx.lineTo(W, y1); ctx.bezierCurveTo(W * 0.65, y1 - a, W * 0.33, y0 + b, 0, y0); }
    ctx.closePath(); ctx.fillStyle = rgba(fundo, topo ? 0.55 : 0.7); ctx.fill();
    ctx.beginPath();
    if (topo) { ctx.moveTo(0, y0); ctx.bezierCurveTo(W * 0.39, y1 + b, W * 0.76, y1 + a, W, y1); }
    else { ctx.moveTo(0, y0); ctx.bezierCurveTo(W * 0.33, y0 + b, W * 0.65, y1 - a, W, y1); }
    ctx.strokeStyle = gOuro; ctx.lineWidth = 7; ctx.stroke();
  };
  onda(250 * k + seg.topo * 0.5, 40 * k + seg.topo * 0.5, 110 * k, 70 * k, true);
  onda(H - 80 * k - seg.base * 0.6, H - 50 * k - seg.base * 0.6, 60 * k, 70 * k, false);

  // blocos (medidos numa escala s e reduzidos até caber)
  const larg = W - 2 * 70;
  const slogan = String(marca.slogan || o.rod || '').trim();
  const sub = String(o.subtitulo || '').trim();
  const destaque = String(o.destaque || '').trim();
  const botao = String(o.botao || '').trim();
  const titulo = o.titulo.length <= 70 ? o.titulo.toUpperCase() : o.titulo;
  function blocos(s) {
    const B = [];
    if (logo) {
      const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight;
      const e = Math.min((quad ? 150 : 210) * s / lh, 360 * s / lw), w = lw * e, hh = lh * e;
      B.push({ h: hh, d: y => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8; ctx.drawImage(logo, cx - w / 2, y, w, hh); ctx.restore(); } });
    } else if (marca.sigla || marca.nome) {
      B.push({ h: 60 * s, d: y => { ctx.fillStyle = '#fff'; ctx.font = fonte(800, 52 * s, FONTES.titulo); ctx.textAlign = 'center'; ctx.fillText(String(marca.sigla || marca.nome).toUpperCase(), cx, y + 50 * s); } });
    }
    if (o.chapeu) B.push({ h: 40 * s, d: y => linhaEspacada(o.chapeu.toUpperCase(), y + 31 * s, 30 * s, 8 * s, 90 * s, '#ffffff', ouro, 700, false) });
    if (destaque) {
      const D = ajustaC(ctx, destaque, larg, { peso: 800, fam: FONTES.titulo, max: 230 * s, min: 60 * s, maxL: 1, ital: true });
      B.push({ h: D.t * 0.95, d: y => {
        const g = ctx.createLinearGradient(0, y, 0, y + D.t); g.addColorStop(0, '#fffbe6'); g.addColorStop(0.38, ouroC); g.addColorStop(0.62, ouro); g.addColorStop(1, ouroE);
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 6;
        ctx.fillStyle = g; ctx.font = fonte(800, D.t, FONTES.titulo, true); ctx.textAlign = 'center'; ctx.fillText(D.l[0], cx, y + D.t * 0.8); ctx.restore();
      } });
    }
    const blocoImg = () => {
      if (!imagem) return;
      const ret = o.moldura === 'retrato';
      const fw = ret ? 400 * s : larg * Math.min(1, s * 1.05), fh = ret ? 440 * s : (quad ? 330 : 420) * s;
      B.push({ h: fh + 12, d: y => {
        const x = cx - fw / 2;
        ctx.fillStyle = gOuro; arred(ctx, x - 6, y, fw + 12, fh + 12, 22 * s); ctx.fill();
        ctx.save(); arred(ctx, x, y + 6, fw, fh, 18 * s); ctx.clip(); cobre(ctx, imagem, x, y + 6, fw, fh, ajuste); ctx.restore();
      } });
    };
    if (o.moldura === 'retrato') blocoImg();
    const T = ajustaC(ctx, titulo, larg, { peso: 800, fam: FONTES.titulo, max: (destaque ? 80 : 92) * s, min: 40 * s, maxL: 4 });
    const lhT = T.t * 1.08;
    B.push({ h: T.l.length * lhT, d: y => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4; ctx.fillStyle = '#fff'; ctx.font = fonte(800, T.t, FONTES.titulo); ctx.textAlign = 'center'; T.l.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.82) * lhT)); ctx.restore(); } });
    if (destaque || o.chapeu) B.push({ h: 8 * s, d: y => { const g = ctx.createLinearGradient(cx - 260 * s, 0, cx + 260 * s, 0); g.addColorStop(0, rgba(ouro, 0)); g.addColorStop(0.3, ouro); g.addColorStop(0.7, claro); g.addColorStop(1, rgba(claro, 0)); ctx.fillStyle = g; ctx.fillRect(cx - 260 * s, y + 1, 520 * s, 6 * s); } });
    if (o.moldura !== 'retrato') blocoImg();
    if (parceiro) {
      const pw = parceiro.width || parceiro.naturalWidth, ph = parceiro.height || parceiro.naturalHeight;
      const e = Math.min(70 * s / ph, 380 * s / pw), w = pw * e, hh = ph * e, pad = 24 * s;
      B.push({ h: hh + 2 * pad, d: y => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10; ctx.fillStyle = '#fff'; arred(ctx, cx - w / 2 - 50 * s, y, w + 100 * s, hh + 2 * pad, (hh + 2 * pad) / 2); ctx.fill(); ctx.restore(); ctx.drawImage(parceiro, cx - w / 2, y + pad, w, hh); } });
    }
    if (sub) {
      ctx.font = fonte(500, 28 * s, FONTES.texto); const ls = quebra(ctx, sub, 880 * s).slice(0, 3), lh = 38 * s;
      B.push({ h: ls.length * lh, d: y => { ctx.fillStyle = '#fff'; ctx.font = fonte(500, 28 * s, FONTES.texto); ctx.textAlign = 'center'; ls.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.78) * lh)); } });
    }
    if (botao) {
      ctx.font = fonte(800, 31 * s, FONTES.titulo); const lb = quebra(ctx, botao.toUpperCase(), 620 * s).slice(0, 2);
      const bw = Math.max(...lb.map(l => ctx.measureText(l).width)) + 150 * s, lh = 37 * s, bh = lb.length * lh + 40 * s;
      B.push({ h: bh, d: y => {
        const g = ctx.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, '#fff8d6'); g.addColorStop(0.4, ouro); g.addColorStop(1, ouroE);
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10; ctx.fillStyle = g; arred(ctx, cx - bw / 2, y, bw, bh, bh / 2); ctx.fill(); ctx.restore();
        const xs = cx - bw / 2 + 44 * s; ctx.strokeStyle = tinta; ctx.lineWidth = 6 * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(xs, y + bh / 2 - 13 * s); ctx.lineTo(xs + 13 * s, y + bh / 2); ctx.lineTo(xs, y + bh / 2 + 13 * s); ctx.stroke();
        ctx.fillStyle = tinta; ctx.fillRect(xs + 32 * s, y + 18 * s, 3 * s, bh - 36 * s);
        ctx.font = fonte(800, 31 * s, FONTES.titulo); ctx.textAlign = 'center';
        lb.forEach((l, i) => ctx.fillText(l, cx + 40 * s, y + 20 * s + (i + 0.8) * lh));
      } });
    }
    if (slogan) B.push({ h: 40 * s, d: y => linhaEspacada(slogan.toUpperCase(), y + 30 * s, 30 * s, 1 * s, 110 * s, '#ffffff', ouro, 800, true) });
    return B;
  }
  function linhaEspacada(t, y, tam, esp, lin, cor, corL, peso, ital) {
    ctx.font = fonte(peso, tam, FONTES.titulo, ital); ctx.textAlign = 'left';
    const chars = [...t], w = chars.reduce((a, c) => a + ctx.measureText(c).width, 0) + esp * (chars.length - 1);
    const lw = Math.min(lin, (W - 80 - w) / 2 - 20);
    let x = cx - w / 2; ctx.fillStyle = cor; for (const c of chars) { ctx.fillText(c, x, y); x += ctx.measureText(c).width + esp; }
    if (lw > 10) {
      const g1 = ctx.createLinearGradient(cx - w / 2 - 18 - lw, 0, cx - w / 2 - 18, 0); g1.addColorStop(0, rgba(corL, 0)); g1.addColorStop(1, corL);
      ctx.fillStyle = g1; ctx.fillRect(cx - w / 2 - 18 - lw, y - tam * 0.36, lw, 3);
      const g2 = ctx.createLinearGradient(cx + w / 2 + 18, 0, cx + w / 2 + 18 + lw, 0); g2.addColorStop(0, corL); g2.addColorStop(1, rgba(corL, 0));
      ctx.fillStyle = g2; ctx.fillRect(cx + w / 2 + 18, y - tam * 0.36, lw, 3);
    }
  }
  const ini = 46 * k + seg.topo, fim = H - 100 * k - seg.base;
  let s = seg.topo ? 1.25 : 1, B = blocos(s), gap = 30;
  const total = (B, g) => B.reduce((a, b) => a + b.h, 0) + g * (B.length - 1);
  while (total(B, gap * s) > fim - ini && s > 0.5) { s -= 0.04; B = blocos(s); }
  const sobra = fim - ini - total(B, gap * s);
  const g = gap * s + Math.min(sobra / Math.max(1, B.length - 1), 46 * k);
  let y = ini + Math.max(0, (fim - ini - (total(B, 0) + g * (B.length - 1))) / 2);
  if (logo) y = ini; // brasão sempre no topo, como no feed da marca
  if (logo && B.length > 1) {
    const resto = fim - ini - total(B, 0);
    const gg = Math.min(resto / (B.length - 1), 60 * k);
    const sobraFinal = resto - gg * (B.length - 1);
    B[0].d(ini); y = ini + B[0].h + gg + sobraFinal / 2;
    for (const b of B.slice(1)) { b.d(y); y += b.h + gg; }
    return;
  }
  for (const b of B) { b.d(y); y += b.h + g; }
}
function arred(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function ajustaC(c, texto, larg, { peso, fam, max, min, maxL, ital }) {
  let t = max, l;
  for (; t >= min; t -= 2) { c.font = fonte(peso, t, fam, ital); l = quebra(c, texto, larg); if (l.length <= maxL && l.every(x => c.measureText(x).width <= larg)) break; }
  return { t: Math.max(t, min), l: l.slice(0, maxL) };
}

// ---------- nota oficial / nota de repúdio / esclarecimento ----------
// Estilo de comunicado formal: fundo sóbrio na cor da marca, moldura fina, logo no topo, título grande,
// o TEXTO COMPLETO da nota (é o que as pessoas leem e compartilham) e a assinatura com local e data.
function desenhaNota(ctx, o) {
  const { W, H, c1, c2, marca = {}, logo, seg = { topo: 0, base: 0 } } = o;
  const cx = W / 2, story = !!seg.topo;
  const ouro = luz(c2) < 0.06 ? '#d9c690' : c2;
  const fundo1 = mistura(c1, '#000000', 0.62), fundo2 = mistura(c1, '#000000', 0.86);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, fundo1); g.addColorStop(1, fundo2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rg = ctx.createRadialGradient(cx, H * 0.2, 20, cx, H * 0.3, W);
  rg.addColorStop(0, 'rgba(255,255,255,.07)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  // moldura dupla fina
  const mg = 36;
  ctx.strokeStyle = rgba(ouro, 0.5); ctx.lineWidth = 2; ctx.strokeRect(mg, mg, W - 2 * mg, H - 2 * mg);
  ctx.lineWidth = 1; ctx.strokeRect(mg + 10, mg + 10, W - 2 * mg - 20, H - 2 * mg - 20);

  const ini = seg.topo + (story ? 10 : 78), fim = H - seg.base - (story ? 10 : 70);
  const larg = W - 2 * 104;
  const tituloTxt = String(o.titulo || 'Nota oficial').toUpperCase();
  const chapeu = String(o.chapeu || '').trim();
  const slogan = String(marca.slogan || '').trim();
  let corpo = String(o.corpo || o.subtitulo || '').replace(/(^|\n)\s*#\S+(\s+#\S+)*\s*$/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (slogan && corpo.toLowerCase().endsWith(slogan.toLowerCase())) corpo = corpo.slice(0, -slogan.length).trim();
  const assinatura = String(o.assinatura || ('Diretoria da ' + (marca.sigla || marca.nome || ''))).trim();
  const local = String(o.local_data || '').trim();

  function blocos(s) {
    const B = [];
    if (logo) {
      const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight;
      const e = Math.min(150 * s / lh, 320 * s / lw), w = lw * e, hh = lh * e;
      B.push({ h: hh, d: y => ctx.drawImage(logo, cx - w / 2, y, w, hh) });
    } else if (marca.sigla || marca.nome) {
      B.push({ h: 50 * s, d: y => { ctx.fillStyle = '#fff'; ctx.font = fonte(800, 44 * s, FONTES.titulo); ctx.textAlign = 'center'; ctx.fillText(String(marca.sigla || marca.nome).toUpperCase(), cx, y + 42 * s); } });
    }
    if (chapeu && chapeu.toUpperCase() !== tituloTxt) B.push({ h: 30 * s, d: y => { ctx.fillStyle = ouro; ctx.font = fonte(700, 24 * s, FONTES.titulo); ctx.textAlign = 'center'; espacoC(chapeu.toUpperCase(), cx, y + 24 * s, 6 * s); } });
    const T = ajustaC(ctx, tituloTxt, larg, { peso: 800, fam: FONTES.titulo, max: 86 * s, min: 40 * s, maxL: 2 });
    const lhT = T.t * 1.06;
    B.push({ h: T.l.length * lhT, d: y => { ctx.fillStyle = '#fff'; ctx.font = fonte(800, T.t, FONTES.titulo); ctx.textAlign = 'center'; T.l.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.82) * lhT)); } });
    B.push({ h: 8 * s, d: y => { const gg = ctx.createLinearGradient(cx - 200 * s, 0, cx + 200 * s, 0); gg.addColorStop(0, rgba(ouro, 0)); gg.addColorStop(0.5, ouro); gg.addColorStop(1, rgba(ouro, 0)); ctx.fillStyle = gg; ctx.fillRect(cx - 200 * s, y + 2, 400 * s, 4 * s); } });
    return B;
  }
  // texto: maior letra que cabe no espaço que sobra
  function corpoEm(alt) {
    let t = story ? 40 : 36, L;
    for (; t >= 21; t -= 1) {
      ctx.font = fonte(400, t, FONTES.texto);
      L = []; for (const par of corpo.split(/\n\s*\n/)) { if (L.length) L.push(''); L.push(...quebra(ctx, par.replace(/\n/g, ' '), larg)); }
      if (L.length * t * 1.42 <= alt) break;
    }
    let lh = t * 1.42;
    if (L.length * lh > alt) { const n = Math.max(1, Math.floor(alt / lh)); L = L.slice(0, n); L[n - 1] = L[n - 1].replace(/\s*\S*$/, '') + '…'; }
    return { t, L, lh, h: L.length * lh };
  }
  const assH = 40 + (local ? 40 : 0) + (slogan ? 56 : 0);
  let s = 1, B = blocos(s), gap = 26;
  const soma = B => B.reduce((a, b) => a + b.h, 0) + gap * B.length;
  let alt = fim - ini - soma(B) - assH - 30;
  if (alt < (fim - ini) * 0.45) { s = 0.78; B = blocos(s); alt = fim - ini - soma(B) - assH - 30; }
  const C = corpo ? corpoEm(alt) : { h: 0, L: [] };
  const total = soma(B) + C.h + 30 + assH;
  let y = ini + Math.max(0, (fim - ini - total) / 2);
  for (const b of B) { b.d(y); y += b.h + gap; }
  if (C.L.length) {
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = fonte(400, C.t, FONTES.texto); ctx.textAlign = 'left';
    C.L.forEach((l, i) => { if (l) justifica(l, 104, y + (i + 0.78) * C.lh, larg, i === C.L.length - 1 || !C.L[i + 1]); });
    y += C.h;
  }
  y += 30;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff'; ctx.font = fonte(700, 28, FONTES.titulo); ctx.fillText(assinatura, cx, y + 28);
  if (local) { ctx.fillStyle = rgba(ouro, 0.95); ctx.font = fonte(500, 24, FONTES.texto); ctx.fillText(local, cx, y + 68); }
  if (slogan) { ctx.fillStyle = ouro; ctx.font = fonte(800, 24, FONTES.titulo, true); espacoC(slogan.toUpperCase(), cx, y + (local ? 124 : 84), 2); }

  function justifica(l, x, yy, w, ultima) {
    const p = l.split(' ');
    if (ultima || p.length < 2) { ctx.fillText(l, x, yy); return; }
    const livre = w - p.reduce((a, q) => a + ctx.measureText(q).width, 0), esp = livre / (p.length - 1);
    if (esp > ctx.measureText(' ').width * 8) { ctx.fillText(l, x, yy); return; }
    let xx = x; for (const q of p) { ctx.fillText(q, xx, yy); xx += ctx.measureText(q).width + esp; }
  }
  function espacoC(t, x, yy, esp) {
    const c = [...t], w = c.reduce((a, q) => a + ctx.measureText(q).width, 0) + esp * (c.length - 1);
    let xx = x - w / 2; ctx.textAlign = 'left'; for (const q of c) { ctx.fillText(q, xx, yy); xx += ctx.measureText(q).width + esp; } ctx.textAlign = 'center';
  }
}
