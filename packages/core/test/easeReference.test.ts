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
/**
 * Known deviations, investigated in docs/DECISIONS.md (hypotheses H1–H6): the GLL directivity
 * carries phase per angle and our VR210FULL data has magnitude only (5° grid). Even with any
 * magnitude for the splayed boxes, the 16 kHz on-axis level cannot exceed 12.56 dB over one box
 * (EASE: 13.33), so no engine change can close it. These checks are NOT counted as passing (the
 * case stays failed in the app); here they are only locked against getting worse.
 * Remove when the 1° polars with phase are imported.
 */
const known: Record<string, Record<string, number>> = {
  'ease-8cx-J': {
    'Sensibilidade 16000 Hz': 4.3,
    'Polar 4000 Hz — largura −6 dB': 4.7,
  },
};
for (const result of report.cases)
  test(`${result.id} dentro da tolerância do EASE`, () => {
    for (const c of result.checks)
      expect
        .soft(
          Math.abs(c.diff),
          `${result.id} · ${c.label}: EASE ${c.ease.toFixed(2)}, nosso ${c.ours.toFixed(2)} ${c.unit}`,
        )
        .toBeLessThanOrEqual(known[result.id]?.[c.label] ?? c.tolerance);
  });
test('desvios conhecidos continuam contados como reprovação', () => {
  expect(report.cases.find((c) => c.id === 'ease-8cx-J')?.pass).toBe(false);
  expect(report.passed).toBe(4);
});
