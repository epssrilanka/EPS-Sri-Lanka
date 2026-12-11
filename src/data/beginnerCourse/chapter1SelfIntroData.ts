import type { BeginnerQuizQuestion } from './hangulData';
import type { TeacherAudioSegment } from '../../components/beginner/useKoreanAudio';

export const CHAPTER1_TEXTBOOK_PDF_URL =
  '/assets/aistudio/New_Syllabus_01_Eps_TopiK_2026-2027_0741397882_Korean_Rawana_600ed0aa.pdf';

export type CountryFlagKey =
  | 'korea'
  | 'nepal'
  | 'east_timor'
  | 'laos'
  | 'mongolia'
  | 'myanmar'
  | 'bangladesh'
  | 'vietnam'
  | 'sri_lanka'
  | 'uzbekistan'
  | 'indonesia'
  | 'china'
  | 'cambodia'
  | 'kyrgyzstan'
  | 'tajikistan'
  | 'thailand'
  | 'pakistan'
  | 'philippines';

export interface Chapter1CountryItem {
  id: CountryFlagKey;
  korean: string;
  sinhalaPron: string;
  sinhalaName: string;
  english: string;
  teacherNoteSi: string;
}

export const CHAPTER1_COUNTRIES: Chapter1CountryItem[] = [
  {
    id: 'korea',
    korean: '한국',
    sinhalaPron: 'හන්-ගුක්',
    sinhalaName: 'දකුණු කොරියාව',
    english: 'Republic of Korea',
    teacherNoteSi: 'අප රැකියාවට යන ප්‍රධාන රටයි. හන් + ගුක් ලෙස පැහැදිලිව උච්චාරණය කරන්න.',
  },
  {
    id: 'nepal',
    korean: '네팔',
    sinhalaPron: 'නේ-පල්',
    sinhalaName: 'නේපාලය',
    english: 'Nepal',
    teacherNoteSi: 'පළමු දෙබසේ මාධු (마두) පැමිණෙන රටයි.',
  },
  {
    id: 'east_timor',
    korean: '동티모르',
    sinhalaPron: 'දොං-ති-මෝ-ර්',
    sinhalaName: 'නැගෙනහිර ටිමෝරය',
    english: 'East Timor',
    teacherNoteSi: 'පළමු දෙබසේ ආගුං (아궁) පැමිණෙන රටයි.',
  },
  {
    id: 'laos',
    korean: '라오스',
    sinhalaPron: 'රා-ඕ-ස්',
    sinhalaName: 'ලාඕසය',
    english: 'Laos',
    teacherNoteSi: 'මුල් ㄹ අකුර මෘදු "ර" ශබ්දයෙන් උච්චාරණය වේ.',
  },
  {
    id: 'mongolia',
    korean: '몽골',
    sinhalaPron: 'මොං-ගොල්',
    sinhalaName: 'මොන්ගෝලියාව',
    english: 'Mongolia',
    teacherNoteSi: 'දෙවන පාඩමේ බාට් (바트) පැමිණෙන රටයි.',
  },
  {
    id: 'myanmar',
    korean: '미얀마',
    sinhalaPron: 'මි-යන්-මා',
    sinhalaName: 'මියන්මාරය',
    english: 'Myanmar',
    teacherNoteSi: 'පුහුණු අභ්‍යාසවල නිතර එන EPS සාමාජික රටකි.',
  },
  {
    id: 'bangladesh',
    korean: '방글라데시',
    sinhalaPron: 'පං-ග්ල්-ලා-දේ-සි',
    sinhalaName: 'බංග්ලාදේශය',
    english: 'Bangladesh',
    teacherNoteSi: '시 යන්න "සි/ශි" ලෙස මෘදුව ශබ්ද කරන්න.',
  },
  {
    id: 'vietnam',
    korean: '베트남',
    sinhalaPron: 'බේ-ත්-නම්',
    sinhalaName: 'වියට්නාමය',
    english: 'Vietnam',
    teacherNoteSi: 'කියවීමේ පරීක්ෂණයේ "휘엔" සිසුවිය පැමිණෙන රටයි.',
  },
  {
    id: 'sri_lanka',
    korean: '스리랑카',
    sinhalaPron: 'ස්-රි-රං-ඛා',
    sinhalaName: 'ශ්‍රී ලංකාව',
    english: 'Sri Lanka',
    teacherNoteSi: 'අපේ මව්බිම! "저는 스리랑카 사람입니다" යනුවෙන් ඔබව හඳුන්වා දෙන්න.',
  },
  {
    id: 'uzbekistan',
    korean: '우즈베키스탄',
    sinhalaPron: 'උ-ජ්-බේ-ඛි-ස්-තන්',
    sinhalaName: 'උස්බෙකිස්තානය',
    english: 'Uzbekistan',
    teacherNoteSi: 'කොටස් වශයෙන් 우-즈-베-키-스-탄 ලෙස කියවන්න.',
  },
  {
    id: 'indonesia',
    korean: '인도네시아',
    sinhalaPron: 'ඉන්-දෝ-නේ-සි-ආ',
    sinhalaName: 'ඉන්දුනීසියාව',
    english: 'Indonesia',
    teacherNoteSi: 'පැහැදිලිව ස්වර 5ක් ලෙස 인-도-네-시-아 කියවන්න.',
  },
  {
    id: 'china',
    korean: '중국',
    sinhalaPron: 'චුං-ගුක්',
    sinhalaName: 'චීනය',
    english: 'China',
    teacherNoteSi: 'දෙවන අභ්‍යාසයේ ලිරී (리리) ශිෂ්‍යාවගේ රටයි.',
  },
  {
    id: 'cambodia',
    korean: '캄보디아',
    sinhalaPron: 'ඛම්-බෝ-ඩි-ආ',
    sinhalaName: 'කාම්බෝජය',
    english: 'Cambodia',
    teacherNoteSi: 'මුල් ㅋ අකුර පිපිරුම් "ඛ" හඬින් කියන්න.',
  },
  {
    id: 'kyrgyzstan',
    korean: '키르기스스탄',
    sinhalaPron: 'ඛි-ර්-ගි-ස්-ස්-තන්',
    sinhalaName: 'කිර්ගිස්තානය',
    english: 'Kyrgyzstan',
    teacherNoteSi: 'EPS-TOPIK රටවල් අතර එන මධ්‍යම ආසියානු රටකි.',
  },
  {
    id: 'tajikistan',
    korean: '타지키스탄',
    sinhalaPron: 'තා-ජි-ඛි-ස්-ස්-තන්',
    sinhalaName: 'තජිකිස්තානය',
    english: 'Tajikistan',
    teacherNoteSi: 'මුල් ㅌ අකුර "ත" හඬින් උච්චාරණය කරන්න.',
  },
  {
    id: 'thailand',
    korean: '태국',
    sinhalaPron: 'තේ-ගුක්',
    sinhalaName: 'තායිලන්තය',
    english: 'Thailand',
    teacherNoteSi: 'දෙවන දෙබසේ නිත්චනන් (닛차난) පැමිණෙන රටයි.',
  },
  {
    id: 'pakistan',
    korean: '파키스탄',
    sinhalaPron: 'පා-ඛි-ස්-තන්',
    sinhalaName: 'පාකිස්තානය',
    english: 'Pakistan',
    teacherNoteSi: 'මුල් ㅍ අකුර පිපිරුම් "ප/ඵ" හඬින් කියන්න.',
  },
  {
    id: 'philippines',
    korean: '필리핀',
    sinhalaPron: 'පිල්-ලි-පින්',
    sinhalaName: 'පිලිපීනය',
    english: 'The Philippines',
    teacherNoteSi: 'ㄹ + ㄹ හමුවන විට "ල්-ලි" ලෙස ලිස්සා යන "ල" හඬින් කියවේ.',
  },
];

