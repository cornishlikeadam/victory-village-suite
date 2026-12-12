import type { DragItem } from './types';

/** One MIME type for everything dragged inside the canvas. */
export const DND_MIME = 'application/x-vv-item';

/** Call from onDragStart on any draggable element. Also sets text/plain so dropping into inputs works. */
export function setDragItem(e: React.DragEvent, item: DragItem) {
  e.dataTransfer.setData(DND_MIME, JSON.stringify(item));
  const plain = item.type === 'text' ? item.text : item.type === 'room' ? item.roomId : item.type === 'image' ? item.caption || '' : item.kind;
  e.dataTransfer.setData('text/plain', plain);
  e.dataTransfer.effectAllowed = 'copyMove';
}

/** Read a dragged item (or null). Works in onDrop; in onDragOver only `hasDragItem` is reliable. */
export function getDragItem(e: React.DragEvent): DragItem | null {
  const raw = e.dataTransfer.getData(DND_MIME);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DragItem;
  } catch {
    return null;
  }
}

export function hasDragItem(e: React.DragEvent) {
  return Array.from(e.dataTransfer.types).includes(DND_MIME);
}

/**
 * Board bodies that accept drops should call this in onDragOver/onDrop and stop propagation,
 * so the canvas-level drop handler (which creates a new board) does not also fire.
 */
export function acceptDrop(e: React.DragEvent) {
  e.preventDefault();
  e.stopPropagation();
  e.dataTransfer.dropEffect = 'copy';
}
