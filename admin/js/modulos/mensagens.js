// Mensagens prontas: copiar ou abrir no WhatsApp, com {nome} e {empresa} trocados
import { sb, q } from '../supa.js';
import { abreForm } from '../crud.js';
import { h, limpa, copia, waLink, carregando, erroEm, modal } from '../ui.js';

const CFG = {
  tabela: 'crm_mensagens', singular: 'mensagem', tituloCampo: 'titulo',
  campos: [
    { k: 'titulo', rot: 'Título', obrig: true },
    { k: 'canal', rot: 'Canal', tipo: 'sel', vazio: false, padrao: 'whatsapp', opcoes: [{ v: 'whatsapp', r: 'WhatsApp' }, { v: 'email', r: 'E-mail' }, { v: 'instagram', r: 'Instagram' }, { v: 'outro', r: 'Outro' }] },
    { k: 'categoria', rot: 'Categoria', tipo: 'sel', opcoes: ['Primeiro contato', 'Follow-up', 'Proposta', 'Cobrança', 'Boas-vindas', 'Pós-venda', 'Outro'] },
    { k: 'texto', rot: 'Texto (use {nome}, {empresa}, {segmento}, {cidade}, {meu_nome})', tipo: 'area', linhas: 8, obrig: true },
  ],
};

const EXEMPLOS = [
  { titulo: 'Primeiro contato', categoria: 'Primeiro contato', canal: 'whatsapp', texto: 'Olá, {nome}! Tudo bem? Sou {meu_nome}, da Cotidiana Soluções. Vi o trabalho da {empresa} aqui em {cidade} e acredito que um sistema ou site sob medida pode ajudar no dia a dia de vocês. Posso te mostrar em 10 minutos alguns projetos que fizemos?' },
  { titulo: 'Follow-up da proposta', categoria: 'Follow-up', canal: 'whatsapp', texto: 'Oi, {nome}! Passando para saber se conseguiu ver a proposta que enviei. Fico à disposição para ajustar o que for preciso.' },
  { titulo: 'Boas-vindas ao cliente', categoria: 'Boas-vindas', canal: 'whatsapp', texto: 'Seja bem-vindo(a), {nome}! É um prazer ter a {empresa} com a gente. Nos próximos dias vamos alinhar os detalhes do projeto. Qualquer dúvida, é só chamar aqui.' },
];

export function preenche(texto, cli = {}, eu = {}) {
  return texto.replace(/\{(\w+)\}/g, (m, k) => ({ nome: cli.nome, empresa: cli.empresa || cli.nome, segmento: cli.segmento, cidade: cli.cidade, meu_nome: eu.nome?.split(' ')[0] })[k] || m);
}

export async function render(el, ctx) {
  const busca = h('input', { type: 'search', placeholder: 'Buscar mensagem…', oninput: () => desenha() });
  const grade = h('div', { class: 'cartoes' });
  el.append(h('div', { class: 'ferramentas' }, busca, h('span', { class: 'esp' }),
    h('button', { class: 'btn pri', type: 'button', onclick: async () => { if (await abreForm(CFG)) carrega(); } }, '+ mensagem')), grade);
  let itens = [];
  async function carrega() {
    carregando(grade);
    try {
      itens = await q(sb.from('crm_mensagens').select('*').order('categoria').order('titulo'));
      if (!itens.length) { await q(sb.from('crm_mensagens').insert(EXEMPLOS)); itens = await q(sb.from('crm_mensagens').select('*').order('categoria').order('titulo')); }
      desenha();
    } catch (e) { erroEm(grade, e); }
  }
  function desenha() {
    const t = busca.value.toLowerCase();
    limpa(grade).append(...itens.filter(i => !t || (i.titulo + i.texto + (i.categoria || '')).toLowerCase().includes(t)).map(i =>
      h('article', { class: 'cartao' },
        h('header', {}, h('h3', {}, i.titulo), h('small', {}, [i.categoria, i.canal].filter(Boolean).join(' · '))),
        h('p', { class: 'texto-msg' }, i.texto),
        h('div', { class: 'linha-btns' },
          h('button', { class: 'btn mini sec', type: 'button', onclick: async () => { if (await abreForm(CFG, i)) carrega(); } }, 'Editar'),
          h('button', { class: 'btn mini sec', type: 'button', onclick: () => copia(preenche(i.texto, {}, ctx.membro)) }, 'Copiar'),
          h('button', { class: 'btn mini wa', type: 'button', onclick: () => enviarPara(i) }, 'Enviar para cliente')))));
  }
  async function enviarPara(msg) {
    const clientes = await q(sb.from('crm_clientes').select('id,nome,empresa,segmento,cidade,telefone').not('telefone', 'is', null).order('nome'));
    const sel = h('select', {}, clientes.map(c => h('option', { value: c.id }, c.nome + (c.empresa ? ' · ' + c.empresa : ''))));
    const prev = h('textarea', { rows: 7 });
    const atualiza = () => { const c = clientes.find(x => x.id === sel.value); prev.value = c ? preenche(msg.texto, c, ctx.membro) : msg.texto; };
    sel.onchange = atualiza; atualiza();
    const m = modal('Enviar: ' + msg.titulo, h('div', { class: 'form' },
      clientes.length ? h('label', {}, 'Cliente', sel) : h('p', { class: 'vazio' }, 'Nenhum cliente com telefone cadastrado.'),
      h('label', {}, 'Texto (pode ajustar antes de enviar)', prev),
      h('div', { class: 'linha-btns' }, h('span', { class: 'esp' }),
        h('button', { class: 'btn sec', type: 'button', onclick: () => copia(prev.value) }, 'Copiar'),
        h('button', { class: 'btn wa', type: 'button', onclick: () => { const c = clientes.find(x => x.id === sel.value); const w = c && waLink(c.telefone, prev.value); if (w) window.open(w, '_blank', 'noopener'); m.fecha(); } }, 'Abrir no WhatsApp'))));
  }
  await carrega();
}
