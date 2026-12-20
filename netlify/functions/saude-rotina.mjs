// Rotina de hora em hora: confere WhatsApp (QR e oficial), conector, Instagram, Telegram e erros recentes,
// guarda os avisos para o painel (Atendimento > Integrações e alertas) e manda no Telegram o que é novo,
// junto com os clientes que estão esperando resposta.
import { loja, verificaSaude, avisaMudancas, avisaSemResposta } from '../robo/nucleo.mjs';

export default async () => {
  const r = await verificaSaude();
  await loja().setJSON('saude/avisos', r);
  await avisaMudancas(r.avisos).catch(e => console.warn('telegram avisos:', e.message));
  await avisaSemResposta().catch(e => console.warn('telegram lembretes:', e.message));
  return new Response('ok');
};

export const config = { schedule: '@hourly' };
