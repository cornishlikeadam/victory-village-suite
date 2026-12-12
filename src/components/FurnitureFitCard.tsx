import React, { useMemo, useState } from 'react';
import { MASTER_FURNITURE_CATALOG } from '../data/victoryVillageData';
import { FurnitureSpec, RoomRecord, SubRoomDimension } from '../types';
import { furnitureFitCheck, FurnitureItemInches } from '../utils/furnitureFit';

const STATUS_LABEL: Record<string, string> = { fits: 'Fits', shortfall: "Doesn't fit", unknown: 'Unverified' };
const STATUS_COLOR: Record<string, string> = {
  fits: 'text-[rgb(var(--c-4cc38a))]',
  shortfall: 'text-[rgb(var(--c-ff8b8e))]',
  unknown: 'text-[rgb(var(--c-e9b44c))]',
};

const PRESET_GROUPS: FurnitureSpec[] = MASTER_FURNITURE_CATALOG;

function scopeOk(item: FurnitureSpec, building?: string): boolean {
  return item.buildingScope === 'all' || !building || item.buildingScope === building || (item.buildingScope === 'sail_surf' && (building === 'sail' || building === 'surf'));
}

export function FurnitureFitCard({
  room,
  compact = false,
}: {
  room: Pick<RoomRecord, 'ceilingHeightFt' | 'ceilingHeightIn' | 'archetype' | 'building'> & { subRooms?: SubRoomDimension[] };
  compact?: boolean;
}) {
  const [subRoomCode, setSubRoomCode] = useState<string>(room.subRooms?.[0]?.code || '');
  const [marginIn, setMarginIn] = useState('0');
  const [rotationDeg, setRotationDeg] = useState('0');
  const [widthIn, setWidthIn] = useState('');
  const [depthIn, setDepthIn] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [itemName, setItemName] = useState('');
  const [source, setSource] = useState<FurnitureItemInches['source']>('measured');

  const subRoom = (room.subRooms || []).find((s) => s.code === subRoomCode) || room.subRooms?.[0] || null;

  const suggestions = useMemo(() => PRESET_GROUPS.filter((i) => scopeOk(i, room.building)).slice(0, 60), [room.building]);

  const w = Number(widthIn);
  const d = Number(depthIn);
  const h = Number(heightIn);
  const itemValid = [w, d, h].every((n) => Number.isFinite(n) && n > 0);
  const item: FurnitureItemInches | null = itemValid ? { name: itemName || 'Item', widthIn: w, depthIn: d, heightIn: h, source } : null;

  const result = furnitureFitCheck(room, subRoom, item, Number(marginIn) || 0, Number(rotationDeg) || 0);

  function applyPreset(id: string) {
    const preset = PRESET_GROUPS.find((i) => i.id === id);
    if (!preset) return;
    setItemName(preset.name.replace(/\s*\(Verified[^)]*\)\s*/i, '').replace(/\s*\(Verified[^)]*\)\s*/i, ''));
    setWidthIn(String(preset.widthIn));
    setDepthIn(String(preset.depthIn));
    setHeightIn(String(preset.heightIn));
    setSource('product-spec');
  }

  const verdictColor = STATUS_COLOR[result.verdict] || 'text-[rgb(var(--c-a1a1a6))]';

  return (
    <div className={`vv-rise p-4 rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border space-y-3 ${compact ? 'text-[12px]' : ''}`}>
      <div className="flex items-baseline justify-between gap-2 border-b hairline-border pb-2">
        <h3 className="text-[13px] font-semibold text-[rgb(var(--c-ededed))]">Will it fit?</h3>
        <span key={result.verdict} className={`vv-pop font-mono text-[12px] ${verdictColor}`}>{STATUS_LABEL[result.verdict] || 'Unverified'}</span>
      </div>

      {/* Which room */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="text-[11px] text-[rgb(var(--c-85858b))] block">
          Room
          <select
            value={subRoom?.code || ''}
            onChange={(e) => setSubRoomCode(e.target.value)}
            className="mt-1 w-full h-9 px-2 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))]"
          >
            {(room.subRooms || []).map((s) => (
              <option key={s.id} value={s.code}>
                {s.code === 'COMMON' ? 'COMMON' : `Room ${s.code}`} · {s.label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-[11px] text-[rgb(var(--c-85858b))] block">
          Start from a known item
          <select
            value=""
            onChange={(e) => { applyPreset(e.target.value); e.target.value = ''; }}
            className="mt-1 w-full h-9 px-2 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))]"
          >
            <option value="">Pick one, or type dimensions</option>
            {suggestions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name.slice(0, 60)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Item dimensions */}
      <div className="grid grid-cols-3 gap-2">
        {[
          ['Width in', widthIn, setWidthIn],
          ['Depth in', depthIn, setDepthIn],
          ['Height in', heightIn, setHeightIn],
        ].map(([label, value, set]) => (
          <label key={label as string} className="text-[11px] text-[rgb(var(--c-85858b))] block">
            {label as string}
            <input
              type="number"
              min="0.1"
              step="0.5"
              value={value as string}
              onChange={(e) => (set as (v: string) => void)(e.target.value)}
              className="mt-1 w-full h-9 px-2 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))] tabular-nums"
            />
          </label>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <label className="text-[11px] text-[rgb(var(--c-85858b))] block sm:col-span-1">
          Item name
          <input
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="e.g. twin XL bed + stand"
            className="mt-1 w-full h-9 px-2 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))]"
          />
        </label>
        <label className="text-[11px] text-[rgb(var(--c-85858b))] block">
          Clearance in
          <input
            type="number"
            min="0"
            step="0.5"
            value={marginIn}
            onChange={(e) => setMarginIn(e.target.value)}
            className="mt-1 w-full h-9 px-2 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))] tabular-nums"
          />
        </label>
        <label className="text-[11px] text-[rgb(var(--c-85858b))] block">
          Reorient · degrees
          <input
            type="number"
            value={rotationDeg}
            onChange={(e) => setRotationDeg(e.target.value)}
            className="mt-1 w-full h-9 px-2 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))] tabular-nums"
          />
        </label>
      </div>

      <label className="text-[11px] text-[rgb(var(--c-85858b))] block">
        Dimension source
        <select
          value={source}
          onChange={(e) => setSource(e.target.value as FurnitureItemInches['source'])}
          className="mt-1 w-full h-9 px-2 rounded-[8px] bg-[rgb(var(--c-141415))] border hairline-border text-[12px] text-[rgb(var(--c-ededed))]"
        >
          <option value="measured">Measured</option>
          <option value="product-spec">Product spec</option>
          <option value="sample">Sample · test filler</option>
          <option value="unverified">Unverified</option>
        </select>
      </label>

      {/* Results */}
      {result.valid ? (
        <>
          <ul className="vv-rise space-y-1.5 pt-1">
            {result.checks.map((check) => (
              <li key={check.key} className="flex items-baseline justify-between gap-2 text-[12px]">
                <span className="text-[rgb(var(--c-a1a1a6))]">{check.label}</span>
                <span className={`font-mono ${STATUS_COLOR[check.status] || ''}`}>
                  {STATUS_LABEL[check.status] || check.status}
                  {check.shortfallIn ? ` · ${check.shortfallIn}" short` : ''}
                </span>
              </li>
            ))}
          </ul>

          {result.warnings.length > 0 && (
            <div className="space-y-1 pt-1">
              <p className="text-[11px] text-[rgb(var(--c-f7931a))]">Check at the room:</p>
              {result.warnings.slice(0, 5).map((wmsg) => (
                <p key={wmsg} className="text-[11px] leading-[16px] text-[rgb(var(--c-a1a1a6))]">• {wmsg}</p>
              ))}
            </div>
          )}

          {result.unverified.length > 0 && (
            <div className="space-y-1 pt-1">
              <p className="text-[11px] text-[rgb(var(--c-e9b44c))]">Not verified:</p>
              {result.unverified.slice(0, 5).map((u) => (
                <p key={u} className="text-[11px] leading-[16px] text-[rgb(var(--c-a1a1a6))]">• {u}</p>
              ))}
            </div>
          )}

          {result.verdict === 'shortfall' && result.shortfallIn > 0 && (
            <p className="text-[12px] text-[rgb(var(--c-ff8b8e))]">Shortfall about {result.shortfallIn}" on the failing check.</p>
          )}
        </>
      ) : (
        <p className="text-[12px] text-[rgb(var(--c-85858b))]">Enter width, depth and height in inches. Nothing is claimed until there are numbers.</p>
      )}

      <details className="pt-1">
        <summary className="text-[11px] text-[rgb(var(--c-85858b))] cursor-pointer">Scope & honesty</summary>
        <p className="mt-1 text-[11px] leading-[16px] text-[rgb(var(--c-a1a1a6))]">{result.scope}</p>
      </details>
    </div>
  );
}
