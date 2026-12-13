// Robô de score: regras simples e explicáveis de potencial para a Cotidiana
// (quem tem mais chance de precisar de site, sistema ou gestão de redes e de fechar)

// Segmentos que o robô conhece: nome, peso no score (ticket médio / chance de fechar),
// etiquetas do OpenStreetMap ('.' = qualquer valor) e apelidos usados em planilhas.
export const SEGMENTOS = [
  { id: 'incorporadora', r: 'Incorporadoras e construtoras', peso: 20, osm: [['office', 'construction_company|developer|property_management'], ['craft', 'builder']], ap: ['incorporadora', 'construtora', 'empreendimento'] },
  { id: 'imobiliaria', r: 'Imobiliárias', peso: 20, osm: [['office', 'estate_agent'], ['shop', 'estate_agent']], ap: ['imobili', 'imóveis', 'imoveis', 'corretor'] },
  { id: 'transportadora', r: 'Transportadoras e logística', peso: 18, osm: [['office', 'logistics|courier|moving_company|transport'], ['shop', 'courier']], ap: ['transport', 'logíst', 'logist', 'cargas'] },
  { id: 'saude', r: 'Clínicas, consultórios e dentistas', peso: 18, osm: [['amenity', 'clinic|dentist|doctors'], ['healthcare', '.']], ap: ['clínica', 'clinica', 'odonto', 'dentist', 'médic', 'saúde', 'fisio', 'psicolog'] },
  { id: 'advocacia', r: 'Advocacia', peso: 18, osm: [['office', 'lawyer|notary']], ap: ['advoga', 'jurídic', 'cartório'] },
  { id: 'agro', r: 'Agro e produtos rurais', peso: 17, osm: [['shop', 'agrarian|farm'], ['office', 'agriculture']], ap: ['agro', 'rural', 'fazenda'] },
  { id: 'contabilidade', r: 'Contabilidade', peso: 16, osm: [['office', 'accountant|tax_advisor']], ap: ['contab', 'contáb'] },
  { id: 'educacao', r: 'Escolas, cursos e autoescolas', peso: 16, osm: [['amenity', 'school|language_school|driving_school|college|kindergarten|music_school']], ap: ['escola', 'curso', 'treinamento', 'autoescola', 'ensino'] },
  { id: 'hotel', r: 'Hotéis e pousadas', peso: 15, osm: [['tourism', 'hotel|guest_house|hostel|motel|apartment|chalet']], ap: ['hotel', 'pousada', 'hostel', 'hospedagem'] },
  { id: 'condominio', r: 'Condomínios', peso: 14, osm: [['building', 'apartments'], ['landuse', 'residential']], ap: ['condom', 'residencial', 'edifício'] },
  { id: 'construcao', r: 'Materiais de construção e móveis', peso: 14, osm: [['shop', 'hardware|doityourself|furniture|paint|kitchen|bathroom_furnishing|flooring|tiles|glaziery|trade']], ap: ['material de constru', 'materiais de constru', 'móveis', 'moveis', 'ferragem'] },
  { id: 'academia', r: 'Academias e estúdios', peso: 14, osm: [['leisure', 'fitness_centre|sports_centre'], ['sport', 'fitness|yoga|pilates']], ap: ['academia', 'pilates', 'crossfit', 'estúdio'] },
  { id: 'estetica', r: 'Salões, barbearias e estética', peso: 12, osm: [['shop', 'beauty|hairdresser|cosmetics|massage'], ['amenity', 'spa']], ap: ['salão', 'salao', 'barbear', 'estética', 'estetica', 'beleza'] },
  { id: 'pet', r: 'Pet shops e veterinários', peso: 13, osm: [['shop', 'pet|pet_grooming'], ['amenity', 'veterinary']], ap: ['pet', 'veterin'] },
  { id: 'restaurante', r: 'Restaurantes', peso: 12, osm: [['amenity', 'restaurant|bar|pub|biergarten']], ap: ['restaurante', 'pizzaria', 'churrascaria', 'petiscaria', 'gastronomia'] },
  { id: 'lanchonete', r: 'Lanchonetes, cafés e padarias', peso: 9, osm: [['amenity', 'fast_food|cafe|ice_cream|food_court'], ['shop', 'bakery|pastry|confectionery|deli']], ap: ['lanchonete', 'café', 'cafe', 'padaria', 'sorvete', 'marmit', 'açaí'] },
  { id: 'mercado', r: 'Supermercados e mercados', peso: 12, osm: [['shop', 'supermarket|convenience|butcher|greengrocer|wholesale|frozen_food|seafood|alcohol|beverages']], ap: ['mercado', 'supermercado', 'atacado', 'açougue', 'hortifruti'] },
  { id: 'varejo', r: 'Lojas de roupa, calçados e presentes', peso: 11, osm: [['shop', 'clothes|shoes|gift|jewelry|boutique|bag|fashion_accessories|sports|surf|toys|baby_goods']], ap: ['roupa', 'calçado', 'moda', 'boutique', 'presente', 'surf'] },
  { id: 'automotivo', r: 'Oficinas e autopeças', peso: 12, osm: [['shop', 'car_repair|car_parts|tyres|car|motorcycle|motorcycle_repair'], ['amenity', 'car_wash|fuel']], ap: ['oficina', 'autopeça', 'mecânic', 'pneu', 'posto', 'lava'] },
  { id: 'reformas', r: 'Reformas, eletricistas e pintores', peso: 10, osm: [['craft', 'carpenter|tiler|plasterer|painter|plumber|electrician|roofer|window_construction|floorer|metal_construction|hvac|stonemason|glaziery']], ap: ['reforma', 'acabamento', 'eletricist', 'pintor', 'encanad', 'marcenar', 'serralher', 'vidraç'] },
  { id: 'servicos', r: 'Serviços administrativos e escritórios', peso: 12, osm: [['office', 'company|consulting|administrative|coworking|employment_agency|it|advertising_agency|financial|insurance|travel_agent|telecommunication']], ap: ['administrativ', 'escritório', 'consultoria', 'seguro', 'financ', 'agência'] },
  { id: 'associacao', r: 'Associações e sindicatos', peso: 9, osm: [['office', 'association|ngo|union|foundation|religion'], ['amenity', 'community_centre|social_facility']], ap: ['associa', 'sindicato', 'ong', 'fundação', 'cooperativa'] },
  { id: 'pessoais', r: 'Serviços pessoais e lavanderias', peso: 8, osm: [['shop', 'laundry|dry_cleaning|tailor|tattoo|shoe_repair|funeral_directors|photo']], ap: ['serviços pessoais', 'lavanderia', 'costura', 'tatuag', 'fotograf'] },
  { id: 'lojas', r: 'Outras lojas (óticas, eletrônicos, papelaria…)', peso: 10, osm: [['shop', 'optician|electronics|mobile_phone|computer|stationery|books|copyshop|florist|garden_centre|variety_store|department_store|houseware|music|art|craft|second_hand|bicycle|fishing|outdoor|hunting|tobacco|chemist|medical_supply|hearing_aids']], ap: ['ótica', 'otica', 'eletrônic', 'celular', 'papelaria', 'floricultura', 'livraria'] },
  { id: 'farmacia', r: 'Farmácias', peso: 9, osm: [['amenity', 'pharmacy']], ap: ['farmácia', 'farmacia', 'drogaria'] },
  { id: 'entregas', r: 'Entregas e motoboys', peso: 6, osm: [['amenity', 'taxi'], ['office', 'courier']], ap: ['entrega', 'motoboy', 'frete'] },
];

