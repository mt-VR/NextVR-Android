// Gera `vice-game/app.bundle.js` (IIFE offline com three.js incluso) para suporte file://.

import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const entry = fileURLToPath(new URL('../src/main.js', import.meta.url));
const outfile = fileURLToPath(new URL('../app.bundle.js', import.meta.url));

await build({
  entryPoints: [entry],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  legalComments: 'eof',
  logLevel: 'info',
  outfile
});

console.log(`Bundle de VICE VI Mobile gerado em ${outfile}`);
