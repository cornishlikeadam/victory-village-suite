import { useState } from 'react';
import type { RoomStatus } from '../../types';
import type { BoardContentProps } from '../types';
import { roomLabel, useCanvas } from '../CanvasContext';
import { FLAG_LABEL, OCCUPANCY_LABEL, setRoomExtras, uid, useRoomExtras, type FlagKind, type Occupancy } from '../roomExtras';
import { STATUS_HINT, STATUS_LABEL, STATUS_ORDER, fullDate, relativeTime, unitTypeInfo } from './RoomBoard.helpers';

const FLAGS: FlagKind[] = ['maintenance', 'cant_enter', 'safety', 'cleaning', 'furniture'];

/** One unit: field status, occupancy, the inspection list, and flags. */
export function RoomBoard({ data }: BoardContentProps) {
  const ctx = useCanvas();
  const room = ctx.roomById.get(data.roomId || ctx.selectedRoomId);
  const extras = useRoomExtras(room?.id);
  const [flagKind, setFlagKind] = useState<FlagKind>('maintenance');
  const [flagNote, setFlagNote] = useState('');
  if (!room) return <p className="vv-empty">No unit selected.</p>;

  const info = unitTypeInfo(room);
  const openFlags = extras.flags.filter((f) => !f.resolvedAt);
  const done = extras.checklist.filter((item) => item.done).length;

  return (
    <div className="vv-stack" style={{ gap: 14 }}>
      <div>
        <p className="vv-section-title" style={{ marginBottom: 2 }}>{roomLabel(room)}</p>
        <p className="vv-muted" style={{ margin: 0, fontSize: 12.5 }}>{info.short}{info.beds ? ` · ${info.beds} beds` : ''}</p>
        {room.updatedAt && <p className="vv-muted" style={{ margin: '4px 0 0', fontSize: 12 }} title={fullDate(room.updatedAt)}>Updated {relativeTime(room.updatedAt)}</p>}
      </div>

      <label className="vv-stack" style={{ gap: 4 }}>
        <span className="vv-label">Field status</span>
        <select
          className="vv-field"
          value={room.status}
          aria-label={`Field status for ${roomLabel(room)}`}
          onChange={(e) => ctx.updateRoom({ ...room, status: e.target.value as RoomStatus })}
        >
          {STATUS_ORDER.map((status) => (
            <option key={status} value={status}>{STATUS_LABEL[status]} — {STATUS_HINT[status]}</option>
          ))}
        </select>
      </label>

      <div>
        <p className="vv-label">Occupancy</p>
        <div className="vv-row" style={{ flexWrap: 'wrap' }}>
          {(Object.keys(OCCUPANCY_LABEL) as Occupancy[]).map((occ) => (
            <button
              key={occ}
              type="button"
              className="vv-chip"
              aria-pressed={extras.occupancy === occ}
              onClick={() => setRoomExtras(room.id, (prev) => ({ ...prev, occupancy: occ }))}
            >
              {OCCUPANCY_LABEL[occ]}
            </button>
          ))}
        </div>
      </div>

      <section className="vv-section">
        <h4 className="vv-section-title">Inspection <span className="vv-mono vv-muted">{done}/{extras.checklist.length}</span></h4>
        <ul className="vv-list">
          {extras.checklist.map((item) => (
            <li key={item.id}>
              <label className="vv-row" style={{ width: '100%', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => setRoomExtras(room.id, (prev) => ({
                    ...prev,
                    lastInspectedAt: new Date().toISOString(),
                    checklist: prev.checklist.map((entry) => entry.id === item.id ? { ...entry, done: !entry.done } : entry),
                  }))}
                />
                <span style={{ textDecoration: item.done ? 'line-through' : undefined }}>{item.label}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="vv-section">
        <h4 className="vv-section-title">Flags</h4>
        {openFlags.length === 0 && <p className="vv-muted" style={{ margin: '0 0 8px', fontSize: 12.5 }}>No open flags.</p>}
        <ul className="vv-list">
          {openFlags.map((flag) => (
            <li key={flag.id}>
              <span className="vv-chip">{FLAG_LABEL[flag.kind]}</span>
              <span style={{ flex: 1, minWidth: 0 }}>{flag.note || 'No note'}</span>
              <button
                type="button"
                className="vv-btn vv-btn-sm"
                onClick={() => setRoomExtras(room.id, (prev) => ({
                  ...prev,
                  flags: prev.flags.map((entry) => entry.id === flag.id ? { ...entry, resolvedAt: new Date().toISOString() } : entry),
                }))}
              >
                Resolve
              </button>
            </li>
          ))}
        </ul>
        <form
          className="vv-row"
          style={{ marginTop: 8, flexWrap: 'wrap' }}
          onSubmit={(e) => {
            e.preventDefault();
            setRoomExtras(room.id, (prev) => ({
              ...prev,
              flags: [...prev.flags, { id: uid(), kind: flagKind, note: flagNote.trim(), createdAt: new Date().toISOString() }],
            }));
            setFlagNote('');
          }}
        >
          <label className="sr-only" htmlFor={`flag-kind-${room.id}`}>Flag type</label>
          <select id={`flag-kind-${room.id}`} className="vv-field" style={{ width: 140 }} value={flagKind} onChange={(e) => setFlagKind(e.target.value as FlagKind)}>
            {FLAGS.map((kind) => <option key={kind} value={kind}>{FLAG_LABEL[kind]}</option>)}
          </select>
          <label className="sr-only" htmlFor={`flag-note-${room.id}`}>Flag note</label>
          <input id={`flag-note-${room.id}`} className="vv-field" style={{ flex: 1, minWidth: 120 }} placeholder="What should happen" value={flagNote} onChange={(e) => setFlagNote(e.target.value)} />
          <button type="submit" className="vv-btn">Add flag</button>
        </form>
      </section>

      <div className="vv-row" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="vv-btn" onClick={() => ctx.openBoard('floorplan', { roomId: room.id })}>Floor plan</button>
        <button type="button" className="vv-btn" onClick={() => ctx.openBoard('measurements', { roomId: room.id })}>Measurements</button>
        <button type="button" className="vv-btn" onClick={() => ctx.openBoard('furniture', { roomId: room.id })}>Furniture</button>
        <button type="button" className="vv-btn vv-btn-ghost" onClick={() => { ctx.selectRoom(room.id); ctx.openClassic('directory_suite'); }}>Full room page</button>
      </div>
    </div>
  );
}
