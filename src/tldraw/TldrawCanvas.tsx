import { useCallback, useEffect, useRef } from 'react';
import { Tldraw, type Editor } from 'tldraw';
import 'tldraw/tldraw.css';
import type { RoomRecord } from '../types';
import { applyTldrawBackup, loadTldrawBackup, saveTldrawBackup } from './persistence';
import { pageHasCustomShapes, seedDrawPage, syncLiveRooms } from './seed';
import { drawShapeUtils } from './shapeUtils';

function cameraMs() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200;
}

export function TldrawCanvas(props: {
  rooms: RoomRecord[];
  editorRef: { current: Editor | null };
  colorScheme: 'dark' | 'light';
  onSaved: (ok: boolean) => void;
}) {
  const roomsRef = useRef(props.rooms);
  roomsRef.current = props.rooms;
  const savedRef = useRef(props.onSaved);
  savedRef.current = props.onSaved;
  const editorRef = props.editorRef;

  const onMount = useCallback((editor: Editor) => {
    editorRef.current = editor;
    const backup = loadTldrawBackup();
    if (backup) {
      try {
        applyTldrawBackup(editor, backup);
      } catch {
        /* A bad snapshot must not block the live units. */
      }
    }
    const hadCustom = pageHasCustomShapes(editor);
    const added = seedDrawPage(editor, roomsRef.current, 'all');
    syncLiveRooms(editor, roomsRef.current);
    if (!hadCustom && added > 0) editor.zoomToFit({ animation: { duration: cameraMs() } });
    let timer = 0;
    const stop = editor.store.listen(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => savedRef.current(saveTldrawBackup(editor)), 450);
    }, { source: 'user', scope: 'document' });
    savedRef.current(saveTldrawBackup(editor));
    return () => {
      window.clearTimeout(timer);
      stop();
      if (editorRef.current === editor) editorRef.current = null;
    };
  }, [editorRef]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    seedDrawPage(editor, props.rooms, 'all');
    syncLiveRooms(editor, props.rooms);
  }, [editorRef, props.rooms]);

  return (
    <Tldraw
      shapeUtils={drawShapeUtils}
      onMount={onMount}
      autoFocus={false}
      colorScheme={props.colorScheme}
    />
  );
}
