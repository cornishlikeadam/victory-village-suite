/**
 * Furniture fit checker.
 *
 * Real arithmetic on real room measurements. No invented clearance standards:
 * margins and circulation widths are user-set; when a check can't be verified
 * from the room record it says so instead of claiming a product fits.
 */

import { SubRoomDimension, RoomRecord } from '../types';

export type FitStatus = 'fits' | 'shortfall' | 'unknown';

export interface FitCheck {
  key: string;
  label: string;
  status: FitStatus;
  shortfallIn?: number;
  note?: string;
}

export interface FurnitureFitResult {
  valid: boolean;
  fits: boolean;
  /** Honest tri-state verdict across checks. */
  verdict: FitStatus;
  checksUnknown: number;
  /** Axis-aligned bounding width/depth after yaw rotation, inches. */
  effectiveWidthIn: number;
  effectiveDepthIn: number;
  roomLengthIn: number;
  roomWidthIn: number;
  ceilingHeightIn: number;
  itemWidthIn: number;
  itemDepthIn: number;
  itemHeightIn: number;
  marginIn: number;
  rotationDeg: number;
  shortfallIn: number;
  checks: FitCheck[];
  warnings: string[];
  /** Honest scope of what was checked. */
  scope: string;
  unverified: string[];
}

export interface FurnitureItemInches {
  name?: string;
  widthIn: number;
  depthIn: number;
  heightIn: number;
  /** Honest provenance for the dimensions. */
  source?: 'measured' | 'product-spec' | 'sample' | 'unverified';
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : NaN;
}

function ftInToIn(ft: number, inch: number): number {
  return (num(ft) || 0) * 12 + (num(inch) || 0);
}

export function subRoomLengthIn(sub: SubRoomDimension): number {
  return ftInToIn(sub.lengthFt, sub.lengthIn);
}

export function subRoomWidthIn(sub: SubRoomDimension): number {
  return ftInToIn(sub.widthFt, sub.widthIn);
}

export function ceilingHeightIn(room?: Pick<RoomRecord, 'ceilingHeightFt' | 'ceilingHeightIn'> | null): number {
  return room ? ftInToIn(room.ceilingHeightFt, room.ceilingHeightIn) : NaN;
}

/**
 * Check one item against one room (sub-room). Clearances in inches. Rotation
 * is yaw on the floor; the check uses an axis-aligned bounding box, not full
 * collision against walls, trim, other furniture or people.
 */
