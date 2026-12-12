import React, { useMemo, useState } from 'react';
import { BuildingId, RoomRecord, RoomStatus } from '../types';
import { BUILDINGS } from '../data/victoryVillageData';
import { ARCHETYPE_CATALOG } from '../data/victoryVillageData';
import { computeStarRezManifest } from '../utils/spatialCalculators';

const STATUS_SHORT: Record<RoomStatus, string> = {
  unvisited: 'To do',
  occupied_skip: 'Occupied',
  measured: 'Measured',
  cloned_archetype: 'Copy',
  rendered_uploaded: '3D done',
};

const DONE: RoomStatus[] = ['rendered_uploaded', 'measured', 'cloned_archetype'];

const STATUS_COLOR: Record<RoomStatus, string> = {
  rendered_uploaded: 'text-[rgb(var(--c-4cc38a))]',
  measured: 'text-[rgb(var(--c-f7931a))]',
  cloned_archetype: 'text-[rgb(var(--c-cfc9be))]',
  occupied_skip: 'text-[rgb(var(--c-ff8b8e))]',
  unvisited: 'text-[rgb(var(--c-85858b))]',
};


// Verified from VICTORY VILLAGE - REVIEW HERE · 5 - Sail layout groups / Sail_Layout_Groups.csv
// (+ All_Units_From_Zoom_Docs.csv). Keep app archetype for rendering; show verified layout when known.
const VERIFIED_SAIL_FLOOR1_LAYOUT: Record<string, string> = {
  '2106': 'S-STD: 2BR suite, standard',
  '2107': 'S-STD: 2BR suite, standard',
  '2109': 'S-STD: 2BR suite, standard',
  '2110': 'S-STD: 2BR suite, standard',
  '2111': 'S-STD: 2BR suite, standard (confidence medium)',
  '2112': 'S-ADA: 2BR suite, accessible',
  '2114': 'D-NARROW: 1BR double, suite-shaped living (1 end window)',
  '2115': 'S-M: 2BR suite, mirrored',
};

function verifiedLayout(room: RoomRecord): string | null {
  if (room.building === 'sail' && room.floor === 1) return VERIFIED_SAIL_FLOOR1_LAYOUT[room.roomNumber] || null;
  return null;
}

function notDoneReason(room: RoomRecord): string | null {
  if (DONE.includes(room.status)) return null;
  switch (room.status) {
    case 'occupied_skip':
      return 'Occupied / skipped';
    case 'measured':
      return 'Measured, not rendered + uploaded yet';
    case 'cloned_archetype':
      return 'Copied layout, not rendered + uploaded yet';
    default:
      return 'Not visited, or rendered output not marked';
  }
}

function dimensionsOf(room: RoomRecord): string {
  const s = room.subRooms?.[0];
  if (!s) return '—';
  return `${s.lengthFt}'${s.lengthIn}" × ${s.widthFt}'${s.widthIn}"`;
}

