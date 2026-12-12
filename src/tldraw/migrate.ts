import { createShapeId, type TLShapePartial } from 'tldraw';
import type { RoomRecord, RoomStatus } from '../types';
import { allRoomExtras } from '../canvas/roomExtras';
import { unitTypeInfo } from '../canvas/boards/RoomBoard.helpers';
import type { CanvasNode } from '../canvas/types';
import type { BoardData } from '../canvas/types';
import type { BoardShape, BoardShapeProps, RoomShape } from './types';
import { toDrawStatus } from './status';

const BOARD_ORIGIN_X = 6200;

export function roomShapeId(roomId: string) {
  return createShapeId(`vv-room-${roomId}`);
}

export function boardShapeId(nodeId: string) {
  return createShapeId(`vv-board-${nodeId}`);
}

export const WELCOME_ID = createShapeId('vv-welcome');

function buildingName(id: string): 'Sand' | 'Sail' | 'Surf' | string {
  if (id === 'sand') return 'Sand';
  if (id === 'sail') return 'Sail';
  if (id === 'surf') return 'Surf';
  return id;
}

export function roomShapePartial(room: RoomRecord, indexInBuilding: number, column: number): TLShapePartial<RoomShape> {
  const info = unitTypeInfo(room);
  const occupancy = allRoomExtras()[room.id]?.occupancy;
  const perRow = 8;
  const x = column * 1900 + (indexInBuilding % perRow) * 210;
  const y = 120 + Math.floor(indexInBuilding / perRow) * 150;
  return {
    id: roomShapeId(room.id),
    type: 'room',
    x,
    y,
    props: {
      w: 190,
      h: 128,
      building: buildingName(room.building),
      unitNumber: room.roomNumber,
      status: toDrawStatus(room.status, occupancy),
      beds: info.beds,
      notes: room.occupantNote || undefined,
      roomId: room.id,
      sourceStatus: room.status,
    },
  };
}

function boardType(kind: string): BoardShapeProps['boardType'] {
  if (kind === 'note' || kind === 'sticky') return 'note';
  if (kind === 'photos') return 'inspo';
  if (kind === 'markup') return 'custom';
  if (kind === 'tasks' || kind === 'checklist' || kind === 'table') return 'utility';
  return 'utility';
}

function absolutePosition(node: CanvasNode, nodes: CanvasNode[]) {
  let x = node.position.x;
  let y = node.position.y;
  let parentId = node.parentId;
  const seen = new Set<string>();
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = nodes.find((item) => item.id === parentId);
    if (!parent) break;
    x += parent.position.x;
    y += parent.position.y;
    parentId = parent.parentId;
  }
  return { x, y };
}

export function boardShapePartial(node: CanvasNode, nodes: CanvasNode[]): TLShapePartial<BoardShape> | null {
  if (node.type !== 'board') return null;
  const data = node.data as BoardData;
  const at = absolutePosition(node, nodes);
  const text = typeof data.content?.text === 'string' ? data.content.text : '';
  return {
    id: boardShapeId(node.id),
    type: 'board',
    x: BOARD_ORIGIN_X + at.x,
    y: at.y,
    props: {
      w: typeof node.width === 'number' ? node.width : 320,
      h: typeof node.height === 'number' ? node.height : 240,
      title: data.title || 'Board',
      boardType: boardType(data.kind),
      content: text || undefined,
      meta: {
        canvasNodeId: node.id,
        kind: data.kind,
        roomId: data.roomId ?? null,
        building: data.building ?? null,
      },
    },
  };
}

export function welcomeShape(): TLShapePartial<BoardShape> {
  return {
    id: WELCOME_ID,
    type: 'board',
    x: 100,
    y: -240,
    props: {
      w: 280,
      h: 140,
      title: 'Welcome Board',
      boardType: 'note',
      content: 'Drag me. The units are below. The older board canvas is still one tap away.',
    },
  };
}

/** Shapes that are not already on the page. Rooms, saved boards, and the welcome note. */
export function missingShapes(
  rooms: RoomRecord[],
  nodes: CanvasNode[],
  existingIds: Set<string>,
  includeBoard: (node: CanvasNode) => boolean = () => true,
): TLShapePartial[] {
  const out: TLShapePartial[] = [];
  if (!existingIds.has(WELCOME_ID)) out.push(welcomeShape());
  const counts = new Map<string, number>();
  const column: Record<string, number> = { sand: 0, sail: 1, surf: 2 };
  const ordered = rooms.slice().sort((a, b) => a.building.localeCompare(b.building) || a.floor - b.floor || a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true }));
  for (const room of ordered) {
    const id = roomShapeId(room.id);
    const n = counts.get(room.building) ?? 0;
    counts.set(room.building, n + 1);
    if (!existingIds.has(id)) out.push(roomShapePartial(room, n, column[room.building] ?? 0));
  }
  for (const node of nodes) {
    if (!includeBoard(node)) continue;
    const partial = boardShapePartial(node, nodes);
    if (partial?.id && !existingIds.has(partial.id)) out.push(partial);
  }
  return out;
}

export function selfCheckMigrate(): string[] {
  const problems: string[] = [];
  const room = {
    id: 'sand-1101',
    building: 'sand',
    floor: 1,
    roomNumber: '1101',
    status: 'occupied_skip' as RoomStatus,
    occupantNote: 'Staff unit',
    archetype: 'SAND_1BR_STD',
  } as RoomRecord;
  const partial = roomShapePartial(room, 0, 0);
  const props = partial.props;
  if (!props) problems.push('props');
  else {
    if (props.roomId !== 'sand-1101') problems.push('room id');
    if (props.building !== 'Sand') problems.push('building');
    if (props.unitNumber !== '1101') problems.push('unit');
    if (props.status !== 'cant-enter') problems.push('status');
    if (props.sourceStatus !== 'occupied_skip') problems.push('source status');
    if (props.notes !== 'Staff unit') problems.push('notes');
  }
  const again = missingShapes([room], [], new Set([partial.id, WELCOME_ID]));
  if (again.some((shape) => shape.id === partial.id)) problems.push('duplicate room');
  return problems;
}
