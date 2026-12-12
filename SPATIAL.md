# Campus Memory

Campus Memory is the spatial layer inside Victory Village Suite. It reads the suite’s room records, building metadata, and flags saved on this device. It does not replace the Pad, the room directory, measurements, or floor boards.

Codebase Memory indexes this repository for development. Campus Memory indexes the community the site serves. They stay separate. The production site does not run the codebase-memory daemon.

## Where it attaches

- Navigation: the Campus item in the suite header opens `#spatial`.
- Surface: `src/spatial/SpatialHome.tsx`, loaded only on that tab.
- Records: `RoomRecord` from the existing room list, plus `BUILDINGS` in `src/data/victoryVillageData.ts`.
- Flags: `vv-room-extras-v1`, the same store the board canvas uses.
- Layout: `vv-spatial-campus-v1` and `vv-spatial-galaxy-v1` store dragged positions only.

Dragging a hall or a graph node writes a workspace layout. It does not change an address, a floor, or a room record. Reset layout clears those two keys.

## Graph

`buildGraph` in `src/spatial/graph.ts` builds entities and edges in memory. Room entities use the room id (`sand-1101`). They are references, not copies of measurements.

| Entity | Id | Source |
| --- | --- | --- |
| Community | `community:victory-village` | This campus |
| Building | `building:sand` `building:sail` `building:surf` | `BUILDINGS` plus a live unit count |
| Floor | `floor:sand:1` | `BUILDINGS[id].floors` and rooms on that floor |
| Room | `sand-1101` | `RoomRecord` |
| Document | `doc:floor-plans`, `doc:scad:sand`, `doc:measurements`, `doc:starrez`, `doc:furniture`, `doc:rooms` | Links that already exist |
| Responsibility | `duty:sand:unvisited`, `flag:sand-1101:…` | Status counts, and unresolved flags |

Edges in use:

- `contains` — community to building, building to floor, floor to room
- `applies_to` — a document to a building or the community
- `documented_by` — a building or the community to a document
- `assigned_to` — a status duty or a flag to a building
- `related_to` — a flag to its room

`located_in`, `maintained_by`, `requires`, and `scheduled_at` are reserved in the type so another community or a work-order source can use them later. This pass does not invent those edges.

Another community would be another community node with its own buildings. The shell does not need a second app.

## How the modes stay in sync

One `selection` id is shared.

- Campus selects a building block. Isolate hides the other halls.
- Exploded opens the selected building’s floor plates and can select a unit.
- Galaxy draws every non-room entity, and draws units only for the selected floor. The camera fits the selection, the two levels above it, and the next level of children, so a floor stays readable. Documents and duties join that frame when the selected entity points at them. Selecting another unit on the same floor keeps the frame and highlights the unit. Zoom out to see the other halls.
- Knowledge and Operations select the same documents and duties.
- The inspector reads that id. Changing mode does not clear it.

Search uses the existing `matchRooms` helper, then selects the entity.

## What this pass does not do

- No orbit camera on the campus canvas. Campus blocks stay placeholder massing and are labeled as such. A photoreal walkthrough is a separate overlay. It loads Spark only after View Photoreal is pressed, and a failed splat leaves the floor plan and the room record in place.
- three.js native `GaussianSplat` is not used. It needs WebGPU, which would drop phones. Spark renders with WebGL2.
- No login. The suite has none, and this layer does not add resident files.
- No second work-order database. Operations reads current field status and saved flags.
- The progress tracker in `src/spatial/progress.ts` is the status of this layer. Update an item when the behavior it names is actually present.

## Tracker

Open Tracker in the Campus Memory bar. The percentage is the share of tracker rows marked done. In progress counts as half. Not started counts as zero.

The Photoreal row counts real capture links against the units in the loaded room list. The Spark butterfly on Sand 1101 is a demo and is not counted as a capture.

## Photoreal captures

A splat is a link on a room id. It is not a field on the room record, and it is not copied into `/api/state`.

1. Capture an approved room, common area, or exterior with Polycam, Luma, Scaniverse, or a similar scan.
2. Export `.spz` when the tool offers it. `.ply` and `.ksplat` also load. `.sog`, `.rad`, `.splat`, and `.zip` are accepted by the link check.
3. Upload the file somewhere that serves it over `https`. A same-origin path such as `/captures/sand-1101.spz` is also accepted. `http`, page scripts, and links with a username are rejected.
4. In Campus Memory, select the unit. Under Photoreal, paste the link and choose Link capture. The link is stored on this device under `vv-suite-splats-v1`.
5. View Photoreal opens the walkthrough. Orbit to look around. Close, or press Escape, to return to the campus canvas.

Sand 1101 ships with a labeled demo, the public Spark butterfly, so the viewer can be tried before a real capture exists. Linking a capture for that unit replaces the demo on this device. Remove capture link brings the demo back. Other units show View Photoreal only after a capture is linked.

The suite has no login. A splat loads only when its room id is already in the room list the page loaded. Phones use a lower splat level of detail and a pixel ratio of 1.
