// Robô de artes de pesar: lê a mensagem que chegou (WhatsApp, e-mail, texto colado)
// e tira os dados da nota: nome, graduação, vínculo, idade, velório, sepultamento...
// Funciona sem internet e sem custo (regras de texto). Usado pelo painel e pelo robô do WhatsApp.

const MAI = 'A-ZÁÉÍÓÚÂÊÔÃÕÇÀÜ';
const PAL = `[${MAI}][A-Za-zÀ-ÿ'’\\-]*`;
const LIG = '(?:d[aeo]s?|e|di|du|van|von|del|della|dos)';
// Nome próprio: 2+ palavras com maiúscula (aceita "da", "de", "dos" no meio)
const NOME = `(${PAL}(?:[ \\t]+(?:${LIG}[ \\t]+)?${PAL}){1,7})`;

const GRAD = String.raw`(?:(?:Cel|Coronel|Ten(?:ente)?[\s-]?Cel|Tenente[\s-]Coronel|Maj|Major|Cap|Capit[ãa]o|[12][ºo°]?\s?Ten(?:ente)?|Ten(?:ente)?|Asp(?:irante)?|Sub\s?Ten(?:ente)?|Subtenente|ST|[123][ºo°]?\s?Sgt|[123][ºo°]?\s?Sargento|Sgt|Sargento|Cb|Cabo|Sd|Soldado|Del(?:egado)?|Dr|Dra|Prof|Profa|Pastor|Padre|Pe)\.?(?:\s+(?:PM|BM|QPPM|QPBM|QOPM|QOBM|PMMS|BMMS|PC|EB|FAB|MB))*(?:\s+(?:RR|R\/R|Ref|Reformad[oa]|da\s+reserva|Inativ[oa]))?)`;

const VENUE = String.raw`(?:Capela|Cap\.|Cemit[ée]rio|Funer[áa]ria|Igreja|Par[óo]quia|Catedral|Santu[áa]rio|Cremat[óo]rio|Crema[çc][ãa]o|Templo|Sal[ãa]o|Sala|Vel[óo]rio|Centro|Sede|Clube|Resid[êe]ncia|Casa|Parque|Memorial|Assembleia|Congrega[çc][ãa]o|Comunidade|Gin[áa]sio|Quadra|Pax|Plano|Jardim|Rua|R\.|Av\.|Avenida|Rodovia|Fazenda|Ch[áa]cara|S[íi]tio|Distrito)`;

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const FEMININO = /\b(a\s+s[óo]cia|associada|nossa|querida|saudosa|esposa|m[ãa]e|filha|irm[ãa](?!o)|av[óo]\b|sogra|vi[úu]va|companheira|falecida|da\s+(?:s[óo]cia|associada|senhora|sra))\b/i;

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const tira = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const limpaEsp = s => String(s || '').replace(/\s+/g, ' ').trim();
const semPontaFinal = s => limpaEsp(s).replace(/^[\s,;:.\-–—]+|[\s,;:\-–—]+$/g, '').replace(/\.$/, '');

// ---------- Datas e horários ----------
export function achaData(txt, hoje = new Date()) {
  const t = tira(txt).replace(/\b(rua|r\.|av\.?|avenida|praca|travessa|alameda)\s+[^,\n]*/g, ' ');
  const base = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const soma = n => { const d = new Date(base); d.setDate(d.getDate() + n); return iso(d); };
  let m;
  if ((m = t.match(/\b(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?\b/))) {
    const dia = +m[1], mes = +m[2]; let ano = m[3] ? +m[3] : base.getFullYear();
    if (ano < 100) ano += 2000;
    if (dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12) {
      const d = new Date(ano, mes - 1, dia);
      if (!m[3] && d < new Date(base.getFullYear(), base.getMonth() - 2, 1)) d.setFullYear(ano + 1);
      return iso(d);
    }
  }
  if ((m = t.match(/\b(\d{1,2})\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+(\d{4}))?/))) {
    const mes = MESES.map(tira).indexOf(m[2]);
    return iso(new Date(m[3] ? +m[3] : base.getFullYear(), mes, +m[1]));
  }
  if (/\bdepois de amanha\b/.test(t)) return soma(2);
  if (/\bamanha\b/.test(t)) return soma(1);
  if (/\bontem\b/.test(t)) return soma(-1);
  if (/\b(hoje|nesta (manha|tarde|noite|madrugada)|neste momento|agora ha pouco|esta (manha|tarde|noite))\b/.test(t)) return soma(0);
  if ((m = t.match(/\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?\b/))) {
    const alvo = DIAS.map(tira).indexOf(m[1]);
    let n = (alvo - base.getDay() + 7) % 7;
    return soma(n);
  }
  if ((m = t.match(/\bdia\s+(\d{1,2})\b/))) {
    const d = new Date(base.getFullYear(), base.getMonth(), +m[1]);
    if (d < base) d.setMonth(d.getMonth() + 1);
    return iso(d);
  }
  return '';
}

