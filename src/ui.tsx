import { useEffect, useState } from 'react';
import type { Bloque } from './core/types';

export const COLOR: Record<Bloque | 'efectivo', string> = {
  necesidades: 'var(--nec)',
  ocio: 'var(--ocio)',
  ahorro: 'var(--aho)',
  efectivo: 'var(--efe)',
};
export const NOMBRE: Record<Bloque, string> = { necesidades: 'Necesidades', ocio: 'Ocio', ahorro: 'Ahorro' };

export const eur = (n: number, dec = 0) =>
  n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: dec, maximumFractionDigits: dec });

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Número que cuenta hasta su valor. */
export function Count({ v, dec = 0 }: { v: number; dec?: number }) {
  const [n, setN] = useState(quieto() ? v : 0);
  useEffect(() => {
    if (quieto()) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 900);
      setN(v * (1 - (1 - p) ** 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [v]);
  return <>{eur(quieto() ? v : n, dec)}</>;
}

/** Anillo de progreso: p de 0 a 1 (se dibuja hasta 1, pero el color avisa si se pasa). */
export function Ring({ p, color, size = 108, children }: { p: number; color: string; size?: number; children?: React.ReactNode }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const r = 44;
  const c = 2 * Math.PI * r;
  const fill = on ? Math.min(1, Math.max(0, p)) : 0;
  return (
    <div className="ring" style={{ width: `min(${size}px, 100%)`, ['--c' as string]: color }}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={r} className="ring-bg" />
        <circle cx="50" cy="50" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - fill)} />
      </svg>
      <div className="ring-in">{children}</div>
    </div>
  );
}

export type Estado = 'ok' | 'warn' | 'bad';
export const estado = (gastado: number, presupuesto: number, ritmo: number): Estado => {
  const p = presupuesto > 0 ? gastado / presupuesto : gastado > 0 ? 2 : 0;
  return p > 1 ? 'bad' : p > ritmo + 0.1 ? 'warn' : 'ok';
};
