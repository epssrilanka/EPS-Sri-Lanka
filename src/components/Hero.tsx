import React, { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { getSeasonalSchedule } from '../utils/seasonalTheme';
import { SeasonalGreetingBanner, SeasonalSkyBackdrop } from './SeasonalDecorations';
import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  GraduationCap,
  Languages,
  Search,
  Sparkles,
} from 'lucide-react';

export const Hero: React.FC = () => {
  const { setActiveModal, setSelectedCheckoutPackage, setActiveView, setActiveExamId } = useApp();
  const { heroLoginSeason } = useMemo(() => getSeasonalSchedule(), []);

  const handleStartFreeExam = () => {
    setActiveExamId('exam_ch01_self_intro_01');
    setActiveView('ubt_exam');
  };

  const isSeasonal = heroLoginSeason !== 'normal';

  return (
    <section
      className={`relative overflow-hidden pt-8 pb-16 lg:pt-14 lg:pb-24 border-b ${
        isSeasonal ? 'bg-[#04122B] text-white border-blue-950' : 'bg-white text-slate-900 border-slate-100'
      }`}
    >
      {/* Auto-Scheduled Seasonal Theme: 4K Animated Winter Sky + Flying Santa Photo (through Dec 31) -> New Year 2027 (Jan 1-5) -> Normal */}
      <SeasonalSkyBackdrop phase={heroLoginSeason} variant="hero" />

      {/* Subtle background glow */}
      {!isSeasonal && (
        <>
          <div className="absolute top-0 right-0 w-[550px] max-w-[90vw] h-[550px] bg-gradient-to-br from-blue-50/70 via-indigo-50/40 to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />
          <div className="absolute -bottom-10 left-10 w-[400px] max-w-[85vw] h-[400px] bg-gradient-to-tr from-amber-50/60 to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />
        </>
      )}

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <SeasonalGreetingBanner phase={heroLoginSeason} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Left Column: Headlines & CTAs (7 cols) */}
          <div className="lg:col-span-7 space-y-6 min-w-0">
            <div
              className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-bold shadow-2xs max-w-full border ${
                isSeasonal
                  ? 'bg-white/15 border-amber-300/40 text-amber-200 backdrop-blur-xs'
                  : 'bg-amber-50 border-amber-200/80 text-amber-900'
              }`}
            >
              <Sparkles className={`w-3.5 h-3.5 shrink-0 ${isSeasonal ? 'text-amber-300' : 'text-amber-600'}`} />
              <span>ශ්‍රී ලංකාවේ ප්‍රමුඛතම EPS-TOPIK ඉගෙනුම් හා UBT විභාග වේදිකාව</span>
            </div>

            <h1
              className={`text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.14] break-words ${
                isSeasonal ? 'text-white drop-shadow-sm' : 'text-[#092B63]'
              }`}
            >
              කොරියානු සිහිනයට <br />
              <span className={isSeasonal ? 'text-amber-300' : 'text-[#C51D3A]'}>පියවරක් ඉදිරියට.</span>
            </h1>

            <p
              className={`text-base sm:text-lg max-w-2xl font-normal leading-relaxed ${
                isSeasonal ? 'text-blue-100' : 'text-slate-600'
              }`}
            >
              EPS-TOPIK විභාගය ඉහළින්ම සමත් වීමට අවශ්‍ය නිල සම්මත පොත් 2ක PDF (ඔන්ලයින් නොමිලේ කියවීම), සම්පූර්ණ ශබ්ද පැකේජය, දිනපතා කොරියානු-සිංහල ඩික්ෂනරිය, ප්‍රශ්න 2,000+ බැංකුව සහ සැබෑ විභාග පරිගණක රටාවට සමීප UBT Online Exams 100+ එකම තැනකින් ලබාගන්න.
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedCheckoutPackage('premium');
                  setActiveModal('checkout');
                }}
                className={`w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-black shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 group cursor-pointer ${
                  isSeasonal
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                    : 'bg-[#092B63] hover:bg-[#164B9B] text-white'
                }`}
              >
                <span>පැකේජ ලබාගන්න</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                type="button"
                onClick={handleStartFreeExam}
                className={`w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  isSeasonal
                    ? 'bg-white/15 hover:bg-white/25 text-white border-white/30 backdrop-blur-xs'
                    : 'bg-white text-[#092B63] border-slate-300 hover:border-[#092B63] hover:bg-slate-50'
                }`}
              >
                <GraduationCap className={`w-4 h-4 ${isSeasonal ? 'text-amber-300' : 'text-[#164B9B]'}`} />
                <span>නොමිලේ UBT Exam එකක් කරන්න</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveView('beginner')}
                className={`w-full sm:w-auto px-5 py-3.5 rounded-xl text-sm font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  isSeasonal
                    ? 'bg-[#C51D3A] hover:bg-[#A61730] text-white border-rose-400/50'
                    : 'text-[#C51D3A] bg-rose-50/70 border-rose-200 hover:border-[#C51D3A] hover:bg-rose-50'
                }`}
              >
                <Languages className={`w-4 h-4 ${isSeasonal ? 'text-amber-200' : 'text-[#C51D3A]'}`} />
                <span>මුල සිට කොරියානු ඉගෙනගන්න</span>
              </button>
            </div>

            {/* Trust points */}
            <div className={`pt-4 flex flex-wrap items-center gap-6 text-xs font-semibold ${isSeasonal ? 'text-blue-100' : 'text-slate-500'}`}>
              <div className={`flex items-center gap-1.5 ${isSeasonal ? 'text-white' : 'text-slate-700'}`}>
                <CheckCircle2 className={`w-4 h-4 ${isSeasonal ? 'text-emerald-300' : 'text-emerald-600'}`} />
                <span>පොත් දෙකේ PDF ඔන්ලයින් නොමිලේ</span>
              </div>
              <div className={`flex items-center gap-1.5 ${isSeasonal ? 'text-white' : 'text-slate-700'}`}>
                <CheckCircle2 className={`w-4 h-4 ${isSeasonal ? 'text-emerald-300' : 'text-emerald-600'}`} />
                <span>Audio Pack දිනපතා සවන්දීම</span>
              </div>
              <div className={`flex items-center gap-1.5 ${isSeasonal ? 'text-white' : 'text-slate-700'}`}>
                <CheckCircle2 className={`w-4 h-4 ${isSeasonal ? 'text-emerald-300' : 'text-emerald-600'}`} />
                <span>දිනපතා ඩික්ෂනරි වචන සෙවීම</span>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Visual Showcase (5 cols) */}
          <div className="lg:col-span-5 min-w-0">
            <div className="relative bg-white rounded-2xl border border-slate-200/90 shadow-xl p-4 sm:p-6 space-y-5">
              
              {/* Header inside visual card */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center p-1 shrink-0">
                    <img
                      src="/assets/logo-optimized.webp"
                      alt="Logo"
                      decoding="async"
                      fetchPriority="high"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">EPS Sri Lanka සිසු ද්වාරය</div>
                    <div className="text-[11px] text-slate-500 truncate">සජීවී විභාග සූදානම් පද්ධතිය</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-bold shrink-0">
                  <span className="text-base">🇱🇰</span>
                  <span className="text-slate-600">⇄</span>
                  <span className="text-base">🇰🇷</span>
                </div>
              </div>

              {/* Progress Simulation Card */}
              <div className="bg-slate-50/80 rounded-xl p-3.5 sm:p-4 border border-slate-100 space-y-2.5">
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs font-bold">
                  <span className="text-[#092B63]">EPS-TOPIK ඉලක්කගත ලකුණු මට්ටම</span>
                  <span className="text-emerald-700 font-extrabold tabular-nums">175 / 200 (ඉහළ සමත්)</span>
                </div>
                {/* Visual bar */}
                <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 bg-gradient-to-r from-amber-500 to-emerald-500 rounded-full"
                    style={{ width: '87%' }}
                  />
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-500 pt-0.5">
                  <span>කියවීම (Reading): 85/100</span>
                  <span>ඇසීම (Listening): 90/100</span>
                </div>
              </div>

              {/* Key Quick Counters Grid */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 pt-1">
                <div className="bg-white border border-slate-200 rounded-xl p-2 sm:p-3 text-center shadow-2xs min-w-0">
                  <div className="text-sm sm:text-xl font-black text-[#092B63] tabular-nums leading-tight">2,000+</div>
                  <div className="text-[10px] font-semibold text-slate-500 mt-0.5 leading-tight">ප්‍රශ්න බැංකුව</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-2 sm:p-3 text-center shadow-2xs min-w-0">
                  <div className="text-sm sm:text-xl font-black text-[#164B9B] tabular-nums leading-tight">100+</div>
                  <div className="text-[10px] font-semibold text-slate-500 mt-0.5 leading-tight">UBT Online Exams</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-2 sm:p-3 text-center shadow-2xs min-w-0">
                  <div className="text-sm sm:text-xl font-black text-amber-600 leading-tight">∞ Unlimited</div>
                  <div className="text-[10px] font-semibold text-slate-500 mt-0.5 leading-tight">Premium වචන</div>
                </div>
              </div>

              {/* Free Feature Badges */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveView('books')}
                  className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-900 hover:bg-blue-50 hover:border-blue-200 transition-colors text-left flex items-center gap-2 group cursor-pointer"
                >
                  <BookMarked className="w-4 h-4 text-blue-700 shrink-0" />
                  <div>
                    <div className="font-bold text-slate-800 text-[11px] group-hover:text-blue-900">පොත් 1 & 2 PDF</div>
                    <div className="text-[10px] text-emerald-700 font-semibold">ඔන්ලයින් නොමිලේ කියවන්න</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('dictionary')}
                  className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-900 hover:bg-amber-50 hover:border-amber-200 transition-colors text-left flex items-center gap-2 group cursor-pointer"
                >
                  <Search className="w-4 h-4 text-amber-700 shrink-0" />
                  <div>
                    <div className="font-bold text-slate-800 text-[11px] group-hover:text-amber-900">දිනපතා ඩික්ෂනරි</div>
                    <div className="text-[10px] text-slate-600 font-medium">දවසට වචන 50ක් Free</div>
                  </div>
                </button>
              </div>

              {/* WhatsApp Activation Note */}
              <div className="text-[11px] bg-emerald-50/80 border border-emerald-200 text-emerald-900 p-2.5 rounded-lg leading-relaxed flex items-start gap-2">
                <span className="text-emerald-700 font-bold text-sm">✓</span>
                <span>
                  පැකේජ ගෙවීම් ස්ලිප් පත Upload කළ පසු Admin විසින් පරීක්ෂා කර ඔබගේ WhatsApp අංකයට Username සහ Password සෘජුවම එවනු ලැබේ.
                </span>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
