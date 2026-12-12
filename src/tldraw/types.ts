import type { TLBaseShape } from 'tldraw';

/** Props from the room-shape starter, plus the site's room id so a shape can find its record. */
export interface RoomShapeProps {
  w: number;
  h: number;
  building: 'Sand' | 'Sail' | 'Surf' | string;
  unitNumber: string;
  status: 'not-visited' | 'measured' | '3d-done' | 'cant-enter' | 'occupied';
  beds?: number;
  notes?: string;
  roomId: string;
  /** Field status on the room record, kept so Copy and Can't enter are not flattened away. */
  sourceStatus?: string;
}

export interface BoardShapeProps {
  w: number;
  h: number;
  title: string;
  boardType: 'note' | 'video' | 'terminal' | 'prompt' | 'inspo' | 'utility' | 'custom';
  content?: string;
  meta?: Record<string, unknown>;
}

export type BoardShape = TLBaseShape<'board', BoardShapeProps>;
export type RoomShape = TLBaseShape<'room', RoomShapeProps>;

export const DRAW_ROOMS = [
  { id: 'victory-village:pad', label: 'Whole pad' },
  { id: 'victory-village:sand', label: 'Sand' },
  { id: 'victory-village:sail', label: 'Sail' },
  { id: 'victory-village:surf', label: 'Surf' },
  { id: 'victory-village:session', label: 'Study session' },
] as const;
