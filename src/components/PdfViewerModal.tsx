import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  AlertCircle,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns2,
  Download,
  Hand,
  Info,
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
import { useApp } from '../context/AppContext';
import { extractCleanMediaUrl, extractGoogleDriveFileId } from '../utils/imageUtils';
import { loadPdfDocumentCached } from '../utils/pdfEngine';

interface PdfPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  targetWidth: number;
  rotation: number;
  defaultAspectRatio: number;
  isNearViewport: boolean;
  isHighlighted?: boolean;
  initialPreviewUrl?: string;
}

const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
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
      className={`relative mx-auto bg-white shadow-2xl rounded-sm shrink-0 select-none transition-shadow ${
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

interface PdfThumbnailTileProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  isActive: boolean;
  isMatch: boolean;
  onSelect: (pageNum: number) => void;
}

const PdfThumbnailTile: React.FC<PdfThumbnailTileProps> = ({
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
        const scale = 112 / baseVp.width;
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
      className={`w-full flex flex-col items-center gap-1.5 p-2 rounded-xl transition-all cursor-pointer ${
        isActive
          ? 'bg-blue-600/25 ring-2 ring-blue-400'
          : isMatch
          ? 'bg-amber-500/20 ring-1 ring-amber-400'
          : 'hover:bg-white/10'
      }`}
    >
      <div className="w-full max-w-[112px] aspect-[3/4] bg-white rounded overflow-hidden shadow-sm border border-slate-500/40 flex items-center justify-center">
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

interface PdfViewerModalProps {
  title: string;
  rawPdfUrl: string;
  downloadUrl: string | null;
  onClose: () => void;
}

export const PdfViewerModal: React.FC<PdfViewerModalProps> = ({
  title,
  rawPdfUrl,
  downloadUrl,
  onClose,
}) => {
  const { canDownloadPaidContent, setNotification } = useApp();
  const cleanUrl = extractCleanMediaUrl(rawPdfUrl);

  const handleDownloadClick = () => {
    if (!canDownloadPaidContent) {
      setNotification('කරුණාකර ඩව්න්ලෝඩ් කිරීමට පැකේජයක් මිළදී ගන්න');
      return;
    }
    if (!downloadUrl) return;
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.target = '_blank';
    a.rel = 'noreferrer';
    a.download = `${title.replace(/[^a-zA-Z0-9_-]+/g, '_') || 'document'}.pdf`;
    a.click();
  };

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [zoomPercent, setZoomPercent] = useState(100);
  const [fitMode, setFitMode] = useState<'width' | 'page' | 'actual'>('width');
  const [viewMode, setViewMode] = useState<'continuous' | 'single' | 'facing'>('continuous');
  const [rotation, setRotation] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'pages' | 'bookmarks'>('pages');
  const [bookmarkedPages, setBookmarkedPages] = useState<number[]>([]);
  const [isHandTool, setIsHandTool] = useState(false);
  const [readerTheme, setReaderTheme] = useState<'dark' | 'light' | 'sepia'>('dark');
  const [showDocInfo, setShowDocInfo] = useState(false);

  const [showFindBar, setShowFindBar] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findMatches, setFindMatches] = useState<number[]>([]);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [isSearchingPdf, setIsSearchingPdf] = useState(false);

  const [defaultAspectRatio, setDefaultAspectRatio] = useState(1.414);
  const [firstPagePreviewUrl, setFirstPagePreviewUrl] = useState<string | undefined>(undefined);
  const [viewportDims, setViewportDims] = useState({ width: 960, height: 680 });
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
    setBookmarkedPages([]);
  }, [cleanUrl]);

  const darkTheme = readerTheme === 'dark';

  const modalRootRef = useRef<HTMLDivElement | null>(null);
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

  // Inject strict print-blocking stylesheet while PDF Reader is open
  useEffect(() => {
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-eps-no-print', 'true');
    styleEl.textContent = '@media print { html, body { display: none !important; visibility: hidden !important; } }';
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }, []);

  // Sync browser Fullscreen state cleanly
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
      if (!isFullscreen && modalRootRef.current?.requestFullscreen) {
        await modalRootRef.current.requestFullscreen();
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

  // Track viewer container dimensions cleanly for responsive Fit-Width / Fit-Page sizing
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

  // Instant load from shared pre-warmed worker & cache (sub-second open)
  useEffect(() => {
    if (!cleanUrl) {
      setErrorMsg('වලංගු PDF ලින්ක් එකක් හමු නොවීය.');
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
            : 'PDF ගොනුව පෙන්වීමේදී දෝෂයක් ඇතිවිය. නැවත උත්සාහ කරන්න.'
        );
        setIsLoadingDoc(false);
      });

    return () => {
      cancelled = true;
      if (page2Timer) window.clearTimeout(page2Timer);
      handle.release();
    };
  }, [cleanUrl, reloadNonce]);

  // Calculate LARGE crisp page display width
  const effectiveAspect = rotation % 180 === 90 ? 1 / defaultAspectRatio : defaultAspectRatio;
  const maxAvailableWidth = Math.max(180, viewportDims.width - 28);
  const maxAvailableHeight = Math.max(320, viewportDims.height - 32);
  const singleOrFacingMaxW =
    viewMode === 'facing' ? Math.max(170, Math.floor((maxAvailableWidth - 20) / 2)) : maxAvailableWidth;
  const baseWidthForFit =
    fitMode === 'page'
      ? Math.min(singleOrFacingMaxW, Math.floor(maxAvailableHeight / effectiveAspect), 1200)
      : fitMode === 'actual'
      ? Math.min(singleOrFacingMaxW, 820)
      : Math.min(singleOrFacingMaxW, 1280);
  const targetPageWidth = Math.max(160, Math.round(baseWidthForFit * (zoomPercent / 100)));

  // Observe visible pages in Continuous Scroll mode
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
      if (viewMode === 'continuous' || viewMode === 'facing') {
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

  const toggleBookmarkPage = (p: number) => {
    setBookmarkedPages((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p].sort((a, b) => a - b)
    );
  };

  useEffect(() => {
    setPageInput(String(pageNumber));
  }, [pageNumber]);

  // In-PDF Text Search (Find inside document)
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

  // Strict Anti-Print / Anti-Save / Anti-Copy Keyboard & Shortcut Guard + Reader Navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const lower = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ['p', 's', 'c', 'u'].includes(lower)) {
        e.preventDefault();
        e.stopPropagation();
        if (lower === 's' && !canDownloadPaidContent) {
          setNotification('කරුණාකර ඩව්න්ලෝඩ් කිරීමට පැකේජයක් මිළදී ගන්න');
        }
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
        } else {
          onClose();
        }
      }
      if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT') {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          jumpToPage(pageNumber + 1);
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          jumpToPage(pageNumber - 1);
        } else if (e.key === '+' || e.key === '=') {
          setZoomPercent((z) => Math.min(250, z + 15));
        } else if (e.key === '-') {
          setZoomPercent((z) => Math.max(50, z - 15));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [pageNumber, isFullscreen, showFindBar, jumpToPage, onClose, canDownloadPaidContent, setNotification]);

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
      ref={modalRootRef}
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-xs select-none print:hidden ${
        isFullscreen ? 'p-0' : 'p-1 sm:p-3'
      }`}
    >
      <div
        className={`relative w-full shadow-2xl border border-slate-700 overflow-hidden flex flex-col ${
          darkTheme ? 'bg-[#1e2126]' : 'bg-white'
        } ${isFullscreen ? 'h-dvh max-w-none rounded-none' : 'max-w-[96vw] h-[95dvh] rounded-2xl'}`}
      >
        {/* Top Acrobat-Style Title Bar (No Share, No Print buttons) */}
        <div className="bg-[#092B63] text-white px-3 sm:px-4 py-2 flex items-center justify-between gap-2 shrink-0 border-b border-blue-900">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
            <h3 className="font-extrabold text-xs sm:text-sm truncate">{title}</h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {cloudFallbackUrl && (
              <button
                type="button"
                onClick={() => setUseCloudFallback((f) => !f)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                  useCloudFallback
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 hover:bg-white/20 text-blue-100'
                }`}
                title="Cloud PDF Viewer වෙතින් කියවන්න"
              >
                <MonitorPlay className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">{useCloudFallback ? 'Reader Mode' : 'Cloud View'}</span>
              </button>
            )}
            {downloadUrl && (
              <button
                type="button"
                onClick={handleDownloadClick}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                title={canDownloadPaidContent ? 'PDF Download කරන්න' : 'PDF බාගත කිරීමට Silver / Gold / Premium පැකේජයක් අවශ්‍යයි'}
              >
                {canDownloadPaidContent ? (
                  <Download className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-amber-200" />
                )}
                <span className="hidden sm:inline">Download</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowDocInfo((s) => !s)}
              className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                showDocInfo ? 'bg-amber-400 text-slate-950' : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
              title="ලේඛන තොරතුරු (Document Properties)"
            >
              <Info className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-rose-500/80 flex items-center justify-center text-white cursor-pointer transition-colors"
              title="වසන්න"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Adobe PDF Reader Toolbar (Thumbnails, Navigation, Zoom Presets, Rotate, Hand Tool, View Mode, Search, Theme) */}
        {!useCloudFallback && numPages > 0 && !errorMsg && (
          <div
            className={`px-2.5 sm:px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 border-b ${
              darkTheme
                ? 'bg-[#2a2e35] border-slate-700 text-slate-100'
                : 'bg-slate-100 border-slate-300 text-slate-800'
            }`}
          >
            {/* Left Cluster: Sidebar Toggle + Full Page Navigation */}
            <div className="flex items-center gap-1 sm:gap-1.5">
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
                title="පිටු ලැයිස්තුව (Page Thumbnails)"
              >
                <PanelLeft className="w-4 h-4" />
              </button>

              <div className="h-4 w-px bg-slate-500/40 mx-0.5 hidden sm:block" />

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
                  className={`w-12 sm:w-14 px-1.5 py-1 rounded-lg border text-center font-bold tabular-nums focus:outline-none focus:ring-1 focus:ring-blue-500 ${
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

            {/* Center Cluster: Adobe-style Fit Mode + Zoom Controls */}
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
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
                  className={`px-2 sm:px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                    fitMode === 'width'
                      ? 'bg-blue-600 text-white'
                      : darkTheme
                      ? 'text-slate-300 hover:bg-slate-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  පළලට (Fit Width)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFitMode('page');
                    setZoomPercent(100);
                  }}
                  className={`px-2 sm:px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                    fitMode === 'page'
                      ? 'bg-blue-600 text-white'
                      : darkTheme
                      ? 'text-slate-300 hover:bg-slate-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  සම්පූර්ණ පිටුව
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
                title="කුඩා කරන්න (-)"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <select
                value={String(zoomPercent)}
                onChange={(e) => handleZoomSelectChange(e.target.value)}
                aria-label="Zoom Percentage"
                className={`px-2 py-1 rounded-lg border font-bold tabular-nums cursor-pointer focus:outline-none ${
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
                title="විශාල කරන්න (+)"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            {/* Right Cluster: Rotate L/R, Bookmark, Hand Pan Tool, 1/2/Scroll View, Find, Eye-Comfort Theme */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 270) % 360)}
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  darkTheme
                    ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                    : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
                }`}
                title="වමට හරවන්න (-90°)"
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
                onClick={() => toggleBookmarkPage(pageNumber)}
                className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                  bookmarkedPages.includes(pageNumber)
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : darkTheme
                    ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                    : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
                }`}
                title="මෙම පිටුව Bookmark කරන්න"
              >
                <Bookmark className="w-4 h-4" />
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
                title="Hand Tool (Drag කර Scroll කිරීම)"
              >
                <Hand className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setViewMode((m) =>
                    m === 'continuous' ? 'facing' : m === 'facing' ? 'single' : 'continuous'
                  )
                }
                className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  viewMode !== 'continuous'
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : darkTheme
                    ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200'
                    : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
                }`}
                title="Page Display Mode (Continuous / 2-Page Spread / Single Page)"
              >
                {viewMode === 'facing' ? (
                  <Columns2 className="w-3.5 h-3.5" />
                ) : (
                  <ScrollText className="w-3.5 h-3.5" />
                )}
                <span className="hidden lg:inline">
                  {viewMode === 'continuous'
                    ? 'Continuous'
                    : viewMode === 'facing'
                    ? '2-Page Spread'
                    : 'Single Page'}
                </span>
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
                title="පොත තුළ වචන සොයන්න (Find Ctrl+F)"
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setReaderTheme((t) => (t === 'dark' ? 'light' : t === 'light' ? 'sepia' : 'dark'))
                }
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  darkTheme
                    ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-amber-300'
                    : readerTheme === 'sepia'
                    ? 'border-amber-400 bg-amber-100 text-amber-900'
                    : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                }`}
                title="Reader Theme (Dark / Light / Sepia Reading Mode)"
              >
                {darkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {showDocInfo && (
          <div className="px-4 py-2.5 bg-slate-900 text-slate-100 border-b border-slate-700 text-xs flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex flex-wrap items-center gap-4">
              <span><strong>ලේඛනය:</strong> {title}</span>
              <span className="tabular-nums"><strong>මුළු පිටු:</strong> {numPages || '—'}</span>
              <span className="tabular-nums"><strong>වත්මන් පිටුව:</strong> {pageNumber}</span>
              <span><strong>View Mode:</strong> {viewMode}</span>
              <span><strong>Reading Protection:</strong> Read-Only (View Only)</span>
            </div>
            <button
              type="button"
              onClick={() => setShowDocInfo(false)}
              className="text-slate-300 hover:text-white font-bold cursor-pointer"
            >
              වසන්න
            </button>
          </div>
        )}

        {/* Find Bar */}
        {showFindBar && numPages > 0 && (
          <div
            className={`px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 ${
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
              className="flex items-center gap-2 flex-1 max-w-md"
            >
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={findQuery}
                  onChange={(e) => setFindQuery(e.target.value)}
                  placeholder="PDF එක තුළ වචනයක් හෝ පාඩමක් සොයන්න..."
                  className={`w-full pl-8 pr-3 py-1.5 rounded-lg border text-xs font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                    darkTheme
                      ? 'border-slate-600 bg-slate-800 text-white placeholder:text-slate-400'
                      : 'border-slate-300 bg-white text-slate-900'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={isSearchingPdf}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {isSearchingPdf ? 'සොයමින්...' : 'සොයන්න'}
              </button>
            </form>

            <div className="flex items-center gap-2">
              {findMatches.length > 0 ? (
                <>
                  <span className="font-bold tabular-nums text-amber-400">
                    පිටු {findMatches.length} ක හමුවිය ({activeMatchIdx + 1}/{findMatches.length})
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
              ) : findQuery.trim() && !isSearchingPdf ? (
                <span className="text-slate-400">ගැළපෙන පිටු හමු නොවීය</span>
              ) : null}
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

        {/* Workspace Area: Optional Left Page Thumbnails Sidebar + Large Main PDF Viewport */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Collapsible Adobe-Style Left Page Thumbnails & Bookmarks Sidebar */}
          {!useCloudFallback && showThumbnails && pdfDoc && numPages > 0 && !errorMsg && (
            <aside className="w-32 sm:w-48 bg-[#202328] border-r border-slate-700 overflow-y-auto p-2 space-y-2 shrink-0">
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-900">
                <button
                  type="button"
                  onClick={() => setSidebarTab('pages')}
                  className={`py-1 rounded text-[10px] font-bold cursor-pointer ${
                    sidebarTab === 'pages' ? 'bg-blue-600 text-white' : 'text-slate-400'
                  }`}
                >
                  පිටු ({numPages})
                </button>
                <button
                  type="button"
                  onClick={() => setSidebarTab('bookmarks')}
                  className={`py-1 rounded text-[10px] font-bold cursor-pointer ${
                    sidebarTab === 'bookmarks' ? 'bg-amber-500 text-slate-950' : 'text-slate-400'
                  }`}
                >
                  සලකුණු ({bookmarkedPages.length})
                </button>
              </div>
              {sidebarTab === 'pages' ? (
                Array.from({ length: numPages }, (_, idx) => idx + 1).map((pNum) => (
                  <PdfThumbnailTile
                    key={pNum}
                    pdfDoc={pdfDoc}
                    pageNum={pNum}
                    isActive={pNum === pageNumber}
                    isMatch={findMatches.includes(pNum)}
                    onSelect={(p) => jumpToPage(p)}
                  />
                ))
              ) : bookmarkedPages.length === 0 ? (
                <div className="text-[11px] text-slate-400 text-center py-6 px-2">
                  Bookmark කර ඇති පිටු නැත. Toolbar හි Bookmark අයිකනය ඔබන්න.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {bookmarkedPages.map((pNum) => (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => jumpToPage(pNum)}
                      className={`w-full px-3 py-2 rounded-lg text-left text-xs font-bold flex items-center justify-between cursor-pointer ${
                        pNum === pageNumber
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                      }`}
                    >
                      <span>පිටුව {pNum}</span>
                      <Bookmark className="w-3.5 h-3.5 text-amber-400 fill-current" />
                    </button>
                  ))}
                </div>
              )}
            </aside>
          )}

          {/* Scrollable PDF Reader Viewport */}
          <div
            ref={scrollContainerRef}
            onMouseDown={handlePanMouseDown}
            onMouseMove={handlePanMouseMove}
            onMouseUp={handlePanMouseUp}
            onMouseLeave={handlePanMouseUp}
            onContextMenu={(e) => e.preventDefault()}
            style={
              readerTheme === 'sepia'
                ? { filter: 'sepia(0.28) contrast(0.96)' }
                : undefined
            }
            className={`flex-1 overflow-auto overscroll-contain touch-pan-x touch-pan-y p-2 sm:p-5 relative select-none ${
              isHandTool ? 'cursor-grab active:cursor-grabbing' : ''
            } ${
              darkTheme ? 'bg-[#32363c]' : readerTheme === 'sepia' ? 'bg-[#e6decb]' : 'bg-slate-300'
            }`}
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
                {isLoadingDoc && (
                  <div className="min-h-full flex flex-col items-center justify-center gap-3 text-slate-200">
                    <Loader2 className="w-9 h-9 animate-spin text-amber-400" />
                    <div className="text-xs sm:text-sm font-bold">
                      PDF පොත විවෘත වෙමින් පවතී...
                    </div>
                  </div>
                )}

                {!isLoadingDoc && errorMsg && (
                  <div className="min-h-full flex items-center justify-center">
                    <div className="max-w-md bg-white p-6 rounded-2xl border border-amber-200 shadow-lg text-center space-y-4">
                      <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                        <AlertCircle className="w-6 h-6" />
                      </div>
                      <div className="text-sm font-bold text-slate-800">{errorMsg}</div>
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setUseCloudFallback(false);
                            setReloadNonce((n) => n + 1);
                          }}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                          <span>නැවත උත්සාහ කරන්න</span>
                        </button>
                        {cloudFallbackUrl && (
                          <button
                            type="button"
                            onClick={() => setUseCloudFallback(true)}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            <MonitorPlay className="w-4 h-4" />
                            <span>Cloud PDF Viewer</span>
                          </button>
                        )}
                        {downloadUrl && (
                          <button
                            type="button"
                            onClick={handleDownloadClick}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            <span>PDF ගොනුව Download කරන්න</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {!isLoadingDoc && !errorMsg && pdfDoc && numPages > 0 && (
                  <div
                    className={
                      viewMode === 'facing'
                        ? 'grid grid-cols-1 md:grid-cols-2 gap-4 items-start justify-items-center pb-10'
                        : 'space-y-5 pb-10'
                    }
                  >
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
                        <PdfPageCanvas
                          pdfDoc={pdfDoc}
                          pageNum={pNum}
                          targetWidth={targetPageWidth}
                          rotation={rotation}
                          defaultAspectRatio={defaultAspectRatio}
                          isNearViewport={
                            viewMode === 'single' || viewMode === 'facing' || visiblePageSet.has(pNum)
                          }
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
    </div>
  );
};
