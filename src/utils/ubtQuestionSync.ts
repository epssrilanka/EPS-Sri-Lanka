import { Question, UBTExam } from '../types';
import { extractCleanMediaUrl, extractGoogleDriveFileId, formatGoogleDriveUrl } from './imageUtils';

export function normalizeMediaFingerprint(url?: string): string {
  const clean = extractCleanMediaUrl(url);
  if (!clean) return '';
  const driveId = extractGoogleDriveFileId(clean);
  if (driveId) return `gdrive:${driveId}`;
  return clean.toLowerCase();
}

export function buildQuestionBaseKey(
  q: Pick<Question, 'type' | 'questionKorean' | 'imageUrl' | 'options'>
): string {
  const normKorean = (q.questionKorean || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const normImg = normalizeMediaFingerprint(q.imageUrl);
  const normOpts = (Array.isArray(q.options) ? q.options : [])
    .map((o) => `${(o.text || '').trim().replace(/\s+/g, ' ').toLowerCase()}|${normalizeMediaFingerprint(o.imageUrl)}`)
    .join('||');
  return `${q.type || 'reading'}::${normKorean}::${normImg}::${normOpts}`;
}

export function buildQuestionContentFingerprint(
  q: Pick<Question, 'type' | 'questionKorean' | 'imageUrl' | 'options' | 'correctAnswer'>
): string {
  return `${buildQuestionBaseKey(q)}::ans=${Number(q.correctAnswer) || 1}`;
}

export function buildSyncedUbtQuestionId(examId: string, q: Question, idx: number): string {
  const rawId = String(q.id || '').trim();
  // Preserve original Question Bank IDs (e.g., q_1, q_pdf_1, ubtq_*) so bank questions map 1:1 without clones
  if (/^q_/i.test(rawId) || /^ubtq_/i.test(rawId)) {
    return rawId;
  }
  const safeExam = examId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeQ = (rawId || String(idx + 1)).replace(/[^a-zA-Z0-9_-]/g, '_');
  return `ubtq_${safeExam}_${safeQ}`;
}

function normalizeQuestionPhotoUrl(url?: string): string | undefined {
  const clean = extractCleanMediaUrl(url);
  if (!clean) return undefined;
  return formatGoogleDriveUrl(clean) || clean;
}

export function extractQuestionsFromUbtExams(exams: UBTExam[]): Question[] {
  const extracted: Question[] = [];

  for (const exam of exams) {
    if (!exam || exam.examMode === 'omr' || exam.category === 'OMR Paper') continue;
    if (!Array.isArray(exam.questions) || exam.questions.length === 0) continue;

    const examLabel = (exam.sinhalaTitle || exam.title || 'UBT Exam').trim();

    exam.questions.forEach((rawQ, idx) => {
      if (!rawQ) return;
      const hasPrompt = Boolean((rawQ.questionKorean || '').trim() || (rawQ.imageUrl || '').trim());
      const rawOptions = Array.isArray(rawQ.options) ? rawQ.options : [];
      if (!hasPrompt || rawOptions.length < 2) return;

      const normalizedOptions = rawOptions.map((opt, optIdx) => ({
        id: Number(opt.id) || optIdx + 1,
        text: (opt.text || '').trim(),
        imageUrl: normalizeQuestionPhotoUrl(opt.imageUrl),
      }));

      const correctAnswer =
        Number(rawQ.correctAnswer) >= 1 && Number(rawQ.correctAnswer) <= 4
          ? Number(rawQ.correctAnswer)
          : 1;

      const syncedId = buildSyncedUbtQuestionId(exam.id, rawQ, idx);

      extracted.push({
        id: syncedId,
        type: rawQ.type === 'listening' ? 'listening' : 'reading',
        chapter: Number(rawQ.chapter) > 0 ? Number(rawQ.chapter) : 1,
        questionKorean: (rawQ.questionKorean || '').trim(),
        questionSinhala: rawQ.questionSinhala?.trim() || undefined,
        audioUrl: extractCleanMediaUrl(rawQ.audioUrl) || undefined,
        imageUrl: normalizeQuestionPhotoUrl(rawQ.imageUrl),
        options: normalizedOptions,
        correctAnswer,
        explanationSinhala:
          cleanUbtPaperLabelFromExplanation(rawQ.explanationSinhala) ||
          `නිවැරදි පිළිතුර විකල්ප අංක ${correctAnswer} වේ.`,
        difficulty:
          rawQ.difficulty === 'easy' || rawQ.difficulty === 'hard' ? rawQ.difficulty : 'medium',
        sourceExamId: exam.id,
        sourceExamTitle: examLabel,
      });
    });
  }

  return extracted;
}

export function cleanUbtPaperLabelFromExplanation(text?: string): string {
  const trimmed = (text || '').trim();
  if (!trimmed) return '';
  return trimmed.replace(/^.*?\(UBT විභාගය\)\s*[—-]\s*/u, '').trim();
}

function hashSeedString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hashToUnitFloat(input: string): number {
  return (hashSeedString(input) % 100000) / 100000;
}

function getPaperBucketKey(q: Question): string {
  if (q.sourceExamId) return q.sourceExamId;
  if (q.id && q.id.startsWith('ubtq_')) {
    const parts = q.id.split('_');
    if (parts.length >= 3) {
      return `${parts[0]}_${parts[1]}`;
    }
  }
  return '__bank__';
}

/**
 * Mixes questions across different papers and sections so questions never appear
 * sequentially in original paper order; each paper's questions are randomized and
 * evenly interspersed from start to finish.
 */
export function mixQuestionsAcrossPapers(items: Question[], seed = 1): Question[] {
  if (!Array.isArray(items) || items.length <= 1) return items || [];

  const buckets = new Map<string, Question[]>();
  for (const item of items) {
    const bucketKey = getPaperBucketKey(item);
    const list = buckets.get(bucketKey);
    if (list) {
      list.push(item);
    } else {
      buckets.set(bucketKey, [item]);
    }
  }

  const orderedBucketKeys = Array.from(buckets.keys()).sort(
    (a, b) => hashSeedString(`${seed}:bucket:${a}`) - hashSeedString(`${seed}:bucket:${b}`)
  );

  const weighted: Array<{ item: Question; score: number }> = [];

  for (const key of orderedBucketKeys) {
    const group = buckets.get(key) || [];
    const shuffledGroup = [...group].sort(
      (a, b) => hashSeedString(`${seed}:item:${a.id}`) - hashSeedString(`${seed}:item:${b.id}`)
    );

    const groupSize = shuffledGroup.length;
    shuffledGroup.forEach((item, idx) => {
      const jitter = hashToUnitFloat(`${seed}:spread:${key}:${item.id}:${idx}`);
      const spreadScore = (idx + 0.1 + jitter * 0.8) / groupSize;
      weighted.push({ item, score: spreadScore });
    });
  }

  weighted.sort((a, b) => a.score - b.score);
  return weighted.map((entry) => entry.item);
}

const DIFFICULTY_RANK: Record<string, number> = {
  easy: 0,
  medium: 1,
  hard: 2,
};

function getCurriculumNumericOrder(id: string): number {
  const m = id.match(/^q_pdf_(\d+)$/);
  if (m && m[1]) return Number(m[1]);
  return 999999;
}

function isUbtSyncedQuestion(q: Question): boolean {
  return Boolean(q.sourceExamId) || (typeof q.id === 'string' && q.id.startsWith('ubtq_'));
}

/**
 * Orders questions sequentially from basic Korean learning stages (Stage 1 vowels)
 * up through Stage 17 (complex grammar, numbers, and EPS-TOPIK rules), followed by
 * other bank questions and cross-paper mixed UBT questions.
 */
export function sortQuestionsByStageProgress(items: Question[]): Question[] {
  if (!Array.isArray(items) || items.length <= 1) return items || [];

  const pdfItems: Question[] = [];
  const otherBankItems: Question[] = [];
  const ubtItems: Question[] = [];

  for (const item of items) {
    if (typeof item.id === 'string' && item.id.startsWith('q_pdf_')) {
      pdfItems.push(item);
    } else if (isUbtSyncedQuestion(item)) {
      ubtItems.push(item);
    } else {
      otherBankItems.push(item);
    }
  }

  pdfItems.sort((a, b) => {
    const chA = Number(a.chapter) || 999;
    const chB = Number(b.chapter) || 999;
    if (chA !== chB) return chA - chB;

    const pdfOrdA = getCurriculumNumericOrder(a.id);
    const pdfOrdB = getCurriculumNumericOrder(b.id);
    if (pdfOrdA !== pdfOrdB) return pdfOrdA - pdfOrdB;

    return a.id.localeCompare(b.id);
  });

  otherBankItems.sort((a, b) => {
    const chA = Number(a.chapter) || 999;
    const chB = Number(b.chapter) || 999;
    if (chA !== chB) return chA - chB;

    const diffA = DIFFICULTY_RANK[a.difficulty] ?? 1;
    const diffB = DIFFICULTY_RANK[b.difficulty] ?? 1;
    if (diffA !== diffB) return diffA - diffB;

    return a.id.localeCompare(b.id);
  });

  const mixedUbt = mixQuestionsAcrossPapers(ubtItems, 42);
  return [...pdfItems, ...otherBankItems, ...mixedUbt];
}

export interface MergeCurriculumResult {
  merged: Question[];
  addedOrUpdated: Question[];
  changed: boolean;
}

/**
 * Ensures structured curriculum questions (e.g. q_pdf_*) are seamlessly merged and kept
 * up-to-date in the Question Bank for both new and existing localStorage/Supabase sessions.
 */
export function mergeCurriculumQuestionsIntoBank(
  bankQuestions: Question[],
  curriculumQuestions: Question[],
  dismissedKeys?: Set<string>
): MergeCurriculumResult {
  const result = bankQuestions.map((q) => ({
    ...q,
    options: Array.isArray(q.options) ? q.options.map((o) => ({ ...o })) : [],
  }));
  const idxById = new Map<string, number>();
  result.forEach((q, idx) => idxById.set(q.id, idx));

  const addedOrUpdated: Question[] = [];
  let changed = false;

  for (const curQ of curriculumQuestions) {
    if (!curQ?.id) continue;
    if (dismissedKeys && dismissedKeys.has(curQ.id)) continue;

    const existingIdx = idxById.get(curQ.id);
    if (existingIdx !== undefined) {
      const existing = result[existingIdx];
      const differs =
        existing.type !== curQ.type ||
        existing.chapter !== curQ.chapter ||
        existing.questionKorean !== curQ.questionKorean ||
        (existing.questionSinhala || '') !== (curQ.questionSinhala || '') ||
        (existing.imageUrl || '') !== (curQ.imageUrl || '') ||
        existing.correctAnswer !== curQ.correctAnswer ||
        (existing.explanationSinhala || '') !== (curQ.explanationSinhala || '') ||
        existing.difficulty !== curQ.difficulty ||
        !areOptionsEqual(existing.options, curQ.options);

      if (differs) {
        result[existingIdx] = {
          ...curQ,
          options: curQ.options.map((o) => ({ ...o })),
        };
        addedOrUpdated.push(result[existingIdx]);
        changed = true;
      }
    } else {
      const copy: Question = {
        ...curQ,
        options: curQ.options.map((o) => ({ ...o })),
      };
      result.push(copy);
      idxById.set(copy.id, result.length - 1);
      addedOrUpdated.push(copy);
      changed = true;
    }
  }

  return {
    merged: changed ? sortQuestionsByStageProgress(result) : result,
    addedOrUpdated,
    changed,
  };
}

function areOptionsEqual(a: Question['options'], b: Question['options']): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      Number(a[i].id) !== Number(b[i].id) ||
      (a[i].text || '') !== (b[i].text || '') ||
      (a[i].imageUrl || '') !== (b[i].imageUrl || '')
    ) {
      return false;
    }
  }
  return true;
}