export const CHAPTER1_CORE_WORDS_1 = [
  { korean: '어느', pronSi: 'ඔ-න්', meaningSi: 'කුමන / මොන', exampleKo: '어느 나라' },
  { korean: '나라', pronSi: 'නා-රා', meaningSi: 'රට', exampleKo: '어느 나라 사람입니까?' },
  { korean: '사람', pronSi: 'සා-රම්', meaningSi: 'පුද්ගලයා / ජාතිකයා', exampleKo: '스리랑카 사람' },
  { korean: '이름', pronSi: 'ඉ-ර්ම්', meaningSi: 'නම', exampleKo: '제 이름은' },
  { korean: '국적', pronSi: 'ගුක්-ජොක්', meaningSi: 'ජාතිකත්වය', exampleKo: '국적: 스리랑카' },
  { korean: '누구', pronSi: 'නු-ගු', meaningSi: 'කවුද', exampleKo: '누구입니까?' },
];

export type OccupationIconKey =
  | 'student'
  | 'teacher'
  | 'office_worker'
  | 'worker'
  | 'police'
  | 'firefighter'
  | 'public_official'
  | 'clerk'
  | 'doctor'
  | 'nurse'
  | 'cook'
  | 'driver'
  | 'technician'
  | 'carpenter'
  | 'farmer'
  | 'fisherman';

export interface Chapter1OccupationItem {
  id: OccupationIconKey;
  korean: string;
  sinhalaPron: string;
  sinhalaName: string;
  english: string;
  hasBatcheem: boolean;
}

export const CHAPTER1_OCCUPATIONS: Chapter1OccupationItem[] = [
  { id: 'student', korean: '학생', sinhalaPron: 'හක්-සෙං', sinhalaName: 'ශිෂ්‍යයා', english: 'Student', hasBatcheem: true },
  { id: 'teacher', korean: '선생님', sinhalaPron: 'සොන්-සෙං-නිම්', sinhalaName: 'ගුරුවරයා / ගුරුවරිය', english: 'Teacher', hasBatcheem: true },
  { id: 'office_worker', korean: '회사원', sinhalaPron: 'හ්වේ-සා-වොන්', sinhalaName: 'කාර්යාල සේවකයා', english: 'Company Employee', hasBatcheem: true },
  { id: 'worker', korean: '근로자', sinhalaPron: 'ග්න්-ලෝ-ජා', sinhalaName: 'කම්කරුවා / සේවකයා', english: 'Worker', hasBatcheem: false },
  { id: 'police', korean: '경찰관', sinhalaPron: 'ග්‍යොං-චල්-ග්වන්', sinhalaName: 'පොලිස් නිලධාරියා', english: 'Police Officer', hasBatcheem: true },
  { id: 'firefighter', korean: '소방관', sinhalaPron: 'සෝ-බං-ග්වන්', sinhalaName: 'ගිනි නිවන භටයා', english: 'Firefighter', hasBatcheem: true },
  { id: 'public_official', korean: '공무원', sinhalaPron: 'ගොං-මු-වොන්', sinhalaName: 'රජයේ නිලධාරියා', english: 'Public Official', hasBatcheem: true },
  { id: 'clerk', korean: '점원', sinhalaPron: 'චොම්-වොන්', sinhalaName: 'වෙළඳසැල් සේවකයා', english: 'Store Clerk', hasBatcheem: true },
  { id: 'doctor', korean: '의사', sinhalaPron: 'උයි-සා', sinhalaName: 'වෛද්‍යවරයා', english: 'Doctor', hasBatcheem: false },
  { id: 'nurse', korean: '간호사', sinhalaPron: 'ගන්-හෝ-සා', sinhalaName: 'හෙදිය', english: 'Nurse', hasBatcheem: false },
  { id: 'cook', korean: '요리사', sinhalaPron: 'යෝ-රි-සා', sinhalaName: 'කෝකියා', english: 'Cook / Chef', hasBatcheem: false },
  { id: 'driver', korean: '운전기사', sinhalaPron: 'උන්-ජොන්-ගි-සා', sinhalaName: 'රියදුරා', english: 'Driver', hasBatcheem: false },
  { id: 'technician', korean: '기술자', sinhalaPron: 'ගි-සුල්-ජා', sinhalaName: 'තාක්ෂණික ශිල්පියා', english: 'Technician', hasBatcheem: false },
  { id: 'carpenter', korean: '목수', sinhalaPron: 'මොක්-සු', sinhalaName: 'වඩු කාර්මිකයා', english: 'Carpenter', hasBatcheem: false },
  { id: 'farmer', korean: '농부', sinhalaPron: 'නොං-බු', sinhalaName: 'ගොවියා', english: 'Farmer', hasBatcheem: false },
  { id: 'fisherman', korean: '어부', sinhalaPron: 'ඔ-බු', sinhalaName: 'ධීවරයා', english: 'Fisherperson', hasBatcheem: false },
];

export const CHAPTER1_CORE_WORDS_2 = [
  { korean: '씨', pronSi: 'ස්සි', meaningSi: 'මහත්මයා / මෙනවිය (නමට පසුව)', exampleKo: '아궁 씨' },
  { korean: '저', pronSi: 'චො', meaningSi: 'මම (ආචාරශීලී)', exampleKo: '저는 근로자입니다' },
  { korean: '네', pronSi: 'නේ', meaningSi: 'ඔව්', exampleKo: '네, 회사원입니다' },
  { korean: '아니요', pronSi: 'ආ-නි-යෝ', meaningSi: 'නැත', exampleKo: '아니요, 농부입니다' },
  { korean: '잘 부탁드립니다', pronSi: 'චල් බු-තක්-ද්-රිම්-නි-දා', meaningSi: 'ඉදිරියේදී හොඳින් කටයුතු කරමු', exampleKo: '만나서 반갑습니다. 잘 부탁드립니다.' },
];

export interface TeacherGuidedLesson {
  id: string;
  titleSi: string;
  segments: TeacherAudioSegment[];
}

