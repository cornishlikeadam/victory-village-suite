import type { BuildingId, RoomStatus } from '../types';

/** A residential entity. Room rows point at RoomRecord ids. They are not a second copy of the room. */
export type EntityKind = 'community' | 'building' | 'floor' | 'room' | 'document' | 'responsibility';

export type Relation =
  | 'contains'
  | 'located_in'
  | 'applies_to'
  | 'assigned_to'
  | 'maintained_by'
  | 'related_to'
  | 'requires'
  | 'scheduled_at'
  | 'documented_by';

export type SpatialMode = 'campus' | 'galaxy' | 'exploded' | 'knowledge' | 'operations';

export interface SpatialEntity {
  id: string;
  kind: EntityKind;
  label: string;
  summary: string;
  parentId?: string;
  buildingId?: BuildingId;
  floor?: number;
  roomId?: string;
  status?: RoomStatus;
  beds?: number;
  href?: string;
  /** True when the picture is a diagram, not a surveyed model. */
  placeholder?: boolean;
  count?: number;
}

export interface SpatialEdge {
  id: string;
  from: string;
  to: string;
  type: Relation;
}

export interface SpatialGraph {
  entities: SpatialEntity[];
  edges: SpatialEdge[];
  byId: Map<string, SpatialEntity>;
}

export interface Point {
  x: number;
  y: number;
}
