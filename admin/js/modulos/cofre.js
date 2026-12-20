// Cofre de senhas e acessos, cifrado no navegador
import { sb, q } from '../supa.js';
import { h, limpa, modal, confirma, toast, copia, carregando, erroEm, dataBR } from '../ui.js';
import { novaConfig, abre, cifra, decifra, geraSenha, totp } from '../cripto.js';

let chave = null;       // só na memória desta aba
let ultimoUso = 0;
const TRAVA_MIN = 5;
setInterval(() => { if (chave && Date.now() - ultimoUso > TRAVA_MIN * 60000) { chave = null; if (location.hash === '#/cofre') location.reload(); } }, 15000);

const CATS = ['Redes sociais', 'Hospedagem e domínios', 'E-mail', 'Banco e pagamentos', 'Sistemas de clientes', 'Ferramentas', 'Outro'];

export async function render(el) {
  carregando(el);
  let config;
  try { config = (await q(sb.from('crm_cofre_config').select('*').limit(1)))[0]; }
  catch (e) { return erroEm(el, e); }
  limpa(el);
  if (!config) return telaCriar(el);
  if (!chave) return telaAbrir(el, config);
  ultimoUso = Date.now();
  return telaItens(el);
}

function aviso() {
  return h('p', { class: 'dica' }, 'Tudo aqui é cifrado no seu navegador (AES-256) antes de ir para o banco. Sem a chave do cofre ninguém consegue ler, nem quem administra o servidor. Se a chave for perdida, os dados não podem ser recuperados.');
}

function telaCriar(el) {
  const s1 = h('input', { type: 'password', minlength: 12, required: true, autocomplete: 'new-password' });
  const s2 = h('input', { type: 'password', minlength: 12, required: true, autocomplete: 'new-password' });
  const msg = h('p', { class: 'msg' });
  el.append(h('form', {
    class: 'cofre-porta', onsubmit: async e => {
      e.preventDefault();
      if (s1.value !== s2.value) { msg.textContent = 'As chaves não são iguais.'; return; }
      msg.className = 'msg ok'; msg.textContent = 'Criando cofre…';
      try {
        const r = await novaConfig(s1.value);
        await q(sb.from('crm_cofre_config').insert(r.config));
        chave = r.chave; ultimoUso = Date.now(); limpa(el); telaItens(el);
      } catch (err) { msg.className = 'msg'; msg.textContent = err.message; }
    }
  }, h('h2', {}, 'Criar o cofre da equipe'), aviso(),
    h('p', {}, 'Escolha uma chave forte (mínimo 12 caracteres, ideal uma frase) e combine pessoalmente com Guilherme e Miguel. Ela é diferente da senha de login.'),
    h('label', {}, 'Chave do cofre', s1), h('label', {}, 'Repita a chave', s2),
    h('button', { class: 'btn pri largo', type: 'submit' }, 'Criar cofre'), msg));
}

function telaAbrir(el, config) {
  const s = h('input', { type: 'password', required: true, autocomplete: 'off' });
  const msg = h('p', { class: 'msg' });
  el.append(h('form', {
    class: 'cofre-porta', onsubmit: async e => {
      e.preventDefault(); msg.className = 'msg ok'; msg.textContent = 'Abrindo…';
      const k = await abre(s.value, config);
      if (!k) { msg.className = 'msg'; msg.textContent = 'Chave do cofre incorreta.'; s.select(); return; }
      chave = k; ultimoUso = Date.now(); limpa(el); telaItens(el);
    }
  }, h('h2', {}, '🔒 Cofre trancado'), aviso(),
    h('label', {}, 'Chave do cofre', s),
    h('button', { class: 'btn pri largo', type: 'submit' }, 'Abrir cofre'), msg,
    h('p', { class: 'dica' }, `O cofre tranca sozinho após ${TRAVA_MIN} minutos sem uso.`)));
  setTimeout(() => s.focus(), 30);
}

