// Legenda do post de feed do Instagram a partir da notícia (título, texto, tags).
// Regras do Instagram (conferidas em dez/2026):
//  - legenda: até 2.200 caracteres;
//  - hashtags: desde dez/2025 o Instagram aceita só 5 por post (antes eram 30).
//  - só os primeiros ~125 caracteres aparecem antes do "mais".
export const LIMITE_LEGENDA = 2200;
export const LIMITE_HASHTAGS = 5;
export const ANTES_DO_MAIS = 125;

// Conta como o Instagram: emoji e acento contam como 1 caractere
export const conta = s => [...String(s || '')].length;
const corta = (s, n) => [...String(s || '')].slice(0, n).join('');

const RE_HASH = /#[\p{L}\p{N}_]+/gu;
export const hashtagsDe = s => String(s || '').match(RE_HASH) || [];

// "Saúde pública" -> "#saudepublica"
export function hashtag(tag) {
  const t = String(tag || '').replace(/^#+/, '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9_]+/g, '');
  return t ? '#' + t : '';
}

// Separa o que foi digitado no campo de tags: vírgula, ponto e vírgula, quebra de linha ou #
export function separaTags(txt) {
  return String(txt || '').split(/[,;\n#]+/).map(t => t.trim().replace(/\s+/g, ' ')).filter(Boolean);
}

// Junta hashtags fixas do cliente (primeiro) + tags da notícia, sem repetir, até o limite
export function montaHashtags(tags = [], fixas = '', limite = LIMITE_HASHTAGS) {
  const todas = [...hashtagsDe(fixas).map(hashtag), ...tags.map(hashtag)].filter(Boolean);
  const unicas = [...new Set(todas)];
  return { usadas: unicas.slice(0, limite), sobra: unicas.slice(limite) };
}

// Limpa o texto colado (espaços, linhas vazias demais)
export function limpaTexto(t) {
  return String(t || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// Corta o texto no fim de uma frase (ou palavra) para caber em n caracteres
export function resume(texto, n) {
  const t = limpaTexto(texto);
  if (conta(t) <= n) return t;
  const base = corta(t, Math.max(0, n - 1));
  const fimFrase = Math.max(base.lastIndexOf('. '), base.lastIndexOf('! '), base.lastIndexOf('? '), base.lastIndexOf('.\n'));
  if (fimFrase > base.length * 0.5) return base.slice(0, fimFrase + 1).trim();
  const esp = base.lastIndexOf(' ');
  return (esp > 0 ? base.slice(0, esp) : base).replace(/[\s,.;:–-]+$/, '') + '…';
}

// Primeira frase (para o subtítulo da arte)
export function primeiraFrase(texto, max = 160) {
  let t = limpaTexto(texto).split('\n')[0];
  let m = t.match(/^.+?[.!?](\s|$)/);
  // abertura curta ("Você sabia?", "Atenção!") não serve de linha de apoio: pula para a frase seguinte
  if (m && m[0].trim().split(/\s+/).length < 4 && t.slice(m[0].length).trim()) { t = t.slice(m[0].length).trim(); m = t.match(/^.+?[.!?](\s|$)/); }
  const f = (m ? m[0] : t).trim();
  return conta(f) > max ? resume(f, max) : f;
}

// Monta a legenda e garante os limites do Instagram.
// n: { titulo, texto, tags[], cta }  marca: { hashtags }
export function geraLegenda(n = {}, marca = {}, { limite = LIMITE_LEGENDA, limiteHash = LIMITE_HASHTAGS } = {}) {
  const titulo = limpaTexto(n.titulo).replace(/\n+/g, ' ');
  const { usadas, sobra } = montaHashtags(n.tags || [], marca.hashtags || '', limiteHash);
  const cta = limpaTexto(n.cta);
  const rodape = [cta, usadas.join(' ')].filter(Boolean);
  const fixo = [titulo, ...rodape].join('\n\n');
  // espaço que sobra para o texto (com as duas quebras de linha que separam)
  const espaco = limite - conta(fixo) - 2;
  // o texto que começa repetindo o título não repete na legenda
  const norm = t => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  let texto = limpaTexto(n.texto);
  const pl = texto.split(/\n+/)[0];
  if (titulo && norm(pl) && norm(titulo) === norm(pl)) texto = texto.slice(texto.indexOf(pl) + pl.length).trim();
  else if (titulo && norm(texto).startsWith(norm(titulo)) && norm(titulo).length > 12) { const m = texto.match(/^[^.!?\n]*[.!?]?/); if (m && norm(m[0]) === norm(titulo)) texto = texto.slice(m[0].length).trim(); }
  let corpo = espaco > 40 ? resume(texto, espaco) : '';
  const cortado = corpo && conta(texto) > conta(corpo);
  let legenda = [titulo, corpo, ...rodape].filter(Boolean).join('\n\n');
  if (conta(legenda) > limite) legenda = resume(legenda, limite); // título gigante: corta tudo
  return { legenda, hashtags: usadas, hashtagsFora: sobra, cortado };
}

// Situação da legenda (para o contador e os avisos)
export function confere(legenda, { limite = LIMITE_LEGENDA, limiteHash = LIMITE_HASHTAGS } = {}) {
  const c = conta(legenda), hs = hashtagsDe(legenda);
  const avisos = [];
  if (c > limite) avisos.push(`Passou ${c - limite} caracteres do limite do Instagram (${limite.toLocaleString('pt-BR')}).`);
  if (hs.length > limiteHash) avisos.push(`Tem ${hs.length} hashtags. O Instagram aceita só ${limiteHash} por post.`);
  const linha1 = String(legenda || '').split('\n')[0];
  if (conta(linha1) > ANTES_DO_MAIS) avisos.push(`A primeira linha tem ${conta(linha1)} caracteres: só os primeiros ${ANTES_DO_MAIS} aparecem antes do "mais".`);
  return { caracteres: c, hashtags: hs.length, ok: c <= limite && hs.length <= limiteHash, avisos };
}
