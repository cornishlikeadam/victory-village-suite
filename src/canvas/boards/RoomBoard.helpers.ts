import type { RoomStatus } from '../../types';
import { ARCHETYPE_CATALOG } from '../../data/victoryVillageData';
import type { RoomRecord } from '../../types';

/** Field-work status, in the order the work happens. Plain words for a property manager. */
export const STATUS_ORDER: RoomStatus[] = ['unvisited', 'occupied_skip', 'measured', 'cloned_archetype', 'rendered_uploaded'];

export const STATUS_LABEL: Record<RoomStatus, string> = {
  unvisited: 'To do',
  occupied_skip: "Can't enter",
  measured: 'Measured',
  cloned_archetype: 'Copy',
  rendered_uploaded: '3D done',
};

export const STATUS_HINT: Record<RoomStatus, string> = {
  unvisited: 'Not visited yet',
  occupied_skip: 'Could not get into the unit',
  measured: 'Measured on site',
  cloned_archetype: 'Copied from a matching unit type',
  rendered_uploaded: '3D floor plan finished and uploaded',
};

/** "Sand 2-Bedroom / 1-Bath Apartment (Rooms A & B ...)" -> "Sand 2-Bedroom / 1-Bath Apartment" */
export function unitTypeInfo(room: Pick<RoomRecord, 'archetype'>) {
  const entry = ARCHETYPE_CATALOG[room.archetype];
  const full = entry?.title ?? room.archetype;
  const short = full.split(' (')[0].trim() || full;
  return { full, short, beds: entry?.occupancyBeds, baths: entry?.bathrooms };
}

/** "just now", "5 min ago", "yesterday", "3 days ago", "Mar 4" */
export function relativeTime(iso: string | undefined, now = Date.now()): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const diff = Math.max(0, now - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
  }
  const d = new Date(t);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

/** Full date and time for title attributes. */
export function fullDate(iso: string | undefined): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  return new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
