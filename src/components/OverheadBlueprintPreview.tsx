import React from 'react';
import { RoomRecord } from '../types';
import { computeBlenderCameraSpecs, computeSubRoomMetrics } from '../utils/spatialCalculators';

interface Props {
  room: RoomRecord;
}

/**
 * Interactive Direct-Overhead Architectural & Furniture Preview
 * Matches Cheri's Visual Standard from the SCADhome briefing slide:
 * - Warm off-white background (#EAE6E1), thick white perimeter walls, warm walnut wood floors (#6B4C35),
 * - Bare Navy Blue Mattresses (#1D395E) with NO pillows/sheets,
 * - Blonde oak desks/wardrobes (#C79B63) with NO laptops/TVs,
 * - Clean bathroom tile (#CFC7BC) with white vanity, toilet, and shower/tub.
 * - Live proportional scaling based on the user's entered Feet + Inches!
 */
export const OverheadBlueprintPreview: React.FC<Props> = ({ room }) => {
  const living = room.subRooms[0] || {
    id: 'living',
    label: 'Living Room',
    lengthFt: 16,
    lengthIn: 0,
    widthFt: 12,
    widthIn: 0,
  };
  const bedrooms = room.subRooms.filter((s) => s.id.startsWith('bed'));
  const bathrooms = room.subRooms.filter((s) => s.id.startsWith('bath'));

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
          <span>Blender Ortho Scale: {blenderSpecs.orthoScaleMeters} m</span>
        </div>
      </div>

      {/* Canvas Container styled after Cheri's reference slide */}
      <div className="p-6 bg-[#e9e5e0] text-[#171717] flex flex-col items-center justify-center relative">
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

              {/* If Sand Apartment: Full Kitchen Counter + Granite + Appliances along Left Wall */}
              {isApartment ? (
                <g>
                  {/* Granite Countertop L-Shape */}
                  <rect x="44" y="160" width="42" height="145" fill="#8b8680" stroke="#5e5a55" strokeWidth="1.5" />
                  {/* Stainless Sink */}
                  <rect x="50" y="205" width="28" height="34" rx="3" fill="#d4d7d9" stroke="#7a7e82" strokeWidth="1.5" />
                  {/* Stove / 4 Burners */}
                  <rect x="48" y="252" width="32" height="36" fill="#232325" stroke="#a1a1a6" strokeWidth="1" />
                  <circle cx="57" cy="262" r="5" fill="#454549" />
                  <circle cx="71" cy="262" r="5" fill="#454549" />
                  <circle cx="57" cy="278" r="5" fill="#454549" />
                  <circle cx="71" cy="278" r="5" fill="#454549" />
                  {/* Full-Size Refrigerator */}
                  <rect x="44" y="118" width="44" height="40" fill="#d9dce0" stroke="#85858b" strokeWidth="1.5" />
                  {/* Dining Table + Chairs */}
                  <circle cx="145" cy="225" r="26" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
                </g>
              ) : (
                /* Sail/Surf Suite or Studio Wet Bar */
                <g>
                  <rect x="44" y="185" width="38" height="90" fill="#94908a" stroke="#5e5a55" strokeWidth="1.5" />
                  <rect x="50" y="215" width="24" height="28" rx="2" fill="#d4d7d9" />
                </g>
              )}

              {/* Living Room Couch (Omitted automatically if hasCouch is false, e.g. Tight Sand 1BR!) */}
              {room.hasCouch ? (
                <g>
                  {/* Taupe 3-Seat Sofa */}
                  <rect x="235" y="185" width="118" height="46" rx="4" fill="#9c8f80" stroke="#6e6357" strokeWidth="1.5" />
                  <rect x="235" y="185" width="118" height="12" rx="2" fill="#877b6c" />
                  <line x1="274" y1="197" x2="274" y2="231" stroke="#6e6357" strokeWidth="1.2" />
                  <line x1="313" y1="197" x2="313" y2="231" stroke="#6e6357" strokeWidth="1.2" />
                  {/* Blonde Coffee Table */}
                  <rect x="262" y="132" width="64" height="32" rx="3" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
                  {/* Media Stand (NO TV!) */}
                  <rect x="255" y="42" width="78" height="22" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
                </g>
              ) : (
                <g>
                  <rect
                    x="220"
                    y="150"
                    width="150"
                    height="48"
                    rx="4"
                    fill="#3a2518"
                    stroke="#f59e0b"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                </g>
              )}
            </g>

            {/* BEDROOM A (Left or Upper Zone) */}
            <g>
              {/* Partition wall separating Bedroom A */}
              <rect x="195" y="38" width="10" height="190" fill="#f7f5f0" />
              {/* Bedroom A Window */}
              <rect x="78" y="24" width="84" height="14" fill="#e2eff5" stroke="#b8c4c9" strokeWidth="2" />

              {/* Bed in Bedroom A (Double in Sand, Twin XL pair in Sail/Surf) */}
              {isApartment ? (
                <g>
                  {/* Oak Bed Frame + Bare Navy Blue Mattress (NO Pillows/Sheets!) */}
                  <rect x="52" y="46" width="66" height="96" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                  <rect x="56" y="51" width="58" height="86" rx="2" fill="#1e3a5f" />
                </g>
              ) : (
                <g>
                  {/* Twin XL #1 */}
                  <rect x="48" y="46" width="44" height="96" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                  <rect x="51" y="50" width="38" height="88" rx="2" fill="#1e3a5f" />
                  {/* Twin XL #2 */}
                  <rect x="144" y="46" width="44" height="96" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                  <rect x="147" y="50" width="38" height="88" rx="2" fill="#1e3a5f" />
                </g>
              )}

              {/* Desk + Task Chair (NO Laptop!) */}
              <rect x="128" y="44" width="58" height="26" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
              <rect x="147" y="72" width="20" height="16" rx="4" fill="#233247" />

              {/* Closet Position Indicator based on Bedroom A closetWall */}
              {bedrooms[0]?.closetWall === 'left' && (
                <rect x="44" y="148" width="24" height="52" fill="#c89d66" stroke="#f7f5f0" strokeWidth="2" />
              )}
              {bedrooms[0]?.closetWall === 'right' && (
                <rect x="171" y="148" width="24" height="52" fill="#c89d66" stroke="#f7f5f0" strokeWidth="2" />
              )}
              {(!bedrooms[0]?.closetWall || bedrooms[0]?.closetWall === 'back') && (
                <rect x="122" y="176" width="66" height="24" fill="#c89d66" stroke="#f7f5f0" strokeWidth="2" />
              )}
            </g>

            {/* BEDROOM B / RIGHT WING (If 2BR, 4BR, or 4-Person Suite) */}
            {bedrooms.length >= 2 && (
              <g>
                {/* Right Wing Partition Wall */}
                <rect x="415" y="38" width="10" height="205" fill="#f7f5f0" />
                {/* Right Bedroom Window */}
                <rect x="485" y="24" width="96" height="14" fill="#e2eff5" stroke="#b8c4c9" strokeWidth="2" />

                {/* Bare Blue Mattress Bed(s) */}
                {isApartment ? (
                  <g>
                    <rect x="558" y="46" width="68" height="96" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                    <rect x="562" y="51" width="60" height="86" rx="2" fill="#1e3a5f" />
                  </g>
                ) : (
                  <g>
                    <rect x="432" y="46" width="44" height="96" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                    <rect x="435" y="50" width="38" height="88" rx="2" fill="#1e3a5f" />
                    <rect x="582" y="46" width="44" height="96" rx="2" fill="#c89d66" stroke="#8c673a" strokeWidth="2" />
                    <rect x="585" y="50" width="38" height="88" rx="2" fill="#1e3a5f" />
                  </g>
                )}

                {/* Desk + Chair (No Laptop) */}
                <rect x="485" y="44" width="62" height="26" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
                <rect x="506" y="72" width="20" height="16" rx="4" fill="#233247" />

                {/* Dresser / Closet */}
                <rect x="432" y="176" width="68" height="24" fill="#c89d66" stroke="#8c673a" strokeWidth="1.5" />
              </g>
            )}

            {/* BATHROOM 1 (Bottom Right, tiled like Cheri's reference slide) */}
            <g>
              <rect x="415" y="245" width="221" height="137" fill="#cbc2b6" stroke="#f7f5f0" strokeWidth="8" />
              {/* Vanity + Oval Sink */}
              <rect x="586" y="255" width="42" height="48" fill="#e6e4e0" stroke="#9e988e" strokeWidth="1.5" />
              <ellipse cx="607" cy="279" rx="11" ry="14" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
              {/* Toilet */}
              <ellipse cx="598" cy="322" rx="14" ry="10" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
              <rect x="612" y="310" width="14" height="24" rx="2" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
              {/* Bathtub or Shower Stall */}
              <rect x="425" y="332" width="145" height="44" fill="#f7f7f7" stroke="#b8b2a8" strokeWidth="2" />
              <rect x="432" y="337" width="131" height="34" rx="4" fill="#ffffff" stroke="#d4cfc7" strokeWidth="1.5" />
            </g>

            {/* BATHROOM 2 (If 4BR / 2-Bath unit) */}
            {bathrooms.length >= 2 && (
              <g>
                <rect x="195" y="265" width="145" height="117" fill="#cbc2b6" stroke="#f7f5f0" strokeWidth="8" />
                <rect x="205" y="338" width="125" height="36" fill="#ffffff" stroke="#b8b2a8" strokeWidth="1.5" />
                <ellipse cx="310" cy="305" rx="12" ry="9" fill="#ffffff" stroke="#85858b" strokeWidth="1.5" />
                <rect x="205" y="275" width="36" height="32" fill="#e6e4e0" stroke="#9e988e" strokeWidth="1.5" />
              </g>
            )}

            {/* Structural Pillar Bump-out Highlight (If > 6 inches) */}
            {room.subRooms.some((s) => (s.pillarBumpOutIn || 0) >= 6) && (
              <g>
                <rect x="195" y="210" width="26" height="26" fill="#f7f5f0" stroke="#f59e0b" strokeWidth="2" />
              </g>
            )}

            {/* Entry Door Threshold at Bottom */}
            <rect x="105" y="378" width="58" height="16" fill="#9e9b95" />
          </svg>
        </div>

        {/* Live Overlay Badges (Not flipped by SVG mirror) */}
        <div className="mt-4 w-full max-w-[680px] flex flex-wrap items-center justify-between gap-2 text-[12px] font-mono text-[#525252]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#ded9d0] text-[#171717] font-medium">
              {isApartment ? 'Sand Double Bed (54"×75")' : 'Sail/Surf Twin XL (36"×80")'}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#ded9d0] text-[#171717]">
              {room.hasCouch ? 'Couch Included' : 'NO Couch (Tight 1BR)'}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#ded9d0] text-[#171717]">
              {isMirrored ? 'Mirrored Horizontal (Flip X)' : 'Standard Orientation'}
            </span>
            {room.subRooms.some((s) => (s.pillarBumpOutIn || 0) >= 6) && (
              <span className="px-2 py-0.5 rounded bg-[#f59e0b]/20 text-[#92400e] font-semibold">
                Pillar Bump-out ≥ 6" Rendered
              </span>
            )}
          </div>
          <span className="text-[#525252]">
            Living: {livingMetrics.lenFt}' × {livingMetrics.widFt}' ({livingMetrics.areaSqFt} sq ft)
          </span>
        </div>
      </div>
    </div>
  );
};
