// Semana de mídias: a Cotidiana monta a semana do cliente (segunda a sábado), com story e reels por dia,
// 3 opções de horário e estilo em cada um, e manda para a tela de aprovação da plataforma do cliente
// (ex.: ASPRA-MS > Aprovação de mídia). Feita para decidir rápido:
// - "Revisar rápido": peça por peça em tela cheia, teclas 1/2/3 escolhem a recomendada, ← → navegam;
// - a ordem das opções é a ordem de preferência (a 1ª vai como "recomendada"); arraste para reordenar;
// - arraste uma foto para uma opção (ou para o dia inteiro) e ela vira o fundo da arte;
// - arraste um dia sobre outro para trocar os temas (datas e horários ficam).
import { sb, q } from '../supa.js';
import { h, limpa, toast, confirma, copia, waLink, modal, dataBR, carregando, erroEm } from '../ui.js';
import { carregaFontes } from '../fontes-arte.js';
import { VARIACOES, NOMES_CAMADA } from '../noticias/arte.js';
import { carregaMarcas, eAspra } from '../noticias/marcas.js';
import { escolheDoBanco } from './marcas-midia.js';
import { listaImagens } from '../noticias/imagens.js';
import { controleLogo, lugarParaSalvar } from '../midia/logo-ui.js';
import { travado, pareceIA, AVISO_IA, grauFumaca, nomeFumaca, FUMACA } from '../noticias/padrao-fixo.js';
import { BORDAS, ENFEITES, CORES_ENF, comTexto } from '../midia/enfeites.js';
import { TIPOS, outraOpcao, montaSemana, lembretes, datasEntre, eSeguranca, novoUid } from '../midia/calendario.js';
import { ESTILOS, nomeEstilo, desenhaOpcao, jpeg, miniatura, preparaImagem } from '../midia/semana-arte.js';
import { VERSAO, PADRAO_ASPRA, TESTE_ASPRA, origemDe, enviaPacote, pedeRetorno, baixaPacote } from '../midia/ponte.js';

