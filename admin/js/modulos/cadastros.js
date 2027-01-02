import { telaLista } from '../crud.js';
import { h, moeda, waLink } from '../ui.js';

export const STATUS_CLIENTE = [
  { v: 'lead', r: 'Lead novo' }, { v: 'contato', r: 'Em contato' }, { v: 'proposta', r: 'Proposta enviada' },
  { v: 'fechado', r: 'Fechado' }, { v: 'perdido', r: 'Perdido' }];
export const CORES_STATUS = { lead: '#2f7fd0', contato: '#8b6cf0', proposta: '#e0a43a', fechado: '#0fc0ac', perdido: '#6f879b' };

export const CFG = {
  clientes: {
    tabela: 'crm_clientes', singular: 'cliente', tituloCampo: 'nome',
    campos: [
      { k: 'nome', rot: 'Nome / contato', obrig: true, lista: true },
      { k: 'empresa', rot: 'Empresa', lista: true },
      { k: 'segmento', rot: 'Segmento', lista: true, dica: 'Ex.: clínica, imobiliária' },
      { k: 'status', rot: 'Etapa', tipo: 'sel', opcoes: STATUS_CLIENTE, cores: CORES_STATUS, vazio: false, padrao: 'lead', lista: true },
      { k: 'responsavel', rot: 'Responsável', tipo: 'equipe', lista: true },
      { k: 'valor_estimado', rot: 'Valor estimado', tipo: 'moeda', lista: true },
      { k: 'telefone', rot: 'WhatsApp / telefone', tipo: 'tel' },
      { k: 'email', rot: 'E-mail', tipo: 'email' },
      { k: 'cidade', rot: 'Cidade', lista: true },
      { k: 'uf', rot: 'UF', tipo: 'uf', padrao: 'MS' },
      { k: 'bairro', rot: 'Bairro / região' },
      { k: 'instagram', rot: 'Instagram', dica: '@perfil' },
      { k: 'site', rot: 'Site', tipo: 'url' },
      { k: 'origem', rot: 'Origem', tipo: 'sel', opcoes: ['Indicação', 'Instagram', 'WhatsApp', 'Site', 'Robô de captação', 'Visita', 'Outro'] },
      { k: 'score', rot: 'Score (0–100)', tipo: 'numero', min: 0, passo: 1, lista: true },
      { k: 'lat', rot: 'Latitude', tipo: 'numero' },
      { k: 'lng', rot: 'Longitude', tipo: 'numero' },
      { k: 'observacoes', rot: 'Observações', tipo: 'area' },
    ],
    filtros: ['status', 'responsavel'],
    ordem: [['atualizado_em', false]],
    resumo: vis => {
      const cont = s => vis.filter(v => v.status === s).length;
      return h('div', { class: 'chips' }, STATUS_CLIENTE.map(s => h('span', { class: 'chip', style: { '--c': CORES_STATUS[s.v] } }, s.r, h('b', {}, cont(s.v)))),
        h('span', { class: 'chip' }, 'Em aberto', h('b', {}, moeda(vis.filter(v => !['fechado', 'perdido'].includes(v.status)).reduce((a, v) => a + Number(v.valor_estimado || 0), 0)))));
    },
    acaoLinha: l => { const w = waLink(l.telefone); return w ? h('a', { class: 'btn mini wa', href: w, target: '_blank', rel: 'noopener', title: 'Abrir WhatsApp' }, 'WhatsApp') : null; },
  },
  contratos: {
    tabela: 'crm_contratos', singular: 'contrato', tituloCampo: 'titulo',
    campos: [
      { k: 'titulo', rot: 'Título', obrig: true, lista: true, dica: 'Ex.: Site + gestão de Instagram' },
      { k: 'cliente_id', rot: 'Cliente', tipo: 'cliente', lista: true },
      { k: 'servico', rot: 'Serviço', tipo: 'sel', opcoes: ['Site', 'Sistema', 'Aplicativo', 'Gestão de redes sociais', 'Tráfego pago', 'Automação', 'Consultoria', 'Outro'], lista: true },
      { k: 'status', rot: 'Status', tipo: 'sel', vazio: false, padrao: 'ativo', lista: true,
        opcoes: [{ v: 'rascunho', r: 'Rascunho' }, { v: 'enviado', r: 'Enviado' }, { v: 'ativo', r: 'Ativo' }, { v: 'encerrado', r: 'Encerrado' }, { v: 'cancelado', r: 'Cancelado' }],
        cores: { rascunho: '#6f879b', enviado: '#e0a43a', ativo: '#0fc0ac', encerrado: '#2f7fd0', cancelado: '#d0563f' } },
      { k: 'valor_total', rot: 'Valor total', tipo: 'moeda', lista: true },
      { k: 'mensalidade', rot: 'Mensalidade', tipo: 'moeda', lista: true },
      { k: 'inicio', rot: 'Início', tipo: 'data', lista: true },
      { k: 'fim', rot: 'Fim', tipo: 'data' },
      { k: 'responsavel', rot: 'Responsável', tipo: 'equipe' },
      { k: 'link_documento', rot: 'Link do contrato assinado', tipo: 'url', largo: true },
      { k: 'observacoes', rot: 'Observações', tipo: 'area' },
    ],
    filtros: ['status', 'servico'],
    ordem: [['inicio', false]],
    resumo: vis => {
      const at = vis.filter(v => v.status === 'ativo');
      return h('div', { class: 'chips' },
        h('span', { class: 'chip', style: { '--c': '#0fc0ac' } }, 'Ativos', h('b', {}, at.length)),
        h('span', { class: 'chip' }, 'Receita mensal', h('b', {}, moeda(at.reduce((a, v) => a + Number(v.mensalidade || 0), 0)))),
        h('span', { class: 'chip' }, 'Total fechado', h('b', {}, moeda(vis.filter(v => v.status !== 'cancelado').reduce((a, v) => a + Number(v.valor_total || 0), 0)))));
    },
  },
  plataformas: {
    tabela: 'crm_plataformas', singular: 'plataforma', tituloCampo: 'nome',
    campos: [
      { k: 'nome', rot: 'Nome', obrig: true, lista: true, dica: 'Ex.: Instagram @cliente' },
      { k: 'tipo', rot: 'Tipo', tipo: 'sel', vazio: false, padrao: 'rede_social', lista: true,
        opcoes: [{ v: 'rede_social', r: 'Rede social' }, { v: 'site', r: 'Site' }, { v: 'sistema', r: 'Sistema' }, { v: 'anuncios', r: 'Anúncios' }, { v: 'outro', r: 'Outro' }] },
      { k: 'cliente_id', rot: 'Cliente', tipo: 'cliente', lista: true },
      { k: 'responsavel', rot: 'Responsável', tipo: 'equipe', lista: true },
      { k: 'status', rot: 'Status', tipo: 'sel', vazio: false, padrao: 'ativo', lista: true,
        opcoes: [{ v: 'ativo', r: 'Ativo' }, { v: 'pausado', r: 'Pausado' }, { v: 'encerrado', r: 'Encerrado' }],
        cores: { ativo: '#0fc0ac', pausado: '#e0a43a', encerrado: '#6f879b' } },
      { k: 'url', rot: 'Endereço', tipo: 'url', lista: true },
      { k: 'proxima_acao', rot: 'Próxima ação', lista: true, dica: 'Ex.: postar carrossel, renovar domínio' },
      { k: 'proxima_data', rot: 'Data da próxima ação', tipo: 'data', lista: true },
      { k: 'observacoes', rot: 'Observações (não guarde senhas aqui, use o Cofre)', tipo: 'area' },
    ],
    filtros: ['tipo', 'responsavel'],
    ordem: [['proxima_data', true]],
  },
};

export async function render(el, ctx) {
  await telaLista(el, CFG[ctx.modulo]);
}
