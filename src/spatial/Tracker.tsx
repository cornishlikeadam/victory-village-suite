import { STATE_WORD, TRACKER, TRACKER_CHANGES, TRACKER_UPDATED, trackerScore } from './progress';

export function Tracker(props: { onClose: () => void; photorealNote?: string }) {
  const score = trackerScore();
  const when = new Date(TRACKER_UPDATED).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return (
    <section className="vv-os-tracker" aria-label="Spatial intelligence tracker">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <h2>Spatial intelligence</h2>
        <button type="button" onClick={props.onClose}>Close</button>
      </div>
      <p className="vv-os-note">Updated {when}</p>
      <p style={{ margin: '8px 0 0', fontSize: 28, fontVariantNumeric: 'tabular-nums' }}>{score}%</p>
      <div className="vv-os-meter" aria-hidden="true"><span style={{ width: `${score}%` }} /></div>
      {(['mode', 'feature'] as const).map((group) => (
        <div key={group}>
          <h3 className="vv-os-kicker" style={{ marginTop: 12 }}>{group === 'mode' ? 'Modes' : 'Features'}</h3>
          {TRACKER.filter((item) => item.group === group).map((item) => (
            <div key={item.id} className="vv-os-row">
              <div>
                <div>{item.label}</div>
                <div className="vv-os-note">{item.id === 'photoreal' && props.photorealNote ? props.photorealNote : item.note}</div>
              </div>
              <span className={`vv-os-state ${item.state}`}>{STATE_WORD[item.state]}</span>
            </div>
          ))}
        </div>
      ))}
      <h3 className="vv-os-kicker" style={{ marginTop: 12 }}>Recent</h3>
      <ul>
        {TRACKER_CHANGES.map((change) => <li key={change.text}>{change.at}: {change.text}</li>)}
      </ul>
    </section>
  );
}
