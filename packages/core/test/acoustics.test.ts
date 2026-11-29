import { expect, test } from 'vitest';
import { absorption, polarDb, predict } from '../src/acoustics';
import { generic } from './fixtures/generic';
test('interpolação e absorção em condições padrão', () => {
  expect(
    polarDb(
      [
        { angleDeg: 0, levelDb: 0 },
        { angleDeg: 10, levelDb: -6 },
      ],
      5,
    ),
  ).toBe(-3);
  expect(absorption(1000, 20, 50)).toBeCloseTo(0.00466, 4);
  expect(absorption(4000, 20, 50)).toBeCloseTo(0.0297, 3);
  expect(absorption(8000, 20, 50)).toBeCloseTo(0.105, 2);
});
test('perde 6 dB ao dobrar a distância de uma fonte pontual', () => {
  const model = { ...generic, acousticCenterOffsetM: 0 };
  const result = predict(
    model,
    {
      modelId: model.id,
      boxCount: 1,
      trimHeightM: 1.175,
      positionX: 0,
      bumperTiltDeg: 0,
      splayDeg: [],
    },
    {
      name: 'Teste',
      temperatureC: 20,
      humidityPct: 50,
      listenerHeightM: 1.2,
      stageFrontX: 0,
      audience: [{ startX: 1, endX: 2, startY: 0, endY: 0 }],
    },
    1000,
    [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
    ],
    1,
  );
  expect(Math.abs(result[0] - result[1] - 6.02)).toBeLessThan(0.1);
});
