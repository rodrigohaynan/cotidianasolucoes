// Robô de artes de pesar: cola a mensagem que chegou (ou recebe do WhatsApp), o robô lê os dados
// e monta a arte de nota de pesar/falecimento com a identidade do cliente (logo e cores).
// Sai pronta para baixar (feed e story), compartilhar e mandar para aprovação.
import { aposSalvar } from '../midia/fluxo.js';
import { sb, q } from '../supa.js';
import { h, limpa, modal, toast, confirma, copia, waLink, dataHoraBR, carregando, erroEm } from '../ui.js';
import { extrai, legenda, achaMarca, ABERTURA_PADRAO } from '../pesar/extrai.js';
import { carregaMarcas as carregaTodas } from '../noticias/marcas.js';
import { SEGMENTOS } from '../noticias/modelos.js';
import { POSICOES_LOGO } from '../noticias/arte.js';
import { desenhaArte, FORMATOS, ESTILOS, SIMBOLOS } from '../pesar/arte.js';
import { travado } from '../noticias/padrao-fixo.js';
import { carregaFontes } from '../fontes-arte.js';

const T_MARCAS = 'crm_artes_marcas', T_ARTES = 'crm_artes';
const STATUS = [
  { v: 'rascunho', r: 'Rascunho', c: '#6f879b' },
  { v: 'aguardando', r: 'Aguardando aprovação', c: '#e0a43a' },
  { v: 'aprovada', r: 'Aprovada', c: '#0fc0ac' },
  { v: 'postada', r: 'Postada', c: '#2f7fd0' },
  { v: 'recusada', r: 'Recusada', c: '#e2654f' },
];
const stt = v => STATUS.find(s => s.v === v) || STATUS[0];

const EXEMPLO = `Bom dia, pessoal. Faleceu hoje o associado 1º Sgt PM RR João Batista da Silva, aos 72 anos.
O velório será na Capela Pax Primavera, sala 2, a partir das 14h.
Sepultamento amanhã às 9h no Cemitério Santo Antônio. Campo Grande-MS`;

