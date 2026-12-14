import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';

export interface TeacherAudioSegment {
  lang: 'si' | 'ko';
  text: string;
  labelSi?: string;
  koreanText?: string;
}

function normalizeTextForSpeech(rawText: string): string {
  return rawText
    .replace(/[·•|→⇒]/g, ', ')
    .replace(/[–—]/g, ' ')
    .replace(/\s*,\s*,+/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoSpeechChunks(rawText: string, maxLen = 140): string[] {
  const clean = normalizeTextForSpeech(rawText);
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentenceParts = clean.replace(/([.!?।,;:])\s+/g, '$1\n').split('\n');
  const chunks: string[] = [];
  let current = '';

  const pushCurrent = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const part of sentenceParts) {
    if (!part) continue;
    if ((current ? `${current} ${part}` : part).length <= maxLen) {
      current = current ? `${current} ${part}` : part;
    } else {
      pushCurrent();
      if (part.length <= maxLen) {
        current = part;
      } else {
        const words = part.split(' ');
        for (const w of words) {
          if ((current ? `${current} ${w}` : w).length <= maxLen) {
            current = current ? `${current} ${w}` : w;
          } else {
            pushCurrent();
            current = w.slice(0, maxLen);
          }
        }
      }
    }
  }
  pushCurrent();
  return chunks;
}

function getVoicesForLang(langPrefix: string): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const voices = window.speechSynthesis.getVoices() || [];
    return voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
  } catch {
    return [];
  }
}

function pickFemaleVoice(langPrefix: string): SpeechSynthesisVoice | null {
  const matching = getVoicesForLang(langPrefix);
  if (matching.length === 0) return null;
  const female = matching.find((v) =>
    /female|woman|girl|yuna|sora|heami|seoyeon|sun-hi|sujin|thilini|rashmi|google/i.test(v.name)
  );
  return female || matching[0];
}

