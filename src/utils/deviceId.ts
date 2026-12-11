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

export function getColomboClockParts(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  dateStr: string;
} {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = fmt.formatToParts(now);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || '0');
    const year = get('year');
    const month = get('month');
    const day = get('day');
    const hourRaw = get('hour');
    const hour = hourRaw === 24 ? 0 : hourRaw;
    const minute = get('minute');
    const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { year, month, day, hour, minute, dateStr };
  } catch {
    const shifted = new Date(now.getTime() + 5.5 * 3600 * 1000);
    const year = shifted.getUTCFullYear();
    const month = shifted.getUTCMonth() + 1;
    const day = shifted.getUTCDate();
    const hour = shifted.getUTCHours();
    const minute = shifted.getUTCMinutes();
    const dateStr = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { year, month, day, hour, minute, dateStr };
  }
}

export function getColombo8amCycleKey(now: Date = new Date()): string {
  const p = getColomboClockParts(now);
  if (p.hour >= 8) {
    return p.dateStr;
  }
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day));
  d.setUTCDate(d.getUTCDate() - 1);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

export function getNext8amColomboTimestamp(now: Date = new Date()): number {
  const p = getColomboClockParts(now);
  const baseDate = new Date(Date.UTC(p.year, p.month - 1, p.day));
  if (p.hour >= 8) {
    baseDate.setUTCDate(baseDate.getUTCDate() + 1);
  }
  const nextDateStr = `${baseDate.getUTCFullYear()}-${String(
    baseDate.getUTCMonth() + 1
  ).padStart(2, '0')}-${String(baseDate.getUTCDate()).padStart(2, '0')}`;
  return new Date(`${nextDateStr}T08:00:00+05:30`).getTime();
}

export function formatCountdownToNext8am(now: Date = new Date()): {
  hours: number;
  minutes: number;
  seconds: number;
  text: string;
} {
  const diffMs = Math.max(0, getNext8amColomboTimestamp(now) - now.getTime());
  const totalSec = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    hours,
    minutes,
    seconds,
    text: `${String(hours).padStart(2, '0')}h : ${String(minutes).padStart(2, '0')}m : ${String(
      seconds
    ).padStart(2, '0')}s`,
  };
}

export function computeDeterministicLiveOnlineCount(nowMs: number = Date.now()): number {
  const tMin = nowMs / 60000;
  // Smooth sum of sines strictly within [-1, 1], mapped smoothly onto [300, 1800].
  // Because frequencies are gentle in epoch minutes, consecutive 3s ticks change by 0 or ±1 only.
  const wave =
    0.58 * Math.sin(tMin * 0.011 + 0.4) +
    0.27 * Math.sin(tMin * 0.029 + 1.7) +
    0.15 * Math.sin(tMin * 0.067 + 3.1);
  const normalized = Math.max(0, Math.min(1, (wave + 1) / 2));
  return Math.round(300 + normalized * 1500);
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
    const isHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:';
    document.cookie = `${name}=${encodeURIComponent(value)}; max-age=31536000; path=/; SameSite=Lax${isHttps ? '; Secure' : ''}`;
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
  let id: string | null = readCookie(DEVICE_ID_KEY);

  if (!id) {
    try {
      id = window.sessionStorage.getItem(DEVICE_ID_KEY);
    } catch {
      // ignore
    }
  }

  if (!id || !id.trim()) {
    id = generateDeviceId();
  }

  try {
    window.sessionStorage.setItem(DEVICE_ID_KEY, id);
  } catch {
    // ignore
  }
  writeCookie(DEVICE_ID_KEY, id);

  return id;
}
