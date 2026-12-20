// Cotidiana Media Studio · Fase 1: fluxo único de produção e aprovação.
// Todo conteúdo (notícia, post padrão, arte de pesar, semana de mídias, pedido do WhatsApp ou demanda nova)
// ganha um cadastro em crm_midia_conteudos com código único (MD-0001), 9 estados, versões e histórico.
// As tabelas antigas continuam valendo: o status delas acompanha o estado novo (as telas antigas seguem funcionando).
import { sb, q } from '../supa.js';
import { MODO_TESTE } from '../config.js';

export const T_CONT = 'crm_midia_conteudos', T_VER = 'crm_midia_versoes', T_EV = 'crm_midia_eventos', T_PUB = 'crm_midia_publicacoes';

export const ESTADOS = [
  { v: 'solicitado', r: 'Solicitação recebida', c: '#8aa1b5' },
  { v: 'em_producao', r: 'Em produção', c: '#2f7fd0' },
  { v: 'revisao_interna', r: 'Revisão interna', c: '#7b6cf0' },
  { v: 'aguardando_cliente', r: 'Aguardando cliente', c: '#e0a43a' },
  { v: 'ajustes', r: 'Ajustes solicitados', c: '#f08a3c' },
  { v: 'aprovado', r: 'Aprovado', c: '#0fc0ac' },
  { v: 'agendado', r: 'Agendado', c: '#3fb6e0' },
  { v: 'publicado', r: 'Publicado', c: '#4fd18b' },
  { v: 'cancelado', r: 'Cancelado', c: '#6f879b' },
];
export const est = v => ESTADOS.find(e => e.v === v) || ESTADOS[0];
export const ATIVOS = ['solicitado', 'em_producao', 'revisao_interna', 'aguardando_cliente', 'ajustes'];

export const FORMATOS = [
  { v: 'noticia', r: 'Notícia' }, { v: 'post', r: 'Post' }, { v: 'story', r: 'Story' }, { v: 'carrossel', r: 'Carrossel' },
  { v: 'reels', r: 'Reels (vídeo)' }, { v: 'capa_reels', r: 'Capa de Reels' }, { v: 'video', r: 'Vídeo' }, { v: 'comunicado', r: 'Comunicado / nota oficial' },
  { v: 'pesar', r: 'Nota de pesar' }, { v: 'campanha', r: 'Campanha publicitária' }, { v: 'livre', r: 'Criação livre' }, { v: 'semana', r: 'Semana de mídias' },
];
export const fmt = v => FORMATOS.find(f => f.v === v)?.r || v || '—';
export const PRIORIDADES = [{ v: 'baixa', r: 'Baixa', c: '#6f879b' }, { v: 'media', r: 'Média', c: '#2f7fd0' }, { v: 'alta', r: 'Alta', c: '#e0a43a' }, { v: 'urgente', r: 'Urgente', c: '#e2654f' }];
export const pri = v => PRIORIDADES.find(p => p.v === v) || PRIORIDADES[1];
export const CANAIS = [{ v: 'instagram', r: 'Instagram' }, { v: 'facebook', r: 'Facebook' }, { v: 'whatsapp', r: 'Status do WhatsApp' }, { v: 'site', r: 'Site' }, { v: 'outro', r: 'Outro' }];
export const canal = v => CANAIS.find(c => c.v === v)?.r || v;
// conteúdo sensível: sempre passa por revisão humana (nunca automático)
export const SENSIVEIS = ['pesar', 'comunicado'];

// Para onde cada estado pode ir (a equipe). Ajuste e volta para produção pedem observação.
const PODE = {
  solicitado: ['em_producao', 'cancelado'],
  em_producao: ['revisao_interna', 'cancelado'],
  revisao_interna: ['aguardando_cliente', 'em_producao', 'cancelado'],
  aguardando_cliente: ['aprovado', 'ajustes', 'cancelado'],
  ajustes: ['em_producao', 'revisao_interna', 'cancelado'],
  aprovado: ['agendado', 'publicado', 'ajustes'],
  agendado: ['publicado', 'aprovado'],
  publicado: [],
  cancelado: ['solicitado'],
};
export const podeIr = (de, para) => (PODE[de] || []).includes(para);
export const pedeObs = (de, para) => para === 'ajustes' || (de === 'revisao_interna' && para === 'em_producao') || para === 'cancelado';

