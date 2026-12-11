import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getAudioEmbedInfo, shouldProbeZipAudio } from '../utils/imageUtils';
import {
  AlertCircle,
  Download,
  FileArchive,
  Headphones,
  Lock,
  Music2,
  Play,
  RefreshCw,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';

export interface ZipTrackItem {
  index: number;
  name: string;
  folder: string;
  path: string;
  ext: string;
  size: number;
  streamUrl: string;
}

export interface ZipProbeResult {
  isZip: boolean;
  sourceType?: 'zip' | 'drive_folder';
  archiveName?: string;
  totalTracks?: number;
  tracks?: ZipTrackItem[];
  errorCode?: string;
  message?: string;
}

const clientAudioProbeCache = new Map<string, ZipProbeResult>();
const clientAudioProbeInflight = new Map<string, Promise<ZipProbeResult>>();

export async function probeAudioTracksCached(
  cleanUrl: string,
  forceRefresh = false
): Promise<ZipProbeResult> {
  if (!cleanUrl) {
    return { isZip: false, tracks: [], errorCode: 'INVALID_URL' };
  }
  if (!forceRefresh) {
    const cached = clientAudioProbeCache.get(cleanUrl);
    if (cached && !cached.errorCode) return cached;
    const inflight = clientAudioProbeInflight.get(cleanUrl);
    if (inflight) return inflight;
  } else {
    clientAudioProbeCache.delete(cleanUrl);
  }

  const job = (async (): Promise<ZipProbeResult> => {
    const maxAttempts = 3;
    let lastResult: ZipProbeResult | null = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 16000);
      try {
        const refreshParam = forceRefresh ? '&refresh=1' : '';
        const res = await fetch(
          `/api/zip-tracks?url=${encodeURIComponent(cleanUrl)}${refreshParam}`,
          { signal: controller.signal }
        );
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) {
          throw new Error(`HTTP_${res.status}`);
        }
        const data: ZipProbeResult = await res.json();
        lastResult = data;

        if (data.isZip) {
          clientAudioProbeCache.set(cleanUrl, data);
          return data;
        }

        if (data.errorCode === 'ARCHIVE_FETCH_RETRY' || data.errorCode === 'FETCH_FAILED') {
          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 700 * attempt));
            continue;
          }
        }

        if (!data.errorCode) {
          clientAudioProbeCache.set(cleanUrl, data);
        }
        return data;
      } catch {
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 700 * attempt));
          continue;
        }
        return (
          lastResult || {
            isZip: false,
            errorCode: 'FETCH_FAILED',
            message:
              'ශබ්ද ක්ලිප් (Audio Clips) පූරණය කිරීමේදී තාවකාලික දෝෂයක් ඇතිවිය. කරුණාකර "නැවත උත්සාහ" ඔබන්න.',
          }
        );
      } finally {
        window.clearTimeout(timeout);
      }
    }

    return (
      lastResult || {
        isZip: false,
        errorCode: 'FETCH_FAILED',
        message: 'ශබ්ද ක්ලිප් පූරණය කිරීමට නොහැකි විය.',
      }
    );
  })();

  clientAudioProbeInflight.set(cleanUrl, job);
  try {
    return await job;
  } finally {
    clientAudioProbeInflight.delete(cleanUrl);
  }
}

