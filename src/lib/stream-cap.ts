// Live streams (SSE) a single person may hold open in this process. A runaway client or a script
// opening hundreds of tabs would otherwise hold one database listener slot and a timer each.
const MAX_PER_USER = 6;
const open = new Map<string, number>();

/** Reserves a stream slot; returns a release function, or null when the person is at the cap. */
export function acquireStream(userId: string): (() => void) | null {
  const n = open.get(userId) ?? 0;
  if (n >= MAX_PER_USER) return null;
  open.set(userId, n + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const left = (open.get(userId) ?? 1) - 1;
    if (left <= 0) open.delete(userId);
    else open.set(userId, left);
  };
}
