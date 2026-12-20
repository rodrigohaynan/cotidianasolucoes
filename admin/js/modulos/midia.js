// Área Mídia: tudo de posts num lugar só, em abas.
// Fila de aprovação · Semana de mídias · Posts padrão · Notícias e posts · Artes de pesar
import { sb, q } from '../supa.js';
import { h, limpa, toast, copia, dataHoraBR, carregando, erroEm, waLink } from '../ui.js';
import { buscaPedidos, enviaAoCliente, chave as chaveRobo } from '../robo/sinc.js';

export const ABAS = [
  { id: 'fila', r: 'Fila de aprovação', arq: 'midia' },
  { id: 'semana', r: 'Semana de mídias', arq: 'semana' },
  { id: 'padrao', r: 'Posts padrão', arq: 'padrao' },
  { id: 'noticias', r: 'Notícias e posts', arq: 'noticias' },
  { id: 'pesar', r: 'Artes de pesar', arq: 'pesar' },
  { id: 'robo', r: 'Robô do WhatsApp', arq: 'robo' },
  { id: 'analise', r: 'Análise da semana', arq: 'analise' },
];
const STATUS = { rascunho: ['Rascunho', '#6f879b'], aguardando: ['Aguardando aprovação', '#e0a43a'], aprovada: ['Aprovado', '#0fc0ac'], postada: ['Postado', '#2f7fd0'], recusada: ['Recusado', '#e2654f'] };

const cache = {};
export async function render(el, ctx) {
  const aba = ABAS.find(a => a.id === (location.hash.split('/')[2] || '').split('?')[0]) || ABAS[0];
  const barra = h('nav', { class: 'md-abas', 'aria-label': 'Mídia' }, ABAS.map(a => h('a', { href: '#/midia/' + a.id, class: 'md-aba' + (a.id === aba.id ? ' on' : ''), 'aria-current': a.id === aba.id ? 'page' : null }, a.r)));
  const corpo = h('div', { class: 'md-corpo' });
  el.append(barra, corpo);
  if (aba.id === 'fila') return fila(corpo);
  cache[aba.arq] ||= await import(`./${aba.arq}.js`);
  await cache[aba.arq].render(corpo, ctx);
}

