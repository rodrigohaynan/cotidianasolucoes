// Conector de WhatsApp por QR da Cotidiana.
// Liga um ou mais números (o da Cotidiana e o de cada cliente) lendo o QR no painel, como o WhatsApp Web,
// repassa cada mensagem recebida para o site (/api/conector-entrada) e envia as respostas que vêm do painel.
//
// ATENÇÃO: esta ligação não é a oficial da Meta. O WhatsApp pode bloquear números que usam ligação não oficial,
// principalmente com envio em massa. Use para atendimento (responder quem chamou), sem disparos.
//
// Variáveis: CONECTOR_CHAVE (senha, mín. 16), SITE_URL, PORTA (3000), PASTA_DADOS (./dados),
//   TUNEL: 'cloudflare' (padrão) abre um túnel grátis para o site alcançar este computador sem configurar a rede;
//          'nao' quando o conector já tem endereço público fixo (aí use CONECTOR_URL na hospedagem do site).
import http from 'node:http';
import { spawn } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, rm, readFile, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pino from 'pino';
import QRCode from 'qrcode';
import makeWASocket, {
  useMultiFileAuthState, fetchLatestBaileysVersion, DisconnectReason, Browsers,
  downloadMediaMessage, isJidGroup, isJidBroadcast, isPnUser, jidNormalizedUser,
} from 'baileys';

