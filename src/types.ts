export type BuildingId = 'sand' | 'sail' | 'surf';

export type RoomStatus =
  | 'unvisited'
  | 'occupied_skip'
  | 'measured'
  | 'cloned_archetype'
  | 'rendered_uploaded';

export type UnitArchetypeCode =
  | 'SAND_1BR_STD'
  | 'SAND_1BR_TIGHT'
  | 'SAND_2BR_STD'
  | 'SAND_4BR_CORNER'
  | 'SAND_4BR_INLINE'
  | 'SAIL_4P_SUITE'
  | 'SAIL_2P_SUITE'
  | 'SAIL_STUDIO'
  | 'SURF_4P_SUITE'
  | 'SURF_2P_SUITE'
  | 'SURF_STUDIO'
  | 'UNIQUE_1ST_FLOOR_ADA';

export type ClosetWall = 'left' | 'right' | 'back' | 'walk_in';
export type WindowVariant = 'single_std' | 'double_wide' | 'corner_dual';
export type BathFixtureType = 'shower_stall' | 'bathtub_combo' | 'ada_roll_in';
export type DoorSwing = 'in_left' | 'in_right' | 'out_left' | 'out_right';

export interface SubRoomDimension {
  id: string;
  label: string; // e.g., "Living & Kitchen", "Bedroom A", "Bedroom B", "Bathroom 1"
  lengthFt: number;
  lengthIn: number;
  widthFt: number;
  widthIn: number;
  closetWall?: ClosetWall;
  windowVariant?: WindowVariant;
  windowWidthIn?: number;
  windowOffsetFromLeftIn?: number;
  doorWidthIn?: number;
  doorSwing?: DoorSwing;
  pillarBumpOutIn?: number; // > 6 in triggers structural alert
}

export interface RoomRecord {
  id: string; // e.g. "sand-101"
  building: BuildingId;
  floor: number;
  roomNumber: string; // e.g. "101"
  stackSuffix: string; // e.g. "01"
  status: RoomStatus;
  archetype: UnitArchetypeCode;
  isFirstFloorUnique: boolean;
  isMirroredHorizontally: boolean;
  hasCouch: boolean;
  bathType: BathFixtureType;
  ceilingHeightFt: number;
  ceilingHeightIn: number;
  wallThicknessIn: number;
  polycamLongWallFt: number;
  polycamScanned: boolean;
  photosUploadedOneDrive: boolean;
  fireMapVerified: boolean;
  occupantNote: string; // e.g. "B-SHARP Winter Stay - Skip until Dec 28"
  subRooms: SubRoomDimension[];
  updatedAt: string;
}

export interface FurnitureSpec {
  id: string;
  buildingScope: 'sand' | 'sail_surf' | 'all';
  category: 'Bedroom' | 'Living Room' | 'Kitchen / Wet Bar' | 'Bathroom';
  name: string;
  widthIn: number;
  depthIn: number;
  heightIn: number;
  finishMaterial: string;
  colorHex: string;
  notes: string;
  includeInRender: boolean;
}

export interface BuildingMetadata {
  id: BuildingId;
  name: string;
  address: string;
  style: string;
  floors: number;
  totalUnitsEstimate: number;
  totalBedsEstimate: number;
  bedType: string;
  kitchenType: string;
  floorStackRule: string;
  architectContractor: string;
  scadUrl: string;
  summary: string;
}
