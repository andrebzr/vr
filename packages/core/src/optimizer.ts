import type { ArrayConfig, CalculationOptions, SpeakerModel, Venue } from './types';
import { geometry, listeners, minimumTrimHeight, withMinimumTrim, type Point } from './geometry';
import { defaultCalculation, predictBands } from './acoustics';

/** Uniformity of levels along the audience against a linear front-to-back target. */
export function metrics(levels: ArrayLike<number>, distances: number[], slope = 0) {
  const n = levels.length;
  const span = distances[n - 1] - distances[0] || 1;
  const offsets = Array.from(levels, (v, i) => v - (slope * (distances[i] - distances[0])) / span);
  const mean = offsets.reduce((a, b) => a + b, 0) / n;
  const rms = Math.sqrt(offsets.reduce((s, v) => s + (v - mean) ** 2, 0) / n);
  return {
    rms,
    spread: Math.max(...offsets) - Math.min(...offsets),
    peak: Math.max(...offsets.map((v) => Math.abs(v - mean))),
  };
}

export interface OptimizeOptions {
  /** J curve, max 3° between neighbouring junctions and every box aimed inside the audience. */
  coherent?: boolean;
  /** Target front-to-back slope (dB, negative = quieter at the back). */
  slope?: number;
  calc?: CalculationOptions;
  progress?: (percent: number) => void;
  /** Also search the bumper tilt (0.5° steps) within the model's range, or DEFAULT_TILT_RANGE_DEG. */
  optimizeTilt?: boolean;
  /** Allowances for the top and bottom boxes (degrees); defaults to defaultAimAllowance. */
  allowance?: AimAllowance;
}

export interface OptimizeScore {
  cost: number;
  broadband: ReturnType<typeof metrics>;
  hf: ReturnType<typeof metrics>;
  /** Mean excess (dB) of the 1–8 kHz SPL on the stage and above the end of the audience. */
  outside: number;
  /** Degrees by which boxes aim outside the audience (0 = all inside). */
  aimViolationDeg: number;
}

const MAX_JUMP_DEG = 3;
const HF_LOW = 1000,
  HF_HIGH = 8000;
const OUTSIDE_MARGIN_DB = 6;
const OUTSIDE_WEIGHT = 1;
const AIM_PENALTY_PER_DEG = 10;
const EPS = 1e-6;
/** Search range when the model has no bumper tilt range (not a mechanical limit: confirm it). */
export const DEFAULT_TILT_RANGE_DEG: [number, number] = [-15, 15];

/** Ear-height points at the start and the end of the audience. */
function audienceEnds(venue: Venue) {
  const first = venue.audience[0],
    last = venue.audience[venue.audience.length - 1];
  return {
    start: { x: first.startX, y: first.startY + venue.listenerHeightM },
    end: { x: last.endX, y: last.endY + venue.listenerHeightM },
  };
}

/** Front rows steeper than this below the array get a front-fill hint. */
export const FRONT_ROW_HINT_DEG = 45;
/** Downward angle (deg) from the bottom box's acoustic centre to the first row (ear height). */
export function frontRowAngleDeg(model: SpeakerModel, config: ArrayConfig, venue: Venue) {
  const boxes = geometry(model, config).boxes;
  const bottom = config.mounting === 'ground' ? boxes[0] : boxes[boxes.length - 1];
  return angleTo(bottom.center, audienceEnds(venue).start);
}

/** Downward angle (deg, positive = down) from a point to a target. */
const angleTo = (from: Point, to: Point) => (Math.atan2(from.y - to.y, to.x - from.x) * 180) / Math.PI;

/**
 * Default allowances for the end boxes: the top box may aim this much above the end of the
 * audience and the bottom box this much before (below) its start. In the near field a coupled
 * end section beams toward the mean of its aims, not the end box's axis (user decisions,
 * 29/11/2026, after the physics review). Every other box must aim inside the audience.
 */
export const TOP_BOX_ABOVE_END_DEG = 3;
export const BOTTOM_BOX_BEFORE_START_DEG = 3;
export interface AimAllowance {
  topAboveEndDeg: number;
  bottomBeforeStartDeg: number;
}
export const defaultAimAllowance: AimAllowance = {
  topAboveEndDeg: TOP_BOX_ABOVE_END_DEG,
  bottomBeforeStartDeg: BOTTOM_BOX_BEFORE_START_DEG,
};

/**
 * Degrees by which any box aims above the end or below the start of the audience.
 * The top box (box 0 when flown, the last of a ground stack) and the bottom box get the allowances.
 * `skipFirst`: box 0's aim is fixed by a bumper tilt that cannot be optimized.
 */
