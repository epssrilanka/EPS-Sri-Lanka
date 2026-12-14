import { Question, UBTExam } from '../types';
import { PDF2_CURRICULUM_QUESTIONS } from './pdf2ListeningCurriculumQuestions';
import { PDF3_BASIC_INTERMEDIATE_QUESTIONS } from './pdf3BasicIntermediateQuestions';
import { PDF3_WORKPLACE_ADVANCED_QUESTIONS } from './pdf3WorkplaceAdvancedQuestions';
import { PDF4_READING_PICTURE_VOCAB_QUESTIONS } from './pdf4ReadingPictureVocabQuestions';
import { PDF4_READING_GRAMMAR_CLOZE_QUESTIONS } from './pdf4ReadingGrammarClozeQuestions';
import { PDF5_READING_SIGNS_COMPREHENSION_QUESTIONS } from './pdf5ReadingSignsComprehensionQuestions';
import {
  CUSTOM_CHART_READING_QUESTIONS,
  CUSTOM_CULTURE_GRAMMAR_READING_QUESTIONS,
  CUSTOM_BOOK1_CULTURE_LISTENING_QUESTIONS,
  CUSTOM_AUDIO_OPTIONS_LISTENING_QUESTIONS,
} from './custom30PaperQuestions';
import { sanitizeUbtQuestion } from '../utils/ubtExamSanitizer';

const HAS_LATIN_OR_SINHALA = /[A-Za-z\u0D80-\u0DFF]/;

