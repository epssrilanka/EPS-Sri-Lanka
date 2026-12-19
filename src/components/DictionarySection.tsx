import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Flame,
  Search,
  Sparkles,
  Volume2,
  Lock,
  BookOpen,
  Loader2,
  TrendingUp,
} from 'lucide-react';
import { detectQueryLanguage, getKoreanPronunciation } from '../utils/koreanPronunciation';
import {
  classifyDictionaryCategory,
  isCompleteWordEntry,
  sanitizeOptionalEnglish,
} from '../utils/dictionaryAutoSave';
import { getOrCreateDeviceId } from '../utils/deviceId';
import type { DictionaryWord } from '../types';

interface LiveDictionaryEntry {
  query: string;
  sourceLang: 'ko' | 'si' | 'en';
  korean: string;
  sinhala: string;
  english?: string;
  pronunciation: string;
  sinhalaPronunciation: string;
  category?: string;
  alternateMeanings?: string[];
  searchCount?: number;
}

interface PopularWordItem {
  korean: string;
  sinhala: string;
  pronunciation: string;
  sinhalaPronunciation: string;
  english?: string;
  category: string;
  searchCount: number;
}

const VALID_SINGLE_SINHALA_WORDS = new Set(['ලේ', 'තේ', 'රෑ', 'නෑ', 'බෑ', 'මේ', 'ඒ', 'පෑ']);

function findLocalDictionaryMatch(
  rawQuery: string,
  words: DictionaryWord[]
): DictionaryWord | undefined {
  const normalized = rawQuery.trim().normalize('NFC').toLowerCase();
  if (!normalized) return undefined;

  const exact = words.find(
    (w) =>
      w.korean.trim().normalize('NFC').toLowerCase() === normalized ||
      w.sinhala.trim().normalize('NFC').toLowerCase() === normalized ||
      (w.english && w.english.trim().normalize('NFC').toLowerCase() === normalized)
  );
  if (exact) return exact;

  return words.find((w) => {
    const tokens = [
      ...w.sinhala.normalize('NFC').toLowerCase().split(/[\/,;()]+/),
      ...(w.english ? w.english.normalize('NFC').toLowerCase().split(/[\/,;()]+/) : []),
      ...w.korean.normalize('NFC').toLowerCase().split(/[\/,;()]+/),
    ]
      .map((t) => t.trim())
      .filter(Boolean);
    return tokens.includes(normalized);
  });
}

