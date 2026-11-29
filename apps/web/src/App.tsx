import { wrap, releaseProxy } from 'comlink';
import type { CoverageWorker } from './worker';
import { DistancePlot } from './DistancePlot';
import { create } from 'zustand';
import React, { useEffect, useState } from 'react';
import { db, projectSchema, type Project, type ModelDraft } from '@lap/db';
import { geometry } from '@lap/core/geometry';
import { type SpeakerModel } from '@lap/core';
import { generic } from '../../../packages/core/test/fixtures/generic';
import { Viewport } from './Viewport';
import { Report } from './Report';
import { Scene } from './Scene';
import { ModelForm } from './ModelForm';
import { vr210Id } from './vr210full';
import { Spectrum } from './Spectrum';
import { Optimize } from './Optimize';

const demo = (): Project => ({
  id: crypto.randomUUID(),
  name: 'Projeto de demonstração',
  model: generic,
  layout: { mode: 'lr', spacingM: 12 },
  array: {
    modelId: generic.id,
    boxCount: 12,
    trimHeightM: 9,
    positionX: 0,
    bumperTiltDeg: 4,
    splayDeg: Array(11).fill(2),
  },
  venue: {
    name: 'Plateia',
    temperatureC: 20,
    humidityPct: 50,
    listenerHeightM: 1.2,
    stageFrontX: 0,
    audience: [{ startX: 10, endX: 60, startY: 0, endY: 0 }],
  },
});
function download(name: string, value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Field({
  label,
  value,
  onChange,
  min,
  max,
  step = 'any',
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number | string;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  return (
    <label className="field">
      {label}
      <input
        type="number"
        value={draft}
        min={min}
        max={max}
        step={step}
        required
        onBlur={() => setDraft(String(value))}
        onChange={(e) => {
          setDraft(e.target.value);
          if (
            e.target.validity.valid &&
            Number.isFinite(e.target.valueAsNumber)
          )
            onChange(e.target.valueAsNumber);
        }}
      />
    </label>
  );
}
const useProject = create<{
  project: Project;
  setProject: (p: Project) => void;
}>((set) => ({ project: demo(), setProject: (project) => set({ project }) }));
export function App() {
  const { project, setProject } = useProject();
  const [perspective, setPerspective] = useState(true),
    [frequency, setFrequency] = useState(1000);
  const [levels, setLevels] = useState<Float64Array>(),
    [notice, message] = useState(''),
    [projects, setProjects] = useState<Project[]>([]),
    [models, setModels] = useState<SpeakerModel[]>([]);
  const [page, setPage] = useState<'simulator' | 'library'>('simulator');
  const [initialReference, setInitialReference] = useState(false);
  const [storedDraft, setStoredDraft] = useState<ModelDraft>();
  const [inspector, setInspector] = useState<'array' | 'venue'>('array');
  const { model, array, venue, layout } = project;
  async function refresh() {
    setProjects(await db.projects.toArray());
    setModels(await db.speakerModels.toArray());
    setStoredDraft(await db.modelDrafts.get(vr210Id));
  }
  function openLibrary(reference: boolean) {
    void run(async () => {
      await refresh();
      setInitialReference(reference);
      setPage('library');
    });
  }
  async function run(action: () => Promise<void>) {
    try {
      await action();
    } catch (e) {
      message(e instanceof Error ? e.message : String(e));
    }
  }
  useEffect(() => {
    void refresh().catch((e) => message(String(e)));
  }, []);
  useEffect(() => {
    setLevels(undefined);
    const worker = new Worker(new URL('./worker.ts', import.meta.url), {
      type: 'module',
    });
    const api = wrap<CoverageWorker>(worker);
    let active = true;
    const timer = setTimeout(() => {
      void api
        .coverage(project, frequency)
        .then((levels) => {
          if (active) setLevels(levels);
        })
        .catch((e) => {
          if (active) message(String(e));
        });
    }, 150);
    return () => {
      active = false;
      api[releaseProxy]();
      clearTimeout(timer);
      worker.terminate();
    };
  }, [project, frequency]);
  const updateArray = (changes: Partial<Project['array']>) =>
    setProject({ ...project, array: { ...array, ...changes } });
  const loadProject = (p: Project) => {
    setProject(p);
    setFrequency(
      p.model.bands.some((b) => b.freqHz === 1000)
        ? 1000
        : p.model.bands[0].freqHz,
    );
    message('Projeto aberto.');
  };
  const chooseModel = (m: SpeakerModel) => {
    const count = Math.min(array.boxCount, m.maxBoxesPerArray);
    loadProject({
      ...project,
      model: m,
      array: {
        ...array,
        modelId: m.id,
        boxCount: count,
        bumperTiltDeg: Math.max(
          m.bumper.tiltRangeDeg[0],
          Math.min(m.bumper.tiltRangeDeg[1], array.bumperTiltDeg),
        ),
        splayDeg: Array.from({ length: count - 1 }, (_, i) =>
          m.allowedSplayDeg.includes(array.splayDeg[i])
            ? array.splayDeg[i]
            : m.allowedSplayDeg[0],
        ),
      },
    });
  };
  const rig = geometry(model, array);
  const max = levels?.reduce((a, b) => Math.max(a, b), -Infinity),
    min = levels?.reduce((a, b) => Math.min(a, b), Infinity);
  return (
    <>
      <header className="appbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          Line Array Predictor
        </div>
        <nav aria-label="Área de trabalho">
          <button
            aria-current={page === 'simulator' ? 'page' : undefined}
            onClick={() => setPage('simulator')}
          >
            Simulador
          </button>
          <button
            aria-current={page === 'library' ? 'page' : undefined}
            onClick={() => {
              if (page !== 'library') openLibrary(model.id === generic.id);
            }}
          >
            Biblioteca de caixas
          </button>
        </nav>
      </header>
      <main>
        <div className="workspace-head">
          <div>
            <p className="context">
              {page === 'simulator'
                ? 'Predição acústica'
                : 'Equipamentos do projeto'}
            </p>
            <h1>
              {page === 'simulator' ? project.name : 'Biblioteca de caixas'}
            </h1>
          </div>
        </div>
        {notice && (
          <p role="status" className="notice">
            {notice}
            <button aria-label="Dispensar mensagem" onClick={() => message('')}>
              ×
            </button>
          </p>
        )}
        {page === 'library' && (
          <ModelForm
            active={model}
            initialReference={initialReference}
            storedDraft={storedDraft}
            models={models}
            onRefresh={refresh}
            download={download}
            onSaved={(m) => {
              chooseModel(m);
              setPage('simulator');
              message('Modelo salvo e aplicado ao projeto.');
            }}
          />
        )}
        <div hidden={page !== 'simulator'}>
          <div className="tools project-tools">
            <button
              className="primary"
              onClick={() =>
                run(async () => {
                  await db.saveProject(project);
                  await refresh();
                  message('Projeto salvo neste dispositivo.');
                })
              }
            >
              Salvar projeto
            </button>
            <button
              onClick={() => download(project.name + '.lap.json', project)}
            >
              Exportar projeto
            </button>
            <label className="file">
              Abrir arquivo
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f)
                    void run(async () =>
                      loadProject(
                        projectSchema.parse(JSON.parse(await f.text())),
                      ),
                    );
                  e.target.value = '';
                }}
              />
            </label>
            <select
              aria-label="Projetos salvos"
              value=""
              onChange={(e) => {
                const p = projects.find((v) => v.id === e.target.value);
                if (p) loadProject(projectSchema.parse(p));
              }}
            >
              <option value="">Projetos salvos</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button onClick={() => window.print()}>Imprimir / PDF</button>
          </div>
          <div className="layout">
            <aside>
              <h2>Configuração</h2>
              <div className="switch">
                <button
                  aria-pressed={inspector === 'array'}
                  onClick={() => setInspector('array')}
                >
                  Array
                </button>
                <button
                  aria-pressed={inspector === 'venue'}
                  onClick={() => setInspector('venue')}
                >
                  Espaço
                </button>
              </div>
              <div hidden={inspector !== 'array'}>
                <label className="field">
                  Nome do projeto
                  <input
                    value={project.name}
                    onChange={(e) =>
                      setProject({ ...project, name: e.target.value })
                    }
                  />
                </label>
                <label className="field">
                  Modelo
                  <select
                    value={model.id}
                    onChange={(e) => {
                      const m = models.find((v) => v.id === e.target.value);
                      if (m) chooseModel(m);
                      else if (e.target.value === vr210Id) openLibrary(true);
                    }}
                  >
                    <option value={model.id}>{model.model}</option>
                    {model.id !== vr210Id &&
                      !models.some((m) => m.id === vr210Id) && (
                        <option value={vr210Id}>
                          VR210FULL · completar cadastro
                        </option>
                      )}
                    {models
                      .filter((m) => m.id !== model.id)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.model}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="field">
                  Implantação
                  <select
                    value={layout.mode}
                    onChange={(e) =>
                      setProject({
                        ...project,
                        layout:
                          e.target.value === 'lr'
                            ? { mode: 'lr', spacingM: 12 }
                            : { mode: 'single' },
                      })
                    }
                  >
                    <option value="single">Array único</option>
                    <option value="lr">Par L/R</option>
                  </select>
                </label>
                {layout.mode === 'lr' && (
                  <Field
                    label="Distância L/R entre centros (m)"
                    min={0.001}
                    value={layout.spacingM}
                    onChange={(spacingM) =>
                      setProject({
                        ...project,
                        layout: { mode: 'lr', spacingM },
                      })
                    }
                  />
                )}
                <Field
                  label="Caixas por array"
                  min={1}
                  max={model.maxBoxesPerArray}
                  step={1}
                  value={array.boxCount}
                  onChange={(boxCount) =>
                    updateArray({
                      boxCount,
                      splayDeg: Array.from(
                        { length: boxCount - 1 },
                        (_, i) => array.splayDeg[i] ?? model.allowedSplayDeg[0],
                      ),
                    })
                  }
                />
                <Field
                  label="Altura do bumper (m)"
                  min={0.01}
                  value={array.trimHeightM}
                  onChange={(trimHeightM) => updateArray({ trimHeightM })}
                />
                <Field
                  label="Inclinação do bumper (°)"
                  min={model.bumper.tiltRangeDeg[0]}
                  max={model.bumper.tiltRangeDeg[1]}
                  value={array.bumperTiltDeg}
                  onChange={(bumperTiltDeg) => updateArray({ bumperTiltDeg })}
                />
                <button
                  className="configure"
                  onClick={() => openLibrary(false)}
                >
                  Configurar caixa →
                </button>
              </div>
              <div hidden={inspector !== 'venue'}>
                <h3>Plateia</h3>
                <Field
                  label="Altura do ouvinte (m)"
                  value={venue.listenerHeightM}
                  min={0.01}
                  onChange={(listenerHeightM) =>
                    setProject({
                      ...project,
                      venue: { ...venue, listenerHeightM },
                    })
                  }
                />
                <Field
                  label="Temperatura (°C)"
                  value={venue.temperatureC}
                  min={-273.14}
                  onChange={(temperatureC) =>
                    setProject({
                      ...project,
                      venue: { ...venue, temperatureC },
                    })
                  }
                />
                <Field
                  label="Umidade relativa (%)"
                  min={0}
                  max={100}
                  value={venue.humidityPct}
                  onChange={(humidityPct) =>
                    setProject({ ...project, venue: { ...venue, humidityPct } })
                  }
                />
                {venue.audience.map((s, i) => (
                  <fieldset key={i}>
                    <legend>{s.label || 'Segmento ' + (i + 1)}</legend>
                    {(['startX', 'endX', 'startY', 'endY'] as const).map(
                      (k, j) => (
                        <Field
                          key={k}
                          label={
                            [
                              'Início (m)',
                              'Fim (m)',
                              'Altura inicial (m)',
                              'Altura final (m)',
                            ][j]
                          }
                          value={s[k]}
                          min={k === 'endX' ? s.startX + 0.001 : undefined}
                          max={k === 'startX' ? s.endX - 0.001 : undefined}
                          onChange={(v) =>
                            setProject({
                              ...project,
                              venue: {
                                ...venue,
                                audience: venue.audience.map((seg, n) =>
                                  n === i ? { ...seg, [k]: v } : seg,
                                ) as typeof venue.audience,
                              },
                            })
                          }
                        />
                      ),
                    )}
                  </fieldset>
                ))}
                <button
                  onClick={() => {
                    const last = venue.audience.at(-1)!;
                    setProject({
                      ...project,
                      venue: {
                        ...venue,
                        audience: [
                          ...venue.audience,
                          {
                            startX: last.endX,
                            endX: last.endX + 10,
                            startY: last.endY,
                            endY: last.endY,
                          },
                        ],
                      },
                    });
                  }}
                >
                  Adicionar segmento
                </button>
              </div>
            </aside>
            <div className="panels">
              <section className="scene-card">
                <div className="section-head">
                  <div>
                    <small>Geometria do sistema</small>
                    <h2>Implantação do array</h2>
                  </div>
                  <div className="switch">
                    <button
                      aria-pressed={perspective}
                      onClick={() => setPerspective(true)}
                    >
                      Perspectiva
                    </button>
                    <button
                      aria-pressed={!perspective}
                      onClick={() => setPerspective(false)}
                    >
                      Vista lateral
                    </button>
                  </div>
                </div>
                <Viewport>
                  <Scene
                    project={project}
                    perspective={perspective}
                    levels={levels}
                  />
                </Viewport>
                <dl className="readouts">
                  <div>
                    <dt>Caixas por array</dt>
                    <dd>{array.boxCount}</dd>
                  </div>
                  <div>
                    <dt>Altura do bumper</dt>
                    <dd>
                      {array.trimHeightM.toLocaleString('pt-BR')}{' '}
                      <small>m</small>
                    </dd>
                  </div>
                  <div>
                    <dt>Massa por array</dt>
                    <dd>
                      {rig.weight.toLocaleString('pt-BR')} <small>kg</small>
                    </dd>
                  </div>
                </dl>
                <small className={rig.withinLoad ? 'load-ok' : 'error'}>
                  {rig.withinLoad
                    ? 'Dentro do limite de peso cadastrado'
                    : 'Carga acima do limite cadastrado'}
                </small>
              </section>
              <section>
                <h2>Cobertura por array</h2>
                <label className="field">
                  Banda de 1/3 de oitava
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(Number(e.target.value))}
                  >
                    <option value={0}>Banda larga · plana</option>
                    <option value={-1}>Banda larga · A</option>
                    <option value={-2}>Banda larga · ruído rosa</option>
                    {model.bands.map((b) => (
                      <option key={b.freqHz} value={b.freqHz}>
                        {b.freqHz} Hz
                      </option>
                    ))}
                  </select>
                </label>
                {levels && min !== undefined && max !== undefined ? (
                  <>
                    <p>
                      {min.toFixed(1)} a {max.toFixed(1)} dB SPL · variação de{' '}
                      {(max - min).toFixed(1)} dB
                    </p>
                    <DistancePlot venue={venue} levels={levels} />
                    <small>
                      Frente → fundo · referência de sensibilidade da caixa
                    </small>
                  </>
                ) : (
                  <p>Calculando…</p>
                )}
              </section>
              <section>
                <Spectrum project={project} />
                <Optimize project={project} apply={updateArray} />
                <h2>Ângulos entre caixas</h2>
                <div className="angles">
                  {array.splayDeg.map((angle, i) => (
                    <label key={i}>
                      {i + 1}–{i + 2}
                      <select
                        value={angle}
                        onChange={(e) =>
                          updateArray({
                            splayDeg: array.splayDeg.map((v, n) =>
                              i === n ? Number(e.target.value) : v,
                            ),
                          })
                        }
                      >
                        {model.allowedSplayDeg.map((v) => (
                          <option key={v} value={v}>
                            {v}°
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </section>
            </div>
          </div>
          <Report project={project} levels={levels} />
        </div>
      </main>
    </>
  );
}
