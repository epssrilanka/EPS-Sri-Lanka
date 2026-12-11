import React, { useEffect, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { getSharedPdfWorker } from '../utils/pdfEngine';
import { extractCleanMediaUrl, formatGoogleDriveUrl } from '../utils/imageUtils';
import { Download, FileText, Loader2, X, ZoomIn, ZoomOut } from 'lucide-react';

interface PaymentSlipPreviewModalProps {
  slipUrl: string | null;
  onClose: () => void;
}

function isLikelyPdfSource(url: string): boolean {
  const lower = url.toLowerCase();
  if (lower.startsWith('data:application/pdf')) return true;
  const withoutQuery = lower.split('?')[0].split('#')[0];
  return withoutQuery.endsWith('.pdf');
}

function decodePdfDataUriToUint8Array(dataUri: string): Uint8Array {
  const commaIdx = dataUri.indexOf(',');
  const base64Part = commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : dataUri;
  const cleanB64 = base64Part.replace(/\s+/g, '');
  const binary = atob(cleanB64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeDataUriToBlob(dataUri: string): Blob {
  const commaIdx = dataUri.indexOf(',');
  const meta = commaIdx >= 0 ? dataUri.slice(0, commaIdx) : 'data:application/octet-stream;base64';
  const mimeMatch = meta.match(/^data:([^;]+)/i);
  const mime = mimeMatch?.[1] || 'application/octet-stream';
  const payload = commaIdx >= 0 ? dataUri.slice(commaIdx + 1) : '';
  if (meta.toLowerCase().includes(';base64')) {
    const bytes = decodePdfDataUriToUint8Array(dataUri);
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    return new Blob([buffer], { type: mime });
  }
  return new Blob([decodeURIComponent(payload)], { type: mime });
}

interface RenderedPage {
  pageNum: number;
  dataUrl: string;
  width: number;
  height: number;
}

export const PaymentSlipPreviewModal: React.FC<PaymentSlipPreviewModalProps> = ({
  slipUrl,
  onClose,
}) => {
  const [mode, setMode] = useState<'loading' | 'image' | 'pdf' | 'error'>('loading');
  const [pdfPages, setPdfPages] = useState<RenderedPage[]>([]);
  const [imageSrc, setImageSrc] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (!slipUrl) return;
    let cancelled = false;
    setPdfPages([]);
    setErrorMsg('');
    setZoom(1);

    const resolvedUrl = slipUrl.startsWith('data:')
      ? slipUrl
      : formatGoogleDriveUrl(extractCleanMediaUrl(slipUrl) || slipUrl);

    const loadPreview = async () => {
      try {
        // 1. Direct Image data URI
        if (resolvedUrl.startsWith('data:image/')) {
          if (!cancelled) {
            setImageSrc(resolvedUrl);
            setMode('image');
          }
          return;
        }

        // 2. Determine if PDF or remote URL (convert PDF to canvas pages via pdfjs-dist so Chrome NEVER blocks it)
        const shouldTryPdf = isLikelyPdfSource(resolvedUrl);

        if (shouldTryPdf) {
          setMode('loading');
          let bytes: Uint8Array;
          if (resolvedUrl.startsWith('data:application/pdf')) {
            bytes = decodePdfDataUriToUint8Array(resolvedUrl);
          } else {
            let res: Response | null = null;
            try {
              res = await fetch(resolvedUrl);
            } catch {
              res = null;
            }
            if (!res || !res.ok) {
              res = await fetch(`/api/pdf-proxy?url=${encodeURIComponent(resolvedUrl)}`);
            }
            if (!res.ok) {
              throw new Error(`HTTP ${res.status}`);
            }
            const ab = await res.arrayBuffer();
            bytes = new Uint8Array(ab);
          }

          if (cancelled) return;

          const worker = getSharedPdfWorker();
          const loadingTask = pdfjsLib.getDocument({
            data: bytes,
            worker,
            cMapUrl: '/pdfjs/cmaps/',
            cMapPacked: true,
            standardFontDataUrl: '/pdfjs/standard_fonts/',
            useSystemFonts: true,
            verbosity: pdfjsLib.VerbosityLevel.ERRORS,
          });

          const pdfDoc = await loadingTask.promise;
          const total = Math.min(pdfDoc.numPages, 15);
          const rendered: RenderedPage[] = [];

          for (let pageNum = 1; pageNum <= total; pageNum++) {
            if (cancelled) return;
            const page = await pdfDoc.getPage(pageNum);
            const viewport = page.getViewport({ scale: 1.65 });
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.floor(viewport.width));
            canvas.height = Math.max(1, Math.floor(viewport.height));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              await page.render({ canvasContext: ctx, viewport, canvas }).promise;
              rendered.push({
                pageNum,
                dataUrl: canvas.toDataURL('image/png'),
                width: canvas.width,
                height: canvas.height,
              });
            }
          }

          try {
            void loadingTask.destroy().catch(() => {});
          } catch {}

          if (!cancelled) {
            if (rendered.length === 0) {
              throw new Error('PDF පිටු පූරණය කළ නොහැකි විය.');
            }
            setPdfPages(rendered);
            setMode('pdf');
          }
          return;
        }

        // 3. Regular Image URL
        if (!cancelled) {
          setImageSrc(resolvedUrl);
          setMode('image');
        }
      } catch (err: any) {
        if (!cancelled) {
          setErrorMsg(
            err?.message || 'ස්ලිප් ගොනුව පූරණය කිරීමේදී දෝෂයක් ඇති විය. Download මගින් ලබාගන්න.'
          );
          setMode('error');
        }
      }
    };

    void loadPreview();
    return () => {
      cancelled = true;
    };
  }, [slipUrl]);

  if (!slipUrl) return null;

  const handleImageError = async () => {
    // Fallback: in case an uploaded storage file without .pdf extension is actually a PDF
    try {
      const clean = slipUrl.startsWith('data:')
        ? slipUrl
        : formatGoogleDriveUrl(extractCleanMediaUrl(slipUrl) || slipUrl);
      if (!clean.startsWith('data:')) {
        const res = await fetch(clean);
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('pdf')) {
          const ab = await res.arrayBuffer();
          const worker = getSharedPdfWorker();
          const imgPdfTask = pdfjsLib.getDocument({
            data: new Uint8Array(ab),
            worker,
            cMapUrl: '/pdfjs/cmaps/',
            cMapPacked: true,
            standardFontDataUrl: '/pdfjs/standard_fonts/',
            useSystemFonts: true,
            verbosity: pdfjsLib.VerbosityLevel.ERRORS,
          });
          const pdfDoc = await imgPdfTask.promise;
          const rendered: RenderedPage[] = [];
          const total = Math.min(pdfDoc.numPages, 15);
          for (let pageNum = 1; pageNum <= total; pageNum++) {
            const page = await pdfDoc.getPage(pageNum);
            const viewport = page.getViewport({ scale: 1.65 });
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.floor(viewport.width));
            canvas.height = Math.max(1, Math.floor(viewport.height));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              await page.render({ canvasContext: ctx, viewport, canvas }).promise;
              rendered.push({
                pageNum,
                dataUrl: canvas.toDataURL('image/png'),
                width: canvas.width,
                height: canvas.height,
              });
            }
          }
          try {
            void imgPdfTask.destroy().catch(() => {});
          } catch {}
          setPdfPages(rendered);
          setMode('pdf');
          return;
        }
      }
    } catch {}
    setErrorMsg('රූපය පෙරදසුන් කිරීමට නොහැකි විය. පහත Download බොත්තම මගින් ගොනුව බාගත කරන්න.');
    setMode('error');
  };

  const handleDownloadSlip = async () => {
    setIsDownloading(true);
    try {
      const clean = slipUrl.startsWith('data:')
        ? slipUrl
        : formatGoogleDriveUrl(extractCleanMediaUrl(slipUrl) || slipUrl);
      let blob: Blob;
      let ext = isLikelyPdfSource(clean) ? 'pdf' : 'png';

      if (clean.startsWith('data:')) {
        blob = decodeDataUriToBlob(clean);
        if (blob.type.includes('pdf')) ext = 'pdf';
        else if (blob.type.includes('jpeg') || blob.type.includes('jpg')) ext = 'jpg';
        else if (blob.type.includes('webp')) ext = 'webp';
      } else {
        let res = await fetch(clean).catch(() => null);
        if (!res || !res.ok) {
          res = await fetch(`/api/pdf-proxy?url=${encodeURIComponent(clean)}`);
        }
        if (!res.ok) throw new Error('Download failed');
        blob = await res.blob();
        if (blob.type.includes('pdf')) ext = 'pdf';
        else if (blob.type.includes('jpeg')) ext = 'jpg';
        else if (blob.type.includes('webp')) ext = 'webp';
      }

      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `payment-slip-${Date.now()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    } catch {
      setErrorMsg('Download කිරීමේදී දෝෂයක් ඇති විය.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
      <div className="relative max-w-3xl w-full bg-white rounded-2xl p-3 sm:p-4 space-y-3 shadow-2xl max-h-[92dvh] flex flex-col">
        <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-100 pb-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#092B63]" />
            <h4 className="font-bold text-sm text-slate-900">
              Payment Slip පෙරදසුන {mode === 'pdf' && pdfPages.length > 0 ? `(PDF · පිටු ${pdfPages.length})` : ''}
            </h4>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {(mode === 'pdf' || mode === 'image') && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-bold text-slate-600 tabular-nums min-w-[38px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(2))))}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              disabled={isDownloading}
              onClick={() => void handleDownloadSlip()}
              className="text-xs font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer disabled:opacity-60"
            >
              {isDownloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-[260px] max-h-[75vh] overflow-auto rounded-xl border border-slate-200 bg-slate-100 p-3">
          {mode === 'loading' && (
            <div className="h-64 flex flex-col items-center justify-center gap-2 text-xs font-bold text-slate-600">
              <Loader2 className="w-7 h-7 animate-spin text-[#092B63]" />
              <span>ස්ලිප් ගොනුව පූරණය වෙමින් පවතී...</span>
            </div>
          )}

          {mode === 'pdf' && (
            <div className="space-y-4 flex flex-col items-center">
              {pdfPages.map((pg) => (
                <div
                  key={pg.pageNum}
                  style={{ width: `${Math.round(zoom * 100)}%`, maxWidth: `${pg.width * zoom}px` }}
                  className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden"
                >
                  {pg.dataUrl && (
                    <img
                      src={pg.dataUrl}
                      alt={`Payment Slip Page ${pg.pageNum}`}
                      className="w-full h-auto block"
                    />
                  )}
                  {pdfPages.length > 1 && (
                    <div className="text-[10px] font-bold text-slate-500 text-center py-1 bg-slate-50 border-t border-slate-100">
                      පිටුව {pg.pageNum} / {pdfPages.length}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {mode === 'image' && imageSrc && (
            <div className="flex justify-center">
              <img
                src={imageSrc}
                alt="Payment Slip"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
                onError={() => void handleImageError()}
                className="max-w-full object-contain max-h-[70vh] rounded-lg shadow-xs transition-transform"
              />
            </div>
          )}

          {mode === 'error' && (
            <div className="h-64 flex flex-col items-center justify-center gap-3 text-center px-4">
              <FileText className="w-10 h-10 text-slate-400" />
              <p className="text-xs font-bold text-slate-700 max-w-md">{errorMsg}</p>
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => void handleDownloadSlip()}
                className="px-4 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>ගොනුව Download කරන්න</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
