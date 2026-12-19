import React, { memo, useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { StudentReview } from '../types';
import {
  computeDeterministicLiveOnlineCount,
  stepOrganicLiveOnlineCount,
} from '../utils/deviceId';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  MapPin,
  MessageSquareQuote,
  Sparkles,
  Star,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';

const BG_GRADIENTS = [
  'from-blue-600 to-indigo-700',
  'from-emerald-600 to-teal-700',
  'from-amber-600 to-orange-700',
  'from-purple-600 to-pink-700',
  'from-rose-600 to-red-700',
];

const LiveOnlineCounter: React.FC<{ initialCount: number }> = memo(({ initialCount }) => {
  const [count, setCount] = useState<number>(() =>
    initialCount > 0 ? initialCount : computeDeterministicLiveOnlineCount()
  );

  useEffect(() => {
    let timerId: number | null = null;
    let cancelled = false;

    const scheduleNextTick = () => {
      const delayMs = 2600 + Math.floor(Math.random() * 5200);
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        if (typeof document === 'undefined' || document.visibilityState === 'visible') {
          setCount((prev) => stepOrganicLiveOnlineCount(prev));
        }
        scheduleNextTick();
      }, delayMs);
    };

    scheduleNextTick();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, []);

  return (
    <div className="text-4xl sm:text-5xl font-black tracking-tight text-emerald-300 tabular-nums flex items-baseline gap-1">
      <span>{count}</span>
      <span className="text-lg font-bold text-emerald-300">+</span>
    </div>
  );
});

