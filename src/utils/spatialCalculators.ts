import { RoomRecord, SubRoomDimension } from '../types';

/**
 * 1. Imperial to Decimal Feet & Meters Converter
 * Plain English: Converts Feet + Inches (like 11 ft 6 in) into decimal feet (11.50 ft) and metric meters (3.505 m) for Blender.
 */
export function toDecimalFeet(feet: number, inches: number): number {
  const f = Number(feet) || 0;
  const i = Number(inches) || 0;
  return Number((f + i / 12).toFixed(3));
}

export function feetToMeters(decimalFeet: number): number {
  return Number((decimalFeet * 0.3048).toFixed(3));
}

export function inchesToMeters(inches: number): number {
  return Number(((Number(inches) || 0) * 0.0254).toFixed(3));
}

/**
 * 2. Sub-room & Total Suite Area / Aspect Ratio Calculator
 * Plain English: Prevents the "Zillow Bad Floor Plan Problem" mentioned in the meeting (where a 10x12 room and a 9x13 room look the same shape).
 */
export function computeSubRoomMetrics(sub: SubRoomDimension) {
  const lenFt = toDecimalFeet(sub.lengthFt, sub.lengthIn);
  const widFt = toDecimalFeet(sub.widthFt, sub.widthIn);
  const areaSqFt = Number((lenFt * widFt).toFixed(1));
  const areaSqM = Number((areaSqFt * 0.092903).toFixed(2));
  const aspectRatio = widFt > 0 ? Number((lenFt / widFt).toFixed(2)) : 1;
  const hasSignificantPillar = (sub.pillarBumpOutIn || 0) >= 6;

  return {
    lenFt,
    widFt,
    lenM: feetToMeters(lenFt),
    widM: feetToMeters(widFt),
    areaSqFt,
    areaSqM,
    aspectRatio,
    hasSignificantPillar,
  };
}

/**
 * 3. Polycam LiDAR Drift Correction Factor
 * Plain English: Phone LiDAR scans can stretch or shrink a long wall by 1% to 4%.
 * Formula: ScaleFactor = TapeMeasureLength / PolycamLength
 */
export function computePolycamCalibration(tapeFeet: number, polycamFeet: number) {
  if (!polycamFeet || polycamFeet <= 0 || !tapeFeet || tapeFeet <= 0) {
    return {
      scaleMultiplier: 1.0,
      driftInches: 0,
      driftPercent: 0,
      status: 'exact' as const,
      plainEnglishAdvice: 'Enter both your Tape Measure length and Polycam wall length to check LiDAR drift.',
    };
  }
  const scaleMultiplier = Number((tapeFeet / polycamFeet).toFixed(4));
  const driftFeet = tapeFeet - polycamFeet;
  const driftInches = Number((driftFeet * 12).toFixed(1));
  const driftPercent = Number(((Math.abs(driftFeet) / tapeFeet) * 100).toFixed(2));

  let status: 'exact' | 'minor_drift' | 'recalibrate' = 'exact';
  let plainEnglishAdvice = 'LiDAR scan is within 2 inches of your tape measure. Safe to import directly!';

  if (Math.abs(driftInches) >= 6) {
    status = 'recalibrate';
    plainEnglishAdvice = `Warning: Polycam drifted by ${driftInches}". Multiply your exported mesh scale in Blender by ${scaleMultiplier}x so furniture fits properly!`;
  } else if (Math.abs(driftInches) >= 2) {
    status = 'minor_drift';
    plainEnglishAdvice = `Minor drift (${driftInches}"). Optional: scale mesh by ${scaleMultiplier}x in Blender.`;
  }

  return {
    scaleMultiplier,
    driftInches,
    driftPercent,
    status,
    plainEnglishAdvice,
  };
}

/**
 * 4. Blender Orthographic Camera & Shadowless Lighting Calculator
 * Plain English: Gives you the exact numbers to type into Blender's Camera & Sun/Area light panels so your overhead render matches Cheri's clean, shadowless example.
 */
