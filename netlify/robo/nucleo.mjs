// Núcleo do robô de posts do WhatsApp (servidor): fontes, marcas, fila e API oficial do WhatsApp.
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import { getStore } from '@netlify/blobs';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONTES } from '../../admin/js/pesar/arte.js';
import { achaMarca } from '../../admin/js/pesar/extrai.js';
import { gerarPost, ePedido, textoResposta } from '../../admin/js/robo/gera.js';

export { ePedido, textoResposta };
export const env = k => (process.env[k] || '').trim();
const GRAPH = () => 'https://graph.facebook.com/' + (env('WHATSAPP_GRAPH_VERSION') || 'v23.0');

function acha(rel) {
  const aqui = (() => { try { return dirname(fileURLToPath(import.meta.url)); } catch { return process.cwd(); } })();
  const bases = [process.env.LAMBDA_TASK_ROOT, process.cwd(), aqui, join(aqui, '..'), join(aqui, '../..'), join(aqui, '../../..')].filter(Boolean);
  for (const b of bases) { const p = join(b, rel); if (existsSync(p)) return p; }
  return null;
}
let fontes = false;
function preparaFontes() {
  if (fontes) return; fontes = true;
  const pasta = acha('admin/fontes');
  if (!pasta) return console.warn('robo: pasta de fontes não encontrada');
  const fam = { Cormorant: FONTES.nome, DMSans: FONTES.texto, Montserrat: FONTES.titulo };
  for (const f of readdirSync(pasta)) if (f.endsWith('.ttf')) GlobalFonts.registerFromPath(join(pasta, f), fam[f.split('-')[0]]);
}

// ---------- armazenamento (fila e marcas) ----------
// Em testes locais, globalThis.__lojaRobo substitui o armazenamento da hospedagem.
export function loja() { return globalThis.__lojaRobo || getStore({ name: 'robo-posts', consistency: 'strong' }); }

export async function marcas() {
  try { const m = await loja().get('config/marcas', { type: 'json' }); if (Array.isArray(m) && m.length) return m; } catch (e) { console.warn('robo: marcas da loja', e.message); }
  const p = acha('netlify/robo/marcas.json');
  try { return p ? JSON.parse(readFileSync(p, 'utf8')) : []; } catch { return []; }
}

export async function imagem(src) {
  if (!src) return null;
  try {
    if (Buffer.isBuffer(src)) return await loadImage(src);
    const m = String(src).match(/^data:[^;]+;base64,(.+)$/);
    return await loadImage(m ? Buffer.from(m[1], 'base64') : src);
  } catch { return null; }
}
const reduzido = (img, max, q = 80) => {
  const e = Math.min(1, max / Math.max(img.width, img.height));
  const c = createCanvas(Math.round(img.width * e), Math.round(img.height * e)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return 'data:image/jpeg;base64,' + c.toBuffer('image/jpeg', q).toString('base64');
};

// Do texto do cliente até o post pronto
export async function montaPost({ texto, numero = '', foto = null, hoje = new Date() }) {
  preparaFontes();
  const lista = await marcas();
  const marca = achaMarca(texto, lista, numero) || lista.find(m => m.padrao) || lista[0] || { nome: '', cor1: '#1f2a37', cor2: '#c8b38a' };
  const br = new Date(hoje.toLocaleString('en-US', { timeZone: 'America/Campo_Grande' }));
  const [logo, img] = await Promise.all([imagem(marca.logo), imagem(foto)]);
  const r = gerarPost({ texto, marca, logo, imagem: img, novoCanvas: (w, h) => createCanvas(w, h), hoje: br });
  const png = {}; for (const [k, c] of Object.entries(r.artes)) png[k] = c.toBuffer('image/png');
  const mini = createCanvas(324, 405); mini.getContext('2d').drawImage(r.artes.feed, 0, 0, 324, 405);
  return { ...r, marca, png, miniatura: 'data:image/jpeg;base64,' + mini.toBuffer('image/jpeg', 72).toString('base64'), fotoReduzida: img ? reduzido(img, 1080) : null };
}

// ---------- WhatsApp (API oficial da Meta) ----------
async function api(caminho, corpo, json = true) {
  const r = await fetch(GRAPH() + caminho, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env('WHATSAPP_TOKEN'), ...(json ? { 'Content-Type': 'application/json' } : {}) },
    body: json ? JSON.stringify(corpo) : corpo,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`WhatsApp ${r.status}: ${d.error?.message || JSON.stringify(d).slice(0, 200)}`); e.codigo = d.error?.code; throw e; }
  return d;
}
export async function sobeImagem(buf, nome) {
  const fd = new FormData();
  fd.append('messaging_product', 'whatsapp'); fd.append('type', 'image/png');
  fd.append('file', new Blob([buf], { type: 'image/png' }), nome);
  return (await api(`/${env('WHATSAPP_PHONE_ID')}/media`, fd, false)).id;
}
export const envia = (para, msg) => api(`/${env('WHATSAPP_PHONE_ID')}/messages`, { messaging_product: 'whatsapp', recipient_type: 'individual', to: para, ...msg });
export async function baixaMidia(id) {
  const auth = { Authorization: 'Bearer ' + env('WHATSAPP_TOKEN') };
  const info = await (await fetch(`${GRAPH()}/${id}`, { headers: auth })).json();
  if (!info.url) return null;
  return Buffer.from(await (await fetch(info.url, { headers: auth })).arrayBuffer());
}
// Manda imagens + legenda para um número
export async function mandaPost(para, imagens, legenda) {
  const ids = await Promise.all(imagens.map((b, i) => sobeImagem(b, `post-${i + 1}.png`)));
  for (let i = 0; i < ids.length; i++) await envia(para, { type: 'image', image: { id: ids[i], caption: i === 0 ? String(legenda || '').slice(0, 1024) : 'Versão para story' } });
}
// Erro 131047: passou de 24 h desde a última mensagem do cliente (só com modelo aprovado, que é pago)
export const foraDaJanela = e => e?.codigo === 131047 || /131047|re-engagement|24 hours/i.test(e?.message || '');
