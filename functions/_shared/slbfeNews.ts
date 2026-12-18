export interface SlbfeNewsItem {
  id: string;
  title: string;
  date: string;
  imageUrl: string;
  url: string;
  summary?: string;
  isKoreaRelated: boolean;
}

export interface SlbfeNewsFeedResponse {
  ok: true;
  sourceUrl: string;
  fetchedAt: string;
  cached: boolean;
  totalCount: number;
  items: SlbfeNewsItem[];
}

export interface SlbfeArticleActionLink {
  label: string;
  url: string;
  kind: 'pdf' | 'portal';
}

export interface SlbfeNewsArticleDetail {
  ok: true;
  url: string;
  title: string;
  date: string;
  imageUrl: string;
  paragraphs: string[];
  actionLinks: SlbfeArticleActionLink[];
  galleryImages: string[];
  fetchedAt: string;
}

const SLBFE_BASE_ORIGIN = 'https://www.slbfe.lk';
const SLBFE_KOREA_RECRUITMENT_URL =
  'https://www.slbfe.lk/si/slbfe-recruitment-co/recruitment-korea/';
const SLBFE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
// Short 10s server cache deduplicates bursts while allowing instant live updates
const FEED_CACHE_TTL_MS = 10 * 1000;
const ARTICLE_CACHE_TTL_MS = 60 * 1000;

const ALLOWED_EXTERNAL_HOSTS = new Set([
  'www.slbfe.lk',
  'slbfe.lk',
  'services.slbfe.lk',
  'applications.slbfe.lk',
  'pay.slbfe.lk',
  'eps.hrdkorea.or.kr',
]);

let cachedFeed: { data: SlbfeNewsFeedResponse; expiresAt: number } | null = null;
let inflightFeedPromise: Promise<SlbfeNewsFeedResponse> | null = null;
const articleCache = new Map<string, { data: SlbfeNewsArticleDetail; expiresAt: number }>();

