import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ancestorIds } from '../graph';
import type { SpatialEntity, SpatialGraph } from '../types';
import {
  SPLAT_CHANGE,
  removeCapture,
  saveCapture,
  splatFileKind,
  splatForRoom,
  type SplatAsset,
} from './registry';

function useSplatVersion(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((value) => value + 1);
    window.addEventListener(SPLAT_CHANGE, bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(SPLAT_CHANGE, bump);
      window.removeEventListener('storage', bump);
    };
  }, []);
  return version;
}

export function usePhotorealVersion(): number {
  return useSplatVersion();
}

class StageBoundary extends React.Component<
  { onError: (message: string) => void; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: Error): void {
    this.props.onError(error.message || 'The photoreal viewer could not start.');
  }

  render(): React.ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

function PhotorealViewer(props: { asset: SplatAsset; title: string; onClose: () => void }) {
  const hostNote = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(props.onClose);
  onCloseRef.current = props.onClose;
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [detail, setDetail] = useState('Loading photoreal…');
  const [Stage, setStage] = useState<React.ComponentType<{
    url: string;
    onProgress: (ratio: number) => void;
    onReady: () => void;
    onError: (message: string) => void;
  }> | null>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, []);

  useEffect(() => {
    let dead = false;
    setPhase('loading');
    setDetail('Loading photoreal…');
    setStage(null);
    void import('./SplatStage')
      .then((mod) => {
        if (!dead) setStage(() => mod.SplatStage);
      })
      .catch((error: unknown) => {
        if (dead) return;
        setPhase('error');
        setDetail(error instanceof Error ? error.message : 'The photoreal viewer could not start.');
      });
    return () => {
      dead = true;
    };
  }, [props.asset.url]);

  return createPortal(
    <div className="vv-os-photo" role="presentation" onClick={props.onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={hostNote}
        className="vv-os-photo-panel"
        onClick={(event) => event.stopPropagation()}
      >
        <header>
          <div>
            <h2 id={hostNote}>Photoreal · {props.title}</h2>
            <p>{props.asset.kind === 'demo' ? 'Demo splat. Not a capture of this room.' : 'A visual layer. Measurements and status stay on the room record.'}</p>
          </div>
          <button ref={closeRef} type="button" onClick={props.onClose}>Close</button>
        </header>
        <div className="vv-os-photo-stage">
          {Stage && phase !== 'error' && (
            <StageBoundary onError={(message) => { setPhase('error'); setDetail(message); }}>
              <Stage
                url={props.asset.url}
                onProgress={(ratio) => setDetail(`Loading photoreal… ${Math.round(ratio * 100)}%`)}
                onReady={() => setPhase('ready')}
                onError={(message) => { setPhase('error'); setDetail(message); }}
              />
            </StageBoundary>
          )}
          {phase !== 'ready' && (
            <div className="vv-os-photo-status">
              <p role={phase === 'error' ? 'alert' : 'status'}>{detail}</p>
              {phase === 'error' && <p>The floor plan and the room record are unchanged.</p>}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function PhotorealPanel(props: {
  entity: SpatialEntity;
  graph: SpatialGraph;
  roomIds: readonly string[];
}) {
  const version = useSplatVersion();
  void version;
  const { entity, graph, roomIds } = props;
  const own = entity.roomId ? splatForRoom(entity.roomId, roomIds) : null;
  const linked = entity.kind === 'room'
    ? []
    : graph.entities.filter((item) => (
      item.kind === 'room'
      && item.roomId
      && ancestorIds(graph, item.id).includes(entity.id)
      && splatForRoom(item.roomId, roomIds)
    ));
  const show = entity.kind === 'room' || linked.length > 0;
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState<SplatAsset | null>(null);
  const [openTitle, setOpenTitle] = useState('');

  useEffect(() => {
    setDraft('');
    setNotice('');
    setOpen(null);
  }, [entity.id]);

  if (!show) return null;

  const view = (asset: SplatAsset, title: string) => {
    setOpen(asset);
    setOpenTitle(title);
  };

  return (
    <section className="vv-os-section">
      <h3>Photoreal</h3>
      {own && (
        <>
          <p className={own.kind === 'demo' ? 'vv-os-demo' : 'vv-os-note'}>
            {own.kind === 'demo' ? 'Demo' : 'Capture'} · .{splatFileKind(own.url)}. {own.label}
          </p>
          <div className="vv-os-modes" style={{ marginTop: 8 }}>
            <button type="button" onClick={() => view(own, entity.label)}>View photoreal</button>
          </div>
        </>
      )}
      {!own && entity.kind === 'room' && (
        <p className="vv-os-note">No capture linked. The floor plan and measurements stay available.</p>
      )}
      {linked.length > 0 && (
        <ul>
          {linked.slice(0, 8).map((item) => {
            const asset = item.roomId ? splatForRoom(item.roomId, roomIds) : null;
            if (!asset) return null;
            return (
              <li key={item.id}>
                <button type="button" className="vv-os-link" onClick={() => view(asset, item.label)}>
                  <span>{item.label}</span>
                  <span className="vv-os-note">{asset.kind === 'demo' ? 'Demo' : 'View photoreal'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {linked.length > 8 && <p className="vv-os-note">Showing 8 of {linked.length}.</p>}
      {entity.kind === 'room' && entity.roomId && (
        <form
          className="vv-os-attach"
          onSubmit={(event) => {
            event.preventDefault();
            const message = saveCapture(entity.roomId || '', draft, roomIds);
            setNotice(message || `Linked a capture to ${entity.label}.`);
            if (!message) setDraft('');
          }}
        >
          <label htmlFor={`splat-url-${entity.id}`}>Attach a capture link</label>
          <input
            id={`splat-url-${entity.id}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="https://…/room.spz"
            inputMode="url"
          />
          <button type="submit">Link capture</button>
        </form>
      )}
      {own?.kind === 'capture' && entity.roomId && (
        <button
          type="button"
          className="vv-os-text"
          onClick={() => {
            const message = removeCapture(entity.roomId || '');
            setOpen(null);
            setNotice(message || `Removed the capture link for ${entity.label}.`);
          }}
        >
          Remove capture link
        </button>
      )}
      {notice && <p role="status" className="vv-os-demo">{notice}</p>}
      {open && <PhotorealViewer asset={open} title={openTitle} onClose={() => setOpen(null)} />}
    </section>
  );
}
