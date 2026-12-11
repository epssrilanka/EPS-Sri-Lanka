import type { BeginnerQuizQuestion } from './hangulData';
import type { TeacherGuidedLesson } from './chapter1SelfIntroData';

export const CHAPTER5_TEXTBOOK_PDF_URL =
  '/assets/aistudio/New_Syllabus_Lesson_05_Korean_Rawana_2026-2027_e61fb22f.pdf';

export interface Chapter5DayItem {
  id: string;
  korean: string;
  shortKo: string;
  pronSi: string;
  meaningSi: string;
  english: string;
  isWeekend?: boolean;
}

export const CHAPTER5_DAYS_OF_WEEK: Chapter5DayItem[] = [
  { id: 'sun', korean: '일요일', shortKo: '일', pronSi: 'ඉර්-යෝ-ඉල්', meaningSi: 'ඉරිදා', english: 'Sunday', isWeekend: true },
  { id: 'mon', korean: '월요일', shortKo: '월', pronSi: 'වොර්-යෝ-ඉල්', meaningSi: 'සඳුදා', english: 'Monday' },
  { id: 'tue', korean: '화요일', shortKo: '화', pronSi: 'හ්වා-යෝ-ඉල්', meaningSi: 'අඟහරුවාදා', english: 'Tuesday' },
  { id: 'wed', korean: '수요일', shortKo: '수', pronSi: 'සු-යෝ-ඉල්', meaningSi: 'බදාදා', english: 'Wednesday' },
  { id: 'thu', korean: '목요일', shortKo: '목', pronSi: 'මොග්-යෝ-ඉල්', meaningSi: 'බ්‍රහස්පතින්දා', english: 'Thursday' },
  { id: 'fri', korean: '금요일', shortKo: '금', pronSi: 'ග්ම්-යෝ-ඉල්', meaningSi: 'සිකුරාදා', english: 'Friday' },
  { id: 'sat', korean: '토요일', shortKo: '토', pronSi: 'තෝ-යෝ-ඉල්', meaningSi: 'සෙනසුරාදා', english: 'Saturday', isWeekend: true },
];

export const CHAPTER5_TIME_WORDS_1 = [
  { korean: '어제', pronSi: 'ඔ-ජේ', meaningSi: 'ඊයේ (Yesterday)', exampleKo: '어제는 월요일이었어요.' },
  { korean: '오늘', pronSi: 'ඔ-න්ල්', meaningSi: 'අද (Today)', exampleKo: '오늘 무슨 요일이에요?' },
  { korean: '내일', pronSi: 'නේ-ඉල්', meaningSi: 'හෙට (Tomorrow)', exampleKo: '내일은 수요일이에요.' },
  { korean: '평일', pronSi: 'ප්යොං-ඉල්', meaningSi: 'සතියේ දින (සඳු–සිකු)', exampleKo: '평일에 일해요.' },
  { korean: '주말', pronSi: 'චු-මල්', meaningSi: 'සති අන්තය (සෙන–ඉරි)', exampleKo: '주말에 쉬어요.' },
  { korean: '매일', pronSi: 'මේ-ඉල්', meaningSi: 'සෑම දිනකම (Every day)', exampleKo: '매일 한국어를 공부해요.' },
  { korean: '무슨 요일', pronSi: 'මු-සන් යෝ-ඉල්', meaningSi: 'මොන දවසද? (What day?)', exampleKo: '4월 16일이 무슨 요일이에요?' },
];

export const CHAPTER5_P91_CALENDAR_QUIZ = [
  {
    id: 1,
    questionKo: '어제가 목요일이에요. 오늘이 무슨 요일이에요?',
    hintSi: 'ඊයේ බ්‍රහස්පතින්දා නම්, අද කුමන දවසද?',
    answerKo: '금요일',
    fullKo: '금요일이에요.',
    meaningSi: 'සිකුරාදා (금요일).',
  },
  {
    id: 2,
    questionKo: '오늘이 화요일이에요. 내일이 무슨 요일이에요?',
    hintSi: 'අද අඟහරුවාදා නම්, හෙට කුමන දවසද?',
    answerKo: '수요일',
    fullKo: '수요일이에요.',
    meaningSi: 'බදාදා (수요일).',
  },
  {
    id: 3,
    questionKo: '내일이 금요일이에요. 오늘이 무슨 요일이에요?',
    hintSi: 'හෙට සිකුරාදා නම්, අද කුමන දවසද?',
    answerKo: '목요일',
    fullKo: '목요일이에요.',
    meaningSi: 'බ්‍රහස්පතින්දා (목요일).',
  },
  {
    id: 4,
    questionKo: '어제가 일요일이에요. 내일이 무슨 요일이에요?',
    hintSi: 'ඊයේ ඉරිදා නම් (අද සඳුදා), හෙට කුමන දවසද?',
    answerKo: '화요일',
    fullKo: '화요일이에요.',
    meaningSi: 'අඟහරුවාදා (화요일).',
  },
];

export const CHAPTER5_GRAMMAR1_DRILLS = [
  {
    id: 1,
    cueKo: '일요일 - 쉬다',
    answerKo: '일요일에 쉬어요.',
    meaningSi: 'ඉරිදාට විවේක ගන්නවා.',
    imageUrl: '/assets/chapter5/items/sunday_rest.jpg',
  },
  {
    id: 2,
    cueKo: '화요일 - 병원에 가다',
    answerKo: '화요일에 병원에 가요.',
    meaningSi: 'අඟහරුවාදා රෝහලට යනවා.',
    imageUrl: '/assets/chapter5/items/hospital.jpg',
  },
  {
    id: 3,
    cueKo: '목요일 - 미용실에 가다',
    answerKo: '목요일에 미용실에 가요.',
    meaningSi: 'බ්‍රහස්පතින්දා සැලෝන් එකට යනවා.',
    imageUrl: '/assets/chapter5/items/hair_salon.jpg',
  },
  {
    id: 4,
    cueKo: '토요일 - 일하다',
    answerKo: '토요일에 일해요.',
    meaningSi: 'සෙනසුරාදා වැඩ කරනවා.',
    imageUrl: '/assets/chapter5/items/work.jpg',
  },
];

