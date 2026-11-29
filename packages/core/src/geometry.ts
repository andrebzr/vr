import type { ArrayConfig, Layout, SpeakerModel, Venue } from './types';

export interface Point {
  x: number;
  y: number;
}
/** Minimum clearance between the lowest point of a flown array and the floor (m). */
export const FLOOR_CLEARANCE_M = 0.5;
const EPS = 1e-9;

/**
 * Box positions for a flown array (SPEC §4) or a ground stack.
 * Flown: box 0 hangs from the bumper at trimHeightM and the following boxes go down,
 * each aiming `splay` further down. Ground: box 0 rests its lower front hinge on the
 * floor (y = 0) and the following boxes go up, each aiming `splay` further up.
 * In both cases `top`/`bottom` are the upper/lower front hinge points and `face` points down
 * the front face, so drawing and source placement are shared.
 */
export function geometry(model: SpeakerModel, config: ArrayConfig) {
  const ground = config.mounting === 'ground';
  const pivot = model.pivotSpacingM ?? model.heightM + model.hingeGapM;
  let hinge = { x: config.positionX, y: ground ? 0 : config.trimHeightM },
    angle = config.bumperTiltDeg;
  const raw = Array.from({ length: config.boxCount }, (_, i) => {
    if (i) angle += (ground ? -1 : 1) * config.splayDeg[i - 1];
    const rad = (angle * Math.PI) / 180;
    const aim = { x: Math.cos(rad), y: -Math.sin(rad) },
      face = { x: -Math.sin(rad), y: -Math.cos(rad) };
    const along = (from: Point, distance: number) => ({
      x: from.x + distance * face.x,
      y: from.y + distance * face.y,
    });
    const behind = (from: Point) => ({
      x: from.x - model.depthM * aim.x,
      y: from.y - model.depthM * aim.y,
    });
    if (!ground && i === 0) hinge = along(hinge, model.bumper.firstBoxPivotDownM ?? 0);
    const top = ground ? along(hinge, -model.heightM) : hinge;
    const front = along(top, model.heightM / 2),
      bottom = along(top, model.heightM);
    const sourceFace = along(top, model.acousticCenterDownM ?? model.heightM / 2);
    const center = {
      x: sourceFace.x - model.acousticCenterOffsetM * aim.x,
      y: sourceFace.y - model.acousticCenterOffsetM * aim.y,
    };
    const rearTop = behind(top),
      rearBottom = behind(bottom);
    const lowestY = Math.min(top.y, bottom.y, rearTop.y, rearBottom.y);
    const box = {
      top,
      bottom,
      rearTop,
      rearBottom,
      front,
      center,
      angle,
      aim,
      face,
      lowestY,
      belowFloor: lowestY < -EPS,
    };
    hinge = along(hinge, (ground ? -1 : 1) * pivot);
    return box;
  });
  // A ground stack rests on its lowest point: when tilting up puts a rear corner below the
  // floor, the whole stack is lifted so that corner touches the floor (free field, no floor image).
  const lift = ground ? Math.max(0, -Math.min(...raw.map((b) => b.lowestY))) : 0;
  const up = (p: Point) => ({ x: p.x, y: p.y + lift });
  const boxes = lift
    ? raw.map((b) => ({
        ...b,
        top: up(b.top),
        bottom: up(b.bottom),
        rearTop: up(b.rearTop),
        rearBottom: up(b.rearBottom),
        front: up(b.front),
        center: up(b.center),
        lowestY: b.lowestY + lift,
        belowFloor: b.lowestY + lift < -EPS,
      }))
    : raw;
  const weight = model.weightKg * boxes.length + (ground ? 0 : model.bumper.weightKg);
  const lowestY = Math.min(...boxes.map((b) => b.lowestY));
  return {
    boxes,
    weight,
    withinLoad: model.bumper.maxLoadKg === null ? null : weight <= model.bumper.maxLoadKg,
    lowestY,
    /** Vertical distance from the trim reference (bumper bottom) to the lowest point of the array. */
    verticalExtentM: (ground ? 0 : config.trimHeightM) - lowestY,
  };
}

/** Lowest bumper height that keeps a flown array FLOOR_CLEARANCE_M above the floor (rounded up to 1 cm). */
export function minimumTrimHeight(model: SpeakerModel, config: ArrayConfig) {
  if (config.mounting === 'ground') return 0;
  const extent = geometry(model, config).verticalExtentM;
  return Math.ceil((extent + FLOOR_CLEARANCE_M) * 100 - 1e-6) / 100;
}

/** Raises the bumper of a flown array to the minimum height when needed. */
export function withMinimumTrim(model: SpeakerModel, config: ArrayConfig) {
  const minimumM = minimumTrimHeight(model, config);
  const adjusted = config.mounting !== 'ground' && config.trimHeightM < minimumM;
  return {
    config: adjusted ? { ...config, trimHeightM: minimumM } : config,
    adjusted,
    minimumM,
  };
}

export function formatMeters(value: number) {
  return value.toFixed(2).replace('.', ',');
}

/** Error message when a flown array has any box below the floor, otherwise null. */
export function mountingError(model: SpeakerModel, config: ArrayConfig) {
  if (config.mounting === 'ground') return null;
  const index = geometry(model, config).boxes.findIndex((b) => b.belowFloor);
  if (index < 0) return null;
  return `Caixa ${index + 1} abaixo do piso. Altura mínima para ${config.boxCount} caixas: ${formatMeters(minimumTrimHeight(model, config))} m.`;
}

export function listeners(venue: Venue, step = 0.25) {
  if (!(step > 0 && Number.isFinite(step))) throw new Error('Passo inválido.');
  let distance = 0;
  const points: (Point & { distance: number })[] = [];
  for (const segment of venue.audience) {
    const dx = segment.endX - segment.startX,
      dy = segment.endY - segment.startY;
    const length = Math.hypot(dx, dy),
      intervals = Math.ceil(length / step);
    for (let i = 0; i <= intervals; i++) {
      const x = segment.startX + (dx * i) / intervals,
        y = segment.startY + (dy * i) / intervals + venue.listenerHeightM;
      const previous = points.at(-1);
      if (!previous || x !== previous.x || y !== previous.y)
        points.push({ x, y, distance: distance + (length * i) / intervals });
    }
    distance += length;
  }
  return points;
}
export function transverseCenters(layout: Layout) {
  return layout.mode === 'lr'
    ? [-layout.spacingM / 2, layout.spacingM / 2]
    : [0];
}
