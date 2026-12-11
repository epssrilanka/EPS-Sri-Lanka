// Beginner Korean Self-Study: Hangul Alphabet, Syllable Synthesis Matrices & Batcheem Rules
// Derived cleanly in Unicode Sinhala from foundational PDFs:
// 1. අක්ෂර නිර්මාණය (Syllable creation: 14 Basic Consonants × 10 Basic Vowels)
// 2. සංයුක්ත ස්වර alphabet (14 Basic Consonants × 11 Compound Vowels)
// 3. සංයුක්ත ව්‍යංජන alphabet (5 Double Consonants × 10 Basic Vowels)
// 4. සංයුක්ත ස්වර 2 (5 Double Consonants × 11 Compound Vowels)

export interface JamoItem {
  char: string;
  nameSi: string;
  soundSi: string;
  romanized: string;
  type: 'basic_vowel' | 'compound_vowel' | 'basic_consonant' | 'double_consonant';
  tipSi: string;
  sampleWordKo: string;
  sampleWordSi: string;
}

export const BASIC_VOWELS: JamoItem[] = [
  {
    char: 'ㅏ',
    nameSi: 'ආ (a)',
    soundSi: 'ආ',
    romanized: 'a',
    type: 'basic_vowel',
    tipSi: 'සිරස් රේඛාවට දකුණු පසින් කෙටි ඉරක් ඇත. මුඛය හොඳින් ඇර "ආ" ලෙස උච්චාරණය කරන්න.',
    sampleWordKo: '아이',
    sampleWordSi: 'ළමයා (ආ-ඉ)',
  },
  {
    char: 'ㅑ',
    nameSi: 'යා (ya)',
    soundSi: 'යා',
    romanized: 'ya',
    type: 'basic_vowel',
    tipSi: 'ㅏ අකුරට කෙටි ඉරක් එක්වීමෙන් "ය්" හඬ එකතු වේ (යා).',
    sampleWordKo: '야구',
    sampleWordSi: 'බේස්බෝල් (යා-ගු)',
  },
  {
    char: 'ㅓ',
    nameSi: 'ඔ (eo)',
    soundSi: 'ඔ',
    romanized: 'eo',
    type: 'basic_vowel',
    tipSi: 'සිරස් රේඛාවට වම් පසින් කෙටි ඉර ඇත. තොල් රවුම් නොකර ගැඹුරු "ඔ" හඬින් කියන්න.',
    sampleWordKo: '어머니',
    sampleWordSi: 'අම්මා (ඔ-මො-නි)',
  },
  {
    char: 'ㅕ',
    nameSi: 'යො (yeo)',
    soundSi: 'යො',
    romanized: 'yeo',
    type: 'basic_vowel',
    tipSi: 'ㅓ අකුරට තවත් කෙටි ඉරක් එක්වී "යො" හඬ ලබා දේ.',
    sampleWordKo: '여자',
    sampleWordSi: 'කාන්තාව (යො-ජා)',
  },
  {
    char: 'ㅗ',
    nameSi: 'ඕ (o)',
    soundSi: 'ඕ',
    romanized: 'o',
    type: 'basic_vowel',
    tipSi: 'තිරස් රේඛාවට ඉහළින් කෙටි ඉර ඇත. තොල් රවුම් කර "ඕ" ලෙස උච්චාරණය කරන්න.',
    sampleWordKo: '오이',
    sampleWordSi: 'පිපිඤ්ඤා (ඕ-ඉ)',
  },
  {
    char: 'ㅛ',
    nameSi: 'යෝ (yo)',
    soundSi: 'යෝ',
    romanized: 'yo',
    type: 'basic_vowel',
    tipSi: 'ㅗ අකුරට කෙටි ඉරක් එක්වීමෙන් "යෝ" හඬ සෑදේ.',
    sampleWordKo: '요리',
    sampleWordSi: 'ඉවුම් පිහුම් (යෝ-රි)',
  },
  {
    char: 'ㅜ',
    nameSi: 'උ (u)',
    soundSi: 'උ',
    romanized: 'u',
    type: 'basic_vowel',
    tipSi: 'තිරස් රේඛාවට පහළින් කෙටි ඉර ඇත. තොල් ඉදිරියට දික්කර "උ" ලෙස කියන්න.',
    sampleWordKo: '우유',
    sampleWordSi: 'කිරි (උ-යු)',
  },
  {
    char: 'ㅠ',
    nameSi: 'යු (yu)',
    soundSi: 'යු',
    romanized: 'yu',
    type: 'basic_vowel',
    tipSi: 'ㅜ අකුරට කෙටි ඉරක් එක්වීමෙන් "යු" හඬ ලැබේ.',
    sampleWordKo: '유리',
    sampleWordSi: 'වීදුරු (යු-රි)',
  },
  {
    char: 'ㅡ',
    nameSi: 'අ / උ (eu)',
    soundSi: 'අ',
    romanized: 'eu',
    type: 'basic_vowel',
    tipSi: 'තනි තිරස් රේඛාවකි. තොල් රවුම් නොකර දත් අතරින් මෘදු "අ/උ" අතර හඬක් පිටකරන්න.',
    sampleWordKo: '으르다',
    sampleWordSi: 'තර්ජනය කරනවා',
  },
  {
    char: 'ㅣ',
    nameSi: 'ඉ (i)',
    soundSi: 'ඉ',
    romanized: 'i',
    type: 'basic_vowel',
    tipSi: 'තනි සිරස් රේඛාවකි. සිනහවෙන ආකාරයෙන් තොල් දෙපසට ඇද "ඉ" ලෙස කියන්න.',
    sampleWordKo: '이름',
    sampleWordSi: 'නම (ඉ-රම්)',
  },
];

