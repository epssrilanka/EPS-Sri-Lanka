import type { BeginnerQuizQuestion } from './hangulData';

export const CHAPTER3_TEXTBOOK_PDF_URL =
  '/assets/aistudio/New_Syllabus_Lesson_03_Korean_Rawana_2026-2027_0741397882_e7551a0d.pdf';

export interface Chapter3VocabItem {
  id: string;
  num: number;
  korean: string;
  pronSi: string;
  meaningSi: string;
  english: string;
  hasBatcheem: boolean;
  exampleKo: string;
  exampleSi: string;
  group: 'bedroom' | 'living' | 'town' | 'house';
  imageUrl?: string;
}

export interface Chapter3DialogueLine {
  speaker: string;
  korean: string;
  pronSi: string;
  meaningSi: string;
}

export interface Chapter3PictureCard {
  id: string;
  imageUrl: string;
  questionKo: string;
  answerKo: string;
  answerSi: string;
  isExample?: boolean;
}

export const CHAPTER3_FURNITURE_ELECTRONICS: Chapter3VocabItem[] = [
  {
    id: 'ac',
    num: 1,
    korean: '에어컨',
    pronSi: 'එ-ඔ-ඛොන්',
    meaningSi: 'වායුසමීකරණය (A/C)',
    english: 'air conditioner',
    hasBatcheem: true,
    exampleKo: '방에 에어컨이 있어요.',
    exampleSi: 'කාමරයේ වායුසමීකරණයක් තියෙනවා.',
    group: 'bedroom',
  },
  {
    id: 'bed',
    num: 2,
    korean: '침대',
    pronSi: 'චිම්-දේ',
    meaningSi: 'ඇඳ',
    english: 'bed',
    hasBatcheem: false,
    exampleKo: '침대가 있어요.',
    exampleSi: 'ඇඳක් තියෙනවා.',
    group: 'bedroom',
    imageUrl: '/assets/chapter3/items/bed.jpg',
  },
  {
    id: 'chair',
    num: 3,
    korean: '의자',
    pronSi: 'උයි-ජා',
    meaningSi: 'පුටුව',
    english: 'chair',
    hasBatcheem: false,
    exampleKo: '의자가 있어요.',
    exampleSi: 'පුටුවක් තියෙනවා.',
    group: 'bedroom',
    imageUrl: '/assets/chapter3/exam/chair.jpg',
  },
  {
    id: 'desk',
    num: 4,
    korean: '책상',
    pronSi: 'චෙක්-සං',
    meaningSi: 'මේසය (පාඩම්/කාර්යාල)',
    english: 'desk',
    hasBatcheem: true,
    exampleKo: '방에 책상이 있어요.',
    exampleSi: 'කාමරයේ මේසයක් තියෙනවා.',
    group: 'bedroom',
    imageUrl: '/assets/chapter3/exam/desk.jpg',
  },
  {
    id: 'closet',
    num: 5,
    korean: '옷장',
    pronSi: 'ඔත්-ජං',
    meaningSi: 'ඇඳුම් අල්මාරිය',
    english: 'closet / wardrobe',
    hasBatcheem: true,
    exampleKo: '옷장이 없어요.',
    exampleSi: 'ඇඳුම් අල්මාරියක් නැහැ.',
    group: 'bedroom',
    imageUrl: '/assets/chapter3/exam/closet.jpg',
  },
  {
    id: 'sofa',
    num: 6,
    korean: '소파',
    pronSi: 'සෝ-පා',
    meaningSi: 'සෝෆාව',
    english: 'sofa',
    hasBatcheem: false,
    exampleKo: '거실에 소파가 있어요.',
    exampleSi: 'සාලයේ සෝෆාවක් තියෙනවා.',
    group: 'living',
  },
  {
    id: 'tv',
    num: 7,
    korean: '텔레비전',
    pronSi: 'තෙල්-ලේ-බි-ජොන්',
    meaningSi: 'රූපවාහිනිය',
    english: 'television',
    hasBatcheem: true,
    exampleKo: '거실에 텔레비전이 있어요.',
    exampleSi: 'සාලයේ රූපවාහිනියක් තියෙනවා.',
    group: 'living',
    imageUrl: '/assets/chapter3/items/tv.jpg',
  },
  {
    id: 'microwave',
    num: 8,
    korean: '전자레인지',
    pronSi: 'චොන්-ජා-රේ-ඉන්-ජි',
    meaningSi: 'මයික්‍රොවේව් උදුන',
    english: 'microwave',
    hasBatcheem: false,
    exampleKo: '전자레인지가 없어요.',
    exampleSi: 'මයික්‍රොවේව් උදුනක් නැහැ.',
    group: 'living',
  },
  {
    id: 'washer',
    num: 9,
    korean: '세탁기',
    pronSi: 'සේ-තක්-ගි',
    meaningSi: 'රෙදි සෝදන යන්ත්‍රය',
    english: 'washer',
    hasBatcheem: false,
    exampleKo: '세탁기가 있어요.',
    exampleSi: 'රෙදි සෝදන යන්ත්‍රයක් තියෙනවා.',
    group: 'living',
  },
  {
    id: 'fridge',
    num: 10,
    korean: '냉장고',
    pronSi: 'නෙං-ජං-ගෝ',
    meaningSi: 'ශීතකරණය',
    english: 'refrigerator',
    hasBatcheem: false,
    exampleKo: '부엌에 냉장고가 있어요.',
    exampleSi: 'කුස්සියේ ශීතකරණයක් තියෙනවා.',
    group: 'living',
  },
  {
    id: 'vacuum',
    num: 11,
    korean: '청소기',
    pronSi: 'චොං-සෝ-ගි',
    meaningSi: 'වැකියුම් ක්ලීනරය',
    english: 'vacuum cleaner',
    hasBatcheem: false,
    exampleKo: '청소기가 없어요.',
    exampleSi: 'වැකියුම් ක්ලීනරයක් නැහැ.',
    group: 'living',
    imageUrl: '/assets/chapter3/items/vacuum.jpg',
  },
  {
    id: 'table',
    num: 12,
    korean: '식탁',
    pronSi: 'සික්-තක්',
    meaningSi: 'කෑම මේසය',
    english: 'dining table',
    hasBatcheem: true,
    exampleKo: '식탁이 있어요.',
    exampleSi: 'කෑම මේසයක් තියෙනවා.',
    group: 'living',
    imageUrl: '/assets/chapter3/items/table.jpg',
  },
];

