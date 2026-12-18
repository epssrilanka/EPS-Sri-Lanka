import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import type { EpsServiceTabKey } from '../types';
import examRegImg from '../assets/images/eps_exam_registration_1797411719222.jpg';
import admissionImg from '../assets/images/eps_admission_card_1797411719489.jpg';
import examDatesImg from '../assets/images/eps_exam_dates_schedule_1797411720109.jpg';
import passportImg from '../assets/images/eps_passport_service_1797411720006.jpg';
import koreanNewsImg from '../assets/images/eps_korean_news_updates_1797411720607.jpg';
import { openSafeExternalLink } from '../utils/imageUtils';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileBadge2,
  FileText,
  Globe,
  IdCard,
  Loader2,
  Newspaper,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

interface OfficialLinkItem {
  label: string;
  url: string;
  domainLabel: string;
  isPrimary?: boolean;
}

interface ServiceCardSpec {
  id: Exclude<EpsServiceTabKey, 'all'>;
  stepTag: string;
  titleSi: string;
  subtitleEn: string;
  summarySi: string;
  imageSrc: string;
  imageAlt: string;
  icon: React.FC<{ className?: string }>;
  checklistSi: string[];
  officialLinks: OfficialLinkItem[];
  internalAction?: {
    label: string;
    onClickView: 'notices' | 'beginner' | 'ubt_exam';
  };
}

interface SlbfeNewsItemClient {
  id: string;
  title: string;
  date: string;
  imageUrl: string;
  url: string;
  summary?: string;
  isKoreaRelated: boolean;
}

interface SlbfeArticleActionLinkClient {
  label: string;
  url: string;
  kind: 'pdf' | 'portal';
}

interface SlbfeArticleDetailClient {
  url: string;
  title: string;
  date: string;
  imageUrl: string;
  paragraphs: string[];
  actionLinks: SlbfeArticleActionLinkClient[];
  galleryImages: string[];
}

const SLBFE_KOREAN_DASHBOARD_URL = 'https://services.slbfe.lk/koreandata/KoreanDashboard';
const SLBFE_HOME_URL = 'https://www.slbfe.lk/';
const SLBFE_KOREA_RECRUITMENT_URL =
  'https://www.slbfe.lk/si/slbfe-recruitment-co/recruitment-korea/';
const HRD_EPS_URL = 'https://eps.hrdkorea.or.kr/';
const IMMIGRATION_HOME_URL = 'https://www.immigration.gov.lk/';
const IMMIGRATION_ESERVICES_URL = 'https://eservices.immigration.gov.lk/';
const NEWS_AUTO_REFRESH_MS = 60 * 1000;

