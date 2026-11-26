import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages no permite cabeceras: la CSP va en un <meta>, solo en la build (en dev rompería el HMR de Vite).
// 'unsafe-inline' en estilos solo por los atributos style de React; ningún script inline ni externo.
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
const csp = (): Plugin => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: (html) => html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
});

// Rutas relativas: funciona en GitHub Pages (/AguilaXusticiera/) y en local
export default defineConfig({ base: './', plugins: [react(), csp()] });
