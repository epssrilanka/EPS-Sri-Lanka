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
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|ChunkLoadError|Loading chunk|Unexpected token\s*['"`]?<|Load failed|dynamically imported module/i.test(
    message
  );
}

async function clearRuntimeCachesBestEffort(): Promise<void> {
  if (typeof window === 'undefined') return;
  const tasks: Promise<unknown>[] = [];

  try {
    if ('caches' in window && window.caches?.keys) {
      tasks.push(
        window.caches
          .keys()
          .then((keys) => Promise.all(keys.map((k) => window.caches.delete(k))))
          .catch(() => {})
      );
    }
  } catch {}

  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker?.getRegistrations) {
      tasks.push(
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {})
      );
    }
  } catch {}

  if (tasks.length > 0) {
    await Promise.race([
      Promise.allSettled(tasks),
      new Promise<void>((resolve) => window.setTimeout(resolve, 500)),
    ]);
  }
}

export async function clearAppCachesAndReload(options?: {
  clearStorageKeys?: string[];
  clearSessionStorage?: boolean;
}): Promise<void> {
  if (typeof window === 'undefined') return;

  if (Array.isArray(options?.clearStorageKeys)) {
    for (const k of options.clearStorageKeys) {
      try {
        window.localStorage.removeItem(k);
      } catch {}
    }
  }
  if (options?.clearSessionStorage) {
    try {
      window.sessionStorage.clear();
    } catch {}
  }

  await clearRuntimeCachesBestEffort();

  try {
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('_eps_r', String(Date.now()));
    window.location.replace(nextUrl.toString());
  } catch {
    window.location.reload();
  }
}

export function triggerGuardedChunkReload(chunkKey: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const key = `${RELOAD_STORAGE_PREFIX}${chunkKey}`;
    const prev = Number(window.sessionStorage.getItem(key) || '0');
    const now = Date.now();
    if (!Number.isFinite(prev) || now - prev > RELOAD_COOLDOWN_MS) {
      window.sessionStorage.setItem(key, String(now));
      void clearAppCachesAndReload();
      return true;
    }
  } catch {}
  return false;
}

/**
 * Wraps React.lazy with automatic transient retries and a single guarded
 * cache-busted reload if a dynamic module chunk becomes stale on mobile/Safari.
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
