import { BoardShapeUtil } from './BoardShapeUtil';
import { RoomShapeUtil } from './RoomShapeUtil';

/** Passed to both the local editor and useSync so custom shapes survive a reload. */
export const drawShapeUtils = [BoardShapeUtil, RoomShapeUtil];
