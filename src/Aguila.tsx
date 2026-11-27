/**
 * Águila de la puerta: de perfil cuando vuela (llega y despega) y de frente, sobre sus dos patas, posada encima del campo.
 * Degradado cian-blanco-rosa con plumas marcadas; pico y garras dorados. La animación va en styles.css (.aguila).
 */
export type EstadoAguila = 'llega' | 'posada' | 'niega' | 'despega';

const PLUMA = '#4a6878';
const ORO = '#f2b84b';
const OJO = '#12242e';

export function Aguila({ estado }: { estado: EstadoAguila }) {
  return (
    <div className={`aguila a-${estado}`} aria-hidden="true">
      {/* De perfil, mirando a la derecha: alas anchas en planeo con las primarias abiertas en dedos */}
      <svg className="ag-lado" viewBox="0 0 240 130">
        <defs>
          <linearGradient id="ag-g1" x1="0" x2="1">
            <stop offset="0" stopColor="#84d2e2" />
            <stop offset=".55" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e670ab" />
          </linearGradient>
        </defs>
        <path className="ag-fill" d="M64 92 L28 84 L23 92 L28 99 L23 106 L66 100 Z" />
        <path className="ag-fill" d="M60 94 C80 80 130 74 166 76 C174 67 188 63 200 66 C209 69 214 74 216 79 L205 86 C200 94 188 98 172 98 C140 108 96 108 60 94 Z" />
        <path d="M193 69 L205 72" stroke={PLUMA} strokeWidth="2" strokeLinecap="round" />
        <circle cx="200" cy="74" r="2.1" fill={OJO} />
        <path fill={ORO} d="M207 72 C217 70 226 75 228 84 C228 89 225 91 222 88 C221 85 218 83 213 83 L206 84 Z" />
        <path d="M118 100 C120 107 127 109 132 106 M126 101 C128 107 134 108 138 105" fill="none" stroke={ORO} strokeWidth="2.2" strokeLinecap="round" />
        <g className="ag-ala">
          <path
            className="ag-fill"
            d="M150 82 C148 60 138 40 118 24 C108 16 92 10 72 6 L44 6 L68 13 L38 17 L66 23 L37 28 L67 33 L41 40 L70 43 L50 51 L78 52 Q86 59 92 56 Q99 64 106 62 Q113 70 120 68 Q127 78 134 76 L140 88 Z"
          />
          <g fill="none" stroke={PLUMA} strokeWidth="1.4" strokeLinecap="round">
            <path d="M144 66 C130 52 116 42 96 34" />
            <path d="M136 74 C122 62 108 52 88 46" />
            <path d="M68 13 L90 20 M66 23 L90 28 M67 33 L90 37 M70 43 L92 45" />
            <path d="M92 56 L100 48 M106 62 L112 54 M120 68 L124 60" />
          </g>
        </g>
      </svg>

      {/* De frente, posada: cabeza plana con ceño, hombros altos, alas plegadas y patas emplumadas */}
      <svg className="ag-frente" viewBox="0 0 120 150">
        <defs>
          <linearGradient id="ag-g2" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset=".45" stopColor="#84d2e2" />
            <stop offset="1" stopColor="#e670ab" />
          </linearGradient>
        </defs>
        <path className="ag-fill" d="M52 124 L54 148 L60 143 L66 148 L68 124 Z" />
        <path className="ag-fill" d="M30 44 C22 50 20 70 24 96 C26 112 30 124 36 136 L46 128 C42 108 42 80 46 58 C44 50 38 46 30 44 Z" />
        <path className="ag-fill" d="M90 44 C98 50 100 70 96 96 C94 112 90 124 84 136 L74 128 C78 108 78 80 74 58 C76 50 82 46 90 44 Z" />
        <path className="ag-fill" d="M60 40 C76 42 84 54 84 76 C84 100 76 118 60 124 C44 118 36 100 36 76 C36 54 44 42 60 40 Z" />
        <path className="ag-fill" d="M48 114 C45 124 45 132 47 137 L57 137 L57 118 Z M72 114 C75 124 75 132 73 137 L63 137 L63 118 Z" />
        <g fill="none" stroke={PLUMA} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 64 l5 4 l5 -4 l5 4 l5 -4 M47 78 l6 5 l7 -5 l7 5 l6 -5 M50 92 l5 4 l5 -4 l5 4 l5 -4 M54 105 l6 4 l6 -4" />
          <path d="M28 70 C27 90 29 108 33 122 M92 70 C93 90 91 108 87 122 M33 60 C31 64 30 68 30 72 M87 60 C89 64 90 68 90 72" />
        </g>
        <path d="M45 137 c0 4 1.5 6 4 6 M51 137 c0 4 1.5 6 4 6 M65 137 c0 4 1.5 6 4 6 M71 137 c0 4 1.5 6 4 6" fill="none" stroke={ORO} strokeWidth="2.6" strokeLinecap="round" />
        <g className="ag-cabeza">
          <path className="ag-fill" d="M60 8 C70 8 78 13 80 21 C81 29 77 37 70 42 L50 42 C43 37 39 29 40 21 C42 13 50 8 60 8 Z" />
          <path fill={OJO} d="M45 23 L55 26 L50 29 Z M75 23 L65 26 L70 29 Z" />
          <path d="M43 20 L56 24 M77 20 L64 24" stroke={PLUMA} strokeWidth="2.2" strokeLinecap="round" />
          <path fill={ORO} d="M54 28 L66 28 C68 34 66 42 60 49 C59 44 56 40 54 35 Z" />
        </g>
      </svg>
    </div>
  );
}
