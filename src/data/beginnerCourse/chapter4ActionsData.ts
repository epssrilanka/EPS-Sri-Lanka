import type { BeginnerQuizQuestion } from './hangulData';

export const CHAPTER4_TEXTBOOK_PDF_URL =
  '/assets/aistudio/New_Syllabus_Lesson_04_Korean_Rawana_2026-2027_06ac0409.pdf';

export interface Chapter4VerbItem {
  id: string;
  dictionary: string;
  presentKo: string;
  pronSi: string;
  meaningSi: string;
  english: string;
  ruleTag: '-아요' | '-어요' | '-해요';
  exampleKo: string;
  exampleSi: string;
  imageUrl: string;
}

export interface Chapter4NounItem {
  id: string;
  korean: string;
  pronSi: string;
  meaningSi: string;
  english: string;
  verbKo: '먹다' | '마시다' | '보다' | '읽다';
  verbPresentKo: '먹어요' | '마셔요' | '봐요' | '읽어요';
  particle: '을' | '를';
  hasBatcheem: boolean;
  imageUrl: string;
}

export interface Chapter4DialogueLine {
  speaker: string;
  korean: string;
  pronSi: string;
  meaningSi: string;
}

export const CHAPTER4_VERBS: Chapter4VerbItem[] = [
  {
    id: 'work',
    dictionary: '일하다',
    presentKo: '일해요',
    pronSi: 'ඉල්-හේ-යෝ',
    meaningSi: 'වැඩ කරනවා',
    english: 'to work',
    ruleTag: '-해요',
    exampleKo: '마두 씨는 일해요.',
    exampleSi: 'මාධු වැඩ කරනවා.',
    imageUrl: '/assets/chapter4/verbs/work.jpg',
  },
  {
    id: 'study',
    dictionary: '공부하다',
    presentKo: '공부해요',
    pronSi: 'කොං-බු-හේ-යෝ',
    meaningSi: 'පාඩම් කරනවා / ඉගෙන ගන්නවා',
    english: 'to study',
    ruleTag: '-해요',
    exampleKo: '유진 씨는 공부해요.',
    exampleSi: 'යුජින් පාඩම් කරනවා.',
    imageUrl: '/assets/chapter4/verbs/study.jpg',
  },
  {
    id: 'exercise',
    dictionary: '운동하다',
    presentKo: '운동해요',
    pronSi: 'උන්-දොං-හේ-යෝ',
    meaningSi: 'ව්‍යායාම කරනවා',
    english: 'to exercise',
    ruleTag: '-해요',
    exampleKo: '지금 운동해요.',
    exampleSi: 'දැන් ව්‍යායාම කරනවා.',
    imageUrl: '/assets/chapter4/verbs/exercise.jpg',
  },
  {
    id: 'call',
    dictionary: '전화하다',
    presentKo: '전화해요',
    pronSi: 'චොන්-හ්වා-හේ-යෝ',
    meaningSi: 'දුරකථන ඇමතුමක් ගන්නවා',
    english: 'to call',
    ruleTag: '-해요',
    exampleKo: '친구에게 전화해요.',
    exampleSi: 'මිතුරාට කෝල් කරනවා.',
    imageUrl: '/assets/chapter4/verbs/call.jpg',
  },
  {
    id: 'cook',
    dictionary: '요리하다',
    presentKo: '요리해요',
    pronSi: 'යෝ-රි-හේ-යෝ',
    meaningSi: 'උයනවා / ආහාර පිසිනවා',
    english: 'to cook',
    ruleTag: '-해요',
    exampleKo: '다라 씨는 요리해요.',
    exampleSi: 'දාරා උයනවා.',
    imageUrl: '/assets/chapter4/verbs/cook.jpg',
  },
  {
    id: 'shop',
    dictionary: '쇼핑하다',
    presentKo: '쇼핑해요',
    pronSi: 'ෂෝ-පිං-හේ-යෝ',
    meaningSi: 'බඩු ගන්නවා (සාප්පු යනවා)',
    english: 'to shop',
    ruleTag: '-해요',
    exampleKo: '지금 쇼핑해요.',
    exampleSi: 'දැන් බඩු ගන්නවා.',
    imageUrl: '/assets/chapter4/verbs/shop.jpg',
  },
  {
    id: 'rest',
    dictionary: '쉬다',
    presentKo: '쉬어요',
    pronSi: 'ස්වී-ඔ-යෝ',
    meaningSi: 'විවේක ගන්නවා',
    english: 'to take a break / rest',
    ruleTag: '-어요',
    exampleKo: '프엉 씨는 쉬어요.',
    exampleSi: 'පුඔං විවේක ගන්නවා.',
    imageUrl: '/assets/chapter4/verbs/rest.jpg',
  },
  {
    id: 'sleep',
    dictionary: '자다',
    presentKo: '자요',
    pronSi: 'චා-යෝ',
    meaningSi: 'නිදා ගන්නවා',
    english: 'to sleep',
    ruleTag: '-아요',
    exampleKo: '칼로 씨는 자요.',
    exampleSi: 'කාලෝ නිදා ගන්නවා.',
    imageUrl: '/assets/chapter4/verbs/sleep.jpg',
  },
  {
    id: 'go',
    dictionary: '가다',
    presentKo: '가요',
    pronSi: 'කා-යෝ',
    meaningSi: 'යනවා',
    english: 'to go',
    ruleTag: '-아요',
    exampleKo: '회사에 가요.',
    exampleSi: 'සමාගමට යනවා.',
    imageUrl: '/assets/chapter4/verbs/go.jpg',
  },
  {
    id: 'come',
    dictionary: '오다',
    presentKo: '와요',
    pronSi: 'වා-යෝ',
    meaningSi: 'එනවා',
    english: 'to come',
    ruleTag: '-아요',
    exampleKo: '기숙사에 와요.',
    exampleSi: 'නේවාසිකාගාරයට එනවා.',
    imageUrl: '/assets/chapter4/verbs/come.jpg',
  },
];

