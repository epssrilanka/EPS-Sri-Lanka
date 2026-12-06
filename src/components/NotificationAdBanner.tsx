import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { AlertCircle, ArrowRight, Bell, CheckCircle2, Info, Sparkles, X } from 'lucide-react';
import { formatGoogleDriveUrl, openSafeExternalLink } from '../utils/imageUtils';

export const NotificationAdBanner: React.FC = () => {
  const { notificationAds, activeView, setActiveView } = useApp();

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  // Never render notification ads inside the Admin Panel
  if (activeView === 'admin') return null;

  // Filter active notification ads matching the placement rule
  const eligibleAds = notificationAds.filter((ad) => {
    if (!ad.isActive) return false;
    if (dismissedIds.includes(ad.id)) return false;

    if (ad.targetPlacement === 'home') {
      return activeView === 'home';
    }
    if (ad.targetPlacement === 'dashboard') {
      return activeView === 'dashboard';
    }
    if (ad.targetPlacement === 'all') {
      return true;
    }

    return false;
  });

  if (eligibleAds.length === 0) return null;

  const currentAd = eligibleAds[0];

  const handleAction = () => {
    if (!currentAd.actionUrl) return;

    if (currentAd.actionUrl === 'ubt_exam') {
      setActiveView('ubt_exam');
    } else if (currentAd.actionUrl === 'questions') {
      setActiveView('questions');
    } else if (currentAd.actionUrl === 'dictionary') {
      setActiveView('dictionary');
    } else if (currentAd.actionUrl === 'books') {
      setActiveView('books');
    } else if (currentAd.actionUrl.startsWith('#packages')) {
      if (activeView !== 'home') setActiveView('home');
      setTimeout(() => {
        const el = document.getElementById('packages');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else if (currentAd.actionUrl.startsWith('http')) {
      openSafeExternalLink(currentAd.actionUrl);
    }
  };

  const getThemeClasses = () => {
    switch (currentAd.type) {
      case 'urgent':
        return 'bg-red-700 bg-gradient-to-r from-red-700 via-rose-700 to-red-800 text-white border-red-900';
      case 'warning':
        return 'bg-amber-700 bg-gradient-to-r from-amber-600 via-amber-700 to-orange-700 text-white border-amber-800';
      case 'success':
        return 'bg-emerald-700 bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 text-white border-emerald-900';
      case 'info':
      default:
        return 'bg-[#092B63] bg-gradient-to-r from-[#092B63] via-[#164B9B] to-[#0D387A] text-white border-blue-900';
    }
  };

  const adIconSrc = currentAd.imageUrl ? formatGoogleDriveUrl(currentAd.imageUrl) : '';

  return (
    <div className={`w-full py-2 sm:py-2.5 px-3 sm:px-4 text-xs font-medium border-b shadow-xs relative transition-all ${getThemeClasses()}`}>
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-3">
        
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          {adIconSrc ? (
            <img
              src={adIconSrc}
              alt="Icon"
              className="w-5 h-5 rounded object-cover shrink-0"
            />
          ) : (
            <Bell className="w-4 h-4 text-amber-300 shrink-0 animate-bounce" />
          )}

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0 flex-1">
            <span className="font-extrabold uppercase tracking-wide text-amber-200 shrink-0">
              {currentAd.title}:
            </span>
            <span className="text-white/95 line-clamp-2 sm:line-clamp-1">
              {currentAd.message}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {currentAd.actionText && (
            <button
              type="button"
              onClick={handleAction}
              className="px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-white text-[#092B63] hover:bg-blue-50 font-bold text-[11px] flex items-center gap-1 transition-colors whitespace-nowrap shadow-2xs cursor-pointer"
            >
              <span>{currentAd.actionText}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setDismissedIds(prev => [...prev, currentAd.id])}
            className="p-1.5 text-white bg-white/15 hover:bg-white/25 rounded-md transition-colors cursor-pointer"
            title="Dismiss notice"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
};
