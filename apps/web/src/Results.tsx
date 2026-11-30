import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { wrap, releaseProxy } from 'comlink';
import { Activity, AudioWaveform, Ruler, Table2, Download } from 'lucide-react';
import { listeners } from '@lap/core/geometry';
import type { Project } from '@lap/db';
import { Panel } from './components/AppShell';
import { DistancePlot } from './DistancePlot';
import { Scene } from './Scene';
import { Spectrum } from './Spectrum';
import type { CoverageWorker } from './worker';

const format = (n: number) =>
  n.toLocaleString('pt-BR', { maximumFractionDigits: 2, useGrouping: false });
export const frequencyName = (f: number) =>
  f > 0
    ? format(f) + ' Hz'
    : 'Banda larga · ' + (f === -1 ? 'A' : f === -2 ? 'ruído rosa' : 'plana');

export function Results({
  project,
  levels,
  frequency,
  metricLabel,
  offsetDb,
  controls,
  error,
}: {
  project: Project;
  levels?: Float64Array;
  frequency: number;
  metricLabel: string;
  offsetDb: number;
  controls: ReactNode;
  error: string;
}) {
  const points = useMemo(() => listeners(project.venue), [project.venue]);
  const [index, setIndex] = useState(0);
  const at = Math.min(index, points.length - 1);
  const other =
    frequency > 0
      ? 0
      : (
          project.model.bands.find((b) => b.freqHz === 1000) ??
          project.model.bands[0]
        ).freqHz;
  const [otherRms, setOther] = useState<Float64Array>();
  const [failure, setFailure] = useState('');
  useEffect(() => {
    setOther(undefined);
    setFailure('');
    const worker = new Worker(new URL('./worker.ts', import.meta.url), {
      type: 'module',
    });
    const api = wrap<CoverageWorker>(worker);
    let active = true;
    void api
      .audienceLevels(project, other)
      .then((values) => {
        if (active) setOther(values);
      })
      .catch((e) => {
        if (active) setFailure(String(e));
      });
    return () => {
      active = false;
      api[releaseProxy]();
      worker.terminate();
    };
  }, [project, other]);
  const comparison = useMemo(
    () =>
      otherRms && {
        levels: otherRms.map((v) => v + offsetDb),
        primary: frequencyName(frequency),
        secondary: frequencyName(other),
      },
    [otherRms, offsetDb, frequency, other],
  );
  const rows =
    levels &&
    points.map((p, i) => [format(p.distance), format(p.y), format(levels[i])]);
  const headings = [
    'Distância (m)',
    'Altura (m)',
    metricLabel + ' (dB) · ' + frequencyName(frequency),
  ];
  function exportCsv() {
    if (!rows) return;
    const text = [headings, ...rows].map((row) => row.join(';')).join('\r\n');
    const url = URL.createObjectURL(
      new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = project.name + '-pontos.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="results-workspace">
      <aside className="panel-stack">
        {controls}
        <Panel title="Pontos da plateia" icon={Table2}>
          <button onClick={exportCsv} disabled={!rows}>
            <Download size={15} />
            Exportar CSV
          </button>
          <div className="points-scroll">
            <table>
              <thead>
                <tr>
                  {['Dist. (m)', 'Alt. (m)', metricLabel + ' (dB)'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows?.map((row, i) => (
                  <tr
                    key={i}
                    aria-selected={i === at}
                    onClick={() => setIndex(i)}
                  >
                    {row.map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </aside>
      <div className="panel-stack">
        <Panel title="SPL × distância" icon={Activity}>
          {levels && comparison ? (
            <>
              <div className="curve-key">
                <span>{comparison.primary}</span>
                <span>{comparison.secondary}</span>
              </div>
              <DistancePlot
                venue={project.venue}
                levels={levels}
                metricLabel={metricLabel}
                comparison={comparison}
              />
            </>
          ) : (
            <p role="status">{error || failure || 'Calculando curvas…'}</p>
          )}
        </Panel>
        <div className="results-listener">
          <Panel title="Vista lateral" icon={Ruler}>
            <Scene
              project={project}
              perspective={false}
              levels={levels}
              listenerIndex={at}
              onListener={setIndex}
            />
            <small>Clique na plateia para selecionar o ponto de escuta.</small>
          </Panel>
          <Panel title="Resposta em frequência" icon={AudioWaveform}>
            <Spectrum
              project={project}
              offsetDb={offsetDb}
              metricLabel={metricLabel}
              index={at}
              onSelect={setIndex}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}
