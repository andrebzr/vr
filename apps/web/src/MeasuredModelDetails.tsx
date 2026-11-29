import type { SpeakerModel } from '@lap/core';

const format = (value: number) =>
  value.toLocaleString('pt-BR', { maximumFractionDigits: 6 });

export function MeasuredModelDetails({ model }: { model: SpeakerModel }) {
  const { bumper, measurement, onAxisResponse } = model;
  const dimensions = bumper.dimensionsM;
  const entries: [string, string | undefined][] = [
    ['Estrutura de suspensão', bumper.name],
    [
      'Dimensões da estrutura (L × P × A)',
      dimensions &&
        [dimensions.width, dimensions.depth, dimensions.height]
          .map(format)
          .join(' × ') + ' m',
    ],
    [
      'Primeiro pivô abaixo do frame',
      bumper.firstBoxPivotDownM != null
        ? format(bumper.firstBoxPivotDownM) + ' m'
        : undefined,
    ],
    [
      'Distância entre pivôs',
      model.pivotSpacingM != null
        ? format(model.pivotSpacingM) + ' m'
        : undefined,
    ],
    [
      'Centro de massa do frame (recuo)',
      bumper.centerOfMassDepthM != null
        ? format(bumper.centerOfMassDepthM) + ' m'
        : undefined,
    ],
    [
      'Centro de massa da caixa (recuo × descida)',
      model.centerOfMassM &&
        [model.centerOfMassM.depth, model.centerOfMassM.down]
          .map(format)
          .join(' × ') + ' m',
    ],
    [
      'Centro acústico abaixo do pivô',
      model.acousticCenterDownM != null
        ? format(model.acousticCenterDownM) + ' m'
        : undefined,
    ],
    ['Referência da sensibilidade', model.sensitivityRef],
    [
      'Impedância nominal',
      model.nominalImpedanceOhm != null
        ? format(model.nominalImpedanceOhm) + ' Ω'
        : undefined,
    ],
    [
      'Faixa nominal',
      model.bandwidthHz && model.bandwidthHz.map(format).join(' – ') + ' Hz',
    ],
    [
      'Abertura nominal (H × V)',
      model.nominalCoverageDeg &&
        [model.nominalCoverageDeg.horizontal, model.nominalCoverageDeg.vertical]
          .map(format)
          .join('° × ') + '°',
    ],
    [
      'Medição',
      measurement &&
        [
          format(measurement.voltageV) + ' V',
          format(measurement.distanceM) + ' m',
          format(measurement.temperatureC) + ' °C',
          format(measurement.humidityPct) + '% UR',
          format(measurement.pressureKPa) + ' kPa',
        ].join(' · '),
    ],
    [
      'Atraso no eixo',
      measurement && format(measurement.onAxisDelayS * 1000) + ' ms',
    ],
  ];
  return (
    <>
      {model.warnings?.length ? (
        <section aria-label="Avisos do modelo">
          <h3>Avisos do modelo</h3>
          <ul>
            {model.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {entries.some(([, value]) => value !== undefined) && (
        <details>
          <summary>
            Dados de suspensão e medição{bumper.name && ' · ' + bumper.name}
          </summary>
          <dl className="gll-reference">
            {entries.map(
              ([label, value]) =>
                value !== undefined && (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ),
            )}
          </dl>
        </details>
      )}
      {onAxisResponse?.length ? (
        <details>
          <summary>Resposta no eixo · {onAxisResponse.length} pontos</summary>
          <table>
            <thead>
              <tr>
                <th>Frequência (Hz)</th>
                <th>Nível (dB SPL)</th>
                <th>Fase envolta (rad)</th>
              </tr>
            </thead>
            <tbody>
              {onAxisResponse.map((point) => (
                <tr key={point.freqHz}>
                  <td>{format(point.freqHz)}</td>
                  <td>{format(point.levelDb)}</td>
                  <td>{format(point.phaseRad)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ) : null}
    </>
  );
}
