import { useEffect, useMemo, useRef } from 'react';
import type { Project } from '@lap/db';
import { coverageZones } from '@lap/core/optimizer';
import { formatMeters } from '@lap/core/geometry';

/** Next allowed splay in the given direction, or the same value at the ends of the list. */
export function stepSplay(allowed: number[], value: number, direction: 1 | -1) {
  const sorted = [...new Set(allowed)].sort((a, b) => a - b);
  const index = sorted.indexOf(value);
  if (index < 0) return sorted.reduce((best, v) => (Math.abs(v - value) < Math.abs(best - value) ? v : best), sorted[0]);
  return sorted[Math.min(sorted.length - 1, Math.max(0, index + direction))];
}

export function zoneText(zone: ReturnType<typeof coverageZones>[number]) {
  return zone ? `Zona ${formatMeters(zone.fromM)}–${formatMeters(zone.toM)} m` : 'Fora da plateia';
}

/**
 * Splay table next to the drawing: a row per box (# | Ângulo | Zona). Clicking a row selects
 * the box in the side view; ↑/↓ and the mouse wheel step the angle through the allowed values.
 */
export function SplayTable({
  project,
  selected,
  onSelect,
  onChange,
  detailed = false,
}: {
  project: Project;
  selected: number | null;
  onSelect: (index: number | null) => void;
  onChange: (splayDeg: number[]) => void;
  detailed?: boolean;
}) {
  const { model, array, venue } = project;
  const zones = useMemo(() => coverageZones(model, array, venue), [model, array, venue]);
  const body = useRef<HTMLTableSectionElement>(null);
  const change = (junction: number, direction: 1 | -1) =>
    onChange(array.splayDeg.map((v, j) => (j === junction ? stepSplay(model.allowedSplayDeg, v, direction) : v)));
  // The wheel must be a non-passive listener so it can stop the page from scrolling.
  const latest = useRef(change);
  latest.current = change;
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-junction]');
      if (!cell) return;
      event.preventDefault();
      latest.current(Number(cell.dataset.junction), event.deltaY < 0 ? 1 : -1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  return (
    <table className="splay-table" aria-label="Tabela de splay">
      <thead>
        <tr>
          <th>#</th>
          <th>Ângulo</th>
          <th>Zona (m)</th>
          {detailed && <th title="Soma das massas das caixas da primeira até esta linha">Massa acumulada (kg)</th>}
        </tr>
      </thead>
      <tbody ref={body}>
        {zones.map((zone, i) => {
          const junction = i - 1;
          const angle = i === 0 ? null : array.splayDeg[junction];
          return (
            <tr
              key={i}
              className={i === selected ? 'selected' : undefined}
              onClick={() => onSelect(i === selected ? null : i)}
              title={zoneText(zone)}
            >
              <td>{i + 1}</td>
              <td>
                {angle === null ? (
                  <span className="splay-fixed" title="Inclinação do bumper">
                    {array.bumperTiltDeg.toLocaleString('pt-BR')}° ({array.mounting === 'ground' ? 'base' : 'bumper'})
                  </span>
                ) : detailed ? (
                  <select aria-label={`Ângulo entre as caixas ${i} e ${i + 1}`} value={angle}
                    onClick={e => e.stopPropagation()} onFocus={() => onSelect(i)}
                    onChange={e => onChange(array.splayDeg.map((v, j) => j === junction ? Number(e.target.value) : v))}>
                    {model.allowedSplayDeg.map(a => <option key={a} value={a}>{a}°</option>)}
                  </select>
                ) : (
                  <span
                    role="spinbutton"
                    tabIndex={0}
                    aria-label={`Ângulo entre as caixas ${i} e ${i + 1}`}
                    aria-valuenow={angle}
                    aria-valuetext={`${angle}°`}
                    data-junction={junction}
                    className="splay-value"
                    onFocus={() => onSelect(i)}
                    onKeyDown={(event) => {
                      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                      event.preventDefault();
                      change(junction, event.key === 'ArrowUp' ? 1 : -1);
                    }}
                  >
                    {angle}°
                  </span>
                )}
              </td>
              <td className={zone ? undefined : 'warn'}>
                {zone ? `${formatMeters(zone.fromM)}–${formatMeters(zone.toM)}` : 'fora da plateia'}
              </td>
              {detailed && <td>{((i + 1) * model.weightKg).toLocaleString('pt-BR')}</td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
