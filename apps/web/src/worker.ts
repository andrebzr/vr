import { expose, transfer } from 'comlink';
import { arrayReferenceRmsDb, predict, predictBands, predictBroadband } from '@lap/core/acoustics';
import { geometry, listeners, type Point } from '@lap/core/geometry';
import { summarizeAudience } from './predictionSummary';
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
function levelsAt(p: Project, frequency: number, points: Point[]) {
  if (frequency > 0) {
    const levels = predict(
      p.model,
      p.array,
      p.venue,
      frequency,
      points,
      undefined,
      p.calculation,
    );
    return levels;
  }
  if (p.calculation.excitation === 'maxSpl') {
    // Program spectrum is already in Vmax(f): plain power sum, optional A-weighting only.
    const levels = predictBroadband(
      p.model,
      p.array,
      p.venue,
      points,
      p.calculation,
      frequency === -1,
    );
    return levels;
  }
  let sums: Float64Array<ArrayBuffer> | undefined;
  // Broadband = power sum of the per-band levels (optionally weighted).
  const all = predictBands(
    p.model,
    p.array,
    p.venue,
    p.model.bands.map((b) => b.freqHz),
    points,
    undefined,
    p.calculation,
  );
  for (const [k, band] of p.model.bands.entries()) {
    const levels = all[k];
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
  return result;
}
export interface SideField {
  left: number;
  right: number;
  top: number;
  columns: number;
  rows: number;
  values: Float64Array;
}
export function coverage(p: Project, frequency: number) {
  const started = performance.now();
  const audience = listeners(p.venue);
  const levels = levelsAt(p, frequency, audience);
  const summary = summarizeAudience(levels, audience);
  const rig = geometry(p.model, p.array);
  const left = Math.min(
    p.array.positionX - p.model.depthM,
    ...p.venue.audience.map((s) => s.startX),
  );
  const right = Math.max(
    p.array.positionX + 1,
    ...p.venue.audience.map((s) => s.endX),
  );
  const top =
    1 +
    Math.max(
      (right - left) * 0.35,
      ...rig.boxes.flatMap((b) => [
        b.top.y,
        b.rearTop.y,
        b.bottom.y,
        b.rearBottom.y,
      ]),
      ...p.venue.audience.map(
        (s) => Math.max(s.startY, s.endY) + p.venue.listenerHeightM,
      ),
    );
  const columns = frequency > 0 ? 96 : 48;
  const rows = Math.max(
    12,
    Math.min(48, Math.ceil((columns * top) / (right - left))),
  );
  const values = new Float64Array(rows * columns);
  // Small batches bound the point × source working set of the acoustic engine.
  for (let row = 0; row < rows; row += 4) {
    const points = Array.from(
      { length: columns * Math.min(4, rows - row) },
      (_, i) => ({
        x: left + (((i % columns) + 0.5) * (right - left)) / columns,
        y: top * (1 - (row + Math.floor(i / columns) + 0.5) / rows),
      }),
    );
    values.set(levelsAt(p, frequency, points), row * columns);
  }
  const field: SideField = { left, right, top, columns, rows, values };
  const referenceRmsDb = arrayReferenceRmsDb(p.model, p.array);
  return transfer(
    { levels, field, summary, referenceRmsDb, elapsedMs: performance.now() - started },
    [levels.buffer, values.buffer],
  );
}
export type CoverageResult = ReturnType<typeof coverage>;
function audienceLevels(p: Project, frequency: number) {
  const levels = levelsAt(p, frequency, listeners(p.venue));
  return transfer(levels, [levels.buffer]);
}
const api = { coverage, audienceLevels };
export type CoverageWorker = typeof api;
expose(api);
