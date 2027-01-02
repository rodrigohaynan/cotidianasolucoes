// Padrão fixo de cada cliente (pedido do Rodrigo, 28/12/2026): o que muda de um post para outro é só o texto e a foto.
// Logo oficial sempre do mesmo arquivo, no mesmo lugar e no mesmo tamanho (faixa de assinatura embaixo), cores e fontes da marca.
// Vale para todos os modelos de agência, notas de pesar, semana de mídias e robô. A marca só sai do padrão se a equipe
// liberar em Biblioteca de marcas (padrao_livre).
import { mistura, luz, FONTES } from '../pesar/arte.js';

export const travado = (marca = {}) => marca?.padrao_livre !== true;

// Grau do esfumaçado (foto que se dissolve na cor da marca): 0 = corte reto, 0.5 = medida padrão, 1 = a fumaça toma quase toda a foto.
// Quem monta a arte escolhe por peça; sem escolha, vale o grau guardado no cliente (marca.fumaca).
export const FUMACA = 0.5;
export function grauFumaca(valor, marca) {
  const v = [valor, marca?.fumaca].find(x => x != null && x !== '' && !isNaN(Number(x)));
  return v == null ? FUMACA : Math.max(0, Math.min(1, Number(v)));
}
export const nomeFumaca = v => `${v <= 0.02 ? 'Sem fumaça' : v < 0.35 ? 'Leve' : v <= 0.65 ? 'Média' : 'Forte'} (${Math.round(v * 100)}%)`;
export const comFumaca = (modelo, temFoto) => temFoto && ['tela-cheia', 'recorte', 'colagem', 'sorteio'].includes(modelo);

// Medidas da faixa de assinatura (na arte de 1080 px de largura). No story ela fica logo acima da área que o app cobre.
export const FAIXA = { h: 150, margem: 84, logoW: 200, logoH: 112 };
// No story o rodapé (assinatura + sobra de cor) é compacto: título e texto ficam acima dos 340 px que o app cobre, só a assinatura fica mais embaixo.
export const BASE_STORY = 146;
export const topoFaixa = (H, base = 0) => H - base - FAIXA.h;

// cor de fundo da marca, sempre escura o bastante para texto branco
export const corFundo = marca => { const c = marca?.cor1 || '#0f2d52'; return luz(c) > 0.35 ? mistura(c, '#000', 0.55) : c; };
export const corDestaque = marca => { const c = marca?.cor2 || '#c9a44c'; return luz(c) < 0.06 ? '#c9a44c' : c; };

// Modelos clássicos e o recorte viram o modelo equivalente do padrão fixo (com a grade única, recorte e tela cheia são a mesma arte)
const CLASSICO = { recorte: ['tela-cheia', 'tipografico'], marca: ['tela-cheia', 'tipografico'], editorial: ['tela-cheia', 'tipografico'], foto: ['tela-cheia', 'tipografico'], faixa: ['tela-cheia', 'tipografico'], texto: ['tela-cheia', 'tipografico'], nota: ['comunicado', 'comunicado'] };
export const modeloFixo = (modelo, temFoto) => CLASSICO[modelo] ? CLASSICO[modelo][temFoto ? 0 : 1] : modelo;

// Cada tipo de post tem sempre o mesmo layout (categorias de modelos.js); sem foto, vira o tipográfico
const LAYOUT = { notas: 'comunicado', avisos: 'comunicado' };
export function layoutDoTipo(cat, modelo, temFoto) {
  if (['plataforma', 'sorteio', 'comunicado'].includes(modelo)) return modelo;
  if (modelo === 'nota') return 'comunicado';
  const l = LAYOUT[cat] || 'tela-cheia';
  return l === 'comunicado' || temFoto ? l : 'tipografico';
}

// Transparência das faixas horizontais (0 = cor cheia, 1 = mais transparente), separada para a do texto e a da logo.
// Por peça ou guardada no cliente (marca.transp_texto / marca.transp_logo). Só aparece em arte com foto.
export function transparencia(valor, marca, campo) {
  const v = [valor, marca?.[campo]].find(x => x != null && x !== '' && !isNaN(Number(x)));
  return v == null ? 0 : Math.max(0, Math.min(1, Number(v)));
}
export const nomeTransp = v => v <= 0.02 ? 'Cor cheia' : `${Math.round(v * 100)}% transparente`;
export const alfaFaixa = v => 1 - 0.7 * v;

