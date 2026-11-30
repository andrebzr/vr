// Copia logo, prints e fontes do repositório para public/ (gerado, fora do git).
import process from 'node:process';
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const out = join(root, 'docs/video/public');
mkdirSync(join(out, 'shots'), { recursive: true });
mkdirSync(join(out, 'fonts'), { recursive: true });
cpSync(join(root, 'apps/web/public/logo-vr-audio.png'), join(out, 'logo-vr-audio.png'));
for (const f of [
  'etapa-1-1920x1080.png',
  'etapa-4a-array-1920x1080.png',
  'validacao-tela-1920x1080.png',
  'etapa-4b-relatorio-1366x768.png',
])
  cpSync(join(root, 'docs/screenshots', f), join(out, 'shots', f));
const require = createRequire(join(root, 'apps/web/package.json'));
for (const [pkg, file] of [
  ['@fontsource-variable/inter', 'inter-latin-wght-normal.woff2'],
  ['@fontsource-variable/jetbrains-mono', 'jetbrains-mono-latin-wght-normal.woff2'],
])
  cpSync(join(dirname(require.resolve(pkg + '/package.json')), 'files', file), join(out, 'fonts', file));
process.stdout.write('assets ok → ' + out + '\n');
