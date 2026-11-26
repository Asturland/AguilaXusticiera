import { iso } from './budget';
import type { Bloque, Config, Mov } from './types';

/** Porte de ExcelMapping (ControlXusticieru): extractos de Unicaja e ING. */
const norm = (v: unknown) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

export function leerImporte(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let t = String(v ?? '').replace(/[\s   €]/g, '').replace('−', '-');
  if (!t) return null;
  if (t.startsWith('(') && t.endsWith(')')) t = '-' + t.slice(1, -1);
  const c = t.lastIndexOf(',');
  const p = t.lastIndexOf('.');
  if (c >= 0 && p >= 0) t = c > p ? t.replaceAll('.', '').replace(',', '.') : t.replaceAll(',', '');
  else if (c >= 0) t = t.replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replaceAll('.', ''); // 1.234 = mil doscientos (formato español)
  const n = Number(t);
  return t && Number.isFinite(n) ? n : null;
}

export function leerFecha(v: unknown): string | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : iso(v);
  const m = String(v ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})|^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const [d, mo, y] = m[1] ? [m[1], m[2], m[3]] : [m[6], m[5], m[4]];
  const f = new Date(Number(y), Number(mo) - 1, Number(d));
  return f.getDate() === Number(d) && f.getMonth() === Number(mo) - 1 ? iso(f) : null; // descarta 31/02
}

export interface Fila {
  fecha: string;
  concepto: string;
  importe: number;
  saldo: number;
}

/** Busca la cabecera en las 50 primeras filas y mapea las filas válidas. Lanza si el formato no se reconoce. */
export function filasDeHoja(rows: unknown[][]): Fila[] {
  for (let h = 0; h < Math.min(rows.length, 50); h++) {
    const cab = (rows[h] ?? []).map(norm);
    const col = (n: string) => cab.indexOf(n);
    const unicaja = col('FECHA DE OPERACION') >= 0 && col('CONCEPTO') >= 0;
    const ing = col('F VALOR') >= 0 && col('DESCRIPCION') >= 0 && col('IMPORTE') >= 0;
    if (!unicaja && !ing) continue;
    const [cf, cc, ci, cs, cm] = unicaja
      ? [col('FECHA DE OPERACION'), col('CONCEPTO'), col('IMPORTE'), col('SALDO'), -1]
      : [col('F VALOR'), col('DESCRIPCION'), col('IMPORTE'), col('SALDO'), col('COMENTARIO')];
    if (ci < 0 || (unicaja && cs < 0)) continue;
    const out: Fila[] = [];
    for (const r of rows.slice(h + 1)) {
      const fecha = leerFecha(r[cf]);
      const importe = leerImporte(r[ci]);
      const saldo = cs >= 0 ? leerImporte(r[cs]) : 0;
      if (!fecha || importe === null || (unicaja && saldo === null)) continue; // pies de página, filas vacías
      const com = cm >= 0 ? String(r[cm] ?? '').trim() : '';
      const con = String(r[cc] ?? '').trim();
      out.push({ fecha, importe, saldo: saldo ?? 0, concepto: sanear([con, com].filter(Boolean).join(' - ')) });
    }
    return out;
  }
  throw new Error('Formato de Excel no reconocido. Se esperaba un extracto de Unicaja o de ING.');
}

/** Como ConceptoLimpio de ControlXusticieru: sin dígitos ni guiones, espacios colapsados, mayúsculas. */
export const limpiar = (t: string) =>
  t
    .toUpperCase()
    .replace(/[\d-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Tapa IBAN y secuencias largas de dígitos (tarjetas, cuentas, referencias): nunca se guardan. */
export const sanear = (t: string) =>
  t
    .replace(/\b[A-Z]{2}\d{2}(?:[\s-]?\d{4}){2,7}(?:[\s-]?\d{1,4})?\b/gi, '[IBAN]')
    .replace(/\d(?:[\s-]?\d){7,}/g, '••••')
    .replace(/\s+/g, ' ')
    .trim();

export function sectorDe(concepto: string, cfg: Config): string | null {
  const c = limpiar(concepto);
  for (const [sector, claves] of Object.entries(cfg.diccionario))
    if (claves.some((k) => limpiar(k) && c.includes(limpiar(k)))) return sector;
  return null;
}

/** Tipo y bloque que corresponden a un sector según su clasificación (Necesidades, Ocio, Ahorro, No contar, Efectivo). */
export function segunSector(sector: string | null, importe: number, cfg: Config): Pick<Mov, 'tipo'> & { bloque?: Bloque } {
  const s = norm(sector);
  const cla = norm(sector ? cfg.clasificacion[sector] : '');
  if (s === 'NOMINA' || cla === 'NO CONTAR') return { tipo: 'ignorar' };
  if ((s === 'EFECTIVO' || cla === 'EFECTIVO') && importe < 0) return { tipo: 'retirada' };
  if (importe > 0) return { tipo: 'ingreso' };
  // Igual que ControlXusticieru: lo que no se reconoce cuenta como ocio
  return { tipo: 'gasto', bloque: cla === 'NECESIDADES' ? 'necesidades' : cla === 'AHORRO' ? 'ahorro' : 'ocio' };
}

/** Hash no criptográfico (cyrb53) para identificar filas sin guardar su contenido (p. ej. el saldo). */
function hash(t: string) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) {
    const c = t.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Convierte una fila del banco en movimiento. Del saldo solo queda su huella en el id. */
export function clasificar(f: Fila, cfg: Config): Mov {
  const sector = sectorDe(f.concepto, cfg);
  const id = `b|${hash(`${f.fecha}|${f.importe}|${f.saldo}|${f.concepto}`)}`;
  const mov: Mov = { id, fecha: f.fecha, concepto: f.concepto, importe: f.importe, origen: 'banco', ...segunSector(sector, f.importe, cfg) };
  if (sector) mov.sector = sector;
  return mov;
}

const dias = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;

/**
 * Añade los movimientos del banco sin duplicar. Un apunte manual (no efectivo) del mismo importe
 * a ≤3 días se sustituye por el del banco, conservando el bloque que eligió el usuario.
 */
export function fusionar(actual: Mov[], nuevos: Mov[]): { movs: Mov[]; nuevos: number; conciliados: number } {
  const ids = new Set(actual.map((x) => x.id));
  let movs = [...actual];
  let añadidos = 0;
  let conciliados = 0;
  const vistos = new Map<string, number>();
  for (const raw of nuevos) {
    // Filas idénticas en el mismo extracto (dos cafés iguales el mismo día) son movimientos distintos
    const k = vistos.get(raw.id) ?? 0;
    vistos.set(raw.id, k + 1);
    const b = k ? { ...raw, id: `${raw.id}#${k}` } : raw;
    if (ids.has(b.id)) continue;
    ids.add(b.id);
    const i = movs.findIndex(
      (x) =>
        x.origen === 'manual' &&
        !x.efectivo &&
        x.tipo === b.tipo &&
        x.importe === b.importe &&
        dias(x.fecha, b.fecha) <= 3,
    );
    const manual = movs[i];
    if (manual) {
      movs = movs.with(i, manual.bloque ? { ...b, bloque: manual.bloque } : b);
      conciliados++;
    } else {
      movs.push(b);
      añadidos++;
    }
  }
  return { movs, nuevos: añadidos, conciliados };
}
