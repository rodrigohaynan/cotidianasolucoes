// Marcas dos clientes (as mesmas do robô de artes de pesar), com os ajustes do padrão de cada cliente.
import { sb, q } from '../supa.js';
import { MARCAS_INICIAIS } from '../modulos/pesar.js';

const T = 'crm_artes_marcas';
// Padrão visual da ASPRA-MS conferido no Instagram @aspra.ms (dez/2026): verde e dourado, assinatura "ASPRA somos todos nós."
export const PADRAO_ASPRA = { cor1: '#0b5a2f', cor2: '#f5cf5c', slogan: 'ASPRA somos todos nós.', hashtags_noticias: '#asprams #somostodosnos' };
export const eAspra = m => /aspra/i.test(`${m?.nome || ''} ${m?.sigla || ''} ${m?.palavras || ''}`);

// Logo de exemplo (arquivo do site) vira imagem embutida, para valer também no robô do servidor
async function logoEmbutido(src) {
  try {
    const r = await fetch(src); if (!r.ok) return '';
    const b = await r.blob();
    return await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(''); f.readAsDataURL(b); });
  } catch { return ''; }
}
export async function carregaMarcas() {
  let marcas = await q(sb.from(T).select('*').order('nome'));
  // marcas dos clientes que ainda não existem neste painel entram sozinhas (uma vez; as que foram apagadas ficam marcadas)
  const apagadas = JSON.parse(localStorage.getItem('marcas-apagadas') || '[]');
  const faltam = MARCAS_INICIAIS.filter(i => !marcas.some(m => (m.nome || '').toLowerCase() === i.nome.toLowerCase()) && !apagadas.includes(i.nome));
  if (faltam.length) {
    const novas = await Promise.all(faltam.map(async ({ logo_src, ...m }) => ({ ...m, logo: logo_src ? await logoEmbutido(logo_src) : (m.logo || '') })));
    try { await q(sb.from(T).insert(novas)); } catch { for (const n of novas) { const { segmento, cidade, ...base } = n; try { await q(sb.from(T).insert(base)); } catch { } } }
    marcas = await q(sb.from(T).select('*').order('nome'));
  }
  // completa o segmento de marcas antigas (decide quais modelos aparecem)
  // logos fixos (arquivos em admin/img/marcas/): marca sem logo recebe o do arquivo e fica salva assim
  for (const m of marcas) {
    const i = MARCAS_INICIAIS.find(x => x.nome.toLowerCase() === (m.nome || '').toLowerCase()); if (!i) continue;
    if (!m.segmento && i.segmento) m.segmento = i.segmento; if (!m.visuais && i.visuais) m.visuais = i.visuais;
    if (!m.logo && i.logo_src) {
      const logo = await logoEmbutido(i.logo_src);
      if (logo) { const novo = { logo, logo_fundo: i.logo_fundo || m.logo_fundo || '' }; Object.assign(m, novo); try { await q(sb.from(T).update(novo).eq('id', m.id)); } catch { } }
    }
  }
  // marca da ASPRA criada antes com as cores provisórias (azul): passa para o verde e dourado oficiais
  for (const m of marcas) {
    if (eAspra(m) && (m.cor1 || '').toLowerCase() === '#0f2d52') {
      const novo = { ...PADRAO_ASPRA, hashtags_noticias: m.hashtags_noticias || PADRAO_ASPRA.hashtags_noticias };
      try { await q(sb.from(T).update(novo).eq('id', m.id)); Object.assign(m, novo); } catch { }
    }
  }
  return marcas;
}
