import type { Editor, TLShapePartial } from 'tldraw';
import type { BuildingId, RoomRecord } from '../types';
import { loadLocalDoc } from '../canvas/persistence';
import type { BoardData, CanvasNode } from '../canvas/types';
import { allRoomExtras } from '../canvas/roomExtras';
import { unitTypeInfo } from '../canvas/boards/RoomBoard.helpers';
import { missingShapes } from './migrate';
import { toDrawStatus } from './status';

export type DrawSeed = 'all' | BuildingId | 'session';

export function seedForRoom(roomId: string): DrawSeed {
  if (roomId.endsWith(':sand')) return 'sand';
  if (roomId.endsWith(':sail')) return 'sail';
  if (roomId.endsWith(':surf')) return 'surf';
  if (roomId.endsWith(':session')) return 'session';
  return 'all';
}

function buildingLabel(id: string): string {
  if (id === 'sand') return 'Sand';
  if (id === 'sail') return 'Sail';
  if (id === 'surf') return 'Surf';
  return id;
}

function boardBelongs(node: CanvasNode, seed: DrawSeed): boolean {
  if (seed === 'all') return true;
  if (seed === 'session' || node.type !== 'board') return false;
  const data = node.data as BoardData;
  return data.building === seed || (typeof data.roomId === 'string' && data.roomId.startsWith(`${seed}-`));
}

export function pageHasCustomShapes(editor: Editor): boolean {
  return editor.getCurrentPageShapes().some((shape) => shape.type === 'room' || shape.type === 'board');
}

/** Add units and boards whose ids are not on the page. Never moves a shape that is already there. */
export function seedDrawPage(editor: Editor, rooms: RoomRecord[], seed: DrawSeed): number {
  const existing = new Set<string>();
  for (const shape of editor.getCurrentPageShapes()) existing.add(shape.id);
  const nodes = seed === 'session' ? [] : (loadLocalDoc()?.nodes ?? []);
  const list = seed === 'all' ? rooms : seed === 'session' ? [] : rooms.filter((room) => room.building === seed);
  const partials = missingShapes(list, nodes, existing, (node) => boardBelongs(node, seed));
  if (partials.length) editor.createShapes(partials);
  return partials.length;
}

/** Refresh status, beds, and notes from the live room records. Positions stay where they were dragged. */
export function syncLiveRooms(editor: Editor, rooms: RoomRecord[]) {
  const byId = new Map(rooms.map((room) => [room.id, room]));
  const extras = allRoomExtras();
  const updates: TLShapePartial[] = [];
  for (const shape of editor.getCurrentPageShapes()) {
    if (shape.type !== 'room') continue;
    const room = byId.get(shape.props.roomId);
    if (!room) continue;
    const status = toDrawStatus(room.status, extras[room.id]?.occupancy);
    const beds = unitTypeInfo(room).beds;
    const notes = room.occupantNote || undefined;
    const building = buildingLabel(room.building);
    if (
      shape.props.status === status
      && shape.props.beds === beds
      && shape.props.notes === notes
      && shape.props.sourceStatus === room.status
      && shape.props.unitNumber === room.roomNumber
      && shape.props.building === building
    ) continue;
    updates.push({
      id: shape.id,
      type: 'room',
      props: {
        status,
        beds,
        notes,
        sourceStatus: room.status,
        unitNumber: room.roomNumber,
        building,
      },
    });
  }
  if (updates.length) editor.updateShapes(updates);
}

export function selfCheckSeed(): string[] {
  const problems: string[] = [];
  if (seedForRoom('victory-village:sand') !== 'sand') problems.push('sand');
  if (seedForRoom('victory-village:sail') !== 'sail') problems.push('sail');
  if (seedForRoom('victory-village:surf') !== 'surf') problems.push('surf');
  if (seedForRoom('victory-village:session') !== 'session') problems.push('session');
  if (seedForRoom('victory-village:pad') !== 'all') problems.push('pad');
  return problems;
}
