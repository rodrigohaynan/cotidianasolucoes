// MODO TESTE: banco falso guardado neste navegador (localStorage), sem login.
// Serve para a equipe montar e testar o painel. Os dados ficam só neste aparelho.
const CHAVE = 'cotidiana-admin-teste';
const EQUIPE = [
  { email: 'guilherme@teste', nome: 'Guilherme', cor: '#2f7fd0', papel: 'admin', ativo: true },
  { email: 'miguel@teste', nome: 'Miguel', cor: '#e0a43a', papel: 'membro', ativo: true },
  { email: 'rodrigo@teste', nome: 'Rodrigo', cor: '#0fc0ac', papel: 'admin', ativo: true },
];
const PADROES = {
  crm_clientes: { status: 'lead' }, crm_agenda: { tipo: 'reuniao', concluido: false },
  crm_tarefas: { prioridade: 'media', feito: false }, crm_caixa: { pago: true },
  crm_contratos: { status: 'ativo' }, crm_mensagens: { canal: 'whatsapp' },
  crm_plataformas: { tipo: 'rede_social', status: 'ativo' }, crm_captacao: { fonte: 'openstreetmap', importado: false },
};

function banco() {
  let b; try { b = JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { b = {}; }
  b.crm_equipe = EQUIPE;
  return b;
}
function salva(b) { localStorage.setItem(CHAVE, JSON.stringify(b)); }
const uuid = () => crypto.randomUUID();
const agora = () => new Date().toISOString();

class Consulta {
  constructor(tabela) { this.t = tabela; this.f = []; this.ord = []; this.lim = null; this.op = 'select'; this.um = false; this.dados = null; this.opts = {}; }
  select() { if (this.op === 'select') this.op = 'select'; this.volta = true; return this; }
  eq(k, v) { this.f.push(r => r[k] === v); return this; }
  gte(k, v) { this.f.push(r => r[k] != null && r[k] >= v); return this; }
  lte(k, v) { this.f.push(r => r[k] != null && r[k] <= v); return this; }
  lt(k, v) { this.f.push(r => r[k] != null && r[k] < v); return this; }
  in(k, arr) { this.f.push(r => arr.includes(r[k])); return this; }
  not(k, op, v) { this.f.push(r => !(op === 'is' ? r[k] == v : r[k] === v)); return this; }
  ilike(k, v) { const re = new RegExp('^' + String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$', 'i'); this.f.push(r => re.test(r[k] ?? '')); return this; }
  order(k, o = {}) { this.ord.push([k, o.ascending !== false, o.nullsFirst]); return this; }
  limit(n) { this.lim = n; return this; }
  single() { this.um = true; return this; }
  insert(d) { this.op = 'insert'; this.dados = d; return this; }
  upsert(d, o) { this.op = 'upsert'; this.dados = d; this.opts = o || {}; return this; }
  update(d) { this.op = 'update'; this.dados = d; return this; }
  delete() { this.op = 'delete'; return this; }
  then(ok, falha) { return Promise.resolve().then(() => this.exec()).then(ok, falha); }
  exec() {
    const b = banco(); const linhas = b[this.t] ||= [];
    const passa = r => this.f.every(fn => fn(r));
    let res = [];
    if (this.op === 'select') {
      res = linhas.filter(passa);
      for (const [k, asc, nf] of [...this.ord].reverse()) res.sort((a, c) => {
        const x = a[k], y = c[k];
        if (x == null && y == null) return 0; if (x == null) return nf ? -1 : 1; if (y == null) return nf ? 1 : -1;
        return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1);
      });
      if (this.lim) res = res.slice(0, this.lim);
      res = structuredClone(res);
    } else if (this.op === 'insert' || this.op === 'upsert') {
      const lista = Array.isArray(this.dados) ? this.dados : [this.dados];
      for (const d of lista) {
        if (this.op === 'upsert') {
          const ch = (this.opts.onConflict || 'id').split(',');
          const ex = linhas.find(r => ch.every(k => r[k] === d[k]));
          if (ex) { Object.assign(ex, d); res.push(ex); continue; }
        }
        const n = { id: uuid(), ...(PADROES[this.t] || {}), criado_em: agora(), atualizado_em: agora(), criado_por: 'rodrigo@teste' };
        for (const [k, v] of Object.entries(d)) if (v !== undefined) n[k] = v;
        linhas.push(n); res.push(n);
      }
      salva(b); res = structuredClone(res);
    } else if (this.op === 'update') {
      for (const r of linhas.filter(passa)) {
        const soScore = Object.keys(this.dados).every(k => k === 'score');
        Object.assign(r, this.dados); if (!soScore) r.atualizado_em = agora(); res.push(r);
      }
      salva(b); res = structuredClone(res);
    } else if (this.op === 'delete') {
      b[this.t] = linhas.filter(r => !passa(r)); salva(b);
    }
    return { data: this.um ? (res[0] ?? null) : res, error: null };
  }
}

const sessao = { access_token: 'teste', user: { id: 'teste', email: 'rodrigo@teste' } };
const nada = async () => ({ data: {}, error: null });
export const sbTeste = {
  from: t => new Consulta(t),
  auth: {
    getSession: async () => ({ data: { session: sessao }, error: null }),
    signOut: nada, signInWithPassword: nada, signUp: nada, resetPasswordForEmail: nada, updateUser: nada,
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() { } } } }),
    mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal2', nextLevel: 'aal2' } }), listFactors: async () => ({ data: { all: [], totp: [] } }) },
  },
};

export function exportar() {
  const b = banco(); delete b.crm_equipe;
  const blob = new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cotidiana-admin-teste-' + new Date().toLocaleDateString('sv-SE') + '.json'; a.click();
}
export function importar(arquivo) {
  return arquivo.text().then(t => { const d = JSON.parse(t); salva(d); });
}
export function zerar() { localStorage.removeItem(CHAVE); }
