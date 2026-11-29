import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { runEaseValidation } from '../src/validation';
import { vr210Full } from '../../db/src/vr210full';

const cases = JSON.parse(
  readFileSync(
    new URL('./fixtures/reference/ease-gllviewer-v2/cases.json', import.meta.url),
    'utf8',
  ),
);
const report = runEaseValidation(vr210Full(), cases);

test('cobre os cinco casos do EASE GLL Viewer', () => {
  expect(report.total).toBe(5);
});
for (const result of report.cases)
  test(`${result.id} dentro da tolerância do EASE`, () => {
    for (const c of result.checks.filter((k) => !k.informative))
      expect
        .soft(
          Math.abs(c.diff),
          `${result.id} · ${c.label}: EASE ${c.ease.toFixed(2)}, nosso ${c.ours.toFixed(2)} ${c.unit}`,
        )
        .toBeLessThanOrEqual(c.tolerance);
  });
test('os cinco casos passam', () => {
  expect(report.passed).toBe(5);
});
