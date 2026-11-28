import type express from 'express';
import { detectQueryLanguage, getKoreanPronunciation } from './src/utils/koreanPronunciation';
import type { DictionaryWord } from './src/types';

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

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://nouuxmyguxacbovetdwf.supabase.co';
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5vdXV4bXlndXhhY2JvdmV0ZHdmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ0ODQ2NjAsImV4cCI6MjExMDA2MDY2MH0.XF-qUNf8OUcz5IzK5YR_P80Y89JD_mU4xEaQdSHhYGs';

const LOOKUP_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const TTS_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_LOOKUP_CACHE = 1000;
const MAX_TTS_CACHE = 350;

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

function sbHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

export function classifyDictionaryCategory(
  korean: string,
  sinhala: string,
  english?: string
): string {
  const haystack = `${korean} ${sinhala} ${english || ''}`.toLowerCase();

  if (
    /(helmet|mask|glove|boot|vest|goggle|safety|protect|harness|earplug|ආරක්ෂිත|හිස්වැසු|අත්වැසු|මුඛ|සපත්තු|안전|마스크|장갑|보안|보호)/.test(
      haystack
    )
  ) {
    return 'ආරක්ෂිත උපකරණ (Safety Gear)';
  }
  if (
    /(hammer|wrench|drill|saw|pliers|screwdriver|ladder|knife|tool|tape|bolt|screw|මිටිය|යතුර|කියත|මෙවලම|පිහිය|망치|드릴|공구|톱|펜치|드라이버|나사)/.test(
      haystack
    )
  ) {
    return 'වැඩබිම් මෙවලම් (Tools)';
  }
  if (
    /(machine|crane|forklift|press|motor|weld|switch|generator|conveyor|engine|යන්ත්‍ර|වෙල්ඩින්|දොඹකර|මෝටර|기계|용접|지게차|프레스|스위치|크레인)/.test(
      haystack
    )
  ) {
    return 'යන්ත්‍රෝපකරණ (Machinery)';
  }
  if (
    /(hospital|clinic|doctor|nurse|medicine|pharmacy|sick|pain|fever|hurt|ambulance|emergency|blood|health|රෝහල|වෛද්‍ය|බෙහෙත්|උණ|වේදනා|අසනීප|ලේ|병원|의사|약국|아프|감기|치료|응급)/.test(
      haystack
    )
  ) {
    return 'සෞඛ්‍ය හා වෛද්‍ය (Health & Medical)';
  }
  if (
    /(salary|wage|pay|money|bank|bonus|overtime|tax|insurance|contract|passport|visa|account|වැටුප|පඩි|සල්ලි|මුදල්|බැංකු|වීසා|කොන්ත්‍රාත්|රක්ෂණ|월급|돈|급여|은행|계약|보험|여권|비자|계좌)/.test(
      haystack
    )
  ) {
    return 'වැටුප් හා කොන්ත්‍රාත් (Salary & Contract)';
  }
  if (
    /(shift|break|rest|leave|holiday|vacation|overtime|night shift|schedule|hour|minute|නිවාඩු|විවේක|වැඩ මුර|රාත්‍රී|වේලාව|교대|휴게|휴가|야간|근무|시간|휴일)/.test(
      haystack
    )
  ) {
    return 'වැඩ මුරය (Work Shift)';
  }
  if (
    /(factory|workshop|warehouse|office|boss|manager|coworker|colleague|workplace|danger|warning|work|job|company|කර්මාන්තශාලා|වැඩපොළ|කාර්යාල|අනතුරු|වැඩ|සේවා|ආයතන|공장|회사|작업|일하다|사무실|위험|창고|직장)/.test(
      haystack
    )
  ) {
    return 'වැඩබිම (Workplace)';
  }
  if (
    /(hello|goodbye|thank|sorry|welcome|excuse|morning|night|please|greeting|ආයුබෝවන්|ස්තූති|ස්තුති|සමාවෙන්න|සුභ|안녕|감사|미안|죄송|반갑|고맙|인사)/.test(
      haystack
    )
  ) {
    return 'සුබ පැතුම් (Greetings)';
  }
  if (
    /(farm|greenhouse|crop|vegetable|seed|soil|tractor|pig|cow|harvest|cowherd|agriculture|කෘෂි|ගොවි|එළවළු|වගා|පැළ|농장|비닐하우스|채소|수확|농업|밭|과수원)/.test(
      haystack
    )
  ) {
    return 'කෘෂිකර්මාන්තය (Agriculture)';
  }
  if (
    /(steel|metal|plastic|pack|packaging|wood|paint|glass|assemble|produce|manufactur|iron|නිෂ්පාදන|ඇසුරුම්|යකඩ|ලී|ප්ලාස්ටික්|포장|조립|철|플라스틱|제조|생산)/.test(
      haystack
    )
  ) {
    return 'කර්මාන්ත (Manufacturing)';
  }
  if (
    /(house|home|room|dorm|dormitory|bed|kitchen|bathroom|toilet|rent|aircon|heater|apartment|clean|ගෙදර|නිවස|කාමර|නේවාසිකාගාර|කුස්සි|වැසිකිළි|ඇඳ|집|방|기숙사|화장실|부엌|청소|숙소)/.test(
      haystack
    )
  ) {
    return 'නවාතැන් (Living)';
  }
  if (
    /^(zero|one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|일|이|삼|사|오|육|칠|팔|구|십|백|천|만|하나|둘|셋|넷|다섯|එක|දෙක|තුන|හතර|පහ|දහය)$/.test(
      haystack.trim()
    )
  ) {
    return 'සංඛ්‍යා';
  }

  return 'දෛනික ජීවිතය (Daily Life)';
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

  function indexWord(w: DictionaryWord) {
    dbWordsById.set(w.id, w);
    const kKey = w.korean.trim().toLowerCase();
    const sKey = w.sinhala.trim().toLowerCase();
    if (kKey && !dbWordsByKorean.has(kKey)) dbWordsByKorean.set(kKey, w);
    if (sKey && !dbWordsBySinhala.has(sKey)) dbWordsBySinhala.set(sKey, w);
    if (w.category) knownCategories.add(w.category);
  }

  async function hydrateDictionaryFromSupabase() {
    try {
      const [wordsRes, catsRes, trendRes, quotaRes] = await Promise.all([
        fetch(`${SUPABASE_URL}/rest/v1/dictionary_words?select=*&order=date_added.desc&limit=1000`, {
          headers: sbHeaders(),
        }),
        fetch(`${SUPABASE_URL}/rest/v1/dictionary_categories?select=name`, {
          headers: sbHeaders(),
        }),
        fetch(`${SUPABASE_URL}/rest/v1/notification_ads?select=id,message&id=eq.dict_trending_counts&limit=1`, {
          headers: sbHeaders(),
        }),
        fetch(`${SUPABASE_URL}/rest/v1/notification_ads?select=id,message&id=eq.eps_dict_device_usage&limit=1`, {
          headers: sbHeaders(),
        }),
      ]);

      if (catsRes.ok) {
        const cats = (await catsRes.json()) as Array<{ name: string }>;
        for (const c of cats) {
          if (c.name) knownCategories.add(c.name);
        }
      }

      if (wordsRes.ok) {
        const rows = (await wordsRes.json()) as Array<Record<string, unknown>>;
        for (const r of rows) {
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
            indexWord(mapped);
          }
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

  void hydrateDictionaryFromSupabase();

  function countSinhalaBaseLetters(text: string): number {
    return (text.match(/[\u0D85-\u0DC6]/g) || []).length;
  }

  function isCompleteWordEntry(
    korean: string,
    sinhala: string,
    english?: string,
    rawQuery?: string
  ): boolean {
    const k = korean.trim();
    const s = sinhala.trim();
    if (!k || !s) return false;
    if (k.length > 28 || s.length > 48) return false;
    if (/^\d+\s*[-.]/.test(k) || /^\d+\s*[-.]/.test(s)) return false;

    // Reject standalone Hangul Jamo (incomplete Korean characters) or missing Hangul syllables
    if (/[\u1100-\u11FF\u3130-\u318F]/.test(k)) return false;
    if (!/[\uAC00-\uD7A3]/.test(k)) return false;

    // Reject Sinhala ending with halant/virama or ZWJ (mid-typing fragment like වෛද්, ලැප්ට්)
    if (/[\u0DCA\u200D]$/.test(s)) return false;

    // Reject single-letter / single-base-character Sinhala fragments (e.g. ව, ම්, බ, පි, ලැ)
    const sinhalaBaseCount = countSinhalaBaseLetters(s);
    if (sinhalaBaseCount < 2 && !(s === 'ලේ' && k === '피')) return false;

    // Reject obvious 1-2 char English single-letter translations (e.g. "W", "b", "m", "S", "Q", "p", "La")
    if (english && english.trim().length > 0 && english.trim().length <= 2) return false;

    // Validate rawQuery if provided so partial input never gets persisted
    if (rawQuery) {
      const q = rawQuery.trim();
      const qLang = detectQueryLanguage(q);
      if (/[\u1100-\u11FF\u3130-\u318F]/.test(q)) return false;
      if (qLang === 'si') {
        if (/[\u0DCA\u200D]$/.test(q)) return false;
        if (countSinhalaBaseLetters(q) < 2 && q !== 'ලේ') return false;
      } else if (qLang === 'en') {
        if (q.replace(/[^a-zA-Z]/g, '').length < 2) return false;
      }
    }

    return true;
  }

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
    if (trendingFlushTimer) clearTimeout(trendingFlushTimer);
    trendingFlushTimer = setTimeout(() => {
      const topToStore = Array.from(trendingMap.values())
        .sort((a, b) => b.searchCount - a.searchCount)
        .slice(0, 80);
      fetch(`${SUPABASE_URL}/rest/v1/notification_ads`, {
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
    if (deviceQuotaFlushTimer) clearTimeout(deviceQuotaFlushTimer);
    deviceQuotaFlushTimer = setTimeout(() => {
      ensureDeviceQuotaDate();
      const entries = Array.from(deviceDailyWords.entries()).slice(-500);
      fetch(`${SUPABASE_URL}/rest/v1/notification_ads`, {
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

  function ensureWordSavedInBackground(entry: {
    korean: string;
    sinhala: string;
    pronunciation: string;
    english?: string;
    category: string;
  }): DictionaryWord | null {
    if (!isCompleteWordEntry(entry.korean, entry.sinhala, entry.english)) {
      return null;
    }
    const kKey = entry.korean.trim().toLowerCase();
    const existing = dbWordsByKorean.get(kKey);
    if (existing) return existing;

    const newWord: DictionaryWord = {
      id: `dict_auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      korean: entry.korean.trim(),
      pronunciation: entry.pronunciation,
      sinhala: entry.sinhala.trim(),
      english: entry.english,
      category: entry.category,
      dateAdded: new Date().toISOString().split('T')[0],
    };

    indexWord(newWord);

    // Persist asynchronously (0 ms added latency to lookup response)
    void (async () => {
      if (!knownCategories.has(newWord.category)) {
        knownCategories.add(newWord.category);
        await fetch(`${SUPABASE_URL}/rest/v1/dictionary_categories`, {
          method: 'POST',
          headers: { ...sbHeaders(), Prefer: 'resolution=ignore-duplicates,return=minimal' },
          body: JSON.stringify({ name: newWord.category }),
        }).catch(() => {});
      }

      await fetch(`${SUPABASE_URL}/rest/v1/dictionary_words`, {
        method: 'POST',
        headers: { ...sbHeaders(), Prefer: 'resolution=merge-duplicates,return=minimal' },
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
      }).catch(() => {});
    })();

    return newWord;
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
      const nextCount = canSave ? recordSearchPopularity(cached) : cached.searchCount;
      const updated = { ...cached, searchCount: nextCount };
      setCached(lookupCache, cacheKey, updated, MAX_LOOKUP_CACHE, LOOKUP_CACHE_TTL_MS);
      void warmTtsCache(updated.korean);
      res.json({
        ok: true,
        entry: updated,
        savedWord: canSave ? dbWordsByKorean.get(updated.korean.toLowerCase()) || null : null,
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
      const enRes = await waitBounded(enPromise, 120);
      sinhala = siRes.primary;
      english = enRes.primary;
      const seen = new Set<string>([sinhala.toLowerCase(), rawQuery.toLowerCase()]);
      alternateMeanings = cleanAlternates(siRes.alternates, seen);
    } else if (sourceLang === 'si') {
      sinhala = rawQuery;
      const koPromise = translatePairFast(rawQuery, 'si', 'ko');
      const enPromise = translatePairFast(rawQuery, 'si', 'en');
      const koRes = await koPromise;
      const enRes = await waitBounded(enPromise, 120);
      korean = koRes.primary;
      english = enRes.primary && !enRes.primary.includes('*') ? enRes.primary : '';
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
    const pron = getKoreanPronunciation(finalKorean);
    const category = classifyDictionaryCategory(finalKorean, finalSinhala, english);

    // Only auto-save & track popularity for settled complete words (never single letters / mid-typing previews)
    const canSave = !isPreview && isCompleteWordEntry(finalKorean, finalSinhala, english, rawQuery);
    const savedWord = canSave
      ? ensureWordSavedInBackground({
          korean: finalKorean,
          sinhala: finalSinhala,
          pronunciation: pron.romanized,
          english: english || undefined,
          category,
        })
      : null;

    const searchCount = canSave
      ? recordSearchPopularity({
          korean: finalKorean,
          sinhala: finalSinhala,
          pronunciation: pron.romanized,
          sinhalaPronunciation: pron.sinhala,
          english: english || undefined,
          category,
        })
      : 0;

    const entry: DictionaryLookupPayload = {
      query: rawQuery,
      sourceLang,
      korean: finalKorean,
      sinhala: finalSinhala,
      english: english || undefined,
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
      try {
        const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        const korean = String(body.korean || '').trim().slice(0, 120);
        const sinhala = String(body.sinhala || '').trim().slice(0, 120);
        const query = body.query ? String(body.query).trim() : undefined;
        const english = body.english ? String(body.english).trim() : undefined;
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
        const savedWord = ensureWordSavedInBackground({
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
    });
  });

  // ==================== KOREAN PRONUNCIATION AUDIO (TTS PROXY) ====================
  app.get('/api/dictionary/tts', async (req, res) => {
    const rawText = String(req.query.text || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 150);
    if (!rawText) {
      res.status(400).send('Missing text parameter');
      return;
    }

    const cachedAudio = getCached(ttsCache, rawText);
    if (cachedAudio) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', cachedAudio.length);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cachedAudio);
      return;
    }

    try {
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ko&client=tw-ob&q=${encodeURIComponent(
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
        res.status(502).send('Audio unavailable');
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length < 100) {
        res.status(502).send('Audio unavailable');
        return;
      }

      setCached(ttsCache, rawText, buf, MAX_TTS_CACHE, TTS_CACHE_TTL_MS);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', buf.length);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(502).send('Audio unavailable');
    }
  });
}
