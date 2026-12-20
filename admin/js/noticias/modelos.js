// Posts padrão: modelos prontos (datas comemorativas, avisos, eventos, convites...).
// {marca} vira o nome/sigla do cliente. Campos entre colchetes ([data], [hora], [local]...) são perguntados antes de usar.
// quando: 'MM-DD' fixo, ou função (ano) => Date para datas móveis.
// arte.modelo: 'marca' (padrão) ou 'nota' (nota oficial com o texto completo na arte). formato: 'feed' (padrão) ou 'story' (story/reels 9:16).

function pascoa(ano) { // algoritmo de Meeus
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}
const domingo = (ano, mes, n) => { const d = new Date(ano, mes - 1, 1); d.setDate(1 + ((7 - d.getDay()) % 7) + 7 * (n - 1)); return d; };

export const CATEGORIAS = [
  { v: 'notas', r: 'Notas oficiais' },
  { v: 'reels', r: 'Reels e stories' },
  { v: 'convenios', r: 'Convênios' },
  { v: 'parceiros', r: 'Parceiros' },
  { v: 'homenagens', r: 'Homenagens' },
  { v: 'publicidade', r: 'Publicidade' },
  { v: 'divulgacao', r: 'Divulgação' },
  { v: 'datas', r: 'Datas comemorativas' },
  { v: 'avisos', r: 'Avisos e comunicados' },
  { v: 'eventos', r: 'Eventos e convites' },
  { v: 'relacionamento', r: 'Relacionamento' },
];

