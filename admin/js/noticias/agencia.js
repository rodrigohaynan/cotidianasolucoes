// Padrão de agência (dez/2026, especificação do Rodrigo): artes para Status/Story do WhatsApp e Instagram (9:16), Reels e Feed.
// Regras que todos os modelos daqui seguem:
//  - foto real quando houver (banco de imagens do cliente); sem foto, layout tipográfico em cor sólida da paleta
//  - nada de botão falso, degradê genérico ou filete diagonal; dourado sólido da marca, sem brilho, relevo ou 3D
//  - até 25 palavras na arte: título (até 6 palavras) em maiúsculas + 1 linha de apoio em caixa normal
//  - letra mínima de 42 px (na largura de 1080); no máximo 2 fontes (título condensado + texto)
//  - logo pequeno no canto; nada importante fora da zona segura do story (250 px em cima, 340 px embaixo)
import { mistura, luz, FONTES } from '../pesar/arte.js';

export const MODELOS_AGENCIA = [
  { v: 'tela-cheia', r: 'Foto em tela cheia + faixa de texto', foto: true },
  { v: 'recorte', r: 'Foto recortada + bloco de cor', foto: true },
  { v: 'tipografico', r: 'Tipográfico minimalista (sem foto)', foto: false },
  { v: 'colagem', r: 'Colagem de 2 fotos', foto: true },
  { v: 'comunicado', r: 'Comunicado / Nota oficial (sóbrio)', foto: false },
  { v: 'sorteio', r: 'Sorteio (prêmio + data)', foto: false },
];
export const LIMITE_PALAVRAS = 25, LIMITE_TITULO = 6, LETRA_MIN = 42;
export const palavras = t => String(t || '').replace(/\*/g, '').split(/\s+/).filter(Boolean).length;
// confere uma arte contra o padrão (usado no editor e na Análise)
export function conferePadrao({ titulo = '', apoio = '', modelo = '', imagem = false, botao = '' } = {}) {
  const avisos = [], pt = palavras(titulo), pa = palavras(apoio);
  if (pt > LIMITE_TITULO) avisos.push(`Título com ${pt} palavras (máximo ${LIMITE_TITULO}).`);
  if (pt + pa > LIMITE_PALAVRAS) avisos.push(`${pt + pa} palavras na arte (máximo ${LIMITE_PALAVRAS}). O resto vai na legenda.`);
  if (String(botao || '').trim()) avisos.push('Botão dentro da arte: a chamada para ação vai só na legenda.');
  if (!imagem && MODELOS_AGENCIA.find(m => m.v === modelo)?.foto) avisos.push('Este modelo pede foto real: use o banco de imagens do cliente.');
  return avisos;
}

