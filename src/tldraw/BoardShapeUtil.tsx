import {
  HTMLContainer,
  Rectangle2d,
  ShapeUtil,
  T,
  type TLResizeInfo,
  resizeBox,
} from 'tldraw';
import type { BoardShape } from './types';

function isVideoUrl(value: string | undefined) {
  return !!value && /^https?:\/\//.test(value);
}

export class BoardShapeUtil extends ShapeUtil<BoardShape> {
  static override type = 'board' as const;
  static override props = {
    w: T.number,
    h: T.number,
    title: T.string,
    boardType: T.string,
    content: T.optional(T.string),
    meta: T.optional(T.jsonValue),
  };

  getDefaultProps(): BoardShape['props'] {
    return {
      w: 280,
      h: 180,
      title: 'Note',
      boardType: 'note',
      content: '',
    };
  }

  getGeometry(shape: BoardShape) {
    return new Rectangle2d({
      width: shape.props.w,
      height: shape.props.h,
      isFilled: true,
    });
  }

  override canEdit() {
    return false;
  }

  component(shape: BoardShape) {
    const { title, boardType, content, w, h } = shape.props;
    const video = boardType === 'video' && isVideoUrl(content);
    return (
      <HTMLContainer
        style={{
          width: w,
          height: h,
          background: '#f4efe4',
          color: '#1c1b18',
          border: '2px solid #1c1b18',
          borderRadius: 12,
          boxShadow: '4px 4px 0 #1c1b18',
          overflow: 'hidden',
          fontSize: 13,
        }}
      >
        <div style={{ padding: '8px 10px', borderBottom: '1px solid #1c1b18', display: 'flex', gap: 8, alignItems: 'center' }}>
          <strong style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</strong>
          <span style={{ fontSize: 11, fontWeight: 700, background: '#f7931a', borderRadius: 999, padding: '1px 7px', transform: 'rotate(2deg)' }}>{boardType}</span>
        </div>
        <div style={{ padding: 10, height: h - 40, overflow: 'auto' }}>
          {video ? (
            <video
              src={content}
              controls
              style={{ width: '100%', maxHeight: h - 64 }}
              onPointerDown={(event) => event.stopPropagation()}
            />
          ) : boardType === 'prompt' ? (
            <p style={{ margin: 0 }}>
              <span style={{ fontWeight: 700 }}>Prompt. </span>
              {content || 'Empty prompt.'}
            </p>
          ) : boardType === 'terminal' ? (
            <pre style={{ margin: 0, fontFamily: 'IBM Plex Mono, ui-monospace, monospace', whiteSpace: 'pre-wrap' }}>{content || '$'}</pre>
          ) : (
            <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{content || 'Empty board.'}</p>
          )}
        </div>
      </HTMLContainer>
    );
  }

  getIndicatorPath(shape: BoardShape) {
    const path = new Path2D();
    path.rect(0, 0, shape.props.w, shape.props.h);
    return path;
  }

  override indicator(shape: BoardShape) {
    return <rect width={shape.props.w} height={shape.props.h} />;
  }

  override onResize(shape: BoardShape, info: TLResizeInfo<BoardShape>) {
    return resizeBox(shape, info);
  }
}
