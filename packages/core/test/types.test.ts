import { describe, expect, it } from 'vitest';
import { generic } from './fixtures/generic';
import {
  arrayConfigSchema,
  layoutSchema,
  speakerModelSchema,
} from '../src/types';

describe('dados do projeto', () => {
  it('aceita o modelo sintético e rejeita dimensões inválidas', () => {
    expect(speakerModelSchema.safeParse(generic).success).toBe(true);
    expect(
      speakerModelSchema.safeParse({ ...generic, heightM: 0 }).success,
    ).toBe(false);
  });
  it('exige um ângulo por junção', () => {
    expect(
      arrayConfigSchema.safeParse({
        modelId: generic.id,
        boxCount: 2,
        trimHeightM: 6,
        positionX: 0,
        bumperTiltDeg: 0,
        splayDeg: [],
      }).success,
    ).toBe(false);
  });
  it('exige separação positiva para o par L/R', () => {
    expect(layoutSchema.safeParse({ mode: 'lr', spacingM: 0 }).success).toBe(
      false,
    );
    expect(layoutSchema.parse({ mode: 'lr', spacingM: 12 })).toEqual({
      mode: 'lr',
      spacingM: 12,
    });
  });
});