export function furnitureFitCheck(
  room: Pick<RoomRecord, 'ceilingHeightFt' | 'ceilingHeightIn' | 'archetype'> | null,
  subRoom: SubRoomDimension | null,
  item: FurnitureItemInches | null,
  marginIn = 0,
  rotationDeg = 0,
): FurnitureFitResult {
  const w = num(item?.widthIn);
  const d = num(item?.depthIn);
  const h = num(item?.heightIn);
  const roomL = subRoom ? subRoomLengthIn(subRoom) : NaN;
  const roomW = subRoom ? subRoomWidthIn(subRoom) : NaN;
  const roomH = room ? ceilingHeightIn(room) : NaN;
  const margin = Number.isFinite(num(marginIn)) ? Math.max(0, num(marginIn)) : 0;
  const rotation = Number.isFinite(num(rotationDeg)) ? num(rotationDeg) : 0;

  const roomValid = [roomL, roomW].every((n) => Number.isFinite(n) && n > 0);
  const itemValid = [w, d, h].every((n) => Number.isFinite(n) && n > 0);
  const heightKnown = Number.isFinite(roomH) && roomH > 0;
  const valid = roomValid && itemValid;

  const theta = (rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(theta));
  const sin = Math.abs(Math.sin(theta));
  const effectiveWidthIn = itemValid ? w * cos + d * sin : 0;
  const effectiveDepthIn = itemValid ? w * sin + d * cos : 0;

  const checks: FitCheck[] = [];
  const warnings: string[] = [];
  const unverified: string[] = [];

  // --- Floor fit with clearance margin
  let floorFit: FitStatus = 'unknown';
  let shortfallIn = 0;
  if (valid) {
    const needW = effectiveWidthIn + margin;
    const needD = effectiveDepthIn + margin;
    const ok = needW <= roomL && needD <= roomW;
    floorFit = ok ? 'fits' : 'shortfall';
    shortfallIn = ok ? 0 : Math.max(needW - roomL, needD - roomW, 0);
    checks.push({
      key: 'floor',
      label: 'Floor space with clearance',
      status: floorFit,
      shortfallIn: ok ? 0 : Math.round(shortfallIn * 100) / 100,
    });
  } else {
    checks.push({ key: 'floor', label: 'Floor space with clearance', status: 'unknown', note: 'Need room and item measurements.' });
    unverified.push('Room or item dimensions are missing.');
  }

  // --- Ceiling height
  if (heightKnown && itemValid) {
    const ok = h <= roomH;
    checks.push({ key: 'height', label: 'Ceiling height', status: ok ? 'fits' : 'shortfall', shortfallIn: ok ? 0 : Math.round((h - roomH) * 100) / 100 });
    if (!ok) shortfallIn = Math.max(shortfallIn, h - roomH);
  } else {
    checks.push({ key: 'height', label: 'Ceiling height', status: 'unknown', note: 'Ceiling height not verified.' });
    unverified.push('Ceiling height is not verified.');
  }

  // --- Doorway: simplest honest check — does the item fit through the opening
  // at all (minimum dimension vs. door width)? Wall + swing aren't modeled.
  const doorWidth = num(subRoom?.doorWidthIn);
  if (itemValid && Number.isFinite(doorWidth) && doorWidth > 0) {
    const minItemCross = Math.min(w, d);
    const ok = minItemCross <= doorWidth;
    checks.push({
      key: 'doorway',
      label: 'Doorway opening',
      status: ok ? 'fits' : 'shortfall',
      shortfallIn: ok ? 0 : Math.round((minItemCross - doorWidth) * 100) / 100,
      note: ok ? 'Door width only; swing + floor clearance need field check.' : 'Item cannot pass through the recorded door width.',
    });
    if (!ok) shortfallIn = Math.max(shortfallIn, minItemCross - doorWidth);
  } else {
    checks.push({ key: 'doorway', label: 'Doorway opening', status: 'unknown', note: 'Door width not recorded.' });
    unverified.push('Door width is not recorded.');
  }

  // --- Walkway / shared circulation: approximate leftover floor space around
  // the item. Full layout + other furniture aren't checked.
  if (valid) {
    const leftoverW = Math.max(roomL - effectiveWidthIn - margin, 0);
    const leftoverD = Math.max(roomW - effectiveDepthIn - margin, 0);
    const leftover = Math.max(leftoverW, leftoverD);
    checks.push({
      key: 'walkway',
      label: 'Approx. leftover walkway',
      status: 'fits',
      note: `About ${Math.round(leftover * 10) / 10} in on the best side; full-room layout not checked.`,
    });
    if (room?.archetype && (room.archetype.startsWith('SURF_') || room.archetype.startsWith('SAIL_'))) {
      warnings.push('Shared/suite space: check common-area circulation for other people in the room.');
    }
  }

  // --- Real flagged gotchas from room data
  if (subRoom?.windowVariant === 'corner_dual' || num(subRoom?.windowOffsetFromLeftIn) > 0) {
    warnings.push('Window trim on this wall: verify clearance from window frame, trim and ledge.');
  }
  if (subRoom?.windowVariant === 'corner_dual') warnings.push('Corner angles / returns: check clearance in the room corner.');
  if (num(subRoom?.pillarBumpOutIn) >= 6 || num(subRoom?.pillarDepthIn) > 0) {
    warnings.push('Structural pillar / bump-out on this room: check clearance around it.');
  }
  if (subRoom?.closetWall) warnings.push(`Closet on ${subRoom.closetWall} wall: check closet opening and contents clearance.`);
  if (subRoom?.code === 'COMMON') warnings.push('Common / shared space: check clearance for shared use.');

  const checksFailed = checks.filter((c) => c.status === 'shortfall').length;
  const checksUnknown = checks.filter((c) => c.status === 'unknown').length;
  const verdict: FitStatus = checksFailed > 0 ? 'shortfall' : checksUnknown > 0 ? 'unknown' : 'fits';
  const fits = valid && verdict === 'fits';

  if (item?.source && item.source !== 'measured' && item.source !== 'product-spec') {
    unverified.push(`Item dimensions are "${item.source}", not verified.`);
  } else if (!item?.source) {
    unverified.push('Item dimension source not stated.');
  }

  return {
    valid,
    fits,
    verdict,
    checksUnknown,
    effectiveWidthIn,
    effectiveDepthIn,
    roomLengthIn: roomValid ? roomL : 0,
    roomWidthIn: roomValid ? roomW : 0,
    ceilingHeightIn: heightKnown ? roomH : 0,
    itemWidthIn: itemValid ? w : 0,
    itemDepthIn: itemValid ? d : 0,
    itemHeightIn: itemValid ? h : 0,
    marginIn: margin,
    rotationDeg: rotation,
    shortfallIn: Math.round(shortfallIn * 100) / 100,
    checks,
    warnings,
    scope:
      'Axis-aligned bounding box with clearance + height + recorded door width. Not full collision against walls, trim, other furniture, door swing, or people; scale must itself be verified.',
    unverified,
  };
}
