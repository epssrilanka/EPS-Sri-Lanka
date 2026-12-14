import { detectQueryLanguage, getKoreanPronunciation } from '../../src/utils/koreanPronunciation';
import {
  classifyDictionaryCategory,
  isCompleteWordEntry,
  sanitizeOptionalEnglish,
} from '../../src/utils/dictionaryAutoSave';
import type { DictionaryWord } from '../../src/types';

export interface DictionaryEdgeEnv {
  SUPABASE_URL?: string;
  VITE_SUPABASE_URL?: string;
  PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_PROJECT_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_SERVICE_KEY?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  PUBLIC_SUPABASE_ANON_KEY?: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}

export interface PopularDictionaryWord {
  korean: string;
  sinhala: string;
  pronunciation: string;
  sinhalaPronunciation: string;
  english?: string;
  category: string;
  searchCount: number;
}

export const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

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

function cleanEnvString(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let s = raw.trim();
  if (
    s.length >= 2 &&
    ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

export function getSupabaseCreds(env: DictionaryEdgeEnv = {}) {
  let sbUrl = (
    cleanEnvString(env.SUPABASE_URL) ||
    cleanEnvString(env.VITE_SUPABASE_URL) ||
    cleanEnvString(env.PUBLIC_SUPABASE_URL) ||
    cleanEnvString(env.NEXT_PUBLIC_SUPABASE_URL) ||
    cleanEnvString(env.SUPABASE_PROJECT_URL)
  ).replace(/\/+$/, '');
  if (sbUrl && !/^https?:\/\//i.test(sbUrl)) {
    sbUrl = `https://${sbUrl}`;
  }
  const sbKey = (
    cleanEnvString(env.SUPABASE_SERVICE_ROLE_KEY) ||
    cleanEnvString(env.SUPABASE_SERVICE_KEY) ||
    cleanEnvString(env.SUPABASE_SECRET_KEY) ||
    cleanEnvString(env.SUPABASE_ANON_KEY) ||
    cleanEnvString(env.VITE_SUPABASE_ANON_KEY) ||
    cleanEnvString(env.PUBLIC_SUPABASE_ANON_KEY) ||
    cleanEnvString(env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ||
    cleanEnvString(env.SUPABASE_PUBLISHABLE_KEY) ||
    cleanEnvString(env.VITE_SUPABASE_PUBLISHABLE_KEY)
  ).trim();
  return { sbUrl, sbKey };
}

export function sbHeaders(sbKey: string, extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: sbKey,
    Authorization: `Bearer ${sbKey}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function getDefaultPopularWords(): PopularDictionaryWord[] {
  return [
    { korean: '안전모', sinhala: 'ආරක්ෂක හිස්වැස්ම', pronunciation: 'an-jeon-mo', sinhalaPronunciation: 'අන්-ජොන්-මෝ', english: 'Safety helmet', category: 'කර්මාන්තශාලා සහ ආරක්ෂාව (Factory & Safety)', searchCount: 24 },
    { korean: '월급', sinhala: 'මාසික වැටුප', pronunciation: 'wol-geup', sinhalaPronunciation: 'වොල්-ග්‍යුප්', english: 'Monthly salary', category: 'කර්මාන්තශාලා සහ ආරක්ෂාව (Factory & Safety)', searchCount: 21 },
    { korean: '병원', sinhala: 'රෝහල', pronunciation: 'byeong-won', sinhalaPronunciation: 'බ්යොං-වොන්', english: 'Hospital', category: 'සෞඛ්‍යය සහ රෝහල (Health & Hospital)', searchCount: 19 },
    { korean: '출근', sinhala: 'වැඩට පැමිණීම', pronunciation: 'chul-geun', sinhalaPronunciation: 'චුල්-ග්‍යුන්', english: 'Going to work', category: 'කර්මාන්තශාලා සහ ආරක්ෂාව (Factory & Safety)', searchCount: 17 },
    { korean: '기숙사', sinhala: 'නේවාසිකාගාරය', pronunciation: 'gi-suk-sa', sinhalaPronunciation: 'ගි-සුක්-සා', english: 'Dormitory', category: 'දෛනික ජීවිතය (Daily Life)', searchCount: 15 },
    { korean: '여권', sinhala: 'විදේශ ගමන් බලපත්‍රය', pronunciation: 'yeo-gwon', sinhalaPronunciation: 'යෝ-ග්වොන්', english: 'Passport', category: 'දෛනික ජීවිතය (Daily Life)', searchCount: 14 },
  ];
}

export async function readPopularWords(env: DictionaryEdgeEnv): Promise<PopularDictionaryWord[]> {
  const { sbUrl, sbKey } = getSupabaseCreds(env);
  if (!sbUrl || !sbKey) return getDefaultPopularWords();
  try {
    const res = await fetch(
      `${sbUrl}/rest/v1/notification_ads?select=id,message&id=eq.dict_trending_counts&limit=1`,
      { headers: sbHeaders(sbKey), signal: AbortSignal.timeout(3500) }
    );
    if (!res.ok) return getDefaultPopularWords();
    const rows = (await res.json()) as Array<{ id: string; message?: string }>;
    if (rows?.[0]?.message) {
      const parsed = JSON.parse(rows[0].message) as PopularDictionaryWord[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .filter((item) => item?.korean && isCompleteWordEntry(item.korean, item.sinhala, item.english))
          .sort((a, b) => (b.searchCount || 0) - (a.searchCount || 0))
          .slice(0, 10);
      }
    }
  } catch {
    // fallback below
  }
  return getDefaultPopularWords();
}

export async function readDeviceQuotaWords(
  env: DictionaryEdgeEnv,
  deviceId: string
): Promise<{ date: string; words: string[]; allDevices: Record<string, string[]> }> {
  const today = getColomboDateKey();
  const { sbUrl, sbKey } = getSupabaseCreds(env);
  if (!sbUrl || !sbKey || !deviceId) {
    return { date: today, words: [], allDevices: {} };
  }
  try {
    const res = await fetch(
      `${sbUrl}/rest/v1/notification_ads?select=id,message&id=eq.eps_dict_device_usage&limit=1`,
      { headers: sbHeaders(sbKey), signal: AbortSignal.timeout(3500) }
    );
    if (!res.ok) return { date: today, words: [], allDevices: {} };
    const rows = (await res.json()) as Array<{ id: string; message?: string }>;
    if (rows?.[0]?.message) {
      const parsed = JSON.parse(rows[0].message) as {
        date?: string;
        devices?: Record<string, string[]>;
      };
      if (parsed?.date === today && parsed.devices && typeof parsed.devices === 'object') {
        const list = Array.isArray(parsed.devices[deviceId]) ? parsed.devices[deviceId] : [];
        return {
          date: today,
          words: list.map((w) => String(w).trim().toLowerCase()).filter(Boolean),
          allDevices: parsed.devices,
        };
      }
    }
  } catch {
    // ignore
  }
  return { date: today, words: [], allDevices: {} };
}

export async function writeDeviceQuotaWords(
  env: DictionaryEdgeEnv,
  date: string,
  allDevices: Record<string, string[]>
): Promise<void> {
  const { sbUrl, sbKey } = getSupabaseCreds(env);
  if (!sbUrl || !sbKey) return;
  try {
    const trimmedEntries = Object.entries(allDevices).slice(-500);
    await fetch(`${sbUrl}/rest/v1/notification_ads`, {
      method: 'POST',
      headers: sbHeaders(sbKey, { Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({
        id: 'eps_dict_device_usage',
        title: 'Dictionary Daily Device Quota',
        message: JSON.stringify({ date, devices: Object.fromEntries(trimmedEntries) }),
        is_active: false,
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // ignore
  }
}

export async function ensureWordSavedInSupabase(
  env: DictionaryEdgeEnv,
  entry: {
    korean: string;
    sinhala: string;
    pronunciation: string;
    english?: string;
    category: string;
    query?: string;
  }
): Promise<DictionaryWord | null> {
  const cleanKorean = entry.korean.trim();
  const cleanSinhala = entry.sinhala.trim();
  const cleanEnglish = sanitizeOptionalEnglish(entry.english);
  if (!isCompleteWordEntry(cleanKorean, cleanSinhala, cleanEnglish, entry.query)) {
    return null;
  }

  const { sbUrl, sbKey } = getSupabaseCreds(env);
  if (!sbUrl || !sbKey) return null;

  try {
    const checkRes = await fetch(
      `${sbUrl}/rest/v1/dictionary_words?select=*&korean=ilike.${encodeURIComponent(cleanKorean)}&limit=1`,
      { headers: sbHeaders(sbKey), signal: AbortSignal.timeout(3500) }
    );
    if (checkRes.ok) {
      const existing = (await checkRes.json()) as Array<Record<string, unknown>>;
      if (existing?.[0]?.id) {
        const r = existing[0];
        return {
          id: String(r.id),
          korean: String(r.korean || cleanKorean).trim(),
          pronunciation: String(r.pronunciation || entry.pronunciation || ''),
          sinhala: String(r.sinhala || cleanSinhala).trim(),
          english: r.english ? String(r.english) : undefined,
          category: String(r.category || entry.category || 'දෛනික ජීවිතය (Daily Life)'),
          dateAdded: String(r.date_added || getColomboDateKey()),
        };
      }
    }

    const resolvedCategory =
      entry.category || classifyDictionaryCategory(cleanKorean, cleanSinhala, cleanEnglish);

    await fetch(`${sbUrl}/rest/v1/dictionary_categories`, {
      method: 'POST',
      headers: sbHeaders(sbKey, { Prefer: 'resolution=ignore-duplicates,return=minimal' }),
      body: JSON.stringify({ name: resolvedCategory }),
      signal: AbortSignal.timeout(3000),
    }).catch(() => {});

    const newWord: DictionaryWord = {
      id: `dict_auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      korean: cleanKorean,
      pronunciation: entry.pronunciation,
      sinhala: cleanSinhala,
      english: cleanEnglish,
      category: resolvedCategory,
      dateAdded: getColomboDateKey(),
    };

    const insertRes = await fetch(`${sbUrl}/rest/v1/dictionary_words`, {
      method: 'POST',
      headers: sbHeaders(sbKey, { Prefer: 'resolution=merge-duplicates,return=representation' }),
      body: JSON.stringify({
        id: newWord.id,
        korean: newWord.korean,
        pronunciation: newWord.pronunciation,
        sinhala: newWord.sinhala,
        english: newWord.english || null,
        category: newWord.category,
        example_sentence_korean: null,
        example_sentence_sinhala: null,
        date_added: newWord.dateAdded,
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (!insertRes.ok) return null;
    return newWord;
  } catch {
    return null;
  }
}

export async function translatePairEdge(
  text: string,
  sl: 'ko' | 'si' | 'en',
  tl: 'ko' | 'si' | 'en'
): Promise<{ primary: string; alternates: string[] }> {
  const clean = text.trim().slice(0, 150);
  if (!clean || sl === tl) return { primary: clean, alternates: [] };
  try {
    const res = await fetch(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&dt=bd&q=${encodeURIComponent(
        clean
      )}`,
      { headers: { 'User-Agent': BROWSER_UA }, signal: AbortSignal.timeout(3500) }
    );
    if (res.ok) {
      const data = (await res.json()) as unknown[];
      const sentences = Array.isArray(data?.[0]) ? (data[0] as Array<unknown[]>) : [];
      const primary = sentences
        .map((s) => (typeof s?.[0] === 'string' ? s[0] : ''))
        .join(' ')
        .trim();
      const dictBlocks = Array.isArray(data?.[1]) ? (data[1] as Array<unknown[]>) : [];
      const alts: string[] = [];
      for (const blk of dictBlocks) {
        const terms = Array.isArray(blk?.[1]) ? (blk[1] as string[]) : [];
        for (const t of terms) {
          const ct = String(t || '').trim();
          if (ct && ct !== primary && ct.length <= 32 && !alts.includes(ct)) {
            alts.push(ct);
            if (alts.length >= 3) break;
          }
        }
        if (alts.length >= 3) break;
      }
      if (primary) return { primary, alternates: alts };
    }
  } catch {
    // fallback below
  }

  try {
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${sl}|${tl}`,
      { headers: { 'User-Agent': BROWSER_UA }, signal: AbortSignal.timeout(4000) }
    );
    if (res.ok) {
      const data = (await res.json()) as { responseData?: { translatedText?: string } };
      const primary = String(data.responseData?.translatedText || '').trim();
      if (primary && !primary.includes('***')) return { primary, alternates: [] };
    }
  } catch {
    // ignore
  }

  return { primary: '', alternates: [] };
}

export { detectQueryLanguage, getKoreanPronunciation, classifyDictionaryCategory, isCompleteWordEntry, sanitizeOptionalEnglish };
