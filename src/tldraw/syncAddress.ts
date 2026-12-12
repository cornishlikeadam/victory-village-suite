const URI_KEY = 'vv-tldraw-sync-uri';
const ROOM_KEY = 'vv-tldraw-sync-room';
const COLLAB_KEY = 'vv-tldraw-collab';

const BLOCKED = /your-sync-server|demo\.tldraw\.xyz/i;

export function isSyncUri(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || BLOCKED.test(trimmed)) return false;
  return /^(wss?|https?):\/\//i.test(trimmed);
}

/** Server root plus one logical room. The room id is never a placeholder. */
export function syncSocket(base: string, roomId: string): string {
  const root = base.trim().replace(/\/+$/, '');
  return `${root}/${encodeURIComponent(roomId)}`;
}

export function syncUriError(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return 'Add the sync server address first. Collaboration stays off.';
  if (/demo\.tldraw\.xyz/i.test(trimmed)) return 'The public tldraw demo is refused. Unit records would be public there.';
  if (/your-sync-server/i.test(trimmed)) return 'That address is the starter placeholder. Paste the real sync server.';
  if (!/^(wss?|https?):\/\//i.test(trimmed)) return 'The address needs to start with wss://, ws://, https://, or http://.';
  return '';
}

function read(key: string): string {
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

export function loadSyncUri(): string {
  return read(URI_KEY);
}

export function loadCollabOn(): boolean {
  return read(COLLAB_KEY) === 'on' && isSyncUri(read(URI_KEY));
}

export function loadSyncRoom(fallback: string): string {
  const saved = read(ROOM_KEY);
  return saved || fallback;
}

export function rememberSync(uri: string, roomId: string, collab: boolean) {
  try {
    localStorage.setItem(URI_KEY, uri.trim());
    localStorage.setItem(ROOM_KEY, roomId);
    localStorage.setItem(COLLAB_KEY, collab ? 'on' : 'off');
  } catch {
    /* ignore quota and private mode */
  }
}

export function selfCheckSync(): string[] {
  const problems: string[] = [];
  if (!isSyncUri('wss://sync.example.com/connect')) problems.push('accept wss');
  if (isSyncUri('wss://your-sync-server/room')) problems.push('placeholder');
  if (isSyncUri('https://demo.tldraw.xyz/r/victory')) problems.push('demo');
  if (isSyncUri('')) problems.push('empty');
  const socket = syncSocket('wss://sync.example.com/connect/', 'victory-village:sand');
  if (socket !== 'wss://sync.example.com/connect/victory-village%3Asand') problems.push('socket');
  return problems;
}
