import { useCallback, useEffect, useRef, useState } from 'react';

export function useKoreanAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingKey(null);
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  const playKorean = useCallback(
    (koreanText: string, keyId: string) => {
      const clean = koreanText.trim();
      if (!clean) return;

      stopAudio();
      setPlayingKey(keyId);

      const fallbackSpeech = () => {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try {
            window.speechSynthesis.cancel();
            const utt = new SpeechSynthesisUtterance(clean);
            utt.lang = 'ko-KR';
            utt.rate = 0.85;
            utt.onend = () => setPlayingKey((cur) => (cur === keyId ? null : cur));
            utt.onerror = () => setPlayingKey((cur) => (cur === keyId ? null : cur));
            window.speechSynthesis.speak(utt);
            return;
          } catch {
            // ignore
          }
        }
        setPlayingKey((cur) => (cur === keyId ? null : cur));
      };

      try {
        const audio = new Audio(`/api/dictionary/tts?text=${encodeURIComponent(clean)}`);
        audioRef.current = audio;
        audio.onended = () => setPlayingKey((cur) => (cur === keyId ? null : cur));
        audio.onerror = () => fallbackSpeech();
        const p = audio.play();
        if (p) {
          p.catch(() => fallbackSpeech());
        }
      } catch {
        fallbackSpeech();
      }
    },
    [stopAudio]
  );

  return { playingKey, playKorean, stopAudio };
}
