export function getColomboDateKey(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().split('T')[0];
  }
}

const DEVICE_ID_KEY = 'eps_device_id';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx) === name) {
      return decodeURIComponent(part.slice(idx + 1));
    }
  }
  return null;
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; max-age=31536000; path=/; SameSite=Lax`;
  } catch {
    // Ignore cookie errors in restricted contexts
  }
}

function generateDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `dev_${crypto.randomUUID()}`;
  }
  return `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateDeviceId(): string {
  let id: string | null = null;

  try {
    id = window.localStorage.getItem(DEVICE_ID_KEY);
  } catch {
    // ignore
  }

  if (!id) {
    try {
      id = window.sessionStorage.getItem(DEVICE_ID_KEY);
    } catch {
      // ignore
    }
  }

  if (!id) {
    id = readCookie(DEVICE_ID_KEY);
  }

  if (!id || !id.trim()) {
    id = generateDeviceId();
  }

  try {
    window.localStorage.setItem(DEVICE_ID_KEY, id);
  } catch {
    // ignore
  }
  try {
    window.sessionStorage.setItem(DEVICE_ID_KEY, id);
  } catch {
    // ignore
  }
  writeCookie(DEVICE_ID_KEY, id);

  return id;
}
