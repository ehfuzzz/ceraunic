// The public face of the Ceraunic testnet: testnet.ceraunic.com. It forwards every request to the venue
// server on the box through a Cloudflare tunnel (a Workers VPC service), so the box opens no inbound port.
// The VPC service fixes the destination host and port; the URL below only fills the Host header.
const ORIGIN = 'http://127.0.0.1:8796';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = new Headers(request.headers);
    // The server sees the tunnel as its peer, so the visitor's address travels in a header only this
    // Worker can set (anything a visitor sent under these names is dropped first).
    headers.delete('X-Forwarded-For');
    headers.set('X-Ceraunic-Visitor', request.headers.get('CF-Connecting-IP') ?? '');
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    try {
      const res = await env.TESTNET.fetch(new Request(ORIGIN + url.pathname + url.search, {
        method: request.method,
        headers,
        body: hasBody ? request.body : undefined,
        redirect: 'manual',
      }));
      // Pages go out exactly as the server wrote them: `no-transform` stops Cloudflare adding its analytics
      // script to the HTML (the page's content policy refuses outside scripts, so it only made a console error).
      if (!(res.headers.get('Content-Type') ?? '').includes('text/html')) return res;
      const out = new Response(res.body, res);
      const cc = res.headers.get('Cache-Control');
      out.headers.set('Cache-Control', cc ? `${cc}, no-transform` : 'no-cache, no-transform');
      return out;
    } catch {
      return new Response('The testnet is restarting. Try again in a minute.', {
        status: 503,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Retry-After': '30',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      });
    }
  },
};
