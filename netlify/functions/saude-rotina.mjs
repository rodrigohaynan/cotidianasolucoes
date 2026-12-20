// Rotina de hora em hora: confere WhatsApp (QR e oficial), Instagram e erros recentes,
// e guarda os avisos para o painel mostrar (Atendimento > Integrações e o sino do topo).
import { loja, verificaSaude } from '../robo/nucleo.mjs';

export default async () => {
  const r = await verificaSaude();
  await loja().setJSON('saude/avisos', r);
  return new Response('ok');
};

export const config = { schedule: '@hourly' };
