// The site's Worker. Everything is served as static files from the repository (see wrangler.jsonc),
// except /api/* requests, which come here first.
import { handleCommission } from './commission.js';

const SHOP_URL = 'https://rogue-artisan-leathercraft.square.site/s/shop';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    // The Shop is the Square Online store. A temporary (302) forward, so it is easy to switch back later.
    if (pathname === '/shop' || pathname === '/shop.html' || pathname === '/shop/') {
      return Response.redirect(SHOP_URL, 302);
    }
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