export const CHAPTER5_GRAMMAR1_WEEK_QA = [
  {
    id: 0,
    dayKo: '월요일',
    questionKo: '월요일에 뭐 해요?',
    answerKo: '시장에 가요.',
    meaningSi: 'සඳුදා මොකද කරන්නේ? වෙළඳපොළට යනවා. [보기]',
    isExample: true,
  },
  {
    id: 1,
    dayKo: '수요일',
    questionKo: '수요일에 뭐 해요?',
    answerKo: '운동해요.',
    meaningSi: 'බදාදා මොකද කරන්නේ? ව්‍යායාම කරනවා.',
  },
  {
    id: 2,
    dayKo: '일요일',
    questionKo: '일요일에 뭐 해요?',
    answerKo: '쇼핑해요.',
    meaningSi: 'ඉරිදා මොකද කරන්නේ? බඩු ගන්නවා (සාප්පු යනවා).',
  },
  {
    id: 3,
    dayKo: '금요일',
    questionKo: '금요일에 뭐 해요?',
    answerKo: '은행에 가요.',
    meaningSi: 'සිකුරාදා මොකද කරන්නේ? බැංකුවට යනවා.',
  },
  {
    id: 4,
    dayKo: '화요일',
    questionKo: '화요일에 뭐 해요?',
    answerKo: '영화를 봐요.',
    meaningSi: 'අඟහරුවාදා මොකද කරන්නේ? චිත්‍රපටයක් බලනවා.',
  },
];

export interface Chapter5DialogueLine {
  speaker: string;
  korean: string;
  pronSi: string;
  meaningSi: string;
}

export const CHAPTER5_DIALOGUE_1: Chapter5DialogueLine[] = [
  {
    speaker: '칼로 (කාලෝ)',
    korean: '푸캄 씨, 주말에 뭐 해요?',
    pronSi: 'පු-ඛම් සි, චු-මා-රේ ම්වෝ හේ-යෝ?',
    meaningSi: 'පුඛම්, සති අන්තයේ මොකද කරන්නේ?',
  },
  {
    speaker: '푸캄 (පුඛම්)',
    korean: '토요일에 한국어를 공부해요. 일요일에 운동해요.',
    pronSi: 'තෝ-යෝ-ඉ-රේ හන්-ගු-ගො-ර්ල් ගොං-බු-හේ-යෝ. ඉර්-යෝ-ඉ-රේ උන්-දොං-හේ-යෝ.',
    meaningSi: 'සෙනසුරාදා කොරියානු භාෂාව ඉගෙන ගන්නවා. ඉරිදා ව්‍යායාම කරනවා.',
  },
  {
    speaker: '칼로 (කාලෝ)',
    korean: '오늘은 뭐 해요?',
    pronSi: 'ඔ-න්-ර්න් ම්වෝ හේ-යෝ?',
    meaningSi: 'අද මොකද කරන්නේ?',
  },
  {
    speaker: '푸캄 (පුඛම්)',
    korean: '오늘은 영화를 봐요.',
    pronSi: 'ඔ-න්-ර්න් යොං-හ්වා-ර්ල් බ්වා-යෝ.',
    meaningSi: 'අද චිත්‍රපටයක් බලනවා.',
  },
];

export const CHAPTER5_PRONUNCIATION = [
  {
    id: 'ui_non_initial',
    titleSi: '(1) වචනයක පළමු අකුරට පසුව එන "ㅢ" → [의] හෝ [이] ලෙස ශබ්ද වේ',
    pairs: [
      { ko: '주의', pronSi: '[주의 / 주이]', meaningSi: 'අවධානය / ප්‍රවේශම් වීම' },
      { ko: '강의', pronSi: '[강의 / 강이]', meaningSi: 'දේශනය' },
      { ko: '예의', pronSi: '[예의 / 예이]', meaningSi: 'ආචාරශීලී බව' },
    ],
  },
  {
    id: 'ui_possessive',
    titleSi: '(2) අයිතිය දැක්වීමේ නිපාතය "의" → [의] හෝ [에] ලෙස ශබ්ද වේ',
    pairs: [
      { ko: '사랑의', pronSi: '[사랑의 / 사랑에]', meaningSi: 'ආදරයේ' },
      { ko: '우리의', pronSi: '[우리의 / 우리에]', meaningSi: 'අපේ' },
    ],
  },
];

export const CHAPTER5_MONTHS = [
  { month: 1, ko: '1월', readKo: '일월', pronSi: 'ඉ-ර්වොල්', meaningSi: 'ජනවාරි' },
  { month: 2, ko: '2월', readKo: '이월', pronSi: 'ඉ-වොල්', meaningSi: 'පෙබරවාරි' },
  { month: 3, ko: '3월', readKo: '삼월', pronSi: 'ස-ම්වොල්', meaningSi: 'මාර්තු' },
  { month: 4, ko: '4월', readKo: '사월', pronSi: 'සා-වොල්', meaningSi: 'අප්‍රේල්' },
  { month: 5, ko: '5월', readKo: '오월', pronSi: 'ඔ-වොල්', meaningSi: 'මැයි' },
  { month: 6, ko: '6월', readKo: '유월', pronSi: 'යු-වොල් (육 X)', meaningSi: 'ජූනි' },
  { month: 7, ko: '7월', readKo: '칠월', pronSi: 'චි-ර්වොල්', meaningSi: 'ජූලි' },
  { month: 8, ko: '8월', readKo: '팔월', pronSi: 'ප-ර්වොල්', meaningSi: 'අගෝස්තු' },
  { month: 9, ko: '9월', readKo: '구월', pronSi: 'කු-වොල්', meaningSi: 'සැප්තැම්බර්' },
  { month: 10, ko: '10월', readKo: '시월', pronSi: 'සි-වොල් (십 X)', meaningSi: 'ඔක්තෝබර්' },
  { month: 11, ko: '11월', readKo: '십일월', pronSi: 'සි-බි-ර්වොල්', meaningSi: 'නොවැම්බර්' },
  { month: 12, ko: '12월', readKo: '십이월', pronSi: 'සි-බි-වොල්', meaningSi: 'දෙසැම්බර්' },
];

