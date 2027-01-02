// Fontes das artes (servidas pelo próprio site, as mesmas do robô do WhatsApp).
// Usado pelo robô de artes de pesar e pelo módulo de notícias.
import { FONTES } from './pesar/arte.js';

let prontas = null;
export function carregaFontes() {
  prontas ||= Promise.all([
    ['Cormorant', FONTES.nome, '700', 'normal'], ['Cormorant', FONTES.nome, '600', 'normal'], ['Cormorant', FONTES.nome, '600', 'italic', '600i'],
    ['DMSans', FONTES.texto, '400'], ['DMSans', FONTES.texto, '500'], ['DMSans', FONTES.texto, '700'],
    ['Montserrat', FONTES.titulo, '700'], ['Montserrat', FONTES.titulo, '800'], ['Oswald', FONTES.condensada, '600'], ['Oswald', FONTES.condensada, '700'],
  ].map(([arq, fam, peso, estilo = 'normal', suf]) => {
    const f = new FontFace(fam, `url(/admin/fontes/${arq}-${suf || peso}.ttf)`, { weight: peso, style: estilo });
    document.fonts.add(f);
    return f.load().catch(() => null);
  }));
  return prontas;
}
