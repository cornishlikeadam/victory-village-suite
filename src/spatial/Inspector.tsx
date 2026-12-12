import { ARCHETYPE_CATALOG } from '../data/victoryVillageData';
import { OCCUPANCY_LABEL, FLAG_LABEL, type RoomExtras } from '../canvas/roomExtras';
import type { RoomRecord } from '../types';
import { STATUS_LABEL, ancestorIds, shortBuilding } from './graph';
import { PhotorealPanel } from './splats/PhotorealPanel';
import type { SpatialEntity, SpatialGraph } from './types';

const HASH_TAB = {
  rooms: 'directory_suite',
  tasks: 'workspace',
  floors: 'boards',
  measurements: 'field_calculator',
  starrez: 'starrez_deduplicator',
  furniture: 'furniture_formulas',
  pad: 'pad',
} as const;

export type SuiteTab = (typeof HASH_TAB)[keyof typeof HASH_TAB];

const REL_WORD: Record<string, string> = {
  contains: 'Contains',
  located_in: 'Located in',
  applies_to: 'Applies to',
  assigned_to: 'Assigned to',
  maintained_by: 'Maintained by',
  related_to: 'Related to',
  requires: 'Requires',
  scheduled_at: 'Scheduled at',
  documented_by: 'Documented by',
};

export function Inspector(props: {
  entity: SpatialEntity;
  graph: SpatialGraph;
  rooms: RoomRecord[];
  extras: Record<string, RoomExtras>;
  onSelect: (id: string) => void;
  onOpenTab: (tab: SuiteTab) => void;
}) {
  const { entity, graph, rooms, extras, onSelect, onOpenTab } = props;
  const crumbs = ancestorIds(graph, entity.id).reverse();
  const room = entity.roomId ? rooms.find((item) => item.id === entity.roomId) : undefined;
  const extra = room ? extras[room.id] : undefined;
  const related = graph.edges.filter((item) => item.from === entity.id || item.to === entity.id);
  const dutyRooms = entity.id.startsWith('duty:') && entity.buildingId && entity.status
    ? rooms.filter((item) => item.building === entity.buildingId && item.status === entity.status)
    : [];

  const openHref = (href: string) => {
    if (href.startsWith('#')) {
      const tab = HASH_TAB[href.slice(1) as keyof typeof HASH_TAB];
      if (tab) onOpenTab(tab);
      return;
    }
    window.open(href, '_blank', 'noopener,noreferrer');
  };

  return (
    <aside className="vv-os-inspector" aria-label="Property inspector">
      <p className="vv-os-crumbs">
        {crumbs.map((id, index) => {
          const item = graph.byId.get(id);
          if (!item) return null;
          return (
            <span key={id}>
              {index > 0 ? ' / ' : ''}
              <button type="button" onClick={() => onSelect(id)}>{item.label}</button>
            </span>
          );
        })}
      </p>
      <p className="vv-os-kicker">{entity.kind}</p>
      <h2>{entity.label}</h2>
      <p className="vv-os-summary">{entity.summary}</p>
      {entity.placeholder && <p className="vv-os-note">Placeholder geometry. Not a survey of the building.</p>}

      {room && (
        <section className="vv-os-section">
          <h3>Room record</h3>
          <ul>
            <li>{STATUS_LABEL[room.status]}{entity.beds ? ` · ${entity.beds} beds` : ''}</li>
            <li>{ARCHETYPE_CATALOG[room.archetype]?.title || room.archetype}</li>
            {extra && <li>Occupancy: {OCCUPANCY_LABEL[extra.occupancy]}</li>}
            {extra?.checklist && <li>Checklist: {extra.checklist.filter((item) => item.done).length} of {extra.checklist.length}</li>}
            {room.occupantNote && <li>Note on the room record: {room.occupantNote}</li>}
          </ul>
          <div className="vv-os-modes" style={{ marginTop: 8 }}>
            <button type="button" onClick={() => { onSelect(room.id); onOpenTab('directory_suite'); }}>Open in Rooms</button>
            <button type="button" onClick={() => onOpenTab('boards')}>Floors</button>
            <button type="button" onClick={() => onOpenTab('field_calculator')}>Measurements</button>
          </div>
          {extra && (extra.flags || []).filter((flag) => !flag.resolvedAt).length > 0 && (
            <ul style={{ marginTop: 8 }}>
              {(extra.flags || []).filter((flag) => !flag.resolvedAt).map((flag) => (
                <li key={flag.id}>{FLAG_LABEL[flag.kind]}{flag.note ? ` — ${flag.note}` : ''}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {dutyRooms.length > 0 && (
        <section className="vv-os-section">
          <h3>Units with this status</h3>
          <ul>
            {dutyRooms.slice(0, 12).map((item) => (
              <li key={item.id}>
                <button type="button" className="vv-os-link" onClick={() => onSelect(item.id)}>
                  {shortBuilding(item.building)} {item.roomNumber}
                </button>
              </li>
            ))}
          </ul>
          {dutyRooms.length > 12 && <p className="vv-os-note">Showing 12 of {dutyRooms.length}. Search a unit number to jump to it.</p>}
        </section>
      )}

      <PhotorealPanel entity={entity} graph={graph} roomIds={rooms.map((item) => item.id)} />

      {entity.href && (
        <section className="vv-os-section">
          <h3>Open</h3>
          <button type="button" className="vv-os-link" onClick={() => openHref(entity.href || '')}>
            {entity.href.startsWith('#') ? 'Open in the suite' : 'Open link'}
          </button>
        </section>
      )}

      {related.length > 0 && (
        <section className="vv-os-section">
          <h3>Related</h3>
          <ul>
            {related.slice(0, 14).map((item) => {
              const otherId = item.from === entity.id ? item.to : item.from;
              const other = graph.byId.get(otherId);
              if (!other) return null;
              return (
                <li key={item.id}>
                  <button type="button" className="vv-os-link" onClick={() => onSelect(other.id)}>
                    <span>{other.label}</span>
                    <span className="vv-os-note">{REL_WORD[item.type] || item.type}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </aside>
  );
}
