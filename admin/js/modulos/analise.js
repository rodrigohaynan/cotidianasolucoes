// Análise da semana: o robô confere os posts dos últimos 7 dias de cada cliente e aponta o que deixa o perfil
// com cara de amador (visual repetido, texto demais na arte, sem foto real, poucos vídeos...) e o que fazer na
// próxima semana. Só regras, sem custo. Referência de visual profissional: feed da ASPRA-MS (dez/2026).
import { sb, q } from '../supa.js';
import { h, limpa, carregando, erroEm } from '../ui.js';
import { carregaMarcas } from '../noticias/marcas.js';
import { confere } from '../noticias/legenda.js';
import { MODELOS_POST, proximaData, diasAte, serveParaMarca } from '../noticias/modelos.js';
import { eAspra } from '../noticias/marcas.js';

const DIA = 864e5;
const nomeVisual = { editorial: 'Editorial com foto', marca: 'Padrão da marca', foto: 'Foto + título', faixa: 'Foto + faixa', texto: 'Só texto', nota: 'Nota oficial' };

// Regras do visual profissional (o que separa o amador do profissional, de forma suave)
export const REGRAS = [
  'Uma ideia por post: título de até 8 palavras na arte; o resto vai na legenda.',
  'Foto real (equipe, sede, evento, produto) sempre que existir; ilustração gerada só em último caso.',
  'No máximo 2 fontes e 2 cores da marca + 1 cor de destaque por arte.',
  'Logo pequeno e sempre no mesmo lugar; assinatura discreta no rodapé.',
  'Espaço livre: se tudo está grande, nada se destaca. Tire ícones, selos e enfeites que não dizem nada.',
  'Alternar formatos na semana: feed, carrossel e pelo menos 2 reels.',
  'Vídeo: gancho nos 3 primeiros segundos e legenda na tela.',
];

