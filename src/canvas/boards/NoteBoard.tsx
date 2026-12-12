import type { BoardContentProps } from '../types';

export function NoteBoard({ data, updateContent }: BoardContentProps) {
  const text = typeof data.content?.text === 'string' ? data.content.text : '';
  return (
    <textarea
      className="vv-field vv-note"
      aria-label="Note"
      placeholder="Write a note"
      value={text}
      onChange={(e) => updateContent({ text: e.target.value })}
    />
  );
}
