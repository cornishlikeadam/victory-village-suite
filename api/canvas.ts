import { createHash, timingSafeEqual } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { del, list, put } from '@vercel/blob';

const PREFIX = 'victory-village/canvas-doc';

function keyOk(given: string) {
  const want = process.env.SUITE_EDIT_KEY || '';
  if (want.length < 8 || given.length < 8) return false;
  const hash = (value: string) => Uint8Array.from(createHash('sha256').update(value).digest());
  return timingSafeEqual(hash(want), hash(given));
}

function canvasProblem(payload: unknown) {
  if (!payload || typeof payload !== 'object') return 'Send a canvas object.';
  const data = payload as { version?: unknown; nodes?: unknown; edges?: unknown };
  if (data.version !== 1) return 'Canvas must be version 1.';
  if (!Array.isArray(data.nodes) || data.nodes.length > 500) return 'The canvas has no boards, or too many.';
  if (!Array.isArray(data.edges) || data.edges.length > 500) return 'The canvas links are not readable.';
  for (const node of data.nodes) {
    if (!node || typeof node !== 'object') return 'A board is incomplete.';
    const item = node as { id?: unknown; type?: unknown; position?: { x?: unknown; y?: unknown } };
    if (typeof item.id !== 'string' || (item.type !== 'board' && item.type !== 'frame')) return 'A board is missing its id.';
    if (typeof item.position?.x !== 'number' || typeof item.position?.y !== 'number') return 'A board is missing its place.';
  }
  if (JSON.stringify(payload).length > 1_200_000) return 'This canvas is too large to store.';
  return '';
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Vary', 'X-Edit-Key');
  const given = typeof req.headers['x-edit-key'] === 'string' ? req.headers['x-edit-key'] : '';
  if (!keyOk(given)) return res.status(401).json({ ok: false, error: 'An edit key is needed.' });

  try {
    if (req.method === 'GET') {
      const { blobs } = await list({ prefix: PREFIX });
      const existing = [...blobs].sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())[0];
      if (!existing) return res.status(200).json({ exists: false, data: null });
      const response = await fetch(`${existing.url}?t=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) return res.status(200).json({ exists: false, data: null });
      return res.status(200).json({ exists: true, updatedAt: existing.uploadedAt, data: await response.json() });
    }

    if (req.method === 'POST') {
      let payload: unknown = req.body;
      if (typeof req.body === 'string') {
        try { payload = JSON.parse(req.body); }
        catch { return res.status(400).json({ ok: false, error: 'Could not read this JSON. Nothing changed.' }); }
      }
      const problem = canvasProblem(payload);
      if (problem) return res.status(400).json({ ok: false, error: problem });
      const { blobs } = await list({ prefix: PREFIX });
      const blob = await put(`${PREFIX}-${Date.now()}.json`, JSON.stringify(payload), {
        access: 'public',
        addRandomSuffix: false,
        contentType: 'application/json',
        cacheControlMaxAge: 0,
      });
      const older = [...blobs].filter((item) => item.url !== blob.url).sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()).slice(2);
      if (older.length) await del(older.map((item) => item.url)).catch(() => undefined);
      return res.status(200).json({ ok: true, savedAt: new Date().toISOString() });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed.' });
  } catch {
    return res.status(503).json({ ok: false, error: 'The cloud canvas is unavailable. The copy on this device is unchanged.' });
  }
}
