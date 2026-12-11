import type { BeginnerQuizQuestion } from './hangulData';

export const CHAPTER2_TEXTBOOK_PDF_URL =
  '/assets/aistudio/New_Syllabus_Lesson_02_Korean_Rawana_2026-2027_0741397882_013606b1.pdf';

export interface Chapter2VocabItem {
  id: string;
  num: number;
  korean: string;
  pronSi: string;
  meaningSi: string;
  english: string;
  hasBatcheem: boolean;
  exampleKo: string;
  exampleSi: string;
  imageUrl?: string;
}

export interface Chapter2DemonstrativeItem {
  id: string;
  korean: string;
  pronSi: string;
  meaningSi: string;
  english: string;
  ruleSi: string;
  imageUrl: string;
}

export interface Chapter2DialogueLine {
  speaker: string;
  korean: string;
  pronSi: string;
  meaningSi: string;
}

export interface Chapter2PictureDrill {
  id: string;
  imageUrl: string;
  questionKo: string;
  answerKo: string;
  answerSi: string;
  isExample?: boolean;
}

export interface Chapter2PronItem {
  id: string;
  symbol: string;
  titleSi: string;
  pairs: { ko: string; pronSi: string; meaningSi: string }[];
}

export const CHAPTER2_DEMONSTRATIVES: Chapter2DemonstrativeItem[] = [
  {
    id: 'this',
    korean: '이것',
    pronSi: 'ඉ-ගොත්',
    meaningSi: 'මෙය (කතා කරන්නාට ළඟ දේ)',
    english: 'this (thing)',
    ruleSi: 'කතා කරන පුද්ගලයාට ඉතා ළඟින් ඇති දෙයක් පෙන්වීමට "이것" (කෙටියෙන් 이건) යොදයි.',
    imageUrl: '/assets/chapter2/demo/this_thing.jpg',
  },
  {
    id: 'that_far',
    korean: '저것',
    pronSi: 'චො-ගොත්',
    meaningSi: 'අරක (දෙදෙනාටම දුරින් ඇති දේ)',
    english: 'that (thing over there)',
    ruleSi: 'කතා කරන්නාගෙන් සහ අසන්නාගෙන් දෙදෙනාගෙන්ම දුරින් ඇති දේට "저것" (저건) යොදයි.',
    imageUrl: '/assets/chapter2/demo/that_far.jpg',
  },
  {
    id: 'that_mid',
    korean: '그것',
    pronSi: 'ක්-ගොත්',
    meaningSi: 'ඕක / ඒක (අසන්නාට ළඟ දේ)',
    english: 'that (thing)',
    ruleSi: 'සවන් දෙන පුද්ගලයාට ළඟින් ඇති හෝ කලින් සඳහන් කළ දේට "그것" (그건) යොදයි.',
    imageUrl: '/assets/chapter2/demo/that_mid.jpg',
  },
  {
    id: 'what',
    korean: '무엇 / 뭐',
    pronSi: 'මු-ඔත් / ම්වෝ',
    meaningSi: 'කුමක්ද? / මොකක්ද?',
    english: 'what',
    ruleSi: 'නොදන්නා වස්තුවක් ගැන විමසීමට "이건 뭐예요?" (මේක මොකක්ද?) ලෙස භාවිතා කරයි.',
    imageUrl: '/assets/chapter2/demo/what.jpg',
  },
];

export const CHAPTER2_OFFICE_SUPPLIES: Chapter2VocabItem[] = [
  {
    id: 'pencil',
    num: 1,
    korean: '연필',
    pronSi: 'යොන්-පිල්',
    meaningSi: 'පැන්සල',
    english: 'pencil',
    hasBatcheem: true,
    exampleKo: '이건 연필이에요.',
    exampleSi: 'මේක පැන්සලක්.',
    imageUrl: '/assets/chapter2/exam/pencil.jpg',
  },
  {
    id: 'ballpen',
    num: 2,
    korean: '볼펜',
    pronSi: 'පොල්-පෙන්',
    meaningSi: 'බෝල්පොයින්ට් පෑන',
    english: 'ballpoint pen',
    hasBatcheem: true,
    exampleKo: '이건 볼펜이에요.',
    exampleSi: 'මේක පෑනක්.',
    imageUrl: '/assets/chapter2/items/ballpen.jpg',
  },
  {
    id: 'scissors',
    num: 3,
    korean: '가위',
    pronSi: 'කා-වි',
    meaningSi: 'කතුර',
    english: 'scissors',
    hasBatcheem: false,
    exampleKo: '이건 가위예요.',
    exampleSi: 'මේක කතුරක්.',
    imageUrl: '/assets/chapter2/exam/scissors.jpg',
  },
  {
    id: 'cutter',
    num: 4,
    korean: '칼',
    pronSi: 'ඛල්',
    meaningSi: 'පිහිය / කටර් එක',
    english: 'boxcutter / knife',
    hasBatcheem: true,
    exampleKo: '이건 칼이에요.',
    exampleSi: 'මේක කටර් පිහියක්.',
    imageUrl: '/assets/chapter2/items/boxcutter.jpg',
  },
  {
    id: 'clock',
    num: 5,
    korean: '시계',
    pronSi: 'සි-ග්යේ',
    meaningSi: 'ඔරලෝසුව',
    english: 'clock / watch',
    hasBatcheem: false,
    exampleKo: '저건 시계예요.',
    exampleSi: 'අරක ඔරලෝසුවක්.',
  },
  {
    id: 'calendar',
    num: 6,
    korean: '달력',
    pronSi: 'තල්-ලියොක්',
    meaningSi: 'දින දර්ශනය (කැලැන්ඩරය)',
    english: 'calendar',
    hasBatcheem: true,
    exampleKo: '이건 달력이에요.',
    exampleSi: 'මේක කැලැන්ඩරයක්.',
    imageUrl: '/assets/chapter2/items/calendar.jpg',
  },
  {
    id: 'computer',
    num: 7,
    korean: '컴퓨터',
    pronSi: 'ඛොම්-පියු-තෝ',
    meaningSi: 'පරිගණකය',
    english: 'computer',
    hasBatcheem: false,
    exampleKo: '저건 컴퓨터예요.',
    exampleSi: 'අරක පරිගණකයක්.',
    imageUrl: '/assets/chapter2/items/computer.jpg',
  },
  {
    id: 'glasses',
    num: 8,
    korean: '안경',
    pronSi: 'අන්-ග්යොං',
    meaningSi: 'ඇස් කණ්ණාඩිය',
    english: 'glasses',
    hasBatcheem: true,
    exampleKo: '이건 안경이에요.',
    exampleSi: 'මේක ඇස් කණ්ණාඩියක්.',
    imageUrl: '/assets/chapter2/items/glasses.jpg',
  },
  {
    id: 'phone',
    num: 9,
    korean: '휴대폰 / 휴대 전화',
    pronSi: 'හියු-දේ-පොන්',
    meaningSi: 'ජංගම දුරකථනය',
    english: 'cell phone',
    hasBatcheem: true,
    exampleKo: '이건 휴대폰이에요.',
    exampleSi: 'මේක ජංගම දුරකථනයක්.',
    imageUrl: '/assets/chapter2/items/phone.jpg',
  },
  {
    id: 'calculator',
    num: 10,
    korean: '계산기',
    pronSi: 'ග්යේ-සන්-ගි',
    meaningSi: 'ගණක යන්ත්‍රය (කැල්කියුලේටරය)',
    english: 'calculator',
    hasBatcheem: false,
    exampleKo: '그건 계산기예요.',
    exampleSi: 'ඕක කැල්කියුලේටරයක්.',
  },
  {
    id: 'cup',
    num: 11,
    korean: '컵',
    pronSi: 'ඛොප්',
    meaningSi: 'කෝප්පය',
    english: 'cup',
    hasBatcheem: true,
    exampleKo: '이건 컵이에요.',
    exampleSi: 'මේක කෝප්පයක්.',
  },
];