async function clientBackupLookup(rawQuery: string): Promise<LiveDictionaryEntry | null> {
  const cleanQuery = rawQuery.trim().normalize('NFC');
  if (!cleanQuery) return null;

  const sourceLang = detectQueryLanguage(cleanQuery);
  const hasHangul = (s: string) => /[\uAC00-\uD7A3]/.test(s.normalize('NFC'));
  const hasSinhala = (s: string) => /[\u0D80-\u0DFF]/.test(s.normalize('NFC'));

  const fetchGtx = async (text: string, sl: string, tl: string): Promise<string> => {
    if (!text || sl === tl) return text;
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4500);
      const res = await fetch(
        `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(
          text
        )}`,
        { signal: controller.signal }
      );
      window.clearTimeout(timer);
      if (!res.ok) return '';
      const data = (await res.json()) as unknown[];
      const sentences = Array.isArray(data?.[0]) ? (data[0] as Array<unknown[]>) : [];
      return sentences
        .map((s) => (typeof s?.[0] === 'string' ? s[0] : ''))
        .join(' ')
        .trim()
        .normalize('NFC');
    } catch {
      return '';
    }
  };

  const fetchMM = async (text: string, sl: string, tl: string): Promise<string> => {
    if (!text || sl === tl) return text;
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4500);
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sl}|${tl}`,
        { signal: controller.signal }
      );
      window.clearTimeout(timer);
      if (!res.ok) return '';
      const data = await res.json();
      const txt = String(data?.responseData?.translatedText || '')
        .trim()
        .normalize('NFC');
      if (!txt || txt.includes('***') || /MYMEMORY WARNING/i.test(txt)) return '';
      return txt;
    } catch {
      return '';
    }
  };

  const translateReliable = async (
    text: string,
    sl: string,
    tl: string
  ): Promise<string> => {
    const gtx = await fetchGtx(text, sl, tl);
    if (gtx) return gtx;
    return await fetchMM(text, sl, tl);
  };

  let korean = '';
  let sinhala = '';
  let english = '';

  if (sourceLang === 'ko') {
    korean = cleanQuery;
    const [siVal, enVal] = await Promise.all([
      translateReliable(cleanQuery, 'ko', 'si'),
      translateReliable(cleanQuery, 'ko', 'en'),
    ]);
    sinhala = hasSinhala(siVal) ? siVal : '';
    english = sanitizeOptionalEnglish(enVal) || '';
    if (!sinhala && english) {
      const pivotSi = await translateReliable(english, 'en', 'si');
      if (hasSinhala(pivotSi)) sinhala = pivotSi;
    }
    if (!sinhala) return null;
  } else if (sourceLang === 'si') {
    sinhala = cleanQuery;
    const [koVal, enVal] = await Promise.all([
      translateReliable(cleanQuery, 'si', 'ko'),
      translateReliable(cleanQuery, 'si', 'en'),
    ]);
    korean = hasHangul(koVal) ? koVal : '';
    english = sanitizeOptionalEnglish(enVal) || '';
    if (!korean && english) {
      const pivotKo = await translateReliable(english, 'en', 'ko');
      if (hasHangul(pivotKo)) korean = pivotKo;
    }
    if (!korean) return null;
  } else {
    english = cleanQuery;
    const [koVal, siVal] = await Promise.all([
      translateReliable(cleanQuery, 'en', 'ko'),
      translateReliable(cleanQuery, 'en', 'si'),
    ]);
    korean = hasHangul(koVal) ? koVal : '';
    sinhala = hasSinhala(siVal) ? siVal : '';
    if (!korean && cleanQuery !== cleanQuery.toLowerCase()) {
      const lowerKo = await translateReliable(cleanQuery.toLowerCase(), 'en', 'ko');
      if (hasHangul(lowerKo)) korean = lowerKo;
    }
    if (!korean) return null;
  }

  const pron = getKoreanPronunciation(korean);
  return {
    query: cleanQuery,
    sourceLang,
    korean,
    sinhala: sinhala || cleanQuery,
    english: english || undefined,
    pronunciation: pron.romanized,
    sinhalaPronunciation: pron.sinhala,
  };
}

export const DictionarySection: React.FC = () => {
  const {
    dictionaryWords,
    dictionaryCategories,
    mergeAutoSavedDictionaryWord,
    persistSearchedDictionaryWord,
    packages,
    currentUser,
    dailyDictionarySearches,
    maxDailyDictionarySearches,
    incrementDictionarySearch,
    hasSearchedWordToday,
    canSearchDictionary,
    setActiveModal,
    setSelectedCheckoutPackage,
    setNotification,
    ensureDictionaryLoaded,
  } = useApp();

  const isGuestUser = !currentUser || currentUser.role === 'guest';
  const premiumPackagePrice =
    packages.find((p) => p.tier === 'premium')?.discountedPrice ?? 6000;

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [visibleLimit, setVisibleLimit] = useState<number>(60);
  const [limitModalOpen, setLimitModalOpen] = useState(false);

  const [liveEntry, setLiveEntry] = useState<LiveDictionaryEntry | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState(false);
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);
  const [popularWords, setPopularWords] = useState<PopularWordItem[]>([]);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const lastCountedQueryRef = useRef<string>('');

  useEffect(() => {
    void ensureDictionaryLoaded();
  }, [ensureDictionaryLoaded]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightLookupRef = useRef<{
    normalized: string;
    promise: Promise<{ resolvedEntry: LiveDictionaryEntry | null; savedWord: DictionaryWord | null; serverLimitBlocked: boolean }>;
  } | null>(null);
  const isComposingRef = useRef(false);
  const clientMemoryCacheRef = useRef<Map<string, LiveDictionaryEntry>>(new Map());
  const committedKoreanRef = useRef<Set<string>>(new Set());

  const categories = useMemo(() => {
    const merged = Array.from(
      new Set([...(dictionaryCategories || []), ...dictionaryWords.map((w) => w.category)])
    );
    return ['all', ...merged];
  }, [dictionaryCategories, dictionaryWords]);

  const categoryWordCounts = useMemo(() => {
    const counts: Record<string, number> = { all: dictionaryWords.length };
    for (const w of dictionaryWords) {
      counts[w.category] = (counts[w.category] || 0) + 1;
    }
    return counts;
  }, [dictionaryWords]);

  const isUnlimited =
    currentUser &&
    (currentUser.packageTier === 'gold' ||
      currentUser.packageTier === 'premium' ||
      currentUser.role === 'admin');

  // Hydrate Most Searched Words from backend on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/dictionary/popular')
      .then((r) =>
        r.ok && (r.headers.get('content-type') || '').includes('application/json') ? r.json() : null
      )
      .then((data) => {
        if (!cancelled && data?.ok && Array.isArray(data.popularWords)) {
          setPopularWords(data.popularWords);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Curated + auto-saved database words filtered by selected category & search
  const filteredWords = useMemo(() => {
    const term = searchTerm.trim().normalize('NFC').toLowerCase();
    return dictionaryWords.filter((w) => {
      const matchCat = selectedCategory === 'all' || w.category === selectedCategory;
      if (!term) return matchCat;
      const matchText =
        w.korean.normalize('NFC').toLowerCase().includes(term) ||
        w.pronunciation.toLowerCase().includes(term) ||
        w.sinhala.normalize('NFC').toLowerCase().includes(term) ||
        (w.english && w.english.toLowerCase().includes(term));
      return matchCat && matchText;
    });
  }, [dictionaryWords, selectedCategory, searchTerm]);

  useEffect(() => {
    setVisibleLimit(60);
  }, [selectedCategory, searchTerm]);

  const displayedWords = useMemo(
    () => filteredWords.slice(0, visibleLimit),
    [filteredWords, visibleLimit]
  );

  const isIncompleteTypingFragment = (raw: string): boolean => {
    const q = raw.trim().normalize('NFC');
    if (!q) return true;
    // Standalone Korean Jamo (mid-syllable typing before syllable composition finishes)
    if (/[\u1100-\u11FF\u3130-\u318F]/.test(q)) return true;
    // Trailing zero-width joiner (mid-conjunct Sinhala keystroke; do NOT block \u0DCA halant since valid nouns end in halant like බත්/පොත්/මල්)
    if (/\u200D$/.test(q)) return true;

    const lang = detectQueryLanguage(q);
    if (lang === 'si') {
      const baseCount = (q.match(/[\u0D85-\u0DC6]/g) || []).length;
      if (baseCount < 2 && !VALID_SINGLE_SINHALA_WORDS.has(q)) return true;
    } else if (lang === 'en') {
      if (q.replace(/[^a-zA-Z]/g, '').length < 2) return true;
    } else {
      // Single-char non-Hangul
      if (!/[\uAC00-\uD7A3]/.test(q)) return true;
    }
    return false;
  };

  const countWordSearch = (normalized: string): boolean => {
    if (hasSearchedWordToday(normalized)) {
      lastCountedQueryRef.current = normalized;
      return true;
    }
    const isExtendingSameWord =
      lastCountedQueryRef.current.length > 0 &&
      (normalized.startsWith(lastCountedQueryRef.current) ||
        lastCountedQueryRef.current.startsWith(normalized));

    if (!isUnlimited && !canSearchDictionary && !isExtendingSameWord && lastCountedQueryRef.current !== normalized) {
      setLimitModalOpen(true);
      return false;
    }
    if (!isExtendingSameWord && lastCountedQueryRef.current !== normalized) {
      const ok = incrementDictionarySearch(normalized);
      if (!ok && !isUnlimited) {
        setLimitModalOpen(true);
        return false;
      }
    }
    lastCountedQueryRef.current = normalized;
    return true;
  };

  const ensureResolvedEntrySavedToDb = async (
    entry: LiveDictionaryEntry,
    rawQuery: string,
    serverSavedWord: DictionaryWord | null = null,
    skipHitPost = false
  ) => {
    const cleanKorean = entry.korean.trim();
    const cleanSinhala = entry.sinhala.trim();
    const cleanEnglish = sanitizeOptionalEnglish(entry.english);
    if (!cleanKorean || !cleanSinhala) return;

    if (serverSavedWord) {
      committedKoreanRef.current.add(cleanKorean.toLowerCase());
      mergeAutoSavedDictionaryWord(serverSavedWord);
      return;
    }

    const kKey = cleanKorean.toLowerCase();
    const alreadySavedInState = dictionaryWords.some(
      (w) => w.korean.trim().toLowerCase() === kKey
    );
    if (alreadySavedInState || committedKoreanRef.current.has(kKey)) {
      return;
    }

    if (!isCompleteWordEntry(cleanKorean, cleanSinhala, cleanEnglish, rawQuery)) {
      return;
    }

    if (!skipHitPost) {
      try {
        const hitRes = await fetch('/api/dictionary/hit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...entry,
            korean: cleanKorean,
            sinhala: cleanSinhala,
            english: cleanEnglish,
            category:
              entry.category || classifyDictionaryCategory(cleanKorean, cleanSinhala, cleanEnglish),
          }),
        });
        const contentType = hitRes.headers.get('content-type') || '';
        if (hitRes.ok && contentType.includes('application/json')) {
          const hitData = await hitRes.json();
          if (hitData?.ok) {
            if (Array.isArray(hitData.popularWords)) {
              setPopularWords(hitData.popularWords);
            }
            if (hitData.savedWord) {
              committedKoreanRef.current.add(kKey);
              mergeAutoSavedDictionaryWord(hitData.savedWord as DictionaryWord);
              return;
            }
          }
        }
      } catch {
        // Fall back to direct Supabase client persistence below
      }
    }

    const directSaved = await persistSearchedDictionaryWord({
      korean: cleanKorean,
      sinhala: cleanSinhala,
      pronunciation: entry.pronunciation,
      english: cleanEnglish,
      category:
        entry.category || classifyDictionaryCategory(cleanKorean, cleanSinhala, cleanEnglish),
      query: rawQuery,
    });
    if (directSaved) {
      committedKoreanRef.current.add(kKey);
    }
  };

  const runLiveLookup = async (
    rawQuery: string,
    options: { commit?: boolean; forceImmediate?: boolean } = {}
  ) => {
    const { commit = false, forceImmediate = false } = options;
    const clean = rawQuery.trim().normalize('NFC');
    if (!clean) {
      setLiveEntry(null);
      setIsLookingUp(false);
      setLookupError(false);
      return;
    }

    if (!forceImmediate && isIncompleteTypingFragment(clean)) {
      setIsLookingUp(false);
      setLookupError(false);
      return;
    }

    const normalized = clean.toLowerCase();

    // 1. 0ms Local Client Memory Cache Hit
    const memCached = clientMemoryCacheRef.current.get(normalized);
    if (memCached) {
      if (commit && !countWordSearch(normalized)) {
        setIsLookingUp(false);
        return;
      }
      setLiveEntry(memCached);
      setIsLookingUp(false);
      setLookupError(false);
      if (commit && (forceImmediate || !isIncompleteTypingFragment(clean))) {
        let hitSavedWord: DictionaryWord | null = null;
        try {
          const r = await fetch('/api/dictionary/hit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(memCached),
          });
          const ct = r.headers.get('content-type') || '';
          if (r.ok && ct.includes('application/json')) {
            const d = await r.json();
            if (d?.ok) {
              if (Array.isArray(d.popularWords)) setPopularWords(d.popularWords);
              if (d.savedWord) hitSavedWord = d.savedWord as DictionaryWord;
            }
          }
        } catch {
          // Will persist directly via Supabase below
        }
        await ensureResolvedEntrySavedToDb(memCached, clean, hitSavedWord, true);
      }
      return;
    }

    // 2. 0ms Exact & Token Saved DB Word Hit
    const exactLocal = findLocalDictionaryMatch(clean, dictionaryWords);
    if (exactLocal) {
      if (commit && !countWordSearch(normalized)) {
        setIsLookingUp(false);
        return;
      }
      const pron = getKoreanPronunciation(exactLocal.korean);
      const instantEntry: LiveDictionaryEntry = {
        query: clean,
        sourceLang: detectQueryLanguage(clean),
        korean: exactLocal.korean.trim().normalize('NFC'),
        sinhala: exactLocal.sinhala.trim().normalize('NFC'),
        english: exactLocal.english,
        pronunciation: exactLocal.pronunciation || pron.romanized,
        sinhalaPronunciation: pron.sinhala,
        category: exactLocal.category,
      };
      clientMemoryCacheRef.current.set(normalized, instantEntry);
      setLiveEntry(instantEntry);
      setIsLookingUp(false);
      setLookupError(false);
      if (commit && !isIncompleteTypingFragment(clean)) {
        fetch('/api/dictionary/hit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(instantEntry),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.ok && Array.isArray(d.popularWords)) setPopularWords(d.popularWords);
          })
          .catch(() => {});
      }
      return;
    }

    if (commit) {
      const allowed = countWordSearch(normalized);
      if (!allowed) {
        setIsLookingUp(false);
        return;
      }
    } else if (
      !isUnlimited &&
      !canSearchDictionary &&
      !hasSearchedWordToday(normalized) &&
      lastCountedQueryRef.current !== normalized
    ) {
      setIsLookingUp(false);
      return;
    }

    // Reuse an already in-flight lookup for the exact same query on slower mobile connections
    if (inFlightLookupRef.current && inFlightLookupRef.current.normalized === normalized) {
      try {
        const sharedResult = await inFlightLookupRef.current.promise;
        if (sharedResult.serverLimitBlocked) {
          setIsLookingUp(false);
          return;
        }
        if (sharedResult.resolvedEntry) {
          setLiveEntry(sharedResult.resolvedEntry);
          setLookupError(false);
          setIsLookingUp(false);
          if (commit) {
            void ensureResolvedEntrySavedToDb(
              sharedResult.resolvedEntry,
              clean,
              sharedResult.savedWord,
              false
            );
          }
          return;
        }
      } catch {
        // Fall through to fresh lookup
      }
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLookingUp(true);
    setLookupError(false);

    const lookupPromise = (async () => {
      let resolvedEntry: LiveDictionaryEntry | null = null;
      let savedWord: DictionaryWord | null = null;
      let serverLimitBlocked = false;

      try {
        const previewParam = commit ? '' : '&preview=1';
        const deviceIdParam = commit ? `&deviceId=${encodeURIComponent(getOrCreateDeviceId())}` : '';
        const limitParam =
          commit && !isUnlimited ? `&limit=${encodeURIComponent(String(maxDailyDictionarySearches))}` : '';
        const res = await fetch(
          `/api/dictionary/lookup?q=${encodeURIComponent(clean)}${previewParam}${deviceIdParam}${limitParam}`,
          {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          }
        );
        if (res.status === 429) {
          serverLimitBlocked = true;
          setLimitModalOpen(true);
        } else {
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && contentType.includes('application/json')) {
            const data = await res.json();
            if (data?.ok && data.entry) {
              const e = data.entry as LiveDictionaryEntry;
              if (/[\uAC00-\uD7A3]/.test((e.korean || '').normalize('NFC'))) {
                resolvedEntry = {
                  ...e,
                  korean: e.korean.normalize('NFC'),
                  sinhala: (e.sinhala || clean).normalize('NFC'),
                };
                savedWord = (data.savedWord as DictionaryWord) || null;
                if (Array.isArray(data.popularWords)) {
                  setPopularWords(data.popularWords);
                }
              }
            }
          }
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          return { resolvedEntry: null, savedWord: null, serverLimitBlocked: false };
        }
      }

      if (!serverLimitBlocked && !resolvedEntry && !controller.signal.aborted) {
        resolvedEntry = await clientBackupLookup(clean);
      }

      return { resolvedEntry, savedWord, serverLimitBlocked };
    })();

    inFlightLookupRef.current = { normalized, promise: lookupPromise };

    try {
      const { resolvedEntry: initialResolved, savedWord, serverLimitBlocked } = await lookupPromise;
      if (inFlightLookupRef.current?.promise === lookupPromise) {
        inFlightLookupRef.current = null;
      }

      if (serverLimitBlocked) {
        setIsLookingUp(false);
        return;
      }

      if (controller.signal.aborted) return;

      if (initialResolved) {
        const finalEntry = initialResolved.category
          ? initialResolved
          : {
              ...initialResolved,
              category: classifyDictionaryCategory(
                initialResolved.korean,
                initialResolved.sinhala,
                initialResolved.english
              ),
            };
        clientMemoryCacheRef.current.set(normalized, finalEntry);
        setLiveEntry(finalEntry);
        setLookupError(false);
        if (commit) {
          void ensureResolvedEntrySavedToDb(finalEntry, clean, savedWord, false);
        }
      } else {
        setLiveEntry(null);
        setLookupError(true);
      }
    } catch {
      if (inFlightLookupRef.current?.promise === lookupPromise) {
        inFlightLookupRef.current = null;
      }
      if (!controller.signal.aborted) {
        setLookupError(true);
      }
    } finally {
      if (!controller.signal.aborted || forceImmediate) {
        setIsLookingUp(false);
      }
    }
  };

  // Two-phase typing pipeline:
  // 1) Fast 160ms preview (0ms for local hits)
  // 2) 700ms settled commit (reuses active preview request on slower mobile links)
  useEffect(() => {
    const clean = searchTerm.trim().normalize('NFC');
    if (!clean) {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      inFlightLookupRef.current = null;
      setLiveEntry(null);
      setIsLookingUp(false);
      setLookupError(false);
      return;
    }

    if (isComposingRef.current || isIncompleteTypingFragment(clean)) {
      setIsLookingUp(false);
      setLookupError(false);
      return;
    }

    const normalized = clean.toLowerCase();
    const blockedByQuota =
      !isUnlimited &&
      !canSearchDictionary &&
      !hasSearchedWordToday(normalized) &&
      lastCountedQueryRef.current !== normalized;

    if (blockedByQuota) {
      setLiveEntry(null);
      setIsLookingUp(false);
      setLookupError(false);
    } else {
      const memHit = clientMemoryCacheRef.current.get(normalized);
      if (memHit) {
        setLiveEntry(memHit);
        setIsLookingUp(false);
        setLookupError(false);
      } else {
        const exactLocal = findLocalDictionaryMatch(clean, dictionaryWords);
        if (exactLocal) {
          const pron = getKoreanPronunciation(exactLocal.korean);
          setLiveEntry({
            query: clean,
            sourceLang: detectQueryLanguage(clean),
            korean: exactLocal.korean.trim().normalize('NFC'),
            sinhala: exactLocal.sinhala.trim().normalize('NFC'),
            english: exactLocal.english,
            pronunciation: exactLocal.pronunciation || pron.romanized,
            sinhalaPronunciation: pron.sinhala,
            category: exactLocal.category,
          });
          setIsLookingUp(false);
          setLookupError(false);
        } else {
          setIsLookingUp(true);
          setLookupError(false);
        }
      }
    }

    const previewTimer = setTimeout(() => {
      void runLiveLookup(clean, { commit: false, forceImmediate: false });
    }, 160);

    const commitTimer = setTimeout(() => {
      void runLiveLookup(clean, { commit: true, forceImmediate: false });
    }, 700);

    return () => {
      clearTimeout(previewTimer);
      clearTimeout(commitTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    isComposingRef.current = false;
    const clean = searchTerm.trim().normalize('NFC');
    if (!clean) return;
    void runLiveLookup(clean, { commit: true, forceImmediate: true });
  };

  const handlePopularClick = (word: PopularWordItem) => {
    const targetQuery = word.sinhala || word.korean;
    const entry: LiveDictionaryEntry = {
      query: targetQuery,
      sourceLang: detectQueryLanguage(targetQuery),
      korean: word.korean,
      sinhala: word.sinhala,
      english: word.english,
      pronunciation: word.pronunciation,
      sinhalaPronunciation: word.sinhalaPronunciation,
      category: word.category,
      searchCount: word.searchCount,
    };
    clientMemoryCacheRef.current.set(targetQuery.toLowerCase(), entry);
    setSearchTerm(targetQuery);
    setLiveEntry(entry);
    setIsLookingUp(false);
    setLookupError(false);
    void runLiveLookup(targetQuery, { commit: true, forceImmediate: true });
  };

  const handleSelectCategory = (cat: string) => {
    setSelectedCategory(cat);
    setSearchTerm('');
    setLiveEntry(null);
    setLookupError(false);
  };

  // Play crisp Korean pronunciation sound via server audio stream + Web Speech fallback
  const playKoreanAudio = (koreanText: string, keyId: string) => {
    const clean = koreanText.trim();
    if (!clean) return;

    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setPlayingAudioKey(keyId);

    const fallbackToSpeech = () => {
      if ('speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          window.setTimeout(() => {
            try {
              const utterance = new SpeechSynthesisUtterance(clean);
              utterance.lang = 'ko-KR';
              utterance.rate = 0.9;
              utterance.onend = () => setPlayingAudioKey((cur) => (cur === keyId ? null : cur));
              utterance.onerror = () => setPlayingAudioKey((cur) => (cur === keyId ? null : cur));
              window.speechSynthesis.speak(utterance);
            } catch {
              setPlayingAudioKey(null);
            }
          }, 60);
          return;
        } catch {
          // Ignore speechSynthesis failure
        }
      }
      setPlayingAudioKey(null);
      setNotification('ඔබගේ බ්‍රවුසරය හඬ වාදනයට සහාය නොදක්වයි.');
    };

    try {
      const audio = new Audio(`/api/dictionary/tts?text=${encodeURIComponent(clean)}`);
      audioElRef.current = audio;
      audio.onended = () => {
        setPlayingAudioKey((cur) => (cur === keyId ? null : cur));
      };
      audio.onerror = () => {
        fallbackToSpeech();
      };
      const playPromise = audio.play();
      if (playPromise) {
        playPromise.catch(() => {
          fallbackToSpeech();
        });
      }
    } catch {
      fallbackToSpeech();
    }
  };

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
    };
  }, []);

  const typedLang = useMemo(() => detectQueryLanguage(searchTerm), [searchTerm]);
  const liveKoreanPreviewPron = useMemo(() => {
    if (typedLang !== 'ko' || !searchTerm.trim()) return null;
    return getKoreanPronunciation(searchTerm.trim());
  }, [typedLang, searchTerm]);

  const directionBadgeText =
    liveEntry?.sourceLang === 'si'
      ? 'සිංහල → කොරියානු ශබ්දකෝෂය'
      : liveEntry?.sourceLang === 'en'
      ? 'ඉංග්‍රීසි → කොරියානු / සිංහල ශබ්දකෝෂය'
      : 'කොරියානු → සිංහල ශබ්දකෝෂය';

  if (currentUser?.role === 'student' && currentUser.isActive !== true) {
    return (
      <section className="py-16 bg-white min-h-[500px]" id="dictionary">
        <div className="max-w-2xl mx-auto px-4">
          <div className="bg-white rounded-2xl border border-amber-200 p-6 sm:p-8 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div className="inline-block px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 text-[11px] font-black uppercase tracking-wider">
              Pending Admin Activation
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              ඩික්ෂනරිය භාවිතා කිරීමට Admin අනුමැතිය අවශ්‍යයි
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              ඔබගේ ගිණුම Admin විසින් සක්‍රිය කළ පසු දෛනික කොරියානු-සිංහල ඩික්ෂනරි සෙවුම් විවෘත වනු ඇත.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-16 bg-white min-h-[700px]" id="dictionary">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header & Quota Status */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-7">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#092B63] bg-blue-50 px-3 py-1 rounded-md border border-blue-200 mb-2">
              <Search className="w-3.5 h-3.5 text-amber-500" />
              <span>EPS-TOPIK ශබ්දකෝෂය</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#092B63]">
              කොරියානු – සිංහල සජීවී ඩික්ෂනරිය
            </h2>
            <p className="text-slate-600 text-sm mt-1">
              ඕනෑම කොරියානු හෝ සිංහල වචනයක් ටයිප් කර ක්ෂණිකව අනෙක් භාෂාවෙන් තේරුම, උච්චාරණය සහ හඬ අසන්න.
            </p>
          </div>

          {/* Quota Indicator */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center gap-4 w-full md:w-auto shrink-0 shadow-2xs">
            {isUnlimited ? (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-black">
                  ∞
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-900 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-600" />
                    <span>Unlimited Searches Active</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {currentUser?.role === 'admin'
                      ? 'පරිපාලක (Admin) ගිණුම'
                      : `${currentUser?.packageTier.toUpperCase()} පැකේජය සක්‍රියයි`}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-1 w-full">
                <div className="flex flex-wrap justify-between items-center text-xs font-bold gap-2 sm:gap-4">
                  <span className="text-slate-700">දෛනික ඩික්ෂනරි සෙවුම් සීමාව:</span>
                  <span className="text-[#092B63] tabular-nums font-black">
                    {dailyDictionarySearches} / {maxDailyDictionarySearches}
                  </span>
                </div>
                <div className="w-full sm:w-52 bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      dailyDictionarySearches >= maxDailyDictionarySearches
                        ? 'bg-red-500'
                        : 'bg-[#092B63]'
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        (dailyDictionarySearches / maxDailyDictionarySearches) * 100
                      )}%`,
                    }}
                  />
                </div>
                <div className="flex flex-wrap justify-between items-center gap-2 text-[10px] text-slate-500 pt-0.5">
                  <span>
                    {isGuestUser
                      ? 'Login නොවී (දිනකට වචන 20)'
                      : currentUser?.packageTier === 'free'
                      ? 'Free Plan (1 Device · වචන 50)'
                      : `${currentUser?.packageTier?.toUpperCase()} Plan (1 Device)`}
                  </span>
                  {isGuestUser && dailyDictionarySearches >= maxDailyDictionarySearches ? (
                    <button
                      onClick={() => setActiveModal('login')}
                      className="text-blue-700 font-bold hover:underline cursor-pointer"
                    >
                      Free Login (50) →
                    </button>
                  ) : dailyDictionarySearches >= maxDailyDictionarySearches ? (
                    <button
                      onClick={() => {
                        setSelectedCheckoutPackage('premium');
                        setActiveModal('checkout');
                      }}
                      className="text-amber-700 font-bold hover:underline cursor-pointer"
                    >
                      Unlimited කරගන්න →
                    </button>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Search Bar */}
        <div className="space-y-3">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 sm:w-5 sm:h-5 absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                inputMode="text"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={searchTerm}
                onCompositionStart={() => {
                  isComposingRef.current = true;
                }}
                onCompositionEnd={(e) => {
                  isComposingRef.current = false;
                  const composedVal = e.currentTarget.value.trim().normalize('NFC');
                  if (composedVal) {
                    void runLiveLookup(composedVal, { commit: false, forceImmediate: false });
                  }
                }}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="කොරියානු වචනය (Hangul) හෝ සිංහල වචනය මෙහි ටයිප් කරන්න... (උදා: වතුර, බත්, රෝහල, 안전모)"
                className="w-full pl-10 sm:pl-12 pr-16 sm:pr-20 py-3 sm:py-3.5 rounded-2xl border-2 border-slate-300 bg-white text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-base font-medium shadow-xs transition-colors"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    isComposingRef.current = false;
                    setSearchTerm('');
                    setLiveEntry(null);
                    setLookupError(false);
                  }}
                  className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 hover:text-slate-800 bg-slate-100 px-2 sm:px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={!searchTerm.trim()}
              className="px-3.5 sm:px-5 py-3 sm:py-3.5 rounded-2xl bg-[#092B63] hover:bg-[#164B9B] disabled:opacity-50 text-white text-xs sm:text-sm font-bold shrink-0 flex items-center gap-2 transition-colors cursor-pointer"
            >
              {isLookingUp ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">සොයන්න</span>
            </button>
          </form>

          {/* INSTANT GREEN-HIGHLIGHTED SEARCH RESULT IMMEDIATELY BELOW SEARCH BAR */}
          {searchTerm.trim().length > 0 && (
            <div className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-4 sm:p-5 shadow-md space-y-4">
              {/* Green Highlight Top Strip showing the exact searched word */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold text-emerald-900 uppercase tracking-wide">
                    සෙවූ වචනය:
                  </span>
                  <span className="inline-flex items-center gap-1.5 bg-emerald-600 text-white px-3 py-1 rounded-xl text-sm font-black shadow-2xs">
                    {searchTerm.trim()}
                  </span>
                  <span className="text-xs font-bold text-emerald-800">
                    · {liveEntry ? directionBadgeText : typedLang === 'si' ? 'සිංහල → කොරියානු' : 'කොරියානු → සිංහල'}
                  </span>
                  {liveEntry?.category && (
                    <span className="text-[11px] font-bold bg-white text-emerald-800 border border-emerald-300 px-2.5 py-0.5 rounded-lg">
                      {liveEntry.category}
                    </span>
                  )}
                </div>

                {isLookingUp && (
                  <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>ක්ෂණිකව පරීක්ෂා වේ...</span>
                  </span>
                )}
              </div>

              {liveEntry ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  {/* Korean Word + Speaker Sound + Pronunciation */}
                  <div className="md:col-span-6 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-2xl sm:text-4xl font-black text-emerald-950 tracking-tight bg-emerald-200/70 px-3 py-1 rounded-xl break-words max-w-full">
                        {liveEntry.korean}
                      </span>

                      <button
                        type="button"
                        onClick={() => playKoreanAudio(liveEntry.korean, 'live_entry')}
                        aria-label="කොරියානු උච්චාරණයට සවන් දෙන්න"
                        title="කොරියානු උච්චාරණයට සවන් දෙන්න"
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                          playingAudioKey === 'live_entry'
                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                            : 'bg-white text-emerald-900 border-emerald-400 hover:bg-emerald-700 hover:text-white'
                        }`}
                      >
                        <Volume2
                          className={`w-4 h-4 ${
                            playingAudioKey === 'live_entry' ? 'animate-pulse' : ''
                          }`}
                        />
                        <span>
                          {playingAudioKey === 'live_entry' ? 'හඬ වාදනය වේ...' : 'උච්චාරණය අසන්න'}
                        </span>
                      </button>
                    </div>

                    <div className="bg-white/95 border border-emerald-200 rounded-xl px-3.5 py-2.5 inline-flex flex-col gap-1">
                      <div className="text-[11px] text-emerald-800 font-bold">
                        උච්චාරණය කරන ආකාරය:
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {liveEntry.sinhalaPronunciation && (
                          <span className="text-sm font-black text-emerald-950">
                            {liveEntry.sinhalaPronunciation}
                          </span>
                        )}
                        {liveEntry.pronunciation && (
                          <span className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                            [{liveEntry.pronunciation}]
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Sinhala & English Dictionary Meaning */}
                  <div className="md:col-span-6 bg-white border border-emerald-200 rounded-2xl p-4 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      සිංහල තේරුම (Dictionary Meaning)
                    </div>
                    <div className="text-lg sm:text-2xl font-black text-emerald-950 break-words">
                      <span className="bg-emerald-100 px-2 py-0.5 rounded-lg inline-block max-w-full break-words">
                        {liveEntry.sinhala}
                      </span>
                    </div>

                    {liveEntry.alternateMeanings && liveEntry.alternateMeanings.length > 0 && (
                      <div className="text-xs text-slate-700">
                        <span className="font-bold text-emerald-900">වෙනත් අරුත්: </span>
                        <span>{liveEntry.alternateMeanings.join(' · ')}</span>
                      </div>
                    )}

                    {liveEntry.english && (
                      <div className="pt-2 border-t border-emerald-100 flex items-center gap-2 text-xs font-semibold text-slate-700">
                        <span className="text-[10px] uppercase font-bold text-emerald-900 bg-emerald-100 px-1.5 py-0.5 rounded">
                          English
                        </span>
                        <span>{liveEntry.english}</span>
                      </div>
                    )}
                  </div>
                </div>
              ) : liveKoreanPreviewPron ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl font-black text-emerald-950 bg-emerald-200/70 px-3 py-1 rounded-xl">
                        {searchTerm.trim()}
                      </span>
                      <button
                        type="button"
                        onClick={() => playKoreanAudio(searchTerm.trim(), 'live_preview')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-emerald-900 border border-emerald-400 text-xs font-bold hover:bg-emerald-700 hover:text-white cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>උච්චාරණය අසන්න</span>
                      </button>
                    </div>
                    <div className="text-xs font-bold text-emerald-900">
                      උච්චාරණය: {liveKoreanPreviewPron.sinhala}{' '}
                      <span className="font-mono text-emerald-800">
                        [{liveKoreanPreviewPron.romanized}]
                      </span>
                    </div>
                  </div>
                </div>
              ) : lookupError ? (
                <div className="py-1 text-xs font-semibold text-emerald-900">
                  මෙම වචනය සඳහා ශබ්දකෝෂ ගැලපීමක් සොයාගැනීමට නොහැකි විය. අක්ෂර වින්‍යාසය පරීක්ෂා කරන්න.
                </div>
              ) : null}
            </div>
          )}

          {/* MOST SEARCHED WORDS STRIP DIRECTLY BELOW SEARCH BAR */}
          {popularWords.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 sm:p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-black text-[#092B63]">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>වැඩිපුරම සොයන වචන (Most Searched Words)</span>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  ක්ලික් කර ක්ෂණිකව බලන්න
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {popularWords.map((pw) => {
                  const isCurrentHighlight =
                    searchTerm.trim().length > 0 &&
                    (pw.korean.toLowerCase() === searchTerm.trim().toLowerCase() ||
                      pw.sinhala.toLowerCase() === searchTerm.trim().toLowerCase());
                  return (
                    <button
                      key={`${pw.korean}_${pw.sinhala}`}
                      type="button"
                      onClick={() => handlePopularClick(pw)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        isCurrentHighlight
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-emerald-500 hover:bg-emerald-50'
                      }`}
                    >
                      <span className="font-black">{pw.korean}</span>
                      <span className={isCurrentHighlight ? 'text-emerald-100' : 'text-slate-500'}>
                        ·
                      </span>
                      <span>{pw.sinhala}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-md tabular-nums font-extrabold ${
                          isCurrentHighlight
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {pw.searchCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Category Tabs (Includes Auto-Saved & Auto-Categorized Words) */}
          <div className="space-y-1.5 min-w-0 max-w-full">
            <div className="text-xs font-bold text-slate-500">
              වචන කාණ්ඩ තෝරන්න (කැටගරිය මත ක්ලික් කර අදාළ වචන ලැයිස්තුව බලන්න):
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pb-1 text-xs">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`px-3 sm:px-3.5 py-2 rounded-xl font-bold sm:whitespace-nowrap text-left transition-colors cursor-pointer flex items-center gap-1.5 max-w-full ${
                    selectedCategory === cat
                      ? 'bg-[#092B63] text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>{cat === 'all' ? 'සියලුම වචන (All Categories)' : cat}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md tabular-nums ${
                      selectedCategory === cat
                        ? 'bg-white/20 text-white'
                        : 'bg-white text-slate-500'
                    }`}
                  >
                    {categoryWordCounts[cat] || 0}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Category Words Grid (Curated + Automatically Saved Searched Words) */}
        {(filteredWords.length > 0 || !searchTerm.trim()) && (
          <div>
            <div className="flex justify-between items-center text-xs font-bold text-slate-500 mb-4">
              <span>
                {selectedCategory === 'all'
                  ? `ඩේටාබේස් එකේ සුරැකි මුළු වචන: ${filteredWords.length}`
                  : `${selectedCategory} — වචන ${filteredWords.length}ක්`}
              </span>
            </div>

            {filteredWords.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-10 text-center space-y-2">
                <BookOpen className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-xs font-semibold text-slate-600">
                  මෙම කැටගරිය සඳහා වචන සෙවූ පසු ස්වයංක්‍රීයව මෙහි එක්වනු ඇත.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {displayedWords.map((word) => {
                  const phonetic = getKoreanPronunciation(word.korean);
                  const audioKey = `word_${word.id}`;
                  const exAudioKey = `ex_${word.id}`;
                  const qLower = searchTerm.trim().toLowerCase();
                  const isMatchedCard =
                    qLower.length > 0 &&
                    (word.korean.toLowerCase().includes(qLower) ||
                      word.sinhala.toLowerCase().includes(qLower));

                  return (
                    <div
                      key={word.id}
                      className={`rounded-2xl border p-4 sm:p-5 transition-all flex flex-col justify-between group min-w-0 ${
                        isMatchedCard
                          ? 'bg-emerald-50/70 border-emerald-400 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-blue-300 hover:shadow-md'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded">
                              {word.category}
                            </span>
                            <h3 className="text-2xl font-black text-slate-900 mt-1.5 flex items-center gap-2">
                              <span>{word.korean}</span>
                              <button
                                type="button"
                                onClick={() => playKoreanAudio(word.korean, audioKey)}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  playingAudioKey === audioKey
                                    ? 'bg-[#092B63] text-white'
                                    : 'text-slate-500 hover:text-blue-700 hover:bg-blue-50'
                                }`}
                                title="කොරියානු උච්චාරණයට සවන් දෙන්න"
                              >
                                <Volume2
                                  className={`w-4 h-4 ${
                                    playingAudioKey === audioKey ? 'animate-pulse' : ''
                                  }`}
                                />
                              </button>
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                              {phonetic.sinhala && (
                                <span className="text-xs font-extrabold text-[#092B63]">
                                  {phonetic.sinhala}
                                </span>
                              )}
                              <span className="text-xs font-mono font-medium text-blue-700">
                                [{word.pronunciation || phonetic.romanized}]
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100 space-y-1.5">
                          <div className="text-sm font-bold text-slate-800">{word.sinhala}</div>
                          {word.english ? (
                            <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                              <span className="text-[10px] uppercase font-bold text-blue-900 bg-blue-50 px-1.5 py-0.5 rounded">
                                English
                              </span>
                              <span>{word.english}</span>
                            </div>
                          ) : null}
                        </div>

                        {word.exampleSentenceKorean && (
                          <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-100 text-xs space-y-1">
                            <div className="font-semibold text-slate-900 flex items-center justify-between gap-2">
                              <span>{word.exampleSentenceKorean}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  playKoreanAudio(word.exampleSentenceKorean!, exAudioKey)
                                }
                                className={`p-1 rounded transition-colors shrink-0 cursor-pointer ${
                                  playingAudioKey === exAudioKey
                                    ? 'text-[#092B63]'
                                    : 'text-slate-500 hover:text-blue-700'
                                }`}
                                title="වාක්‍යය අසන්න"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {word.exampleSentenceSinhala}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                </div>
                {filteredWords.length > visibleLimit && (
                  <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((prev) => prev + 60)}
                      className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs transition-colors cursor-pointer"
                    >
                      තව වචන පෙන්වන්න (+{Math.min(60, filteredWords.length - visibleLimit)} / ඉතිරි {filteredWords.length - visibleLimit})
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibleLimit(filteredWords.length)}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      සියල්ලම පෙන්වන්න ({filteredWords.length})
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Device Daily Search Limit Exceeded Modal (Guest 20 / Free Plan 50) */}
      {limitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 sm:p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-700 mx-auto flex items-center justify-center">
              <Lock className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-slate-900">
                {isGuestUser
                  ? 'අද දින නොමිලේ සෙවුම් 20 සීමාව අවසන්!'
                  : `අද දින නොමිලේ සෙවුම් ${maxDailyDictionarySearches} සීමාව අවසන්!`}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isGuestUser ? (
                  <>
                    ලොගින් නොවී එක් උපාංගයක් සඳහා දිනකට නොමිලේ සෙවිය හැක්කේ උපරිම වචන 20ක් පමණි.
                    Free Plan ගිණුමකට Login වීමෙන් දිනකට වචන 50ක් දක්වාද, සීමා රහිතව (Unlimited)
                    ඕනෑම වේලාවක වචන සෙවීමට පැකේජයක් සක්‍රිය කිරීමෙන්ද භාවිතා කළ හැක.
                  </>
                ) : (
                  <>
                    Free Plan එක යටතේ එක් උපාංගයක් සඳහා දිනකට නොමිලේ සෙවිය හැක්කේ වචන{' '}
                    {maxDailyDictionarySearches}ක් පමණි. සීමා රහිතව (Unlimited) ඕනෑම වේලාවක වචන
                    සෙවීමට පැකේජයක් සක්‍රිය කරගන්න.
                  </>
                )}
              </p>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 font-medium text-left space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-600" />
                <span>Unlimited Premium Plan: රු. {premiumPackagePrice.toLocaleString()} (අවුරුදු 2 / 730 Days)</span>
              </div>
              <p className="text-[11px] text-amber-900">
                ප්‍රශ්න 2,000+, UBT Exams 100+ සහ Unlimited Dictionary සමඟ වසර 2ක් (දින 730) පුරා හිමිවේ.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 justify-center pt-2">
              <button
                type="button"
                onClick={() => setLimitModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                හෙට නැවත එන්න
              </button>
              {isGuestUser && (
                <button
                  onClick={() => {
                    setLimitModalOpen(false);
                    setActiveModal('login');
                  }}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer"
                >
                  Free Login (වචන 50)
                </button>
              )}
              <button
                onClick={() => {
                  setLimitModalOpen(false);
                  setSelectedCheckoutPackage('premium');
                  setActiveModal('checkout');
                }}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] shadow-xs cursor-pointer"
              >
                පැකේජය ලබාගන්න →
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
