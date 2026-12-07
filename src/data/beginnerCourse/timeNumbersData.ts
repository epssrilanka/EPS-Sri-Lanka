// Beginner Korean Self-Study: Complete Sino-Korean & Native Korean Number Systems, All Counters & Time Telling
// Curriculum covers Korean Time Telling + complete Sino-Korean & Native Korean numbers, all counters, Sinhala pronunciations & assignments

import type { BeginnerQuizQuestion } from './hangulData';

export interface KoreanNumberRow {
  num: number;
  nativeKo: string;
  nativeHourForm?: string;
  nativeSi: string;
  sinoKo: string;
  sinoSi: string;
}

export interface LargeSinoNumberRow {
  numLabel: string;
  numericValue: number;
  ko: string;
  si: string;
  exampleKo: string;
  exampleSi: string;
}

export interface CounterGuideItem {
  id: string;
  system: 'sino' | 'native';
  unitKo: string;
  unitPronunciationSi: string;
  categorySi: string;
  ruleSi: string;
  examples: {
    ko: string;
    pronunciationSi: string;
    meaningSi: string;
  }[];
}

export const KOREAN_NUMBERS_1_TO_12: KoreanNumberRow[] = [
  { num: 1, nativeKo: '하나', nativeHourForm: '한 시', nativeSi: 'හනා (හන්)', sinoKo: '일', sinoSi: 'ඉල්' },
  { num: 2, nativeKo: '둘', nativeHourForm: '두 시', nativeSi: 'තුල් (තු)', sinoKo: '이', sinoSi: 'ඊ' },
  { num: 3, nativeKo: '셋', nativeHourForm: '세 시', nativeSi: 'සෙත් (සේ)', sinoKo: '삼', sinoSi: 'සම්' },
  { num: 4, nativeKo: '넷', nativeHourForm: '네 시', nativeSi: 'නෙත් (නේ)', sinoKo: '사', sinoSi: 'සා' },
  { num: 5, nativeKo: '다섯', nativeHourForm: '다섯 시', nativeSi: 'තසොත්', sinoKo: '오', sinoSi: 'ඕ' },
  { num: 6, nativeKo: '여섯', nativeHourForm: '여섯 시', nativeSi: 'යොසොත්', sinoKo: '육', sinoSi: 'යුක්' },
  { num: 7, nativeKo: '일곱', nativeHourForm: '일곱 시', nativeSi: 'ඉල්ගොප්', sinoKo: '칠', sinoSi: 'ඡිල්' },
  { num: 8, nativeKo: '여덟', nativeHourForm: '여덟 시', nativeSi: 'යොදොල්', sinoKo: '팔', sinoSi: 'ඵල්' },
  { num: 9, nativeKo: '아홉', nativeHourForm: '아홉 시', nativeSi: 'ආහොප්', sinoKo: '구', sinoSi: 'කු' },
  { num: 10, nativeKo: '열', nativeHourForm: '열 시', nativeSi: 'යොල්', sinoKo: '십', sinoSi: 'ශිප්' },
  { num: 11, nativeKo: '열하나', nativeHourForm: '열한 시', nativeSi: 'යොල්හනා (යොල්හන්)', sinoKo: '십일', sinoSi: 'ශිබිල්' },
  { num: 12, nativeKo: '열둘', nativeHourForm: '열두 시', nativeSi: 'යොල්තුල් (යොල්තු)', sinoKo: '십이', sinoSi: 'ශිබී' },
];

export const KOREAN_NUMBERS_13_TO_20: KoreanNumberRow[] = [
  { num: 13, nativeKo: '열셋', nativeHourForm: '열세 개', nativeSi: 'යොල්සෙත් (යොල්සේ)', sinoKo: '십삼', sinoSi: 'ශිප්සම්' },
  { num: 14, nativeKo: '열넷', nativeHourForm: '열네 개', nativeSi: 'යොල්නෙත් (යොල්නේ)', sinoKo: '십사', sinoSi: 'ශිප්සා' },
  { num: 15, nativeKo: '열다섯', nativeHourForm: '열다섯 개', nativeSi: 'යොල්තසොත්', sinoKo: '십오', sinoSi: 'ශිබෝ' },
  { num: 16, nativeKo: '열여섯', nativeHourForm: '열여섯 개', nativeSi: 'යොල්යොසොත්', sinoKo: '십육', sinoSi: 'ශිම්න්යුක්' },
  { num: 17, nativeKo: '열일곱', nativeHourForm: '열일곱 개', nativeSi: 'යොරිල්ගොප්', sinoKo: '십칠', sinoSi: 'ශිප්ඡිල්' },
  { num: 18, nativeKo: '열여덟', nativeHourForm: '열여덟 개', nativeSi: 'යොල්යොදොල්', sinoKo: '십팔', sinoSi: 'ශිප්ඵල්' },
  { num: 19, nativeKo: '열아홉', nativeHourForm: '열아홉 개', nativeSi: 'යොරාහොප්', sinoKo: '십구', sinoSi: 'ශිප්කු' },
  { num: 20, nativeKo: '스물', nativeHourForm: '스무 개', nativeSi: 'සුමුල් (සුමු)', sinoKo: '이십', sinoSi: 'ඊශිප්' },
];

export const SINO_ZERO_TO_NINE = [
  { num: 0, ko: '영 / 공', si: 'යොං (ගණිතය) / කොං (දුරකථන/අංක)' },
  { num: 1, ko: '일', si: 'ඉල්' },
  { num: 2, ko: '이', si: 'ඊ' },
  { num: 3, ko: '삼', si: 'සම්' },
  { num: 4, ko: '사', si: 'සා' },
  { num: 5, ko: '오', si: 'ඕ' },
  { num: 6, ko: '육', si: 'යුක්' },
  { num: 7, ko: '칠', si: 'ඡිල්' },
  { num: 8, ko: '팔', si: 'ඵල්' },
  { num: 9, ko: '구', si: 'කු' },
];

export const SINO_TENS = [
  { num: 10, ko: '십', si: 'ශිප්' },
  { num: 20, ko: '이십', si: 'ඊ-ශිප්' },
  { num: 30, ko: '삼십', si: 'සම්-ශිප්' },
  { num: 40, ko: '사십', si: 'සා-ශිප්' },
  { num: 50, ko: '오십', si: 'ඕ-ශිප්' },
  { num: 60, ko: '육십', si: 'යුක්-ශිප්' },
  { num: 70, ko: '칠십', si: 'ඡිල්-ශිප්' },
  { num: 80, ko: '팔십', si: 'ඵල්-ශිප්' },
  { num: 90, ko: '구십', si: 'කු-ශිප්' },
  { num: 100, ko: '백', si: 'පැක්' },
];

