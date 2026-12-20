// Semana de mídias: a Cotidiana monta a semana do cliente (segunda a sábado), com story e reels por dia,
// 3 opções de horário e estilo em cada um, e manda para a tela de aprovação da plataforma do cliente
// (ex.: ASPRA-MS > Aprovação de mídia). Mostra datas comemorativas, lembretes e cobra quem aprova.
import { sb, q } from '../supa.js';
import { h, limpa, toast, confirma, copia, waLink, modal, dataBR, carregando, erroEm } from '../ui.js';
import { carregaFontes } from '../fontes-arte.js';
import { carregaMarcas, eAspra } from '../noticias/marcas.js';
import { DIAS, TIPOS, ESTILOS, montaSemana, lembretes, datasEntre, eSeguranca } from '../midia/calendario.js';
import { desenhaOpcao, jpeg, miniatura, ajustaEnviada } from '../midia/semana-arte.js';
import { VERSAO, PADRAO_ASPRA, origemDe, enviaPacote, pedeRetorno, baixaPacote } from '../midia/ponte.js';

const T = 'crm_midia_semanas';
const ST = { aguardando: ['Aguardando', '#e0a43a'], aprovado: ['Aprovado', '#0fc0ac'], ajustes: ['Pediu ajustes', '#f08a3c'], recusado: ['Recusado', '#e2654f'] };
const iso = d => d.toLocaleDateString('sv-SE');
const dia = s => new Date(s + 'T12:00:00');
function segundaDe(d) { const x = new Date(d); x.setHours(12, 0, 0, 0); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return x; }
const proximaSegunda = () => { const s = segundaDe(new Date()); s.setDate(s.getDate() + 7); return s; };
const ddmm = s => dia(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const carregaImg = src => new Promise((ok, falha) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; });