export const CHAPTER1_TEACHER_LESSONS: Record<string, TeacherGuidedLesson> = {
  overview: {
    id: 'overview',
    titleSi: 'පළමු පාඩම: 자기소개 · තමන්ව හඳුන්වා දීම (Book p.50)',
    segments: [
      {
        lang: 'si',
        text: 'ආයුබෝවන්! අද අපි 2026–2027 නව EPS-TOPIK විෂය නිර්දේශයේ පළමු පාඩම ආරම්භ කරමු.',
        labelSi: 'පළමු පාඩම ආරම්භය: තමන්ව හඳුන්වා දීම',
      },
      {
        lang: 'ko',
        text: '자기소개',
        labelSi: '자기소개 (චා-ගි-සෝ-ගේ · Self Introduction)',
        koreanText: '자기소개',
      },
      {
        lang: 'si',
        text: 'මේ පාඩමෙන් ඔබ කුමන රටේ කෙනෙක්දැයි ඇසීමට සහ පිළිතුරු දීමටත්, රැකියාව කුමක්දැයි කීමටත් ඉගෙන ගනී.',
        labelSi: 'පාඩමේ ප්‍රධාන ඉලක්ක දෙක',
      },
      {
        lang: 'ko',
        text: '어느 나라 사람입니까? 저는 네팔 사람입니다.',
        labelSi: 'ඔබ කුමන රටේ කෙනෙක්ද? මම නේපාල ජාතිකයෙක්මි.',
        koreanText: '어느 나라 사람입니까? 저는 네팔 사람입니다.',
      },
    ],
  },
  countries: {
    id: 'countries',
    titleSi: 'රටවල් 18 සහ ජාතිකත්වය පැහැදිලි කිරීම (Book p.51)',
    segments: [
      {
        lang: 'si',
        text: 'පොතේ 51 වන පිටුවෙන් අපි රටවල් 18 කොරියානු භාෂාවෙන් හඳුන්වන ආකාරය ඉගෙන ගනිමු.',
        labelSi: 'රටවල් සහ ජාතිකත්වය',
      },
      {
        lang: 'ko',
        text: '어느 나라 사람입니까?',
        labelSi: 'ඔබ කුමන රටේ කෙනෙක්ද? (ඔ-න් නා-රා සා-ර-මිම්-නි-ක්කා?)',
        koreanText: '어느 나라 사람입니까?',
      },
      {
        lang: 'si',
        text: 'ඔබ ශ්‍රී ලංකාවේ කෙනෙක් බව කියන්න රටේ නමට "සා-රම්" එක් කර මෙලෙස කියන්න.',
        labelSi: 'ශ්‍රී ලංකාව හඳුන්වා දීම',
      },
      {
        lang: 'ko',
        text: '저는 스리랑카 사람입니다.',
        labelSi: 'මම ශ්‍රී ලාංකිකයෙක්මි. (චො-න්න් ස්-රි-රං-ඛා සා-ර-මිම්-නි-දා)',
        koreanText: '저는 스리랑카 사람입니다.',
      },
      {
        lang: 'si',
        text: 'වැදගත් රටවල් කිහිපයක් සාමාන්‍ය කථන වේගයෙන් උච්චාරණය කරමු.',
        labelSi: 'ප්‍රධාන රටවල් උච්චාරණය',
      },
      {
        lang: 'ko',
        text: '한국, 네팔, 베트남, 태국, 필리핀',
        labelSi: '한국 · 네팔 · 베트남 · 태국 · 필리핀',
        koreanText: '한국 · 네팔 · 베트남 · 태국 · 필리핀',
      },
    ],
  },
  grammar1: {
    id: 'grammar1',
    titleSi: 'ව්‍යාකරණ 1: 입니다 / 입니까? පැහැදිලි කිරීම (Book p.52)',
    segments: [
      {
        lang: 'si',
        text: 'කොරියානු වාක්‍යයක අගට නාම පදයක් සමඟ "වේ" යන්න කීමට "ඉම්-නි-දා" යොදයි. ප්‍රශ්නයක් ඇසීමට "ඉම්-නි-ක්කා?" යොදයි.',
        labelSi: 'ව්‍යාකරණ නීතිය: 입니다 සහ 입니까?',
      },
      {
        lang: 'ko',
        text: '아궁입니다. 어느 나라 사람입니까? 동티모르 사람입니다.',
        labelSi: 'මම ආගුං. කුමන රටේද? නැගෙනහිර ටිමෝරයේ කෙනෙක්මි.',
        koreanText: '아궁입니다. 어느 나라 사람입니까? 동티모르 사람입니다.',
      },
      {
        lang: 'si',
        text: 'රටේ නමට 받침 ඇති නැති බව බැලීමට අවශ්‍ය නැත. සියලුම නාම පද අගට 입니다 / 입니까? කෙළින්ම එක් වේ.',
        labelSi: 'පහසු නීතිය: සෑම නාම පදයකටම පොදුයි',
      },
      {
        lang: 'ko',
        text: '저는 스리랑카 사람입니다. 네팔 사람입니까?',
        labelSi: '저는 스리랑카 사람입니다. · 네팔 사람입니까?',
        koreanText: '저는 스리랑카 사람입니다. 네팔 사람입니까?',
      },
    ],
  },
  dialogue1: {
    id: 'dialogue1',
    titleSi: 'පළමු දෙබස (아궁 & 마두) සහ ㅏ, ㅓ, ㅗ උච්චාරණය (Book p.53)',
    segments: [
      {
        lang: 'si',
        text: 'පොතේ 53 වන පිටුවේ පළමු දෙබසේ ආගුං සහ මාධු මුලින්ම හමුවී නම සහ රට විමසන ආකාරය අසන්න.',
        labelSi: 'පළමු දෙබස හඳුන්වා දීම',
      },
      {
        lang: 'ko',
        text: '안녕하세요? 저는 아궁입니다. 어느 나라 사람입니까? 저는 네팔 사람입니다.',
        labelSi: 'ආගුං සහ මාධුගේ සංවාදය (Track 28)',
        koreanText: '안녕하세요? 저는 아궁입니다. 어느 나라 사람입니까? 저는 네팔 사람입니다.',
      },
      {
        lang: 'si',
        text: 'උච්චාරණ කොටසේදී ㅏ කියන විට මුඛය හොඳින් අරින්න. ㅓ කියන විට මදක් අඩුවෙන් අරින්න. ㅗ කියන විට තොල් රවුම් කරන්න.',
        labelSi: 'මුඛ හැඩය සහ ස්වර උච්චාරණය (Track 29)',
      },
      {
        lang: 'ko',
        text: '아, 어, 오. 아기, 어제, 오리.',
        labelSi: '아 : 어 : 오 — 아기 (ළදරුවා) : 어제 (ඊයේ) : 오리 (තාරාවා)',
        koreanText: '아기 : 어제 : 오리',
      },
    ],
  },
  occupations: {
    id: 'occupations',
    titleSi: 'රැකියා නාම 16 නිවැරදිව කියවීම (Book p.54)',
    segments: [
      {
        lang: 'si',
        text: 'පොතේ 54 වන පිටුවේ ඇති රැකියා නාම ඉගෙන ගමු. "학생" යනු ශිෂ්‍යයායි. "선생님" යනු ගුරුවරයායි.',
        labelSi: 'ශිෂ්‍යයා සහ ගුරුවරයා',
      },
      {
        lang: 'ko',
        text: '학생, 선생님',
        labelSi: '학생 (හක්-සෙං) · 선생님 (සොන්-සෙං-නිම්)',
        koreanText: '학생, 선생님',
      },
      {
        lang: 'si',
        text: 'කර්මාන්තශාලා සේවකයා "ග්න්-ලෝ-ජා", කාර්යාල සේවකයා "හ්වේ-සා-වොන්", තාක්ෂණික ශිල්පියා "ගි-සුල්-ජා" ලෙස කියවේ.',
        labelSi: 'කර්මාන්ත හා කාර්යාල රැකියා',
      },
      {
        lang: 'ko',
        text: '근로자, 회사원, 기술자, 목수',
        labelSi: '근로자 (සේවකයා) · 회사원 (කාර්යාල) · 기술자 (තාක්ෂණ) · 목수 (වඩු)',
        koreanText: '근로자, 회사원, 기술자, 목수',
      },
      {
        lang: 'si',
        text: 'වෛද්‍යවරයා, හෙදිය, කෝකියා, ගොවියා සහ ධීවරයා කොරියානු භාෂාවෙන් කියන හැටි අසන්න.',
        labelSi: 'වෛද්‍ය, ආහාර හා කෘෂි/ධීවර රැකියා',
      },
      {
        lang: 'ko',
        text: '의사, 간호사, 요리사, 농부, 어부',
        labelSi: '의사 · 간호사 · 요리사 · 농부 · 어부',
        koreanText: '의사, 간호사, 요리사, 농부, 어부',
      },
    ],
  },
  grammar2: {
    id: 'grammar2',
    titleSi: 'ව්‍යාකරණ 2: 은 / 는 නිපාතය පැහැදිලි කිරීම (Book p.55)',
    segments: [
      {
        lang: 'si',
        text: 'වචනයක අගට හල් අකුරක් (받침) ඇත්නම් "은" යොදන්න. හල් අකුරක් නැත්නම් "는" යොදන්න.',
        labelSi: '은 / 는 යෙදීමේ නීතිය (받침 O -> 은 / 받침 X -> 는)',
      },
      {
        lang: 'ko',
        text: '푸캄은 회사원입니다. 자야는 의사입니다.',
        labelSi: '푸캄은 (පච්චිම් ඇත -> 은) · 자야는 (පච්චිම් නැත -> 는)',
        koreanText: '푸캄은 회사원입니다. 자야는 의사입니다.',
      },
      {
        lang: 'si',
        text: 'ඔබ ගැන කියන විට "저" අක්ෂරයේ හල් නොමැති නිසා සෑම විටම "저는" ලෙස යෙදේ.',
        labelSi: 'තමන් ගැන පැවසීමේදී "저는"',
      },
      {
        lang: 'ko',
        text: '저는 스리랑카 사람입니다. 저는 근로자입니다.',
        labelSi: '저는 스리랑카 사람입니다. · 저는 근로자입니다.',
        koreanText: '저는 스리랑카 사람입니다. 저는 근로자입니다.',
      },
    ],
  },
  dialogue2: {
    id: 'dialogue2',
    titleSi: 'දෙවන දෙබස (닛차난 & 칼로) සහ 유용한 표현 (Book p.56)',
    segments: [
      {
        lang: 'si',
        text: 'පොතේ 56 වන පිටුවේ දෙවන දෙබසේ නිත්චනන් සහ කාලෝ රට සහ රැකියාව ගැන විමසයි. දෙබස සාමාන්‍ය වේගයෙන් අසන්න.',
        labelSi: 'දෙවන දෙබස (Track 30)',
      },
      {
        lang: 'ko',
        text: '칼로 씨는 학생입니까? 아니요. 저는 근로자입니다.',
        labelSi: 'කාලෝ ශිෂ්‍යයෙක්ද? නැත, මම සේවකයෙක්මි.',
        koreanText: '칼로 씨는 학생입니까? 아니요. 저는 근로자입니다.',
      },
      {
        lang: 'si',
        text: 'මුලින්ම කෙනෙකු හමුවී තමන්ව හඳුන්වා දුන් පසු "ඉදිරියේදී හොඳින් කටයුතු කරමු" යන්න කීමට "잘 부탁드립니다" කියයි.',
        labelSi: 'ප්‍රයෝජනවත් යෙදුම (Track 31)',
      },
      {
        lang: 'ko',
        text: '안녕하세요? 처음 뵙겠습니다. 안녕하세요? 잘 부탁드립니다.',
        labelSi: '잘 부탁드립니다. (චල් බු-තක්-ද්-රිම්-නි-දා)',
        koreanText: '안녕하세요? 처음 뵙겠습니다. 잘 부탁드립니다.',
      },
    ],
  },
  culture: {
    id: 'culture',
    titleSi: 'කොරියානු ආචාර සමාචාර සහ හැඳුනුම්පත (Book p.57)',
    segments: [
      {
        lang: 'si',
        text: 'කොරියාවේ වැඩිහිටියන්ට හෝ ප්‍රධානීන්ට ආචාර කරන විට හිස නමා "අන්-න්‍යොං-හා-සේ-යෝ" හෝ "අන්-න්‍යොං-හා-සිම්-නි-ක්කා" යැයි කියන්න.',
        labelSi: 'වැඩිහිටියන්ට හිස නමා ආචාර කිරීම',
      },
      {
        lang: 'ko',
        text: '안녕하세요? 안녕하십니까?',
        labelSi: '안녕하세요? / 안녕하십니까? (උදේ, දවල්, රාත්‍රී ඕනෑම වේලාවක භාවිතා වේ)',
        koreanText: '안녕하세요? 안녕하십니까?',
      },
      {
        lang: 'si',
        text: 'සම වයසේ මිතුරන්ට හෝ බාල අයට "අන්-න්‍යොං?" කියයි. වැඩිහිටියෙකු සමඟ අතට අත දෙන විට වම් අතින් දකුණු අතට ආධාර කරන්න.',
        labelSi: 'මිතුරන්ට ආචාර කිරීම සහ අතට අත දීමේ සිරිත',
      },
      {
        lang: 'ko',
        text: '안녕? 외국인 등록증. 성명, 국가, 체류자격.',
        labelSi: '안녕? · 외국인 등록증 (විදේශික ලියාපදිංචි හැඳුනුම්පත)',
        koreanText: '안녕? 외국인 등록증. 성명, 국가, 체류자격.',
      },
    ],
  },
  practice_ubt: {
    id: 'practice_ubt',
    titleSi: 'පළමු පාඩමේ පැවරුම් සහ UBT විභාග සූදානම (Book p.58–59)',
    segments: [
      {
        lang: 'si',
        text: 'පළමු පාඩමේ රටවල්, රැකියා, 입니다/입니까? සහ 은/는 පැවරුම් 3 සම්පූර්ණ කර UBT ආදර්ශ විභාග 2ට මුහුණ දෙන්න.',
        labelSi: 'විභාග උපදෙස්',
      },
      {
        lang: 'ko',
        text: '저는 스리랑카 사람입니다. 근로자입니다. 잘 부탁드립니다.',
        labelSi: 'ප්‍රධාන වාක්‍ය රටාව පුනරීක්ෂණය',
        koreanText: '저는 스리랑카 사람입니다. 근로자입니다. 잘 부탁드립니다.',
      },
    ],
  },
};