export const SINO_LARGE_NUMBERS: LargeSinoNumberRow[] = [
  { numLabel: '100', numericValue: 100, ko: '백', si: 'පැක්', exampleKo: '백 원', exampleSi: 'වොන් 100 (පැක් වොන්)' },
  { numLabel: '1,000', numericValue: 1000, ko: '천', si: 'ඡොන්', exampleKo: '천 원', exampleSi: 'වොන් 1,000 (ඡොන් වොන්)' },
  { numLabel: '10,000', numericValue: 10000, ko: '만', si: 'මන්', exampleKo: '만 원', exampleSi: 'වොන් 10,000 (මන් වොන්)' },
  { numLabel: '100,000', numericValue: 100000, ko: '십만', si: 'ශිම්-මන්', exampleKo: '십만 원', exampleSi: 'වොන් 100,000 (ශිම්මන් වොන්)' },
  { numLabel: '1,000,000', numericValue: 1000000, ko: '백만', si: 'පැං-මන්', exampleKo: '백만 원', exampleSi: 'වොන් මිලියන 1 (පැංමන් වොන්)' },
  { numLabel: '10,000,000', numericValue: 10000000, ko: '천만', si: 'ඡොන්-මන්', exampleKo: '천만 원', exampleSi: 'වොන් මිලියන 10 (ඡොන්මන් වොන්)' },
  { numLabel: '100,000,000', numericValue: 100000000, ko: '억', si: 'ඔක්', exampleKo: '일억 원', exampleSi: 'වොන් මිලියන 100 (ඉරොක් වොන්)' },
];

export const NATIVE_TENS = [
  { num: 10, ko: '열', si: 'යොල්' },
  { num: 20, ko: '스물 (스무)', si: 'සුමුල් (ඒකක සමඟ: සුමු)' },
  { num: 30, ko: '서른', si: 'සොරන්' },
  { num: 40, ko: '마흔', si: 'මාහන්' },
  { num: 50, ko: '쉰', si: 'ශ්වින්' },
  { num: 60, ko: '예순', si: 'යේසුන්' },
  { num: 70, ko: '일흔', si: 'ඉර්හන්' },
  { num: 80, ko: '여든', si: 'යොදන්' },
  { num: 90, ko: '아흔', si: 'ආහන්' },
];

export const TIME_PERIOD_WORDS = [
  { ko: '오전', si: 'පෙරවරු (AM)', ruleSi: 'උදෑසන සිට දහවල් 12 දක්වා වේලාවන් සඳහා වේලාවට ඉදිරියෙන් යෙදේ.' },
  { ko: '오후', si: 'පස්වරු (PM)', ruleSi: 'දහවල් 12 සිට රාත්‍රී දක්වා වේලාවන් සඳහා යෙදේ.' },
  { ko: '밤', si: 'රාත්‍රී (Night)', ruleSi: 'රාත්‍රී කාලය හැඳින්වීමට (උදා: 밤 열 시 - රෑ 10).' },
  { ko: '반', si: 'මිනිත්තු 30 / භාගය', ruleSi: '삼십 분 (මිනිත්තු 30) වෙනුවට 반 භාවිතා කළ හැක (උදා: 두 시 반).' },
];

