import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { formatGoogleDriveUrl } from '../utils/imageUtils';
import { PopupAd } from '../types';

export const PopupAdModal: React.FC = () => {
  const { popupAds, activeView, setActiveView, setActiveModal, setSelectedCheckoutPackage } = useApp();

  const [visiblePopup, setVisiblePopup] = useState<PopupAd | null>(null);
  const [dismissedPopups, setDismissedPopups] = useState<string[]>(() => {
    try {
      const saved = sessionStorage.getItem('eps_dismissed_popups');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  useEffect(() => {
    // Never show popups in Admin Panel view
    if (activeView === 'admin') {
      setVisiblePopup(null);
      return;
    }

    // Find first eligible active popup ad that hasn't been dismissed in this session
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

    if (!eligiblePopup) {
      setVisiblePopup(null);
      return;
    }

    const delayMs = Math.max(1, eligiblePopup.delaySeconds || 3) * 1000;
    const timer = setTimeout(() => {
      setVisiblePopup(eligiblePopup);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [popupAds, activeView, dismissedPopups]);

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

  const handleCtaClick = () => {
    if (!visiblePopup) return;
    const url = visiblePopup.ctaUrl;

    handleClose(true);

    if (!url) return;

    if (url.startsWith('#packages')) {
      if (activeView !== 'home') setActiveView('home');
      setTimeout(() => {
        const el = document.getElementById('packages');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else if (url === 'ubt_exam') {
      setActiveView('ubt_exam');
    } else if (url === 'checkout_premium') {
      setSelectedCheckoutPackage('premium');
      setActiveModal('checkout');
    } else if (url.startsWith('http')) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  if (!visiblePopup) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 relative animate-in zoom-in-95 duration-200">
        
        {/* Floating Close Button */}
        <button
          onClick={() => handleClose(true)}
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition-colors shadow-md"
          aria-label="Close Ad"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Ad Image with Google Drive support */}
        {visiblePopup.imageUrl && (
          <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
            <img
              src={formatGoogleDriveUrl(visiblePopup.imageUrl)}
              alt={visiblePopup.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-4">
              <span className="inline-flex items-center gap-1 bg-amber-500 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                <span>විශේෂ නිවේදනය</span>
              </span>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <h3 className="font-black text-xl text-slate-900 leading-snug tracking-tight">
              {visiblePopup.title}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
              {visiblePopup.description}
            </p>
          </div>

          <div className="pt-2 space-y-2">
            <button
              onClick={handleCtaClick}
              className="w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm bg-[#092B63] hover:bg-[#164B9B] text-white flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all"
            >
              <span>{visiblePopup.ctaText || 'දැන්ම සම්බන්ධ වන්න'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => handleClose(true)}
              className="w-full py-1.5 text-[11px] text-slate-400 hover:text-slate-600 text-center font-medium transition-colors"
            >
              මඳ වේලාවකින් නැවත සිහිපත් කරන්න (Dismiss)
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