export const MARCAS_INICIAIS = [
  { nome: 'ASPRA-MS', sigla: 'ASPRA-MS', segmento: 'associacao', plataforma: 'asprams.com.br', plataforma_nome: 'Plataforma do Associado ASPRA-MS', plataforma_img: '/admin/img/telas/aspra-associado.webp', plataforma_itens: 'Sua carteirinha digital com QR Code; Convênios e parceiros com desconto; Avisos da associação', logo_src: '/admin/img/marcas/aspra.png', visuais: 'ondas, diagonal, moldura, cantos', cor1: '#0b5a2f', cor2: '#c9a44c', slogan: 'ASPRA somos todos nós.', hashtags_noticias: '#asprams #somostodosnos', cidade: 'Campo Grande-MS', estilo: 'grafite', simbolo: 'ramo', palavras: 'aspra', titulo: 'Nota de pesar',
    abertura: 'A diretoria da {marca} comunica, com profundo pesar, o falecimento', final: 'Nossos sentimentos aos familiares e amigos. Que Deus conforte o coração de todos.',
    rodape: 'ASPRA-MS', hashtags: '#notadepesar #luto', logo_fundo: 'nenhum' },
  // Marcas dos clientes da Cotidiana (dez/2026). Cores e logos PROVISÓRIOS, tirados das telas dos sites; trocar pelos arquivos oficiais em Marcas.
  { nome: 'Cotidiana Soluções', sigla: 'Cotidiana', cor1: '#03233f', cor2: '#0fc0ac', segmento: 'tecnologia', visuais: 'moldura, limpo, lateral, pontos', logo_src: '/admin/img/marcas/cotidiana.png', logo_fundo: 'branco',
    slogan: 'Tecnologia que resolve.', hashtags_noticias: '#cotidianasolucoes', cidade: 'Campo Grande-MS', estilo: 'marca', simbolo: 'ramo', palavras: 'cotidiana', titulo: 'Nota de pesar',
    abertura: 'Com profundo pesar, a {marca} comunica o falecimento', final: 'Nossos sentimentos aos familiares e amigos.', rodape: 'Cotidiana Soluções', hashtags: '#notadepesar' },
  { nome: 'Newhous', sigla: 'Newhous', cor1: '#0b4a4f', cor2: '#e2a64b', segmento: 'imobiliaria', visuais: 'arco, ondas, limpo, circulos', plataforma: '', plataforma_nome: 'Newhous', plataforma_img: '/img/newhous-m.webp', plataforma_itens: 'Compre, alugue ou reserve sua temporada; Pré-reserva que segura as datas; Atendente virtual 24h', logo_src: '/admin/img/marcas/newhous.png', logo_fundo: 'branco',
    slogan: 'Imóveis • Temporada • Serviços', hashtags_noticias: '#newhous #itapoa', cidade: 'Itapoá-SC', estilo: 'grafite', simbolo: 'ramo', palavras: 'newhous', titulo: 'Nota de pesar',
    abertura: 'Com profundo pesar, a {marca} comunica o falecimento', final: 'Nossos sentimentos aos familiares e amigos.', rodape: 'Newhous', hashtags: '#notadepesar' },
  { nome: 'IMOVON', sigla: 'IMOVON', cor1: '#1b3354', cor2: '#22a99b', segmento: 'imobiliaria', visuais: 'limpo, moldura, lateral, pontos', plataforma: 'imovon.com.br', plataforma_nome: 'IMOVON', plataforma_img: '/img/imovon-m.webp', plataforma_itens: 'Busca por cidade, bairro e mapa; Anúncios verificados e moderados; Aluguel, temporada, rural e leilões', logo_src: '/admin/img/marcas/imovon.png', logo_fundo: 'branco',
    slogan: 'Seu próximo endereço começa aqui.', hashtags_noticias: '#imovon #imoveis', cidade: '', estilo: 'grafite', simbolo: 'ramo', palavras: 'imovon', titulo: 'Nota de pesar',
    abertura: 'Com profundo pesar, a {marca} comunica o falecimento', final: 'Nossos sentimentos aos familiares e amigos.', rodape: 'imovon.com.br', hashtags: '#notadepesar' },
  { nome: 'Ever Clean', sigla: 'Ever Clean', cor1: '#0b2a3a', cor2: '#3aa655', segmento: 'limpeza', visuais: 'diagonal, limpo, lateral, holofote', plataforma: 'everclean.com.br', plataforma_nome: 'Ever Clean', plataforma_img: '/img/ever-m.webp', plataforma_itens: 'Catálogo com o seu preço; Pague por Pix, boleto ou cartão; Acompanhe o pedido até a entrega', logo_src: '/admin/img/marcas/everclean.png', logo_fundo: 'branco',
    slogan: 'Higiene profissional.', hashtags_noticias: '#everclean #higieneprofissional', cidade: '', estilo: 'grafite', simbolo: 'ramo', palavras: 'ever clean, everclean', titulo: 'Nota de pesar',
    abertura: 'Com profundo pesar, a {marca} comunica o falecimento', final: 'Nossos sentimentos aos familiares e amigos.', rodape: 'everclean.com.br', hashtags: '#notadepesar' },
  { nome: 'Parceria Rural', sigla: 'Parceria Rural', cor1: '#0f4f26', cor2: '#f08a1c', segmento: 'agro', visuais: 'lateral, arco, diagonal, cantos', plataforma: '', plataforma_nome: 'Parceria Rural', plataforma_img: '/img/parceria-m.webp', plataforma_itens: 'Cotações do dia ao vivo; Classificados com mapa por região; Calendário e notícias do agro', logo_src: '/admin/img/marcas/parceria-rural.png', logo_fundo: '',
    slogan: 'O futuro do agro começa aqui.', hashtags_noticias: '#parceriarural #agro', cidade: 'Campo Grande-MS', estilo: 'grafite', simbolo: 'ramo', palavras: 'parceria rural', titulo: 'Nota de pesar',
    abertura: 'Com profundo pesar, a {marca} comunica o falecimento', final: 'Nossos sentimentos aos familiares e amigos.', rodape: 'Parceria Rural', hashtags: '#notadepesar' },
  { nome: 'Modelo genérico', sigla: '', cor1: '#1f2a37', cor2: '#c8b38a', estilo: 'classico', simbolo: 'ramo', palavras: '', titulo: 'Nota de pesar',
    abertura: 'Com profundo pesar, comunicamos o falecimento', final: 'Nossos sentimentos aos familiares e amigos.', rodape: '', hashtags: '#notadepesar' },
];

const CAMPOS = [
  { k: 'nome', r: 'Nome de quem faleceu', cheio: true },
  { k: 'graduacao', r: 'Graduação / título', dica: 'Ex.: 1º Sgt PM RR, Dr., Pastor' },
  { k: 'vinculo', r: 'Vínculo', dica: 'Ex.: Associado, Mãe do associado Carlos' },
  { k: 'idade', r: 'Idade', tipo: 'number' },
  { k: 'ano_nasc', r: 'Ano de nascimento', tipo: 'number' },
  { k: 'ano_falec', r: 'Ano de falecimento', tipo: 'number' },
  { k: 'feminino', r: 'É mulher (ajusta "da associada")', tipo: 'check' },
  { grupo: 'Velório' },
  { k: 'velorio_local', r: 'Local do velório', cheio: true },
  { k: 'velorio_data', r: 'Data', tipo: 'date' },
  { k: 'velorio_hora', r: 'Horário', dica: 'Ex.: a partir das 14h' },
  { grupo: 'Sepultamento ou cremação' },
  { k: 'sepult_tipo', r: 'Tipo', tipo: 'sel', op: ['Sepultamento', 'Cremação', 'Translado'] },
  { k: 'sepult_local', r: 'Local', cheio: true },
  { k: 'sepult_data', r: 'Data', tipo: 'date' },
  { k: 'sepult_hora', r: 'Horário', dica: 'Ex.: 9h' },
  { grupo: 'Missa ou culto (opcional)', fechado: true },
  { k: 'missa_local', r: 'Local', cheio: true },
  { k: 'missa_data', r: 'Data', tipo: 'date' },
  { k: 'missa_hora', r: 'Horário' },
];

