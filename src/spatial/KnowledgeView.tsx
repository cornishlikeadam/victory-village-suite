import type { SpatialGraph } from './types';

export function KnowledgeView(props: { graph: SpatialGraph; selection: string; onSelect: (id: string) => void }) {
  const docs = props.graph.entities.filter((entity) => entity.kind === 'document');
  return (
    <div className="vv-os-list" aria-label="Knowledge">
      <p className="vv-os-note">These are links into floor plans, public building pages, and sections already in the suite.</p>
      {docs.map((doc) => {
        const links = props.graph.edges.filter((edge) => edge.from === doc.id && edge.type === 'applies_to');
        return (
          <article key={doc.id} className={`vv-os-plate ${props.selection === doc.id ? 'is-on' : ''}`} style={{ outline: props.selection === doc.id ? '2px solid #f7931a' : undefined }}>
            <header>
              <button type="button" onClick={() => props.onSelect(doc.id)}>{doc.label}</button>
            </header>
            <p className="vv-os-summary">{doc.summary}</p>
            <div className="vv-os-floor" style={{ marginTop: 8 }}>
              {links.map((edge) => {
                const target = props.graph.byId.get(edge.to);
                if (!target) return null;
                return (
                  <button key={edge.id} type="button" onClick={() => props.onSelect(target.id)}>
                    Applies to {target.label}
                  </button>
                );
              })}
            </div>
          </article>
        );
      })}
    </div>
  );
}
