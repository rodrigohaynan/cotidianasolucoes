// Robô de captação: busca estabelecimentos por segmento e cidade em dados públicos abertos (OpenStreetMap)
import { sb, q, limpaCacheClientes } from '../supa.js';
import { h, limpa, toast, carregando, erroEm, etiqueta, waLink } from '../ui.js';
import { UFS } from '../crud.js';
import { SEGMENTOS, scoreCaptacao, corScore } from '../score.js';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
const NOMINATIM = 'https://nominatim.openstreetmap.org/search';

export async function render(el) {
  const seg = h('select', { required: true }, SEGMENTOS.map(s => h('option', { value: s.id }, s.r)));
  const cidade = h('input', { required: true, placeholder: 'Ex.: Campo Grande', value: sessionStorage.getItem('capCidade') || '' });
  const uf = h('select', {}, UFS.map(u => h('option', { value: u }, u))); uf.value = sessionStorage.getItem('capUf') || 'MS';
  const status = h('p', { class: 'dica' });
  const res = h('div', { class: 'tabela-box' });
  el.append(
    h('p', { class: 'dica' }, 'Busca empresas em dados públicos e abertos do OpenStreetMap (nome, endereço, telefone e site publicados pelo próprio estabelecimento). Não coleta dados pessoais nem raspa redes sociais, respeitando a LGPD e os termos das plataformas. Ao contatar, apresente-se e respeite quem pedir para não receber mensagens.'),
    h('form', {
      class: 'ferramentas', onsubmit: async e => {
        e.preventDefault();
        sessionStorage.setItem('capCidade', cidade.value); sessionStorage.setItem('capUf', uf.value);
        await buscar(seg.value, cidade.value.trim(), uf.value);
      }
    }, h('label', {}, 'Segmento', seg), h('label', {}, 'Cidade', cidade), h('label', {}, 'UF', uf),
      h('button', { class: 'btn pri', type: 'submit' }, 'Rodar robô')),
    status, res);

  async function buscar(segId, cid, est) {
    carregando(res, 'Localizando a cidade…'); status.textContent = '';
    try {
      const g = await (await fetch(`${NOMINATIM}?format=json&limit=1&countrycodes=br&city=${encodeURIComponent(cid)}&state=${encodeURIComponent(est)}`, { headers: { 'Accept-Language': 'pt-BR' } })).json();
      if (!g.length) throw new Error('Cidade não encontrada.');
      const [s, n, w, e] = g[0].boundingbox.map(Number);
      const S = SEGMENTOS.find(x => x.id === segId);
      const filtros = S.osm.map(([k, v]) => `nwr["${k}"~"^(${v})$"]["name"](${s},${w},${n},${e});`).join('');
      carregando(res, 'Procurando estabelecimentos…');
      const r = await fetch(OVERPASS, { method: 'POST', body: 'data=' + encodeURIComponent(`[out:json][timeout:40];(${filtros});out center tags 400;`) });
      if (!r.ok) throw new Error('O serviço de mapas está ocupado. Tente de novo em 1 minuto.');
      const dados = await r.json();
      const achados = dados.elements.map(x => {
        const t = x.tags || {}; const sc = scoreCaptacao(t, segId);
        return {
          fonte: 'openstreetmap', fonte_id: `${x.type}/${x.id}`, nome: t.name, segmento: S.r, cidade: t['addr:city'] || cid, uf: est,
          endereco: [t['addr:street'], t['addr:housenumber'], t['addr:suburb'] || t['addr:neighbourhood']].filter(Boolean).join(', ') || null,
          telefone: t.phone || t['contact:phone'] || t['contact:whatsapp'] || t.mobile || null,
          site: t.website || t['contact:website'] || null,
          lat: x.lat ?? x.center?.lat, lng: x.lon ?? x.center?.lon, score: sc.score, motivo_score: sc.motivo,
        };
      }).filter(a => a.nome);
      if (!achados.length) { limpa(res).append(h('p', { class: 'vazio' }, 'Nenhum estabelecimento encontrado para esse segmento nesta cidade.')); return; }
      // salva sem duplicar (mantém o que já foi importado)
      for (let i = 0; i < achados.length; i += 200)
        await q(sb.from('crm_captacao').upsert(achados.slice(i, i + 200), { onConflict: 'fonte,fonte_id', ignoreDuplicates: false }));
      status.textContent = `${achados.length} estabelecimentos encontrados e salvos. Dados © colaboradores do OpenStreetMap (ODbL).`;
      await mostraSalvos(S.r, cid);
    } catch (err) { erroEm(res, err); }
  }

  async function mostraSalvos(segmento, cid) {
    carregando(res);
    let s = sb.from('crm_captacao').select('*').order('score', { ascending: false }).limit(500);
    if (segmento) s = s.eq('segmento', segmento);
    if (cid) s = s.ilike('cidade', cid);
    const itens = await q(s);
    limpa(res);
    if (!itens.length) { res.append(h('p', { class: 'vazio' }, 'Nenhum lead captado ainda. Escolha segmento e cidade e clique em "Rodar robô".')); return; }
    const selTodos = h('input', { type: 'checkbox', 'aria-label': 'Selecionar todos', onchange: () => res.querySelectorAll('tbody input[type=checkbox]:not(:disabled)').forEach(c => { c.checked = selTodos.checked; }) });
    res.append(
      h('div', { class: 'ferramentas' }, h('strong', {}, `${itens.length} leads`), h('span', { class: 'esp' }),
        h('button', { class: 'btn pri', type: 'button', onclick: () => importar(itens) }, 'Importar selecionados para Clientes')),
      h('table', { class: 'tabela' },
        h('thead', {}, h('tr', {}, h('th', {}, selTodos), ['Score', 'Nome', 'Endereço', 'Telefone', 'Site', 'Por quê'].map(t => h('th', {}, t)))),
        h('tbody', {}, itens.map(i => h('tr', { class: i.importado ? 'feito' : '' },
          h('td', {}, h('input', { type: 'checkbox', value: i.id, disabled: i.importado, 'aria-label': 'Selecionar ' + i.nome })),
          h('td', { 'data-rot': 'Score' }, h('span', { class: 'score', style: { background: corScore(i.score) } }, i.score)),
          h('td', { 'data-rot': 'Nome' }, h('strong', {}, i.nome), i.importado ? etiqueta('importado', '#0fc0ac') : null),
          h('td', { 'data-rot': 'Endereço' }, i.endereco || '—'),
          h('td', { 'data-rot': 'Telefone' }, i.telefone ? h('a', { href: waLink(i.telefone), target: '_blank', rel: 'noopener' }, i.telefone) : '—'),
          h('td', { 'data-rot': 'Site' }, i.site ? h('a', { href: i.site, target: '_blank', rel: 'noopener noreferrer' }, 'abrir') : 'não tem'),
          h('td', { 'data-rot': 'Por quê', class: 'motivo' }, i.motivo_score))))));
  }

  async function importar(itens) {
    const ids = [...res.querySelectorAll('tbody input[type=checkbox]:checked')].map(c => c.value);
    if (!ids.length) { toast('Marque os leads que quer importar.', 'erro'); return; }
    const sel = itens.filter(i => ids.includes(i.id));
    await q(sb.from('crm_clientes').insert(sel.map(i => ({
      nome: i.nome, empresa: i.nome, segmento: i.segmento, cidade: i.cidade, uf: i.uf, bairro: i.endereco,
      telefone: i.telefone, site: i.site, origem: 'Robô de captação', status: 'lead', score: i.score, lat: i.lat, lng: i.lng,
      observacoes: 'Captado de dados públicos (OpenStreetMap). ' + (i.motivo_score || ''),
    }))));
    await q(sb.from('crm_captacao').update({ importado: true }).in('id', ids));
    limpaCacheClientes();
    toast(`${ids.length} lead(s) importado(s) para Clientes.`);
    mostraSalvos(sel[0].segmento, sel[0].cidade);
  }

  await mostraSalvos(null, null).catch(e => erroEm(res, e));
}
