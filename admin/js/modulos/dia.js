// Organização diária: uma coluna por pessoa, tarefas do dia com prioridade
import { sb, q, equipe } from '../supa.js';
import { h, limpa, hojeISO, toast, dataBR, horaBR, carregando, erroEm, confirma } from '../ui.js';

const PRIOS = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };

export async function render(el, ctx) {
  let dia = sessionStorage.getItem('dia') || hojeISO();
  const entrada = h('input', { type: 'date', value: dia, onchange: e => { dia = e.target.value; sessionStorage.setItem('dia', dia); carrega(); } });
  const quadro = h('div', { class: 'colunas' });
  el.append(h('div', { class: 'ferramentas' },
    h('button', { class: 'btn sec', type: 'button', onclick: () => muda(-1) }, '‹ Dia anterior'),
    entrada,
    h('button', { class: 'btn sec', type: 'button', onclick: () => muda(1) }, 'Próximo dia ›'),
    h('button', { class: 'btn sec', type: 'button', onclick: () => { dia = hojeISO(); entrada.value = dia; carrega(); } }, 'Hoje'),
    h('span', { class: 'esp' }),
    h('button', { class: 'btn sec', type: 'button', onclick: puxarPendentes, title: 'Traz para este dia as tarefas não feitas dos dias anteriores' }, 'Trazer pendências')), quadro);

  function muda(n) { const d = new Date(dia + 'T12:00:00'); d.setDate(d.getDate() + n); dia = d.toLocaleDateString('sv-SE'); entrada.value = dia; carrega(); }

  async function puxarPendentes() {
    const pend = await q(sb.from('crm_tarefas').select('id').lt('dia', dia).eq('feito', false));
    if (!pend.length) { toast('Nenhuma pendência de dias anteriores.'); return; }
    if (!await confirma(`Mover ${pend.length} tarefa(s) pendente(s) para ${dataBR(dia)}?`)) return;
    await q(sb.from('crm_tarefas').update({ dia }).in('id', pend.map(p => p.id)));
    carrega();
  }

  async function carrega() {
    carregando(quadro);
    try {
      const [eq, tarefas, ag] = await Promise.all([
        equipe(),
        q(sb.from('crm_tarefas').select('*').eq('dia', dia).order('feito').order('prioridade').order('criado_em')),
        q(sb.from('crm_agenda').select('*').gte('inicio', new Date(dia + 'T00:00:00').toISOString()).lte('inicio', new Date(dia + 'T23:59:59').toISOString()).order('inicio')),
      ]);
      limpa(quadro);
      const pessoas = [...eq, { email: null, nome: 'Sem responsável', cor: '#6f879b' }];
      for (const p of pessoas) {
        const minhas = tarefas.filter(t => (t.responsavel || null) === p.email);
        const comp = ag.filter(a => (a.responsavel || null) === p.email);
        if (p.email === null && !minhas.length && !comp.length) continue;
        const feitas = minhas.filter(t => t.feito).length;
        const input = h('input', { placeholder: 'Nova tarefa e Enter', 'aria-label': 'Nova tarefa para ' + p.nome });
        const prio = h('select', { 'aria-label': 'Prioridade' }, Object.entries(PRIOS).map(([v, r]) => h('option', { value: v }, r)));
        prio.value = 'media';
        quadro.append(h('section', { class: 'coluna', style: { '--c': p.cor } },
          h('header', {}, h('span', { class: 'bolinha', style: { background: p.cor } }), h('h2', {}, p.nome),
            h('small', {}, minhas.length ? `${feitas}/${minhas.length} feitas` : 'sem tarefas')),
          minhas.length ? h('div', { class: 'barra-prog' }, h('i', { style: { width: (feitas / minhas.length * 100) + '%' } })) : null,
          comp.length ? h('ul', { class: 'compromissos' }, comp.map(a => h('li', {}, h('b', {}, horaBR(a.inicio)), ' ', a.titulo))) : null,
          h('ul', { class: 'tarefas' }, minhas.map(t => itemTarefa(t))),
          h('form', {
            class: 'nova', onsubmit: async e => {
              e.preventDefault(); if (!input.value.trim()) return;
              await q(sb.from('crm_tarefas').insert({ titulo: input.value.trim(), dia, responsavel: p.email, prioridade: prio.value }));
              carrega();
            }
          }, input, prio)));
      }
    } catch (e) { erroEm(quadro, e); }
  }

  function itemTarefa(t) {
    const chk = h('input', { type: 'checkbox', checked: t.feito, 'aria-label': 'Feito', onchange: async () => { await q(sb.from('crm_tarefas').update({ feito: chk.checked }).eq('id', t.id)); carrega(); } });
    return h('li', { class: (t.feito ? 'feito ' : '') + 'p-' + t.prioridade },
      h('label', {}, chk, h('span', {}, t.titulo)),
      h('span', { class: 'prio' }, PRIOS[t.prioridade]),
      h('button', { class: 'ico', type: 'button', 'aria-label': 'Apagar tarefa', onclick: async () => { await q(sb.from('crm_tarefas').delete().eq('id', t.id)); carrega(); } }, '✕'));
  }

  await carrega();
}
