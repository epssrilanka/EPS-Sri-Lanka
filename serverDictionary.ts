import type express from 'express';
import { detectQueryLanguage, getKoreanPronunciation } from './src/utils/koreanPronunciation';
import {
  classifyDictionaryCategory,
  isCompleteWordEntry,
  sanitizeOptionalEnglish,
} from './src/utils/dictionaryAutoSave';
import { PDF_DICTIONARY_WORDS } from './src/data/pdfDictionaryWords';
import type { DictionaryWord } from './src/types';

export { classifyDictionaryCategory };

export interface DictionaryLookupPayload {
  query: string;
  sourceLang: 'ko' | 'si' | 'en';
  korean: string;
  sinhala: string;
  english?: string;
  pronunciation: string;
  sinhalaPronunciation: string;
  category: string;
  alternateMeanings?: string[];
  searchCount: number;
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

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

function getSupabaseUrl(): string {
  return (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
}

function getSupabaseKey(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
}

const LOOKUP_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const TTS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_LOOKUP_CACHE = 1000;
const MAX_TTS_CACHE = 350;

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function sbHeaders(extra?: Record<string, string>): Record<string, string> {
  const key = getSupabaseKey();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

export function attachDictionaryServer(app: express.Application) {
  const lookupCache = new Map<string, CacheEntry<DictionaryLookupPayload>>();
  const ttsCache = new Map<string, CacheEntry<Buffer>>();

  // Fast in-memory index synced with Supabase dictionary_words & trending counts
  const dbWordsById = new Map<string, DictionaryWord>();
  const dbWordsByKorean = new Map<string, DictionaryWord>();
  const dbWordsBySinhala = new Map<string, DictionaryWord>();
  const knownCategories = new Set<string>();
  const trendingMap = new Map<string, PopularDictionaryWord>();

  const getColomboDateKey = (date: Date = new Date()): string => {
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
  };

  let deviceQuotaDate = getColomboDateKey();
  const deviceDailyWords = new Map<string, string[]>();

  let trendingFlushTimer: ReturnType<typeof setTimeout> | null = null;
  let deviceQuotaFlushTimer: ReturnType<typeof setTimeout> | null = null;

  function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
    const hit = map.get(key);
    if (!hit) return null;
    if (hit.expiresAt < Date.now()) {
      map.delete(key);
      return null;
    }
    return hit.value;
  }

  function setCached<T>(
    map: Map<string, CacheEntry<T>>,
    key: string,
    value: T,
    max: number,
    ttl: number
  ) {
    if (map.size >= max) {
      const oldestKey = map.keys().next().value;
      if (oldestKey !== undefined) map.delete(oldestKey);
    }
    map.set(key, { value, expiresAt: Date.now() + ttl });
  }

  function indexWord(w: DictionaryWord, overwrite = false) {
    dbWordsById.set(w.id, w);
    const kKey = w.korean.trim().toLowerCase();
    const sKey = w.sinhala.trim().toLowerCase();
    if (kKey && (overwrite || !dbWordsByKorean.has(kKey))) dbWordsByKorean.set(kKey, w);
    if (sKey && (overwrite || !dbWordsBySinhala.has(sKey))) dbWordsBySinhala.set(sKey, w);
    if (w.category) knownCategories.add(w.category);
  }

  // Immediately index curated PDF words so instant lookups work even before DB hydrate finishes
  for (const pdfW of PDF_DICTIONARY_WORDS) {
    indexWord(pdfW, false);
  }

  async function fetchAllSupabaseDictionaryWords(): Promise<Array<Record<string, unknown>>> {
    const sbUrl = getSupabaseUrl();
    const sbKey = getSupabaseKey();
    if (!sbUrl || !sbKey) return [];
    const PAGE_SIZE = 1000;
    const allRows: Array<Record<string, unknown>> = [];
    let offset = 0;
    while (true) {
      const res = await fetch(
        `${sbUrl}/rest/v1/dictionary_words?select=*&order=id.asc&limit=${PAGE_SIZE}&offset=${offset}`,
        { headers: sbHeaders() }
      );
      if (!res.ok) break;
      const rows = (await res.json()) as Array<Record<string, unknown>>;
      if (!Array.isArray(rows) || rows.length === 0) break;
      allRows.push(...rows);
      if (rows.length < PAGE_SIZE) break;
      offset += PAGE_SIZE;
    }
    return allRows;
  }

  async function hydrateDictionaryFromSupabase() {
    const sbUrl = getSupabaseUrl();
    const sbKey = getSupabaseKey();
    if (!sbUrl || !sbKey) return;
    try {
      const [dbRows, catsRes, trendRes, quotaRes] = await Promise.all([
        fetchAllSupabaseDictionaryWords(),
        fetch(`${sbUrl}/rest/v1/dictionary_categories?select=name`, {
          headers: sbHeaders(),
        }),
        fetch(`${sbUrl}/rest/v1/notification_ads?select=id,message&id=eq.dict_trending_counts&limit=1`, {
          headers: sbHeaders(),
        }),
        fetch(`${sbUrl}/rest/v1/notification_ads?select=id,message&id=eq.eps_dict_device_usage&limit=1`, {
          headers: sbHeaders(),
        }),
      ]);

      if (catsRes.ok) {
        const cats = (await catsRes.json()) as Array<{ name: string }>;
        for (const c of cats) {
          if (c.name) knownCategories.add(c.name);
        }
      }

      for (const r of dbRows) {
        const mapped: DictionaryWord = {
          id: String(r.id),
          korean: String(r.korean || '').trim(),
          pronunciation: String(r.pronunciation || ''),
          sinhala: String(r.sinhala || '').trim(),
          english: r.english ? String(r.english) : undefined,
          category: String(r.category || 'දෛනික ජීවිතය (Daily Life)'),
          exampleSentenceKorean: r.example_sentence_korean
            ? String(r.example_sentence_korean)
            : undefined,
          exampleSentenceSinhala: r.example_sentence_sinhala
            ? String(r.example_sentence_sinhala)
            : undefined,
          dateAdded: String(r.date_added || new Date().toISOString().split('T')[0]),
        };
        if (mapped.korean && mapped.sinhala) {
          indexWord(mapped, true);
        }
      }

      if (trendRes.ok) {
        const tRows = (await trendRes.json()) as Array<{ id: string; message: string }>;
        if (tRows.length > 0 && tRows[0].message) {
          try {
            const parsed = JSON.parse(tRows[0].message) as PopularDictionaryWord[];
            if (Array.isArray(parsed)) {
              for (const item of parsed) {
                if (item?.korean && isCleanPopularCandidate(item.korean, item.sinhala, item.english)) {
                  trendingMap.set(item.korean.trim().toLowerCase(), item);
                }
              }
            }
          } catch {
            // Ignore malformed trending cache
          }
        }
      }

      if (quotaRes.ok) {
        const qRows = (await quotaRes.json()) as Array<{ id: string; message: string }>;
        if (qRows.length > 0 && qRows[0].message) {
          try {
            const parsed = JSON.parse(qRows[0].message) as {
              date?: string;
              devices?: Record<string, string[]>;
            };
            const today = getColomboDateKey();
            if (parsed?.date === today && parsed.devices && typeof parsed.devices === 'object') {
              deviceQuotaDate = today;
              for (const [devId, words] of Object.entries(parsed.devices)) {
                if (Array.isArray(words) && devId) {
                  deviceDailyWords.set(
                    devId,
                    words.map((w) => String(w).trim().toLowerCase()).filter(Boolean).slice(0, 150)
                  );
                }
              }
            }
          } catch {
            // Ignore malformed device quota store
          }
        }
      }
    } catch {
      // Ignore startup hydrate error
    }
  }

  const hydratePromise = hydrateDictionaryFromSupabase();

  function isCleanPopularCandidate(korean: string, sinhala: string, english?: string): boolean {
    return isCompleteWordEntry(korean, sinhala, english);
  }

  function getPopularWordsList(limit = 10): PopularDictionaryWord[] {
    const list = Array.from(trendingMap.values())
      .filter((item) => isCleanPopularCandidate(item.korean, item.sinhala, item.english))
      .sort((a, b) => b.searchCount - a.searchCount);
    if (list.length >= limit) {
      return list.slice(0, limit);
    }

    // Backfill cleanly with clean curated/saved DB words if trendingMap has fewer items
    const seen = new Set(list.map((i) => i.korean.trim().toLowerCase()));
    for (const w of dbWordsById.values()) {
      if (!isCleanPopularCandidate(w.korean, w.sinhala, w.english)) continue;
      const kKey = w.korean.trim().toLowerCase();
      if (seen.has(kKey)) continue;
      seen.add(kKey);
      const pron = getKoreanPronunciation(w.korean);
      list.push({
        korean: w.korean.trim(),
        sinhala: w.sinhala.trim(),
        pronunciation: w.pronunciation || pron.romanized,
        sinhalaPronunciation: pron.sinhala,
        english: w.english,
        category: w.category,
        searchCount: 1,
      });
      if (list.length >= limit) break;
    }

    // Ultimate seed defaults if DB itself starts nearly empty
    const defaults: Array<[string, string, string, string]> = [
      ['안전모', 'ආරක්ෂිත හිස්වැසුම', 'safety helmet', 'ආරක්ෂිත උපකරණ (Safety Gear)'],
      ['감사합니다', 'ස්තූතියි', 'thank you', 'සුබ පැතුම් (Greetings)'],
      ['물', 'වතුර', 'water', 'දෛනික ජීවිතය (Daily Life)'],
      ['병원', 'රෝහල', 'hospital', 'සෞඛ්‍ය හා වෛද්‍ය (Health & Medical)'],
      ['월급', 'මාසික වැටුප', 'monthly salary', 'වැටුප් හා කොන්ත්‍රාත් (Salary & Contract)'],
      ['공장', 'කර්මාන්තශාලාව', 'factory', 'වැඩබිම (Workplace)'],
    ];
    for (const [k, s, e, c] of defaults) {
      if (list.length >= limit) break;
      if (seen.has(k)) continue;
      const pron = getKoreanPronunciation(k);
      list.push({
        korean: k,
        sinhala: s,
        pronunciation: pron.romanized,
        sinhalaPronunciation: pron.sinhala,
        english: e,
        category: c,
        searchCount: 1,
      });
    }

    return list.slice(0, limit);
  }

  function scheduleTrendingFlush() {
    const sbUrl = getSupabaseUrl();
    const sbKey = getSupabaseKey();
    if (!sbUrl || !sbKey) return;
    if (trendingFlushTimer) clearTimeout(trendingFlushTimer);
    trendingFlushTimer = setTimeout(() => {
      const topToStore = Array.from(trendingMap.values())
        .sort((a, b) => b.searchCount - a.searchCount)
        .slice(0, 80);
      fetch(`${sbUrl}/rest/v1/notification_ads`, {
        method: 'POST',
        headers: { ...sbHeaders(), Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          id: 'dict_trending_counts',
          title: 'Dictionary Popularity Cache',
          message: JSON.stringify(topToStore),
          target_placement: 'dashboard',
          type: 'info',
          is_active: false,
        }),
      }).catch(() => {});
    }, 1200);
  }

  function ensureDeviceQuotaDate(): void {
    const today = getColomboDateKey();
    if (deviceQuotaDate !== today) {
      deviceQuotaDate = today;
      deviceDailyWords.clear();
    }
  }

  function getDeviceWords(deviceId: string): string[] {
    ensureDeviceQuotaDate();
    if (!deviceId) return [];
    return deviceDailyWords.get(deviceId) || [];
  }

  function scheduleDeviceQuotaFlush() {
    const sbUrl = getSupabaseUrl();
    const sbKey = getSupabaseKey();
    if (!sbUrl || !sbKey) return;
    if (deviceQuotaFlushTimer) clearTimeout(deviceQuotaFlushTimer);
    deviceQuotaFlushTimer = setTimeout(() => {
      ensureDeviceQuotaDate();
      const entries = Array.from(deviceDailyWords.entries()).slice(-500);
      fetch(`${sbUrl}/rest/v1/notification_ads`, {
        method: 'POST',
        headers: { ...sbHeaders(), Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          id: 'eps_dict_device_usage',
          title: 'Dictionary Device Daily Quota',
          message: JSON.stringify({
            date: deviceQuotaDate,
            devices: Object.fromEntries(entries),
          }),
          target_placement: 'dashboard',
          type: 'info',
          is_active: false,
        }),
      }).catch(() => {});
    }, 800);
  }

