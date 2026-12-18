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
  const rawQuery = (url.searchParams.get('q') || '').trim().normalize('NFC').slice(0, 120);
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

  const hasHangul = (s: string) => /[\uAC00-\uD7A3]/.test(s.normalize('NFC'));
  const hasSinhala = (s: string) => /[\u0D80-\u0DFF]/.test(s.normalize('NFC'));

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
    sinhala = siRes.primary.normalize('NFC');
    english = sanitizeOptionalEnglish(enRes.primary) || '';
    if ((!sinhala || !hasSinhala(sinhala)) && english) {
      const pivotSi = await translatePairEdge(english, 'en', 'si');
      if (hasSinhala(pivotSi.primary)) {
        sinhala = pivotSi.primary.normalize('NFC');
      }
    }
    alternateMeanings = siRes.alternates;
  } else if (sourceLang === 'si') {
    sinhala = rawQuery;
    const [koRes, enRes] = await Promise.all([
      translatePairEdge(rawQuery, 'si', 'ko'),
      translatePairEdge(rawQuery, 'si', 'en'),
    ]);
    const directKo = koRes.primary.normalize('NFC');
    korean = hasHangul(directKo) ? directKo : '';
    english = sanitizeOptionalEnglish(enRes.primary) || '';
    if (!korean && english) {
      const pivotKo = await translatePairEdge(english, 'en', 'ko');
      const pivotKoNorm = pivotKo.primary.normalize('NFC');
      if (hasHangul(pivotKoNorm)) {
        korean = pivotKoNorm;
      }
      alternateMeanings = pivotKo.alternates;
    } else {
      alternateMeanings = koRes.alternates;
    }
  } else {
    english = rawQuery;
    const [koRes, siRes] = await Promise.all([
      translatePairEdge(rawQuery, 'en', 'ko'),
      translatePairEdge(rawQuery, 'en', 'si'),
    ]);
    const directKo = koRes.primary.normalize('NFC');
    korean = hasHangul(directKo) ? directKo : '';
    sinhala = siRes.primary.normalize('NFC');
    if (!korean && rawQuery !== rawQuery.toLowerCase()) {
      const lowerKo = await translatePairEdge(rawQuery.toLowerCase(), 'en', 'ko');
      const lowerKoNorm = lowerKo.primary.normalize('NFC');
      if (hasHangul(lowerKoNorm)) korean = lowerKoNorm;
    }
    alternateMeanings = siRes.alternates;
  }

  if (sourceLang === 'ko' && !sinhala) {
    return jsonResponse({ ok: false, error: 'No dictionary match found' }, 404);
  }
  if (sourceLang !== 'ko' && !korean) {
    return jsonResponse({ ok: false, error: 'No Korean dictionary match found' }, 404);
  }

  const finalKorean = (korean || rawQuery).normalize('NFC');
  const finalSinhala = (sinhala || rawQuery).normalize('NFC');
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
