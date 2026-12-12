import type { BoardContentProps } from '../types';
import { useCanvas, roomLabel } from '../CanvasContext';
import { useAllRoomExtras } from '../roomExtras';
import { STATUS_LABEL } from './RoomBoard.helpers';

/** What a director should look at first. Counts come from room status and flags someone set. */
export function AttentionBoard(_: BoardContentProps) {
  const ctx = useCanvas();
  const extras = useAllRoomExtras();
  const rooms = ctx.rooms;
  const todo = rooms.filter((r) => r.status === 'unvisited');
  const blocked = rooms.filter((r) => r.status === 'occupied_skip');
  const flagged = rooms.filter((r) => (extras[r.id]?.flags || []).some((f) => !f.resolvedAt));
  const done = rooms.filter((r) => r.status === 'rendered_uploaded');

  const line = (label: string, count: number) => (
    <div className="vv-row-between" key={label}>
      <span className="vv-ink-2">{label}</span>
      <span className="vv-mono">{count}</span>
    </div>
  );

  return (
    <div className="vv-stack" style={{ gap: 14 }}>
      <div>
        <p className="vv-big">{rooms.length ? Math.round((done.length / rooms.length) * 100) : 0}%</p>
        <p className="vv-muted" style={{ margin: '4px 0 0', fontSize: 12.5 }}>
          {done.length} of {rooms.length} units have a finished 3D floor plan
        </p>
      </div>
      <div className="vv-stack" style={{ gap: 4 }}>
        {line(STATUS_LABEL.unvisited, todo.length)}
        {line(STATUS_LABEL.occupied_skip, blocked.length)}
        {line('Open flags', flagged.length)}
        {line(STATUS_LABEL.measured, rooms.filter((r) => r.status === 'measured').length)}
        {line(STATUS_LABEL.cloned_archetype, rooms.filter((r) => r.status === 'cloned_archetype').length)}
      </div>
      <section className="vv-section">
        <h4 className="vv-section-title">Can't enter</h4>
        {blocked.length === 0 ? (
          <p className="vv-empty">No unit is marked can't enter.</p>
        ) : (
          <ul className="vv-list">
            {blocked.slice(0, 8).map((room) => (
              <li key={room.id}>
                <button type="button" className="vv-btn vv-btn-ghost" onClick={() => ctx.focusRoom(room.id)}>
                  {roomLabel(room)}
                </button>
              </li>
            ))}
          </ul>
        )}
        {blocked.length > 8 && <p className="vv-muted" style={{ margin: '6px 0 0', fontSize: 12 }}>{blocked.length - 8} more</p>}
      </section>
      <section className="vv-section">
        <h4 className="vv-section-title">Open flags</h4>
        {flagged.length === 0 ? (
          <p className="vv-empty">No open flags. Set one from a unit board.</p>
        ) : (
          <ul className="vv-list">
            {flagged.slice(0, 8).map((room) => (
              <li key={room.id}>
                <button type="button" className="vv-btn vv-btn-ghost" onClick={() => ctx.focusRoom(room.id)}>
                  {roomLabel(room)}
                </button>
                <span className="vv-muted" style={{ fontSize: 12 }}>
                  {(extras[room.id]?.flags || []).filter((f) => !f.resolvedAt).length}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
