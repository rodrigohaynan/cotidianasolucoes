// Endereço e chave PÚBLICA do banco. A chave pública pode ficar no navegador:
// quem protege os dados são as regras do banco (só equipe com 2FA lê ou grava).
export const SUPA_URL = 'https://snfncyzisndrvlftiywy.supabase.co';
export const SUPA_CHAVE = 'sb_publishable_1xlm6e6gLRtgnB4vQjJ6DA_qU5c8UEz';

// MODO TESTE (pedido do Rodrigo, dez/2026): painel aberto, sem login, com dados guardados só no navegador.
// Para ativar o login com 2FA e o banco de verdade, mude para false.
export const MODO_TESTE = true;
