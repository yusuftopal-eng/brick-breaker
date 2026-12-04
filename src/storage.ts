const KEY = 'brick-breaker-best';

/** Best score in localStorage; silently does nothing where storage is unavailable (private mode, iframes). */
export function loadBest(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(score: number): void {
  try {
    localStorage.setItem(KEY, String(score));
  } catch {
    /* ignore */
  }
}