export const CHAPTER2_P61_MATCH_ITEMS = [
  { id: 'computer', imageUrl: '/assets/chapter2/items/computer.jpg', korean: '컴퓨터', sinhala: 'පරිගණකය' },
  { id: 'ballpen', imageUrl: '/assets/chapter2/items/ballpen.jpg', korean: '볼펜', sinhala: 'පෑන' },
  { id: 'calendar', imageUrl: '/assets/chapter2/items/calendar.jpg', korean: '달력', sinhala: 'දින දර්ශනය' },
  { id: 'glasses', imageUrl: '/assets/chapter2/items/glasses.jpg', korean: '안경', sinhala: 'ඇස් කණ්ණාඩිය' },
];

export const CHAPTER2_GRAMMAR1_DRILLS: Chapter2PictureDrill[] = [
  {
    id: 'g1_1',
    imageUrl: '/assets/chapter2/items/phone.jpg',
    questionKo: '이건 휴대폰이에요?',
    answerKo: '네, 휴대폰이에요.',
    answerSi: 'ඔව්, ජංගම දුරකථනයක්.',
  },
  {
    id: 'g1_2',
    imageUrl: '/assets/chapter2/items/thai_person.jpg',
    questionKo: '태국 사람이에요?',
    answerKo: '네, 태국 사람이에요.',
    answerSi: 'ඔව්, තායිලන්ත ජාතිකයෙක්.',
  },
  {
    id: 'g1_3',
    imageUrl: '/assets/chapter2/items/boxcutter.jpg',
    questionKo: '이건 가위예요?',
    answerKo: '아니요, 칼이에요.',
    answerSi: 'නැහැ, කටර් පිහියක්.',
  },
  {
    id: 'g1_4',
    imageUrl: '/assets/chapter2/items/doctor_g1.jpg',
    questionKo: '요리사예요?',
    answerKo: '아니요, 의사예요.',
    answerSi: 'නැහැ, වෛද්‍යවරයෙක්.',
  },
];

export const CHAPTER2_DIALOGUE_1: Chapter2DialogueLine[] = [
  {
    speaker: '자하라 (සහරා)',
    korean: '유진 씨, 이건 뭐예요?',
    pronSi: 'යු-ජින් සි, ඉ-ගොන් ම්වෝ-යේ-යෝ?',
    meaningSi: 'යුජින්, මේක මොකක්ද?',
  },
  {
    speaker: '유진 (යුජින්)',
    korean: '달력이에요.',
    pronSi: 'තල්-ලියො-ගි-යේ-යෝ.',
    meaningSi: 'දින දර්ශනයක් (කැලැන්ඩරයක්).',
  },
  {
    speaker: '자하라 (සහරා)',
    korean: '저건 뭐예요?',
    pronSi: 'චො-ගොන් ම්වෝ-යේ-යෝ?',
    meaningSi: 'අරක මොකක්ද?',
  },
  {
    speaker: '유진 (යුජින්)',
    korean: '아, 저건 시계예요.',
    pronSi: 'ආ, චො-ගොන් සි-ග්යේ-යේ-යෝ.',
    meaningSi: 'ආ, අරක ඔරලෝසුවක්.',
  },
];

export const CHAPTER2_PRONUNCIATION: Chapter2PronItem[] = [
  {
    id: 'u_eu_1',
    symbol: 'ㅜ : ㅡ',
    titleSi: '(1) ㅜ (තොල් රවුම් කර "උ") සහ ㅡ (තොල් දෙපසට විහිදා "උ/එඋ")',
    pairs: [
      { ko: '우', pronSi: 'උ (තොල් ඉදිරියට රවුම් කර)', meaningSi: '우 මූලික ශබ්දය' },
      { ko: '으', pronSi: 'උ/එඋ (තොල් පැතලි කර)', meaningSi: '으 මූලික ශබ්දය' },
    ],
  },
  {
    id: 'u_eu_2',
    symbol: '구름 : 그네 · 구두 : 그림',
    titleSi: '(2) වචන යුගල උච්චාරණ වෙනස',
    pairs: [
      { ko: '구름', pronSi: 'කු-ර්ම්', meaningSi: 'වලාකුළ' },
      { ko: '그네', pronSi: 'ක්-නේ', meaningSi: 'ඔන්චිල්ලාව' },
      { ko: '구두', pronSi: 'කු-දු', meaningSi: 'සපත්තු' },
      { ko: '그림', pronSi: 'ක්-රිම්', meaningSi: 'චිත්‍රය' },
    ],
  },
];