// ---------- imagens ----------
function carregaImg(src) {
  return new Promise((ok, falha) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; });
}
// reduz a imagem (para guardar leve no navegador / banco)
async function reduz(arquivoOuSrc, max = 700, tipo = 'image/jpeg', qual = 0.85) {
  const src = typeof arquivoOuSrc === 'string' ? arquivoOuSrc : await new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = falha; r.readAsDataURL(arquivoOuSrc); });
  const img = await carregaImg(src);
  const e = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(tipo, qual);
}
// logo escuro em fundo escuro precisa de fundo branco
function logoEscuro(img) {
  try {
    const c = document.createElement('canvas'); c.width = 40; c.height = 40; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 40, 40);
    const p = x.getImageData(0, 0, 40, 40).data; let s = 0, n = 0;
    for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 100) { s += (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11); n++; }
    return n ? s / n < 110 : false;
  } catch { return false; }
}
const baixa = (url, nome) => { const a = h('a', { href: url, download: nome }); document.body.append(a); a.click(); a.remove(); };
const slug = s => String(s || 'arte').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export async function render(el, ctx) {
  carregaFontes();
  let marcas = [], artes = [];
  const st = { marcaId: '', dados: {}, foto: null, fotoSrc: '', ajuste: { zoom: 1, x: 0, y: 0, pb: false }, formato: 'feed', estilo: '', simbolo: '', faixa: false, artId: null, logo: null, logoDe: '' };

  // ---------- entrada ----------
  const selMarca = h('select', { 'aria-label': 'Cliente / marca', onchange: () => { st.marcaId = selMarca.value; aplicaMarca(); desenha(); } });
  const texto = h('textarea', { rows: 7, placeholder: 'Cole aqui a mensagem que chegou no WhatsApp. Ex.: "Faleceu hoje o associado Fulano de Tal. Velório na Capela X a partir das 14h. Sepultamento amanhã às 9h no Cemitério Y."' });
  const aviso = h('p', { class: 'ps-aviso', role: 'status' });
  const fotoArq = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: e => { if (e.target.files[0]) poeFoto(e.target.files[0]); e.target.value = ''; } });
  const fotoInfo = h('span', { class: 'dica' }, 'Sem foto (opcional). Dá para colar a imagem com Ctrl+V.');
  const zoom = h('input', { type: 'range', min: 1, max: 3, step: 0.05, value: 1, 'aria-label': 'Zoom da foto', oninput: () => { st.ajuste.zoom = +zoom.value; desenha(); } });
  const fx = h('input', { type: 'range', min: -100, max: 100, step: 1, value: 0, 'aria-label': 'Foto para os lados', oninput: () => { st.ajuste.x = +fx.value; desenha(); } });
  const fy = h('input', { type: 'range', min: -100, max: 100, step: 1, value: 0, 'aria-label': 'Foto para cima ou para baixo', oninput: () => { st.ajuste.y = +fy.value; desenha(); } });
  const pb = h('input', { type: 'checkbox', onchange: () => { st.ajuste.pb = pb.checked; desenha(); } });
  const ajustes = h('div', { class: 'ps-ajustes', hidden: true },
    h('label', {}, 'Zoom', zoom), h('label', {}, 'Para os lados', fx), h('label', {}, 'Para cima / baixo', fy),
    h('label', { class: 'check' }, pb, 'Foto em preto e branco'));

  // ---------- formulário dos dados ----------
  const campos = {};
  const form = h('div', { class: 'ps-form' });
  let grupoAtual = form;
  for (const c of CAMPOS) {
    if (c.grupo) {
      const d = h('details', { class: 'ps-grupo', open: !c.fechado }, h('summary', {}, c.grupo));
      const g = h('div', { class: 'grade-form' }); d.append(g); form.append(d); grupoAtual = g; continue;
    }
    if (grupoAtual === form) { grupoAtual = h('div', { class: 'grade-form' }); form.append(grupoAtual); }
    let i;
    if (c.tipo === 'sel') i = h('select', {}, c.op.map(o => h('option', { value: o }, o)));
    else if (c.tipo === 'check') i = h('input', { type: 'checkbox' });
    else i = h('input', { type: c.tipo || 'text', placeholder: c.dica || '', inputmode: c.tipo === 'number' ? 'numeric' : null });
    i.addEventListener(c.tipo === 'check' || c.tipo === 'sel' ? 'change' : 'input', () => { st.dados[c.k] = c.tipo === 'check' ? i.checked : i.value; i.closest('label')?.classList.remove('ps-falta', 'ps-suposto'); atualizaLegenda(); desenha(); });
    campos[c.k] = i;
    grupoAtual.append(c.tipo === 'check' ? h('label', { class: 'check' }, i, c.r) : h('label', { class: c.cheio ? 'cheio' : '' }, c.r, i));
  }

  const selEstilo = h('select', { onchange: () => { st.estilo = selEstilo.value; desenha(); } }, ESTILOS.map(e => h('option', { value: e.v }, e.r)));
  const selSimb = h('select', { onchange: () => { st.simbolo = selSimb.value; desenha(); } }, SIMBOLOS.map(e => h('option', { value: e.v }, e.r)));
  const faixa = h('input', { type: 'checkbox', onchange: () => { st.faixa = faixa.checked; desenha(); } });
  const opcoes = h('div', { class: 'grade-form ps-opcoes' }, h('label', {}, 'Estilo da arte', selEstilo), h('label', {}, 'Símbolo', selSimb), h('label', { class: 'check cheio' }, faixa, 'Faixa de luto no canto'));

  const visualFixo = h('p', { class: 'dica', hidden: true }, 'Padrão fixo do cliente: estilo, símbolo e logo são sempre os da marca. Para mudar, use o botão Marcas.');

  // ---------- prévia e ações ----------
  const canvas = h('canvas', { class: 'ps-canvas', width: 1080, height: 1350, role: 'img', 'aria-label': 'Prévia da arte' });
  const abas = h('div', { class: 'msg-abas ps-abas' }, Object.entries(FORMATOS).map(([k, f]) => h('button', { type: 'button', class: 'msg-aba' + (k === 'feed' ? ' on' : ''), 'data-f': k, onclick: () => { st.formato = k; abas.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.f === k)); desenha(); } }, f.r)));
  const leg = h('textarea', { rows: 8, class: 'ps-legenda', 'aria-label': 'Legenda do post', oninput: () => { leg.dataset.editada = '1'; } });
  const podeCompartilhar = !!(navigator.canShare && navigator.share);
  const acoes = h('div', { class: 'linha-btns ps-acoes' },
    h('button', { class: 'btn pri', type: 'button', onclick: () => baixar('feed') }, 'Baixar feed'),
    h('button', { class: 'btn pri', type: 'button', onclick: () => baixar('story') }, 'Baixar story'),
    podeCompartilhar ? h('button', { class: 'btn wa', type: 'button', onclick: compartilhar }, 'Compartilhar') : null,
    h('button', { class: 'btn sec', type: 'button', onclick: () => copia(leg.value, 'Legenda copiada.') }, 'Copiar legenda'));
  const aprov = h('div', { class: 'linha-btns' },
    h('button', { class: 'btn sec', type: 'button', onclick: () => salvar('rascunho') }, 'Salvar'),
    h('button', { class: 'btn sec', type: 'button', onclick: () => salvar('aguardando', true) }, 'Enviar para aprovação'),
    h('button', { class: 'btn mini sec', type: 'button', onclick: limparTudo }, 'Nova arte'));

  const historico = h('div', { class: 'cartoes ps-hist' });
  const filtroHist = h('select', { onchange: () => desenhaHist() }, h('option', { value: '' }, 'Todas'), STATUS.map(s => h('option', { value: s.v }, s.r)));

  el.append(
    h('p', { class: 'dica ps-intro' }, 'Cole a mensagem que chegou, confira os dados e baixe a arte pronta em feed e story. Mensagens que chegam no WhatsApp da empresa também viram arte sozinhas quando o robô do WhatsApp estiver ligado.'),
    h('div', { class: 'ps-grade' },
      h('section', { class: 'ps-col' },
        h('div', { class: 'cartao' },
          h('div', { class: 'ps-linha' }, h('label', { class: 'ps-marca' }, 'Cliente / marca', selMarca), h('button', { class: 'btn sec', type: 'button', onclick: gerenciarMarcas }, 'Marcas')),
          h('label', {}, 'Mensagem recebida', texto),
          h('div', { class: 'linha-btns' },
            h('button', { class: 'btn pri', type: 'button', onclick: ler }, 'Ler mensagem e criar arte'),
            h('button', { class: 'btn mini sec', type: 'button', onclick: () => { texto.value = EXEMPLO; ler(); } }, 'Ver exemplo')),
          aviso),
        h('div', { class: 'cartao' },
          h('h3', {}, 'Foto (opcional)'),
          h('div', { class: 'linha-btns' }, h('button', { class: 'btn sec', type: 'button', onclick: () => fotoArq.click() }, 'Escolher foto'),
            h('button', { class: 'btn mini sec', type: 'button', onclick: () => { st.foto = null; st.fotoSrc = ''; ajustes.hidden = true; fotoInfo.textContent = 'Sem foto.'; desenha(); } }, 'Tirar foto'), fotoInfo, fotoArq),
          ajustes),
        h('div', { class: 'cartao' }, h('h3', {}, 'Dados da nota'), h('p', { class: 'dica' }, 'O robô preenche sozinho. Campos em amarelo: confira.'), form),
        h('div', { class: 'cartao' }, h('h3', {}, 'Visual'), visualFixo, opcoes)),
      h('section', { class: 'ps-col ps-previa' },
        h('div', { class: 'cartao ps-fixo' }, abas, h('div', { class: 'ps-moldura' }, canvas), acoes,
          h('label', {}, 'Legenda para o post', leg), aprov))),
    h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Artes geradas'), filtroHist),
    historico);

  // colar imagem com Ctrl+V
  const colar = e => {
    if (!el.isConnected) return removeEventListener('paste', colar);
    const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
    if (item) { e.preventDefault(); poeFoto(item.getAsFile()); }
  };
  addEventListener('paste', colar);

  // ---------- funções ----------
  const marcaAtual = () => marcas.find(m => m.id === st.marcaId) || marcas[0] || {};
  function aplicaMarca() {
    const m = marcaAtual();
    st.estilo = m.estilo || 'sobrio'; st.simbolo = m.simbolo || 'ramo'; st.faixa = !!m.faixa;
    selEstilo.value = st.estilo; selSimb.value = st.simbolo; faixa.checked = st.faixa;
    opcoes.hidden = travado(m); visualFixo.hidden = !travado(m);
    atualizaLegenda(true);
  }
  function preencheForm(d) {
    for (const [k, i] of Object.entries(campos)) {
      if (i.type === 'checkbox') i.checked = !!d[k]; else i.value = d[k] ?? (k === 'sepult_tipo' ? 'Sepultamento' : '');
      const lab = i.closest('label'); lab?.classList.remove('ps-falta', 'ps-suposto');
      if ((d.faltando || []).includes(k)) lab?.classList.add('ps-falta');
      if ((d.supostos || []).includes(k)) lab?.classList.add('ps-suposto');
    }
    if ((d.missa_local || d.missa_hora) && campos.missa_local.closest('details')) campos.missa_local.closest('details').open = true;
  }
  function atualizaLegenda(forca = false) {
    if (leg.dataset.editada && !forca) return;
    delete leg.dataset.editada;
    leg.value = st.dados.nome ? legenda(st.dados, marcaAtual()) : '';
  }

  function ler() {
    const t = texto.value.trim();
    if (!t) { aviso.textContent = 'Cole a mensagem primeiro.'; texto.focus(); return; }
    const d = extrai(t);
    const m = achaMarca(t, marcas);
    if (m && m.id !== st.marcaId) { st.marcaId = m.id; selMarca.value = m.id; aplicaMarca(); }
    st.dados = d; st.artId = null;
    preencheForm(d);
    atualizaLegenda(true);
    const falta = d.faltando.map(k => ({ nome: 'nome', velorio_local: 'local do velório', sepult_local: 'local do sepultamento' })[k]);
    aviso.className = 'ps-aviso ' + (falta.length ? 'alerta' : 'ok');
    aviso.textContent = (d.nota ? '' : 'A mensagem não parece uma nota de falecimento, mas tentei mesmo assim. ') +
      (falta.length ? `Não achei: ${falta.join(', ')}. Complete nos dados abaixo.` : `Pronto: li os dados${m ? ' e usei a marca ' + m.nome : ''}. Confira e baixe a arte.`);
    desenha();
  }

  async function poeFoto(arq) {
    try {
      st.fotoSrc = await reduz(arq, 900);
      st.foto = await carregaImg(st.fotoSrc);
      st.ajuste = { zoom: 1, x: 0, y: 0, pb: pb.checked }; zoom.value = 1; fx.value = 0; fy.value = 0;
      ajustes.hidden = false; fotoInfo.textContent = 'Foto colocada. Ajuste o enquadramento abaixo.';
      desenha();
    } catch { toast('Não consegui abrir essa imagem.', 'erro'); }
  }

  async function logoDaMarca() {
    const m = marcaAtual();
    if (st.logoDe === (m.id + (m.logo || '').length)) return st.logo;
    st.logoDe = m.id + (m.logo || '').length;
    st.logo = m.logo ? await carregaImg(m.logo).catch(() => null) : null;
    if (st.logo && m.logo_fundo !== 'branco' && m.logo_fundo !== 'nenhum') m.logo_escuro = logoEscuro(st.logo);
    return st.logo;
  }

  async function desenhaEm(cv, formato) {
    await carregaFontes();
    const logo = await logoDaMarca();
    desenhaArte({ canvas: cv, formato, dados: st.dados, marca: marcaAtual(), logo, foto: st.foto, ajuste: st.ajuste, estilo: st.estilo, simbolo: st.simbolo, faixa: st.faixa,
      novoCanvas: (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; } });
    return cv;
  }
  let pedido = 0;
  function desenha() {
    const n = ++pedido;
    requestAnimationFrame(async () => { if (n !== pedido) return; await desenhaEm(canvas, st.formato); canvas.closest('.ps-moldura')?.classList.toggle('story', st.formato === 'story'); });
  }
  const paraBlob = cv => new Promise(ok => cv.toBlob(ok, 'image/png'));
  const nomeArq = f => `nota-de-pesar-${slug(st.dados.nome)}-${f}.png`;
  async function baixar(f) {
    if (!st.dados.nome) return toast('Leia uma mensagem ou preencha o nome primeiro.', 'erro');
    const cv = await desenhaEm(document.createElement('canvas'), f);
    const url = URL.createObjectURL(await paraBlob(cv));
    baixa(url, nomeArq(f)); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  async function compartilhar() {
    if (!st.dados.nome) return toast('Leia uma mensagem primeiro.', 'erro');
    const arqs = [];
    for (const f of ['feed', 'story']) arqs.push(new File([await paraBlob(await desenhaEm(document.createElement('canvas'), f))], nomeArq(f), { type: 'image/png' }));
    const dados = { files: arqs, text: leg.value };
    try {
      if (navigator.canShare(dados)) await navigator.share(dados);
      else if (navigator.canShare({ files: [arqs[0]] })) await navigator.share({ files: [arqs[0]] });
      else toast('Este aparelho não compartilha imagens. Use Baixar.', 'erro');
    } catch (e) { if (e.name !== 'AbortError') toast('Não consegui compartilhar.', 'erro'); }
  }
  async function miniatura() {
    const cv = await desenhaEm(document.createElement('canvas'), 'feed');
    const c = document.createElement('canvas'); c.width = 324; c.height = 405; c.getContext('2d').drawImage(cv, 0, 0, 324, 405);
    return c.toDataURL('image/jpeg', 0.72);
  }
  async function salvar(status, avisar = false) {
    if (!st.dados.nome) return toast('Preencha o nome primeiro.', 'erro');
    const m = marcaAtual();
    const reg = { marca_id: m.id || null, marca_nome: m.nome || '', nome: st.dados.nome, status, dados: st.dados, mensagem: texto.value, legenda: leg.value,
      estilo: st.estilo, simbolo: st.simbolo, faixa: st.faixa, foto: st.fotoSrc ? await reduz(st.fotoSrc, 520, 'image/jpeg', 0.8) : null, ajuste: st.ajuste,
      miniatura: await miniatura(), origem: 'painel' };
    try {
      const salvo = st.artId ? await q(sb.from(T_ARTES).update(reg).eq('id', st.artId).select().single()) : await q(sb.from(T_ARTES).insert(reg).select().single());
      st.artId = salvo.id;
      await aposSalvar(T_ARTES, salvo).catch(e => toast(e.message, 'erro'));
      toast(status === 'aguardando' ? 'Enviada para aprovação.' : 'Arte salva.');
      if (avisar && m.aprovador) {
        const link = waLink(m.aprovador, `Arte de pesar para aprovação (${m.nome}): ${st.dados.nome}. Está no painel em Mídia > Artes de pesar.\n\n${leg.value}`);
        if (link) window.open(link, '_blank', 'noopener');
      }
      await carregaHist();
    } catch (e) {
      toast(/quota|exceed/i.test(e.message) ? 'Memória do navegador cheia. Apague artes antigas.' : 'Não consegui salvar: ' + e.message, 'erro');
    }
  }
  function limparTudo() {
    texto.value = ''; st.dados = {}; st.artId = null; st.foto = null; st.fotoSrc = ''; ajustes.hidden = true;
    fotoInfo.textContent = 'Sem foto (opcional).'; aviso.textContent = ''; preencheForm({}); atualizaLegenda(true); desenha(); texto.focus();
  }
  async function abrir(a) {
    st.artId = a.id; st.dados = { ...(a.dados || {}), faltando: [], supostos: [] }; texto.value = a.mensagem || '';
    if (a.marca_id && marcas.some(m => m.id === a.marca_id)) { st.marcaId = a.marca_id; selMarca.value = a.marca_id; }
    st.estilo = a.estilo || st.estilo; st.simbolo = a.simbolo || st.simbolo; st.faixa = !!a.faixa;
    selEstilo.value = st.estilo; selSimb.value = st.simbolo; faixa.checked = st.faixa;
    st.fotoSrc = a.foto || ''; st.foto = await carregaImg(st.fotoSrc).catch(() => null); st.ajuste = a.ajuste || { zoom: 1, x: 0, y: 0, pb: false };
    zoom.value = st.ajuste.zoom; fx.value = st.ajuste.x; fy.value = st.ajuste.y; pb.checked = !!st.ajuste.pb; ajustes.hidden = !st.foto;
    preencheForm(st.dados); leg.value = a.legenda || legenda(st.dados, marcaAtual()); leg.dataset.editada = '1';
    aviso.className = 'ps-aviso ok'; aviso.textContent = 'Arte aberta para edição.';
    desenha(); el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- histórico ----------
  function desenhaHist() {
    const f = filtroHist.value;
    const lista = artes.filter(a => !f || a.status === f);
    if (!lista.length) { limpa(historico).append(h('p', { class: 'vazio' }, artes.length ? 'Nada com esse filtro.' : 'Nenhuma arte salva ainda.')); return; }
    limpa(historico).append(...lista.map(a => {
      const S = stt(a.status);
      return h('article', { class: 'cartao ps-item' },
        a.miniatura ? h('img', { src: a.miniatura, alt: 'Arte de ' + a.nome, width: 324, height: 405, loading: 'lazy' }) : null,
        h('header', {}, h('h3', {}, a.nome), h('small', {}, [a.marca_nome, dataHoraBR(a.criado_em), a.origem === 'whatsapp' ? 'veio do WhatsApp' : ''].filter(Boolean).join(' · '))),
        h('div', { class: 'msg-etqs' }, h('span', { class: 'tag', style: { '--c': S.c } }, S.r)),
        h('div', { class: 'linha-btns' },
          h('button', { class: 'btn mini sec', type: 'button', onclick: () => abrir(a) }, 'Abrir'),
          a.status !== 'aprovada' && a.status !== 'postada' ? h('button', { class: 'btn mini pri', type: 'button', onclick: () => muda(a, 'aprovada') }, 'Aprovar') : null,
          a.status === 'aprovada' ? h('button', { class: 'btn mini sec', type: 'button', onclick: () => muda(a, 'postada') }, 'Marcar postada') : null,
          a.status === 'aguardando' ? h('button', { class: 'btn mini perigo', type: 'button', onclick: () => muda(a, 'recusada') }, 'Recusar') : null,
          h('button', { class: 'btn mini perigo', type: 'button', 'aria-label': 'Excluir', onclick: async () => { if (await confirma(`Excluir a arte de ${a.nome}?`)) { await q(sb.from(T_ARTES).delete().eq('id', a.id)); carregaHist(); } } }, 'Excluir')));
    }));
  }
  async function muda(a, status) { await q(sb.from(T_ARTES).update({ status }).eq('id', a.id)); toast(stt(status).r + '.'); carregaHist(); }
  async function carregaHist() {
    try { artes = await q(sb.from(T_ARTES).select('*').order('criado_em', { ascending: false }).limit(60)); desenhaHist(); }
    catch (e) { erroEm(historico, e); }
  }

  // ---------- marcas ----------
  async function carregaMarcas() {
    marcas = await carregaTodas();
    const atual = st.marcaId;
    limpa(selMarca).append(...marcas.map(m => h('option', { value: m.id }, m.nome)));
    st.marcaId = marcas.some(m => m.id === atual) ? atual : (marcas[0]?.id || '');
    selMarca.value = st.marcaId; st.logoDe = '';
  }

  function gerenciarMarcas() {
    const lista = h('div', { class: 'ps-marcas' });
    const caixa = h('div', {},
      h('p', { class: 'dica' }, 'Cada cliente tem sua identidade: logo, cores, textos e as palavras que fazem o robô reconhecer de quem é a mensagem.'),
      lista,
      h('div', { class: 'linha-btns' },
        h('button', { class: 'btn pri', type: 'button', onclick: () => editarMarca() }, '+ nova marca'),
        h('button', { class: 'btn sec', type: 'button', title: 'Arquivo que o robô do WhatsApp usa para conhecer as marcas', onclick: exportarMarcas }, 'Exportar para o robô do WhatsApp')));
    const m = modal('Marcas dos clientes', caixa, { largo: true });
    const pinta = () => limpa(lista).append(...marcas.map(mc => h('div', { class: 'ps-marca-linha' },
      h('span', { class: 'ps-cores' }, h('i', { style: { background: mc.cor1 } }), h('i', { style: { background: mc.cor2 } })),
      mc.logo ? h('img', { src: mc.logo, alt: '', width: 40, height: 40 }) : h('span', { class: 'ps-semlogo' }, 'sem logo'),
      h('div', {}, h('strong', {}, mc.nome), h('small', {}, mc.palavras ? 'Reconhece: ' + mc.palavras : 'Sem palavras-chave')),
      h('button', { class: 'btn mini sec', type: 'button', onclick: () => editarMarca(mc) }, 'Editar'))));
    pinta();
    async function editarMarca(mc = {}) {
      const r = await formMarca(mc);
      if (r) { await carregaMarcas(); if (r.id) { st.marcaId = r.id; selMarca.value = r.id; } aplicaMarca(); desenha(); pinta(); }
    }
    return m;
  }

  function exportarMarcas() {
    const dados = marcas.map(({ id, criado_em, atualizado_em, criado_por, logo_escuro, ...resto }) => resto);
    const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }));
    baixa(url, 'marcas.json'); setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Arquivo baixado. Ele vai na pasta do robô do WhatsApp (veja o passo a passo).');
  }

  function formMarca(mc) {
    return new Promise(res => {
      const v = { estilo: 'sobrio', simbolo: 'ramo', cor1: '#0f2d52', cor2: '#c9a227', titulo: 'Nota de pesar', abertura: ABERTURA_PADRAO, ...mc };
      let logo = v.logo || '';
      const ent = (k, rot, attrs = {}, cheio = false) => { const i = h(attrs.tag || 'input', { name: k, ...attrs, tag: null }); i.value = v[k] ?? ''; return h('label', { class: cheio ? 'cheio' : '' }, rot, i); };
      const prevLogo = h('img', { class: 'ps-logo-prev', alt: '', width: 80, height: 80, hidden: !logo, src: logo || null });
      const arq = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml', style: { display: 'none' }, onchange: async e => {
        const f = e.target.files[0]; if (!f) return;
        try { logo = await reduz(f, 600, 'image/png'); prevLogo.src = logo; prevLogo.hidden = false; } catch { toast('Imagem inválida.', 'erro'); }
      } });
      const selE = h('select', { name: 'estilo' }, ESTILOS.map(e => h('option', { value: e.v }, e.r))); selE.value = v.estilo;
      const selS = h('select', { name: 'simbolo' }, SIMBOLOS.map(e => h('option', { value: e.v }, e.r))); selS.value = v.simbolo;
      const selF = h('select', { name: 'logo_fundo' }, h('option', { value: '' }, 'Automático'), h('option', { value: 'branco' }, 'Com fundo branco'), h('option', { value: 'nenhum' }, 'Sem fundo')); selF.value = v.logo_fundo || '';
      const fx = h('input', { type: 'checkbox', name: 'faixa' }); fx.checked = !!v.faixa;
      const selSeg = h('select', { name: 'segmento' }, SEGMENTOS.map(o => h('option', { value: o.v }, o.r))); selSeg.value = v.segmento || '';
      const selPos = h('select', { name: 'logo_pos' }, POSICOES_LOGO.map(o => h('option', { value: o.v }, o.r))); selPos.value = v.logo_pos || 'topo';
      const msg = h('p', { class: 'msg', role: 'alert' });
      const form = h('form', { class: 'form', onsubmit: async e => {
        e.preventDefault();
        const fd = new FormData(form); const reg = {};
        for (const k of ['nome', 'sigla', 'cor1', 'cor2', 'estilo', 'simbolo', 'logo_fundo', 'titulo', 'abertura', 'final', 'rodape', 'slogan', 'cidade', 'segmento', 'logo_pos', 'visuais', 'plataforma', 'plataforma_nome', 'plataforma_itens', 'hashtags', 'palavras', 'aprovador']) reg[k] = (fd.get(k) ?? '').toString().trim();
        reg.numeros = String(fd.get('numeros') || '').split(/[,;\n]/).map(s => s.replace(/\D/g, '')).filter(Boolean);
        reg.faixa = fx.checked; reg.logo = logo || null; if (logo && logo !== mc.logo) reg.logo_manual = true;
        if (!reg.nome) { msg.textContent = 'Dê um nome para a marca.'; return; }
        try {
          const salvo = mc.id ? await q(sb.from(T_MARCAS).update(reg).eq('id', mc.id).select().single()) : await q(sb.from(T_MARCAS).insert(reg).select().single());
          toast('Marca salva.'); m.fecha(); res(salvo);
        } catch (err) { msg.textContent = /quota|exceed/i.test(err.message) ? 'Logo muito pesado para o modo teste. Use uma imagem menor.' : err.message; }
      } },
        h('div', { class: 'grade-form' },
          ent('nome', 'Nome do cliente *', { required: true }), ent('sigla', 'Sigla (aparece no texto)', { placeholder: 'Ex.: ASPRA-MS' }),
          h('div', { class: 'cheio ps-logo-campo' }, prevLogo, h('div', {}, h('button', { class: 'btn sec', type: 'button', onclick: () => arq.click() }, logo ? 'Trocar logo' : 'Enviar logo'),
            h('button', { class: 'btn mini sec', type: 'button', onclick: () => { logo = ''; prevLogo.hidden = true; } }, 'Tirar logo'),
            h('p', { class: 'dica' }, 'PNG com fundo transparente fica melhor.')), arq),
          ent('cor1', 'Cor principal', { type: 'color' }), ent('cor2', 'Cor de destaque', { type: 'color' }),
          h('label', {}, 'Tipo de cliente (escolhe os modelos)', selSeg), h('label', { hidden: travado(v) || null }, 'Lugar do logo nos posts', selPos),
          h('label', {}, 'Estilo padrão', selE), h('label', {}, 'Símbolo', selS), h('label', {}, 'Fundo do logo', selF), h('label', { class: 'check' }, fx, 'Faixa de luto no canto'),
          ent('titulo', 'Título da arte', { placeholder: 'Nota de pesar / Nota de falecimento' }),
          ent('rodape', 'Rodapé', { placeholder: 'Ex.: nome completo da instituição' }),
          ent('slogan', 'Assinatura dos posts', { placeholder: 'Ex.: ASPRA somos todos nós.' }),
          ent('cidade', 'Cidade (vai no fim das notas oficiais)', { placeholder: 'Ex.: Campo Grande-MS' }),
          ent('plataforma', 'Endereço da plataforma do cliente', { placeholder: 'Ex.: asprams.com.br' }),
          ent('plataforma_nome', 'Nome da plataforma', { placeholder: 'Ex.: Portal do Associado' }),
          ent('plataforma_itens', 'O que dá para fazer nela (separe por ;)', { placeholder: 'Convênios; Jurídico; Notícias' }, true),
          ent('visuais', 'Visuais deste cliente (personalidade)', { placeholder: 'ondas, diagonal, moldura, arco, lateral, limpo' }),
          ent('abertura', 'Frase de abertura ({marca} vira a sigla)', { tag: 'textarea', rows: 2 }, true),
          ent('final', 'Frase final', { tag: 'textarea', rows: 2 }, true),
          ent('hashtags', 'Hashtags da legenda', { placeholder: '#notadepesar' }, true),
          ent('palavras', 'Palavras que identificam o cliente na mensagem', { placeholder: 'aspra, associação dos praças' }, true),
          ent('numeros', 'WhatsApp de quem manda as notas deste cliente (separe por vírgula)', { placeholder: '67999990000' }, true),
          ent('aprovador', 'WhatsApp de quem aprova (opcional)', { placeholder: '67999990000', inputmode: 'tel' }, true)),
        msg,
        h('div', { class: 'linha-btns' },
          h('button', { class: 'btn pri', type: 'submit' }, 'Salvar marca'),
          mc.id ? h('button', { class: 'btn perigo', type: 'button', onclick: async () => {
            if (marcas.length < 2) return toast('Precisa ter pelo menos uma marca.', 'erro');
            if (await confirma(`Excluir a marca ${mc.nome}?`)) { await q(sb.from(T_MARCAS).delete().eq('id', mc.id)); const ap = JSON.parse(localStorage.getItem('marcas-apagadas') || '[]'); localStorage.setItem('marcas-apagadas', JSON.stringify([...new Set([...ap, mc.nome])])); m.fecha(); res({}); }
          } }, 'Excluir') : null));
      form.elements.numeros.value = (v.numeros || []).join(', ');
      const m = modal(mc.id ? 'Editar marca' : 'Nova marca', form, { largo: true });
    });
  }

  // ---------- início ----------
  carregando(historico);
  try {
    await carregaMarcas();
    aplicaMarca();
    preencheForm({});
    desenha();
    await carregaHist();
    const abrirId = sessionStorage.getItem('midia-abrir'); sessionStorage.removeItem('midia-abrir');
    if (abrirId) { const a = artes.find(x => x.id === abrirId); if (a) abrir(a); }
  } catch (e) { erroEm(el, e); }
}
