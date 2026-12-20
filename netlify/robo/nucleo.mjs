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
  const fam = { Cormorant: FONTES.nome, DMSans: FONTES.texto, Montserrat: FONTES.titulo, Oswald: FONTES.condensada };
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
    // logo fixo do repositório (admin/img/marcas/...): lê o arquivo que vai junto com a função
    if (/^\/?admin\/img\//.test(String(src))) { const arq = acha(String(src).replace(/^\//, '')); return arq ? await loadImage(readFileSync(arq)) : null; }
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
export async function sobeImagem(buf, nome, conta) {
  const fd = new FormData();
  fd.append('messaging_product', 'whatsapp'); fd.append('type', 'image/png');
  fd.append('file', new Blob([buf], { type: 'image/png' }), nome);
  return (await api(`/${conta || env('WHATSAPP_PHONE_ID')}/media`, fd, false)).id;
}
// conta = phone_number_id do número que fala (cada cliente pode ter o seu); padrão: WHATSAPP_PHONE_ID
export const envia = (para, msg, conta) => api(`/${conta || env('WHATSAPP_PHONE_ID')}/messages`, { messaging_product: 'whatsapp', recipient_type: 'individual', to: para, ...msg });
export async function baixaMidia(id) {
  const auth = { Authorization: 'Bearer ' + env('WHATSAPP_TOKEN') };
  const info = await (await fetch(`${GRAPH()}/${id}`, { headers: auth })).json();
  if (!info.url) return null;
  return Buffer.from(await (await fetch(info.url, { headers: auth })).arrayBuffer());
}
// Manda imagens + legenda para um número
export async function mandaPost(para, imagens, legenda, conta) {
  const ids = await Promise.all(imagens.map((b, i) => sobeImagem(b, `post-${i + 1}.png`, conta)));
  for (let i = 0; i < ids.length; i++) await envia(para, { type: 'image', image: { id: ids[i], caption: i === 0 ? String(legenda || '').slice(0, 1024) : 'Versão para story' } }, conta);
}
// Erro 131047: passou de 24 h desde a última mensagem do cliente (só com modelo aprovado, que é pago)
export const foraDaJanela = e => e?.codigo === 131047 || /131047|re-engagement|24 hours/i.test(e?.message || '');

// ---------- conversas (caixa de atendimento do painel) ----------
// Cada conversa fica em conversa/<conta>/<telefone>: últimas 200 mensagens, quem é, não lidas e
// a hora da última mensagem do cliente (para saber se ainda está dentro das 24 h grátis).
const limpaTel = t => String(t || '').replace(/\D/g, '').slice(0, 15);
const limpaConta = c => String(c || env('WHATSAPP_PHONE_ID') || 'principal').replace(/[^\w-]/g, '').slice(0, 33) || 'principal';
export const chaveConversa = (conta, tel) => `conversa/${limpaConta(conta)}/${limpaTel(tel)}`;

export async function guardaMensagem({ conta, tel, nome, direcao, texto, tipo = 'text', id, quando, por }) {
  tel = limpaTel(tel); if (!tel) return null;
  const L = loja(), k = chaveConversa(conta, tel);
  const c = (await L.get(k, { type: 'json' }).catch(() => null)) || { conta: limpaConta(conta), tel, nome: '', nao_lidas: 0, msgs: [] };
  if (id && c.msgs.some(m => m.id === id)) return c; // a Meta pode mandar o mesmo aviso duas vezes
  const agora = quando || new Date().toISOString();
  c.msgs.push({ id: id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, direcao, texto: String(texto || '').slice(0, 4000), tipo, quando: agora, ...(por ? { por } : {}) });
  if (c.msgs.length > 200) c.msgs = c.msgs.slice(-200);
  if (nome) c.nome = String(nome).slice(0, 80);
  if (direcao === 'entrada') { c.nao_lidas = (c.nao_lidas || 0) + 1; c.ultima_entrada = agora; }
  else if (por !== 'robô' && por !== 'resposta automática') c.nao_lidas = 0; // alguém da equipe respondeu
  c.atualizado = agora; c.ultima = c.msgs.at(-1).texto.slice(0, 140); c.ultima_direcao = direcao;
  await L.setJSON(k, c);
  return c;
}
export async function marcaStatus(conta, tel, id, status, erro) {
  const L = loja(), k = chaveConversa(conta, tel);
  const c = await L.get(k, { type: 'json' }).catch(() => null);
  const m = c?.msgs.find(x => x.id === id); if (!m) return;
  m.status = status; if (erro) m.erro = String(erro).slice(0, 200);
  await L.setJSON(k, c);
}

// Texto legível de qualquer tipo de mensagem do WhatsApp
export function textoDaMensagem(m) {
  switch (m.type) {
    case 'text': return m.text?.body || '';
    case 'image': return m.image?.caption ? `[foto] ${m.image.caption}` : '[foto]';
    case 'video': return m.video?.caption ? `[vídeo] ${m.video.caption}` : '[vídeo]';
    case 'audio': return '[áudio]';
    case 'document': return `[documento] ${m.document?.filename || ''}`.trim();
    case 'sticker': return '[figurinha]';
    case 'location': return `[localização] ${m.location?.name || ''} ${m.location?.latitude || ''},${m.location?.longitude || ''}`.trim();
    case 'contacts': return '[contato] ' + (m.contacts || []).map(c => c.name?.formatted_name).filter(Boolean).join(', ');
    case 'button': return m.button?.text || '[botão]';
    case 'interactive': return m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || '[resposta]';
    case 'reaction': return `[reagiu ${m.reaction?.emoji || ''}]`;
    default: return `[${m.type || 'mensagem'}]`;
  }
}

// ---------- saúde das integrações ----------
// saude/estado guarda a última vez que cada coisa funcionou e os últimos erros. O painel e a rotina de
// hora em hora leem daqui para avisar a equipe quando algo precisa de correção.
export async function registra(evento, detalhe = {}) {
  const L = loja();
  const s = (await L.get('saude/estado', { type: 'json' }).catch(() => null)) || { erros: [] };
  const agora = new Date().toISOString();
  if (evento === 'erro') { s.erros = [{ quando: agora, ...detalhe }, ...(s.erros || [])].slice(0, 30); }
  else s[evento] = agora;
  await L.setJSON('saude/estado', s).catch(e => console.warn('robo: saude', e.message));
}

async function graphGet(caminho, token) {
  const r = await fetch(GRAPH() + caminho, { headers: { Authorization: 'Bearer ' + token } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error?.message || `erro ${r.status}`); e.codigo = d.error?.code; throw e; }
  return d;
}

// Confere tudo e devolve a lista de avisos: { nivel: 'erro'|'aviso'|'ok', area, texto, dica }
export async function verificaSaude() {
  const out = [], add = (nivel, area, texto, dica = '') => out.push({ nivel, area, texto, dica });
  const s = (await loja().get('saude/estado', { type: 'json' }).catch(() => null)) || { erros: [] };
  const horas = iso => iso ? (Date.now() - new Date(iso).getTime()) / 36e5 : Infinity;

  // Números ligados por QR (conector)
  const ender = await loja().get('conector/endereco', { type: 'json' }).catch(() => null);
  if (env('CONECTOR_CHAVE') && ender?.visto && horas(ender.visto) > 0.5)
    add('erro', 'Conector', `O conector não dá sinal há ${Math.round(horas(ender.visto) * 60)} minutos.`, 'O computador do conector desligou, dormiu ou ficou sem internet. Ligue e rode de novo o "iniciar" do conector.');
  if (env('CONECTOR_URL') || ender?.url) {
    try {
      const { sessoes = [] } = await conector('/sessoes');
      if (!sessoes.length) add('aviso', 'WhatsApp (QR)', 'Nenhum número conectado ainda.', 'Em Atendimento > Números, clique em "Conectar número" e leia o QR com o celular.');
      for (const x of sessoes) {
        if (x.status === 'conectado') add('ok', 'WhatsApp (QR)', `${x.nome}: conectado${x.numero ? ' (' + x.numero + ')' : ''}.`);
        else if (x.status === 'aguardando_qr') add('aviso', 'WhatsApp (QR)', `${x.nome}: esperando a leitura do QR.`, 'Abra Atendimento > Números e leia o QR no celular (WhatsApp > Aparelhos conectados).');
        else add('erro', 'WhatsApp (QR)', `${x.nome}: ${x.status === 'reconectando' ? 'caiu e está tentando reconectar' : 'desconectado'}.${x.erro ? ' ' + x.erro : ''}`, 'Se não voltar em alguns minutos, conecte de novo lendo o QR. Confira se o celular tem internet.');
      }
    } catch (e) { add('erro', 'WhatsApp (QR)', 'O conector não respondeu: ' + e.message, 'Confira se o computador do conector está ligado e com internet.'); }
  }

  // WhatsApp (API oficial, opcional quando se usa o conector por QR)
  const faltam = ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_ID', 'WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_APP_SECRET'].filter(k => !env(k));
  if (faltam.includes('WHATSAPP_TOKEN') || faltam.includes('WHATSAPP_PHONE_ID')) { if (!env('CONECTOR_CHAVE')) add('erro', 'WhatsApp', 'O WhatsApp ainda não está ligado.', 'Ligue o conector por QR (CONECTOR_CHAVE na hospedagem e o conector num computador) ou a API oficial (WHATSAPP_TOKEN e WHATSAPP_PHONE_ID).'); }
  else {
    if (faltam.length) add('aviso', 'WhatsApp', `Falta ${faltam.join(', ')}.`, 'Sem o segredo do app o robô aceita avisos sem conferir a assinatura.');
    try {
      const n = await graphGet(`/${env('WHATSAPP_PHONE_ID')}?fields=display_phone_number,verified_name,quality_rating,status,name_status`, env('WHATSAPP_TOKEN'));
      const q = String(n.quality_rating || '').toUpperCase();
      add(q === 'RED' ? 'erro' : q === 'YELLOW' ? 'aviso' : 'ok', 'WhatsApp',
        `Número ${n.display_phone_number || ''} (${n.verified_name || 'sem nome'}) conectado. Qualidade: ${{ GREEN: 'boa', YELLOW: 'média', RED: 'baixa' }[q] || q || 'sem nota'}.`,
        q === 'RED' || q === 'YELLOW' ? 'Muitas pessoas bloquearam ou denunciaram mensagens. Diminua envios e revise as respostas automáticas.' : '');
    } catch (e) {
      add('erro', 'WhatsApp', 'A chave do WhatsApp foi recusada pela Meta: ' + e.message,
        e.codigo === 190 ? 'O sinal de acesso venceu ou foi trocado. Gere um token permanente de usuário do sistema e atualize WHATSAPP_TOKEN.' : 'Confira WHATSAPP_TOKEN e WHATSAPP_PHONE_ID.');
    }
  }
  {
    const h = horas(s.ultimo_webhook);
    if (!env('CONECTOR_URL') && !env('CONECTOR_CHAVE') && !env('WHATSAPP_TOKEN')) { /* nada ligado ainda */ }
    else if (h === Infinity) add('aviso', 'WhatsApp', 'O robô ainda não recebeu nenhuma mensagem.', env('CONECTOR_CHAVE') ? 'Mande um "oi" de teste para um número conectado.' : 'Confira na Meta se o webhook aponta para /api/whatsapp-robo e se o campo "messages" está assinado.');
    else if (h > 72) add('aviso', 'WhatsApp', `Nenhuma mensagem chega há ${Math.round(h / 24)} dias.`, 'Pode ser só falta de movimento, ou o webhook parou. Mande um "oi" de teste para o número.');
  }

  // Instagram (opcional)
  if (env('INSTAGRAM_TOKEN')) {
    try { const i = await graphGet(`/${env('INSTAGRAM_ID') || 'me'}?fields=username`, env('INSTAGRAM_TOKEN')); add('ok', 'Instagram', `Conta @${i.username || '?'} conectada.`); }
    catch (e) { add('erro', 'Instagram', 'O acesso ao Instagram foi recusado: ' + e.message, 'Renove o token do Instagram (INSTAGRAM_TOKEN).'); }
  } else add('aviso', 'Instagram', 'O Instagram ainda não está ligado ao painel.', 'Quando quiserem responder direct e comentários pelo painel, configurem INSTAGRAM_TOKEN.');

  // Erros recentes (envio, mensagens que falharam)
  const recentes = (s.erros || []).filter(e => horas(e.quando) < 48);
  const porTipo = {};
  for (const e of recentes) (porTipo[e.area || 'Robô'] ||= []).push(e);
  for (const [area, lista] of Object.entries(porTipo)) {
    const u = lista[0];
    add('erro', area, `${lista.length} erro(s) nas últimas 48 h. Último: ${u.texto || u.msg || 'sem detalhe'}`, u.dica || dicaDoCodigo(u.codigo));
  }
  if (!telegramLigado()) add('aviso', 'Telegram', 'Os avisos pelo Telegram ainda não estão ligados.', 'Crie um robô no @BotFather e configure TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID na hospedagem.');
  else add('ok', 'Telegram', 'Avisos pelo Telegram ligados.');
  if (!env('PAINEL_CHAVE')) add('aviso', 'Painel', 'A senha do painel (PAINEL_CHAVE) não está configurada.', 'Sem ela o painel não consegue buscar conversas nem pedidos.');
  return { avisos: out, verificado_em: new Date().toISOString(), ultimo_webhook: s.ultimo_webhook || null };
}

export function dicaDoCodigo(c) {
  return ({
    131047: 'Passou de 24 h desde a última mensagem do cliente. Responda pelo app do WhatsApp ou use um modelo aprovado.',
    131026: 'O número não recebe mensagens (não tem WhatsApp ou bloqueou).',
    131056: 'Muitas mensagens seguidas para o mesmo número. Espere um pouco.',
    130429: 'Limite de envios atingido. Espere alguns minutos.',
    131031: 'A conta foi bloqueada pela Meta. Veja o Gerenciador do WhatsApp.',
    190: 'O sinal de acesso venceu. Atualize WHATSAPP_TOKEN.',
    368: 'A Meta restringiu a conta por violação de política. Veja o Gerenciador do WhatsApp.',
  })[c] || '';
}

// ---------- conector por QR (números ligados como WhatsApp Web) ----------
// Conversas desses números usam conta "qr-<sessão>". CONECTOR_CHAVE é a senha; o endereço vem do próprio conector
// (túnel grátis, guardado em conector/endereco) ou de CONECTOR_URL, se houver um endereço fixo.
export const eQR = conta => String(conta || '').startsWith('qr-');
export async function enderecoConector() {
  if (env('CONECTOR_URL')) return env('CONECTOR_URL').replace(/\/$/, '');
  const e = await loja().get('conector/endereco', { type: 'json' }).catch(() => null); // o conector avisa o endereço do túnel ao ligar
  return e?.url || '';
}
export async function conector(caminho, { metodo = 'GET', corpo } = {}) {
  const base = await enderecoConector();
  if (!env('CONECTOR_CHAVE')) throw Object.assign(new Error('O conector de QR ainda não foi ligado (falta CONECTOR_CHAVE na hospedagem).'), { status: 503 });
  if (!base) throw Object.assign(new Error('O conector ainda não avisou o endereço. Confira se o computador do conector está ligado.'), { status: 503 });
  const r = await fetch(base + caminho, { method: metodo, headers: { 'x-conector-chave': env('CONECTOR_CHAVE'), ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(20000) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.erro || `O conector respondeu ${r.status}.`), { status: r.status });
  return d;
}

// Responde por onde a conversa chegou: conector (QR) ou API oficial. imagens = [Buffer]
export async function responde(conta, para, { texto, imagens = [], legenda = '' }) {
  if (eQR(conta)) {
    const d = await conector('/enviar', { metodo: 'POST', corpo: { sessao: conta.slice(3), para, texto, legenda, imagens: imagens.map(b => 'data:image/png;base64,' + Buffer.from(b).toString('base64')) } });
    return d.ids || [];
  }
  const ids = [];
  if (imagens.length) await mandaPost(para, imagens, legenda, conta);
  if (texto) { const r = await envia(para, { type: 'text', text: { body: String(texto).slice(0, 4096) } }, conta); ids.push(r.messages?.[0]?.id); }
  return ids.filter(Boolean);
}

// Pedido de post (qualquer número): monta o post, guarda na fila e/ou devolve, e avisa o cliente.
export async function atendePedido({ conta, de, nome, texto, foto }) {
  const post = await montaPost({ texto, numero: de, foto });
  const modo = post.marca.modo_robo || env('ROBO_MODO') || 'fila';
  if (modo === 'fila' || modo === 'ambos') {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await loja().setJSON('fila/' + id, {
      id, criado_em: new Date().toISOString(), de, conta: conta || '', nome: nome || '', tipo: post.pedido.tipo, nomeTipo: post.pedido.nomeTipo,
      tabela: post.tabela, registro: { ...post.registro, ...(post.tabela === 'crm_artes' ? { foto: post.fotoReduzida } : { imagem: post.fotoReduzida }) },
      legenda: post.legenda, miniatura: post.miniatura, faltando: post.pedido.faltando, marca_nome: post.marca.nome || '',
    });
  }
  const aviso = textoResposta(post.pedido, modo === 'fila' ? 'fila' : 'devolver', post.marca);
  if (modo === 'devolver' || modo === 'ambos') await responde(conta, de, { imagens: [post.png.feed, post.png.story].filter(Boolean), legenda: post.legenda });
  await responde(conta, de, { texto: aviso });
  await guardaMensagem({ conta, tel: de, direcao: 'saida', texto: (modo === 'fila' ? '' : '[post modelo enviado] ') + aviso, por: 'robô' });
  return { modo, tipo: post.pedido.tipo };
}

// Respostas automáticas por palavra (configuradas no painel). Só responde 1 vez a cada 6 h por regra e contato.
export async function respostaAutomatica(conta, de, texto) {
  const regras = await loja().get('config/respostas', { type: 'json' }).catch(() => null);
  if (!Array.isArray(regras) || !regras.length) return null;
  const t = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const sem = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const regra = regras.find(r => r.ativa !== false && (r.palavras || []).some(p => sem(p) && new RegExp(`(^|\\W)${sem(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\W|$)`).test(t)));
  if (!regra?.resposta) return null;
  const L = loja(), k = `controle/auto/${chaveConversa(conta, de).slice(9)}/${String(regra.id || regra.palavras[0]).replace(/\W/g, '').slice(0, 20)}`;
  const ultima = await L.get(k).catch(() => null);
  if (ultima && Date.now() - Number(ultima) < 6 * 36e5) return null;
  await L.set(k, String(Date.now()));
  return regra.resposta;
}

// ---------- avisos no Telegram (grátis) ----------
// TELEGRAM_BOT_TOKEN (do @BotFather) e TELEGRAM_CHAT_ID (um ou mais, separados por vírgula: pessoa ou grupo).
export const telegramLigado = () => !!(env('TELEGRAM_BOT_TOKEN') && env('TELEGRAM_CHAT_ID'));
export async function avisaTelegram(texto) {
  if (!telegramLigado()) return false;
  const ids = env('TELEGRAM_CHAT_ID').split(',').map(s => s.trim()).filter(Boolean);
  let ok = false;
  for (const chat_id of ids) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id, text: String(texto).slice(0, 4000), disable_web_page_preview: true }), signal: AbortSignal.timeout(10000),
      });
      if (r.ok) ok = true; else console.warn('telegram:', r.status, (await r.text()).slice(0, 200));
    } catch (e) { console.warn('telegram:', e.message); }
  }
  return ok;
}
const PAINEL = () => (env('URL') || env('SITE_URL') || 'https://cotidianasolucoes.com.br').replace(/\/$/, '') + '/admin/#/atendimento';

