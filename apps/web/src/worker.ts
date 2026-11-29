import { expose, transfer } from 'comlink';
import { predict, predictBands } from '@lap/core/acoustics';
import type { Project } from '@lap/db';

function aWeight(f: number) {
  const f2 = f * f;
  return (
    2 +
    20 *
      Math.log10(
        (12194 ** 2 * f2 * f2) /
          ((f2 + 20.6 ** 2) *
            Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) *
            (f2 + 12194 ** 2)),
      )
  );
}
function coverage(p: Project, frequency: number) {
  if (frequency > 0) {
    const levels = predict(p.model, p.array, p.venue, frequency);
    return transfer(levels, [levels.buffer]);
  }
  let sums: Float64Array<ArrayBuffer> | undefined;
  const all=predictBands(p.model,p.array,p.venue,p.model.bands.map(b=>b.freqHz)); for (const [k,band] of p.model.bands.entries()) {const levels=all[k];
    sums ??= new Float64Array(levels.length);
    const weight =
      frequency === -2
        ? 0
        : 10 * Math.log10(band.freqHz / 1000) +
          (frequency === -1 ? aWeight(band.freqHz) : 0);
    for (let i = 0; i < levels.length; i++)
      sums[i] += 10 ** ((levels[i] + weight) / 10);
  }
  const result = sums!.map((v) => 10 * Math.log10(v));
  return transfer(result, [result.buffer]);
}
export type CoverageWorker = { coverage: typeof coverage };
expose({ coverage });