export interface P52PracticeCardItem {
  id: CountryFlagKey;
  labelKo: string;
  labelSi: string;
  imageUrl: string;
  isExample?: boolean;
}

export const CHAPTER1_P52_PRACTICE_CARDS: P52PracticeCardItem[] = [
  {
    id: 'philippines',
    labelKo: '필리핀',
    labelSi: 'පිලිපීනය [보기]',
    imageUrl: '/assets/chapter1/practice/p52_ex_philippines.jpg',
    isExample: true,
  },
  {
    id: 'thailand',
    labelKo: '태국',
    labelSi: '(1) තායිලන්තය',
    imageUrl: '/assets/chapter1/practice/p52_ex_thailand.jpg',
  },
  {
    id: 'myanmar',
    labelKo: '미얀마',
    labelSi: '(2) මියන්මාරය',
    imageUrl: '/assets/chapter1/practice/p52_ex_myanmar.jpg',
  },
  {
    id: 'cambodia',
    labelKo: '캄보디아',
    labelSi: '(3) කාම්බෝජය',
    imageUrl: '/assets/chapter1/practice/p52_ex_cambodia.jpg',
  },
  {
    id: 'bangladesh',
    labelKo: '방글라데시',
    labelSi: '(4) බංග්ලාදේශය',
    imageUrl: '/assets/chapter1/practice/p52_ex_bangladesh.jpg',
  },
];

