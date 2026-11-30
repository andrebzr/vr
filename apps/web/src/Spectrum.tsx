import { useEffect, useState } from 'react';
import type { Project } from '@lap/db';
import { listeners } from '@lap/core/geometry';

export function Spectrum({
  project,
  offsetDb,
  metricLabel,
}: {
  project: Project;
  offsetDb: number;
  metricLabel: string;
}) {
  const points = listeners(project.venue),
    [index, setIndex] = useState(0),
    [values, setValues] = useState<number[]>([]),
    [error, setError] = useState('');
  const at = Math.min(index, points.length - 1);
  useEffect(() => {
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
  const min = Math.min(...values),
    max = Math.max(...values);
  return (
    <details>
      <summary>Resposta de frequência no ponto de escuta</summary>
      <label className="field">
        Distância ao longo da plateia · {points[at].distance.toFixed(2)} m
        <input
          type="range"
          value={at}
          min={0}
          max={points.length - 1}
          onChange={(e) => setIndex(Number(e.target.value))}
        />
      </label>
      {error && <p>{error}</p>}
      {values.length > 0 && (
        <>
          <svg
            className="plot"
            viewBox="0 0 640 140"
            preserveAspectRatio="none"
            aria-label="Resposta de frequência"
          >
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              points={values
                .map(
                  (v, i) =>
                    5 +
                    (630 * i) / Math.max(1, values.length - 1) +
                    ',' +
                    (125 - (110 * (v - min)) / Math.max(1, max - min)),
                )
                .join(' ')}
            />
          </svg>
          <small>
            {project.model.bands[0].freqHz}–{project.model.bands.at(-1)?.freqHz}{' '}
            Hz ·{' '}
            {(min + offsetDb).toLocaleString('pt-BR', {
              maximumFractionDigits: 1,
            })}{' '}
            a{' '}
            {(max + offsetDb).toLocaleString('pt-BR', {
              maximumFractionDigits: 1,
            })}{' '}
            dB ({metricLabel})
          </small>
        </>
      )}
    </details>
  );
}
