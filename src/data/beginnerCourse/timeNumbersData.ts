// Beginner Korean Self-Study: Korean Time Telling & Number Systems
// Exact curriculum & 12-item worksheet derived from "කොරියානු භාෂාවේ වෙලාව ගණනය කිරීම.pdf" (8 pages)

import type { BeginnerQuizQuestion } from './hangulData';

export interface KoreanNumberRow {
  num: number;
  nativeKo: string;
  nativeHourForm?: string;
  nativeSi: string;
  sinoKo: string;
  sinoSi: string;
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

export const SINO_TENS = [
  { num: 10, ko: '십', si: 'ශිප්' },
  { num: 20, ko: '이십', si: 'ඊ-ශිප්' },
  { num: 30, ko: '삼십', si: 'සම්-ශිප්' },
  { num: 40, ko: '사십', si: 'සා-ශිප්' },
  { num: 50, ko: '오십', si: 'ඕ-ශිප්' },
  { num: 100, ko: '백', si: 'පැක්' },
];

export const NATIVE_TENS = [
  { num: 20, ko: '스물', si: 'සුමුල්' },
  { num: 30, ko: '서른', si: 'සොරන්' },
  { num: 40, ko: '마흔', si: 'මාහන්' },
  { num: 50, ko: '쉰', si: 'ශ්වින්' },
];

export const TIME_PERIOD_WORDS = [
  { ko: '오전', si: 'පෙරවරු (AM)', ruleSi: 'උදෑසන සිට දහවල් 12 දක්වා වේලාවන් සඳහා වේලාවට ඉදිරියෙන් යෙදේ.' },
  { ko: '오후', si: 'පස්වරු (PM)', ruleSi: 'දහවල් 12 සිට රාත්‍රී දක්වා වේලාවන් සඳහා යෙදේ.' },
  { ko: '밤', si: 'රාත්‍රී (Night)', ruleSi: 'රාත්‍රී කාලය හැඳින්වීමට (උදා: 밤 열 시 - රෑ 10).' },
  { ko: '반', si: 'මිනිත්තු 30 / භාගය', ruleSi: '삼십 분 (මිනිත්තු 30) වෙනුවට 반 භාවිතා කළ හැක (උදා: 두 시 반).' },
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
    qKo: '몇 시에 잡니까?',
    qSi: 'කීයටද නිදාගන්නේ?',
    aKo: '밤 열 시에 잡니다.',
    aSi: 'රාත්‍රී 10:00 ට නිදාගන්නවා.',
  },
];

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
  // 이에요 after consonant (분 ends in ㄴ), 예요 after vowel (시 ends in ㅣ)
  const ending = minuteKo ? '이에요.' : '예요.';
  const fullPhrase = `${basePhrase}${ending}`;
  const paddedMin = String(safeMin).padStart(2, '0');
  const sinhalaText = `${periodSi} ${safeHour}:${paddedMin}`;

  return { periodKo, hourKo, minuteKo, fullPhrase, sinhalaText };
}

