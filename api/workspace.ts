import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHash, timingSafeEqual } from 'node:crypto';
import { applyOperation, emptyWorkspace, validRoomId, validateOperation } from '../src/lib/workspace.ts';
import { blobWorkspaceStore, WorkspaceConflict } from '../server/workspace-store.ts';
import type { WorkspaceStore } from '../server/workspace-store.ts';
export function createWorkspaceHandler(store: WorkspaceStore, expectedKey = () => process.env.SUITE_EDIT_KEY || '') {
  return async (req: VercelRequest, res: VercelResponse) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Vary', 'X-Edit-Key');
    const want = expectedKey();
    const given = typeof req.headers['x-edit-key'] === 'string' ? req.headers['x-edit-key'] : '';
    const hash = (v: string) => Uint8Array.from(createHash('sha256').update(v).digest());
    if (want.length < 24 || !timingSafeEqual(hash(want), hash(given))) return res.status(401).json({ error: 'An edit key is needed for the shared workspace.' });
    if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'Method not allowed.' }); }
    const roomId = req.query.roomId;
    if (!validRoomId(roomId)) return res.status(400).json({ error: 'Choose a valid room.' });
    try {
      if (req.method === 'GET') return res.status(200).json({ data: (await store.read(roomId))?.data || emptyWorkspace(roomId) });
      if (!String(req.headers['content-type']).includes('application/json')) return res.status(415).json({ error: 'Send JSON.' });
      if (JSON.stringify(req.body ?? '').length > 12000) return res.status(413).json({ error: 'This action is too large.' });
      let op, revision;
      try {
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
        op = validateOperation(body?.operation);
        revision = body?.revision;
        if (op.roomId !== roomId || typeof revision !== 'string' || revision.length > 80) throw new Error('The action does not match this room.');
      } catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid action.' }); }
      const existing = await store.read(roomId);
      const current = existing?.data || emptyWorkspace(roomId);
      if (current.applied.includes(op.id)) return res.status(200).json({ data: current });
      if (current.revision !== revision) return res.status(409).json({ error: 'A teammate changed this room. Refresh and retry.', data: current });
      let next;
      try { next = applyOperation(current, op); }
      catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid action.' }); }
      await store.write(roomId, next, existing?.etag);
      return res.status(200).json({ data: next });
    } catch (error) {
      if (error instanceof WorkspaceConflict) return res.status(409).json({ error: 'A teammate saved at the same time. Refresh and retry.' });
      // Do not expose credentials, encrypted payloads or storage internals.
      return res.status(503).json({ error: 'Shared workspace unavailable. Your device copy is unchanged. Retry shortly.' });
    }
  };
}
export default createWorkspaceHandler(blobWorkspaceStore);
