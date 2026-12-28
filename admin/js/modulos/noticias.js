// Notícias: título > texto > tags > imagem. O painel já sugere a arte do post de feed do Instagram
// (com a identidade do cliente) e a legenda dentro dos limites do Instagram, e manda para aprovação.
import { aposSalvar } from '../midia/fluxo.js';
import { sb, q } from '../supa.js';
import { h, limpa, toast, confirma, copia, waLink, dataHoraBR, carregando, erroEm, modal } from '../ui.js';
import { escolheDoBanco } from './marcas-midia.js';
import { carregaFontes } from '../fontes-arte.js';
import { desenhaNoticia, FORMATOS_N, MODELOS, VARIACOES, POSICOES_LOGO, visuaisDa, conferePadrao } from '../noticias/arte.js';
import { travado, modeloFixo, pareceIA, AVISO_IA, grauFumaca, nomeFumaca, comFumaca, FUMACA } from '../noticias/padrao-fixo.js';
import { controleLogo, lugarParaSalvar } from '../midia/logo-ui.js';
import { geraLegenda, confere, separaTags, hashtag, montaHashtags, primeiraFrase, conta, LIMITE_LEGENDA, LIMITE_HASHTAGS, ANTES_DO_MAIS } from '../noticias/legenda.js';
import { carregaMarcas as buscaMarcas } from '../noticias/marcas.js';

const T_MARCAS = 'crm_artes_marcas', T_NOT = 'crm_noticias';
const STATUS = [
  { v: 'rascunho', r: 'Rascunho', c: '#6f879b' },
  { v: 'aguardando', r: 'Aguardando aprovação', c: '#e0a43a' },
  { v: 'aprovada', r: 'Aprovada', c: '#0fc0ac' },
  { v: 'postada', r: 'Postada', c: '#2f7fd0' },
  { v: 'recusada', r: 'Recusada', c: '#e2654f' },
];
const stt = v => STATUS.find(s => s.v === v) || STATUS[0];
const CTA_PADRAO = 'Leia a matéria completa no link da bio.';

// Exemplo fictício para testar
const EXEMPLO = {
  titulo: 'Associação inaugura novo espaço de atendimento jurídico para associados',
  texto: 'A partir desta segunda-feira, os associados contam com um novo espaço de atendimento jurídico na sede da associação. O atendimento será de segunda a sexta, das 8h às 17h, com agendamento prévio pelo WhatsApp.\n\nSegundo a diretoria, a mudança reduz o tempo de espera e permite acompanhar os processos com mais proximidade. O espaço conta com sala reservada e equipe dedicada.\n\nPara agendar, basta enviar nome completo e número de matrícula. O serviço é gratuito para associados em dia.',
  tags: ['Jurídico', 'Associados', 'Atendimento'],
};

