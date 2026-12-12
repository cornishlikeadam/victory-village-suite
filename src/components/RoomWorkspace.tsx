import React, { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import type { RoomRecord } from '../types';
import { useWorkspace } from '../lib/useWorkspace';
import { TASK_LABELS } from '../lib/workspace';
import type { TaskStatus } from '../lib/workspace';
import { WorkspaceBoard } from './WorkspaceBoard';
import { RoomMeasurements } from './RoomMeasurements';
import './workspace.css';
import './field-studio.css';
export function RoomWorkspace({ room, rooms, onRoom, onMeasurements, onUpdateRoom, roomSaveStatus }: {
  room: RoomRecord; rooms: RoomRecord[]; onRoom: (id: string) => void;
  onMeasurements: () => void; onUpdateRoom: (room: RoomRecord) => void; roomSaveStatus: string;
}) {
  const workspace = useWorkspace(room.id);
  const { data, add } = workspace;
  const [name, setName] = useState(() => { try { return localStorage.getItem('vv-workspace-name') || ''; } catch { return ''; } });
  const [kind, setKind] = useState('source');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [owner, setOwner] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const done = data.tasks.filter(t => t.status === 'done').length;
  const selectedSource = data.sources.find(source => source.id === sourceId);
  const roomStatus = ({ unvisited: 'To do', occupied_skip: 'Occupied', measured: 'Measured', cloned_archetype: 'Copy', rendered_uploaded: '3D done' } as const)[room.status];
  const recordTime = new Date(room.updatedAt);
  const updatedLabel = Number.isNaN(recordTime.getTime()) ? 'Not recorded' : recordTime.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  function submit(values: Record<string, unknown>) {
    if (!name.trim()) { setError('Add a display name so teammates know who contributed.'); return false; }
    setError('');
    try { localStorage.setItem('vv-workspace-name', name.trim()); } catch { /* name lasts this visit */ }
    return add({ ...values, id: crypto.randomUUID(), roomId: room.id, author: name.trim() });
  }
  function exportCopy() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), workspace: data, unsentChanges: workspace.pending, measurements: room.subRooms, roomUpdatedAt: room.updatedAt }, null, 2)], { type: 'application/json' });
    const link = document.createElement('a'); const href = URL.createObjectURL(blob);
    link.href = href; link.download = `${room.id}-workspace.json`; link.click(); setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  const sourcePanel = <>
    <p className="workspace-muted">The material behind this room record: scans, field-photo folders and inspection documents.</p>
    {data.sources.length ? <ul className="workspace-items">{data.sources.map(source => <li key={source.id}>
      <a href={source.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{source.title} ↗</a>
      <p className="workspace-muted">Added by {source.author}</p>
      <button className="ws-button" type="button" aria-pressed={sourceId === source.id} onClick={() => { setSourceId(source.id); setKind('comment'); }}>Discuss this source</button>
    </li>)}</ul> : <div className="field-empty"><span className="field-record-mark">01 / Evidence</span><p>No sources linked</p><span>Add a scan, photo folder or inspection document using the source form above.</span></div>}
    <div className="field-discussion-heading"><span className="field-record-mark">Discussion</span><h3>{selectedSource ? selectedSource.title : `${room.building.toUpperCase()} ${room.roomNumber} room notes`}</h3></div>
    {sourceId && <button type="button" className="ws-button" onClick={() => setSourceId('')}>Show room discussion</button>}
    <ul className="workspace-items">{data.comments.filter(c => c.sourceId === sourceId).map(c => <li key={c.id}><p className="workspace-comment">{c.text}</p><p className="workspace-muted">{c.author} · {new Date(c.createdAt).toLocaleString()}</p></li>)}</ul>
    {!data.comments.some(c => c.sourceId === sourceId) && <p className="workspace-muted">No notes in this discussion. Choose Comment above to record a finding or ask for a check.</p>}
  </>;
  const taskPanel = <>
    <div className="workspace-progress"><strong>{done} / {data.tasks.length} done</strong><progress aria-label="Room tasks completed" value={done} max={Math.max(1, data.tasks.length)} /></div>
    <p className="workspace-muted">Reported by the team. Completing a task does not verify measurements or finish a render.</p>
    {data.tasks.length ? <ul className="workspace-items">{data.tasks.map(task => <li key={task.id}>
      <h3>{task.title}</h3><p className="workspace-muted">{task.owner || 'Unassigned'} · added by {task.author}</p>
      <label className="ws-field">Task status<select aria-label={`Status: ${task.title}`} value={task.status} onChange={e => submit({ kind: 'task.status', taskId: task.id, status: e.target.value as TaskStatus })}>{Object.entries(TASK_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    </li>)}</ul> : <div className="field-empty"><span className="field-record-mark">02 / Next steps</span><p>No checks assigned</p><span>Add the next physical check or delivery task, with the person responsible.</span></div>}
  </>;
  return <section className="room-workspace" aria-labelledby="workspace-title">
    <div className="workspace-heading field-workspace-heading">
      <div>
        <p className="workspace-eyebrow field-record-mark">SCADhome / Room work record</p>
        <h1 id="workspace-title" tabIndex={-1}><span>{room.building.toUpperCase()}</span> {room.roomNumber}<span className="field-workspace-label">Workspace</span></h1>
        <p>Evidence, assigned checks and current dimensions. One room, one working record.</p>
      </div>
      <button className="ws-button" type="button" onClick={exportCopy}><Download size={16} aria-hidden="true" /> Export room brief</button>
    </div>
    <dl className="field-room-docket" aria-label="Room workspace summary">
      <div><dt>Room record</dt><dd>{roomStatus}</dd></div>
      <div><dt>Sources linked</dt><dd>{data.sources.length}</dd></div>
      <div><dt>Checks complete</dt><dd>{done}<span> / {data.tasks.length}</span></dd></div>
      <div><dt>Recorded spaces</dt><dd>{room.subRooms.length}</dd></div>
      <div><dt>Record updated</dt><dd className="field-docket-date">{updatedLabel}</dd></div>
    </dl>
    <div className="workspace-context">
      <label className="ws-field">Room<select aria-label="Room" value={room.id} onChange={e => onRoom(e.target.value)}>{rooms.map(r => <option key={r.id} value={r.id}>{r.building.toUpperCase()} {r.roomNumber}</option>)}</select></label>
      <label className="ws-field">Your display name<input value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="Name or team" /></label>
      <p className="workspace-muted">Use a team name or initials. Shared access uses the suite edit key; names are not verified accounts. Keep resident details out of notes.</p>
    </div>
    <div className="workspace-sync"><p role="status" aria-live="polite">{workspace.message}{workspace.pending > 0 ? ` ${workspace.pending} unsent change${workspace.pending === 1 ? '' : 's'}.` : ''}</p><button className="ws-button" type="button" disabled={workspace.busy || !workspace.hasKey} onClick={() => void workspace.sync()}><RefreshCw size={16} aria-hidden="true" />{workspace.busy ? 'Syncing…' : 'Refresh / retry'}</button></div>
    <form className="workspace-composer field-workspace-composer" aria-label="Add a workspace record" onSubmit={e => { e.preventDefault(); const ok = kind === 'source' ? submit({ kind: 'source.add', title, url }) : kind === 'task' ? submit({ kind: 'task.add', title, owner }) : submit({ kind: 'comment.add', sourceId, text }); if (ok) { setTitle(''); setUrl(''); setText(''); } }}>
      <label className="ws-field">Record type<select aria-label="Add to this room" value={kind} onChange={e => { setKind(e.target.value); setError(''); }}><option value="source">Source</option><option value="task">Task</option><option value="comment">Comment</option></select></label>
      {kind === 'comment' ? <>
        <label className="ws-field">Discussion<select aria-label="Discussion" value={sourceId} onChange={e => setSourceId(e.target.value)}><option value="">Room discussion</option>{data.sources.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
        <label className="ws-field workspace-grow">Comment<textarea required maxLength={3000} value={text} onChange={e => setText(e.target.value)} placeholder="What needs checking? Mention the source and the next action." /></label>
      </> : <>
        <label className="ws-field workspace-grow">{kind === 'source' ? 'Source title' : 'Task title'}<input required maxLength={kind === 'source' ? 160 : 200} value={title} onChange={e => setTitle(e.target.value)} placeholder={kind === 'source' ? 'Doorway tape photos' : 'Confirm entry-door clear width'} /></label>
        {kind === 'source' ? <label className="ws-field workspace-grow">Source link<input required type="url" maxLength={2000} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://…" /></label> : <label className="ws-field">Owner<input maxLength={60} value={owner} onChange={e => setOwner(e.target.value)} placeholder="Unassigned" /></label>}
      </>}
      <button className="ws-button ws-primary" type="submit">Add {kind}</button>
      {error && <p className="workspace-error" role="alert">{error}</p>}
    </form>
    <WorkspaceBoard roomId={room.id} panels={[
      { id: 'sources', title: `Sources & discussion · ${data.sources.length}`, body: sourcePanel },
      { id: 'tasks', title: `Tasks · ${data.tasks.length}`, body: taskPanel },
      { id: 'measurements', title: 'Current measurements', body: <RoomMeasurements key={room.id} room={room} onChange={onUpdateRoom} onOpen={onMeasurements} saveStatus={roomSaveStatus} /> },
    ]} />
  </section>;
}
