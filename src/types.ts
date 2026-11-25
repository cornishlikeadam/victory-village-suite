export type BuildingId = 'sand' | 'sail' | 'surf';

export type RoomStatus =
  | 'unvisited'
  | 'occupied_skip'
  | 'measured'
  | 'cloned_archetype'
  | 'rendered_uploaded';

export type UnitArchetypeCode =
  | 'SAND_1BR_STD'
  | 'SAND_1BR_STUDIO'
  | 'SAND_1BR_TIGHT'
  | 'SAND_2BR_STD'
  | 'SAND_2BR_SIDE_KITCHEN'
  | 'SAND_4BR_CORNER'
  | 'SAND_4BR_INLINE'
  | 'SAND_4BR_INLINE_ADA'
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
  code: string; // e.g., "COMMON", "C", "D", "E", "F", "BATH-1", "BATH-2"
  label: string; // e.g., "Living & Kitchen", "Bedroom C", "Bedroom D", "Bedroom E", "Bedroom F"
  lengthFt: number;
  lengthIn: number;
  widthFt: number;
  widthIn: number;
  closetWall?: ClosetWall;
  closetWidthIn?: number;
  closetDepthIn?: number;
  windowVariant?: WindowVariant;
  windowWidthIn?: number;
  windowHeightIn?: number;
  windowOffsetFromLeftIn?: number;
  doorWidthIn?: number;
  doorSwing?: DoorSwing;
  pillarBumpOutIn?: number; // >= 6 in triggers structural alert
  pillarDepthIn?: number;
  roomNotes?: string;
}

export interface RoomRecord {
  id: string; // e.g. "sand-1101"
  building: BuildingId;
  floor: number;
  roomNumber: string; // e.g. "1101" or "101"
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
  occupantNote: string;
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
  roomNumberingFormat: string;
  bedroomLettersRule: string;
  totalUnitsEstimate: number;
  totalBedsEstimate: number;
  bedType: string;
  kitchenType: string;
  floorStackRule: string;
  architectContractor: string;
  scadUrl: string;
  summary: string;
}
