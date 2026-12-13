// Robô de artes de pesar no WhatsApp da empresa.
// O WhatsApp (API oficial da Meta) avisa este endereço a cada mensagem recebida.
// Se a mensagem for um aviso de falecimento, o robô lê os dados, monta a arte (feed e story)
// com a identidade do cliente e responde na mesma conversa com as imagens e a legenda.
// Mensagens comuns são ignoradas (a equipe continua atendendo normalmente).
//
// Variáveis no painel da hospedagem (Site configuration > Environment variables):
//   WHATSAPP_TOKEN        token de acesso permanente (usuário do sistema da Meta)
//   WHATSAPP_PHONE_ID     ID do número de telefone (Phone number ID)
//   WHATSAPP_VERIFY_TOKEN palavra secreta escolhida por vocês para ligar o webhook
//   WHATSAPP_APP_SECRET   chave secreta do app (confere se o aviso veio mesmo da Meta)
//   PESAR_NUMEROS         (opcional) só atende estes números, separados por vírgula
//   PESAR_APROVADOR       (opcional) número que também recebe a arte para aprovar
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extrai, legenda, achaMarca, pareceNotaDePesar } from '../../admin/js/pesar/extrai.js';
import { desenhaArte, FONTES } from '../../admin/js/pesar/arte.js';

const GRAPH = 'https://graph.facebook.com/' + (process.env.WHATSAPP_GRAPH_VERSION || 'v23.0');
const env = k => (process.env[k] || '').trim();

// acha arquivos incluídos (fontes e marcas) onde quer que a hospedagem os coloque
function acha(rel) {
  const aqui = (() => { try { return dirname(fileURLToPath(import.meta.url)); } catch { return process.cwd(); } })();
  const bases = [process.env.LAMBDA_TASK_ROOT, process.cwd(), aqui, join(aqui, '..'), join(aqui, '../..'), join(aqui, '../../..')].filter(Boolean);
  for (const b of bases) { const p = join(b, rel); if (existsSync(p)) return p; }
  return null;
}

let pronto = false;
function preparaFontes() {
  if (pronto) return; pronto = true;
  const pasta = acha('admin/fontes');
  if (!pasta) { console.warn('pesar: pasta de fontes não encontrada'); return; }
  const fam = { Cormorant: FONTES.nome, DMSans: FONTES.texto, Montserrat: FONTES.titulo };
  for (const f of readdirSync(pasta)) if (f.endsWith('.ttf')) GlobalFonts.registerFromPath(join(pasta, f), fam[f.split('-')[0]]);
}

function marcas() {
  const p = acha('netlify/pesar/marcas.json');
  try { return p ? JSON.parse(readFileSync(p, 'utf8')) : []; } catch (e) { console.error('pesar: marcas.json inválido', e); return []; }
}

async function imagem(src) {
  if (!src) return null;
  try {
    if (Buffer.isBuffer(src)) return await loadImage(src);
    const m = String(src).match(/^data:[^;]+;base64,(.+)$/);
    return await loadImage(m ? Buffer.from(m[1], 'base64') : src);
  } catch { return null; }
}

export async function gerarArtes({ texto, numero = '', foto = null, hoje = new Date() }) {
  preparaFontes();
  const lista = marcas();
  const marca = achaMarca(texto, lista, numero) || lista.find(m => m.padrao) || lista[0] || { nome: '', cor1: '#1f2a37', cor2: '#c8b38a', estilo: 'classico' };
  // horário de Brasília para "hoje/amanhã"
  const br = new Date(hoje.toLocaleString('en-US', { timeZone: 'America/Campo_Grande' }));
  const dados = extrai(texto, { hoje: br });
  const [logo, img] = await Promise.all([imagem(marca.logo), imagem(foto)]);
  const novoCanvas = (w, h) => createCanvas(w, h);
  const png = formato => {
    const c = createCanvas(10, 10);
    desenhaArte({ canvas: c, formato, dados, marca, logo, foto: img, novoCanvas });
    return c.toBuffer('image/png');
  };
  return { dados, marca, legenda: legenda(dados, marca), feed: png('feed'), story: png('story') };
}

// ---------- WhatsApp ----------
async function api(caminho, corpo, json = true) {
  const r = await fetch(GRAPH + caminho, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env('WHATSAPP_TOKEN'), ...(json ? { 'Content-Type': 'application/json' } : {}) },
    body: json ? JSON.stringify(corpo) : corpo,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`WhatsApp ${r.status}: ${JSON.stringify(d.error || d).slice(0, 300)}`);
  return d;
}
async function sobeImagem(buf, nome) {
  const fd = new FormData();
  fd.append('messaging_product', 'whatsapp');
  fd.append('type', 'image/png');
  fd.append('file', new Blob([buf], { type: 'image/png' }), nome);
  return (await api(`/${env('WHATSAPP_PHONE_ID')}/media`, fd, false)).id;
}
const envia = (para, msg) => api(`/${env('WHATSAPP_PHONE_ID')}/messages`, { messaging_product: 'whatsapp', recipient_type: 'individual', to: para, ...msg });
async function baixaMidia(id) {
  const auth = { Authorization: 'Bearer ' + env('WHATSAPP_TOKEN') };
  const info = await (await fetch(`${GRAPH}/${id}`, { headers: auth })).json();
  if (!info.url) return null;
  return Buffer.from(await (await fetch(info.url, { headers: auth })).arrayBuffer());
}

