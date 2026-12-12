import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Copy, Download, FileSpreadsheet, Upload } from 'lucide-react';
import type { BoardContentProps } from '../types';
import { roomLabel, useCanvas } from '../CanvasContext';
import { setDragItem } from '../dnd';
import { OverheadBlueprintPreview } from '../../components/OverheadBlueprintPreview';
import { RoomMeasurements } from '../../components/RoomMeasurements';
import { FurnitureFitCard } from '../../components/FurnitureFitCard';
import { SuiteFurnitureManifestCard } from '../../components/SuiteFurnitureManifestCard';
import { RoomWorkspace } from '../../components/RoomWorkspace';
import { FloorBoards } from '../../components/FloorBoards';
import { OneDriveFlashUploadCard } from '../../components/OneDriveFlashUploadCard';

/**
 * Boards that wrap the app's existing tools, so the same features work inline on the canvas.
 * Each one follows its board's roomId (or the selected room when none is set).
 */
function useBoardRoom(data: BoardContentProps['data']) {
  const ctx = useCanvas();
  const room = ctx.roomById.get(data.roomId ?? ctx.selectedRoomId) ?? ctx.rooms[0];
  return { ctx, room };
}

function RoomBar({ data, update }: Pick<BoardContentProps, 'data' | 'update'>) {
  const { ctx, room } = useBoardRoom(data);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  if (!room) return null;
  const go = () => {
    const num = q.replace(/[^0-9]/g, '');
    const hit = ctx.rooms.find((r) => r.roomNumber === num);
    if (!hit) { setMsg(q.trim() ? `No unit ${q.trim()}` : ''); return; }
    setMsg('');
    setQ('');
    update({ roomId: hit.id });
  };
  return (
    <div className="vv-row-between" style={{ marginBottom: 12 }}>
      <button
        type="button"
        className="vv-chip"
        draggable
        onDragStart={(e) => setDragItem(e, { type: 'room', roomId: room.id })}
        onClick={() => ctx.focusRoom(room.id)}
        title="Show this unit on the canvas. Drag it onto another board."
      >
        <span className="vv-status-dot vv-dot" data-status={room.status} aria-hidden="true" />
        {roomLabel(room)}
      </button>
      <form className="vv-row" onSubmit={(e) => { e.preventDefault(); go(); }} style={{ maxWidth: 190 }}>
        <label className="sr-only" htmlFor={`rb-${data.kind}-${room.id}`}>Switch unit</label>
        <input id={`rb-${data.kind}-${room.id}`} className="vv-field" style={{ height: 28 }} placeholder="Switch unit…" value={q} onChange={(e) => setQ(e.target.value)} aria-describedby={msg ? `rbm-${data.kind}` : undefined} />
      </form>
      {msg && <span id={`rbm-${data.kind}`} role="status" className="vv-muted" style={{ fontSize: 12 }}>{msg}</span>}
    </div>
  );
}

export function FloorPlanBoard({ data, update }: BoardContentProps) {
  const { room } = useBoardRoom(data);
  if (!room) return <p className="vv-empty">No unit selected.</p>;
  return (
    <div className="vv-legacy">
      <RoomBar data={data} update={update} />
      <OverheadBlueprintPreview room={room} />
    </div>
  );
}

export function MeasurementsBoard({ data, update }: BoardContentProps) {
  const { ctx, room } = useBoardRoom(data);
  if (!room) return <p className="vv-empty">No unit selected.</p>;
  return (
    <div className="vv-legacy vv-stack" style={{ gap: 16 }}>
      <RoomBar data={data} update={update} />
      <RoomMeasurements
        key={room.id}
        room={room}
        onChange={(r) => ctx.updateRoom(r)}
        onOpen={() => ctx.openClassic('field_calculator')}
        saveStatus={ctx.saveStatus}
      />
      <FurnitureFitCard room={room} compact />
    </div>
  );
}

export function FurnitureBoard({ data, update }: BoardContentProps) {
  const { room } = useBoardRoom(data);
  if (!room) return <p className="vv-empty">No unit selected.</p>;
  return (
    <div className="vv-legacy vv-stack" style={{ gap: 16 }}>
      <RoomBar data={data} update={update} />
      <SuiteFurnitureManifestCard room={room} />
    </div>
  );
}

export function TasksBoard({ data, update }: BoardContentProps) {
  const { ctx, room } = useBoardRoom(data);
  if (!room) return <p className="vv-empty">No unit selected.</p>;
  return (
    <div className="vv-legacy">
      <RoomBar data={data} update={update} />
      <RoomWorkspace
        key={room.id}
        room={room}
        rooms={ctx.rooms}
        onRoom={(id) => update({ roomId: id })}
        onMeasurements={() => ctx.openBoard('measurements', { roomId: room.id })}
        onUpdateRoom={(r) => ctx.updateRoom(r)}
        roomSaveStatus={ctx.saveStatus}
      />
    </div>
  );
}

export function FloorsBoard({ data }: BoardContentProps) {
  const ctx = useCanvas();
  return (
    <div className="vv-legacy">
      <FloorBoards
        key={data.building || 'sand'}
        rooms={ctx.rooms}
        building={data.building || 'sand'}
        onSelectRoom={(roomId) => ctx.focusRoom(roomId)}
      />
    </div>
  );
}