interface EmbeddedAudioPlayerProps {
  audioUrl?: string;
  title?: string;
  duration?: string;
  compact?: boolean;
  hideTopDownloadButton?: boolean;
  externalSearchQuery?: string;
  externalSearchBlocked?: boolean;
  onTracksLoaded?: (tracks: ZipTrackItem[]) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extractFilenameTrackNumber(name: string): number | null {
  const m = name.match(/(?:track|tr|lesson|clip|no|#)?\s*0*(\d+)/i);
  if (!m || !m[1]) return null;
  const parsed = parseInt(m[1], 10);
  return Number.isNaN(parsed) ? null : parsed;
}

export function scoreAudioTrackMatch(track: ZipTrackItem, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;

  const numMatch = q.match(/\d+/);
  const searchNum = numMatch ? parseInt(numMatch[0], 10) : null;
  const isPureNumericTrackQuery =
    searchNum !== null && /^(?:track|tr|lesson|clip|no|#)?\s*0*\d+\s*$/i.test(q);

  const fileNum = extractFilenameTrackNumber(track.name);
  const lowerName = track.name.toLowerCase();
  const lowerFolder = track.folder.toLowerCase();

  if (isPureNumericTrackQuery && searchNum !== null) {
    if (fileNum !== null) {
      if (fileNum === searchNum) return 0;
      const allNums = Array.from(lowerName.matchAll(/\d+/g)).map((m) => parseInt(m[0], 10));
      if (allNums.includes(searchNum)) return 1;
      if (String(searchNum).length >= 2 && lowerName.includes(String(searchNum))) return 3;
      return Infinity;
    }
    return track.index === searchNum ? 2 : Infinity;
  }

  if (lowerName.includes(q)) {
    if (searchNum !== null && fileNum === searchNum) return 0;
    return 1;
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    const combined = `${lowerName} ${lowerFolder}`;
    if (tokens.every((tok) => combined.includes(tok))) {
      return searchNum !== null && fileNum === searchNum ? 1 : 2;
    }
  }

  if (lowerFolder.includes(q)) return 4;
  return Infinity;
}

export function matchAudioTracks(tracks: ZipTrackItem[], query: string): ZipTrackItem[] {
  const trimmed = query.trim();
  if (!trimmed) return tracks;

  const scored: { track: ZipTrackItem; score: number }[] = [];
  for (const t of tracks) {
    const score = scoreAudioTrackMatch(t, trimmed);
    if (score < Infinity) {
      scored.push({ track: t, score });
    }
  }

  scored.sort((a, b) => a.score - b.score || a.track.index - b.track.index);
  return scored.map((item) => item.track);
}

export const EmbeddedAudioPlayer: React.FC<EmbeddedAudioPlayerProps> = ({
  audioUrl,
  title,
  duration,
  compact = false,
  hideTopDownloadButton = false,
  externalSearchQuery = '',
  externalSearchBlocked = false,
  onTracksLoaded,
}) => {
  const {
    currentUser,
    canDownloadAudioPack,
    audioSearchQuota,
    recordAudioSearch,
    recordStudyActivity,
    studentStudyProgress,
    setNotification,
    setSelectedCheckoutPackage,
    setActiveModal,
  } = useApp();
  const { mode, src, cleanUrl, downloadUrl } = getAudioEmbedInfo(audioUrl);
  const shouldProbe = shouldProbeZipAudio(audioUrl);

  const handleRestrictedDownload = (targetUrl: string, fileName?: string) => {
    if (!canDownloadAudioPack) {
      setNotification('ශබ්ද පට (Audio Pack) බාගත කිරීම Premium පැකේජය සඳහා පමණි.');
      return;
    }
    const a = document.createElement('a');
    a.href = targetUrl;
    a.target = '_blank';
    a.rel = 'noreferrer';
    if (fileName) a.download = fileName;
    a.click();
  };

  const initialCached = shouldProbe && cleanUrl ? clientAudioProbeCache.get(cleanUrl) || null : null;
  const [isProbingZip, setIsProbingZip] = useState(shouldProbe && !initialCached);
  const [zipResult, setZipResult] = useState<ZipProbeResult | null>(initialCached);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [autoPlayNext, setAutoPlayNext] = useState(false);
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPlaybackIntent, setHasPlaybackIntent] = useState(false);
  const [isTrackBuffering, setIsTrackBuffering] = useState(false);
  const [trackErrorMsg, setTrackErrorMsg] = useState<string | null>(null);
  const [trackRetryCount, setTrackRetryCount] = useState(0);
  const [retryCounter, setRetryCounter] = useState(0);
  const [singleAudioStage, setSingleAudioStage] = useState<'proxy' | 'embed'>('proxy');
  const [showErrorFallbackEmbed, setShowErrorFallbackEmbed] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const autoPlayPendingRef = useRef(false);
  const lastAutoQueryRef = useRef<string>('');
  const onTracksLoadedRef = useRef(onTracksLoaded);
  onTracksLoadedRef.current = onTracksLoaded;

  useEffect(() => {
    if (!shouldProbe || !cleanUrl) {
      setZipResult(null);
      setIsProbingZip(false);
      onTracksLoadedRef.current?.([]);
      return;
    }

    let cancelled = false;
    const cachedHit = retryCounter === 0 ? clientAudioProbeCache.get(cleanUrl) : undefined;
    if (cachedHit) {
      setZipResult(cachedHit);
      setIsProbingZip(false);
      onTracksLoadedRef.current?.(cachedHit.tracks || []);
      return;
    }

    setIsProbingZip(true);
    setZipResult(null);
    setSelectedIndex(0);
    setAutoPlayNext(false);
    setHasPlaybackIntent(false);
    setIsTrackBuffering(false);
    autoPlayPendingRef.current = false;
    setTrackErrorMsg(null);
    setTrackRetryCount(0);
    setSingleAudioStage('proxy');
    setShowErrorFallbackEmbed(false);

    probeAudioTracksCached(cleanUrl, retryCounter > 0).then((data) => {
      if (cancelled) return;
      setZipResult(data);
      setIsProbingZip(false);
      onTracksLoadedRef.current?.(data.isZip ? data.tracks || [] : []);
    });

    return () => {
      cancelled = true;
    };
  }, [shouldProbe, cleanUrl, retryCounter]);

  const tracks = useMemo(() => zipResult?.tracks || [], [zipResult]);

  // Combine per-card Listening search bar and top Books search bar seamlessly
  const trimmedLocal = localSearchQuery.trim();
  const effectiveQuery = (trimmedLocal || externalSearchQuery).trim();
  const normalizedLocal = trimmedLocal.toLowerCase();
  const isLocalTrackedToday = Boolean(
    normalizedLocal && studentStudyProgress?.audioSearchesToday?.includes(normalizedLocal)
  );
  const isLocalSearchBlocked = Boolean(
    trimmedLocal &&
      currentUser?.role !== 'admin' &&
      !audioSearchQuota.unlimited &&
      audioSearchQuota.limitReached &&
      !isLocalTrackedToday
  );
  const isSearchBlocked = trimmedLocal ? isLocalSearchBlocked : externalSearchBlocked;

  // Record settled per-card local search cleanly against daily audio search quota & analytics (all tiers)
  useEffect(() => {
    if (!trimmedLocal || currentUser?.role === 'admin') return;
    const timer = window.setTimeout(() => {
      void recordAudioSearch(trimmedLocal);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [trimmedLocal, currentUser?.role, recordAudioSearch]);

  const filteredTracks = useMemo(() => {
    if (isSearchBlocked) return [];
    return matchAudioTracks(tracks, effectiveQuery);
  }, [tracks, effectiveQuery, isSearchBlocked]);

  // Auto-select top match ONLY when search query changes or active track is out of range (never snap back on manual click!)
  useEffect(() => {
    if (!effectiveQuery || isSearchBlocked) {
      lastAutoQueryRef.current = '';
      return;
    }
    if (filteredTracks.length === 0) return;

    const queryChanged = effectiveQuery !== lastAutoQueryRef.current;
    const isCurrentInFiltered = filteredTracks.some((t) => t.index - 1 === selectedIndex);
    if (queryChanged || !isCurrentInFiltered) {
      lastAutoQueryRef.current = effectiveQuery;
      const topMatchIdx = filteredTracks[0].index - 1;
      if (topMatchIdx >= 0 && topMatchIdx < tracks.length && topMatchIdx !== selectedIndex) {
        setSelectedIndex(topMatchIdx);
        setTrackErrorMsg(null);
        setTrackRetryCount(0);
      }
    }
  }, [effectiveQuery, filteredTracks, tracks.length, selectedIndex, isSearchBlocked]);

  const activeTrack = tracks[selectedIndex] || null;
  const activeStreamSrc = useMemo(() => {
    if (!activeTrack) return '';
    if (trackRetryCount === 0) return activeTrack.streamUrl;
    const refreshSuffix = trackRetryCount >= 2 ? '&refresh=1' : '';
    return `${activeTrack.streamUrl}${refreshSuffix}&retry=${trackRetryCount}`;
  }, [activeTrack, trackRetryCount]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.setAttribute('playsinline', 'true');
    el.setAttribute('webkit-playsinline', 'true');
    el.setAttribute('x-webkit-airplay', 'allow');
  }, [activeTrack]);

  useEffect(() => {
    if (autoPlayNext && activeTrack && audioRef.current) {
      autoPlayPendingRef.current = true;
      audioRef.current.play().catch(() => {
        // Will also retry inside onCanPlay once initial audio buffer arrives
      });
    }
  }, [activeTrack, activeStreamSrc, autoPlayNext]);

  // Watchdog: never allow audio buffering spinner to remain stuck forever
  useEffect(() => {
    if (!isTrackBuffering || !hasPlaybackIntent) return;
    const timer = window.setTimeout(() => {
      setIsTrackBuffering(false);
      if (audioRef.current && audioRef.current.readyState === 0) {
        if (trackRetryCount < 1) {
          autoPlayPendingRef.current = true;
          setTrackRetryCount((c) => c + 1);
        } else {
          setTrackErrorMsg('ශබ්ද ක්ලිප් එක පූරණය කිරීමේදී ප්‍රමාදයක් ඇතිවිය. "නැවත Play" ඔබන්න.');
        }
      }
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [isTrackBuffering, hasPlaybackIntent, trackRetryCount]);

  if (mode === 'none' || !src) return null;

  const isYouTube = /youtube\.com\/embed/i.test(src);

  const handleSelectTrack = (globalIndex: number) => {
    const targetTrack = tracks[globalIndex];
    if (!targetTrack) return;
    recordStudyActivity('books_audio_video', 1, `audio_track_${targetTrack.streamUrl}`);
    setHasPlaybackIntent(true);
    if (globalIndex === selectedIndex && audioRef.current) {
      if (trackErrorMsg) {
        setTrackErrorMsg(null);
        setIsTrackBuffering(true);
        setTrackRetryCount((c) => c + 1);
        autoPlayPendingRef.current = true;
        audioRef.current.load();
        audioRef.current.play().catch(() => {});
        return;
      }
      if (audioRef.current.paused) {
        if (audioRef.current.readyState < 2) {
          setIsTrackBuffering(true);
        }
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
        setIsTrackBuffering(false);
      }
      return;
    }

    setTrackErrorMsg(null);
    setTrackRetryCount(0);
    setIsTrackBuffering(true);
    setSelectedIndex(globalIndex);
    setAutoPlayNext(true);
    autoPlayPendingRef.current = true;

    // Trigger playback synchronously inside user tap gesture for iOS Safari & Android Chrome
    if (audioRef.current) {
      audioRef.current.src = targetTrack.streamUrl;
      audioRef.current.load();
      audioRef.current.play().catch(() => {});
    }
  };

  const handleAudioTrackError = () => {
    setIsTrackBuffering(false);
    setIsPlaying(false);
    if (trackRetryCount < 2) {
      const nextRetry = trackRetryCount + 1;
      autoPlayPendingRef.current = hasPlaybackIntent;
      window.setTimeout(() => {
        setTrackRetryCount(nextRetry);
      }, 500 * nextRetry);
      return;
    }
    setTrackErrorMsg('මෙම Audio ක්ලිප් එක පූරණය කිරීමේදී බාධාවක් ඇතිවිය.');
  };

  return (
    <div
      className={`rounded-xl border border-indigo-200 bg-indigo-50/50 ${
        compact ? 'p-3.5' : 'p-4'
      } space-y-3`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
            {zipResult?.isZip ? (
              <FileArchive className="w-4 h-4" />
            ) : (
              <Headphones className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-indigo-950 truncate">
              {title || 'අදාළ ශබ්ද පටය (Listening Audio)'}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-indigo-700">
              {duration && <span className="tabular-nums">කාලය: {duration}</span>}
              {zipResult?.isZip && tracks.length > 0 && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold tabular-nums">
                  <Music2 className="w-2.5 h-2.5" />
                  Audio Clips {tracks.length} ක් ඇත
                </span>
              )}
            </div>
          </div>
        </div>

        {!hideTopDownloadButton && downloadUrl && (
          <button
            type="button"
            onClick={() => handleRestrictedDownload(downloadUrl, title || 'listening-audio')}
            className="px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-100 text-[11px] font-bold text-indigo-800 flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
            title={
              canDownloadAudioPack
                ? 'Listening ගොනුව Download කරන්න'
                : 'Audio Download කිරීම Premium පැකේජයට පමණි'
            }
          >
            {canDownloadAudioPack ? (
              <Download className="w-3 h-3" />
            ) : (
              <Lock className="w-3 h-3 text-amber-600" />
            )}
            <span>{zipResult?.isZip ? 'ZIP Download' : 'Audio'}</span>
          </button>
        )}
      </div>

      {/* Extracted ZIP Audio Tracks List & Instant Search Bar */}
      {!isProbingZip && zipResult?.isZip && (
        <div className="space-y-2.5">
          {tracks.length === 0 ? (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>මෙම ZIP ගොනුව ඇතුළත Audio ගොනු (.mp3, .wav, .ogg, .m4a) හමු නොවීය.</span>
            </div>
          ) : (
            <>
              {/* Always-visible Instant Listening Track / Lesson Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={localSearchQuery}
                  onChange={(e) => setLocalSearchQuery(e.target.value)}
                  placeholder="අදාළ පාඩම හෝ Listening Track අංකය සොයන්න (උදා: 15, 015, Track 180)..."
                  className="w-full pl-8 pr-8 py-2 rounded-lg border border-indigo-200 bg-white text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {localSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setLocalSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Local search daily audio limit warning */}
              {isSearchBlocked && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-start gap-2">
                    <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="font-extrabold">
                        අද දින ශබ්ද පට සෙවුම් සීමාව ({audioSearchQuota.limit}) අවසන් වී ඇත
                      </div>
                      <p className="text-[11px] text-amber-800">
                        හෙට උදෑසන 8:00ට නැවත අලුත් වේ, නැතහොත් Unlimited Audio සෙවුම් සඳහා පැකේජය Upgrade කරන්න.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCheckoutPackage(currentUser?.packageTier === 'free' ? 'silver' : 'gold');
                      setActiveModal('checkout');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#092B63] hover:bg-[#164B9B] text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-amber-300" />
                    <span>පැකේජය Upgrade කරන්න</span>
                  </button>
                </div>
              )}

              {/* Active Track / Search Result Audio Player RIGHT UNDER the Search Bar */}
              {!isSearchBlocked && activeTrack && (
                <div
                  className={`p-2.5 rounded-xl bg-white shadow-xs space-y-2 border ${
                    effectiveQuery && filteredTracks.length > 0
                      ? 'border-emerald-400 ring-1 ring-emerald-400/50'
                      : 'border-indigo-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded text-white text-[10px] font-black tabular-nums shrink-0 ${
                          effectiveQuery && filteredTracks.length > 0
                            ? 'bg-emerald-600'
                            : 'bg-indigo-600'
                        }`}
                      >
                        {effectiveQuery && filteredTracks.length > 0
                          ? `Match #${activeTrack.index}`
                          : `#${activeTrack.index}`}
                      </span>
                      <span className="text-xs font-extrabold text-slate-900 truncate">
                        {activeTrack.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={selectedIndex <= 0}
                        onClick={() => handleSelectTrack(Math.max(0, selectedIndex - 1))}
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer disabled:cursor-not-allowed"
                        title="පෙර Track එක"
                      >
                        <SkipBack className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={selectedIndex >= tracks.length - 1}
                        onClick={() =>
                          handleSelectTrack(Math.min(tracks.length - 1, selectedIndex + 1))
                        }
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer disabled:cursor-not-allowed"
                        title="ඊළඟ Track එක"
                      >
                        <SkipForward className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <audio
                    ref={audioRef}
                    playsInline
                    controls
                    controlsList={!canDownloadAudioPack ? 'nodownload' : undefined}
                    onContextMenu={!canDownloadAudioPack ? (e) => e.preventDefault() : undefined}
                    preload={hasPlaybackIntent || autoPlayNext ? 'auto' : 'metadata'}
                    src={activeStreamSrc || undefined}
                    onLoadStart={() => {
                      if (hasPlaybackIntent || autoPlayPendingRef.current) {
                        setIsTrackBuffering(true);
                      }
                      setTrackErrorMsg(null);
                    }}
                    onWaiting={() => {
                      if (hasPlaybackIntent || isPlaying) {
                        setIsTrackBuffering(true);
                      }
                    }}
                    onLoadedMetadata={() => setIsTrackBuffering(false)}
                    onLoadedData={() => setIsTrackBuffering(false)}
                    onCanPlay={() => {
                      setIsTrackBuffering(false);
                      setTrackErrorMsg(null);
                      if (autoPlayPendingRef.current && audioRef.current) {
                        autoPlayPendingRef.current = false;
                        audioRef.current.play().catch(() => {});
                      }
                    }}
                    onCanPlayThrough={() => setIsTrackBuffering(false)}
                    onPlaying={() => {
                      setIsTrackBuffering(false);
                      setIsPlaying(true);
                    }}
                    onPlay={() => {
                      setHasPlaybackIntent(true);
                      if (audioRef.current && audioRef.current.readyState < 2) {
                        setIsTrackBuffering(true);
                      } else {
                        setIsTrackBuffering(false);
                      }
                      setIsPlaying(true);
                    }}
                    onPause={() => {
                      setIsPlaying(false);
                      setIsTrackBuffering(false);
                    }}
                    onEnded={() => {
                      setIsPlaying(false);
                      setIsTrackBuffering(false);
                    }}
                    onSuspend={() => setIsTrackBuffering(false)}
                    onAbort={() => setIsTrackBuffering(false)}
                    onEmptied={() => setIsTrackBuffering(false)}
                    onError={handleAudioTrackError}
                    className="w-full h-9 rounded-lg"
                  />

                  {trackErrorMsg && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900">
                      <span className="truncate">{trackErrorMsg}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setTrackErrorMsg(null);
                          setHasPlaybackIntent(true);
                          setIsTrackBuffering(true);
                          autoPlayPendingRef.current = true;
                          setTrackRetryCount((c) => c + 1);
                        }}
                        className="px-2 py-0.5 rounded bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>නැවත Play</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Filtered Track List */}
              <div className="max-h-56 overflow-y-auto rounded-xl border border-indigo-200 bg-white divide-y divide-slate-100">
                {filteredTracks.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    "{effectiveQuery}" සඳහා ගැළපෙන Audio ගොනු මෙම පොතේ හමු නොවීය.
                  </div>
                ) : (
                  filteredTracks.map((track) => {
                    const globalIdx = track.index - 1;
                    const isSelected = globalIdx === selectedIndex;
                    const sizeLabel = formatBytes(track.size);

                    return (
                      <div
                        key={track.path}
                        className={`flex items-center justify-between gap-2 px-3 py-2 transition-colors ${
                          isSelected ? 'bg-indigo-50/90' : 'hover:bg-slate-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectTrack(globalIdx)}
                          className="flex-1 flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                        >
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-[11px] font-black tabular-nums transition-colors ${
                              isSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-indigo-100 hover:text-indigo-700'
                            }`}
                          >
                            {isSelected && isPlaying ? (
                              <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                            ) : isSelected ? (
                              <Play className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              String(track.index).padStart(2, '0')
                            )}
                          </span>

                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-xs font-bold truncate ${
                                isSelected ? 'text-indigo-950' : 'text-slate-800'
                              }`}
                            >
                              {track.name}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-slate-500 truncate">
                              {track.folder && <span className="truncate">{track.folder}</span>}
                              {track.folder && sizeLabel && <span>·</span>}
                              {sizeLabel && <span className="tabular-nums">{sizeLabel}</span>}
                              <span className="uppercase font-bold text-indigo-600">
                                {track.ext}
                              </span>
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRestrictedDownload(`${track.streamUrl}&download=1`, track.name);
                          }}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-indigo-700 hover:bg-indigo-100/70 transition-colors shrink-0 cursor-pointer"
                          title={
                            canDownloadAudioPack
                              ? `${track.name} බාගත කරන්න`
                              : 'Audio Download කිරීම Premium පැකේජයට පමණි'
                          }
                        >
                          {canDownloadAudioPack ? (
                            <Download className="w-3.5 h-3.5" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-amber-600" />
                          )}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* State 3: Error when probing Drive ZIP/Folder (with Retry + Cloud Player fallback) */}
      {!isProbingZip && !zipResult?.isZip && zipResult?.errorCode && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2.5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{zipResult.message}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {mode === 'iframe_embed' && src && (
                <button
                  type="button"
                  onClick={() => setShowErrorFallbackEmbed((v) => !v)}
                  className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-[11px] font-bold text-white cursor-pointer"
                >
                  {showErrorFallbackEmbed ? 'Hide Cloud Player' : 'Cloud Player වෙතින් අහන්න'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setRetryCounter((c) => c + 1)}
                className="px-2 py-1 rounded bg-white border border-amber-300 hover:bg-amber-100 text-[11px] font-bold text-amber-900 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>නැවත උත්සාහ</span>
              </button>
            </div>
          </div>

          {showErrorFallbackEmbed && mode === 'iframe_embed' && src ? (
            <div className="w-full h-36 overflow-hidden rounded-lg border border-indigo-200 bg-white">
              <iframe
                src={src}
                title={title || 'Cloud Audio Player'}
                allow="autoplay; encrypted-media"
                className="w-full h-full border-0"
                referrerPolicy="no-referrer"
              />
            </div>
          ) : downloadUrl ? (
            <div className="text-[11px] text-amber-800">
              Google Drive ගොනුව "Anyone with the link" ලෙස Share කර ඇත්දැයි බලන්න, නැතහොත් Cloud Player හෝ Download භාවිතා කරන්න.
            </div>
          ) : null}
        </div>
      )}

      {/* State 4: Fallback for normal single Audio / Audio Proxy / YouTube / SoundCloud */}
      {(!shouldProbe || zipResult !== null) && !isProbingZip && !zipResult?.isZip && !zipResult?.errorCode && (
        <div className="space-y-2">
          {(mode === 'native_audio' || (shouldProbe && cleanUrl)) && singleAudioStage === 'proxy' ? (
            <audio
              playsInline
              controls
              controlsList={!canDownloadAudioPack ? 'nodownload' : undefined}
              onContextMenu={!canDownloadAudioPack ? (e) => e.preventDefault() : undefined}
              preload="metadata"
              src={
                mode === 'native_audio'
                  ? src || undefined
                  : `/api/audio-proxy?url=${encodeURIComponent(cleanUrl || src)}`
              }
              onError={() => {
                if (mode === 'iframe_embed' && src) {
                  setSingleAudioStage('embed');
                }
              }}
              className="w-full h-10 rounded-lg"
            />
          ) : src ? (
            <div
              className={`w-full overflow-hidden rounded-lg border border-indigo-200 bg-white ${
                isYouTube ? 'h-48' : 'h-[84px]'
              }`}
            >
              <iframe
                src={src}
                title={title || 'Embedded Audio Player'}
                allow="autoplay; encrypted-media"
                allowFullScreen={isYouTube}
                className="w-full h-full border-0"
                referrerPolicy="no-referrer"
              />
            </div>
          ) : null}

          {mode === 'iframe_embed' && shouldProbe && cleanUrl && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSingleAudioStage((s) => (s === 'proxy' ? 'embed' : 'proxy'))}
                className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 underline cursor-pointer"
              >
                {singleAudioStage === 'proxy'
                  ? 'ශබ්දය ඇසීමට අපහසු නම් Drive Cloud Player වෙත මාරු වන්න'
                  : 'Smart Audio Player වෙත ආපසු යන්න'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