export const CHAPTER4_P81_MATCH_ITEMS = [
  { id: 'rest', imageUrl: '/assets/chapter4/verbs/rest.jpg', korean: '쉬다', sinhala: 'විවේක ගන්නවා' },
  { id: 'exercise', imageUrl: '/assets/chapter4/verbs/exercise.jpg', korean: '운동하다', sinhala: 'ව්‍යායාම කරනවා' },
  { id: 'sleep', imageUrl: '/assets/chapter4/verbs/sleep.jpg', korean: '자다', sinhala: 'නිදා ගන්නවා' },
  { id: 'study', imageUrl: '/assets/chapter4/verbs/study.jpg', korean: '공부하다', sinhala: 'පාඩම් කරනවා' },
  { id: 'cook', imageUrl: '/assets/chapter4/verbs/cook.jpg', korean: '요리하다', sinhala: 'උයනවා' },
];

export const CHAPTER4_CONJUGATION_DRILLS = [
  { id: 1, stem: '가다', options: ['아요', '어요', '해요'] as const, correct: '아요' as const, resultKo: '가요', meaningSi: 'යනවා' },
  { id: 2, stem: '오다', options: ['아요', '어요', '해요'] as const, correct: '아요' as const, resultKo: '와요', meaningSi: 'එනවා' },
  { id: 3, stem: '쉬다', options: ['아요', '어요', '해요'] as const, correct: '어요' as const, resultKo: '쉬어요', meaningSi: 'විවේක ගන්නවා' },
  { id: 4, stem: '자다', options: ['아요', '어요', '해요'] as const, correct: '아요' as const, resultKo: '자요', meaningSi: 'නිදා ගන්නවා' },
  { id: 5, stem: '전화하다', options: ['아요', '어요', '해요'] as const, correct: '해요' as const, resultKo: '전화해요', meaningSi: 'කෝල් කරනවා' },
  { id: 6, stem: '공부하다', options: ['아요', '어요', '해요'] as const, correct: '해요' as const, resultKo: '공부해요', meaningSi: 'පාඩම් කරනවා' },
];

export const CHAPTER4_DIALOGUE_1: Chapter4DialogueLine[] = [
  {
    speaker: '진수 (ජින්සු)',
    korean: '다라 씨는 뭐 해요?',
    pronSi: 'තා-රා සි-න්න් ම්වෝ හේ-යෝ?',
    meaningSi: 'දාරා මොකද කරන්නේ?',
  },
  {
    speaker: '프엉 (පුඔං)',
    korean: '다라 씨는 요리해요.',
    pronSi: 'තා-රා සි-න්න් යෝ-රි-හේ-යෝ.',
    meaningSi: 'දාරා උයනවා.',
  },
  {
    speaker: '진수 (ජින්සු)',
    korean: '닛차난 씨도 요리해요?',
    pronSi: 'නිත්-චා-නන් සි-දෝ යෝ-රි-හේ-යෝ?',
    meaningSi: 'නිත්චනනුත් උයනවද?',
  },
  {
    speaker: '프엉 (පුඔං)',
    korean: '아니요, 닛차난 씨는 운동해요.',
    pronSi: 'ආ-නි-යෝ, නිත්-චා-නන් සි-න්න් උන්-දොං-හේ-යෝ.',
    meaningSi: 'නැහැ, නිත්චනන් ව්‍යායාම කරනවා.',
  },
];

