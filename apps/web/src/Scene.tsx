import { useEffect, useRef } from 'react';
import type { Project } from '@lap/db';
import { geometry, transverseCenters, listeners } from '@lap/core/geometry';

export function Scene({
  project,
  perspective,
  levels,
}: {
  project: Project;
  perspective: boolean;
  levels?: Float64Array;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const draw = () => {
      const width = canvas.clientWidth,
        height = canvas.clientHeight,
        dpr = window.devicePixelRatio;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#182943';
      ctx.fillRect(0, 0, width, height);
      const { model, array, venue, layout } = project,
        boxes = geometry(model, array).boxes;
      const centers = perspective ? transverseCenters(layout) : [0];
      const spacing = layout.mode === 'lr' ? layout.spacingM : 0;
      const far = Math.max(
        ...venue.audience.map((s) => s.endX),
        array.positionX + 1,
      );
      const maxY = Math.max(
        array.trimHeightM,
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
        (height - 86) / (maxY + (perspective ? far * 0.22 : 0) + 1),
      );
      const xy = (x: number, y: number, z = 0) =>
        [
          perspective
            ? (width - (2 * half + far * 0.35) * scale) / 2 +
              (half + z + 0.35 * x) * scale
            : 32 + (x - minX) * scale,
          height - 38 - (y + (perspective ? (far - x) * 0.22 : 0)) * scale,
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
      for (const s of venue.audience) {
        if (perspective) {
          ctx.fillStyle = '#324c6a';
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
            line(xy(x, y, -half), xy(x, y, half), '#637e98', 0.7);
          }
          for (let n = 0; n <= 8; n++) {
            const z = -half + (2 * half * n) / 8;
            line(
              xy(s.startX, s.startY, z),
              xy(s.endX, s.endY, z),
              '#637e98',
              0.7,
            );
          }
          ctx.fillStyle = '#dbe9fb';
          ctx.font = '12px Consolas, monospace';
          for (const [x, y] of [
            [s.startX, s.startY],
            [s.endX, s.endY],
          ]) {
            const [px, py] = xy(x, y, half);
            ctx.fillText(x.toLocaleString('pt-BR') + ' m', px + 3, py + 13);
          }
        } else line(xy(s.startX, s.startY), xy(s.endX, s.endY), '#8ba99a', 3);
      }
      if (!perspective && levels) {
        const points = listeners(venue);
        points.forEach((p, i) => {
          const level = levels[i];
          if (!Number.isFinite(level)) return;
          ctx.fillStyle =
            'hsl(' +
            Math.max(0, Math.min(230, (105 - level) * 5)) +
            ',85%,65%)';
          ctx.beginPath();
          ctx.arc(...xy(p.x, p.y), 2.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      centers.forEach((z, index) => {
        for (const b of boxes) {
          const rear = (p: { x: number; y: number }) =>
            xy(p.x - model.depthM * b.aim.x, p.y - model.depthM * b.aim.y, z);
          const corners = perspective
            ? [
                xy(b.top.x, b.top.y, z - model.widthM / 2),
                xy(b.top.x, b.top.y, z + model.widthM / 2),
                xy(b.bottom.x, b.bottom.y, z + model.widthM / 2),
                xy(b.bottom.x, b.bottom.y, z - model.widthM / 2),
              ]
            : [
                xy(b.top.x, b.top.y),
                rear(b.top),
                rear(b.bottom),
                xy(b.bottom.x, b.bottom.y),
              ];
          ctx.fillStyle = '#b4baff';
          ctx.beginPath();
          ctx.moveTo(...corners[0]);
          corners.slice(1).forEach((p) => ctx.lineTo(...p));
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#182943';
          ctx.stroke();
          if (!perspective)
            line(
              xy(b.front.x, b.front.y),
              xy(b.front.x + far * b.aim.x, b.front.y + far * b.aim.y),
              '#a0b9fe88',
            );
        }
        if (perspective && centers.length === 2) {
          const [x, y] = xy(array.positionX, array.trimHeightM, z);
          ctx.fillStyle = '#edf1ff';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText(index === 0 ? 'L' : 'R', x - 4, y - 8);
        }
      });
      if (perspective && layout.mode === 'lr') {
        const l = xy(array.positionX, array.trimHeightM, centers[0]),
          r = xy(array.positionX, array.trimHeightM, centers[1]);
        line([l[0], l[1] - 25], [r[0], r[1] - 25], '#b4baff');
        ctx.fillStyle = '#edf1ff';
        ctx.textAlign = 'center';
        ctx.fillText(
          layout.spacingM.toLocaleString('pt-BR') + ' m',
          (l[0] + r[0]) / 2,
          l[1] - 30,
        );
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = '#bfd0e3';
      ctx.font = '12px sans-serif';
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
  }, [project, perspective, levels]);
  return (
    <canvas
      ref={ref}
      aria-label={
        perspective ? 'Perspectiva dos arrays' : 'Vista lateral da plateia'
      }
    />
  );
}
