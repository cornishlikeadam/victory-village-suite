import {
  HTMLContainer,
  Rectangle2d,
  ShapeUtil,
  T,
  type TLResizeInfo,
  resizeBox,
} from 'tldraw';
import { focusDrawRoom } from './bridge';
import type { RoomShape } from './types';
import { STATUS_COLORS, statusWord } from './status';

export class RoomShapeUtil extends ShapeUtil<RoomShape> {
  static override type = 'room' as const;
  static override props = {
    w: T.number,
    h: T.number,
    building: T.string,
    unitNumber: T.string,
    status: T.string,
    beds: T.optional(T.number),
    notes: T.optional(T.string),
    roomId: T.string,
    sourceStatus: T.optional(T.string),
  };

  getDefaultProps(): RoomShape['props'] {
    return {
      w: 180,
      h: 120,
      building: 'Sand',
      unitNumber: '1101',
      status: 'not-visited',
      roomId: 'sand-1101',
    };
  }

  getGeometry(shape: RoomShape) {
    return new Rectangle2d({
      width: shape.props.w,
      height: shape.props.h,
      isFilled: true,
    });
  }

  override canEdit() {
    return false;
  }

  override onDoubleClick(shape: RoomShape) {
    if (shape.props.roomId) focusDrawRoom(shape.props.roomId);
  }

  component(shape: RoomShape) {
    const color = STATUS_COLORS[shape.props.status] || '#666';
    const word = statusWord(shape.props.status, shape.props.sourceStatus);
    return (
      <HTMLContainer
        style={{
          width: shape.props.w,
          height: shape.props.h,
          background: '#141415',
          border: `2px solid ${color}`,
          borderRadius: 8,
          color: '#ededed',
          fontSize: 12,
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: 8 }}>
          <div style={{ fontWeight: 600 }}>
            {shape.props.building} {shape.props.unitNumber}
          </div>
          <div
            title={shape.props.status}
            style={{
              display: 'inline-block',
              marginTop: 6,
              padding: '2px 8px',
              background: color,
              color: '#141415',
              fontWeight: 700,
              borderRadius: 999,
              transform: 'rotate(-2deg)',
            }}
          >
            {word}
          </div>
          {shape.props.beds ? <div style={{ marginTop: 6 }}>{shape.props.beds} beds</div> : null}
          {shape.props.notes ? <div style={{ marginTop: 4, color: '#a1a1a6' }}>{shape.props.notes}</div> : null}
        </div>
      </HTMLContainer>
    );
  }

  getIndicatorPath(shape: RoomShape) {
    const path = new Path2D();
    path.rect(0, 0, shape.props.w, shape.props.h);
    return path;
  }

  override indicator(shape: RoomShape) {
    return <rect width={shape.props.w} height={shape.props.h} />;
  }

  override onResize(shape: RoomShape, info: TLResizeInfo<RoomShape>) {
    return resizeBox(shape, info);
  }
}