// ── ALL SINO-KOREAN COUNTERS (චීන සංඛ්‍යා වලින් ගණනය කරන සියලුම දේවල්) ──────────────────
export const SINO_COUNTERS: CounterGuideItem[] = [
  {
    id: 'sino_day',
    system: 'sino',
    unitKo: '일',
    unitPronunciationSi: 'ඉල්',
    categorySi: 'දිනය / දින ගණන (Date & Days)',
    ruleSi: 'මාසයේ දිනය (1–31) හෝ දින ගණනක් පැවසීමේදී සයිනෝ සංඛ්‍යා + 일 යෙදේ.',
    examples: [
      { ko: '오 일', pronunciationSi: 'ඕ ඉල්', meaningSi: '5 වැනිදා / දින 5ක්' },
      { ko: '이십삼 일', pronunciationSi: 'ඊශිප්සම් ඉල්', meaningSi: '23 වැනිදා' },
    ],
  },
  {
    id: 'sino_month',
    system: 'sino',
    unitKo: '월',
    unitPronunciationSi: 'වොල්',
    categorySi: 'මාසය (Calendar Month)',
    ruleSi: 'ජනවාරි–දෙසැම්බර් නම් කිරීමේදී සයිනෝ සංඛ්‍යා + 월 යෙදේ. විශේෂ: 6වන මස 유월 (යුවොල්), 10වන මස 시월 (ශිවොල්).',
    examples: [
      { ko: '삼월 / 유월', pronunciationSi: 'සම්වොල් / යුවොල්', meaningSi: 'මාර්තු / ජූනි (විශේෂ)' },
      { ko: '시월 / 십이월', pronunciationSi: 'ශිවොල් / ශිබීවොල්', meaningSi: 'ඔක්තෝබර් (විශේෂ) / දෙසැම්බර්' },
    ],
  },
  {
    id: 'sino_year',
    system: 'sino',
    unitKo: '년',
    unitPronunciationSi: 'න්යොන්',
    categorySi: 'වර්ෂය (Year)',
    ruleSi: 'වර්ෂය සහ අවුරුදු ගණන (2026, 3 years) කීමේදී සයිනෝ සංඛ්‍යා + 년 යෙදේ.',
    examples: [
      { ko: '이천이십육 년', pronunciationSi: 'ඊඡොන්-ඊශිම්න්යුක් න්යොන්', meaningSi: '2026 වර්ෂය' },
      { ko: '삼 년', pronunciationSi: 'සම් න්යොන්', meaningSi: 'අවුරුදු 3ක්' },
    ],
  },
  {
    id: 'sino_week',
    system: 'sino',
    unitKo: '주 / 주일',
    unitPronunciationSi: 'චු / චුඉල්',
    categorySi: 'සතිය / සති ගණන (Weeks)',
    ruleSi: 'සති ගණනක් ගණන් කිරීමේදී 일주일 (සති 1), 이주일 (සති 2) ලෙස සයිනෝ සංඛ්‍යා යෙදේ.',
    examples: [
      { ko: '일 주일', pronunciationSi: 'ඉල් චුඉල්', meaningSi: 'සති 1ක් (දින 7)' },
      { ko: '삼 주', pronunciationSi: 'සම් චු', meaningSi: 'සති 3ක්' },
    ],
  },
  {
    id: 'sino_months_dur',
    system: 'sino',
    unitKo: '개월',
    unitPronunciationSi: 'කේවොල්',
    categorySi: 'මාස ගණන (Duration in Months)',
    ruleSi: 'කාලසීමාවක් ලෙස මාස ගණන (මාස 3ක්, මාස 6ක්) කියන විට 개월 + සයිනෝ සංඛ්‍යා යෙදේ.',
    examples: [
      { ko: '삼 개월', pronunciationSi: 'සම් කේවොල්', meaningSi: 'මාස 3ක්' },
      { ko: '육 개월', pronunciationSi: 'යුක් කේවොල්', meaningSi: 'මාස 6ක්' },
    ],
  },
  {
    id: 'sino_minute_sec',
    system: 'sino',
    unitKo: '분 / 초',
    unitPronunciationSi: 'පුන් / ඡෝ',
    categorySi: 'මිනිත්තු සහ තත්පර (Minutes & Seconds)',
    ruleSi: 'වේලාවේ මිනිත්තු (분) සහ තත්පර (초) සෑම විටම සයිනෝ සංඛ්‍යා වලින් කියයි.',
    examples: [
      { ko: '십오 분', pronunciationSi: 'ශිබෝ පුන්', meaningSi: 'මිනිත්තු 15' },
      { ko: '삼십 초', pronunciationSi: 'සම්ශිප් ඡෝ', meaningSi: 'තත්පර 30' },
    ],
  },
  {
    id: 'sino_numbers_id',
    system: 'sino',
    unitKo: '번 / 호',
    unitPronunciationSi: 'පොන් / හෝ',
    categorySi: 'අංක, දුරකථන, බස් සහ කාමර අංක (Numbers / Bus / Room)',
    ruleSi: 'දුරකථන අංක (0 = 공), බස් අංක, ප්‍රශ්න අංක (번) සහ කාමර අංක (호) සඳහා සයිනෝ සංඛ්‍යා යෙදේ.',
    examples: [
      { ko: '백오 번 버스', pronunciationSi: 'පැගෝ පොන් පොස්ස', meaningSi: 'අංක 105 බස් රථය' },
      { ko: '삼백이 호', pronunciationSi: 'සම්බැගී හෝ', meaningSi: 'කාමර අංක 302' },
    ],
  },
  {
    id: 'sino_floor',
    system: 'sino',
    unitKo: '층',
    unitPronunciationSi: 'ඡං',
    categorySi: 'මහල් ගණන (Building Floors)',
    ruleSi: 'ගොඩනැගිල්ලක මහල දැක්වීමට (B1 = 지하 일 층) සයිනෝ සංඛ්‍යා + 층 යෙදේ.',
    examples: [
      { ko: '삼 층', pronunciationSi: 'සම් ඡං', meaningSi: '3 වන මහල' },
      { ko: '지하 일 층', pronunciationSi: 'චිහා ඉල් ඡං', meaningSi: 'බිම් මහලට පහළ 1 වන මහල (B1)' },
    ],
  },
  {
    id: 'sino_portion',
    system: 'sino',
    unitKo: '인분',
    unitPronunciationSi: 'ඉන්බුන්',
    categorySi: 'ආහාර කොටස් / පුද්ගල පංගු (Food Servings)',
    ruleSi: 'අවන්හලකින් කෑම ඇණවුම් කරද්දී කී දෙනෙක්ටද (1 serving, 2 servings) කීමට සයිනෝ + 인분 යෙදේ.',
    examples: [
      { ko: '일 인분', pronunciationSi: 'ඉර් ඉන්බුන්', meaningSi: 'එක් අයෙකුට සෑහෙන ආහාර කොටසක්' },
      { ko: '삼 인분', pronunciationSi: 'සම් ඉන්බුන්', meaningSi: 'තුන් දෙනෙකුට ආහාර කොටස් 3ක්' },
    ],
  },
  {
    id: 'sino_weight',
    system: 'sino',
    unitKo: '킬로그램 / 그램',
    unitPronunciationSi: 'ඛිල්ලෝගුරැම් / කුරැම්',
    categorySi: 'බර මැනීම (Weight: kg / g)',
    ruleSi: 'කර්මාන්තශාලා සහ වෙළඳපොළේ බර කිරුම් (kg, g, ton = 톤) සඳහා සයිනෝ සංඛ්‍යා යෙදේ.',
    examples: [
      { ko: '오 킬로그램', pronunciationSi: 'ඕ ඛිල්ලෝගුරැම්', meaningSi: 'කිලෝග්‍රෑම් 5 (5 kg)' },
      { ko: '백 그램', pronunciationSi: 'පැක් කුරැම්', meaningSi: 'ග්‍රෑම් 100 (100 g)' },
    ],
  },
  {
    id: 'sino_length',
    system: 'sino',
    unitKo: '미터 / 센티미터',
    unitPronunciationSi: 'මීතෝ / සෙන්තිමීතෝ',
    categorySi: 'දිග සහ දුර (Length & Height: m / cm / km)',
    ruleSi: 'උස, දිග සහ දුර මැනීම සඳහා සෑම විටම සයිනෝ සංඛ්‍යා යෙදේ.',
    examples: [
      { ko: '일 미터', pronunciationSi: 'ඉල් මීතෝ', meaningSi: 'මීටර් 1' },
      { ko: '삼십 센티미터', pronunciationSi: 'සම්ශිප් සෙන්තිමීතෝ', meaningSi: 'සෙන්ටිමීටර් 30' },
    ],
  },
  {
    id: 'sino_volume',
    system: 'sino',
    unitKo: '리터 / 밀리리터',
    unitPronunciationSi: 'රීතෝ / මිල්ලිරීතෝ',
    categorySi: 'පරිමාව (Volume: L / mL)',
    ruleSi: 'දියර වර්ග (ජලය, කිරි, තෙල්) ලීටර් වලින් මැනීමේදී සයිනෝ සංඛ්‍යා යෙදේ.',
    examples: [
      { ko: '이 리터', pronunciationSi: 'ඊ රීතෝ', meaningSi: 'ලීටර් 2 (2 L)' },
      { ko: '오백 밀리리터', pronunciationSi: 'ඕබැක් මිල්ලිරීතෝ', meaningSi: 'මිලිලීටර් 500 (500 mL)' },
    ],
  },
  {
    id: 'sino_money',
    system: 'sino',
    unitKo: '원',
    unitPronunciationSi: 'වොන්',
    categorySi: 'මුදල් (Korean Money - Won)',
    ruleSi: 'කොරියානු මුදල් ඒකකය වන 원 ගණනය කිරීම සඳහා සම්පූර්ණයෙන්ම සයිනෝ සංඛ්‍යා යෙදේ.',
    examples: [
      { ko: '오천 원', pronunciationSi: 'ඕඡොන් වොන්', meaningSi: 'වොන් 5,000' },
      { ko: '만 이천 원', pronunciationSi: 'මන් ඊඡොන් වොන්', meaningSi: 'වොන් 12,000' },
    ],
  },
  {
    id: 'sino_subway',
    system: 'sino',
    unitKo: '호선',
    unitPronunciationSi: 'හෝසොන්',
    categorySi: 'උමං දුම්රිය මාර්ග අංක (Subway Lines)',
    ruleSi: 'කොරියාවේ උමං දුම්රිය (지하철) මාර්ග අංක (Line 1, Line 2...) සඳහා සයිනෝ සංඛ්‍යා + 호선 යෙදේ.',
    examples: [
      { ko: '일 호선', pronunciationSi: 'ඉල් හෝසොන්', meaningSi: 'උමං දුම්රිය මාර්ග අංක 1 (Line 1)' },
      { ko: '사 호선', pronunciationSi: 'සා හෝසොන්', meaningSi: 'උමං දුම්රිය මාර්ග අංක 4 (Line 4)' },
    ],
  },
];

