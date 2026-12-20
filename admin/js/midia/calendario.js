// Semana de mídias: linha editorial, datas comemorativas, lembretes e horários sugeridos.
// Serve para qualquer cliente. Clientes de segurança pública (como a ASPRA-MS: praças da PM e do
// Corpo de Bombeiros Militar de MS) ganham datas e temas próprios da PM-MS e do CBMMS.
import { MODELOS_POST, dataDoModelo, serveParaMarca, fraseDaSemana } from '../noticias/modelos.js';
import { eAspra } from '../noticias/marcas.js';

export const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const TIPOS = [{ v: 'story', r: 'Story' }, { v: 'reels', r: 'Capa de Reels' }];
// Estilo padrão de cada uma das 3 opções (lista completa em semana-arte.js)
export const ESTILOS_PADRAO = ['marca', 'editorial', 'destaque'];
// Rodízio de layouts da semana: cada tipo (story/reels) muda de layout todo dia, nunca 2 dias seguidos iguais.
// Os de foto usam o banco de imagens do cliente; sem foto viram o tipográfico (modeloSemFoto).
export const ESTILOS_RODIZIO = ['tela-cheia', 'tipografico', 'recorte', 'colagem']; // modelos de agência (noticias/agencia.js)
export const estiloDoDia = (i, tipo) => ESTILOS_RODIZIO[(i + (tipo === 'reels' ? 2 : 0)) % ESTILOS_RODIZIO.length];
export const novoUid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
// 3 horários por tipo (um para cada opção). Sábado tem rotina diferente.
const HORAS = {
  story: { util: ['07:30', '12:00', '19:30'], sab: ['09:00', '12:30', '18:00'] },
  reels: { util: ['11:30', '18:30', '20:30'], sab: ['10:30', '17:00', '19:30'] },
};
export const horarios = (tipo, diaSemana) => HORAS[tipo][diaSemana === 5 ? 'sab' : 'util'];

// Cliente de segurança pública (PM, bombeiros, associações de praças)
export const eSeguranca = m => eAspra(m) || /pol[ií]cia|bombeiro|militar|pra[çc]as|\bpm\b|\bbm\b/i.test(`${m?.nome || ''} ${m?.palavras || ''}`);

