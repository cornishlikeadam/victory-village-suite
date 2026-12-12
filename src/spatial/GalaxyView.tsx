import { useEffect, useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { BUILDING_COLOR, galaxyIds } from './graph';
import type { Point, SpatialEntity, SpatialGraph } from './types';

const KIND_X = [0, 220, 440, 660, 1520, 1760];

function homeFor(kind: SpatialEntity['kind'], slot: number): Point {
  if (kind === 'room') return { x: 660 + (slot % 4) * 196, y: Math.floor(slot / 4) * 72 };
  const column = ['community', 'building', 'floor', 'room', 'document', 'responsibility'].indexOf(kind);
  return { x: KIND_X[column] || 0, y: slot * 84 };
}

function frameIds(graph: SpatialGraph, selection: string, visible: Set<string>): string[] {
  const ids = new Set<string>([selection]);
  const selected = graph.byId.get(selection);
  let hop = selected;
  for (let step = 0; step < 2 && hop?.parentId; step += 1) {
    const parent = graph.byId.get(hop.parentId);
    if (!parent) break;
    ids.add(parent.id);
    hop = parent;
  }
  const childOf = selected?.kind === 'room' ? selected.parentId : selected?.id;
  if (selected && childOf && selected.kind !== 'document' && selected.kind !== 'responsibility') {
    for (const entity of graph.entities) {
      if (entity.parentId === childOf) ids.add(entity.id);
    }
  }
  for (const edge of graph.edges) {
    if (edge.type === 'contains') continue;
    if (edge.from === selection || edge.to === selection) {
      ids.add(edge.from);
      ids.add(edge.to);
    }
  }
  return [...ids].filter((id) => visible.has(id)).sort();
}

const KIND_COLOR: Record<SpatialEntity['kind'], string> = {
  community: '#f7931a',
  building: '#c4a574',
  floor: '#8a8a90',
  room: '#ededed',
  document: '#d7c4a3',
  responsibility: '#7eb0c9',
};

const EDGE_COLOR: Record<string, string> = {
  contains: '#3c4a44',
  applies_to: '#f7931a',
  assigned_to: '#7eb0c9',
  related_to: '#c4a574',
  documented_by: '#d7c4a3',
};

function EntityNode({ data }: NodeProps<Node<{ entity: SpatialEntity; active: boolean; photoreal?: boolean }>>) {
  const entity = data.entity;
  const color = entity.buildingId ? BUILDING_COLOR[entity.buildingId] : KIND_COLOR[entity.kind];
  return (
    <div className={`vv-os-node ${data.active ? 'is-on' : ''}`} style={{ borderColor: color }}>
      <Handle type="target" position={Position.Left} />
      <small>{entity.kind}</small>
      <strong>
        {entity.label}
        {data.photoreal && <i className="vv-os-splat-dot" title="Photoreal link" />}
      </strong>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const nodeTypes = { entity: EntityNode };

function GalaxyCanvas(props: {
  graph: SpatialGraph;
  selection: string;
  positions: Record<string, Point>;
  splatIds: ReadonlySet<string>;
  onSelect: (id: string) => void;
  onMove: (id: string, point: Point) => void;
}) {
  const flow = useReactFlow();
  const ready = useNodesInitialized();
  const visible = useMemo(() => galaxyIds(props.graph, props.selection), [props.graph, props.selection]);
  const nodes = useMemo<Node[]>(() => {
    const counters: Record<string, number> = {};
    const list: Node[] = [];
    for (const entity of props.graph.entities) {
      if (!visible.has(entity.id)) continue;
      const slot = counters[entity.kind] || 0;
      counters[entity.kind] = slot + 1;
      const home = homeFor(entity.kind, slot);
      list.push({
        id: entity.id,
        type: 'entity',
        position: props.positions[entity.id] || home,
        initialWidth: 180,
        initialHeight: 58,
        data: { entity, active: entity.id === props.selection, photoreal: props.splatIds.has(entity.id) },
      });
    }
    return list;
  }, [props.graph, props.positions, props.selection, props.splatIds, visible]);

  const edges = useMemo<Edge[]>(() => props.graph.edges
    .filter((item) => visible.has(item.from) && visible.has(item.to))
    .map((item) => ({
      id: item.id,
      source: item.from,
      target: item.to,
      style: { stroke: EDGE_COLOR[item.type] || '#3c4a44' },
    })), [props.graph, visible]);

  const frameKey = useMemo(
    () => frameIds(props.graph, props.selection, visible).join('|'),
    [props.graph, props.selection, visible],
  );

  useEffect(() => {
    if (!frameKey) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cancelled = false;
    let attempts = 0;
    const run = () => {
      if (cancelled || attempts > 12) return;
      attempts += 1;
      const bounds = flow.getNodesBounds(frameKey.split('|'));
      if (bounds.width < 8 || bounds.height < 8) {
        window.requestAnimationFrame(run);
        return;
      }
      void flow.fitBounds(bounds, { padding: 0.12, duration: reduce ? 0 : 180 }).then((ok) => {
        if (!ok && !cancelled) window.requestAnimationFrame(run);
      });
    };
    const handle = window.setTimeout(run, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [flow, frameKey, ready]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodeClick={(_, node) => props.onSelect(node.id)}
      onNodeDragStop={(_, node) => props.onMove(node.id, node.position)}
      proOptions={{ hideAttribution: true }}
      minZoom={0.2}
      maxZoom={1.8}
    >
      <Background variant={BackgroundVariant.Lines} gap={32} color="rgba(237,237,237,0.04)" />
    </ReactFlow>
  );
}

export function GalaxyView(props: {
  graph: SpatialGraph;
  selection: string;
  positions: Record<string, Point>;
  splatIds: ReadonlySet<string>;
  onSelect: (id: string) => void;
  onMove: (id: string, point: Point) => void;
}) {
  return (
    <div className="vv-os-galaxy">
      <ReactFlowProvider>
        <GalaxyCanvas {...props} />
      </ReactFlowProvider>
    </div>
  );
}
