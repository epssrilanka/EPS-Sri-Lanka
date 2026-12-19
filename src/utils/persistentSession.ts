// ============================================================================
// Persistent 72-Hour Multi-Layer Session Storage
// (LocalStorage + SessionStorage + IndexedDB + Partitioned Cookie)
// Resilient across browser refreshes, hard reloads, iOS Safari, Android Chrome, & preview iframes.
// ============================================================================

export const SESSION_TTL_MS = 72 * 60 * 60 * 1000; // 72 hours

const STUDENT_SESSION_KEY = 'eps_student_session_72h';
const PUBLISHER_SESSION_KEY = 'eps_publisher_session_72h';
const PUB_CHAT_SESSION_KEY = 'eps_publisher_chat_token_72h';
const LEGACY_AUTH_SESSION_KEY = 'eps_auth_session';

const IDB_NAME = 'eps_sri_lanka_auth_store';
const IDB_STORE = 'sessions';

interface StoredEnvelope<T> {
  data: T;
  expiresAt: number;
  updatedAt: number;
}

function isEnvelopeValid<T>(raw: unknown): raw is StoredEnvelope<T> {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as StoredEnvelope<T>;
  return (
    obj.data !== undefined &&
    obj.data !== null &&
    typeof obj.expiresAt === 'number' &&
    obj.expiresAt > Date.now()
  );
}

function readCookieRaw(name: string): string | null {
  if (typeof document === 'undefined') return null;
  try {
    const cookieStr = document.cookie || '';
    if (!cookieStr) return null;
    const parts = cookieStr.split('; ');
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      if (part.slice(0, idx) === name) {
        return decodeURIComponent(part.slice(idx + 1));
      }
    }
  } catch {
    // Ignore cookie parsing errors
  }
  return null;
}

function writeCookieRaw(name: string, value: string, maxAgeSec: number): void {
  if (typeof document === 'undefined') return;
  try {
    const isHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:';
    const isIframe =
      typeof window !== 'undefined' &&
      (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();
    const encoded = encodeURIComponent(value);
    if (maxAgeSec <= 0) {
      document.cookie = `${name}=; max-age=0; path=/; SameSite=Lax${isHttps ? '; Secure' : ''}`;
      if (isHttps) {
        document.cookie = `${name}=; max-age=0; path=/; SameSite=None; Secure; Partitioned`;
        document.cookie = `${name}=; max-age=0; path=/; SameSite=None; Secure`;
      }
      return;
    }
    if (isHttps && isIframe) {
      document.cookie = `${name}=${encoded}; max-age=${maxAgeSec}; path=/; SameSite=None; Secure; Partitioned`;
      if (!readCookieRaw(name)) {
        document.cookie = `${name}=${encoded}; max-age=${maxAgeSec}; path=/; SameSite=None; Secure`;
      }
    } else {
      document.cookie = `${name}=${encoded}; max-age=${maxAgeSec}; path=/; SameSite=Lax${isHttps ? '; Secure' : ''}`;
    }
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

function readLocalStorageRaw(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalStorageRaw(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore Private Mode / quota errors
  }
}

function removeLocalStorageRaw(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore errors
  }
}

function readSessionStorageRaw(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionStorageRaw(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore Private Mode / quota errors
  }
}

function removeSessionStorageRaw(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore errors
  }
}

function openSessionDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        } catch {}
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdbValue(key: string, value: unknown): Promise<void> {
  const db = await openSessionDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(value, key);
      tx.oncomplete = () => {
        try {
          db.close();
        } catch {}
        resolve();
      };
      tx.onerror = () => {
        try {
          db.close();
        } catch {}
        resolve();
      };
      tx.onabort = () => {
        try {
          db.close();
        } catch {}
        resolve();
      };
    });
  } catch {
    try {
      db.close();
    } catch {}
  }
}

async function readIdbValue<T>(key: string): Promise<T | null> {
  const db = await openSessionDb();
  if (!db) return null;
  try {
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const res = (req.result as T | undefined) ?? null;
        try {
          db.close();
        } catch {}
        resolve(res);
      };
      req.onerror = () => {
        try {
          db.close();
        } catch {}
        resolve(null);
      };
    });
  } catch {
    try {
      db.close();
    } catch {}
    return null;
  }
}

async function deleteIdbValue(key: string): Promise<void> {
  const db = await openSessionDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.delete(key);
      tx.oncomplete = () => {
        try {
          db.close();
        } catch {}
        resolve();
      };
      tx.onerror = () => {
        try {
          db.close();
        } catch {}
        resolve();
      };
    });
  } catch {
    try {
      db.close();
    } catch {}
  }
}

