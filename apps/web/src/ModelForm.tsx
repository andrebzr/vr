import { useState } from 'react';
import { Speaker } from 'lucide-react';
import { speakerModelSchema, type SpeakerModel } from '@lap/core';
import { db } from '@lap/db';
import { importMeasurements } from '@lap/db/csv';
import { legacyVr210Id, vr210Reference } from './vr210full';
import { MeasuredModelDetails } from './MeasuredModelDetails';
import {
  draftFrom,
  emptyBand,
  modelFrom,
  physicalFields,
  type Draft,
  type BandDraft,
} from './manualModel';

function TextField({
  label,
  value,
  change,
  numeric = false,
  placeholder,
}: {
  label: string;
  value: string;
  change: (s: string) => void;
  numeric?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="field">
      {label}
      <input
        value={value}
        placeholder={placeholder}
        inputMode={numeric ? 'decimal' : 'text'}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
function PolarPreview({
  polar,
  plane = 'vertical',
}: {
  polar: string;
  plane?: 'vertical' | 'horizontal';
}) {
  const points = polar
    .trim()
    .split(/\r?\n/)
    .map((line) =>
      line.split(';').map((s) => Number(s.trim().replace(',', '.'))),
    )
    .filter((p) => p.length === 2 && p.every(Number.isFinite))
    .sort((a, b) => a[0] - b[0]);
  const axis = points.find((p) => p[0] === 0)?.[1] ?? 0;
  return (
    <figure className="polar">
      <figcaption>Polar {plane}</figcaption>
      <svg
        viewBox="-100 -100 200 200"
        role="img"
        aria-label={'Prévia da polar ' + plane}
      >
        {[20, 40, 60, 80].map((r) => (
          <circle key={r} r={r} fill="none" stroke="var(--border)" />
        ))}
        <path d="M-82 0H82 M0 -82V82" stroke="var(--control-border)" />
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.2"
          points={points
            .map(([angle, db]) => {
              const r = Math.min(83, Math.max(0, 80 + (db - axis) * 2));
              const a = (angle * Math.PI) / 180;
              return [r * Math.cos(a), r * Math.sin(a)].join(',');
            })
            .join(' ')}
        />
      </svg>
      <small>0° à direita · 10 dB por anel</small>
    </figure>
  );
}
export function ModelForm({
  active,
  models,
  onSaved,
  onRefresh,
  download,
  editActive,
  storedDraft,
}: {
  active: SpeakerModel;
  models: SpeakerModel[];
  onSaved: (m: SpeakerModel) => void;
  onRefresh: () => Promise<void>;
  download: (name: string, data: unknown) => void;
  editActive: boolean;
  storedDraft?: Draft;
}) {
  const [editing, setEditing] = useState(editActive);
  const [draft, set] = useState(() => draftFrom(active)),
    [status, setStatus] = useState(''),
    [bandIndex, selectBand] = useState(0),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false);
  const [polarFile, setPolarFile] = useState<File>(),
    [responseFile, setResponseFile] = useState<File>();
  const band = draft.bands[bandIndex];
  const patch = (values: Partial<Draft>) => {
    setDirty(true);
    setStatus('');
    set((d) => ({ ...d, ...values }));
  };
  const editBand = (values: Partial<BandDraft>) =>
    patch({
      bands: draft.bands.map((b, i) =>
        i === bandIndex ? { ...b, ...values } : b,
      ),
    });
  function load(m?: SpeakerModel, partial?: Draft) {
    setEditing(true);
    setDirty(false);
    set(partial ?? draftFrom(m));
    selectBand(0);
    setError('');
    setStatus('');
    setConfirmDelete(false);
    setPolarFile(undefined);
    setResponseFile(undefined);
  }
  async function act(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  const saved = models.find((m) => m.id === draft.id);
  const entries = models.some((m) => m.id === active.id)
    ? models
    : [active, ...models];
  const field = (
    k:
      | 'splay'
      | 'weight'
      | 'load'
      | 'pickup'
      | 'tiltMin'
      | 'tiltMax'
      | 'model'
      | 'manufacturer'
      | 'notes',
    label: string,
    numeric = false,
  ) => (
    <TextField
      label={label}
      value={draft[k]}
      change={(s) => patch({ [k]: s })}
      numeric={numeric}
      placeholder={
        ['load', 'tiltMin', 'tiltMax'].includes(k) ? 'Desconhecido' : undefined
      }
    />
  );
  const phys = (k: keyof typeof physicalFields) => (
    <TextField
      key={k}
      label={physicalFields[k]}
      value={draft.fields[k] ?? ''}
      numeric
      placeholder={k === 'maxSplDb' ? 'Desconhecido' : undefined}
      change={(s) => patch({ fields: { ...draft.fields, [k]: s } })}
    />
  );
  return (
    <div className="speaker-library">
      {!editing ? (
        <section className="detail-block">
          <div className="section-head">
            <h2>Modelos de caixa</h2>
            <button className="primary" onClick={() => load()}>
              ＋ Nova caixa
            </button>
          </div>
          <div className="model-list speaker-cards">
            {storedDraft && !entries.some((m) => m.id === storedDraft.id) && (
              <button
                aria-pressed={draft.id === storedDraft.id}
                onClick={() => load(undefined, storedDraft)}
              >
                <Speaker aria-hidden="true" />
                <b>{storedDraft?.model || 'VR210FULL'}</b>
                <small>VRAUDIO · Cadastro parcial do GLL</small>
                <span className="warn">Dados a confirmar</span>
              </button>
            )}
            {entries.map((m) => (
              <button key={m.id} onClick={() => load(m)}>
                <Speaker aria-hidden="true" />
                <b>{m.model}</b>
                <small>
                  {m.manufacturer} · v{m.version}
                </small>
                <span>{m.weightKg.toLocaleString('pt-BR')} kg</span>
                <span>
                  Ângulos ·{' '}
                  {m.allowedSplayDeg
                    .map((a) => a.toLocaleString('pt-BR') + '°')
                    .join(' · ')}
                </span>
                {!!m.warnings?.length && (
                  <span className="warning-badge">Dados a confirmar</span>
                )}
                <span className="open-model">Abrir cadastro →</span>
              </button>
            ))}
          </div>
          <label className="field">
            Importar modelo JSON
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  void act(async () => {
                    load(speakerModelSchema.parse(JSON.parse(await f.text())));
                    setDirty(true);
                  });
                e.target.value = '';
              }}
            />
          </label>
          {error && <p role="alert">{error}</p>}
        </section>
      ) : (
        <section className="model-editor">
          <button onClick={() => setEditing(false)}>
            ← Biblioteca de caixas
          </button>
          <div className="section-head">
            <div>
              <small>
                {draft.source?.onAxisResponse
                  ? 'Cadastro com medições'
                  : 'Cadastro manual'}
              </small>
              <h2>{draft.model || 'Nova caixa'}</h2>
            </div>
            {draft.id === legacyVr210Id &&
              !saved &&
              active.id !== legacyVr210Id && (
                <button
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await db.modelDrafts.put(draft);
                      await onRefresh();
                      setStatus('Rascunho salvo neste dispositivo.');
                    })
                  }
                >
                  Salvar rascunho
                </button>
              )}
            <button
              disabled={busy}
              className="primary"
              onClick={() =>
                act(async () => {
                  if (saved && !dirty && draft.source === saved) {
                    onSaved(saved);
                    return;
                  }
                  const m = await db.saveModel(modelFrom(draft));
                  await onRefresh();
                  load(m);
                  onSaved(m);
                })
              }
            >
              {saved && !dirty && draft.source === saved
                ? 'Usar no projeto'
                : 'Salvar e usar no projeto'}
            </button>
          </div>
          {status && <p role="status">{status}</p>}
          {draft.source && <MeasuredModelDetails model={draft.source} />}
          {draft.id === legacyVr210Id && !draft.source?.onAxisResponse && (
            <details open>
              <summary>Referência do GLL Viewer · VR210FULL</summary>
              <p>
                As leituras acústicas abaixo são do conjunto de oito caixas.
                Para simular a VR210FULL, complete o cadastro com as dimensões,
                a suspensão e as medições de uma caixa individual.
              </p>
              <dl className="gll-reference">
                {vr210Reference.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <fieldset>
            <legend>Identificação e dimensões</legend>
            <div className="fields">
              {field('manufacturer', 'Fabricante')}
              {field('model', 'Modelo')}
              {(['heightM', 'widthM', 'depthM', 'weightKg'] as const).map(phys)}
            </div>
            {field('notes', 'Observações (opcional)')}
          </fieldset>
          <fieldset>
            <legend>Suspensão</legend>
            <div className="fields">
              {phys('maxBoxesPerArray')}
              {phys('hingeGapM')}
              {field('weight', 'Massa do bumper (kg)', true)}
              {field('load', 'Carga máxima do bumper (kg)', true)}
              {field('tiltMin', 'Inclinação mínima (°)', true)}
              {field('tiltMax', 'Inclinação máxima (°)', true)}
              {field('splay', 'Ângulos permitidos (°)')}
              {field('pickup', 'Pontos de içamento (m)')}
            </div>
            <small>Para listas, separe os valores com ponto e vírgula.</small>
          </fieldset>
          <fieldset>
            <legend>Dados acústicos</legend>
            <div className="fields">
              {phys('acousticCenterOffsetM')}
              {phys('sensitivityDb')}
              {phys('maxSplDb')}
            </div>
          </fieldset>
          <fieldset>
            <legend>Medições por banda</legend>
            <div className="tools">
              <label className="field">
                Banda em edição
                <select
                  value={bandIndex}
                  onChange={(e) => selectBand(+e.target.value)}
                >
                  {draft.bands.map((b, i) => (
                    <option key={i} value={i}>
                      {b.frequency ? b.frequency + ' Hz' : 'Banda ' + (i + 1)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                onClick={() => {
                  patch({ bands: [...draft.bands, emptyBand()] });
                  selectBand(draft.bands.length);
                }}
              >
                Adicionar banda
              </button>
              <button
                disabled={draft.bands.length === 1}
                onClick={() => {
                  patch({
                    bands: draft.bands.filter((_, i) => i !== bandIndex),
                  });
                  selectBand(Math.max(0, bandIndex - 1));
                }}
              >
                Remover banda
              </button>
            </div>
            <div className="fields">
              <TextField
                numeric
                label="Frequência central (Hz)"
                value={band.frequency}
                change={(s) => editBand({ frequency: s })}
              />
              <TextField
                numeric
                label="Resposta no eixo (dB)"
                value={band.response}
                change={(s) => editBand({ response: s })}
              />
              <TextField
                numeric
                label="Fase (°, opcional)"
                value={band.phase}
                change={(s) => editBand({ phase: s })}
              />
            </div>
            <div className="measure">
              <label className="field">
                Pontos da polar vertical
                <textarea
                  value={band.polar}
                  placeholder={'−5; −1\n0; 0\n5; −1'.replaceAll('−', '-')}
                  onChange={(e) => editBand({ polar: e.target.value })}
                />
                <small>
                  Uma medição por linha, no formato ângulo; nível. Inclua 0°.
                </small>
              </label>
              <PolarPreview polar={band.polar} />
            </div>
            {band.horizontalPolar && (
              <div className="measure">
                <label className="field">
                  Pontos da polar horizontal
                  <textarea
                    readOnly
                    value={band.horizontalPolar
                      .map((p) => p.angleDeg + '; ' + p.levelDb)
                      .join('\n')}
                  />
                </label>
                <PolarPreview
                  plane="horizontal"
                  polar={band.horizontalPolar
                    .map((p) => p.angleDeg + '; ' + p.levelDb)
                    .join('\n')}
                />
              </div>
            )}
          </fieldset>
          <details>
            <summary>Importar medições por CSV</summary>
            <div className="fields" key={draft.id}>
              <label className="field">
                Polar vertical CSV
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setPolarFile(e.target.files?.[0])}
                />
              </label>
              <label className="field">
                Resposta de frequência CSV
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setResponseFile(e.target.files?.[0])}
                />
              </label>
            </div>
            <button
              disabled={!polarFile || !responseFile || busy}
              onClick={() =>
                act(async () => {
                  const bands = importMeasurements(
                    await polarFile!.text(),
                    await responseFile!.text(),
                  );
                  patch({
                    bands: bands.map((b) => ({
                      frequency: String(b.freqHz),
                      response: String(b.responseDb),
                      phase: b.phaseDeg === undefined ? '' : String(b.phaseDeg),
                      polar: b.verticalPolar
                        .map((p) => p.angleDeg + '; ' + p.levelDb)
                        .join('\n'),
                    })),
                  });
                  selectBand(0);
                })
              }
            >
              Carregar bandas no formulário
            </button>
          </details>
          <div className="tools">
            <button
              onClick={() => {
                patch({
                  id: crypto.randomUUID(),
                  version: 1,
                  model: draft.model + ' (cópia)',
                });
                setConfirmDelete(false);
              }}
            >
              Duplicar
            </button>
            <button
              onClick={() =>
                act(async () =>
                  download(draft.model + '.json', modelFrom(draft)),
                )
              }
            >
              Exportar JSON
            </button>
            {saved && (
              <button onClick={() => setConfirmDelete(true)}>
                Excluir da biblioteca
              </button>
            )}
          </div>
          {confirmDelete && saved && (
            <div role="group" aria-label="Confirmar exclusão">
              <p>Excluir {saved.model} da biblioteca?</p>
              <button onClick={() => setConfirmDelete(false)}>Cancelar</button>
              <button
                onClick={() =>
                  act(async () => {
                    await db.speakerModels.delete(saved.id);
                    await onRefresh();
                    load();
                    setEditing(false);
                  })
                }
              >
                Confirmar exclusão
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
