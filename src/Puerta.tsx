import { useEffect, useRef, useState } from 'react';
import { abrirBoveda, borrarTodo, crearBoveda, hayBoveda, type Sesion } from './storage';

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
type Fase = 'llega' | 'espera' | 'error' | 'sale';

/**
 * Entrada con contraseña: el águila llega, se posa sobre el campo y, si la contraseña abre la bóveda, se va volando.
 * La contraseña solo vive en memoria mientras se deriva la clave; nunca se guarda.
 */
export function Puerta({ onAbierto }: { onAbierto: (s: Sesion) => void }) {
  const [crear, setCrear] = useState(() => !hayBoveda());
  const [fase, setFase] = useState<Fase>(quieto() ? 'espera' : 'llega');
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [msg, setMsg] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const fallos = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (fase === 'llega') {
      const t = setTimeout(() => setFase('espera'), 1500);
      return () => clearTimeout(t);
    }
    if (fase === 'espera') input.current?.focus();
  }, [fase]);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (ocupado || fase === 'sale') return;
    if (crear) {
      if (pass.length < 8) return setMsg('Mínimo 8 caracteres.');
      if (pass !== pass2) return setMsg('Las dos contraseñas no coinciden.');
    }
    setOcupado(true);
    setMsg('');
    try {
      const s = crear ? await crearBoveda(pass, { config: null, movs: [] }) : await abrirBoveda(pass);
      fallos.current = 0;
      setPass('');
      setPass2('');
      setFase('sale');
      setTimeout(() => onAbierto(s), quieto() ? 0 : 1300);
    } catch {
      fallos.current++;
      setFase('error');
      setMsg('Contraseña incorrecta.');
      setPass('');
      // Cada fallo añade espera para frenar a quien pruebe contraseñas a mano
      await new Promise((r) => setTimeout(r, Math.min(30, fallos.current) * 400));
      setFase('espera');
      setOcupado(false);
      return;
    }
  }

  function olvidada() {
    if (!confirm('Sin la contraseña tus datos no se pueden recuperar. ¿Borrar TODO y empezar de cero?')) return;
    if (!confirm('Última confirmación: se borrarán todos los datos de este dispositivo.')) return;
    borrarTodo();
    setCrear(true);
    setMsg('Datos borrados. Crea una contraseña nueva.');
  }

  return (
    <div className={`puerta f-${fase}`}>
      <div className="streaks" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <i key={i} style={{ top: `${(i * 37) % 100}%`, animationDelay: `${(i % 5) * 0.09}s`, ['--w' as string]: `${30 + ((i * 53) % 50)}vw` }} />
        ))}
      </div>

      <div className="puerta-centro">
        <h1 className="puerta-title">
          <span>ÁGUILA</span>
          <span>XUSTICIERA</span>
        </h1>
        <form className="puerta-form" onSubmit={(e) => void enviar(e)}>
          <svg className="eagle" viewBox="0 0 200 200" aria-hidden="true">
            <defs>
              <linearGradient id="eg" x1="0" x2="1">
                <stop offset="0" stopColor="#84d2e2" />
                <stop offset=".55" stopColor="#ffffff" />
                <stop offset="1" stopColor="#e670ab" />
              </linearGradient>
            </defs>
            <g fill="url(#eg)">
              <path className="wing up" d="M84 97 C88 70 98 42 112 8 L115 30 L124 13 L124 36 L135 22 L130 47 L142 40 C133 66 127 84 126 96 Z" />
              <path className="wing down" d="M84 103 C88 130 98 158 112 192 L115 170 L124 187 L124 164 L135 178 L130 153 L142 160 C133 134 127 116 126 104 Z" />
              <path d="M58 100 C80 90 128 91 150 96 L168 100 L150 104 C128 109 80 110 58 100 Z M62 100 L34 86 L28 100 L34 114 Z" />
              <circle cx="153" cy="98.5" r="1.6" fill="#12242e" />
            </g>
          </svg>
          <p className="puerta-txt">{crear ? 'Crea tu contraseña. Cifra tus datos en este dispositivo y no se puede recuperar: apúntala.' : 'Contraseña de administrador'}</p>
          <label className="sr" htmlFor="pass">
            Contraseña
          </label>
          <input
            id="pass"
            ref={input}
            type="password"
            autoComplete={crear ? 'new-password' : 'current-password'}
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="••••••••"
            disabled={fase === 'llega' || fase === 'sale'}
          />
          {crear && (
            <>
              <label className="sr" htmlFor="pass2">
                Repite la contraseña
              </label>
              <input id="pass2" type="password" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value)} placeholder="Repítela" disabled={fase === 'sale'} />
            </>
          )}
          <button className="btn wide" disabled={ocupado || !pass || fase === 'llega'}>
            {ocupado && fase !== 'error' ? 'Abriendo…' : crear ? 'Crear y entrar' : 'Entrar'}
          </button>
          <p className="puerta-msg" role="alert">
            {msg}
          </p>
          {!crear && (
            <button type="button" className="puerta-link" onClick={olvidada}>
              ¿Olvidaste la contraseña?
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
