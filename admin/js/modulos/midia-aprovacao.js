// Central de aprovação: todos os conteúdos em lista, cards ou Kanban (9 estados),
// com seleção em lote travada por cliente, detalhe com versões/histórico e arrastar entre etapas no Kanban.
import { h, limpa, toast, modal, dataBR } from '../ui.js';
import * as F from '../midia/fluxo.js';
import { base, buscaWhatsApp, falha, leFiltros, linkFiltros, aplica, barraFiltros, tagEstado, tagPri, pessoa, imgLazy, meta, detalhe, executa} from '../midia/fluxo-ui.js';

const VISOES = [['lista', 'Lista'], ['cards', 'Cards'], ['kanban', 'Kanban']];

export async function render(el) {
  const f = leFiltros();
  let visao = localStorage.getItem('midia-visao') || (matchMedia('(max-width: 700px)').matches ? 'cards' : 'kanban');
  let todos = [], eq = [];
  const sel = new Map(); // id -> conteúdo
  const topo = h('div', { class: 'fx-topo' }), corpo = h('div', { class: 'fx-corpo' });
  const lote = h('div', { class: 'fx-lote', hidden: true, role: 'region', 'aria-label': 'Ações em lote' });
  el.append(topo, corpo, lote);

  async function carrega() {
    limpa(corpo).append(h('p', { class: 'vazio' }, 'Carregando…'));
    try { ({ eq } = await base()); await buscaWhatsApp(); todos = await F.carregaTudo(); }
    catch (e) { console.error(e); falha(corpo, e, carrega); return; }
    for (const id of [...sel.keys()]) { const c = todos.find(x => x.id === id); if (c) sel.set(id, c); else sel.delete(id); }
    pinta();
  }
  function pinta() {
    history.replaceState(null, '', linkFiltros('aprovacao', f));
    const vis = h('div', { class: 'fx-visoes', role: 'tablist', 'aria-label': 'Visualização' }, VISOES.map(([v, r]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(v === visao), class: v === visao ? 'on' : '', onclick: () => { visao = v; localStorage.setItem('midia-visao', v); pinta(); } }, r)));
    limpa(topo).append(barraFiltros(f, todos, eq, pinta, { estado: visao !== 'kanban' }), vis);
    const l = aplica(todos, visao === 'kanban' ? { ...f, estado: '' } : f)
      .sort((a, b) => (F.atrasado(b) - F.atrasado(a)) || String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')) || String(b.atualizado_em).localeCompare(String(a.atualizado_em)));
    limpa(corpo);
    if (!l.length) corpo.append(h('p', { class: 'vazio' }, todos.length ? 'Nenhum conteúdo com estes filtros.' : 'Ainda não há conteúdos. Use "Criar conteúdo" para registrar a primeira demanda.'));
    else if (visao === 'lista') corpo.append(lista(l));
    else if (visao === 'cards') corpo.append(h('div', { class: 'fx-cards' }, l.map(cartao)));
    else corpo.append(kanban(l));
    pintaLote();
  }

  // ---------- seleção em lote (um cliente por vez) ----------
  const clienteSel = () => sel.size ? [...sel.values()][0].marca_nome || 'Sem cliente' : null;
  function caixa(c) {
    const outro = clienteSel() && (c.marca_nome || 'Sem cliente') !== clienteSel();
    const i = h('input', { type: 'checkbox', 'aria-label': 'Selecionar ' + c.codigo, title: outro ? `A seleção é de ${clienteSel()}. Lote só de um cliente por vez.` : 'Selecionar', disabled: !!outro && !sel.has(c.id),
      onclick: e => e.stopPropagation(), onchange: () => { if (i.checked) sel.set(c.id, c); else sel.delete(c.id); pinta(); } });
    i.checked = sel.has(c.id); return i;
  }
  function pintaLote() {
    const l = [...sel.values()];
    lote.hidden = !l.length; if (!l.length) return limpa(lote);
    const pode = p => !F.confereLote(l, p);
    limpa(lote).append(
      h('span', {}, h('strong', {}, `${l.length} selecionado${l.length > 1 ? 's' : ''}`), ' · ', clienteSel()),
      h('div', { class: 'linha-btns' },
        h('button', { class: 'btn mini sec', type: 'button', disabled: !pode('aguardando_cliente'), title: F.confereLote(l, 'aguardando_cliente') || '', onclick: () => emLote('aguardando_cliente') }, 'Enviar ao cliente'),
        h('button', { class: 'btn mini pri', type: 'button', disabled: !pode('aprovado'), title: F.confereLote(l, 'aprovado') || '', onclick: () => emLote('aprovado') }, 'Aprovar'),
        h('button', { class: 'btn mini sec', type: 'button', onclick: () => { sel.clear(); pinta(); } }, 'Limpar')));
  }
  async function emLote(para) {
    const l = [...sel.values()];
    const erro = F.confereLote(l, para); if (erro) return toast(erro, 'erro');
    if (para === 'aprovado' && l.some(c => F.SENSIVEIS.includes(c.formato))) return toast('Notas de pesar e comunicados são aprovados um por um (revisão humana).', 'erro');
    const ok = await new Promise(res => {
      const m = modal('Confirmar em lote', h('div', { class: 'fx-lote-conf' },
        h('p', {}, `${para === 'aprovado' ? 'Aprovar' : 'Enviar para aprovação do cliente'} `, h('strong', {}, `${l.length} conteúdo${l.length > 1 ? 's' : ''}`), ' de ', h('strong', { class: 'fx-lote-cli' }, clienteSel()), ':'),
        h('div', { class: 'fx-lote-itens' }, l.map(c => h('div', {}, imgLazy(c), h('small', {}, `${c.codigo} · V${c.versao_atual || '—'}`), h('span', {}, c.titulo)))),
        h('div', { class: 'linha-btns' }, h('button', { class: 'btn sec', type: 'button', onclick: () => { m.fecha(); res(false); } }, 'Cancelar'), h('button', { class: 'btn pri', type: 'button', onclick: () => { m.fecha(); res(true); } }, 'Confirmar'))));
    });
    if (!ok) return;
    let feitos = 0; const erros = [];
    for (const c of l) { try { await F.mudaEstado(c, para, 'Em lote.'); feitos++; } catch (e) { erros.push(`${c.codigo}: ${e.message}`); } }
    sel.clear();
    toast(`${feitos} de ${l.length} ${para === 'aprovado' ? 'aprovados' : 'enviados'}.` + (erros.length ? ' ' + erros.join(' ') : ''), erros.length ? 'erro' : 'ok');
    carrega();
  }

  // ---------- visões ----------
  const abre = c => detalhe(c, carrega);
  function lista(l) {
    return h('div', { class: 'fx-lista', role: 'table', 'aria-label': 'Conteúdos' },
      h('div', { class: 'fx-lin fx-cab', role: 'row' }, ['', '', 'Conteúdo', 'Responsável', 'Prazo', 'Situação'].map(t => h('span', { role: 'columnheader' }, t))),
      l.map(c => h('div', { class: 'fx-lin', role: 'row', tabindex: 0, onclick: () => abre(c), onkeydown: e => { if (e.key === 'Enter') abre(c); } },
        h('span', { role: 'cell' }, caixa(c)), h('span', { role: 'cell' }, imgLazy(c)),
        h('span', { role: 'cell', class: 'fx-lin-t' }, h('strong', {}, c.titulo), meta(c)),
        h('span', { role: 'cell' }, pessoa(c.responsavel)),
        h('span', { role: 'cell', class: F.atrasado(c) ? 'fx-prazo at' : 'fx-prazo' }, c.prazo ? dataBR(c.prazo) : '—'),
        h('span', { role: 'cell', class: 'fx-lin-st' }, tagEstado(c), tagPri(c)))));
  }
  function cartao(c) {
    return h('article', { class: 'cartao fx-card' + (F.atrasado(c) ? ' at' : ''), tabindex: 0, onclick: () => abre(c), onkeydown: e => { if (e.key === 'Enter') abre(c); } },
      h('div', { class: 'fx-card-sel' }, caixa(c)), imgLazy(c, 'fx-mini grande'),
      h('header', {}, h('h3', {}, c.titulo), meta(c)),
      h('div', { class: 'msg-etqs' }, tagEstado(c), tagPri(c), c.versao_atual ? h('span', { class: 'tag' }, 'V' + c.versao_atual) : null, F.atrasado(c) ? h('span', { class: 'tag', style: { '--c': '#e2654f' } }, 'Atrasado') : null),
      h('div', { class: 'fx-card-pe' }, pessoa(c.responsavel), c.prazo ? h('small', {}, 'Prazo ' + dataBR(c.prazo)) : null));
  }
  function kanban(l) {
    let arrastado = null;
    const cols = F.ESTADOS.map(e => {
      const itens = l.filter(c => c.estado === e.v);
      const col = h('section', { class: 'fx-col', style: { '--c': e.c }, 'aria-label': e.r,
        ondragover: ev => { if (arrastado && F.podeIr(arrastado.estado, e.v)) { ev.preventDefault(); col.classList.add('alvo'); } },
        ondragleave: () => col.classList.remove('alvo'),
        ondrop: async ev => { ev.preventDefault(); col.classList.remove('alvo'); const c = arrastado; arrastado = null; if (c && c.estado !== e.v && await executa(c, e.v)) carrega(); } },
        h('header', {}, h('span', {}, e.r), h('b', {}, itens.length)),
        h('div', { class: 'fx-col-itens' }, itens.map(c => h('article', { class: 'fx-kcard' + (F.atrasado(c) ? ' at' : ''), draggable: 'true', tabindex: 0,
          ondragstart: ev => { arrastado = c; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', c.id); document.body.classList.add('fx-arrastando'); marcaAlvos(c); },
          ondragend: () => { document.body.classList.remove('fx-arrastando'); document.querySelectorAll('.fx-col').forEach(x => x.classList.remove('pode', 'alvo')); },
          onclick: () => abre(c), onkeydown: ev => { if (ev.key === 'Enter') abre(c); } },
          h('div', { class: 'fx-kcard-topo' }, caixa(c), h('small', {}, c.codigo), tagPri(c)),
          h('strong', {}, c.titulo), h('small', { class: 'fx-meta' }, [c.marca_nome, F.fmt(c.formato)].filter(Boolean).join(' · ')),
          h('div', { class: 'fx-kcard-pe' }, pessoa(c.responsavel), c.prazo ? h('small', { class: F.atrasado(c) ? 'fx-prazo at' : 'fx-prazo' }, dataBR(c.prazo)) : null)))));
      return col;
    });
    function marcaAlvos(c) { cols.forEach((col, i) => col.classList.toggle('pode', F.podeIr(c.estado, F.ESTADOS[i].v))); }
    return h('div', { class: 'fx-kanban' }, h('p', { class: 'dica fx-k-dica' }, 'Arraste um card para a próxima etapa (só as etapas permitidas acendem). No celular, toque no card e use os botões.'), h('div', { class: 'fx-k-cols' }, cols));
  }
  await carrega();
}