export function computeBlenderCameraSpecs(room: RoomRecord) {
  let totalAreaSqFt = 0;
  let maxSpanFt = 0;
  let sumLengthFt = 0;

  room.subRooms.forEach((sr) => {
    const m = computeSubRoomMetrics(sr);
    totalAreaSqFt += m.areaSqFt;
    sumLengthFt += m.lenFt;
    if (m.lenFt > maxSpanFt) maxSpanFt = m.lenFt;
    if (m.widFt > maxSpanFt) maxSpanFt = m.widFt;
  });

  // Estimate bounding box footprint in feet and meters for full apartment/suite
  const estimatedSuiteSpanFt = Number(Math.max(maxSpanFt * 1.65, Math.sqrt(totalAreaSqFt) * 1.35).toFixed(1));
  const estimatedSuiteSpanM = feetToMeters(estimatedSuiteSpanFt);

  // Add 22% clean white margin around the walls like Cheri's reference slide
  const orthoScaleMeters = Number((estimatedSuiteSpanM * 1.25).toFixed(2));
  const orthoScaleFeet = Number((estimatedSuiteSpanFt * 1.25).toFixed(1));

  return {
    totalAreaSqFt: Number(totalAreaSqFt.toFixed(1)),
    totalAreaSqM: Number((totalAreaSqFt * 0.092903).toFixed(1)),
    estimatedSuiteSpanFt,
    estimatedSuiteSpanM,
    orthoScaleMeters,
    orthoScaleFeet,
    cameraHeightM: Number(( feetToMeters(toDecimalFeet(room.ceilingHeightFt, room.ceilingHeightIn)) + 4.5 ).toFixed(2)),
    cameraRotation: 'X: 0°, Y: 0°, Z: 0° (Direct Overhead)',
    lightingSpec: 'Area Light (Disk/Square, Size: 15m, Power: 800W, Cast Shadows: OFF) + World White Background (#F3F1ED)',
  };
}

/**
 * 5. StarRez Automatic Deduplication & Filename Generator
 * Plain English: Implements your supervisor's exact file-naming formula from the meeting:
 * - If Floor 1 through Top Floor are all identical for stack 02 -> "X02.png"
 * - If Floor 1 is unique (e.g. 102) and Floors 2–4 match -> "102.png" AND "02 (2-4).png"
 */
export interface StarRezExportEntry {
  stackKey: string;
  building: string;
  filename: string;
  coversRooms: string[];
  archetype: string;
  isMirrored: boolean;
  readyCount: number;
  totalCount: number;
  ruleExplanation: string;
}

export function computeStarRezManifest(rooms: RoomRecord[]): StarRezExportEntry[] {
  const entries: StarRezExportEntry[] = [];
  const buildings = ['sand', 'sail', 'surf'] as const;

  for (const b of buildings) {
    const bRooms = rooms.filter((r) => r.building === b);
    const maxFloor = Math.max(...bRooms.map((r) => r.floor), 4);
    const suffixes = Array.from(new Set(bRooms.map((r) => r.stackSuffix))).sort();

    for (const suffix of suffixes) {
      const stack = bRooms.filter((r) => r.stackSuffix === suffix).sort((a, c) => a.floor - c.floor);
      if (stack.length === 0) continue;

      const floor1Room = stack.find((r) => r.floor === 1);
      const upperRooms = stack.filter((r) => r.floor > 1);

      const upperArchetypes = new Set(upperRooms.map((r) => r.archetype));
      const allSameAcrossAllFloors =
        floor1Room &&
        !floor1Room.isFirstFloorUnique &&
        upperArchetypes.size === 1 &&
        upperRooms[0]?.archetype === floor1Room.archetype;

      if (allSameAcrossAllFloors) {
        const ready = stack.filter((r) => r.status === 'measured' || r.status === 'cloned_archetype' || r.status === 'rendered_uploaded').length;
        entries.push({
          stackKey: `${b}-X${suffix}`,
          building: b.toUpperCase(),
          filename: `X${suffix}.png`,
          coversRooms: stack.map((r) => r.roomNumber),
          archetype: floor1Room.archetype,
          isMirrored: floor1Room.isMirroredHorizontally,
          readyCount: ready,
          totalCount: stack.length,
          ruleExplanation: `All floors (1–${maxFloor}) in stack ${suffix} share the same layout. Upload ONE file named X${suffix}.png.`,
        });
      } else {
        // Floor 1 is unique
        if (floor1Room) {
          const ready1 =
            floor1Room.status === 'measured' ||
            floor1Room.status === 'cloned_archetype' ||
            floor1Room.status === 'rendered_uploaded'
              ? 1
              : 0;
          entries.push({
            stackKey: `${b}-${floor1Room.roomNumber}`,
            building: b.toUpperCase(),
            filename: `${floor1Room.roomNumber}.png`,
            coversRooms: [floor1Room.roomNumber],
            archetype: floor1Room.archetype,
            isMirrored: floor1Room.isMirroredHorizontally,
            readyCount: ready1,
            totalCount: 1,
            ruleExplanation: `1st floor room ${floor1Room.roomNumber} has a unique ground-floor layout (ADA/Tight/Pillar). Save under exact room number.`,
          });
        }

        if (upperRooms.length > 0) {
          const readyUpper = upperRooms.filter(
            (r) => r.status === 'measured' || r.status === 'cloned_archetype' || r.status === 'rendered_uploaded'
          ).length;
          entries.push({
            stackKey: `${b}-${suffix}-upper`,
            building: b.toUpperCase(),
            filename: `${suffix} (2-${maxFloor}).png`,
            coversRooms: upperRooms.map((r) => r.roomNumber),
            archetype: upperRooms[0].archetype,
            isMirrored: upperRooms[0].isMirroredHorizontally,
            readyCount: readyUpper,
            totalCount: upperRooms.length,
            ruleExplanation: `Floors 2–${maxFloor} stack identically above unique room 1${suffix}. Label as "${suffix} (2-${maxFloor}).png" per supervisor chat example.`,
          });
        }
      }
    }
  }

  return entries;
}

