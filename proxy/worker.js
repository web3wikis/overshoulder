// Cloudflare Worker version of the proxy. Deploy with:
//   npx wrangler deploy proxy/worker.js --name overshoulder-proxy
//   npx wrangler secret put ANTHROPIC_API_KEY
// Then in the app: Settings > My own server > https://overshoulder-proxy.<you>.workers.dev
import { config, step, authorized, corsHeaders } from './core.js';

export default {
  async fetch(request, env) {
    const cfg = config(env);
    const cors = corsHeaders(cfg, request.headers.get('origin') || '');
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...cors } });
    const url = new URL(request.url);
    if (url.pathname !== '/api/step') return json(404, { error: 'Not found' });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json(405, { error: 'POST only' });
    if (!authorized(cfg, request.headers.get('authorization'))) return json(401, { error: 'Wrong or missing token' });
    try {
      return json(200, await step(cfg, await request.json()));
    } catch (e) {
      const status = e.status && e.status < 500 ? e.status : 502;
      return json(status, { error: status === 502 ? 'The AI request failed' : e.message });
    }
  },
};
