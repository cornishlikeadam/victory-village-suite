import { useSyncExternalStore } from 'react';

/**
 * Property-management facts the original room records do not hold: real occupancy,
 * inspection checklists and maintenance flags. Kept per room, on this device
 * (localStorage), and shared by every board that shows that room.
 *
 * Field-work status ("Not visited", "3D done", "occupied_skip") stays on RoomRecord.status.
 * Occupancy here is the housing fact a manager sets; it is 'unknown' until someone sets it.
 */
export type Occupancy = 'unknown' | 'occupied' | 'vacant' | 'turnover' | 'hold';
export type FlagKind = 'maintenance' | 'cant_enter' | 'safety' | 'cleaning' | 'furniture';

export interface ChecklistItem { id: string; label: string; done: boolean; note?: string }
export interface RoomFlag { id: string; kind: FlagKind; note: string; createdAt: string; resolvedAt?: string }
export interface RoomExtras {
  occupancy: Occupancy;
  checklist: ChecklistItem[];
  flags: RoomFlag[];
  lastInspectedAt?: string;
}

export const OCCUPANCY_LABEL: Record<Occupancy, string> = {
  unknown: 'Not set',
  occupied: 'Occupied',
  vacant: 'Vacant',
  turnover: 'Turnover',
  hold: 'On hold',
};

export const FLAG_LABEL: Record<FlagKind, string> = {
  maintenance: 'Maintenance',
  cant_enter: "Can't enter",
  safety: 'Safety',
  cleaning: 'Cleaning',
  furniture: 'Furniture',
};

export const DEFAULT_CHECKLIST: string[] = [
  'Entry door and lock work',
  'Smoke detector present and lit',
  'Fire map posted',
  'Windows and blinds work',
  'Walls and paint: no damage',
  'Flooring: no damage',
  'Kitchen appliances work',
  'Bathroom fixtures work, no leaks',
  'Furniture matches the unit list',
  'Photos taken',
];

const KEY = 'vv-room-extras-v1';
type Store = Record<string, RoomExtras>;

let cache: Store | null = null;
const listeners = new Set<() => void>();

function load(): Store {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) || '{}') as Store;
  } catch {
    cache = {};
  }
  return cache!;
}

function persist(next: Store) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or blocked: keeps working this visit */ }
  listeners.forEach((l) => l());
}

export function emptyExtras(): RoomExtras {
  return {
    occupancy: 'unknown',
    checklist: DEFAULT_CHECKLIST.map((label, i) => ({ id: `c${i}`, label, done: false })),
    flags: [],
  };
}

export function getRoomExtras(roomId: string): RoomExtras {
  return load()[roomId] ?? emptyExtras();
}

export function setRoomExtras(roomId: string, updater: (prev: RoomExtras) => RoomExtras) {
  const store = load();
  persist({ ...store, [roomId]: updater(store[roomId] ?? emptyExtras()) });
}

/** All rooms that have extras saved (for overlays and the attention board). */
export function allRoomExtras(): Store {
  return load();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; cb(); } };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(cb); window.removeEventListener('storage', onStorage); };
}

/** Live extras for one room. */
export function useRoomExtras(roomId: string | undefined): RoomExtras {
  const store = useSyncExternalStore(subscribe, load, load);
  return (roomId && store[roomId]) || EMPTY;
}

/** Live extras for every room (stable object identity until something changes). */
export function useAllRoomExtras(): Store {
  return useSyncExternalStore(subscribe, load, load);
}

const EMPTY = emptyExtras();

export const uid = () => Math.random().toString(36).slice(2, 10);