// Grade única das artes com foto, igual em todos os modelos: a foto tem sempre a mesma altura (logo o mesmo enquadramento),
// o texto termina sempre na mesma linha e os filetes têm sempre a mesma medida.
export const GRADE = {
  feed: { foto: 980, titulo: 100, apoio: 44 }, quadrado: { foto: 740, titulo: 88, apoio: 42 }, story: { foto: 1400, titulo: 116, apoio: 46 },
  filete: { w: 96, h: 6, acima: 44 }, pe: 56, desce: 80,
};
export const gradeDe = (W, H) => H === W ? GRADE.quadrado : H > W * 1.6 ? GRADE.story : GRADE.feed;

// Lugar do logo: no rodapé (padrão) ou onde a equipe puser. { x, y (centro, em fração da arte), esc (largura em fração), fx: 1 } ou { rodape: true }.
// Vale o da peça; sem ele, o guardado no cliente para aquele formato (marca.logo_lugar.feed/quadrado/story). Lugar sem fx é de antes do padrão fixo: não conta.
export function lugarLogo(valor, marca, formato = 'feed') {
  const l = [valor, marca?.logo_lugar?.[formato]].find(x => x && (x.rodape || (x.fx && x.x != null)));
  return !l || l.rodape ? null : l;
}
export const LUGARES_LOGO = [{ v: 'rodape', r: 'No rodapé' }, { v: 'esq', r: 'Topo à esquerda' }, { v: 'centro', r: 'Topo no centro' }, { v: 'dir', r: 'Topo à direita' }];
// lugar pronto no topo, fora da área que o app cobre no story
export function lugarPronto(v, logo, formato) {
  if (v === 'rodape' || !logo) return { rodape: true };
  const H = formato === 'story' ? 1920 : formato === 'quadrado' ? 1080 : 1350, t = cabe(logo, 280, 160), M = FAIXA.margem - 20;
  const cx = v === 'esq' ? M + t.w / 2 : v === 'dir' ? 1080 - M - t.w / 2 : 540, cy = (formato === 'story' ? 270 : M) + t.h / 2;
  return { x: cx / 1080, y: cy / H, esc: t.w / 1080, fx: 1 };
}

// Tira das opções tudo o que faria a arte sair do padrão (logo arrastado, posição, visual, camadas, fundo com véu)
export function aplicaPadrao(o) {
  const imagem = o.imagem || o.fundo || null;
  return { ...o, imagem, fundo: null, ajuste: { ...(o.imagem ? o.ajuste : o.ajusteFundo), suave: true }, modelo: modeloFixo(o.modelo || 'tipografico', !!imagem),
    logoLivre: null, logoLugar: lugarLogo(o.logoLivre, o.marca, o.formato), logoPos: '', camadas: null, variacao: '', botao: o.modelo === 'plataforma' ? o.botao : '', fixo: true };
}

const fonte = (peso, tam, fam) => `${peso} ${Math.round(tam)}px "${fam}"`;
function linhas(ctx, texto, larg) {
  const r = []; let a = '';
  for (const p of String(texto).split(/\s+/).filter(Boolean)) { const t = a ? a + ' ' + p : p; if (!a || ctx.measureText(t).width <= larg) a = t; else { r.push(a); a = p; } }
  if (a) r.push(a); return r;
}
const caixa = (ctx, x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fill(); };
const cabe = (img, w, h) => { const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight, e = Math.min(w / iw, h / ih); return { w: iw * e, h: ih * e }; };

