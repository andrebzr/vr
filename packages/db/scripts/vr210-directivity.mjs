/* global URL, console */
// Builds the compact VR210FULL vertical directivity (1°, 241 bands, level only) from the GLL
// export. Run from the repo root: node packages/db/scripts/vr210-directivity.mjs
// Phase is left out on purpose (docs/DECISIONS.md, 29/11/2026): its decoding is unverified.
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('../fixtures/VR210FULL/source/ease-v2/', import.meta.url);
const rows = readFileSync(new URL('polar-1deg-fase.csv', dir), 'utf8').trim().split(/\r?\n/).slice(1);
const byFreq = new Map();
for (const row of rows) {
  const [plane, f, a, level] = row.split(',');
  if (plane !== 'V') continue;
  if (!byFreq.has(+f)) byFreq.set(+f, new Map());
  byFreq.get(+f).set(+a, +level);
}
const freqHz = [...byFreq.keys()].sort((a, b) => a - b);
const angleDeg = [...byFreq.get(freqHz[0]).keys()].sort((a, b) => a - b);
const out = {
  plane: 'vertical',
  symmetric: true,
  source: 'VR210FULL_v2.gll (gll-tools): meridiano 90° (vertical), 1°, nível relativo ao eixo; fase não usada',
  freqHz,
  angleDeg,
  levelDb: freqHz.map((f) => angleDeg.map((a) => byFreq.get(f).get(a))),
};
writeFileSync(new URL('../../vr210-directivity-v.json', dir), JSON.stringify(out));
console.log(freqHz.length, 'freqs ×', angleDeg.length, 'angles');
