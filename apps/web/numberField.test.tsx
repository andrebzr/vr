import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  NumberField,
  parseFieldNumber,
  stepFieldNumber,
} from './src/components/NumberField';

describe('entrada de valores de engenharia', () => {
  it('aceita vírgula e ponto decimal, inclusive em valores negativos', () => {
    expect(parseFieldNumber('1,65')).toBe(1.65);
    expect(parseFieldNumber('1.65')).toBe(1.65);
    expect(parseFieldNumber('-0,5')).toBe(-0.5);
    expect(parseFieldNumber('0')).toBe(0);
  });

  it('mantém entradas vazias, incompletas ou ambíguas fora do projeto', () => {
    for (const draft of ['', ' ', '-', ',', '.', '1,2.3', '2 m', 'Infinity']) {
      expect(parseFieldNumber(draft), draft).toBeUndefined();
    }
  });

  it('soma e subtrai o passo configurado com precisão decimal', () => {
    expect(stepFieldNumber(0.2, 1, 0.1)).toBe(0.3);
    expect(stepFieldNumber(0.3, -1, 0.1)).toBe(0.2);
    expect(stepFieldNumber(-0.125, 1, 0.25)).toBe(0.125);
    expect(stepFieldNumber(12, -1, 1)).toBe(11);
  });

  it('limita o resultado inclusive quando um passo ultrapassa a extremidade', () => {
    expect(stepFieldNumber(0.25, -1, 0.5, 0, 1)).toBe(0);
    expect(stepFieldNumber(0.75, 1, 0.5, 0, 1)).toBe(1);
    expect(stepFieldNumber(8, 1, 1, 0, 8)).toBe(8);
    expect(stepFieldNumber(0, -1, 1, 0, 8)).toBe(0);
  });

  it('exibe o rótulo, a unidade e o valor inicial com vírgula', () => {
    const html = renderToStaticMarkup(
      <NumberField
        label="Altura do ouvinte"
        unit="m"
        value={1.65}
        min={0}
        max={3}
        step={0.05}
        onChange={() => {}}
      />,
    );
    expect(html).toContain('Altura do ouvinte');
    expect(html).toContain('value="1,65"');
    expect(html).toContain('>m<');
    expect(html).toContain('role="spinbutton"');
    expect(html).toContain('aria-valuemin="0"');
    expect(html).toContain('aria-valuemax="3"');
    expect(html).toContain('aria-valuenow="1.65"');
  });
});
