import {
  classifyDictionaryCategory,
  detectQueryLanguage,
  ensureWordSavedInSupabase,
  getKoreanPronunciation,
  isCompleteWordEntry,
  jsonResponse,
  readDeviceQuotaWords,
  readPopularWords,
  sanitizeOptionalEnglish,
  translatePairEdge,
  type DictionaryEdgeEnv,
} from '../../_shared/dictionaryEdge';

interface CfContext {
  request: Request;
  env?: DictionaryEdgeEnv;
}

export async function onRequest(context: CfContext): Promise<Response> {
  const { request, env = {} } = context;
  const url = new URL(request.url);
  const rawQuery = (url.searchParams.get('q') || '').trim().slice(0, 120);
  const isPreview = url.searchParams.get('preview') === '1';
  const deviceId = (url.searchParams.get('deviceId') || '').trim().slice(0, 120);
  const rawLimit = Number(url.searchParams.get('limit') || 0);

  if (!rawQuery) {
    return jsonResponse({ ok: false, error: 'Missing query parameter' }, 400);
  }

  const normalized = rawQuery.toLowerCase();
  if (!isPreview && deviceId && Number.isFinite(rawLimit) && rawLimit > 0 && rawLimit < 9999) {
    const quota = await readDeviceQuotaWords(env, deviceId);
    if (!quota.words.includes(normalized) && quota.words.length >= rawLimit) {
      return jsonResponse(
        { ok: false, limitReached: true, used: quota.words.length, limit: rawLimit },
        429
      );
    }
  }

  const sourceLang = detectQueryLanguage(rawQuery);
  let korean = '';
  let sinhala = '';
  let english = '';
  let alternateMeanings: string[] = [];

  if (sourceLang === 'ko') {
    korean = rawQuery;
    const [siRes, enRes] = await Promise.all([
      translatePairEdge(rawQuery, 'ko', 'si'),
      translatePairEdge(rawQuery, 'ko', 'en'),
    ]);
    sinhala = siRes.primary;
    english = sanitizeOptionalEnglish(enRes.primary) || '';
    alternateMeanings = siRes.alternates;
  } else if (sourceLang === 'si') {
    sinhala = rawQuery;
    const [koRes, enRes] = await Promise.all([
      translatePairEdge(rawQuery, 'si', 'ko'),
      translatePairEdge(rawQuery, 'si', 'en'),
    ]);
    korean = koRes.primary;
    english = sanitizeOptionalEnglish(enRes.primary) || '';
    alternateMeanings = koRes.alternates;
  } else {
    english = rawQuery;
    const [koRes, siRes] = await Promise.all([
      translatePairEdge(rawQuery, 'en', 'ko'),
      translatePairEdge(rawQuery, 'en', 'si'),
    ]);
    korean = koRes.primary;
    sinhala = siRes.primary;
    alternateMeanings = siRes.alternates;
  }

  if (!korean && !sinhala) {
    return jsonResponse({ ok: false, error: 'No dictionary match found' }, 404);
  }

  const finalKorean = korean || rawQuery;
  const finalSinhala = sinhala || rawQuery;
  const cleanEnglish = sanitizeOptionalEnglish(english);
  const pron = getKoreanPronunciation(finalKorean);
  const category = classifyDictionaryCategory(finalKorean, finalSinhala, cleanEnglish);

  const canSave = !isPreview && isCompleteWordEntry(finalKorean, finalSinhala, cleanEnglish, rawQuery);
  const [savedWord, popularWords] = await Promise.all([
    canSave
      ? ensureWordSavedInSupabase(env, {
          korean: finalKorean,
          sinhala: finalSinhala,
          pronunciation: pron.romanized,
          english: cleanEnglish,
          category,
          query: rawQuery,
        })
      : Promise.resolve(null),
    readPopularWords(env),
  ]);

  return jsonResponse({
    ok: true,
    entry: {
      query: rawQuery,
      sourceLang,
      korean: finalKorean,
      sinhala: finalSinhala,
      english: cleanEnglish,
      pronunciation: pron.romanized,
      sinhalaPronunciation: pron.sinhala,
      category,
      alternateMeanings: alternateMeanings.length > 0 ? alternateMeanings : undefined,
      searchCount: canSave ? 1 : 0,
    },
    savedWord,
    popularWords,
  });
}
