import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
import { SUPA_URL, SUPA_CHAVE, MODO_TESTE } from './config.js';
import { sbTeste } from './teste.js';

export const sb = MODO_TESTE ? sbTeste : createClient(SUPA_URL, SUPA_CHAVE, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'cotidiana-admin' }
});

// Lê/grava com mensagem de erro em português
export async function q(promessa) {
  const { data, error } = await promessa;
  if (error) {
    console.error(error);
    throw new Error(traduz(error.message || String(error)));
  }
  return data;
}

export function traduz(m) {
  const t = {
    'Invalid login credentials': 'E-mail ou senha incorretos.',
    'Email not confirmed': 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
    'Invalid TOTP code entered': 'Código do autenticador inválido. Confira a hora do celular e tente de novo.',
    'User already registered': 'Este e-mail já tem acesso. Use "Entrar".',
  };
  for (const k in t) if (m.includes(k)) return t[k];
  if (m.includes('row-level security') || m.includes('permission denied')) return 'Sem permissão. Seu e-mail precisa estar na equipe e o login precisa ter 2FA.';
  if (m.includes('Password should be')) return 'A senha precisa ter pelo menos 8 caracteres.';
  return m;
}

// Equipe (Guilherme, Rodrigo, Miguel...) carregada uma vez
let _equipe = null;
export async function equipe(recarregar = false) {
  if (!_equipe || recarregar) _equipe = await q(sb.from('crm_equipe').select('*').eq('ativo', true).order('nome'));
  return _equipe;
}
export function nomeDe(email) {
  const p = (_equipe || []).find(e => e.email === email);
  return p ? p.nome : (email || '—');
}
export function corDe(email) {
  const p = (_equipe || []).find(e => e.email === email);
  return p ? p.cor : '#6f879b';
}

let _clientes = null;
export async function clientesLista(recarregar = false) {
  if (!_clientes || recarregar) _clientes = await q(sb.from('crm_clientes').select('id,nome,empresa').order('nome'));
  return _clientes;
}
export function limpaCacheClientes() { _clientes = null; }