export const CHAPTER4_NOUNS: Chapter4NounItem[] = [
  { id: 'rice', korean: '밥', pronSi: 'පප්', meaningSi: 'බත්', english: 'rice', verbKo: '먹다', verbPresentKo: '먹어요', particle: '을', hasBatcheem: true, imageUrl: '/assets/chapter4/nouns/rice.jpg' },
  { id: 'bread', korean: '빵', pronSi: 'ප්පං', meaningSi: 'පාන්', english: 'bread', verbKo: '먹다', verbPresentKo: '먹어요', particle: '을', hasBatcheem: true, imageUrl: '/assets/chapter4/nouns/bread.jpg' },
  { id: 'apple', korean: '사과', pronSi: 'සා-ග්වා', meaningSi: 'ඇපල්', english: 'apple', verbKo: '먹다', verbPresentKo: '먹어요', particle: '를', hasBatcheem: false, imageUrl: '/assets/chapter4/nouns/apple.jpg' },
  { id: 'snack', korean: '과자', pronSi: 'ක්වා-ජා', meaningSi: 'කෙටි කෑම / බිස්කට්', english: 'snack', verbKo: '먹다', verbPresentKo: '먹어요', particle: '를', hasBatcheem: false, imageUrl: '/assets/chapter4/nouns/snack.jpg' },
  { id: 'water', korean: '물', pronSi: 'මුල්', meaningSi: 'වතුර', english: 'water', verbKo: '마시다', verbPresentKo: '마셔요', particle: '을', hasBatcheem: true, imageUrl: '/assets/chapter4/nouns/water.jpg' },
  { id: 'juice', korean: '주스', pronSi: 'චු-ස්', meaningSi: 'පළතුරු බීම (ජූස්)', english: 'juice', verbKo: '마시다', verbPresentKo: '마셔요', particle: '를', hasBatcheem: false, imageUrl: '/assets/chapter4/nouns/juice.jpg' },
  { id: 'milk', korean: '우유', pronSi: 'උ-යු', meaningSi: 'කිරි', english: 'milk', verbKo: '마시다', verbPresentKo: '마셔요', particle: '를', hasBatcheem: false, imageUrl: '/assets/chapter4/nouns/milk.jpg' },
  { id: 'coffee', korean: '커피', pronSi: 'ඛො-පි', meaningSi: 'කෝපි', english: 'coffee', verbKo: '마시다', verbPresentKo: '마셔요', particle: '를', hasBatcheem: false, imageUrl: '/assets/chapter4/nouns/coffee.jpg' },
  { id: 'tv', korean: '텔레비전', pronSi: 'තෙල්-ලේ-බි-ජොන්', meaningSi: 'රූපවාහිනිය', english: 'television', verbKo: '보다', verbPresentKo: '봐요', particle: '을', hasBatcheem: true, imageUrl: '/assets/chapter4/nouns/tv.jpg' },
  { id: 'movie', korean: '영화', pronSi: 'යොං-හ්වා', meaningSi: 'චිත්‍රපටය', english: 'movie', verbKo: '보다', verbPresentKo: '봐요', particle: '를', hasBatcheem: false, imageUrl: '/assets/chapter4/nouns/movie.jpg' },
  { id: 'book', korean: '책', pronSi: 'චෙක්', meaningSi: 'පොත', english: 'book', verbKo: '읽다', verbPresentKo: '읽어요', particle: '을', hasBatcheem: true, imageUrl: '/assets/chapter4/nouns/book.jpg' },
  { id: 'newspaper', korean: '신문', pronSi: 'සින්-මුන්', meaningSi: 'පුවත්පත', english: 'newspaper', verbKo: '읽다', verbPresentKo: '읽어요', particle: '을', hasBatcheem: true, imageUrl: '/assets/chapter4/nouns/newspaper.jpg' },
];

export const CHAPTER4_OBJECT_DRILLS = [
  { id: 1, noun: '텔레비전', particle: '을' as const, verb: '봐요', options: ['텔레비전', '물', '밥'] },
  { id: 2, noun: '책', particle: '을' as const, verb: '읽어요', options: ['책', '주스', '밥'] },
  { id: 3, noun: '신문', particle: '을' as const, verb: '읽어요', options: ['신문', '물', '텔레비전'] },
  { id: 4, noun: '물', particle: '을' as const, verb: '마셔요', options: ['물', '책', '밥'] },
  { id: 5, noun: '주스', particle: '를' as const, verb: '마셔요', options: ['주스', '신문', '밥'] },
  { id: 6, noun: '밥', particle: '을' as const, verb: '먹어요', options: ['밥', '텔레비전', '주스'] },
];

export const CHAPTER4_DIALOGUE_2: Chapter4DialogueLine[] = [
  {
    speaker: '프엉 (පුඔං)',
    korean: '왕민 씨, 지금 뭐 해요?',
    pronSi: 'වං-මින් සි, චි-ග්ම් ම්වෝ හේ-යෝ?',
    meaningSi: 'වංමින්, දැන් මොකද කරන්නේ?',
  },
  {
    speaker: '왕민 (වංමින්)',
    korean: '저는 텔레비전을 봐요. 프엉 씨도 지금 텔레비전을 봐요?',
    pronSi: 'චො-න්න් තෙල්-ලේ-බි-ජො-න්ල් බ්වා-යෝ. පු-ඔං සි-දෝ චි-ග්ම් තෙල්-ලේ-බි-ජො-න්ල් බ්වා-යෝ?',
    meaningSi: 'මම ටීවී බලනවා. පුඔං, ඔයත් දැන් ටීවී බලනවද?',
  },
  {
    speaker: '프엉 (පුඔං)',
    korean: '아니요. 저는 밥을 먹어요.',
    pronSi: 'ආ-නි-යෝ. චො-න්න් පා-බ්ල් මො-ගෝ-යෝ.',
    meaningSi: 'නැහැ. මම බත් කනවා.',
  },
];