const HORA = /(?<![\d\/])(\d{1,2})\s*(?:h|hs|hrs|horas|:)\s*(\d{2})?(?:\s*min)?(?![\d\/])/gi;
export function achaHora(txt) {
  const t = String(txt || '');
  const lista = [];
  for (const m of t.matchAll(HORA)) {
    const hh = +m[1]; if (hh > 23) continue;
    lista.push({ txt: `${hh}h${m[2] && m[2] !== '00' ? m[2] : ''}`, i: m.index, fim: m.index + m[0].length });
  }
  if (!lista.length) {
    const m = tira(t).match(/\b(meio-dia|meio dia|meia-noite|meia noite)\b/);
    return m ? (m[1].startsWith('meio') ? '12h' : '0h') : '';
  }
  if (lista.length >= 2) {
    const entre = t.slice(lista[0].fim, lista[1].i);
    if (/^\s*(?:as|às|a|até|ate|-|–|e)\s*$/i.test(entre)) return `${lista[0].txt} às ${lista[1].txt}`;
  }
  const antes = tira(t.slice(Math.max(0, lista[0].i - 14), lista[0].i));
  return (/a partir d/.test(antes) ? 'a partir das ' : '') + lista[0].txt;
}

// Local: procura um "lugar" (Capela, Cemitério, Igreja...) ou o que vem depois de "na/no/em"
export function achaLocal(trecho) {
  let t = ' ' + String(trecho || '').replace(/\b(?:vel[óo]rio|sepultamento|enterro|crema[çc][ãa]o|missa)\s+(?:ser[áa]\s+)?(?:realizad[oa]\s+)?(?:na|no|em)\b/gi, ' em') + ' ';
  // tira horas e datas do trecho para não poluir o local
  t = t.replace(/\b(?:a partir d[ao]s?|das?|às|as|até|ate)\s+\d{1,2}\s*(?:h|hs|horas|:)\s*\d{0,2}/gi, ' ')
    .replace(HORA, ' ')
    .replace(/\b\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?\b/g, ' ')
    .replace(/\b(hoje|amanh[ãa]|ontem|nesta|neste|esta|este)\b(\s+(manh[ãa]|tarde|noite|madrugada|(segunda|ter[çc]a|quarta|quinta|sexta)(-feira)?|s[áa]bado|domingo))?/gi, ' ')
    .replace(/\b(domingo|s[áa]bado|(?:segunda|ter[çc]a|quarta|quinta|sexta)(?:-feira)?)\b/gi, ' ')
    .replace(/(?<!(?:Rua|Av\.?|Avenida|Pra[çc]a|R\.|Travessa|Alameda)\s+)\b(\(?dia\s+\d{1,2}\)?|\d{1,2}\s+de\s+(?:janeiro|fevereiro|mar[çc]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))\b/gi, ' ');
  let m = t.match(new RegExp(`(${VENUE}[^;\\n]*?)(?=\\s*(?:[;\\n]|\\.\\s|\\.$|,\\s*(?:e\\s+)?(?:o|a)\\s+(?:sepult|velor|crema|enterro|missa)|,?\\s+(?:e\\s+)?(?:o\\s+|a\\s+)?(?:sepult|enterr|crema|missa|vel[óo]rio\\s)|$))`, 'i'));
  if (!m) m = t.match(/\b(?:na|no|em|local:?|endere[çc]o:?)\s+((?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][^;\n.]*))/);
  if (!m) return '';
  let s = m[1]
    .replace(/\s+(?:a partir|das|às|as|até|com in[íi]cio|no dia|na data|no hor[áa]rio)\s*$/i, '')
    .replace(/\s*,\s*(?:a partir|das|às|com in[íi]cio).*$/i, '')
    .replace(/\s+(?:e|com)\s*$/i, '');
  s = semPontaFinal(s.replace(/\s*,\s*,/g, ',').replace(/\s+,/g, ','));
  if (!/[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(s)) s = s.replace(/(^|\s)(\p{L})(\p{L}{2,})/gu, (a, b, c, d) => b + c.toUpperCase() + d).replace(/\s(D[aeo]s?|E)\s/g, x => x.toLowerCase());
  return s.length > 3 ? s : '';
}

