// Robô de pedidos de post: do texto do cliente até o post pronto (arte + legenda + registro para a fila).
// Mesmo código no painel (navegador) e no robô do WhatsApp (servidor).
import { entendePedido, ePedido } from './pedido.js';
import { extrai, legenda as legendaPesar } from '../pesar/extrai.js';
import { desenhaArte } from '../pesar/arte.js';
import { desenhaNoticia } from '../noticias/arte.js';
import { MODELOS_POST } from '../noticias/modelos.js';
import { travado, layoutDoTipo, grauFumaca, transparencia } from '../noticias/padrao-fixo.js';
import { geraLegenda, primeiraFrase } from '../noticias/legenda.js';

export { ePedido };

// opts: { texto, marca, logo, imagem, novoCanvas(w,h), hoje }
// devolve { pedido, tabela, registro, legenda, artes: { feed: canvas, story?: canvas } }
export function gerarPost({ texto, marca = {}, logo = null, imagem = null, novoCanvas, hoje = new Date() }) {
  const pedido = entendePedido(texto, marca, { hoje });
  const artes = {};
  if (pedido.tipo === 'pesar') {
    const dados = extrai(texto, { hoje });
    for (const f of ['feed', 'story']) artes[f] = desenhaArte({ canvas: novoCanvas(10, 10), formato: f, dados, marca, logo, foto: imagem, novoCanvas });
    const leg = legendaPesar(dados, marca);
    const falta = { nome: 'nome', velorio_local: 'local do velório', sepult_local: 'local do sepultamento' };
    pedido.faltando = dados.faltando.map(k => falta[k]);
    pedido.titulo = 'Nota de pesar: ' + ([dados.graduacao, dados.nome].filter(Boolean).join(' ') || '…');
    return { pedido, tabela: 'crm_artes', legenda: leg, artes,
      registro: { marca_id: marca.id || null, marca_nome: marca.nome || '', nome: dados.nome || 'Sem nome', dados, mensagem: texto, legenda: leg,
        estilo: marca.estilo || 'sobrio', simbolo: marca.simbolo || 'ramo', faixa: !!marca.faixa, ajuste: { zoom: 1, x: 0, y: 0, pb: false } } };
  }
  // padrão de agência: nota vira comunicado sóbrio; sorteio tem modelo próprio; com foto real, foto em tela cheia; sem foto, tipográfico
  // padrão fixo: cada tipo de post tem sempre o mesmo layout
  const cat = MODELOS_POST.find(m => m.id === pedido.modelo_post)?.cat;
  const modelo = travado(marca) ? layoutDoTipo(cat, /sorteio/.test(pedido.modelo_post || '') ? 'sorteio' : pedido.modelo, !!imagem) : pedido.modelo === 'nota' ? 'comunicado' : ['plataforma', 'sorteio', 'comunicado'].includes(pedido.modelo) ? pedido.modelo
    : /sorteio/.test(pedido.modelo_post || '') ? 'sorteio' : imagem ? 'tela-cheia' : 'tipografico';
  const formato = pedido.formato === 'story' ? 'story' : 'feed';
  const local_data = (marca.cidade ? marca.cidade + ', ' : '') + hoje.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const op = { formato, modelo, variacao: 'auto', corpo: pedido.texto, assinatura: pedido.assinatura || '', local_data: modelo === 'comunicado' ? local_data : '', titulo: pedido.titulo_arte || pedido.titulo, chapeu: pedido.chapeu, subtitulo: modelo !== 'comunicado' && pedido.modelo_post ? '' : primeiraFrase(pedido.texto),
    marca, logo, imagem, ajuste: { zoom: 1, x: 0, y: 0 }, destaque: pedido.destaque || '', botao: pedido.botao || '', parceiro: null, moldura: pedido.moldura || 'larga' };
  // feed sempre (é a miniatura da fila); story/reels também quando o pedido for vertical
  artes.feed = desenhaNoticia({ canvas: novoCanvas(10, 10), ...op, formato: 'feed' });
  if (formato === 'story') artes.story = desenhaNoticia({ canvas: novoCanvas(10, 10), ...op });
  const { legenda } = geraLegenda({ titulo: pedido.titulo, texto: pedido.texto, tags: pedido.tags, cta: pedido.cta || '' }, { hashtags: marca.hashtags_noticias || marca.hashtags || '' });
  return { pedido, tabela: 'crm_noticias', legenda, artes,
    registro: { marca_id: marca.id || null, marca_nome: marca.nome || '', titulo: pedido.titulo, texto: pedido.texto, tags: pedido.tags, ajuste: op.ajuste,
      modelo, formato, modelo_post: pedido.modelo_post || null, chapeu: pedido.chapeu || '', cta: pedido.cta || '', legenda,
      titulo_arte: pedido.titulo_arte || '', destaque: pedido.destaque || '', botao: pedido.botao || '', moldura: pedido.moldura || 'larga', parceiro: null, mensagem: texto, assinatura: pedido.assinatura || '', local_data: op.local_data, variacao: 'auto', roteiro: pedido.roteiro || '', fumaca: grauFumaca(null, marca), transp_texto: transparencia(null, marca, 'transp_texto'), transp_logo: transparencia(null, marca, 'transp_logo') } };
}

// Resposta curta para o cliente no WhatsApp
export function textoResposta(p, modo, marca = {}) {
  const falta = (p.faltando || []).filter(Boolean);
  const aviso = falta.length ? `\n\n⚠️ Faltou: ${falta.join(', ')}. Se puder, mande essas informações que a gente completa.` : '';
  if (modo === 'fila') return `Recebido! ✅ Já estamos preparando o post (${p.nomeTipo.toLowerCase()}). Assim que a equipe revisar, enviamos aqui.${aviso}`;
  return `Aqui está o modelo do post (${p.nomeTipo.toLowerCase()}) ✅\n\nConfira a arte e a legenda. Para mudar algo, é só responder com a correção.${aviso}`;
}
