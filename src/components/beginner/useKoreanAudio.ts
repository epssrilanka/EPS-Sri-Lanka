import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';

export interface TeacherAudioSegment {
  lang: 'si' | 'ko';
  text: string;
  labelSi?: string;
  koreanText?: string;
}

function splitIntoSpeechChunks(rawText: string, maxLen = 175): string[] {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentenceParts = clean.split(/(?<=[.!?।])\s+/);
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

function pickFemaleVoice(langPrefix: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  try {
    const voices = window.speechSynthesis.getVoices() || [];
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
    if (matching.length === 0) return null;
    const female = matching.find((v) =>
      /female|woman|girl|yuna|sora|heami|seoyeon|sun-hi|sujin|thilini|rashmi|google/i.test(v.name)
    );
    return female || matching[0];
  } catch {
    return null;
  }
}

export function useKoreanAudio() {
  const { recordStudyActivity } = useApp();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackRunIdRef = useRef(0);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [activeSegmentIdx, setActiveSegmentIdx] = useState<number | null>(null);

  const stopAudio = useCallback(() => {
    playbackRunIdRef.current += 1;
    if (audioRef.current) {
      try {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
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
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  const playSingleUtterance = useCallback(
    (lang: 'si' | 'ko', text: string, runId: number): Promise<void> => {
      const clean = text.trim();
      if (!clean || playbackRunIdRef.current !== runId) {
        return Promise.resolve();
      }

      return new Promise<void>((resolve) => {
        if (playbackRunIdRef.current !== runId) {
          resolve();
          return;
        }

        const fallbackSpeech = () => {
          if (playbackRunIdRef.current !== runId) {
            resolve();
            return;
          }
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            try {
              window.speechSynthesis.cancel();
              const utt = new SpeechSynthesisUtterance(clean);
              utt.lang = lang === 'si' ? 'si-LK' : 'ko-KR';
              utt.rate = lang === 'si' ? 1.0 : 0.98;
              utt.pitch = 1.02;
              const preferred = pickFemaleVoice(lang);
              if (preferred) utt.voice = preferred;
              utt.onend = () => resolve();
              utt.onerror = () => resolve();
              window.speechSynthesis.speak(utt);
              return;
            } catch {
              // ignore
            }
          }
          resolve();
        };

        try {
          const audio = new Audio(
            `/api/dictionary/tts?lang=${lang}&text=${encodeURIComponent(clean)}`
          );
          audio.playbackRate = 1.0;
          audioRef.current = audio;
          audio.onended = () => resolve();
          audio.onerror = () => fallbackSpeech();
          const p = audio.play();
          if (p) {
            p.catch(() => fallbackSpeech());
          }
        } catch {
          fallbackSpeech();
        }
      });
    },
    []
  );

  const playKorean = useCallback(
    (koreanText: string, keyId: string) => {
      const clean = koreanText.trim();
      if (!clean) return;

      recordStudyActivity('beginner', 1, `audio_${keyId}`);
      stopAudio();
      const runId = playbackRunIdRef.current;
      setPlayingKey(keyId);
      setActiveSegmentIdx(null);

      void (async () => {
        const chunks = splitIntoSpeechChunks(clean);
        for (const chunk of chunks) {
          if (playbackRunIdRef.current !== runId) return;
          await playSingleUtterance('ko', chunk, runId);
        }
        if (playbackRunIdRef.current === runId) {
          setPlayingKey((cur) => (cur === keyId ? null : cur));
          setActiveSegmentIdx(null);
        }
      })();
    },
    [playSingleUtterance, recordStudyActivity, stopAudio]
  );

  const playTeacherSequence = useCallback(
    (segments: TeacherAudioSegment[], keyId: string) => {
      if (!Array.isArray(segments) || segments.length === 0) return;
      recordStudyActivity('beginner', 1, `teacher_${keyId}`);
      stopAudio();
      const runId = playbackRunIdRef.current;
      setPlayingKey(keyId);

      void (async () => {
        for (let idx = 0; idx < segments.length; idx++) {
          if (playbackRunIdRef.current !== runId) return;
          const seg = segments[idx];
          setActiveSegmentIdx(idx);
          const chunks = splitIntoSpeechChunks(seg.text, 175);
          for (const chunk of chunks) {
            if (playbackRunIdRef.current !== runId) return;
            await playSingleUtterance(seg.lang, chunk, runId);
          }
          if (playbackRunIdRef.current !== runId) return;
          await new Promise((r) => setTimeout(r, seg.lang === 'ko' ? 280 : 160));
        }
        if (playbackRunIdRef.current === runId) {
          setPlayingKey((cur) => (cur === keyId ? null : cur));
          setActiveSegmentIdx(null);
        }
      })();
    },
    [playSingleUtterance, recordStudyActivity, stopAudio]
  );

  return { playingKey, activeSegmentIdx, playKorean, playTeacherSequence, stopAudio };
}