// Parte do logo que some na cor da faixa (letras escuras em fundo escuro): se for muita, o logo ganha uma placa branca atrás.
// O arquivo do logo nunca é alterado. Medido no próprio canvas, então dá o mesmo resultado no painel e no servidor.
const medido = new WeakMap();
function somaNoFundo(ctx, logo, fundo, x, y, w, h) {
  let m = medido.get(logo); if (!m) medido.set(logo, m = {});
  if (m[fundo] != null) return m[fundo];
  let r = false;
  try {
    const T = ctx.getTransform(), a = T.a || 1, le = cor => { ctx.fillStyle = cor; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); ctx.drawImage(logo, x, y, w, h); return ctx.getImageData(Math.round(x * a), Math.round(y * a), Math.round(w * a), Math.round(h * a)).data; };
    const pr = le('#000000'), br = le('#ffffff'), lf = luz(fundo); let n = 0, some = 0;
    for (let i = 0; i < pr.length; i += 16) {
      if (br[i] - pr[i] > 60) continue; // transparente
      const l = luz('#' + [pr[i], pr[i + 1], pr[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('')); n++;
      if ((Math.max(l, lf) + 0.05) / (Math.min(l, lf) + 0.05) < 2) some++;
    }
    r = n > 0 && some / n > LIMITE_SOME;
  } catch { }
  m[fundo] = r; return r;
}
const LIMITE_SOME = 0.2;

// Rabisca no canvas na primeira vez: em arte com faixa transparente, chamar antes de desenhar o resto.
export function precisaPlaca(ctx, marca, logo) {
  if (!logo) return false;
  if (marca.logo_fundo === 'branco' || marca.logo_fundo === 'nenhum') return marca.logo_fundo === 'branco';
  const t = cabe(logo, FAIXA.logoW, FAIXA.logoH); return somaNoFundo(ctx, logo, corFundo(marca), 10, 10, t.w, t.h);
}

// Faixa de assinatura: filete, logo oficial à esquerda, assinatura da marca e, em convênios, o logo do parceiro à direita.
// o: { W, H, base, marca, logo, parceiro, fundo, tinta, linha, lugar (lugarLogo), alfa (0 a 1, faixa sobre foto) }
export function desenhaAssinatura(ctx, o) {
  const { W, H, base = 0, marca = {}, logo, parceiro } = o;
  const M = FAIXA.margem, y0 = topoFaixa(H, base), meio = y0 + FAIXA.h / 2;
  ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const fundo = o.fundo || corFundo(marca);
  const pinta = () => { ctx.save(); ctx.globalAlpha = o.alfa ?? 1; ctx.fillStyle = fundo; ctx.fillRect(0, y0, W, H - y0); ctx.restore(); };
  // decidido sempre pela cor da marca (não pela da peça), para o logo sair igual em todos os posts, inclusive no de pesar
  const placa = precisaPlaca(ctx, marca, logo);
  pinta();
  ctx.fillStyle = o.linha || corDestaque(marca); ctx.fillRect(0, y0, W, 3);
  let x = M, fim = W - M;
  if (logo && !o.lugar) {
    const p = placa ? 12 : 0, t = cabe(logo, FAIXA.logoW - 2 * p, FAIXA.logoH - 2 * p);
    if (p) { ctx.fillStyle = '#ffffff'; caixa(ctx, x, meio - t.h / 2 - p, t.w + 2 * p, t.h + 2 * p, 12); }
    ctx.drawImage(logo, x + p, meio - t.h / 2, t.w, t.h);
    x += t.w + 2 * p + 30;
  }
  if (parceiro) {
    const t = cabe(parceiro, 220, 72), w = t.w + 40, h = 104;
    ctx.fillStyle = '#ffffff'; caixa(ctx, fim - w, meio - h / 2, w, h, 14);
    ctx.drawImage(parceiro, fim - w + 20, meio - t.h / 2, t.w, t.h);
    fim -= w + 30;
  }
  const texto = String((logo ? marca.slogan || marca.rodape : marca.sigla || marca.nome) || '').trim();
  if (texto) {
    ctx.fillStyle = o.tinta || '#ffffff';
    let t = 42, l; for (; t >= 34; t -= 2) { ctx.font = fonte(600, t, FONTES.texto); l = linhas(ctx, texto, fim - x); if (l.length === 1 || (t <= 36 && l.length <= 2)) break; }
    l = l.slice(0, 2); const lh = t * 1.2; t = Math.max(t, 34);
    l.forEach((s, i) => ctx.fillText(s, x, meio + t * 0.35 + (i - (l.length - 1) / 2) * lh));
  }
  // logo movido pela equipe: mesmo arquivo, em outro lugar; a faixa fica com a assinatura
  if (logo && o.lugar) {
    const r = (logo.height || logo.naturalHeight) / (logo.width || logo.naturalWidth), p = placa ? 14 : 0;
    let w = W * Math.max(0.06, Math.min(0.6, Number(o.lugar.esc) || 0.2)); if (w * r > H * 0.4) w = H * 0.4 / r;
    const lim = (v, a, b) => Math.max(a, Math.min(b, v)), hh = w * r;
    const lx = lim(W * o.lugar.x - w / 2, p, W - w - p), ly = lim(H * o.lugar.y - hh / 2, p, H - hh - p);
    if (p) { ctx.fillStyle = '#ffffff'; caixa(ctx, lx - p, ly - p, w + 2 * p, hh + 2 * p, 14); }
    else { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; }
    ctx.drawImage(logo, lx, ly, w, hh);
  }
  ctx.restore();
}

// Marca de imagem gerada por IA gravada no arquivo (só detecta quando o programa deixou a marca; o WhatsApp costuma apagar)
export async function pareceIA(arquivo) {
  try {
    const b = typeof arquivo === 'string' ? await (await fetch(arquivo)).blob() : arquivo;
    const t = new TextDecoder('latin1').decode(await b.slice(0, 1024 * 1024).arrayBuffer());
    return /trainedAlgorithmicMedia|Made with Google AI|Midjourney|DALL.?E|OpenAI|Stable Diffusion|Adobe Firefly/i.test(t);
  } catch { return false; }
}
export const AVISO_IA = 'Esta imagem tem marca de gerada por IA. O padrão dos clientes pede foto real.';
