// Mapa interativo + robô de score + ranking de regiões para atacar primeiro
import { sb, q, nomeDe } from '../supa.js';
import { h, limpa, toast, carregando, erroEm, moeda } from '../ui.js';
import { scoreCliente, corScore } from '../score.js';
import { STATUS_CLIENTE } from './cadastros.js';

let leafletPronto = null;
export function carregaLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafletPronto) return leafletPronto;
  leafletPronto = new Promise((ok, falha) => {
    const css = document.createElement('link'); css.rel = 'stylesheet';
    css.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'; document.head.append(css);
    const js = document.createElement('script'); js.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
    js.onload = ok; js.onerror = () => falha(new Error('Não consegui carregar o mapa.')); document.head.append(js);
  });
  return leafletPronto;
}

export async function render(el) {
  const camadaSel = h('select', { 'aria-label': 'O que mostrar' },
    h('option', { value: 'tudo' }, 'Clientes + leads captados'), h('option', { value: 'clientes' }, 'Só clientes'), h('option', { value: 'captacao' }, 'Só leads captados (não importados)'));
  const caixaMapa = h('div', { id: 'mapa', class: 'mapa' });
  const ranking = h('div', { class: 'ranking' });
  el.append(
    h('div', { class: 'ferramentas' }, camadaSel, h('span', { class: 'esp' }),
      h('button', { class: 'btn pri', type: 'button', onclick: rodarScore }, 'Rodar robô de score nos clientes')),
    h('div', { class: 'mapa-grade' }, caixaMapa, ranking),
    h('p', { class: 'dica' }, 'Cores: verde = potencial alto (70+), amarelo = médio (50–69), azul = baixo (30–49), cinza = frio. Mapa © colaboradores do OpenStreetMap.'));

  let mapa, grupo, clientes = [], capt = [];
  try { await carregaLeaflet(); } catch (e) { return erroEm(caixaMapa, e); }
  mapa = L.map(caixaMapa, { zoomControl: true }).setView([-20.4697, -54.6201], 12); // Campo Grande/MS
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa);
  grupo = L.layerGroup().addTo(mapa);
  camadaSel.onchange = desenha;

  async function carrega() {
    carregando(ranking);
    try {
      [clientes, capt] = await Promise.all([
        q(sb.from('crm_clientes').select('*')),
        q(sb.from('crm_captacao').select('*').eq('importado', false).not('descartado', 'is', true).order('score', { ascending: false }).limit(1500)),
      ]);
      desenha(true);
    } catch (e) { erroEm(ranking, e); }
  }

  function desenha(enquadra = false) {
    grupo.clearLayers();
    const ver = camadaSel.value;
    const pontos = [];
    const add = (lat, lng, score, popup, raio) => {
      if (lat == null || lng == null) return;
      const m = L.circleMarker([lat, lng], { radius: raio, color: '#03233f', weight: 1, fillColor: corScore(score ?? 0), fillOpacity: .85 });
      m.bindPopup(popup); grupo.addLayer(m); pontos.push([lat, lng]);
    };
    if (ver !== 'captacao') clientes.filter(c => c.status !== 'perdido').forEach(c => add(c.lat, c.lng, c.score, popupCliente(c), 9));
    if (ver !== 'clientes') capt.forEach(c => add(c.lat, c.lng, c.score, popupCapt(c), 6));
    if (enquadra && pontos.length) mapa.fitBounds(pontos, { padding: [30, 30], maxZoom: 14 });
    desenhaRanking();
  }

  function popupCliente(c) {
    return h('div', { class: 'pop' }, h('strong', {}, c.nome), h('br'),
      `${STATUS_CLIENTE.find(s => s.v === c.status)?.r || c.status} · score ${c.score ?? '—'}`, h('br'),
      c.valor_estimado ? moeda(c.valor_estimado) + ' · ' : '', c.responsavel ? nomeDe(c.responsavel) : 'sem responsável');
  }
  function popupCapt(c) {
    return h('div', { class: 'pop' }, h('strong', {}, c.nome), h('br'), `${c.segmento} · score ${c.score}`, h('br'), c.telefone || 'sem telefone', h('br'), h('small', {}, c.motivo_score || ''));
  }

  // Agrupa por bairro (quando há) ou por quadrante de ~1,5 km e soma o potencial
  function desenhaRanking() {
    const regioes = {};
    const soma = (chave, nome, lat, lng, score, tipo, rotulo) => {
      const r = regioes[chave] ||= { nome, lat: 0, lng: 0, n: 0, total: 0, clientes: 0, leads: 0, rotulos: {} };
      r.n++; r.total += score || 0; r.lat += lat; r.lng += lng; r[tipo]++;
      if (rotulo) r.rotulos[rotulo] = (r.rotulos[rotulo] || 0) + 1;
    };
    // nome da região: bairro (se houver) ou a rua que mais aparece
    const rotuloDe = end => {
      if (!end) return null;
      const partes = end.split(',').map(x => x.trim()).filter(Boolean);
      const bairro = partes.length > 2 ? partes[partes.length - 1] : null;
      return bairro && !/\d/.test(bairro) ? bairro : partes[0];
    };
    const quad = (lat, lng) => `${(Math.round(lat * 70) / 70).toFixed(3)},${(Math.round(lng * 70) / 70).toFixed(3)}`;
    for (const c of clientes) if (c.lat != null && !['fechado', 'perdido'].includes(c.status)) {
      const k = c.bairro && c.bairro.length < 40 ? `${c.cidade}|${c.bairro}` : quad(c.lat, c.lng);
      soma(k, c.bairro && c.bairro.length < 40 ? `${c.bairro} (${c.cidade || ''})` : null, c.lat, c.lng, c.score, 'clientes', rotuloDe(c.bairro));
    }
    for (const c of capt) if (c.lat != null) soma(quad(c.lat, c.lng), null, c.lat, c.lng, c.score, 'leads', rotuloDe(c.endereco));
    const lista = Object.values(regioes).filter(r => r.n >= 2).map(r => ({ ...r, lat: r.lat / r.n, lng: r.lng / r.n, media: r.total / r.n, forca: r.total }))
      .sort((a, b) => b.forca - a.forca).slice(0, 10);
    limpa(ranking).append(h('h2', {}, 'Regiões para atacar primeiro'));
    if (!lista.length) { ranking.append(h('p', { class: 'vazio' }, 'Rode o robô de captação ou cadastre clientes com localização para ver o ranking.')); return; }
    ranking.append(h('ol', {}, lista.map((r, i) => h('li', {
      tabindex: 0, onclick: () => mapa.setView([r.lat, r.lng], 15), onkeydown: e => { if (e.key === 'Enter') mapa.setView([r.lat, r.lng], 15); }
    },
      h('span', { class: 'score', style: { background: corScore(r.media) } }, Math.round(r.media)),
      h('div', {}, h('strong', {}, r.nome || (Object.entries(r.rotulos).sort((a, b) => b[1] - a[1])[0]?.[0] ? 'Perto de ' + Object.entries(r.rotulos).sort((a, b) => b[1] - a[1])[0][0] : `Região ${i + 1}`)), h('small', {}, `${r.leads} leads · ${r.clientes} clientes em aberto · força ${Math.round(r.forca)}`))))));
    ranking.append(h('p', { class: 'dica' }, 'Força = soma dos scores da região. Clique para ver no mapa.'));
  }

  async function rodarScore() {
    const abertos = clientes.filter(c => !['fechado', 'perdido'].includes(c.status));
    if (!abertos.length) { toast('Nenhum cliente em aberto para pontuar.'); return; }
    let n = 0;
    for (const c of abertos) {
      const { score, motivo } = scoreCliente(c);
      if (score !== c.score) { await q(sb.from('crm_clientes').update({ score }).eq('id', c.id)); n++; }
      c.score = score; c._motivo = motivo;
    }
    toast(`Score recalculado: ${n} cliente(s) atualizado(s).`);
    desenha();
  }

  await carrega();
}
