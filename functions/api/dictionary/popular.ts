import {
  jsonResponse,
  readPopularWords,
  type DictionaryEdgeEnv,
} from '../../_shared/dictionaryEdge';

interface CfContext {
  env?: DictionaryEdgeEnv;
}

export async function onRequest(context: CfContext): Promise<Response> {
  const popularWords = await readPopularWords(context.env || {});
  return jsonResponse({
    ok: true,
    popularWords,
    totalSavedWords: Math.max(250, popularWords.length),
  });
}