// ---------- Trechos: velório, sepultamento, cremação, missa ----------
function frases(txt) {
  return String(txt).replace(/\r/g, '').split(/\n+|(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ📍⚰🕊✝🙏•*\-])/).map(s => s.trim()).filter(Boolean);
}
function trechoDe(lista, re) {
  const i = lista.findIndex(f => re.test(tira(f)));
  if (i < 0) return '';
  let s = lista[i];
  // "Velório:" com o local/horário nas linhas de baixo → junta as próximas linhas curtas
  for (let k = i + 1; k <= i + 2 && lista[k]; k++) {
    const p = lista[k];
    if (p.length > 70 || /(sepult|velor|velad|crema|missa|enterro|culto|falec|sentimentos|condolenc|lament)/.test(tira(p)) || /^[\wÀ-ÿ ]{2,20}:/.test(p) && !/^(local|endere|hor|data|dia|quando|onde)/i.test(p)) break;
    s += (/[.,;:]$/.test(s) ? ' ' : ', ') + p;
  }
  return s;
}
function evento(lista, re, hoje) {
  const t = trechoDe(lista, re);
  if (!t) return null;
  // tira o rótulo "Velório:" / "O velório será realizado" para achar o local
  const corpo = corpoDe(t);
  return { local: achaLocal(corpo) || achaLocal(t), data: achaData(t, hoje), hora: achaHora(t), texto: limpaEsp(t) };
}
function corpoDe(t) {
  return t.replace(/^[^\wÀ-ÿ]*/, '').replace(/^(?:o|a|e)?\s*(?:corpo\s+(?:ser[áa]|est[áa]\s+sendo)\s+velado|vel[óo]rio|sepultamento|enterro|crema[çc][ãa]o|cerim[ôo]nia|missa(?:\s+de\s+(?:s[ée]timo|7[ºo°]?)\s+dia)?)\s*(?:ser[áa]|acontecer[áa]|ocorrer[áa]|est[áa]|ocorre|acontece)?\s*(?:realizad[oa]|sendo\s+realizad[oa])?\s*[:\-–]?\s*/i, '');
}

// ---------- Nome, graduação e vínculo ----------
const NAO_NOME = new RegExp('^(' + ['Nota', 'Pesar', 'Falecimento', 'Comunicado', 'Luto', 'Capela', 'Cemit', 'Igreja', 'Vel[óo]rio', 'Sepultamento', 'Associa', 'Diretoria', 'Campo Grande', 'Mato Grosso', 'Bom dia', 'Boa tarde', 'Boa noite', 'Deus', 'Senhor', 'Nosso Senhor', 'Funer', 'Paz', 'Pax', 'Que Deus', 'Informamos', 'Comunicamos', 'Com pesar', 'Com profundo', 'Lamentamos'].join('|') + ')', 'i');

