import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  Globe,
  IdCard,
  Loader2,
  Newspaper,
  RefreshCw,
  ShieldCheck,
  X,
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
  isKoreaRelated: boolean;
}

interface SlbfeArticleDetailClient {
  url: string;
  title: string;
  date: string;
  imageUrl: string;
  paragraphs: string[];
  galleryImages: string[];
}

const SLBFE_KOREAN_DASHBOARD_URL = 'https://services.slbfe.lk/koreandata/KoreanDashboard';
const SLBFE_HOME_URL = 'https://www.slbfe.lk/';
const SLBFE_LATEST_NEWS_URL = 'https://www.slbfe.lk/si/latest-news/';
const HRD_EPS_URL = 'https://eps.hrdkorea.or.kr/';
const IMMIGRATION_HOME_URL = 'https://www.immigration.gov.lk/';
const IMMIGRATION_ESERVICES_URL = 'https://eservices.immigration.gov.lk/';
const NEWS_AUTO_REFRESH_MS = 5 * 60 * 1000;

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

  // Live SLBFE NEWS state (auto-synced from https://www.slbfe.lk/si/latest-news/)
  const [slbfeNews, setSlbfeNews] = useState<SlbfeNewsItemClient[]>([]);
  const [newsFetchedAt, setNewsFetchedAt] = useState<string>('');
  const [newsLoading, setNewsLoading] = useState<boolean>(true);
  const [newsRefreshing, setNewsRefreshing] = useState<boolean>(false);
  const [newsError, setNewsError] = useState<string>('');
  const [newsFilter, setNewsFilter] = useState<'all' | 'korea'>('all');
  const [showAllNews, setShowAllNews] = useState<boolean>(false);

  // In-page SLBFE Article reader state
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
      const endpoint = forceRefresh ? '/api/slbfe-news?refresh=1' : '/api/slbfe-news';
      const res = await fetch(endpoint, { headers: { Accept: 'application/json' } });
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
      setNewsError('SLBFE නිල වෙබ් අඩවියෙන් NEWS ලබාගැනීමට මඳක් ප්‍රමාද වේ.');
    } finally {
      setNewsLoading(false);
      setNewsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadSlbfeNews(false);
    const intervalId = window.setInterval(() => {
      void loadSlbfeNews(true);
    }, NEWS_AUTO_REFRESH_MS);
    return () => window.clearInterval(intervalId);
  }, [loadSlbfeNews]);

  const handleOpenArticleInPage = useCallback(async (item: SlbfeNewsItemClient) => {
    setActiveArticleUrl(item.url);
    setArticleLoading(true);
    setArticleError('');
    setActiveArticleDetail({
      url: item.url,
      title: item.title,
      date: item.date,
      imageUrl: item.imageUrl,
      paragraphs: [],
      galleryImages: [],
    });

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
        galleryImages: Array.isArray(data.galleryImages) ? data.galleryImages : [],
      });
    } catch {
      setArticleError(
        'සම්පූර්ණ ලිපිය පූරණය කිරීමට නොහැකි විය. පහත බටනයෙන් මුල් පිටුව විවෘත කළ හැක.'
      );
    } finally {
      setArticleLoading(false);
    }
  }, []);

  const filteredNews = useMemo(() => {
    if (newsFilter === 'korea') {
      return slbfeNews.filter((item) => item.isKoreaRelated);
    }
    return slbfeNews;
  }, [slbfeNews, newsFilter]);

  const visibleNews = useMemo(() => {
    if (showAllNews || selectedEpsServiceTab === 'news') {
      return filteredNews;
    }
    return filteredNews.slice(0, 12);
  }, [filteredNews, showAllNews, selectedEpsServiceTab]);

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
      stepTag: 'සේවා 05 · EPS NEWS & නිල යාවත්කාලීන',
      titleSi: 'EPS NEWS & SLBFE Official Latest NEWS',
      subtitleEn: 'Live Auto-Synced from SLBFE Official Latest NEWS Portal',
      summarySi:
        'ශ්‍රී ලංකා විදේශ සේවා නියුක්ති කාර්යාංශයේ (SLBFE) නිල වෙබ් අඩවියේ පළවන සියලුම නවතම NEWS, කොරියානු රැකියා කෝටා තොරතුරු සහ නිල දැනුම්දීම් මෙම පිටුව තුළින්ම ස්වයංක්‍රීයව යාවත්කාලීන වේ.',
      imageSrc: koreanNewsImg,
      imageAlt: 'EPS NEWS සහ නිල යාවත්කාලීන',
      icon: Newspaper,
      checklistSi: [
        'SLBFE නිල වෙබ් අඩවියේ (slbfe.lk/si/latest-news) සියලුම NEWS ස්වයංක්‍රීයව පූරණය වේ',
        'ඕනෑම NEWS කාඩ්පතක් මත ක්ලික් කර එහි සම්පූර්ණ විස්තර මෙම පිටුව තුළින්ම කියවිය හැක',
        'වංචනික පුද්ගලයන්ගෙන් ආරක්ෂා වීම — සැමවිටම රජයේ නිල වෙබ් අඩවි පමණක් විශ්වාස කරන්න',
      ],
      officialLinks: [
        {
          label: 'SLBFE Latest NEWS මුල් පිටුව',
          url: SLBFE_LATEST_NEWS_URL,
          domainLabel: 'www.slbfe.lk/si/latest-news/',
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
    { key: 'news', label: 'EPS NEWS' },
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
      {/* Live NEWS Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#C51D3A]">
            <Newspaper className="w-4 h-4 shrink-0" />
            <span>SLBFE Official Latest NEWS Feed</span>
            {formattedSyncTime && (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="text-emerald-700 font-bold tabular-nums">
                  Auto-Updated {formattedSyncTime}
                </span>
              </>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#092B63] tracking-tight">
            SLBFE නවතම නිල NEWS ({filteredNews.length})
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            ශ්‍රී ලංකා විදේශ සේවා නියුක්ති කාර්යාංශයේ (slbfe.lk) සියලුම නිල NEWS මෙම පිටුව තුළ ස්වයංක්‍රීයව යාවත්කාලීන වේ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setNewsFilter('all')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                newsFilter === 'all'
                  ? 'bg-white text-[#092B63] shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              සියලුම NEWS ({slbfeNews.length})
            </button>
            <button
              type="button"
              onClick={() => setNewsFilter('korea')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                newsFilter === 'korea'
                  ? 'bg-white text-[#092B63] shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Korea &amp; Exam NEWS ({slbfeNews.filter((n) => n.isKoreaRelated).length})
            </button>
          </div>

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

      {/* Selected In-Page NEWS Article Reader */}
      {activeArticleUrl && activeArticleDetail && (
        <div className="rounded-3xl border border-[#092B63]/20 bg-slate-50 overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#092B63] text-white">
            <div className="flex items-center gap-2 text-xs font-extrabold">
              <Newspaper className="w-4 h-4 text-amber-300 shrink-0" />
              <span>SLBFE Official NEWS Reader</span>
              {activeArticleDetail.date && (
                <>
                  <span className="text-blue-300" aria-hidden="true">·</span>
                  <span className="tabular-nums text-amber-200">{activeArticleDetail.date}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveArticleUrl('');
                setActiveArticleDetail(null);
                setArticleError('');
              }}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              aria-label="Close NEWS Reader"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 sm:p-7 space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {activeArticleDetail.imageUrl && (
                <div className="lg:col-span-5 rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
                  <img
                    src={activeArticleDetail.imageUrl}
                    alt={activeArticleDetail.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-auto max-h-[340px] object-contain"
                  />
                </div>
              )}

              <div
                className={`${
                  activeArticleDetail.imageUrl ? 'lg:col-span-7' : 'lg:col-span-12'
                } space-y-4`}
              >
                <h3 className="text-lg sm:text-2xl font-black text-slate-900 leading-snug">
                  {activeArticleDetail.title}
                </h3>

                {articleLoading ? (
                  <div className="flex items-center gap-2 text-xs font-bold text-[#092B63] py-4">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>සම්පූර්ණ NEWS ලිපිය පූරණය වෙමින් පවතී...</span>
                  </div>
                ) : articleError ? (
                  <p className="text-xs text-rose-700 font-semibold">{articleError}</p>
                ) : activeArticleDetail.paragraphs.length > 0 ? (
                  <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
                    {activeArticleDetail.paragraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-600">
                    මෙම NEWS ලිපිය සඳහා අමතර ඡායාරූප හෝ විස්තර මුල් SLBFE පිටුවෙන් පරීක්ෂා කළ හැක.
                  </p>
                )}

                {activeArticleDetail.galleryImages.length > 1 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
                    {activeArticleDetail.galleryImages.slice(0, 6).map((imgUrl, idx) => (
                      <div
                        key={idx}
                        className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-200 border border-slate-200"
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
                )}

                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => openSafeExternalLink(activeArticleDetail.url)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>SLBFE නිල ලිපිය විවෘත කරන්න</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveArticleUrl('');
                      setActiveArticleDetail(null);
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                  >
                    වසන්න
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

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
              කරුණාකර නැවත උත්සාහ කරන්න හෝ සෘජුවම SLBFE Latest NEWS වෙත පිවිසෙන්න.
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
              onClick={() => openSafeExternalLink(SLBFE_LATEST_NEWS_URL)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#092B63] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>slbfe.lk/si/latest-news</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleNews.map((item) => {
              const isImgBroken = Boolean(brokenNewsImages[item.id]);
              const isReading = activeArticleUrl === item.url;

              return (
                <article
                  key={item.id}
                  className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all bg-white ${
                    isReading
                      ? 'border-[#092B63] ring-2 ring-[#092B63]/15'
                      : 'border-slate-200 hover:border-[#092B63]'
                  }`}
                >
                  <div>
                    <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                      {item.imageUrl && !isImgBroken ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenNewsImages((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#061A40] to-[#164B9B] flex items-center justify-center text-amber-300">
                          <Newspaper className="w-9 h-9" />
                        </div>
                      )}
                    </div>

                    <div className="p-4 sm:p-5 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-500">
                        {item.date && <span className="tabular-nums text-[#C51D3A]">{item.date}</span>}
                        {item.date && <span aria-hidden="true">·</span>}
                        <span className="text-[#092B63]">SLBFE NEWS</span>
                        {item.isKoreaRelated && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-extrabold">Korea / EPS</span>
                          </>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-black text-slate-900 leading-snug line-clamp-3">
                        {item.title}
                      </h3>
                    </div>
                  </div>

                  <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenArticleInPage(item)}
                      className="min-h-[40px] flex-1 px-3.5 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>{isReading ? 'දැනට කියවමින් පවතී' : 'සම්පූර්ණ NEWS කියවන්න'}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openSafeExternalLink(item.url)}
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

          {selectedEpsServiceTab === 'all' && filteredNews.length > 12 && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowAllNews((prev) => !prev)}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#092B63] text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>
                  {showAllNews
                    ? 'මුල් NEWS 12 පමණක් පෙන්වන්න'
                    : `සියලුම SLBFE NEWS (${filteredNews.length}) මෙතැනින් බලන්න`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </section>
  ) : null;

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
