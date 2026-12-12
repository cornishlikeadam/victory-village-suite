import React, { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { RoomRecord } from '../types';
import {
  buildSuite3DPrompt,
  computeBlenderCameraSpecs,
  computeSubRoomMetrics,
  getSuiteFurnitureManifest,
} from '../utils/spatialCalculators';
import { SAND_OWN_RENDER_PACKS, SAND_OWN_TOP_VIEWS } from '../data/sandOwnRenders';

interface Props {
  room: RoomRecord;
  activeSubRoomCode?: string;
  onSelectSubRoomCode?: (code: string) => void;
}

// Top-down room-by-room renders per master (file suffix after `Sand_<code>_Top_`, label)
const TOP_VIEWS: Record<string, Array<[string, string]>> = {
  ...SAND_OWN_TOP_VIEWS,
  '1101': [
    ['Common', 'Common space (living, kitchen, dining)'],
    ['Room_C', 'Room C'],
    ['Room_D', 'Room D'],
    ['Room_E', 'Room E'],
    ['Room_F', 'Room F'],
    ['Bath_A', 'Bathroom A'],
    ['Bath_B', 'Bathroom B'],
  ],
  '1102': [
    ['Common', 'Kitchen & dining'],
    ['Living', 'Living room'],
    ['Room_1', 'Bedroom'],
    ['Bath_1', 'Bathroom'],
  ],
  '1113': [
    ['Studio', 'Studio (bed, desk, loveseat)'],
    ['Kitchen', 'Kitchen'],
    ['Bath_1', 'Bathroom'],
  ],
  '1125': [
    ['Common', 'Common space (living, kitchen, dining)'],
    ['Room_A', 'Room A'],
    ['Room_B', 'Room B'],
    ['Bath_1', 'Bathroom'],
  ],
  '1103': [
    ['Common', 'Common space (living, kitchen, dining)'],
    ['Room_C', 'Room C'],
    ['Room_D', 'Room D'],
    ['Room_E', 'Room E'],
    ['Room_F', 'Room F'],
    ['Bath_A', 'Bathroom A'],
    ['Bath_B', 'Bathroom B'],
  ],
  '1127': [
    ['Common', 'Common space (living, kitchen, dining)'],
    ['Room_C', 'Room C'],
    ['Room_D', 'Room D'],
    ['Room_E', 'Room E'],
    ['Room_F', 'Room F'],
    ['Bath_A', 'Bathroom A'],
    ['Bath_B', 'Bathroom B'],
  ],
  '1211': [
    ['Common', 'Common space (living, dining, kitchen)'],
    ['Room_A', 'Room A'],
    ['Room_B', 'Room B'],
    ['Bath_1', 'Bathroom'],
  ],
};

type PreviewMode =
  | 'interactive_after'
  | 'interactive_before'
  | 'suite_3d_placeholder'
  | 'blender_ortho'
  | 'blender_dollhouse'
  | 'blender_closeup_fix'
  | 'blender_eye'
  | 'polycam_xray'
  | 'comparison_sheet'
  | 'blender_tops';

export const OverheadBlueprintPreview: React.FC<Props> = ({
  room,
  activeSubRoomCode,
  onSelectSubRoomCode,
}) => {
  const [previewMode, setPreviewMode] = useState<PreviewMode>('interactive_after');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const living = room.subRooms.find((s) => s.code === 'COMMON' || s.code === 'STUDIO') ||
    room.subRooms[0] || {
      id: 'living',
      code: 'COMMON',
      label: 'Living Room',
      lengthFt: 16,
      lengthIn: 5,
      widthFt: 12,
      widthIn: 5,
    };

  const bedrooms = room.subRooms.filter(
    (s) => ['A', 'B', 'C', 'D', 'E', 'F', '-1', 'BED-1'].includes(s.code) || s.id.startsWith('bed')
  );
  const bathrooms = room.subRooms.filter((s) => s.code?.startsWith('BATH') || s.id.startsWith('bath'));

  const livingMetrics = computeSubRoomMetrics(living);
  const blenderSpecs = computeBlenderCameraSpecs(room);
  const manifest = getSuiteFurnitureManifest(room);
  const generationPrompt = buildSuite3DPrompt(room);

  const isApartment = room.building === 'sand';
  const isInline4BR =
    isApartment &&
    (room.archetype === 'SAND_4BR_CORNER' || room.archetype === 'SAND_4BR_INLINE' || bedrooms.length >= 4);
  const isDoubleSuite4P = room.archetype === 'SURF_4P_SUITE' || room.archetype === 'SAIL_4P_SUITE';
  const isDoubleSuite2P = room.archetype === 'SURF_2P_SUITE' || room.archetype === 'SAIL_2P_SUITE';
  const isStudio = room.archetype === 'SURF_STUDIO' || room.archetype === 'SAIL_STUDIO';
  const isSand2BR = room.archetype === 'SAND_2BR_STD' || (!isInline4BR && isApartment && bedrooms.length === 2);

  const hasVerified1101Renders =
    room.building === 'sand' && (room.roomNumber === '1101' || room.archetype === 'SAND_4BR_CORNER');
  const hasVerified1102Renders = room.building === 'sand' && room.roomNumber === '1102';
  const hasVerified1113Renders =
    room.building === 'sand' &&
    (room.archetype === 'SAND_1BR_STUDIO' || ['1112', '1113', '1116', '1117'].includes(room.roomNumber));
  const hasVerified1127Renders =
    room.building === 'sand' && (room.roomNumber === '1127' || room.archetype === 'SAND_4BR_INLINE_ADA');
  const hasVerified1103Renders =
    room.building === 'sand' &&
    !hasVerified1127Renders &&
    (room.roomNumber === '1103' ||
      (room.archetype === 'SAND_4BR_INLINE' &&
        ['03', '04', '05', '06', '07', '21', '26', '27', '28', '29', '30', '31', '32'].includes(room.roomNumber.slice(-2))));
  const hasVerified1211Renders =
    room.building === 'sand' &&
    (room.archetype === 'SAND_2BR_SIDE_KITCHEN' || ['11', '19'].includes(room.roomNumber.slice(-2)));
  const hasVerified1125Renders =
    room.building === 'sand' &&
    !hasVerified1211Renders &&
    (room.archetype === 'SAND_2BR_STD' &&
      (['25'].includes(room.roomNumber.slice(-2)) || ['1107', '1207'].includes(room.roomNumber)));
  const ownRenderPack = room.building === 'sand' ? SAND_OWN_RENDER_PACKS[room.roomNumber] : undefined;
  const hasVerifiedRenders =
    !!ownRenderPack ||
    hasVerified1101Renders ||
    hasVerified1102Renders ||
    hasVerified1113Renders ||
    hasVerified1127Renders ||
    hasVerified1103Renders ||
    hasVerified1211Renders ||
    hasVerified1125Renders;

  const renderPack = ownRenderPack
    ? ownRenderPack
    : hasVerified1211Renders
    ? {
        code: '1211',
        dir: '/renders/sand-1211',
        v: 'v=6',
        overheadTab: 'Overhead 3D Realistic Floor Plan (1211.jpg / .png)',
        overheadAlt: 'Sand 1211 Ultra-HD Rich Color Overhead 3D Floor Plan',
        overheadCaption:
          'Sand 2BR Front-Wall Kitchen Master (rebuilt Nov 27 from IMG_6049/6050): kitchen along the entry wall with fridge in the corner, sofa on the side wall, two side-by-side bedrooms (A & B), single-door enclosed bathroom',
        closeupTab: '3D Front-Wall Kitchen + Bath Closeup',
        closeupFile: 'Sand_1211_Closeup_Kitchen_Bath.jpg',
        closeupAlt: 'Sand 1211 Closeup of Left Side-Wall Kitchen and SE Single-Door Bathroom',
        closeupCaption:
          'Front (entry) wall kitchen: Sink/DW → Stove/Micro → Fridge in the corner; living/dining; single-door bathroom',
        dollhouseFile: 'Sand_1211_Dollhouse_3D.jpg',
        dollhouseAlt: 'Sand 1211 Blender 3D Dollhouse Cutaway',
        dollhouseCaption:
          '3D cutaway: front-wall kitchen, living/dining, enclosed bath and 2 side-by-side bedrooms',
        polycamTab: 'Polycam Scan (11_25_2026)',
        polycamAlt: 'Sand 1211 Original Polycam X-Ray Scan',
        polycamCaption:
          'Original Polycam 2D X-Ray Wall Trace (11_25_2026.blueprint.1211.png) — Verified 2BR Side-Wall Kitchen Master (Twin of 1119 Flip-X)',
        comparisonFile: 'Sand_1211_Comparison_Sheet.jpg',
        comparisonAlt: 'Sand 1211 4-Panel Comparison Sheet',
        comparisonCaption:
          'Cross-Check Verification: Polycam Scan vs Frame 1 (As-Scanned) vs Ultra-HD Overhead 3D (1211.jpg Clean Standard) vs 3D Dollhouse',
        glbFile: 'Sand_1211_Clean.glb',
        dxfFile: 'Sand_1211_2D_Blueprint.dxf',
        eyeViews: [
          {
            file: 'Sand_1211_Eye_Living.jpg',
            alt: 'Sand 1211 Eye-Level Living & Side-by-Side Doors',
            caption: 'Living room: sofa on the side wall, coffee table, media stand by the bedroom doors',
          },
          {
            file: 'Sand_1211_Eye_Kitchen.jpg',
            alt: 'Sand 1211 Eye-Level Front-Wall Kitchen',
            caption: 'Front-wall kitchen row: granite sink/DW → 30" stove + over-range microwave → 27" fridge in the corner',
          },
          {
            file: 'Sand_1211_Eye_Bedroom_A.jpg',
            alt: 'Sand 1211 Eye-Level Bedroom A',
            caption: 'Bedroom A (NW): Full White Bed + Bare Navy Mattress, 48"×24" Desk + Coral Chair & Open Closet',
          },
          {
            file: 'Sand_1211_Eye_Bath.jpg',
            alt: 'Sand 1211 Eye-Level SE Enclosed Bathroom',
            caption: 'SE Enclosed Single-Door Bathroom: Vanity at Door Edge, Toilet & Wall-to-Wall ADA Roll-in Shower',
          },
        ],
      }
    : hasVerified1113Renders
    ? {
        code: '1113',
        dir: '/renders/sand-1113',
        v: 'v=6',
        overheadTab: 'Overhead 3D Realistic Floor Plan (1113.jpg / .png)',
        overheadAlt: 'Sand 1113 Ultra-HD Rich Color Overhead 3D Floor Plan',
        overheadCaption:
          'Ultra-HD (2200×3200) AgX Punchy + EEVEE Next Raytraced GI/AO — Sand 1BR Studio Master (1113/1117 Exact; 1112/1116 Flip-X Mirror), West Galley Kitchen, East Single-Vanity Bath, West Closet/Desk Alcove, Full Bed & North Loveseat',
        closeupTab: '3D Galley Kitchen + East Bath Closeup',
        closeupFile: 'Sand_1113_Closeup_Kitchen_Bath.jpg',
        closeupAlt: 'Sand 1113 Closeup of West Galley Kitchen and East Bathroom',
        closeupCaption:
          'Verified Polycam 11_25_2026: West Galley Kitchen (Fridge → 30" Stove/Microwave → Granite Sink) Opposite Enclosed East Bathroom',
        dollhouseFile: 'Sand_1113_Dollhouse_3D.jpg',
        dollhouseAlt: 'Sand 1113 Blender 3D Dollhouse Cutaway',
        dollhouseCaption:
          'Blender 5.3.0 AgX Punchy 3D Cutaway Dollhouse Perspective — South Entry Galley, East Bath, West Desk/Closet Alcove, Full Bed & North Living',
        polycamTab: 'Polycam Scan (11_25_2026)',
        polycamAlt: 'Sand 1113 Original Polycam X-Ray Scan',
        polycamCaption:
          'Original Polycam 2D X-Ray Wall Trace (11_25_2026.blueprint.png) — Verified 1st-Floor 1BR Studio Master (Twin of 1112 Flip-X)',
        comparisonFile: 'Sand_1113_Comparison_Sheet.jpg',
        comparisonAlt: 'Sand 1113 4-Panel Comparison Sheet',
        comparisonCaption:
          'Cross-Check Verification: Polycam Scan vs Frame 1 (As-Scanned) vs Ultra-HD Overhead 3D (1113.jpg Clean Standard) vs 3D Dollhouse',
        glbFile: 'Sand_1113_Clean.glb',
        dxfFile: 'Sand_1113_2D_Blueprint.dxf',
        eyeViews: [
          {
            file: 'Sand_1113_Eye_Galley.jpg',
            alt: 'Sand 1113 Eye-Level Galley Kitchen & Entry',
            caption: 'South Entry Galley View: West Single-Wall Kitchen (Fridge → Stove/Micro → Sink) & Studio Ahead',
          },
          {
            file: 'Sand_1113_Eye_Studio.jpg',
            alt: 'Sand 1113 Eye-Level Studio Bed & North Living',
            caption: 'Open Studio Living/Sleeping Zone: Full Bed w/ Bare Navy Mattress, North Loveseat & Coffee Table',
          },
          {
            file: 'Sand_1113_Eye_Alcove.jpg',
            alt: 'Sand 1113 Eye-Level Closet & Study Desk Alcove',
            caption: 'West Recessed Alcove: Open Wire-Shelf Closet Overhead + 48"×24" White Desk & Coral Chair',
          },
          {
            file: 'Sand_1113_Eye_Bath.jpg',
            alt: 'Sand 1113 Eye-Level East Bathroom',
            caption: 'East Enclosed Bathroom: Cultured-Marble Single Vanity, Porcelain Toilet & 60"×32" Shower Stall',
          },
        ],
      }
    : hasVerified1127Renders
    ? {
        code: '1127',
        dir: '/renders/sand-1127',
        v: 'v=6',
        overheadTab: 'Overhead 3D Realistic Floor Plan (1127.jpg / .png)',
        overheadAlt: 'Sand 1127 Ultra-HD Rich Color Overhead 3D Floor Plan',
        overheadCaption:
          'Ultra-HD (2800×3360) AgX Punchy + EEVEE Next Raytraced GI/AO — Sand 4BR Inline ADA Master (1127), 94.5" Granite Peninsula + 3 Coral Bar Stools, Zero-Curb ADA Roll-in Showers w/ Grab Bars, & 4 East Bedrooms (C–F)',
        closeupTab: '3D Peninsula + 3 Coral Bar Stools + Entry',
        closeupFile: 'Sand_1127_Closeup_Galley_Entry.jpg',
        closeupAlt: 'Sand 1127 Closeup of Galley Kitchen, 94.5" Peninsula with 3 Coral Bar Stools, and Recessed West Entry',
        closeupCaption:
          'Field-Verified 1127 Polycam 11_25_2026: 2-Wall Galley Kitchen + 94.5" Peninsula with 3 Coral Bar Stools & Recessed West Entry (1-127)',
        dollhouseFile: 'Sand_1127_Dollhouse_3D.jpg',
        dollhouseAlt: 'Sand 1127 Blender 3D Dollhouse Cutaway',
        dollhouseCaption:
          'Blender 5.3.0 AgX Punchy 3D Cutaway Dollhouse Perspective — ADA Roll-in Baths A & B, Peninsula Kitchen, Living/Dining & 4 East Bedrooms',
        polycamTab: 'Polycam Scan (11_25_2026)',
        polycamAlt: 'Sand 1127 Original Polycam X-Ray Scan',
        polycamCaption:
          'Original Polycam 2D X-Ray Wall Trace (11_25_2026.1127.blueprint.png) — Verified 4BR Inline ADA Master confirming the East Wing (21, 26–32)',
        comparisonFile: 'Sand_1127_Comparison_Sheet.jpg',
        comparisonAlt: 'Sand 1127 4-Panel Comparison Sheet',
        comparisonCaption:
          'Cross-Check Verification: Polycam Scan vs Frame 1 (As-Scanned) vs Ultra-HD Overhead 3D (1127.jpg Clean Standard) vs 3D Dollhouse',
        glbFile: 'Sand_1127_Clean.glb',
        dxfFile: 'Sand_1127_2D_Blueprint.dxf',
        eyeViews: [
          {
            file: 'Sand_1127_Eye_Entry_1127.jpg',
            alt: 'Sand 1127 Eye-Level Entry Foyer 1-127 View',
            caption: 'Recessed West Entry (1-127): 94.5" Peninsula Bar Counter + 3 Coral Bar Stools & Living/Dining Ahead',
          },
          {
            file: 'Sand_1127_Eye_Galley_Kitchen.jpg',
            alt: 'Sand 1127 Eye-Level 2-Wall Galley Kitchen',
            caption: '2-Wall Galley Kitchen: Back Wall (Cabinet → Stove/Micro → Fridge) Opposite 94.5" Granite Peninsula',
          },
          {
            file: 'Sand_1127_Eye_Living_Kitchen.jpg',
            alt: 'Sand 1127 Eye-Level Living & Dining Room',
            caption: 'Common Living & Dining: 3-Seat Charcoal Sofa, Armchair, Media Stand (NO TV) & 60"×30" Dining Table',
          },
          {
            file: 'Sand_1127_Eye_Bedroom_D.jpg',
            alt: 'Sand 1127 Eye-Level Bedroom D Standard',
            caption: 'East Single-Window Bedroom Standard (C/D/E/F): Full Bed + Bare Navy Mattress, Desk + Coral Chair & Open Closet',
          },
        ],
      }
    : hasVerified1125Renders
    ? {
        code: '1125',
        dir: '/renders/sand-1125',
        v: 'v=6',
        overheadTab: 'Overhead 3D Realistic Floor Plan (1125.jpg / .png)',
        overheadAlt: 'Sand 1125 Ultra-HD Rich Color Overhead 3D Floor Plan',
        overheadCaption:
          'Ultra-HD (2800×3000) AgX Punchy + EEVEE Next Raytraced GI/AO — Sand 2BR/1BA Master (X25 Stack: 1125–1425), Single-Wall West Kitchen, Living + Bistro, NW Double-Sink Vanity + Wall-to-Wall 58" Shower, & Bedrooms A/B',
        closeupTab: '3D Kitchen + NW Bath Closeup',
        closeupFile: 'Sand_1125_Closeup_Kitchen_Bath.jpg',
        closeupAlt: 'Sand 1125 Closeup of Single-Wall West Kitchen and NW Two-Zone Bathroom',
        closeupCaption:
          'Verified Polycam 11_23_2026: Single-Wall West Kitchen (Fridge → 30" Stove/Microwave → Granite Sink & 24" DW) + NW Double-Sink Vanity & Wall-to-Wall 58" Shower',
        dollhouseFile: 'Sand_1125_Dollhouse_3D.jpg',
        dollhouseAlt: 'Sand 1125 Blender 3D Dollhouse Cutaway',
        dollhouseCaption:
          'Blender 5.3.0 AgX Punchy 3D Cutaway Dollhouse Perspective — SW Living/Kitchen, NW Two-Zone Bath, & 2 Stacked East Bedrooms (A & B)',
        polycamTab: 'Polycam Scan (11_23_2026)',
        polycamAlt: 'Sand 1125 Original Polycam X-Ray Scan',
        polycamCaption:
          'Original Polycam 2D X-Ray Wall Trace (11_23_2026. Blueprints .png) — Verified 2BR/1BA Master for the X25 Vertical Stack',
        comparisonFile: 'Sand_1125_Comparison_Sheet.jpg',
        comparisonAlt: 'Sand 1125 4-Panel Comparison Sheet',
        comparisonCaption:
          'Cross-Check Verification: Polycam Scan vs Frame 1 (As-Scanned) vs Ultra-HD Overhead 3D (1125.jpg Clean Standard) vs 3D Dollhouse',
        glbFile: 'Sand_1125_Clean.glb',
        dxfFile: 'Sand_1125_2D_Blueprint.dxf',
        eyeViews: [
          {
            file: 'Sand_1125_Eye_Living.jpg',
            alt: 'Sand 1125 Eye-Level Living & Bistro View',
            caption: 'Common Living & Bistro Area: 3-Seat Charcoal Sofa, Coffee Table, 2-Tier Media Stand (NO TV), & Bistro Table + 2 Coral Chairs',
          },
          {
            file: 'Sand_1125_Eye_Kitchen.jpg',
            alt: 'Sand 1125 Eye-Level Single-Wall Kitchen',
            caption: 'Single-Wall West Kitchen: 27" Fridge → 30" 4-Burner Stove & Over-Range Microwave → Double Sink & 24" Dishwasher',
          },
          {
            file: 'Sand_1125_Eye_Bedroom_B.jpg',
            alt: 'Sand 1125 Eye-Level Bedroom B',
            caption: 'Bedroom B Standard (SE): Full/Double White Bed + Bare Naval-Blue Mattress, 48"×24" Desk + Coral Chair, & 68" Open Wire Closet',
          },
          {
            file: 'Sand_1125_Eye_Bath.jpg',
            alt: 'Sand 1125 Eye-Level NW Bathroom',
            caption: 'NW Two-Zone Bathroom: 59" Double-Sink Cultured Marble Vanity Corridor + Enclosed Wall-to-Wall 58" Shower & Toilet Wet Room',
          },
        ],
      }
    : hasVerified1103Renders
    ? {
        code: '1103',
        dir: '/renders/sand-1103',
        v: 'v=6',
        overheadTab: 'Overhead 3D Realistic Floor Plan (1103.jpg / .png)',
        overheadAlt: 'Sand 1103 Ultra-HD Rich Color Overhead 3D Floor Plan',
        overheadCaption:
          'Ultra-HD (2800×3360) AgX Punchy + EEVEE Next Raytraced GI/AO — 4BR Inline Master (52 Units), 2-Wall Galley/Peninsula Kitchen + 2 Lime-Yellow Bar Stools, 3-Seat Sofa + 1-Seat Armchair, 60"×30" Dining Table, & 4 East Bedrooms (C, D, E, F)',
        closeupTab: '3D Galley Kitchen + Bar Stools + Entry',
        closeupFile: 'Sand_1103_Closeup_Galley_Entry.jpg',
        closeupAlt: 'Sand 1103 Closeup of 2-Wall Galley Kitchen, Granite Peninsula with 2 Lime Bar Stools, and Recessed West Entry',
        closeupCaption:
          'Field-Verified 2-Wall Galley Kitchen (Back Wall: Cabinet → 30" Stove/Micro → 27" Fridge; North Peninsula: Sink + 24" DW + 2 Lime-Yellow Bar Stools) & Recessed West Entry (1-103)',
        dollhouseFile: 'Sand_1103_Dollhouse_3D.jpg',
        dollhouseAlt: 'Sand 1103 Blender 3D Dollhouse Cutaway',
        dollhouseCaption:
          'Blender 5.3.0 AgX Punchy 3D Cutaway Dollhouse Perspective — SW Bath A, Galley Kitchen + Peninsula Bar Stools, Living/Dining (Sofa + Armchair), NW Bath B, & 4 Stacked East Bedrooms',
        polycamTab: 'Polycam Scan (11_22_2026)',
        polycamAlt: 'Sand 1103 Original Polycam X-Ray Scan',
        polycamCaption:
          'Original Polycam 2D X-Ray Wall Trace (11_22_2026.blueprint .png) — Verified 4BR Inline Master Footprint Cloned Across 52 Sand Inline Units',
        comparisonFile: 'Sand_1103_Comparison_Sheet.jpg',
        comparisonAlt: 'Sand 1103 4-Panel Comparison Sheet',
        comparisonCaption:
          'Cross-Check Verification: Polycam Scan vs Frame 1 (As-Scanned) vs Ultra-HD Overhead 3D (1103.jpg Clean Standard) vs 3D Dollhouse',
        glbFile: 'Sand_1103_Clean.glb',
        dxfFile: 'Sand_1103_2D_Blueprint.dxf',
        eyeViews: [
          {
            file: 'Sand_1103_Eye_Entry_1103.jpg',
            alt: 'Sand 1103 Eye-Level Entry Foyer 1-103 View',
            caption: 'Recessed West Entry (1-103) Approach: Peninsula Bar Counter + 2 Lime-Yellow SCAD Bar Stools (Right) & Living/Dining Ahead',
          },
          {
            file: 'Sand_1103_Eye_Galley_Kitchen.jpg',
            alt: 'Sand 1103 Eye-Level 2-Wall Galley Kitchen',
            caption: '2-Wall Galley Kitchen: Back Wall (Cabinet → 30" Stove/Micro → 27" Fridge) Opposite Granite Peninsula (Sink + 24" DW)',
          },
          {
            file: 'Sand_1103_Eye_Living_Kitchen.jpg',
            alt: 'Sand 1103 Eye-Level Living & Dining Room',
            caption: 'Common Living & Dining (148.5" Wide): 3-Seat Charcoal Sofa, 1-Seat Charcoal Armchair, 2-Tier Media Stand (NO TV), & 60"×30" Dining Table + 4 Coral Chairs',
          },
          {
            file: 'Sand_1103_Eye_Bedroom_D.jpg',
            alt: 'Sand 1103 Eye-Level Bedroom D Standard',
            caption: 'East Single-Window Bedroom Standard (C/D/E/F): Full/Double Bed + Bare Naval-Blue Mattress, 48"×24" Desk + Coral Chair, & 68" Open Wire Closet',
          },
        ],
      }
    : hasVerified1102Renders
    ? {
        code: '1102',
        dir: '/renders/sand-1102',
        v: 'v=6',
        overheadTab: 'Overhead 3D Realistic Floor Plan (1102.jpg / .png)',
        overheadAlt: 'Sand 1102 Ultra-HD Rich Color Overhead 3D Floor Plan',
        overheadCaption:
          'Ultra-HD (2800×3360) AgX Punchy + EEVEE Next Raytraced GI/AO — Unique 1st-Floor 1BR Corner (11\'8" Ceiling), Twin XL Bare Navy Bed, 52" Loveseat, 26" Bistro, South Kitchen Row, & 60"×32" Bathtub',
        closeupTab: '3D Kitchen Row + Entry + Bathtub',
        closeupFile: 'Sand_1102_Closeup_Bath_Kitchen_Entry.jpg',
        closeupAlt: 'Sand 1102 Closeup of South Single-Row Kitchen, Recessed Entry, and Two-Zone Bathtub Bathroom',
        closeupCaption:
          'Field-Verified South Kitchen Row (Single-Basin Sink → 24" DW → 30" Stove/Micro → 27" Fridge), 36" Recessed Entry, & SW Double-Vanity + 60"×32" Bathtub Combo',
        dollhouseFile: 'Sand_1102_Dollhouse_3D.jpg',
        dollhouseAlt: 'Sand 1102 Blender 3D Dollhouse Cutaway',
        dollhouseCaption:
          'Blender 5.3.0 AgX Punchy 3D Cutaway Dollhouse Perspective — NW Living/Study Den, NE Corner Twin XL Bedroom, SE Kitchen/Bistro, & SW Bathtub',
        polycamTab: 'Polycam Scan (11_22_2026)',
        polycamAlt: 'Sand 1102 Original Polycam X-Ray Scan',
        polycamCaption:
          'Original Polycam 2D X-Ray Wall Trace (11_22_2026_blueprint.png) — Verified 1st-Floor Corner 1BR Footprint (Not Cloned to 1202–1402 2BRs)',
        comparisonFile: 'Sand_1102_Comparison_Sheet.jpg',
        comparisonAlt: 'Sand 1102 4-Panel Comparison Sheet',
        comparisonCaption:
          'Cross-Check Verification: Polycam Scan vs Frame 1 (As-Scanned) vs Ultra-HD Overhead 3D (1102.jpg Clean Standard) vs 3D Dollhouse',
        glbFile: 'Sand_1102_Clean.glb',
        dxfFile: 'Sand_1102_2D_Blueprint.dxf',
        eyeViews: [
          {
            file: 'Sand_1102_Eye_Entry_1102.jpg',
            alt: 'Sand 1102 Eye-Level Entry Foyer & Dining View',
            caption: 'Entry Foyer (1-102) Approach: Open Common Foyer, 26" Square Pedestal Bistro Table + 2 Coral Chairs, & Double-Wide East Window',
          },
          {
            file: 'Sand_1102_Eye_Kitchen_Stove_Microwave.jpg',
            alt: 'Sand 1102 Eye-Level South Single-Row Kitchen',
            caption: 'South Single-Row Kitchen: 27" Fridge → 30" Stove & Over-Range Microwave → 24" Dishwasher → Single-Basin Stainless Sink (Granite Top)',
          },
          {
            file: 'Sand_1102_Eye_Living.jpg',
            alt: 'Sand 1102 Eye-Level Living & Study Den',
            caption: 'NW Living / Study Den: 52" Charcoal 2-Seat Loveseat, Coffee Table, 2-Tier Media Stand (NO TV), & NW Pillar Bump-Out',
          },
          {
            file: 'Sand_1102_Eye_Bedroom.jpg',
            alt: 'Sand 1102 Eye-Level NE Corner Bedroom -1',
            caption: 'Bedroom -1 (Corner): Twin XL Bed (38.5"×84.5" Frame / 36"×80" Bare Navy Mattress), Nightstand, & Dual North/East Windows',
          },
          {
            file: 'Sand_1102_Eye_Bath.jpg',
            alt: 'Sand 1102 Eye-Level Bathroom Wet Room & Bathtub',
            caption: 'BATH-1 Wet Room: Sculpted Porcelain Toilet (West Wall) & Full-Width 60"×32" White Acrylic Bathtub/Tub-Shower Combo (Zero Curtain)',
          },
        ],
      }
    : hasVerified1101Renders
    ? {
        code: '1101',
        dir: '/renders/sand-1101',
        v: 'v=6',
        overheadTab: 'Overhead 3D Realistic Floor Plan (1101.jpg / .png)',
        overheadAlt: 'Sand 1101 Ultra-HD Rich Color Overhead 3D Floor Plan',
        overheadCaption:
          'Ultra-HD (2800×3360) AgX Punchy + EEVEE Next Raytraced GI/AO — Wide-Plank Walnut-Oak Flooring, White Cutaway Wall Caps, Naval-Blue Bare Mattresses, & Proper East Entry Hallway',
        closeupTab: '3D Entry + Bath A/B + Kitchen Fix',
        closeupFile: 'Sand_1101_Closeup_BathA_Kitchen_Fix.jpg',
        closeupAlt: 'Sand 1101 Corrected Entryway Hallway, Bathroom A/B and Single-Row Kitchen',
        closeupCaption:
          'Verified Correction: East Entry Hallway (1-101) Leads Straight Past the Stove/Kitchen Peninsula & Before Bath B + Recessed Bathroom A/B Sinks & Showers',
        dollhouseFile: 'Sand_1101_Dollhouse_3D.jpg',
        dollhouseAlt: 'Sand 1101 Blender 3D Dollhouse Cutaway',
        dollhouseCaption:
          'Blender 5.3.0 AgX Punchy 3D Cutaway Dollhouse Perspective — Naval-Blue Mattresses, Proper Entry Hallway, & Recessed Bath A/B',
        polycamTab: 'Polycam Scan (11_21_2026)',
        polycamAlt: 'Sand 1101 Original Polycam X-Ray Scan',
        polycamCaption:
          'Original Polycam 2D X-Ray Wall Trace (11_21_2026.png) — Verified 4-in-a-row bedroom spine!',
        comparisonFile: 'Sand_1101_Comparison_Sheet.jpg',
        comparisonAlt: 'Sand 1101 4-Panel Comparison Sheet',
        comparisonCaption:
          'Cross-Check Verification: Polycam Scan vs Frame 1 (Before) vs Ultra-HD Overhead 3D (After Clean) vs 3D Dollhouse',
        glbFile: 'Sand_1101_Clean.glb',
        dxfFile: 'Sand_1101_2D_Blueprint.dxf',
        eyeViews: [
          {
            file: 'Sand_1101_Eye_Entry_1101.jpg',
            alt: 'Sand 1101 Eye-Level Front Entry Hallway 1-101 View',
            caption: 'Front Entry Hallway (1-101) Approach: Stove/Granite Peninsula (Left) & Bath B Cased Entry (Right)',
          },
          {
            file: 'Sand_1101_Eye_Kitchen_Stove_Microwave.jpg',
            alt: 'Sand 1101 Eye-Level Single-Row Kitchen with Stove and Microwave',
            caption: 'Single-Row Kitchen: Dishwasher → Sink → Stove + Over-Range Microwave (Clear Countertop)',
          },
          {
            file: 'Sand_1101_Eye_Living_Kitchen.jpg',
            alt: 'Sand 1101 Eye-Level Living Room',
            caption: 'Common Living Room: Charcoal Cushioned Sofa, Coffee Table, Media Cart (NO TV)',
          },
          {
            file: 'Sand_1101_Eye_Room_F.jpg',
            alt: 'Sand 1101 Eye-Level Bedroom F',
            caption: 'Room F Standard: Full Bed + Bare Naval-Blue Mattress, Beveled Desk + Coral Chair',
          },
        ],
      }
    : null;

  const isMirrored = room.isMirroredHorizontally;
  const isBefore = previewMode === 'interactive_before';

  useEffect(() => {
    if (!hasVerifiedRenders && (previewMode.startsWith('blender_') || previewMode === 'polycam_xray' || previewMode === 'comparison_sheet')) {
      setPreviewMode('interactive_after');
    }
    if (!hasVerifiedRenders && previewMode === 'interactive_before') {
      setPreviewMode('interactive_after');
    }
    if (hasVerifiedRenders && previewMode === 'suite_3d_placeholder') {
      setPreviewMode('blender_ortho');
    }
  }, [room.id, hasVerifiedRenders, previewMode]);

  const zoneOpacity = (code: string) => {
    if (!activeSubRoomCode) return 1;
    if (activeSubRoomCode === code) return 1;
    if (activeSubRoomCode === 'COMMON' && (code === 'COMMON' || code === 'STUDIO')) return 1;
    return 0.48;
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generationPrompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      setCopiedPrompt(false);
    }
  };

  return (
    <div className="rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border overflow-hidden">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b hairline-border flex flex-wrap items-center justify-between gap-2 bg-[rgb(var(--c-141415))]">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-[rgb(var(--c-f7931a))]" />
          <span className="text-[13px] font-medium text-[rgb(var(--c-ededed))]">
            2D &amp; 3D Spatial Blueprint ({room.building.toUpperCase()} {room.roomNumber})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-[12px] font-mono text-[rgb(var(--c-a1a1a6))] tabular-nums">
          <span>
            {manifest.totalMovablePieces} Movable Pieces ({manifest.bedCount} Beds)
          </span>
          <span>•</span>
          <span>
            {blenderSpecs.totalAreaSqFt} sq ft ({blenderSpecs.totalAreaSqM} m²)
          </span>
          <button
            type="button"
            onClick={handleCopyPrompt}
            className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] border hairline-border text-[rgb(var(--c-e9b44c))] text-[11px] font-mono font-medium transition-colors"
            title="Copy the complete Next-Room Master Kit Prompt pre-filled for this room"
          >
            {copiedPrompt ? <Check className="w-3 h-3 text-[rgb(var(--c-22c55e))]" /> : <Copy className="w-3 h-3" />}
            <span>{copiedPrompt ? 'Copied Master Kit Prompt!' : 'Copy Next-Room Master Kit Prompt'}</span>
          </button>
        </div>
      </div>

      {/* View Switcher Bar */}
      <div className="px-4 py-2.5 bg-[rgb(var(--c-161618))] border-b hairline-border flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-mono text-[rgb(var(--c-85858b))] mr-1">View Mode:</span>
        {[
          ...(renderPack
            ? [
                { id: 'interactive_after', label: `2D Floor Plan (Real Render — ${renderPack.code})` },
                { id: 'interactive_before', label: '2D Plan (Before — As-Scanned)' },
              ]
            : [{ id: 'interactive_after', label: 'Generic Type Sketch (not built yet)' }]),
          ...(renderPack
            ? [
                { id: 'blender_ortho', label: renderPack.overheadTab },
                { id: 'blender_closeup_fix', label: renderPack.closeupTab },
                { id: 'blender_dollhouse', label: 'Blender 3D Dollhouse' },
                { id: 'blender_eye', label: 'Eye-Level 3D Views' },
                ...(TOP_VIEWS[renderPack.code] ? [{ id: 'blender_tops', label: 'Top-Down Room-by-Room' }] : []),
                { id: 'polycam_xray', label: renderPack.polycamTab },
                { id: 'comparison_sheet', label: '4-Panel Comparison' },
              ]
            : [
                { id: 'suite_3d_placeholder', label: 'Type sketch' },
              ]),
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPreviewMode(tab.id as PreviewMode)}
            className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
              previewMode === tab.id
                ? 'bg-[rgb(var(--c-3b82f6))] text-white font-semibold'
                : 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-c7c7cc))] hover:bg-[rgb(var(--c-2e2e32))]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sub-Room Quick Jump Pills above Canvas */}
      <div className="px-4 py-2 bg-[rgb(var(--c-19191b))] border-b hairline-border flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-mono text-[rgb(var(--c-85858b))] mr-1">Zones in {room.roomNumber}:</span>
        {room.subRooms.map((sr) => {
          const m = computeSubRoomMetrics(sr);
          const isHigh = activeSubRoomCode === sr.code;
          return (
            <button
              key={sr.id}
              type="button"
              onClick={() => onSelectSubRoomCode?.(sr.code)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                isHigh
                  ? 'bg-[rgb(var(--c-f7931a))] text-[rgb(var(--c-141415))] font-semibold'
                  : 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-2e2e32))]'
              }`}
            >
              {sr.code}: {m.lenFt}'×{m.widFt}'
            </button>
          );
        })}
      </div>

      {/* Canvas Container */}
      <div className="p-4 sm:p-5 bg-[rgb(var(--c-e9e5e0))] text-[rgb(var(--c-171717))] flex flex-col items-center justify-center relative">
        {previewMode === 'blender_ortho' && renderPack && (
          <div className="w-full max-w-[680px] flex flex-col items-center">
            {isMirrored && room.roomNumber !== renderPack.code && (
              <span className="mb-2 px-2.5 py-0.5 rounded bg-[rgb(var(--c-18181b))] text-[rgb(var(--c-38bdf8))] text-[10px] font-mono font-semibold">
                AUTO FLIP-X MIRRORED FROM MASTER SAND {renderPack.code}
              </span>
            )}
            <img
              src={`${renderPack.dir}/${renderPack.code}.jpg?${renderPack.v}`}
              alt={renderPack.overheadAlt}
              className="w-full max-w-[560px] h-auto rounded-lg border border-[rgb(var(--c-cfc9be))]"
              style={{
                transform: isMirrored && room.roomNumber !== renderPack.code ? 'scaleX(-1)' : undefined,
              }}
            />
            <p className="mt-2 text-[11px] font-mono text-[rgb(var(--c-525252))] text-center">
              {renderPack.overheadCaption}
            </p>
          </div>
        )}

        {previewMode === 'blender_closeup_fix' && renderPack && (
          <div className="w-full max-w-[740px] flex flex-col items-center">
            <img
              src={`${renderPack.dir}/${renderPack.closeupFile}?${renderPack.v}`}
              alt={renderPack.closeupAlt}
              className="w-full h-auto rounded-lg border border-[rgb(var(--c-cfc9be))]"
            />
            <p className="mt-2 text-[11px] font-mono text-[rgb(var(--c-525252))] text-center">
              {renderPack.closeupCaption}
            </p>
          </div>
        )}

        {previewMode === 'blender_dollhouse' && renderPack && (
          <div className="w-full max-w-[680px] flex flex-col items-center">
            <img
              src={`${renderPack.dir}/${renderPack.dollhouseFile}?${renderPack.v}`}
              alt={renderPack.dollhouseAlt}
              className="w-full h-auto rounded-lg border border-[rgb(var(--c-cfc9be))]"
            />
            <p className="mt-2 text-[11px] font-mono text-[rgb(var(--c-525252))] text-center">
              {renderPack.dollhouseCaption}
            </p>
          </div>
        )}

        {previewMode === 'blender_eye' && renderPack && (
          <div className="w-full max-w-[820px] grid grid-cols-1 md:grid-cols-2 gap-3">
            {renderPack.eyeViews.map((ev) => (
              <div key={ev.file} className="flex flex-col items-center">
                <img
                  src={`${renderPack.dir}/${ev.file}?${renderPack.v}`}
                  alt={ev.alt}
                  className="w-full h-auto rounded-lg border border-[rgb(var(--c-cfc9be))]"
                />
                <span className="mt-1.5 text-[11px] font-mono text-[rgb(var(--c-525252))] text-center">
                  {ev.caption}
                </span>
              </div>
            ))}
          </div>
        )}

        {previewMode === 'blender_tops' && renderPack && TOP_VIEWS[renderPack.code] && (
          <div className="w-full grid grid-cols-2 gap-3">
            {TOP_VIEWS[renderPack.code].map(([f, label]) => (
              <figure key={f} className="flex flex-col items-center">
                <img
                  src={`${renderPack.dir}/Sand_${renderPack.code}_Top_${f}.jpg?${renderPack.v}`}
                  alt={`Sand ${renderPack.code} top-down ${label}`}
                  className="w-full h-auto rounded border border-[rgb(var(--c-cfc9be))]"
                  style={{ transform: isMirrored && room.roomNumber !== renderPack.code ? 'scaleX(-1)' : undefined }}
                />
                <figcaption className="mt-1 text-[11px] font-mono text-[rgb(var(--c-525252))]">{label}</figcaption>
              </figure>
            ))}
          </div>
        )}

        {previewMode === 'polycam_xray' && renderPack && (
          <div className="w-full max-w-[680px] flex flex-col items-center">
            <img
              src={`${renderPack.dir}/polycam-blueprint.png?${renderPack.v}`}
              alt={renderPack.polycamAlt}
              className="w-full max-w-[520px] h-auto rounded-lg border border-[rgb(var(--c-cfc9be))] bg-white p-2"
            />
            <p className="mt-2 text-[11px] font-mono text-[rgb(var(--c-525252))] text-center">
              {renderPack.polycamCaption}
            </p>
          </div>
        )}

        {previewMode === 'comparison_sheet' && renderPack && (
          <div className="w-full max-w-[820px] flex flex-col items-center">
            <img
              src={`${renderPack.dir}/${renderPack.comparisonFile}?${renderPack.v}`}
              alt={renderPack.comparisonAlt}
              className="w-full h-auto rounded-lg border border-[rgb(var(--c-cfc9be))]"
            />
            <p className="mt-2 text-[11px] font-mono text-[rgb(var(--c-525252))] text-center">
              {renderPack.comparisonCaption}
            </p>
          </div>
        )}

        {/* 3D SUITE PREVIEW & GENERATION PROMPT PLACEHOLDER FOR ALL UNRENDERED UNITS */}
        {previewMode === 'suite_3d_placeholder' && !hasVerifiedRenders && (
          <div className="w-full max-w-[740px] space-y-4">
            <div className="rounded-lg border border-[rgb(var(--c-cfc9be))] bg-[rgb(var(--c-dcd7ce))] p-3 flex flex-col items-center">
              <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-[12px] text-[rgb(var(--c-44403c))]">
                  No measured model for this room yet. This sketch follows the room type, not a scan.
                </span>
                <span className="text-[11px] font-mono text-[rgb(var(--c-44403c))]">
                  {room.building.toUpperCase()} {room.roomNumber} • {manifest.bedCount} Blue Beds
                </span>
              </div>

              {/* Clean Isometric 3D Dollhouse Placeholder SVG */}
              <svg
                viewBox="0 0 680 390"
                className="w-full h-auto max-h-[360px] select-none"
                style={{ transform: isMirrored ? 'scaleX(-1)' : undefined }}
              >
                <defs>
                  <linearGradient id="wallIsoShade" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#edeae2" />
                    <stop offset="100%" stopColor="#d4cec2" />
                  </linearGradient>
                </defs>
                {/* Isometric Base Shadow */}
                <polygon points="340,56 620,178 340,342 60,178" fill="#bfb8ab" opacity="0.55" />
                {/* Cutaway Gray-Oak LVP Floorplate */}
                <polygon
                  points="340,48 612,170 340,334 68,170"
                  fill="#877c6e"
                  stroke="#1f2937"
                  strokeWidth="6"
                />
                {/* Isometric Back Left Exterior Wall (Extruded Up) */}
                <polygon
                  points="68,170 340,48 340,14 68,136"
                  fill="url(#wallIsoShade)"
                  stroke="#1f2937"
                  strokeWidth="3"
                />
                {/* Isometric Back Right Exterior Wall */}
                <polygon
                  points="340,48 612,170 612,136 340,14"
                  fill="#dfdad0"
                  stroke="#1f2937"
                  strokeWidth="3"
                />
                {/* Center Dividing Spine Wall */}
                <polygon
                  points="204,109 476,252 476,222 204,79"
                  fill="#e5e0d6"
                  stroke="#1f2937"
                  strokeWidth="2.5"
                  opacity="0.92"
                />

                {/* Isometric Vivid SCAD Blue Beds (1 to 4 depending on manifest.bedCount) */}
                {Array.from({ length: Math.min(4, manifest.bedCount) }).map((_, bIdx) => {
                  const positions =
                    manifest.bedCount === 1
                      ? [{ x: 185, y: 145 }]
                      : manifest.bedCount === 2
                      ? [
                          { x: 145, y: 155 },
                          { x: 300, y: 105 },
                        ]
                      : [
                          { x: 140, y: 155 },
                          { x: 225, y: 120 },
                          { x: 320, y: 95 },
                          { x: 405, y: 130 },
                        ];
                  const pos = positions[bIdx] || { x: 180 + bIdx * 55, y: 130 };
                  return (
                    <g key={bIdx} transform={`translate(${pos.x}, ${pos.y})`}>
                      {/* White Bed Platform Frame */}
                      <polygon
                        points="0,16 42,-2 78,16 36,34"
                        fill="#f8fafc"
                        stroke="#64748b"
                        strokeWidth="1.5"
                      />
                      {/* Vivid SCAD Blue Bare Mattress */}
                      <polygon
                        points="4,15 41,-1 74,15 37,31"
                        fill="#2563eb"
                        stroke="#1d4ed8"
                        strokeWidth="1.2"
                      />
                      {/* White Desk + Coral Chair beside bed */}
                      <polygon points="-24,28 -4,19 16,28 -4,37" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
                      <circle cx="8" cy="36" r="6" fill="#d95338" />
                    </g>
                  );
                })}

                {/* Shared Living Couch + Kitchenette / Kitchen Block on Front-Right */}
                {room.hasCouch && (
                  <g transform="translate(300, 215)">
                    <polygon points="0,18 52,-4 76,8 24,30" fill="#334155" stroke="#1e293b" strokeWidth="1.5" />
                    <polygon points="36,38 58,28 74,36 52,46" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
                  </g>
                )}

                {/* Kitchen / Wet-Bar Counter */}
                <g transform="translate(430, 175)">
                  <polygon points="0,14 48,-8 86,10 38,32" fill="#9ca3af" stroke="#4b5563" strokeWidth="1.5" />
                  <polygon points="10,12 28,4 44,11 26,19" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
                </g>

                {/* Cutaway Top Wall Caps on Front Edges */}
                <line x1="68" y1="170" x2="340" y2="334" stroke="#1f2937" strokeWidth="5" />
                <line x1="340" y1="334" x2="612" y2="170" stroke="#1f2937" strokeWidth="5" />

                <rect x="190" y="348" width="300" height="26" rx="4" fill="#18181b" fillOpacity="0.88" />
                <text x="340" y="365" textAnchor="middle" fontSize="11" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                  {room.building.toUpperCase()} {room.roomNumber} • {manifest.bedCount} BEDS • {manifest.bathroomCount} BATH
                </text>
              </svg>
            </div>

            {/* Copyable 3D Generation Prompt Card */}
            <div className="rounded-lg border border-[rgb(var(--c-bdb6a8))] bg-[rgb(var(--c-19191b))] text-[rgb(var(--c-ededed))] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-[rgb(var(--c-f7931a))] font-semibold">
                  READY-TO-RUN BLENDER / 3D GENERATION PROMPT FOR {room.building.toUpperCase()} {room.roomNumber}
                </span>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="px-2.5 py-1 rounded bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] border hairline-border text-[11px] font-mono text-[rgb(var(--c-ededed))] inline-flex items-center gap-1.5"
                >
                  {copiedPrompt ? <Check className="w-3.5 h-3.5 text-[rgb(var(--c-22c55e))]" /> : <Copy className="w-3.5 h-3.5 text-[rgb(var(--c-38bdf8))]" />}
                  <span>{copiedPrompt ? 'Copied!' : 'Copy 3D Prompt'}</span>
                </button>
              </div>
              <pre className="text-[11px] font-mono text-[rgb(var(--c-c7c7cc))] whitespace-pre-wrap bg-[rgb(var(--c-141415))] p-3 rounded border hairline-border leading-relaxed">
                {generationPrompt}
              </pre>
            </div>
          </div>
        )}

        {(previewMode === 'interactive_after' || previewMode === 'interactive_before') && renderPack && (
          <div className="w-full max-w-[680px] flex flex-col items-center">
            {room.roomNumber !== renderPack.code && (
              <span className="mb-2 px-2.5 py-0.5 rounded bg-[rgb(var(--c-18181b))] text-[rgb(var(--c-38bdf8))] text-[10px] font-mono font-semibold">
                {isMirrored ? `FLIP-X MIRROR OF MASTER SAND ${renderPack.code}` : `SAME LAYOUT AS MASTER SAND ${renderPack.code}`} — VERIFY ON SITE
              </span>
            )}
            <img
              src={`${renderPack.dir}/Sand_${renderPack.code}_${isBefore ? 'TopDown_Before' : 'Ortho_2D'}.jpg?${renderPack.v}`}
              alt={`Sand ${renderPack.code} ${isBefore ? 'as-scanned' : 'clean'} 2D floor plan`}
              className="w-full max-w-[560px] h-auto rounded-lg border border-[rgb(var(--c-cfc9be))]"
              style={{ transform: isMirrored && room.roomNumber !== renderPack.code ? 'scaleX(-1)' : undefined }}
            />
            <p className="mt-2 text-[11px] font-mono text-[rgb(var(--c-525252))] text-center">
              Real Blender 2D render of master Sand {renderPack.code} ({isBefore ? 'before furniture clean-up' : 'clean standard'}).
            </p>
          </div>
        )}

        {(previewMode === 'interactive_after' || previewMode === 'interactive_before') && !renderPack && (
          <div className="w-full max-w-[680px]">
            <p className="mb-2 text-[12px] text-[rgb(var(--c-44403c))] text-center">
              Sketch of the {room.archetype.replace(/_/g, ' ')} type. It is not this room’s measured layout.
            </p>
            {hasVerified1102Renders ? (
              /* TRUE FIELD-VERIFIED SAND 1102 1BR CORNER FLOOR PLAN (20'1" W × 25'9" L — Exact Match to 1102.jpg, Sand_1102_TopDown_Before.jpg, & Polycam Scan) */
              <svg
                viewBox="0 0 560 700"
                className="w-full h-auto max-h-[640px] select-none"
              >
                {/* Exterior Shell & Wide-Plank Walnut-Oak Floorplate */}
                <rect x="35" y="36" width="490" height="628" fill="#8b6b4a" stroke="#2c3038" strokeWidth="10" />
                {/* Vertical N-S Wood Plank Lines */}
                {Array.from({ length: 24 }).map((_, idx) => (
                  <line
                    key={idx}
                    x1={52 + idx * 19}
                    y1="41"
                    x2={52 + idx * 19}
                    y2="659"
                    stroke="#6f5236"
                    strokeWidth="0.9"
                    opacity="0.45"
                  />
                ))}

                {/* NW Structural Corner Pillar Bump-Out (24" × 24") */}
                <rect x="40" y="41" width="52" height="52" fill="#d8d2c7" stroke="#2c3038" strokeWidth="5" />

                {/* Central N-S Spine Wall separating NW Living Den from NE Bedroom -1 */}
                <line x1="283" y1="36" x2="283" y2="344" stroke="#2c3038" strokeWidth="8" />
                {/* Mid E-W Partition Wall between NW Living / Bath & NE Bedroom / Dining */}
                <line x1="35" y1="344" x2="200" y2="344" stroke="#2c3038" strokeWidth="8" />
                <line x1="278" y1="344" x2="300" y2="344" stroke="#2c3038" strokeWidth="8" />
                <line x1="372" y1="344" x2="525" y2="344" stroke="#2c3038" strokeWidth="8" />

                {/* SW TWO-ZONE BATHROOM (BATH-1: Double Vanity Vestibule + Wet Room w/ Toilet & 60"×32" Bathtub) */}
                <g opacity={zoneOpacity('BATH-1')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('BATH-1')}>
                  {/* Warm Stone-Taupe Bathroom Floor */}
                  <rect x="40" y="348" width="138" height="311" fill="#bfb6a6" />
                  {Array.from({ length: 7 }).map((_, idx) => (
                    <line key={`bh-${idx}`} x1="40" y1={388 + idx * 42} x2="178" y2={388 + idx * 42} stroke="#a69c8b" strokeWidth="0.9" opacity="0.6" />
                  ))}
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <line key={`bv-${idx}`} x1={76 + idx * 36} y1="348" x2={76 + idx * 36} y2="659" stroke="#a69c8b" strokeWidth="0.9" opacity="0.6" />
                  ))}
                  {/* Bath East Divider Wall (open cased vestibule y=352..456, enclosed wet room y=456..659) */}
                  <line x1="178" y1="344" x2="178" y2="394" stroke="#2c3038" strokeWidth="8" />
                  <line x1="178" y1="454" x2="178" y2="664" stroke="#2c3038" strokeWidth="8" />
                  {/* Linen / Wet-Room West Divider Stub Wall */}
                  <line x1="35" y1="468" x2="112" y2="468" stroke="#2c3038" strokeWidth="8" />
                  {/* Wet Room Inward-Swinging Door */}
                  <line x1="174" y1="468" x2="124" y2="522" stroke="#f8fafc" strokeWidth="4" />
                  <path d="M 114 468 A 60 60 0 0 0 124 522" fill="none" stroke="#64748b" strokeWidth="1.2" strokeDasharray="3 2" />

                  {/* 59" Cultured-Marble Double-Sink Vanity along North Wall */}
                  <rect x="44" y="350" width="128" height="44" fill="#dcd9d4" stroke="#7a7e82" strokeWidth="1.5" />
                  <circle cx="80" cy="372" r="14" fill="#ffffff" stroke="#85858b" strokeWidth="1.4" />
                  <circle cx="80" cy="372" r="10" fill="#cbd5e1" />
                  <circle cx="138" cy="372" r="14" fill="#ffffff" stroke="#85858b" strokeWidth="1.4" />
                  <circle cx="138" cy="372" r="10" fill="#cbd5e1" />

                  {/* Porcelain Toilet on West Wall of Wet Room */}
                  <rect x="44" y="494" width="16" height="34" rx="2" fill="#ffffff" stroke="#85858b" strokeWidth="1.4" />
                  <ellipse cx="76" cy="511" rx="15" ry="12" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
                  <ellipse cx="78" cy="511" rx="9" ry="7" fill="#cbd5e1" />

                  {/* Full-Width 60"×32" Alcove Bathtub / Shower Combo along South Wall */}
                  <rect x="42" y="576" width="132" height="80" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                  <rect x="52" y="586" width="112" height="60" rx="6" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.4" />
                  <circle cx="150" cy="616" r="4" fill="#64748b" />

                  <rect x="64" y="424" width="84" height="18" rx="3" fill="#18181b" fillOpacity="0.84" />
                  <text x="106" y="436" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    BATH-1 (TUB)
                  </text>
                </g>

                {/* NW LIVING & STUDY DEN (COMMON) */}
                <g opacity={zoneOpacity('COMMON')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('COMMON')}>
                  {/* North Living Window */}
                  <rect x="148" y="31" width="76" height="10" fill="#bae6fd" stroke="#475569" strokeWidth="1.5" />

                  {/* SW Study Desk Alcove Nib Wall + White Desk (48"×24") + Coral Chair */}
                  <line x1="178" y1="264" x2="178" y2="344" stroke="#2c3038" strokeWidth="8" />
                  <rect x="86" y="294" width="78" height="42" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.6" />
                  <g transform={isBefore ? 'rotate(-10 125 278)' : undefined}>
                    <rect x="108" y="264" width="34" height="26" rx="4" fill="#d95338" stroke="#9a3412" strokeWidth="1.2" />
                  </g>

                  {/* 52" 2-Seat Charcoal Loveseat against East Spine Wall */}
                  <g transform={isBefore ? 'translate(0, -10)' : undefined}>
                    <rect x="224" y="114" width="52" height="104" rx="4" fill="#334155" stroke="#1e293b" strokeWidth="1.8" />
                    <rect x="226" y="122" width="36" height="42" rx="2" fill="#475569" stroke="#1e293b" strokeWidth="1" />
                    <rect x="226" y="168" width="36" height="42" rx="2" fill="#475569" stroke="#1e293b" strokeWidth="1" />
                  </g>

                  {/* Clean Standard (!isBefore): Coffee Table & 2-Tier Media Stand in NW Living Den */}
                  {!isBefore && (
                    <>
                      <rect x="160" y="132" width="42" height="68" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.6" />
                      <rect x="46" y="106" width="36" height="118" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.6" />
                    </>
                  )}

                  <rect x="86" y="232" width="136" height="18" rx="4" fill="#18181b" fillOpacity="0.84" />
                  <text x="154" y="244" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    LIVING &amp; STUDY DEN
                  </text>
                </g>

                {/* NE CORNER BEDROOM -1 (Twin XL Bare Naval-Blue Mattress + Dual Windows + South Closet) */}
                <g opacity={zoneOpacity('-1')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('-1')}>
                  {/* Corner Dual Windows (North + East) */}
                  <rect x="330" y="31" width="74" height="10" fill="#bae6fd" stroke="#475569" strokeWidth="1.5" />
                  <rect x="520" y="108" width="10" height="106" fill="#bae6fd" stroke="#475569" strokeWidth="1.5" />

                  {/* Twin XL Bed (38.5"×84.5" White Frame / 36"×80" Deep Naval-Blue Bare Mattress) */}
                  <rect x="424" y="48" width="84" height="178" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                  <rect x="430" y="54" width="72" height="164" rx="2" fill="#1e3a8a" stroke="#172554" strokeWidth="1.2" />

                  {/* 2-Drawer White Nightstand / Underbed Dresser along North Wall */}
                  <rect x="366" y="48" width="46" height="50" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.6" />

                  {/* As-Scanned (isBefore): Resident moved Media Stand & Coffee Table inside Bedroom -1 */}
                  {isBefore && (
                    <>
                      <rect x="292" y="106" width="36" height="118" rx="2" fill="#f8fafc" stroke="#f7931a" strokeWidth="1.8" />
                      <rect x="344" y="138" width="42" height="68" rx="3" fill="#f8fafc" stroke="#f7931a" strokeWidth="1.8" />
                    </>
                  )}

                  {/* South Open Wire-Shelf Closet Alcove */}
                  <line x1="382" y1="274" x2="382" y2="344" stroke="#2c3038" strokeWidth="8" />
                  <rect x="386" y="294" width="132" height="44" fill="#cbd5e1" fillOpacity="0.72" stroke="#64748b" strokeWidth="1.4" />
                  <text x="452" y="320" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#1e293b" fontWeight="700">
                    CLOSET
                  </text>

                  {/* Bedroom Inward-Swinging Door */}
                  <line x1="296" y1="340" x2="344" y2="282" stroke="#f8fafc" strokeWidth="4" />
                  <path d="M 366 340 A 70 70 0 0 0 344 282" fill="none" stroke="#e2e8f0" strokeWidth="1.2" strokeDasharray="3 2" />

                  <rect x="314" y="242" width="114" height="18" rx="4" fill="#18181b" fillOpacity="0.84" />
                  <text x="371" y="254" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    BEDROOM -1 (TXL)
                  </text>
                </g>

                {/* SE DINING FOYER, RECESSED ENTRY 1102, & SOUTH SINGLE-ROW KITCHEN (COMMON) */}
                <g opacity={zoneOpacity('COMMON')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('COMMON')}>
                  {/* Double-Wide East Dining Window */}
                  <rect x="520" y="396" width="10" height="148" fill="#bae6fd" stroke="#475569" strokeWidth="1.5" />

                  {/* 26" Square White Pedestal Bistro Table + 2 Coral Chairs */}
                  {isBefore ? (
                    <g>
                      <rect x="394" y="408" width="52" height="52" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.6" />
                      <rect x="404" y="376" width="32" height="28" rx="4" fill="#d95338" stroke="#9a3412" strokeWidth="1.2" />
                      <rect x="448" y="418" width="28" height="32" rx="4" fill="#d95338" stroke="#9a3412" strokeWidth="1.2" />
                    </g>
                  ) : (
                    <g>
                      <rect x="392" y="410" width="52" height="52" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.6" />
                      <rect x="402" y="378" width="32" height="28" rx="4" fill="#d95338" stroke="#9a3412" strokeWidth="1.2" />
                      <rect x="402" y="466" width="32" height="28" rx="4" fill="#d95338" stroke="#9a3412" strokeWidth="1.2" />
                    </g>
                  )}

                  {/* South Single-Row Kitchen (West -> East: Single Sink + Granite -> 24" DW -> 30" Stove/Micro -> 27" Fridge) */}
                  <rect x="284" y="594" width="114" height="62" fill="#a8a29e" stroke="#475569" strokeWidth="1.6" />
                  {/* Single-Basin Stainless Sink */}
                  <rect x="294" y="604" width="48" height="38" rx="2" fill="#475569" stroke="#e2e8f0" strokeWidth="2" />
                  <circle cx="318" cy="623" r="3.5" fill="#cbd5e1" />
                  {/* 24" Dishwasher section line */}
                  <line x1="350" y1="594" x2="350" y2="656" stroke="#64748b" strokeWidth="1" strokeDasharray="3 2" />
                  {/* 30" 4-Burner White Stove + Over-Range Microwave */}
                  <rect x="398" y="594" width="60" height="62" fill="#f8fafc" stroke="#64748b" strokeWidth="1.6" />
                  <circle cx="414" cy="612" r="7" fill="#1e293b" />
                  <circle cx="442" cy="612" r="7" fill="#1e293b" />
                  <circle cx="414" cy="638" r="7" fill="#1e293b" />
                  <circle cx="442" cy="638" r="7" fill="#1e293b" />
                  {/* 27" White Top-Freezer Refrigerator in SE Corner */}
                  <rect x="458" y="588" width="58" height="68" rx="2" fill="#f8fafc" stroke="#64748b" strokeWidth="1.8" />

                  <rect x="296" y="566" width="194" height="18" rx="4" fill="#18181b" fillOpacity="0.84" />
                  <text x="393" y="578" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    SOUTH KITCHEN ROW (NO PENDANTS)
                  </text>

                  {/* Recessed South Front Entry Door (1102) */}
                  <rect x="186" y="657" width="84" height="12" fill="#8b6b4a" />
                  <line x1="270" y1="658" x2="236" y2="594" stroke="#f8fafc" strokeWidth="4" />
                  <path d="M 192 658 A 76 76 0 0 1 236 594" fill="none" stroke="#e2e8f0" strokeWidth="1.2" strokeDasharray="3 2" />
                  <rect x="192" y="632" width="76" height="17" rx="3" fill="#18181b" fillOpacity="0.86" />
                  <text x="230" y="644" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#38bdf8" fontWeight="700">
                    ENTRY 1102
                  </text>
                </g>
              </svg>
            ) : hasVerified1103Renders ? (
              /* TRUE-SCALE SAND 1103 (SAND_4BR_INLINE — 52 UNITS) — Left Wing: NW Bath B, Living/Dining (Sofa + Armchair + 60" Table), Recessed West Entry, 2-Wall Galley Kitchen + 2 Lime Bar Stools, SW Bath A; Right Wing: 4 Stacked East Bedrooms (F, E, D, C) */
              <svg
                viewBox="0 0 560 780"
                className="w-full h-auto max-h-[680px] select-none"
                style={{
                  transform: isMirrored ? 'scaleX(-1)' : undefined,
                }}
              >
                {/* Main Floorplate (Warm Walnut-Oak LVP) */}
                <rect x="50" y="30" width="460" height="720" fill="#8b6b4a" stroke="#2c3038" strokeWidth="9" />

                {/* Subtle Vertical N-S Wide-Plank Wood Flooring */}
                {Array.from({ length: 23 }).map((_, idx) => (
                  <line
                    key={`p1103-${idx}`}
                    x1={64 + idx * 19}
                    y1="35"
                    x2={64 + idx * 19}
                    y2="745"
                    stroke="#6f5236"
                    strokeWidth="0.9"
                    opacity="0.45"
                  />
                ))}

                {/* Central N-S Spine Wall separating Left Wing from 4 Stacked East Bedrooms (F, E, D, C) */}
                <line x1="278" y1="30" x2="278" y2="750" stroke="#2c3038" strokeWidth="8" />

                {/* NW BATHROOM B (BATH-2: Exact Mirror of Bath A — 82px Wall-to-Wall Shower Wet Room + 89px Vertical East Vanity Corridor) */}
                <g opacity={zoneOpacity('BATH-2')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('BATH-2')}>
                  <rect x="55" y="35" width="129" height="82" fill="#bfb6a6" />
                  <rect x="184" y="35" width="90" height="89" fill="#bfb6a6" />
                  <line x1="50" y1="118" x2="186" y2="118" stroke="#2c3038" strokeWidth="8" />
                  {/* Vertical divider between tight West Wet Room and East Vanity Corridor */}
                  <line x1="184" y1="30" x2="184" y2="54" stroke="#2c3038" strokeWidth="7" />
                  <line x1="184" y1="98" x2="184" y2="120" stroke="#2c3038" strokeWidth="7" />
                  <line x1="184" y1="96" x2="158" y2="74" stroke="#f8fafc" strokeWidth="3.5" />
                  {/* 58" Walk-In Shower spanning FULL West Wet Room height (ZERO side gaps!) */}
                  <rect x="57" y="37" width="48" height="77" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                  <rect x="62" y="42" width="38" height="67" rx="3" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
                  <circle cx="81" cy="75" r="3" fill="#64748b" />
                  {/* Porcelain Toilet on North Wall */}
                  <rect x="128" y="38" width="24" height="13" rx="2" fill="#ffffff" stroke="#85858b" strokeWidth="1.3" />
                  <ellipse cx="140" cy="63" rx="11" ry="13" fill="#ffffff" stroke="#85858b" strokeWidth="1.4" />
                  {/* 59" Double-Sink Vanity running NORTH-SOUTH along East Spine Wall facing West */}
                  <rect x="242" y="40" width="30" height="80" fill="#dcd9d4" stroke="#7a7e82" strokeWidth="1.4" />
                  <circle cx="257" cy="62" r="9" fill="#ffffff" stroke="#85858b" strokeWidth="1.3" />
                  <circle cx="257" cy="98" r="9" fill="#ffffff" stroke="#85858b" strokeWidth="1.3" />
                  <rect x="188" y="102" width="52" height="16" rx="3" fill="#18181b" fillOpacity="0.86" />
                  <text x="214" y="113" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    BATH-B
                  </text>
                </g>

                {/* CENTRAL LIVING & DINING ROOM (COMMON — 148.5" Wide) */}
                <g opacity={zoneOpacity('COMMON')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('COMMON')}>
                  {/* 1-Seat Charcoal Armchair (NW Living) */}
                  <g transform={isBefore ? 'rotate(12 88 205)' : undefined}>
                    <rect x="64" y="182" width="48" height="48" rx="4" fill="#334155" stroke="#1e293b" strokeWidth="1.6" />
                    <rect x="74" y="188" width="32" height="36" rx="2" fill="#475569" stroke="#1e293b" strokeWidth="1" />
                  </g>
                  {/* 3-Seat Charcoal Sofa (West Wall) */}
                  <rect x="64" y="246" width="52" height="118" rx="4" fill="#334155" stroke="#1e293b" strokeWidth="1.8" />
                  <rect x="76" y="252" width="36" height="33" rx="2" fill="#475569" stroke="#1e293b" strokeWidth="1" />
                  <rect x="76" y="288" width="36" height="33" rx="2" fill="#475569" stroke="#1e293b" strokeWidth="1" />
                  <rect x="76" y="324" width="36" height="33" rx="2" fill="#475569" stroke="#1e293b" strokeWidth="1" />
                  {/* Coffee Table + 2-Tier White Media Stand (NO TV) */}
                  <rect x="128" y="274" width="36" height="62" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.4" />
                  <rect x="64" y="374" width="34" height="50" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />

                  {/* 60"×30" White Dining Table + 4 Coral Chairs centered West of spine walkway (clear of all bedroom doors!) */}
                  <rect x="170" y="346" width="44" height="82" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                  {[358, 398].map((cy, i) => (
                    <g key={`dch-${i}`}>
                      <rect x="148" y={cy} width="18" height="22" rx="4" fill="#d95338" stroke="#9a3412" strokeWidth="1.1" />
                      <rect x="218" y={cy} width="18" height="22" rx="4" fill="#d95338" stroke="#9a3412" strokeWidth="1.1" />
                    </g>
                  ))}

                  <rect x="94" y="346" width="136" height="18" rx="4" fill="#18181b" fillOpacity="0.84" />
                  <text x="162" y="358" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    LIVING &amp; DINING (148.5&quot; W)
                  </text>

                  {/* Recessed West Entry Door (1-103) directly North of Kitchen Peninsula */}
                  <rect x="44" y="432" width="12" height="52" fill="#8b6b4a" />
                  <line x1="52" y1="434" x2="96" y2="458" stroke="#f8fafc" strokeWidth="4" />
                  <rect x="58" y="440" width="76" height="17" rx="3" fill="#18181b" fillOpacity="0.88" />
                  <text x="96" y="452" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#38bdf8" fontWeight="700">
                    ENTRY {room.roomNumber}
                  </text>

                  {/* 2-WALL GALLEY / PENINSULA KITCHEN + 2 LIME-YELLOW BAR STOOLS */}
                  {/* 2 Lime-Yellow / Chartreuse SCAD Bar Stools along North Peninsula Overhang */}
                  <circle cx="116" cy="478" r="11" fill="#a3b13b" stroke="#4d5c16" strokeWidth="1.6" />
                  <circle cx="170" cy="478" r="11" fill="#a3b13b" stroke="#4d5c16" strokeWidth="1.6" />

                  {/* North Granite Peninsula Bar (Sink + 24" DW) */}
                  <rect x="55" y="492" width="166" height="36" fill="#6b7280" stroke="#374151" strokeWidth="1.6" />
                  <rect x="86" y="498" width="44" height="24" rx="2" fill="#e2e8f0" stroke="#475569" strokeWidth="1.2" />
                  <line x1="108" y1="498" x2="108" y2="522" stroke="#64748b" strokeWidth="1" />
                  <rect x="138" y="520" width="38" height="8" fill="#f8fafc" stroke="#64748b" strokeWidth="1" />

                  {/* South Galley Back Wall — FLUSH against Bath A Wet Room North wall (ZERO void!) */}
                  <rect x="55" y="618" width="42" height="38" fill="#6b7280" stroke="#374151" strokeWidth="1.4" />
                  <rect x="98" y="618" width="48" height="38" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
                  <circle cx="112" cy="630" r="5" fill="#1e293b" />
                  <circle cx="132" cy="630" r="5" fill="#1e293b" />
                  <circle cx="112" cy="645" r="5" fill="#1e293b" />
                  <circle cx="132" cy="645" r="5" fill="#1e293b" />
                  <rect x="147" y="618" width="18" height="38" fill="#6b7280" stroke="#374151" strokeWidth="1.3" />
                  <rect x="168" y="614" width="46" height="42" rx="2" fill="#f8fafc" stroke="#64748b" strokeWidth="1.6" />

                  <rect x="66" y="574" width="154" height="17" rx="3" fill="#18181b" fillOpacity="0.86" />
                  <text x="143" y="586" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    GALLEY KITCHEN + 2 STOOLS
                  </text>
                </g>

                {/* SW BATHROOM A (BATH-1: Flush Shared Wall with Kitchen + Tight Wall-to-Wall 58" Shower + Vertical East Vanity) */}
                <g opacity={zoneOpacity('BATH-1')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('BATH-1')}>
                  <rect x="55" y="663" width="129" height="82" fill="#bfb6a6" />
                  <rect x="184" y="656" width="90" height="89" fill="#bfb6a6" />
                  <line x1="50" y1="660" x2="216" y2="660" stroke="#2c3038" strokeWidth="8" />
                  {/* Vertical divider between tight West Wet Room and East Vanity Corridor */}
                  <line x1="184" y1="660" x2="184" y2="682" stroke="#2c3038" strokeWidth="7" />
                  <line x1="184" y1="726" x2="184" y2="750" stroke="#2c3038" strokeWidth="7" />
                  <line x1="184" y1="684" x2="158" y2="706" stroke="#f8fafc" strokeWidth="3.5" />
                  {/* 59" Double-Sink Vanity running NORTH-SOUTH along East Spine Wall facing West */}
                  <rect x="242" y="660" width="30" height="80" fill="#dcd9d4" stroke="#7a7e82" strokeWidth="1.4" />
                  <circle cx="257" cy="682" r="9" fill="#ffffff" stroke="#85858b" strokeWidth="1.3" />
                  <circle cx="257" cy="718" r="9" fill="#ffffff" stroke="#85858b" strokeWidth="1.3" />
                  {/* 58" Walk-In Shower spanning FULL West Wet Room height (ZERO side gaps!) */}
                  <rect x="57" y="666" width="48" height="77" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                  <rect x="62" y="671" width="38" height="67" rx="3" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.2" />
                  <circle cx="81" cy="705" r="3" fill="#64748b" />
                  {/* Porcelain Toilet on South Wall */}
                  <rect x="128" y="728" width="24" height="13" rx="2" fill="#ffffff" stroke="#85858b" strokeWidth="1.3" />
                  <ellipse cx="140" cy="715" rx="11" ry="13" fill="#ffffff" stroke="#85858b" strokeWidth="1.4" />
                  <rect x="188" y="662" width="52" height="16" rx="3" fill="#18181b" fillOpacity="0.86" />
                  <text x="214" y="673" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    BATH-A
                  </text>
                </g>

                {/* RIGHT WING: 4 STACKED EAST SINGLE-WINDOW BEDROOMS (F & E South Door / North Closet so F never opens behind Bath B vanity; D & C North Door / South Closet) */}
                {[
                  { code: 'F', y0: 30, y1: 210, mirrored: true },
                  { code: 'E', y0: 210, y1: 390, mirrored: true },
                  { code: 'D', y0: 390, y1: 570, mirrored: false },
                  { code: 'C', y0: 570, y1: 750, mirrored: false },
                ].map((bed, bIdx) => (
                  <g
                    key={bed.code}
                    opacity={zoneOpacity(bed.code)}
                    className="cursor-pointer"
                    onClick={() => onSelectSubRoomCode?.(bed.code)}
                  >
                    {/* Divider Wall between bedrooms */}
                    {bIdx > 0 && <line x1="278" y1={bed.y0} x2="510" y2={bed.y0} stroke="#2c3038" strokeWidth="7" />}
                    {/* Single East Window (37.5"×58.5") */}
                    <rect x="505" y={bed.y0 + 62} width="10" height="56" fill="#bae6fd" stroke="#475569" strokeWidth="1.4" />
                    {/* 68"×30" Open Wire-Shelf Closet Alcove along Spine Wall (F/D/C South; E Mirrored North!) */}
                    {bed.mirrored ? (
                      <>
                        <rect x="282" y={bed.y0 + 10} width="38" height="82" fill="#cbd5e1" fillOpacity="0.45" stroke="#64748b" strokeWidth="1.2" strokeDasharray="3 2" />
                        <line x1="278" y1={bed.y0 + 94} x2="322" y2={bed.y0 + 94} stroke="#2c3038" strokeWidth="6" />
                        {/* Bed North (headboard East) */}
                        <rect x="378" y={bed.y0 + 14} width="122" height="82" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                        <rect x="384" y={bed.y0 + 20} width="110" height="70" rx="2" fill="#1e3a8a" stroke="#172554" strokeWidth="1.2" />
                        {/* Desk South */}
                        <rect x="404" y={bed.y0 + 126} width="76" height="38" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                        <rect x="428" y={bed.y0 + 100} width="26" height="24" rx="4" fill="#d95338" stroke="#9a3412" strokeWidth="1.1" />
                      </>
                    ) : (
                      <>
                        <rect x="282" y={bed.y1 - 92} width="38" height="82" fill="#cbd5e1" fillOpacity="0.45" stroke="#64748b" strokeWidth="1.2" strokeDasharray="3 2" />
                        <line x1="278" y1={bed.y1 - 94} x2="322" y2={bed.y1 - 94} stroke="#2c3038" strokeWidth="6" />
                        {/* Bed South (headboard East for D/F) */}
                        <rect x="378" y={bed.y1 - 96} width="122" height="82" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                        <rect x="384" y={bed.y1 - 90} width="110" height="70" rx="2" fill="#1e3a8a" stroke="#172554" strokeWidth="1.2" />
                        {/* Desk North */}
                        <rect x="404" y={bed.y0 + 16} width="76" height="38" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                        <rect x="428" y={bed.y0 + 56} width="26" height="24" rx="4" fill="#d95338" stroke="#9a3412" strokeWidth="1.1" />
                      </>
                    )}
                    {/* Bedroom Badge */}
                    <rect x="292" y={bed.y0 + 82} width="64" height="17" rx="3" fill="#18181b" fillOpacity="0.86" />
                    <text x="324" y={bed.y0 + 94} textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                      BED {bed.code}
                    </text>
                  </g>
                ))}
              </svg>
            ) : isInline4BR ? (
              /* TRUE INLINE 4-BEDROOM SAND 1101 BLUEPRINT — Proper Protruding 1-101 East Entry Hallway Behind Stove/Counter Before Bath B + Rich Dark-Blue Mattresses + Clear Counter */
              <svg
                viewBox="0 0 600 720"
                className="w-full h-auto max-h-[640px] select-none"
                style={{
                  transform: isMirrored ? 'scaleX(-1)' : undefined,
                }}
              >
                {/* Floorplate Base (Gray-Oak LVP) */}
                <rect x="40" y="30" width="440" height="660" fill="#7d7265" stroke="#2c3038" strokeWidth="8" />
                {/* Proper Protruding East Entry Hallway (x=476..574, y=228..296, Aligned with Kitchen Walkway, South of Bath B!) */}
                <rect x="476" y="228" width="98" height="68" fill="#7d7265" stroke="#2c3038" strokeWidth="8" />
                {/* Seamless LVP floor opening from East Hallway into Apartment */}
                <rect x="470" y="232" width="14" height="58" fill="#7d7265" />

                {/* Subtle Wood Plank Texture Lines */}
                {Array.from({ length: 28 }).map((_, idx) => (
                  <line
                    key={idx}
                    x1="44"
                    y1={46 + idx * 23}
                    x2="476"
                    y2={46 + idx * 23}
                    stroke="#61584d"
                    strokeWidth="0.9"
                    opacity="0.45"
                  />
                ))}

                {/* Central N-S Spine Wall separating Bedrooms C/D/E/F (Left) from Right Wing */}
                <line x1="255" y1="30" x2="255" y2="690" stroke="#2c3038" strokeWidth="7" />

                {/* BATHROOM A & BATHROOM B (Shifted slightly North to y=34..228 so Entry Walkway aligns cleanly y=232..292!) */}
                <g opacity={zoneOpacity('BATH-1')}>
                  <rect
                    x="258"
                    y="34"
                    width="124"
                    height="194"
                    fill="#7d7265"
                    className="cursor-pointer"
                    onClick={() => onSelectSubRoomCode?.('BATH-1')}
                  />
                  {/* Dividing Wall Wet Room (No extra vertical partition!) */}
                  <line x1="308" y1="126" x2="382" y2="126" stroke="#2c3038" strokeWidth="6" />
                  {/* Interior 34" Door Leaf + Swing Arc */}
                  <line x1="262" y1="126" x2="294" y2="100" stroke="#f8fafc" strokeWidth="3" />
                  <path d="M 304 126 A 40 40 0 0 0 294 100" fill="none" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3 2" />
                  {/* Double-Sink 59" Vanity along Bath A East Wall facing Room F */}
                  <rect x="352" y="136" width="28" height="84" fill="#d8d6d2" stroke="#7a7e82" strokeWidth="1.5" />
                  <ellipse cx="366" cy="158" rx="7" ry="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  <ellipse cx="366" cy="198" rx="7" ry="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  {/* Full-Width Wet Room: Toilet NW + Walk-In Shower along East Wall */}
                  <rect x="275" y="38" width="20" height="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  <ellipse cx="285" cy="56" rx="9" ry="11" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
                  <rect x="338" y="38" width="41" height="74" fill="#f7f7f7" stroke="#9e988e" strokeWidth="1.5" />
                  <rect x="312" y="166" width="38" height="18" rx="3" fill="#18181b" fillOpacity="0.72" />
                  <text x="331" y="178" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#e9b44c" fontWeight="700">BATH A</text>
                </g>

                <g opacity={zoneOpacity('BATH-2')}>
                  {/* Dividing Wall between A and B */}
                  <line x1="382" y1="30" x2="382" y2="230" stroke="#2c3038" strokeWidth="7" />
                  <rect
                    x="385"
                    y="34"
                    width="91"
                    height="194"
                    fill="#7d7265"
                    className="cursor-pointer"
                    onClick={() => onSelectSubRoomCode?.('BATH-2')}
                  />
                  {/* Wet Room Wall + Door */}
                  <line x1="422" y1="126" x2="476" y2="126" stroke="#2c3038" strokeWidth="6" />
                  <line x1="389" y1="126" x2="415" y2="102" stroke="#f8fafc" strokeWidth="3" />
                  {/* Solid Mid Pier (Vanity backing + AC Grille) + Open Bath B Cased Opening + Short East Entryway Pier */}
                  <line x1="315" y1="228" x2="396" y2="228" stroke="#2c3038" strokeWidth="6" />
                  <line x1="448" y1="228" x2="478" y2="228" stroke="#2c3038" strokeWidth="6" />
                  {/* Double-Sink 59" Vanity along Bath B East Wall */}
                  <rect x="446" y="136" width="28" height="84" fill="#d8d6d2" stroke="#7a7e82" strokeWidth="1.5" />
                  <ellipse cx="460" cy="158" rx="7" ry="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  <ellipse cx="460" cy="198" rx="7" ry="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  {/* Full-Width Walk-In Shower across North wall + Toilet on East wall */}
                  <rect x="387" y="38" width="87" height="44" fill="#f7f7f7" stroke="#9e988e" strokeWidth="1.5" />
                  <rect x="463" y="90" width="10" height="18" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  <ellipse cx="454" cy="99" rx="10" ry="8" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
                  <rect x="404" y="166" width="38" height="18" rx="3" fill="#18181b" fillOpacity="0.72" />
                  <text x="423" y="178" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#e9b44c" fontWeight="700">BATH B</text>
                </g>

                {/* PROPER EAST ENTRY HALLWAY (1-101 DOOR AT EAST END SWINGING INWARD ALONG KITCHEN WALKWAY) */}
                <g>
                  <rect x="570" y="236" width="9" height="48" fill="#7d7265" />
                  <line x1="572" y1="286" x2="528" y2="274" stroke="#f8fafc" strokeWidth="3.5" />
                  <path d="M 572 238 A 46 46 0 0 0 528 274" fill="none" stroke="#cbd5e1" strokeWidth="1.2" strokeDasharray="3 2" />
                  <rect x="488" y="248" width="76" height="17" rx="3" fill="#18181b" fillOpacity="0.82" />
                  <text x="526" y="260" textAnchor="middle" fontSize="8.5" fontFamily="monospace" fill="#38bdf8" fontWeight="700">
                    ENTRY {room.roomNumber}
                  </text>
                </g>

                {/* 4 STACKED LEFT-WING BEDROOMS (Top->Bottom: F, E, D, C) */}
                {[
                  { code: 'F', y0: 34, h: 162, isCornerC: false },
                  { code: 'E', y0: 196, h: 162, isCornerC: false },
                  { code: 'D', y0: 358, h: 162, isCornerC: false },
                  { code: 'C', y0: 520, h: 166, isCornerC: true },
                ].map((br, idx) => {
                  const yEnd = br.y0 + br.h;
                  const closetY = br.isCornerC ? yEnd - 74 : br.y0;
                  const closetWingY = br.isCornerC ? yEnd - 74 : br.y0 + 74;
                  const doorY = br.isCornerC ? br.y0 + 8 : yEnd - 50;
                  const bedX = 48;
                  const bedY = br.isCornerC
                    ? br.y0 + 8
                    : br.code === 'E' && isBefore
                    ? yEnd - 72
                    : br.y0 + 8;
                  const deskX = br.isCornerC && isBefore ? 105 : 108;
                  const deskY = yEnd - 30;
                  const chairX = deskX + 22;
                  const chairY = yEnd - 44;

                  return (
                    <g
                      key={br.code}
                      opacity={zoneOpacity(br.code)}
                      className="cursor-pointer"
                      onClick={() => onSelectSubRoomCode?.(br.code)}
                    >
                      {idx < 3 && <line x1="40" y1={yEnd} x2="255" y2={yEnd} stroke="#2c3038" strokeWidth="6" />}
                      <rect x="35" y={br.y0 + 54} width="10" height="52" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.5" />
                      {br.isCornerC && (
                        <rect x="115" y="685" width="54" height="10" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.5" />
                      )}
                      <line x1="210" y1={closetWingY} x2="255" y2={closetWingY} stroke="#2c3038" strokeWidth="5" />
                      <rect x="236" y={closetY + 4} width="14" height="66" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
                      <rect x="250" y={doorY} width="10" height="44" fill="#7d7265" />
                      <line x1="255" y1={doorY} x2="220" y2={doorY + 26} stroke="#f8fafc" strokeWidth="3" />
                      <path
                        d={`M 255 ${doorY + 42} A 38 38 0 0 1 220 ${doorY + 26}`}
                        fill="none"
                        stroke="#cbd5e1"
                        strokeWidth="1"
                        strokeDasharray="3 2"
                      />

                      {/* Full/Double Bed Frame (54.5" x 80") + Rich DARK-BLUE Bare Mattress */}
                      <rect x={bedX} y={bedY} width="98" height="68" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                      <rect x={bedX + 6} y={bedY + 4} width="88" height="60" rx="2" fill="#1e3a8a" stroke="#172554" strokeWidth="1" />

                      {isBefore && br.code !== 'F' ? (
                        <rect x="172" y={bedY + 6} width="26" height="24" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.4" />
                      ) : null}

                      <rect x={deskX} y={deskY} width="64" height="26" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                      <rect
                        x={chairX}
                        y={chairY}
                        width="20"
                        height="16"
                        rx="4"
                        fill="#d95338"
                        stroke="#7c2d12"
                        strokeWidth="1"
                        transform={isBefore ? `rotate(-14 ${chairX + 10} ${chairY + 8})` : undefined}
                      />

                      <rect x="148" y={br.y0 + 70} width="54" height="20" rx="4" fill="#18181b" fillOpacity="0.82" />
                      <text x="175" y={br.y0 + 83} textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                        ROOM {br.code}
                      </text>
                    </g>
                  );
                })}

                {/* COMMON SPACE: SINGLE STRAIGHT KITCHEN ROW (NO BLUE/GREEN LIGHTS!) + DINING + LIVING */}
                <g opacity={zoneOpacity('COMMON')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('COMMON')}>
                  {/* Backing Wall behind Stove + Over-Range Microwave */}
                  <line x1="414" y1="292" x2="478" y2="292" stroke="#2c3038" strokeWidth="6" />
                  {/* Continuous Straight Granite Row: Dishwasher + Double Sink + Mid Cab + 30" Electric Stove + East Cab */}
                  <rect x="316" y="294" width="98" height="40" fill="#8e8a83" stroke="#52525b" strokeWidth="1.5" />
                  <line x1="348" y1="294" x2="348" y2="334" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="3 2" />
                  <rect x="354" y="302" width="42" height="24" rx="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                  <rect x="358" y="305" width="15" height="18" fill="#475569" />
                  <rect x="377" y="305" width="15" height="18" fill="#475569" />
                  <rect x="414" y="294" width="44" height="40" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
                  <circle cx="426" cy="306" r="5" fill="#1e293b" />
                  <circle cx="446" cy="306" r="5" fill="#1e293b" />
                  <circle cx="426" cy="322" r="5" fill="#1e293b" />
                  <circle cx="446" cy="322" r="5" fill="#1e293b" />
                  <rect x="415" y="295" width="42" height="18" fill="none" stroke="#f7931a" strokeWidth="1.5" strokeDasharray="3 2" />
                  <rect x="458" y="294" width="18" height="40" fill="#8e8a83" stroke="#52525b" strokeWidth="1.5" />

                  <rect x="434" y="388" width="40" height="40" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                  <line x1="424" y1="432" x2="478" y2="432" stroke="#2c3038" strokeWidth="6" />

                  <g transform={isBefore ? 'translate(-12, 4)' : 'translate(4, 0)'}>
                    <rect x="344" y="468" width="76" height="46" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                    <rect x="356" y="450" width="18" height="14" rx="3" fill="#d95338" />
                    <rect x="392" y="450" width="18" height="14" rx="3" fill="#d95338" />
                    <rect x="356" y="518" width="18" height="14" rx="3" fill="#d95338" />
                    <rect x="392" y="518" width="18" height="14" rx="3" fill="#d95338" />
                  </g>

                  <rect x="315" y="685" width="108" height="10" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.5" />
                  <g transform={isBefore ? 'translate(14, 0)' : 'translate(0, 0)'}>
                    <rect x="308" y="628" width="114" height="50" rx="5" fill="#334155" stroke="#1e293b" strokeWidth="1.8" />
                    <rect x="308" y="664" width="114" height="14" rx="3" fill="#1e293b" />
                  </g>
                  <rect x="338" y="582" width="54" height="34" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                  <rect x="448" y="560" width="24" height="90" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.6" />

                  <rect x="312" y="255" width="96" height="20" rx="4" fill="#18181b" fillOpacity="0.82" />
                  <text x="360" y="268" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    KITCHEN / LIVING
                  </text>
                </g>
              </svg>
            ) : isDoubleSuite4P ? (
              /* SAIL & SURF 2BR DOUBLE SUITE (4 Twin XL Beds: A-1/A-2, B-1/B-2 + Shared Living + Wet-Bar + 2 Baths) */
              <svg
                viewBox="0 0 680 420"
                className="w-full h-auto select-none"
                style={{ transform: isMirrored ? 'scaleX(-1)' : undefined }}
              >
                <rect x="30" y="24" width="620" height="372" fill="#7d7265" stroke="#2c3038" strokeWidth="8" />
                {Array.from({ length: 16 }).map((_, idx) => (
                  <line key={idx} x1="34" y1={46 + idx * 22} x2="646" y2={46 + idx * 22} stroke="#61584d" strokeWidth="1" opacity="0.45" />
                ))}

                {/* Room A (Left Double Bedroom: A-1 & A-2 Twin XL Blue Beds) */}
                <g opacity={zoneOpacity('A')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('A')}>
                  <line x1="225" y1="24" x2="225" y2="275" stroke="#2c3038" strokeWidth="6" />
                  <line x1="30" y1="275" x2="180" y2="275" stroke="#2c3038" strokeWidth="6" />
                  <rect x="44" y="38" width="54" height="92" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                  <rect x="48" y="42" width="46" height="84" rx="2" fill="#2563eb" />
                  <rect x="158" y="38" width="54" height="92" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                  <rect x="162" y="42" width="46" height="84" rx="2" fill="#2563eb" />
                  <rect x="44" y="182" width="58" height="26" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                  <rect x="64" y="164" width="18" height="14" rx="3" fill="#d95338" />
                  <rect x="154" y="182" width="58" height="26" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                  <rect x="174" y="164" width="18" height="14" rx="3" fill="#d95338" />
                  <rect x="78" y="230" width="102" height="18" rx="4" fill="#18181b" fillOpacity="0.82" />
                  <text x="129" y="243" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    ROOM A (A-1, A-2)
                  </text>
                </g>

                {/* Room B (Right Double Bedroom: B-1 & B-2 Twin XL Blue Beds) */}
                <g opacity={zoneOpacity('B')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('B')}>
                  <line x1="455" y1="24" x2="455" y2="275" stroke="#2c3038" strokeWidth="6" />
                  <line x1="500" y1="275" x2="650" y2="275" stroke="#2c3038" strokeWidth="6" />
                  <rect x="468" y="38" width="54" height="92" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                  <rect x="472" y="42" width="46" height="84" rx="2" fill="#2563eb" />
                  <rect x="582" y="38" width="54" height="92" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                  <rect x="586" y="42" width="46" height="84" rx="2" fill="#2563eb" />
                  <rect x="468" y="182" width="58" height="26" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                  <rect x="488" y="164" width="18" height="14" rx="3" fill="#d95338" />
                  <rect x="578" y="182" width="58" height="26" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                  <rect x="598" y="164" width="18" height="14" rx="3" fill="#d95338" />
                  <rect x="500" y="230" width="102" height="18" rx="4" fill="#18181b" fillOpacity="0.82" />
                  <text x="551" y="243" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    ROOM B (B-1, B-2)
                  </text>
                </g>

                {/* Central Suite Living + Wet Bar */}
                <g opacity={zoneOpacity('COMMON')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('COMMON')}>
                  <rect x="285" y="24" width="110" height="12" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.5" />
                  <rect x="275" y="150" width="130" height="46" rx="4" fill="#334155" stroke="#1e293b" strokeWidth="1.5" />
                  <rect x="308" y="102" width="64" height="30" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                  <rect x="295" y="42" width="90" height="20" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                  {/* Wet-Bar Sink + Fridge */}
                  <rect x="280" y="245" width="120" height="32" fill="#9ca3af" stroke="#475569" strokeWidth="1.5" />
                  <rect x="315" y="251" width="26" height="18" fill="#475569" />
                  <rect x="260" y="210" width="160" height="18" rx="4" fill="#18181b" fillOpacity="0.82" />
                  <text x="340" y="223" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    SUITE LIVING &amp; WET-BAR
                  </text>
                </g>

                {/* Bathrooms A & B along Bottom Entry Core */}
                <g opacity={zoneOpacity('BATH-1')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('BATH-1')}>
                  <rect x="34" y="280" width="215" height="112" fill="#7d7265" stroke="#2c3038" strokeWidth="5" />
                  <rect x="44" y="290" width="84" height="40" fill="#f7f7f7" stroke="#9e988e" strokeWidth="1.5" />
                  <rect x="160" y="290" width="76" height="30" fill="#d8d6d2" stroke="#7a7e82" strokeWidth="1.5" />
                  <ellipse cx="110" cy="364" rx="10" ry="12" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
                  <text x="142" y="348" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">BATH A</text>
                </g>
                <g opacity={zoneOpacity('BATH-2')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('BATH-2')}>
                  <rect x="430" y="280" width="216" height="112" fill="#7d7265" stroke="#2c3038" strokeWidth="5" />
                  <rect x="550" y="290" width="86" height="40" fill="#f7f7f7" stroke="#9e988e" strokeWidth="1.5" />
                  <rect x="442" y="290" width="76" height="30" fill="#d8d6d2" stroke="#7a7e82" strokeWidth="1.5" />
                  <ellipse cx="566" cy="364" rx="10" ry="12" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
                  <text x="536" y="348" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">BATH B</text>
                </g>
                {/* Suite Entry Hall Center Bottom */}
                <rect x="305" y="388" width="70" height="12" fill="#7d7265" />
                <text x="340" y="378" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#38bdf8" fontWeight="700">
                  SUITE ENTRY {room.roomNumber}
                </text>
              </svg>
            ) : (
              /* SAND 2BR (A, B) | SAND 1BR (-1) | SURF/SAIL 1BR DOUBLE (-1, -2) | SURF/SAIL STUDIO (-1) */
              <svg
                viewBox="0 0 680 420"
                className="w-full h-auto select-none"
                style={{ transform: isMirrored ? 'scaleX(-1)' : undefined }}
              >
                <rect x="30" y="24" width="620" height="372" fill="#7d7265" stroke="#2c3038" strokeWidth="8" />
                {Array.from({ length: 16 }).map((_, idx) => (
                  <line key={idx} x1="34" y1={46 + idx * 22} x2="646" y2={46 + idx * 22} stroke="#61584d" strokeWidth="1" opacity="0.45" />
                ))}

                {/* Center Living & Kitchen / Wet-Bar */}
                <g opacity={zoneOpacity('COMMON')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('COMMON')}>
                  <rect x="245" y="20" width="130" height="12" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.5" />
                  {room.hasCouch && (
                    <g transform={isBefore ? 'translate(10, 4)' : undefined}>
                      <rect x="245" y="155" width="120" height="44" rx="4" fill="#334155" stroke="#1e293b" strokeWidth="1.5" />
                      <rect x="275" y="106" width="62" height="30" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                      <rect x="268" y="42" width="76" height="20" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                    </g>
                  )}
                  {/* Kitchen / Wet-Bar Counter */}
                  <rect x="250" y="255" width="140" height="36" fill="#8e8a83" stroke="#52525b" strokeWidth="1.5" />
                  {isApartment && (
                    <g>
                      <rect x="348" y="255" width="38" height="36" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
                      <circle cx="360" cy="267" r="4" fill="#1e293b" />
                      <circle cx="374" cy="267" r="4" fill="#1e293b" />
                      <circle cx="360" cy="280" r="4" fill="#1e293b" />
                      <circle cx="374" cy="280" r="4" fill="#1e293b" />
                    </g>
                  )}
                  <rect x="242" y="218" width="150" height="18" rx="4" fill="#18181b" fillOpacity="0.82" />
                  <text x="317" y="231" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    {isStudio ? 'STUDIO LIVING / WET-BAR' : isApartment ? 'LIVING & FULL KITCHEN' : 'SUITE LIVING & WET-BAR'}
                  </text>
                </g>

                {/* Primary Bedroom A / -1 (Vivid SCAD Blue Mattress!) */}
                <g
                  opacity={zoneOpacity(bedrooms[0]?.code || '-1')}
                  className="cursor-pointer"
                  onClick={() => onSelectSubRoomCode?.(bedrooms[0]?.code || '-1')}
                >
                  {!isStudio && (
                    <>
                      <line x1="205" y1="24" x2="205" y2="215" stroke="#2c3038" strokeWidth="6" />
                      <line x1="30" y1="215" x2="205" y2="215" stroke="#2c3038" strokeWidth="6" />
                    </>
                  )}
                  {/* Bed 1 */}
                  <rect x="46" y="42" width="70" height="96" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                  <rect x="51" y="47" width="60" height="86" rx="2" fill="#2563eb" />
                  {/* Optional 2nd Twin XL Bed if 1BR Double Suite (-1, -2) */}
                  {isDoubleSuite2P && (
                    <>
                      <rect x="128" y="42" width="60" height="96" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                      <rect x="133" y="47" width="50" height="86" rx="2" fill="#2563eb" />
                    </>
                  )}
                  <rect x="128" y="176" width="62" height="26" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                  <rect x="148" y="158" width="20" height="14" rx="3" fill="#d95338" />
                  <rect x="54" y="160" width="64" height="18" rx="4" fill="#18181b" fillOpacity="0.82" />
                  <text x="86" y="173" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                    {isDoubleSuite2P ? 'BED (-1, -2)' : `ROOM ${bedrooms[0]?.code || '-1'}`}
                  </text>
                </g>

                {/* Second Bedroom B (if Sand 2BR or ADA 2BR) */}
                {(isSand2BR || bedrooms.length >= 2) && (
                  <g
                    opacity={zoneOpacity(bedrooms[1]?.code || 'B')}
                    className="cursor-pointer"
                    onClick={() => onSelectSubRoomCode?.(bedrooms[1]?.code || 'B')}
                  >
                    <line x1="425" y1="24" x2="425" y2="215" stroke="#2c3038" strokeWidth="6" />
                    <line x1="425" y1="215" x2="650" y2="215" stroke="#2c3038" strokeWidth="6" />
                    <rect x="562" y="42" width="72" height="96" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                    <rect x="567" y="47" width="62" height="86" rx="2" fill="#2563eb" />
                    <rect x="444" y="176" width="62" height="26" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                    <rect x="464" y="158" width="20" height="14" rx="3" fill="#d95338" />
                    <rect x="502" y="100" width="54" height="18" rx="4" fill="#18181b" fillOpacity="0.82" />
                    <text x="529" y="113" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">
                      ROOM {bedrooms[1]?.code || 'B'}
                    </text>
                  </g>
                )}

                {/* Shared / Private Bathroom */}
                <g opacity={zoneOpacity('BATH-1')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('BATH-1')}>
                  <rect x="425" y="250" width="221" height="142" fill="#7d7265" stroke="#2c3038" strokeWidth="6" />
                  <rect x="546" y="262" width="90" height="46" fill="#f7f7f7" stroke="#9e988e" strokeWidth="1.5" />
                  <rect x="440" y="262" width="84" height="32" fill="#d8d6d2" stroke="#7a7e82" strokeWidth="1.5" />
                  <ellipse cx="566" cy="350" rx="11" ry="13" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
                  <rect x="470" y="340" width="58" height="18" rx="3" fill="#18181b" fillOpacity="0.82" />
                  <text x="499" y="353" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#e9b44c" fontWeight="700">BATH 1</text>
                </g>

                {/* Entry Door */}
                <rect x="275" y="390" width="62" height="12" fill="#7d7265" />
                <text x="306" y="382" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#38bdf8" fontWeight="700">
                  ENTRY {room.roomNumber}
                </text>
              </svg>
            )}
          </div>
        )}

        {/* Live Overlay Badges & CAD/3D Downloads */}
        <div className="mt-3 w-full max-w-[740px] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[rgb(var(--c-525252))]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded bg-[rgb(var(--c-ded9d0))] text-[rgb(var(--c-171717))] font-semibold">
              Beds: {manifest.bedCount} ({bedrooms.map((b) => b.code).join(', ') || '-1'})
            </span>
            <span className="px-2 py-0.5 rounded bg-[rgb(var(--c-ded9d0))] text-[rgb(var(--c-171717))]">
              {hasVerified1102Renders
                ? 'Twin XL (38.5"×84.5" Frame / 36"×80" Blue)'
                : isApartment
                ? 'Full Bed (54.5"×80" Blue)'
                : 'Twin XL (36"×80" Blue)'}
            </span>
            <span className="px-2 py-0.5 rounded bg-[rgb(var(--c-ded9d0))] text-[rgb(var(--c-171717))]">
              {manifest.totalMovablePieces} Furniture Pieces • {bathrooms.length} Baths
            </span>
          </div>

          {renderPack ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href={`${renderPack.dir}/${renderPack.code}.jpg?${renderPack.v}`}
                download={`${renderPack.code}.jpg`}
                className="px-2 py-0.5 rounded bg-[rgb(var(--c-18181b))] text-[rgb(var(--c-f7931a))] hover:bg-[rgb(var(--c-27272a))] font-semibold"
              >
                ↓ {renderPack.code}.jpg (Ultra-HD JPEG)
              </a>
              <a
                href={`${renderPack.dir}/${renderPack.code}.png?${renderPack.v}`}
                download={`${renderPack.code}.png`}
                className="px-2 py-0.5 rounded bg-[rgb(var(--c-18181b))] text-[rgb(var(--c-38bdf8))] hover:bg-[rgb(var(--c-27272a))]"
              >
                ↓ {renderPack.code}.png (2800×3360 PNG)
              </a>
              <a
                href={`${renderPack.dir}/${renderPack.glbFile}?${renderPack.v}`}
                download={renderPack.glbFile}
                className="px-2 py-0.5 rounded bg-[rgb(var(--c-18181b))] text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-27272a))]"
              >
                ↓ .GLB 3D
              </a>
              <a
                href={`${renderPack.dir}/${renderPack.dxfFile}?${renderPack.v}`}
                download={renderPack.dxfFile}
                className="px-2 py-0.5 rounded bg-[rgb(var(--c-18181b))] text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-27272a))]"
              >
                ↓ .DXF CAD
              </a>
            </div>
          ) : (
            <span className="text-[rgb(var(--c-525252))]">
              Common: {livingMetrics.lenFt}' × {livingMetrics.widFt}' ({livingMetrics.areaSqFt} sq ft)
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
