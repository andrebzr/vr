import type { ArrayConfig, CalculationOptions, SpeakerModel, Venue } from './types';
import { listeners, withMinimumTrim } from './geometry';
import { defaultCalculation, predictBands } from './acoustics';

export function metrics(
  levels: ArrayLike<number>,
  distances: number[],
  slope = 0,
) {
  const n = levels.length;
  const span = distances[n - 1] - distances[0] || 1;
  const offsets = Array.from(
    levels,
    (v, i) => v - (slope * (distances[i] - distances[0])) / span,
  );
  const mean = offsets.reduce((a, b) => a + b, 0) / n;
  const rms = Math.sqrt(offsets.reduce((s, v) => s + (v - mean) ** 2, 0) / n);
  return {
    rms,
    spread: Math.max(...offsets) - Math.min(...offsets),
    peak: Math.max(...offsets.map((v) => Math.abs(v - mean))),
  };
}
export function optimize(
  model: SpeakerModel,
  initial: ArrayConfig,
  venue: Venue,
  low: number,
  high: number,
  slope: number,
  jShape: boolean,
  progress: (v: number) => void,
  calc: CalculationOptions = defaultCalculation,
) {
  const points = listeners(
    venue,
    Math.max(
      1,
      venue.audience.reduce(
        (len, s) => len + Math.hypot(s.endX - s.startX, s.endY - s.startY),
        0,
      ) / 32,
    ),
  );
  const bands = model.bands.filter((b) => b.freqHz >= low && b.freqHz <= high);
  if (!bands.length) throw new Error('Faixa sem bandas cadastradas.');
  if (
    model.bumper.maxLoadKg !== null &&
    initial.boxCount * model.weightKg + model.bumper.weightKg >
    model.bumper.maxLoadKg
  )
    throw new Error('Carga acima do limite cadastrado.');
  const choices = [...new Set(model.allowedSplayDeg)]
    .filter((v) => v >= 1)
    .sort((a, b) => a - b);
  if (initial.boxCount > 1 && !choices.length)
    throw new Error('O modelo não oferece ângulos de 1° a 8° para otimização.');
  const distances = points.map((p) => p.distance);
  // A flown array never goes below the minimum bumper height: each candidate is raised first.
  const fit = (a: ArrayConfig) => withMinimumTrim(model, a).config;
  initial = fit(initial);
  const evaluate = (a: ArrayConfig) => {
    const sums = new Float64Array(points.length);
    for (const levels of predictBands(
      model,
      a,
      venue,
      bands.map((b) => b.freqHz),
      points,
      8,
      calc,
    )) {
      levels.forEach((v, i) => (sums[i] += 10 ** (v / 10)));
    }
    return metrics(
      sums.map((v) => 10 * Math.log10(v)),
      distances,
      slope,
    );
  };
  const before = evaluate(initial),
    top = points.at(-1)!,
    bottom = points[0];
  const angle = (p: typeof top) =>
    (Math.atan2(initial.trimHeightM - p.y, p.x - initial.positionX) * 180) /
    Math.PI;
  const target =
    (angle(bottom) - angle(top)) / Math.max(1, initial.boxCount - 1);
  const nearest = choices.reduce(
    (best, v) => (Math.abs(v - target) < Math.abs(best - target) ? v : best),
    choices[0] ?? 0,
  );
  const clamp = (v: number) => model.bumper.tiltRangeDeg === null ? initial.bumperTiltDeg :
    Math.min(
      model.bumper.tiltRangeDeg[1],
      Math.max(model.bumper.tiltRangeDeg[0], v),
    );
  let best = fit({
    ...initial,
    bumperTiltDeg: clamp(Math.round(angle(top) * 2) / 2),
    splayDeg: initial.splayDeg.map(() => nearest),
  });
  let after = evaluate(best);
  if (
    before.rms <= after.rms &&
    initial.splayDeg.every((v) => choices.includes(v)) &&
    (!jShape || initial.splayDeg.every((a, i, v) => !i || a >= v[i - 1]))
  ) {
    best = { ...initial, splayDeg: [...initial.splayDeg] };
    after = before;
  }
  for (let pass = 0; pass < 5; pass++) {
    const start = after.rms;
    for (let i = -1; i < best.splayDeg.length; i++) {
      const current = best,
        index = choices.indexOf(current.splayDeg[i]);
      const options =
        i < 0
          ? [
              clamp(current.bumperTiltDeg - 0.5),
              clamp(current.bumperTiltDeg + 0.5),
            ]
          : choices.slice(Math.max(0, index - 1), index + 2);
      for (const value of options) {
        if (value === (i < 0 ? current.bumperTiltDeg : current.splayDeg[i]))
          continue;
        let candidate = { ...current, splayDeg: [...current.splayDeg] };
        if (i < 0) candidate.bumperTiltDeg = value;
        else candidate.splayDeg[i] = value;
        candidate = fit(candidate);
        if (
          jShape &&
          candidate.splayDeg.some((v, k, a) => k > 0 && v < a[k - 1])
        )
          continue;
        const score = evaluate(candidate);
        if (score.rms + 1e-5 < after.rms) {
          best = candidate;
          after = score;
        }
      }
      progress(Math.round((100 * (pass + (i + 2) / initial.boxCount)) / 5));
    }
    if (start - after.rms < 1e-5) break;
  }
  return { config: best, before, after };
}