// ── ALL NATIVE KOREAN COUNTERS (මූලික කොරියානු සංඛ්‍යා වලින් ගණනය කරන සියලුම දේවල්) ───────
export const NATIVE_COUNTERS: CounterGuideItem[] = [
  {
    id: 'native_hour',
    system: 'native',
    unitKo: '시',
    unitPronunciationSi: 'ශී',
    categorySi: 'පැය — ඔරලෝසු වේලාව (Clock Hour)',
    ruleSi: 'ඔරලෝසු වේලාවේ පැය කීමේදී මූලික කොරියානු සංඛ්‍යා (한, 두, 세, 네, 열한, 열두) + 시 යෙදේ.',
    examples: [
      { ko: '한 시 / 두 시', pronunciationSi: 'හන් ශී / තු ශී', meaningSi: '1:00 / 2:00' },
      { ko: '열한 시', pronunciationSi: 'යොල්හන් ශී', meaningSi: '11:00' },
    ],
  },
  {
    id: 'native_duration_hr',
    system: 'native',
    unitKo: '시간',
    unitPronunciationSi: 'ශිගන්',
    categorySi: 'පැය ගණන — කාලසීමාව (Duration in Hours)',
    ruleSi: 'වැඩ කරන හෝ ගතවන පැය ගණනක් පැවසීමට මූලික සංඛ්‍යා + 시간 යෙදේ.',
    examples: [
      { ko: '세 시간', pronunciationSi: 'සේ ශිගන්', meaningSi: 'පැය 3ක්' },
      { ko: '여덟 시간', pronunciationSi: 'යොදොල් ශිගන්', meaningSi: 'පැය 8ක් (වැඩ මුරය)' },
    ],
  },
  {
    id: 'native_items',
    system: 'native',
    unitKo: '개',
    unitPronunciationSi: 'කේ',
    categorySi: 'භාණ්ඩ හා පොදු දේවල් (General Items / Fruit)',
    ruleSi: 'ඇපල්, පුටු, බෑග්, කොටස් වැනි සාමාන්‍ය භාණ්ඩ ගණන් කිරීමට යෙදෙන ප්‍රධානම ඒකකයයි.',
    examples: [
      { ko: '사과 두 개', pronunciationSi: 'සග්වා තු කේ', meaningSi: 'ඇපල් ගෙඩි 2ක්' },
      { ko: '스무 개', pronunciationSi: 'සුමු කේ', meaningSi: 'භාණ්ඩ 20ක් (스물 → 스무)' },
    ],
  },
  {
    id: 'native_vehicles',
    system: 'native',
    unitKo: '대',
    unitPronunciationSi: 'තේ',
    categorySi: 'වාහන සහ යන්ත්‍රෝපකරණ (Vehicles & Machines)',
    ruleSi: 'කාර්, බස්, පරිගණක, යන්ත්‍ර සූත්‍ර සහ විදුලි උපකරණ ගණන් කිරීමට යෙදේ.',
    examples: [
      { ko: '자동차 한 대', pronunciationSi: 'චදොංඡා හන් තේ', meaningSi: 'කාර් 1ක්' },
      { ko: '기계 네 대', pronunciationSi: 'කිග්යේ නේ තේ', meaningSi: 'යන්ත්‍ර 4ක්' },
    ],
  },
  {
    id: 'native_bottles',
    system: 'native',
    unitKo: '병',
    unitPronunciationSi: 'ප්යොං',
    categorySi: 'බෝතල් (Bottles)',
    ruleSi: 'වතුර බෝතල්, බීම බෝතල්, සෝජු බෝතල් ගණන් කිරීමට යෙදේ.',
    examples: [
      { ko: '물 한 병', pronunciationSi: 'මුල් හන් ප්යොං', meaningSi: 'වතුර බෝතල් 1ක්' },
      { ko: '맥주 세 병', pronunciationSi: 'මැක්ජු සේ ප්යොං', meaningSi: 'බියර් බෝතල් 3ක්' },
    ],
  },
  {
    id: 'native_cups',
    system: 'native',
    unitKo: '잔',
    unitPronunciationSi: 'ඡන්',
    categorySi: 'කෝප්ප සහ වීදුරු (Cups & Glasses)',
    ruleSi: 'කෝපි, තේ, යුෂ හෝ වතුර කෝප්ප/වීදුරු ගණන් කිරීමට යෙදේ.',
    examples: [
      { ko: '커피 두 잔', pronunciationSi: 'ඛොෆී තු ඡන්', meaningSi: 'කෝපි කෝප්ප 2ක්' },
      { ko: '녹차 한 잔', pronunciationSi: 'නොක්ඡා හන් ඡන්', meaningSi: 'ග්‍රීන් ටී කෝප්ප 1ක්' },
    ],
  },
  {
    id: 'native_sheets',
    system: 'native',
    unitKo: '장',
    unitPronunciationSi: 'ඡං',
    categorySi: 'කොළ, ටිකට් සහ පැතලි දේ (Paper, Tickets & Flat Items)',
    ruleSi: 'කඩදාසි, බස්/දුම්රිය ටිකට්, මුද්දර, ඡායාරූප වැනි පැතලි දේ ගණන් කිරීමට යෙදේ.',
    examples: [
      { ko: '표 세 장', pronunciationSi: 'ෆ්යෝ සේ ඡං', meaningSi: 'ටිකට්පත් 3ක්' },
      { ko: '종이 다섯 장', pronunciationSi: 'චොංඉ තසොත් ඡං', meaningSi: 'කඩදාසි කොළ 5ක්' },
    ],
  },
  {
    id: 'native_books',
    system: 'native',
    unitKo: '권',
    unitPronunciationSi: 'ක්වොන්',
    categorySi: 'පොත් සහ සඟරා (Books & Notebooks)',
    ruleSi: 'පොත්, අභ්‍යාස පොත්, ශබ්දකෝෂ සහ සඟරා ගණන් කිරීමට යෙදේ.',
    examples: [
      { ko: '책 네 권', pronunciationSi: 'ඡැක් නේ ක්වොන්', meaningSi: 'පොත් 4ක්' },
      { ko: '사전 한 권', pronunciationSi: 'සජොන් හන් ක්වොන්', meaningSi: 'ශබ්දකෝෂ 1ක්' },
    ],
  },
  {
    id: 'native_pairs',
    system: 'native',
    unitKo: '켤레',
    unitPronunciationSi: 'ඛ්යොල්ලේ',
    categorySi: 'සපත්තු, මේස් සහ අත්වැසුම් යුගල (Pairs)',
    ruleSi: 'සපත්තු (신발), මේස් (양말), අත්වැසුම් (장갑) වැනි යුගල වශයෙන් පවතින දේවල් ගණන් කිරීමට යෙදේ.',
    examples: [
      { ko: '운동화 한 켤레', pronunciationSi: 'උන්දොංහ්වා හන් ඛ්යොල්ලේ', meaningSi: 'ස්නීකර්ස් සපත්තු යුගල 1ක්' },
      { ko: '장갑 두 켤레', pronunciationSi: 'චංගප් තු ඛ්යොල්ලේ', meaningSi: 'අත්වැසුම් යුගල 2ක්' },
    ],
  },
  {
    id: 'native_animals',
    system: 'native',
    unitKo: '마리',
    unitPronunciationSi: 'මාරි',
    categorySi: 'සතුන්, කුරුල්ලන් සහ මාළු (Animals)',
    ruleSi: 'බල්ලන්, පූසන්, ගවයින්, මාළුන් ඇතුළු සියලුම සතුන් ගණන් කිරීමට යෙදේ.',
    examples: [
      { ko: '고양이 두 마리', pronunciationSi: 'කොයංඉ තු මාරි', meaningSi: 'පූසන් 2ක්' },
      { ko: '생선 세 마리', pronunciationSi: 'සැංසොන් සේ මාරි', meaningSi: 'මාළු 3ක්' },
    ],
  },
  {
    id: 'native_people',
    system: 'native',
    unitKo: '명 / 분',
    unitPronunciationSi: 'ම්යොං / පුන්',
    categorySi: 'පුද්ගලයන් (People: 명 Normal / 분 Polite)',
    ruleSi: 'සාමාන්‍යයෙන් පුද්ගලයන් සඳහා 명 ද, වැඩිහිටියන්/ගුරුවරුන්/ගනුදෙනුකරුවන්ට ගෞරවයෙන් 분 ද යෙදේ.',
    examples: [
      { ko: '학생 다섯 명', pronunciationSi: 'හක්සැං තසොත් ම්යොං', meaningSi: 'සිසුන් 5 දෙනෙක්' },
      { ko: '선생님 두 분', pronunciationSi: 'සොන්සැංනිම් තු පුන්', meaningSi: 'ගුරුතුමන්ලා 2 දෙනෙක් (ගෞරව)' },
    ],
  },
  {
    id: 'native_age',
    system: 'native',
    unitKo: '살',
    unitPronunciationSi: 'සල්',
    categorySi: 'වයස (Age)',
    ruleSi: 'පුද්ගලයෙකුගේ වයස පැවසීමේදී මූලික කොරියානු සංඛ්‍යා + 살 යෙදේ (우දා: 20 = 스무 살).',
    examples: [
      { ko: '스무 살', pronunciationSi: 'සුමු සල්', meaningSi: 'වයස අවුරුදු 20යි' },
      { ko: '서른두 살', pronunciationSi: 'සොරන්දු සල්', meaningSi: 'වයස අවුරුදු 32යි' },
    ],
  },
  {
    id: 'native_frequency',
    system: 'native',
    unitKo: '번',
    unitPronunciationSi: 'පොන්',
    categorySi: 'වාර ගණන (Frequency / Times)',
    ruleSi: 'යම් ක්‍රියාවක් සිදු කළ වාර ගණන (එක් වරක්, දෙවරක්) මූලික සංඛ්‍යා + 번 මගින් කියයි.',
    examples: [
      { ko: '한 번', pronunciationSi: 'හන් පොන්', meaningSi: 'එක් වරක් (Once)' },
      { ko: '세 번', pronunciationSi: 'සේ පොන්', meaningSi: 'තුන් වරක් (Three times)' },
    ],
  },
  {
    id: 'native_houses',
    system: 'native',
    unitKo: '채',
    unitPronunciationSi: 'ඡේ',
    categorySi: 'නිවාස සහ ගොඩනැගිලි (Houses & Buildings)',
    ruleSi: 'නිවාස, ගොඩනැගිලි හෝ නේවාසිකාගාර ගණන් කිරීමට මූලික සංඛ්‍යා + 채 යෙදේ.',
    examples: [
      { ko: '집 한 채', pronunciationSi: 'චිප් හන් ඡේ', meaningSi: 'නිවස 1ක්' },
      { ko: '아파트 두 채', pronunciationSi: 'ආෆාත තු ඡේ', meaningSi: 'මහල් නිවාස 2ක්' },
    ],
  },
];

