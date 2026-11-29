import { useEffect, useState } from 'react';
import type { Project } from '@lap/db';
import type { SpeakerModel } from '@lap/core';
import { ENGINE_VERSION } from '@lap/core/acoustics';
import { formatMeters, geometry } from '@lap/core/geometry';
import { Scene } from './Scene';
import { describeCalculation } from './arrayGuard';
import {
  cachedReferenceValidation,
  formatRunDate,
  validationModel,
  type ValidationRun,
} from './referenceValidation';

/** Reference validation for the report: runs once per model version, after the first paint. */
function useValidationSummary(models: SpeakerModel[]) {
  const [state, setState] = useState<ValidationRun | string>();
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      try {
        const run = cachedReferenceValidation(validationModel(models));
        if (active) setState(run);
      } catch (e) {
        if (active) setState(e instanceof Error ? e.message : String(e));
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [models]);
  return state;
}

export function Report({
  project,
  levels,
  models,
}: {
  project: Project;
  levels?: Float64Array;
  models: SpeakerModel[];
}) {
  const { array, model, layout, venue, calculation } = project;
  const ground = array.mounting === 'ground';
  const rig = geometry(model, array);
  const calc = describeCalculation(calculation);
  const validation = useValidationSummary(models);
  return (
    <article className="print-report">
      <h2>Memorial de configuração</h2>
      <p>
        {model.manufacturer} · {model.model} · versão {model.version}
      </p>
      <Scene project={project} perspective={false} levels={levels} />
      <p>
        {array.boxCount} caixas por array ·{' '}
        {rig.weight.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg
        por array{ground ? '' : ' com bumper'}
      </p>
      <p>
        {ground
          ? 'Empilhado no chão'
          : 'Suspenso · altura do bumper ' +
            formatMeters(array.trimHeightM) +
            ' m'}{' '}
        · inclinação {ground ? 'da base' : 'do bumper'} {array.bumperTiltDeg}° ·{' '}
        {layout.mode === 'lr'
          ? 'Separação L/R de ' + layout.spacingM + ' m'
          : 'Array único'}
      </p>
      <p>
        Temperatura {venue.temperatureC} °C · umidade {venue.humidityPct}% ·
        ouvinte a {venue.listenerHeightM} m
      </p>
      <p>
        Condições de cálculo: excitação {calc.excitation} · fontes{' '}
        {calc.sources} · versão do motor {ENGINE_VERSION}
      </p>
      <p data-testid="report-validation">
        {validation === undefined
          ? 'Motor validado: verificando casos de referência…'
          : typeof validation === 'string'
            ? 'Validação do motor indisponível: ' + validation
            : 'Motor validado: ' +
              validation.report.passed +
              '/' +
              validation.report.total +
              ' casos com VR210FULL v' + validation.report.modelVersion + ' (referência: ' +
              validation.report.source +
              ') · versão do motor ' +
              validation.report.engineVersion +
              ' · executado em ' +
              formatRunDate(validation.ranAt)}
      </p>
      {!ground && (
        <p>
          Pontos de içamento cadastrados em relação à frente do bumper (m):{' '}
          {model.bumper.pickupOffsetsM.join(', ')}. A escolha do ponto depende
          do centro de gravidade do conjunto.
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>Caixa</th>
            <th>Ângulo entre caixas</th>
            <th>Mira acumulada</th>
          </tr>
        </thead>
        <tbody>
          {rig.boxes.map((b, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>
                {i ? array.splayDeg[i - 1] + '°' : ground ? 'Base' : 'Topo'}
              </td>
              <td>{b.angle.toFixed(1)}°</td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}
