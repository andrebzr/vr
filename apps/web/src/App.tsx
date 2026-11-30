import {
  Activity,
  AudioLines,
  AudioWaveform,
  Box,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock3,
  FileText,
  Folder,
  Layers,
  Ruler,
  Settings2,
  SlidersHorizontal,
  Speaker,
  Thermometer,
  TrendingDown,
  TrendingUp,
  Sigma,
  X,
} from 'lucide-react';
import { AppShell, MetricCard, Panel, type Page } from './components/AppShell';
import { NumberField as Field } from './components/NumberField';
import { wrap, releaseProxy } from 'comlink';
import type { CoverageResult, CoverageWorker } from './worker';
import { DistancePlot } from './DistancePlot';
import { useProject } from './projectStore';
import { useEffect, useMemo, useState } from 'react';
import { displayCoverage, splPeakDb } from './splMetric';
import { db, projectSchema, type Project, type ModelDraft } from '@lap/db';
import {
  formatMeters,
  geometry,
  minimumTrimHeight,
  FLOOR_CLEARANCE_M,
} from '@lap/core/geometry';
import { type CalculationOptions, type SpeakerModel } from '@lap/core';
import { Viewport } from './Viewport';
import { Report } from './Report';
import { Scene } from './Scene';
import { ModelForm } from './ModelForm';
import { legacyVr210Id } from './vr210full';
import { Spectrum } from './Spectrum';
import { Optimize } from './Optimize';
import { SplayTable } from './SplayTable';
import { Validation } from './Validation';
import { validationModel } from './referenceValidation';
import { describeCalculation, guardTrim } from './arrayGuard';