export const CHAPTER1_P51_MATCH_ITEMS: { id: CountryFlagKey; korean: string; sinhala: string }[] = [
  { id: 'cambodia', korean: '캄보디아', sinhala: 'කාම්බෝජය' },
  { id: 'indonesia', korean: '인도네시아', sinhala: 'ඉන්දුනීසියාව' },
  { id: 'myanmar', korean: '미얀마', sinhala: 'මියන්මාරය' },
  { id: 'nepal', korean: '네팔', sinhala: 'නේපාලය' },
  { id: 'vietnam', korean: '베트남', sinhala: 'වියට්නාමය' },
];

export const CHAPTER1_P54_MATCH_ITEMS: { id: OccupationIconKey; korean: string; sinhala: string }[] = [
  { id: 'carpenter', korean: '목수', sinhala: 'වඩු කාර්මිකයා' },
  { id: 'office_worker', korean: '회사원', sinhala: 'කාර්යාල සේවකයා' },
  { id: 'fisherman', korean: '어부', sinhala: 'ධීවරයා' },
  { id: 'farmer', korean: '농부', sinhala: 'ගොවියා' },
  { id: 'technician', korean: '기술자', sinhala: 'තාක්ෂණික ශිල්පියා' },
];

export const CHAPTER1_P55_EUN_NEUN_DRILLS: {
  id: number;
  prefixKo: string;
  suffixKo: string;
  correct: '은' | '는';
  meaningSi: string;
  reasonSi: string;
}[] = [
  {
    id: 1,
    prefixKo: '리리',
    suffixKo: '농부입니다.',
    correct: '는',
    meaningSi: 'ලිරී ගොවියෙකි.',
    reasonSi: '리 අක්ෂරයේ 받침 නැති නිසා 는 යෙදේ.',
  },
  {
    id: 2,
    prefixKo: '닛차난',
    suffixKo: '태국 사람입니다.',
    correct: '은',
    meaningSi: 'නිත්චනන් තායිලන්ත ජාතිකයෙකි.',
    reasonSi: '난 අක්ෂරයේ ㄴ (받침) ඇති නිසා 은 යෙදේ.',
  },
  {
    id: 3,
    prefixKo: '지수 씨',
    suffixKo: '학생입니다.',
    correct: '는',
    meaningSi: 'ජිසු ශිෂ්‍යයෙකි.',
    reasonSi: '씨 අක්ෂරයේ 받침 නැති නිසා 는 යෙදේ.',
  },
  {
    id: 4,
    prefixKo: '아궁',
    suffixKo: '동티모르 사람입니다.',
    correct: '은',
    meaningSi: 'ආගුං නැගෙනහිර ටිමෝරයේ කෙනෙකි.',
    reasonSi: '궁 අක්ෂරයේ ㅇ (받침) ඇති නිසා 은 යෙදේ.',
  },
  {
    id: 5,
    prefixKo: '카림',
    suffixKo: '어부입니다.',
    correct: '은',
    meaningSi: 'කරීම් ධීවරයෙකි.',
    reasonSi: '림 අක්ෂරයේ ㅁ (받침) ඇති නිසා 은 යෙදේ.',
  },
  {
    id: 6,
    prefixKo: '수피카',
    suffixKo: '간호사입니다.',
    correct: '는',
    meaningSi: 'සුපිකා හෙදියකි.',
    reasonSi: '카 අක්ෂරයේ 받침 නැති නිසා 는 යෙදේ.',
  },
];

export const CHAPTER1_P55_SPEAK_ITEMS: {
  nameKo: string;
  particle: '은' | '는';
  occId: OccupationIconKey;
  occKo: string;
  meaningSi: string;
  isExample?: boolean;
}[] = [
  { nameKo: '칼로', particle: '는', occId: 'worker', occKo: '근로자', meaningSi: 'කාලෝ සේවකයෙකි. [보기]', isExample: true },
  { nameKo: '이반', particle: '은', occId: 'carpenter', occKo: '목수', meaningSi: 'ඉවාන් වඩු කාර්මිකයෙකි.' },
  { nameKo: '수루', particle: '는', occId: 'nurse', occKo: '간호사', meaningSi: 'සුරූ හෙදියකි.' },
  { nameKo: '아딧', particle: '은', occId: 'office_worker', occKo: '회사원', meaningSi: 'ආදිත් කාර්යාල සේවකයෙකි.' },
  { nameKo: '모니카', particle: '는', occId: 'teacher', occKo: '선생님', meaningSi: 'මොනිකා ගුරුවරියකි.' },
];

