/**
 * Passerelle Cloudflare Worker optionnelle pour servir Himara Boutique & Himara Render
 * derrière un domaine Cloudflare personnalisé (SSL Edge, WAF, mise en cache sélective)
 * tout en relayant fidèlement /api/* vers le serveur Node/PostgreSQL Render ou VPS.
 */
interface Env {
  UPSTREAM_ORIGIN: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const incomingUrl = new URL(request.url);
    const upstreamBase = (env.UPSTREAM_ORIGIN || '').trim().replace(/\/$/, '');
    if (!upstreamBase || !/^https:\/\//i.test(upstreamBase)) {
      return new Response(
        JSON.stringify({
          error: 'UPSTREAM_ORIGIN HTTPS non configuré dans Cloudflare Worker.',
        }),
        { status: 503, headers: { 'content-type': 'application/json' } }
      );
    }

    const targetUrl = `${upstreamBase}${incomingUrl.pathname}${incomingUrl.search}`;
    const forwardedHeaders = new Headers(request.headers);
    forwardedHeaders.set('x-forwarded-host', incomingUrl.host);
    forwardedHeaders.set('x-forwarded-proto', 'https');

    const upstreamRequest = new Request(targetUrl, {
      method: request.method,
      headers: forwardedHeaders,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
      redirect: 'manual',
    });

    const resp = await fetch(upstreamRequest);
    const nextHeaders = new Headers(resp.headers);
    nextHeaders.set('x-himara-edge', 'cloudflare-worker');
    return new Response(resp.body, {
      status: resp.status,
      statusText: resp.statusText,
      headers: nextHeaders,
    });
  },
};