// ---------- imagens enviadas pela equipe (ficam neste navegador, no IndexedDB) ----------
const idb = (() => {
  let db;
  const abre = () => db ||= new Promise((ok, falha) => { const r = indexedDB.open('cotidiana-midia', 1); r.onupgradeneeded = () => r.result.createObjectStore('imgs'); r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
  const tx = async (modo, fn) => { const d = await abre(); return new Promise((ok, falha) => { const t = d.transaction('imgs', modo); const r = fn(t.objectStore('imgs')); t.oncomplete = () => ok(r?.result); t.onerror = () => falha(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)) };
})();

export async function render(el) {
  carregaFontes();
  let marcas = [], sem = null, logo = null;
  const minis = new Map(); // chave da opção -> miniatura
  const selMarca = h('select', { 'aria-label': 'Cliente', onchange: () => { sessionStorage.setItem('midia-marca', selMarca.value); abre(); } });
  const inSemana = h('input', { type: 'date', 'aria-label': 'Semana (segunda-feira)', value: iso(proximaSegunda()), onchange: () => { inSemana.value = iso(segundaDe(dia(inSemana.value || iso(new Date())))); abre(); } });
  const topo = h('div', { class: 'sm-topo' });
  const avisos = h('div', { class: 'sm-avisos' });
  const grade = h('div', { class: 'sm-grade' });
  el.append(
    h('p', { class: 'dica ps-intro' }, 'Monte a semana de stories e reels do cliente (segunda a sábado). Cada peça vai com 3 opções de horário e estilo, e quem aprova escolhe uma na plataforma do cliente. Datas comemorativas entram sozinhas no dia certo.'),
    h('div', { class: 'cartao sm-filtros' },
      h('label', {}, 'Cliente', selMarca), h('label', {}, 'Semana (segunda)', inSemana),
      h('div', { class: 'sm-nav' },
        h('button', { class: 'btn sec mini', type: 'button', 'aria-label': 'Semana anterior', onclick: () => anda(-7) }, '‹'),
        h('button', { class: 'btn sec mini', type: 'button', 'aria-label': 'Próxima semana', onclick: () => anda(7) }, '›'))),
    topo, avisos, grade);

  function anda(n) { const d = dia(inSemana.value); d.setDate(d.getDate() + n); inSemana.value = iso(d); abre(); }
  const marca = () => marcas.find(m => m.id === selMarca.value) || marcas[0] || {};

  // ---------- carregar / salvar ----------
  async function abre() {
    carregando(grade); limpa(topo); limpa(avisos);
    const mc = marca();
    logo = mc.logo ? await carregaImg(mc.logo).catch(() => null) : null;
    try {
      const r = await q(sb.from(T).select('*').eq('marca_id', mc.id).eq('semana', inSemana.value).limit(1));
      sem = r[0] || null;
      if (!sem) {
        const ant = await q(sb.from(T).select('destino,aprovador_nome,aprovador_whatsapp').eq('marca_id', mc.id).order('semana', { ascending: false }).limit(1)).catch(() => []);
        sem = { novo: true, marca_id: mc.id, marca_nome: mc.nome, semana: inSemana.value, status: 'rascunho',
          destino: ant[0]?.destino || (eAspra(mc) ? PADRAO_ASPRA : ''), aprovador_nome: ant[0]?.aprovador_nome || '', aprovador_whatsapp: ant[0]?.aprovador_whatsapp || '', dias: null };
      }
      pinta();
    } catch (e) { erroEm(grade, e); }
  }
  async function salva(campos = {}) {
    Object.assign(sem, campos);
    const { novo, id, criado_em, atualizado_em, criado_por, ...dados } = sem;
    try {
      if (novo || !id) { const [r] = await q(sb.from(T).insert(dados).select()); Object.assign(sem, r); delete sem.novo; }
      else await q(sb.from(T).update(dados).eq('id', id));
    } catch (e) { toast('Não consegui salvar: ' + e.message, 'erro'); throw e; }
  }

  // ---------- tela ----------
  function pinta() {
    const mc = marca();
    pintaTopo(mc);
    pintaAvisos(mc);
    if (!sem.dias) {
      const fim = dia(sem.semana); fim.setDate(fim.getDate() + 6);
      const datas = datasEntre(mc, dia(sem.semana), fim);
      limpa(grade).append(h('div', { class: 'cartao sm-vazio' },
        h('h3', {}, `Semana de ${ddmm(sem.semana)} a ${ddmm(iso(new Date(dia(sem.semana).getTime() + 5 * 864e5)))}`),
        h('p', { class: 'dica' }, `Gera 6 dias × story e reels × 3 opções = 36 artes no padrão de ${mc.nome || 'cliente'}, com legendas e roteiros. ` + (eSeguranca(mc) ? 'Inclui as datas da PM-MS e do Corpo de Bombeiros Militar de MS.' : '')),
        datas.length ? h('p', { class: 'sm-com' }, 'Nesta semana: ' + datas.map(d => `${d.nome} (${ddmm(d.data)})`).join(' · ')) : null,
        h('button', { class: 'btn pri', type: 'button', onclick: gera }, 'Montar a semana')));
      return;
    }
    limpa(grade).append(...sem.dias.map((d, i) => cartaoDia(d, i)));
    desenhaMinis();
  }
  async function gera() {
    sem.dias = montaSemana(marca(), dia(sem.semana));
    await salva({ status: 'rascunho' }); pinta();
  }

  function pintaTopo(mc) {
    const destino = h('input', { type: 'url', placeholder: 'https://plataforma-do-cliente/#/painel/aprovacoes', value: sem.destino || '', onchange: () => salva({ destino: destino.value.trim() }) });
    const apNome = h('input', { type: 'text', placeholder: 'Ex.: Presidente', value: sem.aprovador_nome || '', onchange: () => salva({ aprovador_nome: apNome.value.trim() }) });
    const apTel = h('input', { type: 'tel', placeholder: '(67) 9…', value: sem.aprovador_whatsapp || '', onchange: () => salva({ aprovador_whatsapp: apTel.value.trim() }) });
    const est = sem.status === 'enviado' ? `Enviado em ${dataBR(sem.enviado_em)}` + (sem.retorno_em ? ` · retorno de ${dataBR(sem.retorno_em)}` : '') : sem.dias ? 'Rascunho: ainda não enviado' : '';
    limpa(topo).append(h('details', { class: 'cartao sm-config', open: !sem.destino || null },
      h('summary', {}, 'Para onde vai a aprovação', sem.destino ? h('small', {}, ' · ' + (origemDe(sem.destino) || 'endereço inválido').replace('https://', '')) : null),
      h('div', { class: 'grade-form' },
        h('label', {}, 'Tela de aprovação na plataforma do cliente', destino),
        h('label', {}, 'Quem aprova (nome ou cargo)', apNome),
        h('label', {}, 'WhatsApp de quem aprova (para cobrar)', apTel)),
      h('p', { class: 'dica' }, 'A plataforma abre numa janela; faça login lá com um acesso de Comunicação (ou administrador) e confirme o recebimento. Nenhuma senha fica guardada aqui. Sem plataforma própria? Use "Baixar pacote" ou mande pelo WhatsApp.')),
      sem.dias ? h('div', { class: 'sm-acoes' },
        h('span', { class: 'sm-est' }, est),
        h('span', { class: 'esp' }),
        h('button', { class: 'btn sec', type: 'button', onclick: async () => { if (await confirma('Montar de novo apaga as mudanças desta semana. Continuar?')) gera(); } }, 'Refazer semana'),
        h('button', { class: 'btn sec', type: 'button', onclick: e => baixar(e.currentTarget) }, 'Baixar pacote'),
        sem.pacote_id ? h('button', { class: 'btn sec', type: 'button', onclick: e => retorno(e.currentTarget) }, 'Buscar aprovações') : null,
        h('button', { class: 'btn pri', type: 'button', onclick: e => enviar(e.currentTarget) }, sem.pacote_id ? 'Reenviar pendentes' : 'Enviar para aprovação')) : null);
  }

  // avisos: datas comemorativas, lembretes e cobrança de quem aprova
  function pintaAvisos(mc) {
    limpa(avisos);
    const segunda = dia(sem.semana);
    const lem = lembretes(mc, segunda);
    const pend = pendentes();
    const hoje = iso(new Date()), amanha = iso(new Date(Date.now() + 864e5));
    const urgentes = sem.status === 'enviado' ? pend.filter(p => p.data <= amanha) : [];
    if (urgentes.length) {
      const txt = msgCobranca(urgentes, mc);
      const link = waLink(sem.aprovador_whatsapp, txt);
      avisos.append(h('div', { class: 'sm-alerta' },
        h('strong', {}, `${urgentes.length} peça${urgentes.length > 1 ? 's' : ''} sem aprovação para ${urgentes.some(p => p.data <= hoje) ? 'hoje' : 'amanhã'}`),
        h('span', {}, `${sem.aprovador_nome || 'Quem aprova'} ainda não liberou. Sem aprovação a publicidade não sai no horário.`),
        link ? h('a', { class: 'btn mini wa', href: link, target: '_blank', rel: 'noopener' }, 'Cobrar no WhatsApp') : h('button', { class: 'btn mini sec', type: 'button', onclick: () => copia(txt, 'Mensagem copiada.') }, 'Copiar cobrança')));
    } else if (sem.status === 'enviado' && pend.length) {
      const txt = msgCobranca(pend, mc), link = waLink(sem.aprovador_whatsapp, txt);
      avisos.append(h('div', { class: 'sm-info' }, h('span', {}, `${pend.length} peça${pend.length > 1 ? 's' : ''} esperando aprovação.`),
        link ? h('a', { class: 'btn mini wa', href: link, target: '_blank', rel: 'noopener' }, 'Lembrar quem aprova') : null));
    }
    if (lem.length) avisos.append(h('div', { class: 'sm-lembretes' }, h('strong', {}, 'Próximas datas'),
      ...lem.slice(0, 8).map(l => h('span', { class: 'tag', style: { '--c': l.faltam <= 14 ? '#e0a43a' : '#6f879b' } }, `${ddmm(l.data)} · ${l.nome}`))));
  }
  function pendentes() {
    const out = [];
    for (const d of sem.dias || []) for (const t of TIPOS) { const s = d.slots[t.v]; if (s.status !== 'aprovado') out.push({ data: d.data, dia: d.dia, tipo: t.r, status: s.status }); }
    return out;
  }
  function msgCobranca(lista, mc) {
    const linhas = lista.slice(0, 12).map(p => `• ${p.dia} ${ddmm(p.data)} – ${p.tipo}${p.status === 'ajustes' ? ' (ajuste pedido)' : ''}`);
    return `Olá${sem.aprovador_nome ? ', ' + sem.aprovador_nome : ''}! Aqui é a Cotidiana Soluções. As mídias da semana de ${ddmm(sem.semana)} da ${mc.sigla || mc.nome} estão esperando aprovação:\n\n${linhas.join('\n')}\n\nCada uma tem 3 opções de horário e estilo. É só escolher e aprovar na tela de Aprovação de mídia${sem.destino ? ': ' + sem.destino : ''}.\n\nObrigado!`;
  }

  // ---------- cartões ----------
  const chave = (i, t, k) => `${sem.id || 'novo'}|${i}|${t}|${k}`;
  function cartaoDia(d, i) {
    return h('section', { class: 'cartao sm-dia' + (d.comemorativa ? ' com' : '') },
      h('header', {}, h('div', {}, h('h3', {}, `${d.dia} ${ddmm(d.data)}`), h('small', {}, d.tema)),
        d.comemorativa ? h('span', { class: 'tag', style: { '--c': '#e0a43a' } }, 'Data comemorativa') : null),
      ...TIPOS.map(t => {
        const s = d.slots[t.v], st = ST[s.status];
        return h('div', { class: 'sm-slot' },
          h('div', { class: 'sm-slot-topo' }, h('strong', {}, t.r),
            st ? h('span', { class: 'tag', style: { '--c': st[1] } }, st[0] + (s.status === 'aprovado' && s.escolhida != null ? ` · opção ${s.escolhida + 1}` : '')) : null),
          s.obs ? h('p', { class: 'sm-obs' }, '“' + s.obs + '”') : null,
          h('div', { class: 'sm-ops' }, s.opcoes.map((o, k) => h('button', { type: 'button', class: 'sm-op' + (s.escolhida === k ? ' esc' : ''), 'data-k': chave(i, t.v, k), onclick: () => edita(i, t.v, k), 'aria-label': `${t.r} de ${d.dia}, opção ${k + 1}` },
            h('img', { alt: '', width: 108, height: 192 }),
            h('span', {}, h('b', {}, `${k + 1} · ${o.horario}`), h('small', {}, (ESTILOS.find(e => e.v === o.estilo)?.r || '').split(' (')[0]))))));
      }));
  }
  const assinatura = (o, t) => JSON.stringify([o, t, marca().id, !!logo]);
  async function arteDe(i, t, k) {
    const o = sem.dias[i].slots[t].opcoes[k];
    if (o.propria) { const img = await idb.get(chave(i, t, k)).catch(() => null); if (img) return { url: img, propria: true }; }
    const c = desenhaOpcao(document.createElement('canvas'), { opcao: o, tipo: t, marca: marca(), logo });
    return { canvas: c };
  }
  async function desenhaMinis() {
    await carregaFontes();
    for (const [i, d] of sem.dias.entries()) for (const t of TIPOS) for (const k of [0, 1, 2]) {
      const img = grade.querySelector(`[data-k="${CSS.escape(chave(i, t.v, k))}"] img`); if (!img) continue;
      const o = d.slots[t.v].opcoes[k], a = assinatura(o, t.v) + (o.propria ? chave(i, t.v, k) : '');
      if (!minis.has(a)) {
        const r = await arteDe(i, t.v, k);
        minis.set(a, r.canvas ? miniatura(r.canvas) : r.url);
        await new Promise(ok => setTimeout(ok, 0));
      }
      img.src = minis.get(a);
    }
  }

  // ---------- editar uma opção ----------
  async function edita(i, t, k) {
    const d = sem.dias[i], s = d.slots[t], o = { ...s.opcoes[k] };
    const tipoR = TIPOS.find(x => x.v === t).r;
    const cv = h('canvas', { class: 'ps-canvas', width: 1080, height: 1920 });
    const prev = h('div', { class: 'ps-moldura story' }, cv);
    const campo = (rot, nome, tipo = 'text', extra = {}) => { const inp = tipo === 'area' ? h('textarea', { rows: extra.rows || 3, name: nome }, o[nome] || '') : h('input', { type: tipo, name: nome, value: o[nome] || '', ...extra }); inp.addEventListener('input', () => { o[nome] = inp.value; redesenha(); }); return h('label', {}, rot, inp); };
    const selEst = h('select', { name: 'estilo', onchange: () => { o.estilo = selEst.value; redesenha(); } }, ESTILOS.map(e => h('option', { value: e.v, selected: e.v === o.estilo || null }, e.r)));
    const aviso = h('p', { class: 'ps-aviso' });
    const arquivo = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => {
      const f = arquivo.files[0]; if (!f) return;
      try { const url = await ajustaEnviada(f); await idb.set(chave(i, t, k), url); o.propria = true; redesenha(); toast('Arte própria aplicada nesta opção.'); }
      catch (e) { toast(e.message, 'erro'); }
    } });
    let timer;
    function redesenha() { clearTimeout(timer); timer = setTimeout(async () => {
      await carregaFontes();
      if (o.propria) { const url = await idb.get(chave(i, t, k)).catch(() => null); if (url) { const im = await carregaImg(url); cv.getContext('2d').drawImage(im, 0, 0, 1080, 1920); aviso.textContent = 'Usando a arte enviada pela equipe. Os campos de texto valem só para a legenda.'; aviso.className = 'ps-aviso alerta'; return; } }
      desenhaOpcao(cv, { opcao: o, tipo: t, marca: marca(), logo }); aviso.textContent = ''; aviso.className = 'ps-aviso';
    }, 120); }
    const form = h('form', { class: 'ps-form', onsubmit: async e => {
      e.preventDefault(); s.opcoes[k] = o; await salva(); jan.fecha(); pinta();
    } },
      h('div', { class: 'grade-form' }, h('label', {}, 'Estilo', selEst), campo('Horário', 'horario', 'time')),
      campo('Chamada (texto pequeno)', 'chapeu'), campo('Título', 'titulo'),
      campo('Destaque grande (estilo Destaque)', 'destaque'), campo('Botão', 'botao'),
      campo(t === 'story' ? 'Texto do story' : 'Roteiro do reels', 'texto', 'area', { rows: t === 'story' ? 2 : 5 }),
      campo('Legenda', 'legenda', 'area', { rows: 4 }),
      h('div', { class: 'linha-btns' },
        h('button', { class: 'btn sec mini', type: 'button', onclick: () => arquivo.click() }, o.propria ? 'Trocar arte própria' : 'Usar arte própria'),
        h('button', { class: 'btn sec mini', type: 'button', onclick: async () => { await idb.del(chave(i, t, k)).catch(() => null); o.propria = false; redesenha(); } }, 'Voltar à arte automática'),
        arquivo),
      aviso,
      h('div', { class: 'linha-btns' }, h('span', { class: 'esp' }),
        h('button', { class: 'btn sec', type: 'button', onclick: () => jan.fecha() }, 'Cancelar'),
        h('button', { class: 'btn pri', type: 'submit' }, 'Salvar opção')));
    const jan = modal(`${d.dia} ${ddmm(d.data)} · ${tipoR} · opção ${k + 1}`, h('div', { class: 'ps-grade sm-editor' }, h('div', { class: 'ps-col' }, form), h('div', { class: 'ps-fixo' }, prev)), { largo: true });
    redesenha();
  }

  // ---------- pacote ----------
  async function montaPacote(soPendentes, btn) {
    await carregaFontes();
    const mc = marca(), itens = [];
    const lista = [];
    for (const [i, d] of sem.dias.entries()) for (const t of TIPOS) { const s = d.slots[t.v]; if (!soPendentes || !s.status || s.status === 'ajustes' || s.status === 'recusado') lista.push([i, d, t, s]); }
    let n = 0;
    for (const [i, d, t, s] of lista) {
      const opcoes = [];
      for (const k of [0, 1, 2]) {
        if (btn) btn.textContent = `Preparando ${++n}/${lista.length * 3}…`;
        const r = await arteDe(i, t.v, k), o = s.opcoes[k];
        opcoes.push({ imagem: r.canvas ? jpeg(r.canvas) : r.url, horario: o.horario, estilo: ESTILOS.find(e => e.v === o.estilo)?.r || o.estilo, titulo: o.titulo, texto: o.texto, legenda: o.legenda });
        await new Promise(ok => setTimeout(ok, 0));
      }
      itens.push({ ref: `${sem.semana}|${d.data}|${t.v}`, tipo: t.r, data: d.data, dia: d.dia, tema: d.tema, comemorativa: d.comemorativa || null, titulo: `${d.dia} ${ddmm(d.data)} · ${t.r} · ${d.tema}`, opcoes });
    }
    const id = `${sem.id || 'x'}-${Date.now().toString(36)}`;
    return { versao: VERSAO, tipo: 'cotidiana-midia-pacote', id, origem: 'Cotidiana Soluções', cliente: mc.sigla || mc.nome, semana: sem.semana, gerado_em: new Date().toISOString(),
      lembretes: lembretes(mc, dia(sem.semana)).slice(0, 10).map(({ data, nome }) => ({ data, nome })), itens };
  }
  async function ocupado(btn, fn) {
    const txt = btn.textContent; btn.disabled = true;
    try { await fn(); } catch (e) { toast(e.message, 'erro'); } finally { btn.disabled = false; btn.textContent = txt; }
  }
  function enviar(btn) {
    if (!origemDe(sem.destino || '')) { toast('Informe o endereço da tela de aprovação do cliente.', 'erro'); topo.querySelector('details').open = true; return; }
    return ocupado(btn, async () => {
      const soPend = !!sem.pacote_id;
      const pacote = await montaPacote(soPend, btn);
      if (!pacote.itens.length) return toast('Nada para reenviar: o que falta já está esperando aprovação.');
      btn.textContent = 'Aguardando a plataforma… (faça login na janela)';
      try {
        const r = await enviaPacote(sem.destino, pacote);
        for (const it of pacote.itens) { const [, data, t] = it.ref.split('|'); const s = sem.dias.find(d => d.data === data).slots[t]; s.status = 'aguardando'; s.escolhida = null; s.obs = ''; }
        await salva({ status: 'enviado', pacote_id: pacote.id, enviado_em: new Date().toISOString(), pacotes: [...(sem.pacotes || []), pacote.id] });
        toast(`${r.itens || pacote.itens.length} peças entregues para aprovação.`); pinta();
      } catch (e) { if (e.popup) baixaPacote(pacote); throw e; }
    });
  }
  function baixar(btn) { return ocupado(btn, async () => { baixaPacote(await montaPacote(false, btn)); toast('Pacote baixado. Na plataforma do cliente: Aprovação de mídia > Importar pacote.'); }); }
  function retorno(btn) {
    if (!origemDe(sem.destino || '')) return toast('Informe o endereço da tela de aprovação do cliente.', 'erro');
    return ocupado(btn, async () => {
      btn.textContent = 'Aguardando a plataforma…';
      const ids = sem.pacotes?.length ? sem.pacotes : [sem.pacote_id];
      let mudou = 0;
      // o pacote mais recente vale mais: aplica do mais antigo para o mais novo
      for (const id of ids.slice(-3)) {
        const r = await pedeRetorno(sem.destino, id);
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
