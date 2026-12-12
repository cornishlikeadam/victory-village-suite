import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calculator,
  Download,
  FileSpreadsheet,
  FolderSync,
  Layers,
  List,
  Map as MapIcon,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,

  Search,
  Upload,
} from 'lucide-react';
import { BUILDINGS } from '../data/victoryVillageData';
import { SAND_OWN_RENDER_PACKS } from '../data/sandOwnRenders';
import type { BuildingId, RoomRecord, RoomStatus } from '../types';
import './field-studio.css';

export type PadTab = 'workspace' | 'directory_suite' | 'field_calculator' | 'starrez_deduplicator' | 'furniture_formulas' | 'boards';

type Props = {
  rooms: RoomRecord[];
  selectedRoom: RoomRecord;
  starRezFileCount: number;
  oneDriveUrl: string;
  onSelectRoom: (room: RoomRecord) => void;
  onOpenBuilding: (building: BuildingId) => void;
  onOpenTab: (tab: PadTab) => void;
  /** Select a room and open it in Rooms. */
  onOpenRoom: (room: RoomRecord) => void;
  onImport: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  importStatus?: string;
  /** Leave the classic pad and open the canvas home. */
  onOpenCanvas?: () => void;
  /** Open the tldraw layer. The classic pad stays available. */
  onOpenDraw?: () => void;
};

type BoxId = 'attention' | 'boards' | 'workspace' | 'sand' | 'sail' | 'surf' | 'room' | 'measure' | 'files' | 'math' | 'cloud' | 'source' | 'export';
type Pos = { x: number; y: number };

const BOX_W = 300;
const SEED_W = 230;
const SEED_H = 60;
const LAYOUT_KEY = 'vv-pad-layout-v2';
const CAMERA_KEY = 'vv-pad-camera-v1';
const VIEW_KEY = 'vv-pad-view-v1';

// World coordinates of each box's top-left corner. The seed sits at 0,0.
// Columns are 300 wide with 40 between them; the first two rows are what a manager needs first.
const DEFAULT_LAYOUT: Record<BoxId, Pos> = {
  // Above the seed: the three buildings and what needs attention.
  attention: { x: -660, y: -400 },
  sand: { x: -320, y: -400 },
  sail: { x: 20, y: -400 },
  surf: { x: 360, y: -400 },
  // Below the seed: the selected unit and the pages that work on it.
  room: { x: -660, y: 70 },
  workspace: { x: -320, y: 70 },
  boards: { x: 20, y: 70 },
  measure: { x: 360, y: 70 },
  // Reference tools further right; Fit shows them all.
  files: { x: 720, y: -400 },
  math: { x: 1060, y: -400 },
  cloud: { x: 720, y: 70 },
  source: { x: 1060, y: 70 },
  export: { x: 1400, y: -400 },
};
const MAIN_BOXES: BoxId[] = ['sand', 'sail', 'surf', 'attention', 'room', 'workspace', 'boards', 'measure'];

const EDGE_LABEL: Record<BoxId, string> = {
  attention: 'needs attention',
  boards: 'floors',
  workspace: 'tasks',
  sand: 'building',
  sail: 'building',
  surf: 'building',
  room: 'selected unit',
  measure: 'sizes',
  files: 'StarRez',
  math: 'furniture',
  cloud: 'OneDrive',
  source: 'source',
  export: 'backup',
};

const ZOOM_DOCS: Array<{ id: BuildingId; url: string }> = [
  { id: 'sand', url: 'https://docs.zoom.us/database/6fneWQDSQfK44tzJcoiEnA' },
  { id: 'sail', url: 'https://docs.zoom.us/database/ZPAvSzloSj-pelLnICGi_w' },
  { id: 'surf', url: 'https://docs.zoom.us/database/rwsNaFveScyMakKrz5UHoA' },
];

export const STATUS_PARTS: Array<[RoomStatus, string, string]> = [
  ['rendered_uploaded', 'rgb(var(--c-4cc38a))', '3D done'],
  ['measured', 'rgb(var(--c-f59e0b))', 'Measured'],
  ['cloned_archetype', 'rgb(var(--c-cfc9be))', 'Copy'],
  ['occupied_skip', 'rgb(var(--c-e5484d))', 'Occupied'],
  ['unvisited', 'rgb(var(--c-525252))', 'To do'],
];

function readLayout(): Record<BoxId, Pos> {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const out = { ...DEFAULT_LAYOUT };
      (Object.keys(DEFAULT_LAYOUT) as BoxId[]).forEach((k) => {
        const p = parsed?.[k];
        if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) out[k] = { x: p.x, y: p.y };
      });
      return out;
    }
  } catch {
    // storage can be blocked; the default layout still works
  }
  return { ...DEFAULT_LAYOUT };
}