function readSyncEnvelope<T>(key: string, legacyKey?: string): T | null {
  const sources = [readSessionStorageRaw(key), readLocalStorageRaw(key), readCookieRaw(key)];
  for (const raw of sources) {
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      if (isEnvelopeValid<T>(parsed)) {
        return parsed.data;
      }
    } catch {}
  }

  if (legacyKey) {
    const legacyRaw = readSessionStorageRaw(legacyKey) || readLocalStorageRaw(legacyKey);
    if (legacyRaw) {
      try {
        return JSON.parse(legacyRaw) as T;
      } catch {}
    }
  }
  return null;
}

const envelopeEpochMap = new Map<string, number>();

function bumpEnvelopeEpoch(key: string): number {
  const next = (envelopeEpochMap.get(key) || 0) + 1;
  envelopeEpochMap.set(key, next);
  return next;
}

function getEnvelopeEpoch(key: string): number {
  return envelopeEpochMap.get(key) || 0;
}

function writeEnvelope<T>(key: string, data: T, ttlMs: number = SESSION_TTL_MS): void {
  bumpEnvelopeEpoch(key);
  const envelope: StoredEnvelope<T> = {
    data,
    expiresAt: Date.now() + ttlMs,
    updatedAt: Date.now(),
  };
  const serialized = JSON.stringify(envelope);
  writeSessionStorageRaw(key, serialized);
  writeLocalStorageRaw(key, serialized);
  // Cookies have ~4KB limit per cookie; write cookie if under safe threshold
  if (serialized.length < 3600) {
    writeCookieRaw(key, serialized, Math.floor(ttlMs / 1000));
  }
  void writeIdbValue(key, envelope);
}

function clearEnvelope(key: string, legacyKey?: string): Promise<void> {
  bumpEnvelopeEpoch(key);
  removeSessionStorageRaw(key);
  removeLocalStorageRaw(key);
  writeCookieRaw(key, '', 0);
  if (legacyKey) {
    removeSessionStorageRaw(legacyKey);
    removeLocalStorageRaw(legacyKey);
  }
  return deleteIdbValue(key);
}

async function readAsyncEnvelope<T>(key: string): Promise<T | null> {
  const epochAtStart = getEnvelopeEpoch(key);
  const syncVal = readSyncEnvelope<T>(key);
  if (syncVal !== null) return syncVal;
  const idbVal = await readIdbValue<StoredEnvelope<T>>(key);
  // Abort hydration if clearEnvelope or writeEnvelope happened while IndexedDB read was pending
  if (getEnvelopeEpoch(key) !== epochAtStart) {
    return null;
  }
  if (isEnvelopeValid<T>(idbVal)) {
    // Re-populate fast sync stores for subsequent refreshes
    const remainingMs = Math.max(60_000, idbVal.expiresAt - Date.now());
    const serialized = JSON.stringify(idbVal);
    writeSessionStorageRaw(key, serialized);
    writeLocalStorageRaw(key, serialized);
    if (serialized.length < 3600) {
      writeCookieRaw(key, serialized, Math.floor(remainingMs / 1000));
    }
    return idbVal.data;
  }
  if (idbVal) {
    void deleteIdbValue(key);
  }
  return null;
}

// ---------- Student & Admin 72h Session Helpers ----------
export function readPersistedUserSync<T>(): T | null {
  return readSyncEnvelope<T>(STUDENT_SESSION_KEY, LEGACY_AUTH_SESSION_KEY);
}

export async function readPersistedUserAsync<T>(): Promise<T | null> {
  return readAsyncEnvelope<T>(STUDENT_SESSION_KEY);
}

export function savePersistedUser<T>(user: T): void {
  writeEnvelope<T>(STUDENT_SESSION_KEY, user, SESSION_TTL_MS);
  try {
    writeSessionStorageRaw(LEGACY_AUTH_SESSION_KEY, JSON.stringify(user));
  } catch {}
}

export function clearPersistedUser(): void {
  void clearEnvelope(STUDENT_SESSION_KEY, LEGACY_AUTH_SESSION_KEY);
}

export async function clearPersistedUserAsync(): Promise<void> {
  await clearEnvelope(STUDENT_SESSION_KEY, LEGACY_AUTH_SESSION_KEY);
}

// ---------- Publisher 72h Token Helpers ----------
export interface PersistedPublisherSession {
  token: string;
  email?: string;
}

export function readPersistedPublisherSync(): PersistedPublisherSession | null {
  return readSyncEnvelope<PersistedPublisherSession>(PUBLISHER_SESSION_KEY);
}