const excitationOptions = [
  ['maxSpl', 'SPL máximo (EASE)'],
  ['voltage', 'Tensão'],
  ['relative', 'Relativo'],
] as const satisfies readonly (readonly [
  CalculationOptions['excitation'],
  string,
])[];
const excitationHints: Record<CalculationOptions['excitation'], string> = {
  maxSpl:
    'Cada caixa no limite de tensão de entrada por banda (dados do arquivo GLL).',
  voltage:
    'Mesma tensão RMS em todas as bandas. Padrão EASE: 2,83 V (1 W em 8 Ω).',
  relative: 'Níveis relativos: 0 dB = uma caixa a 1 m, no eixo.',
};
const sourceOptions = [
  ['ease', 'Compatível EASE (1 fonte/caixa)'],
  ['realistic', 'Realista (sub-fontes)'],
] as const satisfies readonly (readonly [
  CalculationOptions['sourceMode'],
  string,
])[];
const sourceHints: Record<CalculationOptions['sourceMode'], string> = {
  ease: 'Uma fonte pontual por caixa, como no EASE Focus. Use para comparar com o EASE.',
  realistic:
    'Cada caixa vira várias fontes ao longo da face: campo próximo mais fiel.',
};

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
export function App() {
  const {
    project,
    setProject,
    frequency,
    setFrequency,
    metric,
    setMetric,
    crestFactorDb,
    setCrestFactorDb,
  } = useProject();
  const metricLabel = metric === 'peak' ? 'SPL pico' : 'SPL RMS';
  const offsetDb = metric === 'peak' ? crestFactorDb : 0;
  const [perspective, setPerspective] = useState(false);
  const [range, setRange] = useState(30);
  const [rmsPrediction, setPrediction] = useState<CoverageResult>(),
    [notice, message] = useState(''),
    [projects, setProjects] = useState<Project[]>([]),
    [models, setModels] = useState<SpeakerModel[]>([]);
  const [page, setPage] = useState<Page>('maps');
  const prediction = useMemo(
    () => rmsPrediction && displayCoverage(rmsPrediction, offsetDb),
    [rmsPrediction, offsetDb],
  );
  const referenceRmsDb = prediction?.referenceRmsDb;
  const [editActiveModel, setEditActiveModel] = useState(false);
  const [storedDraft, setStoredDraft] = useState<ModelDraft>();
  const [predictionError, setPredictionError] = useState('');
  const [trimNotice, setTrimNotice] = useState<string | null>(null);
  // Box highlighted in the splay table and the side view (index from the top).
  const [selectedBox, setSelectedBox] = useState<number | null>(null);
  const { model, array, venue, layout, calculation } = project;
  const ground = array.mounting === 'ground';
  /** Every array/model change goes through the bumper lock (minimum trim). */
  function applyProject(next: Project, opened = false) {
    const guarded = guardTrim(next);
    setProject(guarded.project);
    setTrimNotice(guarded.notice);
    if (opened)
      message(
        guarded.notice
          ? 'Projeto aberto. ' + guarded.notice + '.'
          : 'Projeto aberto.',
      );
  }
  const updateCalculation = (changes: Partial<CalculationOptions>) =>
    setProject({ ...project, calculation: { ...calculation, ...changes } });
  async function refresh() {
    const saved = await db.projects.toArray();
    setProjects(
      saved.sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0)),
    );
    setModels(await db.speakerModels.toArray());
    setStoredDraft(await db.modelDrafts.get(legacyVr210Id));
  }
  function openLibrary(editActive: boolean) {
    void run(async () => {
      await refresh();
      setEditActiveModel(editActive);
      setPage('system');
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
    setPrediction(undefined);
    setPredictionError('');
    const worker = new Worker(new URL('./worker.ts', import.meta.url), {
      type: 'module',
    });
    const api = wrap<CoverageWorker>(worker);
    let active = true;
    const timer = setTimeout(() => {
      void api
        .coverage(project, frequency)
        .then((levels) => {
          if (active) setPrediction(levels);
        })
        .catch((e) => {
          if (active) setPredictionError(String(e));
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
    applyProject({ ...project, array: { ...array, ...changes } });
  /** Optimizer results arrive with the trim already raised by core; say so. */
  const applyOptimized = (config: Project['array']) => {
    const raised =
      config.mounting !== 'ground' && config.trimHeightM > array.trimHeightM;
    applyProject({ ...project, array: config });
    if (raised) {
      const note =
        'Bumper elevado para ' +
        formatMeters(config.trimHeightM) +
        ' m pelo otimizador';
      setTrimNotice(note);
      message(note + '.');
    }
  };
  const loadProject = (p: Project) => {
    applyProject(p, true);
    setFrequency(
      p.model.bands.some((b) => b.freqHz === 1000)
        ? 1000
        : p.model.bands[0].freqHz,
    );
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
        bumperTiltDeg: m.bumper.tiltRangeDeg
          ? Math.max(
              m.bumper.tiltRangeDeg[0],
              Math.min(m.bumper.tiltRangeDeg[1], array.bumperTiltDeg),
            )
          : array.bumperTiltDeg,
        splayDeg: Array.from({ length: count - 1 }, (_, i) =>
          m.allowedSplayDeg.includes(array.splayDeg[i])
            ? array.splayDeg[i]
            : m.allowedSplayDeg[0],
        ),
      },
    });
  };
  const rig = geometry(model, array);
  const minimumTrim = minimumTrimHeight(model, array);
  const calcLabel = describeCalculation(calculation);
  const missingMaxSpl =
    calculation.excitation === 'maxSpl' && !model.maxInputVoltageDbV;
  const levels = prediction?.levels;
  const { max, min, mean, uniformity, depth } = prediction?.summary ?? {};

  function navigate(destination: Page) {
    if (destination === page) return;
    if (destination === 'system') openLibrary(false);
    else setPage(destination);
  }
  const levelLabel = (value?: number) =>
    value === undefined
      ? '—'
      : value.toLocaleString('pt-BR', {
          maximumFractionDigits: 1,
          minimumFractionDigits: 1,
        });
  const projectPanel = (
    <Panel title="Projeto" icon={Folder}>
      <label className="field">
        Nome do projeto
        <input
          value={project.name}
          onChange={(e) => setProject({ ...project, name: e.target.value })}
        />
      </label>

      <button className="text-action" onClick={() => navigate('project')}>
        Arquivos do projeto <ChevronRight size={14} />
      </button>
    </Panel>
  );
  const venuePanel = (
    <Panel title="Recinto" icon={Building2}>
      <div className="data-row">
        <span>Plateia</span>
        <strong>{venue.name}</strong>
      </div>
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

      <details className="segment-editor">
        <summary>
          Segmentos da plateia <span>{venue.audience.length}</span>
        </summary>
        {venue.audience.map((s, i) => (
          <fieldset key={i}>
            <legend>{s.label || 'Segmento ' + (i + 1)}</legend>
            {(['startX', 'endX', 'startY', 'endY'] as const).map((k, j) => (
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
            ))}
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
      </details>
    </Panel>
  );
  const boxCountField = (
    <Field
      label="Caixas por array"
      commitOnBlur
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
  );
  const mountingField = (
    <label className="field">
      Montagem
      <select
        value={ground ? 'ground' : 'flown'}
        onChange={(e) =>
          updateArray({
            mounting: e.target.value === 'ground' ? 'ground' : 'flown',
          })
        }
      >
        <option value="flown">Suspenso</option>
        <option value="ground">Empilhado no chão</option>
      </select>
    </label>
  );
  const systemPanel = (
    <Panel title="Sistema" icon={Speaker}>
      <label className="field">
        Modelo
        <select
          value={model.id}
          onChange={(e) => {
            const m = models.find((v) => v.id === e.target.value);
            if (m) chooseModel(m);
          }}
        >
          <option value={model.id}>{model.model}</option>
          {models
            .filter((m) => m.id !== model.id)
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.model}
              </option>
            ))}
        </select>
      </label>

      {boxCountField}
      {mountingField}
      <div className="data-row">
        <span>Subwoofer</span>
        <span className="pending">Em breve</span>
      </div>
      <button className="wide-action" onClick={() => openLibrary(true)}>
        <Settings2 size={15} />
        Configurar caixa
      </button>
    </Panel>
  );
  const climatePanel = (
    <Panel title="Condições de cálculo" icon={Thermometer}>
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
      <label className="field">
        Excitação
        <select
          value={calculation.excitation}
          aria-describedby="excitation-hint"
          onChange={(e) => {
            const option = excitationOptions.find(
              ([key]) => key === e.target.value,
            );
            if (option) updateCalculation({ excitation: option[0] });
          }}
        >
          {excitationOptions.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <small
        id="excitation-hint"
        className="field-hint"
        data-tone={missingMaxSpl ? 'warn' : 'dim'}
        role={missingMaxSpl ? 'alert' : undefined}
      >
        {missingMaxSpl
          ? 'Este modelo não tem a tensão máxima de entrada por banda; use o modo Tensão.'
          : excitationHints[calculation.excitation]}
      </small>
      <Field
        label="Tensão (V)"
        min={0.001}
        value={calculation.voltageV}
        disabled={calculation.excitation !== 'voltage'}
        hint={
          calculation.excitation !== 'voltage'
            ? 'Disponível só com a excitação Tensão.'
            : undefined
        }
        onChange={(voltageV) => updateCalculation({ voltageV })}
      />
      <label className="field">
        Fontes
        <select
          value={calculation.sourceMode}
          aria-describedby="sources-hint"
          onChange={(e) => {
            const option = sourceOptions.find(
              ([key]) => key === e.target.value,
            );
            if (option) updateCalculation({ sourceMode: option[0] });
          }}
        >
          {sourceOptions.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <small id="sources-hint" className="field-hint">
        {sourceHints[calculation.sourceMode]}
      </small>
      {['Vento', 'Terreno'].map((label) => (
        <div key={label} className="data-row">
          <span>{label}</span>
          <span className="pending">Em breve</span>
        </div>
      ))}
    </Panel>
  );
  const bandPanel = (
    <Panel title="Frequência / Métrica" icon={AudioLines}>
      <label className="field">
        Métrica
        <select
          value={metric}
          onChange={(e) =>
            setMetric(e.target.value === 'peak' ? 'peak' : 'rms')
          }
        >
          <option value="rms">SPL RMS</option>
          <option value="peak">SPL pico</option>
        </select>
      </label>
      <Field
        label="Fator de crista (dB)"
        min={0}
        value={crestFactorDb}
        onChange={setCrestFactorDb}
      />
      <label className="field">
        Frequência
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
    </Panel>
  );
  const splayTable = (
    <SplayTable
      detailed={page === 'array'}
      project={project}
      selected={selectedBox}
      onSelect={setSelectedBox}
      onChange={(splayDeg) => updateArray({ splayDeg })}
    />
  );
  const arrayPanel = (
    <Panel title="Array" icon={Boxes}>
      {boxCountField}
      <section className="reference-levels" aria-label="Referência a 1 m">
        <h3>Referência a 1 m</h3>
        <small>
          Máximo por array no eixo do frame · campo distante · banda larga
        </small>
        {referenceRmsDb != null ? (
          <dl>
            <div>
              <dt>SPL RMS</dt>
              <dd>{levelLabel(referenceRmsDb)} dB</dd>
            </div>
            <div>
              <dt>SPL pico</dt>
              <dd>{levelLabel(splPeakDb(referenceRmsDb, crestFactorDb))} dB</dd>
            </div>
          </dl>
        ) : (
          <small>
            {!model.maxInputVoltageDbV
              ? 'Faltam as tensões máximas por banda.'
              : predictionError ||
                (prediction ? 'Referência indisponível.' : 'Calculando…')}
          </small>
        )}
      </section>
      {page === 'array' && mountingField}
      {ground ? (
        <>
          <div className="data-row">
            <span>Altura do bumper</span>
            <strong>Não se aplica</strong>
          </div>
          <small className="field-hint">
            Empilhado no chão: a caixa 1 apoia no piso e as demais sobem a
            partir dela.
          </small>
        </>
      ) : (
        <Field
          label="Altura do bumper (m)"
          commitOnBlur
          min={0.01}
          value={array.trimHeightM}
          hint={
            trimNotice ??
            'Mínimo para ' +
              array.boxCount +
              ' caixas: ' +
              formatMeters(minimumTrim) +
              ' m (folga de ' +
              formatMeters(FLOOR_CLEARANCE_M) +
              ' m do piso).'
          }
          hintTone={trimNotice ? 'warn' : 'dim'}
          onChange={(trimHeightM) => updateArray({ trimHeightM })}
        />
      )}
      <Field
        label={ground ? 'Inclinação da base (°)' : 'Inclinação do bumper (°)'}
        min={model.bumper.tiltRangeDeg?.[0]}
        max={model.bumper.tiltRangeDeg?.[1]}
        value={array.bumperTiltDeg}
        onChange={(bumperTiltDeg) => updateArray({ bumperTiltDeg })}
      />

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

      {page === 'maps' && (
        <>
          <Optimize compact project={project} apply={applyOptimized} />
          {splayTable}
        </>
      )}
    </Panel>
  );
  const rigPanel = (
    <Panel title={page === 'array' ? 'Rigging' : 'Suspensão'} icon={Layers}>
      <div className="data-row">
        <span>Massa por array</span>
        <strong>{rig.weight.toLocaleString('pt-BR')} kg</strong>
      </div>
      {page === 'array' && !ground && (
        <>
          <div className="data-row">
            <span>Massa das caixas no bumper</span>
            <strong>
              {(model.weightKg * array.boxCount).toLocaleString('pt-BR')} kg
            </strong>
          </div>
          <div className="data-row">
            <span>Carga limite cadastrada</span>
            <strong>
              {model.bumper.maxLoadKg == null
                ? 'A confirmar'
                : model.bumper.maxLoadKg.toLocaleString('pt-BR') + ' kg'}
            </strong>
          </div>
          <div className="field">
            <span>Pontos de içamento · posição relativa à frente</span>
            <strong>
              {model.bumper.pickupOffsetsM
                .map((m) => formatMeters(m) + ' m')
                .join(' · ')}
            </strong>
          </div>
        </>
      )}
      <p className={ground || rig.withinLoad ? 'load-ok' : 'load-warning'}>
        {ground || rig.withinLoad ? (
          <CheckCircle2 size={15} />
        ) : (
          <CircleAlert size={15} />
        )}
        {ground
          ? 'Apoiado no piso: sem carga no bumper'
          : rig.withinLoad == null
            ? 'Carga máxima do bumper desconhecida'
            : rig.withinLoad
              ? 'Dentro do limite de carga'
              : 'Carga acima do limite cadastrado'}
      </p>
    </Panel>
  );
  const plot = levels ? (
    <DistancePlot venue={venue} levels={levels} metricLabel={metricLabel} />
  ) : (
    <p role="status">{predictionError || 'Calculando…'}</p>
  );
  const predictionState = predictionError
    ? 'Falha na predição'
    : levels
      ? 'Predição concluída'
      : 'Calculando…';
  const title =
    page === 'project'
      ? 'Projeto'
      : page === 'system'
        ? 'Biblioteca de caixas'
        : page === 'results'
          ? 'Resultados'
          : page === 'report'
            ? 'Relatório'
            : page === 'validation'
              ? 'Validação do motor'
              : 'Array';
  return (
    <>
      <AppShell
        page={page}
        onNavigate={navigate}
        notice={
          notice && (
            <div role="status" className="notice">
              {notice}
              <button
                aria-label="Dispensar mensagem"
                onClick={() => message('')}
              >
                <X size={16} />
              </button>
            </div>
          )
        }
        left={
          <>
            {projectPanel}
            {venuePanel}
            {systemPanel}
            {climatePanel}
          </>
        }
        right={
          <>
            {bandPanel}
            {arrayPanel}
            {rigPanel}
          </>
        }
        footer={
          <footer className="status-strip">
            <div
              className="prediction-state"
              data-state={predictionError ? 'error' : levels ? 'ready' : 'busy'}
              role="status"
              title={predictionError || undefined}
            >
              {predictionError ? (
                <CircleAlert size={22} />
              ) : levels ? (
                <CheckCircle2 size={22} />
              ) : (
                <Clock3 size={22} />
              )}
              <div>
                <strong>
                  {predictionState} · {metricLabel}
                </strong>
                <small>
                  {model.model} ·{' '}
                  {frequency > 0
                    ? frequency.toLocaleString('pt-BR') + ' Hz'
                    : 'Banda larga'}{' '}
                  · {calcLabel.excitation}
                  {prediction &&
                    ' · ' +
                      (prediction.elapsedMs / 1000).toLocaleString('pt-BR', {
                        maximumFractionDigits: 2,
                      }) +
                      ' s'}
                </small>
              </div>
            </div>
            <dl className="kpi-list">
              <MetricCard
                icon={AudioLines}
                label="SPL médio"
                value={levelLabel(mean)}
                unit="dB"
                description="Média aritmética dos níveis em dB nos pontos da plateia."
              />
              <MetricCard
                icon={TrendingUp}
                label="SPL máximo"
                description="Maior nível nos pontos da plateia."
                value={levelLabel(max)}
                unit="dB"
              />
              <MetricCard
                icon={TrendingDown}
                label="SPL mínimo"
                description="Menor nível nos pontos da plateia."
                value={levelLabel(min)}
                unit="dB"
              />
              <MetricCard
                icon={Sigma}
                label="Uniformidade (±dB)"
                value={
                  uniformity === undefined ? '—' : '±' + levelLabel(uniformity)
                }
                unit="dB"
                description="±(SPL máximo − SPL mínimo)/2 dos pontos da plateia na métrica e frequência selecionadas."
              />
              <MetricCard
                icon={Ruler}
                label="Profundidade coberta"
                value={levelLabel(depth)}
                unit="m"
                description="Soma das profundidades horizontais dos trechos da plateia até 6 dB abaixo do máximo, com interpolação entre ouvintes."
              />
            </dl>
          </footer>
        }
      >
        {page === 'maps' ? (
          <>
            <section
              className="main-scene panel"
              aria-label="Implantação do array"
            >
              <div className="scene-views">
                <button
                  aria-pressed={perspective}
                  onClick={() => setPerspective(true)}
                >
                  <Box size={17} />
                  Perspectiva
                </button>
                <button
                  aria-pressed={!perspective}
                  onClick={() => setPerspective(false)}
                >
                  <Ruler size={17} />
                  Vista lateral
                </button>
                {!perspective && (
                  <label className="map-range">
                    Faixa{' '}
                    <select
                      value={range}
                      onChange={(e) => setRange(Number(e.target.value))}
                    >
                      {[15, 30, 45, 60].map((n) => (
                        <option key={n} value={n}>
                          {n} dB
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <div className="map-content">
                <Viewport>
                  <Scene
                    project={project}
                    perspective={perspective}
                    field={prediction?.field}
                    upper={max}
                    range={range}
                    levels={levels}
                    selected={selectedBox}
                    onSelect={setSelectedBox}
                  />
                </Viewport>
                {!perspective && (
                  <aside
                    className="spl-legend"
                    aria-label="Legenda do mapa de SPL"
                  >
                    <strong>{metricLabel} (dB)</strong>
                    {max === undefined ? (
                      <small>{predictionError || 'Calculando…'}</small>
                    ) : (
                      <div className="legend-scale">
                        <i />
                        <div>
                          {[0, 1, 2, 3, 4].map((n) => (
                            <span key={n}>
                              {levelLabel(max - (range * n) / 4)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </aside>
                )}
              </div>
            </section>
            <div className="secondary-views">
              <Panel
                title={perspective ? 'Vista lateral' : 'Perspectiva do array'}
                icon={perspective ? Ruler : Box}
                className="preview-panel"
              >
                <div className="scene-stage">
                  <Scene
                    project={project}
                    perspective={!perspective}
                    levels={levels}
                    selected={selectedBox}
                    onSelect={setSelectedBox}
                  />
                </div>
              </Panel>
              <Panel
                title="SPL × distância"
                icon={Activity}
                className="plot-panel"
              >
                {plot}
              </Panel>
            </div>
          </>
        ) : (
          <>
            <div className="page-heading">
              <div>
                <h1>{title}</h1>
                <p>{project.name}</p>
              </div>
              {page === 'report' && (
                <button className="primary" onClick={() => window.print()}>
                  <FileText size={16} />
                  Imprimir / PDF
                </button>
              )}
            </div>
            {page === 'system' && (
              <ModelForm
                active={model}
                editActive={editActiveModel}
                storedDraft={storedDraft}
                models={models}
                onRefresh={refresh}
                download={download}
                onSaved={(m) => {
                  chooseModel(m);
                  setPage('maps');
                  message('Modelo salvo e aplicado ao projeto.');
                }}
              />
            )}
            {page === 'project' && (
              <div className="detail-grid">
                <Panel title="Projeto e arquivos" icon={Folder}>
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
                    Local
                    <input
                      value={project.location ?? ''}
                      onChange={(e) =>
                        setProject({ ...project, location: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    Data
                    <input
                      type="date"
                      value={project.date ?? ''}
                      onChange={(e) =>
                        setProject({
                          ...project,
                          date: e.target.value || undefined,
                        })
                      }
                    />
                  </label>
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
                      onClick={() =>
                        run(async () => {
                          const saved = await db.saveProject(project);
                          download(saved.name + '.lap.json', saved);
                          await refresh();
                        })
                      }
                    >
                      Salvar .lap.json
                    </button>
                    <label className="file">
                      Abrir arquivo
                      <input
                        type="file"
                        accept=".json"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f)
                            void run(async () => {
                              const saved = await db.saveProject(
                                JSON.parse(await f.text()),
                              );
                              loadProject(saved);
                              await refresh();
                            });
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </Panel>
                <Panel title="Projetos recentes" icon={Clock3}>
                  {!projects.length && (
                    <p className="hint">
                      Os projetos abertos ou salvos aparecerão aqui.
                    </p>
                  )}
                  <ul className="recent-projects">
                    {projects.map((p) => (
                      <li key={p.id}>
                        <button
                          onClick={() =>
                            run(async () => {
                              const stored = projectSchema.parse(
                                await db.projects.get(p.id),
                              );
                              await db.projects.update(p.id, {
                                lastUsedAt: Date.now(),
                              });
                              loadProject(stored);
                              await refresh();
                            })
                          }
                        >
                          <span>
                            <b>{p.name}</b>
                            <small>
                              {[
                                p.location,
                                p.date?.split('-').reverse().join('/'),
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </small>
                          </span>
                          <ChevronRight size={16} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </Panel>
                {venuePanel}
                {climatePanel}
              </div>
            )}
            {page === 'array' && (
              <div className="detail-grid array-workspace">
                <div className="panel-stack">
                  {arrayPanel}
                  {rigPanel}
                </div>
                <Panel title="Ângulos entre caixas" icon={SlidersHorizontal}>
                  <div className="splay-editor">
                    {splayTable}
                    <div className="scene-stage splay-scene">
                      <Scene
                        project={project}
                        perspective={false}
                        levels={levels}
                        selected={selectedBox}
                        onSelect={setSelectedBox}
                      />
                    </div>
                  </div>
                  <p className="hint">
                    Selecione uma linha para identificar a caixa na vista
                    lateral.
                  </p>
                </Panel>
                <div className="detail-block">
                  <Optimize project={project} apply={applyOptimized} />
                </div>
              </div>
            )}
            {page === 'validation' && (
              <Validation
                key={
                  validationModel(models).id + validationModel(models).version
                }
                model={validationModel(models)}
              />
            )}
            {page === 'results' && (
              <div className="detail-grid">
                {bandPanel}
                <Panel title="SPL × distância" icon={Activity}>
                  {min !== undefined && max !== undefined && (
                    <p>
                      {levelLabel(min)} a {levelLabel(max)} dB ({metricLabel}) ·
                      variação de {levelLabel(max - min)} dB
                    </p>
                  )}
                  {plot}
                </Panel>
                <Panel title="Espectro" icon={AudioWaveform}>
                  <Spectrum
                    project={project}
                    offsetDb={offsetDb}
                    metricLabel={metricLabel}
                  />
                </Panel>
              </div>
            )}
          </>
        )}
      </AppShell>
      <div className="report-copy" data-preview={page === 'report'}>
        <Report
          project={project}
          levels={rmsPrediction?.levels}
          models={models}
        />
      </div>
    </>
  );
}
