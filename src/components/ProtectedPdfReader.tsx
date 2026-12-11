import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Hand,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  MonitorPlay,
  Moon,
  PanelLeft,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ScrollText,
  Search,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { extractCleanMediaUrl, extractGoogleDriveFileId } from '../utils/imageUtils';
import { loadPdfDocumentCached } from '../utils/pdfEngine';

interface ProtectedPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  targetWidth: number;
  rotation: number;
  defaultAspectRatio: number;
  isNearViewport: boolean;
  isHighlighted?: boolean;
  initialPreviewUrl?: string;
}

const ProtectedPageCanvas: React.FC<ProtectedPageCanvasProps> = ({
  pdfDoc,
  pageNum,
  targetWidth,
  rotation,
  defaultAspectRatio,
  isNearViewport,
  isHighlighted = false,
  initialPreviewUrl,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const [renderedSize, setRenderedSize] = useState<{ width: number; height: number }>({
    width: targetWidth,
    height: Math.round(targetWidth * defaultAspectRatio),
  });
  const [isRendering, setIsRendering] = useState(false);
  const [hasPaintedCanvas, setHasPaintedCanvas] = useState(false);

  useEffect(() => {
    setRenderedSize((prev) => ({
      width: targetWidth,
      height:
        prev.width > 0
          ? Math.round((prev.height / prev.width) * targetWidth)
          : Math.round(targetWidth * defaultAspectRatio),
    }));
  }, [targetWidth, defaultAspectRatio]);

  useEffect(() => {
    if (!isNearViewport) {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (canvasRef.current && canvasRef.current.width > 0) {
        canvasRef.current.width = 0;
        canvasRef.current.height = 0;
      }
      return;
    }

    let cancelled = false;
    setIsRendering(true);

    const drawPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1, rotation });
        const scaleFactor = Math.max(0.25, targetWidth / baseViewport.width);
        const viewport = page.getViewport({ scale: scaleFactor, rotation });

        const cssWidth = Math.floor(viewport.width);
        const cssHeight = Math.floor(viewport.height);
        setRenderedSize({ width: cssWidth, height: cssHeight });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const context = canvas.getContext('2d');
        if (!context) return;

        const rawDpr = Math.min(window.devicePixelRatio || 1, 1.75);
        const pixelBudgetDpr =
          cssWidth > 0 && cssHeight > 0
            ? Math.sqrt(10_000_000 / (cssWidth * cssHeight))
            : rawDpr;
        const dpr = Math.max(0.75, Math.min(rawDpr, pixelBudgetDpr));
        canvas.width = Math.floor(cssWidth * dpr);
        canvas.height = Math.floor(cssHeight * dpr);
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;

        if (renderTaskRef.current) {
          renderTaskRef.current.cancel();
          renderTaskRef.current = null;
        }

        context.setTransform(1, 0, 0, 1, 0, 0);
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        const renderTask = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        renderTaskRef.current = renderTask;
        await renderTask.promise;

        if (!cancelled) {
          setHasPaintedCanvas(true);
          setIsRendering(false);
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'RenderingCancelledException') return;
        if (!cancelled) {
          setIsRendering(false);
        }
      }
    };

    drawPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [pdfDoc, pageNum, targetWidth, rotation, isNearViewport]);

  const showInstantPreview = Boolean(initialPreviewUrl && rotation === 0 && (!hasPaintedCanvas || isRendering));

  return (
    <div
      style={{ width: `${renderedSize.width}px`, minHeight: `${renderedSize.height}px` }}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={`relative mx-auto bg-white shadow-2xl rounded-sm shrink-0 select-none ${
        isHighlighted
          ? 'ring-4 ring-amber-400 border border-amber-400'
          : 'border border-slate-400/50'
      }`}
    >
      {showInstantPreview && initialPreviewUrl && (
        <img
          src={initialPreviewUrl}
          alt={`Page ${pageNum}`}
          onContextMenu={(e) => e.preventDefault()}
          onDragStart={(e) => e.preventDefault()}
          className="w-full h-auto block rounded-sm pointer-events-none select-none"
        />
      )}
      <canvas
        ref={canvasRef}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        className={`block rounded-sm pointer-events-none select-none ${
          showInstantPreview ? 'absolute inset-0 opacity-0' : ''
        }`}
      />
      {isNearViewport && isRendering && !showInstantPreview && (
        <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-bold flex items-center gap-1.5 pointer-events-none">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>පිටුව {pageNum}</span>
        </div>
      )}
      {!isNearViewport && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 text-xs font-bold gap-2 pointer-events-none">
          <span>පිටුව {pageNum}</span>
        </div>
      )}
    </div>
  );
};

interface ProtectedThumbnailTileProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  isActive: boolean;
  isMatch: boolean;
  onSelect: (pageNum: number) => void;
}

const ProtectedThumbnailTile: React.FC<ProtectedThumbnailTileProps> = ({
  pdfDoc,
  pageNum,
  isActive,
  isMatch,
  onSelect,
}) => {
  const tileRef = useRef<HTMLButtonElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(pageNum <= 8);

  useEffect(() => {
    const el = tileRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
        }
      },
      { rootMargin: '180px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderThumb = async () => {
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;
        const baseVp = page.getViewport({ scale: 1 });
        const scale = 104 / baseVp.width;
        const vp = page.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({ canvas, canvasContext: ctx, viewport: vp });
        await renderTask.promise;
      } catch {
        // Ignore cancelled thumbnail render
      }
    };

    renderThumb();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, pageNum, isVisible]);

  return (
    <button
      ref={tileRef}
      type="button"
      onClick={() => onSelect(pageNum)}
      className={`w-full flex flex-col items-center gap-1 p-1.5 rounded-xl transition-all cursor-pointer ${
        isActive
          ? 'bg-blue-600/25 ring-2 ring-blue-400'
          : isMatch
          ? 'bg-amber-500/20 ring-1 ring-amber-400'
          : 'hover:bg-white/10'
      }`}
    >
      <div className="w-full max-w-[104px] aspect-[3/4] bg-white rounded overflow-hidden shadow-sm border border-slate-500/40 flex items-center justify-center">
        <canvas ref={canvasRef} className="block max-w-full pointer-events-none" />
      </div>
      <span
        className={`text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-full ${
          isActive ? 'bg-blue-600 text-white' : 'text-slate-300'
        }`}
      >
        {pageNum}
      </span>
    </button>
  );
};

interface ProtectedPdfReaderProps {
  title: string;
  rawPdfUrl: string;
  className?: string;
}

/**
 * Full-featured Adobe-style embedded PDF reader with strict copy/download/print/share/right-click protection.
 */
