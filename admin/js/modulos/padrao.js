// Posts padrão: modelos prontos com a marca do cliente. "Usar" leva o modelo preenchido para o editor de Notícias e posts.
import { h, limpa, modal, carregando, erroEm } from '../ui.js';
import { carregaFontes } from '../fontes-arte.js';
import { desenhaNoticia } from '../noticias/arte.js';
import { MODELOS_POST, CATEGORIAS, proximaData, diasAte, preenche, EXEMPLOS } from '../noticias/modelos.js';
import { carregaMarcas, eAspra } from '../noticias/marcas.js';

// Exemplos nos campos que o modelo pede
const DICAS = { data: 'Ex.: sexta, 20/12', hora: 'Ex.: 19h', 'contra o quê': 'Ex.: às declarações do secretário sobre a categoria', 'o que aconteceu': 'Ex.: Na última sexta (19/12), ...',
  'a quem': 'Ex.: aos familiares do soldado Fulano', motivo: 'Ex.: pelo apoio na campanha do agasalho', 'quem foi': 'Ex.: ex-presidente da associação',
  'tema do vídeo': 'Ex.: Seus direitos na reserva', dias: 'Ex.: 5', pergunta: 'Ex.: Qual convênio você quer ver aqui?' };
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
    h('p', { class: 'dica ps-intro' }, 'Modelos prontos no padrão de cada cliente. Escolha um, preencha o que faltar (data, local, parceiro...) e ele abre no editor com a imagem e a legenda prontas. Clientes com padrão próprio (como a ASPRA-MS) têm modelos exclusivos, que aparecem primeiro.'),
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
    const a = m.arte || {}, ex = v => preenche(v, mc, EXEMPLOS).replace(/\[[^\]]*\]/g, '').trim();
    const story = m.formato === 'story';
    const cv = desenhaNoticia({ canvas: document.createElement('canvas'), formato: story ? 'story' : 'feed', modelo: a.modelo || 'marca', titulo: ex(a.titulo || m.titulo), chapeu: ex(m.chapeu), destaque: ex(a.destaque || ''), botao: ex(a.botao || ''), subtitulo: '',
      corpo: ex(m.texto).replace(/\n\nASPRA somos todos nós\.$/, ''), assinatura: 'Diretoria da ' + (mc.sigla || mc.nome || 'entidade'), local_data: new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }), marca: mc, logo });
    const c = document.createElement('canvas'); c.width = 270; c.height = story ? 480 : 338; c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.75); minis.set(chave, url); return url;
  }
  function cartao(m, extra) {
    const img = h('img', { alt: '', width: 270, height: m.formato === 'story' ? 480 : 338, loading: 'lazy', class: m.formato === 'story' ? 'story' : '' });
    mini(m).then(u => { img.src = u; });
    const cat = CATEGORIAS.find(c => c.v === m.cat);
    return h('article', { class: 'cartao pp-item' + (m.marcas ? ' exclusivo' : '') }, img,
      m.marcas ? h('span', { class: 'pp-selo' }, 'Padrão ' + (marcaAtual().sigla || marcaAtual().nome)) : null,
      h('header', {}, h('h3', {}, m.nome), h('small', {}, extra || (m.formato === 'story' ? 'Story / Reels 9:16' : cat?.r) || '')),
      h('button', { class: 'btn mini pri', type: 'button', onclick: () => usar(m) }, 'Usar modelo'));
  }
  const doCliente = () => MODELOS_POST.filter(m => !m.marcas || (m.marcas === 'aspra' && eAspra(marcaAtual())))
    .sort((a, b) => (b.marcas ? 1 : 0) - (a.marcas ? 1 : 0));
  function pintaChips() {
    const tem = new Set(doCliente().map(m => m.cat));
    chips.querySelectorAll('button').forEach(b => { b.hidden = !!b.dataset.c && !tem.has(b.dataset.c); });
    if (st.cat && !tem.has(st.cat)) { st.cat = ''; chips.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.c === '')); }
  }
  function pintaProximas() {
    const lista = doCliente().filter(m => m.quando).map(m => ({ m, d: proximaData(m) })).map(x => ({ ...x, n: diasAte(x.d) }))
      .filter(x => x.n <= 45).sort((a, b) => a.n - b.n);
    limpa(proximas).append(lista.length ? h('div', { class: 'pp-grade' }, lista.map(x => cartao(x.m, `${fmtData(x.d)} · ${faltam(x.n)}`)))
      : h('p', { class: 'vazio' }, 'Nenhuma data comemorativa nos próximos 45 dias.'));
  }
  function pintaGrade() {
    const vis = doCliente().filter(m => (!st.cat || m.cat === st.cat) && (!st.busca || (m.nome + ' ' + m.titulo).toLowerCase().includes(st.busca)));
    limpa(grade).append(...(vis.length ? vis.map(m => cartao(m, m.quando ? `${fmtData(proximaData(m))} · ${CATEGORIAS.find(c => c.v === m.cat).r}` : null)) : [h('p', { class: 'vazio' }, 'Nenhum modelo encontrado.')]));
  }
  function pinta() { pintaChips(); pintaProximas(); pintaGrade(); }

  function usar(m) {
    const mc = marcaAtual();
    const vai = (valores = {}) => {
      sessionStorage.setItem('midia-marca', mc.id || '');
      const a = m.arte || {}, p = v => v ? preenche(v, mc, valores) : '';
      sessionStorage.setItem('midia-preenche', JSON.stringify({ titulo: p(m.titulo), texto: p(m.texto), tags: m.tags, chapeu: p(m.chapeu), modelo_post: m.id, modelo: a.modelo || 'marca', formato: m.formato || 'feed',
        titulo_arte: p(a.titulo), destaque: p(a.destaque), botao: p(a.botao), moldura: a.moldura || 'larga', pedeParceiro: !!a.parceiro, pedeFoto: !!a.moldura }));
      location.hash = '#/midia/noticias';
    };
    if (!m.campos?.length) return vai();
    const ins = m.campos.map(c => h('input', { type: 'text', name: c, required: true, placeholder: DICAS[c] || '' }));
    const form = h('form', { class: 'form', onsubmit: e => { e.preventDefault(); const v = {}; ins.forEach(i => { v[i.name] = i.value; }); jan.fecha(); vai(v); } },
      h('p', { class: 'dica' }, 'Preencha para completar o texto. Depois dá para ajustar tudo no editor.'),
      h('div', { class: 'grade-form' }, m.campos.map((c, i) => h('label', {}, c[0].toUpperCase() + c.slice(1), ins[i]))),
      h('div', { class: 'linha-btns' }, h('span', { class: 'esp' }), h('button', { class: 'btn pri', type: 'submit' }, 'Criar post')));
    const jan = modal(m.nome, form);
  }

  carregando(grade);
  try {
    marcas = await carregaMarcas();
    selMarca.append(...marcas.map(m => h('option', { value: m.id }, m.nome)));
    const salva = sessionStorage.getItem('midia-marca');
    if (marcas.some(m => m.id === salva)) selMarca.value = salva;
    pinta();
  } catch (e) { erroEm(el, e); }
}
