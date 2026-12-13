// Robô de score: regras simples e explicáveis de potencial para a Cotidiana
// (quem tem mais chance de precisar de site, sistema ou gestão de redes e de fechar)

export const SEGMENTOS = [
  { id: 'saude', r: 'Clínicas, consultórios e dentistas', peso: 18, osm: [['amenity', 'clinic|dentist|doctors'], ['healthcare', '.']] },
  { id: 'estetica', r: 'Salões, barbearias e estética', peso: 14, osm: [['shop', 'beauty|hairdresser|cosmetics']] },
  { id: 'academia', r: 'Academias e estúdios', peso: 14, osm: [['leisure', 'fitness_centre|sports_centre']] },
  { id: 'imobiliaria', r: 'Imobiliárias', peso: 20, osm: [['office', 'estate_agent'], ['shop', 'estate_agent']] },
  { id: 'advocacia', r: 'Advocacia', peso: 18, osm: [['office', 'lawyer']] },
  { id: 'contabilidade', r: 'Contabilidade', peso: 16, osm: [['office', 'accountant|tax_advisor']] },
  { id: 'alimentacao', r: 'Restaurantes, lanchonetes e cafés', peso: 10, osm: [['amenity', 'restaurant|fast_food|cafe|ice_cream'], ['shop', 'bakery']] },
  { id: 'pet', r: 'Pet shops e veterinários', peso: 13, osm: [['shop', 'pet'], ['amenity', 'veterinary']] },
  { id: 'automotivo', r: 'Oficinas e autopeças', peso: 12, osm: [['shop', 'car_repair|car_parts|tyres|car']] },
  { id: 'educacao', r: 'Escolas, cursos e autoescolas', peso: 16, osm: [['amenity', 'school|language_school|driving_school|college|kindergarten']] },
  { id: 'hotel', r: 'Hotéis e pousadas', peso: 15, osm: [['tourism', 'hotel|guest_house|hostel|motel']] },
  { id: 'varejo', r: 'Lojas de roupa, calçados e presentes', peso: 11, osm: [['shop', 'clothes|shoes|gift|jewelry|boutique']] },
  { id: 'construcao', r: 'Material de construção e móveis', peso: 13, osm: [['shop', 'hardware|doityourself|furniture|paint|kitchen']] },
  { id: 'agro', r: 'Agro e produtos rurais', peso: 17, osm: [['shop', 'agrarian|farm'], ['office', 'agriculture']] },
  { id: 'mercado', r: 'Mercados e conveniência', peso: 9, osm: [['shop', 'supermarket|convenience|butcher']] },
  { id: 'farmacia', r: 'Farmácias', peso: 9, osm: [['amenity', 'pharmacy']] },
];

export function pesoSegmento(texto) {
  if (!texto) return 8;
  const t = texto.toLowerCase();
  const s = SEGMENTOS.find(s => s.id === t || s.r.toLowerCase().includes(t) || t.includes(s.id) || s.r.toLowerCase().split(/[ ,]+/).some(p => p.length > 4 && t.includes(p.slice(0, -1))));
  return s ? s.peso : 8;
}

const lim = n => Math.max(0, Math.min(100, Math.round(n)));

// Lead encontrado em dados públicos (OpenStreetMap)
export function scoreCaptacao(tags, segmento) {
  let s = 25; const m = [];
  const tel = tags.phone || tags['contact:phone'] || tags['contact:whatsapp'] || tags.mobile;
  const site = tags.website || tags['contact:website'];
  const social = tags['contact:instagram'] || tags['contact:facebook'];
  if (tel) { s += 20; m.push('+ tem telefone público'); } else { m.push('− sem telefone'); }
  if (!site) { s += 20; m.push('+ sem site (oportunidade)'); } else { s += 4; m.push('tem site'); }
  if (social) { s += 6; m.push('+ ativo nas redes'); }
  if (tags.opening_hours) { s += 5; m.push('+ horário publicado (negócio ativo)'); }
  const p = SEGMENTOS.find(x => x.id === segmento)?.peso ?? 8; s += p; m.push(`+ segmento (${p})`);
  if (tags['operator:type'] === 'public' || tags['operator:type'] === 'government' || /\b(SESAU|UBS|UPA|USF|ESF|CAPS|CRAS|CREAS|CEM|Prefeitura|Secretaria|Municipal|Estadual|Federal|SUS)\b|Unidade B[aá]sica|Posto de Sa[uú]de|Hospital (Regional|Universit)|Centro de Especialidades|Policl[ií]nica (Municipal|Estadual)|Ex[eé]rcito|Pol[ií]cia|Bombeiros/i.test(tags.name || '') || tags['healthcare:speciality'] === 'community' ) { s -= 40; m.push('− órgão público'); }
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