export interface MergeUbtQuestionsResult {
  merged: Question[];
  newlyAdded: Question[];
  updatedFromExam: Question[];
  changed: boolean;
}

/**
 * Automatically merges all UBT exam questions (with their correct answers, audio, question photos,
 * and option photos) into the Question Bank without creating duplicates.
 */
export function mergeUbtQuestionsIntoBank(
  bankQuestions: Question[],
  exams: UBTExam[],
  dismissedKeys?: Set<string>
): MergeUbtQuestionsResult {
  const result: Question[] = bankQuestions.map((q) => ({
    ...q,
    options: Array.isArray(q.options) ? q.options.map((o) => ({ ...o })) : [],
  }));

  const byId = new Map<string, number>();
  const byFullSig = new Map<string, number>();
  const byTextWithoutPhoto = new Map<string, number>();

  const indexQuestion = (q: Question, idx: number) => {
    byId.set(q.id, idx);
    byFullSig.set(buildQuestionContentFingerprint(q), idx);
    const normK = (q.questionKorean || '').trim().replace(/\s+/g, ' ').toLowerCase();
    const optTexts = (Array.isArray(q.options) ? q.options : [])
      .map((o) => (o.text || '').trim().replace(/\s+/g, ' ').toLowerCase())
      .join('||');
    if (normK) {
      byTextWithoutPhoto.set(`${q.type}::${normK}::${optTexts}`, idx);
    }
  };

  result.forEach(indexQuestion);

  const ubtQuestions = extractQuestionsFromUbtExams(exams);
  const newlyAdded: Question[] = [];
  const updatedFromExam: Question[] = [];
  const seenUbtSigs = new Set<string>();
  let changed = false;

  for (const ubtQ of ubtQuestions) {
    const fullSig = buildQuestionContentFingerprint(ubtQ);
    if (seenUbtSigs.has(fullSig)) continue;
    seenUbtSigs.add(fullSig);

    if (dismissedKeys && (dismissedKeys.has(ubtQ.id) || dismissedKeys.has(fullSig))) {
      continue;
    }

    // 1) Check exact ID match
    let targetIdx = byId.get(ubtQ.id);

    // 2) If ID differs, check exact content + photo + answer match
    if (targetIdx === undefined) {
      targetIdx = byFullSig.get(fullSig);
    }

    // 3) Check matching UBT question whose photo/answer was updated while keeping same prompt/options
    if (targetIdx === undefined && !ubtQ.id.startsWith('q_')) {
      const normK = (ubtQ.questionKorean || '').trim().replace(/\s+/g, ' ').toLowerCase();
      const optTexts = ubtQ.options
        .map((o) => (o.text || '').trim().replace(/\s+/g, ' ').toLowerCase())
        .join('||');
      if (normK && optTexts.replace(/\|/g, '').length > 0) {
        const candidateIdx = byTextWithoutPhoto.get(`${ubtQ.type}::${normK}::${optTexts}`);
        if (candidateIdx !== undefined && result[candidateIdx].id.startsWith('ubtq_')) {
          targetIdx = candidateIdx;
        }
      }
    }

    if (targetIdx !== undefined) {
      const existing = result[targetIdx];
      // Check if UBT exam added/updated photos, correct answer, audio, or source metadata
      const needsDbUpdate =
        existing.id.startsWith('ubtq_') &&
        (existing.correctAnswer !== ubtQ.correctAnswer ||
          (existing.imageUrl || '') !== (ubtQ.imageUrl || '') ||
          (existing.audioUrl || '') !== (ubtQ.audioUrl || '') ||
          (existing.questionKorean || '') !== (ubtQ.questionKorean || '') ||
          (existing.questionSinhala || '') !== (ubtQ.questionSinhala || '') ||
          !areOptionsEqual(existing.options, ubtQ.options));

      const needsPhotoEnrichment =
        !existing.imageUrl && Boolean(ubtQ.imageUrl)
          ? true
          : existing.options.some((o, idx) => !o.imageUrl && Boolean(ubtQ.options[idx]?.imageUrl));

      const needsMetaEnrich =
        (!existing.sourceExamId && Boolean(ubtQ.sourceExamId)) ||
        existing.sourceExamTitle !== ubtQ.sourceExamTitle;

      if (needsDbUpdate || needsPhotoEnrichment || needsMetaEnrich) {
        const mergedOptions = existing.options.map((opt, idx) => ({
          ...opt,
          imageUrl: needsDbUpdate
            ? ubtQ.options[idx]?.imageUrl
            : opt.imageUrl || ubtQ.options[idx]?.imageUrl,
          text: needsDbUpdate ? ubtQ.options[idx]?.text || opt.text : opt.text,
        }));

        const updatedItem: Question = needsDbUpdate
          ? {
              ...existing,
              type: ubtQ.type,
              questionKorean: ubtQ.questionKorean,
              questionSinhala: ubtQ.questionSinhala,
              audioUrl: ubtQ.audioUrl,
              imageUrl: ubtQ.imageUrl,
              options: ubtQ.options,
              correctAnswer: ubtQ.correctAnswer,
              explanationSinhala: existing.explanationSinhala || ubtQ.explanationSinhala,
              sourceExamId: ubtQ.sourceExamId,
              sourceExamTitle: ubtQ.sourceExamTitle,
            }
          : {
              ...existing,
              imageUrl: existing.imageUrl || ubtQ.imageUrl,
              audioUrl: existing.audioUrl || ubtQ.audioUrl,
              options: mergedOptions,
              sourceExamId: existing.sourceExamId || ubtQ.sourceExamId,
              sourceExamTitle: ubtQ.sourceExamTitle || existing.sourceExamTitle,
            };

        result[targetIdx] = updatedItem;
        indexQuestion(updatedItem, targetIdx);
        changed = true;
        if (needsDbUpdate || needsPhotoEnrichment) {
          updatedFromExam.push(updatedItem);
        }
      }
      continue;
    }

    // New unique UBT exam question -> add to Question Bank
    newlyAdded.push(ubtQ);
    changed = true;
  }

  if (newlyAdded.length === 0) {
    return {
      merged: result,
      newlyAdded: [],
      updatedFromExam,
      changed,
    };
  }

  // Mix newly synced UBT questions across papers rather than keeping sequential exam order
  const mixedNewlyAdded = mixQuestionsAcrossPapers(newlyAdded, 42);
  const finalMerged = [...mixedNewlyAdded, ...result];
  return {
    merged: finalMerged,
    newlyAdded: mixedNewlyAdded,
    updatedFromExam,
    changed: true,
  };
}
