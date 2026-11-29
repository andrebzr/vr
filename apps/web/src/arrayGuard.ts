import type { Project } from '@lap/db';
import type { CalculationOptions } from '@lap/core';
import { formatMeters, withMinimumTrim } from '@lap/core/geometry';

/** Notice shown when the bumper is raised to keep a flown array above the floor. */
export function minimumTrimNotice(boxCount: number, minimumM: number) {
  return `Altura mínima para ${boxCount} caixas: ${formatMeters(minimumM)} m`;
}

/**
 * Bumper lock: a flown array never goes below the minimum trim height
 * (vertical extent + floor clearance). Returns the project with the trim raised
 * when needed and the notice to show, or `null` when nothing changed.
 */
export function guardTrim(project: Project): {
  project: Project;
  notice: string | null;
} {
  const { config, adjusted, minimumM } = withMinimumTrim(
    project.model,
    project.array,
  );
  if (!adjusted) return { project, notice: null };
  return {
    project: { ...project, array: config },
    notice: minimumTrimNotice(config.boxCount, minimumM),
  };
}

const volts = (v: number) =>
  v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' V';

/** Short pt-BR description of the excitation and source model (status bar, report). */
export function describeCalculation(calc: CalculationOptions) {
  const excitation =
    calc.excitation === 'maxSpl'
      ? 'SPL máximo (EASE)'
      : calc.excitation === 'voltage'
        ? 'Tensão ' + volts(calc.voltageV)
        : 'Relativo';
  const sources =
    calc.sourceMode === 'ease'
      ? 'Compatível EASE (1 fonte/caixa)'
      : 'Realista (sub-fontes)';
  return { excitation, sources };
}
