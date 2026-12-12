const KEY = 'vv-suite-splats-v1';
export const SPLAT_CHANGE = 'vv-suite-splats';

export type SplatKind = 'demo' | 'capture';

/** A link to a splat file. The room record itself is not copied here. */
export interface SplatAsset {
  roomId: string;
  url: string;
  kind: SplatKind;
  label: string;
  capturedAt?: string;
}

/** Public Spark sample. It is not a survey of Sand 1101. */
const DEMO_SPLAT: SplatAsset = {
  roomId: 'sand-1101',
  url: 'https://sparkjs.dev/assets/splats/butterfly.spz',
  kind: 'demo',
  label: 'Spark sample butterfly. Not a capture of Sand 1101.',
};

const FILE_EXT = /\.(spz|ply|ksplat|sog|rad|splat|zip)$/i;
const MAX_URL = 2000;

export function parseSplatUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > MAX_URL) return null;
  if (text.startsWith('/')) {
    if (text.startsWith('//') || text.includes('..')) return null;
    const path = text.split(/[?#]/)[0];
    return FILE_EXT.test(path) ? text : null;
  }
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  if (!FILE_EXT.test(url.pathname)) return null;
  return url.toString();
}

interface StoredAsset {
  roomId: string;
  url: string;
  capturedAt: string;
}

function readStored(): StoredAsset[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { version?: number; assets?: StoredAsset[] };
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.assets)) return [];
    return parsed.assets.filter((item) => (
      item
      && typeof item.roomId === 'string'
      && typeof item.url === 'string'
      && parseSplatUrl(item.url)
    ));
  } catch {
    return [];
  }
}

function writeStored(assets: StoredAsset[]): string {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, assets }));
    window.dispatchEvent(new Event(SPLAT_CHANGE));
    return '';
  } catch {
    return 'This device is out of room for photoreal links. Remove a capture, then try again.';
  }
}

/** A capture saved on this device wins. Otherwise the labeled demo is used. Hidden rooms get nothing. */
export function splatForRoom(roomId: string, visibleRoomIds: readonly string[]): SplatAsset | null {
  if (!visibleRoomIds.includes(roomId)) return null;
  const saved = readStored().find((item) => item.roomId === roomId);
  if (saved) {
    return {
      roomId,
      url: saved.url,
      kind: 'capture',
      label: 'Capture linked on this device.',
      capturedAt: saved.capturedAt,
    };
  }
  return DEMO_SPLAT.roomId === roomId ? DEMO_SPLAT : null;
}

export function saveCapture(roomId: string, rawUrl: string, visibleRoomIds: readonly string[]): string {
  if (!visibleRoomIds.includes(roomId)) return 'That room is not in the records you can see.';
  const url = parseSplatUrl(rawUrl);
  if (!url) return 'Use an https link ending in .spz, .ply, .ksplat, .sog, .rad, .splat, or .zip.';
  const next = readStored().filter((item) => item.roomId !== roomId);
  next.push({ roomId, url, capturedAt: new Date().toISOString() });
  return writeStored(next);
}

export function removeCapture(roomId: string): string {
  return writeStored(readStored().filter((item) => item.roomId !== roomId));
}

export function splatCoverage(roomIds: readonly string[]): { captured: number; demos: number; total: number } {
  const visible = new Set(roomIds);
  const captured = new Set(readStored().filter((item) => visible.has(item.roomId)).map((item) => item.roomId));
  const demos = visible.has(DEMO_SPLAT.roomId) && !captured.has(DEMO_SPLAT.roomId) ? 1 : 0;
  return { captured: captured.size, demos, total: roomIds.length };
}

export function splatRoomIds(roomIds: readonly string[]): Set<string> {
  const ids = new Set<string>();
  for (const id of roomIds) {
    if (splatForRoom(id, roomIds)) ids.add(id);
  }
  return ids;
}

export function splatFileKind(url: string): string {
  const path = url.startsWith('/') ? url.split(/[?#]/)[0] : new URL(url).pathname;
  const match = path.match(FILE_EXT);
  return match ? match[1].toLowerCase() : 'splat';
}
