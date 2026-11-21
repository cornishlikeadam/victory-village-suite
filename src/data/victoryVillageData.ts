import { BuildingMetadata, FurnitureSpec, RoomRecord, SubRoomDimension, UnitArchetypeCode } from '../types';

export const BUILDINGS: Record<'sand' | 'sail' | 'surf', BuildingMetadata> = {
  sand: {
    id: 'sand',
    name: 'Sand at Victory Village',
    address: '1 W. Victory Drive, Savannah, GA',
    style: 'Apartment-Style (1BR, 2BR, 4BR Private Bedrooms)',
    floors: 4,
    totalUnitsEstimate: 64, // ~16 apartments per floor across 4 floors (~180-220 bedroom spaces)
    totalBedsEstimate: 196,
    bedType: 'Full / Double Bed (54" × 75") — Bare Blue Mattress',
    kitchenType: 'Full Kitchen (Fridge, Stove/Oven, Microwave, Dishwasher, Granite Counter, Bar Stools)',
    floorStackRule: 'Floor 1 has unique footprint & tight 1BR/ADA variations; Floors 2–4 stack vertically (02 (2-4) or X02).',
    architectContractor: 'Clayco (Design-Builder) / LJC (Architect)',
    scadUrl: 'https://www.scad.edu/life/buildings-and-facilities/sand-victory-village',
    summary:
      'Sand is the only full apartment-style hall in Victory Village. Each student gets a private bedroom with a double bed and built-in dresser. Critical attention points from supervisor briefing: some 1-bedroom apartments are tighter and omit the living room couch altogether, and bedroom closet orientations flip between Left, Right, and Back walls across adjacent rooms.',
  },
  sail: {
    id: 'sail',
    name: 'Sail at Victory Village',
    address: '201 W. Victory Drive, Savannah, GA',
    style: 'Suite-Style (4-Person Suites, 2-Person Suites, Single Studios)',
    floors: 4,
    totalUnitsEstimate: 72, // ~18 suites per floor
    totalBedsEstimate: 220,
    bedType: 'Twin XL Bed (36" × 80") — Bare Blue Mattress',
    kitchenType: 'Suite Living Area (No full stove; Single Studios include wet-bar cabinet with sink)',
    floorStackRule: 'Floor 1 includes lobby/lounge offsets; Floors 2–4 stack identically and share templates with Surf.',
    architectContractor: 'Clayco (Design-Builder) / LJC (Architect)',
    scadUrl: 'https://www.scad.edu/life/buildings-and-facilities/sail-victory-village',
    summary:
      'Sail is a multi-story suite-style residence hall. 4-person suites pair two double-occupancy bedrooms around a central living room with soft seating and a wall-mounted TV shelf, plus two bathrooms. Single studios house one student with a couch, sink cabinet, and private bathroom.',
  },
  surf: {
    id: 'surf',
    name: 'Surf at Victory Village',
    address: '301 W. Victory Drive, Savannah, GA',
    style: 'Suite-Style (4-Person Suites, 2-Person Suites, Single Studios)',
    floors: 5,
    totalUnitsEstimate: 90, // ~18 suites per floor across 5 floors (~440 beds capacity)
    totalBedsEstimate: 440,
    bedType: 'Twin XL Bed (36" × 80") — Bare Blue Mattress',
    kitchenType: 'Suite Living Area (Shared living room; Single Studios include wet-bar sink cabinet)',
    floorStackRule: 'Shares 95% of furniture & suite archetypes with Sail. Floor 5 has a historic-district zoning setback.',
    architectContractor: 'Clayco (Design-Builder) / LJC (Architect)',
    scadUrl: 'https://www.scad.edu/life/buildings-and-facilities/surf-victory-village',
    summary:
      'Surf is the largest hall in Victory Village (~440 residents) and wraps the residential block alongside Sail. Because Surf and Sail share identical finishes, furniture manufacturers, and suite geometry, every 3D asset built for Sail plugs directly into Surf.',
  },
};