export const COMPOUND_VOWELS: JamoItem[] = [
  {
    char: 'ㅐ',
    nameSi: 'ඇ / එ (ae)',
    soundSi: 'ඇ',
    romanized: 'ae',
    type: 'compound_vowel',
    tipSi: 'ㅏ + ㅣ එකතු වී සෑදේ. මුඛය මදක් වැඩිපුර ඇර "ඇ/එ" ලෙස කියන්න.',
    sampleWordKo: '개',
    sampleWordSi: 'බල්ලා (කෑ)',
  },
  {
    char: 'ㅒ',
    nameSi: 'යැ / යෙ (yae)',
    soundSi: 'යැ',
    romanized: 'yae',
    type: 'compound_vowel',
    tipSi: 'ㅑ + ㅣ එකතු වී "යැ" හඬ සෑදේ.',
    sampleWordKo: '얘기',
    sampleWordSi: 'කතාව (යැ-ගි)',
  },
  {
    char: 'ㅔ',
    nameSi: 'ඒ (e)',
    soundSi: 'ඒ',
    romanized: 'e',
    type: 'compound_vowel',
    tipSi: 'ㅓ + ㅣ එකතු වී සෑදේ. පැහැදිලි "ඒ/එ" ශබ්දයකි.',
    sampleWordKo: '세수',
    sampleWordSi: 'මුහුණ සේදීම (සේ-සු)',
  },
  {
    char: 'ㅖ',
    nameSi: 'යේ (ye)',
    soundSi: 'යේ',
    romanized: 'ye',
    type: 'compound_vowel',
    tipSi: 'ㅕ + ㅣ එකතු වී "යේ" හඬ සෑදේ.',
    sampleWordKo: '예',
    sampleWordSi: 'ඔව් (යේ)',
  },
  {
    char: 'ㅘ',
    nameSi: 'වා (wa)',
    soundSi: 'වා',
    romanized: 'wa',
    type: 'compound_vowel',
    tipSi: 'ㅗ + ㅏ වේගයෙන් එකට කියවීමෙන් "වා" සෑදේ.',
    sampleWordKo: '과일',
    sampleWordSi: 'පළතුරු (ක්වා-ඉල්)',
  },
  {
    char: 'ㅙ',
    nameSi: 'වැ / වෙ (wae)',
    soundSi: 'වැ',
    romanized: 'wae',
    type: 'compound_vowel',
    tipSi: 'ㅗ + ㅐ එකතු වී "වැ / වෙ" ලෙස උච්චාරණය වේ.',
    sampleWordKo: '왜',
    sampleWordSi: 'ඇයි (වැ)',
  },
  {
    char: 'ㅚ',
    nameSi: 'වේ (oe)',
    soundSi: 'වේ',
    romanized: 'oe',
    type: 'compound_vowel',
    tipSi: 'ㅗ + ㅣ එකතු වී "වේ" ශබ්දය ලබා දේ (උදා: 회사 - වෙ-සා).',
    sampleWordKo: '회사',
    sampleWordSi: 'සමාගම / ආයතනය (හ්වේ-සා)',
  },
  {
    char: 'ㅝ',
    nameSi: 'වො (wo)',
    soundSi: 'වො',
    romanized: 'wo',
    type: 'compound_vowel',
    tipSi: 'ㅜ + ㅓ වේගයෙන් එකට කියවීමෙන් "වො" සෑදේ.',
    sampleWordKo: '원',
    sampleWordSi: 'වොන් (කොරියානු මුදල)',
  },
  {
    char: 'ㅞ',
    nameSi: 'වේ (we)',
    soundSi: 'වේ',
    romanized: 'we',
    type: 'compound_vowel',
    tipSi: 'ㅜ + ㅔ එකතු වී "වේ" ශබ්දය සෑදේ.',
    sampleWordKo: '웨이터',
    sampleWordSi: 'වේටර් (වේ-ඉ-තො)',
  },
  {
    char: 'ㅟ',
    nameSi: 'වි (wi)',
    soundSi: 'වි',
    romanized: 'wi',
    type: 'compound_vowel',
    tipSi: 'ㅜ + ㅣ එකතු වී "වි" හඬ සෑදේ.',
    sampleWordKo: '위',
    sampleWordSi: 'ඉහළ (වි)',
  },
  {
    char: 'ㅢ',
    nameSi: 'උයි / ඉ (ui)',
    soundSi: 'උයි',
    romanized: 'ui',
    type: 'compound_vowel',
    tipSi: 'ㅡ + ㅣ එකතු වී සෑදේ. වචනය ආරම්භයේ "උයි" ලෙසත් සම්බන්ධක පදයක් ලෙස "එ" ලෙසත් කියවේ.',
    sampleWordKo: '의사',
    sampleWordSi: 'වෛද්‍යවරයා (උයි-සා)',
  },
];

