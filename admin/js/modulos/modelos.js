// Modelos de contrato com {{campos}} e geração do contrato preenchido
import { sb, q } from '../supa.js';
import { abreForm } from '../crud.js';
import { h, limpa, copia, carregando, erroEm, modal, moeda, dataBR, hojeISO } from '../ui.js';

const CFG = {
  tabela: 'crm_modelos_contrato', singular: 'modelo', tituloCampo: 'nome',
  campos: [
    { k: 'nome', rot: 'Nome do modelo', obrig: true },
    { k: 'categoria', rot: 'Categoria', tipo: 'sel', opcoes: ['Site', 'Sistema', 'Aplicativo', 'Gestão de redes sociais', 'Tráfego pago', 'Manutenção', 'Outro'] },
    { k: 'corpo', rot: 'Texto do contrato. Campos: {{cliente_nome}}, {{cliente_documento}}, {{cliente_endereco}}, {{servico}}, {{valor_total}}, {{mensalidade}}, {{prazo}}, {{data}}, {{cidade}} e outros que você criar', tipo: 'area', linhas: 16, obrig: true },
  ],
};

const MODELO_BASE = `CONTRATO DE PRESTAÇÃO DE SERVIÇOS

CONTRATANTE: {{cliente_nome}}, inscrito(a) no CPF/CNPJ {{cliente_documento}}, com endereço em {{cliente_endereco}}.

CONTRATADA: COTIDIANA SOLUÇÕES, com contato pelo e-mail cotidianasolucoes@gmail.com e WhatsApp (67) 99878-2528.

1. OBJETO
A CONTRATADA prestará à CONTRATANTE o serviço de {{servico}}, conforme proposta aprovada.

2. PRAZO
O serviço será entregue em até {{prazo}}, contados a partir da assinatura e do envio dos materiais pela CONTRATANTE.

3. VALOR E PAGAMENTO
Valor total de {{valor_total}}{{mensalidade_texto}}. Pagamento conforme combinado entre as partes.

4. OBRIGAÇÕES
A CONTRATANTE fornecerá as informações, acessos e materiais necessários. A CONTRATADA executará o serviço com qualidade e sigilo, tratando dados pessoais conforme a LGPD (Lei 13.709/2018).

5. RESCISÃO
Qualquer parte pode rescindir com aviso prévio de 30 dias, pagando-se os serviços já prestados.

6. FORO
Fica eleito o foro da comarca de {{cidade}} para dirimir dúvidas deste contrato.

{{cidade}}, {{data}}.

_______________________________          _______________________________
CONTRATANTE                                         COTIDIANA SOLUÇÕES`;

export async function render(el) {
  const grade = h('div', { class: 'cartoes' });
  el.append(h('div', { class: 'ferramentas' }, h('p', { class: 'dica' }, 'Modelos são revisados pela equipe. Para contratos de valor alto, peça revisão jurídica.'), h('span', { class: 'esp' }),
    h('button', { class: 'btn pri', type: 'button', onclick: async () => { if (await abreForm(CFG)) carrega(); } }, '+ modelo')), grade);

  async function carrega() {
    carregando(grade);
    try {
      let itens = await q(sb.from('crm_modelos_contrato').select('*').order('nome'));
      if (!itens.length) { await q(sb.from('crm_modelos_contrato').insert({ nome: 'Prestação de serviços (padrão)', categoria: 'Outro', corpo: MODELO_BASE })); itens = await q(sb.from('crm_modelos_contrato').select('*').order('nome')); }
      limpa(grade).append(...itens.map(m => h('article', { class: 'cartao' },
        h('header', {}, h('h3', {}, m.nome), h('small', {}, m.categoria || '')),
        h('p', { class: 'texto-msg curto' }, m.corpo.slice(0, 220) + '…'),
        h('div', { class: 'linha-btns' },
          h('button', { class: 'btn mini sec', type: 'button', onclick: async () => { if (await abreForm(CFG, m)) carrega(); } }, 'Editar'),
          h('button', { class: 'btn mini pri', type: 'button', onclick: () => gerar(m) }, 'Gerar contrato')))));
    } catch (e) { erroEm(grade, e); }
  }

  async function gerar(m) {
    const clientes = await q(sb.from('crm_clientes').select('*').order('nome'));
    const campos = [...new Set([...m.corpo.matchAll(/\{\{(\w+)\}\}/g)].map(x => x[1]))];
    const sel = h('select', {}, h('option', { value: '' }, '— escolher —'), clientes.map(c => h('option', { value: c.id }, c.nome + (c.empresa ? ' · ' + c.empresa : ''))));
    const inputs = Object.fromEntries(campos.map(k => [k, h('input', { name: k })]));
    const padrao = { data: new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }), cidade: 'Campo Grande/MS', prazo: '30 dias', mensalidade_texto: '' };
    for (const [k, v] of Object.entries(padrao)) if (inputs[k]) inputs[k].value = v;
    sel.onchange = () => {
      const c = clientes.find(x => x.id === sel.value); if (!c) return;
      const mapa = { cliente_nome: c.empresa ? `${c.empresa} (${c.nome})` : c.nome, cliente_endereco: [c.bairro, c.cidade, c.uf].filter(Boolean).join(', '), valor_total: c.valor_estimado ? moeda(c.valor_estimado) : '' };
      for (const [k, v] of Object.entries(mapa)) if (inputs[k] && v) inputs[k].value = v;
    };
    const saida = h('textarea', { rows: 14, class: 'contrato' });
    const montar = () => { saida.value = m.corpo.replace(/\{\{(\w+)\}\}/g, (x, k) => inputs[k]?.value || `[${k}]`); };
    Object.values(inputs).forEach(i => i.addEventListener('input', montar)); sel.addEventListener('change', montar); montar();
    modal('Gerar: ' + m.nome, h('div', { class: 'form' },
      h('label', {}, 'Cliente (preenche o que já temos)', sel),
      h('div', { class: 'grade-form' }, campos.map(k => h('label', {}, k.replace(/_/g, ' '), inputs[k]))),
      h('label', { class: 'cheio' }, 'Contrato pronto (pode editar)', saida),
      h('div', { class: 'linha-btns' }, h('span', { class: 'esp' }),
        h('button', { class: 'btn sec', type: 'button', onclick: () => copia(saida.value, 'Contrato copiado.') }, 'Copiar'),
        h('button', { class: 'btn pri', type: 'button', onclick: () => imprimir(m.nome, saida.value) }, 'Imprimir / salvar PDF'))), { largo: true });
  }
  await carrega();
}

function imprimir(titulo, texto) {
  const w = window.open('', '_blank');
  if (!w) return;
  const d = w.document;
  d.title = titulo;
  const st = d.createElement('style');
  st.textContent = 'body{font:12pt/1.6 Georgia,serif;max-width:720px;margin:40px auto;padding:0 20px;white-space:pre-wrap;color:#111}';
  d.head.append(st);
  d.body.textContent = texto;
  setTimeout(() => w.print(), 300);
}
