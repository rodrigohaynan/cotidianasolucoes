// Robô de captação: encontra empresas por estado, cidade e segmento em fontes públicas
// (OpenStreetMap, cadastro público de CNPJ da Receita, planilhas de levantamento), dá nota de potencial,
// mostra o panorama da cidade e deixa contatar, importar ou descartar cada lead.
import { sb, q, limpaCacheClientes } from '../supa.js';
import { h, limpa, toast, erroEm, waLink, copia, modal, moeda } from '../ui.js';
import { UFS } from '../crud.js';
import { SEGMENTOS, VARREDURA, scoreCaptacao, corScore, segmentoPorNome, segmentoPorTags } from '../score.js';
import { carregaLeaflet } from './mapa.js';

const MSG_PADRAO = 'Olá! Tudo bem? Sou {meu_nome}, da Cotidiana Soluções. Vi a {empresa} aqui em {cidade} e acredito que um site, sistema ou gestão de redes sob medida pode ajudar no dia a dia de vocês. Posso te mostrar em 10 minutos alguns projetos que fizemos?';
const NOMES_UF = { AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins' };
const igUser = t => String(t).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
const igLink = t => 'https://www.instagram.com/' + igUser(t) + '/';
const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\b(ltda|me|epp|eireli|s\/?a|sa)\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const soDig = t => String(t || '').replace(/\D/g, '');
const espera = ms => new Promise(ok => setTimeout(ok, ms));

async function cidadesDoEstado(uf) {
  const ch = 'ibge-' + uf;
  const c = sessionStorage.getItem(ch);
  if (c) return JSON.parse(c);
  const r = await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`);
  const d = (await r.json()).map(m => m.nome);
  sessionStorage.setItem(ch, JSON.stringify(d));
  return d;
}

export async function render(el, ctx) {
  const estado = { busca: '', min: 0, soTel: false, soSemSite: false, ordem: 'score', ver: 'novos', segmento: '', sel: new Set() };
  let itens = [], mercado = [], mapa = null, grupo = null, marcadores = {};

  // ---------- barra de busca compacta ----------
  const uf = h('select', { 'aria-label': 'Estado' }, h('option', { value: '' }, 'Estado…'), UFS.map(u => h('option', { value: u }, `${u} · ${NOMES_UF[u]}`)));
  uf.value = sessionStorage.getItem('capUf') || '';
  const listaCid = h('datalist', { id: 'cap-cidades' });
  const cidade = h('input', { list: 'cap-cidades', placeholder: 'Cidade…', 'aria-label': 'Cidade', autocomplete: 'off', value: sessionStorage.getItem('capCidade') || '' });
  const seg = multiSeletor(sessionStorage.getItem('capSegs')?.split(',').filter(Boolean) || []);
  const btBuscar = h('button', { class: 'btn pri', type: 'submit', title: 'Procura os segmentos escolhidos' }, '🔍 Buscar');
  const btVarrer = h('button', { class: 'btn sec', type: 'button', title: 'Traz todos os comércios e serviços com nome na cidade', onclick: () => buscar(true) }, 'Varredura completa');
  const progresso = h('div', { class: 'cap-progresso', hidden: true });

  const barra = h('form', { class: 'cap-barra-busca', onsubmit: e => { e.preventDefault(); buscar(false); } },
    h('div', { class: 'campo uf' }, uf), h('div', { class: 'campo cid' }, cidade, listaCid), h('div', { class: 'campo seg' }, seg.el), btBuscar, btVarrer);

  const ferramentas = h('div', { class: 'cap-ferr' },
    h('button', { class: 'btn mini sec', type: 'button', onclick: importarPlanilha, title: 'Empresas, CNPJs, condomínios e panorama de segmentos' }, '⬆ Importar planilha'),
    h('button', { class: 'btn mini sec', type: 'button', onclick: () => completarReceita() }, '🏛 Completar pela Receita (CNPJ)'),
    h('details', { class: 'cap-como' }, h('summary', {}, 'Como o robô pontua?'),
      h('div', {}, h('p', {}, h('b', {}, '+20'), ' telefone público · ', h('b', {}, '+20'), ' sem site (oportunidade) · ', h('b', {}, '+6'), ' ativo nas redes · ', h('b', {}, '+5'), ' horário publicado'),
        h('p', {}, h('b', {}, '+6 a +20'), ' peso do segmento · ', h('b', {}, 'até +14'), ' porte · ', h('b', {}, 'até +10'), ' capital social · ', h('b', {}, '+8'), ' segmento de alto potencial na cidade'),
        h('p', {}, h('b', {}, '−25'), ' rede/franquia · ', h('b', {}, '−40'), ' órgão público · ', h('b', {}, '−50'), ' CNPJ inativo · ', h('b', {}, '−6'), ' MEI'),
        h('p', { class: 'dica' }, 'Fontes públicas: OpenStreetMap (ODbL), cadastro de CNPJ da Receita Federal e suas planilhas. Só dados de empresas; sem raspar redes sociais (LGPD). Ao contatar, apresente-se e respeite quem pedir para não receber mensagens.'))));

  const painelLocal = h('div', { class: 'cap-local' });
  const resumo = h('div', { class: 'kpis cap-kpis' });
  const filtros = h('div', { class: 'ferramentas cap-filtros' });
  const lista = h('div', { class: 'cap-lista' });
  const caixaMapa = h('div', { class: 'cap-mapa', hidden: true });
  const barraSel = h('div', { class: 'cap-barra-sel', hidden: true });

  el.append(h('section', { class: 'cap-cabeca' }, barra, progresso, ferramentas), painelLocal, resumo, filtros, barraSel, h('div', { class: 'cap-resultados' }, lista, caixaMapa));

  uf.onchange = async () => { sessionStorage.setItem('capUf', uf.value); cidade.value = ''; sessionStorage.removeItem('capCidade'); await carregaCidades(); desenhaTudo(); cidade.focus(); };
  cidade.onchange = () => { sessionStorage.setItem('capCidade', cidade.value.trim()); desenhaTudo(); };

  async function carregaCidades() {
    limpa(listaCid);
    if (!uf.value) return;
    try { (await cidadesDoEstado(uf.value)).forEach(n => listaCid.append(h('option', { value: n }))); } catch { }
  }

  // ---------- seletor de segmentos compacto ----------
  function multiSeletor(iniciais) {
    const escolhidos = new Set(iniciais);
    const filtro = h('input', { type: 'search', placeholder: 'Filtrar segmentos…', 'aria-label': 'Filtrar segmentos' });
    const opcoes = h('div', { class: 'ms-opcoes', role: 'listbox', 'aria-multiselectable': 'true' });
    const rotulo = h('span', { class: 'ms-rotulo' });
    const botao = h('button', { type: 'button', class: 'ms-botao', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', onclick: () => alterna() }, rotulo, h('span', { class: 'seta' }, '▾'));
    const caixa = h('div', { class: 'ms-caixa', hidden: true }, filtro, opcoes,
      h('div', { class: 'ms-rodape' },
        h('button', { type: 'button', class: 'link', onclick: () => { escolhidos.clear(); desenha(); } }, 'Limpar'),
        h('button', { type: 'button', class: 'btn mini pri', onclick: () => alterna(false) }, 'Pronto')));
    const elx = h('div', { class: 'ms' }, botao, caixa);
    function alterna(abre = caixa.hidden) { caixa.hidden = !abre; botao.setAttribute('aria-expanded', String(abre)); if (abre) { filtro.value = ''; desenha(); filtro.focus(); } }
    document.addEventListener('click', e => { if (!elx.contains(e.target)) alterna(false); });
    elx.addEventListener('keydown', e => { if (e.key === 'Escape') { alterna(false); botao.focus(); } });
    filtro.oninput = () => desenha();
    function desenha() {
      const t = norm(filtro.value);
      const contagem = contaPorSegmento();
      limpa(opcoes).append(...SEGMENTOS.filter(s => !t || norm(s.r + ' ' + s.ap.join(' ')).includes(t)).map(s => h('label', { class: 'ms-op' + (escolhidos.has(s.id) ? ' on' : '') },
        h('input', { type: 'checkbox', checked: escolhidos.has(s.id), onchange: e => { e.target.checked ? escolhidos.add(s.id) : escolhidos.delete(s.id); desenha(); } }),
        h('span', {}, s.r), contagem[s.r] ? h('small', {}, contagem[s.r]) : null, h('i', { class: 'peso', title: 'Peso no score' }, '★'.repeat(Math.max(1, Math.round(s.peso / 5)))))));
      const n = escolhidos.size;
      rotulo.textContent = !n ? 'Segmentos: escolha…' : n === 1 ? SEGMENTOS.find(s => s.id === [...escolhidos][0]).r : `${n} segmentos`;
      sessionStorage.setItem('capSegs', [...escolhidos].join(','));
    }
    desenha();
    return { el: elx, valores: () => [...escolhidos], define: ids => { escolhidos.clear(); ids.forEach(i => escolhidos.add(i)); desenha(); }, redesenha: desenha };
  }

  function contaPorSegmento() {
    const c = {}; const cid = norm(cidade.value);
    for (const i of itens) if (!cid || norm(i.cidade) === cid) c[i.segmento] = (c[i.segmento] || 0) + 1;
    return c;
  }

  // ---------- busca nas fontes abertas ----------
  async function buscar(varredura) {
    const cid = cidade.value.trim(), est = uf.value;
    if (!est) { toast('Escolha o estado.', 'erro'); uf.focus(); return; }
    if (!cid) { toast('Escolha a cidade.', 'erro'); cidade.focus(); return; }
    const segs = seg.valores().map(id => SEGMENTOS.find(s => s.id === id));
    if (!varredura && !segs.length) { toast('Escolha ao menos um segmento, ou use a Varredura completa.', 'erro'); return; }
    sessionStorage.setItem('capCidade', cid);
    btBuscar.disabled = btVarrer.disabled = true; progresso.hidden = false;
    const prog = (pct, txt) => limpa(progresso).append(h('div', { class: 'cap-barra' }, h('i', { style: { width: pct + '%' } })), h('span', {}, txt));
    prog(15, varredura ? `Varrendo todos os comércios de ${cid}…` : 'Procurando estabelecimentos…');
    try {
      const filtrosOsm = varredura ? VARREDURA : segs.flatMap(s => s.osm);
      const { data: ses } = await sb.auth.getSession();
      let r, dados;
      for (let t = 1; t <= 3; t++) {
        r = await fetch('/api/captacao', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + ses.session?.access_token }, body: JSON.stringify({ cidade: cid, uf: est, filtros: filtrosOsm }) });
        dados = await r.json().catch(() => ({ erro: 'Resposta inválida do servidor.' }));
        if (r.ok || r.status !== 502 || t === 3) break;
        console.warn('Captação, tentativa', t, dados.erro);
        for (let s = 10; s > 0; s--) { prog(30, `Serviço de mapas lotado. Tentando de novo em ${s}s (tentativa ${t + 1} de 3)…`); await espera(1000); }
      }
      if (!r.ok) { console.warn('Captação falhou:', dados.erro); throw new Error(r.status === 502 ? 'O serviço público de mapas está lotado agora. Tente de novo em alguns minutos.' : (dados.erro || 'Falha na busca.')); }
      prog(70, 'Calculando potencial…');
      const potDe = s => mercado.find(m => norm(m.cidade) === norm(cid) && segmentoPorNome(m.segmento)?.id === s?.id)?.potencial;
      const achados = dados.elementos.map(x => {
        const t = x.tags || {};
        const S = segmentoPorTags(t, varredura ? SEGMENTOS : segs) || (varredura ? null : segs[0]);
        const sc = scoreCaptacao(t, S?.id, { potencial: potDe(S) });
        return {
          fonte: 'openstreetmap', fonte_id: `${x.type}/${x.id}`, nome: t.name, segmento: S?.r || 'Outros comércios e serviços', cidade: cid, uf: est,
          endereco: [t['addr:street'], t['addr:housenumber'], t['addr:suburb'] || t['addr:neighbourhood']].filter(Boolean).join(', ') || null,
          bairro: t['addr:suburb'] || t['addr:neighbourhood'] || null,
          telefone: t.phone || t['contact:phone'] || t['contact:whatsapp'] || t.mobile || null,
          site: t.website || t['contact:website'] || null, instagram: t['contact:instagram'] || null, email: t.email || t['contact:email'] || null,
          lat: x.lat ?? x.center?.lat, lng: x.lon ?? x.center?.lon, score: sc.score, motivo_score: sc.motivo,
        };
      }).filter(a => a.nome);
      // junta com empresas que já vieram de planilha (mesmo nome na mesma cidade)
      const porNome = Object.fromEntries(itens.filter(i => i.fonte !== 'openstreetmap' && norm(i.cidade) === norm(cid)).map(i => [norm(i.nome), i]));
      const novos = [], completar = [];
      for (const a of achados) {
        const ex = porNome[norm(a.nome)];
        if (ex) completar.push({ id: ex.id, telefone: ex.telefone || a.telefone, site: ex.site || a.site, lat: ex.lat ?? a.lat, lng: ex.lng ?? a.lng, endereco: ex.endereco || a.endereco });
        else novos.push(a);
      }
      prog(85, 'Salvando…');
      for (let i = 0; i < novos.length; i += 200) await q(sb.from('crm_captacao').upsert(novos.slice(i, i + 200), { onConflict: 'fonte,fonte_id', ignoreDuplicates: false }));
      for (const c of completar) { const { id, ...resto } = c; await q(sb.from('crm_captacao').update(resto).eq('id', id)); }
      prog(100, `✓ ${achados.length} estabelecimentos em ${cid}/${est}` + (completar.length ? ` (${completar.length} completaram empresas da sua planilha)` : '') + '.');
      if (achados.length < 15 && !varredura) progresso.append(h('span', { class: 'dica' }, 'Poucos resultados nesse segmento. Tente a ', h('button', { type: 'button', class: 'link', onclick: () => buscar(true) }, 'Varredura completa'), ' ou importe uma planilha com CNPJs.'));
      estado.ver = 'novos'; estado.segmento = '';
      await carrega();
    } catch (err) { limpa(progresso).append(h('span', { class: 'msg' }, err.message)); }
    btBuscar.disabled = btVarrer.disabled = false;
  }

  // ---------- dados ----------
  async function carrega() {
    try {
      [itens, mercado] = await Promise.all([
        q(sb.from('crm_captacao').select('*').order('score', { ascending: false }).limit(5000)),
        q(sb.from('crm_mercado').select('*').limit(2000)).catch(() => []),
      ]);
    } catch (e) { return erroEm(lista, e); }
    seg.redesenha(); desenhaTudo();
  }

  function daCidade(i) { const c = norm(cidade.value); return (!uf.value || i.uf === uf.value) && (!c || norm(i.cidade) === c); }

  function desenhaTudo() { desenhaLocal(); desenha(); }

  // ---------- panorama do estado / cidade ----------
  function desenhaLocal() {
    limpa(painelLocal);
    const est = uf.value, cid = cidade.value.trim();
    if (!est) {
      const ufs = {}; itens.forEach(i => { ufs[i.uf] = (ufs[i.uf] || 0) + 1; });
      painelLocal.append(h('div', { class: 'cap-dica-inicio' }, h('strong', {}, 'Comece escolhendo o estado.'), ' O robô mostra as cidades, as empresas que você já tem e onde atacar primeiro.',
        Object.keys(ufs).length ? h('div', { class: 'chips' }, Object.entries(ufs).map(([u, n]) => h('button', { type: 'button', class: 'chip botao', onclick: async () => { uf.value = u; uf.onchange(); } }, NOMES_UF[u] || u, h('b', {}, n)))) : null));
      return;
    }
    const base = itens.filter(daCidade);
    if (!cid) {
      const porCid = {}; itens.filter(i => i.uf === est).forEach(i => { (porCid[i.cidade] ||= []).push(i); });
      const cids = Object.entries(porCid).sort((a, b) => b[1].length - a[1].length);
      painelLocal.append(h('div', { class: 'cap-painel' },
        h('header', {}, h('h2', {}, NOMES_UF[est]), h('small', {}, cids.length ? `${base.length} empresas na sua base` : 'Nenhuma empresa na base ainda: escolha uma cidade e rode o robô')),
        cids.length ? h('div', { class: 'cap-cidades' }, cids.slice(0, 8).map(([c, arr]) => h('button', { type: 'button', class: 'cap-cid', onclick: () => { cidade.value = c; cidade.onchange(); } },
          h('strong', {}, c), h('small', {}, `${arr.length} empresas · ${arr.filter(i => i.score >= 70 && !i.importado).length} quentes`),
          h('span', { class: 'nomes' }, arr.slice(0, 3).map(i => i.nome).join(' · '))))) : null));
      return;
    }
    // cidade escolhida: panorama de mercado + sugestões
    const mc = mercado.filter(m => norm(m.cidade) === norm(cid));
    const sugest = mc.map(m => {
      const pot = { Alta: 3, Média: 2, Media: 2, Baixa: 1 }[m.potencial] || 1;
      const estrut = m.ativas ? ((m.me || 0) + (m.epp || 0) + (m.demais || 0)) / m.ativas : .3;
      const cresc = m.ativas ? (m.novas_12m || 0) / m.ativas : 0;
      return { ...m, nota: Math.round(pot * 22 + estrut * 25 + Math.min(cresc, .5) * 30 + Math.log10((m.ativas || 1) + 1) * 6) };
    }).sort((a, b) => b.nota - a.nota);
    const quentes = base.filter(i => !i.importado && !i.descartado).sort((a, b) => b.score - a.score).slice(0, 6);
    const porSeg = {}; base.forEach(i => { porSeg[i.segmento] = (porSeg[i.segmento] || 0) + 1; });
    painelLocal.append(h('div', { class: 'cap-painel' },
      h('header', {}, h('h2', {}, `${cid} · ${est}`), h('small', {}, `${base.length} empresas na base` + (mc.length ? ` · panorama com ${mc.length} segmentos` : ''))),
      h('div', { class: 'cap-painel-grade' },
        h('section', {}, h('h3', {}, '🎯 Onde atacar primeiro'),
          sugest.length ? h('ol', { class: 'cap-sug' }, sugest.slice(0, 4).map(m => {
            const S = segmentoPorNome(m.segmento);
            return h('li', {}, h('div', {}, h('strong', {}, m.segmento), h('span', { class: 'tag', style: { '--c': m.potencial === 'Alta' ? '#0fc0ac' : m.potencial === 'Baixa' ? '#6f879b' : '#e0a43a' } }, m.potencial || '—')),
              h('small', {}, [m.ativas ? `${m.ativas} ativas` : null, m.novas_12m ? `${m.novas_12m} novas em 12 meses` : null, m.bairro_principal ? `forte em ${m.bairro_principal}` : null].filter(Boolean).join(' · ')),
              m.ideia_oferta ? h('p', {}, '💡 ', m.ideia_oferta) : null,
              h('div', { class: 'linha-btns' },
                h('button', { type: 'button', class: 'btn mini sec', onclick: () => { estado.segmento = S?.r || m.segmento; desenha(); lista.scrollIntoView({ behavior: 'smooth' }); } }, `Ver empresas (${porSeg[S?.r || m.segmento] || 0})`),
                S ? h('button', { type: 'button', class: 'btn mini pri', onclick: () => { seg.define([S.id]); buscar(false); } }, 'Buscar mais') : null));
          })) : h('p', { class: 'dica' }, Object.keys(porSeg).length
            ? 'Segmentos com mais empresas na base: ' + Object.entries(porSeg).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([s, n]) => `${s.split(',')[0]} (${n})`).join(', ') + '. Importe um levantamento (planilha) para ver potencial, crescimento e ideia de oferta por segmento.'
            : 'Rode a Varredura completa ou importe sua planilha de levantamento para o robô montar o panorama desta cidade.')),
        h('section', {}, h('h3', {}, '🔥 Empresas para contatar primeiro'),
          quentes.length ? h('ul', { class: 'mini-lista' }, quentes.map(i => h('li', {},
            h('span', { class: 'score', style: { background: corScore(i.score) } }, i.score),
            h('span', {}, i.nome, h('small', {}, ' · ' + (i.segmento || '').split(',')[0])),
            i.capital_social ? h('small', {}, moeda(i.capital_social)) : null,
            waLink(i.telefone) ? h('a', { class: 'btn mini wa', href: waLink(i.telefone, preenche(i)), target: '_blank', rel: 'noopener' }, 'WhatsApp') : null)))
            : h('p', { class: 'dica' }, 'Ainda sem empresas nesta cidade.')))));
  }

  // ---------- lista de resultados ----------
  function filtrados() {
    const t = norm(estado.busca);
    let v = itens.filter(i => daCidade(i) &&
      (estado.ver === 'todos' || (estado.ver === 'novos' ? !i.importado && !i.descartado : estado.ver === 'importados' ? i.importado : i.descartado)) &&
      (!estado.segmento || i.segmento === estado.segmento) &&
      (i.score ?? 0) >= estado.min && (!estado.soTel || i.telefone) && (!estado.soSemSite || !i.site) &&
      (!t || norm(i.nome + ' ' + (i.endereco || '') + ' ' + (i.cnpj || '')).includes(t)));
    if (estado.ordem === 'nome') v.sort((a, b) => a.nome.localeCompare(b.nome));
    else if (estado.ordem === 'capital') v.sort((a, b) => (b.capital_social || 0) - (a.capital_social || 0));
    else v.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    return v;
  }

  function desenha() {
    const base = itens.filter(daCidade);
    const vis = filtrados();
    limpa(resumo);
    if (base.length) {
      const tel = base.filter(i => i.telefone).length;
      resumo.append(
        kpi('Empresas', base.length, `${base.filter(i => i.importado).length} já em Clientes`),
        kpi('Potencial alto (70+)', base.filter(i => !i.importado && !i.descartado && i.score >= 70).length, 'contatar primeiro', 'pos'),
        kpi('Com telefone', tel, `${Math.round(tel / base.length * 100)}% · ${base.filter(i => i.cnpj).length} com CNPJ`),
        kpi('Sem site', base.filter(i => !i.site).length, 'oportunidade de site/sistema'));
    }
    limpa(filtros);
    const segsBase = [...new Set(base.map(i => i.segmento))].sort();
    if (base.length) filtros.append(
      h('input', { type: 'search', placeholder: 'Buscar nome, rua ou CNPJ…', value: estado.busca, 'aria-label': 'Buscar', oninput: e => { estado.busca = e.target.value; desenhaLista(); } }),
      sel('Segmento', estado.segmento, [['', 'Todos os segmentos'], ...segsBase.map(s => [s, s])], v => { estado.segmento = v; desenha(); }),
      sel('Mostrar', estado.ver, [['novos', 'A trabalhar'], ['importados', 'Já em Clientes'], ['descartados', 'Descartados'], ['todos', 'Todos']], v => { estado.ver = v; desenha(); }),
      sel('Score', String(estado.min), [['0', 'Qualquer score'], ['50', 'Score 50+'], ['70', 'Score 70+']], v => { estado.min = Number(v); desenha(); }),
      sel('Ordem', estado.ordem, [['score', 'Maior potencial'], ['capital', 'Maior capital'], ['nome', 'Nome A–Z']], v => { estado.ordem = v; desenha(); }),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: estado.soTel, onchange: e => { estado.soTel = e.target.checked; desenha(); } }), 'Com telefone'),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: estado.soSemSite, onchange: e => { estado.soSemSite = e.target.checked; desenha(); } }), 'Sem site'),
      h('span', { class: 'esp' }),
      h('button', { class: 'btn mini sec', type: 'button', onclick: () => exportarCSV(vis) }, '⬇ Planilha'));
    desenhaLista(vis);
    desenhaMapa(vis);
  }

  function desenhaLista(vis = filtrados()) {
    limpa(lista);
    estado.sel = new Set([...estado.sel].filter(id => vis.some(v => v.id === id)));
    atualizaBarraSel();
    if (!itens.filter(daCidade).length) return;
    if (!vis.length) { lista.append(h('p', { class: 'vazio' }, 'Nenhuma empresa com esses filtros.')); return; }
    lista.append(h('div', { class: 'cap-lista-topo' },
      h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: e => { vis.filter(i => !i.importado).forEach(i => e.target.checked ? estado.sel.add(i.id) : estado.sel.delete(i.id)); desenhaLista(vis); } }), `Selecionar todas (${vis.length})`)));
    lista.append(...vis.slice(0, 300).map(cartao));
    if (vis.length > 300) lista.append(h('p', { class: 'dica' }, `Mostrando 300 de ${vis.length}. Use os filtros para afinar.`));
  }

  function cartao(i) {
    const motivos = (i.motivo_score || '').split(' · ').filter(Boolean);
    const w = waLink(i.telefone, preenche(i));
    const mapsUrl = i.lat != null ? `https://www.google.com/maps/search/?api=1&query=${i.lat},${i.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(i.nome + ' ' + i.cidade + ' ' + i.uf)}`;
    const chk = h('input', { type: 'checkbox', checked: estado.sel.has(i.id), disabled: i.importado, 'aria-label': 'Selecionar ' + i.nome, onchange: e => { e.target.checked ? estado.sel.add(i.id) : estado.sel.delete(i.id); atualizaBarraSel(); } });
    const fonte = { openstreetmap: 'mapa aberto', planilha: 'sua planilha' }[i.fonte] || i.fonte;
    return h('article', { class: 'cap-card' + (i.importado ? ' importado' : '') + (i.descartado ? ' descartado' : ''), 'data-id': i.id, onmouseenter: () => destaca(i.id) },
      h('div', { class: 'cap-score', style: { '--c': corScore(i.score) } }, h('b', {}, i.score ?? '—'), h('small', {}, rotuloScore(i.score))),
      h('div', { class: 'cap-info' },
        h('div', { class: 'cap-nome' }, chk, h('strong', {}, i.nome),
          i.importado ? h('span', { class: 'tag', style: { '--c': '#0fc0ac' } }, 'em Clientes') : null,
          i.descartado ? h('span', { class: 'tag' }, 'descartado') : null,
          i.situacao && i.situacao !== 'ATIVA' ? h('span', { class: 'tag', style: { '--c': '#e2654f' } }, i.situacao.toLowerCase()) : null),
        h('small', { class: 'cap-sub' }, [(i.segmento || '').split(',')[0], i.endereco || i.bairro, i.cidade].filter(Boolean).join(' · ')),
        (i.cnpj || i.porte || i.capital_social || i.cnae) ? h('small', { class: 'cap-sub' }, [i.cnpj ? 'CNPJ ' + i.cnpj : null, i.porte, i.capital_social ? 'capital ' + moeda(i.capital_social) : null, i.cnae].filter(Boolean).join(' · ')) : null,
        i.observacao ? h('small', { class: 'cap-obs' }, '📝 ', i.observacao) : null,
        h('div', { class: 'cap-motivos' }, motivos.map(m => h('span', { class: 'motivo ' + (m.startsWith('+') ? 'mais' : m.startsWith('−') ? 'menos' : '') }, m.replace(/^[+−]\s*/, '')))),
        h('div', { class: 'cap-contato' },
          i.telefone ? h('span', {}, '📞 ', i.telefone) : h('span', { class: 'dica' }, 'sem telefone'),
          i.email ? h('a', { href: 'mailto:' + i.email }, '✉ ', i.email) : null,
          i.site ? h('a', { href: /^https?:/.test(i.site) ? i.site : 'https://' + i.site, target: '_blank', rel: 'noopener noreferrer' }, '🌐 site') : h('span', { class: 'oport' }, 'sem site'),
          i.instagram ? h('a', { href: igLink(i.instagram), target: '_blank', rel: 'noopener' }, '📷 @', igUser(i.instagram)) : null,
          h('small', { class: 'dica' }, 'fonte: ' + fonte))),
      h('div', { class: 'cap-acoes' },
        w ? h('a', { class: 'btn mini wa', href: w, target: '_blank', rel: 'noopener', title: 'Abre o WhatsApp com a mensagem de primeiro contato' }, 'WhatsApp') : null,
        i.telefone ? h('a', { class: 'btn mini sec', href: 'tel:' + i.telefone.replace(/[^\d+]/g, '') }, 'Ligar') : null,
        h('a', { class: 'btn mini sec', href: mapsUrl, target: '_blank', rel: 'noopener', title: 'Ver no Google Maps (avaliações, fotos, telefone)' }, 'Maps'),
        i.cnpj && !i.enriquecido ? h('button', { class: 'btn mini sec', type: 'button', title: 'Busca telefone, porte e endereço no cadastro público de CNPJ', onclick: () => completarReceita([i]) }, 'Receita') : null,
        !i.importado ? h('button', { class: 'btn mini pri', type: 'button', onclick: () => importar([i.id]) }, 'Importar') : null,
        !i.importado ? h('button', { class: 'btn mini sec', type: 'button', title: i.descartado ? 'Voltar para a lista' : 'Sem perfil ou já contatado', onclick: () => descartar([i.id], !i.descartado) }, i.descartado ? 'Restaurar' : 'Descartar') : null));
  }

  function atualizaBarraSel() {
    const n = estado.sel.size;
    barraSel.hidden = !n; limpa(barraSel);
    if (!n) return;
    barraSel.append(h('strong', {}, `${n} selecionada(s)`), h('span', { class: 'esp' }),
      h('button', { class: 'btn sec', type: 'button', onclick: () => descartar([...estado.sel], true) }, 'Descartar'),
      h('button', { class: 'btn sec', type: 'button', onclick: () => completarReceita(itens.filter(i => estado.sel.has(i.id))) }, 'Completar pela Receita'),
      h('button', { class: 'btn sec', type: 'button', onclick: mensagemLote }, 'Mensagem para todas'),
      h('button', { class: 'btn pri', type: 'button', onclick: () => importar([...estado.sel]) }, 'Importar para Clientes'));
  }

  async function desenhaMapa(vis) {
    const comPonto = vis.filter(i => i.lat != null);
    if (!comPonto.length) { caixaMapa.hidden = true; return; }
    try { await carregaLeaflet(); } catch { caixaMapa.hidden = true; return; }
    caixaMapa.hidden = false;
    if (!mapa) {
      mapa = L.map(caixaMapa).setView([-20.4697, -54.6201], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa);
      grupo = L.layerGroup().addTo(mapa);
    }
    grupo.clearLayers(); marcadores = {};
    const pts = [];
    for (const i of comPonto.slice(0, 800)) {
      const m = L.circleMarker([i.lat, i.lng], { radius: 7, color: '#03233f', weight: 1, fillColor: corScore(i.score), fillOpacity: .9 }).bindTooltip(`${i.nome} · ${i.score}`);
      m.on('click', () => { const c = lista.querySelector(`[data-id="${i.id}"]`); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.add('pisca'); setTimeout(() => c.classList.remove('pisca'), 1200); } });
      grupo.addLayer(m); marcadores[i.id] = m; pts.push([i.lat, i.lng]);
    }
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
    if (!sel.length) { toast('Nenhuma selecionada tem telefone.', 'erro'); return; }
    const txt = h('textarea', { rows: 5 }); txt.value = MSG_PADRAO;
    const ul = h('ul', { class: 'mini-lista' });
    const monta = () => limpa(ul).append(...sel.map(i => h('li', {}, h('span', {}, i.nome), h('a', { class: 'btn mini wa', href: waLink(i.telefone, preenche(i, txt.value)), target: '_blank', rel: 'noopener' }, 'Abrir WhatsApp'))));
    txt.oninput = monta; monta();
    modal('Mensagem de primeiro contato', h('div', { class: 'form' },
      h('label', {}, 'Texto ({empresa}, {cidade} e {meu_nome} são trocados sozinhos)', txt),
      h('p', { class: 'dica' }, 'Envie uma por uma, revisando cada conversa. Disparo em massa pode bloquear o número no WhatsApp.'),
      ul, h('div', { class: 'linha-btns' }, h('span', { class: 'esp' }), h('button', { class: 'btn sec', type: 'button', onclick: () => copia(txt.value) }, 'Copiar texto'))), { largo: true });
  }

  async function importar(ids) {
    const sel = itens.filter(i => ids.includes(i.id) && !i.importado);
    if (!sel.length) return;
    await q(sb.from('crm_clientes').insert(sel.map(i => ({
      nome: i.nome, empresa: i.nome, segmento: i.segmento, cidade: i.cidade, uf: i.uf, bairro: i.bairro || i.endereco,
      telefone: i.telefone, email: i.email, site: i.site, instagram: i.instagram, origem: 'Robô de captação', status: 'lead', score: i.score, lat: i.lat, lng: i.lng,
      responsavel: ctx.membro?.email || null,
      observacoes: [i.cnpj ? 'CNPJ ' + i.cnpj : null, i.porte, i.capital_social ? 'Capital ' + moeda(i.capital_social) : null, i.observacao, 'Score: ' + (i.motivo_score || '')].filter(Boolean).join(' · '),
    }))));
    await q(sb.from('crm_captacao').update({ importado: true, descartado: false }).in('id', sel.map(i => i.id)));
    limpaCacheClientes();
    sel.forEach(i => estado.sel.delete(i.id));
    toast(`${sel.length} empresa(s) em Clientes, com você como responsável.`);
    await carrega();
  }

  async function descartar(ids, valor) {
    await q(sb.from('crm_captacao').update({ descartado: valor }).in('id', ids));
    ids.forEach(id => estado.sel.delete(id));
    await carrega();
  }

  // ---------- Receita Federal (cadastro público de CNPJ) ----------
  async function completarReceita(lista0) {
    const alvo = (lista0 || itens.filter(i => daCidade(i) && i.cnpj && !i.enriquecido)).filter(i => soDig(i.cnpj).length === 14);
    if (!alvo.length) { toast(lista0 ? 'Sem CNPJ para consultar.' : 'Nenhuma empresa com CNPJ pendente nesta cidade. Importe uma planilha com CNPJs.', 'erro'); return; }
    progresso.hidden = false;
    let ok = 0, falha = 0;
    for (const [n, i] of alvo.entries()) {
      limpa(progresso).append(h('div', { class: 'cap-barra' }, h('i', { style: { width: ((n + 1) / alvo.length * 100) + '%' } })), h('span', {}, `Consultando a Receita: ${n + 1} de ${alvo.length} (${i.nome})…`));
      try {
        const r = await fetch('https://brasilapi.com.br/api/cnpj/v1/' + soDig(i.cnpj));
        if (r.status === 429) { await espera(5000); continue; }
        if (!r.ok) { falha++; await q(sb.from('crm_captacao').update({ enriquecido: true }).eq('id', i.id)); continue; }
        const d = await r.json();
        const mei = d.opcao_pelo_mei || /MEI/i.test(d.porte || '');
        const tel = d.ddd_telefone_1 ? formataTel(d.ddd_telefone_1) : null;
        const upd = {
          enriquecido: true, telefone: i.telefone || tel, porte: mei ? 'MEI' : (d.porte || null), capital_social: d.capital_social ?? i.capital_social,
          cnae: d.cnae_fiscal_descricao || null, situacao: d.descricao_situacao_cadastral || null,
          email: i.email || (!mei && d.email ? String(d.email).toLowerCase() : null), // MEI: e-mail costuma ser pessoal, não guardamos
          endereco: i.endereco || [[d.descricao_tipo_de_logradouro, d.logradouro].filter(Boolean).join(' '), d.numero, d.bairro].filter(Boolean).join(', ') || null,
          bairro: i.bairro || d.bairro || null,
          nome: i.nome || d.nome_fantasia || d.razao_social,
        };
        const S = segmentoPorNome(i.segmento);
        const pot = mercado.find(m => norm(m.cidade) === norm(i.cidade) && segmentoPorNome(m.segmento)?.id === S?.id)?.potencial;
        const sc = scoreCaptacao({ phone: upd.telefone, website: i.site, name: i.nome }, S?.id, { porte: upd.porte, capital_social: upd.capital_social, potencial: pot, situacao: upd.situacao });
        upd.score = sc.score; upd.motivo_score = sc.motivo;
        await q(sb.from('crm_captacao').update(upd).eq('id', i.id));
        ok++;
      } catch (e) { console.warn(e); falha++; }
      await espera(700); // respeita o limite do serviço público
    }
    limpa(progresso).append(h('span', {}, `✓ ${ok} empresa(s) completada(s) com dados da Receita` + (falha ? `, ${falha} não encontrada(s)` : '') + '.'));
    await carrega();
  }

  // ---------- importar planilha de levantamento ----------
  async function importarPlanilha() {
    const arq = h('input', { type: 'file', accept: '.xlsx,.xls,.csv' });
    const ufI = h('select', {}, UFS.map(u => h('option', { value: u }, u))); ufI.value = uf.value || 'SC';
    const cidI = h('input', { placeholder: 'Cidade das empresas da planilha', value: cidade.value || '' });
    const previa = h('div', { class: 'dica' }, 'Aceita a planilha de levantamento (abas de segmentos, maiores empresas, condomínios) ou qualquer lista com colunas como Empresa/Nome, Segmento, CNPJ, Telefone, Bairro, Capital social.');
    const botao = h('button', { class: 'btn pri', type: 'button', disabled: true }, 'Importar');
    let lido = null;
    // tenta descobrir a cidade pelo nome do arquivo ou título da planilha
    arq.onchange = async () => {
      const f = arq.files[0]; if (!f) return;
      limpa(previa).append('Lendo…');
      try {
        lido = await lerPlanilha(f);
        if (lido.cidade) cidI.value = lido.cidade;
        if (lido.uf) ufI.value = lido.uf;
        limpa(previa).append(h('strong', {}, `${lido.empresas.length} empresas/condomínios`), ` e ${lido.mercado.length} segmentos com panorama de mercado.`,
          lido.total ? h('div', {}, `Total de empresas ativas informado: ${lido.total}`) : null,
          h('ul', {}, Object.entries(lido.empresas.reduce((a, e) => { a[e.segmento] = (a[e.segmento] || 0) + 1; return a; }, {})).slice(0, 12).map(([s, n]) => h('li', {}, `${s}: ${n}`))));
        botao.disabled = false;
      } catch (e) { console.error(e); limpa(previa).append(h('span', { class: 'msg' }, 'Não consegui ler: ' + e.message)); }
    };
    const m = modal('Importar planilha de levantamento', h('div', { class: 'form' },
      h('label', {}, 'Arquivo (.xlsx ou .csv)', arq),
      h('div', { class: 'grade-form' }, h('label', {}, 'Cidade', cidI), h('label', {}, 'UF', ufI)),
      previa, h('div', { class: 'linha-btns' }, h('span', { class: 'esp' }), botao)), { largo: true });
    botao.onclick = async () => {
      const cid = cidI.value.trim(), est = ufI.value;
      if (!cid) { toast('Informe a cidade.', 'erro'); return; }
      botao.disabled = true; botao.textContent = 'Importando…';
      try {
        // panorama de mercado (substitui o da mesma cidade)
        if (lido.mercado.length) {
          await q(sb.from('crm_mercado').delete().eq('cidade', cid).eq('uf', est));
          await q(sb.from('crm_mercado').insert(lido.mercado.map(r => ({ ...r, cidade: cid, uf: est }))));
        }
        mercado = await q(sb.from('crm_mercado').select('*'));
        const potDe = segNome => mercado.find(x => norm(x.cidade) === norm(cid) && norm(x.segmento) === norm(segNome))?.potencial;
        // empresas: junta com o que já existe (CNPJ ou mesmo nome na cidade)
        const existentes = itens.filter(i => norm(i.cidade) === norm(cid));
        const porCnpj = Object.fromEntries(existentes.filter(i => i.cnpj).map(i => [soDig(i.cnpj), i]));
        const porNome = Object.fromEntries(existentes.map(i => [norm(i.nome), i]));
        let novos = 0, atual = 0;
        const inserir = [];
        for (const e of lido.empresas) {
          const S = segmentoPorNome(e.segmento);
          const sc = scoreCaptacao({ phone: e.telefone, website: e.site, name: e.nome }, S?.id, { capital_social: e.capital_social, potencial: potDe(e.segmento), porte: e.porte });
          const reg = { ...e, segmento: S?.r || e.segmento || 'Outros comércios e serviços', cidade: cid, uf: est, score: sc.score, motivo_score: sc.motivo };
          const ex = (e.cnpj && porCnpj[soDig(e.cnpj)]) || porNome[norm(e.nome)];
          if (ex) {
            const upd = {}; for (const [k, v] of Object.entries(reg)) if (v != null && v !== '' && (ex[k] == null || ex[k] === '' || ['score', 'motivo_score', 'segmento', 'observacao', 'capital_social'].includes(k))) upd[k] = v;
            await q(sb.from('crm_captacao').update(upd).eq('id', ex.id)); atual++;
          } else {
            inserir.push({ ...reg, fonte: 'planilha', fonte_id: e.cnpj ? 'cnpj:' + soDig(e.cnpj) : 'nome:' + norm(cid) + ':' + norm(e.nome) }); novos++;
          }
        }
        for (let i = 0; i < inserir.length; i += 200) await q(sb.from('crm_captacao').upsert(inserir.slice(i, i + 200), { onConflict: 'fonte,fonte_id', ignoreDuplicates: false }));
        m.fecha();
        uf.value = est; sessionStorage.setItem('capUf', est); await carregaCidades(); cidade.value = cid; sessionStorage.setItem('capCidade', cid);
        toast(`${novos} empresas novas, ${atual} atualizadas e ${lido.mercado.length} segmentos no panorama.`);
        await carrega();
        if (inserir.some(e => e.cnpj)) toast('Dica: use "Completar pela Receita" para buscar telefone e porte pelo CNPJ.');
      } catch (e) { console.error(e); toast(e.message, 'erro'); botao.disabled = false; botao.textContent = 'Importar'; }
    };
  }

  function exportarCSV(vis) {
    const cols = ['score', 'nome', 'segmento', 'cnpj', 'porte', 'capital_social', 'endereco', 'bairro', 'cidade', 'uf', 'telefone', 'email', 'site', 'motivo_score', 'fonte'];
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '﻿' + [cols.join(';'), ...vis.map(i => cols.map(c => esc(i[c])).join(';'))].join('\n');
    h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `leads-${(cidade.value || 'todas').replace(/\s+/g, '-')}-${new Date().toLocaleDateString('sv-SE')}.csv` }).click();
  }

  await carregaCidades();
  await carrega();
}