export const ARCHETYPE_CATALOG: Record<
  UnitArchetypeCode,
  {
    code: UnitArchetypeCode;
    building: 'sand' | 'sail' | 'surf' | 'all';
    title: string;
    occupancyBeds: number;
    bathrooms: number;
    hasCouchDefault: boolean;
    plainEnglishRule: string;
    defaultSubRooms: SubRoomDimension[];
  }
> = {
  SAND_1BR_STD: {
    code: 'SAND_1BR_STD',
    building: 'sand',
    title: 'Sand 1-Bedroom Standard Apartment (With Couch)',
    occupancyBeds: 1,
    bathrooms: 1,
    hasCouchDefault: true,
    plainEnglishRule: 'Full living room + kitchen with sofa, 1 private bedroom (Double bed), 1 full bathroom.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Living Room & Kitchen',
        lengthFt: 16,
        lengthIn: 6,
        widthFt: 12,
        widthIn: 0,
        windowVariant: 'single_std',
        windowWidthIn: 48,
        windowOffsetFromLeftIn: 36,
        doorWidthIn: 36,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bed-a',
        label: 'Bedroom A (Private)',
        lengthFt: 11,
        lengthIn: 6,
        widthFt: 10,
        widthIn: 4,
        closetWall: 'right',
        windowVariant: 'single_std',
        windowWidthIn: 42,
        windowOffsetFromLeftIn: 28,
        doorWidthIn: 32,
        doorSwing: 'in_left',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bath-1',
        label: 'Bathroom 1',
        lengthFt: 8,
        lengthIn: 0,
        widthFt: 5,
        widthIn: 6,
        doorWidthIn: 30,
        doorSwing: 'in_right',
      },
    ],
  },
  SAND_1BR_TIGHT: {
    code: 'SAND_1BR_TIGHT',
    building: 'sand',
    title: 'Sand 1-Bedroom Compact Apartment (NO Couch Alert)',
    occupancyBeds: 1,
    bathrooms: 1,
    hasCouchDefault: false,
    plainEnglishRule:
      'Flagged in meeting! Tighter kitchen/entry footprint with NO living room couch — only bed, desk, dresser, and kitchen.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Compact Kitchen / Entry (No Couch)',
        lengthFt: 10,
        lengthIn: 6,
        widthFt: 9,
        widthIn: 0,
        doorWidthIn: 36,
        doorSwing: 'in_left',
        pillarBumpOutIn: 14,
      },
      {
        id: 'bed-a',
        label: 'Bedroom A (Private)',
        lengthFt: 11,
        lengthIn: 0,
        widthFt: 10,
        widthIn: 0,
        closetWall: 'left',
        windowVariant: 'single_std',
        windowWidthIn: 38,
        windowOffsetFromLeftIn: 24,
        doorWidthIn: 32,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bath-1',
        label: 'Bathroom 1',
        lengthFt: 7,
        lengthIn: 6,
        widthFt: 5,
        widthIn: 4,
        doorWidthIn: 30,
        doorSwing: 'in_left',
      },
    ],
  },
  SAND_2BR_STD: {
    code: 'SAND_2BR_STD',
    building: 'sand',
    title: 'Sand 2-Bedroom / 1-Bath Apartment',
    occupancyBeds: 2,
    bathrooms: 1,
    hasCouchDefault: true,
    plainEnglishRule: 'Full kitchen + living room in center, 2 private bedrooms (Bed A & Bed B), 1 shared bathroom.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Living Room & Full Kitchen',
        lengthFt: 18,
        lengthIn: 0,
        widthFt: 12,
        widthIn: 6,
        windowVariant: 'double_wide',
        windowWidthIn: 72,
        windowOffsetFromLeftIn: 40,
        doorWidthIn: 36,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bed-a',
        label: 'Bedroom A',
        lengthFt: 11,
        lengthIn: 8,
        widthFt: 10,
        widthIn: 6,
        closetWall: 'left',
        windowVariant: 'single_std',
        windowWidthIn: 42,
        windowOffsetFromLeftIn: 30,
        doorWidthIn: 32,
        doorSwing: 'in_left',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bed-b',
        label: 'Bedroom B',
        lengthFt: 11,
        lengthIn: 8,
        widthFt: 10,
        widthIn: 6,
        closetWall: 'right',
        windowVariant: 'single_std',
        windowWidthIn: 42,
        windowOffsetFromLeftIn: 30,
        doorWidthIn: 32,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bath-1',
        label: 'Shared Bathroom',
        lengthFt: 8,
        lengthIn: 6,
        widthFt: 5,
        widthIn: 6,
        doorWidthIn: 30,
        doorSwing: 'in_right',
      },
    ],
  },
  SAND_4BR_CORNER: {
    code: 'SAND_4BR_CORNER',
    building: 'sand',
    title: 'Sand 4-Bedroom / 2-Bath Split-Wing Apartment',
    occupancyBeds: 4,
    bathrooms: 2,
    hasCouchDefault: true,
    plainEnglishRule: '2 bedrooms + 1 bath on Left Wing, central Full Kitchen & Living Room, 2 bedrooms + 1 bath on Right Wing.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Central Living & Kitchen',
        lengthFt: 20,
        lengthIn: 4,
        widthFt: 14,
        widthIn: 0,
        windowVariant: 'double_wide',
        windowWidthIn: 76,
        windowOffsetFromLeftIn: 48,
        doorWidthIn: 36,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bed-a',
        label: 'Bedroom A (Corner Large)',
        lengthFt: 12,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 0,
        closetWall: 'left',
        windowVariant: 'corner_dual',
        windowWidthIn: 64,
        windowOffsetFromLeftIn: 24,
        doorWidthIn: 32,
        doorSwing: 'in_left',
        pillarBumpOutIn: 8,
      },
      {
        id: 'bed-b',
        label: 'Bedroom B (Inner Left)',
        lengthFt: 11,
        lengthIn: 4,
        widthFt: 10,
        widthIn: 2,
        closetWall: 'right',
        windowVariant: 'single_std',
        windowWidthIn: 42,
        windowOffsetFromLeftIn: 30,
        doorWidthIn: 32,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bed-c',
        label: 'Bedroom C (Inner Right)',
        lengthFt: 11,
        lengthIn: 4,
        widthFt: 10,
        widthIn: 2,
        closetWall: 'back',
        windowVariant: 'single_std',
        windowWidthIn: 42,
        windowOffsetFromLeftIn: 30,
        doorWidthIn: 32,
        doorSwing: 'in_left',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bed-d',
        label: 'Bedroom D (Outer Right)',
        lengthFt: 11,
        lengthIn: 10,
        widthFt: 10,
        widthIn: 6,
        closetWall: 'right',
        windowVariant: 'single_std',
        windowWidthIn: 42,
        windowOffsetFromLeftIn: 30,
        doorWidthIn: 32,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bath-1',
        label: 'Bathroom 1 (Left Wing)',
        lengthFt: 8,
        lengthIn: 6,
        widthFt: 5,
        widthIn: 6,
        doorWidthIn: 30,
        doorSwing: 'in_left',
      },
      {
        id: 'bath-2',
        label: 'Bathroom 2 (Right Wing)',
        lengthFt: 8,
        lengthIn: 6,
        widthFt: 5,
        widthIn: 6,
        doorWidthIn: 30,
        doorSwing: 'in_right',
      },
    ],
  },
  SAND_4BR_INLINE: {
    code: 'SAND_4BR_INLINE',
    building: 'sand',
    title: 'Sand 4-Bedroom / 2-Bath Inline Row Apartment',
    occupancyBeds: 4,
    bathrooms: 2,
    hasCouchDefault: true,
    plainEnglishRule: 'All 4 private bedrooms lined along the window facade, with Kitchen/Living & 2 Bathrooms along the corridor core.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Living Room & Kitchen',
        lengthFt: 19,
        lengthIn: 0,
        widthFt: 13,
        widthIn: 6,
        windowVariant: 'single_std',
        windowWidthIn: 48,
        windowOffsetFromLeftIn: 36,
        doorWidthIn: 36,
        doorSwing: 'in_left',
      },
      {
        id: 'bed-a',
        label: 'Bedroom A',
        lengthFt: 11,
        lengthIn: 2,
        widthFt: 10,
        widthIn: 0,
        closetWall: 'left',
        windowVariant: 'single_std',
        windowWidthIn: 42,
      },
      {
        id: 'bed-b',
        label: 'Bedroom B',
        lengthFt: 11,
        lengthIn: 2,
        widthFt: 10,
        widthIn: 0,
        closetWall: 'right',
        windowVariant: 'single_std',
        windowWidthIn: 42,
      },
      {
        id: 'bed-c',
        label: 'Bedroom C',
        lengthFt: 11,
        lengthIn: 2,
        widthFt: 10,
        widthIn: 0,
        closetWall: 'left',
        windowVariant: 'single_std',
        windowWidthIn: 42,
      },
      {
        id: 'bed-d',
        label: 'Bedroom D',
        lengthFt: 11,
        lengthIn: 2,
        widthFt: 10,
        widthIn: 0,
        closetWall: 'right',
        windowVariant: 'single_std',
        windowWidthIn: 42,
      },
    ],
  },
  SAIL_4P_SUITE: {
    code: 'SAIL_4P_SUITE',
    building: 'sail',
    title: 'Sail 4-Person Double-Bedroom Suite (2 Bed / 2 Bath)',
    occupancyBeds: 4,
    bathrooms: 2,
    hasCouchDefault: true,
    plainEnglishRule: '2 double-occupancy bedrooms (2 Twin XL beds each) + shared central living room + 2 full bathrooms.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Suite Shared Living Room',
        lengthFt: 15,
        lengthIn: 0,
        widthFt: 12,
        widthIn: 0,
        windowVariant: 'single_std',
        windowWidthIn: 48,
        doorWidthIn: 36,
        doorSwing: 'in_right',
      },
      {
        id: 'bed-a',
        label: 'Double Bedroom A (2 Twin XL Beds)',
        lengthFt: 15,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 6,
        closetWall: 'back',
        windowVariant: 'double_wide',
        windowWidthIn: 64,
        doorWidthIn: 34,
        doorSwing: 'in_left',
      },
      {
        id: 'bed-b',
        label: 'Double Bedroom B (2 Twin XL Beds)',
        lengthFt: 15,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 6,
        closetWall: 'back',
        windowVariant: 'double_wide',
        windowWidthIn: 64,
        doorWidthIn: 34,
        doorSwing: 'in_right',
      },
      {
        id: 'bath-1',
        label: 'Suite Bathroom A',
        lengthFt: 8,
        lengthIn: 0,
        widthFt: 5,
        widthIn: 4,
      },
      {
        id: 'bath-2',
        label: 'Suite Bathroom B',
        lengthFt: 8,
        lengthIn: 0,
        widthFt: 5,
        widthIn: 4,
      },
    ],
  },
  SAIL_2P_SUITE: {
    code: 'SAIL_2P_SUITE',
    building: 'sail',
    title: 'Sail 2-Person Suite (1 Double Bedroom + Living + 1 Bath)',
    occupancyBeds: 2,
    bathrooms: 1,
    hasCouchDefault: true,
    plainEnglishRule: '1 double-occupancy bedroom (2 Twin XL beds) sharing a living room and 1 bathroom.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Suite Living Area',
        lengthFt: 13,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 0,
      },
      {
        id: 'bed-a',
        label: 'Double Bedroom (2 Twin XL Beds)',
        lengthFt: 15,
        lengthIn: 4,
        widthFt: 11,
        widthIn: 6,
        closetWall: 'right',
        windowVariant: 'single_std',
        windowWidthIn: 48,
      },
      {
        id: 'bath-1',
        label: 'Suite Bathroom',
        lengthFt: 8,
        lengthIn: 0,
        widthFt: 5,
        widthIn: 4,
      },
    ],
  },
  SAIL_STUDIO: {
    code: 'SAIL_STUDIO',
    building: 'sail',
    title: 'Sail Single Studio (1 Person Private Studio + Sink Cabinet)',
    occupancyBeds: 1,
    bathrooms: 1,
    hasCouchDefault: true,
    plainEnglishRule: 'Single student studio with integrated living area, couch, wet-bar cabinet with sink, and private bathroom.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Integrated Studio Bedroom & Wet-Bar Living',
        lengthFt: 17,
        lengthIn: 6,
        widthFt: 12,
        widthIn: 4,
        closetWall: 'left',
        windowVariant: 'single_std',
        windowWidthIn: 48,
      },
      {
        id: 'bath-1',
        label: 'Private Bathroom',
        lengthFt: 7,
        lengthIn: 8,
        widthFt: 5,
        widthIn: 4,
      },
    ],
  },
  SURF_4P_SUITE: {
    code: 'SURF_4P_SUITE',
    building: 'surf',
    title: 'Surf 4-Person Double-Bedroom Suite (Matches Sail 4P)',
    occupancyBeds: 4,
    bathrooms: 2,
    hasCouchDefault: true,
    plainEnglishRule: 'Identical furniture & layout ratio to Sail 4-Person Suite. Verify mirror orientation per room.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Suite Shared Living Room',
        lengthFt: 15,
        lengthIn: 0,
        widthFt: 12,
        widthIn: 0,
      },
      {
        id: 'bed-a',
        label: 'Double Bedroom A (2 Twin XL Beds)',
        lengthFt: 15,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 6,
        closetWall: 'back',
      },
      {
        id: 'bed-b',
        label: 'Double Bedroom B (2 Twin XL Beds)',
        lengthFt: 15,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 6,
        closetWall: 'back',
      },
    ],
  },
  SURF_2P_SUITE: {
    code: 'SURF_2P_SUITE',
    building: 'surf',
    title: 'Surf 2-Person Suite (Matches Sail 2P)',
    occupancyBeds: 2,
    bathrooms: 1,
    hasCouchDefault: true,
    plainEnglishRule: '1 double-occupancy bedroom (2 Twin XL beds) + living area + 1 bathroom.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Suite Living Area',
        lengthFt: 13,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 0,
      },
      {
        id: 'bed-a',
        label: 'Double Bedroom (2 Twin XL Beds)',
        lengthFt: 15,
        lengthIn: 4,
        widthFt: 11,
        widthIn: 6,
      },
    ],
  },
  SURF_STUDIO: {
    code: 'SURF_STUDIO',
    building: 'surf',
    title: 'Surf Single Studio (With Sink Cabinet & Couch)',
    occupancyBeds: 1,
    bathrooms: 1,
    hasCouchDefault: true,
    plainEnglishRule: 'Single studio with couch, sink cabinet, bed, desk, wardrobe, and private bath.',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Integrated Studio Space',
        lengthFt: 17,
        lengthIn: 6,
        widthFt: 12,
        widthIn: 4,
      },
    ],
  },
  UNIQUE_1ST_FLOOR_ADA: {
    code: 'UNIQUE_1ST_FLOOR_ADA',
    building: 'all',
    title: '1st Floor Unique / ADA / Structural Shaft Variant',
    occupancyBeds: 2,
    bathrooms: 1,
    hasCouchDefault: true,
    plainEnglishRule:
      'Ground-floor special footprint (curved wall, structural column >12", roll-in ADA shower, or non-stacking geometry). Must be rendered individually!',
    defaultSubRooms: [
      {
        id: 'living',
        label: 'Ground-Floor Living Area (Custom Geometry)',
        lengthFt: 17,
        lengthIn: 2,
        widthFt: 13,
        widthIn: 8,
        pillarBumpOutIn: 18,
      },
      {
        id: 'bed-a',
        label: 'Ground-Floor Bedroom A (ADA Clearance)',
        lengthFt: 13,
        lengthIn: 4,
        widthFt: 12,
        widthIn: 0,
        closetWall: 'left',
      },
      {
        id: 'bath-1',
        label: 'ADA Roll-In Bathroom',
        lengthFt: 9,
        lengthIn: 6,
        widthFt: 7,
        widthIn: 6,
      },
    ],
  },
};

