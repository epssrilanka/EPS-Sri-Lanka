import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { formatGoogleDriveUrl } from '../utils/imageUtils';
import { PopupAd } from '../types';

export const PopupAdModal: React.FC = () => {
  const {
    popupAds,
    activeView,
    openNoticeInPage,
    navigateBannerOrNoticeTarget,
  } = useApp();

  const [visiblePopup, setVisiblePopup] = useState<PopupAd | null>(null);
  const [dismissedPopups, setDismissedPopups] = useState<string[]>(() => {
    try {
      const saved = sessionStorage.getItem('eps_dismissed_popups');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const eligiblePopup = popupAds.find((p) => {
    if (!p.isActive) return false;
    if (dismissedPopups.includes(p.id)) return false;

    if (p.targetPlacement === 'home') {
      return activeView === 'home';
    }
    if (p.targetPlacement === 'dashboard') {
      return activeView === 'dashboard';
    }
    if (p.targetPlacement === 'all') {
      return true;
    }

    return false;
  });
  const eligiblePopupId = eligiblePopup?.id || '';
  const eligiblePopupDelay = eligiblePopup?.delaySeconds || 3;

  useEffect(() => {
    // Never show popups in Admin Panel, Notices page, or dedicated Legal Policy views
    if (
      activeView === 'admin' ||
      activeView === 'notices' ||
      activeView === 'terms' ||
      activeView === 'privacy' ||
      activeView === 'refund'
    ) {
      setVisiblePopup(null);
      return;
    }

    if (!eligiblePopupId || !eligiblePopup) {
      setVisiblePopup(null);
      return;
    }

    const delayMs = Math.max(10, eligiblePopupDelay) * 1000;
    const timer = setTimeout(() => {
      setVisiblePopup(eligiblePopup);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [eligiblePopupId, eligiblePopupDelay, activeView]);

  const handleClose = (dontShowAgain: boolean = false) => {
    if (!visiblePopup) return;

    if (dontShowAgain) {
      const nextDismissed = [...dismissedPopups, visiblePopup.id];
      setDismissedPopups(nextDismissed);
      try {
        sessionStorage.setItem('eps_dismissed_popups', JSON.stringify(nextDismissed));
      } catch (e) {}
    }

    setVisiblePopup(null);
  };

  const handleOpenInPage = () => {
    if (!visiblePopup) return;
    const popupId = visiblePopup.id;
    handleClose(true);
    openNoticeInPage({ kind: 'popup', id: popupId });
  };

  const handleCtaClick = () => {
    if (!visiblePopup) return;
    const url = visiblePopup.ctaUrl;
    const popupId = visiblePopup.id;

    handleClose(true);

    if (!url) {
      openNoticeInPage({ kind: 'popup', id: popupId });
      return;
    }

    navigateBannerOrNoticeTarget(url);
  };

  if (!visiblePopup) return null;

  const popupImgSrc = visiblePopup.imageUrl ? formatGoogleDriveUrl(visiblePopup.imageUrl) : '';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 relative animate-in zoom-in-95 duration-200 max-h-[92dvh] overflow-y-auto">
        
        {/* Floating Close Button */}
        <button
          type="button"
          onClick={() => handleClose(true)}
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white flex items-center justify-center transition-colors shadow-md cursor-pointer"
          aria-label="Close Ad"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Ad Image with Google Drive support */}
        {popupImgSrc && (
          <div
            onClick={handleOpenInPage}
            className="relative w-full max-h-[38vh] bg-slate-950 flex items-center justify-center overflow-hidden cursor-pointer"
          >
            <img
              src={popupImgSrc}
              alt={visiblePopup.title}
              className="w-full h-auto max-h-[38vh] object-contain"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-2.5 left-3 sm:bottom-3 sm:left-4">
              <span className="inline-flex items-center gap-1 bg-amber-500 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                <span>විශේෂ නිවේදනය</span>
              </span>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="p-4 sm:p-6 space-y-4">
          <div onClick={handleOpenInPage} className="space-y-1.5 cursor-pointer">
            <h3 className="font-black text-lg sm:text-xl text-slate-900 leading-snug tracking-tight hover:text-[#092B63] transition-colors">
              {visiblePopup.title}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
              {visiblePopup.description}
            </p>
          </div>

          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={handleCtaClick}
              className="w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm bg-[#092B63] hover:bg-[#164B9B] text-white flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
            >
              <span>{visiblePopup.ctaText || 'දැන්ම සම්බන්ධ වන්න'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleOpenInPage}
              className="w-full py-2.5 rounded-xl text-xs bg-blue-50 text-[#092B63] hover:bg-blue-100 text-center font-bold transition-colors cursor-pointer"
            >
              සම්පූර්ණ නිවේදනය පිටුවෙන් බලන්න →
            </button>

            <button
              type="button"
              onClick={() => handleClose(true)}
              className="w-full py-2 rounded-xl text-[11px] bg-slate-100 text-slate-700 hover:bg-slate-200 text-center font-semibold transition-colors cursor-pointer"
            >
              මඳ වේලාවකින් නැවත සිහිපත් කරන්න (Dismiss)
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
