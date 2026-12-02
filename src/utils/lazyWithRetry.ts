import React, { ComponentType, lazy } from 'react';

const RELOAD_STORAGE_PREFIX = 'eps_lazy_reload_';
const RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
      ? error
      : '';
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk/i.test(
    message
  );
}

export function triggerGuardedChunkReload(chunkKey: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const key = `${RELOAD_STORAGE_PREFIX}${chunkKey}`;
    const prev = Number(window.sessionStorage.getItem(key) || '0');
    const now = Date.now();
    if (!Number.isFinite(prev) || now - prev > RELOAD_COOLDOWN_MS) {
      window.sessionStorage.setItem(key, String(now));
      window.location.reload();
      return true;
    }
  } catch {}
  return false;
}

/**
 * Wraps React.lazy with automatic transient retries and a single guarded reload
 * if a dynamic module chunk becomes stale after a rebuild or dev server restart.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  chunkKey: string
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    const delays = [0, 300, 900];
    let lastError: unknown;

    for (let attempt = 0; attempt < delays.length; attempt++) {
      if (delays[attempt] > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, delays[attempt]));
      }
      try {
        return await importer();
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err)) {
          throw err;
        }
      }
    }

    if (isDynamicImportError(lastError) && triggerGuardedChunkReload(chunkKey)) {
      // Keep React Suspense pending while the browser reloads cleanly
      return new Promise<{ default: T }>(() => {});
    }

    throw lastError;
  });
}
