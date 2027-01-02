// Peças de tela do fluxo de produção (Central de mídia, Central de aprovação, Publicações):
// filtros, cartão, detalhe do conteúdo (dados, versões, histórico) e "Criar conteúdo".
import { h, limpa, toast, modal, dataBR, dataHoraBR, paraLocal, copia, waLink } from '../ui.js';
import { equipe, nomeDe, corDe } from '../supa.js';
import { carregaMarcas } from '../noticias/marcas.js';
import { buscaPedidos, enviaAoCliente, chave as chaveRobo } from '../robo/sinc.js';
import * as F from './fluxo.js';

export const poe = (el, ...f) => el.append(...f.flat().filter(x => x != null && x !== false));
export const hojeISO = () => new Date().toLocaleDateString('sv-SE');

// ---------- dados da tela ----------
let _marcas = null;
export async function base() {
  const [eq, marcas] = await Promise.all([equipe(), _marcas ||= carregaMarcas().catch(e => { _marcas = null; throw e; })]);
  return { eq, marcas };
}
export async function buscaWhatsApp() {
  if (!chaveRobo()) return;
  try { const n = await buscaPedidos(); if (n) toast(`${n} pedido${n > 1 ? 's' : ''} novo${n > 1 ? 's' : ''} do WhatsApp.`); }
  catch (e) { toast('Robô do WhatsApp: ' + e.message, 'erro'); }
}
// Falha de consulta aparece como falha (com botão para tentar de novo), nunca como "nada aqui"
export function falha(el, e, tentar) {
  limpa(el).append(h('div', { class: 'cartao fx-falha', role: 'alert' },
    h('strong', {}, 'Não consegui carregar os conteúdos.'), h('p', {}, e.message || String(e)),
    h('p', { class: 'dica' }, 'Os dados não foram apagados: é a consulta que falhou.'),
    tentar ? h('button', { class: 'btn sec mini', type: 'button', onclick: tentar }, 'Tentar de novo') : null));
}

// ---------- filtros (ficam no endereço: #/midia/aprovacao?estado=...&marca=...) ----------
export function leFiltros() {
  const p = new URLSearchParams(location.hash.split('?')[1] || '');
  return { marca: p.get('marca') || '', resp: p.get('resp') || '', periodo: p.get('periodo') || '', formato: p.get('formato') || '', prioridade: p.get('prioridade') || '', estado: p.get('estado') || '', atrasado: p.get('atrasado') || '', busca: p.get('busca') || '' };
}
export function linkFiltros(aba, f) {
  const p = new URLSearchParams(); for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
  const s = p.toString(); return '#/midia/' + aba + (s ? '?' + s : '');
}
export function aplica(lista, f) {
  const lim = f.periodo ? Date.now() - (+f.periodo) * 864e5 : 0;
  const hoje = hojeISO(), b = f.busca.toLowerCase();
  return lista.filter(c => (!f.marca || c.marca_nome === f.marca) && (!f.resp || c.responsavel === f.resp) && (!f.formato || c.formato === f.formato)
    && (!f.prioridade || c.prioridade === f.prioridade) && (!f.estado || c.estado === f.estado) && (!f.atrasado || F.atrasado(c, hoje))
    && (!lim || new Date(c.atualizado_em || c.criado_em).getTime() >= lim)
    && (!b || `${c.codigo} ${c.titulo} ${c.campanha || ''} ${c.marca_nome || ''}`.toLowerCase().includes(b)));
}
export function barraFiltros(f, lista, eq, aoMudar, { estado = true } = {}) {
  const sel = (k, rot, ops) => { const s = h('select', { 'aria-label': rot, onchange: () => { f[k] = s.value; aoMudar(); } }, h('option', { value: '' }, rot), ops.map(([v, r]) => h('option', { value: v }, r))); s.value = f[k]; return s; };
  const marcas = [...new Set(lista.map(c => c.marca_nome).filter(Boolean))].sort();
  const busca = h('input', { type: 'search', placeholder: 'Buscar código, título, campanha', value: f.busca, 'aria-label': 'Buscar', oninput: () => { f.busca = busca.value; aoMudar(); } });
  return h('div', { class: 'fx-filtros' },
    sel('marca', 'Todos os clientes', marcas.map(m => [m, m])),
    sel('resp', 'Todos os responsáveis', eq.map(p => [p.email, p.nome])),
    sel('periodo', 'Qualquer data', [['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 90 dias']]),
    sel('formato', 'Todos os formatos', F.FORMATOS.map(x => [x.v, x.r])),
    sel('prioridade', 'Toda prioridade', F.PRIORIDADES.map(x => [x.v, x.r])),
    estado ? sel('estado', 'Todas as situações', F.ESTADOS.map(x => [x.v, x.r])) : null,
    busca,
    (f.atrasado ? h('button', { class: 'btn mini perigo', type: 'button', onclick: () => { f.atrasado = ''; aoMudar(); } }, 'Só atrasados ✕') : null));
}

