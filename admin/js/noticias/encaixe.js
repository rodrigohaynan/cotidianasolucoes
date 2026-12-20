// Encaixe da foto numa área da arte (painel e servidor usam o mesmo código).
// aj: { modo: 'preencher' | 'inteira', zoom (0.3 a 4), px, py (deslocamento do centro, em fração da largura da área) }
// Posts antigos guardam x/y (-100 a 100 da sobra): continuam abrindo igual.
export function cobre(ctx, img, x, y, w, hh, aj = {}) {
  const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
  if (!iw || !ih) return;
  const inteira = aj.modo === 'inteira';
  const base = inteira ? Math.min(w / iw, hh / ih) : Math.max(w / iw, hh / ih);
  const z = Math.max(0.3, Math.min(4, Number(aj.zoom) || 1));
  const dw = iw * base * z, dh = ih * base * z;
  let ox, oy;
  if (aj.px != null || aj.py != null) { ox = (Number(aj.px) || 0) * w; oy = (Number(aj.py) || 0) * w; }
  else { ox = -(Number(aj.x) || 0) / 100 * Math.max(0, dw - w) / 2; oy = -(Number(aj.y) || 0) / 100 * Math.max(0, dh - hh) / 2; }
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, hh); ctx.clip();
  if (inteira || dw < w - 1 || dh < hh - 1) {
    // sobra de espaço: a própria foto, desfocada e escura, preenche o fundo (sem faixa vazia)
    const e2 = Math.max(w / iw, hh / ih) * 1.15, bw = iw * e2, bh = ih * e2;
    const temFiltro = 'filter' in ctx;
    if (temFiltro) ctx.filter = `blur(${Math.round(w / 30)}px)`;
    ctx.drawImage(img, x + (w - bw) / 2, y + (hh - bh) / 2, bw, bh);
    if (temFiltro) ctx.filter = 'none';
    ctx.fillStyle = temFiltro ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.7)'; ctx.fillRect(x, y, w, hh);
  }
  ctx.drawImage(img, x + (w - dw) / 2 + ox, y + (hh - dh) / 2 + oy, dw, dh);
  ctx.restore();
}
