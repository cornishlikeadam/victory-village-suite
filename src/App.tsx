import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderSync,
  Grid,
  Info,
  Layers,
  LayoutGrid,
  Map,
  Plus,
  RefreshCw,
  Ruler,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ARCHETYPE_CATALOG,
  BUILDINGS,
  MASTER_FURNITURE_CATALOG,
  generateInitialRooms,
} from './data/victoryVillageData';
import {
  BuildingId,
  ClosetWall,
  DoorSwing,
  RoomRecord,
  RoomStatus,
  SubRoomDimension,
  UnitArchetypeCode,
  WindowVariant,
} from './types';
import {
  computeBlenderCameraSpecs,
  computePolycamCalibration,
  computeStarRezManifest,
  computeSubRoomMetrics,
  feetToMeters,
  getSuiteFurnitureManifest,
  inchesToMeters,
  toDecimalFeet,
} from './utils/spatialCalculators';
import { OverheadBlueprintPreview } from './components/OverheadBlueprintPreview';
import { SuiteFurnitureManifestCard } from './components/SuiteFurnitureManifestCard';
import { FurnitureFitCard } from './components/FurnitureFitCard';
import { FloorBoards } from './components/FloorBoards';
import { VillagePad } from './components/VillagePad';
import { CanvasApp } from './canvas/CanvasApp';

const DrawHome = React.lazy(() => import('./tldraw/DrawHome').then((mod) => ({ default: mod.DrawHome })));
const SpatialHome = React.lazy(() => import('./spatial/SpatialHome').then((mod) => ({ default: mod.SpatialHome })));
import { RoomWorkspace } from './components/RoomWorkspace';
import { matchRooms } from './utils/roomLookup';
import { OneDriveFlashUploadCard } from './components/OneDriveFlashUploadCard';

const ONEDRIVE_FLOOR_PLAN_URL =
  'https://scad1-my.sharepoint.com/personal/acoust_scad_edu/_layouts/15/onedrive.aspx?id=%2Fpersonal%2Facoust%5Fscad%5Fedu%2FDocuments%2FSCADhome%2FInventory%2FResidence%20Hall%20Floor%20Plans&ga=1';

const BUILDING_IDS = new Set(['sand', 'sail', 'surf']);

function outOfRange(value: number, min: number, max: number, name: string) {
  return Number.isFinite(value) && value >= min && value <= max ? '' : `${name}: use ${min}–${max}.`;
}

function importProblem(parsed: unknown, current: RoomRecord[]) {
  const record = parsed && typeof parsed === 'object' ? (parsed as { version?: unknown; rooms?: unknown }) : null;
  const incoming = Array.isArray(record?.rooms) ? record.rooms : Array.isArray(parsed) ? parsed : null;
  if (!incoming || incoming.length === 0) return 'This file has no room list. Nothing changed.';
  if (record && record.version != null && record.version !== 4) return 'This file is not version 4. Nothing changed.';
  if (incoming.length !== current.length) {
    return `This file has ${incoming.length} rooms and the dashboard has ${current.length}. Nothing changed.`;
  }
  const ids = new Set(current.map((room) => room.id));
  const seen = new Set<string>();
  for (const room of incoming as RoomRecord[]) {
    if (!room || typeof room.id !== 'string' || !ids.has(room.id) || seen.has(room.id)) {
      return 'This file does not match the current room list. Nothing changed.';
    }
    seen.add(room.id);
    if (typeof room.roomNumber !== 'string' || !room.roomNumber.trim()) return 'A room is missing its number. Nothing changed.';
    if (!BUILDING_IDS.has(room.building)) return 'A room has an unknown building. Nothing changed.';
    if (!Array.isArray(room.subRooms) || room.subRooms.length === 0) {
      return `Room ${room.roomNumber} has no spaces. Nothing changed.`;
    }
  }
  return seen.size === ids.size ? '' : 'This file does not match the current room list. Nothing changed.';
}

const STORAGE_KEY = 'scad_victory_village_rooms_v4_zoomdocs';
const HOURS_STORAGE_KEY = 'scad_victory_village_hours_v3';

type TabId = 'pad' | 'workspace' | 'directory_suite' | 'field_calculator' | 'starrez_deduplicator' | 'furniture_formulas' | 'boards' | 'spatial';
const TAB_HASH: Record<TabId, string> = {
  pad: 'pad',
  directory_suite: 'rooms',
  workspace: 'tasks',
  boards: 'floors',
  field_calculator: 'measurements',
  starrez_deduplicator: 'starrez',
  furniture_formulas: 'furniture',
  spatial: 'spatial',
};
const TAB_LABEL: Record<TabId, string> = {
  pad: 'Pad',
  directory_suite: 'Rooms',
  workspace: 'Tasks',
  boards: 'Floors',
  field_calculator: 'Measurements',
  starrez_deduplicator: 'StarRez files',
  furniture_formulas: 'Furniture',
  spatial: 'Campus Memory',
};
function tabFromHash(): TabId {
  const h = typeof window === 'undefined' ? '' : window.location.hash.replace('#', '');
  const hit = (Object.keys(TAB_HASH) as TabId[]).find((t) => TAB_HASH[t] === h);
  return hit ?? 'pad';
}

const STATUS_META: Record<
  RoomStatus,
  { label: string; shortLabel: string; dotColor: string; pillBg: string; border: string }
> = {
  unvisited: {
    label: 'Not visited yet',
    shortLabel: 'To do',
    dotColor: 'bg-[rgb(var(--c-85858b))]',
    pillBg: 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-a1a1a6))]',
    border: 'border-[rgb(var(--c-2e2e32))]',
  },
  occupied_skip: {
    label: 'Occupied: skip (B-SHARP, athlete or staff room)',
    shortLabel: 'Occupied',
    dotColor: 'bg-[rgb(var(--c-e5484d))]',
    pillBg: 'bg-[rgb(var(--c-e5484d)/0.15)] text-[rgb(var(--c-ff8b8e))]',
    border: 'border-[rgb(var(--c-e5484d)/0.4)]',
  },
  measured: {
    label: 'Measured and photographed',
    shortLabel: 'Measured',
    dotColor: 'bg-[rgb(var(--c-f7931a))]',
    pillBg: 'bg-[rgb(var(--c-f7931a)/0.15)] text-[rgb(var(--c-e9b44c))]',
    border: 'border-[rgb(var(--c-f7931a)/0.45)]',
  },
  cloned_archetype: {
    label: 'Copy of a room with the same layout',
    shortLabel: 'Copy',
    dotColor: 'bg-[rgb(var(--c-cfc9be))]',
    pillBg: 'bg-[rgb(var(--c-cfc9be)/0.12)] text-[rgb(var(--c-ded9d0))]',
    border: 'border-[rgb(var(--c-cfc9be)/0.25)]',
  },
  rendered_uploaded: {
    label: '3D views done and in OneDrive',
    shortLabel: '3D done',
    dotColor: 'bg-[rgb(var(--c-4cc38a))]',
    pillBg: 'bg-[rgb(var(--c-4cc38a)/0.15)] text-[rgb(var(--c-6ee7b7))]',
    border: 'border-[rgb(var(--c-4cc38a)/0.45)]',
  },
};

