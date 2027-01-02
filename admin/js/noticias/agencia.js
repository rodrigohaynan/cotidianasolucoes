// Padrão de agência (dez/2026, especificação do Rodrigo): artes para Status/Story do WhatsApp e Instagram (9:16), Reels e Feed.
// Regras que todos os modelos daqui seguem:
//  - foto real quando houver (banco de imagens do cliente); sem foto, layout tipográfico em cor sólida da paleta
//  - nada de botão falso, degradê genérico ou filete diagonal; dourado sólido da marca, sem brilho, relevo ou 3D
//  - até 25 palavras na arte: título (até 6 palavras) em maiúsculas + 1 linha de apoio em caixa normal
//  - letra mínima de 42 px (na largura de 1080); no máximo 2 fontes (título condensado + texto)
//  - logo pequeno no canto; nada importante fora da zona segura do story (250 px em cima, 340 px embaixo)
import { mistura, luz, FONTES } from '../pesar/arte.js';
import { cobre } from './encaixe.js';
import { topoFaixa, grauFumaca, transparencia, alfaFaixa, GRADE, gradeDe } from './padrao-fixo.js';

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
// título equilibrado (padrão fixo): estreita as linhas enquanto a quantidade não muda, para não sobrar uma palavra sozinha embaixo
let equilibra = false;
function linhasIguais(ctx, texto, larg, l) {
  if (!equilibra || l.length < 2) return l;
  for (let w = larg - 20; w > larg * 0.45; w -= 20) { const n = quebra(ctx, texto, w); if (n.length !== l.length || n.some(x => ctx.measureText(x).width > w)) break; l = n; }
  return l;
}
// maior título que cabe (em maiúsculas, condensado)
function tituloCabe(ctx, texto, larg, max, min, maxL) {
  const t0 = String(texto || '').replace(/\*/g, '').toUpperCase();
  let t = max, l = [];
  for (; t >= min; t -= 2) { ctx.font = fonte(700, t, TIT()); l = quebra(ctx, t0, larg); if (l.length <= maxL && l.every(x => ctx.measureText(x).width <= larg)) break; }
  if (l.length > maxL) { l = l.slice(0, maxL); l[maxL - 1] = l[maxL - 1].replace(/\s*\S*$/, '') + '…'; } else l = linhasIguais(ctx, t0, larg, l);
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

// Quanto preto (0 a 0.9) pôr sobre a foto para a faixa transparente (cor da marca com força alfa) deixar o texto branco e o dourado legíveis.
// Mede os pontos mais claros da área já desenhada; dá o mesmo resultado no painel e no servidor.
function escurecePara(ctx, W, y0, y1, cor, alfa) {
  if (alfa >= 1) return 0;
  const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, n = parseInt(cor.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255];
  let px = [];
  try {
    const T = ctx.getTransform(), a = T.a || 1, w = Math.round(W * a), d = ctx.getImageData(0, Math.round(y0 * a), w, Math.max(1, Math.round((y1 - y0) * a))).data, passo = 4 * 97;
    for (let i = 0; i < d.length; i += passo) px.push([d[i], d[i + 1], d[i + 2]]);
  } catch { return 0.6; }
  const L = p => 0.2126 * lin(p[0]) + 0.7152 * lin(p[1]) + 0.0722 * lin(p[2]);
  px = px.map(p => [L(p), p]).sort((a, b) => b[0] - a[0]); const p = px[Math.floor(px.length * 0.05)]?.[1]; if (!p) return 0;
  for (let k = 0; k <= 0.9; k += 0.05) if (L(p.map((v, i) => c[i] * alfa + v * (1 - k) * (1 - alfa))) <= Math.max(0.085, L(c))) return k;
  return 0.9;
}

// Desenha um dos modelos de agência. o: { W, H (total), seg, marca, logo, imagem, imagem2, ajuste, titulo, chapeu, subtitulo, destaque, assinatura, local_data, formato }
// aux: { camada, precisaCaixa } vindos de arte.js
export function desenhaAgencia(ctx, modelo, o, aux) {
  const { W, H: HT, seg = { topo: 0, base: 0 }, marca = {}, logo } = o;
  const story = !!seg.topo, quad = W === HT;
  const M = 84, larg = W - 2 * M;
  equilibra = !!o.fixo;
  const topo = story ? seg.topo + 10 : 64, base = o.fixo ? topoFaixa(HT, seg.base) - 44 : story ? HT - seg.base - 10 : HT - 72; // área segura (no padrão fixo, acima da assinatura)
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
    if (o.fixo) return 0; // o logo fica só na assinatura, sempre no mesmo lugar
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
    const dest = o.fixo && modelo !== 'sorteio' ? String(o.destaque || '').trim() : '';
    if (chapeu) { if (!mede) { const yc = yy; camada('chapeu', { x, y: yc, w: largB, h: 52 }, () => { ctx.fillStyle = ouro; ctx.font = fonte(600, 42, TXT()); ctx.fillText(chapeu, x, yc + 42); }); } yy += o.fixo ? 90 : 72; }
    // destaque ("Até 50%", preço, resultado): linha dourada em cima do título, mesma letra
    if (dest) { const D = tituloCabe(ctx, dest, largB, max, min, 1), hd = D.t * 1.04, yd = yy; if (!mede) camada('destaque', { x, y: yd, w: largB, h: hd }, () => { ctx.fillStyle = ouro; ctx.font = fonte(700, D.t, TIT()); ctx.fillText(D.l[0], x, yd + 0.86 * hd); }); yy += hd; maxL = Math.max(2, maxL - 1); }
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

  // tamanho do título no padrão fixo: um só por formato (diminui apenas se o texto não couber)
  const tamTit = o.fixo ? gradeDe(W, HT).titulo : 0;
  // sorteio no padrão fixo: chamada, prêmio, data e "Regras na legenda", com as mesmas medidas dos outros
  const blocoSorteio = (y, mede = false) => {
    const T = tituloCabe(ctx, titulo, larg, tamTit, 64, 3), lh = T.t * 1.04, data = String(o.destaque || '').trim(); let yy = y + 90;
    if (!mede) { ctx.fillStyle = ouro; ctx.font = fonte(600, 42, TXT()); ctx.fillText(chapeu || 'Sorteio', M, y + 42); ctx.fillStyle = '#ffffff'; ctx.font = fonte(700, T.t, TIT()); T.l.forEach((l, i) => ctx.fillText(l, M, yy + (i + 0.86) * lh)); }
    yy += T.l.length * lh + 30;
    if (data) { if (!mede) { ctx.fillStyle = ouro; ctx.font = fonte(600, 52, TXT()); ctx.fillText(data, M, yy + 50); } yy += 82; }
    if (!mede) { ctx.fillStyle = 'rgba(255,255,255,.86)'; ctx.font = fonte(400, gradeDe(W, HT).apoio, TXT()); ctx.fillText(quebra(ctx, apoioTxt || 'Regras na legenda', larg)[0], M, yy + 44); }
    return yy + 58 - y;
  };

  // ---------- padrão fixo com foto: grade única (padrao-fixo.js), igual em todos os modelos ----------
  // A foto ocupa sempre a mesma área e o texto termina sempre na mesma linha. Embaixo da foto vai o reflexo dela desfocado (vidro fosco),
  // que só aparece se a equipe deixar as faixas transparentes. A foto se dissolve na cor da marca (esfumaçado, grau de 0 a 1).
  if (o.fixo && o.imagem && ['tela-cheia', 'recorte', 'colagem', 'sorteio'].includes(modelo)) {
    const G = gradeDe(W, HT), F = GRADE.filete, yR = topoFaixa(HT, seg.base), hF = G.foto, fimTexto = yR - GRADE.pe;
    const f2 = modelo === 'colagem' ? o.imagem2 || o.imagem : null, gap = 14, w1 = f2 ? Math.round(W * 0.58) : W;
    const op = { max: G.titulo, apoioL: 2 }, h = modelo === 'sorteio' ? blocoSorteio(0, true) : bloco(M, 0, larg, { ...op, mede: true });
    const yT = fimTexto - h, yFilete = yT - F.acima, yF = Math.round(Math.min(yFilete - 12, hF - GRADE.desce)); // yF: onde começa a faixa do texto
    const alfa = alfaFaixa(transparencia(o.transp_texto, marca, 'transp_texto')), alfaR = alfaFaixa(transparencia(o.transp_logo, marca, 'transp_logo'));
    const fotos = extra => { cobre(ctx, o.imagem, 0, 0, w1, hF, { ...(o.ajuste || {}), ...extra }); if (f2) cobre(ctx, f2, w1 + gap, 0, W - w1 - gap, hF, { ...(o.imagem2 ? o.ajuste2 || {} : { x: 60 }), suave: true, ...extra }); };
    ctx.fillStyle = fundo; ctx.fillRect(0, 0, W, HT);
    const vidro = alfa < 1 || alfaR < 1;
    if (vidro) { ctx.save(); ctx.beginPath(); ctx.rect(0, hF - 1, W, HT - hF + 1); ctx.clip(); ctx.translate(0, 2 * hF); ctx.scale(1, -1); fotos({}); fotos({ desfoca: 22 }); ctx.restore(); }
    camada('imagem', { x: 0, y: 0, w: w1, h: hF }, () => fotos({}));
    // a foto vai ficando fosca até encontrar o reflexo, sem linha de emenda
    if (vidro) for (let k = 1, N = 8; k <= N; k++) { ctx.save(); ctx.beginPath(); ctx.rect(0, hF - 160 + 160 * (k - 1) / N, W, 160 - 160 * (k - 1) / N); ctx.clip(); ctx.globalAlpha = 1 / (N - k + 1); fotos({ desfoca: 22 }); ctx.restore(); }
    // esfumaçado: a cor entra aos poucos até a força da faixa do texto
    const grau = grauFumaca(o.fumaca, marca), desce = Math.round(Math.min(GRADE.desce, 160 * grau)), y1 = yF + desce;
    const y0 = Math.round(yF - Math.min(600 * grau, yF * grau)), veu = Math.max(0, grau - 0.5) * 0.8 * alfa; // acima da média, a cor cobre de leve a foto inteira
    const tinge = (cor, a, aR, v) => { // cor sobre a foto: degradê até yF, faixa do texto (a) e faixa da logo (aR)
      const n = parseInt(cor.slice(1).replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16), c = x => `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${x})`;
      if (v) { ctx.fillStyle = c(v); ctx.fillRect(0, 0, W, y0); }
      if (y1 > y0) { const g = ctx.createLinearGradient(0, y0, 0, y1); [[0, 0], [0.25, 0.14], [0.5, 0.46], [0.72, 0.82], [0.88, 0.97], [1, 1]].forEach(([p, k]) => g.addColorStop(p, c(v + (a - v) * k))); ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0); }
      ctx.fillStyle = c(a); ctx.fillRect(0, y1, W, yR - y1);
      if (aR) { ctx.fillStyle = c(aR); ctx.fillRect(0, yR, W, HT - yR); }
    };
    // faixa transparente sobre foto clara: escurece o fundo só o necessário para o texto continuar legível
    if (vidro) tinge('#000000', escurecePara(ctx, W, yT, fimTexto, fundo, alfa), escurecePara(ctx, W, yR, HT, fundo, alfaR), 0);
    tinge(fundo, alfa, 0, veu); // a faixa da logo recebe a cor em desenhaAssinatura
    filete(M, yFilete, F.w);
    if (modelo === 'sorteio') blocoSorteio(yT); else bloco(M, yT, larg, op);
    return;
  }

  if (modelo === 'tela-cheia' && o.imagem) {
    // faixa sólida embaixo; no story ela continua até o fim (a parte coberta pelo Instagram fica só com a cor)
    // faixa: só a altura do texto; no story termina um pouco abaixo da área segura (o resto da foto fica sob os botões do app)
    const opB = { max: story ? 112 : 96, apoioL: 2 };
    const h = bloco(M, 0, larg, { ...opB, mede: true });
    const pad = 56, fim = story ? base + 70 : HT, yF = (story ? base : HT - 40) - h - pad * 2;
    camada('imagem', { x: 0, y: 0, w: W, h: HT }, () => cobre(ctx, o.imagem, 0, 0, W, HT, o.ajuste));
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
    if (o.fixo) filete(M, topo - 6);
    poeLogo('topo-esq');
    const rot = chapeu || 'Comunicado';
    const y0 = topo + (o.fixo ? 80 : story ? 230 : 190);
    ctx.fillStyle = ouro; ctx.font = fonte(600, 42, TXT()); ctx.fillText(rot, M, y0);
    if (!o.fixo) { ctx.fillStyle = ouro; ctx.fillRect(M, y0 + 30, larg, 3); }
    const T = tituloCabe(ctx, titulo, larg, tamTit || (story ? 112 : 96), 60, 3), lh = T.t * 1.06;
    let y = y0 + (o.fixo ? 46 : 78);
    { const yt = y; camada('titulo', { x: M, y: yt, w: larg, h: T.l.length * lh }, () => { ctx.fillStyle = '#ffffff'; ctx.font = fonte(700, T.t, TIT()); T.l.forEach((l, i) => ctx.fillText(l, M, yt + (i + 0.86) * lh)); }); }
    y += T.l.length * lh + 40;
    const A = apoioCabe(ctx, apoioTxt, larg, 44, story ? 5 : 4, sobra + 8);
    { const ya = y; camada('texto', { x: M, y: ya, w: larg, h: A.length * 58 }, () => { ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = fonte(400, 44, TXT()); A.forEach((l, i) => ctx.fillText(l, M, ya + (i + 0.8) * 58)); }); }
    // assinatura e local/data no pé da área segura
    const ass = String(o.assinatura || ('Diretoria da ' + (marca.sigla || marca.nome || ''))).trim();
    const ld = String(o.local_data || '').trim();
    camada('slogan', { x: M, y: base - 110, w: larg, h: 110 }, () => {
      ctx.fillStyle = ouro; ctx.fillRect(M, base - 112, o.fixo ? GRADE.filete.w : 64, o.fixo ? GRADE.filete.h : 4);
      ctx.fillStyle = '#ffffff'; ctx.font = fonte(600, 42, TXT()); ctx.fillText(ass, M, base - 52);
      if (ld) { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = fonte(400, 42, TXT()); ctx.fillText(quebra(ctx, ld, larg)[0], M, base); }
    });
  } else if (modelo === 'sorteio') {
    // prêmio (título), data (destaque) e "Regras na legenda"
    const temFoto = !!o.imagem;
    let yT;
    if (temFoto) {
      const corte = Math.round(HT * 0.5);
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
    const h = bloco(M, 0, larg, { mede: true, max: tamTit || (story ? 156 : quad ? 120 : 136), maxL: 4 });
    const y = Math.round(topo + (base - topo - h) * (story ? 0.42 : 0.5));
    filete(M, y - (o.fixo ? GRADE.filete.acima : 56), 96);
    bloco(M, y, larg, { max: tamTit || (story ? 156 : quad ? 120 : 136), maxL: 4 });
  }
}
