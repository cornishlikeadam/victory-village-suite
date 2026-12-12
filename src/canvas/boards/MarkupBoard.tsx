import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { BoardContentProps } from '../types';

type Stroke = { color: 'ink' | 'amber' | 'red'; points: number[] };

function readStrokes(content: BoardContentProps['data']['content']): Stroke[] {
  const raw = content?.strokes;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as { color?: unknown; points?: unknown };
    const color = row.color === 'amber' || row.color === 'red' || row.color === 'ink' ? row.color : 'ink';
    const points = Array.isArray(row.points) ? row.points.filter((n): n is number => typeof n === 'number') : [];
    return points.length >= 4 ? [{ color, points }] : [];
  });
}

const STROKE = { ink: 'rgb(var(--ink))', amber: 'rgb(var(--accent))', red: 'rgb(var(--bad))' };

export function MarkupBoard({ data, updateContent }: BoardContentProps) {
  const strokes = readStrokes(data.content);
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;
  const [color, setColor] = useState<Stroke['color']>('amber');
  const svgRef = useRef<SVGSVGElement>(null);
  const drawing = useRef<number[] | null>(null);

  const point = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return [0, 0];
    return [Math.round(e.clientX - rect.left), Math.round(e.clientY - rect.top)];
  };

  return (
    <div className="vv-stack" style={{ height: '100%' }}>
      <div className="vv-row">
        {(['ink', 'amber', 'red'] as const).map((name) => (
          <button key={name} type="button" className="vv-chip" aria-pressed={color === name} onClick={() => setColor(name)}>{name}</button>
        ))}
        <button type="button" className="vv-btn vv-btn-sm" style={{ marginLeft: 'auto' }} onClick={() => updateContent({ strokes: [] })} disabled={strokes.length === 0}>Clear</button>
      </div>
      <svg
        ref={svgRef}
        className="vv-markup"
        aria-label="Markup drawing"
        onPointerDown={(e) => {
          (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          const [x, y] = point(e);
          drawing.current = [x, y, x + 1, y];
          const next = [...strokesRef.current, { color, points: drawing.current }];
          strokesRef.current = next;
          updateContent({ strokes: next });
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const [x, y] = point(e);
          const prevX = drawing.current[drawing.current.length - 2];
          const prevY = drawing.current[drawing.current.length - 1];
          if (Math.hypot(x - prevX, y - prevY) < 2) return;
          if (drawing.current.length > 800) return;
          drawing.current = [...drawing.current, x, y];
          const next = strokesRef.current.slice();
          next[next.length - 1] = { color, points: drawing.current };
          strokesRef.current = next;
          updateContent({ strokes: next });
        }}
        onPointerUp={() => { drawing.current = null; }}
      >
        {strokes.map((stroke, index) => (
          <polyline key={index} fill="none" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" points={stroke.points.join(' ')} style={{ stroke: STROKE[stroke.color] }} />
        ))}
      </svg>
    </div>
  );
}