export const CHAPTER2_DAILY_ITEMS: Chapter2VocabItem[] = [
  {
    id: 'tissue',
    num: 1,
    korean: '휴지',
    pronSi: 'හියු-ජි',
    meaningSi: 'ටිෂූ / වැසිකිළි කඩදාසි',
    english: 'toilet paper / tissue',
    hasBatcheem: false,
    exampleKo: '이건 휴지예요.',
    exampleSi: 'මේක ටිෂූ එකක්.',
  },
  {
    id: 'family_photo',
    num: 2,
    korean: '가족사진',
    pronSi: 'කා-ජොක්-සා-ජින්',
    meaningSi: 'පවුලේ ඡායාරූපය',
    english: 'family picture',
    hasBatcheem: true,
    exampleKo: '이건 가족사진이에요.',
    exampleSi: 'මේක පවුලේ ඡායාරූපයක්.',
    imageUrl: '/assets/chapter2/items/family_photo.jpg',
  },
  {
    id: 'passport',
    num: 3,
    korean: '여권',
    pronSi: 'යො-ක්වොන්',
    meaningSi: 'විදේශ ගමන් බලපත්‍රය (පාස්පෝට්)',
    english: 'passport',
    hasBatcheem: true,
    exampleKo: '이건 여권이에요.',
    exampleSi: 'මේක ගමන් බලපත්‍රයක්.',
    imageUrl: '/assets/chapter2/items/passport.jpg',
  },
  {
    id: 'wallet',
    num: 4,
    korean: '지갑',
    pronSi: 'චි-ගප්',
    meaningSi: 'මුදල් පසුම්බිය',
    english: 'wallet',
    hasBatcheem: true,
    exampleKo: '이건 제 지갑이에요.',
    exampleSi: 'මේක මගේ මුදල් පසුම්බිය.',
    imageUrl: '/assets/chapter2/items/wallet.jpg',
  },
  {
    id: 'key',
    num: 5,
    korean: '열쇠',
    pronSi: 'යොල්-ස්වේ',
    meaningSi: 'යතුර',
    english: 'key',
    hasBatcheem: false,
    exampleKo: '그건 제 열쇠예요.',
    exampleSi: 'ඕක මගේ යතුර.',
    imageUrl: '/assets/chapter2/items/key.jpg',
  },
  {
    id: 'bag',
    num: 6,
    korean: '가방',
    pronSi: 'කා-බං',
    meaningSi: 'බෑගය',
    english: 'bag',
    hasBatcheem: true,
    exampleKo: '제 가방이에요.',
    exampleSi: 'මගේ බෑගය.',
  },
  {
    id: 'umbrella',
    num: 7,
    korean: '우산',
    pronSi: 'උ-සන්',
    meaningSi: 'කුඩය',
    english: 'umbrella',
    hasBatcheem: true,
    exampleKo: '이건 우산이에요.',
    exampleSi: 'මේක කුඩයක්.',
    imageUrl: '/assets/chapter2/items/umbrella.jpg',
  },
  {
    id: 'cosmetics',
    num: 8,
    korean: '화장품',
    pronSi: 'හ්වා-ජං-පුම්',
    meaningSi: 'රූපලාවණ්‍ය ආලේපන',
    english: 'cosmetics (skin care)',
    hasBatcheem: true,
    exampleKo: '이건 화장품이에요.',
    exampleSi: 'මේක රූපලාවණ්‍ය ආලේපනයක්.',
    imageUrl: '/assets/chapter2/items/cosmetics.jpg',
  },
  {
    id: 'mirror',
    num: 9,
    korean: '거울',
    pronSi: 'කො-උල්',
    meaningSi: 'කණ්ණාඩිය (මූණ බලන)',
    english: 'mirror',
    hasBatcheem: true,
    exampleKo: '이건 거울이에요.',
    exampleSi: 'මේක කණ්ණාඩියක්.',
    imageUrl: '/assets/chapter2/items/mirror.jpg',
  },
  {
    id: 'brush',
    num: 10,
    korean: '빗',
    pronSi: 'පිත්',
    meaningSi: 'පනාව',
    english: 'comb / brush',
    hasBatcheem: true,
    exampleKo: '저건 빗이에요.',
    exampleSi: 'අරක පනාවක්.',
  },
  {
    id: 'pillow',
    num: 11,
    korean: '베개',
    pronSi: 'පේ-ගේ',
    meaningSi: 'කොට්ටය',
    english: 'pillow',
    hasBatcheem: false,
    exampleKo: '이건 베개예요.',
    exampleSi: 'මේක කොට්ටයක්.',
    imageUrl: '/assets/chapter2/items/pillow.jpg',
  },
  {
    id: 'blanket',
    num: 12,
    korean: '이불',
    pronSi: 'ඉ-බුල්',
    meaningSi: 'පොරවන රෙද්ද / බ්ලැන්කට්ටුව',
    english: 'blanket',
    hasBatcheem: true,
    exampleKo: '이건 이불이에요.',
    exampleSi: 'මේක බ්ලැන්කට්ටුවක්.',
    imageUrl: '/assets/chapter2/items/blanket_ex.jpg',
  },
];

export const CHAPTER2_P64_DRILLS: Chapter2PictureDrill[] = [
  {
    id: 'p64_ex',
    imageUrl: '/assets/chapter2/items/cosmetics.jpg',
    questionKo: '이건 뭐예요?',
    answerKo: '화장품이에요.',
    answerSi: 'රූපලාවණ්‍ය ආලේපනයක්.',
    isExample: true,
  },
  {
    id: 'p64_1',
    imageUrl: '/assets/chapter2/items/umbrella.jpg',
    questionKo: '이건 뭐예요?',
    answerKo: '우산이에요.',
    answerSi: 'කුඩයක්.',
  },
  {
    id: 'p64_2',
    imageUrl: '/assets/chapter2/items/key.jpg',
    questionKo: '이건 뭐예요?',
    answerKo: '열쇠예요.',
    answerSi: 'යතුරක්.',
  },
  {
    id: 'p64_3',
    imageUrl: '/assets/chapter2/items/passport.jpg',
    questionKo: '이건 가족사진이에요?',
    answerKo: '아니요, 여권이에요.',
    answerSi: 'නැහැ, විදේශ ගමන් බලපත්‍රයක්.',
  },
  {
    id: 'p64_4',
    imageUrl: '/assets/chapter2/items/pillow.jpg',
    questionKo: '이건 이불이에요?',
    answerKo: '아니요, 베개예요.',
    answerSi: 'නැහැ, කොට්ටයක්.',
  },
  {
    id: 'p64_5',
    imageUrl: '/assets/chapter2/items/wallet.jpg',
    questionKo: '이건 뭐예요?',
    answerKo: '지갑이에요.',
    answerSi: 'මුදල් පසුම්බියක්.',
  },
  {
    id: 'p64_6',
    imageUrl: '/assets/chapter2/items/mirror.jpg',
    questionKo: '이건 컴퓨터예요?',
    answerKo: '아니요, 거울이에요.',
    answerSi: 'නැහැ, කණ්ණාඩියක්.',
  },
];

