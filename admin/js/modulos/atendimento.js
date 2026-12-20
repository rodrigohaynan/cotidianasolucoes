// Atendimento: conversas do WhatsApp de todos os números conectados (Cotidiana e clientes),
// resposta direto do painel com sugestões prontas, números ligados por QR, saúde das integrações
// e respostas automáticas.
import { h, limpa, toast, horaBR, dataBR, waLink, confirma } from '../ui.js';
import { chave, salvaChave, chama } from '../robo/sinc.js';
import { sugereRespostas, RESPOSTAS_PADRAO } from '../robo/sugere.js';

const ABAS = [
  { id: 'conversas', r: 'Conversas' },
  { id: 'numeros', r: 'Números (QR)' },
  { id: 'integracoes', r: 'Integrações e alertas' },
  { id: 'respostas', r: 'Respostas automáticas' },
];

// ---------- modo demonstração (sem senha do robô): conversas fictícias neste navegador ----------
const DEMO = 'atend-demo';
function demoInicial() {
  const agora = Date.now(), m = min => new Date(agora - min * 60000).toISOString();
  const conv = (conta, tel, nome, msgs) => ({ conta, tel, nome, msgs: msgs.map(([d, t, min, por], i) => ({ id: `${tel}-${i}`, direcao: d, texto: t, quando: m(min), ...(por ? { por } : {}) })) });
  return {
    conversas: [
      conv('qr-cotidiana', '5567900000001', 'Marina Teste', [['entrada', 'Boa tarde! Quanto custa um site para minha clínica?', 12]]),
      conv('qr-aspra-ms', '5567900000002', 'Carlos Exemplo', [['entrada', 'Oi Gui, tudo bem?', 40], ['entrada', 'Gui, preciso que crie um post de um novo convênio com a Ótica Visão, 20% de desconto.', 39],
        ['saida', 'Recebido! ✅ Já estamos montando o post do convênio. Mandamos o modelo para aprovação.', 38, 'robô']]),
      conv('qr-cotidiana', '5567900000003', 'Paula Fictícia', [['entrada', 'O sistema deu erro quando tentei emitir o relatório', 95], ['saida', 'Oi Paula! Já estamos olhando.', 90, 'Rodrigo'], ['entrada', 'Obrigada!', 88]]),
    ],
    numeros: [{ id: 'cotidiana', nome: 'Cotidiana', status: 'conectado', numero: '5567900000000' }, { id: 'aspra-ms', nome: 'ASPRA-MS', status: 'conectado', numero: '5567900000009' }],
    respostas: RESPOSTAS_PADRAO,
  };
}
const demo = {
  get: () => { try { return JSON.parse(localStorage.getItem(DEMO)) || demoInicial(); } catch { return demoInicial(); } },
  set: d => localStorage.setItem(DEMO, JSON.stringify(d)),
};
const resumo = c => {
  const ult = c.msgs.at(-1) || {};
  return { conta: c.conta, tel: c.tel, nome: c.nome, ultima: ult.texto, ultima_direcao: ult.direcao, atualizado: ult.quando, ultima_entrada: [...c.msgs].reverse().find(x => x.direcao === 'entrada')?.quando,
    nao_lidas: c.lida ? 0 : (() => { let n = 0; for (let i = c.msgs.length - 1; i >= 0 && c.msgs[i].direcao === 'entrada'; i--) n++; return n; })() };
};

