import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import {
  PackageTier,
  STUDY_RESOURCE_CATEGORIES,
  StudyResource,
  inferStudyResourceCategory,
} from '../types';
import {
  ArrowRight,
  BookOpen,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Headphones,
  Layers,
  Loader2,
  Lock,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  extractCleanMediaUrl,
  getAudioEmbedInfo,
  getPdfResourceLinks,
  shouldProbeZipAudio,
} from '../utils/imageUtils';
import {
  EmbeddedAudioPlayer,
  ZipTrackItem,
  matchAudioTracks,
  probeAudioTracksCached,
  scoreAudioTrackMatch,
} from './EmbeddedAudioPlayer';
const PdfViewerModal = lazyWithRetry(
  () => import('./PdfViewerModal').then((m) => ({ default: m.PdfViewerModal })),
  'PdfViewerModal'
);

const safeNaturalCompare = (() => {
  try {
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    return (a: string, b: string) => collator.compare(a, b);
  } catch {
    return (a: string, b: string) => a.localeCompare(b);
  }
})();

const triggerPdfPrefetch = (rawUrl?: string) => {
  if (!rawUrl) return;
  import('../utils/pdfEngine')
    .then((m) => m.prefetchPdfOnIntent(rawUrl))
    .catch(() => {});
};

const PAID_DOWNLOAD_REQUIRED_MSG = 'කරුණාකර ඩව්න්ලෝඩ් කිරීමට පැකේජයක් මිළදී ගන්න';