// All 12 exact worksheet items from Time PDF p.8 + 4 conceptual checkpoints = 16 Assignments
export const TIME_ASSIGNMENTS: BeginnerQuizQuestion[] = [
  {
    id: 'tm_01',
    moduleId: 'time',
    promptSi: 'පැවරුම 1 (PDF අභ්‍යාසය): "පෙරවරු 6:00" යන්න කොරියානු භාෂාවෙන් නිවැරදිව ලියන ආකාරය තෝරන්න.',
    audioText: '오전 여섯 시',
    options: ['오전 여섯 시', '오전 육 시', '오후 여섯 시', '오전 여섯 분'],
    correctIndex: 0,
    explanationSi: 'පැය (시) සඳහා මූලික කොරියානු සංඛ්‍යා භාවිතා වන බැවින් 6 = 여섯 සහ පෙරවරු = 오전 වේ.',
  },
  {
    id: 'tm_02',
    moduleId: 'time',
    promptSi: 'පැවරුම 2 (PDF අභ්‍යාසය): "පෙරවරු 9:30" යන්න නිවැරදිව කොරියානු භාෂාවෙන් කුමක්ද?',
    audioText: '오전 아홉 시 삼십 분',
    options: ['오전 구 시 삼십 분', '오전 아홉 시 삼십 분', '오후 아홉 시 삼십 분', '오전 아홉 시 서른 분'],
    correctIndex: 1,
    explanationSi: 'පැය 9 = 아홉 시 (Native), මිනිත්තු 30 = 삼십 분 (Sino). එබැවින් 오전 아홉 시 삼십 분 වේ.',
  },
  {
    id: 'tm_03',
    moduleId: 'time',
    promptSi: 'පැවරුම 3 (PDF අභ්‍යාසය): "පස්වරු 1:15" යන්න නිවැරදිව තෝරන්න.',
    audioText: '오후 한 시 십오 분',
    options: ['오후 하나 시 십오 분', '오전 한 시 십오 분', '오후 한 시 십오 분', '오후 일 시 십오 분'],
    correctIndex: 2,
    explanationSi: '하나 යන්න පැය සමඟ එන විට "한 시" ලෙස කෙටි වේ. මිනිත්තු 15 = 십오 분.',
  },
  {
    id: 'tm_04',
    moduleId: 'time',
    promptSi: 'පැවරුම 4 (PDF අභ්‍යාසය): "පස්වරු 3:00" යන්න කොරියානු භාෂාවෙන් තෝරන්න.',
    audioText: '오후 세 시',
    options: ['오후 셋 시', '오후 삼 시', '오후 세 시', '오전 세 시'],
    correctIndex: 2,
    explanationSi: '셋 යන්න පැය (시) සමඟ එන විට "세 시" ලෙස කෙටි වේ.',
  },
  {
    id: 'tm_05',
    moduleId: 'time',
    promptSi: 'පැවරුම 5 (PDF අභ්‍යාසය): "රාත්‍රී 10:00" යන්න කොරියානු භාෂාවෙන් තෝරන්න.',
    audioText: '밤 열 시',
    options: ['밤 십 시', '오전 열 시', '밤 열 시', '밤 열 분'],
    correctIndex: 2,
    explanationSi: 'රාත්‍රී = 밤 (හෝ 오후), 10 වන පැය = 열 시.',
  },
  {
    id: 'tm_06',
    moduleId: 'time',
    promptSi: 'පැවරුම 6 (PDF අභ්‍යාසය): "පස්වරු 4:45" යන්න නිවැරදිව කොරියානු භාෂාවෙන් කුමක්ද?',
    audioText: '오후 네 시 사십오 분',
    options: ['오후 넷 시 사십오 분', '오후 네 시 사십오 분', '오후 사 시 사십오 분', '오후 네 시 마흔다섯 분'],
    correctIndex: 1,
    explanationSi: '넷 යන්න පැය සමඟ එන විට "네 시" ලෙස කෙටි වේ. මිනිත්තු 45 = 사십오 분 (Sino).',
  },
  {
    id: 'tm_07',
    moduleId: 'time',
    promptSi: 'පැවරුම 7 (PDF අභ්‍යාසය): "한 시 이십 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '한 시 이십 분',
    audioText: '한 시 이십 분',
    options: ['1:02', '1:20', '2:10', '11:20'],
    correctIndex: 1,
    explanationSi: '한 시 = පැය 1, 이십 분 = මිනිත්තු 20 -> 1:20.',
  },
  {
    id: 'tm_08',
    moduleId: 'time',
    promptSi: 'පැවරුම 8 (PDF අභ්‍යාසය): "두 시 삼십 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '두 시 삼십 분',
    audioText: '두 시 삼십 분',
    options: ['2:30', '3:20', '12:30', '2:13'],
    correctIndex: 0,
    explanationSi: '두 시 = පැය 2, 삼십 분 = මිනිත්තු 30 -> 2:30.',
  },
  {
    id: 'tm_09',
    moduleId: 'time',
    promptSi: 'පැවරුම 9 (PDF අභ්‍යාසය): "네 시 십오 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '네 시 십오 분',
    audioText: '네 시 십오 분',
    options: ['3:15', '4:50', '4:15', '5:14'],
    correctIndex: 2,
    explanationSi: '네 시 = පැය 4, 십오 분 = මිනිත්තු 15 -> 4:15.',
  },
  {
    id: 'tm_10',
    moduleId: 'time',
    promptSi: 'පැවරුම 10 (PDF අභ්‍යාසය): "여섯 시 사십 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '여섯 시 사십 분',
    audioText: '여섯 시 사십 분',
    options: ['6:14', '6:40', '7:40', '5:40'],
    correctIndex: 1,
    explanationSi: '여섯 시 = පැය 6, 사십 분 = මිනිත්තු 40 -> 6:40.',
  },
  {
    id: 'tm_11',
    moduleId: 'time',
    promptSi: 'පැවරුම 11 (PDF අභ්‍යාසය): "열한 시 오 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '열한 시 오 분',
    audioText: '열한 시 오 분',
    options: ['11:50', '10:05', '11:05', '12:05'],
    correctIndex: 2,
    explanationSi: '열한 시 = පැය 11, 오 분 = මිනිත්තු 5 -> 11:05.',
  },
  {
    id: 'tm_12',
    moduleId: 'time',
    promptSi: 'පැවරුම 12 (PDF අභ්‍යාසය): "열두 시 오십 분" යන්න ඉලක්කමෙන් කීයද?',
    promptKo: '열두 시 오십 분',
    audioText: '열두 시 오십 분',
    options: ['12:05', '12:50', '10:50', '2:50'],
    correctIndex: 1,
    explanationSi: '열두 시 = පැය 12, 오십 분 = මිනිත්තු 50 -> 12:50.',
  },
  {
    id: 'tm_13',
    moduleId: 'time',
    promptSi: 'කොරියානු භාෂාවේදී "분" (මිනිත්තු) සහ "초" (තත්පර) ගණනය කිරීමට යොදාගන්නා සංඛ්‍යා ක්‍රමය කුමක්ද?',
    options: ['මූලික කොරියානු සංඛ්‍යා (하나, 둘)', 'සයිනෝ කොරියානු සංඛ්‍යා (일, 이)', 'ඉංග්‍රීසි සංඛ්‍යා', 'දෙකම භාවිතා කළ නොහැක'],
    correctIndex: 1,
    explanationSi: 'පැය (시) සඳහා මූලික කොරියානු සංඛ්‍යාද, මිනිත්තු (분) සහ තත්පර (초) සඳහා සයිනෝ කොරියානු සංඛ්‍යාද යොදාගනී.',
  },
  {
    id: 'tm_14',
    moduleId: 'time',
    promptSi: 'පන්තිය පෙරවරු 8:00 ට ආරම්භ වේ යන්න කොරියානු වාක්‍යයකින් කියන නිවැරදි ආකාරය කුමක්ද?',
    audioText: '수업이 오전 여덟 시에 시작해요',
    options: [
      '수업이 오전 팔 시에 시작해요.',
      '수업이 오전 여덟 시에 시작해요.',
      '수업이 오후 여덟 분에 시작해요.',
      '수업이 밤 아홉 시에 시작해요.',
    ],
    correctIndex: 1,
    explanationSi: 'පෙරවරු 8 = 오전 여덟 시. කාලය පසුපස "ට" යන අර්ථයෙන් "에" නිපාතය යෙදේ.',
  },
];
