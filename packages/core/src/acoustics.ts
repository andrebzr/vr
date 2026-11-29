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
export function predict(
  model: SpeakerModel,
  config: ArrayConfig,
  venue: Venue,
  frequency: number,
  points: Point[] = listeners(venue),
  subCount = 8,
) {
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
  const bands = [...model.bands].sort((a, b) => a.freqHz - b.freqHz);
  const powers = new Float64Array(points.length);
  for (let sample = -2; sample <= 2; sample++) {
    const f = frequency * 2 ** (sample / 15),
      wave = (2 * Math.PI * f) / (331.3 + 0.606 * venue.temperatureC);
    const air = absorption(f, venue.temperatureC, venue.humidityPct);
    const index = bands.findIndex((b) => b.freqHz >= f);
    const upper = index < 0 ? bands.length - 1 : index,
      lower = index < 0 ? upper : Math.max(0, upper - 1);
    const a = bands[lower],
      b = bands[upper],
      mix =
        a === b ? 0 : Math.log(f / a.freqHz) / Math.log(b.freqHz / a.freqHz);
    const gain =
      model.sensitivityDb + a.responseDb + mix * (b.responseDb - a.responseDb);
    points.forEach((p, k) => {
      let real = 0,
        imag = 0;
      for (const s of sources) {
        const dx = p.x - s.x,
          dy = p.y - s.y,
          r = Math.max(1e-6, Math.hypot(dx, dy));
        const angle =
          (((Math.atan2(-dy, dx) * 180) / Math.PI - s.angle + 540) % 360) - 180;
        const p1 = polarDb(a.verticalPolar, angle),
          p2 = polarDb(b.verticalPolar, angle);
        const amp =
          10 ** ((gain + p1 + mix * (p2 - p1) - air * r) / 20) / (subCount * r);
        real += amp * Math.cos(wave * r);
        imag += amp * Math.sin(wave * r);
      }
      powers[k] += (real * real + imag * imag) / 5;
    });
  }
  return powers.map((p) => 10 * Math.log10(Math.max(1e-30, p)));
}