export const CHAPTER2_GRAMMAR2_SENTENCES = [
  { id: 1, promptKo: '이것 ≠ 가방', prefixKo: '이것은', noun: '가방', particle: '이', fullKo: '이것은 가방이 아니에요.', meaningSi: 'මෙය බෑගයක් නොවේ.' },
  { id: 2, promptKo: '그것 ≠ 휴지', prefixKo: '그것은', noun: '휴지', particle: '가', fullKo: '그것은 휴지가 아니에요.', meaningSi: 'එය ටිෂූ එකක් නොවේ.' },
  { id: 3, promptKo: '다라 씨 ≠ 목수', prefixKo: '다라 씨는', noun: '목수', particle: '가', fullKo: '다라 씨는 목수가 아니에요.', meaningSi: 'දාරා වඩුවෙක් නොවේ.' },
  { id: 4, promptKo: '저 ≠ 미얀마 사람', prefixKo: '저는', noun: '미얀마 사람', particle: '이', fullKo: '저는 미얀마 사람이 아니에요.', meaningSi: 'මම මියන්මාර ජාතිකයෙක් නොවෙමි.' },
];

export const CHAPTER2_GRAMMAR2_PICTURES: Chapter2PictureDrill[] = [
  {
    id: 'g2_ex',
    imageUrl: '/assets/chapter2/items/family_photo.jpg',
    questionKo: '달력이에요?',
    answerKo: '아니요, 달력이 아니에요. 가족사진이에요.',
    answerSi: 'නැහැ, කැලැන්ඩරයක් නොවේ. පවුලේ ඡායාරූපයක්.',
    isExample: true,
  },
  {
    id: 'g2_1',
    imageUrl: '/assets/chapter2/items/cosmetics.jpg',
    questionKo: '컵이에요?',
    answerKo: '아니요, 컵이 아니에요. 화장품이에요.',
    answerSi: 'නැහැ, කෝප්පයක් නොවේ. රූපලාවණ්‍ය ආලේපනයක්.',
  },
  {
    id: 'g2_2',
    imageUrl: '/assets/chapter2/items/blanket_ex.jpg',
    questionKo: '베개예요?',
    answerKo: '아니요, 베개가 아니에요. 이불이에요.',
    answerSi: 'නැහැ, කොට්ටයක් නොවේ. බ්ලැන්කට්ටුවක්.',
  },
  {
    id: 'g2_3',
    imageUrl: '/assets/chapter2/items/firefighter_ex.jpg',
    questionKo: '경찰관이에요?',
    answerKo: '아니요, 경찰관이 아니에요. 소방관이에요.',
    answerSi: 'නැහැ, පොලිස් නිලධාරියෙක් නොවේ. ගිනි නිවන භටයෙක්.',
  },
];

export const CHAPTER2_DIALOGUE_2: Chapter2DialogueLine[] = [
  {
    speaker: '유수프 (යූසුෆ්)',
    korean: '아궁 씨, 이건 마두 씨의 가방이에요?',
    pronSi: 'ආ-ගුං සි, ඉ-ගොන් මා-දු සි-ඒ කා-බං-ඉ-යේ-යෝ?',
    meaningSi: 'ආගුං, මේක මාධුගේ බෑගයද?',
  },
  {
    speaker: '아궁 (ආගුං)',
    korean: '아니요, 제 가방이에요.',
    pronSi: 'ආ-නි-යෝ, චේ කා-බං-ඉ-යේ-යෝ.',
    meaningSi: 'නැහැ, මගේ බෑගය.',
  },
  {
    speaker: '유수프 (යූසුෆ්)',
    korean: '이건 뭐예요?',
    pronSi: 'ඉ-ගොන් ම්වෝ-යේ-යෝ?',
    meaningSi: 'මේක මොකක්ද?',
  },
  {
    speaker: '아궁 (ආගුං)',
    korean: '마두 씨의 가족사진이에요.',
    pronSi: 'මා-දු සි-ඒ කා-ජොක්-සා-ජි-නි-යේ-යෝ.',
    meaningSi: 'මාධුගේ පවුලේ ඡායාරූපය.',
  },
];

export const CHAPTER2_CULTURE_TIPS = [
  {
    id: 'mart',
    titleKo: '대형 마트 할인 행사 (1+1 / 2+1 / 주말 특가)',
    titleSi: '01. මහා සුපිරි වෙළඳසැල් වට්ටම් පත්‍රිකා (대형 마트)',
    imageUrl: '/assets/chapter2/culture/mart_flyer.jpg',
    bodySi:
      'විශාල සුපිරි වෙළඳසැල්වල නිතර 1+1 (එකක් ගත් විට එකක් නොමිලේ), 2+1 හෝ සති අන්ත විශේෂ මිල අඩු කිරීම් (주말 특가) පවත්වයි. වෙළඳසැලෙන් බෙදා දෙන පත්‍රිකා (전단지) මඟින් වට්ටම් දැනගත හැකිය.',
    audioKo: '대형 마트에서는 1+1, 2+1 또는 주말 특가와 같은 할인 행사를 합니다.',
  },
  {
    id: 'online',
    titleKo: '온라인 쇼핑몰 & 할인 쿠폰',
    titleSi: '02. ඔන්ලයින් වෙළඳසැල් සහ වට්ටම් කූපන් (온라인 쇼핑몰)',
    imageUrl: '/assets/chapter2/culture/online_coupon.jpg',
    bodySi:
      'ඔන්ලයින් වෙළඳසැල් හරහා නිතිපතා වට්ටම් උත්සව සහ 할인 쿠폰 (වට්ටම් කූපන්) ලබා ගෙන අත්‍යවශ්‍ය භාණ්ඩ තවත් අඩු මිලට මිලදී ගත හැකිය.',
    audioKo: '온라인 쇼핑몰에서는 할인 쿠폰을 사용하여 싸게 살 수 있습니다.',
  },
  {
    id: 'danggeun',
    titleKo: '중고 거래 플랫폼 (당근)',
    titleSi: '03. දෙවන අත් භාණ්ඩ වෙළඳාම (당근 යෙදුම)',
    imageUrl: '/assets/chapter2/culture/secondhand_app.jpg',
    bodySi:
      '"당근" (Danggeun/Karrot) වැනි යෙදුම් මඟින් අනෙක් අය භාවිතා නොකරන හොඳ තත්ත්වයේ දෛනික භාණ්ඩ, විදුලි උපකරණ සහ ගෘහ භාණ්ඩ එකම ප්‍රදේශයේ පදිංචි අයගෙන් සෘජුවම (직거래) අඩු මිලට ගත හැකිය.',
    audioKo: '중고 거래 플랫폼을 통해 같은 지역 사람들 사이에서 직거래할 수 있습니다.',
  },
];

