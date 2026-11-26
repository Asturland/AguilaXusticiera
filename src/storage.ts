import { abrir, b64, deB64, derivar, sellar } from './core/backup';
import type { Datos } from './core/types';

// Único punto de acceso a datos: en la v2 (usuarios) se sustituye por un backend con login.
// Todo va cifrado con la contraseña (bóveda). La contraseña no se guarda en ningún sitio: sin ella no se puede descifrar.
// shortcut: localStorage (~5 MB, solo este dispositivo); de sobra para años de movimientos. Si se queda corto, pasar a IndexedDB.
const BOVEDA = 'aguila.boveda';
const ANTIGUO = 'aguila.v1'; // datos sin cifrar de versiones previas: se migran y se borran
const ITER = 600_000; // OWASP 2023 para PBKDF2-SHA256

interface Boveda {
  v: 1;
  salt: string;
  iter: number;
  datos: string;
}

export type Sesion = { key: CryptoKey; datos: Datos };

export const hayBoveda = () => localStorage.getItem(BOVEDA) !== null;

export async function crearBoveda(pass: string, inicial: Datos): Promise<Sesion> {
  let datos = inicial;
  try {
    const viejo = JSON.parse(localStorage.getItem(ANTIGUO) ?? 'null') as Datos | null;
    if (viejo && Array.isArray(viejo.movs)) datos = viejo;
  } catch {
    // datos antiguos ilegibles: se ignoran
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derivar(pass, salt, ITER);
  const b: Boveda = { v: 1, salt: b64(salt), iter: ITER, datos: b64(await sellar(key, datos)) };
  localStorage.setItem(BOVEDA, JSON.stringify(b));
  localStorage.removeItem(ANTIGUO);
  return { key, datos };
}

/** Lanza 'Contraseña incorrecta…' si no coincide. */
export async function abrirBoveda(pass: string): Promise<Sesion> {
  const b = JSON.parse(localStorage.getItem(BOVEDA) ?? 'null') as Boveda | null;
  if (!b) throw new Error('No hay datos');
  const key = await derivar(pass, deB64(b.salt), b.iter);
  return { key, datos: await abrir<Datos>(key, deB64(b.datos)) };
}

let cola = Promise.resolve();
/** Guarda cifrado; las escrituras se encadenan para que nunca gane una antigua. */
export function guardar(s: Sesion) {
  cola = cola.then(async () => {
    const b = JSON.parse(localStorage.getItem(BOVEDA) ?? 'null') as Boveda | null;
    if (!b) return;
    localStorage.setItem(BOVEDA, JSON.stringify({ ...b, datos: b64(await sellar(s.key, s.datos)) }));
  });
  return cola;
}

export function borrarTodo() {
  localStorage.removeItem(BOVEDA);
  localStorage.removeItem(ANTIGUO);
  localStorage.removeItem(`${ANTIGUO}.corrupto`);
}