export function aimViolation(
  model: SpeakerModel,
  config: ArrayConfig,
  venue: Venue,
  skipFirst = false,
  allowance: AimAllowance = defaultAimAllowance,
) {
  const { start, end } = audienceEnds(venue);
  const boxes = geometry(model, config).boxes;
  const ground = config.mounting === 'ground';
  const top = ground ? boxes.length - 1 : 0,
    bottom = ground ? 0 : boxes.length - 1;
  let total = 0;
  boxes.forEach((b, i) => {
    if (skipFirst && i === 0) return;
    const high = angleTo(b.center, end) - (i === top ? allowance.topAboveEndDeg : 0),
      low = angleTo(b.center, start) + (i === bottom ? allowance.bottomBeforeStartDeg : 0);
    if (b.angle < high) total += high - b.angle;
    if (b.angle > low) total += b.angle - low;
  });
  return total;
}

/**
 * Horizontal coverage zone (m) of each box along the audience, per the contract in
 * docs/DECISIONS.md: aim rays hit the ear-height audience line; limits between consecutive
 * boxes are midpoints of their hits; the first box runs to the end, the last to the start.
 * A box whose ray misses the audience gets null.
 */
export function coverageZones(model: SpeakerModel, config: ArrayConfig, venue: Venue) {
  const { start, end } = audienceEnds(venue);
  const segments = venue.audience.map((s) => ({
    a: { x: s.startX, y: s.startY + venue.listenerHeightM },
    b: { x: s.endX, y: s.endY + venue.listenerHeightM },
  }));
  const hits = geometry(model, config).boxes.map((box) => {
    let best: { t: number; x: number } | null = null;
    for (const { a, b } of segments) {
      const ex = b.x - a.x,
        ey = b.y - a.y;
      const det = box.aim.x * -ey - box.aim.y * -ex;
      if (Math.abs(det) < 1e-12) continue;
      const wx = a.x - box.center.x,
        wy = a.y - box.center.y;
      const t = (wx * -ey - wy * -ex) / det,
        u = (box.aim.x * wy - box.aim.y * wx) / det;
      if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9 && (!best || t < best.t)) best = { t, x: a.x + u * ex };
    }
    return best ? best.x : null;
  });
  const clamp = (x: number) => Math.min(end.x, Math.max(start.x, x));
  return hits.map((hit, i) => {
    if (hit === null) return null;
    const prev = hits[i - 1],
      next = hits[i + 1];
    const far = i === 0 || prev === null || prev === undefined ? end.x : clamp((hit + prev) / 2);
    const near = i === hits.length - 1 || next === null || next === undefined ? start.x : clamp((hit + next) / 2);
    return { fromM: Math.min(near, far), toM: Math.max(near, far), hitM: hit };
  });
}

/**
 * Auto-splay (SPEC §7). One call returns the converged result:
 * 1. three deterministic starting points (equal-energy geometric zones, linear zones, constant
 *    splay), each projected onto the allowed angles and the coherence rules;
 * 2. coordinate descent (each splay ±1 allowed step, tail blocks ±1 step, bumper ±0.5° when its
 *    range is known) repeated until a full pass brings no improvement;
 * 3. the best of the three runs wins (ties → the first).
 * The bumper height is fixed for the whole search at the highest minimum among the extreme
 * shapes (and never below the user's), so every candidate is valid and a second call on the
 * result returns the same result.
 */
