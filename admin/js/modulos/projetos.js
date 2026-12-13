import { telaLista } from '../crud.js';
import { h } from '../ui.js';
import { sb, q } from '../supa.js';

// Projetos da Cotidiana: os próprios (criados por nós) e os oferecidos/feitos para clientes.
export const ORIGENS = [{ v: 'proprio', r: 'Próprio da Cotidiana' }, { v: 'oferecido', r: 'Oferecido a cliente' }, { v: 'cliente', r: 'Feito para cliente' }];
const CORES_ORIGEM = { proprio: '#2f7fd0', oferecido: '#e0a43a', cliente: '#0fc0ac' };
export const STATUS_PROJETO = [{ v: 'ideia', r: 'Ideia' }, { v: 'proposta', r: 'Proposta / oferecido' }, { v: 'desenvolvimento', r: 'Em desenvolvimento' },
  { v: 'no_ar', r: 'No ar' }, { v: 'pausado', r: 'Pausado' }, { v: 'encerrado', r: 'Encerrado' }];
const CORES_STATUS = { ideia: '#6f879b', proposta: '#e0a43a', desenvolvimento: '#8b6cf0', no_ar: '#0fc0ac', pausado: '#d0563f', encerrado: '#6f879b' };

export const CFG = {
  tabela: 'crm_projetos', singular: 'projeto', tituloCampo: 'nome',
  campos: [
    { k: 'nome', rot: 'Projeto', obrig: true, lista: true },
    { k: 'origem', rot: 'De quem é', tipo: 'sel', opcoes: ORIGENS, cores: CORES_ORIGEM, vazio: false, padrao: 'proprio', lista: true },
    { k: 'cliente_nome', rot: 'Cliente', lista: true, dica: 'Ex.: Ferreira, ou Cotidiana (projeto próprio)' },
    { k: 'cliente_id', rot: 'Cliente cadastrado (opcional)', tipo: 'cliente' },
    { k: 'status', rot: 'Status', tipo: 'sel', opcoes: STATUS_PROJETO, cores: CORES_STATUS, vazio: false, padrao: 'desenvolvimento', lista: true },
    { k: 'servico', rot: 'Tipo de serviço', lista: true },
    { k: 'categoria', rot: 'Categoria', tipo: 'sel', opcoes: ['Plataformas', 'Gestão', 'Apps', 'Ferramentas', 'Sites', 'Outro'] },
    { k: 'area', rot: 'Área / nicho', dica: 'Ex.: imóveis, agro, jurídico' },
    { k: 'responsavel', rot: 'Responsável', tipo: 'equipe' },
    { k: 'url', rot: 'Endereço', tipo: 'url', lista: true },
    { k: 'resultado', rot: 'Resultado principal', largo: true },
    { k: 'descricao', rot: 'Descrição', tipo: 'area' },
    { k: 'destaque', rot: 'Destaque no portfólio', tipo: 'bool' },
    { k: 'observacoes', rot: 'Observações', tipo: 'area' },
  ],
  filtros: ['origem', 'status'],
  ordem: [['destaque', false], ['nome', true]],
  resumo: vis => h('div', { class: 'chips' },
    ORIGENS.map(o => h('span', { class: 'chip', style: { '--c': CORES_ORIGEM[o.v] } }, o.r, h('b', {}, vis.filter(v => v.origem === o.v).length))),
    h('span', { class: 'chip', style: { '--c': CORES_STATUS.no_ar } }, 'No ar', h('b', {}, vis.filter(v => v.status === 'no_ar').length))),
};

