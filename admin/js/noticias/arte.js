// Arte do post de notícia para o feed do Instagram (canvas).
// Formatos: feed 4:5 (1080×1350, o que mais aparece no feed), quadrado 1:1 (1080×1080) e
// story/reels 9:16 (1080×1920, com margem segura: o Instagram cobre ~250 px em cima e ~340 px embaixo).
// Modelos: padrão da marca, foto inteira com título embaixo, foto com faixa, só texto e nota oficial (texto completo na arte).
import { mistura, luz, FONTES } from '../pesar/arte.js';
import { cobre } from './encaixe.js';
import { travado, aplicaPadrao, desenhaAssinatura, topoFaixa, BASE_STORY, precisaPlaca, transparencia, alfaFaixa, comFumaca } from './padrao-fixo.js';
export { cobre };
import { MODELOS_AGENCIA, desenhaAgencia } from './agencia.js';
export { MODELOS_AGENCIA, conferePadrao, palavras, LIMITE_PALAVRAS, LIMITE_TITULO } from './agencia.js';

export const FORMATOS_N = { feed: { w: 1080, h: 1350, r: 'Feed 4:5' }, quadrado: { w: 1080, h: 1080, r: 'Quadrado 1:1' }, story: { w: 1080, h: 1920, r: 'Story / Reels 9:16' } };
// Lugar do logo e variações de visual do padrão da marca (para os posts não ficarem todos iguais)
export const POSICOES_LOGO = [{ v: 'topo', r: 'No topo, centralizado' }, { v: 'esquerda', r: 'Canto de cima, à esquerda' }, { v: 'direita', r: 'Canto de cima, à direita' }, { v: 'rodape', r: 'Embaixo, centralizado' }];
export const VARIACOES = [{ v: 'ondas', r: 'Ondas' }, { v: 'diagonal', r: 'Faixa diagonal' }, { v: 'moldura', r: 'Moldura fina' }, { v: 'arco', r: 'Arco de luz' }, { v: 'lateral', r: 'Barra lateral' }, { v: 'cantos', r: 'Cantos dourados' }, { v: 'circulos', r: 'Círculos suaves' }, { v: 'pontos', r: 'Textura de pontos' }, { v: 'holofote', r: 'Holofote' }, { v: 'limpo', r: 'Limpo' }];
// Variação "automática": muda conforme o texto, para cada post sair diferente do anterior
// Cada cliente tem sua personalidade: marca.visuais (ex.: "arco, ondas, limpo") limita a troca automática aos visuais dele.
export function visuaisDa(marca = {}) { const l = String(marca.visuais || '').split(/[,;\s]+/).filter(v => VARIACOES.some(x => x.v === v)); return l.length ? l : VARIACOES.map(v => v.v); }
export function variacaoPara(chave, marca) { let n = 0; for (const c of String(chave || '')) n = (n * 31 + c.charCodeAt(0)) >>> 0; const l = visuaisDa(marca); return l[n % l.length]; }
// Logo sem fundo (PNG transparente): só ganha a caixinha branca quando é escuro e vai sobre fundo escuro,
// ou quando a marca pede ("branco"). "nenhum" nunca põe caixa.
const _escuro = new WeakMap();
function logoEscuroImg(img) {
  if (!img) return false; if (_escuro.has(img)) return _escuro.get(img);
  let r = false;
  try {
    const C = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(48, 48) : (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: 48, height: 48 }) : null);
    if (C) { const x = C.getContext('2d'); x.drawImage(img, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; let soma = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { soma += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
      r = n > 0 && soma / n < 110; }
  } catch { }
  _escuro.set(img, r); return r;
}
export { travado } from './padrao-fixo.js';
export const precisaCaixa = (marca = {}, logo) => marca.logo_fundo === 'branco' || (marca.logo_fundo !== 'nenhum' && (marca.logo_escuro || logoEscuroImg(logo)));
// Área que o Instagram cobre no story/reels (nome do perfil em cima; legenda, curtir e responder embaixo)
const SEGURO = { story: { topo: 250, base: 340 } };
// Camadas ajustáveis na prévia: opts.camadas = { chave: { dx, dy, esc } } (px da arte e escala).
// Cada modelo desenha a camada no lugar padrão e ela é deslocada/aumentada por cima; canvas._camadas guarda onde ficou (para pegar com o mouse).
export const NOMES_CAMADA = { logo: 'Logo', sigla: 'Nome', chapeu: 'Chamada', destaque: 'Destaque', imagem: 'Foto', titulo: 'Título', linha: 'Filete', parceiro: 'Selo do parceiro', texto: 'Texto', botao: 'Botão', slogan: 'Assinatura', rodape: 'Rodapé' };
function camada(ctx, o, k, r, fn) {
  const a = (o.camadas || {})[k] || {}, e = Math.max(0.3, Math.min(3, Number(a.esc) || 1)), dx = Number(a.dx) || 0, dy = Number(a.dy) || 0;
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  ctx.save(); ctx.translate(cx + dx, cy + dy); ctx.scale(e, e); ctx.translate(-cx, -cy); fn(); ctx.restore();
  if (o._reg) o._reg.push({ k, x: cx + dx - r.w * e / 2, y: cy + dy - r.h * e / 2, w: r.w * e, h: r.h * e });
}
// força do véu sobre a foto (escurece 0 a 0.95; padrão 0.72) como fator para os degradês fixos dos modelos
const veu = o => o.escurece == null || o.escurece === '' ? 1 : Math.max(0, Math.min(1.35, Number(o.escurece) / 0.72));
// Padrão de agência primeiro (agencia.js); os antigos ficam como "clássicos" para não perder o que já foi feito
export const MODELOS = [
  ...MODELOS_AGENCIA,
  { v: 'plataforma', r: 'Informativo da plataforma (tela no celular)', foto: false },
  { v: 'editorial', r: 'Clássico: editorial', foto: false, classico: true },
  { v: 'marca', r: 'Clássico: padrão da marca', foto: false, classico: true },
  { v: 'foto', r: 'Clássico: foto inteira + título', foto: true, classico: true },
  { v: 'faixa', r: 'Clássico: foto + faixa', foto: true, classico: true },
  { v: 'texto', r: 'Clássico: só texto', foto: false, classico: true },
  { v: 'nota', r: 'Clássico: nota com texto completo', foto: false, classico: true },
];
// modelo de agência certo quando não há foto
export function modeloSemFoto(modelo) { return ['tela-cheia', 'recorte', 'colagem'].includes(modelo) ? 'tipografico' : modelo; }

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
function pilula(ctx, texto, x, y, cor, tam) {
  ctx.font = fonte(800, tam, FONTES.titulo);
  const t = texto.toUpperCase(), pad = tam * 0.8, w = ctx.measureText(t).width + pad * 2 + tam * 0.1 * t.length, hh = tam * 2;
  ctx.fillStyle = cor; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, hh, hh / 2) : ctx.rect(x, y, w, hh); ctx.fill();
  ctx.fillStyle = luz(cor) > 0.45 ? '#0a1420' : '#ffffff'; ctx.textAlign = 'left';
  let cx = x + pad; for (const c of t) { ctx.fillText(c, cx, y + hh * 0.68); cx += ctx.measureText(c).width + tam * 0.1; }
  return hh;
}
function logoEm(ctx, logo, marca, x, y, maxW, maxH, fundoClaro, o) {
  if (!logo) return 0;
  const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight;
  const e = Math.min(maxH / lh, maxW / lw), w = lw * e, hh = lh * e;
  if (o) { camada(ctx, o, 'logo', { x, y, w, h: hh }, () => logoEm(ctx, logo, marca, x, y, maxW, maxH, fundoClaro)); return hh; }
  if (marca.logo_fundo === 'branco' || (marca.logo_fundo !== 'nenhum' && marca.logo_escuro && !fundoClaro)) {
    const p = 14; ctx.fillStyle = '#ffffff'; ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x - p, y - p, w + 2 * p, hh + 2 * p, 16) : ctx.rect(x - p, y - p, w + 2 * p, hh + 2 * p); ctx.fill();
  }
  ctx.drawImage(logo, x, y, w, hh);
  return hh;
}

