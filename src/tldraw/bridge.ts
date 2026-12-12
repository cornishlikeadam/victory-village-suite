/** The draw surface registers this so a room card can focus that unit without importing the app. */
let focusRoom: ((roomId: string) => void) | null = null;

export function setDrawRoomFocus(handler: ((roomId: string) => void) | null) {
  focusRoom = handler;
}

export function focusDrawRoom(roomId: string) {
  focusRoom?.(roomId);
}