function useIsPhone() {
  const query = '(max-width: 767px)';
  const [isPhone, setIsPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setIsPhone(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return isPhone;
}

function buildingCounts(rooms: RoomRecord[], b: BuildingId) {
  const inB = rooms.filter((r) => r.building === b);
  const count = (st: RoomStatus) => inB.filter((r) => r.status === st).length;
  const done = count('rendered_uploaded') + count('measured') + count('cloned_archetype');
  return { inB, count, done, pct: inB.length ? Math.round((done / inB.length) * 100) : 0 };
}

/** The room box picture, with loading, broken and retry states. Keyed by room so state never leaks. */
function RoomThumb({ src, alt }: { src: string; alt: string }) {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const url = attempt ? `${src}${src.includes('?') ? '&' : '?'}retry=${attempt}` : src;
  return (
    <>
      {state !== 'ok' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-[0.8125rem] text-[rgb(var(--c-a1a1a6))]">
          {state === 'loading' ? (
            <span className="animate-pulse">Loading the overhead view…</span>
          ) : (
            <>
              <span>The picture did not load.</span>
              <button
                type="button"
                onClick={() => { setState('loading'); setAttempt((a) => a + 1); }}
                className="min-h-11 md:min-h-9 px-4 rounded-full border hairline-border-strong bg-[rgb(var(--c-19191b))] text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-232325))] active:bg-[rgb(var(--c-2e2e32))] transition-colors"
              >
                Try again
              </button>
            </>
          )}
        </div>
      )}
      <img
        key={url}
        src={url}
        alt={alt}
        draggable={false}
        onLoad={() => setState('ok')}
        onError={() => setState('error')}
        className={`h-full w-full object-contain bg-white transition-opacity duration-200 ${state === 'ok' ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* One browser-style box                                               */
/* ------------------------------------------------------------------ */

type BoxProps = {
  id: BoxId;
  tag: string;
  tagColor: string;
  address: string;
  title: string;
  status: string;
  highlight?: boolean;
  onDragStart?: (e: React.PointerEvent, id: BoxId) => void;
  action?: React.ReactNode;
  children: React.ReactNode;
  style?: React.CSSProperties;
  className?: string;
  /** Hide the title and status line (the tag already names the panel). */
  compact?: boolean;
};

function PadBox({ id, tag, tagColor, address, title, status, highlight, onDragStart, action, children, style, className = '', compact = false }: BoxProps) {
  return (
    <article
      aria-label={title}
      data-box={id}
      style={style}
      className={`field-window flex flex-col rounded-[14px] border hairline-border-strong bg-[rgb(var(--c-19191b))] card-shadow overflow-hidden transition-shadow duration-200 ${
        highlight ? 'ring-2 ring-[rgb(var(--c-f59e0b))] ring-offset-2 ring-offset-[rgb(var(--page))]' : ''
      } ${className}`}
    >
      {/* Address bar: the drag handle */}
      <div
        onPointerDown={onDragStart ? (e) => onDragStart(e, id) : undefined}
        className={`field-window-bar flex items-center gap-2 px-2.5 h-10 border-b hairline-border bg-[rgb(var(--c-232325))] select-none ${
          onDragStart ? 'cursor-grab active:cursor-grabbing touch-none' : ''
        }`}
      >
        <span className="field-window-tag inline-flex items-center gap-1.5 h-6 px-2 rounded-[8px] bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[0.75rem] font-semibold tracking-[0.04em] text-[rgb(var(--c-ededed))]">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: tagColor }} aria-hidden="true" />
          {tag}
        </span>
        <span className="flex-1 min-w-0 truncate font-mono text-[0.75rem] text-[rgb(var(--c-a1a1a6))]">{address}</span>
      </div>
      <div className="field-window-content flex-1 p-3">{children}</div>
      <div className="field-window-foot px-3 pb-3 space-y-2">
        <h3 className={compact ? 'sr-only' : 'text-[0.9375rem] font-semibold leading-[1.25rem] text-[rgb(var(--c-ededed))]'}>{title}</h3>
        {!compact && <p className="field-window-status font-mono text-[0.75rem] leading-[1.125rem] px-2 py-1 rounded-[8px] bg-[rgb(var(--c-232325))] text-[rgb(var(--c-a1a1a6))] truncate" title={status}>
          {status}
        </p>}
        {action && <div className="flex justify-end">{action}</div>}
      </div>
    </article>
  );
}

const openBtn =
  'inline-flex items-center gap-1.5 min-h-11 md:min-h-9 px-3.5 rounded-full border hairline-border-strong bg-[rgb(var(--c-19191b))] text-[0.8125rem] font-medium text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-232325))] hover:border-[rgb(var(--c-f59e0b)/0.6)] active:bg-[rgb(var(--c-2e2e32))] transition-colors';

/* ------------------------------------------------------------------ */
/* The pad                                                             */
/* ------------------------------------------------------------------ */

export function VillagePad({
  rooms,
  selectedRoom,
  starRezFileCount,
  oneDriveUrl,
  onSelectRoom,
  onOpenBuilding,
  onOpenTab,
  onOpenRoom,
  onImport,
  onExportCsv,
  onExportJson,
  importStatus = '',
  onOpenCanvas,
  onOpenDraw,
}: Props) {
  const isPhone = useIsPhone();
  const [view, setView] = useState<'map' | 'outline'>(() => {
    try {
      const v = localStorage.getItem(VIEW_KEY);
      if (v === 'map' || v === 'outline') return v;
    } catch {
      // ignore
    }
    return 'map';
  });
  const effectiveView = isPhone ? 'outline' : view;
  const setViewSaved = (v: 'map' | 'outline') => {
    setView(v);
    try { localStorage.setItem(VIEW_KEY, v); } catch { /* ignore */ }
  };

  const [layout, setLayout] = useState<Record<BoxId, Pos>>(readLayout);
  // The camera survives leaving the Pad and coming back in the same visit.
  const savedCamera = useMemo(() => {
    try {
      const c = JSON.parse(sessionStorage.getItem(CAMERA_KEY) || 'null');
      const sameWindow = c && Math.abs((c.w ?? 0) - window.innerWidth) < 40 && Math.abs((c.h ?? 0) - window.innerHeight) < 40;
      if (sameWindow && Number.isFinite(c.zoom) && Number.isFinite(c.x) && Number.isFinite(c.y)) return c as { zoom: number; x: number; y: number };
    } catch { /* storage blocked: fit instead */ }
    return null;
  }, []);
  const [zoom, setZoom] = useState(savedCamera?.zoom ?? 0.85);
  const [pan, setPan] = useState<Pos>(savedCamera ? { x: savedCamera.x, y: savedCamera.y } : { x: 0, y: 0 });
  const cameraRef = useRef({ zoom, x: pan.x, y: pan.y });
  cameraRef.current = { zoom, x: pan.x, y: pan.y };
  useEffect(() => {
    const save = () => {
      try { sessionStorage.setItem(CAMERA_KEY, JSON.stringify({ ...cameraRef.current, w: window.innerWidth, h: window.innerHeight })); } catch { /* ignore */ }
    };
    const t = window.setTimeout(save, 200);
    return () => window.clearTimeout(t);
  }, [zoom, pan]);
  // Write the last view when leaving the Pad, so a quick click away does not lose it.
  useEffect(() => () => {
    try { sessionStorage.setItem(CAMERA_KEY, JSON.stringify({ ...cameraRef.current, w: window.innerWidth, h: window.innerHeight })); } catch { /* ignore */ }
  }, []);
  const [heights, setHeights] = useState<Partial<Record<BoxId, number>>>({});
  const [flash, setFlash] = useState<BoxId | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  // The top bar wraps on narrower windows; fit the panels below whatever height it takes.
  const [mastheadH, setMastheadH] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = document.querySelector<HTMLElement>('.field-pad-bar');
    if (!el) return;
    setMastheadH(el.offsetHeight + 12);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setMastheadH(el.offsetHeight + 12));
    ro.observe(el);
    return () => ro.disconnect();
  }, [effectiveView]);
  const worldRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // ---------- room search (omnibar) ----------
  const [query, setQuery] = useState('');
  const [searchMsg, setSearchMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const pickRoom = (match: RoomRecord) => {
    onSelectRoom(match);
    searchRef.current?.focus();
    setSearchMsg({ kind: 'ok', text: `${BUILDINGS[match.building].name.replace(' at Victory Village', '')} ${match.roomNumber} is now the selected unit.` });
    setFlash('room');
    window.setTimeout(() => setFlash(null), 1600);
    if (effectiveView === 'map') centerOn('room');
    else document.getElementById('pad-outline-room')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const runSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim().toLowerCase();
    if (!q) {
      setSearchMsg({ kind: 'error', text: 'Type a room number first, like 1211.' });
      searchRef.current?.focus();
      return;
    }
    const num = q.replace(/[^0-9]/g, '');
    const bWord = (['sand', 'sail', 'surf'] as BuildingId[]).find((b) => q.includes(b));
    // Unit numbers are unique across buildings (the first digit is the building), so one match is enough.
    const match = rooms.find((r) => r.roomNumber === num && (!bWord || r.building === bWord));
    if (!match) {
      setSearchMsg({
        kind: 'error',
        text: `No unit “${query.trim()}” in Sand, Sail or Surf. Unit numbers look like 1211, 2204 or 3106.`,
      });
      searchRef.current?.focus();
      return;
    }
    pickRoom(match);
  };

  // ---------- measuring boxes so connectors meet their edges ----------
  useLayoutEffect(() => {
    if (effectiveView !== 'map' || !worldRef.current) return;
    const next: Partial<Record<BoxId, number>> = {};
    worldRef.current.querySelectorAll<HTMLElement>('[data-box]').forEach((el) => {
      next[el.dataset.box as BoxId] = el.offsetHeight;
    });
    setHeights((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  });

  const fit = useCallback((readable = false) => {
    const el = canvasRef.current;
    if (!el) return;
    const ids = readable ? MAIN_BOXES : (Object.keys(layout) as BoxId[]);
    const xs: number[] = [-SEED_W / 2, SEED_W / 2];
    const ys: number[] = [-SEED_H / 2, SEED_H / 2];
    ids.forEach((k) => {
      xs.push(layout[k].x, layout[k].x + BOX_W);
      ys.push(layout[k].y, layout[k].y + (heights[k] ?? 300));
    });
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    // A short field index sits above the working paper; the tools retain the full width.
    const left = 24;
    const top = (mastheadH ?? 84) + 24, bottom = 76, right = 24;
    const w = el.clientWidth - left - right, h = el.clientHeight - top - bottom;
    const exact = Math.min(1, Math.min(w / (maxX - minX), h / (maxY - minY)));
    // Keep text readable on the first view, but never so zoomed that whole columns fall off a small screen.
    const z = readable ? Math.max(exact, exact >= 0.55 ? 0.8 : 0.6) : Math.max(0.35, exact);
    setZoom(z);
    // When the readable view is wider than the window, start at the left so the buildings show first.
    const spareX = w - (maxX - minX) * z;
    const spareY = h - (maxY - minY) * z;
    setPan({ x: left + Math.max(0, spareX / 2) - minX * z, y: top + Math.max(0, spareY / 2) - minY * z });
  }, [layout, heights, mastheadH]);

  const centerOn = (id: BoxId) => {
    const el = canvasRef.current;
    if (!el) return;
    const p = layout[id];
    setPan({ x: el.clientWidth / 2 - (p.x + BOX_W / 2) * zoom, y: el.clientHeight / 2 - (p.y + (heights[id] ?? 300) / 2) * zoom });
  };

  // Fit once the boxes have been measured
  const fittedRef = useRef(Boolean(savedCamera));
  useEffect(() => {
    if (effectiveView !== 'map') { fittedRef.current = false; return; }
    if (!fittedRef.current && mastheadH !== null && Object.keys(heights).length >= MAIN_BOXES.length) {
      fittedRef.current = true;
      fit(true);
    }
  }, [heights, effectiveView, fit, mastheadH]);

  const zoomBy = (factor: number, cx?: number, cy?: number) => {
    const el = canvasRef.current;
    if (!el) return;
    const px = cx ?? el.clientWidth / 2;
    const py = cy ?? el.clientHeight / 2;
    setZoom((z) => {
      const nz = Math.max(0.35, Math.min(1.6, z * factor));
      setPan((p) => ({ x: px - ((px - p.x) / z) * nz, y: py - ((py - p.y) / z) * nz }));
      return nz;
    });
  };

  // ---------- dragging boxes and panning the paper ----------
  const dragRef = useRef<
    | { kind: 'box'; id: BoxId; startX: number; startY: number; orig: Pos }
    | { kind: 'pan'; startX: number; startY: number; orig: Pos }
    | null
  >(null);

  const onBoxDragStart = (e: React.PointerEvent, id: BoxId) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { kind: 'box', id, startX: e.clientX, startY: e.clientY, orig: layout[id] };
  };
  const onPaperDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('article,button,a,input,form')) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, orig: pan };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (d.kind === 'pan') setPan({ x: d.orig.x + dx, y: d.orig.y + dy });
    else setLayout((l) => ({ ...l, [d.id]: { x: Math.round(d.orig.x + dx / zoom), y: Math.round(d.orig.y + dy / zoom) } }));
  };
  const onPointerUp = () => {
    if (dragRef.current?.kind === 'box') {
      setLayout((l) => {
        try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(l)); } catch { /* ignore */ }
        return l;
      });
    }
    dragRef.current = null;
  };

  // Wheel: plain wheel pans, pinch or ctrl/cmd + wheel zooms
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || effectiveView !== 'map') return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect();
        zoomBy(e.deltaY < 0 ? 1.08 : 1 / 1.08, e.clientX - rect.left, e.clientY - rect.top);
      } else {
        setPan((p) => ({ x: p.x - e.deltaX, y: p.y - e.deltaY }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  const onCanvasKey = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const step = 60;
    if (e.key === 'ArrowLeft') setPan((p) => ({ ...p, x: p.x + step }));
    else if (e.key === 'ArrowRight') setPan((p) => ({ ...p, x: p.x - step }));
    else if (e.key === 'ArrowUp') setPan((p) => ({ ...p, y: p.y + step }));
    else if (e.key === 'ArrowDown') setPan((p) => ({ ...p, y: p.y - step }));
    else if (e.key === '+' || e.key === '=') zoomBy(1.15);
    else if (e.key === '-') zoomBy(1 / 1.15);
    else if (e.key === '0') fit();
    else return;
    e.preventDefault();
  };

  const [undoLayout, setUndoLayout] = useState<Record<BoxId, Pos> | null>(null);
  const resetLayout = () => {
    setUndoLayout(layout);
    setLayout({ ...DEFAULT_LAYOUT });
    try { localStorage.removeItem(LAYOUT_KEY); } catch { /* ignore */ }
    window.setTimeout(() => fit(true), 0);
    window.setTimeout(() => setUndoLayout(null), 8000);
  };
  const undoReset = () => {
    if (!undoLayout) return;
    setLayout(undoLayout);
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(undoLayout)); } catch { /* ignore */ }
    setUndoLayout(null);
  };

  // ---------- box contents ----------
  const totals = useMemo(() => {
    const beds = (['sand', 'sail', 'surf'] as BuildingId[]).reduce((n, b) => n + BUILDINGS[b].totalBedsEstimate, 0);
    return { units: rooms.length, beds };
  }, [rooms]);

  // What a manager should look at first, from fields every room record has.
  const attention = useMemo(() => {
    // Only status-backed numbers: the photo and fire-map flags are seed values nothing in the app updates.
    const occupied = rooms.filter((r) => r.status === 'occupied_skip');
    const notVisited = rooms.filter((r) => r.status === 'unvisited');
    const measuredNo3d = rooms.filter((r) => r.status === 'measured' || r.status === 'cloned_archetype');
    const byBuilding = (list: RoomRecord[]) =>
      (['sand', 'sail', 'surf'] as BuildingId[])
        .map((b) => [b, list.filter((r) => r.building === b).length] as const)
        .filter(([, n]) => n > 0)
        .map(([b, n]) => `${BUILDINGS[b].name.replace(' at Victory Village', '')} ${n}`)
        .join(' · ');
    return { occupied, notVisited, measuredNo3d, byBuilding };
  }, [rooms]);

  const pack = selectedRoom.building === 'sand' ? SAND_OWN_RENDER_PACKS[selectedRoom.roomNumber] : undefined;
  const shortName = (b: BuildingId) => BUILDINGS[b].name.replace(' at Victory Village', '');

  const boxes: Array<{ id: BoxId; node: (drag?: BoxProps['onDragStart'], style?: React.CSSProperties) => React.ReactNode }> = [
    ...(['sand', 'sail', 'surf'] as BuildingId[]).map((b) => ({
      id: b as BoxId,
      node: (drag?: BoxProps['onDragStart'], style?: React.CSSProperties) => {
        const c = buildingCounts(rooms, b);
        return (
          <PadBox
            key={b}
            id={b}
            tag="Building"
            tagColor="rgb(var(--c-85858b))"
            address={`vv://${b}`}
            title={BUILDINGS[b].name}
            status={`${c.done} of ${c.inB.length} units documented · ${BUILDINGS[b].totalBedsEstimate} beds`}
            onDragStart={drag}
            style={style}
            action={
              <button type="button" className={openBtn} aria-label={`Open ${BUILDINGS[b].name} rooms`} onClick={() => onOpenBuilding(b)}>
                Open rooms <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            }
          >
            <div className="field-building-ledger">
              <div><strong>{c.inB.length}</strong><span>units</span></div>
              <dl>
                <div><dt>3D done</dt><dd>{c.count('rendered_uploaded')}</dd></div>
                <div><dt>Measured</dt><dd>{c.count('measured')}</dd></div>
                <div><dt>Not visited</dt><dd>{c.count('unvisited')}</dd></div>
                <div><dt>Can't enter</dt><dd>{c.count('occupied_skip')}</dd></div>
              </dl>
            </div>
            <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-[rgb(var(--c-232325))]" aria-hidden="true">
              {STATUS_PARTS.map(([st, color]) =>
                c.count(st) > 0 ? <span key={st} style={{ width: `${(c.count(st) / c.inB.length) * 100}%`, background: color }} /> : null
              )}
            </div>
            <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[0.75rem] font-mono text-[rgb(var(--c-a1a1a6))]">
              {STATUS_PARTS.map(([st, color, label]) =>
                c.count(st) > 0 ? (
                  <li key={st} className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full" style={{ background: color }} aria-hidden="true" />
                    {c.count(st)} {label.toLowerCase()}
                  </li>
                ) : null
              )}
            </ul>
          </PadBox>
        );
      },
    })),
    {
      id: 'attention',
      node: (drag, style) => (
        <PadBox
          key="attention"
          id="attention"
          tag="Needs attention"
          tagColor="rgb(var(--c-e5484d))"
          address="vv://attention"
          title="What to look at next"
          status={`${attention.notVisited.length} units still need a visit`}
          compact
          onDragStart={drag}
          style={style}
          action={
            <button type="button" className={openBtn} onClick={() => onOpenTab('boards')}>
              See by floor <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          }
        >
          <ul className="field-attention">
            <li>
              <div><strong>{attention.occupied.length}</strong><span>Can't enter yet (occupied, on the skip list)</span></div>
              {attention.occupied.length > 0 && (
                <div className="field-attention-rooms">
                  {attention.occupied.slice(0, 3).map((r) => (
                    <button key={r.id} type="button" onClick={() => onOpenRoom(r)} aria-label={`Open ${shortName(r.building)} ${r.roomNumber}`}>
                      {shortName(r.building)} {r.roomNumber}
                    </button>
                  ))}
                </div>
              )}
              {attention.occupied.length > 3 && <small>+{attention.occupied.length - 3} more on the floor boards</small>}
            </li>
            <li><div><strong>{attention.notVisited.length}</strong><span>Not visited yet</span></div><small>{attention.byBuilding(attention.notVisited)}</small></li>
            <li><div><strong>{attention.measuredNo3d.length}</strong><span>Measured, 3D views not done yet</span></div><small>{attention.byBuilding(attention.measuredNo3d) || 'None waiting'}</small></li>
          </ul>
        </PadBox>
      ),
    },
    {
      id: 'boards',
      node: (drag, style) => (
        <PadBox
          key="boards"
          id="boards"
          tag="Floors"
          tagColor="rgb(var(--c-85858b))"
          address="vv://floors"
          title="Floor boards"
          status="Every floor, unit by unit, done and not done"
          onDragStart={drag}
          style={style}
          action={
            <button type="button" className={openBtn} onClick={() => onOpenTab('boards')}>
              Open floors <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          }
        >
          <div className="flex items-center gap-3">
            <Layers className="field-tool-icon w-4 h-4 text-[rgb(var(--c-a1a1a6))]" aria-hidden="true" />
            <p className="text-[0.8125rem] leading-[1.25rem] text-[rgb(var(--c-a1a1a6))]">
              Walk a building floor by floor. Tap any unit to open it.
            </p>
          </div>
        </PadBox>
      ),
    },
    {
      id: 'room',
      node: (drag, style) => (
        <PadBox
          key="room"
          id="room"
          tag="Selected unit"
          tagColor="rgb(var(--c-f59e0b))"
          address={`vv://${selectedRoom.building}/${selectedRoom.roomNumber}`}
          title={`${shortName(selectedRoom.building)} ${selectedRoom.roomNumber}`}
          status={pack || selectedRoom.status === 'rendered_uploaded' ? 'Floor plan and 3D views ready' : 'No floor plan made for this unit yet'}
          highlight={flash === 'room'}
          onDragStart={drag}
          style={style}
          action={
            <button type="button" className={openBtn} onClick={() => onOpenRoom(selectedRoom)}>
              Open unit <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          }
        >
          <div className="relative aspect-[16/10] w-full rounded-[8px] overflow-hidden bg-[rgb(var(--c-232325))] border hairline-border">
            {pack ? (
              <RoomThumb key={selectedRoom.id} src={`${pack.dir}/${pack.code}.jpg?${pack.v}`} alt={pack.overheadAlt} />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center">
                {selectedRoom.status === 'rendered_uploaded' ? (
                  <>
                    <span className="text-[0.9375rem] font-medium text-[rgb(var(--c-ededed))]">Floor plan ready</span>
                    <span className="text-[0.8125rem] text-[rgb(var(--c-85858b))]">Open the unit to see its floor plan and 3D views.</span>
                  </>
                ) : (
                  <>
                    <span className="text-[0.9375rem] font-medium text-[rgb(var(--c-ededed))]">No floor plan yet</span>
                    <span className="text-[0.8125rem] text-[rgb(var(--c-85858b))]">Its sizes and a type sketch are in the unit page.</span>
                  </>
                )}
              </div>
            )}
          </div>
        </PadBox>
      ),
    },
    {
      id: 'workspace',
      node: (drag, style) => (
        <PadBox key="workspace" id="workspace" tag="Workspace" tagColor="rgb(var(--c-85858b))"
          address={`vv://workspace/${selectedRoom.roomNumber}`} title="Unit tasks and notes"
          status="Assign checks, leave notes, attach sources" onDragStart={drag} style={style}
          action={<button type="button" className={openBtn} onClick={() => onOpenTab('workspace')}>Open tasks <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" /></button>}>
          <p className="text-[0.8125rem] text-[rgb(var(--c-a1a1a6))]">Everything your team is doing for {shortName(selectedRoom.building)} {selectedRoom.roomNumber}: open checks, who owns them, and the notes behind them.</p>
        </PadBox>
      ),
    },
    {
      id: 'measure',
      node: (drag, style) => (
        <PadBox
          key="measure"
          id="measure"
          tag="Measure"
          tagColor="rgb(var(--c-85858b))"
          address={`vv://measure/${selectedRoom.roomNumber}`}
          title="Measurements"
          status={`${selectedRoom.subRooms.length} spaces in ${shortName(selectedRoom.building)} ${selectedRoom.roomNumber}`}
          onDragStart={drag}
          style={style}
          action={
            <button type="button" className={openBtn} aria-label="Open measurements" onClick={() => onOpenTab('field_calculator')}>
              Open <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          }
        >
          <ul className="space-y-1.5">
            {selectedRoom.subRooms.slice(0, 4).map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-2 text-[0.8125rem]">
                <span className="truncate text-[rgb(var(--c-ededed))]">{s.label}</span>
                <span className="font-mono text-[0.75rem] text-[rgb(var(--c-85858b))] tabular-nums shrink-0">
                  {s.lengthFt}′{s.lengthIn}″ × {s.widthFt}′{s.widthIn}″
                </span>
              </li>
            ))}
            {selectedRoom.subRooms.length > 4 && (
              <li className="text-[0.75rem] text-[rgb(var(--c-85858b))]">+{selectedRoom.subRooms.length - 4} more spaces</li>
            )}
            {selectedRoom.subRooms.length === 0 && (
              <li className="text-[0.8125rem] text-[rgb(var(--c-85858b))]">No spaces yet. Open to add the first one.</li>
            )}
          </ul>
        </PadBox>
      ),
    },
    {
      id: 'files',
      node: (drag, style) => (
        <PadBox
          key="files"
          id="files"
          tag="Files"
          tagColor="rgb(var(--c-4cc38a))"
          address="vv://starrez"
          title="StarRez picture files"
          status={`${starRezFileCount} files to make, one per layout`}
          onDragStart={drag}
          style={style}
          action={
            <button type="button" className={openBtn} onClick={() => onOpenTab('starrez_deduplicator')}>
              Open list <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          }
        >
          <div className="flex items-center gap-3">
            <Layers className="field-tool-icon w-4 h-4 text-[rgb(var(--c-a1a1a6))]" aria-hidden="true" />
            <p className="text-[0.8125rem] leading-[1.25rem] text-[rgb(var(--c-a1a1a6))]">
              Rooms with the same layout share one picture. This list names each file and the rooms it covers.
            </p>
          </div>
        </PadBox>
      ),
    },
    {
      id: 'math',
      node: (drag, style) => (
        <PadBox
          key="math"
          id="math"
          tag="Math"
          tagColor="rgb(var(--c-a1a1a6))"
          address="vv://furniture"
          title="Furniture & math"
          status="Furniture list and sizes"
          onDragStart={drag}
          style={style}
          action={
            <button type="button" className={openBtn} aria-label="Open furniture and math" onClick={() => onOpenTab('furniture_formulas')}>
              Open <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          }
        >
          <div className="flex items-center gap-3">
            <Calculator className="field-tool-icon w-4 h-4 text-[rgb(var(--c-a1a1a6))]" aria-hidden="true" />
            <p className="text-[0.8125rem] leading-[1.25rem] text-[rgb(var(--c-a1a1a6))]">
              Furniture measured in Sand, with sizes, for move-in checks and replacement orders.
            </p>
          </div>
        </PadBox>
      ),
    },
    {
      id: 'cloud',
      node: (drag, style) => (
        <PadBox
          key="cloud"
          id="cloud"
          tag="OneDrive"
          tagColor="rgb(var(--c-a1a1a6))"
          address="scad1-my.sharepoint.com"
          title="Residence Hall Floor Plans"
          status="Where finished pictures are delivered"
          onDragStart={drag}
          style={style}
          action={
            <a href={oneDriveUrl} target="_blank" rel="noreferrer" className={openBtn}>
              Open folder <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="sr-only">(opens OneDrive in a new tab)</span>
            </a>
          }
        >
          <div className="flex items-center gap-3">
            <FolderSync className="field-tool-icon w-4 h-4 text-[rgb(var(--c-a1a1a6))]" aria-hidden="true" />
            <p className="text-[0.8125rem] leading-[1.25rem] text-[rgb(var(--c-a1a1a6))]">
              The SCAD OneDrive folder. You need your SCAD sign-in to open it.
            </p>
          </div>
        </PadBox>
      ),
    },
    {
      id: 'source',
      node: (drag, style) => (
        <PadBox
          key="source"
          id="source"
          tag="Source"
          tagColor="rgb(var(--c-e5484d))"
          address="docs.zoom.us"
          title="Zoom Docs closing inspections"
          status="The source for room counts and photos"
          onDragStart={drag}
          style={style}
        >
          <ul className="space-y-1.5">
            {ZOOM_DOCS.map((d) => (
              <li key={d.id}>
                <a
                  href={d.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-2 min-h-11 md:min-h-9 px-2.5 rounded-[8px] border hairline-border bg-[rgb(var(--c-161618))] text-[0.8125rem] text-[rgb(var(--c-ededed))] hover:border-[rgb(var(--c-f59e0b)/0.6)] transition-colors"
                >
                  <span>{shortName(d.id)} table</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[rgb(var(--c-85858b))]" aria-hidden="true" />
                  <span className="sr-only">(opens Zoom Docs in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </PadBox>
      ),
    },
    {
      id: 'export',
      node: (drag, style) => (
        <PadBox
          key="export"
          id="export"
          tag="Backup"
          tagColor="rgb(var(--c-85858b))"
          address="vv://backup"
          title="Save or load a copy"
          status="CSV for StarRez · JSON for a full backup"
          onDragStart={drag}
          style={style}
        >
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={onExportCsv} className={`${openBtn} justify-center px-2`}>
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" /> CSV
            </button>
            <button type="button" onClick={onExportJson} className={`${openBtn} justify-center px-2`}>
              <Download className="w-3.5 h-3.5" aria-hidden="true" /> JSON
            </button>
            <button type="button" onClick={onImport} className={`${openBtn} justify-center px-2`}>
              <Upload className="w-3.5 h-3.5" aria-hidden="true" /> Load
            </button>
          </div>
          {importStatus && (
            <p role="status" className="vv-fade mt-2 text-[0.75rem] leading-[1.1rem] text-[rgb(var(--c-fbbf24))]">{importStatus}</p>
          )}
        </PadBox>
      ),
    },
  ];

  // Phones read the Pad top to bottom, so put what a manager needs first.
  const ORDER: BoxId[] = ['attention', 'sand', 'sail', 'surf', 'room', 'workspace', 'boards', 'measure', 'files', 'math', 'cloud', 'source', 'export'];
  boxes.sort((x, y) => ORDER.indexOf(x.id) - ORDER.indexOf(y.id));

  const seed = (
    <div className="field-map-seed flex flex-col items-center gap-0.5 md:whitespace-nowrap max-w-full rounded-full border-2 border-[rgb(var(--c-f59e0b))] bg-[rgb(var(--c-19191b))] card-shadow px-5 py-2.5 text-center">
      <span className="text-[0.9375rem] font-semibold text-[rgb(var(--c-ededed))]">Victory Village</span>
      <span className="font-mono text-[0.75rem] text-[rgb(var(--c-a1a1a6))] tabular-nums">
        {totals.units} units · {totals.beds} beds
      </span>
    </div>
  );

  // ---------- connectors ----------
  const edges = (Object.keys(layout) as BoxId[]).map((id) => {
    const p = layout[id];
    const h = heights[id] ?? 300;
    const tx = p.x + BOX_W / 2;
    const above = p.y + h / 2 < 0;
    const ty = above ? p.y + h : p.y;
    const sy = above ? -SEED_H / 2 : SEED_H / 2;
    const my = (sy + ty) / 2;
    return { id, d: `M 0 ${sy} C 0 ${my}, ${tx} ${my}, ${tx} ${ty}`, mx: tx, my: above ? ty + 22 : ty - 22 };
  });
  // Two labels in one column with a short gap would sit on top of each other; keep the lower one.
  const crowded = new Set(
    edges
      .filter((e) => edges.some((o) => o.id !== e.id && Math.abs(o.mx - e.mx) < BOX_W / 2 && o.my > e.my && o.my - e.my < 34))
      .map((e) => e.id)
  );

  /* ---------------- render ---------------- */

  const searchBar = (
    <form onSubmit={runSearch} noValidate className="w-full max-w-[560px]" aria-label="Find a room">
      <div className="flex items-center gap-2 p-1.5 rounded-full border hairline-border-strong bg-[rgb(var(--c-19191b))] card-shadow focus-within:ring-2 focus-within:ring-[rgb(var(--c-f59e0b))]">
        <Search className="ml-2.5 w-4 h-4 text-[rgb(var(--c-85858b))] shrink-0" aria-hidden="true" />
        <label htmlFor="pad-search" className="sr-only">Room number</label>
        <input
          id="pad-search"
          ref={searchRef}
          value={query}
          onChange={(e) => { setQuery(e.target.value); if (searchMsg) setSearchMsg(null); }}
          inputMode="search"
          autoComplete="off"
          placeholder="Find a room, like 1211 or Sail 2204"
          aria-invalid={searchMsg?.kind === 'error'}
          aria-describedby="pad-search-msg"
          className="flex-1 min-w-0 h-10 bg-transparent text-[0.9375rem] text-[rgb(var(--c-ededed))] placeholder:text-[rgb(var(--c-85858b))] focus:outline-none"
        />
        <button
          type="submit"
          className="h-10 min-h-11 md:min-h-10 px-4 rounded-full border hairline-border-strong bg-[rgb(var(--c-232325))] text-[0.9375rem] font-semibold text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-2e2e32))] active:brightness-95 transition"
        >
          Find
        </button>
      </div>
      <p
        id="pad-search-msg"
        role={searchMsg?.kind === 'error' ? 'alert' : 'status'}
        className={`mt-1.5 min-h-[1.25rem] px-4 text-[0.8125rem] ${searchMsg?.kind === 'error' ? 'text-[rgb(var(--c-ff8b8e))]' : 'text-[rgb(var(--c-4cc38a))]'}`}
      >
        {searchMsg?.text}
      </p>
    </form>
  );

  const hero = (
    <section aria-labelledby="pad-title" className="field-pad-intro">
      <div className="field-index-line"><span>SCADhome · Residence Life</span><span>Sand · Sail · Surf</span></div>
      <div className="field-pad-title-row">
        <div>
          <h1 id="pad-title" tabIndex={-1} className="focus:outline-none">Victory Village</h1>
          <p>Every unit in Sand, Sail and Surf. See what needs attention, then open any unit.</p>
        </div>
        <button type="button" onClick={() => onOpenTab('directory_suite')} className={openBtn}>
          All units <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      <div className="field-current-room">
        <span>Selected unit</span><strong>{shortName(selectedRoom.building)} {selectedRoom.roomNumber}</strong>
        <span>{selectedRoom.subRooms.length} spaces</span>
        <button type="button" onClick={() => onOpenTab('workspace')}>Open its tasks <ArrowUpRight className="w-4 h-4" aria-hidden="true" /></button>
      </div>
    </section>
  );

  // Map view: one slim bar on top so the panels get the room.
  const mapMasthead = (
    <section aria-labelledby="pad-title" className="field-pad-bar">
      <div className="field-pad-bar-title">
        <h1 id="pad-title" tabIndex={-1} className="focus:outline-none">Victory Village</h1>
        <span>{totals.units} units · {totals.beds} beds · Sand, Sail, Surf</span>
      </div>
      <div className="field-pad-bar-search">{searchBar}</div>
      <div className="field-pad-bar-actions">
        <span className="field-pad-bar-unit">Selected <strong>{shortName(selectedRoom.building)} {selectedRoom.roomNumber}</strong></span>
        <button type="button" onClick={() => onOpenTab('directory_suite')} className={openBtn}>
          All units <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );

  const viewToggle = (
    <div role="group" aria-label="Pad view" className="flex items-center gap-1">
      <button
        type="button"
        aria-pressed={effectiveView === 'map'}
        onClick={() => setViewSaved('map')}
        disabled={isPhone}
        title={isPhone ? 'The map needs a wider screen' : undefined}
        className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[0.8125rem] font-medium transition-colors ${
          effectiveView === 'map' ? 'bg-[rgb(var(--c-ededed))] text-[rgb(var(--c-141415))]' : 'text-[rgb(var(--c-a1a1a6))] enabled:hover:text-[rgb(var(--c-ededed))] enabled:hover:bg-[rgb(var(--c-232325))] enabled:active:bg-[rgb(var(--c-2e2e32))]'
        }`}
      >
        <MapIcon className="w-3.5 h-3.5" aria-hidden="true" /> Map
      </button>
      <button
        type="button"
        aria-pressed={effectiveView === 'outline'}
        onClick={() => setViewSaved('outline')}
        className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[0.8125rem] font-medium transition-colors ${
          effectiveView === 'outline' ? 'bg-[rgb(var(--c-ededed))] text-[rgb(var(--c-141415))]' : 'text-[rgb(var(--c-a1a1a6))] enabled:hover:text-[rgb(var(--c-ededed))] enabled:hover:bg-[rgb(var(--c-232325))] enabled:active:bg-[rgb(var(--c-2e2e32))]'
        }`}
      >
        <List className="w-3.5 h-3.5" aria-hidden="true" /> Outline
      </button>
      {onOpenCanvas && (
        <button
          type="button"
          onClick={onOpenCanvas}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[0.8125rem] font-medium text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-232325))] active:bg-[rgb(var(--c-2e2e32))] transition-colors"
        >
          Canvas
        </button>
      )}
      {onOpenDraw && (
        <button
          type="button"
          onClick={onOpenDraw}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[0.8125rem] font-medium text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-232325))] active:bg-[rgb(var(--c-2e2e32))] transition-colors"
        >
          Draw
        </button>
      )}
    </div>
  );

  if (effectiveView === 'outline') {
    return (
      <div className="field-pad field-pad-outline paper-dots min-h-[calc(100dvh-var(--vv-header-h,72px))] px-4 sm:px-6 py-5">
        <div className="mx-auto max-w-[760px] space-y-5">
          {hero}
          <div className="sticky top-[calc(var(--vv-header-h,72px)+8px)] z-20">{searchBar}</div>
          {isPhone && (onOpenCanvas || onOpenDraw) && (
            <div className="flex justify-end gap-2">
              {onOpenCanvas && (
                <button type="button" onClick={onOpenCanvas} className="inline-flex items-center h-11 px-3 rounded-full text-[0.8125rem] font-medium text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-232325))]">
                  Canvas
                </button>
              )}
              {onOpenDraw && (
                <button type="button" onClick={onOpenDraw} className="inline-flex items-center h-11 px-3 rounded-full text-[0.8125rem] font-medium text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-232325))]">
                  Draw
                </button>
              )}
            </div>
          )}
          {!isPhone && <div className="flex justify-end">{viewToggle}</div>}
          <div className="flex justify-center">{seed}</div>
          <ol className="relative space-y-4 pl-5 border-l-2 border-dashed border-[rgb(var(--c-f59e0b)/0.45)] ml-3">
            {boxes.map((b) => (
              <li key={b.id} id={b.id === 'room' ? 'pad-outline-room' : undefined} className="relative">
                <span className="absolute -left-[29px] top-5 h-3 w-3 rounded-full border-2 border-[rgb(var(--c-f59e0b))] bg-[rgb(var(--page))]" aria-hidden="true" />
                <span className="mb-1 inline-block font-mono text-[0.75rem] text-[rgb(var(--c-85858b))]">{EDGE_LABEL[b.id]}</span>
                {b.node(undefined, undefined)}
              </li>
            ))}
          </ol>
        </div>
      </div>
    );
  }

  return (
    <div className="field-pad field-pad-map relative h-[calc(100dvh-var(--vv-header-h,72px))] min-h-[560px] overflow-hidden">
      {/* One slim bar: title, room search, all units. The paper below is for the panels. */}
      <div className="absolute inset-x-4 top-3 z-10">{mapMasthead}</div>

      <div
        ref={canvasRef}
        tabIndex={0}
        role="region"
        aria-label="Victory Village map. Drag a box by its address bar. Drag the empty paper to move around. Arrow keys move, plus and minus zoom, 0 fits everything."
        onKeyDown={onCanvasKey}
        onPointerDown={onPaperDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="paper-dots absolute inset-0 cursor-grab active:cursor-grabbing touch-none focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_3px_rgb(var(--c-f59e0b))]"
        style={{ backgroundPosition: `${pan.x}px ${pan.y}px`, backgroundSize: `${22 * zoom}px ${22 * zoom}px` }}
      >
        <div
          ref={worldRef}
          className="absolute left-0 top-0 origin-top-left"
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          <svg className="absolute overflow-visible" style={{ left: 0, top: 0 }} width="1" height="1" aria-hidden="true">
            {edges.map((e) => (
              <path key={e.id} d={e.d} fill="none" stroke="rgb(var(--c-85858b))" strokeOpacity="0.32" strokeWidth={1.25} />
            ))}
          </svg>
          {edges.filter((e) => !crowded.has(e.id)).map((e) => (
            <span
              key={`l-${e.id}`}
              className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-[8px] border hairline-border-strong bg-[rgb(var(--c-19191b))] font-mono text-[0.75rem] text-[rgb(var(--c-a1a1a6))] whitespace-nowrap pointer-events-none"
              style={{ left: e.mx, top: e.my }}
              aria-hidden="true"
            >
              {EDGE_LABEL[e.id]}
            </span>
          ))}
          <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: 0, top: 0 }}>{seed}</div>
          {boxes.map((b) =>
            b.node(onBoxDragStart, { position: 'absolute', left: layout[b.id].x, top: layout[b.id].y, width: BOX_W })
          )}
        </div>
      </div>

      {/* Zoom bar */}
      <div className="absolute left-5 bottom-4 z-10 flex items-center gap-1 p-1 rounded-full border hairline-border-strong bg-[rgb(var(--c-19191b))] card-shadow">
        <button type="button" aria-label="Zoom out" disabled={zoom <= 0.36} onClick={() => zoomBy(1 / 1.15)} className="h-9 w-9 inline-flex items-center justify-center rounded-full text-[rgb(var(--c-ededed))] enabled:hover:bg-[rgb(var(--c-232325))] enabled:active:bg-[rgb(var(--c-2e2e32))] transition-colors">
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>
        <span className="w-12 text-center font-mono text-[0.75rem] tabular-nums text-[rgb(var(--c-ededed))]" aria-live="polite">{Math.round(zoom * 100)}%</span>
        <button type="button" aria-label="Zoom in" disabled={zoom >= 1.59} onClick={() => zoomBy(1.15)} className="h-9 w-9 inline-flex items-center justify-center rounded-full text-[rgb(var(--c-ededed))] enabled:hover:bg-[rgb(var(--c-232325))] enabled:active:bg-[rgb(var(--c-2e2e32))] transition-colors">
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
        <span className="mx-1 h-5 w-px bg-[rgb(var(--c-ededed)/0.15)]" aria-hidden="true" />
        <button type="button" onClick={() => fit()} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[0.8125rem] font-medium text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-232325))] active:bg-[rgb(var(--c-2e2e32))] transition-colors">
          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" /> Fit
        </button>
        <button type="button" onClick={resetLayout} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[0.8125rem] font-medium text-[rgb(var(--c-ededed))] hover:bg-[rgb(var(--c-232325))] active:bg-[rgb(var(--c-2e2e32))] transition-colors">
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Tidy
        </button>
        {undoLayout && (
          <button type="button" onClick={undoReset} className="vv-fade inline-flex items-center h-9 px-3 rounded-full text-[0.8125rem] font-medium text-[rgb(var(--c-f59e0b))] hover:bg-[rgb(var(--c-232325))] active:bg-[rgb(var(--c-2e2e32))] transition-colors">
            Undo tidy
          </button>
        )}
        <span className="mx-1 h-5 w-px bg-[rgb(var(--c-ededed)/0.15)]" aria-hidden="true" />
        {viewToggle}
      </div>
    </div>
  );
}