export const CHAPTER2_ASSIGNMENT_SET_1: BeginnerQuizQuestion[] = [
  {
    id: 'ch2_a1_q1',
    moduleId: 'chapter2',
    promptSi: 'කාර්යාල භාණ්ඩ අතුරින් "පැන්සල" හඳුන්වන කොරියානු වචනය කුමක්ද?',
    options: ['볼펜', '연필', '가위', '칼'],
    correctIndex: 1,
    explanationSi: '연필 = පැන්සල, 볼펜 = පෑන, 가위 = කතුර, 칼 = කටර් පිහිය.',
  },
  {
    id: 'ch2_a1_q2',
    moduleId: 'chapter2',
    promptSi: 'කතා කරන්නාගෙන් සහ අසන්නාගෙන් දෙදෙනාගෙන්ම දුරින් ඇති වස්තුවක් පෙන්වීමට භාවිතා කරන පදය කුමක්ද?',
    options: ['이것', '그것', '저것', '무엇'],
    correctIndex: 2,
    explanationSi: '이것 = ළඟ දේ (මෙය), 그것 = අසන්නාට ළඟ දේ (ඕක), 저것 = දෙදෙනාටම දුරින් ඇති දේ (අරක).',
  },
  {
    id: 'ch2_a1_q3',
    moduleId: 'chapter2',
    promptSi: '"계산기" යන වචනය සමඟ නිවැරදිව යෙදෙන රූපය කුමක්ද?',
    promptKo: '계산기(      )',
    options: ['이에요', '예요', '이 아니에요', '입니다?'],
    correctIndex: 1,
    explanationSi: '계산기 හි අවසාන අකුර 기 ට 받침 නොමැති නිසා "예요" (계산기예요) යෙදේ.',
  },
  {
    id: 'ch2_a1_q4',
    moduleId: 'chapter2',
    promptSi: 'පහත වචන අතුරින් "이에요" යෙදෙන (받침 ඇති) වචනය තෝරන්න.',
    options: ['시계', '컴퓨터', '가위', '달력'],
    correctIndex: 3,
    explanationSi: '달력 (ㄱ 받침 ඇත) නිසා "달력이에요" වේ. 시계, 컴퓨터, 가위 සඳහා "예요" යෙදේ.',
  },
  {
    id: 'ch2_a1_q5',
    moduleId: 'chapter2',
    promptSi: 'කතාබහේදී "이것은" යන්න කෙටි කර භාවිතා කරන ආකාරය කුමක්ද?',
    options: ['이게', '이건', '저건', '그게'],
    correctIndex: 1,
    explanationSi: '이것은 → 이건 (이것이 → 이게).',
  },
  {
    id: 'ch2_a1_q6',
    moduleId: 'chapter2',
    promptSi: '"저건 시계예요." යන්නෙහි සිංහල අරුත කුමක්ද?',
    audioText: '저건 시계예요.',
    options: ['මේක කැලැන්ඩරයක්.', 'අරක ඔරලෝසුවක්.', 'මේක කණ්ණාඩියක්.', 'ඕක ජංගම දුරකථනයක්.'],
    correctIndex: 1,
    explanationSi: '저건 (අරක) + 시계예요 (ඔරලෝසුවක්).',
  },
  {
    id: 'ch2_a1_q7',
    moduleId: 'chapter2',
    promptSi: '"ㅜ" සහ "ㅡ" ස්වර නිවැරදිව හඳුනාගෙන ඇති වචන යුගල තෝරන්න.',
    audioText: '구름, 그네',
    options: ['구름 (වලාකුළ) / 그네 (ඔන්චිල්ලාව)', '구두 (වලාකුළ) / 그림 (ඔන්චිල්ලාව)', '우 (පැතලි) / 으 (රවුම්)', '그네 (සපත්තු) / 그림 (පැන්සල)'],
    correctIndex: 0,
    explanationSi: '구름 යනු වලාකුළ වන අතර 그네 යනු ඔන්චිල්ලාවයි.',
  },
  {
    id: 'ch2_a1_q8',
    moduleId: 'chapter2',
    promptSi: 'හිස්තැනට ගැළපෙන පිළිතුර තෝරන්න: 가: 이건 휴대폰이에요? / 나: 네, (          ).',
    options: ['휴대폰이에요', '휴대폰예요', '가위예요', '칼이 아니에요'],
    correctIndex: 0,
    explanationSi: '네 සමඟ ස්ථිර පිළිතුරක් දෙන විට 휴대폰 (ㄴ 받침 ඇත) + 이에요 යෙදේ.',
  },
];