const NOTA = { modelo: 'nota' };
export const MODELOS_POST = [
  // ---------- notas oficiais (texto completo na arte, tom formal) ----------
  { id: 'nota-repudio', cat: 'notas', nome: 'Nota de repúdio', chapeu: 'Nota de repúdio', tags: ['Nota de repúdio', 'Posicionamento'], campos: ['contra o quê', 'o que aconteceu'], arte: NOTA,
    titulo: 'Nota de repúdio', texto: 'A {marca} vem a público manifestar seu veemente repúdio [contra o quê].\n\n[o que aconteceu]\n\nNão aceitaremos qualquer forma de desrespeito. Seguiremos atentos e firmes, cobrando das autoridades competentes as providências cabíveis.' },
  { id: 'nota-oficial', cat: 'notas', nome: 'Nota oficial', chapeu: 'Nota oficial', tags: ['Nota oficial', 'Comunicado'], campos: ['assunto', 'posicionamento'], arte: NOTA,
    titulo: 'Nota oficial', texto: 'A {marca}, por meio de sua diretoria, vem a público se manifestar sobre [assunto].\n\n[posicionamento]\n\nSeguimos à disposição pelos canais oficiais.' },
  { id: 'nota-esclarecimento', cat: 'notas', nome: 'Nota de esclarecimento', chapeu: 'Esclarecimento', tags: ['Esclarecimento', 'Comunicado'], campos: ['o que está circulando', 'o que é verdade'], arte: NOTA,
    titulo: 'Nota de esclarecimento', texto: 'Diante de informações que vêm circulando sobre [o que está circulando], a {marca} esclarece:\n\n[o que é verdade]\n\nPedimos que todos confiram as informações apenas pelos nossos canais oficiais antes de compartilhar.' },
  { id: 'nota-solidariedade', cat: 'notas', nome: 'Nota de solidariedade / apoio', chapeu: 'Nota de solidariedade', tags: ['Solidariedade', 'Apoio'], campos: ['a quem', 'motivo'], arte: NOTA,
    titulo: 'Nota de solidariedade', texto: 'A {marca} manifesta sua solidariedade [a quem] [motivo].\n\nNeste momento, nos colocamos à disposição para o que for preciso. Seguimos juntos.' },
  { id: 'nota-pesar-institucional', cat: 'notas', nome: 'Nota de pesar (autoridade ou parceiro)', chapeu: 'Nota de pesar', tags: ['Nota de pesar', 'Luto'], campos: ['nome', 'quem foi'], arte: NOTA,
    titulo: 'Nota de pesar', texto: 'A {marca} lamenta profundamente o falecimento de [nome], [quem foi].\n\nNeste momento de dor, nos solidarizamos com familiares, amigos e colegas, e rogamos a Deus que conforte o coração de todos.' },
  { id: 'nota-agradecimento', cat: 'notas', nome: 'Nota de agradecimento', chapeu: 'Agradecimento', tags: ['Gratidão'], campos: ['a quem', 'motivo'], arte: NOTA,
    titulo: 'Nota de agradecimento', texto: 'A {marca} agradece publicamente [a quem] [motivo].\n\nAtitudes assim fortalecem a nossa causa e fazem a diferença na vida de quem representamos.' },
  // ---------- reels e stories (9:16) ----------
  { id: 'reels-capa', cat: 'reels', nome: 'Capa de reels', formato: 'story', chapeu: 'Assista', tags: ['Reels'], campos: ['tema do vídeo'],
    arte: { botao: 'Assista até o final' },
    titulo: '[tema do vídeo]', texto: '[tema do vídeo]\n\nAssista até o final e compartilhe com quem precisa ver. 🎬' },
  { id: 'reels-dica', cat: 'reels', nome: 'Reels: dica rápida', formato: 'story', chapeu: 'Dica rápida', tags: ['Dica', 'Reels'], campos: ['dica'],
    arte: { destaque: 'Dica', botao: 'Salve para ver depois' },
    titulo: '[dica]', texto: 'Dica rápida da {marca}: [dica]\n\nSalve este vídeo e mande para quem precisa saber.' },
  { id: 'story-aviso', cat: 'reels', nome: 'Story: aviso rápido', formato: 'story', chapeu: 'Aviso', tags: ['Aviso'], campos: ['aviso'],
    titulo: '[aviso]', texto: '[aviso]' },
  { id: 'story-contagem', cat: 'reels', nome: 'Story: contagem para evento', formato: 'story', chapeu: 'Falta pouco', tags: ['Evento'], campos: ['dias', 'evento', 'data'],
    arte: { destaque: 'Faltam [dias] dias', botao: '[data]' },
    titulo: '[evento]', texto: 'Faltam [dias] dias para [evento]! 📅 [data]\n\nAtive o lembrete e não perca.' },
  { id: 'story-enquete', cat: 'reels', nome: 'Story: pergunta / enquete', formato: 'story', chapeu: 'Queremos ouvir você', tags: ['Enquete'], campos: ['pergunta'],
    arte: { botao: 'Responda na caixinha' },
    titulo: '[pergunta]', texto: '[pergunta]\n\nResponda na caixinha do story!' },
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

// ---------- modelos exclusivos da ASPRA-MS ----------
// Seguem o padrão do Instagram @aspra.ms (dez/2026): arte verde e dourada com o brasão no topo, chamada em
// caixa alta, destaque grande dourado, botão dourado e a assinatura "ASPRA somos todos nós.".
// Legendas no tom da associação: falam com "associado(a)", valorizam policiais e bombeiros militares
// e terminam com a assinatura.
const ASS = '\n\nASPRA somos todos nós.';
export const MODELOS_ASPRA = [
  // convênios
  { id: 'aspra-convenio', cat: 'convenios', nome: 'Novo convênio com desconto', chapeu: 'Nova parceria', tags: ['Convênios', 'Benefícios'], campos: ['parceiro', 'desconto', 'o que oferece'],
    arte: { destaque: 'Até [desconto]', titulo: 'de desconto', botao: 'Associado, informe-se sobre este benefício.', parceiro: true },
    titulo: 'Nova parceria: até [desconto] de desconto em [parceiro]', texto: 'Nova parceria para os associados da ASPRA-MS! Agora você tem até [desconto] de desconto em [parceiro]: [o que oferece].\n\nBenefício exclusivo para associados em dia. Procure a ASPRA-MS e informe-se.' + ASS },
  { id: 'aspra-convenio-lista', cat: 'convenios', nome: 'Convênios do mês', chapeu: 'Clube de vantagens', tags: ['Convênios', 'Benefícios'], campos: ['mês', 'convênios'],
    arte: { botao: 'Confira todos os convênios' },
    titulo: 'Convênios de [mês]', texto: 'Ser associado ASPRA-MS vale a pena! Confira os convênios em destaque em [mês]:\n\n[convênios]\n\nApresente sua carteirinha e aproveite.' + ASS },
  { id: 'aspra-convenio-renovado', cat: 'convenios', nome: 'Convênio renovado', chapeu: 'Convênio renovado', tags: ['Convênios'], campos: ['parceiro', 'benefício'],
    arte: { parceiro: true, botao: 'Benefício exclusivo para associados' },
    titulo: 'Parceria renovada!', texto: 'A ASPRA-MS renovou a parceria com [parceiro]. O benefício continua: [benefício].\n\nMais uma vantagem para quem faz parte da nossa associação.' + ASS },
  // parceiros
  { id: 'aspra-parceiro-destaque', cat: 'parceiros', nome: 'Parceiro em destaque', chapeu: 'Parceiro ASPRA-MS', tags: ['Parceiros'], campos: ['parceiro', 'o que faz', 'endereço ou contato'],
    arte: { parceiro: true, botao: 'Associado tem condição especial' },
    titulo: 'Conheça [parceiro]', texto: 'Parceiro em destaque: [parceiro]. [o que faz]\n\n📍 [endereço ou contato]\n\nAssociado ASPRA-MS tem condição especial. Valorize quem valoriza a nossa categoria.' + ASS },
  { id: 'aspra-parceiro-obrigado', cat: 'parceiros', nome: 'Agradecimento ao parceiro', chapeu: 'Gratidão', tags: ['Parceiros', 'Gratidão'], campos: ['parceiro', 'motivo'],
    arte: { parceiro: true },
    titulo: 'Obrigado, [parceiro]!', texto: 'A ASPRA-MS agradece a [parceiro] por [motivo]. Parcerias assim fortalecem a nossa categoria e fazem a diferença na vida dos associados.' + ASS },
  { id: 'aspra-sorteio', cat: 'parceiros', nome: 'Sorteio semanal', chapeu: 'Sorteio semanal', tags: ['Sorteio', 'Associados'], campos: ['número', 'prêmio', 'parceiro', 'data do sorteio'],
    arte: { destaque: '[número]º sorteio', titulo: 'Concorra a [prêmio]', botao: 'Participe até [data do sorteio]', parceiro: true },
    titulo: '[número]º Sorteio Semanal: concorra a [prêmio]', texto: '[número]º SORTEIO SEMANAL! Concorra a [prêmio] com [parceiro].\n\nComo participar:\n1. Curta esta publicação\n2. Compartilhe com seus amigos\n3. Comente marcando policiais e bombeiros militares\n\nQuanto mais comentários, maiores as chances! Sorteio: [data do sorteio]. Exclusivo para associados da ASPRA-MS.' + ASS },
  // homenagens
  { id: 'aspra-parabeniza', cat: 'homenagens', nome: 'ASPRA-MS parabeniza (promoção, formatura)', chapeu: 'ASPRA-MS parabeniza', tags: ['Parabéns', 'Promoção'], campos: ['quem', 'motivo'],
    arte: { moldura: 'larga', titulo: '[quem]' },
    titulo: 'A ASPRA-MS parabeniza [quem]', texto: 'A ASPRA-MS parabeniza [quem] pela [motivo]. Conquista merecida, alcançada com muito esforço, dedicação e compromisso.' + ASS },
  { id: 'aspra-aniversario', cat: 'homenagens', nome: 'Feliz aniversário (associado ou diretor)', chapeu: 'Feliz aniversário', tags: ['Aniversário', 'Parabéns'], campos: ['nome', 'cargo ou graduação', 'data'],
    arte: { moldura: 'retrato', botao: '[data]', titulo: '[nome]' },
    titulo: 'Feliz aniversário, [nome]!', texto: 'Hoje é dia de celebrar! A ASPRA-MS parabeniza [cargo ou graduação] [nome] por mais um ano de vida. Que seja repleto de saúde, conquistas e felicidade.' + ASS },
  { id: 'aspra-soldado', cat: 'homenagens', nome: 'Dia do Soldado', quando: '08-25', chapeu: '25 de agosto', tags: ['Dia do Soldado', 'Praças'],
    titulo: 'Dia do Soldado', texto: 'Hoje homenageamos cada soldado e praça que veste a farda com honra e coragem. A ASPRA-MS tem orgulho de representar vocês.' + ASS },
  { id: 'aspra-bombeiro', cat: 'homenagens', nome: 'Dia do Bombeiro', quando: '07-02', chapeu: '2 de julho', tags: ['Dia do Bombeiro', 'Bombeiro Militar'],
    titulo: 'Dia do Bombeiro', texto: 'A todos os bombeiros militares que arriscam a própria vida para salvar outras, a nossa homenagem e gratidão. Feliz Dia do Bombeiro!' + ASS },
  { id: 'aspra-tiradentes', cat: 'homenagens', nome: 'Tiradentes, patrono das polícias militares', quando: '04-21', chapeu: '21 de abril', tags: ['Tiradentes', 'Polícia Militar'],
    titulo: 'Dia de Tiradentes', texto: 'Tiradentes, patrono cívico da nação e das polícias militares, é exemplo de coragem e compromisso. Nossa homenagem a todos os policiais militares.' + ASS },
  { id: 'aspra-veterano', cat: 'homenagens', nome: 'Homenagem ao veterano (reserva/reforma)', chapeu: 'Homenagem', tags: ['Veteranos', 'Reserva'], campos: ['nome', 'graduação', 'anos de serviço'],
    arte: { moldura: 'retrato', titulo: '[nome]' },
    titulo: 'Nossa homenagem ao [graduação] [nome]', texto: 'A ASPRA-MS presta homenagem ao [graduação] [nome], que dedicou [anos de serviço] anos à segurança da população sul-mato-grossense. Muito obrigado pelos serviços prestados!' + ASS },
  // publicidade
  { id: 'aspra-associe-se', cat: 'publicidade', nome: 'Seja associado', chapeu: 'Associe-se', tags: ['Associe-se', 'Praças'],
    arte: { botao: 'Associe-se agora' },
    titulo: 'Juntos somos mais fortes', texto: 'Policial ou bombeiro militar, venha fazer parte da ASPRA-MS! Associado tem assessoria jurídica, convênios com descontos, sede própria e uma associação que luta pelos direitos da categoria.\n\nChame a gente no WhatsApp e associe-se.' + ASS },
  { id: 'aspra-juridico', cat: 'publicidade', nome: 'Jurídico ASPRA-MS', chapeu: 'Jurídico ASPRA-MS', tags: ['Jurídico', 'Associados'],
    arte: { botao: 'Fale com o jurídico' },
    titulo: 'Assessoria jurídica para o associado', texto: 'O associado ASPRA-MS conta com assessoria jurídica especializada nas demandas de policiais e bombeiros militares.\n\nAgende seu atendimento pelos canais oficiais da associação.' + ASS },
  { id: 'aspra-vitoria', cat: 'publicidade', nome: 'Vitória do jurídico', chapeu: 'Vitória do jurídico ASPRA-MS', tags: ['Jurídico', 'Vitória'], campos: ['resultado', 'caso'],
    arte: { destaque: '[resultado]', titulo: '[caso]' },
    titulo: 'Vitória do jurídico ASPRA-MS: [caso]', texto: 'Mais uma vitória do jurídico ASPRA-MS! [resultado]: [caso].\n\nAssociado, a nossa equipe jurídica está do seu lado. Conte com a gente.' + ASS },
  { id: 'aspra-sede', cat: 'publicidade', nome: 'Sede própria / espaço do associado', chapeu: 'Sede própria', tags: ['Sede própria', 'Lazer'], campos: ['o que tem'],
    arte: { botao: 'Reserve pelo WhatsApp' },
    titulo: 'Espaço do associado', texto: 'A sede própria da ASPRA-MS é sua! [o que tem].\n\nAssociado em dia pode reservar pelos canais oficiais.' + ASS },
  // divulgação
  { id: 'aspra-evento', cat: 'divulgacao', nome: 'Evento ASPRA-MS', chapeu: 'Evento', tags: ['Evento', 'Associados'], campos: ['evento', 'data', 'hora', 'local'],
    arte: { botao: '[data] · [hora]' },
    titulo: '[evento]', texto: 'A ASPRA-MS convida os associados e familiares para [evento].\n\n📅 [data]\n🕗 [hora]\n📍 [local]\n\nContamos com a sua presença!' + ASS },
  { id: 'aspra-comunicado', cat: 'divulgacao', nome: 'Comunicado oficial', chapeu: 'Comunicado oficial', tags: ['Comunicado'], campos: ['assunto', 'detalhes'],
    titulo: '[assunto]', texto: 'A diretoria da ASPRA-MS comunica aos associados: [detalhes]\n\nEm caso de dúvidas, fale com a associação pelos canais oficiais.' + ASS },
  { id: 'aspra-conquista', cat: 'divulgacao', nome: 'Conquista para a categoria', chapeu: 'Conquista da categoria', tags: ['Conquista', 'Praças'], campos: ['conquista', 'detalhes'],
    titulo: '[conquista]', texto: 'Conquista para a categoria! [detalhes]\n\nA ASPRA-MS segue firme na defesa dos direitos dos praças da PM e do Corpo de Bombeiros Militar de MS.' + ASS },
  // notas oficiais no tom da associação
  { id: 'aspra-repudio', cat: 'notas', nome: 'Nota de repúdio ASPRA-MS', chapeu: 'Nota de repúdio', tags: ['Nota de repúdio', 'Praças'], campos: ['contra o quê', 'o que aconteceu'], arte: NOTA,
    titulo: 'Nota de repúdio', texto: 'A Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul (ASPRA-MS) vem a público manifestar seu veemente repúdio [contra o quê].\n\n[o que aconteceu]\n\nOs praças merecem respeito e valorização. A ASPRA-MS seguirá firme na defesa da categoria e cobrará das autoridades competentes as providências cabíveis.' + ASS },
  { id: 'aspra-nota-oficial', cat: 'notas', nome: 'Nota oficial ASPRA-MS', chapeu: 'Nota oficial', tags: ['Nota oficial', 'Praças'], campos: ['assunto', 'posicionamento'], arte: NOTA,
    titulo: 'Nota oficial', texto: 'A diretoria da ASPRA-MS vem a público se manifestar sobre [assunto].\n\n[posicionamento]\n\nSeguimos à disposição dos associados pelos canais oficiais.' + ASS },
  { id: 'aspra-imprensa', cat: 'divulgacao', nome: 'ASPRA-MS na imprensa', chapeu: 'ASPRA-MS na mídia', tags: ['Imprensa', 'Notícias'], campos: ['veículo', 'assunto'],
    titulo: '[assunto]', texto: 'A ASPRA-MS foi destaque em [veículo] falando sobre [assunto].\n\nConfira a matéria completa no link da bio.' + ASS },
].map(m => ({ ...m, marcas: 'aspra' }));
MODELOS_POST.push(...MODELOS_ASPRA);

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

// Valores de exemplo para as miniaturas dos modelos
export const EXEMPLOS = { desconto: '50%', parceiro: 'Parceiro', 'o que oferece': '', número: '5', prêmio: '1 par de cortesias', 'data do sorteio': '18/12',
  quem: '189 novos sargentos BM', nome: 'Nome do associado', data: '02 de dezembro', hora: '19h', evento: 'Confraternização', resultado: 'Recurso deferido', caso: 'Candidato aprovado',
  assunto: 'o assunto', conquista: 'Conquista da categoria', mês: 'dezembro', feriado: 'Natal', benefício: 'Benefício', veículo: 'Imprensa', 'cargo ou graduação': '', graduação: '',
  'contra o quê': 'às declarações que desrespeitam a categoria', 'o que aconteceu': 'Resumo do fato que motivou a nota, com data e contexto, em linguagem firme e respeitosa.',
  posicionamento: 'Texto com o posicionamento da diretoria.', 'o que está circulando': 'o assunto', 'o que é verdade': 'Explicação clara do que de fato aconteceu.',
  'a quem': 'aos colegas', motivo: 'neste momento difícil', 'quem foi': 'grande parceiro da nossa entidade', 'tema do vídeo': 'Tema do vídeo', dica: 'Dica rápida',
  aviso: 'Aviso rápido', dias: '5', pergunta: 'O que você quer ver aqui?' };

// Troca {marca} e [campos]
export function preenche(texto, marca = {}, valores = {}) {
  return String(texto || '').replace(/\{marca\}/g, marca.sigla || marca.nome || 'nossa equipe')
    .replace(/\[([^\]]+)\]/g, (t, k) => (valores[k] || '').trim() || t);
}
