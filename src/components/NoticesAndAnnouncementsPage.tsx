import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import noticesHeroImg from '../assets/images/eps_notices_hero_1797411721711.jpg';
import { formatGoogleDriveUrl } from '../utils/imageUtils';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Compass,
  ExternalLink,
  Image as ImageIcon,
  Megaphone,
  Newspaper,
  Sparkles,
} from 'lucide-react';

type NoticeFilterKind = 'all' | 'notification' | 'banner' | 'popup';

interface NormalizedNoticeItem {
  kind: 'notification' | 'banner' | 'popup';
  id: string;
  kindLabelSi: string;
  title: string;
  body: string;
  imageUrl?: string;
  actionLabel?: string;
  targetUrl?: string;
  tone?: 'info' | 'warning' | 'urgent' | 'success';
  badgeText?: string;
}

export const NoticesAndAnnouncementsPage: React.FC = () => {
  const {
    currentUser,
    notificationAds,
    bannerAds,
    popupAds,
    selectedNoticeItem,
    setSelectedNoticeItem,
    setActiveView,
    openEpsService,
    navigateBannerOrNoticeTarget,
  } = useApp();

  const [filterKind, setFilterKind] = useState<NoticeFilterKind>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const isStudent = currentUser?.role === 'student';

  const allItems: NormalizedNoticeItem[] = useMemo(() => {
    const items: NormalizedNoticeItem[] = [];

    notificationAds
      .filter((ad) => ad.isActive)
      .forEach((ad) => {
        items.push({
          kind: 'notification',
          id: ad.id,
          kindLabelSi: 'Notification',
          title: ad.title,
          body: ad.message,
          imageUrl: ad.imageUrl,
          actionLabel: ad.actionText || (ad.actionUrl ? 'අදාළ අංශයට යන්න' : undefined),
          targetUrl: ad.actionUrl,
          tone: ad.type,
        });
      });

    bannerAds
      .filter((b) => b.isActive)
      .sort((a, b) => a.order - b.order)
      .forEach((b) => {
        items.push({
          kind: 'banner',
          id: b.id,
          kindLabelSi: 'විශේෂ දැන්වීම',
          title: b.title,
          body: b.subtitle || 'විශේෂ ප්‍රවර්ධන හා විභාග සූදානම් කිරීමේ නිවේදනය.',
          imageUrl: b.imageUrl,
          actionLabel: b.targetUrl ? 'විස්තර / අදාළ පිටුව විවෘත කරන්න' : undefined,
          targetUrl: b.targetUrl,
          badgeText: b.badgeText,
        });
      });

    popupAds
      .filter((p) => p.isActive)
      .forEach((p) => {
        items.push({
          kind: 'popup',
          id: p.id,
          kindLabelSi: 'විශේෂ නිවේදනය',
          title: p.title,
          body: p.description,
          imageUrl: p.imageUrl,
          actionLabel: p.ctaText || (p.ctaUrl ? 'වැඩිදුර විවෘත කරන්න' : undefined),
          targetUrl: p.ctaUrl,
        });
      });

    return items;
  }, [notificationAds, bannerAds, popupAds]);

  const featuredItem = useMemo(() => {
    if (allItems.length === 0) return null;
    if (selectedNoticeItem) {
      const exact = allItems.find(
        (item) => item.kind === selectedNoticeItem.kind && item.id === selectedNoticeItem.id
      );
      if (exact) return exact;
    }
    return allItems[0];
  }, [allItems, selectedNoticeItem]);

  useEffect(() => {
    if (selectedNoticeItem) {
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {}
    }
  }, [selectedNoticeItem]);

  const filteredItems = useMemo(() => {
    if (filterKind === 'all') return allItems;
    return allItems.filter((item) => item.kind === filterKind);
  }, [allItems, filterKind]);

  const getKindIcon = (kind: NormalizedNoticeItem['kind']) => {
    if (kind === 'notification') return <Bell className="w-4 h-4 text-[#C51D3A] shrink-0" />;
    if (kind === 'banner') return <ImageIcon className="w-4 h-4 text-[#092B63] shrink-0" />;
    return <Megaphone className="w-4 h-4 text-amber-700 shrink-0" />;
  };

  const getToneAccentBg = (tone?: NormalizedNoticeItem['tone']) => {
    if (tone === 'urgent') return 'bg-rose-50/70 border-rose-200';
    if (tone === 'warning') return 'bg-amber-50/70 border-amber-200';
    if (tone === 'success') return 'bg-emerald-50/70 border-emerald-200';
    return 'bg-white border-slate-200';
  };

  const handleSelectItem = (item: NormalizedNoticeItem) => {
    setSelectedNoticeItem({ kind: item.kind, id: item.id });
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {}
  };

  const handleViewOtherNotifications = () => {
    setFilterKind('notification');
    try {
      document.getElementById('all-notices-list')?.scrollIntoView({ behavior: 'smooth' });
    } catch {}
  };

  const featuredImgSrc = featuredItem?.imageUrl ? formatGoogleDriveUrl(featuredItem.imageUrl) : '';
  const isExternalTarget = Boolean(
    featuredItem?.targetUrl && /^https?:\/\//i.test(featuredItem.targetUrl)
  );
  const notificationCount = allItems.filter((i) => i.kind === 'notification').length;

  return (
    <section className="min-h-[calc(100vh-80px)] bg-slate-50 py-6 sm:py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        {/* Top Action Navigation Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveView(isStudent ? 'dashboard' : 'home')}
            className="min-h-[44px] sm:min-h-0 py-2 px-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-xs font-bold text-[#092B63] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isStudent ? 'ඩෑෂ්බෝඩ් එකට ආපසු' : 'මුල් පිටුවට ආපසු'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openEpsService('news')}
              className="min-h-[44px] sm:min-h-0 py-2 px-4 rounded-xl bg-white border border-slate-200 hover:border-[#092B63] text-xs font-extrabold text-[#092B63] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Newspaper className="w-4 h-4 text-[#C51D3A]" />
              <span>EPS NEWS</span>
            </button>
            <button
              type="button"
              onClick={() => openEpsService('all')}
              className="min-h-[44px] sm:min-h-0 py-2 px-4 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4 text-amber-300" />
              <span>EPS විභාග සේවා &amp; Admission</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Hero Banner Card */}
        <div className="relative rounded-3xl overflow-hidden border border-slate-200 bg-[#061A40] text-white shadow-sm">
          {!heroImgFailed && (
            <img
              src={noticesHeroImg}
              alt="EPS Sri Lanka නිවේදන සහ Notifications"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-36 sm:h-48 object-cover opacity-35"
            />
          )}
          <div
            className={`${
              heroImgFailed ? 'py-8 sm:py-10' : 'absolute inset-0'
            } bg-gradient-to-r from-[#061A40] via-[#092B63]/90 to-[#092B63]/65 flex flex-col justify-center px-5 sm:px-8 lg:px-10`}
          >
            <div className="max-w-3xl space-y-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>EPS Sri Lanka · Notifications &amp; NEWS</span>
              </div>
              <h1 className="text-xl sm:text-3xl font-black tracking-tight leading-tight">
                නිවේදන, දැන්වීම් සහ Notifications
              </h1>
            </div>
          </div>
        </div>

        {/* Direct Selected Notification / Notice Reader View */}
        {featuredItem ? (
          <div
            className={`rounded-3xl border shadow-xs overflow-hidden ${getToneAccentBg(
              featuredItem.tone
            )}`}
          >
            <div
              className={`grid grid-cols-1 ${
                featuredImgSrc ? 'lg:grid-cols-12' : ''
              } items-stretch`}
            >
              {featuredImgSrc && (
                <div className="lg:col-span-6 bg-slate-950 flex items-center justify-center min-h-[220px] sm:min-h-[300px] overflow-hidden">
                  <img
                    src={featuredImgSrc}
                    alt={featuredItem.title}
                    className="w-full h-full max-h-[420px] object-contain"
                  />
                </div>
              )}

              <div
                className={`${
                  featuredImgSrc ? 'lg:col-span-6' : ''
                } p-6 sm:p-8 flex flex-col justify-between gap-5`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                    {getKindIcon(featuredItem.kind)}
                    <span className="text-[#092B63]">{featuredItem.kindLabelSi}</span>
                    {featuredItem.badgeText && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-[#C51D3A] font-extrabold">{featuredItem.badgeText}</span>
                      </>
                    )}
                  </div>

                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug tracking-tight">
                    {featuredItem.title}
                  </h2>

                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {featuredItem.body}
                  </p>
                </div>

                {/* Direct Actions + Quick Buttons to Other Notifications & NEWS right here */}
                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-200/80">
                  {featuredItem.targetUrl && (
                    <button
                      type="button"
                      onClick={() => navigateBannerOrNoticeTarget(featuredItem.targetUrl)}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>{featuredItem.actionLabel || 'අදාළ අංශය විවෘත කරන්න'}</span>
                      {isExternalTarget ? (
                        <ExternalLink className="w-4 h-4 shrink-0" />
                      ) : (
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleViewOtherNotifications}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#092B63] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Bell className="w-3.5 h-3.5 text-[#C51D3A]" />
                    <span>අනෙක් Notifications ({notificationCount})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEpsService('news')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Newspaper className="w-3.5 h-3.5 text-[#092B63]" />
                    <span>EPS NEWS බලන්න</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#C51D3A]">
                <Bell className="w-4 h-4" />
                <span>EPS-TOPIK Notifications &amp; NEWS</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-[#092B63]">
                දැනට නව විශේෂ Notifications නොමැත — නමුත් SLBFE නිල NEWS විවෘතයි
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
                නව විභාග ලියාපදිංචිය, Admission ලබා ගැනීම, විභාග දින, පාස්පෝට් උපදෙස් සහ SLBFE NEWS සඳහා අපගේ EPS සේවා මධ්‍යස්ථානය වෙත පිවිසෙන්න.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openEpsService('news')}
                className="min-h-[44px] px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#061A40] text-xs font-black inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Newspaper className="w-4 h-4" />
                <span>EPS NEWS බලන්න</span>
              </button>
              <button
                type="button"
                onClick={() => openEpsService('all')}
                className="min-h-[44px] px-5 py-3 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-extrabold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <span>EPS නිල සේවා</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Filter Bar + All Announcements Grid */}
        {allItems.length > 0 && (
          <div id="all-notices-list" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base sm:text-lg font-black text-[#092B63]">
                සියලුම Notifications සහ දැන්වීම් ({filteredItems.length})
              </h3>

              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                {(
                  [
                    { key: 'all', label: 'සියල්ල' },
                    { key: 'notification', label: 'Notifications' },
                    { key: 'banner', label: 'ප්‍රධාන දැන්වීම්' },
                    { key: 'popup', label: 'විශේෂ නිවේදන' },
                  ] as const
                ).map((tab) => {
                  const active = filterKind === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFilterKind(tab.key)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#092B63] text-white border-[#092B63]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#092B63]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => openEpsService('news')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Newspaper className="w-3.5 h-3.5" />
                  <span>EPS NEWS</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredItems.map((item) => {
                const isSelected =
                  featuredItem?.kind === item.kind && featuredItem?.id === item.id;
                const thumbSrc = item.imageUrl ? formatGoogleDriveUrl(item.imageUrl) : '';

                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className={`bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${
                      isSelected
                        ? 'border-[#092B63] ring-2 ring-[#092B63]/15 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      {thumbSrc && (
                        <div className="aspect-[16/9] bg-slate-900 overflow-hidden">
                          <img
                            src={thumbSrc}
                            alt={item.title}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-5 space-y-2.5">
                        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
                          {getKindIcon(item.kind)}
                          <span className="text-[#092B63]">{item.kindLabelSi}</span>
                          {item.badgeText && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-[#C51D3A]">{item.badgeText}</span>
                            </>
                          )}
                        </div>
                        <h4 className="text-base font-black text-slate-900 leading-snug">
                          {item.title}
                        </h4>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                          {item.body}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectItem(item)}
                        className="min-h-[40px] flex-1 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#092B63] text-xs font-extrabold transition-colors cursor-pointer"
                      >
                        {isSelected ? 'දැනට විවෘත කර ඇත' : 'සම්පූර්ණ විස්තර කියවන්න'}
                      </button>
                      {item.targetUrl && (
                        <button
                          type="button"
                          onClick={() => navigateBannerOrNoticeTarget(item.targetUrl)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                          title={item.actionLabel || 'විවෘත කරන්න'}
                        >
                          <span>පිවිසෙන්න</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
