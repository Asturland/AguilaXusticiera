import type { Config } from './types';

/** Secciones de partida (las de ControlXusticieru + Hipoteca, Ahorros, Deporte). Sin palabras clave: se aprenden en la app. */
export const CLASIFICACIONES = ['Necesidades', 'Ocio', 'Ahorro', 'No contar', 'Efectivo'] as const;

export const SECTORES_INICIALES: Record<string, (typeof CLASIFICACIONES)[number]> = {
  Alimentación: 'Necesidades',
  Hipoteca: 'Necesidades',
  Facturas: 'Necesidades',
  Coche: 'Necesidades',
  Préstamo: 'Necesidades',
  Ropa: 'Necesidades',
  Estudios: 'Necesidades',
  Empresa: 'Necesidades',
  Ocio: 'Ocio',
  Deporte: 'Ocio',
  'Ingresos extra': 'Ocio',
  Ahorros: 'Ahorro',
  Nómina: 'No contar',
  Efectivo: 'Efectivo',
};

export const sectoresIniciales = (): Pick<Config, 'diccionario' | 'clasificacion'> => ({
  diccionario: Object.fromEntries(Object.keys(SECTORES_INICIALES).map((s) => [s, []])),
  clasificacion: { ...SECTORES_INICIALES },
});

/** Añade una palabra clave a un sector (sin duplicar, sin vacías). */
export function aprender(cfg: Config, sector: string, palabra: string): Config {
  const p = palabra.trim().toUpperCase();
  const actuales = cfg.diccionario[sector] ?? [];
  if (!p || actuales.some((k) => k.toUpperCase() === p)) return cfg;
  return { ...cfg, diccionario: { ...cfg.diccionario, [sector]: [...actuales, p] } };
}
