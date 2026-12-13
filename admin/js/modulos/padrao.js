// Posts padrão: modelos prontos com a marca do cliente. "Usar" leva o modelo preenchido para o editor de Notícias e posts.
import { sb, q } from '../supa.js';
import { h, limpa, modal, carregando, erroEm } from '../ui.js';
import { carregaFontes } from '../fontes-arte.js';
import { desenhaNoticia } from '../noticias/arte.js';
import { MODELOS_POST, CATEGORIAS, proximaData, diasAte, preenche } from '../noticias/modelos.js';
import { MARCAS_INICIAIS } from './pesar.js';

const T_MARCAS = 'crm_artes_marcas';
const fmtData = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const faltam = n => n === 0 ? 'é hoje' : n === 1 ? 'amanhã' : `faltam ${n} dias`;

function carregaImg(src) { return new Promise((ok, falha) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; }); }

export async function render(el) {
  carregaFontes();
  let marcas = [];
  const st = { cat: '', busca: '' };
  const selMarca = h('select', { 'aria-label': 'Cliente', onchange: () => { sessionStorage.setItem('midia-marca', selMarca.value); pinta(); } });
  const busca = h('input', { type: 'search', placeholder: 'Buscar modelo…', 'aria-label': 'Buscar modelo', oninput: () => { st.busca = busca.value.toLowerCase(); pintaGrade(); } });
  const chips = h('div', { class: 'msg-abas' }, [{ v: '', r: 'Todos' }, ...CATEGORIAS].map(c => h('button', { type: 'button', class: 'msg-aba' + (c.v === '' ? ' on' : ''), 'data-c': c.v,
    onclick: () => { st.cat = c.v; chips.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.c === c.v)); pintaGrade(); } }, c.r)));
  const proximas = h('div', { class: 'pp-proximas' });
  const grade = h('div', { class: 'pp-grade' });

  el.append(
    h('p', { class: 'dica ps-intro' }, 'Modelos prontos com a marca do cliente. Escolha um, preencha o que faltar (data, local...) e ele abre no editor de posts com a imagem e a legenda prontas.'),
    h('div', { class: 'cartao' },
      h('div', { class: 'ps-linha' }, h('label', { class: 'ps-marca' }, 'Cliente', selMarca), h('a', { class: 'btn sec', href: '#/midia/pesar' }, 'Marcas'))),
    h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Próximas datas')), proximas,
    h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Todos os modelos')),
    h('div', { class: 'ferramentas' }, busca), chips, grade);

  const marcaAtual = () => marcas.find(m => m.id === selMarca.value) || marcas[0] || {};

  // miniaturas com a marca do cliente (desenhadas uma vez por marca)
  const minis = new Map();
  let logo = null, logoDe = '';
  async function mini(m) {
    const mc = marcaAtual(), chave = mc.id + '|' + m.id;
    if (minis.has(chave)) return minis.get(chave);
    await carregaFontes();
    if (logoDe !== mc.id) { logoDe = mc.id; logo = mc.logo ? await carregaImg(mc.logo).catch(() => null) : null; }
    const cv = desenhaNoticia({ canvas: document.createElement('canvas'), formato: 'feed', modelo: 'texto', titulo: preenche(m.titulo, mc), chapeu: m.chapeu, subtitulo: '', marca: mc, logo });
    const c = document.createElement('canvas'); c.width = 270; c.height = 338; c.getContext('2d').drawImage(cv, 0, 0, 270, 338);
    const url = c.toDataURL('image/jpeg', 0.75); minis.set(chave, url); return url;
  }
  function cartao(m, extra) {
    const img = h('img', { alt: '', width: 270, height: 338, loading: 'lazy' });
    mini(m).then(u => { img.src = u; });
    const cat = CATEGORIAS.find(c => c.v === m.cat);
    return h('article', { class: 'cartao pp-item' }, img,
      h('header', {}, h('h3', {}, m.nome), h('small', {}, extra || cat?.r || '')),
      h('button', { class: 'btn mini pri', type: 'button', onclick: () => usar(m) }, 'Usar modelo'));
  }
  function pintaProximas() {
    const lista = MODELOS_POST.filter(m => m.quando).map(m => ({ m, d: proximaData(m) })).map(x => ({ ...x, n: diasAte(x.d) }))
      .filter(x => x.n <= 45).sort((a, b) => a.n - b.n);
    limpa(proximas).append(lista.length ? h('div', { class: 'pp-grade' }, lista.map(x => cartao(x.m, `${fmtData(x.d)} · ${faltam(x.n)}`)))
      : h('p', { class: 'vazio' }, 'Nenhuma data comemorativa nos próximos 45 dias.'));
  }
  function pintaGrade() {
    const vis = MODELOS_POST.filter(m => (!st.cat || m.cat === st.cat) && (!st.busca || (m.nome + ' ' + m.titulo).toLowerCase().includes(st.busca)));
    limpa(grade).append(...(vis.length ? vis.map(m => cartao(m, m.quando ? `${fmtData(proximaData(m))} · ${CATEGORIAS.find(c => c.v === m.cat).r}` : null)) : [h('p', { class: 'vazio' }, 'Nenhum modelo encontrado.')]));
  }
  function pinta() { pintaProximas(); pintaGrade(); }

  function usar(m) {
    const mc = marcaAtual();
    const vai = (valores = {}) => {
      sessionStorage.setItem('midia-marca', mc.id || '');
      sessionStorage.setItem('midia-preenche', JSON.stringify({ titulo: preenche(m.titulo, mc, valores), texto: preenche(m.texto, mc, valores), tags: m.tags, chapeu: m.chapeu, modelo_post: m.id, modelo: 'texto' }));
      location.hash = '#/midia/noticias';
    };
    if (!m.campos?.length) return vai();
    const ins = m.campos.map(c => h('input', { type: 'text', name: c, required: true, placeholder: c === 'data' ? 'Ex.: sexta, 20/12' : c === 'hora' ? 'Ex.: 19h' : '' }));
    const form = h('form', { class: 'form', onsubmit: e => { e.preventDefault(); const v = {}; ins.forEach(i => { v[i.name] = i.value; }); jan.fecha(); vai(v); } },
      h('p', { class: 'dica' }, 'Preencha para completar o texto. Depois dá para ajustar tudo no editor.'),
      h('div', { class: 'grade-form' }, m.campos.map((c, i) => h('label', {}, c[0].toUpperCase() + c.slice(1), ins[i]))),
      h('div', { class: 'linha-btns' }, h('span', { class: 'esp' }), h('button', { class: 'btn pri', type: 'submit' }, 'Criar post')));
    const jan = modal(m.nome, form);
  }

  carregando(grade);
  try {
    marcas = await q(sb.from(T_MARCAS).select('*').order('nome'));
    if (!marcas.length) { await q(sb.from(T_MARCAS).insert(MARCAS_INICIAIS)); marcas = await q(sb.from(T_MARCAS).select('*').order('nome')); }
    selMarca.append(...marcas.map(m => h('option', { value: m.id }, m.nome)));
    const salva = sessionStorage.getItem('midia-marca');
    if (marcas.some(m => m.id === salva)) selMarca.value = salva;
    pinta();
  } catch (e) { erroEm(el, e); }
}
