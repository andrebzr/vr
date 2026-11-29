import { bench } from 'vitest';
import { predictBands } from '../src/acoustics';
import { generic } from './fixtures/generic';
import type { ArrayConfig, Venue } from '../src/types';

const config: ArrayConfig = {
  modelId: generic.id,
  boxCount: 16,
  positionX: 0,
  trimHeightM: 10,
  bumperTiltDeg: 1,
  splayDeg: Array(15).fill(2),
};
const venue: Venue = {
  name: 'Benchmark',
  temperatureC: 20,
  humidityPct: 50,
  stageFrontX: 0,
  listenerHeightM: 1.2,
  audience: [{ startX: 10, endX: 60, startY: 0, endY: 0 }],
};
const points = Array.from({ length: 400 }, (_, i) => ({
  x: 10 + (50 * i) / 399,
  y: 1.2,
}));
const frequencies = Array.from({ length: 31 }, (_, i) => 100 * 160 ** (i / 30));
bench(
  '16 caixas × 8 subfontes × 400 pontos × 31 bandas × 5 frequências',
  () => {
    predictBands(generic, config, venue, frequencies, points, 8);
  },
  { iterations: 1, warmupIterations: 1, time: 1, warmupTime: 1 },
);
