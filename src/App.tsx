import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderSync,
  Grid,
  HelpCircle,
  Info,
  Layers,
  Plus,
  RefreshCw,
  Ruler,
  Search,
  Sliders,
  Trash2,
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
  inchesToMeters,
  toDecimalFeet,
} from './utils/spatialCalculators';
import { OverheadBlueprintPreview } from './components/OverheadBlueprintPreview';

const STORAGE_KEY = 'scad_victory_village_rooms_v1';
const HOURS_STORAGE_KEY = 'scad_victory_village_hours_v1';

const STATUS_META: Record<
  RoomStatus,
  { label: string; shortLabel: string; dotColor: string; pillBg: string; border: string }
> = {
  unvisited: {
    label: 'Not Visited Yet',
    shortLabel: 'To Do',
    dotColor: 'bg-[#85858b]',
    pillBg: 'bg-[#232325] text-[#a1a1a6]',
    border: 'border-[#2e2e32]',
  },
  occupied_skip: {
    label: 'Occupied (B-SHARP / Athlete / Staff — Skip)',
    shortLabel: 'Occupied Skip',
    dotColor: 'bg-[#e5484d]',
    pillBg: 'bg-[#e5484d]/15 text-[#ff8b8e]',
    border: 'border-[#e5484d]/40',
  },
  measured: {
    label: 'Measured & Photographed (Field Done)',
    shortLabel: 'Measured',
    dotColor: 'bg-[#f59e0b]',
    pillBg: 'bg-[#f59e0b]/15 text-[#fbbf24]',
    border: 'border-[#f59e0b]/45',
  },
  cloned_archetype: {
    label: 'Linked / Cloned from Vertical Stack',
    shortLabel: 'Stack Clone',
    dotColor: 'bg-[#38bdf8]',
    pillBg: 'bg-[#38bdf8]/15 text-[#7dd3fc]',
    border: 'border-[#38bdf8]/40',
  },
  rendered_uploaded: {
    label: '3D Rendered & Uploaded to OneDrive',
    shortLabel: 'Rendered',
    dotColor: 'bg-[#4cc38a]',
    pillBg: 'bg-[#4cc38a]/15 text-[#6ee7b7]',
    border: 'border-[#4cc38a]/45',
  },
};

