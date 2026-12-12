import { ARCHETYPE_CATALOG, BUILDINGS } from '../data/victoryVillageData';
import type { RoomExtras } from '../canvas/roomExtras';
import { FLAG_LABEL } from '../canvas/roomExtras';
import type { BuildingId, RoomRecord, RoomStatus } from '../types';
import type { Relation, SpatialEdge, SpatialEntity, SpatialGraph } from './types';

export const COMMUNITY_ID = 'community:victory-village';

export const STATUS_LABEL: Record<RoomStatus, string> = {
  unvisited: 'To do',
  occupied_skip: "Can't enter",
  measured: 'Measured',
  cloned_archetype: 'Copy',
  rendered_uploaded: '3D done',
};

export const STATUS_COLOR: Record<RoomStatus, string> = {
  unvisited: '#8a8a90',
  occupied_skip: '#f07178',
  measured: '#f7931a',
  cloned_archetype: '#f7931a',
  rendered_uploaded: '#4cc38a',
};

export const BUILDING_COLOR: Record<BuildingId, string> = {
  sand: '#c4a574',
  sail: '#7eb0c9',
  surf: '#6fbfa8',
};

const BUILDING_ORDER: BuildingId[] = ['sand', 'sail', 'surf'];

export function shortBuilding(id: BuildingId): string {
  if (id === 'sand') return 'Sand';
  if (id === 'sail') return 'Sail';
  return 'Surf';
}

export function ancestorIds(graph: SpatialGraph, id: string): string[] {
  const out: string[] = [];
  const guard = new Set<string>();
  let cur = graph.byId.get(id);
  while (cur && !guard.has(cur.id)) {
    guard.add(cur.id);
    out.push(cur.id);
    cur = cur.parentId ? graph.byId.get(cur.parentId) : undefined;
  }
  return out;
}

function edge(edges: SpatialEdge[], from: string, to: string, type: Relation) {
  edges.push({ id: `${type}:${from}>${to}`, from, to, type });
}

/**
 * Build the property graph from the suite's room records, building metadata,
 * and flags already saved on this device. Positions are not stored here.
 */
