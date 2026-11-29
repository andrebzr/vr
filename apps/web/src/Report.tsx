import type { Project } from '@lap/db';
import { Scene } from './Scene';
export function Report({
  project,
  levels,
}: {
  project: Project;
  levels?: Float64Array;
}) {
  const { array, model, layout, venue } = project;
  return (
    <article className="print-report">
      <h2>Memorial de configuração</h2>
      <p>
        {model.manufacturer} · {model.model} · versão {model.version}
      </p>
      <Scene project={project} perspective={false} levels={levels} />
      <p>
        {array.boxCount} caixas por array ·{' '}
        {(array.boxCount * model.weightKg + model.bumper.weightKg).toFixed(1)}{' '}
        kg por array com bumper
      </p>
      <p>
        Altura do bumper {array.trimHeightM} m · inclinação{' '}
        {array.bumperTiltDeg}° ·{' '}
        {layout.mode === 'lr'
          ? 'Separação L/R de ' + layout.spacingM + ' m'
          : 'Array único'}
      </p>
      <p>
        Temperatura {venue.temperatureC} °C · umidade {venue.humidityPct}% ·
        ouvinte a {venue.listenerHeightM} m
      </p>
      <p>
        Pontos de içamento cadastrados em relação à frente do bumper (m):{' '}
        {model.bumper.pickupOffsetsM.join(', ')}. A escolha do ponto depende do
        centro de gravidade do conjunto.
      </p>
      <table>
        <thead>
          <tr>
            <th>Caixa</th>
            <th>Ângulo entre caixas</th>
            <th>Mira acumulada</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: array.boxCount }, (_, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>{i ? array.splayDeg[i - 1] + '°' : 'Topo'}</td>
              <td>
                {(
                  array.bumperTiltDeg +
                  array.splayDeg.slice(0, i).reduce((a, b) => a + b, 0)
                ).toFixed(1)}
                °
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}
