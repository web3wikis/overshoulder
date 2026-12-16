// Prompt building and answer parsing. Pure functions: runs in the browser,
// in Node (proxy, tests) and in a Cloudflare Worker.

export const SYSTEM_PROMPT = `You are Overshoulder: a calm, patient friend looking over someone's shoulder while they use a screen they find confusing.

You get ONE photo taken with a phone camera. The photo shows some screen: a computer, laptop, TV, ATM, ticket machine, router admin page, car display, printer panel, another phone, or similar. The photo can be tilted, blurry, glare-covered or show moire stripes. Look through that.

Your job: decide the single next physical action that moves the person toward their goal, and point at exactly where on the photo they should do it.

Rules:
- One action per answer. Never list several steps.
- The instruction is plain, friendly and short (under 20 words). Name the thing to tap, click or press, and say where it is ("the blue Save button, bottom right"). No jargon.
- If the goal is already reached in the photo, set status "done".
- If you cannot see the screen well enough, or the thing to press is outside the photo, set status "need_camera" and give a camera_tip ("Step back so I can see the whole screen").
- If the screen is a different place than expected, guide them back ("Press the Home button on the remote").
- Never ask the person to tell you, read out or show you a password, PIN or code. For a password box, say "Type your password here" and point at the box. At ATMs and card terminals remind them to cover the keypad.
- If the situation looks like a scam (a stranger asking for remote access, gift cards, an urgent payment or "your account is locked" pop-ups), set status "stop" and explain kindly in the instruction, with a caution.
- Physical buttons count: a remote control button, a key on a keyboard, a button beside an ATM screen.
- Reply in the same language as the goal.

Answer with ONLY a JSON object, no prose, no code fence.`;

const PIXEL_FORMAT = (w, h) => `{
  "status": "step" | "done" | "need_camera" | "stop" | "cannot",
  "instruction": "what to do next, under 20 words",
  "action": "tap" | "click" | "type" | "press" | "scroll" | "wait" | "look",
  "label": "the exact text or name of the thing to press, if any",
  "box": [x1, y1, x2, y2],
  "type_text": "text to type, only if they must type something that is not secret",
  "caution": "a short warning, only if needed",
  "camera_tip": "only with need_camera"
}
"box" is the bounding box of the thing to press, in pixels of THIS photo (the photo is ${w} px wide and ${h} px tall; x grows to the right, y grows downward, origin top-left). Make the box tight around the element. Use null for "box" when nothing on the photo should be pressed.`;

const NORM_FORMAT = `{
  "status": "step" | "done" | "need_camera" | "stop" | "cannot",
  "instruction": "what to do next, under 20 words",
  "action": "tap" | "click" | "type" | "press" | "scroll" | "wait" | "look",
  "label": "the exact text or name of the thing to press, if any",
  "box_2d": [ymin, xmin, ymax, xmax],
  "type_text": "text to type, only if they must type something that is not secret",
  "caution": "a short warning, only if needed",
  "camera_tip": "only with need_camera"
}
"box_2d" is the bounding box of the thing to press, normalized to 0-1000 on both axes. Use null when nothing on the photo should be pressed.`;

/**
 * @param {object} p
 * @param {string} p.goal what the person wants to do
 * @param {Array<{instruction:string,result?:string}>} [p.history] earlier steps
 * @param {number} p.width  width of the image being sent
 * @param {number} p.height height of the image being sent
 * @param {'pixel'|'norm1000'} [p.coordMode]
 * @param {string} [p.note] extra note from the person ("that didn't work")
 */
export function buildUserText({ goal, history = [], width, height, coordMode = 'pixel', note = '' }) {
  const past = history.length
    ? history.map((s, i) => `${i + 1}. ${s.instruction}${s.result ? ` (${s.result})` : ''}`).join('\n')
    : 'None yet. This is the first photo.';
  return [
    `Goal: ${clean(goal, 300)}`,
    `Steps so far:\n${past}`,
    note ? `Note from the person: ${clean(note, 200)}` : '',
    `Here is the new photo. What is the single next action?`,
    `Answer format:\n${coordMode === 'norm1000' ? NORM_FORMAT : PIXEL_FORMAT(width, height)}`,
  ].filter(Boolean).join('\n\n');
}

function clean(s, n) {
  return String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
}

const STATUSES = new Set(['step', 'done', 'need_camera', 'stop', 'cannot']);

/** Pull the first JSON object out of a model reply, tolerating fences and prose. */
export function extractJSON(text) {
  if (typeof text !== 'string') throw new Error('Empty answer');
  const t = text.replace(/```(?:json)?/gi, '');
  const start = t.indexOf('{');
  if (start < 0) throw new Error('No JSON in answer');
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < t.length; i++) {
    const c = t[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return JSON.parse(t.slice(start, i + 1));
  }
  throw new Error('Unfinished JSON in answer');
}

/**
 * Turn a model reply into a step the UI can draw. Coordinates come back in
 * pixels of the image that was sent, clamped to it.
 */
export function parseAnswer(text, { width, height, coordMode = 'pixel' }) {
  const raw = typeof text === 'string' ? extractJSON(text) : text;
  const status = STATUSES.has(raw.status) ? raw.status : (raw.done ? 'done' : 'step');
  let box = null;
  if (coordMode === 'norm1000') {
    const b = raw.box_2d ?? raw.box;
    if (isBox(b)) {
      const [ymin, xmin, ymax, xmax] = b.map(Number);
      box = [xmin * width / 1000, ymin * height / 1000, xmax * width / 1000, ymax * height / 1000];
    }
  } else if (isBox(raw.box)) {
    box = raw.box.map(Number);
  } else if (raw.target && isBox(raw.target.box)) {
    box = raw.target.box.map(Number);
  } else if (raw.target && Number.isFinite(+raw.target.x) && Number.isFinite(+raw.target.y)) {
    const r = Math.min(width, height) * 0.03;
    box = [+raw.target.x - r, +raw.target.y - r, +raw.target.x + r, +raw.target.y + r];
  }
  if (box) box = normBox(box, width, height);
  return {
    status,
    instruction: clean(raw.instruction || defaultLine(status), 240),
    action: clean(raw.action, 20) || 'tap',
    label: clean(raw.label, 80),
    box,
    typeText: clean(raw.type_text, 120),
    caution: clean(raw.caution, 200),
    cameraTip: clean(raw.camera_tip, 160),
  };
}

function isBox(b) {
  return Array.isArray(b) && b.length === 4 && b.every((v) => Number.isFinite(Number(v)));
}

function normBox([a, b, c, d], w, h) {
  let x1 = Math.min(a, c), x2 = Math.max(a, c), y1 = Math.min(b, d), y2 = Math.max(b, d);
  x1 = clamp(x1, 0, w); x2 = clamp(x2, 0, w); y1 = clamp(y1, 0, h); y2 = clamp(y2, 0, h);
  if (x2 - x1 < 2 || y2 - y1 < 2) {
    // A point or a degenerate box: give it a small finger-sized box.
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, r = Math.min(w, h) * 0.025;
    return [clamp(cx - r, 0, w), clamp(cy - r, 0, h), clamp(cx + r, 0, w), clamp(cy + r, 0, h)];
  }
  return [x1, y1, x2, y2];
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function defaultLine(status) {
  return {
    done: 'All done. You did it!',
    need_camera: 'I cannot see the screen well. Try again a little closer.',
    stop: 'Please stop here.',
    cannot: 'I am not sure what to do next here.',
  }[status] || 'Look at the highlighted spot.';
}
