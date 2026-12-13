// Marcas dos clientes (as mesmas do robô de artes de pesar), com os ajustes do padrão de cada cliente.
import { sb, q } from '../supa.js';
import { MARCAS_INICIAIS } from '../modulos/pesar.js';

const T = 'crm_artes_marcas';
// Padrão visual da ASPRA-MS conferido no Instagram @aspra.ms (dez/2026): verde e dourado, assinatura "ASPRA somos todos nós."
export const PADRAO_ASPRA = { cor1: '#0b5a2f', cor2: '#f5cf5c', slogan: 'ASPRA somos todos nós.', hashtags_noticias: '#asprams #somostodosnos' };
export const eAspra = m => /aspra/i.test(`${m?.nome || ''} ${m?.sigla || ''} ${m?.palavras || ''}`);

export async function carregaMarcas() {
  let marcas = await q(sb.from(T).select('*').order('nome'));
  if (!marcas.length) { await q(sb.from(T).insert(MARCAS_INICIAIS)); marcas = await q(sb.from(T).select('*').order('nome')); }
  // marca da ASPRA criada antes com as cores provisórias (azul): passa para o verde e dourado oficiais
  for (const m of marcas) {
    if (eAspra(m) && (m.cor1 || '').toLowerCase() === '#0f2d52') {
      const novo = { ...PADRAO_ASPRA, hashtags_noticias: m.hashtags_noticias || PADRAO_ASPRA.hashtags_noticias };
      try { await q(sb.from(T).update(novo).eq('id', m.id)); Object.assign(m, novo); } catch { }
    }
  }
  return marcas;
}