// Varredura completa: tudo que for comércio ou serviço com nome
export const VARREDURA = [['shop', '.'], ['office', '.'], ['craft', '.'], ['healthcare', '.'],
  ['amenity', 'restaurant|fast_food|cafe|bar|pub|ice_cream|clinic|dentist|doctors|pharmacy|veterinary|school|driving_school|language_school|kindergarten|college|car_wash|fuel|spa|community_centre'],
  ['tourism', 'hotel|guest_house|hostel|motel|apartment|chalet'], ['leisure', 'fitness_centre|sports_centre']];

// Descobre o segmento pelo nome escrito numa planilha ("Transportadoras", "Lanchonetes"…)
export function segmentoPorNome(texto) {
  if (!texto) return null;
  const t = String(texto).toLowerCase();
  return SEGMENTOS.find(s => s.r.toLowerCase() === t || s.id === t) || SEGMENTOS.find(s => s.ap.some(a => t.includes(a))) || null;
}

// Descobre o segmento pelas etiquetas do OpenStreetMap
export function segmentoPorTags(tags, candidatos = SEGMENTOS) {
  return candidatos.find(s => s.osm.some(([k, v]) => tags[k] && (v === '.' || new RegExp('^(' + v + ')$').test(tags[k])))) || null;
}

export function pesoSegmento(texto) {
  const s = segmentoPorNome(texto);
  return s ? s.peso : 8;
}

