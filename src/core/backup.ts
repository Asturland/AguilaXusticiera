import type { Datos } from './types';

/** Cifrado de los datos: PBKDF2 (SHA-256) para derivar la clave de la contraseña + AES-256-GCM. */
const enc = new TextEncoder();
const dec = new TextDecoder();
const ERROR = 'Contraseña incorrecta o copia dañada';

export const b64 = (u: Uint8Array) => btoa(Array.from(u, (b) => String.fromCharCode(b)).join(''));
export const deB64 = (t: string): Uint8Array<ArrayBuffer> => {
  try {
    return Uint8Array.from(atob(t.trim()), (c) => c.charCodeAt(0));
  } catch {
    throw new Error(ERROR);
  }
};

export async function derivar(pass: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const k = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Cifra con IV nuevo en cada llamada. Devuelve iv(12) | texto cifrado. */
export async function sellar(key: CryptoKey, datos: unknown): Promise<Uint8Array<ArrayBuffer>> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(datos))));
  return new Uint8Array([...iv, ...ct]);
}

/** Lanza si la clave no es la correcta o los datos están dañados. */
export async function abrir<T>(key: CryptoKey, todo: Uint8Array<ArrayBuffer>): Promise<T> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: todo.slice(0, 12) }, key, todo.slice(12)).catch(() => {
    throw new Error(ERROR);
  });
  return JSON.parse(dec.decode(pt)) as T;
}

/* ── Copia de seguridad (fichero .aguila): base64(salt16 | iv12 | datos), 310k iteraciones ── */
export async function cifrar(datos: Datos, pass: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return b64(new Uint8Array([...salt, ...(await sellar(await derivar(pass, salt, 310_000), datos))]));
}

export async function descifrar(texto: string, pass: string): Promise<Datos> {
  const all = deB64(texto);
  const d = await abrir<Datos>(await derivar(pass, all.slice(0, 16), 310_000), all.slice(16));
  if (!Array.isArray(d.movs)) throw new Error('Copia no válida');
  return d;
}