export const CHAPTER5_SINO_NUMBERS = [
  { num: 1, ko: '일', dateKo: '1일 (일일)' },
  { num: 2, ko: '이', dateKo: '2일 (이일)' },
  { num: 3, ko: '삼', dateKo: '3일 (삼일)' },
  { num: 4, ko: '사', dateKo: '4일 (사일)' },
  { num: 5, ko: '오', dateKo: '5일 (오일)' },
  { num: 6, ko: '육', dateKo: '6일 (육일)' },
  { num: 7, ko: '칠', dateKo: '7일 (칠일)' },
  { num: 8, ko: '팔', dateKo: '8일 (팔일)' },
  { num: 9, ko: '구', dateKo: '9일 (구일)' },
  { num: 10, ko: '십', dateKo: '10일 (십일)' },
  { num: 20, ko: '이십', dateKo: '20일 (이십일)' },
  { num: 30, ko: '삼십', dateKo: '30일 (삼십일)' },
];

export const CHAPTER5_DATE_WORDS = [
  { korean: '지난달 / 이번 달 / 다음 달', pronSi: 'චි-නන්-දල් / ඉ-බොන්-දල් / තා-උම්-දල්', meaningSi: 'පසුගිය මාසය / මේ මාසය / ඊළඟ මාසය' },
  { korean: '지난주 / 이번 주 / 다음 주', pronSi: 'චි-නන්-ජු / ඉ-බොන්-ජු / තා-උම්-ජු', meaningSi: 'පසුගිය සතිය / මේ සතිය / ඊළඟ සතිය' },
  { korean: '작년 / 올해 / 내년', pronSi: 'චං-න්‍යොන් / ඔල්-හේ / නේ-න්‍යොන්', meaningSi: 'පසුගිය අවුරුද්ද / මේ අවුරුද්ද / ඊළඟ අවුරුද්ද' },
  { korean: '언제 · 몇 월 · 며칠', pronSi: 'ඔන්-ජේ · ම්යො-ද්වොල් · ම්යො-චිල්', meaningSi: 'කවදාද? · කුමන මාසයද? · කීවෙනිදාද?' },
  { korean: '생일 · 친구 · 케이크 · 미역국', pronSi: 'සෙං-ඉල් · චින්-ගු · ඛේ-ඉ-ඛ් · මි-යොක්-ගුක්', meaningSi: 'උපන්දිනය · මිතුරා · කේක් · මුහුදු පැලෑටි සුප්' },
];

export const CHAPTER5_P94_DATE_CARDS = [
  { id: 1, labelKo: '6월 21일', readingKo: '유월 이십일일', pronSi: 'යු-වොල් ඉ-සි-බි-රිල්', meaningSi: 'ජූනි 21' },
  { id: 2, labelKo: '8월 7일', readingKo: '팔월 칠일', pronSi: 'ප-ර්වොල් චි-රිල්', meaningSi: 'අගෝස්තු 7' },
  { id: 3, labelKo: '10월 22일', readingKo: '시월 이십이일', pronSi: 'සි-වොල් ඉ-සි-බි-ඉල්', meaningSi: 'ඔක්තෝබර් 22' },
  { id: 4, labelKo: '3월 15일', readingKo: '삼월 십오일', pronSi: 'ස-ම්වොල් සි-බෝ-ඉල්', meaningSi: 'මාර්තු 15' },
];

export const CHAPTER5_PAST_DRILLS = [
  {
    id: 1,
    prefixKo: '어제',
    cueKo: '회사에 가다',
    answerKo: '어제 회사에 갔어요.',
    meaningSi: 'ඊයේ සමාගමට ගියා.',
    imageUrl: '/assets/chapter5/items/past_company.jpg',
  },
  {
    id: 2,
    prefixKo: '어제',
    cueKo: '커피를 마시다',
    answerKo: '어제 커피를 마셨어요.',
    meaningSi: 'ඊයේ කෝපි බිව්වා.',
    imageUrl: '/assets/chapter5/items/past_coffee.jpg',
  },
  {
    id: 3,
    prefixKo: '어제',
    cueKo: '텔레비전을 보다',
    answerKo: '어제 텔레비전을 봤어요.',
    meaningSi: 'ඊයේ රූපවාහිනිය බැලුවා.',
    imageUrl: '/assets/chapter5/items/past_tv.jpg',
  },
  {
    id: 4,
    prefixKo: '어제',
    cueKo: '일하다',
    answerKo: '어제 일했어요.',
    meaningSi: 'ඊයේ වැඩ කළා.',
    imageUrl: '/assets/chapter5/items/past_work.jpg',
  },
];

export const CHAPTER5_MAY_CALENDAR_QA = [
  { id: 0, questionKo: '5월 27일에 뭐 했어요?', answerKo: '쇼핑했어요.', meaningSi: 'මැයි 27 බඩු ගත්තා [보기]', isExample: true },
  { id: 1, questionKo: '5월 6일에 뭐 했어요?', answerKo: '텔레비전을 봤어요.', meaningSi: 'මැයි 6 TV බැලුවා.' },
  { id: 2, questionKo: '5월 10일에 뭐 했어요?', answerKo: '공부했어요.', meaningSi: 'මැයි 10 පාඩම් කළා.' },
  { id: 3, questionKo: '지난주 화요일에 뭐 했어요?', answerKo: '운동했어요.', meaningSi: 'පසුගිය සතියේ අඟහරුවාදා (21) ව්‍යායාම කළා.' },
  { id: 4, questionKo: '어제 뭐 했어요?', answerKo: '요리했어요.', meaningSi: 'ඊයේ (29) ඉව්වා.' },
];

