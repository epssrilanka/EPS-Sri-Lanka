import React from 'react';
import { useApp } from '../context/AppContext';
import { Check, CheckCircle2, Film, Flame, Sparkles, Star, Video } from 'lucide-react';
import { CheckoutPackageSelection, VIDEO_COURSE_PRICES } from '../types';

export const PackagesSection: React.FC = () => {
  const { packages, setActiveModal, setSelectedCheckoutPackage } = useApp();

  const handleSelectPackage = (tier: CheckoutPackageSelection) => {
    setSelectedCheckoutPackage(tier);
    setActiveModal('checkout');
  };

  return (
    <section className="py-20 bg-white" id="packages">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#092B63] bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>සාධාරණ සහ සරල මිල ගණන්</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#092B63] tracking-tight">
            ඔබේ අවශ්‍යතාවයට ගැළපෙන හොඳම පැකේජය තෝරාගන්න
          </h2>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            මුලින්ම නොමිලේ ආරම්භ කර, විභාගය සමත් වන තුරු අවශ්‍ය ප්‍රශ්න පුහුණුව සහ සැබෑ UBT විභාග පහසුකම් ලබාගන්න.
          </p>
        </div>

        {/* Dynamic Packages Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {packages.map((pkg) => {
            const isPremium = pkg.tier === 'premium';
            const isFree = pkg.tier === 'free';
            const hasDiscount = (pkg.discountPercentage && pkg.discountPercentage > 0) || (pkg.regularPrice > pkg.discountedPrice);

            return (
              <div
                key={pkg.tier}
                className={`relative rounded-2xl p-4 sm:p-6 flex flex-col justify-between transition-all ${
                  pkg.isPopular ? 'mt-3 md:mt-0' : ''
                } ${
                  isPremium
                    ? 'bg-[#092B63] bg-gradient-to-b from-[#092B63] to-[#0A1E3F] text-white shadow-xl ring-2 ring-[#C51D3A] ring-offset-2 lg:scale-[1.02]'
                    : isFree
                    ? 'bg-slate-50 border border-slate-200 text-slate-900 hover:border-slate-300'
                    : 'bg-white border border-slate-200 text-slate-900 hover:border-blue-300 hover:shadow-md'
                }`}
              >
                {/* Popular / Best Value Ribbon */}
                {pkg.isPopular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#C51D3A] text-white text-[10px] sm:text-[11px] font-black uppercase tracking-wider px-3 sm:px-3.5 py-1 rounded-full shadow-md flex items-center gap-1 whitespace-nowrap max-w-[92%]">
                    <Flame className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="truncate">වැඩිම වාසිය • BEST VALUE</span>
                  </div>
                )}

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5 mb-3 pt-1">
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        isPremium ? 'text-amber-300' : 'text-slate-500'
                      }`}
                    >
                      {pkg.durationText}
                    </span>
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded ${
                        isPremium
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-200 text-slate-800'
                      }`}
                    >
                      {pkg.badge}
                    </span>
                  </div>

                  <h3
                    className={`text-2xl font-black mb-1 ${
                      isPremium ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {pkg.name}
                  </h3>
                  <p
                    className={`text-xs mb-4 ${
                      isPremium ? 'text-blue-200' : 'text-slate-500'
                    }`}
                  >
                    {pkg.subtitle}
                  </p>

                  {/* Pricing with Discount */}
                  <div className="mb-6">
                    {hasDiscount && (
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`text-xs line-through ${isPremium ? 'text-slate-200' : 'text-slate-500'}`}>
                          රු. {pkg.regularPrice.toLocaleString()}
                        </span>
                        {pkg.discountPercentage ? (
                          <span className="text-[10px] font-black bg-rose-500 text-white px-1.5 py-0.2 rounded">
                            {pkg.discountPercentage}% OFF
                          </span>
                        ) : null}
                      </div>
                    )}
                    <div className="flex items-baseline">
                      <span
                        className={`text-3xl sm:text-4xl font-black ${
                          isPremium ? 'text-white' : isFree ? 'text-slate-900' : 'text-[#092B63]'
                        }`}
                      >
                        රු. {pkg.discountedPrice.toLocaleString()}
                      </span>
                      <span
                        className={`text-xs font-semibold ml-1.5 ${
                          isPremium ? 'text-amber-300' : 'text-slate-500'
                        }`}
                      >
                        / {pkg.durationText}
                      </span>
                    </div>
                  </div>

                  {/* Limits Badge Card */}
                  <div className={`p-3 rounded-xl mb-4 text-[11px] space-y-1.5 ${
                    isPremium ? 'bg-white/10 text-blue-100' : 'bg-slate-100 text-slate-700'
                  }`}>
                    <div className="flex flex-wrap justify-between gap-1.5">
                      <span>දිනකට ප්‍රශ්න:</span>
                      <strong className="font-bold">
                        {pkg.dailyQuestionsLimit < 0 || pkg.dailyQuestionsLimit >= 9999
                          ? 'Unlimited'
                          : `${pkg.dailyQuestionsLimit} බැගින්`}
                      </strong>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1.5">
                      <span>UBT විභාග:</span>
                      <strong className="font-bold">
                        {pkg.dailyUbtExamsLimit < 0 || pkg.dailyUbtExamsLimit >= 9999
                          ? 'Unlimited'
                          : `${pkg.dailyUbtExamsLimit}ක් / දිනකට`}
                      </strong>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1.5">
                      <span>Dictionary සෙවුම්:</span>
                      <strong className="font-bold">
                        {pkg.dailyDictionarySearchesLimit < 0 || pkg.dailyDictionarySearchesLimit >= 9999
                          ? 'Unlimited'
                          : `${pkg.dailyDictionarySearchesLimit}ක්`}
                      </strong>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1.5">
                      <span>Audio සෙවුම්:</span>
                      <strong className="font-bold">
                        {(() => {
                          const audioLim =
                            pkg.dailyAudioSearchesLimit ??
                            (isFree ? 10 : pkg.tier === 'silver' ? 30 : 9999);
                          return audioLim < 0 || audioLim >= 9999
                            ? 'Unlimited'
                            : `${audioLim}ක් / දිනකට`;
                        })()}
                      </strong>
                    </div>
                    <div className="flex flex-wrap justify-between gap-1.5">
                      <span>මුල සිට කොරියානු පාඩම්:</span>
                      <strong className="font-bold">
                        {isFree ? 'පැය 24කට 1 පාඩමක්' : 'Unlimited (ලොක් නොවේ)'}
                      </strong>
                    </div>
                  </div>

                  {/* Features List */}
                  <div
                    className={`space-y-3 text-xs pt-3 border-t ${
                      isPremium
                        ? 'text-slate-100 border-white/15'
                        : 'text-slate-700 border-slate-200'
                    }`}
                  >
                    {pkg.features.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <Check
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            isPremium ? 'text-emerald-400' : 'text-emerald-600'
                          }`}
                        />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* CTA Button */}
                {isFree ? (
                  <button
                    onClick={() => setActiveModal('register')}
                    className="mt-8 w-full py-2.5 px-4 rounded-xl text-xs font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 hover:border-slate-400 transition-colors shadow-2xs cursor-pointer"
                  >
                    නොමිලේ ගිණුම සාදන්න
                  </button>
                ) : isPremium ? (
                  <button
                    onClick={() => handleSelectPackage('premium')}
                    className="mt-8 w-full py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider text-slate-950 bg-amber-400 hover:bg-amber-300 shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Star className="w-4 h-4 fill-slate-950" />
                    <span>Premium පැකේජය ලබාගන්න</span>
                  </button>
                ) : (
                  <button
                    onClick={() => handleSelectPackage(pkg.tier as 'silver' | 'gold')}
                    className="mt-8 w-full py-2.5 px-4 rounded-xl text-xs font-bold text-[#092B63] bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors shadow-2xs cursor-pointer"
                  >
                    {pkg.name} ලබාගන්න →
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Dedicated Separate Paid Lifetime Package: 60-Lesson Video Course */}
        <div className="mt-10 rounded-3xl bg-[#092B63] bg-linear-to-r from-[#092B63] via-[#0f387d] to-[#0A1E3F] text-white p-4 sm:p-8 shadow-xl border border-blue-900/60">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black uppercase tracking-wider">
                  <Film className="w-3.5 h-3.5" />
                  <span>වෙනම වීඩියෝ පැකේජය · LIFE TIME</span>
                </span>
                <span className="text-xs font-bold text-emerald-300 bg-emerald-500/20 px-3 py-1 rounded-full border border-emerald-400/30">
                  පාඩම් 60 සම්පූර්ණ වීඩියෝ පාඨමාලාව
                </span>
              </div>

              <h3 className="text-xl sm:text-3xl font-black tracking-tight">
                පාඩම් 60 සම්පූර්ණ වීඩියෝ පාඨමාලා පැකේජය —{' '}
                <span className="text-amber-300">Life Time රු. {VIDEO_COURSE_PRICES.premium.toLocaleString()}ක් පමණයි!</span>
              </h3>

              <p className="text-xs sm:text-sm text-blue-100 leading-relaxed max-w-3xl">
                කොරියානු භාෂාව මුල සිට පාඩම් 60 දක්වා පිළිවෙළින් ඉගෙන ගැනීමට වෙනම ලබා දෙන Life Time වීඩියෝ පැකේජයකි.
                <strong className="text-amber-200">
                  {' '}
                  Silver, Gold හෝ Premium පැකේජ ලබාගත් සිසුන් පවා මෙම පාඩම් 60 වීඩියෝ පැකේජය වෙනම මුදල් ගෙවා ලබා ගත යුතුය.
                </strong>
              </p>

              {/* Tier-based Lifetime Pricing Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                  <div className="text-[11px] text-blue-200 font-bold">නොමිලේ (Free) සිසුන්ට</div>
                  <div className="text-base sm:text-lg font-black text-white tabular-nums">
                    රු. {VIDEO_COURSE_PRICES.free.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                  <div className="text-[11px] text-blue-200 font-bold">Silver සිසුන්ට</div>
                  <div className="text-base sm:text-lg font-black text-white tabular-nums">
                    රු. {VIDEO_COURSE_PRICES.silver.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-white/10 border border-white/15 p-3">
                  <div className="text-[11px] text-blue-200 font-bold">Gold සිසුන්ට</div>
                  <div className="text-base sm:text-lg font-black text-white tabular-nums">
                    රු. {VIDEO_COURSE_PRICES.gold.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-amber-400/20 border border-amber-300/60 p-3">
                  <div className="text-[11px] text-amber-200 font-extrabold">Premium සිසුන්ට</div>
                  <div className="text-base sm:text-lg font-black text-amber-300 tabular-nums">
                    රු. {VIDEO_COURSE_PRICES.premium.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            <div className="w-full lg:w-72 shrink-0 bg-white/10 border border-white/15 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="space-y-1.5 text-xs text-blue-100">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>පාඩම් 1 සිට 60 දක්වා සම්පූර්ණ වීඩියෝ</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>ජීවිත කාලයටම වලංගුයි (Life Time)</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>ඔබේ Dashboard තුළම පිළිවෙළින් නරඹන්න</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPackage('video_course')}
                className="w-full py-3 px-4 rounded-xl text-xs font-black text-slate-950 bg-amber-400 hover:bg-amber-300 shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Video className="w-4 h-4" />
                <span>වීඩියෝ පැකේජය ලබාගන්න →</span>
              </button>
            </div>
          </div>
        </div>

        {/* Note on Payment and Activation */}
        <div className="mt-10 bg-slate-50 border border-slate-200 rounded-xl p-5 text-center max-w-3xl mx-auto text-xs text-slate-600 space-y-1">
          <p className="font-bold text-slate-800">
            💡 පැකේජ ලබා ගැනීමේ පියවර:
          </p>
          <p>
            පෞද්ගලික විස්තර ඇතුළත් කර → Bank Transfer හෝ LankaQR මගින් මුදල් ගෙවා → ගෙවීම් Slip පත Upload කරන්න.
            Admin විසින් ස්ලිප් පත පරීක්ෂා කර ඔබගේ WhatsApp අංකයට Username සහ Password පැය 2-6ක් තුළ යවනු ලැබේ.
          </p>
        </div>

      </div>
    </section>
  );
};

