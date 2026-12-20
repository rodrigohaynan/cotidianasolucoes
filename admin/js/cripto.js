// Criptografia do cofre (Web Crypto do navegador)
// Chave do cofre -> PBKDF2-SHA256 (600 mil rodadas) -> chave AES-GCM 256 bits.
// O banco só recebe texto cifrado; a chave do cofre nunca sai deste navegador.
const enc = new TextEncoder(), dec = new TextDecoder();
export const ITERACOES = 600000;
const VERIF = 'cotidiana-cofre-ok';

export const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
export const deb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function derivaChave(senha, salB64, iter = ITERACOES) {
  const base = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: deb64(salB64), iterations: iter, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function cifra(chave, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, enc.encode(JSON.stringify(obj)));
  return { iv: b64(iv), cifrado: b64(ct) };
}

export async function decifra(chave, iv, cifrado) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deb64(iv) }, chave, deb64(cifrado));
  return JSON.parse(dec.decode(pt));
}

export async function novaConfig(senha) {
  const sal = b64(crypto.getRandomValues(new Uint8Array(16)));
  const chave = await derivaChave(senha, sal);
  const v = await cifra(chave, VERIF);
  return { chave, config: { id: 1, sal, iteracoes: ITERACOES, verificador_iv: v.iv, verificador: v.cifrado } };
}

export async function abre(senha, config) {
  const chave = await derivaChave(senha, config.sal, config.iteracoes);
  try { if (await decifra(chave, config.verificador_iv, config.verificador) === VERIF) return chave; } catch { }
  return null;
}

export function geraSenha(tam = 20) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*-_=+?';
  const out = []; const lim = 256 - (256 % chars.length);
  while (out.length < tam) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < lim) out.push(chars[b % chars.length]); }
  return out.join('');
}

// Código TOTP (RFC 6238) a partir de uma chave base32 guardada no cofre
function base32(s) {
  const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '';
  for (const c of s.replace(/[\s=-]/g, '').toUpperCase()) { const i = a.indexOf(c); if (i < 0) throw new Error('Chave 2FA inválida'); bits += i.toString(2).padStart(5, '0'); }
  const out = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return out;
}
export async function totp(segredo, passo = 30, digitos = 6) {
  const k = await crypto.subtle.importKey('raw', base32(segredo), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const cont = Math.floor(Date.now() / 1000 / passo);
  const msg = new ArrayBuffer(8); const dv = new DataView(msg); dv.setUint32(0, Math.floor(cont / 2 ** 32)); dv.setUint32(4, cont >>> 0);
  const hm = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg));
  const o = hm[hm.length - 1] & 15;
  const n = ((hm[o] & 127) << 24 | hm[o + 1] << 16 | hm[o + 2] << 8 | hm[o + 3]) % 10 ** digitos;
  return { codigo: String(n).padStart(digitos, '0'), resta: passo - Math.floor(Date.now() / 1000) % passo };
}