// .env simples (sem dependência)
if (existsSync('.env')) for (const l of readFileSync('.env', 'utf8').split('\n')) {
  const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
const CHAVE = (process.env.CONECTOR_CHAVE || '').trim();
const SITE = (process.env.SITE_URL || '').replace(/\/$/, '');
const PORTA = Number(process.env.PORTA || process.env.PORT || 3000);
const PASTA = process.env.PASTA_DADOS || './dados';
if (CHAVE.length < 16) { console.error('Defina CONECTOR_CHAVE com pelo menos 16 caracteres.'); process.exit(1); }
if (!SITE) console.warn('SITE_URL vazio: as mensagens não serão repassadas ao painel.');

const log = pino({ level: process.env.LOG || 'warn' });
const sessoes = new Map(); // id → { id, nome, status, qr, numero, perfil, erro, sock, tentativas, jids }
const limpaId = s => String(s || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
const digitos = jid => String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
const espera = ms => new Promise(r => setTimeout(r, ms));

function publico(s) {
  return { id: s.id, nome: s.nome, status: s.status, numero: s.numero || '', perfil: s.perfil || '', erro: s.erro || '', qr: s.status === 'aguardando_qr' ? s.qr : '', desde: s.desde };
}

async function salvaMeta(s) {
  await writeFile(join(PASTA, s.id, 'meta.json'), JSON.stringify({ nome: s.nome, jids: s.jids }), 'utf8').catch(() => {});
}

function textoDe(m) {
  const c = m.message || {};
  const x = c.ephemeralMessage?.message || c.viewOnceMessageV2?.message || c.viewOnceMessage?.message || c;
  if (x.conversation) return { tipo: 'text', texto: x.conversation };
  if (x.extendedTextMessage) return { tipo: 'text', texto: x.extendedTextMessage.text || '' };
  if (x.imageMessage) return { tipo: 'image', texto: x.imageMessage.caption ? `[foto] ${x.imageMessage.caption}` : '[foto]', legenda: x.imageMessage.caption || '' };
  if (x.videoMessage) return { tipo: 'video', texto: x.videoMessage.caption ? `[vídeo] ${x.videoMessage.caption}` : '[vídeo]' };
  if (x.audioMessage) return { tipo: 'audio', texto: '[áudio]' };
  if (x.documentMessage) return { tipo: 'document', texto: `[documento] ${x.documentMessage.fileName || ''}`.trim() };
  if (x.stickerMessage) return { tipo: 'sticker', texto: '[figurinha]' };
  if (x.locationMessage) return { tipo: 'location', texto: `[localização] ${x.locationMessage.name || ''}`.trim() };
  if (x.contactMessage) return { tipo: 'contacts', texto: `[contato] ${x.contactMessage.displayName || ''}`.trim() };
  if (x.reactionMessage) return { tipo: 'reaction', texto: `[reagiu ${x.reactionMessage.text || ''}]` };
  if (x.buttonsResponseMessage) return { tipo: 'button', texto: x.buttonsResponseMessage.selectedDisplayText || '[botão]' };
  if (x.protocolMessage || x.senderKeyDistributionMessage) return null; // mensagens internas do WhatsApp
  return null;
}

async function repassa(corpo) {
  if (!SITE) return;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(SITE + '/api/conector-entrada', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-conector-chave': CHAVE }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(25000) });
      if (r.ok || r.status < 500) return;
    } catch (e) { log.warn({ e: e.message }, 'repasse falhou'); }
    await espera(2000 * (i + 1));
  }
}

async function liga(id, nome) {
  id = limpaId(id); if (!id) throw new Error('id inválido');
  const antiga = sessoes.get(id);
  if (antiga?.sock && antiga.status !== 'desconectado') return antiga;
  const pasta = join(PASTA, id);
  await mkdir(pasta, { recursive: true });
  let meta = {}; try { meta = JSON.parse(await readFile(join(pasta, 'meta.json'), 'utf8')); } catch { }
  const s = antiga || { id, nome: nome || meta.nome || id, jids: meta.jids || {}, tentativas: 0 };
  if (nome) s.nome = nome;
  Object.assign(s, { status: 'iniciando', qr: '', erro: '' });
  sessoes.set(id, s); await salvaMeta(s);

  const { state, saveCreds } = await useMultiFileAuthState(pasta);
  const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
  const sock = makeWASocket({ auth: state, version, logger: log, browser: Browsers.ubuntu('Cotidiana Painel'), markOnlineOnConnect: false, syncFullHistory: false, generateHighQualityLinkPreview: false });
  s.sock = sock;
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr) { s.qr = await QRCode.toDataURL(qr, { margin: 1, width: 320 }); s.status = 'aguardando_qr'; }
    if (connection === 'open') {
      Object.assign(s, { status: 'conectado', qr: '', erro: '', tentativas: 0, numero: digitos(sock.user?.id), perfil: sock.user?.name || '', desde: new Date().toISOString() });
      console.log(`[${id}] conectado como ${s.numero}`);
      repassa({ evento: 'status', sessao: id, status: 'conectado', numero: s.numero });
    }
    if (connection === 'close') {
      const codigo = lastDisconnect?.error?.output?.statusCode;
      s.sock = null;
      if (codigo === DisconnectReason.loggedOut || codigo === DisconnectReason.forbidden) {
        Object.assign(s, { status: 'desconectado', erro: codigo === DisconnectReason.forbidden ? 'O WhatsApp bloqueou este número.' : 'O número foi desconectado no celular. Leia o QR de novo.' });
        await rm(join(pasta), { recursive: true, force: true }).catch(() => {});
        await mkdir(pasta, { recursive: true }); await salvaMeta(s);
        repassa({ evento: 'status', sessao: id, nome: s.nome, status: 'desconectado', erro: s.erro, numero: s.numero });
        return;
      }
      if (codigo === DisconnectReason.connectionReplaced) {
        Object.assign(s, { status: 'desconectado', erro: 'Outra conexão abriu este mesmo número (outro computador com o conector?).' });
        repassa({ evento: 'status', sessao: id, nome: s.nome, status: 'desconectado', erro: s.erro, numero: s.numero });
        return;
      }
      s.tentativas++; s.status = 'reconectando';
      const atraso = Math.min(60000, 2000 * 2 ** Math.min(s.tentativas, 5));
      setTimeout(() => liga(id).catch(e => { s.status = 'desconectado'; s.erro = e.message; }), atraso);
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const m of messages) {
      try {
        const jid = m.key.remoteJid;
        if (!jid || isJidGroup(jid) || isJidBroadcast(jid) || jid.endsWith('@newsletter')) continue;
        const t = textoDe(m); if (!t) continue;
        const pn = isPnUser(jid) ? jid : (m.key.remoteJidAlt && isPnUser(m.key.remoteJidAlt) ? m.key.remoteJidAlt : jid);
        const tel = digitos(pn);
        if (s.jids[tel] !== jid) { s.jids[tel] = jidNormalizedUser(jid); salvaMeta(s); }
        let foto = null;
        if (t.tipo === 'image' && !m.key.fromMe) {
          try {
            const buf = await downloadMediaMessage(m, 'buffer', {}, { logger: log, reuploadRequest: sock.updateMediaMessage });
            if (buf.length < 5e6) foto = 'data:image/jpeg;base64,' + buf.toString('base64');
          } catch { }
        }
        await repassa({ evento: 'mensagem', sessao: id, numero_sessao: s.numero, de: tel, nome: m.pushName || '', deMim: !!m.key.fromMe, id: m.key.id,
          tipo: t.tipo, texto: t.texto, legenda: t.legenda || '', foto, quando: new Date(Number(m.messageTimestamp || Date.now() / 1000) * 1000).toISOString() });
      } catch (e) { log.warn({ e: e.message }, 'mensagem'); }
    }
  });
  return s;
}

async function desliga(id) {
  const s = sessoes.get(id); if (!s) return;
  try { await s.sock?.logout(); } catch { }
  try { s.sock?.end(); } catch { }
  sessoes.delete(id);
  await rm(join(PASTA, id), { recursive: true, force: true }).catch(() => {});
}

