import { useEffect, useRef, useMemo } from 'react';
import uPlot from 'uplot';
import 'uplot/dist/uPlot.min.css';
import { listeners } from '@lap/core/geometry';
import type { Venue } from '@lap/core';
export function DistancePlot({
  venue,
  levels,
  metricLabel,
  comparison,
}: {
  venue: Venue;
  levels: Float64Array;
  metricLabel: string;
  comparison?: { levels: Float64Array; primary: string; secondary: string };
}) {
  const x = useMemo(() => listeners(venue).map((p) => p.distance), [venue]);
  return (
    <LevelPlot
      x={x}
      levels={levels}
      metricLabel={metricLabel}
      comparison={comparison}
    />
  );
}

export function LevelPlot({
  x,
  levels,
  metricLabel,
  comparison,
  spectrum = false,
}: {
  x: number[];
  levels: Float64Array | number[];
  metricLabel: string;
  spectrum?: boolean;
  comparison?: { levels: Float64Array; primary: string; secondary: string };
}) {
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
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
        scales: { x: { time: false, distr: spectrum ? 3 : 1, log: 2 } },
        series: [
          { label: spectrum ? 'Frequência' : 'Distância' },
          {
            label: comparison?.primary ?? metricLabel,
            stroke: accent,
            width: 2,
          },
          ...(comparison
            ? [
                {
                  label: comparison.secondary,
                  stroke: theme.getPropertyValue('--warn').trim(),
                  width: 2,
                },
              ]
            : []),
        ],
        axes: [
          {
            ...axis,
            label: spectrum ? 'Frequência (Hz)' : 'Distância na plateia (m)',
          },
          { ...axis, label: metricLabel + ' (dB)', size: 55 },
        ],
      },
      [
        x,
        Array.from(levels),
        ...(comparison ? [Array.from(comparison.levels)] : []),
      ],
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
  }, [levels, x, metricLabel, comparison, spectrum]);
  return (
    <div
      aria-label={spectrum ? 'Resposta de frequência' : 'SPL por distância'}
      ref={target}
    />
  );
}
