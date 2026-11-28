import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { formatGoogleDriveUrl } from '../utils/imageUtils';

export const HomeBannerSlider: React.FC = () => {
  const { bannerAds, setActiveView } = useApp();

  const activeBanners = bannerAds.filter(b => b.isActive).sort((a, b) => a.order - b.order);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (activeBanners.length <= 1 || isPaused) return;

    const timer = setInterval(() => {
      setCurrentIndex(prev => (prev + 1) % activeBanners.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [activeBanners.length, isPaused]);

  if (activeBanners.length === 0) return null;

  const currentBanner = activeBanners[currentIndex] || activeBanners[0];

  const handleBannerClick = (banner: typeof currentBanner) => {
    if (!banner.targetUrl) return;

    if (banner.targetUrl.startsWith('#packages')) {
      const el = document.getElementById('packages');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } else if (banner.targetUrl.startsWith('#free_resources') || banner.targetUrl === 'books') {
      setActiveView('books');
    } else if (banner.targetUrl === 'ubt_exam') {
      setActiveView('ubt_exam');
    } else if (banner.targetUrl.startsWith('http')) {
      window.open(banner.targetUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="w-full bg-slate-900 border-b border-slate-800 text-white relative">
      <div
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="relative rounded-2xl overflow-hidden shadow-2xl bg-slate-950 aspect-[21/9] sm:aspect-[24/8] md:aspect-[3/1] min-h-[200px] sm:min-h-[260px] md:min-h-[320px] max-h-[420px] group">
          {/* Banner Image with Google Drive URL handler */}
          <div
            onClick={() => handleBannerClick(currentBanner)}
            className="w-full h-full relative cursor-pointer overflow-hidden"
          >
            <img
              src={formatGoogleDriveUrl(currentBanner.imageUrl)}
              alt={currentBanner.title}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            {/* Gradient Overlay for Readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent flex flex-col justify-end p-5 sm:p-8 md:p-10">
              {currentBanner.badgeText && (
                <div className="inline-flex items-center gap-1.5 bg-amber-500 text-slate-950 px-3 py-1 rounded-full text-xs font-black w-fit mb-2 shadow-md uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{currentBanner.badgeText}</span>
                </div>
              )}
              <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight leading-tight max-w-3xl drop-shadow-md">
                {currentBanner.title}
              </h2>
              {currentBanner.subtitle && (
                <p className="text-xs sm:text-sm md:text-base text-slate-200 font-medium max-w-2xl mt-1.5 line-clamp-2 drop-shadow-sm">
                  {currentBanner.subtitle}
                </p>
              )}
            </div>
          </div>

          {/* Navigation Arrows */}
          {activeBanners.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentIndex(prev => (prev - 1 + activeBanners.length) % activeBanners.length);
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-black/50 hover:bg-black/80 text-white backdrop-blur-md flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 z-10"
                aria-label="Previous Slide"
              >
                <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentIndex(prev => (prev + 1) % activeBanners.length);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-black/50 hover:bg-black/80 text-white backdrop-blur-md flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 z-10"
                aria-label="Next Slide"
              >
                <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              {/* Indicator Dots */}
              <div className="absolute bottom-3 right-5 flex items-center gap-2 z-10">
                {activeBanners.map((b, idx) => (
                  <button
                    key={b.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentIndex(idx);
                    }}
                    className={`h-2 rounded-full transition-all ${
                      idx === currentIndex ? 'w-7 bg-amber-400' : 'w-2 bg-white/50 hover:bg-white/80'
                    }`}
                    aria-label={`Slide ${idx + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
