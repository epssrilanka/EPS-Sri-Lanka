import { Question, UBTExam } from '../types';
import { PDF3_WORKPLACE_ADVANCED_QUESTIONS } from './pdf3WorkplaceAdvancedQuestions';
import { PDF4_READING_GRAMMAR_CLOZE_QUESTIONS } from './pdf4ReadingGrammarClozeQuestions';
import { PDF5_READING_SIGNS_COMPREHENSION_QUESTIONS } from './pdf5ReadingSignsComprehensionQuestions';
import { CHAPTER1_UBT_EXAMS } from './chapter1UbtExams';
import { CHAPTER2_UBT_EXAMS, CHAPTER3_UBT_EXAMS, CHAPTER4_UBT_EXAMS } from './chapter2To4UbtExams';
import { CHAPTER5_UBT_EXAMS } from './chapter5UbtExams';
import { buildThirtyNewUbtExams } from './ubt30PapersData';
import { sanitizeUbtExam, sortUbtExamsSimpleToComplex, stripSinglishAndGlosses } from '../utils/ubtExamSanitizer';

const HAS_KOREAN_REGEX = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/;
const HAS_SINHALA_REGEX = /[\u0D80-\u0DFF]/;
const HAS_LATIN_REGEX = /[A-Za-z]/;

function toPureKoreanQuestion(q: Question, examId: string, examTitle: string, index: number): Question | null {
  if (!q || !Array.isArray(q.options) || q.options.length !== 4) return null;

  const cleanedOptions = q.options.map((opt) => ({
    ...opt,
    text: stripSinglishAndGlosses(opt.text || ''),
  }));

  const allOptionsPureKorean = cleanedOptions.every(
    (opt) =>
      (Boolean(opt.imageUrl) || (HAS_KOREAN_REGEX.test(opt.text) && !HAS_LATIN_REGEX.test(opt.text))) &&
      !HAS_SINHALA_REGEX.test(opt.text)
  );
  if (!allOptionsPureKorean) return null;

  let promptKo = (q.questionKorean || '').trim();
  let audioScriptKorean = q.audioScriptKorean ? stripSinglishAndGlosses(q.audioScriptKorean) : undefined;

  // Extract inline listening script "[음성: ...]" into audioScriptKorean so prompt stays clean Korean instruction
  const audioBracketMatch = promptKo.match(/\[음성:\s*([\s\S]+?)\]/);
  if (audioBracketMatch && audioBracketMatch[1]) {
    audioScriptKorean = stripSinglishAndGlosses(
      audioBracketMatch[1].replace(/\s*남\s*：\s*/g, ' ').replace(/\s*여\s*：\s*/g, ' ').trim()
    );
    promptKo = promptKo.replace(/\s*\[음성:[\s\S]+?\]\s*/g, '').trim();
  } else if (q.type === 'listening' && !audioScriptKorean) {
    audioScriptKorean = stripSinglishAndGlosses(promptKo);
  }

  promptKo = stripSinglishAndGlosses(promptKo);

  if (!promptKo || HAS_SINHALA_REGEX.test(promptKo) || HAS_LATIN_REGEX.test(promptKo)) {
    return null;
  }
  if (audioScriptKorean && (HAS_SINHALA_REGEX.test(audioScriptKorean) || HAS_LATIN_REGEX.test(audioScriptKorean))) {
    return null;
  }

  return {
    id: `${examId}_q${String(index + 1).padStart(2, '0')}`,
    type: q.type,
    chapter: q.chapter,
    questionKorean: promptKo,
    questionSinhala: undefined,
    audioScriptKorean,
    audioUrl: q.audioUrl,
    imageUrl: q.imageUrl,
    options: cleanedOptions,
    correctAnswer: q.correctAnswer,
    explanationSinhala: undefined,
    difficulty: 'hard',
    sourceExamId: examId,
    sourceExamTitle: examTitle,
  };
}

function build20QuestionSet(
  examId: string,
  examTitle: string,
  readingPool: Question[],
  listeningPool: Question[],
  readingCount: number,
  listeningCount: number,
  readingOffset: number,
  listeningOffset: number
): Question[] {
  const pickedReading: Question[] = [];
  for (let i = readingOffset; i < readingPool.length && pickedReading.length < readingCount; i++) {
    const converted = toPureKoreanQuestion(readingPool[i], examId, examTitle, pickedReading.length);
    if (converted) pickedReading.push(converted);
  }

  const pickedListening: Question[] = [];
  for (let i = listeningOffset; i < listeningPool.length && pickedListening.length < listeningCount; i++) {
    const converted = toPureKoreanQuestion(
      listeningPool[i],
      examId,
      examTitle,
      pickedReading.length + pickedListening.length
    );
    if (converted) pickedListening.push(converted);
  }

  return [...pickedReading, ...pickedListening];
}

// Curated pools prioritizing complex EPS-TOPIK passages, graphs, signs, cloze & advanced workplace dialogues
const ADVANCED_READING_POOL: Question[] = [
  ...PDF5_READING_SIGNS_COMPREHENSION_QUESTIONS.slice(120),
  ...PDF4_READING_GRAMMAR_CLOZE_QUESTIONS.slice(120),
  ...PDF5_READING_SIGNS_COMPREHENSION_QUESTIONS.slice(0, 120),
];

const ADVANCED_LISTENING_POOL: Question[] = [
  ...PDF3_WORKPLACE_ADVANCED_QUESTIONS.filter((q) => q.type === 'listening'),
];

