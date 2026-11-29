import type { ArrayConfig, Layout, SpeakerModel, Venue } from './types';

export interface Point {
  x: number;
  y: number;
}
export function geometry(model: SpeakerModel, config: ArrayConfig) {
  let top = { x: config.positionX, y: config.trimHeightM },
    angle = config.bumperTiltDeg;
  const boxes = Array.from({ length: config.boxCount }, (_, i) => {
    if (i) angle += config.splayDeg[i - 1];
    const rad = (angle * Math.PI) / 180;
    const aim = { x: Math.cos(rad), y: -Math.sin(rad) },
      face = { x: -Math.sin(rad), y: -Math.cos(rad) };
    const move = (distance: number) => ({
      x: top.x + distance * face.x,
      y: top.y + distance * face.y,
    });
    const front = move(model.heightM / 2),
      bottom = move(model.heightM);
    const center = {
      x: front.x - model.acousticCenterOffsetM * aim.x,
      y: front.y - model.acousticCenterOffsetM * aim.y,
    };
    const box = { top, bottom, front, center, angle, aim, face };
    top = move(model.heightM + model.hingeGapM);
    return box;
  });
  const weight = model.weightKg * boxes.length + model.bumper.weightKg;
  return { boxes, weight, withinLoad: weight <= model.bumper.maxLoadKg };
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
