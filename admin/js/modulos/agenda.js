// Agenda: próximos compromissos agrupados por dia, com filtro por pessoa
import { sb, q, equipe, nomeDe, corDe, clientesLista } from '../supa.js';
import { abreForm } from '../crud.js';
import { h, limpa, horaBR, etiqueta, carregando, erroEm } from '../ui.js';

const TIPOS = [{ v: 'reuniao', r: 'Reunião' }, { v: 'visita', r: 'Visita' }, { v: 'ligacao', r: 'Ligação' }, { v: 'entrega', r: 'Entrega' }, { v: 'interno', r: 'Interno' }, { v: 'outro', r: 'Outro' }];
export const CFG_AGENDA = {
  tabela: 'crm_agenda', singular: 'compromisso', tituloCampo: 'titulo',
  campos: [
    { k: 'titulo', rot: 'Título', obrig: true, largo: true },
    { k: 'inicio', rot: 'Início', tipo: 'datahora', obrig: true },
    { k: 'fim', rot: 'Fim', tipo: 'datahora' },
    { k: 'tipo', rot: 'Tipo', tipo: 'sel', opcoes: TIPOS, vazio: false, padrao: 'reuniao' },
    { k: 'responsavel', rot: 'Responsável', tipo: 'equipe' },
    { k: 'cliente_id', rot: 'Cliente', tipo: 'cliente' },
    { k: 'local', rot: 'Local / link' },
    { k: 'concluido', rot: 'Concluído', tipo: 'bool' },
    { k: 'descricao', rot: 'Descrição', tipo: 'area' },
  ],
};

export async function render(el, ctx) {
  const eq = await equipe();
  let quem = '', ver = 'proximos';
  const selQuem = h('select', { 'aria-label': 'Pessoa', onchange: e => { quem = e.target.value; carrega(); } },
    h('option', { value: '' }, 'Toda a equipe'), eq.map(p => h('option', { value: p.email }, p.nome)));
  const selVer = h('select', { 'aria-label': 'Período', onchange: e => { ver = e.target.value; carrega(); } },
    h('option', { value: 'proximos' }, 'Próximos 30 dias'), h('option', { value: 'passados' }, 'Últimos 30 dias'));
  const lista = h('div', { class: 'agenda' });
  el.append(h('div', { class: 'ferramentas' }, selQuem, selVer, h('span', { class: 'esp' }),
    h('button', { class: 'btn pri', type: 'button', onclick: novo }, '+ compromisso')), lista);

  async function novo() {
    const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1);
    if (await abreForm(CFG_AGENDA, null, { inicio: d.toISOString(), responsavel: ctx.membro.email })) carrega();
  }

  async function carrega() {
    carregando(lista);
    try {
      const agora = new Date(); const ini = new Date(agora); ini.setHours(0, 0, 0, 0);
      let s = sb.from('crm_agenda').select('*');
      if (ver === 'proximos') { const fim = new Date(ini); fim.setDate(fim.getDate() + 30); s = s.gte('inicio', ini.toISOString()).lte('inicio', fim.toISOString()).order('inicio'); }
      else { const de = new Date(ini); de.setDate(de.getDate() - 30); s = s.gte('inicio', de.toISOString()).lt('inicio', ini.toISOString()).order('inicio', { ascending: false }); }
      if (quem) s = s.eq('responsavel', quem);
      const itens = await q(s);
      const cl = Object.fromEntries((await clientesLista()).map(c => [c.id, c.nome]));
      limpa(lista);
      if (!itens.length) { lista.append(h('p', { class: 'vazio' }, 'Nenhum compromisso neste período.')); return; }
      const grupos = {};
      for (const i of itens) (grupos[new Date(i.inicio).toLocaleDateString('sv-SE')] ||= []).push(i);
      const hoje = new Date().toLocaleDateString('sv-SE');
      for (const [d, arr] of Object.entries(grupos)) {
        const dt = new Date(d + 'T12:00:00');
        lista.append(h('section', { class: 'dia-ag' + (d === hoje ? ' hoje' : '') },
          h('h2', {}, d === hoje ? 'Hoje' : dt.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })),
          h('ul', {}, arr.map(a => h('li', { class: a.concluido ? 'feito' : '', tabindex: 0, onclick: async () => { if (await abreForm(CFG_AGENDA, a)) carrega(); } },
            h('span', { class: 'hora' }, horaBR(a.inicio), a.fim ? h('small', {}, horaBR(a.fim)) : null),
            h('div', {}, h('strong', {}, a.titulo),
              h('small', {}, [TIPOS.find(t => t.v === a.tipo)?.r, a.cliente_id ? cl[a.cliente_id] : null, a.local].filter(Boolean).join(' · '))),
            a.responsavel ? etiqueta(nomeDe(a.responsavel), corDe(a.responsavel)) : null)))));
      }
    } catch (e) { erroEm(lista, e); }
  }
  await carrega();
}
