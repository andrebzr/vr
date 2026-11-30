import { useEffect, useState, useMemo } from 'react';
import { LevelPlot } from './DistancePlot';
import type { Project } from '@lap/db';
import { listeners } from '@lap/core/geometry';

export function Spectrum({
  project,
  offsetDb,
  metricLabel,
  index,
  onSelect,
}: {
  project: Project;
  offsetDb: number;
  metricLabel: string;
  index: number;
  onSelect: (index: number) => void;
}) {
  const points = listeners(project.venue),
    [values, setValues] = useState<number[]>([]),
    [error, setError] = useState('');
  const at = Math.min(index, points.length - 1);
  useEffect(() => {
    setValues([]);
    setError('');
    const worker = new Worker(
      new URL('./spectrum.worker.ts', import.meta.url),
      { type: 'module' },
    );
    worker.onmessage = (e) => {
      setValues(e.data);
      setError('');
    };
    worker.onerror = (e) => setError(e.message);
    worker.postMessage({ project, index: at });
    return () => worker.terminate();
  }, [project, at]);
  const x = useMemo(
    () => project.model.bands.map((b) => b.freqHz),
    [project.model],
  );
  const levels = useMemo(
    () => values.map((v) => v + offsetDb),
    [values, offsetDb],
  );
  return (
    <div>
      <label className="field">
        Distância ao longo da plateia ·{' '}
        {points[at].distance.toLocaleString('pt-BR', {
          maximumFractionDigits: 2,
        })}{' '}
        m
        <input
          type="range"
          value={at}
          min={0}
          max={points.length - 1}
          onChange={(e) => onSelect(Number(e.target.value))}
        />
      </label>
      {error && <p>{error}</p>}
      {values.length > 0 && (
        <LevelPlot spectrum x={x} levels={levels} metricLabel={metricLabel} />
      )}
    </div>
  );
}
