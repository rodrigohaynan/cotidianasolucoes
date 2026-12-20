// Motor genérico de cadastro: lista com busca e filtros + formulário em janela
import { sb, q, equipe, nomeDe, corDe, clientesLista, limpaCacheClientes } from './supa.js';
import { h, limpa, modal, confirma, toast, moeda, dataBR, dataHoraBR, paraLocal, etiqueta, carregando, erroEm } from './ui.js';

export const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

function valorExibido(c, v, linha) {
  if (v == null || v === '') return '—';
  switch (c.tipo) {
    case 'moeda': return moeda(v);
    case 'data': return dataBR(v);
    case 'datahora': return dataHoraBR(v);
    case 'bool': return v ? 'Sim' : 'Não';
    case 'equipe': return etiqueta(nomeDe(v), corDe(v));
    case 'sel': { const o = (c.opcoes || []).find(o => (o.v ?? o) === v); return c.cores ? etiqueta(o?.r ?? v, c.cores[v]) : (o?.r ?? v); }
    case 'cliente': return linha._cliente || '—';
    case 'url': return h('a', { href: /^https?:/.test(v) ? v : 'https://' + v, target: '_blank', rel: 'noopener noreferrer' }, String(v).replace(/^https?:\/\//, '').slice(0, 40));
    default: return String(v);
  }
}

async function campoForm(c, v) {
  const nome = c.k;
  let el;
  switch (c.tipo) {
    case 'area': el = h('textarea', { name: nome, rows: c.linhas || 4 }); el.value = v ?? ''; break;
    case 'numero': case 'moeda': el = h('input', { name: nome, type: 'number', step: c.tipo === 'moeda' ? '0.01' : (c.passo || 'any'), min: c.min }); el.value = v ?? ''; break;
    case 'data': el = h('input', { name: nome, type: 'date' }); el.value = v ?? ''; break;
    case 'datahora': el = h('input', { name: nome, type: 'datetime-local' }); el.value = paraLocal(v); break;
    case 'bool': el = h('input', { name: nome, type: 'checkbox' }); el.checked = !!v; break;
    case 'sel': el = h('select', { name: nome }, c.vazio !== false ? h('option', { value: '' }, '—') : null,
      (c.opcoes || []).map(o => h('option', { value: o.v ?? o }, o.r ?? o))); el.value = v ?? (c.padrao ?? ''); break;
    case 'uf': el = h('select', { name: nome }, h('option', { value: '' }, '—'), UFS.map(u => h('option', { value: u }, u))); el.value = v ?? (c.padrao ?? ''); break;
    case 'equipe': { const eq = await equipe(); el = h('select', { name: nome }, h('option', { value: '' }, '—'), eq.map(p => h('option', { value: p.email }, p.nome))); el.value = v ?? (c.padrao ?? ''); break; }
    case 'cliente': { const cl = await clientesLista(); el = h('select', { name: nome }, h('option', { value: '' }, '—'), cl.map(p => h('option', { value: p.id }, p.nome + (p.empresa ? ' · ' + p.empresa : '')))); el.value = v ?? ''; break; }
    default: el = h('input', { name: nome, type: c.tipo === 'email' ? 'email' : c.tipo === 'tel' ? 'tel' : 'text', inputmode: c.tipo === 'tel' ? 'tel' : null }); el.value = v ?? '';
  }
  if (c.obrig) el.required = true;
  if (c.dica) el.placeholder = c.dica;
  const lab = h('label', { class: (c.tipo === 'area' || c.largo) ? 'cheio' : c.tipo === 'bool' ? 'check' : '' }, c.tipo === 'bool' ? [el, c.rot] : [c.rot + (c.obrig ? ' *' : ''), el]);
  return lab;
}

function lerForm(form, campos) {
  const reg = {};
  for (const c of campos) {
    if (c.soLeitura) continue;
    const el = form.elements[c.k];
    if (!el) continue;
    let v = c.tipo === 'bool' ? el.checked : el.value.trim();
    if (c.tipo !== 'bool' && v === '') v = null;
    else if (['numero', 'moeda'].includes(c.tipo) && v != null) v = Number(v);
    else if (c.tipo === 'datahora' && v) v = new Date(v).toISOString();
    reg[c.k] = v;
  }
  return reg;
}

// Abre formulário para criar/editar. Retorna promessa resolvida com o registro salvo (ou null)
export async function abreForm(cfg, registro = null, padroes = {}) {
  const base = { ...padroes, ...(registro || {}) };
  const campos = await Promise.all(cfg.campos.filter(c => !c.soLeitura).map(c => campoForm(c, base[c.k])));
  const msg = h('p', { class: 'msg', role: 'alert' });
  return new Promise(res => {
    const form = h('form', {
      class: 'form', onsubmit: async e => {
        e.preventDefault();
        const dados = lerForm(form, cfg.campos);
        try {
          let salvo;
          if (registro?.id) salvo = await q(sb.from(cfg.tabela).update(dados).eq('id', registro.id).select().single());
          else salvo = await q(sb.from(cfg.tabela).insert(dados).select().single());
          if (cfg.tabela === 'crm_clientes') limpaCacheClientes();
          toast('Salvo.'); m.fecha(); res(salvo);
        } catch (err) { msg.textContent = err.message; }
      }
    },
      h('div', { class: 'grade-form' }, campos),
      msg,
      h('div', { class: 'linha-btns' },
        registro?.id ? h('button', {
          class: 'btn perigo', type: 'button', onclick: async () => {
            if (!await confirma(`Apagar "${registro[cfg.tituloCampo || 'nome'] || 'registro'}"? Não dá para desfazer.`)) return;
            try { await q(sb.from(cfg.tabela).delete().eq('id', registro.id)); toast('Apagado.'); m.fecha(); res({ apagado: true }); }
            catch (err) { msg.textContent = err.message; }
          }
        }, 'Apagar') : null,
        h('span', { class: 'esp' }),
        h('button', { class: 'btn sec', type: 'button', onclick: () => { m.fecha(); res(null); } }, 'Cancelar'),
        h('button', { class: 'btn pri', type: 'submit' }, 'Salvar')));
    const m = modal((registro?.id ? 'Editar ' : 'Novo ') + cfg.singular, form, { largo: true });
  });
}

// Tela de lista completa
export async function telaLista(el, cfg) {
  const estado = { busca: '', filtros: {} };
  const busca = h('input', { type: 'search', placeholder: 'Buscar…', 'aria-label': 'Buscar', oninput: e => { estado.busca = e.target.value.toLowerCase(); desenha(); } });
  const filtros = await Promise.all((cfg.filtros || []).map(async f => {
    const c = cfg.campos.find(c => c.k === f);
    let ops = c.opcoes || [];
    if (c.tipo === 'equipe') ops = (await equipe()).map(p => ({ v: p.email, r: p.nome }));
    return h('select', { 'aria-label': c.rot, onchange: e => { estado.filtros[f] = e.target.value; desenha(); } },
      h('option', { value: '' }, c.rot + ': todos'), ops.map(o => h('option', { value: o.v ?? o }, o.r ?? o)));
  }));
  const resumo = h('div', { class: 'resumo' });
  const lista = h('div', { class: 'tabela-box' });
  el.append(
    h('div', { class: 'ferramentas' }, busca, filtros, h('span', { class: 'esp' }),
      cfg.acoesExtras ? cfg.acoesExtras() : null,
      h('button', { class: 'btn pri', type: 'button', onclick: async () => { if (await abreForm(cfg, null, cfg.padroes ? cfg.padroes() : {})) carrega(); } }, '+ ' + cfg.singular)),
    resumo, lista);

  let linhas = [];
  async function carrega() {
    carregando(lista);
    try {
      await equipe();
      let sel = sb.from(cfg.tabela).select(cfg.select || '*');
      for (const [k, asc] of (cfg.ordem || [['criado_em', false]])) sel = sel.order(k, { ascending: asc, nullsFirst: false });
      linhas = await q(sel.limit(2000));
      if (cfg.campos.some(c => c.tipo === 'cliente')) {
        const cl = await clientesLista();
        const mapa = Object.fromEntries(cl.map(c => [c.id, c.nome]));
        linhas.forEach(l => { l._cliente = mapa[l.cliente_id]; });
      }
      desenha();
    } catch (e) { erroEm(lista, e); }
  }

  function desenha() {
    const vis = linhas.filter(l => {
      for (const [k, v] of Object.entries(estado.filtros)) if (v && String(l[k]) !== v) return false;
      if (!estado.busca) return true;
      return (cfg.busca || cfg.campos.map(c => c.k)).some(k => String(l[k] ?? '').toLowerCase().includes(estado.busca)) || String(l._cliente || '').toLowerCase().includes(estado.busca);
    });
    limpa(resumo);
    if (cfg.resumo) resumo.append(cfg.resumo(vis));
    limpa(lista);
    if (!vis.length) { lista.append(h('p', { class: 'vazio' }, linhas.length ? 'Nada encontrado com esse filtro.' : `Nenhum registro ainda. Clique em "+ ${cfg.singular}".`)); return; }
    const cols = cfg.campos.filter(c => c.lista);
    lista.append(h('table', { class: 'tabela' },
      h('thead', {}, h('tr', {}, cols.map(c => h('th', { class: c.tipo === 'moeda' ? 'num' : '' }, c.rot)), cfg.acaoLinha ? h('th', {}, '') : null)),
      h('tbody', {}, vis.map(l => h('tr', { tabindex: 0, onclick: async e => { if (e.target.closest('a,button')) return; if (await abreForm(cfg, l)) carrega(); }, onkeydown: async e => { if (e.key === 'Enter' && await abreForm(cfg, l)) carrega(); } },
        cols.map(c => h('td', { 'data-rot': c.rot, class: c.tipo === 'moeda' ? 'num' : '' }, valorExibido(c, l[c.k], l))),
        cfg.acaoLinha ? h('td', { class: 'acoes' }, cfg.acaoLinha(l, carrega)) : null)))));
  }
  await carrega();
  return { recarrega: carrega };
}
