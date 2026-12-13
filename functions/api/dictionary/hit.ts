import {
  classifyDictionaryCategory,
  ensureWordSavedInSupabase,
  getKoreanPronunciation,
  isCompleteWordEntry,
  jsonResponse,
  readPopularWords,
  sanitizeOptionalEnglish,
  type DictionaryEdgeEnv,
} from '../../_shared/dictionaryEdge';

interface CfContext {
  request: Request;
  env?: DictionaryEdgeEnv;
}

export async function onRequest(context: CfContext): Promise<Response> {
  const { request, env = {} } = context;
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false }, 405);
  }
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const korean = String(body.korean || '').trim().slice(0, 120);
    const sinhala = String(body.sinhala || '').trim().slice(0, 160);
    const query = body.query ? String(body.query).trim() : undefined;
    const english = sanitizeOptionalEnglish(body.english ? String(body.english) : undefined);

    if (!korean || !sinhala) {
      return jsonResponse({ ok: false }, 400);
    }

    const popularWords = await readPopularWords(env);
    if (!isCompleteWordEntry(korean, sinhala, english, query)) {
      return jsonResponse({ ok: true, savedWord: null, popularWords });
    }

    const pron = getKoreanPronunciation(korean);
    const pronunciation = String(body.pronunciation || pron.romanized);
    const category = String(body.category || classifyDictionaryCategory(korean, sinhala, english));

    const savedWord = await ensureWordSavedInSupabase(env, {
      korean,
      sinhala,
      pronunciation,
      english,
      category,
      query,
    });

    return jsonResponse({ ok: true, savedWord, popularWords });
  } catch {
    return jsonResponse({ ok: false }, 400);
  }
}