export const LiveStatsAndReviewsSection: React.FC = () => {
  const { liveMembersCount, reviews } = useApp();

  const visibleReviews = useMemo(
    () =>
      reviews.filter(
        (r) => r.isVisible && r.approvalStatus !== 'pending' && r.approvalStatus !== 'rejected'
      ),
    [reviews]
  );

  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [cardsPerView, setCardsPerView] = useState(3);
  const [isPaused, setIsPaused] = useState(false);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [selectedReview, setSelectedReview] = useState<StudentReview | null>(null);

  // Responsive visible cards count for the 1-by-1 slider (1 mobile, 2 tablet, 3 desktop)
  useEffect(() => {
    const updateCardsPerView = () => {
      if (typeof window === 'undefined') return;
      const width = window.innerWidth;
      if (width < 768) {
        setCardsPerView(1);
      } else if (width < 1024) {
        setCardsPerView(2);
      } else {
        setCardsPerView(3);
      }
    };
    updateCardsPerView();
    window.addEventListener('resize', updateCardsPerView);
    return () => window.removeEventListener('resize', updateCardsPerView);
  }, []);

  // Keep slide index within bounds when visibleReviews changes
  useEffect(() => {
    if (visibleReviews.length === 0) {
      setActiveSlideIndex(0);
      return;
    }
    setActiveSlideIndex((prev) => prev % visibleReviews.length);
  }, [visibleReviews.length]);

  // Auto-advance 1 review card every 4 seconds (4000ms)
  useEffect(() => {
    if (
      visibleReviews.length <= 1 ||
      isPaused ||
      showAllReviews ||
      selectedReview !== null
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % visibleReviews.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [visibleReviews.length, isPaused, showAllReviews, selectedReview]);

  // Close popup modal on Escape
  useEffect(() => {
    if (!selectedReview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedReview(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedReview]);

  const handleNextSlide = () => {
    if (visibleReviews.length <= 1) return;
    setActiveSlideIndex((prev) => (prev + 1) % visibleReviews.length);
  };

  const handlePrevSlide = () => {
    if (visibleReviews.length <= 1) return;
    setActiveSlideIndex((prev) => (prev - 1 + visibleReviews.length) % visibleReviews.length);
  };

  const windowedSliderReviews = useMemo(() => {
    if (visibleReviews.length === 0) return [];
    const count = Math.min(cardsPerView, visibleReviews.length);
    const items: { review: StudentReview; originalIndex: number }[] = [];
    for (let offset = 0; offset < count; offset++) {
      const idx = (activeSlideIndex + offset) % visibleReviews.length;
      items.push({ review: visibleReviews[idx], originalIndex: idx });
    }
    return items;
  }, [visibleReviews, activeSlideIndex, cardsPerView]);

  const renderReviewCardContent = (
    rev: StudentReview,
    colorIdx: number,
    clampText: boolean,
    surface: 'glass' | 'light' = 'glass'
  ) => {
    const gradient = BG_GRADIENTS[colorIdx % BG_GRADIENTS.length];
    const isGlass = surface === 'glass';

    return (
      <>
        <div className="space-y-3">
          {/* Stars and verified indicator */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 text-amber-300">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    i < rev.rating
                      ? isGlass
                        ? 'fill-amber-300 text-amber-300'
                        : 'fill-amber-400 text-amber-400'
                      : isGlass
                      ? 'text-white/25'
                      : 'text-slate-200'
                  }`}
                />
              ))}
            </div>

            {rev.isVerified && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                  isGlass ? 'text-emerald-300' : 'text-emerald-700'
                }`}
              >
                <CheckCircle2
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isGlass ? 'text-emerald-300' : 'text-emerald-600'
                  }`}
                />
                <span>තහවුරු කළ සිසුවෙක්</span>
              </span>
            )}
          </div>

          {/* Review text */}
          <p
            className={`text-xs sm:text-sm leading-relaxed italic ${
              isGlass ? 'text-white font-medium drop-shadow-xs' : 'text-slate-700'
            } ${clampText ? 'line-clamp-4' : ''}`}
          >
            &ldquo;{rev.description}&rdquo;
          </p>
        </div>

        <div className="space-y-3 pt-2">
          <div
            className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold transition-colors ${
              isGlass
                ? 'text-amber-300 group-hover:text-amber-200'
                : 'text-[#092B63] group-hover:text-[#164B9B]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>කමෙන්ට් එක සම්පූර්ණයෙන් කියවන්න</span>
          </div>

          {/* Student details footer */}
          <div
            className={`pt-3 border-t flex items-center gap-3 ${
              isGlass ? 'border-white/20' : 'border-slate-100'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-full bg-[#092B63] bg-gradient-to-br ${gradient} text-white font-black text-sm flex items-center justify-center shadow-xs ring-2 ${
                isGlass ? 'ring-white/30' : 'ring-transparent'
              } shrink-0`}
            >
              {rev.studentName.charAt(0)}
            </div>

            <div className="min-w-0 flex-1 text-left">
              <div
                className={`font-extrabold text-xs truncate ${
                  isGlass ? 'text-white' : 'text-slate-900'
                }`}
              >
                {rev.studentName}
              </div>
              <div
                className={`flex items-center gap-1.5 text-[11px] truncate ${
                  isGlass ? 'text-blue-100' : 'text-slate-600'
                }`}
              >
                {rev.district && (
                  <span className="inline-flex items-center gap-0.5 shrink-0">
                    <MapPin
                      className={`w-2.5 h-2.5 ${
                        isGlass ? 'text-blue-200' : 'text-slate-500'
                      }`}
                    />
                    <span>{rev.district}</span>
                  </span>
                )}
                {rev.district && rev.koreanStatus && <span>•</span>}
                {rev.koreanStatus && (
                  <span
                    className={`font-semibold truncate ${
                      isGlass ? 'text-amber-200' : 'text-blue-700'
                    }`}
                  >
                    {rev.koreanStatus}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </>
    );
  };

  return (
    <section className="py-16 sm:py-20 bg-gradient-to-b from-slate-50 via-white to-blue-50/40 border-b border-slate-200/80 relative overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14 sm:space-y-16">
        {/* ================= SECTION 1: LIVE COUNTER & COMMUNITY STATS ================= */}
        <div>
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.05 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="text-center max-w-3xl mx-auto space-y-3 mb-10"
          >
            <div className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-bold shadow-2xs max-w-full">
              <span className="inline-flex rounded-full h-2 w-2 bg-emerald-600 shrink-0" />
              <span>සජීවීව සම්බන්ධ වී සිටින සිසුන් (Live Active Counter)</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-black text-[#092B63] tracking-tight">
              ශ්‍රී ලංකාවේ විශාලතම <span className="text-[#C51D3A]">EPS-TOPIK සිසු ප්‍රජාව</span>
            </h2>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              සෑම විනාඩියකදීම මෙරට පුරා දහස් ගණනක් සිසුන් අපගේ පරිගණක විභාග පද්ධතිය සහ ශබ්දකෝෂය මගින් කොරියානු සිහිනය ජය ගැනීමට සූදානම් වේ.
            </p>
          </motion.div>

          {/* Key Metric Highlights Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* 1. Live Active Counter */}
            <motion.div
              initial={{ opacity: 0, x: -28 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="bg-emerald-950 bg-gradient-to-br from-emerald-900 via-[#073627] to-slate-900 rounded-3xl p-6 text-white shadow-lg border border-emerald-500/30 relative overflow-hidden group lg:hover:-translate-y-1 transition-transform"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-2 text-emerald-200 text-[11px] font-black uppercase tracking-wider">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  Live Online
                </span>
                <Clock className="w-5 h-5 text-emerald-300" />
              </div>

              <div className="space-y-1">
                <LiveOnlineCounter initialCount={liveMembersCount} />
                <div className="text-sm font-bold text-white">දැනට සක්‍රීය සිසුන්</div>
              </div>
            </motion.div>

            {/* 2. Registered Members (15,000+) */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.28, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
              className="bg-[#092B63] bg-gradient-to-br from-[#092B63] via-[#0D387A] to-slate-900 rounded-3xl p-6 text-white shadow-lg border border-blue-500/30 relative overflow-hidden group lg:hover:-translate-y-1 transition-transform"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-1.5 text-blue-100 text-[11px] font-black uppercase tracking-wider">
                  <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                  Total Registered
                </span>
                <Users className="w-5 h-5 text-blue-200" />
              </div>

              <div className="space-y-1">
                <div className="text-4xl sm:text-5xl font-black tracking-tight text-white tabular-nums flex items-baseline gap-1">
                  <span>15,000</span>
                  <span className="text-amber-300 font-extrabold">+</span>
                </div>
                <div className="text-sm font-bold text-white">ලියාපදිංචි සාමාජිකයින්</div>
                <div className="text-[11px] text-blue-100 pt-1">
                  ශ්‍රී ලංකාවේ සියලුම දිස්ත්‍රික්ක 25න්ම
                </div>
              </div>
            </motion.div>

            {/* 3. Success Rate & Ratings */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.28, delay: 0.07, ease: [0.22, 1, 0.36, 1] }}
              className="bg-amber-800 bg-gradient-to-br from-amber-600 via-amber-700 to-amber-900 rounded-3xl p-6 text-white shadow-lg border border-amber-400/30 relative overflow-hidden group lg:hover:-translate-y-1 transition-transform"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-1.5 text-amber-50 text-[11px] font-black uppercase tracking-wider">
                  <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                  4.9 / 5.0 Rating
                </span>
                <Award className="w-5 h-5 text-amber-100" />
              </div>

              <div className="space-y-1">
                <div className="text-4xl sm:text-5xl font-black tracking-tight text-white tabular-nums flex items-baseline gap-1">
                  <span>99.4</span>
                  <span className="text-amber-100 font-extrabold">%</span>
                </div>
                <div className="text-sm font-bold text-white">සිසු තෘප්තිමත්භාවය</div>
                <div className="text-[11px] text-amber-50 pt-1">
                  3,450+ ශිෂ්‍ය ඇගයීම් සහ අදහස් මත
                </div>
              </div>
            </motion.div>

            {/* 4. Exams & Resources */}
            <motion.div
              initial={{ opacity: 0, x: 28 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.28, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="bg-slate-900 bg-gradient-to-br from-slate-900 via-indigo-950 to-[#092B63] rounded-3xl p-6 text-white shadow-lg border border-indigo-500/30 relative overflow-hidden group lg:hover:-translate-y-1 transition-transform"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-1.5 text-indigo-100 text-[11px] font-black uppercase tracking-wider">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                  Exam Practice
                </span>
                <Sparkles className="w-5 h-5 text-indigo-200" />
              </div>

              <div className="space-y-1">
                <div className="text-4xl sm:text-5xl font-black tracking-tight text-indigo-100 tabular-nums flex items-baseline gap-1">
                  <span>100</span>
                  <span className="text-indigo-200 font-extrabold">+</span>
                </div>
                <div className="text-sm font-bold text-white">UBT පරිගණක විභාග</div>
                <div className="text-[11px] text-indigo-100 pt-1">
                  ප්‍රශ්න 2,000+ බැංකුව සහ නොමිලේ ශබ්ද
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* ================= SECTION 2: FROSTED GLASS STUDENT REVIEWS STAGE ================= */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-3xl bg-gradient-to-br from-[#061636] via-[#0B285C] to-[#0F172A] p-5 sm:p-8 lg:p-10 text-white shadow-xl border border-white/15 relative overflow-hidden space-y-7"
          style={{
            backgroundImage:
              'radial-gradient(420px circle at 10% 0%, rgba(96, 165, 250, 0.16), transparent 65%), radial-gradient(420px circle at 92% 100%, rgba(251, 191, 36, 0.12), transparent 65%), linear-gradient(135deg, #061636 0%, #0B285C 52%, #0F172A 100%)',
          }}
        >
          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 border-b border-white/15 pb-5">
            <motion.div
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="inline-flex items-center gap-1.5 text-amber-300 text-xs font-bold mb-1.5">
                <Star className="w-4 h-4 fill-amber-300 text-amber-300" />
                <span>විශ්වාසනීය ශිෂ්‍ය ඇගයීම් • Genuine Student Feedback</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                අපගේ සිසුන් පවසන්නේ කුමක්ද?
              </h3>
              <p className="text-xs sm:text-sm text-blue-100 mt-1">
                කොරියානු රැකියා විභාගය ජයගත් සහ පුහුණුවන සිසුන් EPS Sri Lanka අත්දැකීම බෙදාහදා ගන්නා ආකාරය.
              </p>
            </motion.div>

            {visibleReviews.length > 0 && (
              <motion.div
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end"
              >
                {!showAllReviews && visibleReviews.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-blue-100 tabular-nums mr-1">
                      {activeSlideIndex + 1} / {visibleReviews.length}
                    </span>
                    <button
                      type="button"
                      onClick={handlePrevSlide}
                      aria-label="Previous student feedback"
                      className="w-9 h-9 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextSlide}
                      aria-label="Next student feedback"
                      className="w-9 h-9 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowAllReviews((prev) => !prev)}
                  className="px-4 py-2.5 rounded-xl text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {showAllReviews
                    ? 'ස්ලයිඩරයට ආපසු යන්න (Back to Slider)'
                    : `See More • සියල්ල බලන්න (${visibleReviews.length})`}
                </button>
              </motion.div>
            )}
          </div>

          {visibleReviews.length === 0 ? (
            <div className="relative z-10 rounded-2xl border border-dashed border-white/25 bg-white/10 p-8 text-center text-sm text-blue-100">
              ශිෂ්‍ය අදහස් ඉක්මනින් යාවත්කාලීන වනු ඇත.
            </div>
          ) : showAllReviews ? (
            /* Expanded All Glass Comments Grid View */
            <div className="relative z-10 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleReviews.map((rev, index) => (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => setSelectedReview(rev)}
                    className="text-left glass-comment-card bg-white/12 hover:bg-white/18 rounded-2xl border border-white/25 hover:border-white/45 shadow-lg p-5 sm:p-6 space-y-4 flex flex-col justify-between group cursor-pointer"
                  >
                    {renderReviewCardContent(rev, index, true, 'glass')}
                  </button>
                ))}
              </div>

              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setShowAllReviews(false)}
                  className="px-5 py-2.5 rounded-xl border border-white/25 bg-white/12 hover:bg-white/20 text-white text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  See Less • ස්ලයිඩර් දසුනට ආපසු යන්න
                </button>
              </div>
            </div>
          ) : (
            /* Lightweight GPU-Composited Frosted Glass Pane Auto-Swap Slider */
            <div
              className="relative z-10 space-y-6"
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
              onFocusCapture={() => setIsPaused(true)}
              onBlurCapture={() => setIsPaused(false)}
            >
              <div className="overflow-hidden py-1.5">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeSlideIndex}
                    initial={{ opacity: 0, x: 26 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -26 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                  >
                    {windowedSliderReviews.map(({ review: rev, originalIndex }) => (
                      <button
                        key={rev.id}
                        type="button"
                        onClick={() => setSelectedReview(rev)}
                        className="text-left glass-comment-card bg-white/12 hover:bg-white/18 rounded-2xl border border-white/25 hover:border-white/45 shadow-md p-5 sm:p-6 space-y-4 flex flex-col justify-between group cursor-pointer h-full"
                      >
                        {renderReviewCardContent(rev, originalIndex, true, 'glass')}
                      </button>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Bottom See More & Quick Indicator Row */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-2 text-xs text-blue-100">
                  <MessageSquareQuote className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    සෑම තත්පර 4කට වරක් ස්වයංක්‍රීයව මාරු වේ • කමෙන්ට් එකක් මත ටච් කර සම්පූර්ණ විස්තර කියවන්න.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAllReviews(true)}
                  className="px-5 py-2.5 rounded-xl border border-white/30 bg-white/12 hover:bg-amber-400 text-white hover:text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  See More ({visibleReviews.length} Comments)
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* ================= POPUP WINDOW MODAL: READ FULL STUDENT COMMENT ================= */}
      {selectedReview && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setSelectedReview(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-review-modal-title"
            className="bg-white rounded-3xl max-w-xl w-full p-5 sm:p-7 shadow-2xl border border-slate-200 space-y-5 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#092B63] to-indigo-700 text-white font-black text-base flex items-center justify-center shrink-0">
                  {selectedReview.studentName.charAt(0)}
                </div>
                <div className="min-w-0">
                  <h4
                    id="student-review-modal-title"
                    className="font-black text-base sm:text-lg text-slate-900 truncate"
                  >
                    {selectedReview.studentName}
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 mt-0.5">
                    {selectedReview.district && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        <span>{selectedReview.district}</span>
                      </span>
                    )}
                    {selectedReview.koreanStatus && (
                      <span className="text-[#092B63] font-bold">
                        • {selectedReview.koreanStatus}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                aria-label="Close comment modal"
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Rating + Verified + Date */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 text-amber-400">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-5 h-5 ${
                      i < selectedReview.rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-200'
                    }`}
                  />
                ))}
                <span className="text-xs font-extrabold text-slate-700 ml-1.5">
                  {selectedReview.rating} / 5
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs">
                {selectedReview.isVerified && (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>තහවුරු කළ සිසුවෙක්</span>
                  </span>
                )}
                {selectedReview.date && (
                  <span className="text-slate-500 tabular-nums">{selectedReview.date}</span>
                )}
              </div>
            </div>

            {/* Full Untruncated Review Quote */}
            <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-4 sm:p-5">
              <p className="text-sm sm:text-base text-slate-800 leading-relaxed whitespace-pre-line">
                "{selectedReview.description}"
              </p>
            </div>

            {/* Footer Close Button */}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                className="px-6 py-2.5 rounded-xl bg-[#092B63] hover:bg-[#164B9B] text-white text-xs font-bold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                වසන්න (Close)
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
