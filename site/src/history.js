// Undo and redo for the settings. Record the settings just before each change; undo hands back the last ones.

export function createHistory(limit = 100) {
  const back = [], ahead = [];
  return {
    /** The settings as they were before a change. A new change forgets what could be redone. */
    record(before) {
      back.push(before);
      if (back.length > limit) back.shift();
      ahead.length = 0;
    },
    canUndo: () => back.length > 0,
    canRedo: () => ahead.length > 0,
    /** The settings to go back to; `now` is kept for redo. */
    undo(now) {
      if (!back.length) return null;
      ahead.push(now);
      return back.pop();
    },
    redo(now) {
      if (!ahead.length) return null;
      back.push(now);
      return ahead.pop();
    },
  };
}
