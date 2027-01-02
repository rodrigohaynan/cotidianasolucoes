/* Cotidiana Soluções — portfólio: projetos, modal, filme por rolagem, formulário e animações (GSAP + ScrollTrigger). */
(function () {
  'use strict';
  var WA = '5567998782528';
  var P = window.PROJETOS || [];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var poucoMov = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var celular = matchMedia('(max-width: 759px)').matches;
  var seta = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';

  /* ---------- topo e menu ---------- */
  var topo = $('#topo'), menu = $('#menu'), menuBtn = $('#menuBtn');
  var aoRolar = function () { topo.classList.toggle('solido', window.scrollY > 20); };
  window.addEventListener('scroll', aoRolar, { passive: true }); aoRolar();
  menuBtn.addEventListener('click', function () {
    var abrir = !menu.classList.contains('aberto');
    menu.classList.toggle('aberto', abrir);
    menuBtn.setAttribute('aria-expanded', abrir);
    menuBtn.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
  });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { menu.classList.remove('aberto'); menuBtn.setAttribute('aria-expanded', 'false'); }); });

  /* ---------- faixa de nomes ---------- */
  var nomes = P.filter(function (p) { return p.cat !== 'Jogos'; }).map(function (p) { return '<span>' + esc(p.name) + '</span>'; }).join('');
  $('#trilho').innerHTML = nomes + nomes;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { $('.faixa').classList.toggle('parada', !en[0].isIntersecting); }).observe($('.faixa'));

  /* ---------- projetos ---------- */
  var CATS = ['Todos', 'Plataformas', 'Gestão', 'Apps', 'Ferramentas', 'Jogos'];
  var atual = 'Todos';
  var grade = $('#grade'), filtros = $('#filtros');

  var V = '?v=20270101';  /* mude ao trocar telas ou quadros: quem já visitou vê a versão nova */

  /* no computador são 3 por linha; se sobrar 1 ou 2, os primeiros cards comuns ficam mais largos para não deixar vazio */
  function card(p, i, lista) {
    var grande = p.destaque && atual === 'Todos';
    var n = lista.filter(function (x) { return !(x.destaque && atual === 'Todos'); }).length, sobra = n % 3;
    var largos = sobra === 2 ? 2 : (sobra === 1 && n > 1 ? 4 : 0);
    return '<a class="card' + (grande ? ' grande' : (i - (lista.length - n) < largos ? ' larga' : '')) + '" href="#projeto-' + p.id + '" data-id="' + p.id + '">' +
      '<div class="img"><span class="tipo">' + esc(p.servico) + '</span><img src="img/' + p.img + '-d.webp' + V + '" alt="Tela do ' + esc(p.name) + '" width="1100" height="693" loading="lazy" decoding="async"></div>' +
      '<div class="txt"><h3>' + esc(p.name) + seta + '</h3><p class="tag">' + esc(p.tag) + '</p>' +
      '<p class="res"><b>Resultado</b><span>' + esc(p.resultado) + '</span></p></div></a>';
  }
  function desenhar() {
    var lista = P.filter(function (p) { return atual === 'Todos' || p.cat === atual; });
    grade.innerHTML = lista.map(card).join('');
    filtros.innerHTML = CATS.map(function (c) {
      var n = c === 'Todos' ? P.length : P.filter(function (p) { return p.cat === c; }).length;
      return n ? '<button type="button" data-c="' + c + '" aria-pressed="' + (c === atual) + '">' + c + ' (' + n + ')</button>' : '';
    }).join('');
    if (window.gsap && !poucoMov) gsap.fromTo($$('.card', grade), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .55, stagger: .06, ease: 'power2.out' });
  }
  filtros.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; atual = b.dataset.c; desenhar(); });
  /* brilho que segue o mouse no card */
  grade.addEventListener('pointermove', function (e) {
    var c = e.target.closest('.card'); if (!c) return;
    var r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  });
  desenhar();

  /* ---------- modal de detalhes ---------- */
  var det = $('#det'), corpo = $('#detCorpo');
  function abrir(id, semHash) {
    var p = P.find(function (x) { return x.id === id; }); if (!p) return;
    corpo.innerHTML =
      '<p class="olho">' + esc(p.servico) + ' · ' + esc(p.tag) + '</p>' +
      '<h2 id="detTitulo">' + esc(p.name) + '</h2>' +
      '<p class="linha1">' + esc(p.one) + '</p>' +
      '<p class="res-g"><b>Resultado</b><span>' + esc(p.resultado) + '</span></p>' +
      '<div class="galeria"><img class="d" src="img/' + p.img + '-d.webp' + V + '" alt="' + esc(p.name) + ' no computador" width="1100" height="693" decoding="async">' +
      '<img class="m" src="img/' + p.img + '-m.webp' + V + '" alt="' + esc(p.name) + ' no celular" width="390" height="844" decoding="async"></div>' +
      '<div class="cols"><div><h3>O que o sistema faz</h3><ul>' + p.does.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></div>' +
      '<div><h3>Onde se aplica</h3><div class="chips">' + p.fit.map(function (f) { return '<span>' + esc(f) + '</span>'; }).join('') + '</div>' +
      '<h3 style="margin-top:24px">Recursos</h3><p style="color:var(--soft)">' + esc(p.stack) + '</p></div></div>' +
      (p.note ? '<p class="nota">' + esc(p.note) + '</p>' : '') +
      '<div class="acoes-det">' + (p.url ? '<a class="btn btn-sec" href="' + esc(p.url) + '" target="_blank" rel="noopener">Ver online: ' + esc(p.label || p.name) + '</a>' : '') +
      '<a class="btn btn-pri" href="https://wa.me/' + WA + '?text=' + encodeURIComponent('Olá, Cotidiana Soluções! Vi o projeto ' + p.name + ' no portfólio e quero algo parecido.') + '" target="_blank" rel="noopener">Quero algo assim</a></div>';
    if (typeof det.showModal === 'function') { if (!det.open) det.showModal(); } else det.setAttribute('open', '');
    det.scrollTop = 0;
    if (!semHash && location.hash !== '#projeto-' + id) history.pushState(null, '', '#projeto-' + id);
    if (window.gsap && !poucoMov) gsap.from(corpo.children, { opacity: 0, y: 18, duration: .45, stagger: .04, ease: 'power2.out' });
  }
  function fechar() {
    if (det.open) det.close();
    if (/^#projeto-/.test(location.hash)) history.pushState(null, '', location.pathname + '#projetos');
  }
  grade.addEventListener('click', function (e) { var c = e.target.closest('.card'); if (!c) return; e.preventDefault(); abrir(c.dataset.id); });
  $('#detFechar').addEventListener('click', fechar);
  det.addEventListener('click', function (e) { if (e.target === det) fechar(); });
  det.addEventListener('cancel', function (e) { e.preventDefault(); fechar(); });
  function rota() { var m = location.hash.match(/^#projeto-([\w-]+)/); if (m) abrir(m[1], true); else if (det.open) det.close(); }
  window.addEventListener('popstate', rota); rota();

  /* ---------- filme controlado pela rolagem (quadros num canvas) ---------- */
  (function () {
    var sec = $('#destaque'), cv = $('#filmeCanvas'), ctx = cv.getContext('2d'), barra = $('#filmeBarra');
    var legs = $$('.leg', sec), quadros = [], cfg = null, ultimo = -1, pedido = false, progresso = 0;
    function tamanho() {
      /* resolução limitada: o quadro tem 1440 px, desenhar maior só pesa */
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5, 1600 / Math.max(1, cv.clientWidth));
      cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); ultimo = -1; pintar();
    }
    function desenharImg(img, t) {
      var W = cv.width, H = cv.height, iw = img.naturalWidth, ih = img.naturalHeight;
      var foco = (cfg && cfg.foco_x) || [0, 1], s, x, y;
      if (W / H >= 1.5) {
        /* tela larga: preenche tudo e garante o celular à direita visível; legendas ficam à esquerda */
        s = Math.max(W / iw, H / ih);
        x = (W - iw * s) / 2; y = (H - ih * s) / 2;
        if (foco[1] * iw * s + x > W - 8) x = W - 8 - foco[1] * iw * s;
      } else {
        /* celular/tablet: aproxima nos aparelhos e coloca no alto; legendas embaixo */
        var fw = (foco[1] - foco[0]) * iw;
        s = Math.min(W * 1.3 / fw, H * .66 / (ih * .82));
        /* quando o celular entra em cena, desliza e aproxima para ele aparecer inteiro, sem cortar na borda */
        var k = Math.max(0, Math.min(1, (t - .5) / .3)); k = k * k * (3 - 2 * k);
        var x0 = W / 2 - ((foco[0] + foco[1]) / 2 + .02) * iw * s;
        s *= 1 + .12 * k;
        x = x0 + (W * .95 - foco[1] * iw * s - x0) * k; y = Math.max(H * .13 - ih * .14 * s, H * .6 - ih * .9 * s) + H * .035 * k;
      }
      ctx.fillStyle = '#050d18'; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(img, x, y, iw * s, ih * s);
    }
    function pintar() {
      pedido = false;
      if (!quadros.length) return;
      var i = Math.min(quadros.length - 1, Math.round(progresso * (quadros.length - 1)));
      /* se o quadro ainda não carregou, usa o mais próximo já carregado */
      for (var k = 0; k < quadros.length && !(quadros[i] && quadros[i].complete && quadros[i].naturalWidth); k++) i = Math.max(0, i - 1);
      if (i !== ultimo && quadros[i] && quadros[i].naturalWidth) { desenharImg(quadros[i], i / Math.max(1, quadros.length - 1)); ultimo = i; }
    }
    var visivel = false, marcado = false;
    function aoRolarFilme() { if (visivel && !marcado) { marcado = true; requestAnimationFrame(function () { marcado = false; atualizar(); }); } }
    function atualizar() {
      var r = sec.getBoundingClientRect(), total = sec.offsetHeight - innerHeight;
      progresso = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
      barra.style.width = (progresso * 100) + '%';
      var ativo = 0; legs.forEach(function (l, n) { if (progresso >= (n ? +legs[n - 1].dataset.ate : 0)) ativo = n; });
      legs.forEach(function (l, n) { if (l.classList.contains('on') !== (n === ativo)) l.classList.toggle('on', n === ativo); });
      pintar();
    }
    function carregar() {
      fetch('video/quadros.json' + V).then(function (r) { return r.json(); }).then(function (c) {
        cfg = c;
        var passo = celular ? 2 : 1;  /* no celular, metade dos quadros: mais leve */
        for (var n = 1; n <= c.total; n += passo) {
          var img = new Image(); img.decoding = 'async';
          img.src = c.pasta + c.prefixo + String(n).padStart(c.digitos, '0') + '.' + c.extensao + V;
          /* decodifica antes de usar, para não engasgar na hora de desenhar */
          img.onload = function () { var im = this; (im.decode ? im.decode() : Promise.resolve()).catch(function () {}).then(function () { ultimo = -1; if (!pedido) { pedido = true; requestAnimationFrame(pintar); } }); };
          quadros.push(img);
        }
        if (poucoMov) { progresso = 1; legs.forEach(function (l) { l.classList.remove('on'); }); legs[legs.length - 1].classList.add('on'); }
      }).catch(function () { /* sem quadros: fica só o fundo e as legendas */ });
    }
    tamanho();
    window.addEventListener('resize', tamanho);
    if (!poucoMov) window.addEventListener('scroll', aoRolarFilme, { passive: true });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visivel = en[0].isIntersecting; if (visivel) atualizar(); }).observe(sec);
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); carregar(); } }, { rootMargin: '900px 0px' });
      io.observe(sec);
    } else carregar();
    atualizar();
  })();

  /* ---------- formulário ---------- */
  var form = $('#formContato'), status = $('#formStatus');
  function textoWhats() {
    return 'Olá, Cotidiana Soluções! Sou ' + (form.nome.value || '...') + '.\nPreciso de: ' + form.tipo.value + '.\n' + (form.mensagem.value || '') + '\nContato: ' + (form.contato.value || '');
  }
  $('#viaWhats').addEventListener('click', function () {
    window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(textoWhats()), '_blank', 'noopener');
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.reportValidity()) return;
    status.className = 'status'; status.textContent = 'Enviando...';
    var dados = new URLSearchParams(new FormData(form)).toString();
    fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: dados })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        form.reset(); status.className = 'status ok';
        status.textContent = 'Mensagem enviada! Respondemos em breve. Se preferir, chame no WhatsApp.';
      })
      .catch(function () {
        status.className = 'status erro';
        status.textContent = 'Não foi possível enviar agora. Use o botão "Enviar pelo WhatsApp".';
      });
  });

  /* ---------- animações (GSAP + ScrollTrigger) ---------- */
  function animar() {
    var d = document.documentElement;
    if (poucoMov || !window.gsap || !window.ScrollTrigger) { d.classList.remove('anim'); return; }
    gsap.registerPlugin(ScrollTrigger);
    gsap.to('.hero h1 .linha > span', { y: 0, duration: 1, ease: 'power4.out', stagger: .12, delay: .1 });
    $$('[data-rev]').forEach(function (el) {
      gsap.to(el, { opacity: 1, y: 0, duration: .9, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    var mm = gsap.matchMedia();
    mm.add('(min-width: 960px)', function () {
      /* profundidade leve no notebook e no celular da abertura (só no computador) */
      gsap.to('#palco .note', { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('#palco .cel', { yPercent: -22, rotate: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('#trilha', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '#passos', start: 'top 75%', end: 'bottom 60%', scrub: true } });
      gsap.set('#trilha', { scaleX: 0 });
    });
    mm.add('(max-width: 959px)', function () {
      gsap.set('#trilha', { scaleY: 0 });
      gsap.to('#trilha', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '#passos', start: 'top 75%', end: 'bottom 60%', scrub: true } });
    });
  }
  if (document.readyState === 'complete') animar(); else window.addEventListener('load', animar);
})();
