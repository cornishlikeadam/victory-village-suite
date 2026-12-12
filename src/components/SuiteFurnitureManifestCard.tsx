import React from 'react';
import { PackageCheck } from 'lucide-react';
import { RoomRecord } from '../types';
import { getSuiteFurnitureManifest } from '../utils/spatialCalculators';

interface Props {
  room: RoomRecord;
  compact?: boolean;
}

/**
 * Displays the complete furniture and appliance inventory across an entire suite/apartment
 * for any unit in Sand, Sail, or Surf.
 */
export const SuiteFurnitureManifestCard: React.FC<Props> = ({ room, compact = false }) => {
  const manifest = getSuiteFurnitureManifest(room);
  const q = manifest.quickSummaryCounts;

  const badgeCounts = [
    { label: 'Total Movable', value: manifest.totalMovablePieces, highlight: true },
    { label: 'Beds', value: q.beds },
    { label: 'Dressers', value: q.dressers },
    { label: 'Desks', value: q.desks },
    { label: 'Chairs', value: q.chairs },
    { label: 'Sofas', value: q.sofas },
    { label: 'Tables/Stands', value: q.tablesAndStands },
    { label: 'Appliances', value: q.appliances },
  ];

  const zoneOrder: Array<
    'Bedrooms (Suite Total)' | 'Common Living & Dining' | 'Kitchen / Wet-Bar' | 'Built-In Closets & Baths'
  > = [
    'Bedrooms (Suite Total)',
    'Common Living & Dining',
    'Kitchen / Wet-Bar',
    'Built-In Closets & Baths',
  ];

  return (
    <div className="rounded-[12px] bg-[rgb(var(--c-19191b))] border hairline-border overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b hairline-border bg-[rgb(var(--c-141415))] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PackageCheck className="w-4 h-4 text-[rgb(var(--c-f7931a))]" />
          <h3 className="text-[14px] font-medium text-[rgb(var(--c-ededed))]">
            Total Suite Furniture Inventory — {room.building.toUpperCase()} {room.roomNumber}
          </h3>
        </div>
        <span className="text-[11px] font-mono text-[rgb(var(--c-38bdf8))]">
          {manifest.bedTypeSummary}
        </span>
      </div>

      {/* Quick Count Badges */}
      <div className="p-4 border-b hairline-border grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {badgeCounts.map((b) => (
          <div
            key={b.label}
            className={`px-2.5 py-2 rounded-[8px] border text-center ${
              b.highlight
                ? 'bg-[rgb(var(--c-f7931a)/0.15)] border-[rgb(var(--c-f7931a)/0.5)] text-[rgb(var(--c-e9b44c))]'
                : 'bg-[rgb(var(--c-141415))] hairline-border text-[rgb(var(--c-ededed))]'
            }`}
          >
            <div className="text-[18px] font-mono font-semibold tabular-nums leading-tight">
              {b.value}
            </div>
            <div className="text-[10px] font-mono text-[rgb(var(--c-a1a1a6))] mt-0.5 uppercase tracking-wide">
              {b.label}
            </div>
          </div>
        ))}
      </div>

      {/* Full Itemized List by Zone */}
      <div className={`p-4 space-y-4 ${compact ? 'max-h-[420px] overflow-y-auto' : ''}`}>
        {zoneOrder.map((zone) => {
          const rows = manifest.items.filter((i) => i.zone === zone);
          if (rows.length === 0) return null;
          const zoneQty = rows.reduce((s, r) => s + r.quantity, 0);

          return (
            <div key={zone} className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[rgb(var(--c-f7931a))] uppercase tracking-wide">
                <span>{zone}</span>
                <span>{zoneQty} items</span>
              </div>
              <div className="rounded-[8px] border hairline-border overflow-hidden divide-y divide-[rgb(var(--c-ededed)/0.06)] bg-[rgb(var(--c-141415))]">
                {rows.map((item) => (
                  <div
                    key={item.name}
                    className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-[rgb(var(--c-232325))] text-[rgb(var(--c-38bdf8))] font-mono font-semibold text-[11px] tabular-nums shrink-0">
                        ×{item.quantity}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[rgb(var(--c-ededed))] font-medium truncate">{item.name}</div>
                        <div className="text-[11px] text-[rgb(var(--c-85858b))]">
                          {item.finish}
                          {item.notes ? ` • ${item.notes}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-[rgb(var(--c-c7c7cc))] tabular-nums shrink-0">
                      {item.dimensions}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