export const CHAPTER3_P71_DRILLS: Chapter3PictureCard[] = [
  {
    id: 'p71_ex',
    imageUrl: '/assets/chapter3/items/bed.jpg',
    questionKo: '이건 뭐예요?',
    answerKo: '침대예요.',
    answerSi: 'ඇඳක්.',
    isExample: true,
  },
  {
    id: 'p71_1',
    imageUrl: '/assets/chapter3/items/table.jpg',
    questionKo: '이건 뭐예요?',
    answerKo: '식탁이에요.',
    answerSi: 'කෑම මේසයක්.',
  },
  {
    id: 'p71_2',
    imageUrl: '/assets/chapter3/items/tv.jpg',
    questionKo: '이건 뭐예요?',
    answerKo: '텔레비전이에요.',
    answerSi: 'රූපවාහිනියක්.',
  },
  {
    id: 'p71_3',
    imageUrl: '/assets/chapter3/items/vacuum.jpg',
    questionKo: '이건 뭐예요?',
    answerKo: '청소기예요.',
    answerSi: 'වැකියුම් ක්ලීනරයක්.',
  },
];

export const CHAPTER3_GRAMMAR1_DRILLS = [
  { id: 1, noun: '침대', exists: true, particle: '가', answerKo: '침대가 있어요.', meaningSi: 'ඇඳක් තියෙනවා.' },
  { id: 2, noun: '소파', exists: false, particle: '가', answerKo: '소파가 없어요.', meaningSi: 'සෝෆාවක් නැහැ.' },
  { id: 3, noun: '식탁', exists: true, particle: '이', answerKo: '식탁이 있어요.', meaningSi: 'කෑම මේසයක් තියෙනවා.' },
  { id: 4, noun: '옷장', exists: false, particle: '이', answerKo: '옷장이 없어요.', meaningSi: 'අල්මාරියක් නැහැ.' },
];

export const CHAPTER3_GRAMMAR1_ROOM_QA = [
  { q: '청소기가 있어요?', a: '아니요, 청소기가 없어요.', si: 'වැකියුම් ක්ලීනරයක් තියෙනවද? නැහැ, නැහැ.', isExample: true },
  { q: '에어컨이 있어요?', a: '네, 에어컨이 있어요.', si: 'වායුසමීකරණයක් තියෙනවද? ඔව්, තියෙනවා.' },
  { q: '냉장고가 있어요?', a: '아니요, 냉장고가 없어요.', si: 'ශීතකරණයක් තියෙනවද? නැහැ, නැහැ.' },
  { q: '텔레비전이 있어요?', a: '네, 텔레비전이 있어요.', si: 'රූපවාහිනියක් තියෙනවද? ඔව්, තියෙනවා.' },
];

export const CHAPTER3_DIALOGUE_1: Chapter3DialogueLine[] = [
  {
    speaker: '다라 (දාරා)',
    korean: '침대가 있어요?',
    pronSi: 'චිම්-දේ-ගා ඉත්-සෝ-යෝ?',
    meaningSi: 'ඇඳක් තියෙනවද?',
  },
  {
    speaker: '프엉 (පුඔං)',
    korean: '네, 침대가 있어요.',
    pronSi: 'නේ, චිම්-දේ-ගා ඉත්-සෝ-යෝ.',
    meaningSi: 'ඔව්, ඇඳක් තියෙනවා.',
  },
  {
    speaker: '다라 (දාරා)',
    korean: '옷장도 있어요?',
    pronSi: 'ඔත්-ජං-දෝ ඉත්-සෝ-යෝ?',
    meaningSi: 'ඇඳුම් අල්මාරියකුත් තියෙනවද?',
  },
  {
    speaker: '프엉 (පුඔං)',
    korean: '아니요, 옷장은 없어요. 소파가 있어요.',
    pronSi: 'ආ-නි-යෝ, ඔත්-ජං-ග්න් ඔප්-සෝ-යෝ. සෝ-පා-ගා ඉත්-සෝ-යෝ.',
    meaningSi: 'නැහැ, අල්මාරියක් නැහැ. සෝෆාවක් තියෙනවා.',
  },
];

