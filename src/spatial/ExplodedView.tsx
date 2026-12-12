import { useEffect, useState } from 'react';
import { BUILDINGS } from '../data/victoryVillageData';
import type { BuildingId } from '../types';
import { BUILDING_COLOR, STATUS_COLOR, shortBuilding } from './graph';
import type { SpatialEntity, SpatialGraph } from './types';

const ORDER: BuildingId[] = ['sand', 'sail', 'surf'];

export function ExplodedView(props: {
  graph: SpatialGraph;
  selection: string;
  splatIds: ReadonlySet<string>;
  onSelect: (id: string) => void;
}) {
  const { graph, selection, onSelect } = props;
  const selected = graph.byId.get(selection);
  const building: BuildingId = selected?.buildingId || 'sand';
  const [gap, setGap] = useState(28);
  const meta = BUILDINGS[building];
  const floors = Array.from({ length: meta.floors }, (_, index) => meta.floors - index);

  useEffect(() => {
    const node = document.querySelector(`[data-room="${CSS.escape(selection)}"]`);
    node?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selection, building]);

  return (
    <div className="vv-os-exploded">
      <div className="vv-os-bar" style={{ position: 'sticky', top: 0 }}>
        <span className="vv-os-kicker" style={{ margin: 0 }}>Diagrammatic plates</span>
        {ORDER.map((id) => (
          <button key={id} type="button" aria-pressed={building === id} onClick={() => onSelect(`building:${id}`)}>
            {shortBuilding(id)}
          </button>
        ))}
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          Separation
          <input type="range" min={8} max={72} value={gap} onChange={(event) => setGap(Number(event.target.value))} />
        </label>
      </div>
      {floors.map((floor) => {
        const floorId = `floor:${building}:${floor}`;
        const floorEntity = graph.byId.get(floorId);
        const rooms = graph.entities.filter((entity) => entity.kind === 'room' && entity.parentId === floorId);
        return (
          <div key={floorId}>
            <article className="vv-os-plate" style={{ borderColor: BUILDING_COLOR[building] }}>
              <header>
                <button type="button" onClick={() => onSelect(floorId)}>
                  {floorEntity?.label || `Floor ${floor}`}
                  {props.splatIds.has(floorId) && <i className="vv-os-splat-dot" title="A unit on this floor has a photoreal link" />}
                </button>
                <span className="vv-os-note">{rooms.length} units</span>
              </header>
              <div className="vv-os-floor">
                {rooms.map((room) => (
                  <UnitButton key={room.id} room={room} on={selection === room.id} photoreal={props.splatIds.has(room.id)} onSelect={onSelect} />
                ))}
                {rooms.length === 0 && <p className="vv-os-note">No units on this floor in the suite records.</p>}
              </div>
            </article>
            <div className="vv-os-gap" style={{ height: gap }} />
          </div>
        );
      })}
    </div>
  );
}

function UnitButton(props: { room: SpatialEntity; on: boolean; photoreal: boolean; onSelect: (id: string) => void }) {
  const number = props.room.label.split(' ').slice(-1)[0];
  return (
    <button
      type="button"
      data-room={props.room.id}
      className={props.on ? 'is-on' : ''}
      aria-label={props.photoreal ? `${number}, photoreal link` : undefined}
      style={{ borderColor: props.room.status ? STATUS_COLOR[props.room.status] : undefined }}
      onClick={() => props.onSelect(props.room.id)}
    >
      {number}
      {props.photoreal && <i className="vv-os-splat-dot" aria-hidden="true" />}
    </button>
  );
}
