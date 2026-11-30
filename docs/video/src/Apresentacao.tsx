import { AbsoluteFill, Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { t } from './theme';
import { Workspace, WORKSPACE_FRAMES } from './Workspace';

/*
 * Roteiro (30 fps, sem áudio):
 *  0,0– 5,0 s  Abertura: logo VR Audio, "Audio Predict", "Predição acústica • Line Array".
 *  5,0–36,0 s  Passos 1–3 com o motor real: espaço → mapa de SPL → otimização dos ângulos.
 * 36,0–48,0 s  Tour pelas telas reais (docs/screenshots): Mapas, Array, Validação, Relatório.
 * 48,0–53,0 s  Encerramento: logo, plataformas (web, Windows, macOS).
 */
const INTRO = 150;
const TOUR_SHOT = 90;
const SHOTS = [
  ['shots/etapa-1-1920x1080.png', 'Mapas', 'Cobertura da plateia, vista lateral e SPL × distância numa só tela'],
  ['shots/etapa-4a-array-1920x1080.png', 'Array', 'Ângulos, mira por caixa e rigging com limites do bumper'],
  ['shots/validacao-tela-1920x1080.png', 'Validação', 'Motor comparado com referências do EASE GLL Viewer'],
  ['shots/etapa-4b-relatorio-1366x768.png', 'Relatório', 'Memorial de predição pronto para exportar em PDF'],
] as const;
const TOUR = TOUR_SHOT * SHOTS.length;
const OUTRO = 150;
export const DURATION = INTRO + WORKSPACE_FRAMES + TOUR + OUTRO;

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = Easing.bezier(0.33, 0, 0.2, 1);
const ramp = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], { ...clamp, easing: ease });

function Brand({ f, out }: { f: number; out: number }) {
  const logo = ramp(f, 8, 38);
  const name = ramp(f, 26, 52);
  const line = ramp(f, 44, 74);
  const sub = ramp(f, 58, 84);
  const tag = ramp(f, 80, 104);
  const fade = 1 - ramp(f, out - 18, out);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: fade }}>
      <div
        style={{
          position: 'absolute',
          width: 900,
          height: 900,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(0,204,255,0.16) 0%, rgba(0,204,255,0) 62%)',
          opacity: logo,
          transform: `scale(${0.8 + logo * 0.2})`,
        }}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
        <Img
          src={staticFile('logo-vr-audio.png')}
          style={{ width: 300, opacity: logo, transform: `scale(${0.9 + 0.1 * logo})`, filter: `drop-shadow(0 0 ${24 * logo}px rgba(0,204,255,0.45))` }}
        />
        <div style={{ opacity: name, transform: `translateX(${(1 - name) * 30}px)` }}>
          <div style={{ fontSize: 104, fontWeight: 700, color: t.text, letterSpacing: -2, lineHeight: 1 }}>Audio Predict</div>
        </div>
      </div>
      <div style={{ width: 760 * line, height: 2, background: t.accent, marginTop: 40, boxShadow: `0 0 16px ${t.accent}` }} />
      <div style={{ fontSize: 34, color: t.accent, marginTop: 28, opacity: sub, letterSpacing: 1 }}>Predição Acústica • Line Array</div>
      <div style={{ fontSize: 30, color: t.textDim, marginTop: 18, opacity: tag }}>
        Do desenho do espaço ao ângulo de cada caixa.
      </div>
    </AbsoluteFill>
  );
}

function Tour({ f }: { f: number }) {
  return (
    <AbsoluteFill>
      {SHOTS.map(([src, title, caption], i) => {
        const local = f - i * TOUR_SHOT;
        if (local < -12 || local > TOUR_SHOT + 12) return null;
        const o = Math.min(ramp(local, -12, 8), 1 - ramp(local, TOUR_SHOT - 8, TOUR_SHOT + 12));
        const zoom = interpolate(local, [-12, TOUR_SHOT + 12], [1, 1.05]);
        const text = ramp(local, 6, 22);
        return (
          <AbsoluteFill key={src} style={{ opacity: o }}>
            <div
              style={{
                position: 'absolute',
                left: 160,
                top: 70,
                width: 1600,
                height: 900,
                overflow: 'hidden',
                borderRadius: 10,
                border: `1px solid ${t.border}`,
                boxShadow: '0 30px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(0,204,255,0.18)',
              }}
            >
              <Img
                src={staticFile(src)}
                style={{ width: 1600, height: 900, transform: `scale(${zoom})`, transformOrigin: i % 2 ? '70% 30%' : '30% 40%' }}
              />
            </div>
            <div
              style={{
                position: 'absolute',
                left: 160,
                top: 990,
                display: 'flex',
                alignItems: 'baseline',
                gap: 20,
                opacity: text,
                transform: `translateY(${(1 - text) * 10}px)`,
              }}
            >
              <span style={{ fontSize: 40, fontWeight: 700, color: t.accent }}>{title}</span>
              <span style={{ fontSize: 30, color: t.text }}>{caption}</span>
            </div>
          </AbsoluteFill>
        );
      })}
    </AbsoluteFill>
  );
}

function Outro({ f }: { f: number }) {
  const chips = ['Web', 'Windows', 'macOS'];
  const c = ramp(f, 70, 95);
  const end = 1 - ramp(f, OUTRO - 20, OUTRO);
  return (
    <AbsoluteFill style={{ opacity: end }}>
      <Brand f={f} out={OUTRO + 100} />
      <div
        style={{
          position: 'absolute',
          top: 820,
          width: '100%',
          display: 'flex',
          justifyContent: 'center',
          gap: 20,
          opacity: c,
          transform: `translateY(${(1 - c) * 12}px)`,
        }}
      >
        {chips.map((chip) => (
          <span
            key={chip}
            style={{
              fontSize: 26,
              color: t.text,
              border: `1px solid ${t.accent}`,
              borderRadius: 999,
              padding: '10px 30px',
              background: 'rgba(0,204,255,0.08)',
            }}
          >
            {chip}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
}

function CornerLogo({ f }: { f: number }) {
  const o = Math.min(ramp(f, INTRO, INTRO + 20), 1 - ramp(f, DURATION - OUTRO - 15, DURATION - OUTRO));
  return (
    <div style={{ position: 'absolute', right: 80, bottom: 26, display: 'flex', alignItems: 'center', gap: 12, opacity: o * 0.9 }}>
      <Img src={staticFile('logo-vr-audio.png')} style={{ height: 30 }} />
      <span style={{ fontSize: 20, fontWeight: 600, color: t.text }}>Audio Predict</span>
    </div>
  );
}

export function Apresentacao() {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: t.bg, fontFamily: t.sans, color: t.text }}>
      <AbsoluteFill
        style={{
          background: 'radial-gradient(ellipse at 20% 0%, rgba(27,111,224,0.10), transparent 55%)',
        }}
      />
      <Sequence durationInFrames={INTRO}>
        <Brand f={frame} out={INTRO} />
      </Sequence>
      <Sequence from={INTRO} durationInFrames={WORKSPACE_FRAMES}>
        <Workspace frame={frame - INTRO} />
      </Sequence>
      <Sequence from={INTRO + WORKSPACE_FRAMES} durationInFrames={TOUR}>
        <Tour f={frame - INTRO - WORKSPACE_FRAMES} />
      </Sequence>
      <Sequence from={INTRO + WORKSPACE_FRAMES + TOUR} durationInFrames={OUTRO}>
        <Outro f={frame - INTRO - WORKSPACE_FRAMES - TOUR} />
      </Sequence>
      <CornerLogo f={frame} />
    </AbsoluteFill>
  );
}
