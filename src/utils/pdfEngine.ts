import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { extractCleanMediaUrl } from './imageUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function ensureWorkerCompatibleSrc() {
  if (typeof window === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const needsWorkerPolyfills =
    typeof (Map.prototype as unknown as { getOrInsertComputed?: unknown }).getOrInsertComputed !== 'function' ||
    typeof (Uint8Array as unknown as { fromBase64?: unknown }).fromBase64 !== 'function' ||
    typeof (URL as unknown as { parse?: unknown }).parse !== 'function' ||
    typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== 'function' ||
    typeof Object.hasOwn !== 'function';

  if (!needsWorkerPolyfills) return;
  if (pdfjsLib.GlobalWorkerOptions.workerSrc.startsWith('blob:')) return;

  try {
    const absWorkerUrl = new URL(pdfWorkerUrl, window.location.href).href;
    const shim = [
      `if(!Object.hasOwn)Object.defineProperty(Object,"hasOwn",{configurable:true,writable:true,value:function(o,p){return Object.prototype.hasOwnProperty.call(Object(o),p);}});`,
      `if(!Promise.withResolvers)Object.defineProperty(Promise,"withResolvers",{configurable:true,writable:true,value:function(){var a,b,p=new Promise(function(r,j){a=r;b=j;});return{promise:p,resolve:a,reject:b};}});`,
      `if(!URL.parse)Object.defineProperty(URL,"parse",{configurable:true,writable:true,value:function(u,b){try{return b!==undefined?new URL(u,b):new URL(u);}catch{return null;}}});`,
      `if(!Map.prototype.getOrInsert)Object.defineProperty(Map.prototype,"getOrInsert",{configurable:true,writable:true,value:function(k,v){if(!this.has(k))this.set(k,v);return this.get(k);}});`,
      `if(!Map.prototype.getOrInsertComputed)Object.defineProperty(Map.prototype,"getOrInsertComputed",{configurable:true,writable:true,value:function(k,f){if(!this.has(k))this.set(k,f(k));return this.get(k);}});`,
      `if(!Uint8Array.fromBase64)Object.defineProperty(Uint8Array,"fromBase64",{configurable:true,writable:true,value:function(s,o){var c=String(s).replace(/\\s+/g,"");if((o&&o.alphabet==="base64url")||c.indexOf("-")!==-1||c.indexOf("_")!==-1)c=c.replace(/-/g,"+").replace(/_/g,"/");while(c.length%4!==0)c+="=";var b=atob(c),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}});`,
      `await import(${JSON.stringify(absWorkerUrl)});`,
    ].join('');
    const blob = new Blob([shim], { type: 'application/javascript' });
    pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(blob);
  } catch {
    // Fallback cleanly to default workerSrc
  }
}

export interface PdfInfoResult {
  ok: boolean;
  length: number;
  filename?: string;
  acceptRanges: boolean;
  errorCode?: string;
  message?: string;
}

export interface LoadedPdfResult {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  numPages: number;
  defaultAspectRatio: number;
  firstPagePreviewUrl?: string;
}

class ProxyPdfRangeTransport extends pdfjsLib.PDFDataRangeTransport {
  private readonly proxyUrl: string;
  private readonly controller: AbortController;
  private readonly onFatalError?: () => void;
  private readonly maxConcurrent = 6;
  private activeCount = 0;
  private aborted = false;
  private fatalTriggered = false;
  private queue: Array<{ begin: number; end: number }> = [];

  constructor(
    length: number,
    initialData: Uint8Array | null,
    proxyUrl: string,
    onFatalError?: () => void
  ) {
    super(length, initialData, false);
    this.proxyUrl = proxyUrl;
    this.controller = new AbortController();
    this.onFatalError = onFatalError;
  }

  requestDataRange(begin: number, end: number) {
    if (this.aborted || this.fatalTriggered) return;
    this.queue.push({ begin, end });
    this.pumpQueue();
  }

