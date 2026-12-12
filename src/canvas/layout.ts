import type { CanvasNode } from './types';
import type { BoardData } from './types';
import { BOARD_REGISTRY } from './registry';

export type AlignHow = 'left' | 'top' | 'right' | 'bottom' | 'hcenter' | 'vcenter';

export function px(value: unknown, fallback: number) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const n = parseFloat(value);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

export function nodeBox(n: CanvasNode) {
  const w = n.measured?.width ?? px(n.width ?? n.style?.width, 320);
  const h = n.measured?.height ?? px(n.height ?? n.style?.height, 240);
  return { x: n.position.x, y: n.position.y, w, h };
}

/** Position in flow space, including parent frames. */
export function absolutePosition(n: CanvasNode, all: CanvasNode[]) {
  let x = n.position.x;
  let y = n.position.y;
  let parentId = n.parentId;
  const seen = new Set<string>();
  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = all.find((item) => item.id === parentId);
    if (!parent) break;
    x += parent.position.x;
    y += parent.position.y;
    parentId = parent.parentId;
  }
  return { x, y };
}

/** One level of grouping: every frame sits before every board. */
export function orderNodes(nodes: CanvasNode[]): CanvasNode[] {
  return [...nodes.filter((n) => n.type === 'frame'), ...nodes.filter((n) => n.type !== 'frame')];
}

export function prepareNodes(nodes: CanvasNode[]): CanvasNode[] {
  const prepared = nodes.map((n) => {
    if (n.type === 'frame') {
      const w = px(n.measured?.width ?? n.width ?? n.style?.width, 480);
      const h = px(n.measured?.height ?? n.height ?? n.style?.height, 360);
      return {
        ...n,
        width: w,
        height: h,
        dragHandle: '.vv-frame-label',
        style: { ...n.style, width: w, height: h, zIndex: -1 },
      };
    }
    const data = n.data as BoardData;
    const reg = data?.kind ? BOARD_REGISTRY[data.kind] : undefined;
    const w = px(n.measured?.width ?? n.width ?? n.style?.width, reg?.defaultSize.w ?? 360);
    const storedH = px(n.measured?.height ?? n.height ?? n.style?.height, reg?.defaultSize.h ?? 280);
    const h = data?.collapsed ? 44 : storedH;
    return {
      ...n,
      width: w,
      height: h,
      draggable: !data?.pinned,
      dragHandle: '.vv-board-handle',
      style: { ...n.style, width: w, height: h },
    };
  });
  return orderNodes(prepared);
}

function loose(nodes: CanvasNode[], ids: string[]) {
  const chosen = new Set(ids);
  return nodes.filter((n) => chosen.has(n.id) && !(n.parentId && chosen.has(n.parentId)));
}

export function alignNodes(nodes: CanvasNode[], ids: string[], how: AlignHow): CanvasNode[] | null {
  const moving = loose(nodes, ids);
  if (moving.length < 2) return null;
  const boxes = moving.map((n) => ({ n, ...nodeBox(n) }));
  const minX = Math.min(...boxes.map((b) => b.x));
  const maxX = Math.max(...boxes.map((b) => b.x + b.w));
  const minY = Math.min(...boxes.map((b) => b.y));
  const maxY = Math.max(...boxes.map((b) => b.y + b.h));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const next = new Map<string, { x: number; y: number }>();
  for (const b of boxes) {
    let x = b.x;
    let y = b.y;
    if (how === 'left') x = minX;
    if (how === 'right') x = maxX - b.w;
    if (how === 'hcenter') x = midX - b.w / 2;
    if (how === 'top') y = minY;
    if (how === 'bottom') y = maxY - b.h;
    if (how === 'vcenter') y = midY - b.h / 2;
    next.set(b.n.id, { x, y });
  }
  return nodes.map((n) => (next.has(n.id) ? { ...n, position: next.get(n.id)! } : n));
}

export function distributeNodes(nodes: CanvasNode[], ids: string[], axis: 'x' | 'y'): CanvasNode[] | null {
  const moving = loose(nodes, ids);
  if (moving.length < 3) return null;
  const boxes = moving.map((n) => ({ n, ...nodeBox(n) })).sort((a, b) => (axis === 'x' ? a.x - b.x : a.y - b.y));
  const first = boxes[0];
  const last = boxes[boxes.length - 1];
  const span = axis === 'x' ? last.x + last.w - first.x : last.y + last.h - first.y;
  const total = boxes.reduce((sum, b) => sum + (axis === 'x' ? b.w : b.h), 0);
  const gap = (span - total) / (boxes.length - 1);
  let cursor = axis === 'x' ? first.x : first.y;
  const next = new Map<string, { x: number; y: number }>();
  for (const b of boxes) {
    next.set(b.n.id, axis === 'x' ? { x: cursor, y: b.y } : { x: b.x, y: cursor });
    cursor += (axis === 'x' ? b.w : b.h) + gap;
  }
  return nodes.map((n) => (next.has(n.id) ? { ...n, position: next.get(n.id)! } : n));
}