// ---------- fila de aprovação (notícias, posts padrão e artes de pesar) ----------
async function fila(el) {
  const filtro = h('select', { 'aria-label': 'Cliente', onchange: () => pinta() }, h('option', { value: '' }, 'Todos os clientes'));
  const resumo = h('div', { class: 'md-resumo' });
  const aguardando = h('div', { class: 'cartoes ps-hist' });
  const aprovados = h('div', { class: 'cartoes ps-hist' });
  el.append(
    h('p', { class: 'dica ps-intro' }, 'Tudo o que foi mandado para aprovação e o que já está aprovado esperando para ser postado, de todos os clientes.'),
    h('div', { class: 'ferramentas md-ferr' }, filtro, h('span', { class: 'esp' }),
      h('a', { class: 'btn sec', href: '#/midia/padrao' }, '+ Post padrão'), h('a', { class: 'btn pri', href: '#/midia/noticias' }, '+ Notícia')),
    resumo,
    h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Aguardando aprovação')), aguardando,
    h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Aprovados, falta postar')), aprovados);

  let itens = [];
  async function carrega(buscar = false) {
    carregando(aguardando);
    if (buscar && chaveRobo()) {
      try { const n = await buscaPedidos(); if (n) toast(`${n} pedido${n > 1 ? 's' : ''} novo${n > 1 ? 's' : ''} do WhatsApp na fila.`); }
      catch (e) { toast('Robô do WhatsApp: ' + e.message, 'erro'); }
    }
    try {
      const [nots, artes] = await Promise.all([
        q(sb.from('crm_noticias').select('*').order('criado_em', { ascending: false }).limit(200)).catch(() => []),
        q(sb.from('crm_artes').select('*').order('criado_em', { ascending: false }).limit(200)).catch(() => []),
      ]);
      itens = [
        ...nots.map(n => ({ t: 'crm_noticias', aba: 'noticias', tipo: n.origem === 'whatsapp' ? 'Pedido pelo WhatsApp' : n.modelo_post ? 'Post padrão' : 'Notícia', rec: n, de: n.whatsapp_de, quem: n.whatsapp_nome, id: n.id, titulo: n.titulo, marca: n.marca_nome, status: n.status, legenda: n.legenda, mini: n.miniatura, quad: n.formato === 'quadrado', em: n.atualizado_em || n.criado_em })),
        ...artes.map(a => ({ t: 'crm_artes', aba: 'pesar', tipo: a.origem === 'whatsapp' ? 'Pesar pelo WhatsApp' : 'Arte de pesar', rec: a, de: a.whatsapp_de, quem: a.whatsapp_nome, id: a.id, titulo: a.nome, marca: a.marca_nome, status: a.status, legenda: a.legenda, mini: a.miniatura, em: a.atualizado_em || a.criado_em })),
      ].sort((a, b) => String(b.em).localeCompare(String(a.em)));
      const ms = [...new Set(itens.map(i => i.marca).filter(Boolean))].sort();
      const atual = filtro.value;
      limpa(filtro).append(h('option', { value: '' }, 'Todos os clientes'), ...ms.map(m => h('option', { value: m }, m)));
      filtro.value = ms.includes(atual) ? atual : '';
      pinta();
    } catch (e) { erroEm(aguardando, e); }
  }
  function pinta() {
    const vis = itens.filter(i => !filtro.value || i.marca === filtro.value);
    const n = s => vis.filter(i => i.status === s).length;
    limpa(resumo).append(...[['aguardando', 'aguardando'], ['aprovada', 'para postar'], ['postada', 'postados'], ['rascunho', 'rascunhos']].map(([s, r]) =>
      h('div', { class: 'md-num', style: { '--c': STATUS[s][1] } }, h('strong', {}, n(s)), h('span', {}, r))));
    const lista = (alvo, s, vazio) => { const l = vis.filter(i => i.status === s); limpa(alvo).append(...(l.length ? l.map(cartao) : [h('p', { class: 'vazio' }, vazio)])); };
    lista(aguardando, 'aguardando', 'Nada esperando aprovação.');
    lista(aprovados, 'aprovada', 'Nada aprovado esperando para postar.');
  }
  function cartao(i) {
    const [rot, cor] = STATUS[i.status] || STATUS.rascunho;
    const leg = String(i.legenda || '');
    return h('article', { class: 'cartao ps-item' },
      i.mini ? h('img', { src: i.mini, alt: i.titulo, width: 324, height: i.quad ? 324 : 405, loading: 'lazy', class: i.quad ? 'quad' : '' }) : null,
      h('header', {}, h('h3', {}, i.titulo), h('small', {}, [i.tipo, i.marca, i.quem ? 'pedido de ' + i.quem : '', dataHoraBR(i.em)].filter(Boolean).join(' · '))),
      h('div', { class: 'msg-etqs' }, h('span', { class: 'tag', style: { '--c': cor } }, rot)),
      leg ? h('p', { class: 'md-leg' }, leg.length > 160 ? leg.slice(0, 160) + '…' : leg) : null,
      h('div', { class: 'linha-btns' },
        i.status === 'aguardando' ? h('button', { class: 'btn mini pri', type: 'button', onclick: () => muda(i, 'aprovada') }, 'Aprovar') : null,
        i.status === 'aguardando' ? h('button', { class: 'btn mini perigo', type: 'button', onclick: () => muda(i, 'recusada') }, 'Recusar') : null,
        i.status === 'aprovada' ? h('button', { class: 'btn mini pri', type: 'button', onclick: () => muda(i, 'postada') }, 'Marcar postado') : null,
        i.de && i.status === 'aprovada' ? h('button', { class: 'btn mini wa', type: 'button', title: 'Manda a arte e a legenda para quem pediu, no WhatsApp', onclick: e => enviar(i, e.currentTarget) }, 'Enviar ao cliente') : null,
        leg ? h('button', { class: 'btn mini sec', type: 'button', onclick: () => copia(leg, 'Legenda copiada.') }, 'Copiar legenda') : null,
        h('button', { class: 'btn mini sec', type: 'button', onclick: () => { sessionStorage.setItem('midia-abrir', i.id); location.hash = '#/midia/' + i.aba; } }, 'Abrir')));
  }
  async function enviar(i, btn) {
    btn.disabled = true; btn.textContent = 'Enviando…';
    try { await enviaAoCliente(i.rec, i.t); toast('Post enviado no WhatsApp de ' + (i.quem || i.de) + '.'); }
    catch (e) {
      toast(e.message, 'erro');
      if (e.janela) { const l = waLink(i.de, i.legenda || ''); if (l) window.open(l, '_blank', 'noopener'); }
    }
    btn.disabled = false; btn.textContent = 'Enviar ao cliente';
  }
  async function muda(i, status) {
    try { await q(sb.from(i.t).update({ status }).eq('id', i.id)); toast(STATUS[status][0] + '.'); carrega(); }
    catch (e) { toast('Não consegui mudar: ' + e.message, 'erro'); }
  }
  await carrega(true);
}