export const BASIC_CONSONANTS: JamoItem[] = [
  {
    char: 'ㄱ',
    nameSi: 'ගියොක් (g / k)',
    soundSi: 'ක් / ග්',
    romanized: 'g/k',
    type: 'basic_consonant',
    tipSi: 'වචනය ආරම්භයේ "ක" (හුස්ම අඩු) වගේත්, මැද "ග" ලෙසත්, හල් වීමේදී "ක්" ලෙසත් උච්චාරණය වේ.',
    sampleWordKo: '가구',
    sampleWordSi: 'ගෘහ භාණ්ඩ (කා-ගු)',
  },
  {
    char: 'ㄴ',
    nameSi: 'නියුන් (n)',
    soundSi: 'න්',
    romanized: 'n',
    type: 'basic_consonant',
    tipSi: 'දිව උඩු තල්ලේ දත් පිටුපස තබා "න්" ලෙස උච්චාරණය කරන්න.',
    sampleWordKo: '나라',
    sampleWordSi: 'රට (නා-රා)',
  },
  {
    char: 'ㄷ',
    nameSi: 'දිගුත් (d / t)',
    soundSi: 'ත් / ද්',
    romanized: 'd/t',
    type: 'basic_consonant',
    tipSi: 'ආරම්භයේ මෘදු "ත/ද" ලෙසත්, වචන මැද "ද" ලෙසත්, හල් වීමේදී "ත්" ලෙසත් කියවේ.',
    sampleWordKo: '다리',
    sampleWordSi: 'පාලම / කකුල (තා-රි)',
  },
  {
    char: 'ㄹ',
    nameSi: 'රියුල් (r / l)',
    soundSi: 'ල් / ර්',
    romanized: 'r/l',
    type: 'basic_consonant',
    tipSi: 'ස්වර දෙකක් අතර "ර" (r) ලෙසත්, හල් අකුරක් (받침) වූ විට "ල්" (l) ලෙසත් ශබ්ද වේ.',
    sampleWordKo: '라디오',
    sampleWordSi: 'රේඩියෝව (රා-දි-ඕ)',
  },
  {
    char: 'ㅁ',
    nameSi: 'මියුම් (m)',
    soundSi: 'ම්',
    romanized: 'm',
    type: 'basic_consonant',
    tipSi: 'කොටුවක හැඩය ඇති අතර තොල් දෙක වසා "ම්" ලෙස කියවේ.',
    sampleWordKo: '모자',
    sampleWordSi: 'තොප්පිය (මෝ-ජා)',
  },
  {
    char: 'ㅂ',
    nameSi: 'බියුප් (b / p)',
    soundSi: 'ප් / බ්',
    romanized: 'b/p',
    type: 'basic_consonant',
    tipSi: 'වචන ආරම්භයේ මෘදු "ප/බ" ලෙසත්, මැද "බ" ලෙසත්, හල් වීමේදී "ප්" ලෙසත් ශබ්ද වේ.',
    sampleWordKo: '바다',
    sampleWordSi: 'මුහුද (පා-දා)',
  },
  {
    char: 'ㅅ',
    nameSi: 'සියොත් (s / sh)',
    soundSi: 'ස්',
    romanized: 's',
    type: 'basic_consonant',
    tipSi: 'සාමාන්‍යයෙන් "ස්" වේ. ㅣ, ㅑ, ㅕ, ㅛ, ㅠ සමඟ "ශ්" (sh) හඬ ගනී. හල් වූ විට "ත්" වේ.',
    sampleWordKo: '사과',
    sampleWordSi: 'ඇපල් / සමාව (සා-ග්වා)',
  },
  {
    char: 'ㅇ',
    nameSi: 'ඉයුං (- / ng)',
    soundSi: 'නිහඬ / ං',
    romanized: '-/ng',
    type: 'basic_consonant',
    tipSi: 'ආරම්භයේ ඇති විට කිසිදු ශබ්දයක් නැත (ස්වරයේ ශබ්දය පමණි). හල් වූ විට "ං" (ng) ලෙස කියවේ.',
    sampleWordKo: '아기',
    sampleWordSi: 'බබා (ආ-ගි)',
  },
  {
    char: 'ㅈ',
    nameSi: 'ජියුත් (j)',
    soundSi: 'ජ් / ච්',
    romanized: 'j',
    type: 'basic_consonant',
    tipSi: 'ආරම්භයේ මෘදු "ච/ජ" ලෙසත්, මැද "ජ" ලෙසත්, හල් වීමේදී "ත්" ලෙසත් කියවේ.',
    sampleWordKo: '지도',
    sampleWordSi: 'සිතියම (චි-දෝ)',
  },
  {
    char: 'ㅊ',
    nameSi: 'චියුත් (ch)',
    soundSi: 'ච් (මහාප්‍රාණ)',
    romanized: 'ch',
    type: 'basic_consonant',
    tipSi: 'ㅈ අකුරට ඉහළින් රේඛාවක් එක් වී සෑදේ. හුස්ම වැඩිපුර පිටකර "ඡ් / ච්" ලෙස කියන්න.',
    sampleWordKo: '차',
    sampleWordSi: 'තේ / වාහනය (ඡා)',
  },
  {
    char: 'ㅋ',
    nameSi: 'කියුක් (k)',
    soundSi: 'ඛ් (මහාප්‍රාණ)',
    romanized: 'k',
    type: 'basic_consonant',
    tipSi: 'ㄱ අකුරට මැද රේඛාවක් එක් වී සෑදේ. තද හුස්ම සමඟ "ඛ් / ක්" ලෙස කියන්න.',
    sampleWordKo: '커피',
    sampleWordSi: 'කෝපි (ඛො-පි)',
  },
  {
    char: 'ㅌ',
    nameSi: 'තියුත් (t)',
    soundSi: 'ථ් (මහාප්‍රාණ)',
    romanized: 't',
    type: 'basic_consonant',
    tipSi: 'ㄷ අකුරට මැද රේඛාවක් එක් වී සෑදේ. හුස්ම සමඟ "ථ් / ත" ලෙස උච්චාරණය කරන්න.',
    sampleWordKo: '토마토',
    sampleWordSi: 'තක්කාලි (තෝ-මා-තෝ)',
  },
  {
    char: 'ㅍ',
    nameSi: 'පියුප් (p)',
    soundSi: 'ඵ් (මහාප්‍රාණ)',
    romanized: 'p',
    type: 'basic_consonant',
    tipSi: 'තොල් තදින් වසා හුස්ම පිටකරමින් "ඵ් / ප්" ලෙස උච්චාරණය කරන්න.',
    sampleWordKo: '포도',
    sampleWordSi: 'මිදි (පෝ-දෝ)',
  },
  {
    char: 'ㅎ',
    nameSi: 'හියුත් (h)',
    soundSi: 'හ්',
    romanized: 'h',
    type: 'basic_consonant',
    tipSi: 'උගුරෙන් පිටවන "හ්" ශබ්දයයි.',
    sampleWordKo: '하늘',
    sampleWordSi: 'අහස (හා-නල්)',
  },
];

