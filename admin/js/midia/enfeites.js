// Fundo, bordas e enfeites das artes da Semana de mídias (tudo desenhado em canvas, sem imagens de fora).
// Filtros da foto: o.filtro { desfoque 0–24 px, brilho 0.6–1.4, pb (preto e branco) }.
// Borda: o.borda (BORDAS). Enfeites: o.enfeites [{ id, tipo, x, y (px da arte), esc, rot (graus), cor, texto }].
import { mistura, luz, FONTES } from '../pesar/arte.js';

const fonte = (peso, tam, fam, ital = false) => `${ital ? 'italic ' : ''}${peso} ${Math.round(tam)}px "${fam}"`;

export const BORDAS = [
  { v: '', r: 'Sem borda' }, { v: 'fina', r: 'Fina' }, { v: 'dupla', r: 'Dupla' }, { v: 'cantos', r: 'Cantos' },
  { v: 'arredondada', r: 'Arredondada' }, { v: 'brilho', r: 'Brilho' }, { v: 'polaroid', r: 'Moldura branca' }, { v: 'faixas', r: 'Faixas' },
];
export const ENFEITES = [
  { v: 'selo', r: 'Selo', i: '◉', texto: 'NOVO' },
  { v: 'faixa', r: 'Faixa', i: '▭', texto: 'IMPERDÍVEL' },
  { v: 'etiqueta', r: 'Etiqueta', i: '🏷', texto: 'SÓ HOJE' },
  { v: 'balao', r: 'Balão', i: '💬', texto: 'Vem com a gente!' },
  { v: 'texto', r: 'Texto', i: 'T', texto: 'Seu texto aqui' },
  { v: 'estrela', r: 'Estrela', i: '★' },
  { v: 'brilhos', r: 'Brilhos', i: '✦' },
  { v: 'seta', r: 'Seta', i: '➜' },
  { v: 'coracao', r: 'Coração', i: '♥' },
  { v: 'check', r: 'Visto', i: '✓' },
  { v: 'circulo', r: 'Círculo', i: '◯' },
  { v: 'sublinhado', r: 'Traço', i: '〰' },
  { v: 'confete', r: 'Confete', i: '🎉' },
  { v: 'luto', r: 'Fita de luto', i: '🎗' },
];
export const CORES_ENF = [{ v: 'ouro', r: 'Dourado' }, { v: 'branco', r: 'Branco' }, { v: 'marca', r: 'Cor da marca' }, { v: 'escuro', r: 'Escuro' }, { v: 'vermelho', r: 'Vermelho' }];
export const comTexto = t => ENFEITES.find(e => e.v === t)?.texto != null;

// ---------- foto com filtros (cache por imagem + filtro) ----------
const cache = new WeakMap();
export function fotoFiltrada(img, f = {}) {
  if (!img) return null;
  const blur = Math.max(0, Math.min(24, Number(f.desfoque) || 0)), br = Math.max(0.5, Math.min(1.5, Number(f.brilho) || 1)), pb = !!f.pb;
  if (!blur && br === 1 && !pb) return img;
  const chave = `${blur}|${br}|${pb}`;
  let m = cache.get(img); if (!m) cache.set(img, m = new Map());
  if (m.has(chave)) return m.get(chave);
  const w = img.width || img.naturalWidth, h = img.height || img.naturalHeight;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  const k = Math.max(w, h) / 1080; // desfoque proporcional ao tamanho da arte
  x.filter = [blur ? `blur(${(blur * k).toFixed(1)}px)` : '', br !== 1 ? `brightness(${br})` : '', pb ? 'grayscale(1)' : ''].filter(Boolean).join(' ') || 'none';
  // margem para o desfoque não clarear as bordas
  if (blur) x.drawImage(img, -blur * k * 2, -blur * k * 2, w + blur * k * 4, h + blur * k * 4); else x.drawImage(img, 0, 0);
  if (m.size > 6) m.clear(); m.set(chave, c);
  return c;
}

const cores = marca => {
  const c1 = marca.cor1 || '#0f2d52', c2 = marca.cor2 || '#0fc0ac';
  const ouro = luz(c2) < 0.06 ? '#e9d48a' : c2;
  return { c1, ouro, ouroE: mistura(ouro, '#000000', 0.3), ouroC: mistura(ouro, '#ffffff', 0.55) };
};
const corDe = (v, C) => ({ ouro: C.ouro, branco: '#ffffff', marca: C.c1, escuro: '#111418', vermelho: '#d63a3a' })[v] || C.ouro;
const tinta = cor => luz(cor) > 0.4 ? '#111418' : '#ffffff';
function arred(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }

