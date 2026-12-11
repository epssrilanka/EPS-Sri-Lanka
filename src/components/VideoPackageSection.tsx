import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { PackageTier, VIDEO_COURSE_PRICES, VideoPackage } from '../types';
import { extractCleanMediaUrl } from '../utils/imageUtils';
import { LecturerVideoCoursesSection } from './LecturerVideoCoursesSection';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Film,
  FolderOpen,
  Gauge,
  LayoutGrid,
  List,
  ListVideo,
  Lock,
  Maximize2,
  Minimize2,
  MonitorPlay,
  Pause,
  PictureInPicture2,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sparkles,
  Video,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';

interface VideoPackItem {
  index: number;
  name: string;
  folder: string;
  ext: string;
  size: number;
  streamUrl: string;
  previewUrl?: string;
  downloadUrl?: string;
  thumbnailUrl?: string;
}

interface VideoPackProbeResponse {
  sourceType: 'drive_folder' | 'zip' | 'single_video' | 'youtube';
  archiveName?: string;
  totalVideos: number;
  videos: VideoPackItem[];
  errorCode?: string;
  message?: string;
}

interface SingleVideoPackageViewerProps {
  pkg: VideoPackage;
  compact?: boolean;
  onBack?: () => void;
}

type StreamStage = 'proxy' | 'embed' | 'transcode' | 'failed';

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];

function formatVideoDisplayTitle(name: string): string {
  let clean = name.replace(/\.(mp4|webm|mov|m4v|mkv|avi|3gp|flv)$/i, '').trim();
  if (!clean) return name;
  // Clean common concatenated suffixes such as "...SRI LANKAEPS-TOPIK පසුගිය විභාග ප්‍රශ්න පත්‍රEPS"
  clean = clean.replace(/([A-Za-z])(EPS-TOPIK)/g, '$1 · $2');
  clean = clean.replace(/([^\sA-Za-z0-9])EPS$/i, '$1').trim();
  return clean;
}