function limpaNome(n) {
  if (!n) return '';
  let s = limpaEsp(n).replace(new RegExp(`\\s+${LIG}$`, 'i'), '').replace(/[.,;:]+$/, '');
  // corta palavras soltas de frase que vieram junto ("João Silva Na Capela")
  s = s.replace(/\s+(?:Na|No|Em|Aos|Que|Hoje|Ontem|Neste|Nesta|Velório|Sepultamento|Associad[oa]|S[óo]ci[oa]|Pai|M[ãa]e|Espos[oa])\b.*$/, '').replace(/[.,;:\s]+$/, '');
  return s.split(/\s+/).length >= 2 ? s : '';
}

function achaGraduacao(txt, nome) {
  if (!nome) return '';
  const i = txt.indexOf(nome);
  const antes = txt.slice(Math.max(0, i - 50), i);
  const m = antes.match(new RegExp(GRAD + '\\s*$', 'i'));
  return m ? limpaEsp(m[0]) : '';
}

function achaNome(txt) {
  const linhas = txt.split(/\n/);
  // 1) campo explícito "Nome: Fulano" / "Falecido(a): Fulano"
  for (const l of linhas) {
    const m = l.match(new RegExp(`^\\W*(?:nome|falecid[oa](?:\\(a\\))?|de\\s*cujus|em mem[óo]ria de)\\s*[:\\-–]\\s*(?:${GRAD}\\s+)?${NOME}`, 'i'));
    if (m) return limpaNome(m[1]);
  }
  // 2) "faleceu (hoje) o (nosso) associado 3º Sgt PM RR Fulano"
  const gat = String.raw`(?:falec(?:eu|imento|ido|ida)|morreu|[óo]bito|partida|passamento|nos deixou|perda|descansou|foi chamad[oa]|despedida|mem[óo]ria|sepultamento)`;
  const meio = String.raw`(?:\s+(?:hoje|ontem|nesta\s+\S+|neste\s+\S+|nessa\s+\S+|esta\s+\S+|na\s+(?:manh[ãa]|tarde|noite|madrugada)(?:\s+de\s+\S+)?|em\s+\S+|aos\s+\d+\s+anos|,))*`;
  const art = String.raw`(?:\s+(?:de|do|da|o|a|nosso|nossa|noss[oa]s|querid[oa]|estimad[oa]|saudos[oa]|amig[oa]|companheir[oa]|irm[ãa]o?|colega|s[óo]ci[oa]|associad[oa]|ex-associad[oa]|fundador[a]?|presidente|ex-presidente|diretor[a]?|filiad[oa]|senhor[a]?|sr\.?|sra\.?|dona|seu|confrade|militar|policial|bombeiro|,))*`;
  for (const g of txt.matchAll(new RegExp(`${gat}${meio}${art}\\s+(?:${GRAD}\\s+)?`, 'gi'))) {
    const x = txt.slice(g.index + g[0].length).match(new RegExp('^' + NOME));
    if (x && !NAO_NOME.test(x[1])) { const n = limpaNome(x[1]); if (n) return n; }
  }
  let m;
  // 3) "Fulano de Tal faleceu"
  m = txt.match(new RegExp(`(?:${GRAD}\\s+)?${NOME}\\s*,?\\s*(?:\\d+\\s*anos\\s*,?\\s*)?(?:faleceu|veio a falecer|morreu|nos deixou)`));
  if (m && !NAO_NOME.test(m[1])) { const n = limpaNome(m[1]); if (n) return n; }
  // 4) linha curta toda em maiúsculas ou com nome próprio (comum em notas prontas)
  for (const l of linhas) {
    const s = l.replace(/[*_~]/g, '').trim();
    if (s.length < 6 || s.length > 70 || NAO_NOME.test(s)) continue;
    if (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ\s.'ºª°0-9]+$/.test(s) && s.split(/\s+/).length >= 2) {
      const semGrad = s.replace(new RegExp('^' + GRAD + '\\s+', 'i'), '');
      const t = semGrad.toLowerCase().replace(/(^|\s)(\p{L})/gu, (a, b, c) => b + c.toUpperCase()).replace(/\s(D[aeo]s?|E)\s/g, x => x.toLowerCase());
      const n = limpaNome(t); if (n && !/\d/.test(n)) return n;
    }
  }
  // 5) primeiro nome próprio que não seja lugar/título
  for (const x of txt.matchAll(new RegExp(NOME, 'g'))) {
    if (NAO_NOME.test(x[1]) || new RegExp(VENUE, 'i').test(x[1].split(' ')[0])) continue;
    const n = limpaNome(x[1]); if (n) return n;
  }
  return '';
}