export const DOUBLE_CONSONANTS: JamoItem[] = [
  {
    char: 'ㄲ',
    nameSi: 'සංගියොක් (kk)',
    soundSi: 'ක්ක්',
    romanized: 'kk',
    type: 'double_consonant',
    tipSi: 'හුස්ම පිට නොකර තදින් උච්චාරණය කරන "ක්ක" ශබ්දයයි.',
    sampleWordKo: '꼬리',
    sampleWordSi: 'වලිගය (ක්කෝ-රි)',
  },
  {
    char: 'ㄸ',
    nameSi: 'සංදිගුත් (tt)',
    soundSi: 'ත්ත්',
    romanized: 'tt',
    type: 'double_consonant',
    tipSi: 'හුස්ම පිට නොකර දිව තදින් තබා "ත්ත" ලෙස කියන්න.',
    sampleWordKo: '딸기',
    sampleWordSi: 'ස්ට්‍රෝබෙරි (ත්තල්-ගි)',
  },
  {
    char: 'ㅃ',
    nameSi: 'සංබියුප් (pp)',
    soundSi: 'ප්ප්',
    romanized: 'pp',
    type: 'double_consonant',
    tipSi: 'තොල් දෙක තදින් වසා "ප්ප" ලෙස ශබ්ද කරන්න.',
    sampleWordKo: '빵',
    sampleWordSi: 'පාන් (ප්පං)',
  },
  {
    char: 'ㅆ',
    nameSi: 'සංසියොත් (ss)',
    soundSi: 'ස්ස්',
    romanized: 'ss',
    type: 'double_consonant',
    tipSi: 'දත් අතරින් තියුණු හා තද "ස්ස" ශබ්දයක් පිට කරන්න.',
    sampleWordKo: '쓰기',
    sampleWordSi: 'ලිවීම (ස්ස-ගි)',
  },
  {
    char: 'ㅉ',
    nameSi: 'සංජියුත් (jj)',
    soundSi: 'ච්ච්',
    romanized: 'jj',
    type: 'double_consonant',
    tipSi: 'හුස්ම පිට නොකර තදින් "ච්ච / ජ්ජ" ලෙස කියන්න.',
    sampleWordKo: '찌개',
    sampleWordSi: 'කොරියානු ස්ටූ (ච්චි-ගැ)',
  },
];

// Hangul Unicode syllable composition arrays (exact standard Jamo order)
const UNICODE_INITIALS = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const;

const UNICODE_VOWELS = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ',
  'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
] as const;

const UNICODE_FINALS = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ',
  'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const;

export function composeHangulSyllable(initial: string, vowel: string, finalJamo = ''): string {
  const iIdx = UNICODE_INITIALS.indexOf(initial as (typeof UNICODE_INITIALS)[number]);
  const vIdx = UNICODE_VOWELS.indexOf(vowel as (typeof UNICODE_VOWELS)[number]);
  const fIdx = UNICODE_FINALS.indexOf(finalJamo as (typeof UNICODE_FINALS)[number]);
  if (iIdx === -1 || vIdx === -1 || fIdx === -1) return '';
  return String.fromCharCode(0xac00 + iIdx * 588 + vIdx * 28 + fIdx);
}