// API única: real (servidor) ou demonstração
const api = {
  real: () => !!chave(),
  async conversas() {
    if (api.real()) return (await chama('POST', { acao: 'conversas' })).itens || [];
    return demo.get().conversas.map(resumo).sort((a, b) => String(b.atualizado).localeCompare(String(a.atualizado)));
  },
  async conversa(conta, tel) {
    if (api.real()) return chama('POST', { acao: 'conversa', conta, tel });
    const d = demo.get(); const c = d.conversas.find(x => x.conta === conta && x.tel === tel);
    if (c) { c.lida = true; demo.set(d); }
    return c ? { ...resumo(c), msgs: c.msgs } : null;
  },
  async responder(conta, tel, texto, por) {
    if (api.real()) return (await chama('POST', { acao: 'responder', conta, tel, texto, por })).conversa;
    const d = demo.get(); const c = d.conversas.find(x => x.conta === conta && x.tel === tel);
    c.msgs.push({ id: String(Date.now()), direcao: 'saida', texto, quando: new Date().toISOString(), por }); c.lida = true; demo.set(d);
    return { ...resumo(c), msgs: c.msgs };
  },
  async numeros() { return api.real() ? (await chama('POST', { acao: 'numeros' })).sessoes || [] : demo.get().numeros; },
  async numeroNovo(nome) {
    if (api.real()) return chama('POST', { acao: 'numero_novo', nome });
    throw new Error('No modo demonstração não dá para conectar um número de verdade. Informe a senha do robô em Integrações e alertas.');
  },
  async numeroVer(id) { return chama('POST', { acao: 'numero_ver', id }); },
  async numeroSair(id) {
    if (api.real()) return chama('POST', { acao: 'numero_sair', id });
    const d = demo.get(); d.numeros = d.numeros.filter(n => n.id !== id); demo.set(d);
  },
  async saude(agora = false) {
    if (api.real()) return chama('POST', { acao: 'saude', agora });
    return { verificado_em: new Date().toISOString(), avisos: [
      { nivel: 'aviso', area: 'Painel', texto: 'Modo demonstração: as conversas acima são fictícias.', dica: 'Informe abaixo a senha do robô (PAINEL_CHAVE) para ver as conversas e alertas de verdade.' },
      { nivel: 'ok', area: 'WhatsApp (QR)', texto: 'Cotidiana: conectado (exemplo).' },
      { nivel: 'erro', area: 'Instagram', texto: 'Exemplo de alerta: o acesso ao Instagram venceu.', dica: 'Quando algo assim acontecer de verdade, aparece aqui e no aviso do topo do Atendimento.' },
    ] };
  },
  async respostas(lista) {
    if (api.real()) return (await chama('POST', { acao: 'respostas', ...(lista ? { lista } : {}) })).lista || [];
    const d = demo.get(); if (lista) { d.respostas = lista; demo.set(d); } return d.respostas || [];
  },
};

const nomeConta = (conta, numeros) => {
  if (!conta) return 'Oficial';
  if (conta.startsWith('qr-')) return numeros.find(n => n.id === conta.slice(3))?.nome || conta.slice(3);
  return 'Oficial';
};
const fmtTel = t => { const d = String(t || '').replace(/\D/g, ''); const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/); return m ? `(${m[1]}) ${m[2]}-${m[3]}` : d; };
const quando = iso => { if (!iso) return ''; const d = new Date(iso); return d.toDateString() === new Date().toDateString() ? horaBR(iso) : dataBR(iso); };
const viva = el => document.body.contains(el);

export async function render(el, ctx = {}) {
  const aba = ABAS.find(a => a.id === (location.hash.split('/')[2] || '').split('?')[0]) || ABAS[0];
  const alerta = h('a', { class: 'at-alerta', href: '#/atendimento/integracoes', hidden: true });
  el.append(...[
    h('nav', { class: 'md-abas', 'aria-label': 'Atendimento' }, ABAS.map(a => h('a', { href: '#/atendimento/' + a.id, class: 'md-aba' + (a.id === aba.id ? ' on' : ''), 'aria-current': a.id === aba.id ? 'page' : null }, a.r))),
    api.real() ? null : h('p', { class: 'at-demo' }, 'Modo demonstração: conversas fictícias, só neste navegador. Para ver as reais, informe a senha do robô em ', h('a', { href: '#/atendimento/integracoes' }, 'Integrações e alertas'), '.'),
    alerta].filter(Boolean));
  const corpo = h('div', { class: 'at-corpo' }); el.append(corpo);
  // aviso do topo quando alguma integração precisa de correção
  api.saude().then(r => {
    const erros = (r.avisos || []).filter(a => a.nivel === 'erro');
    if (erros.length && aba.id !== 'integracoes') { alerta.hidden = false; alerta.textContent = `⚠ ${erros.length} integração(ões) precisando de correção: ${erros[0].area} – ${erros[0].texto}`; }
  }).catch(() => {});
  const fn = { conversas, numeros, integracoes, respostas }[aba.id];
  await fn(corpo, ctx);
}