export function OneDriveBoard({ data, update }: BoardContentProps) {
  const { ctx, room } = useBoardRoom(data);
  return (
    <div className="vv-legacy vv-stack" style={{ gap: 14 }}>
      <a className="vv-btn" href={ctx.oneDriveUrl} target="_blank" rel="noreferrer" style={{ alignSelf: 'flex-start' }}>
        Open the Residence Hall Floor Plans folder <ArrowUpRight size={14} aria-hidden="true" />
        <span className="sr-only">(opens OneDrive in a new tab)</span>
      </a>
      <p className="vv-muted" style={{ margin: 0, fontSize: 12.5 }}>You need your SCAD sign-in to open it.</p>
      {room && (
        <>
          <RoomBar data={data} update={update} />
          <OneDriveFlashUploadCard room={room} />
        </>
      )}
    </div>
  );
}

const ZOOM_DOCS: Array<{ name: string; url: string }> = [
  { name: 'Sand', url: 'https://docs.zoom.us/database/6fneWQDSQfK44tzJcoiEnA' },
  { name: 'Sail', url: 'https://docs.zoom.us/database/ZPAvSzloSj-pelLnICGi_w' },
  { name: 'Surf', url: 'https://docs.zoom.us/database/rwsNaFveScyMakKrz5UHoA' },
];

export function SourcesBoard(_: BoardContentProps) {
  return (
    <div className="vv-stack">
      <p className="vv-muted" style={{ margin: 0, fontSize: 12.5 }}>The closing-inspection tables are the source for unit counts and photos.</p>
      <ul className="vv-list">
        {ZOOM_DOCS.map((d) => (
          <li key={d.name}>
            <a href={d.url} target="_blank" rel="noreferrer" className="vv-row-between" style={{ width: '100%', color: 'inherit', textDecoration: 'none' }}>
              <span>{d.name} table</span>
              <ArrowUpRight size={14} className="vv-muted" aria-hidden="true" />
              <span className="sr-only">(opens Zoom Docs in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BackupBoard(_: BoardContentProps) {
  const ctx = useCanvas();
  return (
    <div className="vv-stack">
      <p className="vv-muted" style={{ margin: 0, fontSize: 12.5 }}>Download a copy of every room record, or load one back.</p>
      <div className="vv-row" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="vv-btn" onClick={ctx.exportCsv}><FileSpreadsheet size={14} aria-hidden="true" /> StarRez CSV</button>
        <button type="button" className="vv-btn" onClick={ctx.exportJson}><Download size={14} aria-hidden="true" /> Full backup (JSON)</button>
        <button type="button" className="vv-btn" onClick={ctx.importJson}><Upload size={14} aria-hidden="true" /> Load a backup</button>
      </div>
      {ctx.importStatus && <p role="status" style={{ margin: 0, fontSize: 12.5, color: 'rgb(var(--warn))' }}>{ctx.importStatus}</p>}
    </div>
  );
}

export function StarRezBoard({ data, updateContent }: BoardContentProps) {
  const ctx = useCanvas();
  const building = (data.content?.building as string) || 'all';
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [copyError, setCopyError] = useState('');
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return ctx.starRezManifest
      .filter((m) => building === 'all' || m.building.toLowerCase() === building)
      .filter((m) => !needle || m.filename.toLowerCase().includes(needle) || m.coversRooms.some((r) => String(r).includes(needle)));
  }, [ctx.starRezManifest, building, q]);
  const copy = (name: string) => {
    setCopyError('');
    navigator.clipboard.writeText(name).then(
      () => { setCopied(name); window.setTimeout(() => setCopied(null), 1400); },
      () => setCopyError('Copy was blocked. Select the name and copy it by hand.')
    );
  };
  return (
    <div className="vv-stack" style={{ gap: 12 }}>
      <div className="vv-row" style={{ flexWrap: 'wrap' }}>
        {(['all', 'sand', 'sail', 'surf'] as const).map((b) => (
          <button key={b} type="button" className="vv-chip" aria-pressed={building === b} onClick={() => updateContent({ building: b })}>
            {b === 'all' ? 'All' : b.charAt(0).toUpperCase() + b.slice(1)}
          </button>
        ))}
        <input className="vv-field" style={{ height: 28, maxWidth: 200, marginLeft: 'auto' }} placeholder="Find file or unit" aria-label="Find a file name or unit" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <p className="vv-muted" style={{ margin: 0, fontSize: 12 }}>
        <span className="vv-mono">{rows.length}</span> of <span className="vv-mono">{ctx.starRezFileCount}</span> picture files. Units with the same layout share one file.
      </p>
      {copyError && <p role="status" style={{ margin: 0, fontSize: 12, color: 'rgb(var(--bad))' }}>{copyError}</p>}
      {rows.length === 0 ? (
        <p className="vv-empty">No file or unit matches.</p>
      ) : (
        <ul className="vv-list">
          {rows.map((m) => (
            <li key={m.stackKey} style={{ alignItems: 'flex-start' }}>
              <button type="button" className="vv-chip vv-mono" onClick={() => copy(m.filename)} aria-label={`Copy ${m.filename}`} title="Copy file name">
                {copied === m.filename ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />} {m.filename}
              </button>
              <span className="vv-ink-2" style={{ fontSize: 12.5, flex: 1, minWidth: 0 }}>
                {m.building} · {m.coversRooms.length} unit{m.coversRooms.length === 1 ? '' : 's'}
                <span className="vv-muted"> · {m.readyCount}/{m.totalCount} ready{m.isMirrored ? ' · mirrored' : ''}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="vv-btn" style={{ alignSelf: 'flex-start' }} onClick={ctx.exportCsv}>
        <FileSpreadsheet size={14} aria-hidden="true" /> Download the full list (CSV)
      </button>
    </div>
  );
}