const lim = n => Math.max(0, Math.min(100, Math.round(n)));

// Lead encontrado em dados públicos (OpenStreetMap)
export function scoreCaptacao(tags, segmento, extra = {}) {
  let s = 25; const m = [];
  const tel = tags.phone || tags['contact:phone'] || tags['contact:whatsapp'] || tags.mobile;
  const site = tags.website || tags['contact:website'];
  const social = tags['contact:instagram'] || tags['contact:facebook'];
  if (tel) { s += 20; m.push('+ tem telefone público'); } else { m.push('− sem telefone'); }
  if (!site) { s += 20; m.push('+ sem site (oportunidade)'); } else { s += 4; m.push('tem site'); }
  if (social) { s += 6; m.push('+ ativo nas redes'); }
  if (tags.opening_hours) { s += 5; m.push('+ horário publicado (negócio ativo)'); }
  const p = SEGMENTOS.find(x => x.id === segmento)?.peso ?? 8; s += p; m.push(`+ peso do segmento (${p})`);
  if (tags['operator:type'] === 'public' || tags['operator:type'] === 'government' || /\b(SESAU|UBS|UPA|USF|ESF|CAPS|CRAS|CREAS|CEM|Prefeitura|Secretaria|Municipal|Estadual|Federal|SUS)\b|Unidade B[aá]sica|Posto de Sa[uú]de|Hospital (Regional|Universit)|Centro de Especialidades|Policl[ií]nica (Municipal|Estadual)|Ex[eé]rcito|Pol[ií]cia|Bombeiros/i.test(tags.name || '') || tags['healthcare:speciality'] === 'community' ) { s -= 40; m.push('− órgão público'); }
  const porte = (extra.porte || '').toUpperCase();
  if (porte) { const v = { DEMAIS: 14, 'EMPRESA DE PEQUENO PORTE': 10, EPP: 10, 'MICRO EMPRESA': 5, ME: 5, MEI: -6 }[porte] ?? 0; if (v) { s += v; m.push(`${v > 0 ? '+' : '−'} porte ${porte.toLowerCase()}`); } }
  const cap = Number(extra.capital_social || 0);
  if (cap >= 1e6) { s += 10; m.push('+ capital acima de R$ 1 mi'); } else if (cap >= 1e5) { s += 5; m.push('+ capital acima de R$ 100 mil'); }
  if (extra.potencial === 'Alta') { s += 8; m.push('+ segmento de alto potencial na cidade'); } else if (extra.potencial === 'Baixa') { s -= 6; m.push('− segmento de baixo potencial na cidade'); }
  if (extra.situacao && extra.situacao !== 'ATIVA') { s -= 50; m.push('− empresa ' + extra.situacao.toLowerCase()); }
  if (tags.brand || tags['brand:wikidata']) { s -= 25; m.push('− rede/franquia (decisão centralizada)'); }
  return { score: lim(s), motivo: m.join(' · ') };
}

// Cliente já cadastrado
export function scoreCliente(c) {
  if (['fechado', 'perdido'].includes(c.status)) return { score: c.status === 'fechado' ? 0 : 0, motivo: c.status };
  let s = { lead: 10, contato: 20, proposta: 32 }[c.status] ?? 10; const m = [`etapa ${c.status}`];
  if (c.valor_estimado) { const v = Math.min(25, Number(c.valor_estimado) / 400); s += v; m.push(`+ valor (${Math.round(v)})`); }
  if (c.telefone) { s += 10; m.push('+ telefone'); }
  if (c.email) { s += 4; }
  if (!c.site) { s += 8; m.push('+ sem site'); }
  if (c.instagram) { s += 4; }
  const p = pesoSegmento(c.segmento); s += p; m.push(`+ segmento (${p})`);
  const dias = (Date.now() - new Date(c.atualizado_em || c.criado_em).getTime()) / 864e5;
  if (dias < 14) { s += 8; m.push('+ contato recente'); } else if (dias > 60) { s -= 8; m.push('− parado há 60+ dias'); }
  return { score: lim(s), motivo: m.join(' · ') };
}

export const corScore = s => s >= 70 ? '#0fc0ac' : s >= 50 ? '#e0a43a' : s >= 30 ? '#2f7fd0' : '#6f879b';