export function App() {
  const [rooms, setRooms] = useState<RoomRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Never boot a crashing, empty or corrupt room list; keep any real saved rooms.
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return generateInitialRooms();
  });

  const [activeBuilding, setActiveBuilding] = useState<BuildingId>('sand');
  // The Pad is home. The tab lives in the address (#rooms, #floors, ...) so Back returns to the Pad.
  const [activeTab, setActiveTabState] = useState<TabId>(() => tabFromHash());
  // The canvas is the home surface. The classic pad stays one click away.
  const [homeSurface, setHomeSurface] = useState<'canvas' | 'pad' | 'draw'>(() => {
    try {
      const saved = localStorage.getItem('vv-home');
      if (saved === 'pad' || saved === 'draw') return saved;
      return 'canvas';
    } catch {
      return 'canvas';
    }
  });
  const setHome = (surface: 'canvas' | 'pad' | 'draw') => {
    setHomeSurface(surface);
    try { localStorage.setItem('vv-home', surface); } catch { /* ignore */ }
  };
  // True when the current page was opened from the Pad inside the app, so "Back to the Pad" can use history.back()
  // instead of stacking a new #pad entry (which would make the browser Back button bounce between pages).
  const openedFromPadRef = useRef(false);
  const clickNavRef = useRef(false);
  const setActiveTab = (tab: TabId) => {
    clickNavRef.current = true;
    if (tab !== 'pad') openedFromPadRef.current = activeTab === 'pad' || openedFromPadRef.current;
    setActiveTabState(tab);
    const want = TAB_HASH[tab];
    if (window.location.hash.replace('#', '') !== want) window.location.hash = want;
  };
  const backToPad = () => {
    if (openedFromPadRef.current && window.history.length > 1) {
      openedFromPadRef.current = false;
      clickNavRef.current = true; // still a click: start the Pad at its heading
      window.history.back();
    } else {
      setActiveTab('pad');
    }
  };
  useEffect(() => {
    const onHash = () => {
      const tab = tabFromHash();
      if (tab === 'pad') openedFromPadRef.current = false;
      setActiveTabState(tab);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  // Each page says where you are. Clicks inside the app start the new page at the top and move focus to its
  // heading; Back/Forward keep the browser's own scroll position.
  const prevTabRef = useRef(activeTab);
  useEffect(() => {
    document.title = activeTab === 'pad'
      ? (homeSurface === 'pad' ? 'Victory Village · Pad' : homeSurface === 'draw' ? 'Victory Village · Draw' : 'Victory Village')
      : activeTab === 'spatial'
        ? 'Victory Village · Campus Memory'
        : `${TAB_LABEL[activeTab]} · Victory Village`;
    if (prevTabRef.current === activeTab) return;
    prevTabRef.current = activeTab;
    if (!clickNavRef.current) return;
    clickNavRef.current = false;
    window.scrollTo({ top: 0 });
    const heading = document.getElementById(activeTab === 'pad' ? 'pad-title' : 'page-title');
    (heading ?? document.getElementById('main'))?.focus({ preventScroll: true });
  }, [activeTab, homeSurface]);
  // The Pad fills the window under the header, whatever height the header wraps to.
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--vv-header-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('sand-1101');
  const [roomInspectorOpen, setRoomInspectorOpen] = useState<boolean>(true);
  const [activeSubRoomCode, setActiveSubRoomCode] = useState<string>('ALL');
  const [floorFilter, setFloorFilter] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<RoomStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [recentLookups, setRecentLookups] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('vv_recent_room_lookups');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [copiedFilename, setCopiedFilename] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setMenuOpen(false); menuButtonRef.current?.focus(); }
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [menuOpen]);

  // Cloud Sync State (Vercel Blob)
  const [cloudStatus, setCloudStatus] = useState<'loading' | 'saved' | 'saving' | 'local_only' | 'cloud_error'>('loading');
  const [cloudDetail, setCloudDetail] = useState('');
  const [lastCloudSavedAt, setLastCloudSavedAt] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Homebase Hours Tracker (20h Fri+Sat cap, 40h Sun-Sat cap)
  const [hoursState, setHoursState] = useState(() => {
    try {
      const saved = localStorage.getItem(HOURS_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {
      friMeetingHours: 0.75,
      satMeetingHours: 0.67, // 10:00 to 10:40 AM
      satFieldHours: 3.5,
      sunToSatWeekHours: 0,
    };
  });

  // Load latest cloud state on mount so phone & laptop stay 100% synced
  useEffect(() => {
    let cancelled = false;
    async function fetchCloudState() {
      try {
        const res = await fetch('/api/state', { cache: 'no-store' });
        if (!res.ok) {
          if (!cancelled) {
            setCloudStatus('cloud_error');
            setCloudDetail('Could not load the cloud copy. Showing this device.');
          }
          return;
        }
        const payload = await res.json();
        if (!cancelled && payload.exists && payload.data?.version === 4 && payload.data?.rooms?.length) {
          setRooms(payload.data.rooms);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(payload.data.rooms));
          if (payload.data.hoursState) {
            setHoursState(payload.data.hoursState);
            localStorage.setItem(HOURS_STORAGE_KEY, JSON.stringify(payload.data.hoursState));
          }
          setLastCloudSavedAt(payload.updatedAt || new Date().toISOString());
          setCloudStatus('saved');
          setCloudDetail('');
        } else if (!cancelled) {
          setCloudStatus('local_only');
          setCloudDetail('No cloud copy yet. This device’s records are in use.');
        }
      } catch {
        if (!cancelled) {
          setCloudStatus('cloud_error');
          setCloudDetail('Could not load the cloud copy. Showing this device.');
        }
      }
    }
    fetchCloudState();
    return () => {
      cancelled = true;
    };
  }, []);

  // Push state to Vercel Blob cloud storage automatically on every change
  const pushToCloud = (nextRooms: RoomRecord[], nextHours: typeof hoursState) => {
    setCloudStatus('saving');
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        const res = await fetch('/api/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            version: 4,
            updatedAt: new Date().toISOString(),
            rooms: nextRooms,
            hoursState: nextHours,
          }),
        });
        if (res.ok) {
          const out = await res.json();
          setLastCloudSavedAt(out.savedAt || new Date().toISOString());
          setCloudStatus('saved');
          setCloudDetail('');
        } else {
          let detail = 'Saved on this device. The cloud did not accept this update.';
          try {
            const body = await res.json();
            if (body && typeof body.error === 'string') detail = `Saved on this device. ${body.error}`;
          } catch {
            // The status line already says the cloud save failed.
          }
          setCloudStatus('cloud_error');
          setCloudDetail(detail);
        }
      } catch {
        setCloudStatus('cloud_error');
        setCloudDetail('Saved on this device. The cloud could not be reached.');
      }
    }, 350);
  };

  const saveRooms = (updated: RoomRecord[]) => {
    setRooms(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    pushToCloud(updated, hoursState);
  };

  const updateHours = (patch: Partial<typeof hoursState>) => {
    const next = { ...hoursState, ...patch };
    setHoursState(next);
    try {
      localStorage.setItem(HOURS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    pushToCloud(rooms, next);
  };

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) || rooms[0],
    [rooms, selectedRoomId]
  );

  // Selected sub-room for quick single-tab editing (e.g., Room C, Room D, Room E, Room F, or COMMON)
  const activeSubRoomsToShow = useMemo(() => {
    const subRooms = selectedRoom?.subRooms || [];
    if (activeSubRoomCode === 'ALL') return subRooms;
    const match = subRooms.filter((sr) => sr.code === activeSubRoomCode);
    return match.length > 0 ? match : subRooms;
  }, [selectedRoom, activeSubRoomCode]);

  const currentBuildingMeta = BUILDINGS[activeBuilding];

  const buildingRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (r.building !== activeBuilding) return false;
      if (floorFilter !== 'all' && r.floor !== floorFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (
        searchQuery.trim() &&
        !r.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !r.archetype.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !r.occupantNote.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [rooms, activeBuilding, floorFilter, statusFilter, searchQuery]);


  function rememberLookup(query: string) {
    const trimmed = query.trim();
    if (!trimmed) return;
    setRecentLookups((prev) => {
      const next = [trimmed, ...prev.filter((q) => q.toLowerCase() !== trimmed.toLowerCase())].slice(0, 5);
      try { localStorage.setItem('vv_recent_room_lookups', JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  function applyRoomLookup(query: string) {
    const trimmed = query.trim();
    if (!trimmed) return;
    const matches = matchRooms(rooms, trimmed);
    rememberLookup(trimmed);
    const target = matches[0];
    if (!target) return;
    setActiveBuilding(target.building);
    setSelectedRoomId(target.id);
    setActiveSubRoomCode('ALL');
    setFloorFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    setActiveTab('directory_suite');
  }

  const updateRoom = (roomId: string, updater: (prev: RoomRecord) => RoomRecord) => {
    const next = rooms.map((r) => (r.id === roomId ? { ...updater(r), updatedAt: new Date().toISOString() } : r));
    saveRooms(next);
  };

  const propagateVerticalStack = (sourceRoom: RoomRecord) => {
    const next = rooms.map((r) => {
      if (
        r.building === sourceRoom.building &&
        r.stackSuffix === sourceRoom.stackSuffix &&
        r.id !== sourceRoom.id &&
        r.floor >= 2
      ) {
        return {
          ...r,
          archetype: sourceRoom.archetype,
          hasCouch: sourceRoom.hasCouch,
          bathType: sourceRoom.bathType,
          isMirroredHorizontally: sourceRoom.isMirroredHorizontally,
          subRooms: JSON.parse(JSON.stringify(sourceRoom.subRooms)),
          status: r.status === 'rendered_uploaded' ? 'rendered_uploaded' : ('cloned_archetype' as RoomStatus),
          occupantNote: `Auto-cloned from ${sourceRoom.building.toUpperCase()} ${sourceRoom.roomNumber} stack (${sourceRoom.stackSuffix})`,
          updatedAt: new Date().toISOString(),
        };
      }
      return r;
    });
    saveRooms(next);
  };

  const updateSubRoom = (subId: string, patch: Partial<SubRoomDimension>) => {
    updateRoom(selectedRoom.id, (prev) => ({
      ...prev,
      subRooms: prev.subRooms.map((sr) => (sr.id === subId ? { ...sr, ...patch } : sr)),
    }));
  };

  const addSubRoomTab = (codePreset?: string, labelPreset?: string) => {
    const existingLetters = selectedRoom.subRooms.map((s) => s.code);
    let nextCode = codePreset || 'G';
    if (!codePreset) {
      for (const candidate of ['A', 'B', 'C', 'D', 'E', 'F', '-1', 'BATH-1', 'BATH-2', 'CLOSET']) {
        if (!existingLetters.includes(candidate)) {
          nextCode = candidate;
          break;
        }
      }
    }
    const newLabel =
      labelPreset ||
      (['A', 'B', 'C', 'D', 'E', 'F', '-1'].includes(nextCode) ? `Bedroom ${nextCode}` : `Space ${nextCode}`);

    updateRoom(selectedRoom.id, (prev) => ({
      ...prev,
      subRooms: [
        ...prev.subRooms,
        {
          id: `sub-${nextCode.toLowerCase()}-${Date.now()}`,
          code: nextCode,
          label: newLabel,
          lengthFt: 11,
          lengthIn: 4,
          widthFt: 10,
          widthIn: 2,
          closetWall: 'right',
          windowVariant: 'single_std',
          windowWidthIn: 42,
          doorWidthIn: 32,
          doorSwing: 'in_left',
          pillarBumpOutIn: 0,
        },
      ],
    }));
    setActiveSubRoomCode(nextCode);
  };

  const removeSubRoom = (subId: string) => {
    if (selectedRoom.subRooms.length <= 1) return;
    updateRoom(selectedRoom.id, (prev) => ({
      ...prev,
      subRooms: prev.subRooms.filter((s) => s.id !== subId),
    }));
    setActiveSubRoomCode('ALL');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setImportStatus('Checking file…');
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        const problem = importProblem(parsed, rooms);
        if (problem) {
          setImportStatus(problem);
          return;
        }
        const incoming = (parsed.rooms || parsed) as RoomRecord[];
        if (!window.confirm('Replace all room records with this backup? Export a copy of the current data first.')) {
          setImportStatus('Import cancelled. Nothing changed.');
          return;
        }
        exportDatasetJson();
        saveRooms(incoming);
        setImportStatus('Import complete. A copy of the prior data was downloaded.');
      } catch {
        setImportStatus('Could not read this JSON file. Nothing changed.');
      }
    };
    reader.onerror = () => setImportStatus('Could not read this file. Nothing changed.');
    reader.readAsText(file);
  };

  const stats = useMemo(() => {
    const totalUnits = rooms.length;
    const totalBeds = rooms.reduce((acc, r) => acc + (ARCHETYPE_CATALOG[r.archetype]?.occupancyBeds || 2), 0);
    const measuredOrCloned = rooms.filter(
      (r) => r.status === 'measured' || r.status === 'cloned_archetype' || r.status === 'rendered_uploaded'
    ).length;
    const rendered = rooms.filter((r) => r.status === 'rendered_uploaded').length;
    const occupiedSkips = rooms.filter((r) => r.status === 'occupied_skip').length;
    const manifest = computeStarRezManifest(rooms);

    return {
      totalUnits,
      totalBeds,
      measuredOrCloned,
      rendered,
      occupiedSkips,
      uniqueFilesNeeded: manifest.length,
      deduplicationSavingsPct: Math.round(((totalUnits - manifest.length) / totalUnits) * 100),
      manifest,
    };
  }, [rooms]);

  const selectedLiving = selectedRoom.subRooms[0];
  const selectedLivingDecimalFt = selectedLiving
    ? toDecimalFeet(selectedLiving.lengthFt, selectedLiving.lengthIn)
    : 16;
  const polycamCal = computePolycamCalibration(selectedLivingDecimalFt, selectedRoom.polycamLongWallFt);
  const blenderCamera = computeBlenderCameraSpecs(selectedRoom);

  const weekendTotalHours = Number(
    (hoursState.friMeetingHours + hoursState.satMeetingHours + hoursState.satFieldHours).toFixed(2)
  );
  const weekendRemainingHours = Number(Math.max(0, 20 - weekendTotalHours).toFixed(2));

  const exportDatasetJson = () => {
    const blob = new Blob(
      [JSON.stringify({ version: 4, exportedAt: new Date().toISOString(), rooms, hoursState, manifest: stats.manifest }, null, 2)],
      {
        type: 'application/json',
      }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `victory-village-starrez-dataset-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportStarRezCsv = () => {
    const headers = [
      'Building',
      'StarRez_Filename',
      'Covers_Rooms',
      'Master_Archetype',
      'Mirrored_Horizontal',
      'Ready_Units',
      'Total_Units',
      'Naming_Rule_Explanation',
    ];
    const rows = stats.manifest.map((m) => [
      m.building,
      m.filename,
      `"${m.coversRooms.join(', ')}"`,
      m.archetype,
      m.isMirrored ? 'YES_FLIP_X' : 'NO',
      m.readyCount,
      m.totalCount,
      `"${m.ruleExplanation.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `victory-village-starrez-upload-manifest.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[rgb(var(--c-141415))] text-[rgb(var(--c-ededed))] flex flex-col overflow-x-clip">
      {/* Top Editorial Directory Bar */}
      <header ref={headerRef} className="sticky top-0 z-30 bg-[rgb(var(--c-0f0f10)/0.95)] backdrop-blur border-b hairline-border px-4 sm:px-6 py-3">
        <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => { setActiveTab('pad'); setMenuOpen(false); }}
              aria-label="Go to the Pad (home)"
              className="w-7 h-7 min-h-11 min-w-11 md:min-h-0 md:min-w-0 rounded-[6px] bg-[rgb(var(--c-232325))] border hairline-border flex items-center justify-center font-mono text-[13px] font-semibold text-[rgb(var(--c-f7931a))] hover:bg-[rgb(var(--c-2e2e32))]"
            >
              VV
            </button>
            <div className="flex items-center gap-2 text-[13px] sm:text-[14px]">
              <span className="text-[rgb(var(--c-85858b))] hidden sm:inline">SCADhome</span>
              <span className="text-[rgb(var(--c-85858b))] hidden sm:inline">/</span>
              <span className="font-medium text-[rgb(var(--c-ededed))]">Victory Village</span>
              <span className="text-[rgb(var(--c-85858b))]">/</span>
              <span className="font-mono text-[12px] px-2 py-0.5 rounded bg-[rgb(var(--c-232325))] text-[rgb(var(--c-f7931a))]">
                {activeBuilding.toUpperCase()}
              </span>
            </div>

            {/* Live Cloud Auto-Save Status Pill */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[rgb(var(--c-19191b))] border hairline-border text-[11px] font-mono">
              <Cloud
                className={`w-3.5 h-3.5 ${
                  cloudStatus === 'saved'
                    ? 'text-[rgb(var(--c-4cc38a))]'
                    : cloudStatus === 'saving'
                    ? 'text-[rgb(var(--c-f7931a))]'
                    : 'text-[rgb(var(--c-85858b))]'
                }`}
              />
              {cloudStatus === 'saving' && <span className="text-[rgb(var(--c-f7931a))]">Saving…</span>}
              {cloudStatus === 'saved' && (
                <span className="text-[rgb(var(--c-4cc38a))]">
                  Cloud saved {lastCloudSavedAt ? new Date(lastCloudSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                </span>
              )}
              {cloudStatus === 'loading' && <span className="text-[rgb(var(--c-a1a1a6))]">Syncing…</span>}
              {cloudStatus === 'local_only' && <span className="text-[rgb(var(--c-e9b44c))]">On this device</span>}
              {cloudStatus === 'cloud_error' && (
                <button type="button" onClick={() => pushToCloud(rooms, hoursState)} className="text-[rgb(var(--c-ff8b8e))] underline min-h-11 md:min-h-0">
                  Cloud save failed. Retry
                </button>
              )}
            </div>
          </div>
          <button
            ref={menuButtonRef}
            type="button"
            className="md:hidden min-h-11 px-3 rounded-[8px] bg-[rgb(var(--c-232325))] border hairline-border text-[13px]"
            aria-expanded={menuOpen}
            aria-controls="suite-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>

          <div id="suite-menu" className={`${menuOpen ? 'flex' : 'hidden'} md:flex w-full md:w-auto flex-col md:flex-row md:items-center gap-2 min-w-0`}>
          {/* Primary Navigation Suite Tabs */}
          <nav className="flex flex-wrap items-center gap-1 bg-[rgb(var(--c-19191b))] p-1 rounded-[10px] border hairline-border" aria-label="Sections">
            <button
              aria-current={activeTab === 'pad' ? 'page' : undefined}
              onClick={() => { setActiveTab('pad'); setMenuOpen(false); }}
              className={`min-h-11 md:min-h-0 px-2.5 py-1.5 rounded-[7px] text-[12px] sm:text-[13px] font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'pad'
                  ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] surface-inset'
                  : 'text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[rgb(var(--c-f7931a))]" />
              <span>Pad</span>
            </button>
            <button
              aria-current={activeTab === 'spatial' ? 'page' : undefined}
              onClick={() => { setActiveTab('spatial'); setMenuOpen(false); }}
              className={`min-h-11 md:min-h-0 px-2.5 py-1.5 rounded-[7px] text-[12px] sm:text-[13px] font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'spatial'
                  ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] surface-inset'
                  : 'text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
              }`}
            >
              <Map className="w-3.5 h-3.5 text-[rgb(var(--c-f7931a))]" />
              <span>Campus</span>
            </button>
            <button
              aria-current={activeTab === 'directory_suite' ? 'page' : undefined}
              onClick={() => { setActiveTab('directory_suite'); setMenuOpen(false); }}
              className={`min-h-11 md:min-h-0 px-2.5 py-1.5 rounded-[7px] text-[12px] sm:text-[13px] font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'directory_suite'
                  ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] surface-inset'
                  : 'text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
              }`}
            >
              <Grid className="w-3.5 h-3.5 text-[rgb(var(--c-a1a1a6))]" />
              <span>Rooms</span>
            </button>
            <button
              aria-current={activeTab === 'workspace' ? 'page' : undefined}
              onClick={() => { setActiveTab('workspace'); setMenuOpen(false); }}
              className={`min-h-11 md:min-h-0 px-2.5 py-1.5 rounded-[7px] text-[12px] sm:text-[13px] font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'workspace'
                  ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] surface-inset'
                  : 'text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5 text-[rgb(var(--c-a1a1a6))]" />
              <span>Tasks</span>
            </button>
            <button
              aria-current={activeTab === 'boards' ? 'page' : undefined}
              onClick={() => { setActiveTab('boards'); setMenuOpen(false); }}
              className={`min-h-11 md:min-h-0 px-2.5 py-1.5 rounded-[7px] text-[12px] sm:text-[13px] font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'boards'
                  ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] surface-inset'
                  : 'text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-[rgb(var(--c-a1a1a6))]" />
              <span>Floors</span>
            </button>
            <button
              aria-current={activeTab === 'field_calculator' ? 'page' : undefined}
              onClick={() => { setActiveTab('field_calculator'); setMenuOpen(false); }}
              className={`min-h-11 md:min-h-0 px-2.5 py-1.5 rounded-[7px] text-[12px] sm:text-[13px] font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'field_calculator'
                  ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] surface-inset'
                  : 'text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
              }`}
            >
              <Calculator className="w-3.5 h-3.5 text-[rgb(var(--c-f7931a))]" />
              <span>Measurements</span>
            </button>
            <button
              aria-current={activeTab === 'starrez_deduplicator' ? 'page' : undefined}
              onClick={() => { setActiveTab('starrez_deduplicator'); setMenuOpen(false); }}
              className={`min-h-11 md:min-h-0 px-2.5 py-1.5 rounded-[7px] text-[12px] sm:text-[13px] font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'starrez_deduplicator'
                  ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] surface-inset'
                  : 'text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-[rgb(var(--c-a1a1a6))]" />
              <span>StarRez files ({stats.uniqueFilesNeeded})</span>
            </button>
            <button
              aria-current={activeTab === 'furniture_formulas' ? 'page' : undefined}
              onClick={() => { setActiveTab('furniture_formulas'); setMenuOpen(false); }}
              className={`min-h-11 md:min-h-0 px-2.5 py-1.5 rounded-[7px] text-[12px] sm:text-[13px] font-medium transition-colors flex items-center gap-1.5 ${
                activeTab === 'furniture_formulas'
                  ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] surface-inset'
                  : 'text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
              }`}
            >
              <Ruler className="w-3.5 h-3.5 text-[rgb(var(--c-a1a1a6))]" />
              <span>Furniture & math</span>
            </button>
          </nav>

          {/* Export / Import & OneDrive Quick Actions (the Pad has its own Backup panel) */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={ONEDRIVE_FLOOR_PLAN_URL}
              target="_blank"
              rel="noreferrer"
              className="min-h-11 md:min-h-0 md:h-8 px-2.5 rounded-[8px] bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] border hairline-border text-[12px] font-medium text-[rgb(var(--c-ededed))] flex items-center gap-1.5 transition-colors"
            >
              <FolderSync className="w-3.5 h-3.5 text-[rgb(var(--c-a1a1a6))]" />
              <span>OneDrive folder</span>
              <ExternalLink className="w-3 h-3 text-[rgb(var(--c-85858b))]" />
            </a>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              aria-label="Import a room backup JSON file"
              onChange={handleImportJson}
              className="hidden"
            />
            {activeTab !== 'pad' && (<>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="min-h-11 md:min-h-0 md:h-8 px-2.5 rounded-[8px] bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] border hairline-border text-[12px] font-medium text-[rgb(var(--c-ededed))] flex items-center gap-1.5 transition-colors"
              title="Import JSON backup"
            >
              <Upload className="w-3.5 h-3.5 text-[rgb(var(--c-a1a1a6))]" />
              <span className="hidden sm:inline">Import</span>
            </button>
            <button
              onClick={exportStarRezCsv}
              className="min-h-11 md:min-h-0 md:h-8 px-2.5 rounded-[8px] bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] border hairline-border text-[12px] font-medium text-[rgb(var(--c-ededed))] flex items-center gap-1.5 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[rgb(var(--c-a1a1a6))]" />
              <span>CSV</span>
            </button>
            <button
              onClick={exportDatasetJson}
              className="min-h-11 md:min-h-0 md:h-8 px-2.5 rounded-[8px] bg-[rgb(var(--c-ededed))] hover:bg-white text-[rgb(var(--c-141415))] text-[12px] font-medium flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
            </>)}
          </div>
          </div>
          {(cloudDetail || importStatus) && (
            <p className={`basis-full text-[13px] ${cloudStatus === 'cloud_error' && !importStatus ? 'text-[rgb(var(--c-ff8b8e))]' : 'text-[rgb(var(--c-e9b44c))]'}`} role="status">
              {[importStatus, cloudDetail].filter(Boolean).join(' ')}
            </p>
          )}
        </div>
      </header>

      {/* Main Content Container */}
      <main
        id="main"
        tabIndex={-1}
        className={`flex-1 w-full min-w-0 focus:outline-none ${activeTab === 'pad' || activeTab === 'spatial' ? '' : 'max-w-[1560px] mx-auto px-4 sm:px-6 py-6 space-y-6'}`}
      >
        {activeTab !== 'pad' && activeTab !== 'spatial' && (
          <div className="vv-backbar">
            <button type="button" onClick={backToPad}>
              <span aria-hidden="true">←</span> Back to the Pad
            </button>
            <h1 id="page-title" tabIndex={-1} className="focus:outline-none">
              {TAB_LABEL[activeTab]}
              {activeTab === 'directory_suite' || activeTab === 'workspace' || activeTab === 'field_calculator' ? (
                <span> · {BUILDINGS[selectedRoom.building].name.replace(' at Victory Village', '')} {selectedRoom.roomNumber}</span>
              ) : null}
            </h1>
          </div>
        )}
        {/* Opening: what this site is, and how far each building has come */}
        {activeTab === 'directory_suite' && (
        <section
          aria-labelledby="hero-title"
          className="vv-rise relative overflow-hidden rounded-[16px] border border-[rgb(var(--c-f7931a)/0.25)] bg-[rgb(var(--c-0f0f10))] p-5 sm:p-8"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                'linear-gradient(rgba(247,147,26,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(247,147,26,0.07) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
              maskImage: 'linear-gradient(115deg, black 0%, transparent 70%)',
              WebkitMaskImage: 'linear-gradient(115deg, black 0%, transparent 70%)',
            }}
          />
          <div className="relative space-y-6">
            <div className="space-y-3 max-w-[52rem]">
              <p className="text-[12px] font-mono uppercase tracking-[0.14em] text-[rgb(var(--c-f7931a))]">SCADhome · Victory Village</p>
              <h2 id="hero-title" className="font-serif text-[30px] sm:text-[44px] leading-[1.08] tracking-[-0.02em] text-[rgb(var(--c-ededed))]">
                Every unit at Victory Village, building by building.
              </h2>
              <p className="text-[15px] sm:text-[16px] leading-[25px] text-[rgb(var(--c-a1a1a6))]">
                Pick a building, then a unit to see its sizes, furniture and status, and its floor plan where one has been
                made. The Pad shows what needs attention across all three buildings.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['sand', 'sail', 'surf'] as BuildingId[]).map((bId) => {
                const b = BUILDINGS[bId];
                const isSelected = activeBuilding === bId;
                const inB = rooms.filter((r) => r.building === bId);
                const count = (st: RoomStatus) => inB.filter((r) => r.status === st).length;
                const parts: Array<[RoomStatus, string]> = [
                  ['rendered_uploaded', '#4cc38a'],
                  ['measured', '#f7931a'],
                  ['cloned_archetype', '#cfc9be'],
                  ['occupied_skip', '#e5484d'],
                  ['unvisited', '#2e2e32'],
                ];
                const done = count('rendered_uploaded') + count('measured') + count('cloned_archetype');
                const pct = inB.length ? Math.round((done / inB.length) * 100) : 0;
                return (
                  <button
                    key={bId}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setActiveBuilding(bId);
                      const firstInB = rooms.find((r) => r.building === bId);
                      if (firstInB) setSelectedRoomId(firstInB.id);
                      setActiveSubRoomCode('ALL');
                    }}
                    className={`group text-left rounded-[12px] border p-4 transition-all duration-150 hover:-translate-y-0.5 ${
                      isSelected
                        ? 'bg-[rgb(var(--c-19191b))] border-[rgb(var(--c-f7931a))] shadow-[0_0_0_1px_rgba(247,147,26,0.35)]'
                        : 'bg-[rgb(var(--c-141415))] border-[rgb(var(--c-ededed)/0.1)] hover:border-[rgb(var(--c-f7931a)/0.5)]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[15px] font-semibold text-[rgb(var(--c-ededed))]">{b.name.replace(' at Victory Village', '')}</span>
                      <span className="font-mono text-[12px] text-[rgb(var(--c-85858b))] tabular-nums">{inB.length} rooms</span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className={`font-mono text-[34px] leading-none font-semibold tabular-nums ${isSelected ? 'text-[rgb(var(--c-f7931a))]' : 'text-[rgb(var(--c-ededed))]'}`}>
                        {pct}%
                      </span>
                      <span className="text-[12px] text-[rgb(var(--c-a1a1a6))]">{done} of {inB.length} done</span>
                    </div>
                    <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-[rgb(var(--c-232325))]" aria-hidden="true">
                      {parts.map(([st, color]) =>
                        count(st) > 0 ? (
                          <span key={st} style={{ width: `${(count(st) / inB.length) * 100}%`, background: color }} />
                        ) : null
                      )}
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono text-[rgb(var(--c-a1a1a6))]">
                      {parts.map(([st, color]) =>
                        count(st) > 0 ? (
                          <span key={st} className="flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full" style={{ background: color === '#2e2e32' ? '#85858b' : color }} />
                            {count(st)} {STATUS_META[st].shortLabel.toLowerCase()}
                          </span>
                        ) : null
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {(activeTab === 'directory_suite' || activeTab === 'boards') && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-serif text-[26px] sm:text-[32px] leading-[1.1] tracking-[-0.01em] text-[rgb(var(--c-ededed))]">
                {currentBuildingMeta.name}
              </h2>
              <a
                href={currentBuildingMeta.scadUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[12px] font-mono text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))] border hairline-border px-2.5 py-1 rounded-[6px] bg-[rgb(var(--c-19191b))] flex items-center gap-1"
              >
                <span>scad.edu</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
            <p className="text-[15px] leading-[24px] text-[rgb(var(--c-a1a1a6))] max-w-[46rem]">{currentBuildingMeta.summary}</p>

            <details className="p-4 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border space-y-2">
              <summary className="text-[13px] font-semibold text-[rgb(var(--c-ededed))] cursor-pointer list-none">
                <span className="inline-flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[rgb(var(--c-f7931a))]" aria-hidden="true" />
                  How bedrooms get their letters
                </span>
                <span className="block text-[11px] text-[rgb(var(--c-85858b))] font-normal mt-0.5 pl-[22px]">From the Zoom Docs roster: Sand 114 · Surf 115 · Sail 66</span>
              </summary>
              <p className="text-[13px] leading-[21px] text-[rgb(var(--c-ededed))]">
                <strong>Sand</strong> (114 apartments, 337 beds): a 1-bedroom uses{' '}
                <code className="font-mono text-[rgb(var(--c-f7931a))]">-1</code>. A 2-bedroom uses{' '}
                <code className="font-mono text-[rgb(var(--c-f7931a))]">A-1, B-1</code>. A 4-bedroom uses{' '}
                <code className="font-mono text-[rgb(var(--c-f7931a))]">C-1, D-1, E-1, F-1</code>.{' '}
                <strong>Surf</strong> (115 suites, 410 beds) <strong>and Sail</strong> (66 suites, 240 beds): a single uses{' '}
                <code className="font-mono text-[rgb(var(--c-f7931a))]">-1</code>, a double uses{' '}
                <code className="font-mono text-[rgb(var(--c-f7931a))]">-1, -2</code>, and a 2-bedroom double suite has two Twin XL
                beds in <code className="font-mono text-[rgb(var(--c-f7931a))]">Room A (A-1/A-2)</code> and two in{' '}
                <code className="font-mono text-[rgb(var(--c-f7931a))]">Room B (B-1/B-2)</code>.
              </p>
            </details>
          </div>

          <details className="lg:col-span-5 self-start bg-[rgb(var(--c-19191b))] rounded-[12px] border hairline-border p-5">
            <summary className="text-[13px] font-semibold text-[rgb(var(--c-ededed))] pb-2.5 mb-1 border-b hairline-border cursor-pointer list-none">Building facts</summary>
            <dl className="divide-y divide-[rgb(var(--c-ededed)/0.07)] text-[13px]">
              <div className="py-2 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[rgb(var(--c-85858b))]">Room numbers</dt>
                <dd className="col-span-8 text-[rgb(var(--c-ededed))] font-mono text-[12px]">
                  {currentBuildingMeta.roomNumberingFormat}
                </dd>
              </div>
              <div className="py-2 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[rgb(var(--c-85858b))]">Bedroom letters</dt>
                <dd className="col-span-8 text-[rgb(var(--c-f7931a))] font-mono text-[12px]">
                  {currentBuildingMeta.bedroomLettersRule}
                </dd>
              </div>
              <div className="py-2 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[rgb(var(--c-85858b))]">Beds</dt>
                <dd className="col-span-8 text-[rgb(var(--c-ededed))]">{currentBuildingMeta.bedType}</dd>
              </div>
              <div className="py-2 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[rgb(var(--c-85858b))]">Kitchen and living room</dt>
                <dd className="col-span-8 text-[rgb(var(--c-a1a1a6))]">{currentBuildingMeta.kitchenType}</dd>
              </div>
              <div className="py-2 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[rgb(var(--c-85858b))]">How floors stack</dt>
                <dd className="col-span-8 text-[rgb(var(--c-ededed))]">{currentBuildingMeta.floorStackRule}</dd>
              </div>
            </dl>
          </details>
        </section>
        )}


        {/* ===================================================================== */}
        {/* PAD: mind-map panel board (restored from Gemini checkout)           */}
        {/* ===================================================================== */}
        {activeTab === 'spatial' && (
          <React.Suspense fallback={<p id="page-title" tabIndex={-1} style={{ padding: 24 }}>Opening Campus Memory.</p>}>
            <SpatialHome
              rooms={rooms}
              initialRoomId={selectedRoomId}
              oneDriveUrl={ONEDRIVE_FLOOR_PLAN_URL}
              onOpenTab={(tab) => setActiveTab(tab)}
              onSelectRoom={(roomId) => {
                const room = rooms.find((item) => item.id === roomId);
                if (!room) return;
                setActiveBuilding(room.building);
                setSelectedRoomId(room.id);
                setActiveSubRoomCode('ALL');
              }}
            />
          </React.Suspense>
        )}
        {activeTab === 'pad' && homeSurface === 'canvas' && (
          <CanvasApp
            rooms={rooms}
            selectedRoomId={selectedRoom?.id || selectedRoomId}
            onSelectRoom={(roomId) => {
              const room = rooms.find((item) => item.id === roomId);
              if (!room) return;
              setActiveBuilding(room.building);
              setSelectedRoomId(room.id);
              setActiveSubRoomCode('ALL');
            }}
            onUpdateRoom={(room) => updateRoom(room.id, () => room)}
            saveStatus={cloudStatus}
            starRezManifest={stats.manifest}
            starRezFileCount={stats.uniqueFilesNeeded}
            oneDriveUrl={ONEDRIVE_FLOOR_PLAN_URL}
            onExportCsv={exportStarRezCsv}
            onExportJson={exportDatasetJson}
            onImportJson={() => fileInputRef.current?.click()}
            importStatus={importStatus}
            onOpenClassic={(tab) => setActiveTab(tab)}
            onShowPad={() => setHome('pad')}
            onShowDraw={() => setHome('draw')}
          />
        )}
        {activeTab === 'pad' && homeSurface === 'draw' && (
          <React.Suspense fallback={<p style={{ padding: 24 }}>Opening the draw layer.</p>}>
            <DrawHome
              rooms={rooms}
              onShowCanvas={() => setHome('canvas')}
              onShowPad={() => setHome('pad')}
              onSelectRoom={(roomId) => {
                const room = rooms.find((item) => item.id === roomId);
                if (!room) return;
                setActiveBuilding(room.building);
                setSelectedRoomId(room.id);
                setActiveSubRoomCode('ALL');
              }}
            />
          </React.Suspense>
        )}
        {activeTab === 'pad' && homeSurface === 'pad' && selectedRoom && (
          <VillagePad
            rooms={rooms}
            selectedRoom={selectedRoom}
            starRezFileCount={stats.uniqueFilesNeeded}
            oneDriveUrl={ONEDRIVE_FLOOR_PLAN_URL}
            onSelectRoom={(room) => {
              setActiveBuilding(room.building);
              setSelectedRoomId(room.id);
              setActiveSubRoomCode('ALL');
            }}
            onOpenBuilding={(b) => {
              setActiveBuilding(b);
              const firstInB = rooms.find((r) => r.building === b);
              if (firstInB) setSelectedRoomId(firstInB.id);
              setActiveSubRoomCode('ALL');
              setActiveTab('directory_suite');
            }}
            onOpenTab={(t) => setActiveTab(t)}
            onOpenRoom={(room) => {
              setActiveBuilding(room.building);
              setSelectedRoomId(room.id);
              setActiveSubRoomCode('ALL');
              setRoomInspectorOpen(true);
              setActiveTab('directory_suite');
            }}
            importStatus={importStatus}
            onImport={() => fileInputRef.current?.click()}
            onExportCsv={exportStarRezCsv}
            onExportJson={exportDatasetJson}
            onOpenCanvas={() => setHome('canvas')}
            onOpenDraw={() => setHome('draw')}
          />
        )}

        {activeTab === 'workspace' && (
          <RoomWorkspace
            key={selectedRoom.id}
            room={selectedRoom}
            rooms={rooms}
            onRoom={(id) => {
              const room = rooms.find((r) => r.id === id);
              if (room) {
                setSelectedRoomId(id);
                setActiveBuilding(room.building);
                setActiveSubRoomCode('ALL');
              }
            }}
            onMeasurements={() => setActiveTab('field_calculator')}
            onUpdateRoom={(room) => updateRoom(room.id, () => room)}
            roomSaveStatus={cloudStatus}
          />
        )}

        {/* ===================================================================== */}
        {/* BOARDS: per-floor boards, room by room, honest done + not-done      */}
        {/* ===================================================================== */}
        {activeTab === 'boards' && (
          <FloorBoards
            rooms={rooms}
            building={activeBuilding}
            onSelectRoom={(roomId) => {
              setSelectedRoomId(roomId);
              setRoomInspectorOpen(true);
              setActiveTab('directory_suite');
              setActiveSubRoomCode('ALL');
            }}
          />
        )}

        {/* ===================================================================== */}
        {/* TAB 1: INTERACTIVE FLOOR MATRIX & FIELD INSPECTOR SPLIT               */}
        {/* ===================================================================== */}
        {activeTab === 'directory_suite' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5">
              {/* Filter Bar */}
              <div className="p-4 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => setFloorFilter('all')}
                    className={`px-2.5 py-1 rounded-[6px] text-[12px] font-mono transition-colors ${
                      floorFilter === 'all'
                        ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] border hairline-border'
                        : 'text-[rgb(var(--c-85858b))] hover:text-[rgb(var(--c-ededed))]'
                    }`}
                  >
                    All floors
                  </button>
                  {Array.from({ length: currentBuildingMeta.floors }).map((_, idx) => {
                    const fl = idx + 1;
                    return (
                      <button
                        key={fl}
                        onClick={() => setFloorFilter(fl)}
                        className={`px-2.5 py-1 rounded-[6px] text-[12px] font-mono transition-colors ${
                          floorFilter === fl
                            ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-f7931a))] border hairline-border'
                            : 'text-[rgb(var(--c-85858b))] hover:text-[rgb(var(--c-ededed))]'
                        }`}
                      >
                        Floor {fl} {fl === 1 ? '(1100s)' : `(${10 + fl}00s)`}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <form
                    className="relative flex-1 min-w-[180px] max-w-[280px]"
                    onSubmit={(e) => {
                      e.preventDefault();
                      applyRoomLookup(searchQuery);
                    }}
                  >
                    <Search className="w-3.5 h-3.5 text-[rgb(var(--c-85858b))] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      id="room-search"
                      type="search"
                      aria-label="Find a room"
                      placeholder="Sand 1211 · Sail 2204 · room 1101"
                      maxLength={40}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-11 md:h-8 w-full min-w-0 max-w-[280px] pl-8 pr-3 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[16px] md:text-[12px] text-[rgb(var(--c-ededed))] placeholder-[rgb(var(--c-85858b))] focus:outline-none focus:border-[rgb(var(--c-f7931a))]"
                    />
                  </form>
                  {recentLookups.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 w-full" aria-label="Recent lookups">
                      <span className="text-[10px] text-[rgb(var(--c-85858b))]">Recent</span>
                      {recentLookups.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => applyRoomLookup(q)}
                          className="min-h-11 md:min-h-0 px-2 py-1 rounded-[6px] border hairline-border bg-[rgb(var(--c-141415))] text-[11px] text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]"
                        >
                          {q.length > 22 ? `${q.slice(0, 22)}…` : q}
                        </button>
                      ))}
                    </div>
                  )}
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as RoomStatus | 'all')}
                    className="h-8 px-2.5 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))] focus:outline-none"
                  >
                    <option value="all">Every status</option>
                    <option value="unvisited">To do</option>
                    <option value="measured">Measured</option>
                    <option value="cloned_archetype">Copy</option>
                    <option value="occupied_skip">Occupied</option>
                    <option value="rendered_uploaded">3D done</option>
                  </select>
                </div>
              </div>

              {/* Floor-by-Floor Visual Grid */}
              {Array.from({ length: currentBuildingMeta.floors }).map((_, fIdx) => {
                const floorNum = fIdx + 1;
                if (floorFilter !== 'all' && floorFilter !== floorNum) return null;
                const floorRooms = buildingRooms.filter((r) => r.floor === floorNum);
                if (floorRooms.length === 0) return null;

                return (
                  <div key={floorNum} className="p-5 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b hairline-border">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[14px] font-semibold text-[rgb(var(--c-ededed))]">
                          {activeBuilding.toUpperCase()} — FLOOR {floorNum} ({floorRooms[0]?.roomNumber}–
                          {floorRooms[floorRooms.length - 1]?.roomNumber})
                        </span>
                        {floorNum === 1 ? (
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[rgb(var(--c-f7931a)/0.15)] text-[rgb(var(--c-e9b44c))]">
                            Ground floor: check columns and ADA rooms
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[rgb(var(--c-232325))] text-[rgb(var(--c-a1a1a6))]">
                            Stacked over floor 1
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] font-mono text-[rgb(var(--c-85858b))] tabular-nums">
                        {
                          floorRooms.filter(
                            (r) =>
                              r.status === 'measured' ||
                              r.status === 'cloned_archetype' ||
                              r.status === 'rendered_uploaded'
                          ).length
                        }
                        /{floorRooms.length} done
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {floorRooms.map((room) => {
                        const isSelected = room.id === selectedRoom.id;
                        const st = STATUS_META[room.status];
                        const furnManifest = getSuiteFurnitureManifest(room);
                        const bedroomTabs = room.subRooms
                          .filter((s) => ['A', 'B', 'C', 'D', 'E', 'F', '-1'].includes(s.code))
                          .map((s) => s.code);
                        const shortArchetype =
                          room.archetype === 'SAND_4BR_CORNER' || room.archetype === 'SAND_4BR_INLINE'
                            ? '4 bedrooms'
                            : room.archetype === 'SAND_2BR_STD'
                            ? '2 bedrooms'
                            : room.archetype === 'SAND_1BR_STD' || room.archetype === 'SAND_1BR_TIGHT'
                            ? '1 bedroom'
                            : room.archetype === 'SURF_4P_SUITE' || room.archetype === 'SAIL_4P_SUITE'
                            ? '2 shared bedrooms'
                            : room.archetype === 'SURF_2P_SUITE' || room.archetype === 'SAIL_2P_SUITE'
                            ? '1 shared bedroom'
                            : room.archetype === 'SURF_STUDIO' || room.archetype === 'SAIL_STUDIO'
                            ? 'Single'
                            : ARCHETYPE_CATALOG[room.archetype]?.title.split(' ')[0] || 'Unit';
                        return (
                          <button
                            key={room.id}
                            onClick={() => {
                              setSelectedRoomId(room.id);
                              setRoomInspectorOpen(true);
                              setActiveSubRoomCode('ALL');
                            }}
                            aria-pressed={isSelected}
                            aria-label={`Room ${room.roomNumber}, ${st.label}`}
                            className={`p-3 rounded-[10px] border text-left transition-all duration-150 hover:-translate-y-0.5 flex flex-col justify-between gap-2 ${
                              isSelected
                                ? 'bg-[rgb(var(--c-232325))] border-[rgb(var(--c-f7931a))] ring-1 ring-[rgb(var(--c-f7931a)/0.4)]'
                                : `bg-[rgb(var(--c-141415))] hover:bg-[rgb(var(--c-232325)/0.6)] ${st.border}`
                            }`}
                          >
                            <div className="flex items-center justify-between w-full">
                              <span className="font-mono text-[15px] font-semibold text-[rgb(var(--c-ededed))] tabular-nums">
                                {room.roomNumber}
                              </span>
                              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${st.pillBg}`}>
                                {st.shortLabel}
                              </span>
                            </div>

                            <div className="space-y-1">
                              <div className="text-[11px] font-mono text-[rgb(var(--c-f7931a))]">
                                {shortArchetype}{bedroomTabs.length > 1 ? ` · ${bedroomTabs.join(' ')}` : ''}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-[rgb(var(--c-85858b))]">
                                <span className="text-[rgb(var(--c-a1a1a6))]">{furnManifest.totalMovablePieces} pieces</span>
                                {!room.hasCouch && <span className="text-[rgb(var(--c-f7931a))]">No couch</span>}
                                {room.isMirroredHorizontally && <span>Mirrored</span>}
                                {room.isFirstFloorUnique && <span className="text-[rgb(var(--c-e9b44c))]">Floor 1 only</span>}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right 5 Columns: Room inspector — sheet on phones, drawer on desktop; closed state leaves the room grid. */}
            {!roomInspectorOpen && (
              <div className="lg:col-span-5 hidden lg:block">
                <button
                  type="button"
                  onClick={() => setRoomInspectorOpen(true)}
                  className="w-full h-11 px-4 rounded-[8px] bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))]"
                >
                  Open room inspector
                </button>
              </div>
            )}
            {roomInspectorOpen && (
              <div
                className="vv-fade fixed inset-0 z-40 bg-black/50 lg:hidden"
                onClick={() => setRoomInspectorOpen(false)}
                aria-hidden="true"
              />
            )}
            <div
              role="dialog"
              aria-modal={roomInspectorOpen ? true : undefined}
              aria-label="Room inspector"
              className={
                roomInspectorOpen
                  ? 'vv-sheet fixed inset-y-0 right-0 z-50 w-[92vw] max-w-md overflow-y-auto bg-[rgb(var(--c-141415))] p-4 space-y-5 lg:static lg:inset-auto lg:z-auto lg:w-auto lg:max-w-none lg:bg-transparent lg:p-0 lg:col-span-5 lg:sticky lg:top-20 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:pr-1'
                  : 'hidden'
              }
            >
              <div className="flex items-center justify-between gap-2 lg:hidden -mt-1 -mx-1 pb-2 border-b hairline-border">
                <span className="text-[12px] text-[rgb(var(--c-85858b))]">Room inspector</span>
                <button
                  type="button"
                  onClick={() => setRoomInspectorOpen(false)}
                  className="min-h-11 px-3 rounded-[8px] border hairline-border bg-[rgb(var(--c-232325))] text-[12px] text-[rgb(var(--c-ededed))]"
                  aria-label="Close room inspector"
                >
                  Close
                </button>
              </div>
              <div className="p-5 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border space-y-4">
                <div className="flex items-start justify-between gap-3 border-b hairline-border pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[12px] uppercase px-2 py-0.5 rounded bg-[rgb(var(--c-232325))] text-[rgb(var(--c-f7931a))]">
                        {selectedRoom.building}
                      </span>
                      <h2 className="text-[22px] font-medium text-[rgb(var(--c-ededed))] font-mono tabular-nums">
                        Unit {selectedRoom.roomNumber}
                      </h2>
                    </div>
                    <p className="text-[12px] text-[rgb(var(--c-a1a1a6))] mt-0.5">
                      {ARCHETYPE_CATALOG[selectedRoom.archetype]?.plainEnglishRule}
                    </p>
                  </div>

                  <button
                    onClick={() => setActiveTab('field_calculator')}
                    className="px-3 py-1.5 rounded-[8px] bg-[rgb(var(--c-f7931a))] hover:bg-[rgb(var(--c-d67d0a))] text-[rgb(var(--c-141415))] font-medium text-[12px] flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Edit measurements</span>
                  </button>
                </div>

                {/* Clickable Room Letter Tabs (Common, C, D, E, F, Bath) right inside Inspector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono text-[rgb(var(--c-85858b))] block">
                    TAP A ROOM TAB TO ENTER OR VIEW MEASUREMENTS:
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedRoom.subRooms.map((sr) => {
                      const m = computeSubRoomMetrics(sr);
                      const isBedroom = ['A', 'B', 'C', 'D', 'E', 'F', '-1'].includes(sr.code);
                      return (
                        <button
                          key={sr.id}
                          onClick={() => {
                            setActiveSubRoomCode(sr.code);
                            setActiveTab('field_calculator');
                          }}
                          className={`px-2.5 py-1.5 rounded-[8px] border text-left transition-colors ${
                            isBedroom
                              ? 'bg-[rgb(var(--c-232325))] border-[rgb(var(--c-f7931a)/0.4)] hover:border-[rgb(var(--c-f7931a))]'
                              : 'bg-[rgb(var(--c-141415))] hairline-border hover:bg-[rgb(var(--c-232325))]'
                          }`}
                        >
                          <div className="font-mono text-[12px] font-semibold text-[rgb(var(--c-ededed))]">
                            {isBedroom ? `Room ${sr.code}` : sr.code}
                          </div>
                          <div className="font-mono text-[11px] text-[rgb(var(--c-f7931a))] tabular-nums">
                            {sr.lengthFt}'{sr.lengthIn}" × {sr.widthFt}'{sr.widthIn}" ({m.areaSqFt} ft²)
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* One-Tap Field Status Selector */}
                <div className="space-y-1.5">
                  <label className="text-[12px] text-[rgb(var(--c-85858b))] block">Where this room stands</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(Object.keys(STATUS_META) as RoomStatus[]).map((stKey) => {
                      const meta = STATUS_META[stKey];
                      const active = selectedRoom.status === stKey;
                      return (
                        <button
                          key={stKey}
                          onClick={() => updateRoom(selectedRoom.id, (r) => ({ ...r, status: stKey }))}
                          className={`px-2.5 py-2 rounded-[8px] border text-left text-[12px] flex items-center gap-2 transition-colors ${
                            active
                              ? 'bg-[rgb(var(--c-232325))] border-[rgb(var(--c-ededed))] text-[rgb(var(--c-ededed))] font-medium'
                              : 'bg-[rgb(var(--c-141415))] hairline-border text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotColor}`} />
                          <span className="truncate">{meta.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Master Archetype Switcher (Auto-configures C vs C,D vs C,D,E,F) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] text-[rgb(var(--c-85858b))] block mb-1">
                      Apartment / Suite Type (Sets C / C,D / C,D,E,F)
                    </label>
                    <select
                      value={selectedRoom.archetype}
                      onChange={(e) => {
                        const newArch = e.target.value as UnitArchetypeCode;
                        const tpl = ARCHETYPE_CATALOG[newArch];
                        updateRoom(selectedRoom.id, (r) => ({
                          ...r,
                          archetype: newArch,
                          hasCouch: tpl.hasCouchDefault,
                          subRooms: JSON.parse(JSON.stringify(tpl.defaultSubRooms)),
                        }));
                        setActiveSubRoomCode('ALL');
                      }}
                      className="w-full h-9 px-2.5 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))]"
                    >
                      {Object.values(ARCHETYPE_CATALOG).map((a) => (
                        <option key={a.code} value={a.code}>
                          {a.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[12px] text-[rgb(var(--c-85858b))] block mb-1">Bathroom type</label>
                    <select
                      value={selectedRoom.bathType}
                      onChange={(e) =>
                        updateRoom(selectedRoom.id, (r) => ({
                          ...r,
                          bathType: e.target.value as RoomRecord['bathType'],
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))]"
                    >
                      <option value="shower_stall">Walk-in shower</option>
                      <option value="bathtub_combo">Tub with shower</option>
                      <option value="ada_roll_in">ADA roll-in shower (floor 1)</option>
                    </select>
                  </div>
                </div>

                {/* Stack Clone Action Button */}
                <div className="pt-2 border-t hairline-border">
                  <button
                    onClick={() => propagateVerticalStack(selectedRoom)}
                    className="w-full py-2.5 px-4 rounded-[8px] bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] border hairline-border text-[12px] font-medium text-[rgb(var(--c-ededed))] flex items-center justify-center gap-2 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5 text-[rgb(var(--c-f7931a))]" />
                    <span>
                      Clone Layout & Dimensions to Upper Floors in Stack X{selectedRoom.stackSuffix}
                    </span>
                  </button>
                </div>
              </div>

              <OverheadBlueprintPreview
                room={selectedRoom}
                activeSubRoomCode={activeSubRoomCode === 'ALL' ? undefined : activeSubRoomCode}
                onSelectSubRoomCode={(code) => {
                  setActiveSubRoomCode(code);
                  setActiveTab('field_calculator');
                }}
              />

              <SuiteFurnitureManifestCard room={selectedRoom} compact />

              <FurnitureFitCard room={selectedRoom} compact />

              <OneDriveFlashUploadCard room={selectedRoom} />
            </div>
          </section>
        )}

        {/* ===================================================================== */}
        {/* TAB 2: FIELD SPEC SHEET & ROOM TABS (COMMON, C, D, E, F, BATHS)       */}
        {/* ===================================================================== */}
        {activeTab === 'field_calculator' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-6">
              <div className="p-6 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b hairline-border pb-4">
                  <div>
                    <span className="text-[12px] font-mono text-[rgb(var(--c-f7931a))]">
                      EACH SPACE SAVES AS YOU TYPE
                    </span>
                    <h2 className="text-[24px] font-medium text-[rgb(var(--c-ededed))] mt-0.5">
                      {selectedRoom.building.toUpperCase()} {selectedRoom.roomNumber}: measurements
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2 min-w-0">
                      <label htmlFor="active-unit" className="text-[12px] text-[rgb(var(--c-85858b))]">Switch room</label>
                      <select
              id="active-unit"
              value={selectedRoom.id}
              onChange={(e) => {
                setSelectedRoomId(e.target.value);
                setActiveSubRoomCode('ALL');
              }}
              className="min-h-11 md:h-8 w-full sm:w-auto max-w-full min-w-0 truncate px-2.5 rounded-[8px] bg-[rgb(var(--c-141415))] border border-[rgb(var(--c-f7931a)/0.5)] font-mono text-[16px] md:text-[13px] font-semibold text-[rgb(var(--c-f7931a))]"
            >
              {rooms
                .filter((r) => r.building === activeBuilding)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.building.toUpperCase()} {r.roomNumber} — {ARCHETYPE_CATALOG[r.archetype]?.title}
                  </option>
                ))}
            </select>
                    </div>
                  </div>

                  {/* Quick Preset Buttons for 1BR (C), 2BR (C, D), or 4BR (C, D, E, F) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-mono text-[rgb(var(--c-85858b))] mr-1">Bedrooms:</span>
                    <button
                      onClick={() => {
                        const tpl = ARCHETYPE_CATALOG.SAND_1BR_STD;
                        updateRoom(selectedRoom.id, (r) => ({
                          ...r,
                          archetype: 'SAND_1BR_STD',
                          subRooms: JSON.parse(JSON.stringify(tpl.defaultSubRooms)),
                        }));
                        setActiveSubRoomCode('ALL');
                      }}
                      className="px-2.5 py-1 rounded bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] text-[11px] font-mono text-[rgb(var(--c-ededed))]"
                    >
                      1BR (C)
                    </button>
                    <button
                      onClick={() => {
                        const tpl = ARCHETYPE_CATALOG.SAND_2BR_STD;
                        updateRoom(selectedRoom.id, (r) => ({
                          ...r,
                          archetype: 'SAND_2BR_STD',
                          subRooms: JSON.parse(JSON.stringify(tpl.defaultSubRooms)),
                        }));
                        setActiveSubRoomCode('ALL');
                      }}
                      className="px-2.5 py-1 rounded bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] text-[11px] font-mono text-[rgb(var(--c-ededed))]"
                    >
                      2BR (C, D)
                    </button>
                    <button
                      onClick={() => {
                        const tpl = ARCHETYPE_CATALOG.SAND_4BR_CORNER;
                        updateRoom(selectedRoom.id, (r) => ({
                          ...r,
                          archetype: 'SAND_4BR_CORNER',
                          subRooms: JSON.parse(JSON.stringify(tpl.defaultSubRooms)),
                        }));
                        setActiveSubRoomCode('ALL');
                      }}
                      className="px-2.5 py-1 rounded bg-[rgb(var(--c-f7931a)/0.2)] border border-[rgb(var(--c-f7931a)/0.5)] text-[11px] font-mono text-[rgb(var(--c-e9b44c))]"
                    >
                      4BR (C, D, E, F)
                    </button>
                  </div>
                </div>

                {/* Inner Room Tab Bar: Jump between All, Common, Room C, Room D, Room E, Room F, Baths */}
                <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-[10px] bg-[rgb(var(--c-141415))] border hairline-border">
                  <button
                    onClick={() => setActiveSubRoomCode('ALL')}
                    className={`px-3 py-1.5 rounded-[7px] text-[12px] font-mono transition-colors ${
                      activeSubRoomCode === 'ALL'
                        ? 'bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))] font-semibold border hairline-border'
                        : 'text-[rgb(var(--c-85858b))] hover:text-[rgb(var(--c-ededed))]'
                    }`}
                  >
                    Show All ({selectedRoom.subRooms.length})
                  </button>
                  {selectedRoom.subRooms.map((sr) => {
                    const isBed = ['A', 'B', 'C', 'D', 'E', 'F', '-1'].includes(sr.code);
                    const active = activeSubRoomCode === sr.code;
                    return (
                      <button
                        key={sr.id}
                        onClick={() => setActiveSubRoomCode(sr.code)}
                        className={`px-3 py-1.5 rounded-[7px] text-[12px] font-mono transition-colors ${
                          active
                            ? 'bg-[rgb(var(--c-f7931a))] text-[rgb(var(--c-141415))] font-semibold'
                            : isBed
                            ? 'bg-[rgb(var(--c-19191b))] text-[rgb(var(--c-e9b44c))] border border-[rgb(var(--c-f7931a)/0.3)] hover:bg-[rgb(var(--c-232325))]'
                            : 'bg-[rgb(var(--c-19191b))] text-[rgb(var(--c-a1a1a6))] hover:text-[rgb(var(--c-ededed))]'
                        }`}
                      >
                        {isBed ? `Room ${sr.code}` : sr.code}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => addSubRoomTab()}
                    className="ml-auto px-2.5 py-1.5 rounded-[7px] bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] text-[12px] font-mono text-[rgb(var(--c-ededed))] flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-[rgb(var(--c-f7931a))]" />
                    <span>Add Tab</span>
                  </button>
                </div>

                {/* Global Unit Specs: Ceiling Height, Wall Thickness, Polycam Longest Wall */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-[10px] bg-[rgb(var(--c-141415))] border hairline-border">
                  <div>
                    <label htmlFor="ceiling-ft" className="text-[12px] text-[rgb(var(--c-85858b))] block mb-1">Ceiling height, 7–12 ft</label>
                    <div className="flex items-center gap-2">
                      <input
                        id="ceiling-ft"
                        type="number"
                        min={7}
                        max={12}
                        aria-invalid={Boolean(outOfRange(selectedRoom.ceilingHeightFt, 7, 12, 'Ceiling feet'))}
                        value={selectedRoom.ceilingHeightFt}
                        onChange={(e) =>
                          updateRoom(selectedRoom.id, (r) => ({ ...r, ceilingHeightFt: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-[6px] bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[13px] text-[rgb(var(--c-ededed))]"
                      />
                      <span className="text-[12px] font-mono text-[rgb(var(--c-85858b))]">ft</span>
                      <input
                        id="ceiling-in"
                        aria-label="Ceiling inches"
                        type="number"
                        min={0}
                        max={11}
                        aria-invalid={Boolean(outOfRange(selectedRoom.ceilingHeightIn, 0, 11, 'Ceiling inches'))}
                        value={selectedRoom.ceilingHeightIn}
                        onChange={(e) =>
                          updateRoom(selectedRoom.id, (r) => ({ ...r, ceilingHeightIn: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-[6px] bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[13px] text-[rgb(var(--c-ededed))]"
                      />
                      <span className="text-[12px] font-mono text-[rgb(var(--c-85858b))]">in</span>
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-[rgb(var(--c-85858b))]">
                      = {feetToMeters(toDecimalFeet(selectedRoom.ceilingHeightFt, selectedRoom.ceilingHeightIn))} m in Blender
                    </div>
                    {(outOfRange(selectedRoom.ceilingHeightFt, 7, 12, 'Ceiling feet') || outOfRange(selectedRoom.ceilingHeightIn, 0, 11, 'Ceiling inches')) && (
                      <p className="mt-1 text-[12px] text-[rgb(var(--c-ff8b8e))]" role="alert">
                        {outOfRange(selectedRoom.ceilingHeightFt, 7, 12, 'Ceiling feet') || outOfRange(selectedRoom.ceilingHeightIn, 0, 11, 'Ceiling inches')}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="wall-in" className="text-[12px] text-[rgb(var(--c-85858b))] block mb-1">Interior wall thickness, 3–12 in</label>
                    <div className="flex items-center gap-2">
                      <input
                        id="wall-in"
                        type="number"
                        min={3}
                        max={12}
                        step="0.5"
                        aria-invalid={Boolean(outOfRange(selectedRoom.wallThicknessIn, 3, 12, 'Wall thickness'))}
                        value={selectedRoom.wallThicknessIn}
                        onChange={(e) =>
                          updateRoom(selectedRoom.id, (r) => ({ ...r, wallThicknessIn: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-[6px] bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[13px] text-[rgb(var(--c-ededed))]"
                      />
                      <span className="text-[12px] font-mono text-[rgb(var(--c-85858b))]">in</span>
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-[rgb(var(--c-85858b))]">
                      = {inchesToMeters(selectedRoom.wallThicknessIn)} m solidify
                    </div>
                    {outOfRange(selectedRoom.wallThicknessIn, 3, 12, 'Wall thickness') && (
                      <p className="mt-1 text-[12px] text-[rgb(var(--c-ff8b8e))]" role="alert">{outOfRange(selectedRoom.wallThicknessIn, 3, 12, 'Wall thickness')}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="polycam-ft" className="text-[12px] text-[rgb(var(--c-f7931a))] block mb-1">Polycam longest wall, 1–80 ft</label>
                    <div className="flex items-center gap-2">
                      <input
                        id="polycam-ft"
                        type="number"
                        min={1}
                        max={80}
                        step="0.1"
                        aria-invalid={Boolean(outOfRange(selectedRoom.polycamLongWallFt, 1, 80, 'Polycam wall'))}
                        value={selectedRoom.polycamLongWallFt}
                        onChange={(e) =>
                          updateRoom(selectedRoom.id, (r) => ({ ...r, polycamLongWallFt: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-[6px] bg-[rgb(var(--c-19191b))] border border-[rgb(var(--c-f7931a)/0.4)] font-mono text-[13px] text-[rgb(var(--c-ededed))]"
                      />
                      <span className="text-[12px] font-mono text-[rgb(var(--c-85858b))]">ft</span>
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-[rgb(var(--c-a1a1a6))]">
                      Compared against tape ({selectedLivingDecimalFt} ft)
                    </div>
                    {outOfRange(selectedRoom.polycamLongWallFt, 1, 80, 'Polycam wall') && (
                      <p className="mt-1 text-[12px] text-[rgb(var(--c-ff8b8e))]" role="alert">{outOfRange(selectedRoom.polycamLongWallFt, 1, 80, 'Polycam wall')}</p>
                    )}
                  </div>
                </div>

                {/* Sub-Room Cards (Filtered by selected Tab or All) */}
                <div className="space-y-4">
                  {activeSubRoomsToShow.map((sub) => {
                    const metrics = computeSubRoomMetrics(sub);
                    const isBedroom = ['C', 'D', 'E', 'F'].includes(sub.code);
                    return (
                      <div
                        key={sub.id}
                        className={`p-4 rounded-[10px] bg-[rgb(var(--c-141415))] border space-y-4 ${
                          isBedroom ? 'border-[rgb(var(--c-f7931a)/0.4)]' : 'hairline-border'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b hairline-border">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="text"
                              aria-label="Space code"
                              maxLength={12}
                              value={sub.code}
                              onChange={(e) => updateSubRoom(sub.id, { code: e.target.value.toUpperCase() })}
                              className="w-16 h-7 px-2 rounded bg-[rgb(var(--c-232325))] font-mono text-[12px] font-semibold text-[rgb(var(--c-f7931a))] text-center focus:outline-none"
                            />
                            <input
                              type="text"
                              aria-label="Space name"
                              maxLength={40}
                              value={sub.label}
                              onChange={(e) => updateSubRoom(sub.id, { label: e.target.value })}
                              className="bg-transparent font-medium text-[15px] text-[rgb(var(--c-ededed))] focus:outline-none border-b border-transparent focus:border-[rgb(var(--c-f7931a))]"
                            />
                          </div>

                          <div className="flex items-center gap-2.5 font-mono text-[12px] tabular-nums">
                            <span className="text-[rgb(var(--c-a1a1a6))]">
                              {metrics.lenFt}' × {metrics.widFt}' ({metrics.lenM}m × {metrics.widM}m)
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[rgb(var(--c-232325))] text-[rgb(var(--c-ededed))]">
                              {metrics.areaSqFt} sq ft
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[rgb(var(--c-232325))] text-[rgb(var(--c-f7931a))]">
                              Ratio {metrics.aspectRatio}:1
                            </span>
                            {selectedRoom.subRooms.length > 1 && (
                              <button
                                onClick={() => removeSubRoom(sub.id)}
                                className="text-[rgb(var(--c-85858b))] hover:text-[rgb(var(--c-e5484d))] p-1"
                                title="Remove tab"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Primary Dimensions: Length (Ft/In) and Width (Ft/In) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <label htmlFor={`len-ft-${sub.id}`} className="text-[11px] text-[rgb(var(--c-85858b))] block mb-1">Length, 1–40 ft</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                id={`len-ft-${sub.id}`}
                                type="number"
                                min={1}
                                max={40}
                                aria-invalid={Boolean(outOfRange(sub.lengthFt, 1, 40, 'Length'))}
                                value={sub.lengthFt}
                                onChange={(e) => updateSubRoom(sub.id, { lengthFt: Number(e.target.value) })}
                                className="w-full h-9 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[14px] text-[rgb(var(--c-ededed))]"
                              />
                              <span className="text-[11px] font-mono text-[rgb(var(--c-85858b))]">ft</span>
                              <input
                                id={`len-in-${sub.id}`}
                                aria-label="Length inches"
                                type="number"
                                min={0}
                                max={11}
                                aria-invalid={Boolean(outOfRange(sub.lengthIn, 0, 11, 'Length inches'))}
                                value={sub.lengthIn}
                                onChange={(e) => updateSubRoom(sub.id, { lengthIn: Number(e.target.value) })}
                                className="w-full h-9 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[14px] text-[rgb(var(--c-ededed))]"
                              />
                              <span className="text-[11px] font-mono text-[rgb(var(--c-85858b))]">in</span>
                            </div>
                            {(outOfRange(sub.lengthFt, 1, 40, 'Length') || outOfRange(sub.lengthIn, 0, 11, 'Length inches')) && (
                              <p className="mt-1 text-[12px] text-[rgb(var(--c-ff8b8e))]" role="alert">
                                {outOfRange(sub.lengthFt, 1, 40, 'Length') || outOfRange(sub.lengthIn, 0, 11, 'Length inches')}
                              </p>
                            )}
                          </div>

                          <div>
                            <label htmlFor={`wid-ft-${sub.id}`} className="text-[11px] text-[rgb(var(--c-85858b))] block mb-1">Width, 1–40 ft</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                id={`wid-ft-${sub.id}`}
                                type="number"
                                min={1}
                                max={40}
                                aria-invalid={Boolean(outOfRange(sub.widthFt, 1, 40, 'Width'))}
                                value={sub.widthFt}
                                onChange={(e) => updateSubRoom(sub.id, { widthFt: Number(e.target.value) })}
                                className="w-full h-9 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[14px] text-[rgb(var(--c-ededed))]"
                              />
                              <span className="text-[11px] font-mono text-[rgb(var(--c-85858b))]">ft</span>
                              <input
                                id={`wid-in-${sub.id}`}
                                aria-label="Width inches"
                                type="number"
                                min={0}
                                max={11}
                                aria-invalid={Boolean(outOfRange(sub.widthIn, 0, 11, 'Width inches'))}
                                value={sub.widthIn}
                                onChange={(e) => updateSubRoom(sub.id, { widthIn: Number(e.target.value) })}
                                className="w-full h-9 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[14px] text-[rgb(var(--c-ededed))]"
                              />
                              <span className="text-[11px] font-mono text-[rgb(var(--c-85858b))]">in</span>
                            </div>
                            {(outOfRange(sub.widthFt, 1, 40, 'Width') || outOfRange(sub.widthIn, 0, 11, 'Width inches')) && (
                              <p className="mt-1 text-[12px] text-[rgb(var(--c-ff8b8e))]" role="alert">
                                {outOfRange(sub.widthFt, 1, 40, 'Width') || outOfRange(sub.widthIn, 0, 11, 'Width inches')}
                              </p>
                            )}
                          </div>

                          <div>
                            <label htmlFor={`closet-${sub.id}`} className="text-[11px] text-[rgb(var(--c-85858b))] block mb-1">Closet wall</label>
                            <select
                              id={`closet-${sub.id}`}
                              value={sub.closetWall || 'right'}
                              onChange={(e) => updateSubRoom(sub.id, { closetWall: e.target.value as ClosetWall })}
                              className="w-full h-9 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))]"
                            >
                              <option value="left">Left Wall Closet</option>
                              <option value="right">Right Wall Closet</option>
                              <option value="back">Back Wall Closet</option>
                              <option value="walk_in">Walk-in Corner Closet</option>
                            </select>
                          </div>

                          <div>
                            <label htmlFor={`window-${sub.id}`} className="text-[11px] text-[rgb(var(--c-85858b))] block mb-1">Window size</label>
                            <select
                              id={`window-${sub.id}`}
                              value={sub.windowVariant || 'single_std'}
                              onChange={(e) =>
                                updateSubRoom(sub.id, { windowVariant: e.target.value as WindowVariant })
                              }
                              className="w-full h-9 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))]"
                            >
                              <option value="single_std">Single Standard Window (~42")</option>
                              <option value="double_wide">Double-Wide Window (~72")</option>
                              <option value="corner_dual">Corner Dual Windows</option>
                            </select>
                          </div>
                        </div>

                        {/* Secondary Row: Window Width/Offset, Door Width/Swing, Structural Pillar, & Sub-Room Notes */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                          <div>
                            <label className="text-[11px] text-[rgb(var(--c-85858b))] block mb-1">
                              Window Width & Corner Offset (In)
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                value={sub.windowWidthIn ?? 42}
                                onChange={(e) => updateSubRoom(sub.id, { windowWidthIn: Number(e.target.value) })}
                                className="w-full h-8 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[12px] text-[rgb(var(--c-ededed))]"
                                placeholder="Width"
                              />
                              <span className="text-[11px] font-mono text-[rgb(var(--c-85858b))]">W"</span>
                              <input
                                type="number"
                                value={sub.windowOffsetFromLeftIn ?? 28}
                                onChange={(e) =>
                                  updateSubRoom(sub.id, { windowOffsetFromLeftIn: Number(e.target.value) })
                                }
                                className="w-full h-8 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[12px] text-[rgb(var(--c-ededed))]"
                                placeholder="Offset"
                              />
                              <span className="text-[11px] font-mono text-[rgb(var(--c-85858b))]">Off"</span>
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] text-[rgb(var(--c-85858b))] block mb-1">Door Width (In) & Swing</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                value={sub.doorWidthIn ?? 32}
                                onChange={(e) => updateSubRoom(sub.id, { doorWidthIn: Number(e.target.value) })}
                                className="w-16 h-8 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[12px] text-[rgb(var(--c-ededed))]"
                              />
                              <select
                                value={sub.doorSwing || 'in_left'}
                                onChange={(e) => updateSubRoom(sub.id, { doorSwing: e.target.value as DoorSwing })}
                                className="w-full h-8 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))]"
                              >
                                <option value="in_left">Swings In — Left</option>
                                <option value="in_right">Swings In — Right</option>
                                <option value="out_left">Swings Out — Left</option>
                                <option value="out_right">Swings Out — Right</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] text-[rgb(var(--c-85858b))] block mb-1">
                              Pillar / Column Bump-Out (Inches)
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                value={sub.pillarBumpOutIn ?? 0}
                                onChange={(e) => updateSubRoom(sub.id, { pillarBumpOutIn: Number(e.target.value) })}
                                className={`w-full h-8 px-2 rounded bg-[rgb(var(--c-19191b))] border font-mono text-[12px] ${
                                  metrics.hasSignificantPillar
                                    ? 'border-[rgb(var(--c-f7931a))] text-[rgb(var(--c-e9b44c))]'
                                    : 'hairline-border text-[rgb(var(--c-ededed))]'
                                }`}
                              />
                              <span className="text-[11px] font-mono text-[rgb(var(--c-85858b))]">in</span>
                            </div>
                            {metrics.hasSignificantPillar && (
                              <div className="text-[10px] text-[rgb(var(--c-f7931a))] mt-0.5 font-mono">
                                ≥ 6" Rule: Model pillar in 3D!
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Specific Note for This Sub-Room (e.g. Room C specifics) */}
                        <div>
                          <label htmlFor={`notes-${sub.id}`} className="text-[11px] text-[rgb(var(--c-85858b))] block mb-1">Notes for {sub.label}, up to 240 characters</label>
                          <input
                            id={`notes-${sub.id}`}
                            type="text"
                            maxLength={240}
                            value={sub.roomNotes || ''}
                            onChange={(e) => updateSubRoom(sub.id, { roomNotes: e.target.value })}
                            placeholder="Bed against the left wall, closet depth 24 in"
                            className="w-full h-8 px-2.5 rounded bg-[rgb(var(--c-19191b))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))] placeholder-[rgb(var(--c-85858b))] focus:outline-none focus:border-[rgb(var(--c-f7931a))]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right 5 Columns: Automatic Backend Spatial Calculators & Live Preview */}
            <div className="lg:col-span-5 space-y-6">
              <div className="p-5 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border space-y-5">
                <div className="flex items-center justify-between border-b hairline-border pb-3">
                  <div className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-[rgb(var(--c-f7931a))]" />
                    <h3 className="text-[15px] font-medium text-[rgb(var(--c-ededed))]">
                      Numbers worked out for you
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-[rgb(var(--c-4cc38a))]">Updates as you type</span>
                </div>

                {/* Calculator 1: Polycam LiDAR Drift Calibration */}
                <div className="p-4 rounded-[10px] bg-[rgb(var(--c-141415))] border hairline-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[rgb(var(--c-ededed))]">
                      1. Polycam LiDAR Scale Calibration Factor
                    </span>
                    <span
                      className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                        polycamCal.status === 'exact'
                          ? 'bg-[rgb(var(--c-4cc38a)/0.15)] text-[rgb(var(--c-6ee7b7))]'
                          : polycamCal.status === 'minor_drift'
                          ? 'bg-[rgb(var(--c-f7931a)/0.15)] text-[rgb(var(--c-e9b44c))]'
                          : 'bg-[rgb(var(--c-e5484d)/0.15)] text-[rgb(var(--c-ff8b8e))]'
                      }`}
                    >
                      {polycamCal.scaleMultiplier}× Blender Scale
                    </span>
                  </div>
                  <div className="text-[12px] text-[rgb(var(--c-a1a1a6))]">{polycamCal.plainEnglishAdvice}</div>
                </div>

                {/* Calculator 2: Blender Orthographic Camera & Shadowless Sun Preset */}
                <div className="p-4 rounded-[10px] bg-[rgb(var(--c-141415))] border hairline-border space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[rgb(var(--c-ededed))]">
                      2. Blender Orthographic Camera & Shadowless Lighting Preset
                    </span>
                    <span className="text-[11px] font-mono text-[rgb(var(--c-f7931a))]">Cheri Standard</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[12px] font-mono tabular-nums">
                    <div className="p-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border">
                      <div className="text-[10px] text-[rgb(var(--c-85858b))]">Total Unit Area</div>
                      <div className="text-[rgb(var(--c-ededed))]">
                        {blenderCamera.totalAreaSqFt} ft² ({blenderCamera.totalAreaSqM} m²)
                      </div>
                    </div>
                    <div className="p-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border">
                      <div className="text-[10px] text-[rgb(var(--c-85858b))]">Orthographic Scale</div>
                      <div className="text-[rgb(var(--c-f7931a))] font-semibold">
                        {blenderCamera.orthoScaleMeters} m ({blenderCamera.orthoScaleFeet} ft)
                      </div>
                    </div>
                  </div>
                </div>

                {/* Calculator 3: Homebase Pay & 20h / 40h Cap Calculator */}
                <div className="p-4 rounded-[10px] bg-[rgb(var(--c-141415))] border hairline-border space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[rgb(var(--c-ededed))] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[rgb(var(--c-f7931a))]" />
                      <span>3. Homebase Shift & Hour Cap Calculator</span>
                    </span>
                    <span className="text-[11px] font-mono text-[rgb(var(--c-4cc38a))] tabular-nums">
                      {weekendTotalHours} / 20.0 hrs (Fri+Sat)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <label htmlFor="fri-hours" className="text-[rgb(var(--c-85858b))] block mb-1">Friday meeting, 0–12 h</label>
                      <input
                        id="fri-hours"
                        type="number"
                        min={0}
                        max={12}
                        step="0.25"
                        aria-invalid={Boolean(outOfRange(hoursState.friMeetingHours, 0, 12, 'Friday'))}
                        value={hoursState.friMeetingHours}
                        onChange={(e) => updateHours({ friMeetingHours: Number(e.target.value) })}
                        className="w-full h-8 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[rgb(var(--c-ededed))]"
                      />
                    </div>
                    <div>
                      <label htmlFor="sat-zoom" className="text-[rgb(var(--c-85858b))] block mb-1">Saturday Zoom, 0–12 h</label>
                      <input
                        id="sat-zoom"
                        type="number"
                        min={0}
                        max={12}
                        step="0.1"
                        aria-invalid={Boolean(outOfRange(hoursState.satMeetingHours, 0, 12, 'Saturday Zoom'))}
                        value={hoursState.satMeetingHours}
                        onChange={(e) => updateHours({ satMeetingHours: Number(e.target.value) })}
                        className="w-full h-8 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[rgb(var(--c-ededed))]"
                      />
                    </div>
                    <div>
                      <label htmlFor="sat-walk" className="text-[rgb(var(--c-85858b))] block mb-1">Saturday walk, 0–16 h</label>
                      <input
                        id="sat-walk"
                        type="number"
                        min={0}
                        max={16}
                        step="0.5"
                        aria-invalid={Boolean(outOfRange(hoursState.satFieldHours, 0, 16, 'Saturday walk'))}
                        value={hoursState.satFieldHours}
                        onChange={(e) => updateHours({ satFieldHours: Number(e.target.value) })}
                        className="w-full h-8 px-2 rounded bg-[rgb(var(--c-19191b))] border hairline-border font-mono text-[rgb(var(--c-ededed))]"
                      />
                    </div>
                  </div>
                  {(outOfRange(hoursState.friMeetingHours, 0, 12, 'Friday') || outOfRange(hoursState.satMeetingHours, 0, 12, 'Saturday Zoom') || outOfRange(hoursState.satFieldHours, 0, 16, 'Saturday walk')) && (
                    <p className="text-[12px] text-[rgb(var(--c-ff8b8e))]" role="alert">
                      {outOfRange(hoursState.friMeetingHours, 0, 12, 'Friday') || outOfRange(hoursState.satMeetingHours, 0, 12, 'Saturday Zoom') || outOfRange(hoursState.satFieldHours, 0, 16, 'Saturday walk')}
                    </p>
                  )}
                </div>
              </div>

              <OverheadBlueprintPreview
                room={selectedRoom}
                activeSubRoomCode={activeSubRoomCode === 'ALL' ? undefined : activeSubRoomCode}
                onSelectSubRoomCode={(code) => setActiveSubRoomCode(code)}
              />

              <SuiteFurnitureManifestCard room={selectedRoom} />

              <OneDriveFlashUploadCard room={selectedRoom} />
            </div>
          </section>
        )}

        {/* ===================================================================== */}
        {/* TAB 3: STARREZ AUTO-DEDUPLICATOR & BATCH FILE NAMING MANIFEST         */}
        {/* ===================================================================== */}
        {activeTab === 'starrez_deduplicator' && (
          <section className="space-y-6">
            <div className="p-6 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[12px] font-mono text-[rgb(var(--c-f7931a))]">
                  STARREZ UPLOAD LIST
                </div>
                <h2 className="text-[24px] font-medium text-[rgb(var(--c-ededed))]">
                  {stats.uniqueFilesNeeded} floor plan files cover all {stats.totalUnits} rooms ({stats.totalBeds} beds)
                </h2>
              </div>
              <button
                onClick={exportStarRezCsv}
                className="h-9 px-4 rounded-[8px] bg-[rgb(var(--c-ededed))] hover:bg-white text-[rgb(var(--c-141415))] text-[13px] font-medium flex items-center gap-2"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Download the StarRez file list (.csv)</span>
              </button>
            </div>

            <div className="rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b hairline-border bg-[rgb(var(--c-141415))] text-[12px] font-mono text-[rgb(var(--c-85858b))]">
                      <th className="py-3 px-4">Building</th>
                      <th className="py-3 px-4">StarRez file name</th>
                      <th className="py-3 px-4">Rooms it covers</th>
                      <th className="py-3 px-4">Room type</th>
                      <th className="py-3 px-4">Orientation</th>
                      <th className="py-3 px-4">Ready?</th>
                      <th className="py-3 px-4">Why</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgb(var(--c-ededed)/0.06)] text-[13px]">
                    {stats.manifest
                      .filter((m) => m.building.toLowerCase() === activeBuilding)
                      .map((entry) => (
                        <tr key={entry.stackKey} className="hover:bg-[rgb(var(--c-232325)/0.5)] transition-colors">
                          <td className="py-3 px-4 font-mono text-[12px] text-[rgb(var(--c-a1a1a6))]">{entry.building}</td>
                          <td className="py-3 px-4">
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(entry.filename);
                                setCopiedFilename(entry.stackKey);
                                setTimeout(() => setCopiedFilename(null), 1500);
                              }}
                              className="font-mono text-[13px] font-medium px-2.5 py-1 rounded bg-[rgb(var(--c-232325))] hover:bg-[rgb(var(--c-2e2e32))] text-[rgb(var(--c-f7931a))] border hairline-border flex items-center gap-2"
                            >
                              <span>{entry.filename}</span>
                              <Copy className="w-3 h-3 text-[rgb(var(--c-85858b))]" />
                              {copiedFilename === entry.stackKey && (
                                <span className="text-[10px] text-[rgb(var(--c-4cc38a))]">Copied</span>
                              )}
                            </button>
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] text-[rgb(var(--c-ededed))] tabular-nums">
                            {entry.coversRooms.join(', ')}
                          </td>
                          <td className="py-3 px-4 text-[12px] text-[rgb(var(--c-a1a1a6))]">
                            {ARCHETYPE_CATALOG[entry.archetype as UnitArchetypeCode]?.title || entry.archetype}
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px]">
                            {entry.isMirrored ? (
                              <span className="text-[rgb(var(--c-cfc9be))]">Mirrored</span>
                            ) : (
                              <span className="text-[rgb(var(--c-85858b))]">Standard</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] tabular-nums">
                            <span
                              className={
                                entry.readyCount === entry.totalCount ? 'text-[rgb(var(--c-4cc38a))]' : 'text-[rgb(var(--c-a1a1a6))]'
                              }
                            >
                              {entry.readyCount}/{entry.totalCount} units
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[12px] text-[rgb(var(--c-85858b))] max-w-[22rem]">
                            {entry.ruleExplanation}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ===================================================================== */}
        {/* TAB 4: MASTER FURNITURE CATALOG & 16-YEAR-OLD FORMULA CHEAT SHEET     */}
        {/* ===================================================================== */}
        {activeTab === 'furniture_formulas' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-5">
              <FurnitureFitCard room={selectedRoom} />
              <div className="p-6 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border space-y-4">
                <div>
                  <span className="text-[12px] font-mono text-[rgb(var(--c-f7931a))]">
                    MEASURED ONCE IN 1101, USED IN EVERY ROOM
                  </span>
                  <h2 className="text-[22px] font-medium text-[rgb(var(--c-ededed))] mt-0.5">
                    Furniture and finishes
                  </h2>
                </div>

                <div className="divide-y divide-[rgb(var(--c-ededed)/0.07)]">
                  {MASTER_FURNITURE_CATALOG.map((item) => (
                    <div key={item.id} className="py-3.5 flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1 max-w-[26rem]">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-sm border hairline-border shrink-0"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          <span className="text-[14px] font-medium text-[rgb(var(--c-ededed))]">{item.name}</span>
                        </div>
                        <div className="text-[12px] text-[rgb(var(--c-a1a1a6))]">Material: {item.finishMaterial}</div>
                        <div className="text-[12px] text-[rgb(var(--c-f7931a))]">{item.notes}</div>
                      </div>

                      <div className="text-right font-mono text-[12px] tabular-nums space-y-1">
                        <div className="text-[rgb(var(--c-ededed))] font-medium">
                          {item.widthIn}" W × {item.depthIn}" D × {item.heightIn}" H
                        </div>
                        <div className="text-[rgb(var(--c-85858b))]">
                          Blender: {inchesToMeters(item.widthIn)}m × {inchesToMeters(item.depthIn)}m ×{' '}
                          {inchesToMeters(item.heightIn)}m
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="p-6 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border space-y-4">
                <div>
                  <span className="text-[12px] font-mono text-[rgb(var(--c-f7931a))]">
                    THE MATH, IN PLAIN WORDS
                  </span>
                  <h3 className="text-[20px] font-medium text-[rgb(var(--c-ededed))] mt-0.5">
                    How each number is worked out
                  </h3>
                </div>
                <div className="space-y-3 text-[12px] text-[rgb(var(--c-a1a1a6))]">
                  <div className="p-3.5 rounded bg-[rgb(var(--c-141415))] border hairline-border">
                    <strong className="text-[rgb(var(--c-ededed))] block">1. Tape Measure Inches → Decimal Feet & Meters</strong>
                    <code>Decimal Feet = Feet + (Inches ÷ 12)</code> • <code>Meters = Decimal Feet × 0.3048</code>
                  </div>
                  <div className="p-3.5 rounded bg-[rgb(var(--c-141415))] border hairline-border">
                    <strong className="text-[rgb(var(--c-ededed))] block">2. Sand Room Tabs Rule (C, D, E, F)</strong>
                    1-Bedroom = <code>Room C</code> • 2-Bedroom = <code>Rooms C, D</code> • 4-Bedroom ={' '}
                    <code>Rooms C, D, E, F</code>
                  </div>
                  <div className="p-3.5 rounded bg-[rgb(var(--c-141415))] border hairline-border">
                    <strong className="text-[rgb(var(--c-ededed))] block">3. The 6-Inch Pillar Rule</strong>
                    Ignore 1–2" drywall differences. Model any pillar bump-out <code>≥ 6"</code>, window size changes
                    (single vs double), missing couches in tight 1BRs, and closet wall flips.
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
export default App;
