import { expect, it } from 'vitest';
import { clasificar } from './excel';
import { aprender, sectoresIniciales } from './sectores';
import type { Config } from './types';

const base: Config = { salario: 1000, pct: { necesidades: 50, ocio: 30, ahorro: 20 }, ...sectoresIniciales() };
const fila = (concepto: string, importe: number) => ({ fecha: '2027-02-05', concepto, importe, saldo: 0 });

it('las secciones de partida no traen palabras (nada personal) y clasifican al aprender', () => {
  expect(Object.values(base.diccionario).flat()).toEqual([]);
  let c = aprender(base, 'Hipoteca', ' recibo hipoteca ');
  c = aprender(c, 'Hipoteca', 'RECIBO HIPOTECA'); // sin duplicar
  expect(c.diccionario['Hipoteca']).toEqual(['RECIBO HIPOTECA']);
  expect(clasificar(fila('RECIBO HIPOTECA FEB', -600), c)).toMatchObject({ tipo: 'gasto', bloque: 'necesidades', sector: 'Hipoteca' });
  c = aprender(c, 'Nómina', 'EMPRESA INVENTADA');
  expect(clasificar(fila('NOMINA EMPRESA INVENTADA', 2000), c)).toMatchObject({ tipo: 'ignorar' });
  c = aprender(c, 'Ahorros', 'TRASPASO A CUENTA AHORRO');
  expect(clasificar(fila('TRASPASO A CUENTA AHORRO', -100), c)).toMatchObject({ tipo: 'gasto', bloque: 'ahorro' });
});
