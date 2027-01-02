// Robô de artes de pesar: desenha a arte (feed 1080×1350 e story 1080×1920) num canvas.
// Usa só a API padrão de Canvas 2D, então o mesmo código roda no navegador (painel)
// e no servidor (robô do WhatsApp, com @napi-rs/canvas).
import { abertura, dataCurta, quando } from './extrai.js';
import { travado, desenhaAssinatura, topoFaixa, BASE_STORY } from '../noticias/padrao-fixo.js';

export const FORMATOS = { feed: { w: 1080, h: 1350, r: 'Feed 4:5' }, story: { w: 1080, h: 1920, r: 'Story 9:16' } };
export const ESTILOS = [
  { v: 'sobrio', r: 'Sóbrio (escuro da marca)' },
  { v: 'grafite', r: 'Grafite (cinza escuro + destaque da marca)' },
  { v: 'marca', r: 'Cor da marca' },
  { v: 'claro', r: 'Claro' },
  { v: 'classico', r: 'Preto e branco' },
  { v: 'noite', r: 'Azul-noite (sereno)' },
  { v: 'perola', r: 'Pérola (claro e dourado)' },
];
export const SIMBOLOS = [{ v: 'ramo', r: 'Ramo de oliveira' }, { v: 'cruz', r: 'Cruz' }, { v: 'pomba', r: 'Pomba' }, { v: 'nenhum', r: 'Nenhum' }];
export const FONTES = { titulo: 'Montserrat', texto: 'DM Sans', nome: 'Cormorant Garamond', condensada: 'Oswald' }; // Oswald: títulos editoriais (licença livre OFL)

// ---------- cores ----------
function rgb(hex) {
  let h = String(hex || '#000').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const hex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const mistura = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
export const luz = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const alfa = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };

function paleta(estilo, marca) {
  const c1 = marca.cor1 || '#0f2d52', c2 = marca.cor2 || '#c9a227';
  switch (estilo) {
    case 'claro': return { fundo1: '#f7f4ee', fundo2: '#ece6db', tinta: '#1b2230', suave: '#4d5666', destaque: luz(c1) > 0.4 ? mistura(c1, '#000', 0.45) : c1, linha: luz(c2) > 0.6 ? mistura(c2, '#000', 0.25) : c2, claro: true };
    case 'marca': return { fundo1: mistura(c1, '#fff', 0.06), fundo2: mistura(c1, '#000', 0.35), tinta: '#ffffff', suave: 'rgba(255,255,255,.82)', destaque: luz(c2) < 0.08 ? '#e9e2cf' : c2, linha: luz(c2) < 0.08 ? '#e9e2cf' : c2 };
    case 'grafite': { const d = luz(c2) < 0.08 ? '#d8cfb8' : c2; return { fundo1: '#3a3d42', fundo2: '#15171a', tinta: '#ffffff', suave: 'rgba(255,255,255,.8)', destaque: d, linha: d }; }
    case 'noite': return { fundo1: '#1d2b44', fundo2: '#0a1120', tinta: '#ffffff', suave: 'rgba(255,255,255,.82)', destaque: '#d8c08a', linha: '#b89a5c' };
    case 'perola': return { fundo1: '#fbf8f2', fundo2: '#efe7d8', tinta: '#2a2620', suave: '#5e5648', destaque: '#a7843f', linha: '#c4a364', claro: true };
    case 'classico': return { fundo1: '#1a1a1a', fundo2: '#050505', tinta: '#ffffff', suave: 'rgba(255,255,255,.78)', destaque: '#d9d9d9', linha: '#9a9a9a', pb: true };
    default: return { fundo1: mistura(c1, '#000', 0.55), fundo2: mistura(c1, '#000', 0.86), tinta: '#ffffff', suave: 'rgba(255,255,255,.8)', destaque: luz(c2) < 0.08 ? '#d8cfb8' : c2, linha: luz(c2) < 0.08 ? '#d8cfb8' : c2 };
  }
}