export const CHAPTER2_ASSIGNMENT_SET_2: BeginnerQuizQuestion[] = [
  {
    id: 'ch2_a2_q1',
    moduleId: 'chapter2',
    promptSi: 'දෛනික භාණ්ඩ අතුරින් "여권" යන්නෙහි තේරුම කුමක්ද?',
    options: ['මුදල් පසුම්බිය', 'විදේශ ගමන් බලපත්‍රය', 'යතුර', 'කුඩය'],
    correctIndex: 1,
    explanationSi: '여권 = විදේශ ගමන් බලපත්‍රය (Passport).',
  },
  {
    id: 'ch2_a2_q2',
    moduleId: 'chapter2',
    promptSi: 'නිදාගන්නා විට භාවිතා කරන "කොට්ටය" සහ "බ්ලැන්කට්ටුව" කොරියානු භාෂාවෙන් හඳුන්වන්නේ කෙසේද?',
    options: ['거울 · 빗', '베개 · 이불', '휴지 · 지갑', '열쇠 · 우산'],
    correctIndex: 1,
    explanationSi: '베개 = කොට්ටය, 이불 = බ්ලැන්කට්ටුව/පොරවනය.',
  },
  {
    id: 'ch2_a2_q3',
    moduleId: 'chapter2',
    promptSi: 'හිස්තැන පුරවන්න: 그것은 휴지(         ).',
    promptKo: '그것 ≠ 휴지',
    options: ['이 아니에요', '가 아니에요', '이에요', '예요'],
    correctIndex: 1,
    explanationSi: '휴지 (지 ට 받침 නැත) නිසා නැත යන්නට "가 아니에요" යෙදේ.',
  },
  {
    id: 'ch2_a2_q4',
    moduleId: 'chapter2',
    promptSi: 'හිස්තැන පුරවන්න: 이것은 가방(         ).',
    promptKo: '이것 ≠ 가방',
    options: ['가 아니에요', '이 아니에요', '예요', '은 아니에요'],
    correctIndex: 1,
    explanationSi: '가방 (ㅇ 받침 ඇත) නිසා "이 아니에요" යෙදේ.',
  },
  {
    id: 'ch2_a2_q5',
    moduleId: 'chapter2',
    promptSi: '"저의 가방" (මගේ බෑගය) යන්න කතාබහේදී කෙටි වන නිවැරදි ආකාරය කුමක්ද?',
    options: ['제 가방', '내 가방이에요 (ආචාරශීලී)', '너 가방', '우리의 가방'],
    correctIndex: 0,
    explanationSi: '저 + 의 → 제 (ආචාරශීලීව "මගේ").',
  },
  {
    id: 'ch2_a2_q6',
    moduleId: 'chapter2',
    promptSi: 'පහත වචන අතුරින් "කණ්ණාඩිය (මූණ බලන)" යන්න කුමක්ද?',
    options: ['안경', '거울', '화장품', '빗'],
    correctIndex: 1,
    explanationSi: '거울 = මූණ බලන කණ්ණාඩිය, 안경 = ඇස් කණ්ණාඩිය.',
  },
  {
    id: 'ch2_a2_q7',
    moduleId: 'chapter2',
    promptSi: 'සංවාදය අසා පිළිතුරු දෙන්න: 아궁ගේ අතේ ඇති ඡායාරූපය කාගේද?',
    audioText: '아궁 씨, 이건 마두 씨의 가방이에요? 아니요, 제 가방이에요. 이건 뭐예요? 마두 씨의 가족사진이에요.',
    options: ['아궁ගේ පවුලේ ඡායාරූපය', '유수프ගේ පවුලේ ඡායාරූපය', '마두ගේ පවුලේ ඡායාරූපය', '유진ගේ පවුලේ ඡායාරූපය'],
    correctIndex: 2,
    explanationSi: '아궁 පැවසුවේ "마두 씨의 가족사진이에요" (මාධුගේ පවුලේ ඡායාරූපය) යනුවෙනි.',
  },
  {
    id: 'ch2_a2_q8',
    moduleId: 'chapter2',
    promptSi: 'වැඩ ඇරී නිවසට යන විට භාවිතා කරන ප්‍රයෝජනවත් යෙදුම කුමක්ද?',
    audioText: '내일 뵙겠습니다.',
    options: ['잘 부탁드립니다.', '내일 뵙겠습니다.', '실례합니다.', '천만에요.'],
    correctIndex: 1,
    explanationSi: '내일 뵙겠습니다. = හෙට හමුවෙමු (වැඩ අවසන් වී පිටව යන විට).',
  },
];

export const CHAPTER2_ASSIGNMENT_SET_3: BeginnerQuizQuestion[] = [
  {
    id: 'ch2_a3_q1',
    moduleId: 'chapter2',
    promptSi: 'කොරියාවේ අඩු මිලට භාණ්ඩ මිලදී ගැනීමේදී දෙවන අත් භාණ්ඩ (중고 거래) සඳහා භාවිතා කරන ප්‍රසිද්ධ යෙදුම කුමක්ද?',
    options: ['당근 (Carrot/Danggeun)', '달력', '전단지', '여권'],
    correctIndex: 0,
    explanationSi: '당근 යනු එකම ප්‍රදේශයේ පදිංචි අය අතර සෘජු දෙවන අත් භාණ්ඩ හුවමාරුවට භාවිතා කරන යෙදුමයි.',
  },
  {
    id: 'ch2_a3_q2',
    moduleId: 'chapter2',
    promptSi: 'සුපිරි වෙළඳසැල්වල "1+1" යන්නෙන් අදහස් කරන්නේ කුමක්ද?',
    options: ['මිල 10% අඩු කිරීම', 'එකක් මිලදී ගත් විට තව එකක් නොමිලේ', 'දෙවන අත් භාණ්ඩයක්', 'ඔන්ලයින් කූපනයක්'],
    correctIndex: 1,
    explanationSi: '1+1 යනු භාණ්ඩයක් මිලදී ගැනීමේදී තවත් එකක් නොමිලේ හිමිවීමයි.',
  },
  {
    id: 'ch2_a3_q3',
    moduleId: 'chapter2',
    promptSi: 'ප්‍රකාශිත ශ්‍රවණය අසා හිස්තැනට ගැළපෙන වචනය තෝරන්න: "이것은 (       )입니다."',
    audioText: '이것은 달력입니다.',
    options: ['침대', '달력', '지폐', '여권'],
    correctIndex: 1,
    explanationSi: 'ශ්‍රවණය: 이것은 달력입니다.',
  },
  {
    id: 'ch2_a3_q4',
    moduleId: 'chapter2',
    promptSi: 'ප්‍රශ්නයට සවන් දී නිවැරදි පිළිතුර තෝරන්න.',
    audioText: '이건 휴대폰이에요?',
    options: ['네, 휴대폰을 사요.', '네, 휴대폰을 주세요.', '아니요, 휴대폰이 없어요.', '아니요, 휴대폰이 아니에요.'],
    correctIndex: 3,
    explanationSi: '"이건 휴대폰이에요?" (මේක දුරකථනයක්ද?) යන ප්‍රශ්නයට "아니요, 휴대폰이 아니에요." (නැහැ, දුරකථනයක් නොවේ) නිවැරදිය.',
  },
  {
    id: 'ch2_a3_q5',
    moduleId: 'chapter2',
    promptSi: 'දෙදෙනා කතා කරන්නේ කුමක් පිළිබඳවද?',
    audioText: '가방에 뭐가 있어요? 열쇠하고 지갑이 있어요. 그리고 여권도 있어요.',
    options: ['국적 (ජාතිකත්වය)', '나이 (වයස)', '물건 (භාණ්ඩ)', '직업 (රැකියාව)'],
    correctIndex: 2,
    explanationSi: '열쇠(යතුර), 지갑(පසුම්බිය), 여권(පාස්පෝට්) යනු භාණ්ඩ (물건) වේ.',
  },
  {
    id: 'ch2_a3_q6',
    moduleId: 'chapter2',
    promptSi: 'පහත වාක්‍ය අතරින් ව්‍යාකරණානුකූලව නිවැරදි වාක්‍යය කුමක්ද?',
    options: ['달력이 아니에요.', '지갑는 없어요.', '동생가 운전기사예요.', '열쇠은 책상 위에 있어요.'],
    correctIndex: 0,
    explanationSi: '달력 ට 받침 ඇති නිසා "달력이 아니에요" නිවැරදිය.',
  },
  {
    id: 'ch2_a3_q7',
    moduleId: 'chapter2',
    promptSi: '"가방" යන වචනයට සම්බන්ධ කාණ්ඩය කුමක්ද?',
    options: ['나라 (රට)', '물건 (භාණ්ඩ)', '장소 (ස්ථානය)', '음식 (ආහාර)'],
    correctIndex: 1,
    explanationSi: '가방 (බෑගය) යනු භාණ්ඩයකි (물건).',
  },
  {
    id: 'ch2_a3_q8',
    moduleId: 'chapter2',
    promptSi: '"이건 한국어로 뭐예요?" (මේක කොරියානු භාෂාවෙන් මොකක්ද?) යන්නට ගැළපෙන පිළිතුර තෝරන්න.',
    audioText: '이건 한국어로 뭐예요?',
    options: ['한국에서 왔어요.', '그건 이불이에요.', '제 것이 아니에요.', '책상 위에 있어요.'],
    correctIndex: 1,
    explanationSi: 'මොකක්දැයි ඇසූ විට "그건 이불이에요." (ඒක බ්ලැන්කට්ටුවක්) ලෙස පිළිතුරු දෙයි.',
  },
];

