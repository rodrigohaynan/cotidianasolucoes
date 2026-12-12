/* Som ambiente opcional. Começa DESLIGADO e só toca quando o visitante liga (os navegadores bloqueiam som automático).
   - TRILHA vazia: gera uma trilha ambiente suave no próprio navegador (sem arquivo e sem direitos autorais).
   - Para usar sua música: salve o arquivo em audio/trilha.mp3 (com direito de uso) e troque TRILHA para 'audio/trilha.mp3'. */
(function () {
  'use strict';
  var btn = document.getElementById('som');
  if (!btn) return;
  var TRILHA = 'audio/trilha.mp3'; /* trilha original de impacto (scripts/gerar_trilha.py); '' = trilha suave gerada no navegador */
  var VOLUME = 0.5;            /* volume do MP3 (0 a 1) */
  var ctx = null, mestre = null, ligado = false, timer = null, audio = null, temMp3 = !!TRILHA;

  function verificarMp3() { return Promise.resolve(temMp3); }

  /* acordes suaves (frequências em Hz): Dó maj7, Lá m9, Fá maj7, Sol6 */
  var ACORDES = [[130.81, 196.0, 246.94, 329.63], [110.0, 164.81, 246.94, 261.63], [87.31, 174.61, 220.0, 329.63], [98.0, 146.83, 246.94, 293.66]];
  var passo = 0;
  function montar() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    mestre = ctx.createGain(); mestre.gain.value = 0;
    var filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 900; filtro.Q.value = 0.4;
    var atraso = ctx.createDelay(); atraso.delayTime.value = 0.42;
    var retorno = ctx.createGain(); retorno.gain.value = 0.38;
    filtro.connect(mestre); filtro.connect(atraso); atraso.connect(retorno); retorno.connect(atraso); retorno.connect(mestre);
    mestre.connect(ctx.destination);
    mestre.entrada = filtro;
  }
  function tocarAcorde() {
    var t = ctx.currentTime, dur = 7;
    ACORDES[passo % ACORDES.length].forEach(function (f, i) {
      ['sine', 'triangle'].forEach(function (tipo, j) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = tipo; o.frequency.value = f * (j ? 2.0 : 1); o.detune.value = (i - 1.5) * 4 + (j ? 6 : -6);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(j ? 0.018 : 0.045, t + 2.2);
        g.gain.linearRampToValueAtTime(0, t + dur + 1.5);
        o.connect(g); g.connect(mestre.entrada); o.start(t); o.stop(t + dur + 1.6);
      });
    });
    passo++;
  }
  function ligarSintese() {
    if (!ctx) montar();
    ctx.resume();
    mestre.gain.cancelScheduledValues(ctx.currentTime);
    mestre.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 2);
    tocarAcorde(); timer = setInterval(tocarAcorde, 6500);
  }
  function desligarSintese() {
    if (!ctx) return;
    clearInterval(timer);
    mestre.gain.cancelScheduledValues(ctx.currentTime);
    mestre.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
    setTimeout(function () { if (!ligado) ctx.suspend(); }, 900);
  }

  function atualizarBotao() {
    btn.setAttribute('aria-pressed', ligado);
    btn.setAttribute('aria-label', ligado ? 'Desligar música' : 'Ligar música');
  }
  btn.addEventListener('click', function () {
    ligado = !ligado; atualizarBotao();
    verificarMp3().then(function (mp3) {
      if (mp3) {
        if (!audio) { audio = new Audio(TRILHA); audio.loop = true; audio.volume = VOLUME; }
        if (ligado) audio.play().catch(function () { ligado = false; atualizarBotao(); }); else audio.pause();
      } else {
        try { if (ligado) ligarSintese(); else desligarSintese(); } catch (e) { ligado = false; atualizarBotao(); }
      }
    });
  });
  /* pausa quando a aba fica oculta */
  document.addEventListener('visibilitychange', function () {
    if (!ligado) return;
    if (document.hidden) { if (audio) audio.pause(); if (ctx) ctx.suspend(); }
    else { if (audio && temMp3) audio.play().catch(function () {}); if (ctx && !temMp3) ctx.resume(); }
  });
})();