export interface Chapter1DialogueLine {
  speaker: string;
  korean: string;
  pronSi: string;
  meaningSi: string;
}

export const CHAPTER1_DIALOGUE_1: Chapter1DialogueLine[] = [
  {
    speaker: '아궁 (ආගුං)',
    korean: '안녕하세요? 저는 아궁입니다.',
    pronSi: 'අන්-න්‍යොං-හා-සේ-යෝ? චො-න්න් ආ-ගුං-ඉම්-නි-දා.',
    meaningSi: 'ආයුබෝවන්? මම ආගුං වෙමි.',
  },
  {
    speaker: '아궁 (ආගුං)',
    korean: '어느 나라 사람입니까?',
    pronSi: 'ඔ-න් නා-රා සා-ර-මිම්-නි-ක්කා?',
    meaningSi: 'ඔබ කුමන රටේ කෙනෙක්ද?',
  },
  {
    speaker: '마두 (මාධු)',
    korean: '저는 네팔 사람입니다. 이름이 무엇입니까?',
    pronSi: 'චො-න්න් නේ-පල් සා-ර-මිම්-නි-දා. ඉ-ර්-මි මු-ඔ-සිම්-නි-ක්කා?',
    meaningSi: 'මම නේපාල ජාතිකයෙක්මි. ඔබේ නම කුමක්ද?',
  },
  {
    speaker: '아궁 (ආගුං)',
    korean: '제 이름은 아궁입니다. 동티모르 사람입니다.',
    pronSi: 'චේ ඉ-ර්-මන් ආ-ගුං-ඉම්-නි-දා. දොං-ති-මෝ-ර් සා-ර-මිම්-නි-දා.',
    meaningSi: 'මගේ නම ආගුං. මම නැගෙනහිර ටිමෝරයේ කෙනෙක්මි.',
  },
];

export const CHAPTER1_DIALOGUE_2: Chapter1DialogueLine[] = [
  {
    speaker: '닛차난 (නිත්චනන්)',
    korean: '칼로 씨는 근로자입니까?',
    pronSi: 'ඛල්-ලෝ ස්සි-න්න් ග්න්-ලෝ-ජා-ඉම්-නි-ක්කා?',
    meaningSi: 'කාලෝ මහත්මයා සේවකයෙක්ද?',
  },
  {
    speaker: '칼로 (කාලෝ)',
    korean: '네, 근로자입니다. 어느 나라 사람입니까?',
    pronSi: 'නේ, ග්න්-ලෝ-ජා-ඉම්-නි-දා. ඔ-න් නා-රා සා-ර-මිම්-නි-ක්කා?',
    meaningSi: 'ඔව්, සේවකයෙක්මි. ඔබ කුමන රටේ කෙනෙක්ද?',
  },
  {
    speaker: '닛차난 (නිත්චනන්)',
    korean: '저는 태국 사람입니다. 학생입니다.',
    pronSi: 'චො-න්න් තේ-ගුක් සා-ර-මිම්-නි-දා. හක්-සෙං-ඉම්-නි-දා.',
    meaningSi: 'මම තායිලන්ත ජාතිකයෙක්මි. ශිෂ්‍යාවක්මි.',
  },
  {
    speaker: '칼로 (කාලෝ)',
    korean: '저는 필리핀 사람입니다. 잘 부탁드립니다.',
    pronSi: 'චො-න්න් පිල්-ලි-පින් සා-ර-මිම්-නි-දා. චල් බු-තක්-ද්-රිම්-නි-දා.',
    meaningSi: 'මම පිලිපීන ජාතිකයෙක්මි. ඉදිරියේදී හොඳින් කටයුතු කරමු.',
  },
];

// ==================== MULTIPLE CHAPTER 1 ASSIGNMENTS ====================

export const CHAPTER1_ASSIGNMENT_SET_1: BeginnerQuizQuestion[] = [
  {
    id: 'ch1_a1_q1',
    moduleId: 'chapter1',
    promptSi: 'ශ්‍රී ලංකාව කොරියානු භාෂාවෙන් නිවැරදිව ලියන ආකාරය කුමක්ද?',
    promptKo: 'Sri Lanka',
    audioText: '스리랑카',
    options: ['스리랑카', '방글라데시', '인도네시아', '우즈베키스탄'],
    correctIndex: 0,
    explanationSi: '스리랑카 (ස්-රි-රං-ඛා) යනු ශ්‍රී ලංකාවයි.',
  },
  {
    id: 'ch1_a1_q2',
    moduleId: 'chapter1',
    promptSi: 'පළමු පාඩමේ පොතට අනුව "한국" යනු කුමන රටද?',
    promptKo: '한국',
    audioText: '한국',
    options: ['චීනය', 'තායිලන්තය', 'දකුණු කොරියාව', 'මොන්ගෝලියාව'],
    correctIndex: 2,
    explanationSi: '한국 (හන්-ගුක්) යනු දකුණු කොරියාවයි.',
  },
  {
    id: 'ch1_a1_q3',
    moduleId: 'chapter1',
    promptSi: 'පහත ප්‍රශ්නයට නිවැරදි ව්‍යාකරණ පිළිතුර තෝරන්න.',
    promptKo: '어느 나라 사람(   )? — 저는 네팔 사람입니다.',
    audioText: '어느 나라 사람입니까?',
    options: ['입니다', '입니까', '은', '는'],
    correctIndex: 1,
    explanationSi: 'ප්‍රශ්නයක් අසන විට නාම පදයට පසුව "입니까?" යෙදේ.',
  },
  {
    id: 'ch1_a1_q4',
    moduleId: 'chapter1',
    promptSi: '"아궁" යන නම අගට ㅇ (හල් අකුරක් / 받침) ඇති බැවින් ගැළපෙන නිපාතය කුමක්ද?',
    promptKo: '아궁(   ) 동티모르 사람입니다.',
    audioText: '아궁은 동티모르 사람입니다.',
    options: ['은', '는', '이', '가'],
    correctIndex: 0,
    explanationSi: 'අවසන් අක්ෂරයේ 받침 (හල් අකුරක්) ඇති විට "은" යෙදේ.',
  },
  {
    id: 'ch1_a1_q5',
    moduleId: 'chapter1',
    promptSi: '"저" (මම) යන වචනයේ 받침 නොමැති නිසා නිවැරදි යෙදුම කුමක්ද?',
    promptKo: '저(   ) 스리랑카 사람입니다.',
    audioText: '저는 스리랑카 사람입니다.',
    options: ['은', '는', '입니까', '씨'],
    correctIndex: 1,
    explanationSi: '저 අක්ෂරය ස්වරයකින් අවසන් වන (받침 නැති) නිසා "저는" ලෙස යෙදේ.',
  },
  {
    id: 'ch1_a1_q6',
    moduleId: 'chapter1',
    promptSi: '"동티모르" යනුවෙන් හඳුන්වන රට කුමක්ද?',
    promptKo: '동티모르',
    audioText: '동티모르',
    options: ['වියට්නාමය', 'නැගෙනහිර ටිමෝරය', 'ලාඕසය', 'කාම්බෝජය'],
    correctIndex: 1,
    explanationSi: '동티모르 (දොං-ති-මෝ-ර්) යනු නැගෙනහිර ටිමෝරයයි.',
  },
  {
    id: 'ch1_a1_q7',
    moduleId: 'chapter1',
    promptSi: '"국적" යන කොරියානු වචනයේ සිංහල තේරුම කුමක්ද?',
    promptKo: '국적',
    audioText: '국적',
    options: ['නම', 'රැකියාව', 'ජාතිකත්වය', 'ආචාරය'],
    correctIndex: 2,
    explanationSi: '국적 (ගුක්-ජොක්) යනු ජාතිකත්වය (Nationality) යන්නයි.',
  },
  {
    id: 'ch1_a1_q8',
    moduleId: 'chapter1',
    promptSi: 'ශ්‍රවණ කොටස අසා නිවැරදි රටේ නම තෝරන්න.',
    promptKo: '태국',
    audioText: '태국',
    options: ['තායිලන්තය (태국)', 'චීනය (중국)', 'පාකිස්තානය (파키스탄)', 'මියන්මාරය (미얀마)'],
    correctIndex: 0,
    explanationSi: '태국 (තේ-ගුක්) යනු තායිලන්තයයි.',
  },
];

