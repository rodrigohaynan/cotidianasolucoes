// Arte das opções da Semana de mídias: story e capa de reels em 9:16 (1080×1920), desenhadas direto no
// formato story de noticias/arte.js (respeita a área que o Instagram cobre em cima e embaixo).
// Foto arrastada para a opção vira fundo (editorial/marca) ou a arte inteira ("arte pronta").
import { desenhaNoticia, VARIACOES, variacaoPara, modeloSemFoto } from '../noticias/arte.js';
import { travado } from '../noticias/padrao-fixo.js';
import { cobre } from '../noticias/encaixe.js';
import { fotoFiltrada, desenhaBorda, desenhaEnfeites } from './enfeites.js';

export const W = 1080, H = 1920;
export const ESTILOS = [
  { v: 'tela-cheia', r: 'Foto cheia', d: 'Foto real em tela cheia com faixa de texto', foto: true },
  { v: 'recorte', r: 'Recorte', d: 'Foto recortada com bloco de cor sólida', foto: true },
  { v: 'tipografico', r: 'Tipográfico', d: 'Sem foto: título forte em fundo sólido da marca' },
  { v: 'colagem', r: 'Colagem', d: 'Duas fotos (a segunda vem do banco de imagens)', foto: true },
  { v: 'comunicado', r: 'Comunicado', d: 'Nota oficial, sóbrio' },
  { v: 'sorteio', r: 'Sorteio', d: 'Prêmio + data, regras na legenda' },
];
// layouts antigos (semanas montadas antes do padrão de agência) continuam abrindo
export const ANTIGOS = { marca: 'Institucional (antigo)', editorial: 'Editorial (antigo)', destaque: 'Destaque (antigo)', texto: 'Tipográfico (antigo)' };
export const nomeEstilo = v => ESTILOS.find(e => e.v === v)?.r || ANTIGOS[v] || v;

// Ajustes livres guardados na opção: ajusteFoto {zoom, x, y}, escurece (0 a 0.95) e camadas {logo|titulo|...: {dx, dy, esc}}.
// opts: { opcao, tipo, marca, logo, foto (Image), pronta (Image) }
export function desenhaOpcao(canvas, { opcao: o, tipo, marca = {}, logo = null, foto = null, pronta = null }) {
  const aj = o.ajusteFoto || {};
  // padrão fixo do cliente; peça revisada antes dele (o.antigo) continua como foi aprovada
  const fixo = travado(marca) && !o.antigo;
  foto = fotoFiltrada(foto, o.filtro); pronta = fotoFiltrada(pronta, o.filtro);
  if (pronta) {
    canvas.width = W; canvas.height = H; canvas._camadas = [];
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    cobre(ctx, pronta, 0, 0, W, H, aj);
    return extras(canvas, o, marca);
  }
  const est = o.estilo || 'tipografico', antigo = !!ANTIGOS[est];
  const modelo = antigo && !fixo ? (est === 'editorial' ? 'editorial' : est === 'texto' ? (foto ? 'foto' : 'texto') : 'marca') : (antigo ? (foto ? 'tela-cheia' : 'tipografico') : foto ? est : modeloSemFoto(est));
  const variacao = o.variacao && VARIACOES.some(v => v.v === o.variacao) ? o.variacao : variacaoPara((o.uid || '') + o.titulo, marca);
  desenhaNoticia({ canvas, fixo, formato: 'story', modelo, variacao, titulo: o.titulo || ' ', chapeu: o.chapeu,
    destaque: est === 'destaque' ? (o.destaque || o.chapeu || '') : est === 'sorteio' ? (o.destaque || '') : '', botao: '', // sem botão falso na arte: a chamada vai na legenda
    subtitulo: tipo === 'story' ? o.texto : '', marca, logo,
    imagem: antigo && !fixo ? (modelo === 'editorial' || modelo === 'foto' ? foto : null) : foto, fundo: antigo && modelo === 'marca' ? foto : null,
    ajuste: aj, ajusteFundo: aj, escurece: o.escurece ?? 0.7, fumaca: o.fumaca, transp_texto: o.transp_texto, transp_logo: o.transp_logo, logoLivre: fixo ? o.logoLivre : null, camadas: o.camadas || null });
  return extras(canvas, o, marca);
}

function extras(canvas, o, marca) {
  if (travado(marca) && !o.antigo) return canvas; // sem borda nem enfeite fora do padrão
  desenhaBorda(canvas.getContext('2d'), o.borda, marca, W, H);
  desenhaEnfeites(canvas, o.enfeites, marca);
  return canvas;
}

export const jpeg = (canvas, q = 0.84) => canvas.toDataURL('image/jpeg', q);
export function miniatura(fonte, larg = 240) {
  const c = document.createElement('canvas'); c.width = larg; c.height = Math.round(larg * H / W);
  c.getContext('2d').drawImage(fonte, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.74);
}
// Foto/arte enviada pela equipe (arrastada ou escolhida): reduz para no máximo 1440 px e guarda em JPEG
export async function preparaImagem(arquivo) {
  if (!arquivo || !/^image\//.test(arquivo.type)) throw new Error('Arraste uma imagem (JPG, PNG ou WebP).');
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => falha(new Error('Imagem inválida.')); i.src = url; });
    const e = Math.min(1, 1440 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.86);
  } finally { URL.revokeObjectURL(url); }
}
