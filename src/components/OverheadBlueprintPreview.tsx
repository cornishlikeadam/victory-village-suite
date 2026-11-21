import React from 'react';
import { RoomRecord } from '../types';
import { computeBlenderCameraSpecs, computeSubRoomMetrics } from '../utils/spatialCalculators';

interface Props {
  room: RoomRecord;
  activeSubRoomCode?: string;
  onSelectSubRoomCode?: (code: string) => void;
}

export const OverheadBlueprintPreview: React.FC<Props> = ({
  room,
  activeSubRoomCode,
  onSelectSubRoomCode,
}) => {
  const living = room.subRooms.find((s) => s.code === 'COMMON' || s.code === 'STUDIO') ||
    room.subRooms[0] || {
      id: 'living',
      code: 'COMMON',
      label: 'Living Room',
      lengthFt: 16,
      lengthIn: 0,
      widthFt: 12,
      widthIn: 0,
    };

  const bedrooms = room.subRooms.filter((s) => ['C', 'D', 'E', 'F'].includes(s.code) || s.id.startsWith('bed'));
  const bathrooms = room.subRooms.filter((s) => s.code?.startsWith('BATH') || s.id.startsWith('bath'));

  const livingMetrics = computeSubRoomMetrics(living);
  const blenderSpecs = computeBlenderCameraSpecs(room);

  const isApartment = room.building === 'sand';
  const isMirrored = room.isMirroredHorizontally;

  return (
    <div className="rounded-[12px] bg-[#19191b] border hairline-border overflow-hidden">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b hairline-border flex flex-wrap items-center justify-between gap-2 bg-[#141415]">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-[#f59e0b]" />
          <span className="text-[13px] font-medium text-[#ededed]">
            Live Orthographic Visual Standard Preview ({room.building.toUpperCase()} {room.roomNumber})
          </span>
        </div>
        <div className="flex items-center gap-3 text-[12px] font-mono text-[#a1a1a6] tabular-nums">
          <span>Total Area: {blenderSpecs.totalAreaSqFt} sq ft ({blenderSpecs.totalAreaSqM} m²)</span>
          <span>•</span>
          <span>Ortho Scale: {blenderSpecs.orthoScaleMeters} m</span>
        </div>
      </div>

      {/* Sub-Room Quick Jump Pills above Canvas */}
      <div className="px-4 py-2 bg-[#19191b] border-b hairline-border flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-mono text-[#85858b] mr-1">Zones in {room.roomNumber}:</span>
        {room.subRooms.map((sr) => {
          const m = computeSubRoomMetrics(sr);
          const isHigh = activeSubRoomCode === sr.code;
          return (
            <button
              key={sr.id}
              type="button"
              onClick={() => onSelectSubRoomCode?.(sr.code)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                isHigh
                  ? 'bg-[#f59e0b] text-[#141415] font-semibold'
                  : 'bg-[#232325] text-[#ededed] hover:bg-[#2e2e32]'
              }`}
            >
              {sr.code}: {m.lenFt}'×{m.widFt}'
            </button>
          );
        })}
      </div>

      {/* Canvas Container styled after Cheri's reference slide */}
      <div className="p-5 bg-[#e9e5e0] text-[#171717] flex flex-col items-center justify-center relative">
        <div className="w-full max-w-[680px]">
          <svg
            viewBox="0 0 680 420"
            className="w-full h-auto select-none"
            style={{
              transform: isMirrored ? 'scaleX(-1)' : undefined,
            }}
          >
            {/* Outer thick white architectural shell (Shadowless clean look) */}
            <rect x="30" y="24" width="620" height="372" fill="#f7f5f0" stroke="#d6d1c7" strokeWidth="3" />

            {/* Hardwood Flooring Interior */}
            <rect x="44" y="38" width="592" height="344" fill="#6b4c35" />

            {/* Subtle wood plank lines */}
            {Array.from({ length: 16 }).map((_, idx) => (
              <line
                key={idx}
                x1="44"
                y1={56 + idx * 21}
                x2="636"
                y2={56 + idx * 21}
                stroke="#5b3f2b"
                strokeWidth="1"
                opacity="0.55"
              />
            ))}

            {/* CENTRAL / LEFT LIVING & KITCHEN ZONE */}
            <g>
              {/* Top Window on Living Room */}
              <rect x="245" y="24" width="130" height="14" fill="#e2eff5" stroke="#b8c4c9" strokeWidth="2" />

              {isApartment ? (
                <g>
                  {/* Granite Countertop L-Shape */}
                  <rect x="208" y="250" width="38" height="122" fill="#8b8680" stroke="#5e5a55" strokeWidth="1.5" />
                  {/* Stainless Sink */}
                  <rect x="213" y="285" width="26" height="30" rx="3" fill="#d4d7d9" stroke="#7a7e82" strokeWidth="1.5" />
                  {/* Stove / 4 Burners */}
                  <rect x="211" y="324" width="30" height="32" fill="#232325" stroke="#a1a1a6" strokeWidth="1" />
                  <circle cx="220" cy="333" r="4" fill="#454549" />
                  <circle cx="232" cy="333" r="4" fill="#454549" />
                  <circle cx="220" cy="347" r="4" fill="#454549" />
                  <circle cx="232" cy="347" r="4" fill="#454549" />
                  {/* Full-Size Refrigerator */}
                  <rect x="208" y="212" width="40" height="36" fill="#d9dce0" stroke="#85858b" strokeWidth="1.5" />
                  {/* Dining Table */}
                  <circle cx="305" cy="260" r="24" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
                </g>
              ) : (
                <g>
                  <rect x="208" y="235" width="36" height="86" fill="#94908a" stroke="#5e5a55" strokeWidth="1.5" />
                  <rect x="214" y="265" width="24" height="28" rx="2" fill="#d4d7d9" />
                </g>
              )}

              {/* Living Room Couch */}
              {room.hasCouch ? (
                <g>
                  <rect x="250" y="155" width="118" height="44" rx="4" fill="#9c8f80" stroke="#6e6357" strokeWidth="1.5" />
                  <rect x="250" y="155" width="118" height="11" rx="2" fill="#877b6c" />
                  <rect x="276" y="106" width="64" height="30" rx="3" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
                  {/* Media Stand (NO TV!) */}
                  <rect x="270" y="42" width="76" height="20" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
                </g>
              ) : (
                <rect
                  x="235"
                  y="130"
                  width="145"
                  height="44"
                  rx="4"
                  fill="#3a2518"
                  stroke="#f59e0b"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
              )}
            </g>

            {/* BEDROOM C (Top Left Wing) */}
            <g opacity={activeSubRoomCode && activeSubRoomCode !== 'C' && activeSubRoomCode !== 'COMMON' ? 0.78 : 1}>
              <rect x="195" y="38" width="10" height="170" fill="#f7f5f0" />
              <rect x="44" y="200" width="161" height="10" fill="#f7f5f0" />
              <rect x="78" y="24" width="84" height="14" fill="#e2eff5" stroke="#b8c4c9" strokeWidth="2" />

              {isApartment ? (
                <g>
                  {/* Sand Double Bed in Room C */}
                  <rect x="52" y="46" width="64" height="90" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                  <rect x="56" y="51" width="56" height="80" rx="2" fill="#1e3a5f" />
                </g>
              ) : (
                <g>
                  <rect x="48" y="46" width="42" height="90" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                  <rect x="51" y="50" width="36" height="82" rx="2" fill="#1e3a5f" />
                  <rect x="144" y="46" width="42" height="90" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                  <rect x="147" y="50" width="36" height="82" rx="2" fill="#1e3a5f" />
                </g>
              )}

              {/* Desk + Task Chair */}
              <rect x="128" y="44" width="56" height="24" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
              <rect x="146" y="70" width="20" height="15" rx="4" fill="#233247" />

              {/* Closet Orientation in Room C */}
              {bedrooms[0]?.closetWall === 'left' && (
                <rect x="44" y="142" width="22" height="52" fill="#c89d66" stroke="#f7f5f0" strokeWidth="2" />
              )}
              {bedrooms[0]?.closetWall === 'right' && (
                <rect x="173" y="142" width="22" height="52" fill="#c89d66" stroke="#f7f5f0" strokeWidth="2" />
              )}
              {(!bedrooms[0]?.closetWall || bedrooms[0]?.closetWall === 'back') && (
                <rect x="122" y="174" width="66" height="22" fill="#c89d66" stroke="#f7f5f0" strokeWidth="2" />
              )}
            </g>

            {/* BEDROOM D (Top Right Wing if 2BR, or Lower Left Wing if 4BR C/D/E/F) */}
            {bedrooms.length >= 2 && (
              <g opacity={activeSubRoomCode && activeSubRoomCode !== 'D' && activeSubRoomCode !== 'COMMON' ? 0.78 : 1}>
                <rect x="415" y="38" width="10" height="170" fill="#f7f5f0" />
                <rect x="415" y="200" width="221" height="10" fill="#f7f5f0" />
                <rect x="485" y="24" width="96" height="14" fill="#e2eff5" stroke="#b8c4c9" strokeWidth="2" />

                {isApartment ? (
                  <g>
                    <rect x="558" y="46" width="66" height="90" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                    <rect x="562" y="51" width="58" height="80" rx="2" fill="#1e3a5f" />
                  </g>
                ) : (
                  <g>
                    <rect x="432" y="46" width="42" height="90" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                    <rect x="435" y="50" width="36" height="82" rx="2" fill="#1e3a5f" />
                    <rect x="582" y="46" width="42" height="90" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                    <rect x="585" y="50" width="36" height="82" rx="2" fill="#1e3a5f" />
                  </g>
                )}

                <rect x="485" y="44" width="60" height="24" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
                <rect x="506" y="70" width="20" height="15" rx="4" fill="#233247" />
                <rect x="432" y="174" width="66" height="22" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
              </g>
            )}

            {/* BEDROOM E & BEDROOM F (When 4-Bedroom Sand Apartment: C, D, E, F) */}
            {bedrooms.length >= 4 && (
              <g>
                {/* Lower Left Bedroom E */}
                <rect x="52" y="220" width="62" height="84" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                <rect x="56" y="225" width="54" height="74" rx="2" fill="#1e3a5f" />
                <rect x="124" y="218" width="54" height="22" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />

                {/* Lower Right Bedroom F (adjacent to Bath) */}
                <rect x="355" y="218" width="52" height="74" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                <rect x="359" y="222" width="44" height="66" rx="2" fill="#1e3a5f" />
              </g>
            )}

            {/* BATHROOM 1 (Bottom Right, tiled like Cheri's reference slide) */}
            <g>
              <rect x="425" y="245" width="211" height="137" fill="#cbc2b6" stroke="#f7f5f0" strokeWidth="8" />
              <rect x="586" y="255" width="42" height="48" fill="#e6e4e0" stroke="#9e988e" strokeWidth="1.5" />
              <ellipse cx="607" cy="279" rx="11" ry="14" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
              <ellipse cx="598" cy="322" rx="14" ry="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
              <rect x="612" y="310" width="14" height="24" rx="2" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
              <rect x="435" y="332" width="138" height="44" fill="#f7f7f7" stroke="#b8b2a8" strokeWidth="2" />
              <rect x="441" y="337" width="126" height="34" rx="4" fill="#ffffff" stroke="#d4cfc7" strokeWidth="1.5" />
            </g>

            {/* BATHROOM 2 (If 2-Bath unit) */}
            {bathrooms.length >= 2 && (
              <g>
                <rect x="44" y="312" width="151" height="70" fill="#cbc2b6" stroke="#f7f5f0" strokeWidth="6" />
                <rect x="52" y="346" width="95" height="28" fill="#ffffff" stroke="#b8b2a8" strokeWidth="1.5" />
                <ellipse cx="168" cy="336" rx="11" ry="8" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
              </g>
            )}

            {/* Structural Pillar Bump-out Highlight (If >= 6 inches) */}
            {room.subRooms.some((s) => (s.pillarBumpOutIn || 0) >= 6) && (
              <g>
                <rect x="195" y="190" width="24" height="24" fill="#f7f5f0" stroke="#f59e0b" strokeWidth="2" />
              </g>
            )}

            {/* Entry Door Threshold at Bottom */}
            <rect x="275" y="378" width="58" height="16" fill="#9e9b95" />
          </svg>
        </div>

        {/* Live Overlay Badges */}
        <div className="mt-3 w-full max-w-[680px] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#525252]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded bg-[#ded9d0] text-[#171717] font-semibold">
              Bedrooms: {bedrooms.map((b) => b.code).join(', ') || 'Studio'}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#ded9d0] text-[#171717]">
              {isApartment ? 'Sand Double Bed (54"×75")' : 'Sail/Surf Twin XL (36"×80")'}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#ded9d0] text-[#171717]">
              {room.hasCouch ? 'Couch Included' : 'NO Couch (Tight 1BR)'}
            </span>
          </div>
          <span className="text-[#525252]">
            Common: {livingMetrics.lenFt}' × {livingMetrics.widFt}' ({livingMetrics.areaSqFt} sq ft)
          </span>
        </div>
      </div>
    </div>
  );
};