  function recordDeviceWordSearch(
    deviceId: string,
    wordKey: string,
    limit?: number
  ): { allowed: boolean; used: number; words: string[] } {
    ensureDeviceQuotaDate();
    const cleanId = deviceId.trim().slice(0, 120);
    const cleanWord = wordKey.trim().toLowerCase().slice(0, 120);
    if (!cleanId) return { allowed: true, used: 0, words: [] };
    const existing = deviceDailyWords.get(cleanId) || [];
    if (cleanWord && existing.includes(cleanWord)) {
      return { allowed: true, used: existing.length, words: existing };
    }
    if (typeof limit === 'number' && limit > 0 && limit < 9999 && existing.length >= limit) {
      return { allowed: false, used: existing.length, words: existing };
    }
    const token = cleanWord || `__search_${existing.length + 1}`;
    const updated = [...existing, token];
    deviceDailyWords.set(cleanId, updated);
    scheduleDeviceQuotaFlush();
    return { allowed: true, used: updated.length, words: updated };
  }

  function recordSearchPopularity(entry: {
    korean: string;
    sinhala: string;
    pronunciation: string;
    sinhalaPronunciation: string;
    english?: string;
    category: string;
  }): number {
    if (!isCompleteWordEntry(entry.korean, entry.sinhala, entry.english)) {
      return 0;
    }
    const key = entry.korean.trim().toLowerCase();
    if (!key) return 1;
    const prev = trendingMap.get(key);
    const nextCount = (prev?.searchCount || 0) + 1;
    trendingMap.set(key, {
      korean: entry.korean.trim(),
      sinhala: entry.sinhala.trim(),
      pronunciation: entry.pronunciation,
      sinhalaPronunciation: entry.sinhalaPronunciation,
      english: entry.english,
      category: entry.category,
      searchCount: nextCount,
    });
    scheduleTrendingFlush();
    return nextCount;
  }