// ---------- Conversas ----------
async function conversas(el, ctx) {
  let lista = [], numeros = [], atual = null, aberta = null;
  const busca = h('input', { type: 'search', placeholder: 'Buscar nome, número ou mensagem…', 'aria-label': 'Buscar conversa', oninput: desenhaLista });
  const filtro = h('select', { 'aria-label': 'Número', onchange: desenhaLista }, h('option', { value: '' }, 'Todos os números'));
  const ul = h('div', { class: 'at-lista', role: 'list' });
  const chat = h('section', { class: 'at-chat' }, h('p', { class: 'vazio' }, 'Escolha uma conversa.'));
  const grade = h('div', { class: 'at-grade' }, h('aside', { class: 'at-lado' }, h('div', { class: 'at-ferr' }, busca, filtro), ul), chat);
  el.append(grade);

  async function carrega() {
    try {
      [lista, numeros] = await Promise.all([api.conversas(), api.numeros().catch(() => [])]);
      const v = filtro.value; limpa(filtro).append(h('option', { value: '' }, 'Todos os números'),
        ...[...new Set(lista.map(c => c.conta || ''))].map(c => h('option', { value: c }, nomeConta(c, numeros))));
      filtro.value = v; desenhaLista();
    } catch (e) { limpa(ul).append(h('p', { class: 'vazio erro' }, e.message)); }
  }
  function desenhaLista() {
    const t = busca.value.trim().toLowerCase();
    const itens = lista.filter(c => (!filtro.value || (c.conta || '') === filtro.value) && (!t || [c.nome, c.tel, c.ultima].join(' ').toLowerCase().includes(t)));
    limpa(ul).append(...(itens.length ? itens.map(c => h('button', { type: 'button', role: 'listitem', class: 'at-item' + (atual && atual.tel === c.tel && atual.conta === c.conta ? ' on' : '') + (c.nao_lidas ? ' novo' : ''), onclick: () => abre(c) },
      h('span', { class: 'at-av', 'aria-hidden': 'true' }, (c.nome || '#').trim().charAt(0).toUpperCase()),
      h('span', { class: 'at-info' },
        h('span', { class: 'at-l1' }, h('b', {}, c.nome || fmtTel(c.tel)), h('small', {}, quando(c.atualizado))),
        h('span', { class: 'at-l2' }, h('span', { class: 'at-prev' }, (c.ultima_direcao === 'saida' ? 'Você: ' : '') + (c.ultima || '')), c.nao_lidas ? h('span', { class: 'at-badge', 'aria-label': c.nao_lidas + ' não lidas' }, c.nao_lidas) : null),
        h('small', { class: 'at-conta' }, nomeConta(c.conta, numeros))))) : [h('p', { class: 'vazio' }, lista.length ? 'Nada encontrado.' : 'Nenhuma conversa ainda. Quando alguém mandar mensagem para um número conectado, aparece aqui.')]));
  }

  async function abre(c) {
    atual = { conta: c.conta || '', tel: c.tel }; grade.classList.add('aberta'); desenhaLista();
    limpa(chat).append(h('p', { class: 'vazio' }, 'Carregando…'));
    try { aberta = await api.conversa(atual.conta, atual.tel); desenhaChat(); const i = lista.find(x => x.tel === c.tel && x.conta === c.conta); if (i) { i.nao_lidas = 0; desenhaLista(); } }
    catch (e) { limpa(chat).append(h('p', { class: 'vazio erro' }, e.message)); }
  }

  function desenhaChat(manterTexto) {
    const c = aberta; if (!c) return;
    const anterior = manterTexto ? chat.querySelector('textarea')?.value : '';
    const caixa = h('textarea', { rows: 2, placeholder: 'Escreva a resposta…', 'aria-label': 'Resposta', onkeydown: e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) envia(); } });
    caixa.value = anterior || '';
    const btn = h('button', { class: 'btn pri', type: 'button', onclick: envia }, 'Enviar');
    const oficial = !String(c.conta || '').startsWith('qr-');
    const foraJanela = oficial && c.ultima_entrada && Date.now() - new Date(c.ultima_entrada).getTime() > 24 * 36e5;
    const msgs = h('div', { class: 'at-msgs', 'aria-live': 'polite' }, (c.msgs || []).map(m => h('div', { class: 'at-bolha ' + (m.direcao === 'saida' ? 'eu' : 'ele') + (m.status === 'falhou' ? ' falhou' : '') },
      h('span', { class: 'at-txt' }, m.texto), h('small', {}, [m.por, quando(m.quando), m.status === 'falhou' ? 'não entregue' : ''].filter(Boolean).join(' · ')))));
    const sug = sugereRespostas(c.msgs || [], c.nome);
    async function envia() {
      const texto = caixa.value.trim(); if (!texto) return caixa.focus();
      btn.disabled = true; btn.textContent = 'Enviando…';
      try {
        aberta = await api.responder(c.conta || '', c.tel, texto, ctx.membro?.nome || ctx.usuario?.email?.split('@')[0] || 'painel');
        desenhaChat(); carrega();
      } catch (e) {
        toast(e.message, 'erro'); btn.disabled = false; btn.textContent = 'Enviar';
        if (e.janela) { const l = waLink(c.tel, texto); if (l) window.open(l, '_blank', 'noopener'); }
      }
    }
    limpa(chat).append(...[
      h('header', { class: 'at-topo' },
        h('button', { class: 'ico at-volta', type: 'button', 'aria-label': 'Voltar para a lista', onclick: () => { grade.classList.remove('aberta'); atual = null; desenhaLista(); } }, '←'),
        h('div', {}, h('b', {}, c.nome || fmtTel(c.tel)), h('small', {}, `${fmtTel(c.tel)} · ${nomeConta(c.conta, numeros)}`)),
        h('span', { class: 'esp' }),
        waLink(c.tel) ? h('a', { class: 'btn mini sec', href: waLink(c.tel), target: '_blank', rel: 'noopener' }, 'Abrir no WhatsApp') : null),
      msgs,
      foraJanela ? h('p', { class: 'at-janela' }, 'Passou de 24 h desde a última mensagem desse cliente: pela ligação oficial a resposta pode ser recusada. Se for, abrimos o WhatsApp com o texto pronto.') : null,
      sug.length ? h('div', { class: 'at-sug' }, h('small', {}, 'Sugestões:'), sug.map(s => h('button', { type: 'button', class: 'chip botao', title: 'Usar esta resposta', onclick: () => { caixa.value = s.texto; caixa.focus(); } }, s.texto))) : null,
      h('div', { class: 'at-escreve' }, caixa, btn)].filter(Boolean));
    msgs.scrollTop = msgs.scrollHeight;
  }

  await carrega();
  if (window.innerWidth > 860 && lista[0]) abre(lista[0]);
  // atualiza sozinho a cada 15 s enquanto a tela estiver aberta
  const tempo = setInterval(async () => {
    if (!viva(el)) return clearInterval(tempo);
    if (document.hidden) return;
    const antes = JSON.stringify(lista.map(c => [c.tel, c.atualizado]));
    await carrega();
    if (atual && antes !== JSON.stringify(lista.map(c => [c.tel, c.atualizado]))) {
      try { aberta = await api.conversa(atual.conta, atual.tel); desenhaChat(true); } catch { }
    }
  }, 15000);
}