export function titulo(s) {
  return String(s || '').toLowerCase().replace(/(^|[\s\-])(\p{L})/gu, (a, b, c) => b + c.toUpperCase()).replace(/\s(D[aeo]s?|E)(?=\s)/g, x => x.toLowerCase());
}
function capitaliza(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

function achaVinculo(txt, fem) {
  const t = txt;
  let m = t.match(new RegExp(`\\b(pai|m[ãa]e|espos[oa]|marido|mulher|filh[oa]|irm[ãa]o?|av[ôóo]|sogr[oa]|vi[úu]v[oa]|companheir[oa]|net[oa]|genro|nora|cunhad[oa]|sobrinh[oa]|enteado|enteada)\\s+d[oa]s?\\s+(?:nosso\\s+|nossa\\s+|querid[oa]\\s+)?(s[óo]ci[oa]|associad[oa]|filiad[oa]|colega|diretor[a]?|presidente|amig[oa]|servidor[a]?|funcion[áa]ri[oa]|colaborador[a]?)\\s+(?:${GRAD}\\s+)?${NOME}`, 'i'));
  if (m) return capitaliza(`${m[1].toLowerCase()} ${/[ao]$/i.test(m[2]) && /a$/i.test(m[2]) ? 'da' : 'do'} ${m[2].toLowerCase()} ${limpaNome(m[3]) || m[3]}`);
  m = t.match(/\b(ex-)?(s[óo]ci[oa]\s+fundador[a]?|fundador[a]?|presidente|ex-presidente|diretor[a]?|associad[oa]|s[óo]ci[oa]|filiad[oa]|conselheir[oa]|colaborador[a]?|funcion[áa]ri[oa]|servidor[a]?|cliente|professor[a]?|aluno|aluna|membro|membra|irm[ãa]o|irm[ãa])\b/i);
  if (m) {
    let v = (m[1] || '') + m[2].toLowerCase();
    if (fem) v = v.replace(/sócio\b/, 'sócia').replace(/socio\b/, 'sócia').replace(/associado\b/, 'associada').replace(/filiado\b/, 'filiada');
    return capitaliza(v);
  }
  return '';
}

// Data de nascimento/falecimento no formato "* 12/03/1950  † 13/12/2026" ou "1950 – 2026"
function achaVida(txt, hoje) {
  const r = {};
  let m = txt.match(/(?:\*|nasc(?:id[oa]|imento)?(?:\s+em)?:?|n\.)\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})/i);
  if (m) r.nascimento = achaData(m[1], hoje);
  m = txt.match(/(?:†|✝|\+|falec(?:eu|imento|id[oa])?(?:\s+em)?:?|f\.)\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})/i);
  if (m) r.falecimento = achaData(m[1], hoje);
  m = txt.match(/\b(1[89]\d{2}|20\d{2})\s*[-–—~]\s*(1[89]\d{2}|20\d{2})\b/);
  if (m) { r.ano_nasc = m[1]; r.ano_falec = m[2]; }
  return r;
}

const GATILHOS = /(falec|faleceu|obito|luto|pesar|velorio|sepult|enterro|cremac|nos deixou|descanse em paz|r\.?i\.?p|passamento|morreu|in memoriam)/;
export function pareceNotaDePesar(txt) { return GATILHOS.test(tira(txt)); }

