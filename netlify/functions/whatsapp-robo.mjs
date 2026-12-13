// Robô de posts no WhatsApp da empresa (webhook da API oficial da Meta).
// Quando um cliente pede um post ("gui, cria um post do novo convênio...", "nota de repúdio sobre...",
// "faleceu o associado..."), o robô entende o pedido, monta o post modelo na marca do cliente e,
// conforme a marca (campo modo_robo):
//   fila     → guarda na fila da área Mídia e avisa o cliente que recebeu (padrão)
//   devolver → responde na hora com a arte e a legenda
//   ambos    → responde com o modelo e também deixa na fila
// Mensagens que não são pedido de post são ignoradas (a equipe atende normalmente).
//
// Variáveis da hospedagem: WHATSAPP_TOKEN, WHATSAPP_PHONE_ID, WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET,
// PAINEL_CHAVE (senha que o painel usa para buscar a fila), opcionais ROBO_MODO, PESAR_NUMEROS (só atende estes números).
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env, loja, montaPost, ePedido, textoResposta, baixaMidia, mandaPost, envia } from '../robo/nucleo.mjs';

function assinaturaOk(corpo, cab) {
  const seg = env('WHATSAPP_APP_SECRET');
  if (!seg) return true; // sem segredo configurado, aceita (só nos primeiros testes)
  if (!cab?.startsWith('sha256=')) return false;
  const esperado = Buffer.from('sha256=' + createHmac('sha256', seg).update(corpo).digest('hex'));
  const veio = Buffer.from(cab);
  return esperado.length === veio.length && timingSafeEqual(esperado, veio);
}

const vistos = new Set();
async function atende(msg, contato) {
  if (vistos.has(msg.id)) return; vistos.add(msg.id); if (vistos.size > 500) vistos.clear();
  const de = msg.from;
  const texto = msg.type === 'text' ? msg.text?.body : msg.type === 'image' ? msg.image?.caption : '';
  if (!texto || !ePedido(texto)) return;
  const permitidos = (env('ROBO_NUMEROS') || env('PESAR_NUMEROS')).split(',').map(n => n.replace(/\D/g, '')).filter(Boolean);
  if (permitidos.length && !permitidos.some(n => de.endsWith(n.slice(-8)))) return;
  const foto = msg.type === 'image' && msg.image?.id ? await baixaMidia(msg.image.id).catch(() => null) : null;
  const post = await montaPost({ texto, numero: de, foto });
  const modo = post.marca.modo_robo || env('ROBO_MODO') || 'fila';
  if (modo === 'fila' || modo === 'ambos') {
    const id = `${Date.now()}-${String(msg.id).slice(-10).replace(/\W/g, '')}`;
    await loja().setJSON('fila/' + id, {
      id, criado_em: new Date().toISOString(), de, nome: contato?.profile?.name || '', tipo: post.pedido.tipo, nomeTipo: post.pedido.nomeTipo,
      tabela: post.tabela, registro: { ...post.registro, ...(post.tabela === 'crm_artes' ? { foto: post.fotoReduzida } : { imagem: post.fotoReduzida }) },
      legenda: post.legenda, miniatura: post.miniatura, faltando: post.pedido.faltando, marca_nome: post.marca.nome || '',
    });
  }
  if (modo === 'devolver' || modo === 'ambos') {
    const imgs = [post.png.feed, post.png.story].filter(Boolean);
    await mandaPost(de, imgs, post.legenda);
  }
  await envia(de, { type: 'text', text: { body: textoResposta(post.pedido, modo === 'fila' ? 'fila' : 'devolver', post.marca) } });
}

export default async (req) => {
  const url = new URL(req.url);
  if (req.method === 'GET') {
    if (url.searchParams.get('hub.mode') === 'subscribe') {
      const ok = env('WHATSAPP_VERIFY_TOKEN') && url.searchParams.get('hub.verify_token') === env('WHATSAPP_VERIFY_TOKEN');
      return ok ? new Response(url.searchParams.get('hub.challenge') || '', { status: 200 }) : new Response('token inválido', { status: 403 });
    }
    // teste no navegador: /api/whatsapp-robo?previa=gui, cria um post do novo convênio com a Farmácia X, 10% de desconto
    const t = url.searchParams.get('previa');
    if (t) {
      const post = await montaPost({ texto: t.slice(0, 2000) });
      const buf = url.searchParams.get('formato') === 'story' && post.png.story ? post.png.story : post.png.feed;
      return new Response(buf, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'X-Tipo-Post': encodeURIComponent(post.pedido.nomeTipo) } });
    }
    return new Response('Robô de posts ativo.', { status: 200 });
  }
  if (req.method !== 'POST') return new Response('', { status: 405 });
  const corpo = await req.text();
  if (!assinaturaOk(corpo, req.headers.get('x-hub-signature-256'))) return new Response('assinatura inválida', { status: 401 });
  let dados; try { dados = JSON.parse(corpo); } catch { return new Response('', { status: 400 }); }
  const valores = (dados.entry || []).flatMap(e => (e.changes || []).map(c => c.value || {}));
  const msgs = valores.flatMap(v => (v.messages || []).map(m => [m, (v.contacts || []).find(c => c.wa_id === m.from)]));
  if (msgs.length && (!env('WHATSAPP_TOKEN') || !env('WHATSAPP_PHONE_ID'))) { console.error('robo: falta WHATSAPP_TOKEN ou WHATSAPP_PHONE_ID'); return new Response('ok'); }
  for (const [m, c] of msgs) { try { await atende(m, c); } catch (e) { console.error('robo:', e.message); } }
  return new Response('ok', { status: 200 }); // sempre 200 para a Meta não reenviar
};

// /api/whatsapp-pesar continua funcionando (endereço do primeiro robô)
export const config = { path: ['/api/whatsapp-robo', '/api/whatsapp-pesar'] };
