// Mensagens e automações: biblioteca de textos para WhatsApp, WhatsApp oficial (modelos), Instagram e e-mail.
// Cada item pode ser uma mensagem simples, uma resposta automática (com gatilho) ou uma sequência de follow-up.
// Serve tanto para a Cotidiana quanto para os clientes que atendemos com automação.
import { sb, q, clientesLista } from '../supa.js';
import { h, limpa, copia, waLink, carregando, erroEm, modal, toast, confirma } from '../ui.js';

export const CANAIS = [
  { v: 'whatsapp', r: 'WhatsApp', c: '#25d366', ico: '💬' },
  { v: 'whatsapp_oficial', r: 'WhatsApp oficial (modelo)', c: '#0fc0ac', ico: '✅' },
  { v: 'instagram', r: 'Instagram · direct', c: '#e1306c', ico: '📷' },
  { v: 'instagram_comentario', r: 'Instagram · comentário → direct', c: '#c13584', ico: '💭' },
  { v: 'instagram_story', r: 'Instagram · resposta ao story', c: '#f77737', ico: '⭕' },
  { v: 'email', r: 'E-mail', c: '#2f7fd0', ico: '✉️' },
  { v: 'outro', r: 'Outro', c: '#6f879b', ico: '•' },
];
const canal = v => CANAIS.find(c => c.v === v) || CANAIS.at(-1);
export const TIPOS = [
  { v: 'mensagem', r: 'Mensagem pronta' },
  { v: 'resposta_auto', r: 'Resposta automática' },
  { v: 'sequencia', r: 'Sequência (follow-up)' },
];
export const ETAPAS = ['Primeiro contato', 'Qualificação', 'Proposta', 'Follow-up', 'Fechamento', 'Boas-vindas', 'Agendamento', 'Pós-venda', 'Cobrança', 'Reativação', 'Suporte', 'Outro'];
export const GATILHOS = [
  { v: 'palavra', r: 'Quando a mensagem tiver as palavras-chave' },
  { v: 'primeira', r: 'Primeira mensagem do contato' },
  { v: 'fora_horario', r: 'Fora do horário de atendimento' },
  { v: 'comentario', r: 'Comentou no post / reels (com palavra-chave)' },
  { v: 'story', r: 'Respondeu ou reagiu ao story' },
  { v: 'novo_seguidor', r: 'Novo seguidor' },
  { v: 'sem_resposta', r: 'Contato parou de responder' },
  { v: 'manual', r: 'Disparo manual' },
];
const STATUS = [{ v: 'ativo', r: 'Ativo', c: '#0fc0ac' }, { v: 'rascunho', r: 'Rascunho', c: '#e0a43a' }, { v: 'pausado', r: 'Pausado', c: '#6f879b' }];
export const VARIAVEIS = [
  ['nome', 'Nome do contato'], ['primeiro_nome', 'Primeiro nome'], ['empresa', 'Empresa do contato'], ['segmento', 'Segmento'],
  ['cidade', 'Cidade'], ['marca', 'Nome do negócio que está atendendo (Cotidiana ou o cliente)'], ['meu_nome', 'Seu nome'],
  ['produto', 'Produto / serviço'], ['valor', 'Valor'], ['link', 'Link (site, catálogo, pagamento)'], ['data', 'Data'], ['horario', 'Horário'],
];
const LIMITE = { whatsapp: 4096, whatsapp_oficial: 1024, instagram: 1000, instagram_comentario: 1000, instagram_story: 1000 };
const UNIDADES = [{ v: 'min', r: 'minutos' }, { v: 'h', r: 'horas' }, { v: 'd', r: 'dias' }];