// estado novo -> status das tabelas antigas (crm_noticias / crm_artes)
const PARA_ANTIGO = { solicitado: 'rascunho', em_producao: 'rascunho', revisao_interna: 'rascunho', aguardando_cliente: 'aguardando', ajustes: 'recusada', aprovado: 'aprovada', agendado: 'aprovada', publicado: 'postada', cancelado: 'recusada' };
// status antigo -> estados novos compatíveis (o primeiro é o usado quando a tela antiga mudou o status)
const DO_ANTIGO = { rascunho: ['em_producao', 'solicitado', 'revisao_interna', 'cancelado'], aguardando: ['aguardando_cliente'], aprovada: ['aprovado', 'agendado'], postada: ['publicado'], recusada: ['ajustes', 'cancelado'] };

const ORIGENS = {
  crm_noticias: { aba: 'noticias', titulo: r => r.titulo, formato: r => r.modelo_post ? 'post' : r.modelo === 'nota' ? 'comunicado' : 'noticia', tipo: r => r.origem === 'whatsapp' ? 'Pedido pelo WhatsApp' : r.modelo_post ? 'Post padrão' : 'Notícia' },
  crm_artes: { aba: 'pesar', titulo: r => r.nome, formato: () => 'pesar', tipo: r => r.origem === 'whatsapp' ? 'Pesar pelo WhatsApp' : 'Arte de pesar' },
  crm_midia_semanas: { aba: 'semana', titulo: r => 'Semana de ' + String(r.semana || '').split('-').reverse().slice(0, 2).join('/'), formato: () => 'semana', tipo: () => 'Semana de mídias' },
};
export const abaDe = t => ORIGENS[t]?.aba;

const quem = () => (MODO_TESTE ? (localStorage.getItem('teste-eu') || 'rodrigo@teste') : (window.__eu || ''));
const agora = () => new Date().toISOString();

// impressão digital do que o cliente aprova (arte + texto). Mudou = versão nova.
export function impressao(titulo, legenda, mini) {
  const s = `${titulo || ''}\u0001${legenda || ''}\u0001${mini || ''}`;
  let a = 5381, b = 52711;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 33) ^ c; }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36) + ':' + s.length;
}

