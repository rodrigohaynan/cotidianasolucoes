// Arte das opções da Semana de mídias: story e capa de reels em 9:16 (1080×1920).
// O miolo é a arte 4:5 da marca (mesma do feed), centralizada: fica fora das áreas que o Instagram
// cobre no story (topo e rodapé) e é exatamente o recorte que a capa do reels mostra no perfil.
import { desenhaNoticia } from '../noticias/arte.js';

export const W = 1080, H = 1920, FEED = 1350;

// opts: { opcao, tipo, marca, logo }
export function desenhaOpcao(canvas, { opcao: o, tipo, marca = {}, logo = null }) {
  const miolo = document.createElement('canvas');
  const modelo = o.estilo === 'texto' ? 'texto' : 'marca';
  const destaque = o.estilo === 'destaque' ? (o.destaque || o.chapeu || '') : '';
  desenhaNoticia({ canvas: miolo, formato: 'feed', modelo, titulo: o.titulo || ' ', chapeu: o.chapeu, destaque, botao: o.botao,
    subtitulo: tipo === 'story' ? o.texto : '', marca, logo });
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  // fundo: a própria arte ampliada, desfocada e escurecida
  ctx.fillStyle = marca.cor1 || '#0f2d52'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  if ('filter' in ctx) ctx.filter = 'blur(36px) brightness(0.55)';
  const e = H / FEED; ctx.drawImage(miolo, (W - W * e) / 2, 0, W * e, H);
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, 0, W, H);
  const y = (H - FEED) / 2;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 40; ctx.drawImage(miolo, 0, y); ctx.restore();
  if (tipo === 'reels') { // selo de play discreto no canto, só para identificar a capa
    const cx = W - 110, cy = y - 90, r = 46;
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = marca.cor1 || '#0f2d52'; ctx.beginPath(); ctx.moveTo(cx - 14, cy - 22); ctx.lineTo(cx + 24, cy); ctx.lineTo(cx - 14, cy + 22); ctx.closePath(); ctx.fill();
  }
  return canvas;
}

// Imagem final (JPEG) e miniatura
export const jpeg = (canvas, q = 0.84) => canvas.toDataURL('image/jpeg', q);
export function miniatura(fonte, larg = 216) {
  const c = document.createElement('canvas'); c.width = larg; c.height = Math.round(larg * H / W);
  c.getContext('2d').drawImage(fonte, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.72);
}
// Imagem enviada pela equipe (feita no Canva, Photoshop...): ajusta para 1080×1920 cobrindo
export async function ajustaEnviada(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => falha(new Error('Imagem inválida.')); i.src = url; });
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'), e = Math.max(W / img.width, H / img.height);
    ctx.drawImage(img, (W - img.width * e) / 2, (H - img.height * e) / 2, img.width * e, img.height * e);
    return jpeg(c, 0.86);
  } finally { URL.revokeObjectURL(url); }
}
