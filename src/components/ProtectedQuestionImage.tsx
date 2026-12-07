import React, { useEffect, useState } from 'react';
import {
  getCachedImageCandidateIndex,
  getImageEmbedCandidates,
  setCachedImageCandidateIndex,
} from '../utils/imageUtils';
import { ImageOff } from 'lucide-react';

interface ProtectedQuestionImageProps {
  url?: string;
  alt?: string;
  compact?: boolean;
  size?: 'option' | 'compact' | 'default';
  allowParentClick?: boolean;
}

/**
 * Renders only the question image cleanly from Google Image / Google Drive / Embed / Local Asset URLs.
 * Uses cached candidate resolution + instant async decoding + smooth loading state so questions never flicker.
 */
export const ProtectedQuestionImage: React.FC<ProtectedQuestionImageProps> = ({
  url,
  alt = 'Question Graphic',
  compact = false,
  size,
  allowParentClick = false,
}) => {
  const { imgUrls, driveIframeUrl } = getImageEmbedCandidates(url);
  const [candidateIndex, setCandidateIndex] = useState(() => getCachedImageCandidateIndex(url));
  const [useIframeFallback, setUseIframeFallback] = useState(false);
  const [failedAll, setFailedAll] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setCandidateIndex(getCachedImageCandidateIndex(url));
    setUseIframeFallback(false);
    setFailedAll(false);
    setIsLoaded(false);
  }, [url]);

  if (!url || (imgUrls.length === 0 && !driveIframeUrl)) return null;

  const resolvedSize = size || (compact ? 'compact' : 'default');

  const blockNavigationInteraction = (e: React.SyntheticEvent) => {
    if (!allowParentClick) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const blockContextAndDrag = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleImgLoad = () => {
    setIsLoaded(true);
    if (url) {
      setCachedImageCandidateIndex(url, candidateIndex);
    }
  };

  const handleImgError = () => {
    setIsLoaded(false);
    if (candidateIndex + 1 < imgUrls.length) {
      setCandidateIndex((prev) => prev + 1);
    } else if (driveIframeUrl && !useIframeFallback) {
      setUseIframeFallback(true);
    } else {
      setFailedAll(true);
    }
  };

  const wrapperClass =
    resolvedSize === 'option'
      ? 'w-full max-w-[260px] my-1.5 bg-slate-50 border border-slate-200 rounded-xl p-1.5 relative overflow-hidden select-none'
      : resolvedSize === 'compact'
      ? 'w-full max-w-xs mx-auto my-3 bg-slate-50 border border-slate-200 rounded-xl p-2 relative overflow-hidden select-none'
      : 'w-full max-w-md mx-auto my-3 bg-slate-50 border border-slate-200 rounded-xl p-2 relative overflow-hidden select-none';

  const imgHeightClass =
    resolvedSize === 'option'
      ? 'h-24 sm:h-28'
      : resolvedSize === 'compact'
      ? 'h-32'
      : 'h-52 sm:h-60';

  const iframeHeightClass =
    resolvedSize === 'option' ? 'h-28' : resolvedSize === 'compact' ? 'h-40' : 'h-64';

  const errorHeightClass =
    resolvedSize === 'option' ? 'h-24' : resolvedSize === 'compact' ? 'h-28' : 'h-44';

  const currentSrc = imgUrls[candidateIndex];

  return (
    <div
      className={wrapperClass}
      style={{
        WebkitUserSelect: 'none',
        userSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
      onClick={blockNavigationInteraction}
      onDoubleClick={blockContextAndDrag}
      onContextMenu={blockContextAndDrag}
      onDragStart={blockContextAndDrag}
    >
      {/* Transparent non-interactive shield over the entire image/embed area */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 z-20 bg-transparent ${
          allowParentClick ? 'cursor-pointer' : 'cursor-default'
        } select-none`}
        style={{
          WebkitUserSelect: 'none',
          userSelect: 'none',
          WebkitTouchCallout: 'none',
        }}
        onClick={blockNavigationInteraction}
        onDoubleClick={blockContextAndDrag}
        onMouseDown={blockNavigationInteraction}
        onContextMenu={blockContextAndDrag}
        onDragStart={blockContextAndDrag}
      />

      {failedAll ? (
        <div
          className={`${errorHeightClass} w-full rounded-lg bg-white flex flex-col items-center justify-center text-slate-600 text-[11px] gap-1.5 pointer-events-none select-none px-2 text-center`}
        >
          <ImageOff className="w-4 h-4 text-slate-500" />
          <span>පින්තූරය පූරණය කළ නොහැක</span>
        </div>
      ) : useIframeFallback && driveIframeUrl ? (
        <div
          className={`relative w-full ${iframeHeightClass} rounded-lg overflow-hidden bg-white pointer-events-none select-none`}
        >
          <iframe
            src={driveIframeUrl}
            title={alt}
            tabIndex={-1}
            sandbox="allow-scripts allow-same-origin"
            className="w-full h-full border-0 pointer-events-none select-none"
            referrerPolicy="no-referrer"
          />
        </div>
      ) : currentSrc ? (
        <div className="relative w-full rounded-lg bg-white overflow-hidden">
          {!isLoaded && (
            <div
              aria-hidden="true"
              className={`absolute inset-0 ${imgHeightClass} bg-slate-100 flex items-center justify-center`}
            >
              <div className="w-5 h-5 border-2 border-slate-300 border-t-[#092B63] rounded-full animate-spin" />
            </div>
          )}
          <img
            src={currentSrc}
            alt={alt}
            draggable={false}
            decoding="async"
            fetchPriority={resolvedSize === 'default' ? 'high' : 'auto'}
            referrerPolicy="no-referrer"
            onLoad={handleImgLoad}
            onError={handleImgError}
            className={`w-full max-w-full ${imgHeightClass} object-contain rounded-lg bg-white pointer-events-none select-none transition-opacity duration-150 ${
              isLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              WebkitUserSelect: 'none',
              userSelect: 'none',
              WebkitTouchCallout: 'none',
            }}
          />
        </div>
      ) : null}
    </div>
  );
};
