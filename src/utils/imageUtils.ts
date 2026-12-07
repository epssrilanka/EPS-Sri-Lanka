/**
 * Extracts a clean image URL from raw input:
 * - HTML embed snippets (<iframe src="...">, <img src="...">, <a href="..."><img src="..."></a>)
 * - Google Images search links (https://www.google.com/imgres?imgurl=...)
 * - Google redirect links (https://www.google.com/url?...&url=...)
 * - Google Drive share / preview / uc / open links
 * - Direct image URLs
 */
export const extractCleanMediaUrl = (rawInput?: string): string => {
  if (!rawInput) return '';
  let trimmed = rawInput.trim();
  if (!trimmed) return '';

  // 1. If user pasted an HTML embed snippet (<img> or <iframe>), extract the src="..."
  if (trimmed.includes('<')) {
    const imgSrcMatch = trimmed.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (imgSrcMatch && imgSrcMatch[1]) {
      trimmed = imgSrcMatch[1].trim();
    } else {
      const iframeSrcMatch = trimmed.match(/<iframe[^>]+src=["']([^"']+)["']/i);
      if (iframeSrcMatch && iframeSrcMatch[1]) {
        trimmed = iframeSrcMatch[1].trim();
      }
    }
  }

  // Decode HTML entities if any (e.g. &amp;)
  trimmed = trimmed.replace(/&amp;/g, '&');

  // 2. If user pasted a Google Images result URL (google.com/imgres?imgurl=...)
  try {
    if (/google\.[^/]+\/imgres/i.test(trimmed)) {
      const parsed = new URL(trimmed);
      const imgurl = parsed.searchParams.get('imgurl');
      if (imgurl) {
        trimmed = decodeURIComponent(imgurl);
      }
    } else if (/google\.[^/]+\/url/i.test(trimmed)) {
      const parsed = new URL(trimmed);
      const target = parsed.searchParams.get('url') || parsed.searchParams.get('q');
      if (target) {
        trimmed = decodeURIComponent(target);
      }
    }
  } catch {
    // Fallback regex if URL constructor fails
    const imgurlMatch = trimmed.match(/[?&]imgurl=([^&]+)/i);
    if (imgurlMatch && imgurlMatch[1]) {
      try {
        trimmed = decodeURIComponent(imgurlMatch[1]);
      } catch {
        trimmed = imgurlMatch[1];
      }
    }
  }

  // 3. Upgrade non-local http:// URLs to https:// so mobile browsers never show mixed-content warnings
  if (/^http:\/\//i.test(trimmed) && !/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(trimmed)) {
    trimmed = trimmed.replace(/^http:\/\//i, 'https://');
  }

  return trimmed;
};

/**
 * Extracts Google Drive Folder ID from any Drive folder URL format.
 */
export const extractGoogleDriveFolderId = (url?: string): string | null => {
  const clean = extractCleanMediaUrl(url);
  if (!clean) return null;

  if (!clean.includes('drive.google.com') && !clean.includes('docs.google.com')) {
    return null;
  }

  const folderMatch = clean.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch && folderMatch[1]) return folderMatch[1];

  if (/folderview/i.test(clean)) {
    const idMatch = clean.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (idMatch && idMatch[1]) return idMatch[1];
  }

  return null;
};

/**
 * Extracts Google Drive File ID from any Drive URL format.
 */
export const extractGoogleDriveFileId = (url?: string): string | null => {
  const clean = extractCleanMediaUrl(url);
  if (!clean) return null;
  if (extractGoogleDriveFolderId(clean)) return null;

  const isDriveOrGoogleUserContent =
    clean.includes('drive.google.com') ||
    clean.includes('docs.google.com') ||
    clean.includes('lh3.googleusercontent.com/d/');

  if (!isDriveOrGoogleUserContent) return null;

  // Format: /file/d/FILE_ID/view or /file/d/FILE_ID/preview
  const matchFile = clean.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchFile && matchFile[1]) return matchFile[1];

  // Format: lh3.googleusercontent.com/d/FILE_ID
  const matchLh3 = clean.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (matchLh3 && matchLh3[1]) return matchLh3[1];

  // Format: ?id=FILE_ID or &id=FILE_ID
  const matchId = clean.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchId && matchId[1]) return matchId[1];

  return null;
};

