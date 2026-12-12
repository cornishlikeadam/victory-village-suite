import { useCanvas, buildingName, roomLabel } from '../CanvasContext';
import type { BoardContentProps } from '../types';
import { useAllRoomExtras } from '../roomExtras';
import { STATUS_LABEL } from './RoomBoard.helpers';
import type { RoomStatus } from '../../types';

const STATUS_ORDER: RoomStatus[] = ['rendered_uploaded', 'measured', 'cloned_archetype', 'occupied_skip', 'unvisited'];

/** Every unit in one building, colored by field status or by occupancy. */
export function BuildingBoard({ data, updateContent }: BoardContentProps) {
  const ctx = useCanvas();
  const extras = useAllRoomExtras();
  const building = data.building || 'sand';
  const overlay = data.content?.overlay === 'occupancy' ? 'occupancy' : 'status';
  const rooms = ctx.rooms.filter((r) => r.building === building).slice().sort((a, b) => a.floor - b.floor || a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));
  const floors = [...new Set(rooms.map((r) => r.floor))];

  return (
    <div className="vv-stack" style={{ gap: 12 }}>
      <div className="vv-row" style={{ flexWrap: 'wrap' }}>
        <button type="button" className="vv-chip" aria-pressed={overlay === 'status'} onClick={() => updateContent({ overlay: 'status' })}>Field status</button>
        <button type="button" className="vv-chip" aria-pressed={overlay === 'occupancy'} onClick={() => updateContent({ overlay: 'occupancy' })}>Occupancy</button>
        <span className="vv-muted" style={{ marginLeft: 'auto', fontSize: 12 }}>{rooms.length} units</span>
      </div>
      {rooms.length === 0 ? (
        <p className="vv-empty">No units for {buildingName(building)}.</p>
      ) : (
        floors.map((floor) => (
          <section key={floor} className="vv-section">
            <h4 className="vv-section-title">Floor {floor}</h4>
            <div className="vv-floor" role="list">
              {rooms.filter((r) => r.floor === floor).map((room) => {
                const occ = extras[room.id]?.occupancy || 'unknown';
                const on = room.id === ctx.selectedRoomId || ctx.highlightRoomIds.has(room.id);
                return (
                  <button
                    key={room.id}
                    type="button"
                    role="listitem"
                    className={`vv-cell ${on ? 'is-on' : ''} ${overlay === 'occupancy' ? 'vv-occ' : 'vv-status'}`}
                    data-status={overlay === 'status' ? room.status : undefined}
                    data-occupancy={overlay === 'occupancy' ? occ : undefined}
                    title={overlay === 'occupancy' ? `${roomLabel(room)} · ${occ}` : `${roomLabel(room)} · ${STATUS_LABEL[room.status]}`}
                    aria-pressed={on}
                    onClick={() => ctx.focusRoom(room.id)}
                  >
                    {room.roomNumber}
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}
      <div className="vv-row" style={{ flexWrap: 'wrap', gap: 8 }}>
        {overlay === 'status'
          ? STATUS_ORDER.map((status) => (
            <span key={status} className="vv-chip"><span className="vv-dot vv-status-dot" data-status={status} />{STATUS_LABEL[status]}</span>
          ))
          : (['occupied', 'vacant', 'turnover', 'hold', 'unknown'] as const).map((occ) => (
            <span key={occ} className="vv-chip"><span className="vv-dot vv-occ" data-occupancy={occ} />{occ}</span>
          ))}
      </div>
    </div>
  );
}