export interface SuiteFurnitureLineItem {
  name: string;
  quantity: number;
  dimensions: string;
  finish: string;
  zone: 'Bedrooms (Suite Total)' | 'Common Living & Dining' | 'Kitchen / Wet-Bar' | 'Built-In Closets & Baths';
  notes?: string;
}

export interface SuiteFurnitureManifest {
  bedCount: number;
  bedroomRoomCount: number;
  bathroomCount: number;
  totalMovablePieces: number;
  totalAppliancesAndFixtures: number;
  bedTypeSummary: string;
  items: SuiteFurnitureLineItem[];
  quickSummaryCounts: {
    beds: number;
    dressers: number;
    desks: number;
    chairs: number;
    sofas: number;
    tablesAndStands: number;
    appliances: number;
  };
}

/**
 * 6. Complete Suite Furniture Inventory & Calculator (Every Building, Floor & Archetype)
 * Plain English: Automatically counts every bed, dresser, desk, chair, sofa, table, appliance, and bath fixture
 * inside ANY selected suite across Sand, Sail, and Surf so KJ knows total furniture at a glance.
 */
export function getSuiteFurnitureManifest(room: RoomRecord): SuiteFurnitureManifest {
  const bedrooms = room.subRooms.filter(
    (s) => ['A', 'B', 'C', 'D', 'E', 'F', '-1', 'BED-1'].includes(s.code) || s.id.startsWith('bed')
  );
  const bathrooms = room.subRooms.filter(
    (s) => s.code?.startsWith('BATH') || s.id.startsWith('bath')
  );
  const bathroomCount = Math.max(1, bathrooms.length);
  const isSand = room.building === 'sand';

  // Determine exact bed count from sub-room codes/archetype (handles Surf/Sail Double occupancy!)
  let bedCount = bedrooms.length;
  let bedroomRoomCount = Math.max(1, bedrooms.length);

  if (!isSand) {
    if (room.archetype === 'SURF_4P_SUITE' || room.archetype === 'SAIL_4P_SUITE') {
      bedroomRoomCount = Math.max(2, bedrooms.length);
      bedCount = bedroomRoomCount * 2; // 2 Twin XL beds per double bedroom (A-1/A-2, B-1/B-2)
    } else if (room.archetype === 'SURF_2P_SUITE' || room.archetype === 'SAIL_2P_SUITE') {
      bedroomRoomCount = 1;
      bedCount = 2; // 2 Twin XL beds (-1, -2)
    } else {
      bedroomRoomCount = 1;
      bedCount = 1; // Studio single (-1)
    }
  } else {
    bedCount = Math.max(1, bedrooms.length);
    bedroomRoomCount = bedCount;
  }

  const items: SuiteFurnitureLineItem[] = [];

  if (isSand) {
    items.push(
      {
        name: 'White Wood Full/Double Bed + Bare Blue Mattress',
        quantity: bedCount,
        dimensions: '54.5" W × 80" L × 46.5" H (22" underbed)',
        finish: 'White painted wood frame, bare SCAD blue mattress',
        zone: 'Bedrooms (Suite Total)',
        notes: `${bedCount} × 1 per bedroom (${bedrooms.map((b) => b.code).join(', ') || '-1'})`,
      },
      {
        name: 'Underbed 2-Drawer Storage Dresser',
        quantity: bedCount,
        dimensions: '21" W × 24" D × 20" H',
        finish: 'White painted wood (two 19.5" × 9.5" drawers)',
        zone: 'Bedrooms (Suite Total)',
        notes: 'Slides cleanly underneath the 22" bed frame',
      },
      {
        name: 'White Laminate Study Desk',
        quantity: bedCount,
        dimensions: '48" W × 24" D × 31" H',
        finish: 'White laminate top + white metal legs',
        zone: 'Bedrooms (Suite Total)',
      },
      {
        name: 'SCAD Red/Coral Perforated Desk Chair',
        quantity: bedCount,
        dimensions: '18" W × 20" D × 31.5" H (18" seat)',
        finish: 'Red/coral perforated molded polymer',
        zone: 'Bedrooms (Suite Total)',
      }
    );
  } else {
    items.push(
      {
        name: 'Twin XL Bed Frame + Bare Blue Mattress',
        quantity: bedCount,
        dimensions: '36" W × 80" L × 36" H',
        finish: 'Natural wood/white metal + bare SCAD blue mattress',
        zone: 'Bedrooms (Suite Total)',
        notes:
          bedCount === 4
            ? '2 Twin XL beds in Room A (A-1, A-2) + 2 Twin XL beds in Room B (B-1, B-2)'
            : bedCount === 2
            ? '2 Twin XL beds in double bedroom (-1, -2)'
            : '1 Twin XL bed in studio (-1)',
      },
      {
        name: 'Underbed / Suite Chest Dresser',
        quantity: bedCount,
        dimensions: '21"–30" W × 20"–24" D',
        finish: 'Suite laminate / wood veneer',
        zone: 'Bedrooms (Suite Total)',
      },
      {
        name: 'Student Study Desk',
        quantity: bedCount,
        dimensions: '48" W × 24" D × 31" H',
        finish: 'White / light laminate desk',
        zone: 'Bedrooms (Suite Total)',
      },
      {
        name: 'SCAD Desk Chair',
        quantity: bedCount,
        dimensions: '18" W × 20" D × 31.5" H',
        finish: 'Molded desk chair',
        zone: 'Bedrooms (Suite Total)',
      },
      {
        name: 'Built-In Wardrobe / Student Closet Unit',
        quantity: bedCount,
        dimensions: '36" W × 24" D × 72" H',
        finish: '1 wardrobe / wire shelf section per resident bed',
        zone: 'Bedrooms (Suite Total)',
      }
    );
  }

  let sofas = 0;
  let tablesAndStands = 0;
  let diningChairs = 0;

  if (room.hasCouch) {
    sofas = 1;
    items.push({
      name: room.archetype === 'SAIL_STUDIO' || room.archetype === 'SURF_STUDIO' ? 'Studio Loveseat / 2-Seat Sofa' : '3-Seat Charcoal Upholstered Sofa',
      quantity: 1,
      dimensions: room.archetype.endsWith('STUDIO') ? '58" W × 32.5" D × 29" H' : '75" W × 32.5" D × 23.5"–29" H',
      finish: 'Charcoal woven fabric',
      zone: 'Common Living & Dining',
    });
    tablesAndStands += 2;
    items.push(
      {
        name: 'White Metal-Frame Coffee Table',
        quantity: 1,
        dimensions: '33.75" W × 21.75" D × 18" H',
        finish: 'White laminate top + open white metal frame',
        zone: 'Common Living & Dining',
      },
      {
        name: 'White 2-Tier Rolling Media Cart (NO TV)',
        quantity: 1,
        dimensions: '59.5" W × 17.75" D × 20.5" H',
        finish: 'White laminate/metal stand on casters (remove TVs)',
        zone: 'Common Living & Dining',
      }
    );
  }

  let loungeChairs = 0;
  if (isSand) {
    diningChairs = bedCount >= 2 ? 4 : 2;
    tablesAndStands += 1;
    items.push(
      {
        name: 'White Rectangular Dining Table',
        quantity: 1,
        dimensions: '48.5" W × 30" D × 30" H',
        finish: 'White laminate top + white metal legs',
        zone: 'Common Living & Dining',
      },
      {
        name: 'SCAD Red/Coral Perforated Dining Chairs',
        quantity: diningChairs,
        dimensions: '18" W × 20" D × 31.5" H each',
        finish: 'Red/coral perforated polymer',
        zone: 'Common Living & Dining',
        notes: bedCount >= 2 ? 'Set of 4 chairs around common dining table' : 'Compact 2-chair dining set for 1BR',
      }
    );
  } else if (bedCount === 4) {
    loungeChairs = 2;
    // Surf/Sail 4-person 2BR Double Suite often includes lounge seating
    items.push({
      name: 'Soft Lounge Accent Chairs / Ottoman Stools',
      quantity: 2,
      dimensions: '26" W × 26" D × 28" H',
      finish: 'SCAD accent upholstery',
      zone: 'Common Living & Dining',
    });
  }

  if (isSand) {
    items.push(
      {
        name: 'White Top-Freezer Refrigerator',
        quantity: 1,
        dimensions: '27" W × 28.5" D × 62" H',
        finish: 'White enamel',
        zone: 'Kitchen / Wet-Bar',
      },
      {
        name: 'White 4-Burner Electric Stove / Oven',
        quantity: 1,
        dimensions: '30" W × 27.5" D × 35" H',
        finish: 'White coil range + black oven window',
        zone: 'Kitchen / Wet-Bar',
      },
      {
        name: 'Hotpoint White Over-Range Microwave',
        quantity: 1,
        dimensions: '30" W × 16" D × 16.5" H',
        finish: 'White housing mounted directly above range',
        zone: 'Kitchen / Wet-Bar',
      },
      {
        name: 'Kenmore White Built-In Dishwasher',
        quantity: 1,
        dimensions: '24" W × 24" D × 34.5" H',
        finish: 'White front panel under granite peninsula',
        zone: 'Kitchen / Wet-Bar',
      },
      {
        name: 'Built-In Wire Closet Shelving Units',
        quantity: bedCount,
        dimensions: '68" W × 16" D shelf (30" alcove)',
        finish: 'White ventilated wire shelving',
        zone: 'Built-In Closets & Baths',
      }
    );
  } else {
    items.push(
      {
        name: 'Suite Wet-Bar Sink & Base Cabinet',
        quantity: 1,
        dimensions: '48" W × 24" D × 34.5" H',
        finish: 'Laminate cabinet + stainless kitchenette sink (no stove)',
        zone: 'Kitchen / Wet-Bar',
      },
      {
        name: 'Mid/Full-Size Kitchenette Refrigerator',
        quantity: 1,
        dimensions: '24" W × 26" D × 58" H',
        finish: 'White / stainless finish',
        zone: 'Kitchen / Wet-Bar',
      },
      {
        name: 'Countertop Microwave',
        quantity: 1,
        dimensions: '20" W × 15" D × 12" H',
        finish: 'White / black front',
        zone: 'Kitchen / Wet-Bar',
      }
    );
  }

  const bathLabel =
    room.bathType === 'ada_roll_in'
      ? 'ADA Roll-In Shower Stall'
      : room.bathType === 'bathtub_combo'
      ? 'Tub / Shower Combo'
      : 'Walk-In Shower Stall (58" × 33.5")';

  items.push(
    {
      name: isSand ? 'Cultured-Marble Double-Sink Vanity' : 'Bathroom Sink Vanity',
      quantity: bathroomCount,
      dimensions: isSand ? '59" W × 22" D × 34" H (2 basins ea)' : '42" W × 22" D × 34" H',
      finish: 'White cabinet base + cultured marble top',
      zone: 'Built-In Closets & Baths',
    },
    {
      name: 'Porcelain Toilet + ' + bathLabel,
      quantity: bathroomCount,
      dimensions: 'Standard + ' + (room.bathType === 'ada_roll_in' ? '60" ADA turn clearance' : '58" × 33.5" enclosure'),
      finish: 'White porcelain + acrylic surround',
      zone: 'Built-In Closets & Baths',
    }
  );

  const movableZones = new Set(['Bedrooms (Suite Total)', 'Common Living & Dining']);
  const totalMovablePieces = items
    .filter((i) => movableZones.has(i.zone))
    .reduce((sum, i) => sum + i.quantity, 0);

  const appliancesCount = items
    .filter((i) => i.zone === 'Kitchen / Wet-Bar')
    .reduce((sum, i) => sum + i.quantity, 0);

  const totalAppliancesAndFixtures = items
    .filter((i) => !movableZones.has(i.zone))
    .reduce((sum, i) => sum + i.quantity, 0);

  return {
    bedCount,
    bedroomRoomCount,
    bathroomCount,
    totalMovablePieces,
    totalAppliancesAndFixtures,
    bedTypeSummary: isSand
      ? `${bedCount} × Full/Double Beds (54.5" × 80") — Bare SCAD Blue Mattress`
      : `${bedCount} × Twin XL Beds (36" × 80") — Bare SCAD Blue Mattress`,
    items,
    quickSummaryCounts: {
      beds: bedCount,
      dressers: bedCount,
      desks: bedCount,
      chairs: bedCount + diningChairs + loungeChairs,
      sofas,
      tablesAndStands,
      appliances: appliancesCount,
    },
  };
}

