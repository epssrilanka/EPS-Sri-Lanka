// Client-side API Gateway connector.
// Holds the signed Bearer token strictly in JavaScript memory (never localStorage or sessionStorage)
// while pairing with the HttpOnly SameSite=Lax cookie issued by /api/gateway.

let memoryGatewayToken: string | null = null;

export function getGatewayToken(): string | null {
  return memoryGatewayToken;
}

export function setGatewayToken(token: string | null | undefined): void {
  const clean = typeof token === 'string' ? token.trim() : '';
  memoryGatewayToken = clean || null;
}

export function clearGatewayToken(): void {
  memoryGatewayToken = null;
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (memoryGatewayToken) {
    headers.Authorization = `Bearer ${memoryGatewayToken}`;
  }
  return headers;
}

export async function fetchBootstrapState<T = Record<string, unknown>>(): Promise<T> {
  const res = await fetch('/api/bootstrap', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    headers: buildAuthHeaders(),
  });
  const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `Bootstrap failed (${res.status})`);
  }
  return data;
}

export interface GatewayResponse<T = Record<string, unknown>> {
  ok: boolean;
  error?: string;
  gatewayToken?: string;
  [key: string]: unknown;
  data?: T;
}

export async function callGateway<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<GatewayResponse<T> & T> {
  const res = await fetch('/api/gateway', {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ action, payload }),
  });

  const json = (await res.json().catch(() => ({}))) as GatewayResponse<T> & T;

  if (typeof json?.gatewayToken === 'string' && json.gatewayToken.trim()) {
    setGatewayToken(json.gatewayToken);
  }
  if (action === 'logout' && json?.ok) {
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