export const CHAPTER3_PLACES_TOWN: Chapter3VocabItem[] = [
  { id: 'company', num: 1, korean: '회사', pronSi: 'හ්වේ-සා', meaningSi: 'සමාගම / සේවා ස්ථානය', english: 'workplace', hasBatcheem: false, exampleKo: '회사에 있어요.', exampleSi: 'සමාගමේ ඉන්නවා.', group: 'town', imageUrl: '/assets/chapter3/items/company.jpg' },
  { id: 'restaurant', num: 2, korean: '식당', pronSi: 'සික්-දං', meaningSi: 'ආපනශාලාව / හෝටලය', english: 'restaurant', hasBatcheem: true, exampleKo: '식당에 있어요.', exampleSi: 'ආපනශාලාවේ ඉන්නවා.', group: 'town', imageUrl: '/assets/chapter3/items/restaurant.jpg' },
  { id: 'bank', num: 3, korean: '은행', pronSi: 'උන්-හෙං', meaningSi: 'බැංකුව', english: 'bank', hasBatcheem: true, exampleKo: '여기는 은행입니다.', exampleSi: 'මෙතන බැංකුව.', group: 'town' },
  { id: 'coffee_shop', num: 4, korean: '커피숍', pronSi: 'ඛො-පි-ෂොප්', meaningSi: 'කෝපි හල', english: 'coffee shop', hasBatcheem: true, exampleKo: '커피숍에 있어요.', exampleSi: 'කෝපි හලේ ඉන්නවා.', group: 'town' },
  { id: 'conv_store', num: 5, korean: '편의점', pronSi: 'ප්යොන්-උයි-ජොම්', meaningSi: 'පැය 24 සුපිරි වෙළඳසැල', english: 'convenience store', hasBatcheem: true, exampleKo: '편의점에 있어요.', exampleSi: 'පහසුකම් වෙළඳසැලේ ඉන්නවා.', group: 'town', imageUrl: '/assets/chapter3/items/convenience_store.jpg' },
  { id: 'market', num: 6, korean: '시장', pronSi: 'සි-ජං', meaningSi: 'වෙළඳපොළ (මාකට්)', english: 'market', hasBatcheem: true, exampleKo: '근처에 시장이 있어요.', exampleSi: 'අසල වෙළඳපොළක් තියෙනවා.', group: 'town' },
  { id: 'hair_salon', num: 7, korean: '미용실', pronSi: 'මි-යොං-සිල්', meaningSi: 'රූපලාවණ්‍යාගාරය (සැලෝන්)', english: 'hair salon', hasBatcheem: true, exampleKo: '미용실에 있어요.', exampleSi: 'සැලෝන් එකේ ඉන්නවා.', group: 'town', imageUrl: '/assets/chapter3/items/hair_salon.jpg' },
  { id: 'supermarket', num: 8, korean: '슈퍼마켓', pronSi: 'ෂු-පො-මා-ඛෙත්', meaningSi: 'සුපිරි වෙළඳසැල', english: 'supermarket', hasBatcheem: true, exampleKo: '슈퍼마켓에 가요.', exampleSi: 'සුපිරි වෙළඳසැලට යනවා.', group: 'town' },
  { id: 'pharmacy', num: 9, korean: '약국', pronSi: 'යක්-ගුක්', meaningSi: 'ඖෂධහල (ෆාමසිය)', english: 'pharmacy', hasBatcheem: true, exampleKo: '여기는 약국이에요.', exampleSi: 'මෙතන ෆාමසිය.', group: 'town', imageUrl: '/assets/chapter3/items/pharmacy.jpg' },
  { id: 'hospital', num: 10, korean: '병원', pronSi: 'ප්යොං-වොන්', meaningSi: 'රෝහල', english: 'hospital', hasBatcheem: true, exampleKo: '병원에 있어요.', exampleSi: 'රෝහලේ ඉන්නවා.', group: 'town', imageUrl: '/assets/chapter3/items/hospital.jpg' },
  { id: 'post_office', num: 11, korean: '우체국', pronSi: 'උ-චේ-ගුක්', meaningSi: 'තැපැල් කාර්යාලය', english: 'post office', hasBatcheem: true, exampleKo: '우체국에 있어요.', exampleSi: 'තැපැල් කාර්යාලයේ ඉන්නවා.', group: 'town' },
];

export const CHAPTER3_PLACES_HOUSE: Chapter3VocabItem[] = [
  { id: 'house', num: 12, korean: '집', pronSi: 'චිප්', meaningSi: 'නිවස', english: 'house', hasBatcheem: true, exampleKo: '집에 있어요.', exampleSi: 'නිවසේ ඉන්නවා.', group: 'house', imageUrl: '/assets/chapter3/items/house.jpg' },
  { id: 'room', num: 13, korean: '방', pronSi: 'පං', meaningSi: 'කාමරය', english: 'room', hasBatcheem: true, exampleKo: '방에 침대가 있어요.', exampleSi: 'කාමරයේ ඇඳ තියෙනවා.', group: 'house' },
  { id: 'restroom', num: 14, korean: '화장실', pronSi: 'හ්වා-ජං-සිල්', meaningSi: 'වැසිකිළිය / නාන කාමරය', english: 'restroom', hasBatcheem: true, exampleKo: '화장실에 있어요.', exampleSi: 'වැසිකිළියේ ඉන්නවා.', group: 'house', imageUrl: '/assets/chapter3/items/restroom.jpg' },
  { id: 'living_room', num: 15, korean: '거실', pronSi: 'කො-සිල්', meaningSi: 'සාලය', english: 'living room', hasBatcheem: true, exampleKo: '거실에 텔레비전이 있어요.', exampleSi: 'සාලයේ රූපවාහිනිය තියෙනවා.', group: 'house' },
  { id: 'kitchen', num: 16, korean: '부엌', pronSi: 'පු-ඔක්', meaningSi: 'කුස්සිය / මුළුතැන්ගෙය', english: 'kitchen', hasBatcheem: true, exampleKo: '부엌에 냉장고가 있어요.', exampleSi: 'කුස්සියේ ශීතකරණය තියෙනවා.', group: 'house' },
];

export const CHAPTER3_LOCATION_POINTERS = [
  { korean: '여기', pronSi: 'යො-ගි', meaningSi: 'මෙතන (here)' },
  { korean: '거기', pronSi: 'කො-ගි', meaningSi: 'ඔතන / එතන (there)' },
  { korean: '저기', pronSi: 'චො-ගි', meaningSi: 'අරතන / අරහේ (over there)' },
  { korean: '어디', pronSi: 'ඔ-දි', meaningSi: 'කොහේද? (where)' },
  { korean: '기숙사', pronSi: 'කි-සුක්-සා', meaningSi: 'නේවාසිකාගාරය (dorm)' },
];

export const CHAPTER3_P74_DRILLS: Chapter3PictureCard[] = [
  { id: 'p74_ex', imageUrl: '/assets/chapter3/items/office.jpg', questionKo: '여기는 어디예요?', answerKo: '사무실이에요.', answerSi: 'කාර්යාලය.', isExample: true },
  { id: 'p74_1', imageUrl: '/assets/chapter3/items/pharmacy.jpg', questionKo: '여기는 어디예요?', answerKo: '약국이에요.', answerSi: 'ඖෂධහල (ෆාමසිය).' },
  { id: 'p74_2', imageUrl: '/assets/chapter3/items/company.jpg', questionKo: '여기는 어디예요?', answerKo: '회사예요.', answerSi: 'සමාගම.' },
  { id: 'p74_3', imageUrl: '/assets/chapter3/items/convenience_store.jpg', questionKo: '여기는 어디예요?', answerKo: '편의점이에요.', answerSi: 'පහසුකම් වෙළඳසැල.' },
  { id: 'p74_4', imageUrl: '/assets/chapter3/items/hair_salon.jpg', questionKo: '여기는 어디예요?', answerKo: '미용실이에요.', answerSi: 'සැලෝන් එක.' },
];

