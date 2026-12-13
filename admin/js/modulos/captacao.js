// Robô de captação: encontra estabelecimentos por segmento e cidade em dados públicos abertos (OpenStreetMap),
// dá nota de potencial e deixa contatar, importar ou descartar cada lead.
import { sb, q, limpaCacheClientes } from '../supa.js';
import { h, limpa, toast, erroEm, waLink, copia, modal } from '../ui.js';
import { UFS } from '../crud.js';
import { SEGMENTOS, scoreCaptacao, corScore } from '../score.js';
import { carregaLeaflet } from './mapa.js';

const SUGESTOES = [['saude', 'Campo Grande', 'MS'], ['imobiliaria', 'Campo Grande', 'MS'], ['estetica', 'Dourados', 'MS'], ['academia', 'Campo Grande', 'MS']];
const MSG_PADRAO = 'Olá! Tudo bem? Sou {meu_nome}, da Cotidiana Soluções, aqui de {cidade}. Vi a {empresa} e acredito que um site ou sistema sob medida pode ajudar no dia a dia de vocês. Posso te mostrar em 10 minutos alguns projetos que fizemos?';

export async function render(el, ctx) {
  const estado = { busca: '', min: 0, soTel: false, soSemSite: false, ordem: 'score', ver: 'novos', segmento: '', cidade: '', sel: new Set() };

  // ---------- formulário de busca ----------
  const escolhidos = new Set([sessionStorage.getItem('capSeg') || 'saude']);
  const chips = h('div', { class: 'seg-chips', role: 'group', 'aria-label': 'Segmentos' });
  const desenhaChips = () => limpa(chips).append(...SEGMENTOS.map(s => h('button', {
    type: 'button', class: 'seg-chip' + (escolhidos.has(s.id) ? ' on' : ''), 'aria-pressed': escolhidos.has(s.id) ? 'true' : 'false',
    title: `Peso no score: ${s.peso}`, onclick: () => { escolhidos.has(s.id) ? escolhidos.delete(s.id) : escolhidos.add(s.id); if (!escolhidos.size) escolhidos.add(s.id); desenhaChips(); }
  }, s.r)));
  desenhaChips();
  const cidade = h('input', { required: true, placeholder: 'Ex.: Campo Grande', value: sessionStorage.getItem('capCidade') || 'Campo Grande', 'aria-label': 'Cidade' });
  const uf = h('select', { 'aria-label': 'UF' }, UFS.map(u => h('option', { value: u }, u))); uf.value = sessionStorage.getItem('capUf') || 'MS';
  const botao = h('button', { class: 'btn pri grande', type: 'submit' }, '▶ Rodar robô');
  const progresso = h('div', { class: 'cap-progresso', hidden: true });

  const formBusca = h('form', {
    class: 'cap-busca', onsubmit: async e => {
      e.preventDefault();
      sessionStorage.setItem('capCidade', cidade.value); sessionStorage.setItem('capUf', uf.value); sessionStorage.setItem('capSeg', [...escolhidos][0]);
      await buscar([...escolhidos], cidade.value.trim(), uf.value);
    }
  },
    h('div', { class: 'cap-passo' }, h('span', { class: 'num' }, '1'), h('strong', {}, 'Escolha um ou mais segmentos')), chips,
    h('div', { class: 'cap-passo' }, h('span', { class: 'num' }, '2'), h('strong', {}, 'Onde procurar')),
    h('div', { class: 'cap-linha' }, h('label', { class: 'cresce' }, 'Cidade', cidade), h('label', {}, 'UF', uf), botao),
    progresso);

  // ---------- resultados ----------
  const historico = h('div', { class: 'cap-historico' });
  const resumo = h('div', { class: 'kpis cap-kpis' });
  const filtros = h('div', { class: 'ferramentas cap-filtros' });
  const lista = h('div', { class: 'cap-lista' });
  const caixaMapa = h('div', { class: 'cap-mapa' });
  const barraSel = h('div', { class: 'cap-barra-sel', hidden: true });

  el.append(
    h('section', { class: 'cap-topo' }, formBusca,
      h('details', { class: 'cap-ajuda', open: innerWidth > 860 },
        h('summary', {}, h('h3', {}, 'Como o robô pontua')),
        h('ul', {},
          h('li', {}, h('b', {}, '+20'), ' tem telefone público (dá para contatar)'),
          h('li', {}, h('b', {}, '+20'), ' não tem site (oportunidade de venda)'),
          h('li', {}, h('b', {}, '+6'), ' ativo nas redes · ', h('b', {}, '+5'), ' horário publicado'),
          h('li', {}, h('b', {}, '+9 a +20'), ' peso do segmento (ticket médio)'),
          h('li', {}, h('b', {}, '−25'), ' rede/franquia · ', h('b', {}, '−40'), ' órgão público')),
        h('p', { class: 'dica' }, 'Fonte: dados abertos do OpenStreetMap (ODbL), publicados pelos próprios estabelecimentos. Sem dados pessoais e sem raspar redes sociais (LGPD). Ao contatar, apresente-se e respeite quem pedir para não receber mensagens.'))),
    historico, resumo, filtros, barraSel,
    h('div', { class: 'cap-resultados' }, lista, caixaMapa));

  let itens = [], mapa = null, grupo = null, marcadores = {};

  async function buscar(segIds, cid, est) {
    if (!cid) return;
    botao.disabled = true; progresso.hidden = false;
    const passos = ['Localizando a cidade', 'Procurando estabelecimentos', 'Calculando potencial', 'Salvando'];
    let p = 0;
    const desenhaProg = (txt) => limpa(progresso).append(h('div', { class: 'cap-barra' }, h('i', { style: { width: ((p + 1) / passos.length * 100) + '%' } })), h('span', {}, txt || passos[p] + '…'));
    desenhaProg();
    const tique = setInterval(() => { if (p < 1) { p++; desenhaProg(); } }, 2500);
    try {
      const segs = segIds.map(id => SEGMENTOS.find(s => s.id === id));
      const filtrosOsm = segs.flatMap(s => s.osm);
      const { data: ses } = await sb.auth.getSession();
      // os serviços públicos de mapas às vezes ficam lotados: tenta até 3 vezes sozinho
      let r, dados;
      for (let tentativa = 1; tentativa <= 3; tentativa++) {
        r = await fetch('/api/captacao', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + ses.session?.access_token },
          body: JSON.stringify({ cidade: cid, uf: est, filtros: filtrosOsm }) });
        dados = await r.json().catch(() => ({ erro: 'Resposta inválida do servidor.' }));
        if (r.ok || r.status !== 502 || tentativa === 3) break;
        console.warn('Captação, tentativa', tentativa, dados.erro);
        clearInterval(tique);
        for (let s = 10; s > 0; s--) { desenhaProg(`Serviço de mapas lotado. Tentando de novo em ${s}s (tentativa ${tentativa + 1} de 3)…`); await new Promise(ok => setTimeout(ok, 1000)); }
        desenhaProg();
      }
      if (!r.ok) { console.warn('Captação falhou:', dados.erro); throw new Error(r.status === 502 ? 'O serviço público de mapas está lotado agora. Tente de novo em alguns minutos.' : (dados.erro || 'Falha na busca.')); }
      clearInterval(tique); p = 2; desenhaProg();
      // descobre o segmento de cada estabelecimento pelas etiquetas
      const segDe = t => segs.find(s => s.osm.some(([k, v]) => t[k] && (v === '.' || new RegExp('^(' + v + ')$').test(t[k])))) || segs[0];
      const achados = dados.elementos.map(x => {
        const t = x.tags || {}; const S = segDe(t); const sc = scoreCaptacao(t, S.id);
        return {
          fonte: 'openstreetmap', fonte_id: `${x.type}/${x.id}`, nome: t.name, segmento: S.r, cidade: cid, uf: est,
          endereco: [t['addr:street'], t['addr:housenumber'], t['addr:suburb'] || t['addr:neighbourhood']].filter(Boolean).join(', ') || null,
          telefone: t.phone || t['contact:phone'] || t['contact:whatsapp'] || t.mobile || null,
          site: t.website || t['contact:website'] || null,
          lat: x.lat ?? x.center?.lat, lng: x.lon ?? x.center?.lon, score: sc.score, motivo_score: sc.motivo,
        };
      }).filter(a => a.nome);
      p = 3; desenhaProg();
      for (let i = 0; i < achados.length; i += 200)
        await q(sb.from('crm_captacao').upsert(achados.slice(i, i + 200), { onConflict: 'fonte,fonte_id', ignoreDuplicates: false }));
      clearInterval(tique);
      desenhaProg(`✓ ${achados.length} estabelecimentos encontrados em ${cid}/${est}.`);
      toast(`${achados.length} leads encontrados.`);
      estado.cidade = cid; estado.segmento = segs.length === 1 ? segs[0].r : ''; estado.ver = 'novos';
      await carrega();
    } catch (err) {
      clearInterval(tique);
      limpa(progresso).append(h('span', { class: 'msg' }, err.message));
    }
    botao.disabled = false;
  }

  async function carrega() {
    try { itens = await q(sb.from('crm_captacao').select('*').order('score', { ascending: false }).limit(3000)); }
    catch (e) { return erroEm(lista, e); }
    desenhaHistorico(); desenha();
  }

  function desenhaHistorico() {
    const grupos = {};
    for (const i of itens) { const k = `${i.segmento}|${i.cidade}`; (grupos[k] ||= { seg: i.segmento, cid: i.cidade, n: 0, imp: 0 }).n++; if (i.importado) grupos[k].imp++; }
    limpa(historico);
    const gs = Object.values(grupos);
    if (!gs.length) {
      historico.append(h('div', { class: 'cap-vazio' }, h('strong', {}, 'Nenhuma busca ainda.'), ' Comece por uma destas:',
        h('div', { class: 'chips' }, SUGESTOES.map(([s, c, u]) => h('button', { type: 'button', class: 'chip botao', onclick: () => { escolhidos.clear(); escolhidos.add(s); desenhaChips(); cidade.value = c; uf.value = u; formBusca.requestSubmit(); } },
          SEGMENTOS.find(x => x.id === s).r.split(',')[0] + ' em ' + c)))));
      return;
    }
    historico.append(h('span', { class: 'rot' }, 'Buscas salvas:'),
      h('button', { type: 'button', class: 'chip botao' + (!estado.segmento && !estado.cidade ? ' on' : ''), onclick: () => { estado.segmento = ''; estado.cidade = ''; desenhaHistorico(); desenha(); } }, 'Todas', h('b', {}, itens.length)),
      ...gs.map(g => h('button', {
        type: 'button', class: 'chip botao' + (estado.segmento === g.seg && estado.cidade === g.cid ? ' on' : ''),
        onclick: () => { estado.segmento = g.seg; estado.cidade = g.cid; desenhaHistorico(); desenha(); }
      }, `${g.seg.split(',')[0]} · ${g.cid}`, h('b', {}, g.n))));
  }

  function filtrados() {
    const t = estado.busca.toLowerCase();
    let v = itens.filter(i =>
      (estado.ver === 'todos' || (estado.ver === 'novos' ? !i.importado && !i.descartado : estado.ver === 'importados' ? i.importado : i.descartado)) &&
      (!estado.segmento || i.segmento === estado.segmento) &&
      (!estado.cidade || (i.cidade || '').toLowerCase() === estado.cidade.toLowerCase()) &&
      (i.score ?? 0) >= estado.min && (!estado.soTel || i.telefone) && (!estado.soSemSite || !i.site) &&
      (!t || (i.nome + ' ' + (i.endereco || '')).toLowerCase().includes(t)));
    if (estado.ordem === 'nome') v.sort((a, b) => a.nome.localeCompare(b.nome));
    else v.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    return v;
  }

  function desenha() {
    const vis = filtrados();
    const base = itens.filter(i => (!estado.segmento || i.segmento === estado.segmento) && (!estado.cidade || (i.cidade || '').toLowerCase() === estado.cidade.toLowerCase()));
    const quentes = base.filter(i => !i.importado && !i.descartado && i.score >= 70).length;
    const media = base.length ? Math.round(base.reduce((a, i) => a + (i.score || 0), 0) / base.length) : 0;
    limpa(resumo);
    if (base.length) resumo.append(
      kpi('Leads encontrados', base.length, `${base.filter(i => i.importado).length} já importados`),
      kpi('Potencial alto (70+)', quentes, 'para contatar primeiro', 'pos'),
      kpi('Com telefone', base.filter(i => i.telefone).length, `${Math.round(base.filter(i => i.telefone).length / base.length * 100)}% do total`),
      kpi('Sem site', base.filter(i => !i.site).length, `score médio ${media}`));

    // filtros
    limpa(filtros);
    if (itens.length) filtros.append(
      h('input', { type: 'search', placeholder: 'Buscar por nome ou rua…', value: estado.busca, 'aria-label': 'Buscar', oninput: e => { estado.busca = e.target.value; desenhaLista(); } }),
      sel('Mostrar', estado.ver, [['novos', 'Novos (a trabalhar)'], ['importados', 'Já importados'], ['descartados', 'Descartados'], ['todos', 'Todos']], v => { estado.ver = v; desenha(); }),
      sel('Score mínimo', String(estado.min), [['0', 'Qualquer score'], ['50', 'Score 50+'], ['70', 'Score 70+ (quentes)']], v => { estado.min = Number(v); desenha(); }),
      sel('Ordem', estado.ordem, [['score', 'Maior potencial'], ['nome', 'Nome A–Z']], v => { estado.ordem = v; desenha(); }),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: estado.soTel, onchange: e => { estado.soTel = e.target.checked; desenha(); } }), 'Só com telefone'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: estado.soSemSite, onchange: e => { estado.soSemSite = e.target.checked; desenha(); } }), 'Só sem site'),
      h('span', { class: 'esp' }),
      h('button', { class: 'btn sec', type: 'button', onclick: () => exportarCSV(vis) }, '⬇ Planilha (CSV)'));
    desenhaLista(vis);
    desenhaMapa(vis);
  }

  function desenhaLista(vis = filtrados()) {
    limpa(lista);
    estado.sel = new Set([...estado.sel].filter(id => vis.some(v => v.id === id)));
    atualizaBarraSel();
    if (!itens.length) return;
    if (!vis.length) { lista.append(h('p', { class: 'vazio' }, 'Nenhum lead com esses filtros.')); return; }
    lista.append(h('div', { class: 'cap-lista-topo' },
      h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: e => { vis.filter(i => !i.importado).forEach(i => e.target.checked ? estado.sel.add(i.id) : estado.sel.delete(i.id)); desenhaLista(vis); } }), `Selecionar todos (${vis.length})`)));
    lista.append(...vis.slice(0, 300).map(cartao));
    if (vis.length > 300) lista.append(h('p', { class: 'dica' }, `Mostrando 300 de ${vis.length}. Use os filtros para afinar.`));
  }

  function cartao(i) {
    const motivos = (i.motivo_score || '').split(' · ').filter(Boolean);
    const w = waLink(i.telefone, preenche(i));
    const mapsUrl = i.lat != null ? `https://www.google.com/maps/search/?api=1&query=${i.lat},${i.lng}` : null;
    const chk = h('input', { type: 'checkbox', checked: estado.sel.has(i.id), disabled: i.importado, 'aria-label': 'Selecionar ' + i.nome, onchange: e => { e.target.checked ? estado.sel.add(i.id) : estado.sel.delete(i.id); atualizaBarraSel(); } });
    return h('article', { class: 'cap-card' + (i.importado ? ' importado' : '') + (i.descartado ? ' descartado' : ''), 'data-id': i.id, onmouseenter: () => destaca(i.id) },
      h('div', { class: 'cap-score', style: { '--c': corScore(i.score) } }, h('b', {}, i.score ?? '—'), h('small', {}, rotuloScore(i.score))),
      h('div', { class: 'cap-info' },
        h('div', { class: 'cap-nome' }, chk, h('strong', {}, i.nome),
          i.importado ? h('span', { class: 'tag', style: { '--c': '#0fc0ac' } }, 'importado') : null,
          i.descartado ? h('span', { class: 'tag' }, 'descartado') : null),
        h('small', { class: 'cap-sub' }, [i.segmento?.split(',')[0], i.endereco, i.cidade].filter(Boolean).join(' · ')),
        h('div', { class: 'cap-motivos' }, motivos.map(m => h('span', { class: 'motivo ' + (m.startsWith('+') ? 'mais' : m.startsWith('−') ? 'menos' : '') }, m.replace(/^[+−]\s*/, '')))),
        h('div', { class: 'cap-contato' },
          i.telefone ? h('span', {}, '📞 ', i.telefone) : h('span', { class: 'dica' }, 'sem telefone'),
          i.site ? h('a', { href: /^https?:/.test(i.site) ? i.site : 'https://' + i.site, target: '_blank', rel: 'noopener noreferrer' }, '🌐 ver site') : h('span', { class: 'oport' }, 'sem site'))),
      h('div', { class: 'cap-acoes' },
        w ? h('a', { class: 'btn mini wa', href: w, target: '_blank', rel: 'noopener', title: 'Abre o WhatsApp com a mensagem de primeiro contato' }, 'WhatsApp') : null,
        i.telefone ? h('a', { class: 'btn mini sec', href: 'tel:' + i.telefone.replace(/[^\d+]/g, '') }, 'Ligar') : null,
        mapsUrl ? h('a', { class: 'btn mini sec', href: mapsUrl, target: '_blank', rel: 'noopener' }, 'Mapa') : null,
        !i.importado ? h('button', { class: 'btn mini pri', type: 'button', onclick: () => importar([i.id]) }, 'Importar') : null,
        !i.importado ? h('button', { class: 'btn mini sec', type: 'button', title: i.descartado ? 'Voltar para novos' : 'Não tem perfil / já contatado', onclick: () => descartar([i.id], !i.descartado) }, i.descartado ? 'Restaurar' : 'Descartar') : null));
  }

  function atualizaBarraSel() {
    const n = estado.sel.size;
    barraSel.hidden = !n;
    limpa(barraSel);
    if (!n) return;
    barraSel.append(h('strong', {}, `${n} selecionado(s)`), h('span', { class: 'esp' }),
      h('button', { class: 'btn sec', type: 'button', onclick: () => descartar([...estado.sel], true) }, 'Descartar'),
      h('button', { class: 'btn sec', type: 'button', onclick: () => mensagemLote() }, 'Mensagem para todos'),
      h('button', { class: 'btn pri', type: 'button', onclick: () => importar([...estado.sel]) }, 'Importar para Clientes'));
  }

  async function desenhaMapa(vis) {
    try { await carregaLeaflet(); } catch { caixaMapa.hidden = true; return; }
    if (!itens.length) { caixaMapa.hidden = true; return; }
    caixaMapa.hidden = false;
    if (!mapa) {
      mapa = L.map(caixaMapa).setView([-20.4697, -54.6201], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa);
      grupo = L.layerGroup().addTo(mapa);
    }
    grupo.clearLayers(); marcadores = {};
    const pts = [];
    for (const i of vis.slice(0, 600)) {
      if (i.lat == null) continue;
      const m = L.circleMarker([i.lat, i.lng], { radius: 7, color: '#03233f', weight: 1, fillColor: corScore(i.score), fillOpacity: .9 })
        .bindTooltip(`${i.nome} · ${i.score}`);
      m.on('click', () => { const c = lista.querySelector(`[data-id="${i.id}"]`); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.add('pisca'); setTimeout(() => c.classList.remove('pisca'), 1200); } });
      grupo.addLayer(m); marcadores[i.id] = m; pts.push([i.lat, i.lng]);
    }
    // enquadra o grupo principal (ignora pontos muito longe da maioria)
    const med = a => { const o = [...a].sort((x, y) => x - y); return o[Math.floor(o.length / 2)]; };
    const mLat = med(pts.map(p => p[0])), mLng = med(pts.map(p => p[1]));
    const perto = pts.filter(p => Math.abs(p[0] - mLat) < .25 && Math.abs(p[1] - mLng) < .25);
    setTimeout(() => { mapa.invalidateSize(); if (perto.length) mapa.fitBounds(perto, { padding: [20, 20], maxZoom: 15 }); }, 50);
  }
  function destaca(id) { const m = marcadores[id]; if (m) { m.setStyle({ radius: 11, weight: 3, color: '#fff' }); setTimeout(() => m.setStyle({ radius: 7, weight: 1, color: '#03233f' }), 900); } }

  function preenche(i, texto = MSG_PADRAO) {
    return texto.replace(/\{(\w+)\}/g, (m, k) => ({ empresa: i.nome, nome: i.nome, cidade: i.cidade, segmento: i.segmento, meu_nome: ctx.membro?.nome?.split(' ')[0] })[k] || m);
  }

  async function mensagemLote() {
    const sel = itens.filter(i => estado.sel.has(i.id) && i.telefone);
    if (!sel.length) { toast('Nenhum selecionado tem telefone.', 'erro'); return; }
    const txt = h('textarea', { rows: 5 }); txt.value = MSG_PADRAO;
    const lista = h('ul', { class: 'mini-lista' });
    const monta = () => limpa(lista).append(...sel.map(i => h('li', {}, h('span', {}, i.nome), h('a', { class: 'btn mini wa', href: waLink(i.telefone, preenche(i, txt.value)), target: '_blank', rel: 'noopener' }, 'Abrir WhatsApp'))));
    txt.oninput = monta; monta();
    modal('Mensagem de primeiro contato', h('div', { class: 'form' },
      h('label', {}, 'Texto ({empresa}, {cidade} e {meu_nome} são trocados sozinhos)', txt),
      h('p', { class: 'dica' }, 'Envie um por um, revisando cada conversa. Disparo em massa pode bloquear o número no WhatsApp.'),
      lista, h('div', { class: 'linha-btns' }, h('span', { class: 'esp' }), h('button', { class: 'btn sec', type: 'button', onclick: () => copia(txt.value) }, 'Copiar texto'))), { largo: true });
  }

  async function importar(ids) {
    const sel = itens.filter(i => ids.includes(i.id) && !i.importado);
    if (!sel.length) return;
    await q(sb.from('crm_clientes').insert(sel.map(i => ({
      nome: i.nome, empresa: i.nome, segmento: i.segmento, cidade: i.cidade, uf: i.uf, bairro: i.endereco,
      telefone: i.telefone, site: i.site, origem: 'Robô de captação', status: 'lead', score: i.score, lat: i.lat, lng: i.lng,
      responsavel: ctx.membro?.email || null,
      observacoes: 'Captado de dados públicos (OpenStreetMap). ' + (i.motivo_score || ''),
    }))));
    await q(sb.from('crm_captacao').update({ importado: true, descartado: false }).in('id', sel.map(i => i.id)));
    limpaCacheClientes();
    sel.forEach(i => estado.sel.delete(i.id));
    toast(`${sel.length} lead(s) importado(s) para Clientes, com você como responsável.`);
    await carrega();
  }

  async function descartar(ids, valor) {
    await q(sb.from('crm_captacao').update({ descartado: valor }).in('id', ids));
    ids.forEach(id => estado.sel.delete(id));
    await carrega();
  }

  function exportarCSV(vis) {
    const cols = ['score', 'nome', 'segmento', 'endereco', 'cidade', 'uf', 'telefone', 'site', 'motivo_score', 'lat', 'lng'];
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '﻿' + [cols.join(';'), ...vis.map(i => cols.map(c => esc(i[c])).join(';'))].join('\n');
    const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `leads-${new Date().toLocaleDateString('sv-SE')}.csv` });
    a.click();
  }

  await carrega();
}

function rotuloScore(s) { return s >= 70 ? 'quente' : s >= 50 ? 'morno' : s >= 30 ? 'frio' : 'gelado'; }
function kpi(rot, val, sub, cls = '') { return h('div', { class: 'kpi ' + cls }, h('small', {}, rot), h('strong', {}, val), h('span', {}, sub)); }
function sel(rot, valor, ops, onchange) {
  const s = h('select', { 'aria-label': rot, onchange: e => onchange(e.target.value) }, ops.map(([v, r]) => h('option', { value: v }, r)));
  s.value = valor; return s;
}
