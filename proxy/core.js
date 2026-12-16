// Shared by the Node server and the Cloudflare Worker. The server builds the
// prompt itself and only ever asks "what is the next step on this screen", so
// a public proxy cannot be used as a free general-purpose AI relay.
import { PROVIDERS } from '../src/providers.js';
import { SYSTEM_PROMPT, buildUserText } from '../src/prompt.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const KEY_ENV = { anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY', openrouter: 'OPENROUTER_API_KEY', custom: 'CUSTOM_API_KEY' };

export function config(env) {
  const providerId = env.OVERSHOULDER_PROVIDER || 'anthropic';
  const provider = PROVIDERS[providerId];
  if (!provider || providerId === 'proxy') throw new Error(`Unknown OVERSHOULDER_PROVIDER: ${providerId}`);
  return {
    providerId,
    provider,
    model: env.OVERSHOULDER_MODEL || provider.defaultModel,
    key: env[KEY_ENV[providerId]] || '',
    baseUrl: env.CUSTOM_BASE_URL || '',
    token: env.OVERSHOULDER_TOKEN || '',
    origins: (env.OVERSHOULDER_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  };
}

/** Validate a request body; returns a clean copy or throws with .status 400. */
export function validate(body) {
  const bad = (m) => Object.assign(new Error(m), { status: 400 });
  if (!body || typeof body !== 'object') throw bad('Expected JSON');
  const { goal, history = [], note = '', image, mediaType = 'image/jpeg', width, height } = body;
  if (typeof goal !== 'string' || !goal.trim()) throw bad('goal is required');
  if (typeof image !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200))) throw bad('image must be base64');
  if (image.length * 0.75 > MAX_IMAGE_BYTES) throw bad('image too large');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mediaType)) throw bad('unsupported image type');
  const w = Number(width), h = Number(height);
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 16 || h < 16 || w > 4096 || h > 4096) throw bad('bad width/height');
  if (!Array.isArray(history) || history.length > 40) throw bad('bad history');
  const hist = history.map((s) => ({ instruction: String(s?.instruction ?? '').slice(0, 300), result: String(s?.result ?? '').slice(0, 40) }));
  return { goal: goal.slice(0, 300), history: hist, note: String(note).slice(0, 200), image, mediaType, width: w, height: h };
}

export async function step(cfg, body, signal) {
  const b = validate(body);
  const coordMode = cfg.provider.coordMode;
  const userText = buildUserText({ ...b, coordMode });
  const text = await cfg.provider.ask({
    system: SYSTEM_PROMPT, userText,
    image: { base64: b.image, mediaType: b.mediaType, dataUrl: `data:${b.mediaType};base64,${b.image}` },
    width: b.width, height: b.height, model: cfg.model, key: cfg.key, baseUrl: cfg.baseUrl, signal,
  });
  // The app parses with the coordinate mode it expects, so tell it which one we used.
  return { text, coordMode };
}

export function authorized(cfg, header) {
  if (!cfg.token) return true;
  return header === `Bearer ${cfg.token}`;
}

export function corsHeaders(cfg, origin) {
  const allow = !cfg.origins.length ? '*' : cfg.origins.includes(origin) ? origin : cfg.origins[0];
  return {
    'access-control-allow-origin': allow,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '86400',
    vary: 'origin',
  };
}