// Envio com calma (digitando..., intervalo entre mensagens) para não parecer robô de disparo
let fila = Promise.resolve();
function envia(id, para, { texto, imagens = [], legenda = '' }) {
  const s = sessoes.get(id);
  if (!s?.sock || s.status !== 'conectado') return Promise.reject(Object.assign(new Error('Este número não está conectado. Leia o QR no painel.'), { status: 409 }));
  const tel = String(para).replace(/\D/g, '');
  const jid = String(para).includes('@') ? para : (s.jids[tel] || `${tel}@s.whatsapp.net`);
  const tarefa = fila.then(async () => {
    await s.sock.sendPresenceUpdate('composing', jid).catch(() => {});
    await espera(800 + Math.random() * 1200);
    const ids = [];
    for (const [i, img] of imagens.entries()) {
      const m = String(img).match(/^data:image\/[\w+]+;base64,(.+)$/); if (!m) continue;
      const r = await s.sock.sendMessage(jid, { image: Buffer.from(m[1], 'base64'), caption: i === 0 ? legenda.slice(0, 1024) : 'Versão para story' });
      ids.push(r?.key?.id); await espera(700 + Math.random() * 800);
    }
    if (texto) { const r = await s.sock.sendMessage(jid, { text: String(texto).slice(0, 4000) }); ids.push(r?.key?.id); }
    await s.sock.sendPresenceUpdate('paused', jid).catch(() => {});
    return ids.filter(Boolean);
  });
  fila = tarefa.catch(() => {});
  return tarefa;
}

// ---------- HTTP ----------
const resp = (res, status, dados) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(dados)); };
function autorizado(req) {
  const a = Buffer.from(CHAVE), b = Buffer.from(String(req.headers['x-conector-chave'] || ''));
  return a.length === b.length && timingSafeEqual(a, b);
}
async function corpo(req) {
  let t = ''; for await (const c of req) { t += c; if (t.length > 12e6) throw new Error('grande demais'); }
  return t ? JSON.parse(t) : {};
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/saude') return resp(res, 200, { ok: true, sessoes: sessoes.size });
    if (!autorizado(req)) return resp(res, 401, { erro: 'Senha do conector incorreta.' });
    const [, a, b] = url.pathname.split('/');
    if (a === 'sessoes' && !b && req.method === 'GET') return resp(res, 200, { sessoes: [...sessoes.values()].map(publico) });
    if (a === 'sessoes' && !b && req.method === 'POST') {
      const d = await corpo(req);
      const s = await liga(d.id || d.nome, d.nome);
      for (let i = 0; i < 20 && s.status === 'iniciando'; i++) await espera(300); // espera o QR aparecer
      return resp(res, 200, publico(s));
    }
    if (a === 'sessoes' && b && req.method === 'GET') { const s = sessoes.get(limpaId(b)); return s ? resp(res, 200, publico(s)) : resp(res, 404, { erro: 'número não encontrado' }); }
    if (a === 'sessoes' && b && req.method === 'DELETE') { await desliga(limpaId(b)); return resp(res, 200, { ok: true }); }
    if (a === 'enviar' && req.method === 'POST') {
      const d = await corpo(req);
      const ids = await envia(limpaId(d.sessao), d.para, d);
      return resp(res, 200, { ok: true, ids });
    }
    resp(res, 404, { erro: 'rota' });
  } catch (e) { resp(res, e.status || 500, { erro: e.message }); }
}).listen(PORTA, async () => {
  console.log(`Conector ouvindo na porta ${PORTA}`);
  if ((process.env.TUNEL || 'cloudflare') === 'cloudflare') abreTunel();
  setInterval(() => repassa({ evento: 'sinal', url: endereco, versao: VERSAO }), 5 * 60000); // sinal de vida
  await mkdir(PASTA, { recursive: true });
  for (const id of await readdir(PASTA).catch(() => [])) {
    if (existsSync(join(PASTA, id, 'creds.json'))) liga(id).catch(e => console.error(id, e.message));
  }
});

// ---------- túnel grátis (Cloudflare, sem conta) ----------
// O site precisa alcançar este computador para mandar as respostas. O cloudflared cria um endereço
// https://xxxx.trycloudflare.com que aponta para cá; quando muda, o conector avisa o site sozinho.
const VERSAO = '1.1.0';
let endereco = '';
function abreTunel() {
  let p;
  try { p = spawn(process.env.CLOUDFLARED || 'cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORTA}`], { stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (e) { console.error('Não achei o cloudflared. Instale (veja LEIAME.md) ou use TUNEL=nao.'); return; }
  const le = buf => {
    const m = String(buf).match(/https:\/\/[-a-z0-9]+\.trycloudflare\.com/);
    if (m && m[0] !== endereco) { endereco = m[0]; console.log('Endereço do túnel:', endereco); repassa({ evento: 'endereco', url: endereco, versao: VERSAO }); }
  };
  p.stdout.on('data', le); p.stderr.on('data', le);
  p.on('error', () => console.error('Não achei o cloudflared. Instale (veja LEIAME.md) ou use TUNEL=nao.'));
  p.on('exit', c => { if (c === null || c === 0 || c === 1) { console.warn('Túnel caiu, abrindo de novo em 10 s…'); endereco = ''; setTimeout(abreTunel, 10000); } });
}