export const MASTER_FURNITURE_CATALOG: FurnitureSpec[] = [
  {
    id: 'furn-sand-bed',
    buildingScope: 'sand',
    category: 'Bedroom',
    name: 'Sand Full/Double Bed Frame + Bare Blue Mattress',
    widthIn: 54,
    depthIn: 75,
    heightIn: 24,
    finishMaterial: 'Natural Oak Wood Frame + Navy Blue Vinyl/Fabric Mattress',
    colorHex: '#1e3a5f',
    notes: 'CRITICAL: Render bare blue mattress ONLY. No pillows, no sheets, no blankets.',
    includeInRender: true,
  },
  {
    id: 'furn-sailsurf-bed',
    buildingScope: 'sail_surf',
    category: 'Bedroom',
    name: 'Sail & Surf Twin XL Bed Frame + Bare Blue Mattress',
    widthIn: 36,
    depthIn: 80,
    heightIn: 24,
    finishMaterial: 'Natural Oak Wood Frame + Navy Blue Mattress',
    colorHex: '#1e3a5f',
    notes: 'Two per double bedroom in Sail/Surf suites. Bare blue mattress only!',
    includeInRender: true,
  },
  {
    id: 'furn-desk',
    buildingScope: 'all',
    category: 'Bedroom',
    name: 'SCAD Standard Study Desk',
    widthIn: 48,
    depthIn: 24,
    heightIn: 30,
    finishMaterial: 'Warm Blonde Wood / Laminate Top',
    colorHex: '#c89d66',
    notes: 'Do NOT place laptops, monitors, or lamps on top.',
    includeInRender: true,
  },
  {
    id: 'furn-chair',
    buildingScope: 'all',
    category: 'Bedroom',
    name: 'Task / Desk Chair',
    widthIn: 24,
    depthIn: 24,
    heightIn: 34,
    finishMaterial: 'Navy/Charcoal Upholstered Seat',
    colorHex: '#2c3545',
    notes: 'Tuck centered under each desk.',
    includeInRender: true,
  },
  {
    id: 'furn-dresser-sand',
    buildingScope: 'sand',
    category: 'Bedroom',
    name: 'Sand Built-In Dresser / Closet Storage Unit',
    widthIn: 36,
    depthIn: 24,
    heightIn: 42,
    finishMaterial: 'Matching Blonde Oak Laminate',
    colorHex: '#c89d66',
    notes: 'Check whether placed inside closet nook or along bedroom wall.',
    includeInRender: true,
  },
  {
    id: 'furn-wardrobe-sail',
    buildingScope: 'sail_surf',
    category: 'Bedroom',
    name: 'Sail/Surf Freestanding Wardrobe with Drawers',
    widthIn: 36,
    depthIn: 24,
    heightIn: 72,
    finishMaterial: 'Blonde Wood Veneer',
    colorHex: '#c89d66',
    notes: 'Two wardrobes per double-occupancy bedroom.',
    includeInRender: true,
  },
  {
    id: 'furn-sofa',
    buildingScope: 'all',
    category: 'Living Room',
    name: 'Living Room 3-Seat Couch / Sofa',
    widthIn: 78,
    depthIn: 35,
    heightIn: 33,
    finishMaterial: 'Warm Taupe / Grey Heavy Duty Fabric',
    colorHex: '#8c8275',
    notes: 'Omit in Sand 1BR Compact units that lack a couch!',
    includeInRender: true,
  },
  {
    id: 'furn-coffee-table',
    buildingScope: 'all',
    category: 'Living Room',
    name: 'Living Room Coffee Table & End Table',
    widthIn: 36,
    depthIn: 24,
    heightIn: 18,
    finishMaterial: 'Blonde Wood Top',
    colorHex: '#c89d66',
    notes: 'Check if rectangular or round per building.',
    includeInRender: true,
  },
  {
    id: 'furn-media-stand',
    buildingScope: 'all',
    category: 'Living Room',
    name: 'Media Stand / Wall-Mounted TV Shelf',
    widthIn: 48,
    depthIn: 18,
    heightIn: 24,
    finishMaterial: 'Blonde Wood',
    colorHex: '#c89d66',
    notes: 'CRITICAL: Render the stand/shelf ONLY. Do NOT put a flat-screen TV on it!',
    includeInRender: true,
  },
  {
    id: 'furn-dining-sand',
    buildingScope: 'sand',
    category: 'Kitchen / Wet Bar',
    name: 'Sand Dining Table & Granite Counter Bar Stools',
    widthIn: 42,
    depthIn: 42,
    heightIn: 30,
    finishMaterial: 'Speckled Grey/Tan Granite Counter + Wood Dining Table',
    colorHex: '#73706a',
    notes: 'Includes full-size stainless/white fridge, stove/oven, sink, and dishwasher footprint.',
    includeInRender: true,
  },
  {
    id: 'furn-wetbar-studio',
    buildingScope: 'sail_surf',
    category: 'Kitchen / Wet Bar',
    name: 'Sail/Surf Studio Cabinet with Sink',
    widthIn: 48,
    depthIn: 24,
    heightIn: 36,
    finishMaterial: 'Stone Countertop + Wood Base Cabinet + Stainless Sink',
    colorHex: '#94908a',
    notes: 'Found in Single Studios in Sail and Surf.',
    includeInRender: true,
  },
];

