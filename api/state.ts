import type { VercelRequest, VercelResponse } from '@vercel/node';
import { put, list, del } from '@vercel/blob';
import { metric } from '@vercel/functions';

const STATE_BLOB_PREFIX = 'victory-village/global-state';
const BUILDINGS = new Set(['sand', 'sail', 'surf']);

function stateProblem(payload: unknown) {
  if (!payload || typeof payload !== 'object') return 'Send a room backup object.';
  const data = payload as { version?: unknown; rooms?: unknown };
  if (data.version !== 4) return 'Room backup must be version 4.';
  if (!Array.isArray(data.rooms) || data.rooms.length < 1 || data.rooms.length > 400) {
    return 'The room list is missing or the wrong size.';
  }
  const ids = new Set<string>();
  for (const room of data.rooms) {
    if (!room || typeof room !== 'object') return 'A room record is incomplete.';
    const item = room as { id?: unknown; roomNumber?: unknown; building?: unknown; subRooms?: unknown };
    if (typeof item.id !== 'string' || ids.has(item.id)) return 'Each room needs its own id.';
    ids.add(item.id);
    if (typeof item.roomNumber !== 'string' || !item.roomNumber.trim()) return 'A room is missing its number.';
    if (typeof item.building !== 'string' || !BUILDINGS.has(item.building)) return 'A room has an unknown building.';
    if (!Array.isArray(item.subRooms) || item.subRooms.length < 1) return `Room ${item.roomNumber} has no spaces.`;
  }
  return '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const startedAt = performance.now();

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  try {
    if (req.method === 'GET') {
      const { blobs } = await list({ prefix: STATE_BLOB_PREFIX });
      const sorted = [...blobs].sort(
        (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
      );
      const existing = sorted[0];

      if (!existing) {
        metric('state.sync', 1, { method: 'GET', outcome: 'empty' });
        return res.status(200).json({ exists: false, data: null });
      }

      // Fetch the JSON from the public blob URL with cache busting
      const response = await fetch(`${existing.url}?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!response.ok) {
        metric('state.sync', 1, { method: 'GET', outcome: 'error' });
        return res.status(200).json({ exists: false, data: null });
      }

      const data = await response.json();
      metric('state.sync', 1, { method: 'GET', outcome: 'success' });
      return res.status(200).json({
        exists: true,
        updatedAt: existing.uploadedAt,
        url: existing.url,
        data,
      });
    }

    if (req.method === 'POST') {
      let payload: unknown = req.body;
      if (typeof req.body === 'string') {
        try { payload = JSON.parse(req.body); }
        catch { return res.status(400).json({ ok: false, error: 'Could not read this JSON. Nothing changed.' }); }
      }
      const problem = stateProblem(payload);
      if (problem) {
        metric('state.sync', 1, { method: 'POST', outcome: 'rejected' });
        return res.status(400).json({ ok: false, error: problem });
      }
      const { blobs } = await list({ prefix: STATE_BLOB_PREFIX });

      const freshKey = `${STATE_BLOB_PREFIX}-${Date.now()}.json`;
      const blob = await put(freshKey, JSON.stringify(payload), {
        access: 'public',
        addRandomSuffix: false,
        contentType: 'application/json',
        cacheControlMaxAge: 0,
      });

      const older = [...blobs]
        .filter((item) => item.url !== blob.url)
        .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
        .slice(2);
      if (older.length > 0) {
        await del(older.map((item) => item.url)).catch(() => undefined);
      }

      metric('state.sync', 1, { method: 'POST', outcome: 'success' });
      return res.status(200).json({
        ok: true,
        url: blob.url,
        savedAt: new Date().toISOString(),
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err: unknown) {
    metric('state.sync', 1, { method: req.method || 'UNKNOWN', outcome: 'error' });
    const message = err instanceof Error ? err.message : 'Unknown error';
    return res.status(500).json({ ok: false, error: message });
  } finally {
    metric('state.sync.duration_ms', performance.now() - startedAt, {
      method: req.method || 'UNKNOWN',
    });
  }
}
