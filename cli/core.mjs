// The Node side of Overshoulder: one function, locate(), that any agent,
// script or terminal can call. Give it a photo of a screen and a goal; get
// back the next action and the box to press, in pixels of your photo.
// No dependencies: Node 20+ and the same prompt, providers and arrow as the app.
import { readFile } from 'node:fs/promises';
import { PROVIDERS } from '../src/providers.js';
import { SYSTEM_PROMPT, buildUserText, parseAnswer } from '../src/prompt.js';
import { fitSize } from '../src/image.js';
import { overlaySVG } from '../src/overlay.js';

export const KEY_ENV = {
  gemini: 'GEMINI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  groq: 'GROQ_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  orfree: 'OPENROUTER_API_KEY',
  custom: 'CUSTOM_API_KEY',
};

/** Pick a provider from the environment: the one asked for, else the first with a key. */
export function pickProvider(env = process.env, wanted = env.OVERSHOULDER_PROVIDER) {
  if (wanted) {
    if (!PROVIDERS[wanted] || wanted === 'proxy') throw new Error(`Unknown provider "${wanted}". Use one of: ${Object.keys(KEY_ENV).join(', ')}`);
    return wanted;
  }
  if (env.CUSTOM_BASE_URL) return 'custom';
  for (const id of ['gemini', 'anthropic', 'openai', 'groq', 'openrouter']) if (env[KEY_ENV[id]]) return id;
  throw new Error('No AI key found. Set GEMINI_API_KEY (free at aistudio.google.com/apikey), or ANTHROPIC_API_KEY, OPENAI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, or CUSTOM_BASE_URL for Ollama / LM Studio.');
}

/** Width and height from a PNG, JPEG or WebP header, without decoding the image. */
export function imageSize(buf) {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), mediaType: 'image/png' };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0xff) { i += marker === 0xff ? 1 : 2; continue; }
      const len = buf.readUInt16BE(i + 2);
      // Start of frame markers carry the size (not DHT c4, JPG c8, DAC cc).
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7), mediaType: 'image/jpeg' };
      }
      i += 2 + len;
    }
  }
  if (buf.length > 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3), mediaType: 'image/webp' };
    if (kind === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff), mediaType: 'image/webp' };
    }
    if (kind === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff, mediaType: 'image/webp' };
  }
  throw new Error('Unsupported image. Use a JPEG, PNG or WebP photo.');
}

/** Read a photo from a path, an http(s) URL or a data: URL. */
export async function loadImage(src) {
  let buf;
  if (/^data:/.test(src)) buf = Buffer.from(src.split(',')[1] || '', 'base64');
  else if (/^https?:\/\//.test(src)) {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`Could not download the image: ${res.status}`);
    buf = Buffer.from(await res.arrayBuffer());
  } else buf = await readFile(src);
  const size = imageSize(buf);
  if (buf.length > 5 * 1024 * 1024) throw new Error('The photo is over 5 MB. Send a smaller one (a phone screenshot or a resized photo is plenty).');
  const base64 = buf.toString('base64');
  return { ...size, base64, dataUrl: `data:${size.mediaType};base64,${base64}` };
}

/**
 * The next action on a screen.
 * @param {object} p
 * @param {string} p.image  path, URL or data: URL of a photo or screenshot of any screen
 * @param {string} p.goal   what you want to do ("turn on subtitles")
 * @param {Array<{instruction:string,result?:string}>} [p.history] steps already taken
 * @param {string} [p.provider] gemini | anthropic | openai | groq | openrouter | orfree | custom
 * @param {string} [p.model]
 * @param {object} [p.env]  defaults to process.env
 * @param {object} [p.providers] for tests
 * @returns {Promise<{status:string, instruction:string, action:string, label:string, box:number[]|null, center:number[]|null, width:number, height:number, provider:string, model:string, overlay:string}>}
 */
export async function locate({ image, goal, history = [], note = '', provider, model, env = process.env, providers = PROVIDERS, signal }) {
  if (!goal || !String(goal).trim()) throw new Error('Say what you want to do, for example "turn on subtitles".');
  const id = pickProvider(env, provider);
  const p = providers[id];
  const img = typeof image === 'object' && image.base64 ? image : await loadImage(String(image));
  const { width, height } = img;
  // Anthropic's models answer in pixels of the image they see, so ask in those
  // and scale back. Everyone else answers in 0-1000 boxes of the whole photo.
  const pixel = id === 'anthropic';
  const seen = pixel ? fitSize(width, height, p.limits) : { width, height };
  const coordMode = pixel ? 'pixel' : 'norm1000';
  const userText = buildUserText({ goal, history, note, width: seen.width, height: seen.height, coordMode });
  const usedModel = model || env.OVERSHOULDER_MODEL || p.defaultModel;
  const reply = await p.ask({
    system: SYSTEM_PROMPT, userText, image: img, width: seen.width, height: seen.height, goal, history, note,
    model: usedModel, key: env[KEY_ENV[id]] || '', baseUrl: env.CUSTOM_BASE_URL || '', signal,
  });
  const raw = typeof reply === 'string' ? reply : reply.text;
  const step = parseAnswer(raw, { width: seen.width, height: seen.height, coordMode });
  if (step.box && pixel && (seen.width !== width || seen.height !== height)) {
    const sx = width / seen.width, sy = height / seen.height;
    step.box = [step.box[0] * sx, step.box[1] * sy, step.box[2] * sx, step.box[3] * sy];
  }
  if (step.box) step.box = step.box.map((v) => Math.round(v));
  const center = step.box ? [Math.round((step.box[0] + step.box[2]) / 2), Math.round((step.box[1] + step.box[3]) / 2)] : null;
  return { ...step, center, width, height, provider: id, model: usedModel, overlay: annotatedSVG(img, step) };
}

/** A standalone SVG: the photo with the spotlight and arrow drawn on it. Opens in any browser. */
export function annotatedSVG(img, step) {
  const { width: W, height: H } = img;
  const over = overlaySVG(W, H, step).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const esc = (s) => String(s || '').replace(/[<&>]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;' }[c]));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<title>${esc(step.instruction)}</title>
<image href="${img.dataUrl}" x="0" y="0" width="${W}" height="${H}"/>
${over}
</svg>`;
}
