import type { RoomStatus } from '../types';
import type { RoomShapeProps } from './types';

/** Starter palette. Field words sit on the sticker; these colors stay on the card edge. */
export const STATUS_COLORS: Record<RoomShapeProps['status'], string> = {
  'not-visited': '#666',
  measured: '#f7931a',
  '3d-done': '#4ade80',
  'cant-enter': '#f87171',
  occupied: '#60a5fa',
};

export const STATUS_WORD: Record<RoomShapeProps['status'], string> = {
  'not-visited': 'To do',
  measured: 'Measured',
  '3d-done': '3D done',
  'cant-enter': "Can't enter",
  occupied: 'Occupied',
};

const SOURCE_WORD: Record<RoomStatus, string> = {
  unvisited: 'To do',
  occupied_skip: "Can't enter",
  measured: 'Measured',
  cloned_archetype: 'Copy',
  rendered_uploaded: '3D done',
};

export function toDrawStatus(status: RoomStatus, occupancy?: string): RoomShapeProps['status'] {
  if (status === 'rendered_uploaded') return '3d-done';
  if (status === 'occupied_skip') return 'cant-enter';
  if (status === 'measured' || status === 'cloned_archetype') return 'measured';
  if (occupancy === 'occupied') return 'occupied';
  return 'not-visited';
}

export function statusWord(status: RoomShapeProps['status'], sourceStatus?: string): string {
  if (sourceStatus && sourceStatus in SOURCE_WORD) return SOURCE_WORD[sourceStatus as RoomStatus];
  return STATUS_WORD[status] || status;
}
