import { describe, expect, it } from 'vitest';
import { arrayReferenceRmsDb } from '@lap/core/acoustics';
import type { ArrayConfig } from '@lap/core';
import { vr210Full } from '../../packages/db/src/vr210full';
import { generic } from '../../packages/core/test/fixtures/generic';
import { displayCoverage, splPeakDb } from './src/splMetric';
import type { CoverageResult } from './src/worker';

const model = vr210Full();
function straightArray(boxCount: number): ArrayConfig {
  return {
    modelId: model.id,
    boxCount,
    trimHeightM: 8,
    positionX: 0,
    bumperTiltDeg: 0,
    splayDeg: Array(boxCount - 1).fill(0),
  };
}

describe('referência de SPL máximo a 1 m da VR210FULL', () => {
  it.each([
    [1, 133.6, 139.6],
    [2, 139.6, 145.6],
  ])(
    '%i caixa(s) em campo distante com fator de crista padrão',
    (count, rms, peak) => {
      const level = arrayReferenceRmsDb(model, straightArray(count));
      expect(level).not.toBeNull();
      expect(Math.abs(level! - rms)).toBeLessThanOrEqual(0.2);
      expect(Math.abs(splPeakDb(level!) - peak)).toBeLessThanOrEqual(0.2);
      expect(splPeakDb(level!, 9.5) - level!).toBeCloseTo(9.5, 10);
    },
  );

  it('mantém a referência no eixo quando o array gira e muda de posição', () => {
    const array = straightArray(2);
    const rotated = {
      ...array,
      bumperTiltDeg: 7.5,
      positionX: 2,
      trimHeightM: 5,
    };
    expect(arrayReferenceRmsDb(model, rotated)).toBeCloseTo(
      arrayReferenceRmsDb(model, array)!,
      6,
    );
  });

  it('indica referência indisponível quando o modelo não tem tensão máxima', () => {
    expect(
      arrayReferenceRmsDb(generic, {
        ...straightArray(1),
        modelId: generic.id,
      }),
    ).toBeNull();
  });
});

it('aplica o fator de crista à plateia, ao campo e aos níveis absolutos do resumo', () => {
  const rms: CoverageResult = {
    elapsedMs: 12,
    referenceRmsDb: 133.6,
    levels: Float64Array.of(96, 100),
    field: {
      left: 0,
      right: 20,
      top: 10,
      rows: 1,
      columns: 2,
      values: Float64Array.of(91, 99),
    },
    summary: { min: 96, mean: 98, max: 100, uniformity: 2, depth: 20 },
  };
  const peak = displayCoverage(rms, 9.5);
  expect(peak.referenceRmsDb).toBe(133.6);
  expect([...peak.levels]).toEqual([105.5, 109.5]);
  expect([...peak.field.values]).toEqual([100.5, 108.5]);
  expect(peak.summary).toEqual({
    min: 105.5,
    mean: 107.5,
    max: 109.5,
    uniformity: 2,
    depth: 20,
  });
  expect([...displayCoverage(rms, 0).levels]).toEqual([96, 100]);
  expect([...rms.field.values]).toEqual([91, 99]);
});