// Escolhe a marca (cliente) pelo texto ou pelo número que mandou
export function achaMarca(txt, marcas = [], numero = '') {
  const t = tira(txt);
  const num = String(numero || '').replace(/\D/g, '');
  let melhor = null, pts = 0;
  for (const mc of marcas) {
    let p = 0;
    if (num && (mc.numeros || []).some(n => String(n).replace(/\D/g, '') && num.endsWith(String(n).replace(/\D/g, '').slice(-8)))) p += 10;
    const palavras = [mc.nome, mc.sigla, ...String(mc.palavras || '').split(',')].map(x => tira(x).trim()).filter(x => x.length >= 3);
    for (const w of palavras) if (new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t)) p += 3 + w.length / 20;
    if (p > pts) { pts = p; melhor = mc; }
  }
  return melhor;
}

// ---------- Principal ----------
export function extrai(texto, { hoje = new Date() } = {}) {
  const txt = String(texto || '').replace(/[*_~]/g, '').replace(/ /g, ' ').trim();
  const lista = frases(txt);
  const nome = achaNome(txt);
  const graduacao = achaGraduacao(txt, nome);
  const trechoNome = nome ? txt.slice(Math.max(0, txt.indexOf(nome) - 60), txt.indexOf(nome) + nome.length + 20) : txt.slice(0, 120);
  const fem = FEMININO.test(trechoNome) || /\b(sargenta|soldada|cabo feminino)\b/i.test(trechoNome);
  const idade = (txt.match(/\b(\d{1,3})\s*anos(?:\s+de\s+idade)?\b/i) || [])[1] || '';
  const vida = achaVida(txt, hoje);
  const velorio = evento(lista, /(velorio|velad[oa]|velando|velar)/, hoje);
  const crema = /(cremac|cremat|cremad)/.test(tira(txt));
  const sepult = evento(lista, crema ? /(cremac|cremat|cremad)/ : /(sepult|enterro|inumac|cemiterio)/, hoje);
  const missa = evento(lista, /\b(missa|culto|celebracao|cerimonia religiosa)\b/, hoje);
  // data do falecimento quando a mensagem diz "faleceu hoje/ontem/nesta madrugada"
  const fraseFalec = lista.find(f => /falec|faleceu|obito|morreu|nos deixou/.test(tira(f))) || '';
  if (!vida.falecimento) {
    const d = achaData(fraseFalec.replace(/\b(sepult|vel[óo]rio).*$/i, ''), hoje);
    if (d) vida.falecimento = d;
  }
  const CID = `[${MAI}][a-zà-ÿ'’]+`;
  const cidadeM = txt.match(new RegExp(`(?<![\\wÀ-ÿ])(${CID}(?:[ ]+(?:${LIG}[ ]+)?${CID}){0,3})[ ]*[-–/][ ]*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\\b`));
  const dados = {
    nome, graduacao, vinculo: achaVinculo(txt, fem), feminino: fem,
    idade, nascimento: vida.nascimento || '', falecimento: vida.falecimento || '',
    ano_nasc: vida.ano_nasc || (vida.nascimento || '').slice(0, 4), ano_falec: vida.ano_falec || (vida.falecimento || '').slice(0, 4),
    velorio_local: velorio?.local || '', velorio_data: velorio?.data || '', velorio_hora: velorio?.hora || '',
    sepult_tipo: crema ? 'Cremação' : 'Sepultamento',
    sepult_local: sepult?.local || '', sepult_data: sepult?.data || '', sepult_hora: sepult?.hora || '',
    missa_local: missa?.local || '', missa_data: missa?.data || '', missa_hora: missa?.hora || '',
    cidade: cidadeM ? `${cidadeM[1]}-${cidadeM[2]}` : '',
  };
  // velório e sepultamento na mesma frase ("velado na Capela X e sepultado às 10h no Cemitério Y")
  if (velorio && sepult && velorio.texto === sepult.texto) {
    const partes = velorio.texto.split(/(?=\b(?:e\s+)?(?:o\s+)?(?:sepult|enterr|crema|inum))/i);
    if (partes.length > 1) {
      const v = partes[0], s = partes.slice(1).join(' ');
      Object.assign(dados, { velorio_local: achaLocal(corpoDe(v)), velorio_hora: achaHora(v), velorio_data: achaData(v, hoje) || dados.falecimento || '',
        sepult_local: achaLocal(s), sepult_hora: achaHora(s), sepult_data: achaData(s, hoje) || achaData(v, hoje) });
    }
  }
  const supostos = [];
  if (!dados.velorio_data && (dados.velorio_local || dados.velorio_hora) && dados.falecimento) { dados.velorio_data = dados.falecimento; supostos.push('velorio_data'); }
  if (!dados.sepult_data && dados.sepult_hora && dados.velorio_data) { dados.sepult_data = dados.velorio_data; supostos.push('sepult_data'); }
  if (/^[^a-zà-ÿ]+$/.test(dados.nome)) dados.nome = titulo(dados.nome);
  const faltando = ['nome', 'velorio_local', 'sepult_local'].filter(k => !dados[k]);
  return { ...dados, faltando, supostos, nota: pareceNotaDePesar(txt) };
}