// Manda ao Telegram só o que é novo (não repete o mesmo problema a cada hora) e avisa quando resolve.
export async function avisaMudancas(avisos) {
  if (!telegramLigado()) return 0;
  const L = loja();
  const antes = (await L.get('saude/avisados', { type: 'json' }).catch(() => null)) || {};
  const agora = {}; const novos = [];
  for (const a of avisos.filter(a => a.nivel === 'erro')) {
    const k = (a.area + '|' + a.texto).replace(/\d{2,}/g, '#').slice(0, 160); // ignora números que mudam (contagens)
    agora[k] = antes[k] || new Date().toISOString();
    if (!antes[k]) novos.push(a);
  }
  const resolvidos = Object.keys(antes).filter(k => !agora[k]);
  let n = 0;
  if (novos.length) {
    n += await avisaTelegram(`⚠️ Painel Cotidiana: ${novos.length} problema(s) para corrigir\n\n` +
      novos.map(a => `• ${a.area}: ${a.texto}${a.dica ? '\n  Como resolver: ' + a.dica : ''}`).join('\n\n') + `\n\nAbrir: ${PAINEL()}/integracoes`) ? 1 : 0;
  }
  if (resolvidos.length) n += await avisaTelegram(`✅ Resolvido: ${resolvidos.map(k => k.split('|')[1]).join('; ').slice(0, 900)}`) ? 1 : 0;
  await L.setJSON('saude/avisados', agora);
  return n;
}

