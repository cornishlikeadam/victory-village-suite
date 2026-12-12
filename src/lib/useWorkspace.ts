import { useEffect, useRef, useState } from 'react';
import { applyOperation, emptyWorkspace, validateOperation } from './workspace';
import type { Operation, Workspace } from './workspace';
type Cache = { base: Workspace; pending: Operation[] };
export function useWorkspace(roomId: string) {
  const storageKey = `vv-workspace-v1:${roomId}`;
  const current = useRef<Cache>({ base: emptyWorkspace(roomId), pending: [] });
  const [data, setData] = useState(current.current.base);
  const [message, setMessage] = useState('Loading workspace…');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(0);
  const live = useRef(true);
  const locked = useRef(false);
  const unreadableBackup = useRef(false);
  const getKey = () => { try { return localStorage.getItem('vv-edit-key') || ''; } catch { return ''; } };
  const hasKey = Boolean(getKey());
  function publish(cache: Cache) {
    if (!live.current) return false;
    current.current = cache;
    setData(cache.pending.reduce((state, op) => applyOperation(state, op), cache.base));
    setPending(cache.pending.length);
    try { localStorage.setItem(storageKey, JSON.stringify(cache)); return true; }
    catch { setMessage('Device storage unavailable. Keep this page open and export a copy.'); return false; }
  }
  async function request(method = 'GET', body?: unknown) {
    const response = await fetch(`/api/workspace?roomId=${encodeURIComponent(roomId)}`, {
      method, cache: 'no-store', headers: { 'X-Edit-Key': getKey(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(12000),
    });
    const payload = await response.json().catch(() => ({}));
    return { response, payload };
  }
  function validData(value: Workspace): boolean {
    return Boolean(value && value.version === 1 && value.roomId === roomId && typeof value.revision === 'string' &&
      Array.isArray(value.sources) && Array.isArray(value.tasks) && Array.isArray(value.comments) && Array.isArray(value.applied));
  }
  async function sync() {
    if (locked.current || !live.current) return;
    if (!getKey()) { setMessage('Device-only workspace · add an edit key in Rooms to share.'); return; }
    locked.current = true; setBusy(true);
    try {
      const latest = await request();
      if (!latest.response.ok) throw new Error(latest.payload.error || 'Could not load the shared workspace.');
      if (!validData(latest.payload.data)) throw new Error('The shared workspace could not be read.');
      if (!live.current) return;
      let deviceSaved = publish({ base: latest.payload.data, pending: current.current.pending });
      let conflicts = 0;
      while (current.current.pending.length && live.current) {
        const op = current.current.pending[0];
        setMessage('Sharing changes…');
        const { response, payload } = await request('POST', { revision: current.current.base.revision, operation: op });
        if (!live.current) return;
        if (response.status === 409 && conflicts++ < 3) {
          const fresh = payload.data ? payload : (await request()).payload;
          if (!validData(fresh.data)) throw new Error('Could not reload a teammate’s change. Retry.');
          deviceSaved = publish({ ...current.current, base: fresh.data }); continue;
        }
        if (!response.ok || !validData(payload.data)) throw new Error(payload.error || 'Save failed. Retry your pending changes.');
        deviceSaved = publish({ base: payload.data, pending: current.current.pending.filter(p => p.id !== op.id) });
      }
      if (live.current) setMessage(deviceSaved ? 'Shared copy up to date · refreshes every 15 seconds.' : 'Shared copy saved; device backup unavailable. Export a copy.');
    } catch (error) {
      if (live.current) setMessage(`${error instanceof Error ? error.message : 'Workspace sync failed.'} Unsent changes stay on this device when storage is available.`);
    } finally { locked.current = false; if (live.current) setBusy(false); }
  }
  useEffect(() => {
    live.current = true;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const cache = JSON.parse(raw) as Cache;
        if (!validData(cache.base) || !Array.isArray(cache.pending)) throw new Error('Invalid saved workspace.');
        cache.pending = cache.pending.map(validateOperation);
        // Validate the entire recovered queue before replacing the initial state.
        cache.pending.reduce((state, op) => applyOperation(state, op), cache.base);
        publish(cache);
      }
    } catch { unreadableBackup.current = true; setMessage('Could not read this device’s workspace backup. Recover it before adding changes.'); return () => { live.current = false; }; }
    void sync();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void sync(); }, 15000);
    return () => { live.current = false; window.clearInterval(timer); };
  }, [roomId]);
  function add(value: unknown) {
    if (unreadableBackup.current) { setMessage('This device backup needs recovery before it can be changed.'); return false; }
    try {
      const op = validateOperation(value);
      applyOperation(data, op);
      const saved = publish({ ...current.current, pending: [...current.current.pending, op] });
      if (saved) setMessage(hasKey ? 'Saved on this device; waiting to share.' : 'Saved on this device · not shared.');
      void sync();
      return true;
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not add this change.'); return false; }
  }
  return { data, message, busy, pending, hasKey, add, sync };
}