// opts: { canvas, formato, modelo, titulo, chapeu, subtitulo, marca, logo, imagem, ajuste }
export function desenhaNoticia(opts) {
  // padrão fixo do cliente: só texto e foto mudam (padrao-fixo.js). opts.fixo === false mantém a arte antiga como foi aprovada
  const fixo = opts.fixo !== false && travado(opts.marca);
  if (fixo) opts = aplicaPadrao(opts); else opts = { ...opts, fixo: false };
  // logo arrastado na prévia (logoLivre {x, y, esc} em fração da arte): os modelos desenham sem logo e ele entra por cima
  const livre = opts.logoLivre && opts.logo ? opts.logoLivre : null;
  if (livre) opts = { ...opts, logo: null, _logo: opts.logo };
  const { canvas, marca = {}, logo = null, imagem = null, ajuste = {} } = opts;
  const F = FORMATOS_N[opts.formato] || FORMATOS_N.feed;
  let modelo = opts.modelo || 'tipografico';
  if (!imagem && (modelo === 'foto' || modelo === 'faixa')) modelo = 'texto';
  if (!imagem) modelo = modeloSemFoto(modelo);
  // sem botão falso dentro da arte: a chamada para ação vai só na legenda
  if (modelo !== 'plataforma') opts = { ...opts, botao: '' };
  // escala: 1 = 1080 px de largura (padrão do Instagram); 2 = 2160 px (alta / 4K no story). Tudo é desenhado em vetor, então fica nítido.
  const esc = Math.max(1, Math.min(3, Number(opts.escala) || 1));
  canvas.width = F.w * esc; canvas.height = F.h * esc;
  const ctx = canvas.getContext('2d');
  if (esc !== 1) { ctx.setTransform(esc, 0, 0, esc, 0, 0); ctx.imageSmoothingQuality = 'high'; }
  // guarda onde o modelo desenhou o logo (para a prévia saber onde dá para "pegar" e arrastar)
  canvas._logoRectTodo = null;
  canvas._camadas = []; opts = { ...opts, _reg: canvas._camadas };
  const dI = ctx.drawImage;
  if (logo && !livre) ctx.drawImage = function (img, ...r) { if (img === logo && r.length >= 4) { const t = ctx.getTransform(); canvas._logoRectTodo = { x: t.a * r[r.length - 4] + t.e, y: t.d * r[r.length - 3] + t.f, w: t.a * r[r.length - 2], h: t.d * r[r.length - 1] }; } return dI.apply(ctx, [img, ...r]); };
  const W = F.w, M = 72, larg = W - 2 * M, quad = F.h === F.w;
  const seg = { ...(SEGURO[opts.formato] || { topo: 0, base: 0 }) }; if (fixo && seg.base) seg.base = BASE_STORY;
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

  if (fixo && logo) precisaPlaca(ctx, marca, logo); // mede uma vez, antes de desenhar
  if (MODELOS_AGENCIA.some(m => m.v === modelo)) {
    desenhaAgencia(ctx, modelo, { ...opts, W, H: HT, seg }, { camada, precisaCaixa });
  } else if (modelo === 'marca') {
    desenhaMarca(ctx, { ...opts, W, H: HT, c1, c2, titulo, chapeu, rod, seg });
  } else if (modelo === 'editorial') {
    desenhaEditorial(ctx, { ...opts, W, H: HT, c1, c2, titulo, chapeu, rod, seg });
  } else if (modelo === 'plataforma') {
    // no padrão fixo o informativo ocupa a área acima da assinatura, e o logo só aparece na assinatura
    desenhaPlataforma(ctx, { ...opts, W, H: fixo ? topoFaixa(HT, seg.base) : HT, c1, c2, titulo, chapeu, rod, seg: fixo ? { topo: seg.topo, base: 0 } : seg, ...(fixo ? { logo: null, _logo: true } : {}) });
  } else if (modelo === 'nota') {
    desenhaNota(ctx, { ...opts, W, H: HT, c1, c2, titulo, chapeu, rod, seg });
  } else if (modelo === 'foto') {
    cobre(ctx, imagem, 0, 0, W, HT, ajuste);
    const g = ctx.createLinearGradient(0, H * 0.28, 0, H);
    const v = veu(opts), al = a => Math.min(1, a * v);
    g.addColorStop(0, rgba(maisEscuro, 0)); g.addColorStop(0.45, rgba(maisEscuro, al(0.72))); g.addColorStop(1, rgba(maisEscuro, al(0.96)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HT);
    const gt = ctx.createLinearGradient(0, 0, 0, T0 + 220); gt.addColorStop(0, `rgba(0,0,0,${al(0.35)})`); gt.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gt; ctx.fillRect(0, 0, W, T0 + 220);
    logoEm(ctx, logo, marca, M, T0 + 64, 260, 96, false, opts);
    const T = ajusta(ctx, titulo, larg, { peso: 800, fam: FONTES.titulo, max: quad ? 78 : 86, min: 44, maxL: quad ? 4 : 5 });
    const lh = T.t * 1.1, base = H - 130;
    let y = base - T.l.length * lh;
    if (chapeu) camada(ctx, opts, 'chapeu', { x: M, y: y - 78, w: larg * 0.6, h: 48 }, () => pilula(ctx, chapeu, M, y - 78, destaque, 24));
    camada(ctx, opts, 'titulo', { x: M, y, w: larg, h: T.l.length * lh }, () => {
    ctx.fillStyle = '#ffffff'; ctx.font = fonte(800, T.t, FONTES.titulo);
    T.l.forEach((l, i) => ctx.fillText(l, M, y + (i + 0.82) * lh)); });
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
    const hl = logoEm(ctx, logo, marca, M, T0 + 72, 280, 100, false, opts);
    if (!logo && !opts._logo && (marca.sigla || marca.nome)) { ctx.fillStyle = '#ffffff'; ctx.font = fonte(800, 34, FONTES.titulo); ctx.fillText(String(marca.sigla || marca.nome).toUpperCase(), M, T0 + 110); }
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
    if (chapeu) { const yc = y; camada(ctx, opts, 'chapeu', { x: M, y: yc, w: larg * 0.6, h: 48 }, () => pilula(ctx, chapeu, M, yc, destaque, 24)); y += 80; }
    { const yt = y; camada(ctx, opts, 'titulo', { x: M, y: yt, w: larg, h: T.l.length * lh }, () => {
    ctx.fillStyle = '#ffffff'; ctx.font = fonte(800, T.t, FONTES.titulo);
    T.l.forEach((l, i) => ctx.fillText(l, M, yt + (i + 0.82) * lh)); }); }
    y += T.l.length * lh + 40;
    if (ls.length) { const yx = y; camada(ctx, opts, 'texto', { x: M, y: yx, w: larg, h: ls.length * lhS }, () => { ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = fonte(400, 36, FONTES.texto); ls.forEach((l, i) => ctx.fillText(l, M, yx + (i + 0.78) * lhS)); }); }
    rodape('rgba(255,255,255,.78)');
  }
  if (fixo) desenhaAssinatura(ctx, { W, H: HT, base: seg.base, marca, logo, parceiro: opts.parceiro, lugar: opts.logoLugar, alfa: comFumaca(modelo, !!imagem) ? alfaFaixa(transparencia(opts.transp_logo, marca, 'transp_logo')) : 1 });
  if (livre) {
    const lg = opts._logo, lw = lg.width || lg.naturalWidth, lh = lg.height || lg.naturalHeight;
    const w = Math.max(60, Math.min(W * 0.9, W * (Number(livre.esc) || 0.25))), hh = w * lh / lw;
    const x = Math.max(0, Math.min(W - w, W * livre.x - w / 2)), y = Math.max(0, Math.min(HT - hh, HT * livre.y - hh / 2));
    if (precisaCaixa(marca, lg)) { const p = Math.max(10, hh * 0.14); ctx.fillStyle = '#fff'; arred(ctx, x - p, y - p, w + 2 * p, hh + 2 * p, 14); ctx.fill(); }
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; ctx.drawImage(lg, x, y, w, hh); ctx.restore();
    canvas._logoRect = { x, y, w, h: hh };
  } else canvas._logoRect = null;
  if (ctx.drawImage !== dI) delete ctx.drawImage;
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
  // imagem de fundo (foto do local, produto, evento...) coberta pela cor da marca para o texto continuar legível
  if (o.fundo) {
    cobre(ctx, o.fundo, 0, 0, W, H, o.ajusteFundo || {});
    const gf = ctx.createLinearGradient(0, 0, 0, H);
    const forca = Math.min(0.95, Math.max(0, Number(o.escurece ?? 0.72)));
    gf.addColorStop(0, rgba(fundo, forca)); gf.addColorStop(0.5, rgba(c1, forca * 0.82)); gf.addColorStop(1, rgba(fundo, Math.min(0.97, forca + 0.15)));
    ctx.fillStyle = gf; ctx.fillRect(0, 0, W, H);
  }
  const variacao = o.variacao && o.variacao !== 'auto' ? o.variacao : (o.variacao === 'auto' ? variacaoPara(o.titulo, marca) : visuaisDa(marca)[0]);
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
  if (variacao === 'ondas') {
    onda(250 * k + seg.topo * 0.5, 40 * k + seg.topo * 0.5, 110 * k, 70 * k, true);
    onda(H - 80 * k - seg.base * 0.6, H - 50 * k - seg.base * 0.6, 60 * k, 70 * k, false);
  } else if (variacao === 'diagonal') {
    ctx.save(); ctx.beginPath(); ctx.moveTo(W * 0.55, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H * 0.42); ctx.closePath(); ctx.fillStyle = rgba(fundo, 0.5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, H * 0.7); ctx.lineTo(0, H); ctx.lineTo(W * 0.5, H); ctx.closePath(); ctx.fillStyle = rgba(fundo, 0.6); ctx.fill();
    ctx.strokeStyle = gOuro; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(W * 0.55, 0); ctx.lineTo(W, H * 0.42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, H * 0.7); ctx.lineTo(W * 0.5, H); ctx.stroke(); ctx.restore();
  } else if (variacao === 'moldura') {
    ctx.strokeStyle = gOuro; ctx.lineWidth = 5; ctx.strokeRect(34, 34 + seg.topo * 0.6, W - 68, H - 68 - (seg.topo + seg.base) * 0.6);
    ctx.lineWidth = 1.5; ctx.strokeRect(50, 50 + seg.topo * 0.6, W - 100, H - 100 - (seg.topo + seg.base) * 0.6);
  } else if (variacao === 'arco') {
    ctx.save(); ctx.strokeStyle = gOuro; ctx.lineWidth = 6; ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(cx, H * 0.5, W * 0.62, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.globalAlpha = 0.35; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, H * 0.5, W * 0.68, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, H * 0.5, W * 0.62, Math.PI * 0.08, Math.PI * 0.92); ctx.stroke(); ctx.restore();
  } else if (variacao === 'lateral') {
    const gl = ctx.createLinearGradient(0, 0, 0, H); gl.addColorStop(0, ouroC); gl.addColorStop(1, ouroE);
    ctx.fillStyle = gl; ctx.fillRect(0, 0, 22, H); ctx.fillStyle = rgba(fundo, 0.45); ctx.fillRect(22, 0, 10, H);
    ctx.fillStyle = gl; ctx.fillRect(W - 140, H - 18 - seg.base, 140, 6);
  } else if (variacao === 'cantos') {
    // cantoneiras finas nos 4 cantos (sóbrio, bom para nota e institucional)
    const m = 44, t = 150 * k, y0 = m + seg.topo * 0.6, y1 = H - m - seg.base * 0.6;
    ctx.save(); ctx.strokeStyle = gOuro; ctx.lineWidth = 5; ctx.lineCap = 'square';
    for (const [x, y, dx, dy] of [[m, y0, 1, 1], [W - m, y0, -1, 1], [m, y1, 1, -1], [W - m, y1, -1, -1]]) { ctx.beginPath(); ctx.moveTo(x, y + dy * t); ctx.lineTo(x, y); ctx.lineTo(x + dx * t, y); ctx.stroke(); }
    ctx.restore();
  } else if (variacao === 'circulos') {
    // círculos concêntricos bem leves saindo do canto (moderno, imobiliária e serviços)
    ctx.save(); ctx.strokeStyle = rgba('#ffffff', 0.07); ctx.lineWidth = 2;
    const ox = W, oy = H - seg.base * 0.6;
    for (let i = 1; i <= 5; i++) { ctx.beginPath(); ctx.arc(ox, oy, i * 95 * k, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, seg.topo * 0.5, 260 * k, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = gOuro; ctx.lineWidth = 5; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(ox, oy, 330 * k, Math.PI * 1.04, Math.PI * 1.46); ctx.stroke(); ctx.restore();
  } else if (variacao === 'pontos') {
    // malha de pontos discreta no topo e embaixo (tecnologia e plataformas)
    ctx.save(); ctx.fillStyle = rgba('#ffffff', 0.09); const pass = 34;
    for (let y = 30 + seg.topo * 0.5; y < 30 + seg.topo * 0.5 + 220 * k; y += pass) for (let x = W - 330; x < W - 20; x += pass) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
    for (let y = H - seg.base * 0.6 - 200 * k; y < H - seg.base * 0.6 - 20; y += pass) for (let x = 30; x < 330; x += pass) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = gOuro; ctx.fillRect(70, H - 34 - seg.base * 0.6, 120, 5); ctx.restore();
  } else if (variacao === 'holofote') {
    // luz vinda de cima no centro (destaque de produto, conquista, convênio)
    const gh = ctx.createRadialGradient(cx, -H * 0.1, 0, cx, -H * 0.1, H * 0.85); gh.addColorStop(0, rgba('#ffffff', 0.22)); gh.addColorStop(0.45, rgba(c1, 0.12)); gh.addColorStop(1, rgba(fundo, 0));
    ctx.fillStyle = gh; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = gOuro; ctx.fillRect(cx - 80, H - 40 - seg.base * 0.6, 160, 5);
  }

  // blocos (medidos numa escala s e reduzidos até caber)
  const larg = W - 2 * 70;
  const slogan = String(marca.slogan || o.rod || '').trim();
  const sub = String(o.subtitulo || '').trim();
  const destaque = String(o.destaque || '').trim();
  const botao = String(o.botao || '').trim();
  const titulo = o.titulo.length <= 70 ? o.titulo.toUpperCase() : o.titulo;
  const posLogo = o.logoPos || marca.logo_pos || 'topo';
  const logoTopo = logo && posLogo === 'topo';
  // logo com caixa branca quando a marca pede (logos com fundo branco ou escuros)
  const pintaLogo = (x, y, w, hh) => {
    if (precisaCaixa(marca, logo)) { const p = Math.max(10, hh * 0.14); ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; ctx.fillStyle = '#fff'; arred(ctx, x - p, y - p, w + 2 * p, hh + 2 * p, 16); ctx.fill(); ctx.restore(); ctx.drawImage(logo, x, y, w, hh); return; }
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8; ctx.drawImage(logo, x, y, w, hh); ctx.restore();
  };
  let reservaTopo = 0, reservaBase = 0;
  if (logo && !logoTopo) {
    const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight;
    const e = Math.min(110 / lh, 300 / lw), w = lw * e, hh = lh * e;
    const yT = 64 + seg.topo * 0.6, xM = variacao === 'lateral' ? 80 : 70;
    if (posLogo === 'rodape') { const y0 = H - 70 * k - seg.base - hh - 10; camada(ctx, o, 'logo', { x: cx - w / 2, y: y0, w, h: hh }, () => pintaLogo(cx - w / 2, y0, w, hh)); reservaBase = hh + 40; }
    else { const x0 = posLogo === 'direita' ? W - xM - w : xM; camada(ctx, o, 'logo', { x: x0, y: yT, w, h: hh }, () => pintaLogo(x0, yT, w, hh)); reservaTopo = hh + 40; }
  }
  function blocos(s) {
    const B = [];
    if (logoTopo) {
      const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight;
      const cx2 = precisaCaixa(marca, logo), e = Math.min((quad ? 150 : 210) * s / lh, 360 * s / lw) * (cx2 ? 0.8 : 1), w = lw * e, hh = lh * e;
      const pad = cx2 ? Math.max(10, hh * 0.14) : 0;
      B.push({ k: 'logo', w: w + 2 * pad, h: hh + 2 * pad, d: y => pintaLogo(cx - w / 2, y + pad, w, hh) });
    } else if (!logo && !o._logo && (marca.sigla || marca.nome)) {
      B.push({ k: 'sigla', h: 60 * s, d: y => { ctx.fillStyle = '#fff'; ctx.font = fonte(800, 52 * s, FONTES.titulo); ctx.textAlign = 'center'; ctx.fillText(String(marca.sigla || marca.nome).toUpperCase(), cx, y + 50 * s); } });
    }
    if (o.chapeu) B.push({ k: 'chapeu', h: 40 * s, d: y => linhaEspacada(o.chapeu.toUpperCase(), y + 31 * s, 30 * s, 8 * s, 90 * s, '#ffffff', ouro, 700, false) });
    if (destaque) {
      const D = ajustaC(ctx, destaque, larg, { peso: 800, fam: FONTES.titulo, max: 230 * s, min: 60 * s, maxL: 1, ital: true });
      B.push({ k: 'destaque', h: D.t * 0.95, d: y => {
        const g = ctx.createLinearGradient(0, y, 0, y + D.t); g.addColorStop(0, '#fffbe6'); g.addColorStop(0.38, ouroC); g.addColorStop(0.62, ouro); g.addColorStop(1, ouroE);
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 6;
        ctx.fillStyle = g; ctx.font = fonte(800, D.t, FONTES.titulo, true); ctx.textAlign = 'center'; ctx.fillText(D.l[0], cx, y + D.t * 0.8); ctx.restore();
      } });
    }
    const blocoImg = () => {
      if (!imagem) return;
      const ret = o.moldura === 'retrato';
      const fw = ret ? 400 * s : larg * Math.min(1, s * 1.05), fh = ret ? 440 * s : (quad ? 330 : 420) * s;
      B.push({ k: 'imagem', w: fw + 12, h: fh + 12, d: y => {
        const x = cx - fw / 2;
        ctx.fillStyle = gOuro; arred(ctx, x - 6, y, fw + 12, fh + 12, 22 * s); ctx.fill();
        ctx.save(); arred(ctx, x, y + 6, fw, fh, 18 * s); ctx.clip(); cobre(ctx, imagem, x, y + 6, fw, fh, ajuste); ctx.restore();
      } });
    };
    if (o.moldura === 'retrato') blocoImg();
    const T = ajustaC(ctx, titulo, larg, { peso: 800, fam: FONTES.titulo, max: (destaque ? 80 : 92) * s, min: 40 * s, maxL: 4 });
    const lhT = T.t * 1.08;
    B.push({ k: 'titulo', h: T.l.length * lhT, d: y => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4; ctx.fillStyle = '#fff'; ctx.font = fonte(800, T.t, FONTES.titulo); ctx.textAlign = 'center'; T.l.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.82) * lhT)); ctx.restore(); } });
    if (destaque || o.chapeu) B.push({ k: 'linha', w: 520 * s, h: 8 * s, d: y => { const g = ctx.createLinearGradient(cx - 260 * s, 0, cx + 260 * s, 0); g.addColorStop(0, rgba(ouro, 0)); g.addColorStop(0.3, ouro); g.addColorStop(0.7, claro); g.addColorStop(1, rgba(claro, 0)); ctx.fillStyle = g; ctx.fillRect(cx - 260 * s, y + 1, 520 * s, 6 * s); } });
    if (o.moldura !== 'retrato') blocoImg();
    if (parceiro) {
      const pw = parceiro.width || parceiro.naturalWidth, ph = parceiro.height || parceiro.naturalHeight;
      const e = Math.min(70 * s / ph, 380 * s / pw), w = pw * e, hh = ph * e, pad = 24 * s;
      B.push({ k: 'parceiro', w: w + 100 * s, h: hh + 2 * pad, d: y => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10; ctx.fillStyle = '#fff'; arred(ctx, cx - w / 2 - 50 * s, y, w + 100 * s, hh + 2 * pad, (hh + 2 * pad) / 2); ctx.fill(); ctx.restore(); ctx.drawImage(parceiro, cx - w / 2, y + pad, w, hh); } });
    }
    if (sub) {
      ctx.font = fonte(500, 28 * s, FONTES.texto); const ls = quebra(ctx, sub, 880 * s).slice(0, 3), lh = 38 * s;
      B.push({ k: 'texto', h: ls.length * lh, d: y => { ctx.fillStyle = '#fff'; ctx.font = fonte(500, 28 * s, FONTES.texto); ctx.textAlign = 'center'; ls.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.78) * lh)); } });
    }
    if (botao) {
      ctx.font = fonte(800, 31 * s, FONTES.titulo); const lb = quebra(ctx, botao.toUpperCase(), 620 * s).slice(0, 2);
      const bw = Math.max(...lb.map(l => ctx.measureText(l).width)) + 150 * s, lh = 37 * s, bh = lb.length * lh + 40 * s;
      B.push({ k: 'botao', w: bw, h: bh, d: y => {
        const g = ctx.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, '#fff8d6'); g.addColorStop(0.4, ouro); g.addColorStop(1, ouroE);
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10; ctx.fillStyle = g; arred(ctx, cx - bw / 2, y, bw, bh, bh / 2); ctx.fill(); ctx.restore();
        const xs = cx - bw / 2 + 44 * s; ctx.strokeStyle = tinta; ctx.lineWidth = 6 * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(xs, y + bh / 2 - 13 * s); ctx.lineTo(xs + 13 * s, y + bh / 2); ctx.lineTo(xs, y + bh / 2 + 13 * s); ctx.stroke();
        ctx.fillStyle = tinta; ctx.fillRect(xs + 32 * s, y + 18 * s, 3 * s, bh - 36 * s);
        ctx.font = fonte(800, 31 * s, FONTES.titulo); ctx.textAlign = 'center';
        lb.forEach((l, i) => ctx.fillText(l, cx + 40 * s, y + 20 * s + (i + 0.8) * lh));
      } });
    }
    if (slogan) B.push({ k: 'slogan', h: 40 * s, d: y => linhaEspacada(slogan.toUpperCase(), y + 30 * s, 30 * s, 1 * s, 110 * s, '#ffffff', ouro, 800, true) });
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
  const poe = (b, y) => { const w = Math.min(W, b.w || larg); camada(ctx, o, b.k, { x: cx - w / 2, y, w, h: b.h }, () => b.d(y)); };
  const ini = 46 * k + seg.topo + reservaTopo, fim = H - 100 * k - seg.base - reservaBase;
  let s = seg.topo ? 1.25 : 1, B = blocos(s), gap = 30;
  const total = (B, g) => B.reduce((a, b) => a + b.h, 0) + g * (B.length - 1);
  while (total(B, gap * s) > fim - ini && s > 0.5) { s -= 0.04; B = blocos(s); }
  const sobra = fim - ini - total(B, gap * s);
  const g = gap * s + Math.min(sobra / Math.max(1, B.length - 1), 46 * k);
  let y = ini + Math.max(0, (fim - ini - (total(B, 0) + g * (B.length - 1))) / 2);
  if (logoTopo) y = ini; // brasão sempre no topo, como no feed da marca
  if (logoTopo && B.length > 1) {
    const resto = fim - ini - total(B, 0);
    const gg = Math.min(resto / (B.length - 1), 60 * k);
    const sobraFinal = resto - gg * (B.length - 1);
    poe(B[0], ini); y = ini + B[0].h + gg + sobraFinal / 2;
    for (const b of B.slice(1)) { poe(b, y); y += b.h + gg; }
    return;
  }
  for (const b of B) { poe(b, y); y += b.h + g; }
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
  if (o.fundo) { cobre(ctx, o.fundo, 0, 0, W, H, o.ajusteFundo || {}); ctx.fillStyle = rgba(fundo2, 0.86); ctx.fillRect(0, 0, W, H); }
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
      const br = precisaCaixa(marca, logo), e = Math.min(150 * s / lh, 320 * s / lw) * (br ? 0.75 : 1), w = lw * e, hh = lh * e, p = br ? 14 : 0;
      B.push({ h: hh + 2 * p, d: y => { if (br) { ctx.fillStyle = '#fff'; arred(ctx, cx - w / 2 - p, y, w + 2 * p, hh + 2 * p, 14); ctx.fill(); } ctx.drawImage(logo, cx - w / 2, y + p, w, hh); } });
    } else if (!o._logo && (marca.sigla || marca.nome)) {
      B.push({ h: 50 * s, d: y => { ctx.fillStyle = '#fff'; ctx.font = fonte(800, 44 * s, FONTES.titulo); ctx.textAlign = 'center'; ctx.fillText(String(marca.sigla || marca.nome).toUpperCase(), cx, y + 42 * s); } });
    }
    if (chapeu && chapeu.toUpperCase() !== tituloTxt) B.push({ h: 30 * s, d: y => { ctx.fillStyle = ouro; ctx.font = fonte(700, 24 * s, FONTES.titulo); ctx.textAlign = 'center'; espacoC(chapeu.toUpperCase(), cx, y + 24 * s, 6 * s); } });
    // título em duas cores e letra condensada, como nas notas da ASPRA-MS: "NOTA" branco, o resto na cor de destaque
    const [p1, ...pr] = tituloTxt.split(' '), p2 = pr.join(' ');
    const fc = FONTES.condensada || FONTES.titulo;
    let t1 = 150 * s; ctx.font = fonte(700, t1, fc); while (ctx.measureText(p1).width > larg && t1 > 50) { t1 -= 4; ctx.font = fonte(700, t1, fc); }
    let t2 = p2 ? 110 * s : 0; if (p2) { ctx.font = fonte(700, t2, fc); while (ctx.measureText(p2).width > larg && t2 > 40) { t2 -= 4; ctx.font = fonte(700, t2, fc); } }
    B.push({ h: t1 * 0.95 + (p2 ? t2 * 1.0 : 0), d: y => {
      ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = fonte(700, t1, fc); ctx.fillText(p1, cx, y + t1 * 0.86);
      if (p2) { const gg = ctx.createLinearGradient(0, y + t1, 0, y + t1 + t2); gg.addColorStop(0, mistura(ouro, '#ffffff', 0.35)); gg.addColorStop(1, mistura(ouro, '#000000', 0.15)); ctx.fillStyle = gg; ctx.font = fonte(700, t2, fc); ctx.fillText(p2, cx, y + t1 * 0.95 + t2 * 0.86); }
    } });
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