export const CHAPTER2_ALL_ASSIGNMENTS_TOTAL =
  CHAPTER2_ASSIGNMENT_SET_1.length +
  CHAPTER2_ASSIGNMENT_SET_2.length +
  CHAPTER2_ASSIGNMENT_SET_3.length;

export const CHAPTER2_TEACHER_LESSONS: Record<
  string,
  import('./chapter1SelfIntroData').TeacherGuidedLesson
> = {
  overview: {
    id: 'overview',
    titleSi: 'දෙවන පාඩම: 생활용품 · දෛනික අවශ්‍ය ද්‍රව්‍ය (Book p.60)',
    segments: [
      {
        lang: 'si',
        text: 'ආයුබෝවන්! අද අපි දෙවන පාඩම වන "දෛනික අවශ්‍ය ද්‍රව්‍ය" (생활용품) ඉගෙන ගනිමු. මෙහිදී භාණ්ඩයක නම අසන හා පිළිතුරු දෙන ආකාරය ඉගෙන ගනී.',
        labelSi: 'දෙවන පාඩමේ හැඳින්වීම',
      },
      {
        lang: 'ko',
        text: '이건 뭐예요? 열쇠예요.',
        labelSi: 'මේක මොකක්ද? යතුරක්. (이건 뭐예요? 열쇠예요.)',
        koreanText: '이건 뭐예요? 열쇠예요.',
      },
    ],
  },
  vocab1: {
    id: 'vocab1',
    titleSi: 'කාර්යාල භාණ්ඩ සහ 이것 / 그것 / 저것 පෙන්වීම (Book p.61)',
    segments: [
      {
        lang: 'si',
        text: 'කතා කරන්නාට ළඟ දේ "이것" (මෙය), අසන්නාට ළඟ දේ "그것" (ඕක), දෙදෙනාටම දුරින් ඇති දේ "저것" (අරක) ලෙස හඳුන්වයි.',
        labelSi: 'ස්ථාන පෙන්වීමේ සර්වනාම 3',
      },
      {
        lang: 'ko',
        text: '이것, 그것, 저것, 무엇',
        labelSi: '이것 (මෙය) · 그것 (ඕක) · 저것 (අරක) · 뭐예요? (මොකක්ද?)',
        koreanText: '이것, 그것, 저것, 무엇',
      },
      {
        lang: 'si',
        text: 'කාර්යාලයේ නිතර භාවිතා වන පැන්සල, පෑන, කතුර, කටර් පිහිය සහ කැලැන්ඩරය කොරියානු භාෂාවෙන් කියන ආකාරය අසන්න.',
        labelSi: 'කාර්යාල භාණ්ඩ උච්චාරණය',
      },
      {
        lang: 'ko',
        text: '연필, 볼펜, 가위, 칼, 시계, 달력, 컴퓨터, 안경, 휴대폰',
        labelSi: '연필 · 볼펜 · 가위 · 칼 · 시계 · 달력 · 컴퓨터 · 안경 · 휴대폰',
        koreanText: '연필, 볼펜, 가위, 칼, 시계, 달력',
      },
    ],
  },
  grammar1: {
    id: 'grammar1',
    titleSi: 'ව්‍යාකරණ 1: 이에요 / 예요 පැහැදිලි කිරීම (Book p.62)',
    segments: [
      {
        lang: 'si',
        text: 'යමක් හඳුන්වා දීමට "예요 / 이에요" යොදයි. නාම පදයේ අවසානයේ හල් අකුරක් (받침) ඇත්නම් "이에요" ද, හල් නැත්නම් "예요" ද එක් කරන්න.',
        labelSi: '이에요 / 예요 රීතිය (받침 O -> 이에요 / 받침 X -> 예요)',
      },
      {
        lang: 'ko',
        text: '가방이에요. 시계예요. 휴대폰이에요. 가위예요.',
        labelSi: '가방이에요 (받침 ㅇ) · 시계예요 (받침 X) · 휴대폰이에요 · 가위예요',
        koreanText: '가방이에요. 시계예요.',
      },
    ],
  },
  dialogue1: {
    id: 'dialogue1',
    titleSi: 'පළමු දෙබස (자하라 & 유진) සහ ㅜ, ㅡ උච්චාරණය (Book p.63)',
    segments: [
      {
        lang: 'si',
        text: 'පළමු දෙබසේදී සහරා සහ යුජින් කාර්යාලයේ ඇති දින දර්ශනය සහ ඔරලෝසුව පෙන්වා අසන සංවාදය අසන්න.',
        labelSi: 'පළමු දෙබස (Track 34)',
      },
      {
        lang: 'ko',
        text: '유진 씨, 이건 뭐예요? 달력이에요. 저건 뭐예요? 아, 저건 시계예요.',
        labelSi: 'මේක මොකක්ද? කැලැන්ඩරයක්. අරක මොකක්ද? ඔරලෝසුවක්.',
        koreanText: '유진 씨, 이건 뭐예요? 달력이에요. 저건 뭐예요? 아, 저건 시계예요.',
      },
      {
        lang: 'si',
        text: '"ㅜ" කියන විට තොල් ඉදිරියට රවුම් කර "උ" ලෙසත්, "ㅡ" කියන විට තොල් දෙපසට විහිදා පැතලිව "එඋ" ලෙසත් ශබ්ද කරන්න.',
        labelSi: 'ㅜ සහ ㅡ උච්චාරණ වෙනස (Track 35)',
      },
      {
        lang: 'ko',
        text: '구름, 그네, 구두, 그림',
        labelSi: '구름 (වලාකුළ) : 그네 (ඔන්චිල්ලාව) · 구두 (සපත්තු) : 그림 (චිත්‍රය)',
        koreanText: '구름, 그네, 구두, 그림',
      },
    ],
  },
  vocab2: {
    id: 'vocab2',
    titleSi: 'දෛනික අවශ්‍ය භාණ්ඩ 12 උච්චාරණය (Book p.64)',
    segments: [
      {
        lang: 'si',
        text: 'නේවාසිකාගාරයේ සහ එදිනෙදා ගමන් බිමන්වල අත්‍යවශ්‍ය භාණ්ඩ 12 කොරියානු භාෂාවෙන් හඳුනා ගනිමු.',
        labelSi: 'එදිනෙදා භාණ්ඩ 12',
      },
      {
        lang: 'ko',
        text: '휴지, 가족사진, 여권, 지갑, 열쇠, 가방',
        labelSi: 'ටිෂූ · පවුලේ ඡායාරූපය · පාස්පෝට් · මුදල් පසුම්බිය · යතුර · බෑගය',
        koreanText: '휴지, 가족사진, 여권, 지갑, 열쇠, 가방',
      },
      {
        lang: 'si',
        text: 'මීළඟට කුඩය, රූපලාවණ්‍ය ආලේපන, කණ්ණාඩිය, පනාව, කොට්ටය සහ බ්ලැන්කට්ටුව යන වචන අසන්න.',
        labelSi: 'නේවාසිකාගාර භාණ්ඩ',
      },
      {
        lang: 'ko',
        text: '우산, 화장품, 거울, 빗, 베개, 이불',
        labelSi: '우산 · 화장품 · 거울 · 빗 · 베개 · 이불',
        koreanText: '우산, 화장품, 거울, 빗, 베개, 이불',
      },
    ],
  },
  grammar2: {
    id: 'grammar2',
    titleSi: 'ව්‍යාකරණ 2: 이/가 아니에요 (නොවේ) පැහැදිලි කිරීම (Book p.65)',
    segments: [
      {
        lang: 'si',
        text: 'යමක් "නොවේ" යැයි කීමට නාම පදයට 받침 ඇත්නම් "이 아니에요" ද, 받침 නැත්නම් "가 아니에요" ද යොදයි.',
        labelSi: 'නැත අරුත දෙන 이/가 아니에요 රීතිය',
      },
      {
        lang: 'ko',
        text: '이것은 가방이 아니에요. 그것은 휴지가 아니에요.',
        labelSi: '가방이 아니에요 (받침 ㅇ -> 이) · 휴지가 아니에요 (받침 X -> 가)',
        koreanText: '이것은 가방이 아니에요. 그것은 휴지가 아니에요.',
      },
    ],
  },
  dialogue2: {
    id: 'dialogue2',
    titleSi: 'දෙවන දෙබස (유수프 & 아궁), 의 (ගේ) සහ 한국어로 뭐예요? (Book p.66)',
    segments: [
      {
        lang: 'si',
        text: 'අයිතිය පෙන්වීමට නමට පසුව "의" (ගේ) යොදයි. කථනයේදී "마두 씨의 가방" [මාදු සි-ඒ කාබං] ලෙස මෘදුව උච්චාරණය වේ.',
        labelSi: 'අයිතිය දැක්වීමේ 의 නිපාතය (Track 36)',
      },
      {
        lang: 'ko',
        text: '아궁 씨, 이건 마두 씨의 가방이에요? 아니요, 제 가방이에요.',
        labelSi: 'මේක මාධුගේ බෑගයද? නැහැ, මගේ බෑගය.',
        koreanText: '아궁 씨, 이건 마두 씨의 가방이에요? 아니요, 제 가방이에요.',
      },
      {
        lang: 'si',
        text: 'කොරියානු වචනයක් නොදන්නා විට "මේක කොරියානු භාෂාවෙන් මොකක්ද?" යැයි මෙලෙස අසන්න.',
        labelSi: 'ප්‍රයෝජනවත් යෙදුම (Track 37)',
      },
      {
        lang: 'ko',
        text: '이건 한국어로 뭐예요? 마두 씨의 가족사진이에요.',
        labelSi: '이건 한국어로 뭐예요? (මේක කොරියානු භාෂාවෙන් මොකක්ද?)',
        koreanText: '이건 한국어로 뭐예요?',
      },
    ],
  },
  culture: {
    id: 'culture',
    titleSi: 'කොරියාවේ අඩු මිලට භාණ්ඩ මිලදී ගැනීමේ ක්‍රම (Book p.67)',
    segments: [
      {
        lang: 'si',
        text: 'කොරියාවේ මහා සුපිරි වෙළඳසැල්වල 1+1 වට්ටම්, ඔන්ලයින් වෙළඳසැල්වල කූපන් සහ "당근" වැනි දෙවන අත් යෙදුම් හරහා ලාභදායීව භාණ්ඩ මිලදී ගත හැකිය.',
        labelSi: 'සාප්පු සවාරි උපදෙස් 3',
      },
      {
        lang: 'ko',
        text: '대형 마트, 온라인 쇼핑몰, 중고 거래 플랫폼',
        labelSi: '대형 마트 (සුපිරි වෙළඳසැල්) · 온라인 쇼핑몰 · 중고 거래 (당근)',
        koreanText: '대형 마트, 온라인 쇼핑몰, 중고 거래 플랫폼',
      },
    ],
  },
  practice_ubt: {
    id: 'practice_ubt',
    titleSi: 'දෙවන පාඩමේ පැවරුම් සහ UBT විභාග සූදානම (Book p.68–69)',
    segments: [
      {
        lang: 'si',
        text: 'කාර්යාල භාණ්ඩ, දෛනික භාණ්ඩ සහ 이에요/예요 · 이/가 아니에요 පැවරුම් කට්ටල 3 සම්පූර්ණ කර UBT විභාග 2 අරඹන්න.',
        labelSi: 'විභාග පුනරීක්ෂණය',
      },
      {
        lang: 'ko',
        text: '이건 여권이에요. 달력이 아니에요.',
        labelSi: 'මේක ගමන් බලපත්‍රයක්. කැලැන්ඩරයක් නොවේ.',
        koreanText: '이건 여권이에요. 달력이 아니에요.',
      },
    ],
  },
};