export const CHAPTER3_GRAMMAR2_SENTENCES = [
  { id: 0, place: '사무실', item: '컴퓨터', particle: '가', sentenceKo: '사무실에 컴퓨터가 있어요.', meaningSi: 'කාර්යාලයේ පරිගණකයක් තියෙනවා.', isExample: true },
  { id: 1, place: '부엌', item: '냉장고', particle: '가', sentenceKo: '부엌에 냉장고가 있어요.', meaningSi: 'කුස්සියේ ශීතකරණයක් තියෙනවා.' },
  { id: 2, place: '기숙사', item: '침대', particle: '가', sentenceKo: '기숙사에 침대가 있어요.', meaningSi: 'නේවාසිකාගාරයේ ඇඳක් තියෙනවා.' },
  { id: 3, place: '거실', item: '텔레비전', particle: '이', sentenceKo: '거실에 텔레비전이 있어요.', meaningSi: 'සාලයේ රූපවාහිනියක් තියෙනවා.' },
  { id: 4, place: '편의점', item: '전자레인지', particle: '가', sentenceKo: '편의점에 전자레인지가 있어요.', meaningSi: 'පහසුකම් වෙළඳසැලේ මයික්‍රොවේව් උදුනක් තියෙනවා.' },
  { id: 5, place: '방', item: '옷장', particle: '이', sentenceKo: '방에 옷장이 있어요.', meaningSi: 'කාමරයේ ඇඳුම් අල්මාරියක් තියෙනවා.' },
  { id: 6, place: '미용실', item: '의자', particle: '가', sentenceKo: '미용실에 의자가 있어요.', meaningSi: 'සැලෝන් එකේ පුටුවක් තියෙනවා.' },
];

export const CHAPTER3_GRAMMAR2_PICTURES: Chapter3PictureCard[] = [
  { id: 'g2_ex', imageUrl: '/assets/chapter3/items/hospital.jpg', questionKo: '닛차난 씨는 어디에 있어요?', answerKo: '병원에 있어요.', answerSi: 'රෝහලේ ඉන්නවා.', isExample: true },
  { id: 'g2_1', imageUrl: '/assets/chapter3/items/restaurant.jpg', questionKo: '다라 씨는 어디에 있어요?', answerKo: '식당에 있어요.', answerSi: 'ආපනශාලාවේ ඉන්නවා.' },
  { id: 'g2_2', imageUrl: '/assets/chapter3/items/house.jpg', questionKo: '아지자 씨는 어디에 있어요?', answerKo: '집에 있어요.', answerSi: 'නිවසේ ඉන්නවා.' },
  { id: 'g2_3', imageUrl: '/assets/chapter3/items/convenience_store.jpg', questionKo: '디안 씨는 어디에 있어요?', answerKo: '편의점에 있어요.', answerSi: 'පහසුකම් වෙළඳසැලේ ඉන්නවා.' },
  { id: 'g2_4', imageUrl: '/assets/chapter3/items/restroom.jpg', questionKo: '민민아웅 씨는 어디에 있어요?', answerKo: '화장실에 있어요.', answerSi: 'වැසිකිළියේ ඉන්නවා.' },
];

export const CHAPTER3_DIALOGUE_2: Chapter3DialogueLine[] = [
  {
    speaker: '마두 (මාධු)',
    korean: '닛차난 씨는 어디에 있어요?',
    pronSi: 'නිත්-චා-නන් සි-න්න් ඔ-දි-ඒ ඉත්-සෝ-යෝ?',
    meaningSi: 'නිත්චනන් කොහේද ඉන්නේ?',
  },
  {
    speaker: '자하라 (සහරා)',
    korean: '식당에 있어요.',
    pronSi: 'සික්-දං-ඒ ඉත්-සෝ-යෝ.',
    meaningSi: 'ආපනශාලාවේ ඉන්නවා.',
  },
  {
    speaker: '마두 (මාධු)',
    korean: '아지자 씨도 식당에 있어요?',
    pronSi: 'ආ-ජි-ජා සි-දෝ සික්-දං-ඒ ඉත්-සෝ-යෝ?',
    meaningSi: 'අසීසත් ආපනශාලාවේද ඉන්නේ?',
  },
  {
    speaker: '자하라 (සහරා)',
    korean: '아니요, 아지자 씨는 미용실에 있어요.',
    pronSi: 'ආ-නි-යෝ, ආ-ජි-ජා සි-න්න් මි-යොං-සි-රේ ඉත්-සෝ-යෝ.',
    meaningSi: 'නැහැ, අසීසා සැලෝන් එකේ ඉන්නවා.',
  },
];

export const CHAPTER3_CITIES = [
  {
    nameKo: '서울특별시 (서울)',
    roleSi: 'විශේෂ නගරය · දේශපාලන, ආර්ථික හා සංස්කෘතික මධ්‍යස්ථානය',
    descSi: 'කොරියාවේ විශාලතම නගරය වන අතර අවට ඉන්චොන් සහ ග්යොංගි සමඟ ජනගහනයෙන් 50%කට වඩා වාසය කරන 수도권 සාදයි.',
    imageUrl: '/assets/chapter3/culture/seoul_city.jpg',
    audioKo: '서울은 한국에서 가장 큰 도시로 정치, 경제, 문화의 중심지입니다.',
  },
  {
    nameKo: '부산광역시 · 인천 · 세종 · 대전 · 울산 · 대구 · 광주',
    roleSi: 'ස්වයං පාලන විශේෂ නගර 1 (세종) සහ මහ නගර 6',
    descSi: 'පූසාන් (부산) කොරියාවේ දෙවන විශාලතම නගරය හා ලෝක ප්‍රකට වරාය නගරයයි. ඉන්චොන් (인천) ප්‍රධාන ගුවන්තොටුපළ හා වරාය දොරටුවයි. සේජොං (세종) පරිපාලන අගනුවරයි.',
    imageUrl: '/assets/chapter3/culture/busan_city.jpg',
    audioKo: '부산은 한국에서 두 번째로 큰 도시로 아름다운 해변과 부산항이 있습니다.',
  },
];

