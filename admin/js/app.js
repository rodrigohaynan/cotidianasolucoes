import { sb, q, traduz, equipe } from './supa.js';
import { h, limpa, toast, confirma } from './ui.js';
import { MODO_TESTE } from './config.js';
import { exportar, importar, zerar } from './teste.js';

const raiz = document.getElementById('app');

// Módulos do painel. Cada um fica em js/modulos/<arquivo>.js e exporta render(el, ctx). O menu mostra os GRUPOS, logo abaixo.
const MODULOS = [
  { id: 'painel', rot: 'Início', ico: 'M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z', arq: 'painel' },
  { id: 'dia', rot: 'Tarefas da equipe', ico: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9', arq: 'dia' },
  { id: 'atendimento', rot: 'Conversas', ico: 'M7 9h10M7 13h6M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z', arq: 'atendimento' },
  { id: 'agenda', rot: 'Agenda', ico: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', arq: 'agenda' },
  { id: 'clientes', rot: 'Clientes e leads', ico: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8', arq: 'cadastros' },
  { id: 'contratos', rot: 'Contratos', ico: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4', arq: 'cadastros' },
  { id: 'projetos', rot: 'Projetos', ico: 'M2 7h20v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20', arq: 'projetos' },
  { id: 'modelos', rot: 'Modelos de contrato', ico: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5', arq: 'modelos' },
  { id: 'caixa', rot: 'Caixa', ico: 'M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6', arq: 'caixa' },
  { id: 'plataformas', rot: 'Sites e redes', ico: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20', arq: 'cadastros' },
  { id: 'mensagens', rot: 'Mensagens e automações', ico: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z', arq: 'mensagens' },
  { id: 'midia', rot: 'Mídia', ico: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM3 16l5-5 4 4 3-3 6 6M15.5 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z', arq: 'midia' },
  { id: 'captacao', rot: 'Captação', ico: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3', arq: 'captacao' },
  { id: 'mapa', rot: 'Mapa e potencial', ico: 'M1 6v16l7-4 8 4 7-4V2l-7 4-8-4zM8 2v16M16 6v16', arq: 'mapa' },
  { id: 'cofre', rot: 'Cofre de senhas', ico: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7 11V7a5 5 0 0 1 10 0v4', arq: 'cofre' },
];

// Menu lateral: poucas áreas. Quando a área tem mais de uma tela, elas viram abas ao lado do título.
// Os endereços (#/clientes, #/mapa...) não mudam; o ícone é o da primeira tela.
const GRUPOS = [
  { rot: 'Início', telas: ['painel'] },
  { rot: 'Agenda', telas: ['agenda', 'dia'] },
  { rot: 'Clientes', telas: ['clientes', 'captacao', 'mapa'] },
  { rot: 'Atendimento', telas: ['atendimento', 'mensagens'] },
  { rot: 'Mídia', telas: ['midia'] },
  { rot: 'Financeiro', telas: ['caixa', 'contratos', 'modelos'] },
  { rot: 'Projetos', telas: ['projetos', 'plataformas'] },
  { rot: 'Cofre de senhas', telas: ['cofre'] },
];
const modulo = id => MODULOS.find(m => m.id === id);

function icone(d) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d); s.append(p); return s;
}

// ---------- Telas de acesso ----------
function telaAcesso(conteudo) {
  limpa(raiz).append(h('main', { class: 'acesso' },
    h('div', { class: 'acesso-caixa' },
      h('div', { class: 'marca' }, h('img', { src: '/img/simbolo.webp', alt: '', width: 38, height: 33 }),
        h('span', {}, 'Cotidiana', h('small', {}, 'ÁREA INTERNA'))),
      conteudo)));
}

function telaLogin(modo = 'entrar') {
  const msg = h('p', { class: 'msg', role: 'alert' });
  const email = h('input', { type: 'email', required: true, autocomplete: 'username', placeholder: 'seu@email.com' });
  const senha = h('input', { type: 'password', required: true, minlength: 8, autocomplete: modo === 'entrar' ? 'current-password' : 'new-password', placeholder: 'Senha' });
  const botao = h('button', { class: 'btn pri largo', type: 'submit' }, modo === 'entrar' ? 'Entrar' : 'Criar acesso');
  const form = h('form', {
    onsubmit: async e => {
      e.preventDefault(); botao.disabled = true; msg.textContent = '';
      try {
        if (modo === 'entrar') {
          const { error } = await sb.auth.signInWithPassword({ email: email.value.trim(), password: senha.value });
          if (error) throw error;
          await iniciar();
        } else {
          const { data, error } = await sb.auth.signUp({ email: email.value.trim(), password: senha.value,
            options: { emailRedirectTo: location.origin + '/admin/' } });
          if (error) throw error;
          if (data.session) await iniciar();
          else { msg.className = 'msg ok'; msg.textContent = 'Enviamos um link de confirmação para o seu e-mail. Confirme e depois volte aqui para entrar.'; }
        }
      } catch (err) { msg.className = 'msg'; msg.textContent = traduz(err.message); }
      botao.disabled = false;
    }
  },
    h('h1', {}, modo === 'entrar' ? 'Entrar no painel' : 'Primeiro acesso'),
    h('p', { class: 'sub' }, modo === 'entrar' ? 'Acesso restrito à equipe da Cotidiana.' : 'Use o e-mail que foi liberado para a equipe. Depois você vai ativar a verificação em duas etapas.'),
    h('label', {}, 'E-mail', email),
    h('label', {}, 'Senha', senha),
    botao, msg,
    h('button', { class: 'link', type: 'button', onclick: () => telaLogin(modo === 'entrar' ? 'criar' : 'entrar') },
      modo === 'entrar' ? 'Primeiro acesso? Criar senha' : 'Já tenho acesso. Entrar'),
    modo === 'entrar' ? h('button', { class: 'link', type: 'button', onclick: esqueci }, 'Esqueci a senha') : null);
  telaAcesso(form);
  setTimeout(() => email.focus(), 30);

  async function esqueci() {
    if (!email.value) { msg.textContent = 'Digite seu e-mail acima e clique de novo em "Esqueci a senha".'; return; }
    const { error } = await sb.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: location.origin + '/admin/#nova-senha' });
    msg.className = error ? 'msg' : 'msg ok';
    msg.textContent = error ? traduz(error.message) : 'Se o e-mail tiver acesso, enviamos um link para criar nova senha.';
  }
}

function telaNovaSenha() {
  const msg = h('p', { class: 'msg', role: 'alert' });
  const senha = h('input', { type: 'password', required: true, minlength: 8, autocomplete: 'new-password' });
  telaAcesso(h('form', {
    onsubmit: async e => {
      e.preventDefault();
      const { error } = await sb.auth.updateUser({ password: senha.value });
      if (error) { msg.textContent = traduz(error.message); return; }
      history.replaceState(null, '', '/admin/'); toast('Senha alterada.'); iniciar();
    }
  }, h('h1', {}, 'Nova senha'), h('label', {}, 'Nova senha (mín. 8 caracteres)', senha),
    h('button', { class: 'btn pri largo', type: 'submit' }, 'Salvar senha'), msg));
}

function campoCodigo() {
  return h('input', { inputmode: 'numeric', pattern: '[0-9]{6}', maxlength: 6, required: true, autocomplete: 'one-time-code', class: 'codigo', placeholder: '000000' });
}

async function telaAtivar2FA() {
  // remove tentativas antigas não concluídas
  const { data: lf } = await sb.auth.mfa.listFactors();
  for (const f of (lf?.all || [])) if (f.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: f.id });

  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Cotidiana Admin ' + new Date().toLocaleDateString('pt-BR'), issuer: 'Cotidiana Admin' });
  if (error) { telaAcesso(h('p', { class: 'msg' }, traduz(error.message))); return; }
  const msg = h('p', { class: 'msg', role: 'alert' });
  const codigo = campoCodigo();
  const qr = h('img', { class: 'qr', alt: 'QR code para o app autenticador', width: 200, height: 200 });
  qr.src = data.totp.qr_code;
  telaAcesso(h('form', {
    onsubmit: async e => {
      e.preventDefault();
      const r = await sb.auth.mfa.challengeAndVerify({ factorId: data.id, code: codigo.value.trim() });
      if (r.error) { msg.textContent = traduz(r.error.message); codigo.select(); return; }
      toast('Verificação em duas etapas ativada.'); iniciar();
    }
  },
    h('h1', {}, 'Ative a verificação em duas etapas'),
    h('p', { class: 'sub' }, 'Obrigatório para entrar no painel. Abra o Google Authenticator, Microsoft Authenticator ou Authy, toque em adicionar e leia o código abaixo.'),
    qr,
    h('details', {}, h('summary', {}, 'Não consigo ler o QR code'), h('p', {}, 'Digite esta chave no app: '), h('code', { class: 'chave' }, data.totp.secret)),
    h('label', {}, 'Código de 6 dígitos que aparece no app', codigo),
    h('button', { class: 'btn pri largo', type: 'submit' }, 'Ativar e entrar'), msg,
    h('button', { class: 'link', type: 'button', onclick: sair }, 'Sair')));
}

async function telaCodigo2FA() {
  const { data: lf } = await sb.auth.mfa.listFactors();
  const fator = (lf?.totp || []).find(f => f.status === 'verified');
  if (!fator) return telaAtivar2FA();
  const msg = h('p', { class: 'msg', role: 'alert' });
  const codigo = campoCodigo();
  telaAcesso(h('form', {
    onsubmit: async e => {
      e.preventDefault();
      const r = await sb.auth.mfa.challengeAndVerify({ factorId: fator.id, code: codigo.value.trim() });
      if (r.error) { msg.textContent = traduz(r.error.message); codigo.select(); return; }
      iniciar();
    }
  },
    h('h1', {}, 'Verificação em duas etapas'),
    h('p', { class: 'sub' }, 'Digite o código de 6 dígitos do seu app autenticador.'),
    h('label', {}, 'Código', codigo),
    h('button', { class: 'btn pri largo', type: 'submit' }, 'Confirmar'), msg,
    h('button', { class: 'link', type: 'button', onclick: sair }, 'Entrar com outra conta')));
  setTimeout(() => codigo.focus(), 30);
}

async function sair() {
  await sb.auth.signOut();
  sessionStorage.clear();
  telaLogin();
}

// ---------- Painel ----------
let usuario = null;
let membro = null;

async function iniciar() {
  if (location.hash.startsWith('#nova-senha') || location.hash.includes('type=recovery')) {
    const { data } = await sb.auth.getSession();
    if (data.session) return telaNovaSenha();
  }
  const { data: s } = await sb.auth.getSession();
  if (!s.session) return telaLogin();
  usuario = s.session.user;
  window.__eu = usuario.email || '';

  const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal.currentLevel !== 'aal2') {
    return aal.nextLevel === 'aal2' ? telaCodigo2FA() : telaAtivar2FA();
  }

  try {
    const lista = await equipe(true);
    const meuEmail = MODO_TESTE ? (localStorage.getItem('teste-eu') || 'rodrigo@teste') : (usuario.email || '');
    window.__equipe = lista;
    membro = lista.find(e => e.email.toLowerCase() === meuEmail.toLowerCase());
  } catch (e) { membro = null; }
  if (!membro) {
    telaAcesso(h('div', {},
      h('h1', {}, 'Acesso ainda não liberado'),
      h('p', { class: 'sub' }, `O e-mail ${usuario.email} entrou com 2FA, mas ainda não está na equipe do painel (ou o e-mail não foi confirmado). Peça para o Rodrigo liberar.`),
      h('button', { class: 'btn sec largo', type: 'button', onclick: sair }, 'Sair')));
    return;
  }
  montaCasca();
  navega();
}

function montaCasca() {
  const nav = h('nav', { class: 'menu', 'aria-label': 'Áreas do painel' },
    GRUPOS.map(g => h('a', { href: '#/' + g.telas[0], 'data-id': g.telas[0], onclick: () => document.body.classList.remove('menu-aberto') }, icone(modulo(g.telas[0]).ico), h('span', {}, g.rot))));
  limpa(raiz).append(
    h('div', { class: 'casca' },
      h('aside', { class: 'lateral' },
        h('a', { class: 'marca', href: '#/painel' }, h('img', { src: '/img/simbolo.webp', alt: '', width: 32, height: 28 }),
          h('span', {}, 'Cotidiana', h('small', {}, 'PAINEL INTERNO'))),
        nav,
        MODO_TESTE ? blocoTesteSinc() : h('div', { class: 'eu' },
          h('span', { class: 'bolinha', style: { background: membro.cor } }),
          h('div', {}, h('strong', {}, membro.nome), h('small', {}, '2FA ativo')),
          h('button', { class: 'ico', type: 'button', title: 'Sair', 'aria-label': 'Sair', onclick: sair }, '⎋'))),
      h('div', { class: 'principal' },
        h('header', { class: 'barra' },
          h('button', { class: 'ico menu-btn', type: 'button', 'aria-label': 'Abrir menu', onclick: () => document.body.classList.toggle('menu-aberto') }, '☰'),
          h('h1', { id: 'tituloModulo' }, ''),
          h('nav', { id: 'telasGrupo', class: 'telas', 'aria-label': 'Telas desta área' }),
          MODO_TESTE ? h('span', { class: 'selo-teste', title: 'Sem login. Os dados ficam só neste navegador.' }, 'MODO TESTE') : null,
          h('a', { class: 'ver-site', href: '/', target: '_blank', rel: 'noopener' }, 'Ver site')),
        h('main', { id: 'conteudo', class: 'conteudo' }))),
    h('div', { class: 'veu', onclick: () => document.body.classList.remove('menu-aberto') }));
}

// Modo teste: escolher quem está usando e guardar/levar os dados de teste
function blocoTesteSinc() {
  const eq = (window.__equipe || []);
  const sel = h('select', { 'aria-label': 'Quem está usando', onchange: e => { localStorage.setItem('teste-eu', e.target.value); location.reload(); } },
    eq.map(p => h('option', { value: p.email }, p.nome)));
  sel.value = membro.email;
  const arq = h('input', { type: 'file', accept: 'application/json', style: { display: 'none' }, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    try { await importar(f); toast('Dados importados.'); setTimeout(() => location.reload(), 600); } catch { toast('Arquivo inválido.', 'erro'); }
  } });
  return h('div', { class: 'eu teste' },
    h('label', {}, 'Usando como', sel),
    h('details', {}, h('summary', {}, 'Dados de teste'),
      h('small', {}, 'Sem login. Os dados ficam só neste navegador.'),
      h('div', { class: 'linha-btns' },
        h('button', { class: 'btn mini sec', type: 'button', title: 'Baixa um arquivo com todos os dados de teste', onclick: exportar }, 'Exportar'),
        h('button', { class: 'btn mini sec', type: 'button', title: 'Carrega dados exportados de outro aparelho', onclick: () => arq.click() }, 'Importar'),
        h('button', { class: 'btn mini perigo', type: 'button', onclick: async () => { if (await confirma('Apagar todos os dados de teste deste navegador?')) { zerar(); location.reload(); } } }, 'Zerar'))), arq);
}

const cache = {};
async function navega() {
  if (!membro) return;
  const id = (location.hash.match(/^#\/([\w-]+)/) || [])[1] || 'painel';
  // endereços antigos: robô de pesar e notícias agora ficam dentro de Mídia
  if (id === 'pesar' || id === 'noticias') { location.replace('#/midia/' + id); return; }
  const m = MODULOS.find(x => x.id === id) || MODULOS[0];
  const g = GRUPOS.find(x => x.telas.includes(m.id));
  document.querySelectorAll('.menu a').forEach(a => { const on = a.dataset.id === g.telas[0]; a.classList.toggle('ativo', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.getElementById('tituloModulo').textContent = g.rot;
  const telas = limpa(document.getElementById('telasGrupo'));
  telas.hidden = g.telas.length < 2;
  if (!telas.hidden) telas.append(...g.telas.map(t => h('a', { href: '#/' + t, 'aria-current': t === m.id ? 'page' : null }, modulo(t).rot)));
  document.title = m.rot + ' · Cotidiana Admin';
  document.querySelectorAll('.modal-fundo').forEach(m => m.remove());
  const el = limpa(document.getElementById('conteudo'));
  el.append(h('p', { class: 'vazio' }, 'Carregando…'));
  try {
    cache[m.arq] = cache[m.arq] || await import(`./modulos/${m.arq}.js`);
    limpa(el);
    await cache[m.arq].render(el, { modulo: m.id, usuario, membro, navega });
  } catch (e) {
    console.error(e);
    limpa(el).append(h('p', { class: 'vazio erro' }, 'Não consegui abrir este módulo: ' + traduz(e.message || String(e))));
  }
}

window.addEventListener('hashchange', () => { if (location.hash.startsWith('#/')) navega(); });

// Sai sozinho depois de 30 minutos sem uso
let ultimo = Date.now();
['click', 'keydown', 'pointermove', 'touchstart'].forEach(ev => addEventListener(ev, () => { ultimo = Date.now(); }, { passive: true }));
setInterval(() => { if (!MODO_TESTE && membro && Date.now() - ultimo > 30 * 60 * 1000) { membro = null; sair(); toast('Sessão encerrada por inatividade.'); } }, 30000);

sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') telaNovaSenha(); });

iniciar();
