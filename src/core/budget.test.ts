import { describe, expect, it } from 'vitest';
import { findeDeDia, findesDelMes, resumen } from './budget';
import type { Config, Mov } from './types';

// Números inventados para los tests: nunca datos reales
const cfg: Config = { salario: 1000, pct: { necesidades: 50, ocio: 16, ahorro: 34 }, diccionario: {}, clasificacion: {} };
let n = 0;
const mov = (fecha: string, importe: number, extra: Partial<Mov> = {}): Mov => ({
  id: String(n++),
  fecha,
  concepto: 'x',
  importe,
  tipo: 'gasto',
  bloque: 'ocio',
  origen: 'manual',
  ...extra,
});

describe('findes', () => {
  it('noviembre 2026 empieza en domingo: 5 findes, el primero de un día', () => {
    expect(findesDelMes(2026, 10)).toEqual([[1, 1], [6, 8], [13, 15], [20, 22], [27, 29]]);
  });
  it('febrero 2027 (28 días)', () => {
    expect(findesDelMes(2027, 1)).toEqual([[5, 7], [12, 14], [19, 21], [26, 28]]);
  });
  it('lunes a jueves cuentan para el finde de su semana; tras el último, para el último', () => {
    const f = findesDelMes(2026, 11); // dic 2026: findes 4-6, 11-13, 18-20, 25-27
    expect(findeDeDia(f, 1)).toBe(0);
    expect(findeDeDia(f, 9)).toBe(1);
    expect(findeDeDia(f, 31)).toBe(3);
  });
});

describe('ocio por finde (febrero 2027: 4 findes, 160 € de ocio)', () => {
  it('sin gastar: 40 por finde', () => {
    expect(resumen([], cfg, new Date(2027, 1, 5)).puedesFinde).toBe(40);
  });
  it('gastar 30 el primero reparte los 10 sobrantes entre los 3 que quedan', () => {
    const r = resumen([mov('2027-02-06', -30)], cfg, new Date(2027, 1, 12));
    expect(r.limiteFinde).toBeCloseTo(43.33, 2);
  });
  it('gastar 70 el primero reduce los siguientes', () => {
    const r = resumen([mov('2027-02-06', -70)], cfg, new Date(2027, 1, 12));
    expect(r.limiteFinde).toBe(30);
  });
  it('un gasto del martes descuenta del finde de esa semana', () => {
    const r = resumen([mov('2027-02-02', -15)], cfg, new Date(2027, 1, 5));
    expect(r.puedesFinde).toBe(25);
  });
  it('los movimientos de otro mes no cuentan (reinicio mensual)', () => {
    expect(resumen([mov('2027-01-30', -100)], cfg, new Date(2027, 1, 5)).puedesFinde).toBe(40);
  });
});

describe('ingresos y necesidades', () => {
  it('un ingreso no marcado como ahorro suma al ocio; uno de ahorro, no', () => {
    const r = resumen(
      [mov('2027-02-02', 40, { tipo: 'ingreso' }), mov('2027-02-03', 500, { tipo: 'ingreso', ahorro: true })],
      cfg,
      new Date(2027, 1, 5),
    );
    expect(r.presupuesto.ocio).toBe(200);
    expect(r.puedesFinde).toBe(50);
  });
  it('el exceso de necesidades sale del ocio, no del ahorro', () => {
    const r = resumen([mov('2027-02-01', -580, { bloque: 'necesidades' })], cfg, new Date(2027, 1, 5));
    expect(r.excesoNecesidades).toBe(80);
    expect(r.ocioDisponible).toBe(80);
    expect(r.puedesFinde).toBe(20);
    expect(r.presupuesto.ahorro).toBe(340);
  });
  it('pasarse de ocio pone el ahorro en riesgo', () => {
    expect(resumen([mov('2027-02-06', -200)], cfg, new Date(2027, 1, 27)).ahorroEnRiesgo).toBe(40);
  });
});

describe('bolsa de efectivo', () => {
  it('lo retirado sin justificar cuenta como ocio; lo justificado va a su bloque', () => {
    const r = resumen(
      [
        mov('2027-02-05', -60, { tipo: 'retirada' }),
        mov('2027-02-06', -20, { efectivo: true }),
        mov('2027-02-06', -10, { efectivo: true, bloque: 'necesidades' }),
      ],
      cfg,
      new Date(2027, 1, 6),
    );
    expect(r.efectivo).toEqual({ retirado: 60, justificado: 30, sinJustificar: 30 });
    expect(r.gastado.ocio).toBe(50);
    expect(r.gastado.necesidades).toBe(10);
    expect(r.puedesFinde).toBe(-10);
  });
});