export const CHAPTER5_DIALOGUE_2: Chapter5DialogueLine[] = [
  {
    speaker: '프엉 (පුඔං)',
    korean: '생일이 언제예요?',
    pronSi: 'සෙං-ඉ-රි ඔන්-ජේ-යේ-යෝ?',
    meaningSi: 'උපන්දිනය කවදාද?',
  },
  {
    speaker: '다라 (දාරා)',
    korean: '5월 20일이에요.',
    pronSi: 'ඔ-වොල් ඉ-සි-බි-රි-යේ-යෝ.',
    meaningSi: 'මැයි 20 වෙනිදා.',
  },
  {
    speaker: '프엉 (පුඔං)',
    korean: '생일에 뭐 했어요?',
    pronSi: 'සෙං-ඉ-රේ ම්වෝ හෙත්-සෝ-යෝ?',
    meaningSi: 'උපන්දිනය දවසේ මොකද කළේ?',
  },
  {
    speaker: '다라 (දාරා)',
    korean: '친구가 기숙사에 왔어요. 케이크를 먹었어요.',
    pronSi: 'චින්-ගු-ගා කි-සුක්-සා-ඒ වත්-සෝ-යෝ. ඛේ-ඉ-ඛ්-ර්ල් මො-ගොත්-සෝ-යෝ.',
    meaningSi: 'මිතුරා නේවාසිකාගාරයට ආවා. අපි කේක් කෑවා.',
  },
];

export const CHAPTER5_CULTURE_ITEMS = [
  {
    id: 'solar_lunar',
    titleKo: '양력과 음력 (සූර්ය හා චන්ද්‍ර දින දර්ශන)',
    titleSi: '01. කොරියානු දින දර්ශනයේ ලොකු ඉලක්කම් (양력) සහ පොඩි ඉලක්කම් (음력)',
    bodySi:
      'කොරියානු දින දර්ශනයක් බැලූ විට ලොකු අංක සූර්ය දින දර්ශනය (양력 · Solar) වන අතර, ඒ යටින් කුඩාවට ඇති "음 1.1" වැනි අංක චන්ද්‍ර දින දර්ශනය (음력 · Lunar) පෙන්වයි. සමාගම්, පාසල් සහ ජාතික නිවාඩු (광복절, 한글날) 양력 අනුව ක්‍රියාත්මක වේ.',
    audioKo: '한국의 달력에서 큰 숫자는 양력이고 작은 숫자는 음력입니다.',
  },
  {
    id: 'holidays_birthdays',
    titleKo: '공휴일과 생일 (සැමරුම් හා උපන්දින)',
    titleSi: '02. අලුත් අවුරුදු දෙකක් (1월 1일) සහ නත්තල් / වෙසක් නිවාඩු',
    bodySi:
      'සාම්ප්‍රදායික උත්සව වන සොල්ලාල් (설날) සහ චුසොක් (추석) චන්ද්‍ර දින දර්ශනය (음력) මත පදනම් වේ. නත්තල් (12월 25일) 양력 අනුවද, බුදුරජාණන් වහන්සේගේ උපන්දිනය (부처님 오신 날 · 음력 4월 8일) 음력 අනුවද රජයේ නිවාඩු දින වේ. උපන්දින සැමරීමේදීද ඇතැම් අය 음력 භාවිතා කරයි.',
    audioKo: '설날과 추석은 음력을 기준으로 하며 크리스마스는 양력 12월 25일입니다.',
  },
];