export const CHAPTER3_ASSIGNMENT_SET_1: BeginnerQuizQuestion[] = [
  {
    id: 'ch3_a1_q1',
    moduleId: 'chapter3',
    promptSi: 'කාමරයක ඇඳුම් තබන අල්මාරිය හඳුන්වන කොරියානු වචනය කුමක්ද?',
    options: ['책상', '의자', '옷장', '식탁'],
    correctIndex: 2,
    explanationSi: '옷장 = ඇඳුම් අල්මාරිය, 책상 = මේසය, 의자 = පුටුව, 식탁 = කෑම මේසය.',
  },
  {
    id: 'ch3_a1_q2',
    moduleId: 'chapter3',
    promptSi: 'විද්‍යුත් උපකරණ අතුරින් "රෙදි සෝදන යන්ත්‍රය" කුමක්ද?',
    options: ['청소기', '냉장고', '세탁기', '전자레인지'],
    correctIndex: 2,
    explanationSi: '세탁기 = රෙදි සෝදන යන්ත්‍රය, 청소기 = වැකියුම් ක්ලීනරය, 냉장고 = ශීතකරණය.',
  },
  {
    id: 'ch3_a1_q3',
    moduleId: 'chapter3',
    promptSi: 'හිස්තැනට ගැළපෙන පදය තෝරන්න: 방에 침대(         ) 있어요.',
    options: ['이', '가', '에', '은'],
    correctIndex: 1,
    explanationSi: '침대 (대 ට 받침 නැත) නිසා "침대가 있어요" යෙදේ.',
  },
  {
    id: 'ch3_a1_q4',
    moduleId: 'chapter3',
    promptSi: 'හිස්තැනට ගැළපෙන පදය තෝරන්න: 거실에 텔레비전(         ) 없어요.',
    options: ['가', '이', '를', '도'],
    correctIndex: 1,
    explanationSi: '텔레비전 (ㄴ 받침 ඇත) නිසා "텔레비전이 없어요" යෙදේ.',
  },
  {
    id: 'ch3_a1_q5',
    moduleId: 'chapter3',
    promptSi: '"방에 책상이 있어요. 의자(    ) 있어요." (කාමරයේ මේසයක් තියෙනවා. පුටුවකුත් තියෙනවා.)',
    options: ['도', '가', '에', '는'],
    correctIndex: 0,
    explanationSi: 'යමක් අමතරව ඇති බව පැවසීමට ("-ත් / -ද") 도 නිපාතය යොදයි.',
  },
  {
    id: 'ch3_a1_q6',
    moduleId: 'chapter3',
    promptSi: 'කුස්සියේ ඇති "මයික්‍රොවේව් උදුන" සහ "ශීතකරණය" කුමක්ද?',
    options: ['전자레인지 · 냉장고', '에어컨 · 소파', '세탁기 · 옷장', '침대 · 청소기'],
    correctIndex: 0,
    explanationSi: '전자레인지 = මයික්‍රොවේව් උදුන, 냉장고 = ශීතකරණය.',
  },
  {
    id: 'ch3_a1_q7',
    moduleId: 'chapter3',
    promptSi: '"ㅚ" සහ "ㅟ" උච්චාරණයට උදාහරණ වන වචන යුගල තෝරන්න.',
    audioText: '외국, 가위',
    options: ['외국 · 가위', '우유 · 그림', '구름 · 의자', '아기 · 오리'],
    correctIndex: 0,
    explanationSi: '외국 (විදේශ රට) හි ㅚ ද, 가위 (කතුර) හි ㅟ ද ඇතුළත් වේ.',
  },
  {
    id: 'ch3_a1_q8',
    moduleId: 'chapter3',
    promptSi: 'දෙබසට අනුව පුඔංගේ කාමරයේ ඇති දේවල් මොනවාද?',
    audioText: '침대가 있어요? 네, 침대가 있어요. 옷장도 있어요? 아니요, 옷장은 없어요. 소파가 있어요.',
    options: ['ඇඳ සහ අල්මාරිය', 'ඇඳ සහ සෝෆාව', 'සෝෆාව සහ කෑම මේසය', 'අල්මාරිය පමණි'],
    correctIndex: 1,
    explanationSi: '침대가 있어요 (ඇඳ ඇත), 소파가 있어요 (සෝෆාව ඇත).',
  },
];