export const FreeResourcesSection: React.FC = () => {
  const {
    studyResources,
    currentUser,
    activeView,
    setActiveView,
    canDownloadPdfBooks,
    canDownloadAudioPack,
    audioSearchQuota,
    recordAudioSearch,
    recordStudyActivity,
    studentStudyProgress,
    setNotification,
    setSelectedCheckoutPackage,
    setActiveModal,
  } = useApp();

  const [resourceSearchQuery, setResourceSearchQuery] = useState('');
  const [blockedAudioSearchTerm, setBlockedAudioSearchTerm] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [tracksByResource, setTracksByResource] = useState<
    Record<string, { bookTitle: string; tracks: ZipTrackItem[] }>
  >({});
  const [probingResourceIds, setProbingResourceIds] = useState<Record<string, boolean>>({});
  const [selectedInstantTrackUrl, setSelectedInstantTrackUrl] = useState<string | null>(null);
  const [instantTrackRetryCount, setInstantTrackRetryCount] = useState(0);
  const instantAudioRef = useRef<HTMLAudioElement | null>(null);
  const [activeChaptersModal, setActiveChaptersModal] = useState<StudyResource | null>(null);
  const [activePdfPreviewModal, setActivePdfPreviewModal] = useState<{
    title: string;
    rawPdfUrl: string;
    downloadUrl: string | null;
  } | null>(null);

  const isStudentView = currentUser?.role === 'student' && activeView !== 'home';
  const isHomepagePreview = activeView === 'home' && currentUser?.role !== 'student';
  const studentTier: PackageTier = currentUser?.packageTier || 'free';

  // Sync jumped category when user clicks one of the 3 homepage book category thumbnails or visits /audio-pack
  useEffect(() => {
    if (isHomepagePreview || typeof window === 'undefined') return;
    if (activeView === 'audio') {
      setSelectedCategory('ශ්‍රව්‍ය පුහුණු (Listening & Audio)');
      return;
    }
    try {
      const jumpedCategory = window.sessionStorage.getItem('eps_books_category_jump');
      if (jumpedCategory) {
        setSelectedCategory(jumpedCategory);
        window.sessionStorage.removeItem('eps_books_category_jump');
      } else if (activeView === 'books') {
        setSelectedCategory('ALL');
      }
    } catch {}
  }, [activeView, isHomepagePreview]);

  const { unlockedResources, lockedResources } = useMemo(() => {
    const activeOnly = studyResources.filter((r) => r.isActive);
    if (isStudentView) {
      return {
        unlockedResources: activeOnly.filter((r) => r.allowedTiers.includes(studentTier)),
        lockedResources: activeOnly.filter((r) => !r.allowedTiers.includes(studentTier)),
      };
    }
    // Homepage & Books view: show ALL active book types categorized clearly
    return {
      unlockedResources: activeOnly,
      lockedResources: [] as StudyResource[],
    };
  }, [studyResources, isStudentView, studentTier]);

  // Defer PDF worker pre-warming cleanly on desktop / non-mobile devices so mobile page load stays lightweight
  useEffect(() => {
    if (isHomepagePreview || unlockedResources.length === 0 || typeof window === 'undefined') return;
    const isNarrowMobile = typeof window.innerWidth === 'number' && window.innerWidth < 768;
    const saveData = Boolean(
      (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData
    );
    if (isNarrowMobile || saveData) return;

    const allUrls = unlockedResources
      .filter((r) => !getPdfResourceLinks(r.pdfUrl).isPlaceholder)
      .map((r) => r.pdfUrl);
    if (allUrls.length === 0) return;

    const priorityUrls = unlockedResources
      .filter(
        (r) =>
          !getPdfResourceLinks(r.pdfUrl).isPlaceholder &&
          (/EPS-TOPIK Book 1|EPS-TOPIK Book 2/i.test(r.title) || r.showOnHomepage)
      )
      .map((r) => r.pdfUrl);

    const timer = window.setTimeout(() => {
      import('../utils/pdfEngine')
        .then((m) =>
          m.warmPdfCatalog(allUrls, priorityUrls.length > 0 ? priorityUrls : allUrls.slice(0, 2))
        )
        .catch(() => {});
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [unlockedResources, isHomepagePreview]);

  // Background-probe all audio collections (Drive ZIPs & Drive Folders) so typing in Search works across all devices even before scrolling to cards
  useEffect(() => {
    if (isHomepagePreview) return;
    let cancelled = false;
    const probeTargets = unlockedResources
      .map((res) => ({ res, cleanAudioUrl: extractCleanMediaUrl(res.audioUrl) }))
      .filter(({ res, cleanAudioUrl }) => Boolean(cleanAudioUrl && shouldProbeZipAudio(res.audioUrl)));

    if (probeTargets.length === 0) return;

    probeTargets.forEach(({ res, cleanAudioUrl }) => {
      if (tracksByResource[res.id]?.tracks?.length) return;
      setProbingResourceIds((prev) => (prev[res.id] ? prev : { ...prev, [res.id]: true }));

      probeAudioTracksCached(cleanAudioUrl)
        .then((data) => {
          if (cancelled) return;
          if (data.isZip && data.tracks && data.tracks.length > 0) {
            setTracksByResource((prev) => {
              if (prev[res.id]?.tracks?.length === data.tracks!.length) return prev;
              return {
                ...prev,
                [res.id]: { bookTitle: res.title, tracks: data.tracks! },
              };
            });
          }
        })
        .catch(() => {})
        .finally(() => {
          if (cancelled) return;
          setProbingResourceIds((prev) => {
            if (!prev[res.id]) return prev;
            const next = { ...prev };
            delete next[res.id];
            return next;
          });
        });
    });

    return () => {
      cancelled = true;
    };
  }, [unlockedResources, isHomepagePreview]);

  const isProbingAnyAudio = Object.keys(probingResourceIds).length > 0;

  // Build ordered list of categories present across visible books
  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const res of unlockedResources) {
      const cat = inferStudyResourceCategory(res);
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }

    const ordered: { name: string; count: number }[] = [];
    for (const preset of STUDY_RESOURCE_CATEGORIES) {
      const count = counts.get(preset);
      if (count && count > 0) {
        ordered.push({ name: preset, count });
        counts.delete(preset);
      }
    }
    for (const [customName, count] of counts.entries()) {
      ordered.push({ name: customName, count });
    }
    return ordered;
  }, [unlockedResources]);

  // Global search results across all loaded ZIP/Folder tracks AND single-file audio resources sorted by exactness
  const instantAudioMatches = useMemo(() => {
    const q = resourceSearchQuery.trim();
    if (!q) return [];
    const lowerQ = q.toLowerCase();
    const results: { bookTitle: string; track: ZipTrackItem; score: number }[] = [];
    for (const res of unlockedResources) {
      const entry = tracksByResource[res.id];
      if (entry && entry.tracks.length > 0) {
        for (const m of entry.tracks) {
          const score = scoreAudioTrackMatch(m, q);
          if (score < Infinity) {
            results.push({ bookTitle: res.title, track: m, score });
          }
        }
        continue;
      }

      if (res.audioUrl) {
        const audioInfo = getAudioEmbedInfo(res.audioUrl);
        if (audioInfo.mode === 'native_audio' && audioInfo.src) {
          const matchesResourceText =
            res.title.toLowerCase().includes(lowerQ) ||
            Boolean(res.audioTitle && res.audioTitle.toLowerCase().includes(lowerQ)) ||
            Boolean(res.koreanTitle && res.koreanTitle.toLowerCase().includes(lowerQ)) ||
            Boolean(res.descriptionSinhala && res.descriptionSinhala.toLowerCase().includes(lowerQ)) ||
            Boolean(
              res.chapters &&
                res.chapters.some(
                  (c) =>
                    c.titleKorean.toLowerCase().includes(lowerQ) ||
                    c.titleSinhala.toLowerCase().includes(lowerQ) ||
                    String(c.number) === lowerQ.replace(/\D/g, '')
                )
            );
          if (matchesResourceText) {
            results.push({
              bookTitle: res.title,
              score: 40,
              track: {
                index: 1,
                name: res.audioTitle || `${res.title} — Audio`,
                folder: 'Listening Audio',
                path: res.audioTitle || res.title,
                ext: 'AUDIO',
                size: 0,
                streamUrl: audioInfo.src,
              },
            });
          }
        }
      }
    }
    results.sort(
      (a, b) =>
        a.score - b.score ||
        safeNaturalCompare(a.bookTitle, b.bookTitle) ||
        a.track.index - b.track.index
    );
    return results.slice(0, 12);
  }, [resourceSearchQuery, unlockedResources, tracksByResource]);

  const activeInstantMatch = useMemo(() => {
    if (instantAudioMatches.length === 0) return null;
    if (selectedInstantTrackUrl) {
      const found = instantAudioMatches.find(
        (m) => m.track.streamUrl === selectedInstantTrackUrl
      );
      if (found) return found;
    }
    return instantAudioMatches[0];
  }, [instantAudioMatches, selectedInstantTrackUrl]);

  const normalizedResourceQuery = resourceSearchQuery.trim().toLowerCase();
  const isQueryTrackedInAudioToday = Boolean(
    normalizedResourceQuery &&
      studentStudyProgress?.audioSearchesToday?.includes(normalizedResourceQuery)
  );
  const isInstantAudioSearchBlocked = Boolean(
    normalizedResourceQuery &&
      currentUser?.role !== 'admin' &&
      !audioSearchQuota.unlimited &&
      !isQueryTrackedInAudioToday &&
      ((audioSearchQuota.limitReached && (instantAudioMatches.length > 0 || blockedAudioSearchTerm === normalizedResourceQuery)) ||
        blockedAudioSearchTerm === normalizedResourceQuery)
  );

  // Consume 1 daily audio search slot / activity entry once search settles (650ms debounce) AND produces results
  useEffect(() => {
    const q = resourceSearchQuery.trim();
    const norm = q.toLowerCase();
    if (
      !norm ||
      isHomepagePreview ||
      currentUser?.role === 'admin' ||
      instantAudioMatches.length === 0
    ) {
      return;
    }
    if (studentStudyProgress?.audioSearchesToday?.includes(norm)) {
      return;
    }
    const timer = window.setTimeout(() => {
      void recordAudioSearch(q).then((res) => {
        if (!audioSearchQuota.unlimited && (!res.allowed || res.limitReached)) {
          setBlockedAudioSearchTerm(norm);
        }
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    resourceSearchQuery,
    isHomepagePreview,
    currentUser?.role,
    audioSearchQuota.unlimited,
    instantAudioMatches.length,
    studentStudyProgress?.audioSearchesToday,
    recordAudioSearch,
  ]);

  const handleDownloadPdf = (res: StudyResource): boolean => {
    if (!canDownloadPdfBooks) {
      setNotification(PAID_DOWNLOAD_REQUIRED_MSG);
      return false;
    }

    const { downloadUrl, isPlaceholder } = getPdfResourceLinks(res.pdfUrl);

    if (downloadUrl && !isPlaceholder) {
      recordStudyActivity('books_audio_video', 1, `pdf_dl_${res.id}`);
      setNotification(`${res.title} PDF ගොනුව බාගත වෙමින් පවතී...`);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.target = '_blank';
      a.rel = 'noreferrer';
      a.download = `${res.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;
      a.click();
      return true;
    }

    // Starter fallback manifest download for built-in defaults without external Drive URL yet
    setNotification(`${res.title} බාගත කිරීම ආරම්භ විය. (${res.fileSize || 'PDF'})`);
    const chaptersText = res.chapters?.length
      ? res.chapters.map((c) => `Chapter ${c.number}: ${c.titleKorean} - ${c.titleSinhala}`).join('\n')
      : res.descriptionSinhala || '';

    const blob = new Blob(
      [
        `EPS SRI LANKA - OFFICIAL STUDY RESOURCE\n${res.title}\n${res.koreanTitle || ''}\n\n${chaptersText}`,
      ],
      { type: 'text/plain' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${res.id}_EPS_Sri_Lanka.txt`;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  };

  const handleDownloadAudio = (res: StudyResource) => {
    if (!canDownloadAudioPack) {
      setNotification('ශබ්ද පට (Audio Pack) බාගත කිරීම Premium පැකේජය සඳහා පමණි.');
      return;
    }

    const audioInfo = getAudioEmbedInfo(res.audioUrl);
    const targetUrl = audioInfo.downloadUrl || extractCleanMediaUrl(res.audioUrl);
    if (!targetUrl) return;

    recordStudyActivity('books_audio_video', 1, `audio_dl_${res.id}`);
    setNotification(`${res.audioTitle || res.title} Listening ගොනුව බාගත වෙමින් පවතී...`);
    const a = document.createElement('a');
    a.href = targetUrl;
    a.target = '_blank';
    a.rel = 'noreferrer';
    a.download = `${(res.audioTitle || res.title).replace(/[^a-zA-Z0-9_-]+/g, '_')}`;
    a.click();
  };

  const handleDownloadInstantClip = (track: ZipTrackItem) => {
    if (!canDownloadAudioPack) {
      setNotification('ශබ්ද පට (Audio Pack) බාගත කිරීම Premium පැකේජය සඳහා පමණි.');
      return;
    }
    recordStudyActivity('books_audio_video', 1, `clip_dl_${track.streamUrl}`);
    const a = document.createElement('a');
    a.href = `${track.streamUrl}&download=1`;
    a.download = track.name;
    a.click();
  };

  const handlePreviewPdf = (res: StudyResource) => {
    const canViewPdf =
      currentUser?.role === 'admin' ||
      res.showOnHomepage ||
      res.allowedTiers.includes(studentTier);

    if (!canViewPdf) {
      setNotification('මෙම PDF පොත බැලීමට අදාළ පැකේජයක් මිළදී ගන්න.');
      const targetTier = res.allowedTiers.includes('silver')
        ? 'silver'
        : res.allowedTiers.includes('gold')
        ? 'gold'
        : 'premium';
      setSelectedCheckoutPackage(targetTier);
      setActiveModal('checkout');
      return;
    }

    const { previewUrl, downloadUrl, isPlaceholder } = getPdfResourceLinks(res.pdfUrl);
    if (previewUrl && !isPlaceholder) {
      recordStudyActivity('books_audio_video', 1, `pdf_view_${res.id}`);
      setActivePdfPreviewModal({
        title: res.title,
        rawPdfUrl: res.pdfUrl,
        downloadUrl,
      });
    } else if (res.chapters && res.chapters.length > 0) {
      recordStudyActivity('books_audio_video', 1, `pdf_ch_${res.id}`);
      setActiveChaptersModal(res);
    } else {
      handleDownloadPdf(res);
    }
  };

  // Filter by Category Tab + Search Query
  const displayedUnlockedResources = useMemo(() => {
    const categoryFiltered =
      selectedCategory === 'ALL'
        ? unlockedResources
        : unlockedResources.filter((r) => inferStudyResourceCategory(r) === selectedCategory);

    const q = resourceSearchQuery.trim().toLowerCase();
    if (!q) return categoryFiltered;

    const isTrackOrLessonSearch = /^\d+$/.test(q) || /track|listen|පාඩම|lesson/i.test(q);
    if (isTrackOrLessonSearch) {
      const exactMatchBooks = categoryFiltered.filter((r) => {
        const loaded = tracksByResource[r.id]?.tracks;
        const hasTrackMatch = loaded && loaded.length > 0 && matchAudioTracks(loaded, q).length > 0;
        const isPendingProbe = Boolean(probingResourceIds[r.id]);
        const hasTitleOrChapter =
          r.title.toLowerCase().includes(q) ||
          (r.audioTitle && r.audioTitle.toLowerCase().includes(q)) ||
          (r.chapters && r.chapters.some((c) => String(c.number) === q.replace(/\D/g, '')));
        return hasTrackMatch || isPendingProbe || hasTitleOrChapter;
      });
      return exactMatchBooks.length > 0 ? exactMatchBooks : categoryFiltered;
    }

    return categoryFiltered.filter(
      (r) =>
        Boolean(probingResourceIds[r.id]) ||
        r.title.toLowerCase().includes(q) ||
        inferStudyResourceCategory(r).toLowerCase().includes(q) ||
        (r.koreanTitle && r.koreanTitle.toLowerCase().includes(q)) ||
        (r.descriptionSinhala && r.descriptionSinhala.toLowerCase().includes(q)) ||
        (r.audioTitle && r.audioTitle.toLowerCase().includes(q)) ||
        (tracksByResource[r.id]?.tracks &&
          matchAudioTracks(tracksByResource[r.id].tracks, q).length > 0) ||
        (r.chapters &&
          r.chapters.some(
            (c) =>
              c.titleKorean.toLowerCase().includes(q) ||
              c.titleSinhala.toLowerCase().includes(q) ||
              String(c.number).includes(q)
          ))
    );
  }, [unlockedResources, selectedCategory, resourceSearchQuery, tracksByResource, probingResourceIds]);

  // Group filtered resources separately by Category and order Book 1 before Book 2 naturally
  const groupedResources = useMemo(() => {
    const map = new Map<string, StudyResource[]>();
    for (const res of displayedUnlockedResources) {
      const cat = inferStudyResourceCategory(res);
      const list = map.get(cat) || [];
      list.push(res);
      map.set(cat, list);
    }

    const sortItems = (arr: StudyResource[]) =>
      [...arr].sort((a, b) => safeNaturalCompare(a.title, b.title));

    const groups: { category: string; items: StudyResource[] }[] = [];
    for (const preset of STUDY_RESOURCE_CATEGORIES) {
      const items = map.get(preset);
      if (items && items.length > 0) {
        groups.push({ category: preset, items: sortItems(items) });
        map.delete(preset);
      }
    }
    for (const [customCat, items] of map.entries()) {
      groups.push({ category: customCat, items: sortItems(items) });
    }
    return groups;
  }, [displayedUnlockedResources]);

  const getCategoryIcon = (category: string) => {
    if (category.includes('ශ්‍රව්‍ය') || category.includes('Listening')) {
      return <Headphones className="w-4 h-4 text-indigo-600" />;
    }
    if (category.includes('විභාග') || category.includes('Papers')) {
      return <FileText className="w-4 h-4 text-emerald-700" />;
    }
    if (category.includes('ව්‍යාකරණ') || category.includes('Grammar')) {
      return <Layers className="w-4 h-4 text-amber-600" />;
    }
    if (category.includes('පෙළපොත්') || category.includes('Textbook')) {
      return <BookOpen className="w-4 h-4 text-[#092B63]" />;
    }
    return <FolderOpen className="w-4 h-4 text-slate-700" />;
  };

  // Build top 3 homepage featured book category cards with thumbnail artwork
  const homepageFeaturedCategories = useMemo(() => {
    const byCat = new Map<string, StudyResource[]>();
    for (const res of unlockedResources) {
      const cat = inferStudyResourceCategory(res);
      const list = byCat.get(cat) || [];
      list.push(res);
      byCat.set(cat, list);
    }

    const priorityOrder = [
      'පෙළපොත් (Standard Textbooks)',
      'ව්‍යාකරණ සහ වචන (Grammar & Vocabulary)',
      'විභාග ප්‍රශ්න පත්‍ර (Past & Model Papers)',
      'ශ්‍රව්‍ය පුහුණු (Listening & Audio)',
      'වැඩබිම් සහ වෙනත් (Workplace & Other)',
    ];

    const sortedNames: string[] = [];
    for (const p of priorityOrder) {
      if ((byCat.get(p) || []).length > 0) sortedNames.push(p);
    }
    for (const k of byCat.keys()) {
      if (!sortedNames.includes(k)) sortedNames.push(k);
    }

    const metaForCategory = (catName: string) => {
      if (catName.includes('පෙළපොත්') || catName.includes('Textbooks')) {
        return {
          variant: 'textbooks' as const,
          sinhalaTitle: 'නිල EPS-TOPIK පෙළපොත් සහ ශබ්ද පට',
          englishSubtitle: 'Standard Textbooks & Audio',
          description:
            'HRD Korea නිල පෙළපොත් (Book 1 & Book 2) සමඟ සම්පූර්ණ සවන්දීමේ ශබ්ද පට එකතුව.',
        };
      }
      if (catName.includes('ව්‍යාකරණ') || catName.includes('Grammar')) {
        return {
          variant: 'grammar' as const,
          sinhalaTitle: 'ව්‍යාකරණ, සමාන පද සහ වචන පොත්',
          englishSubtitle: 'Grammar, Synonyms & Vocabulary',
          description:
            'සරල සිංහල පැහැදිලි කිරීම් සහිත කොරියානු ව්‍යාකරණ නීති, සමාන/විරුද්ධ පද සහ වචන මාලා.',
        };
      }
      if (catName.includes('ශ්‍රව්‍ය') || catName.includes('Listening')) {
        return {
          variant: 'audio' as const,
          sinhalaTitle: 'ශ්‍රව්‍ය පුහුණු සහ ශබ්ද පට එකතුව',
          englishSubtitle: 'Listening & Audio Training',
          description:
            'පාඩම් 60ට අදාළ පැහැදිලි කොරියානු ශබ්ද පට සහ සවන්දීමේ පුහුණු අභ්‍යාස.',
        };
      }
      return {
        variant: 'papers' as const,
        sinhalaTitle: 'විභාග ප්‍රශ්න පත්‍ර සහ වැඩබිම් පොත්',
        englishSubtitle: 'Exam Papers & Workplace Guides',
        description:
          'ප්‍රස්ථාර, දැන්වීම් පුවරු, කර්මාන්තශාලා සංඥා සහ UBT අනුමාන ප්‍රශ්න පත්‍ර පොත්.',
      };
    };

    return sortedNames.slice(0, 3).map((catName) => {
      const items = [...(byCat.get(catName) || [])].sort((a, b) =>
        safeNaturalCompare(a.title, b.title)
      );
      const audioCount = items.filter((item) => Boolean(item.audioUrl)).length;
      return {
        category: catName,
        items,
        audioCount,
        ...metaForCategory(catName),
      };
    });
  }, [unlockedResources]);

  const handleOpenBooksLibrary = (categoryFilter: string = 'ALL') => {
    try {
      if (categoryFilter === 'ALL') {
        window.sessionStorage.removeItem('eps_books_category_jump');
      } else {
        window.sessionStorage.setItem('eps_books_category_jump', categoryFilter);
      }
    } catch {}
    setSelectedCategory(categoryFilter);
    setActiveView('books');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderCategoryThumbnail = (variant: 'textbooks' | 'grammar' | 'papers' | 'audio') => {
    if (variant === 'textbooks') {
      return (
        <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-gradient-to-br from-[#092B63] via-[#123D85] to-[#1D4ED8] relative p-5 flex items-center justify-between text-white">
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 pointer-events-none" />
          <div className="space-y-1.5 z-10 max-w-[58%]">
            <div className="text-[11px] font-bold tracking-wider uppercase text-amber-300">
              표준교재 1 &amp; 2
            </div>
            <div className="text-lg font-black leading-tight">
              EPS-TOPIK
              <br />
              Textbooks
            </div>
            <div className="text-[11px] text-blue-100">PDF + MP3 Audio</div>
          </div>
          <svg
            viewBox="0 0 120 96"
            className="w-28 h-24 shrink-0 z-10 drop-shadow-md"
            aria-hidden="true"
          >
            <rect x="14" y="14" width="46" height="64" rx="5" fill="#F8FAFC" />
            <rect x="14" y="14" width="9" height="64" rx="2" fill="#C51D3A" />
            <rect x="28" y="25" width="24" height="5" rx="2" fill="#092B63" />
            <rect x="28" y="34" width="18" height="3.5" rx="1.5" fill="#94A3B8" />
            <text x="29" y="57" fontSize="14" fontWeight="800" fill="#092B63">가나다</text>

            <rect x="52" y="22" width="48" height="62" rx="5" fill="#FFFFFF" stroke="#DBEAFE" strokeWidth="1.5" />
            <rect x="52" y="22" width="9" height="62" rx="2" fill="#F59E0B" />
            <rect x="66" y="33" width="26" height="5" rx="2" fill="#092B63" />
            <rect x="66" y="42" width="20" height="3.5" rx="1.5" fill="#94A3B8" />
            <circle cx="80" cy="64" r="10" fill="#EFF6FF" />
            <path d="M77 60v8l7-4-7-4z" fill="#092B63" />
          </svg>
        </div>
      );
    }

    if (variant === 'grammar') {
      return (
        <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-gradient-to-br from-amber-600 via-orange-600 to-rose-700 relative p-5 flex items-center justify-between text-white">
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 pointer-events-none" />
          <div className="space-y-1.5 z-10 max-w-[58%]">
            <div className="text-[11px] font-bold tracking-wider uppercase text-amber-100">
              문법 &amp; 어휘 마스터
            </div>
            <div className="text-lg font-black leading-tight">
              Grammar &amp;
              <br />
              Vocabulary
            </div>
            <div className="text-[11px] text-amber-50">Sinhala Explanations</div>
          </div>
          <svg
            viewBox="0 0 120 96"
            className="w-28 h-24 shrink-0 z-10 drop-shadow-md"
            aria-hidden="true"
          >
            <rect x="18" y="16" width="66" height="58" rx="6" fill="#FFFBEB" />
            <rect x="18" y="16" width="12" height="58" rx="2" fill="#78350F" />
            <rect x="37" y="27" width="38" height="5" rx="2" fill="#B45309" />
            <rect x="37" y="37" width="32" height="4" rx="2" fill="#D97706" opacity="0.6" />
            <rect x="37" y="45" width="28" height="4" rx="2" fill="#D97706" opacity="0.45" />
            <circle cx="88" cy="62" r="16" fill="#FFFFFF" />
            <text x="77" y="67" fontSize="13" fontWeight="800" fill="#B45309">문법</text>
          </svg>
        </div>
      );
    }

    if (variant === 'audio') {
      return (
        <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-gradient-to-br from-indigo-700 via-violet-700 to-slate-900 relative p-5 flex items-center justify-between text-white">
          <div className="space-y-1.5 z-10 max-w-[58%]">
            <div className="text-[11px] font-bold tracking-wider uppercase text-indigo-200">
              듣기 연습 60과
            </div>
            <div className="text-lg font-black leading-tight">
              Listening
              <br />
              Audio Pack
            </div>
            <div className="text-[11px] text-indigo-100">Native Korean Audio</div>
          </div>
          <svg
            viewBox="0 0 120 96"
            className="w-28 h-24 shrink-0 z-10 drop-shadow-md"
            aria-hidden="true"
          >
            <path
              d="M32 54v-6a28 28 0 0 1 56 0v6"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <rect x="24" y="48" width="14" height="26" rx="6" fill="#FBBF24" />
            <rect x="82" y="48" width="14" height="26" rx="6" fill="#FBBF24" />
            <rect x="46" y="46" width="5" height="22" rx="2.5" fill="#A5B4FC" />
            <rect x="57" y="38" width="5" height="30" rx="2.5" fill="#FFFFFF" />
            <rect x="68" y="48" width="5" height="20" rx="2.5" fill="#A5B4FC" />
          </svg>
        </div>
      );
    }

    return (
      <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-gradient-to-br from-emerald-700 via-teal-700 to-slate-900 relative p-5 flex items-center justify-between text-white">
        <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 pointer-events-none" />
        <div className="space-y-1.5 z-10 max-w-[58%]">
          <div className="text-[11px] font-bold tracking-wider uppercase text-emerald-200">
            기출 &amp; 모의고사
          </div>
          <div className="text-lg font-black leading-tight">
            Exam Papers
            <br />
            &amp; Guides
          </div>
          <div className="text-[11px] text-emerald-50">Signs, Graphs &amp; Mock PDFs</div>
        </div>
        <svg
          viewBox="0 0 120 96"
          className="w-28 h-24 shrink-0 z-10 drop-shadow-md"
          aria-hidden="true"
        >
          <rect x="24" y="14" width="60" height="68" rx="6" fill="#FFFFFF" />
          <rect x="33" y="25" width="32" height="5" rx="2" fill="#047857" />
          <rect x="33" y="36" width="42" height="4" rx="2" fill="#94A3B8" />
          <rect x="33" y="46" width="38" height="4" rx="2" fill="#94A3B8" />
          <rect x="33" y="56" width="28" height="4" rx="2" fill="#94A3B8" />
          <circle cx="84" cy="64" r="15" fill="#F59E0B" />
          <path d="M78 64l4 4 8-9" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    );
  };

  if (currentUser?.role === 'student' && currentUser.isActive !== true) {
    return (
      <section className="py-16 bg-white border-b border-slate-200" id="resources">
        <div className="max-w-2xl mx-auto px-4">
          <div className="bg-white rounded-2xl border border-amber-200 p-6 sm:p-8 text-center space-y-4 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <div className="inline-block px-2.5 py-1 rounded-md bg-amber-100 text-amber-900 text-[11px] font-black uppercase tracking-wider">
              Pending Admin Activation
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              පොත් සහ ශබ්ද පට විවෘත කිරීමට Admin අනුමැතිය අවශ්‍යයි
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              ඔබගේ ගිණුම Admin විසින් සක්‍රිය කළ පසු ඔබගේ පැකේජයට අදාළ PDF පොත් සහ ශ්‍රව්‍ය ගොනු විවෘත වනු ඇත.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-16 bg-white border-b border-slate-200 overflow-x-clip" id="resources">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div>
          <div className="text-center max-w-3xl mx-auto mb-8 space-y-2">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#092B63] bg-blue-50 px-3 py-1 rounded-lg border border-blue-200"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {isStudentView
                  ? `${studentTier.toUpperCase()} පැකේජ අධ්‍යයන සම්පත්`
                  : 'සියලුම EPS-TOPIK පොත් සහ ශබ්ද පට'}
              </span>
            </motion.div>
            <motion.h2
              initial={{ opacity: 0, x: 24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.28, delay: 0.03, ease: [0.22, 1, 0.36, 1] }}
              className="text-2xl sm:text-3xl font-extrabold text-[#092B63]"
            >
              EPS-TOPIK PDF පොත් සහ අදාළ ශබ්ද පට (Books & Audio)
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.26, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="text-slate-600 text-sm"
            >
              {isHomepagePreview
                ? 'ප්‍රධාන EPS-TOPIK පොත් වර්ග 3 ක් පහතින් දැක්වේ. සියලුම PDF පොත්, ශ්‍රව්‍ය ගොනු සහ පාඩම් බැලීමට See More ක්ලික් කරන්න.'
                : 'සියලුම පෙළපොත්, ව්‍යාකරණ, ප්‍රශ්න පත්‍ර සහ ශ්‍රවණ ගොනු කාණ්ඩ අනුව පහතින් සොයාගෙන කියවීමට සහ සවන් දීමට හැකිය.'}
              {!canDownloadPdfBooks &&
                ' (PDF බාගත කිරීමට Silver, Gold හෝ Premium පැකේජයක්ද, ශබ්ද පට බාගත කිරීමට Premium පැකේජයක්ද අවශ්‍ය වේ.)'}
            </motion.p>
          </div>

          {isHomepagePreview ? (
            /* HOMEPAGE COMPACT VIEW: 3 Main Book Categories Emerging Like Opening Book Pages + See More Button */
            <div className="max-w-6xl mx-auto space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6" style={{ perspective: '1000px' }}>
                {homepageFeaturedCategories.map((catItem, catIdx) => {
                  const bookInitial =
                    catIdx === 0
                      ? { opacity: 0, rotateY: 16, x: 24, scale: 0.95 }
                      : catIdx === 1
                      ? { opacity: 0, y: 18, scale: 0.94 }
                      : { opacity: 0, rotateY: -16, x: -24, scale: 0.95 };

                  return (
                    <motion.div
                      key={catItem.category}
                      initial={bookInitial}
                      whileInView={{ opacity: 1, rotateY: 0, x: 0, y: 0, scale: 1 }}
                      viewport={{ once: true, amount: 0.05 }}
                      transition={{
                        duration: 0.34,
                        delay: catIdx * 0.045,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      style={{ transformOrigin: catIdx === 0 ? 'right center' : catIdx === 2 ? 'left center' : 'center bottom' }}
                      className="flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenBooksLibrary(catItem.category)}
                        className="w-full h-full text-left bg-white rounded-2xl border border-slate-200 hover:border-[#092B63]/45 p-4 sm:p-5 flex flex-col justify-between gap-4 group cursor-pointer book-spread-card"
                      >
                        <div className="space-y-4">
                          {renderCategoryThumbnail(catItem.variant)}

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#092B63]">
                              <span className="uppercase tracking-wider">{catItem.englishSubtitle}</span>
                              <span className="tabular-nums text-slate-600">
                                PDF {catItem.items.length}ක්
                                {catItem.audioCount > 0 ? ` · Audio ${catItem.audioCount}` : ''}
                              </span>
                            </div>
                            <h3 className="text-base sm:text-lg font-black text-slate-900 group-hover:text-[#092B63] transition-colors leading-snug">
                              {catItem.sinhalaTitle}
                            </h3>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {catItem.description}
                            </p>
                          </div>

                          {/* Sample included book titles */}
                          <div className="pt-2 border-t border-slate-100 space-y-1.5">
                            {catItem.items.slice(0, 2).map((book) => (
                              <div
                                key={book.id}
                                className="flex items-center gap-2 text-xs font-semibold text-slate-700 truncate"
                              >
                                <BookOpen className="w-3.5 h-3.5 text-[#092B63] shrink-0" />
                                <span className="truncate">{book.title}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="pt-2 flex items-center justify-between text-xs font-extrabold text-[#092B63] group-hover:text-[#164B9B]">
                          <span>මෙම කාණ්ඩයේ පොත් බලන්න</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </button>
                    </motion.div>
                  );
                })}
              </div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{ duration: 0.26, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="flex justify-center"
              >
                <button
                  type="button"
                  onClick={() => handleOpenBooksLibrary('ALL')}
                  className="px-7 py-3.5 rounded-2xl bg-[#092B63] hover:bg-[#164B9B] text-white text-sm font-extrabold shadow-md hover:shadow-lg transition-all inline-flex items-center gap-2.5 whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-amber-300" />
                  <span>
                    See More · සියලුම පොත් සහ ශබ්ද පට බලන්න ({unlockedResources.length})
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            </div>
          ) : (
            <>
              {/* Search Bar + Category Filter Bar + Instant Audio Result */}
              {unlockedResources.length > 0 && (
                <div className="max-w-5xl mx-auto mb-9 space-y-4">
              <div className="max-w-3xl mx-auto relative">
                <Search className="w-4 h-4 text-[#092B63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={resourceSearchQuery}
                  onChange={(e) => {
                    setResourceSearchQuery(e.target.value);
                    setSelectedInstantTrackUrl(null);
                  }}
                  placeholder="අවශ්‍ය PDF පොත, කාණ්ඩය, පාඩම හෝ Listening Track අංකය සොයන්න (උදා: 15, Grammar, Book 2)..."
                  className="w-full pl-10 pr-10 py-3 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#092B63] shadow-xs"
                />
                {resourceSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setResourceSearchQuery('');
                      setSelectedInstantTrackUrl(null);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Instant Category Filter Tabs */}
              {availableCategories.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('ALL')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                      selectedCategory === 'ALL'
                        ? 'bg-[#092B63] text-white border-[#092B63] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/50'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>සියලුම කාණ්ඩ</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums ${
                        selectedCategory === 'ALL'
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {unlockedResources.length}
                    </span>
                  </button>

                  {availableCategories.map((cat) => {
                    const isActive = selectedCategory === cat.name;
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() => setSelectedCategory(cat.name)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 cursor-pointer ${
                          isActive
                            ? 'bg-[#092B63] text-white border-[#092B63] shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/50'
                        }`}
                      >
                        <span>{cat.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {cat.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Daily Audio Search Quota Indicator */}
              {!audioSearchQuota.unlimited && currentUser?.role !== 'admin' && (
                <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700">
                  <span className="flex items-center gap-1.5">
                    <Headphones className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span className="tabular-nums">
                      අද දින ශබ්ද පට (Audio) සෙවුම්: <strong>{audioSearchQuota.used} / {audioSearchQuota.limit}</strong>
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCheckoutPackage(studentTier === 'free' ? 'silver' : 'gold');
                      setActiveModal('checkout');
                    }}
                    className="text-[#092B63] hover:text-[#164B9B] hover:underline cursor-pointer"
                  >
                    Unlimited Audio සෙවුම් සඳහා Upgrade කරන්න →
                  </button>
                </div>
              )}

              {/* Instant Listening Search Limit Reached Card */}
              {isInstantAudioSearchBlocked && (
                <div className="max-w-3xl mx-auto p-4 sm:p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs sm:text-sm font-black text-amber-950">
                        අද දින ශබ්ද පට සෙවුම් සීමාව ({audioSearchQuota.limit}) අවසන් වී ඇත
                      </div>
                      <p className="text-[11px] sm:text-xs text-amber-900 leading-relaxed">
                        ඔබගේ {studentTier.toUpperCase()} පැකේජයේ දෛනික ශබ්ද පට සෙවුම් ප්‍රමාණය සම්පූර්ණයි. හෙට උදෑසන 8:00ට නැවත අලුත් වේ, නැතහොත් Gold හෝ Premium පැකේජයකට මාරු වන්න.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCheckoutPackage(studentTier === 'free' ? 'silver' : 'gold');
                      setActiveModal('checkout');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>පැකේජය Upgrade කරන්න</span>
                  </button>
                </div>
              )}

              {/* Instant Listening Search Result Player RIGHT HERE under the search bar! */}
              {!isInstantAudioSearchBlocked && resourceSearchQuery.trim() && !activeInstantMatch && isProbingAnyAudio && (
                <div className="max-w-3xl mx-auto px-4 py-3 rounded-2xl bg-blue-50 border border-blue-200 flex items-center gap-2.5 text-xs font-bold text-[#092B63]">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
                  <span>"{resourceSearchQuery.trim()}" සඳහා ශබ්ද පට සොයමින්...</span>
                </div>
              )}

              {!isInstantAudioSearchBlocked && resourceSearchQuery.trim() && activeInstantMatch && (
                <div className="max-w-3xl mx-auto p-4 rounded-2xl bg-emerald-50/80 border-2 border-emerald-400 shadow-sm space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase shrink-0">
                        Search Result Audio
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                          {activeInstantMatch.track.name}
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-800 truncate">
                          {activeInstantMatch.bookTitle}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadInstantClip(activeInstantMatch.track)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-[11px] font-bold text-emerald-900 flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      {canDownloadAudioPack ? (
                        <Download className="w-3 h-3" />
                      ) : (
                        <Lock className="w-3 h-3 text-amber-600" />
                      )}
                      <span>Download Clip</span>
                    </button>
                  </div>

                  <audio
                    ref={instantAudioRef}
                    controls
                    playsInline
                    x-webkit-airplay="allow"
                    controlsList={!canDownloadAudioPack ? 'nodownload' : undefined}
                    onContextMenu={!canDownloadAudioPack ? (e) => e.preventDefault() : undefined}
                    preload="metadata"
                    src={
                      activeInstantMatch.track.streamUrl
                        ? instantTrackRetryCount > 0
                          ? `${activeInstantMatch.track.streamUrl}${
                              activeInstantMatch.track.streamUrl.includes('?') ? '&' : '?'
                            }${instantTrackRetryCount >= 2 ? 'refresh=1&' : ''}retry=${instantTrackRetryCount}`
                          : activeInstantMatch.track.streamUrl
                        : undefined
                    }
                    onError={() => {
                      if (instantTrackRetryCount < 2) {
                        window.setTimeout(() => {
                          setInstantTrackRetryCount((c) => c + 1);
                        }, 500);
                      }
                    }}
                    className="w-full h-10 rounded-lg"
                  />

                  {instantAudioMatches.length > 1 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {instantAudioMatches.map((m) => {
                        const isChosen =
                          m.track.streamUrl === activeInstantMatch.track.streamUrl;
                        return (
                          <button
                            key={m.track.streamUrl}
                            type="button"
                            onClick={() => {
                              setInstantTrackRetryCount(0);
                              setSelectedInstantTrackUrl(m.track.streamUrl);
                              const el = instantAudioRef.current;
                              if (el) {
                                try {
                                  el.src = m.track.streamUrl;
                                  el.load();
                                  el.play().catch(() => {});
                                } catch {}
                              }
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                              isChosen
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white border border-emerald-200 text-slate-700 hover:bg-emerald-100'
                            }`}
                          >
                            {m.track.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {groupedResources.length === 0 && !(resourceSearchQuery.trim() && (activeInstantMatch || isProbingAnyAudio)) ? (
            <div className="max-w-2xl mx-auto bg-slate-50 border border-dashed border-slate-200 rounded-2xl p-8 text-center text-xs sm:text-sm text-slate-600">
              {resourceSearchQuery.trim() ? (
                <span>&quot;{resourceSearchQuery}&quot; සඳහා ගැළපෙන පොත් හෝ ශබ්ද පට හමු නොවීය.</span>
              ) : (
                <div className="space-y-1.5 font-semibold">
                  <p>EPS Topik පොතේ ඔබට ඇසීමට අවශ්‍ය ශබ්ද පටයේ අංකය ටයිප් කරන්න.</p>
                  <p className="text-[#092B63] font-extrabold">උදාහරණ : 159</p>
                </div>
              )}
            </div>
          ) : groupedResources.length > 0 ? (
            <div className="space-y-12 max-w-6xl mx-auto">
              {groupedResources.map((group) => (
                <div key={group.category} className="space-y-5">
                  {/* Category Section Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-slate-200">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                        {getCategoryIcon(group.category)}
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-black text-slate-900">
                          {group.category}
                        </h3>
                        <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
                          PDF සම්පත් {group.items.length} ක් ඇත
                        </p>
                      </div>
                    </div>

                    {selectedCategory === 'ALL' && availableCategories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(group.category)}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-[#092B63] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                      >
                        මෙම කාණ්ඩය පමණක් පෙන්වන්න
                      </button>
                    )}
                  </div>

                  {/* Books Grid for this Category */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {group.items.map((res) => {
                      const pdfInfo = getPdfResourceLinks(res.pdfUrl);
                      const canViewPdf =
                        currentUser?.role === 'admin' ||
                        res.showOnHomepage ||
                        res.allowedTiers.includes(studentTier);

                      return (
                        <div
                          key={res.id}
                          className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:border-blue-300 transition-all overflow-hidden flex flex-col justify-between p-4 sm:p-6 space-y-4 sm:space-y-5 min-w-0"
                        >
                          <div className="space-y-4">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                                  <span
                                    className={
                                      res.allowedTiers.includes('free') || res.showOnHomepage
                                        ? 'text-emerald-700'
                                        : 'text-amber-700'
                                    }
                                  >
                                    {res.allowedTiers.includes('free') || res.showOnHomepage
                                      ? 'ඔන්ලයින් කියවීම නොමිලේ (Free Read)'
                                      : `${res.allowedTiers.map((t) => t.toUpperCase()).join(' / ')} පැකේජ`}
                                  </span>
                                  {res.fileSize && (
                                    <>
                                      <span className="text-slate-300">·</span>
                                      <span className="text-slate-500 tabular-nums">
                                        {res.fileSize}
                                      </span>
                                    </>
                                  )}
                                </div>
                                <h4 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-1">
                                  {res.title}
                                </h4>
                                {res.koreanTitle && (
                                  <p className="text-xs font-semibold text-[#092B63] mt-0.5">
                                    {res.koreanTitle}
                                  </p>
                                )}
                              </div>
                              <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#092B63] flex items-center justify-center shrink-0">
                                <BookOpen className="w-5 h-5" />
                              </div>
                            </div>

                            {res.descriptionSinhala && (
                              <p className="text-xs text-slate-600 leading-relaxed">
                                {res.descriptionSinhala}
                              </p>
                            )}

                            {/* Embedded Audio Player / Auto-Extracted ZIP Audio List right inside this PDF card */}
                            {res.audioUrl && (
                              <EmbeddedAudioPlayer
                                audioUrl={res.audioUrl}
                                title={res.audioTitle || `${res.title} — Listening Audio`}
                                duration={res.audioDuration}
                                compact
                                hideTopDownloadButton
                                externalSearchQuery={resourceSearchQuery}
                                externalSearchBlocked={isInstantAudioSearchBlocked}
                                onTracksLoaded={(tracks) =>
                                  setTracksByResource((prev) => {
                                    if (prev[res.id]?.tracks === tracks) return prev;
                                    return {
                                      ...prev,
                                      [res.id]: { bookTitle: res.title, tracks },
                                    };
                                  })
                                }
                              />
                            )}
                          </div>

                          {/* Separate PDF & Listening Action Buttons */}
                          <div className="pt-2 flex flex-wrap gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadPdf(res)}
                              className="w-full sm:w-auto sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer sm:whitespace-nowrap text-center"
                            >
                              {canDownloadPdfBooks ? (
                                <Download className="w-4 h-4 shrink-0" />
                              ) : (
                                <Lock className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                              )}
                              <span>PDF Download කරන්න</span>
                            </button>

                            {res.audioUrl && (
                              <button
                                type="button"
                                onClick={() => handleDownloadAudio(res)}
                                className="w-full sm:w-auto sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer sm:whitespace-nowrap text-center"
                              >
                                {canDownloadAudioPack ? (
                                  <Headphones className="w-4 h-4 shrink-0" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                                )}
                                <span>
                                  {canDownloadAudioPack
                                    ? 'Listening Download කරන්න'
                                    : 'Listening Download (Premium)'}
                                </span>
                              </button>
                            )}

                            {!pdfInfo.isPlaceholder && pdfInfo.previewUrl && (
                              <button
                                type="button"
                                onMouseEnter={() => canViewPdf && triggerPdfPrefetch(res.pdfUrl)}
                                onFocus={() => canViewPdf && triggerPdfPrefetch(res.pdfUrl)}
                                onTouchStart={() => canViewPdf && triggerPdfPrefetch(res.pdfUrl)}
                                onClick={() => handlePreviewPdf(res)}
                                className="flex-1 sm:flex-initial py-2.5 px-4 rounded-xl text-xs font-bold text-[#092B63] bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5 cursor-pointer sm:whitespace-nowrap text-center"
                              >
                                {canViewPdf ? (
                                  <Eye className="w-4 h-4" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                                )}
                                <span>PDF බලන්න</span>
                              </button>
                            )}

                            {res.chapters && res.chapters.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setActiveChaptersModal(res)}
                                className="flex-1 sm:flex-initial py-2.5 px-4 rounded-xl text-xs font-bold text-slate-800 bg-slate-100 border border-slate-200 hover:bg-slate-200 transition-colors cursor-pointer sm:whitespace-nowrap text-center"
                              >
                                පාඩම් ලැයිස්තුව
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {/* Locked Higher-Tier Resources (shown only to students on lower tiers inside Student Dashboard) */}
          {isStudentView && lockedResources.length > 0 && (
            <div className="max-w-6xl mx-auto mt-10 space-y-3">
              <div className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                ඉහළ පැකේජ සඳහා විශේෂිත PDF & Audio සම්පත්
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lockedResources.map((res) => (
                  <div
                    key={res.id}
                    className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-amber-700">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {res.allowedTiers.map((t) => t.toUpperCase()).join(' / ')} පැකේජ සඳහා පමණි
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                          {inferStudyResourceCategory(res)}
                        </span>
                      </div>
                      <div className="text-sm font-extrabold text-slate-800 truncate">{res.title}</div>
                      {res.audioUrl && (
                        <div className="text-[11px] text-slate-500 flex items-center gap-1">
                          <Volume2 className="w-3 h-3" />
                          <span>PDF + Audio ඇතුළත් වේ</span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const target = res.allowedTiers.includes('silver')
                          ? 'silver'
                          : res.allowedTiers.includes('gold')
                          ? 'gold'
                          : 'premium';
                        setSelectedCheckoutPackage(target);
                        setActiveModal('checkout');
                      }}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition-colors shrink-0 cursor-pointer"
                    >
                      Upgrade කරන්න
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
            </>
          )}
        </div>
      </div>

      {/* Chapters Preview Modal */}
      {activeChaptersModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/75 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90dvh] flex flex-col">
            <div className="bg-[#092B63] text-white p-4 sm:p-5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-extrabold text-sm sm:text-base break-words">{activeChaptersModal.title}</h3>
                {activeChaptersModal.koreanTitle && (
                  <p className="text-xs text-blue-200 break-words">{activeChaptersModal.koreanTitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveChaptersModal(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-3">
              <div className="text-xs text-slate-500 font-bold uppercase tracking-wider mb-2">
                පාඩම් මාලාවේ පටුන (Table of Chapters):
              </div>
              {(activeChaptersModal.chapters || []).map((ch) => (
                <div
                  key={ch.number}
                  className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 flex items-start gap-3"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#092B63] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {ch.number}
                  </span>
                  <div>
                    <h5 className="font-bold text-slate-900 text-xs sm:text-sm">{ch.titleKorean}</h5>
                    <p className="text-xs text-slate-600 mt-0.5">{ch.titleSinhala}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3.5 sm:p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-end gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setActiveChaptersModal(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                වසන්න
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = handleDownloadPdf(activeChaptersModal);
                  if (ok) setActiveChaptersModal(null);
                }}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#092B63] hover:bg-[#164B9B] flex items-center gap-1.5 cursor-pointer"
              >
                {canDownloadPdfBooks ? (
                  <Download className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span>සම්පූර්ණ PDF එක බාගත කරන්න</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Embedded In-Website Streaming PDF Viewer Modal (lazy-loaded on demand) */}
      {activePdfPreviewModal && (
        <Suspense fallback={null}>
          <PdfViewerModal
            title={activePdfPreviewModal.title}
            rawPdfUrl={activePdfPreviewModal.rawPdfUrl}
            downloadUrl={activePdfPreviewModal.downloadUrl}
            onClose={() => setActivePdfPreviewModal(null)}
          />
        </Suspense>
      )}
    </section>
  );
};
