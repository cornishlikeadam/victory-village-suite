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
