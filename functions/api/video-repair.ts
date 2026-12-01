export async function onRequestGet(): Promise<Response> {
  return new Response('Deep repair transcoding requires Node runtime; falling back to Cloud Player.', {
    status: 501,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequestHead(): Promise<Response> {
  return new Response(null, {
    status: 501,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
