import { useEffect, useRef, type MouseEvent } from 'react';
import type { SideField } from './worker';
import type { Project } from '@lap/db';
import { geometry, transverseCenters, listeners } from '@lap/core/geometry';

export function Scene({
  project,
  perspective,
  levels,
  field,
  upper,
  range = 30,
  selected = null,
  onSelect,
  listenerIndex,
  onListener,
}: {
  project: Project;
  perspective: boolean;
  levels?: Float64Array;
  field?: SideField;
  upper?: number;
  range?: number;
  listenerIndex?: number;
  onListener?: (index: number) => void;
  /** Index of the highlighted box (shared with the splay table). */
  selected?: number | null;
  onSelect?: (index: number | null) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const listenerPixels = useRef<(readonly [number, number])[]>([]);
  // Screen polygons of the boxes in the side view, for click hit-testing.
  const shapes = useRef<(readonly [number, number])[][]>([]);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const theme = getComputedStyle(canvas);
    const color = (name: string) => theme.getPropertyValue(name).trim();
    const draw = () => {
      const width = canvas.clientWidth,
        height = canvas.clientHeight,
        dpr = window.devicePixelRatio;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = color('--scene-bg');
      ctx.fillRect(0, 0, width, height);
      // Screen-space drafting grid; the dimensions below use the project scale.
      ctx.strokeStyle = color('--scene-guide');
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (let x = 16; x < width; x += 32) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 16; y < height; y += 32) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
      const { model, array, venue, layout } = project,
        rig = geometry(model, array),
        boxes = rig.boxes,
        ground = array.mounting === 'ground';
      const topY = Math.max(
        ...boxes.flatMap((b) => [
          b.top.y,
          b.bottom.y,
          b.rearTop.y,
          b.rearBottom.y,
        ]),
      );
      // Flown: bumper reference at the trim height. Ground: top of the stack.
      const hangY = ground ? topY : array.trimHeightM;
      // Show boxes that fall below the floor instead of cropping them.
      const baseY = Math.min(0, rig.lowestY);
      const centers = perspective ? transverseCenters(layout) : [0];
      const spacing = layout.mode === 'lr' ? layout.spacingM : 0;
      const far = Math.max(
        ...venue.audience.map((s) => s.endX),
        array.positionX + 1,
      );
      const maxY = Math.max(
        !perspective && field ? field.top : 0,
        hangY,
        topY,
        ...venue.audience.map(
          (s) => Math.max(s.startY, s.endY) + venue.listenerHeightM,
        ),
      );
      const minX = Math.min(
        -2,
        array.positionX - model.depthM,
        ...venue.audience.map((s) => s.startX),
      );
      const half = Math.max(4, spacing / 2 + 2);
      const scale = Math.min(
        (width - 64) / (perspective ? 2 * half + far * 0.35 : far - minX),
        (height - 86) / (maxY - baseY + (perspective ? far * 0.22 : 0) + 1),
      );
      const xy = (x: number, y: number, z = 0) =>
        [
          perspective
            ? (width - (2 * half + far * 0.35) * scale) / 2 +
              (half + z + 0.35 * x) * scale
            : 32 + (x - minX) * scale,
          height -
            38 -
            (y - baseY + (perspective ? (far - x) * 0.22 : 0)) * scale,
        ] as const;
      function line(
        a: readonly [number, number],
        b: readonly [number, number],
        color: string,
        w = 1,
      ) {
        ctx!.strokeStyle = color;
        ctx!.lineWidth = w;
        ctx!.beginPath();
        ctx!.moveTo(...a);
        ctx!.lineTo(...b);
        ctx!.stroke();
      }
      const floorY = xy(0, 0)[1];
      if (!perspective) {
        if (field && upper !== undefined) {
          const cellWidth = (field.right - field.left) / field.columns,
            cellHeight = field.top / field.rows;
          field.values.forEach((level, i) => {
            const x = field.left + (i % field.columns) * cellWidth;
            const y = field.top - Math.floor(i / field.columns) * cellHeight;
            const hue = 240 * Math.max(0, Math.min(1, (upper - level) / range));
            ctx.fillStyle = 'hsl(' + hue + ' 85% 48%)';
            ctx.fillRect(
              ...xy(x, y),
              cellWidth * scale + 0.5,
              cellHeight * scale + 0.5,
            );
          });
        }
        // Floor (y = 0): shaded ground below and a clear reference line.
        ctx.fillStyle = color('--scene-floor');
        ctx.fillRect(0, floorY, width, height - floorY);
        line([0, floorY], [width, floorY], color('--scene-floor-line'), 1.5);
        ctx.fillStyle = color('--scene-floor-line');
        ctx.font = '11px ' + color('--font-ui');
        ctx.textAlign = 'right';
        ctx.fillText('Piso · 0 m', width - 12, floorY + 14);
        ctx.textAlign = 'left';
      }
      for (const s of venue.audience) {
        if (perspective) {
          ctx.fillStyle = color('--scene-floor');
          ctx.beginPath();
          const corners = [
            xy(s.startX, s.startY, -half),
            xy(s.startX, s.startY, half),
            xy(s.endX, s.endY, half),
            xy(s.endX, s.endY, -half),
          ];
          ctx.moveTo(...corners[0]);
          corners.slice(1).forEach((p) => ctx.lineTo(...p));
          ctx.closePath();
          ctx.fill();
          for (let n = 0; n <= 10; n++) {
            const t = n / 10,
              x = s.startX + (s.endX - s.startX) * t,
              y = s.startY + (s.endY - s.startY) * t;
            line(xy(x, y, -half), xy(x, y, half), color('--scene-grid'), 0.7);
          }
          for (let n = 0; n <= 8; n++) {
            const z = -half + (2 * half * n) / 8;
            line(
              xy(s.startX, s.startY, z),
              xy(s.endX, s.endY, z),
              color('--scene-grid'),
              0.7,
            );
          }
          ctx.fillStyle = color('--text');
          ctx.font = '12px ' + color('--font-mono');
          for (const [x, y] of [
            [s.startX, s.startY],
            [s.endX, s.endY],
          ]) {
            const [px, py] = xy(x, y, half);
            ctx.fillText(x.toLocaleString('pt-BR') + ' m', px + 3, py + 13);
          }
        } else
          line(
            xy(s.startX, s.startY),
            xy(s.endX, s.endY),
            color('--scene-grid'),
            3,
          );
      }
      if (!perspective && levels) {
        const points = listeners(venue);
        if (onListener)
          listenerPixels.current = points.map((p) => xy(p.x, p.y));
        points.forEach((p, i) => {
          const level = levels[i];
          if (!Number.isFinite(level)) return;
          ctx.fillStyle = color(i === listenerIndex ? '--accent' : '--text');
          ctx.beginPath();
          ctx.arc(
            ...xy(p.x, p.y),
            i === listenerIndex ? 6 : 2.5,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        });
      }
      centers.forEach((z, index) => {
        if (perspective && !ground) {
          ctx.setLineDash([3, 5]);
          line(
            xy(array.positionX, array.trimHeightM, z),
            xy(array.positionX, 0, z),
            color('--scene-grid'),
          );
          ctx.setLineDash([]);
        }
        if (!perspective) shapes.current = [];
        for (const [bi, b] of boxes.entries()) {
          const isSelected = bi === selected;
          const corners = perspective
            ? [
                xy(b.top.x, b.top.y, z - model.widthM / 2),
                xy(b.top.x, b.top.y, z + model.widthM / 2),
                xy(b.bottom.x, b.bottom.y, z + model.widthM / 2),
                xy(b.bottom.x, b.bottom.y, z - model.widthM / 2),
              ]
            : [
                xy(b.top.x, b.top.y),
                xy(b.rearTop.x, b.rearTop.y),
                xy(b.rearBottom.x, b.rearBottom.y),
                xy(b.bottom.x, b.bottom.y),
              ];
          if (!perspective) shapes.current.push(corners);
          ctx.fillStyle = color(
            b.belowFloor
              ? '--bad'
              : isSelected
                ? '--accent'
                : '--scene-cabinet',
          );
          ctx.beginPath();
          ctx.moveTo(...corners[0]);
          corners.slice(1).forEach((p) => ctx.lineTo(...p));
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = color('--scene-bg');
          ctx.stroke();
          if (perspective) {
            const sideZ = z - model.widthM / 2;
            const insetX = model.depthM * b.aim.x;
            const insetY = model.depthM * b.aim.y;
            ctx.beginPath();
            ctx.moveTo(...xy(b.top.x, b.top.y, sideZ));
            ctx.lineTo(...xy(b.top.x - insetX, b.top.y - insetY, sideZ));
            ctx.lineTo(...xy(b.bottom.x - insetX, b.bottom.y - insetY, sideZ));
            ctx.lineTo(...xy(b.bottom.x, b.bottom.y, sideZ));
            ctx.closePath();
            ctx.fillStyle = color(b.belowFloor ? '--bad' : '--scene-side');
            ctx.fill();
            ctx.stroke();
          }
          if (!perspective) {
            // Aim axis: thin line from the acoustic centre along the box axis,
            // clipped at the floor.
            const reach =
              Math.max(1, far - b.center.x) / Math.max(0.1, b.aim.x);
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, 0, width, floorY);
            ctx.clip();
            line(
              xy(b.center.x, b.center.y),
              xy(b.center.x + reach * b.aim.x, b.center.y + reach * b.aim.y),
              color(isSelected ? '--accent' : '--scene-axis'),
              isSelected ? 2 : 0.75,
            );
            ctx.restore();
          }
        }
        if (perspective && centers.length === 2) {
          const [x, y] = xy(array.positionX, hangY, z);
          ctx.fillStyle = color('--text');
          ctx.font = '600 14px ' + color('--font-mono');
          ctx.fillText(index === 0 ? 'L' : 'R', x - 4, y - 8);
        }
      });
      if (perspective && layout.mode === 'lr') {
        const l = xy(array.positionX, hangY, centers[0]),
          r = xy(array.positionX, hangY, centers[1]);
        line([l[0], l[1] - 25], [r[0], r[1] - 25], color('--scene-cabinet'));
        for (const [x, y] of [l, r]) {
          line([x, y - 29], [x, y - 21], color('--scene-cabinet'));
        }
        ctx.fillStyle = color('--text');
        ctx.textAlign = 'center';
        ctx.fillText(
          layout.spacingM.toLocaleString('pt-BR') + ' m',
          (l[0] + r[0]) / 2,
          l[1] - 30,
        );
        ctx.textAlign = 'left';
      }
      const sunk = boxes.findIndex((b) => b.belowFloor);
      if (sunk >= 0) {
        ctx.fillStyle = color('--bad');
        ctx.font = '600 12px ' + color('--font-ui');
        ctx.fillText('Caixa ' + (sunk + 1) + ' abaixo do piso', 18, 22);
      }
      ctx.fillStyle = color('--text-dim');
      ctx.font = '12px ' + color('--font-ui');
      ctx.fillText(
        perspective
          ? 'Perspectiva vista da plateia'
          : 'Corte vertical · metros',
        18,
        height - 12,
      );
    };
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    draw();
    window.addEventListener('beforeprint', draw);
    return () => {
      observer.disconnect();
      window.removeEventListener('beforeprint', draw);
    };
  }, [
    project,
    perspective,
    levels,
    selected,
    field,
    upper,
    range,
    listenerIndex,
    onListener,
  ]);
  const pick = (event: MouseEvent<HTMLCanvasElement>) => {
    if ((!onSelect && !onListener) || perspective) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left,
      y = event.clientY - rect.top;
    if (onListener && levels && listenerPixels.current.length) {
      let nearest = 0,
        distance = Infinity;
      listenerPixels.current.forEach(([px, py], index) => {
        const d = Math.hypot(px - x, py - y);
        if (d < distance) {
          distance = d;
          nearest = index;
        }
      });
      onListener(nearest);
      return;
    }
    // Ray casting point-in-polygon on the drawn box outlines.
    const inside = (poly: (readonly [number, number])[]) => {
      let hit = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i],
          [xj, yj] = poly[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
          hit = !hit;
      }
      return hit;
    };
    const index = shapes.current.findIndex(inside);
    onSelect?.(index >= 0 ? index : null);
  };
  return (
    <canvas
      ref={ref}
      onClick={pick}
      style={
        (onSelect || onListener) && !perspective
          ? { cursor: 'pointer' }
          : undefined
      }
      aria-label={
        perspective ? 'Perspectiva dos arrays' : 'Vista lateral da plateia'
      }
    />
  );
}
