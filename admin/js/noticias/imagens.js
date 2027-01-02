// Logos e banco de imagens de cada cliente (aba Mídia > Logos e imagens).
// Logo: PNG sem fundo. Se o arquivo vier com fundo liso (branco, preto ou de uma cor só), o fundo é tirado aqui no navegador, sem custo.
// Imagens boas (sede, equipe, produtos, eventos) ficam guardadas por cliente para usar nos posts.
import { sb, q } from '../supa.js';

export const T_IMG = 'crm_midia_imagens';
export const MAX_IMAGENS = 24;

export function carregaImg(src) { return new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; }); }
const leArquivo = f => new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = falha; r.readAsDataURL(f); });

// reduz e converte (aceita File ou dataURL)
export async function reduz(arqOuSrc, max = 1080, tipo = 'image/jpeg', qual = 0.8) {
  const src = typeof arqOuSrc === 'string' ? arqOuSrc : await leArquivo(arqOuSrc);
  const img = await carregaImg(src);
  const e = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(tipo, qual);
}

// Tira o fundo liso: preenche a partir das bordas tudo o que tem a cor da borda (tolerância) e deixa transparente.
// Devolve { src, tirou } — tirou=false quando o logo já era transparente ou a borda não é lisa.
export async function tiraFundo(arqOuSrc, max = 800) {
  const src = typeof arqOuSrc === 'string' ? arqOuSrc : await leArquivo(arqOuSrc);
  const img = await carregaImg(src);
  const e = Math.min(1, max / Math.max(img.width, img.height));
  const W = Math.max(1, Math.round(img.width * e)), H = Math.max(1, Math.round(img.height * e));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, W, H);
  const dados = x.getImageData(0, 0, W, H), d = dados.data;
  // borda: já transparente? cor parecida em toda a volta?
  const borda = [];
  for (let i = 0; i < W; i += Math.max(1, W >> 6)) borda.push(i, (H - 1) * W + i);
  for (let j = 0; j < H; j += Math.max(1, H >> 6)) borda.push(j * W, j * W + W - 1);
  const transp = borda.filter(p => d[p * 4 + 3] < 20).length / borda.length;
  if (transp > 0.6) return { src: c.toDataURL('image/png'), tirou: false };
  const media = [0, 1, 2].map(k => borda.reduce((s, p) => s + d[p * 4 + k], 0) / borda.length);
  const dist = p => Math.abs(d[p * 4] - media[0]) + Math.abs(d[p * 4 + 1] - media[1]) + Math.abs(d[p * 4 + 2] - media[2]);
  const lisa = borda.filter(p => dist(p) < 60).length / borda.length;
  if (lisa < 0.85) return { src: c.toDataURL('image/png'), tirou: false };
  const tol = 70, visto = new Uint8Array(W * H), fila = [];
  for (const p of borda) if (!visto[p] && dist(p) < tol) { visto[p] = 1; fila.push(p); }
  for (let i = 0; i < W; i++) for (const p of [i, (H - 1) * W + i]) if (!visto[p] && dist(p) < tol) { visto[p] = 1; fila.push(p); }
  for (let j = 0; j < H; j++) for (const p of [j * W, j * W + W - 1]) if (!visto[p] && dist(p) < tol) { visto[p] = 1; fila.push(p); }
  while (fila.length) {
    const p = fila.pop(), px = p % W, py = (p - px) / W;
    for (const n of [px > 0 ? p - 1 : -1, px < W - 1 ? p + 1 : -1, py > 0 ? p - W : -1, py < H - 1 ? p + W : -1]) {
      if (n >= 0 && !visto[n] && dist(n) < tol) { visto[n] = 1; fila.push(n); }
    }
  }
  // borda suave: pixel de fora some; vizinho de fora fica meio transparente
  for (let p = 0; p < W * H; p++) {
    if (visto[p]) { d[p * 4 + 3] = 0; continue; }
    const px = p % W;
    if ((px > 0 && visto[p - 1]) || (px < W - 1 && visto[p + 1]) || (p >= W && visto[p - W]) || (p < W * (H - 1) && visto[p + W])) d[p * 4 + 3] = Math.min(d[p * 4 + 3], 150);
  }
  x.putImageData(dados, 0, 0);
  // recorta a sobra transparente
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let p = 0; p < W * H; p++) if (d[p * 4 + 3] > 20) { const px = p % W, py = (p - px) / W; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
  if (x1 <= x0 || y1 <= y0) return { src: c.toDataURL('image/png'), tirou: false };
  const r = document.createElement('canvas'); r.width = x1 - x0 + 1; r.height = y1 - y0 + 1;
  r.getContext('2d').drawImage(c, x0, y0, r.width, r.height, 0, 0, r.width, r.height);
  return { src: r.toDataURL('image/png'), tirou: true };
}

// ---------- banco de imagens ----------
export async function listaImagens(marca) {
  if (!marca?.id) return [];
  try { return await q(sb.from(T_IMG).select('*').eq('marca_id', marca.id).order('criado_em', { ascending: false })); } catch { return []; }
}
export async function salvaImagem(marca, arq, tipo = 'foto') {
  const imagem = await reduz(arq, 1080, 'image/jpeg', 0.78);
  return q(sb.from(T_IMG).insert({ marca_id: marca.id, marca_nome: marca.nome || '', nome: (arq.name || 'imagem').replace(/\.[^.]+$/, '').slice(0, 60), tipo, imagem }).select().single());
}
export async function apagaImagem(id) { return q(sb.from(T_IMG).delete().eq('id', id)); }
