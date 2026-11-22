import React, { useState } from 'react';
import { RoomRecord } from '../types';
import { computeBlenderCameraSpecs, computeSubRoomMetrics } from '../utils/spatialCalculators';

interface Props {
  room: RoomRecord;
  activeSubRoomCode?: string;
  onSelectSubRoomCode?: (code: string) => void;
}

type PreviewMode =
  | 'interactive_after'
  | 'interactive_before'
  | 'blender_ortho'
  | 'blender_dollhouse'
  | 'blender_closeup_fix'
  | 'blender_eye'
  | 'polycam_xray'
  | 'comparison_sheet';

export const OverheadBlueprintPreview: React.FC<Props> = ({
  room,
  activeSubRoomCode,
  onSelectSubRoomCode,
}) => {
  const [previewMode, setPreviewMode] = useState<PreviewMode>('interactive_after');

  const living = room.subRooms.find((s) => s.code === 'COMMON' || s.code === 'STUDIO') ||
    room.subRooms[0] || {
      id: 'living',
      code: 'COMMON',
      label: 'Living Room',
      lengthFt: 16,
      lengthIn: 5,
      widthFt: 12,
      widthIn: 5,
    };

  const bedrooms = room.subRooms.filter((s) => ['A', 'B', 'C', 'D', 'E', 'F', '-1', 'BED-1'].includes(s.code) || s.id.startsWith('bed'));
  const bathrooms = room.subRooms.filter((s) => s.code?.startsWith('BATH') || s.id.startsWith('bath'));

  const livingMetrics = computeSubRoomMetrics(living);
  const blenderSpecs = computeBlenderCameraSpecs(room);

  const isApartment = room.building === 'sand';
  const isInline4BR = isApartment && (room.archetype === 'SAND_4BR_CORNER' || room.archetype === 'SAND_4BR_INLINE' || bedrooms.length >= 4);
  const hasVerified1101Renders = room.building === 'sand' && (room.roomNumber === '1101' || room.stackSuffix === '01');
  const isMirrored = room.isMirroredHorizontally;
  const isBefore = previewMode === 'interactive_before';

  // Helper to dim inactive sub-rooms when user selects a specific bedroom/bath tab
  const zoneOpacity = (code: string) => {
    if (!activeSubRoomCode) return 1;
    if (activeSubRoomCode === code) return 1;
    if (activeSubRoomCode === 'COMMON' && code === 'COMMON') return 1;
    return 0.48;
  };

  return (
    <div className="rounded-[12px] bg-[#19191b] border hairline-border overflow-hidden">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b hairline-border flex flex-wrap items-center justify-between gap-2 bg-[#141415]">
        <div className="flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full bg-[#f59e0b]" />
          <span className="text-[13px] font-medium text-[#ededed]">
            2D &amp; 3D Spatial Blueprint ({room.building.toUpperCase()} {room.roomNumber})
          </span>
        </div>
        <div className="flex items-center gap-3 text-[12px] font-mono text-[#a1a1a6] tabular-nums">
          <span>Total Area: {blenderSpecs.totalAreaSqFt} sq ft ({blenderSpecs.totalAreaSqM} m²)</span>
          <span>•</span>
          <span>Ortho Scale: {blenderSpecs.orthoScaleMeters} m</span>
        </div>
      </div>

      {/* View Switcher Bar (Interactive Before/After + Actual Blender 5.3 Renders + Polycam X-Ray) */}
      <div className="px-4 py-2.5 bg-[#161618] border-b hairline-border flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-mono text-[#85858b] mr-1">View Mode:</span>
        {[
          { id: 'interactive_after', label: '2D Plan (After — Clean Standard)' },
          { id: 'interactive_before', label: '2D Plan (Before — As-Scanned)' },
          ...(hasVerified1101Renders
            ? [
                { id: 'blender_ortho', label: 'Blender 2D/3D Render (1101.png)' },
                { id: 'blender_closeup_fix', label: '3D Bath A + Kitchen Row Fix' },
                { id: 'blender_dollhouse', label: 'Blender 3D Dollhouse' },
                { id: 'blender_eye', label: 'Eye-Level 3D Views' },
                { id: 'polycam_xray', label: 'Polycam Scan (11_21_2026)' },
                { id: 'comparison_sheet', label: '4-Panel Comparison' },
              ]
            : []),
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPreviewMode(tab.id as PreviewMode)}
            className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors ${
              previewMode === tab.id
                ? 'bg-[#3b82f6] text-white font-semibold'
                : 'bg-[#232325] text-[#c7c7cc] hover:bg-[#2e2e32]'
            }`}
          >
            {tab.label}
          </button>
        ))}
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

      {/* Canvas Container styled after Cheri's shadowless reference slide */}
      <div className="p-4 sm:p-5 bg-[#e9e5e0] text-[#171717] flex flex-col items-center justify-center relative">
        {previewMode === 'blender_ortho' && hasVerified1101Renders && (
          <div className="w-full max-w-[680px] flex flex-col items-center">
            <img
              src="/renders/sand-1101/1101.png"
              alt="Sand 1101 Blender 5.3 Top-Down Orthographic Floor Plan"
              className="w-full max-w-[540px] h-auto rounded-lg border border-[#cfc9be]"
            />
            <p className="mt-2 text-[11px] font-mono text-[#525252]">
              Blender 5.3.0 Shadowless Direct-Overhead Orthographic Render (Frame 2 — SCADhome Move-In Standard, Clutter Stripped)
            </p>
          </div>
        )}

        {previewMode === 'blender_closeup_fix' && hasVerified1101Renders && (
          <div className="w-full max-w-[740px] flex flex-col items-center">
            <img
              src="/renders/sand-1101/Sand_1101_Closeup_BathA_Kitchen_Fix.png"
              alt="Sand 1101 Corrected Bathroom A and Single-Row Kitchen with Over-Range Microwave"
              className="w-full h-auto rounded-lg border border-[#cfc9be]"
            />
            <p className="mt-2 text-[11px] font-mono text-[#525252]">
              Verified Correction: Bathroom A Full-Width Wet Room + Single Straight Kitchen Row (Dishwasher, Double Sink, 4-Burner Stove, Over-Range Microwave &amp; Upper Cabinet)
            </p>
          </div>
        )}

        {previewMode === 'blender_dollhouse' && hasVerified1101Renders && (
          <div className="w-full max-w-[680px] flex flex-col items-center">
            <img
              src="/renders/sand-1101/Sand_1101_Dollhouse_3D.png"
              alt="Sand 1101 Blender 3D Dollhouse Cutaway"
              className="w-full h-auto rounded-lg border border-[#cfc9be]"
            />
            <p className="mt-2 text-[11px] font-mono text-[#525252]">
              Blender 5.3.0 3D Cutaway Dollhouse Perspective — Rooms C, D, E, F (Left) + Common, Single-Row Kitchen &amp; Baths A/B (Right)
            </p>
          </div>
        )}

        {previewMode === 'blender_eye' && hasVerified1101Renders && (
          <div className="w-full max-w-[820px] grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="flex flex-col items-center">
              <img
                src="/renders/sand-1101/Sand_1101_Eye_Kitchen_Stove_Microwave.png"
                alt="Sand 1101 Eye-Level Single-Row Kitchen with Stove and Microwave"
                className="w-full h-auto rounded-lg border border-[#cfc9be]"
              />
              <span className="mt-1.5 text-[11px] font-mono text-[#525252]">
                Single-Row Kitchen: Dishwasher → Sink → Stove + Over-Range Microwave
              </span>
            </div>
            <div className="flex flex-col items-center">
              <img
                src="/renders/sand-1101/Sand_1101_Eye_Living_Kitchen.png"
                alt="Sand 1101 Eye-Level Living Room"
                className="w-full h-auto rounded-lg border border-[#cfc9be]"
              />
              <span className="mt-1.5 text-[11px] font-mono text-[#525252]">
                Common Living Room: Charcoal Sofa, Coffee Table, Media Cart (NO TV)
              </span>
            </div>
            <div className="flex flex-col items-center">
              <img
                src="/renders/sand-1101/Sand_1101_Eye_Room_F.png"
                alt="Sand 1101 Eye-Level Bedroom F"
                className="w-full h-auto rounded-lg border border-[#cfc9be]"
              />
              <span className="mt-1.5 text-[11px] font-mono text-[#525252]">
                Room F Standard: Full Bed + Bare Navy Mattress, Desk + Red Chair
              </span>
            </div>
          </div>
        )}

        {previewMode === 'polycam_xray' && hasVerified1101Renders && (
          <div className="w-full max-w-[680px] flex flex-col items-center">
            <img
              src="/renders/sand-1101/polycam-blueprint.png"
              alt="Sand 1101 Original Polycam X-Ray Scan"
              className="w-full max-w-[520px] h-auto rounded-lg border border-[#cfc9be] bg-white p-2"
            />
            <p className="mt-2 text-[11px] font-mono text-[#525252]">
              Original Polycam 2D X-Ray Wall Trace (11_21_2026.png) — Verified 4-in-a-row bedroom spine!
            </p>
          </div>
        )}

        {previewMode === 'comparison_sheet' && hasVerified1101Renders && (
          <div className="w-full max-w-[820px] flex flex-col items-center">
            <img
              src="/renders/sand-1101/Sand_1101_Comparison_Sheet.png"
              alt="Sand 1101 4-Panel Comparison Sheet"
              className="w-full h-auto rounded-lg border border-[#cfc9be]"
            />
            <p className="mt-2 text-[11px] font-mono text-[#525252]">
              Cross-Check Verification: Polycam Scan vs Frame 1 (Before) vs Frame 2 (After Clean) vs 3D Dollhouse
            </p>
          </div>
        )}

        {(previewMode === 'interactive_after' || previewMode === 'interactive_before') && (
          <div className="w-full max-w-[680px]">
            {isInline4BR ? (
              /* TRUE INLINE 4-BEDROOM SAND 1101 BLUEPRINT (Matches 11_21_2026.png & Blender 5.3 Build!) */
              <svg
                viewBox="0 0 640 720"
                className="w-full h-auto max-h-[640px] select-none"
                style={{
                  transform: isMirrored ? 'scaleX(-1)' : undefined,
                }}
              >
                {/* Floorplate Base (Gray-Oak LVP + Entry Wing) */}
                <rect x="40" y="30" width="440" height="660" fill="#7d7265" stroke="#2c3038" strokeWidth="8" />
                {/* Entry Corridor Northeast Wing */}
                <rect x="476" y="135" width="124" height="106" fill="#7d7265" stroke="#2c3038" strokeWidth="8" />
                {/* Seamless junction over spine entry wall */}
                <rect x="472" y="143" width="14" height="90" fill="#7d7265" />

                {/* Subtle Wood Plank Texture Lines */}
                {Array.from({ length: 28 }).map((_, idx) => (
                  <line
                    key={idx}
                    x1="44"
                    y1={46 + idx * 23}
                    x2="476"
                    y2={46 + idx * 23}
                    stroke="#61584d"
                    strokeWidth="0.9"
                    opacity="0.45"
                  />
                ))}

                {/* Central N-S Spine Wall separating Bedrooms C/D/E/F (Left) from Right Wing */}
                <line x1="255" y1="30" x2="255" y2="690" stroke="#2c3038" strokeWidth="7" />

                {/* BATHROOM A & BATHROOM B (Fixed: Same Gray-Oak LVP Wood Floor + Full-Width Wet Room A!) */}
                <g opacity={zoneOpacity('BATH-1')}>
                  <rect
                    x="258"
                    y="34"
                    width="124"
                    height="198"
                    fill="#7d7265"
                    className="cursor-pointer"
                    onClick={() => onSelectSubRoomCode?.('BATH-1')}
                  />
                  {/* Dividing Wall Wet Room (No extra vertical partition!) */}
                  <line x1="308" y1="130" x2="382" y2="130" stroke="#2c3038" strokeWidth="6" />
                  {/* Interior 34" Door Leaf + Swing Arc */}
                  <line x1="262" y1="130" x2="294" y2="104" stroke="#f8fafc" strokeWidth="3" />
                  <path d="M 304 130 A 40 40 0 0 0 294 104" fill="none" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3 2" />
                  {/* Double-Sink 59" Vanity along Bath A East Wall facing Room F */}
                  <rect x="352" y="140" width="28" height="84" fill="#d8d6d2" stroke="#7a7e82" strokeWidth="1.5" />
                  <ellipse cx="366" cy="162" rx="7" ry="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  <ellipse cx="366" cy="202" rx="7" ry="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  {/* Full-Width Wet Room: Toilet NW + Walk-In Shower along East Wall */}
                  <rect x="275" y="38" width="20" height="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  <ellipse cx="285" cy="56" rx="9" ry="11" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
                  <rect x="338" y="38" width="41" height="78" fill="#f7f7f7" stroke="#9e988e" strokeWidth="1.5" />
                  <rect x="312" y="170" width="38" height="18" rx="3" fill="#18181b" fillOpacity="0.72" />
                  <text x="331" y="182" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#fbbf24" fontWeight="700">BATH A</text>
                </g>

                <g opacity={zoneOpacity('BATH-2')}>
                  {/* Dividing Wall between A and B */}
                  <line x1="382" y1="30" x2="382" y2="234" stroke="#2c3038" strokeWidth="7" />
                  <rect
                    x="385"
                    y="34"
                    width="91"
                    height="198"
                    fill="#7d7265"
                    className="cursor-pointer"
                    onClick={() => onSelectSubRoomCode?.('BATH-2')}
                  />
                  {/* Wet Room Wall + Door */}
                  <line x1="422" y1="130" x2="476" y2="130" stroke="#2c3038" strokeWidth="6" />
                  <line x1="385" y1="232" x2="412" y2="232" stroke="#2c3038" strokeWidth="6" />
                  <line x1="389" y1="130" x2="415" y2="106" stroke="#f8fafc" strokeWidth="3" />
                  {/* Double-Sink 59" Vanity along Bath B East Wall */}
                  <rect x="446" y="140" width="28" height="84" fill="#d8d6d2" stroke="#7a7e82" strokeWidth="1.5" />
                  <ellipse cx="460" cy="162" rx="7" ry="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  <ellipse cx="460" cy="202" rx="7" ry="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  {/* Full-Width Walk-In Shower across North wall + Toilet on East wall */}
                  <rect x="387" y="38" width="87" height="44" fill="#f7f7f7" stroke="#9e988e" strokeWidth="1.5" />
                  <rect x="463" y="92" width="10" height="18" fill="#ffffff" stroke="#85858b" strokeWidth="1.2" />
                  <ellipse cx="454" cy="101" rx="10" ry="8" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
                  <rect x="404" y="170" width="38" height="18" rx="3" fill="#18181b" fillOpacity="0.72" />
                  <text x="423" y="182" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#fbbf24" fontWeight="700">BATH B</text>
                </g>

                {/* Front Apartment Entry Door (East end of corridor) */}
                <rect x="594" y="160" width="9" height="48" fill="#94a3b8" />
                <text x="536" y="192" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#f8fafc" fontWeight="700">ENTRY</text>

                {/* 4 STACKED LEFT-WING BEDROOMS (Top->Bottom: F, E, D, C) */}
                {[
                  { code: 'F', y0: 34, h: 162, isCornerC: false },
                  { code: 'E', y0: 196, h: 162, isCornerC: false },
                  { code: 'D', y0: 358, h: 162, isCornerC: false },
                  { code: 'C', y0: 520, h: 166, isCornerC: true },
                ].map((br, idx) => {
                  const yEnd = br.y0 + br.h;
                  const closetY = br.isCornerC ? yEnd - 74 : br.y0;
                  const closetWingY = br.isCornerC ? yEnd - 74 : br.y0 + 74;
                  const doorY = br.isCornerC ? br.y0 + 8 : yEnd - 50;
                  const bedX = 48;
                  const bedY = br.isCornerC
                    ? br.y0 + 8
                    : br.code === 'E' && isBefore
                    ? yEnd - 72
                    : br.y0 + 8;
                  const deskX = br.isCornerC && isBefore ? 105 : 108;
                  const deskY = yEnd - 30;
                  const chairX = deskX + 22;
                  const chairY = yEnd - 44;

                  return (
                    <g
                      key={br.code}
                      opacity={zoneOpacity(br.code)}
                      className="cursor-pointer"
                      onClick={() => onSelectSubRoomCode?.(br.code)}
                    >
                      {/* Room Divider Wall below room */}
                      {idx < 3 && <line x1="40" y1={yEnd} x2="255" y2={yEnd} stroke="#2c3038" strokeWidth="6" />}

                      {/* West Exterior Window (37.5" W) */}
                      <rect x="35" y={br.y0 + 54} width="10" height="52" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.5" />

                      {/* Room C Additional South Corner Window */}
                      {br.isCornerC && (
                        <rect x="115" y="685" width="54" height="10" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.5" />
                      )}

                      {/* Open Wire-Shelf Closet Alcove (68" x 30") */}
                      <line x1="210" y1={closetWingY} x2="255" y2={closetWingY} stroke="#2c3038" strokeWidth="5" />
                      <rect x="236" y={closetY + 4} width="14" height="66" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />

                      {/* Entry Door Cutout & Swing Arc on East Spine Wall */}
                      <rect x="250" y={doorY} width="10" height="44" fill="#7d7265" />
                      <line x1="255" y1={doorY} x2="220" y2={doorY + 26} stroke="#f8fafc" strokeWidth="3" />
                      <path
                        d={`M 255 ${doorY + 42} A 38 38 0 0 1 220 ${doorY + 26}`}
                        fill="none"
                        stroke="#cbd5e1"
                        strokeWidth="1"
                        strokeDasharray="3 2"
                      />

                      {/* Full/Double Bed Frame (54.5" x 80") + Bare Navy-Blue Mattress */}
                      <rect x={bedX} y={bedY} width="98" height="68" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                      <rect x={bedX + 6} y={bedY + 4} width="88" height="60" rx="2" fill="#1e3a5f" />

                      {/* 2-Drawer Underbed Dresser */}
                      {isBefore && br.code !== 'F' ? (
                        <rect x="172" y={bedY + 6} width="26" height="24" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.4" />
                      ) : null}

                      {/* White Study Desk (48" x 24") + Coral-Red Perforated Chair */}
                      <rect x={deskX} y={deskY} width="64" height="26" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                      <rect
                        x={chairX}
                        y={chairY}
                        width="20"
                        height="16"
                        rx="4"
                        fill="#d95338"
                        stroke="#7c2d12"
                        strokeWidth="1"
                        transform={isBefore ? `rotate(-14 ${chairX + 10} ${chairY + 8})` : undefined}
                      />

                      {/* Room Code Tag */}
                      <rect x="148" y={br.y0 + 70} width="54" height="20" rx="4" fill="#18181b" fillOpacity="0.82" />
                      <text x="175" y={br.y0 + 83} textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#fbbf24" fontWeight="700">
                        ROOM {br.code}
                      </text>
                    </g>
                  );
                })}

                {/* COMMON SPACE: SINGLE STRAIGHT KITCHEN ROW (DISHWASHER + SINK + STOVE + OVER-RANGE MICROWAVE) + DINING + LIVING */}
                <g opacity={zoneOpacity('COMMON')} className="cursor-pointer" onClick={() => onSelectSubRoomCode?.('COMMON')}>
                  {/* Backing Wall behind Stove + Over-Range Microwave */}
                  <line x1="406" y1="292" x2="478" y2="292" stroke="#2c3038" strokeWidth="6" />
                  {/* Continuous Straight Granite Row: Dishwasher + Double Sink + Mid Cab + 30" Electric Stove + East Cab */}
                  <rect x="316" y="294" width="98" height="40" fill="#8e8a83" stroke="#52525b" strokeWidth="1.5" />
                  {/* Dishwasher divider */}
                  <line x1="348" y1="294" x2="348" y2="334" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="3 2" />
                  {/* Double Stainless Sink */}
                  <rect x="354" y="302" width="42" height="24" rx="2" fill="#e2e8f0" stroke="#64748b" strokeWidth="1.5" />
                  <rect x="358" y="305" width="15" height="18" fill="#475569" />
                  <rect x="377" y="305" width="15" height="18" fill="#475569" />
                  {/* 4-Burner Stove IN THE SAME ROW facing South */}
                  <rect x="414" y="294" width="44" height="40" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
                  <circle cx="426" cy="306" r="5" fill="#1e293b" />
                  <circle cx="446" cy="306" r="5" fill="#1e293b" />
                  <circle cx="426" cy="322" r="5" fill="#1e293b" />
                  <circle cx="446" cy="322" r="5" fill="#1e293b" />
                  {/* Dashed Over-Range Microwave & Upper Cabinet outline above Stove */}
                  <rect x="415" y="295" width="42" height="18" fill="none" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="3 2" />
                  {/* East 12" Granite Counter next to Stove */}
                  <rect x="458" y="294" width="18" height="40" fill="#8e8a83" stroke="#52525b" strokeWidth="1.5" />
                  {/* 3 Green Pendants */}
                  <circle cx="332" cy="314" r="4.5" fill="#10b981" stroke="#065f46" strokeWidth="1.2" />
                  <circle cx="375" cy="314" r="4.5" fill="#10b981" stroke="#065f46" strokeWidth="1.2" />
                  <circle cx="404" cy="314" r="4.5" fill="#10b981" stroke="#065f46" strokeWidth="1.2" />

                  {/* White Fridge + South Alcove Partition Wing Wall */}
                  <rect x="434" y="388" width="40" height="40" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                  <line x1="424" y1="432" x2="478" y2="432" stroke="#2c3038" strokeWidth="6" />

                  {/* Dining Table (48.5" x 30") + 4 Coral-Red Chairs */}
                  <g transform={isBefore ? 'translate(-12, 4)' : 'translate(4, 0)'}>
                    <rect x="344" y="468" width="76" height="46" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
                    <rect x="356" y="450" width="18" height="14" rx="3" fill="#d95338" />
                    <rect x="392" y="450" width="18" height="14" rx="3" fill="#d95338" />
                    <rect x="356" y="518" width="18" height="14" rx="3" fill="#d95338" />
                    <rect x="392" y="518" width="18" height="14" rx="3" fill="#d95338" />
                  </g>

                  {/* Living Room South Double Window (74.5" W) */}
                  <rect x="315" y="685" width="108" height="10" fill="#e0f2fe" stroke="#64748b" strokeWidth="1.5" />

                  {/* Charcoal 3-Seat Sofa (75" x 32.5") */}
                  <g transform={isBefore ? 'translate(14, 0)' : 'translate(0, 0)'}>
                    <rect x="308" y="628" width="114" height="50" rx="5" fill="#334155" stroke="#1e293b" strokeWidth="1.8" />
                    <rect x="308" y="664" width="114" height="14" rx="3" fill="#1e293b" />
                  </g>

                  {/* White Coffee Table (33.75" x 21.75") */}
                  <rect x="338" y="582" width="54" height="34" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />

                  {/* White Rolling Media/TV Stand (59.5" x 17.75" - NO TV!) */}
                  <rect x="448" y="560" width="24" height="90" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.6" />

                  <rect x="312" y="255" width="96" height="20" rx="4" fill="#18181b" fillOpacity="0.82" />
                  <text x="360" y="268" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#fbbf24" fontWeight="700">
                    KITCHEN / LIVING
                  </text>
                </g>
              </svg>
            ) : (
              /* Fallback generic SVG for 1BR / 2BR / Sail / Surf suites */
              <svg
                viewBox="0 0 680 420"
                className="w-full h-auto select-none"
                style={{
                  transform: isMirrored ? 'scaleX(-1)' : undefined,
                }}
              >
                <rect x="30" y="24" width="620" height="372" fill="#f7f5f0" stroke="#2c3038" strokeWidth="4" />
                <rect x="44" y="38" width="592" height="344" fill="#7d7265" />
                {Array.from({ length: 16 }).map((_, idx) => (
                  <line key={idx} x1="44" y1={56 + idx * 21} x2="636" y2={56 + idx * 21} stroke="#61584d" strokeWidth="1" opacity="0.5" />
                ))}
                <g>
                  <rect x="245" y="24" width="130" height="14" fill="#e2eff5" stroke="#b8c4c9" strokeWidth="2" />
                  {room.hasCouch && (
                    <g>
                      <rect x="250" y="155" width="118" height="44" rx="4" fill="#334155" stroke="#1e293b" strokeWidth="1.5" />
                      <rect x="276" y="106" width="64" height="30" rx="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                      <rect x="270" y="42" width="76" height="20" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                    </g>
                  )}
                </g>
                <g>
                  <rect x="195" y="38" width="10" height="170" fill="#f7f5f0" />
                  <rect x="44" y="200" width="161" height="10" fill="#f7f5f0" />
                  <rect x="52" y="46" width="64" height="90" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                  <rect x="56" y="51" width="56" height="80" rx="2" fill="#1e3a5f" />
                  <rect x="128" y="44" width="56" height="24" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />
                  <rect x="146" y="70" width="20" height="15" rx="4" fill="#d95338" />
                </g>
                {bedrooms.length >= 2 && (
                  <g>
                    <rect x="415" y="38" width="10" height="170" fill="#f7f5f0" />
                    <rect x="415" y="200" width="221" height="10" fill="#f7f5f0" />
                    <rect x="558" y="46" width="66" height="90" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" />
                    <rect x="562" y="51" width="58" height="80" rx="2" fill="#1e3a5f" />
                  </g>
                )}
                <rect x="425" y="245" width="211" height="137" fill="#cbc2b6" stroke="#f7f5f0" strokeWidth="8" />
                <rect x="275" y="378" width="58" height="16" fill="#9e9b95" />
              </svg>
            )}
          </div>
        )}

        {/* Live Overlay Badges & CAD/3D Downloads */}
        <div className="mt-3 w-full max-w-[740px] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#525252]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded bg-[#ded9d0] text-[#171717] font-semibold">
              Bedrooms: {bedrooms.map((b) => b.code).join(', ') || 'Studio'}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#ded9d0] text-[#171717]">
              {isApartment ? 'Sand Full Bed (54.5"×80")' : 'Sail/Surf Twin XL (36"×80")'}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#ded9d0] text-[#171717]">
              {bathrooms.length} Baths • {room.hasCouch ? 'Charcoal Sofa' : 'No Couch'}
            </span>
          </div>

          {hasVerified1101Renders ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href="/renders/sand-1101/1101.png"
                download="1101.png"
                className="px-2 py-0.5 rounded bg-[#18181b] text-[#f59e0b] hover:bg-[#27272a]"
              >
                ↓ 1101.png
              </a>
              <a
                href="/renders/sand-1101/Sand_1101_Clean.glb"
                download="Sand_1101_Clean.glb"
                className="px-2 py-0.5 rounded bg-[#18181b] text-[#ededed] hover:bg-[#27272a]"
              >
                ↓ .GLB 3D
              </a>
              <a
                href="/renders/sand-1101/Sand_1101_2D_Blueprint.dxf"
                download="Sand_1101_2D_Blueprint.dxf"
                className="px-2 py-0.5 rounded bg-[#18181b] text-[#ededed] hover:bg-[#27272a]"
              >
                ↓ .DXF CAD
              </a>
            </div>
          ) : (
            <span className="text-[#525252]">
              Common: {livingMetrics.lenFt}' × {livingMetrics.widFt}' ({livingMetrics.areaSqFt} sq ft)
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