export const TIME_DIALOGUES = [
  {
    qKo: '지금 몇 시입니까?',
    qSi: 'දැන් වේලාව කීයද? (වැදගත් / ආචාරශීලී ආකාරය)',
    aKo: '오전 아홉 시입니다.',
    aSi: 'පෙරවරු නවයයි.',
  },
  {
    qKo: '지금 몇 시예요?',
    qSi: 'දැන් වේලාව කීයද? (සාමාන්‍ය ආකාරය)',
    aKo: '오후 한 시예요.',
    aSi: 'පස්වරු එකයි.',
  },
  {
    qKo: '수업이 몇 시에 시작해요?',
    qSi: 'පන්තිය කීයටද ආරම්භ වන්නේ?',
    aKo: '오전 여덟 시에 시작해요.',
    aSi: 'පෙරවරු 8:00 ට ආරම්භ වෙනවා.',
  },
  {
    qKo: '몇 시에 회사에 가요?',
    qSi: 'කීයටද ආයතනයට (වැඩට) යන්නේ?',
    aKo: '오전 일곱 시에 가요.',
    aSi: 'පෙරවරු 7:00 ට යනවා.',
  },
  {
    qKo: '사과 몇 개 살 거예요?',
    qSi: 'ඇපල් ගෙඩි කීයක් මිලදී ගන්නවාද?',
    aKo: '사과 네 개하고 오렌지 다섯 개 주세요.',
    aSi: 'ඇපල් 4ක් සහ දොඩම් 5ක් දෙන්න.',
  },
  {
    qKo: '한국어 공부를 몇 개월 했어요?',
    qSi: 'කොරියානු භාෂාව මාස කීයක් ඉගෙන ගත්තාද?',
    aKo: '육 개월 동안 열심히 공부했어요.',
    aSi: 'මාස 6ක් පුරා මහන්සියෙන් ඉගෙන ගත්තා.',
  },
];

// Interactive 0-9999 Sino-Korean Number Builder
export function buildSinoKoreanNumber(num: number): { ko: string; si: string } {
  const n = Math.max(0, Math.min(9999, Math.floor(num)));
  if (n === 0) return { ko: '영 (공)', si: 'යොං / කොං' };
  const digitsKo = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  const digitsSi = ['', 'ඉල්', 'ඊ', 'සම්', 'සා', 'ඕ', 'යුක්', 'ඡිල්', 'ඵල්', 'කු'];

  const th = Math.floor(n / 1000);
  const hu = Math.floor((n % 1000) / 100);
  const te = Math.floor((n % 100) / 10);
  const on = n % 10;

  const koParts: string[] = [];
  const siParts: string[] = [];

  if (th > 0) {
    koParts.push(th === 1 ? '천' : `${digitsKo[th]}천`);
    siParts.push(th === 1 ? 'ඡොන්' : `${digitsSi[th]}-ඡොන්`);
  }
  if (hu > 0) {
    koParts.push(hu === 1 ? '백' : `${digitsKo[hu]}백`);
    siParts.push(hu === 1 ? 'පැක්' : `${digitsSi[hu]}-පැක්`);
  }
  if (te > 0) {
    koParts.push(te === 1 ? '십' : `${digitsKo[te]}십`);
    siParts.push(te === 1 ? 'ශිප්' : `${digitsSi[te]}-ශිප්`);
  }
  if (on > 0) {
    koParts.push(digitsKo[on]);
    siParts.push(digitsSi[on]);
  }

  return { ko: koParts.join(''), si: siParts.join(' ') };
}

// Interactive 1-99 Native Korean Number Builder (with Shortened Counter Form)
export function buildNativeKoreanNumber(num: number): {
  baseKo: string;
  counterKo: string;
  baseSi: string;
  counterSi: string;
} {
  const n = Math.max(1, Math.min(99, Math.floor(num)));
  const tensBaseKo = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];
  const tensBaseSi = ['', 'යොල්', 'සුමුල්', 'සොරන්', 'මාහන්', 'ශ්වින්', 'යේසුන්', 'ඉර්හන්', 'යොදන්', 'ආහන්'];
  const onesBaseKo = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
  const onesCounterKo = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
  const onesBaseSi = ['', 'හනා', 'තුල්', 'සෙත්', 'නෙත්', 'තසොත්', 'යොසොත්', 'ඉල්ගොප්', 'යොදොල්', 'ආහොප්'];
  const onesCounterSi = ['', 'හන්', 'තු', 'සේ', 'නේ', 'තසොත්', 'යොසොත්', 'ඉල්ගොප්', 'යොදොල්', 'ආහොප්'];

  const te = Math.floor(n / 10);
  const on = n % 10;

  if (n === 20) {
    return {
      baseKo: '스물',
      counterKo: '스무',
      baseSi: 'සුමුල්',
      counterSi: 'සුමු',
    };
  }

  const baseKo = `${tensBaseKo[te]}${onesBaseKo[on]}`;
  const counterKo = `${tensBaseKo[te]}${onesCounterKo[on]}`;
  const baseSi = [tensBaseSi[te], onesBaseSi[on]].filter(Boolean).join(' ');
  const counterSi = [tensBaseSi[te], onesCounterSi[on]].filter(Boolean).join(' ');

  return { baseKo, counterKo, baseSi, counterSi };
}

