import { BuildingMetadata, FurnitureSpec, RoomRecord, SubRoomDimension, UnitArchetypeCode } from '../types';

export const BUILDINGS: Record<'sand' | 'sail' | 'surf', BuildingMetadata> = {
  sand: {
    id: 'sand',
    name: 'Sand at Victory Village',
    address: '1 W. Victory Drive, Savannah, GA',
    style: 'Apartment-Style (1BR, 2BR, 4BR Private Bedrooms)',
    floors: 4,
    roomNumberingFormat: '1101–1116 (Fl 1), 1201–1216 (Fl 2), 1301–1316 (Fl 3), 1401–1416 (Fl 4)',
    bedroomLettersRule: '1-Bedroom = Room C | 2-Bedroom = Rooms C, D | 4-Bedroom = Rooms C, D, E, F',
    totalUnitsEstimate: 64,
    totalBedsEstimate: 196,
    bedType: 'Full / Double Bed (54.5" W × 80" L × 46.5" Headboard H; 22" Underbed)',
    kitchenType: 'Full Kitchen (30" Stove, 27"×28.5"×62" Fridge, 27.5" Granite Counter, 48.5"×30" Dining Table)',
    floorStackRule: 'Floor 1 (1101–1116) has unique ground-floor variations; Floors 2–4 (1201–1416) stack vertically.',
    architectContractor: 'Clayco (Design-Builder) / LJC (Architect)',
    scadUrl: 'https://www.scad.edu/life/buildings-and-facilities/sand-victory-village',
    summary:
      'Sand is the apartment-style hall in Victory Village (Building 1000 series: 1101–1416). Bedrooms inside each apartment are lettered starting at C: 1-bedroom units have Room C; 2-bedroom units have Rooms C & D; 4-bedroom units have Rooms C, D, E & F. Verified in Unit 1101: White furniture finish, gray LVP wood flooring, charcoal fabric sofa (75"×32.5"), and red perforated chairs.',
  },
  sail: {
    id: 'sail',
    name: 'Sail at Victory Village',
    address: '201 W. Victory Drive, Savannah, GA',
    style: 'Suite-Style (4-Person Suites, 2-Person Suites, Single Studios)',
    floors: 4,
    roomNumberingFormat: '2101–2118 (Fl 1), 2201–2218 (Fl 2), 2301–2318 (Fl 3), 2401–2418 (Fl 4)',
    bedroomLettersRule: 'Suites use Bedroom A & Bedroom B (or C/D per door plate); Single Studios are integrated',
    totalUnitsEstimate: 72,
    totalBedsEstimate: 220,
    bedType: 'Twin XL Bed (36" × 80") — Bare Blue Mattress',
    kitchenType: 'Suite Living Area (No full stove; Single Studios include wet-bar cabinet with sink)',
    floorStackRule: 'Floor 1 (2101–2118) includes lobby/lounge offsets; Floors 2–4 (2201–2418) stack identically.',
    architectContractor: 'Clayco (Design-Builder) / LJC (Architect)',
    scadUrl: 'https://www.scad.edu/life/buildings-and-facilities/sail-victory-village',
    summary:
      'Sail is a multi-story suite-style residence hall (2000 series). 4-person suites pair two double-occupancy bedrooms around a central living room with soft seating and a wall-mounted TV shelf, plus two bathrooms. Single studios house one student with a couch, sink cabinet, and private bathroom.',
  },
  surf: {
    id: 'surf',
    name: 'Surf at Victory Village',
    address: '301 W. Victory Drive, Savannah, GA',
    style: 'Suite-Style (4-Person Suites, 2-Person Suites, Single Studios)',
    floors: 5,
    roomNumberingFormat: '3101–3118 (Fl 1) through 3501–3518 (Fl 5)',
    bedroomLettersRule: 'Matches Sail Suite bedroom tabs (Double Bedrooms + Living + Baths)',
    totalUnitsEstimate: 90,
    totalBedsEstimate: 440,
    bedType: 'Twin XL Bed (36" × 80") — Bare Blue Mattress',
    kitchenType: 'Suite Living Area (Shared living room; Single Studios include wet-bar sink cabinet)',
    floorStackRule: 'Shares 95% of furniture & suite archetypes with Sail. Floor 5 has a historic-district zoning setback.',
    architectContractor: 'Clayco (Design-Builder) / LJC (Architect)',
    scadUrl: 'https://www.scad.edu/life/buildings-and-facilities/surf-victory-village',
    summary:
      'Surf is the largest hall in Victory Village (~440 residents, 3000 series) and wraps the residential block alongside Sail. Because Surf and Sail share identical finishes, furniture manufacturers, and suite geometry, every 3D asset built for Sail plugs directly into Surf.',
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
  SAND_4BR_CORNER: {
    code: 'SAND_4BR_CORNER',
    building: 'sand',
    title: 'Sand 4-Bedroom / 2-Bath Apartment (Rooms C, D, E, F — Verified 1101)',
    occupancyBeds: 4,
    bathrooms: 2,
    hasCouchDefault: true,
    plainEnglishRule:
      'Verified from Sand 1101 Tape Measurements: Common Living/Kitchen (16\'5" × 12\'5" + 8\'9.5" Bump-out), Bedrooms C/D/E/F (12\'3" × 9\'8" + 5\'8" × 2\'6" Closet), Double-Vanity Bathroom (7\'4" × 5\'11.5").',
    defaultSubRooms: [
      {
        id: 'living',
        code: 'COMMON',
        label: 'Common Space (Living Room & Full Kitchen — Verified 1101)',
        lengthFt: 16,
        lengthIn: 5,
        widthFt: 12,
        widthIn: 5,
        windowVariant: 'double_wide',
        windowWidthIn: 74.5,
        windowHeightIn: 58,
        windowOffsetFromLeftIn: 36,
        doorWidthIn: 36,
        doorSwing: 'in_right',
        pillarBumpOutIn: 14,
        roomNotes:
          'Verified 1101 Photos (IMG_5405–5449, 5514–5527): Total Living/Kitchen span 197" (16\'5") × 149" (12\'5"); Partition wall segment 105.5" (8\'9.5"); Double window recess 74.5" W × 58" H; 3 Green Industrial Pendant Lights hanging 45" from ceiling.',
      },
      {
        id: 'bed-c',
        code: 'C',
        label: 'Room C (Private Bedroom — Verified 1101 Tape Photos)',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'right',
        closetWidthIn: 68,
        closetDepthIn: 30,
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
        windowHeightIn: 58.5,
        windowOffsetFromLeftIn: 28,
        doorWidthIn: 34,
        doorSwing: 'in_left',
        pillarBumpOutIn: 0,
        roomNotes:
          'Verified 1101 Photos (IMG_5450–5455, 5476–5512): Main length 147" (12\'3") × width 116" (9\'8"); Doorway entry alcove 71.5" (5\'11.5") W; Walk-in/open closet with wire rack 68" (5\'8") W × 30" (2\'6") D; Window 37.5" W × 58.5" H; White Bed Frame 54.5"×80"×46.5"H with 2-drawer underbed dresser (19.5"W×9.5"H drawers); White Desk 48"×24"×31"H + Red perforated chair.',
      },
      {
        id: 'bed-d',
        code: 'D',
        label: 'Room D (Private Bedroom)',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'left',
        closetWidthIn: 68,
        closetDepthIn: 30,
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
        windowHeightIn: 58.5,
        windowOffsetFromLeftIn: 28,
        doorWidthIn: 34,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
        roomNotes:
          'Shares standard Sand bedroom furniture (54.5"×80" White Full Bed, 48"×24"×31" White Desk, Red Chair, 2-Drawer Underbed Dresser). Verify if closet wall flips vs Room C.',
      },
      {
        id: 'bed-e',
        code: 'E',
        label: 'Room E (Private Bedroom)',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'back',
        closetWidthIn: 68,
        closetDepthIn: 30,
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
        windowHeightIn: 58.5,
        windowOffsetFromLeftIn: 28,
        doorWidthIn: 34,
        doorSwing: 'in_left',
        pillarBumpOutIn: 0,
        roomNotes:
          'Shares standard Sand bedroom furniture. Enter Room E tape overrides here if perimeter differs from Room C.',
      },
      {
        id: 'bed-f',
        code: 'F',
        label: 'Room F (Private Bedroom)',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'right',
        closetWidthIn: 68,
        closetDepthIn: 30,
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
        windowHeightIn: 58.5,
        windowOffsetFromLeftIn: 28,
        doorWidthIn: 34,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
        roomNotes:
          'Shares standard Sand bedroom furniture. Enter Room F tape overrides here if perimeter differs from Room C.',
      },
      {
        id: 'bath-1',
        code: 'BATH-1',
        label: 'Bathroom 1 (C/D Wing Double-Sink + Walk-In Shower — Verified 1101)',
        lengthFt: 7,
        lengthIn: 4,
        widthFt: 5,
        widthIn: 11.5,
        doorWidthIn: 34,
        doorSwing: 'in_left',
        roomNotes:
          'Verified 1101 Photos (IMG_5456–5474): Overall 88" (7\'4") L × 71.5" (5\'11.5") W; Double-Sink White Vanity 59" (4\'11") W × 22" D × 34" H (Oval Sink Basin 19.5" × 16"); Walk-in Fiberglass Shower Stall 58" W × 33.5" D × 73.5" H; Toilet Nook 56.5" (4\'8.5") × 36.5" (3\'0.5").',
      },
      {
        id: 'bath-2',
        code: 'BATH-2',
        label: 'Bathroom 2 (E/F Wing Double-Sink + Walk-In Shower)',
        lengthFt: 7,
        lengthIn: 4,
        widthFt: 5,
        widthIn: 11.5,
        doorWidthIn: 34,
        doorSwing: 'in_right',
        roomNotes: 'Mirrors Bathroom 1 (59" Double Vanity + 58"×33.5" Walk-In Shower Stall + Toilet Nook).',
      },
    ],
  },
  SAND_4BR_INLINE: {
    code: 'SAND_4BR_INLINE',
    building: 'sand',
    title: 'Sand 4-Bedroom / 2-Bath Inline Row Apartment (Rooms C, D, E, F)',
    occupancyBeds: 4,
    bathrooms: 2,
    hasCouchDefault: true,
    plainEnglishRule:
      'All 4 private bedrooms (C, D, E, F) lined along the window facade, with Kitchen/Living & 2 Bathrooms along the corridor core.',
    defaultSubRooms: [
      {
        id: 'living',
        code: 'COMMON',
        label: 'Living Room & Full Kitchen',
        lengthFt: 16,
        lengthIn: 5,
        widthFt: 12,
        widthIn: 5,
        windowVariant: 'double_wide',
        windowWidthIn: 74.5,
        windowHeightIn: 58,
        windowOffsetFromLeftIn: 36,
        doorWidthIn: 36,
        doorSwing: 'in_left',
      },
      {
        id: 'bed-c',
        code: 'C',
        label: 'Bedroom C',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'left',
        closetWidthIn: 68,
        closetDepthIn: 30,
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
      },
      {
        id: 'bed-d',
        code: 'D',
        label: 'Bedroom D',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'right',
        closetWidthIn: 68,
        closetDepthIn: 30,
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
      },
      {
        id: 'bed-e',
        code: 'E',
        label: 'Bedroom E',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'left',
        closetWidthIn: 68,
        closetDepthIn: 30,
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
      },
      {
        id: 'bed-f',
        code: 'F',
        label: 'Bedroom F',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'right',
        closetWidthIn: 68,
        closetDepthIn: 30,
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
      },
      {
        id: 'bath-1',
        code: 'BATH-1',
        label: 'Bathroom 1 (C/D)',
        lengthFt: 7,
        lengthIn: 4,
        widthFt: 5,
        widthIn: 11.5,
      },
      {
        id: 'bath-2',
        code: 'BATH-2',
        label: 'Bathroom 2 (E/F)',
        lengthFt: 7,
        lengthIn: 4,
        widthFt: 5,
        widthIn: 11.5,
      },
    ],
  },
  SAND_2BR_STD: {
    code: 'SAND_2BR_STD',
    building: 'sand',
    title: 'Sand 2-Bedroom / 1-Bath Apartment (Rooms C & D)',
    occupancyBeds: 2,
    bathrooms: 1,
    hasCouchDefault: true,
    plainEnglishRule: 'Full kitchen + living room in center, 2 private bedrooms lettered Room C & Room D, 1 shared bathroom.',
    defaultSubRooms: [
      {
        id: 'living',
        code: 'COMMON',
        label: 'Living Room & Full Kitchen',
        lengthFt: 16,
        lengthIn: 5,
        widthFt: 12,
        widthIn: 5,
        windowVariant: 'double_wide',
        windowWidthIn: 74.5,
        windowOffsetFromLeftIn: 36,
        doorWidthIn: 36,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bed-c',
        code: 'C',
        label: 'Bedroom C (Private)',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'left',
        closetWidthIn: 68,
        closetDepthIn: 30,
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
        windowOffsetFromLeftIn: 28,
        doorWidthIn: 34,
        doorSwing: 'in_left',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bed-d',
        code: 'D',
        label: 'Bedroom D (Private)',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'right',
        closetWidthIn: 68,
        closetDepthIn: 30,
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
        windowOffsetFromLeftIn: 28,
        doorWidthIn: 34,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bath-1',
        code: 'BATH-1',
        label: 'Shared Bathroom (C & D)',
        lengthFt: 7,
        lengthIn: 4,
        widthFt: 5,
        widthIn: 11.5,
        doorWidthIn: 34,
        doorSwing: 'in_right',
      },
    ],
  },
  SAND_1BR_STD: {
    code: 'SAND_1BR_STD',
    building: 'sand',
    title: 'Sand 1-Bedroom Standard Apartment (Room C — With Couch)',
    occupancyBeds: 1,
    bathrooms: 1,
    hasCouchDefault: true,
    plainEnglishRule: 'Full living room + kitchen with sofa, 1 private bedroom lettered Room C (Double bed), 1 full bathroom.',
    defaultSubRooms: [
      {
        id: 'living',
        code: 'COMMON',
        label: 'Living Room & Kitchen',
        lengthFt: 16,
        lengthIn: 5,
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
        id: 'bed-c',
        code: 'C',
        label: 'Bedroom C (Private)',
        lengthFt: 12,
        lengthIn: 3,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'right',
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
        windowOffsetFromLeftIn: 28,
        doorWidthIn: 34,
        doorSwing: 'in_left',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bath-1',
        code: 'BATH-1',
        label: 'Bathroom 1',
        lengthFt: 7,
        lengthIn: 4,
        widthFt: 5,
        widthIn: 11.5,
        doorWidthIn: 34,
        doorSwing: 'in_right',
      },
    ],
  },
  SAND_1BR_TIGHT: {
    code: 'SAND_1BR_TIGHT',
    building: 'sand',
    title: 'Sand 1-Bedroom Compact Apartment (Room C — NO Couch Alert)',
    occupancyBeds: 1,
    bathrooms: 1,
    hasCouchDefault: false,
    plainEnglishRule:
      'Flagged in meeting! Tighter kitchen/entry footprint with NO living room couch — only Room C bed, desk, dresser, and kitchen.',
    defaultSubRooms: [
      {
        id: 'living',
        code: 'COMMON',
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
        id: 'bed-c',
        code: 'C',
        label: 'Bedroom C (Private)',
        lengthFt: 11,
        lengthIn: 6,
        widthFt: 9,
        widthIn: 8,
        closetWall: 'left',
        windowVariant: 'single_std',
        windowWidthIn: 37.5,
        windowOffsetFromLeftIn: 24,
        doorWidthIn: 34,
        doorSwing: 'in_right',
        pillarBumpOutIn: 0,
      },
      {
        id: 'bath-1',
        code: 'BATH-1',
        label: 'Bathroom 1',
        lengthFt: 7,
        lengthIn: 4,
        widthFt: 5,
        widthIn: 6,
        doorWidthIn: 34,
        doorSwing: 'in_left',
      },
    ],
  },
  SAIL_4P_SUITE: {
    code: 'SAIL_4P_SUITE',
    building: 'sail',
    title: 'Sail 4-Person Double-Bedroom Suite (2 Double Rooms + 2 Baths)',
    occupancyBeds: 4,
    bathrooms: 2,
    hasCouchDefault: true,
    plainEnglishRule: '2 double-occupancy bedrooms (2 Twin XL beds each) + shared central living room + 2 full bathrooms.',
    defaultSubRooms: [
      {
        id: 'living',
        code: 'COMMON',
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
        id: 'bed-c',
        code: 'C',
        label: 'Double Bedroom C/A (2 Twin XL Beds)',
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
        id: 'bed-d',
        code: 'D',
        label: 'Double Bedroom D/B (2 Twin XL Beds)',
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
        code: 'BATH-1',
        label: 'Suite Bathroom 1',
        lengthFt: 8,
        lengthIn: 0,
        widthFt: 5,
        widthIn: 4,
      },
      {
        id: 'bath-2',
        code: 'BATH-2',
        label: 'Suite Bathroom 2',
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
        code: 'COMMON',
        label: 'Suite Living Area',
        lengthFt: 13,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 0,
      },
      {
        id: 'bed-c',
        code: 'C',
        label: 'Double Bedroom C (2 Twin XL Beds)',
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
        code: 'BATH-1',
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
        code: 'STUDIO',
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
        code: 'BATH-1',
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
        code: 'COMMON',
        label: 'Suite Shared Living Room',
        lengthFt: 15,
        lengthIn: 0,
        widthFt: 12,
        widthIn: 0,
      },
      {
        id: 'bed-c',
        code: 'C',
        label: 'Double Bedroom C (2 Twin XL Beds)',
        lengthFt: 15,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 6,
        closetWall: 'back',
      },
      {
        id: 'bed-d',
        code: 'D',
        label: 'Double Bedroom D (2 Twin XL Beds)',
        lengthFt: 15,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 6,
        closetWall: 'back',
      },
      {
        id: 'bath-1',
        code: 'BATH-1',
        label: 'Suite Bathroom 1',
        lengthFt: 8,
        lengthIn: 0,
        widthFt: 5,
        widthIn: 4,
      },
      {
        id: 'bath-2',
        code: 'BATH-2',
        label: 'Suite Bathroom 2',
        lengthFt: 8,
        lengthIn: 0,
        widthFt: 5,
        widthIn: 4,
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
        code: 'COMMON',
        label: 'Suite Living Area',
        lengthFt: 13,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 0,
      },
      {
        id: 'bed-c',
        code: 'C',
        label: 'Double Bedroom C (2 Twin XL Beds)',
        lengthFt: 15,
        lengthIn: 4,
        widthFt: 11,
        widthIn: 6,
      },
      {
        id: 'bath-1',
        code: 'BATH-1',
        label: 'Suite Bathroom',
        lengthFt: 8,
        lengthIn: 0,
        widthFt: 5,
        widthIn: 4,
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
        code: 'STUDIO',
        label: 'Integrated Studio Space',
        lengthFt: 17,
        lengthIn: 6,
        widthFt: 12,
        widthIn: 4,
      },
      {
        id: 'bath-1',
        code: 'BATH-1',
        label: 'Private Bathroom',
        lengthFt: 7,
        lengthIn: 8,
        widthFt: 5,
        widthIn: 4,
      },
    ],
  },
  UNIQUE_1ST_FLOOR_ADA: {
    code: 'UNIQUE_1ST_FLOOR_ADA',
    building: 'all',
    title: '1st Floor Unique / ADA / Structural Shaft Variant (C, D)',
    occupancyBeds: 2,
    bathrooms: 1,
    hasCouchDefault: true,
    plainEnglishRule:
      'Ground-floor special footprint (curved wall, structural column >12", roll-in ADA shower, or non-stacking geometry). Must be rendered individually!',
    defaultSubRooms: [
      {
        id: 'living',
        code: 'COMMON',
        label: 'Ground-Floor Living Area (Custom Geometry)',
        lengthFt: 17,
        lengthIn: 2,
        widthFt: 13,
        widthIn: 8,
        pillarBumpOutIn: 18,
      },
      {
        id: 'bed-c',
        code: 'C',
        label: 'Bedroom C (ADA Clearance)',
        lengthFt: 13,
        lengthIn: 4,
        widthFt: 12,
        widthIn: 0,
        closetWall: 'left',
      },
      {
        id: 'bed-d',
        code: 'D',
        label: 'Bedroom D (ADA Clearance)',
        lengthFt: 12,
        lengthIn: 6,
        widthFt: 11,
        widthIn: 4,
        closetWall: 'right',
      },
      {
        id: 'bath-1',
        code: 'BATH-1',
        label: 'ADA Roll-In Bathroom',
        lengthFt: 9,
        lengthIn: 6,
        widthFt: 7,
        widthIn: 6,
      },
    ],
  },
};

// Exact furniture dimensions extracted directly from KJ's 122 tape-measure photos in Sand 1101!
export const MASTER_FURNITURE_CATALOG: FurnitureSpec[] = [
  {
    id: 'furn-sand-bed',
    buildingScope: 'sand',
    category: 'Bedroom',
    name: 'Sand Full/Double White Wood Bed Frame + Bare Mattress (Verified IMG_5502–5509)',
    widthIn: 54.5,
    depthIn: 80,
    heightIn: 46.5,
    finishMaterial: 'White Painted Wood Frame (22" Deck H, 46.5" Headboard H) + Bare Blue Mattress',
    colorHex: '#f4f4f6',
    notes:
      'Verified from IMG_5502–5509: 54.5" (4\'6.5") W × 80" (6\'8") L; Mattress Deck Height 22"; Headboard Post Height 46.5" (3\'10.5"). Render bare mattress ONLY (no sheets/pillows).',
    includeInRender: true,
  },
  {
    id: 'furn-dresser-sand',
    buildingScope: 'sand',
    category: 'Bedroom',
    name: 'Sand Underbed 2-Drawer Storage Dresser Unit (Verified IMG_5508–5512)',
    widthIn: 21,
    depthIn: 24,
    heightIn: 20,
    finishMaterial: 'White Painted Wood (Drawer Face: 19.5" W × 9.5" H each)',
    colorHex: '#f4f4f6',
    notes:
      'Verified from IMG_5508–5512: Tucks directly underneath the 22"-high bed frame! Two stacked drawers, each face 19.5" W × 9.5" H.',
    includeInRender: true,
  },
  {
    id: 'furn-desk',
    buildingScope: 'all',
    category: 'Bedroom',
    name: 'Sand White Study Desk (Verified IMG_5494–5497)',
    widthIn: 48,
    depthIn: 24,
    heightIn: 31,
    finishMaterial: 'White Laminate Top + White Metal Frame',
    colorHex: '#f5f5f7',
    notes:
      'Verified from IMG_5494–5497: Exactly 48" (4\'0") W × 24" (2\'0") D × 31" (2\'7") H. Do NOT include student lamp or monitor riser.',
    includeInRender: true,
  },
  {
    id: 'furn-chair',
    buildingScope: 'all',
    category: 'Bedroom',
    name: 'SCAD Red/Coral Perforated Molded Chair (Verified IMG_5425–5427, 5494)',
    widthIn: 18,
    depthIn: 20,
    heightIn: 31.5,
    finishMaterial: 'Red/Coral Perforated Molded Polymer Shell + Matching Legs',
    colorHex: '#d95338',
    notes:
      'Verified from IMG_5425–5427: Used for both the Bedroom Desk Chair AND the 4 Dining Table Chairs in Sand 1101! 31.5" back height, 18" seat width, 20" depth.',
    includeInRender: true,
  },
  {
    id: 'furn-sofa',
    buildingScope: 'all',
    category: 'Living Room',
    name: 'Living Room 3-Seat Charcoal Upholstered Sofa (Verified IMG_5405, 5410–5416)',
    widthIn: 75,
    depthIn: 32.5,
    heightIn: 23.5,
    finishMaterial: 'Charcoal Grey Heavy-Duty Woven Fabric',
    colorHex: '#42454a',
    notes:
      'Verified from IMG_5410–5416: 75" (6\'3") Total Length × 32.5" (2\'8.5") Total Depth; Armrest Height 23.5"; Seat Height 17.5". Remove student plushies/throw pillows!',
    includeInRender: true,
  },
  {
    id: 'furn-coffee-table',
    buildingScope: 'all',
    category: 'Living Room',
    name: 'White Metal-Frame Coffee Table (Verified IMG_5406–5408)',
    widthIn: 33.75,
    depthIn: 21.75,
    heightIn: 18,
    finishMaterial: 'White Top & Open White Metal Frame Base',
    colorHex: '#f5f5f7',
    notes: 'Verified from IMG_5406–5408: 33.75" (2\'9.75") L × 21.75" (1\'9.75") W. Remove Roku remotes!',
    includeInRender: true,
  },
  {
    id: 'furn-media-stand',
    buildingScope: 'all',
    category: 'Living Room',
    name: 'White 2-Tier Rolling Media Cart / TV Stand (Verified IMG_5420–5423)',
    widthIn: 59.5,
    depthIn: 17.75,
    heightIn: 20.5,
    finishMaterial: 'White Metal/Laminate Open Shelf Cart on Casters',
    colorHex: '#f5f5f7',
    notes:
      'Verified from IMG_5420–5423: 59.5" (4\'11.5") L × 17.75" D × 20.5" H. CRITICAL: Render the white stand ONLY — do NOT include the flat-screen TV on top!',
    includeInRender: true,
  },
  {
    id: 'furn-dining-sand',
    buildingScope: 'sand',
    category: 'Kitchen / Wet Bar',
    name: 'Sand White Dining Table + 4 Red Perforated Chairs (Verified IMG_5428–5430)',
    widthIn: 48.5,
    depthIn: 30,
    heightIn: 30,
    finishMaterial: 'White Rectangular Dining Table + 4 Red/Coral Perforated Chairs',
    colorHex: '#f5f5f7',
    notes:
      'Verified from IMG_5428–5430: Table is 48.5" (4\'0.5") L × 30" (2\'6") W (shown with bat tablecloth in photo — render bare white table with 4 red chairs).',
    includeInRender: true,
  },
  {
    id: 'furn-kitchen-appliances-sand',
    buildingScope: 'sand',
    category: 'Kitchen / Wet Bar',
    name: 'Sand Full Kitchen Appliances & Speckled Granite Counter (Verified IMG_5431–5449)',
    widthIn: 105.5,
    depthIn: 27.5,
    heightIn: 30.5,
    finishMaterial: 'Salt-and-Pepper Granite Counter + White Kenmore/Hotpoint Appliances + White Cabinets',
    colorHex: '#87847e',
    notes:
      'Verified from IMG_5431–5449: Counter Depth 27.5", Height 30.5"; White Electric Range 30"W×35"D; Hotpoint Over-Range Microwave 30"W×20.5"H; White Top-Freezer Fridge 27"W×28.5"D×62"H; Kenmore Dishwasher 24"W×30.5"H.',
    includeInRender: true,
  },
  {
    id: 'furn-bath-vanity-sand',
    buildingScope: 'sand',
    category: 'Bathroom',
    name: 'Sand Double-Sink Bathroom Vanity + Walk-In Shower (Verified IMG_5456–5468)',
    widthIn: 59,
    depthIn: 22,
    heightIn: 34,
    finishMaterial: 'Grey/White Swirl Cultured Marble Top (2 Oval Basins 19.5"×16") + White Cabinets',
    colorHex: '#d8d6d2',
    notes:
      'Verified from IMG_5456–5468: Double vanity is 59" (4\'11") W × 22" D × 34" H; Walk-in Shower Stall is 58" W × 33.5" D × 73.5" H.',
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
];

// Generate realistic pre-populated Victory Village rooms across Sand (1101-1416), Sail (2101-2418), and Surf (3101-3518)
export function generateInitialRooms(): RoomRecord[] {
  const rooms: RoomRecord[] = [];

  // 1. SAND (Building 1: Floors 1 to 4 -> 1101..1116, 1201..1216, 1301..1316, 1401..1416)
  for (let floor = 1; floor <= 4; floor++) {
    for (let unit = 1; unit <= 16; unit++) {
      const suffix = unit.toString().padStart(2, '0');
      const roomNumber = `1${floor}${suffix}`;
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

      let status: RoomRecord['status'] = 'unvisited';
      let occupantNote = '';
      if (floor === 1 && unit === 1) {
        status = 'measured';
        occupantNote =
          'VERIFIED FROM 122 TAPE PHOTOS (IMG_5405–5527): Common 16\'5"×12\'5" (+ 8\'9.5" wall), Room C 12\'3"×9\'8" (+ 5\'8"×2\'6" closet), Double-Sink Bath 7\'4"×5\'11.5" (59" vanity, 58"×33.5" shower). All furniture cataloged!';
      } else if (floor === 1 && (unit === 3 || unit === 7 || unit === 11)) {
        status = 'occupied_skip';
        occupantNote = 'B-SHARP / Winter Athlete occupied — skip for now, check upper floor 12' + suffix;
      } else if (floor > 1 && unit === 1) {
        status = 'cloned_archetype';
        occupantNote = 'Cloned from verified Sand 1101 measurements (X01 stack)';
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
        ceilingHeightIn: 0,
        wallThicknessIn: 5,
        polycamLongWallFt: Number((template.defaultSubRooms[0].lengthFt + template.defaultSubRooms[0].lengthIn / 12).toFixed(2)),
        polycamScanned: status === 'measured',
        photosUploadedOneDrive: status === 'measured',
        fireMapVerified: floor === 1 && unit === 1,
        occupantNote,
        subRooms: JSON.parse(JSON.stringify(template.defaultSubRooms)),
        updatedAt: new Date().toISOString(),
      });
    }
  }

  // 2. SAIL (Building 2: Floors 1 to 4 -> 2101..2418)
  for (let floor = 1; floor <= 4; floor++) {
    for (let unit = 1; unit <= 18; unit++) {
      const suffix = unit.toString().padStart(2, '0');
      const roomNumber = `2${floor}${suffix}`;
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

  // 3. SURF (Building 3: Floors 1 to 5 -> 3101..3518)
  for (let floor = 1; floor <= 5; floor++) {
    for (let unit = 1; unit <= 18; unit++) {
      const suffix = unit.toString().padStart(2, '0');
      const roomNumber = `3${floor}${suffix}`;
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
