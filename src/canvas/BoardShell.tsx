import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { NodeResizer, useReactFlow, type NodeProps } from '@xyflow/react';
import { ChevronDown, ChevronRight, Copy, MoreHorizontal, Pin, PinOff, X } from 'lucide-react';
import type { BoardColor, BoardData, BoardNode, FrameNode } from './types';
import { BOARD_REGISTRY } from './registry';
import { roomLabel, useCanvas } from './CanvasContext';
import { useCanvasActions } from './actions';

const COLORS: BoardColor[] = ['none', 'amber', 'green', 'red', 'blue', 'gray'];
export const HEADER_H = 44;

/** The frame every board sits in: drag handle header, actions, resize handles, scrollable body. */
function BoardNodeView({ id, data, selected }: NodeProps<BoardNode>) {
  const entry = BOARD_REGISTRY[data.kind];
  const { setNodes } = useReactFlow();
  const actions = useCanvasActions();
  const ctx = useCanvas();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const room = data.roomId ? ctx.roomById.get(data.roomId) : undefined;

  const update = useCallback(
    (patch: Partial<BoardData>) =>
      setNodes((ns) => ns.map((n) => (n.id === id && n.type === 'board' ? { ...n, data: { ...n.data, ...patch } } : n))),
    [id, setNodes]
  );
  const updateContent = useCallback(
    (patch: Record<string, unknown>) =>
      setNodes((ns) =>
        ns.map((n) =>
          n.id === id && n.type === 'board'
            ? { ...n, data: { ...n.data, content: { ...(n.data.content || {}), ...patch } } }
            : n
        )
      ),
    [id, setNodes]
  );

  useEffect(() => { if (editing) titleRef.current?.select(); }, [editing]);
  useEffect(() => { if (!selected) setMenuOpen(false); }, [selected]);

  if (!entry) return <div className="vv-board">Unknown board: {data.kind}</div>;
  const Body = entry.body;
  const Icon = entry.icon;
  const meta = room ? roomLabel(room) : data.building ? data.building.charAt(0).toUpperCase() + data.building.slice(1) : entry.label;

  return (
    <div
      className={`vv-board ${selected ? 'is-selected' : ''} ${data.pinned ? 'is-pinned' : ''} ${data.collapsed ? 'is-collapsed' : ''}`}
      data-color={data.color || 'none'}
      data-kind={data.kind}
    >
      <NodeResizer
        isVisible={selected && !data.pinned && !data.collapsed}
        minWidth={entry.minSize.w}
        minHeight={entry.minSize.h}
        lineClassName="vv-resize-line"
        handleClassName="vv-resize-handle"
      />
      <header className={`vv-board-head ${data.pinned ? '' : 'vv-board-handle'}`} onDoubleClick={() => setEditing(true)}>
        <button
          type="button"
          className="vv-icon-btn nodrag"
          aria-label={data.collapsed ? 'Expand board' : 'Collapse board'}
          aria-expanded={!data.collapsed}
          onClick={() => actions.toggleCollapse(id)}
        >
          {data.collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
        </button>
        <Icon size={14} className="vv-board-kind" aria-hidden="true" />
        {editing ? (
          <input
            ref={titleRef}
            className="vv-board-title-input nodrag"
            defaultValue={data.title}
            aria-label="Board title"
            onBlur={(e) => { update({ title: e.target.value.trim() || entry.label }); setEditing(false); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') setEditing(false);
            }}
          />
        ) : (
          <h3 className="vv-board-title" title="Double-click to rename">{data.title}</h3>
        )}
        <span className="vv-board-meta">{meta !== data.title ? meta : ''}</span>
        <span className="vv-board-actions">
          {data.pinned && <Pin size={12} aria-label="Pinned" className="vv-board-pin" />}
          <button type="button" className="vv-icon-btn nodrag" aria-label="Board options" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
            <MoreHorizontal size={15} />
          </button>
          <button type="button" className="vv-icon-btn nodrag" aria-label={`Close ${data.title}`} onClick={() => actions.removeBoards([id])}>
            <X size={14} />
          </button>
        </span>
        {menuOpen && (
          <div className="vv-menu nodrag" role="menu" onKeyDown={(e) => e.key === 'Escape' && setMenuOpen(false)}>
            <button role="menuitem" type="button" onClick={() => {
              const pinned = !data.pinned;
              setNodes((ns) => ns.map((n) => (n.id === id && n.type === 'board' ? { ...n, draggable: !pinned, data: { ...n.data, pinned } } : n)));
              setMenuOpen(false);
            }}>
              {data.pinned ? <PinOff size={14} /> : <Pin size={14} />} {data.pinned ? 'Unpin' : 'Pin in place'}
            </button>
            <button role="menuitem" type="button" onClick={() => { actions.duplicateBoards([id]); setMenuOpen(false); }}>
              <Copy size={14} /> Duplicate <kbd>⌘D</kbd>
            </button>
            <button role="menuitem" type="button" onClick={() => { setEditing(true); setMenuOpen(false); }}>Rename</button>
            <div className="vv-menu-colors" role="group" aria-label="Board color">
              {COLORS.map((c) => (
                <button key={c} type="button" data-swatch={c} aria-label={`Color ${c}`} aria-pressed={(data.color || 'none') === c} onClick={() => update({ color: c })} />
              ))}
            </div>
          </div>
        )}
      </header>
      {!data.collapsed && (
        <div className="vv-board-body nodrag nowheel" onPointerDown={() => ctx.selectRoom && room && ctx.selectRoom(room.id)}>
          <Body id={id} data={data} selected={selected} update={update} updateContent={updateContent} />
        </div>
      )}
    </div>
  );
}

export const BoardNodeComponent = memo(BoardNodeView);

function FrameNodeView({ id, data, selected }: NodeProps<FrameNode>) {
  const { setNodes } = useReactFlow();
  const actions = useCanvasActions();
  const [editing, setEditing] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (editing) titleRef.current?.select(); }, [editing]);
  const rename = (title: string) => {
    setNodes((ns) => ns.map((n) => (n.id === id && n.type === 'frame' ? { ...n, data: { ...n.data, title: title.trim() || 'Group' } } : n)));
    setEditing(false);
  };
  return (
    <div className={`vv-frame ${selected ? 'is-selected' : ''}`} data-color={data.color || 'none'}>
      <NodeResizer isVisible={!!selected} minWidth={180} minHeight={140} lineClassName="vv-resize-line" handleClassName="vv-resize-handle" />
      <div className="vv-frame-label">
        {editing ? (
          <input
            ref={titleRef}
            className="nodrag"
            aria-label="Group name"
            defaultValue={data.title}
            onBlur={(e) => rename(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              if (e.key === 'Escape') setEditing(false);
            }}
          />
        ) : (
          <button type="button" className="vv-btn vv-btn-ghost vv-btn-sm" onDoubleClick={() => setEditing(true)}>{data.title}</button>
        )}
        <button type="button" className="vv-btn vv-btn-sm nodrag" onClick={() => actions.ungroup(id)}>Ungroup</button>
      </div>
    </div>
  );
}

export const FrameNodeComponent = memo(FrameNodeView);
