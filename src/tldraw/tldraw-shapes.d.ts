import type { BoardShapeProps, RoomShapeProps } from './types';

declare module '@tldraw/tlschema' {
  interface TLGlobalShapePropsMap {
    board: BoardShapeProps;
    room: RoomShapeProps;
  }
}
