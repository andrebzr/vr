import type { SpeakerModel } from '@lap/core';
import { runEaseValidation, type ValidationReport } from '@lap/core/validation';
import cases from '../../../packages/core/test/fixtures/reference/ease-gllviewer-v2/cases.json';
import { vr210Full } from '../../../packages/db/src/vr210full';
import { vr210Id } from './vr210full';

export type ValidationRun = { report: ValidationReport; ranAt: Date };

let fallback: SpeakerModel | undefined;
/** VR210FULL from the library when present, otherwise the bundled reference model. */
export function validationModel(library: SpeakerModel[]) {
  return library.find((m) => m.id === vr210Id) ?? (fallback ??= vr210Full());
}

const runs = new Map<string, ValidationRun>();
const key = (model: SpeakerModel) => model.id + '@' + model.version;

/** Runs the EASE GLL Viewer reference suite now and remembers the result. */
export function runReferenceValidation(model: SpeakerModel): ValidationRun {
  const run = { report: runEaseValidation(model, cases), ranAt: new Date() };
  runs.set(key(model), run);
  return run;
}

/** Last run for this model version, if any (does not run the suite). */
export function lastReferenceValidation(model: SpeakerModel) {
  return runs.get(key(model));
}

/** Last run for this model version, running it once when there is none. */
export function cachedReferenceValidation(model: SpeakerModel) {
  return runs.get(key(model)) ?? runReferenceValidation(model);
}

export function formatRunDate(date: Date) {
  return date.toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'medium',
  });
}

/** pt-BR number with one decimal; `signed` adds an explicit + for positive values. */
export function formatValue(value: number, signed = false) {
  const text = Math.abs(value).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (text === '0,0') return text;
  return (value < 0 ? '−' : signed ? '+' : '') + text;
}
