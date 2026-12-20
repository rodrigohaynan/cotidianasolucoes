// Área Mídia: tudo de posts num lugar só, em abas.
// Fila de aprovação · Semana de mídias · Posts padrão · Notícias e posts · Artes de pesar
import { sb, q } from '../supa.js';
import { h, limpa, toast, copia, dataHoraBR, carregando, erroEm, waLink, modal, confirma } from '../ui.js';
import { buscaPedidos, enviaAoCliente, chave as chaveRobo } from '../robo/sinc.js';

export const ABAS = [
  { id: 'fila', r: 'Fila de aprovação', arq: 'midia' },
  { id: 'semana', r: 'Semana', arq: 'semana' },
  { id: 'padrao', r: 'Posts padrão', arq: 'padrao' },
  { id: 'noticias', r: 'Notícias e posts', arq: 'noticias' },
  { id: 'pesar', r: 'Pesar', arq: 'pesar' },
  { id: 'robo', r: 'Robô WhatsApp', arq: 'robo' },
  { id: 'marcas', r: 'Logos e imagens', arq: 'marcas-midia' },
  { id: 'analise', r: 'Análise', arq: 'analise' },
];
const STATUS = { rascunho: ['Rascunho', '#6f879b'], aguardando: ['Aguardando aprovação', '#e0a43a'], aprovada: ['Aprovado', '#0fc0ac'], postada: ['Postado', '#2f7fd0'], recusada: ['Recusado', '#e2654f'] };

