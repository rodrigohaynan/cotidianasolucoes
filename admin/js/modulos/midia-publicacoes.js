// Publicações: o que está aprovado, agendado e efetivamente publicado (com link ou identificação).
// Nada aparece como publicado sem registro. A publicação automática depende da integração oficial (fase 6).
import { h, limpa, dataHoraBR } from '../ui.js';
import * as F from '../midia/fluxo.js';
import { base, falha, leFiltros, linkFiltros, aplica, barraFiltros, imgLazy, meta, detalhe, executa, registrar, poe } from '../midia/fluxo-ui.js';

export async function render(el) {
  const f = leFiltros();
  let todos = [], pubs = [], eq = [];
  const topo = h('div'), corpo = h('div', { class: 'fx-pub' });
  el.append(h('p', { class: 'dica fx-intro' }, 'Aprovado é diferente de entregue, agendado e publicado. Só conta como publicado o que tiver o link ou a identificação registrada. O agendamento aqui é o planejamento: a publicação automática depende da integração oficial com Instagram e Facebook.'), topo, corpo);
  async function carrega() {
    limpa(corpo).append(h('p', { class: 'vazio' }, 'Carregando…'));
    try { ({ eq } = await base()); [todos, pubs] = await Promise.all([F.carregaTudo(), F.todasPublicacoes()]); }
    catch (e) { console.error(e); falha(corpo, e, carrega); return; }
    pinta();
  }
  function pinta() {
    history.replaceState(null, '', linkFiltros('publicacoes', f));
    limpa(topo).append(barraFiltros(f, todos, eq, pinta, { estado: false }));
    const l = aplica(todos, { ...f, estado: '' });
    const prontos = l.filter(c => c.estado === 'aprovado');
    const agend = l.filter(c => c.estado === 'agendado').sort((a, b) => String(a.data_prevista).localeCompare(String(b.data_prevista)));
    const falhas = agend.filter(F.falhaAgenda);
    const porId = new Map(todos.map(c => [c.id, c]));
    const pubsV = pubs.filter(p => porId.has(p.conteudo_id) && l.includes(porId.get(p.conteudo_id)));
    const semLink = l.filter(c => c.estado === 'publicado' && !pubs.some(p => p.conteudo_id === c.id));
    const linha = (c, extra, ...btns) => h('div', { class: 'fx-pub-lin' + (F.falhaAgenda(c) ? ' at' : '') },
      imgLazy(c), h('button', { type: 'button', class: 'fx-pub-t', onclick: () => detalhe(c, carrega) }, h('strong', {}, c.titulo), meta(c), extra ? h('small', { class: 'fx-pub-x' }, extra) : null),
      h('div', { class: 'linha-btns' }, btns));
    const sec = (tit, dica, itens, vazio) => h('section', { class: 'cartao' }, h('h2', {}, tit, h('b', { class: 'fx-n' }, itens.length)), dica ? h('small', { class: 'dica' }, dica) : null,
      itens.length ? h('div', { class: 'fx-pub-lista' }, itens) : h('p', { class: 'vazio' }, vazio));
    const b = (r, fn, cls = 'sec') => h('button', { class: 'btn mini ' + cls, type: 'button', onclick: async () => { if (await fn()) carrega(); } }, r);
    poe(limpa(corpo),
      falhas.length ? sec('Falhas e pendências', 'O horário agendado passou e ninguém registrou a publicação. Confira se foi ao ar.', falhas.map(c => linha(c, `Previsto: ${dataHoraBR(c.data_prevista)} · ${(c.canais || []).map(F.canal).join(', ')}`, b('Registrar publicação', () => registrar(c), 'pri'), b('Reagendar', () => reagenda(c)))), '') : null,
      sec('Aprovados, prontos para publicar', null, prontos.map(c => linha(c, [c.versao_aprovada ? `V${c.versao_aprovada} aprovada` : '', c.entregue_em ? 'entregue ao cliente em ' + dataHoraBR(c.entregue_em) : ''].filter(Boolean).join(' · '), b('Agendar', () => executa(c, 'agendado')), b('Registrar publicação', () => registrar(c), 'pri'))), 'Nada aprovado esperando publicação.'),
      sec('Agendados', 'Planejado. Ainda não foi publicado.', agend.filter(c => !F.falhaAgenda(c)).map(c => linha(c, `${dataHoraBR(c.data_prevista)} · ${(c.canais || []).map(F.canal).join(', ')}`, b('Reagendar', () => reagenda(c)), b('Registrar publicação', () => registrar(c), 'pri'))), 'Nada agendado.'),
      sec('Publicados', 'Com link ou identificação registrada.', pubsV.map(p => { const c = porId.get(p.conteudo_id); return linha(c, `${F.canal(p.canal)} · ${dataHoraBR(p.publicado_em)} · ${p.forma === 'manual' ? 'registro manual' : 'confirmado pela integração'}`, p.link ? h('a', { class: 'btn mini sec', href: p.link, target: '_blank', rel: 'noopener noreferrer' }, 'Ver') : h('small', {}, 'id ' + p.id_externo), b('Outro canal', () => registrar(c))); }), 'Nenhuma publicação registrada.'),
      semLink.length ? sec('Marcados como postados sem registro', 'Vieram da tela antiga ("Marcar postado") e não têm link. Registre o link para confirmar.', semLink.map(c => linha(c, null, b('Registrar link', () => registrar(c), 'pri'))), '') : null);
  }
  async function reagenda(c) {
    // reagendar = volta para aprovado e agenda de novo (fica no histórico)
    if (c.estado === 'agendado') { try { await F.mudaEstado(c, 'aprovado', 'Reagendamento.'); } catch (e) { return false; } }
    await executa(c, 'agendado'); return true;
  }
  await carrega();
}