// ==================== SECTION TEACHER LESSONS (CHAPTER 05) ====================
export const CHAPTER5_TEACHER_LESSONS: Record<string, TeacherGuidedLesson> = {
  overview: {
    id: 'overview',
    titleSi: 'පස්වන පාඩම: 날짜와 요일 · දින සහ සතියේ දවස් (Book p.90)',
    segments: [
      {
        lang: 'si',
        text: 'ආයුබෝවන්! අද පස්වන පාඩමෙන් අපි සතියේ දවස් 7, මාස සහ දින ප්‍රකාශ කිරීමටත්, අතීත කාල වාක්‍ය (-았/었-) සෑදීමටත් ඉගෙන ගනිමු.',
        labelSi: 'පස්වන පාඩමේ අරමුණ',
      },
      {
        lang: 'ko',
        text: '4월 16일이 무슨 요일이에요? 화요일이에요.',
        labelSi: 'අප්‍රේල් 16 මොන දවසද? අඟහරුවාදා. (Track p.90)',
        koreanText: '4월 16일이 무슨 요일이에요? 화요일이에요.',
      },
    ],
  },
  vocab1: {
    id: 'vocab1',
    titleSi: 'සතියේ දවස් 7 සහ කාල වචන (Book p.91)',
    segments: [
      {
        lang: 'si',
        text: 'සඳුදා සිට ඉරිදා දක්වා සතියේ දවස් 7 නිවැරදිව උච්චාරණය කරමු. "월요일" වැනි තැන්වල හල් අකුර ඊළඟ "요" සමඟ එකතු වී කියවේ.',
        labelSi: 'සතියේ දවස් 7 (요일)',
      },
      {
        lang: 'ko',
        text: '월요일, 화요일, 수요일, 목요일, 금요일, 토요일, 일요일',
        labelSi: 'සඳුදා · අඟහරුවාදා · බදාදා · බ්‍රහස්පතින්දා · සිකුරාදා · සෙනසුරාදා · ඉරිදා',
        koreanText: '월요일, 화요일, 수요일, 목요일, 금요일, 토요일, 일요일',
      },
      {
        lang: 'si',
        text: 'ඊයේ, අද, හෙට, සතියේ දින, සති අන්තය සහ සෑම දිනකම යන වචන අසන්න.',
        labelSi: 'කාල පද 6',
      },
      {
        lang: 'ko',
        text: '어제, 오늘, 내일, 평일, 주말, 매일',
        labelSi: 'ඊයේ · අද · හෙට · සතියේ දින · සති අන්තය · සෑම දිනකම',
        koreanText: '어제, 오늘, 내일, 평일, 주말, 매일',
      },
    ],
  },
  grammar1: {
    id: 'grammar1',
    titleSi: 'ව්‍යාකරණ 1: කාල නිපාතය 에(시간) සහ ව්‍යතිරේක (Book p.92)',
    segments: [
      {
        lang: 'si',
        text: 'යම් දිනයක හෝ වේලාවක සිදුවන ක්‍රියාවක් පෙන්වීමට කාල නාම පදය අගට "에" යොදයි. නමුත් "어제, 오늘, 내일, 지금" සමඟ කිසිවිටෙක "에" නොයෙදේ!',
        labelSi: '에(시간) රීතිය සහ 어제/오늘/내일 ව්‍යතිරේකය',
      },
      {
        lang: 'ko',
        text: '일요일에 쉬어요. 화요일에 병원에 가요. 오늘 영화를 봐요.',
        labelSi: '일요일에 (에 ඇත) · 오늘 영화를 봐요 (오늘 සමඟ 에 නැත!)',
        koreanText: '일요일에 쉬어요. 화요일에 병원에 가요. 오늘 영화를 봐요.',
      },
    ],
  },
  dialogue1: {
    id: 'dialogue1',
    titleSi: 'පළමු දෙබස (칼로 & 푸캄) සහ "ㅢ" උච්චාරණය (Book p.93)',
    segments: [
      {
        lang: 'si',
        text: 'කාලෝ සහ පුඛම් සති අන්තයේ සහ අද දිනයේ කරන වැඩ ගැන කතා කරන දෙබස අසන්න.',
        labelSi: 'පළමු දෙබස (Track 48)',
      },
      {
        lang: 'ko',
        text: '주말에 뭐 해요? 토요일에 한국어를 공부해요. 일요일에 운동해요. 오늘은 영화를 봐요.',
        labelSi: 'සෙනසුරාදා පාඩම්, ඉරිදා ව්‍යායාම, අද චිත්‍රපටය.',
        koreanText: '푸캄 씨, 주말에 뭐 해요? 토요일에 한국어를 공부해요. 일요일에 운동해요.',
      },
      {
        lang: 'si',
        text: 'පළමු අකුරට පසුව එන "ㅢ" [의/이] ලෙසත්, අයිතිය දක්වන නිපාතය "의" [의/에] ලෙසත් ශබ්ද වේ.',
        labelSi: 'ㅢ උච්චාරණය (Track 49)',
      },
      {
        lang: 'ko',
        text: '주의, 강의, 예의, 사랑의, 우리의',
        labelSi: '주의 [주이] · 강의 [강이] · 예의 [예이] · 사랑의 [사랑에]',
        koreanText: '주의, 강의, 예의, 사랑의, 우리의',
      },
    ],
  },
  vocab2: {
    id: 'vocab2',
    titleSi: 'මාස 12 (유월/시월), දින සහ සයිනෝ සංඛ්‍යා (Book p.94)',
    segments: [
      {
        lang: 'si',
        text: 'මාස සහ දින සඳහා චීන-කොරියානු (සයිනෝ) සංඛ්‍යා භාවිතා වේ. විශේෂයෙන් 6වන මාසය "유월" ද 10වන මාසය "시월" ද ලෙස කියවෙන බව මතක තබා ගන්න!',
        labelSi: '6월 (유월) සහ 10월 (시월) විශේෂ නීතිය',
      },
      {
        lang: 'ko',
        text: '일월, 이월, 삼월, 사월, 오월, 유월, 칠월, 팔월, 구월, 시월, 십일월, 십이월',
        labelSi: 'ජනවාරි සිට දෙසැම්බර් දක්වා මාස 12',
        koreanText: '일월, 유월, 시월, 십이월',
      },
      {
        lang: 'si',
        text: 'පහත දින උදාහරණ හතර නිවැරදිව කියවන ආකාරය අසන්න.',
        labelSi: 'දින කියවීම',
      },
      {
        lang: 'ko',
        text: '유월 이십일일. 팔월 칠일. 시월 이십이일. 삼월 십오일.',
        labelSi: '6월 21일 · 8월 7일 · 10월 22일 · 3월 15일',
        koreanText: '유월 이십일일. 팔월 칠일. 시월 이십이일. 삼월 십오일.',
      },
    ],
  },
  grammar2: {
    id: 'grammar2',
    titleSi: 'ව්‍යාකරණ 2: අතීත කාලය -았/었- පැහැදිලි කිරීම (Book p.95)',
    segments: [
      {
        lang: 'si',
        text: 'සිදුවී අවසන් ක්‍රියාවක් කීමට ක්‍රියා මූලයට ㅏ/ㅗ ඇත්නම් "-았어요", වෙනත් ස්වර ඇත්නම් "-었어요", "하다" ක්‍රියාවලට "-했어요" යොදයි.',
        labelSi: 'අතීත කාල වරනැඟීමේ නීතිය',
      },
      {
        lang: 'ko',
        text: '갔어요, 봤어요, 먹었어요, 마셨어요, 일했어요.',
        labelSi: '가다→갔어요 · 보다→봤어요 · 먹다→먹었어요 · 마시다→마셨어요 · 일하다→일했어요',
        koreanText: '어제 회사에 갔어요. 커피를 마셨어요. 일했어요.',
      },
    ],
  },
  dialogue2: {
    id: 'dialogue2',
    titleSi: 'දෙවන දෙබස (프엉 & 다라) සහ 뭐 드시겠어요? (Book p.96)',
    segments: [
      {
        lang: 'si',
        text: 'පුඔං සහ දාරා උපන්දිනය හා එදා කළ දේ ගැන කතා කරන දෙවන දෙබස අසන්න.',
        labelSi: 'දෙවන දෙබස (Track 50)',
      },
      {
        lang: 'ko',
        text: '생일이 언제예요? 5월 20일이에요. 친구가 기숙사에 왔어요. 케이크를 먹었어요.',
        labelSi: 'මැයි 20 උපන්දිනයට මිතුරා ආවා, කේක් කෑවා.',
        koreanText: '생일이 언제예요? 5월 20일이에요. 케이크를 먹었어요.',
      },
      {
        lang: 'si',
        text: 'ආපනශාලාවකදී වේටර්වරයා "මොනවද කන්න කැමති?" යැයි අසන ප්‍රයෝජනවත් යෙදුම අසන්න.',
        labelSi: 'ප්‍රයෝජනවත් යෙදුම (Track 51)',
      },
      {
        lang: 'ko',
        text: '손님, 뭐 드시겠어요? 비빔밥 주세요.',
        labelSi: '뭐 드시겠어요? (මොනවද ගන්නේ?) · 비빔밥 주세요.',
        koreanText: '손님, 뭐 드시겠어요? 비빔밥 주세요.',
      },
    ],
  },
  culture: {
    id: 'culture',
    titleSi: 'සූර්ය හා චන්ද්‍ර දින දර්ශන · 양력과 음력 (Book p.97)',
    segments: [
      {
        lang: 'si',
        text: 'කොරියානු කැලැන්ඩරයේ සූර්ය (양력) හා චන්ද්‍ර (음력) දින දෙකම සඳහන් වේ. සොල්ලාල් සහ චුසොක් මෙන්ම වෙසක් (부처님 오신 날) ද චන්ද්‍ර කැලැන්ඩරය අනුව සමරයි.',
        labelSi: '양력과 음력 සංස්කෘතිය',
      },
      {
        lang: 'ko',
        text: '큰 숫자는 양력이고 작은 숫자는 음력입니다.',
        labelSi: 'ලොකු අංක 양력 (Solar) · පොඩි අංක 음력 (Lunar)',
        koreanText: '큰 숫자는 양력이고 작은 숫자는 음력입니다.',
      },
    ],
  },
  practice_ubt: {
    id: 'practice_ubt',
    titleSi: 'පස්වන පාඩමේ පැවරුම් සහ UBT විභාග සූදානම (Book p.98–99)',
    segments: [
      {
        lang: 'si',
        text: 'දින, මාස, 에(시간) සහ අතීත කාල -았/었- පැවරුම් 3 සම්පූර්ණ කර UBT ආදර්ශ විභාග 2 අරඹන්න.',
        labelSi: 'විභාග සූදානම',
      },
      {
        lang: 'ko',
        text: '어제 친구를 만났어요. 내일은 목요일이에요.',
        labelSi: 'අතීත කාලය හා සතියේ දින පුනරීක්ෂණය',
        koreanText: '어제 친구를 만났어요. 내일은 목요일이에요.',
      },
    ],
  },
};

