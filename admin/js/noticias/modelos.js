// Posts padrão: modelos prontos (datas comemorativas, avisos, eventos, convites...).
// {marca} vira o nome/sigla do cliente. Campos entre colchetes ([data], [hora], [local]...) são perguntados antes de usar.
// quando: 'MM-DD' fixo, ou função (ano) => Date para datas móveis.

function pascoa(ano) { // algoritmo de Meeus
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}
const domingo = (ano, mes, n) => { const d = new Date(ano, mes - 1, 1); d.setDate(1 + ((7 - d.getDay()) % 7) + 7 * (n - 1)); return d; };

export const CATEGORIAS = [
  { v: 'datas', r: 'Datas comemorativas' },
  { v: 'avisos', r: 'Avisos e comunicados' },
  { v: 'eventos', r: 'Eventos e convites' },
  { v: 'relacionamento', r: 'Relacionamento' },
];

export const MODELOS_POST = [
  // ---------- datas ----------
  { id: 'ano-novo', cat: 'datas', nome: 'Ano Novo', quando: '01-01', chapeu: 'Feliz Ano Novo', tags: ['Ano Novo', 'Feliz Ano Novo'],
    titulo: 'Feliz Ano Novo!', texto: 'Que o novo ano chegue com saúde, paz e muitas conquistas. Obrigado por caminhar com a {marca} em mais um ano.\n\nSeguimos juntos!' },
  { id: 'mulher', cat: 'datas', nome: 'Dia Internacional da Mulher', quando: '03-08', chapeu: '8 de março', tags: ['Dia da Mulher', 'Respeito'],
    titulo: 'Dia Internacional da Mulher', texto: 'Hoje celebramos a força, a coragem e a dedicação de todas as mulheres. A {marca} reconhece e agradece cada uma que faz parte da nossa história.' },
  { id: 'pascoa', cat: 'datas', nome: 'Páscoa', quando: ano => pascoa(ano), chapeu: 'Feliz Páscoa', tags: ['Páscoa', 'Renovação'],
    titulo: 'Feliz Páscoa!', texto: 'Que esta Páscoa renove a esperança e traga paz a todos os lares. São os votos da {marca}.' },
  { id: 'trabalhador', cat: 'datas', nome: 'Dia do Trabalhador', quando: '05-01', chapeu: '1º de maio', tags: ['Dia do Trabalhador'],
    titulo: 'Dia do Trabalhador', texto: 'Nossa homenagem a quem constrói, todos os dias, um futuro melhor com o próprio trabalho. Feliz Dia do Trabalhador!' },
  { id: 'maes', cat: 'datas', nome: 'Dia das Mães', quando: ano => domingo(ano, 5, 2), chapeu: 'Dia das Mães', tags: ['Dia das Mães', 'Mãe'],
    titulo: 'Feliz Dia das Mães!', texto: 'A todas as mães, o nosso carinho e gratidão pelo amor que cuida, ensina e transforma. A {marca} deseja um dia especial.' },
  { id: 'pais', cat: 'datas', nome: 'Dia dos Pais', quando: ano => domingo(ano, 8, 2), chapeu: 'Dia dos Pais', tags: ['Dia dos Pais', 'Pai'],
    titulo: 'Feliz Dia dos Pais!', texto: 'Aos pais que estão presentes, ensinam pelo exemplo e fazem a diferença, a nossa homenagem. Feliz Dia dos Pais!' },
  { id: 'campo-grande', cat: 'datas', nome: 'Aniversário de Campo Grande', quando: '08-26', chapeu: '26 de agosto', tags: ['Campo Grande', 'Aniversário de Campo Grande'],
    titulo: 'Parabéns, Campo Grande!', texto: 'Parabéns à nossa Capital Morena! Orgulho de fazer parte da história desta cidade. A {marca} celebra com todos os campo-grandenses.' },
  { id: 'independencia', cat: 'datas', nome: 'Independência do Brasil', quando: '09-07', chapeu: '7 de setembro', tags: ['7 de Setembro', 'Brasil'],
    titulo: 'Independência do Brasil', texto: 'Celebramos hoje a nossa independência e o compromisso de construir um país mais justo para todos. Viva o Brasil!' },
  { id: 'ms', cat: 'datas', nome: 'Aniversário de Mato Grosso do Sul', quando: '10-11', chapeu: '11 de outubro', tags: ['Mato Grosso do Sul', 'MS'],
    titulo: 'Parabéns, Mato Grosso do Sul!', texto: 'Hoje é dia de celebrar a criação do nosso estado. Orgulho da nossa terra, da nossa gente e da nossa história. Parabéns, MS!' },
  { id: 'criancas', cat: 'datas', nome: 'Dia das Crianças', quando: '10-12', chapeu: 'Dia das Crianças', tags: ['Dia das Crianças'],
    titulo: 'Feliz Dia das Crianças!', texto: 'Que nunca falte alegria, cuidado e sonhos para as nossas crianças. A {marca} deseja um dia muito especial a todos os pequenos.' },
  { id: 'servidor', cat: 'datas', nome: 'Dia do Servidor Público', quando: '10-28', chapeu: '28 de outubro', tags: ['Servidor Público'],
    titulo: 'Dia do Servidor Público', texto: 'Nossa homenagem a quem dedica a vida a servir a população com compromisso e responsabilidade. Parabéns, servidores!' },
  { id: 'natal', cat: 'datas', nome: 'Natal', quando: '12-25', chapeu: 'Feliz Natal', tags: ['Natal', 'Feliz Natal'],
    titulo: 'Feliz Natal!', texto: 'Que o espírito do Natal traga paz, união e esperança para você e sua família. São os votos de toda a {marca}.' },
  // ---------- avisos ----------
  { id: 'feriado', cat: 'avisos', nome: 'Expediente no feriado', chapeu: 'Aviso', tags: ['Aviso', 'Expediente'], campos: ['feriado', 'data', 'retorno'],
    titulo: 'Expediente no feriado de [feriado]', texto: 'Informamos que, em razão do feriado de [feriado], não haverá expediente no dia [data].\n\nO atendimento volta ao normal em [retorno]. Contamos com a compreensão de todos.' },
  { id: 'horario', cat: 'avisos', nome: 'Mudança de horário', chapeu: 'Comunicado', tags: ['Comunicado', 'Horário de atendimento'], campos: ['a partir de', 'novo horário'],
    titulo: 'Novo horário de atendimento', texto: 'A partir de [a partir de], o atendimento da {marca} passa a ser [novo horário].\n\nFique atento e salve esta informação.' },
  { id: 'comunicado', cat: 'avisos', nome: 'Comunicado geral', chapeu: 'Comunicado', tags: ['Comunicado'], campos: ['assunto'],
    titulo: 'Comunicado: [assunto]', texto: 'A {marca} comunica que [assunto].\n\nEm caso de dúvidas, fale com a nossa equipe pelos canais oficiais.' },
  { id: 'golpe', cat: 'avisos', nome: 'Alerta de golpe', chapeu: 'Atenção', tags: ['Alerta', 'Golpe', 'Segurança'],
    titulo: 'Atenção: cuidado com golpes', texto: 'A {marca} não pede senhas, códigos ou pagamentos por mensagem. Desconfie de contatos de números desconhecidos usando o nosso nome.\n\nNa dúvida, confirme sempre pelos canais oficiais.' },
  // ---------- eventos ----------
  { id: 'convite', cat: 'eventos', nome: 'Convite para evento', chapeu: 'Convite', tags: ['Evento', 'Convite'], campos: ['evento', 'data', 'hora', 'local'],
    titulo: 'Você é nosso convidado: [evento]', texto: 'A {marca} convida você para [evento].\n\n📅 [data]\n🕗 [hora]\n📍 [local]\n\nContamos com a sua presença!' },
  { id: 'assembleia', cat: 'eventos', nome: 'Convocação de assembleia', chapeu: 'Convocação', tags: ['Assembleia', 'Convocação'], campos: ['data', 'hora', 'local', 'pauta'],
    titulo: 'Convocação: Assembleia Geral', texto: 'A {marca} convoca seus associados para a Assembleia Geral.\n\n📅 [data]\n🕗 [hora]\n📍 [local]\n\nPauta: [pauta]\n\nSua participação é muito importante.' },
  { id: 'cobertura', cat: 'eventos', nome: 'Como foi o evento', chapeu: 'Aconteceu', tags: ['Evento'], campos: ['evento'],
    titulo: 'Como foi: [evento]', texto: 'Obrigado a todos que participaram de [evento]! Foi um momento especial para a {marca}.\n\nConfira os registros e marque quem esteve com a gente.' },
  // ---------- relacionamento ----------
  { id: 'aniversariantes', cat: 'relacionamento', nome: 'Aniversariantes do mês', chapeu: 'Parabéns', tags: ['Aniversariantes', 'Parabéns'], campos: ['mês'],
    titulo: 'Aniversariantes de [mês]', texto: 'A {marca} deseja muitas felicidades a todos os aniversariantes de [mês]! Que o novo ano de vida venha cheio de saúde e conquistas.' },
  { id: 'boas-vindas', cat: 'relacionamento', nome: 'Boas-vindas', chapeu: 'Bem-vindos', tags: ['Boas-vindas'],
    titulo: 'Seja bem-vindo à {marca}!', texto: 'Damos as boas-vindas a todos que chegaram recentemente. Estamos à disposição para o que precisar.\n\nConte com a gente!' },
  { id: 'obrigado', cat: 'relacionamento', nome: 'Agradecimento', chapeu: 'Obrigado', tags: ['Gratidão'],
    titulo: 'Obrigado pela confiança!', texto: 'Cada conquista da {marca} é feita com você. Obrigado pela confiança e por seguir com a gente.' },
  { id: 'beneficio', cat: 'relacionamento', nome: 'Divulgar benefício ou serviço', chapeu: 'Benefício', tags: ['Benefícios'], campos: ['benefício', 'como usar'],
    titulo: 'Você sabia? [benefício]', texto: 'Quem faz parte da {marca} tem acesso a [benefício].\n\nComo usar: [como usar]\n\nAproveite!' },
];

// Data do modelo num ano
export function dataDoModelo(m, ano) {
  if (!m.quando) return null;
  if (typeof m.quando === 'function') return m.quando(ano);
  const [mm, dd] = m.quando.split('-').map(Number);
  return new Date(ano, mm - 1, dd);
}
// Próxima ocorrência a partir de hoje (inclui hoje)
export function proximaData(m, hoje = new Date()) {
  const base = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  let d = dataDoModelo(m, base.getFullYear());
  if (d && d < base) d = dataDoModelo(m, base.getFullYear() + 1);
  return d;
}
export const diasAte = (d, hoje = new Date()) => d ? Math.round((d - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 864e5) : null;

// Troca {marca} e [campos]
export function preenche(texto, marca = {}, valores = {}) {
  return String(texto || '').replace(/\{marca\}/g, marca.sigla || marca.nome || 'nossa equipe')
    .replace(/\[([^\]]+)\]/g, (t, k) => (valores[k] || '').trim() || t);
}
