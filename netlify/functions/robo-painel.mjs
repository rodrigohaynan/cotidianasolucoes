// Painel ↔ robô de posts do WhatsApp. Protegido pela senha PAINEL_CHAVE (cabeçalho x-painel-chave).
//   GET  /api/robo-painel            → pedidos que chegaram pelo WhatsApp e ainda não foram para a fila do painel
//   POST { acao: 'recebidos', ids }  → tira esses pedidos da fila do servidor (o painel já guardou)
//   POST { acao: 'marcas', marcas }  → atualiza as marcas que o robô usa (logo, cores, modo de cada cliente)
//   POST { acao: 'enviar', para, conta?, legenda, imagens: [dataURL] } → manda o post aprovado para o cliente no WhatsApp
// Atendimento:
//   POST { acao: 'conversas' }                    → lista das conversas (resumo)
//   POST { acao: 'conversa', conta, tel }          → conversa inteira (e marca como lida)
//   POST { acao: 'responder', conta, tel, texto }  → responde pelo número em que a conversa chegou
//   POST { acao: 'saude', agora? }                 → avisos das integrações (da rotina de hora em hora, ou confere agora)
//   POST { acao: 'respostas', lista? }             → lê/salva as respostas automáticas
//   POST { acao: 'numeros' | 'numero_novo' {nome} | 'numero_ver' {id} | 'numero_sair' {id} } → números ligados por QR
import { timingSafeEqual } from 'node:crypto';
import { env, loja, foraDaJanela, responde, guardaMensagem, chaveConversa, verificaSaude, conector, eQR, registra, dicaDoCodigo, avisaTelegram, telegramLigado } from '../robo/nucleo.mjs';

