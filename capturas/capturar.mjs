// Tira capturas de tela (computador 1366x860 e celular 390x844) de cada endereço em capturas/urls.txt.
import { chromium } from 'playwright';
import fs from 'node:fs';

const linhas = fs.readFileSync('capturas/urls.txt', 'utf8').split('\n')
  .map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));

const browser = await chromium.launch({ args: ['--lang=pt-BR'], env: { ...process.env, LANG: 'pt_BR.UTF-8', LANGUAGE: 'pt_BR' } });
for (const linha of linhas) {
  const [nome, url] = linha.split(/\s+/);
  for (const [sufixo, viewport, mobile] of [['d', { width: 1366, height: 860 }, false], ['m', { width: 390, height: 844 }, true]]) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, locale: 'pt-BR' });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `capturas/${nome}-${sufixo}.png` });
    await page.screenshot({ path: `capturas/${nome}-${sufixo}-inteira.png`, fullPage: true });
    await ctx.close();
    console.log('ok', nome, sufixo);
  }
}
await browser.close();
