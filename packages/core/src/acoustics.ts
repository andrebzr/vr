import type { ArrayConfig, SpeakerModel, Venue, PolarPoint } from './types';
import { geometry, listeners, type Point } from './geometry';

export function absorption(f: number, celsius: number, humidity: number) {
  const t = celsius + 273.15,
    ratio = t / 293.15;
  const h = humidity * 10 ** (-6.8346 * (273.16 / t) ** 1.261 + 4.6151);
  const oxygen = 24 + (4.04e4 * h * (0.02 + h)) / (0.391 + h);
  const nitrogen =
    ratio ** -0.5 * (9 + 280 * h * Math.exp(-4.17 * (ratio ** (-1 / 3) - 1)));
  return (
    8.686 *
    f *
    f *
    (1.84e-11 * Math.sqrt(ratio) +
      ratio ** -2.5 *
        ((0.01275 * Math.exp(-2239.1 / t)) / (oxygen + (f * f) / oxygen) +
          (0.1068 * Math.exp(-3352 / t)) / (nitrogen + (f * f) / nitrogen)))
  );
}
export function polarDb(polar: PolarPoint[], angle: number) {
  if (angle <= polar[0].angleDeg) return polar[0].levelDb;
  let lo = 0,
    hi = polar.length - 1;
  if (angle >= polar[hi].angleDeg) return polar[hi].levelDb;
  while (hi - lo > 1) {
    const mid = (lo + hi) >>> 1;
    if (polar[mid].angleDeg <= angle) lo = mid;
    else hi = mid;
  }
  const a = polar[lo],
    b = polar[hi];
  return (
    a.levelDb +
    ((b.levelDb - a.levelDb) * (angle - a.angleDeg)) / (b.angleDeg - a.angleDeg)
  );
}
const phaseSize = 65536;
const phaseMask = phaseSize - 1;
const sine = Float64Array.from({ length: phaseSize }, (_, i) =>
  Math.sin((2 * Math.PI * i) / phaseSize),
);
// Interpolate amplitude in 0.05 dB intervals across the normal operating range.
const amplitude = Float64Array.from(
  { length: 12001 },
  (_, i) => 10 ** ((i / 20 - 300) / 20),
);
function linearPressure(db: number) {
  const index = (db + 300) * 20;
  if (index < 0 || index >= amplitude.length - 1) return 10 ** (db / 20);
  const lo = index | 0;
  return amplitude[lo] + (index - lo) * (amplitude[lo + 1] - amplitude[lo]);
}
export function predictBands(
  model: SpeakerModel,
  config: ArrayConfig,
  venue: Venue,
  frequencies: number[],
  points: Point[] = listeners(venue),
  subCount = 8,
) {
  return calculate(model, config, venue, frequencies, points, subCount, true, true);
}

/** Monochromatic SPL, including the measured on-axis level at the reference drive. */
export function predictTone(
  model: SpeakerModel, config: ArrayConfig, venue: Venue, frequency: number,
  points: Point[], airAbsorptionEnabled = true,
) {
  return calculate(model, config, venue, [frequency], points, 8, false, airAbsorptionEnabled)[0];
}

function calculate(
  model: SpeakerModel, config: ArrayConfig, venue: Venue, frequencies: number[],
  points: Point[], subCount: number, averageBand: boolean, includeAir: boolean,
) {
  // The measured polar already includes the radiation pattern of the entire enclosure.
  if (model.sourceType === 'measured-point') subCount = 1;
  const sources = geometry(model, config).boxes.flatMap((box) =>
    Array.from({ length: subCount }, (_, i) => {
      const offset = ((i + 0.5) / subCount - 0.5) * model.heightM;
      return {
        x: box.center.x + offset * box.face.x,
        y: box.center.y + offset * box.face.y,
        angle: box.angle,
      };
    }),
  );
  const size = points.length * sources.length;
  const ranges = new Float64Array(size),
    invR = new Float64Array(size),
    angles = new Float64Array(size);
  let cursor = 0;
  for (const point of points)
    for (const source of sources) {
      const dx = point.x - source.x,
        dy = point.y - source.y;
      ranges[cursor] = Math.max(1e-6, Math.hypot(dx, dy));
      invR[cursor] = 1 / (subCount * ranges[cursor]);
      angles[cursor] =
        (((Math.atan2(-dy, dx) * 180) / Math.PI - source.angle + 540) % 360) -
        180;
      cursor++;
    }
  const bands = [...model.bands].sort((a, b) => a.freqHz - b.freqHz);
  // Cache directional gains for adjacent bands as the frequency sweep advances.
  const gains = new Map<number, Float64Array>();
  function gain(b: number) {
    let table = gains.get(b);
    if (!table) {
      table = angles.map((a) => polarDb(bands[b].verticalPolar, a));
      gains.set(b, table);
      if (gains.size > 4) gains.delete(gains.keys().next().value!);
    }
    return table;
  }
  return frequencies.map((center) => {
    const powers = new Float64Array(points.length);
    const halfSamples = averageBand ? 2 : 0;
    for (let sample = -halfSamples; sample <= halfSamples; sample++) {
      const f = center * 2 ** (sample / 15),
        phaseStep = (f * phaseSize) / (331.3 + 0.606 * venue.temperatureC);
      const air = includeAir ? absorption(f, venue.temperatureC, venue.humidityPct) : 0;
      const next = bands.findIndex((b) => b.freqHz >= f);
      const upper = next < 0 ? bands.length - 1 : next,
        lower = next < 0 ? upper : Math.max(0, upper - 1);
      const a = bands[lower],
        b = bands[upper];
      const mix =
        a === b ? 0 : Math.log(f / a.freqHz) / Math.log(b.freqHz / a.freqHz);
      const curve = model.onAxisResponse;
      let base = model.sensitivityDb +
        a.responseDb +
        mix * (b.responseDb - a.responseDb);
      if (curve) {
        const nextPoint = curve.findIndex(point => point.freqHz >= f);
        const hi = nextPoint < 0 ? curve.length - 1 : nextPoint;
        const top = curve[hi], bottom = curve[nextPoint < 0 ? hi : Math.max(0, hi - 1)];
        base = top === bottom ? top.levelDb : bottom.levelDb + (top.levelDb - bottom.levelDb) *
          Math.log(f / bottom.freqHz) / Math.log(top.freqHz / bottom.freqHz);
      }
      const low = gain(lower),
        high = gain(upper);
      let idx = 0;
      for (let p = 0; p < points.length; p++) {
        let real = 0,
          imag = 0;
        const end = idx + sources.length;
        for (; idx < end; idx++) {
          const r = ranges[idx],
            db = base + low[idx] + mix * (high[idx] - low[idx]) - air * r;
          const amp = linearPressure(db) * invR[idx];
          const phase = (phaseStep * r + 0.5) & phaseMask;
          real += amp * sine[(phase + phaseSize / 4) & phaseMask];
          imag += amp * sine[phase];
        }
        powers[p] += (real * real + imag * imag) / (2 * halfSamples + 1);
      }
    }
    return powers.map((v) => 10 * Math.log10(Math.max(1e-30, v)));
  });
}
export function predict(
  model: SpeakerModel,
  config: ArrayConfig,
  venue: Venue,
  frequency: number,
  points: Point[] = listeners(venue),
  subCount = 8,
) {
  return predictBands(model, config, venue, [frequency], points, subCount)[0];
}