async function telaItens(el) {
  const busca = h('input', { type: 'search', placeholder: 'Buscar acesso…', oninput: () => desenha() });
  const lista = h('div', { class: 'cofre-lista' });
  el.append(h('div', { class: 'ferramentas' }, busca, h('span', { class: 'esp' }),
    h('button', { class: 'btn sec', type: 'button', onclick: () => { chave = null; limpa(el); render(el); } }, '🔒 Trancar'),
    h('button', { class: 'btn pri', type: 'button', onclick: () => editar() }, '+ acesso')), lista);
  let itens = [];
  async function carrega() {
    carregando(lista);
    try { itens = await q(sb.from('crm_cofre').select('*').order('categoria').order('rotulo')); desenha(); }
    catch (e) { erroEm(lista, e); }
  }
  function desenha() {
    ultimoUso = Date.now();
    const t = busca.value.toLowerCase();
    const vis = itens.filter(i => !t || (i.rotulo + (i.categoria || '')).toLowerCase().includes(t));
    limpa(lista);
    if (!vis.length) { lista.append(h('p', { class: 'vazio' }, itens.length ? 'Nada encontrado.' : 'Nenhum acesso guardado ainda.')); return; }
    lista.append(...vis.map(i => linha(i)));
  }
  function linha(i) {
    const det = h('div', { class: 'cofre-det' });
    let aberto = false, timer = null;
    const item = h('article', { class: 'cofre-item' },
      h('button', {
        class: 'cofre-cab', type: 'button', onclick: async () => {
          ultimoUso = Date.now(); aberto = !aberto; limpa(det); clearInterval(timer);
          if (!aberto) return;
          try {
            const d = await decifra(chave, i.iv, i.cifrado);
            const campo = (rot, val, secreto) => val ? h('div', { class: 'cofre-campo' }, h('small', {}, rot),
              h('code', { class: secreto ? 'borrado' : '', onclick: e => e.currentTarget.classList.toggle('borrado') }, val),
              h('button', { class: 'btn mini sec', type: 'button', onclick: () => { ultimoUso = Date.now(); copia(val, rot + ' copiado. Será limpo em 30 s.'); setTimeout(() => navigator.clipboard.writeText('').catch(() => { }), 30000); } }, 'Copiar')) : null;
            const codigo = h('code', {}, '······');
            det.append(...[campo('Usuário / login', d.usuario), campo('Senha', d.senha, true),
              d.url ? h('div', { class: 'cofre-campo' }, h('small', {}, 'Endereço'), h('a', { href: /^https?:/.test(d.url) ? d.url : 'https://' + d.url, target: '_blank', rel: 'noopener noreferrer' }, d.url)) : null,
              d.totp ? h('div', { class: 'cofre-campo' }, h('small', {}, 'Código 2FA agora'), codigo, h('button', { class: 'btn mini sec', type: 'button', onclick: () => copia(codigo.dataset.v || '') }, 'Copiar')) : null,
              d.notas ? h('div', { class: 'cofre-campo cheio' }, h('small', {}, 'Notas'), h('p', {}, d.notas)) : null,
              h('div', { class: 'linha-btns' }, h('small', { class: 'dica' }, 'Atualizado em ' + dataBR(i.atualizado_em)), h('span', { class: 'esp' }),
                h('button', { class: 'btn mini sec', type: 'button', onclick: () => editar(i, d) }, 'Editar'))].filter(Boolean));
            if (d.totp) {
              const tick = async () => { try { const r = await totp(d.totp); codigo.textContent = r.codigo.replace(/(\d{3})/, '$1 ') + `  (${r.resta}s)`; codigo.dataset.v = r.codigo; } catch (e) { codigo.textContent = e.message; } };
              tick(); timer = setInterval(() => { if (!document.body.contains(codigo) || !chave) return clearInterval(timer); tick(); }, 1000);
            }
          } catch { det.append(h('p', { class: 'msg' }, 'Não consegui decifrar este item.')); }
        }
      }, h('span', { class: 'cadeado' }, '🔑'), h('strong', {}, i.rotulo), h('small', {}, i.categoria || '')),
      det);
    return item;
  }

  async function editar(reg = null, dados = {}) {
    ultimoUso = Date.now();
    const f = {
      rotulo: h('input', { required: true, value: reg?.rotulo || '', placeholder: 'Ex.: Instagram da Cotidiana' }),
      categoria: h('select', {}, h('option', { value: '' }, '—'), CATS.map(c => h('option', { value: c }, c))),
      usuario: h('input', { value: dados.usuario || '', autocomplete: 'off' }),
      senha: h('input', { type: 'password', value: dados.senha || '', autocomplete: 'new-password' }),
      url: h('input', { value: dados.url || '', placeholder: 'https://' }),
      totp: h('input', { value: dados.totp || '', autocomplete: 'off', placeholder: 'Chave base32 (opcional)' }),
      notas: h('textarea', { rows: 3 }),
    };
    f.categoria.value = reg?.categoria || ''; f.notas.value = dados.notas || '';
    const mostra = h('button', { class: 'btn mini sec', type: 'button', onclick: () => { f.senha.type = f.senha.type === 'password' ? 'text' : 'password'; } }, 'Ver');
    const gera = h('button', { class: 'btn mini sec', type: 'button', onclick: () => { f.senha.value = geraSenha(20); f.senha.type = 'text'; } }, 'Gerar forte');
    const msg = h('p', { class: 'msg' });
    const m = modal(reg ? 'Editar acesso' : 'Novo acesso', h('form', {
      class: 'form', onsubmit: async e => {
        e.preventDefault(); ultimoUso = Date.now();
        try {
          const c = await cifra(chave, { usuario: f.usuario.value, senha: f.senha.value, url: f.url.value.trim(), totp: f.totp.value.trim(), notas: f.notas.value });
          const linha = { rotulo: f.rotulo.value.trim(), categoria: f.categoria.value || null, ...c };
          if (reg) await q(sb.from('crm_cofre').update(linha).eq('id', reg.id)); else await q(sb.from('crm_cofre').insert(linha));
          toast('Acesso salvo (cifrado).'); m.fecha(); carrega();
        } catch (err) { msg.textContent = err.message; }
      }
    },
      h('div', { class: 'grade-form' },
        h('label', {}, 'Nome visível (não é cifrado, não coloque segredo aqui) *', f.rotulo),
        h('label', {}, 'Categoria', f.categoria),
        h('label', {}, 'Usuário / login', f.usuario),
        h('label', {}, h('span', { class: 'rot-acoes' }, 'Senha', mostra, gera), f.senha),
        h('label', {}, 'Endereço de acesso', f.url),
        h('label', {}, 'Chave 2FA da conta (gera o código aqui)', f.totp),
        h('label', { class: 'cheio' }, 'Notas (cifradas)', f.notas)),
      msg,
      h('div', { class: 'linha-btns' },
        reg ? h('button', { class: 'btn perigo', type: 'button', onclick: async () => { if (await confirma(`Apagar o acesso "${reg.rotulo}"?`)) { await q(sb.from('crm_cofre').delete().eq('id', reg.id)); m.fecha(); carrega(); } } }, 'Apagar') : null,
        h('span', { class: 'esp' }),
        h('button', { class: 'btn sec', type: 'button', onclick: () => m.fecha() }, 'Cancelar'),
        h('button', { class: 'btn pri', type: 'submit' }, 'Salvar cifrado'))), { largo: true });
  }
  await carrega();
}
