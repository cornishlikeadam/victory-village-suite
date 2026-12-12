export type TaskStatus = 'todo' | 'doing' | 'blocked' | 'done';
export const TASK_LABELS: Record<TaskStatus, string> = { todo: 'To do', doing: 'In progress', blocked: 'Blocked', done: 'Done' };
export type Source = { id: string; title: string; url: string; author: string; createdAt: string };
export type Comment = { id: string; sourceId: string; text: string; author: string; createdAt: string };
export type Task = { id: string; title: string; owner: string; status: TaskStatus; author: string; updatedAt: string };
export type Workspace = { version: 1; roomId: string; revision: string; sources: Source[]; comments: Comment[]; tasks: Task[]; applied: string[] };
type Base = { id: string; roomId: string; author: string };
export type Operation = Base & (
  { kind: 'source.add'; title: string; url: string } |
  { kind: 'comment.add'; sourceId: string; text: string } |
  { kind: 'task.add'; title: string; owner: string } |
  { kind: 'task.status'; taskId: string; status: TaskStatus }
);
export const validRoomId = (id: unknown): id is string => typeof id === 'string' && /^(sand|sail|surf)-\d{3,4}$/.test(id);
export function emptyWorkspace(roomId: string): Workspace {
  return { version: 1, roomId, revision: '', sources: [], comments: [], tasks: [], applied: [] };
}
function text(value: unknown, max: number, name: string, optional = false) {
  if (typeof value !== 'string' || value.length > max || (!optional && !value.trim())) throw new Error(`${name}: use ${optional ? 'up to' : '1–'}${max} characters.`);
  return value.trim();
}
export function validateOperation(value: unknown): Operation {
  if (!value || typeof value !== 'object') throw new Error('An action is required.');
  const v = value as Record<string, unknown>;
  if (!validRoomId(v.roomId)) throw new Error('Choose a valid room.');
  const id = text(v.id, 80, 'Action id');
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(id)) throw new Error('Invalid action id.');
  const base = { id, roomId: v.roomId, author: text(v.author, 60, 'Display name') };
  if (v.kind === 'source.add') {
    const url = text(v.url, 2000, 'Source link');
    let parsed: URL;
    try { parsed = new URL(url); } catch { throw new Error('Use a complete https:// or http:// source link.'); }
    if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error('Use an http(s) link without embedded credentials.');
    return { ...base, kind: v.kind, title: text(v.title, 160, 'Source title'), url: parsed.href };
  }
  if (v.kind === 'comment.add') return { ...base, kind: v.kind, sourceId: text(v.sourceId, 80, 'Source id', true), text: text(v.text, 3000, 'Comment') };
  if (v.kind === 'task.add') return { ...base, kind: v.kind, title: text(v.title, 200, 'Task'), owner: text(v.owner, 60, 'Owner', true) };
  if (v.kind === 'task.status' && Object.prototype.hasOwnProperty.call(TASK_LABELS, String(v.status))) return { ...base, kind: v.kind, taskId: text(v.taskId, 80, 'Task id'), status: v.status as TaskStatus };
  throw new Error('Unknown workspace action.');
}
export function applyOperation(current: Workspace, op: Operation, now = new Date().toISOString()): Workspace {
  if (current.roomId !== op.roomId) throw new Error('This action belongs to another room.');
  if (current.applied.includes(op.id)) return current;
  if (current.applied.length >= 2000) throw new Error('This workspace is full. Export a copy before archiving it.');
  const next = { ...current, revision: op.id, applied: [...current.applied, op.id] };
  if (op.kind === 'source.add') {
    if (current.sources.length >= 100) throw new Error('This room already has 100 sources.');
    next.sources = [...current.sources, { id: op.id, title: op.title, url: op.url, author: op.author, createdAt: now }];
  } else if (op.kind === 'comment.add') {
    if (op.sourceId && !current.sources.some(s => s.id === op.sourceId)) throw new Error('That source is no longer available.');
    if (current.comments.length >= 500) throw new Error('This room already has 500 comments.');
    next.comments = [...current.comments, { id: op.id, sourceId: op.sourceId, text: op.text, author: op.author, createdAt: now }];
  } else if (op.kind === 'task.add') {
    if (current.tasks.length >= 200) throw new Error('This room already has 200 tasks.');
    next.tasks = [...current.tasks, { id: op.id, title: op.title, owner: op.owner, author: op.author, status: 'todo', updatedAt: now }];
  } else {
    if (!current.tasks.some(t => t.id === op.taskId)) throw new Error('That task is no longer available.');
    next.tasks = current.tasks.map(t => t.id === op.taskId ? { ...t, status: op.status, updatedAt: now } : t);
  }
  return next;
}