export const CHAPTER4_CULTURE_ITEMS = [
  {
    id: 'floor_sitting',
    titleKo: '한국의 좌식 문화 (බිම වාඩිවීමේ සංස්කෘතිය)',
    titleSi: '01. කොරියානු බිම වාඩිවීමේ සංස්කෘතිය සහ නිවසේ සපත්තු ගැලවීම',
    imageUrl: '/assets/chapter4/culture/floor_room.jpg',
    bodySi:
      'කොරියානු ජාතිකයන් කාමරයේ හෝ නිවසේ බිම වාඩි වී ආහාර ගැනීමට හා විවේක ගැනීමට ප්‍රිය කරයි. නිවස ඇතුළත සපත්තු ගලවා (신발을 벗고) ජීවත් වන අතර, පවුලේ සාමාජිකයන් සහ මිතුරන් අතර සුහදතාවය වැඩි කර ගැනීමට මෙය උපකාරී වේ.',
    audioKo: '한국 사람들은 대부분 집안에서 신발을 벗고 생활하며 바닥에 앉아 식사를 합니다.',
  },
  {
    id: 'ondol',
    titleKo: '전통 난방 방식 · 온돌 (Ondol බිම් උණුසුම් පද්ධතිය)',
    titleSi: '02. ඔන්දොල් (온돌) සාම්ප්‍රදායික උණුසුම් කිරීමේ ක්‍රමය',
    imageUrl: '/assets/chapter4/culture/floor_table.jpg',
    bodySi:
      'නූතන මහල් නිවාසවල (아파트) පවා බිම යටින් උණු වතුර නල (파이프) යොදා බිම උණුසුම් කරන "온돌" ක්‍රමය පවතී. එබැවින් තරුණ පරපුර පවා නිවසේදී සෝෆා වෙනුවට උණුසුම් බිමේ වාඩි වී TV බැලීමට හා විවේක ගැනීමට කැමතිය.',
    audioKo: '온돌은 바닥을 따뜻하게 하는 한국의 전통 난방 시스템입니다.',
  },
];

export const CHAPTER4_ASSIGNMENT_SET_1: BeginnerQuizQuestion[] = [
  {
    id: 'ch4_a1_q1',
    moduleId: 'chapter4',
    promptSi: 'ව්‍යායාම කරනවා යන අරුත ඇති කොරියානු ක්‍රියා පදය කුමක්ද?',
    options: ['공부하다', '운동하다', '요리하다', '쇼핑하다'],
    correctIndex: 1,
    explanationSi: '운동하다 = ව්‍යායාම කරනවා, 공부하다 = පාඩම් කරනවා, 요리하다 = උයනවා.',
  },
  {
    id: 'ch4_a1_q2',
    moduleId: 'chapter4',
    promptSi: 'ප්‍රකාශන රීතිය අනුව "쉬다" (විවේක ගන්නවා) යන්න නිවැරදිව වර්තමාන කාලයට පෙරළන්න.',
    options: ['쉬아요', '쉬어요', '쉬해요', '쉬다요'],
    correctIndex: 1,
    explanationSi: '쉬 හි ස්වරය ㅟ (ㅏ/ㅗ නොවේ) නිසා "-어요" එක් වී "쉬어요" වේ.',
  },
  {
    id: 'ch4_a1_q3',
    moduleId: 'chapter4',
    promptSi: '"오다" (එනවා) යන ක්‍රියා පදය ස්වර සංකෝචනයෙන් පසු නිවැරදිව සෑදෙන ආකාරය කුමක්ද?',
    options: ['오아요', '와요', '워요', '오해요'],
    correctIndex: 1,
    explanationSi: '오 + 아요 → 와요 (ㅗ + ㅏ → ㅘ).',
  },
  {
    id: 'ch4_a1_q4',
    moduleId: 'chapter4',
    promptSi: '"공부하다" යන්න "-아요/어요" රීතියෙන් පෙරළෙන විට ලැබෙන රූපය කුමක්ද?',
    options: ['공부아요', '공부어요', '공부해요', '공부봐요'],
    correctIndex: 2,
    explanationSi: '하다 වලින් අවසන් වන සියලු ක්‍රියා "해요" බවට පත්වේ (공부해요).',
  },
  {
    id: 'ch4_a1_q5',
    moduleId: 'chapter4',
    promptSi: 'වැඩ කරන ස්ථානයට යන බව පැවසීමට "회사(    ) 가요." හිස්තැනට කුමක් යෙදේද?',
    options: ['을', '이', '에', '은'],
    correctIndex: 2,
    explanationSi: '가다 / 오다 යන ගමනාන්ත ක්‍රියා පද සමඟ "장소 + 에" (회사에 가요) යෙදේ.',
  },
  {
    id: 'ch4_a1_q6',
    moduleId: 'chapter4',
    promptSi: 'පළමු දෙබස අසා පිළිතුරු දෙන්න: 닛차난 මේ මොහොතේ කුමක් කරයිද?',
    audioText: '다라 씨는 뭐 해요? 다라 씨는 요리해요. 닛차난 씨도 요리해요? 아니요, 닛차난 씨는 운동해요.',
    options: ['요리해요 (උයනවා)', '운동해요 (ව්‍යායාම කරනවා)', '자요 (නිදාගන්නවා)', '공부해요 (පාඩම් කරනවා)'],
    correctIndex: 1,
    explanationSi: '"아니요, 닛차난 씨는 운동해요." (ව්‍යායාම කරනවා).',
  },
  {
    id: 'ch4_a1_q7',
    moduleId: 'chapter4',
    promptSi: '"ㅢ" අක්ෂරයේ උච්චාරණ නීතිය අනුව "희망 / 흰색" හි "희" ශබ්ද වන්නේ කෙසේද?',
    audioText: '희망, 흰색',
    options: ['[의] ලෙස', '[이] ලෙස (ව්‍යංජනයක් සමඟ පැමිණි විට: 히망, 힌색)', '[우] ලෙස', '[외] ලෙස'],
    correctIndex: 1,
    explanationSi: 'ව්‍යංජනයක් (ㅎ වැනි) මුලින් පැමිණි විට "ㅢ" යන්න [이] ලෙස උච්චාරණය වේ.',
  },
  {
    id: 'ch4_a1_q8',
    moduleId: 'chapter4',
    promptSi: 'ප්‍රකාශිත පින්තූරය/ක්‍රියාව: "전화해요" යන්නෙහි අරුත කුමක්ද?',
    audioText: '전화해요.',
    options: ['නිදා ගන්නවා', 'දුරකථන ඇමතුමක් ගන්නවා', 'විවේක ගන්නවා', 'බඩු ගන්නවා'],
    correctIndex: 1,
    explanationSi: '전화해요 = දුරකථන ඇමතුමක් ගන්නවා (전화하다).',
  },
];