export const CHAPTER1_ASSIGNMENT_SET_2: BeginnerQuizQuestion[] = [
  {
    id: 'ch1_a2_q1',
    moduleId: 'chapter1',
    promptSi: '"근로자" යන රැකියා නාමයේ තේරුම කුමක්ද?',
    promptKo: '근로자',
    audioText: '근로자',
    options: ['ශිෂ්‍යයා', 'කම්කරුවා / සේවකයා', 'ගුරුවරයා', 'පොලිස් නිලධාරියා'],
    correctIndex: 1,
    explanationSi: '근로자 (ග්න්-ලෝ-ජා) යනු සේවකයා / කම්කරුවා යන්නයි.',
  },
  {
    id: 'ch1_a2_q2',
    moduleId: 'chapter1',
    promptSi: 'ගිනි නිවන භටයා කොරියානු භාෂාවෙන් හඳුන්වන්නේ කෙසේද?',
    promptKo: 'Firefighter',
    audioText: '소방관',
    options: ['경찰관', '공무원', '소방관', '점원'],
    correctIndex: 2,
    explanationSi: '소방관 (සෝ-බං-ග්වන්) යනු ගිනි නිවන භටයා වේ. 경찰관 යනු පොලිස් නිලධාරියායි.',
  },
  {
    id: 'ch1_a2_q3',
    moduleId: 'chapter1',
    promptSi: 'වඩු කාර්මිකයා යන අරුත දෙන කොරියානු වචනය කුමක්ද?',
    promptKo: 'Carpenter (투안은 ____입니다.)',
    audioText: '목수',
    options: ['농부', '어부', '목수', '요리사'],
    correctIndex: 2,
    explanationSi: '목수 (මොක්-සු) යනු වඩු කාර්මිකයායි. 농부 ගොවියාද, 어부 ධීවරයාද වේ.',
  },
  {
    id: 'ch1_a2_q4',
    moduleId: 'chapter1',
    promptSi: 'හිස්තැනට ගැළපෙන පිළිතුර තෝරන්න.',
    promptKo: '가: 어부입니까?  나: (   ), 저는 농부입니다.',
    audioText: '어부입니까? 아니요, 저는 농부입니다.',
    options: ['네', '아니요', '어느', '누구'],
    correctIndex: 1,
    explanationSi: 'වෘත්තීන් දෙක වෙනස් බැවින් "නැත (아니요)" යනුවෙන් පිළිතුරු දිය යුතුය.',
  },
  {
    id: 'ch1_a2_q5',
    moduleId: 'chapter1',
    promptSi: 'පහත දෙබසේ "칼로 씨는 근로자입니까?" ප්‍රශ්නයට නිවැරදි පිළිතුර කුමක්ද?',
    promptKo: '칼로 — 필리핀 · 근로자',
    audioText: '네, 근로자입니다.',
    options: ['네, 근로자입니다.', '아니요, 학생입니다.', '중국 사람입니다.', '의사입니까?'],
    correctIndex: 0,
    explanationSi: 'දෙවන දෙබස අනුව 칼로 යනු පිලිපීන ජාතික සේවකයෙකි (근로자).',
  },
  {
    id: 'ch1_a2_q6',
    moduleId: 'chapter1',
    promptSi: '"운전기사" යන වචනයෙන් හැඳින්වෙන්නේ කවුද?',
    promptKo: '운전기사',
    audioText: '운전기사',
    options: ['තාක්ෂණික ශිල්පියා', 'හෙදිය', 'වෙළඳසැල් සේවකයා', 'රියදුරා'],
    correctIndex: 3,
    explanationSi: '운전기사 (උන්-ජොන්-ගි-සා) යනු රියදුරායි.',
  },
  {
    id: 'ch1_a2_q7',
    moduleId: 'chapter1',
    promptSi: '"점원" සහ "회사원" යන වචන දෙකේ නිවැරදි තේරුම් මොනවාද?',
    promptKo: '점원 · 회사원',
    audioText: '점원, 회사원',
    options: [
      'වෛද්‍යවරයා සහ හෙදිය',
      'වෙළඳසැල් සේවකයා සහ කාර්යාල සේවකයා',
      'ගොවියා සහ ධීවරයා',
      'ගුරුවරයා සහ ශිෂ්‍යයා',
    ],
    correctIndex: 1,
    explanationSi: '점원 වෙළඳසැල් සේවකයා වන අතර 회사원 කාර්යාල සේවකයා වේ.',
  },
  {
    id: 'ch1_a2_q8',
    moduleId: 'chapter1',
    promptSi: 'නව හඳුනාගැනීමක් අවසානයේ "ඉදිරියේදී හොඳින් කටයුතු කරමු" යන්න කීමට භාවිතා කරන ප්‍රයෝජනවත් යෙදුම කුමක්ද?',
    promptKo: 'Useful Expression',
    audioText: '잘 부탁드립니다',
    options: ['어느 나라 사람입니까?', '이름이 무엇입니까?', '잘 부탁드립니다.', '누구입니까?'],
    correctIndex: 2,
    explanationSi: '잘 부탁드립니다 (චල් බු-තක්-ද්-රිම්-නි-දා) පළමු හමුවීමේදී භාවිතා වන ප්‍රධාන ආචාර යෙදුමකි.',
  },
];

