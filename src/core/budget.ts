import type { Bloque, Config, Mov } from './types';

const r2 = (n: number) => Math.round(n * 100) / 100;

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Findes del mes natural (bloques consecutivos de viernes, sábado y domingo), como [primerDía, últimoDía]. */
export function findesDelMes(year: number, month0: number): [number, number][] {
  const dias = new Date(year, month0 + 1, 0).getDate();
  const out: [number, number][] = [];
  for (let d = 1; d <= dias; d++) {
    const dow = new Date(year, month0, d).getDay();
    if (dow !== 5 && dow !== 6 && dow !== 0) continue;
    const last = out.at(-1);
    if (last && last[1] === d - 1) last[1] = d;
    else out.push([d, d]);
  }
  return out;
}

/** Cada día cuenta para el finde de su semana; los días tras el último finde cuentan para el último. */
export const findeDeDia = (findes: [number, number][], dia: number) => {
  const i = findes.findIndex(([, fin]) => fin >= dia);
  return i === -1 ? findes.length - 1 : i;
};

export interface Resumen {
  dia: number;
  diasMes: number;
  presupuesto: Record<Bloque, number>;
  gastado: Record<Bloque, number>;
  extra: number;
  excesoNecesidades: number;
  ocioDisponible: number;
  efectivo: { retirado: number; justificado: number; sinJustificar: number };
  findes: { desde: number; hasta: number; gastado: number }[];
  findeActual: number;
  /** Lo que aún puedes gastar en el finde actual (negativo = te has pasado). */
  puedesFinde: number;
  limiteFinde: number;
  ahorroEnRiesgo: number;
}

export function resumen(movs: Mov[], cfg: Config, hoy: Date): Resumen {
  const y = hoy.getFullYear();
  const m0 = hoy.getMonth();
  const mes = iso(hoy).slice(0, 7);
  const delMes = movs.filter((x) => x.fecha.startsWith(mes));
  const dia = hoy.getDate();
  const diasMes = new Date(y, m0 + 1, 0).getDate();

  const extra = delMes
    .filter((x) => x.tipo === 'ingreso' && !x.ahorro)
    .reduce((s, x) => s + x.importe, 0);
  const base = (b: Bloque) => (cfg.salario * cfg.pct[b]) / 100;
  const presupuesto = { necesidades: base('necesidades'), ocio: base('ocio') + extra, ahorro: base('ahorro') };

  const gastado = { necesidades: 0, ocio: 0, ahorro: 0 };
  const fd = findesDelMes(y, m0);
  const findes = fd.map(([desde, hasta]) => ({ desde, hasta, gastado: 0 }));
  const sumaOcio = (fecha: string, n: number) => {
    const f = findes[findeDeDia(fd, Number(fecha.slice(8, 10)))];
    if (f) f.gastado += n;
  };

  for (const x of delMes) {
    if (x.tipo !== 'gasto' || !x.bloque) continue;
    gastado[x.bloque] += -x.importe;
    if (x.bloque === 'ocio') sumaOcio(x.fecha, -x.importe);
  }

  const retiradas = delMes.filter((x) => x.tipo === 'retirada');
  const retirado = retiradas.reduce((s, x) => s - x.importe, 0);
  const justificado = delMes.filter((x) => x.tipo === 'gasto' && x.efectivo).reduce((s, x) => s - x.importe, 0);
  // shortcut: el efectivo sin justificar cuenta como ocio en la fecha de la última retirada; si hace falta precisión, repartirlo por retirada (FIFO)
  const sinJustificar = Math.max(0, retirado - justificado);
  const ultima = retiradas.map((x) => x.fecha).sort().at(-1);
  if (sinJustificar > 0 && ultima) {
    gastado.ocio += sinJustificar;
    sumaOcio(ultima, sinJustificar);
  }

  const excesoNecesidades = Math.max(0, gastado.necesidades - presupuesto.necesidades);
  const ocioDisponible = presupuesto.ocio - excesoNecesidades;

  const k = findeDeDia(fd, dia);
  const previo = findes.slice(0, k).reduce((s, f) => s + f.gastado, 0);
  const limiteFinde = (ocioDisponible - previo) / (findes.length - k);
  const actual = findes[k]?.gastado ?? 0;

  return {
    dia,
    diasMes,
    presupuesto: map3(presupuesto),
    gastado: map3(gastado),
    extra: r2(extra),
    excesoNecesidades: r2(excesoNecesidades),
    ocioDisponible: r2(ocioDisponible),
    efectivo: { retirado: r2(retirado), justificado: r2(justificado), sinJustificar: r2(sinJustificar) },
    findes: findes.map((f) => ({ ...f, gastado: r2(f.gastado) })),
    findeActual: k,
    limiteFinde: r2(limiteFinde),
    puedesFinde: r2(limiteFinde - actual),
    ahorroEnRiesgo: r2(Math.max(0, gastado.ocio - ocioDisponible)),
  };
}

const map3 = (o: Record<Bloque, number>) => ({
  necesidades: r2(o.necesidades),
  ocio: r2(o.ocio),
  ahorro: r2(o.ahorro),
});
