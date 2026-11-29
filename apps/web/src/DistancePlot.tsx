import { useEffect, useRef } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { listeners } from '@lap/core/geometry';
import type { Venue } from '@lap/core';
export function DistancePlot({
  venue,
  levels,
}: {
  venue: Venue;
  levels: Float64Array;
}) {
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const points = listeners(venue);
    const plot = new uPlot(
      {
        width: Math.max(200, element.clientWidth),
        height: 185,
        legend: { show: false },
        scales: { x: { time: false } },
        series: [
          { label: 'Distância' },
          { label: 'SPL', stroke: '#327954', width: 2 },
        ],
        axes: [
          { label: 'Distância na plateia (m)' },
          { label: 'SPL (dB)', size: 55 },
        ],
      },
      [points.map((p) => p.distance), Array.from(levels)],
      element,
    );
    const resize = new ResizeObserver(() =>
      plot.setSize({ width: Math.max(200, element.clientWidth), height: 185 }),
    );
    resize.observe(element);
    return () => {
      resize.disconnect();
      plot.destroy();
    };
  }, [levels, venue]);
  return <div aria-label="SPL por distância" ref={target} />;
}
