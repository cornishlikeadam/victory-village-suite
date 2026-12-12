import React, { useEffect, useId, useRef, useState } from 'react';
import { GripHorizontal } from 'lucide-react';
type Position = { x: number; y: number };
type Layout = Record<string, Position>;
export function WorkspaceBoard({ roomId, panels }: { roomId: string; panels: { id: string; title: string; body: React.ReactNode }[] }) {
  const [outline, setOutline] = useState(false);
  const [compact, setCompact] = useState(true);
  const showOutline = outline || compact;
  const [positions, setPositions] = useState<Layout>({});
  // Pointer events can arrive before React has rendered the previous move.
  const latest = useRef<Layout>({});
  const [warning, setWarning] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [undo, setUndo] = useState<{ key: string; layout: Layout } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [front, setFront] = useState('');
  const helpId = useId();
  const drag = useRef<{ id: string; x: number; y: number; start: Position } | null>(null);
  const key = `vv-workspace-layout:${roomId}`;
  useEffect(() => {
    let restored: Layout = {};
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '{}');
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        restored = Object.fromEntries(Object.entries(saved).filter(([, p]) => p && typeof p === 'object' && Number.isFinite((p as Position).x) && Number.isFinite((p as Position).y))) as Layout;
      }
      setWarning('');
    } catch { setWarning('Could not restore the board arrangement.'); }
    latest.current = restored;
    setPositions(restored);
    drag.current = null;
    setUndo(null);
  }, [key]);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const measure = () => {
      const available = element.getBoundingClientRect().width;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setWidth(available);
      // Use actual available space and text size, including browser text zoom.
      setCompact(available < 48 * rem);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(document.documentElement);
    window.addEventListener('resize', measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      setHeights(previous => {
        const next = { ...previous };
        let changed = false;
        entries.forEach(entry => {
          const id = (entry.target as HTMLElement).dataset.panelId;
          const height = Math.ceil(entry.target.getBoundingClientRect().height);
          if (id && next[id] !== height) { next[id] = height; changed = true; }
        });
        return changed ? next : previous;
      });
    });
    element.querySelectorAll('[data-panel-id]').forEach(panel => observer.observe(panel));
    return () => observer.disconnect();
  }, [panels.map(p => p.id).join('|'), showOutline]);
  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), 8000);
    return () => window.clearTimeout(timer);
  }, [undo]);
  const panelWidth = Math.min(320, Math.max(0, width));
  const columns = Math.max(1, Math.floor((width + 16) / (panelWidth + 16)));
  function clamp(p: Position): Position {
    return { x: Math.min(Math.max(0, p.x), Math.max(0, width - panelWidth)), y: Math.min(Math.max(0, p.y), 1400) };
  }
  function position(id: string, index: number): Position {
    let y = 0;
    for (let row = 0; row < Math.floor(index / columns); row++) {
      y += Math.max(544, ...panels.slice(row * columns, (row + 1) * columns).map(p => heights[p.id] || 544)) + 16;
    }
    return clamp(positions[id] || { x: (index % columns) * (panelWidth + 16), y });
  }
  function update(next: Layout) { latest.current = next; setPositions(next); }
  function save(next: Layout) {
    update(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setWarning('Arrangement is temporary because device storage is unavailable.'); }
  }
  function finishDrag() {
    if (!drag.current) return;
    drag.current = null;
    save(latest.current);
    setAnnouncement('Panel arrangement saved on this device.');
  }
  return <>
    <div className="workspace-board-tools vv-responsive-board-tools">
      <div className="workspace-view-switch" role="group" aria-label="Workspace view">
        <button type="button" className="ws-button" aria-pressed={!showOutline} disabled={compact} onClick={() => setOutline(false)}>Board</button>
        <button type="button" className="ws-button" aria-pressed={showOutline} onClick={() => setOutline(true)}>Outline</button>
        <button type="button" className="ws-button" onClick={() => { setUndo({ key, layout: latest.current }); save({}); setAnnouncement('Board tidied. Undo available for eight seconds.'); }}>Tidy board</button>
        {undo?.key === key && <button type="button" className="ws-button" onClick={() => { save(undo.layout); setUndo(null); setAnnouncement('Previous arrangement restored.'); }}>Undo tidy</button>}
      </div>
      <p id={helpId}>{showOutline ? 'Panels appear in an outline. Your board arrangement is kept.' : 'Drag a title bar, or focus it and use arrow keys to move 24 pixels. Arrangement stays on this device.'}</p>
    </div>
    {warning && <p role="status">{warning}</p>}
    <p className="sr-only" role="status">{announcement}</p>
    <div ref={stage} className={`workspace-stage vv-responsive-stage ${showOutline ? 'workspace-as-outline' : ''}`} style={{ height: showOutline ? 'auto' : Math.max(580, ...panels.map((p, i) => position(p.id, i).y + (heights[p.id] || 544) + 16)) }}>
      {panels.map((panel, index) => {
        const p = position(panel.id, index);
        return <section key={panel.id} aria-label={panel.title} data-panel-id={panel.id} className="workspace-panel" onFocusCapture={() => setFront(panel.id)} style={{ width: panelWidth, left: p.x, top: p.y, zIndex: front === panel.id ? 2 : 1 }}>
          <button type="button" className="workspace-handle" disabled={showOutline} aria-label={`Move ${panel.title}`} aria-describedby={helpId} title="Drag to move; arrow keys also move this panel"
            onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); setFront(panel.id); drag.current = { id: panel.id, x: e.clientX, y: e.clientY, start: p }; }}
            onPointerMove={e => { const d = drag.current; if (d?.id !== panel.id) return; update({ ...latest.current, [panel.id]: clamp({ x: d.start.x + e.clientX - d.x, y: d.start.y + e.clientY - d.y }) }); }}
            onPointerUp={finishDrag}
            onLostPointerCapture={finishDrag}
            onPointerCancel={() => { const d = drag.current; drag.current = null; if (d) save({ ...latest.current, [d.id]: d.start }); }}
            onKeyDown={e => { const delta: Record<string, Position> = { ArrowLeft: { x: -24, y: 0 }, ArrowRight: { x: 24, y: 0 }, ArrowUp: { x: 0, y: -24 }, ArrowDown: { x: 0, y: 24 } }; if (!delta[e.key]) return; e.preventDefault(); const d = delta[e.key]; const current = latest.current[panel.id] || p; const moved = clamp({ x: current.x + d.x, y: current.y + d.y }); save({ ...latest.current, [panel.id]: moved }); setAnnouncement(`${panel.title} moved to ${Math.round(moved.x)}, ${Math.round(moved.y)} pixels.`); }}>
            <span>{panel.title}</span><GripHorizontal size={16} aria-hidden="true" />
          </button><div className="workspace-panel-body">{panel.body}</div>
        </section>;
      })}
    </div>
  </>;
}
