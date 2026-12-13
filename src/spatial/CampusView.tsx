import { useEffect, useRef, useState } from 'react';
import { BUILDINGS } from '../data/victoryVillageData';
import type { BuildingId } from '../types';
import { BUILDING_COLOR } from './graph';
import { CAMPUS_HOME } from './layout';
import type { Point, SpatialGraph } from './types';

const ORDER: BuildingId[] = ['sand', 'sail', 'surf'];

export function CampusView(props: {
  graph: SpatialGraph;
  positions: Record<string, Point>;
  selection: string;
  isolated: boolean;
  resetToken: number;
  splatIds: ReadonlySet<string>;
  onSelect: (id: string) => void;
  onMove: (id: string, point: Point) => void;
}) {
  const { graph, positions, selection, isolated, resetToken, onSelect, onMove } = props;
  const stage = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const selected = graph.byId.get(selection);
  const focus = selected?.buildingId;

  useEffect(() => {
    setZoom(1);
    setPan({ x: 24, y: 24 });
  }, [resetToken]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setZoom((value) => Math.min(1.8, Math.max(0.45, value * (event.deltaY > 0 ? 0.92 : 1.08))));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const pointFor = (id: BuildingId): Point => positions[`building:${id}`] || CAMPUS_HOME[id];

  return (
    <div
      ref={stage}
      className="vv-os-stage"
      aria-label="Campus canvas"
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest('[data-building]')) return;
        const startX = event.clientX;
        const startY = event.clientY;
        const origin = { ...pan };
        const move = (ev: PointerEvent) => setPan({ x: origin.x + ev.clientX - startX, y: origin.y + ev.clientY - startY });
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      }}
    >
      <div className="vv-os-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
        {ORDER.map((id) => {
          if (isolated && focus && focus !== id) return null;
          const meta = BUILDINGS[id];
          const entity = graph.byId.get(`building:${id}`);
          const at = pointFor(id);
          return (
            <button
              key={id}
              type="button"
              data-building={`building:${id}`}
              className={`vv-os-block ${selection === `building:${id}` || focus === id ? 'is-on' : ''}`}
              style={{ left: at.x, top: at.y, borderColor: BUILDING_COLOR[id] }}
              onPointerDown={(event) => {
                event.stopPropagation();
                const origin = pointFor(id);
                const startX = event.clientX;
                const startY = event.clientY;
                let moved = false;
                const move = (ev: PointerEvent) => {
                  const dx = (ev.clientX - startX) / zoom;
                  const dy = (ev.clientY - startY) / zoom;
                  if (Math.hypot(dx, dy) > 4) moved = true;
                  onMove(`building:${id}`, { x: origin.x + dx, y: origin.y + dy });
                };
                const up = () => {
                  window.removeEventListener('pointermove', move);
                  window.removeEventListener('pointerup', up);
                  if (!moved) onSelect(`building:${id}`);
                };
                window.addEventListener('pointermove', move);
                window.addEventListener('pointerup', up);
              }}
            >
              <p className="vv-os-kicker">Placeholder massing</p>
              <header>
                <h2>{entity?.label || id}</h2>
                <span>{entity?.count ?? 0}</span>
              </header>
              <div className="vv-os-mass" aria-hidden="true">
                {Array.from({ length: meta.floors }, (_, index) => (
                  <i key={index} style={{ background: BUILDING_COLOR[id], opacity: 0.35 + index / (meta.floors * 2) }} />
                ))}
              </div>
              <p className="vv-os-note">
                {meta.floors} floors · {meta.address}
                {props.splatIds.has(`building:${id}`) && <i className="vv-os-splat-dot" title="A unit in this hall has a photoreal link" />}
              </p>
            </button>
          );
        })}
      </div>
      <div className="vv-os-zoom">Zoom {Math.round(zoom * 100)}%. Drag empty space to pan. Drag a hall to rearrange this workspace.</div>
    </div>
  );
}
