import { useEffect, useRef, useState } from 'react';
import type { Project } from '@lap/db';
import type { optimize } from '../../../packages/core/src/optimizer';
export function Optimize({
  project,
  apply,
}: {
  project: Project;
  apply: (config: Project['array']) => void;
}) {
  const active = useRef<Worker | null>(null);
  const [range, setRange] = useState([1000, 8000]),
    [slope, setSlope] = useState(0),
    [jShape, setJShape] = useState(false),
    [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<ReturnType<typeof optimize>>(),
    [error, setError] = useState('');
  useEffect(() => {
    setResult(undefined);
    setProgress(null);
    return () => active.current?.terminate();
  }, [project, range, slope, jShape]);
  function stop() {
    active.current?.terminate();
    active.current = null;
    setProgress(null);
  }
  function start() {
    stop();
    setProgress(0);
    setResult(undefined);
    setError('');
    const worker = new Worker(
      new URL('./optimizer.worker.ts', import.meta.url),
      { type: 'module' },
    );
    active.current = worker;
    worker.onmessage = ({ data }) => {
      if (data.progress !== undefined) setProgress(data.progress);
      else {
        stop();
        if (data.error) setError(data.error);
        else setResult(data.result);
      }
    };
    worker.onerror = (e) => {
      stop();
      setError(e.message);
    };
    worker.postMessage({
      project,
      low: range[0],
      high: range[1],
      slope,
      jShape,
    });
  }
  return (
    <section>
      <h2>Otimizar ângulos</h2>
      <div className="tools">
        {range.map((f, i) => (
          <label key={i}>
            {i ? 'Até ' : 'De '}
            <select
              value={f}
              onChange={(e) =>
                setRange(
                  range.map((v, k) => (i === k ? Number(e.target.value) : v)),
                )
              }
            >
              {[...new Set([...project.model.bands.map((b) => b.freqHz), f])]
                .sort((a, b) => a - b)
                .map((v) => (
                  <option key={v} value={v}>
                    {v} Hz
                  </option>
                ))}
            </select>
          </label>
        ))}
        <label>
          Alvo frente–fundo (dB){' '}
          <input
            type="number"
            value={slope}
            onChange={(e) => setSlope(Number(e.target.value))}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={jShape}
            onChange={(e) => setJShape(e.target.checked)}
          />{' '}
          Curva em J
        </label>
      </div>
      {progress === null ? (
        <button disabled={range[0] > range[1]} onClick={start}>
          Otimizar
        </button>
      ) : (
        <>
          <progress max={100} value={progress} />
          <button onClick={stop}>Cancelar</button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {result && (
        <p>
          Erro RMS de {result.before.rms.toFixed(2)} para{' '}
          {result.after.rms.toFixed(2)} dB.{' '}
          <button onClick={() => apply(result.config)}>Aplicar ângulos</button>
        </p>
      )}
    </section>
  );
}