export const CHAPTER3_ASSIGNMENT_SET_2: BeginnerQuizQuestion[] = [
  {
    id: 'ch3_a2_q1',
    moduleId: 'chapter3',
    promptSi: 'බෙහෙත් ගැනීමට යන "ඖෂධහල (ෆාමසිය)" හඳුන්වන කොරියානු වචනය කුමක්ද?',
    options: ['병원', '약국', '은행', '우체국'],
    correctIndex: 1,
    explanationSi: '약국 = ෆාමසිය, 병원 = රෝහල, 은행 = බැංකුව, 우체국 = තැපැල් කාර්යාලය.',
  },
  {
    id: 'ch3_a2_q2',
    moduleId: 'chapter3',
    promptSi: 'කොණ්ඩය කැපීමට යන "රූපලාවණ්‍යාගාරය (සැලෝන්)" කුමක්ද?',
    options: ['미용실', '편의점', '식당', '시장'],
    correctIndex: 0,
    explanationSi: '미용실 = කොණ්ඩා සැලෝන් එක.',
  },
  {
    id: 'ch3_a2_q3',
    moduleId: 'chapter3',
    promptSi: 'නිවසක කොටස් අතුරින් "කුස්සිය" සහ "සාලය" පිළිවෙළින් කුමක්ද?',
    options: ['방 · 화장실', '부엌 · 거실', '거실 · 부엌', '집 · 기숙사'],
    correctIndex: 1,
    explanationSi: '부엌 = කුස්සිය, 거실 = සාලය.',
  },
  {
    id: 'ch3_a2_q4',
    moduleId: 'chapter3',
    promptSi: 'යමෙකු සිටින ස්ථානය දැක්වීමට නාම පදයට පසුව යොදන ස්ථාන නිපාතය කුමක්ද?',
    promptKo: '다라 씨는 회사(     ) 있어요.',
    options: ['은', '이', '에', '를'],
    correctIndex: 2,
    explanationSi: 'පුද්ගලයෙකු හෝ වස්තුවක් පවතින ස්ථානය පෙන්වීමට "에" (회사에 있어요) යොදයි.',
  },
  {
    id: 'ch3_a2_q5',
    moduleId: 'chapter3',
    promptSi: '"닛차난 씨는 어디에 있어요?" (නිත්චනන් කොහේද ඉන්නේ?) යන්නට ගැළපෙන පිළිතුර තෝරන්න.',
    audioText: '닛차난 씨는 어디에 있어요? 식당에 있어요.',
    options: ['식당에 있어요.', '식당이 아니에요.', '네, 식당이에요.', '식당은 커요.'],
    correctIndex: 0,
    explanationSi: '어디에 있어요? යන්නට "[ස්ථානය]에 있어요." ලෙස පිළිතුරු දෙයි.',
  },
  {
    id: 'ch3_a2_q6',
    moduleId: 'chapter3',
    promptSi: '"여기, 거기, 저기, 어디" පිළිවෙළින් තේරුම් දෙන්නේ මොනවාද?',
    options: ['මෙතන · ඔතන · අරතන · කොහේද', 'මෙය · එය · අරක · කුමක්ද', 'මම · ඔබ · අපි · කවුද', 'උදේ · දවල් · රෑ · අද'],
    correctIndex: 0,
    explanationSi: '여기(මෙතන), 거기(ඔතන), 저기(අරතන), 어디(කොහේද).',
  },
  {
    id: 'ch3_a2_q7',
    moduleId: 'chapter3',
    promptSi: '"පැය 24 පහසුකම් වෙළඳසැල" හඳුන්වන කොරියානු වචනය කුමක්ද?',
    options: ['슈퍼마켓', '편의점', '시장', '커피숍'],
    correctIndex: 1,
    explanationSi: '편의점 = Convenience store.',
  },
  {
    id: 'ch3_a2_q8',
    moduleId: 'chapter3',
    promptSi: 'ප්‍රධානියා උපදෙසක් දුන් විට "තේරුණා / එසේය" යනුවෙන් පිළිතුරු දීමට භාවිතා කරන ප්‍රකාශනය කුමක්ද?',
    audioText: '네, 반장님. 알겠습니다.',
    options: ['알겠습니다.', '미안합니다.', '안녕히 가세요.', '처음 뵙겠습니다.'],
    correctIndex: 0,
    explanationSi: '알겠습니다. = තේරුණා / හොඳයි (Understood).',
  },
];

export const CHAPTER3_ASSIGNMENT_SET_3: BeginnerQuizQuestion[] = [
  {
    id: 'ch3_a3_q1',
    moduleId: 'chapter3',
    promptSi: 'දකුණු කොරියාවේ පරිපාලන අගනුවර (특별자치시 - රජයේ අමාත්‍යාංශ පිහිටි නගරය) කුමක්ද?',
    options: ['서울', '세종', '부산', '대구'],
    correctIndex: 1,
    explanationSi: '세종특별자치시 2012දී රජයේ පරිපාලන කටයුතු සඳහා පිහිටුවන ලදී.',
  },
  {
    id: 'ch3_a3_q2',
    moduleId: 'chapter3',
    promptSi: 'අලංකාර වෙරළ තීරයන් සහ ලෝක ප්‍රසිද්ධ වරාය (부산항) ඇති කොරියාවේ දෙවන විශාලතම නගරය කුමක්ද?',
    options: ['대전', '광주', '부산', '울산'],
    correctIndex: 2,
    explanationSi: '부산 යනු දකුණු කොරියාවේ දෙවන විශාලතම නගරය හා ප්‍රධාන වරාය නගරයයි.',
  },
  {
    id: 'ch3_a3_q3',
    moduleId: 'chapter3',
    promptSi: '"소파" (සෝෆාව) යන වචනයට අදාළ ප්‍රධාන කාණ්ඩය කුමක්ද?',
    options: ['계절 (සෘතු)', '날씨 (කාලගුණය)', '가구 (ගෘහ භාණ්ඩ)', '취미 (විනෝදාංශ)'],
    correctIndex: 2,
    explanationSi: '소파, 침대, 의자, 책상 යනු ගෘහ භාණ්ඩ (가구) වේ.',
  },
  {
    id: 'ch3_a3_q4',
    moduleId: 'chapter3',
    promptSi: '"머리가 너무 길어요. 내일 머리를 자르러 (        )에 갈 거예요." (කොණ්ඩය දිගයි, හෙට කොණ්ඩය කපන්න ... ට යනවා)',
    options: ['커피숍', '편의점', '우체국', '미용실'],
    correctIndex: 3,
    explanationSi: 'කොණ්ඩය කැපීමට (머리를 자르다) යන්නේ 미용실 (සැලෝන්) වෙතය.',
  },
  {
    id: 'ch3_a3_q5',
    moduleId: 'chapter3',
    promptSi: 'ශ්‍රවණය අසා හිස්තැන පුරවන්න: "여기는 (         )입니다."',
    audioText: '여기는 은행입니다.',
    options: ['은행', '식당', '시장', '약국'],
    correctIndex: 0,
    explanationSi: 'ශ්‍රවණය: 여기는 은행입니다.',
  },
  {
    id: 'ch3_a3_q6',
    moduleId: 'chapter3',
    promptSi: '"시장에 어떻게 갔어요?" (වෙළඳපොළට කොහොමද ගියේ?) යන ශ්‍රවණ ප්‍රශ්නයට නිවැරදි පිළිතුර තෝරන්න.',
    audioText: '시장에 어떻게 갔어요?',
    options: ['어제 갔어요.', '매일 갔어요.', '친구가 갔어요.', '지하철로 갔어요.'],
    correctIndex: 3,
    explanationSi: '어떻게 (කෙසේද/කුමන ප්‍රවාහනයෙන්ද) ඇසූ විට "지하철로 갔어요." (උමං දුම්රියෙන් ගියා) නිවැරදිය.',
  },
  {
    id: 'ch3_a3_q7',
    moduleId: 'chapter3',
    promptSi: 'දෙදෙනා කතා කරන්නේ කුමක් ගැනද? ("집에 에어컨이 있어요? / 아니요, 선풍기가 있어요.")',
    audioText: '집에 에어컨이 있어요? 에어컨은 없어요. 선풍기가 있어요.',
    options: ['집안일', '조리법', '대중교통', '전자제품'],
    correctIndex: 3,
    explanationSi: '에어컨 (A/C) සහ 선풍기 (විදුලි පංකාව) යනු විදුලි උපකරණ (전자제품) වේ.',
  },
  {
    id: 'ch3_a3_q8',
    moduleId: 'chapter3',
    promptSi: 'නිවැරදි වාක්‍යය තෝරන්න.',
    options: ['방에 옷장가 없어요.', '저는 농부이 아니에요.', '다라 씨는 회사에 있어요.', '유수프는 식당에 밥을 먹어요.'],
    correctIndex: 2,
    explanationSi: 'සිටින ස්ථානය සඳහා "회사에 있어요" නිවැරදිය (ක්‍රියාවක් සිදුකරන ස්ථානය සඳහා 에서 යෙදේ).',
  },
];