// ==================== ASSIGNMENTS (24 QUESTIONS IN 3 SETS) ====================

export const CHAPTER5_ASSIGNMENT_SET_1: BeginnerQuizQuestion[] = [
  {
    id: 'ch5_a1_q1',
    moduleId: 'chapter5',
    promptSi: 'ඊයේ බ්‍රහස්පතින්දා (목요일) නම් අද කුමන දවසද?',
    promptKo: '어제가 목요일이에요. 오늘이 무슨 요일이에요?',
    audioText: '어제가 목요일이에요. 오늘이 무슨 요일이에요?',
    options: ['수요일 (බදාදා)', '금요일 (සිකුරාදා)', '토요일 (සෙනසුරාදා)', '월요일 (සඳුදා)'],
    correctIndex: 1,
    explanationSi: '목요일 (බ්‍රහස්පතින්දා) ට පසු දිනය 금요일 (සිකුරාදා) වේ.',
  },
  {
    id: 'ch5_a1_q2',
    moduleId: 'chapter5',
    promptSi: 'ඊයේ ඉරිදා (일요일) නම් හෙට (내일) කුමන දවසද?',
    promptKo: '어제가 일요일이에요. 내일이 무슨 요일이에요?',
    options: ['월요일 (සඳුදා)', '화요일 (අඟහරුවාදා)', '수요일 (බදාදා)', '토요일 (සෙනසුරාදා)'],
    correctIndex: 1,
    explanationSi: 'ඊයේ ඉරිදා නම් අද සඳුදා (월요일) යි. එබැවින් හෙට අඟහරුවාදා (화요일) වේ.',
  },
  {
    id: 'ch5_a1_q3',
    moduleId: 'chapter5',
    promptSi: '"토요일, 일요일" යන සති අන්ත දින දෙක හඳුන්වන පොදු වචනය කුමක්ද? (p.98 Q2)',
    promptKo: '토요일, 일요일',
    audioText: '주말',
    options: ['날짜 (දිනය)', '주말 (සති අන්තය)', '평일 (සතියේ දින)', '이름 (නම)'],
    correctIndex: 1,
    explanationSi: 'සෙනසුරාදා සහ ඉරිදා යනු සති අන්තය (주말) වේ.',
  },
  {
    id: 'ch5_a1_q4',
    moduleId: 'chapter5',
    promptSi: 'පහත වාක්‍ය අතරින් "에(시간)" නිපාතය නිවැරදිව භාවිතා කර ඇති වාක්‍යය තෝරන්න.',
    options: ['오늘에 영화를 봐요.', '내일에 회사에 가요.', '일요일에 쉬어요.', '어제에 공부했어요.'],
    correctIndex: 2,
    explanationSi: '어제, 오늘, 내일, 지금 සමඟ "에" නොයෙදේ! "일요일에 쉬어요" නිවැරදිය.',
  },
  {
    id: 'ch5_a1_q5',
    moduleId: 'chapter5',
    promptSi: 'පළමු දෙබස අනුව පුඛම් (푸캄) සෙනසුරාදා කරන්නේ කුමක්ද?',
    audioText: '토요일에 한국어를 공부해요. 일요일에 운동해요.',
    options: ['ව්‍යායාම කරනවා', 'කොරියානු භාෂාව ඉගෙන ගන්නවා', 'චිත්‍රපටයක් බලනවා', 'සැලෝන් එකට යනවා'],
    correctIndex: 1,
    explanationSi: '"토요일에 한국어를 공부해요." (සෙනසුරාදා කොරියානු භාෂාව ඉගෙන ගනී).',
  },
  {
    id: 'ch5_a1_q6',
    moduleId: 'chapter5',
    promptSi: 'පළමු අකුරට පසුව එන "ㅢ" උච්චාරණ නීතිය අනුව "강의" උච්චාරණය කළ හැකි ආකාර මොනවාද?',
    audioText: '강의',
    options: ['[강의 / 강이]', '[강으 / 강우]', '[강에 / 강와]', '[강외 / 강위]'],
    correctIndex: 0,
    explanationSi: 'මුල් අකුරට පසුව එන ㅢ යන්න [의] හෝ [이] ලෙස ශබ්ද වේ.',
  },
  {
    id: 'ch5_a1_q7',
    moduleId: 'chapter5',
    promptSi: 'සඳුදා සිට සිකුරාදා දක්වා රැකියා කරන දින හඳුන්වන වචනය කුමක්ද?',
    options: ['주말', '평일', '생일', '음력'],
    correctIndex: 1,
    explanationSi: '평일 (ප්යොං-ඉල්) = සතියේ දින (Weekdays).',
  },
  {
    id: 'ch5_a1_q8',
    moduleId: 'chapter5',
    promptSi: 'දිනයක් හෝ සතියේ දවසක් විමසන "මොන දවසද?" යන වචනය කුමක්ද?',
    options: ['무슨 요일', '어느 나라', '뭐 해요', '어디예요'],
    correctIndex: 0,
    explanationSi: '무슨 요일이에요? = මොන දවසද?',
  },
];