const EXEMPLOS = [
  { titulo: 'Primeiro contato', tipo: 'mensagem', etapa: 'Primeiro contato', canal: 'whatsapp', status: 'ativo', texto: 'Olá, {primeiro_nome}! Tudo bem? Sou {meu_nome}, da Cotidiana Soluções. Vi o trabalho da {empresa} aqui em {cidade} e acredito que um sistema ou site sob medida pode ajudar no dia a dia de vocês. Posso te mostrar em 10 minutos alguns projetos que fizemos?' },
  { titulo: 'Follow-up da proposta', tipo: 'mensagem', etapa: 'Follow-up', canal: 'whatsapp', status: 'ativo', texto: 'Oi, {primeiro_nome}! Passando para saber se conseguiu ver a proposta que enviei. Fico à disposição para ajustar o que for preciso.' },
  { titulo: 'Boas-vindas ao cliente', tipo: 'mensagem', etapa: 'Boas-vindas', canal: 'whatsapp', status: 'ativo', texto: 'Seja bem-vindo(a), {primeiro_nome}! É um prazer ter a {empresa} com a gente. Nos próximos dias vamos alinhar os detalhes do projeto. Qualquer dúvida, é só chamar aqui.' },
  { titulo: 'Atendimento automático: saudação com menu', tipo: 'resposta_auto', etapa: 'Primeiro contato', canal: 'whatsapp', status: 'rascunho', gatilho: 'primeira',
    texto: 'Olá, {primeiro_nome}! 👋 Aqui é a {marca}. Como posso te ajudar?\n\nEscolha uma opção abaixo ou escreva sua dúvida.', botoes: ['Ver produtos', 'Fazer orçamento', 'Falar com atendente'] },
  { titulo: 'Fora do horário', tipo: 'resposta_auto', etapa: 'Suporte', canal: 'whatsapp', status: 'rascunho', gatilho: 'fora_horario',
    texto: 'Oi, {primeiro_nome}! Recebemos sua mensagem 🙌 Nosso atendimento é de segunda a sexta, das 8h às 18h. Assim que abrirmos, a equipe da {marca} te responde por aqui.' },
  { titulo: 'Comentou "QUERO" no post → direct', tipo: 'resposta_auto', etapa: 'Primeiro contato', canal: 'instagram_comentario', status: 'rascunho', gatilho: 'comentario', palavras_chave: 'quero, eu quero, link, preço, valor',
    resposta_publica: 'Te chamei no direct, {primeiro_nome}! 📩',
    texto: 'Oi, {primeiro_nome}! Vi seu comentário 😊 Aqui está o link com todos os detalhes: {link}\n\nSe quiser, me fala o que você procura que eu te ajudo a escolher.', botoes: ['Quero comprar', 'Tenho uma dúvida'] },
  { titulo: 'Resposta ao story', tipo: 'resposta_auto', etapa: 'Primeiro contato', canal: 'instagram_story', status: 'rascunho', gatilho: 'story',
    texto: 'Que bom que curtiu, {primeiro_nome}! 💙 Quer que eu te mande mais informações sobre {produto}?', botoes: ['Quero saber mais'] },
  { titulo: 'Novo seguidor: boas-vindas', tipo: 'resposta_auto', etapa: 'Primeiro contato', canal: 'instagram', status: 'rascunho', gatilho: 'novo_seguidor',
    texto: 'Oi, {primeiro_nome}! Obrigado por seguir a {marca} ✨ Por aqui você acompanha novidades e ofertas. Se precisar de algo, é só mandar mensagem.' },
  { titulo: 'Recuperar orçamento parado', tipo: 'sequencia', etapa: 'Follow-up', canal: 'whatsapp', status: 'rascunho', gatilho: 'sem_resposta',
    texto: 'Oi, {primeiro_nome}! Conseguiu ver o orçamento de {produto} que te enviei? Se quiser, ajusto alguma coisa.',
    passos: [
      { espera: 2, unidade: 'd', texto: '{primeiro_nome}, passando só para lembrar: o orçamento de {produto} ({valor}) continua valendo. Posso te ajudar a decidir?' },
      { espera: 4, unidade: 'd', texto: 'Oi, {primeiro_nome}! Última mensagem sobre isso, prometo 😄 Se não for o momento, sem problema. Quando quiser retomar, é só chamar a {marca}.' },
    ] },
  { titulo: 'Confirmação de agendamento', tipo: 'mensagem', etapa: 'Agendamento', canal: 'whatsapp_oficial', status: 'rascunho', modelo_nome: 'confirmacao_agendamento', modelo_categoria: 'utilidade',
    texto: 'Olá, {primeiro_nome}! Seu horário na {marca} está confirmado para {data} às {horario}. Responda CONFIRMAR ou REMARCAR.', botoes: ['Confirmar', 'Remarcar'] },
  { titulo: 'Pós-venda: pedir avaliação', tipo: 'sequencia', etapa: 'Pós-venda', canal: 'whatsapp', status: 'rascunho', gatilho: 'manual',
    texto: 'Oi, {primeiro_nome}! Tudo certo com {produto}? Qualquer coisa, estamos por aqui.',
    passos: [{ espera: 3, unidade: 'd', texto: '{primeiro_nome}, se puder, deixa sua avaliação da {marca} aqui: {link}. Ajuda muito! 🙏' }] },
];