// ---------- pedaços ----------
export const tagEstado = c => h('span', { class: 'tag', style: { '--c': F.est(c.estado).c } }, F.est(c.estado).r);
export const tagPri = c => c.prioridade && c.prioridade !== 'media' ? h('span', { class: 'tag', style: { '--c': F.pri(c.prioridade).c } }, F.pri(c.prioridade).r) : null;
export function pessoa(email) { return email ? h('span', { class: 'fx-pessoa', title: nomeDe(email) }, h('i', { style: { background: corDe(email) } }), nomeDe(email)) : h('span', { class: 'fx-pessoa vazio' }, 'Sem responsável'); }
// miniatura: a do registro de origem ou a da última versão
export async function miniDe(c) {
  if (c.rec?.miniatura) return c.rec.miniatura;
  if (!c.versao_atual) return null;
  try { const v = (await F.versoes(c))[0]; return await F.imgVersao(v); } catch { return null; }
}
export function imgLazy(c, cls = 'fx-mini') {
  const box = h('div', { class: cls + ' sem' }, h('span', {}, F.fmt(c.formato)));
  miniDe(c).then(src => { if (src) { limpa(box).append(h('img', { src, alt: '', loading: 'lazy' })); box.classList.remove('sem'); } });
  return box;
}
function prazoTxt(c) {
  if (!c.prazo) return null;
  const at = F.atrasado(c);
  return h('span', { class: 'fx-prazo' + (at ? ' at' : '') }, (at ? 'Atrasado · ' : 'Prazo ') + dataBR(c.prazo));
}
export function meta(c) {
  return h('small', { class: 'fx-meta' }, [c.codigo, c.marca_nome, F.fmt(c.formato), c.campanha].filter(Boolean).join(' · '));
}

// ---------- pede uma informação (observação, agenda, publicação) ----------
export function pergunta(titulo, campos, botao = 'Confirmar') {
  return new Promise(ok => {
    const els = {};
    const form = h('form', { class: 'fx-form', onsubmit: e => { e.preventDefault(); const v = {}; for (const [k, el] of Object.entries(els)) v[k] = el.type === 'checkbox' ? el.checked : el._multi ? el._multi() : el.value; m.fecha(); ok(v); } },
      ...campos.map(c => {
        if (c.tipo === 'canais') {
          const caixas = F.CANAIS.map(x => { const i = h('input', { type: 'checkbox', value: x.v }); i.checked = (c.valor || []).includes(x.v); return h('label', { class: 'check' }, i, x.r); });
          const g = h('div', { class: 'fx-canais' }, caixas); g._multi = () => caixas.map(l => l.firstChild).filter(i => i.checked).map(i => i.value); els[c.k] = g;
          return h('div', { class: 'fx-campo' }, h('span', { class: 'fx-rot' }, c.r), g);
        }
        const el = c.tipo === 'area' ? h('textarea', { rows: 4, required: !!c.obr, placeholder: c.ph || '' }) : c.tipo === 'select' ? h('select', { required: !!c.obr }, c.ops.map(([v, r]) => h('option', { value: v }, r))) : h('input', { type: c.tipo || 'text', required: !!c.obr, placeholder: c.ph || '' });
        if (c.valor != null) el.value = c.valor; els[c.k] = el;
        return h('label', {}, c.r + (c.obr ? ' *' : ''), el, c.dica ? h('small', { class: 'dica' }, c.dica) : null);
      }),
      h('div', { class: 'linha-btns' }, h('button', { class: 'btn sec', type: 'button', onclick: () => { m.fecha(); ok(null); } }, 'Cancelar'), h('button', { class: 'btn pri', type: 'submit' }, botao)));
    const m = modal(titulo, form);
  });
}