// Deterministic Korean Time Phrase Generator for Interactive Clock Studio
export function buildKoreanTimePhrase(
  hour12: number,
  minute: number,
  period: 'AM' | 'PM' | 'NIGHT'
): { periodKo: string; hourKo: string; minuteKo: string; fullPhrase: string; sinhalaText: string } {
  const safeHour = Math.max(1, Math.min(12, Math.floor(hour12)));
  const safeMin = Math.max(0, Math.min(59, Math.floor(minute)));

  const periodKo = period === 'AM' ? '오전' : period === 'NIGHT' ? '밤' : '오후';
  const periodSi = period === 'AM' ? 'පෙරවරු' : period === 'NIGHT' ? 'රාත්‍රී' : 'පස්වරු';

  const hourRow = KOREAN_NUMBERS_1_TO_12.find((r) => r.num === safeHour) || KOREAN_NUMBERS_1_TO_12[0];
  const hourKo = hourRow.nativeHourForm || `${hourRow.nativeKo} 시`;

  let minuteKo = '';
  if (safeMin > 0) {
    const tens = Math.floor(safeMin / 10);
    const ones = safeMin % 10;
    const sinoDigits = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
    const tensPart = tens === 0 ? '' : tens === 1 ? '십' : `${sinoDigits[tens]}십`;
    const onesPart = ones === 0 ? '' : sinoDigits[ones];
    minuteKo = `${tensPart}${onesPart} 분`;
  }

  const basePhrase = minuteKo ? `${periodKo} ${hourKo} ${minuteKo}` : `${periodKo} ${hourKo}`;
  const ending = minuteKo ? '이에요.' : '예요.';
  const fullPhrase = `${basePhrase}${ending}`;
  const paddedMin = String(safeMin).padStart(2, '0');
  const sinhalaText = `${periodSi} ${safeHour}:${paddedMin}`;

  return { periodKo, hourKo, minuteKo, fullPhrase, sinhalaText };
}

