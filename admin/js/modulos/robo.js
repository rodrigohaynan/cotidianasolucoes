// Mídia > Robô do WhatsApp: simula o que o robô faz com uma mensagem do cliente e configura o robô
// (senha do painel, modo de cada cliente: fila ou devolver direto, envio das marcas).
import { sb, q } from '../supa.js';
import { h, limpa, toast, copia } from '../ui.js';
import { carregaFontes } from '../fontes-arte.js';
import { carregaMarcas } from '../noticias/marcas.js';
import { achaMarca } from '../pesar/extrai.js';
import { gerarPost, ePedido } from '../robo/gera.js';
import { MODOS, chave, salvaChave, buscaPedidos, enviaMarcas } from '../robo/sinc.js';

const EXEMPLOS = [
  'Oi Guilherme, tudo bem? Gui, preciso que crie um post de um novo convênio para o Instagram. Convênio com a Farmácia São Bento, 15% de desconto em medicamentos.',
  'Gui, preciso que crie um post para nota de repúdio contra a falta de reajuste dos praças. A categoria está há 3 anos sem reposição salarial.',
  'Bom dia! Pode fazer um convite para a confraternização de fim de ano? Dia 20/12 às 19h no Clube dos Oficiais.',
  'Faleceu hoje o associado Cb PM José Ramos, 58 anos. Velório na Capela Pax a partir das 14h. Sepultamento amanhã às 9h no Cemitério Santo Amaro.',
  'Gui, faz uma arte parabenizando os 189 novos sargentos BM pela formatura.',
  'Precisamos de um comunicado sobre o atendimento do jurídico. A partir de segunda o atendimento será só com agendamento pelo WhatsApp.',
  'Consegue fazer um post do 12º sorteio semanal? Prêmio: 1 par de ingressos de cinema com o parceiro Cine Max. Sorteio dia 19/12.',
  'Gui, faz um reels sobre os direitos do praça na reserva remunerada. Vamos gravar o vídeo com o advogado do jurídico.',
  'Precisamos de uma nota oficial sobre as mensagens falsas que estão circulando no WhatsApp. A ASPRA-MS não está cobrando nenhuma taxa extra dos associados.',
];
const carregaImg = src => new Promise((ok, falha) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; });
const novoCanvas = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
const lerArq = f => new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = falha; r.readAsDataURL(f); });
async function reduz(src, max = 1080) {
  const img = await carregaImg(src); const e = Math.min(1, max / Math.max(img.width, img.height));
  const c = novoCanvas(Math.round(img.width * e), Math.round(img.height * e)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.82);
}