export const CHAPTER5_ASSIGNMENT_SET_2: BeginnerQuizQuestion[] = [
  {
    id: 'ch5_a2_q1',
    moduleId: 'chapter5',
    promptSi: 'ජූනි මාසය (6월) සහ ඔක්තෝබර් මාසය (10월) නිවැරදිව කියවන ආකාරය කුමක්ද?',
    audioText: '유월, 시월',
    options: ['육월 · 십월', '유월 · 시월', '육일 · 십일', '오월 · 구월'],
    correctIndex: 1,
    explanationSi: '6월 "유월" ලෙසද 10월 "시월" ලෙසද විශේෂයෙන් කියවේ.',
  },
  {
    id: 'ch5_a2_q2',
    moduleId: 'chapter5',
    promptSi: '"7월 15일" යන්නෙන් දැක්වෙන ප්‍රධාන කාණ්ඩය කුමක්ද? (p.98 Q1)',
    promptKo: '7월 15일',
    options: ['요일 (සතියේ දින)', '날짜 (දිනය)', '장소 (ස්ථානය)', '직업 (රැකියාව)'],
    correctIndex: 1,
    explanationSi: '7월 15일 (ජූලි 15) යනු දිනයකි (날짜).',
  },
  {
    id: 'ch5_a2_q3',
    moduleId: 'chapter5',
    promptSi: 'අතීත කාල නීතිය (-았/었-) අනුව "보다" (බලනවා) යන්නෙහි අතීත කාලය කුමක්ද?',
    promptKo: '어제 영화를 (         ).',
    options: ['보았어어요', '봤어요', '붰어요', '보해요'],
    correctIndex: 1,
    explanationSi: '보 + 았어요 → 봤어요 (ㅗ + ㅏ → ㅘ).',
  },
  {
    id: 'ch5_a2_q4',
    moduleId: 'chapter5',
    promptSi: '"마시다" (බොනවා) යන ක්‍රියාවේ අතීත කාල රූපය නිවැරදිව තෝරන්න.',
    promptKo: '어제 커피를 (         ).',
    options: ['마셨어요', '마샀어요', '마시했어요', '마셔요'],
    correctIndex: 0,
    explanationSi: '마시 + 었어요 → 마셨어요 (ㅣ + ㅓ → ㅕ).',
  },
  {
    id: 'ch5_a2_q5',
    moduleId: 'chapter5',
    promptSi: '"지난주, 이번 주, 다음 주" පිළිවෙළින් තේරුම් දෙන්නේ කුමක්ද?',
    options: [
      'පසුගිය මාසය · මේ මාසය · ඊළඟ මාසය',
      'පසුගිය සතිය · මේ සතිය · ඊළඟ සතිය',
      'පසුගිය අවුරුද්ද · මේ අවුරුද්ද · ඊළඟ අවුරුද්ද',
      'ඊයේ · අද · හෙට',
    ],
    correctIndex: 1,
    explanationSi: '주 = සතිය (지난주 පසුගිය සතිය, 이번 주 මේ සතිය, 다음 주 ඊළඟ සතිය).',
  },
  {
    id: 'ch5_a2_q6',
    moduleId: 'chapter5',
    promptSi: 'දෙවන දෙබස අනුව දාරාගේ (다라) උපන්දිනය කවදාද?',
    audioText: '생일이 언제예요? 5월 20일이에요.',
    options: ['මැයි 20 (5월 20일)', 'මැයි 27 (5월 27일)', 'ඔක්තෝබර් 1 (10월 1일)', 'අප්‍රේල් 16 (4월 16일)'],
    correctIndex: 0,
    explanationSi: '다라 පැවසුවේ "5월 20일이에요." යනුවෙනි.',
  },
  {
    id: 'ch5_a2_q7',
    moduleId: 'chapter5',
    promptSi: 'දාරාගේ උපන්දිනය දවසේ මිතුරා නේවාසිකාගාරයට පැමිණ කෑවේ කුමක්ද?',
    audioText: '친구가 기숙사에 왔어요. 케이크를 먹었어요.',
    options: ['미역국 (සුප්)', '케이크 (කේක්)', '비빔밥 (බිබිම්බප්)', '사과 (ඇපල්)'],
    correctIndex: 1,
    explanationSi: '"친구가 기숙사에 왔어요. 케이크를 먹었어요." (කේක් කෑවා).',
  },
  {
    id: 'ch5_a2_q8',
    moduleId: 'chapter5',
    promptSi: 'ආපනශාලාවේදී "මොනවද කන්න කැමති?" යැයි ඇසීමට යොදන ප්‍රයෝජනවත් යෙදුම කුමක්ද?',
    audioText: '손님, 뭐 드시겠어요?',
    options: ['뭐 드시겠어요?', '무슨 요일이에요?', '어디에 있어요?', '한국어로 뭐예요?'],
    correctIndex: 0,
    explanationSi: '뭐 드시겠어요? = මොනවද ගන්නේ / කන්නේ?',
  },
];

