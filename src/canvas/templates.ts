import type { BoardData, BoardKind, CanvasNode } from './types';
import { BOARD_REGISTRY } from './registry';

export interface TemplateBoard {
  kind: BoardKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
  title?: string;
  building?: BoardData['building'];
  /** 'selected' means: use the room selected when the template is placed. */
  room?: 'selected';
  content?: Record<string, unknown>;
  color?: BoardData['color'];
}

export interface CanvasTemplate {
  id: string;
  name: string;
  description: string;
  /** Frame drawn around the boards, so the set moves together. */
  frame?: string;
  boards: TemplateBoard[];
}

export const TEMPLATES: CanvasTemplate[] = [
  {
    id: 'director',
    name: 'Director overview',
    description: 'What needs attention, every building at a glance, and the selected unit.',
    boards: [
      { kind: 'attention', x: 0, y: 0, h: 520 },
      { kind: 'building', x: 400, y: 0, building: 'sand', title: 'Sand' },
      { kind: 'building', x: 1000, y: 0, building: 'sail', title: 'Sail' },
      { kind: 'building', x: 1600, y: 0, building: 'surf', title: 'Surf' },
      { kind: 'room', x: 400, y: 520, room: 'selected' },
      { kind: 'floorplan', x: 860, y: 520, room: 'selected', w: 560, h: 560 },
      { kind: 'tasks', x: 1460, y: 520, room: 'selected', w: 520, h: 560 },
      { kind: 'sticky', x: 0, y: 560, w: 360, h: 220, color: 'amber', content: { text: 'Drag boards by their title bar. Press ⌘K to find any unit. Double-click empty space to add a note.' } },
    ],
  },
  {
    id: 'inspection',
    name: 'Inspection day',
    description: 'Walk a building: floor board, the unit checklist, photos and notes side by side.',
    frame: 'Inspection day',
    boards: [
      { kind: 'building', x: 0, y: 0, building: 'surf', title: 'Surf', w: 520, h: 440 },
      { kind: 'room', x: 560, y: 0, room: 'selected', h: 620 },
      { kind: 'photos', x: 1020, y: 0, title: 'Inspection photos', w: 460, h: 380 },
      { kind: 'note', x: 1020, y: 420, title: 'Inspection notes', w: 460, h: 200, content: { text: '## Notes\n- ' } },
      { kind: 'checklist', x: 0, y: 480, title: 'Rooms to visit today', w: 520, h: 300 },
    ],
  },
  {
    id: 'turnover',
    name: 'Unit turnover',
    description: 'Get a unit ready for the next resident: checklist, furniture, measurements, tasks.',
    frame: 'Unit turnover',
    boards: [
      { kind: 'room', x: 0, y: 0, room: 'selected', h: 600 },
      { kind: 'furniture', x: 460, y: 0, room: 'selected', h: 600 },
      { kind: 'measurements', x: 940, y: 0, room: 'selected', h: 600 },
      { kind: 'checklist', x: 1440, y: 0, title: 'Turnover', w: 340, h: 600, content: { items: ['Deep clean', 'Replace filters', 'Touch-up paint', 'Check furniture count', 'Test smoke detector', 'Change lock code', 'Final walk-through'].map((text, i) => ({ id: `t${i}`, text, done: false })) } },
    ],
  },
  {
    id: 'compare',
    name: 'Compare layouts',
    description: 'Units side by side with their floor plans, for investors and planning.',
    frame: 'Compare layouts',
    boards: [
      { kind: 'compare', x: 0, y: 0, w: 720, h: 480 },
      { kind: 'floorplan', x: 760, y: 0, room: 'selected', w: 540, h: 560 },
      { kind: 'table', x: 0, y: 520, title: 'Notes by unit', w: 720, h: 260 },
    ],
  },
  {
    id: 'delivery',
    name: 'Floor plan delivery',
    description: 'StarRez file names, OneDrive folders and backups for the picture handoff.',
    frame: 'Floor plan delivery',
    boards: [
      { kind: 'starrez', x: 0, y: 0, w: 560, h: 520 },
      { kind: 'onedrive', x: 600, y: 0, room: 'selected', w: 440, h: 520 },
      { kind: 'sources', x: 1080, y: 0 },
      { kind: 'backup', x: 1080, y: 300 },
    ],
  },
];

let seq = 0;
export const newId = (prefix = 'b') => `${prefix}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Turn a template into nodes placed at `origin` (flow coords). */
export function instantiateTemplate(t: CanvasTemplate, origin: { x: number; y: number }, selectedRoomId: string, roomTitle: (id: string) => string): CanvasNode[] {
  const nodes: CanvasNode[] = [];
  let frameId: string | undefined;
  const pad = 48;
  if (t.frame) {
    const maxX = Math.max(...t.boards.map((b) => b.x + (b.w ?? BOARD_REGISTRY[b.kind].defaultSize.w)));
    const maxY = Math.max(...t.boards.map((b) => b.y + (b.h ?? BOARD_REGISTRY[b.kind].defaultSize.h)));
    frameId = newId('f');
    nodes.push({
      id: frameId,
      type: 'frame',
      position: { x: origin.x, y: origin.y },
      width: maxX + pad * 2,
      height: maxY + pad * 2,
      data: { title: t.frame },
      dragHandle: '.vv-frame-label',
      style: { width: maxX + pad * 2, height: maxY + pad * 2, zIndex: -1 },
    });
  }
  for (const b of t.boards) {
    const reg = BOARD_REGISTRY[b.kind];
    const roomId = b.room === 'selected' ? selectedRoomId : undefined;
    const w = b.w ?? reg.defaultSize.w;
    const h = b.h ?? reg.defaultSize.h;
    nodes.push({
      id: newId(),
      type: 'board',
      position: frameId ? { x: b.x + pad, y: b.y + pad } : { x: origin.x + b.x, y: origin.y + b.y },
      ...(frameId ? { parentId: frameId, extent: 'parent' as const } : {}),
      width: w,
      height: h,
      style: { width: w, height: h },
      dragHandle: '.vv-board-handle',
      data: {
        kind: b.kind,
        title: b.title ?? (roomId && reg.needsRoom ? `${reg.label} · ${roomTitle(roomId)}` : reg.label),
        ...(roomId ? { roomId } : {}),
        ...(b.building ? { building: b.building } : {}),
        ...(b.color ? { color: b.color } : {}),
        ...(b.content ? { content: b.content } : {}),
      },
    });
  }
  return nodes;
}
