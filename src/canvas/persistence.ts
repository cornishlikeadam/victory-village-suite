import type { Edge, Viewport } from '@xyflow/react';
import type { CanvasDoc, CanvasNode, CanvasSettings } from './types';

const KEY = 'vv-canvas-v1';
export const DEFAULT_SETTINGS: CanvasSettings = { snap: false, guides: true };

/** Load the saved canvas from this device, or null when there is none (or it is unreadable). */
export function loadLocalDoc(): CanvasDoc | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const doc = JSON.parse(raw) as CanvasDoc;
    if (doc?.version !== 1 || !Array.isArray(doc.nodes)) return null;
    return { ...doc, settings: { ...DEFAULT_SETTINGS, ...(doc.settings || {}) } };
  } catch {
    return null;
  }
}

/** Save to this device. Returns false when storage is full or blocked. */
export function saveLocalDoc(nodes: CanvasNode[], edges: Edge[], viewport: Viewport, settings: CanvasSettings): boolean {
  const doc: CanvasDoc = { version: 1, nodes: cleanNodes(nodes), edges, viewport, settings, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(KEY, JSON.stringify(doc));
    return true;
  } catch {
    return false;
  }
}

/** Strip runtime-only fields React Flow adds (measured, selected, dragging) before saving or sharing. */
export function cleanNodes(nodes: CanvasNode[]): CanvasNode[] {
  return nodes.map((n) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { measured, selected, dragging, resizing, ...rest } = n as CanvasNode & { measured?: unknown; resizing?: boolean };
    return rest as CanvasNode;
  });
}

// ---------- Share links: the board set travels in the URL, compressed ----------

function toBase64Url(bytes: Uint8Array) {
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(str: string) {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const out = new Response(new Blob([copy]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export interface SharePayload { v: 1; nodes: CanvasNode[]; edges: Edge[]; viewport?: Viewport; name?: string }

export async function encodeShare(payload: SharePayload): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(payload));
  if (typeof CompressionStream === 'undefined') return 'j' + toBase64Url(json);
  return 'z' + toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function decodeShare(token: string): Promise<SharePayload | null> {
  try {
    const kind = token[0];
    let bytes = fromBase64Url(token.slice(1));
    if (kind === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    const p = JSON.parse(new TextDecoder().decode(bytes)) as SharePayload;
    return p?.v === 1 && Array.isArray(p.nodes) ? p : null;
  } catch {
    return null;
  }
}

// ---------- Optional cloud copy (same edit key as the room records) ----------

export async function saveCloudDoc(doc: CanvasDoc, editKey: string): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch('/api/canvas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Edit-Key': editKey },
      body: JSON.stringify(doc),
    });
    if (res.status === 401) return { ok: false, message: 'An edit key is needed to save the canvas to the cloud.' };
    if (!res.ok) return { ok: false, message: 'The cloud did not accept the canvas. It is still saved on this device.' };
    return { ok: true, message: 'Canvas saved to the cloud.' };
  } catch {
    return { ok: false, message: 'Could not reach the cloud. The canvas is still saved on this device.' };
  }
}

export async function loadCloudDoc(editKey: string): Promise<{ doc: CanvasDoc | null; message: string }> {
  try {
    const res = await fetch('/api/canvas', { headers: { 'X-Edit-Key': editKey }, cache: 'no-store' });
    if (res.status === 401) return { doc: null, message: 'That edit key was not accepted.' };
    if (!res.ok) return { doc: null, message: 'Could not load the cloud canvas.' };
    const body = await res.json();
    if (!body?.exists || body?.data?.version !== 1 || !Array.isArray(body.data.nodes)) {
      return { doc: null, message: 'Nothing is saved in the cloud yet.' };
    }
    return { doc: body.data as CanvasDoc, message: 'Loaded the cloud canvas.' };
  } catch {
    return { doc: null, message: 'Could not reach the cloud.' };
  }
}
