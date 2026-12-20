// Mídia > Logos e imagens: o lugar fixo de cada cliente para o logo oficial (sempre sem fundo) e as imagens boas
// (sede, equipe, produtos, eventos) que entram nos posts. O que é salvo aqui vale para Posts padrão, Notícias, Semana e robô.
import { sb, q } from '../supa.js';
import { h, limpa, toast, confirma, carregando, erroEm } from '../ui.js';
import { carregaMarcas } from '../noticias/marcas.js';
import { tiraFundo, listaImagens, salvaImagem, apagaImagem, carregaImg, MAX_IMAGENS } from '../noticias/imagens.js';

const T = 'crm_artes_marcas';

export async function render(el) {
  let marcas = [];
  const sel = h('select', { 'aria-label': 'Cliente', onchange: () => { sessionStorage.setItem('midia-marca', sel.value); pinta(); } });
  const blocoLogo = h('div', { class: 'cartao li-logo' });
  const blocoImgs = h('div', { class: 'cartao li-imgs' });
  el.append(
    h('p', { class: 'dica ps-intro' }, 'Logo oficial e imagens boas de cada cliente, guardados de vez. O logo é usado sempre sem fundo: se o arquivo vier com fundo branco, preto ou de uma cor só, o painel tira sozinho. As imagens daqui aparecem no editor em "Banco de imagens do cliente".'),
    h('div', { class: 'cartao' }, h('div', { class: 'ps-linha' }, h('label', { class: 'ps-marca' }, 'Cliente', sel))),
    blocoLogo, blocoImgs);

  const atual = () => marcas.find(m => m.id === sel.value) || marcas[0] || {};

  async function pinta() { pintaLogo(atual()); await pintaImgs(atual()); }

  function amostra(src, fundo, rotulo) {
    return h('figure', { class: 'li-amostra', style: { background: fundo } }, src ? h('img', { src, alt: rotulo }) : h('span', { class: 'vazio' }, 'Sem logo'), h('figcaption', {}, rotulo));
  }
  function pintaLogo(m) {
    const arq = h('input', { type: 'file', accept: 'image/png,image/webp,image/jpeg,image/svg+xml', style: { display: 'none' }, onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) trocaLogo(m, f); } });
    const aviso = h('p', { class: 'dica li-aviso' });
    if (m.logo) carregaImg(m.logo).then(i => {
      const l = Math.max(i.width, i.height);
      aviso.textContent = l < 300 ? `Logo pequeno (${i.width}×${i.height} px): pode sair borrado. Mande um PNG maior (ideal 800 px ou mais).` : `Logo em boa resolução (${i.width}×${i.height} px).`;
      aviso.classList.toggle('ruim', l < 300);
    }).catch(() => { });
    limpa(blocoLogo).append(
      h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Logo oficial'), h('small', { class: 'dica' }, m.logo_manual ? 'Logo enviado pela equipe' : 'Logo padrão do painel')),
      h('div', { class: 'li-amostras' }, amostra(m.logo, m.cor1 || '#0f2d52', 'Na cor da marca'), amostra(m.logo, '#ffffff', 'No branco'), amostra(m.logo, '#111418', 'No escuro')),
      aviso,
      h('div', { class: 'linha-btns' },
        h('button', { class: 'btn pri', type: 'button', onclick: () => arq.click() }, 'Trocar logo'), arq,
        m.logo_manual ? h('button', { class: 'btn mini sec', type: 'button', onclick: () => voltaPadrao(m) }, 'Voltar ao logo padrão') : null),
      h('p', { class: 'dica' }, 'Dica: o melhor é o PNG oficial, sem fundo e grande. Foto do logo ou print com fundo colorido não fica bom.'));
  }
  async function trocaLogo(m, f) {
    try {
      const { src, tirou } = await tiraFundo(f, 900);
      const novo = { logo: src, logo_manual: true, logo_fundo: '' };
      try { await q(sb.from(T).update(novo).eq('id', m.id)); } catch { const { logo_manual, ...b } = novo; await q(sb.from(T).update(b).eq('id', m.id)); }
      Object.assign(m, novo); pintaLogo(m);
      toast(tirou ? 'Logo salvo. O fundo foi tirado sozinho.' : 'Logo salvo.');
    } catch (e) { toast('Não consegui usar essa imagem: ' + (e.message || 'arquivo inválido'), 'erro'); }
  }
  async function voltaPadrao(m) {
    try { await q(sb.from(T).update({ logo_manual: false, logo_padrao: '' }).eq('id', m.id)); marcas = await carregaMarcas(); pinta(); toast('Voltou ao logo padrão.'); }
    catch (e) { toast(e.message, 'erro'); }
  }

  async function pintaImgs(m) {
    carregando(blocoImgs);
    const lista = await listaImagens(m);
    const arq = h('input', { type: 'file', accept: 'image/*', multiple: true, style: { display: 'none' }, onchange: async e => {
      const fs = [...e.target.files]; e.target.value = '';
      const cabem = Math.max(0, MAX_IMAGENS - lista.length);
      if (fs.length > cabem) toast(`Cabem mais ${cabem} imagens para este cliente. Apague as que não usa.`, 'erro');
      let n = 0;
      for (const f of fs.slice(0, cabem)) { try { await salvaImagem(m, f); n++; } catch (er) { toast(/quota|exceed/i.test(er.message) ? 'Memória do navegador cheia: apague imagens antigas.' : 'Não consegui salvar ' + f.name, 'erro'); break; } }
      if (n) toast(n + (n > 1 ? ' imagens salvas.' : ' imagem salva.'));
      pintaImgs(m);
    } });
    limpa(blocoImgs).append(
      h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Imagens boas do cliente'), h('small', { class: 'dica' }, `${lista.length}/${MAX_IMAGENS}`)),
      h('p', { class: 'dica' }, 'Fotos reais de sede, equipe, produtos, imóveis e eventos. Elas deixam o perfil com cara profissional e ficam à mão no editor.'),
      h('div', { class: 'linha-btns' }, h('button', { class: 'btn pri', type: 'button', onclick: () => arq.click() }, 'Adicionar imagens'), arq),
      lista.length ? h('div', { class: 'li-grade' }, lista.map(i => h('figure', { class: 'li-img' }, h('img', { src: i.imagem, alt: i.nome || '', loading: 'lazy' }),
        h('figcaption', {}, h('span', {}, i.nome || 'Imagem'), h('button', { class: 'btn mini perigo', type: 'button', onclick: async () => { if (await confirma('Apagar esta imagem?')) { await apagaImagem(i.id); pintaImgs(m); } } }, 'Apagar')))))
        : h('p', { class: 'vazio' }, 'Nenhuma imagem ainda.'));
  }

  carregando(blocoLogo);
  try {
    marcas = (await carregaMarcas()).filter(m => !/^modelo gen/i.test(m.nome || ''));
    sel.append(...marcas.map(m => h('option', { value: m.id }, m.nome)));
    const s = sessionStorage.getItem('midia-marca'); if (marcas.some(m => m.id === s)) sel.value = s;
    await pinta();
  } catch (e) { erroEm(el, e); }
}

// Escolher do banco (usado no editor): abre a grade e devolve o dataURL escolhido
export async function escolheDoBanco(marca, modal) {
  const lista = await listaImagens(marca);
  return new Promise(ok => {
    const corpo = lista.length ? h('div', { class: 'li-grade escolhe' }, lista.map(i => h('button', { type: 'button', class: 'li-img', onclick: () => { jan.fecha(); ok(i.imagem); } }, h('img', { src: i.imagem, alt: i.nome || '' }))))
      : h('div', {}, h('p', { class: 'vazio' }, 'Este cliente ainda não tem imagens guardadas.'), h('a', { class: 'btn sec', href: '#/midia/marcas', onclick: () => jan.fecha() }, 'Adicionar em Logos e imagens'));
    const jan = modal('Banco de imagens: ' + (marca.nome || ''), corpo, { largo: true });
  });
}