// ---------- datas ----------
// Datas próprias da PM-MS e do Corpo de Bombeiros Militar de MS (conferidas em dez/2026):
// PMMS criada em 5/9/1835; CBMMS independente da PM em 5/10/1989 (Constituição de MS) e criado em 19/8/1964.
const ASS = '\n\nASPRA somos todos nós.';
export const DATAS_SEGURANCA = [
  { id: 'pmms', quando: '09-05', nome: 'Aniversário da Polícia Militar de MS', chapeu: '5 de setembro', titulo: 'Parabéns, Polícia Militar de MS!', destaque: () => `${new Date().getFullYear() - 1835} anos`,
    legenda: 'Desde 1835 a Polícia Militar protege Mato Grosso do Sul. Parabéns a cada policial militar que veste a farda com honra, coragem e compromisso com a população.' + ASS },
  { id: 'cbmms', quando: '10-05', nome: 'Aniversário do Corpo de Bombeiros Militar de MS', chapeu: '5 de outubro', titulo: 'Parabéns, Bombeiros Militares de MS!', destaque: () => `${new Date().getFullYear() - 1989} anos`,
    legenda: 'Em 5 de outubro de 1989 o Corpo de Bombeiros Militar de MS se tornou corporação independente. Nossa homenagem a quem salva vidas todos os dias.' + ASS },
  { id: 'bombeiro-criacao', quando: '08-19', nome: 'Criação do Corpo de Bombeiros (1964)', chapeu: '19 de agosto', titulo: 'Uma história que salva vidas',
    legenda: 'Em 19 de agosto de 1964 nascia o Corpo de Bombeiros que hoje protege Mato Grosso do Sul. Orgulho de cada bombeiro militar que escreveu e escreve essa história.' + ASS },
  { id: 'setembro-amarelo', quando: '09-10', nome: 'Setembro Amarelo: prevenção ao suicídio', chapeu: 'Setembro Amarelo', titulo: 'Falar é a melhor solução',
    legenda: 'Policiais e bombeiros militares cuidam de todos. E quem cuida de vocês? Se precisar, procure ajuda: CVV 188, ligação gratuita, 24 horas. Você não está sozinho.' + ASS },
  { id: 'aposentado', quando: '01-24', nome: 'Dia Nacional do Aposentado', chapeu: '24 de janeiro', titulo: 'Obrigado, veteranos!',
    legenda: 'Hoje homenageamos os policiais e bombeiros militares da reserva e reformados. Uma vida dedicada a proteger Mato Grosso do Sul merece todo o nosso respeito.' + ASS },
  { id: 'reservista', quando: '12-16', nome: 'Dia do Reservista', chapeu: '16 de dezembro', titulo: 'Dia do Reservista',
    legenda: 'Nossa homenagem a todos os militares da reserva, que seguem sendo exemplo de dedicação e amor à farda.' + ASS },
];
const comum = id => MODELOS_POST.find(m => m.id === id);
// Datas para todos os clientes (vêm dos Posts padrão) + as de segurança pública quando o cliente for desse ramo
export function datasDoCliente(marca) {
  const seg = eSeguranca(marca);
  const base = MODELOS_POST.filter(m => m.quando && serveParaMarca(m, marca)) // só as datas do ramo (e da UF) do cliente
    .map(m => ({ id: m.id, quando: m.quando, nome: m.nome, chapeu: m.chapeu, titulo: m.titulo, legenda: m.texto, modelo: m.id }));
  return seg ? [...base, ...DATAS_SEGURANCA] : base;
}
export function dataEm(d, ano) {
  if (typeof d.quando === 'function') return d.quando(ano);
  const [mm, dd] = d.quando.split('-').map(Number); return new Date(ano, mm - 1, dd);
}
const iso = d => d.toLocaleDateString('sv-SE');
// Datas que caem num intervalo [ini, fim] (inclusive)
export function datasEntre(marca, ini, fim) {
  const out = [];
  for (const d of datasDoCliente(marca)) for (const ano of new Set([ini.getFullYear(), fim.getFullYear()])) {
    const x = dataEm(d, ano); if (x >= ini && x <= fim) out.push({ ...d, data: iso(x), quando_d: x });
  }
  return out.sort((a, b) => a.quando_d - b.quando_d);
}
// Lembretes: o que vem nos próximos N dias a partir do fim da semana
export function lembretes(marca, segunda, dias = 35) {
  const ini = new Date(segunda); ini.setDate(ini.getDate() + 7);
  const fim = new Date(segunda); fim.setDate(fim.getDate() + 7 + dias);
  return datasEntre(marca, ini, fim).map(d => ({ data: d.data, nome: d.nome, faltam: Math.round((d.quando_d - segunda) / 864e5) }));
}

