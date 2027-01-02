// Pequenos ajudantes de interface (sem framework)

// Cria elemento: h('div', {class:'x', onclick:fn}, filho1, 'texto', ...)
export function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v; // só usar com texto nosso, nunca com dados digitados
    else if (k === 'style' && typeof v === 'object') { for (const [p, x] of Object.entries(v)) { if (x == null) continue; if (p.startsWith('--')) el.style.setProperty(p, x); else el.style[p] = x; } }
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const f of filhos.flat(Infinity)) {
    if (f == null || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return el;
}

export function limpa(el) { while (el.firstChild) el.firstChild.remove(); return el; }

const moedaFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const moeda = v => moedaFmt.format(Number(v || 0));
export const dataBR = d => d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR') : '—';
export const horaBR = d => d ? new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
export const dataHoraBR = d => d ? `${dataBR(d)} ${horaBR(d)}` : '—';
export function hojeISO(desloc = 0) {
  const d = new Date(); d.setDate(d.getDate() + desloc);
  return d.toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso local
}
// valor para <input type=datetime-local>
export function paraLocal(iso) {
  if (!iso) return '';
  const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function toast(msg, tipo = 'ok') {
  let box = document.getElementById('toasts');
  if (!box) { box = h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); }
  const t = h('div', { class: 'toast ' + tipo }, msg);
  box.append(t);
  setTimeout(() => t.classList.add('sai'), 3200);
  setTimeout(() => t.remove(), 3700);
}

// Janela modal. Retorna {fecha, corpo}
export function modal(titulo, conteudo, { largo = false } = {}) {
  const fundo = h('div', { class: 'modal-fundo', onclick: e => { if (e.target === fundo) fecha(); } });
  const corpo = h('div', { class: 'modal-corpo' }, conteudo);
  const caixa = h('div', { class: 'modal' + (largo ? ' largo' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo },
    h('div', { class: 'modal-topo' }, h('h2', {}, titulo),
      h('button', { class: 'ico', type: 'button', 'aria-label': 'Fechar', onclick: () => fecha() }, '✕')),
    corpo);
  fundo.append(caixa);
  function esc(e) { if (e.key === 'Escape') fecha(); }
  function fecha() { fundo.remove(); document.removeEventListener('keydown', esc); }
  document.addEventListener('keydown', esc);
  document.body.append(fundo);
  setTimeout(() => caixa.querySelector('input,select,textarea,button:not(.ico)')?.focus(), 30);
  return { fecha, corpo };
}

export function confirma(texto) {
  return new Promise(res => {
    const m = modal('Confirmar', h('div', {},
      h('p', {}, texto),
      h('div', { class: 'linha-btns' },
        h('button', { class: 'btn sec', type: 'button', onclick: () => { m.fecha(); res(false); } }, 'Cancelar'),
        h('button', { class: 'btn perigo', type: 'button', onclick: () => { m.fecha(); res(true); } }, 'Confirmar'))));
  });
}

export async function copia(texto, aviso = 'Copiado.') {
  try { await navigator.clipboard.writeText(texto); toast(aviso); }
  catch { toast('Não consegui copiar. Selecione e copie manualmente.', 'erro'); }
}

export function carregando(el, texto = 'Carregando…') { limpa(el).append(h('p', { class: 'vazio' }, texto)); }
export function erroEm(el, e) { limpa(el).append(h('p', { class: 'vazio erro' }, 'Erro: ' + (e.message || e))); }

export function etiqueta(texto, cor) {
  return h('span', { class: 'tag', style: cor ? { '--c': cor } : null }, texto);
}

export function waLink(tel, texto = '') {
  let n = String(tel || '').replace(/\D/g, '');
  if (!n) return null;
  if (n.length <= 11) n = '55' + n;
  return `https://wa.me/${n}${texto ? '?text=' + encodeURIComponent(texto) : ''}`;
}
