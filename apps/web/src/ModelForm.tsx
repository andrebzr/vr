import { useState } from 'react';
import type { SpeakerModel } from '@lap/core';
export function ModelForm({
  text,
  change,
}: {
  text: string;
  change: (v: string) => void;
}) {
  const [bandIndex, setBandIndex] = useState(0);
  let m: SpeakerModel;
  try {
    m = JSON.parse(text);
    if (!m?.bumper || !Array.isArray(m.bands)) return null;
  } catch {
    return null;
  }
  function update(patch: Partial<SpeakerModel>) {
    change(JSON.stringify({ ...m, ...patch }, null, 2));
  }
  const physical = {
    heightM: 'Altura (m)',
    widthM: 'Largura (m)',
    depthM: 'Profundidade (m)',
    weightKg: 'Peso (kg)',
    maxBoxesPerArray: 'Limite de caixas',
    hingeGapM: 'Folga frontal (m)',
    acousticCenterOffsetM: 'Recuo acústico (m)',
    sensitivityDb: 'Sensibilidade (dB)',
    maxSplDb: 'SPL máximo (dB)',
  };
  const index = Math.min(bandIndex, m.bands.length - 1),
    band = m.bands[index];
  return (
    <>
      <div className="tools">
        <label>
          Fabricante{' '}
          <input
            value={m.manufacturer ?? ''}
            onChange={(e) => update({ manufacturer: e.target.value })}
          />
        </label>
        <label>
          Modelo{' '}
          <input
            value={m.model ?? ''}
            onChange={(e) => update({ model: e.target.value })}
          />
        </label>
      </div>
      <div className="model-fields">
        {(Object.keys(physical) as (keyof typeof physical)[]).map((k) => (
          <label className="field" key={k}>
            {physical[k]}
            <input
              type="number"
              step="any"
              value={m[k] ?? ''}
              onChange={(e) => update({ [k]: e.target.valueAsNumber })}
            />
          </label>
        ))}
        <label className="field">
          Peso do bumper (kg)
          <input
            type="number"
            value={m.bumper.weightKg ?? ''}
            onChange={(e) =>
              update({
                bumper: { ...m.bumper, weightKg: e.target.valueAsNumber },
              })
            }
          />
        </label>
        <label className="field">
          Carga máxima (kg)
          <input
            type="number"
            value={m.bumper.maxLoadKg ?? ''}
            onChange={(e) =>
              update({
                bumper: { ...m.bumper, maxLoadKg: e.target.valueAsNumber },
              })
            }
          />
        </label>
      </div>
      {band && Array.isArray(band.verticalPolar) && (
        <div>
          <label>
            Polar vertical{' '}
            <select
              value={index}
              onChange={(e) => setBandIndex(Number(e.target.value))}
            >
              {m.bands.map((b, i) => (
                <option key={i} value={i}>
                  {b.freqHz} Hz
                </option>
              ))}
            </select>
          </label>
          <svg
            width="220"
            height="200"
            viewBox="-110 -100 220 200"
            role="img"
            aria-label="Polar vertical, eixo para a direita, anéis de 10 dB"
          >
            {[20, 40, 60, 80].map((r) => (
              <circle key={r} r={r} fill="none" stroke="#b8c6bc" />
            ))}
            <path d="M-85 0H85 M0 -85V85" stroke="#b8c6bc" />
            <polyline
              stroke="#286b48"
              fill="none"
              strokeWidth="2"
              points={band.verticalPolar
                .map((p) => {
                  const r = Math.max(0, 80 + 2 * p.levelDb),
                    a = (Math.PI * p.angleDeg) / 180;
                  return r * Math.cos(a) + ',' + r * Math.sin(a);
                })
                .join(' ')}
            />
          </svg>
        </div>
      )}
    </>
  );
}
