// Caixa: entradas, saídas e despesas por mês
import { sb, q, clientesLista } from '../supa.js';
import { abreForm } from '../crud.js';
import { h, limpa, moeda, dataBR, carregando, erroEm, hojeISO } from '../ui.js';

const CAT_ENTRADA = ['Mensalidade', 'Projeto', 'Implantação', 'Consultoria', 'Outra entrada'];
const CAT_SAIDA = ['Ferramentas e assinaturas', 'Anúncios', 'Hospedagem e domínios', 'Impostos', 'Pró-labore', 'Freelancer', 'Equipamentos', 'Transporte', 'Alimentação', 'Outra despesa'];

export const CFG_CAIXA = {
  tabela: 'crm_caixa', singular: 'lançamento', tituloCampo: 'descricao',
  campos: [
    { k: 'tipo', rot: 'Tipo', tipo: 'sel', vazio: false, opcoes: [{ v: 'entrada', r: 'Entrada' }, { v: 'saida', r: 'Saída / despesa' }] },
    { k: 'valor', rot: 'Valor (R$)', tipo: 'moeda', obrig: true, min: 0 },
    { k: 'descricao', rot: 'Descrição', obrig: true, largo: true },
    { k: 'categoria', rot: 'Categoria', tipo: 'sel', opcoes: [...CAT_ENTRADA, ...CAT_SAIDA] },
    { k: 'data', rot: 'Data', tipo: 'data', obrig: true },
    { k: 'forma', rot: 'Forma', tipo: 'sel', opcoes: ['Pix', 'Boleto', 'Cartão', 'Dinheiro', 'Transferência'] },
    { k: 'pago', rot: 'Já pago / recebido', tipo: 'bool' },
    { k: 'cliente_id', rot: 'Cliente', tipo: 'cliente' },
  ],
};

export async function render(el) {
  let mes = sessionStorage.getItem('caixaMes') || hojeISO().slice(0, 7);
  const selMes = h('input', { type: 'month', value: mes, 'aria-label': 'Mês', onchange: e => { mes = e.target.value; sessionStorage.setItem('caixaMes', mes); carrega(); } });
  const cards = h('div', { class: 'kpis' });
  const cats = h('div', { class: 'cats' });
  const lista = h('div', { class: 'tabela-box' });
  el.append(h('div', { class: 'ferramentas' }, selMes, h('span', { class: 'esp' }),
    h('button', { class: 'btn sec', type: 'button', onclick: () => novo('saida') }, '− Saída / despesa'),
    h('button', { class: 'btn pri', type: 'button', onclick: () => novo('entrada') }, '+ Entrada')),
    cards, cats, lista);

  async function novo(tipo) { if (await abreForm(CFG_CAIXA, null, { tipo, data: hojeISO(), pago: true })) carrega(); }

  async function carrega() {
    carregando(lista);
    try {
      const [a, m] = mes.split('-').map(Number);
      const ini = `${mes}-01`, fim = new Date(a, m, 0).toLocaleDateString('sv-SE');
      const itens = await q(sb.from('crm_caixa').select('*').gte('data', ini).lte('data', fim).order('data', { ascending: false }).order('criado_em', { ascending: false }));
      const cl = Object.fromEntries((await clientesLista()).map(c => [c.id, c.nome]));
      const soma = (f) => itens.filter(f).reduce((s, i) => s + Number(i.valor), 0);
      const ent = soma(i => i.tipo === 'entrada' && i.pago), sai = soma(i => i.tipo === 'saida' && i.pago);
      const aRec = soma(i => i.tipo === 'entrada' && !i.pago), aPag = soma(i => i.tipo === 'saida' && !i.pago);
      limpa(cards).append(
        kpi('Entradas recebidas', moeda(ent), 'pos'), kpi('Saídas pagas', moeda(sai), 'neg'),
        kpi('Saldo do mês', moeda(ent - sai), ent - sai >= 0 ? 'pos' : 'neg'),
        kpi('A receber / a pagar', `${moeda(aRec)} / ${moeda(aPag)}`, ''));
      const porCat = {};
      itens.filter(i => i.tipo === 'saida').forEach(i => { porCat[i.categoria || 'Sem categoria'] = (porCat[i.categoria || 'Sem categoria'] || 0) + Number(i.valor); });
      const tot = Object.values(porCat).reduce((a, b) => a + b, 0) || 1;
      limpa(cats);
      if (Object.keys(porCat).length) cats.append(h('h3', {}, 'Despesas por categoria'),
        ...Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => h('div', { class: 'cat' },
          h('span', {}, c), h('div', { class: 'barra-prog' }, h('i', { style: { width: (v / tot * 100) + '%' } })), h('b', {}, moeda(v)))));
      limpa(lista);
      if (!itens.length) { lista.append(h('p', { class: 'vazio' }, 'Nenhum lançamento neste mês.')); return; }
      lista.append(h('table', { class: 'tabela' },
        h('thead', {}, h('tr', {}, ['Data', 'Descrição', 'Categoria', 'Cliente', 'Situação', 'Valor'].map((t, i) => h('th', { class: i === 5 ? 'num' : '' }, t)))),
        h('tbody', {}, itens.map(i => h('tr', { tabindex: 0, onclick: async () => { if (await abreForm(CFG_CAIXA, i)) carrega(); } },
          h('td', { 'data-rot': 'Data' }, dataBR(i.data)),
          h('td', { 'data-rot': 'Descrição' }, i.descricao),
          h('td', { 'data-rot': 'Categoria' }, i.categoria || '—'),
          h('td', { 'data-rot': 'Cliente' }, cl[i.cliente_id] || '—'),
          h('td', { 'data-rot': 'Situação' }, i.pago ? (i.tipo === 'entrada' ? 'Recebido' : 'Pago') : (i.tipo === 'entrada' ? 'A receber' : 'A pagar')),
          h('td', { 'data-rot': 'Valor', class: 'num ' + (i.tipo === 'entrada' ? 'pos' : 'neg') }, (i.tipo === 'entrada' ? '+ ' : '− ') + moeda(i.valor)))))));
    } catch (e) { erroEm(lista, e); }
  }
  await carrega();
}

function kpi(rot, val, cls) { return h('div', { class: 'kpi ' + cls }, h('small', {}, rot), h('strong', {}, val)); }
