// Central de mídia: painel operacional com indicadores clicáveis (levam para as demandas na Central de aprovação).
import { h, limpa, dataBR, dataHoraBR } from '../ui.js';
import { nomeDe, corDe } from '../supa.js';
import * as F from '../midia/fluxo.js';
import { base, buscaWhatsApp, falha, leFiltros, linkFiltros, aplica, barraFiltros, tagEstado, detalhe, hojeISO } from '../midia/fluxo-ui.js';

export async function render(el) {
  const f = leFiltros();
  const topo = h('div'), corpo = h('div', { class: 'fx-central' });
  el.append(topo, corpo);
  let todos = [], eq = [];
  async function carrega() {
    limpa(corpo).append(h('p', { class: 'vazio' }, 'Carregando…'));
    try { ({ eq } = await base()); await buscaWhatsApp(); todos = await F.carregaTudo(); }
    catch (e) { console.error(e); falha(corpo, e, carrega); return; }
    pinta();
  }
  function pinta() {
    history.replaceState(null, '', linkFiltros('central', f));
    limpa(topo).append(barraFiltros(f, todos, eq, pinta));
    const l = aplica(todos, f), hoje = hojeISO();
    const n = e => l.filter(c => c.estado === e).length;
    const atr = l.filter(c => F.atrasado(c, hoje));
    const filtro = extra => linkFiltros('aprovacao', { ...f, estado: '', atrasado: '', ...extra });
    const kpi = (rot, num, cor, href, dica) => h('a', { class: 'fx-kpi', href, style: { '--c': cor }, title: dica || '' }, h('strong', {}, num), h('span', {}, rot));
    const kpis = h('div', { class: 'fx-kpis' },
      ...F.ESTADOS.filter(e => e.v !== 'cancelado').map(e => kpi(e.r, n(e.v), e.c, filtro({ estado: e.v }))),
      kpi('Atrasadas', atr.length, '#e2654f', filtro({ atrasado: '1' }), 'Passaram do prazo e ainda não foram aprovadas'));
    // próximos compromissos: prazos e publicações previstas nos próximos 7 dias
    const fim = new Date(Date.now() + 7 * 864e5).toLocaleDateString('sv-SE');
    const prox = [];
    for (const c of l) {
      if (c.prazo && c.prazo >= hoje && c.prazo <= fim && F.ATIVOS.includes(c.estado)) prox.push({ c, quando: c.prazo + 'T23:59', txt: 'Prazo de entrega', data: dataBR(c.prazo) });
      if (c.data_prevista && ['aprovado', 'agendado'].includes(c.estado) && c.data_prevista.slice(0, 10) >= hoje && c.data_prevista.slice(0, 10) <= fim) prox.push({ c, quando: c.data_prevista, txt: c.estado === 'agendado' ? 'Publicação agendada' : 'Publicação prevista (aprovado, falta agendar)', data: dataHoraBR(c.data_prevista) });
    }
    prox.sort((a, b) => a.quando.localeCompare(b.quando));
    const abre = c => detalhe(c, carrega);
    const linha = (c, txt, data) => h('button', { type: 'button', class: 'fx-linha', onclick: () => abre(c) },
      h('span', { class: 'fx-linha-p' }, h('strong', {}, c.titulo), h('small', {}, `${c.codigo} · ${c.marca_nome || 'Sem cliente'} · ${txt}`)), h('span', { class: 'fx-linha-d' }, data), tagEstado(c));
    // produtividade da equipe
    const resps = [...new Set([...eq.map(p => p.email), ...l.map(c => c.responsavel).filter(Boolean)])];
    const prod = resps.map(r => { const m = l.filter(c => c.responsavel === r); return { r, and: m.filter(c => F.ATIVOS.includes(c.estado)).length, ok: m.filter(c => ['aprovado', 'agendado', 'publicado'].includes(c.estado)).length, atr: m.filter(c => F.atrasado(c, hoje)).length }; }).filter(x => x.and + x.ok + x.atr);
    // clientes e campanhas
    const clientes = [...new Set(l.map(c => c.marca_nome || 'Sem cliente'))].sort();
    limpa(corpo).append(
      h('p', { class: 'dica fx-intro' }, 'Visão de todas as demandas de mídia, de todos os clientes e origens (notícias, posts, pesar, semanas, WhatsApp e demandas novas). Clique em um número para ver as demandas.'),
      kpis,
      h('div', { class: 'fx-central-grade' },
        h('section', { class: 'cartao' }, h('h2', {}, 'Próximos compromissos'), h('small', { class: 'dica' }, 'Próximos 7 dias'),
          prox.length ? h('div', { class: 'fx-linhas' }, prox.slice(0, 12).map(x => linha(x.c, x.txt, x.data))) : h('p', { class: 'vazio' }, 'Nenhum prazo ou publicação nos próximos 7 dias.'),
          atr.length ? h('div', {}, h('h3', { class: 'fx-sub-at' }, `Atrasadas (${atr.length})`), h('div', { class: 'fx-linhas' }, atr.slice(0, 8).map(c => linha(c, 'prazo era ' + dataBR(c.prazo), F.est(c.estado).r)))) : null),
        h('section', { class: 'cartao' }, h('h2', {}, 'Produtividade da equipe'),
          prod.length ? h('table', { class: 'fx-tab' }, h('thead', {}, h('tr', {}, h('th', {}, 'Responsável'), h('th', {}, 'Em andamento'), h('th', {}, 'Aprovadas/publicadas'), h('th', {}, 'Atrasadas'))),
            h('tbody', {}, prod.map(x => h('tr', {}, h('td', {}, h('a', { href: linkFiltros('aprovacao', { ...f, resp: x.r }), class: 'fx-pessoa' }, h('i', { style: { background: corDe(x.r) } }), nomeDe(x.r))), h('td', {}, x.and), h('td', {}, x.ok), h('td', { class: x.atr ? 'at' : '' }, x.atr)))))
            : h('p', { class: 'vazio' }, 'Nenhuma demanda com responsável no filtro atual.'))),
      h('section', { class: 'cartao fx-clientes' }, h('h2', {}, 'Situação por cliente e campanha'),
        clientes.length ? clientes.map(nm => {
          const m = l.filter(c => (c.marca_nome || 'Sem cliente') === nm);
          const camps = [...new Set(m.map(c => c.campanha).filter(Boolean))];
          return h('div', { class: 'fx-cli' },
            h('a', { class: 'fx-cli-nome', href: linkFiltros('aprovacao', { ...f, marca: nm === 'Sem cliente' ? '' : nm }) }, h('strong', {}, nm), h('small', {}, `${m.length} conteúdo${m.length > 1 ? 's' : ''}`)),
            h('div', { class: 'fx-barra', role: 'img', 'aria-label': F.ESTADOS.filter(e => m.some(c => c.estado === e.v)).map(e => `${m.filter(c => c.estado === e.v).length} ${e.r}`).join(', ') },
              F.ESTADOS.map(e => { const k = m.filter(c => c.estado === e.v).length; return k ? h('span', { style: { flex: k, background: e.c }, title: `${k} ${e.r}` }) : null; })),
            camps.length ? h('div', { class: 'fx-camps' }, camps.map(cp => { const mc = m.filter(c => c.campanha === cp); const ok = mc.filter(c => ['aprovado', 'agendado', 'publicado'].includes(c.estado)).length; return h('span', { class: 'tag', style: { '--c': ok === mc.length ? '#0fc0ac' : '#2f7fd0' } }, `${cp}: ${ok}/${mc.length} aprovados`); })) : null);
        }) : h('p', { class: 'vazio' }, todos.length ? 'Nada no filtro atual.' : 'Ainda não há conteúdos. Use "Criar conteúdo" para registrar a primeira demanda.')));
  }
  render.recarrega = carrega;
  await carrega();
}
