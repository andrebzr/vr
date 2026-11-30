import { expect, it } from 'vitest';
import { useProject } from './src/projectStore';

it('preserva a frequência e a métrica ao editar o recinto', () => {
  const initial = useProject.getState();
  try {
    expect(initial.metric).toBe('rms');
    expect(initial.crestFactorDb).toBe(6);
    initial.setFrequency(-1);
    initial.setMetric('peak');
    initial.setCrestFactorDb(9);
    initial.setProject({
      ...initial.project,
      venue: { ...initial.project.venue, temperatureC: 28 },
    });
    expect(useProject.getState()).toMatchObject({
      frequency: -1,
      metric: 'peak',
      crestFactorDb: 9,
      project: { venue: { temperatureC: 28 } },
    });
  } finally {
    useProject.setState(initial);
  }
});
