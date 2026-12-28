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
  let ox, oy; // aj.suave (padrão fixo): foto que cobre a área não deixa buraco ao arrastar, e onde sobra espaço a beirada se dissolve
  if (aj.px != null || aj.py != null) { ox = (Number(aj.px) || 0) * w; oy = (Number(aj.py) || 0) * w; }
  else { ox = -(Number(aj.x) || 0) / 100 * Math.max(0, dw - w) / 2; oy = -(Number(aj.y) || 0) / 100 * Math.max(0, dh - hh) / 2; }
  if (aj.suave) {
    if (dw >= w - 1) ox = Math.max((w - dw) / 2, Math.min((dw - w) / 2, ox));
    if (dh >= hh - 1) oy = Math.max((hh - dh) / 2, Math.min((dh - hh) / 2, oy));
  }
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, hh); ctx.clip();
  if (inteira || dw < w - 1 || dh < hh - 1) {
    // sobra de espaço: a própria foto, desfocada e escura, preenche o fundo (sem faixa vazia)
    const e2 = Math.max(w / iw, hh / ih) * 1.15, bw = iw * e2, bh = ih * e2;
    const temFiltro = 'filter' in ctx;
    if (temFiltro) ctx.filter = `blur(${Math.round(w / 30)}px)`;
    ctx.drawImage(img, x + (w - bw) / 2, y + (hh - bh) / 2, bw, bh);
    if (temFiltro) ctx.filter = 'none';
    ctx.fillStyle = temFiltro ? `rgba(0,0,0,${aj.suave ? 0.2 : 0.45})` : 'rgba(0,0,0,0.7)'; ctx.fillRect(x, y, w, hh);
  }
  if (aj.desfoca && 'filter' in ctx) ctx.filter = `blur(${aj.desfoca}px)`;
  const ix = x + (w - dw) / 2 + ox, iy = y + (hh - dh) / 2 + oy;
  if (!aj.desfoca && aj.suave && (dw < w - 1 || dh < hh - 1)) {
    // beirada esfumaçada: a foto entra aos poucos, em recortes cada vez menores
    const N = 32, m = Math.min(130, dh * 0.2, dw * 0.2), s = t => t * t * (3 - 2 * t), so = [iy > y + 1, ix + dw < x + w - 1, iy + dh < y + hh - 1, ix > x + 1];
    for (let k = 1; k <= N; k++) {
      const d = m * k / N, p0 = s((k - 1) / N), p1 = s(k / N), t = so[0] ? d : 0, r = so[1] ? d : 0, b = so[2] ? d : 0, e = so[3] ? d : 0;
      ctx.save(); ctx.beginPath(); ctx.rect(Math.round(ix + e), Math.round(iy + t), Math.round(dw - e - r), Math.round(dh - t - b)); ctx.clip();
      ctx.globalAlpha = k === N ? 1 : (p1 - p0) / (1 - p0); ctx.drawImage(img, ix, iy, dw, dh); ctx.restore();
    }
  } else ctx.drawImage(img, ix, iy, dw, dh);
  ctx.restore();
}
