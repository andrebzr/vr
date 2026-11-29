import { useEffect, useRef, useState } from 'react';
import type { Project } from '@lap/db';
import { FRONT_ROW_HINT_DEG, defaultAimAllowance, type optimize, type OptimizeScore } from '@lap/core/optimizer';

type Result = ReturnType<typeof optimize>;
const db = (v: number) => v.toFixed(1).replace('.', ',');

/** One click: the core search converges (3 starts, local search until no improvement). */
export function Optimize({
  project,
  apply,
  compact = false,
}: {
  compact?: boolean;
  project: Project;
  apply: (config: Project['array']) => void;
}) {
  const active = useRef<Worker | null>(null);
  const [coherent, setCoherent] = useState(true),
    [slope, setSlope] = useState(0),
    [optimizeTilt, setOptimizeTilt] = useState(true),
    [topAllowance, setTopAllowance] = useState(defaultAimAllowance.topAboveEndDeg),
    [bottomAllowance, setBottomAllowance] = useState(defaultAimAllowance.bottomBeforeStartDeg),
    [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<Result>(),
    [error, setError] = useState('');
  useEffect(() => {
    setResult(undefined);
    setProgress(null);
    return () => active.current?.terminate();
  }, [project, coherent, slope, optimizeTilt, topAllowance, bottomAllowance]);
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
    const worker = new Worker(new URL('./optimizer.worker.ts', import.meta.url), { type: 'module' });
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
      coherent,
      slope,
      optimizeTilt,
      allowance: { topAboveEndDeg: topAllowance, bottomBeforeStartDeg: bottomAllowance },
    });
  }
  const rows: [string, (s: OptimizeScore) => string][] = [
    ['Frente–fundo, banda larga (dB)', (s) => db(s.broadband.spread)],
    ['Frente–fundo, 1–8 kHz (dB)', (s) => db(s.hf.spread)],
    ['Erro RMS, banda larga (dB)', (s) => db(s.broadband.rms)],
    ['Erro RMS, 1–8 kHz (dB)', (s) => db(s.hf.rms)],
    ['Excesso fora da plateia (dB)', (s) => db(s.outside)],
  ];
  return (
    <section className="optimize">
      {!compact && <>
      <h2>Otimizar ângulos</h2>
      <p className="optimize-note">
        Uniformidade em banda larga e em 1–8 kHz, no modo de excitação atual, com penalidade para o palco e acima do fim
        da plateia. Um clique já entrega o resultado final.
      </p>
      <details className="optimize-advanced">
        <summary>Avançado</summary>
        <label>
          <input type="checkbox" checked={coherent} onChange={(e) => setCoherent(e.target.checked)} /> Ângulos coerentes
          (curva em J, salto máximo de 3°, mira dentro da plateia)
        </label>
        <label>
          Caixa de cima: até{' '}
          <input
            type="number"
            min={0}
            max={10}
            step={0.5}
            value={topAllowance}
            disabled={!coherent}
            onChange={(e) => setTopAllowance(Math.max(0, Number(e.target.value)))}
          />
          ° acima do fim da plateia
        </label>
        <label>
          Caixa da base: até{' '}
          <input
            type="number"
            min={0}
            max={10}
            step={0.5}
            value={bottomAllowance}
            disabled={!coherent}
            onChange={(e) => setBottomAllowance(Math.max(0, Number(e.target.value)))}
          />
          ° antes do início da plateia
        </label>
        <label>
          <input type="checkbox" checked={optimizeTilt} onChange={(e) => setOptimizeTilt(e.target.checked)} /> Otimizar
          a inclinação do bumper
        </label>
        <label>
          Alvo frente–fundo (dB){' '}
          <input type="number" step={0.5} value={slope} onChange={(e) => setSlope(Number(e.target.value))} />
        </label>
      </details>
      </>}
      {progress === null ? (
        <button className="primary" onClick={start}>
          Otimizar ângulos
        </button>
      ) : (
        <div className="optimize-progress">
          <progress max={100} value={progress} aria-label="Progresso da otimização" />
          <span>{progress}%</span>
          <button onClick={stop}>Cancelar</button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <table className="optimize-result">
            <thead>
              <tr>
                <th></th>
                <th>Antes</th>
                <th>Depois</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{value(result.before)}</td>
                  <td>{value(result.after)}</td>
                </tr>
              ))}
              <tr>
                <th scope="row">Inclinação do bumper (°)</th>
                <td>{db(project.array.bumperTiltDeg)}</td>
                <td>{db(result.config.bumperTiltDeg)}</td>
              </tr>
              <tr>
                <th scope="row">Ângulos (°)</th>
                <td>{project.array.splayDeg.join(' · ')}</td>
                <td>{result.config.splayDeg.join(' · ')}</td>
              </tr>
            </tbody>
          </table>
          {result.frontRowDeg > FRONT_ROW_HINT_DEG && (
            <p className="warn" role="status">
              Primeiras filas muito abaixo do array: considere front fills ou subir o início da cobertura.
            </p>
          )}
          {result.warnings.map((w) => (
            <p key={w} className="warn" role="status">
              {w}
            </p>
          ))}
          <button className="primary" onClick={() => apply(result.config)}>
            Aplicar
          </button>
        </>
      )}
    </section>
  );
}
