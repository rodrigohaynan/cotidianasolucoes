// Controle do lugar do logo no padrão fixo (Notícias e posts e editor da Semana): lugares prontos, tamanho e "Usar sempre neste cliente".
// O arquivo do logo nunca muda; o lugar pode ser também arrastado na própria arte.
import { sb, q } from '../supa.js';
import { h, toast } from '../ui.js';
import { lugarLogo, lugarPronto, LUGARES_LOGO } from '../noticias/padrao-fixo.js';

const NOMES = { feed: 'feed', quadrado: 'feed quadrado', story: 'story e reels' };
const igual = (a, b) => (!a && !b) || !!(a && b && ['x', 'y', 'esc'].every(k => Math.abs(a[k] - b[k]) < 0.002));

// marca(), logo(), formato(): valores atuais; le()/poe(v): lugar guardado na peça; antes(): chamado antes de mudar (desfazer)
export function controleLogo({ marca, logo, formato, le, poe, antes = () => { } }) {
  const chips = LUGARES_LOGO.map(l => h('button', { type: 'button', class: 'btn mini sec', 'data-v': l.v, onclick: () => { antes(); poe(lugarPronto(l.v, logo(), formato())); pinta(); } }, l.r));
  const tam = h('input', { type: 'range', min: 0.06, max: 0.6, step: 0.01, 'aria-label': 'Tamanho da logo', onpointerdown: () => antes(), oninput: () => { const l = lugarLogo(le(), marca(), formato()); if (l) { poe({ ...l, esc: +tam.value }); pinta(); } } });
  const linhaTam = h('div', { class: 'nt-enq-linha' }, h('span', {}, 'Tamanho'), tam);
  const sempre = h('button', { type: 'button', class: 'btn mini sec', onclick: guarda }, 'Usar sempre neste cliente');
  const linhaSempre = h('div', { class: 'nt-enq-linha' }, sempre);
  const el = h('div', { class: 'nt-enquadra nt-logo' }, h('div', { class: 'nt-enq-linha' }, h('strong', {}, 'Logo'), chips), linhaTam, linhaSempre,
    h('small', { class: 'dica' }, 'Arraste a logo na arte ou escolha um lugar. O desenho da logo não muda.'));
  function pinta() {
    const f = formato(), l = lugarLogo(le(), marca(), f), img = logo();
    chips.forEach(b => b.classList.toggle('on', b.dataset.v === 'rodape' ? !l : !!l && igual(l, lugarPronto(b.dataset.v, img, f))));
    linhaTam.hidden = !l; if (l) tam.value = l.esc;
    linhaSempre.hidden = igual(l, lugarLogo(null, marca(), f));
  }
  async function guarda() {
    const m = marca(), f = formato(), l = lugarLogo(le(), m, f), lugares = { ...(m.logo_lugar || {}) }; if (!m.id) return;
    if (l) lugares[f] = { x: +l.x.toFixed(4), y: +l.y.toFixed(4), esc: +l.esc.toFixed(4), fx: 1 }; else delete lugares[f];
    try { await q(sb.from('crm_artes_marcas').update({ logo_lugar: lugares }).eq('id', m.id)); m.logo_lugar = lugares; pinta(); toast(`Lugar da logo de ${m.nome} guardado para ${NOMES[f] || f}.`); }
    catch (e) { toast('Não consegui salvar: ' + e.message, 'erro'); }
  }
  return { el, pinta };
}
// lugar que fica gravado na peça: o que foi visto (não muda se o do cliente mudar depois)
export const lugarParaSalvar = (valor, marca, formato) => lugarLogo(valor, marca, formato) || { rodape: true };
