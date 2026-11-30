import { continueRender, delayRender, staticFile } from 'remotion';

// Tokens de .claude/skills/ui-design-system (apps/web/src/styles/tokens.css).
export const t = {
  bg: '#080d13',
  panel: '#10161d',
  panelHeader: '#0e243e',
  input: '#0b1118',
  kpi: '#181f27',
  border: '#1f2a36',
  text: '#e6edf5',
  textDim: '#8a98a8',
  accent: '#00ccff',
  accentStrong: '#1b6fe0',
  ok: '#22c55e',
  warn: '#f5b041',
  bad: '#ef4444',
  sans: "'Inter', system-ui, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, monospace",
};

/** Número com vírgula decimal (pt-BR). */
export const br = (v: number, digits = 1) => v.toFixed(digits).replace('.', ',');

const fonts = [
  ['Inter', 'fonts/inter-latin-wght-normal.woff2'],
  ['JetBrains Mono', 'fonts/jetbrains-mono-latin-wght-normal.woff2'],
] as const;
const handle = delayRender('Carregando fontes');
Promise.all(
  fonts.map(([family, file]) => {
    const face = new FontFace(family, `url(${staticFile(file)}) format('woff2')`, { weight: '100 900' });
    document.fonts.add(face);
    return face.load();
  }),
).then(() => continueRender(handle));
