import type { CoverageResult } from './worker';

export const defaultCrestFactorDb = 6;
export function splPeakDb(rmsDb: number, crestFactorDb = defaultCrestFactorDb) {
  return rmsDb + crestFactorDb;
}

/** Keep the worker's RMS values intact when switching the display metric. */
export function displayCoverage(
  result: CoverageResult,
  offsetDb: number,
): CoverageResult {
  if (offsetDb === 0) return result;
  const shift = (level: number) => splPeakDb(level, offsetDb);
  const { summary, field } = result;
  return {
    ...result,
    levels: result.levels.map(shift),
    field: { ...field, values: field.values.map(shift) },
    summary: {
      ...summary,
      min: shift(summary.min),
      max: shift(summary.max),
      mean: shift(summary.mean),
    },
  };
}