export async function render(el) {
  carregaFontes();
  let marcas = [];
  let ultimo = null; // último resultado simulado
  let fotoSrc = '';

  // ---------- simulador ----------
  const selMarca = h('select', { 'aria-label': 'Cliente' });
  const msg = h('textarea', { rows: 5, placeholder: 'Cole ou escreva a mensagem como o cliente mandaria no WhatsApp…' });
  const fotoArq = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' }, onchange: async e => { const f = e.target.files[0]; if (f) { fotoSrc = await reduz(await lerArq(f)); fotoInfo.textContent = 'Foto anexada (como se viesse junto na mensagem).'; } e.target.value = ''; } });
  const fotoInfo = h('span', { class: 'dica' }, 'Sem foto.');
  const resultado = h('div', { class: 'rb-resultado' });
  const exemplos = h('div', { class: 'rb-exemplos' }, h('small', {}, 'Exemplos:'), EXEMPLOS.map((t, i) => h('button', { type: 'button', class: 'chip botao', title: t, onclick: () => { msg.value = t; simula(); } }, ['Convênio', 'Repúdio', 'Convite', 'Pesar', 'Parabéns', 'Comunicado', 'Sorteio', 'Reels', 'Nota oficial'][i])));

  // ---------- configuração ----------
  const senha = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Senha definida na hospedagem (PAINEL_CHAVE)', value: chave() });
  const situacao = h('p', { class: 'dica', role: 'status' });
  const listaModos = h('div', { class: 'rb-modos' });

  el.append(
    h('p', { class: 'dica ps-intro' }, 'Quando um cliente pede um post no WhatsApp da empresa ("gui, cria um post do novo convênio...", "nota de repúdio sobre...", "faleceu o associado..."), o robô entende o pedido e monta o post modelo na marca do cliente. Teste aqui como ele responde.'),
    h('div', { class: 'rb-grade' },
      h('section', { class: 'cartao rb-sim' },
        h('h3', {}, 'Simular mensagem do cliente'),
        h('label', {}, 'Cliente', selMarca),
        h('label', {}, 'Mensagem', msg), exemplos,
        h('div', { class: 'linha-btns' },
          h('button', { class: 'btn pri', type: 'button', onclick: simula }, 'Ver o que o robô faria'),
          h('button', { class: 'btn mini sec', type: 'button', onclick: () => fotoArq.click() }, 'Anexar foto'), fotoInfo, fotoArq),
        resultado),
      h('section', { class: 'cartao rb-config' },
        h('h3', {}, 'Ligação com o WhatsApp'),
        h('label', {}, 'Senha do robô', senha),
        h('div', { class: 'linha-btns' },
          h('button', { class: 'btn sec', type: 'button', onclick: () => { salvaChave(senha.value); testa(); } }, 'Salvar e testar'),
          h('button', { class: 'btn sec', type: 'button', onclick: buscarAgora }, 'Buscar pedidos agora')),
        situacao,
        h('h3', {}, 'O que fazer com os pedidos de cada cliente'),
        listaModos,
        h('div', { class: 'linha-btns' }, h('button', { class: 'btn pri', type: 'button', onclick: mandarMarcas }, 'Enviar marcas e modos para o robô')),
        h('p', { class: 'dica' }, 'Envie de novo sempre que mudar logo, cores ou o modo de algum cliente. Na fila, o robô responde ao cliente que recebeu o pedido; o post aprovado volta para ele pelo botão "Enviar ao cliente" (grátis até 24 horas depois da última mensagem dele).'))));

  const marcaEscolhida = () => marcas.find(m => m.id === selMarca.value) || null;

  async function simula() {
    const t = msg.value.trim();
    if (!t) { msg.focus(); return; }
    await carregaFontes();
    const marca = marcaEscolhida() || achaMarca(t, marcas) || marcas[0] || {};
    const [logo, imagem] = await Promise.all([carregaImg(marca.logo).catch(() => null), carregaImg(fotoSrc).catch(() => null)]);
    const r = gerarPost({ texto: t, marca, logo, imagem, novoCanvas });
    ultimo = { r, marca };
    const pedido = ePedido(t);
    const modo = MODOS.find(m => m.v === (marca.modo_robo || 'fila'));
    limpa(resultado).append(...[
      h('div', { class: 'rb-diag' + (pedido ? '' : ' nao') },
        pedido ? [h('strong', {}, r.pedido.nomeTipo), ` · cliente ${marca.nome || '—'} · ${(modo.d || modo.r).toLowerCase()}`]
          : h('strong', {}, 'O robô ignoraria esta mensagem (não parece um pedido de post).')),
      r.pedido.faltando.length ? h('p', { class: 'ps-aviso alerta' }, 'Faltou na mensagem: ' + r.pedido.faltando.join(', ') + '. O robô pede para o cliente completar.') : null,
      h('div', { class: 'rb-artes' }, Object.entries(r.artes).map(([f, c]) => { c.classList.add('rb-canvas', f); return c; })),
      h('label', {}, 'Legenda', h('textarea', { rows: 7, readonly: true }, r.legenda)),
      h('div', { class: 'linha-btns' },
        h('button', { class: 'btn pri', type: 'button', onclick: () => salvar('aguardando') }, 'Pôr na fila de aprovação'),
        h('button', { class: 'btn sec', type: 'button', onclick: () => salvar('rascunho', true) }, 'Abrir no editor'),
        h('button', { class: 'btn mini sec', type: 'button', onclick: () => copia(r.legenda, 'Legenda copiada.') }, 'Copiar legenda'))].filter(Boolean));
  }

  async function salvar(status, abrir = false) {
    if (!ultimo) return;
    const { r, marca } = ultimo;
    const mini = novoCanvas(324, 405); mini.getContext('2d').drawImage(r.artes.feed, 0, 0, 324, 405);
    const reg = { ...r.registro, marca_id: marca.id || null, marca_nome: marca.nome || '', status, origem: 'simulador', miniatura: mini.toDataURL('image/jpeg', 0.72) };
    if (fotoSrc) reg[r.tabela === 'crm_artes' ? 'foto' : 'imagem'] = fotoSrc;
    try {
      const salvo = await q(sb.from(r.tabela).insert(reg).select().single());
      if (abrir) { sessionStorage.setItem('midia-abrir', salvo.id); location.hash = '#/midia/' + (r.tabela === 'crm_artes' ? 'pesar' : 'noticias'); }
      else toast('Na fila de aprovação.');
    } catch (e) { toast('Não consegui salvar: ' + e.message, 'erro'); }
  }

  async function testa() {
    if (!chave()) { situacao.textContent = 'Sem senha: os pedidos do WhatsApp não chegam neste painel.'; return; }
    situacao.textContent = 'Testando…';
    try { const n = await buscaPedidos(); situacao.textContent = `Ligado ✅ ${n ? n + ' pedido(s) novo(s) foram para a fila.' : 'Nenhum pedido novo.'}`; }
    catch (e) { situacao.textContent = e.status === 404 ? 'O robô ainda não está publicado neste endereço.' : e.message; }
  }
  async function buscarAgora() { await testa(); }

  function pintaModos() {
    limpa(listaModos).append(...marcas.filter(m => !/^modelo gen/i.test(m.nome || '')).map(m => {
      const s = h('select', { 'aria-label': 'Modo de ' + m.nome, onchange: async () => {
        try { await q(sb.from('crm_artes_marcas').update({ modo_robo: s.value }).eq('id', m.id)); m.modo_robo = s.value; toast('Salvo. Clique em "Enviar marcas" para o robô usar.'); }
        catch (e) { toast(e.message, 'erro'); }
      } }, MODOS.map(o => h('option', { value: o.v, title: o.d }, o.r)));
      s.value = m.modo_robo || 'fila';
      return h('label', { class: 'rb-modo' }, h('span', {}, m.nome), s);
    }));
  }
  async function mandarMarcas() {
    if (!chave()) return toast('Salve a senha do robô primeiro.', 'erro');
    try { const r = await enviaMarcas(marcas); toast(`Robô atualizado com ${r.total} marca(s).`); }
    catch (e) { toast(e.message, 'erro'); }
  }

  try {
    marcas = await carregaMarcas();
    selMarca.append(h('option', { value: '' }, 'Reconhecer pela mensagem'), ...marcas.map(m => h('option', { value: m.id }, m.nome)));
    pintaModos();
    if (chave()) testa(); else situacao.textContent = 'Sem senha: os pedidos do WhatsApp não chegam neste painel.';
  } catch (e) { limpa(resultado).append(h('p', { class: 'vazio erro' }, e.message)); }
}
