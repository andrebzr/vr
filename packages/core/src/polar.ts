import type { PolarPoint } from './types';

/** Polar level (dB) at an angle, linear in dB between measured points, clamped at the ends. */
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