// ---------- editorial (inspirado no feed profissional da ASPRA-MS, dez/2026) ----------
// Foto ocupando a arte, degradê na cor da marca embaixo, etiqueta pequena no canto, título condensado forte
// alinhado à esquerda (palavras entre *asteriscos* saem na cor de destaque), linha de apoio e rodapé com logo | assinatura.
// Pouca coisa na tela: o que é amador costuma ter excesso de elementos; aqui é foto + título + assinatura.
function desenhaEditorial(ctx, o) {
  const { W, H, c1, c2, marca = {}, logo, imagem, ajuste = {}, seg = { topo: 0, base: 0 } } = o;
  const ouro = luz(c2) < 0.06 ? '#d9c690' : c2, escuro = mistura(c1, '#000000', 0.55), fundo = mistura(c1, '#000000', 0.78);
  const M = 64, larg = W - 2 * M, topo = seg.topo, base = H - seg.base;
  const foto = imagem || o.fundo;
  if (foto) cobre(ctx, foto, 0, 0, W, H, imagem ? ajuste : (o.ajusteFundo || {}));
  else { const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, mistura(c1, '#000', 0.25)); g.addColorStop(1, fundo); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  // degradê: leve em cima (etiqueta/logo legíveis) e forte embaixo (título)
  const v = foto ? veu(o) : 1, al = a => Math.min(1, a * v);
  const gt = ctx.createLinearGradient(0, 0, 0, topo + 260); gt.addColorStop(0, rgba(fundo, al(0.55))); gt.addColorStop(1, rgba(fundo, 0)); ctx.fillStyle = gt; ctx.fillRect(0, 0, W, topo + 260);
  const gb = ctx.createLinearGradient(0, H * (foto ? 0.38 : 0.2), 0, H); gb.addColorStop(0, rgba(fundo, 0)); gb.addColorStop(0.45, rgba(escuro, al(0.82))); gb.addColorStop(1, rgba(fundo, al(0.97)));
  ctx.fillStyle = gb; ctx.fillRect(0, 0, W, H);
  // filetes finos nos cantos
  const gl = ctx.createLinearGradient(W * 0.6, 0, W, 0); gl.addColorStop(0, rgba(ouro, 0)); gl.addColorStop(1, ouro);
  ctx.strokeStyle = gl; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W * 0.62, topo); ctx.lineTo(W, topo + W * 0.2); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(W * 0.7, topo); ctx.lineTo(W, topo + W * 0.13); ctx.stroke();
  // etiqueta
  let yTopo = topo + 56;
  const chapeu = String(o.chapeu || '').trim();
  if (chapeu) {
    ctx.font = fonte(700, 22, FONTES.texto); const t = chapeu.toUpperCase(), esp = 2.5;
    const tw = [...t].reduce((a, c) => a + ctx.measureText(c).width + esp, 0), hh = 46, w = tw + 92;
    camada(ctx, o, 'chapeu', { x: M, y: yTopo, w, h: hh }, () => {
    ctx.fillStyle = rgba(fundo, 0.78); arred(ctx, M, yTopo, w, hh, hh / 2); ctx.fill(); ctx.strokeStyle = rgba(ouro, 0.9); ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = ouro; ctx.font = fonte(700, 22, FONTES.texto); ctx.textAlign = 'left'; ctx.fillText('★', M + 18, yTopo + 31);
    ctx.fillStyle = rgba('#ffffff', 0.5); ctx.fillRect(M + 48, yTopo + 12, 2, hh - 24);
    ctx.fillStyle = '#fff'; let x = M + 64; for (const c of t) { ctx.fillText(c, x, yTopo + 31); x += ctx.measureText(c).width + esp; }
    });
  }
  const pos = o.logoPos || marca.logo_pos || 'direita';
  if (logo && pos !== 'rodape') {
    const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight, e = Math.min(120 / lh, 260 / lw), w = lw * e, hh = lh * e;
    const x = pos === 'esquerda' && !chapeu ? M : pos === 'topo' ? (W - w) / 2 : W - M - w;
    camada(ctx, o, 'logo', { x, y: yTopo, w, h: hh }, () => {
    if (precisaCaixa(marca, logo)) { ctx.fillStyle = '#fff'; arred(ctx, x - 12, yTopo - 12, w + 24, hh + 24, 14); ctx.fill(); }
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 14; ctx.drawImage(logo, x, yTopo, w, hh); ctx.restore(); });
  }
  // rodapé: filete, logo pequeno, SIGLA | assinatura
  const yRod = base - 60;
  const gr = ctx.createLinearGradient(M, 0, W - M, 0); gr.addColorStop(0, rgba(ouro, 0)); gr.addColorStop(0.2, ouro); gr.addColorStop(0.8, ouro); gr.addColorStop(1, rgba(ouro, 0));
  ctx.save(); { const a = (o.camadas || {}).rodape || {}, e = Math.max(0.3, Math.min(3, Number(a.esc) || 1)), cx0 = W / 2, cy0 = yRod - 4;
    ctx.translate(cx0 + (Number(a.dx) || 0), cy0 + (Number(a.dy) || 0)); ctx.scale(e, e); ctx.translate(-cx0, -cy0);
    if (o._reg) o._reg.push({ k: 'rodape', x: cx0 + (Number(a.dx) || 0) - larg * e / 2, y: cy0 + (Number(a.dy) || 0) - 34 * e, w: larg * e, h: 68 * e }); }
  ctx.fillStyle = gr; ctx.fillRect(M, yRod - 34, larg, 2);
  let xr = M;
  if (logo && pos === 'rodape') { const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight, e = Math.min(56 / lh, 160 / lw); if (precisaCaixa(marca, logo)) { ctx.fillStyle = '#fff'; arred(ctx, xr - 6, yRod - 22, lw * e + 12, lh * e + 12, 8); ctx.fill(); } ctx.drawImage(logo, xr, yRod - 16, lw * e, lh * e); xr += lw * e + 24; }
  const sig = String(marca.sigla || marca.nome || '').toUpperCase(), slog = String(marca.slogan || o.rod || '').trim();
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = fonte(800, 28, FONTES.titulo); ctx.fillText(sig, xr, yRod + 20);
  if (slog) { const sw = ctx.measureText(sig).width; ctx.fillStyle = rgba(ouro, 0.85); ctx.fillRect(xr + sw + 22, yRod - 4, 2, 32); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = fonte(500, 22, FONTES.texto);
    const tx = slog.toUpperCase(); let x = xr + sw + 44; const lim = W - M; for (const c of tx) { if (x > lim - 14) break; ctx.fillText(c, x, yRod + 18); x += ctx.measureText(c).width + 3; } }
  ctx.restore();
  // título (Oswald condensada) com *destaques*
  const bruto = String(o.titulo || '').trim(), fc = FONTES.condensada || FONTES.titulo;
  const pal = bruto.split(/\s+/).filter(Boolean).map(p => ({ t: p.replace(/\*/g, '').toUpperCase(), d: /\*/.test(p) }));
  // marca o destaque: entre asteriscos (pode abranger várias palavras)
  { let abre = false; const ps = bruto.split(/\s+/).filter(Boolean); ps.forEach((p, i) => { const ini = p.startsWith('*'), fim = p.endsWith('*') && (p.length > 1 || !ini); if (ini) abre = true; pal[i].d = abre; if (fim) abre = false; }); }
  const sub = String(o.subtitulo || '').trim();
  const destaque = String(o.destaque || '').trim();
  const dispTit = (yRod - 70) - (topo + 200) - (sub ? 130 : 0) - (destaque ? 120 : 0);
  let t = 132, L;
  const monta = tam => { ctx.font = fonte(700, tam, fc); const ls = []; let at = []; let w = 0; const sp = ctx.measureText(' ').width;
    for (const p of pal) { const pw = ctx.measureText(p.t).width; if (at.length && w + sp + pw > larg) { ls.push(at); at = []; w = 0; } at.push(p); w += (at.length > 1 ? sp : 0) + pw; } if (at.length) ls.push(at); return ls; };
  for (; t >= 54; t -= 3) { L = monta(t); if (L.length * t * 1.0 <= dispTit && L.length <= 5) break; }
  const lh = t * 1.0;
  let y = yRod - 70 - (sub ? 120 : 0) - L.length * lh;
  const yD = destaque ? y - 110 : y;
  camada(ctx, o, 'titulo', { x: M, y: yD, w: larg, h: y + L.length * lh - yD }, () => {
  if (destaque) { ctx.font = fonte(700, 96, fc); ctx.fillStyle = ouro; ctx.textAlign = 'left'; ctx.fillText(destaque.toUpperCase(), M, y - 24); }
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4;
  L.forEach((linha, i) => { let x = M; ctx.font = fonte(700, t, fc); const sp = ctx.measureText(' ').width;
    for (const p of linha) { ctx.fillStyle = p.d ? ouro : '#ffffff'; ctx.fillText(p.t, x, y + (i + 0.88) * lh); x += ctx.measureText(p.t).width + sp; } });
  ctx.restore(); });
  if (sub) {
    const ys = y + L.length * lh + 26;
    camada(ctx, o, 'texto', { x: M, y: ys, w: larg, h: 84 }, () => { ctx.fillStyle = ouro; ctx.fillRect(M, ys, 4, 84);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = fonte(500, 30, FONTES.texto); ctx.textAlign = 'left';
    quebra(ctx, sub, larg - 30).slice(0, 2).forEach((l, i) => ctx.fillText(l, M + 24, ys + 32 + i * 40)); });
  }
}

