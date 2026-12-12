import type { BoardContentProps } from '../types';

export function StickyBoard({ data, updateContent }: BoardContentProps) {
  const text = typeof data.content?.text === 'string' ? data.content.text : '';
  return (
    <textarea
      className="vv-field vv-sticky"
      aria-label="Sticky note"
      placeholder="A short note"
      value={text}
      onChange={(e) => updateContent({ text: e.target.value })}
    />
  );
}