function carregaImg(src) {
  return new Promise((ok, falha) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; });
}
async function reduz(arquivoOuSrc, max = 1080, tipo = 'image/jpeg', qual = 0.82) {
  const src = typeof arquivoOuSrc === 'string' ? arquivoOuSrc : await new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = falha; r.readAsDataURL(arquivoOuSrc); });
  const img = await carregaImg(src);
  const e = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(tipo, qual);
}
function logoEscuro(img) {
  try {
    const c = document.createElement('canvas'); c.width = 40; c.height = 40; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 40, 40);
    const p = x.getImageData(0, 0, 40, 40).data; let s = 0, n = 0;
    for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 100) { s += (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11); n++; }
    return n ? s / n < 110 : false;
  } catch { return false; }
}
const baixa = (url, nome) => { const a = h('a', { href: url, download: nome }); document.body.append(a); a.click(); a.remove(); };
const slug = s => String(s || 'noticia').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export async function render(el) {
  carregaFontes();
  let marcas = [], lista = [];
  const st = { marcaId: '', tags: [], img: null, imgSrc: '', ajuste: { modo: 'preencher', zoom: 1, px: 0, py: 0 }, ajuste2: { modo: 'preencher', zoom: 1, px: 0, py: 0 }, ajusteFundo: { zoom: 1, x: 0, y: 0 }, logoLivre: null, tela: null, telaDe: '', formato: 'story', modelo: 'tipografico', img2: null, img2Src: '', id: null, logo: null, logoDe: '', legEditada: false };

  // ---------- 1. título ----------
  const titulo = h('textarea', { rows: 2, maxlength: 160, placeholder: 'Ex.: Associação inaugura novo espaço de atendimento', oninput: () => { contTit.textContent = `${conta(titulo.value)}/160`; if (!tituloArte.dataset.editado) tituloArte.value = ''; mudou(); } });
  const contTit = h('small', { class: 'nt-cont' }, '0/160');
  // ---------- 2. texto ----------
  const texto = h('textarea', { rows: 9, placeholder: 'Cole ou escreva o texto da notícia.', oninput: () => { contTxt.textContent = `${conta(texto.value).toLocaleString('pt-BR')} caracteres`; mudou(); } });
  const contTxt = h('small', { class: 'nt-cont' }, '0 caracteres');
  // ---------- 3. tags ----------
  const chips = h('div', { class: 'nt-chips' });
  const tagIn = h('input', { type: 'text', placeholder: 'Digite e aperte Enter (ou separe por vírgula)', enterkeyhint: 'done',
    onkeydown: e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTags(tagIn.value); } else if (e.key === 'Backspace' && !tagIn.value && st.tags.length) { st.tags.pop(); pintaTags(); mudou(); } },
    onblur: () => addTags(tagIn.value),
    onpaste: e => { const t = e.clipboardData?.getData('text') || ''; if (/[,;\n#]/.test(t)) { e.preventDefault(); addTags(t); } } });
  const infoTags = h('small', { class: 'dica' });
  // ---------- 4. imagem ----------
  const imgArq = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: e => { if (e.target.files[0]) poeImg(e.target.files[0]); e.target.value = ''; } });
  const imgInfo = h('span', { class: 'dica' }, 'Sem imagem: a arte sai no modelo "só texto". Dá para colar com Ctrl+V.');
  // enquadramento da foto: preencher (corta) ou inteira (cabe tudo, fundo desfocado), zoom e arrastar na própria arte
  const zoom = h('input', { type: 'range', min: 0.3, max: 4, step: 0.01, value: 1, 'aria-label': 'Zoom da foto', oninput: () => { alvoAj().zoom = +zoom.value; desenha(); } });
  const btModo = {};
  const modoBtn = (v, r) => (btModo[v] = h('button', { type: 'button', class: 'btn mini sec', onclick: () => { const a = alvoAj(); a.modo = v; a.zoom = 1; a.px = 0; a.py = 0; delete a.x; delete a.y; pintaAj(); desenha(); } }, r));
  const qualFoto = h('select', { 'aria-label': 'Qual foto ajustar', hidden: true, onchange: () => pintaAj() }, h('option', { value: '1' }, '1ª foto'), h('option', { value: '2' }, '2ª foto'));
  const ajustes = h('div', { class: 'nt-enquadra', hidden: true },
    h('div', { class: 'nt-enq-linha' }, h('strong', {}, 'Foto'), qualFoto, modoBtn('preencher', 'Preencher'), modoBtn('inteira', 'Mostrar inteira'),
      h('button', { type: 'button', class: 'btn mini sec', onclick: () => { const a = alvoAj(); a.px = 0; a.py = 0; delete a.x; delete a.y; desenha(); } }, 'Centralizar')),
    h('div', { class: 'nt-enq-linha' },
      h('button', { type: 'button', class: 'btn mini sec nt-zbt', 'aria-label': 'Diminuir', onclick: () => passoZoom(1 / 1.1) }, '−'), zoom,
      h('button', { type: 'button', class: 'btn mini sec nt-zbt', 'aria-label': 'Aumentar', onclick: () => passoZoom(1.1) }, '+')),
    h('small', { class: 'dica' }, 'Arraste a foto na arte para enquadrar. Zoom: roda do mouse, dois dedos no celular ou a barra.'));
  // grau do esfumaçado (padrão fixo): por post, ou guardado como o do cliente
  const fumaca = h('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': 'Grau do esfumaçado', oninput: () => { st.fumaca = +fumaca.value / 100; pintaFumaca(); desenha(); } });
  const fumacaRot = h('b', {}), fumacaInfo = h('small', { class: 'dica' });
  const fumacaBt = h('button', { type: 'button', class: 'btn mini sec', onclick: salvaFumaca }, 'Usar sempre neste cliente');
  const blocoFumaca = h('div', { class: 'nt-enquadra nt-fumaca' }, h('div', { class: 'nt-enq-linha' }, h('strong', {}, 'Esfumaçado'), fumacaRot),
    h('div', { class: 'nt-enq-linha' }, h('span', {}, 'Menos'), fumaca, h('span', {}, 'Mais')), h('div', { class: 'nt-enq-linha' }, fumacaBt), fumacaInfo);
  function pintaFumaca() {
    const v = grauFumaca(st.fumaca, marcaAtual()), pode = comFumaca(st.modelo, !!st.img);
    blocoFumaca.hidden = !fixo(); fumaca.value = Math.round(v * 100); fumaca.disabled = !pode; fumacaRot.textContent = nomeFumaca(v);
    fumacaBt.hidden = !pode || v === grauFumaca(null, marcaAtual());
    fumacaInfo.textContent = pode ? 'Muda só a fumaça da foto. As letras e a logo continuam no padrão.' : st.img ? 'Este modelo não usa foto, por isso não tem esfumaçado.' : 'Coloque uma foto para escolher o grau.';
  }
  async function salvaFumaca() {
    const m = marcaAtual(), v = grauFumaca(st.fumaca, m); if (!m.id) return;
    try { await q(sb.from(T_MARCAS).update({ fumaca: v }).eq('id', m.id)); m.fumaca = v; pintaFumaca(); toast(`Esfumaçado de ${m.nome} guardado: ${nomeFumaca(v)}.`); }
    catch (e) { toast('Não consegui salvar: ' + e.message, 'erro'); }
  }
  const alvoAj = () => (qualFoto.value === '2' && st.img2 ? st.ajuste2 : st.ajuste);
  function pintaAj() { const a = alvoAj(); zoom.value = a.zoom || 1; Object.entries(btModo).forEach(([v, b]) => b.classList.toggle('on', (a.modo || 'preencher') === v));
    qualFoto.hidden = !st.img2 || st.modelo !== 'colagem'; if (qualFoto.hidden) qualFoto.value = '1'; ajustes.hidden = !st.img; }
  function passoZoom(f) { const a = alvoAj(); a.zoom = Math.max(0.3, Math.min(4, (Number(a.zoom) || 1) * f)); zoom.value = a.zoom; desenha(); }

  // cliente e extras
  const selMarca = h('select', { 'aria-label': 'Cliente', onchange: () => { st.marcaId = selMarca.value; sessionStorage.setItem('midia-marca', st.marcaId); st.logoLivre = null; pintaLivre(); aplicaMarca(); mudou(); } });
  const cta = h('input', { type: 'text', placeholder: CTA_PADRAO, oninput: () => mudou() });
  const fixas = h('input', { type: 'text', placeholder: 'Ex.: #aspra (entram em toda notícia deste cliente)', onchange: salvaFixas });
  const chapeu = h('input', { type: 'text', maxlength: 40, placeholder: 'Sai da 1ª tag', oninput: () => { chapeu.dataset.editado = '1'; desenha(); } });
  const tituloArte = h('input', { type: 'text', maxlength: 120, placeholder: 'Vazio = usa o título', oninput: () => { tituloArte.dataset.editado = tituloArte.value ? '1' : ''; desenha(); } });
  const destaque = h('input', { type: 'text', maxlength: 24, placeholder: 'Ex.: 50%, 5º sorteio (padrão da marca)', oninput: () => desenha() });
  const botao = h('input', { type: 'text', maxlength: 60, placeholder: 'Ex.: Associado, informe-se (padrão da marca)', oninput: () => desenha() });
  const assinatura = h('input', { type: 'text', maxlength: 80, placeholder: 'Ex.: Diretoria da ASPRA-MS (nota oficial)', oninput: () => desenha() });
  const localData = h('input', { type: 'text', maxlength: 80, placeholder: 'Ex.: Campo Grande-MS, 19 de dezembro de 2026', oninput: () => desenha() });
  const selMoldura = h('select', { onchange: () => desenha() }, h('option', { value: 'larga' }, 'Larga'), h('option', { value: 'retrato' }, 'Retrato (pessoa)'));
  const parcArq = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { st.parceiroSrc = await reduz(f, 600, 'image/png'); st.parceiro = await carregaImg(st.parceiroSrc); parcInfo.textContent = 'Logo do parceiro colocado (aparece no padrão da marca).'; desenha(); } catch { toast('Imagem inválida.', 'erro'); } } });
  const parcInfo = h('span', { class: 'dica' }, 'Convênios e parceiros: o logo vai num selo branco na arte.');
  // imagem de fundo (atrás de tudo, coberta pela cor da marca) — padrão da marca e nota oficial
  const fundoArq = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { st.fundoSrc = await reduz(f, 1400); st.fundo = await carregaImg(st.fundoSrc); fundoInfo.textContent = 'Imagem de fundo colocada. Use "Escurecer fundo" se o texto ficar difícil de ler.'; escurece.parentElement.hidden = false;
      desenha(); } catch { toast('Imagem inválida.', 'erro'); } } });
  const fundoInfo = h('span', { class: 'dica' }, 'Foto do local, do produto ou do evento atrás da arte (no padrão da marca e na nota oficial).');
  const escurece = h('input', { type: 'range', min: 0.35, max: 0.95, step: 0.01, value: 0.72, 'aria-label': 'Escurecer fundo', oninput: () => desenha() });
  // visual e lugar do logo
  const selVar = h('select', { 'aria-label': 'Visual da arte', onchange: () => desenha() }, h('option', { value: 'auto' }, 'Automático'), VARIACOES.map(v => h('option', { value: v.v }, v.r)));
  // qualidade do arquivo baixado: Instagram (1080 px, leve) ou alta (2160 px; no story = 4K 2160×3840), em PNG sem perda
  const selQual = h('select', { 'aria-label': 'Qualidade ao baixar' }, h('option', { value: '1' }, 'Instagram (1080 px)'), h('option', { value: '2' }, 'Alta / 4K (2160 px, PNG)'));
  const itens = h('input', { type: 'text', maxlength: 200, placeholder: 'Ex.: Convênios; Jurídico; Notícias (modelo Plataforma)', oninput: () => desenha() });
  const selPos = h('select', { 'aria-label': 'Lugar do logo', onchange: () => { st.logoLivre = null; pintaLivre(); desenha(); } }, h('option', { value: '' }, 'Padrão do cliente'), POSICOES_LOGO.map(v => h('option', { value: v.v }, v.r)));
  // roteiro do vídeo (reels)
  const roteiro = h('textarea', { rows: 7, class: 'ps-legenda', 'aria-label': 'Roteiro do vídeo', placeholder: 'Roteiro do vídeo: gancho, meio e fim.' });
  const blocoRoteiro = h('div', { class: 'nt-roteiro', hidden: true }, h('label', {}, h('span', { class: 'nt-rot' }, 'Roteiro do vídeo (reels)'), roteiro),
    h('div', { class: 'linha-btns' }, h('button', { class: 'btn mini sec', type: 'button', onclick: () => copia(roteiro.value, 'Roteiro copiado.') }, 'Copiar roteiro')));

  // ---------- prévia ----------
  const canvas = h('canvas', { class: 'ps-canvas nt-canvas', width: 1080, height: 1350, role: 'img', 'aria-label': 'Sugestão de imagem do post' });
  const palco = h('div', { class: 'nt-palco' }, canvas);
  const moldura = h('div', { class: 'ps-moldura' }, palco);
  // arrastar na prévia: pegou no logo, move o logo (fica livre); pegou em outro lugar, move a foto (ou a imagem de fundo)
  const tamLogo = h('input', { type: 'range', min: 0.08, max: 0.6, step: 0.01, value: 0.25, 'aria-label': 'Tamanho do logo', oninput: () => { if (st.logoLivre) { st.logoLivre.esc = +tamLogo.value; desenha(); } } });
  const blocoLivre = h('div', { class: 'nt-livre', hidden: true }, h('label', {}, 'Tamanho do logo', tamLogo),
    h('button', { class: 'btn mini sec', type: 'button', onclick: () => { st.logoLivre = null; pintaLivre(); desenha(); } }, 'Logo no lugar padrão'));
  const ctlLogo = controleLogo({ marca: () => marcaAtual(), logo: () => st.logo, formato: () => st.formato, le: () => st.logoLivre, poe: v => { st.logoLivre = v; desenha(); } });
  function pintaLivre() { if (fixo()) { blocoLivre.hidden = true; ctlLogo.pinta(); return; } blocoLivre.hidden = !st.logoLivre; if (st.logoLivre) tamLogo.value = st.logoLivre.esc; }
  canvas.style.touchAction = 'none';
  let arrasto = null;
  const ponto = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height }; };
  const dedos = new Map();
  const naArea = (p, r) => r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  const areaFoto = () => (canvas._camadas || []).find(c => c.k === 'imagem');
  // qual foto foi pega: na colagem, fora da 1ª área é a 2ª foto
  function pegaFoto(p) {
    const r = areaFoto();
    if (st.img2 && st.modelo === 'colagem' && r && !naArea(p, r)) { qualFoto.value = '2'; return { aj: st.ajuste2, w: canvas.width - r.w } ; }
    qualFoto.value = '1'; return { aj: st.ajuste, w: r ? r.w : canvas.width };
  }
  canvas.addEventListener('pointerdown', e => {
    dedos.set(e.pointerId, ponto(e));
    const p = ponto(e), lr = canvas._logoRectTodo || canvas._logoRect;
    if (dedos.size === 2 && arrasto && arrasto.tipo === 'foto') { const [a, b] = [...dedos.values()]; arrasto.pinca = { d: Math.hypot(a.x - b.x, a.y - b.y), z: Number(arrasto.alvo.zoom) || 1 }; canvas.setPointerCapture(e.pointerId); return; }
    if (naArea(p, lr && { x: lr.x - 20, y: lr.y - 20, w: lr.w + 40, h: lr.h + 40 })) {
      if (fixo() || !st.logoLivre) st.logoLivre = { x: (lr.x + lr.w / 2) / canvas.width, y: (lr.y + lr.h / 2) / canvas.height, esc: +(lr.w / canvas.width).toFixed(3), ...(fixo() ? { fx: 1 } : {}) };
      arrasto = { tipo: 'logo', p, ini: { ...st.logoLivre } }; pintaLivre();
    } else if (st.img) {
      const f = pegaFoto(p), alvo = f.aj;
      if (alvo.px == null) { alvo.px = 0; alvo.py = 0; delete alvo.x; delete alvo.y; }
      arrasto = { tipo: 'foto', p, alvo, w: f.w, ini: { ...alvo } }; pintaAj();
    } else if (st.fundo || st.tela) {
      arrasto = { tipo: 'fundo', p, alvo: st.ajusteFundo, ini: { ...st.ajusteFundo } };
    } else return;
    canvas.setPointerCapture(e.pointerId); canvas.classList.add('arrastando');
  });
  canvas.addEventListener('pointermove', e => {
    const lr = canvas._logoRectTodo || canvas._logoRect;
    if (!arrasto) { const p = ponto(e); canvas.style.cursor = naArea(p, lr) ? 'move' : (st.img || st.fundo ? 'grab' : ''); return; }
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, ponto(e));
    if (arrasto.pinca && dedos.size >= 2) { const [a, b] = [...dedos.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      arrasto.alvo.zoom = Math.max(0.3, Math.min(4, arrasto.pinca.z * d / Math.max(1, arrasto.pinca.d))); zoom.value = arrasto.alvo.zoom; desenha(); return; }
    const p = ponto(e), dx = p.x - arrasto.p.x, dy = p.y - arrasto.p.y;
    if (arrasto.tipo === 'logo') { st.logoLivre = { ...arrasto.ini, x: Math.min(1, Math.max(0, arrasto.ini.x + dx / canvas.width)), y: Math.min(1, Math.max(0, arrasto.ini.y + dy / canvas.height)) }; }
    else if (arrasto.tipo === 'foto') { arrasto.alvo.px = arrasto.ini.px + dx / arrasto.w; arrasto.alvo.py = arrasto.ini.py + dy / arrasto.w; }
    else { const lim = v => Math.max(-100, Math.min(100, Math.round(v))); arrasto.alvo.x = lim(arrasto.ini.x - dx / canvas.width * 250); arrasto.alvo.y = lim(arrasto.ini.y - dy / canvas.height * 250); }
    desenha();
  });
  const solta = e => { dedos.delete(e.pointerId); if (arrasto && dedos.size === 0) { arrasto = null; canvas.classList.remove('arrastando'); } else if (arrasto) arrasto.pinca = null; };
  canvas.addEventListener('wheel', e => { if (!st.img) return; e.preventDefault(); const p = ponto(e); pegaFoto(p); pintaAj(); passoZoom(e.deltaY < 0 ? 1.06 : 1 / 1.06); }, { passive: false });
  canvas.addEventListener('pointerup', solta); canvas.addEventListener('pointercancel', solta);
  const abas = h('div', { class: 'msg-abas ps-abas' }, Object.entries(FORMATOS_N).map(([k, f]) => h('button', { type: 'button', class: 'msg-aba' + (k === 'feed' ? ' on' : ''), 'data-f': k,
    onclick: () => poeFormato(k) }, f.r)));
  function poeFormato(k) { st.formato = FORMATOS_N[k] ? k : 'feed'; blocoRoteiro.hidden = !roteiro.value; guia.hidden = st.formato !== 'story' || !verGuia.checked;
    abas.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.f === st.formato)); moldura.classList.toggle('quad', st.formato === 'quadrado'); moldura.classList.toggle('story', st.formato === 'story'); desenha(); }
  const grupoClassico = h('optgroup', { label: 'Clássicos (antigos)' }, MODELOS.filter(m => m.classico).map(m => h('option', { value: m.v }, m.r)));
  const avisoFixo = h('p', { class: 'dica nt-fixo' });
  const selModelo = h('select', { 'aria-label': 'Modelo da arte', onchange: () => { st.modelo = selModelo.value; pintaClassico(); pintaAj(); desenha(); } },
    h('optgroup', { label: 'Padrão de agência' }, MODELOS.filter(m => !m.classico).map(m => h('option', { value: m.v }, m.r))),
    grupoClassico);
  // linha de apoio da arte (caixa normal) e conferência do padrão: até 25 palavras, título até 6, sem botão
  const apoio = h('input', { type: 'text', maxlength: 160, placeholder: 'Opcional: 1 linha curta embaixo do título', oninput: () => desenha() });
  const avisoPadrao = h('ul', { class: 'nt-avisos nt-padrao' });
  // guia da zona segura do story (o Instagram/WhatsApp cobre 250 px em cima e 340 px embaixo)
  const guia = h('div', { class: 'nt-guia', hidden: true, 'aria-hidden': 'true' }, h('span', { class: 'topo' }, 'Área coberta (nome do perfil)'), h('span', { class: 'base' }, 'Área coberta (responder, legenda)'));
  palco.append(guia);
  const verGuia = h('input', { type: 'checkbox', checked: true, onchange: () => { guia.hidden = st.formato !== 'story' || !verGuia.checked; } });
  // 2ª foto (modelo colagem)
  const img2Arq = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (f) poeImg2(f); } });
  async function poeImg2(arq) { try { st.img2Src = await reduz(arq, 1400); st.img2 = await carregaImg(st.img2Src); st.ajuste2 = { modo: 'preencher', zoom: 1, px: 0, py: 0 }; if (st.modelo !== 'colagem') { st.modelo = 'colagem'; selModelo.value = 'colagem'; } pintaAj(); desenha(); } catch { toast('Não consegui abrir essa imagem.', 'erro'); } }
  const leg = h('textarea', { rows: 12, class: 'ps-legenda', 'aria-label': 'Legenda do post', oninput: () => { st.legEditada = true; conferir(); } });
  const contLeg = h('div', { class: 'nt-contador' });
  const avisosLeg = h('ul', { class: 'nt-avisos' });
  const podeCompartilhar = !!(navigator.canShare && navigator.share);

  const historico = h('div', { class: 'cartoes ps-hist' });
  const filtroHist = h('select', { 'aria-label': 'Filtrar por situação', onchange: () => desenhaHist() }, h('option', { value: '' }, 'Todas'), STATUS.map(s => h('option', { value: s.v }, s.r)));

  const passo = (n, tit, ...filhos) => h('div', { class: 'cartao nt-passo' }, h('h3', {}, h('span', { class: 'nt-num' }, n), tit), ...filhos);

  el.append(
    h('p', { class: 'dica ps-intro' }, 'Preencha a notícia na ordem: título, texto, tags e imagem. O painel já sugere a imagem do post de feed com a identidade do cliente e a legenda dentro dos limites do Instagram (2.200 caracteres e 5 hashtags).'),
    h('div', { class: 'ps-grade' },
      h('section', { class: 'ps-col' },
        h('div', { class: 'cartao' },
          h('div', { class: 'ps-linha' }, h('label', { class: 'ps-marca' }, 'Cliente', selMarca),
            h('a', { class: 'btn sec', href: '#/midia/pesar', title: 'Logo, cores e WhatsApp de quem aprova ficam nas marcas (mesmas do robô de artes)' }, 'Marcas')),
          h('div', { class: 'linha-btns' }, h('button', { class: 'btn mini sec', type: 'button', onclick: exemplo }, 'Ver exemplo'), h('button', { class: 'btn mini sec', type: 'button', onclick: limparTudo }, 'Nova notícia'))),
        passo(1, 'Título', h('label', {}, h('span', { class: 'nt-rot' }, 'Título da notícia', contTit), titulo)),
        passo(2, 'Texto', h('label', {}, h('span', { class: 'nt-rot' }, 'Texto completo', contTxt), texto)),
        passo(3, 'Tags', chips, tagIn, infoTags),
        passo(4, 'Imagem',
          h('div', { class: 'linha-btns' }, h('button', { class: 'btn sec', type: 'button', onclick: () => imgArq.click() }, 'Escolher imagem'),
            h('button', { class: 'btn sec', type: 'button', onclick: async () => { const src = await escolheDoBanco(marcaAtual(), modal); if (src) poeImg(src); } }, 'Banco de imagens do cliente'),
            h('button', { class: 'btn mini sec', type: 'button', onclick: tiraImg }, 'Tirar imagem'), imgArq),
          h('div', { class: 'linha-btns' }, h('button', { class: 'btn mini sec', type: 'button', onclick: () => img2Arq.click() }, '2ª foto (colagem)'),
            h('button', { class: 'btn mini sec', type: 'button', onclick: async () => { const src = await escolheDoBanco(marcaAtual(), modal); if (src) poeImg2(src); } }, '2ª foto do banco'), img2Arq),
          imgInfo,
          h('div', { class: 'linha-btns nt-parc' }, h('button', { class: 'btn sec', type: 'button', onclick: () => parcArq.click() }, 'Logo do parceiro'),
            h('button', { class: 'btn mini sec', type: 'button', onclick: tiraParceiro }, 'Tirar logo'), parcArq),
          parcInfo,
          h('div', { class: 'linha-btns nt-parc so-classico' }, h('button', { class: 'btn sec', type: 'button', onclick: () => fundoArq.click() }, 'Imagem de fundo'),
            h('button', { class: 'btn mini sec', type: 'button', onclick: tiraFundo }, 'Tirar fundo'), fundoArq),
          fundoInfo, h('label', { hidden: true }, 'Escurecer fundo', escurece)),
        h('details', { class: 'ps-grupo nt-mais' }, h('summary', {}, 'Mais opções da arte'),
          h('div', { class: 'grade-form' },
            h('label', {}, 'Etiqueta na arte', chapeu),
            h('label', {}, 'Título na arte', tituloArte),
            h('label', {}, 'Destaque grande', destaque),
            h('label', { class: 'so-classico' }, 'Foto no padrão da marca', selMoldura),
            h('label', {}, 'Assinatura da nota', assinatura),
            h('label', {}, 'Local e data da nota', localData),
            h('label', { class: 'cheio' }, 'Itens da plataforma (separe por ;)', itens),
            h('label', {}, 'Chamada no fim da legenda', cta),
            h('label', { class: 'cheio' }, 'Hashtags fixas deste cliente', fixas)))),
      h('section', { class: 'ps-col ps-previa' },
        h('div', { class: 'cartao ps-fixo' },
          h('h3', {}, 'Sugestão de post'),
          abas,
          avisoFixo,
          h('label', {}, 'Modelo', selModelo),
          h('label', {}, 'Linha de apoio na arte', apoio),
          avisoPadrao,
          h('label', { class: 'nt-guia-op' }, verGuia, ' Mostrar zona segura do story'),
          h('div', { class: 'grade-form' }, h('label', { class: 'so-classico' }, 'Visual', selVar), h('label', { class: 'so-livre' }, 'Lugar do logo', selPos)),
          blocoFumaca,
          moldura,
          ctlLogo.el,
          ajustes,
          h('p', { class: 'dica nt-arraste so-livre' }, 'Dica: arraste o logo para mudar de lugar.'),
          blocoLivre,
          h('label', { class: 'nt-qual' }, 'Qualidade ao baixar', selQual),
          h('div', { class: 'linha-btns' },
            h('button', { class: 'btn pri', type: 'button', onclick: baixar }, 'Baixar imagem'),
            podeCompartilhar ? h('button', { class: 'btn wa', type: 'button', onclick: compartilhar }, 'Compartilhar') : null,
            h('button', { class: 'btn mini sec', type: 'button', onclick: outroModelo }, 'Outra sugestão')),
          blocoRoteiro,
          h('label', {}, h('span', { class: 'nt-rot' }, 'Legenda sugerida', contLeg), leg),
          avisosLeg,
          h('div', { class: 'linha-btns' },
            h('button', { class: 'btn sec', type: 'button', onclick: () => copia(leg.value, 'Legenda copiada.') }, 'Copiar legenda'),
            h('button', { class: 'btn mini sec', type: 'button', onclick: () => { st.legEditada = false; atualizaLegenda(); } }, 'Refazer legenda')),
          h('div', { class: 'linha-btns nt-salvar' },
            h('button', { class: 'btn sec', type: 'button', onclick: () => salvar('rascunho') }, 'Salvar'),
            h('button', { class: 'btn pri', type: 'button', onclick: () => salvar('aguardando', true) }, 'Enviar para aprovação'))))),
    h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Notícias'), filtroHist),
    historico);

  const colar = e => {
    if (!el.isConnected) return removeEventListener('paste', colar);
    const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
    if (item) { e.preventDefault(); poeImg(item.getAsFile()); }
  };
  addEventListener('paste', colar);

  // ---------- funções ----------
  const marcaAtual = () => marcas.find(m => m.id === st.marcaId) || marcas[0] || {};
  const fixo = () => travado(marcaAtual());
  // padrão fixo: some tudo o que mexe em logo, visual e modelos antigos; ficam o texto e a foto
  function pintaFixo() {
    const f = fixo(), m = marcaAtual();
    ctlLogo.el.hidden = !f || !m.logo;
    if (f) { pintaLivre(); st.modelo = modeloFixo(st.modelo, !!(st.img || st.fundo)); selModelo.value = st.modelo; }
    pintaFumaca();
    grupoClassico.hidden = f; grupoClassico.disabled = f;
    el.querySelectorAll('.so-livre').forEach(x => { x.hidden = f; });
    limpa(avisoFixo).append(...(f ? [h('strong', {}, `Padrão fixo${m.nome ? ' de ' + m.nome : ''}: `), 'cores, letras e o desenho da logo não mudam. Troque o texto e a foto, escolha o grau do esfumaçado e o lugar da logo.'] : ['Padrão liberado neste cliente. ', h('a', { href: '#/midia/marcas' }, 'Travar em Biblioteca de marcas')]));
  }
  const noticia = () => ({ titulo: titulo.value, texto: texto.value, tags: st.tags, cta: cta.value.trim() || (st.modeloPost ? '' : CTA_PADRAO) });
  const regrasMarca = () => ({ hashtags: marcaAtual().hashtags_noticias || '' });

  function aplicaMarca() { fixas.value = marcaAtual().hashtags_noticias || ''; st.logoDe = ''; pintaTags(); pintaFixo(); }
  async function salvaFixas() {
    const m = marcaAtual(); if (!m.id) return;
    const v = fixas.value.trim();
    try { await q(sb.from(T_MARCAS).update({ hashtags_noticias: v }).eq('id', m.id)); m.hashtags_noticias = v; pintaTags(); mudou(); }
    catch (e) { toast('Não consegui salvar as hashtags: ' + e.message, 'erro'); }
  }

  function addTags(t) {
    const novas = separaTags(t);
    tagIn.value = '';
    if (!novas.length) return;
    for (const n of novas) if (!st.tags.some(x => hashtag(x) === hashtag(n))) st.tags.push(n);
    pintaTags(); mudou();
  }
  function pintaTags() {
    const { usadas } = montaHashtags(st.tags, marcaAtual().hashtags_noticias || '');
    limpa(chips).append(...st.tags.map((t, i) => h('span', { class: 'nt-chip' + (usadas.includes(hashtag(t)) ? '' : ' fora') }, hashtag(t),
      h('button', { type: 'button', 'aria-label': 'Tirar ' + t, onclick: () => { st.tags.splice(i, 1); pintaTags(); mudou(); } }, '×'))));
    const fixasN = montaHashtags([], marcaAtual().hashtags_noticias || '', 99).usadas.length;
    infoTags.textContent = `As tags viram hashtags na legenda. O Instagram aceita ${LIMITE_HASHTAGS} por post` + (fixasN ? ` (${fixasN} fixa${fixasN > 1 ? 's' : ''} do cliente entra${fixasN > 1 ? 'm' : ''} antes das suas).` : '.') +
      (st.tags.length + fixasN > LIMITE_HASHTAGS ? ' As riscadas ficam de fora.' : '');
    if (!chapeu.dataset.editado) chapeu.value = st.tags[0] || '';
  }

  async function poeImg(arq) {
    try {
      if (await pareceIA(arq)) toast(AVISO_IA, 'erro');
      st.imgSrc = await reduz(arq, 1400);
      st.img = await carregaImg(st.imgSrc);
      st.ajuste = { modo: 'preencher', zoom: 1, px: 0, py: 0 }; qualFoto.value = '1'; pintaAj();
      imgInfo.textContent = 'Foto colocada. Arraste na arte para enquadrar ou use "Mostrar inteira".';
      if (['texto', 'tipografico'].includes(st.modelo)) { st.modelo = 'tela-cheia'; selModelo.value = 'tela-cheia'; }
      desenha();
    } catch { toast('Não consegui abrir essa imagem.', 'erro'); }
  }
  function tiraFundo() { st.fundo = null; st.fundoSrc = ''; escurece.parentElement.hidden = true; fundoInfo.textContent = 'Sem imagem de fundo.'; desenha(); }
  function tiraParceiro() { st.parceiro = null; st.parceiroSrc = ''; parcInfo.textContent = 'Sem logo de parceiro.'; desenha(); }
  function tiraImg() { st.img = null; st.imgSrc = ''; st.img2 = null; st.img2Src = ''; pintaAj(); imgInfo.textContent = 'Sem foto: a arte sai no modelo tipográfico (cor sólida da marca).'; desenha(); }
  function outroModelo() {
    // no padrão da marca, "Outra sugestão" troca o visual (ondas, diagonal, moldura...)
    if (st.modelo === 'marca') { const l = visuaisDa(marcaAtual()); const i = l.indexOf(selVar.value); selVar.value = l[(i + 1) % l.length]; desenha(); return; }
    const ops = MODELOS.filter(m => !m.classico && m.v !== 'plataforma' && (st.img || !m.foto));
    const i = ops.findIndex(m => m.v === st.modelo);
    st.modelo = ops[(i + 1) % ops.length].v; selModelo.value = st.modelo; desenha();
  }

  function atualizaLegenda() {
    if (!st.legEditada) {
      const r = geraLegenda(noticia(), regrasMarca());
      leg.value = titulo.value.trim() ? r.legenda : '';
      st.cortado = r.cortado;
    }
    conferir();
  }
  function conferir() {
    const c = confere(leg.value);
    limpa(contLeg).append(
      h('span', { class: c.caracteres > LIMITE_LEGENDA ? 'ruim' : '' }, `${c.caracteres.toLocaleString('pt-BR')}/${LIMITE_LEGENDA.toLocaleString('pt-BR')}`),
      h('span', { class: c.hashtags > LIMITE_HASHTAGS ? 'ruim' : '' }, `${c.hashtags}/${LIMITE_HASHTAGS} hashtags`));
    const av = [...c.avisos];
    if (!st.legEditada && st.cortado) av.unshift('O texto era maior que o limite: a legenda traz um resumo. O texto completo fica no link.');
    limpa(avisosLeg).append(...av.map(a => h('li', {}, a)));
  }
  function mudou() { atualizaLegenda(); desenha(); }

  async function logoDaMarca() {
    const m = marcaAtual();
    if (st.logoDe === (m.id + (m.logo || '').length)) return st.logo;
    st.logoDe = m.id + (m.logo || '').length;
    st.logo = m.logo ? await carregaImg(m.logo).catch(() => null) : null;
    if (st.logo && m.logo_fundo !== 'branco' && m.logo_fundo !== 'nenhum') m.logo_escuro = logoEscuro(st.logo);
    return st.logo;
  }
  // tela da plataforma do cliente (modelo Plataforma): imagem cadastrada na marca
  async function telaDaMarca() {
    const m = marcaAtual(), src = st.modelo === 'plataforma' ? (m.plataforma_img || '') : '';
    if (st.telaDe !== src) { st.telaDe = src; st.tela = src ? await carregaImg(src).catch(() => null) : null; }
    return st.tela;
  }
  async function desenhaEm(cv, formato = st.formato, escala = 1) {
    await carregaFontes();
    const logo = await logoDaMarca(), tela = await telaDaMarca();
    return desenhaNoticia({ canvas: cv, formato, modelo: st.modelo, titulo: tituloArte.value.trim() || titulo.value.trim(), chapeu: chapeu.value, subtitulo: apoio.value.trim() || (['marca', 'editorial'].includes(st.modelo) && st.modeloPost ? '' : primeiraFrase(texto.value)), imagem2: st.img2,
      marca: marcaAtual(), logo, imagem: st.img, ajuste: st.ajuste, ajuste2: st.ajuste2, destaque: destaque.value, botao: botao.value, parceiro: st.parceiro, moldura: selMoldura.value,
      fundo: st.fundo, ajusteFundo: st.ajusteFundo, escurece: +escurece.value, fumaca: st.fumaca, variacao: selVar.value, logoPos: selPos.value || '', logoLivre: st.logoLivre, tela, itens: itens.value || marcaAtual().plataforma_itens || '', escala,
      corpo: texto.value, assinatura: assinatura.value.trim() || assinaturaPadrao(), local_data: localData.value.trim() || localPadrao() });
  }
  function assinaturaPadrao() { const m = marcaAtual(); return 'Diretoria da ' + (m.sigla || m.nome || 'entidade'); }
  function localPadrao() { const m = marcaAtual(); const d = new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }); return (m.cidade ? m.cidade + ', ' : '') + d;
  }
  let pedido = 0;
  function desenha() { const n = ++pedido; requestAnimationFrame(async () => { if (n === pedido) { pintaFixo(); await desenhaEm(canvas); pintaPadrao(); if (fixo()) ctlLogo.pinta(); pintaClassico(); } }); }
  function pintaClassico() { const c = !fixo() && !!MODELOS.find(m => m.v === st.modelo)?.classico; el.querySelectorAll('.so-classico').forEach(x => { x.hidden = !c; }); fundoInfo.hidden = !c; }
  function pintaPadrao() {
    const classico = MODELOS.find(m => m.v === st.modelo)?.classico;
    const av = conferePadrao({ titulo: tituloArte.value.trim() || titulo.value.trim(), apoio: apoio.value.trim() || (st.modeloPost ? '' : primeiraFrase(texto.value)), modelo: st.modelo, imagem: !!st.img });
    if (classico) av.unshift('Modelo clássico: fora do padrão novo de agência.');
    limpa(avisoPadrao).append(...av.map(t => h('li', {}, t)));
  }

  const paraBlob = (cv, tipo = 'image/jpeg') => new Promise(ok => cv.toBlob(ok, tipo, 0.92));
  const nomeArq = () => `noticia-${slug(titulo.value)}-${st.formato}.jpg`;
  async function baixar() {
    if (!titulo.value.trim()) return toast('Escreva o título primeiro.', 'erro');
    const esc = +selQual.value || 1;
    const url = URL.createObjectURL(await paraBlob(await desenhaEm(document.createElement('canvas'), st.formato, esc), esc > 1 ? 'image/png' : 'image/jpeg'));
    baixa(url, esc > 1 ? nomeArq().replace(/\.jpg$/, `-${esc > 1 ? (st.formato === 'story' ? '4k' : 'alta') : ''}.png`) : nomeArq()); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  async function compartilhar() {
    if (!titulo.value.trim()) return toast('Escreva o título primeiro.', 'erro');
    const arq = new File([await paraBlob(await desenhaEm(document.createElement('canvas')))], nomeArq(), { type: 'image/jpeg' });
    try {
      // a legenda vai copiada: o Instagram não aceita texto junto com a imagem compartilhada
      try { await navigator.clipboard.writeText(leg.value); toast('Legenda copiada. É só colar no Instagram.'); } catch { }
      if (navigator.canShare({ files: [arq] })) await navigator.share({ files: [arq] });
      else toast('Este aparelho não compartilha imagens. Use Baixar.', 'erro');
    } catch (e) { if (e.name !== 'AbortError') toast('Não consegui compartilhar.', 'erro'); }
  }
  async function miniatura() {
    const cv = await desenhaEm(document.createElement('canvas'));
    const c = document.createElement('canvas'); c.width = 324; c.height = Math.round(324 * cv.height / cv.width);
    c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  }
  async function salvar(status, avisar = false) {
    if (!titulo.value.trim()) return toast('Escreva o título primeiro.', 'erro');
    const c = confere(leg.value);
    if (status === 'aguardando' && !c.ok && !await confirma('A legenda passou do limite do Instagram (' + c.avisos.slice(0, 2).join(' ') + ') Enviar assim mesmo?')) return;
    const m = marcaAtual();
    const reg = { marca_id: m.id || null, marca_nome: m.nome || '', titulo: titulo.value.trim(), texto: texto.value, tags: st.tags, imagem: st.imgSrc ? await reduz(st.imgSrc, 1080, 'image/jpeg', 0.8) : null,
      ajuste: st.ajuste, modelo: st.modelo, formato: st.formato, modelo_post: st.modeloPost || null, chapeu: chapeu.value.trim(), cta: cta.value.trim(), legenda: leg.value,
      titulo_arte: tituloArte.value.trim(), destaque: destaque.value.trim(), botao: botao.value.trim(), moldura: selMoldura.value, assinatura: assinatura.value.trim(), local_data: localData.value.trim(),
      fundo: st.fundoSrc ? await reduz(st.fundoSrc, 1080, 'image/jpeg', 0.75) : null, escurece: +escurece.value, fumaca: grauFumaca(st.fumaca, m), variacao: selVar.value, logo_pos: selPos.value, logo_livre: travado(m) ? lugarParaSalvar(st.logoLivre, m, st.formato) : st.logoLivre, ajuste_fundo: st.ajusteFundo, itens: itens.value.trim(), apoio: apoio.value.trim(), imagem2: st.img2Src ? await reduz(st.img2Src, 1080, 'image/jpeg', 0.8) : null, roteiro: roteiro.value, parceiro: st.parceiroSrc || null, status, miniatura: await miniatura() };
    try {
      const salvo = st.id ? await q(sb.from(T_NOT).update(reg).eq('id', st.id).select().single()) : await q(sb.from(T_NOT).insert(reg).select().single());
      st.id = salvo.id;
      await aposSalvar(T_NOT, salvo).catch(e => toast(e.message, 'erro'));
      toast(status === 'aguardando' ? 'Enviada para aprovação.' : 'Notícia salva.');
      if (avisar && m.aprovador) {
        const link = waLink(m.aprovador, `Post de notícia para aprovação (${m.nome}): ${reg.titulo}. Está no painel em Mídia.\n\n${leg.value}`);
        if (link) window.open(link, '_blank', 'noopener');
      }
      await carregaLista();
    } catch (e) {
      toast(/quota|exceed/i.test(e.message) ? 'Memória do navegador cheia. Apague notícias antigas ou use uma imagem menor.' : 'Não consegui salvar: ' + e.message, 'erro');
    }
  }
  function limparTudo() {
    titulo.value = ''; texto.value = ''; cta.value = ''; chapeu.value = ''; delete chapeu.dataset.editado;
    tituloArte.value = ''; delete tituloArte.dataset.editado; destaque.value = ''; botao.value = ''; selMoldura.value = 'larga'; assinatura.value = ''; localData.value = ''; roteiro.value = ''; selVar.value = 'auto'; selPos.value = ''; itens.value = ''; apoio.value = ''; st.logoLivre = null; pintaLivre(); tiraFundo(); st.parceiro = null; st.parceiroSrc = ''; parcInfo.textContent = 'Convênios e parceiros: o logo vai num selo branco na arte.';
    st.tags = []; st.id = null; st.fumaca = null; st.modeloPost = null; st.legEditada = false; tiraImg(); pintaTags();
    titulo.dispatchEvent(new Event('input')); texto.dispatchEvent(new Event('input')); titulo.focus();
  }
  function exemplo() {
    limparTudo();
    titulo.value = EXEMPLO.titulo; texto.value = EXEMPLO.texto; st.tags = [...EXEMPLO.tags]; pintaTags();
    titulo.dispatchEvent(new Event('input')); texto.dispatchEvent(new Event('input'));
  }
  async function abrir(n) {
    limparTudo();
    st.id = n.id; st.modeloPost = n.modelo_post || null;
    if (n.marca_id && marcas.some(m => m.id === n.marca_id)) { st.marcaId = n.marca_id; selMarca.value = n.marca_id; aplicaMarca(); }
    titulo.value = n.titulo || ''; texto.value = n.texto || ''; cta.value = n.cta || ''; st.tags = [...(n.tags || [])];
    chapeu.value = n.chapeu || ''; if (n.chapeu) chapeu.dataset.editado = '1';
    tituloArte.value = n.titulo_arte || ''; if (n.titulo_arte) tituloArte.dataset.editado = '1'; else delete tituloArte.dataset.editado; destaque.value = n.destaque || ''; botao.value = n.botao || ''; selMoldura.value = n.moldura || 'larga';
    assinatura.value = n.assinatura || ''; localData.value = n.local_data || ''; roteiro.value = n.roteiro || ''; selVar.value = n.variacao || 'auto'; selPos.value = n.logo_pos || ''; itens.value = n.itens || ''; apoio.value = n.apoio || '';
    if (n.imagem2) { st.img2Src = n.imagem2; st.img2 = await carregaImg(n.imagem2).catch(() => null); }
    st.logoLivre = fixo() ? n.logo_livre || { rodape: true } : n.logo_livre?.x != null ? n.logo_livre : null; st.ajusteFundo = n.ajuste_fundo || { zoom: 1, x: 0, y: 0 }; pintaLivre();
    st.fumaca = n.fumaca ?? FUMACA; // post de antes do grau existir fica na medida em que foi visto
    if (n.escurece) escurece.value = n.escurece;
    if (n.fundo) { st.fundoSrc = n.fundo; st.fundo = await carregaImg(n.fundo).catch(() => null); escurece.parentElement.hidden = !st.fundo; } else tiraFundo();
    if (n.parceiro) { st.parceiroSrc = n.parceiro; st.parceiro = await carregaImg(n.parceiro).catch(() => null); }
    poeFormato(n.formato || 'feed');
    st.modelo = n.modelo || 'tipografico'; selModelo.value = st.modelo;
    if (n.imagem) { st.imgSrc = n.imagem; st.img = await carregaImg(n.imagem).catch(() => null); st.ajuste = n.ajuste || { modo: 'preencher', zoom: 1, px: 0, py: 0 }; pintaAj(); }
    pintaTags();
    contTit.textContent = `${conta(titulo.value)}/160`; contTxt.textContent = `${conta(texto.value).toLocaleString('pt-BR')} caracteres`;
    leg.value = n.legenda || ''; st.legEditada = !!n.legenda;
    conferir(); desenha(); el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- lista ----------
  function desenhaHist() {
    const f = filtroHist.value;
    const vis = lista.filter(n => !f || n.status === f);
    if (!vis.length) { limpa(historico).append(h('p', { class: 'vazio' }, lista.length ? 'Nada com esse filtro.' : 'Nenhuma notícia salva ainda.')); return; }
    limpa(historico).append(...vis.map(n => {
      const S = stt(n.status);
      return h('article', { class: 'cartao ps-item' },
        n.miniatura ? h('img', { src: n.miniatura, alt: 'Post: ' + n.titulo, width: 324, height: n.formato === 'quadrado' ? 324 : 405, loading: 'lazy', class: n.formato === 'quadrado' ? 'quad' : '' }) : null,
        h('header', {}, h('h3', {}, n.titulo), h('small', {}, [n.marca_nome, dataHoraBR(n.criado_em)].filter(Boolean).join(' · '))),
        h('div', { class: 'msg-etqs' }, h('span', { class: 'tag', style: { '--c': S.c } }, S.r)),
        h('div', { class: 'linha-btns' },
          h('button', { class: 'btn mini sec', type: 'button', onclick: () => abrir(n) }, 'Abrir'),
          n.status !== 'aprovada' && n.status !== 'postada' ? h('button', { class: 'btn mini pri', type: 'button', onclick: () => muda(n, 'aprovada') }, 'Aprovar') : null,
          n.status === 'aprovada' ? h('button', { class: 'btn mini sec', type: 'button', onclick: () => muda(n, 'postada') }, 'Marcar postada') : null,
          n.status === 'aguardando' ? h('button', { class: 'btn mini perigo', type: 'button', onclick: () => muda(n, 'recusada') }, 'Recusar') : null,
          h('button', { class: 'btn mini perigo', type: 'button', onclick: async () => { if (await confirma(`Excluir a notícia "${n.titulo}"?`)) { await q(sb.from(T_NOT).delete().eq('id', n.id)); carregaLista(); } } }, 'Excluir')));
    }));
  }
  async function muda(n, status) { await q(sb.from(T_NOT).update({ status }).eq('id', n.id)); toast(stt(status).r + '.'); carregaLista(); }
  async function carregaLista() {
    try { lista = await q(sb.from(T_NOT).select('*').order('criado_em', { ascending: false }).limit(60)); desenhaHist(); }
    catch (e) { erroEm(historico, e); }
  }
  async function carregaMarcas() {
    marcas = await buscaMarcas();
    limpa(selMarca).append(...marcas.map(m => h('option', { value: m.id }, m.nome)));
    const salva = sessionStorage.getItem('midia-marca');
    st.marcaId = marcas.some(m => m.id === salva) ? salva : (marcas[0]?.id || ''); selMarca.value = st.marcaId;
  }

  // ---------- início ----------
  carregando(historico);
  try {
    await carregaMarcas();
    aplicaMarca(); pintaTags(); atualizaLegenda(); poeFormato(st.formato);
    await carregaLista();
    // vindo de Posts padrão (modelo preenchido) ou da fila de aprovação (abrir um post)
    const pre = sessionStorage.getItem('midia-preenche'); sessionStorage.removeItem('midia-preenche');
    const abrirId = sessionStorage.getItem('midia-abrir'); sessionStorage.removeItem('midia-abrir');
    if (pre) {
      const p = JSON.parse(pre);
      titulo.value = p.titulo || ''; texto.value = p.texto || ''; st.tags = [...(p.tags || [])];
      if (p.chapeu) { chapeu.value = p.chapeu; chapeu.dataset.editado = '1'; }
      st.modeloPost = p.modelo_post || null; if (p.modelo) { st.modelo = p.modelo; selModelo.value = p.modelo; }
      tituloArte.value = p.titulo_arte && p.titulo_arte !== p.titulo ? p.titulo_arte : ''; delete tituloArte.dataset.editado; destaque.value = p.destaque || ''; botao.value = p.botao || ''; selMoldura.value = p.moldura || 'larga';
      if (p.foto) { await poeImg(p.foto); st.modelo = p.modelo || st.modelo; selModelo.value = st.modelo; }
      if (p.foto2) await poeImg2(p.foto2).then(() => { st.modelo = p.modelo || st.modelo; selModelo.value = st.modelo; });
      if (p.roteiro) roteiro.value = p.roteiro; if (p.variacao) selVar.value = p.variacao; if (p.itens) itens.value = p.itens;
      if (p.formato) poeFormato(p.formato);
      if (p.pedeParceiro || p.pedeFoto || p.destaque || p.botao) el.querySelector('.nt-mais').open = true;
      if (p.pedeParceiro) parcInfo.textContent = 'Este modelo pede o logo do parceiro: clique em "Logo do parceiro".';
      if (p.pedeFoto) imgInfo.textContent = 'Este modelo fica melhor com foto: clique em "Escolher imagem".';
      pintaTags(); titulo.dispatchEvent(new Event('input')); texto.dispatchEvent(new Event('input'));
      toast('Modelo aplicado. Ajuste o texto e, se quiser, coloque uma imagem.');
    } else if (abrirId) { const n = lista.find(x => x.id === abrirId); if (n) abrir(n); }
  } catch (e) { erroEm(el, e); }
}