  private pumpQueue() {
    while (
      !this.aborted &&
      !this.fatalTriggered &&
      this.activeCount < this.maxConcurrent &&
      this.queue.length > 0
    ) {
      const next = this.queue.shift()!;
      this.activeCount++;
      this.fetchChunkWithRetry(next.begin, next.end).finally(() => {
        this.activeCount--;
        this.pumpQueue();
      });
    }
  }

  private async fetchChunkWithRetry(begin: number, end: number) {
    const inclusiveEnd = Math.max(begin, end - 1);
    const expectedLen = inclusiveEnd - begin + 1;

    for (let attempt = 1; attempt <= 3; attempt++) {
      if (this.aborted || this.fatalTriggered) return;
      const chunkController = new AbortController();
      const onParentAbort = () => chunkController.abort();
      this.controller.signal.addEventListener('abort', onParentAbort, { once: true });
      const timer = window.setTimeout(() => chunkController.abort(), 16000);

      try {
        const res = await fetch(this.proxyUrl, {
          headers: { Range: `bytes=${begin}-${inclusiveEnd}` },
          signal: chunkController.signal,
        });
        if (!res.ok && res.status !== 206) {
          throw new Error(`HTTP_${res.status}`);
        }
        const ab = await res.arrayBuffer();
        if (this.aborted || this.fatalTriggered) return;

        let bytes = new Uint8Array(ab);
        if (res.status === 200 && bytes.length > expectedLen && begin + expectedLen <= bytes.length) {
          bytes = bytes.subarray(begin, begin + expectedLen);
        }
        this.onDataRange(begin, bytes);
        return;
      } catch {
        if (this.aborted || this.controller.signal.aborted) return;
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 250 * attempt));
        }
      } finally {
        window.clearTimeout(timer);
        this.controller.signal.removeEventListener('abort', onParentAbort);
      }
    }

    if (!this.aborted && !this.fatalTriggered) {
      this.fatalTriggered = true;
      this.abort();
      this.onFatalError?.();
    }
  }

  abort() {
    this.aborted = true;
    this.queue = [];
    this.controller.abort();
  }
}

const MAX_CACHED_PDF_DOCS = 20;
const SMALL_PDF_DIRECT_LIMIT = 24 * 1024 * 1024;

let sharedWorker: pdfjsLib.PDFWorker | null = null;
const pdfInfoCache = new Map<string, PdfInfoResult>();
const pdfInfoInflight = new Map<string, Promise<PdfInfoResult>>();

interface DocCacheEntry {
  promise: Promise<LoadedPdfResult>;
  resolved?: LoadedPdfResult;
  loadingTask?: pdfjsLib.PDFDocumentLoadingTask | null;
  lastUsed: number;
  activeConsumers: number;
}

const docCache = new Map<string, DocCacheEntry>();
const warmedCatalogKeys = new Set<string>();
let backgroundPreloadStarted = false;

export function getSharedPdfWorker(): pdfjsLib.PDFWorker | undefined {
  try {
    ensureWorkerCompatibleSrc();
    if (!sharedWorker || sharedWorker.destroyed) {
      sharedWorker = new pdfjsLib.PDFWorker();
      sharedWorker.promise.catch(() => {});
    }
    return sharedWorker;
  } catch {
    return undefined;
  }
}

async function fetchPdfInfoCached(cleanUrl: string, forceRefresh = false): Promise<PdfInfoResult> {
  if (!forceRefresh) {
    const cached = pdfInfoCache.get(cleanUrl);
    if (cached && cached.ok) return cached;
  } else {
    pdfInfoCache.delete(cleanUrl);
  }

  const inflight = pdfInfoInflight.get(cleanUrl);
  if (inflight && !forceRefresh) return inflight;

  const job = (async (): Promise<PdfInfoResult> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(`/api/pdf-info?url=${encodeURIComponent(cleanUrl)}`, {
        signal: controller.signal,
      });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) {
        return {
          ok: false,
          length: 0,
          acceptRanges: false,
          message: 'PDF ප්‍රවාහ සේවාව මෙම සේවාදායකයේ සක්‍රිය නොවේ.',
        };
      }
      const data = (await res.json()) as PdfInfoResult;
      if (data.ok) {
        pdfInfoCache.set(cleanUrl, data);
      }
      return data;
    } finally {
      window.clearTimeout(timer);
    }
  })();

  pdfInfoInflight.set(cleanUrl, job);
  try {
    return await job;
  } finally {
    pdfInfoInflight.delete(cleanUrl);
  }
}

