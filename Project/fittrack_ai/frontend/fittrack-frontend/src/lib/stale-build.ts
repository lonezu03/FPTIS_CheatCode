const RELOADED_AT = "ancai-stale-build-reload";
const RETRY_AFTER_MS = 60_000;

/** A page file that no longer exists: a new version was deployed while this tab stayed open. */
export function isMissingChunk(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /dynamically imported module|importing a module script failed|unable to preload css|valid javascript mime type/i.test(message);
}

/** Reloads at most once a minute, so a file that is really broken shows the error instead of looping. */
export function reloadForNewBuild(reload = () => window.location.reload(), now = Date.now()): boolean {
  try {
    if (now - Number(sessionStorage.getItem(RELOADED_AT) ?? 0) < RETRY_AFTER_MS) return false;
    sessionStorage.setItem(RELOADED_AT, String(now));
  } catch {
    return false;
  }
  reload();
  return true;
}