/** Pack boards into rows, starting at the selection's top-left. */
export function tidyNodes(nodes: CanvasNode[], ids: string[]): CanvasNode[] | null {
  const moving = loose(nodes, ids).filter((n) => n.type === 'board');
  if (moving.length < 2) return null;
  const boxes = moving.map((n) => ({ n, ...nodeBox(n) })).sort((a, b) => a.y - b.y || a.x - b.x);
  const minX = Math.min(...boxes.map((b) => b.x));
  const minY = Math.min(...boxes.map((b) => b.y));
  const rowW = Math.max(720, Math.max(...boxes.map((b) => b.x + b.w)) - minX);
  const gap = 28;
  let x = minX;
  let y = minY;
  let rowH = 0;
  const next = new Map<string, { x: number; y: number }>();
  for (const b of boxes) {
    if (x > minX && x + b.w > minX + rowW) {
      x = minX;
      y += rowH + gap;
      rowH = 0;
    }
    next.set(b.n.id, { x, y });
    x += b.w + gap;
    rowH = Math.max(rowH, b.h);
  }
  return nodes.map((n) => (next.has(n.id) ? { ...n, position: next.get(n.id)! } : n));
}

export function groupNodes(nodes: CanvasNode[], ids: string[], frameId: string, title: string): CanvasNode[] | null {
  const chosen = new Set(ids);
  const moving = nodes.filter((n) => chosen.has(n.id) && n.type === 'board' && !n.parentId);
  if (moving.length < 2) return null;
  const boxes = moving.map((n) => ({ n, ...nodeBox(n) }));
  const pad = 40;
  const minX = Math.min(...boxes.map((b) => b.x)) - pad;
  const minY = Math.min(...boxes.map((b) => b.y)) - pad;
  const maxX = Math.max(...boxes.map((b) => b.x + b.w)) + pad;
  const maxY = Math.max(...boxes.map((b) => b.y + b.h)) + pad;
  const w = maxX - minX;
  const h = maxY - minY;
  const frame: CanvasNode = {
    id: frameId,
    type: 'frame',
    position: { x: minX, y: minY },
    width: w,
    height: h,
    style: { width: w, height: h, zIndex: -1 },
    dragHandle: '.vv-frame-label',
    data: { title },
  };
  const placed = new Map(boxes.map((b) => [b.n.id, { x: b.x - minX, y: b.y - minY }]));
  const next = nodes.map((n) =>
    placed.has(n.id) ? { ...n, parentId: frameId, extent: 'parent' as const, position: placed.get(n.id)! } : n
  );
  return orderNodes([frame, ...next]);
}

export function ungroupFrame(nodes: CanvasNode[], frameId: string): CanvasNode[] | null {
  const frame = nodes.find((n) => n.id === frameId && n.type === 'frame');
  if (!frame) return null;
  const origin = absolutePosition(frame, nodes);
  const next = nodes
    .filter((n) => n.id !== frameId)
    .map((n) => {
      if (n.parentId !== frameId) return n;
      const { parentId: _parent, extent: _extent, ...rest } = n;
      return { ...rest, position: { x: origin.x + n.position.x, y: origin.y + n.position.y } } as CanvasNode;
    });
  return orderNodes(next);
}

export function selfCheckLayout(): string[] {
  const board = (id: string, x: number, y: number, w: number, h: number): CanvasNode => ({
    id,
    type: 'board',
    position: { x, y },
    width: w,
    height: h,
    data: { kind: 'note', title: id },
    dragHandle: '.vv-board-handle',
  });
  const problems: string[] = [];
  const nodes = [board('a', 0, 10, 100, 40), board('b', 120, 80, 100, 40), board('c', 500, 200, 100, 40)];
  const left = alignNodes(nodes, ['a', 'b', 'c'], 'left');
  if (!left || left.some((n) => n.type === 'board' && n.position.x !== 0)) problems.push('align left');
  const row = distributeNodes(nodes, ['a', 'b', 'c'], 'x');
  const at = (list: CanvasNode[] | null, id: string) => list?.find((n) => n.id === id)?.position.x;
  if (!row || at(row, 'a') !== 0 || at(row, 'b') !== 250 || at(row, 'c') !== 500) problems.push('distribute');
  const tidy = tidyNodes(nodes, ['a', 'b', 'c']);
  if (!tidy) problems.push('tidy');
  const grouped = groupNodes(nodes, ['a', 'b'], 'f1', 'Group 1');
  if (!grouped || grouped[0]?.id !== 'f1') problems.push('group order');
  const child = grouped?.find((n) => n.id === 'a');
  if (!child || child.parentId !== 'f1') problems.push('group parent');
  const flat = grouped ? ungroupFrame(grouped, 'f1') : null;
  if (!flat || flat.some((n) => n.id === 'f1' || n.parentId === 'f1')) problems.push('ungroup');
  const a = flat?.find((n) => n.id === 'a');
  if (!a || Math.round(a.position.x) !== 0) problems.push('ungroup position');
  return problems;
}
