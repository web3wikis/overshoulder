#!/usr/bin/env node
// Zero-dependency server: hosts the app and a /api/step endpoint that holds
// the API key, so nobody has to paste a key into their phone.
//
//   ANTHROPIC_API_KEY=... node proxy/server.mjs
//   open http://localhost:8787  (phones need HTTPS for the camera: see README)
//
// Env: OVERSHOULDER_PROVIDER (anthropic|openai|gemini|openrouter|custom),
//      OVERSHOULDER_MODEL, OVERSHOULDER_TOKEN (shared secret), PORT,
//      OVERSHOULDER_ORIGINS (comma list for CORS), CUSTOM_BASE_URL.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, step, authorized, corsHeaders } from './core.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = config(process.env);
const PORT = Number(process.env.PORT || 8787);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
const STATIC = /^\/(index\.html|app\.css|icon\.svg|manifest\.webmanifest|sw\.js|src\/[\w-]+\.js|demo\/[\w-]+\.(jpg|js)|docs\/img\/[\w-]+\.png)?$/;

// A small per-IP limit so a shared server is not drained by one person.
const hits = new Map();
function limited(ip) {
  const now = Date.now(), win = 60_000, max = Number(process.env.OVERSHOULDER_RPM || 20);
  const list = (hits.get(ip) || []).filter((t) => now - t < win);
  list.push(now); hits.set(ip, list);
  return list.length > max;
}

async function readBody(req, limit = 8 * 1024 * 1024) {
  let size = 0; const chunks = [];
  for await (const c of req) { size += c.length; if (size > limit) throw Object.assign(new Error('too large'), { status: 413 }); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const cors = corsHeaders(cfg, req.headers.origin);
  if (url.pathname === '/api/step') {
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
    if (req.method !== 'POST') return send(res, 405, { error: 'POST only' }, cors);
    if (!authorized(cfg, req.headers.authorization)) return send(res, 401, { error: 'Wrong or missing token' }, cors);
    if (limited(req.socket.remoteAddress)) return send(res, 429, { error: 'Too many requests, slow down' }, cors);
    try {
      const out = await step(cfg, await readBody(req));
      return send(res, 200, out, cors);
    } catch (e) {
      const status = e.status && e.status < 500 ? e.status : 502;
      console.error('[step]', e.message);
      return send(res, status, { error: status === 502 ? 'The AI request failed' : e.message }, cors);
    }
  }
  if (req.method !== 'GET' || !STATIC.test(url.pathname)) { res.writeHead(404); return res.end('Not found'); }
  const rel = url.pathname === '/' ? 'index.html' : normalize(url.pathname.slice(1));
  try {
    const data = await readFile(join(ROOT, rel));
    res.writeHead(200, { 'content-type': TYPES[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(PORT, () => {
  console.log(`Overshoulder on http://localhost:${PORT}  (AI: ${cfg.providerId} / ${cfg.model}${cfg.key ? '' : ', NO KEY SET'})`);
});
