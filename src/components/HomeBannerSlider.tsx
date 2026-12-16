import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { formatGoogleDriveUrl } from '../utils/imageUtils';

export const HomeBannerSlider: React.FC = () => {
  const { bannerAds, openNoticeInPage } = useApp();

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
    openNoticeInPage({ kind: 'banner', id: banner.id });
  };

  const bannerSrc = formatGoogleDriveUrl(currentBanner.imageUrl);

  return (
    <div className="w-full bg-slate-900 border-b border-slate-800 text-white relative">
      <div
        className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="relative rounded-2xl overflow-hidden shadow-2xl bg-slate-950 aspect-[16/9] sm:aspect-[21/9] lg:aspect-[3/1] min-h-[170px] sm:min-h-[240px] md:min-h-[300px] max-h-[420px] group">
          {/* Banner Image with Google Drive URL handler */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleBannerClick(currentBanner)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleBannerClick(currentBanner);
              }
            }}
            className="w-full h-full relative cursor-pointer overflow-hidden flex items-center justify-center"
          >
            {bannerSrc && (
              <>
                {/* Soft blurred fill layer for mobile aspect-ratio framing without edge bars */}
                <img
                  src={bannerSrc}
                  alt=""
                  aria-hidden="true"
                  className="sm:hidden absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-45"
                />
                <img
                  src={bannerSrc}
                  alt={currentBanner.title}
                  className="relative w-full h-full object-contain sm:object-cover transition-transform duration-700 sm:group-hover:scale-105"
                />
              </>
            )}
            {/* Gradient Overlay for Readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent flex flex-col justify-end p-3.5 sm:p-8 md:p-10">
              {currentBanner.badgeText && (
                <div className="inline-flex items-center gap-1 sm:gap-1.5 bg-amber-500 text-slate-950 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-black w-fit mb-1.5 sm:mb-2 shadow-md uppercase tracking-wider max-w-full truncate">
                  <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span className="truncate">{currentBanner.badgeText}</span>
                </div>
              )}
              <h2 className="text-base sm:text-2xl md:text-3xl font-black text-white tracking-tight leading-tight max-w-3xl drop-shadow-md line-clamp-2">
                {currentBanner.title}
              </h2>
              {currentBanner.subtitle && (
                <p className="text-[11px] sm:text-sm md:text-base text-slate-200 font-medium max-w-2xl mt-1 sm:mt-1.5 line-clamp-1 sm:line-clamp-2 drop-shadow-sm">
                  {currentBanner.subtitle}
                </p>
              )}
              <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold text-amber-300 group-hover:translate-x-0.5 transition-transform w-fit">
                <span>විස්තර පිටුවෙන් බලන්න</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>

          {/* Navigation Arrows */}
          {activeBanners.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentIndex(prev => (prev - 1 + activeBanners.length) % activeBanners.length);
                }}
                className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md flex items-center justify-center transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 z-10 cursor-pointer"
                aria-label="Previous Slide"
              >
                <ChevronLeft className="w-4 h-4 sm:w-6 sm:h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentIndex(prev => (prev + 1) % activeBanners.length);
                }}
                className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md flex items-center justify-center transition-all opacity-80 sm:opacity-0 sm:group-hover:opacity-100 z-10 cursor-pointer"
                aria-label="Next Slide"
              >
                <ChevronRight className="w-4 h-4 sm:w-6 sm:h-6" />
              </button>

              {/* Indicator Dots */}
              <div className="absolute bottom-2 right-3 sm:bottom-3 sm:right-5 flex items-center gap-1.5 sm:gap-2 z-10">
                {activeBanners.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentIndex(idx);
                    }}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === currentIndex ? 'w-6 sm:w-7 bg-amber-400' : 'w-2 bg-white/60 hover:bg-white/90'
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
