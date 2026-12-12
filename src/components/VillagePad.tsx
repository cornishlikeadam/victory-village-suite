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

export type PadTab = 'workspace' | 'directory_suite' | 'field_calculator' | 'starrez_deduplicator' | 'furniture_formulas';

type Props = {
  rooms: RoomRecord[];
  selectedRoom: RoomRecord;
  starRezFileCount: number;
  oneDriveUrl: string;
  onSelectRoom: (room: RoomRecord) => void;
  onOpenBuilding: (building: BuildingId) => void;
  onOpenTab: (tab: PadTab) => void;
  onImport: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  importStatus?: string;
};

type BoxId = 'workspace' | 'sand' | 'sail' | 'surf' | 'room' | 'measure' | 'files' | 'math' | 'cloud' | 'source' | 'export';
type Pos = { x: number; y: number };

const BOX_W = 300;
const SEED_W = 230;
const SEED_H = 60;
const LAYOUT_KEY = 'vv-pad-layout-v1';
const VIEW_KEY = 'vv-pad-view-v1';

// World coordinates of each box's top-left corner. The seed sits at 0,0.
const DEFAULT_LAYOUT: Record<BoxId, Pos> = {
  // Main flow: buildings above the seed, the chosen room and its tools below.
  sand: { x: -490, y: -330 },
  sail: { x: -150, y: -330 },
  surf: { x: 190, y: -330 },
  room: { x: -490, y: 84 },
  measure: { x: -150, y: 84 },
  files: { x: 190, y: 84 },
  // Reference boxes to the right; Fit shows them all.
  cloud: { x: 560, y: -330 },
  math: { x: 900, y: -330 },
  source: { x: 560, y: 680 },
  workspace: { x: 560, y: 84 },
  export: { x: 900, y: 84 },
};
const MAIN_BOXES: BoxId[] = ['sand', 'sail', 'surf', 'room', 'measure', 'files', 'workspace'];

const EDGE_LABEL: Record<BoxId, string> = {
  workspace: 'work together',
  sand: 'buildings',
  sail: 'buildings',
  surf: 'buildings',
  room: 'open room',
  measure: 'measure',
  files: 'deliver',
  math: 'math',
  cloud: 'files',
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
};

