import type { VercelRequest, VercelResponse } from '@vercel/node';
import { put, list, del } from '@vercel/blob';
import { metric } from '@vercel/functions';

const STATE_BLOB_PREFIX = 'victory-village/global-state';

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
      const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { blobs } = await list({ prefix: STATE_BLOB_PREFIX });

      const freshKey = `${STATE_BLOB_PREFIX}-${Date.now()}.json`;
      const blob = await put(freshKey, JSON.stringify(payload), {
        access: 'public',
        addRandomSuffix: false,
        contentType: 'application/json',
        cacheControlMaxAge: 0,
      });

      const oldUrls = blobs.map((b) => b.url).filter((u) => u !== blob.url);
      if (oldUrls.length > 0) {
        await del(oldUrls).catch(() => undefined);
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