function evictOldestDocIfNeeded(excludeKey: string) {
  if (docCache.size < MAX_CACHED_PDF_DOCS) return;
  let oldestKey: string | null = null;
  let oldestTime = Infinity;
  for (const [k, entry] of docCache.entries()) {
    if (k === excludeKey || entry.activeConsumers > 0) continue;
    if (entry.lastUsed < oldestTime) {
      oldestTime = entry.lastUsed;
      oldestKey = k;
    }
  }
  if (oldestKey) {
    const entry = docCache.get(oldestKey);
    docCache.delete(oldestKey);
    if (entry?.loadingTask) {
      try {
        void entry.loadingTask.destroy().catch(() => {});
      } catch {}
    }
  }
}

export function loadPdfDocumentCached(
  rawUrl: string,
  options?: { forceReload?: boolean; timeoutMs?: number }
): {
  promise: Promise<LoadedPdfResult>;
  release: () => void;
  getSyncCached: () => LoadedPdfResult | null;
} {
  const cleanUrl = extractCleanMediaUrl(rawUrl);
  const forceReload = Boolean(options?.forceReload);
  const timeoutMs = options?.timeoutMs ?? 28000;

  if (!cleanUrl) {
    return {
      promise: Promise.reject(new Error('වලංගු PDF ලින්ක් එකක් හමු නොවීය.')),
      release: () => {},
      getSyncCached: () => null,
    };
  }

  // Ensure shared worker is booting immediately in parallel
  const worker = getSharedPdfWorker();

  if (forceReload) {
    const prev = docCache.get(cleanUrl);
    docCache.delete(cleanUrl);
    if (prev?.loadingTask && prev.activeConsumers <= 0) {
      try {
        void prev.loadingTask.destroy().catch(() => {});
      } catch {}
    }
  }

  const existing = docCache.get(cleanUrl);
  if (existing) {
    existing.lastUsed = Date.now();
    existing.activeConsumers += 1;
    let released = false;
    return {
      promise: existing.promise,
      getSyncCached: () => existing.resolved || null,
      release: () => {
        if (released) return;
        released = true;
        existing.activeConsumers = Math.max(0, existing.activeConsumers - 1);
      },
    };
  }

  evictOldestDocIfNeeded(cleanUrl);

  const entry: DocCacheEntry = {
    promise: Promise.resolve() as unknown as Promise<LoadedPdfResult>,
    lastUsed: Date.now(),
    activeConsumers: 1,
  };

  let activeRangeTransport: ProxyPdfRangeTransport | null = null;
  let activeLoadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

  entry.promise = (async (): Promise<LoadedPdfResult> => {
    let settled = false;
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      const timer = window.setTimeout(() => {
        if (!settled) {
          activeRangeTransport?.abort();
          if (activeLoadingTask) {
            try {
              void activeLoadingTask.destroy().catch(() => {});
            } catch {}
          }
          reject(
            new Error(
              'PDF ගොනුව විවෘත කිරීමට වැඩි වේලාවක් ගතවිය. කරුණාකර "නැවත උත්සාහ කරන්න" ඔබන්න.'
            )
          );
        }
      }, timeoutMs);
      void timer;
    });

    const loadWork = (async (): Promise<LoadedPdfResult> => {
      const commonOpts = {
        worker,
        cMapUrl: '/pdfjs/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/pdfjs/standard_fonts/',
        useSystemFonts: true,
        verbosity: pdfjsLib.VerbosityLevel.ERRORS,
      };

      const isLocalAsset = cleanUrl.startsWith('/') && !cleanUrl.startsWith('//');
      if (isLocalAsset) {
        activeLoadingTask = pdfjsLib.getDocument({
          ...commonOpts,
          url: cleanUrl,
        });
        entry.loadingTask = activeLoadingTask;
        activeLoadingTask.promise.catch(() => {});
        const loadedDoc = await activeLoadingTask.promise;
        const firstPage = await loadedDoc.getPage(1);
        const vp = firstPage.getViewport({ scale: 1 });
        const result: LoadedPdfResult = {
          pdfDoc: loadedDoc,
          numPages: loadedDoc.numPages,
          defaultAspectRatio: vp.width > 0 && vp.height > 0 ? vp.height / vp.width : 1.414,
        };
        entry.resolved = result;
        void renderPage1PreviewInBackground(firstPage, result);
        return result;
      }

      const info = await fetchPdfInfoCached(cleanUrl, forceReload);
      if (!info.ok) {
        throw new Error(
          info.message || 'PDF ගොනුව විවෘත කිරීමට නොහැකි විය. නැවත උත්සාහ කරන්න.'
        );
      }

      const proxyUrl = `/api/pdf-proxy?url=${encodeURIComponent(cleanUrl)}`;

      if (info.acceptRanges && info.length > SMALL_PDF_DIRECT_LIMIT) {
        let rangeFailed: ((err: Error) => void) | null = null;
        const rangeErrorPromise = new Promise<never>((_res, rej) => {
          rangeFailed = rej;
        });

        activeRangeTransport = new ProxyPdfRangeTransport(info.length, null, proxyUrl, () => {
          rangeFailed?.(
            new Error('PDF පිටු කියවීමේදී තාවකාලික ජාල බාධාවක් ඇතිවිය. නැවත උත්සාහ කරන්න.')
          );
        });

        activeLoadingTask = pdfjsLib.getDocument({
          ...commonOpts,
          range: activeRangeTransport,
          rangeChunkSize: 512 * 1024,
          disableAutoFetch: true,
          disableStream: true,
        });
        entry.loadingTask = activeLoadingTask;
        activeLoadingTask.promise.catch(() => {});
        const loadedDoc = await Promise.race([activeLoadingTask.promise, rangeErrorPromise]);
        const firstPage = await loadedDoc.getPage(1);
        const vp = firstPage.getViewport({ scale: 1 });
        const result: LoadedPdfResult = {
          pdfDoc: loadedDoc,
          numPages: loadedDoc.numPages,
          defaultAspectRatio: vp.width > 0 && vp.height > 0 ? vp.height / vp.width : 1.414,
        };
        entry.resolved = result;
        void renderPage1PreviewInBackground(firstPage, result);
        return result;
      }

      // Small/medium PDF (<= 24MB): load via proxy URL (instant once server-warmed!)
      activeLoadingTask = pdfjsLib.getDocument({
        ...commonOpts,
        url: proxyUrl,
        ...(info.length > 0 ? { length: info.length } : {}),
      });
      entry.loadingTask = activeLoadingTask;
      activeLoadingTask.promise.catch(() => {});
      const loadedDoc = await activeLoadingTask.promise;
      const firstPage = await loadedDoc.getPage(1);
      const vp = firstPage.getViewport({ scale: 1 });
      const result: LoadedPdfResult = {
        pdfDoc: loadedDoc,
        numPages: loadedDoc.numPages,
        defaultAspectRatio: vp.width > 0 && vp.height > 0 ? vp.height / vp.width : 1.414,
      };
      entry.resolved = result;
      void renderPage1PreviewInBackground(firstPage, result);
      return result;
    })();

    try {
      const res = await Promise.race([loadWork, timeoutPromise]);
      settled = true;
      return res;
    } catch (err) {
      settled = true;
      if (docCache.get(cleanUrl) === entry) {
        docCache.delete(cleanUrl);
      }
      throw err;
    }
  })();

  docCache.set(cleanUrl, entry);

  let released = false;
  return {
    promise: entry.promise,
    getSyncCached: () => entry.resolved || null,
    release: () => {
      if (released) return;
      released = true;
      entry.activeConsumers = Math.max(0, entry.activeConsumers - 1);
    },
  };
}

