interface MiddlewareContext {
  request: Request;
  env?: {
    PAYHERE_REGISTERED_DOMAIN?: string;
    PAYHERE_WWW_MERCHANT_SECRET?: string;
  };
  next: () => Promise<Response>;
}

function normalizeHost(raw: string | undefined): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

export async function onRequest(context: MiddlewareContext): Promise<Response> {
  const { request, env, next } = context;

  // Never redirect webhooks, API calls, or non-GET/HEAD requests
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return next();
  }

  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return next();
  }

  if (url.pathname.startsWith('/api/') || url.pathname === '/notify') {
    return next();
  }

  const primaryHost = normalizeHost(env?.PAYHERE_REGISTERED_DOMAIN) || 'epssrilanka.lk';
  const hasSeparateWwwSecret = Boolean((env?.PAYHERE_WWW_MERCHANT_SECRET || '').trim());

  // Redirect www.epssrilanka.lk -> https://epssrilanka.lk so browser Referer & Origin
  // always match the single approved PayHere Domain Integration (prevents PH-0013).
  if (!hasSeparateWwwSecret && url.hostname.toLowerCase() === `www.${primaryHost}`) {
    const target = new URL(url.toString());
    target.protocol = 'https:';
    target.hostname = primaryHost;
    target.port = '';
    return Response.redirect(target.toString(), 301);
  }

  return next();
}