// Generate realistic pre-populated Victory Village rooms across Sand, Sail, and Surf
export function generateInitialRooms(): RoomRecord[] {
  const rooms: RoomRecord[] = [];

  // 1. SAND (Floors 1 to 4, Rooms X01 to X16)
  for (let floor = 1; floor <= 4; floor++) {
    for (let unit = 1; unit <= 16; unit++) {
      const suffix = unit.toString().padStart(2, '0');
      const roomNumber = `${floor}${suffix}`;
      let archetype: UnitArchetypeCode = 'SAND_4BR_CORNER';
      let hasCouch = true;
      let isFirstFloorUnique = false;

      if (unit === 1 || unit === 16) {
        archetype = 'SAND_4BR_CORNER';
      } else if (unit === 2 || unit === 5) {
        archetype = floor === 1 && unit === 2 ? 'SAND_1BR_TIGHT' : 'SAND_1BR_STD';
        hasCouch = archetype !== 'SAND_1BR_TIGHT';
        if (floor === 1 && unit === 2) isFirstFloorUnique = true;
      } else if (unit === 3 || unit === 4 || unit === 11 || unit === 12) {
        archetype = 'SAND_2BR_STD';
      } else if (floor === 1 && (unit === 6 || unit === 9)) {
        archetype = 'UNIQUE_1ST_FLOOR_ADA';
        isFirstFloorUnique = true;
      } else if (unit >= 7 && unit <= 10) {
        archetype = 'SAND_4BR_INLINE';
      } else {
        archetype = 'SAND_4BR_CORNER';
      }

      // Realistic initial statuses for Sand Floor 1 so KJ can see immediate progress & B-SHARP flags
      let status: RoomRecord['status'] = 'unvisited';
      let occupantNote = '';
      if (floor === 1 && unit === 1) {
        status = 'measured';
        occupantNote = 'First room measured on Saturday shift!';
      } else if (floor === 1 && (unit === 3 || unit === 7 || unit === 11)) {
        status = 'occupied_skip';
        occupantNote = 'B-SHARP / Winter Athlete occupied — skip for now, check upper floor X' + suffix;
      } else if (floor > 1 && unit === 1) {
        status = 'cloned_archetype';
        occupantNote = 'Stacked above 101 — verify vertical match';
      }

      const template = ARCHETYPE_CATALOG[archetype];
      rooms.push({
        id: `sand-${roomNumber}`,
        building: 'sand',
        floor,
        roomNumber,
        stackSuffix: suffix,
        status,
        archetype,
        isFirstFloorUnique,
        isMirroredHorizontally: unit % 2 === 0,
        hasCouch,
        bathType: archetype === 'UNIQUE_1ST_FLOOR_ADA' ? 'ada_roll_in' : 'shower_stall',
        ceilingHeightFt: floor === 1 ? 9 : 8,
        ceilingHeightIn: 6,
        wallThicknessIn: 5,
        polycamLongWallFt: template.defaultSubRooms[0].lengthFt + template.defaultSubRooms[0].lengthIn / 12,
        polycamScanned: status === 'measured',
        photosUploadedOneDrive: status === 'measured',
        fireMapVerified: floor === 1 && unit === 1,
        occupantNote,
        subRooms: JSON.parse(JSON.stringify(template.defaultSubRooms)),
        updatedAt: new Date().toISOString(),
      });
    }
  }

  // 2. SAIL (Floors 1 to 4, Rooms X01 to X18)
  for (let floor = 1; floor <= 4; floor++) {
    for (let unit = 1; unit <= 18; unit++) {
      const suffix = unit.toString().padStart(2, '0');
      const roomNumber = `${floor}${suffix}`;
      let archetype: UnitArchetypeCode = 'SAIL_4P_SUITE';
      let isFirstFloorUnique = false;

      if (unit === 2 || unit === 15) {
        archetype = 'SAIL_STUDIO';
      } else if (unit === 4 || unit === 9 || unit === 14) {
        archetype = 'SAIL_2P_SUITE';
      } else if (floor === 1 && unit === 6) {
        archetype = 'UNIQUE_1ST_FLOOR_ADA';
        isFirstFloorUnique = true;
      }

      const template = ARCHETYPE_CATALOG[archetype];
      rooms.push({
        id: `sail-${roomNumber}`,
        building: 'sail',
        floor,
        roomNumber,
        stackSuffix: suffix,
        status: 'unvisited',
        archetype,
        isFirstFloorUnique,
        isMirroredHorizontally: unit % 2 === 0,
        hasCouch: true,
        bathType: archetype === 'UNIQUE_1ST_FLOOR_ADA' ? 'ada_roll_in' : 'shower_stall',
        ceilingHeightFt: 8,
        ceilingHeightIn: 8,
        wallThicknessIn: 5,
        polycamLongWallFt: template.defaultSubRooms[0].lengthFt + template.defaultSubRooms[0].lengthIn / 12,
        polycamScanned: false,
        photosUploadedOneDrive: false,
        fireMapVerified: false,
        occupantNote: '',
        subRooms: JSON.parse(JSON.stringify(template.defaultSubRooms)),
        updatedAt: new Date().toISOString(),
      });
    }
  }

  // 3. SURF (Floors 1 to 5, Rooms X01 to X18)
  for (let floor = 1; floor <= 5; floor++) {
    for (let unit = 1; unit <= 18; unit++) {
      const suffix = unit.toString().padStart(2, '0');
      const roomNumber = `${floor}${suffix}`;
      let archetype: UnitArchetypeCode = 'SURF_4P_SUITE';
      let isFirstFloorUnique = false;

      if (unit === 2 || unit === 15 || (floor === 5 && unit >= 16)) {
        archetype = 'SURF_STUDIO';
      } else if (unit === 4 || unit === 9 || unit === 14) {
        archetype = 'SURF_2P_SUITE';
      } else if (floor === 1 && unit === 6) {
        archetype = 'UNIQUE_1ST_FLOOR_ADA';
        isFirstFloorUnique = true;
      }

      const template = ARCHETYPE_CATALOG[archetype];
      rooms.push({
        id: `surf-${roomNumber}`,
        building: 'surf',
        floor,
        roomNumber,
        stackSuffix: suffix,
        status: 'unvisited',
        archetype,
        isFirstFloorUnique,
        isMirroredHorizontally: unit % 2 === 0,
        hasCouch: true,
        bathType: archetype === 'UNIQUE_1ST_FLOOR_ADA' ? 'ada_roll_in' : 'shower_stall',
        ceilingHeightFt: 8,
        ceilingHeightIn: 8,
        wallThicknessIn: 5,
        polycamLongWallFt: template.defaultSubRooms[0].lengthFt + template.defaultSubRooms[0].lengthIn / 12,
        polycamScanned: false,
        photosUploadedOneDrive: false,
        fireMapVerified: false,
        occupantNote: '',
        subRooms: JSON.parse(JSON.stringify(template.defaultSubRooms)),
        updatedAt: new Date().toISOString(),
      });
    }
  }

  return rooms;
}
