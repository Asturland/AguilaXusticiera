import { describe, expect, it } from 'vitest';
import { clasificar, filasDeHoja, fusionar, leerFecha, leerImporte, limpiar, sanear, sectorDe, segunSector } from './excel';
import type { Config, Mov } from './types';

const cfg: Config = {
  salario: 1000,
  pct: { necesidades: 50, ocio: 30, ahorro: 20 },
  diccionario: { Alimentación: ['SUPER'], Efectivo: ['CAJ.'], Nómina: ['EMPRESA SA'], Traspaso: ['A AHORRO'] },
  clasificacion: { Alimentación: 'Necesidades', Efectivo: 'Ocio', Traspaso: 'Ahorro' },
};

describe('lectura', () => {
  it('importes en formato español y raros', () => {
    expect(leerImporte('-1.234,56 €')).toBe(-1234.56);
    expect(leerImporte('(12,5)')).toBe(-12.5);
    expect(leerImporte('1,234.50')).toBe(1234.5);
    expect(leerImporte('')).toBeNull();
    expect(leerImporte('abc')).toBeNull();
  });
  it('fechas', () => {
    expect(leerFecha('5/2/2027')).toBe('2027-02-05');
    expect(leerFecha(new Date(2027, 1, 5))).toBe('2027-02-05');
    expect(leerFecha('Total')).toBeNull();
  });
  it('detecta cabecera de Unicaja aunque no esté en la primera fila y salta pies', () => {
    const filas = filasDeHoja([
      ['Extracto'],
      ['Fecha de operación', 'Fecha valor', 'Concepto', 'Importe', 'Saldo'],
      ['05/02/2027', '05/02/2027', 'SUPER X', '-12,30', '500,00'],
      ['Total', '', '', '', ''],
    ]);
    expect(filas).toEqual([{ fecha: '2027-02-05', concepto: 'SUPER X', importe: -12.3, saldo: 500 }]);
  });
  it('formato no reconocido lanza error', () => {
    expect(() => filasDeHoja([['a', 'b']])).toThrow(/no reconocido/);
  });
});

describe('clasificación', () => {
  const f = (concepto: string, importe: number) => clasificar({ fecha: '2027-02-05', concepto, importe, saldo: 0 }, cfg);
  it('por diccionario', () => {
    expect(f('COMPRA SUPER', -10)).toMatchObject({ tipo: 'gasto', bloque: 'necesidades' });
    expect(f('CAJ. . CKG', -60)).toMatchObject({ tipo: 'retirada' });
    expect(f('EMPRESA SA NOMINA', 2000)).toMatchObject({ tipo: 'ignorar' });
    expect(f('TRASPASO A AHORRO', -100)).toMatchObject({ tipo: 'gasto', bloque: 'ahorro' });
    expect(f('DESCONOCIDO', -5)).toMatchObject({ tipo: 'gasto', bloque: 'ocio' });
    expect(f('DEVOLUCION', 20)).toMatchObject({ tipo: 'ingreso' });
  });
});

describe('fusionar', () => {
  const banco = (fecha: string, importe: number, concepto = 'BAR'): Mov =>
    clasificar({ fecha, concepto, importe, saldo: 100 }, cfg);
  it('importar dos veces el mismo Excel no duplica', () => {
    const a = fusionar([], [banco('2027-02-05', -10)]);
    const b = fusionar(a.movs, [banco('2027-02-05', -10)]);
    expect(b.movs).toHaveLength(1);
    expect(b.nuevos).toBe(0);
  });
  it('concilia un apunte manual con tarjeta y conserva su bloque', () => {
    const manual: Mov = { id: 'm1', fecha: '2027-02-04', concepto: 'cena', importe: -10, tipo: 'gasto', bloque: 'necesidades', origen: 'manual' };
    const r = fusionar([manual], [banco('2027-02-05', -10)]);
    expect(r.conciliados).toBe(1);
    expect(r.movs).toHaveLength(1);
    expect(r.movs[0]).toMatchObject({ origen: 'banco', bloque: 'necesidades' });
  });
  it('no concilia gastos en efectivo ni a más de 3 días', () => {
    const efe: Mov = { id: 'm2', fecha: '2027-02-05', concepto: 'cine', importe: -10, tipo: 'gasto', bloque: 'ocio', efectivo: true, origen: 'manual' };
    const lejos: Mov = { ...efe, id: 'm3', efectivo: false, fecha: '2027-02-15' };
    expect(fusionar([efe, lejos], [banco('2027-02-05', -10)]).movs).toHaveLength(3);
  });
});