const VERBO = { solicitado: 'Reabrir', em_producao: 'Iniciar produção', revisao_interna: 'Enviar para revisão interna', aguardando_cliente: 'Enviar para aprovação do cliente', aprovado: 'Aprovar', ajustes: 'Pedir ajustes', cancelado: 'Cancelar', agendado: 'Agendar', publicado: 'Registrar publicação' };
export function verbo(c, para) {
  if (para === 'em_producao' && c.estado !== 'solicitado') return 'Voltar para produção';
  if (para === 'aprovado' && c.estado === 'agendado') return 'Desagendar';
  if (para === 'aprovado') return `Aprovar V${c.versao_atual || 1}`;
  if (para === 'revisao_interna' && c.estado === 'ajustes') return 'Ajustado, para revisão';
  return VERBO[para];
}

// Executa uma mudança de estado pedindo o que for preciso. Devolve true se mudou.
export async function executa(c, para) {
  try {
    if (para === 'publicado') return await registrar(c);
    let obs = '', extra = {};
    if (para === 'agendado') {
      const v = await pergunta(`Agendar ${c.codigo}`, [
        { k: 'data', r: 'Data e horário previstos', tipo: 'datetime-local', obr: true, valor: paraLocal(c.data_prevista) },
        { k: 'canais', r: 'Canais', tipo: 'canais', valor: c.canais || [] }], 'Agendar');
      if (!v) return false;
      extra = { data_prevista: new Date(v.data).toISOString(), canais: v.canais };
      obs = `Previsto para ${dataHoraBR(extra.data_prevista)} em ${v.canais.map(F.canal).join(', ') || '—'}. Publicar no horário e registrar o link (a publicação automática depende da integração oficial).`;
    } else if (F.pedeObs(c.estado, para)) {
      const v = await pergunta(`${verbo(c, para)} · ${c.codigo}`, [{ k: 'obs', r: para === 'ajustes' ? 'O que precisa mudar?' : 'Motivo', tipo: 'area', obr: true, ph: para === 'ajustes' ? 'Ex.: trocar a foto, título menor, corrigir a data…' : '' }], verbo(c, para));
      if (!v) return false; obs = v.obs.trim();
      if (!obs) { toast('A observação é obrigatória.', 'erro'); return false; }
    } else if (para === 'aprovado' && F.SENSIVEIS.includes(c.formato)) {
      const v = await pergunta(`Aprovar ${c.codigo}`, [{ k: 'ok', r: 'Conteúdo sensível (nota de pesar ou comunicado oficial). Confira nomes, datas e texto. Digite APROVO para confirmar a revisão humana', obr: true }], 'Aprovar');
      if (!v || v.ok.trim().toUpperCase() !== 'APROVO') { if (v) toast('Aprovação não confirmada.', 'erro'); return false; }
    }
    await F.mudaEstado(c, para, obs, extra);
    toast(`${c.codigo}: ${F.est(para).r}.`);
    return true;
  } catch (e) { toast(e.message, 'erro'); return false; }
}

export async function registrar(c) {
  const v = await pergunta(`Registrar publicação · ${c.codigo}`, [
    { k: 'canal', r: 'Canal', tipo: 'select', obr: true, ops: F.CANAIS.map(x => [x.v, x.r]), valor: (c.canais || [])[0] || 'instagram' },
    { k: 'link', r: 'Link da publicação', tipo: 'url', ph: 'https://www.instagram.com/p/…', dica: 'Informe o link ou a identificação. Sem isso não conta como publicado.' },
    { k: 'id', r: 'Identificação (se não tiver link)', ph: 'ID da publicação' },
    { k: 'em', r: 'Publicado em', tipo: 'datetime-local', obr: true, valor: paraLocal(new Date().toISOString()) }], 'Registrar');
  if (!v) return false;
  try { await F.registraPublicacao(c, { canal: v.canal, link: v.link, id_externo: v.id, publicado_em: new Date(v.em).toISOString() }); toast(`${c.codigo}: publicação registrada.`); return true; }
  catch (e) { toast(e.message, 'erro'); return false; }
}