/**
 * Prefetch a PDF document silently on hover/touchstart/focus so clicking opens instantaneously (< 300ms).
 */
export function prefetchPdfOnIntent(rawUrl?: string) {
  const cleanUrl = extractCleanMediaUrl(rawUrl || '');
  if (!cleanUrl) return;
  if (docCache.has(cleanUrl)) return;

  const handle = loadPdfDocumentCached(cleanUrl);
  handle.promise
    .catch(() => {})
    .finally(() => {
      handle.release();
    });
}

/**
 * Warm shared pdf.js worker + backend Drive RAM cache + top priority books in background on section mount.
 */
export function warmPdfCatalog(allUrls: string[], priorityUrls: string[] = []) {
  if (typeof window === 'undefined') return;

  // 1. Pre-boot shared PDF worker immediately
  getSharedPdfWorker();

  const cleanAll = Array.from(
    new Set(allUrls.map((u) => extractCleanMediaUrl(u)).filter(Boolean))
  );
  const newToWarm = cleanAll.filter((u) => !warmedCatalogKeys.has(u));
  for (const u of newToWarm) warmedCatalogKeys.add(u);

  if (newToWarm.length > 0) {
    fetch('/api/pdf-warm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ urls: newToWarm.slice(0, 30) }),
    })
      .then((r) =>
        r.ok && (r.headers.get('content-type') || '').includes('application/json') ? r.json() : null
      )
      .then((data: { ok?: boolean; meta?: Record<string, PdfInfoResult> } | null) => {
        if (data?.meta) {
          for (const [u, info] of Object.entries(data.meta)) {
            if (info?.ok) {
              pdfInfoCache.set(u, info);
            }
          }
        }
      })
      .catch(() => {});
  }

  // 2. Background-preload top priority PDFs (e.g. Book 1 & Book 2 Page 1 metadata + first pages)
  const cleanPriority = priorityUrls
    .map((u) => extractCleanMediaUrl(u))
    .filter(Boolean)
    .slice(0, 3);

  if (!backgroundPreloadStarted && cleanPriority.length > 0) {
    backgroundPreloadStarted = true;
    const runPreload = async () => {
      await new Promise((r) => setTimeout(r, 250));
      for (const u of cleanPriority) {
        if (!docCache.has(u)) {
          const handle = loadPdfDocumentCached(u);
          try {
            const loaded = await handle.promise;
            // Ensure Page 1 preview bitmap finishes pre-rendering during idle preload
            if (!loaded.firstPagePreviewUrl) {
              try {
                const p1 = await loaded.pdfDoc.getPage(1);
                await renderPage1PreviewInBackground(p1, loaded);
              } catch {}
            }
          } catch {
            // ignore background preload errors
          } finally {
            handle.release();
          }
        }
        await new Promise((r) => setTimeout(r, 150));
      }
    };
    void runPreload();
  }
}

async function renderPage1PreviewInBackground(
  firstPage: pdfjsLib.PDFPageProxy,
  target: LoadedPdfResult
): Promise<void> {
  if (target.firstPagePreviewUrl || typeof document === 'undefined') return;
  try {
    const baseVp = firstPage.getViewport({ scale: 1 });
    const targetW = Math.min(1100, Math.max(720, baseVp.width));
    const vp = firstPage.getViewport({ scale: targetW / baseVp.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await firstPage.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
    target.firstPagePreviewUrl = canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    // ignore preview generation failures cleanly
  }
}