function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#8211;|&ndash;/gi, '–')
    .replace(/&#8212;|&mdash;/gi, '—')
    .replace(/&#8216;|&#8217;/gi, "'")
    .replace(/&#8220;|&#8221;/gi, '"')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    });
}

function stripTagsToText(html: string): string {
  if (!html) return '';
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n');
  const plain = decodeHtmlEntities(withoutScripts.replace(/<[^>]+>/g, ' '));
  return plain
    .replace(/[ \t\r]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .trim();
}

export function normalizeSafeSlbfeUrl(rawUrl: string): string | null {
  try {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return null;
    const parsed = new URL(trimmed, SLBFE_BASE_ORIGIN);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.slbfe.lk') {
      return null;
    }
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeSafeActionUrl(rawUrl: string): string | null {
  try {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return null;
    const parsed = new URL(trimmed, SLBFE_BASE_ORIGIN);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function validateSlbfeArticleUrl(rawUrl: string): string | null {
  const safe = normalizeSafeSlbfeUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const p = parsed.pathname;
    if (p.startsWith('/slbfe-announcement/')) {
      parsed.pathname = `/si${p}`;
      return parsed.toString();
    }
    if (p.startsWith('/si/slbfe-announcement/')) {
      return parsed.toString();
    }
    if (p.startsWith('/slbfe-news/')) {
      parsed.pathname = `/si${p}`;
      return parsed.toString();
    }
    if (p.startsWith('/si/slbfe-news/')) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function parseKoreaAnnouncementsFromHtml(html: string): SlbfeNewsItem[] {
  const items: SlbfeNewsItem[] = [];
  const seenUrls = new Set<string>();
  const blocks = html.split(/<div\s+class="wrap-car-anouncement\b[^>]*>/i);

  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i].slice(0, 4500);

    const imgMatch =
      block.match(/<div\s+class="image-anouncement"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"/i) ||
      block.match(/<img[^>]+src="([^"]+)"/i);
    const dateMatch =
      block.match(/<span[^>]*class="[^"]*slbfe-date[^"]*"[^>]*>([\s\S]*?)<\/span>/i) ||
      block.match(/<div[^>]*class="[^"]*text-date-announce[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const titleMatch = block.match(/<h2[^>]*class="[^"]*title-anounce[^"]*"[^>]*>([\s\S]*?)<\/h2>/i);
    const paraMatch = block.match(/<div[^>]*class="[^"]*para-announce[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const linkMatch =
      block.match(/<div[^>]*class="[^"]*(?:readmorBtn|readmore-purple)[^"]*"[^>]*>[\s\S]*?<a[^>]+href="([^"]+)"/i) ||
      block.match(/<a[^>]+href="([^"]*slbfe-announcement[^"]*)"/i);

    const safeUrl = linkMatch ? validateSlbfeArticleUrl(decodeHtmlEntities(linkMatch[1])) : null;
    const title = titleMatch ? stripTagsToText(titleMatch[1]) : '';
    if (!safeUrl || !title || seenUrls.has(safeUrl)) continue;
    seenUrls.add(safeUrl);

    const candidateImage = imgMatch
      ? normalizeSafeSlbfeUrl(decodeHtmlEntities(imgMatch[1])) || ''
      : '';
    const safeImage = /\.pdf(\?|$)/i.test(candidateImage) ? '' : candidateImage;
    const date = dateMatch ? stripTagsToText(dateMatch[1]) : '';
    const summary = paraMatch ? stripTagsToText(paraMatch[1]) : '';
    const slug = safeUrl.replace(/\/+$/, '').split('/').pop() || String(i);

    items.push({
      id: slug,
      title,
      date,
      imageUrl: safeImage,
      url: safeUrl,
      ...(summary ? { summary } : {}),
      isKoreaRelated: true,
    });
  }

  return items;
}

async function fetchPageHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'User-Agent': SLBFE_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'si-LK,si;q=0.9,en;q=0.8',
        'Cache-Control': 'no-cache, no-store',
        Pragma: 'no-cache',
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export async function getSlbfeLatestNews(
  forceRefresh = false
): Promise<SlbfeNewsFeedResponse> {
  const now = Date.now();
  if (!forceRefresh && cachedFeed && cachedFeed.expiresAt > now) {
    return { ...cachedFeed.data, cached: true };
  }

  if (!forceRefresh && inflightFeedPromise) {
    return inflightFeedPromise;
  }

  const runFetch = async (): Promise<SlbfeNewsFeedResponse> => {
    try {
      const html = await fetchPageHtml(SLBFE_KOREA_RECRUITMENT_URL);
      const allItems = html ? parseKoreaAnnouncementsFromHtml(html) : [];

      if (allItems.length === 0 && cachedFeed) {
        return { ...cachedFeed.data, cached: true };
      }

      const payload: SlbfeNewsFeedResponse = {
        ok: true,
        sourceUrl: SLBFE_KOREA_RECRUITMENT_URL,
        fetchedAt: new Date().toISOString(),
        cached: false,
        totalCount: allItems.length,
        items: allItems,
      };
      if (allItems.length > 0) {
        cachedFeed = {
          data: payload,
          expiresAt: Date.now() + FEED_CACHE_TTL_MS,
        };
      }
      return payload;
    } finally {
      inflightFeedPromise = null;
    }
  };

  inflightFeedPromise = runFetch();
  return inflightFeedPromise;
}

export async function getSlbfeNewsArticle(
  rawUrl: string
): Promise<{ status: number; body: SlbfeNewsArticleDetail | { ok: false; error: string } }> {
  const safeUrl = validateSlbfeArticleUrl(rawUrl);
  if (!safeUrl) {
    return {
      status: 400,
      body: { ok: false, error: 'Invalid SLBFE announcement URL' },
    };
  }

  const now = Date.now();
  const cached = articleCache.get(safeUrl);
  if (cached && cached.expiresAt > now) {
    return { status: 200, body: cached.data };
  }

  const html = await fetchPageHtml(safeUrl);
  if (!html) {
    if (cached) return { status: 200, body: cached.data };
    return {
      status: 502,
      body: { ok: false, error: 'Failed to load SLBFE announcement' },
    };
  }

  const isLegacyNews = safeUrl.includes('/slbfe-news/');

  if (isLegacyNews) {
    const sectionStart = html.indexOf('id="InnerNewsSec"');
    const sectionEndCandidate =
      sectionStart !== -1
        ? [
            html.indexOf('</section>', sectionStart),
            html.indexOf('<footer', sectionStart),
          ].filter((idx) => idx !== -1)
        : [];
    const sectionEnd =
      sectionEndCandidate.length > 0
        ? Math.min(...sectionEndCandidate)
        : sectionStart !== -1
        ? sectionStart + 50000
        : 50000;
    const sectionSlice =
      sectionStart !== -1 ? html.slice(sectionStart, sectionEnd) : html.slice(0, 50000);

    const titleMatch = sectionSlice.match(
      /<h2[^>]*class="[^"]*title-inner[^"]*"[^>]*>([\s\S]*?)<\/h2>/i
    );
    const fallbackH1 = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
    const title =
      (titleMatch ? stripTagsToText(titleMatch[1]) : '') ||
      (fallbackH1 ? decodeHtmlEntities(fallbackH1[1]) : '') ||
      'SLBFE NEWS';

    const dateMatch = html.match(/<meta\s+property="article:published_time"\s+content="([^"]+)"/i);
    const date = dateMatch ? dateMatch[1].slice(0, 10) : '';

    const ogImageMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
    const primaryImg = ogImageMatch
      ? normalizeSafeSlbfeUrl(decodeHtmlEntities(ogImageMatch[1])) || ''
      : '';

    const paragraphs: string[] = [];
    for (const m of sectionSlice.matchAll(/<(p|li|h3|h4)[^>]*>([\s\S]*?)<\/\1>/gi)) {
      const text = stripTagsToText(m[2]);
      if (text && text.length > 2 && !paragraphs.includes(text)) {
        paragraphs.push(text);
      }
    }

    const galleryImages: string[] = [];
    const galleryIdx = sectionSlice.indexOf('galleryNews');
    if (galleryIdx !== -1) {
      const galleryChunk = sectionSlice.slice(galleryIdx, galleryIdx + 12000);
      for (const im of galleryChunk.matchAll(/<img[^>]+src="([^"]+)"/gi)) {
        const safeImg = normalizeSafeSlbfeUrl(decodeHtmlEntities(im[1]));
        if (safeImg && !/\.pdf(\?|$)/i.test(safeImg) && !galleryImages.includes(safeImg)) {
          galleryImages.push(safeImg);
        }
      }
    }

    const detail: SlbfeNewsArticleDetail = {
      ok: true,
      url: safeUrl,
      title,
      date,
      imageUrl: primaryImg || galleryImages[0] || '',
      paragraphs,
      actionLinks: [],
      galleryImages,
      fetchedAt: new Date().toISOString(),
    };

    articleCache.set(safeUrl, {
      data: detail,
      expiresAt: Date.now() + ARTICLE_CACHE_TTL_MS,
    });

    return { status: 200, body: detail };
  }

  // Parse SLBFE Korea Announcement Page (/si/slbfe-announcement/...)
  const galleryStart = html.search(/<section\s+class="[^"]*gallery\b/i);
  const footerStart = html.indexOf('<footer');
  const contentSlice = html.slice(
    galleryStart !== -1 ? galleryStart : 0,
    footerStart !== -1 ? footerStart : html.length
  );

  const titleMatch = contentSlice.match(
    /<h2[^>]*class="[^"]*(?:purple-color|font-48|title-inner)[^"]*"[^>]*>([\s\S]*?)<\/h2>/i
  );
  const ogTitleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
  const title =
    (titleMatch ? stripTagsToText(titleMatch[1]) : '') ||
    (ogTitleMatch ? decodeHtmlEntities(ogTitleMatch[1]) : '') ||
    'SLBFE Korea Announcement';

  const dateMatch =
    contentSlice.match(/<span[^>]*class="[^"]*slbfe-date[^"]*"[^>]*>([\s\S]*?)<\/span>/i) ||
    html.match(/<meta\s+property="article:published_time"\s+content="([^"]+)"/i);
  const date = dateMatch ? stripTagsToText(dateMatch[1]).slice(0, 20) : '';

  const actionLinks: SlbfeArticleActionLink[] = [];
  const seenActionUrls = new Set<string>();

  // 1. Direct portal/venue/date links inside .para-des-links
  const linksSectionMatch = contentSlice.match(
    /<div\s+class="para-des-links"[^>]*>([\s\S]*?)<div\s+class="media-gallery/i
  );
  if (linksSectionMatch) {
    for (const am of linksSectionMatch[1].matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
      const safeHref = normalizeSafeActionUrl(decodeHtmlEntities(am[1]));
      const label = stripTagsToText(am[2]) || 'නිල සබැඳිය විවෘත කරන්න';
      if (safeHref && !seenActionUrls.has(safeHref)) {
        seenActionUrls.add(safeHref);
        actionLinks.push({
          label,
          url: safeHref,
          kind: /\.pdf(\?|$)/i.test(safeHref) ? 'pdf' : 'portal',
        });
      }
    }
  }

  // 2. Announcement PDF blocks (#AnnouncementPDF)
  const pdfSectionIdx = contentSlice.indexOf('id="AnnouncementPDF"');
  if (pdfSectionIdx !== -1) {
    const pdfSlice = contentSlice.slice(pdfSectionIdx);
    const pdfCards = pdfSlice.split(/<div\s+class="announcement-pdf\b/i).slice(1);
    for (const card of pdfCards) {
      const snippet = card.slice(0, 1500);
      const classLine = snippet.split('>')[0] || '';
      const langTag = /btn-sinhala/i.test(classLine)
        ? 'සිංහල PDF'
        : /btn-english/i.test(classLine)
        ? 'English PDF'
        : /btn-tamil/i.test(classLine)
        ? 'தமிழ் PDF'
        : 'PDF';
      const pdfNameMatch = snippet.match(/<h2[^>]*class="[^"]*pdf-name[^"]*"[^>]*>([\s\S]*?)<\/h2>/i);
      const baseName = pdfNameMatch ? stripTagsToText(pdfNameMatch[1]) : 'නිවේදන PDF';
      const hrefMatch = snippet.match(/<a[^>]+href="([^"]+)"/i);
      const safePdfUrl = hrefMatch ? normalizeSafeActionUrl(decodeHtmlEntities(hrefMatch[1])) : null;
      if (safePdfUrl && !seenActionUrls.has(safePdfUrl)) {
        seenActionUrls.add(safePdfUrl);
        actionLinks.push({
          label: `${baseName || 'උපදෙස්'} (${langTag})`,
          url: safePdfUrl,
          kind: 'pdf',
        });
      }
    }
  }

  // 3. Description paragraphs inside .para-des
  const paragraphs: string[] = [];
  const paraDesMatch = contentSlice.match(
    /<div\s+class="para-des"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>\s*<\/div>\s*<\/section>/i
  );
  if (paraDesMatch && paraDesMatch[1].trim()) {
    const paraHtml = paraDesMatch[1];
    const blocks = [...paraHtml.matchAll(/<(p|li|h3|h4)[^>]*>([\s\S]*?)<\/\1>/gi)];
    if (blocks.length > 0) {
      for (const m of blocks) {
        const text = stripTagsToText(m[2]);
        if (text && text.length > 2 && !paragraphs.includes(text)) {
          paragraphs.push(text);
        }
      }
    } else {
      const plain = stripTagsToText(paraHtml);
      if (plain) paragraphs.push(plain);
    }
    for (const am of paraHtml.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
      const safeHref = normalizeSafeActionUrl(decodeHtmlEntities(am[1]));
      const label = stripTagsToText(am[2]);
      if (safeHref && label && !seenActionUrls.has(safeHref)) {
        seenActionUrls.add(safeHref);
        actionLinks.push({
          label,
          url: safeHref,
          kind: /\.pdf(\?|$)/i.test(safeHref) ? 'pdf' : 'portal',
        });
      }
    }
  }

  // 4. Gallery images inside .media-gallery
  const galleryImages: string[] = [];
  const mediaGalleryMatch = contentSlice.match(
    /<div\s+class="media-gallery[^"]*"[^>]*>([\s\S]*?)<div\s+class="publish-date"/i
  );
  if (mediaGalleryMatch) {
    for (const im of mediaGalleryMatch[1].matchAll(/<img[^>]+src="([^"]+)"/gi)) {
      const safeImg = normalizeSafeSlbfeUrl(decodeHtmlEntities(im[1]));
      if (safeImg && !/\.pdf(\?|$)/i.test(safeImg) && !galleryImages.includes(safeImg)) {
        galleryImages.push(safeImg);
      }
    }
  }

  const ogImageMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
  const ogImg = ogImageMatch ? normalizeSafeSlbfeUrl(decodeHtmlEntities(ogImageMatch[1])) || '' : '';
  const safeOgImg = ogImg && !/\.pdf(\?|$)/i.test(ogImg) ? ogImg : '';

  const detail: SlbfeNewsArticleDetail = {
    ok: true,
    url: safeUrl,
    title,
    date,
    imageUrl: galleryImages[0] || safeOgImg || '',
    paragraphs,
    actionLinks,
    galleryImages,
    fetchedAt: new Date().toISOString(),
  };

  articleCache.set(safeUrl, {
    data: detail,
    expiresAt: Date.now() + ARTICLE_CACHE_TTL_MS,
  });

  return { status: 200, body: detail };
}