// ---------- linha editorial (um tema por dia, 3 variações de texto) ----------
// Cada variação: chapeu, titulo, destaque, botao, story (texto curto da tela) e reels (roteiro).
const R = (...cenas) => cenas.map((c, i) => `Cena ${i + 1}: ${c}`).join('\n');
const LINHA = {
  seguranca: [
    { tema: 'Homenagem à tropa', v: [
      { chapeu: 'Começo de semana', titulo: 'Boa semana, guerreiros!', botao: 'Conte com a ASPRA-MS', story: 'Que a semana seja de serviço tranquilo e volta segura para casa.',
        reels: R('Policial ou bombeiro ajustando a farda (2s).', 'Texto: "Mais uma semana protegendo MS".', 'Cortes rápidos de viatura, quartel e equipe (6s).', 'Brasão da ASPRA-MS + "ASPRA somos todos nós."') },
      { chapeu: 'Orgulho da farda', titulo: 'Servir e proteger', destaque: 'Todos os dias', story: 'Nossa homenagem a quem começa a semana cuidando de todos.',
        reels: R('Close no brasão da corporação (2s).', 'Frase em tela: "Enquanto a cidade acorda, eles já estão de serviço".', 'Imagens de troca de turno (6s).', 'Assinatura ASPRA-MS.') },
      { chapeu: 'Praças de MS', titulo: 'A força da nossa categoria', botao: 'Juntos somos mais fortes', story: 'Praças da PM e do Corpo de Bombeiros: a ASPRA-MS está com vocês.',
        reels: R('Grupo de associados reunidos (3s).', 'Texto: "Somos praças, somos família".', 'Depoimento curto de um associado (8s).', 'Convite: "Associe-se" + brasão.') },
    ] },
    { tema: 'Jurídico e direitos', v: [
      { chapeu: 'Jurídico ASPRA-MS', titulo: 'Conheça seus direitos', botao: 'Fale com o jurídico', story: 'Dúvida sobre promoção, férias ou descontos? O jurídico da ASPRA-MS orienta você.',
        reels: R('Advogado(a) da ASPRA-MS se apresenta (3s).', 'Pergunta em tela: "Você sabe quais são os seus direitos?"', 'Dica rápida em 2 frases (10s).', 'Chamada: "Agende pelo WhatsApp".') },
      { chapeu: 'Você sabia?', titulo: 'Associado tem assessoria jurídica', destaque: 'Jurídico', story: 'Atendimento especializado nas demandas de policiais e bombeiros militares.',
        reels: R('Texto: "Você sabia?" (2s).', 'Mostrar o atendimento na sede (5s).', 'Lista: promoções, processos, sindicâncias (6s).', 'Brasão + "Fale com a gente".') },
      { chapeu: 'Dica do jurídico', titulo: 'Guarde seus documentos', botao: 'Tire suas dúvidas', story: 'Escalas, boletins e contracheques ajudam a defender seus direitos. Guarde tudo!',
        reels: R('Mãos organizando uma pasta de documentos (3s).', 'Texto: "3 documentos que todo praça deve guardar".', 'Lista animada (9s).', 'Chamada para o jurídico.') },
    ] },
    { tema: 'Convênios e benefícios', v: [
      { chapeu: 'Clube de vantagens', titulo: 'Descontos para associados', destaque: 'Até 50%', botao: 'Confira os convênios', story: 'Saúde, educação, lazer e muito mais. Apresente sua carteirinha!',
        reels: R('Carteirinha da ASPRA-MS na mão (2s).', 'Texto: "Onde a sua carteirinha vale desconto".', 'Fachadas de 3 parceiros (9s).', 'Chamada: "Veja todos no site".') },
      { chapeu: 'Parceiro em destaque', titulo: 'Vantagem de quem é ASPRA', botao: 'Associado tem condição especial', story: 'Conheça o parceiro da semana e aproveite o benefício exclusivo.',
        reels: R('Fachada do parceiro (3s).', 'Representante do parceiro fala o benefício (8s).', 'Texto com o desconto.', 'Brasão + "Benefício exclusivo".') },
      { chapeu: 'Benefícios', titulo: 'Ser associado vale a pena', destaque: 'Convênios', story: 'Assessoria jurídica, convênios e sede própria. Tudo isso é seu.',
        reels: R('Texto: "O que você ganha sendo ASPRA-MS?" (2s).', 'Ícones: jurídico, convênios, sede (8s).', 'Associado sorrindo (3s).', 'Chamada: "Associe-se".') },
    ] },
    { tema: 'Institucional e conquistas', v: [
      { chapeu: 'ASPRA-MS em ação', titulo: 'Trabalhando pela categoria', botao: 'Acompanhe a ASPRA-MS', story: 'Reuniões, visitas e pautas em defesa dos praças. Veja o que fizemos nesta semana.',
        reels: R('Diretoria em reunião (3s).', 'Texto: "Por dentro da semana da ASPRA-MS".', 'Cortes de agenda e visitas (8s).', 'Assinatura ASPRA-MS.') },
      { chapeu: 'Conquista da categoria', titulo: 'Juntos somos mais fortes', destaque: 'União e Justiça', story: 'Cada conquista é fruto da união dos praças. Siga com a gente.',
        reels: R('Texto: "Isso foi conquista de vocês" (2s).', 'Mostrar a conquista em 2 frases (8s).', 'Fotos de associados (4s).', 'Lema: União e Justiça.') },
      { chapeu: 'Bastidores', titulo: 'Quem faz a ASPRA-MS', botao: 'Conheça a diretoria', story: 'Conheça as pessoas que trabalham todos os dias pelos associados.',
        reels: R('Apresentação rápida de um diretor (5s).', 'O que ele faz pela categoria (6s).', 'Equipe reunida (3s).', 'Assinatura ASPRA-MS.') },
    ] },
    { tema: 'Engajamento e sorteio', v: [
      { chapeu: 'Sorteio semanal', titulo: 'Concorra a prêmios', destaque: 'Sorteio', botao: 'Curta, compartilhe e comente', story: 'Participe do sorteio da semana! Exclusivo para associados.',
        reels: R('Prêmio na mesa (2s).', 'Texto: "Sorteio da semana!"', 'Passo a passo: curta, compartilhe, comente (8s).', 'Data do sorteio + brasão.') },
      { chapeu: 'Enquete', titulo: 'Sua opinião importa', botao: 'Responda no story', story: 'Qual benefício você mais usa? Vote na enquete!',
        reels: R('Pergunta em tela (2s).', 'Opções aparecendo uma a uma (6s).', 'Texto: "Comente a sua!" (3s).', 'Assinatura ASPRA-MS.') },
      { chapeu: 'Sextou!', titulo: 'Bom descanso a quem folga', destaque: 'Sextou', story: 'E força a quem está de serviço no fim de semana. Volte em segurança!',
        reels: R('Texto: "Sextou para uns, plantão para outros" (3s).', 'Cortes de folga x serviço (8s).', 'Mensagem de respeito à escala (3s).', 'Brasão ASPRA-MS.') },
    ] },
    { tema: 'Família e sede', v: [
      { chapeu: 'Fim de semana', titulo: 'A sede é sua e da sua família', botao: 'Reserve pelo WhatsApp', story: 'Lazer para o associado e a família. Reserve seu espaço!',
        reels: R('Família chegando à sede (3s).', 'Piscina, churrasqueira, área de lazer (8s).', 'Texto: "Reserve pelo WhatsApp".', 'Brasão ASPRA-MS.') },
      { chapeu: 'Família militar', titulo: 'Por trás da farda, uma família', destaque: 'Família', story: 'Homenagem às famílias que apoiam policiais e bombeiros todos os dias.',
        reels: R('Militar chegando em casa (3s).', 'Abraço da família (3s).', 'Texto: "Eles também servem" (4s).', 'Assinatura ASPRA-MS.') },
      { chapeu: 'Bom sábado', titulo: 'Descanso merecido', botao: 'Aproveite com quem você ama', story: 'Bom sábado a todos os associados e suas famílias!',
        reels: R('Paisagem de MS (3s).', 'Momentos de lazer (8s).', 'Texto: "Bom fim de semana".', 'Brasão ASPRA-MS.') },
    ] },
  ],
  geral: [
    { tema: 'Motivação de começo de semana', v: [
      { chapeu: 'Boa semana', titulo: 'Bora começar com tudo!', botao: 'Conte com a gente', story: 'Desejamos uma semana produtiva e cheia de conquistas.', reels: R('Abertura do espaço/loja (3s).', 'Texto: "Começou a semana!"', 'Equipe em ação (6s).', 'Logo + chamada.') },
      { chapeu: 'Segunda-feira', titulo: 'Nova semana, novas oportunidades', destaque: 'Bora!', story: 'O que você vai conquistar nesta semana?', reels: R('Pergunta em tela (2s).', 'Cortes rápidos do dia a dia (8s).', 'Frase motivacional (3s).', 'Logo.') },
      { chapeu: 'Começo de semana', titulo: 'Estamos prontos para atender você', botao: 'Fale com a gente', story: 'Atendimento aberto. Chame no WhatsApp!', reels: R('Equipe acenando (2s).', 'Mostrar o atendimento (8s).', 'Contato na tela (3s).', 'Logo.') },
    ] },
    { tema: 'Dica ou serviço', v: [
      { chapeu: 'Dica da semana', titulo: 'Você sabia?', botao: 'Saiba mais', story: 'Uma dica rápida que faz diferença no seu dia a dia.', reels: R('Pergunta em tela (2s).', 'Dica em 3 passos (10s).', 'Resumo (2s).', 'Logo + "Siga para mais dicas".') },
      { chapeu: 'Nossos serviços', titulo: 'Como podemos ajudar você', destaque: 'Serviços', story: 'Conheça tudo o que fazemos por você.', reels: R('Problema do cliente (3s).', 'Como resolvemos (8s).', 'Resultado (3s).', 'Contato.') },
      { chapeu: 'Passo a passo', titulo: 'Simples assim', botao: 'Peça já', story: 'Veja como é fácil contratar.', reels: R('Passo 1 (3s).', 'Passo 2 (3s).', 'Passo 3 (3s).', 'Chamada para ação.') },
    ] },
    { tema: 'Produto ou benefício', v: [
      { chapeu: 'Destaque da semana', titulo: 'Feito para você', destaque: 'Novidade', botao: 'Confira', story: 'Conheça o destaque desta semana.', reels: R('Produto em close (3s).', 'Detalhes e benefícios (8s).', 'Preço ou condição (3s).', 'Chamada.') },
      { chapeu: 'Oferta', titulo: 'Condição especial', destaque: 'Só esta semana', story: 'Aproveite antes que acabe!', reels: R('Texto: "Oferta da semana" (2s).', 'Produto/serviço (8s).', 'Condição em tela (3s).', 'Contato.') },
      { chapeu: 'Mais vendido', titulo: 'O queridinho dos clientes', botao: 'Garanta o seu', story: 'Descubra por que todo mundo ama.', reels: R('Depoimento de cliente (6s).', 'Produto em uso (5s).', 'Chamada (3s).', 'Logo.') },
    ] },
    { tema: 'Bastidores e equipe', v: [
      { chapeu: 'Bastidores', titulo: 'Por trás de cada entrega', botao: 'Conheça a equipe', story: 'Um pouco do nosso dia a dia.', reels: R('Começo do expediente (3s).', 'Equipe trabalhando (8s).', 'Resultado final (3s).', 'Logo.') },
      { chapeu: 'Nossa equipe', titulo: 'Gente que faz acontecer', destaque: 'Equipe', story: 'Conheça quem cuida de você.', reels: R('Apresentação de um membro da equipe (6s).', 'O que ele faz (5s).', 'Equipe reunida (3s).', 'Logo.') },
      { chapeu: 'Nossa história', titulo: 'Como tudo começou', botao: 'Saiba mais', story: 'Cada conquista tem uma história.', reels: R('Foto antiga (3s).', 'Hoje (3s).', 'Frase da trajetória (5s).', 'Logo.') },
    ] },
    { tema: 'Engajamento', v: [
      { chapeu: 'Enquete', titulo: 'Sua opinião importa', botao: 'Vote no story', story: 'Qual você prefere? Vote!', reels: R('Pergunta (2s).', 'Opções (6s).', 'Texto: "Comente!" (3s).', 'Logo.') },
      { chapeu: 'Sextou', titulo: 'Bom fim de semana!', destaque: 'Sextou', story: 'Que o fim de semana seja incrível.', reels: R('Clima de sexta (3s).', 'Cortes divertidos (8s).', 'Mensagem (3s).', 'Logo.') },
      { chapeu: 'Sorteio', titulo: 'Concorra a prêmios', destaque: 'Sorteio', botao: 'Participe', story: 'Curta, compartilhe e comente para participar.', reels: R('Prêmio (2s).', 'Regras (8s).', 'Data (2s).', 'Logo.') },
    ] },
    { tema: 'Comunidade e família', v: [
      { chapeu: 'Bom sábado', titulo: 'Aproveite o fim de semana', botao: 'Estamos abertos', story: 'Bom sábado a todos!', reels: R('Clima de sábado (3s).', 'Momentos leves (8s).', 'Mensagem (3s).', 'Logo.') },
      { chapeu: 'Comunidade', titulo: 'Juntos fazemos mais', destaque: 'Juntos', story: 'Obrigado por fazer parte da nossa história.', reels: R('Clientes e comunidade (6s).', 'Ação social ou evento (5s).', 'Agradecimento (3s).', 'Logo.') },
      { chapeu: 'Família', titulo: 'Momentos que importam', botao: 'Compartilhe', story: 'Marque quem você ama!', reels: R('Família reunida (4s).', 'Momentos (6s).', 'Texto: "Marque alguém" (3s).', 'Logo.') },
    ] },
  ],
};
export const linhaDe = marca => LINHA[eSeguranca(marca) ? 'seguranca' : 'geral'];

