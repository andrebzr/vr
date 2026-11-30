/**
 * Gera docs/video/src/data.json com o motor real (packages/core): mapa lateral de SPL,
 * SPL × distância e métricas antes/depois do auto-splay, para o vídeo de apresentação.
 * Array = demonstração padrão do app (apps/web/src/projectStore.ts), modelo GENERIC-LA12;
 * plateia com piso de 6 a 35 m e arquibancada de 35 a 60 m (0 → 6 m de altura).
 * Rodar na raiz: node node_modules/.pnpm/vite-node@<versão>/node_modules/vite-node/vite-node.mjs docs/video/scripts/gen-data.ts
 */
import { writeFileSync } from 'node:fs';
import { defaultCalculation, ENGINE_VERSION, predict } from '../../../packages/core/src/acoustics';
import { geometry, listeners } from '../../../packages/core/src/geometry';
import { optimize } from '../../../packages/core/src/optimizer';
import type { ArrayConfig, Venue } from '../../../packages/core/src/types';
import { generic } from '../../../packages/core/test/fixtures/generic';
import { summarizeAudience } from '../../../apps/web/src/predictionSummary';

const FREQ = 1000;
const model = generic;
const venue: Venue = {
  name: 'Piso + arquibancada',
  temperatureC: 20,
  humidityPct: 50,
  listenerHeightM: 1.2,
  stageFrontX: 0,
  audience: [
    { startX: 6, endX: 35, startY: 0, endY: 0 },
    { startX: 35, endX: 60, startY: 0, endY: 6 },
  ],
};
const initial: ArrayConfig = {
  modelId: model.id,
  boxCount: 12,
  trimHeightM: 9,
  positionX: 0,
  bumperTiltDeg: 4,
  splayDeg: Array(11).fill(2),
  mounting: 'flown',
};
const calc = { ...defaultCalculation };

// Mesma grade do mapa lateral do app (apps/web/src/worker.ts), em resolução maior para vídeo.
const left = -1, right = 62, top = 16, columns = 252, rows = 64;
function field(config: ArrayConfig) {
  const points = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++)
      points.push({ x: left + ((c + 0.5) * (right - left)) / columns, y: top * (1 - (r + 0.5) / rows) });
  const values = predict(model, config, venue, FREQ, points, undefined, calc);
  return Array.from(values, (v) => Math.round(v * 10) / 10);
}
function scenario(config: ArrayConfig) {
  const audience = listeners(venue, 0.5);
  const levels = predict(model, config, venue, FREQ, audience, undefined, calc);
  const s = summarizeAudience(levels, audience);
  const rig = geometry(model, config);
  return {
    config,
    boxes: rig.boxes.map((b) => [b.top, b.rearTop, b.rearBottom, b.bottom].map((p) => [p.x, p.y])),
    field: field(config),
    curve: audience.map((p, i) => [Math.round(p.x * 100) / 100, Math.round(levels[i] * 10) / 10]),
    summary: s,
  };
}

const progress: number[] = [];
const t0 = performance.now();
const result = optimize(model, initial, venue, {
  coherent: true,
  slope: 0,
  optimizeTilt: true,
  calc,
  progress: (p) => progress.push(p),
});
const optimizeMs = performance.now() - t0;

const data = {
  engineVersion: ENGINE_VERSION,
  model: `${model.manufacturer} ${model.model}`,
  frequencyHz: FREQ,
  venue,
  grid: { left, right, top, columns, rows },
  before: scenario(initial),
  after: scenario(result.config),
  optimizer: {
    evaluations: result.evaluations,
    progress,
    optimizeMs: Math.round(optimizeMs),
    warnings: result.warnings,
    beforeScore: result.before,
    afterScore: result.after,
  },
};
writeFileSync(new URL('../src/data.json', import.meta.url), JSON.stringify(data));
console.log(JSON.stringify({ ...data, before: { ...data.before, field: 0, curve: 0, boxes: 0 }, after: { ...data.after, field: 0, curve: 0, boxes: 0 } }, null, 1));