export const CHAPTER4_ASSIGNMENT_SET_2: BeginnerQuizQuestion[] = [
  {
    id: 'ch4_a2_q1',
    moduleId: 'chapter4',
    promptSi: '"마시다" (බොනවා) ක්‍රියාව සමඟ ගැළපෙන නාම පද කාණ්ඩය කුමක්ද?',
    options: ['밥 · 빵 · 사과', '물 · 주스 · 우유 · 커피', '책 · 신문', '텔레비전 · 영화'],
    correctIndex: 1,
    explanationSi: '물(වතුර), 주스(ජූස්), 우유(කිරි), 커피(කෝපි) යනු බීම (마시다) වේ.',
  },
  {
    id: 'ch4_a2_q2',
    moduleId: 'chapter4',
    promptSi: 'හිස්තැනට ගැළපෙන කර්ම නිපාතය තෝරන්න: "저는 텔레비전(      ) 봐요."',
    options: ['을', '를', '에', '이'],
    correctIndex: 0,
    explanationSi: '텔레비전 හි අවසාන අකුර 전 ට ㄴ 받침 ඇති නිසා "을" (텔레비전을) යෙදේ.',
  },
  {
    id: 'ch4_a2_q3',
    moduleId: 'chapter4',
    promptSi: 'හිස්තැනට ගැළපෙන කර්ම නිපාතය තෝරන්න: "오늘 영화(      ) 봐요."',
    options: ['을', '를', '은', '가'],
    correctIndex: 1,
    explanationSi: '영화 හි 화 ට 받침 නැති නිසා "를" (영화를) යෙදේ.',
  },
  {
    id: 'ch4_a2_q4',
    moduleId: 'chapter4',
    promptSi: 'පුවත්පත කියවනවා යන්න නිවැරදිව ලියා ඇති වාක්‍යය කුමක්ද?',
    options: ['신문이 읽어요.', '신문을 읽어요.', '신문는 봐요.', '신문가 마셔요.'],
    correctIndex: 1,
    explanationSi: '신문 (ㄴ 받침 ඇත) + 을 + 읽어요 (කියවනවා).',
  },
  {
    id: 'ch4_a2_q5',
    moduleId: 'chapter4',
    promptSi: 'විශාල අවස්ථාවන්හි "운동해요" යන්න කර්ම නිපාතය සමඟ ලියන විට සමාන වන ප්‍රකාශනය කුමක්ද?',
    options: ['운동을 해요', '운동를 해요', '운동에 해요', '운동이 해요'],
    correctIndex: 0,
    explanationSi: '운동 (ㅇ 받침 ඇත) නිසා "운동을 해요" යන්න "운동해요" හා සමාන වේ.',
  },
  {
    id: 'ch4_a2_q6',
    moduleId: 'chapter4',
    promptSi: 'දෙවන දෙබසට අනුව 왕민 මේ මොහොතේ කරන්නේ කුමක්ද?',
    audioText: '왕민 씨, 지금 뭐 해요? 저는 텔레비전을 봐요.',
    options: ['බත් කනවා', 'රූපවාහිනිය බලනවා', 'පොතක් කියවනවා', 'කෝපි බොනවා'],
    correctIndex: 1,
    explanationSi: '왕민 පැවසුවේ "저는 텔레비전을 봐요." යනුවෙනි.',
  },
  {
    id: 'ch4_a2_q7',
    moduleId: 'chapter4',
    promptSi: '"마시다 + 어요" එක් වූ විට සෑදෙන නිවැරදි රූපය කුමක්ද?',
    options: ['마시아', '마시요', '마셔요', '마서요'],
    correctIndex: 2,
    explanationSi: '시 (ㅣ) + 어요 → 셔요 (ㅣ + ㅓ → ㅕ). එබැවින් 마셔요 වේ.',
  },
  {
    id: 'ch4_a2_q8',
    moduleId: 'chapter4',
    promptSi: 'වෙළඳසැලට පැමිණෙන පාරිභෝගිකයන්ට "සාදරයෙන් පිළිගනිමු" යැයි පැවසීමට යොදන යෙදුම කුමක්ද?',
    audioText: '어서 오세요. 뭐 찾으세요?',
    options: ['어서 오세요.', '알겠습니다.', '내일 뵙겠습니다.', '잘 먹겠습니다.'],
    correctIndex: 0,
    explanationSi: '어서 오세요. = සාදරයෙන් පිළිගනිමු (Welcome).',
  },
];

