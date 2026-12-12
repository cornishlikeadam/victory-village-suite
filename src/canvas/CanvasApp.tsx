import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
  type NodeChange,
  type NodeTypes,
  type Viewport,
} from '@xyflow/react';
import { toPng } from 'html-to-image';
import { Cloud, Download, LayoutGrid, Link2, Moon, Plus, Redo2, Search, Sun, Undo2, Upload } from 'lucide-react';
import '@xyflow/react/dist/style.css';
import './canvas.css';
import type { RoomRecord } from '../types';
import type { StarRezExportEntry } from '../utils/spatialCalculators';
import { matchRooms } from '../utils/roomLookup';
import { BoardNodeComponent, FrameNodeComponent } from './BoardShell';
import { ActionsContext, type CanvasActions } from './actions';
import { CanvasContext, roomLabel, type ClassicTab, type OpenBoardOptions } from './CanvasContext';
import { getDragItem, hasDragItem, setDragItem } from './dnd';
import { putImage } from './imageStore';
import {
  absolutePosition,
  alignNodes,
  distributeNodes,
  groupNodes,
  nodeBox,
  orderNodes,
  prepareNodes,
  tidyNodes,
  ungroupFrame,
  type AlignHow,
} from './layout';
import {
  DEFAULT_SETTINGS,
  cleanNodes,
  decodeShare,
  encodeShare,
  loadCloudDoc,
  loadLocalDoc,
  saveCloudDoc,
  saveLocalDoc,
} from './persistence';
import { BOARD_REGISTRY, CATEGORY_LABEL, type BoardCategory } from './registry';
import { instantiateTemplate, newId, TEMPLATES } from './templates';
import type { BoardData, BoardKind, CanvasNode, CanvasSettings } from './types';

const nodeTypes = { board: BoardNodeComponent, frame: FrameNodeComponent } as NodeTypes;
const CATEGORIES: BoardCategory[] = ['portfolio', 'unit', 'reference', 'create'];
const ALIGN_LABEL: Record<AlignHow, string> = {
  left: 'Align left',
  hcenter: 'Align centers',
  right: 'Align right',
  top: 'Align top',
  vcenter: 'Align middles',
  bottom: 'Align bottom',
};

export interface CanvasAppProps {
  rooms: RoomRecord[];
  selectedRoomId: string;
  onSelectRoom: (roomId: string) => void;
  onUpdateRoom: (room: RoomRecord) => void;
  saveStatus: string;
  starRezManifest: StarRezExportEntry[];
  starRezFileCount: number;
  oneDriveUrl: string;
  onExportCsv: () => void;
  onExportJson: () => void;
  onImportJson: () => void;
  importStatus: string;
  onOpenClassic: (tab: ClassicTab) => void;
  onShowPad: () => void;
  onShowDraw: () => void;
}

type Snap = { nodes: CanvasNode[]; edges: Edge[] };
type Menu = 'add' | 'templates' | 'align' | 'save' | null;

function reduceMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function bootCanvas(rooms: RoomRecord[], selectedRoomId: string) {
  const titleFor = (id: string) => {
    const room = rooms.find((item) => item.id === id);
    return room ? roomLabel(room) : id;
  };
  const saved = loadLocalDoc();
  if (saved && saved.nodes.length > 0) {
    return {
      nodes: prepareNodes(saved.nodes),
      edges: saved.edges || [],
      viewport: saved.viewport || { x: 0, y: 0, zoom: 0.8 },
      settings: { ...DEFAULT_SETTINGS, ...(saved.settings || {}) },
      fresh: false,
    };
  }
  const template = TEMPLATES.find((item) => item.id === 'director') || TEMPLATES[0];
  return {
    nodes: prepareNodes(instantiateTemplate(template, { x: 48, y: 48 }, selectedRoomId, titleFor)),
    edges: [] as Edge[],
    viewport: { x: 32, y: 32, zoom: 0.72 },
    settings: DEFAULT_SETTINGS,
    fresh: true,
  };
}

