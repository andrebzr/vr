import { expect, test } from 'vitest';
import { geometry, listeners, transverseCenters } from '../src/geometry';
import { generic } from './fixtures/generic';
test('calcula as posições, miras e carga estática', () => {
  const { boxes, weight } = geometry(generic, {
    boxCount: 3,
    modelId: generic.id,
    trimHeightM: 8,
    positionX: 0,
    bumperTiltDeg: 0,
    splayDeg: [2, 4],
  });
  expect(boxes[1].top.y).toBeCloseTo(7.65);
  expect(boxes[2].angle).toBe(6);
  expect(weight).toBe(115);
});
test('mantém a separação entre centros e inclui o último ouvinte', () => {
  expect(transverseCenters({ mode: 'lr', spacingM: 12 })).toEqual([-6, 6]);
  expect(transverseCenters({ mode: 'lr', spacingM: 8 })).toEqual([-4, 4]);
  const pts = listeners({
    name: 'Sala',
    temperatureC: 20,
    humidityPct: 50,
    listenerHeightM: 1.2,
    stageFrontX: 0,
    audience: [{ startX: 5, startY: 0, endX: 8, endY: 4 }],
  });
  expect(pts.at(-1)).toEqual({ x: 8, y: 5.2, distance: 5 });
});
