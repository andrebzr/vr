import { expect, test } from 'vitest';
import type { Project } from '@lap/db';
import { minimumTrimHeight, formatMeters } from '@lap/core/geometry';
import { defaultCalculation } from '@lap/core/acoustics';
import { generic } from '../../packages/core/test/fixtures/generic';
import { describeCalculation, guardTrim } from './src/arrayGuard';

const project = (
  trimHeightM: number,
  mounting?: 'flown' | 'ground',
): Project => ({
  id: '00000000-0000-4000-8000-000000000000',
  name: 'Teste',
  model: generic,
  layout: { mode: 'single' },
  array: {
    modelId: generic.id,
    boxCount: 12,
    trimHeightM,
    positionX: 0,
    bumperTiltDeg: 4,
    splayDeg: Array(11).fill(generic.allowedSplayDeg.at(-1)),
    mounting,
  },
  venue: {
    name: 'Plateia',
    temperatureC: 20,
    humidityPct: 50,
    listenerHeightM: 1.2,
    stageFrontX: 0,
    audience: [{ startX: 10, endX: 60, startY: 0, endY: 0 }],
  },
  calculation: { ...defaultCalculation },
});

test('eleva o bumper suspenso até a altura mínima e avisa', () => {
  const low = project(0.5);
  const minimum = minimumTrimHeight(low.model, low.array);
  const { project: next, notice } = guardTrim(low);
  expect(next.array.trimHeightM).toBe(minimum);
  expect(notice).toBe(
    `Altura mínima para 12 caixas: ${formatMeters(minimum)} m`,
  );
});

test('não mexe em altura suficiente nem em array empilhado', () => {
  const high = project(30);
  expect(guardTrim(high)).toEqual({ project: high, notice: null });
  const stacked = project(0.5, 'ground');
  expect(guardTrim(stacked)).toEqual({ project: stacked, notice: null });
});

test('descreve as condições de cálculo em pt-BR', () => {
  expect(describeCalculation(defaultCalculation)).toEqual({
    excitation: 'Tensão 2,83 V',
    sources: 'Realista (sub-fontes)',
  });
  expect(
    describeCalculation({
      ...defaultCalculation,
      excitation: 'maxSpl',
      sourceMode: 'ease',
    }),
  ).toEqual({
    excitation: 'SPL máximo (EASE)',
    sources: 'Compatível EASE (1 fonte/caixa)',
  });
});
