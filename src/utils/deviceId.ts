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

export function computeLiveOnlineBaseline(nowMs: number = Date.now()): number {
  // Sri Lanka (UTC+5:30) active study curve: quieter late night, steady day, busiest 18:00-23:00
  const { hour, minute } = getColomboClockParts(new Date(nowMs));
  const hourFloat = hour + minute / 60;
  let timeTarget = 840;
  if (hourFloat >= 0 && hourFloat < 5.5) {
    timeTarget = 380 + (hourFloat / 5.5) * 90;
  } else if (hourFloat >= 5.5 && hourFloat < 10) {
    timeTarget = 470 + ((hourFloat - 5.5) / 4.5) * 420;
  } else if (hourFloat >= 10 && hourFloat < 17) {
    timeTarget = 890 + Math.sin(((hourFloat - 10) / 7) * Math.PI) * 210;
  } else if (hourFloat >= 17 && hourFloat < 22.5) {
    timeTarget = 1040 + Math.sin(((hourFloat - 17) / 5.5) * Math.PI) * 430;
  } else {
    timeTarget = 720 - ((hourFloat - 22.5) / 1.5) * 220;
  }

  // Gentle organic tide so consecutive loads start at realistic varied values
  const tMin = nowMs / 60000;
  const tide =
    45 * Math.sin(tMin * 0.043 + 0.7) +
    28 * Math.sin(tMin * 0.11 + 2.3) +
    19 * Math.cos(tMin * 0.27 + 1.1);

  return Math.round(Math.max(320, Math.min(1790, timeTarget + tide)));
}

export function computeDeterministicLiveOnlineCount(nowMs: number = Date.now()): number {
  const base = computeLiveOnlineBaseline(nowMs);
  const microOffset = Math.floor(Math.random() * 19) - 9;
  return Math.max(320, Math.min(1820, base + microOffset));
}

export function stepOrganicLiveOnlineCount(currentCount: number, nowMs: number = Date.now()): number {
  const baseline = computeLiveOnlineBaseline(nowMs);
  const drift = baseline - currentCount;

  // Varied non-uniform deltas (-9 to +10) so updates never tick +-1 like a clock
  const magnitudes = [1, 2, 2, 3, 4, 5, 6, 7, 9, 11];
  const stepSize = magnitudes[Math.floor(Math.random() * magnitudes.length)];

  // Slight gravity toward time-of-day baseline mixed with independent up/down randomness
  const upProbability = Math.max(0.28, Math.min(0.72, 0.5 + drift / 260));
  const direction = Math.random() < upProbability ? 1 : -1;

  // Occasional brief hold (0 change ~10% of ticks) or asymmetric jump
  if (Math.random() < 0.08) {
    return currentCount;
  }

  const next = currentCount + direction * stepSize;
  return Math.max(310, Math.min(1840, next));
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