export function analisa(posts, artes, marca, hoje = new Date(), semanas = []) {
  const ini = new Date(hoje.getTime() - 7 * DIA);
  const sem = posts.filter(p => new Date(p.criado_em || p.atualizado_em || 0) >= ini);
  const pes = artes.filter(a => new Date(a.criado_em || 0) >= ini);
  // peças da Semana de mídias (story e reels) desta semana e da próxima
  const seg = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.toLocaleDateString('sv-SE'); };
  const esta = seg(hoje), proxSeg = seg(new Date(hoje.getTime() + 7 * DIA));
  const pecas = s => (s?.dias || []).flatMap(d => Object.values(d.slots || {}));
  const semEsta = semanas.find(s => s.semana === esta), semProx = semanas.find(s => s.semana === proxSeg);
  const pecasEsta = pecas(semEsta), aprovEsta = pecasEsta.filter(p => p.status === 'aprovado').length;
  const total = sem.length + pes.length + aprovEsta;
  const achados = []; let nota = 100;
  const add = (tipo, txt, dica, peso, link) => { achados.push({ tipo, txt, dica, link }); nota -= peso; };
  const L = { semana: ['#/midia/semana', 'Abrir a Semana'], padrao: ['#/midia/padrao', 'Ver modelos'], reels: ['#/midia/padrao', 'Modelos de reels'], fila: ['#/midia/fila', 'Abrir a fila'], noticias: ['#/midia/noticias', 'Abrir o editor'] };

  if (!total && !pecasEsta.length) { add('erro', 'Nenhum post nos últimos 7 dias.', 'Monte a semana em "Semana de mídias": 6 dias com story e reels, as datas entram sozinhas.', 45, L.semana); }
  else if (!total) add('aviso', `Semana montada (${pecasEsta.length} peças), mas nada aprovado ainda.`, 'Envie para aprovação ou cobre quem aprova. Sem aprovação, nada vai ao ar.', 20, L.semana);
  else if (total < 4) add('aviso', `Só ${total} post${total > 1 ? 's' : ''} na semana.`, 'O ideal é de 4 a 6 por semana, com regularidade (mesmo horário).', 15);

  const vis = {}; for (const p of sem) { const v = p.modelo === 'marca' ? 'marca:' + (p.variacao || 'ondas') : p.modelo || 'texto'; vis[v] = (vis[v] || 0) + 1; }
  const [maisV, qtV] = Object.entries(vis).sort((a, b) => b[1] - a[1])[0] || [];
  if (sem.length >= 3 && qtV / sem.length >= 0.6) add('aviso', `Visual repetido: ${Math.round(qtV / sem.length * 100)}% dos posts no mesmo layout (${nomeVisual[maisV.split(':')[0]] || maisV}).`, 'Use "Visual: automático" ou alterne Editorial com foto, Padrão da marca e Nota.', 12);

  const semFoto = sem.filter(p => !p.imagem && !p.fundo && p.modelo !== 'nota');
  if (sem.length >= 2 && semFoto.length / sem.length > 0.5) add('aviso', `${semFoto.length} de ${sem.length} posts sem foto real.`, 'Peça ao cliente fotos da equipe, sede, eventos ou produtos. Foto real passa mais confiança que arte só com texto.', 12);

  const longos = sem.filter(p => String(p.titulo_arte || p.titulo || '').split(/\s+/).length > 10 && p.modelo !== 'nota');
  if (longos.length) add('aviso', `${longos.length} arte${longos.length > 1 ? 's' : ''} com título longo demais.`, 'Na arte, até 8 palavras. O texto completo fica na legenda.', 6 * Math.min(3, longos.length));

  const legRuim = sem.filter(p => p.legenda && !confere(p.legenda).ok);
  if (legRuim.length) add('aviso', `${legRuim.length} legenda${legRuim.length > 1 ? 's' : ''} fora do limite do Instagram (tamanho ou mais de 5 hashtags).`, 'Abra o post e clique em "Refazer legenda".', 8, L.fila);

  const videos = sem.filter(p => p.formato === 'story' || /^reels|^story/.test(p.modelo_post || ''));
  const nVideos = videos.length + aprovEsta;
  if (total >= 3 && nVideos < 2) add('aviso', `Só ${nVideos} reels/story na semana.`, 'Reels é o que mais alcança gente nova. Use os modelos de "Reels e stories": eles já vêm com roteiro.', 10, L.reels);
  const ajustes = pecasEsta.filter(p => p.status === 'ajustes' || p.status === 'recusado').length;
  if (ajustes) add('aviso', `${ajustes} peça${ajustes > 1 ? 's' : ''} da semana com ajuste pedido ou recusada.`, 'Refaça na Semana de mídias e reenvie: o cliente já disse o que quer.', 8, L.semana);
  if (hoje.getDay() >= 4 && !semProx) add('info', 'A próxima semana ainda não foi montada.', 'Monte até sexta para o cliente aprovar com calma no fim de semana.', 4, L.semana);

  // repetição: o mesmo modelo usado duas vezes em 30 dias
  const ult30 = posts.filter(p => p.modelo_post && hoje - new Date(p.criado_em || 0) < 30 * DIA && p.status !== 'recusada');
  const vezes = {}; for (const p of ult30) vezes[p.modelo_post] = (vezes[p.modelo_post] || 0) + 1;
  const rep = Object.values(vezes).filter(n => n > 1).length;
  if (rep) add('aviso', `${rep} modelo${rep > 1 ? 's' : ''} repetido${rep > 1 ? 's' : ''} nos últimos 30 dias.`, 'Troque o visual ou o formato: em Posts padrão os modelos já usados aparecem por último, com a data.', 6, ['#/midia/padrao', 'Ver modelos']);
  const pend = [...sem, ...pes].filter(p => p.status === 'aguardando');
  const velhos = pend.filter(p => hoje - new Date(p.atualizado_em || p.criado_em || 0) > 2 * DIA);
  if (velhos.length) add('aviso', `${velhos.length} post${velhos.length > 1 ? 's' : ''} parado${velhos.length > 1 ? 's' : ''} há mais de 2 dias esperando aprovação.`, 'Cobre quem aprova pelo WhatsApp (botão na Semana de mídias).', 8, L.fila);

  const doCliente = MODELOS_POST.filter(m => m.quando && serveParaMarca(m, marca));
  const prox = doCliente.map(m => ({ m, d: proximaData(m, hoje) })).map(x => ({ ...x, n: diasAte(x.d, hoje) })).filter(x => x.n >= 0 && x.n <= 10)
    .filter(x => !posts.some(p => p.modelo_post === x.m.id && hoje - new Date(p.criado_em || 0) < 30 * DIA));
  for (const x of prox.slice(0, 4)) add('info', `${x.m.nome} em ${x.n === 0 ? 'hoje' : x.n + ' dia' + (x.n > 1 ? 's' : '')} e ainda sem post.`, 'Em Posts padrão o modelo já está pronto com a marca do cliente.', 2, L.padrao);

  if (achados.every(a => a.tipo === 'info') && total) achados.unshift({ tipo: 'ok', txt: 'Semana bem equilibrada: frequência, formatos e visual variados.', dica: 'Mantenha e teste um horário novo para comparar o alcance.' });
  return { nota: Math.max(0, Math.round(nota)), total, sem, videos: nVideos, planejadas: pecasEsta.length, achados };
}