// ---------- texto ----------
function quebra(ctx, texto, larg) {
  const linhas = [];
  for (const par of String(texto || '').split('\n')) {
    let atual = '';
    for (const p of par.split(/\s+/).filter(Boolean)) {
      const t = atual ? atual + ' ' + p : p;
      if (ctx.measureText(t).width <= larg || !atual) atual = t; else { linhas.push(atual); atual = p; }
    }
    if (atual) linhas.push(atual);
  }
  return linhas;
}
function espacado(ctx, texto, x, y, esp) {
  const chars = [...texto];
  const larg = chars.reduce((s, c) => s + ctx.measureText(c).width, 0) + esp * (chars.length - 1);
  let cx = x - larg / 2;
  const al = ctx.textAlign; ctx.textAlign = 'left';
  for (const c of chars) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + esp; }
  ctx.textAlign = al;
  return larg;
}
const fonte = (peso, tam, fam, ital = false) => `${ital ? 'italic ' : ''}${peso} ${Math.round(tam)}px "${fam}"`;

// ---------- símbolos ----------
function simbolo(ctx, tipo, x, y, tam, cor) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = cor; ctx.fillStyle = cor; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (tipo === 'cruz') {
    const w = tam * 0.1;
    ctx.fillRect(-w / 2, -tam / 2, w, tam); ctx.fillRect(-tam * 0.3, -tam * 0.22, tam * 0.6, w);
  } else if (tipo === 'ramo') {
    ctx.lineWidth = Math.max(2, tam * 0.035);
    for (const lado of [-1, 1]) {
      ctx.save(); ctx.scale(lado, 1);
      ctx.beginPath(); ctx.moveTo(tam * 0.06, tam * 0.28); ctx.quadraticCurveTo(tam * 0.55, tam * 0.2, tam * 0.95, -tam * 0.22); ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const t = 0.18 + i * 0.17, px = tam * (0.06 + 0.89 * t), py = tam * (0.28 - 0.5 * t * t) ;
        for (const s of [-1, 1]) {
          ctx.save(); ctx.translate(px, py); ctx.rotate(-0.6 + s * 0.75 - t * 0.5);
          ctx.beginPath(); ctx.ellipse(tam * 0.09, 0, tam * 0.1, tam * 0.035, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      }
      ctx.restore();
    }
  } else if (tipo === 'pomba') {
    const s = tam / 100; ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(-46, 8); ctx.quadraticCurveTo(-20, 2, -4, 10); ctx.quadraticCurveTo(-18, -30, -2, -52);
    ctx.quadraticCurveTo(10, -20, 14, 2); ctx.quadraticCurveTo(26, -8, 40, -6); ctx.quadraticCurveTo(48, -4, 50, 2);
    ctx.lineTo(42, 4); ctx.quadraticCurveTo(34, 26, 6, 26); ctx.quadraticCurveTo(-20, 26, -34, 36); ctx.quadraticCurveTo(-30, 22, -46, 8);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ---------- foto ----------
function fotoCirculo(ctx, img, cx, cy, r, ajuste = {}, pb = false, novoCanvas) {
  const z = Math.max(1, Number(ajuste.zoom) || 1);
  const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
  const esc = (2 * r / Math.min(iw, ih)) * z;
  const w = iw * esc, hh = ih * esc;
  const dx = (Number(ajuste.x) || 0) / 100 * (w - 2 * r) / 2, dy = (Number(ajuste.y) || 0) / 100 * (hh - 2 * r) / 2;
  let fonteImg = img;
  if ((pb || ajuste.pb) && novoCanvas) {
    const c = novoCanvas(Math.round(2 * r), Math.round(2 * r)); const x = c.getContext('2d');
    x.drawImage(img, r - w / 2 - dx, r - hh / 2 - dy, w, hh);
    const d = x.getImageData(0, 0, c.width, c.height); const p = d.data;
    for (let i = 0; i < p.length; i += 4) { const g = p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114; p[i] = p[i + 1] = p[i + 2] = g; }
    x.putImageData(d, 0, 0);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(c, cx - r, cy - r); ctx.restore();
    return;
  }
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(fonteImg, cx - w / 2 - dx, cy - hh / 2 - dy, w, hh); ctx.restore();
}

function eventos(d) {
  const ev = [];
  if (d.velorio_local || d.velorio_hora || d.velorio_data) ev.push({ rot: 'Velório', local: d.velorio_local, quando: quando(d.velorio_data, d.velorio_hora) });
  if (d.sepult_local || d.sepult_hora || d.sepult_data) ev.push({ rot: d.sepult_tipo || 'Sepultamento', local: d.sepult_local, quando: quando(d.sepult_data, d.sepult_hora) });
  if (d.missa_local || d.missa_hora || d.missa_data) ev.push({ rot: 'Missa / culto', local: d.missa_local, quando: quando(d.missa_data, d.missa_hora) });
  return ev;
}

// ---------- arte ----------
// opts: { canvas, formato, dados, marca, logo (imagem), foto (imagem), ajuste:{zoom,x,y,pb}, estilo, simbolo, faixa, novoCanvas }
export function desenhaArte(opts) {
  const { canvas, formato = 'feed', dados: d = {}, marca = {}, logo = null, foto = null, ajuste = {}, novoCanvas } = opts;
  // padrão fixo do cliente: estilo, símbolo e faixa são sempre os da marca, e o logo fica só na assinatura
  const fixo = travado(marca);
  const estilo = (!fixo && opts.estilo) || marca.estilo || 'sobrio';
  const simb = (!fixo && opts.simbolo) || marca.simbolo || 'ramo';
  const F = FORMATOS[formato] || FORMATOS.feed;
  canvas.width = F.w; canvas.height = F.h;
  const ctx = canvas.getContext('2d');
  const P = paleta(estilo, marca);
  const W = F.w, H = F.h, cx = W / 2, story = formato === 'story';
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center';

  // fundo
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, P.fundo1); g.addColorStop(1, P.fundo2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rg = ctx.createRadialGradient(cx, H * 0.36, 40, cx, H * 0.4, H * 0.75);
  rg.addColorStop(0, P.claro ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.07)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  // moldura fina
  const mg = story ? 46 : 38, HM = fixo ? topoFaixa(H, story ? BASE_STORY : 0) : H; // HM: fim da área da arte
  ctx.strokeStyle = alfa(P.linha.startsWith('#') ? P.linha : '#ffffff', P.claro ? 0.55 : 0.4); ctx.lineWidth = 2;
  ctx.strokeRect(mg, mg, W - 2 * mg, HM - 2 * mg);
  ctx.lineWidth = 1; ctx.strokeRect(mg + 10, mg + 10, W - 2 * mg - 20, HM - 2 * mg - 20);
  // faixa de luto no canto
  if (fixo ? marca.faixa : (opts.faixa ?? marca.faixa)) {
    ctx.save(); ctx.translate(0, 0); ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#0a0a0a'; ctx.fillRect(-160, 150, 320, 56);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(-160, 150, 320, 3); ctx.fillRect(-160, 203, 320, 3);
    ctx.restore();
  }

  // topo (logo) e rodapé
  const topo = story ? 170 : 88;
  const baseRodape = H - (story ? 190 : 76);
  let yTopo = topo;
  if (fixo) {
    desenhaAssinatura(ctx, { W, H, base: story ? BASE_STORY : 0, marca, logo, fundo: P.fundo2, tinta: P.tinta, linha: P.linha });
    ctx.textAlign = 'center';
    yTopo = story ? 210 : 40;
  } else if (logo) {
    const maxH = story ? 150 : 118, maxW = story ? 440 : 380;
    const lw = logo.width || logo.naturalWidth, lh = logo.height || logo.naturalHeight;
    const e = Math.min(maxH / lh, maxW / lw);
    const w = lw * e, hh = lh * e;
    if (marca.logo_fundo === 'branco' || (marca.logo_fundo !== 'nenhum' && marca.logo_escuro && !P.claro)) {
      ctx.fillStyle = '#ffffff';
      if (Math.abs(w - hh) < 10) { ctx.beginPath(); ctx.arc(cx, yTopo + hh / 2, Math.max(w, hh) / 2 + 16, 0, Math.PI * 2); ctx.fill(); }
      else { const pd = 18; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx - w / 2 - pd, yTopo - pd, w + 2 * pd, hh + 2 * pd, 18) : ctx.rect(cx - w / 2 - pd, yTopo - pd, w + 2 * pd, hh + 2 * pd); ctx.fill(); }
    }
    ctx.drawImage(logo, cx - w / 2, yTopo, w, hh);
    yTopo += hh + (marca.logo_fundo === 'branco' ? 22 : 0);
  } else {
    ctx.fillStyle = P.tinta; ctx.font = fonte(800, story ? 46 : 40, FONTES.titulo);
    espacado(ctx, String(marca.sigla || marca.nome || 'NOTA DE PESAR').toUpperCase(), cx, yTopo + 40, 6);
    yTopo += 50;
  }
  // rodapé
  ctx.fillStyle = P.suave; ctx.font = fonte(500, story ? 26 : 22, FONTES.texto);
  const rod = fixo ? '' : marca.rodape || marca.nome || '';
  if (rod) quebra(ctx, rod, W - 260).slice(0, 2).forEach((l, i, a) => ctx.fillText(l, cx, baseRodape - (a.length - 1 - i) * 30));
  const limiteBaixo = fixo ? HM - mg - 34 : baseRodape - (rod ? 60 : 10);

  // miolo: monta blocos com uma escala e reduz até caber
  const ev = eventos(d);
  const titulo = (marca.titulo || 'Nota de pesar').toUpperCase();
  const vinc = String(d.vinculo || '').trim();
  const vincSimples = vinc && !/\s(d[oa]s?)\s/i.test(vinc);
  const linhaAbertura = abertura(marca) + (vincSimples ? ` ${d.feminino ? 'da' : 'do'} ${vinc.toLowerCase()}` : ' de');
  const subNome = vincSimples ? '' : vinc;
  const anos = d.ano_nasc && d.ano_falec ? `${d.ano_nasc}  —  ${d.ano_falec}` : (d.nascimento && d.falecimento ? `${dataCurta(d.nascimento)}  —  ${dataCurta(d.falecimento)}` : '');
  const linhaDatas = [anos, d.idade ? `${d.idade} anos` : ''].filter(Boolean).join('   ·   ');
  const final = marca.final ?? 'Nossos sentimentos aos familiares e amigos. Que Deus conforte o coração de todos.';
  const larg = W - (story ? 200 : 180);

  function blocos(s) {
    const B = [];
    const gap = (story ? 46 : 30) * s;
    if (simb !== 'nenhum' && !foto) B.push({ h: (story ? 110 : 90) * s, desenha: y => simbolo(ctx, simb, cx, y + (story ? 55 : 45) * s, (story ? 110 : 90) * s, P.destaque) });
    // título com linhas
    B.push({ h: 40 * s, desenha: y => {
      ctx.fillStyle = P.destaque; ctx.font = fonte(700, (story ? 34 : 30) * s, FONTES.titulo);
      const lw = espacado(ctx, titulo, cx, y + 32 * s, 9 * s);
      ctx.fillStyle = P.linha; const l = 90 * s;
      ctx.fillRect(cx - lw / 2 - l - 26 * s, y + 21 * s, l, 2); ctx.fillRect(cx + lw / 2 + 26 * s, y + 21 * s, l, 2);
    } });
    // abertura
    ctx.font = fonte(400, (story ? 36 : 31) * s, FONTES.texto);
    const la = quebra(ctx, linhaAbertura, larg - 60), lhA = (story ? 50 : 43) * s;
    B.push({ h: la.length * lhA, desenha: y => { ctx.fillStyle = P.suave; ctx.font = fonte(400, (story ? 36 : 31) * s, FONTES.texto); la.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.78) * lhA)); } });
    // foto
    if (foto) {
      const r = (story ? 180 : 128) * s;
      B.push({ h: 2 * r + 24 * s, desenha: y => {
        const cy = y + r + 12 * s;
        ctx.fillStyle = P.linha; ctx.beginPath(); ctx.arc(cx, cy, r + 12 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = P.fundo2; ctx.beginPath(); ctx.arc(cx, cy, r + 6 * s, 0, Math.PI * 2); ctx.fill();
        fotoCirculo(ctx, foto, cx, cy, r, ajuste, P.pb, novoCanvas);
        if (simb !== 'nenhum') { ctx.fillStyle = P.fundo2; ctx.strokeStyle = P.linha; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.arc(cx, cy + r + 8 * s, 34 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); simbolo(ctx, simb === 'pomba' ? 'pomba' : simb === 'cruz' ? 'cruz' : 'ramo', cx, cy + r + 8 * s, 40 * s, P.destaque); }
      } });
    }
    // graduação
    if (d.graduacao) B.push({ h: 34 * s, desenha: y => { ctx.fillStyle = P.destaque; ctx.font = fonte(700, (story ? 30 : 27) * s, FONTES.titulo); espacado(ctx, d.graduacao.toUpperCase(), cx, y + 28 * s, 4 * s); } });
    // nome (serifado, até 2 linhas)
    let tn = (story ? 104 : 90) * s, ln;
    for (; tn > 40; tn -= 3) { ctx.font = fonte(700, tn, FONTES.nome); ln = quebra(ctx, d.nome || 'Nome', larg); if (ln.length <= 2 && ln.every(l => ctx.measureText(l).width <= larg)) break; }
    const lhN = tn * 1.04;
    B.push({ h: ln.length * lhN, desenha: y => { ctx.fillStyle = P.tinta; ctx.font = fonte(700, tn, FONTES.nome); ln.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.8) * lhN)); } });
    if (subNome) {
      ctx.font = fonte(500, (story ? 32 : 28) * s, FONTES.texto);
      const ls = quebra(ctx, subNome, larg), lhS = (story ? 44 : 38) * s;
      B.push({ h: ls.length * lhS, desenha: y => { ctx.fillStyle = P.suave; ctx.font = fonte(500, (story ? 32 : 28) * s, FONTES.texto); ls.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.78) * lhS)); } });
    }
    if (linhaDatas) B.push({ h: 38 * s, desenha: y => { ctx.fillStyle = P.destaque; ctx.font = fonte(600, (story ? 38 : 33) * s, FONTES.nome, true); ctx.fillText(linhaDatas, cx, y + 26 * s); } });
    // eventos
    if (ev.length) {
      B.push({ h: 14 * s, desenha: y => { ctx.fillStyle = P.linha; ctx.fillRect(cx - 40 * s, y + 6 * s, 80 * s, 2); } });
      const cols = story ? 1 : Math.min(2, ev.length);
      const colW = cols === 1 ? larg : (larg - 40) / 2;
      const tl = (story ? 31 : 27) * s, tq = (story ? 29 : 25) * s, lh = tl * 1.3;
      const med = ev.map(e => {
        ctx.font = fonte(700, tl, FONTES.texto); const ll = quebra(ctx, e.local || '', colW).slice(0, 3);
        ctx.font = fonte(400, tq, FONTES.texto); const lq = quebra(ctx, e.quando || '', colW).slice(0, 2);
        return { e, ll, lq, h: 36 * s + ll.length * lh + lq.length * tq * 1.3 };
      });
      for (let i = 0; i < med.length; i += cols) {
        const linha = med.slice(i, i + cols), alt = Math.max(...linha.map(m => m.h));
        B.push({ h: alt, desenha: y => {
          linha.forEach((m, j) => {
            const x = cols === 1 || linha.length === 1 ? cx : cx + (j === 0 ? -1 : 1) * (colW / 2 + 20);
            ctx.fillStyle = P.destaque; ctx.font = fonte(700, (story ? 24 : 21) * s, FONTES.titulo);
            espacado(ctx, m.e.rot.toUpperCase(), x, y + 22 * s, 4 * s);
            let yy = y + 36 * s;
            ctx.fillStyle = P.tinta; ctx.font = fonte(700, tl, FONTES.texto);
            m.ll.forEach(l => { yy += lh; ctx.fillText(l, x, yy - lh * 0.22); });
            ctx.fillStyle = P.suave; ctx.font = fonte(400, tq, FONTES.texto);
            m.lq.forEach(l => { yy += tq * 1.3; ctx.fillText(l, x, yy - tq * 0.25); });
          });
          if (cols === 2 && linha.length === 2) { ctx.fillStyle = alfa(P.linha.startsWith('#') ? P.linha : '#ffffff', 0.5); ctx.fillRect(cx - 1, y + 6 * s, 2, alt - 12 * s); }
        } });
      }
    }
    if (final) {
      ctx.font = fonte(600, (story ? 36 : 31) * s, FONTES.nome, true);
      const lf = quebra(ctx, final, larg - 40).slice(0, 3), lhF = (story ? 46 : 40) * s;
      B.push({ h: lf.length * lhF, desenha: y => { ctx.fillStyle = P.suave; ctx.font = fonte(600, (story ? 36 : 31) * s, FONTES.nome, true); lf.forEach((l, i) => ctx.fillText(l, cx, y + (i + 0.78) * lhF)); } });
    }
    const total = B.reduce((t, b) => t + b.h, 0) + gap * (B.length - 1);
    return { B, gap, total };
  }

  const inicio = yTopo + (story ? 60 : 44), disp = limiteBaixo - inicio;
  let s = 1, L = blocos(s);
  while (L.total > disp && s > 0.55) { s -= 0.04; L = blocos(s); }
  // espaço que sobra vira respiro entre os blocos (até um limite) e o resto centraliza
  const sobra = Math.max(0, disp - L.total);
  const extra = Math.min(sobra * 0.6 / Math.max(1, L.B.length - 1), story ? 40 : 22);
  let y = inicio + (sobra - extra * (L.B.length - 1)) / 2;
  for (const b of L.B) { b.desenha(y); y += b.h + L.gap + extra; }
  return canvas;
}