// Clean Unicode Sinhala mapping for consonant onset + vowel (matching foundational PDFs #2-#5)
const ONSET_SYLLABLE_PREFIX: Record<string, string> = {
  ㄱ: 'ක',
  ㄲ: 'ක්ක',
  ㄴ: 'න',
  ㄷ: 'ත',
  ㄸ: 'ත්ත',
  ㄹ: 'ර',
  ㅁ: 'ම',
  ㅂ: 'ප',
  ㅃ: 'ප්ප',
  ㅅ: 'ස',
  ㅆ: 'ස්ස',
  ㅇ: '',
  ㅈ: 'ච',
  ㅉ: 'ච්ච',
  ㅊ: 'ඡ',
  ㅋ: 'ඛ',
  ㅌ: 'ථ',
  ㅍ: 'ඵ',
  ㅎ: 'හ',
};

const VOWEL_SUFFIX_FOR_CONSONANT: Record<string, string> = {
  ㅏ: 'ා',
  ㅑ: '්‍යා',
  ㅓ: 'ො',
  ㅕ: '්‍යො',
  ㅗ: 'ෝ',
  ㅛ: '්‍යෝ',
  ㅜ: 'ු',
  ㅠ: '්‍යු',
  ㅡ: '්', // softened for basic consonant+ㅡ
  ㅣ: 'ි',
  ㅐ: 'ැ',
  ㅒ: '්‍යැ',
  ㅔ: 'ේ',
  ㅖ: '්‍යෙ',
  ㅘ: '්වා',
  ㅙ: '්වැ',
  ㅚ: '්වේ',
  ㅝ: '්වො',
  ㅞ: '්වේ',
  ㅟ: '්වි',
  ㅢ: 'ුයි',
};

const STANDALONE_VOWEL_READING: Record<string, string> = {
  ㅏ: 'ආ',
  ㅑ: 'යා',
  ㅓ: 'ඔ',
  ㅕ: 'යො',
  ㅗ: 'ඕ',
  ㅛ: 'යෝ',
  ㅜ: 'උ',
  ㅠ: 'යු',
  ㅡ: 'අ',
  ㅣ: 'ඉ',
  ㅐ: 'ඇ',
  ㅒ: 'යැ',
  ㅔ: 'ඒ',
  ㅖ: 'යේ',
  ㅘ: 'වා',
  ㅙ: 'වැ',
  ㅚ: 'වේ',
  ㅝ: 'වො',
  ㅞ: 'වේ',
  ㅟ: 'වි',
  ㅢ: 'උයි',
};

const SPECIAL_MATRIX_READINGS: Record<string, string> = {
  가: 'කා', 거: 'කො', 고: 'කෝ', 구: 'කු', 그: 'ක', 기: 'කි',
  나: 'නා', 너: 'නො', 노: 'නෝ', 누: 'නු', 느: 'න', 니: 'නි',
  다: 'තා', 더: 'තො', 도: 'තෝ', 두: 'තු', 드: 'ත', 디: 'ති',
  라: 'රා', 러: 'රො', 로: 'රෝ', 루: 'රු', 르: 'ර', 리: 'රි',
  마: 'මා', 머: 'මො', 모: 'මෝ', 무: 'මු', 므: 'ම', 미: 'මි',
  바: 'පා', 버: 'පො', 보: 'පෝ', 부: 'පු', 브: 'ප', 비: 'පි',
  사: 'සා', 서: 'සො', 소: 'සෝ', 수: 'සු', 스: 'ස', 시: 'සි / ශි',
  아: 'ආ', 어: 'ඔ', 오: 'ඕ', 우: 'උ', 으: 'අ', 이: 'ඉ',
  자: 'චා', 저: 'චො', 조: 'චෝ', 주: 'චු', 즈: 'ච', 지: 'චි',
  차: 'ඡා', 처: 'ඡො', 초: 'ඡෝ', 추: 'ඡු', 츠: 'ඡ', 치: 'ඡි',
  카: 'ඛා', 커: 'ඛො', 코: 'ඛෝ', 쿠: 'ඛු', 크: 'ඛ', 키: 'ඛි',
  타: 'ථා', 터: 'ථො', 토: 'ථෝ', 투: 'ථු', 트: 'ථ', 티: 'ථි',
  파: 'ඵා', 퍼: 'ඵො', 포: 'ඵෝ', 푸: 'ඵු', 프: 'ඵ', 피: 'ඵි',
  하: 'හා', 허: 'හො', 호: 'හෝ', 후: 'හු', 흐: 'හ', 히: 'හි',
  까: 'ක්කා', 꺼: 'ක්කො', 꼬: 'ක්කෝ', 꾸: 'ක්කු', 끄: 'ක්ක', 끼: 'ක්කි',
  따: 'ත්තා', 떠: 'ත්තො', 또: 'ත්තෝ', 뚜: 'ත්තු', 뜨: 'ත්ත', 띠: 'ත්ති',
  빠: 'ප්පා', 뻐: 'ප්පො', 뽀: 'ප්පෝ', 뿌: 'ප්පු', 쁘: 'ප්ප', 삐: 'ප්පි',
  싸: 'ස්සා', 써: 'ස්සො', 쏘: 'ස්සෝ', 쑤: 'ස්සු', 쓰: 'ස්ස', 씨: 'ස්සි',
  짜: 'ච්චා', 쩌: 'ච්චො', 쪼: 'ච්චෝ', 쭈: 'ච්චු', 쯔: 'ච්ච', 찌: 'ච්චි',
};

