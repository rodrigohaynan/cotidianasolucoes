// Posts padrão: modelos prontos com a marca do cliente. "Usar" leva o modelo preenchido para o editor de Notícias e posts.
import { sb, q } from '../supa.js';
import { h, limpa, modal, carregando, erroEm } from '../ui.js';
import { carregaFontes } from '../fontes-arte.js';
import { desenhaNoticia, variacaoPara } from '../noticias/arte.js';
import { MODELOS_POST, CATEGORIAS, proximaData, diasAte, preenche, EXEMPLOS, roteiroDe, serveParaMarca, fraseDaSemana } from '../noticias/modelos.js';
import { carregaMarcas, eAspra } from '../noticias/marcas.js';
import { travado, layoutDoTipo } from '../noticias/padrao-fixo.js';
import { listaImagens } from '../noticias/imagens.js';

// Exemplos nos campos que o modelo pede
const DICAS = { data: 'Ex.: sexta, 20/12', hora: 'Ex.: 19h', 'contra o quê': 'Ex.: às declarações do secretário sobre a categoria', 'o que aconteceu': 'Ex.: Na última sexta (19/12), ...',
  'a quem': 'Ex.: aos familiares do soldado Fulano', motivo: 'Ex.: pelo apoio na campanha do agasalho', 'quem foi': 'Ex.: ex-presidente da associação',
  'tema do vídeo': 'Ex.: Seus direitos na reserva', 'tipo de imóvel': 'Ex.: Casa 3 quartos com piscina', 'bairro e cidade': 'Ex.: Centro, Itapoá-SC', preço: 'Ex.: R$ 650 mil', destaques: 'Ex.: 200 m da praia, 2 vagas, churrasqueira',
  diária: 'Ex.: R$ 390', produto: 'Ex.: Desinfetante 5 L', 'para que serve': 'Ex.: limpa e perfuma pisos e banheiros', frase: 'Ex.: Atendimento rápido e produto excelente', cliente: 'Ex.: Maria, de Campo Grande', dias: 'Ex.: 5', pergunta: 'Ex.: Qual convênio você quer ver aqui?', 'o que dá para fazer': 'Comece com um verbo. Ex.: usar sua carteirinha nos parceiros' };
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
  // valores que já vêm da marca (endereço da plataforma, nome, funções...)
  const daMarca = (m, mc) => Object.fromEntries(Object.entries(m.padroes || {}).map(([c, k]) => [c, k === '@frase' ? fraseDaSemana(mc) : k === '@frase2' ? fraseDaSemana(mc, new Date(), 3) : mc[k] || '']).filter(([, v]) => v));
  // listas "a; b; c" viram uma linha por item na legenda (depois do ✅)
  const naLegenda = v => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x).includes(';') ? String(x).split(';').map(t => t.trim()).filter(Boolean).join('\n✅ ') : x]));
  const ePlataforma = m => m.arte?.modelo === 'plataforma';
  const telas = new Map();
  const telaDe = mc => { const src = mc.plataforma_img || ''; if (!telas.has(src)) telas.set(src, src ? carregaImg(src).catch(() => null) : Promise.resolve(null)); return telas.get(src); };

  // miniaturas com a marca do cliente (desenhadas uma vez por marca)
  const minis = new Map();
  // histórico: modelos já usados por este cliente nos últimos 60 dias (aparecem por último, com a data)
  let usados = [];
  const usadoEm = m => { const mc = marcaAtual(); const u = usados.find(n => n.modelo_post === m.id && (n.marca_id === mc.id || n.marca_nome === mc.nome)); return u ? new Date(u.criado_em) : null; };
  let logo = null, logoDe = '';
  // fotos reais do banco do cliente (primeiro recurso do padrão de agência)
  const fotos = new Map();
  const fotosDe = mc => { if (!fotos.has(mc.id)) fotos.set(mc.id, listaImagens(mc).then(l => Promise.all(l.slice(0, 8).map(i => carregaImg(i.imagem).then(img => ({ img, src: i.imagem })).catch(() => null)))).then(l => l.filter(Boolean)).catch(() => [])); return fotos.get(mc.id); };
  const hash = t => { let n = 0; for (const c of String(t)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n; };
  // modelo de agência para cada post padrão: nota vira comunicado, sorteio tem o seu, com foto alterna tela cheia/recorte/colagem, sem foto é tipográfico
  function modeloDe(m, nFotos) {
    const a = m.arte?.modelo;
    if (travado(marcaAtual())) return layoutDoTipo(m.cat, a, !!nFotos);
    if (a === 'plataforma' || a === 'sorteio' || a === 'comunicado') return a;
    if (a === 'nota') return 'comunicado';
    if (!nFotos) return 'tipografico';
    const ops = nFotos > 1 ? ['tela-cheia', 'recorte', 'colagem'] : ['tela-cheia', 'recorte'];
    return ops[hash(m.id) % ops.length];
  }
  async function mini(m) {
    const mc = marcaAtual(), chave = mc.id + '|' + m.id;
    if (minis.has(chave)) return minis.get(chave);
    await carregaFontes();
    if (logoDe !== mc.id) { logoDe = mc.id; logo = mc.logo ? carregaImg(mc.logo).catch(() => null) : Promise.resolve(null); }
    const logoImg = await logo;
    const vals = { ...EXEMPLOS, ...daMarca(m, mc) };
    const a = m.arte || {}, ex = v => preenche(v, mc, vals).replace(/\[[^\]]*\]/g, '').trim();
    const tela = ePlataforma(m) ? await telaDe(mc) : null;
    const story = (m.formato || 'story') === 'story';
    const fs = await fotosDe(mc), f1 = fs.length ? fs[hash(m.id) % fs.length] : null, f2 = fs.length > 1 ? fs[(hash(m.id) + 1) % fs.length] : null;
    const cv = desenhaNoticia({ canvas: document.createElement('canvas'), formato: story ? 'story' : 'feed', modelo: modeloDe(m, fs.length), imagem: f1?.img || null, imagem2: f2?.img || null, variacao: variacaoPara(m.id, mc), titulo: ex(a.titulo || m.titulo), chapeu: ex(m.chapeu), destaque: ex(a.destaque || ''), botao: ex(a.botao || ''), subtitulo: '',
      itens: ex(a.itens || ''), tela, corpo: ex(m.texto).replace(/\n\nASPRA somos todos nós\.$/, ''), assinatura: 'Diretoria da ' + (mc.sigla || mc.nome || 'entidade'), local_data: new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }), marca: mc, logo: logoImg });
    const c = document.createElement('canvas'); c.width = 270; c.height = story ? 480 : 338; c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.75); minis.set(chave, url); return url;
  }
  function cartao(m, extra) {
    const img = h('img', { alt: '', width: 270, height: (m.formato || 'story') === 'story' ? 480 : 338, loading: 'lazy', class: (m.formato || 'story') === 'story' ? 'story' : '' });
    mini(m).then(u => { img.src = u; });
    const cat = CATEGORIAS.find(c => c.v === m.cat);
    return h('article', { class: 'cartao pp-item' + (m.marcas ? ' exclusivo' : '') }, img,
      usadoEm(m) ? h('span', { class: 'pp-selo usado' }, 'Usado em ' + usadoEm(m).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })) :
      m.marcas || m.seg || m.segs ? h('span', { class: 'pp-selo' }, m.marcas ? 'Padrão ' + (marcaAtual().sigla || marcaAtual().nome) : 'Para ' + (marcaAtual().sigla || marcaAtual().nome)) : null,
      h('header', {}, h('h3', {}, m.nome), h('small', {}, extra || ((m.formato || 'story') === 'story' ? 'Story / Status 9:16' : cat?.r) || '')),
      h('button', { class: 'btn mini pri', type: 'button', onclick: () => usar(m) }, 'Usar modelo'));
  }
  // modelos gerais + os do tipo de cliente (imobiliária, limpeza...) + os exclusivos da marca; os do cliente aparecem primeiro
  const segmento = () => marcaAtual().segmento || (eAspra(marcaAtual()) ? 'associacao' : '');
  // "Já conhece a nossa plataforma?" só para quem tem plataforma própria cadastrada (a da Cotidiana não entra)
  const temPlataforma = () => !!(marcaAtual().plataforma || marcaAtual().plataforma_img);
  const doCliente = () => MODELOS_POST.filter(m => serveParaMarca(m, { ...marcaAtual(), segmento: segmento() }) && (!ePlataforma(m) || temPlataforma()))
    .sort((a, b) => (usadoEm(a) ? 1 : 0) - (usadoEm(b) ? 1 : 0) || ((b.marcas || b.seg) ? 1 : 0) - ((a.marcas || a.seg) ? 1 : 0));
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
    const vai = async (valores = {}) => {
      const fs = await fotosDe(mc), f1 = fs.length ? fs[hash(m.id) % fs.length] : null, f2 = fs.length > 1 ? fs[(hash(m.id) + 1) % fs.length] : null;
      sessionStorage.setItem('midia-marca', mc.id || '');
      const a = m.arte || {}, p = v => v ? preenche(v, mc, valores) : '';
      sessionStorage.setItem('midia-preenche', JSON.stringify({ titulo: p(m.titulo), texto: preenche(m.texto || '', mc, naLegenda(valores)), itens: p(a.itens), tags: m.tags, chapeu: p(m.chapeu), modelo_post: m.id, modelo: modeloDe(m, fs.length), foto: f1?.src || '', foto2: f2?.src || '', formato: m.formato || 'story', roteiro: roteiroDe(m, mc, valores), variacao: variacaoPara(m.id + Date.now(), mc),
        titulo_arte: p(a.titulo), destaque: p(a.destaque), botao: p(a.botao), moldura: a.moldura || 'larga', pedeParceiro: !!a.parceiro, pedeFoto: !!a.moldura }));
      location.hash = '#/midia/noticias';
    };
    if (!m.campos?.length) return vai();
    const pre = daMarca(m, mc);
    const ins = m.campos.map(c => h('input', { type: 'text', name: c, required: true, placeholder: DICAS[c] || '', value: pre[c] || '' }));
    const form = h('form', { class: 'form', onsubmit: e => { e.preventDefault(); const v = {}; ins.forEach(i => { v[i.name] = i.value; }); jan.fecha(); vai(v); } },
      h('p', { class: 'dica' }, 'Preencha para completar o texto. Depois dá para ajustar tudo no editor.'),
      h('div', { class: 'grade-form' }, m.campos.map((c, i) => h('label', {}, c[0].toUpperCase() + c.slice(1), ins[i]))),
      h('div', { class: 'linha-btns' }, h('span', { class: 'esp' }), h('button', { class: 'btn pri', type: 'submit' }, 'Criar post')));
    const jan = modal(m.nome, form);
  }

  carregando(grade);
  try {
    marcas = await carregaMarcas();
    const desde = Date.now() - 60 * 864e5;
    usados = (await q(sb.from('crm_noticias').select('modelo_post,marca_id,marca_nome,criado_em,status').order('criado_em', { ascending: false }).limit(300)).catch(() => []))
      .filter(n => n.modelo_post && n.status !== 'recusada' && new Date(n.criado_em) >= desde);
    selMarca.append(...marcas.map(m => h('option', { value: m.id }, m.nome)));
    const salva = sessionStorage.getItem('midia-marca');
    if (marcas.some(m => m.id === salva)) selMarca.value = salva;
    pinta();
  } catch (e) { erroEm(el, e); }
}
