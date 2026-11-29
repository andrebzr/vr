import { expect, test } from 'vitest';
import { ENGINE_VERSION } from '@lap/core/acoustics';
import {
  cachedReferenceValidation,
  formatValue,
  lastReferenceValidation,
  validationModel,
} from './src/referenceValidation';

test('roda os 5 casos do EASE com o VR210FULL embutido e guarda o resultado', () => {
  const model = validationModel([]);
  expect(model.id).toBe('vraudio-vr210full');
  expect(lastReferenceValidation(model)).toBeUndefined();
  const run = cachedReferenceValidation(model);
  expect(run.report.total).toBe(5);
  expect(run.report.engineVersion).toBe(ENGINE_VERSION);
  expect(run.report.passed).toBe(run.report.cases.filter((c) => c.pass).length);
  for (const c of run.report.cases) expect(c.checks).toContain(c.headline);
  expect(cachedReferenceValidation(model)).toBe(run);
});

test('formata valores com vírgula e sinal', () => {
  expect(formatValue(116.24)).toBe('116,2');
  expect(formatValue(0.34, true)).toBe('+0,3');
  expect(formatValue(-1.25, true)).toBe('−1,3');
  expect(formatValue(0.01, true)).toBe('0,0');
});
