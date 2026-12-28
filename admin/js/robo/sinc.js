// Painel ↔ robô do WhatsApp: busca os pedidos que chegaram, envia as marcas e manda o post aprovado ao cliente.
import { sb, q } from '../supa.js';
import { carregaMarcas } from '../noticias/marcas.js';
import { carregaFontes } from '../fontes-arte.js';
import { desenhaNoticia } from '../noticias/arte.js';
import { desenhaArte } from '../pesar/arte.js';
import { primeiraFrase } from '../noticias/legenda.js';

const CHAVE = 'robo-chave';
export const chave = () => localStorage.getItem(CHAVE) || '';
export const salvaChave = v => v ? localStorage.setItem(CHAVE, v.trim()) : localStorage.removeItem(CHAVE);
export const MODOS = [
  { v: 'fila', r: 'Fila (equipe revisa)', d: 'Fila da Mídia (a equipe revisa e envia)' },
  { v: 'devolver', r: 'Devolver direto', d: 'Devolver direto ao cliente' },
  { v: 'ambos', r: 'Devolver e pôr na fila', d: 'Devolver o modelo e também pôr na fila' },
];

export async function chama(metodo, corpo) {
  const r = await fetch('/api/robo-painel', { method: metodo, headers: { 'x-painel-chave': chave(), ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
  let d = {}; try { d = await r.json(); } catch { }
  if (!r.ok) { const e = new Error(d.erro || `O robô respondeu ${r.status}.`); e.status = r.status; e.janela = d.janela; throw e; }
  return d;
}

// Traz os pedidos do WhatsApp para a fila do painel. Devolve quantos chegaram.
let buscando = null;
export function buscaPedidos() {
  if (!chave()) return Promise.resolve(0);
  buscando ||= (async () => {
    try {
      const { itens = [] } = await chama('GET');
      if (!itens.length) return 0;
      const marcas = await carregaMarcas().catch(() => []);
      const ok = [];
      for (const i of itens) {
        const m = marcas.find(x => x.nome === i.marca_nome);
        const reg = { ...i.registro, marca_id: m?.id || null, marca_nome: i.marca_nome || m?.nome || '', status: 'aguardando', origem: 'whatsapp',
          whatsapp_de: i.de, whatsapp_nome: i.nome || '', whatsapp_conta: i.conta || '', miniatura: i.miniatura, legenda: i.legenda };
        try { await q(sb.from(i.tabela === 'crm_artes' ? 'crm_artes' : 'crm_noticias').insert(reg)); ok.push(i.id); }
        catch (e) { console.warn('robô: não guardei o pedido', i.id, e.message); }
      }
      if (ok.length) await chama('POST', { acao: 'recebidos', ids: ok });
      return ok.length;
    } finally { setTimeout(() => { buscando = null; }, 0); }
  })();
  return buscando;
}

export async function enviaMarcas(marcas) { return chama('POST', { acao: 'marcas', marcas }); }

const carregaImg = src => new Promise((ok, falha) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = falha; i.src = src; });
const novoCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Desenha de novo a arte final a partir do registro salvo (com as mudanças feitas no editor)
export async function artesDoRegistro(rec, tabela) {
  await carregaFontes();
  const marcas = await carregaMarcas().catch(() => []);
  const marca = marcas.find(m => m.id === rec.marca_id) || marcas.find(m => m.nome === rec.marca_nome) || {};
  const logo = marca.logo ? await carregaImg(marca.logo).catch(() => null) : null;
  if (tabela === 'crm_artes') {
    const foto = rec.foto ? await carregaImg(rec.foto).catch(() => null) : null;
    return ['feed', 'story'].map(f => desenhaArte({ canvas: novoCanvas(10, 10), formato: f, dados: rec.dados || {}, marca, logo, foto, ajuste: rec.ajuste || {}, estilo: rec.estilo, simbolo: rec.simbolo, faixa: rec.faixa, novoCanvas }).toDataURL('image/png'));
  }
  const [imagem, parceiro, fundo] = await Promise.all([carregaImg(rec.imagem).catch(() => null), carregaImg(rec.parceiro).catch(() => null), carregaImg(rec.fundo).catch(() => null)]);
  const cv = desenhaNoticia({ canvas: novoCanvas(10, 10), formato: rec.formato || 'feed', modelo: rec.modelo || 'texto', titulo: rec.titulo_arte || rec.titulo, chapeu: rec.chapeu,
    subtitulo: rec.modelo === 'marca' && rec.modelo_post ? '' : primeiraFrase(rec.texto || ''), marca, logo, imagem, ajuste: rec.ajuste || {}, destaque: rec.destaque, botao: rec.botao, parceiro, moldura: rec.moldura,
    fundo, escurece: rec.escurece, fumaca: rec.fumaca ?? 0.5, transp_texto: rec.transp_texto ?? 0, transp_logo: rec.transp_logo ?? 0, logoLivre: rec.logo_livre || null, variacao: rec.variacao || 'ondas', logoPos: rec.logo_pos || '', corpo: rec.texto || '', assinatura: rec.assinatura || ('Diretoria da ' + (marca.sigla || marca.nome || '')), local_data: rec.local_data || '' });
  return [cv.toDataURL('image/png')];
}

export async function enviaAoCliente(rec, tabela) {
  const imagens = await artesDoRegistro(rec, tabela);
  return chama('POST', { acao: 'enviar', para: rec.whatsapp_de, conta: rec.whatsapp_conta || '', legenda: rec.legenda || '', imagens });
}
