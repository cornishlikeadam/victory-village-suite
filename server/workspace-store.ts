import { createHash, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { get, put, BlobNotFoundError, BlobPreconditionFailedError } from '@vercel/blob';
import type { Workspace } from '../src/lib/workspace.ts';
export class WorkspaceConflict extends Error {}
export interface WorkspaceStore {
  read(roomId: string): Promise<{ data: Workspace; etag: string } | null>;
  write(roomId: string, data: Workspace, etag?: string): Promise<void>;
}
// The existing suite uses a public Blob store. Encrypt workspace content before it leaves the server.
// Use a stable separate key when configured; rotating the fallback edit key requires migration.
function key() {
  const secret = process.env.WORKSPACE_ENCRYPTION_KEY || process.env.SUITE_EDIT_KEY || '';
  if (secret.length < 24) throw new Error('Workspace storage is not configured.');
  return Uint8Array.from(createHash('sha256').update('victory-village-workspace-v1:' + secret).digest());
}
export function seal(data: Workspace, secret = key()): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', Uint8Array.from(secret), Uint8Array.from(iv));
  cipher.setAAD(new TextEncoder().encode(data.roomId));
  const body = cipher.update(JSON.stringify(data), 'utf8', 'hex') + cipher.final('hex');
  return JSON.stringify({ version: 1, iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), body });
}
export function unseal(value: string, roomId: string, secret = key()): Workspace {
  const envelope = JSON.parse(value);
  if (envelope.version !== 1) throw new Error('Unsupported workspace backup.');
  const cipher = createDecipheriv('aes-256-gcm', Uint8Array.from(secret), Uint8Array.from(Buffer.from(envelope.iv, 'base64')));
  cipher.setAAD(new TextEncoder().encode(roomId));
  cipher.setAuthTag(Uint8Array.from(Buffer.from(envelope.tag, 'base64')));
  const data = JSON.parse(cipher.update(envelope.body, 'hex', 'utf8') + cipher.final('utf8')) as Workspace;
  if (data.version !== 1 || data.roomId !== roomId) throw new Error('Workspace backup does not match this room.');
  return data;
}
const path = (roomId: string) => `victory-village/workspaces-v1/${roomId}.json`;
export const blobWorkspaceStore: WorkspaceStore = {
  async read(roomId) {
    try {
      const blob = await get(path(roomId), { access: 'public', useCache: false });
      if (!blob) return null;
      if (blob.statusCode !== 200) throw new Error('Could not read workspace.');
      return { data: unseal(await new Response(blob.stream).text(), roomId), etag: blob.blob.etag };
    } catch (error) { if (error instanceof BlobNotFoundError) return null; throw error; }
  },
  async write(roomId, data, etag) {
    try {
      await put(path(roomId), seal(data), {
        access: 'public', addRandomSuffix: false, allowOverwrite: Boolean(etag),
        ...(etag ? { ifMatch: etag } : {}), contentType: 'application/json', cacheControlMaxAge: 0,
      });
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || (error instanceof Error && /already exists/i.test(error.message))) throw new WorkspaceConflict('Workspace changed. Refresh and retry.');
      throw error;
    }
  },
};