export function buildUbtQuestionFingerprint(q: Question): string {
  const s = sanitizeUbtQuestion(q);
  return [
    s.questionKorean || '',
    s.audioScriptKorean || '',
    s.imageUrl || '',
    ...s.options.map((o) => `${o.text || ''}|${o.audioScriptKorean || ''}|${o.imageUrl || ''}`),
  ]
    .join('||')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPureKoreanCandidate(q: Question, isCustom = false): Question | null {
  const s = sanitizeUbtQuestion(q);
  if (!s.questionKorean || !Array.isArray(s.options) || s.options.length !== 4) return null;
  if (!(Number(s.correctAnswer) >= 1 && Number(s.correctAnswer) <= 4)) return null;
  if (/로마자|Romanization|앞의/.test(s.questionKorean)) return null;
  if (HAS_LATIN_OR_SINHALA.test(s.questionKorean)) return null;
  if (s.audioScriptKorean && (HAS_LATIN_OR_SINHALA.test(s.audioScriptKorean) || /①.*②/.test(s.audioScriptKorean))) {
    return null;
  }
  const hasBadOption = s.options.some((opt) => {
    if (!opt.imageUrl && (!opt.text || HAS_LATIN_OR_SINHALA.test(opt.text))) return true;
    if (opt.audioScriptKorean && HAS_LATIN_OR_SINHALA.test(opt.audioScriptKorean)) return true;
    return false;
  });
  if (hasBadOption) return null;

  if (
    !isCustom &&
    /다음 그림|그림에 맞는|표지판|표지|지도|시간표|명세표|약 봉투/.test(s.questionKorean) &&
    !s.imageUrl &&
    !s.options.some((opt) => Boolean(opt.imageUrl))
  ) {
    return null;
  }

  return s;
}

function filterUnusedPool(list: Question[], usedKeys: Set<string>, isCustom = false): Question[] {
  const out: Question[] = [];
  for (const item of list) {
    const clean = isPureKoreanCandidate(item, isCustom);
    if (!clean) continue;
    const key = buildUbtQuestionFingerprint(clean);
    if (usedKeys.has(key)) continue;
    usedKeys.add(key);
    out.push(clean);
  }
  return out;
}

function takeFromPool(pool: Question[], count: number): Question[] {
  if (count <= 0 || pool.length === 0) return [];
  return pool.splice(0, Math.min(count, pool.length));
}

interface PaperBlueprint {
  num: number;
  title: string;
  sinhalaTitle: string;
  description: string;
  durationMinutes: number;
  packageTier: UBTExam['packageTier'];
  isFreeOnHomepage: boolean;
  category: UBTExam['category'];
  difficulty: 'easy' | 'medium' | 'hard';
}

const PAPER_TOPICS: Array<{
  koSub: string;
  siSub: string;
  desc: string;
}> = [
  {
    koSub: '기초 어휘와 그림 읽기',
    siSub: 'මූලික වචන, රූප සටහන් සහ පළමු පොතේ ශ්‍රවණය',
    desc: 'කොරියානු මූලික වචන, රූප සටහන්, ශ්‍රවණ උත්තර සහ පළමු පොතේ මූලික සංවාද ඇතුළත් පිරිසිදු කොරියානු ආදර්ශ ප්‍රශ්න පත්‍රය.',
  },
  {
    koSub: '일상생활과 한국어 공부 그래프',
    siSub: 'එදිනෙදා ජීවිතය, ප්‍රස්ථාර සහ කොරියානු ඉගෙනුම් රටා',
    desc: 'ප්‍රස්ථාර කියවීම, රූප හඳුනාගැනීම සහ ශ්‍රවණ පිළිතුරු තේරීමේ ප්‍රශ්න ඇතුළත් මූලික UBT ප්‍රශ්න පත්‍රය.',
  },
  {
    koSub: '물건 사기와 시간 표현',
    siSub: 'භාණ්ඩ මිලදී ගැනීම, සංඛ්‍යා සහ කාලය ප්‍රකාශ කිරීම',
    desc: 'සංඛ්‍යා, කාලය, රූප සටහන් සහ දෛනික කථන ශ්‍රවණ අභ්‍යාස 20කින් සමන්විත සරල UBT ප්‍රශ්න පත්‍රය.',
  },
  {
    koSub: '가족·장소·기초 문법',
    siSub: 'පවුල, ස්ථාන, මූලික ව්‍යාකරණ සහ සංස්කෘතිය',
    desc: 'පවුල, ස්ථාන හඳුනාගැනීම, ආචාර ධර්ම සංස්කෘතිය සහ මූලික ව්‍යාකරණ පුහුණු ප්‍රශ්න පත්‍රය.',
  },
  {
    koSub: '여가 활동 표와 일상 대화',
    siSub: 'සති අන්ත විවේකය, ප්‍රස්ථාර සහ එදිනෙදා දෙබස්',
    desc: 'සති අන්ත ක්‍රියාකාරකම් ප්‍රස්ථාරය, පළමු පොතේ සංවාද සහ ශ්‍රවණ පිළිතුරු ඇතුළත් පුහුණු පත්‍රය.',
  },
  {
    koSub: '교통·위치와 기초 읽기 완성',
    siSub: 'ප්‍රවාහනය, දිශාවන් සහ පළමු පොතේ සාරාංශය',
    desc: 'මාර්ග හා ප්‍රවාහන වචන, රූප සටහන් සහ පළමු පොතේ ශ්‍රවණ පුහුණු ප්‍රශ්න 20.',
  },
  {
    koSub: '날씨·계절과 생활 예절',
    siSub: 'කාලගුණය, සෘතු, කොරියානු සිරිත් විරිත් සහ ව්‍යාකරණ',
    desc: 'කාලගුණය, සෘතු හතර, ව්‍යාකරණ හිස්තැන් පිරවීම සහ කොරියානු සංස්කෘතික ශ්‍රවණ ප්‍රශ්න.',
  },
  {
    koSub: '기숙사 안내표와 공공장소',
    siSub: 'නේවාසිකාගාර නීති වගුව, පොදු ස්ථාන සහ පුවරු',
    desc: 'නේවාසිකාගාර කාලසටහන් වගුව, පොදු ස්ථාන පුවරු සහ මූලික ව්‍යාකරණ ඇතුළත් මධ්‍යම UBT පත්‍රය.',
  },
  {
    koSub: '한국 음식 문화와 시장',
    siSub: 'කොරියානු ආහාර සංස්කෘතිය, වෙළඳපොළ සහ ව්‍යාකරණ',
    desc: 'ආහාර ඇණවුම් කිරීම, ව්‍යාකරණ සහ කොරියානු සංස්කෘතික කරුණු ඇසුරෙන් සැකසූ ප්‍රශ්න 20.',
  },
  {
    koSub: '병원 이용 안내와 건강',
    siSub: 'රෝහල් මහල් නාමාවලිය, සෞඛ්‍යය සහ ප්‍රතිකාර',
    desc: 'රෝහල් මහල් සැලසුම් වගුව, සෞඛ්‍ය පුවරු සහ රෝහල් ශ්‍රවණ සංවාද ඇතුළත් ප්‍රශ්න පත්‍රය.',
  },
  {
    koSub: '은행·우체국과 공공 서비스',
    siSub: 'බැංකු, තැපැල් සේවා, ව්‍යාකරණ සහ සංස්කෘතිය',
    desc: 'මුදල් හුවමාරු, පොදු සේවා සංවාද සහ ව්‍යාකරණ පුහුණු ප්‍රශ්න 20.',
  },
  {
    koSub: '고향 선물 그래프와 문화',
    siSub: 'ගමට ගෙන යන තෑගි ප්‍රස්ථාරය සහ සම්ප්‍රදායික සිරිත්',
    desc: 'තෑගි සමීක්ෂණ ප්‍රස්ථාරය, කොරියානු උත්සව සංස්කෘතිය සහ ව්‍යාකරණ ප්‍රශ්න.',
  },
  {
    koSub: '작업장 예절과 기초 공구',
    siSub: 'වැඩබිමේ ආචාර ධර්ම, මෙවලම් රූප සහ දෙබස්',
    desc: 'කර්මාන්තශාලා මූලික මෙවලම්, වැඩබිම් ආචාරශීලීත්වය සහ ශ්‍රවණ ප්‍රශ්න 20.',
  },
  {
    koSub: '고속열차 시간표와 한국 생활',
    siSub: 'අධිවේගී දුම්රිය කාලසටහන, ගමනාගමනය සහ සංස්කෘතිය',
    desc: 'දුම්රිය කාලසටහන් වගුව, මාර්ග පුවරු, ව්‍යාකරණ සහ ප්‍රායෝගික ශ්‍රවණ සංවාද.',
  },
  {
    koSub: '안전 표지판과 작업 지시',
    siSub: 'ආරක්ෂිත පුවරු, වැඩ උපදෙස් සහ ශ්‍රවණ පිළිතුරු',
    desc: 'කර්මාන්තශාලා ආරක්ෂිත සලකුණු, හිස්තැන් පිරවීම් සහ වැඩබිම් ශ්‍රවණ සංවාද.',
  },
  {
    koSub: '산업 재해 원인 그래프',
    siSub: 'කර්මාන්ත අනතුරු හේතු ප්‍රස්ථාරය සහ ආරක්ෂාව',
    desc: 'වැඩබිම් අනතුරු ප්‍රස්ථාර විශ්ලේෂණය, ආරක්ෂිත උපකරණ සහ කම්කරු ශ්‍රවණ සංවාද.',
  },
  {
    koSub: '명절(설날·추석)과 한국 문화',
    siSub: 'සොල්ලාල් හා චුසොක් උත්සව සංස්කෘතිය සහ කියවීම',
    desc: 'පාඩම් 60 සංස්කෘතික කොටස්, කියවීමේ ඡේද, ව්‍යාකරණ සහ ශ්‍රවණ සංවාද.',
  },
  {
    koSub: '근로계약서와 취업 절차',
    siSub: 'සේවා ගිවිසුම, රැකියා නීති සහ ව්‍යාකරණ',
    desc: 'රැකියා ගිවිසුම්, පුවරු හා දැන්වීම්, උසස් ව්‍යාකරණ සහ ශ්‍රවණ ප්‍රශ්න 20.',
  },
  {
    koSub: '전기 사용량 변화 그래프',
    siSub: 'විදුලි පරිභෝජන රේඛා ප්‍රස්ථාරය සහ නේවාසිකාගාර නීති',
    desc: 'රේඛා ප්‍රස්ථාර කියවීම, කියවීමේ ඡේද සහ කර්මාන්තශාලා ශ්‍රවණ සංවාද.',
  },
  {
    koSub: '근무 시간·연장 근로와 문법',
    siSub: 'වැඩ මුරය, අතිකාල සේවය සහ උසස් ව්‍යාකරණ',
    desc: 'වැඩ මුර කළමනාකරණය, පුවරු කියවීම, ව්‍යාකරණ සහ වැඩබිම් ශ්‍රවණ ප්‍රශ්න.',
  },
  {
    koSub: '월급 사용 내역 그래프와 송금',
    siSub: 'වැටුප් වියදම් වෘත්ත ප්‍රස්ථාරය, බැංකු සහ සංස්කෘතිය',
    desc: 'වැටුප් භාවිත වෘත්ත ප්‍රස්ථාරය, කියවීමේ ඡේද සහ විදේශ සේවක ශ්‍රවණ සංවාද.',
  },
  {
    koSub: '농업·어업·축산업 현장 어휘',
    siSub: 'කෘෂිකාර්මික, ධීවර හා පශු සම්පත් වැඩබිම් අභ්‍යාස',
    desc: 'විවිධ කර්මාන්ත අංශ, සංස්කෘතික ඡේද, ව්‍යාකරණ සහ වැඩබිම් ශ්‍රවණ ප්‍රශ්න.',
  },
  {
    koSub: '사업장 안전 수칙과 표지 이해',
    siSub: 'වැඩබිම් ආරක්ෂණ නීති, පුවරු සහ කියවීමේ ඡේද',
    desc: 'වැඩබිම් ආරක්ෂණ සලකුණු, දීර්ඝ ඡේද කියවීම සහ කර්මාන්තශාලා ශ්‍රවණ සංවාද.',
  },
  {
    koSub: '급여 명세서 분석과 노무 상식',
    siSub: 'වැටුප් පත්‍රිකා වගුව, අඩුකිරීම් සහ කම්කරු නීති',
    desc: 'සැබෑ වැටුප් පත්‍රිකා වගු විශ්ලේෂණය, බදු හා රක්ෂණ කියවීම සහ උසස් ශ්‍රවණ සංවාද.',
  },
  {
    koSub: '보험(4대 보험)과 출입국 관리',
    siSub: 'විදේශ සේවක රක්ෂණ, වීසා සහ නීති සංස්කෘතිය',
    desc: 'රක්ෂණ 4 සහ ආගමන විගමන නීති, උසස් කියවීමේ ඡේද සහ ද්විත්ව ශ්‍රවණ පිළිතුරු.',
  },
  {
    koSub: '작업 환경 개선과 기계 점검',
    siSub: 'යන්ත්‍රෝපකරණ පරීක්ෂාව, වැඩබිම් පුවරු සහ සංවාද',
    desc: 'යන්ත්‍ර ආරක්ෂාව, දැන්වීම් කියවීම, සංකීර්ණ ව්‍යාකරණ සහ ශ්‍රවණ ප්‍රශ්න 20.',
  },
  {
    koSub: '보호구 착용률 그래프와 안전',
    siSub: 'ආරක්ෂිත උපකරණ පැළඳීමේ ප්‍රස්ථාරය සහ නීති',
    desc: 'ආරක්ෂිත උපකරණ සමීක්ෂණ ප්‍රස්ථාරය, දීර්ඝ ඡේද සහ උසස් වැඩබිම් ශ්‍රවණය.',
  },
  {
    koSub: '고용허가제 법률과 갈등 해결',
    siSub: 'EPS රැකියා නීති, වැඩබිම් සබඳතා සහ ගැටලු විසඳීම',
    desc: 'වැඩබිම් සබඳතා, 60 පාඩම් සංස්කෘතික නීති, කියවීමේ ඡේද සහ උසස් ශ්‍රවණය.',
  },
  {
    koSub: '실전 종합 독해·청해 모의고사',
    siSub: 'සම්පූර්ණ උසස් කියවීම හා ශ්‍රවණය පෙරහුරු විභාගය',
    desc: 'සැබෑ EPS-TOPIK විභාග මට්ටමේ සංකීර්ණ ඡේද, වගු, සංස්කෘතිය සහ ශ්‍රවණ ප්‍රශ්න 20.',
  },
  {
    koSub: '한국 생활 그래프와 최종 마스터',
    siSub: 'කොරියානු ජීවිත ගැටලු ප්‍රස්ථාරය සහ අවසන් මාස්ටර් පත්‍රය',
    desc: 'අවසන් මාස්ටර් සංකීර්ණ UBT විභාග පත්‍රය — ප්‍රස්ථාර, සංස්කෘතිය, ව්‍යාකරණ සහ උසස් ශ්‍රවණ 20.',
  },
];

// Assign the 12 SVG chart questions to 12 evenly spaced papers (covering beginner, intermediate, workplace, and master tiers)
const SVG_CHART_PAPER_MAP: Record<number, number> = {
  2: 0,
  5: 1,
  8: 5,
  10: 6,
  12: 8,
  14: 10,
  16: 2,
  19: 3,
  21: 4,
  24: 7,
  27: 9,
  30: 11,
};

export function buildThirtyNewUbtExams(alreadyUsedQuestions: Question[]): UBTExam[] {
  const usedKeys = new Set<string>(alreadyUsedQuestions.map(buildUbtQuestionFingerprint));

  // Build ordered, deduplicated pure-Korean Reading pools
  const pdf2R = filterUnusedPool(
    PDF2_CURRICULUM_QUESTIONS.filter((q) => q.type === 'reading'),
    usedKeys
  );
  const pdf3BasicR = filterUnusedPool(
    PDF3_BASIC_INTERMEDIATE_QUESTIONS.filter((q) => q.type === 'reading'),
    usedKeys
  );
  const pdf4PicR = filterUnusedPool(PDF4_READING_PICTURE_VOCAB_QUESTIONS, usedKeys);
  const pdf4ClozeR = filterUnusedPool(PDF4_READING_GRAMMAR_CLOZE_QUESTIONS, usedKeys);
  const pdf5AllR = filterUnusedPool(PDF5_READING_SIGNS_COMPREHENSION_QUESTIONS, usedKeys);
  const pdf5ImageR = pdf5AllR.filter((q) => Boolean(q.imageUrl));
  const pdf5PassageR = pdf5AllR.filter((q) => !q.imageUrl);

  const customChartsR = filterUnusedPool(CUSTOM_CHART_READING_QUESTIONS, usedKeys, true);
  const customCultureR = filterUnusedPool(CUSTOM_CULTURE_GRAMMAR_READING_QUESTIONS, usedKeys, true);

  // Build ordered, deduplicated pure-Korean Listening pools
  const pdf2L = filterUnusedPool(
    PDF2_CURRICULUM_QUESTIONS.filter((q) => q.type === 'listening'),
    usedKeys
  );
  const pdf3BasicL = filterUnusedPool(
    PDF3_BASIC_INTERMEDIATE_QUESTIONS.filter((q) => q.type === 'listening'),
    usedKeys
  );
  const pdf3AdvL = filterUnusedPool(
    PDF3_WORKPLACE_ADVANCED_QUESTIONS.filter((q) => q.type === 'listening'),
    usedKeys
  );
  const customBook1CultureL = filterUnusedPool(CUSTOM_BOOK1_CULTURE_LISTENING_QUESTIONS, usedKeys, true);
  const customAudioOptL = filterUnusedPool(CUSTOM_AUDIO_OPTIONS_LISTENING_QUESTIONS, usedKeys, true);

  // Split custom Book1/Culture listening into Book 1 (first 36) and 60-Chapter Culture/Workplace (remaining 36)
  const customBook1L = customBook1CultureL.slice(0, 36);
  const customCultureL = customBook1CultureL.slice(36);

  // Ordered master reading fallback queue sorted simplest -> hardest
  const fallbackReadingQueue = [
    ...pdf2R,
    ...pdf3BasicR,
    ...pdf4PicR,
    ...pdf4ClozeR,
    ...pdf5ImageR,
    ...pdf5PassageR,
  ];
  // Ordered master listening fallback queue sorted simplest -> hardest
  const fallbackListeningQueue = [
    ...pdf2L,
    ...customBook1L,
    ...pdf3BasicL,
    ...customCultureL,
    ...pdf3AdvL,
  ];

  // Track exact slices while mutating working copies cleanly
  const rPools = {
    pdf2R: [...pdf2R],
    pdf3BasicR: [...pdf3BasicR],
    pdf4PicR: [...pdf4PicR],
    pdf4ClozeR: [...pdf4ClozeR],
    pdf5ImageR: [...pdf5ImageR],
    pdf5PassageR: [...pdf5PassageR],
    customCultureR: [...customCultureR],
  };

  const lPools = {
    pdf2L: [...pdf2L],
    customBook1L: [...customBook1L],
    pdf3BasicL: [...pdf3BasicL],
    customCultureL: [...customCultureL],
    pdf3AdvL: [...pdf3AdvL],
    customAudioOptL: [...customAudioOptL],
  };

  // Helper that also consumes from shared pools cleanly without duplicating items
  const pickedIdSet = new Set<string>();
  const pickUnique = (pool: Question[], count: number): Question[] => {
    const taken: Question[] = [];
    while (taken.length < count && pool.length > 0) {
      const candidate = pool.shift()!;
      const k = buildUbtQuestionFingerprint(candidate);
      if (!pickedIdSet.has(k)) {
        pickedIdSet.add(k);
        taken.push(candidate);
      }
    }
    return taken;
  };

  const takeReadingTarget = (batches: Array<[Question[], number]>, totalTarget = 10): Question[] => {
    const out: Question[] = [];
    for (const [pool, cnt] of batches) {
      if (out.length >= totalTarget) break;
      out.push(...pickUnique(pool, Math.min(cnt, totalTarget - out.length)));
    }
    if (out.length < totalTarget) {
      out.push(...pickUnique(rPools.pdf4ClozeR, totalTarget - out.length));
    }
    if (out.length < totalTarget) {
      out.push(...pickUnique(rPools.pdf5PassageR, totalTarget - out.length));
    }
    if (out.length < totalTarget) {
      out.push(...pickUnique(fallbackReadingQueue, totalTarget - out.length));
    }
    return out;
  };

  const takeListeningTarget = (batches: Array<[Question[], number]>, totalTarget = 10): Question[] => {
    const out: Question[] = [];
    for (const [pool, cnt] of batches) {
      if (out.length >= totalTarget) break;
      out.push(...pickUnique(pool, Math.min(cnt, totalTarget - out.length)));
    }
    const listeningFallbacks = [
      lPools.pdf2L,
      lPools.customBook1L,
      lPools.pdf3BasicL,
      lPools.customCultureL,
      lPools.pdf3AdvL,
      lPools.customAudioOptL,
      fallbackListeningQueue,
    ];
    for (const fb of listeningFallbacks) {
      if (out.length >= totalTarget) break;
      out.push(...pickUnique(fb, totalTarget - out.length));
    }
    return out;
  };

  const blueprints: PaperBlueprint[] = PAPER_TOPICS.map((topic, idx) => {
    const num = idx + 1;
    const padded = String(num).padStart(2, '0');
    let durationMinutes = 50;
    let packageTier: UBTExam['packageTier'] = 'premium';
    let category: UBTExam['category'] = 'Full Mock';
    let difficulty: 'easy' | 'medium' | 'hard' = 'hard';
    let levelTagKo = '고급 실전';

    if (num <= 4) {
      durationMinutes = num <= 3 ? 25 : 30;
      packageTier = 'free';
      category = 'Past Paper Model';
      difficulty = 'easy';
      levelTagKo = '초급 1단계';
    } else if (num <= 6) {
      durationMinutes = 30;
      packageTier = 'silver';
      category = 'Past Paper Model';
      difficulty = 'easy';
      levelTagKo = '초급 2단계';
    } else if (num <= 14) {
      durationMinutes = num <= 10 ? 35 : 40;
      packageTier = 'silver';
      category = 'Full Mock';
      difficulty = 'medium';
      levelTagKo = '초중급';
    } else if (num <= 22) {
      durationMinutes = 45;
      packageTier = 'gold';
      category = 'Full Mock';
      difficulty = 'medium';
      levelTagKo = '중급 실무';
    } else if (num <= 24) {
      durationMinutes = 50;
      packageTier = 'gold';
      category = 'Full Mock';
      difficulty = 'hard';
      levelTagKo = '고급 모의';
    } else {
      durationMinutes = 50;
      packageTier = 'premium';
      category = 'Full Mock';
      difficulty = 'hard';
      levelTagKo = '고급 실전';
    }

    return {
      num,
      title: `EPS-TOPIK UBT 실전 모의고사 ${padded}회 (${levelTagKo} · ${topic.koSub})`,
      sinhalaTitle: `UBT ප්‍රශ්න පත්‍රය ${padded} - ${topic.siSub}`,
      description: topic.desc,
      durationMinutes,
      packageTier,
      isFreeOnHomepage: num === 1 || num === 2,
      category,
      difficulty,
    };
  });

  return blueprints.map((bp) => {
    const examId = `exam_ubt_paper_${String(bp.num).padStart(2, '0')}`;
    const svgIdx = SVG_CHART_PAPER_MAP[bp.num];
    const svgChartQ = svgIdx !== undefined ? customChartsR[svgIdx] : undefined;
    const svgChartList: Question[] = [];
    if (svgChartQ) {
      const k = buildUbtQuestionFingerprint(svgChartQ);
      if (!pickedIdSet.has(k)) {
        pickedIdSet.add(k);
        svgChartList.push(svgChartQ);
      }
    }

    let readingQs: Question[];
    let listeningQs: Question[];

    if (bp.num <= 6) {
      // Book 1 Basics: picture vocab + basic reading + culture/grammar + SVG chart; Book 1 listening + 1 spoken-option listening
      readingQs = takeReadingTarget([
        [svgChartList, svgChartList.length],
        [rPools.pdf2R, 4],
        [rPools.pdf4PicR, 4],
        [rPools.pdf3BasicR, 1],
        [rPools.customCultureR, 1],
      ]);
      listeningQs = takeListeningTarget([
        [lPools.pdf2L, 5],
        [lPools.customBook1L, 3],
        [lPools.pdf3BasicL, 1],
        [lPools.customAudioOptL, 1],
      ]);
    } else if (bp.num <= 14) {
      // Everyday & Grammar: pictures + signs/tables + cloze grammar + SVG chart + culture; everyday listening + Book1/culture + 1 spoken-option
      readingQs = takeReadingTarget([
        [svgChartList, svgChartList.length],
        [rPools.pdf4PicR, 3],
        [rPools.pdf5ImageR, 2],
        [rPools.pdf4ClozeR, 3],
        [rPools.pdf3BasicR, 1],
        [rPools.customCultureR, 1],
      ]);
      listeningQs = takeListeningTarget([
        [lPools.pdf3BasicL, 6],
        [lPools.customBook1L, 2],
        [lPools.customCultureL, 1],
        [lPools.customAudioOptL, 1],
      ]);
    } else if (bp.num <= 22) {
      // Workplace, Signs & Culture: signs/charts + cloze + reading passages + culture; workplace/culture listening + 1 spoken-option
      readingQs = takeReadingTarget([
        [svgChartList, svgChartList.length],
        [rPools.pdf5ImageR, 3],
        [rPools.pdf4ClozeR, 3],
        [rPools.pdf5PassageR, 3],
        [rPools.customCultureR, 1],
      ]);
      listeningQs = takeListeningTarget([
        [lPools.pdf3BasicL, 4],
        [lPools.customCultureL, 3],
        [lPools.pdf3AdvL, 2],
        [lPools.customAudioOptL, 1],
      ]);
    } else {
      // Complex Master (23–30): complex charts/tables + advanced cloze + long passages + EPS laws; advanced workplace listening + culture + 1–2 spoken-option
      const audioOptTarget = bp.num >= 25 ? 2 : 1;
      readingQs = takeReadingTarget([
        [svgChartList, svgChartList.length],
        [rPools.pdf5ImageR, 2],
        [rPools.pdf4ClozeR, 3],
        [rPools.pdf5PassageR, 4],
        [rPools.customCultureR, 1],
      ]);
      listeningQs = takeListeningTarget([
        [lPools.pdf3AdvL, bp.num >= 25 ? 6 : 7],
        [lPools.customCultureL, 2],
        [lPools.customAudioOptL, audioOptTarget],
      ]);
    }

    const combined = [...readingQs, ...listeningQs].map((q, qIdx) => ({
      ...q,
      id: `${examId}_q${String(qIdx + 1).padStart(2, '0')}`,
      difficulty: bp.difficulty,
      sourceExamId: examId,
      sourceExamTitle: bp.title,
      questionSinhala: undefined,
      explanationSinhala: undefined,
    }));

    return {
      id: examId,
      title: bp.title,
      sinhalaTitle: bp.sinhalaTitle,
      description: bp.description,
      durationMinutes: bp.durationMinutes,
      totalMarks: 200,
      packageTier: bp.packageTier,
      isFreeOnHomepage: bp.isFreeOnHomepage,
      category: bp.category,
      sortOrder: 10 + bp.num,
      questions: combined,
    };
  });
}