export async function readPersistedPublisherAsync(): Promise<PersistedPublisherSession | null> {
  return readAsyncEnvelope<PersistedPublisherSession>(PUBLISHER_SESSION_KEY);
}

export function savePersistedPublisher(session: PersistedPublisherSession): void {
  writeEnvelope<PersistedPublisherSession>(PUBLISHER_SESSION_KEY, session, SESSION_TTL_MS);
}

export function clearPersistedPublisher(): void {
  clearEnvelope(PUBLISHER_SESSION_KEY);
}

// ---------- Publisher Live Chat Guest/Applicant 72h Token Helpers ----------
export interface PersistedPublisherChatSession {
  sessionId: string;
  chatToken: string;
  name?: string;
  email?: string;
  whatsapp?: string;
}

export function readPersistedPublisherChatSync(): PersistedPublisherChatSession | null {
  return readSyncEnvelope<PersistedPublisherChatSession>(PUB_CHAT_SESSION_KEY);
}

export async function readPersistedPublisherChatAsync(): Promise<PersistedPublisherChatSession | null> {
  return readAsyncEnvelope<PersistedPublisherChatSession>(PUB_CHAT_SESSION_KEY);
}

export function savePersistedPublisherChat(session: PersistedPublisherChatSession): void {
  writeEnvelope<PersistedPublisherChatSession>(PUB_CHAT_SESSION_KEY, session, SESSION_TTL_MS);
}

export function clearPersistedPublisherChat(): void {
  clearEnvelope(PUB_CHAT_SESSION_KEY);
}

// ---------- Lecturer 72h Session Helpers ----------
const LECTURER_SESSION_KEY = 'eps_lecturer_session_72h';

export interface PersistedLecturerSession {
  lecturerId: string;
  email?: string;
}

export function readPersistedLecturerSync(): PersistedLecturerSession | null {
  return readSyncEnvelope<PersistedLecturerSession>(LECTURER_SESSION_KEY);
}

export async function readPersistedLecturerAsync(): Promise<PersistedLecturerSession | null> {
  return readAsyncEnvelope<PersistedLecturerSession>(LECTURER_SESSION_KEY);
}

export function savePersistedLecturer(session: PersistedLecturerSession): void {
  if (!session?.lecturerId) return;
  writeEnvelope<PersistedLecturerSession>(LECTURER_SESSION_KEY, session, SESSION_TTL_MS);
}

export function clearPersistedLecturer(): void {
  void clearEnvelope(LECTURER_SESSION_KEY);
}

export async function clearPersistedLecturerAsync(): Promise<void> {
  await clearEnvelope(LECTURER_SESSION_KEY);
}

// ---------- Signed Gateway Token 72h Helpers (LocalStorage + SessionStorage + Cookie + IndexedDB) ----------
const GATEWAY_TOKEN_SESSION_KEY = 'eps_gateway_token_72h';

export function readPersistedGatewayTokenSync(): string | null {
  const token = readSyncEnvelope<string>(GATEWAY_TOKEN_SESSION_KEY);
  return typeof token === 'string' && token.trim() ? token.trim() : null;
}

export async function readPersistedGatewayTokenAsync(): Promise<string | null> {
  const token = await readAsyncEnvelope<string>(GATEWAY_TOKEN_SESSION_KEY);
  return typeof token === 'string' && token.trim() ? token.trim() : null;
}

export function savePersistedGatewayToken(token: string): void {
  const clean = String(token || '').trim();
  if (!clean) return;
  writeEnvelope<string>(GATEWAY_TOKEN_SESSION_KEY, clean, SESSION_TTL_MS);
}

export function clearPersistedGatewayToken(): void {
  void clearEnvelope(GATEWAY_TOKEN_SESSION_KEY);
}

export async function clearPersistedGatewayTokenAsync(): Promise<void> {
  await clearEnvelope(GATEWAY_TOKEN_SESSION_KEY);
}

// ---------- Mobile Keyboard & Copy-Paste Input Sanitization Helpers ----------
const INVISIBLE_AUTH_CHARS_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u061C\u180E]/g;
const EXOTIC_SPACE_CHARS_RE = /[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g;

export function sanitizeMobileAuthInput(val: string): string {
  return String(val || '')
    .normalize('NFKC')
    .replace(INVISIBLE_AUTH_CHARS_RE, '')
    .replace(EXOTIC_SPACE_CHARS_RE, ' ')
    .trim();
}

export function sanitizeMobilePasswordInput(val: string): string {
  return String(val || '')
    .normalize('NFKC')
    .replace(INVISIBLE_AUTH_CHARS_RE, '')
    .replace(EXOTIC_SPACE_CHARS_RE, ' ')
    .trim();
}
