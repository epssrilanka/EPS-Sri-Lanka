import React, { useState } from 'react';
import type { CountryFlagKey, OccupationIconKey } from '../../data/beginnerCourse/chapter1SelfIntroData';

const SafeTextbookImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  fallbackLabel: string;
}> = ({ src, alt, className = '', fallbackLabel }) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-100 border border-slate-200 text-slate-600 text-xs font-bold rounded ${className}`}
      >
        {fallbackLabel}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

/**
 * Actual textbook country flag illustrations cropped directly from EPS-TOPIK New Syllabus Chapter 01 (Book p.51).
 */
export const CountryFlagSvg: React.FC<{ country: CountryFlagKey; className?: string }> = ({
  country,
  className = 'w-14 h-9',
}) => (
  <div
    className={`${className} rounded border border-slate-200 bg-white overflow-hidden flex items-center justify-center shrink-0`}
  >
    <SafeTextbookImage
      src={`/assets/chapter1/flags/${country}.jpg`}
      alt={`${country} textbook flag`}
      fallbackLabel={country}
      className="w-full h-full object-contain"
    />
  </div>
);

/**
 * Actual textbook occupation illustrations cropped directly from EPS-TOPIK New Syllabus Chapter 01 (Book p.54).
 */
export const OccupationIllustrationSvg: React.FC<{
  occupation: OccupationIconKey;
  className?: string;
}> = ({ occupation, className = 'w-14 h-14' }) => (
  <div
    className={`${className} rounded-xl border border-slate-200 bg-white p-1 overflow-hidden flex items-center justify-center shrink-0`}
  >
    <SafeTextbookImage
      src={`/assets/chapter1/occupations/${occupation}.jpg`}
      alt={`${occupation} textbook illustration`}
      fallbackLabel={occupation}
      className="w-full h-full object-contain"
    />
  </div>
);

/**
 * Mouth openness guide for Chapter 01 Pronunciation (ㅏ : ㅓ : ㅗ, Book p.53).
 */
export const VowelMouthDiagramSvg: React.FC<{ vowel: 'ㅏ' | 'ㅓ' | 'ㅗ' }> = ({ vowel }) => {
  const aperture =
    vowel === 'ㅏ'
      ? { rx: 14, ry: 15, label: 'මුඛය හොඳින් විවර කර උච්චාරණය කරයි (Mouth Open Wide)' }
      : vowel === 'ㅓ'
      ? { rx: 12, ry: 10, label: 'ㅏ ට වඩා මුඛය මදක් අඩුවෙන් විවර කරයි (Slightly Less Open)' }
      : { rx: 6, ry: 6, label: 'තොල් ඉදිරියට රවුම් කර උච්චාරණය කරයි (Lips Rounded Forward)' };

  return (
    <div className="flex flex-col items-center gap-2">
      <svg viewBox="0 0 120 84" className="w-24 h-18" aria-label={`Mouth shape for ${vowel}`}>
        <circle cx="60" cy="42" r="35" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" />
        <path d="M56 24 L60 32 L64 24" fill="none" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" />
        <ellipse cx="60" cy="53" rx={aperture.rx + 4} ry={aperture.ry + 4} fill="#F43F5E" />
        <ellipse cx="60" cy="53" rx={aperture.rx} ry={aperture.ry} fill="#881337" />
        {vowel !== 'ㅗ' && (
          <path
            d={`M ${60 - aperture.rx + 2} ${53 + aperture.ry - 3} Q 60 ${53 + aperture.ry - 8} ${60 + aperture.rx - 2} ${53 + aperture.ry - 3}`}
            fill="#FB7185"
          />
        )}
      </svg>
      <span className="text-[11px] font-semibold text-slate-600 text-center leading-snug">
        {aperture.label}
      </span>
    </div>
  );
};

/**
 * Actual textbook greeting etiquette scenes cropped directly from Book p.57 (한국의 인사 예절).
 */
export const GreetingEtiquetteIllustrationSvg: React.FC<{
  scene: 'bowing' | 'bowing_indoor' | 'friends' | 'handshake';
}> = ({ scene }) => {
  const srcMap: Record<'bowing' | 'bowing_indoor' | 'friends' | 'handshake', string> = {
    bowing: '/assets/chapter1/scenes/etiquette_bowing.jpg',
    bowing_indoor: '/assets/chapter1/scenes/etiquette_bowing_indoor.jpg',
    friends: '/assets/chapter1/scenes/etiquette_friends.jpg',
    handshake: '/assets/chapter1/scenes/etiquette_handshake.jpg',
  };
  const altMap: Record<'bowing' | 'bowing_indoor' | 'friends' | 'handshake', string> = {
    bowing: 'වැඩිහිටියෙකුට හිස නමා ආචාර කිරීම (Book p.57)',
    bowing_indoor: 'ආයතන ප්‍රධානීන්ට ආචාර කිරීම (Book p.57)',
    friends: 'මිතුරන්ට අත වනා 안녕? කීම (Book p.57)',
    handshake: 'වම් අතින් දකුණු අතට ආධාර කර අතට අත දීම (Book p.57)',
  };

  return (
    <div className="w-full h-44 rounded-xl border border-slate-200 bg-white overflow-hidden flex items-center justify-center">
      <SafeTextbookImage
        src={srcMap[scene]}
        alt={altMap[scene]}
        fallbackLabel={altMap[scene]}
        className="w-full h-full object-contain"
      />
    </div>
  );
};

/**
 * Actual Alien Registration Card (외국인 등록증) cropped from Book p.58 alongside interactive audio breakdown.
 */
export const AlienRegistrationCardDiagram: React.FC<{
  onSpeakKorean: (text: string, id: string) => void;
}> = ({ onSpeakKorean }) => (
  <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
      <div>
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#092B63]">
          외국인 등록증 · Book Page 58
        </div>
        <h4 className="text-sm sm:text-base font-black text-slate-900">
          කොරියානු විදේශික ලියාපදිංචි හැඳුනුම්පත (පොතේ 58 පිටුව)
        </h4>
      </div>
      <button
        type="button"
        onClick={() =>
          onSpeakKorean(
            '외국인 등록증. 성명 휘엔. 국가 베트남. 체류자격 비전문취업.',
            'arc_full'
          )
        }
        className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#092B63] text-white hover:bg-[#164B9B] cursor-pointer"
      >
        සම්පූර්ණ විස්තරය අසන්න
      </button>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
      {/* Actual PDF Card Image */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-center">
        <SafeTextbookImage
          src="/assets/chapter1/scenes/arc_card_huyen.jpg"
          alt="외국인 등록증 · 성명 휘엔 · 국가 베트남 · 체류자격 비전문취업(E-9)"
          fallbackLabel="외국인 등록증 (휘엔 · 베트남)"
          className="w-full max-w-sm h-auto rounded-lg object-contain"
        />
      </div>

      {/* Interactive Audio Field Breakdown */}
      <div className="grid grid-cols-1 gap-2.5 text-xs">
        <button
          type="button"
          onClick={() => onSpeakKorean('외국인 등록증', 'arc_title')}
          className="text-left p-3 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-bold text-slate-500">ලේඛනයේ නම</div>
          <div className="font-black text-[#092B63] text-sm">
            외국인 등록증 (විදේශික ලියාපදිංචි හැඳුනුම්පත)
          </div>
        </button>
        <button
          type="button"
          onClick={() => onSpeakKorean('성명, 휘엔', 'arc_name')}
          className="text-left p-3 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-bold text-slate-500">성명 (නම / Name)</div>
          <div className="font-black text-slate-900 text-sm">휘엔 (හ්වියන්)</div>
        </button>
        <button
          type="button"
          onClick={() => onSpeakKorean('국가, 베트남', 'arc_country')}
          className="text-left p-3 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-bold text-slate-500">국가 (රට / Nationality)</div>
          <div className="font-black text-slate-900 text-sm">베트남 (වියට්නාමය)</div>
        </button>
        <button
          type="button"
          onClick={() => onSpeakKorean('체류자격, 비전문취업', 'arc_visa')}
          className="text-left p-3 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 transition-colors cursor-pointer"
        >
          <div className="text-[11px] font-bold text-slate-500">체류자격 (වීසා කාණ්ඩය / Status)</div>
          <div className="font-black text-[#092B63] text-sm">
            비전문취업 (E-9 · EPS සාමාන්‍ය රැකියා වීසා)
          </div>
        </button>
      </div>
    </div>
  </div>
);