export const EpsServicesHubPage: React.FC = () => {
  const {
    currentUser,
    selectedEpsServiceTab,
    setSelectedEpsServiceTab,
    setActiveView,
    notificationAds,
    bannerAds,
    openNoticeInPage,
  } = useApp();

  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [brokenNewsImages, setBrokenNewsImages] = useState<Record<string, boolean>>({});

  // Live SLBFE Korea Recruitment NEWS state (auto-synced strictly from recruitment-korea)
  const [slbfeNews, setSlbfeNews] = useState<SlbfeNewsItemClient[]>([]);
  const [newsFetchedAt, setNewsFetchedAt] = useState<string>('');
  const [newsLoading, setNewsLoading] = useState<boolean>(true);
  const [newsRefreshing, setNewsRefreshing] = useState<boolean>(false);
  const [newsError, setNewsError] = useState<string>('');
  const [showAllNews, setShowAllNews] = useState<boolean>(false);
  const [showAllNextNewsList, setShowAllNextNewsList] = useState<boolean>(false);

  // Dedicated SLBFE Article page state
  const [activeArticleUrl, setActiveArticleUrl] = useState<string>('');
  const [activeArticleDetail, setActiveArticleDetail] = useState<SlbfeArticleDetailClient | null>(
    null
  );
  const [articleLoading, setArticleLoading] = useState<boolean>(false);
  const [articleError, setArticleError] = useState<string>('');

  const isStudent = currentUser?.role === 'student';

  const loadSlbfeNews = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setNewsRefreshing(true);
    } else {
      setNewsLoading((prev) => (prev ? true : false));
    }
    setNewsError('');
    try {
      const endpoint = forceRefresh
        ? `/api/slbfe-news?refresh=1&_=${Date.now()}`
        : `/api/slbfe-news?_=${Date.now()}`;
      const res = await fetch(endpoint, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('Failed to load NEWS');
      const data = await res.json();
      if (!data?.ok || !Array.isArray(data.items)) {
        throw new Error('Invalid NEWS payload');
      }
      setSlbfeNews(data.items);
      if (data.fetchedAt) {
        setNewsFetchedAt(String(data.fetchedAt));
      }
    } catch {
      setNewsError('SLBFE නිල වෙබ් අඩවියෙන් කොරියානු නිවේදන ලබාගැනීමට මඳක් ප්‍රමාද වේ.');
    } finally {
      setNewsLoading(false);
      setNewsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSlbfeNews(true);
    const intervalId = window.setInterval(() => {
      void loadSlbfeNews(true);
    }, NEWS_AUTO_REFRESH_MS);
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void loadSlbfeNews(true);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [loadSlbfeNews]);

  useEffect(() => {
    if (selectedEpsServiceTab === 'news') {
      void loadSlbfeNews(true);
    }
  }, [selectedEpsServiceTab, loadSlbfeNews]);

  const handleOpenArticleInPage = useCallback(
    async (
      item: Pick<SlbfeNewsItemClient, 'url' | 'title' | 'date' | 'imageUrl' | 'summary'>,
      options?: { skipHistoryPush?: boolean }
    ) => {
      setActiveArticleUrl(item.url);
      setArticleLoading(true);
      setArticleError('');
      setShowAllNextNewsList(false);
      setActiveArticleDetail({
        url: item.url,
        title: item.title,
        date: item.date,
        imageUrl: item.imageUrl,
        paragraphs: item.summary ? [item.summary] : [],
        actionLinks: [],
        galleryImages: [],
      });

      if (!options?.skipHistoryPush && typeof window !== 'undefined') {
        try {
          const url = new URL(window.location.href);
          if (url.searchParams.get('article') !== item.url) {
            url.searchParams.set('article', item.url);
            window.history.pushState(
              { ...(window.history.state || {}), slbfeArticleUrl: item.url },
              '',
              `${url.pathname}${url.search}${url.hash}`
            );
          }
        } catch {}
      }

      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      try {
        const res = await fetch(
          `/api/slbfe-news?article=${encodeURIComponent(item.url)}`,
          { headers: { Accept: 'application/json' } }
        );
        const data = await res.json();
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || 'Article load failed');
        }
        setActiveArticleDetail({
          url: data.url || item.url,
          title: data.title || item.title,
          date: data.date || item.date,
          imageUrl: data.imageUrl || item.imageUrl,
          paragraphs: Array.isArray(data.paragraphs) ? data.paragraphs : [],
          actionLinks: Array.isArray(data.actionLinks) ? data.actionLinks : [],
          galleryImages: Array.isArray(data.galleryImages) ? data.galleryImages : [],
        });
      } catch {
        setArticleError(
          'සම්පූර්ණ නිවේදනය පූරණය කිරීමට නොහැකි විය. පහත බටනයෙන් මුල් පිටුව විවෘත කළ හැක.'
        );
      } finally {
        setArticleLoading(false);
      }
    },
    []
  );

  const handleCloseArticlePage = useCallback((options?: { skipHistoryUpdate?: boolean }) => {
    setActiveArticleUrl('');
    setActiveArticleDetail(null);
    setArticleError('');
    setShowAllNextNewsList(false);
    if (!options?.skipHistoryUpdate && typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('article')) {
          url.searchParams.delete('article');
          window.history.replaceState(
            window.history.state || {},
            '',
            `${url.pathname}${url.search}${url.hash}`
          );
        }
      } catch {}
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const slbfeNewsRef = useRef<SlbfeNewsItemClient[]>([]);
  useEffect(() => {
    slbfeNewsRef.current = slbfeNews;
  }, [slbfeNews]);

  // Support browser back/forward navigation and direct ?article=... links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncArticleFromLocation = () => {
      try {
        const paramUrl = new URLSearchParams(window.location.search).get('article');
        if (paramUrl) {
          const matched = slbfeNewsRef.current.find((n) => n.url === paramUrl);
          void handleOpenArticleInPage(
            matched || {
              url: paramUrl,
              title: 'SLBFE Official Notice',
              date: '',
              imageUrl: '',
              summary: '',
            },
            { skipHistoryPush: true }
          );
        } else {
          setActiveArticleUrl('');
          setActiveArticleDetail(null);
          setArticleError('');
        }
      } catch {}
    };

    syncArticleFromLocation();
    window.addEventListener('popstate', syncArticleFromLocation);
    return () => window.removeEventListener('popstate', syncArticleFromLocation);
  }, [handleOpenArticleInPage]);

  // If user switches to a non-news service tab (e.g. from Header), exit the open article page
  useEffect(() => {
    if (selectedEpsServiceTab !== 'all' && selectedEpsServiceTab !== 'news' && activeArticleUrl) {
      handleCloseArticlePage();
    }
  }, [selectedEpsServiceTab, activeArticleUrl, handleCloseArticlePage]);

  const visibleNews = useMemo(() => {
    if (showAllNews || selectedEpsServiceTab === 'news') {
      return slbfeNews;
    }
    return slbfeNews.slice(0, 12);
  }, [slbfeNews, showAllNews, selectedEpsServiceTab]);

  // Next & remaining Korea NEWS items ordered cleanly starting right after the currently opened article
  const nextNewsItems = useMemo(() => {
    if (!activeArticleUrl || slbfeNews.length === 0) return [];
    const currentIdx = slbfeNews.findIndex((item) => item.url === activeArticleUrl);
    if (currentIdx === -1) {
      return slbfeNews;
    }
    return [...slbfeNews.slice(currentIdx + 1), ...slbfeNews.slice(0, currentIdx)];
  }, [slbfeNews, activeArticleUrl]);

  const visibleNextNewsItems = useMemo(() => {
    if (showAllNextNewsList) return nextNewsItems;
    return nextNewsItems.slice(0, 15);
  }, [nextNewsItems, showAllNextNewsList]);

  const formattedSyncTime = useMemo(() => {
    if (!newsFetchedAt) return '';
    try {
      return new Date(newsFetchedAt).toLocaleTimeString('en-LK', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }, [newsFetchedAt]);

  const serviceCards: ServiceCardSpec[] = [
    {
      id: 'registration',
      stepTag: 'සේවා 01 · විභාග ලියාපදිංචිය',
      titleSi: 'කොරියානු විභාගයට රෙජිස්ටර් වීම (EPS-TOPIK Registration)',
      subtitleEn: 'SLBFE Online Exam Registration & Application Portal',
      summarySi:
        'ශ්‍රී ලංකා විදේශ සේවා නියුක්ති කාර්යාංශය (SLBFE) හරහා EPS-TOPIK කොරියානු භාෂා ප්‍රවීණතා විභාගයට අන්තර්ජාලයෙන් නිවැරදිව ලියාපදිංචි වීම, අයදුම්පත් සැකසීම සහ තහවුරු කිරීම සඳහා නිල වෙබ් අඩවි.',
      imageSrc: examRegImg,
      imageAlt: 'කොරියානු විභාග ලියාපදිංචි සේවාව',
      icon: ClipboardCheck,
      checklistSi: [
        'වලංගු ශ්‍රී ලංකා විදේශ ගමන් බලපත්‍රය (Passport) සහ ජාතික හැඳුනුම්පත (NIC)',
        'මෑතකදී ලබාගත් පැහැදිලි සුදු පසුබිම සහිත ඡායාරූපය (Digital Scan)',
        'SLBFE අනුමත බැංකු ගෙවීම් රිසිට්පත හෝ Online ගෙවීම් තහවුරු කිරීම',
        'සක්‍රිය ජංගම දුරකථන අංකය හා Email ලිපිනය නිවැරදිව ඇතුළත් කිරීම',
      ],
      officialLinks: [
        {
          label: 'SLBFE Korean Data Portal (ලියාපදිංචි වීම)',
          url: SLBFE_KOREAN_DASHBOARD_URL,
          domainLabel: 'services.slbfe.lk',
          isPrimary: true,
        },
        {
          label: 'SLBFE නිල වෙබ් අඩවිය (slbfe.lk)',
          url: SLBFE_HOME_URL,
          domainLabel: 'www.slbfe.lk',
        },
        {
          label: 'HRD Korea EPS නිල පද්ධතිය',
          url: HRD_EPS_URL,
          domainLabel: 'eps.hrdkorea.or.kr',
        },
      ],
      internalAction: {
        label: 'මුල සිට කොරියානු පාඩම් අරඹන්න',
        onClickView: 'beginner',
      },
    },
    {
      id: 'admission',
      stepTag: 'සේවා 02 · ඇඩ්මිෂන් පත',
      titleSi: 'විභාග Admission පත ලබා ගැනීම (Korean Admission Portal)',
      subtitleEn: 'SLBFE Korean Exam Admission Card Download',
      summarySi:
        'කොරියානු භාෂා විභාගය සඳහා ලියාපදිංචි වූ සිසුන්ට තම නිල විභාග ප්‍රවේශ පත්‍රය (Admission Card) SLBFE නිල ද්වාරය හරහා සෘජුවම පරීක්ෂා කර බාගත කර ගත හැක.',
      imageSrc: admissionImg,
      imageAlt: 'EPS-TOPIK විභාග Admission කාඩ්පත',
      icon: FileBadge2,
      checklistSi: [
        'SLBFE Korean Dashboard වෙත පිවිස ඔබගේ Passport අංකය හෝ Application No ඇතුළත් කරන්න',
        'Admission පතේ ඇති නම, ඡායාරූපය සහ විභාග මධ්‍යස්ථානය නිවැරදිදැයි පරීක්ෂා කරන්න',
        'පැහැදිලි Color Printout පිටපතක් ලබාගෙන විභාග දිනයේදී රැගෙන යන්න',
        'මුල් විදේශ ගමන් බලපත්‍රය (Original Passport) අනිවාර්යයෙන්ම ළඟ තබාගන්න',
      ],
      officialLinks: [
        {
          label: 'Admission බාගත කරන්න (SLBFE Korean Dashboard)',
          url: SLBFE_KOREAN_DASHBOARD_URL,
          domainLabel: 'services.slbfe.lk/koreandata/KoreanDashboard',
          isPrimary: true,
        },
        {
          label: 'SLBFE ප්‍රධාන වෙබ් අඩවිය',
          url: SLBFE_HOME_URL,
          domainLabel: 'www.slbfe.lk',
        },
      ],
      internalAction: {
        label: 'සැබෑ UBT ආදර්ශ විභාග පුහුණු වන්න',
        onClickView: 'ubt_exam',
      },
    },
    {
      id: 'dates',
      stepTag: 'සේවා 03 · විභාග දින හා කාලසටහන්',
      titleSi: 'විභාග දින ලබා ගැනීම සහ කාලසටහන් (Exam Dates & Schedule)',
      subtitleEn: 'Batch Schedule, Test Date & Time Slot Verification',
      summarySi:
        'ඔබට හිමි විභාග දිනය, වේලාව (Session 1–4), විභාග මධ්‍යස්ථානය සහ කාණ්ඩ කාලසටහන් SLBFE හා HRD Korea නිල වෙබ් අඩවි මගින් ක්ෂණිකව පරීක්ෂා කරගන්න.',
      imageSrc: examDatesImg,
      imageAlt: 'කොරියානු විභාග දින සහ කාලසටහන්',
      icon: CalendarDays,
      checklistSi: [
        'නවතම Batch කාලසටහන් සහ විභාග මධ්‍යස්ථාන දැනුම්දීම් නිතිපතා පරීක්ෂා කරන්න',
        'ඔබගේ නියමිත Session වේලාවට පැය 1.5කට පෙර විභාග මධ්‍යස්ථානයට වාර්තා කරන්න',
        'කාලගුණික හෝ විශේෂ හේතු මත දින වෙනස්වීම් SLBFE වෙබ් අඩවියෙන් තහවුරු කරගන්න',
      ],
      officialLinks: [
        {
          label: 'ඔබගේ විභාග දිනය පරීක්ෂා කරන්න (Korean Dashboard)',
          url: SLBFE_KOREAN_DASHBOARD_URL,
          domainLabel: 'services.slbfe.lk/koreandata/KoreanDashboard',
          isPrimary: true,
        },
        {
          label: 'SLBFE කාලසටහන් නිවේදන',
          url: SLBFE_HOME_URL,
          domainLabel: 'www.slbfe.lk',
        },
        {
          label: 'HRD Korea CBT/UBT කාලසටහන්',
          url: HRD_EPS_URL,
          domainLabel: 'eps.hrdkorea.or.kr',
        },
      ],
      internalAction: {
        label: 'වේගවත් UBT පුහුණු විභාග අරඹන්න',
        onClickView: 'ubt_exam',
      },
    },
    {
      id: 'passport',
      stepTag: 'සේවා 04 · විදේශ ගමන් බලපත්‍රය',
      titleSi: 'පාස්පෝට් සකස් කරගැනීම (Passport Application & Requirements)',
      subtitleEn: 'Department of Immigration & Emigration Sri Lanka',
      summarySi:
        'කොරියානු විභාගයට ඉදිරිපත් වීමට පෙර ඔබගේ විදේශ ගමන් බලපත්‍රය (Passport) නිවැරදිව සකස් කරගැනීම, Online දිනයක් වෙන්කර ගැනීම සහ වලංගු කාලසීමාව පරීක්ෂා කිරීම.',
      imageSrc: passportImg,
      imageAlt: 'ශ්‍රී ලංකා විදේශ ගමන් බලපත්‍ර සේවාව',
      icon: IdCard,
      checklistSi: [
        'විභාගයට හා රැකියා ක්‍රියාවලියට අවම වශයෙන් වසරකට වැඩි වලංගු කාලයක් තිබිය යුතුය',
        'උප්පැන්න සහතිකයේ හා හැඳුනුම්පතේ නම, උපන්දිනය හරියටම ගැළපිය යුතුය',
        'Online Appointment වෙන්කර ගැනීම හා අවශ්‍ය K-35 පෝරමය සම්පූර්ණ කිරීම',
        'එක්දින සේවාව (One-Day Service) හෝ සාමාන්‍ය සේවාව සඳහා මුදල් ගෙවීම් විස්තර',
      ],
      officialLinks: [
        {
          label: 'ආගමන හා විගමන දෙපාර්තමේන්තුව (Immigration.gov.lk)',
          url: IMMIGRATION_HOME_URL,
          domainLabel: 'www.immigration.gov.lk',
          isPrimary: true,
        },
        {
          label: 'Passport Online E-Services / Appointment',
          url: IMMIGRATION_ESERVICES_URL,
          domainLabel: 'eservices.immigration.gov.lk',
        },
      ],
    },
    {
      id: 'news',
      stepTag: 'සේවා 05 · Korea & Exam NEWS',
      titleSi: 'Korea & Exam NEWS (SLBFE Official Announcements)',
      subtitleEn: 'Live Auto-Synced from SLBFE Korea Recruitment Portal',
      summarySi:
        'ශ්‍රී ලංකා විදේශ සේවා නියුක්ති කාර්යාංශයේ (SLBFE) කොරියානු රැකියා බඳවාගැනීම් හා විභාග නිවේදන (recruitment-korea) පිටුවේ පළවන නිවේදන පමණක් මෙහි එම ආකාරයෙන්ම ක්ෂණිකව යාවත්කාලීන වේ.',
      imageSrc: koreanNewsImg,
      imageAlt: 'Korea & Exam NEWS සහ SLBFE නිල නිවේදන',
      icon: Newspaper,
      checklistSi: [
        'SLBFE කොරියානු බඳවාගැනීම් පිටුවේ (slbfe.lk/si/slbfe-recruitment-co/recruitment-korea/) නිවේදන පමණක් ස්වයංක්‍රීයව පළ වේ',
        'නව විභාග දින, Admission, Medical, Interview සහ PDF උපදෙස් ක්ෂණිකව යාවත්කාලීන වේ',
        'වංචනික පුද්ගලයන්ගෙන් ආරක්ෂා වීම — සැමවිටම රජයේ නිල වෙබ් අඩවි පමණක් විශ්වාස කරන්න',
      ],
      officialLinks: [
        {
          label: 'SLBFE Korea Recruitment මුල් පිටුව',
          url: SLBFE_KOREA_RECRUITMENT_URL,
          domainLabel: 'www.slbfe.lk/si/slbfe-recruitment-co/recruitment-korea/',
          isPrimary: true,
        },
        {
          label: 'HRD Korea EPS නිල ද්වාරය',
          url: HRD_EPS_URL,
          domainLabel: 'eps.hrdkorea.or.kr',
        },
      ],
      internalAction: {
        label: 'Notifications සහ නිවේදන බලන්න',
        onClickView: 'notices',
      },
    },
  ];

  const tabs: { key: EpsServiceTabKey; label: string }[] = [
    { key: 'all', label: 'සියලුම සේවා (5)' },
    { key: 'registration', label: 'විභාග රෙජිස්ටර්' },
    { key: 'admission', label: 'Admission ලබාගැනීම' },
    { key: 'dates', label: 'විභාග දින' },
    { key: 'passport', label: 'පාස්පෝට්' },
    { key: 'news', label: 'Korea & Exam NEWS' },
  ];

  const displayedCards =
    selectedEpsServiceTab === 'all'
      ? serviceCards
      : serviceCards.filter((card) => card.id === selectedEpsServiceTab);

  const showLiveNewsFeed =
    selectedEpsServiceTab === 'news' || selectedEpsServiceTab === 'all';

  const recentAnnouncements = [
    ...notificationAds
      .filter((a) => a.isActive)
      .slice(0, 2)
      .map((a) => ({ kind: 'notification' as const, id: a.id, title: a.title, desc: a.message })),
    ...bannerAds
      .filter((b) => b.isActive)
      .slice(0, 2)
      .map((b) => ({ kind: 'banner' as const, id: b.id, title: b.title, desc: b.subtitle || '' })),
  ].slice(0, 3);

  const liveNewsSectionElement = showLiveNewsFeed ? (
    <section
      id="slbfe-live-news-section"
      className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-8 space-y-6 shadow-xs"
    >
      {/* Live Korea & Exam NEWS Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#C51D3A]">
            <Newspaper className="w-4 h-4 shrink-0" />
            <span>SLBFE Official Korea Recruitment &amp; Exam Notices</span>
            {formattedSyncTime && (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-emerald-700 font-bold tabular-nums">
                  Live Sync {formattedSyncTime}
                </span>
              </>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#092B63] tracking-tight">
            Korea &amp; Exam NEWS ({slbfeNews.length})
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            SLBFE නිල කොරියානු රැකියා බඳවාගැනීම් පිටුවේ (recruitment-korea) පළවන නිවේදන පමණක් එම ආකාරයෙන්ම ක්ෂණිකව යාවත්කාලීන වේ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openSafeExternalLink(SLBFE_KOREA_RECRUITMENT_URL)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#092B63] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>SLBFE Korea Page</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void loadSlbfeNews(true)}
            disabled={newsRefreshing}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-[#092B63] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${newsRefreshing ? 'animate-spin' : ''}`} />
            <span>{newsRefreshing ? 'යාවත්කාලීන වේ...' : 'Refresh NEWS'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('notices')}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5 text-amber-300" />
            <span>Notifications</span>
          </button>
        </div>
      </div>

      {/* Feed States */}
      {newsLoading && slbfeNews.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden p-4 space-y-3"
            >
              <div className="aspect-[16/9] rounded-xl bg-slate-200" />
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-4 w-full bg-slate-200 rounded" />
              <div className="h-4 w-2/3 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      ) : newsError && slbfeNews.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-black text-amber-950">{newsError}</div>
            <p className="text-xs text-amber-800">
              කරුණාකර නැවත උත්සාහ කරන්න හෝ සෘජුවම SLBFE Korea Recruitment පිටුවට පිවිසෙන්න.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadSlbfeNews(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-extrabold cursor-pointer"
            >
              නැවත උත්සාහ කරන්න
            </button>
            <button
              type="button"
              onClick={() => openSafeExternalLink(SLBFE_KOREA_RECRUITMENT_URL)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>slbfe.lk/si/slbfe-recruitment-co/recruitment-korea</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleNews.map((item) => {
              const isImgBroken = Boolean(brokenNewsImages[item.id]);

              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-200 hover:border-[#092B63] hover:shadow-md overflow-hidden flex flex-col justify-between transition-all bg-white group"
                >
                  <button
                    type="button"
                    onClick={() => void handleOpenArticleInPage(item)}
                    className="text-left w-full flex-1 flex flex-col cursor-pointer"
                  >
                    <div className="w-full aspect-[16/9] bg-slate-100 overflow-hidden">
                      {item.imageUrl && !isImgBroken ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenNewsImages((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#061A40] to-[#164B9B] flex items-center justify-center text-amber-300">
                          <Newspaper className="w-9 h-9" />
                        </div>
                      )}
                    </div>

                    <div className="p-4 sm:p-5 space-y-2 w-full">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-500">
                        {item.date && <span className="tabular-nums text-[#C51D3A]">{item.date}</span>}
                        {item.date && <span aria-hidden="true">·</span>}
                        <span className="text-[#092B63]">SLBFE Korea Notice</span>
                      </div>

                      <h3 className="text-sm sm:text-base font-black text-slate-900 group-hover:text-[#092B63] transition-colors leading-snug line-clamp-3">
                        {item.title}
                      </h3>

                      {item.summary && (
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {item.summary}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenArticleInPage(item)}
                      className="min-h-[40px] flex-1 px-3.5 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>තවත් කියවන්න</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openSafeExternalLink(item.url);
                      }}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#092B63] text-xs font-bold inline-flex items-center justify-center transition-colors cursor-pointer"
                      title="SLBFE වෙබ් අඩවියේ විවෘත කරන්න"
                      aria-label="Open on SLBFE"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {selectedEpsServiceTab === 'all' && slbfeNews.length > 12 && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowAllNews((prev) => !prev)}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#092B63] text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>
                  {showAllNews
                    ? 'මුල් නිවේදන 12 පමණක් පෙන්වන්න'
                    : `සියලුම කොරියානු නිවේදන (${slbfeNews.length}) මෙතැනින් බලන්න`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  ) : null;

  // Dedicated Separate Page View when a Korea & Exam NEWS item is opened
  if (activeArticleUrl && activeArticleDetail) {
    const heroImgBroken = Boolean(brokenNewsImages[`detail-${activeArticleUrl}`]);

    return (
      <section className="min-h-[calc(100vh-80px)] bg-slate-50 py-6 sm:py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Top Navigation Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => handleCloseArticlePage()}
              className="min-h-[44px] sm:min-h-0 py-2 px-4 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-xs font-extrabold text-[#092B63] inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Korea &amp; Exam NEWS වෙත ආපසු</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openSafeExternalLink(SLBFE_KOREA_RECRUITMENT_URL)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-[#092B63] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>SLBFE Korea Page</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  handleCloseArticlePage();
                  setActiveView(isStudent ? 'dashboard' : 'home');
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{isStudent ? 'ඩෑෂ්බෝඩ්' : 'මුල් පිටුව'}</span>
              </button>
            </div>
          </div>

          {/* Dedicated News Article Card */}
          <article className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 py-4 bg-[#092B63] text-white">
              <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                <Newspaper className="w-4 h-4 text-amber-300 shrink-0" />
                <span>Korea &amp; Exam NEWS · SLBFE Official Notice</span>
                {activeArticleDetail.date && (
                  <>
                    <span className="text-blue-300" aria-hidden="true">·</span>
                    <span className="tabular-nums text-amber-200">{activeArticleDetail.date}</span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => openSafeExternalLink(activeArticleDetail.url)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>SLBFE මුල් පිටුව</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <div className="p-5 sm:p-8 space-y-6">
              <div className="space-y-3">
                {activeArticleDetail.date && (
                  <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#C51D3A] tabular-nums">
                    <CalendarDays className="w-4 h-4 shrink-0" />
                    <span>පළ කළ දිනය: {activeArticleDetail.date}</span>
                  </div>
                )}
                <h1 className="text-xl sm:text-3xl font-black text-slate-900 leading-snug tracking-tight">
                  {activeArticleDetail.title}
                </h1>
              </div>

              {activeArticleDetail.imageUrl && !heroImgBroken && (
                <div className="rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 flex items-center justify-center">
                  <img
                    src={activeArticleDetail.imageUrl}
                    alt={activeArticleDetail.title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenNewsImages((prev) => ({
                        ...prev,
                        [`detail-${activeArticleUrl}`]: true,
                      }))
                    }
                    className="w-full h-auto max-h-[480px] object-contain"
                  />
                </div>
              )}

              {articleLoading ? (
                <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#092B63] py-6 px-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>සම්පූර්ණ නිවේදනය සහ අදාළ PDF / සබැඳි පූරණය වෙමින් පවතී...</span>
                </div>
              ) : articleError ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs sm:text-sm text-rose-700 font-semibold">
                  {articleError}
                </div>
              ) : (
                <div className="space-y-5">
                  {activeArticleDetail.actionLinks.length > 0 && (
                    <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 sm:p-5 space-y-3">
                      <div className="text-xs sm:text-sm font-black text-[#092B63]">
                        නිල සබැඳි සහ PDF උපදෙස් පත්‍රිකා:
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {activeArticleDetail.actionLinks.map((lnk, idx) => (
                          <button
                            key={`${lnk.url}-${idx}`}
                            type="button"
                            onClick={() => openSafeExternalLink(lnk.url)}
                            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                              lnk.kind === 'pdf'
                                ? 'bg-white hover:bg-rose-50 text-[#C51D3A] border border-rose-200 shadow-xs'
                                : 'bg-[#092B63] hover:bg-[#164B9B] text-white shadow-xs'
                            }`}
                          >
                            {lnk.kind === 'pdf' ? (
                              <FileText className="w-4 h-4 shrink-0" />
                            ) : (
                              <ExternalLink className="w-4 h-4 shrink-0" />
                            )}
                            <span>{lnk.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeArticleDetail.paragraphs.length > 0 ? (
                    <div className="space-y-3.5 text-sm sm:text-base text-slate-700 leading-relaxed">
                      {activeArticleDetail.paragraphs.map((para, idx) => (
                        <p key={idx}>{para}</p>
                      ))}
                    </div>
                  ) : activeArticleDetail.actionLinks.length === 0 ? (
                    <p className="text-xs sm:text-sm text-slate-600">
                      මෙම නිවේදනයේ අමතර විස්තර පහත නිල SLBFE පිටුවෙන් පරීක්ෂා කළ හැක.
                    </p>
                  ) : null}

                  {activeArticleDetail.galleryImages.length > 1 && (
                    <div className="space-y-2.5 pt-2">
                      <div className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                        අමතර ඡායාරූප
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {activeArticleDetail.galleryImages.slice(0, 6).map((imgUrl, idx) => (
                          <div
                            key={idx}
                            className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200"
                          >
                            <img
                              src={imgUrl}
                              alt={`${activeArticleDetail.title} ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => openSafeExternalLink(activeArticleDetail.url)}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>SLBFE නිල නිවේදනය විවෘත කරන්න</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCloseArticlePage()}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>සියලුම නිවේදන වෙත</span>
                  </button>
                </div>

                {formattedSyncTime && (
                  <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                    Live Sync {formattedSyncTime}
                  </span>
                )}
              </div>
            </div>
          </article>

          {/* Next & Remaining News List Underneath */}
          <section className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="space-y-0.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#C51D3A]">
                  Korea &amp; Exam NEWS · Next Updates
                </div>
                <h2 className="text-lg sm:text-xl font-black text-[#092B63]">
                  ඊළඟ කොරියානු හා විභාග නිවේදන ({nextNewsItems.length})
                </h2>
              </div>

              <button
                type="button"
                onClick={() => void loadSlbfeNews(true)}
                disabled={newsRefreshing}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-[#092B63] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${newsRefreshing ? 'animate-spin' : ''}`} />
                <span>{newsRefreshing ? 'යාවත්කාලීන වේ...' : 'Refresh NEWS'}</span>
              </button>
            </div>

            {newsLoading && nextNewsItems.length === 0 ? (
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500 py-4">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>ඊළඟ නිවේදන ලැයිස්තුව පූරණය වෙමින් පවතී...</span>
              </div>
            ) : nextNewsItems.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                වෙනත් නිවේදන දැනට නොමැත.
              </p>
            ) : (
              <>
                <ul className="divide-y divide-slate-100">
                  {visibleNextNewsItems.map((nextItem) => {
                    const isThumbBroken = Boolean(brokenNewsImages[nextItem.id]);

                    return (
                      <li key={nextItem.id}>
                        <button
                          type="button"
                          onClick={() => void handleOpenArticleInPage(nextItem)}
                          className="w-full text-left py-3.5 px-2 sm:px-3 -mx-2 sm:-mx-3 rounded-2xl hover:bg-slate-50 transition-colors flex items-start sm:items-center gap-3.5 sm:gap-4 group cursor-pointer"
                        >
                          <div className="w-20 h-14 sm:w-28 sm:h-20 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                            {nextItem.imageUrl && !isThumbBroken ? (
                              <img
                                src={nextItem.imageUrl}
                                alt={nextItem.title}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setBrokenNewsImages((prev) => ({
                                    ...prev,
                                    [nextItem.id]: true,
                                  }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-br from-[#061A40] to-[#164B9B] flex items-center justify-center text-amber-300">
                                <Newspaper className="w-5 h-5" />
                              </div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                              {nextItem.date && (
                                <span className="tabular-nums text-[#C51D3A]">{nextItem.date}</span>
                              )}
                              {nextItem.date && <span className="text-slate-300" aria-hidden="true">·</span>}
                              <span className="text-[#092B63]">SLBFE Korea Notice</span>
                            </div>
                            <h3 className="text-xs sm:text-base font-black text-slate-900 group-hover:text-[#092B63] transition-colors line-clamp-2 leading-snug">
                              {nextItem.title}
                            </h3>
                            {nextItem.summary && (
                              <p className="text-[11px] sm:text-xs text-slate-600 line-clamp-1">
                                {nextItem.summary}
                              </p>
                            )}
                          </div>

                          <div className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 group-hover:bg-[#092B63] text-[#092B63] group-hover:text-white text-xs font-extrabold transition-colors shrink-0">
                            <span>කියවන්න</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {nextNewsItems.length > 15 && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAllNextNewsList((prev) => !prev)}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#092B63] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>
                        {showAllNextNewsList
                          ? 'මුල් නිවේදන 15 පමණක් පෙන්වන්න'
                          : `තවත් නිවේදන (${nextNewsItems.length - 15}) ලැයිස්තුවෙන් බලන්න`}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-[calc(100vh-80px)] bg-slate-50 py-6 sm:py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {/* Top Back Strip + Direct Admission Quick Button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveView(isStudent ? 'dashboard' : 'home')}
            className="min-h-[44px] sm:min-h-0 py-2 px-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-xs font-bold text-[#092B63] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isStudent ? 'ඩෑෂ්බෝඩ් එකට ආපසු' : 'මුල් පිටුවට ආපසු'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveView('notices')}
              className="min-h-[44px] sm:min-h-0 py-2 px-4 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-xs font-bold text-[#092B63] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4 text-[#C51D3A]" />
              <span>Notifications සහ නිවේදන</span>
            </button>
            <button
              type="button"
              onClick={() => openSafeExternalLink(SLBFE_KOREAN_DASHBOARD_URL)}
              className="min-h-[44px] sm:min-h-0 py-2 px-4 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>SLBFE Korean Dashboard</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Section Hero Header */}
        <div className="bg-gradient-to-br from-[#061A40] via-[#092B63] to-[#123E87] text-white rounded-3xl p-6 sm:p-8 lg:p-10 shadow-sm space-y-5">
          <div className="max-w-4xl space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Globe className="w-4 h-4 shrink-0" />
              <span>EPS-TOPIK Official Services &amp; Live NEWS</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight leading-tight">
              කොරියානු විභාග සේවා, Admission සහ EPS NEWS
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed max-w-3xl">
              විභාග ලියාපදිංචිය, SLBFE Admission ලබා ගැනීම, විභාග දින පරීක්ෂාව, පාස්පෝට් සකස් කිරීම සහ SLBFE නිල NEWS සියල්ල මෙම පිටුවෙන්ම සෘජුවම ලබාගන්න.
            </p>
          </div>

          {/* Interactive Service Tabs */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {tabs.map((tab) => {
              const active = selectedEpsServiceTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedEpsServiceTab(tab.key)}
                  className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer border whitespace-nowrap ${
                    active
                      ? 'bg-amber-400 text-[#061A40] border-amber-300 shadow-sm'
                      : 'bg-white/10 text-blue-50 border-white/15 hover:bg-white/20'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* When EPS NEWS tab is focused, put Live Auto-Updating SLBFE NEWS right at the top */}
        {selectedEpsServiceTab === 'news' && liveNewsSectionElement}

        {/* Service Cards List */}
        <div className="space-y-6">
          {displayedCards.map((card) => {
            const Icon = card.icon;
            const imgBroken = Boolean(brokenImages[card.id]);

            return (
              <article
                key={card.id}
                className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                  {/* Left Photo Panel */}
                  <div className="lg:col-span-5 bg-slate-100 flex items-center justify-center relative overflow-hidden">
                    {!imgBroken ? (
                      <img
                        src={card.imageSrc}
                        alt={card.imageAlt}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [card.id]: true }))
                        }
                        className="w-full h-full aspect-[4/3] object-cover"
                      />
                    ) : (
                      <div className="w-full aspect-[4/3] bg-gradient-to-br from-[#061A40] to-[#164B9B] flex flex-col items-center justify-center gap-3 p-6 text-white text-center">
                        <Icon className="w-12 h-12 text-amber-300" />
                        <span className="text-sm font-black">{card.titleSi}</span>
                      </div>
                    )}
                  </div>

                  {/* Right Details & Official Portals */}
                  <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <Icon className="w-4 h-4 text-[#C51D3A] shrink-0" />
                        <span className="text-[#C51D3A]">{card.stepTag}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-500">{card.subtitleEn}</span>
                      </div>

                      <h2 className="text-xl sm:text-2xl font-black text-[#092B63] tracking-tight leading-snug">
                        {card.titleSi}
                      </h2>

                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {card.summarySi}
                      </p>

                      {/* Key Requirements / Steps */}
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                        <div className="text-xs font-black text-slate-800">
                          අවශ්‍ය කරුණු සහ පියවර:
                        </div>
                        <ul className="space-y-1.5 text-xs text-slate-700">
                          {card.checklistSi.map((item, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              <span className="leading-snug">{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Official External Links + Internal Platform Action */}
                    <div className="pt-2 border-t border-slate-100 space-y-3">
                      <div className="flex flex-wrap gap-2.5">
                        {card.officialLinks.map((link) => (
                          <button
                            key={link.label}
                            type="button"
                            onClick={() => openSafeExternalLink(link.url)}
                            className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                              link.isPrimary
                                ? 'bg-[#092B63] hover:bg-[#164B9B] text-white shadow-xs'
                                : 'bg-slate-100 hover:bg-slate-200 text-[#092B63] border border-slate-200'
                            }`}
                          >
                            <span>{link.label}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        ))}

                        {card.internalAction && (
                          <button
                            type="button"
                            onClick={() => setActiveView(card.internalAction!.onClickView)}
                            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <span>{card.internalAction.label}</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>
                          නිල වෙබ් අඩවි සබැඳි ආරක්ෂිතව නව ටැබ් එකක විවෘත වේ (
                          {card.officialLinks.map((l) => l.domainLabel).join(' · ')})
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* When viewing All Services, place Live Auto-Updating SLBFE NEWS feed below service cards */}
        {selectedEpsServiceTab === 'all' && liveNewsSectionElement}

        {/* Live Website Notifications Bridge */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-[#C51D3A] flex items-center gap-1.5">
                <Bell className="w-4 h-4" />
                <span>Notifications සහ විශේෂ දැන්වීම්</span>
              </div>
              <h3 className="text-lg font-black text-[#092B63]">
                EPS Sri Lanka නවතම Notifications
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('notices')}
              className="min-h-[44px] sm:min-h-0 px-4 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>සියලුම Notifications බලන්න</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentAnnouncements.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {recentAnnouncements.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onClick={() => openNoticeInPage({ kind: item.kind, id: item.id })}
                  className="text-left p-4 rounded-2xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-[#092B63] transition-colors space-y-1.5 cursor-pointer"
                >
                  <div className="text-xs font-black text-[#092B63] line-clamp-1">
                    {item.title}
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {item.desc}
                  </p>
                  <div className="text-[11px] font-bold text-[#C51D3A] pt-0.5 inline-flex items-center gap-1">
                    <span>කියවන්න</span>
                    <ArrowRight className="w-3 h-3" />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              සියලුම නවතම නිවේදන, Notifications සහ විභාග දැනුම්දීම් කියවීමට ඉහත බටනය ක්ලික් කරන්න.
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
