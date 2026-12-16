import { getSlbfeLatestNews, getSlbfeNewsArticle } from '../_shared/slbfeNews';

interface CfContext {
  request: Request;
}

export const onRequest = async (context: CfContext): Promise<Response> => {
  const { request } = context;
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const reqUrl = new URL(request.url);
  const articleParam = (reqUrl.searchParams.get('article') || '').trim();
  if (articleParam) {
    const result = await getSlbfeNewsArticle(articleParam);
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  const refresh = reqUrl.searchParams.get('refresh') === '1';
  const feed = await getSlbfeLatestNews(refresh);
  return new Response(JSON.stringify(feed), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': refresh ? 'no-store' : 'public, max-age=180',
    },
  });
};
