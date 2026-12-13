import { useEffect, useMemo, useRef, useState } from 'react';
import { useAllRoomExtras } from '../canvas/roomExtras';
import type { RoomRecord } from '../types';
import { matchRooms } from '../utils/roomLookup';
import { CampusView } from './CampusView';
import { ExplodedView } from './ExplodedView';
import { GalaxyView } from './GalaxyView';
import { COMMUNITY_ID, buildGraph } from './graph';
import { Inspector, type SuiteTab } from './Inspector';
import { KnowledgeView } from './KnowledgeView';
import { CAMPUS_KEY, GALAXY_KEY, loadLayout, saveLayout } from './layout';
import { OperationsView } from './OperationsView';
import { trackerScore } from './progress';
import { splatCoverage, splatRoomIds } from './splats/registry';
import { usePhotorealVersion } from './splats/PhotorealPanel';
import { Tracker } from './Tracker';
import type { Point, SpatialMode } from './types';
import './spatial.css';

const MODES: { id: SpatialMode; label: string }[] = [
  { id: 'campus', label: 'Campus' },
  { id: 'galaxy', label: 'Galaxy' },
  { id: 'exploded', label: 'Exploded' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'operations', label: 'Operations' },
];

export function SpatialHome(props: {
  rooms: RoomRecord[];
  initialRoomId?: string;
  oneDriveUrl: string;
  onOpenTab: (tab: SuiteTab) => void;
  onSelectRoom: (roomId: string) => void;
}) {
  const extras = useAllRoomExtras();
  const photorealVersion = usePhotorealVersion();
  const roomIds = useMemo(() => props.rooms.map((room) => room.id), [props.rooms]);
  const coverage = useMemo(() => splatCoverage(roomIds), [roomIds, photorealVersion]);
  const graph = useMemo(
    () => buildGraph(props.rooms, extras, props.oneDriveUrl),
    [props.rooms, extras, props.oneDriveUrl],
  );
  const root = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<SpatialMode>('exploded');
  const [selection, setSelection] = useState(props.initialRoomId || COMMUNITY_ID);
  const onSelectRoom = useRef(props.onSelectRoom);
  onSelectRoom.current = props.onSelectRoom;
  const [query, setQuery] = useState('');
  const [isolated, setIsolated] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [resetToken, setResetToken] = useState(0);
  const [campus, setCampus] = useState<Record<string, Point>>(() => loadLayout(CAMPUS_KEY));
  const [galaxy, setGalaxy] = useState<Record<string, Point>>(() => loadLayout(GALAXY_KEY));

  const entity = graph.byId.get(selection) || graph.byId.get(COMMUNITY_ID)!;
  const splatIds = useMemo(() => {
    const ids = splatRoomIds(roomIds);
    for (const id of [...ids]) {
      let current = graph.byId.get(id);
      const guard = new Set<string>();
      while (current?.parentId && !guard.has(current.parentId)) {
        guard.add(current.parentId);
        ids.add(current.parentId);
        current = graph.byId.get(current.parentId);
      }
    }
    return ids;
  }, [graph, roomIds, photorealVersion]);
  const photorealNote = `Photoreal captures ${coverage.captured} of ${coverage.total} units. Demo links: ${coverage.demos}.`;

  useEffect(() => {
    if (entity.roomId) onSelectRoom.current(entity.roomId);
  }, [entity.roomId]);

  const hits = useMemo(() => {
    const text = query.trim();
    if (text.length < 2 && !/\d/.test(text)) return [];
    const fromRooms = matchRooms(props.rooms, text).slice(0, 6).map((room) => room.id);
    const needle = text.toLowerCase();
    const fromGraph = graph.entities
      .filter((item) => item.kind !== 'room' && item.label.toLowerCase().includes(needle))
      .slice(0, 6)
      .map((item) => item.id);
    return [...fromRooms, ...fromGraph].filter((id, index, list) => list.indexOf(id) === index).slice(0, 8);
  }, [graph, props.rooms, query]);

  const choose = (id: string) => {
    if (!graph.byId.has(id)) return;
    setSelection(id);
    setQuery('');
  };

  const reset = () => {
    setCampus({});
    setGalaxy({});
    saveLayout(CAMPUS_KEY, {});
    saveLayout(GALAXY_KEY, {});
    setIsolated(false);
    setResetToken((value) => value + 1);
  };

  return (
    <div className="vv-os-root" ref={root}>
      <h1 id="page-title" tabIndex={-1} className="sr-only">Campus Memory</h1>
      <div className="vv-os-bar">
        <div className="vv-os-brand">
          <strong>Campus Memory</strong>
          <span>Layout moves stay in this workspace · {trackerScore()}%</span>
        </div>
        <div className="vv-os-modes" role="group" aria-label="Visualization mode">
          {MODES.map((item) => (
            <button key={item.id} type="button" aria-pressed={mode === item.id} onClick={() => setMode(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <form
          className="vv-os-search"
          onSubmit={(event) => {
            event.preventDefault();
            if (hits[0]) choose(hits[0]);
          }}
        >
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a unit or hall"
            aria-label="Find a unit or hall"
          />
          {hits.length > 0 && (
            <div className="vv-os-hits">
              {hits.map((id) => (
                <button key={id} type="button" className="vv-os-hit" onClick={() => choose(id)}>
                  {graph.byId.get(id)?.label || id}
                </button>
              ))}
            </div>
          )}
        </form>
        <div className="vv-os-tools">
          <button type="button" aria-pressed={isolated} onClick={() => setIsolated((value) => !value)}>Isolate</button>
          <button type="button" onClick={reset}>Reset layout</button>
          <button type="button" aria-pressed={trackerOpen} onClick={() => setTrackerOpen((value) => !value)}>Tracker</button>
          <button
            type="button"
            onClick={() => {
              const node = root.current;
              if (!node) return;
              if (document.fullscreenElement) void document.exitFullscreen();
              else void node.requestFullscreen();
            }}
          >
            Full screen
          </button>
          <button type="button" onClick={() => props.onOpenTab('pad')}>Pad</button>
        </div>
      </div>
      <div className="vv-os-body">
        {mode === 'campus' && (
          <CampusView
            graph={graph}
            positions={campus}
            selection={selection}
            isolated={isolated}
            resetToken={resetToken}
            splatIds={splatIds}
            onSelect={choose}
            onMove={(id, point) => {
              const next = { ...campus, [id]: point };
              setCampus(next);
              saveLayout(CAMPUS_KEY, next);
            }}
          />
        )}
        {mode === 'galaxy' && (
          <GalaxyView
            graph={graph}
            selection={selection}
            positions={galaxy}
            splatIds={splatIds}
            onSelect={choose}
            onMove={(id, point) => {
              const next = { ...galaxy, [id]: point };
              setGalaxy(next);
              saveLayout(GALAXY_KEY, next);
            }}
          />
        )}
        {mode === 'exploded' && <ExplodedView graph={graph} selection={selection} splatIds={splatIds} onSelect={choose} />}
        {mode === 'knowledge' && <KnowledgeView graph={graph} selection={selection} onSelect={choose} />}
        {mode === 'operations' && <OperationsView graph={graph} selection={selection} onSelect={choose} />}
        <Inspector
          entity={entity}
          graph={graph}
          rooms={props.rooms}
          extras={extras}
          onSelect={choose}
          onOpenTab={props.onOpenTab}
        />
        {trackerOpen && <Tracker onClose={() => setTrackerOpen(false)} photorealNote={photorealNote} />}
      </div>
    </div>
  );
}