// Comprehensive Time, Sino-Korean, Native Korean & Counter Assignments (28 Questions)
export const TIME_ASSIGNMENTS: BeginnerQuizQuestion[] = [
  {
    id: 'tm_01',
    moduleId: 'time',
    promptSi: 'පැවරුම 1: "පෙරවරු 6:00" යන්න කොරියානු භාෂාවෙන් නිවැරදිව ලියන ආකාරය තෝරන්න.',
    audioText: '오전 여섯 시',
    options: ['오전 여섯 시', '오전 육 시', '오후 여섯 시', '오전 여섯 분'],
    correctIndex: 0,
    explanationSi: 'පැය (시) සඳහා මූලික කොරියානු සංඛ්‍යා භාවිතා වන බැවින් 6 = 여섯 සහ පෙරවරු = 오전 වේ.',
  },
  {
    id: 'tm_02',
    moduleId: 'time',
    promptSi: 'පැවරුම 2: "පෙරවරු 9:30" යන්න නිවැරදිව කොරියානු භාෂාවෙන් කුමක්ද?',
    audioText: '오전 아홉 시 삼십 분',
    options: ['오전 구 시 삼십 분', '오전 아홉 시 삼십 분', '오후 아홉 시 삼십 분', '오전 아홉 시 서른 분'],
    correctIndex: 1,
    explanationSi: 'පැය 9 = 아홉 시 (Native), මිනිත්තු 30 = 삼십 분 (Sino). එබැවින් 오전 아홉 시 삼십 분 වේ.',
  },
  {
    id: 'tm_03',
    moduleId: 'time',
    promptSi: 'පැවරුම 3: "පස්වරු 1:15" යන්න නිවැරදිව තෝරන්න.',
    audioText: '오후 한 시 십오 분',
    options: ['오후 하나 시 십오 분', '오전 한 시 십오 분', '오후 한 시 십오 분', '오후 일 시 십오 분'],
    correctIndex: 2,
    explanationSi: '하나 යන්න පැය සමඟ එන විට "한 시" ලෙස කෙටි වේ. මිනිත්තු 15 = 십오 분.',
  },
  {
    id: 'tm_04',
    moduleId: 'time',
    promptSi: 'පැවරුම 4: "පස්වරු 3:00" යන්න කොරියානු භාෂාවෙන් තෝරන්න.',
    audioText: '오후 세 시',
    options: ['오후 셋 시', '오후 삼 시', '오후 세 시', '오전 세 시'],
    correctIndex: 2,
    explanationSi: '셋 යන්න පැය (시) සමඟ එන විට "세 시" ලෙස කෙටි වේ.',
  },
  {
    id: 'tm_05',
    moduleId: 'time',
    promptSi: 'පැවරුම 5: "රාත්‍රී 10:00" යන්න කොරියානු භාෂාවෙන් තෝරන්න.',
    audioText: '밤 열 시',
    options: ['밤 십 시', '오전 열 시', '밤 열 시', '밤 열 분'],
    correctIndex: 2,
    explanationSi: 'රාත්‍රී = 밤 (හෝ 오후), 10 වන පැය = 열 시.',
  },
  {
    id: 'tm_06',
    moduleId: 'time',
    promptSi: 'පැවරුම 6: "පස්වරු 4:45" යන්න නිවැරදිව කොරියානු භාෂාවෙන් කුමක්ද?',
    audioText: '오후 네 시 사십오 분',
    options: ['오후 넷 시 사십오 분', '오후 네 시 사십오 분', '오후 사 시 사십오 분', '오후 네 시 마흔다섯 분'],
    correctIndex: 1,
    explanationSi: '넷 යන්න පැය සමඟ එන විට "네 시" ලෙස කෙටි වේ. මිනිත්තු 45 = 사십오 분 (Sino).',
  },
  {
    id: 'tm_07',
    moduleId: 'time',
    promptSi: 'පැවරුම 7: "한 시 이십 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '한 시 이십 분',
    audioText: '한 시 이십 분',
    options: ['1:02', '1:20', '2:10', '11:20'],
    correctIndex: 1,
    explanationSi: '한 시 = පැය 1, 이십 분 = මිනිත්තු 20 → 1:20.',
  },
  {
    id: 'tm_08',
    moduleId: 'time',
    promptSi: 'පැවරුම 8: "두 시 삼십 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '두 시 삼십 분',
    audioText: '두 시 삼십 분',
    options: ['2:30', '3:20', '12:30', '2:13'],
    correctIndex: 0,
    explanationSi: '두 시 = පැය 2, 삼십 분 = මිනිත්තු 30 → 2:30.',
  },
  {
    id: 'tm_09',
    moduleId: 'time',
    promptSi: 'පැවරුම 9: "네 시 십오 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '네 시 십오 분',
    audioText: '네 시 십오 분',
    options: ['3:15', '4:50', '4:15', '5:14'],
    correctIndex: 2,
    explanationSi: '네 시 = පැය 4, 십오 분 = මිනිත්තු 15 → 4:15.',
  },
  {
    id: 'tm_10',
    moduleId: 'time',
    promptSi: 'පැවරුම 10: "여섯 시 사십 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '여섯 시 사십 분',
    audioText: '여섯 시 사십 분',
    options: ['6:14', '6:40', '7:40', '5:40'],
    correctIndex: 1,
    explanationSi: '여섯 시 = පැය 6, 사십 분 = මිනිත්තු 40 → 6:40.',
  },
  {
    id: 'tm_11',
    moduleId: 'time',
    promptSi: 'පැවරුම 11: "열한 시 오 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '열한 시 오 분',
    audioText: '열한 시 오 분',
    options: ['11:50', '10:05', '11:05', '12:05'],
    correctIndex: 2,
    explanationSi: '열한 시 = පැය 11, 오 분 = මිනිත්තු 5 → 11:05.',
  },
  {
    id: 'tm_12',
    moduleId: 'time',
    promptSi: 'පැවරුම 12: "열두 시 오십 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '열두 시 오십 분',
    audioText: '열두 시 오십 분',
    options: ['12:05', '12:50', '10:50', '2:50'],
    correctIndex: 1,
    explanationSi: '열두 시 = පැය 12, 오십 분 = මිනිත්තු 50 → 12:50.',
  },
  {
    id: 'tm_13',
    moduleId: 'time',
    promptSi: 'සයිනෝ ඒකක පැවරුම: ජූනි (6 වන මාසය) සහ ඔක්තෝබර් (10 වන මාසය) කොරියානු භාෂාවෙන් නිවැරදිව ලියන්නේ කෙසේද?',
    audioText: '유월, 시월',
    options: ['육월, 십월', '유월, 시월', '여섯월, 열월', '유월, 십월'],
    correctIndex: 1,
    explanationSi: 'මාස 12 නම් කිරීමේදී 6 වන මාසය 유월 (යුවොල්) ලෙසත් 10 වන මාසය 시월 (ශිවොල්) ලෙසත් ㄱ/ㅂ හැලී ලියවේ.',
  },
  {
    id: 'tm_14',
    moduleId: 'time',
    promptSi: 'සයිනෝ ඒකක පැවරුම: "මාස 3ක්" සහ "මහල් 4ක් (4 වන මහල)" කොරියානු භාෂාවෙන් කුමක්ද?',
    audioText: '삼 개월, 사 층',
    options: ['세 개월, 네 층', '삼 개월, 사 층', '삼 월, 네 층', '세 개월, 사 층'],
    correctIndex: 1,
    explanationSi: 'මාස ගණන (개월) සහ ගොඩනැගිලි මහල් (층) සඳහා සයිනෝ කොරියානු සංඛ්‍යා (삼, 사) භාවිතා වේ.',
  },
  {
    id: 'tm_15',
    moduleId: 'time',
    promptSi: 'සයිනෝ ඒකක පැවරුම: "කිලෝග්‍රෑම් 5 (5 kg)" සහ "ලීටර් 2 (2 L)" සඳහා යෙදෙන නිවැරදි සංඛ්‍යා මොනවාද?',
    audioText: '오 킬로그램, 이 리터',
    options: ['다섯 킬로그램, 두 리터', '오 킬로그램, 이 리터', '다섯 킬로그램, 이 리터', '오 킬로그램, 둘 리터'],
    correctIndex: 1,
    explanationSi: 'බර (킬로그램), දිග (미터), පරිමාව (리터) යන මිනුම් ඒකක සියල්ලටම සයිනෝ සංඛ්‍යා යෙදේ.',
  },
  {
    id: 'tm_16',
    moduleId: 'time',
    promptSi: 'සයිනෝ ඒකක පැවරුම: "වොන් 10,000" සහ "උමං දුම්රිය මාර්ග අංක 2 (Line 2)" කොරියානු භාෂාවෙන් කුමක්ද?',
    audioText: '만 원, 이 호선',
    options: ['천 원, 두 호선', '만 원, 이 호선', '십만 원, 이 호선', '만 원, 두 호선'],
    correctIndex: 1,
    explanationSi: '10,000 = 만 (මන්), මුදල් = 만 원. උමං දුම්රිය මාර්ග අංක (호선) සඳහාද සයිනෝ සංඛ්‍යා (이 호선) යෙදේ.',
  },
  {
    id: 'tm_17',
    moduleId: 'time',
    promptSi: 'සයිනෝ ඒකක පැවරුම: අවන්හලකදී "දෙදෙනෙකුට සෑහෙන ආහාර කොටස් 2ක් (2 servings)" ඉල්ලන්නේ කෙසේද?',
    audioText: '이 인분 주세요',
    options: ['두 인분 주세요', '이 인분 주세요', '두 명분 주세요', '이 개 주세요'],
    correctIndex: 1,
    explanationSi: 'ආහාර කොටස් ඒකකය වන 인분 සමඟ සයිනෝ සංඛ්‍යා (일 인분, 이 인분, 삼 인분) භාවිතා වේ.',
  },
  {
    id: 'tm_18',
    moduleId: 'time',
    promptSi: 'සයිනෝ ඒකක පැවරුම: "2026 වර්ෂය මැයි 15 වැනිදා" කියවන විට වර්ෂය, මාසය සහ දිනය සඳහා යෙදෙන ක්‍රමය කුමක්ද?',
    audioText: '이천이십육 년 오 월 십오 일',
    options: ['මූලික සංඛ්‍යා', 'සයිනෝ සංඛ්‍යා (년 · 월 · 일)', 'දෙකම මිශ්‍රව', 'වර්ෂයට පමණක් සයිනෝ'],
    correctIndex: 1,
    explanationSi: 'වර්ෂය (년), මාසය (월), දිනය (일), සතිය (주) යන සියල්ලටම සයිනෝ සංඛ්‍යා (일, 이, 삼...) යෙදේ.',
  },
  {
    id: 'tm_19',
    moduleId: 'time',
    promptSi: 'මූලික කොරියානු ඒකක පැවරුම: "පැය 3ක් (කාලසීමාව)" සහ "ඇපල් ගෙඩි 4ක්" කියන නිවැරදි ආකාරය කුමක්ද?',
    audioText: '세 시간, 사과 네 개',
    options: ['삼 시간, 사과 사 개', '세 시간, 사과 네 개', '셋 시간, 사과 넷 개', '세 시, 사과 네 명'],
    correctIndex: 1,
    explanationSi: 'පැය ගණන (시간) සහ භාණ්ඩ (개) සඳහා මූලික කොරියානු සංඛ්‍යා (한, 두, 세, 네) කෙටි වී යෙදේ.',
  },
  {
    id: 'tm_20',
    moduleId: 'time',
    promptSi: 'මූලික කොරියානු ඒකක පැවරුම: "කාර් 2ක් (වාහන)" සහ "වතුර බෝතල් 1ක්" නිවැරදිව ලියන ආකාරය තෝරන්න.',
    audioText: '자동차 두 대, 물 한 병',
    options: ['자동차 이 대, 물 일 병', '자동차 두 대, 물 한 병', '자동차 둘 개, 물 하나 잔', '자동차 두 마리, 물 한 장'],
    correctIndex: 1,
    explanationSi: 'වාහන/යන්ත්‍ර සඳහා 대 (තු දේ = 두 대) ද, බෝතල් සඳහා 병 (හන් ප්යොං = 한 병) ද යෙදේ.',
  },
  {
    id: 'tm_21',
    moduleId: 'time',
    promptSi: 'මූලික කොරියානු ඒකක පැවරුම: "කෝපි කෝප්ප 3ක්" සහ "ටිකට්පත් 2ක් (කොළ)" සඳහා යෙදෙන ඒකක මොනවාද?',
    audioText: '커피 세 잔, 표 두 장',
    options: ['커피 세 병, 표 두 권', '커피 세 잔, 표 두 장', '커피 삼 잔, 표 이 장', '커피 세 개, 표 두 대'],
    correctIndex: 1,
    explanationSi: 'කෝප්ප සඳහා 잔 ද, කොළ/ටිකට්පත් සඳහා 장 ද මූලික සංඛ්‍යා සමඟ යෙදේ.',
  },
  {
    id: 'tm_22',
    moduleId: 'time',
    promptSi: 'මූලික කොරියානු ඒකක පැවරුම: "පොත් 5ක්", "සපත්තු යුගල 1ක්" සහ "පූසන් 2ක්" නිවැරදිව ගැලපෙන්නේ කුමන පිළිතුරද?',
    audioText: '책 다섯 권, 신발 한 켤레, 고양이 두 마리',
    options: [
      '책 오 권, 신발 일 켤레, 고양이 이 마리',
      '책 다섯 권, 신발 한 켤레, 고양이 두 마리',
      '책 다섯 장, 신발 한 개, 고양이 두 명',
      '책 오 권, 신발 한 켤레, 고양이 둘 마리',
    ],
    correctIndex: 1,
    explanationSi: 'පොත් = 권, යුගල (සපත්තු/මේස්) = 켤레, සතුන් = 마리 යන ඒකක සියල්ලම මූලික කොරියානු සංඛ්‍යා සමඟ යෙදේ.',
  },
  {
    id: 'tm_23',
    moduleId: 'time',
    promptSi: 'මූලික කොරියානු ඒකක පැවරුම: වැඩිහිටියෙකු හෝ ගුරුවරයෙකු ගෞරවයෙන් ගණන් කිරීමේදී යොදන ඒකකය කුමක්ද?',
    audioText: '선생님 두 분',
    options: ['명 (ම්යොං)', '마리 (මාරි)', '분 (පුන්)', '개 (කේ)'],
    correctIndex: 2,
    explanationSi: 'සාමාන්‍යයෙන් පුද්ගලයන් සඳහා 명 යෙදෙන අතර වැඩිහිටියන්/ගුරුවරුන් සඳහා ගෞරවාර්ථයෙන් 분 (두 분) යෙදේ.',
  },
  {
    id: 'tm_24',
    moduleId: 'time',
    promptSi: 'මූලික කොරියානු ඒකක පැවරුම: වයස අවුරුදු 20 ("스무 살") හෝ භාණ්ඩ 20ක් ("스무 개") කීමේදී 20 වෙනස් වන්නේ කෙසේද?',
    audioText: '스무 살, 스무 개',
    options: ['이십 살, 이십 개', '스물 살, 스물 개', '스무 살, 스무 개', '서른 살, 서른 개'],
    correctIndex: 2,
    explanationSi: 'මූලික සංඛ්‍යා වල 20 (스물) පිටුපසින් ඒකකයක් (살, 개, 명) පැමිණෙන විට ㄹ හැලී "스무" බවට පත්වේ.',
  },
  {
    id: 'tm_25',
    moduleId: 'time',
    promptSi: 'සංඛ්‍යා වෙනස හඳුනාගන්න: "ඉහළ මහල් අංක (층)" සහ "නිවාස ගණන (채)" සඳහා යෙදෙන ක්‍රම දෙක කුමක්ද?',
    options: [
      'දෙකටම මූලික සංඛ්‍යා',
      'දෙකටම සයිනෝ සංඛ්‍යා',
      '층 සඳහා සයිනෝ (삼 층), 채 සඳහා මූලික (세 채)',
      '층 සඳහා මූලික (세 층), 채 සඳහා සයිනෝ (삼 채)',
    ],
    correctIndex: 2,
    explanationSi: 'මහල් (층) සඳහා සයිනෝ සංඛ්‍යා (일 층, 이 층, 삼 층) ද, නිවාස ගණන (채) සඳහා මූලික සංඛ්‍යා (한 채, 두 채) ද යෙදේ.',
  },
  {
    id: 'tm_26',
    moduleId: 'time',
    promptSi: 'සංඛ්‍යා වෙනස හඳුනාගන්න: "පන්ති අංක 2 / ප්‍රශ්න අංක 2 (이 번)" සහ "දෙවරක් (두 번)" අතර වෙනස කුමක්ද?',
    audioText: '이 번, 두 번',
    options: [
      'දෙකේම තේරුම සමානයි',
      '이 번 = අංක 2 (සයිනෝ), 두 번 = දෙවරක් / වාර 2ක් (මූලික)',
      '이 번 = වාර 2ක්, 두 번 = අංක 2',
      '이 번 සඳහා මූලික සංඛ්‍යා යෙදේ',
    ],
    correctIndex: 1,
    explanationSi: '번 සමඟ සයිනෝ සංඛ්‍යා (일 번, 이 번) එන විට "අංක" ද, මූලික සංඛ්‍යා (한 번, 두 번) එන විට "වාර ගණන" ද අදහස් වේ.',
  },
  {
    id: 'tm_27',
    moduleId: 'time',
    promptSi: 'විශාල සංඛ්‍යා පැවරුම: කොරියානු භාෂාවෙන් 100,000 (ලක්ෂ 1) හඳුන්වන නිවැරදි ආකාරය කුමක්ද?',
    audioText: '십만',
    options: ['백천 (පැක්ඡොන්)', '십만 (ශිම්මන්)', '만 (මන්)', '백만 (පැංමන්)'],
    correctIndex: 1,
    explanationSi: 'කොරියානු භාෂාවේදී 10,000 = 만 (මන්) වේ. එබැවින් 100,000 (10 × 10,000) = 십만 (ශිම්මන්) වේ.',
  },
  {
    id: 'tm_28',
    moduleId: 'time',
    promptSi: 'EPS-TOPIK වාක්‍ය පැවරුම: "කොරියානු පොත් 3ක් සහ පැන්සල් 5ක් මිලදී ගත්තා" යන්න නිවැරදිව තෝරන්න.',
    audioText: '한국어 책 세 권하고 연필 다섯 자루를 샀어요',
    options: [
      '한국어 책 삼 권하고 연필 오 개를 샀어요.',
      '한국어 책 세 권하고 연필 다섯 개를 샀어요.',
      '한국어 책 세 장하고 연필 다섯 병을 샀어요.',
      '한국어 책 셋 권하고 연필 오 분을 샀어요.',
    ],
    correctIndex: 1,
    explanationSi: 'පොත් 3 = 세 권 (මූලික), දේවල් 5 = 다섯 개 (මූලික).',
  },
];