  const pendingDbSaves = new Map<string, Promise<DictionaryWord | null>>();

  async function ensureWordSavedInDatabase(entry: {
    korean: string;
    sinhala: string;
    pronunciation: string;
    english?: string;
    category: string;
  }): Promise<DictionaryWord | null> {
    const cleanEnglish = sanitizeOptionalEnglish(entry.english);
    if (!isCompleteWordEntry(entry.korean, entry.sinhala, cleanEnglish)) {
      return null;
    }

    // Wait briefly for initial DB index hydration so we don't duplicate existing rows
    await Promise.race([
      hydratePromise,
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);

    const cleanKorean = entry.korean.trim();
    const cleanSinhala = entry.sinhala.trim();
    const kKey = cleanKorean.toLowerCase();
    const existing = dbWordsByKorean.get(kKey);
    if (existing) return existing;

    const sbUrl = getSupabaseUrl();
    const sbKey = getSupabaseKey();
    if (!sbUrl || !sbKey) return null;

    const inFlight = pendingDbSaves.get(kKey);
    if (inFlight) return inFlight;

    const savePromise = (async (): Promise<DictionaryWord | null> => {
      try {
        // Double-check Supabase in case the word was inserted recently before/after startup
        try {
          const checkRes = await fetch(
            `${sbUrl}/rest/v1/dictionary_words?select=*&korean=eq.${encodeURIComponent(cleanKorean)}&limit=1`,
            { headers: sbHeaders(), signal: AbortSignal.timeout(3000) }
          );
          if (checkRes.ok) {
            const foundRows = (await checkRes.json()) as Array<Record<string, unknown>>;
            if (Array.isArray(foundRows) && foundRows.length > 0) {
              const r = foundRows[0];
              const mapped: DictionaryWord = {
                id: String(r.id),
                korean: String(r.korean || cleanKorean).trim(),
                pronunciation: String(r.pronunciation || entry.pronunciation || ''),
                sinhala: String(r.sinhala || cleanSinhala).trim(),
                english: r.english ? String(r.english) : undefined,
                category: String(r.category || entry.category || 'දෛනික ජීවිතය (Daily Life)'),
                exampleSentenceKorean: r.example_sentence_korean
                  ? String(r.example_sentence_korean)
                  : undefined,
                exampleSentenceSinhala: r.example_sentence_sinhala
                  ? String(r.example_sentence_sinhala)
                  : undefined,
                dateAdded: String(r.date_added || new Date().toISOString().split('T')[0]),
              };
              indexWord(mapped, true);
              return mapped;
            }
          }
        } catch {
          // Proceed to insert
        }

        const resolvedCategory = entry.category || classifyDictionaryCategory(cleanKorean, cleanSinhala, cleanEnglish);
        if (!knownCategories.has(resolvedCategory)) {
          const catRes = await fetch(`${sbUrl}/rest/v1/dictionary_categories`, {
            method: 'POST',
            headers: { ...sbHeaders(), Prefer: 'resolution=ignore-duplicates,return=minimal' },
            body: JSON.stringify({ name: resolvedCategory }),
            signal: AbortSignal.timeout(4000),
          });
          if (catRes.ok) {
            knownCategories.add(resolvedCategory);
          } else {
            const errTxt = await catRes.text().catch(() => '');
            console.error('[Dictionary AutoSave] Category insert error:', catRes.status, errTxt);
          }
        }

        const newWord: DictionaryWord = {
          id: `dict_auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          korean: cleanKorean,
          pronunciation: entry.pronunciation,
          sinhala: cleanSinhala,
          english: cleanEnglish,
          category: resolvedCategory,
          dateAdded: new Date().toISOString().split('T')[0],
        };

        const insertRes = await fetch(`${sbUrl}/rest/v1/dictionary_words`, {
          method: 'POST',
          headers: { ...sbHeaders(), Prefer: 'resolution=merge-duplicates,return=representation' },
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
          signal: AbortSignal.timeout(5000),
        });

        if (!insertRes.ok) {
          const errTxt = await insertRes.text().catch(() => '');
          console.error('[Dictionary AutoSave] Word insert error:', insertRes.status, errTxt);
          return null;
        }

        indexWord(newWord, true);
        return newWord;
      } catch (err) {
        console.error('[Dictionary AutoSave] Unexpected persistence error:', err);
        return null;
      } finally {
        pendingDbSaves.delete(kKey);
      }
    })();

    pendingDbSaves.set(kKey, savePromise);
    return savePromise;
  }

  async function warmTtsCache(koreanText: string) {
    const clean = koreanText.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 150);
    if (!clean || getCached(ttsCache, clean)) return;
    try {
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ko&client=tw-ob&q=${encodeURIComponent(
        clean
      )}`;
      const upstream = await fetch(ttsUrl, {
        headers: { 'User-Agent': BROWSER_UA, Referer: 'https://translate.google.com/' },
        signal: AbortSignal.timeout(5000),
      });
      if (upstream.ok) {
        const buf = Buffer.from(await upstream.arrayBuffer());
        if (buf.length >= 100) {
          setCached(ttsCache, clean, buf, MAX_TTS_CACHE, TTS_CACHE_TTL_MS);
        }
      }
    } catch {
      // Ignore background pre-warm failure
    }
  }

  async function queryGoogleBatch(
    text: string,
    sl: 'ko' | 'si' | 'en',
    tl: 'ko' | 'si' | 'en'
  ): Promise<{ primary: string; alternates: string[] }> {
    try {
      const res = await fetch(
        'https://translate.google.com/_/TranslateWebserverUi/data/batchexecute',
        {
          method: 'POST',
          headers: {
            'User-Agent': BROWSER_UA,
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          body:
            'f.req=' +
            encodeURIComponent(
              JSON.stringify([
                [['MkEWBc', JSON.stringify([[text, sl, tl, true], [null]]), null, 'generic']],
              ])
            ),
          signal: AbortSignal.timeout(2200),
        }
      );

      if (res.ok) {
        const rawText = await res.text();
        const wrbLine = rawText.split('\n').find((line) => line.includes('wrb.fr'));
        if (wrbLine) {
          const outer = JSON.parse(wrbLine) as Array<Array<string>>;
          const inner = JSON.parse(outer[0][2]) as unknown[];
          const sec1 = inner[1] as unknown[] | undefined;
          const clauses = (sec1?.[0] as unknown[] | undefined)?.[0] as unknown[] | undefined;
          const segments = (clauses?.[5] as Array<unknown[]> | undefined) || [];
          const primary = segments
            .map((seg) => (typeof seg[0] === 'string' ? seg[0] : ''))
            .join(' ')
            .trim();

          const altsRaw = (segments[0]?.[4] as Array<unknown[]> | undefined) || [];
          const alternates = altsRaw
            .map((a) => (typeof a[0] === 'string' ? a[0].trim() : ''))
            .filter((s) => s && s !== primary)
            .slice(0, 3);

          if (primary) {
            return { primary, alternates };
          }
        }
      }
    } catch {
      // Fall back to MyMemory below
    }
    return { primary: '', alternates: [] };
  }

  async function queryMyMemory(
    text: string,
    sl: 'ko' | 'si' | 'en',
    tl: 'ko' | 'si' | 'en'
  ): Promise<{ primary: string; alternates: string[] }> {
    try {
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sl}|${tl}`,
        {
          headers: { 'User-Agent': BROWSER_UA },
          signal: AbortSignal.timeout(4500),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          responseData?: { translatedText?: string };
          matches?: Array<{ translation?: string }>;
        };
        const primary = String(data.responseData?.translatedText || '').trim();
        const alternates = (data.matches || [])
          .map((m) => String(m.translation || '').trim())
          .filter((s) => s && s !== primary && !s.includes('*'))
          .slice(0, 3);
        if (primary && !primary.includes('***')) {
          return { primary, alternates };
        }
      }
    } catch {
      // Ignore fallback error
    }
    return { primary: '', alternates: [] };
  }

  async function translatePairFast(
    text: string,
    sl: 'ko' | 'si' | 'en',
    tl: 'ko' | 'si' | 'en'
  ): Promise<{ primary: string; alternates: string[] }> {
    const clean = text.trim().slice(0, 150);
    if (!clean || sl === tl) return { primary: clean, alternates: [] };
    const fast = await queryGoogleBatch(clean, sl, tl);
    if (fast.primary) return fast;
    return queryMyMemory(clean, sl, tl);
  }

  function cleanAlternates(items: string[], exclude: Set<string>): string[] {
    const out: string[] = [];
    for (const raw of items) {
      const cleaned = raw.replace(/^[-•\s]+/, '').trim();
      if (
        !cleaned ||
        cleaned.length > 32 ||
        /[!*?]|\.{2,}/.test(cleaned) ||
        exclude.has(cleaned.toLowerCase())
      ) {
        continue;
      }
      exclude.add(cleaned.toLowerCase());
      out.push(cleaned);
      if (out.length >= 3) break;
    }
    return out;
  }

  // ==================== FAST DICTIONARY LOOKUP ENDPOINT ====================
  app.get('/api/dictionary/lookup', async (req, res) => {
    const rawQuery = String(req.query.q || '').trim().slice(0, 120);
    const isPreview = String(req.query.preview || '') === '1';
    const deviceId = String(req.query.deviceId || '').trim().slice(0, 120);
    const rawLimit = Number(req.query.limit || 0);
    if (!rawQuery) {
      res.status(400).json({ ok: false, error: 'Missing query parameter' });
      return;
    }

    const cacheKey = rawQuery.toLowerCase();
    const sourceLang = detectQueryLanguage(rawQuery);

    if (!isPreview && deviceId && Number.isFinite(rawLimit) && rawLimit > 0 && rawLimit < 9999) {
      const words = getDeviceWords(deviceId);
      if (!words.includes(cacheKey) && words.length >= rawLimit) {
        res.status(429).json({
          ok: false,
          limitReached: true,
          used: words.length,
          limit: rawLimit,
        });
        return;
      }
    }

    // 1. Sub-millisecond Cache / Database Hit
    const cached = getCached(lookupCache, cacheKey);
    if (cached) {
      const canSave = !isPreview && isCompleteWordEntry(cached.korean, cached.sinhala, cached.english, rawQuery);
      const savedWord = canSave
        ? dbWordsByKorean.get(cached.korean.trim().toLowerCase()) ||
          (await ensureWordSavedInDatabase({
            korean: cached.korean,
            sinhala: cached.sinhala,
            pronunciation: cached.pronunciation,
            english: cached.english,
            category: cached.category,
          }))
        : null;
      const nextCount = canSave ? recordSearchPopularity(cached) : cached.searchCount;
      const updated = { ...cached, searchCount: nextCount };
      setCached(lookupCache, cacheKey, updated, MAX_LOOKUP_CACHE, LOOKUP_CACHE_TTL_MS);
      void warmTtsCache(updated.korean);
      res.json({
        ok: true,
        entry: updated,
        savedWord,
        popularWords: getPopularWordsList(10),
      });
      return;
    }

    const dbMatch =
      (sourceLang === 'ko' && dbWordsByKorean.get(cacheKey)) ||
      (sourceLang === 'si' && dbWordsBySinhala.get(cacheKey)) ||
      dbWordsByKorean.get(cacheKey) ||
      dbWordsBySinhala.get(cacheKey);

    if (dbMatch) {
      const pron = getKoreanPronunciation(dbMatch.korean);
      const entryBase = {
        query: rawQuery,
        sourceLang,
        korean: dbMatch.korean,
        sinhala: dbMatch.sinhala,
        english: dbMatch.english,
        pronunciation: dbMatch.pronunciation || pron.romanized,
        sinhalaPronunciation: pron.sinhala,
        category: dbMatch.category,
      };
      const canSave = !isPreview && isCompleteWordEntry(dbMatch.korean, dbMatch.sinhala, dbMatch.english, rawQuery);
      const searchCount = canSave ? recordSearchPopularity(entryBase) : 1;
      const entry: DictionaryLookupPayload = { ...entryBase, searchCount };
      setCached(lookupCache, cacheKey, entry, MAX_LOOKUP_CACHE, LOOKUP_CACHE_TTL_MS);
      void warmTtsCache(entry.korean);
      res.json({
        ok: true,
        entry,
        savedWord: canSave ? dbMatch : null,
        popularWords: getPopularWordsList(10),
      });
      return;
    }

    // 2. High-Speed Parallel Online Resolution (non-blocking optional EN enrichment)
    let korean = '';
    let sinhala = '';
    let english = '';
    let alternateMeanings: string[] = [];

    const waitBounded = async (
      promise: Promise<{ primary: string; alternates: string[] }>,
      graceMs: number
    ) =>
      Promise.race([
        promise,
        new Promise<{ primary: string; alternates: string[] }>((resolve) =>
          setTimeout(() => resolve({ primary: '', alternates: [] }), graceMs)
        ),
      ]);

    if (sourceLang === 'ko') {
      korean = rawQuery;
      const siPromise = translatePairFast(rawQuery, 'ko', 'si');
      const enPromise = translatePairFast(rawQuery, 'ko', 'en');
      const siRes = await siPromise;
      const enRes = await waitBounded(enPromise, 160);
      sinhala = siRes.primary;
      english = sanitizeOptionalEnglish(enRes.primary) || '';
      const seen = new Set<string>([sinhala.toLowerCase(), rawQuery.toLowerCase()]);
      alternateMeanings = cleanAlternates(siRes.alternates, seen);
    } else if (sourceLang === 'si') {
      sinhala = rawQuery;
      const koPromise = translatePairFast(rawQuery, 'si', 'ko');
      const enPromise = translatePairFast(rawQuery, 'si', 'en');
      const koRes = await koPromise;
      const enRes = await waitBounded(enPromise, 160);
      korean = koRes.primary;
      english = sanitizeOptionalEnglish(enRes.primary) || '';
      const seen = new Set<string>([sinhala.toLowerCase(), korean.toLowerCase()]);
      alternateMeanings = cleanAlternates(koRes.alternates, seen);
    } else {
      english = rawQuery;
      const [koRes, siRes] = await Promise.all([
        translatePairFast(rawQuery, 'en', 'ko'),
        translatePairFast(rawQuery, 'en', 'si'),
      ]);
      korean = koRes.primary;
      sinhala = siRes.primary;
      const seen = new Set<string>([sinhala.toLowerCase(), korean.toLowerCase()]);
      alternateMeanings = cleanAlternates(siRes.alternates, seen);
    }

    if (!korean && !sinhala) {
      res.status(404).json({ ok: false, error: 'No dictionary match found' });
      return;
    }

    const finalKorean = korean || rawQuery;
    const finalSinhala = sinhala || rawQuery;
    const cleanEnglish = sanitizeOptionalEnglish(english);
    const pron = getKoreanPronunciation(finalKorean);
    const category = classifyDictionaryCategory(finalKorean, finalSinhala, cleanEnglish);

    // Only auto-save & track popularity for settled complete words (never single letters / mid-typing previews)
    const canSave = !isPreview && isCompleteWordEntry(finalKorean, finalSinhala, cleanEnglish, rawQuery);
    const savedWord = canSave
      ? await ensureWordSavedInDatabase({
          korean: finalKorean,
          sinhala: finalSinhala,
          pronunciation: pron.romanized,
          english: cleanEnglish,
          category,
        })
      : null;

    const searchCount = canSave
      ? recordSearchPopularity({
          korean: finalKorean,
          sinhala: finalSinhala,
          pronunciation: pron.romanized,
          sinhalaPronunciation: pron.sinhala,
          english: cleanEnglish,
          category,
        })
      : 0;

    const entry: DictionaryLookupPayload = {
      query: rawQuery,
      sourceLang,
      korean: finalKorean,
      sinhala: finalSinhala,
      english: cleanEnglish,
      pronunciation: pron.romanized,
      sinhalaPronunciation: pron.sinhala,
      category,
      alternateMeanings: alternateMeanings.length > 0 ? alternateMeanings : undefined,
      searchCount,
    };

    setCached(lookupCache, cacheKey, entry, MAX_LOOKUP_CACHE, LOOKUP_CACHE_TTL_MS);
    void warmTtsCache(finalKorean);

    res.json({
      ok: true,
      entry,
      savedWord,
      popularWords: getPopularWordsList(10),
    });
  });

  // ==================== PER-DEVICE DAILY QUOTA TRACKING ====================
  app.get('/api/dictionary/quota', (req, res) => {
    const deviceId = String(req.query.deviceId || '').trim().slice(0, 120);
    const words = getDeviceWords(deviceId);
    res.json({
      ok: true,
      date: deviceQuotaDate,
      used: words.length,
      words,
    });
  });

  app.post('/api/dictionary/quota/increment', (req, res) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (c) => {
      if (raw.length < 4096) raw += c;
    });
    req.on('end', () => {
      try {
        const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        const deviceId = String(body.deviceId || '').trim().slice(0, 120);
        const word = String(body.word || '').trim().slice(0, 120);
        const limit = typeof body.limit === 'number' ? body.limit : Number(body.limit || 0);
        const result = recordDeviceWordSearch(
          deviceId,
          word,
          Number.isFinite(limit) && limit > 0 ? limit : undefined
        );
        if (!result.allowed) {
          res.status(429).json({ ok: false, limitReached: true, ...result });
          return;
        }
        res.json({ ok: true, date: deviceQuotaDate, ...result });
      } catch {
        res.status(400).json({ ok: false });
      }
    });
  });

  // ==================== MOST SEARCHED WORDS & HIT TRACKING ====================
  app.get('/api/dictionary/popular', (_req, res) => {
    res.json({
      ok: true,
      popularWords: getPopularWordsList(10),
      totalSavedWords: dbWordsById.size,
    });
  });

  app.post('/api/dictionary/hit', (req, res) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (c) => {
      if (raw.length < 16384) raw += c;
    });
    req.on('end', () => {
      void (async () => {
        try {
          const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
          const korean = String(body.korean || '').trim().slice(0, 120);
          const sinhala = String(body.sinhala || '').trim().slice(0, 160);
          const query = body.query ? String(body.query).trim() : undefined;
          const english = sanitizeOptionalEnglish(body.english ? String(body.english) : undefined);
          if (!korean || !sinhala) {
            res.status(400).json({ ok: false });
            return;
          }
          if (!isCompleteWordEntry(korean, sinhala, english, query)) {
            res.json({
              ok: true,
              savedWord: null,
              popularWords: getPopularWordsList(10),
            });
            return;
          }
          const pron = getKoreanPronunciation(korean);
          const pronunciation = String(body.pronunciation || pron.romanized);
          const category = String(
            body.category || classifyDictionaryCategory(korean, sinhala, english)
          );
          const savedWord = await ensureWordSavedInDatabase({
            korean,
            sinhala,
            pronunciation,
            english,
            category,
          });
          recordSearchPopularity({
            korean,
            sinhala,
            pronunciation,
            sinhalaPronunciation: pron.sinhala,
            english,
            category,
          });
          res.json({
            ok: true,
            savedWord,
            popularWords: getPopularWordsList(10),
          });
        } catch {
          res.status(400).json({ ok: false });
        }
      })();
    });
  });

  // ==================== KOREAN & SINHALA TEACHER PRONUNCIATION AUDIO (TTS PROXY) ====================
  app.get('/api/dictionary/tts', async (req, res) => {
    const rawLang = String(req.query.lang || 'ko').trim().toLowerCase();
    const ttsLang = rawLang === 'si' ? 'si' : 'ko';
    const rawText = String(req.query.text || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 240);
    if (!rawText) {
      res.status(400).send('Missing text parameter');
      return;
    }

    const cacheKey = `${ttsLang}:${rawText}`;
    const cachedAudio = getCached(ttsCache, cacheKey);
    if (cachedAudio) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', cachedAudio.length);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cachedAudio);
      return;
    }

    const clients = ['tw-ob', 'gtx'];
    for (const client of clients) {
      try {
        const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${ttsLang}&client=${client}&ttsspeed=0.95&q=${encodeURIComponent(
          rawText
        )}`;
        const upstream = await fetch(ttsUrl, {
          headers: {
            'User-Agent': BROWSER_UA,
            Referer: 'https://translate.google.com/',
          },
          signal: AbortSignal.timeout(7000),
        });

        if (!upstream.ok) {
          continue;
        }

        const buf = Buffer.from(await upstream.arrayBuffer());
        if (buf.length < 100) {
          continue;
        }

        setCached(ttsCache, cacheKey, buf, MAX_TTS_CACHE, TTS_CACHE_TTL_MS);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Content-Length', buf.length);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.send(buf);
        return;
      } catch {
        // try next TTS client
      }
    }
    res.status(502).send('Audio unavailable');
  });
}