export function App() {
  const [rooms, setRooms] = useState<RoomRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return generateInitialRooms();
  });

  const [activeBuilding, setActiveBuilding] = useState<BuildingId>('sand');
  const [activeTab, setActiveTab] = useState<
    'directory_suite' | 'field_calculator' | 'starrez_deduplicator' | 'furniture_formulas'
  >('directory_suite');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('sand-101');
  const [floorFilter, setFloorFilter] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<RoomStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedFilename, setCopiedFilename] = useState<string | null>(null);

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
      satMeetingHours: 0.67, // 10:00 to 10:40 AM (40 mins)
      satFieldHours: 3.5,
      sunToSatWeekHours: 0,
    };
  });

  const saveRooms = (updated: RoomRecord[]) => {
    setRooms(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const updateHours = (patch: Partial<typeof hoursState>) => {
    const next = { ...hoursState, ...patch };
    setHoursState(next);
    try {
      localStorage.setItem(HOURS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.id === selectedRoomId) || rooms[0],
    [rooms, selectedRoomId]
  );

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

  // Update a single room record
  const updateRoom = (roomId: string, updater: (prev: RoomRecord) => RoomRecord) => {
    const next = rooms.map((r) => (r.id === roomId ? { ...updater(r), updatedAt: new Date().toISOString() } : r));
    saveRooms(next);
  };

  // Clone vertical stack (Floors 2..N) from currently selected room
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

  // Update a sub-room inside selectedRoom
  const updateSubRoom = (subId: string, patch: Partial<SubRoomDimension>) => {
    updateRoom(selectedRoom.id, (prev) => ({
      ...prev,
      subRooms: prev.subRooms.map((sr) => (sr.id === subId ? { ...sr, ...patch } : sr)),
    }));
  };

  const addSubRoom = () => {
    const newIndex = selectedRoom.subRooms.length + 1;
    updateRoom(selectedRoom.id, (prev) => ({
      ...prev,
      subRooms: [
        ...prev.subRooms,
        {
          id: `custom-${Date.now()}`,
          label: `Room Space ${newIndex}`,
          lengthFt: 11,
          lengthIn: 0,
          widthFt: 10,
          widthIn: 0,
          closetWall: 'right',
          windowVariant: 'single_std',
          windowWidthIn: 42,
          doorWidthIn: 32,
          doorSwing: 'in_left',
          pillarBumpOutIn: 0,
        },
      ],
    }));
  };

  const removeSubRoom = (subId: string) => {
    if (selectedRoom.subRooms.length <= 1) return;
    updateRoom(selectedRoom.id, (prev) => ({
      ...prev,
      subRooms: prev.subRooms.filter((s) => s.id !== subId),
    }));
  };

  // Summary metrics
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

  // Selected room computed backend formulas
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

  // Export JSON / CSV Backup
  const exportDatasetJson = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), rooms, manifest: stats.manifest }, null, 2)], {
      type: 'application/json',
    });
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
    <div className="min-h-screen bg-[#141415] text-[#ededed] flex flex-col">
      {/* Top Editorial Directory Bar (Inspired by RadianceFields.com Platform Index) */}
      <header className="sticky top-0 z-30 bg-[#0f0f10]/95 backdrop-blur border-b hairline-border px-6 py-3.5">
        <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-[6px] bg-[#232325] border hairline-border flex items-center justify-center font-mono text-[13px] font-semibold text-[#f59e0b]">
              VV
            </div>
            <div className="flex items-center gap-2 text-[14px]">
              <span className="text-[#85858b]">SCADhome Spatial Directory</span>
              <span className="text-[#85858b]">/</span>
              <span className="font-medium text-[#ededed]">Victory Village</span>
              <span className="text-[#85858b]">/</span>
              <span className="font-mono text-[12px] px-2 py-0.5 rounded bg-[#232325] text-[#f59e0b]">
                {activeBuilding.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Primary Navigation Suite Tabs */}
          <nav className="flex items-center gap-1 bg-[#19191b] p-1 rounded-[10px] border hairline-border">
            <button
              onClick={() => setActiveTab('directory_suite')}
              className={`px-3 py-1.5 rounded-[7px] text-[13px] font-medium transition-colors flex items-center gap-2 ${
                activeTab === 'directory_suite'
                  ? 'bg-[#232325] text-[#ededed] surface-inset'
                  : 'text-[#a1a1a6] hover:text-[#ededed]'
              }`}
            >
              <Grid className="w-4 h-4 text-[#a1a1a6]" />
              <span>1. Building Matrix & Directory</span>
            </button>
            <button
              onClick={() => setActiveTab('field_calculator')}
              className={`px-3 py-1.5 rounded-[7px] text-[13px] font-medium transition-colors flex items-center gap-2 ${
                activeTab === 'field_calculator'
                  ? 'bg-[#232325] text-[#ededed] surface-inset'
                  : 'text-[#a1a1a6] hover:text-[#ededed]'
              }`}
            >
              <Calculator className="w-4 h-4 text-[#f59e0b]" />
              <span>2. Field Spec Sheet & Auto-Calculators</span>
            </button>
            <button
              onClick={() => setActiveTab('starrez_deduplicator')}
              className={`px-3 py-1.5 rounded-[7px] text-[13px] font-medium transition-colors flex items-center gap-2 ${
                activeTab === 'starrez_deduplicator'
                  ? 'bg-[#232325] text-[#ededed] surface-inset'
                  : 'text-[#a1a1a6] hover:text-[#ededed]'
              }`}
            >
              <Layers className="w-4 h-4 text-[#a1a1a6]" />
              <span>3. StarRez Deduplicator ({stats.uniqueFilesNeeded} Files)</span>
            </button>
            <button
              onClick={() => setActiveTab('furniture_formulas')}
              className={`px-3 py-1.5 rounded-[7px] text-[13px] font-medium transition-colors flex items-center gap-2 ${
                activeTab === 'furniture_formulas'
                  ? 'bg-[#232325] text-[#ededed] surface-inset'
                  : 'text-[#a1a1a6] hover:text-[#ededed]'
              }`}
            >
              <Ruler className="w-4 h-4 text-[#a1a1a6]" />
              <span>4. Master Furniture & 16-Yr-Old Formula Guide</span>
            </button>
          </nav>

          {/* Export & OneDrive Quick Actions */}
          <div className="flex items-center gap-2">
            <a
              href="https://scad1-my.sharepoint.com/personal/acoust_scad_edu/_layouts/15/onedrive.aspx?id=%2Fpersonal%2Facoust%5Fscad%5Fedu%2FDocuments%2FSCADhome%2FInventory%2FResidence%20Hall%20Floor%20Plans&ga=1"
              target="_blank"
              rel="noreferrer"
              className="h-8 px-3 rounded-[8px] bg-[#232325] hover:bg-[#2e2e32] border hairline-border text-[12px] font-medium text-[#ededed] flex items-center gap-1.5 transition-colors"
            >
              <FolderSync className="w-3.5 h-3.5 text-[#a1a1a6]" />
              <span>SCAD OneDrive</span>
              <ExternalLink className="w-3 h-3 text-[#85858b]" />
            </a>
            <button
              onClick={exportStarRezCsv}
              className="h-8 px-3 rounded-[8px] bg-[#232325] hover:bg-[#2e2e32] border hairline-border text-[12px] font-medium text-[#ededed] flex items-center gap-1.5 transition-colors"
              title="Download CSV manifest of all StarRez filenames"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#a1a1a6]" />
              <span>CSV</span>
            </button>
            <button
              onClick={exportDatasetJson}
              className="h-8 px-3 rounded-[8px] bg-[#ededed] hover:bg-white text-[#141415] text-[12px] font-medium flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Backup JSON</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1560px] w-full mx-auto px-6 py-8 space-y-8">
        {/* RADIANCEFIELDS.COM / PLATFORMS / ADOBE STYLE EDITORIAL HEADER & METADATA TABLE */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8 border-b hairline-border">
          {/* Left 7 Columns: Editorial Serif Title, Building Selector & Architectural Context */}
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {(['sand', 'sail', 'surf'] as BuildingId[]).map((bId) => {
                const b = BUILDINGS[bId];
                const isSelected = activeBuilding === bId;
                const bCount = rooms.filter((r) => r.building === bId).length;
                const bDone = rooms.filter(
                  (r) =>
                    r.building === bId &&
                    (r.status === 'measured' || r.status === 'cloned_archetype' || r.status === 'rendered_uploaded')
                ).length;
                return (
                  <button
                    key={bId}
                    onClick={() => {
                      setActiveBuilding(bId);
                      const firstInB = rooms.find((r) => r.building === bId);
                      if (firstInB) setSelectedRoomId(firstInB.id);
                    }}
                    className={`px-3.5 py-2 rounded-[8px] border text-left transition-colors flex items-center gap-3 ${
                      isSelected
                        ? 'bg-[#232325] border-[#ededed]/25 text-[#ededed] surface-inset'
                        : 'bg-[#19191b] hairline-border text-[#a1a1a6] hover:text-[#ededed]'
                    }`}
                  >
                    <div>
                      <div className="text-[13px] font-medium flex items-center gap-2">
                        <span>{b.name}</span>
                        <span className="font-mono text-[11px] px-1.5 py-0.2 rounded bg-[#141415] text-[#f59e0b] tabular-nums">
                          {bDone}/{bCount}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#85858b] font-mono">{b.address.split(',')[0]}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <h1 className="font-serif text-[36px] sm:text-[44px] leading-[1.08] tracking-[-0.02em] text-[#ededed]">
                  {currentBuildingMeta.name}
                </h1>
                <a
                  href={currentBuildingMeta.scadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[13px] font-mono text-[#a1a1a6] hover:text-[#ededed] border hairline-border px-2.5 py-1 rounded-[6px] bg-[#19191b] flex items-center gap-1"
                >
                  <span>scad.edu</span>
                  <span>↗</span>
                </a>
              </div>
              <p className="text-[16px] leading-[26px] text-[#a1a1a6] max-w-[46rem]">
                {currentBuildingMeta.summary}
              </p>
            </div>

            {/* Plain-English 16-Year-Old Quick Start Banner */}
            <div className="p-4 rounded-[12px] bg-[#19191b] border hairline-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-mono text-[#f59e0b] flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  <span>PLAIN-ENGLISH WORKFLOW (HOW YOU TURN 600 BEDS INTO ~35 FILES)</span>
                </span>
                <span className="text-[12px] font-mono text-[#85858b] tabular-nums">
                  {stats.deduplicationSavingsPct}% Less Modeling Work
                </span>
              </div>
              <p className="text-[13px] leading-[20px] text-[#ededed]">
                You do <span className="underline decoration-[#f59e0b]">not</span> need to build 600 separate 3D rooms.
                In Victory Village, <span className="text-[#f59e0b] font-medium">Floor 1 is unique</span> (save as{' '}
                <code className="font-mono text-[12px] bg-[#232325] px-1.5 py-0.5 rounded">102.png</code>), while{' '}
                <span className="text-[#f59e0b] font-medium">Floors 2, 3, and 4 stack on top of each other</span> like
                Lego bricks. Measure Floor 1 and Floor 2 once, click{' '}
                <span className="font-medium">"Clone to Upper Stack"</span>, and the app generates your single{' '}
                <code className="font-mono text-[12px] bg-[#232325] px-1.5 py-0.5 rounded">02 (2-4).png</code> or{' '}
                <code className="font-mono text-[12px] bg-[#232325] px-1.5 py-0.5 rounded">X02.png</code> file!
              </p>
            </div>
          </div>

          {/* Right 5 Columns: RadianceFields-style Structured Specification Table */}
          <div className="lg:col-span-5 bg-[#19191b] rounded-[12px] border hairline-border p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between pb-3 mb-3 border-b hairline-border">
              <span className="text-[13px] font-medium text-[#ededed]">Platform & Architectural Specifications</span>
              <span className="text-[12px] font-mono text-[#85858b]">Updated Nov 2026</span>
            </div>

            <dl className="divide-y divide-[#ededed]/[0.07] text-[13px]">
              <div className="py-2.5 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[#85858b]">Address</dt>
                <dd className="col-span-8 text-[#ededed] font-mono text-[12px]">{currentBuildingMeta.address}</dd>
              </div>
              <div className="py-2.5 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[#85858b]">Housing Style</dt>
                <dd className="col-span-8 text-[#ededed]">{currentBuildingMeta.style}</dd>
              </div>
              <div className="py-2.5 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[#85858b]">Bed Spec</dt>
                <dd className="col-span-8 text-[#f59e0b] font-medium">{currentBuildingMeta.bedType}</dd>
              </div>
              <div className="py-2.5 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[#85858b]">Kitchen / Living</dt>
                <dd className="col-span-8 text-[#a1a1a6]">{currentBuildingMeta.kitchenType}</dd>
              </div>
              <div className="py-2.5 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[#85858b]">Vertical Stacking</dt>
                <dd className="col-span-8 text-[#ededed]">{currentBuildingMeta.floorStackRule}</dd>
              </div>
              <div className="py-2.5 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[#85858b]">Render Target</dt>
                <dd className="col-span-8 text-[#a1a1a6] font-mono text-[12px]">
                  Direct Overhead 3D • Orthographic • Shadowless • Move-in Empty
                </dd>
              </div>
              <div className="py-2.5 grid grid-cols-12 gap-2">
                <dt className="col-span-4 text-[#85858b]">Weekend Shift Cap</dt>
                <dd className="col-span-8 flex items-center justify-between font-mono text-[12px] tabular-nums">
                  <span className="text-[#ededed]">
                    Logged: <strong>{weekendTotalHours}h</strong> / 20.0h (Fri+Sat)
                  </span>
                  <span className="text-[#4cc38a]">{weekendRemainingHours}h left today</span>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* COMPACT 4-STAT ROW (Unslop Rule: Numbers only, tabular-nums, clear comparison) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-[12px] bg-[#19191b] border hairline-border">
            <div className="text-[12px] text-[#85858b]">Total Victory Village Units & Beds</div>
            <div className="mt-2 text-[28px] font-medium text-[#ededed] font-mono tabular-nums">
              {stats.totalUnits} suites <span className="text-[16px] text-[#85858b]">/ {stats.totalBeds} beds</span>
            </div>
            <div className="mt-1.5 text-[12px] text-[#a1a1a6]">
              Split across Sand (64), Sail (72), and Surf (90)
            </div>
          </div>

          <div className="p-5 rounded-[12px] bg-[#19191b] border hairline-border">
            <div className="text-[12px] text-[#85858b]">Documented or Stack-Cloned</div>
            <div className="mt-2 text-[28px] font-medium text-[#f59e0b] font-mono tabular-nums">
              {stats.measuredOrCloned} <span className="text-[16px] text-[#85858b]">/ {stats.totalUnits}</span>
            </div>
            <div className="mt-1.5 text-[12px] text-[#a1a1a6]">
              {Math.round((stats.measuredOrCloned / stats.totalUnits) * 100)}% of complex mapped to dimensions
            </div>
          </div>

          <div className="p-5 rounded-[12px] bg-[#19191b] border hairline-border">
            <div className="text-[12px] text-[#85858b]">StarRez Unique Files Needed</div>
            <div className="mt-2 text-[28px] font-medium text-[#4cc38a] font-mono tabular-nums">
              {stats.uniqueFilesNeeded} files
            </div>
            <div className="mt-1.5 text-[12px] text-[#a1a1a6]">
              {stats.deduplicationSavingsPct}% fewer renders via X02 & (2-4) stacking
            </div>
          </div>

          <div className="p-5 rounded-[12px] bg-[#19191b] border hairline-border">
            <div className="text-[12px] text-[#85858b]">Occupied B-SHARP / Athlete Skips</div>
            <div className="mt-2 text-[28px] font-medium text-[#ededed] font-mono tabular-nums">
              {stats.occupiedSkips} flagged
            </div>
            <div className="mt-1.5 text-[12px] text-[#a1a1a6]">
              Measure matching empty room on upper floor instead
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* TAB 1: INTERACTIVE FLOOR MATRIX & FIELD INSPECTOR SPLIT               */}
        {/* ===================================================================== */}
        {activeTab === 'directory_suite' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 Columns: Building Floor Matrix */}
            <div className="lg:col-span-7 space-y-5">
              {/* Filter Bar */}
              <div className="p-4 rounded-[12px] bg-[#19191b] border hairline-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setFloorFilter('all')}
                    className={`px-2.5 py-1 rounded-[6px] text-[12px] font-mono transition-colors ${
                      floorFilter === 'all'
                        ? 'bg-[#232325] text-[#ededed] border hairline-border'
                        : 'text-[#85858b] hover:text-[#ededed]'
                    }`}
                  >
                    All Floors
                  </button>
                  {Array.from({ length: currentBuildingMeta.floors }).map((_, idx) => {
                    const fl = idx + 1;
                    return (
                      <button
                        key={fl}
                        onClick={() => setFloorFilter(fl)}
                        className={`px-2.5 py-1 rounded-[6px] text-[12px] font-mono transition-colors ${
                          floorFilter === fl
                            ? 'bg-[#232325] text-[#f59e0b] border hairline-border'
                            : 'text-[#85858b] hover:text-[#ededed]'
                        }`}
                      >
                        Floor {fl} {fl === 1 ? '(Unique)' : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#85858b] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      placeholder="Search room (e.g. 102)..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="h-8 pl-8 pr-3 rounded-[8px] bg-[#141415] border hairline-border text-[12px] text-[#ededed] placeholder-[#85858b] focus:outline-none focus:border-[#f59e0b]"
                    />
                  </div>
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as RoomStatus | 'all')}
                    className="h-8 px-2.5 rounded-[8px] bg-[#141415] border hairline-border text-[12px] text-[#ededed] focus:outline-none"
                  >
                    <option value="all">All Statuses</option>
                    <option value="unvisited">Not Visited</option>
                    <option value="measured">Measured</option>
                    <option value="cloned_archetype">Stack Cloned</option>
                    <option value="occupied_skip">Occupied (B-SHARP Skip)</option>
                    <option value="rendered_uploaded">Rendered & Uploaded</option>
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
                  <div key={floorNum} className="p-5 rounded-[12px] bg-[#19191b] border hairline-border space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b hairline-border">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[14px] font-semibold text-[#ededed]">
                          {activeBuilding.toUpperCase()} — FLOOR {floorNum}
                        </span>
                        {floorNum === 1 ? (
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#f59e0b]/15 text-[#fbbf24]">
                            Ground Floor • Verify Every Room for Unique Pillars/ADA
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#232325] text-[#a1a1a6]">
                            Standard Vertical Stack • Matches Floor 2 Template ({floorNum}01–{floorNum}
                            {floorRooms.length.toString().padStart(2, '0')})
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] font-mono text-[#85858b] tabular-nums">
                        {
                          floorRooms.filter(
                            (r) =>
                              r.status === 'measured' ||
                              r.status === 'cloned_archetype' ||
                              r.status === 'rendered_uploaded'
                          ).length
                        }
                        /{floorRooms.length} documented
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {floorRooms.map((room) => {
                        const isSelected = room.id === selectedRoom.id;
                        const st = STATUS_META[room.status];
                        const arch = ARCHETYPE_CATALOG[room.archetype];
                        return (
                          <button
                            key={room.id}
                            onClick={() => setSelectedRoomId(room.id)}
                            className={`p-3 rounded-[10px] border text-left transition-colors flex flex-col justify-between gap-2 ${
                              isSelected
                                ? 'bg-[#232325] border-[#f59e0b] ring-1 ring-[#f59e0b]/40'
                                : `bg-[#141415] hover:bg-[#232325]/60 ${st.border}`
                            }`}
                          >
                            <div className="flex items-center justify-between w-full">
                              <span className="font-mono text-[15px] font-semibold text-[#ededed] tabular-nums">
                                {room.roomNumber}
                              </span>
                              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${st.pillBg}`}>
                                {st.shortLabel}
                              </span>
                            </div>

                            <div className="space-y-1">
                              <div className="text-[11px] text-[#a1a1a6] truncate">{arch?.title.replace(/^Sand |^Sail |^Surf /, '')}</div>
                              <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#85858b]">
                                {!room.hasCouch && <span className="text-[#f59e0b]">No Couch</span>}
                                {room.isMirroredHorizontally && <span>• Flip-X</span>}
                                {room.isFirstFloorUnique && <span className="text-[#fbbf24]">• Unique</span>}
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

            {/* Right 5 Columns: Quick Field Room Inspector + Live Orthographic Blueprint */}
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
              <div className="p-5 rounded-[12px] bg-[#19191b] border hairline-border space-y-5">
                <div className="flex items-start justify-between gap-3 border-b hairline-border pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[12px] uppercase px-2 py-0.5 rounded bg-[#232325] text-[#f59e0b]">
                        {selectedRoom.building}
                      </span>
                      <h2 className="text-[22px] font-medium text-[#ededed] font-mono tabular-nums">
                        Unit {selectedRoom.roomNumber}
                      </h2>
                      <span className="text-[12px] font-mono text-[#85858b]">
                        (Stack X{selectedRoom.stackSuffix})
                      </span>
                    </div>
                    <p className="text-[12px] text-[#a1a1a6] mt-1">
                      {ARCHETYPE_CATALOG[selectedRoom.archetype]?.plainEnglishRule}
                    </p>
                  </div>

                  <button
                    onClick={() => setActiveTab('field_calculator')}
                    className="px-3 py-1.5 rounded-[8px] bg-[#f59e0b] hover:bg-[#d97706] text-[#141415] font-medium text-[12px] flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Open Full Spec Sheet</span>
                  </button>
                </div>

                {/* One-Tap Field Status Selector */}
                <div className="space-y-2">
                  <label className="text-[12px] text-[#85858b] block">
                    Room Documentation Status (Tap while walking hallway)
                  </label>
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
                              ? 'bg-[#232325] border-[#ededed] text-[#ededed] font-medium'
                              : 'bg-[#141415] hairline-border text-[#a1a1a6] hover:text-[#ededed]'
                          }`}
                        >
                          <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotColor}`} />
                          <span className="truncate">{meta.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Master Archetype & Critical Variations */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] text-[#85858b] block mb-1">Unit Layout Archetype</label>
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
                      }}
                      className="w-full h-9 px-2.5 rounded-[8px] bg-[#141415] border hairline-border text-[12px] text-[#ededed]"
                    >
                      {Object.values(ARCHETYPE_CATALOG).map((a) => (
                        <option key={a.code} value={a.code}>
                          {a.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[12px] text-[#85858b] block mb-1">Bathroom Fixture Variant</label>
                    <select
                      value={selectedRoom.bathType}
                      onChange={(e) =>
                        updateRoom(selectedRoom.id, (r) => ({
                          ...r,
                          bathType: e.target.value as RoomRecord['bathType'],
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-[8px] bg-[#141415] border hairline-border text-[12px] text-[#ededed]"
                    >
                      <option value="shower_stall">Walk-in Shower Stall (Standard New)</option>
                      <option value="bathtub_combo">Bathtub / Shower Combo</option>
                      <option value="ada_roll_in">ADA Roll-In Shower (1st Floor / Accessible)</option>
                    </select>
                  </div>
                </div>

                {/* Quick Toggles for Supervisor Nitpick Checklist */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <label className="flex items-center gap-2.5 p-2.5 rounded-[8px] bg-[#141415] border hairline-border cursor-pointer text-[12px]">
                    <input
                      type="checkbox"
                      checked={selectedRoom.hasCouch}
                      onChange={(e) => updateRoom(selectedRoom.id, (r) => ({ ...r, hasCouch: e.target.checked }))}
                      className="accent-[#f59e0b]"
                    />
                    <span>Has Living Room Couch</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-[8px] bg-[#141415] border hairline-border cursor-pointer text-[12px]">
                    <input
                      type="checkbox"
                      checked={selectedRoom.isMirroredHorizontally}
                      onChange={(e) =>
                        updateRoom(selectedRoom.id, (r) => ({ ...r, isMirroredHorizontally: e.target.checked }))
                      }
                      className="accent-[#f59e0b]"
                    />
                    <span>Mirrored Horizontal (Flip X)</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-[8px] bg-[#141415] border hairline-border cursor-pointer text-[12px]">
                    <input
                      type="checkbox"
                      checked={selectedRoom.isFirstFloorUnique}
                      onChange={(e) =>
                        updateRoom(selectedRoom.id, (r) => ({ ...r, isFirstFloorUnique: e.target.checked }))
                      }
                      className="accent-[#f59e0b]"
                    />
                    <span>Unique 1st Floor Footprint</span>
                  </label>

                  <label className="flex items-center gap-2.5 p-2.5 rounded-[8px] bg-[#141415] border hairline-border cursor-pointer text-[12px]">
                    <input
                      type="checkbox"
                      checked={selectedRoom.polycamScanned}
                      onChange={(e) =>
                        updateRoom(selectedRoom.id, (r) => ({ ...r, polycamScanned: e.target.checked }))
                      }
                      className="accent-[#f59e0b]"
                    />
                    <span>Polycam Room Scan Done</span>
                  </label>
                </div>

                {/* Stack Clone Action Button */}
                <div className="pt-2 border-t hairline-border flex flex-col gap-2">
                  <button
                    onClick={() => propagateVerticalStack(selectedRoom)}
                    className="w-full py-2.5 px-4 rounded-[8px] bg-[#232325] hover:bg-[#2e2e32] border hairline-border text-[12px] font-medium text-[#ededed] flex items-center justify-center gap-2 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#38bdf8]" />
                    <span>
                      Clone Layout & Dimensions to All Upper Floors in Stack X{selectedRoom.stackSuffix} (Floors 2–
                      {currentBuildingMeta.floors})
                    </span>
                  </button>
                </div>
              </div>

              {/* Live SVG Visual Standard Preview */}
              <OverheadBlueprintPreview room={selectedRoom} />
            </div>
          </section>
        )}

        {/* ===================================================================== */}
        {/* TAB 2: FIELD SPEC SHEET & AUTOMATIC BACKEND CALCULATORS               */}
        {/* ===================================================================== */}
        {activeTab === 'field_calculator' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 7 Columns: Entry Points for Every Important Spec */}
            <div className="lg:col-span-7 space-y-6">
              <div className="p-6 rounded-[12px] bg-[#19191b] border hairline-border space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b hairline-border pb-4">
                  <div>
                    <span className="text-[12px] font-mono text-[#f59e0b]">
                      FIELD MEASUREMENT & SPECIFICATION ENTRY SHEET
                    </span>
                    <h2 className="text-[24px] font-medium text-[#ededed] mt-0.5">
                      {selectedRoom.building.toUpperCase()} Room {selectedRoom.roomNumber} — Complete Spec Entry
                    </h2>
                  </div>

                  {/* Quick Room Switcher inside Calculator */}
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] text-[#85858b]">Switch Unit:</span>
                    <select
                      value={selectedRoom.id}
                      onChange={(e) => setSelectedRoomId(e.target.value)}
                      className="h-9 px-3 rounded-[8px] bg-[#141415] border hairline-border text-[13px] font-mono text-[#ededed]"
                    >
                      {rooms
                        .filter((r) => r.building === activeBuilding)
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.building.toUpperCase()} {r.roomNumber} ({STATUS_META[r.status].shortLabel})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* Global Unit Specs: Ceiling Height, Wall Thickness, Polycam Longest Wall */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-[10px] bg-[#141415] border hairline-border">
                  <div>
                    <label className="text-[12px] text-[#85858b] block mb-1">
                      Ceiling Height (Ft / In)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={selectedRoom.ceilingHeightFt}
                        onChange={(e) =>
                          updateRoom(selectedRoom.id, (r) => ({ ...r, ceilingHeightFt: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-[6px] bg-[#19191b] border hairline-border font-mono text-[13px] text-[#ededed]"
                        placeholder="Ft"
                      />
                      <span className="text-[12px] font-mono text-[#85858b]">ft</span>
                      <input
                        type="number"
                        value={selectedRoom.ceilingHeightIn}
                        onChange={(e) =>
                          updateRoom(selectedRoom.id, (r) => ({ ...r, ceilingHeightIn: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-[6px] bg-[#19191b] border hairline-border font-mono text-[13px] text-[#ededed]"
                        placeholder="In"
                      />
                      <span className="text-[12px] font-mono text-[#85858b]">in</span>
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-[#85858b]">
                      = {feetToMeters(toDecimalFeet(selectedRoom.ceilingHeightFt, selectedRoom.ceilingHeightIn))} m in Blender
                    </div>
                  </div>

                  <div>
                    <label className="text-[12px] text-[#85858b] block mb-1">
                      Interior Wall Thickness (In)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.5"
                        value={selectedRoom.wallThicknessIn}
                        onChange={(e) =>
                          updateRoom(selectedRoom.id, (r) => ({ ...r, wallThicknessIn: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-[6px] bg-[#19191b] border hairline-border font-mono text-[13px] text-[#ededed]"
                      />
                      <span className="text-[12px] font-mono text-[#85858b]">in</span>
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-[#85858b]">
                      = {inchesToMeters(selectedRoom.wallThicknessIn)} m solidify thickness
                    </div>
                  </div>

                  <div>
                    <label className="text-[12px] text-[#f59e0b] block mb-1">
                      Polycam Longest Wall Readout (Ft)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        step="0.1"
                        value={selectedRoom.polycamLongWallFt}
                        onChange={(e) =>
                          updateRoom(selectedRoom.id, (r) => ({ ...r, polycamLongWallFt: Number(e.target.value) }))
                        }
                        className="w-full h-9 px-2.5 rounded-[6px] bg-[#19191b] border border-[#f59e0b]/40 font-mono text-[13px] text-[#ededed]"
                      />
                      <span className="text-[12px] font-mono text-[#85858b]">ft</span>
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-[#a1a1a6]">
                      Compared against Tape ({selectedLivingDecimalFt} ft)
                    </div>
                  </div>
                </div>

                {/* Sub-Rooms (Living Room, Bedroom A, Bedroom B, Bathrooms) */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-[15px] font-medium text-[#ededed]">
                        Room-by-Room Perimeter, Windows, Closets & Pillars
                      </h3>
                      <p className="text-[12px] text-[#85858b]">
                        Enter your tape measure Feet & Inches for each zone inside the apartment/suite.
                      </p>
                    </div>
                    <button
                      onClick={addSubRoom}
                      className="h-8 px-3 rounded-[8px] bg-[#232325] hover:bg-[#2e2e32] border hairline-border text-[12px] font-medium text-[#ededed] flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Sub-Room</span>
                    </button>
                  </div>

                  {selectedRoom.subRooms.map((sub, idx) => {
                    const metrics = computeSubRoomMetrics(sub);
                    return (
                      <div
                        key={sub.id}
                        className="p-4 rounded-[10px] bg-[#141415] border hairline-border space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b hairline-border">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded bg-[#232325] font-mono text-[12px] text-[#f59e0b] flex items-center justify-center">
                              0{idx + 1}
                            </span>
                            <input
                              type="text"
                              value={sub.label}
                              onChange={(e) => updateSubRoom(sub.id, { label: e.target.value })}
                              className="bg-transparent font-medium text-[14px] text-[#ededed] focus:outline-none border-b border-transparent focus:border-[#f59e0b]"
                            />
                          </div>

                          <div className="flex items-center gap-3 font-mono text-[12px] tabular-nums">
                            <span className="text-[#a1a1a6]">
                              {metrics.lenFt}' × {metrics.widFt}' ({metrics.lenM}m × {metrics.widM}m)
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#232325] text-[#ededed]">
                              {metrics.areaSqFt} sq ft
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[#232325] text-[#f59e0b]">
                              Ratio {metrics.aspectRatio}:1
                            </span>
                            {selectedRoom.subRooms.length > 1 && (
                              <button
                                onClick={() => removeSubRoom(sub.id)}
                                className="text-[#85858b] hover:text-[#e5484d] p-1"
                                title="Remove space"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Dimensions Row: Length (Ft/In) and Width (Ft/In) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <label className="text-[11px] text-[#85858b] block mb-1">Length (Feet & Inches)</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                value={sub.lengthFt}
                                onChange={(e) => updateSubRoom(sub.id, { lengthFt: Number(e.target.value) })}
                                className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border font-mono text-[13px] text-[#ededed]"
                              />
                              <span className="text-[11px] font-mono text-[#85858b]">ft</span>
                              <input
                                type="number"
                                value={sub.lengthIn}
                                onChange={(e) => updateSubRoom(sub.id, { lengthIn: Number(e.target.value) })}
                                className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border font-mono text-[13px] text-[#ededed]"
                              />
                              <span className="text-[11px] font-mono text-[#85858b]">in</span>
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] text-[#85858b] block mb-1">Width (Feet & Inches)</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                value={sub.widthFt}
                                onChange={(e) => updateSubRoom(sub.id, { widthFt: Number(e.target.value) })}
                                className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border font-mono text-[13px] text-[#ededed]"
                              />
                              <span className="text-[11px] font-mono text-[#85858b]">ft</span>
                              <input
                                type="number"
                                value={sub.widthIn}
                                onChange={(e) => updateSubRoom(sub.id, { widthIn: Number(e.target.value) })}
                                className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border font-mono text-[13px] text-[#ededed]"
                              />
                              <span className="text-[11px] font-mono text-[#85858b]">in</span>
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] text-[#85858b] block mb-1">
                              Closet Wall (Sand Orientation!)
                            </label>
                            <select
                              value={sub.closetWall || 'right'}
                              onChange={(e) => updateSubRoom(sub.id, { closetWall: e.target.value as ClosetWall })}
                              className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border text-[12px] text-[#ededed]"
                            >
                              <option value="left">Left Wall Closet</option>
                              <option value="right">Right Wall Closet</option>
                              <option value="back">Back Wall Closet</option>
                              <option value="walk_in">Walk-in Corner Closet</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[11px] text-[#85858b] block mb-1">
                              Window Size Variant
                            </label>
                            <select
                              value={sub.windowVariant || 'single_std'}
                              onChange={(e) =>
                                updateSubRoom(sub.id, { windowVariant: e.target.value as WindowVariant })
                              }
                              className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border text-[12px] text-[#ededed]"
                            >
                              <option value="single_std">Single Standard Window (~42")</option>
                              <option value="double_wide">Double-Wide Window (~72")</option>
                              <option value="corner_dual">Corner Dual Windows</option>
                            </select>
                          </div>
                        </div>

                        {/* Secondary Row: Window Offset, Door Swing, Structural Pillar Bump-out */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                          <div>
                            <label className="text-[11px] text-[#85858b] block mb-1">
                              Window Width / Corner Offset (In)
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                value={sub.windowWidthIn || 42}
                                onChange={(e) => updateSubRoom(sub.id, { windowWidthIn: Number(e.target.value) })}
                                className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border font-mono text-[12px] text-[#ededed]"
                                placeholder="Width"
                              />
                              <span className="text-[11px] font-mono text-[#85858b]">W</span>
                              <input
                                type="number"
                                value={sub.windowOffsetFromLeftIn || 28}
                                onChange={(e) =>
                                  updateSubRoom(sub.id, { windowOffsetFromLeftIn: Number(e.target.value) })
                                }
                                className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border font-mono text-[12px] text-[#ededed]"
                                placeholder="Offset"
                              />
                              <span className="text-[11px] font-mono text-[#85858b]">Off</span>
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] text-[#85858b] block mb-1">Door Width & Swing</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                value={sub.doorWidthIn || 32}
                                onChange={(e) => updateSubRoom(sub.id, { doorWidthIn: Number(e.target.value) })}
                                className="w-16 h-8 px-2 rounded bg-[#19191b] border hairline-border font-mono text-[12px] text-[#ededed]"
                              />
                              <select
                                value={sub.doorSwing || 'in_left'}
                                onChange={(e) => updateSubRoom(sub.id, { doorSwing: e.target.value as DoorSwing })}
                                className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border text-[12px] text-[#ededed]"
                              >
                                <option value="in_left">Swings In — Left</option>
                                <option value="in_right">Swings In — Right</option>
                                <option value="out_left">Swings Out — Left</option>
                                <option value="out_right">Swings Out — Right</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] text-[#85858b] block mb-1">
                              Pillar / Column Bump-Out (Inches)
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                value={sub.pillarBumpOutIn || 0}
                                onChange={(e) => updateSubRoom(sub.id, { pillarBumpOutIn: Number(e.target.value) })}
                                className={`w-full h-8 px-2 rounded bg-[#19191b] border font-mono text-[12px] ${
                                  metrics.hasSignificantPillar
                                    ? 'border-[#f59e0b] text-[#fbbf24]'
                                    : 'hairline-border text-[#ededed]'
                                }`}
                              />
                              <span className="text-[11px] font-mono text-[#85858b]">in</span>
                            </div>
                            {metrics.hasSignificantPillar && (
                              <div className="text-[10px] text-[#f59e0b] mt-0.5 font-mono">
                                ≥ 6" Rule: Include pillar in 3D model!
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Field Notes & B-SHARP Occupant Log */}
                <div>
                  <label className="text-[12px] text-[#85858b] block mb-1.5">
                    Field Notes / B-SHARP Occupant Status / Unique Finishes
                  </label>
                  <textarea
                    rows={2}
                    value={selectedRoom.occupantNote}
                    onChange={(e) => updateRoom(selectedRoom.id, (r) => ({ ...r, occupantNote: e.target.value }))}
                    placeholder="e.g., B-SHARP staying here over Thanksgiving — skipped, measured 203 above instead..."
                    className="w-full p-3 rounded-[8px] bg-[#141415] border hairline-border text-[13px] text-[#ededed] focus:outline-none focus:border-[#f59e0b]"
                  />
                </div>
              </div>
            </div>

            {/* Right 5 Columns: Automatic Backend Spatial Calculators & Live Preview */}
            <div className="lg:col-span-5 space-y-6">
              {/* Automatic Backend Calculator Card */}
              <div className="p-5 rounded-[12px] bg-[#19191b] border hairline-border space-y-5">
                <div className="flex items-center justify-between border-b hairline-border pb-3">
                  <div className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-[#f59e0b]" />
                    <h3 className="text-[15px] font-medium text-[#ededed]">
                      Automatic Spatial & Blender Backend Calculators
                    </h3>
                  </div>
                  <span className="text-[11px] font-mono text-[#85858b]">Live Computed</span>
                </div>

                {/* Calculator 1: Polycam LiDAR Drift Calibration */}
                <div className="p-4 rounded-[10px] bg-[#141415] border hairline-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[#ededed]">
                      1. Polycam LiDAR Scale Calibration Factor
                    </span>
                    <span
                      className={`text-[11px] font-mono px-2 py-0.5 rounded ${
                        polycamCal.status === 'exact'
                          ? 'bg-[#4cc38a]/15 text-[#6ee7b7]'
                          : polycamCal.status === 'minor_drift'
                          ? 'bg-[#f59e0b]/15 text-[#fbbf24]'
                          : 'bg-[#e5484d]/15 text-[#ff8b8e]'
                      }`}
                    >
                      {polycamCal.scaleMultiplier}× Blender Scale
                    </span>
                  </div>
                  <div className="text-[12px] text-[#a1a1a6]">{polycamCal.plainEnglishAdvice}</div>
                  <div className="pt-1 flex items-center justify-between text-[11px] font-mono text-[#85858b] tabular-nums">
                    <span>Tape Wall: {selectedLivingDecimalFt} ft</span>
                    <span>Polycam Wall: {selectedRoom.polycamLongWallFt} ft</span>
                    <span>Drift: {polycamCal.driftInches}" ({polycamCal.driftPercent}%)</span>
                  </div>
                </div>

                {/* Calculator 2: Blender Orthographic Camera & Shadowless Sun Preset */}
                <div className="p-4 rounded-[10px] bg-[#141415] border hairline-border space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[#ededed]">
                      2. Blender Orthographic Camera & Shadowless Lighting Preset
                    </span>
                    <span className="text-[11px] font-mono text-[#f59e0b]">Cheri Standard</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[12px] font-mono tabular-nums">
                    <div className="p-2 rounded bg-[#19191b] border hairline-border">
                      <div className="text-[10px] text-[#85858b]">Camera Type</div>
                      <div className="text-[#ededed]">Orthographic</div>
                    </div>
                    <div className="p-2 rounded bg-[#19191b] border hairline-border">
                      <div className="text-[10px] text-[#85858b]">Orthographic Scale</div>
                      <div className="text-[#f59e0b] font-semibold">
                        {blenderCamera.orthoScaleMeters} m ({blenderCamera.orthoScaleFeet} ft)
                      </div>
                    </div>
                    <div className="p-2 rounded bg-[#19191b] border hairline-border">
                      <div className="text-[10px] text-[#85858b]">Camera Z-Height</div>
                      <div className="text-[#ededed]">{blenderCamera.cameraHeightM} m (Rot: 0°,0°,0°)</div>
                    </div>
                    <div className="p-2 rounded bg-[#19191b] border hairline-border">
                      <div className="text-[10px] text-[#85858b]">Shadows Checkbox</div>
                      <div className="text-[#4cc38a]">UNCHECKED (No Shadows)</div>
                    </div>
                  </div>
                </div>

                {/* Calculator 3: Homebase Pay & 20h / 40h Cap Calculator */}
                <div className="p-4 rounded-[10px] bg-[#141415] border hairline-border space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[#ededed] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#f59e0b]" />
                      <span>3. Homebase Shift & Hour Cap Calculator</span>
                    </span>
                    <span className="text-[11px] font-mono text-[#4cc38a] tabular-nums">
                      {weekendTotalHours} / 20.0 hrs (Fri+Sat)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <label className="text-[#85858b] block mb-1">Fri Meeting (hrs)</label>
                      <input
                        type="number"
                        step="0.25"
                        value={hoursState.friMeetingHours}
                        onChange={(e) => updateHours({ friMeetingHours: Number(e.target.value) })}
                        className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border font-mono text-[#ededed]"
                      />
                    </div>
                    <div>
                      <label className="text-[#85858b] block mb-1">Sat 10am Zoom</label>
                      <input
                        type="number"
                        step="0.1"
                        value={hoursState.satMeetingHours}
                        onChange={(e) => updateHours({ satMeetingHours: Number(e.target.value) })}
                        className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border font-mono text-[#ededed]"
                      />
                    </div>
                    <div>
                      <label className="text-[#85858b] block mb-1">Sat Field Walk</label>
                      <input
                        type="number"
                        step="0.5"
                        value={hoursState.satFieldHours}
                        onChange={(e) => updateHours({ satFieldHours: Number(e.target.value) })}
                        className="w-full h-8 px-2 rounded bg-[#19191b] border hairline-border font-mono text-[#ededed]"
                      />
                    </div>
                  </div>
                  <div className="text-[11px] text-[#a1a1a6]">
                    You can work up to <strong className="text-[#ededed]">{weekendRemainingHours} more hours</strong>{' '}
                    today. Starting tomorrow (Sunday), your new <strong>40.0-hour weekly cap</strong> begins.
                  </div>
                </div>
              </div>

              <OverheadBlueprintPreview room={selectedRoom} />
            </div>
          </section>
        )}

        {/* ===================================================================== */}
        {/* TAB 3: STARREZ AUTO-DEDUPLICATOR & BATCH FILE NAMING MANIFEST         */}
        {/* ===================================================================== */}
        {activeTab === 'starrez_deduplicator' && (
          <section className="space-y-6">
            <div className="p-6 rounded-[12px] bg-[#19191b] border hairline-border flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[12px] font-mono text-[#f59e0b]">
                  STARREZ PORTAL MASS-UPLOAD DEDUPLICATION ENGINE
                </div>
                <h2 className="text-[24px] font-medium text-[#ededed]">
                  {stats.uniqueFilesNeeded} Master Floor Plan Files Cover All {stats.totalUnits} Suites ({stats.totalBeds} Beds)
                </h2>
                <p className="text-[13px] text-[#a1a1a6] max-w-[54rem]">
                  Per your supervisor's exact rule in the meeting: if a vertical stack is identical across all floors,
                  name it <code className="font-mono text-[#ededed]">X02.png</code>. If the 1st floor is unique (like in
                  Victory Village), save Floor 1 as <code className="font-mono text-[#ededed]">102.png</code> and the
                  upper floors as <code className="font-mono text-[#ededed]">02 (2-4).png</code> (or{' '}
                  <code className="font-mono text-[#ededed]">02 (2-5).png</code> in 5-story Surf).
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={exportStarRezCsv}
                  className="h-9 px-4 rounded-[8px] bg-[#ededed] hover:bg-white text-[#141415] text-[13px] font-medium flex items-center gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Export Full StarRez Naming Manifest (.CSV)</span>
                </button>
              </div>
            </div>

            <div className="rounded-[12px] bg-[#19191b] border hairline-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b hairline-border bg-[#141415] text-[12px] font-mono text-[#85858b]">
                      <th className="py-3 px-4">Building</th>
                      <th className="py-3 px-4">Exact StarRez Filename</th>
                      <th className="py-3 px-4">Covers Room Numbers</th>
                      <th className="py-3 px-4">Master Archetype</th>
                      <th className="py-3 px-4">Orientation</th>
                      <th className="py-3 px-4">Stack Readiness</th>
                      <th className="py-3 px-4">Rule Explanation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ededed]/[0.06] text-[13px]">
                    {stats.manifest
                      .filter((m) => m.building.toLowerCase() === activeBuilding)
                      .map((entry) => (
                        <tr key={entry.stackKey} className="hover:bg-[#232325]/50 transition-colors">
                          <td className="py-3 px-4 font-mono text-[12px] text-[#a1a1a6]">{entry.building}</td>
                          <td className="py-3 px-4">
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(entry.filename);
                                setCopiedFilename(entry.stackKey);
                                setTimeout(() => setCopiedFilename(null), 1500);
                              }}
                              className="font-mono text-[13px] font-medium px-2.5 py-1 rounded bg-[#232325] hover:bg-[#2e2e32] text-[#f59e0b] border hairline-border flex items-center gap-2"
                              title="Click to copy exact StarRez filename"
                            >
                              <span>{entry.filename}</span>
                              <Copy className="w-3 h-3 text-[#85858b]" />
                              {copiedFilename === entry.stackKey && (
                                <span className="text-[10px] text-[#4cc38a]">Copied</span>
                              )}
                            </button>
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] text-[#ededed] tabular-nums">
                            {entry.coversRooms.join(', ')}
                          </td>
                          <td className="py-3 px-4 text-[12px] text-[#a1a1a6]">
                            {ARCHETYPE_CATALOG[entry.archetype as UnitArchetypeCode]?.title || entry.archetype}
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px]">
                            {entry.isMirrored ? (
                              <span className="text-[#38bdf8]">Mirrored (Flip-X)</span>
                            ) : (
                              <span className="text-[#85858b]">Standard</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] tabular-nums">
                            <span
                              className={
                                entry.readyCount === entry.totalCount ? 'text-[#4cc38a]' : 'text-[#a1a1a6]'
                              }
                            >
                              {entry.readyCount}/{entry.totalCount} units
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[12px] text-[#85858b] max-w-[22rem]">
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
            {/* Left 7 Columns: Measure-Once Master Furniture Catalog */}
            <div className="lg:col-span-7 space-y-5">
              <div className="p-6 rounded-[12px] bg-[#19191b] border hairline-border space-y-4">
                <div>
                  <span className="text-[12px] font-mono text-[#f59e0b]">
                    MEASURE ONCE IN ROOM #1 — PLUG & PLAY EVERYWHERE
                  </span>
                  <h2 className="text-[22px] font-medium text-[#ededed] mt-0.5">
                    Victory Village Master Furniture & Finishes Catalog
                  </h2>
                  <p className="text-[13px] text-[#a1a1a6]">
                    Model each of these items once in Blender at exact scale. Remember the Move-In Emergency Space
                    Rule: bare blue mattresses only, no pillows, no bedsheets, no laptops, no TVs.
                  </p>
                </div>

                <div className="divide-y divide-[#ededed]/[0.07]">
                  {MASTER_FURNITURE_CATALOG.map((item) => (
                    <div key={item.id} className="py-3.5 flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1 max-w-[26rem]">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-sm border hairline-border shrink-0"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          <span className="text-[14px] font-medium text-[#ededed]">{item.name}</span>
                          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#232325] text-[#a1a1a6]">
                            {item.buildingScope === 'sand'
                              ? 'SAND ONLY'
                              : item.buildingScope === 'sail_surf'
                              ? 'SAIL & SURF'
                              : 'ALL 3 BUILDINGS'}
                          </span>
                        </div>
                        <div className="text-[12px] text-[#a1a1a6]">Material: {item.finishMaterial}</div>
                        <div className="text-[12px] text-[#f59e0b]">{item.notes}</div>
                      </div>

                      <div className="text-right font-mono text-[12px] tabular-nums space-y-1">
                        <div className="text-[#ededed] font-medium">
                          {item.widthIn}" W × {item.depthIn}" D × {item.heightIn}" H
                        </div>
                        <div className="text-[#85858b]">
                          Blender: {inchesToMeters(item.widthIn)}m × {inchesToMeters(item.depthIn)}m ×{' '}
                          {inchesToMeters(item.heightIn)}m
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right 5 Columns: 16-Year-Old Friendly Formula & Field Rules Guide */}
            <div className="lg:col-span-5 space-y-5">
              <div className="p-6 rounded-[12px] bg-[#19191b] border hairline-border space-y-5">
                <div>
                  <span className="text-[12px] font-mono text-[#f59e0b]">
                    ZERO-JARGON EQUATIONS & DECISION RULES
                  </span>
                  <h3 className="text-[20px] font-medium text-[#ededed] mt-0.5">
                    Every Formula Explained for a 16-Year-Old
                  </h3>
                </div>

                <div className="space-y-4 text-[13px]">
                  <div className="p-4 rounded-[10px] bg-[#141415] border hairline-border space-y-1.5">
                    <div className="font-medium text-[#ededed]">
                      Formula 1: Converting Tape Measure Inches into Decimal Feet & Meters
                    </div>
                    <div className="font-mono text-[12px] text-[#f59e0b]">
                      Decimal Feet = Feet + (Inches ÷ 12) | Meters = Decimal Feet × 0.3048
                    </div>
                    <p className="text-[#a1a1a6] text-[12px] leading-[18px]">
                      Why it matters: A tape measure reads <strong>11 feet 6 inches</strong>. Don't type{' '}
                      <code>11.6</code> into Blender (that's 11 feet 7.2 inches!). 6 inches is half a foot (
                      <code>6 ÷ 12 = 0.5</code>), so it is <strong>11.50 feet</strong> (or <strong>3.505 meters</strong>
                      ). The Spec Sheet tab does this math for you automatically.
                    </p>
                  </div>

                  <div className="p-4 rounded-[10px] bg-[#141415] border hairline-border space-y-1.5">
                    <div className="font-medium text-[#ededed]">
                      Formula 2: Fixing the "Zillow Bad Floor Plan" Aspect Ratio
                    </div>
                    <div className="font-mono text-[12px] text-[#f59e0b]">
                      Room Aspect Ratio = Room Length ÷ Room Width
                    </div>
                    <p className="text-[#a1a1a6] text-[12px] leading-[18px]">
                      Why it matters: In the meeting, your supervisor pointed out how bad Zillow floor plans make a{' '}
                      <code>10×12</code> room (Ratio <code>1.20:1</code>) look identical to a <code>9×13</code> room
                      (Ratio <code>1.44:1</code>). As long as your Length ÷ Width ratio matches our calculator, the room
                      proportions will look 100% authentic.
                    </p>
                  </div>

                  <div className="p-4 rounded-[10px] bg-[#141415] border hairline-border space-y-1.5">
                    <div className="font-medium text-[#ededed]">
                      Formula 3: The 6-Inch Rule (When to Model Pillars & Window Differences)
                    </div>
                    <div className="font-mono text-[12px] text-[#f59e0b]">
                      If Difference &lt; 2" → Ignore | If Difference ≥ 6" → Model It!
                    </div>
                    <p className="text-[#a1a1a6] text-[12px] leading-[18px]">
                      Why it matters: Don't waste hours on a 1-inch drywall tolerance. Only create a separate variation
                      if: (1) a structural pillar sticks out <strong>6 inches or more</strong> and blocks furniture, (2)
                      a window switches from <strong>Single to Double-pane width</strong>, (3) a Sand 1BR is missing its
                      couch, or (4) the bedroom closet switches walls.
                    </p>
                  </div>

                  <div className="p-4 rounded-[10px] bg-[#141415] border hairline-border space-y-1.5">
                    <div className="font-medium text-[#ededed]">
                      Formula 4: Mirroring Left/Right Suites in 1 Second in Blender
                    </div>
                    <div className="font-mono text-[12px] text-[#f59e0b]">
                      Blender Shortcut: Select Suite Collection → Press S → Press X → Type -1
                    </div>
                    <p className="text-[#a1a1a6] text-[12px] leading-[18px]">
                      Why it matters: Adjacent suites (like <code>202</code> and <code>204</code>) are almost always
                      mirror images sharing a wet plumbing wall. Never rebuild a mirrored room from scratch—just mirror
                      it across the X-axis in Blender!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Editorial Footer */}
      <footer className="border-t hairline-border bg-[#0f0f10] px-6 py-6 mt-12">
        <div className="max-w-[1560px] mx-auto flex flex-wrap items-center justify-between gap-4 text-[12px] text-[#85858b]">
          <div className="flex items-center gap-3">
            <span className="font-medium text-[#ededed]">Victory Village Spatial Suite</span>
            <span>•</span>
            <span>Open-Source Architectural Documentation & StarRez Deduplication Engine</span>
          </div>
          <div className="font-mono">
            Sand (1 W. Victory) • Sail (201 W. Victory) • Surf (301 W. Victory)
          </div>
        </div>
      </footer>
    </div>
  );
}
export default App;