export const CHAPTER4_ASSIGNMENT_SET_3: BeginnerQuizQuestion[] = [
  {
    id: 'ch4_a3_q1',
    moduleId: 'chapter4',
    promptSi: 'කොරියානු නිවෙස්වල බිම යටින් උණු වතුර නල යොදා බිම උණුසුම් කරන සාම්ප්‍රදායික ක්‍රමය හඳුන්වන්නේ කුමන නමකින්ද?',
    options: ['좌식', '온돌 (Ondol)', '마트', '한복'],
    correctIndex: 1,
    explanationSi: '온돌 යනු බිම උණුසුම් කරන සාම්ප්‍රදායික කොරියානු ක්‍රමයයි.',
  },
  {
    id: 'ch4_a3_q2',
    moduleId: 'chapter4',
    promptSi: 'කොරියානු සාම්ප්‍රදායික 좌식 සංස්කෘතියට අනුව නිවසට ඇතුළු වන විට කළ යුත්තේ කුමක්ද?',
    options: ['සපත්තු පැළඳ සිටීම', 'සපත්තු ගලවා ඇතුළු වීම (신발을 벗고 생활하다)', 'සෝෆාව මතම නිදා ගැනීම', 'හැඳි ගෑරුප්පු පමණක් භාවිතා කිරීම'],
    correctIndex: 1,
    explanationSi: 'බිමේ වාඩිවෙන සංස්කෘතිය නිසා නිවස ඇතුළත සපත්තු ගලවා ජීවත් වේ.',
  },
  {
    id: 'ch4_a3_q3',
    moduleId: 'chapter4',
    promptSi: 'පහත වාක්‍ය අතරින් නිවැරදි වාක්‍යය තෝරන්න (Book p.88 Model).',
    options: ['책이 읽어요.', '물을 마셔요.', '전화에 해요.', '신문는 봐요.'],
    correctIndex: 1,
    explanationSi: '물 (받침 ඇත) + 을 + 마셔요 (බොනවා) නිවැරදිය.',
  },
  {
    id: 'ch4_a3_q4',
    moduleId: 'chapter4',
    promptSi: 'පහත වාක්‍ය අතරින් නිවැරදි වාක්‍යය තෝරන්න.',
    options: ['운동을 하요.', '회사에 가아요.', '커피를 마시요.', '텔레비전을 봐요.'],
    correctIndex: 3,
    explanationSi: '운동을 해요 / 회사에 가요 / 커피를 마셔요 විය යුතුය. 텔레비전을 봐요 නිවැරදිය.',
  },
  {
    id: 'ch4_a3_q5',
    moduleId: 'chapter4',
    promptSi: 'ශ්‍රවණයට සවන් දී හිස්තැන පුරවන්න: "이것은 (       )입니다."',
    audioText: '이것은 사과입니다.',
    options: ['사과', '바지', '과자', '소파'],
    correctIndex: 0,
    explanationSi: 'ශ්‍රවණය: 이것은 사과입니다.',
  },
  {
    id: 'ch4_a3_q6',
    moduleId: 'chapter4',
    promptSi: 'ප්‍රශ්නයට සවන් දී නිවැරදි පිළිතුර තෝරන්න: "주스를 마셔요?"',
    audioText: '주스를 마셔요?',
    options: ['네, 주스를 사요.', '네, 주스가 없어요.', '아니요, 주스예요.', '아니요, 주스를 안 마셔요.'],
    correctIndex: 3,
    explanationSi: 'ජූස් බොනවදැයි ඇසූ විට "아니요, 주스를 안 마셔요." (නැහැ, ජූස් බොන්නේ නෑ) නිවැරදිය.',
  },
  {
    id: 'ch4_a3_q7',
    moduleId: 'chapter4',
    promptSi: 'ප්‍රශ්නයට සවන් දී නිවැරදි පිළිතුර තෝරන්න: "유진 씨는 뭐 해요?"',
    audioText: '유진 씨는 뭐 해요?',
    options: ['유진 씨예요.', '영화를 봐요.', '회사에 안 가요.', '유진 씨를 만나요.'],
    correctIndex: 1,
    explanationSi: 'මොකද කරන්නේ (뭐 해요?) යන ප්‍රශ්නයට ක්‍රියාවකින් ("영화를 봐요." - චිත්‍රපටයක් බලනවා) පිළිතුරු දිය යුතුය.',
  },
  {
    id: 'ch4_a3_q8',
    moduleId: 'chapter4',
    promptSi: 'තමන් "පොතක් කියවමින් සිටින" බව පැවසීමට යොදන නිවැරදි කොරියානු වාක්‍යය කුමක්ද?',
    options: ['요리를 하고 있습니다.', '공부를 하고 있습니다.', '책을 읽고 있습니다.', '청소를 하고 있습니다.'],
    correctIndex: 2,
    explanationSi: '책 = පොත, 읽고 있습니다 = කියවමින් සිටියි.',
  },
];

export const CHAPTER4_ALL_ASSIGNMENTS_TOTAL =
  CHAPTER4_ASSIGNMENT_SET_1.length +
  CHAPTER4_ASSIGNMENT_SET_2.length +
  CHAPTER4_ASSIGNMENT_SET_3.length;

export const CHAPTER4_TEACHER_LESSONS: Record<
  string,
  import('./chapter1SelfIntroData').TeacherGuidedLesson