// ---------- bordas ----------
export function desenhaBorda(ctx, tipo, marca = {}, W = 1080, H = 1920) {
  if (!tipo) return;
  const C = cores(marca);
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, C.ouroE); g.addColorStop(0.5, C.ouroC); g.addColorStop(1, C.ouro);
  ctx.save();
  if (tipo === 'fina') { ctx.strokeStyle = g; ctx.lineWidth = 8; ctx.strokeRect(36, 36, W - 72, H - 72); }
  else if (tipo === 'dupla') { ctx.strokeStyle = g; ctx.lineWidth = 10; ctx.strokeRect(30, 30, W - 60, H - 60); ctx.lineWidth = 3; ctx.strokeRect(56, 56, W - 112, H - 112); }
  else if (tipo === 'cantos') {
    ctx.strokeStyle = g; ctx.lineWidth = 10; ctx.lineCap = 'square'; const m = 44, L = 170;
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { ctx.beginPath(); ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y); ctx.stroke(); }
  } else if (tipo === 'arredondada') {
    ctx.fillStyle = mistura(C.c1, '#000000', 0.55); ctx.beginPath(); ctx.rect(0, 0, W, H); if (ctx.roundRect) ctx.roundRect(40, 40, W - 80, H - 80, 64); else ctx.rect(40, 40, W - 80, H - 80); ctx.fill('evenodd');
    ctx.strokeStyle = g; ctx.lineWidth = 6; arred(ctx, 40, 40, W - 80, H - 80, 64); ctx.stroke();
  } else if (tipo === 'brilho') {
    for (let i = 0; i < 26; i++) { ctx.strokeStyle = `rgba(255,255,255,${0.012 * (26 - i) / 2})`; ctx.lineWidth = 4; ctx.strokeRect(i * 4, i * 4, W - i * 8, H - i * 8); }
    ctx.shadowColor = C.ouro; ctx.shadowBlur = 40; ctx.strokeStyle = g; ctx.lineWidth = 6; arred(ctx, 34, 34, W - 68, H - 68, 40); ctx.stroke();
  } else if (tipo === 'polaroid') {
    ctx.fillStyle = '#fbfaf6'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(48, 48, W - 96, H - 96); ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2; ctx.strokeRect(48, 48, W - 96, H - 96);
  } else if (tipo === 'faixas') {
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 18); ctx.fillRect(0, H - 18, W, 18);
    ctx.fillStyle = C.c1; ctx.fillRect(0, 18, W, 8); ctx.fillRect(0, H - 26, W, 8);
  }
  ctx.restore();
}

