import { useState } from 'react';
import type { BoardContentProps } from '../types';
import { acceptDrop, getDragItem, setDragItem } from '../dnd';
import { uid } from '../roomExtras';

type Item = { id: string; text: string; done: boolean };

function readItems(content: BoardContentProps['data']['content']): Item[] {
  const raw = content?.items;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as { id?: unknown; text?: unknown; done?: unknown };
    const text = typeof row.text === 'string' ? row.text : '';
    if (!text && typeof row.id !== 'string') return [];
    return [{ id: typeof row.id === 'string' ? row.id : uid(), text, done: row.done === true }];
  });
}

export function ChecklistBoard({ id, data, updateContent }: BoardContentProps) {
  const items = readItems(data.content);
  const [draft, setDraft] = useState('');
  const write = (next: Item[]) => updateContent({ items: next });

  return (
    <div
      className="vv-stack"
      onDragOver={(e) => { if (getDragItem(e) || e.dataTransfer.types.includes('text/plain')) acceptDrop(e); }}
      onDrop={(e) => {
        const item = getDragItem(e);
        const text = item?.type === 'text' ? item.text : e.dataTransfer.getData('text/plain');
        if (!text.trim()) return;
        acceptDrop(e);
        write([...items, { id: uid(), text: text.trim(), done: false }]);
      }}
    >
      {items.length === 0 && <p className="vv-empty">Add a line, or drop text here.</p>}
      <ul className="vv-list">
        {items.map((item) => (
          <li key={item.id}>
            <label className="vv-row" style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => write(items.map((entry) => entry.id === item.id ? { ...entry, done: !entry.done } : entry))}
              />
              <span
                draggable
                onDragStart={(e) => setDragItem(e, { type: 'text', text: item.text })}
                style={{ textDecoration: item.done ? 'line-through' : undefined, cursor: 'grab' }}
              >
                {item.text}
              </span>
            </label>
            <button type="button" className="vv-icon-btn" aria-label={`Remove ${item.text}`} onClick={() => write(items.filter((entry) => entry.id !== item.id))}>×</button>
          </li>
        ))}
      </ul>
      <form
        className="vv-row"
        onSubmit={(e) => {
          e.preventDefault();
          const text = draft.trim();
          if (!text) return;
          write([...items, { id: uid(), text, done: false }]);
          setDraft('');
        }}
      >
        <label className="sr-only" htmlFor={`check-add-${id}`}>Add a line</label>
        <input id={`check-add-${id}`} className="vv-field" placeholder="Add a line" value={draft} onChange={(e) => setDraft(e.target.value)} />
        <button type="submit" className="vv-btn">Add</button>
      </form>
    </div>
  );
}
