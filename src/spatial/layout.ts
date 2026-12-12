import type { BuildingId } from '../types';
import type { Point } from './types';

export const CAMPUS_KEY = 'vv-spatial-campus-v1';
export const GALAXY_KEY = 'vv-spatial-galaxy-v1';

export const CAMPUS_HOME: Record<BuildingId, Point> = {
  sand: { x: 72, y: 168 },
  sail: { x: 460, y: 64 },
  surf: { x: 840, y: 196 },
};

export function loadLayout(key: string): Record<string, Point> {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '{}') as Record<string, Point>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, Point> = {};
    for (const [id, point] of Object.entries(parsed)) {
      if (point && Number.isFinite(point.x) && Number.isFinite(point.y)) out[id] = { x: point.x, y: point.y };
    }
    return out;
  } catch {
    return {};
  }
}

export function saveLayout(key: string, layout: Record<string, Point>) {
  try {
    localStorage.setItem(key, JSON.stringify(layout));
  } catch {
    /* a full disk keeps the arrangement for this visit */
  }
}