/**
 * 7. Per-Suite Next-Room Master Kit Prompt Builder (Ultra-HD Final Product Reference Standard)
 */
export function buildSuite3DPrompt(room: RoomRecord): string {
  const manifest = getSuiteFurnitureManifest(room);
  const blenderSpecs = computeBlenderCameraSpecs(room);
  const subList = room.subRooms
    .map((s) => `${s.code} (${s.lengthFt}'${s.lengthIn}"×${s.widthFt}'${s.widthIn}")`)
    .join(', ');
  const bldgTitle = room.building.charAt(0).toUpperCase() + room.building.slice(1);
  const unitLabel = `${bldgTitle} ${room.roomNumber}`;
  const unitSlug = `${room.building}-${room.roomNumber.toLowerCase()}`;
  const unitPrefix = `${bldgTitle}_${room.roomNumber}`;
  const icloudHint =
    room.building === 'sand'
      ? `/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village/Victory village sand /Sand Floor ${room.floor}/${unitLabel}`
      : `/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village/${bldgTitle} Floor ${room.floor}/${unitLabel}`;

  return [
    `Follow the \`victory-village-spatial-pipeline\` skill and match the exact Sand 1101 Final Product Reference quality standard (\`scripts/build_sand_1101_blender.py\`).`,
    ``,
    `TARGET UNIT & FOLDER:`,
    `- Unit: ${unitLabel} (${room.archetype}) — Orientation: ${room.isMirroredHorizontally ? 'Horizontally Mirrored (Flip-X)' : 'Standard'} | Bath: ${room.bathType}`,
    `- Raw Room Folder: ${icloudHint}`,
    `- Baseline Archetype Specs: ${subList}. Estimated area ~${blenderSpecs.totalAreaSqFt} sq ft (${blenderSpecs.totalAreaSqM} m²), ceiling ${room.ceilingHeightFt}'${room.ceilingHeightIn}".`,
    `- Expected Furniture (${manifest.totalMovablePieces} movable pieces): ${manifest.bedTypeSummary} (beveled deep naval-blue bare mattresses), ${manifest.quickSummaryCounts.dressers} dressers, ${manifest.quickSummaryCounts.desks} beveled white desks (48"×24"), ${manifest.quickSummaryCounts.chairs} chairs, ${room.hasCouch ? '1 charcoal cushioned sofa + coffee table + rolling media stand' : 'NO sofa (compact layout)'}.`,
    ``,
    `1. PHOTO & POLYCAM EXTRACTION (MEASURE ONCE + DIFFERENCE CHECK):`,
    `   - Convert any \`.HEIC\` photos via \`sips -s format jpeg\` to a scratch folder BEFORE reading (never feed raw \`.HEIC\` directly to vision inputs).`,
    `   - Inspect the Polycam X-Ray scan + all room photos + \`Measurements/\` tape photos. Verify exact sub-room L × W, bedroom lettering, mirroring, closet wall sides, window count/sizes, structural pillar bump-outs (>= 6"), entryway alignment, kitchen layout, sofa presence, shower/tub/ADA variant, and any new furniture for the Master Furniture Catalog.`,
    ``,
    `2. BLENDER 5.3.0 FINAL PRODUCT VISUAL STANDARD (ZERO PIXELATION, STRONG RICH COLOR, EEVEE NEXT GI/AO):`,
    `   - Render engine & color: \`BLENDER_EEVEE\` (EEVEE Next), \`view_transform = "AgX"\`, \`look = "AgX - Punchy"\`, \`exposure = 0.32\`, \`gamma = 1.0\`, \`taa_render_samples = 64\`.`,
    `   - Raytracing & soft ambient grounding: \`use_raytracing = True\`, \`use_fast_gi = True\` (\`fast_gi_quality = 1.0\`, \`fast_gi_ray_count = 4\`, \`fast_gi_step_count = 12\`, \`fast_gi_distance = 1.6\`), \`use_shadows = True\` (\`shadow_ray_count = 4\`, \`shadow_step_count = 12\`, \`shadow_resolution_scale = 1.0\`). One 18.0 m overhead softbox (\`Area_Fill_Top_Softbox\`, \`energy = 680.0\`, \`use_shadow = True\`) + 4 shadowless perimeter fill lights (\`energy = 145..175\`) + shadowless sun (\`energy = 0.75\`).`,
    `   - Materials & architecture: N-S wide-plank walnut-oak wood floor (\`Scale = 1.6\`, \`Brick Width = 1.8\`, \`Row Height = 0.24\`, longitudinal wood grain + Bump, zero moiré); warm stone-taupe bathroom floor (\`Mat_Bath_Stone_LVP\`); crisp white beveled cutaway wall top caps; warm cream interior wall faces; seamless outer \`Studio_Backdrop_Plane\`; NO 2D CAD door-swing arcs on floors (doors get 3D panel insets + chrome handles). Clear granite countertop (zero blue/teal circular objects) + unobstructed entry hallway.`,
    `   - Beveled 3D furniture (\`bmesh.ops.bevel\` + \`WeightedNormal\`) with \`furn_trim\` edge contrast, gunmetal steel legs, deep naval-blue bare mattresses (0.025, 0.078, 0.25), coral chairs (0.76, 0.105, 0.04), charcoal cushioned sofa, and recessed 3D bathroom sinks, showers, and toilets. Zero bedding, pillows, rugs, laptops, TVs, clutter, or unnecessary floor labels.`,
    ``,
    `3. ULTRA-HD EXPORTS, JFIF SANITIZATION & CONNECTED DELIVERABLES:`,
    `   - Render 2800×3360 primary overhead 3D realistic (\`${room.roomNumber}.png\`/\`.jpg\` & \`${unitPrefix}_UltraRealistic_Overhead_3D\`), 2000×2400 ortho 2D & Frame 1 before, 2200×1650 dollhouse 3D & entry/bath closeup, and 1600×1200 eye-level verification views.`,
    `   - Run Python \`PIL\` post-pass: \`ImageFilter.UnsharpMask(radius=1.1, percent=60, threshold=2)\` and save clean 4:4:4 JFIF \`.jpg\` (\`quality=96, subsampling=0, optimize=True\`, zero \`0xFFE1\`/\`0xFFE2\` markers). Build \`${unitPrefix}_Comparison_Sheet.png\`/\`.jpg\`.`,
    `   - Save \`${unitPrefix}_Master.blend\`, \`${unitPrefix}_Colored_Textured.blend\`, \`${unitPrefix}_UltraRealistic_RichColor.blend\`, \`${unitPrefix}_Masterv2.blend\` (defaulting to \`Cam_Overhead_3D_Realistic\` at 2800×3360 PNG), plus \`.glb\`, \`.obj\`, \`.dxf\` into iCloud (\`Blender_Output/\` + root) and \`public/renders/${unitSlug}/\`. Inspect final \`.jpg\` renders via \`read_file\`.`,
    ``,
    `4. CLOUD SYNC, LIVE WEB APP & 15-PAGE SLIDE DECK:`,
    `   - \`GET https://victory-village-suite.vercel.app/api/state\`, merge ${unitLabel} + vertical stack clones, and \`POST\` back with \`version: 4\`.`,
    `   - Update web app, run \`npx tsc --noEmit && npm run build\`, push to GitHub, deploy (\`vercel deploy --prod --yes\`), and generate the 15-page visual Process Slide Deck (zero raw camera photos).`,
  ].join('\n');
}

