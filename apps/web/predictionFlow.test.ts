import { expect, it, vi } from 'vitest';
import { minimumTrimHeight } from '@lap/core/geometry';
import { guardTrim } from './src/arrayGuard';
import { useProject } from './src/projectStore';
import { coverage } from './src/worker';
import { summarizeAudience } from './src/predictionSummary';

vi.mock('comlink', () => ({
  expose: vi.fn(),
  transfer: <T>(value: T) => value,
}));

it('aumenta o SPL ao passar de uma para duas caixas em 100 Hz e trava o bumper baixo', () => {
  const project = useProject.getState().project;
  const single = {
    ...project,
    array: { ...project.array, boxCount: 1, splayDeg: [] },
  };
  const pair = {
    ...single,
    array: { ...single.array, boxCount: 2, splayDeg: [1] },
  };
  const one = coverage(single, 100),
    two = coverage(pair, 100);
  expect(two.summary.mean).toBeGreaterThan(one.summary.mean);
  expect(two.field.values.length).toBe(two.field.rows * two.field.columns);
  expect(new Set(two.field.values).size).toBeGreaterThan(
    two.field.values.length * 0.95,
  );
  const locked = guardTrim({
    ...pair,
    array: { ...pair.array, trimHeightM: 0.1 },
  });
  expect(locked.project.array.trimHeightM).toBeCloseTo(
    minimumTrimHeight(pair.model, pair.array),
  );
  expect(locked.notice).toContain('Altura mínima');
});
it('interpola a fronteira de −6 dB e exclui lacunas entre segmentos', () => {
  const points = [
    { x: 0, y: 1, distance: 0 },
    { x: 10, y: 1, distance: 10 },
    { x: 20, y: 1, distance: 10 },
    { x: 30, y: 1, distance: 20 },
  ];
  expect(summarizeAudience(Float64Array.of(100, 88, 100, 100), points)).toEqual(
    { max: 100, min: 88, mean: 97, uniformity: 6, depth: 15 },
  );
});
