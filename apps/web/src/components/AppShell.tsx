import { useId, useRef, useState, type ReactNode } from 'react';
import {
  Box,
  Boxes,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  FileText,
  Folder,
  Map,
  CircleHelp,
  Settings,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';

const destinations = [
  ['project', 'Projeto', Folder],
  ['system', 'Sistema', Box],
  ['array', 'Array', Boxes],
  ['maps', 'Mapas', Map],
  ['results', 'Resultados', ChartNoAxesColumnIncreasing],
  ['report', 'Relatório', FileText],
  ['validation', 'Validação', ShieldCheck],
] as const;
export type Page = (typeof destinations)[number][0];

type Navigation = { page: Page; onNavigate: (page: Page) => void };
export function TopNav({ page, onNavigate }: Navigation) {
  return (
    <nav className="top-nav" aria-label="Área de trabalho">
      {destinations.map(([key, label, Icon]) => (
        <button
          key={key}
          aria-current={page === key ? 'page' : undefined}
          onClick={() => onNavigate(key)}
        >
          <Icon aria-hidden size={19} strokeWidth={1.6} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

export function AppShell({
  page,
  onNavigate,
  left,
  right,
  children,
  footer,
  notice,
}: Navigation & {
  left: ReactNode;
  right: ReactNode;
  children: ReactNode;
  footer: ReactNode;
  notice: ReactNode;
}) {
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  const [sheet, setSheet] = useState<'help' | 'settings'>('help');
  function openSheet(next: typeof sheet) {
    setSheet(next);
    dialog.current?.showModal();
  }
  return (
    <div className={'app-shell' + (page === 'maps' ? ' maps-shell' : '')}>
      <header className="top-bar">
        <div className="brand-lockup">
          <img src="/logo-vr-audio.png" alt="VR Audio" />
          <strong>Audio Predict</strong>
        </div>
        <span className="brand-descriptor">
          Predição Acústica <span aria-hidden>•</span> Line Array
        </span>
        <TopNav page={page} onNavigate={onNavigate} />
        <div className="column-controls">
          <button
            aria-label="Ajuda"
            title="Ajuda"
            onClick={() => openSheet('help')}
          >
            <CircleHelp size={18} />
          </button>
          <button
            aria-label="Configurações"
            title="Configurações"
            onClick={() => openSheet('settings')}
          >
            <Settings size={18} />
          </button>
        </div>
      </header>
      <dialog
        ref={dialog}
        aria-labelledby="sheet-heading"
        className="shell-dialog"
      >
        <h2 id="sheet-heading">
          {sheet === 'help' ? 'Ajuda' : 'Configurações de Mapas'}
        </h2>
        {sheet === 'help' ? (
          <>
            <p>
              Nos campos numéricos, use ↑ e ↓ para ajustar o valor. Segure Shift
              para multiplicar o passo por dez.
            </p>
            <p>
              Use os títulos dos painéis para recolher os controles. Em
              Configurações, você pode ocultar as colunas para ampliar a vista.
            </p>
          </>
        ) : (
          <>
            <label>
              <input
                type="checkbox"
                checked={leftOpen}
                onChange={(e) => setLeftOpen(e.target.checked)}
              />
              Mostrar coluna de projeto e recinto
            </label>
            <label>
              <input
                type="checkbox"
                checked={rightOpen}
                onChange={(e) => setRightOpen(e.target.checked)}
              />
              Mostrar coluna de frequência e array
            </label>
          </>
        )}
        <form method="dialog">
          <button>Fechar</button>
        </form>
      </dialog>
      {notice}
      {page === 'maps' ? (
        <main
          aria-label="Mapas"
          className="console-layout"
          data-left={leftOpen}
          data-right={rightOpen}
        >
          <aside
            id="left-inspector"
            aria-label="Projeto e recinto"
            hidden={!leftOpen}
            className="inspector"
          >
            {left}
          </aside>
          <div className="console-center">{children}</div>
          <aside
            id="right-inspector"
            aria-label="Frequência e array"
            hidden={!rightOpen}
            className="inspector"
          >
            {right}
          </aside>
        </main>
      ) : (
        <main className="detail-page">{children}</main>
      )}
      {page === 'maps' && footer}
    </div>
  );
}

export function Panel({
  title,
  icon: Icon,
  children,
  className = '',
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(true);
  const id = useId();
  return (
    <section className={'panel ' + className}>
      <h2 className="panel-heading">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <Icon aria-hidden size={17} strokeWidth={1.65} />
          <span>{title}</span>
          <ChevronDown aria-hidden className="disclosure" size={15} />
        </button>
      </h2>
      <div hidden={!open} id={id} className="panel-body">
        {children}
      </div>
    </section>
  );
}

export function MetricCard({
  label,
  value,
  unit,
  description,
  icon: Icon,
}: {
  label: string;
  value: string;
  unit?: string;
  description?: string;
  icon: LucideIcon;
}) {
  return (
    <div className="metric-card" tabIndex={description ? 0 : undefined}>
      <Icon aria-hidden size={22} strokeWidth={1.6} />
      <div>
        <dt>{label}</dt>
        <dd>
          {value}
          {unit && <small> {unit}</small>}
        </dd>
        {description && <small className="metric-tip">{description}</small>}
      </div>
    </div>
  );
}