// ---------- Textos prontos ----------
export function dataExtenso(isoData, { semana = true } = {}) {
  if (!isoData) return '';
  const d = new Date(isoData + 'T12:00:00');
  if (isNaN(d)) return isoData;
  const dd = String(d.getDate()).padStart(2, '0'), mm = String(d.getMonth() + 1).padStart(2, '0');
  return (semana ? DIAS[d.getDay()].replace(/^./, c => c.toUpperCase()) + (d.getDay() > 0 && d.getDay() < 6 ? '-feira' : '') + ', ' : '') + `${dd}/${mm}`;
}
export const dataCurta = isoData => isoData ? isoData.split('-').reverse().join('/') : '';

export function quando(data, hora) {
  return [data ? dataExtenso(data) : '', hora ? (/^a partir/.test(hora) ? hora : (/às/.test(hora) ? 'das ' + hora : 'às ' + hora)) : ''].filter(Boolean).join(hora && data ? ', ' : '');
}

export const ABERTURA_PADRAO = 'A {marca} comunica, com profundo pesar, o falecimento';
export function abertura(marca = {}) {
  return String(marca.abertura || ABERTURA_PADRAO).replace(/\{marca\}/g, marca.sigla || marca.nome || 'nossa instituição').trim().replace(/\s+(de|do|da)$/i, '');
}
// "do associado 1º Sgt João da Silva" / "de Maria Souza, mãe do associado Carlos"
export function quem(d) {
  const nome = [d.graduacao, d.nome].filter(Boolean).join(' ') || '…';
  const v = String(d.vinculo || '').trim();
  if (v && !/\s(d[oa]s?)\s/i.test(v)) return `${d.feminino ? 'da' : 'do'} ${v.toLowerCase()} ${nome}`;
  return `de ${nome}${v ? ', ' + v.charAt(0).toLowerCase() + v.slice(1) : ''}`;
}
export function legenda(d, marca = {}) {
  const linhas = [];
  linhas.push('🕊️ ' + (marca.titulo || 'Nota de pesar').toUpperCase());
  linhas.push('');
  linhas.push(`${abertura(marca)} ${quem(d)}${d.idade ? `, aos ${d.idade} anos` : ''}.`);
  const ev = [];
  if (d.velorio_local || d.velorio_hora) ev.push(`📍 Velório: ${[d.velorio_local, quando(d.velorio_data, d.velorio_hora)].filter(Boolean).join(' · ')}`);
  if (d.sepult_local || d.sepult_hora) ev.push(`🕯️ ${d.sepult_tipo || 'Sepultamento'}: ${[d.sepult_local, quando(d.sepult_data, d.sepult_hora)].filter(Boolean).join(' · ')}`);
  if (d.missa_local || d.missa_hora) ev.push(`⛪ Missa/culto: ${[d.missa_local, quando(d.missa_data, d.missa_hora)].filter(Boolean).join(' · ')}`);
  if (ev.length) linhas.push('', ...ev);
  linhas.push('', marca.final || 'Nossos sentimentos aos familiares e amigos. Que Deus conforte o coração de todos.');
  if (marca.hashtags) linhas.push('', marca.hashtags);
  return linhas.join('\n');
}
