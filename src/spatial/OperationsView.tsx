import { STATUS_COLOR, STATUS_LABEL, shortBuilding } from './graph';
import type { SpatialGraph } from './types';

export function OperationsView(props: { graph: SpatialGraph; selection: string; onSelect: (id: string) => void }) {
  const duties = props.graph.entities.filter((entity) => entity.id.startsWith('duty:'));
  const flags = props.graph.entities.filter((entity) => entity.id.startsWith('flag:'));
  return (
    <div className="vv-os-list" aria-label="Operations">
      <p className="vv-os-note">Counts come from the room records. Flags are the ones already saved on this device.</p>
      {(['sand', 'sail', 'surf'] as const).map((id) => {
        const rows = duties.filter((duty) => duty.buildingId === id);
        return (
          <article key={id} className="vv-os-plate">
            <header>
              <button type="button" onClick={() => props.onSelect(`building:${id}`)}>{shortBuilding(id)}</button>
            </header>
            <div className="vv-os-list" style={{ padding: 0 }}>
              {rows.map((duty) => (
                <button
                  key={duty.id}
                  type="button"
                  className="vv-os-op"
                  style={{ outline: props.selection === duty.id ? '2px solid #fff' : undefined }}
                  onClick={() => props.onSelect(duty.id)}
                >
                  <span>{duty.status ? STATUS_LABEL[duty.status] : duty.label}</span>
                  <span className="vv-os-pill" style={{ background: duty.status ? STATUS_COLOR[duty.status] : '#f7931a' }}>{duty.count}</span>
                </button>
              ))}
            </div>
          </article>
        );
      })}
      <article className="vv-os-plate">
        <header><strong>Open flags</strong></header>
        {flags.length === 0 && <p className="vv-os-note">No unresolved flags saved on this device.</p>}
        <div className="vv-os-floor">
          {flags.map((flag) => (
            <button key={flag.id} type="button" onClick={() => props.onSelect(flag.id)}>{flag.label}</button>
          ))}
        </div>
      </article>
    </div>
  );
}
