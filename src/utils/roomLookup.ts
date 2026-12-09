import { BuildingId, RoomRecord } from '../types';

export interface RoomLookupQuery {
  building?: BuildingId;
  roomNumber?: string;
  floor?: number;
  unitNumber?: string;
}

const BUILDINGS: BuildingId[] = ['sand', 'sail', 'surf'];

export function parseRoomLookup(raw: string): RoomLookupQuery {
  const query: RoomLookupQuery = {};
  const text = String(raw || '').trim();
  if (!text) return query;
  const lower = text.toLowerCase();

  for (const b of BUILDINGS) {
    if (new RegExp(`\\b${b}\\b`, 'i').test(lower)) query.building = b;
  }

  const roomNumMatch = lower.match(/\b(\d{3,4})\b/);
  if (roomNumMatch) query.roomNumber = roomNumMatch[1];
  else {
    const floorMatch = lower.match(/\bfloor\s*(\d{1,2})\b/i);
    if (floorMatch) query.floor = Number(floorMatch[1]);
    const unitMatch = lower.match(/\b(?:unit|apt|apartment|suite|room)\s*(\d{1,4})\b/i);
    if (unitMatch && !query.roomNumber) query.unitNumber = unitMatch[1];
  }

  return query;
}

export function matchRooms(rooms: RoomRecord[], raw: string): RoomRecord[] {
  const query = parseRoomLookup(raw);
  let pool = rooms.slice();

  if (query.building) pool = pool.filter((r) => r.building === query.building);

  if (query.roomNumber) {
    const num = query.roomNumber;
    pool = pool.filter((r) => r.roomNumber === num || r.roomNumber.toLowerCase().includes(num));
    pool.sort((a, b) => Number(b.roomNumber === num) - Number(a.roomNumber === num));
    return pool;
  }

  if (query.unitNumber) {
    const num = query.unitNumber;
    pool = pool.filter((r) => r.roomNumber.includes(num));
    return pool;
  }

  if (query.floor) pool = pool.filter((r) => r.floor === query.floor);

  // bare words: fall back to room-number / archetype / note search
  const rest = String(raw || '').toLowerCase().replace(query.building || '', '').trim();
  if (rest && !query.floor) {
    pool = pool.filter(
      (r) =>
        r.roomNumber.toLowerCase().includes(rest) ||
        r.archetype.toLowerCase().includes(rest) ||
        r.occupantNote.toLowerCase().includes(rest),
    );
  }

  return pool;
}
