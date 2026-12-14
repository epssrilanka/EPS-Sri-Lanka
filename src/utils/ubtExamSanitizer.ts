import type { Question, UBTExam } from '../types';

export const BASIC_STARTER_EXAM_IDS = [
  'exam_ch01_self_intro_01',
  'exam_ch01_self_intro_02',
  'exam_ch02_daily_items_01',
  'exam_ch02_daily_items_02',
  'exam_ch03_locations_01',
  'exam_ch03_locations_02',
  'exam_ch04_actions_01',
  'exam_ch04_actions_02',
  'exam_ch05_dates_days_01',
  'exam_ch05_dates_days_02',
] as const;

const BASIC_STARTER_RANK_MAP = new Map<string, number>(
  BASIC_STARTER_EXAM_IDS.map((id, idx) => [id, idx + 1])
);

const COMPLEX_RANK_MAP = new Map<string, number>([
  ['exam_complex_ubt_01', 41],
  ['exam_complex_ubt_02', 42],
  ['exam_complex_ubt_03', 43],
  ['exam_complex_ubt_04', 44],
  ['exam_free_01', 51],
  ['exam_free_02', 52],
  ['exam_silver_01', 53],
  ['exam_gold_01', 54],
  ['exam_premium_master_01', 55],
]);

export function isBasicStarterUbtExam(examOrId: Pick<UBTExam, 'id'> | string | null | undefined): boolean {
  const id = typeof examOrId === 'string' ? examOrId : examOrId?.id;
  if (!id) return false;
  return BASIC_STARTER_RANK_MAP.has(id);
}

export function getUbtExamSortRank(
  exam: Partial<Pick<UBTExam, 'id' | 'packageTier' | 'examMode' | 'category' | 'sortOrder' | 'title'>>
): number {
  const id = String(exam.id || '');
  const basicRank = BASIC_STARTER_RANK_MAP.get(id);
  if (basicRank !== undefined) return basicRank;

  const paperMatch = id.match(/^exam_ubt_paper_(\d{1,3})$/);
  if (paperMatch) {
    return 10 + Number(paperMatch[1]); // 11..40
  }

  const complexRank = COMPLEX_RANK_MAP.get(id);
  if (complexRank !== undefined) return complexRank;

  if (typeof exam.sortOrder === 'number' && Number.isFinite(exam.sortOrder)) {
    return exam.sortOrder;
  }

  const tierScore: Record<string, number> = {
    free: 1,
    all: 2,
    silver: 3,
    gold: 4,
    premium: 5,
  };
  const tierOffset = tierScore[String(exam.packageTier || 'silver')] ?? 3;
  const isOmr = exam.examMode === 'omr' || exam.category === 'OMR Paper';
  return (isOmr ? 900 : 100) + tierOffset * 10;
}

export function sortUbtExamsSimpleToComplex<
  T extends Partial<Pick<UBTExam, 'id' | 'packageTier' | 'examMode' | 'category' | 'sortOrder' | 'title'>>
>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    const rankDiff = getUbtExamSortRank(a) - getUbtExamSortRank(b);
    if (rankDiff !== 0) return rankDiff;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
}

/**
 * Strips Singlish romanization, inline Sinhala translations, and English glosses
 * from UBT prompts and answer options so exams present clean, pure Korean CBT text.
 */
export function stripSinglishAndGlosses(raw: string): string {
  if (!raw) return '';
  let text = String(raw);

  // Convert common Latin abbreviations used inside Korean textbook prompts into pure Korean
  text = text
    .replace(/\bTV\b/g, '텔레비전')
    .replace(/\bKTX\b/g, '고속열차')
    .replace(/\bATM\b/g, '현금인출기')
    .replace(/\bPC\b/g, '컴퓨터')
    .replace(/\bEPS-TOPIK\b/gi, '고용허가제 한국어능력시험')
    .replace(/\bEPS\b/g, '고용허가제')
    .replace(/\bTOPIK\b/gi, '한국어능력시험')
    .replace(/\bSNS\b/g, '사회관계망서비스');

  // Remove "[듣기 - Listening]" prefix or similar mixed markers
  text = text.replace(/\[듣기\s*[-–—]\s*Listening\]\s*/gi, '');

  // Remove any parenthetical glosses containing Sinhala or 2+ Latin letters
  text = text.replace(/\s*\([^)]*[\u0D80-\u0DFF][^)]*\)/gu, '');
  text = text.replace(/\s*\([^)]*[A-Za-z]{2,}[^)]*\)/g, '');

  // Strip speaker markers like "남 ：" or "여：" if standalone in scripts while keeping Korean
  text = text.replace(/^\s*(남|여)\s*[：:]\s*/gm, '$1: ');

  // Collapse extra spaces on lines without destroying intentional paragraph breaks
  text = text
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trimEnd())
    .join('\n')
    .trim();

  return text;
}

export function sanitizeUbtQuestion(q: Question): Question {
  let promptKo = String(q.questionKorean || '').trim();
  let audioScript = q.audioScriptKorean ? String(q.audioScriptKorean).trim() : undefined;

  // Move inline "[음성: ...]" script out of visible prompt into audioScriptKorean
  const audioBracketMatch = promptKo.match(/\[음성:\s*([\s\S]+?)\]/);
  if (audioBracketMatch && audioBracketMatch[1]) {
    const extracted = stripSinglishAndGlosses(
      audioBracketMatch[1].replace(/\s*남\s*[：:]\s*/g, ' ').replace(/\s*여\s*[：:]\s*/g, ' ')
    );
    if (!audioScript) audioScript = extracted;
    promptKo = promptKo.replace(/\s*\[음성:[\s\S]+?\]\s*/g, '').trim();
  }

  promptKo = stripSinglishAndGlosses(promptKo);
  if (audioScript) {
    audioScript = stripSinglishAndGlosses(audioScript);
  } else if (q.type === 'listening') {
    // Fallback for legacy listening items with inline dialogue in prompt
    const lines = promptKo.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length > 1) {
      audioScript = lines.slice(1).join(' ');
      promptKo = lines[0];
    } else {
      audioScript = promptKo;
    }
  }

  const cleanedOptions = Array.isArray(q.options)
    ? q.options.map((opt) => ({
        ...opt,
        text: stripSinglishAndGlosses(opt.text || ''),
        audioScriptKorean: opt.audioScriptKorean
          ? stripSinglishAndGlosses(opt.audioScriptKorean)
          : undefined,
      }))
    : [];

  return {
    ...q,
    questionKorean: promptKo,
    audioScriptKorean: audioScript,
    options: cleanedOptions,
  };
}

export function sanitizeUbtExam(exam: UBTExam): UBTExam {
  if (!exam || exam.examMode === 'omr' || exam.category === 'OMR Paper') {
    return exam;
  }
  return {
    ...exam,
    sortOrder: exam.sortOrder ?? getUbtExamSortRank(exam),
    questions: Array.isArray(exam.questions) ? exam.questions.map(sanitizeUbtQuestion) : [],
  };
}