// ---------- Números (QR) ----------
async function numeros(el) {
  const nome = h('input', { placeholder: 'Nome do número (ex.: Cotidiana, ASPRA-MS)', maxlength: 60, 'aria-label': 'Nome do número' });
  const lista = h('div', { class: 'at-numeros' });
  el.append(
    h('div', { class: 'at-risco' },
      h('b', {}, 'Ligação por QR (não oficial)'),
      h('p', {}, 'Funciona como o WhatsApp Web: o celular continua com o número e o painel lê e responde as conversas. O WhatsApp não aprova esse tipo de ligação e pode bloquear o número, principalmente se houver muitas mensagens para quem não chamou.'),
      h('ul', {}, h('li', {}, 'Use para responder quem chamou. Nada de disparo em massa.'), h('li', {}, 'Prefira um número que já tenha uso normal (não recém-criado).'), h('li', {}, 'Se um número for desconectado, aparece um alerta aqui no painel.'))),
    h('section', { class: 'cartao' }, h('h3', {}, 'Conectar um número'),
      h('div', { class: 'linha-btns' }, nome, h('button', { class: 'btn pri', type: 'button', onclick: novo }, 'Gerar QR')),
      h('small', { class: 'dica' }, 'No celular: WhatsApp > Configurações > Aparelhos conectados > Conectar aparelho, e aponte para o QR.')),
    lista);

  async function novo() {
    const n = nome.value.trim(); if (!n) return nome.focus();
    try { await api.numeroNovo(n); nome.value = ''; toast('QR gerado. Leia com o celular.'); carrega(); }
    catch (e) { toast(e.message, 'erro'); }
  }
  async function carrega() {
    let itens = [];
    try { itens = await api.numeros(); } catch (e) { limpa(lista).append(h('p', { class: 'vazio erro' }, e.message)); return; }
    limpa(lista).append(...(itens.length ? itens.map(n => h('article', { class: 'cartao at-num st-' + n.status },
      h('header', {}, h('h3', {}, n.nome), h('small', {}, { conectado: '● Conectado', aguardando_qr: '● Esperando leitura do QR', reconectando: '● Reconectando…', iniciando: '● Iniciando…', desconectado: '● Desconectado' }[n.status] || n.status)),
      n.numero ? h('p', {}, fmtTel(n.numero) + (n.perfil ? ' · ' + n.perfil : '')) : null,
      n.erro ? h('p', { class: 'msg' }, n.erro) : null,
      n.qr ? h('img', { class: 'at-qr', src: n.qr, alt: 'QR para conectar ' + n.nome, width: 240, height: 240 }) : null,
      h('div', { class: 'linha-btns' },
        n.status === 'desconectado' ? h('button', { class: 'btn mini sec', type: 'button', onclick: async () => { try { await api.numeroNovo(n.nome); carrega(); } catch (e) { toast(e.message, 'erro'); } } }, 'Gerar novo QR') : null,
        h('button', { class: 'btn mini perigo', type: 'button', onclick: async () => { if (await confirma(`Desconectar o número "${n.nome}" do painel? O celular continua normal.`)) { try { await api.numeroSair(n.id); carrega(); } catch (e) { toast(e.message, 'erro'); } } } }, 'Desconectar')))) :
      [h('p', { class: 'vazio' }, 'Nenhum número conectado ainda.')]));
    // enquanto algum QR espera leitura, confere de novo a cada 4 s (o QR muda sozinho)
    if (viva(el) && itens.some(n => ['aguardando_qr', 'iniciando', 'reconectando'].includes(n.status))) setTimeout(() => viva(el) && carrega(), 4000);
  }
  carrega();
}

