// Sugestões de resposta para o Atendimento (por regras, sem custo).
// Olha as últimas mensagens do cliente e propõe até 3 respostas prontas, que a equipe pode editar antes de enviar.
import { ePedido } from './pedido.js';

const sem = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const primeiroNome = n => String(n || '').trim().split(/\s+/)[0] || '';

function saudacao(hora = new Date().getHours()) { return hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'; }

const REGRAS = [
  { id: 'pesar', t: /\b(faleceu|falecimento|obito|velorio|sepultamento|nota de pesar)\b/, r: n => [
    `Sentimos muito pela perda${n ? ', ' + n : ''}. Já estamos preparando a arte de pesar e mandamos para aprovação em instantes.`,
    'Recebido. Pode confirmar o nome completo, o horário e o local do velório e do sepultamento?'] },
  { id: 'post', t: null, teste: t => ePedido(t), r: n => [
    `Recebido${n ? ', ' + n : ''}! Já estamos montando o post e mandamos o modelo para aprovação.`,
    'Perfeito. Tem alguma foto ou logo do parceiro para colocar na arte?',
    'Certo! Para quando precisa ser publicado?'] },
  { id: 'urgente', t: /\b(urgente|urgencia|agora|rapido|hoje ainda|o quanto antes)\b/, r: () => [
    'Entendido, vamos priorizar. Em poucos minutos te retorno com o que pediu.'] },
  { id: 'erro', t: /\b(nao (esta )?funciona|deu erro|erro|travou|caiu|fora do ar|nao abre|nao carrega|bug|problema)\b/, r: n => [
    `Sentimos muito pelo transtorno${n ? ', ' + n : ''}. Já estamos verificando agora e te avisamos assim que normalizar.`,
    'Pode mandar um print da tela ou dizer em qual página acontece? Assim resolvemos mais rápido.'] },
  { id: 'preco', t: /\b(quanto custa|valor|valores|preco|orcamento|investimento|plano|mensalidade)\b/, r: n => [
    `Que bom seu interesse${n ? ', ' + n : ''}! O valor depende do que você precisa. Pode me contar um pouco do seu negócio e o que gostaria de ter?`,
    'Posso marcar uma conversa rápida de 15 minutos para entender e já te passar a proposta. Qual horário fica bom?'] },
  { id: 'horario', t: /\b(horario|que horas|aberto|funciona(m)? (hoje|amanha|sabado|domingo)|atendimento)\b/, r: () => [
    'Nosso atendimento é de segunda a sexta, das 8h às 18h. Mas pode mandar sua mensagem que respondemos assim que possível.'] },
  { id: 'pagamento', t: /\b(pix|boleto|pagamento|paguei|comprovante|nota fiscal|fatura|vencimento)\b/, r: () => [
    'Recebido, obrigado! Vamos conferir e já te confirmamos.',
    'Vou verificar aqui e te mando o boleto/PIX atualizado em seguida.'] },
  { id: 'agradece', t: /\b(obrigad[oa]|valeu|agradeco|show|perfeito|top|otimo|excelente)\b/, r: n => [
    `Nós que agradecemos${n ? ', ' + n : ''}! Qualquer coisa é só chamar.`] },
  { id: 'reuniao', t: /\b(reuniao|call|ligacao|ligar|conversar|marcar)\b/, r: () => [
    'Claro! Tenho disponibilidade amanhã às 10h ou às 15h. Qual fica melhor?'] },
  { id: 'oi', t: /^(oi|ola|bom dia|boa tarde|boa noite|e ai|opa|tudo bem)\b/, r: n => [
    `${saudacao()}${n ? ', ' + n : ''}! Tudo bem? Como posso ajudar?`] },
];

// msgs: [{direcao, texto}], nome do contato → [{ id, texto }]
export function sugereRespostas(msgs = [], nome = '') {
  const n = primeiroNome(nome);
  // junta as mensagens do cliente desde a última resposta nossa
  const ult = [];
  for (let i = msgs.length - 1; i >= 0 && msgs[i].direcao === 'entrada'; i--) ult.unshift(msgs[i].texto || '');
  const bruto = ult.join('\n'); const t = sem(bruto);
  if (!t.trim()) return [];
  const out = [];
  for (const r of REGRAS) {
    if (r.teste ? r.teste(bruto) : r.t.test(t)) for (const x of r.r(n)) if (!out.some(o => o.texto === x)) out.push({ id: r.id, texto: x });
    if (out.length >= 3) break;
  }
  if (!out.length) out.push({ id: 'geral', texto: `${saudacao()}${n ? ', ' + n : ''}! Recebemos sua mensagem e já vamos te responder.` });
  return out.slice(0, 3);
}

// Respostas automáticas iniciais (a equipe edita em Atendimento > Respostas automáticas)
export const RESPOSTAS_PADRAO = [
  { id: 'horario', palavras: ['horário', 'que horas', 'atendimento'], resposta: 'Olá! Nosso atendimento é de segunda a sexta, das 8h às 18h. Já já alguém da equipe te responde.', ativa: false },
  { id: 'preco', palavras: ['orçamento', 'quanto custa', 'valor'], resposta: 'Olá! Obrigado pelo contato. Para te passar um orçamento certinho, conte um pouco do seu negócio e o que você precisa. Em breve alguém da equipe te responde.', ativa: false },
];