export function buildGraph(
  rooms: RoomRecord[],
  extras: Record<string, RoomExtras>,
  oneDriveUrl: string,
): SpatialGraph {
  const entities: SpatialEntity[] = [];
  const edges: SpatialEdge[] = [];

  entities.push({
    id: COMMUNITY_ID,
    kind: 'community',
    label: 'Victory Village',
    summary: 'Sand, Sail, and Surf on Victory Drive. This map reads the suite’s room records. It does not replace them.',
  });

  for (const id of BUILDING_ORDER) {
    const meta = BUILDINGS[id];
    const bid = `building:${id}`;
    const units = rooms.filter((room) => room.building === id);
    const name = shortBuilding(id);
    entities.push({
      id: bid,
      kind: 'building',
      label: name,
      summary: `${meta.address}. ${units.length} units in the suite records across ${meta.floors} floors. The campus block is placeholder massing, not a measured model.`,
      parentId: COMMUNITY_ID,
      buildingId: id,
      placeholder: true,
      count: units.length,
    });
    edge(edges, COMMUNITY_ID, bid, 'contains');

    for (let floor = 1; floor <= meta.floors; floor += 1) {
      const fid = `floor:${id}:${floor}`;
      const onFloor = units.filter((room) => room.floor === floor);
      entities.push({
        id: fid,
        kind: 'floor',
        label: `${name} floor ${floor}`,
        summary: `${onFloor.length} units on this floor in the suite records. The plate in Exploded view is a diagram, not a surveyed plan.`,
        parentId: bid,
        buildingId: id,
        floor,
        placeholder: true,
        count: onFloor.length,
      });
      edge(edges, bid, fid, 'contains');

      for (const room of onFloor) {
        const arch = ARCHETYPE_CATALOG[room.archetype];
        entities.push({
          id: room.id,
          kind: 'room',
          label: `${name} ${room.roomNumber}`,
          summary: arch ? `${arch.title}. ${arch.occupancyBeds} beds.` : room.archetype,
          parentId: fid,
          buildingId: id,
          floor,
          roomId: room.id,
          status: room.status,
          beds: arch?.occupancyBeds,
        });
        edge(edges, fid, room.id, 'contains');
      }
    }

    const docId = `doc:scad:${id}`;
    entities.push({
      id: docId,
      kind: 'document',
      label: `${meta.name} on scad.edu`,
      summary: 'Public building page. Opens outside the suite.',
      href: meta.scadUrl,
      buildingId: id,
    });
    edge(edges, docId, bid, 'applies_to');
    edge(edges, bid, docId, 'documented_by');
  }

  const shared: SpatialEntity[] = [
    {
      id: 'doc:floor-plans',
      kind: 'document',
      label: 'Residence hall floor plans',
      summary: 'OneDrive folder already linked from the suite. The files stay in OneDrive.',
      href: oneDriveUrl,
    },
    {
      id: 'doc:measurements',
      kind: 'document',
      label: 'Measurements',
      summary: 'Opens the suite’s field calculator.',
      href: '#measurements',
    },
    {
      id: 'doc:starrez',
      kind: 'document',
      label: 'StarRez file names',
      summary: 'Opens the suite’s file-name list.',
      href: '#starrez',
    },
    {
      id: 'doc:furniture',
      kind: 'document',
      label: 'Furniture and math',
      summary: 'Opens the suite’s furniture catalog.',
      href: '#furniture',
    },
    {
      id: 'doc:rooms',
      kind: 'document',
      label: 'Room records',
      summary: 'Opens the suite’s room directory.',
      href: '#rooms',
    },
  ];
  for (const doc of shared) {
    entities.push(doc);
    edge(edges, doc.id, COMMUNITY_ID, 'applies_to');
    edge(edges, COMMUNITY_ID, doc.id, 'documented_by');
  }

  const statuses: RoomStatus[] = ['unvisited', 'occupied_skip', 'measured', 'cloned_archetype', 'rendered_uploaded'];
  for (const id of BUILDING_ORDER) {
    for (const status of statuses) {
      const count = rooms.filter((room) => room.building === id && room.status === status).length;
      if (!count) continue;
      const dutyId = `duty:${id}:${status}`;
      entities.push({
        id: dutyId,
        kind: 'responsibility',
        label: `${shortBuilding(id)} · ${STATUS_LABEL[status]}`,
        summary: `${count} units are marked ${STATUS_LABEL[status]} in the room records.`,
        buildingId: id,
        status,
        count,
      });
      edge(edges, dutyId, `building:${id}`, 'assigned_to');
    }
  }

  for (const [roomId, extra] of Object.entries(extras)) {
    const room = rooms.find((item) => item.id === roomId);
    if (!room) continue;
    for (const flag of extra.flags || []) {
      if (flag.resolvedAt) continue;
      const fid = `flag:${roomId}:${flag.id}`;
      entities.push({
        id: fid,
        kind: 'responsibility',
        label: `${FLAG_LABEL[flag.kind]} · ${shortBuilding(room.building)} ${room.roomNumber}`,
        summary: flag.note || 'Flag saved on this device.',
        parentId: roomId,
        buildingId: room.building,
        floor: room.floor,
        roomId,
      });
      edge(edges, fid, roomId, 'related_to');
      edge(edges, fid, `building:${room.building}`, 'assigned_to');
    }
  }

  return { entities, edges, byId: new Map(entities.map((entity) => [entity.id, entity])) };
}

/** Nodes drawn in Galaxy. Units stay off the map until their floor or unit is selected. */
export function galaxyIds(graph: SpatialGraph, selection: string): Set<string> {
  const ids = new Set<string>();
  for (const entity of graph.entities) {
    if (entity.kind !== 'room') ids.add(entity.id);
  }
  const selected = graph.byId.get(selection);
  let floorId = '';
  if (selected?.kind === 'room') floorId = selected.parentId || '';
  if (selected?.kind === 'floor') floorId = selected.id;
  if (floorId) {
    for (const entity of graph.entities) {
      if (entity.kind === 'room' && entity.parentId === floorId) ids.add(entity.id);
    }
  }
  for (const id of ancestorIds(graph, selection)) ids.add(id);
  if (selected) ids.add(selected.id);
  return ids;
}