function PadBox({ id, tag, tagColor, address, title, status, highlight, onDragStart, action, children, style, className = '' }: BoxProps) {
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
        <h3 className="text-[0.9375rem] font-semibold leading-[1.25rem] text-[rgb(var(--c-ededed))]">{title}</h3>
        <p className="field-window-status font-mono text-[0.75rem] leading-[1.125rem] px-2 py-1 rounded-[8px] bg-[rgb(var(--c-232325))] text-[rgb(var(--c-a1a1a6))] truncate" title={status}>
          {status}
        </p>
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
  onImport,
  onExportCsv,
  onExportJson,
  importStatus = '',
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
  const [zoom, setZoom] = useState(0.85);
  const [pan, setPan] = useState<Pos>({ x: 0, y: 0 });
  const [heights, setHeights] = useState<Partial<Record<BoxId, number>>>({});
  const [flash, setFlash] = useState<BoxId | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // ---------- room search (omnibar) ----------
  const [query, setQuery] = useState('');
  const [searchMsg, setSearchMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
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
    const match = rooms.find((r) => r.roomNumber === num && (!bWord || r.building === bWord));
    if (!match) {
      setSearchMsg({
        kind: 'error',
        text: `No room “${query.trim()}” in Sand, Sail or Surf. Room numbers look like 1211, 2204 or 3105.`,
      });
      searchRef.current?.focus();
      return;
    }
    onSelectRoom(match);
    setSearchMsg({
      kind: 'ok',
      text: `Found ${BUILDINGS[match.building].name.replace(' at Victory Village', '')} ${match.roomNumber}. It is on the room box now.`,
    });
    setFlash('room');
    window.setTimeout(() => setFlash(null), 1600);
    if (effectiveView === 'map') centerOn('room');
    else document.getElementById('pad-outline-room')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
    const top = 180, bottom = 132, right = 24;
    const w = el.clientWidth - left - right, h = el.clientHeight - top - bottom;
    const z = Math.max(0.35, Math.min(1, Math.min(w / (maxX - minX), h / (maxY - minY))));
    setZoom(z);
    setPan({ x: left + (w - (maxX - minX) * z) / 2 - minX * z, y: top + (h - (maxY - minY) * z) / 2 - minY * z });
  }, [layout, heights]);

  const centerOn = (id: BoxId) => {
    const el = canvasRef.current;
    if (!el) return;
    const p = layout[id];
    setPan({ x: el.clientWidth / 2 - (p.x + BOX_W / 2) * zoom, y: el.clientHeight / 2 - (p.y + (heights[id] ?? 300) / 2) * zoom });
  };

  // Fit once the boxes have been measured
  const fittedRef = useRef(false);
  useEffect(() => {
    if (effectiveView !== 'map') { fittedRef.current = false; return; }
    if (!fittedRef.current && Object.keys(heights).length >= 10) {
      fittedRef.current = true;
      fit(true);
    }
  }, [heights, effectiveView, fit]);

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
            status={`${c.done} of ${c.inB.length} rooms documented · ${BUILDINGS[b].totalBedsEstimate} estimated beds`}
            onDragStart={drag}
            style={style}
            action={
              <button type="button" className={openBtn} aria-label={`Open ${BUILDINGS[b].name} rooms`} onClick={() => onOpenBuilding(b)}>
                Open rooms <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            }
          >
            <div className="field-building-ledger">
              <div><strong>{c.inB.length}</strong><span>room records</span></div>
              <dl>
                <div><dt>3D done</dt><dd>{c.count('rendered_uploaded')}</dd></div>
                <div><dt>Measured</dt><dd>{c.count('measured')}</dd></div>
                <div><dt>To do</dt><dd>{c.count('unvisited')}</dd></div>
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
      id: 'room',
      node: (drag, style) => (
        <PadBox
          key="room"
          id="room"
          tag="Room"
          tagColor="rgb(var(--c-85858b))"
          address={`vv://${selectedRoom.building}/${selectedRoom.roomNumber}`}
          title={`${shortName(selectedRoom.building)} ${selectedRoom.roomNumber}`}
          status={pack ? 'Room-specific render available · 2D, 3D and detail views' : 'No room-specific render · measurements and type sketch available'}
          highlight={flash === 'room'}
          onDragStart={drag}
          style={style}
          action={
            <button type="button" className={openBtn} onClick={() => onOpenTab('directory_suite')}>
              Open room <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          }
        >
          <div className="relative aspect-[16/10] w-full rounded-[8px] overflow-hidden bg-[rgb(var(--c-232325))] border hairline-border">
            {pack ? (
              <RoomThumb key={selectedRoom.id} src={`${pack.dir}/${pack.code}.jpg?${pack.v}`} alt={pack.overheadAlt} />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center">
                <span className="text-[0.9375rem] font-medium text-[rgb(var(--c-ededed))]">No measured 3D view yet</span>
                <span className="text-[0.8125rem] text-[rgb(var(--c-85858b))]">Add measurements and source evidence before making a room-specific render.</span>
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
          address={`vv://workspace/${selectedRoom.roomNumber}`} title="Room workspace"
          status="Sources, discussion and task progress" onDragStart={drag} style={style}
          action={<button type="button" className={openBtn} onClick={() => onOpenTab('workspace')}>Open workspace <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" /></button>}>
          <p className="text-[0.8125rem] text-[rgb(var(--c-a1a1a6))]">Sources, field notes and assigned checks for {selectedRoom.building.toUpperCase()} {selectedRoom.roomNumber}. Open the workspace to move these tools and edit the room record.</p>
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
          status={`${selectedRoom.subRooms.length} spaces · current room record`}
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
          status="Furniture sizes and camera math"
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
              Every bed, desk and sofa size used in the 3D models, plus feet-to-meters and Polycam scale.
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

  const seed = (
    <div className="field-map-seed flex flex-col items-center gap-0.5 md:whitespace-nowrap max-w-full rounded-full border-2 border-[rgb(var(--c-f59e0b))] bg-[rgb(var(--c-19191b))] card-shadow px-5 py-2.5 text-center">
      <span className="text-[0.9375rem] font-semibold text-[rgb(var(--c-ededed))]">Victory Village</span>
      <span className="font-mono text-[0.75rem] text-[rgb(var(--c-a1a1a6))] tabular-nums">
        {totals.units} room records · {totals.beds} est. beds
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
        key={searchMsg?.text ?? 'none'}
        className={`vv-fade mt-1.5 min-h-[1.25rem] px-4 text-[0.8125rem] ${searchMsg?.kind === 'error' ? 'text-[rgb(var(--c-ff8b8e))]' : 'text-[rgb(var(--c-4cc38a))]'}`}
      >
        {searchMsg?.text}
      </p>
    </form>
  );

  const hero = (
    <section aria-labelledby="pad-title" className="field-pad-intro">
      <div className="field-index-line"><span>SCADhome / Residence records</span><span>Sand · Sail · Surf</span></div>
      <div className="field-pad-title-row">
        <div>
          <h1 id="pad-title">The room field studio</h1>
          <p>Find a room. Check the evidence. Keep the record moving.</p>
        </div>
        <button type="button" onClick={() => onOpenTab('directory_suite')} className={openBtn}>
          Room directory <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      <div className="field-current-room">
        <span>On the desk</span><strong>{shortName(selectedRoom.building)} {selectedRoom.roomNumber}</strong>
        <span>{selectedRoom.subRooms.length} recorded spaces</span>
        <button type="button" onClick={() => onOpenTab('workspace')}>Open workspace <ArrowUpRight className="w-4 h-4" aria-hidden="true" /></button>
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
    </div>
  );

  if (effectiveView === 'outline') {
    return (
      <div className="field-pad field-pad-outline paper-dots min-h-[calc(100vh-72px)] px-4 sm:px-6 py-5">
        <div className="mx-auto max-w-[760px] space-y-5">
          {hero}
          <div className="sticky top-2 z-20">{searchBar}</div>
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
    <div className="field-pad field-pad-map relative h-[calc(100vh-72px)] min-h-[560px] overflow-hidden">
      {/* A compact field index leaves the paper for room tools. */}
      <div className="field-pad-masthead absolute inset-x-6 top-[84px] z-10">{hero}</div>

      {/* Search bar */}
      <div className="absolute inset-x-0 bottom-16 z-10 flex justify-center px-4 pointer-events-none">
        <div className="pointer-events-auto w-full max-w-[560px]">{searchBar}</div>
      </div>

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
          {edges.map((e) => (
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
