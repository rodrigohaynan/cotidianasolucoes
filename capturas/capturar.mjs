// Tira capturas de tela (computador 1366x860 e celular 390x844) de cada endereço em capturas/urls.txt.
import { chromium } from 'playwright';
import fs from 'node:fs';

const linhas = fs.readFileSync('capturas/urls.txt', 'utf8').split('\n')
  .map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

const browser = await chromium.launch({ args: ['--lang=pt-BR'], env: { ...process.env, LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt_BR' } });
for (const linha of linhas) {
  const [nome, url, modo] = linha.split(/\s+/); // modo "completo": também tira telas ao rolar e a página inteira
  for (const [sufixo, viewport, mobile] of [['d', { width: 1366, height: 860 }, false], ['m', { width: 390, height: 844 }, true]]) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, locale: 'pt-BR' });
    const page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', (e) => erros.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch((e) => erros.push('abrir: ' + e.message.split('\n')[0]));
    await page.waitForTimeout(3000);
    // esconde selos de hospedagem (ex.: "Powered by ...") que não fazem parte do sistema
    const esconder = () => page.evaluate(() => {
      const fixo = (n) => { while (n.parentElement && n.parentElement !== document.body && getComputedStyle(n).position !== 'fixed') n = n.parentElement; return n; };
      for (const f of document.querySelectorAll('iframe')) if (/netlify|badge/i.test(f.src + f.id + f.className)) fixo(f).style.setProperty('display', 'none', 'important');
      for (const el of document.querySelectorAll('[id*="netlify" i],[class*="netlify" i]')) fixo(el).style.setProperty('display', 'none', 'important');
      const walk = (root) => {
        for (const el of root.querySelectorAll('*')) {
          if (el.shadowRoot) { if (/powered by/i.test(el.shadowRoot.textContent || '')) fixo(el).style.setProperty('display', 'none', 'important'); walk(el.shadowRoot); }
          const t = el.textContent || '';
          if (/powered by/i.test(t) && t.length < 60) fixo(el).style.setProperty('display', 'none', 'important');
        }
      };
      walk(document);
    });
    await esconder();
    await page.waitForTimeout(1500);
    await esconder();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `capturas/${nome}-${sufixo}.png` });
    if (modo !== 'completo') {
      fs.writeFileSync(`capturas/${nome}-${sufixo}-console.txt`, erros.join('\n') || 'sem erros');
      await ctx.close(); console.log('ok', nome, sufixo); continue;
    }
    // rola a página aos poucos (carrega imagens e animações) e tira 4 telas ao longo dela
    const alt = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0, k = 1; y <= alt; y += 300) {
      await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(120);
      if (y >= (alt * k) / 4 - 150 && k <= 4) { await page.waitForTimeout(700); await page.screenshot({ path: `capturas/${nome}-${sufixo}-rolagem${k}.png` }); k++; }
    }
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(800);
    // na página inteira, tira o que fica preso embaixo da tela (menu do celular, botões flutuantes), para não aparecer no meio
    await page.evaluate(() => { for (const el of document.querySelectorAll('body *')) {
      if (getComputedStyle(el).position === 'fixed' && el.getBoundingClientRect().top > innerHeight / 2) el.style.setProperty('display', 'none', 'important');
    } });
    await page.screenshot({ path: `capturas/${nome}-${sufixo}-inteira.png`, fullPage: true });
    fs.writeFileSync(`capturas/${nome}-${sufixo}-console.txt`, erros.join('\n') || 'sem erros');
    await ctx.close();
    console.log('ok', nome, sufixo);
  }
}
await browser.close();