> = {
  overview: {
    id: 'overview',
    titleSi: 'හතරවන පාඩම: 동작과 사물 · ක්‍රියාවන් සහ වස්තූන් (Book p.80)',
    segments: [
      {
        lang: 'si',
        text: 'ආයුබෝවන්! හතරවන පාඩමෙන් අපි එදිනෙදා කරන ක්‍රියා වර්තමාන කාලයෙන් (-아요/어요) ප්‍රකාශ කරන ආකාරය ඉගෙන ගනිමු.',
        labelSi: 'හතරවන පාඩමේ හැඳින්වීම',
      },
      {
        lang: 'ko',
        text: '지금 뭐 해요? 책을 읽어요.',
        labelSi: 'දැන් මොකද කරන්නේ? පොතක් කියවනවා.',
        koreanText: '지금 뭐 해요? 책을 읽어요.',
      },
    ],
  },
  vocab1: {
    id: 'vocab1',
    titleSi: 'දෛනික ක්‍රියා පද 10 සහ සාමාන්‍ය උච්චාරණය (Book p.81)',
    segments: [
      {
        lang: 'si',
        text: 'පොතේ 81 වන පිටුවේ ඇති ප්‍රධාන ක්‍රියා පද 10 මුලින්ම ශබ්ද කොට පුහුණු වෙමු.',
        labelSi: 'ක්‍රියා පද 10 (동사)',
      },
      {
        lang: 'ko',
        text: '일하다, 공부하다, 운동하다, 전화하다, 요리하다, 쇼핑하다',
        labelSi: 'වැඩ කරනවා · පාඩම් කරනවා · ව්‍යායාම · කෝල් · උයනවා · සාප්පු යනවා',
        koreanText: '일하다, 공부하다, 운동하다, 전화하다, 요리하다, 쇼핑하다',
      },
      {
        lang: 'si',
        text: 'විවේක ගැනීම, නිදා ගැනීම, යාම සහ ඒම යන ක්‍රියා 4 ද අසන්න.',
        labelSi: 'මූලික ක්‍රියා 4',
      },
      {
        lang: 'ko',
        text: '쉬다, 자다, 가다, 오다',
        labelSi: '쉬다 (විවේක ගන්නවා) · 자다 (නිදාගන්නවා) · 가다 (යනවා) · 오다 (එනවා)',
        koreanText: '쉬다, 자다, 가다, 오다',
      },
    ],
  },
  grammar1: {
    id: 'grammar1',
    titleSi: 'ව්‍යාකරණ 1: වර්තමාන කාලය -아요 / -어요 / -해요 (Book p.82)',
    segments: [
      {
        lang: 'si',
        text: 'ක්‍රියා මූලයේ අවසාන ස්වරය ㅏ හෝ ㅗ නම් "-아요" ද, වෙනත් ස්වරයක් නම් "-어요" ද, "하다" ක්‍රියාවලට "-해요" ද එක් වේ.',
        labelSi: 'වර්තමාන කාල වරනැඟීමේ නීතිය',
      },
      {
        lang: 'ko',
        text: '가요, 와요, 자요. 쉬어요, 먹어요, 읽어요. 일해요, 공부해요.',
        labelSi: '가요 · 와요 · 자요 (-아요) / 쉬어요 · 먹어요 (-어요) / 일해요 (-해요)',
        koreanText: '가요, 와요, 쉬어요, 먹어요, 일해요.',
      },
    ],
  },
  dialogue1: {
    id: 'dialogue1',
    titleSi: 'පළමු දෙබස (진수 & 프엉) සහ ㅢ උච්චාරණය (Book p.83)',
    segments: [
      {
        lang: 'si',
        text: 'ජින්සු සහ පුඔං මිතුරන් කරන ක්‍රියා ගැන විමසන පළමු දෙබස අසන්න.',
        labelSi: 'පළමු දෙබස (Track 42)',
      },
      {
        lang: 'ko',
        text: '다라 씨는 뭐 해요? 다라 씨는 요리해요. 아니요, 닛차난 씨는 운동해요.',
        labelSi: 'දාරා උයනවා, නිත්චනන් ව්‍යායාම කරනවා.',
        koreanText: '다라 씨는 뭐 해요? 다라 씨는 요리해요. 닛차난 씨는 운동해요.',
      },
      {
        lang: 'si',
        text: 'වචනයක් මුලදී "ㅢ" යන්න [의] ලෙසත්, ව්‍යංජනයක් සමඟ පැමිණි විට (희) [이] ලෙසත් උච්චාරණය වේ.',
        labelSi: 'ㅢ සංයුක්ත ස්වර උච්චාරණය (Track 43)',
      },
      {
        lang: 'ko',
        text: '의사, 의자, 희망, 흰색',
        labelSi: '의사 [의사] · 의자 [의자] · 희망 [히망] · 흰색 [힌색]',
        koreanText: '의사, 의자, 희망, 흰색',
      },
    ],
  },
  vocab2: {
    id: 'vocab2',
    titleSi: 'ආහාර, බීම සහ කියවන/බලන නාම පද 12 (Book p.84)',
    segments: [
      {
        lang: 'si',
        text: '먹다 (කනවා), 마시다 (බොනවා), 보다 (බලනවා), 읽다 (කියවනවා) යන ක්‍රියා සමඟ යෙදෙන නාම පද 12 අසන්න.',
        labelSi: 'ආහාර සහ පාන වර්ග',
      },
      {
        lang: 'ko',
        text: '밥, 빵, 사과, 과자. 물, 주스, 우유, 커피.',
        labelSi: '밥 · 빵 · 사과 · 과자 / 물 · 주스 · 우유 · 커피',
        koreanText: '밥, 빵, 사과, 과자. 물, 주스, 우유, 커피.',
      },
      {
        lang: 'si',
        text: 'දැන් රූපවාහිනිය, චිත්‍රපටය, පොත සහ පුවත්පත කොරියානු භාෂාවෙන් කියමු.',
        labelSi: 'නරඹන හා කියවන දේවල්',
      },
      {
        lang: 'ko',
        text: '텔레비전, 영화, 책, 신문',
        labelSi: '텔레비전 (TV) · 영화 (චිත්‍රපටය) · 책 (පොත) · 신문 (පුවත්පත)',
        koreanText: '텔레비전, 영화, 책, 신문',
      },
    ],
  },
  grammar2: {
    id: 'grammar2',
    titleSi: 'ව්‍යාකරණ 2: කර්ම නිපාතය 을 / 를 (Book p.85)',
    segments: [
      {
        lang: 'si',
        text: 'ක්‍රියාවකට ලක් වන නාම පදය (කර්මය) පෙන්වීමට 받침 ඇත්නම් "을" ද, 받침 නැත්නම් "를" ද යොදයි.',
        labelSi: '을 / 를 කර්ම නිපාත රීතිය',
      },
      {
        lang: 'ko',
        text: '밥을 먹어요. 커피를 마셔요. 책을 읽어요. 영화를 봐요.',
        labelSi: '밥을 (받침 ㅂ -> 을) · 커피를 (받침 X -> 를) · 책을 · 영화를',
        koreanText: '밥을 먹어요. 커피를 마셔요. 책을 읽어요. 영화를 봐요.',
      },
    ],
  },
  dialogue2: {
    id: 'dialogue2',
    titleSi: 'දෙවන දෙබස (프엉 & 왕민) සහ 어서 오세요 (Book p.86)',
    segments: [
      {
        lang: 'si',
        text: 'පුඔං සහ වංමින් දැන් කරමින් සිටින දේ විමසන දෙවන දෙබස අසන්න.',
        labelSi: 'දෙවන දෙබස (Track 44)',
      },
      {
        lang: 'ko',
        text: '왕민 씨, 지금 뭐 해요? 저는 텔레비전을 봐요. 아니요. 저는 밥을 먹어요.',
        labelSi: 'වංමින් ටීවී බලනවා, පුඔං බත් කනවා.',
        koreanText: '왕민 씨, 지금 뭐 해요? 저는 텔레비전을 봐요. 저는 밥을 먹어요.',
      },
      {
        lang: 'si',
        text: 'වෙළඳසැලකට ඇතුළු වන විට පාරිභෝගිකයාට "සාදරයෙන් පිළිගනිමු" කීමට "어서 오세요" යොදයි.',
        labelSi: 'ප්‍රයෝජනවත් යෙදුම (Track 45)',
      },
      {
        lang: 'ko',
        text: '어서 오세요. 뭐 찾으세요?',
        labelSi: '어서 오세요. (සාදරයෙන් පිළිගනිමු. මොනවද හොයන්නේ?)',
        koreanText: '어서 오세요. 뭐 찾으세요?',
      },
    ],
  },
  culture: {
    id: 'culture',
    titleSi: 'කොරියානු බිම වාඩිවීමේ (좌식) හා ඔන්දොල් (온돌) සංස්කෘතිය (Book p.87)',
    segments: [
      {
        lang: 'si',
        text: 'කොරියානු නිවෙස් ඇතුළත සපත්තු ගලවා ජීවත් වේ. බිම යටින් උණුසුම් කරන "온돌" පද්ධතිය නිසා බිමේ වාඩි වී විවේක ගැනීම සාමාන්‍ය දෙයකි.',
        labelSi: '좌식 හා 온돌 සංස්කෘතිය',
      },
      {
        lang: 'ko',
        text: '신발을 벗고 생활해요. 온돌은 바닥이 따뜻해요.',
        labelSi: 'සපත්තු ගලවා ජීවත් වෙනවා. ඔන්දොල් නිසා බිම උණුසුම්.',
        koreanText: '신발을 벗고 생활해요. 온돌은 바닥이 따뜻해요.',
      },
    ],
  },
  practice_ubt: {
    id: 'practice_ubt',
    titleSi: 'හතරවන පාඩමේ පැවරුම් සහ UBT විභාග සූදානම (Book p.88–89)',
    segments: [
      {
        lang: 'si',
        text: '-아요/어요, 을/를 සහ ක්‍රියා පද පැවරුම් 3 සම්පූර්ණ කර හතරවන පාඩමේ UBT විභාග 2ට මුහුණ දෙන්න.',
        labelSi: 'විභාග පුනරීක්ෂණය',
      },
      {
        lang: 'ko',
        text: '신문을 읽어요. 주스를 마셔요. 회사에 가요.',
        labelSi: 'පුවත්පත කියවනවා · ජූස් බොනවා · සමාගමට යනවා',
        koreanText: '신문을 읽어요. 주스를 마셔요. 회사에 가요.',
      },
    ],
  },
};

