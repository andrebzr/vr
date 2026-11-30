import { useEffect, useRef } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { listeners } from '@lap/core/geometry';
import type { Venue } from '@lap/core';
export function DistancePlot({
  venue,
  levels,
  metricLabel,
}: {
  venue: Venue;
  levels: Float64Array;
  metricLabel: string;
}) {
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const points = listeners(venue);
    const theme = getComputedStyle(element);
    const ink = theme.getPropertyValue('--text-dim').trim();
    const rule = theme.getPropertyValue('--border').trim();
    const accent = theme.getPropertyValue('--accent').trim();
    const axis = {
      stroke: ink,
      grid: { stroke: rule, width: 1 },
      ticks: { stroke: rule, width: 1 },
    };
    const plot = new uPlot(
      {
        width: Math.max(200, element.clientWidth),
        height: element.clientHeight || 185,
        legend: { show: false },
        scales: { x: { time: false } },
        series: [
          { label: 'Distância' },
          { label: metricLabel, stroke: accent, width: 2 },
        ],
        axes: [
          { ...axis, label: 'Distância na plateia (m)' },
          { ...axis, label: metricLabel + ' (dB)', size: 55 },
        ],
      },
      [points.map((p) => p.distance), Array.from(levels)],
      element,
    );
    const resize = new ResizeObserver(() =>
      plot.setSize({
        width: Math.max(200, element.clientWidth),
        height: element.clientHeight || 185,
      }),
    );
    resize.observe(element);
    return () => {
      resize.disconnect();
      plot.destroy();
    };
  }, [levels, venue, metricLabel]);
  return <div aria-label="SPL por distância" ref={target} />;
}
