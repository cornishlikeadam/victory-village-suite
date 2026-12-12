import { createContext, useContext } from 'react';
import type { RoomRecord } from '../types';
import type { StarRezExportEntry } from '../utils/spatialCalculators';
import type { BoardContentProps, BoardKind } from './types';

export type ClassicTab = 'directory_suite' | 'workspace' | 'boards' | 'field_calculator' | 'starrez_deduplicator' | 'furniture_formulas';

export interface OpenBoardOptions {
  roomId?: string;
  building?: 'sand' | 'sail' | 'surf';
  title?: string;
  content?: Record<string, unknown>;
  /** Flow (canvas) coordinates for the board's top-left. Default: next to the selection or view center. */
  at?: { x: number; y: number };
  /** Reuse an existing board of the same kind (and room) instead of making a new one. Default true for property boards. */
  reuse?: boolean;
}

/**
 * Everything a board needs from the app, without prop drilling through React Flow nodes.
 * Provided by CanvasApp. Board bodies call useCanvas().
 */
export interface CanvasContextValue {
  // ---- live property data (owned by App) ----
  rooms: RoomRecord[];
  roomById: Map<string, RoomRecord>;
  selectedRoomId: string;
  selectRoom: (roomId: string) => void;
  /** Save a changed room record (debounced cloud save happens in App). */
  updateRoom: (room: RoomRecord) => void;
  /** 'saved' | 'saving' | 'loading' | 'local_only' | 'cloud_error' */
  saveStatus: string;
  starRezManifest: StarRezExportEntry[];
  starRezFileCount: number;
  oneDriveUrl: string;
  exportCsv: () => void;
  exportJson: () => void;
  importJson: () => void;
  importStatus: string;
  /** Open one of the original full-page views (kept for everything not yet on the canvas). */
  openClassic: (tab: ClassicTab) => void;

  // ---- canvas actions ----
  /** Create (or focus, when reuse) a board and return its node id. */
  openBoard: (kind: BoardKind, opts?: OpenBoardOptions) => string;
  /** Select a room everywhere, highlight its cells, pan to it, and open/focus its room board. */
  focusRoom: (roomId: string) => void;
  /** Rooms highlighted by search or hover (building boards outline them). */
  highlightRoomIds: Set<string>;
  setHighlight: (roomIds: string[]) => void;
  theme: 'dark' | 'light';
}

export const CanvasContext = createContext<CanvasContextValue | null>(null);

export function useCanvas(): CanvasContextValue {
  const v = useContext(CanvasContext);
  if (!v) throw new Error('useCanvas must be used inside <CanvasApp>');
  return v;
}

/** Shape of a board body component. */
export type BoardBody = (props: BoardContentProps) => JSX.Element;

/** Short building name: "Sand", "Sail", "Surf". */
export function buildingName(b: string) {
  return b.charAt(0).toUpperCase() + b.slice(1);
}

/** "Sand 1101" */
export function roomLabel(room: Pick<RoomRecord, 'building' | 'roomNumber'>) {
  return `${buildingName(room.building)} ${room.roomNumber}`;
}
