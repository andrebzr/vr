import { expect, it } from 'vitest';
import { useProject } from './src/projectStore';

it('preserva a frequência e a métrica ao editar o recinto', () => {
  const initial = useProject.getState();
  try {
    initial.setFrequency(-1);
    initial.setProject({
      ...initial.project,
      venue: { ...initial.project.venue, temperatureC: 28 },
    });
    expect(useProject.getState()).toMatchObject({
      frequency: -1,
      metric: 'spl',
      project: { venue: { temperatureC: 28 } },
    });
  } finally {
    useProject.setState(initial);
  }
});