const CORE_COMPLEX_EXAMS: UBTExam[] = [
  {
    id: 'exam_complex_ubt_01',
    title: 'EPS-TOPIK Complex UBT Exam 01 (Pure Korean · 20 Questions)',
    sinhalaTitle: 'සංකීර්ණ UBT විභාගය 01 (කොරියානු භාෂාවෙන් පමණි · ප්‍රශ්න 20)',
    description:
      'කිසිදු සිංහල පරිවර්තනයක් හෝ ඉඟියක් නොමැතිව සැබෑ විභාග මට්ටමින් සැකසූ ප්‍රශ්න 20ක (Reading 10 + Listening 10) සංකීර්ණ UBT ප්‍රශ්න පත්‍රය.',
    durationMinutes: 50,
    totalMarks: 200,
    packageTier: 'free',
    isFreeOnHomepage: true,
    category: 'Full Mock',
    sortOrder: 41,
    questions: build20QuestionSet(
      'exam_complex_ubt_01',
      'EPS-TOPIK Complex UBT Exam 01 (Pure Korean · 20 Questions)',
      ADVANCED_READING_POOL,
      ADVANCED_LISTENING_POOL,
      10,
      10,
      0,
      0
    ),
  },
  {
    id: 'exam_complex_ubt_02',
    title: 'EPS-TOPIK Complex UBT Exam 02 (Pure Korean · 20 Questions)',
    sinhalaTitle: 'සංකීර්ණ UBT විභාගය 02 (කොරියානු භාෂාවෙන් පමණි · ප්‍රශ්න 20)',
    description:
      'ප්‍රස්ථාර, ආරක්ෂිත පුවරු, හිස්තැන් පිරවීම් සහ කර්මාන්තශාලා ශ්‍රවණ දෙබස් ඇතුළත් සිංහල පරිවර්තන රහිත ප්‍රශ්න 20ක UBT ප්‍රශ්න පත්‍රය.',
    durationMinutes: 50,
    totalMarks: 200,
    packageTier: 'free',
    isFreeOnHomepage: true,
    category: 'Full Mock',
    sortOrder: 42,
    questions: build20QuestionSet(
      'exam_complex_ubt_02',
      'EPS-TOPIK Complex UBT Exam 02 (Pure Korean · 20 Questions)',
      ADVANCED_READING_POOL,
      ADVANCED_LISTENING_POOL,
      10,
      10,
      25,
      15
    ),
  },
  {
    id: 'exam_complex_ubt_03',
    title: 'EPS-TOPIK Complex Reading UBT 03 (Pure Korean · 20 Questions)',
    sinhalaTitle: 'සංකීර්ණ කියවීමේ UBT විභාගය 03 (කොරියානු භාෂාවෙන් පමණි · ප්‍රශ්න 20)',
    description:
      'සම්පූර්ණ කියවීමේ ඡේද, දැන්වීම්, පෝරම සහ උසස් ව්‍යාකරණ අභ්‍යාස 20කින් සමන්විත සිංහල සහාය රහිත විශේෂ විභාග පත්‍රය.',
    durationMinutes: 40,
    totalMarks: 200,
    packageTier: 'free',
    isFreeOnHomepage: false,
    category: 'Reading Special',
    sortOrder: 43,
    questions: build20QuestionSet(
      'exam_complex_ubt_03',
      'EPS-TOPIK Complex Reading UBT 03 (Pure Korean · 20 Questions)',
      ADVANCED_READING_POOL,
      ADVANCED_LISTENING_POOL,
      20,
      0,
      60,
      0
    ),
  },
  {
    id: 'exam_complex_ubt_04',
    title: 'EPS-TOPIK Complex Master UBT 04 (Pure Korean · 20 Questions)',
    sinhalaTitle: 'සංකීර්ණ මාස්ටර් UBT විභාගය 04 (කොරියානු භාෂාවෙන් පමණි · ප්‍රශ්න 20)',
    description:
      'ඉහළම ලකුණු මට්ටමක් ඉලක්ක කරන සිසුන් සඳහා උසස් කොරියානු Reading සහ Listening ප්‍රශ්න 20කින් සැකසූ විභාග පත්‍රය.',
    durationMinutes: 50,
    totalMarks: 200,
    packageTier: 'silver',
    isFreeOnHomepage: false,
    category: 'Full Mock',
    sortOrder: 44,
    questions: build20QuestionSet(
      'exam_complex_ubt_04',
      'EPS-TOPIK Complex Master UBT 04 (Pure Korean · 20 Questions)',
      ADVANCED_READING_POOL,
      ADVANCED_LISTENING_POOL,
      10,
      10,
      100,
      35
    ),
  },
];

const SANITIZED_CHAPTER_EXAMS: UBTExam[] = [
  ...CHAPTER1_UBT_EXAMS,
  ...CHAPTER2_UBT_EXAMS,
  ...CHAPTER3_UBT_EXAMS,
  ...CHAPTER4_UBT_EXAMS,
  ...CHAPTER5_UBT_EXAMS,
].map(sanitizeUbtExam);

const SANITIZED_CORE_COMPLEX_EXAMS: UBTExam[] = CORE_COMPLEX_EXAMS.map(sanitizeUbtExam);

const ALREADY_USED_QUESTIONS: Question[] = [
  ...SANITIZED_CHAPTER_EXAMS,
  ...SANITIZED_CORE_COMPLEX_EXAMS,
].flatMap((ex) => ex.questions);

export const THIRTY_NEW_UBT_EXAMS: UBTExam[] = buildThirtyNewUbtExams(ALREADY_USED_QUESTIONS).map(
  sanitizeUbtExam
);

export const COMPLEX_UBT_EXAMS: UBTExam[] = sortUbtExamsSimpleToComplex([
  ...SANITIZED_CHAPTER_EXAMS,
  ...THIRTY_NEW_UBT_EXAMS,
  ...SANITIZED_CORE_COMPLEX_EXAMS,
]);
