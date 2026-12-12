import { useEffect, useState } from 'react';
import type { BoardContentProps } from '../types';
import { acceptDrop, getDragItem } from '../dnd';
import { deleteImage, getImageUrl, putImage } from '../imageStore';

type Photo = { id: string; caption: string };

function readPhotos(content: BoardContentProps['data']['content']): Photo[] {
  const raw = content?.images;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as { id?: unknown; caption?: unknown };
    if (typeof row.id !== 'string') return [];
    return [{ id: row.id, caption: typeof row.caption === 'string' ? row.caption : '' }];
  });
}

function PhotoThumb({ photo, onCaption, onRemove }: { photo: Photo; onCaption: (caption: string) => void; onRemove: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let live = true;
    getImageUrl(photo.id).then((next) => {
      if (!live) return;
      if (next) setUrl(next);
      else setMissing(true);
    });
    return () => { live = false; };
  }, [photo.id]);

  return (
    <figure className="vv-photo">
      {url ? <img src={url} alt={photo.caption || 'Board photo'} /> : <p className="vv-empty">{missing ? 'This photo is not on this device.' : 'Loading photo…'}</p>}
      <input className="vv-field" aria-label="Caption" placeholder="Caption" value={photo.caption} onChange={(e) => onCaption(e.target.value)} />
      <button type="button" className="vv-btn vv-btn-sm" onClick={onRemove}>Remove</button>
    </figure>
  );
}

export function PhotosBoard({ data, updateContent }: BoardContentProps) {
  const photos = readPhotos(data.content);
  const [error, setError] = useState('');
  const write = (next: Photo[]) => updateContent({ images: next });

  const addFiles = async (files: File[]) => {
    const images = files.filter((file) => file.type.startsWith('image/'));
    if (images.length === 0) { setError('Drop an image file.'); return; }
    const added: Photo[] = [];
    for (const file of images) {
      try { added.push({ id: await putImage(file), caption: '' }); }
      catch (err) { setError(err instanceof Error ? err.message : 'Could not save that photo.'); }
    }
    if (added.length) { setError(''); write([...photos, ...added]); }
  };

  return (
    <div
      className="vv-stack"
      onDragOver={(e) => acceptDrop(e)}
      onDrop={(e) => {
        const item = getDragItem(e);
        if (item?.type === 'image') {
          acceptDrop(e);
          write([...photos, { id: item.imageId, caption: item.caption || '' }]);
          return;
        }
        if (e.dataTransfer.files.length) {
          acceptDrop(e);
          void addFiles([...e.dataTransfer.files]);
        }
      }}
    >
      <label className="vv-btn" style={{ alignSelf: 'flex-start' }}>
        Add photos
        <input className="sr-only" type="file" accept="image/*" multiple onChange={(e) => { if (e.target.files) void addFiles([...e.target.files]); e.target.value = ''; }} />
      </label>
      {error && <p role="status" style={{ margin: 0, color: 'rgb(var(--bad))', fontSize: 12.5 }}>{error}</p>}
      {photos.length === 0 && <p className="vv-empty">Drop photos here. They stay on this device.</p>}
      <div className="vv-photo-grid">
        {photos.map((photo) => (
          <PhotoThumb
            key={photo.id}
            photo={photo}
            onCaption={(caption) => write(photos.map((item) => item.id === photo.id ? { ...item, caption } : item))}
            onRemove={() => { void deleteImage(photo.id); write(photos.filter((item) => item.id !== photo.id)); }}
          />
        ))}
      </div>
    </div>
  );
}