// Projetos do portfólio da Cotidiana (cadastrados na primeira vez que a tela abre)
const INICIAIS = [
 {
  "nome": "Newhous",
  "categoria": "Plataformas",
  "servico": "Plataforma web",
  "area": "Imóveis e temporada no litoral",
  "origem": "proprio",
  "cliente_nome": "Cotidiana (projeto próprio)",
  "status": "no_ar",
  "url": "https://newhous.vivaorlaimoveis.workers.dev/?v=5",
  "resultado": "Reserva de temporada online, com preço total na hora",
  "descricao": "Plataforma imobiliária do litoral de Itapoá/SC que reúne temporada com reserva online, venda, aluguel anual e administração de imóveis para proprietários.",
  "destaque": true,
  "observacoes": "Criado e desenvolvido pela Cotidiana para nós mesmos; vale como referência no portfólio."
 },
 {
  "nome": "IMOVON",
  "categoria": "Plataformas",
  "servico": "Plataforma web",
  "area": "Portal imobiliário",
  "origem": "proprio",
  "cliente_nome": "Cotidiana (projeto próprio)",
  "status": "no_ar",
  "url": "https://imovon.com.br",
  "resultado": "Portal no ar com anúncios, reservas e pagamento online",
  "descricao": "Portal para comprar, alugar, reservar temporada, imóveis rurais e leilões, com anunciantes verificados e anúncios moderados.",
  "destaque": true,
  "observacoes": "Criado e desenvolvido pela Cotidiana para nós mesmos; vale como referência no portfólio."
 },
 {
  "nome": "Parceria Rural",
  "categoria": "Plataformas",
  "servico": "Portal e classificados",
  "area": "Agronegócio",
  "origem": "proprio",
  "cliente_nome": "Cotidiana (projeto próprio)",
  "status": "no_ar",
  "url": "https://parceria-rural.netlify.app",
  "resultado": "Classificados, cotações e notícias do agro em um só lugar",
  "descricao": "Plataforma que conecta produtores, empresas e profissionais do agro: classificados, cotações, notícias, eventos e serviços em um só lugar.",
  "destaque": true,
  "observacoes": "Criado e desenvolvido pela Cotidiana para nós mesmos; vale como referência no portfólio."
 },
 {
  "nome": "ASPRA Jurídico",
  "categoria": "Gestão",
  "servico": "Sistema de gestão",
  "area": "Jurídico de associação",
  "origem": "oferecido",
  "cliente_nome": "Ferreira",
  "status": "proposta",
  "url": null,
  "resultado": "Demandas, prazos e documentos do jurídico num só lugar",
  "descricao": "Sistema interno do departamento jurídico da ASPRA-MS para receber, distribuir e acompanhar as demandas dos associados.",
  "destaque": true,
  "observacoes": "Projeto oferecido ao Ferreira."
 },
 {
  "nome": "Ever Clean",
  "categoria": "Plataformas",
  "servico": "Catálogo e pedidos B2B",
  "area": "Higiene profissional",
  "origem": "proprio",
  "cliente_nome": "Cotidiana (projeto próprio)",
  "status": "no_ar",
  "url": "https://everclean.com.br",
  "resultado": "Pedido, pagamento e estoque integrados ao ERP, sem redigitar",
  "descricao": "Plataforma de reposição de produtos de higiene profissional: o cliente monta o pedido, paga e acompanha até a entrega.",
  "destaque": false,
  "observacoes": "Criado e desenvolvido pela Cotidiana para nós mesmos; vale como referência no portfólio."
 },
 {
  "nome": "Convidata",
  "categoria": "Plataformas",
  "servico": "Plataforma web",
  "area": "Convites digitais",
  "origem": "proprio",
  "cliente_nome": "Cotidiana (projeto próprio)",
  "status": "no_ar",
  "url": "https://convidata.com.br",
  "resultado": "Convite, presença e presentes num único link",
  "descricao": "Plataforma para criar convites digitais com confirmação de presença e lista de presentes, compartilhados por um único link.",
  "destaque": false,
  "observacoes": "Criado e desenvolvido pela Cotidiana para nós mesmos; vale como referência no portfólio."
 },
 {
  "nome": "Ajude e Ganhe",
  "categoria": "Plataformas",
  "servico": "Plataforma web",
  "area": "Campanhas solidárias",
  "origem": "proprio",
  "cliente_nome": "Cotidiana (projeto próprio)",
  "status": "no_ar",
  "url": "https://ajudeeganhe.com.br",
  "resultado": "Campanhas organizadas com Pix direto ao organizador",
  "descricao": "Plataforma de campanhas solidárias com números: o participante escolhe os números, paga por Pix direto ao organizador e acompanha o sorteio.",
  "destaque": false,
  "observacoes": "Criado e desenvolvido pela Cotidiana para nós mesmos; vale como referência no portfólio."
 },
 {
  "nome": "FollowClean",
  "categoria": "Apps",
  "servico": "App, site e extensão",
  "area": "Análise de Instagram",
  "origem": "proprio",
  "cliente_nome": "Cotidiana (projeto próprio)",
  "status": "no_ar",
  "url": "https://followclean.netlify.app",
  "resultado": "Análise de seguidores sem entregar a senha",
  "descricao": "Mostra quem não segue você de volta no Instagram e monta uma fila de revisão com regras claras, sem pedir a sua senha.",
  "destaque": false,
  "observacoes": "Criado e desenvolvido pela Cotidiana para nós mesmos; vale como referência no portfólio."
 },
 {
  "nome": "EcoFuel",
  "categoria": "Ferramentas",
  "servico": "App instalável",
  "area": "Etanol ou gasolina",
  "origem": "proprio",
  "cliente_nome": "Cotidiana (projeto próprio)",
  "status": "no_ar",
  "url": "https://ecofuel.app.br",
  "resultado": "Resposta em segundos, até sem internet",
  "descricao": "Diz na hora se compensa abastecer com etanol ou gasolina, pela regra dos 70% ou pelo consumo real do seu carro.",
  "destaque": false,
  "observacoes": "Criado e desenvolvido pela Cotidiana para nós mesmos; vale como referência no portfólio."
 },
 {
  "nome": "Calc Beer",
  "categoria": "Ferramentas",
  "servico": "App instalável",
  "area": "Preço do litro",
  "origem": "proprio",
  "cliente_nome": "Cotidiana (projeto próprio)",
  "status": "no_ar",
  "url": "https://calcbeer.com.br",
  "resultado": "Mostra a opção mais barata pelo preço do litro",
  "descricao": "Compara latas, long necks, garrafas, litrões e fardos pelo preço do litro e mostra quanto você economiza na opção mais barata.",
  "destaque": false,
  "observacoes": "Criado e desenvolvido pela Cotidiana para nós mesmos; vale como referência no portfólio."
 }
];

export async function render(el) {
  try {
    const tem = await q(sb.from('crm_projetos').select('id').limit(1));
    if (!tem.length) await q(sb.from('crm_projetos').insert(INICIAIS));
  } catch (e) { console.warn('projetos iniciais', e); }
  await telaLista(el, CFG);
}
