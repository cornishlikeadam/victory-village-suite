import type { VercelRequest, VercelResponse } from '@vercel/node';
import { put, list } from '@vercel/blob';
import { metric } from '@vercel/functions';

const STATE_BLOB_PATH = 'victory-village/global-state.json';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const startedAt = performance.now();

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  try {
    if (req.method === 'GET') {
      const { blobs } = await list({ prefix: 'victory-village/' });
      const existing = blobs.find((b) => b.pathname === STATE_BLOB_PATH) || blobs[0];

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
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

      const blob = await put(STATE_BLOB_PATH, JSON.stringify(payload), {
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/json',
        cacheControlMaxAge: 0,
      });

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
