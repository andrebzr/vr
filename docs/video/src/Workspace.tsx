import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Easing, interpolate } from 'remotion';
import data from './data.json';
import { br, t } from './theme';

/**
 * Bloco central do vídeo (passos 1–3): espaço, mapa de SPL e otimização.
 * Todos os números e mapas vêm de data.json, gerado por scripts/gen-data.ts com o motor real.
 */
export const WORKSPACE_FRAMES = 930;
export const STEP2 = 200;
export const STEP3 = 500;

const g = data.grid;
const MAP_X = 80,
  MAP_Y = 200,
  K = 1240 / (g.right - g.left),
  MAP_W = 1240,
  MAP_H = g.top * K;
const X = (x: number) => MAP_X + (x - g.left) * K;
const Y = (y: number) => MAP_Y + (g.top - y) * K;
// Escala de cores fixa para comparar antes e depois (mesma regra de matiz do app: Scene.tsx).
const UPPER = 90,
  RANGE = 30;
const hue = (level: number) => 240 * Math.max(0, Math.min(1, (UPPER - level) / RANGE));

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = Easing.bezier(0.33, 0, 0.2, 1);
const ramp = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], { ...clamp, easing: ease });

type Pt = number[];
const lerpBoxes = (a: Pt[][], b: Pt[][], k: number) =>
  a.map((box, i) => box.map((p, j) => [p[0] + (b[i][j][0] - p[0]) * k, p[1] + (b[i][j][1] - p[1]) * k]));

function hslToRgb(h: number, s: number, l: number) {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}
function fieldImage(values: number[]) {
  const c = document.createElement('canvas');
  c.width = g.columns;
  c.height = g.rows;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(g.columns, g.rows);
  values.forEach((v, i) => {
    const [r, gg, b] = hslToRgb(hue(v), 0.85, 0.48);
    img.data.set([r, gg, b, 255], i * 4);
  });
  ctx.putImageData(img, 0, 0);
  return c;
}
let cache: { before: HTMLCanvasElement; after: HTMLCanvasElement } | null = null;

function FieldCanvas({ reveal, mix, opacity }: { reveal: number; mix: number; opacity: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    cache ??= { before: fieldImage(data.before.field), after: fieldImage(data.after.field) };
    const ctx = ref.current!.getContext('2d')!;
    ctx.clearRect(0, 0, MAP_W, MAP_H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, MAP_W * reveal, MAP_H);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = 1;
    ctx.drawImage(cache.before, 0, 0, MAP_W, MAP_H);
    if (mix > 0) {
      ctx.globalAlpha = mix;
      ctx.drawImage(cache.after, 0, 0, MAP_W, MAP_H);
    }
    // Abaixo da arquibancada não há ouvintes: fundo.
    ctx.globalAlpha = 1;
    ctx.fillStyle = t.bg;
    ctx.beginPath();
    const [, rake] = data.venue.audience;
    ctx.moveTo(X(rake.startX) - MAP_X, Y(rake.startY) - MAP_Y);
    ctx.lineTo(X(rake.endX) - MAP_X, Y(rake.endY) - MAP_Y);
    ctx.lineTo(MAP_W, Y(rake.endY) - MAP_Y);
    ctx.lineTo(MAP_W, MAP_H);
    ctx.lineTo(X(rake.startX) - MAP_X, MAP_H);
    ctx.fill();
    ctx.restore();
  }, [reveal, mix]);
  return (
    <canvas
      ref={ref}
      width={MAP_W}
      height={MAP_H}
      style={{ position: 'absolute', left: MAP_X, top: MAP_Y, width: MAP_W, height: MAP_H, opacity }}
    />
  );
}

function Panel({
  x,
  y,
  w,
  h,
  title,
  opacity,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  opacity: number;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        height: h,
        background: t.panel,
        border: `1px solid ${t.border}`,
        borderRadius: 6,
        overflow: 'hidden',
        opacity,
        transform: `translateY(${(1 - opacity) * 16}px)`,
      }}
    >
      <div
        style={{
          height: 40,
          background: t.panelHeader,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '0 16px',
          fontSize: 18,
          fontWeight: 600,
          color: t.text,
        }}
      >
        <span style={{ width: 10, height: 10, borderRadius: 2, background: t.accent }} />
        {title}
      </div>
      <div style={{ padding: '10px 16px' }}>{children}</div>
    </div>
  );
}
const Row = ({ label, value, highlight = 0 }: { label: string; value: ReactNode; highlight?: number }) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      height: 33,
      fontSize: 18,
      borderBottom: `1px solid ${t.border}`,
    }}
  >
    <span style={{ color: t.textDim }}>{label}</span>
    <span
      style={{
        fontFamily: t.mono,
        color: highlight > 0 ? t.accent : t.text,
        textShadow: highlight > 0 ? `0 0 ${12 * highlight}px ${t.accent}` : 'none',
      }}
    >
      {value}
    </span>
  </div>
);

