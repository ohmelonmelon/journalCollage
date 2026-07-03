import { useState, useCallback } from 'react';

const MAX_HISTORY_ENTRIES = 100;

interface HistoryState<T> {
  entries: T[];
  index: number;
}

interface UseHistoryResult<T> {
  state: T;
  setState: (newState: T) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  pushState: (newState: T) => void;
}

export function useHistory<T>(initialState: T): UseHistoryResult<T> {
  const [history, setHistory] = useState<HistoryState<T>>({
    entries: [initialState],
    index: 0,
  });

  const state = history.entries[history.index];

  const undo = useCallback(() => {
    setHistory((prev) => ({
      ...prev,
      index: Math.max(0, prev.index - 1),
    }));
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => ({
      ...prev,
      index: Math.min(prev.entries.length - 1, prev.index + 1),
    }));
  }, []);

  const pushState = useCallback((newState: T) => {
    setHistory((prev) => {
      const entries = [...prev.entries.slice(0, prev.index + 1), newState];
      const limitedEntries = entries.slice(-MAX_HISTORY_ENTRIES);
      return {
        entries: limitedEntries,
        index: limitedEntries.length - 1,
      };
    });
  }, []);

  const setState = useCallback((newState: T) => {
    setHistory((prev) => {
      const entries = [...prev.entries];
      entries[prev.index] = newState;
      return { ...prev, entries };
    });
  }, []);

  return {
    state,
    setState,
    undo,
    redo,
    canUndo: history.index > 0,
    canRedo: history.index < history.entries.length - 1,
    pushState
  };
}
