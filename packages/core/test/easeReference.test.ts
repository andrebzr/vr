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
 * Known deviations of ease-8cx-J (docs/DECISIONS.md, hypotheses H1–H6 and the phase study):
 * - 16 kHz on axis: with magnitude only, the far-field level cannot exceed 12.56 dB over one box
 *   (EASE: 13.33), so EASE applies a per-box phase. The phase parsed from the GLL has non-physical
 *   steps (decoding unverified) and is not used yet.
 * - 4 kHz −6 dB width: the four straight top boxes drop 6.6 dB at 2.5° in the far field whatever
 *   the box directivity; EASE's polar may have been computed at 100 m (to be confirmed).
 * These checks still count as failures (the case stays failed in the app); here they are only
 * locked against getting worse. Remove when the phase and the polar distance are confirmed.
 */
const known: Record<string, Record<string, number>> = {
  'ease-8cx-J': {
    'Sensibilidade 16000 Hz': 2.7,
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