// ---------- Integrações e alertas ----------
async function integracoes(el) {
  const senha = h('input', { type: 'password', autocomplete: 'off', placeholder: 'Senha do robô (PAINEL_CHAVE)', value: chave(), 'aria-label': 'Senha do robô' });
  const lista = h('div', { class: 'at-avisos' });
  const info = h('p', { class: 'dica', role: 'status' });
  el.append(
    h('p', { class: 'dica ps-intro' }, 'O robô confere de hora em hora os números do WhatsApp, o conector, o Instagram e os erros de envio. Quando algo precisa de correção, aparece aqui, no aviso do topo do Atendimento e no Telegram (junto com os clientes esperando resposta há mais de 30 minutos).'),
    h('div', { class: 'linha-btns' }, h('button', { class: 'btn pri', type: 'button', onclick: () => carrega(true) }, 'Conferir agora'),
      h('button', { class: 'btn sec', type: 'button', onclick: async () => {
        if (!api.real()) return toast('No modo demonstração não há Telegram. Informe a senha do robô abaixo.', 'erro');
        try { await chama('POST', { acao: 'telegram_teste' }); toast('Mensagem de teste enviada no Telegram.'); } catch (e) { toast(e.message, 'erro'); }
      } }, 'Testar aviso no Telegram')),
    info, lista,
    h('section', { class: 'cartao' }, h('h3', {}, 'Senha do robô'),
      h('div', { class: 'linha-btns' }, senha, h('button', { class: 'btn sec', type: 'button', onclick: () => { salvaChave(senha.value); toast(senha.value ? 'Senha salva neste navegador.' : 'Senha apagada.'); setTimeout(() => location.reload(), 400); } }, 'Salvar')),
      h('small', { class: 'dica' }, 'É a mesma senha usada em Mídia > Robô do WhatsApp. Fica só neste navegador.')));
  async function carrega(agora = false) {
    limpa(lista).append(h('p', { class: 'vazio' }, 'Conferindo…'));
    try {
      const r = await api.saude(agora);
      info.textContent = 'Última conferência: ' + (r.verificado_em ? new Date(r.verificado_em).toLocaleString('pt-BR') : '—');
      const ordem = { erro: 0, aviso: 1, ok: 2 };
      limpa(lista).append(...(r.avisos || []).sort((a, b) => ordem[a.nivel] - ordem[b.nivel]).map(a => h('div', { class: 'at-aviso ' + a.nivel },
        h('span', { class: 'at-ic', 'aria-hidden': 'true' }, a.nivel === 'ok' ? '✓' : a.nivel === 'erro' ? '!' : 'i'),
        h('div', {}, h('b', {}, a.area), h('p', {}, a.texto), a.dica ? h('small', {}, 'Como resolver: ' + a.dica) : null))));
    } catch (e) { limpa(lista).append(h('p', { class: 'vazio erro' }, e.message)); }
  }
  carrega();
}

