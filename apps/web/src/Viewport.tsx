import { useRef, useState, type ReactNode } from 'react';
export function Viewport({ children }: { children: ReactNode }) {
  const [zoom, setZoom] = useState(1),
    view = useRef<HTMLDivElement>(null),
    drag = useRef<{ x: number; y: number; left: number; top: number } | null>(
      null,
    );
  return (
    <>
      <div
        className="scene-window"
        ref={view}
        onPointerDown={(e) => {
          if (zoom === 1 || !view.current) return;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            left: view.current.scrollLeft,
            top: view.current.scrollTop,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (d && view.current) {
            view.current.scrollLeft = d.left + d.x - e.clientX;
            view.current.scrollTop = d.top + d.y - e.clientY;
          }
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <div style={{ width: zoom * 100 + '%', height: zoom * 100 + '%' }}>
          {children}
        </div>
      </div>
      <div className="tools">
        <button
          disabled={zoom <= 1}
          onClick={() => setZoom((z) => Math.max(1, z - 0.5))}
          aria-label="Reduzir zoom"
        >
          −
        </button>
        <small>{zoom * 100}%</small>
        <button
          disabled={zoom >= 4}
          onClick={() => setZoom((z) => Math.min(4, z + 0.5))}
          aria-label="Ampliar"
        >
          +
        </button>
        <button onClick={() => setZoom(1)}>Enquadrar</button>
      </div>
    </>
  );
}
