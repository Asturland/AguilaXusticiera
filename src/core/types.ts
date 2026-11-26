export type Bloque = 'necesidades' | 'ocio' | 'ahorro';

export const BLOQUES: Bloque[] = ['necesidades', 'ocio', 'ahorro'];

/** Un movimiento del mes. importe: + ingreso, − gasto (euros). fecha: YYYY-MM-DD. */
export interface Mov {
  id: string;
  fecha: string;
  concepto: string;
  importe: number;
  /** gasto: cuenta en su bloque · ingreso: suma al ocio salvo que sea ahorro · retirada: entra en la bolsa de efectivo · ignorar: nómina y traspasos propios */
  tipo: 'gasto' | 'ingreso' | 'retirada' | 'ignorar';
  bloque?: Bloque;
  /** Sector del diccionario (como en ControlXusticieru) */
  sector?: string;
  efectivo?: boolean;
  ahorro?: boolean;
  origen: 'banco' | 'manual';
}

export interface Config {
  salario: number;
  pct: Record<Bloque, number>;
  /** Formato de sectores.json de ControlXusticieru */
  diccionario: Record<string, string[]>;
  clasificacion: Record<string, string>;
}

export interface Datos {
  config: Config | null;
  movs: Mov[];
}