function CanvasSurface(props: CanvasAppProps) {
  const [boot] = useState(() => bootCanvas(props.rooms, props.selectedRoomId));
  const [nodes, setNodes, onNodesChange] = useNodesState<CanvasNode>(boot.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(boot.edges);
  const [settings, setSettings] = useState<CanvasSettings>(boot.settings);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem('vv-theme') === 'light' ? 'light' : 'dark'));
  const [note, setNote] = useState('Saved on this device');
  const [menu, setMenu] = useState<Menu>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const [highlight, setHighlightState] = useState<Set<string>>(() => new Set());
  const [guides, setGuides] = useState<{ v: number[]; h: number[] }>({ v: [], h: [] });
  const [editKey, setEditKey] = useState(() => localStorage.getItem('vv-edit-key') || '');
  const [ready, setReady] = useState(() => !new URLSearchParams(window.location.search).has('canvas'));
  const rf = useReactFlow();
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  const settingsRef = useRef(settings);
  const readyRef = useRef(ready);
  const propsRef = useRef(props);
  const guideKey = useRef('');
  const past = useRef<Snap[]>([]);
  const future = useRef<Snap[]>([]);
  const dragSnap = useRef(false);
  const resizing = useRef(false);
  const saveTimer = useRef<number | null>(null);
  const flashTimer = useRef<number | null>(null);
  nodesRef.current = nodes;
  edgesRef.current = edges;
  settingsRef.current = settings;
  readyRef.current = ready;
  propsRef.current = props;

  const viewportRef = useRef<Viewport>(boot.viewport);
  const roomById = useMemo(() => new Map(props.rooms.map((room) => [room.id, room])), [props.rooms]);
  const matches = useMemo(() => (query.trim() ? matchRooms(props.rooms, query).slice(0, 8) : []), [props.rooms, query]);

  const scheduleSave = useCallback(() => {
    if (!readyRef.current) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      if (!readyRef.current) return;
      const ok = saveLocalDoc(nodesRef.current, edgesRef.current, viewportRef.current, settingsRef.current);
      setNote(ok ? 'Saved on this device' : 'This device is full. Download a copy.');
    }, 450);
  }, []);

  useEffect(() => () => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
  }, []);

  useEffect(() => { scheduleSave(); }, [nodes, edges, settings, scheduleSave]);

  useEffect(() => {
    if (theme === 'light') document.documentElement.dataset.theme = 'light';
    else delete document.documentElement.dataset.theme;
    try { localStorage.setItem('vv-theme', theme); } catch { /* ignore */ }
  }, [theme]);

  useEffect(() => {
    if (!boot.fresh || !ready) return;
    const timer = window.setTimeout(() => rf.fitView({ padding: 0.14, duration: reduceMotion() ? 0 : 200 }), 80);
    return () => window.clearTimeout(timer);
  }, [boot.fresh, ready, rf]);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('canvas');
    if (!token) return;
    let cancel = false;
    decodeShare(token).then((payload) => {
      if (cancel) return;
      const url = new URL(window.location.href);
      url.searchParams.delete('canvas');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      if (!payload || payload.nodes.length === 0 || payload.nodes.length > 500) {
        setNote('That share link could not be read. Showing the canvas on this device.');
      } else {
        setNodes(prepareNodes(payload.nodes));
        setEdges(payload.edges || []);
        if (payload.viewport) {
          viewportRef.current = payload.viewport;
          rf.setViewport(payload.viewport);
        }
        setNote('Opened a shared canvas. Photos stay on the device that added them.');
      }
      setReady(true);
    });
    return () => { cancel = true; };
  }, [rf, setEdges, setNodes]);

  useEffect(() => {
    if (!menu) return;
    const close = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest('.vv-pop, [data-menu-button]')) setMenu(null);
    };
    const timer = window.setTimeout(() => document.addEventListener('mousedown', close), 0);
    return () => { window.clearTimeout(timer); document.removeEventListener('mousedown', close); };
  }, [menu]);

  useEffect(() => { if (searchOpen) searchRef.current?.focus(); }, [searchOpen]);

  const takeSnapshot = useCallback(() => {
    past.current.push(JSON.parse(JSON.stringify({ nodes: prepareNodes(cleanNodes(nodesRef.current)), edges: edgesRef.current })));
    if (past.current.length > 50) past.current.shift();
    future.current = [];
  }, []);

  const commit = useCallback((next: CanvasNode[]) => {
    takeSnapshot();
    setNodes(orderNodes(next));
  }, [setNodes, takeSnapshot]);

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(JSON.parse(JSON.stringify({ nodes: prepareNodes(cleanNodes(nodesRef.current)), edges: edgesRef.current })));
    setNodes(prev.nodes);
    setEdges(prev.edges);
  }, [setEdges, setNodes]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(JSON.parse(JSON.stringify({ nodes: prepareNodes(cleanNodes(nodesRef.current)), edges: edgesRef.current })));
    setNodes(next.nodes);
    setEdges(next.edges);
  }, [setEdges, setNodes]);

  const viewCenter = useCallback(() => {
    const rect = rootRef.current?.getBoundingClientRect();
    return rf.screenToFlowPosition({
      x: (rect?.left ?? 0) + (rect?.width ?? window.innerWidth) / 2,
      y: (rect?.top ?? 0) + (rect?.height ?? 80) / 2,
    });
  }, [rf]);

  const openBoard = useCallback((kind: BoardKind, opts: OpenBoardOptions = {}) => {
    const reg = BOARD_REGISTRY[kind];
    const rooms = propsRef.current.rooms;
    const selectedId = opts.roomId || propsRef.current.selectedRoomId;
    const selected = rooms.find((room) => room.id === selectedId);
    const roomId = reg.needsRoom ? selectedId : opts.roomId;
    const building = reg.needsBuilding ? (opts.building || selected?.building || 'sand') : opts.building;
    const reuse = opts.reuse ?? !!reg.reuse;
    const current = nodesRef.current;
    if (reuse) {
      const existing = current.find((node) => node.type === 'board' && node.data.kind === kind && (!reg.needsRoom || node.data.roomId === roomId) && (!reg.needsBuilding || node.data.building === building));
      if (existing) {
        setNodes((list) => list.map((node) => ({ ...node, selected: node.id === existing.id })));
        const abs = absolutePosition(existing, current);
        const box = nodeBox(existing);
        rf.setCenter(abs.x + box.w / 2, abs.y + box.h / 2, { zoom: Math.max(rf.getViewport().zoom, 0.8), duration: reduceMotion() ? 0 : 240 });
        return existing.id;
      }
    }
    const id = newId();
    const w = reg.defaultSize.w;
    const h = reg.defaultSize.h;
    const center = opts.at ?? viewCenter();
    const at = opts.at ?? { x: center.x - w / 2, y: center.y - h / 2 };
    const room = roomId ? rooms.find((item) => item.id === roomId) : undefined;
    const node: CanvasNode = {
      id,
      type: 'board',
      position: at,
      width: w,
      height: h,
      style: { width: w, height: h },
      selected: true,
      dragHandle: '.vv-board-handle',
      data: {
        kind,
        title: opts.title || (room && reg.needsRoom ? `${reg.label} · ${roomLabel(room)}` : reg.label),
        ...(roomId ? { roomId } : {}),
        ...(building ? { building } : {}),
        ...(opts.content ? { content: opts.content } : {}),
      },
    };
    commit([...current.map((item) => ({ ...item, selected: false })), node]);
    return id;
  }, [commit, rf, setNodes, viewCenter]);

  const focusRoom = useCallback((roomId: string) => {
    propsRef.current.onSelectRoom(roomId);
    setHighlightState(new Set([roomId]));
    const room = propsRef.current.rooms.find((item) => item.id === roomId);
    const existing = nodesRef.current.find((node) => node.type === 'board' && node.data.kind === 'room');
    if (!existing) {
      openBoard('room', { roomId, reuse: true });
      return;
    }
    setNodes((list) => list.map((node) => {
      if (node.id !== existing.id) return { ...node, selected: false };
      if (node.type !== 'board') return { ...node, selected: true, className: 'vv-flash' };
      return {
        ...node,
        selected: true,
        className: 'vv-flash',
        data: { ...node.data, roomId, title: room ? `Unit · ${roomLabel(room)}` : 'Unit' },
      };
    }));
    const abs = absolutePosition(existing, nodesRef.current);
    const box = nodeBox(existing);
    rf.setCenter(abs.x + box.w / 2, abs.y + Math.min(box.h / 2, 120), { zoom: Math.max(rf.getViewport().zoom, 0.75), duration: reduceMotion() ? 0 : 240 });
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => {
      flashTimer.current = null;
      setNodes((list) => list.map((node) => node.id === existing.id ? { ...node, className: undefined } : node));
    }, 900);
  }, [openBoard, rf, setNodes]);

  const selectedIds = () => nodesRef.current.filter((node) => node.selected).map((node) => node.id);

  const actions = useMemo<CanvasActions>(() => ({
    removeBoards: (ids) => {
      const drop = new Set(ids);
      const frames = new Set(nodesRef.current.filter((node) => drop.has(node.id) && node.type === 'frame').map((node) => node.id));
      const next = nodesRef.current.filter((node) => !drop.has(node.id)).map((node) => {
        if (!node.parentId || !frames.has(node.parentId)) return node;
        const parent = nodesRef.current.find((item) => item.id === node.parentId);
        const { parentId: _parent, extent: _extent, ...rest } = node;
        return { ...rest, position: { x: (parent?.position.x || 0) + node.position.x, y: (parent?.position.y || 0) + node.position.y } } as CanvasNode;
      });
      commit(next);
      setEdges((list) => list.filter((edge) => !drop.has(edge.source) && !drop.has(edge.target)));
    },
    duplicateBoards: (ids) => {
      const chosen = new Set(ids);
      const idMap = new Map<string, string>();
      nodesRef.current.forEach((node) => { if (chosen.has(node.id)) idMap.set(node.id, newId(node.type === 'frame' ? 'f' : 'b')); });
      if (idMap.size === 0) return;
      const copies = nodesRef.current.filter((node) => chosen.has(node.id)).map((node) => ({
        ...JSON.parse(JSON.stringify(node)),
        id: idMap.get(node.id),
        parentId: node.parentId && idMap.has(node.parentId) ? idMap.get(node.parentId) : node.parentId,
        position: { x: node.position.x + 36, y: node.position.y + 36 },
        selected: true,
      })) as CanvasNode[];
      commit([...nodesRef.current.map((node) => ({ ...node, selected: false })), ...copies]);
    },
    toggleCollapse: (id) => {
      commit(nodesRef.current.map((node) => {
        if (node.id !== id || node.type !== 'board') return node;
        const collapsed = !node.data.collapsed;
        const current = nodeBox(node).h;
        const expanded = node.data.expandedHeight && node.data.expandedHeight > 44 ? node.data.expandedHeight : current;
        const height = collapsed ? 44 : expanded;
        return {
          ...node,
          height,
          style: { ...node.style, width: nodeBox(node).w, height },
          data: { ...node.data, collapsed, expandedHeight: collapsed && current > 44 ? current : expanded },
        };
      }));
    },
    groupSelection: () => {
      const next = groupNodes(nodesRef.current, selectedIds(), newId('f'), `Group ${nodesRef.current.filter((node) => node.type === 'frame').length + 1}`);
      if (!next) { setNote('Select two or more boards that are not already in a group.'); return; }
      commit(next);
    },
    ungroup: (frameId) => {
      const next = ungroupFrame(nodesRef.current, frameId);
      if (next) commit(next);
    },
    alignSelection: (how) => {
      const next = alignNodes(nodesRef.current, selectedIds(), how);
      if (!next) { setNote('Select two or more boards first.'); return; }
      commit(next);
      setMenu(null);
    },
    distributeSelection: (axis) => {
      const next = distributeNodes(nodesRef.current, selectedIds(), axis);
      if (!next) { setNote('Select three or more boards first.'); return; }
      commit(next);
      setMenu(null);
    },
    tidy: (scope) => {
      const ids = scope === 'all' ? nodesRef.current.map((node) => node.id) : selectedIds();
      const next = tidyNodes(nodesRef.current, ids);
      if (!next) { setNote('Select two or more boards to tidy.'); return; }
      commit(next);
    },
    undo,
    redo,
  }), [commit, redo, setEdges, undo]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing = !!target.closest('input, textarea, select, [contenteditable="true"]');
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setMenu(null);
        setSearchOpen(true);
        return;
      }
      if (searchOpen) return;
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        actions.duplicateBoards(selectedIds());
        return;
      }
      if (mod && event.key.toLowerCase() === 'g') {
        event.preventDefault();
        actions.groupSelection();
        return;
      }
      if (mod && event.key === '0') {
        event.preventDefault();
        rf.fitView({ padding: 0.14, duration: reduceMotion() ? 0 : 200 });
        return;
      }
      if (!typing && (event.key === 'Backspace' || event.key === 'Delete') && !target.closest('.vv-board, .vv-frame, .vv-dialog')) {
        const ids = selectedIds();
        if (ids.length) { event.preventDefault(); actions.removeBoards(ids); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actions, redo, rf, searchOpen, undo]);

  const handleNodesChange = useCallback((changes: NodeChange<CanvasNode>[]) => {
    if (changes.some((change) => change.type === 'dimensions' && change.resizing && !resizing.current)) {
      resizing.current = true;
      takeSnapshot();
    }
    if (resizing.current && changes.some((change) => change.type === 'dimensions' && change.resizing === false)) resizing.current = false;
    onNodesChange(changes);
  }, [onNodesChange, takeSnapshot]);

  const onDragNode = useCallback((node: CanvasNode) => {
    if (!settingsRef.current.guides) { if (guideKey.current) { guideKey.current = ''; setGuides({ v: [], h: [] }); } return; }
    const box = nodeBox(node);
    const vertical: number[] = [];
    const horizontal: number[] = [];
    nodesRef.current.forEach((other) => {
      if (other.id === node.id || other.parentId !== node.parentId || other.type === 'frame') return;
      const there = nodeBox(other);
      ([[box.x, there.x], [box.x + box.w, there.x + there.w], [box.x + box.w / 2, there.x + there.w / 2]] as const).forEach(([from, to]) => { if (Math.abs(from - to) < 6) vertical.push(to); });
      ([[box.y, there.y], [box.y + box.h, there.y + there.h], [box.y + box.h / 2, there.y + there.h / 2]] as const).forEach(([from, to]) => { if (Math.abs(from - to) < 6) horizontal.push(to); });
    });
    const key = `${vertical.join(',')}|${horizontal.join(',')}`;
    if (key !== guideKey.current) { guideKey.current = key; setGuides({ v: vertical.slice(0, 3), h: horizontal.slice(0, 3) }); }
  }, []);

  const rememberKey = (value: string) => {
    setEditKey(value);
    try { localStorage.setItem('vv-edit-key', value.trim()); } catch { /* ignore */ }
  };

  const downloadJson = () => {
    const doc = { version: 1, nodes: cleanNodes(nodesRef.current), edges: edgesRef.current, viewport: viewportRef.current, settings: settingsRef.current, updatedAt: new Date().toISOString() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(doc)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `victory-village-canvas-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMenu(null);
  };

  const exportPng = async () => {
    const node = rootRef.current?.querySelector('.react-flow__viewport');
    if (!(node instanceof HTMLElement)) { setNote('Could not find the canvas.'); return; }
    try {
      const page = getComputedStyle(document.documentElement).getPropertyValue('--page').trim();
      const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true, backgroundColor: page ? `rgb(${page})` : '#141415' });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `victory-village-canvas-${new Date().toISOString().slice(0, 10)}.png`;
      link.click();
      setNote('Downloaded a picture of this view.');
    } catch {
      setNote('Could not make a picture of this view. Download the canvas file instead.');
    }
    setMenu(null);
  };

  const share = async () => {
    const token = await encodeShare({ v: 1, nodes: cleanNodes(nodesRef.current), edges: edgesRef.current, viewport: viewportRef.current, name: 'Victory Village' });
    const url = new URL(window.location.href);
    url.searchParams.set('canvas', token);
    if (url.href.length > 12000) { setNote('This canvas is too big for a link. Download the canvas file, or save it to the cloud.'); return; }
    try {
      await navigator.clipboard.writeText(url.href);
      setNote('Share link copied. Photos stay on this device.');
    } catch {
      setNote('Copy was blocked.');
    }
    setMenu(null);
  };

  const saveCloud = async () => {
    const key = editKey.trim();
    rememberKey(key);
    if (key.length < 8) { setNote('Enter the edit key first. It is the same key used for unit tasks.'); return; }
    setNote('Saving the canvas to the cloud…');
    const doc = { version: 1 as const, nodes: cleanNodes(nodesRef.current), edges: edgesRef.current, viewport: viewportRef.current, settings: settingsRef.current, updatedAt: new Date().toISOString() };
    setNote((await saveCloudDoc(doc, key)).message);
  };

  const loadCloud = async () => {
    const key = editKey.trim();
    rememberKey(key);
    const result = await loadCloudDoc(key);
    if (!result.doc) { setNote(result.message); return; }
    if (!window.confirm('Replace the boards on this canvas with the cloud copy?')) return;
    commit(prepareNodes(result.doc.nodes));
    setEdges(result.doc.edges || []);
    if (result.doc.viewport) { viewportRef.current = result.doc.viewport; rf.setViewport(result.doc.viewport); }
    if (result.doc.settings) setSettings({ ...DEFAULT_SETTINGS, ...result.doc.settings });
    setNote(result.message);
    setMenu(null);
  };

  const importCanvasFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (parsed?.version !== 1 || !Array.isArray(parsed.nodes)) { setNote('That file is not a canvas. Nothing changed.'); return; }
        if (!window.confirm('Replace the boards on this canvas with this file?')) return;
        commit(prepareNodes(parsed.nodes));
        setEdges(Array.isArray(parsed.edges) ? parsed.edges : []);
        if (parsed.viewport?.zoom) { viewportRef.current = parsed.viewport; rf.setViewport(parsed.viewport); }
        if (parsed.settings) setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
        setNote('Canvas file loaded.');
      } catch {
        setNote('Could not read that file. Nothing changed.');
      }
    };
    reader.readAsText(file);
  };

  const placeTemplate = (id: string) => {
    const template = TEMPLATES.find((item) => item.id === id);
    if (!template) return;
    const center = viewCenter();
    const titleFor = (roomId: string) => {
      const room = propsRef.current.rooms.find((item) => item.id === roomId);
      return room ? roomLabel(room) : roomId;
    };
    const made = instantiateTemplate(template, { x: center.x - 180, y: center.y - 80 }, propsRef.current.selectedRoomId, titleFor);
    commit([...nodesRef.current.map((node) => ({ ...node, selected: false })), ...made.map((node) => ({ ...node, selected: true }))]);
    setMenu(null);
    setNote(`Added ${template.name}.`);
  };

  const guideStyle = (flow: number, axis: 'x' | 'y') => {
    const rect = rootRef.current?.getBoundingClientRect();
    const point = rf.flowToScreenPosition(axis === 'y' ? { x: flow, y: 0 } : { x: 0, y: flow });
    if (!rect) return {};
    return axis === 'y' ? { left: point.x - rect.left } : { top: point.y - rect.top };
  };

  const ctxValue = useMemo(() => ({
    rooms: props.rooms,
    roomById,
    selectedRoomId: props.selectedRoomId,
    selectRoom: (roomId: string) => propsRef.current.onSelectRoom(roomId),
    updateRoom: (room: RoomRecord) => propsRef.current.onUpdateRoom(room),
    saveStatus: props.saveStatus,
    starRezManifest: props.starRezManifest,
    starRezFileCount: props.starRezFileCount,
    oneDriveUrl: props.oneDriveUrl,
    exportCsv: () => propsRef.current.onExportCsv(),
    exportJson: () => propsRef.current.onExportJson(),
    importJson: () => propsRef.current.onImportJson(),
    importStatus: props.importStatus,
    openClassic: (tab: ClassicTab) => propsRef.current.onOpenClassic(tab),
    openBoard,
    focusRoom,
    highlightRoomIds: highlight,
    setHighlight: (ids: string[]) => setHighlightState(new Set(ids)),
    theme,
  }), [focusRoom, highlight, openBoard, props.importStatus, props.oneDriveUrl, props.rooms, props.saveStatus, props.selectedRoomId, props.starRezFileCount, props.starRezManifest, roomById, theme]);

  return (
    <CanvasContext.Provider value={ctxValue}>
      <ActionsContext.Provider value={actions}>
        <div className="vv-canvas-root" ref={rootRef}>
          <h1 id="pad-title" className="sr-only" tabIndex={-1}>Victory Village canvas</h1>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={handleNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            defaultViewport={boot.viewport}
            onMove={(_, viewport) => { viewportRef.current = viewport; scheduleSave(); }}
            minZoom={0.15}
            maxZoom={2}
            panOnScroll={false}
            zoomOnDoubleClick={false}
            selectionOnDrag
            selectionKeyCode="Shift"
            panActivationKeyCode="Space"
            deleteKeyCode={null}
            nodesConnectable={false}
            onlyRenderVisibleElements
            snapToGrid={settings.snap}
            snapGrid={[16, 16]}
            colorMode={theme}
            proOptions={{ hideAttribution: true }}
            onNodeDragStart={() => { if (!dragSnap.current) { dragSnap.current = true; takeSnapshot(); } }}
            onSelectionDragStart={() => { if (!dragSnap.current) { dragSnap.current = true; takeSnapshot(); } }}
            onNodeDrag={(_, node) => onDragNode(node as CanvasNode)}
            onNodeDragStop={() => { dragSnap.current = false; guideKey.current = ''; setGuides({ v: [], h: [] }); }}
            onSelectionDragStop={() => { dragSnap.current = false; guideKey.current = ''; setGuides({ v: [], h: [] }); }}
            onPaneClick={(event) => {
              if (event.detail < 2) return;
              const at = rf.screenToFlowPosition({ x: event.clientX, y: event.clientY });
              openBoard('note', { at: { x: at.x - 40, y: at.y - 20 }, reuse: false });
            }}
            onDragOver={(event) => { if (hasDragItem(event) || event.dataTransfer.types.includes('Files')) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } }}
            onDrop={(event) => {
              if ((event.target as HTMLElement).closest('.vv-board')) return;
              const at = rf.screenToFlowPosition({ x: event.clientX, y: event.clientY });
              const item = getDragItem(event);
              if (item?.type === 'board') openBoard(item.kind, { at, reuse: false });
              else if (item?.type === 'room') openBoard('room', { roomId: item.roomId, at, reuse: false });
              else if (item?.type === 'text') openBoard('note', { at, reuse: false, content: { text: item.text } });
              else if (item?.type === 'image') openBoard('photos', { at, reuse: false, content: { images: [{ id: item.imageId, caption: item.caption || '' }] } });
              else if (event.dataTransfer.files.length) {
                const files = [...event.dataTransfer.files].filter((file) => file.type.startsWith('image/'));
                if (!files.length) return;
                void (async () => {
                  const images: { id: string; caption: string }[] = [];
                  for (const file of files) {
                    try { images.push({ id: await putImage(file), caption: '' }); } catch { /* skip unreadable files */ }
                  }
                  if (images.length) openBoard('photos', { at, reuse: false, content: { images } });
                })();
              }
            }}
          >
            <Background variant={BackgroundVariant.Dots} gap={24} size={1.2} color="transparent" />
            <Controls showInteractive={false} position="bottom-left" />
            <MiniMap pannable zoomable position="bottom-right" maskColor="rgb(0 0 0 / .45)" nodeColor={(node) => (node.type === 'frame' ? 'transparent' : 'rgb(133 133 139)')} />
            <Panel position="top-left">
              <div className="vv-toolbar" role="toolbar" aria-label="Canvas">
                <button type="button" className="vv-btn" onClick={() => { setMenu(null); setSearchOpen(true); }}>
                  <Search size={14} aria-hidden="true" /> Find a unit <kbd className="vv-kbd">⌘K</kbd>
                </button>
                <span className="vv-tool-gap" />
                <button type="button" className="vv-btn" data-menu-button aria-expanded={menu === 'add'} onClick={() => setMenu(menu === 'add' ? null : 'add')}>
                  <Plus size={14} aria-hidden="true" /> Add
                </button>
                <button type="button" className="vv-btn" data-menu-button aria-expanded={menu === 'templates'} onClick={() => setMenu(menu === 'templates' ? null : 'templates')}>
                  <LayoutGrid size={14} aria-hidden="true" /> Templates
                </button>
                {menu === 'add' && (
                  <div className="vv-pop" role="menu" aria-label="Add a board">
                    {CATEGORIES.map((category) => (
                      <div key={category}>
                        <p className="vv-menu-head">{CATEGORY_LABEL[category]}</p>
                        {Object.values(BOARD_REGISTRY).filter((entry) => entry.category === category).map((entry) => (
                          <button
                            key={entry.kind}
                            type="button"
                            role="menuitem"
                            draggable
                            onDragStart={(event) => setDragItem(event, { type: 'board', kind: entry.kind })}
                            onClick={() => { openBoard(entry.kind); setMenu(null); }}
                          >
                            <entry.icon size={14} aria-hidden="true" /> {entry.label}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
                {menu === 'templates' && (
                  <div className="vv-pop" role="menu" aria-label="Board templates">
                    {TEMPLATES.map((template) => (
                      <button key={template.id} type="button" role="menuitem" onClick={() => placeTemplate(template.id)}>
                        <span>{template.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </Panel>
            <Panel position="top-right">
              <div className="vv-toolbar" role="toolbar" aria-label="Arrange and save">
                <button type="button" className="vv-icon-btn" aria-label="Undo" onClick={undo}><Undo2 size={15} /></button>
                <button type="button" className="vv-icon-btn" aria-label="Redo" onClick={redo}><Redo2 size={15} /></button>
                <button type="button" className="vv-btn" data-menu-button aria-expanded={menu === 'align'} onClick={() => setMenu(menu === 'align' ? null : 'align')}>Align</button>
                <button type="button" className="vv-btn" onClick={() => actions.tidy('selection')}>Tidy</button>
                <button type="button" className="vv-btn" onClick={() => actions.groupSelection()}>Group</button>
                <button type="button" className="vv-btn" aria-pressed={settings.snap} onClick={() => setSettings((current) => ({ ...current, snap: !current.snap }))}>Grid</button>
                <button type="button" className="vv-btn" aria-pressed={settings.guides} onClick={() => setSettings((current) => ({ ...current, guides: !current.guides }))}>Guides</button>
                <button type="button" className="vv-icon-btn" aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
                  {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                </button>
                <button type="button" className="vv-btn" data-menu-button aria-expanded={menu === 'save'} onClick={() => setMenu(menu === 'save' ? null : 'save')}>
                  <Cloud size={14} aria-hidden="true" /> Save
                </button>
                <button type="button" className="vv-btn vv-btn-ghost" onClick={props.onShowPad}>Classic pad</button>
                <button type="button" className="vv-btn vv-btn-ghost" onClick={props.onShowDraw} title="Open the draw layer. This canvas stays.">Draw</button>
                {menu === 'align' && (
                  <div className="vv-pop vv-pop-right" role="menu" aria-label="Align boards">
                    {(['left', 'hcenter', 'right', 'top', 'vcenter', 'bottom'] as AlignHow[]).map((how) => (
                      <button key={how} type="button" role="menuitem" onClick={() => actions.alignSelection(how)}>{ALIGN_LABEL[how]}</button>
                    ))}
                    <button type="button" role="menuitem" onClick={() => actions.distributeSelection('x')}>Distribute horizontally</button>
                    <button type="button" role="menuitem" onClick={() => actions.distributeSelection('y')}>Distribute vertically</button>
                  </div>
                )}
                {menu === 'save' && (
                  <div className="vv-pop vv-pop-right vv-save" role="menu" aria-label="Save and share">
                    <p className="vv-menu-head">On this device</p>
                    <button type="button" role="menuitem" onClick={share}><Link2 size={14} aria-hidden="true" /> Copy share link</button>
                    <button type="button" role="menuitem" onClick={downloadJson}><Download size={14} aria-hidden="true" /> Download canvas</button>
                    <button type="button" role="menuitem" onClick={() => fileRef.current?.click()}><Upload size={14} aria-hidden="true" /> Load a canvas file</button>
                    <button type="button" role="menuitem" onClick={() => void exportPng()}>Download this view (PNG)</button>
                    <div className="vv-menu-sep" />
                    <label className="vv-save-key">
                      Edit key
                      <input className="vv-field" type="password" autoComplete="off" value={editKey} onChange={(event) => rememberKey(event.target.value)} aria-label="Edit key" />
                    </label>
                    <button type="button" role="menuitem" onClick={() => void saveCloud()}>Save to the cloud</button>
                    <button type="button" role="menuitem" onClick={() => void loadCloud()}>Load the cloud copy</button>
                  </div>
                )}
              </div>
            </Panel>
            <Panel position="bottom-center">
              <p className="vv-statusline" role="status">{note}</p>
            </Panel>
          </ReactFlow>
          {guides.v.map((flow, index) => <div key={`v-${index}-${flow}`} className="vv-guide vv-guide-y" style={guideStyle(flow, 'y')} />)}
          {guides.h.map((flow, index) => <div key={`h-${index}-${flow}`} className="vv-guide vv-guide-x" style={guideStyle(flow, 'x')} />)}
          {searchOpen && (
            <div className="vv-dialog-back" onMouseDown={() => setSearchOpen(false)}>
              <div className="vv-dialog" role="dialog" aria-modal="true" aria-label="Find a unit" onMouseDown={(event) => event.stopPropagation()} onKeyDown={(event) => {
                if (event.key === 'Escape') { setSearchOpen(false); return; }
                if (event.key === 'ArrowDown') { event.preventDefault(); setCursor((index) => Math.min(matches.length - 1, index + 1)); }
                if (event.key === 'ArrowUp') { event.preventDefault(); setCursor((index) => Math.max(0, index - 1)); }
                if (event.key === 'Enter' && matches[cursor]) { event.preventDefault(); focusRoom(matches[cursor].id); setSearchOpen(false); setQuery(''); }
              }}>
                <input
                  ref={searchRef}
                  className="vv-field"
                  placeholder="Unit number, like 1211 or Sail 2105"
                  aria-label="Find a unit"
                  value={query}
                  onChange={(event) => { setQuery(event.target.value); setCursor(0); }}
                />
                {query.trim() && matches.length === 0 && <p className="vv-empty">No unit matches. Try 1211, 2105, or Sail 2204.</p>}
                <ul className="vv-list">
                  {matches.map((room, index) => (
                    <li key={room.id}>
                      <button type="button" className="vv-btn vv-btn-ghost" aria-selected={index === cursor} onClick={() => { focusRoom(room.id); setSearchOpen(false); setQuery(''); }}>
                        {roomLabel(room)}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="Load a canvas file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) importCanvasFile(file);
              event.target.value = '';
            }}
          />
        </div>
      </ActionsContext.Provider>
    </CanvasContext.Provider>
  );
}

export function CanvasApp(props: CanvasAppProps) {
  return (
    <ReactFlowProvider>
      <CanvasSurface {...props} />
    </ReactFlowProvider>
  );
}