const STEPS = ['Desenhe o espaço', 'Calcule o SPL', 'Otimize os ângulos'];
const STEP_SUBS = [
  'Piso e arquibancada, altura do ouvinte e o array suspenso.',
  'Soma coerente das 12 caixas, com absorção do ar (ISO 9613-1).',
  'Auto-splay de 1° a 8° em busca de cobertura uniforme.',
];
function StepTitle({ f }: { f: number }) {
  const starts = [0, STEP2, STEP3];
  return (
    <>
      {STEPS.map((title, i) => {
        const a = starts[i],
          b = starts[i + 1] ?? WORKSPACE_FRAMES;
        const o = Math.min(ramp(f, a + 4, a + 22), 1 - ramp(f, b - 14, b));
        if (o <= 0) return null;
        return (
          <div key={title} style={{ position: 'absolute', left: 80, top: 56, opacity: o, transform: `translateX(${(1 - o) * -24}px)` }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 18 }}>
              <span style={{ fontFamily: t.mono, fontSize: 44, color: t.accent, fontWeight: 600 }}>{i + 1}</span>
              <span style={{ fontSize: 50, fontWeight: 700, color: t.text, letterSpacing: -0.5 }}>{title}</span>
            </div>
            <div style={{ fontSize: 24, color: t.textDim, marginTop: 6, marginLeft: 46 }}>{STEP_SUBS[i]}</div>
          </div>
        );
      })}
    </>
  );
}

function polyline(points: number[][], progress: number) {
  // Desenha a polilinha até a fração `progress` do comprimento.
  const seg = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let left = progress * seg.reduce((a, b) => a + b, 0);
  const out = [points[0]];
  for (let i = 0; i < seg.length && left > 0; i++) {
    const k = Math.min(1, left / seg[i]);
    out.push([points[i][0] + (points[i + 1][0] - points[i][0]) * k, points[i][1] + (points[i + 1][1] - points[i][1]) * k]);
    left -= seg[i];
  }
  return out.map((p) => p.join(',')).join(' ');
}

const KPI_Y = 900;
function Kpis({ f }: { f: number }) {
  const b = data.before.summary,
    a = data.after.summary;
  const swap = ramp(f, STEP3 + 210, STEP3 + 240);
  const cur = swap > 0.5 ? a : b;
  const uniColor = (u: number) => (u <= 3 ? t.ok : u <= 6 ? t.warn : t.bad);
  const cards = [
    { label: 'SPL médio', value: `${br(cur.mean)} dB`, prev: `${br(b.mean)} dB` },
    { label: 'SPL máx', value: `${br(cur.max)} dB`, prev: `${br(b.max)} dB` },
    { label: 'SPL mín', value: `${br(cur.min)} dB`, prev: `${br(b.min)} dB` },
    { label: 'Uniformidade', value: `±${br(cur.uniformity)} dB`, prev: `±${br(b.uniformity)} dB`, color: uniColor(cur.uniformity) },
    { label: 'Cobertura (−6 dB)', value: `${br(cur.depth)} m`, prev: `${br(b.depth)} m` },
  ];
  const w = (MAP_W - 4 * 16) / 5;
  return (
    <>
      {cards.map((c, i) => {
        const o = ramp(f, STEP2 + 170 + i * 6, STEP2 + 195 + i * 6);
        const flash = swap > 0 && swap < 1 ? 1 - Math.abs(swap - 0.5) * 2 : 0;
        return (
          <div
            key={c.label}
            style={{
              position: 'absolute',
              left: MAP_X + i * (w + 16),
              top: KPI_Y,
              width: w,
              height: 118,
              background: t.kpi,
              border: `1px solid ${flash > 0 ? t.accent : t.border}`,
              borderRadius: 6,
              padding: '14px 18px',
              boxSizing: 'border-box',
              opacity: o,
              transform: `translateY(${(1 - o) * 14}px)`,
            }}
          >
            <div style={{ fontSize: 18, color: t.textDim }}>{c.label}</div>
            <div style={{ fontFamily: t.mono, fontSize: 38, fontWeight: 600, color: c.color ?? t.text, marginTop: 4 }}>{c.value}</div>
            <div style={{ fontFamily: t.mono, fontSize: 16, color: t.textDim, opacity: swap, marginTop: 2 }}>
              antes: {c.prev}
            </div>
          </div>
        );
      })}
    </>
  );
}