export const CHAPTER3_ALL_ASSIGNMENTS_TOTAL =
  CHAPTER3_ASSIGNMENT_SET_1.length +
  CHAPTER3_ASSIGNMENT_SET_2.length +
  CHAPTER3_ASSIGNMENT_SET_3.length;

export const CHAPTER3_TEACHER_LESSONS: Record<
  string,
  import('./chapter1SelfIntroData').TeacherGuidedLesson
> = {
  overview: {
    id: 'overview',
    titleSi: 'තෙවන පාඩම: 위치와 장소 · ස්ථාන සහ පිහිටීම (Book p.70)',
    segments: [
      {
        lang: 'si',
        text: 'ආයුබෝවන්! අද තෙවන පාඩමෙන් අපි යමක් තිබෙනවාද නැද්ද යන්නත්, කෙනෙකු හෝ වස්තුවක් සිටින ස්ථානය පවසන ආකාරයත් ඉගෙන ගනිමු.',
        labelSi: 'තෙවන පාඩමේ අරමුණ',
      },
      {
        lang: 'ko',
        text: '텔레비전은 어디에 있어요? 거실에 있어요.',
        labelSi: 'රූපවාහිනිය කොහේද තියෙන්නේ? සාලයේ තියෙනවා.',
        koreanText: '텔레비전은 어디에 있어요? 거실에 있어요.',
      },
    ],
  },
  vocab1: {
    id: 'vocab1',
    titleSi: 'ගෘහ භාණ්ඩ සහ විද්‍යුත් උපකරණ 12 (Book p.71)',
    segments: [
      {
        lang: 'si',
        text: 'නිදන කාමරයේ සහ සාලයේ ඇති ප්‍රධාන ගෘහ භාණ්ඩ සහ විදුලි උපකරණ 12 සාමාන්‍ය කථන වේගයෙන් උච්චාරණය කරමු.',
        labelSi: 'කාමරයේ සහ සාලයේ භාණ්ඩ',
      },
      {
        lang: 'ko',
        text: '에어컨, 침대, 의자, 책상, 옷장, 소파',
        labelSi: '에어컨 · 침대 · 의자 · 책상 · 옷장 · 소파',
        koreanText: '에어컨, 침대, 의자, 책상, 옷장, 소파',
      },
      {
        lang: 'si',
        text: 'මුළුතැන්ගෙයි සහ පිරිසිදු කිරීමේ විදුලි උපකරණ හඳුනා ගන්න.',
        labelSi: 'විදුලි උපකරණ',
      },
      {
        lang: 'ko',
        text: '텔레비전, 전자레인지, 세탁기, 냉장고, 청소기, 식탁',
        labelSi: 'TV · මයික්‍රොවේව් · රෙදි සෝදන යන්ත්‍රය · ශීතකරණය · වැකියුම් · කෑම මේසය',
        koreanText: '텔레비전, 전자레인지, 세탁기, 냉장고, 청소기, 식탁',
      },
    ],
  },
  grammar1: {
    id: 'grammar1',
    titleSi: 'ව්‍යාකරණ 1: 이/가 있어요 · 없어요 සහ 도 (Book p.72)',
    segments: [
      {
        lang: 'si',
        text: 'යමක් තිබෙනවා නම් "이/가 있어요" ද, නැතිනම් "이/가 없어요" ද යොදයි. 받침 ඇති විට "이", 받침 නැති විට "가" යෙදේ.',
        labelSi: 'තිබෙනවා / නැහැ රීතිය',
      },
      {
        lang: 'ko',
        text: '침대가 있어요. 옷장이 없어요. 소파도 있어요.',
        labelSi: 'ඇඳක් තියෙනවා. අල්මාරියක් නැහැ. සෝෆාවකුත් (도) තියෙනවා.',
        koreanText: '침대가 있어요. 옷장이 없어요. 소파도 있어요.',
      },
    ],
  },
  dialogue1: {
    id: 'dialogue1',
    titleSi: 'පළමු දෙබස (다라 & 프엉) සහ ㅚ, ㅟ උච්චාරණය (Book p.73)',
    segments: [
      {
        lang: 'si',
        text: 'දාරා සහ පුඔං කාමරයේ ඇති භාණ්ඩ ගැන කතා කරන පළමු දෙබස අසන්න.',
        labelSi: 'පළමු දෙබස (Track 38)',
      },
      {
        lang: 'ko',
        text: '침대가 있어요? 네, 침대가 있어요. 옷장도 있어요? 아니요, 옷장은 없어요. 소파가 있어요.',
        labelSi: 'ඇඳ තියෙනවා, අල්මාරිය නැහැ, සෝෆාව තියෙනවා.',
        koreanText: '침대가 있어요? 네, 침대가 있어요. 옷장도 있어요? 아니요, 옷장은 없어요.',
      },
      {
        lang: 'si',
        text: 'සංයුක්ත ස්වර වන "ㅚ" (වේ) සහ "ㅟ" (වී) නිවැරදිව ශබ්ද කරන ආකාරය අසන්න.',
        labelSi: 'ㅚ සහ ㅟ උච්චාරණය (Track 39)',
      },
      {
        lang: 'ko',
        text: '외국, 회사, 가위, 귀',
        labelSi: '외국 (විදේශය) · 회사 (සමාගම) · 가위 (කතුර) · 귀 (කන)',
        koreanText: '외국, 회사, 가위, 귀',
      },
    ],
  },
  vocab2: {
    id: 'vocab2',
    titleSi: 'නගරයේ ස්ථාන සහ නිවසේ කොටස් 16 (Book p.74)',
    segments: [
      {
        lang: 'si',
        text: 'එදිනෙදා ජීවිතයේදී අප යන නගරයේ ස්ථාන සහ රැකියා ස්ථාන 11 හඳුනා ගනිමු.',
        labelSi: 'නගරයේ ස්ථාන (장소)',
      },
      {
        lang: 'ko',
        text: '회사, 식당, 은행, 편의점, 시장, 미용실, 약국, 병원, 우체국',
        labelSi: 'සමාගම · ආපනශාලාව · බැංකුව · සැලෝන් · ෆාමසිය · රෝහල · තැපැල් කාර්යාලය',
        koreanText: '회사, 식당, 은행, 편의점, 시장, 미용실, 약국, 병원',
      },
      {
        lang: 'si',
        text: 'නිවසේ කොටස් සහ ස්ථාන දක්වන 여기, 거기, 저기, 어디 වචන අසන්න.',
        labelSi: 'නිවසේ කොටස් සහ ස්ථාන පද',
      },
      {
        lang: 'ko',
        text: '집, 방, 화장실, 거실, 부엌. 여기, 거기, 저기, 어디.',
        labelSi: '집 · 방 · 화장실 · 거실 · 부엌 / මෙතන · ඔතන · අරතන · කොහේද',
        koreanText: '집, 방, 화장실, 거실, 부엌',
      },
    ],
  },
  grammar2: {
    id: 'grammar2',
    titleSi: 'ව්‍යාකරණ 2: 스ථාන නිපාතය 에(장소) (Book p.75)',
    segments: [
      {
        lang: 'si',
        text: 'පුද්ගලයෙකු හෝ වස්තුවක් පවතින ස්ථානය පෙන්වීමට ස්ථාන නාමයට පසුව "에" නිපාතය යොදා "있어요 / 없어요" ලෙස අවසන් කරයි.',
        labelSi: '장소 + 에 있어요 රීතිය',
      },
      {
        lang: 'ko',
        text: '다라 씨는 식당에 있어요. 부엌에 냉장고가 있어요.',
        labelSi: 'දාරා ආපනශාලාවේ ඉන්නවා. කුස්සියේ ශීතකරණයක් තියෙනවා.',
        koreanText: '다라 씨는 식당에 있어요. 부엌에 냉장고가 있어요.',
      },
    ],
  },
  dialogue2: {
    id: 'dialogue2',
    titleSi: 'දෙවන දෙබස (마두 & 자하라) සහ 알겠습니다 (Book p.76)',
    segments: [
      {
        lang: 'si',
        text: 'මාධු සහ සහරා අතර ඇතිවන දෙබසේදී මිතුරියන් සිටින ස්ථානය විමසන ආකාරය අසන්න.',
        labelSi: 'දෙවන දෙබස (Track 40)',
      },
      {
        lang: 'ko',
        text: '닛차난 씨는 어디에 있어요? 식당에 있어요. 아니요, 아지자 씨는 미용실에 있어요.',
        labelSi: 'නිත්චනන් ආපනශාලාවේ, අසීසා සැලෝන් එකේ ඉන්නවා.',
        koreanText: '닛차난 씨는 어디에 있어요? 식당에 있어요. 아지자 씨는 미용실에 있어요.',
      },
      {
        lang: 'si',
        text: 'කාර්යාලයේ හෝ කර්මාන්තශාලාවේ ප්‍රධානියා උපදෙසක් දුන් විට "තේරුණා" කියන්න "알겠습니다" භාවිතා කරන්න.',
        labelSi: 'ප්‍රයෝජනවත් යෙදුම (Track 41)',
      },
      {
        lang: 'ko',
        text: '네, 반장님. 알겠습니다.',
        labelSi: '네, 반장님. 알겠습니다. (එසේය ප්‍රධානියා, තේරුණා.)',
        koreanText: '네, 반장님. 알겠습니다.',
      },
    ],
  },
  culture: {
    id: 'culture',
    titleSi: 'දකුණු කොරියාවේ ප්‍රධාන නගර හඳුනා ගැනීම (Book p.77)',
    segments: [
      {
        lang: 'si',
        text: 'සෝල් (서울) අගනුවර, සේජොං (세종) පරිපාලන නගරය සහ බුසාන් (부산), ඉන්චොන් (인천) ඇතුළු ප්‍රධාන මහ නගර 6 ගැන දැනුවත් වෙමු.',
        labelSi: 'කොරියාවේ ප්‍රධාන නගර',
      },
      {
        lang: 'ko',
        text: '서울, 부산, 인천, 세종, 대전, 울산, 대구, 광주',
        labelSi: '서울 (අගනුවර) · 부산 (දෙවන විශාලතම වරාය නගරය) · 세종 (පරිපාලන නගරය)',
        koreanText: '서울, 부산, 인천, 세종',
      },
    ],
  },
  practice_ubt: {
    id: 'practice_ubt',
    titleSi: 'තෙවන පාඩමේ පැවරුම් සහ UBT විභාග සූදානම (Book p.78–79)',
    segments: [
      {
        lang: 'si',
        text: 'ගෘහ භාණ්ඩ, ස්ථාන 16 සහ 이/가 있어요 · 에(장소) පැවරුම් 3 සම්පූර්ණ කර UBT විභාග 2ට පෙනී සිටින්න.',
        labelSi: 'විභාග සූදානම',
      },
      {
        lang: 'ko',
        text: '방에 침대가 있어요. 민민아웅 씨는 화장실에 있어요.',
        labelSi: 'වාක්‍ය රටා පුනරීක්ෂණය',
        koreanText: '방에 침대가 있어요. 민민아웅 씨는 화장실에 있어요.',
      },
    ],
  },
};

