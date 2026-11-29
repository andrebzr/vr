import { expect, test } from 'vitest';
import { metrics, optimize } from '../src/optimizer';
import { generic } from './fixtures/generic';
import type { SpeakerModel, Venue } from '../src/types';
test('distingue variação pico a pico e erro em relação ao alvo', () => {
  expect(metrics([90, 92, 94], [0, 5, 10], 4).rms).toBe(0);
  expect(metrics([90, 92, 94], [0, 5, 10]).spread).toBe(4);
});
test('reserva a junção paralela para configuração manual', () => {
  const model: SpeakerModel = { ...generic, allowedSplayDeg: [0, 2] };
  const initial = {
    modelId: model.id,
    boxCount: 2,
    trimHeightM: 5,
    positionX: 0,
    bumperTiltDeg: 0,
    splayDeg: [0],
  };
  const venue: Venue = {
    name: 'Teste',
    temperatureC: 20,
    humidityPct: 50,
    listenerHeightM: 1.5,
    stageFrontX: 0,
    audience: [{ startX: 5, endX: 15, startY: 0, endY: 0 }],
  };
  expect(
    optimize(model, initial, venue, 1000, 1000, 0, false, () => {}).config
      .splayDeg,
  ).toEqual([2]);
});
