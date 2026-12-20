// Recebe do conector por QR cada mensagem dos números conectados (o da Cotidiana e os dos clientes).
// Guarda na caixa de Atendimento, atende pedidos de post e respostas automáticas.
// Protegido pela senha CONECTOR_CHAVE (cabeçalho x-conector-chave).
import { timingSafeEqual } from 'node:crypto';
import { env, loja, ePedido, guardaMensagem, atendePedido, respostaAutomatica, responde, registra, avisaTelegram } from '../robo/nucleo.mjs';

const ok = (d = { ok: true }, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json' } });
function chaveOk(req) {
  const a = Buffer.from(env('CONECTOR_CHAVE')), b = Buffer.from(req.headers.get('x-conector-chave') || '');
  return a.length >= 16 && a.length === b.length && timingSafeEqual(a, b);
}

export default async (req) => {
  if (req.method !== 'POST') return ok({ erro: 'método' }, 405);
  if (!chaveOk(req)) return ok({ erro: 'senha' }, 401);
  let d; try { d = await req.json(); } catch { return ok({ erro: 'corpo' }, 400); }
  const conta = 'qr-' + String(d.sessao || '').replace(/[^a-z0-9-]/g, '').slice(0, 30);
  // o conector avisa o endereço do túnel ao ligar e dá sinal de vida a cada 5 minutos
  if (d.evento === 'endereco' || d.evento === 'sinal') {
    const L = loja(), antes = await L.get('conector/endereco', { type: 'json' }).catch(() => null);
    const url = /^https:\/\/[\w.-]+(:\d+)?$/.test(String(d.url || '')) ? d.url : antes?.url || '';
    await L.setJSON('conector/endereco', { url, visto: new Date().toISOString(), versao: String(d.versao || '').slice(0, 20) });
    if (antes?.visto && Date.now() - new Date(antes.visto).getTime() > 30 * 60000) await avisaTelegram('✅ O conector do WhatsApp voltou a funcionar.');
    return ok();
  }
  if (d.evento === 'status') {
    if (d.status === 'desconectado') {
      const texto = `O número ${d.nome || d.numero || d.sessao} desconectou. ${d.erro || ''}`.trim();
      await registra('erro', { area: 'WhatsApp (QR)', texto, dica: 'Abra Atendimento > Números e leia o QR de novo.' });
      await avisaTelegram(`⚠️ ${texto}
Leia o QR de novo em Atendimento > Números.`);
    }
    return ok();
  }
  if (d.evento !== 'mensagem' || !d.de) return ok();
  const de = String(d.de).replace(/\D/g, '');
  await guardaMensagem({ conta, tel: de, nome: d.deMim ? '' : d.nome, direcao: d.deMim ? 'saida' : 'entrada', texto: d.texto, tipo: d.tipo, id: d.id, quando: d.quando, por: d.deMim ? 'celular' : undefined });
  if (d.deMim) return ok();
  await registra('ultimo_webhook');
  const texto = d.tipo === 'image' ? d.legenda : d.tipo === 'text' ? d.texto : '';
  if (!texto) return ok();
  try {
    const permitidos = env('ROBO_NUMEROS').split(',').map(n => n.replace(/\D/g, '')).filter(Boolean);
    if (ePedido(texto) && (!permitidos.length || permitidos.some(n => de.endsWith(n.slice(-8))))) {
      const foto = d.foto ? Buffer.from(String(d.foto).split(',')[1] || '', 'base64') : null;
      await atendePedido({ conta, de, nome: d.nome, texto, foto });
      return ok({ ok: true, pedido: true });
    }
    const auto = await respostaAutomatica(conta, de, texto);
    if (auto) { await responde(conta, de, { texto: auto }); await guardaMensagem({ conta, tel: de, direcao: 'saida', texto: auto, por: 'resposta automática' }); }
  } catch (e) {
    console.error('conector-entrada:', e.message);
    await registra('erro', { area: 'WhatsApp (QR)', texto: e.message });
  }
  return ok();
};

export const config = { path: '/api/conector-entrada' };
