// Painel informativo geral
import { sb, q, equipe, nomeDe, corDe } from '../supa.js';
import { h, limpa, moeda, horaBR, dataBR, hojeISO, etiqueta, erroEm } from '../ui.js';
import { STATUS_CLIENTE, CORES_STATUS } from './cadastros.js';

export async function render(el, ctx) {
  const hora = new Date().getHours();
  el.append(h('p', { class: 'ola' }, (hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite') + ', ' + ctx.membro.nome.split(' ')[0] + '.'));
  const corpo = h('div', { class: 'painel' }, h('p', { class: 'vazio' }, 'Carregando…'));
  el.append(corpo);
  try {
    const hoje = hojeISO();
    const iniDia = new Date(); iniDia.setHours(0, 0, 0, 0);
    const fimSemana = new Date(iniDia); fimSemana.setDate(fimSemana.getDate() + 7);
    const mes = hoje.slice(0, 7);
    const [eq, clientes, contratos, caixa, agenda, tarefas, plats] = await Promise.all([
      equipe(),
      q(sb.from('crm_clientes').select('id,nome,status,valor_estimado,score,cidade,responsavel,atualizado_em')),
      q(sb.from('crm_contratos').select('status,mensalidade,valor_total')),
      q(sb.from('crm_caixa').select('tipo,valor,pago,data').gte('data', mes + '-01')),
      q(sb.from('crm_agenda').select('*').gte('inicio', iniDia.toISOString()).lt('inicio', fimSemana.toISOString()).eq('concluido', false).order('inicio').limit(12)),
      q(sb.from('crm_tarefas').select('responsavel,feito,prioridade').eq('dia', hoje)),
      q(sb.from('crm_plataformas').select('nome,proxima_acao,proxima_data,responsavel').eq('status', 'ativo').not('proxima_data', 'is', null).lte('proxima_data', hojeISO(7)).order('proxima_data').limit(8)),
    ]);
    const abertos = clientes.filter(c => !['fechado', 'perdido'].includes(c.status));
    const ativos = contratos.filter(c => c.status === 'ativo');
    const ent = caixa.filter(c => c.tipo === 'entrada' && c.pago).reduce((a, c) => a + Number(c.valor), 0);
    const sai = caixa.filter(c => c.tipo === 'saida' && c.pago).reduce((a, c) => a + Number(c.valor), 0);
    limpa(corpo).append(
      h('div', { class: 'kpis' },
        kpi('Leads em aberto', abertos.length, '#/clientes', moeda(abertos.reduce((a, c) => a + Number(c.valor_estimado || 0), 0)) + ' em negociação'),
        kpi('Contratos ativos', ativos.length, '#/contratos', moeda(ativos.reduce((a, c) => a + Number(c.mensalidade || 0), 0)) + ' por mês'),
        kpi('Saldo do mês', moeda(ent - sai), '#/caixa', `${moeda(ent)} entrou · ${moeda(sai)} saiu`, ent - sai >= 0 ? 'pos' : 'neg'),
        kpi('Compromissos (7 dias)', agenda.length, '#/agenda', agenda[0] ? 'Próximo: ' + dataBR(agenda[0].inicio) + ' ' + horaBR(agenda[0].inicio) : 'Nada marcado')),
      h('div', { class: 'grade-painel' },
        bloco('Hoje por pessoa', '#/dia', h('ul', { class: 'pessoas' }, eq.map(p => {
          const t = tarefas.filter(x => x.responsavel === p.email); const f = t.filter(x => x.feito).length;
          const urg = t.filter(x => !x.feito && x.prioridade === 'alta').length;
          return h('li', {}, h('span', { class: 'bolinha', style: { background: p.cor } }), h('strong', {}, p.nome),
            h('div', { class: 'barra-prog' }, h('i', { style: { width: (t.length ? f / t.length * 100 : 0) + '%', background: p.cor } })),
            h('small', {}, t.length ? `${f}/${t.length}` + (urg ? ` · ${urg} urgente(s)` : '') : 'sem tarefas'));
        }))),
        bloco('Funil de clientes', '#/clientes', h('div', { class: 'funil' }, STATUS_CLIENTE.map(s => {
          const n = clientes.filter(c => c.status === s.v).length;
          const max = Math.max(1, ...STATUS_CLIENTE.map(x => clientes.filter(c => c.status === x.v).length));
          return h('div', { class: 'f-linha' }, h('span', {}, s.r), h('div', { class: 'barra-prog' }, h('i', { style: { width: (n / max * 100) + '%', background: CORES_STATUS[s.v] } })), h('b', {}, n));
        }))),
        bloco('Próximos compromissos', '#/agenda', agenda.length ? h('ul', { class: 'mini-lista' }, agenda.slice(0, 6).map(a =>
          h('li', {}, h('span', { class: 'hora' }, dataBR(a.inicio).slice(0, 5) + ' ' + horaBR(a.inicio)), h('span', {}, a.titulo), a.responsavel ? etiqueta(nomeDe(a.responsavel), corDe(a.responsavel)) : null)))
          : h('p', { class: 'vazio' }, 'Nada marcado nos próximos 7 dias.')),
        bloco('Clientes com mais potencial', '#/mapa', (() => {
          const top = abertos.filter(c => c.score != null).sort((a, b) => b.score - a.score).slice(0, 6);
          return top.length ? h('ul', { class: 'mini-lista' }, top.map(c => h('li', {}, h('span', { class: 'score' }, c.score), h('span', {}, c.nome), h('small', {}, c.cidade || ''))))
            : h('p', { class: 'vazio' }, 'Rode o robô de score em "Mapa e potencial" para ver quem atacar primeiro.');
        })()),
        bloco('Plataformas: ações da semana', '#/plataformas', plats.length ? h('ul', { class: 'mini-lista' }, plats.map(p =>
          h('li', { class: p.proxima_data < hoje ? 'atrasado' : '' }, h('span', { class: 'hora' }, dataBR(p.proxima_data).slice(0, 5)), h('span', {}, p.nome + ' · ' + (p.proxima_acao || '')), p.responsavel ? etiqueta(nomeDe(p.responsavel), corDe(p.responsavel)) : null)))
          : h('p', { class: 'vazio' }, 'Nenhuma ação de plataforma para os próximos 7 dias.'))));
  } catch (e) { erroEm(corpo, e); }
}

function kpi(rot, val, link, sub, cls = '') {
  return h('a', { class: 'kpi ' + cls, href: link }, h('small', {}, rot), h('strong', {}, val), sub ? h('span', {}, sub) : null);
}
function bloco(tit, link, conteudo) {
  return h('section', { class: 'bloco' }, h('header', {}, h('h2', {}, tit), h('a', { href: link }, 'Abrir ›')), conteudo);
}