export function optimize(
  model: SpeakerModel,
  initial: ArrayConfig,
  venue: Venue,
  options: OptimizeOptions = {},
) {
  const {
    coherent = true,
    slope = 0,
    calc = defaultCalculation,
    progress = () => {},
    optimizeTilt = true,
    allowance = defaultAimAllowance,
  } = options;
  const warnings: string[] = [];
  const ground = initial.mounting === 'ground';
  const n = initial.boxCount;
  if (model.bumper.maxLoadKg !== null && n * model.weightKg + model.bumper.weightKg > model.bumper.maxLoadKg)
    throw new Error('Carga acima do limite cadastrado.');
  // SPEC §1: splays of 1° to 8°, among the model's allowed angles.
  const choices = [...new Set(model.allowedSplayDeg)].filter((v) => v >= 1 && v <= 8).sort((a, b) => a - b);
  if (n > 1 && !choices.length) throw new Error('O modelo não oferece ângulos de 1° a 8° para otimização.');
  const range = model.bumper.tiltRangeDeg ?? (optimizeTilt ? DEFAULT_TILT_RANGE_DEG : null);
  const tiltFree = optimizeTilt && range !== null && !ground;
  if (tiltFree && model.bumper.tiltRangeDeg === null)
    warnings.push(
      `Faixa de inclinação do bumper não cadastrada: busca entre ${DEFAULT_TILT_RANGE_DEG[0]}° e ${DEFAULT_TILT_RANGE_DEG[1]}°. Confirme a inclinação com o fabricante.`,
    );
  const tilts = tiltFree
    ? Array.from({ length: Math.floor((range[1] - range[0]) / 0.5 + EPS) + 1 }, (_, i) => range[0] + i * 0.5)
    : [initial.bumperTiltDeg];

  // Fixed trim: highest minimum among the extreme shapes (all smallest / all largest splays).
  let trim = initial.trimHeightM;
  if (!ground)
    for (const tilt of [tilts[0], tilts[tilts.length - 1], initial.bumperTiltDeg])
      for (const s of [choices[0] ?? 0, choices[choices.length - 1] ?? 0])
        trim = Math.max(trim, minimumTrimHeight(model, { ...initial, bumperTiltDeg: tilt, splayDeg: Array(n - 1).fill(s) }));
  const base: ArrayConfig = { ...initial, trimHeightM: trim };

  // Evaluation points: audience (≈32 per venue), stage and above the end of the audience.
  const length = venue.audience.reduce((len, s) => len + Math.hypot(s.endX - s.startX, s.endY - s.startY), 0);
  const audience = listeners(venue, Math.max(0.5, length / 32));
  const distances = audience.map((p) => p.distance);
  const { start, end } = audienceEnds(venue);
  const outside: Point[] = [];
  const stageFrom = Math.max(base.positionX + 1, venue.stageFrontX);
  if (start.x - stageFrom > 1)
    for (let k = 0; k < 3; k++) outside.push({ x: stageFrom + ((start.x - stageFrom) * k) / 3, y: start.y });
  for (const dy of [2, 4, 6, 8, 10]) outside.push({ x: end.x, y: end.y + dy });
  const points = [...audience, ...outside];
  const freqs = model.bands.map((b) => b.freqHz);
  const all = freqs.map((_, i) => i);
  const hfIndex = all.filter((i) => freqs[i] >= HF_LOW && freqs[i] <= HF_HIGH);
  if (!hfIndex.length) throw new Error('O modelo não tem bandas entre 1 e 8 kHz.');

  const memo = new Map<string, OptimizeScore>();
  const key = (c: ArrayConfig) => c.bumperTiltDeg + '|' + c.splayDeg.join(',');
  function score(c: ArrayConfig): OptimizeScore {
    const k = key(c);
    const known = memo.get(k);
    if (known) return known;
    const config = withMinimumTrim(model, c).config;
    const levels = predictBands(model, config, venue, freqs, points, 8, calc);
    const sum = (indices: number[], p: number) => {
      let s = 0;
      for (const i of indices) s += 10 ** (levels[i][p] / 10);
      return 10 * Math.log10(s);
    };
    const bb = audience.map((_, p) => sum(all, p)),
      hf = audience.map((_, p) => sum(hfIndex, p));
    const broadband = metrics(bb, distances, slope),
      high = metrics(hf, distances, slope);
    // Leakage is judged in 1–8 kHz: below that it is nearly omni and hardly depends on the splay.
    const mean = hf.reduce((a, b) => a + b, 0) / hf.length;
    let excess = 0;
    outside.forEach((_, j) => (excess += Math.max(0, sum(hfIndex, audience.length + j) - (mean - OUTSIDE_MARGIN_DB))));
    excess /= Math.max(1, outside.length);
    const aim = coherent ? aimViolation(model, config, venue, !tiltFree, allowance) : 0;
    const result = {
      cost: broadband.rms + high.rms + OUTSIDE_WEIGHT * excess + AIM_PENALTY_PER_DEG * aim,
      broadband,
      hf: high,
      outside: excess,
      aimViolationDeg: aim,
    };
    memo.set(k, result);
    return result;
  }

  // Splays in top-to-bottom order (a ground stack is listed from the floor up).
  const topDown = (s: number[]) => (ground ? [...s].reverse() : s);
  const coherentShape = (s: number[]) => {
    const td = topDown(s);
    return td.every((v, i) => i === 0 || (v >= td[i - 1] && v - td[i - 1] <= MAX_JUMP_DEG));
  };
  const nearest = (target: number, from = choices) =>
    from.reduce((best, v) => (Math.abs(v - target) < Math.abs(best - target) - EPS ? v : best), from[0]);
  /** Projects raw top-down splays onto the allowed angles and, if coherent, J + max jump. */
  const project = (raw: number[]) => {
    const out: number[] = [];
    raw.forEach((target, i) => {
      if (!coherent || i === 0) return void out.push(nearest(target));
      const prev = out[i - 1];
      const ok = choices.filter((v) => v >= prev && v - prev <= MAX_JUMP_DEG);
      out.push(ok.length ? nearest(target, ok) : (choices.find((v) => v >= prev) ?? prev));
    });
    return ground ? out.reverse() : out;
  };
  const clampTilt = (t: number) => (tiltFree ? nearest(t, tilts) : initial.bumperTiltDeg);

  // Starting points: aim rays from the hang point to targets spread over the audience.
  const origin = { x: base.positionX, y: ground ? geometry(model, base).boxes.at(-1)!.center.y : trim };
  const aimAt = (x: number) => {
    const y = start.y + ((end.y - start.y) * (x - start.x)) / Math.max(1e-9, end.x - start.x);
    return angleTo(origin, { x, y });
  };
  const fromTargets = (xs: number[]) => {
    const aims = xs.map(aimAt);
    // aims are top-down; box 0 is the top box when flown and the floor box when ground-stacked.
    const first = ground ? aims[aims.length - 1] : aims[0];
    return { tilt: clampTilt(Math.round(first * 2) / 2), splays: project(aims.slice(1).map((a, i) => a - aims[i])) };
  };
  const frac = (i: number) => (n > 1 ? i / (n - 1) : 0);
  // Equal energy: farther zones are longer, so aim targets are spaced geometrically in distance.
  const geometric = Array.from({ length: n }, (_, i) => end.x * (Math.max(0.5, start.x) / end.x) ** frac(i));
  const linear = Array.from({ length: n }, (_, i) => end.x + (start.x - end.x) * frac(i));
  const spanDeg = n > 1 ? (aimAt(start.x) - aimAt(end.x)) / (n - 1) : 0;
  const guesses = [
    fromTargets(geometric),
    fromTargets(linear),
    {
      tilt: clampTilt(Math.round(aimAt(ground ? start.x : end.x) * 2) / 2),
      splays: project(Array(n - 1).fill(spanDeg)),
    },
  ];

  const before = score(base);
  let best: { config: ArrayConfig; score: OptimizeScore } | null = null;
  guesses.forEach((guess, g) => {
    let current: ArrayConfig = { ...base, bumperTiltDeg: guess.tilt, splayDeg: guess.splays };
    let currentScore = score(current);
    for (let pass = 0; pass < 100; pass++) {
      let improved = false;
      const tryMove = (candidate: ArrayConfig) => {
        if (coherent && !coherentShape(candidate.splayDeg)) return;
        const s = score(candidate);
        if (s.cost < currentScore.cost - EPS) {
          current = candidate;
          currentScore = s;
          improved = true;
        }
      };
      if (tiltFree)
        for (const dt of [-0.5, 0.5]) {
          const v = current.bumperTiltDeg + dt;
          if (tilts.some((x) => Math.abs(x - v) < EPS)) tryMove({ ...current, bumperTiltDeg: v });
        }
      const order = topDown(current.splayDeg.map((_, j) => j));
      for (let i = 0; i < n - 1; i++)
        for (const step of [-1, 1]) {
          const k = choices.indexOf(current.splayDeg[i]) + step;
          if (k >= 0 && k < choices.length)
            tryMove({ ...current, splayDeg: current.splayDeg.map((v, j) => (j === i ? choices[k] : v)) });
          // Move the whole tail (top-down from junction i) by one step: keeps the J shape.
          const tail = new Set(order.slice(order.indexOf(i)));
          const shifted = current.splayDeg.map((v, j) => {
            if (!tail.has(j)) return v;
            const idx = choices.indexOf(v) + step;
            return idx >= 0 && idx < choices.length ? choices[idx] : NaN;
          });
          if (shifted.every(Number.isFinite)) tryMove({ ...current, splayDeg: shifted });
        }
      progress(Math.min(99, Math.round(((g + Math.min(1, (pass + 1) / 12)) / guesses.length) * 100)));
      if (!improved) break;
    }
    if (!best || currentScore.cost < best.score.cost - EPS) best = { config: current, score: currentScore };
  });
  progress(100);
  const chosen = best!;
  if (!ground && trim > initial.trimHeightM + EPS)
    warnings.push(`Bumper elevado para ${trim.toFixed(2).replace('.', ',')} m para manter a folga do piso em todas as formas testadas.`);
  if (chosen.score.aimViolationDeg > 0)
    warnings.push('Não foi possível mirar todas as caixas dentro da plateia com as restrições atuais.');
  const frontRowDeg = frontRowAngleDeg(model, withMinimumTrim(model, chosen.config).config, venue);
  return {
    warnings,
    /** Downward angle to the first row; above FRONT_ROW_HINT_DEG the UI suggests front fills. */
    frontRowDeg,
    config: withMinimumTrim(model, chosen.config).config,
    before,
    after: chosen.score,
    evaluations: memo.size,
  };
}
