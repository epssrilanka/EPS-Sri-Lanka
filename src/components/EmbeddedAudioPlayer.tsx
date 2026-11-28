import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getAudioEmbedInfo, shouldProbeZipAudio } from '../utils/imageUtils';
import {
  AlertCircle,
  Download,
  FileArchive,
  Headphones,
  Loader2,
  Music2,
  Play,
  RefreshCw,
  Search,
  SkipBack,
  SkipForward,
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

interface ZipProbeResult {
  isZip: boolean;
  archiveName?: string;
  totalTracks?: number;
  tracks?: ZipTrackItem[];
  errorCode?: string;
  message?: string;
}

interface EmbeddedAudioPlayerProps {
  audioUrl?: string;
  title?: string;
  duration?: string;
  compact?: boolean;
  hideTopDownloadButton?: boolean;
  externalSearchQuery?: string;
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
  onTracksLoaded,
}) => {
  const { canDownloadPaidContent, setNotification } = useApp();
  const { mode, src, cleanUrl, downloadUrl } = getAudioEmbedInfo(audioUrl);
  const shouldProbe = shouldProbeZipAudio(audioUrl);

  const handleRestrictedDownload = (targetUrl: string, fileName?: string) => {
    if (!canDownloadPaidContent) {
      setNotification('කරුණාකර ඩව්න්ලෝඩ් කිරීමට පැකේජයක් මිළදී ගන්න');
      return;
    }
    const a = document.createElement('a');
    a.href = targetUrl;
    a.target = '_blank';
    a.rel = 'noreferrer';
    if (fileName) a.download = fileName;
    a.click();
  };

  const [isProbingZip, setIsProbingZip] = useState(shouldProbe);
  const [zipResult, setZipResult] = useState<ZipProbeResult | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [autoPlayNext, setAutoPlayNext] = useState(false);
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPlaybackIntent, setHasPlaybackIntent] = useState(false);
  const [isTrackBuffering, setIsTrackBuffering] = useState(false);
  const [trackErrorMsg, setTrackErrorMsg] = useState<string | null>(null);
  const [trackRetryCount, setTrackRetryCount] = useState(0);
  const [retryCounter, setRetryCounter] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const autoPlayPendingRef = useRef(false);

  useEffect(() => {
    if (!shouldProbe || !cleanUrl) {
      setZipResult(null);
      setIsProbingZip(false);
      onTracksLoaded?.([]);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setIsProbingZip(true);
    setZipResult(null);
    setSelectedIndex(0);
    setAutoPlayNext(false);
    setHasPlaybackIntent(false);
    setIsTrackBuffering(false);
    autoPlayPendingRef.current = false;
    setTrackErrorMsg(null);
    setTrackRetryCount(0);

    const probeWithRetry = async () => {
      const maxAttempts = 3;
      let lastResult: ZipProbeResult | null = null;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (cancelled) return;
        const attemptController = new AbortController();
        const abortFromParent = () => attemptController.abort();
        controller.signal.addEventListener('abort', abortFromParent, { once: true });
        const attemptTimeout = window.setTimeout(() => attemptController.abort(), 16000);

        try {
          const refreshParam = retryCounter > 0 ? '&refresh=1' : '';
          const res = await fetch(
            `/api/zip-tracks?url=${encodeURIComponent(cleanUrl)}${refreshParam}`,
            {
              signal: attemptController.signal,
            }
          );
          if (!res.ok) {
            throw new Error(`HTTP_${res.status}`);
          }
          const data: ZipProbeResult = await res.json();
          lastResult = data;

          if (data.isZip) {
            if (!cancelled) {
              setZipResult(data);
              setIsProbingZip(false);
              onTracksLoaded?.(data.tracks || []);
            }
            return;
          }

          // Retry transient server/Drive archive fetch errors automatically
          if (data.errorCode === 'ARCHIVE_FETCH_RETRY' || data.errorCode === 'FETCH_FAILED') {
            if (attempt < maxAttempts) {
              await new Promise((r) => setTimeout(r, 900 * attempt));
              continue;
            }
          }

          if (!cancelled) {
            setZipResult(data);
            setIsProbingZip(false);
            onTracksLoaded?.([]);
          }
          return;
        } catch (err) {
          if (cancelled || controller.signal.aborted) return;
          if (err instanceof Error && err.name === 'AbortError' && attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 600 * attempt));
            continue;
          }
          if (attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 900 * attempt));
            continue;
          }
          if (!cancelled) {
            setZipResult(
              lastResult || {
                isZip: false,
                errorCode: 'FETCH_FAILED',
                message:
                  'ශබ්ද ක්ලිප් (Audio Clips) පූරණය කිරීමේදී තාවකාලික දෝෂයක් ඇතිවිය. කරුණාකර "නැවත උත්සාහ" ඔබන්න.',
              }
            );
            setIsProbingZip(false);
            onTracksLoaded?.([]);
          }
          return;
        } finally {
          window.clearTimeout(attemptTimeout);
          controller.signal.removeEventListener('abort', abortFromParent);
        }
      }
    };

    probeWithRetry();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [shouldProbe, cleanUrl, retryCounter]);

  const tracks = useMemo(() => zipResult?.tracks || [], [zipResult]);

  // Combine per-card Listening search bar and top Books search bar seamlessly
  const effectiveQuery = (localSearchQuery || externalSearchQuery).trim();

  const filteredTracks = useMemo(
    () => matchAudioTracks(tracks, effectiveQuery),
    [tracks, effectiveQuery]
  );

  // When searching, immediately load the best matching audio clip right into the inline player!
  useEffect(() => {
    if (effectiveQuery && filteredTracks.length > 0) {
      const topMatchIdx = filteredTracks[0].index - 1;
      if (topMatchIdx >= 0 && topMatchIdx < tracks.length && topMatchIdx !== selectedIndex) {
        setSelectedIndex(topMatchIdx);
        setTrackErrorMsg(null);
        setTrackRetryCount(0);
      }
    }
  }, [effectiveQuery, filteredTracks, tracks.length, selectedIndex]);

  const activeTrack = tracks[selectedIndex] || null;
  const activeStreamSrc = useMemo(() => {
    if (!activeTrack) return '';
    if (trackRetryCount === 0) return activeTrack.streamUrl;
    const refreshSuffix = trackRetryCount >= 2 ? '&refresh=1' : '';
    return `${activeTrack.streamUrl}${refreshSuffix}&retry=${trackRetryCount}`;
  }, [activeTrack, trackRetryCount]);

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
    setHasPlaybackIntent(true);
    if (globalIndex === selectedIndex && audioRef.current) {
      if (trackErrorMsg) {
        setTrackErrorMsg(null);
        setIsTrackBuffering(true);
        setTrackRetryCount((c) => c + 1);
        autoPlayPendingRef.current = true;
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
      <div className="flex items-center justify-between gap-2">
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
            title="Listening ගොනුව Download කරන්න"
          >
            <Download className="w-3 h-3" />
            <span>{zipResult?.isZip ? 'ZIP Download' : 'Audio'}</span>
          </button>
        )}
      </div>

      {/* State 1: Loading ZIP Tracklist */}
      {isProbingZip && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-white border border-indigo-100 text-xs text-indigo-800 font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
          <span>Google Drive / ZIP ගොනුවෙන් ශබ්ද ක්ලිප් (Audio Clips) පරීක්ෂා කරමින් පවතී...</span>
        </div>
      )}

      {/* State 2: Extracted ZIP Audio Tracks List & Instant Search Bar */}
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
                  className="w-full pl-8 pr-8 py-2 rounded-lg border border-indigo-200 bg-white text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {localSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setLocalSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Active Track / Search Result Audio Player RIGHT UNDER the Search Bar */}
              {activeTrack && (
                <div
                  className={`p-2.5 rounded-xl bg-white shadow-xs space-y-2 border ${
                    effectiveQuery && filteredTracks.length > 0
                      ? 'border-emerald-400 ring-1 ring-emerald-400/50'
                      : 'border-indigo-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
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
                    key={activeStreamSrc}
                    controls
                    controlsList={!canDownloadPaidContent ? 'nodownload' : undefined}
                    onContextMenu={!canDownloadPaidContent ? (e) => e.preventDefault() : undefined}
                    preload={hasPlaybackIntent || autoPlayNext ? 'auto' : 'metadata'}
                    src={activeStreamSrc}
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

                  {hasPlaybackIntent && isTrackBuffering && !trackErrorMsg && (
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700 px-1">
                      <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                      <span>
                        {trackRetryCount > 0
                          ? `ශබ්ද ක්ලිප් එක නැවත පූරණය වේ (${trackRetryCount})...`
                          : 'ශබ්ද ක්ලිප් එක පූරණය වෙමින් පවතී...'}
                      </span>
                    </div>
                  )}

                  {trackErrorMsg && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-900">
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
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-700 hover:bg-indigo-100/70 transition-colors shrink-0 cursor-pointer"
                          title={`${track.name} බාගත කරන්න`}
                        >
                          <Download className="w-3.5 h-3.5" />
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

      {/* State 3: Error when probing Drive ZIP (e.g. private file or transient error with Retry) */}
      {!isProbingZip && !zipResult?.isZip && zipResult?.errorCode && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{zipResult.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setRetryCounter((c) => c + 1)}
              className="px-2 py-1 rounded bg-white border border-amber-300 hover:bg-amber-100 text-[11px] font-bold text-amber-900 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>නැවත උත්සාහ</span>
            </button>
          </div>
          {downloadUrl && (
            <div className="text-[11px] text-amber-800">
              Google Drive ගොනුව "Anyone with the link" ලෙස Share කර ඇත්දැයි බලන්න, නැතහොත් "Listening Download" බොත්තම භාවිතා කරන්න.
            </div>
          )}
        </div>
      )}

      {/* State 4: Fallback for normal single Audio / Audio Proxy / YouTube / SoundCloud */}
      {(!shouldProbe || zipResult !== null) && !isProbingZip && !zipResult?.isZip && !zipResult?.errorCode && (
        <>
          {mode === 'native_audio' || (shouldProbe && cleanUrl) ? (
            <audio
              controls
              controlsList={!canDownloadPaidContent ? 'nodownload' : undefined}
              onContextMenu={!canDownloadPaidContent ? (e) => e.preventDefault() : undefined}
              preload="metadata"
              src={
                mode === 'native_audio'
                  ? src
                  : `/api/audio-proxy?url=${encodeURIComponent(cleanUrl || src)}`
              }
              className="w-full h-10 rounded-lg"
            />
          ) : (
            <div
              className={`w-full overflow-hidden rounded-lg border border-indigo-200 bg-white ${
                isYouTube ? 'h-48' : 'h-[76px]'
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
          )}
        </>
      )}
    </div>
  );
};
