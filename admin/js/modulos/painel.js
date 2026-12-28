// Início: o que precisa ser feito hoje, o que vem nos próximos dias e três números do negócio.
// Funil, carga por pessoa e ranking de potencial ficam nas áreas próprias (Clientes, Agenda > Tarefas, Clientes > Mapa).
import { sb, q, nomeDe, corDe, equipe } from '../supa.js';
import { h, limpa, moeda, horaBR, dataBR, hojeISO, etiqueta, erroEm, toast } from '../ui.js';
import { abreForm } from '../crud.js';
import { CFG } from './cadastros.js';
import { CFG_AGENDA } from './agenda.js';
import { CFG_CAIXA } from './caixa.js';
import { atrasado as midiaAtrasada } from '../midia/fluxo.js';

const PESO = { alta: 0, media: 1, baixa: 2 };
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

export async function render(el, ctx) {
  const eu = ctx.membro.email;
  let quem = localStorage.getItem('inicio-quem') === 'equipe' ? 'equipe' : 'eu';
  const agora = new Date(), hora = agora.getHours();
  const corpo = h('div', { class: 'inicio' }, h('p', { class: 'vazio' }, 'Carregando…'));
  el.append(h('div', { class: 'ini-topo' },
    h('div', {},
      h('p', { class: 'ola' }, (hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite') + ', ' + ctx.membro.nome.split(' ')[0] + '.'),
      h('p', { class: 'ini-data' }, agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))),
    menuNovo()), corpo);
  await carrega();

  function menuNovo() {
    const abre = (cfg, padroes) => async () => { menu.open = false; if (await abreForm(cfg, null, padroes())) carrega(); };
    const item = (rot, fn) => h('button', { type: 'button', onclick: fn }, rot);
    const menu = h('details', { class: 'ini-novo', onkeydown: e => { if (e.key === 'Escape') menu.open = false; }, onfocusout: e => { if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false; } },
      h('summary', { class: 'btn pri' }, '+ Adicionar'),
      h('div', { class: 'ini-novo-lista' },
        item('Compromisso', abre(CFG_AGENDA, () => { const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0); return { inicio: d.toISOString(), responsavel: eu }; })),
        item('Cliente ou lead', abre(CFG.clientes, () => ({ responsavel: eu }))),
        item('Entrada no caixa', abre(CFG_CAIXA, () => ({ tipo: 'entrada', data: hojeISO(), pago: true }))),
        item('Despesa', abre(CFG_CAIXA, () => ({ tipo: 'saida', data: hojeISO(), pago: true })))));
    return menu;
  }

  async function carrega() {
    try {
      const hoje = hojeISO();
      const ini = new Date(); ini.setHours(0, 0, 0, 0);
      const fim = new Date(ini); fim.setDate(fim.getDate() + 8); // hoje + 7 dias
      const [, clientes, contratos, caixa, agenda, tarHoje, tarAntes, plats, midia] = await Promise.all([
        equipe(),
        q(sb.from('crm_clientes').select('id,status,valor_estimado')),
        q(sb.from('crm_contratos').select('status,mensalidade')),
        q(sb.from('crm_caixa').select('tipo,valor,pago,data').gte('data', hoje.slice(0, 7) + '-01')),
        q(sb.from('crm_agenda').select('*').gte('inicio', ini.toISOString()).lt('inicio', fim.toISOString()).eq('concluido', false).order('inicio')),
        q(sb.from('crm_tarefas').select('*').eq('dia', hoje)),
        q(sb.from('crm_tarefas').select('*').lt('dia', hoje).eq('feito', false)),
        q(sb.from('crm_plataformas').select('*').eq('status', 'ativo').not('proxima_data', 'is', null).lte('proxima_data', hojeISO(7)).order('proxima_data')),
        // a Mídia não pode derrubar o Início se ainda não estiver configurada
        q(sb.from('crm_midia_conteudos').select('estado,prazo')).catch(() => []),
      ]);
      const abertos = clientes.filter(c => !['fechado', 'perdido'].includes(c.status));
      const ativos = contratos.filter(c => c.status === 'ativo');
      const soma = t => caixa.filter(c => c.tipo === t && c.pago).reduce((a, c) => a + Number(c.valor), 0);
      const saldo = soma('entrada') - soma('saida');
      const novos = clientes.filter(c => c.status === 'lead').length;
      const nMidia = e => midia.filter(c => c.estado === e).length;
      const atrasadas = midia.filter(c => midiaAtrasada(c, hoje)).length;

      const avisos = [
        novos && ['#/clientes', plural(novos, 'lead novo sem contato', 'leads novos sem contato')],
        nMidia('revisao_interna') && ['#/midia/aprovacao?estado=revisao_interna', plural(nMidia('revisao_interna'), 'conteúdo para revisar', 'conteúdos para revisar')],
        nMidia('aguardando_cliente') && ['#/midia/aprovacao?estado=aguardando_cliente', plural(nMidia('aguardando_cliente'), 'conteúdo esperando o cliente', 'conteúdos esperando o cliente')],
        atrasadas && ['#/midia/aprovacao?atrasado=1', plural(atrasadas, 'conteúdo atrasado', 'conteúdos atrasados'), true],
      ].filter(Boolean);

      const listas = h('div', { class: 'ini-grade' });
      limpa(corpo).append(...[
        avisos.length ? h('nav', { class: 'ini-avisos', 'aria-label': 'Precisa de atenção' }, avisos.map(([href, txt, urgente]) => h('a', { href, class: urgente ? 'urgente' : '' }, txt))) : null,
        listas,
        h('nav', { class: 'ini-numeros', 'aria-label': 'Números do negócio' },
          numero('Leads em aberto', abertos.length, '#/clientes', moeda(abertos.reduce((a, c) => a + Number(c.valor_estimado || 0), 0)) + ' em negociação'),
          numero('Contratos ativos', ativos.length, '#/contratos', moeda(ativos.reduce((a, c) => a + Number(c.mensalidade || 0), 0)) + ' por mês'),
          numero('Saldo do mês', moeda(saldo), '#/caixa', `${moeda(soma('entrada'))} entrou, ${moeda(soma('saida'))} saiu`, saldo < 0 ? 'neg' : ''))].filter(Boolean));
      pintaListas();

      function pintaListas() {
        const meu = x => quem === 'equipe' || !x.responsavel || x.responsavel === eu;
        const dono = x => quem === 'equipe' && x.responsavel ? etiqueta(nomeDe(x.responsavel), corDe(x.responsavel)) : null;
        const diaDe = a => new Date(a.inicio).toLocaleDateString('sv-SE');
        const linha = (quando, txt, x, abrir, atrasado) => h('li', { class: atrasado ? 'atrasado' : '' },
          h('span', { class: 'quando' }, quando), h('button', { type: 'button', class: 'txt', onclick: abrir }, txt), dono(x));
        const edita = (cfg, x) => async () => { if (await abreForm(cfg, x)) carrega(); };
        const compromisso = (a, quando) => linha(quando, a.titulo, a, edita(CFG_AGENDA, a));
        const acao = (p, quando) => linha(quando, p.nome + (p.proxima_acao ? ': ' + p.proxima_acao : ''), p, edita(CFG.plataformas, p), p.proxima_data < hoje);

        const tarefas = [...tarAntes, ...tarHoje].filter(meu)
          .sort((a, b) => a.feito - b.feito || PESO[a.prioridade] - PESO[b.prioridade] || a.dia.localeCompare(b.dia));
        const agHoje = agenda.filter(a => meu(a) && diaDe(a) === hoje), agDepois = agenda.filter(a => meu(a) && diaDe(a) > hoje);
        const plHoje = plats.filter(p => meu(p) && p.proxima_data <= hoje), plDepois = plats.filter(p => meu(p) && p.proxima_data > hoje);
        const depois = [
          ...agDepois.map(a => [a.inicio, compromisso(a, dataBR(a.inicio).slice(0, 5) + ' ' + horaBR(a.inicio))]),
          ...plDepois.map(p => [new Date(p.proxima_data + 'T00:00:00').toISOString(), acao(p, dataBR(p.proxima_data).slice(0, 5))]),
        ].sort((a, b) => a[0].localeCompare(b[0])).map(x => x[1]);

        const nova = h('input', { placeholder: 'Nova tarefa para hoje', 'aria-label': 'Nova tarefa para hoje', maxlength: 200 });
        const troca = v => h('button', { type: 'button', 'aria-pressed': String(quem === v), onclick: () => { quem = v; localStorage.setItem('inicio-quem', v); pintaListas(); } }, v === 'eu' ? 'Só eu' : 'Equipe');
        const vazioHoje = !agHoje.length && !plHoje.length && !tarefas.length;

        limpa(listas).append(
          h('section', { class: 'bloco' },
            h('header', {}, h('h2', {}, 'Hoje'), h('div', { class: 'troca', role: 'group', 'aria-label': 'De quem mostrar' }, troca('eu'), troca('equipe'))),
            agHoje.length || plHoje.length ? h('ul', { class: 'ini-lista' },
              agHoje.map(a => compromisso(a, horaBR(a.inicio))),
              plHoje.map(p => acao(p, p.proxima_data < hoje ? 'era ' + dataBR(p.proxima_data).slice(0, 5) : 'hoje'))) : null,
            tarefas.length ? h('ul', { class: 'ini-lista' }, tarefas.map(t => {
              const chk = h('input', { type: 'checkbox', checked: t.feito, onchange: async () => {
                try { await q(sb.from('crm_tarefas').update({ feito: chk.checked }).eq('id', t.id)); carrega(); }
                catch (e) { chk.checked = !chk.checked; toast(e.message, 'erro'); }
              } });
              return h('li', { class: t.feito ? 'feito' : t.dia < hoje ? 'atrasado' : '' }, h('label', {}, chk, h('span', {}, t.titulo)),
                t.dia < hoje ? h('span', { class: 'quando' }, 'era ' + dataBR(t.dia).slice(0, 5)) : null,
                t.prioridade === 'alta' && !t.feito ? etiqueta('Alta', '#e2654f') : null, dono(t));
            })) : null,
            vazioHoje ? h('p', { class: 'ini-vazio' }, 'Nada para hoje. Escreva abaixo a primeira tarefa.') : null,
            h('form', { class: 'ini-nova', onsubmit: async e => {
              e.preventDefault(); const titulo = nova.value.trim(); if (!titulo) return;
              try { await q(sb.from('crm_tarefas').insert({ titulo, dia: hoje, responsavel: eu, prioridade: 'media' })); await carrega(); corpo.querySelector('.ini-nova input')?.focus(); }
              catch (err) { toast(err.message, 'erro'); }
            } }, nova, h('button', { class: 'btn sec', type: 'submit' }, 'Adicionar'))),
          h('section', { class: 'bloco' },
            h('header', {}, h('h2', {}, 'Próximos 7 dias'), h('a', { href: '#/agenda' }, 'Ver agenda')),
            depois.length ? h('ul', { class: 'ini-lista' }, depois.slice(0, 7)) : h('p', { class: 'ini-vazio' }, 'Nada marcado.'),
            depois.length > 7 ? h('p', { class: 'dica' }, `E mais ${depois.length - 7}.`) : null));
      }
    } catch (e) { erroEm(corpo, e); }
  }
}

function numero(rot, val, href, sub, cls = '') {
  return h('a', { href, class: cls }, h('small', {}, rot), h('strong', {}, val), h('span', {}, sub));
}
