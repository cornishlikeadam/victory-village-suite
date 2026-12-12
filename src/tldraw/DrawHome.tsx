import { useEffect, useRef, useState } from 'react';
import type { Editor } from 'tldraw';
import type { RoomRecord } from '../types';
import { matchRooms } from '../utils/roomLookup';
import { setDrawRoomFocus } from './bridge';
import { CollaborativeCanvas } from './CollaborativeCanvas';
import { roomShapeId } from './migrate';
import { DRAW_ROOMS } from './types';
import { TldrawCanvas } from './TldrawCanvas';
import {
  isSyncUri,
  loadCollabOn,
  loadSyncRoom,
  loadSyncUri,
  rememberSync,
  syncUriError,
} from './syncAddress';
import './draw.css';

function cameraMs() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200;
}

export function DrawHome(props: {
  rooms: RoomRecord[];
  onShowCanvas: () => void;
  onShowPad: () => void;
  onSelectRoom: (roomId: string) => void;
}) {
  const editorRef = useRef<Editor | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [roomId, setRoomId] = useState(() => loadSyncRoom(DRAW_ROOMS[0].id));
  const [syncUri, setSyncUri] = useState(() => loadSyncUri());
  const [collab, setCollab] = useState(() => loadCollabOn());
  const [shareOpen, setShareOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [note, setNote] = useState(() => (
    loadCollabOn() ? 'Connecting.' : 'Saved on this device. Sharing is off.'
  ));
  const roomsRef = useRef(props.rooms);
  roomsRef.current = props.rooms;
  const focusRef = useRef<(room: RoomRecord | null) => void>(() => {});
  const [scheme, setScheme] = useState<'dark' | 'light'>(() => (
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
  ));

  const knownRoom = DRAW_ROOMS.some((room) => room.id === roomId) ? roomId : DRAW_ROOMS[0].id;
  const live = collab && isSyncUri(syncUri);

  useEffect(() => {
    setDrawRoomFocus((id) => {
      focusRef.current(roomsRef.current.find((room) => room.id === id) || null);
    });
    return () => setDrawRoomFocus(null);
  }, []);

  useEffect(() => {
    const el = document.documentElement;
    const read = () => setScheme(el.dataset.theme === 'light' ? 'light' : 'dark');
    const observer = new MutationObserver(read);
    observer.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      searchRef.current?.focus();
      searchRef.current?.select();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function focusUnit(room: RoomRecord | null) {
    if (!room) return;
    props.onSelectRoom(room.id);
    const editor = editorRef.current;
    if (!editor) return;
    const shape = editor.getShape(roomShapeId(room.id));
    if (!shape) {
      setNote('That unit is not on this drawing.');
      return;
    }
    editor.select(shape.id);
    editor.zoomToSelection({ animation: { duration: cameraMs() } });
    setNote(`${room.building} ${room.roomNumber}`);
  }
  focusRef.current = focusUnit;

  function remember(nextUri: string, nextRoom: string, nextCollab: boolean) {
    setSyncUri(nextUri);
    setRoomId(nextRoom);
    setCollab(nextCollab);
    rememberSync(nextUri, nextRoom, nextCollab);
  }

  const trimmed = query.trim();
  const hits = trimmed.length >= 2 || /\d/.test(trimmed) ? matchRooms(props.rooms, trimmed).slice(0, 8) : [];

  return (
    <div className="vv-draw-root">
      <h1 id="pad-title" className="sr-only" tabIndex={-1}>Victory Village draw</h1>
      <div className="vv-draw-editor">
        {live ? (
          <CollaborativeCanvas
            key={`${syncUri}::${knownRoom}`}
            rooms={props.rooms}
            roomId={knownRoom}
            syncUri={syncUri}
            editorRef={editorRef}
            colorScheme={scheme}
          />
        ) : (
          <TldrawCanvas
            rooms={props.rooms}
            editorRef={editorRef}
            colorScheme={scheme}
            onSaved={(ok) => {
              if (!ok) setNote('Could not store the drawing on this device.');
            }}
          />
        )}
      </div>
      <form
        className="vv-draw-dock"
        onSubmit={(event) => {
          event.preventDefault();
          if (document.activeElement !== searchRef.current) return;
          if (hits[0]) focusUnit(hits[0]);
        }}
      >
        <p className="vv-draw-sticker">Draw layer</p>
        <div className="vv-draw-search">
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a unit"
            aria-label="Find a unit"
            autoComplete="off"
            enterKeyHint="search"
          />
          {hits.length > 0 && (
            <ul className="vv-draw-hits" aria-label="Matching units">
              {hits.map((room) => (
                <li key={room.id}>
                  <button type="button" onClick={() => { focusUnit(room); setQuery(''); }}>
                    {room.building} {room.roomNumber}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button type="submit">Find</button>
        <button type="button" onClick={props.onShowCanvas}>Board canvas</button>
        <button type="button" onClick={props.onShowPad}>Classic pad</button>
        <button type="button" aria-expanded={shareOpen} onClick={() => setShareOpen((open) => !open)}>Sharing</button>
        {shareOpen && (
          <div className="vv-draw-share">
            <label>
              Room
              <select
                aria-label="Sync room"
                value={knownRoom}
                onChange={(event) => remember(syncUri, event.target.value, collab && isSyncUri(syncUri))}
              >
                {DRAW_ROOMS.map((room) => (
                  <option key={room.id} value={room.id}>{room.label}</option>
                ))}
              </select>
            </label>
            <input
              aria-label="Sync server address"
              value={syncUri}
              placeholder="wss://your-server.example/connect"
              onChange={(event) => {
                const next = event.target.value;
                const stay = collab && isSyncUri(next);
                remember(next, knownRoom, stay);
              }}
            />
            <button
              type="button"
              onClick={() => {
                const problem = syncUriError(syncUri);
                if (problem) {
                  setNote(problem);
                  remember(syncUri, knownRoom, false);
                  return;
                }
                remember(syncUri, knownRoom, !live);
                setNote(!live ? `Connecting ${knownRoom}.` : 'Saved on this device. Sharing is off.');
              }}
            >
              {live ? 'Disconnect' : 'Connect'}
            </button>
          </div>
        )}
        {shareOpen && (
          <p className="vv-draw-note">
            The board canvas and the classic Pad stay available. This draw layer is not the replacement.
            Collaboration stays off until you connect a sync server you control. The public tldraw demo is refused.
          </p>
        )}
        <p className="vv-draw-note" aria-live="polite">
          {note}{live ? ` Shared room ${knownRoom}.` : ''}
        </p>
      </form>
    </div>
  );
}
