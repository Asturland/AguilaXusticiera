import { beforeEach, expect, it } from 'vitest';
import { abrirBoveda, borrarTodo, crearBoveda, guardar, hayBoveda } from './storage';
import type { Datos } from './core/types';

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
} as Storage;
beforeEach(() => mem.clear());

const datos: Datos = { config: { salario: 1234, pct: { necesidades: 50, ocio: 30, ahorro: 20 }, diccionario: {}, clasificacion: {} }, movs: [] };

it('crea, guarda y abre la bóveda; sin datos legibles en el almacenamiento', async () => {
  const s = await crearBoveda('contraseña larga', datos);
  expect(hayBoveda()).toBe(true);
  await guardar({ ...s, datos: { ...datos, movs: [{ id: 'x', fecha: '2027-02-05', concepto: 'MERCADONA', importe: -9.99, tipo: 'gasto', origen: 'manual' }] } });
  const crudo = [...mem.values()].join('');
  expect(crudo).not.toMatch(/1234|MERCADONA|9\.99|salario/);
  const abierto = await abrirBoveda('contraseña larga');
  expect(abierto.datos.movs[0]?.concepto).toBe('MERCADONA');
}, 20_000);

it('contraseña incorrecta no abre', async () => {
  await crearBoveda('buena-buena', datos);
  await expect(abrirBoveda('mala-mala')).rejects.toThrow(/incorrecta/);
}, 20_000);

it('migra los datos antiguos sin cifrar y los borra', async () => {
  mem.set('aguila.v1', JSON.stringify(datos));
  const s = await crearBoveda('migrar-123', { config: null, movs: [] });
  expect(s.datos.config?.salario).toBe(1234);
  expect(mem.has('aguila.v1')).toBe(false);
  borrarTodo();
  expect(hayBoveda()).toBe(false);
}, 20_000);
