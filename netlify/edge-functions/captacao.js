// Busca de estabelecimentos em dados abertos (OpenStreetMap) para o robô de captação.
// Roda no servidor (edge: espera de rede não conta no limite de tempo) para respeitar as regras de uso dos serviços públicos (identificação e poucas consultas)
// e só atende quem está logado no painel.
const SUPA_URL = 'https://snfncyzisndrvlftiywy.supabase.co';
const SUPA_CHAVE = 'sb_publishable_1xlm6e6gLRtgnB4vQjJ6DA_qU5c8UEz';
const UA = 'CotidianaAdmin/1.0 (+https://cotidianasolucoes.com.br)';
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

// MODO TESTE (painel sem login): aceita pedidos vindos do próprio site. Mudar para false junto com admin/js/config.js.
const MODO_TESTE = true;
const ORIGENS = /^https:\/\/((www\.)?cotidianasolucoes\.com\.br|[\w-]+--cotidianasolucoes\.netlify\.app|cotidianasolucoes\.netlify\.app)$/;

const json = (status, obj) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export default async (req) => {
  const prazo = Date.now() + 35000; // a resposta precisa começar em até 40 s
  if (req.method !== 'POST') return json(405, { erro: 'Use POST.' });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const teste = MODO_TESTE && ORIGENS.test(req.headers.get('origin') || '');
  if (!teste) {
  if (!token) return json(401, { erro: 'Entre no painel primeiro.' });
  const u = await fetch(`${SUPA_URL}/auth/v1/user`, { headers: { apikey: SUPA_CHAVE, authorization: `Bearer ${token}` } });
  if (!u.ok) return json(401, { erro: 'Sessão expirada. Entre de novo.' });
  // confere 2FA no token
  try { const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); if (p.aal !== 'aal2') return json(403, { erro: '2FA obrigatório.' }); } catch { return json(401, { erro: 'Token inválido.' }); }
  }

  let corpo;
  try { corpo = await req.json(); } catch { return json(400, { erro: 'Pedido inválido.' }); }
  const { cidade, uf, filtros } = corpo || {};
  if (!cidade || !uf || !Array.isArray(filtros) || !filtros.length || filtros.length > 16) return json(400, { erro: 'Informe cidade, UF e segmento.' });
  for (const [k, v] of filtros) if (!/^[a-z_:]+$/.test(k) || !/^[a-z_|.]+$/.test(v)) return json(400, { erro: 'Segmento inválido.' });

  const g = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&city=${encodeURIComponent(cidade)}&state=${encodeURIComponent(uf)}`,
    { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR' } });
  const geo = g.ok ? await g.json() : [];
  if (!geo.length) return json(404, { erro: 'Cidade não encontrada.' });
  const [s, n, w, e] = geo[0].boundingbox.map(Number);
  const ql = `[out:json][timeout:15];(${filtros.map(([k, v]) => (v === '.' ? `nwr["${k}"]["name"]` : `nwr["${k}"~"^(${v})$"]["name"]`) + `(${s},${w},${n},${e});`).join('')});out center tags 2000;`;

  const erros = [];
  for (const url of OVERPASS) {
    const resta = prazo - Date.now();
    if (resta < 1500) break;
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'User-Agent': UA, 'content-type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(ql), signal: AbortSignal.timeout(Math.min(15000, resta - 300)) });
      const t = await r.text();
      if (!r.ok || !t.trim().startsWith('{')) { erros.push(`${new URL(url).host}: ${r.status} ${t.slice(0, 80)}`); continue; }
      const d = JSON.parse(t);
      if (!Array.isArray(d.elements)) { erros.push(`${new URL(url).host}: ${d.error || d.remark || 'sem dados'}`); continue; }
      return json(200, { cidade: geo[0].display_name, caixa: [s, w, n, e], elementos: d.elements });
    } catch (err) { erros.push(`${new URL(url).host}: ${err.message}`); }
  }
  return json(502, { erro: 'O serviço público de mapas está ocupado. Tente de novo em alguns minutos. (' + erros.join(' / ') + ')' });
};

export const config = { path: '/api/captacao' };
