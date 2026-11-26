import { expect, it } from 'vitest';
import { cifrar, descifrar } from './backup';
import type { Datos } from './types';

const datos: Datos = { config: null, movs: [{ id: '1', fecha: '2027-02-05', concepto: 'ñ €', importe: -1, tipo: 'gasto', origen: 'manual' }] };

it('cifra y descifra con la misma contraseña', async () => {
  const t = await cifrar(datos, 'secreta');
  expect(t).not.toContain('2027');
  expect(await descifrar(t, 'secreta')).toEqual(datos);
});

it('contraseña incorrecta falla', async () => {
  await expect(descifrar(await cifrar(datos, 'a'), 'b')).rejects.toThrow(/incorrecta/);
});

it('un fichero que no es base64 da el error legible', async () => {
  await expect(descifrar('%%%no-base64', 'a')).rejects.toThrow(/dañada/);
});
