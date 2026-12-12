import type { BoardContentProps } from '../types';
import { roomLabel, useCanvas } from '../CanvasContext';
import { STATUS_LABEL, unitTypeInfo } from './RoomBoard.helpers';

function readIds(content: BoardContentProps['data']['content']): string[] {
  const raw = content?.roomIds;
  if (!Array.isArray(raw)) return [];
  return raw.filter((id): id is string => typeof id === 'string').slice(0, 4);
}

export function CompareBoard({ data, updateContent }: BoardContentProps) {
  const ctx = useCanvas();
  const ids = readIds(data.content);
  const rooms = ids.map((id) => ctx.roomById.get(id)).filter((room) => !!room);

  return (
    <div className="vv-stack" style={{ gap: 12 }}>
      <div className="vv-row" style={{ flexWrap: 'wrap' }}>
        <button
          type="button"
          className="vv-btn"
          disabled={ids.includes(ctx.selectedRoomId) || ids.length >= 4}
          onClick={() => updateContent({ roomIds: [...ids, ctx.selectedRoomId] })}
        >
          Add selected unit
        </button>
        <span className="vv-muted" style={{ fontSize: 12 }}>Up to 4 units</span>
      </div>
      {rooms.length === 0 ? (
        <p className="vv-empty">Add the selected unit, then switch units and add another.</p>
      ) : (
        <div className="vv-compare">
          {rooms.map((room) => {
            const info = unitTypeInfo(room);
            return (
              <article key={room.id} className="vv-compare-col">
                <button type="button" className="vv-btn vv-btn-ghost" onClick={() => ctx.focusRoom(room.id)}>{roomLabel(room)}</button>
                <p className="vv-muted" style={{ margin: '6px 0', fontSize: 12.5 }}>{info.short}</p>
                <p className="vv-mono">{info.beds ?? '—'} beds</p>
                <p style={{ margin: '6px 0' }}>{STATUS_LABEL[room.status]}</p>
                <p className="vv-muted" style={{ margin: 0, fontSize: 12 }}>Floor {room.floor}{room.isMirroredHorizontally ? ' · mirrored' : ''}</p>
                <button type="button" className="vv-btn vv-btn-sm" style={{ marginTop: 8 }} onClick={() => updateContent({ roomIds: ids.filter((id) => id !== room.id) })}>Remove</button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