export const CHAPTER5_ASSIGNMENT_SET_3: BeginnerQuizQuestion[] = [
  {
    id: 'ch5_a3_q1',
    moduleId: 'chapter5',
    promptSi: 'කොරියානු දින දර්ශනයේ ලොකු ඉලක්කම් සහ කුඩා ඉලක්කම් පිළිවෙළින් කුමක් දක්වයිද?',
    options: ['양력 (සූර්ය) සහ 음력 (චන්ද්‍ර)', '음력 (චන්ද්‍ර) සහ 양력 (සූර්ය)', 'සතිය සහ මාසය', 'උපන්දින සහ වැඩ දින'],
    correctIndex: 0,
    explanationSi: 'ලොකු අංක 양력 (Solar) වන අතර කුඩා අංක 음력 (Lunar) වේ.',
  },
  {
    id: 'ch5_a3_q2',
    moduleId: 'chapter5',
    promptSi: 'සාම්ප්‍රදායික කොරියානු උත්සව වන 설날 (සොල්ලාල්) සහ 추석 (චුසොක්) සමරනු ලබන්නේ කුමන දින දර්ශනය අනුවද?',
    options: ['양력 (Solar Calendar)', '음력 (Lunar Calendar)', 'ව්‍යාපාරික දින දර්ශනය', 'සති අන්තය පමණි'],
    correctIndex: 1,
    explanationSi: '설날, 추석 සහ 부처님 오신 날 චන්ද්‍ර දින දර්ශනය (음력) මත පදනම් වේ.',
  },
  {
    id: 'ch5_a3_q3',
    moduleId: 'chapter5',
    promptSi: 'ව්‍යාකරණ නිවැරදි වාක්‍යය තෝරන්න. (p.98 Q3)',
    options: [
      '가방은 책상 위에 갔어요.',
      '어제 친구를 만나었어요.',
      '민민아웅 씨는 커피를 마셨어요.',
      '어제는 바쁘지 않았어어요.',
    ],
    correctIndex: 2,
    explanationSi: '마시다 + 었어요 → 마셨어요 (නිවැරදිය).',
  },
  {
    id: 'ch5_a3_q4',
    moduleId: 'chapter5',
    promptSi: 'නිවැරදි වාක්‍යය තෝරන්න. (p.98 Q4)',
    options: [
      '오늘에 기숙사에 왔어요.',
      '수요일에 일을 해요.',
      '저는 회사에서 갔어요.',
      '동생은 집으로 먹었어요.',
    ],
    correctIndex: 1,
    explanationSi: '오늘 සමඟ 에 නොයෙදේ; ගමනාන්තය සඳහා "회사에 갔어요" යෙදේ. "수요일에 일을 해요." නිවැරදිය.',
  },
  {
    id: 'ch5_a3_q5',
    moduleId: 'chapter5',
    promptSi: 'ශ්‍රවණය අසා හිස්තැන පුරවන්න: "오늘은 (       )입니다." (p.99 Q1)',
    audioText: '오늘은 목요일입니다.',
    options: ['월요일', '목요일', '금요일', '일요일'],
    correctIndex: 1,
    explanationSi: 'ශ්‍රවණය: 오늘은 목요일입니다.',
  },
  {
    id: 'ch5_a3_q6',
    moduleId: 'chapter5',
    promptSi: '"수요일에 일해요?" යන ශ්‍රවණ ප්‍රශ්නයට ගැළපෙන පිළිතුර තෝරන්න. (p.99 Q3)',
    audioText: '수요일에 일해요?',
    options: [
      '네, 수요일이에요.',
      '네, 수요일에 일해요.',
      '아니요, 수요일을 좋아해요.',
      '아니요, 수요일에 일이 많아요.',
    ],
    correctIndex: 1,
    explanationSi: 'බදාදා වැඩ කරනවද? → ඔව්, බදාදා වැඩ කරනවා (네, 수요일에 일해요).',
  },
  {
    id: 'ch5_a3_q7',
    moduleId: 'chapter5',
    promptSi: '8월 7일이 무슨 요일이에요? / 월요일이에요. — දෙදෙනා කතා කරන්නේ කුමක් ගැනද? (p.99 Q5)',
    audioText: '8월 7일이 무슨 요일이에요? 월요일이에요.',
    options: ['날씨 (කාලගුණය)', '요일 (සතියේ දවස)', '음식 (ආහාර)', '이름 (නම)'],
    correctIndex: 1,
    explanationSi: '무슨 요일이에요? (මොන දවසද?) යනුවෙන් 요일 පිළිබඳව කතා කරයි.',
  },
  {
    id: 'ch5_a3_q8',
    moduleId: 'chapter5',
    promptSi: '"내일이 몇 월 며칠이에요? / 10월 17일이에요." යන්න නිවැරදිව කියවන ආකාරය කුමක්ද?',
    audioText: '10월 17일이에요.',
    options: ['십월 일칠일', '시월 십칠일', '십월 십칠일', '시월 칠일'],
    correctIndex: 1,
    explanationSi: '10월 "시월" ලෙසද 17일 "십칠일" ලෙසද කියවේ (시월 십칠일).',
  },
];

export const CHAPTER5_ALL_ASSIGNMENTS_TOTAL =
  CHAPTER5_ASSIGNMENT_SET_1.length +
  CHAPTER5_ASSIGNMENT_SET_2.length +
  CHAPTER5_ASSIGNMENT_SET_3.length;