/**
 * Converts various image URLs including Google Drive sharing links,
 * Google Images URLs, and HTML embed snippets into clean direct embeddable URLs.
 */
export const formatGoogleDriveUrl = (url?: string): string => {
  const clean = extractCleanMediaUrl(url);
  if (!clean) return '';

  const driveId = extractGoogleDriveFileId(clean);
  if (driveId) {
    return `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`;
  }

  return clean;
};

const resolvedImageCandidateCache = new Map<string, number>();
const preloadedImageUrls = new Set<string>();

export const getCachedImageCandidateIndex = (url?: string): number => {
  if (!url) return 0;
  return resolvedImageCandidateCache.get(url) ?? 0;
};

export const setCachedImageCandidateIndex = (url: string, index: number): void => {
  if (!url || index < 0) return;
  resolvedImageCandidateCache.set(url, index);
};

/**
 * Returns ordered candidate URLs for rendering a Google / Drive / direct image reliably.
 */
export const getImageEmbedCandidates = (
  url?: string
): { imgUrls: string[]; driveIframeUrl: string | null } => {
  const clean = extractCleanMediaUrl(url);
  if (!clean) return { imgUrls: [], driveIframeUrl: null };

  const driveId = extractGoogleDriveFileId(clean);
  if (driveId) {
    return {
      imgUrls: [
        `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`,
        `https://lh3.googleusercontent.com/d/${driveId}=w1200`,
        `https://drive.google.com/uc?export=view&id=${driveId}`,
      ],
      driveIframeUrl: `https://drive.google.com/file/d/${driveId}/preview`,
    };
  }

  return {
    imgUrls: [clean],
    driveIframeUrl: null,
  };
};

/**
 * Eagerly preloads exam question and option images into the browser HTTP/memory cache.
 */
export const preloadQuestionImageUrls = (urls: (string | undefined)[]): void => {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return;
  for (const raw of urls) {
    if (!raw || !raw.trim()) continue;
    const { imgUrls } = getImageEmbedCandidates(raw);
    const preferredIdx = getCachedImageCandidateIndex(raw);
    const candidate = imgUrls[preferredIdx] || imgUrls[0];
    if (!candidate || preloadedImageUrls.has(candidate)) continue;
    preloadedImageUrls.add(candidate);
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      if (preferredIdx > 0) setCachedImageCandidateIndex(raw, preferredIdx);
    };
    img.onerror = () => {
      const nextIdx = (preferredIdx + 1) < imgUrls.length ? preferredIdx + 1 : -1;
      if (nextIdx >= 0 && imgUrls[nextIdx] && !preloadedImageUrls.has(imgUrls[nextIdx])) {
        preloadedImageUrls.add(imgUrls[nextIdx]);
        const retryImg = new Image();
        retryImg.decoding = 'async';
        retryImg.referrerPolicy = 'no-referrer';
        retryImg.onload = () => setCachedImageCandidateIndex(raw, nextIdx);
        retryImg.src = imgUrls[nextIdx];
      }
    };
    img.src = candidate;
  }
};

/**
 * Converts a PDF link (Google Drive share link, embed snippet, or direct PDF URL)
 * into clean in-website preview and direct download URLs.
 */