export function preenche(texto, cli = {}, eu = {}, extra = {}) {
  const prim = String(cli.nome || '').trim().split(/\s+/)[0];
  const v = { nome: cli.nome, primeiro_nome: prim, empresa: cli.empresa || cli.nome, segmento: cli.segmento, cidade: cli.cidade, meu_nome: eu.nome?.split(' ')[0], marca: 'Cotidiana Soluções', ...extra };
  return String(texto || '').replace(/\{(\w+)\}/g, (m, k) => v[k] || m);
}

// formatação do WhatsApp/Instagram na prévia: *negrito*, _itálico_, ~riscado~
function formata(texto) {
  const esc = String(texto || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  return esc.replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/_([^_\n]+)_/g, '<i>$1</i>').replace(/~([^~\n]+)~/g, '<s>$1</s>')
    .replace(/\{(\w+)\}/g, '<mark>{$1}</mark>').replace(/\n/g, '<br>');
}
const bolha = (texto, cls = '') => { const b = h('div', { class: 'msg-bolha ' + cls }); b.innerHTML = formata(texto); return b; };
const espera = p => `${p.espera} ${(UNIDADES.find(u => u.v === p.unidade) || UNIDADES[2]).r}`;

export async function render(el, ctx) {
  const st = { tipo: '', canal: '', dono: '', etapa: '', busca: '' };
  const busca = h('input', { type: 'search', placeholder: 'Buscar texto, título ou palavra-chave…', oninput: () => { st.busca = busca.value; desenha(); } });
  const selCanal = h('select', { onchange: () => { st.canal = selCanal.value; desenha(); } }, h('option', { value: '' }, 'Todos os canais'), CANAIS.map(c => h('option', { value: c.v }, c.r)));
  const selEtapa = h('select', { onchange: () => { st.etapa = selEtapa.value; desenha(); } }, h('option', { value: '' }, 'Todas as etapas'), ETAPAS.map(e => h('option', { value: e }, e)));
  const selDono = h('select', { onchange: () => { st.dono = selDono.value; desenha(); } });
  const abas = h('div', { class: 'msg-abas', role: 'tablist' });
  const grade = h('div', { class: 'cartoes msg-grade' });
  const menuMais = h('details', { class: 'msg-mais' }, h('summary', { class: 'btn sec' }, 'Exportar / importar ▾'),
    h('div', { class: 'msg-mais-caixa' },
      h('button', { type: 'button', class: 'btn mini sec', onclick: () => exportar('json') }, 'Exportar JSON (automação)'),
      h('button', { type: 'button', class: 'btn mini sec', onclick: () => exportar('csv') }, 'Exportar planilha (CSV)'),
      h('button', { type: 'button', class: 'btn mini sec', onclick: () => importar() }, 'Importar JSON')));
  el.append(
    h('div', { class: 'ferramentas msg-ferr' }, busca, selCanal, selEtapa, selDono, h('span', { class: 'esp' }), menuMais,
      h('button', { class: 'btn pri', type: 'button', onclick: () => editar() }, '+ nova')),
    abas, grade);

  let itens = [], clientes = [];
  async function carrega() {
    carregando(grade);
    try {
      [itens, clientes] = await Promise.all([q(sb.from('crm_mensagens').select('*').order('titulo')), clientesLista().catch(() => [])]);
      // completa a biblioteca com os exemplos novos (uma vez), sem duplicar títulos
      if (!itens.some(i => i.tipo) || !itens.length) {
        const tem = new Set(itens.map(i => i.titulo));
        const novos = EXEMPLOS.filter(e => !tem.has(e.titulo));
        for (const i of itens.filter(i => !i.tipo)) await q(sb.from('crm_mensagens').update({ tipo: 'mensagem', status: 'ativo' }).eq('id', i.id));
        if (novos.length) await q(sb.from('crm_mensagens').insert(novos));
        itens = await q(sb.from('crm_mensagens').select('*').order('titulo'));
      }
      const atual = selDono.value;
      limpa(selDono).append(h('option', { value: '' }, 'Cotidiana e clientes'), h('option', { value: 'cotidiana' }, 'Só da Cotidiana'),
        ...clientes.filter(c => itens.some(i => i.cliente_id === c.id)).map(c => h('option', { value: c.id }, c.nome + (c.empresa ? ' · ' + c.empresa : ''))));
      selDono.value = atual;
      desenha();
    } catch (e) { erroEm(grade, e); }
  }
  const nomeCliente = id => { const c = clientes.find(x => x.id === id); return c ? (c.empresa || c.nome) : null; };
  const filtrados = (ignTipo = false) => {
    const t = st.busca.toLowerCase();
    return itens.filter(i => (ignTipo || !st.tipo || (i.tipo || 'mensagem') === st.tipo) && (!st.canal || i.canal === st.canal) && (!st.etapa || (i.etapa || i.categoria) === st.etapa)
      && (!st.dono || (st.dono === 'cotidiana' ? !i.cliente_id : i.cliente_id === st.dono))
      && (!t || [i.titulo, i.texto, i.palavras_chave, i.etapa, i.categoria, ...(i.passos || []).map(p => p.texto)].join(' ').toLowerCase().includes(t)));
  };

  function desenha() {
    const base = filtrados(true);
    limpa(abas).append(...[{ v: '', r: 'Tudo' }, ...TIPOS].map(t => h('button', { type: 'button', role: 'tab', class: 'msg-aba' + (st.tipo === t.v ? ' on' : ''), 'aria-selected': String(st.tipo === t.v),
      onclick: () => { st.tipo = t.v; desenha(); } }, t.r, h('b', {}, base.filter(i => !t.v || (i.tipo || 'mensagem') === t.v).length))));
    const lista = filtrados();
    if (!lista.length) { limpa(grade).append(h('p', { class: 'vazio' }, 'Nada por aqui com esses filtros.')); return; }
    limpa(grade).append(...lista.map(cartao));
  }

  function cartao(i) {
    const C = canal(i.canal), S = STATUS.find(s => s.v === (i.status || 'ativo')) || STATUS[0];
    const tipo = TIPOS.find(t => t.v === (i.tipo || 'mensagem'));
    const gat = GATILHOS.find(g => g.v === i.gatilho);
    const passos = i.passos || [];
    return h('article', { class: 'cartao msg-cartao', style: { '--c': C.c } },
      h('header', {},
        h('div', { class: 'msg-etqs' }, h('span', { class: 'tag', style: { '--c': C.c } }, C.ico + ' ' + C.r), h('span', { class: 'tag', style: { '--c': S.c } }, S.r)),
        h('h3', {}, i.titulo),
        h('small', {}, [tipo?.r, i.etapa || i.categoria, i.cliente_id ? 'para ' + (nomeCliente(i.cliente_id) || 'cliente') : 'Cotidiana'].filter(Boolean).join(' · '))),
      gat || i.palavras_chave ? h('div', { class: 'msg-gatilho' }, '⚡ ', gat ? gat.r : 'Gatilho', i.palavras_chave ? h('span', {}, ': ', i.palavras_chave.split(',').map(p => h('code', {}, p.trim()))) : null) : null,
      i.resposta_publica ? h('div', { class: 'msg-publica' }, 'Resposta no comentário: ', h('em', {}, i.resposta_publica)) : null,
      i.modelo_nome ? h('div', { class: 'msg-gatilho' }, '📄 Modelo ', h('code', {}, i.modelo_nome), i.modelo_categoria ? ' · ' + i.modelo_categoria : '') : null,
      bolha(i.texto),
      (i.botoes || []).length ? h('div', { class: 'msg-botoes' }, i.botoes.map(b => h('span', {}, b))) : null,
      i.midia_url ? h('small', { class: 'msg-midia' }, '📎 ', i.midia_url) : null,
      passos.length ? h('ol', { class: 'msg-passos' }, passos.map(p => h('li', {}, h('small', {}, '⏱ depois de ' + espera(p)), h('p', {}, p.texto)))) : null,
      h('div', { class: 'linha-btns' },
        h('button', { class: 'btn mini sec', type: 'button', onclick: () => editar(i) }, 'Editar'),
        h('button', { class: 'btn mini sec', type: 'button', onclick: () => copia(preenche(i.texto, {}, ctx.membro)) }, 'Copiar'),
        h('button', { class: 'btn mini sec', type: 'button', title: 'Duplicar para adaptar a outro cliente', onclick: () => duplicar(i) }, 'Duplicar'),
        i.canal?.startsWith('whatsapp') || i.canal === 'outro' || !i.canal ? h('button', { class: 'btn mini wa', type: 'button', onclick: () => enviarPara(i) }, 'Enviar') : null));
  }

  async function duplicar(i) {
    const { id, criado_em, atualizado_em, criado_por, ...resto } = i;
    await q(sb.from('crm_mensagens').insert({ ...resto, titulo: i.titulo + ' (cópia)', status: 'rascunho' }));
    toast('Duplicada como rascunho.'); carrega();
  }

  // ---------- editor completo ----------
  async function editar(reg = null) {
    const r = { tipo: 'mensagem', canal: 'whatsapp', status: 'rascunho', etapa: 'Primeiro contato', botoes: [], passos: [], ...(reg || {}) };
    const sel = (opcoes, v) => { const s = h('select', {}, opcoes.map(o => h('option', { value: o.v ?? o }, o.r ?? o))); s.value = v ?? ''; return s; };
    const titulo = h('input', { value: r.titulo || '', required: true, placeholder: 'Ex.: Saudação da loja X' });
    const tipo = sel(TIPOS, r.tipo), can = sel(CANAIS, r.canal), stt = sel(STATUS, r.status), etapa = sel(ETAPAS, r.etapa || r.categoria || 'Outro');
    const dono = h('select', {}, h('option', { value: '' }, 'Cotidiana (nossa)'), clientes.map(c => h('option', { value: c.id }, c.nome + (c.empresa ? ' · ' + c.empresa : '')))); dono.value = r.cliente_id || '';
    const gat = sel([{ v: '', r: '—' }, ...GATILHOS], r.gatilho || '');
    const chaves = h('input', { value: r.palavras_chave || '', placeholder: 'quero, preço, link (separe por vírgula)' });
    const publica = h('input', { value: r.resposta_publica || '', placeholder: 'Ex.: Te chamei no direct! 📩' });
    const modNome = h('input', { value: r.modelo_nome || '', placeholder: 'nome_do_modelo (minúsculas e _)' });
    const modCat = sel([{ v: '', r: '—' }, { v: 'marketing', r: 'Marketing' }, { v: 'utilidade', r: 'Utilidade' }, { v: 'autenticacao', r: 'Autenticação' }], r.modelo_categoria || '');
    const midia = h('input', { value: r.midia_url || '', placeholder: 'Link da imagem, vídeo ou PDF (opcional)' });
    const texto = h('textarea', { rows: 7, required: true }); texto.value = r.texto || '';
    const conta = h('small', { class: 'msg-conta' });
    const botoes = h('div', { class: 'msg-ed-botoes' });
    const passos = h('div', { class: 'msg-ed-passos' });
    const previa = h('div', { class: 'msg-celular' });
    let alvoTexto = texto, pronto = false;
    texto.onfocus = () => { alvoTexto = texto; };

    const vars = h('div', { class: 'msg-vars' }, h('small', {}, 'Inserir variável:'), VARIAVEIS.map(([k, d]) => h('button', { type: 'button', class: 'chip botao', title: d, onclick: () => insere('{' + k + '}') }, '{' + k + '}')),
      h('button', { type: 'button', class: 'chip botao', title: 'Negrito', onclick: () => envolve('*') }, h('b', {}, 'N')),
      h('button', { type: 'button', class: 'chip botao', title: 'Itálico', onclick: () => envolve('_') }, h('i', {}, 'I')),
      h('button', { type: 'button', class: 'chip botao', title: 'Emoji', onclick: () => insere('😊') }, '😊'));
    function insere(t) { const a = alvoTexto; const s = a.selectionStart ?? a.value.length; a.value = a.value.slice(0, s) + t + a.value.slice(a.selectionEnd ?? s); a.focus(); a.selectionStart = a.selectionEnd = s + t.length; atualiza(); }
    function envolve(m) { const a = alvoTexto; const s = a.selectionStart, e = a.selectionEnd; if (s === e) return insere(m + 'texto' + m); a.value = a.value.slice(0, s) + m + a.value.slice(s, e) + m + a.value.slice(e); a.focus(); atualiza(); }

    function linhaBotao(v = '') {
      const i = h('input', { value: v, maxlength: 20, placeholder: 'Texto do botão (até 20 letras)', oninput: atualiza });
      const l = h('div', { class: 'msg-ed-linha' }, i, h('button', { type: 'button', class: 'btn mini sec', 'aria-label': 'Remover botão', onclick: () => { l.remove(); atualiza(); } }, '✕'));
      botoes.insertBefore(l, botoes.lastChild); atualiza();
    }
    botoes.append(h('button', { type: 'button', class: 'btn mini sec', onclick: () => { if (botoes.querySelectorAll('.msg-ed-linha').length >= 3) return toast('Máximo de 3 botões.', 'erro'); linhaBotao(); } }, '+ botão de resposta'));
    (r.botoes || []).forEach(b => linhaBotao(b));

    function linhaPasso(p = { espera: 1, unidade: 'd', texto: '' }) {
      const n = h('input', { type: 'number', min: 1, value: p.espera, oninput: atualiza, 'aria-label': 'Esperar' });
      const u = sel(UNIDADES, p.unidade); u.onchange = atualiza;
      const t = h('textarea', { rows: 3, oninput: atualiza, onfocus: () => { alvoTexto = t; } }); t.value = p.texto;
      const l = h('div', { class: 'msg-ed-passo' }, h('div', { class: 'msg-ed-linha' }, h('span', {}, 'Se não responder, esperar'), n, u,
        h('button', { type: 'button', class: 'btn mini sec', 'aria-label': 'Remover passo', onclick: () => { l.remove(); atualiza(); } }, '✕')), t);
      passos.insertBefore(l, passos.lastChild); atualiza();
    }
    passos.append(h('button', { type: 'button', class: 'btn mini sec', onclick: () => linhaPasso() }, '+ passo da sequência'));
    (r.passos || []).forEach(p => linhaPasso(p));

    const lerBotoes = () => [...botoes.querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean);
    const lerPassos = () => [...passos.querySelectorAll('.msg-ed-passo')].map(l => ({ espera: Number(l.querySelector('input').value) || 1, unidade: l.querySelector('select').value, texto: l.querySelector('textarea').value.trim() })).filter(p => p.texto);

    const blocoGat = h('div', { class: 'grade-form' }, h('label', {}, 'Quando disparar', gat), h('label', {}, 'Palavras-chave', chaves),
      h('label', { class: 'cheio' }, 'Resposta pública no comentário (opcional)', publica));
    const blocoModelo = h('div', { class: 'grade-form' }, h('label', {}, 'Nome do modelo', modNome), h('label', {}, 'Categoria do modelo', modCat),
      h('p', { class: 'dica cheio' }, 'No WhatsApp oficial, fora da janela de 24 h só dá para enviar modelos aprovados. Variáveis viram {{1}}, {{2}}… na exportação.'));
    const blocoPassos = h('div', {}, h('h4', { class: 'msg-sub' }, 'Passos da sequência'), passos);

    function atualiza() {
      if (!pronto) return;
      const c = can.value, tp = tipo.value, lim = LIMITE[c];
      blocoGat.hidden = tp === 'mensagem' && !['instagram_comentario', 'instagram_story'].includes(c);
      publica.closest('label').hidden = c !== 'instagram_comentario';
      blocoModelo.hidden = c !== 'whatsapp_oficial';
      blocoPassos.hidden = tp !== 'sequencia';
      const n = texto.value.length;
      conta.textContent = lim ? `${n} / ${lim} caracteres` : `${n} caracteres`;
      conta.classList.toggle('alerta', !!lim && n > lim);
      const ex = { nome: 'Maria Souza', empresa: 'Loja Exemplo', segmento: 'Varejo', cidade: 'Itapoá' };
      const extra = { produto: 'Kit Limpeza', valor: 'R$ 199,90', link: 'https://…', data: '20/12', horario: '14h', marca: dono.value ? (nomeCliente(dono.value) || 'cliente') : 'Cotidiana Soluções' };
      const C = canal(c);
      limpa(previa).append(...[h('div', { class: 'msg-cel-topo', style: { '--c': C.c } }, C.ico + ' ' + C.r),
        c === 'instagram_comentario' && publica.value ? bolha('💬 ' + preenche(publica.value, ex, ctx.membro, extra), 'publica') : null,
        bolha(preenche(texto.value || 'Digite a mensagem…', ex, ctx.membro, extra), 'eu'),
        lerBotoes().length ? h('div', { class: 'msg-botoes' }, lerBotoes().map(b => h('span', {}, b))) : null,
        ...(tp === 'sequencia' ? lerPassos().flatMap(p => [h('div', { class: 'msg-cel-espera' }, '⏱ ' + espera(p) + ' sem resposta'), bolha(preenche(p.texto, ex, ctx.membro, extra), 'eu')]) : [])].filter(Boolean));
    }
    [tipo, can, dono, gat].forEach(s => { s.onchange = atualiza; });
    texto.oninput = atualiza; publica.oninput = atualiza;

    const salvar = h('button', { class: 'btn pri', type: 'submit' }, 'Salvar');
    const form = h('form', { class: 'msg-editor', onsubmit: async e => {
      e.preventDefault();
      if (!titulo.value.trim() || !texto.value.trim()) return toast('Preencha título e texto.', 'erro');
      if (can.value === 'whatsapp_oficial' && modNome.value && !/^[a-z0-9_]+$/.test(modNome.value)) return toast('Nome do modelo: só minúsculas, números e _.', 'erro');
      const dados = { titulo: titulo.value.trim(), tipo: tipo.value, canal: can.value, status: stt.value, etapa: etapa.value, categoria: etapa.value, cliente_id: dono.value || null,
        gatilho: gat.value || null, palavras_chave: chaves.value.trim() || null, resposta_publica: publica.value.trim() || null,
        modelo_nome: modNome.value.trim() || null, modelo_categoria: modCat.value || null, midia_url: midia.value.trim() || null,
        texto: texto.value.trim(), botoes: lerBotoes(), passos: tipo.value === 'sequencia' ? lerPassos() : [] };
      salvar.disabled = true;
      try {
        if (reg?.id) await q(sb.from('crm_mensagens').update(dados).eq('id', reg.id)); else await q(sb.from('crm_mensagens').insert(dados));
        m.fecha(); toast('Mensagem salva.'); carrega();
      } catch (err) { salvar.disabled = false; toast(err.message, 'erro'); }
    } },
      h('div', { class: 'msg-ed-cols' },
        h('div', { class: 'form' },
          h('div', { class: 'grade-form' }, h('label', { class: 'cheio' }, 'Título *', titulo), h('label', {}, 'Tipo', tipo), h('label', {}, 'Canal', can),
            h('label', {}, 'Etapa do funil', etapa), h('label', {}, 'Status', stt), h('label', { class: 'cheio' }, 'De quem é (Cotidiana ou cliente atendido)', dono)),
          blocoGat, blocoModelo,
          h('label', {}, 'Mensagem *', texto), h('div', { class: 'msg-ed-rodape' }, vars, conta),
          h('div', {}, h('h4', { class: 'msg-sub' }, 'Botões de resposta rápida'), botoes),
          h('label', {}, 'Mídia', midia),
          blocoPassos),
        h('aside', {}, h('h4', { class: 'msg-sub' }, 'Prévia'), previa)),
      h('div', { class: 'linha-btns' },
        reg?.id ? h('button', { type: 'button', class: 'btn perigo', onclick: async () => { if (!(await confirma('Excluir esta mensagem?'))) return; await q(sb.from('crm_mensagens').delete().eq('id', reg.id)); m.fecha(); carrega(); } }, 'Excluir') : null,
        h('span', { class: 'esp' }), h('button', { type: 'button', class: 'btn sec', onclick: () => m.fecha() }, 'Cancelar'), salvar));
    const m = modal(reg ? 'Editar mensagem' : 'Nova mensagem', form, { largo: true });
    pronto = true; atualiza();
  }

  // ---------- enviar (WhatsApp comum) ----------
  async function enviarPara(msg) {
    const cls = await q(sb.from('crm_clientes').select('id,nome,empresa,segmento,cidade,telefone').not('telefone', 'is', null).order('nome'));
    const sel = h('select', {}, cls.map(c => h('option', { value: c.id }, c.nome + (c.empresa ? ' · ' + c.empresa : ''))));
    const prev = h('textarea', { rows: 7 });
    const atualiza = () => { const c = cls.find(x => x.id === sel.value); prev.value = c ? preenche(msg.texto, c, ctx.membro) : msg.texto; };
    sel.onchange = atualiza; atualiza();
    const m = modal('Enviar: ' + msg.titulo, h('div', { class: 'form' },
      cls.length ? h('label', {}, 'Cliente', sel) : h('p', { class: 'vazio' }, 'Nenhum cliente com telefone cadastrado.'),
      h('label', {}, 'Texto (pode ajustar antes de enviar)', prev),
      h('div', { class: 'linha-btns' }, h('span', { class: 'esp' }),
        h('button', { class: 'btn sec', type: 'button', onclick: () => copia(prev.value) }, 'Copiar'),
        h('button', { class: 'btn wa', type: 'button', onclick: () => { const c = cls.find(x => x.id === sel.value); const w = c && waLink(c.telefone, prev.value); if (w) window.open(w, '_blank', 'noopener'); m.fecha(); } }, 'Abrir no WhatsApp'))));
  }

  // ---------- exportar / importar ----------
  const paraModelo = t => { const ordem = []; return { corpo: String(t).replace(/\{(\w+)\}/g, (_, k) => { if (!ordem.includes(k)) ordem.push(k); return `{{${ordem.indexOf(k) + 1}}}`; }), variaveis: ordem }; };
  function exportar(fmt) {
    const lista = filtrados();
    menuMais.open = false;
    if (!lista.length) return toast('Nada para exportar com esses filtros.', 'erro');
    let conteudo, nome;
    if (fmt === 'json') {
      const dados = lista.map(i => ({
        titulo: i.titulo, tipo: i.tipo || 'mensagem', canal: i.canal, etapa: i.etapa || i.categoria || null, status: i.status || 'ativo',
        dono: i.cliente_id ? (nomeCliente(i.cliente_id) || i.cliente_id) : 'Cotidiana',
        gatilho: i.gatilho ? { tipo: i.gatilho, palavras_chave: (i.palavras_chave || '').split(',').map(s => s.trim()).filter(Boolean), resposta_publica: i.resposta_publica || null } : null,
        mensagem: { texto: i.texto, botoes: i.botoes || [], midia_url: i.midia_url || null },
        modelo_whatsapp: i.canal === 'whatsapp_oficial' ? { nome: i.modelo_nome, categoria: i.modelo_categoria, idioma: 'pt_BR', ...paraModelo(i.texto) } : undefined,
        sequencia: (i.passos || []).map((p, n) => ({ ordem: n + 1, esperar_minutos: p.espera * ({ min: 1, h: 60, d: 1440 }[p.unidade] || 1440), texto: p.texto })),
      }));
      conteudo = JSON.stringify({ origem: 'Cotidiana Admin', versao: 1, exportado_em: new Date().toISOString(), variaveis: Object.fromEntries(VARIAVEIS), mensagens: dados }, null, 2);
      nome = 'mensagens-automacao.json';
    } else {
      const cols = ['titulo', 'tipo', 'canal', 'etapa', 'status', 'dono', 'gatilho', 'palavras_chave', 'passo', 'esperar', 'texto', 'botoes', 'midia_url', 'modelo_nome', 'modelo_categoria'];
      const linhas = [];
      for (const i of lista) {
        const base = { titulo: i.titulo, tipo: i.tipo || 'mensagem', canal: i.canal, etapa: i.etapa || i.categoria || '', status: i.status || '', dono: i.cliente_id ? nomeCliente(i.cliente_id) || '' : 'Cotidiana',
          gatilho: i.gatilho || '', palavras_chave: i.palavras_chave || '', botoes: (i.botoes || []).join(' | '), midia_url: i.midia_url || '', modelo_nome: i.modelo_nome || '', modelo_categoria: i.modelo_categoria || '' };
        linhas.push({ ...base, passo: 1, esperar: '', texto: i.texto });
        (i.passos || []).forEach((p, n) => linhas.push({ ...base, passo: n + 2, esperar: espera(p), texto: p.texto }));
      }
      const c = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
      conteudo = '﻿' + [cols.join(';'), ...linhas.map(l => cols.map(k => c(l[k])).join(';'))].join('\n');
      nome = 'mensagens-automacao.csv';
    }
    const a = h('a', { href: URL.createObjectURL(new Blob([conteudo], { type: fmt === 'json' ? 'application/json' : 'text/csv' })), download: nome });
    document.body.append(a); a.click(); a.remove();
    toast(`${lista.length} mensagem(ns) exportada(s).`);
  }
  function importar() {
    menuMais.open = false;
    const arq = h('input', { type: 'file', accept: '.json,application/json' });
    arq.onchange = async () => {
      try {
        const j = JSON.parse(await arq.files[0].text());
        const lista = (j.mensagens || []).map(m => ({ titulo: m.titulo, tipo: m.tipo || 'mensagem', canal: CANAIS.some(c => c.v === m.canal) ? m.canal : 'outro', etapa: m.etapa, categoria: m.etapa, status: 'rascunho',
          gatilho: m.gatilho?.tipo || null, palavras_chave: (m.gatilho?.palavras_chave || []).join(', ') || null, resposta_publica: m.gatilho?.resposta_publica || null,
          texto: m.mensagem?.texto || '', botoes: m.mensagem?.botoes || [], midia_url: m.mensagem?.midia_url || null,
          modelo_nome: m.modelo_whatsapp?.nome || null, modelo_categoria: m.modelo_whatsapp?.categoria || null,
          passos: (m.sequencia || []).map(p => { const min = Number(p.esperar_minutos) || 1440; return min % 1440 === 0 ? { espera: min / 1440, unidade: 'd', texto: p.texto } : min % 60 === 0 ? { espera: min / 60, unidade: 'h', texto: p.texto } : { espera: min, unidade: 'min', texto: p.texto }; }) }))
          .filter(m => m.titulo && m.texto);
        if (!lista.length) return toast('Nenhuma mensagem válida no arquivo.', 'erro');
        await q(sb.from('crm_mensagens').insert(lista));
        toast(`${lista.length} mensagem(ns) importada(s) como rascunho.`); carrega();
      } catch (e) { toast('Arquivo inválido: ' + e.message, 'erro'); }
    };
    arq.click();
  }

  await carrega();
}