export const CHAPTER1_ASSIGNMENT_SET_3: BeginnerQuizQuestion[] = [
  {
    id: 'ch1_a3_q1',
    moduleId: 'chapter1',
    promptSi: 'කොරියාවේ වැඩිහිටියෙකු හෝ ආයතන ප්‍රධානියෙකු හමුවූ විට ආචාර කරන නිවැරදි ක්‍රමය කුමක්ද?',
    promptKo: '한국의 인사 예절',
    audioText: '안녕하세요? 안녕하십니까?',
    options: [
      'අත වනා "안녕?" යැයි කීම',
      'හිස නමා "안녕하세요? / 안녕하십니까?" යැයි කීම',
      'තනි වම් අතින් අතට අත දීම',
      'කිසිවක් නොකියා සිටීම',
    ],
    correctIndex: 1,
    explanationSi: 'වැඩිහිටියන්ට සහ ප්‍රධානීන්ට හිස නමා "안녕하세요?" හෝ "안녕하십니까?" කියා ආචාර කළ යුතුය.',
  },
  {
    id: 'ch1_a3_q2',
    moduleId: 'chapter1',
    promptSi: 'වැඩිහිටියෙකු සමඟ අතට අත දීමේදී (악수) කළ යුත්තේ කුමක්ද?',
    promptKo: '악수 예절',
    audioText: '왼손으로 오른팔을 받치고 악수합니다.',
    options: [
      'වම් අතින් දකුණු අතට/වැලමිටට ආධාර කර අතට අත දීම',
      'දකුණු අත සාක්කුවේ දමාගෙන වම් අතින් අත දීම',
      'අත් දෙකම පිටුපසට තබාගෙන සිටීම',
      'වැඩිහිටියන්ට "안녕?" කීම',
    ],
    correctIndex: 0,
    explanationSi: 'කොරියානු සිරිත අනුව ගෞරවය දැක්වීමට වම් අතින් දකුණු අතට හෝ වැලමිටට ආධාර කර අතට අත දෙයි.',
  },
  {
    id: 'ch1_a3_q3',
    moduleId: 'chapter1',
    promptSi: 'පොතේ 58 වන පිටුවේ ඇති "외국인 등록증" (විදේශික හැඳුනුම්පත) අනුව "성명: 휘엔 / 국가: 베트남" යන්නෙහි තේරුම කුමක්ද?',
    promptKo: '외국인 등록증 · 성명: 휘엔 · 국가: 베트남',
    audioText: '성명, 국가, 체류자격',
    options: [
      'නම හ්වියන් සහ රට වියට්නාමය වේ',
      'නම හ්වියන් සහ රට තායිලන්තය වේ',
      'රැකියාව ගුරුවරයා වේ',
      'නම කාලෝ සහ රට පිලිපීනය වේ',
    ],
    correctIndex: 0,
    explanationSi: '성명 යනු නම වන අතර 국가 යනු රට/ජාතිකත්වය වේ.',
  },
  {
    id: 'ch1_a3_q4',
    moduleId: 'chapter1',
    promptSi: 'හැඳුනුම්පතේ "체류자격: 비전문취업(E-9)" යනුවෙන් දැක්වෙන්නේ කුමක්ද?',
    promptKo: '체류자격: 비전문취업(E-9)',
    audioText: '비전문취업',
    options: ['සංචාරක වීසා', 'ශිෂ්‍ය වීසා', 'EPS සාමාන්‍ය රැකියා වීසා කාණ්ඩය', 'වෛද්‍ය රක්ෂණ අංකය'],
    correctIndex: 2,
    explanationSi: 'EPS-TOPIK හරහා කොරියාවට යන ශ්‍රමිකයින්ට හිමිවන වීසා කාණ්ඩය "비전문취업 (E-9)" වේ.',
  },
  {
    id: 'ch1_a3_q5',
    moduleId: 'chapter1',
    promptSi: 'ශබ්ද උච්චාරණ අභ්‍යාසය අනුව "아기 : 어제 : 오리" යන වචන තුනේ නිවැරදි තේරුම් පිළිවෙල කුමක්ද?',
    promptKo: '아기 : 어제 : 오리',
    audioText: '아기, 어제, 오리',
    options: [
      'ළදරුවා : ඊයේ : තාරාවා',
      'තාරාවා : අද : ළදරුවා',
      'ඊයේ : හෙට : පූසා',
      'ළදරුවා : හෙට : කුරුල්ලා',
    ],
    correctIndex: 0,
    explanationSi: '아기 (ළදරුවා), 어제 (ඊයේ), 오리 (තාරාවා) — ㅏ, ㅓ, ㅗ මුඛ විවර වෙනස පුහුණු වන වචන 3කි.',
  },
  {
    id: 'ch1_a3_q6',
    moduleId: 'chapter1',
    promptSi: 'කොරියානු ආචාර වචනයක් වන "안녕하세요?" භාවිතා කළ හැකි වේලාව කුමක්ද?',
    promptKo: '인사 시간',
    audioText: '안녕하세요',
    options: [
      'උදෑසන පමණි',
      'සවස පමණි',
      'උදේ, දවල්, රාත්‍රී ඕනෑම වේලාවක',
      'රාත්‍රී නින්දට පෙර පමණි',
    ],
    correctIndex: 2,
    explanationSi: 'කොරියාවේ වේලාව අනුව වෙනස් නොවී ඕනෑම වේලාවක "안녕하세요?" භාවිතා කරයි.',
  },
  {
    id: 'ch1_a3_q7',
    moduleId: 'chapter1',
    promptSi: 'හිස්තැනට ගැළපෙන වචනය තෝරන්න: "모니카(   ) 선생님입니다."',
    promptKo: '모니카(   ) 선생님입니다.',
    audioText: '모니카는 선생님입니다.',
    options: ['은', '는', '입니다', '입니까'],
    correctIndex: 1,
    explanationSi: '카 අක්ෂරයේ 받침 නොමැති නිසා "모니카는" ලෙස "는" යෙදේ.',
  },
  {
    id: 'ch1_a3_q8',
    moduleId: 'chapter1',
    promptSi: 'පහත ශ්‍රවණ වාක්‍යයට අදාළ නිවැරදි පිළිතුර තෝරන්න.',
    promptKo: '[ශ්‍රවණ] 어느 나라 사람입니까?',
    audioText: '어느 나라 사람입니까?',
    options: [
      '저는 의사입니다.',
      '저는 몽골 사람입니다.',
      '제 이름은 칼로입니다.',
      '아니요, 학생입니다.',
    ],
    correctIndex: 1,
    explanationSi: '"ඔබ කුමන රටේ කෙනෙක්ද?" යන ප්‍රශ්නයට රටක් සමඟ "저는 [나라] 사람입니다" ලෙස පිළිතුරු දිය යුතුය.',
  },
];

export const CHAPTER1_ALL_ASSIGNMENTS_TOTAL =
  CHAPTER1_ASSIGNMENT_SET_1.length +
  CHAPTER1_ASSIGNMENT_SET_2.length +
  CHAPTER1_ASSIGNMENT_SET_3.length;