const T = 'crm_midia_semanas';
const ST = { aguardando: ['Aguardando', '#e0a43a'], aprovado: ['Aprovado', '#0fc0ac'], ajustes: ['Pediu ajustes', '#f08a3c'], recusado: ['Recusado', '#e2654f'] };
const iso = d => d.toLocaleDateString('sv-SE');
const dia = s => new Date(s + 'T12:00:00');
function segundaDe(d) { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
const proximaSegunda = () => { const s = segundaDe(new Date()); s.setDate(s.getDate() + 7); return s; };
const ddmm = s => dia(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const carregaImg = src => new Promise((ok, falha) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; });
const espera = () => new Promise(ok => setTimeout(ok, 0));
// conteúdo de uma opção que troca de lugar (o horário fica com a posição)
// painel aberto numa prévia ou no computador: a ASPRA vai para a versão de teste dela (presidente simulado)
const emTeste = /^deploy-preview-|^localhost$|^127\./.test(location.hostname);
const CONTEUDO = ['uid', 'estilo', 'variacao', 'chapeu', 'titulo', 'destaque', 'botao', 'texto', 'legenda', 'foto', 'pronta', 'ajusteFoto', 'escurece', 'fumaca', 'logoLivre', 'camadas', 'enfeites', 'borda', 'filtro'];

// ---------- fotos e artes arrastadas (ficam neste navegador, no IndexedDB) ----------
const idb = (() => {
  let db;
  const abre = () => db ||= new Promise((ok, falha) => { const r = indexedDB.open('cotidiana-midia', 1); r.onupgradeneeded = () => r.result.createObjectStore('imgs'); r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
  const tx = async (modo, fn) => { const d = await abre(); return new Promise((ok, falha) => { const t = d.transaction('imgs', modo); const r = fn(t.objectStore('imgs')); t.oncomplete = () => ok(r?.result); t.onerror = () => falha(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)) };
})();
const fotos = new Map(); // uid -> Promise<Image|null>
const fotoDe = o => {
  if (!o.foto) return Promise.resolve(null);
  if (!fotos.has(o.uid)) fotos.set(o.uid, idb.get('foto|' + o.uid).then(u => u ? carregaImg(u) : null).catch(() => null));
  return fotos.get(o.uid);
};
async function poeFoto(o, dataUrl) { await idb.set('foto|' + o.uid, dataUrl); fotos.delete(o.uid); o.foto = true; }
async function tiraFoto(o) { await idb.del('foto|' + o.uid).catch(() => null); fotos.delete(o.uid); o.foto = false; o.pronta = false; }

export async function render(el) {
  carregaFontes();
  let marcas = [], sem = null, logo = null;
  const minis = new Map();
  const selMarca = h('select', { 'aria-label': 'Cliente', onchange: () => { sessionStorage.setItem('midia-marca', selMarca.value); abre(); } });
  const inSemana = h('input', { type: 'date', 'aria-label': 'Semana (segunda-feira)', value: iso(proximaSegunda()), onchange: () => { inSemana.value = iso(segundaDe(dia(inSemana.value || iso(new Date())))); abre(); } });
  const painel = h('div', { class: 'sm-painel' });
  const avisos = h('div', { class: 'sm-avisos' });
  const faixa = h('div', { class: 'sm-faixa' });
  const grade = h('div', { class: 'sm-grade' });
  el.append(
    h('div', { class: 'cartao sm-filtros' },
      h('label', {}, 'Cliente', selMarca), h('label', {}, 'Semana (segunda)', inSemana),
      h('div', { class: 'sm-nav' },
        h('button', { class: 'btn sec mini', type: 'button', 'aria-label': 'Semana anterior', onclick: () => anda(-7) }, '‹'),
        h('button', { class: 'btn sec mini', type: 'button', 'aria-label': 'Próxima semana', onclick: () => anda(7) }, '›'))),
    painel, avisos, faixa, grade);

  function anda(n) { const d = dia(inSemana.value); d.setDate(d.getDate() + n); inSemana.value = iso(d); abre(); }
  const marca = () => marcas.find(m => m.id === selMarca.value) || marcas[0] || {};
  const pecas = () => (sem?.dias || []).flatMap((d, i) => TIPOS.map(t => ({ i, d, t: t.v, tr: t.r, s: d.slots[t.v] })));

  // ---------- carregar / salvar ----------
  async function abre() {
    carregando(grade); limpa(painel); limpa(avisos); limpa(faixa);
    const mc = marca();
    logo = mc.logo ? await carregaImg(mc.logo).catch(() => null) : null;
    try {
      const r = await q(sb.from(T).select('*').eq('marca_id', mc.id).eq('semana', inSemana.value).limit(1));
      sem = r[0] || null;
      if (!sem) {
        const ant = await q(sb.from(T).select('destino,aprovador_nome,aprovador_whatsapp').eq('marca_id', mc.id).order('semana', { ascending: false }).limit(1)).catch(() => []);
        sem = { novo: true, marca_id: mc.id, marca_nome: mc.nome, semana: inSemana.value, status: 'rascunho',
          destino: ant[0]?.destino || (eAspra(mc) ? (emTeste ? TESTE_ASPRA : PADRAO_ASPRA) : ''), aprovador_nome: ant[0]?.aprovador_nome || mc.aprovador || '', aprovador_whatsapp: ant[0]?.aprovador_whatsapp || '', dias: null };
      }
      for (const p of pecas()) for (const o of p.s.opcoes) { o.uid ||= novoUid(); delete o.propria; }
      pinta();
    } catch (e) { erroEm(grade, e); }
  }
  async function salva(campos = {}) {
    Object.assign(sem, campos);
    // revisada: guarda o grau do esfumaçado que foi visto (não muda se o do cliente mudar depois)
    for (const { s } of sem.dias ? pecas() : []) if (s.ok) for (const o of s.opcoes) { o.fumaca ??= grauFumaca(null, marca()); if (travado(marca())) o.logoLivre ??= lugarParaSalvar(null, marca(), 'story'); }
    const { novo, id, criado_em, atualizado_em, criado_por, ...dados } = sem;
    try {
      if (novo || !id) { const [r] = await q(sb.from(T).insert(dados).select()); Object.assign(sem, r); delete sem.novo; }
      else await q(sb.from(T).update(dados).eq('id', id));
    } catch (e) { toast('Não consegui salvar: ' + e.message, 'erro'); throw e; }
  }

  // ---------- tela ----------
  function pinta() {
    const mc = marca();
    // padrão fixo: peça já revisada antes dele fica como foi aprovada; as outras entram no padrão
    // peça revisada antes de existir o grau do esfumaçado fica na medida em que foi vista
    for (const { s } of sem.dias ? pecas() : []) for (const o of s.opcoes) { if (s.ok) { o.fumaca ??= FUMACA; o.logoLivre ??= { rodape: true }; } if (s.ok && !o.fx) o.antigo = true; else { o.fx = 1; delete o.antigo; } }
    pintaPainel(mc); pintaAvisos(mc);
    if (!sem.dias) {
      limpa(faixa);
      const fim = dia(sem.semana); fim.setDate(fim.getDate() + 6);
      const datas = datasEntre(mc, dia(sem.semana), fim);
      limpa(grade).append(h('div', { class: 'cartao sm-vazio' },
        h('h3', {}, `Semana de ${ddmm(sem.semana)} a ${ddmm(iso(new Date(dia(sem.semana).getTime() + 5 * 864e5)))}`),
        h('p', { class: 'dica' }, `6 dias com story e capa de Reels: 12 peças com 1 opção pronta cada, no padrão de ${mc.nome || 'cliente'}, com legendas e roteiros. Em cada peça dá para gerar até 3 opções. A capa de Reels é arte estática: o vídeo é produzido à parte. ` + (eSeguranca(mc) ? 'Inclui as datas da PM-MS e do Corpo de Bombeiros Militar de MS.' : '')),
        datas.length ? h('p', { class: 'sm-com' }, 'Nesta semana: ' + datas.map(d => `${d.nome} (${ddmm(d.data)})`).join(' · ')) : null,
        h('button', { class: 'btn pri', type: 'button', onclick: gera }, 'Montar a semana')));
      return;
    }
    pintaFaixa();
    limpa(grade).append(...sem.dias.map((d, i) => cartaoDia(d, i)));
    desenhaMinis();
  }
  async function gera() {
    sem.dias = montaSemana(marca(), dia(sem.semana));
    await fotosDoBanco();
    await salva({ status: 'rascunho' }); pinta();
  }
  // padrão de agência: foto real primeiro, do banco de imagens do cliente (cada peça de foto ganha uma, em rodízio)
  async function fotosDoBanco() {
    const lista = (await listaImagens(marca()).catch(() => [])).filter(x => x.imagem && x.tipo !== 'logo');
    if (!lista.length) return;
    let n = 0;
    for (const p of pecas()) for (const o of p.s.opcoes) {
      if (o.foto || !ESTILOS.find(e => e.v === o.estilo)?.foto) continue;
      try { const bl = await (await fetch(lista[n % lista.length].imagem)).blob(); await poeFoto(o, await preparaImagem(new File([bl], 'banco', { type: bl.type || 'image/jpeg' }))); n++; } catch { }
    }
  }

  // painel de decisão: números, progresso e as ações principais
  function pintaPainel(mc) {
    const destino = h('input', { type: 'url', placeholder: 'https://plataforma-do-cliente/#/painel/aprovacoes', value: sem.destino || '', onchange: () => salva({ destino: destino.value.trim() }).then(() => pintaPainel(mc)) });
    const apNome = h('input', { type: 'text', placeholder: 'Ex.: Presidente', value: sem.aprovador_nome || '', onchange: () => salva({ aprovador_nome: apNome.value.trim() }) });
    const apTel = h('input', { type: 'tel', placeholder: '(67) 9…', value: sem.aprovador_whatsapp || '', onchange: () => salva({ aprovador_whatsapp: apTel.value.trim() }) });
    const aberto = painel.querySelector('details.sm-config')?.open;
    const config = h('details', { class: 'sm-config', open: aberto || (sem.dias && !sem.destino) || null },
      h('summary', {}, 'Para onde vai a aprovação', h('small', {}, sem.destino ? (origemDe(sem.destino) || 'endereço inválido').replace(/^https?:\/\//, '') : 'configurar')),
      h('div', { class: 'grade-form' },
        h('label', {}, 'Tela de aprovação na plataforma do cliente', destino,
          eAspra(mc) ? h('span', { class: 'sm-destinos' },
            h('button', { type: 'button', class: 'sm-chip' + (sem.destino === PADRAO_ASPRA ? ' on' : ''), onclick: () => salva({ destino: PADRAO_ASPRA }).then(() => pintaPainel(mc)) }, 'Oficial (com login)'),
            h('button', { type: 'button', class: 'sm-chip' + (sem.destino === TESTE_ASPRA ? ' on' : ''), onclick: () => salva({ destino: TESTE_ASPRA }).then(() => pintaPainel(mc)) }, 'Teste (presidente simulado)')) : null),
        h('label', {}, 'Quem aprova (nome ou cargo)', apNome),
        h('label', {}, 'WhatsApp de quem aprova (para cobrar)', apTel)),
      h('p', { class: 'dica' }, 'A plataforma do cliente abre numa janela; faça login lá e confirme. Nenhuma senha fica guardada aqui. Cliente sem plataforma própria: use "Baixar pacote".'));
    if (!sem.dias) { limpa(painel).append(h('div', { class: 'cartao sm-dec' }, config)); return; }
    const ps = pecas(), n = ps.length;
    const rev = ps.filter(p => p.s.ok).length, apr = ps.filter(p => p.s.status === 'aprovado').length;
    const conta = s => ps.filter(p => p.s.status === s).length;
    const num = (v, r, c) => h('div', { class: 'sm-num', style: { '--c': c } }, h('strong', {}, v), h('span', {}, r));
    const enviado = sem.status === 'enviado';
    limpa(painel).append(h('div', { class: 'cartao sm-dec' },
      h('div', { class: 'sm-dec-topo' },
        h('div', { class: 'sm-dec-tit' }, h('h2', {}, `${mc.sigla || mc.nome} · ${ddmm(sem.semana)} a ${ddmm(iso(new Date(dia(sem.semana).getTime() + 5 * 864e5)))}`),
          h('small', {}, enviado ? `Enviado em ${dataBR(sem.enviado_em)}` + (sem.retorno_em ? ` · retorno de ${dataBR(sem.retorno_em)}` : '') : 'Rascunho: revise e envie para aprovação')),
        h('div', { class: 'sm-dec-btns' },
          h('button', { class: 'btn sec', type: 'button', onclick: () => revisa(Math.max(0, ps.findIndex(p => !p.s.ok))) }, '⚡ Revisar rápido'),
          h('button', { class: 'btn pri', type: 'button', onclick: e => enviar(e.currentTarget) }, sem.pacote_id ? 'Reenviar ajustes' : 'Enviar para aprovação'))),
      h('div', { class: 'sm-prog', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': n, 'aria-valuenow': enviado ? apr : rev, 'aria-label': enviado ? 'Aprovadas' : 'Revisadas' },
        h('i', { style: { width: `${Math.round(100 * (enviado ? apr : rev) / n)}%` } })),
      h('div', { class: 'sm-nums' },
        num(`${rev}/${n}`, 'revisadas', '#2f7fd0'),
        enviado ? num(conta('aguardando'), 'aguardando', ST.aguardando[1]) : null,
        enviado ? num(apr, 'aprovadas', ST.aprovado[1]) : null,
        enviado && conta('ajustes') + conta('recusado') ? num(conta('ajustes') + conta('recusado'), 'com ajuste', ST.ajustes[1]) : null,
        h('span', { class: 'esp' }),
        h('div', { class: 'sm-mais' },
          sem.pacote_id ? h('button', { class: 'btn sec mini', type: 'button', onclick: e => retorno(e.currentTarget) }, 'Buscar aprovações') : null,
          h('button', { class: 'btn sec mini', type: 'button', onclick: e => baixar(e.currentTarget) }, 'Baixar pacote'),
          h('button', { class: 'btn sec mini', type: 'button', onclick: async () => { if (await confirma('Montar de novo apaga as mudanças desta semana. Continuar?')) gera(); } }, 'Refazer semana'))),
      config));
  }

  // avisos: cobrança de quem aprova e próximas datas
  function pintaAvisos(mc) {
    limpa(avisos);
    if (!sem.dias) return;
    const pend = pecas().filter(p => p.s.status !== 'aprovado').map(p => ({ data: p.d.data, dia: p.d.dia, tipo: p.tr, status: p.s.status }));
    const hoje = iso(new Date()), amanha = iso(new Date(Date.now() + 864e5));
    if (sem.status === 'enviado' && pend.length) {
      const urg = pend.filter(p => p.data <= amanha);
      const txt = msgCobranca(urg.length ? urg : pend, mc), link = waLink(sem.aprovador_whatsapp, txt);
      avisos.append(h('div', { class: urg.length ? 'sm-alerta' : 'sm-info' },
        h('strong', {}, urg.length ? `${urg.length} peça${urg.length > 1 ? 's' : ''} sem aprovação para ${urg.some(p => p.data <= hoje) ? 'hoje' : 'amanhã'}` : `${pend.length} peça${pend.length > 1 ? 's' : ''} esperando aprovação`),
        urg.length ? h('span', {}, `${sem.aprovador_nome || 'Quem aprova'} ainda não liberou. Sem aprovação a publicidade não sai no horário.`) : null,
        link ? h('a', { class: 'btn mini wa', href: link, target: '_blank', rel: 'noopener' }, urg.length ? 'Cobrar no WhatsApp' : 'Lembrar quem aprova')
          : h('button', { class: 'btn mini sec', type: 'button', onclick: () => copia(txt, 'Mensagem copiada.') }, 'Copiar cobrança')));
    }
    const lem = lembretes(mc, dia(sem.semana));
    if (lem.length) avisos.append(h('div', { class: 'sm-lembretes' }, h('strong', {}, 'Próximas datas'),
      ...lem.slice(0, 8).map(l => h('span', { class: 'tag', style: { '--c': l.faltam <= 14 ? '#e0a43a' : '#6f879b' } }, `${ddmm(l.data)} · ${l.nome}`))));
  }
  // texto real: quantas opções cada peça tem de fato (não promete 3 quando só existe 1)
  function opcoesTxt() {
    const ns = pecas().map(p => p.s.opcoes.length), max = Math.max(0, ...ns), min = Math.min(...ns);
    return max > 1 ? `Algumas peças têm ${min === max ? max : 'até ' + max} opções de horário e estilo (a 1ª é a nossa recomendação).` : 'Cada peça tem 1 opção pronta.';
  }
  function msgCobranca(lista, mc) {
    const linhas = lista.slice(0, 12).map(p => `• ${p.dia} ${ddmm(p.data)} – ${p.tipo}${p.status === 'ajustes' ? ' (ajuste pedido)' : ''}`);
    return `Olá${sem.aprovador_nome ? ', ' + sem.aprovador_nome : ''}! Aqui é a Cotidiana Soluções. As mídias da semana de ${ddmm(sem.semana)} da ${mc.sigla || mc.nome} estão esperando aprovação:\n\n${linhas.join('\n')}\n\n${opcoesTxt()} É só escolher e aprovar na tela de Aprovação de mídia${sem.destino ? ': ' + sem.destino : ''}.\n\nObrigado!`;
  }

  // faixa da semana: a recomendada de cada peça, num relance; toque leva ao dia
  function pintaFaixa() {
    limpa(faixa).append(...sem.dias.map((d, i) => h('button', { type: 'button', class: 'sm-fx' + (d.comemorativa ? ' com' : ''), onclick: () => grade.children[i]?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
      h('span', { class: 'sm-fx-dia' }, h('b', {}, d.dia.slice(0, 3)), ' ', ddmm(d.data)),
      h('span', { class: 'sm-fx-imgs' }, ...TIPOS.map(t => { const s = d.slots[t.v], st = ST[s.status];
        return h('span', { class: 'sm-fx-img' + (s.ok ? ' ok' : ''), style: st ? { '--c': st[1] } : null, title: `${t.r}: ${st ? st[0] : s.ok ? 'revisada' : 'a revisar'}` },
          h('img', { alt: '', width: 54, height: 96, 'data-u': s.opcoes[0].uid }), h('small', {}, t.r)); })),
      h('span', { class: 'sm-fx-tema' }, d.tema))));
  }

  // ---------- cartões dos dias ----------
  function cartaoDia(d, i) {
    const card = h('section', { class: 'cartao sm-dia' + (d.comemorativa ? ' com' : ''), 'data-i': i });
    const alca = h('span', { class: 'sm-alca', draggable: 'true', title: 'Arraste sobre outro dia para trocar os temas', 'aria-hidden': 'true' }, '⠿');
    alca.addEventListener('dragstart', e => { e.dataTransfer.setData('text/x-dia', String(i)); e.dataTransfer.effectAllowed = 'move'; card.classList.add('arrastando'); });
    alca.addEventListener('dragend', () => card.classList.remove('arrastando'));
    alvoDrop(card, async e => {
      const de = e.dataTransfer.getData('text/x-dia');
      if (de !== '' && +de !== i) return trocaDias(+de, i);
      const f = e.dataTransfer.files?.[0];
      if (f && !e.target.closest('.sm-op')) { // foto no dia inteiro: vale para as 6 opções do dia
        const url = await preparaImagem(f);
        for (const t of TIPOS) for (const o of d.slots[t.v].opcoes) await poeFoto(o, url);
        await salva(); pinta(); toast(`Foto aplicada nas 6 opções de ${d.dia}.`);
      }
    }, ['text/x-dia', 'Files']);
    card.append(
      h('header', {},
        alca,
        h('div', { class: 'sm-dia-tit' }, h('h3', {}, d.dia, h('span', { class: 'sm-data' }, ddmm(d.data))), h('small', {}, d.tema)),
        d.comemorativa ? h('span', { class: 'tag', style: { '--c': '#e0a43a' } }, '★ Data comemorativa') : null,
        h('span', { class: 'sm-dia-mov' },
          i > 0 ? h('button', { class: 'ico', type: 'button', title: 'Trocar tema com o dia anterior', 'aria-label': 'Trocar com o dia anterior', onclick: () => trocaDias(i, i - 1) }, '↑') : null,
          i < sem.dias.length - 1 ? h('button', { class: 'ico', type: 'button', title: 'Trocar tema com o próximo dia', 'aria-label': 'Trocar com o próximo dia', onclick: () => trocaDias(i, i + 1) }, '↓') : null)),
      ...TIPOS.map(t => slot(d, i, t)),
      h('p', { class: 'sm-solte' }, 'Solte uma foto aqui para usar no dia inteiro'));
    return card;
  }
  function slot(d, i, t) {
    const s = d.slots[t.v], st = ST[s.status];
    return h('div', { class: 'sm-slot' },
      h('div', { class: 'sm-slot-topo' }, h('strong', {}, t.r),
        st ? h('span', { class: 'tag', style: { '--c': st[1] } }, st[0] + (s.status === 'aprovado' && s.escolhida != null ? ` · opção ${s.escolhida + 1}` : '')) : null,
        h('span', { class: 'esp' }),
        h('button', { type: 'button', class: 'sm-ok' + (s.ok ? ' on' : ''), 'aria-pressed': s.ok ? 'true' : 'false', title: s.ok ? 'Desmarcar' : 'Ver a arte grande e marcar como revisada',
          onclick: async () => { if (s.ok) { s.ok = false; await salva(); pinta(); } else revisa(Math.max(0, pecas().findIndex(p => p.s === s))); } }, s.ok ? '✓ Revisada' : 'Revisar')),
      s.obs ? h('p', { class: 'sm-obs' }, '“' + s.obs + '”') : null,
      h('div', { class: 'sm-ops' }, s.opcoes.map((o, k) => opcao(d, i, t, s, o, k)),
        s.opcoes.length < 3 && !s.status ? h('button', { type: 'button', class: 'sm-op-mais', title: 'Gerar outra opção com outro layout', onclick: () => gerarOutra(i, t.v) }, h('b', {}, '+'), 'Gerar outra opção') : null));
  }
  async function gerarOutra(i, tipo) {
    const d = sem.dias[i], s = d.slots[tipo];
    if (s.opcoes.length >= 3) return toast('Já são 3 opções nesta peça.');
    s.opcoes.push(outraOpcao(marca(), d, i, tipo)); s.ok = false; await salva(); pinta();
  }
  function opcao(d, i, t, s, o, k) {
    const b = h('div', { class: 'sm-op' + (s.escolhida === k ? ' esc' : '') + (k === 0 ? ' rec' : ''), draggable: 'true', role: 'button', tabindex: '0', 'aria-label': `${t.r} de ${d.dia}, opção ${k + 1}${k === 0 ? ' (recomendada)' : ''}. Enter edita.`,
      onclick: e => { if (!e.target.closest('.sm-op-rec')) edita(i, t.v, k); }, onkeydown: e => { if (e.key === 'Enter') edita(i, t.v, k); } },
      h('img', { alt: '', width: 120, height: 213, 'data-u': o.uid }),
      s.opcoes.length === 1 ? null : k === 0 ? h('span', { class: 'sm-op-selo', title: 'Recomendada' }, '★', h('span', { class: 'sm-op-selo-t' }, ' Recomendada')) : h('button', { type: 'button', class: 'sm-op-rec', title: 'Tornar a recomendada (vai como opção 1)', 'aria-label': 'Tornar a recomendada', onclick: () => move(s, k, 0) }, '★'),
      o.foto ? h('span', { class: 'sm-op-foto', title: o.pronta ? 'Arte pronta enviada' : 'Com foto' }, o.pronta ? 'arte' : 'foto') : null,
      h('span', { class: 'sm-op-info' }, h('b', {}, `${k + 1} · ${o.horario}`), h('small', {}, nomeEstilo(o.estilo))));
    b.addEventListener('dragstart', e => { e.dataTransfer.setData('text/x-op', `${i}|${t.v}|${k}`); e.dataTransfer.effectAllowed = 'move'; b.classList.add('arrastando'); });
    b.addEventListener('dragend', () => b.classList.remove('arrastando'));
    alvoDrop(b, async e => {
      e.stopPropagation();
      const de = e.dataTransfer.getData('text/x-op');
      if (de) { const [di, dt, dk] = de.split('|'); if (+di === i && dt === t.v && +dk !== k) return move(s, +dk, k); if (+di !== i || dt !== t.v) toast('Para reordenar, arraste dentro da mesma peça.', 'erro'); return; }
      const f = e.dataTransfer.files?.[0];
      if (f) { await poeFoto(o, await preparaImagem(f)); await salva(); pinta(); toast(`Foto aplicada na opção ${k + 1}.`); }
    }, ['text/x-op', 'Files']);
    return b;
  }
  // alvo de soltar (arrastar e soltar) com destaque visual
  function alvoDrop(alvo, aoSoltar, tipos) {
    const aceita = e => [...(e.dataTransfer?.types || [])].some(x => tipos.includes(x));
    alvo.addEventListener('dragover', e => { if (!aceita(e)) return; e.preventDefault(); alvo.classList.add('sobre'); });
    alvo.addEventListener('dragleave', e => { if (!alvo.contains(e.relatedTarget)) alvo.classList.remove('sobre'); });
    alvo.addEventListener('drop', e => { if (!aceita(e)) return; e.preventDefault(); alvo.classList.remove('sobre'); aoSoltar(e).catch(er => toast(er.message, 'erro')); });
  }
  // reordenar: o conteúdo muda de posição, o horário fica com a posição (1ª, 2ª, 3ª)
  async function move(s, de, para) {
    const cont = s.opcoes.map(o => Object.fromEntries(CONTEUDO.map(c => [c, o[c]])));
    const [x] = cont.splice(de, 1); cont.splice(para, 0, x);
    s.opcoes.forEach((o, k) => { for (const c of CONTEUDO) delete o[c]; Object.assign(o, cont[k]); });
    s.ok = false; await salva(); pinta();
  }
  async function trocaDias(a, b) {
    const A = sem.dias[a], B = sem.dias[b];
    for (const t of TIPOS) for (const k of [0, 1, 2]) {
      const oa = A.slots[t.v].opcoes[k], ob = B.slots[t.v].opcoes[k];
      const ca = Object.fromEntries(CONTEUDO.map(c => [c, oa[c]])), cb = Object.fromEntries(CONTEUDO.map(c => [c, ob[c]]));
      for (const c of CONTEUDO) { delete oa[c]; delete ob[c]; } Object.assign(oa, cb); Object.assign(ob, ca);
    }
    [A.tema, B.tema] = [B.tema, A.tema]; [A.comemorativa, B.comemorativa] = [B.comemorativa, A.comemorativa];
    for (const t of TIPOS) { A.slots[t.v].ok = false; B.slots[t.v].ok = false; }
    await salva(); pinta(); toast(`Temas de ${A.dia} e ${B.dia} trocados.`);
  }

  // ---------- artes ----------
  const assinatura = o => JSON.stringify([o, marca().id, !!logo]);
  async function arte(o, tipo) {
    const img = await fotoDe(o);
    return desenhaOpcao(document.createElement('canvas'), { opcao: o, tipo, marca: marca(), logo, foto: o.pronta ? null : img, pronta: o.pronta ? img : null });
  }
  let rodada = 0;
  async function desenhaMinis() {
    const minha = ++rodada;
    await carregaFontes();
    // primeiro a recomendada de cada peça (aparece na faixa), depois as outras
    const fila = pecas().flatMap(p => p.s.opcoes.map((o, k) => ({ o, t: p.t, k }))).sort((a, b) => (a.k > 0) - (b.k > 0));
    for (const { o, t } of fila) {
      if (minha !== rodada) return;
      const a = assinatura(o) + t;
      if (!minis.has(a)) { minis.set(a, miniatura(await arte(o, t))); await espera(); }
      for (const img of el.querySelectorAll(`img[data-u="${CSS.escape(o.uid)}"]`)) img.src = minis.get(a);
    }
  }

  // ---------- revisar rápido: peça por peça, em tela cheia ----------
  function revisa(n0 = 0) {
    const ps = pecas(); let n = Math.min(n0, ps.length - 1);
    const corpo = h('div', { class: 'sm-rev' });
    const jan = modal('Revisar', corpo, { largo: true });
    corpo.closest('.modal')?.classList.add('sm-rev-modal');
    const tecla = e => {
      if (!document.body.contains(corpo)) return document.removeEventListener('keydown', tecla);
      if (e.target.closest?.('input,textarea,select')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); vai(1, true); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); vai(-1); }
      else if (['1', '2', '3'].includes(e.key)) { e.preventDefault(); recomenda(+e.key - 1); }
      else if (e.key.toLowerCase() === 'e') { e.preventDefault(); const p = ps[n]; jan.fecha(); edita(p.i, p.t, 0); }
    };
    document.addEventListener('keydown', tecla);
    async function recomenda(k) { const p = ps[n]; if (k > 0) await move(p.s, k, 0); p.s.ok = true; await salva(); pinta(); vai(1); }
    function vai(d, marcar) {
      if (marcar && !ps[n].s.ok) { ps[n].s.ok = true; salva().then(() => pinta()); }
      const nn = n + d;
      if (nn >= ps.length) { toast(`Revisão concluída: ${ps.filter(p => p.s.ok).length} de ${ps.length} revisadas.`); jan.fecha(); return; }
      n = Math.max(0, nn); mostra();
    }
    async function mostra() {
      const p = ps[n], imgs = p.s.opcoes.map(() => h('img', { alt: '', width: 540, height: 960 }));
      limpa(corpo).append(
        h('div', { class: 'sm-rev-topo' },
          h('div', {}, h('b', {}, `${p.d.dia} ${ddmm(p.d.data)} · ${p.tr}`), h('small', {}, ` ${p.d.tema}${p.d.comemorativa ? ' · ★ data comemorativa' : ''}`)),
          h('span', { class: 'sm-rev-n' }, `${n + 1} de ${ps.length}`)),
        h('div', { class: 'sm-rev-ops sm-rev-n' + p.s.opcoes.length }, p.s.opcoes.map((o, k) => h('button', { type: 'button', class: 'sm-rev-op' + (k === 0 ? ' rec' : ''), onclick: () => recomenda(k) },
          imgs[k], h('span', {}, h('b', {}, `${k + 1} · ${o.horario}`), ' ', nomeEstilo(o.estilo), k === 0 ? h('em', {}, '★ recomendada') : null),
          h('small', { class: 'sm-rev-leg' }, (p.t === 'reels' ? o.texto : o.legenda || '').slice(0, 220))))),
        h('div', { class: 'sm-rev-acoes' },
          h('button', { class: 'btn sec', type: 'button', disabled: n === 0 || null, onclick: () => vai(-1) }, '← Anterior'),
          h('span', { class: 'dica' }, p.s.opcoes.length > 1 ? 'Clique na melhor (ou tecle 1, 2, 3) · → revisada e segue · E edita' : '→ revisada e segue · E edita'),
          p.s.opcoes.length < 3 && !p.s.status ? h('button', { class: 'btn sec', type: 'button', onclick: async () => { await gerarOutra(p.i, p.t); mostra(); } }, '+ Gerar outra opção') : null,
          h('button', { class: 'btn sec', type: 'button', onclick: () => { jan.fecha(); edita(p.i, p.t, 0); } }, 'Editar'),
          h('button', { class: 'btn pri', type: 'button', onclick: () => vai(1, true) }, 'Revisada, próxima →')));
      await carregaFontes();
      for (const [k, o] of p.s.opcoes.entries()) { imgs[k].src = miniatura(await arte(o, p.t), 720); } // grande, para ver de verdade antes de marcar
    }
    mostra();
  }

  // ---------- editar uma opção ----------
  async function edita(i, t, k) {
    const d = sem.dias[i], s = d.slots[t], o = { ...s.opcoes[k] };
    // cópias: o que for mexido na arte só vale ao salvar
    o.camadas = JSON.parse(JSON.stringify(o.camadas || {})); o.ajusteFoto = { zoom: 1, x: 0, y: 0, ...(o.ajusteFoto || {}) };
    const tipoR = TIPOS.find(x => x.v === t).r;
    const cv = h('canvas', { class: 'ps-canvas sm-cv', width: 1080, height: 1920, tabindex: 0, 'aria-label': 'Arte: arraste a foto, o logo ou os textos para ajustar' });
    const caixa = h('div', { class: 'sm-sel', hidden: true }), guia = h('div', { class: 'sm-guia', hidden: true });
    const zona = h('div', { class: 'nt-guia', hidden: localStorage.getItem('sm-zona') !== '1' || null, 'aria-hidden': 'true' }, h('span', { class: 'topo' }, 'Área coberta (nome do perfil)'), h('span', { class: 'base' }, 'Área coberta (responder, legenda)'));
    const verZona = h('input', { type: 'checkbox', checked: localStorage.getItem('sm-zona') === '1' || null, onchange: () => { zona.hidden = !verZona.checked; localStorage.setItem('sm-zona', verZona.checked ? '1' : '0'); marcaSel(); } });
    let fotoNova; // undefined = sem mudança, null = remover, string = nova
    const prev = h('div', { class: 'ps-moldura story sm-drop sm-palco' }, cv, zona, caixa, guia, h('p', { class: 'sm-solte' }, 'Arraste uma foto para cá'));
    const campo = (rot, nome, tipo = 'text', extra = {}) => { const inp = tipo === 'area' ? h('textarea', { rows: extra.rows || 3, name: nome }, o[nome] || '') : h('input', { type: tipo, name: nome, value: o[nome] || '', ...extra }); inp.addEventListener('input', () => { o[nome] = inp.value; redesenha(); }); return h('label', {}, rot, inp); };
    const estilos = h('div', { class: 'sm-estilos', role: 'radiogroup', 'aria-label': 'Estilo' }, ESTILOS.map(e => h('button', { type: 'button', role: 'radio', class: 'sm-est' + (e.v === o.estilo ? ' on' : ''), 'aria-checked': e.v === o.estilo ? 'true' : 'false', title: e.d,
      onclick: ev => { o.estilo = e.v; estilos.querySelectorAll('.sm-est').forEach(b => { b.classList.toggle('on', b === ev.currentTarget); b.setAttribute('aria-checked', b === ev.currentTarget ? 'true' : 'false'); }); redesenha(); } }, e.r)));
    const selVar = h('select', { name: 'variacao', onchange: () => { o.variacao = selVar.value; redesenha(); } }, h('option', { value: '' }, 'Automático'), VARIACOES.map(v => h('option', { value: v.v, selected: v.v === o.variacao || null }, v.r)));
    const pronta = h('input', { type: 'checkbox', checked: o.pronta || null, onchange: () => { o.pronta = pronta.checked; sel = null; redesenha(); } });
    const arquivo = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => usaArquivo(arquivo.files[0]) });
    const aviso = h('p', { class: 'ps-aviso' });
    async function usaArquivo(f) { try { if (await pareceIA(f)) toast(AVISO_IA, 'erro'); guarda(); fotoNova = await preparaImagem(f); o.foto = true; o.ajusteFoto = { zoom: 1, x: 0, y: 0 }; redesenha(); } catch (e) { toast(e.message, 'erro'); } }
    alvoDrop(prev, async e => { if (e.dataTransfer.files?.[0]) await usaArquivo(e.dataTransfer.files[0]); }, ['Files']);

    // ---------- ajuste livre na própria arte: fundo, borda, enfeites, logo e textos ----------
    o.enfeites = JSON.parse(JSON.stringify(o.enfeites || [])); o.filtro = { desfoque: 0, brilho: 1, pb: false, ...(o.filtro || {}) };
    let img = null, imgDe, sel = null, arr = null;
    const hist = [];
    const estado = () => JSON.stringify({ c: o.camadas, f: o.ajusteFoto, e: o.escurece, m: o.fumaca, l: o.logoLivre, n: o.enfeites, b: o.borda || '', x: o.filtro });
    function guarda() { const e = estado(); if (hist[hist.length - 1] !== e) { hist.push(e); if (hist.length > 80) hist.shift(); } btDesfaz.disabled = !hist.length; }
    function desfaz() { const e = hist.pop(); if (!e) return; const v = JSON.parse(e); o.camadas = v.c; o.ajusteFoto = v.f; o.escurece = v.e; o.fumaca = v.m; o.logoLivre = v.l; o.enfeites = v.n; o.borda = v.b; o.filtro = v.x; btDesfaz.disabled = !hist.length; sincroniza(); pintaJa(); }
    const ehEnf = kk => String(kk || '').startsWith('enf:');
    const enf = kk => o.enfeites.find(e => 'enf:' + e.id === kk);
    const cam = kk => ehEnf(kk) ? enf(kk) : (o.camadas[kk] ||= { dx: 0, dy: 0, esc: 1 });
    const temFoto = () => !!img;
    const rect = kk => (cv._camadas || []).find(c => c.k === kk);
    const faixa = (rot, attrs, fmt) => { const v = h('b', {}); const inp = h('input', { type: 'range', onpointerdown: guarda, onfocus: guarda, ...attrs }); const pinta = () => { v.textContent = fmt ? fmt(+inp.value) : ''; }; inp.addEventListener('input', pinta); return { inp, pinta, el: h('label', {}, h('span', {}, rot + ' ', v), inp) }; };
    const zoom = faixa('Zoom', { min: 0.3, max: 4, step: 0.01, 'aria-label': 'Zoom da foto', oninput: () => { o.ajusteFoto.zoom = +zoom.inp.value; pintaJa(); } }, v => Math.round(v * 100) + '%');
    const veu = faixa('Escurecer', { min: 0, max: 0.95, step: 0.01, 'aria-label': 'Escurecer a foto', oninput: () => { o.escurece = +veu.inp.value; pintaJa(); } }, v => Math.round(v * 100) + '%');
    const fumaca = faixa('Esfumaçado', { min: 0, max: 1, step: 0.05, 'aria-label': 'Grau do esfumaçado', oninput: () => { o.fumaca = +fumaca.inp.value; pintaJa(); } }, nomeFumaca);
    const desf = faixa('Desfoque', { min: 0, max: 24, step: 1, 'aria-label': 'Desfoque do fundo', oninput: () => { o.filtro.desfoque = +desf.inp.value; pintaJa(); } }, v => v ? v + ' px' : 'nenhum');
    const brilho = faixa('Brilho', { min: 0.6, max: 1.4, step: 0.02, 'aria-label': 'Brilho da foto', oninput: () => { o.filtro.brilho = +brilho.inp.value; pintaJa(); } }, v => Math.round(v * 100) + '%');
    const pb = h('input', { type: 'checkbox', onchange: () => { guarda(); o.filtro.pb = pb.checked; pintaJa(); } });
    const inteira = h('input', { type: 'checkbox', onchange: () => { guarda(); o.ajusteFoto.modo = inteira.checked ? 'inteira' : 'preencher'; pintaJa(); } });
    // posição antiga (x/y em % da sobra) vira px/py na primeira mexida
    function paraPx() { const a = o.ajusteFoto; if (a.px == null || a.py == null) { a.px = 0; a.py = 0; delete a.x; delete a.y; } }
    const tam = faixa('Tamanho', { min: 0.3, max: 3, step: 0.01, 'aria-label': 'Tamanho do item escolhido', oninput: () => { if (sel && sel !== 'foto') { cam(sel).esc = +tam.inp.value; pintaJa(); } } }, v => Math.round(v * 100) + '%');
    const giro = faixa('Girar', { min: -45, max: 45, step: 1, 'aria-label': 'Girar enfeite', oninput: () => { const e = enf(sel); if (e) { e.rot = +giro.inp.value; pintaJa(); } } }, v => v + '°');
    const txtEnf = h('textarea', { rows: 2, 'aria-label': 'Texto do enfeite', onfocus: guarda, oninput: () => { const e = enf(sel); if (e) { e.texto = txtEnf.value; pintaJa(); } } });
    const coresEnf = h('div', { class: 'sm-cores' }, CORES_ENF.map(c => h('button', { type: 'button', class: 'sm-cor sm-cor-' + c.v, title: c.r, 'aria-label': c.r, 'data-c': c.v, onclick: () => { const e = enf(sel); if (!e) return; guarda(); e.cor = c.v; pintaJa(); } })));
    const nomeSel = h('strong', {});
    const btDesfaz = h('button', { class: 'btn mini sec', type: 'button', disabled: true, onclick: desfaz, title: 'Ctrl+Z' }, '↶ Desfazer');
    const bordas = h('div', { class: 'sm-chips' }, BORDAS.map(b => h('button', { type: 'button', class: 'sm-chip', 'data-v': b.v, onclick: () => { guarda(); o.borda = b.v; pintaJa(); } }, b.r)));
    let nEnf = 0;
    function poeEnfeite(tipo) {
      guarda(); const d0 = ENFEITES.find(e => e.v === tipo);
      const e = { id: Date.now().toString(36) + (nEnf++), tipo, x: 540 + ((nEnf % 3) - 1) * 60, y: 760 + (nEnf % 4) * 50, esc: 1, rot: tipo === 'faixa' || tipo === 'etiqueta' ? -6 : 0, cor: tipo === 'texto' || tipo === 'balao' ? 'branco' : 'ouro' };
      if (d0?.texto != null) e.texto = d0.texto;
      o.enfeites.push(e); sel = 'enf:' + e.id; pintaJa(); if (d0?.texto != null) setTimeout(() => { txtEnf.focus(); txtEnf.select(); }, 30);
    }
    const enfeites = h('div', { class: 'sm-enfs' }, ENFEITES.map(e => h('button', { type: 'button', class: 'sm-enf', title: 'Pôr ' + e.r.toLowerCase(), onclick: () => poeEnfeite(e.v) }, h('i', {}, e.i), e.r)));
    const fotoBts = h('div', { class: 'linha-btns' },
      h('button', { class: 'btn mini sec', type: 'button', onclick: () => arquivo.click() }, 'Trocar foto'),
      h('button', { class: 'btn mini sec', type: 'button', onclick: doBanco }, 'Banco de imagens'),
      h('button', { class: 'btn mini sec', type: 'button', onclick: () => { guarda(); fotoNova = null; o.foto = false; o.pronta = false; o.ajusteFoto = { zoom: 1, x: 0, y: 0 }; pronta.checked = false; redesenha(); } }, 'Sem foto'));
    const ctlFoto = h('div', { class: 'sm-aj-linha' }, fumaca.el, zoom.el, veu.el, desf.el, brilho.el, h('label', { class: 'sm-check' }, pb, 'Preto e branco'), h('label', { class: 'sm-check' }, inteira, 'Mostrar a foto inteira'),
      h('button', { class: 'btn mini sec', type: 'button', onclick: () => { guarda(); o.ajusteFoto = { zoom: 1, x: 0, y: 0 }; o.filtro = { desfoque: 0, brilho: 1, pb: false }; delete o.escurece; delete o.fumaca; sincroniza(); pintaJa(); } }, 'Foto no padrão'));
    const blocoSel = h('div', { class: 'sm-aj-sel' },
      h('div', { class: 'sm-aj-topo' }, h('span', { class: 'sm-rot' }, 'Selecionado'), nomeSel),
      h('div', { class: 'sm-aj-linha' }, tam.el, giro.el), txtEnf, coresEnf,
      h('div', { class: 'linha-btns' },
        h('button', { class: 'btn mini sec', type: 'button', onclick: () => { const r = rect(sel); if (!r) return; guarda(); const c = cam(sel); if (ehEnf(sel)) c.x = 540; else c.dx += 540 - (r.x + r.w / 2); pintaJa(); } }, '↔ Centralizar'),
        h('button', { class: 'btn mini sec sm-so-enf', type: 'button', onclick: () => { const e = enf(sel); if (!e) return; guarda(); const n = { ...e, id: Date.now().toString(36) + (nEnf++), x: e.x + 40, y: e.y + 40 }; o.enfeites.push(n); sel = 'enf:' + n.id; pintaJa(); } }, 'Duplicar'),
        h('button', { class: 'btn mini sec sm-so-enf', type: 'button', onclick: removeSel }, 'Remover'),
        h('button', { class: 'btn mini sec sm-so-cam', type: 'button', onclick: () => { guarda(); delete o.camadas[sel]; pintaJa(); } }, 'Voltar ao lugar')));
    function removeSel() { if (!ehEnf(sel)) return; guarda(); o.enfeites = o.enfeites.filter(e => 'enf:' + e.id !== sel); sel = null; pintaJa(); }
    const secao = (tit, aberta, ...filhos) => h('details', { class: 'sm-aj-sec', open: aberta || null }, h('summary', {}, tit), ...filhos);
    const fixo = travado(marca()); if (fixo) { delete o.antigo; o.fx = 1; } // editou: entra no padrão fixo
    const ctlLogo = controleLogo({ marca, logo: () => logo, formato: () => 'story', le: () => o.logoLivre, poe: v => { o.logoLivre = v; pintaJa(); }, antes: guarda });
    const painelAj = h('div', { class: 'sm-ajuste' },
      h('div', { class: 'sm-aj-topo' }, h('span', { class: 'sm-rot' }, 'Ajustar arte'), h('span', { class: 'esp' }), btDesfaz,
        h('button', { class: 'btn mini sec', type: 'button', onclick: () => { guarda(); o.camadas = {}; o.enfeites = []; o.borda = ''; o.ajusteFoto = { zoom: 1, x: 0, y: 0 }; o.filtro = { desfoque: 0, brilho: 1, pb: false }; delete o.escurece; delete o.fumaca; delete o.logoLivre; sel = null; sincroniza(); pintaJa(); } }, 'Tudo no padrão')),
      h('label', { class: 'nt-guia-op' }, verZona, ' Mostrar zona segura do story'),
      h('p', { class: 'dica sm-aj-dica' }, fixo ? 'Padrão fixo do cliente: cores, letras e o desenho da logo não mudam. Arraste a logo para mudar de lugar e a foto para enquadrar (a rodinha do mouse dá zoom) e escolha o grau do esfumaçado.' : 'Arraste direto na arte a foto, o logo, os textos e os enfeites. Rodinha do mouse muda o tamanho, setas fazem o ajuste fino, Delete apaga o enfeite.'),
      blocoSel,
      secao('Fundo (foto)', true, fotoBts, ctlFoto),
      fixo && logo ? ctlLogo.el : null,
      fixo ? null : secao('Borda', false, bordas),
      fixo ? null : secao('Enfeites', false, enfeites));
    function sincroniza() {
      zoom.inp.value = o.ajusteFoto.zoom || 1; veu.inp.value = o.escurece ?? 0.7; fumaca.inp.value = grauFumaca(o.fumaca, marca()); desf.inp.value = o.filtro.desfoque || 0; brilho.inp.value = o.filtro.brilho || 1; pb.checked = !!o.filtro.pb; inteira.checked = o.ajusteFoto.modo === 'inteira';
      [zoom, veu, fumaca, desf, brilho].forEach(f => f.pinta());
      ctlFoto.hidden = !temFoto(); veu.el.hidden = !!o.pronta || fixo; fumaca.el.hidden = !!o.pronta || !fixo || o.estilo === 'comunicado' || o.estilo === 'tipografico';
      bordas.querySelectorAll('.sm-chip').forEach(b => b.classList.toggle('on', b.dataset.v === (o.borda || '')));
      const e = ehEnf(sel) ? enf(sel) : null, c = sel && sel !== 'foto' ? cam(sel) : null;
      blocoSel.hidden = !c; ctlLogo.el.hidden = !!o.pronta; ctlLogo.pinta();
      if (c) { tam.inp.value = c.esc || 1; tam.pinta(); }
      giro.el.hidden = !e; coresEnf.hidden = !e; txtEnf.hidden = !(e && comTexto(e.tipo));
      if (e) { giro.inp.value = e.rot || 0; giro.pinta(); if (document.activeElement !== txtEnf) txtEnf.value = e.texto || ''; coresEnf.querySelectorAll('.sm-cor').forEach(b => b.classList.toggle('on', b.dataset.c === (e.cor || 'ouro'))); }
      blocoSel.querySelectorAll('.sm-so-enf').forEach(b => { b.hidden = !e; }); blocoSel.querySelector('.sm-so-cam').hidden = !!e;
      nomeSel.textContent = e ? (ENFEITES.find(x => x.v === e.tipo)?.r || 'Enfeite') : sel ? (NOMES_CAMADA[sel] || sel) : '';
    }
    async function doBanco() { const src = await escolheDoBanco(marca(), modal); if (!src) return;
      try { const bl = await (await fetch(src)).blob(); await usaArquivo(new File([bl], 'banco', { type: bl.type || 'image/jpeg' })); } catch { toast('Não consegui abrir essa imagem do banco.', 'erro'); } }
    function marcaSel() {
      Object.assign(zona.style, { inset: 'auto', left: cv.offsetLeft + 'px', top: cv.offsetTop + 'px', width: cv.clientWidth + 'px', height: cv.clientHeight + 'px' });
      const r = sel && sel !== 'foto' ? rect(sel) : null;
      caixa.hidden = !r; if (!r) return;
      const e = cv.clientWidth / cv.width;
      Object.assign(caixa.style, { left: cv.offsetLeft + r.x * e - 4 + 'px', top: cv.offsetTop + r.y * e - 4 + 'px', width: r.w * e + 8 + 'px', height: r.h * e + 8 + 'px' });
      caixa.dataset.nome = nomeSel.textContent || NOMES_CAMADA[sel] || '';
    }
    function pintaJa() {
      desenhaOpcao(cv, { opcao: o, tipo: t, marca: marca(), logo, foto: o.pronta ? null : img, pronta: o.pronta ? img : null });
      if (sel && sel !== 'foto' && !rect(sel)) sel = null;
      sincroniza(); marcaSel();
    }
    cv.style.touchAction = 'none';
    const ponto = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
    const acha = p => fixo ? null : [...(cv._camadas || [])].reverse().find(c => c.k !== 'imagem' && (!o.pronta || ehEnf(c.k)) && p.x >= c.x - 10 && p.x <= c.x + c.w + 10 && p.y >= c.y - 10 && p.y <= c.y + c.h + 10);
    const naLogo = p => { const r = fixo && !o.pronta && cv._logoRectTodo; return !!r && p.x >= r.x - 20 && p.x <= r.x + r.w + 20 && p.y >= r.y - 20 && p.y <= r.y + r.h + 20; };
    cv.addEventListener('pointerdown', e => {
      const p = ponto(e), c = acha(p); cv.focus();
      const lr = fixo && !o.pronta && cv._logoRectTodo;
      if (naLogo(p)) { guarda(); sel = null; o.logoLivre = { x: (lr.x + lr.w / 2) / cv.width, y: (lr.y + lr.h / 2) / cv.height, esc: lr.w / cv.width, fx: 1 }; arr = { tipo: 'l', p, ini: { ...o.logoLivre } }; cv.setPointerCapture(e.pointerId); cv.classList.add('arrastando'); pintaJa(); return; }
      if (c && ehEnf(c.k)) { guarda(); sel = c.k; const n = enf(c.k); arr = { tipo: 'e', p, ini: { x: n.x, y: n.y } }; }
      else if (c) { guarda(); sel = c.k; const a = cam(c.k); arr = { tipo: 'c', p, ini: { ...a }, base: c.x + c.w / 2 - (a.dx || 0) }; }
      else if (temFoto()) { guarda(); sel = 'foto'; paraPx(); arr = { tipo: 'f', p, ini: { ...o.ajusteFoto } }; }
      else { sel = null; pintaJa(); return; }
      cv.setPointerCapture(e.pointerId); cv.classList.add('arrastando'); pintaJa();
    });
    cv.addEventListener('pointermove', e => {
      const p = ponto(e);
      if (!arr) { cv.style.cursor = acha(p) || naLogo(p) ? 'move' : temFoto() ? 'grab' : ''; return; }
      const dx = p.x - arr.p.x, dy = p.y - arr.p.y;
      if (arr.tipo === 'l') {
        const lim = v => Math.max(0, Math.min(1, v)); let nx = lim(arr.ini.x + dx / cv.width); const ima = Math.abs(nx - 0.5) < 0.013 && !e.altKey; if (ima) nx = 0.5; guia.hidden = !ima;
        o.logoLivre = { ...arr.ini, x: nx, y: lim(arr.ini.y + dy / cv.height) };
      } else if (arr.tipo === 'c') {
        const a = cam(sel); let nx = arr.ini.dx + dx; const ima = Math.abs(arr.base + nx - 540) < 14 && !e.altKey; if (ima) nx = 540 - arr.base; guia.hidden = !ima;
        a.dx = Math.round(nx); a.dy = Math.round(arr.ini.dy + dy);
      } else if (arr.tipo === 'e') {
        const n = enf(sel); let nx = arr.ini.x + dx; const ima = Math.abs(nx - 540) < 14 && !e.altKey; if (ima) nx = 540; guia.hidden = !ima;
        n.x = Math.round(Math.max(0, Math.min(1080, nx))); n.y = Math.round(Math.max(0, Math.min(1920, arr.ini.y + dy)));
      } else {
        // arrastar livre (px/py em fração da largura da arte, encaixe.js)
        o.ajusteFoto.px = +(arr.ini.px + dx / cv.width).toFixed(4); o.ajusteFoto.py = +(arr.ini.py + dy / cv.width).toFixed(4);
      }
      pintaJa();
    });
    const solta = () => { if (arr) { arr = null; guia.hidden = true; cv.classList.remove('arrastando'); } };
    cv.addEventListener('pointerup', solta); cv.addEventListener('pointercancel', solta);
    cv.addEventListener('wheel', e => {
      if (!sel) return; e.preventDefault(); guardaRoda();
      const f = e.deltaY < 0 ? 1.04 : 1 / 1.04;
      if (sel === 'foto') o.ajusteFoto.zoom = Math.max(0.3, Math.min(4, (o.ajusteFoto.zoom || 1) * f));
      else { const a = cam(sel); a.esc = Math.max(0.2, Math.min(4, (a.esc || 1) * f)); }
      pintaJa();
    }, { passive: false });
    let rodaT; function guardaRoda() { if (!rodaT) guarda(); clearTimeout(rodaT); rodaT = setTimeout(() => { rodaT = null; }, 500); }
    cv.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); desfaz(); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && ehEnf(sel)) { e.preventDefault(); removeSel(); return; }
      const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!m || !sel) return; e.preventDefault(); guardaRoda();
      const n = e.shiftKey ? 20 : 2;
      if (sel === 'foto') { paraPx(); o.ajusteFoto.px += m[0] * n / 1080; o.ajusteFoto.py += m[1] * n / 1080; }
      else if (ehEnf(sel)) { const a = enf(sel); a.x += m[0] * n; a.y += m[1] * n; }
      else { const a = cam(sel); a.dx += m[0] * n; a.dy += m[1] * n; }
      pintaJa();
    });
    const aoRedimensionar = () => { if (!cv.isConnected) return window.removeEventListener('resize', aoRedimensionar); marcaSel(); }; window.addEventListener('resize', aoRedimensionar);

    let timer;
    function redesenha() { clearTimeout(timer); timer = setTimeout(async () => {
      await carregaFontes();
      const chave = fotoNova === undefined ? 'orig' : fotoNova;
      if (imgDe !== chave) { img = fotoNova ? await carregaImg(fotoNova) : fotoNova === null ? null : await fotoDe(o); imgDe = chave; if (!img && sel === 'foto') sel = null; }
      pintaJa();
      aviso.textContent = o.pronta && img ? 'Arte pronta: a imagem vai como está (dá para arrastar e dar zoom); os textos valem só para a legenda. Arte de fora não segue o padrão fixo: confira o logo antes de aprovar.' : '';
      aviso.className = 'ps-aviso' + (o.pronta && img ? ' alerta' : '');
    }, 120); }
    const form = h('form', { class: 'ps-form', onsubmit: async e => {
      e.preventDefault();
      if (fotoNova) await poeFoto(o, fotoNova); else if (fotoNova === null) await tiraFoto(o);
      Object.assign(s.opcoes[k], o); s.ok = false; await salva(); jan.fecha(); pinta();
    } },
      h('div', { class: 'sm-campo' }, h('span', { class: 'sm-rot' }, 'Estilo'), estilos),
      h('div', { class: 'grade-form' }, fixo ? null : h('label', {}, 'Visual (modelos antigos)', selVar), campo('Horário', 'horario', 'time')),
      campo('Chamada (texto pequeno)', 'chapeu'), campo('Título', 'titulo'),
      campo('Data do sorteio (modelo Sorteio)', 'destaque'),
      campo(t === 'story' ? 'Texto do story' : 'Roteiro do reels', 'texto', 'area', { rows: t === 'story' ? 2 : 5 }),
      campo('Legenda', 'legenda', 'area', { rows: 4 }),
      h('div', { class: 'ps-grupo sm-foto' },
        h('div', { class: 'linha-btns' },
          h('button', { class: 'btn sec mini', type: 'button', onclick: () => arquivo.click() }, o.foto ? 'Trocar foto' : 'Escolher foto'),
          h('button', { class: 'btn sec mini', type: 'button', onclick: doBanco }, 'Do banco de imagens'),
          h('button', { class: 'btn sec mini', type: 'button', onclick: () => { fotoNova = null; o.foto = false; o.pronta = false; o.ajusteFoto = { zoom: 1, x: 0, y: 0 }; pronta.checked = false; redesenha(); } }, 'Tirar foto'), arquivo),
        h('label', { class: 'sm-check' }, pronta, 'É uma arte pronta (feita no Canva, Photoshop...): usar a imagem inteira, sem texto por cima')),
      aviso,
      h('div', { class: 'linha-btns' },
        k > 0 ? h('button', { class: 'btn sec', type: 'button', onclick: async () => { jan.fecha(); await move(s, k, 0); } }, '★ Tornar recomendada') : null,
        h('span', { class: 'esp' }),
        h('button', { class: 'btn sec', type: 'button', onclick: () => jan.fecha() }, 'Cancelar'),
        h('button', { class: 'btn pri', type: 'submit' }, 'Salvar opção')));
    const jan = modal(`${d.dia} ${ddmm(d.data)} · ${tipoR} · opção ${k + 1}${k === 0 ? ' (recomendada)' : ''}`, h('div', { class: 'ps-grade sm-editor' }, h('div', { class: 'ps-col' }, form), h('div', { class: 'ps-fixo' }, prev, painelAj)), { largo: true });
    redesenha();
  }

  // ---------- pacote ----------
  async function montaPacote(soPendentes, btn) {
    await carregaFontes();
    const mc = marca(), itens = [];
    const lista = pecas().filter(p => !soPendentes || !p.s.status || p.s.status === 'ajustes' || p.s.status === 'recusado');
    let n = 0;
    for (const p of lista) {
      const opcoes = [];
      for (const [k, o] of p.s.opcoes.entries()) {
        if (btn) btn.textContent = `Preparando ${++n}/${lista.length * 3}…`;
        opcoes.push({ imagem: jpeg(await arte(o, p.t)), horario: o.horario, estilo: nomeEstilo(o.estilo), titulo: o.titulo, texto: o.texto, legenda: o.legenda, recomendada: k === 0 });
        await espera();
      }
      itens.push({ ref: `${sem.semana}|${p.d.data}|${p.t}`, tipo: p.tr, data: p.d.data, dia: p.d.dia, tema: p.d.tema, comemorativa: p.d.comemorativa || null, titulo: `${p.d.dia} ${ddmm(p.d.data)} · ${p.tr} · ${p.d.tema}`, opcoes });
    }
    return { versao: VERSAO, tipo: 'cotidiana-midia-pacote', id: `${sem.id || 'x'}-${Date.now().toString(36)}`, origem: 'Cotidiana Soluções', cliente: mc.sigla || mc.nome, semana: sem.semana, gerado_em: new Date().toISOString(),
      lembretes: lembretes(mc, dia(sem.semana)).slice(0, 10).map(({ data, nome }) => ({ data, nome })), itens };
  }
  async function ocupado(btn, fn) {
    const txt = btn.textContent; btn.disabled = true;
    try { await fn(); } catch (e) { toast(e.message, 'erro'); } finally { btn.disabled = false; btn.textContent = txt; }
  }
  async function enviar(btn) {
    if (!origemDe(sem.destino || '')) { toast('Informe o endereço da tela de aprovação do cliente.', 'erro'); const c = painel.querySelector('details'); if (c) c.open = true; return; }
    const falta = pecas().filter(p => !p.s.ok && !p.s.status).length;
    if (falta && !sem.pacote_id && !(await confirma(`${falta} peça${falta > 1 ? 's ainda não foram revisadas' : ' ainda não foi revisada'}. Enviar mesmo assim?`))) return;
    return ocupado(btn, async () => {
      const pacote = await montaPacote(!!sem.pacote_id, btn);
      if (!pacote.itens.length) return toast('Nada para reenviar: o que falta já está esperando aprovação.');
      btn.textContent = 'Aguardando a plataforma… (faça login na janela)';
      try {
        const r = await enviaPacote(sem.destino, pacote, avisaDemora);
        for (const it of pacote.itens) { const [, data, t] = it.ref.split('|'); const s = sem.dias.find(d => d.data === data).slots[t]; s.status = 'aguardando'; s.escolhida = null; s.obs = ''; }
        await salva({ status: 'enviado', pacote_id: pacote.id, enviado_em: new Date().toISOString(), pacotes: [...(sem.pacotes || []), pacote.id] });
        toast(`${r.itens || pacote.itens.length} peças entregues para aprovação.`); pinta();
      } catch (e) { if (e.popup) baixaPacote(pacote); throw e; }
    });
  }
  function avisaDemora() {
    const msg = sem.destino === PADRAO_ASPRA
      ? 'A plataforma oficial da ASPRA ainda não tem a tela que recebe da Cotidiana (a atualização ainda não foi publicada). Feche a janela, escolha "Teste (presidente simulado)" em "Para onde vai a aprovação" e envie de novo.'
      : 'A plataforma abriu mas não respondeu. Faça login na janela que abriu; se já entrou, ela ainda não recebe pacotes da Cotidiana: use "Baixar pacote".';
    painel.querySelector('.sm-aviso-ponte')?.remove();
    painel.querySelector('.sm-dec')?.prepend(h('p', { class: 'ps-aviso alerta sm-aviso-ponte', role: 'alert' }, msg));
  }
  function baixar(btn) { return ocupado(btn, async () => { baixaPacote(await montaPacote(false, btn)); toast('Pacote baixado. Na plataforma do cliente: Aprovação de mídia > Importar pacote.'); }); }
  function retorno(btn) {
    if (!origemDe(sem.destino || '')) return toast('Informe o endereço da tela de aprovação do cliente.', 'erro');
    return ocupado(btn, async () => {
      btn.textContent = 'Aguardando a plataforma…';
      let mudou = 0;
      for (const id of (sem.pacotes?.length ? sem.pacotes : [sem.pacote_id]).slice(-3)) { // do mais antigo para o mais novo
        const r = await pedeRetorno(sem.destino, id, avisaDemora);
        for (const it of r.itens) {
          const [, data, t] = String(it.ref || '').split('|'); const d = sem.dias.find(x => x.data === data); if (!d || !d.slots[t]) continue;
          const s = d.slots[t]; if (s.status === 'aprovado' && it.status !== 'aprovado') continue;
          s.status = ST[it.status] ? it.status : s.status; s.escolhida = Number.isInteger(it.escolhida) ? it.escolhida : null; s.obs = String(it.obs || '').slice(0, 300); mudou++;
        }
      }
      await salva({ retorno_em: new Date().toISOString() }); pinta();
      toast(mudou ? 'Aprovações atualizadas.' : 'Nenhuma resposta nova ainda.');
    });
  }

  carregando(grade);
  try {
    marcas = await carregaMarcas();
    selMarca.append(...marcas.map(m => h('option', { value: m.id }, m.nome)));
    const salvaM = sessionStorage.getItem('midia-marca');
    if (marcas.some(m => m.id === salvaM)) selMarca.value = salvaM;
    else { const a = marcas.find(eAspra); if (a) selMarca.value = a.id; }
    await abre();
  } catch (e) { erroEm(el, e); }
}
