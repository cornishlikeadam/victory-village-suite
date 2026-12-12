import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  Building2,
  CheckSquare,
  Columns2,
  DoorOpen,
  FileSpreadsheet,
  FolderSync,
  Image as ImageIcon,
  Layers,
  Link2,
  ListChecks,
  PenTool,
  Ruler,
  Sofa,
  StickyNote,
  Table2,
  Box,
  HardDriveDownload,
  NotebookPen,
} from 'lucide-react';
import type { BoardBody } from './CanvasContext';
import type { BoardKind } from './types';
import { AttentionBoard } from './boards/AttentionBoard';
import { BuildingBoard } from './boards/BuildingBoard';
import { RoomBoard } from './boards/RoomBoard';
import {
  BackupBoard,
  FloorPlanBoard,
  FloorsBoard,
  FurnitureBoard,
  MeasurementsBoard,
  OneDriveBoard,
  SourcesBoard,
  StarRezBoard,
  TasksBoard,
} from './boards/ToolBoards';
import { NoteBoard } from './boards/NoteBoard';
import { ChecklistBoard } from './boards/ChecklistBoard';
import { TableBoard } from './boards/TableBoard';
import { StickyBoard } from './boards/StickyBoard';
import { PhotosBoard } from './boards/PhotosBoard';
import { CompareBoard } from './boards/CompareBoard';
import { MarkupBoard } from './boards/MarkupBoard';

export type BoardCategory = 'portfolio' | 'unit' | 'reference' | 'create';

export interface BoardRegistryEntry {
  kind: BoardKind;
  label: string;
  description: string;
  icon: LucideIcon;
  category: BoardCategory;
  defaultSize: { w: number; h: number };
  minSize: { w: number; h: number };
  /** Board is about one room (uses data.roomId; defaults to the selected room). */
  needsRoom?: boolean;
  /** Board is about one building (uses data.building). */
  needsBuilding?: boolean;
  /** Opening it again focuses the existing board (per room / building) instead of adding a new one. */
  reuse?: boolean;
  body: BoardBody;
}

export const BOARD_REGISTRY: Record<BoardKind, BoardRegistryEntry> = {
  attention: { kind: 'attention', label: 'Needs attention', description: "Can't-enter units, open flags, visits and checks still to do", icon: AlertTriangle, category: 'portfolio', defaultSize: { w: 360, h: 460 }, minSize: { w: 280, h: 220 }, reuse: true, body: AttentionBoard },
  building: { kind: 'building', label: 'Building', description: 'Every unit floor by floor, colored by status or occupancy', icon: Building2, category: 'portfolio', defaultSize: { w: 560, h: 460 }, minSize: { w: 320, h: 240 }, needsBuilding: true, reuse: true, body: BuildingBoard },
  floors: { kind: 'floors', label: 'Floor boards', description: 'Each floor unit by unit, done and not done', icon: Layers, category: 'portfolio', defaultSize: { w: 640, h: 520 }, minSize: { w: 360, h: 260 }, needsBuilding: true, reuse: true, body: FloorsBoard },
  room: { kind: 'room', label: 'Unit', description: 'Status, occupancy, inspection checklist and flags for one unit', icon: DoorOpen, category: 'unit', defaultSize: { w: 420, h: 560 }, minSize: { w: 320, h: 260 }, needsRoom: true, reuse: true, body: RoomBoard },
  floorplan: { kind: 'floorplan', label: 'Floor plan & 3D', description: 'The unit floor plan, 3D views and type sketch', icon: Box, category: 'unit', defaultSize: { w: 620, h: 620 }, minSize: { w: 360, h: 300 }, needsRoom: true, reuse: true, body: FloorPlanBoard },
  measurements: { kind: 'measurements', label: 'Measurements', description: 'Sizes of every space, with furniture fit', icon: Ruler, category: 'unit', defaultSize: { w: 460, h: 560 }, minSize: { w: 320, h: 260 }, needsRoom: true, reuse: true, body: MeasurementsBoard },
  furniture: { kind: 'furniture', label: 'Furniture', description: 'What should be in the unit, with sizes', icon: Sofa, category: 'unit', defaultSize: { w: 440, h: 520 }, minSize: { w: 300, h: 240 }, needsRoom: true, reuse: true, body: FurnitureBoard },
  tasks: { kind: 'tasks', label: 'Unit tasks', description: 'Shared tasks, notes and sources for one unit', icon: ListChecks, category: 'unit', defaultSize: { w: 560, h: 600 }, minSize: { w: 360, h: 300 }, needsRoom: true, reuse: true, body: TasksBoard },
  starrez: { kind: 'starrez', label: 'StarRez files', description: 'Picture file names, one per layout', icon: FileSpreadsheet, category: 'reference', defaultSize: { w: 560, h: 460 }, minSize: { w: 340, h: 240 }, reuse: true, body: StarRezBoard },
  onedrive: { kind: 'onedrive', label: 'OneDrive', description: 'Delivery folder and the unit folder path', icon: FolderSync, category: 'reference', defaultSize: { w: 420, h: 360 }, minSize: { w: 300, h: 200 }, needsRoom: true, reuse: true, body: OneDriveBoard },
  sources: { kind: 'sources', label: 'Source tables', description: 'Zoom Docs closing-inspection tables', icon: Link2, category: 'reference', defaultSize: { w: 320, h: 260 }, minSize: { w: 260, h: 180 }, reuse: true, body: SourcesBoard },
  backup: { kind: 'backup', label: 'Backup', description: 'Download or load the room records', icon: HardDriveDownload, category: 'reference', defaultSize: { w: 320, h: 240 }, minSize: { w: 260, h: 180 }, reuse: true, body: BackupBoard },
  note: { kind: 'note', label: 'Note', description: 'Free text with simple formatting', icon: NotebookPen, category: 'create', defaultSize: { w: 360, h: 300 }, minSize: { w: 220, h: 140 }, body: NoteBoard },
  checklist: { kind: 'checklist', label: 'Checklist', description: 'A to-do list you can drag items between', icon: CheckSquare, category: 'create', defaultSize: { w: 340, h: 380 }, minSize: { w: 240, h: 180 }, body: ChecklistBoard },
  photos: { kind: 'photos', label: 'Photos', description: 'Drop or paste photos, add captions', icon: ImageIcon, category: 'create', defaultSize: { w: 520, h: 440 }, minSize: { w: 280, h: 220 }, body: PhotosBoard },
  table: { kind: 'table', label: 'Table', description: 'A small spreadsheet; paste from Excel', icon: Table2, category: 'create', defaultSize: { w: 600, h: 360 }, minSize: { w: 300, h: 180 }, body: TableBoard },
  compare: { kind: 'compare', label: 'Compare units', description: 'Two or more units side by side', icon: Columns2, category: 'create', defaultSize: { w: 680, h: 460 }, minSize: { w: 400, h: 260 }, body: CompareBoard },
  sticky: { kind: 'sticky', label: 'Sticky', description: 'A short colored note', icon: StickyNote, category: 'create', defaultSize: { w: 220, h: 200 }, minSize: { w: 160, h: 120 }, body: StickyBoard },
  markup: { kind: 'markup', label: 'Markup', description: 'Draw and write on top of the canvas', icon: PenTool, category: 'create', defaultSize: { w: 520, h: 420 }, minSize: { w: 200, h: 160 }, body: MarkupBoard },
};

export const CATEGORY_LABEL: Record<BoardCategory, string> = {
  portfolio: 'Portfolio',
  unit: 'Unit',
  reference: 'Reference',
  create: 'Create',
};