export interface OneDriveDeliverableRoute {
  targetFolder: string;
  deliverableFiles: string[];
  purpose: string;
}

export interface OneDriveFlashUploadSpec {
  buildingLabel: string;
  floorLabel: string;
  roomNumber: string;
  floorColorName: string;
  floorColorHexCss: string;
  sharePointColorIndex: string;
  relativePath: string;
  oneDriveRootUrl: string;
  starRezPrimaryFilename: string;
  starRezUpperStackFilename: string | null;
  childFolders: string[][];
  deliverableRoutes: OneDriveDeliverableRoute[];
}

export const ONEDRIVE_FLOOR_PLAN_ROOT_URL =
  'https://scad1-my.sharepoint.com/personal/acoust_scad_edu/_layouts/15/onedrive.aspx?id=%2Fpersonal%2Facoust%5Fscad%5Fedu%2FDocuments%2FSCADhome%2FInventory%2FResidence%20Hall%20Floor%20Plans&viewid=75ad26ef%2D7918%2D4803%2D9959%2D539a1b7c79bb&ga=1';

const ONEDRIVE_FLOOR_COLORS: Record<number, { name: string; css: string; index: string }> = {
  1: { name: 'Dark Blue', css: '#2563EB', index: '5' },
  2: { name: 'Dark Green', css: '#16A34A', index: '3' },
  3: { name: 'Dark Orange', css: '#EA580C', index: '2' },
  4: { name: 'Dark Purple', css: '#7C3AED', index: '6' },
};

