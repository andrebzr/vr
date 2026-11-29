import type { SpeakerModel } from './types';
import { polarDb } from './polar';

/** Wraps an angle difference in degrees to (−180, 180]. */
export function wrapDeg(d: number) {
  const w = ((((d + 180) % 360) + 360) % 360) - 180;
  return w === -180 ? 180 : w;
}

/**
 * Interpolates between two phases (rad). Steps up to 90° are unwrapped locally (shortest
 * branch); larger steps are ambiguous at the data's sampling, so the unit phasors are
 * interpolated instead (Re/Im), which never invents a branch. Exact at t = 0 and t = 1.
 */
export function interpolatePhase(p0: number, p1: number, t: number) {
  if (t === 0) return p0;
  if (t === 1) return p1;
  const d = p1 - p0 - 2 * Math.PI * Math.round((p1 - p0) / (2 * Math.PI));
  if (Math.abs(d) <= Math.PI / 2) return p0 + t * d;
  const re = (1 - t) * Math.cos(p0) + t * Math.cos(p1),
    im = (1 - t) * Math.sin(p0) + t * Math.sin(p1);
  return re === 0 && im === 0 ? p0 + t * d : Math.atan2(im, re);
}

export interface DirectivitySample {
  /** Level relative to the axis (dB) at each requested off-axis angle. */
  db: Float64Array;
  /** Phase relative to the axis (rad, measurement convention p ∝ H·e^{−jkr}), or null without phase data. */
  phase: Float64Array | null;
}

const DEG = Math.PI / 180;

/**
 * Samples the directivity of one box at frequency f for a fixed set of off-axis angles
 * (degrees, positive = down). With `model.directivity`:
 * - level: linear in dB over angle and log-frequency;
 * - phase: at each of the two neighbouring grid angles, the TOTAL phase at f is formed first
 *   (residual interpolated in log f with interpolatePhase, minus 2π·f·τ of that grid angle,
 *   exact because τ does not depend on f), then the totals are interpolated in angle. The
 *   delay may jump between neighbouring angles while the total phase stays smooth, so τ is
 *   never interpolated on its own.
 * Without it, the per-band vertical polars (magnitude only) are used as before.
 * Level tables per frequency index are cached, so a sweep over neighbouring frequencies is cheap.
 */
export function directivitySampler(model: SpeakerModel, angles: ArrayLike<number>) {
  const d = model.directivity;
  const bands = [...model.bands].sort((a, b) => a.freqHz - b.freqHz);
  const freqs = d ? d.freqHz : bands.map((b) => b.freqHz);
  const cache = new Map<number, Float64Array>();

  // Angle bracket (index + fraction) for every requested angle, computed once.
  const lo = new Int32Array(angles.length),
    hi = new Int32Array(angles.length),
    frac = new Float64Array(angles.length);
  if (d) {
    const grid = d.angleDeg;
    for (let i = 0; i < angles.length; i++) {
      const a = d.symmetric ? Math.abs(angles[i]) : angles[i];
      let l = 0,
        h = grid.length - 1;
      if (a <= grid[0]) h = 0;
      else if (a >= grid[h]) l = h;
      else
        while (h - l > 1) {
          const m = (l + h) >>> 1;
          if (grid[m] <= a) l = m;
          else h = m;
        }
      lo[i] = l;
      hi[i] = h;
      frac[i] = h === l ? 0 : (a - grid[l]) / (grid[h] - grid[l]);
    }
  }

  function levels(index: number) {
    let t = cache.get(index);
    if (t) return t;
    t = new Float64Array(angles.length);
    if (d) {
      const level = d.levelDb[index];
      for (let i = 0; i < angles.length; i++) t[i] = level[lo[i]] + frac[i] * (level[hi[i]] - level[lo[i]]);
    } else {
      const polar = bands[index].verticalPolar;
      for (let i = 0; i < angles.length; i++) t[i] = polarDb(polar, angles[i]);
    }
    cache.set(index, t);
    if (cache.size > 4) cache.delete(cache.keys().next().value!);
    return t;
  }

  return (f: number): DirectivitySample => {
    const next = freqs.findIndex((x) => x >= f);
    const upper = next < 0 ? freqs.length - 1 : next,
      lower = next < 0 ? upper : Math.max(0, upper - 1);
    const mix = lower === upper ? 0 : Math.log(f / freqs[lower]) / Math.log(freqs[upper] / freqs[lower]);
    const a = levels(lower),
      b = levels(upper);
    let db = a;
    if (mix !== 0) {
      db = new Float64Array(angles.length);
      for (let i = 0; i < db.length; i++) db[i] = a[i] + mix * (b[i] - a[i]);
    }
    const ph = d?.phaseDeg;
    if (!d || !ph) return { db, phase: null };
    const tau = d.delayUs,
      omega = 2 * Math.PI * f;
    const rowLo = ph[lower],
      rowHi = ph[upper];
    // Total phase at f on a grid angle g.
    const total = (g: number) =>
      interpolatePhase(rowLo[g] * DEG, rowHi[g] * DEG, mix) - (tau ? omega * tau[g] * 1e-6 : 0);
    const phase = new Float64Array(angles.length);
    for (let i = 0; i < phase.length; i++) {
      const p0 = total(lo[i]);
      phase[i] = frac[i] === 0 ? p0 : interpolatePhase(p0, total(hi[i]), frac[i]);
    }
    return { db, phase };
  };
}