// Legenda padrão de uma opção
export function legendaDe(v, tema, marca, tipo) {
  const ass = marca?.slogan ? '\n\n' + marca.slogan : '';
  const base = tipo === 'story' ? v.story : `${v.titulo}. ${v.story}`;
  const tags = (marca?.hashtags_noticias || '').trim();
  return (base + ass + (tags ? '\n\n' + tags : '')).trim();
}

// Monta a semana inteira (segunda a sábado) com 3 opções por story e por reels
// Uma opção por peça (12 peças na semana). Mais opções só quando a equipe pede ("Gerar outra opção").
export function montaSemana(marca, segunda) {
  const fim = new Date(segunda); fim.setDate(fim.getDate() + 6);
  const datas = datasEntre(marca, segunda, fim);
  return DIAS.map((nome, i) => {
    const d = new Date(segunda); d.setDate(d.getDate() + i);
    const com = comDoDia(datas, d, i);
    const slots = {};
    for (const t of TIPOS) slots[t.v] = { escolhida: null, status: null, obs: '', opcoes: [opcaoN(marca, d, i, t.v, com, 0, estiloDoDia(i, t.v))] };
    return { data: iso(d), dia: nome, tema: com ? com.nome : linhaDe(marca)[i].tema, comemorativa: com ? com.nome : null, slots };
  });
}
// data comemorativa do dia (domingo vai para o sábado)
function comDoDia(datas, d, i) { return datas.find(x => x.data === iso(d)) || (i === 5 ? datas.find(x => x.quando_d.getDay() === 0) : null); }
function opcaoN(marca, d, i, tipo, com, k, estilo) {
  const L = linhaDe(marca)[i], hs = horarios(tipo, i);
  let v = com ? variacaoData(com, k % 3, marca) : L.v[k % 3];
  // segunda sem data especial: story abre a semana com uma frase do ramo do cliente (muda a cada semana)
  if (!com && i === 0 && tipo === 'story') v = { ...v, story: fraseDaSemana(marca, d, k) };
  return { uid: novoUid(), estilo, horario: hs[k % 3], chapeu: v.chapeu || '', titulo: v.titulo || '', destaque: v.destaque || '', botao: '',
    texto: tipo === 'story' ? (v.story || '') : (v.reels || ''), legenda: com && v.legenda ? v.legenda : legendaDe(v, L.tema, marca, tipo) };
}
// "Gerar outra opção": próximo texto da linha do dia, com um layout que a peça ainda não tem
export function outraOpcao(marca, dia, i, tipo) {
  const d = new Date(dia.data + 'T12:00:00'), s = dia.slots[tipo], k = s.opcoes.length;
  const ini = new Date(d); ini.setDate(ini.getDate() - i); const fim = new Date(ini); fim.setDate(fim.getDate() + 6);
  const com = comDoDia(datasEntre(marca, ini, fim), d, i);
  const usados = new Set(s.opcoes.map(o => o.estilo));
  const estilo = ESTILOS_RODIZIO.find(e => !usados.has(e)) || ESTILOS_RODIZIO[k % ESTILOS_RODIZIO.length];
  return opcaoN(marca, d, i, tipo, com, k, estilo);
}
function variacaoData(com, k, marca) {
  const destaque = typeof com.destaque === 'function' ? com.destaque() : (com.destaque || '');
  const nomeM = marca?.sigla || marca?.nome || '';
  const titulo = String(com.titulo || com.nome).replace(/\{marca\}/g, nomeM);
  const legenda = String(com.legenda || '').replace(/\{marca\}/g, nomeM);
  const curto = legenda.split(/\n/)[0];
  return [
    { chapeu: com.chapeu, titulo, destaque: '', botao: nomeM ? 'Homenagem ' + nomeM : '', story: curto, legenda, reels: R('Abertura com a data em tela (2s).', `Texto: "${titulo}".`, 'Imagens que representem a data (8s).', 'Mensagem final + assinatura.') },
    { chapeu: com.chapeu, titulo: com.nome, destaque: destaque || com.chapeu, story: curto, legenda, reels: R(`Número/destaque em tela: "${destaque || com.chapeu}" (2s).`, 'Linha do tempo ou fotos (8s).', `Texto: "${titulo}" (3s).`, 'Assinatura.') },
    { chapeu: 'Homenagem', titulo, botao: 'Compartilhe esta homenagem', story: curto, legenda, reels: R('Depoimento curto sobre a data (8s).', 'Fotos de quem é homenageado (4s).', `Texto: "${titulo}".`, 'Assinatura.') },
  ][k];
}
