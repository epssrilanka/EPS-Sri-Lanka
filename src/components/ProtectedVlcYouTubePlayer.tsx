import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  ShoppingBag,
  SkipForward,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { extractYouTubeVideoId } from '../utils/lecturerUtils';

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        config: Record<string, unknown>
      ) => YTPlayerInstance;
      PlayerState: {
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
    __epsYtApiCallbacks?: Array<() => void>;
    __epsYtApiLoading?: boolean;
  }
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  setPlaybackQuality: (quality: string) => void;
  getPlaybackQuality?: () => string;
  getAvailableQualityLevels?: () => string[];
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (opts: {
    videoId: string;
    startSeconds?: number;
    suggestedQuality?: string;
  }) => void;
  cueVideoById: (opts: {
    videoId: string;
    startSeconds?: number;
    suggestedQuality?: string;
  }) => void;
  unloadModule?: (moduleName: string) => void;
  destroy: () => void;
}

type QualityOption = {
  value: 'hd720' | 'hd1080' | 'large' | 'medium' | 'small' | 'default';
  label: string;
  shortLabel: string;
};

const QUALITY_OPTIONS: QualityOption[] = [
  { value: 'hd720', label: '720p HD (Default)', shortLabel: '720p' },
  { value: 'hd1080', label: '1080p Full HD', shortLabel: '1080p' },
  { value: 'large', label: '480p SD', shortLabel: '480p' },
  { value: 'medium', label: '360p Medium', shortLabel: '360p' },
  { value: 'small', label: '240p Low Data', shortLabel: '240p' },
  { value: 'default', label: 'Auto Quality', shortLabel: 'Auto' },
];

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

function loadYouTubeIframeApi(onReady: () => void) {
  if (typeof window === 'undefined') return;
  if (window.YT && typeof window.YT.Player === 'function') {
    onReady();
    return;
  }
  if (!window.__epsYtApiCallbacks) {
    window.__epsYtApiCallbacks = [];
  }
  window.__epsYtApiCallbacks.push(onReady);

  if (window.__epsYtApiLoading) return;
  window.__epsYtApiLoading = true;

  const prevReady = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    try {
      if (typeof prevReady === 'function') prevReady();
    } catch {}
    const cbs = window.__epsYtApiCallbacks || [];
    window.__epsYtApiCallbacks = [];
    cbs.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  };

  const existing = document.querySelector('script[src*="youtube.com/iframe_api"]');
  if (!existing) {
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.head.appendChild(tag);
  }
}

function formatPlayerTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '00:00';
  const secs = Math.floor(totalSeconds);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface ProtectedVlcNextLessonInfo {
  id: string;
  lessonNumber: number;
  title: string;
  youtubeUrl: string;
  durationText?: string;
  price: number;
  canPlay: boolean;
}

interface ProtectedVlcYouTubePlayerProps {
  lessonId: string;
  courseId: string;
  lessonTitle: string;
  lessonNumber: number;
  youtubeUrl: string;
  courseThumbnailUrl?: string;
  initialPositionSeconds?: number;
  isWatched?: boolean;
  nextLesson?: ProtectedVlcNextLessonInfo | null;
  onSelectNextLesson?: (lessonId: string) => void;
  onUnlockNextLesson?: (lesson: ProtectedVlcNextLessonInfo) => void;
  onProgressUpdate?: (positionSeconds: number, durationSeconds: number) => void;
  onMarkWatched?: (durationSeconds: number) => void;
}