export function FloorBoards({
  rooms,
  building: initialBuilding,
  onSelectRoom,
}: {
  rooms: RoomRecord[];
  building?: BuildingId;
  onSelectRoom?: (roomId: string) => void;
}) {
  const [building, setBuilding] = useState<BuildingId>(initialBuilding || 'sail');
  const [floorFilter, setFloorFilter] = useState<number | 'all'>(1);

  const floorCounts = useMemo(() => BUILDINGS[building].floors, [building]);
  const starrez = useMemo(() => computeStarRezManifest(rooms), [rooms]);
  const starrezFileByRoom = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of starrez) {
      if (entry.building.toLowerCase() !== building) continue;
      for (const roomNumber of entry.coversRooms) map.set(roomNumber, entry.filename);
    }
    return map;
  }, [starrez, building]);

  const buildingRooms = rooms.filter((r) => r.building === building);
  const shownFloors =
    floorFilter === 'all'
      ? Array.from({ length: floorCounts }, (_, i) => i + 1)
      : [floorFilter];

  return (
    <section className="space-y-5" aria-label="Floor boards">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border">
        <div>
          <p className="text-[12px] font-mono text-[rgb(var(--c-f7931a))]">FLOOR BOARDS</p>
          <h2 className="text-[22px] font-medium text-[rgb(var(--c-ededed))]">Board per floor, room by room</h2>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(['sand', 'sail', 'surf'] as BuildingId[]).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBuilding(b)}
              className={`min-h-11 md:min-h-0 px-3 py-1.5 rounded-[8px] border text-[12px] capitalize ${
                building === b ? 'bg-[rgb(var(--c-f7931a))] text-[rgb(var(--c-141415))] border-[rgb(var(--c-f7931a))]' : 'hairline-border text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 p-3 rounded-[12px] bg-[rgb(var(--c-141415))] border hairline-border">
        <button
          type="button"
          onClick={() => setFloorFilter('all')}
          className={`px-2.5 py-1 rounded-[6px] text-[12px] font-mono ${floorFilter === 'all' ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))]' : 'text-[rgb(var(--c-85858b))]'}`}
        >
          All floors
        </button>
        {Array.from({ length: floorCounts }, (_, i) => i + 1).map((fl) => (
          <button
            key={fl}
            type="button"
            onClick={() => setFloorFilter(fl)}
            className={`px-2.5 py-1 rounded-[6px] text-[12px] font-mono ${floorFilter === fl ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-f7931a))]' : 'text-[rgb(var(--c-85858b))]'}`}
          >
            Floor {fl}
          </button>
        ))}
      </div>

      {shownFloors.map((floorNum) => {
        const floorRooms = buildingRooms.filter((r) => r.floor === floorNum).sort((a, b) => a.roomNumber.localeCompare(b.roomNumber));
        if (floorRooms.length === 0) return null;
        const doneCount = floorRooms.filter((r) => DONE.includes(r.status)).length;
        const notDoneAll = floorRooms.filter((r) => !DONE.includes(r.status));
        return (
          <div key={floorNum} className="vv-rise p-4 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b hairline-border">
              <span className="font-mono text-[14px] font-semibold text-[rgb(var(--c-ededed))]">
                {building.toUpperCase()} — FLOOR {floorNum}
              </span>
              <span className="font-mono text-[12px] text-[rgb(var(--c-85858b))]">
                {doneCount}/{floorRooms.length} done · {floorRooms.length - doneCount} not done
              </span>
            </div>

            {notDoneAll.length > 0 && (
              <p className="text-[12px] text-[rgb(var(--c-a1a1a6))]">
                Not done on this floor:{' '}
                <span className="font-mono text-[rgb(var(--c-e9b44c))]">{notDoneAll.map((r) => r.roomNumber).join(', ')}</span>
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {floorRooms.map((room) => {
                const reason = notDoneReason(room);
                const archetype = verifiedLayout(room) || ARCHETYPE_CATALOG[room.archetype]?.title || room.archetype;
                const starrezFile = starrezFileByRoom.get(room.roomNumber) || '—';
                const rendered = room.status === 'rendered_uploaded';
                return (
                  <article key={room.id} className="p-3 rounded-[10px] border hairline-border bg-[rgb(var(--c-141415))] space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[15px] font-semibold text-[rgb(var(--c-ededed))] tabular-nums">{room.roomNumber}</span>
                      <span className={`font-mono text-[11px] ${STATUS_COLOR[room.status]}`}>{STATUS_SHORT[room.status]}</span>
                    </div>
                    <p className="text-[12px] text-[rgb(var(--c-a1a1a6))] leading-[17px]">{archetype}</p>
                    <p className="text-[12px] font-mono text-[rgb(var(--c-ededed))]">
                      {dimensionsOf(room)} · {room.subRooms?.length || 0} spaces
                    </p>
                    <div className="text-[11px] space-y-1">
                      <p className="text-[rgb(var(--c-85858b))]">
                        Rendered views:{' '}
                        <span className={rendered ? 'text-[rgb(var(--c-4cc38a))]' : 'text-[rgb(var(--c-85858b))]'}>{rendered ? 'marked in OneDrive' : 'not marked'}</span>
                      </p>
                      <p className="text-[rgb(var(--c-85858b))]">
                        StarRez: <span className="font-mono text-[rgb(var(--c-e9b44c))]">{starrezFile}</span>
                      </p>
                      {reason && <p className="text-[rgb(var(--c-e9b44c))]">Why not done: {reason}</p>}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onSelectRoom?.(room.id)}
                        className="min-h-11 md:min-h-0 px-2.5 py-1 rounded-[6px] border hairline-border bg-[rgb(var(--c-232325))] text-[12px] text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-2e2e32))]"
                      >
                        Open room
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectRoom?.(room.id)}
                        className="min-h-11 md:min-h-0 px-2.5 py-1 rounded-[6px] border hairline-border bg-[rgb(var(--c-232325))] text-[12px] text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-2e2e32))]"
                      >
                        Board
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        );
      })}

    </section>
  );
}
