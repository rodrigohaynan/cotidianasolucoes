// Ponte Cotidiana → plataforma do cliente (ex.: ASPRA-MS, Aprovação de mídia).
// Sem senha nem chave guardada: a Cotidiana abre a tela de aprovação do cliente numa janela; a pessoa
// faz login lá (com o acesso dela, setor Comunicação ou administrador) e a plataforma avisa que está
// pronta. Só então a Cotidiana entrega o pacote, e só para o endereço configurado. Quem confirma o
// envio é a pessoa logada na plataforma do cliente.
//
// Mensagens (window.postMessage), versão 1:
//   plataforma → cotidiana  { tipo: 'cotidiana-midia-pronto' }
//   cotidiana  → plataforma { tipo: 'cotidiana-midia-pacote', pacote }
//   plataforma → cotidiana  { tipo: 'cotidiana-midia-recebido', pacote: id, itens: n }
//   cotidiana  → plataforma { tipo: 'cotidiana-midia-pedir-retorno', pacote: id }
//   plataforma → cotidiana  { tipo: 'cotidiana-midia-retorno', pacote: id, itens: [{ ref, status, escolhida, obs, por, em }] }
// Sem janela (bloqueador de pop-up), o pacote pode ir como arquivo .json: "Importar pacote" na plataforma.

export const VERSAO = 1;
export const PADRAO_ASPRA = 'https://aspra-plataforma.netlify.app/#/painel/aprovacoes';

export function origemDe(url) { try { const u = new URL(url); return u.protocol === 'https:' || u.hostname === 'localhost' ? u.origin : null; } catch { return null; } }
// Endereço que a janela abre: o mesmo do cliente com ?receber=cotidiana (antes do #)
export function enderecoJanela(url) {
  const u = new URL(url); u.searchParams.set('receber', 'cotidiana'); return u.toString();
}

let aberta = null;
// Abre a plataforma e espera ela dizer que está pronta. acao(janela, origem) roda a cada "pronto".
function conversa(url, { aoPronto, aoMsg, tempo = 15 * 60 * 1000 }) {
  const origem = origemDe(url);
  if (!origem) return Promise.reject(new Error('Endereço da plataforma inválido (precisa ser https).'));
  // janela da plataforma ainda aberta (e já logada) desta mesma sessão: reaproveita sem recarregar
  const reusa = aberta && !aberta.jan.closed && aberta.origem === origem;
  const jan = reusa ? aberta.jan : window.open(enderecoJanela(url), 'cotidiana-aprovacao');
  if (!jan) return Promise.reject(Object.assign(new Error('O navegador bloqueou a janela. Libere pop-ups ou use "Baixar pacote".'), { popup: true }));
  aberta = { jan, origem };
  if (reusa) { try { jan.focus(); } catch { } setTimeout(() => aoPronto(jan, origem), 0); }
  return new Promise((ok, falha) => {
    const fim = (fn, v) => { clearInterval(vigia); clearTimeout(limite); window.removeEventListener('message', ouve); fn(v); };
    function ouve(e) {
      if (e.origin !== origem || e.source !== jan || !e.data || typeof e.data !== 'object') return;
      if (e.data.tipo === 'cotidiana-midia-pronto') aoPronto(jan, origem);
      else { const r = aoMsg(e.data); if (r !== undefined) fim(ok, r); }
    }
    window.addEventListener('message', ouve);
    const vigia = setInterval(() => { if (jan.closed) fim(falha, new Error('A janela da plataforma foi fechada antes de terminar.')); }, 800);
    const limite = setTimeout(() => fim(falha, new Error('A plataforma não respondeu. Faça login nela e tente de novo.')), tempo);
  });
}

export function enviaPacote(url, pacote) {
  return conversa(url, {
    aoPronto: (jan, origem) => jan.postMessage({ tipo: 'cotidiana-midia-pacote', pacote }, origem),
    aoMsg: d => d.tipo === 'cotidiana-midia-recebido' && d.pacote === pacote.id ? d : undefined,
  });
}
export function pedeRetorno(url, pacoteId) {
  return conversa(url, {
    aoPronto: (jan, origem) => jan.postMessage({ tipo: 'cotidiana-midia-pedir-retorno', pacote: pacoteId }, origem),
    aoMsg: d => d.tipo === 'cotidiana-midia-retorno' && d.pacote === pacoteId && Array.isArray(d.itens) ? d : undefined,
  });
}
export function baixaPacote(pacote) {
  const blob = new Blob([JSON.stringify(pacote)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `midias-${(pacote.cliente || 'cliente').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${pacote.semana}.json`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
