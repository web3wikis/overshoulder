import { test } from 'node:test';
import assert from 'node:assert/strict';
import { config, validate, step, authorized } from '../proxy/core.js';

const IMG = Buffer.from('fake jpeg bytes').toString('base64');
const good = { goal: 'Turn on guest Wi-Fi', history: [], image: IMG, mediaType: 'image/jpeg', width: 1176, height: 1568 };

test('validate rejects junk and trims long text', () => {
  assert.throws(() => validate({}), /goal/);
  assert.throws(() => validate({ ...good, image: '<script>' }), /base64/);
  assert.throws(() => validate({ ...good, width: 99999 }), /width/);
  assert.equal(validate({ ...good, goal: 'x'.repeat(999) }).goal.length, 300);
});

test('token check', () => {
  const cfg = config({ OVERSHOULDER_TOKEN: 's3cret' });
  assert.equal(authorized(cfg, 'Bearer s3cret'), true);
  assert.equal(authorized(cfg, 'Bearer nope'), false);
  assert.equal(authorized(config({}), undefined), true);
});

test('step builds its own prompt and calls Claude with the server key', async () => {
  const seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    seen.push({ url, init });
    return new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"status":"step","instruction":"Click Guest Network","box":[1,2,3,4]}' }] }), { status: 200 });
  };
  try {
    const cfg = config({ ANTHROPIC_API_KEY: 'test-key' });
    const out = await step(cfg, good);
    assert.match(out.text, /Guest Network/);
    assert.equal(out.coordMode, 'pixel');
    const { url, init } = seen[0];
    assert.equal(url, 'https://api.anthropic.com/v1/messages');
    assert.equal(init.headers['x-api-key'], 'test-key');
    assert.equal(init.headers['anthropic-dangerous-direct-browser-access'], undefined);
    const body = JSON.parse(init.body);
    assert.equal(body.model, 'claude-opus-5-5');
    assert.equal(body.fallbacks, 'default');
    assert.match(body.system, /Overshoulder/);
    assert.equal(body.messages[0].content[0].source.data, IMG);
    assert.match(body.messages[0].content[1].text, /Turn on guest Wi-Fi/);
  } finally { globalThis.fetch = realFetch; }
});

test('Gemini through the proxy reports its box format', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"status":"done"}' }] } }] }));
  try {
    const out = await step(config({ OVERSHOULDER_PROVIDER: 'gemini', GEMINI_API_KEY: 'k' }), good);
    assert.equal(out.coordMode, 'norm1000');
  } finally { globalThis.fetch = realFetch; }
});