// ---------- informativo "Já conhece a nossa plataforma?" (plataforma do CLIENTE) ----------
// Celular com a tela da plataforma do cliente, título, até 3 funções com ✓ e o endereço num botão.
function desenhaPlataforma(ctx, o) {
  const { W, H, c1, c2, marca = {}, logo, seg = { topo: 0, base: 0 } } = o;
  const story = !!seg.topo, ouro = luz(c2) < 0.06 ? '#d9c690' : c2, fundo = mistura(c1, '#000000', 0.7);
  // padrão de agência: fundo sólido, sem degradê nem brilho
  ctx.fillStyle = mistura(c1, '#000000', 0.45); ctx.fillRect(0, 0, W, H);
  const M = 80, topo = seg.topo + 40, base = H - seg.base - 60;
  // logo pequeno no canto (story: canto direito, alinhado ao início do texto)
  let y = topo;
  if (logo) { const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight, e = Math.min(120 / lh, 260 / lw), w = lw * e, hh = lh * e;
    const lx = story ? W - M - w : M;
    if (precisaCaixa(marca, logo)) { ctx.fillStyle = '#fff'; arred(ctx, lx - 12, y - 12, w + 24, hh + 24, 14); ctx.fill(); }
    ctx.drawImage(logo, lx, y, w, hh); y += story ? hh + 40 : hh + 46; }
  else if (!o._logo && (marca.sigla || marca.nome)) { ctx.fillStyle = '#fff'; ctx.font = fonte(800, 36, FONTES.titulo); ctx.textAlign = 'left'; ctx.fillText(String(marca.sigla || marca.nome).toUpperCase(), M, y + 32); y += 80; }
  // celular
  const tela = o.imagem || o.tela || null;
  let fw = story ? 470 : 380, fh = fw * 2.05;
  let fx = story ? (W - fw) / 2 : W - M - fw + 20; const fy = story ? null : Math.max(y - 10, (H - fh) / 2 + 30);
  const celular = yy => {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12; ctx.fillStyle = '#0b0d10'; arred(ctx, fx, yy, fw, fh, 56); ctx.fill(); ctx.restore();
    ctx.strokeStyle = rgba('#ffffff', 0.18); ctx.lineWidth = 2; arred(ctx, fx + 1, yy + 1, fw - 2, fh - 2, 55); ctx.stroke();
    const p = 16; ctx.save(); arred(ctx, fx + p, yy + p, fw - 2 * p, fh - 2 * p, 42); ctx.clip();
    // a tela preenche o celular (topo alinhado); uma foto enviada pode ser arrastada
    if (tela) cobre(ctx, tela, fx + p, yy + p, fw - 2 * p, fh - 2 * p, o.imagem ? { y: -100, ...o.ajuste } : { y: -100 });
    else { const gt = ctx.createLinearGradient(0, yy, 0, yy + fh); gt.addColorStop(0, '#f3f5f7'); gt.addColorStop(1, '#dfe4ea'); ctx.fillStyle = gt; ctx.fillRect(fx, yy, fw, fh);
      ctx.fillStyle = c1; ctx.fillRect(fx + p, yy + p, fw - 2 * p, 120); ctx.fillStyle = '#c9d1da'; for (let i = 0; i < 5; i++) { arred(ctx, fx + 40, yy + 180 + i * 110, fw - 80, 80, 14); ctx.fill(); } }
    ctx.restore();
    ctx.fillStyle = '#0b0d10'; arred(ctx, fx + fw / 2 - 60, yy + 22, 120, 30, 15); ctx.fill();
  };
  // textos
  const chapeu = String(o.chapeu || 'Já conhece?').toUpperCase();
  const tit = String(o.titulo || 'Já conhece a nossa plataforma?');
  const itens = String(o.itens || '').split(/\n|;/).map(t => t.trim()).filter(Boolean).slice(0, 3);
  const url = String(o.botao || marca.plataforma || '').trim();
  const largT = story ? W - 2 * M : W - 2 * M - fw + 10;
  ctx.textAlign = 'left';
  const bloco = yy => {
    ctx.fillStyle = ouro; ctx.font = fonte(600, 42, FONTES.texto); ctx.fillText(chapeu.charAt(0) + chapeu.slice(1).toLowerCase(), M, yy + 38); yy += 64;
    ctx.fillRect(M, yy, 64, 6); yy += 30;
    const fc = FONTES.condensada || FONTES.titulo; let t = story ? 124 : 84, L;
    for (; t > 56; t -= 3) { ctx.font = fonte(700, t, fc); L = quebra(ctx, tit.toUpperCase(), largT); if (L.length <= 3) break; }
    ctx.fillStyle = '#fff'; ctx.font = fonte(700, t, fc); L.forEach((l, i) => ctx.fillText(l, M, yy + (i + 0.88) * t * 1.02)); yy += L.length * t * 1.02 + 34;
    // linha de apoio (texto da notícia), em caixa normal
    const sub = String(o.subtitulo || '').replace(/\*/g, '').trim();
    if (sub && sub.toLowerCase() !== tit.toLowerCase()) {
      ctx.font = fonte(400, 44, FONTES.texto); let ls = quebra(ctx, sub, largT); const mx = story ? 3 : 4;
      if (ls.length > mx) { ls = ls.slice(0, mx); ls[mx - 1] = ls[mx - 1].replace(/[\s,;:]*\S*$/, '') + '…'; }
      ctx.fillStyle = 'rgba(255,255,255,.88)'; ls.forEach((l, i) => ctx.fillText(l, M, yy + 40 + i * 56)); yy += ls.length * 56 + 34;
    }
    ctx.font = fonte(500, 42, FONTES.texto);
    for (const it of itens.slice(0, sub ? (story ? 0 : 2) : (story ? 2 : 3))) {
      const ls = quebra(ctx, it, largT - 60).slice(0, 2);
      ctx.fillStyle = ouro; ctx.beginPath(); ctx.arc(M + 18, yy + 20, 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = fundo; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(M + 10, yy + 20); ctx.lineTo(M + 16, yy + 27); ctx.lineTo(M + 27, yy + 13); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = fonte(500, 42, FONTES.texto); ls.forEach((l, i) => ctx.fillText(l, M + 56, yy + 34 + i * 50)); yy += ls.length * 50 + 22;
    }
    return yy;
  };
  if (story) {
    // story: texto em cima com o endereço logo abaixo; o celular grande sai pela borda de baixo (área coberta fica só com a parte de baixo do aparelho)
    let yFim = bloco(y);
    if (url) { ctx.fillStyle = '#ffffff'; ctx.font = fonte(600, 46, FONTES.texto); ctx.fillText(url, M, yFim + 30); yFim += 80; }
    fw = 600; fh = fw * 2.05; fx = (W - fw) / 2; celular(Math.max(yFim + 30, H - fh * 0.78)); return;
  }
  celular(fy); bloco(y);
  // endereço como texto (sem botão falso): filete + endereço
  if (url) {
    ctx.fillStyle = ouro; ctx.fillRect(M, base - 64, 64, 5);
    ctx.fillStyle = '#ffffff'; ctx.font = fonte(600, 44, FONTES.texto); ctx.fillText(url, M, base - 8);
  }
}
