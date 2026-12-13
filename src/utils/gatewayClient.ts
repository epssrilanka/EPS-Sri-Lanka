// Client-side API Gateway connector.
// Holds the signed Bearer token in JS memory + sessionStorage/IndexedDB (never localStorage)
// paired with the HttpOnly SameSite=None; Secure; Partitioned cookie issued by /api/gateway.

import {
  clearPersistedGatewayToken,
  readPersistedGatewayTokenAsync,
  readPersistedGatewayTokenSync,
  savePersistedGatewayToken,
} from './persistentSession';

let memoryGatewayToken: string | null = readPersistedGatewayTokenSync();

export function getGatewayToken(): string | null {
  return memoryGatewayToken;
}

export async function hydrateGatewayTokenAsync(): Promise<string | null> {
  if (!memoryGatewayToken) {
    memoryGatewayToken = readPersistedGatewayTokenSync();
  }
  if (memoryGatewayToken) return memoryGatewayToken;
  const restored = await readPersistedGatewayTokenAsync();
  if (restored) {
    memoryGatewayToken = restored;
  }
  return memoryGatewayToken;
}

export function setGatewayToken(token: string | null | undefined): void {
  const clean = typeof token === 'string' ? token.trim() : '';
  memoryGatewayToken = clean || null;
  if (memoryGatewayToken) {
    savePersistedGatewayToken(memoryGatewayToken);
  } else {
    clearPersistedGatewayToken();
  }
}

export function clearGatewayToken(): void {
  memoryGatewayToken = null;
  clearPersistedGatewayToken();
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const activeToken = memoryGatewayToken || readPersistedGatewayTokenSync();
  if (activeToken && !memoryGatewayToken) {
    memoryGatewayToken = activeToken;
  }
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    ...(extra || {}),
  };
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
    headers['X-EPS-Gateway-Token'] = activeToken;
  }
  return headers;
}

let inflightBootstrap: Promise<unknown> | null = null;

export function isTransientNetworkError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof DOMException && err.name === 'AbortError') return true;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network error') ||
    lower.includes('load failed') ||
    lower.includes('err_network') ||
    lower.includes('the operation was aborted') ||
    lower.includes('fetch aborted')
  );
}

async function performBootstrapFetch<T = Record<string, unknown>>(): Promise<T> {
  await hydrateGatewayTokenAsync();
  const maxAttempts = 3;
  let lastErr: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new TypeError('Failed to fetch');
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId =
      controller && typeof window !== 'undefined'
        ? window.setTimeout(() => controller.abort(), 25000)
        : null;

    try {
      const res = await fetch('/api/bootstrap', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers: buildAuthHeaders(),
        signal: controller?.signal,
      });
      const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data?.error || `Bootstrap failed (${res.status})`);
      }
      return data;
    } catch (err) {
      lastErr = err;
      const shouldRetry =
        attempt < maxAttempts &&
        isTransientNetworkError(err) &&
        (typeof navigator === 'undefined' || navigator.onLine !== false);
      if (!shouldRetry) {
        throw err;
      }
      const delayMs = attempt === 1 ? 350 : 950;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    } finally {
      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new TypeError('Failed to fetch');
}

export async function fetchBootstrapState<T = Record<string, unknown>>(
  options: { force?: boolean } = {}
): Promise<T> {
  if (inflightBootstrap && !options.force) {
    return inflightBootstrap as Promise<T>;
  }
  const job = performBootstrapFetch<T>().finally(() => {
    if (inflightBootstrap === job) {
      inflightBootstrap = null;
    }
  });
  inflightBootstrap = job;
  return job;
}

export interface GatewayResponse<T = Record<string, unknown>> {
  ok: boolean;
  error?: string;
  gatewayToken?: string | null;
  [key: string]: unknown;
  data?: T;
}

const RETRYABLE_GATEWAY_ACTIONS = new Set([
  'login',
  'login_publisher',
  'login_lecturer',
  'fetch_publisher_dashboard',
  'logout',
  'logout_publisher',
  'logout_lecturer',
  'validate_promo_code',
]);

export async function callGateway<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<GatewayResponse<T> & T> {
  await hydrateGatewayTokenAsync();
  const maxAttempts = RETRYABLE_GATEWAY_ACTIONS.has(action) ? 2 : 1;
  let res: Response | null = null;
  let lastErr: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId =
      controller && typeof window !== 'undefined'
        ? window.setTimeout(() => controller.abort(), 25000)
        : null;
    try {
      res = await fetch('/api/gateway', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ action, payload }),
        signal: controller?.signal,
      });
      if (res.status >= 502 && res.status <= 504 && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        continue;
      }
      break;
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts && isTransientNetworkError(err)) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        continue;
      }
      throw lastErr;
    } finally {
      if (timeoutId !== null && typeof window !== 'undefined') {
        window.clearTimeout(timeoutId);
      }
    }
  }

  if (!res) {
    throw lastErr instanceof Error ? lastErr : new TypeError('Failed to fetch');
  }

  const json = (await res.json().catch(() => ({}))) as GatewayResponse<T> & T;

  if (typeof json?.gatewayToken === 'string' && json.gatewayToken.trim()) {
    setGatewayToken(json.gatewayToken);
  } else if (
    (action === 'logout' || action === 'logout_publisher' || action === 'logout_lecturer') &&
    json?.ok &&
    json.gatewayToken === null
  ) {
    clearGatewayToken();
  }

  if (!res.ok && json?.ok === undefined) {
    return {
      ...json,
      ok: false,
      error: json?.error || `Gateway HTTP ${res.status}`,
    };
  }

  return json;
}