export function useKoreanAudio() {
  const { recordStudyActivity, setNotification } = useApp();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackRunIdRef = useRef(0);
  const blobUrlCacheRef = useRef<Map<string, string>>(new Map());
  const pendingFetchRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const offlineWarnedRef = useRef(false);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [activeSegmentIdx, setActiveSegmentIdx] = useState<number | null>(null);

  const stopAudio = useCallback(() => {
    playbackRunIdRef.current += 1;
    if (audioRef.current) {
      try {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setPlayingKey(null);
    setActiveSegmentIdx(null);
  }, []);

  useEffect(() => {
    // Warm Chromium speechSynthesis voice list early
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // ignore
      }
    }
    const cache = blobUrlCacheRef.current;
    return () => {
      stopAudio();
      cache.forEach((objUrl) => {
        try {
          URL.revokeObjectURL(objUrl);
        } catch {
          // ignore
        }
      });
      cache.clear();
    };
  }, [stopAudio]);

  const fetchVerifiedTtsUrl = useCallback(
    async (lang: 'si' | 'ko', chunkText: string): Promise<string | null> => {
      const clean = chunkText.trim();
      if (!clean) return null;

      const cacheKey = `${lang}:${clean}`;
      const existing = blobUrlCacheRef.current.get(cacheKey);
      if (existing) return existing;

      const inflight = pendingFetchRef.current.get(cacheKey);
      if (inflight) return inflight;

      const task = (async () => {
        const endpoint = `/api/dictionary/tts?lang=${lang}&text=${encodeURIComponent(clean)}`;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const res = await fetch(endpoint, { signal: AbortSignal.timeout(8000) });
            const ct = (res.headers.get('content-type') || '').toLowerCase();
            if (res.ok && ct.includes('audio/')) {
              const blob = await res.blob();
              if (blob.size >= 100) {
                const objUrl = URL.createObjectURL(blob);
                blobUrlCacheRef.current.set(cacheKey, objUrl);
                return objUrl;
              }
            }
          } catch {
            // retry once
          }
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 180));
          }
        }
        return null;
      })();

      pendingFetchRef.current.set(cacheKey, task);
      try {
        return await task;
      } finally {
        pendingFetchRef.current.delete(cacheKey);
      }
    },
    []
  );

  const playSingleUtterance = useCallback(
    async (lang: 'si' | 'ko', text: string, runId: number): Promise<void> => {
      const clean = text.trim();
      if (!clean || playbackRunIdRef.current !== runId) {
        return;
      }

      const blobUrl = await fetchVerifiedTtsUrl(lang, clean);
      if (playbackRunIdRef.current !== runId) {
        return;
      }

      if (blobUrl) {
        await new Promise<void>((resolve) => {
          if (playbackRunIdRef.current !== runId) {
            resolve();
            return;
          }
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            resolve();
          };

          try {
            const audio = new Audio(blobUrl);
            audio.playbackRate = 1.0;
            audioRef.current = audio;
            audio.onended = finish;
            audio.onerror = finish;
            const playPromise = audio.play();
            if (playPromise) {
              playPromise.catch(() => {
                finish();
              });
            }
          } catch {
            finish();
          }
        });
        return;
      }

      // Server TTS failed (e.g. offline): only invoke OS SpeechSynthesis if a matching OS voice actually exists
      const matchingVoices = getVoicesForLang(lang);
      if (
        typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        matchingVoices.length > 0
      ) {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
          await new Promise((r) => setTimeout(r, 70));
        }
        if (playbackRunIdRef.current !== runId) return;

        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            resolve();
          };
          try {
            const utt = new SpeechSynthesisUtterance(clean);
            utt.lang = lang === 'si' ? 'si-LK' : 'ko-KR';
            utt.rate = lang === 'si' ? 0.96 : 0.94;
            utt.pitch = 1.02;
            const preferred = pickFemaleVoice(lang);
            if (preferred) utt.voice = preferred;
            utt.onend = finish;
            utt.onerror = finish;
            window.speechSynthesis.speak(utt);
          } catch {
            finish();
          }
        });
        return;
      }

      // Offline & no OS voice for this language: never blitz across cards in 0ms; warn once & hold natural reading beat
      if (!offlineWarnedRef.current) {
        offlineWarnedRef.current = true;
        setNotification(
          'හඬ පැහැදිලි කිරීම වාදනය කිරීමට අන්තර්ජාල සම්බන්ධතාවය පරීක්ෂා කරන්න.'
        );
      }
      const readingBeatMs = Math.min(4800, Math.max(2000, clean.length * 48));
      await new Promise((r) => setTimeout(r, readingBeatMs));
    },
    [fetchVerifiedTtsUrl, setNotification]
  );

  const playKorean = useCallback(
    (koreanText: string, keyId: string) => {
      const clean = koreanText.trim();
      if (!clean) return;

      offlineWarnedRef.current = false;
      recordStudyActivity('beginner', 1, `audio_${keyId}`);
      stopAudio();
      const runId = playbackRunIdRef.current;
      setPlayingKey(keyId);
      setActiveSegmentIdx(null);

      void (async () => {
        const chunks = splitIntoSpeechChunks(clean, 140);
        for (let i = 0; i < chunks.length; i++) {
          if (playbackRunIdRef.current !== runId) return;
          if (i + 1 < chunks.length) {
            void fetchVerifiedTtsUrl('ko', chunks[i + 1]);
          }
          await playSingleUtterance('ko', chunks[i], runId);
        }
        if (playbackRunIdRef.current === runId) {
          setPlayingKey((cur) => (cur === keyId ? null : cur));
          setActiveSegmentIdx(null);
        }
      })();
    },
    [fetchVerifiedTtsUrl, playSingleUtterance, recordStudyActivity, stopAudio]
  );

  const playTeacherSequence = useCallback(
    (segments: TeacherAudioSegment[], keyId: string) => {
      if (!Array.isArray(segments) || segments.length === 0) return;

      offlineWarnedRef.current = false;
      recordStudyActivity('beginner', 1, `teacher_${keyId}`);
      stopAudio();
      const runId = playbackRunIdRef.current;
      setPlayingKey(keyId);

      const preparedSegments = segments.map((seg) => ({
        lang: seg.lang,
        chunks: splitIntoSpeechChunks(seg.text, 140),
      }));

      void (async () => {
        for (let idx = 0; idx < preparedSegments.length; idx++) {
          if (playbackRunIdRef.current !== runId) return;
          const seg = preparedSegments[idx];
          setActiveSegmentIdx(idx);

          // Pre-fetch the next segment's first chunk so Sinhala <-> Korean transitions are seamless
          const nextSeg = preparedSegments[idx + 1];
          if (nextSeg && nextSeg.chunks.length > 0) {
            void fetchVerifiedTtsUrl(nextSeg.lang, nextSeg.chunks[0]);
          }

          for (let cIdx = 0; cIdx < seg.chunks.length; cIdx++) {
            if (playbackRunIdRef.current !== runId) return;
            if (cIdx + 1 < seg.chunks.length) {
              void fetchVerifiedTtsUrl(seg.lang, seg.chunks[cIdx + 1]);
            }
            await playSingleUtterance(seg.lang, seg.chunks[cIdx], runId);
          }

          if (playbackRunIdRef.current !== runId) return;
          await new Promise((r) => setTimeout(r, seg.lang === 'ko' ? 350 : 220));
        }

        if (playbackRunIdRef.current === runId) {
          setPlayingKey((cur) => (cur === keyId ? null : cur));
          setActiveSegmentIdx(null);
        }
      })();
    },
    [fetchVerifiedTtsUrl, playSingleUtterance, recordStudyActivity, stopAudio]
  );

  return { playingKey, activeSegmentIdx, playKorean, playTeacherSequence, stopAudio };
}
