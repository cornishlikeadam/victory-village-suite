import React, { useId, useState } from 'react';
import type { RoomRecord } from '../types';
import { computeSubRoomMetrics } from '../utils/spatialCalculators';
const fields = ['lengthFt', 'lengthIn', 'widthFt', 'widthIn'] as const;
const labels = ['Length feet', 'Length inches', 'Width feet', 'Width inches'];
export function RoomMeasurements({ room, onChange, onOpen, saveStatus }: { room: RoomRecord; onChange: (room: RoomRecord) => void; onOpen: () => void; saveStatus: string }) {
  const [selected, setSelected] = useState(room.subRooms[0]?.id || '');
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [error, setError] = useState('');
  const [storageWarning, setStorageWarning] = useState('');
  const [applied, setApplied] = useState('');
  const errorId = useId();
  const draftHelpId = useId();
  const sub = room.subRooms.find(s => s.id === selected) || room.subRooms[0];
  if (!sub) return <p>No spaces recorded for this room.</p>;
  const metrics = computeSubRoomMetrics(sub);
  const draftKey = `vv-measurement-draft:${room.id}:${sub.id}`;
  // Resolve by room + space, so changing spaces or remounting cannot apply a
  // previous space's dimensions to a different record. Never send drafts upstream.
  let stored: string[] | null = null;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(draftKey) || 'null');
    if (Array.isArray(value) && value.length === 4 && value.every(v => typeof v === 'string')) stored = value;
  } catch { /* Editing still works in memory when storage is unavailable. */ }
  const draft = drafts[draftKey] || stored;
  const values = draft || fields.map(f => String(sub[f]));
  const invalid = values.map((v, i) => !v.trim() || !Number.isFinite(Number(v)) || Number(v) < (i % 2 ? 0 : 1) || (i % 2 ? Number(v) >= 12 : Number(v) > 40));
  function changeDraft(index: number, value: string) {
    const next = [...values]; next[index] = value;
    setDrafts(previous => ({ ...previous, [draftKey]: next }));
    setApplied('');
    try { localStorage.setItem(draftKey, JSON.stringify(next)); setStorageWarning(''); }
    catch { setStorageWarning('Draft is kept for this visit only because device storage is unavailable.'); }
  }
  return <div className="vv-room-measurements">
    <p className="workspace-muted">Current room record · {room.status === 'unvisited' ? 'Not field-verified' : 'Check against source evidence'}. Editing dimensions does not regenerate finished renders.</p>
    <label className="ws-field">Space<select value={sub.id} onChange={e => { setSelected(e.target.value); setError(''); setApplied(''); }}>{room.subRooms.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
    <p className="workspace-metric"><strong>{metrics.areaSqFt.toFixed(1)}</strong> sq ft <span> / {metrics.areaSqM.toFixed(2)} m²</span></p>
    <p className="workspace-muted">{metrics.lenM.toFixed(3)} × {metrics.widM.toFixed(3)} meters · {metrics.aspectRatio}:1 ratio</p>
    <form noValidate onSubmit={e => {
      e.preventDefault();
      if (invalid.some(Boolean)) {
        setError('Use 1–40 feet and 0–less than 12 inches. Nothing changed.');
        e.currentTarget.querySelector<HTMLInputElement>(`[name="${fields[invalid.indexOf(true)]}"]`)?.focus();
        return;
      }
      const n = values.map(Number);
      const patch = Object.fromEntries(fields.map((f, i) => [f, n[i]]));
      onChange({ ...room, subRooms: room.subRooms.map(s => s.id === sub.id ? { ...s, ...patch } : s) });
      setDrafts(previous => { const next = { ...previous }; delete next[draftKey]; return next; });
      try { localStorage.removeItem(draftKey); } catch { /* Storage failure is reported above. */ }
      setError(''); setApplied('Measurements applied to the room record.');
    }}>
      <p id={draftHelpId} className="workspace-muted">{draft ? 'Unapplied draft. ' : ''}Drafts stay with each space on this device. Apply measurements to update the record.</p>
      <div className="ws-measure-fields">{fields.map((field, i) => <label className="ws-field" key={field}>{labels[i]}<input name={field} type="text" inputMode="decimal" value={values[i]} aria-invalid={Boolean(error) && invalid[i]} aria-describedby={`${draftHelpId}${error ? ` ${errorId}` : ''}`} onChange={e => changeDraft(i, e.target.value)} /></label>)}</div>
      <p id={errorId} className="workspace-error" role="alert">{error}</p>
      <button className="ws-button" type="submit" disabled={!draft}>Apply measurements</button>
    </form>
    {storageWarning && <p role="status" className="workspace-muted">{storageWarning}</p>}
    <p role="status" className="workspace-muted">{applied} Room save: {saveStatus.split('_').join(' ')}.</p>
    <button type="button" className="ws-button" onClick={onOpen}>Open full measurement tools</button>
  </div>;
}