// ---------- leitura da planilha (SheetJS, carregado só quando precisa) ----------
let xlsxPronto = null;
function carregaXLSX() {
  if (window.XLSX) return Promise.resolve();
  return xlsxPronto ||= new Promise((ok, falha) => {
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    s.onload = ok; s.onerror = () => falha(new Error('não consegui carregar o leitor de planilhas')); document.head.append(s);
  });
}

async function lerPlanilha(arquivo) {
  await carregaXLSX();
  const wb = XLSX.read(await arquivo.arrayBuffer(), { type: 'array' });
  const out = { empresas: [], mercado: [], cidade: null, uf: null, total: null };
  const chave = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  for (const nomeAba of wb.SheetNames) {
    const linhas = XLSX.utils.sheet_to_json(wb.Sheets[nomeAba], { header: 1, raw: true, defval: null });
    // título do tipo "Itapoá (SC) – empresas ativas | 7262"
    for (const l of linhas.slice(0, 5)) {
      const t = String(l?.[0] || ''); const mm = t.match(/^(.+?)\s*\((\w{2})\)/);
      if (mm && !out.cidade) { out.cidade = mm[1].trim(); out.uf = mm[2].toUpperCase(); if (typeof l[1] === 'number') out.total = l[1]; }
    }
    // acha a linha de cabeçalho
    const iCab = linhas.findIndex(l => (l || []).some(c => /^(empresa|nome|condom[ií]nio|raz[aã]o social|nome fantasia)$/i.test(String(c || '').trim()) || (/^segmento$/i.test(String(c || '').trim()) && (l || []).some(x => /potencial|ativas/i.test(String(x || ''))))));
    if (iCab < 0) continue;
    const cab = linhas[iCab].map(c => chave(c));
    const col = (...nomes) => { for (const n of nomes) { const e = cab.indexOf(n); if (e >= 0) return e; } return cab.findIndex(c => nomes.some(n => c.startsWith(n))); };
    const ehMercado = col('potencial') >= 0 && col('ativas') >= 0;
    for (const l of linhas.slice(iCab + 1)) {
      if (!l || l.every(c => c == null || c === '')) continue;
      const v = i => (i >= 0 ? l[i] : null);
      const num = x => (x == null || x === '' || String(x).startsWith('=')) ? null : Number(String(x).replace(/[^\d.,-]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.')) || null;
      if (ehMercado) {
        const segNome = v(col('segmento')); if (!segNome) continue;
        out.mercado.push({ segmento: String(segNome).trim(), potencial: v(col('potencial')) || null, ativas: num(v(col('ativas'))), novas_12m: num(v(col('novas'))),
          ideia_oferta: v(col('ideia')) || null, mei: num(v(col('mei'))), me: num(v(col('me'))), epp: num(v(col('epp'))), demais: num(v(col('demais'))),
          idade_media: num(v(col('idade'))), bairro_principal: v(col('bairro')) || null });
      } else {
        const iNome = col('empresa', 'nome_fantasia', 'nome', 'razao_social', 'condominio');
        const nome = v(iNome); if (!nome) continue;
        const cnpj = v(col('cnpj'));
        const ehCondo = /condom/i.test(nomeAba) || cab[iNome] === 'condominio';
        out.empresas.push({
          nome: String(nome).trim(), segmento: ehCondo ? 'Condomínios' : (v(col('segmento')) || nomeAba),
          cnpj: cnpj ? String(cnpj).trim() : null, capital_social: num(v(col('capital'))), bairro: v(col('bairro')) || null,
          telefone: v(col('telefone', 'fone', 'whatsapp', 'celular')) ? String(v(col('telefone', 'fone', 'whatsapp', 'celular'))) : null,
          email: v(col('email', 'e_mail')) || null, site: v(col('site')) || null, endereco: v(col('endereco', 'logradouro')) || null,
          porte: v(col('porte')) || null, observacao: v(col('observacao', 'obs')) || null,
        });
      }
    }
  }
  if (!out.empresas.length && !out.mercado.length) throw new Error('não achei colunas como "Empresa", "Nome" ou "Segmento".');
  return out;
}

function formataTel(t) { const d = String(t).replace(/\D/g, ''); return d.length >= 10 ? `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` : t; }
function rotuloScore(s) { return s >= 70 ? 'quente' : s >= 50 ? 'morno' : s >= 30 ? 'frio' : 'gelado'; }
function kpi(rot, val, sub, cls = '') { return h('div', { class: 'kpi ' + cls }, h('small', {}, rot), h('strong', {}, val), h('span', {}, sub)); }
function sel(rot, valor, ops, onchange) {
  const s = h('select', { 'aria-label': rot, onchange: e => onchange(e.target.value) }, ops.map(([v, r]) => h('option', { value: v }, r)));
  s.value = valor; return s;
}