// Lembrete de clientes esperando resposta (mensagem sem resposta há mais de ESPERA_MINUTOS, padrão 30)
export async function avisaSemResposta() {
  if (!telegramLigado()) return 0;
  const L = loja(), lim = Number(env('ESPERA_MINUTOS') || 30) * 60000;
  const { blobs } = await L.list({ prefix: 'conversa/' });
  const lembrados = (await L.get('controle/lembrados', { type: 'json' }).catch(() => null)) || {};
  const esperando = [];
  for (const b of blobs.slice(0, 300)) {
    const c = await L.get(b.key, { type: 'json' }).catch(() => null);
    if (!c || c.ultima_direcao !== 'entrada' || !c.ultima_entrada) continue;
    const t = new Date(c.ultima_entrada).getTime();
    if (Date.now() - t < lim || Date.now() - t > 3 * 864e5) continue; // não lembra de conversa muito antiga
    if (lembrados[b.key] === c.ultima_entrada) continue;
    lembrados[b.key] = c.ultima_entrada;
    esperando.push(`• ${c.nome || c.tel} (${Math.round((Date.now() - t) / 60000)} min): "${String(c.ultima || '').slice(0, 80)}"`);
  }
  for (const k of Object.keys(lembrados)) if (!blobs.some(b => b.key === k)) delete lembrados[k];
  await L.setJSON('controle/lembrados', lembrados);
  if (!esperando.length) return 0;
  return await avisaTelegram(`💬 ${esperando.length} cliente(s) esperando resposta\n\n${esperando.slice(0, 15).join('\n')}\n\nResponder: ${PAINEL()}`) ? esperando.length : 0;
}
