// Painel ↔ robô de posts do WhatsApp. Protegido pela senha PAINEL_CHAVE (cabeçalho x-painel-chave).
//   GET  /api/robo-painel            → pedidos que chegaram pelo WhatsApp e ainda não foram para a fila do painel
//   POST { acao: 'recebidos', ids }  → tira esses pedidos da fila do servidor (o painel já guardou)
//   POST { acao: 'marcas', marcas }  → atualiza as marcas que o robô usa (logo, cores, modo de cada cliente)
//   POST { acao: 'enviar', para, legenda, imagens: [dataURL] } → manda o post aprovado para o cliente no WhatsApp
import { timingSafeEqual } from 'node:crypto';
import { env, loja, mandaPost, foraDaJanela } from '../robo/nucleo.mjs';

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
    if (!env('WHATSAPP_TOKEN') || !env('WHATSAPP_PHONE_ID')) return json({ erro: 'O WhatsApp do robô ainda não foi ligado.' }, 503);
    const para = String(d.para || '').replace(/\D/g, '');
    const imgs = (d.imagens || []).slice(0, 2).map(u => String(u).match(/^data:image\/(?:png|jpeg);base64,(.+)$/)).filter(Boolean).map(m => Buffer.from(m[1], 'base64'));
    if (!para || !imgs.length) return json({ erro: 'faltou o número ou a imagem' }, 400);
    try { await mandaPost(para, imgs, d.legenda || ''); return json({ ok: true }); }
    catch (e) {
      if (foraDaJanela(e)) return json({ erro: 'Já passou de 24 horas desde a última mensagem desse cliente. O WhatsApp só deixa enviar de graça dentro desse prazo: mande pelo WhatsApp normal.', janela: true }, 409);
      return json({ erro: e.message }, 502);
    }
  }
  return json({ erro: 'ação desconhecida' }, 400);
};

export const config = { path: '/api/robo-painel' };
