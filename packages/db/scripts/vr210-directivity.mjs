/* global URL, console */
// Builds the compact VR210FULL vertical directivity (1°, 241 bands, level + total phase) from the
// GLL export. Run from the repo root: node packages/db/scripts/vr210-directivity.mjs
// phaseDeg in the CSV is the total phase (residual − 2π·f·delay); the JSON keeps the residual
// (wrapped) and the per-angle delay, so the engine applies 2π·f·τ exactly at any frequency.
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('../fixtures/VR210FULL/source/ease-v2/', import.meta.url);
const rows = readFileSync(new URL('polar-1deg-fase.csv', dir), 'utf8').trim().split(/\r?\n/).slice(1);
const byFreq = new Map();
const delays = new Map();
for (const row of rows) {
  const [plane, f, a, level, phase, delay] = row.split(',');
  if (plane === 'V') delays.set(+a, +delay);
  if (plane !== 'V') continue;
  if (!byFreq.has(+f)) byFreq.set(+f, new Map());
  const residual = +phase + 360 * +f * +delay * 1e-6;
  byFreq.get(+f).set(+a, [+level, ((((residual + 180) % 360) + 360) % 360) - 180]);
}
const freqHz = [...byFreq.keys()].sort((a, b) => a - b);
const angleDeg = [...byFreq.get(freqHz[0]).keys()].sort((a, b) => a - b);
const out = {
  plane: 'vertical',
  symmetric: true,
  source: 'VR210FULL_v2.gll (gll-tools): meridiano 90° (vertical), 1°, nível e fase total (com atraso) relativos ao eixo',
  freqHz,
  angleDeg,
  levelDb: freqHz.map((f) => angleDeg.map((a) => byFreq.get(f).get(a)[0])),
  phaseDeg: freqHz.map((f) => angleDeg.map((a) => byFreq.get(f).get(a)[1])),
  delayUs: angleDeg.map((a) => delays.get(a)),
};
writeFileSync(new URL('../../vr210-directivity-v.json', dir), JSON.stringify(out));
console.log(freqHz.length, 'freqs ×', angleDeg.length, 'angles');
