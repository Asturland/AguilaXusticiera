import { useEffect, useRef, useState } from 'react';
import { limpiar, sanear, segunSector } from './core/excel';
import { BLOQUES, type Bloque, type Config, type Mov } from './core/types';
import type { Editar } from './App';
import { COLOR, NOMBRE } from './ui';

const TIPOS: [Mov['tipo'], string][] = [
  ['gasto', 'Gasto'],
  ['retirada', 'Saqué efectivo'],
  ['ingreso', 'Ingreso'],
  ['ignorar', 'No contar'],
];

/** Hoja inferior para apuntar un gasto nuevo o editar uno existente. */
export type Aprender = { sector: string; palabra: string };

/** Palabra sugerida: la descripción sin el comentario, sin números ni datos tapados. */
const sugerir = (concepto: string) => limpiar((concepto.split(' - ')[0] ?? '').replace(/\[IBAN\]|•/g, ' '));

export function Hoja({ inicial, hoy, cfg, onGuardar, onBorrar, onCerrar }: {
  inicial: Editar;
  hoy: string;
  cfg: Config | null;
  onGuardar: (m: Mov, aprender?: Aprender) => void;
  onBorrar: (id: string) => void;
  onCerrar: () => void;
}) {
  const m = inicial.mov;
  const p = inicial.preset ?? {};
  const banco = m?.origen === 'banco';
  const [importe, setImporte] = useState(m ? String(Math.abs(m.importe)).replace('.', ',') : '');
  const [tipo, setTipo] = useState<Mov['tipo']>(m?.tipo ?? p.tipo ?? 'gasto');
  const [bloque, setBloque] = useState<Bloque>(m?.bloque ?? p.bloque ?? 'ocio');
  const [efectivo, setEfectivo] = useState(m?.efectivo ?? p.efectivo ?? false);
  const [ahorro, setAhorro] = useState(m?.ahorro ?? false);
  const [concepto, setConcepto] = useState(m?.concepto ?? '');
  const [fecha, setFecha] = useState(m?.fecha ?? hoy);
  const [sector, setSector] = useState(m?.sector ?? '');
  // Como en ControlXusticieru: al poner sector a un movimiento del banco se recuerda su concepto para las próximas importaciones
  const [palabra, setPalabra] = useState(banco && m ? sugerir(m.concepto) : '');
  const [recordar, setRecordar] = useState(banco);
  const sectores = Object.keys(cfg?.clasificacion ?? {}).sort((a, b) => a.localeCompare(b, 'es'));

  const elegirSector = (s: string) => {
    setSector(s);
    if (!s || !cfg) return;
    const r = segunSector(s, banco && m ? m.importe : tipo === 'ingreso' ? 1 : -1, cfg);
    setTipo(r.tipo);
    if (r.bloque) setBloque(r.bloque);
  };
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!m) ref.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar();
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [m, onCerrar]);

  const n = Number(importe.replace(',', '.'));
  const valido = banco || (n > 0 && n < 1e7 && /^\d{4}-\d{2}-\d{2}$/.test(fecha));
  // Un movimiento del banco conserva su signo: solo se ofrecen los tipos compatibles con él
  const tipos = banco && m ? TIPOS.filter(([t]) => t === 'ignorar' || (m.importe > 0 ? t === 'ingreso' : t !== 'ingreso')) : TIPOS;
  const acento = tipo === 'retirada' ? COLOR.efectivo : tipo === 'gasto' ? COLOR[bloque] : COLOR.ocio;

  const guardar = () => {
    if (!valido) return;
    const signo = tipo === 'ingreso' ? 1 : -1;
    const base: Mov = {
      id: m?.id ?? crypto.randomUUID(),
      origen: m?.origen ?? 'manual',
      fecha: banco && m ? m.fecha : fecha,
      concepto: sanear(concepto),
      importe: banco && m ? m.importe : signo * Math.round(n * 100) / 100,
      tipo,
    };
    if (tipo === 'gasto') Object.assign(base, { bloque, efectivo });
    if (tipo === 'ingreso') base.ahorro = ahorro;
    if (sector) base.sector = sector;
    onGuardar(base, banco && sector && recordar && palabra.trim() ? { sector, palabra } : undefined);
  };

  return (
    <div className="sheet-back" onClick={onCerrar}>
      <form
        className="sheet"
        style={{ ['--c' as string]: acento }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
        aria-label={m ? 'Editar movimiento' : 'Apuntar movimiento'}
      >
        <div className="grab" aria-hidden="true" />
        <label className="amount">
          <span className="sr">Importe en euros</span>
          <input ref={ref} inputMode="decimal" placeholder="0" value={importe} disabled={banco} onChange={(e) => setImporte(e.target.value.replace(/[^\d,.]/g, ''))} />
          <span>€</span>
        </label>

        <div className="chips" role="radiogroup" aria-label="Tipo">
          {tipos.map(([t, txt]) => (
            <button type="button" key={t} role="radio" aria-checked={tipo === t} className={`chip ${tipo === t ? 'on' : ''}`} onClick={() => setTipo(t)}>
              {txt}
            </button>
          ))}
        </div>

        {sectores.length > 0 && (
          <label className="field">
            <span>Sector</span>
            <select value={sector} onChange={(e) => elegirSector(e.target.value)}>
              <option value="">Sin sector</option>
              {sectores.map((s) => (
                <option key={s} value={s}>
                  {s} · {cfg?.clasificacion[s]}
                </option>
              ))}
            </select>
          </label>
        )}
        {banco && sector && (
          <div className="learn">
            <label className="switch">
              <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} />
              <span>Recordar para los próximos movimientos</span>
            </label>
            {recordar && (
              <label className="field">
                <span>Palabra a reconocer (acórtala, p. ej. MERCADONA)</span>
                <input value={palabra} onChange={(e) => setPalabra(e.target.value.toUpperCase())} maxLength={60} />
              </label>
            )}
          </div>
        )}

        {tipo === 'gasto' && (
          <>
            <div className="chips big" role="radiogroup" aria-label="Bloque">
              {BLOQUES.map((b) => (
                <button type="button" key={b} role="radio" aria-checked={bloque === b} className={`chip ${bloque === b ? 'on' : ''}`} style={{ ['--c' as string]: COLOR[b] }} onClick={() => setBloque(b)}>
                  {NOMBRE[b]}
                </button>
              ))}
            </div>
            {!banco && (
              <div className="chips" role="radiogroup" aria-label="Forma de pago">
                {[false, true].map((v) => (
                  <button type="button" key={String(v)} role="radio" aria-checked={efectivo === v} className={`chip ${efectivo === v ? 'on' : ''}`} onClick={() => setEfectivo(v)}>
                    {v ? 'Efectivo' : 'Tarjeta / banco'}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {tipo === 'ingreso' && (
          <label className="switch">
            <input type="checkbox" checked={ahorro} onChange={(e) => setAhorro(e.target.checked)} />
            <span>Es ahorro (no cuenta para este mes)</span>
          </label>
        )}

        <div className="fields">
          <label className="field">
            <span>Concepto</span>
            <input value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Opcional" maxLength={120} />
          </label>
          <label className="field">
            <span>Fecha</span>
            <input type="date" value={fecha} disabled={banco} onChange={(e) => setFecha(e.target.value)} />
          </label>
        </div>

        <div className="row-btns">
          {m && !banco && (
            <button
              type="button"
              className="btn ghost danger"
              onClick={() => confirm('¿Borrar este movimiento?') && onBorrar(m.id)}
            >
              Borrar
            </button>
          )}
          <button type="submit" className="btn" disabled={!valido}>
            {m ? 'Guardar' : 'Apuntar'}
          </button>
        </div>
      </form>
    </div>
  );
}
