// Cotidiana Media Studio: área Mídia organizada em seções.
// Central de mídia · Calendário editorial · Estúdio de criação · Biblioteca de modelos · Central de aprovação
// · Publicações · Biblioteca de marcas · Automações · Desempenho. Seções novas reaproveitam o que já funciona
// (Estúdio = editores de notícias/posts e pesar, Calendário = Semana de mídias, Automações = robô do WhatsApp...).
import { h } from '../ui.js';
import { criarConteudo } from '../midia/fluxo-ui.js';

export const SECOES = [
  { id: 'central', r: 'Central de mídia', arq: 'midia-central' },
  { id: 'semana', r: 'Calendário editorial', arq: 'semana' },
  { id: 'noticias', r: 'Estúdio de criação', arq: 'noticias', sub: 'estudio' },
  { id: 'padrao', r: 'Biblioteca de modelos', arq: 'padrao' },
  { id: 'aprovacao', r: 'Central de aprovação', arq: 'midia-aprovacao' },
  { id: 'publicacoes', r: 'Publicações', arq: 'midia-publicacoes' },
  { id: 'marcas', r: 'Biblioteca de marcas', arq: 'marcas-midia' },
  { id: 'robo', r: 'Automações', arq: 'robo' },
  { id: 'analise', r: 'Desempenho', arq: 'analise' },
];
// sub-abas do Estúdio (editores especializados preservados)
const ESTUDIO = [{ id: 'noticias', r: 'Notícias, posts e comunicados', arq: 'noticias' }, { id: 'pesar', r: 'Notas de pesar', arq: 'pesar' }];
// endereços antigos continuam funcionando
const ANTIGOS = { fila: 'aprovacao', estudio: 'noticias' };

const cache = {};
export async function render(el, ctx) {
  let id = (location.hash.split('/')[2] || '').split('?')[0] || 'central';
  if (ANTIGOS[id]) { location.replace('#/midia/' + ANTIGOS[id]); return; }
  const noEstudio = ESTUDIO.some(e => e.id === id);
  const sec = noEstudio ? SECOES.find(s => s.sub === 'estudio') : SECOES.find(s => s.id === id) || SECOES[0];
  const aba = noEstudio ? ESTUDIO.find(e => e.id === id) : sec;
  const barra = h('nav', { class: 'md-abas', 'aria-label': 'Mídia' }, SECOES.map(a => h('a', { href: '#/midia/' + a.id, class: 'md-aba' + (a === sec ? ' on' : ''), 'aria-current': a === sec ? 'page' : null }, a.r)));
  const criar = h('button', { class: 'btn pri md-criar', type: 'button', onclick: () => criarConteudo(() => { if (['central', 'aprovacao'].includes(sec.id)) ctx.navega(); else location.hash = '#/midia/aprovacao'; }) }, h('span', { 'aria-hidden': 'true' }, '+'), ' Criar conteúdo');
  const corpo = h('div', { class: 'md-corpo' });
  el.append(h('div', { class: 'md-topo' }, barra, criar));
  if (noEstudio) el.append(h('nav', { class: 'md-sub', 'aria-label': 'Estúdio de criação' }, ESTUDIO.map(e => h('a', { href: '#/midia/' + e.id, class: e === aba ? 'on' : '', 'aria-current': e === aba ? 'page' : null }, e.r)),
    h('span', { class: 'dica' }, 'Carrossel, Reels e vídeo ganham editor próprio nas próximas fases.')));
  if (sec.id === 'analise') el.append(h('p', { class: 'cartao md-aviso' }, h('strong', {}, 'Desempenho real (alcance, curtidas, seguidores) '), 'chega com a integração oficial do Instagram e do Facebook, sem números inventados. Abaixo continua a análise de qualidade editorial.'));
  el.append(corpo);
  requestAnimationFrame(() => { const on = barra.querySelector('.on'); if (on && barra.scrollWidth > barra.clientWidth) barra.scrollLeft = on.offsetLeft - (barra.clientWidth - on.offsetWidth) / 2; });
  cache[aba.arq] ||= await import(`./${aba.arq}.js`);
  await cache[aba.arq].render(corpo, ctx);
}