/**
 * 8. OneDrive Color-Coded Folder & 1-Room Flash Upload Router
 * Plain English: Maps any unit in Sand, Sail, or Surf 1:1 to its exact colored OneDrive folder tree
 * and lists which files go into Final Deliverables, Furniture, Common Space, Rooms, and Bathrooms.
 */
export function getOneDriveFlashUploadSpec(room: RoomRecord): OneDriveFlashUploadSpec {
  const buildingLabel =
    room.building === 'sand' ? 'Sand' : room.building === 'sail' ? 'Sail' : 'Surf';
  const floorLabel = `Floor ${room.floor}`;
  const colorMeta = ONEDRIVE_FLOOR_COLORS[room.floor] || ONEDRIVE_FLOOR_COLORS[1];
  const relativePath = `${buildingLabel}/${floorLabel}/${room.roomNumber}`;
  const unitTag = `${buildingLabel}_${room.roomNumber}`;

  const childFolders: string[][] = [];
  if (room.building === 'sand') {
    if (room.archetype === 'SAND_4BR_CORNER' || room.archetype === 'SAND_4BR_INLINE') {
      childFolders.push(
        ['Room C'],
        ['Room D'],
        ['Room E'],
        ['Room F'],
        ['Common Space'],
        ['Bathrooms'],
        ['Bathrooms', 'Bathroom A'],
        ['Bathrooms', 'Bathroom B'],
        ['Furniture'],
        ['Final Deliverables']
      );
    } else if (room.archetype === 'SAND_2BR_STD' || room.archetype === 'UNIQUE_1ST_FLOOR_ADA') {
      childFolders.push(
        ['Room A'],
        ['Room B'],
        ['Common Space'],
        ['Bathrooms'],
        ['Bathrooms', 'Bathroom 1'],
        ['Furniture'],
        ['Final Deliverables']
      );
    } else {
      childFolders.push(
        ['Room -1'],
        ['Common Space'],
        ['Bathrooms'],
        ['Bathrooms', 'Bathroom 1'],
        ['Furniture'],
        ['Final Deliverables']
      );
    }
  } else if (room.archetype === 'SAIL_4P_SUITE' || room.archetype === 'SURF_4P_SUITE') {
    childFolders.push(
      ['Room A'],
      ['Room A', 'Bed A-1'],
      ['Room A', 'Bed A-2'],
      ['Room B'],
      ['Room B', 'Bed B-1'],
      ['Room B', 'Bed B-2'],
      ['Common Space'],
      ['Bathrooms'],
      ['Bathrooms', 'Bathroom A'],
      ['Bathrooms', 'Bathroom B'],
      ['Furniture'],
      ['Final Deliverables']
    );
  } else if (room.archetype === 'SAIL_2P_SUITE' || room.archetype === 'SURF_2P_SUITE') {
    childFolders.push(
      ['Bedroom'],
      ['Bedroom', 'Bed -1'],
      ['Bedroom', 'Bed -2'],
      ['Common Space'],
      ['Bathrooms'],
      ['Bathrooms', 'Bathroom 1'],
      ['Furniture'],
      ['Final Deliverables']
    );
  } else {
    childFolders.push(
      ['Studio -1'],
      ['Common Space'],
      ['Bathrooms'],
      ['Bathrooms', 'Bathroom 1'],
      ['Furniture'],
      ['Final Deliverables']
    );
  }

  const starRezPrimaryFilename = room.isFirstFloorUnique
    ? `${room.roomNumber}.png`
    : room.floor === 1
    ? `X${room.stackSuffix}.png`
    : `${room.roomNumber}.png`;
  const starRezUpperStackFilename = room.isFirstFloorUnique
    ? `${room.stackSuffix} (2-4).png`
    : null;

  const bedroomDirs = childFolders
    .filter((parts) => parts.length === 1 && !['Common Space', 'Bathrooms', 'Furniture', 'Final Deliverables'].includes(parts[0]))
    .map((p) => `${p[0]}/`);

  const deliverableRoutes: OneDriveDeliverableRoute[] = [
    {
      targetFolder: 'Final Deliverables/',
      deliverableFiles: [
        starRezPrimaryFilename,
        `${unitTag}_UltraRealistic_Overhead_3D.jpg`,
        `${unitTag}_UltraRealistic_RichColor.blend`,
        `${unitTag}_Clean.glb`,
        `${unitTag}_2D_Blueprint.dxf`,
        `${unitTag}_Process_Documentation_15Page_Deck.pdf`,
      ],
      purpose: 'StarRez overhead render + Blender 5.3 scene + CAD/GLB + 15-page stakeholder/benefactor process deck.',
    },
    {
      targetFolder: 'Furniture/',
      deliverableFiles: [
        `${unitTag}_Furniture_Manifest.json`,
        `${unitTag}_Furniture_Catalog_Snapshot.csv`,
      ],
      purpose: 'Verified unit furniture counts, missing-item flags, and Move-In Ready material specs.',
    },
    {
      targetFolder: 'Common Space/',
      deliverableFiles: [
        `${unitTag}_Eye_Living_Kitchen.png`,
        `${unitTag}_Eye_Entry_${room.roomNumber}.png`,
        'Polycam_Blueprint.png + Common_Tape_Photos',
      ],
      purpose: 'Entryway, living, dining, and kitchen/wet-bar geometry verification.',
    },
    {
      targetFolder: bedroomDirs.join(' • ') || 'Room/',
      deliverableFiles: [
        'Doorway + Closet Wall + Window Span Photos',
        `${unitTag}_Eye_Room.png`,
      ],
      purpose: 'Per-bedroom / bed-space proportions, closet orientation, and window size proof.',
    },
    {
      targetFolder: 'Bathrooms/',
      deliverableFiles: [
        `${unitTag}_Bath_WetRoom_Check.png`,
        'Bathroom Vanity & Shower/Tub Tape Photos',
      ],
      purpose: 'Confirms vanity, shower/tub/ADA fixture, and continuous LVP flooring.',
    },
  ];

  return {
    buildingLabel,
    floorLabel,
    roomNumber: room.roomNumber,
    floorColorName: colorMeta.name,
    floorColorHexCss: colorMeta.css,
    sharePointColorIndex: colorMeta.index,
    relativePath,
    oneDriveRootUrl: ONEDRIVE_FLOOR_PLAN_ROOT_URL,
    starRezPrimaryFilename,
    starRezUpperStackFilename,
    childFolders,
    deliverableRoutes,
  };
}
