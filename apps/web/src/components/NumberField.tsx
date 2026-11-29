import { ChevronDown, ChevronUp } from 'lucide-react';
import { useId, useState } from 'react';
import './number-field.css';
import { Input } from './ui/input';

export function parseFieldNumber(text: string): number | undefined {
  const clean = text.trim();
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(clean)) return undefined;
  const value = Number(clean.replace(',', '.'));
  return Number.isFinite(value) ? value : undefined;
}

export function stepFieldNumber(
  value: number,
  direction: 1 | -1,
  step: number,
  min = -Infinity,
  max = Infinity,
) {
  return Math.min(
    max,
    Math.max(min, Number((value + direction * step).toPrecision(15))),
  );
}

type NumberFieldProps = {
  label: string;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  commitOnBlur?: boolean;
  min?: number;
  max?: number;
  step?: number | 'any';
  disabled?: boolean;
  /** Helper text under the field (e.g. why it is disabled or its lower limit). */
  hint?: string;
  hintTone?: 'dim' | 'warn';
};

const format = (n: number) => String(n).replace('.', ',');

export function NumberField({
  label,
  value,
  onChange,
  unit,
  commitOnBlur = false,
  min,
  max,
  step = 'any',
  disabled = false,
  hint,
  hintTone = 'dim',
}: NumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const suffix = label.match(/ \(([^()]+)\)$/);
  const name = suffix ? label.slice(0, suffix.index) : label;
  const symbol = unit ?? suffix?.[1];
  const accessibleName = symbol ? name + ' (' + symbol + ')' : name;
  const text = draft ?? format(value);
  const parsed = parseFieldNumber(text);
  const delta = typeof step === 'number' ? step : symbol ? 0.1 : 1;
  function validation(n: number | undefined) {
    if (n === undefined) return 'Informe um número.';
    if (min !== undefined && n < min) return 'Mínimo: ' + format(min) + '.';
    if (max !== undefined && n > max) return 'Máximo: ' + format(max) + '.';
    if (step === 1 && !Number.isInteger(n)) return 'Use um número inteiro.';
    return '';
  }
  const error = disabled ? '' : validation(parsed);
  function commit() {
    if (commitOnBlur && parsed !== undefined && !error && parsed !== value)
      onChange(parsed);
    setDraft(null);
  }
  function move(direction: 1 | -1, fast: boolean) {
    const next = stepFieldNumber(
      parsed !== undefined && !error ? parsed : value,
      direction,
      delta * (fast ? 10 : 1),
      min,
      max,
    );
    setDraft(null);
    if (next !== value) onChange(next);
  }
  return (
    <div className="field number-field">
      <label htmlFor={id}>{name}</label>
      <div className="number-control">
        <Input
          id={id}
          type="text"
          inputMode={step === 1 ? 'numeric' : 'decimal'}
          role="spinbutton"
          aria-label={accessibleName}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={parsed !== undefined && !error ? parsed : value}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? id + '-error' : hint ? id + '-hint' : undefined
          }
          disabled={disabled}
          value={text}
          onBlur={commit}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            const n = parseFieldNumber(raw);
            if (
              !commitOnBlur &&
              n !== undefined &&
              !validation(n) &&
              n !== value
            )
              onChange(n);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
            if (e.key === 'Escape') setDraft(null);
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              move(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey);
            }
          }}
        />
        {symbol && (
          <span className="number-unit" aria-hidden="true">
            {symbol}
          </span>
        )}
        <span className="number-steppers">
          <button
            type="button"
            aria-label={'Aumentar ' + name}
            disabled={disabled || (max !== undefined && value >= max)}
            onClick={(e) => move(1, e.shiftKey)}
          >
            <ChevronUp aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={'Diminuir ' + name}
            disabled={disabled || (min !== undefined && value <= min)}
            onClick={(e) => move(-1, e.shiftKey)}
          >
            <ChevronDown aria-hidden="true" />
          </button>
        </span>
      </div>
      {error && (
        <small id={id + '-error'} className="number-error">
          {error}
        </small>
      )}
      {hint && !error && (
        <small
          id={id + '-hint'}
          className="number-hint"
          data-tone={hintTone}
          role={hintTone === 'warn' ? 'status' : undefined}
        >
          {hint}
        </small>
      )}
    </div>
  );
}