function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${mins}:${pad(secs)}`;
}

function buildClientSideFallbackVideoPack(rawUrl: string, title?: string): VideoPackProbeResponse | null {
  const url = rawUrl.trim();
  if (!url) return null;

  const driveFolderMatch =
    url.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([a-zA-Z0-9_-]+)/i) ||
    url.match(/drive\.google\.com\/embeddedfolderview\?id=([a-zA-Z0-9_-]+)/i);
  if (driveFolderMatch?.[1]) {
    const folderId = driveFolderMatch[1];
    return {
      sourceType: 'drive_folder',
      archiveName: title || 'Google Drive Video Lessons',
      totalVideos: 1,
      videos: [
        {
          index: 1,
          name: title || 'පාඩම් වීඩියෝ ලැයිස්තුව (Google Drive)',
          folder: 'Google Drive',
          ext: 'DRIVE',
          size: 0,
          streamUrl: '',
          previewUrl: `https://drive.google.com/embeddedfolderview?id=${folderId}#grid`,
          downloadUrl: url,
        },
      ],
    };
  }

  const driveFileMatch =
    url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
    url.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i);
  if (driveFileMatch?.[1]) {
    const fileId = driveFileMatch[1];
    return {
      sourceType: 'single_video',
      totalVideos: 1,
      videos: [
        {
          index: 1,
          name: title || 'EPS-TOPIK Video Lesson',
          folder: 'Google Drive',
          ext: 'MP4',
          size: 0,
          streamUrl: '',
          previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
          downloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
          thumbnailUrl: `https://drive.google.com/thumbnail?id=${fileId}&sz=w640`,
        },
      ],
    };
  }

  const ytMatch =
    url.match(/(?:youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{6,})/i);
  if (ytMatch?.[1]) {
    const ytId = ytMatch[1];
    return {
      sourceType: 'youtube',
      totalVideos: 1,
      videos: [
        {
          index: 1,
          name: title || 'YouTube Video Lesson',
          folder: 'YouTube',
          ext: 'YT',
          size: 0,
          streamUrl: '',
          previewUrl: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&playsinline=1`,
          downloadUrl: url,
          thumbnailUrl: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
        },
      ],
    };
  }

  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) {
    return {
      sourceType: 'single_video',
      totalVideos: 1,
      videos: [
        {
          index: 1,
          name: title || 'Video Lesson',
          folder: '',
          ext: (url.match(/\.(mp4|webm|mov|m4v)/i)?.[1] || 'MP4').toUpperCase(),
          size: 0,
          streamUrl: url,
          downloadUrl: url,
        },
      ],
    };
  }

  return null;
}

function matchVideos(videos: VideoPackItem[], query: string): VideoPackItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return videos;
  const numMatch = q.match(/\d+/);
  const searchNum = numMatch ? parseInt(numMatch[0], 10) : null;
  const pad2 = searchNum !== null ? String(searchNum).padStart(2, '0') : null;

  const matched = videos.filter((v) => {
    const lowerName = v.name.toLowerCase();
    const lowerFolder = v.folder.toLowerCase();
    if (lowerName.includes(q) || lowerFolder.includes(q)) return true;
    if (searchNum !== null) {
      if (v.index === searchNum) return true;
      if (pad2 && lowerName.includes(pad2)) return true;
    }
    return false;
  });

  if (searchNum !== null) {
    return [...matched].sort((a, b) => {
      const aExact = a.index === searchNum ? 0 : 1;
      const bExact = b.index === searchNum ? 0 : 1;
      return aExact - bExact || a.index - b.index;
    });
  }
  return matched;
}

const LessonThumbnailMedia: React.FC<{
  video: VideoPackItem;
  isPlaying: boolean;
  isWatched: boolean;
}> = ({ video, isPlaying, isWatched }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const hasThumb = Boolean(video.thumbnailUrl) && !imgFailed;

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
      {hasThumb ? (
        <img
          src={video.thumbnailUrl}
          alt={formatVideoDisplayTitle(video.name)}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      ) : (
        <div className="w-full h-full bg-[#092B63] bg-linear-to-br from-[#092B63] via-[#123d85] to-[#1d56b0] flex flex-col items-center justify-center p-3 text-white relative">
          <div className="text-[10px] font-bold uppercase tracking-widest text-blue-100 mb-1">
            EPS-TOPIK Video Lesson
          </div>
          <div className="text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-white">
            {String(video.index).padStart(2, '0')}
          </div>
          <div className="text-[10px] font-semibold text-amber-300 mt-0.5 truncate max-w-full px-2">
            {formatVideoDisplayTitle(video.name)}
          </div>
        </div>
      )}

      {/* Subtle Gradient Overlay */}
      <div className="absolute inset-0 bg-linear-to-t from-slate-950/75 via-transparent to-slate-950/35 pointer-events-none" />

      {/* Top-Left Sequential Number Badge */}
      <span
        className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[11px] font-black tabular-nums shadow-xs ${
          isPlaying
            ? 'bg-amber-400 text-slate-950'
            : 'bg-slate-950/80 text-white border border-white/15'
        }`}
      >
        #{String(video.index).padStart(2, '0')}
      </span>

      {/* Top-Right Status Badge */}
      {isPlaying ? (
        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-emerald-500 text-white text-[10px] font-black uppercase shadow-xs">
          Playing
        </span>
      ) : isWatched ? (
        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
          <CheckCircle2 className="w-3.5 h-3.5" />
        </span>
      ) : null}

      {/* Center Play Button */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span
          className={`w-11 h-11 rounded-full flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-110 ${
            isPlaying ? 'bg-amber-400 text-slate-950' : 'bg-white/90 text-[#092B63]'
          }`}
        >
          <Play className="w-5 h-5 fill-current ml-0.5" />
        </span>
      </div>

      {/* Bottom Format Tag */}
      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/70 text-white text-[9px] font-black uppercase">
        {video.ext}
      </span>
    </div>
  );
};

export const SingleVideoPackageViewer: React.FC<SingleVideoPackageViewerProps> = ({
  pkg,
  compact = false,
  onBack,
}) => {
  const { canDownloadPaidContent, recordStudyActivity, setNotification } = useApp();
  const cleanUrl = extractCleanMediaUrl(pkg.videoSourceUrl);
  const [isLoading, setIsLoading] = useState(true);
  const [packData, setPackData] = useState<VideoPackProbeResponse | null>(null);
  const [activeModalIndex, setActiveModalIndex] = useState<number | null>(null);
  const [selectedSubfolder, setSelectedSubfolder] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [streamStage, setStreamStage] = useState<StreamStage>('proxy');
  const [hasPlayIntent, setHasPlayIntent] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);

  // Smart Video Player interactive states & refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerStageRef = useRef<HTMLDivElement | null>(null);
  const seekBarRef = useRef<HTMLDivElement | null>(null);
  const hudHideTimerRef = useRef<number | null>(null);
  const skipTimerRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isVideoBuffering, setIsVideoBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [volume, setVolume] = useState<number>(() => {
    try {
      const saved = Number(sessionStorage.getItem('eps_player_volume'));
      return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : 1;
    } catch {
      return 1;
    }
  });
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [autoNext, setAutoNext] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHud, setShowHud] = useState(true);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showPlaylistDrawer, setShowPlaylistDrawer] = useState(false);
  const [hoverSeek, setHoverSeek] = useState<{ percent: number; time: number } | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [skipFeedback, setSkipFeedback] = useState<string | null>(null);
  const [playlistFilter, setPlaylistFilter] = useState('');

  const [watchedMap, setWatchedMap] = useState<Record<string, boolean>>(() => {
    try {
      const saved = sessionStorage.getItem(`eps_watched_${pkg.id}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const handleDownloadVideo = (targetUrl?: string, fileName?: string) => {
    if (!canDownloadPaidContent) {
      setNotification('කරුණාකර ඩව්න්ලෝඩ් කිරීමට පැකේජයක් මිළදී ගන්න');
      return;
    }
    if (!targetUrl) return;
    const a = document.createElement('a');
    a.href = targetUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (fileName) a.download = fileName;
    a.click();
  };

  useEffect(() => {
    if (!cleanUrl) {
      setIsLoading(false);
      setPackData(null);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setPackData(null);
    setActiveModalIndex(null);
    setSelectedSubfolder('ALL');
    setSearchQuery('');
    setStreamStage('proxy');
    setIsVideoBuffering(false);

    fetch(`/api/video-pack?url=${encodeURIComponent(cleanUrl)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('UNAVAILABLE_VIDEO_API');
        }
        return (await res.json()) as VideoPackProbeResponse;
      })
      .then((data: VideoPackProbeResponse) => {
        if ((!data.videos || data.videos.length === 0) && data.errorCode) {
          const fallback = buildClientSideFallbackVideoPack(cleanUrl, pkg.title);
          if (fallback) {
            setPackData(fallback);
            setIsLoading(false);
            return;
          }
        }
        setPackData(data);
        setIsLoading(false);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        const fallback = buildClientSideFallbackVideoPack(cleanUrl, pkg.title);
        if (fallback) {
          setPackData(fallback);
          setIsLoading(false);
          return;
        }
        setPackData({
          sourceType: 'single_video',
          totalVideos: 0,
          videos: [],
          errorCode: 'FETCH_FAILED',
          message: 'වීඩියෝ පැකේජය පරීක්ෂා කිරීමේදී දෝෂයක් ඇතිවිය.',
        });
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [cleanUrl, retryCounter, pkg.id, pkg.title]);

  // Safety watchdog so buffering spinner can never remain stuck forever
  useEffect(() => {
    if (!isVideoBuffering) return;
    const timer = window.setTimeout(() => {
      setIsVideoBuffering(false);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [isVideoBuffering, activeModalIndex, streamStage]);

  // Track Fullscreen changes cleanly (including iOS Safari webkitbeginfullscreen/webkitendfullscreen)
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    const el = videoRef.current;
    const onWebkitBegin = () => setIsFullscreen(true);
    const onWebkitEnd = () => setIsFullscreen(false);
    if (el) {
      el.addEventListener('webkitbeginfullscreen', onWebkitBegin);
      el.addEventListener('webkitendfullscreen', onWebkitEnd);
    }
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (el) {
        el.removeEventListener('webkitbeginfullscreen', onWebkitBegin);
        el.removeEventListener('webkitendfullscreen', onWebkitEnd);
      }
    };
  }, [activeModalIndex, streamStage]);

  const revealHudTemporarily = useCallback(() => {
    setShowHud(true);
    if (hudHideTimerRef.current) {
      window.clearTimeout(hudHideTimerRef.current);
    }
    hudHideTimerRef.current = window.setTimeout(() => {
      if (isPlaying && !showSpeedMenu && !isScrubbing) {
        setShowHud(false);
      }
    }, 2800);
  }, [isPlaying, showSpeedMenu, isScrubbing]);

  useEffect(() => {
    if (!isPlaying || showSpeedMenu || isScrubbing) {
      setShowHud(true);
      if (hudHideTimerRef.current) window.clearTimeout(hudHideTimerRef.current);
    } else {
      revealHudTemporarily();
    }
  }, [isPlaying, showSpeedMenu, isScrubbing, revealHudTemporarily]);

  useEffect(() => {
    return () => {
      if (hudHideTimerRef.current) window.clearTimeout(hudHideTimerRef.current);
      if (skipTimerRef.current) window.clearTimeout(skipTimerRef.current);
    };
  }, []);

  const videos = useMemo(() => packData?.videos || [], [packData]);

  // Extract distinct subfolders if Drive folder / ZIP contains categorized subfolders
  const subfolders = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of videos) {
      if (v.folder && v.folder.trim()) {
        const f = v.folder.trim();
        counts.set(f, (counts.get(f) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [videos]);

  const filteredVideos = useMemo(() => {
    const byFolder =
      selectedSubfolder === 'ALL'
        ? videos
        : videos.filter((v) => v.folder.trim() === selectedSubfolder);
    return matchVideos(byFolder, searchQuery);
  }, [videos, selectedSubfolder, searchQuery]);

  const playlistDrawerVideos = useMemo(
    () => matchVideos(videos, playlistFilter),
    [videos, playlistFilter]
  );

  const activeVideo = activeModalIndex !== null ? videos[activeModalIndex] || null : null;

  const markWatched = useCallback(
    (videoIndex: number, forceValue?: boolean) => {
      setWatchedMap((prev) => {
        const key = String(videoIndex);
        const nextVal = forceValue !== undefined ? forceValue : !prev[key];
        if (forceValue !== undefined && prev[key] === forceValue) return prev;
        const next = { ...prev, [key]: nextVal };
        try {
          sessionStorage.setItem(`eps_watched_${pkg.id}`, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [pkg.id]
  );

  const handleCloseModal = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    setActiveModalIndex(null);
    setHasPlayIntent(false);
    setIsVideoBuffering(false);
    setIsPlaying(false);
    setShowSpeedMenu(false);
    setShowPlaylistDrawer(false);
  }, []);

  const handleOpenVideoModal = useCallback(
    (globalIdx: number) => {
      const v = videos[globalIdx];
      if (!v) return;
      setActiveModalIndex(globalIdx);
      setHasPlayIntent(false);
      setIsVideoBuffering(false);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setBufferedPercent(0);
      setShowSpeedMenu(false);
      setShowHud(true);
      markWatched(v.index, true);
      recordStudyActivity('books_audio_video', 1, `video_${pkg.id}_${v.index}`);
      if (!v.streamUrl && v.previewUrl) {
        setStreamStage('embed');
      } else {
        setStreamStage('proxy');
      }
    },
    [videos, markWatched, pkg.id, recordStudyActivity]
  );

  const canUseRepair = Boolean(activeVideo?.streamUrl?.startsWith('/api/video-proxy?'));
  const currentStreamSrc = useMemo(() => {
    if (!activeVideo) return '';
    if (!canUseRepair) return activeVideo.streamUrl;
    if (streamStage === 'transcode') {
      return `${activeVideo.streamUrl.replace('/api/video-proxy?', '/api/video-repair?')}&transcode=1`;
    }
    return activeVideo.streamUrl;
  }, [activeVideo, canUseRepair, streamStage]);

  // Apply mobile inline attributes, volume, muted, playbackRate when element mounts or stage changes
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.setAttribute('playsinline', 'true');
    el.setAttribute('webkit-playsinline', 'true');
    el.setAttribute('x5-playsinline', 'true');
    el.setAttribute('x-webkit-airplay', 'allow');
    el.volume = isMuted ? 0 : volume;
    el.muted = isMuted;
    el.playbackRate = playbackRate;
  }, [volume, isMuted, playbackRate, activeModalIndex, streamStage]);

  // Reload video cleanly when source changes without unmounting <video> (preserves mobile gesture context)
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !currentStreamSrc || streamStage === 'embed' || streamStage === 'failed') return;
    try {
      el.load();
    } catch {}
  }, [currentStreamSrc, streamStage]);

  // Mobile network stall watchdog: ONLY runs after the user taps Play so iOS preload="metadata" (readyState=0) never falsely triggers Drive embed before playback starts
  useEffect(() => {
    if (activeModalIndex === null || streamStage !== 'proxy' || !hasPlayIntent) return;
    const v = videos[activeModalIndex];
    if (!v?.previewUrl) return;
    const timer = window.setTimeout(() => {
      const el = videoRef.current;
      if (!el || el.readyState === 0) {
        setIsVideoBuffering(false);
        setIsPlaying(false);
        setStreamStage('embed');
      }
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [activeModalIndex, streamStage, hasPlayIntent, videos]);

  const triggerPlayPause = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused || el.ended) {
      setHasPlayIntent(true);
      if (el.readyState < 3) {
        setIsVideoBuffering(true);
      }
      el.play().catch(() => {
        setIsPlaying(false);
        setIsVideoBuffering(false);
      });
    } else {
      el.pause();
    }
    revealHudTemporarily();
  }, [revealHudTemporarily]);

  const triggerSkip = useCallback(
    (delta: number) => {
      const el = videoRef.current;
      if (!el) return;
      const maxD = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : el.currentTime + 60;
      el.currentTime = Math.max(0, Math.min(maxD, el.currentTime + delta));
      setCurrentTime(el.currentTime);
      setSkipFeedback(delta < 0 ? `${delta}s` : `+${delta}s`);
      if (skipTimerRef.current) window.clearTimeout(skipTimerRef.current);
      skipTimerRef.current = window.setTimeout(() => setSkipFeedback(null), 650);
      revealHudTemporarily();
    },
    [revealHudTemporarily]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (!next && volume === 0) setVolume(0.7);
      return next;
    });
    revealHudTemporarily();
  }, [volume, revealHudTemporarily]);

  const toggleFullscreen = useCallback(() => {
    const target = playerStageRef.current;
    const videoEl = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (target?.requestFullscreen) {
      target.requestFullscreen().catch(() => {
        if (videoEl?.webkitEnterFullscreen) {
          try {
            if (videoEl.paused) {
              videoEl.play().catch(() => {});
            }
            videoEl.webkitEnterFullscreen();
          } catch {}
        }
      });
    } else if (videoEl?.webkitEnterFullscreen) {
      try {
        if (videoEl.paused) {
          videoEl.play().catch(() => {});
        }
        videoEl.webkitEnterFullscreen();
      } catch {}
    }
    revealHudTemporarily();
  }, [revealHudTemporarily]);

  const togglePictureInPicture = useCallback(async () => {
    const el = videoRef.current;
    if (!el || !canDownloadPaidContent) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled && el.requestPictureInPicture) {
        await el.requestPictureInPicture();
      }
    } catch {
      // ignore PiP errors on unsupported browsers
    }
  }, [canDownloadPaidContent]);

  // Keyboard shortcuts while player modal is active
  useEffect(() => {
    if (activeModalIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === 'Escape') {
        if (showSpeedMenu) {
          setShowSpeedMenu(false);
        } else if (showPlaylistDrawer) {
          setShowPlaylistDrawer(false);
        } else if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          handleCloseModal();
        }
        return;
      }

      if (streamStage === 'embed' || streamStage === 'failed') return;

      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        triggerPlayPause();
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        triggerSkip(-10);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'l') {
        e.preventDefault();
        triggerSkip(10);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeModalIndex,
    streamStage,
    showSpeedMenu,
    showPlaylistDrawer,
    handleCloseModal,
    triggerPlayPause,
    triggerSkip,
    toggleMute,
    toggleFullscreen,
  ]);

  const handleVideoElementError = () => {
    setIsVideoBuffering(false);
    setIsPlaying(false);
    if (!activeVideo) return;

    // On raw decode error, prefer fast Cloud Adaptive Player (Drive Preview) first if available, else FFmpeg Deep Fix
    if (streamStage === 'proxy') {
      if (activeVideo.previewUrl) {
        setStreamStage('embed');
        return;
      }
      if (canUseRepair) {
        setStreamStage('transcode');
        return;
      }
    } else if (streamStage === 'transcode' && activeVideo.previewUrl) {
      setStreamStage('embed');
      return;
    }

    setStreamStage('failed');
  };

  const seekToClientX = useCallback(
    (clientX: number) => {
      const bar = seekBarRef.current;
      const el = videoRef.current;
      if (!bar || !el) return;
      const rect = bar.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const d = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
      if (d > 0) {
        const targetTime = pct * d;
        el.currentTime = targetTime;
        setCurrentTime(targetTime);
      }
    },
    [duration]
  );

  const handleSeekBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!Number.isFinite(duration) || duration <= 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    seekToClientX(e.clientX);
  };

  const handleSeekBarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const bar = seekBarRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const d = Number.isFinite(duration) && duration > 0 ? duration : 0;
    setHoverSeek({ percent: pct * 100, time: pct * d });
    if (isScrubbing && d > 0) {
      seekToClientX(e.clientX);
    }
  };

  const handleSeekBarPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsScrubbing(false);
    revealHudTemporarily();
  };

  const watchedCount = Object.values(watchedMap).filter(Boolean).length;
  const shouldRenderIframe =
    activeVideo &&
    (streamStage === 'embed' || (!activeVideo.streamUrl && Boolean(activeVideo.previewUrl)));
  const hasKnownDuration = Number.isFinite(duration) && duration > 0;
  const progressPercent = hasKnownDuration
    ? Math.min(100, Math.max(0, (currentTime / duration) * 100))
    : 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Category Header */}
      <div className="p-5 sm:p-6 border-b border-slate-100 bg-[#092B63] bg-linear-to-r from-[#092B63] to-[#123d85] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-2.5 py-0.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>සියලුම කැටගරි</span>
              </button>
            )}
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-black">
              Video Category
            </span>
            {videos.length > 0 && (
              <span className="px-2 py-0.5 rounded bg-white/15 text-blue-100 tabular-nums">
                වීඩියෝ {videos.length} ක් ඇත
              </span>
            )}
            {watchedCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/25 text-emerald-200 tabular-nums">
                නැරඹූ පාඩම්: {watchedCount}/{videos.length || pkg.totalLessons || 60}
              </span>
            )}
          </div>
          <h3 className="text-lg sm:text-xl font-black truncate">{pkg.title}</h3>
          {pkg.koreanTitle && (
            <p className="text-xs font-semibold text-blue-200 truncate">{pkg.koreanTitle}</p>
          )}
          {pkg.descriptionSinhala && !compact && (
            <p className="text-xs text-blue-100/90 leading-relaxed pt-0.5">
              {pkg.descriptionSinhala}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canDownloadPaidContent && cleanUrl && (
            <a
              href={cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Google Drive විවෘත කරන්න</span>
            </a>
          )}
        </div>
      </div>

      {/* Category Video Thumbnail List */}
      <div className="p-4 sm:p-6 space-y-5">
        {!isLoading && packData?.errorCode && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{packData.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setRetryCounter((c) => c + 1)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>නැවත උත්සාහ</span>
              </button>
            </div>
            <p className="text-[11px] text-amber-800">
              Google Drive Folder හෝ ZIP ලින්ක් එක "Anyone with the link" ලෙස Share කර ඇත්දැයි පරීක්ෂා කරන්න.
            </p>
          </div>
        )}

        {!isLoading && !packData?.errorCode && videos.length === 0 && (
          <div className="p-6 text-center rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-600">
            මෙම කැටගරිය තුළ දැනට වීඩියෝ ගොනු හමු නොවීය. Drive Folder එක Public Share කර ඇත්දැයි පරීක්ෂා කරන්න.
          </div>
        )}

        {!isLoading && videos.length > 0 && (
          <div className="space-y-4">
            {subfolders.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedSubfolder('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    selectedSubfolder === 'ALL'
                      ? 'bg-[#092B63] text-white border-[#092B63]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  සියල්ල ({videos.length})
                </button>
                {subfolders.map((sf) => (
                  <button
                    key={sf.name}
                    type="button"
                    onClick={() => setSelectedSubfolder(sf.name)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      selectedSubfolder === sf.name
                        ? 'bg-[#092B63] text-white border-[#092B63]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {sf.name} ({sf.count})
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-black text-slate-900">
                  වීඩියෝ ලැයිස්තුව ({filteredVideos.length})
                </h4>
                <p className="text-[11px] text-slate-500">
                  ඕනෑම තම්නේල් එකක් මත ටච් කර අදාළ ස්මාර්ට් වීඩියෝ Player එක විවෘත කර නරඹන්න.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-0 sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#092B63] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="පාඩම සොයන්න (උදා: 01, 15, 60)..."
                    className="w-full pl-8 pr-8 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#092B63]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-800 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden shrink-0">
                  <button
                    type="button"
                    onClick={() => setLayoutMode('grid')}
                    className={`p-2 cursor-pointer transition-colors ${
                      layoutMode === 'grid'
                        ? 'bg-[#092B63] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                    title="Thumbnail Grid View"
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('list')}
                    className={`p-2 cursor-pointer transition-colors ${
                      layoutMode === 'list'
                        ? 'bg-[#092B63] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                    title="Sequential List View"
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {filteredVideos.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500">
                "{searchQuery}" සඳහා ගැළපෙන වීඩියෝ හමු නොවීය.
              </div>
            ) : layoutMode === 'grid' ? (
              <div
                className={`grid gap-4 ${
                  compact
                    ? 'grid-cols-1 sm:grid-cols-2 max-h-[420px] overflow-y-auto pr-1'
                    : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                }`}
              >
                {filteredVideos.map((vid) => {
                  const globalIdx = videos.indexOf(vid);
                  const isPlayingNow = activeModalIndex === globalIdx;
                  const isWatched = Boolean(watchedMap[String(vid.index)]);

                  return (
                    <button
                      key={`${vid.index}_${vid.name}`}
                      type="button"
                      onClick={() => handleOpenVideoModal(globalIdx)}
                      className={`group text-left rounded-2xl overflow-hidden border transition-all flex flex-col cursor-pointer ${
                        isPlayingNow
                          ? 'border-[#092B63] ring-2 ring-[#092B63] bg-blue-50/70 shadow-md'
                          : 'border-slate-200 bg-white hover:border-blue-300 hover:shadow-md'
                      }`}
                    >
                      <LessonThumbnailMedia
                        video={vid}
                        isPlaying={isPlayingNow}
                        isWatched={isWatched}
                      />
                      <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                        <div
                          className={`text-xs sm:text-sm font-extrabold line-clamp-2 ${
                            isPlayingNow ? 'text-[#092B63]' : 'text-slate-900'
                          }`}
                        >
                          {formatVideoDisplayTitle(vid.name)}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                          <span className="font-bold text-slate-600 tabular-nums">
                            පාඩම {String(vid.index).padStart(2, '0')}
                          </span>
                          {isWatched ? (
                            <span className="text-emerald-700 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              නැරඹූවා
                            </span>
                          ) : (
                            <span className="text-[#092B63] font-bold">නරඹන්න →</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                className={`space-y-2.5 ${compact ? 'max-h-[420px] overflow-y-auto pr-1' : ''}`}
              >
                {filteredVideos.map((vid) => {
                  const globalIdx = videos.indexOf(vid);
                  const isPlayingNow = activeModalIndex === globalIdx;
                  const isWatched = Boolean(watchedMap[String(vid.index)]);

                  return (
                    <button
                      key={`${vid.index}_${vid.name}`}
                      type="button"
                      onClick={() => handleOpenVideoModal(globalIdx)}
                      className={`group w-full flex flex-col sm:flex-row sm:items-center gap-3 p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        isPlayingNow
                          ? 'border-[#092B63] ring-2 ring-[#092B63] bg-blue-50/70'
                          : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-full sm:w-44 rounded-xl overflow-hidden shrink-0">
                        <LessonThumbnailMedia
                          video={vid}
                          isPlaying={isPlayingNow}
                          isWatched={isWatched}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1 px-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-black tabular-nums">
                            පාඩම #{String(vid.index).padStart(2, '0')}
                          </span>
                          {vid.folder && (
                            <span className="text-[11px] text-slate-500 truncate">{vid.folder}</span>
                          )}
                        </div>
                        <div
                          className={`text-sm font-extrabold line-clamp-2 ${
                            isPlayingNow ? 'text-[#092B63]' : 'text-slate-900'
                          }`}
                        >
                          {formatVideoDisplayTitle(vid.name)}
                        </div>
                        <div className="text-[11px] font-bold text-slate-500">
                          {isWatched ? 'නරඹා ඇත ✓' : 'වීඩියෝව වාදනය කිරීමට ක්ලික් කරන්න →'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Smart Cinema Video Player Modal (Appears on thumbnail click) */}
      {activeVideo && activeModalIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm p-2 sm:p-4 md:p-6"
          onClick={handleCloseModal}
        >
          <div
            className="w-full max-w-6xl bg-[#07142b] border border-white/15 rounded-2xl shadow-2xl overflow-y-auto lg:overflow-hidden flex flex-col max-h-[95dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Smart Header Bar */}
            <div className="bg-[#092B63] bg-linear-to-r from-[#092B63] via-[#0e3678] to-[#08224e] text-white px-4 py-3 flex items-center justify-between gap-3 border-b border-white/10 shrink-0">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[11px] font-black tabular-nums shrink-0 shadow-xs">
                    පාඩම #{String(activeVideo.index).padStart(2, '0')} / {videos.length}
                  </span>
                  <span className="text-[11px] font-semibold text-blue-200/90 truncate">
                    {pkg.title}
                  </span>
                </div>
                <h4 className="text-sm sm:text-base font-black text-white truncate mt-1">
                  {formatVideoDisplayTitle(activeVideo.name)}
                </h4>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Quick Playlist Drawer Toggle */}
                {videos.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowPlaylistDrawer((p) => !p)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border transition-colors ${
                      showPlaylistDrawer
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                    }`}
                  >
                    <ListVideo className="w-4 h-4" />
                    <span className="hidden sm:inline">පාඩම් ({videos.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-rose-500 text-white flex items-center justify-center cursor-pointer transition-colors shrink-0 border border-white/10"
                  title="වසන්න (Esc)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Main Cinema Stage + Collapsible Playlist Drawer */}
            <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-black overflow-visible lg:overflow-hidden">
              {/* Smart Interactive Video Container */}
              <div
                ref={playerStageRef}
                onMouseMove={revealHudTemporarily}
                onMouseEnter={() => setShowHud(true)}
                onTouchStart={revealHudTemporarily}
                className="relative w-full shrink-0 lg:shrink lg:flex-1 min-w-0 aspect-video min-h-[215px] sm:min-h-[320px] max-h-[68vh] lg:max-h-[76vh] bg-black select-none group overflow-hidden flex items-center justify-center"
              >
                {streamStage === 'failed' ? (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 sm:p-6 text-center text-white bg-slate-900 bg-linear-to-br from-slate-900 via-[#0b1f44] to-slate-950 space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center border border-amber-400/30">
                      <AlertCircle className="w-6 h-6" />
                    </div>
                    <div className="space-y-1.5 max-w-md">
                      <h4 className="text-sm sm:text-base font-black text-white">
                        මෙම වීඩියෝ ගොනුව පූරණය කිරීමේදී බාධාවක් ඇතිවිය
                      </h4>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        පහත විකල්ප වලින් Google Drive Cloud Player හෝ Deep Repair stream භාවිතා කර වීඩියෝව පැහැදිලිව නරඹන්න.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      {activeVideo.previewUrl && (
                        <button
                          type="button"
                          onClick={() => setStreamStage('embed')}
                          className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                        >
                          <MonitorPlay className="w-4 h-4" />
                          <span>Cloud Player විවෘත කරන්න</span>
                        </button>
                      )}
                      {canUseRepair && (
                        <button
                          type="button"
                          onClick={() => setStreamStage('transcode')}
                          className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Wrench className="w-4 h-4" />
                          <span>Deep Repair Stream</span>
                        </button>
                      )}
                      {activeVideo.downloadUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadVideo(
                              activeVideo.downloadUrl,
                              formatVideoDisplayTitle(activeVideo.name)
                            )
                          }
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>Download</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : shouldRenderIframe && activeVideo.previewUrl ? (
                  <iframe
                    key={activeVideo.previewUrl}
                    src={activeVideo.previewUrl}
                    title={formatVideoDisplayTitle(activeVideo.name)}
                    allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full min-h-[215px] sm:min-h-[320px] border-0"
                  />
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      x-webkit-airplay="allow"
                      preload="metadata"
                      poster={activeVideo.thumbnailUrl || undefined}
                      src={currentStreamSrc || undefined}
                      disablePictureInPicture={!canDownloadPaidContent}
                      onContextMenu={!canDownloadPaidContent ? (e) => e.preventDefault() : undefined}
                      onClick={triggerPlayPause}
                      onDoubleClick={toggleFullscreen}
                      onLoadStart={(e) => {
                        if (!e.currentTarget.paused) {
                          setIsVideoBuffering(true);
                        }
                      }}
                      onWaiting={(e) => {
                        if (!e.currentTarget.paused) {
                          setIsVideoBuffering(true);
                        }
                      }}
                      onLoadedMetadata={(e) => {
                        const el = e.currentTarget;
                        if (Number.isFinite(el.duration) && el.duration > 0) {
                          setDuration(el.duration);
                        }
                        setIsVideoBuffering(false);
                      }}
                      onDurationChange={(e) => {
                        const d = e.currentTarget.duration;
                        if (Number.isFinite(d) && d > 0) setDuration(d);
                      }}
                      onTimeUpdate={(e) => {
                        const el = e.currentTarget;
                        if (!isScrubbing) setCurrentTime(el.currentTime || 0);
                        setIsVideoBuffering(false);

                        if (streamStage === 'proxy' && el.readyState >= 2 && el.currentTime >= 3 && !el.paused) {
                          const q =
                            typeof el.getVideoPlaybackQuality === 'function'
                              ? el.getVideoPlaybackQuality()
                              : null;
                          const brokenFrames =
                            q && q.totalVideoFrames >= 25 && q.droppedVideoFrames >= q.totalVideoFrames * 0.95;
                          const missingVideoTrack = el.videoWidth === 0;
                          if (brokenFrames || missingVideoTrack) {
                            handleVideoElementError();
                          }
                        }
                      }}
                      onProgress={(e) => {
                        const el = e.currentTarget;
                        const d = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
                        if (d > 0 && el.buffered.length > 0) {
                          const end = el.buffered.end(el.buffered.length - 1);
                          setBufferedPercent(Math.min(100, (end / d) * 100));
                        }
                      }}
                      onPlay={() => {
                        setHasPlayIntent(true);
                        setIsPlaying(true);
                      }}
                      onPlaying={() => {
                        setHasPlayIntent(true);
                        setIsPlaying(true);
                        setIsVideoBuffering(false);
                        markWatched(activeVideo.index, true);
                      }}
                      onPause={() => setIsPlaying(false)}
                      onCanPlay={() => setIsVideoBuffering(false)}
                      onCanPlayThrough={() => setIsVideoBuffering(false)}
                      onVolumeChange={(e) => {
                        setIsMuted(e.currentTarget.muted || e.currentTarget.volume === 0);
                      }}
                      onEnded={() => {
                        setIsPlaying(false);
                        if (autoNext && activeModalIndex < videos.length - 1) {
                          handleOpenVideoModal(activeModalIndex + 1);
                        }
                      }}
                      onError={handleVideoElementError}
                      className="w-full h-full min-h-[215px] sm:min-h-[320px] object-contain bg-black cursor-pointer"
                    />

                    {/* Top-left subtle active stream badge */}
                    <div
                      className={`absolute top-3 left-3 z-20 flex items-center gap-2 transition-opacity duration-300 pointer-events-none ${
                        showHud || isVideoBuffering ? 'opacity-100' : 'opacity-0'
                      }`}
                    >
                      <span className="px-2.5 py-1 rounded-full bg-slate-950/75 backdrop-blur-md border border-white/15 text-[10px] font-black text-white flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span>
                          {streamStage === 'transcode' ? 'Auto-Fix HD' : 'Smart HD Stream'}
                        </span>
                      </span>
                      {playbackRate !== 1 && (
                        <span className="px-2 py-1 rounded-full bg-amber-400/90 text-slate-950 text-[10px] font-black tabular-nums">
                          {playbackRate}x
                        </span>
                      )}
                    </div>

                    {/* Center Skip / Paused Play Pill (Play button is ALWAYS visible on mobile when paused) */}
                    {skipFeedback ? (
                      <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                        <div className="px-4 py-2 rounded-full bg-slate-950/85 backdrop-blur-md border border-white/20 text-amber-300 text-sm font-black tabular-nums shadow-xl">
                          {skipFeedback}
                        </div>
                      </div>
                    ) : !isPlaying ? (
                      <button
                        type="button"
                        onClick={triggerPlayPause}
                        className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer bg-black/25 transition-colors hover:bg-black/35"
                        aria-label="Play video"
                      >
                        <span className="w-16 h-16 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-2xl transition-transform hover:scale-105">
                          <Play className="w-7 h-7 fill-current ml-1" />
                        </span>
                      </button>
                    ) : isVideoBuffering ? (
                      <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                        <div className="px-4 py-2 rounded-full bg-slate-950/80 border border-white/20 text-white text-xs font-bold flex items-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                          <span>වීඩියෝව පූරණය වෙමින්...</span>
                        </div>
                      </div>
                    ) : null}

                    {/* Custom Bottom Glass Player Controls HUD */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={`absolute inset-x-0 bottom-0 z-30 bg-linear-to-t from-slate-950/95 via-slate-950/75 to-transparent px-2.5 sm:px-5 pt-8 sm:pt-10 pb-2.5 sm:pb-3 transition-opacity duration-200 ${
                        showHud ? 'opacity-100' : 'opacity-0 pointer-events-none'
                      }`}
                    >
                      {/* Interactive Seek Timeline */}
                      <div
                        ref={seekBarRef}
                        onPointerDown={handleSeekBarPointerDown}
                        onPointerMove={handleSeekBarPointerMove}
                        onPointerLeave={() => setHoverSeek(null)}
                        onPointerUp={handleSeekBarPointerUp}
                        className={`relative h-5 flex items-center group/seek ${
                          hasKnownDuration ? 'cursor-pointer' : 'cursor-default opacity-60'
                        }`}
                      >
                        {hoverSeek && hasKnownDuration && (
                          <div
                            style={{ left: `${hoverSeek.percent}%` }}
                            className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded bg-slate-900 border border-white/20 text-[10px] font-black text-amber-300 tabular-nums pointer-events-none shadow-md"
                          >
                            {formatVideoTime(hoverSeek.time)}
                          </div>
                        )}
                        <div className="w-full h-1.5 group-hover/seek:h-2 transition-all rounded-full bg-white/20 overflow-hidden relative">
                          {/* Buffered Bar */}
                          <div
                            style={{ width: `${bufferedPercent}%` }}
                            className="absolute inset-y-0 left-0 bg-white/30 rounded-full"
                          />
                          {/* Played Progress */}
                          <div
                            style={{ width: `${progressPercent}%` }}
                            className="absolute inset-y-0 left-0 bg-linear-to-r from-amber-400 to-sky-400 rounded-full"
                          />
                        </div>
                        {hasKnownDuration && (
                          <div
                            style={{ left: `${progressPercent}%` }}
                            className="absolute w-3.5 h-3.5 -ml-1.5 rounded-full bg-amber-400 border-2 border-white shadow-md scale-90 group-hover/seek:scale-115 transition-transform pointer-events-none"
                          />
                        )}
                      </div>

                      {/* Controls Row */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 pt-1 text-white">
                        {/* Left Controls: Play/Pause, -10s, +10s, Volume, Timestamp */}
                        <div className="flex items-center gap-1 sm:gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={triggerPlayPause}
                            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/15 hover:bg-amber-400 hover:text-slate-950 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                          >
                            {isPlaying ? (
                              <Pause className="w-4 h-4 fill-current" />
                            ) : (
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => triggerSkip(-10)}
                            className="h-8 sm:h-9 px-1.5 sm:px-2 rounded-xl bg-white/10 hover:bg-white/20 flex items-center gap-1 text-[11px] font-black cursor-pointer transition-colors shrink-0"
                            title="තත්පර 10ක් පසුපසට (Arrow Left)"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span className="hidden xs:inline">10s</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => triggerSkip(10)}
                            className="h-8 sm:h-9 px-1.5 sm:px-2 rounded-xl bg-white/10 hover:bg-white/20 flex items-center gap-1 text-[11px] font-black cursor-pointer transition-colors shrink-0"
                            title="තත්පර 10ක් ඉදිරියට (Arrow Right)"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            <span className="hidden xs:inline">10s</span>
                          </button>

                          {/* Volume Control */}
                          <div className="flex items-center gap-1 sm:gap-1.5 bg-white/10 rounded-xl px-1.5 sm:px-2 h-8 sm:h-9 shrink-0">
                            <button
                              type="button"
                              onClick={toggleMute}
                              className="text-white hover:text-amber-300 cursor-pointer flex items-center justify-center"
                              title="Mute / Unmute (M)"
                            >
                              {isMuted || volume === 0 ? (
                                <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-300" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                              )}
                            </button>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={isMuted ? 0 : volume}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setVolume(val);
                                setIsMuted(val === 0);
                                try {
                                  sessionStorage.setItem('eps_player_volume', String(val));
                                } catch {}
                              }}
                              aria-label="Volume"
                              className="w-10 sm:w-20 accent-amber-400 cursor-pointer"
                            />
                          </div>

                          {/* Timestamp */}
                          <div className="text-[10px] sm:text-xs font-bold tabular-nums text-slate-200 pl-0.5 whitespace-nowrap">
                            <span>{formatVideoTime(currentTime)}</span>
                            <span className="text-slate-400 mx-0.5 sm:mx-1">/</span>
                            <span className="text-slate-300">
                              {hasKnownDuration ? formatVideoTime(duration) : 'Live'}
                            </span>
                          </div>
                        </div>

                        {/* Right Controls: Speed, Auto-Next, PiP, Fullscreen */}
                        <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
                          {/* Playback Speed Menu */}
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => setShowSpeedMenu((s) => !s)}
                              className="h-9 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-black flex items-center gap-1 cursor-pointer transition-colors tabular-nums"
                              title="Playback Speed"
                            >
                              <Gauge className="w-3.5 h-3.5 text-amber-300" />
                              <span>{playbackRate}x</span>
                            </button>
                            {showSpeedMenu && (
                              <div className="absolute bottom-11 right-0 bg-slate-900 border border-white/15 rounded-xl shadow-2xl p-1.5 flex flex-col gap-0.5 min-w-[84px] z-40">
                                {PLAYBACK_RATES.map((rate) => (
                                  <button
                                    key={rate}
                                    type="button"
                                    onClick={() => {
                                      setPlaybackRate(rate);
                                      setShowSpeedMenu(false);
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-black text-left cursor-pointer transition-colors tabular-nums ${
                                      playbackRate === rate
                                        ? 'bg-amber-400 text-slate-950'
                                        : 'text-slate-200 hover:bg-white/10'
                                    }`}
                                  >
                                    {rate}x
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Auto-Next Lesson Toggle */}
                          {videos.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setAutoNext((a) => !a)}
                              className={`hidden sm:flex h-9 px-2.5 rounded-xl text-[11px] font-bold items-center gap-1 cursor-pointer border transition-colors ${
                                autoNext
                                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                                  : 'bg-white/10 border-transparent text-slate-300 hover:bg-white/20'
                              }`}
                              title="පාඩම අවසන් වූ පසු ඊළඟ පාඩම ස්වයංක්‍රීයව වාදනය"
                            >
                              <span>Auto-Next</span>
                              <span className="font-black">{autoNext ? 'ON' : 'OFF'}</span>
                            </button>
                          )}

                          {/* Picture in Picture (when allowed) */}
                          {canDownloadPaidContent && (
                            <button
                              type="button"
                              onClick={togglePictureInPicture}
                              className="hidden sm:flex w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 items-center justify-center cursor-pointer transition-colors"
                              title="Picture-in-Picture"
                            >
                              <PictureInPicture2 className="w-4 h-4" />
                            </button>
                          )}

                          {/* Fullscreen Toggle */}
                          <button
                            type="button"
                            onClick={toggleFullscreen}
                            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-amber-400 hover:text-slate-950 flex items-center justify-center cursor-pointer transition-colors"
                            title="Fullscreen (F)"
                          >
                            {isFullscreen ? (
                              <Minimize2 className="w-4 h-4" />
                            ) : (
                              <Maximize2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Collapsible Inside-Modal Playlist Drawer */}
              {showPlaylistDrawer && videos.length > 1 && (
                <aside className="w-full lg:w-80 bg-[#0b1b38] border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col max-h-64 lg:max-h-[76vh]">
                  <div className="p-3 border-b border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-xs font-black text-white">
                      <span>සියලුම පාඩම් ({videos.length})</span>
                      <button
                        type="button"
                        onClick={() => setShowPlaylistDrawer(false)}
                        className="text-slate-300 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={playlistFilter}
                      onChange={(e) => setPlaylistFilter(e.target.value)}
                      placeholder="පාඩම සොයන්න..."
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900/90 border border-white/20 text-xs text-white placeholder:text-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-400"
                    />
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                    {playlistDrawerVideos.map((vid) => {
                      const idx = videos.indexOf(vid);
                      const isCurr = idx === activeModalIndex;
                      const isDone = Boolean(watchedMap[String(vid.index)]);
                      return (
                        <button
                          key={`drawer_${vid.index}_${vid.name}`}
                          type="button"
                          onClick={() => handleOpenVideoModal(idx)}
                          className={`w-full text-left p-2.5 rounded-xl flex items-start gap-2.5 cursor-pointer transition-colors ${
                            isCurr
                              ? 'bg-amber-400 text-slate-950 font-black'
                              : 'bg-white/5 hover:bg-white/10 text-slate-100'
                          }`}
                        >
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums shrink-0 mt-0.5 ${
                              isCurr
                                ? 'bg-slate-950 text-amber-300'
                                : 'bg-white/10 text-blue-200'
                            }`}
                          >
                            #{String(vid.index).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold line-clamp-2">
                              {formatVideoDisplayTitle(vid.name)}
                            </div>
                          </div>
                          {isDone && !isCurr && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </aside>
              )}
            </div>

            {/* Smart Action Footer (Clean Mode Selector + Lesson Navigation + Download) */}
            <div className="p-2.5 sm:px-5 sm:py-3.5 bg-[#07142b] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              {/* Working Source / Quality Mode Switcher */}
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-900/90 p-1 rounded-xl border border-white/10">
                {activeVideo.streamUrl && (
                  <button
                    type="button"
                    onClick={() => setStreamStage('proxy')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      streamStage === 'proxy'
                        ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <MonitorPlay className="w-3.5 h-3.5" />
                    <span>Smart HD</span>
                  </button>
                )}

                {activeVideo.previewUrl && (
                  <button
                    type="button"
                    onClick={() => setStreamStage('embed')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      streamStage === 'embed'
                        ? 'bg-sky-500 text-white font-black shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Cloud Player</span>
                  </button>
                )}

                {canUseRepair && (
                  <button
                    type="button"
                    onClick={() => setStreamStage('transcode')}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      streamStage === 'transcode'
                        ? 'bg-emerald-500 text-white font-black shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Auto-Fix</span>
                  </button>
                )}
              </div>

              {/* Navigation & Actions */}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 sm:ml-auto">
                <button
                  type="button"
                  onClick={() => markWatched(activeVideo.index)}
                  className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    watchedMap[String(activeVideo.index)]
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/15 bg-white/5 hover:bg-white/10 text-slate-300'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{watchedMap[String(activeVideo.index)] ? 'නැරඹූවා ✓' : 'Watched'}</span>
                </button>

                <button
                  type="button"
                  disabled={activeModalIndex <= 0}
                  onClick={() => handleOpenVideoModal(Math.max(0, activeModalIndex - 1))}
                  className="px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-40 text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                  <span>පෙර පාඩම</span>
                </button>
                <button
                  type="button"
                  disabled={activeModalIndex >= videos.length - 1}
                  onClick={() =>
                    handleOpenVideoModal(Math.min(videos.length - 1, activeModalIndex + 1))
                  }
                  className="px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-40 text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <span>ඊළඟ පාඩම</span>
                  <SkipForward className="w-3.5 h-3.5" />
                </button>

                {activeVideo.downloadUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadVideo(
                        activeVideo.downloadUrl,
                        formatVideoDisplayTitle(activeVideo.name)
                      )
                    }
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {canDownloadPaidContent ? (
                      <Download className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-amber-300" />
                    )}
                    <span>Download</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const VideoPackageSection: React.FC = () => {
  const {
    videoPackages,
    currentUser,
    hasVideoPackageAccess,
    hasPendingVideoOrder,
    setSelectedCheckoutPackage,
    setActiveModal,
  } = useApp();

  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);

  const studentTier: PackageTier = currentUser?.packageTier || 'free';
  const isLoggedInStudent = currentUser?.role === 'student';
  const studentVideoPrice = VIDEO_COURSE_PRICES[studentTier];

  const activeVideoPackages = useMemo(
    () => videoPackages.filter((v) => v.isActive),
    [videoPackages]
  );

  const selectedPackage = useMemo(
    () => activeVideoPackages.find((p) => p.id === selectedPackageId) || null,
    [activeVideoPackages, selectedPackageId]
  );

  useEffect(() => {
    if (selectedPackageId && !activeVideoPackages.some((p) => p.id === selectedPackageId)) {
      setSelectedPackageId(null);
    }
  }, [activeVideoPackages, selectedPackageId]);

  if (!isLoggedInStudent) {
    return (
      <div className="space-y-8">
        <LecturerVideoCoursesSection variant="full" />
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 text-[#092B63] text-[11px] font-black">
              <Video className="w-3.5 h-3.5" />
              <span>පාඩම් 60 සම්පූර්ණ වීඩියෝ පැකේජය (Life Time)</span>
            </div>
            <h3 className="text-lg font-black text-slate-900">
              EPS-TOPIK පෙළපොත් 1 &amp; 2 පාඩම් 60 සම්පූර්ණ වීඩියෝ පාඨමාලාව
            </h3>
            <p className="text-xs text-slate-600 max-w-2xl">
              පාඩම් 60 Life Time වීඩියෝ පැකේජය මිලදී ගැනීමට හෝ ඔබගේ ගිණුමෙන් නැරඹීමට කරුණාකර ගිණුමට පිවිසෙන්න (Login) හෝ පැකේජයක් තෝරාගන්න.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveModal('login')}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#092B63] text-xs font-black cursor-pointer"
            >
              ගිණුමට පිවිසෙන්න (Login)
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCheckoutPackage('video_course');
                setActiveModal('checkout');
              }}
              className="px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-black cursor-pointer"
            >
              වීඩියෝ පැකේජය ලබාගන්න
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (currentUser?.isActive !== true) {
    return (
      <div className="bg-white rounded-2xl border border-amber-200 p-6 sm:p-8 text-center space-y-4 shadow-xs">
        <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <div className="inline-block px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 text-[11px] font-black uppercase tracking-wider">
          Pending Admin Activation
        </div>
        <h2 className="text-lg sm:text-xl font-black text-slate-900">
          වීඩියෝ පාඨමාලා විවෘත කිරීමට Admin අනුමැතිය අවශ්‍යයි
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
          ඔබගේ ගිණුම Admin විසින් සක්‍රිය කළ පසු වීඩියෝ පාඨමාලා මිලදී ගැනීම හා නැරඹීම සිදු කළ හැක.
        </p>
      </div>
    );
  }

  const tierPricingList: { tier: PackageTier; label: string; price: number }[] = [
    { tier: 'free', label: 'නොමිලේ (Free)', price: VIDEO_COURSE_PRICES.free },
    { tier: 'silver', label: 'Silver සිසුන්', price: VIDEO_COURSE_PRICES.silver },
    { tier: 'gold', label: 'Gold සිසුන්', price: VIDEO_COURSE_PRICES.gold },
    { tier: 'premium', label: 'Premium සිසුන්', price: VIDEO_COURSE_PRICES.premium },
  ];

  const readWatchedCount = (pkgId: string): number => {
    try {
      const raw = sessionStorage.getItem(`eps_watched_${pkgId}`);
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as Record<string, boolean>;
      return Object.values(parsed).filter(Boolean).length;
    } catch {
      return 0;
    }
  };

  return (
    <div className="space-y-8">
      <LecturerVideoCoursesSection variant="full" />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#092B63] flex items-center justify-center shrink-0">
            <Film className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-black text-slate-900">
                පාඩම් 60 සම්පූර්ණ වීඩියෝ පාඨමාලා (Video Categories)
              </h2>
              {hasVideoPackageAccess ? (
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-black flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Lifetime Active</span>
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-black">
                  වෙනම Lifetime පැකේජයකි · රු. {studentVideoPrice.toLocaleString()}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {hasVideoPackageAccess
                ? selectedPackage
                  ? `${selectedPackage.title} — තම්නේල් මත ක්ලික් කර වීඩියෝ නරඹන්න.`
                  : 'ඔබට අවශ්‍ය වීඩියෝ කැටගරිය මත ටච් කර අදාළ පාඩම් වීඩියෝ ලැයිස්තුව විවෘත කරගන්න.'
                : 'Silver, Gold සහ Premium පැකේජ හිමි සිසුන් ඇතුළු සියලුම සිසුන් පාඩම් 60 වීඩියෝ පැකේජය වෙනම මුදල් ගෙවා (Life Time) ලබා ගත යුතුය.'}
            </p>
          </div>
        </div>

        {hasVideoPackageAccess && selectedPackage && (
          <button
            type="button"
            onClick={() => setSelectedPackageId(null)}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#092B63] flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>සියලුම වීඩියෝ කැටගරි ({activeVideoPackages.length})</span>
          </button>
        )}
      </div>

      {!hasVideoPackageAccess ? (
        <div className="bg-white rounded-2xl border border-amber-200 p-4 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black">
                <Lock className="w-3.5 h-3.5 text-amber-600" />
                <span>වෙනම මිලදී ගත යුතු Life Time වීඩියෝ පැකේජය</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                පාඩම් 60 සම්පූර්ණ වීඩියෝ පාඨමාලාව — ඔබට රු. {studentVideoPrice.toLocaleString()} පමණයි!
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                ඔබ දැනට <strong className="uppercase text-[#092B63]">{studentTier}</strong> පැකේජයේ සිටින බැවින් ඔබට මෙම සම්පූර්ණ පාඩම් 60 වීඩියෝ පැකේජය ජීවිත කාලයටම (<strong>Life Time</strong>) විවෘත කර ගැනීම සඳහා ගෙවිය යුත්තේ{' '}
                <strong className="text-[#092B63]">රු. {studentVideoPrice.toLocaleString()}</strong> ක් පමණි.
                (Silver, Gold හෝ Premium පැකේජ හිමි සිසුන්ද මෙම පැකේජය වෙනම ලබා ගත යුතුය.)
              </p>
            </div>

            <div className="w-full lg:w-auto lg:min-w-[230px] shrink-0 bg-[#092B63] bg-linear-to-br from-[#092B63] to-[#123d85] text-white rounded-2xl p-5 text-center space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                ඔබේ {studentTier.toUpperCase()} ගිණුම සඳහා මිල
              </div>
              <div className="text-3xl font-black tabular-nums">
                රු. {studentVideoPrice.toLocaleString()}
              </div>
              <div className="text-[11px] text-blue-200 font-semibold">
                සදාකාලික ප්‍රවේශය · Life Time Access
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-700">
              සියලුම පැකේජ මට්ටම් සඳහා වීඩියෝ පැකේජ මිල ගණන් (Life Time):
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {tierPricingList.map((item) => {
                const isMine = item.tier === studentTier;
                return (
                  <div
                    key={item.tier}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isMine
                        ? 'border-[#092B63] bg-blue-50/70 ring-2 ring-[#092B63]/20'
                        : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-slate-600">{item.label}</span>
                      {isMine && (
                        <span className="text-[10px] font-black bg-[#092B63] text-white px-2 py-0.5 rounded">
                          ඔබේ මිල
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-lg font-black mt-1 tabular-nums ${
                        isMine ? 'text-[#092B63]' : 'text-slate-800'
                      }`}
                    >
                      රු. {item.price.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-slate-500">Life Time (පාඩම් 60)</div>
                  </div>
                );
              })}
            </div>
          </div>

          {hasPendingVideoOrder ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-amber-900 font-bold">
                <Clock className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  ඔබගේ පාඩම් 60 වීඩියෝ පැකේජ ගෙවීම් ස්ලිප්පත Admin පරීක්ෂාවේ පවතී (Pending Verification). අනුමත වූ සැණින් සියලුම වීඩියෝ 60 ස්වයංක්‍රියව විවෘත වේ.
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  Premium සිසුන්ට Life Time රු. 3,000ක් පමණි! ඔබගේ පැවති පැකේජය එලෙසම පවතී.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCheckoutPackage('video_course');
                  setActiveModal('checkout');
                }}
                className="w-full sm:w-auto px-4 sm:px-6 py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-black inline-flex items-center justify-center text-center gap-2 shadow-sm cursor-pointer"
              >
                <Video className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  පාඩම් 60 වීඩියෝ පැකේජය ලබාගන්න (රු. {studentVideoPrice.toLocaleString()} · Life Time)
                </span>
              </button>
            </div>
          )}
        </div>
      ) : activeVideoPackages.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-600">
          ඔබගේ වීඩියෝ පැකේජය සක්‍රියයි! Admin විසින් වීඩියෝ පාඩම් එක් කළ වහාම මෙතැනින් නැරඹිය හැක.
        </div>
      ) : !selectedPackage ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {activeVideoPackages.map((pkg, idx) => {
            const watchedCount = readWatchedCount(pkg.id);
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => setSelectedPackageId(pkg.id)}
                className="group bg-white rounded-2xl border border-slate-200 hover:border-[#092B63] hover:shadow-md p-5 text-left transition-all flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#092B63] group-hover:bg-[#092B63] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                      <FolderOpen className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[10px] font-black tabular-nums">
                        කැටගරි {String(idx + 1).padStart(2, '0')}
                      </span>
                      {pkg.totalLessons && (
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-black tabular-nums">
                          පාඩම් {pkg.totalLessons}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-base font-black text-slate-900 group-hover:text-[#092B63] transition-colors line-clamp-2">
                      {pkg.title}
                    </h3>
                    {pkg.koreanTitle && (
                      <p className="text-xs font-semibold text-indigo-700 truncate">
                        {pkg.koreanTitle}
                      </p>
                    )}
                    {pkg.descriptionSinhala && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed pt-0.5">
                        {pkg.descriptionSinhala}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  {watchedCount > 0 ? (
                    <span className="text-emerald-700 font-bold flex items-center gap-1 tabular-nums">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>නැරඹූ පාඩම්: {watchedCount}</span>
                    </span>
                  ) : (
                    <span className="text-slate-500 font-semibold">වීඩියෝ පාඩම් ලැයිස්තුව</span>
                  )}
                  <span className="font-extrabold text-[#092B63] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>විවෘත කරන්න</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {activeVideoPackages.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pb-1">
              {activeVideoPackages.map((pkg) => {
                const isActive = pkg.id === selectedPackage.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setSelectedPackageId(pkg.id)}
                    className={`px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold sm:whitespace-nowrap text-left border transition-colors cursor-pointer max-w-full ${
                      isActive
                        ? 'bg-[#092B63] text-white border-[#092B63] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
                    }`}
                  >
                    {pkg.title}
                  </button>
                );
              })}
            </div>
          )}

          <SingleVideoPackageViewer
            pkg={selectedPackage}
            onBack={() => setSelectedPackageId(null)}
          />
        </div>
      )}
    </div>
  );
};
