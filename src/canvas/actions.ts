import { createContext, useContext } from 'react';

/** Structural canvas operations, provided by CanvasApp. Every destructive one is undoable (⌘Z). */
export interface CanvasActions {
  removeBoards: (ids: string[]) => void;
  duplicateBoards: (ids: string[]) => void;
  toggleCollapse: (id: string) => void;
  groupSelection: () => void;
  ungroup: (frameId: string) => void;
  alignSelection: (how: 'left' | 'top' | 'right' | 'bottom' | 'hcenter' | 'vcenter') => void;
  distributeSelection: (axis: 'x' | 'y') => void;
  tidy: (scope: 'selection' | 'all') => void;
  undo: () => void;
  redo: () => void;
}

export const ActionsContext = createContext<CanvasActions | null>(null);

export function useCanvasActions(): CanvasActions {
  const v = useContext(ActionsContext);
  if (!v) throw new Error('useCanvasActions must be used inside <CanvasApp>');
  return v;
}
