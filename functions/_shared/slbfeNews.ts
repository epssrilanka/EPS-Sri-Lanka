export interface SlbfeNewsItem {
  id: string;
  title: string;
  date: string;
  imageUrl: string;
  url: string;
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

export interface SlbfeNewsArticleDetail {
  ok: true;
  url: string;
  title: string;
  date: string;
  imageUrl: string;
  paragraphs: string[];
  galleryImages: string[];
  fetchedAt: string;
}

const SLBFE_BASE_ORIGIN = 'https://www.slbfe.lk';
const SLBFE_LATEST_NEWS_BASE = 'https://www.slbfe.lk/si/latest-news/';
const SLBFE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const FEED_CACHE_TTL_MS = 5 * 60 * 1000;
const ARTICLE_CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_NEWS_PAGES = 8;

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

export function validateSlbfeArticleUrl(rawUrl: string): string | null {
  const safe = normalizeSafeSlbfeUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (
      !parsed.pathname.startsWith('/si/slbfe-news/') &&
      !parsed.pathname.startsWith('/slbfe-news/')
    ) {
      return null;
    }
    // Force Sinhala localized route when on slbfe.lk
    if (parsed.pathname.startsWith('/slbfe-news/')) {
      parsed.pathname = `/si${parsed.pathname}`;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function isKoreaOrEpsKeyword(text: string): boolean {
  const lower = text.toLowerCase();
  return /කොරියා|korea|eps|hrd|සොල්|seoul|විභාග|රැකියා|ලියාපදිංචි/.test(lower);
}

function parseNewsCardsFromHtml(html: string): SlbfeNewsItem[] {
  const items: SlbfeNewsItem[] = [];
  const blocks = html.split(/<div\s+class="wraper-newsesSec\b[^>]*>/i);
  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i].slice(0, 4000);
    const imgMatch = block.match(/<div\s+class="image-newsSec"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"/i);
    const dateMatch = block.match(/<div\s+class="date-monthSec"[^>]*>([\s\S]*?)<\/div>/i);
    const titleMatch = block.match(/<div\s+class="title-newsSec"[^>]*>([\s\S]*?)<\/div>/i);
    const linkMatch = block.match(
      /<div\s+class="readmore-purple"[^>]*>[\s\S]*?<a[^>]+href="([^"]+)"/i
    );

    const safeUrl = linkMatch ? validateSlbfeArticleUrl(decodeHtmlEntities(linkMatch[1])) : null;
    const title = titleMatch ? stripTagsToText(titleMatch[1]) : '';
    if (!safeUrl || !title) continue;

    const safeImage = imgMatch ? normalizeSafeSlbfeUrl(decodeHtmlEntities(imgMatch[1])) || '' : '';
    const date = dateMatch ? stripTagsToText(dateMatch[1]) : '';
    const slug = safeUrl.replace(/\/+$/, '').split('/').pop() || String(i);

    items.push({
      id: slug,
      title,
      date,
      imageUrl: safeImage,
      url: safeUrl,
      isKoreaRelated: isKoreaOrEpsKeyword(`${title} ${slug}`),
    });
  }
  return items;
}

async function fetchPageHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': SLBFE_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'si-LK,si;q=0.9,en;q=0.8',
      },
      signal: AbortSignal.timeout(8500),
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
      const seenUrls = new Set<string>();
      const allItems: SlbfeNewsItem[] = [];

      // Fetch first 4 pages in parallel (SLBFE archive is 12 items/page, typically ~4 pages)
      const batch1Urls = [1, 2, 3, 4].map((p) =>
        p === 1 ? SLBFE_LATEST_NEWS_BASE : `${SLBFE_LATEST_NEWS_BASE}page/${p}/`
      );
      const batch1Htmls = await Promise.all(batch1Urls.map((u) => fetchPageHtml(u)));

      let shouldCheckMore = true;
      for (const html of batch1Htmls) {
        if (!html) {
          shouldCheckMore = false;
          continue;
        }
        const parsed = parseNewsCardsFromHtml(html);
        if (parsed.length < 12) {
          shouldCheckMore = false;
        }
        for (const item of parsed) {
          if (!seenUrls.has(item.url)) {
            seenUrls.add(item.url);
            allItems.push(item);
          }
        }
      }

      if (shouldCheckMore) {
        for (let page = 5; page <= MAX_NEWS_PAGES; page++) {
          const html = await fetchPageHtml(`${SLBFE_LATEST_NEWS_BASE}page/${page}/`);
          if (!html) break;
          const parsed = parseNewsCardsFromHtml(html);
          if (parsed.length === 0) break;
          for (const item of parsed) {
            if (!seenUrls.has(item.url)) {
              seenUrls.add(item.url);
              allItems.push(item);
            }
          }
          if (parsed.length < 12) break;
        }
      }

      if (allItems.length === 0 && cachedFeed) {
        return { ...cachedFeed.data, cached: true };
      }

      const payload: SlbfeNewsFeedResponse = {
        ok: true,
        sourceUrl: SLBFE_LATEST_NEWS_BASE,
        fetchedAt: new Date().toISOString(),
        cached: false,
        totalCount: allItems.length,
        items: allItems,
      };
      cachedFeed = {
        data: payload,
        expiresAt: Date.now() + FEED_CACHE_TTL_MS,
      };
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
      body: { ok: false, error: 'Invalid SLBFE article URL' },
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
      body: { ok: false, error: 'Failed to load SLBFE article' },
    };
  }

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

  const titleMatch = sectionSlice.match(/<h2[^>]*class="[^"]*title-inner[^"]*"[^>]*>([\s\S]*?)<\/h2>/i);
  const fallbackH1 = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
  const title =
    (titleMatch ? stripTagsToText(titleMatch[1]) : '') ||
    (fallbackH1 ? decodeHtmlEntities(fallbackH1[1]) : '') ||
    'SLBFE NEWS';

  const dateMatch = html.match(/<meta\s+property="article:published_time"\s+content="([^"]+)"/i);
  const date = dateMatch ? dateMatch[1].slice(0, 10) : '';

  const ogImageMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
  const primaryImg = ogImageMatch ? normalizeSafeSlbfeUrl(decodeHtmlEntities(ogImageMatch[1])) || '' : '';

  const paragraphs: string[] = [];
  const paraBlocks = [
    ...sectionSlice.matchAll(/<(p|li|h3|h4)[^>]*>([\s\S]*?)<\/\1>/gi),
  ];
  for (const m of paraBlocks) {
    const text = stripTagsToText(m[2]);
    if (text && text.length > 2 && !paragraphs.includes(text)) {
      paragraphs.push(text);
    }
  }

  const galleryImages: string[] = [];
  const galleryIdx = sectionSlice.indexOf('galleryNews');
  if (galleryIdx !== -1) {
    const galleryChunk = sectionSlice.slice(galleryIdx, galleryIdx + 12000);
    const imgMatches = galleryChunk.matchAll(/<img[^>]+src="([^"]+)"/gi);
    for (const im of imgMatches) {
      const safeImg = normalizeSafeSlbfeUrl(decodeHtmlEntities(im[1]));
      if (safeImg && !galleryImages.includes(safeImg)) {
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
    galleryImages,
    fetchedAt: new Date().toISOString(),
  };

  articleCache.set(safeUrl, {
    data: detail,
    expiresAt: Date.now() + ARTICLE_CACHE_TTL_MS,
  });

  return { status: 200, body: detail };
}