// ---------- Criar conteúdo ----------
const TIPOS_CRIAR = [['noticia', 'Notícia'], ['post', 'Post'], ['story', 'Story'], ['carrossel', 'Carrossel'], ['reels', 'Reels'], ['video', 'Vídeo'], ['comunicado', 'Comunicado'], ['pesar', 'Nota de pesar'], ['campanha', 'Campanha publicitária'], ['livre', 'Criação livre']];
const ESTUDIO = { noticia: 'noticias', comunicado: 'noticias', campanha: 'noticias', livre: 'noticias', post: 'padrao', pesar: 'pesar' };
export async function criarConteudo(aoCriar) {
  let eq, marcas;
  try { ({ eq, marcas } = await base()); } catch (e) { toast('Não consegui carregar clientes: ' + e.message, 'erro'); return; }
  let tipo = 'noticia';
  const chips = h('div', { class: 'fx-tipos', role: 'radiogroup', 'aria-label': 'Tipo de conteúdo' }, TIPOS_CRIAR.map(([v, r]) => h('button', { type: 'button', role: 'radio', class: 'fx-tipo' + (v === tipo ? ' on' : ''), 'aria-checked': String(v === tipo), 'data-v': v, onclick: e => { tipo = v; chips.querySelectorAll('.fx-tipo').forEach(b => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-checked', String(b.dataset.v === v)); }); aviso(); } }, r)));
  const info = h('p', { class: 'dica fx-aviso-tipo' });
  const aviso = () => { info.textContent = ESTUDIO[tipo] ? 'Depois de registrar, dá para abrir direto no estúdio com o cliente já escolhido.' : tipo === 'story' ? 'Stories da semana são montados no Calendário editorial. Para um story avulso, registre e envie a arte pronta na demanda.' : 'O editor deste formato chega nas próximas fases. Registre a demanda e envie a arte ou capa pronta para aprovação.'; };
  aviso();
  const selM = h('select', { required: true }, h('option', { value: '' }, 'Escolha o cliente'), marcas.map(m => h('option', { value: m.id }, m.nome)));
  const tit = h('input', { required: true, placeholder: 'Ex.: Convênio com a academia X' });
  const camp = h('input', { placeholder: 'Opcional' });
  const brief = h('textarea', { rows: 3, placeholder: 'O que o cliente pediu, informações confirmadas, links…' });
  const resp = h('select', {}, eq.map(p => h('option', { value: p.email }, p.nome)));
  resp.value = (eq.find(p => p.email === (localStorage.getItem('teste-eu') || window.__eu)) || eq[0])?.email || '';
  const solic = h('input', { placeholder: 'Quem pediu (nome)' });
  const prazo = h('input', { type: 'date' });
  const prio = h('select', {}, F.PRIORIDADES.map(p => h('option', { value: p.v }, p.r))); prio.value = 'media';
  const canais = F.CANAIS.slice(0, 3).map(x => h('label', { class: 'check' }, h('input', { type: 'checkbox', value: x.v, checked: x.v === 'instagram' }), x.r));
  let abrir = false;
  const form = h('form', { class: 'fx-form', onsubmit: async e => {
    e.preventDefault(); const bt = form.querySelector('button[type=submit]'); bt.disabled = true;
    const mc = marcas.find(m => m.id === selM.value);
    try {
      const c = await F.cria({ titulo: tit.value.trim(), marca_id: mc?.id || null, marca_nome: mc?.nome || '', formato: tipo, campanha: camp.value.trim() || null, briefing: brief.value.trim() || null,
        responsavel: resp.value, solicitante: solic.value.trim() || null, prazo: prazo.value || null, prioridade: prio.value, canais: canais.map(l => l.firstChild).filter(i => i.checked).map(i => i.value), estado: 'solicitado', origem_tipo: 'Demanda' }, 'Demanda registrada no painel.');
      m.fecha(); toast(`${c.codigo} registrado.`);
      if (abrir && ESTUDIO[tipo]) {
        sessionStorage.setItem('midia-demanda', c.id); sessionStorage.setItem('midia-marca', c.marca_id || '');
        if (ESTUDIO[tipo] === 'noticias') sessionStorage.setItem('midia-preenche', JSON.stringify({ titulo: c.titulo, texto: c.briefing || '', formato: tipo === 'comunicado' ? 'story' : undefined }));
        location.hash = '#/midia/' + ESTUDIO[tipo];
      } else aoCriar?.(c);
    } catch (err) { toast('Não consegui registrar: ' + err.message, 'erro'); bt.disabled = false; }
  } },
    h('div', { class: 'fx-campo' }, h('span', { class: 'fx-rot' }, 'Tipo'), chips, info),
    h('div', { class: 'fx-2' }, h('label', {}, 'Cliente *', selM), h('label', {}, 'Título interno *', tit)),
    h('label', {}, 'Briefing', brief),
    h('div', { class: 'fx-2' }, h('label', {}, 'Campanha', camp), h('label', {}, 'Responsável', resp)),
    h('div', { class: 'fx-3' }, h('label', {}, 'Solicitante', solic), h('label', {}, 'Prazo', prazo), h('label', {}, 'Prioridade', prio)),
    h('div', { class: 'fx-campo' }, h('span', { class: 'fx-rot' }, 'Canais'), h('div', { class: 'fx-canais' }, canais)),
    h('div', { class: 'linha-btns' },
      h('button', { class: 'btn sec', type: 'submit', onclick: () => { abrir = false; } }, 'Registrar demanda'),
      h('button', { class: 'btn pri', type: 'submit', onclick: () => { abrir = true; } }, 'Registrar e abrir no estúdio')));
  const m = modal('Criar conteúdo', form, { largo: true });
}

// ---------- detalhe do conteúdo ----------
export async function detalhe(c, aoMudar) {
  const corpo = h('div', { class: 'fx-det' });
  const m = modal(`${c.codigo} · ${c.titulo}`, corpo, { largo: true });
  let eq = [];
  try { eq = await equipe(); } catch { }
  const recarrega = async () => { aoMudar?.(); await pinta(); };
  async function pinta() {
    limpa(corpo).append(h('p', { class: 'vazio' }, 'Carregando…'));
    let vs, evs, pubs;
    try { [vs, evs, pubs] = await Promise.all([F.versoes(c), F.eventos(c), F.publicacoes(c)]); }
    catch (e) { falha(corpo, e, pinta); return; }
    const atual = vs[0];
    const srcAtual = c.rec?.miniatura || await F.imgVersao(atual);
    const semana = c.origem_tabela === 'crm_midia_semanas';
    // ações
    const acoes = h('div', { class: 'fx-acoes' }, ...(semana ? [] : (F_PODE(c).map(p => h('button', { class: 'btn mini ' + (p === 'aprovado' ? 'pri' : p === 'ajustes' || p === 'cancelado' ? 'perigo' : 'sec'), type: 'button', onclick: async () => { if (await executa(c, p)) recarrega(); } }, verbo(c, p))))),
      c.origem_tabela ? h('a', { class: 'btn mini sec', href: '#/midia/' + F.abaDe(c.origem_tabela), onclick: () => { if (!semana) sessionStorage.setItem('midia-abrir', c.origem_id); if (c.marca_id) sessionStorage.setItem('midia-marca', c.marca_id); m.fecha(); } }, semana ? 'Abrir na Semana' : 'Abrir no estúdio') : null,
      c.rec?.whatsapp_de && ['aprovado', 'agendado', 'publicado'].includes(c.estado) ? h('button', { class: 'btn mini wa', type: 'button', onclick: e => entrega(c, e.currentTarget, recarrega) }, 'Enviar ao cliente') : null);
    if (semana) acoes.prepend(h('p', { class: 'dica' }, 'A semana é aprovada peça por peça pelo cliente, na tela da Semana de mídias. Aqui você acompanha a situação.'));
    // arte e legenda
    const leg = h('textarea', { rows: 6, 'aria-label': 'Legenda' }); leg.value = (c.rec ? c.rec.legenda : atual?.legenda) || '';
    const arq = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
      const f = arq.files[0]; if (!f) return;
      try { const mini = await reduzImg(f, 540); await F.enviaArte(c, mini, leg.value, 'Arte enviada: ' + f.name); toast('Nova versão criada.'); recarrega(); } catch (e) { toast(e.message, 'erro'); }
    } });
    const arte = semana ? h('div', { class: 'cartao fx-arte' }, h('h3', {}, 'Situação da semana'), h('p', {}, c.briefing || '—'), h('p', { class: 'dica' }, 'Stories e capas de Reels (arte estática) de segunda a sábado.')) : h('div', { class: 'fx-arte' },
      srcAtual ? h('img', { src: srcAtual, alt: 'Arte atual' }) : h('div', { class: 'fx-mini sem grande' }, h('span', {}, 'Sem arte ainda')),
      c.versao_atual ? h('small', { class: 'dica' }, `V${c.versao_atual} (atual)` + (c.versao_aprovada ? ` · aprovada: V${c.versao_aprovada}` + (c.versao_aprovada === c.versao_atual ? ' ✓' : ' (preservada)') : '')) : null,
      semana ? null : h('div', { class: 'linha-btns' },
        c.origem_tabela ? null : h('button', { class: 'btn mini sec', type: 'button', onclick: () => arq.click() }, 'Enviar arte pronta'), arq),
      semana ? null : h('label', {}, 'Legenda', leg),
      semana ? null : h('div', { class: 'linha-btns' },
        h('button', { class: 'btn mini sec', type: 'button', onclick: async () => { try { await F.editaLegenda(c, leg.value); toast('Legenda salva como nova versão.'); recarrega(); } catch (e) { toast(e.message, 'erro'); } } }, 'Salvar legenda'),
        leg.value ? h('button', { class: 'btn mini sec', type: 'button', onclick: () => copia(leg.value, 'Legenda copiada.') }, 'Copiar') : null));
    poe(limpa(corpo),
      h('div', { class: 'fx-det-topo' }, tagEstado(c), tagPri(c), prazoTxt(c), meta(c)),
      acoes,
      h('div', { class: 'fx-det-grade' }, arte, h('div', { class: 'fx-det-col' }, formDados(c, eq, recarrega), blocoPubs(pubs))),
      semana ? null : blocoVersoes(c, vs),
      blocoHistorico(c, evs, recarrega));
  }
  await pinta();
}
const F_PODE = c => F.ESTADOS.map(e => e.v).filter(p => F.podeIr(c.estado, p));

function formDados(c, eq, recarrega) {
  const campos = {
    campanha: h('input', { value: c.campanha || '' }),
    responsavel: h('select', {}, h('option', { value: '' }, '—'), eq.map(p => h('option', { value: p.email }, p.nome))),
    solicitante: h('input', { value: c.solicitante || '' }),
    prazo: h('input', { type: 'date', value: c.prazo || '' }),
    prioridade: h('select', {}, F.PRIORIDADES.map(p => h('option', { value: p.v }, p.r))),
    formato: h('select', {}, F.FORMATOS.map(p => h('option', { value: p.v }, p.r))),
    data_prevista: h('input', { type: 'datetime-local', value: paraLocal(c.data_prevista) }),
    briefing: h('textarea', { rows: 3 }),
  };
  campos.responsavel.value = c.responsavel || ''; campos.prioridade.value = c.prioridade || 'media'; campos.formato.value = c.formato; campos.briefing.value = c.briefing || '';
  const caixas = F.CANAIS.map(x => { const i = h('input', { type: 'checkbox', value: x.v }); i.checked = (c.canais || []).includes(x.v); return h('label', { class: 'check' }, i, x.r); });
  return h('details', { class: 'cartao fx-dados', open: !c.origem_tabela },
    h('summary', {}, 'Dados da demanda'),
    h('form', { class: 'fx-form', onsubmit: async e => {
      e.preventDefault();
      const mud = {}; for (const [k, el] of Object.entries(campos)) { let v = el.value.trim?.() ?? el.value; if (k === 'data_prevista') v = v ? new Date(v).toISOString() : null; if ((v || null) !== (c[k] || null)) mud[k] = v || null; }
      const cs = caixas.map(l => l.firstChild).filter(i => i.checked).map(i => i.value); if (JSON.stringify(cs) !== JSON.stringify(c.canais || [])) mud.canais = cs;
      if (!Object.keys(mud).length) return toast('Nada mudou.');
      try { Object.assign(c, await F.grava(c, mud)); await F.evento(c, 'edicao', 'Dados alterados: ' + Object.keys(mud).join(', ') + '.'); toast('Dados salvos.'); recarrega(); } catch (err) { toast(err.message, 'erro'); }
    } },
      h('div', { class: 'fx-2' }, h('label', {}, 'Responsável', campos.responsavel), h('label', {}, 'Solicitante', campos.solicitante)),
      h('div', { class: 'fx-2' }, h('label', {}, 'Campanha', campos.campanha), h('label', {}, 'Formato', campos.formato)),
      h('div', { class: 'fx-2' }, h('label', {}, 'Prazo', campos.prazo), h('label', {}, 'Prioridade', campos.prioridade)),
      h('label', {}, 'Data e horário previstos', campos.data_prevista),
      h('div', { class: 'fx-campo' }, h('span', { class: 'fx-rot' }, 'Canais'), h('div', { class: 'fx-canais' }, caixas)),
      h('label', {}, 'Briefing', campos.briefing),
      h('button', { class: 'btn mini pri', type: 'submit' }, 'Salvar dados')));
}

function blocoPubs(pubs) {
  return h('div', { class: 'cartao fx-pubs' }, h('h3', {}, 'Publicações'),
    pubs.length ? pubs.map(p => h('p', {}, h('strong', {}, F.canal(p.canal)), ' · ', dataHoraBR(p.publicado_em), ' · ', p.link ? h('a', { href: p.link, target: '_blank', rel: 'noopener noreferrer' }, 'ver publicação') : 'id ' + p.id_externo, h('small', { class: 'dica' }, ` (${p.forma === 'manual' ? 'registro manual' : 'confirmado pela integração'}, V${p.versao || '?'})`)))
      : h('p', { class: 'dica' }, 'Nenhuma publicação registrada. Só aparece como publicado com link ou identificação.'));
}

function blocoVersoes(c, vs) {
  const box = h('section', { class: 'fx-versoes' }, h('h3', {}, 'Versões'));
  if (!vs.length) { box.append(h('p', { class: 'dica' }, 'Nenhuma versão ainda.')); return box; }
  box.append(h('div', { class: 'fx-ver-lista' }, vs.map(v => h('span', { class: 'tag', style: { '--c': v.aprovada ? '#0fc0ac' : '#6f879b' }, title: [v.nota, dataHoraBR(v.criado_em), v.autor && nomeDe(v.autor)].filter(Boolean).join(' · ') }, `V${v.numero}` + (v.aprovada ? ' ✓ aprovada' : '') + (v.numero === c.versao_atual ? ' · atual' : '')))));
  if (vs.length < 2) return box;
  const ops = vs.map(v => h('option', { value: v.numero }, `V${v.numero}` + (v.aprovada ? ' (aprovada)' : '')));
  const a = h('select', { 'aria-label': 'Versão antiga' }, ops.map(o => o.cloneNode(true))), b = h('select', { 'aria-label': 'Versão nova' }, ops);
  b.value = vs[0].numero; a.value = (vs.find(v => v.aprovada && v.numero !== vs[0].numero) || vs[1]).numero;
  const area = h('div', { class: 'fx-comp' });
  async function compara() {
    const va = vs.find(v => v.numero === +a.value), vb = vs.find(v => v.numero === +b.value);
    const [ia, ib] = await Promise.all([F.imgVersao(va), F.imgVersao(vb)]);
    const sob = h('img', { src: ib || '', alt: '', class: 'fx-sob-b' });
    const faixa = h('input', { type: 'range', min: 0, max: 100, value: 50, 'aria-label': 'Sobrepor versões', oninput: () => { sob.style.opacity = faixa.value / 100; } });
    sob.style.opacity = .5;
    const lado = (v, src) => h('figure', {}, src ? h('img', { src, alt: `V${v.numero}` }) : h('div', { class: 'fx-mini sem grande' }, h('span', {}, 'sem arte')), h('figcaption', {}, `V${v.numero}` + (v.aprovada ? ' · aprovada' : '') + ' · ' + dataHoraBR(v.criado_em)));
    const dif = F.diferenca(va.legenda || '', vb.legenda || '');
    poe(limpa(area),
      h('div', { class: 'fx-comp-lado' }, lado(va, ia), lado(vb, ib)),
      ia && ib ? h('details', { class: 'fx-sob' }, h('summary', {}, 'Sobrepor as duas artes'), h('div', { class: 'fx-sob-box' }, h('img', { src: ia, alt: '' }), sob), faixa) : null,
      va.titulo !== vb.titulo ? h('p', {}, h('strong', {}, 'Título: '), h('del', {}, va.titulo || '—'), ' → ', h('ins', {}, vb.titulo || '—')) : null,
      h('div', { class: 'fx-dif' }, h('strong', {}, 'Legenda: '), dif.every(d => d.t === 'igual') ? h('span', { class: 'dica' }, 'sem mudança') : dif.map(d => d.t === 'igual' ? d.s : h(d.t === 'saiu' ? 'del' : 'ins', {}, d.s))));
  }
  a.onchange = compara; b.onchange = compara;
  box.append(h('div', { class: 'fx-comp-sel' }, 'Comparar', a, 'com', b), area);
  compara();
  return box;
}

function blocoHistorico(c, evs, recarrega) {
  const txt = h('textarea', { rows: 2, placeholder: 'Comentário para a equipe…', 'aria-label': 'Comentário' });
  const ICO = { criado: '＋', estado: '→', aprovacao: '✓', ajuste: '✎', versao: 'V', comentario: '💬', publicacao: '↗', edicao: '•', entrega: '✉' };
  return h('section', { class: 'fx-hist' }, h('h3', {}, 'Histórico e comentários'),
    h('form', { class: 'fx-coment', onsubmit: async e => { e.preventDefault(); if (!txt.value.trim()) return; try { await F.evento(c, 'comentario', txt.value.trim()); recarrega(); } catch (err) { toast(err.message, 'erro'); } } }, txt, h('button', { class: 'btn mini sec', type: 'submit' }, 'Comentar')),
    h('ol', {}, evs.map(e => h('li', { class: 'fx-ev ' + e.tipo }, h('span', { class: 'fx-ev-ico', 'aria-hidden': 'true' }, ICO[e.tipo] || '•'),
      h('div', {}, h('p', {}, e.texto), h('small', {}, [nomeDe(e.autor), dataHoraBR(e.criado_em)].filter(Boolean).join(' · ')))))));
}

async function entrega(c, btn, recarrega) {
  btn.disabled = true;
  try { await enviaAoCliente(c.rec, c.origem_tabela); await F.grava(c, { entregue_em: new Date().toISOString() }).then(g => Object.assign(c, g)); await F.evento(c, 'entrega', 'Arte e legenda entregues ao cliente no WhatsApp (entregue não é publicado).'); toast('Enviado ao cliente.'); recarrega(); }
  catch (e) { toast(e.message, 'erro'); if (e.janela) { const l = waLink(c.rec.whatsapp_de, c.rec.legenda || ''); if (l) window.open(l, '_blank', 'noopener'); } }
  btn.disabled = false;
}

function reduzImg(arquivo, larg) {
  if (!/^image\//.test(arquivo.type)) return Promise.reject(new Error('Envie uma imagem (JPG, PNG ou WebP).'));
  return new Promise((ok, falha) => {
    const i = new Image(); i.onload = () => { const e = Math.min(1, larg / i.width); const cv = document.createElement('canvas'); cv.width = Math.round(i.width * e); cv.height = Math.round(i.height * e); cv.getContext('2d').drawImage(i, 0, 0, cv.width, cv.height); URL.revokeObjectURL(i.src); ok(cv.toDataURL('image/jpeg', .8)); };
    i.onerror = () => falha(new Error('Não consegui ler a imagem.')); i.src = URL.createObjectURL(arquivo);
  });
}