// ---------- enfeites ----------
function estrela(ctx, r, pontas = 5, dentro = 0.45) {
  ctx.beginPath();
  for (let i = 0; i < pontas * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / pontas, rr = i % 2 ? r * dentro : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.closePath();
}
function textoCabe(ctx, t, larg, max, peso = 800, fam = FONTES.titulo) {
  let s = max; for (; s > 14; s -= 2) { ctx.font = fonte(peso, s, fam); if (ctx.measureText(t).width <= larg) break; } return s;
}
// desenha centrado em (0,0); devolve { w, h } da caixa (para pegar com o mouse)
function forma(ctx, e, C) {
  const cor = corDe(e.cor, C), tx = String(e.texto ?? ENFEITES.find(x => x.v === e.tipo)?.texto ?? '').trim();
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  switch (e.tipo) {
    case 'selo': {
      const r = 120; ctx.fillStyle = cor; estrela(ctx, r, 18, 0.88); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.strokeStyle = tinta(cor); ctx.globalAlpha = 0.5; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = tinta(cor); const s = textoCabe(ctx, tx.toUpperCase(), r * 1.3, 56); ctx.font = fonte(800, s, FONTES.titulo); ctx.fillText(tx.toUpperCase(), 0, 4);
      return { w: 2 * r, h: 2 * r };
    }
    case 'faixa': {
      ctx.font = fonte(800, 50, FONTES.titulo); const t = tx.toUpperCase(), w = Math.max(260, ctx.measureText(t).width + 120), h = 96;
      ctx.fillStyle = mistura(cor, '#000000', 0.35);
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * (w / 2 - 20), -h / 2 + 22); ctx.lineTo(s * (w / 2 + 50), -h / 2 + 22); ctx.lineTo(s * (w / 2 + 22), 22); ctx.lineTo(s * (w / 2 + 50), h / 2 + 22); ctx.lineTo(s * (w / 2 - 20), h / 2 + 22); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = cor; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.shadowColor = 'transparent';
      ctx.fillStyle = tinta(cor); ctx.fillText(t, 0, 3);
      return { w: w + 100, h: h + 44 };
    }
    case 'etiqueta': {
      ctx.font = fonte(800, 46, FONTES.titulo); const t = tx.toUpperCase(), w = ctx.measureText(t).width + 110, h = 92;
      ctx.fillStyle = cor; ctx.beginPath(); ctx.moveTo(-w / 2, 0); ctx.lineTo(-w / 2 + 40, -h / 2); ctx.lineTo(w / 2, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2 + 40, h / 2); ctx.closePath(); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.fillStyle = tinta(cor); ctx.beginPath(); ctx.arc(-w / 2 + 34, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillText(t, 22, 3); return { w, h };
    }
    case 'balao': {
      ctx.font = fonte(700, 42, FONTES.titulo); const ls = tx.split('\n').slice(0, 3), w = Math.max(220, ...ls.map(l => ctx.measureText(l).width)) + 80, h = ls.length * 52 + 56;
      ctx.fillStyle = cor; arred(ctx, -w / 2, -h / 2, w, h, 36); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-w / 2 + 60, h / 2 - 4); ctx.lineTo(-w / 2 + 40, h / 2 + 50); ctx.lineTo(-w / 2 + 120, h / 2 - 4); ctx.closePath(); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.fillStyle = tinta(cor); ls.forEach((l, i) => ctx.fillText(l, 0, -((ls.length - 1) * 26) + i * 52 + 2));
      return { w, h: h + 50 };
    }
    case 'texto': {
      ctx.font = fonte(800, 64, FONTES.titulo); const ls = tx.split('\n').slice(0, 4), w = Math.max(80, ...ls.map(l => ctx.measureText(l).width)), h = ls.length * 74;
      ctx.fillStyle = cor; ls.forEach((l, i) => ctx.fillText(l, 0, -((ls.length - 1) * 37) + i * 74));
      return { w: w + 20, h: h + 10 };
    }
    case 'estrela': ctx.fillStyle = cor; estrela(ctx, 110); ctx.fill(); return { w: 220, h: 220 };
    case 'brilhos': {
      ctx.fillStyle = cor; ctx.shadowColor = cor; ctx.shadowBlur = 24;
      for (const [x, y, r] of [[0, 0, 90], [110, -80, 42], [-100, 70, 34], [90, 90, 22]]) { ctx.save(); ctx.translate(x, y); estrela(ctx, r, 4, 0.22); ctx.fill(); ctx.restore(); }
      return { w: 300, h: 260 };
    }
    case 'seta': {
      ctx.strokeStyle = cor; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-130, 40); ctx.quadraticCurveTo(-20, -70, 110, -10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(60, -60); ctx.lineTo(118, -8); ctx.lineTo(50, 34); ctx.stroke();
      return { w: 300, h: 180 };
    }
    case 'coracao': {
      ctx.fillStyle = e.cor ? cor : '#e0443e'; ctx.beginPath(); ctx.moveTo(0, 90);
      ctx.bezierCurveTo(-150, -10, -90, -130, 0, -55); ctx.bezierCurveTo(90, -130, 150, -10, 0, 90); ctx.fill();
      return { w: 240, h: 200 };
    }
    case 'check': {
      ctx.fillStyle = cor; ctx.beginPath(); ctx.arc(0, 0, 100, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.strokeStyle = tinta(cor); ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(-46, 4); ctx.lineTo(-12, 40); ctx.lineTo(50, -36); ctx.stroke(); return { w: 200, h: 200 };
    }
    case 'circulo': {
      ctx.shadowColor = 'transparent'; ctx.strokeStyle = cor; ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(0, 0, 200, 110, -0.08, 0.15, Math.PI * 2.05); ctx.stroke(); return { w: 420, h: 240 };
    }
    case 'sublinhado': {
      ctx.shadowColor = 'transparent'; ctx.strokeStyle = cor; ctx.lineWidth = 14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-220, 10); ctx.bezierCurveTo(-110, -20, 60, 24, 220, -8); ctx.stroke(); return { w: 460, h: 70 };
    }
    case 'confete': {
      ctx.shadowColor = 'transparent'; const pal = [C.ouro, '#ffffff', C.ouroC, mistura(C.c1, '#ffffff', 0.3), '#e0443e'];
      let n = 7; const rnd = () => { n = (n * 9301 + 49297) % 233280; return n / 233280; };
      for (let i = 0; i < 46; i++) { const x = (rnd() - 0.5) * 420, y = (rnd() - 0.5) * 300; ctx.save(); ctx.translate(x, y); ctx.rotate(rnd() * 6); ctx.fillStyle = pal[i % pal.length];
        if (i % 3) ctx.fillRect(-9, -4, 18, 8); else { ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); }
      return { w: 440, h: 320 };
    }
    case 'luto': {
      ctx.fillStyle = e.cor && e.cor !== 'ouro' ? cor : '#111418'; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.bezierCurveTo(-80, -150, -120, -40, -10, 10); ctx.lineTo(-70, 130); ctx.lineTo(-30, 140); ctx.lineTo(0, 40);
      ctx.lineTo(30, 140); ctx.lineTo(70, 130); ctx.lineTo(10, 10); ctx.bezierCurveTo(120, -40, 80, -150, 0, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
      return { w: 220, h: 300 };
    }
  }
  return { w: 100, h: 100 };
}

export function desenhaEnfeites(canvas, lista = [], marca = {}) {
  if (!lista?.length) return;
  const ctx = canvas.getContext('2d'), C = cores(marca);
  canvas._camadas = canvas._camadas || [];
  for (const e of lista) {
    const esc = Math.max(0.2, Math.min(4, Number(e.esc) || 1)), rot = (Number(e.rot) || 0) * Math.PI / 180;
    ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(rot); ctx.scale(esc, esc);
    const r = forma(ctx, e, C); ctx.restore();
    // caixa (sem giro) para pegar com o mouse
    const w = r.w * esc, h = r.h * esc;
    canvas._camadas.push({ k: 'enf:' + e.id, x: e.x - w / 2, y: e.y - h / 2, w, h });
  }
}
