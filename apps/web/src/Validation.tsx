import { useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Play,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { SpeakerModel } from '@lap/core';
import type { ValidationCheck } from '@lap/core/validation';
import { Panel } from './components/AppShell';
import {
  formatRunDate,
  formatValue,
  lastReferenceValidation,
  runReferenceValidation,
  type ValidationRun,
} from './referenceValidation';

const unitLabel = (c: ValidationCheck) => (c.unit === '°' ? '°' : ' dB');

function Diff({ check }: { check: ValidationCheck }) {
  const Icon = check.pass ? CheckCircle2 : XCircle;
  return (
    <span className="validation-diff" data-pass={check.pass}>
      <Icon aria-hidden size={14} />
      {formatValue(check.diff, true)}
      {unitLabel(check)}
      <span className="sr-only">
        {check.pass ? ' — dentro da tolerância' : ' — fora da tolerância'}
      </span>
    </span>
  );
}

export function Validation({ model }: { model: SpeakerModel }) {
  const [run, setRun] = useState<ValidationRun | undefined>(() =>
    lastReferenceValidation(model),
  );
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string[]>([]);
  function start() {
    setRunning(true);
    setError('');
    // Let the "Validando…" state paint before the synchronous run.
    setTimeout(() => {
      try {
        setRun(runReferenceValidation(model));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setRunning(false);
      }
    }, 20);
  }
  const report = run?.report;
  const allPass = report && report.passed === report.total;
  return (
    <div className="validation-page">
      <div className="validation-toolbar">
        <p>
          Compara o motor de cálculo com casos de referência do EASE GLL Viewer
          para a caixa {model.manufacturer} {model.model}: sensibilidade, SPL
          máximo e formato do lóbulo vertical.
        </p>
        <button className="primary" disabled={running} onClick={start}>
          <Play aria-hidden size={15} />
          {running ? 'Validando…' : 'Rodar validação'}
        </button>
      </div>
      {error && (
        <p role="alert" className="validation-error">
          <CircleAlert aria-hidden size={16} />
          {error}
        </p>
      )}
      <Panel title="Resultado da validação" icon={ShieldCheck}>
        {!report ? (
          <p className="validation-empty">
            Nenhuma validação nesta sessão. Clique em <b>Rodar validação</b>{' '}
            para calcular os casos de referência (leva menos de 1 s).
          </p>
        ) : (
          <>
            <div
              className="validation-summary"
              data-pass={allPass}
              role="status"
            >
              {allPass ? (
                <CheckCircle2 aria-hidden size={22} />
              ) : (
                <CircleAlert aria-hidden size={22} />
              )}
              <strong>
                Motor validado: {report.passed}/{report.total} casos
              </strong>
            </div>
            <dl className="validation-meta">
              <div>
                <dt>Executada em</dt>
                <dd>{formatRunDate(run.ranAt)}</dd>
              </div>
              <div>
                <dt>Versão do motor</dt>
                <dd>{report.engineVersion}</dd>
              </div>
              <div>
                <dt>Modelo</dt>
                <dd>
                  {model.model} · versão {report.modelVersion}
                </dd>
              </div>
              <div>
                <dt>Fonte dos dados</dt>
                <dd>{report.source}</dd>
              </div>
            </dl>
            <table className="validation-table">
              <thead>
                <tr>
                  <th scope="col">Caso</th>
                  <th scope="col">EASE</th>
                  <th scope="col">Nosso</th>
                  <th scope="col">Diferença</th>
                </tr>
              </thead>
              {report.cases.map((c) => {
                const expanded = open.includes(c.id);
                const detailsId = 'validation-' + c.id;
                const h = c.headline;
                return (
                  <tbody key={c.id} data-pass={c.pass}>
                    <tr className="validation-case">
                      <th scope="row">
                        <button
                          type="button"
                          aria-expanded={expanded}
                          aria-controls={detailsId}
                          onClick={() =>
                            setOpen(
                              expanded
                                ? open.filter((id) => id !== c.id)
                                : [...open, c.id],
                            )
                          }
                        >
                          <ChevronRight
                            aria-hidden
                            size={14}
                            className="disclosure"
                          />
                          <span>
                            {c.title}
                            <small>
                              {h.label} ·{' '}
                              <span
                                className="validation-count"
                                data-pass={c.pass}
                              >
                                {c.checks.filter((k) => k.pass).length}/
                                {c.checks.length} verificações dentro da
                                tolerância
                                {c.pass ? '' : ' — caso reprovado'}
                              </span>
                            </small>
                          </span>
                        </button>
                      </th>
                      <td>
                        {formatValue(h.ease)}
                        {unitLabel(h)}
                      </td>
                      <td>
                        {formatValue(h.ours)}
                        {unitLabel(h)}
                      </td>
                      <td>
                        <Diff check={h} />
                      </td>
                    </tr>
                    <tr id={detailsId} hidden={!expanded}>
                      <td colSpan={4}>
                        <table className="validation-checks">
                          <thead>
                            <tr>
                              <th scope="col">Verificação</th>
                              <th scope="col">EASE</th>
                              <th scope="col">Nosso</th>
                              <th scope="col">Diferença</th>
                              <th scope="col">Tolerância</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.checks.map((k) => (
                              <tr key={k.label}>
                                <th scope="row">{k.label}</th>
                                <td>
                                  {formatValue(k.ease)}
                                  {unitLabel(k)}
                                </td>
                                <td>
                                  {formatValue(k.ours)}
                                  {unitLabel(k)}
                                </td>
                                <td>
                                  <Diff check={k} />
                                </td>
                                <td>
                                  ±{formatValue(k.tolerance)}
                                  {unitLabel(k)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  </tbody>
                );
              })}
            </table>
            <p className="validation-note">
              Verde: diferença dentro da tolerância do caso. Vermelho: fora da
              tolerância. Clique em um caso para ver todas as verificações.
            </p>
          </>
        )}
      </Panel>
    </div>
  );
}
