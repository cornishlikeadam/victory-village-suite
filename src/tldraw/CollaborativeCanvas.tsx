import { useCallback, useEffect, useRef } from 'react';
import { Tldraw, type Editor } from 'tldraw';
import { inlineBase64AssetStore } from '@tldraw/editor';
import { useSync } from '@tldraw/sync';
import 'tldraw/tldraw.css';
import type { RoomRecord } from '../types';
import { pageHasCustomShapes, seedDrawPage, seedForRoom, syncLiveRooms } from './seed';
import { drawShapeUtils } from './shapeUtils';
import { syncSocket } from './syncAddress';

function cameraMs() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200;
}

/**
 * One sync room per pad, building, or study session.
 * The on-device snapshot is not loaded here. Loading it would replace whatever the room already holds.
 */
export function CollaborativeCanvas(props: {
  rooms: RoomRecord[];
  roomId: string;
  syncUri: string;
  editorRef: { current: Editor | null };
  colorScheme: 'dark' | 'light';
}) {
  const store = useSync({
    uri: syncSocket(props.syncUri, props.roomId),
    assets: inlineBase64AssetStore,
    shapeUtils: drawShapeUtils,
  });
  const roomsRef = useRef(props.rooms);
  roomsRef.current = props.rooms;
  const editorRef = props.editorRef;
  const roomId = props.roomId;

  const onMount = useCallback((editor: Editor) => {
    editorRef.current = editor;
    const hadCustom = pageHasCustomShapes(editor);
    const added = seedDrawPage(editor, roomsRef.current, seedForRoom(roomId));
    syncLiveRooms(editor, roomsRef.current);
    if (!hadCustom && added > 0) editor.zoomToFit({ animation: { duration: cameraMs() } });
    return () => {
      if (editorRef.current === editor) editorRef.current = null;
    };
  }, [editorRef, roomId]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    seedDrawPage(editor, props.rooms, seedForRoom(roomId));
    syncLiveRooms(editor, props.rooms);
  }, [editorRef, props.rooms, roomId]);

  if (store.status === 'loading') {
    return <p className="vv-draw-status">Connecting to {props.roomId}.</p>;
  }
  if (store.status === 'error') {
    return <p className="vv-draw-status">Could not connect. {store.error.message}</p>;
  }

  return (
    <Tldraw
      store={store.store}
      shapeUtils={drawShapeUtils}
      onMount={onMount}
      autoFocus={false}
      colorScheme={props.colorScheme}
    />
  );
}
