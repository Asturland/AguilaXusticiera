import { useEffect, useState } from 'react';
import { iso, resumen } from './core/budget';
import { limpiar, segunSector } from './core/excel';
import { aprender } from './core/sectores';
import type { Datos, Mov } from './core/types';
import { Puerta } from './Puerta';
import { guardar, type Sesion } from './storage';
import { Ajustes, Efectivo, Movimientos, Ocio, Panel } from './views';
import { Hoja, type Aprender } from './Hoja';

export type Vista = 'panel' | 'ocio' | 'efectivo' | 'movs' | 'ajustes';
export type Editar = { mov: Mov | null; preset?: Partial<Mov> };

const NAV: [Vista, string, string][] = [
  ['panel', 'Panel', 'M3 12 12 4l9 8v8h-6v-5H9v5H3z'],
  ['ocio', 'Ocio', 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z'],
  ['efectivo', 'Efectivo', 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'],
  ['movs', 'Lista', 'M4 6h16M4 12h16M4 18h10'],
];

const BLOQUEO_MS = 5 * 60_000;

export function App() {
  const [sesion, setSesion] = useState<Sesion | null>(null);

  // Tras 5 minutos en segundo plano se recarga: la clave desaparece de memoria y vuelve a pedirse la contraseña
  useEffect(() => {
    let oculto = 0;
    const f = () => {
      if (document.hidden) oculto = Date.now();
      else if (oculto && Date.now() - oculto > BLOQUEO_MS) location.reload();
    };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  return sesion ? <Abierta sesion={sesion} /> : <Puerta onAbierto={setSesion} />;
}

function Abierta({ sesion }: { sesion: Sesion }) {
  const [datos, setDatos] = useState<Datos>(sesion.datos);
  const [vista, setVista] = useState<Vista>(() => (sesion.datos.config ? 'panel' : 'ajustes'));
  const [editar, setEditar] = useState<Editar | null>(null);
  const [hoy] = useState(() => new Date());
  // El tema inicial lo pone index.html antes de pintar (sin parpadeo); aquí solo se alterna y se recuerda.
  const [tema, setTema] = useState(() => document.documentElement.dataset['theme'] ?? 'light');
  const cambiarTema = () => {
    const t = tema === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset['theme'] = t;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#12242e' : '#f6e6ee');
    localStorage.setItem('aguila.tema', t);
    setTema(t);
  };

  useEffect(() => {
    void guardar({ key: sesion.key, datos });
  }, [datos, sesion.key]);

  const r = datos.config ? resumen(datos.movs, datos.config, hoy) : null;
  const mes = iso(hoy).slice(0, 7);
  const movsMes = datos.movs.filter((m) => m.fecha.startsWith(mes)).sort((a, b) => b.fecha.localeCompare(a.fecha));

  const guardarMov = (m: Mov, ap?: Aprender) =>
    setDatos((d) => {
      let movs = d.movs.some((x) => x.id === m.id) ? d.movs.map((x) => (x.id === m.id ? m : x)) : [...d.movs, m];
      if (!ap || !d.config) return { ...d, movs };
      const config = aprender(d.config, ap.sector, ap.palabra);
      const clave = limpiar(ap.palabra);
      // Lo aprendido se aplica también a los movimientos del banco que ya tienen ese concepto
      movs = movs.map((x) => {
        if (x.origen !== 'banco' || x.id === m.id || !limpiar(x.concepto).includes(clave)) return x;
        const { bloque: _b, ...resto } = x;
        const n: Mov = { ...resto, ...segunSector(ap.sector, x.importe, config), sector: ap.sector };
        return n;
      });
      return { config, movs };
    });
  const borrarMov = (id: string) => setDatos((d) => ({ ...d, movs: d.movs.filter((x) => x.id !== id) }));

  return (
    <div className="app">
      <header className="top">
        <div>
          <p className="eyebrow">{hoy.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}</p>
          <h1 className="brand">Águila Xusticiera</h1>
        </div>
        <div className="top-btns">
          <button className="icon-btn" onClick={cambiarTema} aria-label={tema === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d={
                  tema === 'dark'
                    ? 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'
                    : 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'
                }
              />
            </svg>
          </button>
          <button className={`icon-btn ${vista === 'ajustes' ? 'on' : ''}`} onClick={() => setVista('ajustes')} aria-label="Ajustes">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6h9m4 0h3M15 4v4M4 12h3m4 0h9M9 10v4M4 18h11m4 0h1M17 16v4" />
            </svg>
          </button>
        </div>
      </header>

      <main key={vista} className="view">
        {vista === 'ajustes' || !r ? (
          <Ajustes datos={datos} setDatos={setDatos} onListo={() => setVista('panel')} />
        ) : vista === 'panel' ? (
          <Panel r={r} movs={movsMes} ir={setVista} />
        ) : vista === 'ocio' ? (
          <Ocio r={r} hoy={hoy} />
        ) : vista === 'efectivo' ? (
          <Efectivo r={r} movs={movsMes} editar={setEditar} />
        ) : (
          <Movimientos movs={movsMes} datos={datos} setDatos={setDatos} editar={setEditar} />
        )}
      </main>

      {r && (
        <nav className="tabbar" aria-label="Secciones">
          {NAV.slice(0, 2).map(([v, t, d]) => (
            <Tab key={v} v={v} t={t} d={d} on={vista === v} ir={setVista} />
          ))}
          <button className="fab" onClick={() => setEditar({ mov: null })} aria-label="Apuntar gasto">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          {NAV.slice(2).map(([v, t, d]) => (
            <Tab key={v} v={v} t={t} d={d} on={vista === v} ir={setVista} />
          ))}
        </nav>
      )}

      {editar && (
        <Hoja
          inicial={editar}
          hoy={iso(hoy)}
          cfg={datos.config}
          onGuardar={(m, ap) => {
            guardarMov(m, ap);
            setEditar(null);
          }}
          onBorrar={(id) => {
            borrarMov(id);
            setEditar(null);
          }}
          onCerrar={() => setEditar(null)}
        />
      )}
    </div>
  );
}

function Tab({ v, t, d, on, ir }: { v: Vista; t: string; d: string; on: boolean; ir: (v: Vista) => void }) {
  return (
    <button className={`tab ${on ? 'on' : ''}`} onClick={() => ir(v)} aria-current={on ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={d} />
      </svg>
      <span>{t}</span>
    </button>
  );
}