function assinaturaOk(corpo, cab) {
  const seg = env('WHATSAPP_APP_SECRET');
  if (!seg) return true; // sem segredo configurado, aceita (só para os primeiros testes)
  if (!cab?.startsWith('sha256=')) return false;
  const esperado = Buffer.from('sha256=' + createHmac('sha256', seg).update(corpo).digest('hex'));
  const veio = Buffer.from(cab);
  return esperado.length === veio.length && timingSafeEqual(esperado, veio);
}

const vistos = new Set(); // evita responder duas vezes se a Meta reenviar o mesmo aviso
const FALTA = { nome: 'o nome', velorio_local: 'o local do velório', sepult_local: 'o local do sepultamento' };

async function atende(msg) {
  if (vistos.has(msg.id)) return; vistos.add(msg.id); if (vistos.size > 500) vistos.clear();
  const de = msg.from;
  const texto = msg.type === 'text' ? msg.text?.body : msg.type === 'image' ? msg.image?.caption : '';
  if (!texto || !pareceNotaDePesar(texto)) return;
  const permitidos = env('PESAR_NUMEROS').split(',').map(n => n.replace(/\D/g, '')).filter(Boolean);
  if (permitidos.length && !permitidos.some(n => de.endsWith(n.slice(-8)))) return;
  const foto = msg.type === 'image' && msg.image?.id ? await baixaMidia(msg.image.id).catch(() => null) : null;
  const arte = await gerarArtes({ texto, numero: de, foto });
  const nome = (arte.dados.nome || 'arte').replace(/[^\wÀ-ÿ]+/g, '-');
  const [idFeed, idStory] = await Promise.all([sobeImagem(arte.feed, `pesar-${nome}-feed.png`), sobeImagem(arte.story, `pesar-${nome}-story.png`)]);
  const destinos = [de, ...env('PESAR_APROVADOR').split(',').map(n => n.replace(/\D/g, '')).filter(n => n && n !== de)];
  for (const para of destinos) {
    try {
      await envia(para, { type: 'image', image: { id: idFeed, caption: arte.legenda.slice(0, 1024) } });
      await envia(para, { type: 'image', image: { id: idStory, caption: 'Versão para story' } });
      const falta = arte.dados.faltando.map(k => FALTA[k]);
      await envia(para, { type: 'text', text: { body:
        (falta.length ? `⚠️ Não encontrei ${falta.join(', ')} na mensagem. ` : '✅ Arte pronta. ') +
        `Confira os dados (cliente: ${arte.marca.nome || 'padrão'}). Para corrigir, mande a mensagem de novo já corrigida que eu refaço a arte. Para incluir foto, mande a foto com o texto na legenda.` } });
    } catch (e) { console.error('pesar: falha ao enviar para', para.slice(-4), e.message); }
  }
}

export default async (req) => {
  const url = new URL(req.url);
  if (req.method === 'GET') {
    // ligação do webhook com a Meta
    if (url.searchParams.get('hub.mode') === 'subscribe') {
      const ok = env('WHATSAPP_VERIFY_TOKEN') && url.searchParams.get('hub.verify_token') === env('WHATSAPP_VERIFY_TOKEN');
      return ok ? new Response(url.searchParams.get('hub.challenge') || '', { status: 200 }) : new Response('token inválido', { status: 403 });
    }
    // teste rápido no navegador: /api/whatsapp-pesar?previa=Faleceu hoje o associado Fulano...
    const t = url.searchParams.get('previa');
    if (t) {
      const arte = await gerarArtes({ texto: t.slice(0, 2000) });
      return new Response(url.searchParams.get('formato') === 'story' ? arte.story : arte.feed, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' } });
    }
    return new Response('Robô de artes de pesar ativo.', { status: 200 });
  }
  if (req.method !== 'POST') return new Response('', { status: 405 });
  const corpo = await req.text();
  if (!assinaturaOk(corpo, req.headers.get('x-hub-signature-256'))) return new Response('assinatura inválida', { status: 401 });
  let dados; try { dados = JSON.parse(corpo); } catch { return new Response('', { status: 400 }); }
  const msgs = (dados.entry || []).flatMap(e => (e.changes || []).flatMap(c => c.value?.messages || []));
  if (msgs.length && (!env('WHATSAPP_TOKEN') || !env('WHATSAPP_PHONE_ID'))) { console.error('pesar: falta WHATSAPP_TOKEN ou WHATSAPP_PHONE_ID'); return new Response('ok'); }
  for (const m of msgs) { try { await atende(m); } catch (e) { console.error('pesar:', e.message); } }
  return new Response('ok', { status: 200 }); // sempre 200 para a Meta não reenviar
};

export const config = { path: '/api/whatsapp-pesar' };