const FINAL_SINHALA_CODE: Record<string, string> = {
  '': '',
  ㄱ: 'ක්',
  ㄴ: 'න්',
  ㄷ: 'ත්',
  ㄹ: 'ල්',
  ㅁ: 'ම්',
  ㅂ: 'ප්',
  ㅅ: 'ත්',
  ㅇ: 'ං',
  ㅈ: 'ත්',
  ㅎ: 'ත්',
};

export function getSyllableMatrixSinhala(initial: string, vowel: string, finalJamo = ''): string {
  const char = composeHangulSyllable(initial, vowel, '');
  let baseReading = '';
  if (initial === 'ㅇ') {
    baseReading = STANDALONE_VOWEL_READING[vowel] || '';
  } else if (!finalJamo && SPECIAL_MATRIX_READINGS[char]) {
    baseReading = SPECIAL_MATRIX_READINGS[char];
  } else {
    const prefix = ONSET_SYLLABLE_PREFIX[initial] || '';
    if (vowel === 'ㅡ') {
      baseReading = prefix;
    } else {
      baseReading = `${prefix}${VOWEL_SUFFIX_FOR_CONSONANT[vowel] || ''}`;
    }
  }
  if (!finalJamo) return baseReading;
  return `${baseReading}${FINAL_SINHALA_CODE[finalJamo] || ''}`;
}

export interface BatcheemGroup {
  id: string;
  letters: string[];
  representative: string;
  soundSi: string;
  romanFinal: string;
  examples: { ko: string; si: string; reading: string }[];
  ruleSi: string;
}

export const BATCHEEM_GROUPS: BatcheemGroup[] = [
  {
    id: 'b_k',
    letters: ['ㄱ', 'ㄲ', 'ㅋ'],
    representative: 'ㄱ',
    soundSi: 'ක් (k)',
    romanFinal: 'k',
    ruleSi: 'අක්ෂරයක් යට (받침 ලෙස) ㄱ, ㄲ, ㅋ පැමිණි විට "ක්" ලෙස නවත්වා උච්චාරණය කරන්න.',
    examples: [
      { ko: '책', si: 'පොත', reading: 'ඡැක්' },
      { ko: '밖', si: 'පිටත', reading: 'පක්' },
      { ko: '부엌', si: 'මුළුතැන්ගෙය', reading: 'පු-ඔක්' },
    ],
  },
  {
    id: 'b_n',
    letters: ['ㄴ'],
    representative: 'ㄴ',
    soundSi: 'න් (n)',
    romanFinal: 'n',
    ruleSi: 'ㄴ අක්ෂරය යටට පැමිණි විට "න්" ලෙස ශබ්ද වේ.',
    examples: [
      { ko: '눈', si: 'ඇස / හිම', reading: 'නුන්' },
      { ko: '산', si: 'කන්ද', reading: 'සන්' },
    ],
  },
  {
    id: 'b_t',
    letters: ['ㄷ', 'ㅅ', 'ㅆ', 'ㅈ', 'ㅊ', 'ㅌ', 'ㅎ'],
    representative: 'ㄷ',
    soundSi: 'ත් (t)',
    romanFinal: 't',
    ruleSi: 'මෙම ව්‍යංජන 7න් කුමක් හල් අකුරක් ලෙස පැමිණියත්, වචන අවසානයේ හෝ ව්‍යංජනයක් ඉදිරියේ "ත්" ලෙස කියවේ.',
    examples: [
      { ko: '옷', si: 'ඇඳුම', reading: 'ඔත්' },
      { ko: '꽃', si: 'මල', reading: 'ක්කොත්' },
      { ko: '숟가락', si: 'හැන්ද', reading: 'සුත්-ගා-රක්' },
    ],
  },
  {
    id: 'b_l',
    letters: ['ㄹ'],
    representative: 'ㄹ',
    soundSi: 'ල් (l)',
    romanFinal: 'l',
    ruleSi: 'ㄹ අක්ෂරය යට (받침) ස්ථානයේ ඇති විට සෑමවිටම "ල්" ලෙස ශබ්ද වේ.',
    examples: [
      { ko: '물', si: 'වතුර', reading: 'මුල්' },
      { ko: '일', si: 'වැඩ / දවස', reading: 'ඉල්' },
    ],
  },
  {
    id: 'b_m',
    letters: ['ㅁ'],
    representative: 'ㅁ',
    soundSi: 'ම් (m)',
    romanFinal: 'm',
    ruleSi: 'ㅁ අක්ෂරය යටට පැමිණි විට තොල් වසා "ම්" ලෙස උච්චාරණය කරන්න.',
    examples: [
      { ko: '밤', si: 'රාත්‍රිය', reading: 'පම්' },
      { ko: '이름', si: 'නම', reading: 'ඉ-රම්' },
    ],
  },
  {
    id: 'b_p',
    letters: ['ㅂ', 'ㅍ'],
    representative: 'ㅂ',
    soundSi: 'ප් (p)',
    romanFinal: 'p',
    ruleSi: 'ㅂ හෝ ㅍ යටට පැමිණි විට "ප්" ලෙස තොල් වසා නවත්වා කියවන්න.',
    examples: [
      { ko: '밥', si: 'බත්', reading: 'පප්' },
      { ko: '앞', si: 'ඉදිරිපිට', reading: 'අප්' },
    ],
  },
  {
    id: 'b_ng',
    letters: ['ㅇ'],
    representative: 'ㅇ',
    soundSi: 'ං (ng)',
    romanFinal: 'ng',
    ruleSi: 'ㅇ අකුර ආරම්භයේ නිහඬ වුවත්, යට (받침) ස්ථානයේදී "ං" (ng) ලෙස නාසයෙන් කියවේ.',
    examples: [
      { ko: '방', si: 'කාමරය', reading: 'පං' },
      { ko: '가방', si: 'බෑගය', reading: 'කා-පං' },
    ],
  },
];