const fonte = (peso, tam, fam) => `${peso} ${Math.round(tam)}px "${fam}"`;
const TIT = () => FONTES.condensada || FONTES.titulo, TXT = () => FONTES.texto;
function quebra(ctx, texto, larg) {
  const linhas = [];
  for (const par of String(texto || '').split('\n')) {
    let atual = '';
    for (const p of par.split(/\s+/).filter(Boolean)) { const t = atual ? atual + ' ' + p : p; if (ctx.measureText(t).width <= larg || !atual) atual = t; else { linhas.push(atual); atual = p; } }
    if (atual) linhas.push(atual);
  }
  return linhas;
}
function cobre(ctx, img, x, y, w, hh, aj = {}) {
  const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
  const e = Math.max(w / iw, hh / ih) * Math.max(1, Number(aj.zoom) || 1), dw = iw * e, dh = ih * e;
  const dx = (Number(aj.x) || 0) / 100 * (dw - w) / 2, dy = (Number(aj.y) || 0) / 100 * (dh - hh) / 2;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, hh); ctx.clip(); ctx.drawImage(img, x + (w - dw) / 2 - dx, y + (hh - dh) / 2 - dy, dw, dh); ctx.restore();
}
// maior título que cabe (em maiúsculas, condensado)
function tituloCabe(ctx, texto, larg, max, min, maxL) {
  const t0 = String(texto || '').replace(/\*/g, '').toUpperCase();
  let t = max, l = [];
  for (; t >= min; t -= 2) { ctx.font = fonte(700, t, TIT()); l = quebra(ctx, t0, larg); if (l.length <= maxL && l.every(x => ctx.measureText(x).width <= larg)) break; }
  if (l.length > maxL) { l = l.slice(0, maxL); l[maxL - 1] = l[maxL - 1].replace(/\s*\S*$/, '') + '…'; }
  return { t: Math.max(t, min), l };
}
// linha de apoio: caixa normal, até o limite de palavras da arte
function apoioCabe(ctx, texto, larg, tam, maxL, sobra) {
  let p = String(texto || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (p.length > sobra) p = p.slice(0, Math.max(0, sobra));
  ctx.font = fonte(400, tam, TXT());
  let l = quebra(ctx, p.join(' '), larg);
  if (l.length > maxL) { l = l.slice(0, maxL); l[maxL - 1] = l[maxL - 1].replace(/[\s,;:]*\S*$/, '') + '…'; }
  return l;
}
const tamLogo = (logo, maxW, maxH) => { const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight, e = Math.min(maxW / lw, maxH / lh); return { w: lw * e, h: lh * e }; };

// Desenha um dos modelos de agência. o: { W, H (total), seg, marca, logo, imagem, imagem2, ajuste, titulo, chapeu, subtitulo, destaque, assinatura, local_data, formato }
// aux: { camada, precisaCaixa } vindos de arte.js
export function desenhaAgencia(ctx, modelo, o, aux) {
  const { W, H: HT, seg = { topo: 0, base: 0 }, marca = {}, logo } = o;
  const story = !!seg.topo, quad = W === HT;
  const M = 84, larg = W - 2 * M;
  const topo = story ? seg.topo + 10 : 64, base = story ? HT - seg.base - 10 : HT - 72; // área segura
  const c1 = marca.cor1 || '#0f2d52';
  const ouro = (() => { const c = marca.cor2 || '#c9a44c'; return luz(c) < 0.06 ? '#c9a44c' : c; })();
  const fundo = luz(c1) > 0.35 ? mistura(c1, '#000', 0.55) : c1; // fundo sólido escuro o bastante para texto branco
  const fundoSobrio = mistura(c1, '#000', 0.62);
  const titulo = String(o.titulo || 'Título').trim();
  const chapeu = String(o.chapeu || '').trim();
  const apoioTxt = String(o.subtitulo || '').trim();
  const sobra = LIMITE_PALAVRAS - Math.min(LIMITE_TITULO + 4, palavras(titulo)) - palavras(chapeu);
  const camada = (k, r, fn) => aux?.camada ? aux.camada(ctx, o, k, r, fn) : fn();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

  // logo pequeno no canto (sem caixa, a não ser que o logo suma no fundo)
  const poeLogo = (canto, fundoClaro = false, maxW = story ? 170 : 150, maxH = story ? 120 : 104, yFix = null) => {
    if (!logo) {
      const s = String(marca.sigla || marca.nome || '').toUpperCase(); if (!s || o._logo) return 0;
      ctx.font = fonte(600, 42, TXT()); const w = ctx.measureText(s).width;
      const x = canto.endsWith('dir') ? W - M - w : M, y = canto.startsWith('base') ? base - 8 : topo + 42;
      camada('sigla', { x, y: y - 42, w, h: 50 }, () => { ctx.fillStyle = fundoClaro ? '#1b1f24' : '#ffffff'; ctx.font = fonte(600, 42, TXT()); ctx.fillText(s, x, y); });
      return 50;
    }
    const { w, h } = tamLogo(logo, maxW, maxH);
    const x = canto.endsWith('dir') ? W - M - w : M, y = yFix != null ? yFix - h / 2 : canto.startsWith('base') ? base - h : topo;
    camada('logo', { x, y, w, h }, () => {
      if (aux?.precisaCaixa && aux.precisaCaixa(marca, logo) && !fundoClaro) { const p = 12; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - p, y - p, w + 2 * p, h + 2 * p, 12) : ctx.rect(x - p, y - p, w + 2 * p, h + 2 * p); ctx.fill(); }
      ctx.drawImage(logo, x, y, w, h);
    });
    return h;
  };
  const filete = (x, y, w = 96) => { ctx.fillStyle = ouro; ctx.fillRect(x, y, w, 6); };
  // bloco de texto padrão (chamada + título + apoio) a partir de y; devolve a altura usada (mede=true só mede)
  const bloco = (x, y, largB, { max = story ? 132 : 112, min = 64, maxL = 3, apoioL = 3, cor = '#ffffff', corApoio = 'rgba(255,255,255,.86)', mede = false } = {}) => {
    let yy = y;
    if (chapeu) { if (!mede) { const yc = yy; camada('chapeu', { x, y: yc, w: largB, h: 52 }, () => { ctx.fillStyle = ouro; ctx.font = fonte(600, 42, TXT()); ctx.fillText(chapeu, x, yc + 42); }); } yy += 72; }
    const T = tituloCabe(ctx, titulo, largB, max, min, maxL), lh = T.t * 1.04;
    if (!mede) { const yt = yy; camada('titulo', { x, y: yt, w: largB, h: T.l.length * lh }, () => { ctx.fillStyle = cor; ctx.font = fonte(700, T.t, TIT()); T.l.forEach((l, i) => ctx.fillText(l, x, yt + (i + 0.86) * lh)); }); }
    yy += T.l.length * lh;
    const A = apoioCabe(ctx, apoioTxt, largB, story ? 46 : 44, apoioL, sobra);
    if (A.length) {
      yy += 30; const lhA = (story ? 46 : 44) * 1.32;
      if (!mede) { const ya = yy; camada('texto', { x, y: ya, w: largB, h: A.length * lhA }, () => { ctx.fillStyle = corApoio; ctx.font = fonte(400, story ? 46 : 44, TXT()); A.forEach((l, i) => ctx.fillText(l, x, ya + (i + 0.8) * lhA)); }); }
      yy += A.length * lhA;
    }
    return yy - y;
  };

  if (modelo === 'tela-cheia' && o.imagem) {
    camada('imagem', { x: 0, y: 0, w: W, h: HT }, () => cobre(ctx, o.imagem, 0, 0, W, HT, o.ajuste));
    // faixa sólida embaixo; no story ela continua até o fim (a parte coberta pelo Instagram fica só com a cor)
    // faixa: só a altura do texto; no story termina um pouco abaixo da área segura (o resto da foto fica sob os botões do app)
    const opB = { max: story ? 112 : 96, apoioL: 2 };
    const h = bloco(M, 0, larg, { ...opB, mede: true });
    const pad = 56, fim = story ? base + 70 : HT, yF = (story ? base : HT - 40) - h - pad * 2;
    ctx.fillStyle = fundo; ctx.fillRect(0, yF, W, fim - yF);
    filete(M, yF - 3, 120);
    bloco(M, yF + pad, larg, opB);
    poeLogo('topo-dir');
  } else if (modelo === 'recorte' && o.imagem) {
    const corte = Math.round(HT * (story ? 0.54 : quad ? 0.5 : 0.56));
    camada('imagem', { x: 0, y: 0, w: W, h: corte }, () => cobre(ctx, o.imagem, 0, 0, W, corte, o.ajuste));
    ctx.fillStyle = fundo; ctx.fillRect(0, corte, W, HT - corte);
    filete(M, corte + 56, 96);
    const h = bloco(M, 0, larg, { mede: true, apoioL: 2 });
    const yB = Math.max(corte + 96, Math.min(corte + 110, base - h - 120));
    bloco(M, yB, larg, { apoioL: 2 });
    poeLogo('topo-dir', false, story ? 150 : 130, story ? 104 : 90, corte + 59);
  } else if (modelo === 'colagem' && o.imagem) {
    const f2 = o.imagem2 || o.imagem, gap = 14;
    const hF = Math.round(HT * (story ? 0.6 : 0.58));
    ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, HT);
    if (story || quad) {
      const w1 = Math.round(W * 0.58);
      camada('imagem', { x: 0, y: 0, w: w1, h: hF }, () => cobre(ctx, o.imagem, 0, 0, w1, hF, o.ajuste));
      cobre(ctx, f2, w1 + gap, 0, W - w1 - gap, hF, o.imagem2 ? (o.ajuste2 || {}) : { x: 60 });
    } else {
      const h1 = Math.round(hF * 0.56);
      camada('imagem', { x: 0, y: 0, w: W, h: h1 }, () => cobre(ctx, o.imagem, 0, 0, W, h1, o.ajuste));
      cobre(ctx, f2, 0, h1 + gap, W, hF - h1 - gap, o.imagem2 ? (o.ajuste2 || {}) : { y: 70 });
    }
    filete(M, hF + 56, 96);
    bloco(M, hF + 100, larg, { apoioL: 2, max: story ? 120 : 96 });
    poeLogo('topo-dir', false, story ? 150 : 130, story ? 104 : 90, hF + 59);
  } else if (modelo === 'comunicado') {
    ctx.fillStyle = fundoSobrio; ctx.fillRect(0, 0, W, HT);
    poeLogo('topo-esq');
    const rot = chapeu || 'Comunicado';
    const y0 = topo + (story ? 230 : 190);
    ctx.fillStyle = ouro; ctx.font = fonte(600, 42, TXT()); ctx.fillText(rot, M, y0);
    ctx.fillStyle = ouro; ctx.fillRect(M, y0 + 30, larg, 3);
    const T = tituloCabe(ctx, titulo, larg, story ? 112 : 96, 60, 3), lh = T.t * 1.06;
    let y = y0 + 78;
    { const yt = y; camada('titulo', { x: M, y: yt, w: larg, h: T.l.length * lh }, () => { ctx.fillStyle = '#ffffff'; ctx.font = fonte(700, T.t, TIT()); T.l.forEach((l, i) => ctx.fillText(l, M, yt + (i + 0.86) * lh)); }); }
    y += T.l.length * lh + 40;
    const A = apoioCabe(ctx, apoioTxt, larg, 44, story ? 5 : 4, sobra + 8);
    { const ya = y; camada('texto', { x: M, y: ya, w: larg, h: A.length * 58 }, () => { ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = fonte(400, 44, TXT()); A.forEach((l, i) => ctx.fillText(l, M, ya + (i + 0.8) * 58)); }); }
    // assinatura e local/data no pé da área segura
    const ass = String(o.assinatura || ('Diretoria da ' + (marca.sigla || marca.nome || ''))).trim();
    const ld = String(o.local_data || '').trim();
    camada('slogan', { x: M, y: base - 110, w: larg, h: 110 }, () => {
      ctx.fillStyle = ouro; ctx.fillRect(M, base - 112, 64, 4);
      ctx.fillStyle = '#ffffff'; ctx.font = fonte(600, 42, TXT()); ctx.fillText(ass, M, base - 52);
      if (ld) { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = fonte(400, 42, TXT()); ctx.fillText(quebra(ctx, ld, larg)[0], M, base); }
    });
  } else if (modelo === 'sorteio') {
    // prêmio (título), data (destaque) e "Regras na legenda"
    const temFoto = !!o.imagem;
    let yT;
    if (temFoto) {
      const corte = Math.round(HT * (story ? 0.5 : 0.5));
      camada('imagem', { x: 0, y: 0, w: W, h: corte }, () => cobre(ctx, o.imagem, 0, 0, W, corte, o.ajuste));
      ctx.fillStyle = fundo; ctx.fillRect(0, corte, W, HT - corte); yT = corte + 70;
    } else {
      ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, HT);
      ctx.font = fonte(700, story ? 150 : 128, TIT()); const nL = Math.min(3, quebra(ctx, titulo.toUpperCase(), larg).length);
      const hB = 34 + nL * (story ? 150 : 128) * 1.04 + 50 + (o.destaque ? 110 : 0) + 30;
      yT = Math.round(topo + (base - topo - hB) * 0.45);
    }
    ctx.fillStyle = ouro; ctx.font = fonte(600, 42, TXT()); ctx.fillText(chapeu || 'Sorteio', M, yT);
    const T = tituloCabe(ctx, titulo, larg, story ? (temFoto ? 120 : 150) : (temFoto ? 100 : 128), 64, 3), lh = T.t * 1.04;
    const yt = yT + 34;
    camada('titulo', { x: M, y: yt, w: larg, h: T.l.length * lh }, () => { ctx.fillStyle = '#ffffff'; ctx.font = fonte(700, T.t, TIT()); T.l.forEach((l, i) => ctx.fillText(l, M, yt + (i + 0.86) * lh)); });
    let y = yt + T.l.length * lh + 50;
    const data = String(o.destaque || '').trim();
    if (data) { const yd = y; camada('destaque', { x: M, y: yd, w: larg, h: 70 }, () => { ctx.fillStyle = ouro; ctx.fillRect(M, yd, 8, 64); ctx.fillStyle = '#ffffff'; ctx.font = fonte(600, 52, TXT()); ctx.fillText(data, M + 32, yd + 50); }); y += 110; }
    ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.font = fonte(400, 42, TXT()); ctx.fillText(apoioTxt || 'Regras na legenda', M, y + 30);
    poeLogo(temFoto ? 'topo-dir' : 'topo-esq');
  } else {
    // tipográfico minimalista: cor sólida, muito espaço, título grande à esquerda
    ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, HT);
    poeLogo('topo-esq');
    const h = bloco(M, 0, larg, { mede: true, max: story ? 156 : quad ? 120 : 136, maxL: 4 });
    const y = Math.round(topo + (base - topo - h) * (story ? 0.42 : 0.5));
    filete(M, y - 56, 96);
    bloco(M, y, larg, { max: story ? 156 : quad ? 120 : 136, maxL: 4 });
  }
}