export async function render(el) {
  const sel = h('select', { 'aria-label': 'Cliente', onchange: () => pinta() });
  const corpo = h('div', { class: 'an-corpo' });
  el.append(
    h('p', { class: 'dica ps-intro' }, 'Toda semana o robô confere os posts de cada cliente e aponta o que deixa o perfil com cara de amador e o que fazer na próxima semana. Usa os posts feitos aqui no painel; os números do Instagram (alcance, curtidas) entram quando a conta do cliente for conectada.'),
    h('div', { class: 'cartao' }, h('div', { class: 'ps-linha' }, h('label', { class: 'ps-marca' }, 'Cliente', sel))),
    corpo);
  let marcas = [], posts = [], artes = [], semanas = [];
  function pinta() {
    const mc = marcas.find(m => m.id === sel.value) || marcas[0] || {};
    sessionStorage.setItem('midia-marca', mc.id || '');
    const r = analisa(posts.filter(p => p.marca_id === mc.id || p.marca_nome === mc.nome), artes.filter(a => a.marca_id === mc.id || a.marca_nome === mc.nome), mc, new Date(), semanas.filter(s => s.marca_id === mc.id || s.marca_nome === mc.nome));
    const cor = r.nota >= 80 ? '#0fc0ac' : r.nota >= 55 ? '#e0a43a' : '#e2654f';
    limpa(corpo).append(
      h('div', { class: 'an-topo' },
        h('div', { class: 'cartao an-nota', style: { '--c': cor } }, h('b', {}, String(r.nota)), h('small', {}, 'nota da semana')),
        h('div', { class: 'cartao an-num' }, h('b', {}, String(r.total)), h('small', {}, 'posts em 7 dias')),
        h('div', { class: 'cartao an-num' }, h('b', {}, String(r.videos)), h('small', {}, 'reels e stories')),
        h('div', { class: 'cartao an-num' }, h('b', {}, String(r.planejadas)), h('small', {}, 'peças na Semana'))),
      h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'O que melhorar')),
      h('div', { class: 'an-lista' }, r.achados.map(a => h('div', { class: 'cartao an-item ' + a.tipo }, h('strong', {}, a.txt), h('small', {}, a.dica), a.link ? h('a', { class: 'btn mini sec', href: a.link[0] }, a.link[1]) : null))),
      h('div', { class: 'ps-hist-topo' }, h('h2', {}, 'Regras do visual profissional')),
      h('ol', { class: 'cartao an-regras' }, REGRAS.map(t => h('li', {}, t))),
      h('div', { class: 'linha-btns' }, h('a', { class: 'btn pri', href: '#/midia/semana' }, 'Montar a próxima semana'), h('a', { class: 'btn sec', href: '#/midia/padrao' }, 'Ver modelos')));
  }
  carregando(corpo);
  try {
    [marcas, posts, artes, semanas] = await Promise.all([carregaMarcas(), q(sb.from('crm_noticias').select('*').order('criado_em', { ascending: false }).limit(300)).catch(() => []),
      q(sb.from('crm_artes').select('id,marca_id,marca_nome,status,criado_em,atualizado_em').order('criado_em', { ascending: false }).limit(200)).catch(() => []),
      q(sb.from('crm_midia_semanas').select('*').order('semana', { ascending: false }).limit(60)).catch(() => [])]);
    sel.append(...marcas.map(m => h('option', { value: m.id }, m.nome)));
    const salva = sessionStorage.getItem('midia-marca'); if (marcas.some(m => m.id === salva)) sel.value = salva;
    pinta();
  } catch (e) { erroEm(el, e); }
}
