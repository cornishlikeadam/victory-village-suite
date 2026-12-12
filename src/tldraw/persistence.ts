import { getSnapshot, loadSnapshot, type Editor, type TLEditorSnapshot } from 'tldraw';
import { loadLocalDoc } from '../canvas/persistence';
import type { CanvasDoc } from '../canvas/types';

const KEY = 'vv-tldraw-v1';

/**
 * Local backup for the draw layer.
 * `canvasDoc` is a copy of the board-canvas backup. This file does not write that backup.
 */
export interface TldrawBackup {
  version: 1;
  kind: 'vv-tldraw-backup';
  updatedAt: string;
  canvasDoc: CanvasDoc | null;
  snapshot: TLEditorSnapshot;
}

export function loadTldrawBackup(): TldrawBackup | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const doc = JSON.parse(raw) as TldrawBackup;
    if (doc?.version !== 1 || doc.kind !== 'vv-tldraw-backup' || !doc.snapshot) return null;
    return doc;
  } catch {
    return null;
  }
}

export function saveTldrawBackup(editor: Editor): boolean {
  const doc: TldrawBackup = {
    version: 1,
    kind: 'vv-tldraw-backup',
    updatedAt: new Date().toISOString(),
    canvasDoc: loadLocalDoc(),
    snapshot: getSnapshot(editor.store),
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(doc));
    return true;
  } catch {
    return false;
  }
}

export function applyTldrawBackup(editor: Editor, backup: TldrawBackup) {
  loadSnapshot(editor.store, backup.snapshot);
}
