import { useRef, useState } from 'react';
import type { Resumen } from './core/budget';
import { cifrar, descifrar } from './core/backup';
import { clasificar, filasDeHoja, fusionar } from './core/excel';
import { aprender, CLASIFICACIONES, sectoresIniciales } from './core/sectores';
import { BLOQUES, type Bloque, type Config, type Datos, type Mov } from './core/types';
import type { Editar, Vista } from './App';
import { COLOR, Count, eur, estado, NOMBRE, Ring } from './ui';

type SetDatos = (f: (d: Datos) => Datos) => void;
const num = (s: string) => Number(s.trim().replace(',', '.'));

const rango = (r: Resumen, i: number, hoy?: Date) => {
  const f = r.findes[i];
  if (!f) return '';
  const mes = (hoy ?? new Date()).toLocaleDateString('es-ES', { month: 'short' });
  return f.desde === f.hasta ? `${f.desde} ${mes}` : `${f.desde}–${f.hasta} ${mes}`;
};

/* ───────────── Panel ───────────── */
export function Panel({ r, movs, ir }: { r: Resumen; movs: Mov[]; ir: (v: Vista) => void }) {
  const ritmo = r.dia / r.diasMes;
  const pasado = r.puedesFinde < 0;
  const ingresosSinMirar = movs.filter((m) => m.tipo === 'ingreso' && m.origen === 'banco' && m.ahorro === undefined).length;
  const avisos: [string, string][] = [];
  if (r.excesoNecesidades > 0)
    avisos.push(['bad', `Necesidades se pasan ${eur(r.excesoNecesidades)}: se lo resto al ocio para proteger el ahorro.`]);
  if (r.ahorroEnRiesgo > 0) avisos.push(['bad', `El ocio ya invade ${eur(r.ahorroEnRiesgo)} del ahorro. Frena.`]);
  if (r.efectivo.sinJustificar > 0)
    avisos.push(['warn', `${eur(r.efectivo.sinJustificar)} en efectivo sin justificar (cuentan como ocio).`]);
  if (ingresosSinMirar > 0) avisos.push(['warn', `${ingresosSinMirar} ingreso(s) por revisar: ¿son ahorro?`]);

  return (
    <>
      <div className="month-bar" aria-label={`Día ${r.dia} de ${r.diasMes}`}>
        <div style={{ width: `${ritmo * 100}%` }} />
        <span>
          Día {r.dia} de {r.diasMes}
        </span>
      </div>

      <button className={`hero-card ${pasado ? 'bad' : ''}`} onClick={() => ir('ocio')}>
        <p className="eyebrow">
          Finde {r.findeActual + 1} de {r.findes.length} · {rango(r, r.findeActual)}
        </p>
        <p className="hero-label">{pasado ? 'Te has pasado' : 'Este finde puedes gastar'}</p>
        <p className="hero-num">
          <Count v={Math.abs(r.puedesFinde)} />
        </p>
        <span className="hero-cta">Ver reparto de findes →</span>
      </button>

      <section className="rings" aria-label="Bloques del mes">
        {BLOQUES.map((b, i) => {
          const g = r.gastado[b];
          const p = r.presupuesto[b];
          const e = b === 'ahorro' ? (r.ahorroEnRiesgo > 0 ? 'bad' : 'ok') : estado(g, b === 'ocio' ? r.ocioDisponible : p, ritmo);
          return (
            <button key={b} className={`kpi st-${e}`} style={{ animationDelay: `${i * 90}ms` }} onClick={() => ir(b === 'ocio' ? 'ocio' : 'movs')}>
              <Ring p={p > 0 ? g / p : 0} color={COLOR[b]}>
                <strong>{p > 0 ? Math.round((g / p) * 100) : 0}%</strong>
              </Ring>
              <span className="kpi-name" style={{ background: COLOR[b] }}>
                {NOMBRE[b]}
              </span>
              <span className="kpi-sub">
                {eur(g)} / {eur(p)}
              </span>
            </button>
          );
        })}
      </section>

      <button className="cash-strip" onClick={() => ir('efectivo')}>
        Bolsa de efectivo
        <strong>{eur(r.efectivo.retirado - r.efectivo.justificado)}</strong>
      </button>

      {avisos.length > 0 && (
        <ul className="alerts">
          {avisos.map(([t, m]) => (
            <li key={m} className={`alert ${t}`}>
              {m}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ───────────── Ocio: reparto por findes ───────────── */
export function Ocio({ r, hoy }: { r: Resumen; hoy: Date }) {
  const max = Math.max(r.limiteFinde, ...r.findes.map((f) => f.gastado), 1);
  return (
    <>
      <section className="ocio-hero">
        <p className="eyebrow">Ocio disponible este mes</p>
        <p className="big">
          <Count v={r.ocioDisponible - r.gastado.ocio} />
        </p>
        <p className="muted">
          de {eur(r.ocioDisponible)}
          {r.extra > 0 && ` (incluye ${eur(r.extra)} de ingresos extra)`}
          {r.excesoNecesidades > 0 && ` · −${eur(r.excesoNecesidades)} por exceso de necesidades`}
        </p>
      </section>

      <ol className="findes">
        {r.findes.map((f, i) => {
          const estadoF = i < r.findeActual ? 'past' : i === r.findeActual ? 'now' : 'next';
          const tope = i < r.findeActual ? f.gastado : r.limiteFinde;
          return (
            <li key={f.desde} className={`finde ${estadoF}`} style={{ animationDelay: `${i * 70}ms` }}>
              <div className="finde-head">
                <span>
                  Finde {i + 1} · {rango(r, i, hoy)}
                </span>
                <strong>{i < r.findeActual ? `gastado ${eur(f.gastado)}` : i === r.findeActual ? `${eur(Math.max(0, r.puedesFinde))} libres` : `≈ ${eur(r.limiteFinde)}`}</strong>
              </div>
              <div className="bar">
                <div className="bar-cap" style={{ width: `${(Math.max(0, tope) / max) * 100}%` }} />
                <div className={`bar-fill ${f.gastado > r.limiteFinde && i >= r.findeActual ? 'over' : ''}`} style={{ width: `${(f.gastado / max) * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ol>
      <p className="muted small">Lo que no gastas un finde se reparte entre los que quedan; si te pasas, los siguientes bajan. Lo de entre semana cuenta para el finde de esa semana.</p>
    </>
  );
}

/* ───────────── Bolsa de efectivo ───────────── */
export function Efectivo({ r, movs, editar }: { r: Resumen; movs: Mov[]; editar: (e: Editar) => void }) {
  const lista = movs.filter((m) => m.tipo === 'retirada' || m.efectivo);
  const enBolsa = r.efectivo.retirado - r.efectivo.justificado;
  const p = r.efectivo.retirado > 0 ? r.efectivo.justificado / r.efectivo.retirado : 0;
  return (
    <>
      <section className="cash-hero">
        <Ring p={p} color={COLOR.efectivo} size={150}>
          <strong>{Math.round(p * 100)}%</strong>
          <small>justificado</small>
        </Ring>
        <div className="cash-nums">
          <p>
            <span>Retirado</span>
            <strong>{eur(r.efectivo.retirado, 2)}</strong>
          </p>
          <p>
            <span>Justificado</span>
            <strong>{eur(r.efectivo.justificado, 2)}</strong>
          </p>
          <p className="em">
            <span>En la bolsa</span>
            <strong>{eur(enBolsa, 2)}</strong>
          </p>
        </div>
      </section>
      <div className="row-btns">
        <button className="btn" onClick={() => editar({ mov: null, preset: { tipo: 'gasto', efectivo: true } })}>
          Justificar gasto
        </button>
        <button className="btn ghost" onClick={() => editar({ mov: null, preset: { tipo: 'retirada' } })}>
          Retirada
        </button>
      </div>
      <Lista movs={lista} editar={editar} vacio="Aún no has sacado efectivo este mes." />
    </>
  );
}

/* ───────────── Movimientos + importar Excel ───────────── */
export function Movimientos({ movs, datos, setDatos, editar }: { movs: Mov[]; datos: Datos; setDatos: SetDatos; editar: (e: Editar) => void }) {
  const [msg, setMsg] = useState('');
  const input = useRef<HTMLInputElement>(null);

  async function importar(file: File) {
    const cfg = datos.config;
    if (!cfg) return;
    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
      let filas: ReturnType<typeof filasDeHoja> | null = null;
      let error: unknown = null;
      for (const n of wb.SheetNames) {
        const ws = wb.Sheets[n];
        if (!ws) continue;
        try {
          filas = filasDeHoja(XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '' }));
          break;
        } catch (e) {
          error = e;
        }
      }
      if (!filas) throw error ?? new Error('El Excel no tiene hojas');
      const res = fusionar(datos.movs, filas.map((f) => clasificar(f, cfg)));
      setDatos((d) => ({ ...d, movs: res.movs }));
      setMsg(`✓ ${res.nuevos} nuevos · ${res.conciliados} conciliados con tus apuntes`);
    } catch (e) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'No se pudo leer el Excel'}`);
    }
  }

  return (
    <>
      <button className="btn wide" onClick={() => input.current?.click()}>
        Importar Excel del banco
      </button>
      <input
        ref={input}
        type="file"
        accept=".xls,.xlsx"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importar(f);
          e.target.value = '';
        }}
      />
      {msg && (
        <p className={`toast ${msg.startsWith('✗') ? 'bad' : ''}`} role="status">
          {msg}
        </p>
      )}
      <Lista movs={movs} editar={editar} vacio="Sin movimientos este mes. Importa el Excel o apunta un gasto con +." />
    </>
  );
}

function Lista({ movs, editar, vacio }: { movs: Mov[]; editar: (e: Editar) => void; vacio: string }) {
  if (!movs.length) return <p className="empty">{vacio}</p>;
  return (
    <ul className="movs">
      {movs.map((m, i) => {
        const color = m.tipo === 'retirada' ? COLOR.efectivo : m.bloque ? COLOR[m.bloque] : m.tipo === 'ingreso' && !m.ahorro ? COLOR.ocio : 'var(--muted)';
        const revisar = m.tipo === 'ingreso' && m.origen === 'banco' && m.ahorro === undefined;
        return (
          <li key={m.id} style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
            <button className={`mov ${m.tipo === 'ignorar' ? 'dim' : ''}`} onClick={() => editar({ mov: m })}>
              <span className="dot" style={{ background: color }} />
              <span className="mov-txt">
                <span className="mov-con">{m.concepto || (m.tipo === 'retirada' ? 'Retirada de efectivo' : 'Gasto')}</span>
                <span className="mov-meta">
                  {Number(m.fecha.slice(8))} · {etiqueta(m)}
                  {revisar && <em className="tag">¿ahorro?</em>}
                </span>
              </span>
              <strong className={m.importe > 0 ? 'pos' : ''}>{eur(m.importe, 2)}</strong>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const etiqueta = (m: Mov) =>
  m.tipo === 'retirada'
    ? 'Efectivo retirado'
    : m.tipo === 'ignorar'
      ? 'No cuenta'
      : m.tipo === 'ingreso'
        ? m.ahorro
          ? 'Ingreso · ahorro'
          : 'Ingreso · al ocio'
        : `${m.bloque ? NOMBRE[m.bloque] : ''}${m.efectivo ? ' · efectivo' : ''}`;

/* ───────────── Ajustes ───────────── */
export function Ajustes({ datos, setDatos, onListo }: { datos: Datos; setDatos: SetDatos; onListo: () => void }) {
  const c = datos.config;
  const [salario, setSalario] = useState(c ? String(c.salario) : '');
  const [pct, setPct] = useState<Record<Bloque, string>>({
    necesidades: String(c?.pct.necesidades ?? 50),
    ocio: String(c?.pct.ocio ?? 30),
    ahorro: String(c?.pct.ahorro ?? 20),
  });
  const [msg, setMsg] = useState('');
  const dic = useRef<HTMLInputElement>(null);
  const copia = useRef<HTMLInputElement>(null);

  const suma = BLOQUES.reduce((s, b) => s + (num(pct[b]) || 0), 0);
  const sal = num(salario);
  const valido = sal > 0 && Math.abs(suma - 100) < 0.01;

  const guardarCfg = () => {
    if (!valido) return;
    setDatos((d) => ({
      ...d,
      config: {
        salario: sal,
        pct: { necesidades: num(pct.necesidades), ocio: num(pct.ocio), ahorro: num(pct.ahorro) },
        ...(d.config && Object.keys(d.config.clasificacion).length ? { diccionario: d.config.diccionario, clasificacion: d.config.clasificacion } : sectoresIniciales()),
      },
    }));
    onListo();
  };

  async function cargarSectores(f: File) {
    try {
      const j = JSON.parse(await f.text()) as { DiccionarioSectores?: unknown; ClasificacionPorSector?: unknown };
      const d = j.DiccionarioSectores;
      const cl = j.ClasificacionPorSector;
      const okDic = d && typeof d === 'object' && Object.values(d).every((v) => Array.isArray(v) && v.every((x) => typeof x === 'string'));
      const okCl = cl && typeof cl === 'object' && Object.values(cl).every((v) => typeof v === 'string');
      if (!okDic || !okCl) throw new Error();
      setDatos((x) => ({
        ...x,
        config: { ...(x.config ?? { salario: 0, pct: { necesidades: 50, ocio: 30, ahorro: 20 } }), diccionario: d as Config['diccionario'], clasificacion: cl as Config['clasificacion'] },
      }));
      setMsg(`✓ Diccionario cargado: ${Object.keys(d).length} sectores`);
    } catch {
      setMsg('✗ No parece un sectores.json de ControlXusticieru');
    }
  }

  async function exportar() {
    const pass = prompt('Contraseña para cifrar la copia (apúntala: sin ella no se recupera)');
    if (!pass) return;
    const blob = new Blob([await cifrar(datos, pass)], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `aguila-${new Date().toISOString().slice(0, 10)}.aguila`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function restaurar(f: File) {
    const pass = prompt('Contraseña de la copia');
    if (!pass) return;
    try {
      const d = await descifrar(await f.text(), pass);
      if (!confirm(`Se sustituirán tus datos actuales por los de la copia (${d.movs.length} movimientos). ¿Seguir?`)) return;
      setDatos(() => d);
      setMsg('✓ Copia restaurada');
    } catch (e) {
      setMsg(`✗ ${e instanceof Error ? e.message : 'No se pudo restaurar'}`);
    }
  }

  return (
    <>
      <section className="card">
        <h2>Tus números</h2>
        <p className="muted small">Se guardan cifrados solo en este dispositivo. Nunca salen a internet.</p>
        <label className="field">
          <span>Salario neto mensual (€)</span>
          <input inputMode="decimal" value={salario} onChange={(e) => setSalario(e.target.value)} placeholder="0" />
        </label>
        <div className="pcts">
          {BLOQUES.map((b) => (
            <label key={b} className="field" style={{ ['--c' as string]: COLOR[b] }}>
              <span>{NOMBRE[b]} %</span>
              <input inputMode="decimal" value={pct[b]} onChange={(e) => setPct({ ...pct, [b]: e.target.value })} />
              {sal > 0 && <small>{eur((sal * (num(pct[b]) || 0)) / 100)}</small>}
            </label>
          ))}
        </div>
        <div className="split-bar" aria-hidden="true">
          {BLOQUES.map((b) => (
            <div key={b} style={{ flex: num(pct[b]) || 0, background: COLOR[b] }} />
          ))}
        </div>
        <p className={`small ${Math.abs(suma - 100) < 0.01 ? 'muted' : 'err'}`}>Suma: {suma}% {Math.abs(suma - 100) < 0.01 ? '✓' : '(debe ser 100%)'}</p>
        <button className="btn wide" disabled={!valido} onClick={guardarCfg}>
          Guardar
        </button>
      </section>

      <section className="card">
        <h2>Sectores</h2>
        {c ? (
          <Sectores cfg={c} setDatos={setDatos} />
        ) : (
          <p className="muted small">Guarda tus números y aparecerán las secciones de partida.</p>
        )}
        <button className="btn ghost wide" onClick={() => dic.current?.click()}>
          Cargar sectores.json
        </button>
        <input ref={dic} type="file" accept=".json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void cargarSectores(f); e.target.value = ''; }} />
      </section>

      <section className="card">
        <h2>Copia de seguridad</h2>
        <p className="muted small">Fichero cifrado con tu contraseña. Úsalo para pasar los datos a otro dispositivo o por si borras el navegador.</p>
        <div className="row-btns">
          <button className="btn ghost" onClick={() => void exportar()}>
            Exportar
          </button>
          <button className="btn ghost" onClick={() => copia.current?.click()}>
            Restaurar
          </button>
        </div>
        <input ref={copia} type="file" accept=".aguila" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void restaurar(f); e.target.value = ''; }} />
      </section>
      {msg && (
        <p className={`toast ${msg.startsWith('✗') ? 'bad' : ''}`} role="status">
          {msg}
        </p>
      )}
    </>
  );
}

const COLOR_CLA: Record<string, string> = {
  Necesidades: COLOR.necesidades,
  Ocio: COLOR.ocio,
  Ahorro: COLOR.ahorro,
  Efectivo: COLOR.efectivo,
  'No contar': 'var(--input)',
};

/** Gestor de sectores como el de ControlXusticieru: crear, clasificar y enseñarle palabras clave. */
function Sectores({ cfg, setDatos }: { cfg: Config; setDatos: SetDatos }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState('');
  const [cla, setCla] = useState<string>('Necesidades');
  const [palabra, setPalabra] = useState('');
  const cambiar = (f: (c: Config) => Config) => setDatos((d) => (d.config ? { ...d, config: f(d.config) } : d));
  const nombres = Object.keys(cfg.clasificacion).sort((a, b) => a.localeCompare(b, 'es'));
  const existe = nombres.some((n) => n.toLowerCase() === nuevo.trim().toLowerCase());

  const crear = () => {
    const n = nuevo.trim();
    if (!n || existe) return;
    cambiar((c) => ({ ...c, clasificacion: { ...c.clasificacion, [n]: cla }, diccionario: { ...c.diccionario, [n]: [] } }));
    setNuevo('');
    setAbierto(n);
  };
  const borrar = (n: string) => {
    if (!confirm(`¿Borrar el sector ${n}? Los movimientos ya importados no cambian.`)) return;
    cambiar((c) => ({
      ...c,
      clasificacion: Object.fromEntries(Object.entries(c.clasificacion).filter(([k]) => k !== n)),
      diccionario: Object.fromEntries(Object.entries(c.diccionario).filter(([k]) => k !== n)),
    }));
  };

  return (
    <>
      {nombres.length === 0 && (
        <button className="btn ghost wide" onClick={() => cambiar((c) => ({ ...c, ...sectoresIniciales() }))}>
          Cargar secciones de partida
        </button>
      )}
      <ul className="sectores">
        {nombres.map((n) => {
          const claves = cfg.diccionario[n] ?? [];
          const open = abierto === n;
          return (
            <li key={n} className={open ? 'open' : ''}>
              <button className="sector-row" aria-expanded={open} onClick={() => setAbierto(open ? null : n)}>
                <span className="dot" style={{ background: COLOR_CLA[cfg.clasificacion[n] ?? ''] ?? 'var(--input)' }} />
                <span className="sector-name">{n}</span>
                <span className="sector-meta">
                  {cfg.clasificacion[n]} · {claves.length}
                </span>
              </button>
              {open && (
                <div className="sector-body">
                  <label className="field">
                    <span>Cuenta como</span>
                    <select value={cfg.clasificacion[n]} onChange={(e) => cambiar((c) => ({ ...c, clasificacion: { ...c.clasificacion, [n]: e.target.value } }))}>
                      {CLASIFICACIONES.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <div className="chips">
                    {claves.map((k) => (
                      <button
                        key={k}
                        className="chip kw"
                        aria-label={`Quitar ${k}`}
                        onClick={() => cambiar((c) => ({ ...c, diccionario: { ...c.diccionario, [n]: (c.diccionario[n] ?? []).filter((x) => x !== k) } }))}
                      >
                        {k} ×
                      </button>
                    ))}
                    {!claves.length && <span className="muted small">Sin palabras: se aprenden al poner este sector a un movimiento del banco.</span>}
                  </div>
                  <form
                    className="add-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      cambiar((c) => aprender(c, n, palabra));
                      setPalabra('');
                    }}
                  >
                    <input aria-label={`Nueva palabra para ${n}`} value={palabra} onChange={(e) => setPalabra(e.target.value)} placeholder="Nueva palabra (p. ej. MERCADONA)" maxLength={60} />
                    <button className="btn" disabled={!palabra.trim()}>
                      Añadir
                    </button>
                  </form>
                  <button className="btn ghost danger" onClick={() => borrar(n)}>
                    Borrar sector
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          crear();
        }}
      >
        <input aria-label="Nombre del nuevo sector" value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="Nuevo sector" maxLength={40} />
        <select aria-label="Cuenta como" value={cla} onChange={(e) => setCla(e.target.value)}>
          {CLASIFICACIONES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button className="btn" disabled={!nuevo.trim() || existe}>
          Crear
        </button>
      </form>
    </>
  );
}