export const getPdfResourceLinks = (
  rawUrl?: string
): { previewUrl: string | null; downloadUrl: string | null; isPlaceholder: boolean } => {
  const clean = extractCleanMediaUrl(rawUrl);
  if (!clean || clean.startsWith('#')) {
    return { previewUrl: null, downloadUrl: null, isPlaceholder: true };
  }

  const driveId = extractGoogleDriveFileId(clean);
  if (driveId) {
    return {
      previewUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${driveId}`,
      isPlaceholder: false,
    };
  }

  return {
    previewUrl: clean,
    downloadUrl: clean,
    isPlaceholder: false,
  };
};

/**
 * Converts an Audio / Sound link or HTML embed snippet into either:
 * - 'native_audio' (<audio controls src="...">) for direct MP3/OGG/WAV/M4A files
 * - 'iframe_embed' (<iframe src="...">) for Google Drive audio/folders, YouTube, SoundCloud, etc.
 */
export const getAudioEmbedInfo = (
  rawInput?: string
): {
  mode: 'native_audio' | 'iframe_embed' | 'none';
  src: string;
  cleanUrl?: string;
  downloadUrl?: string;
} => {
  if (!rawInput || !rawInput.trim()) {
    return { mode: 'none', src: '' };
  }

  const trimmed = rawInput.trim();
  const hasExplicitIframe = /<iframe/i.test(trimmed);
  const hasExplicitAudioTag = /<audio|<source/i.test(trimmed);

  // Extract src from <audio><source src="..."></audio> or <iframe src="...">
  let clean = extractCleanMediaUrl(trimmed);
  if (!clean && hasExplicitAudioTag) {
    const srcMatch = trimmed.match(/src=["']([^"']+)["']/i);
    if (srcMatch && srcMatch[1]) {
      clean = srcMatch[1].trim().replace(/&amp;/g, '&');
    }
  }

  if (!clean) {
    return { mode: 'none', src: '' };
  }

  // Google Drive Folder link -> embedded folder list fallback
  const driveFolderId = extractGoogleDriveFolderId(clean);
  if (driveFolderId) {
    return {
      mode: 'iframe_embed',
      src: `https://drive.google.com/embeddedfolderview?id=${driveFolderId}#list`,
      cleanUrl: clean,
      downloadUrl: clean,
    };
  }

  // Google Drive share link -> Drive preview iframe + direct download URL
  const driveId = extractGoogleDriveFileId(clean);
  if (driveId) {
    return {
      mode: 'iframe_embed',
      src: `https://drive.google.com/file/d/${driveId}/preview`,
      cleanUrl: clean,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${driveId}`,
    };
  }

  // YouTube links -> embed URL
  const ytMatch = clean.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/i
  );
  if (ytMatch && ytMatch[1]) {
    return {
      mode: 'iframe_embed',
      src: `https://www.youtube.com/embed/${ytMatch[1]}`,
      cleanUrl: clean,
    };
  }

  // Explicit <iframe> or known embed players (SoundCloud, Vocaroo, Spotify, etc.)
  if (
    hasExplicitIframe ||
    /w\.soundcloud\.com\/player|vocaroo\.com\/embed|open\.spotify\.com\/embed|drive\.google\.com/i.test(
      clean
    )
  ) {
    return {
      mode: 'iframe_embed',
      src: clean,
      cleanUrl: clean,
    };
  }

  // Direct audio or ZIP archive URL
  return {
    mode: 'native_audio',
    src: clean,
    cleanUrl: clean,
    downloadUrl: clean,
  };
};

/**
 * Determines whether an audio URL could be a Google Drive archive/folder or direct .zip archive
 * whose audio clips should be automatically extracted and listed via /api/zip-tracks.
 */
export const shouldProbeZipAudio = (rawInput?: string): boolean => {
  if (!rawInput || !rawInput.trim()) return false;
  if (/<iframe/i.test(rawInput)) return false;

  const clean = extractCleanMediaUrl(rawInput);
  if (!clean || !/^https?:\/\//i.test(clean)) return false;

  if (
    /youtube\.com|youtu\.be|soundcloud\.com|spotify\.com|vocaroo\.com/i.test(clean)
  ) {
    return false;
  }

  if (extractGoogleDriveFolderId(clean) || extractGoogleDriveFileId(clean)) {
    return true;
  }

  // Direct URL ending in .zip (with optional query params)
  try {
    const parsed = new URL(clean);
    if (/\.zip$/i.test(parsed.pathname)) {
      return true;
    }
  } catch {
    if (/\.zip(\?|$)/i.test(clean)) return true;
  }

  return false;
};

/**
 * Safely opens an external HTTP(S) link in a new tab using a transient anchor click
 * instead of window.open, automatically upgrading non-local http:// URLs to https://.
 */
export const openSafeExternalLink = (rawUrl?: string): void => {
  const clean = extractCleanMediaUrl(rawUrl);
  if (!clean) return;
  if (!/^https?:\/\//i.test(clean)) return;
  try {
    const a = document.createElement('a');
    a.href = clean;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {
    // Ignore navigation errors in restricted contexts
  }
};