export function Workspace({ frame }: { frame: number }) {
  const f = frame;
  const opacity = Math.min(ramp(f, 0, 18), 1 - ramp(f, WORKSPACE_FRAMES - 24, WORKSPACE_FRAMES));
  const opt = data.optimizer;
  const before = data.before,
    after = data.after;

  // Passo 1: espaço e array.
  const floor = ramp(f, 10, 50);
  const audienceDraw = ramp(f, 30, 95);
  const dims = ramp(f, 70, 100);
  const morph = ramp(f, STEP3 + 150, STEP3 + 200);
  const boxes = lerpBoxes(before.boxes, after.boxes, morph);

  // Passo 2: mapa de SPL e curva.
  const reveal = ramp(f, STEP2 + 15, STEP2 + 100);
  const colorbar = ramp(f, STEP2 + 30, STEP2 + 55);
  const curvePanel = ramp(f, STEP2 + 95, STEP2 + 120);
  const curveBefore = ramp(f, STEP2 + 110, STEP2 + 175);

  // Passo 3: otimização (progresso real reportado pelo optimize()).
  const tablePanel = ramp(f, STEP3 + 5, STEP3 + 28);
  const pressed = f >= STEP3 + 40 && f < STEP3 + 48;
  const run = interpolate(f, [STEP3 + 45, STEP3 + 140], [0, 1], clamp);
  const percent = run <= 0 ? 0 : opt.progress[Math.min(opt.progress.length - 1, Math.floor(run * opt.progress.length))];
  const done = f >= STEP3 + 142;
  const mix = morph;
  const curveAfter = ramp(f, STEP3 + 190, STEP3 + 250);
  const callout = ramp(f, STEP3 + 270, STEP3 + 300);

  const audiencePts = [
    [X(data.venue.audience[0].startX), Y(0)],
    [X(data.venue.audience[0].endX), Y(0)],
    [X(data.venue.audience[1].endX), Y(data.venue.audience[1].endY)],
  ];

  // Curva SPL × distância alinhada ao mapa (mesmo eixo x).
  const PLOT_Y = 610,
    PLOT_H = 230,
    DB_LO = 60,
    DB_HI = 90;
  const PY = (db: number) => PLOT_Y + ((DB_HI - Math.max(DB_LO, Math.min(DB_HI, db))) / (DB_HI - DB_LO)) * PLOT_H;
  const curvePts = (c: number[][]) => c.map(([x, l]) => [X(x), PY(l)]);

  const splays = before.config.splayDeg.map((v, i) => [v, after.config.splayDeg[i]]);
  const tableSwap = ramp(f, STEP3 + 150, STEP3 + 170);

  return (
    <div style={{ position: 'absolute', inset: 0, opacity }}>
      <StepTitle f={f} />

      {/* Moldura do mapa */}
      <div
        style={{
          position: 'absolute',
          left: MAP_X - 1,
          top: MAP_Y - 1,
          width: MAP_W + 2,
          height: MAP_H + 2,
          border: `1px solid ${t.border}`,
          background: '#0a1017',
          opacity: floor,
        }}
      />
      <FieldCanvas reveal={reveal} mix={mix} opacity={1} />

      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {/* Palco e piso */}
        <line x1={X(g.left)} y1={Y(0)} x2={X(g.left) + (X(6) - X(g.left)) * floor} y2={Y(0)} stroke={t.textDim} strokeWidth={3} />
        <polyline points={polyline(audiencePts, audienceDraw)} fill="none" stroke={t.accent} strokeWidth={5} strokeLinejoin="round" />
        {/* Linha do ouvinte (+1,2 m) */}
        <polyline
          points={polyline(
            audiencePts.map(([x, y]) => [x, y - data.venue.listenerHeightM * K]),
            audienceDraw,
          )}
          fill="none"
          stroke="#ffffff"
          strokeOpacity={0.55}
          strokeDasharray="8 8"
          strokeWidth={2}
        />
        {/* Caixas */}
        {boxes.map((box, i) => {
          const o = ramp(f, 40 + i * 4, 52 + i * 4);
          return (
            <polygon
              key={i}
              points={box.map(([x, y]) => `${X(x)},${Y(y) - (1 - o) * 30}`).join(' ')}
              fill="#2a3644"
              stroke="#c9d6e3"
              strokeWidth={1.5}
              opacity={o}
            />
          );
        })}
        {/* Cotas */}
        <g opacity={dims} fontFamily={t.mono} fontSize={18} fill={t.textDim}>
          <line x1={X(-0.6)} y1={Y(0)} x2={X(-0.6)} y2={Y(data.before.config.trimHeightM)} stroke={t.textDim} strokeDasharray="4 4" />
          <text x={X(-0.6) + 20} y={Y(data.before.config.trimHeightM) - 12}>bumper 9,00 m</text>
          {[6, 35, 60].map((x) => (
            <text key={x} x={X(x)} y={Y(0) + 30} textAnchor="middle">
              {x} m
            </text>
          ))}
          <text x={X(58)} y={Y(6) + 34} textAnchor="middle">
            +6 m
          </text>
          <text x={X(20)} y={Y(0) - 46} textAnchor="middle" fill="#ffffff" fillOpacity={0.8} opacity={1 - reveal}>
            ouvinte a 1,2 m
          </text>
        </g>
      </svg>

      {/* Escala de cores */}
      <div style={{ position: 'absolute', left: MAP_X + MAP_W + 14, top: MAP_Y, opacity: colorbar }}>
        <div
          style={{
            width: 16,
            height: MAP_H,
            borderRadius: 3,
            background: `linear-gradient(to bottom, ${[0, 60, 120, 180, 240].map((h) => `hsl(${h} 85% 48%)`).join(', ')})`,
          }}
        />
        {[90, 80, 70, 60].map((db) => (
          <div
            key={db}
            style={{
              position: 'absolute',
              left: 24,
              top: ((UPPER - db) / RANGE) * MAP_H - 11,
              fontFamily: t.mono,
              fontSize: 16,
              color: t.textDim,
            }}
          >
            {db}
          </div>
        ))}
        <div style={{ position: 'absolute', left: -6, top: MAP_H + 8, fontSize: 15, color: t.textDim }}>dB</div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: MAP_X,
          top: MAP_Y - 34,
          fontSize: 18,
          color: t.textDim,
          opacity: colorbar,
        }}
      >
        Vista lateral · SPL em 1 kHz · {data.model} (modelo sintético de exemplo)
      </div>

      {/* SPL × distância */}
      <div
        style={{
          position: 'absolute',
          left: MAP_X - 1,
          top: 566,
          width: MAP_W + 2,
          height: 310,
          border: `1px solid ${t.border}`,
          borderRadius: 6,
          background: t.panel,
          opacity: curvePanel,
        }}
      />
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: curvePanel }}>
        <text x={MAP_X + 16} y={594} fontSize={18} fill={t.text} fontWeight={600} fontFamily={t.sans}>
          SPL × distância (1 kHz, altura do ouvinte)
        </text>
        {[60, 70, 80, 90].map((db) => (
          <g key={db}>
            <line x1={X(4)} x2={X(g.right)} y1={PY(db)} y2={PY(db)} stroke={t.border} />
            <text x={X(4) - 10} y={PY(db) + 6} textAnchor="end" fontSize={16} fill={t.textDim} fontFamily={t.mono}>
              {db}
            </text>
          </g>
        ))}
        {[10, 20, 30, 40, 50, 60].map((x) => (
          <text key={x} x={X(x)} y={PLOT_Y + PLOT_H + 26} textAnchor="middle" fontSize={16} fill={t.textDim} fontFamily={t.mono}>
            {x} m
          </text>
        ))}
        <polyline
          points={polyline(curvePts(before.curve), curveBefore)}
          fill="none"
          stroke={interpolate(curveAfter, [0, 0.3], [1, 0], clamp) > 0.5 ? t.accent : '#7d8a99'}
          strokeWidth={curveAfter > 0.15 ? 2.5 : 4}
          strokeDasharray={curveAfter > 0.15 ? '8 6' : undefined}
        />
        <polyline points={polyline(curvePts(after.curve), curveAfter)} fill="none" stroke={t.accent} strokeWidth={4} />
        <g opacity={curveAfter} fontSize={17} fontFamily={t.sans}>
          <line x1={MAP_X + 760} x2={MAP_X + 800} y1={588} y2={588} stroke="#7d8a99" strokeWidth={2.5} strokeDasharray="8 6" />
          <text x={MAP_X + 810} y={594} fill={t.textDim}>
            antes (2° fixos)
          </text>
          <line x1={MAP_X + 980} x2={MAP_X + 1020} y1={588} y2={588} stroke={t.accent} strokeWidth={4} />
          <text x={MAP_X + 1030} y={594} fill={t.text}>
            otimizado
          </text>
        </g>
      </svg>

      <Kpis f={f} />

      {/* Coluna direita */}
      <Panel x={1440} y={200} w={400} h={196} title="Recinto" opacity={ramp(f, 20, 42)}>
        <Row label="Piso" value="6 → 35 m" />
        <Row label="Arquibancada" value="35 → 60 m, +6 m" />
        <Row label="Ouvinte" value="1,2 m" />
        <Row label="Ar" value="20 °C · 50 %" />
      </Panel>
      <Panel x={1440} y={414} w={400} h={196} title="Array" opacity={ramp(f, 60, 82)}>
        <Row label="Modelo" value="GENERIC-LA12" />
        <Row label="Caixas" value="12" />
        <Row label="Altura do bumper" value={`${br(after.config.trimHeightM, 2)} m`} />
        <Row
          label="Inclinação do bumper"
          value={`${br(tableSwap > 0.5 ? after.config.bumperTiltDeg : before.config.bumperTiltDeg)}°`}
          highlight={tableSwap > 0 && tableSwap < 1 ? 1 : tableSwap >= 1 ? 0.4 : 0}
        />
      </Panel>
      <Panel x={1440} y={628} w={400} h={390} title="Ângulos entre caixas" opacity={tablePanel}>
        <div
          style={{
            height: 40,
            borderRadius: 6,
            background: pressed ? '#1558b5' : t.accentStrong,
            color: '#fff',
            fontSize: 18,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            overflow: 'hidden',
            transform: pressed ? 'scale(0.97)' : 'none',
          }}
        >
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${percent}%`, background: 'rgba(0,204,255,0.35)' }} />
          <span style={{ position: 'relative' }}>
            {done ? `✓ ${opt.evaluations} configurações avaliadas` : run > 0 ? `Otimizando… ${percent}%` : 'Otimizar ângulos'}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', columnGap: 22, marginTop: 8 }}>
          {splays.map(([a, b], i) => {
            const changed = a !== b;
            const v = tableSwap > 0.5 ? b : a;
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  height: 46,
                  alignItems: 'center',
                  borderBottom: `1px solid ${t.border}`,
                  fontSize: 18,
                }}
              >
                <span style={{ color: t.textDim, fontFamily: t.mono }}>
                  {i + 1}–{i + 2}
                </span>
                <span
                  style={{
                    fontFamily: t.mono,
                    fontSize: 22,
                    color: changed && tableSwap > 0.5 ? t.accent : t.text,
                  }}
                >
                  {v}°
                </span>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Destaque final do passo 3 */}
      <div
        style={{
          position: 'absolute',
          left: 1240,
          top: 40,
          width: 600,
          boxSizing: 'border-box',
          padding: '16px 22px',
          background: 'rgba(8,13,19,0.86)',
          border: `1px solid ${t.accent}`,
          borderRadius: 6,
          opacity: callout,
          transform: `translateY(${(1 - callout) * 12}px)`,
          boxShadow: `0 0 30px rgba(0,204,255,0.25)`,
        }}
      >
        <div style={{ fontSize: 22, color: t.text, fontWeight: 600 }}>Mesmas 12 caixas, só os ângulos mudaram</div>
        <div style={{ fontFamily: t.mono, fontSize: 21, color: t.accent, marginTop: 8 }}>
          Uniformidade ±{br(before.summary.uniformity)} → ±{br(after.summary.uniformity)} dB
        </div>
        <div style={{ fontFamily: t.mono, fontSize: 21, color: t.accent, marginTop: 4 }}>
          Cobertura −6 dB {br(before.summary.depth, 0)} → {br(after.summary.depth, 0)} m
        </div>
      </div>

      <div style={{ position: 'absolute', left: MAP_X, top: 1036, fontSize: 15, color: '#5d6b7a', opacity: colorbar }}>
        Mapas, curvas e métricas calculados pelo motor do VR Audio Predict v{data.engineVersion} (packages/core) · modelo de
        exemplo sintético, não é dado de fabricante
      </div>
    </div>
  );
}