const cache = {};
export async function render(el, ctx) {
  const aba = ABAS.find(a => a.id === (location.hash.split('/')[2] || '').split('?')[0]) || ABAS[0];
  const barra = h('nav', { class: 'md-abas', 'aria-label': 'Mídia' }, ABAS.map(a => h('a', { href: '#/midia/' + a.id, class: 'md-aba' + (a.id === aba.id ? ' on' : ''), 'aria-current': a.id === aba.id ? 'page' : null }, a.r)));
  const corpo = h('div', { class: 'md-corpo' });
  el.append(barra, corpo);
  // no celular a aba aberta fica visível na barra
  requestAnimationFrame(() => { const on = barra.querySelector('.on'); if (on && barra.scrollWidth > barra.clientWidth) barra.scrollLeft = on.offsetLeft - (barra.clientWidth - on.offsetWidth) / 2; });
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
  const recusados = h('div', { class: 'cartoes ps-hist' });
  const publicados = h('div', { class: 'md-pub' });
  const semanas = h('div', { class: 'md-semanas' });
  const btTodos = h('button', { class: 'btn mini pri', type: 'button', hidden: true, onclick: aprovaTodos }, 'Aprovar todos');
  const topoRec = h('div', { class: 'ps-hist-topo', hidden: true }, h('h2', {}, 'Recusados (refazer)'));
  el.append(
    h('p', { class: 'dica ps-intro' }, 'Tudo o que foi mandado para aprovação e o que já está aprovado esperando para ser postado, de todos os clientes.'),
    h('div', { class: 'ferramentas md-ferr' }, filtro, h('span', { class: 'esp' }),
      h('a', { class: 'btn sec', href: '#/midia/padrao' }, '+ Post padrão'), h('a', { class: 'btn pri', href: '#/midia/noticias' }, '+ Notícia')),
    resumo, semanas,
    h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Aguardando aprovação'), btTodos), aguardando,
    h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Aprovados, falta postar')), aprovados,
    topoRec, recusados,
    h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Já publicados'), h('small', { class: 'dica' }, 'Últimos 90 dias, para não repetir')), publicados);

  let itens = [], semanasRec = [];
  async function carrega(buscar = false) {
    carregando(aguardando);
    if (buscar && chaveRobo()) {
      try { const n = await buscaPedidos(); if (n) toast(`${n} pedido${n > 1 ? 's' : ''} novo${n > 1 ? 's' : ''} do WhatsApp na fila.`); }
      catch (e) { toast('Robô do WhatsApp: ' + e.message, 'erro'); }
    }
    try {
      const [nots, artes, sems] = await Promise.all([
        q(sb.from('crm_noticias').select('*').order('criado_em', { ascending: false }).limit(200)).catch(() => []),
        q(sb.from('crm_artes').select('*').order('criado_em', { ascending: false }).limit(200)).catch(() => []),
        q(sb.from('crm_midia_semanas').select('*').order('semana', { ascending: false }).limit(60)).catch(() => []),
      ]);
      semanasRec = sems;
      itens = [
        ...nots.map(n => ({ t: 'crm_noticias', aba: 'noticias', tipo: n.origem === 'whatsapp' ? 'Pedido pelo WhatsApp' : n.modelo_post ? 'Post padrão' : 'Notícia', rec: n, de: n.whatsapp_de, quem: n.whatsapp_nome, id: n.id, titulo: n.titulo, marca: n.marca_nome, status: n.status, legenda: n.legenda, mini: n.miniatura, quad: n.formato === 'quadrado', em: n.atualizado_em || n.criado_em })),
        ...artes.map(a => ({ t: 'crm_artes', aba: 'pesar', tipo: a.origem === 'whatsapp' ? 'Pesar pelo WhatsApp' : 'Arte de pesar', rec: a, de: a.whatsapp_de, quem: a.whatsapp_nome, id: a.id, titulo: a.nome, marca: a.marca_nome, status: a.status, legenda: a.legenda, mini: a.miniatura, em: a.atualizado_em || a.criado_em })),
      ].sort((a, b) => String(b.em).localeCompare(String(a.em)));
      const ms = [...new Set([...itens.map(i => i.marca), ...semanasRec.map(s => s.marca_nome)].filter(Boolean))].sort();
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
    const rec = vis.filter(i => i.status === 'recusada').slice(0, 12);
    topoRec.hidden = !rec.length; limpa(recusados).append(...rec.map(cartao));
    btTodos.hidden = n('aguardando') < 2;
    const lim = Date.now() - 90 * 864e5;
    const pub = vis.filter(i => i.status === 'postada' && new Date(i.em || 0) >= lim);
    limpa(publicados).append(...(pub.length ? pub.map(i => h('button', { type: 'button', class: 'md-pub-item', title: 'Ver maior', onclick: () => i.mini && amplia(i) },
      i.mini ? h('img', { src: i.mini, alt: '', loading: 'lazy' }) : h('span', { class: 'md-pub-sem' }, '—'),
      h('span', {}, h('strong', {}, i.titulo || 'Post'), h('small', {}, [i.marca, dataHoraBR(i.em)].filter(Boolean).join(' · '))))) : [h('p', { class: 'vazio' }, 'Nada marcado como postado ainda. Depois de postar, clique em "Marcar postado" para entrar no histórico.')]));
    pintaSemanas();
  }
  // Semana de mídias: situação da semana atual e da próxima de cada cliente, para decidir rápido
  function pintaSemanas() {
    const seg = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.toLocaleDateString('sv-SE'); };
    const hoje = new Date(), esta = seg(hoje), prox = seg(new Date(hoje.getTime() + 7 * 864e5));
    const l = semanasRec.filter(s => (s.semana === esta || s.semana === prox) && (!filtro.value || s.marca_nome === filtro.value));
    if (!l.length) { limpa(semanas); return; }
    const SS = { aprovado: ['aprovadas', '#0fc0ac'], aguardando: ['esperando o cliente', '#e0a43a'], ajustes: ['pediram ajuste', '#f08a3c'], recusado: ['recusadas', '#e2654f'] };
    limpa(semanas).append(h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Semanas de mídias')), h('div', { class: 'md-sem-lista' }, l.map(s => {
      const ps = (s.dias || []).flatMap(d => Object.values(d.slots || {}));
      const conta = k => ps.filter(p => p.status === k).length, sem = ps.filter(p => !p.status).length;
      const [a, m, d] = s.semana.split('-');
      return h('article', { class: 'cartao md-sem' },
        h('header', {}, h('h3', {}, s.marca_nome || 'Cliente'), h('small', {}, (s.semana === esta ? 'Esta semana' : 'Próxima semana') + ` · ${d}/${m}` + (s.status === 'enviado' ? ' · enviada' : ' · rascunho'))),
        h('div', { class: 'msg-etqs' }, ...Object.entries(SS).filter(([k]) => conta(k)).map(([k, [r, c]]) => h('span', { class: 'tag', style: { '--c': c } }, conta(k) + ' ' + r)),
          sem ? h('span', { class: 'tag', style: { '--c': '#6f879b' } }, sem + ' a revisar') : null),
        h('a', { class: 'btn mini sec', href: '#/midia/semana', onclick: () => { if (s.marca_id) sessionStorage.setItem('midia-marca', s.marca_id); } }, 'Abrir semana'));
    })));
  }
  async function aprovaTodos() {
    const l = itens.filter(i => i.status === 'aguardando' && (!filtro.value || i.marca === filtro.value));
    if (!l.length || !await confirma(`Aprovar os ${l.length} posts que estão esperando?`)) return;
    try { for (const i of l) await q(sb.from(i.t).update({ status: 'aprovada' }).eq('id', i.id)); toast(l.length + ' posts aprovados.'); carrega(); }
    catch (e) { toast('Não consegui aprovar: ' + e.message, 'erro'); }
  }
  function amplia(i) {
    modal(i.titulo || 'Post', h('div', { class: 'md-amplia' }, h('img', { src: i.mini, alt: i.titulo || '' }),
      i.legenda ? h('p', { class: 'md-leg' }, i.legenda) : null));
  }
  function cartao(i) {
    const [rot, cor] = STATUS[i.status] || STATUS.rascunho;
    const leg = String(i.legenda || '');
    return h('article', { class: 'cartao ps-item' },
      i.mini ? h('img', { src: i.mini, alt: i.titulo, width: 324, height: i.quad ? 324 : 405, loading: 'lazy', class: (i.quad ? 'quad ' : '') + 'md-zoom', title: 'Ver maior', onclick: () => amplia(i) }) : null,
      h('header', {}, h('h3', {}, i.titulo), h('small', {}, [i.tipo, i.marca, i.quem ? 'pedido de ' + i.quem : '', dataHoraBR(i.em)].filter(Boolean).join(' · '))),
      h('div', { class: 'msg-etqs' }, h('span', { class: 'tag', style: { '--c': cor } }, rot)),
      leg ? h('p', { class: 'md-leg' }, leg.length > 160 ? leg.slice(0, 160) + '…' : leg) : null,
      h('div', { class: 'linha-btns' },
        i.status === 'aguardando' ? h('button', { class: 'btn mini pri', type: 'button', onclick: () => muda(i, 'aprovada') }, 'Aprovar') : null,
        i.status === 'aguardando' ? h('button', { class: 'btn mini perigo', type: 'button', onclick: () => muda(i, 'recusada') }, 'Recusar') : null,
        i.status === 'aprovada' ? h('button', { class: 'btn mini pri', type: 'button', onclick: () => muda(i, 'postada') }, 'Marcar postado') : null,
        i.status === 'recusada' ? h('button', { class: 'btn mini sec', type: 'button', onclick: () => muda(i, 'aguardando') }, 'Voltar para aprovação') : null,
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