describe('fallos del tester', () => {
  it('dos filas idénticas del mismo extracto son dos movimientos, y reimportar no duplica', () => {
    const f = clasificar({ fecha: '2027-02-05', concepto: 'CAFE', importe: -1.5, saldo: 0 }, cfg);
    const a = fusionar([], [f, f]);
    expect(a.movs).toHaveLength(2);
    expect(fusionar(a.movs, [f, f]).movs).toHaveLength(2);
  });
  it('importes y fechas límite', () => {
    expect(leerImporte('1.234')).toBe(1234);
    expect(leerImporte('−5,00')).toBe(-5);
    expect(leerImporte('12.5')).toBe(12.5);
    expect(leerFecha('31/02/2026')).toBeNull();
  });
});

describe('privacidad y sectores', () => {
  it('tapa IBAN y números largos del concepto', () => {
    expect(sanear('TRANSFERENCIA A ES91 2100 0418 4502 0005 1332 ALQUILER')).toBe('TRANSFERENCIA A [IBAN] ALQUILER');
    expect(sanear('PAGO TARJETA 4111111111111111 BAR')).toBe('PAGO TARJETA •••• BAR');
    expect(sanear('BAR 12,50')).toBe('BAR 12,50');
  });
  it('el id no contiene el saldo ni el concepto', () => {
    const m = clasificar({ fecha: '2027-02-05', concepto: 'BAR', importe: -1, saldo: 1234.56 }, cfg);
    expect(m.id).not.toContain('1234');
    expect(m.id).not.toContain('BAR');
    expect(JSON.stringify(m)).not.toContain('1234.56');
  });
  it('lee el Excel de ING con cabeceras reales y sanea el comentario', () => {
    const filas = filasDeHoja([
      ['Número de cuenta:', 'ES91 2100 0418 4502 0005 1332'],
      ['Titular:', 'NOMBRE INVENTADO'],
      [],
      ['F. VALOR', 'CATEGORÍA', 'SUBCATEGORÍA', 'DESCRIPCIÓN', 'COMENTARIO', 'IMAGEN', 'IMPORTE (€)', 'SALDO (€)'],
      ['05/02/2027', 'Ocio', 'Bar', 'Pago en BAR X', 'Para ES91 2100 0418 4502 0005 1332', '', -3.5, 900],
    ]);
    expect(filas).toEqual([{ fecha: '2027-02-05', concepto: 'Pago en BAR X - Para [IBAN]', importe: -3.5, saldo: 900 }]);
  });
  it('las palabras se comparan sin dígitos (ConceptoLimpio)', () => {
    expect(limpiar('COMPRA MERCADONA-SAMA 05/02 TARJ 1234')).toBe('COMPRA MERCADONA SAMA / TARJ');
    const c: Config = { ...cfg, diccionario: { Hipoteca: ['RECIBO HIPOTECA'] }, clasificacion: { Hipoteca: 'Necesidades' } };
    expect(sectorDe('RECIBO HIPOTECA 2027 02', c)).toBe('Hipoteca');
  });
  it('clasificaciones No contar y Efectivo de sectores propios', () => {
    const c: Config = { ...cfg, clasificacion: { Traspasos: 'No contar', Cajero: 'Efectivo' } };
    expect(segunSector('Traspasos', -100, c)).toEqual({ tipo: 'ignorar' });
    expect(segunSector('Cajero', -60, c)).toEqual({ tipo: 'retirada' });
    expect(segunSector(null, -5, c)).toEqual({ tipo: 'gasto', bloque: 'ocio' });
  });
});
