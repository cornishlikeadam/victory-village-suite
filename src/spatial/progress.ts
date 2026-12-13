export type TrackerState = 'done' | 'in_progress' | 'not_started';

export interface TrackerItem {
  id: string;
  group: 'mode' | 'feature';
  label: string;
  state: TrackerState;
  note: string;
}

export const TRACKER_UPDATED = '2026-12-12T23:00:00Z';

export const TRACKER_CHANGES: { at: string; text: string }[] = [
  {
    at: '2026-12-12',
    text: 'Photoreal walkthroughs can open from a unit that has a splat link. Sand 1101 carries a labeled demo, not a survey.',
  },
  {
    at: '2026-12-12',
    text: 'Campus, Exploded, and Galaxy read the same room records. Dragging a block saves a workspace layout and does not edit the building.',
  },
];

/** Honest status of this layer. Update an item when the behavior it names actually lands. */
export const TRACKER: TrackerItem[] = [
  {
    id: 'campus',
    group: 'mode',
    label: 'Campus',
    state: 'done',
    note: 'Sand, Sail, and Surf can be selected, dragged, and isolated. The blocks are placeholder massing. An orbit camera is not built.',
  },
  {
    id: 'galaxy',
    group: 'mode',
    label: 'Galaxy',
    state: 'done',
    note: 'Buildings, floors, documents, and duties stay on the graph. Units appear when their floor or unit is selected.',
  },
  {
    id: 'exploded',
    group: 'mode',
    label: 'Exploded',
    state: 'done',
    note: 'A selected hall splits into diagrammatic floor plates. The unit numbers and statuses come from the room records.',
  },
  {
    id: 'knowledge',
    group: 'mode',
    label: 'Knowledge',
    state: 'done',
    note: 'Floor plans, SCAD building pages, and suite sections. This is a set of links, not a document editor.',
  },
  {
    id: 'operations',
    group: 'mode',
    label: 'Operations',
    state: 'done',
    note: 'Field status counts and flags already saved on this device. There is no separate work-order system.',
  },
  {
    id: 'select',
    group: 'feature',
    label: 'Selection across modes',
    state: 'done',
    note: 'The same entity stays selected when the mode changes.',
  },
  {
    id: 'inspector',
    group: 'feature',
    label: 'Contextual inspector',
    state: 'done',
    note: 'Opens beside the canvas with status, links, and related entities.',
  },
  {
    id: 'edges',
    group: 'feature',
    label: 'Relationship edges',
    state: 'done',
    note: 'Contains, applies to, assigned to, related to, and documented by.',
  },
  {
    id: 'persist',
    group: 'feature',
    label: 'Saved workspace layout',
    state: 'done',
    note: 'Campus and Galaxy positions are stored on this device. Reset restores the default arrangement.',
  },
  {
    id: 'search',
    group: 'feature',
    label: 'Search',
    state: 'done',
    note: 'A unit number or a name selects that entity in the current mode.',
  },
  {
    id: 'mobile',
    group: 'feature',
    label: 'Mobile layout',
    state: 'done',
    note: 'Modes and tools scroll on one row each. The map keeps the space above a shorter inspector.',
  },
  {
    id: 'photoreal',
    group: 'feature',
    label: 'Photoreal (Gaussian Splat)',
    state: 'in_progress',
    note: 'View Photoreal opens a Spark walkthrough for a linked unit. Real captures are counted separately from the demo.',
  },
  {
    id: 'orbit',
    group: 'feature',
    label: 'Orbit camera',
    state: 'not_started',
    note: 'Campus is a flat canvas. A 3D camera has not been added.',
  },
  {
    id: 'auth',
    group: 'feature',
    label: 'Authorization',
    state: 'not_started',
    note: 'The suite has no login. This layer does not add resident files.',
  },
  {
    id: 'multicampus',
    group: 'feature',
    label: 'Another community',
    state: 'not_started',
    note: 'The graph starts at a community node so a later campus can be added without a new app.',
  },
];

export function trackerScore(items: TrackerItem[] = TRACKER): number {
  const sum = items.reduce((n, item) => n + (item.state === 'done' ? 1 : item.state === 'in_progress' ? 0.5 : 0), 0);
  return Math.round((sum / items.length) * 100);
}

export const STATE_WORD: Record<TrackerState, string> = {
  done: 'Done',
  in_progress: 'In progress',
  not_started: 'Not started',
};
