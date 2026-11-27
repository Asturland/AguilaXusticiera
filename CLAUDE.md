# AguilaXusticiera

PWA (móvil primero) que asesora el presupuesto del mes en curso: Necesidades / Ocio / Ahorro, ocio repartido por findes y bolsa de efectivo. Complemento "en directo" de ControlXusticieru (`C:\Trabajos\CONTROL_XUSTICIERU\ControlXusticieru`, que analiza a mes vencido).

## Stack y comandos
Vite + React 19 + TypeScript (estricto), sin librerías de UI. `xlsx` (SheetJS, desde su CDN) solo para leer extractos.
- `npm run dev` · `npm test` (vitest) · `npm run lint` (oxlint) · `npm run build` (tsc + vite)
- npm con `.npmrc` (`save-exact`, `ignore-scripts`); pnpm no está instalado en esta máquina.
- Despliegue: `.github/workflows/deploy.yml` publica `dist/` en GitHub Pages al hacer push a `main`.

## Estructura
- `src/core/` lógica pura con tests: `budget.ts` (resumen del mes, findes, arrastre), `excel.ts` (lectura Unicaja/ING, saneado de IBAN y números largos, clasificación por sector, fusión sin duplicados), `sectores.ts` (secciones de partida sin palabras, aprender), `backup.ts` (PBKDF2 + AES-GCM: bóveda y copia `.aguila`).
- `src/storage.ts` único acceso a datos: bóveda cifrada en localStorage (`aguila.boveda`, PBKDF2 600k). En la v2 (multiusuario con login) se sustituye este módulo.
- `src/App.tsx` puerta + navegación + bloqueo a los 5 min en segundo plano · `src/Puerta.tsx` contraseña · `src/Aguila.tsx` águila SVG en degradado (perfil: llega desde fuera con aire y nubes, aleteo cada vez más suave, y despega; frente: posada sobre el campo y niega; animada en `.aguila` de styles.css) · `src/views.tsx` pantallas y gestor de sectores · `src/Hoja.tsx` alta/edición y aprendizaje de sector · `src/ui.tsx` anillos, colores.

## Reglas de negocio
- Mes natural; todo se reinicia el día 1. Presupuestos = salario × % de cada bloque.
- Ocio: se reparte a partes iguales entre los findes (vie–dom) que quedan; lo de lunes a jueves cuenta para el finde de esa semana.
- Exceso de Necesidades se resta del Ocio; el Ahorro se protege.
- Ingreso intermedio: si es ahorro no cuenta; si no, suma al Ocio. Nómina (sector "Nómina") se ignora.
- Efectivo: retiradas (sector "Efectivo") → bolsa; lo no justificado cuenta como Ocio.
- Diseño: tema del usuario (tokens shadcn en `styles.css`, pastel con sombras duras, claro/oscuro con `data-theme` en `<html>` (script en `index.html` antes de pintar: elección guardada en `aguila.tema` o la del sistema); primario y gris oscurecidos para contraste AA). Bloques: Necesidades cian, Ocio rosa, Ahorro menta, Efectivo crema. Fuentes autoalojadas (@fontsource): Poppins, Lora itálica en cifras, Fira Code en importes.

## Privacidad (repo público)
Ningún dato personal en el repo: salario, %, movimientos y diccionario viven solo en el dispositivo, cifrados con la contraseña del usuario (no se guarda; sin ella no hay recuperación). Del Excel solo quedan fecha, importe, concepto saneado y sector; el fichero y el saldo se descartan (el id es un hash). `.gitignore` bloquea `sectores.json`, `*.xls(x)` y `*.aguila`. Los tests usan números inventados.