// ---------- Respostas automáticas ----------
async function respostas(el) {
  let itens = [];
  const lista = h('div', { class: 'at-resps' });
  el.append(
    h('p', { class: 'dica ps-intro' }, 'Quando a mensagem do cliente tiver uma das palavras, o robô responde sozinho (no máximo 1 vez a cada 6 horas por contato). Pedidos de post continuam indo para a Mídia.'),
    lista,
    h('div', { class: 'linha-btns' },
      h('button', { class: 'btn sec', type: 'button', onclick: () => { itens.push({ id: String(Date.now()), palavras: [], resposta: '', ativa: true }); desenha(); } }, '+ Nova resposta'),
      h('button', { class: 'btn pri', type: 'button', onclick: salva }, 'Salvar respostas')));
  function desenha() {
    limpa(lista).append(...(itens.length ? itens.map((r, i) => h('div', { class: 'cartao at-resp' },
      h('label', {}, 'Palavras (separadas por vírgula)', h('input', { value: (r.palavras || []).join(', '), oninput: e => { r.palavras = e.target.value.split(',').map(s => s.trim()).filter(Boolean); } })),
      h('label', {}, 'Resposta', h('textarea', { rows: 3, oninput: e => { r.resposta = e.target.value; } }, r.resposta || '')),
      h('div', { class: 'linha-btns' },
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: r.ativa !== false, onchange: e => { r.ativa = e.target.checked; } }), 'Ativa'),
        h('button', { class: 'btn mini perigo', type: 'button', onclick: () => { itens.splice(i, 1); desenha(); } }, 'Remover')))) :
      [h('p', { class: 'vazio' }, 'Nenhuma resposta automática.')]));
  }
  async function salva() {
    try { itens = await api.respostas(itens.filter(r => r.palavras?.length && r.resposta?.trim())); desenha(); toast('Respostas salvas.'); }
    catch (e) { toast(e.message, 'erro'); }
  }
  try { itens = await api.respostas(); if (!itens.length && !api.real()) itens = RESPOSTAS_PADRAO; } catch (e) { toast(e.message, 'erro'); }
  desenha();
}