export const SELECTABLE_BATCHEEM_OPTIONS = [
  { char: '', label: 'හල් නැත (None)' },
  { char: 'ㄱ', label: 'ㄱ (ක්)' },
  { char: 'ㄴ', label: 'ㄴ (න්)' },
  { char: 'ㄷ', label: 'ㄷ (ත්)' },
  { char: 'ㄹ', label: 'ㄹ (ල්)' },
  { char: 'ㅁ', label: 'ㅁ (ම්)' },
  { char: 'ㅂ', label: 'ㅂ (ප්)' },
  { char: 'ㅅ', label: 'ㅅ (ත්)' },
  { char: 'ㅇ', label: 'ㅇ (ං)' },
];

export interface BeginnerQuizQuestion {
  id: string;
  moduleId: 'hangul' | 'time' | 'grammar' | 'culture' | 'chapter1' | 'chapter2' | 'chapter3' | 'chapter4' | 'chapter5';
  promptSi: string;
  promptKo?: string;
  audioText?: string;
  options: string[];
  correctIndex: number;
  explanationSi: string;
}

export const HANGUL_ASSIGNMENTS: BeginnerQuizQuestion[] = [
  {
    id: 'hg_01',
    moduleId: 'hangul',
    promptSi: 'කොරියානු මූලික ස්වර අතුරින් "ඕ" (o) හඬ ලබා දෙන අක්ෂරය කුමක්ද?',
    options: ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ'],
    correctIndex: 2,
    explanationSi: 'තිරස් ඉරට ඉහළින් කෙටි ඉර ඇති ㅗ අකුර "ඕ" (o) ලෙස උච්චාරණය වේ.',
  },
  {
    id: 'hg_02',
    moduleId: 'hangul',
    promptSi: 'ව්‍යංජන අක්ෂරයක් ඉදිරියේ "ㅇ" පැමිණි විට (උදා: 아, 오, 우) එහි ශබ්දය කුමක්ද?',
    options: ['"ං" ලෙස ශබ්ද වේ', 'කිසිදු ශබ්දයක් නැත (ස්වරය පමණක් කියවේ)', '"හ්" ලෙස ශබ්ද වේ', '"ක්" ලෙස ශබ්ද වේ'],
    correctIndex: 1,
    explanationSi: 'ㅇ අක්ෂරය අකුරක ආරම්භයේ පැමිණි විට නිහඬ වේ. අවසානයේ (받침) පැමිණි විට පමණක් "ං" වේ.',
  },
  {
    id: 'hg_03',
    moduleId: 'hangul',
    promptSi: '"ㅁ" ව්‍යංජනය සහ "ㅗ" ස්වරය එකතු වීමෙන් සෑදෙන අක්ෂරය සහ උච්චාරණය කුමක්ද?',
    promptKo: 'ㅁ + ㅗ = ?',
    audioText: '모',
    options: ['마 (මා)', '모 (මෝ)', '무 (මු)', '머 (මො)'],
    correctIndex: 1,
    explanationSi: 'ㅁ (ම්) + ㅗ (ඕ) = 모 (මෝ). උදා: 모자 (තොප්පිය).',
  },
  {
    id: 'hg_04',
    moduleId: 'hangul',
    promptSi: '"ㄱ" + "ㅏ" + "ㅂ" යනුවෙන් අක්ෂර 3ක් එක්වී සෑදෙන කොරියානු අකුර කුමක්ද?',
    promptKo: 'ㄱ + ㅏ + ㅂ',
    audioText: '갑',
    options: ['각', '간', '갑', '감'],
    correctIndex: 2,
    explanationSi: 'ආරම්භක ㄱ + මැද ㅏ + හල් ㅂ එක්වීමෙන් 갑 (කප්) සෑදේ.',
  },
  {
    id: 'hg_05',
    moduleId: 'hangul',
    promptSi: 'පහත සංයුක්ත ස්වර අතුරින් "වා" (wa) යන ශබ්දය දෙන අක්ෂරය තෝරන්න.',
    options: ['ㅝ', 'ㅘ', 'ㅚ', 'ㅟ'],
    correctIndex: 1,
    explanationSi: 'ㅗ + ㅏ එකතු වී සෑදෙන ㅘ අක්ෂරය "වා" (wa) ලෙස උච්චාරණය වේ.',
  },
  {
    id: 'hg_06',
    moduleId: 'hangul',
    promptSi: 'කොරියානු "빵" (පාන්) යන වචනයේ ඇති "ㅃ" අක්ෂරය කුමන වර්ගයට අයත්ද?',
    promptKo: '빵',
    audioText: '빵',
    options: ['මූලික ස්වර', 'සංයුක්ත ස්වර', 'සංයුක්ත (ද්විත්ව) ව්‍යංජන', 'හල් ව්‍යංජන'],
    correctIndex: 2,
    explanationSi: 'ㄲ, ㄸ, ㅃ, ㅆ, ㅉ යනු ද්විත්ව/සංයුක්ත ව්‍යංජන 5යි.',
  },
  {
    id: 'hg_07',
    moduleId: 'hangul',
    promptSi: '"꽃" (මල) යන වචනයේ හල් අකුර (받침) වන "ㅊ" අවසානයේ උච්චාරණය වන්නේ කෙසේද?',
    promptKo: '꽃',
    audioText: '꽃',
    options: ['ක්කොච්', 'ක්කොත්', 'ක්කොක්', 'ක්කොන්'],
    correctIndex: 1,
    explanationSi: 'ㄷ, ㅅ, ㅆ, ㅈ, ㅊ, ㅌ, ㅎ යන හල් අකුරු 7ම තනි වචනයක් අවසානයේ "ත්" ලෙස උච්චාරණය වේ.',
  },
  {
    id: 'hg_08',
    moduleId: 'hangul',
    promptSi: '"우유" (කිරි) යන වචනය නිවැරදිව උච්චාරණය කරන ආකාරය තෝරන්න.',
    promptKo: '우유',
    audioText: '우유',
    options: ['ඕ-යෝ', 'උ-යු', 'ආ-යා', 'ඉ-යු'],
    correctIndex: 1,
    explanationSi: 'ㅇ+ㅜ = 우 (උ) සහ ㅇ+ㅠ = 유 (යු) බැවින් 우유 යනු "උ-යු" වේ.',
  },
  {
    id: 'hg_09',
    moduleId: 'hangul',
    promptSi: 'පහත ද්විත්ව ව්‍යංජන අතරින් "ත්ත්" (tt) හඬ දෙන අක්ෂරය කුමක්ද?',
    options: ['ㄲ', 'ㄸ', 'ㅃ', 'ㅆ'],
    correctIndex: 1,
    explanationSi: 'ㄸ (සංදිගුත්) යනු ㄷ දෙකක් එක්වී සෑදෙන "ත්ත්" හඬ දෙන ද්විත්ව ව්‍යංජනයයි.',
  },
  {
    id: 'hg_10',
    moduleId: 'hangul',
    promptSi: '"가방" (බෑගය) යන වචනයේ දෙවන අකුරේ යටින් ඇති "ㅇ" හල් අකුරේ ශබ්දය කුමක්ද?',
    promptKo: '가방',
    audioText: '가방',
    options: ['නිහඬයි', 'ං (ng)', 'ම් (m)', 'න් (n)'],
    correctIndex: 1,
    explanationSi: 'ㅇ අකුර හල් වී පහළින් පැමිණි විට (방) "ං" (ng) ලෙස නාසිකව ශබ්ද වේ (කා-පං).',
  },
  {
    id: 'hg_11',
    moduleId: 'hangul',
    promptSi: 'හඬට සවන් දී නිවැරදි කොරියානු අකුර තෝරන්න.',
    audioText: '사과',
    options: ['모자 (තොප්පිය)', '사과 (ඇපල් / සමාව)', '우유 (කිරි)', '포도 (මිදි)'],
    correctIndex: 1,
    explanationSi: 'ㅅ+ㅏ = 사 (සා) සහ ㄱ+ㅘ = 과 (ග්වා) -> 사과 (සාග්වා).',
  },
  {
    id: 'hg_12',
    moduleId: 'hangul',
    promptSi: '"ㅋ" අකුර "ㄱ" අකුරෙන් වෙනස් වන්නේ කෙසේද?',
    options: ['හුස්ම පිට නොකර මෘදුව කියයි', 'වැඩි හුස්මක් පිට කර තදින් "ඛ්/ක්" ලෙස කියයි', '"න්" ලෙස නාසයෙන් කියයි', 'නිහඬව පවතී'],
    correctIndex: 1,
    explanationSi: 'ㅋ, ㅌ, ㅍ, ㅊ යනු මහාප්‍රාණ (Aspirated) ව්‍යංජන වන අතර වැඩි වාතය පිටකරමින් කියවේ.',
  },
];