export const ProtectedPdfReader: React.FC<ProtectedPdfReaderProps> = ({
  title,
  rawPdfUrl,
  className = '',
}) => {
  const cleanUrl = extractCleanMediaUrl(rawPdfUrl);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoomPercent, setZoomPercent] = useState(100);
  const [fitMode, setFitMode] = useState<'width' | 'page'>('width');
  const [viewMode, setViewMode] = useState<'continuous' | 'single'>('continuous');
  const [rotation, setRotation] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [isHandTool, setIsHandTool] = useState(false);
  const [darkTheme, setDarkTheme] = useState(true);

  const [showFindBar, setShowFindBar] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findMatches, setFindMatches] = useState<number[]>([]);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [isSearchingPdf, setIsSearchingPdf] = useState(false);

  const [defaultAspectRatio, setDefaultAspectRatio] = useState(1.414);
  const [firstPagePreviewUrl, setFirstPagePreviewUrl] = useState<string | undefined>(undefined);
  const [viewportDims, setViewportDims] = useState({ width: 820, height: 660 });
  const [visiblePageSet, setVisiblePageSet] = useState<Set<number>>(() => new Set([1]));
  const [isLoadingDoc, setIsLoadingDoc] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [useCloudFallback, setUseCloudFallback] = useState(false);

  const cloudFallbackUrl = useMemo(() => {
    if (!cleanUrl) return '';
    if (cleanUrl.startsWith('/') && !cleanUrl.startsWith('//')) return '';
    const driveId = extractGoogleDriveFileId(cleanUrl);
    if (driveId) return `https://drive.google.com/file/d/${driveId}/preview`;
    return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(cleanUrl)}`;
  }, [cleanUrl]);

  useEffect(() => {
    setUseCloudFallback(false);
  }, [cleanUrl]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageWrapperRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const textCacheRef = useRef<Map<number, string>>(new Map());
  const panStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({ active: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });

  // Strict Anti-Print Stylesheet
  useEffect(() => {
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-eps-no-print', 'true');
    styleEl.textContent = '@media print { html, body { display: none !important; visibility: hidden !important; } }';
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }, []);

  // Block Save/Print/Copy/Source shortcuts strictly
  useEffect(() => {
    const blockShortcuts = (e: KeyboardEvent) => {
      const lower = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'c', 'u'].includes(lower)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 'f') {
        e.preventDefault();
        setShowFindBar(true);
        return;
      }
      if (e.key === 'Escape') {
        if (showFindBar) {
          setShowFindBar(false);
        } else if (isFullscreen) {
          setIsFullscreen(false);
        }
      }
    };
    window.addEventListener('keydown', blockShortcuts, true);
    return () => window.removeEventListener('keydown', blockShortcuts, true);
  }, [isFullscreen, showFindBar]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isFullscreen]);

  const toggleFullscreen = async () => {
    try {
      if (!isFullscreen && rootRef.current?.requestFullscreen) {
        await rootRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else {
        setIsFullscreen((f) => !f);
      }
    } catch {
      setIsFullscreen((f) => !f);
    }
  };

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      setViewportDims({
        width: el.clientWidth,
        height: el.clientHeight,
      });
    };
    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isFullscreen, isLoadingDoc, showThumbnails]);

  useEffect(() => {
    if (!cleanUrl) {
      setErrorMsg('වලංගු PDF පත්‍රයක් සපයා නැත.');
      setIsLoadingDoc(false);
      return;
    }

    let cancelled = false;
    let page2Timer: number | null = null;
    textCacheRef.current.clear();

    const handle = loadPdfDocumentCached(cleanUrl, { forceReload: reloadNonce > 0 });
    const syncCached = handle.getSyncCached();

    if (syncCached) {
      setPdfDoc(syncCached.pdfDoc);
      setNumPages(syncCached.numPages);
      setDefaultAspectRatio(syncCached.defaultAspectRatio);
      setFirstPagePreviewUrl(syncCached.firstPagePreviewUrl);
      setPageNumber(1);
      setPageInput('1');
      setVisiblePageSet(new Set([1]));
      setErrorMsg(null);
      setIsLoadingDoc(false);
      page2Timer = window.setTimeout(() => {
        if (!cancelled && syncCached.numPages > 1) {
          setVisiblePageSet(new Set([1, 2]));
        }
      }, 120);
      return () => {
        cancelled = true;
        if (page2Timer) window.clearTimeout(page2Timer);
        handle.release();
      };
    }

    setIsLoadingDoc(true);
    setErrorMsg(null);
    setPdfDoc(null);
    setFirstPagePreviewUrl(undefined);
    setNumPages(0);
    setPageNumber(1);
    setPageInput('1');
    setVisiblePageSet(new Set([1]));

    handle.promise
      .then((loaded) => {
        if (cancelled) return;
        setDefaultAspectRatio(loaded.defaultAspectRatio);
        setFirstPagePreviewUrl(loaded.firstPagePreviewUrl);
        setPdfDoc(loaded.pdfDoc);
        setNumPages(loaded.numPages);
        setIsLoadingDoc(false);
        page2Timer = window.setTimeout(() => {
          if (!cancelled && loaded.numPages > 1) {
            setVisiblePageSet(new Set([1, 2]));
          }
        }, 120);
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error && err.message
            ? err.message
            : 'PDF ප්‍රශ්න පත්‍රය පූරණය කිරීමේදී දෝෂයක් ඇතිවිය. නැවත උත්සාහ කරන්න.'
        );
        setIsLoadingDoc(false);
      });

    return () => {
      cancelled = true;
      if (page2Timer) window.clearTimeout(page2Timer);
      handle.release();
    };
  }, [cleanUrl, reloadNonce]);

  const effectiveAspect = rotation % 180 === 90 ? 1 / defaultAspectRatio : defaultAspectRatio;
  const maxAvailableWidth = Math.max(180, viewportDims.width - 20);
  const maxAvailableHeight = Math.max(300, viewportDims.height - 32);
  const baseWidthForFit =
    fitMode === 'page'
      ? Math.min(maxAvailableWidth, Math.floor(maxAvailableHeight / effectiveAspect), 1160)
      : Math.min(maxAvailableWidth, 1240);
  const targetPageWidth = Math.max(170, Math.round(baseWidthForFit * (zoomPercent / 100)));

  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root || numPages === 0 || viewMode !== 'continuous') return;

    const ratios = new Map<number, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const p = Number((entry.target as HTMLElement).dataset.pageNum || '0');
          if (!p) continue;
          if (entry.isIntersecting) {
            ratios.set(p, entry.intersectionRatio);
          } else {
            ratios.delete(p);
          }
        }

        let bestPage = pageNumber;
        let bestRatio = -1;
        for (const [p, r] of ratios.entries()) {
          if (r > bestRatio) {
            bestRatio = r;
            bestPage = p;
          }
        }
        if (bestRatio > 0) {
          setPageNumber(bestPage);
        }

        const nextVisible = new Set<number>();
        const anchorPages = ratios.size > 0 ? Array.from(ratios.keys()) : [pageNumber];
        for (const p of anchorPages) {
          for (let offset = -1; offset <= 1; offset++) {
            const neighbor = p + offset;
            if (neighbor >= 1 && neighbor <= numPages) {
              nextVisible.add(neighbor);
            }
          }
        }
        setVisiblePageSet(nextVisible);
      },
      {
        root,
        rootMargin: '250px 0px',
        threshold: [0.05, 0.25, 0.5, 0.75],
      }
    );

    for (const el of pageWrapperRefs.current.values()) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [numPages, targetPageWidth, rotation, viewMode]);

  const jumpToPage = useCallback(
    (target: number) => {
      if (numPages <= 0) return;
      const clamped = Math.max(1, Math.min(numPages, target));
      setPageNumber(clamped);
      setPageInput(String(clamped));
      setVisiblePageSet((prev) => {
        const next = new Set(prev);
        for (let offset = -1; offset <= 1; offset++) {
          const n = clamped + offset;
          if (n >= 1 && n <= numPages) next.add(n);
        }
        return next;
      });
      if (viewMode === 'continuous') {
        const el = pageWrapperRefs.current.get(clamped);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } else if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [numPages, viewMode]
  );

  useEffect(() => {
    setPageInput(String(pageNumber));
  }, [pageNumber]);

  const runPdfTextSearch = async (queryText: string) => {
    const q = queryText.trim().toLowerCase();
    if (!pdfDoc || !q || numPages === 0) {
      setFindMatches([]);
      setActiveMatchIdx(0);
      return;
    }

    setIsSearchingPdf(true);
    const hits: number[] = [];
    for (let p = 1; p <= numPages; p++) {
      let text = textCacheRef.current.get(p);
      if (text === undefined) {
        try {
          const page = await pdfDoc.getPage(p);
          const tc = await page.getTextContent();
          text = tc.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ')
            .toLowerCase();
          textCacheRef.current.set(p, text);
        } catch {
          text = '';
        }
      }
      if (text.includes(q)) {
        hits.push(p);
      }
    }
    setFindMatches(hits);
    setActiveMatchIdx(0);
    setIsSearchingPdf(false);
    if (hits.length > 0) {
      jumpToPage(hits[0]);
    }
  };

  const handlePageJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (!Number.isNaN(parsed) && numPages > 0) {
      jumpToPage(parsed);
    }
  };

  const handleZoomSelectChange = (value: string) => {
    if (value === 'fit-width') {
      setFitMode('width');
      setZoomPercent(100);
    } else if (value === 'fit-page') {
      setFitMode('page');
      setZoomPercent(100);
    } else {
      const pct = parseInt(value, 10);
      if (!Number.isNaN(pct)) {
        setZoomPercent(pct);
      }
    }
  };

  const handlePanMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isHandTool || !scrollContainerRef.current) return;
    panStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: scrollContainerRef.current.scrollLeft,
      scrollTop: scrollContainerRef.current.scrollTop,
    };
  };

  const handlePanMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!panStateRef.current.active || !scrollContainerRef.current) return;
    const dx = e.clientX - panStateRef.current.startX;
    const dy = e.clientY - panStateRef.current.startY;
    scrollContainerRef.current.scrollLeft = panStateRef.current.scrollLeft - dx;
    scrollContainerRef.current.scrollTop = panStateRef.current.scrollTop - dy;
  };

  const handlePanMouseUp = () => {
    panStateRef.current.active = false;
  };

  const pagesToRender =
    viewMode === 'single'
      ? [pageNumber]
      : Array.from({ length: numPages }, (_, idx) => idx + 1);

  return (
    <div
      ref={rootRef}
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={`border border-slate-700 overflow-hidden flex flex-col select-none print:hidden ${
        darkTheme ? 'bg-[#1e2126]' : 'bg-white'
      } ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none h-screen' : `rounded-2xl shadow-sm ${className}`
      }`}
    >
      {/* Protected Reader Header (Download / Print / Share Intentionally Omitted) */}
      <div className="bg-[#092B63] text-white px-3.5 py-2 flex items-center justify-between gap-2 shrink-0 border-b border-blue-900">
        <div className="flex items-center gap-2 min-w-0">
          <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <h3 className="font-extrabold text-xs sm:text-sm truncate">{title}</h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {cloudFallbackUrl && (
            <button
              type="button"
              onClick={() => setUseCloudFallback((f) => !f)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                useCloudFallback
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/10 hover:bg-white/20 text-blue-100'
              }`}
              title="Cloud PDF Viewer වෙතින් කියවන්න"
            >
              <MonitorPlay className="w-3.5 h-3.5" />
              <span>{useCloudFallback ? 'Reader Mode' : 'Cloud View'}</span>
            </button>
          )}
          <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold bg-white/10 text-blue-100 px-2 py-1 rounded">
            🔒 Protected Paper
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'ප්‍රශ්න පත්‍රය විශාල කර බලන්න (Fullscreen)'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Adobe-Style Reader Toolbar */}
      {!useCloudFallback && numPages > 0 && !errorMsg && (
        <div
          className={`px-2.5 sm:px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 border-b ${
            darkTheme
              ? 'bg-[#2a2e35] border-slate-700 text-slate-100'
              : 'bg-slate-100 border-slate-300 text-slate-800'
          }`}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowThumbnails((s) => !s)}
              className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                showThumbnails
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="පිටු ලැයිස්තුව"
            >
              <PanelLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => jumpToPage(1)}
              className={`p-1.5 rounded-lg border disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed hidden sm:inline-flex ${
                darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="පළමු පිටුව"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => jumpToPage(pageNumber - 1)}
              className={`p-1.5 rounded-lg border disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed ${
                darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="පෙර පිටුව"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <form onSubmit={handlePageJumpSubmit} className="flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={numPages}
                value={pageInput}
                onChange={(e) => setPageInput(e.target.value)}
                onBlur={handlePageJumpSubmit}
                className={`w-11 px-1 py-1 rounded-lg border text-center font-bold tabular-nums focus:outline-none ${
                  darkTheme
                    ? 'border-slate-600 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-900'
                }`}
              />
              <span className="font-bold tabular-nums opacity-80">/ {numPages}</span>
            </form>

            <button
              type="button"
              disabled={pageNumber >= numPages}
              onClick={() => jumpToPage(pageNumber + 1)}
              className={`p-1.5 rounded-lg border disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed ${
                darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="ඊළඟ පිටුව"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={pageNumber >= numPages}
              onClick={() => jumpToPage(numPages)}
              className={`p-1.5 rounded-lg border disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed hidden sm:inline-flex ${
                darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="අවසාන පිටුව"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <div
              className={`flex items-center rounded-lg border overflow-hidden ${
                darkTheme ? 'border-slate-600 bg-slate-800' : 'border-slate-300 bg-white'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setFitMode('width');
                  setZoomPercent(100);
                }}
                className={`px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                  fitMode === 'width'
                    ? 'bg-blue-600 text-white'
                    : darkTheme
                    ? 'text-slate-300 hover:bg-slate-700'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                පළලට
              </button>
              <button
                type="button"
                onClick={() => {
                  setFitMode('page');
                  setZoomPercent(100);
                }}
                className={`px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                  fitMode === 'page'
                    ? 'bg-blue-600 text-white'
                    : darkTheme
                    ? 'text-slate-300 hover:bg-slate-700'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                පිටුවට
              </button>
            </div>

            <button
              type="button"
              onClick={() => setZoomPercent((z) => Math.max(50, z - 15))}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="කුඩා කරන්න"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <select
              value={String(zoomPercent)}
              onChange={(e) => handleZoomSelectChange(e.target.value)}
              aria-label="Zoom Percentage"
              className={`px-1.5 py-1 rounded-lg border font-bold tabular-nums cursor-pointer focus:outline-none ${
                darkTheme
                  ? 'border-slate-600 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-900'
              }`}
            >
              {![50, 75, 100, 125, 150, 175, 200, 250].includes(zoomPercent) && (
                <option value={String(zoomPercent)}>{zoomPercent}%</option>
              )}
              <option value="50">50%</option>
              <option value="75">75%</option>
              <option value="100">100%</option>
              <option value="125">125%</option>
              <option value="150">150%</option>
              <option value="175">175%</option>
              <option value="200">200%</option>
              <option value="250">250%</option>
              <option value="fit-width">Fit Width</option>
              <option value="fit-page">Fit Page</option>
            </select>

            <button
              type="button"
              onClick={() => setZoomPercent((z) => Math.min(250, z + 15))}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="විශාල කරන්න"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setRotation((r) => (r + 270) % 360)}
              className={`p-1.5 rounded-lg border cursor-pointer hidden md:inline-flex ${
                darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="වමට හරවන්න"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="දකුණට හරවන්න (Rotate 90°)"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsHandTool((h) => !h)}
              className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                isHandTool
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="Hand Tool"
            >
              <Hand className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() =>
                setViewMode((m) => (m === 'continuous' ? 'single' : 'continuous'))
              }
              className={`p-1.5 rounded-lg border cursor-pointer ${
                viewMode === 'single'
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title={viewMode === 'continuous' ? 'Single Page View' : 'Continuous Scroll'}
            >
              <ScrollText className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowFindBar((s) => !s)}
              className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                showFindBar
                  ? 'bg-amber-500 border-amber-400 text-slate-950'
                  : darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
              }`}
              title="Find (Ctrl+F)"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setDarkTheme((d) => !d)}
              className={`p-1.5 rounded-lg border cursor-pointer ${
                darkTheme
                  ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-amber-300'
                  : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
              }`}
              title={darkTheme ? 'Light Background' : 'Dark Background'}
            >
              {darkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {/* Find Bar */}
      {showFindBar && numPages > 0 && (
        <div
          className={`px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 ${
            darkTheme
              ? 'bg-slate-900 border-slate-700 text-slate-100'
              : 'bg-slate-50 border-slate-300 text-slate-900'
          }`}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runPdfTextSearch(findQuery);
            }}
            className="flex items-center gap-2 flex-1 max-w-sm"
          >
            <input
              type="text"
              autoFocus
              value={findQuery}
              onChange={(e) => setFindQuery(e.target.value)}
              placeholder="ප්‍රශ්න පත්‍රය තුළ සොයන්න..."
              className={`w-full px-3 py-1 rounded-lg border text-xs font-medium focus:outline-none ${
                darkTheme
                  ? 'border-slate-600 bg-slate-800 text-white placeholder:text-slate-400'
                  : 'border-slate-300 bg-white text-slate-900'
              }`}
            />
            <button
              type="submit"
              disabled={isSearchingPdf}
              className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {isSearchingPdf ? '...' : 'සොයන්න'}
            </button>
          </form>

          <div className="flex items-center gap-1.5">
            {findMatches.length > 0 && (
              <>
                <span className="font-bold tabular-nums text-amber-400">
                  {activeMatchIdx + 1}/{findMatches.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const prev = (activeMatchIdx - 1 + findMatches.length) % findMatches.length;
                    setActiveMatchIdx(prev);
                    jumpToPage(findMatches[prev]);
                  }}
                  className="p-1 rounded border border-slate-600 hover:bg-slate-700 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = (activeMatchIdx + 1) % findMatches.length;
                    setActiveMatchIdx(next);
                    jumpToPage(findMatches[next]);
                  }}
                  className="p-1 rounded border border-slate-600 hover:bg-slate-700 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setShowFindBar(false);
                setFindMatches([]);
              }}
              className="p-1 rounded hover:bg-slate-700/60 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area: Left Page Thumbnails + Large Protected PDF Viewport */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {!useCloudFallback && showThumbnails && pdfDoc && numPages > 0 && !errorMsg && (
          <aside className="w-28 sm:w-40 bg-[#202328] border-r border-slate-700 overflow-y-auto p-1.5 sm:p-2 space-y-2 shrink-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 pb-1 border-b border-slate-700">
              පිටු ({numPages})
            </div>
            {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pNum) => (
              <ProtectedThumbnailTile
                key={pNum}
                pdfDoc={pdfDoc}
                pageNum={pNum}
                isActive={pNum === pageNumber}
                isMatch={findMatches.includes(pNum)}
                onSelect={(p) => jumpToPage(p)}
              />
            ))}
          </aside>
        )}

        <div
          ref={scrollContainerRef}
          onMouseDown={handlePanMouseDown}
          onMouseMove={handlePanMouseMove}
          onMouseUp={handlePanMouseUp}
          onMouseLeave={handlePanMouseUp}
          onContextMenu={(e) => e.preventDefault()}
          className={`flex-1 overflow-auto overscroll-contain touch-pan-x touch-pan-y p-2 sm:p-4 relative select-none ${
            isHandTool ? 'cursor-grab active:cursor-grabbing' : ''
          } ${darkTheme ? 'bg-[#32363c]' : 'bg-slate-300'}`}
        >
          {useCloudFallback && cloudFallbackUrl ? (
            <iframe
              src={cloudFallbackUrl}
              title={title}
              allow="autoplay; fullscreen"
              className="w-full h-full min-h-[420px] rounded-xl border-0 bg-white"
            />
          ) : (
            <>
              {!isLoadingDoc && errorMsg && (
                <div className="min-h-full flex items-center justify-center py-16">
                  <div className="max-w-sm bg-white p-6 rounded-2xl border border-amber-200 shadow-lg text-center space-y-4">
                    <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                      <AlertCircle className="w-6 h-6" />
                    </div>
                    <div className="text-xs font-bold text-slate-800">{errorMsg}</div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setUseCloudFallback(false);
                          setReloadNonce((n) => n + 1);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>නැවත උත්සාහ කරන්න</span>
                      </button>
                      {cloudFallbackUrl && (
                        <button
                          type="button"
                          onClick={() => setUseCloudFallback(true)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                        >
                          <MonitorPlay className="w-3.5 h-3.5" />
                          <span>Cloud PDF Viewer</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {!isLoadingDoc && !errorMsg && pdfDoc && numPages > 0 && (
            <div className="space-y-4 pb-8">
              {pagesToRender.map((pNum) => (
                <div
                  key={pNum}
                  data-page-num={pNum}
                  ref={(el) => {
                    if (el) {
                      pageWrapperRefs.current.set(pNum, el);
                    } else {
                      pageWrapperRefs.current.delete(pNum);
                    }
                  }}
                  className="flex flex-col items-center gap-1.5"
                >
                  <ProtectedPageCanvas
                    pdfDoc={pdfDoc}
                    pageNum={pNum}
                    targetWidth={targetPageWidth}
                    rotation={rotation}
                    defaultAspectRatio={defaultAspectRatio}
                    isNearViewport={viewMode === 'single' || visiblePageSet.has(pNum)}
                    isHighlighted={findMatches.includes(pNum)}
                    initialPreviewUrl={pNum === 1 ? firstPagePreviewUrl : undefined}
                  />
                  <div className="px-2.5 py-0.5 rounded-full bg-slate-900/75 text-slate-200 text-[11px] font-bold tabular-nums">
                    {pNum} / {numPages}
                  </div>
                  </div>
                ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
