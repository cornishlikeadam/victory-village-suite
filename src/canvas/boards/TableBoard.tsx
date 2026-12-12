import type { BoardContentProps } from '../types';

function readCells(content: BoardContentProps['data']['content']): string[][] {
  const raw = content?.cells;
  if (!Array.isArray(raw) || raw.length === 0) return [['Unit', 'Beds', 'Note'], ['', '', ''], ['', '', '']];
  const rows = raw.map((row) => (Array.isArray(row) ? row.map((cell) => (typeof cell === 'string' ? cell : '')) : ['']));
  const width = Math.max(...rows.map((row) => row.length), 1);
  return rows.map((row) => [...row, ...Array(Math.max(0, width - row.length)).fill('')]);
}

export function TableBoard({ data, updateContent }: BoardContentProps) {
  const cells = readCells(data.content);
  const write = (next: string[][]) => updateContent({ cells: next });
  const setCell = (r: number, c: number, value: string) => write(cells.map((row, ri) => row.map((cell, ci) => (ri === r && ci === c ? value : cell))));

  return (
    <div
      className="vv-table-wrap"
      onPaste={(e) => {
        const text = e.clipboardData.getData('text/plain');
        if (!text.includes('\t') && !text.includes('\n')) return;
        e.preventDefault();
        write(text.replace(/\n$/, '').split('\n').map((row) => row.split('\t')));
      }}
    >
      <table className="vv-table">
        <tbody>
          {cells.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c}>
                  <input aria-label={`Row ${r + 1}, column ${c + 1}`} value={cell} onChange={(e) => setCell(r, c, e.target.value)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="vv-row" style={{ marginTop: 8 }}>
        <button type="button" className="vv-btn vv-btn-sm" onClick={() => write([...cells, cells[0].map(() => '')])}>Add row</button>
        <button type="button" className="vv-btn vv-btn-sm" onClick={() => write(cells.map((row) => [...row, '']))}>Add column</button>
      </div>
    </div>
  );
}
