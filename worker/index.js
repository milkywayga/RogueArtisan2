// The site's Worker. Everything is served as static files from the repository (see wrangler.jsonc),
// except /api/* requests, which come here first.
import { handleCommission } from './commission.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/commission') {
      if (request.method !== 'POST') {
        return new Response(JSON.stringify({ ok: false, error: 'Use POST' }), {
          status: 405, headers: { 'Content-Type': 'application/json', Allow: 'POST' },
        });
      }
      return handleCommission(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