export const ProtectedVlcYouTubePlayer: React.FC<ProtectedVlcYouTubePlayerProps> = ({
  lessonId,
  lessonTitle,
  lessonNumber,
  youtubeUrl,
  courseThumbnailUrl,
  initialPositionSeconds = 0,
  isWatched = false,
  nextLesson = null,
  onSelectNextLesson,
  onUnlockNextLesson,
  onProgressUpdate,
  onMarkWatched,
}) => {
  const videoId = useMemo(() => extractYouTubeVideoId(youtubeUrl), [youtubeUrl]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountHostRef = useRef<HTMLDivElement | null>(null);
  const trackBarRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const lastSyncRef = useRef<number>(0);
  const markedWatchedForIdRef = useRef<string | null>(null);

  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [isEnded, setIsEnded] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [seekPreviewTime, setSeekPreviewTime] = useState(0);

  const [volume, setVolume] = useState(100);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [quality, setQuality] = useState<QualityOption['value']>('hd720');
  const [showSettingsMenu, setShowSettingsMenu] = useState<'none' | 'speed' | 'quality'>('none');

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTheaterFullscreen, setIsTheaterFullscreen] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  // Refs synced for callbacks so YT player listeners always see latest state without re-mounting player
  const qualityRef = useRef(quality);
  qualityRef.current = quality;
  const playbackRateRef = useRef(playbackRate);
  playbackRateRef.current = playbackRate;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const onMarkWatchedRef = useRef(onMarkWatched);
  onMarkWatchedRef.current = onMarkWatched;
  const onProgressUpdateRef = useRef(onProgressUpdate);
  onProgressUpdateRef.current = onProgressUpdate;
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;
  const durationRef = useRef(duration);
  durationRef.current = duration;

  const isAnyFullscreen = isFullscreen || isTheaterFullscreen;
  const shouldRotateLandscape = isTheaterFullscreen && isPortraitMobile;

  // Enforce captions disabled whenever player is ready or state changes
  const disableCaptionsOnPlayer = useCallback((p: YTPlayerInstance | null) => {
    if (!p) return;
    try {
      p.unloadModule?.('captions');
      p.unloadModule?.('cc');
    } catch {}
  }, []);

  // Track mobile orientation for CSS landscape fallback on iOS Safari
  useEffect(() => {
    const updateOrientation = () => {
      if (typeof window === 'undefined') return;
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 1024;
      setIsPortraitMobile(portrait);
    };
    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, []);

  // Sync native fullscreen changes + orientation unlock
  useEffect(() => {
    const handleFsChange = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        msFullscreenElement?: Element | null;
      };
      const active = Boolean(
        doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement
      );
      setIsFullscreen(active);
      if (!active) {
        try {
          (screen.orientation as { unlock?: () => void } | undefined)?.unlock?.();
        } catch {}
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  // Auto-hide controls after 3 seconds in fullscreen mode
  const wakeControls = useCallback(
    (holdOpen = false) => {
      setControlsVisible(true);
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      if ((isFullscreen || isTheaterFullscreen) && isPlaying && !holdOpen && !isEnded) {
        hideTimerRef.current = window.setTimeout(() => {
          setShowSettingsMenu('none');
          setControlsVisible(false);
        }, 3000);
      }
    },
    [isEnded, isFullscreen, isPlaying, isTheaterFullscreen]
  );

  useEffect(() => {
    if (!(isFullscreen || isTheaterFullscreen) || !isPlaying || isEnded) {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      setControlsVisible(true);
      return;
    }
    wakeControls();
    return () => {
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [isEnded, isFullscreen, isPlaying, isTheaterFullscreen, wakeControls]);

  // Mount & destroy YouTube IFrame API player whenever lessonId or videoId changes
  useEffect(() => {
    if (!videoId || !mountHostRef.current) return;

    let cancelled = false;
    markedWatchedForIdRef.current = isWatched ? lessonId : null;
    setIsPlayerReady(false);
    setIsPlaying(false);
    setIsBuffering(true);
    setIsEnded(false);
    setCurrentTime(initialPositionSeconds > 3 ? initialPositionSeconds : 0);
    setDuration(0);

    loadYouTubeIframeApi(() => {
      if (cancelled || !mountHostRef.current || !window.YT) return;

      // Recreate inner placeholder node for clean YT Player destruction/re-mount
      mountHostRef.current.innerHTML = '';
      const playerTarget = document.createElement('div');
      playerTarget.className = 'w-full h-full';
      mountHostRef.current.appendChild(playerTarget);

      try {
        playerRef.current?.destroy?.();
      } catch {}
      playerRef.current = null;

      const player = new window.YT.Player(playerTarget, {
        host: 'https://www.youtube-nocookie.com',
        videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          cc_load_policy: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          enablejsapi: 1,
          start: initialPositionSeconds > 5 ? Math.floor(initialPositionSeconds) : 0,
          origin: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
        events: {
          onReady: (ev: { target: YTPlayerInstance }) => {
            if (cancelled) return;
            const p = ev.target;
            playerRef.current = p;
            disableCaptionsOnPlayer(p);
            try {
              p.setPlaybackQuality(qualityRef.current);
              p.setPlaybackRate(playbackRateRef.current);
              if (isMutedRef.current) p.mute();
              else p.setVolume(volumeRef.current);
              const d = Number(p.getDuration() || 0);
              if (d > 0) setDuration(d);
            } catch {}
            setIsPlayerReady(true);
            setIsBuffering(false);
          },
          onApiChange: (ev: { target: YTPlayerInstance }) => {
            disableCaptionsOnPlayer(ev.target);
          },
          onStateChange: (ev: { data: number; target: YTPlayerInstance }) => {
            if (cancelled || !window.YT) return;
            const st = ev.data;
            const p = ev.target;
            const PS = window.YT.PlayerState;
            disableCaptionsOnPlayer(p);

            if (st === PS.PLAYING) {
              setIsPlaying(true);
              setIsBuffering(false);
              setIsEnded(false);
              const d = Number(p.getDuration() || 0);
              if (d > 0) setDuration(d);
              try {
                if (p.getPlaybackRate() !== playbackRateRef.current) {
                  p.setPlaybackRate(playbackRateRef.current);
                }
              } catch {}
            } else if (st === PS.PAUSED) {
              setIsPlaying(false);
              setIsBuffering(false);
              try {
                const ct = Number(p.getCurrentTime() || 0);
                const d = Number(p.getDuration() || 0);
                onProgressUpdateRef.current?.(ct, d);
              } catch {}
            } else if (st === PS.BUFFERING) {
              setIsBuffering(true);
            } else if (st === PS.ENDED) {
              setIsPlaying(false);
              setIsBuffering(false);
              setIsEnded(true);
              const d = Number(p.getDuration() || durationRef.current || 0);
              if (d > 0) {
                setCurrentTime(d);
                setDuration(d);
              }
              if (markedWatchedForIdRef.current !== lessonId) {
                markedWatchedForIdRef.current = lessonId;
                onMarkWatchedRef.current?.(d);
              }
            }
          },
        },
      });
      playerRef.current = player;
    });

    return () => {
      cancelled = true;
      try {
        const p = playerRef.current;
        if (p) {
          const ct = Number(p.getCurrentTime?.() || currentTimeRef.current || 0);
          const d = Number(p.getDuration?.() || durationRef.current || 0);
          if (ct > 3 && d > 0) {
            onProgressUpdateRef.current?.(ct, d);
          }
          p.destroy?.();
        }
      } catch {}
      playerRef.current = null;
    };
  }, [disableCaptionsOnPlayer, lessonId, videoId]);

  // Smooth polling for Seek Track + 92% auto-watched trigger + 8-second DB sync
  useEffect(() => {
    const timer = window.setInterval(() => {
      const p = playerRef.current;
      if (!p || !isPlayerReady) return;
      try {
        const ct = Number(p.getCurrentTime?.() || 0);
        const d = Number(p.getDuration?.() || 0);
        if (d > 0 && d !== durationRef.current) {
          setDuration(d);
        }
        if (!isSeeking && isPlaying) {
          setCurrentTime(ct);
        }
        if (d > 10 && ct / d >= 0.92 && markedWatchedForIdRef.current !== lessonId) {
          markedWatchedForIdRef.current = lessonId;
          onMarkWatchedRef.current?.(d);
        }
        const now = Date.now();
        if (isPlaying && d > 0 && now - lastSyncRef.current >= 8000) {
          lastSyncRef.current = now;
          onProgressUpdateRef.current?.(ct, d);
        }
      } catch {}
    }, 400);

    return () => window.clearInterval(timer);
  }, [isPlayerReady, isPlaying, isSeeking, lessonId]);

  const togglePlayPause = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    wakeControls();
    setShowSettingsMenu('none');
    if (isEnded) {
      p.seekTo(0, true);
      p.playVideo();
      setIsEnded(false);
      return;
    }
    if (isPlaying) {
      p.pauseVideo();
    } else {
      p.playVideo();
    }
  }, [isEnded, isPlaying, wakeControls]);

  const handleStopReset = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    wakeControls();
    p.pauseVideo();
    p.seekTo(0, true);
    setCurrentTime(0);
    setIsPlaying(false);
    setIsEnded(false);
  }, [wakeControls]);

  const handleSeekRelative = useCallback(
    (deltaSeconds: number) => {
      const p = playerRef.current;
      if (!p) return;
      wakeControls();
      const d = Number(p.getDuration?.() || duration || 0);
      const cur = Number(p.getCurrentTime?.() || currentTime || 0);
      const target = Math.max(0, d > 0 ? Math.min(d - 0.2, cur + deltaSeconds) : cur + deltaSeconds);
      p.seekTo(target, true);
      setCurrentTime(target);
      setIsEnded(false);
    },
    [currentTime, duration, wakeControls]
  );

  const computeSeekTimeFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = trackBarRef.current;
      if (!el || duration <= 0) return currentTime;
      const rect = el.getBoundingClientRect();
      // Account for 90deg CSS landscape rotation on portrait iOS Safari theater mode
      const ratio = shouldRotateLandscape
        ? (clientY - rect.top) / Math.max(1, rect.height)
        : (clientX - rect.left) / Math.max(1, rect.width);
      return Math.max(0, Math.min(duration, ratio * duration));
    },
    [currentTime, duration, shouldRotateLandscape]
  );

  const handleTrackPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      wakeControls(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      setIsSeeking(true);
      const t = computeSeekTimeFromPointer(e.clientX, e.clientY);
      setSeekPreviewTime(t);
    },
    [computeSeekTimeFromPointer, wakeControls]
  );

  const handleTrackPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isSeeking) return;
      const t = computeSeekTimeFromPointer(e.clientX, e.clientY);
      setSeekPreviewTime(t);
    },
    [computeSeekTimeFromPointer, isSeeking]
  );

  const handleTrackPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isSeeking) return;
      const t = computeSeekTimeFromPointer(e.clientX, e.clientY);
      setIsSeeking(false);
      setCurrentTime(t);
      setIsEnded(false);
      playerRef.current?.seekTo(t, true);
      wakeControls();
    },
    [computeSeekTimeFromPointer, isSeeking, wakeControls]
  );

  const handleToggleMute = useCallback(() => {
    const p = playerRef.current;
    wakeControls();
    if (!p) return;
    if (isMuted) {
      p.unMute();
      const restoredVol = volume > 0 ? volume : 80;
      p.setVolume(restoredVol);
      setVolume(restoredVol);
      setIsMuted(false);
    } else {
      p.mute();
      setIsMuted(true);
    }
  }, [isMuted, volume, wakeControls]);

  const handleVolumeChange = useCallback(
    (val: number) => {
      const p = playerRef.current;
      wakeControls();
      const clamped = Math.max(0, Math.min(100, Math.round(val)));
      setVolume(clamped);
      if (p) {
        if (clamped === 0) {
          p.mute();
          setIsMuted(true);
        } else {
          p.unMute();
          p.setVolume(clamped);
          setIsMuted(false);
        }
      }
    },
    [wakeControls]
  );

  const handleChangeSpeed = useCallback(
    (rate: number) => {
      wakeControls();
      setPlaybackRate(rate);
      setShowSettingsMenu('none');
      try {
        playerRef.current?.setPlaybackRate(rate);
      } catch {}
    },
    [wakeControls]
  );

  const handleChangeQuality = useCallback(
    (q: QualityOption['value']) => {
      wakeControls();
      setQuality(q);
      setShowSettingsMenu('none');
      const p = playerRef.current;
      if (!p || !videoId) return;
      try {
        const cur = Number(p.getCurrentTime?.() || currentTimeRef.current || 0);
        const wasPlaying = isPlaying;
        p.setPlaybackQuality(q);
        if (wasPlaying) {
          p.loadVideoById({ videoId, startSeconds: cur, suggestedQuality: q });
        } else {
          p.cueVideoById({ videoId, startSeconds: cur, suggestedQuality: q });
        }
        window.setTimeout(() => {
          disableCaptionsOnPlayer(playerRef.current);
          try {
            playerRef.current?.setPlaybackRate(playbackRateRef.current);
            if (isMutedRef.current) playerRef.current?.mute();
            else playerRef.current?.setVolume(volumeRef.current);
          } catch {}
        }, 350);
      } catch {}
    },
    [disableCaptionsOnPlayer, isPlaying, videoId, wakeControls]
  );

  const handleToggleFullscreen = useCallback(async () => {
    wakeControls();
    setShowSettingsMenu('none');
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void>;
    };

    // Exit if currently in either native or theater fullscreen
    if (isFullscreen || isTheaterFullscreen) {
      setIsTheaterFullscreen(false);
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        try {
          if (doc.exitFullscreen) await doc.exitFullscreen();
          else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
        } catch {}
      }
      try {
        (screen.orientation as { unlock?: () => void } | undefined)?.unlock?.();
      } catch {}
      return;
    }

    // Try native fullscreen + landscape orientation lock (works on Android Chrome & desktop)
    const el = containerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    }) | null;

    if (el) {
      try {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
          try {
            await (
              screen.orientation as { lock?: (mode: string) => Promise<void> } | undefined
            )?.lock?.('landscape');
          } catch {}
          return;
        }
        if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
          try {
            await (
              screen.orientation as { lock?: (mode: string) => Promise<void> } | undefined
            )?.lock?.('landscape');
          } catch {}
          return;
        }
      } catch {
        // Fall through to Theater Fullscreen on iOS Safari / restricted browsers
      }
    }

    setIsTheaterFullscreen(true);
  }, [isFullscreen, isTheaterFullscreen, wakeControls]);

  if (!videoId) {
    return (
      <div className="bg-slate-900 text-white p-10 text-center rounded-xl border border-slate-800">
        <p className="text-sm font-semibold text-amber-300">
          මෙම පාඩම සඳහා වලංගු වීඩියෝ සබැඳියක් තවමත් ඇතුළත් කර නොමැත.
        </p>
      </div>
    );
  }

  const displayedTime = isSeeking ? seekPreviewTime : currentTime;
  const progressPercent =
    duration > 0 ? Math.max(0, Math.min(100, (displayedTime / duration) * 100)) : 0;
  const activeQualityLabel =
    QUALITY_OPTIONS.find((q) => q.value === quality)?.shortLabel || '720p';

  const wrapperClass = isTheaterFullscreen
    ? 'fixed inset-0 z-[9999] bg-black flex items-center justify-center select-none overflow-hidden'
    : isFullscreen
    ? 'relative w-full h-full bg-black select-none overflow-hidden'
    : 'relative w-full aspect-video bg-black rounded-xl overflow-hidden select-none border border-slate-800 shadow-xl';

  const rotatedStyle: React.CSSProperties | undefined = shouldRotateLandscape
    ? {
        position: 'fixed',
        top: '50%',
        left: '50%',
        width: '100dvh',
        height: '100dvw',
        transform: 'translate(-50%, -50%) rotate(90deg)',
        zIndex: 10000,
      }
    : undefined;

  return (
    <div
      ref={containerRef}
      style={rotatedStyle}
      className={wrapperClass}
      onContextMenu={(e) => {
        e.preventDefault();
        return false;
      }}
      onDragStart={(e) => e.preventDefault()}
      onMouseMove={() => wakeControls()}
      onTouchStart={() => wakeControls()}
    >
      {/* YouTube IFrame Mount Target (pointer-events: none so native YouTube UI/share/links can never be clicked) */}
      <div
        ref={mountHostRef}
        className="absolute inset-0 w-full h-full pointer-events-none select-none overflow-hidden"
      />

      {/* Opaque Scrim when Paused / Stopped / Buffering Initial / Ended — blocks YouTube pause cards & channel badges completely */}
      {(!isPlaying || isEnded) && (
        <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-[2px] pointer-events-none z-10 transition-opacity duration-200" />
      )}

      {/* Full Protective Interaction Shield — blocks right-click, copy, Share, Watch on YouTube */}
      {!isEnded && (
        <div
          className="absolute inset-0 z-20 cursor-pointer"
          onContextMenu={(e) => {
            e.preventDefault();
            return false;
          }}
          onClick={() => {
            if (isAnyFullscreen && !controlsVisible) {
              wakeControls();
            } else {
              togglePlayPause();
            }
          }}
        />
      )}

      {/* Top Protected Title Bar (Auto-hides after 3s in Fullscreen) */}
      <div
        className={`absolute top-0 left-0 right-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-gradient-to-b from-black/90 via-black/60 to-transparent pointer-events-none transition-opacity duration-300 ${
          isAnyFullscreen && !controlsVisible && !isEnded ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="min-w-0 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600/90 text-white text-[10px] font-bold whitespace-nowrap shrink-0">
            <ShieldCheck className="w-3 h-3" />
            EPS Protected Player
          </span>
          <p className="text-xs sm:text-sm font-bold text-white truncate">
            #{String(lessonNumber).padStart(2, '0')} {lessonTitle}
          </p>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          {isWatched && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-700/90 text-slate-200 border border-slate-500/60 text-[10px] font-bold whitespace-nowrap shrink-0">
              <CheckCircle2 className="w-3 h-3 text-slate-300" />
              Watched
            </span>
          )}
          {isAnyFullscreen && (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold whitespace-nowrap shrink-0"
              title="Exit Fullscreen"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          )}
        </div>
      </div>

      {/* Center Screen Play/Pause Button + Buffering Indicator */}
      {!isEnded && (
        <div
          className={`absolute inset-0 z-30 flex items-center justify-center pointer-events-none transition-opacity duration-200 ${
            !isPlaying || isBuffering || (controlsVisible && !isAnyFullscreen)
              ? 'opacity-100'
              : isAnyFullscreen && controlsVisible
              ? 'opacity-100'
              : 'opacity-0'
          }`}
        >
          {isBuffering && !isPlayerReady ? (
            <div className="flex flex-col items-center gap-2 px-4 py-3 rounded-xl bg-black/75 border border-white/15 text-white">
              <div className="w-8 h-8 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
              <span className="text-xs font-bold">Loading HD Player...</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlayPause();
              }}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              className={`pointer-events-auto w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center shadow-2xl border transition-transform active:scale-95 ${
                isPlaying
                  ? 'bg-black/45 hover:bg-black/70 border-white/30 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300/60 text-white'
              }`}
            >
              {isPlaying ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current ml-0.5" />
              )}
            </button>
          )}
        </div>
      )}

      {/* End-of-Video Overlay: Next Lesson Card OR Purchase Prompt if Locked */}
      {isEnded && (
        <div className="absolute inset-0 z-40 bg-slate-950/95 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 p-4 sm:p-5 text-white shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-emerald-300">
                  පාඩම නරඹා අවසන් (Marked as Watched)
                </span>
              </div>
              <button
                type="button"
                onClick={togglePlayPause}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Replay (නැවත නරඹන්න)
              </button>
            </div>

            {nextLesson ? (
              <div className="rounded-xl border border-slate-700 bg-slate-800/80 overflow-hidden">
                <div className="p-3 border-b border-slate-700/80 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    ඊළඟ පාඩම (Next Lesson)
                  </span>
                  {nextLesson.durationText && (
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {nextLesson.durationText}
                    </span>
                  )}
                </div>

                <div
                  onClick={() => {
                    if (nextLesson.canPlay) {
                      onSelectNextLesson?.(nextLesson.id);
                    } else {
                      onUnlockNextLesson?.(nextLesson);
                    }
                  }}
                  className="group cursor-pointer p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 hover:bg-slate-800 transition-colors"
                >
                  <div className="relative w-full sm:w-44 aspect-video rounded-lg overflow-hidden bg-slate-950 border border-slate-700 shrink-0">
                    {courseThumbnailUrl ? (
                      <img
                        src={courseThumbnailUrl}
                        alt={nextLesson.title}
                        className={`w-full h-full object-cover ${
                          nextLesson.canPlay ? 'group-hover:scale-105 transition-transform' : 'opacity-45'
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-500">
                        <Play className="w-7 h-7" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                      {nextLesson.canPlay ? (
                        <span className="w-11 h-11 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </span>
                      ) : (
                        <span className="w-11 h-11 rounded-full bg-amber-600/95 text-white flex items-center justify-center shadow-lg">
                          <Lock className="w-5 h-5" />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <p className="text-sm font-extrabold text-white line-clamp-2">
                      #{String(nextLesson.lessonNumber).padStart(2, '0')} {nextLesson.title}
                    </p>
                    {nextLesson.canPlay ? (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold whitespace-nowrap shrink-0">
                        <SkipForward className="w-3.5 h-3.5" />
                        Next Lesson නරඹන්න
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          කරුණාකර මෙම ලෙසන්ස් එක මිලදී ගන්න
                        </p>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold whitespace-nowrap shrink-0">
                          <ShoppingBag className="w-3.5 h-3.5" />
                          මිලදී ගෙන අන්ලොක් කරන්න
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-300 text-center py-2">
                මෙම පාඨමාලාවේ දැනට ඇති අවසන් වීඩියෝ පාඩම මෙයයි.
              </p>
            )}
          </div>
        </div>
      )}

      {/* VLC-Style Bottom Control Bar (3-second auto-hide in Fullscreen) */}
      {!isEnded && (
        <div
          className={`absolute bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-black/95 via-black/85 to-transparent px-3 sm:px-4 pt-6 pb-2.5 transition-opacity duration-300 ${
            isAnyFullscreen && !controlsVisible ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Interactive Play Track / Seek Bar */}
          <div className="mb-2">
            <div
              ref={trackBarRef}
              onPointerDown={handleTrackPointerDown}
              onPointerMove={handleTrackPointerMove}
              onPointerUp={handleTrackPointerUp}
              onPointerCancel={() => setIsSeeking(false)}
              className="group relative h-5 flex items-center cursor-pointer touch-none"
              role="slider"
              aria-label="Video Seek Track"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(displayedTime)}
            >
              <div className="w-full h-1.5 group-hover:h-2 transition-all bg-white/25 rounded-full overflow-hidden">
                <div
                  className="h-full bg-orange-500 rounded-full"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div
                className="absolute w-3.5 h-3.5 rounded-full bg-orange-500 border-2 border-white shadow -translate-x-1/2 pointer-events-none"
                style={{ left: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Control Buttons Row */}
          <div className="flex items-center justify-between gap-2 text-white">
            {/* Left Group: Play/Pause, Stop, -5s, +5s, Time, Volume */}
            <div className="flex items-center gap-1 sm:gap-2 min-w-0">
              <button
                type="button"
                onClick={togglePlayPause}
                className="p-1.5 rounded-lg hover:bg-white/15 text-white shrink-0"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause className="w-4 h-4 sm:w-5 sm:h-5" /> : <Play className="w-4 h-4 sm:w-5 sm:h-5" />}
              </button>

              <button
                type="button"
                onClick={handleStopReset}
                className="p-1.5 rounded-lg hover:bg-white/15 text-slate-200 shrink-0 hidden sm:inline-flex"
                title="Stop / Reset"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>

              <button
                type="button"
                onClick={() => handleSeekRelative(-5)}
                className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-lg hover:bg-white/15 text-xs font-bold whitespace-nowrap shrink-0"
                title="Rewind 5 seconds"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>5s</span>
              </button>

              <button
                type="button"
                onClick={() => handleSeekRelative(5)}
                className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-lg hover:bg-white/15 text-xs font-bold whitespace-nowrap shrink-0"
                title="Forward 5 seconds"
              >
                <span>5s</span>
                <RotateCw className="w-3.5 h-3.5" />
              </button>

              <div className="text-[11px] sm:text-xs font-bold text-slate-200 tabular-nums whitespace-nowrap shrink-0 ml-1">
                {formatPlayerTime(displayedTime)}{' '}
                <span className="text-slate-400">/ {formatPlayerTime(duration)}</span>
              </div>

              {/* Volume */}
              <div className="hidden md:flex items-center gap-1.5 ml-2 shrink-0">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="p-1.5 rounded-lg hover:bg-white/15 text-white shrink-0"
                  title={isMuted ? 'Unmute' : 'Mute'}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label="Volume"
                  className="w-16 accent-orange-500 cursor-pointer h-1"
                />
              </div>
            </div>

            {/* Right Group: Mobile Mute, Speed, Quality (NO Captions), Fullscreen */}
            <div className="relative flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleMute}
                className="md:hidden p-1.5 rounded-lg hover:bg-white/15 text-white shrink-0"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              {/* Speed Selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setShowSettingsMenu((prev) => (prev === 'speed' ? 'none' : 'speed'))
                  }
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0"
                  title="Playback Speed"
                >
                  {playbackRate}x
                </button>
                {showSettingsMenu === 'speed' && (
                  <div className="absolute bottom-9 right-0 w-28 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-1.5 z-50">
                    <p className="text-[10px] font-bold text-slate-400 px-2 py-1 uppercase">
                      Speed
                    </p>
                    {SPEED_OPTIONS.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => handleChangeSpeed(rate)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums flex items-center justify-between ${
                          playbackRate === rate
                            ? 'bg-orange-600 text-white'
                            : 'text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <span>{rate}x</span>
                        {rate === 1 && <span className="text-[10px] opacity-75">Normal</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Quality Selector (Default 720p) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setShowSettingsMenu((prev) => (prev === 'quality' ? 'none' : 'quality'))
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold whitespace-nowrap shrink-0"
                  title="Video Quality"
                >
                  <SlidersHorizontal className="w-3 h-3 text-orange-400" />
                  <span>{activeQualityLabel}</span>
                </button>
                {showSettingsMenu === 'quality' && (
                  <div className="absolute bottom-9 right-0 w-44 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-1.5 z-50">
                    <p className="text-[10px] font-bold text-slate-400 px-2 py-1 uppercase">
                      Video Quality
                    </p>
                    {QUALITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleChangeQuality(opt.value)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between ${
                          quality === opt.value
                            ? 'bg-orange-600 text-white'
                            : 'text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Fullscreen + Mobile Auto-Rotate */}
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
                title={isAnyFullscreen ? 'Exit Fullscreen' : 'Fullscreen (Landscape)'}
              >
                {isAnyFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
