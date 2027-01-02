// Robô de pedidos de post: entende o pedido que o cliente manda no WhatsApp em texto livre
// ("gui, preciso de um post do novo convênio com a Farmácia X", "cria uma nota de repúdio sobre...",
// "faleceu o associado Fulano...") e monta o post modelo (título, texto, tags) com a marca do cliente.
// Só regras de texto, sem custo. Roda no painel e no servidor (robô do WhatsApp).
import { pareceNotaDePesar, achaData, achaHora, achaLocal, dataExtenso, titulo as tituloCaso } from '../pesar/extrai.js';
import { MODELOS_POST, preenche, roteiroDe } from '../noticias/modelos.js';

const tira = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const limpa = s => String(s || '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const ponto = s => { s = String(s || '').trim(); return !s || /[.!?…]$/.test(s) ? s : s + '.'; };
const modelo = id => MODELOS_POST.find(m => m.id === id);

// ---------- é um pedido de post? ----------
const VERBO = /\b(cri[ae]|criar|crie|faz|fazer|faca|facam|mont[ae]|montar|ger[ae]|gerar|prepar[ae]|preparar|preciso|precisamos|precisava|pode|poderia|consegue|solicit|quero|queria|gostaria|divulg|public[ae]|postar|poste|post[ae]|manda|mandar|elabor)/;
const PECA = /\b(post|posts|postagem|arte|artes|publicacao|card|story|stories|storie|flyer|folder|banner|nota|comunicado|divulgacao|convite|informativo|carrossel|reels|feed)\b/;
export function ePedido(texto) {
  const t = tira(texto);
  if (pareceNotaDePesar(texto) && /(falec|obito|velorio|sepult|nos deixou|morreu|luto|pesar)/.test(t)) return true;
  return VERBO.test(t) && PECA.test(t);
}

// ---------- tipos de post ----------
// re: palavras que indicam o tipo (no texto sem acento). Ordem importa: o primeiro que bater vence.
export const TIPOS = [
  { id: 'pesar', nome: 'Nota de pesar', re: /(falec|obito|velorio|sepultament|nos deixou|morreu|nota de pesar|nota de falecimento|\bluto\b)/ },
  { id: 'repudio', nome: 'Nota de repúdio', re: /repudi/ },
  { id: 'oficial', nome: 'Nota oficial', re: /(nota oficial|esclareciment|posicionamento|nota publica|nota a imprensa|direito de resposta)/ },
  { id: 'sorteio', nome: 'Sorteio', re: /(sorteio|sortear|promocao valendo|concorra)/ },
  { id: 'vitoria', nome: 'Vitória do jurídico', re: /(vitoria|ganho de causa|ganhamos|decisao favoravel|liminar|deferid|sentenca favoravel)/ },
  { id: 'convenio', nome: 'Novo convênio', re: /(convenio|conveniad|parceria|parceir[oa]|desconto|cupom)/ },
  { id: 'assembleia', nome: 'Convocação de assembleia', re: /(assembleia|convocacao|convocar)/ },
  { id: 'aniversariantes', nome: 'Aniversariantes do mês', re: /aniversariantes/ },
  { id: 'feriado', nome: 'Expediente no feriado', re: /(feriado|ponto facultativo|nao havera expediente|sem expediente|recesso)/ },
  { id: 'golpe', nome: 'Alerta de golpe', re: /(golpe|golpista|fraude|falso contato|perfil falso|numero falso)/ },
  { id: 'horario', nome: 'Mudança de horário', re: /(novo horario|mudanca de horario|horario de atendimento|horario de funcionamento)/ },
  { id: 'homenagem', nome: 'Homenagem / parabéns', re: /(homenag|parabeniz|parabens|felicit|reconhecimento|promovid|condecora|medalha|aposentad)/ },
  { id: 'convite', nome: 'Convite para evento', re: /(convite|convidar|evento|festa|confraterniza|palestra|curso|workshop|seminario|reuniao|encontro|torneio|campeonato|jantar|almoco|cafe da manha|missa|culto|solenidade|cerimonia|formatura|inauguracao|live|lancamento)/ },
  { id: 'cobertura', nome: 'Como foi o evento', re: /(como foi|aconteceu|cobertura|fotos do evento|registros do evento|agradecer a presenca)/ },
  { id: 'data', nome: 'Data comemorativa', re: null },
  { id: 'reels', nome: 'Reels', re: null }, // pedido de reels sem tipo mais forte: capa do vídeo + legenda // decidido pelos nomes dos modelos de datas
  { id: 'aniversario', nome: 'Feliz aniversário', re: /(aniversario d[oa] |feliz aniversario|aniversariante do dia|faz anos)/ },
  { id: 'imprensa', nome: 'Na imprensa', re: /(imprensa|entrevista|materia|reportagem|saiu no|saiu na|jornal|tv )/ },
  { id: 'conquista', nome: 'Conquista da categoria', re: /(conquista|aprovad[ao] (a |o )?(lei|projeto|reajuste)|reajuste|sancionad|promulgad)/ },
  { id: 'beneficio', nome: 'Divulgar benefício ou serviço', re: /(beneficio|servico novo|novo servico|plano de saude|odontolog|juridico|assessoria|atendimento juridico)/ },
  { id: 'comunicado', nome: 'Comunicado', re: /(comunicado|aviso|avisar|informar|informamos|informativo|atencao)/ },
  { id: 'noticia', nome: 'Notícia / post', re: null },
];
export const nomeTipo = id => (TIPOS.find(t => t.id === id) || TIPOS.at(-1)).nome;

const DATAS = MODELOS_POST.filter(m => m.cat === 'datas');
function achaDataComemorativa(t) {
  return DATAS.find(m => {
    const n = tira(m.nome).replace(/^dia (internacional )?(da|do|das|dos) /, '');
    return n.length > 3 && t.includes(n);
  });
}

// ---------- partes da mensagem ----------
const SAUDACAO = /^(oi+|ola|ol[aá]|opa|e ai|eai|bom dia|boa tarde|boa noite|tudo bem|tudo bom|td bem|blz|beleza|como vai|salve|fala)\b/;
const VOCATIVO = /^[\p{L}]{2,12}\s*[,!:]\s*/u; // "gui, ..." / "Guilherme: ..."
// Tira saudação, vocativo e o pedido em si ("preciso que crie um post de ... para o instagram"),
// e devolve { tema, detalhes } com o resto da mensagem.
export function partes(texto) {
  let t = limpa(texto).replace(/[*_~]/g, '');
  // frases
  const frases = t.split(/\n+|(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
  const sobra = [];
  let tema = '', peca = '';
  for (let f of frases) {
    let x = f;
    // tira saudações e vocativos do começo (pode ter vários: "oi guilherme tudo bem gui")
    for (let i = 0; i < 6; i++) {
      const antes = x;
      x = x.replace(/^[\s,.;!?-]+/, '');
      const tx = tira(x);
      const m = tx.match(SAUDACAO);
      if (m) { x = x.slice(m[0].length); continue; }
      if (/^(guilherme|gui|rodrigo|miguel|pessoal|galera|equipe|amigo|amiga|querido|querida|meu querido|minha querida)\b/i.test(tx)) { x = x.replace(/^\S+(\s+(querid[oa]))?/, ''); continue; }
      if (VOCATIVO.test(x) && !VERBO.test(tira(x.split(/[,!:]/)[0]))) { x = x.replace(VOCATIVO, ''); continue; }
      if (antes === x) break;
    }
    x = x.replace(/^[\s,.;!?-]+/, '').trim();
    if (!x) continue;
    const tx = tira(x);
    if (!tema && VERBO.test(tx) && PECA.test(tx)) {
      // "preciso que crie um post de um novo convenio para o instagram, com 20% de desconto"
      const m = x.match(/\b(post|posts|postagem|arte|artes|publica[çc][ãa]o|card|story|stories|storie|flyer|folder|banner|comunicado|divulga[çc][ãa]o|convite|informativo|carrossel|reels)\b\s*(?:(?:para|pra|pro|no|na|do|da|de|sobre|com|referente\s+(?:a|ao|à))\b)?\s*(.*)$/i);
      if (m) peca = tira(m[1]);
      let resto = m ? m[2] : x;
      resto = resto.replace(/\b(?:para|pra|pro|no|na)\s+(?:o\s+|a\s+)?(?:instagram|insta|feed|stories|story|facebook|face|redes(?:\s+sociais)?|whats(?:app)?|site)\b/gi, ' ')
        .replace(/^(?:um|uma|o|a|os|as)\s+/i, '').replace(/\s{2,}/g, ' ').replace(/^[\s,:;-]+|[\s,:;-]+$/g, '');
      // o que vem depois de ":" ou de "," longo vira detalhe
      const corte = resto.match(/^(.{3,80}?)\s*(?:[:;]|,\s+(?=\S{3,}\s+\S+\s+\S+))\s*(.+)$/);
      if (corte) { tema = corte[1]; sobra.push(corte[2]); } else tema = resto;
      continue;
    }
    if (/^(obrigad|valeu|vlw|grat[oa]|abra[çc]o|att|atenciosamente|aguardo|fico no aguardo|bjs|beijos)\b/i.test(tx)) continue;
    sobra.push(x);
  }
  tema = tema.trim().replace(/[?!.]+$/, '').replace(/^(?:divulgando|divulgar|anunciando|anunciar|falando|falar|avisando|avisar|informando|informar)\s+(?:(?:sobre|de|do|da|dos|das|que)\s+)?/i, '').replace(/^(?:o|a|os|as)\s+/i, '');
  return { tema, peca, detalhes: sobra.join('\n').trim() };
}

// Nomes próprios: "Farmácia São João", "Clínica Vida & Saúde"
const NOMEP = /([A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][\p{L}0-9'’&.\-]*(?:[ ](?:d[aeo]s?|e|&|[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][\p{L}0-9'’&.\-]*)){0,6})/u;
function depoisDe(texto, re) {
  const m = texto.match(re);
  if (!m) return '';
  const resto = texto.slice(m.index + m[0].length).trim();
  const n = resto.match(new RegExp('^' + NOMEP.source, 'u'));
  if (n) return n[1].replace(/\s+(?:d[aeo]s?|e)$/i, '').replace(/[.,;:]+$/, '');
  // sem maiúscula: pega até vírgula/ponto
  const s = resto.split(/[,.;\n]|\s+(?:com|que|para|pra|onde|no|na|em)\s+/)[0].trim();
  return s.split(/\s+/).length <= 5 ? tituloCaso(s) : '';
}
function campoLivre(txt, re) { const m = txt.match(re); return m ? m[1].trim().replace(/[.,;]+$/, '') : ''; }

export const eAspra = m => /aspra/i.test(`${m?.nome || ''} ${m?.sigla || ''} ${m?.palavras || ''}`);

// Troca o post genérico pelo modelo exclusivo do cliente ASPRA-MS (mesmos dados já lidos)
function aplicaAspra(r, { tipo, bruto, tema, conteudo, quando, usaModelo }) {
  const c = r.campos || {};
  const q = quando();
  const primeira = s => String(s || '').split(/[.!?\n]/)[0].trim();
  switch (tipo) {
    case 'convenio':
      if (c.desconto) usaModelo('aspra-convenio', { parceiro: c.parceiro, desconto: c.desconto, 'o que oferece': (bruto.match(/desconto\s+(?:em|n[oa]s?|para)\s+([^,.\n]+)/i) || [])[1] || (conteudo ? primeira(conteudo) : '') });
      else Object.assign(r, { modelo: 'marca', chapeu: 'Nova parceria', titulo_arte: c.parceiro || 'Nova parceria', botao: 'Associado, informe-se sobre este benefício.', pedeParceiro: true });
      break;
    case 'homenagem': usaModelo('aspra-parabeniza', { quem: c.homenageado || '', motivo: (c.motivo || (conteudo ? primeira(conteudo) : '')).replace(/^(?:pela?|a|o)\s+/i, '') }); if (conteudo) r.texto = r.texto.replace(/(compromisso\.)/, '$1\n\n' + ponto(cap(conteudo))); break;
    case 'aniversario': { const nome = (bruto.match(/anivers[áa]rio\s+d[oa]\s+((?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\p{L}]+\s?){1,5})/u) || [])[1]; usaModelo('aspra-aniversario', { nome: nome?.trim() || '', data: q.data, 'cargo ou graduação': '' }); break; }
    case 'convite': usaModelo('aspra-evento', { evento: r.campos.evento, data: q.data, hora: q.hora, local: r.campos.local }); if (conteudo) r.texto = r.texto.replace(/(Contamos com a sua presença!)/, ponto(cap(conteudo)) + '\n\n$1'); break;
    case 'comunicado': usaModelo('aspra-comunicado', { assunto: r.campos.assunto ? cap(r.campos.assunto) : '', detalhes: conteudo ? ponto(cap(conteudo)) : '' }); break;
    case 'sorteio': { const n = (bruto.match(/(\d+)\s*[ºo°]?\s*sorteio/i) || [])[1]; const pm = bruto.match(/(?:pr[êe]mio|concorr\w*|sortear|vale)\s*(?:[ée]\s+|:\s*|a\s+)?([^,.\n]+?)(?=\s+(?:com|d[ao])\s+(?:a\s+|o\s+)?parceir|[,.\n]|$)/i);
      const parc = (bruto.match(/parceir[oa]\s+((?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][\p{L}0-9&'’.\-]*\s?){1,5})/u) || [])[1];
      usaModelo('aspra-sorteio', { 'número': n || '', 'prêmio': pm ? pm[1].trim() : '', parceiro: parc ? parc.trim() : '', 'data do sorteio': q.data }); break; }
    case 'vitoria': usaModelo('aspra-vitoria', { resultado: cap(primeira(tema)) || 'Vitória', caso: conteudo ? primeira(conteudo) : '' }); break;
    case 'conquista': usaModelo('aspra-conquista', { conquista: cap(tema), detalhes: conteudo ? ponto(cap(conteudo)) : '' }); break;
    case 'repudio': r.texto = r.texto.replace(/^A ASPRA-MS vem/, 'A Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul (ASPRA-MS) vem')
      .replace(/na defesa de quem representamos/, 'na defesa dos praças') + '\n\nASPRA somos todos nós.'; break;
    case 'oficial': r.texto = r.texto.replace(/^A ASPRA-MS esclarece/, 'A diretoria da ASPRA-MS esclarece') + '\n\nASPRA somos todos nós.'; break;
    case 'imprensa': usaModelo('aspra-imprensa', { 'veículo': (bruto.match(/\b(?:no|na|ao|à)\s+((?:TV|Rádio|Jornal|Portal|Site|Correio|Campo Grande News|Midiamax|G1|Globo|Record|SBT|Band)[^,.\n]*)/i) || [])[1] || '', assunto: conteudo ? primeira(conteudo) : cap(tema) }); break;
  }
}

// ---------- principal ----------
// Devolve o post modelo: { tipo, nomeTipo, titulo, chapeu, texto, tags, cta, formato, campos, faltando }
export function entendePedido(texto, marca = {}, { hoje = new Date() } = {}) {
  const bruto = limpa(texto);
  const t = tira(bruto);
  const { tema, peca, detalhes } = partes(bruto);
  const temaT = tira(tema);
  const formato = /\b(story|stories|storie|reels?|vertical)\b/.test(t) && !/\b(feed|post)\b/.test(temaT) ? 'story' : 'feed';
  let tipo = (TIPOS.find(x => x.re && (x.re.test(temaT))) || TIPOS.find(x => x.re && x.re.test(t)) || {}).id || '';
  const dataCom = achaDataComemorativa(temaT) || achaDataComemorativa(t);
  if (dataCom && (!tipo || ['homenagem', 'comunicado', 'noticia'].includes(tipo))) tipo = 'data';
  if (!tipo) tipo = 'noticia';
  if (/\breels?\b/.test(t) && ['noticia', 'beneficio', 'comunicado'].includes(tipo)) tipo = 'reels';
  if (tipo !== 'pesar' && !['repudio', 'oficial'].includes(tipo)) {
    if (/^(comunicado|informativo)$/.test(peca)) tipo = 'comunicado';
    else if (peca === 'convite') tipo = 'convite';
  }
  const sigla = marca.sigla || marca.nome || 'nossa entidade';
  const soQuando = f => f.length < 70 && (achaHora(f) || /\b\d{1,2}\/\d{1,2}\b/.test(f)) && !/(sorteio|desconto|pr[êe]mio)/i.test(f);
  const conteudo = String(detalhes || '').split('\n').filter(f => !(['convite', 'assembleia'].includes(tipo) && soQuando(f))).join('\n');
  const faltando = [];
  const r = { tipo, nomeTipo: nomeTipo(tipo), formato, tema, detalhes: conteudo, campos: {}, faltando };

  const usaModelo = (id, valores = {}) => {
    const m = modelo(id); if (!m) return false;
    r.modelo_post = id; r.chapeu = preenche(m.chapeu, marca, valores); r.tags = [...(m.tags || [])];
    r.titulo = preenche(m.titulo, marca, valores); r.texto = preenche(m.texto, marca, valores);
    faltando.length = 0; r.campos = {}; r.roteiro = roteiroDe(m, marca, valores);
    for (const c of m.campos || []) { r.campos[c] = valores[c] || ''; if (!valores[c]) faltando.push(c); }
    if (m.arte) {
      r.modelo = 'marca';
      r.titulo_arte = m.arte.titulo ? preenche(m.arte.titulo, marca, valores) : '';
      r.destaque = m.arte.destaque ? preenche(m.arte.destaque, marca, valores) : '';
      r.botao = m.arte.botao ? preenche(m.arte.botao, marca, valores) : '';
      r.moldura = m.arte.moldura || '';
      r.pedeParceiro = !!m.arte.parceiro;
    }
    return true;
  };
  const quando = () => {
    const d = achaData(bruto, hoje), hr = achaHora(bruto);
    return { data: d ? dataExtenso(d) : '', hora: hr };
  };

  switch (tipo) {
    case 'pesar':
      r.chapeu = 'Nota de pesar'; r.titulo = 'Nota de pesar'; r.texto = bruto; r.tags = ['Nota de pesar', 'Luto'];
      break;
    case 'convenio': {
      const parceiro = depoisDe(bruto, /\b(?:conv[êe]nio|parceria|conveniad[oa])\s+(?:novo\s+)?(?:com|c\/|junto\s+(?:a|ao|à))\s+(?:a\s+|o\s+)?/i)
        || depoisDe(bruto, /\b(?:conv[êe]nio|parceria)\s+(?:d[aeo]\s+|n[ao]\s+)/i)
        || depoisDe(bruto, /\bparceir[oa]\s+(?:é\s+)?(?:a\s+|o\s+)?/i);
      const desc = (bruto.match(/(\d{1,2}(?:[.,]\d)?\s?%)/) || [])[1] || '';
      const tel = (bruto.match(/(\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4})/) || [])[1] || '';
      const end = campoLivre(bruto, /((?:Rua|R\.|Av\.?|Avenida|Pra[çc]a|Travessa|Alameda)\s[^\n]+?)(?=$|\n|\.\s|\s+(?:tel|fone|whats|telefone|site|instagram)\b)/i);
      const insta = (bruto.match(/(@[\w.]{3,30})/) || [])[1] || '';
      const site = (bruto.match(/\b((?:https?:\/\/)?(?:www\.)?[\w-]+\.(?:com|net|org|br|app)(?:\.br)?(?:\/\S*)?)/i) || [])[1] || '';
      r.campos = { parceiro, desconto: desc, telefone: tel, endereço: end, instagram: insta, site };
      if (!parceiro) faltando.push('parceiro');
      r.chapeu = 'Novo convênio';
      r.titulo = parceiro ? `Novo convênio: ${parceiro}` : 'Novo convênio para os associados';
      const linhas = [`A ${sigla} tem um novo convênio${parceiro ? ` com ${parceiro}` : ''}!` + (desc ? ` Associados e dependentes têm ${desc} de desconto.` : ' Mais um benefício para associados e dependentes.')];
      if (conteudo) linhas.push(ponto(cap(conteudo)));
      const info = [end && '📍 ' + end, tel && '📞 ' + tel, insta && '📲 ' + insta, site && '🌐 ' + site].filter(Boolean);
      if (info.length) linhas.push(info.join('\n'));
      linhas.push('Para usar, é só apresentar a carteirinha de associado.');
      r.texto = linhas.join('\n\n');
      r.tags = ['Convênio', 'Benefícios', parceiro].filter(Boolean);
      r.cta = 'Aproveite esse benefício!';
      break;
    }
    case 'repudio': {
      // guarda o artigo/preposição ("contra a falta..." -> "à falta...", "ao governo" -> "ao governo")
      let assunto = campoLivre(tema, /rep[úu]dio\s+(?:contra\s+|sobre\s+|referente\s+|em\s+rela[çc][ãa]o\s+)?((?:a|ao|à|às|aos|o|os|as)\s+.+)$/i)
        || campoLivre(tema, /rep[úu]dio\s+(?:contra|sobre)\s+(.+)$/i) || tema.replace(/^(?:uma\s+)?nota\s+de\s+rep[úu]dio\s*/i, '');
      assunto = assunto.replace(/^(?:sobre|contra)\s+/i, '').trim();
      if (!assunto && !conteudo) faltando.push('assunto');
      r.campos = { assunto };
      r.chapeu = 'Nota de repúdio'; r.titulo = 'Nota de repúdio';
      const comCrase = a => a.replace(/^as\s/i, 'às ').replace(/^a\s/i, 'à ').replace(/^os\s/i, 'aos ').replace(/^o\s/i, 'ao ');
      r.texto = [`A ${sigla} vem a público manifestar seu veemente repúdio${assunto ? ' ' + (/^(a|o|as|os|ao|à|às|aos)\s/i.test(assunto) ? comCrase(assunto) : 'a ' + assunto) : ''}.`.replace(/\s+\./, '.'),
        conteudo ? ponto(cap(conteudo)) : '',
        'Não aceitaremos qualquer forma de desrespeito. Seguiremos atentos e firmes na defesa de quem representamos, cobrando das autoridades competentes as providências cabíveis.'].filter(Boolean).join('\n\n');
      r.tags = ['Nota de repúdio', 'Posicionamento'];
      r.modelo = 'nota'; r.modelo_post = 'nota-repudio';
      break;
    }
    case 'oficial': {
      const assunto = campoLivre(bruto, /\b(?:nota\s+(?:oficial|p[úu]blica|de\s+esclarecimento)|esclarecimento|posicionamento)\s+(?:sobre|a\s+respeito\s+d[eoa]s?|referente\s+(?:a|ao|à|às|aos))\s+([^.!?\n]+)/i)
        || tema.replace(/^(?:uma\s+)?(?:nota\s+(?:oficial|p[úu]blica)|esclarecimento|posicionamento)\s*(?:sobre|a respeito d[eoa]s?|referente\s+(?:a|ao|à))?\s*/i, '');
      r.campos = { assunto };
      if (!assunto && !conteudo) faltando.push('assunto');
      r.chapeu = 'Nota oficial'; r.titulo = assunto ? `Nota oficial: ${cap(assunto)}` : 'Nota oficial';
      r.modelo = 'nota'; r.titulo_arte = /esclarec/i.test(tema) ? 'Nota de esclarecimento' : 'Nota oficial';
      r.texto = [`A ${sigla} esclarece${assunto ? ' sobre ' + assunto : ''}:`, conteudo ? ponto(cap(conteudo)) : '[escreva aqui o posicionamento]', 'Seguimos à disposição pelos canais oficiais.'].join('\n\n');
      if (!conteudo) faltando.push('texto');
      r.tags = ['Nota oficial', 'Comunicado'];
      break;
    }
    case 'convite': {
      const q = quando();
      const evento = tema.replace(/^(?:(?:um|uma|o|a)\s+)?(?:convite|divulga[çc][ãa]o)\s+(?:para|pra|do|da|de)\s+(?:o\s+|a\s+)?/i, '').replace(/^(?:o|a)\s+/i, '') || '';
      const local = achaLocal(bruto);
      const ev = evento && cap(evento.replace(/\s+(?:no|na|dia|às|as|em)\s.*$/i, ''));
      usaModelo('convite', { evento: ev, data: q.data, hora: q.hora, local });
      r.campos = { ...r.campos, evento: ev, local };
      if (conteudo) r.texto += '\n\n' + ponto(cap(conteudo));
      break;
    }
    case 'assembleia': {
      const q = quando(); const pauta = campoLivre(bruto, /pauta\s*[:\-]?\s*([^\n]+)/i);
      usaModelo('assembleia', { data: q.data, hora: q.hora, local: achaLocal(bruto), pauta });
      break;
    }
    case 'feriado': {
      const fer = campoLivre(bruto, /feriado\s+(?:de|do|da)\s+([^,.\n]+)/i);
      const d = achaData(bruto, hoje);
      const ret = campoLivre(bruto, /(?:retorno|volta|retornamos|voltamos|reabre|reabrimos)\s+(?:a\s+funcionar\s+|ao\s+normal\s+)?(?:em|no|na|dia)?\s*([^,.\n]+)/i);
      usaModelo('feriado', { feriado: fer && cap(fer), data: d ? dataExtenso(d) : '', retorno: ret });
      break;
    }
    case 'horario': usaModelo('horario', { 'a partir de': (() => { const d = achaData(bruto, hoje); return d ? dataExtenso(d) : ''; })(), 'novo horário': campoLivre(bruto, /(?:ser[áa]|passa(?:\s+a\s+ser)?|fica|novo hor[áa]rio\s*[:\-]?)\s+(?:das\s+)?(\d{1,2}h[^,.\n]*)/i) }); break;
    case 'golpe': usaModelo('golpe'); if (conteudo) r.texto += '\n\n' + ponto(cap(conteudo)); break;
    case 'aniversariantes': {
      const mes = (t.match(/\b(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/) || [])[1];
      usaModelo('aniversariantes', { 'mês': mes ? cap(mes.replace('marco', 'março')) : '' });
      if (conteudo) r.texto += '\n\n' + conteudo;
      break;
    }
    case 'cobertura': usaModelo('cobertura', { evento: cap(tema.replace(/^(?:como foi|cobertura)\s+(?:d[aeo]s?\s+)?/i, '')) }); if (conteudo) r.texto += '\n\n' + ponto(cap(conteudo)); break;
    case 'data': usaModelo(dataCom.id); if (conteudo) r.texto += '\n\n' + ponto(cap(conteudo)); break;
    case 'sorteio': case 'vitoria': case 'conquista': case 'imprensa': case 'aniversario': {
      r.chapeu = nomeTipo(tipo); r.titulo = cap(tema) || nomeTipo(tipo);
      r.texto = conteudo ? ponto(cap(conteudo)) : ''; if (!conteudo) faltando.push('texto');
      r.tags = [nomeTipo(tipo)];
      break;
    }
    case 'reels': {
      const tv = cap(tema.replace(/^(?:(?:um|uma|o|a)\s+)?(?:reels?|v[íi]deo)\s*(?:sobre|de|do|da|para|com)?\s*/i, '').replace(/^(?:sobre|o|a|os|as)\s+/i, ''));
      usaModelo('reels-capa', { 'tema do vídeo': tv });
      r.chapeu = 'Assista';
      break;
    }
    case 'beneficio': usaModelo('beneficio', { 'benefício': cap(tema), 'como usar': conteudo }); break;
    case 'homenagem': {
      const hm = tema.match(/^(?:parabeniz\w*|homenage\w*|felicit\w*|parab[ée]ns|uma\s+homenagem|homenagem)\s+(?:(?:a|ao|aos|à|às|para|pra|o|a|os|as)\s+)?(.+?)(?:\s+(?:pel[oa]s?|por)\s+(.+))?$/i);
      const quem = hm ? hm[1].trim() : depoisDe(bruto, /\b(?:homenage\w*|parab[ée]ns|parabeniz\w*|felicit\w*)\s+(?:a[oa]?s?\s+|para\s+(?:o\s+|a\s+)?|o\s+|a\s+)?/i);
      const motivo = hm && hm[2] ? hm[2].trim() : '';
      r.campos = { homenageado: quem, motivo };
      r.chapeu = /parab/.test(t) ? 'Parabéns' : 'Homenagem';
      r.titulo = quem ? `${r.chapeu}, ${quem}!` : cap(tema) || 'Nossa homenagem';
      r.texto = [`A ${sigla} ${r.chapeu === 'Parabéns' ? 'parabeniza' : 'presta sua homenagem a'} ${quem || '[nome]'}${motivo ? ' pela ' + motivo.replace(/^(?:a|o)\s+/i, '') : ''}.`, conteudo ? ponto(cap(conteudo)) : 'Conquista merecida, fruto de muito esforço e dedicação.'].join('\n\n');
      if (!quem && !conteudo) faltando.push('homenageado');
      r.tags = [r.chapeu, 'Homenagem'];
      break;
    }
    case 'comunicado': {
      const assunto = tema.replace(/^(?:(?:um|uma)\s+)?(?:comunicado|aviso|informativo)\s*(?:sobre|de|do|da|que|referente\s+(?:a|ao|à))?\s*/i, '');
      usaModelo('comunicado', { assunto: assunto || (conteudo ? conteudo.split(/[.!?\n]/)[0] : '') });
      r.campos.assunto = assunto;
      r.titulo = assunto ? `Comunicado: ${cap(assunto)}` : 'Comunicado';
      if (conteudo) r.texto = `A ${sigla} comunica:\n\n${ponto(cap(conteudo))}\n\nEm caso de dúvidas, fale com a nossa equipe pelos canais oficiais.`;
      break;
    }
    default: {
      const corpo = conteudo || '';
      r.titulo = cap(tema) || (corpo ? corpo.split(/[.!?\n]/)[0].slice(0, 90) : 'Novidade');
      r.texto = corpo ? ponto(cap(corpo)) : '';
      if (!corpo) faltando.push('texto');
      r.chapeu = 'Novidade'; r.tags = tema ? tema.split(/\s+/).filter(p => p.length > 4).slice(0, 2) : [];
    }
  }
  // Modelos exclusivos do cliente (ex.: ASPRA-MS) quando existem para o tipo pedido
  if (eAspra(marca)) aplicaAspra(r, { tipo, bruto, tema, conteudo, quando, usaModelo, hoje });
  r.modelo = r.modelo || (eAspra(marca) ? 'marca' : 'texto');
  if (r.modelo === 'nota') r.assinatura = 'Diretoria da ' + sigla;
  r.titulo = String(r.titulo || '').replace(/\s+/g, ' ').trim();
  r.tags = [...new Set((r.tags || []).filter(Boolean))];
  // [campos] que ficaram sem valor no texto
  for (const m of String(r.titulo + ' ' + r.texto).matchAll(/\[([^\]]+)\]/g)) if (!faltando.includes(m[1])) faltando.push(m[1]);
  return r;
}
