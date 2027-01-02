// Marcas dos clientes (as mesmas do robô de artes de pesar), com os ajustes do padrão de cada cliente.
import { sb, q } from '../supa.js';
import { MARCAS_INICIAIS } from '../modulos/pesar.js';

const T = 'crm_artes_marcas';
const LOGO_V = 'v4-padrao-fixo'; // mude quando trocar os arquivos de admin/img/marcas/ para os painéis atualizarem
// Padrão visual da ASPRA-MS conferido no Instagram @aspra.ms (dez/2026): verde e dourado, assinatura "ASPRA somos todos nós."
export const PADRAO_ASPRA = { cor1: '#0b5a2f', cor2: '#c9a44c', slogan: 'ASPRA somos todos nós.', hashtags_noticias: '#asprams #somostodosnos' };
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
    const novas = await Promise.all(faltam.map(async ({ logo_src, ...m }) => ({ ...m, logo: logo_src ? await logoEmbutido(logo_src) : (m.logo || ''), logo_padrao: logo_src ? LOGO_V : '' })));
    try { await q(sb.from(T).insert(novas)); } catch { for (const n of novas) { const { segmento, cidade, visuais, logo_padrao, logo_manual, logo_pos, plataforma, plataforma_nome, plataforma_img, ...base } = n; try { await q(sb.from(T).insert(base)); } catch { } } }
    marcas = await q(sb.from(T).select('*').order('nome'));
  }
  // completa o segmento de marcas antigas (decide quais modelos aparecem)
  // logos fixos (arquivos em admin/img/marcas/): marca sem logo recebe o do arquivo e fica salva assim
  for (const m of marcas) {
    const i = MARCAS_INICIAIS.find(x => x.nome.toLowerCase() === (m.nome || '').toLowerCase()); if (!i) continue;
    for (const k of ['segmento', 'visuais', 'plataforma', 'plataforma_nome', 'plataforma_img', 'plataforma_itens']) if (!m[k] && i[k]) m[k] = i[k];
    // estilo novo da marca (dez/2026): entra quando a lista ainda é a do padrão anterior
    if (m.visuais && i.visuais && i.visuais.startsWith(m.visuais + ',')) { m.visuais = i.visuais; try { await q(sb.from(T).update({ visuais: i.visuais }).eq('id', m.id)); } catch { } }
    // logo padrão sem fundo (v2); só troca se a equipe não enviou um logo próprio
    if (i.logo_src && !m.logo_manual && (!m.logo || m.logo_padrao !== LOGO_V)) {
      const logo = await logoEmbutido(i.logo_src);
      if (logo) { const novo = { logo, logo_fundo: i.logo_fundo ?? '', logo_padrao: LOGO_V }; Object.assign(m, novo); try { await q(sb.from(T).update(novo).eq('id', m.id)); } catch { } }
    }
  }
  // padrão de agência (dez/2026): dourado sólido e sóbrio da ASPRA (#c9a44c) no lugar do dourado claro antigo
  // a tela do informativo da ASPRA mostrava o painel jurídico (interno): troca pela Área do Associado com a carteirinha (fictícia)
  for (const m of marcas) if (eAspra(m) && (!m.plataforma_img || m.plataforma_img === '/img/aspra-m.webp')) {
    const i = MARCAS_INICIAIS.find(x => x.nome === 'ASPRA-MS'); m.plataforma_img = i.plataforma_img;
    if (!m.plataforma_itens || /jurídico/i.test(m.plataforma_itens)) m.plataforma_itens = i.plataforma_itens;
    try { await q(sb.from(T).update({ plataforma_img: m.plataforma_img, plataforma_itens: m.plataforma_itens }).eq('id', m.id)); } catch { }
  }
  for (const m of marcas) if (eAspra(m) && (m.cor2 || '').toLowerCase() === '#f5cf5c') { try { await q(sb.from(T).update({ cor2: '#c9a44c' }).eq('id', m.id)); m.cor2 = '#c9a44c'; } catch { } }
  // marca da ASPRA criada antes com as cores provisórias (azul): passa para o verde e dourado oficiais
  for (const m of marcas) {
    if (eAspra(m) && (m.cor1 || '').toLowerCase() === '#0f2d52') {
      const novo = { ...PADRAO_ASPRA, hashtags_noticias: m.hashtags_noticias || PADRAO_ASPRA.hashtags_noticias };
      try { await q(sb.from(T).update(novo).eq('id', m.id)); Object.assign(m, novo); } catch { }
    }
  }
  return marcas;
}
