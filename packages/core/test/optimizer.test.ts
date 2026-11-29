import { expect, test } from 'vitest';
import { metrics } from '../src/optimizer';
test('distingue variação pico a pico e erro em relação ao alvo', () => {
  expect(metrics([90, 92, 94], [0, 5, 10], 4).rms).toBe(0);
  expect(metrics([90, 92, 94], [0, 5, 10]).spread).toBe(4);
});