const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
function chaveOk(req) {
  const certa = env('PAINEL_CHAVE'), veio = req.headers.get('x-painel-chave') || '';
  if (!certa || certa.length < 8) return false;
  const a = Buffer.from(certa), b = Buffer.from(veio);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async (req) => {
  if (!env('PAINEL_CHAVE')) return json({ erro: 'O robô ainda não tem a senha do painel (PAINEL_CHAVE) configurada na hospedagem.' }, 503);
  if (!chaveOk(req)) return json({ erro: 'Senha do robô incorreta.' }, 401);
  const L = loja();
  if (req.method === 'GET') {
    const { blobs } = await L.list({ prefix: 'fila/' });
    const itens = (await Promise.all(blobs.slice(0, 50).map(b => L.get(b.key, { type: 'json' }).catch(() => null)))).filter(Boolean);
    return json({ itens, total: blobs.length });
  }
  if (req.method !== 'POST') return json({ erro: 'método' }, 405);
  let d; try { d = await req.json(); } catch { return json({ erro: 'corpo inválido' }, 400); }
  if (d.acao === 'recebidos') {
    for (const id of (d.ids || []).slice(0, 100)) await L.delete('fila/' + String(id).replace(/[^\w-]/g, ''));
    return json({ ok: true });
  }
  if (d.acao === 'marcas') {
    if (!Array.isArray(d.marcas) || !d.marcas.length) return json({ erro: 'lista de marcas vazia' }, 400);
    const limpas = d.marcas.slice(0, 50).map(({ id, criado_em, atualizado_em, criado_por, logo_escuro, ...m }) => m);
    await L.setJSON('config/marcas', limpas);
    return json({ ok: true, total: limpas.length });
  }
  if (d.acao === 'enviar') {
    if (!eQR(d.conta) && (!env('WHATSAPP_TOKEN') || !env('WHATSAPP_PHONE_ID'))) return json({ erro: 'O WhatsApp do robô ainda não foi ligado.' }, 503);
    const para = String(d.para || '').replace(/\D/g, '');
    const imgs = (d.imagens || []).slice(0, 2).map(u => String(u).match(/^data:image\/(?:png|jpeg);base64,(.+)$/)).filter(Boolean).map(m => Buffer.from(m[1], 'base64'));
    if (!para || !imgs.length) return json({ erro: 'faltou o número ou a imagem' }, 400);
    try {
      await responde(d.conta || '', para, { imagens: imgs, legenda: d.legenda || '' });
      await guardaMensagem({ conta: d.conta, tel: para, direcao: 'saida', texto: '[post aprovado enviado] ' + String(d.legenda || '').slice(0, 300), por: d.por || 'painel' });
      return json({ ok: true });
    }
    catch (e) {
      if (foraDaJanela(e)) return json({ erro: 'Já passou de 24 horas desde a última mensagem desse cliente. O WhatsApp só deixa enviar de graça dentro desse prazo: mande pelo WhatsApp normal.', janela: true }, 409);
      return json({ erro: e.message }, 502);
    }
  }
  // ---------- Atendimento ----------
  if (d.acao === 'conversas') {
    const { blobs } = await L.list({ prefix: 'conversa/' });
    const todas = (await Promise.all(blobs.slice(0, 300).map(b => L.get(b.key, { type: 'json' }).catch(() => null)))).filter(Boolean);
    const itens = todas.map(({ msgs, ...c }) => c).sort((a, b) => String(b.atualizado).localeCompare(String(a.atualizado)));
    return json({ itens });
  }
  if (d.acao === 'conversa' || d.acao === 'lida') {
    const k = chaveConversa(d.conta, d.tel);
    const c = await L.get(k, { type: 'json' }).catch(() => null);
    if (!c) return json({ erro: 'conversa não encontrada' }, 404);
    if (c.nao_lidas) { c.nao_lidas = 0; await L.setJSON(k, c); }
    return json(d.acao === 'lida' ? { ok: true } : c);
  }
  if (d.acao === 'responder') {
    const texto = String(d.texto || '').trim().slice(0, 4000);
    const tel = String(d.tel || '').replace(/\D/g, '');
    if (!texto || !tel) return json({ erro: 'faltou a mensagem ou o número' }, 400);
    try {
      const ids = await responde(d.conta || '', tel, { texto });
      const c = await guardaMensagem({ conta: d.conta, tel, direcao: 'saida', texto, id: ids[0], por: String(d.por || 'painel').slice(0, 40) });
      return json({ ok: true, conversa: c });
    } catch (e) {
      await registra('erro', { area: eQR(d.conta) ? 'WhatsApp (QR)' : 'WhatsApp', texto: 'Resposta não enviada: ' + e.message, codigo: e.codigo, dica: dicaDoCodigo(e.codigo) });
      if (foraDaJanela(e)) return json({ erro: 'Já passou de 24 horas desde a última mensagem desse cliente. Pela ligação oficial só dá para responder de graça dentro desse prazo.', janela: true }, 409);
      return json({ erro: e.message }, e.status || 502);
    }
  }
  if (d.acao === 'saude') {
    let r = d.agora ? null : await L.get('saude/avisos', { type: 'json' }).catch(() => null);
    if (!r || Date.now() - new Date(r.verificado_em).getTime() > 2 * 36e5) { r = await verificaSaude(); await L.setJSON('saude/avisos', r); }
    return json(r);
  }
  if (d.acao === 'telegram_teste') {
    if (!telegramLigado()) return json({ erro: 'Configure TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID na hospedagem.' }, 503);
    return (await avisaTelegram('🔔 Teste do painel Cotidiana: os avisos pelo Telegram estão funcionando.')) ? json({ ok: true }) : json({ erro: 'O Telegram recusou. Confira o token e se a pessoa/grupo já mandou /start para o robô.' }, 502);
  }
  if (d.acao === 'respostas') {
    if (Array.isArray(d.lista)) {
      const lista = d.lista.slice(0, 40).map((r, i) => ({ id: String(r.id || i).slice(0, 20), palavras: (r.palavras || []).map(p => String(p).slice(0, 40)).filter(Boolean).slice(0, 15), resposta: String(r.resposta || '').slice(0, 1500), ativa: r.ativa !== false })).filter(r => r.palavras.length && r.resposta);
      await L.setJSON('config/respostas', lista);
      return json({ ok: true, lista });
    }
    return json({ lista: (await L.get('config/respostas', { type: 'json' }).catch(() => null)) || [] });
  }
  if (d.acao?.startsWith('numero')) {
    const id = String(d.id || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
    try {
      if (d.acao === 'numeros') return json(await conector('/sessoes'));
      if (d.acao === 'numero_novo') {
        const nome = String(d.nome || '').trim().slice(0, 60);
        if (!nome) return json({ erro: 'Dê um nome para o número (ex.: Cotidiana, ASPRA-MS).' }, 400);
        const novoId = nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'numero';
        return json(await conector('/sessoes', { metodo: 'POST', corpo: { id: novoId, nome } }));
      }
      if (d.acao === 'numero_ver') return json(await conector('/sessoes/' + id));
      if (d.acao === 'numero_sair') return json(await conector('/sessoes/' + id, { metodo: 'DELETE' }));
    } catch (e) { return json({ erro: e.message }, e.status || 502); }
  }
  return json({ erro: 'ação desconhecida' }, 400);
};

export const config = { path: '/api/robo-painel' };