// ---------- imagens das versões ----------
// No modo teste ficam no IndexedDB deste navegador (o localStorage é pequeno); no banco ficam na própria versão.
const idb = (() => {
  let db;
  const abre = () => db ||= new Promise((ok, falha) => { const r = indexedDB.open('cotidiana-midia', 1); r.onupgradeneeded = () => r.result.createObjectStore('imgs'); r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
  const tx = async (modo, fn) => { const d = await abre(); return new Promise((ok, falha) => { const t = d.transaction('imgs', modo); const r = fn(t.objectStore('imgs')); t.oncomplete = () => ok(r?.result); t.onerror = () => falha(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)) };
})();
async function guardaImg(chave, dataUrl) {
  if (!dataUrl) return null;
  if (!MODO_TESTE) return dataUrl;
  await idb.set('versao|' + chave, dataUrl); return 'idb:' + chave;
}
export async function imgVersao(v) {
  const m = v?.miniatura; if (!m) return null;
  return m.startsWith('idb:') ? (await idb.get('versao|' + m.slice(4)).catch(() => null)) : m;
}

// ---------- leitura ----------
// Junta as tabelas antigas com o cadastro novo. Erro de consulta é ERRO (nunca vira lista vazia).
export async function carregaTudo() {
  const [nots, artes, sems, conts] = await Promise.all([
    q(sb.from('crm_noticias').select('*').order('criado_em', { ascending: false }).limit(300)),
    q(sb.from('crm_artes').select('*').order('criado_em', { ascending: false }).limit(300)),
    q(sb.from('crm_midia_semanas').select('*').order('semana', { ascending: false }).limit(80)),
    q(sb.from(T_CONT).select('*').order('criado_em', { ascending: false }).limit(1000)),
  ]);
  const porOrigem = new Map(conts.filter(c => c.origem_id).map(c => [c.origem_tabela + '|' + c.origem_id, c]));
  const fontes = [...nots.map(r => ['crm_noticias', r]), ...artes.map(r => ['crm_artes', r]), ...sems.map(r => ['crm_midia_semanas', r])];
  for (const [t, r] of fontes) {
    const c = porOrigem.get(t + '|' + r.id);
    const novo = await sincroniza(t, r, c);
    if (novo && !c) conts.unshift(novo);
  }
  const recs = new Map(fontes.map(([t, r]) => [t + '|' + r.id, r]));
  return conts.map(c => ({ ...c, rec: c.origem_id ? recs.get(c.origem_tabela + '|' + c.origem_id) || null : null }))
    .filter(c => !c.origem_id || c.rec || c.estado === 'publicado'); // origem apagada: some (menos o que já foi publicado)
}

// Mantém um registro antigo e o cadastro novo em dia. Devolve o cadastro (criado ou atualizado).
export async function sincroniza(t, r, c) {
  const o = ORIGENS[t]; if (!o) return null;
  if (t === 'crm_midia_semanas') return sincronizaSemana(r, c);
  const fp = impressao(o.titulo(r), r.legenda, r.miniatura);
  if (!c) {
    const estado = DO_ANTIGO[r.status]?.[0] || 'em_producao';
    c = await cria({ origem_tabela: t, origem_id: r.id, marca_id: r.marca_id, marca_nome: r.marca_nome, titulo: o.titulo(r), formato: o.formato(r),
      estado, solicitante: r.whatsapp_nome || r.whatsapp_de || null, origem_tipo: o.tipo(r), criado_em: r.criado_em }, `Trazido de ${o.tipo(r)} (status antigo: ${r.status || '—'}).`);
    await novaVersao(c, { titulo: o.titulo(r), legenda: r.legenda, miniatura: r.miniatura, fp, aprovada: c.estado === 'aprovado' || c.estado === 'publicado' }, 'Versão inicial');
    return c;
  }
  const mud = {};
  if (c.titulo !== o.titulo(r)) mud.titulo = o.titulo(r);
  if (c.marca_nome !== r.marca_nome) { mud.marca_nome = r.marca_nome; mud.marca_id = r.marca_id; }
  // arte ou legenda mudou: nova versão; se já estava aprovada/agendada, precisa de nova aprovação
  if (c.impressao !== fp) {
    const nv = await novaVersao(c, { titulo: o.titulo(r), legenda: r.legenda, miniatura: r.miniatura, fp }, 'Alteração no estúdio');
    Object.assign(c, nv);
    if (['aprovado', 'agendado'].includes(c.estado)) {
      mud.estado = 'revisao_interna';
      await evento(c, 'estado', `Alterado depois de aprovado: V${c.versao_atual} precisa de nova aprovação. A V${c.versao_aprovada} aprovada continua guardada.`, c.estado, 'revisao_interna');
      if (r.status !== 'rascunho') await q(sb.from(t).update({ status: 'rascunho' }).eq('id', r.id)); r.status = 'rascunho';
    }
  }
  // a tela antiga mudou o status (ex.: "Enviar para aprovação" no editor)
  const est2 = mud.estado || c.estado;
  const comp = DO_ANTIGO[r.status];
  if (comp && !comp.includes(est2)) {
    mud.estado = comp[0];
    await evento(c, 'estado', 'Status mudado na tela ' + o.tipo(r) + (r.status === 'postada' ? ' (marcado como postado, sem link registrado)' : '') + '.', est2, comp[0]);
  }
  if (Object.keys(mud).length) Object.assign(c, await grava(c, mud));
  return c;
}

// Semana de mídias: um cadastro por semana; o estado acompanha as respostas do cliente em cada peça.
async function sincronizaSemana(r, c) {
  const ps = (r.dias || []).flatMap(d => Object.values(d.slots || {}));
  const conta = k => ps.filter(p => p.status === k).length;
  let estado = 'em_producao';
  if (r.status === 'enviado') estado = ps.length && conta('aprovado') === ps.length ? 'aprovado' : (conta('ajustes') || conta('recusado')) ? 'ajustes' : 'aguardando_cliente';
  else if (r.dias) estado = 'revisao_interna';
  const titulo = ORIGENS.crm_midia_semanas.titulo(r);
  const resumo = ps.length ? `${ps.length} peças · ${conta('aprovado')} aprovadas · ${conta('ajustes') + conta('recusado')} com ajuste` : 'Semana ainda não montada';
  if (!c) return cria({ origem_tabela: 'crm_midia_semanas', origem_id: r.id, marca_id: r.marca_id, marca_nome: r.marca_nome, titulo, formato: 'semana', estado, prazo: r.semana, briefing: resumo, origem_tipo: 'Semana de mídias', criado_em: r.criado_em }, 'Trazido da Semana de mídias.');
  if (c.estado === 'cancelado' || c.estado === 'publicado' || c.estado === 'agendado') return c;
  const mud = {};
  if (c.estado !== estado) { mud.estado = estado; await evento(c, 'estado', 'Atualizado pela Semana de mídias: ' + resumo + '.', c.estado, estado); }
  if (c.briefing !== resumo) mud.briefing = resumo;
  if (Object.keys(mud).length) Object.assign(c, await grava(c, mud));
  return c;
}

// ---------- escrita ----------
async function proximoCodigo() {
  const l = await q(sb.from(T_CONT).select('codigo').order('codigo', { ascending: false }).limit(1));
  const n = l.length ? parseInt(String(l[0].codigo).replace(/\D/g, ''), 10) || 0 : 0;
  return 'MD-' + String(n + 1).padStart(4, '0');
}
export async function cria(dados, nota) {
  const reg = { prioridade: 'media', canais: [], anexos: [], versao_atual: 0, versao_aprovada: null, rev: 1, responsavel: quem(), ...dados };
  if (MODO_TESTE) reg.codigo = await proximoCodigo(); // no banco o código vem da sequência (migração 009)
  const [c] = await q(sb.from(T_CONT).insert(reg).select());
  await evento(c, 'criado', nota || 'Demanda registrada.', null, c.estado);
  return c;
}
// Grava com trava de concorrência: se outra pessoa salvou antes, avisa em vez de sobrescrever.
export async function grava(c, mud) {
  const rev = c.rev || 1;
  const l = await q(sb.from(T_CONT).update({ ...mud, rev: rev + 1 }).eq('id', c.id).eq('rev', rev).select());
  if (!l.length) throw new Error('Outra pessoa alterou este conteúdo agora há pouco. Recarregue a tela e tente de novo.');
  return l[0];
}
export async function evento(c, tipo, texto, de = null, para = null, extra = {}) {
  await q(sb.from(T_EV).insert({ conteudo_id: c.id, tipo, texto, de, para, autor: quem(), ...extra }));
}
export async function novaVersao(c, { titulo, legenda, miniatura, fp, aprovada = false }, nota) {
  const numero = (c.versao_atual || 0) + 1;
  const img = await guardaImg(c.id + '|' + numero, miniatura);
  await q(sb.from(T_VER).insert({ conteudo_id: c.id, numero, titulo, legenda, miniatura: img, impressao: fp || impressao(titulo, legenda, miniatura), nota, aprovada, autor: quem() }));
  const mud = { versao_atual: numero, impressao: fp || impressao(titulo, legenda, miniatura) };
  if (aprovada) mud.versao_aprovada = numero;
  const g = await grava(c, mud); Object.assign(c, g);
  await evento(c, 'versao', `V${numero} criada` + (nota ? ': ' + nota : '') + '.');
  return g;
}
export const versoes = c => q(sb.from(T_VER).select('*').eq('conteudo_id', c.id).order('numero', { ascending: false }));
export const eventos = c => q(sb.from(T_EV).select('*').eq('conteudo_id', c.id).order('criado_em', { ascending: false }).limit(200));
export const publicacoes = c => q(sb.from(T_PUB).select('*').eq('conteudo_id', c.id).order('publicado_em', { ascending: false }));
export const todasPublicacoes = () => q(sb.from(T_PUB).select('*').order('publicado_em', { ascending: false }).limit(500));

// Muda o estado (valida a regra, exige observação quando precisa e atualiza a tabela antiga).
export async function mudaEstado(c, para, obs = '', extra = {}) {
  if (!podeIr(c.estado, para)) throw new Error(`Não dá para passar de "${est(c.estado).r}" para "${est(para).r}".`);
  if (pedeObs(c.estado, para) && !String(obs).trim()) throw new Error('Escreva uma observação explicando o motivo.');
  if (c.origem_tabela === 'crm_midia_semanas' && !['cancelado', 'agendado', 'publicado', 'aprovado', 'solicitado'].includes(para)) throw new Error('As peças da Semana são aprovadas pelo cliente na tela da Semana de mídias.');
  if (para === 'aprovado' && !c.versao_atual) throw new Error('Ainda não há arte ou legenda para aprovar. Envie uma versão primeiro.');
  if (para === 'agendado' && (!extra.data_prevista || !(extra.canais || c.canais || []).length)) throw new Error('Para agendar, informe data, horário e pelo menos um canal.');
  const mud = { estado: para, ...extra };
  if (para === 'aprovado' && c.origem_tabela !== 'crm_midia_semanas') {
    mud.versao_aprovada = c.versao_atual;
    await q(sb.from(T_VER).update({ aprovada: true, aprovada_em: agora(), aprovada_por: quem() }).eq('conteudo_id', c.id).eq('numero', c.versao_atual));
  }
  const g = await grava(c, mud);
  const ant = c.estado; Object.assign(c, g);
  const tipo = para === 'aprovado' ? 'aprovacao' : para === 'ajustes' ? 'ajuste' : 'estado';
  await evento(c, tipo, (para === 'aprovado' ? `V${c.versao_atual} aprovada.` : `${est(ant).r} → ${est(para).r}.`) + (obs ? ' ' + obs : ''), ant, para, { versao: c.versao_atual || null });
  if (c.rec && c.origem_tabela !== 'crm_midia_semanas' && PARA_ANTIGO[para] !== c.rec.status) {
    await q(sb.from(c.origem_tabela).update({ status: PARA_ANTIGO[para] }).eq('id', c.origem_id)); c.rec.status = PARA_ANTIGO[para];
  }
  return c;
}

// Aprovação em lote: só de UM cliente por vez e só o que está aguardando o cliente.
export function confereLote(lista, para = 'aprovado') {
  if (!lista.length) return 'Selecione pelo menos um conteúdo.';
  const clientes = [...new Set(lista.map(c => c.marca_nome || 'Sem cliente'))];
  if (clientes.length > 1) return `A seleção mistura clientes (${clientes.join(', ')}). Por segurança, aprove um cliente por vez.`;
  const fora = lista.filter(c => !podeIr(c.estado, para));
  if (fora.length) return `${fora.map(c => c.codigo).join(', ')} não ${fora.length > 1 ? 'estão' : 'está'} em uma etapa que permite "${est(para).r}".`;
  if (para === 'aprovado') { const sem = lista.filter(c => !c.versao_atual); if (sem.length) return `${sem.map(c => c.codigo).join(', ')} ainda não tem arte para aprovar.`; }
  return null;
}

// Legenda editada no painel: grava na origem (se houver) e vira versão nova
export async function editaLegenda(c, legenda) {
  if (c.rec && c.origem_tabela !== 'crm_midia_semanas') { await q(sb.from(c.origem_tabela).update({ legenda }).eq('id', c.origem_id)); c.rec.legenda = legenda; }
  const vs = await versoes(c); const v = vs[0];
  const mini = c.rec?.miniatura ?? await imgVersao(v);
  await registraVersao(c, { titulo: c.titulo, legenda, miniatura: mini }, 'Legenda editada');
}
// Arte pronta enviada (imagem feita fora do estúdio, capa, vídeo exportado...)
export async function enviaArte(c, miniatura, legenda, nota = 'Arte enviada') {
  await registraVersao(c, { titulo: c.titulo, legenda, miniatura }, nota);
}
async function registraVersao(c, d, nota) {
  const fp = impressao(d.titulo, d.legenda, d.miniatura);
  if (fp === c.impressao) return;
  await novaVersao(c, { ...d, fp }, nota);
  if (['aprovado', 'agendado'].includes(c.estado)) {
    const ant = c.estado; Object.assign(c, await grava(c, { estado: 'revisao_interna' }));
    await evento(c, 'estado', `Alterado depois de aprovado: V${c.versao_atual} precisa de nova aprovação. A V${c.versao_aprovada} aprovada continua guardada.`, ant, 'revisao_interna');
    if (c.rec && c.origem_tabela !== 'crm_midia_semanas') await q(sb.from(c.origem_tabela).update({ status: 'rascunho' }).eq('id', c.origem_id));
  } else if (c.estado === 'solicitado') {
    Object.assign(c, await grava(c, { estado: 'em_producao' })); await evento(c, 'estado', 'Primeira versão enviada.', 'solicitado', 'em_producao');
  }
}

// Registro de publicação (manual ou, no futuro, confirmado pela integração oficial). Bloqueia duplicadas.
export async function registraPublicacao(c, { canal: cn, link, id_externo, publicado_em }) {
  if (!['aprovado', 'agendado'].includes(c.estado) && c.estado !== 'publicado') throw new Error('Só conteúdo aprovado pode ser publicado.');
  if (c.versao_aprovada && c.versao_aprovada !== c.versao_atual) throw new Error(`A versão atual (V${c.versao_atual}) não foi aprovada. Aprove de novo antes de publicar.`);
  link = String(link || '').trim(); id_externo = String(id_externo || '').trim();
  if (!cn) throw new Error('Escolha o canal.');
  if (!link && !id_externo) throw new Error('Informe o link ou a identificação da publicação (é a prova de que foi ao ar).');
  if (link && !/^https:\/\//i.test(link)) throw new Error('O link precisa começar com https://');
  const todas = await todasPublicacoes();
  if (todas.some(p => p.conteudo_id === c.id && p.canal === cn)) throw new Error(`${c.codigo} já tem publicação registrada em ${canal(cn)}.`);
  const dup = todas.find(p => (link && p.link === link) || (id_externo && p.canal === cn && p.id_externo === id_externo));
  if (dup) throw new Error('Este link ou identificação já foi registrado em outro conteúdo.');
  const pub = { conteudo_id: c.id, marca_nome: c.marca_nome, canal: cn, link: link || null, id_externo: id_externo || null, publicado_em: publicado_em || agora(), forma: 'manual', versao: c.versao_atual, registrado_por: quem() };
  await q(sb.from(T_PUB).insert(pub));
  await evento(c, 'publicacao', `Publicação registrada em ${canal(cn)}` + (link ? ': ' + link : ' (id ' + id_externo + ')') + '.');
  if (c.estado !== 'publicado') await mudaEstado(c, 'publicado');
  return pub;
}

// Diferença simples entre dois textos (palavra a palavra) para comparar versões
export function diferenca(a = '', b = '') {
  const x = String(a).split(/(\s+)/), y = String(b).split(/(\s+)/);
  if (x.length * y.length > 400000) return [{ t: 'igual', s: b }];
  const L = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  const poe = (t, s) => { const u = out[out.length - 1]; if (u && u.t === t) u.s += s; else out.push({ t, s }); };
  while (i < x.length && j < y.length) { if (x[i] === y[j]) { poe('igual', x[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) poe('saiu', x[i++]); else poe('entrou', y[j++]); }
  while (i < x.length) poe('saiu', x[i++]); while (j < y.length) poe('entrou', y[j++]);
  return out;
}

// Atrasado: passou do prazo e ainda não foi aprovado/publicado/cancelado
export function atrasado(c, hoje = new Date().toLocaleDateString('sv-SE')) {
  return !!c.prazo && c.prazo < hoje && ATIVOS.includes(c.estado);
}
export function falhaAgenda(c) {
  return c.estado === 'agendado' && c.data_prevista && new Date(c.data_prevista).getTime() < Date.now() - 2 * 36e5;
}

// Chamado pelos editores (notícias, pesar) depois de salvar: liga a demanda aberta e cria a versão na hora.
export async function aposSalvar(t, rec) {
  try {
    const dem = sessionStorage.getItem('midia-demanda');
    let c = (await q(sb.from(T_CONT).select('*').eq('origem_tabela', t).eq('origem_id', rec.id).limit(1)))[0];
    if (!c && dem) {
      c = (await q(sb.from(T_CONT).select('*').eq('id', dem).limit(1)))[0];
      if (c && !c.origem_id) { Object.assign(c, await grava(c, { origem_tabela: t, origem_id: rec.id, origem_tipo: ORIGENS[t].tipo(rec) })); await evento(c, 'versao', 'Arte criada no estúdio e ligada a esta demanda.'); }
      else c = null;
      sessionStorage.removeItem('midia-demanda');
    }
    await sincroniza(t, rec, c || undefined);
  } catch (e) { console.error(e); throw new Error('Salvo no editor, mas o fluxo de aprovação não foi atualizado: ' + e.message); }
}
