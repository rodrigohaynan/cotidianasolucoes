// Painel "Ajustes da arte" do padrão fixo, igual em Notícias e posts e no editor da Semana: esfumaçado, transparência das duas faixas
// e lugar da logo. Tudo o que não está aqui (letras, linhas, enquadramento, cores, desenho da logo) é sempre igual.
// Um botão só guarda tudo como o padrão do cliente e outro volta a peça para ele.
import { sb, q } from '../supa.js';
import { h, toast } from '../ui.js';
import { lugarLogo, lugarPronto, LUGARES_LOGO, grauFumaca, nomeFumaca, transparencia, nomeTransp } from '../noticias/padrao-fixo.js';

export const CAMPOS = ['fumaca', 'transp_texto', 'transp_logo', 'logoLivre'];
const BARRAS = [
  { k: 'fumaca', r: 'Esfumaçado da foto', a: 'Grau do esfumaçado', ve: (v, m) => grauFumaca(v, m), nome: nomeFumaca },
  { k: 'transp_texto', r: 'Faixa do texto', a: 'Transparência da faixa do texto', ve: (v, m) => transparencia(v, m, 'transp_texto'), nome: nomeTransp },
  { k: 'transp_logo', r: 'Faixa da logo', a: 'Transparência da faixa da logo', ve: (v, m) => transparencia(v, m, 'transp_logo'), nome: nomeTransp },
];
const igual = (a, b) => (!a && !b) || !!(a && b && ['x', 'y', 'esc'].every(k => Math.abs(a[k] - b[k]) < 0.002));

// marca(), logo(), formato(), temFoto(): valores atuais; peca(): objeto com os CAMPOS (nulo = vale o do cliente);
// mudou(): redesenha; antes(): chamado antes de mudar (desfazer)
export function painelAjustes({ marca, logo, formato, temFoto, peca, mudou, antes = () => { } }) {
  const barras = BARRAS.map(b => {
    const val = h('b', {}), inp = h('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': b.a, onpointerdown: () => antes(), onfocus: () => antes(), oninput: () => { peca()[b.k] = +inp.value / 100; pinta(); mudou(); } });
    return { ...b, val, inp, el: h('label', { class: 'aj-barra' }, h('span', {}, b.r + ' ', val), inp) };
  });
  const semFoto = h('small', { class: 'dica' }, 'O esfumaçado e a transparência aparecem quando a arte tem foto.');
  const chips = LUGARES_LOGO.map(l => h('button', { type: 'button', class: 'btn mini sec', 'data-v': l.v, onclick: () => { antes(); peca().logoLivre = lugarPronto(l.v, logo(), formato()); pinta(); mudou(); } }, l.r));
  const tam = h('input', { type: 'range', min: 0.06, max: 0.6, step: 0.01, 'aria-label': 'Tamanho da logo', onpointerdown: () => antes(), onfocus: () => antes(), oninput: () => { const l = atual(); if (l) { peca().logoLivre = { ...l, esc: +tam.value }; pinta(); mudou(); } } });
  const linhaTam = h('label', { class: 'aj-barra' }, h('span', {}, 'Tamanho da logo'), tam);
  const blocoLogo = h('div', { class: 'aj-logo' }, h('span', {}, 'Lugar da logo (ou arraste na arte)'), h('div', { class: 'nt-enq-linha' }, chips), linhaTam);
  const guardar = h('button', { type: 'button', class: 'btn mini pri', onclick: guarda }, 'Usar sempre neste cliente');
  const voltar = h('button', { type: 'button', class: 'btn mini sec', onclick: () => { antes(); CAMPOS.forEach(k => { peca()[k] = null; }); pinta(); mudou(); } }, 'Voltar ao padrão do cliente');
  const linhaBts = h('div', { class: 'nt-enq-linha' }, guardar, voltar);
  const el = h('div', { class: 'nt-enquadra aj-arte' }, h('strong', {}, 'Ajustes da arte'), barras.map(b => b.el), semFoto, blocoLogo, linhaBts,
    h('small', { class: 'dica' }, 'Letras, linhas, enquadramento e o desenho da logo são sempre iguais.'));
  const atual = () => lugarLogo(peca().logoLivre, marca(), formato());
  function pinta() {
    const m = marca(), p = peca(), f = formato(), img = logo(), foto = temFoto(), l = atual();
    let dif = false;
    for (const b of barras) { const v = b.ve(p[b.k], m); b.inp.value = Math.round(v * 100); b.val.textContent = b.nome(v); b.inp.disabled = !foto; if (Math.abs(v - b.ve(null, m)) > 0.001) dif = true; }
    semFoto.hidden = foto; blocoLogo.hidden = !m.logo;
    chips.forEach(c => c.classList.toggle('on', c.dataset.v === 'rodape' ? !l : !!l && igual(l, lugarPronto(c.dataset.v, img, f))));
    linhaTam.hidden = !l; if (l) tam.value = l.esc;
    linhaBts.hidden = !dif && igual(l, lugarLogo(null, m, f));
  }
  async function guarda() {
    const m = marca(), f = formato(), l = atual(), lugares = { ...(m.logo_lugar || {}) }; if (!m.id) return;
    if (l) lugares[f] = { x: +l.x.toFixed(4), y: +l.y.toFixed(4), esc: +l.esc.toFixed(4), fx: 1 }; else delete lugares[f];
    const novo = { logo_lugar: lugares }; for (const b of barras) novo[b.k] = b.ve(peca()[b.k], m);
    try { await q(sb.from('crm_artes_marcas').update(novo).eq('id', m.id)); Object.assign(m, novo); pinta(); toast(`Guardado: as próximas artes de ${m.nome} já saem assim.`); }
    catch (e) { toast('Não consegui salvar: ' + e.message, 'erro'); }
  }
  return { el, pinta };
}
// o que fica gravado na peça: o que foi visto (não muda se o padrão do cliente mudar depois)
export function ajustesParaSalvar(p, marca, formato) {
  const r = { logoLivre: lugarLogo(p.logoLivre, marca, formato) || { rodape: true } };
  for (const b of BARRAS) r[b.k] = b.ve(p[b.k], marca);
  return r;
}
