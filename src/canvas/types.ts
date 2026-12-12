import type { Edge, Node, Viewport } from '@xyflow/react';

/**
 * Every board on the canvas is one React Flow node of type "board" (or "frame" for groups).
 * Node data must stay JSON-serializable: it is saved to localStorage and, optionally, the cloud.
 * Live room records are NOT copied into boards; boards hold a roomId and read the record from context.
 */
export type BoardKind =
  // Property boards (read live room data)
  | 'attention'
  | 'building'
  | 'room'
  | 'floorplan'
  | 'measurements'
  | 'furniture'
  | 'tasks'
  | 'floors'
  | 'starrez'
  | 'onedrive'
  | 'sources'
  | 'backup'
  // User content boards
  | 'note'
  | 'checklist'
  | 'photos'
  | 'table'
  | 'compare'
  | 'sticky'
  | 'markup';

export type BoardColor = 'none' | 'amber' | 'green' | 'red' | 'blue' | 'gray';

export interface BoardData extends Record<string, unknown> {
  kind: BoardKind;
  title: string;
  /** Room the board is about (room, floorplan, measurements, furniture, tasks...). */
  roomId?: string;
  /** Building the board is about (building, floors). */
  building?: 'sand' | 'sail' | 'surf';
  /** Pinned boards cannot be dragged or resized. */
  pinned?: boolean;
  /** Collapsed boards show only their header. */
  collapsed?: boolean;
  /** Height to restore when a collapsed board is expanded. */
  expandedHeight?: number;
  color?: BoardColor;
  /** Kind-specific, JSON-serializable content (note text, checklist items, table cells, strokes...). */
  content?: Record<string, unknown>;
}

export type BoardNode = Node<BoardData, 'board'>;
export interface FrameData extends Record<string, unknown> {
  title: string;
  color?: BoardColor;
}
export type FrameNode = Node<FrameData, 'frame'>;
export type CanvasNode = BoardNode | FrameNode;

export interface CanvasSettings {
  snap: boolean;
  guides: boolean;
}

export interface CanvasDoc {
  version: 1;
  nodes: CanvasNode[];
  edges: Edge[];
  viewport: Viewport;
  settings: CanvasSettings;
  updatedAt: string;
}

/** Props every board body receives. Bodies render inside BoardShell's scroll area. */
export interface BoardContentProps {
  id: string;
  data: BoardData;
  selected: boolean;
  /** Merge into the board's data (title, roomId, color...). */
  update: (patch: Partial<BoardData>) => void;
  /** Merge into data.content. */
  updateContent: (patch: Record<string, unknown>) => void;
}

/** Payload carried by drag-and-drop between boards and onto the canvas. */
export type DragItem =
  | { type: 'room'; roomId: string }
  | { type: 'text'; text: string }
  | { type: 'image'; imageId: string; caption?: string }
  | { type: 'board'; kind: BoardKind };
