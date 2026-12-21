import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { imageSize, locate, pickProvider } from '../cli/core.mjs';
import { handle, TOOLS } from '../cli/mcp.mjs';
import { PROVIDERS } from '../src/providers.js';

const photo = new URL('../demo/tv-2.jpg', import.meta.url).pathname;

test('reads JPEG and PNG sizes from the header', async () => {
  const jpg = imageSize(await readFile(photo));
  assert.equal(jpg.mediaType, 'image/jpeg');
  assert.ok(jpg.width > 100 && jpg.height > 100);
  const png = imageSize(await readFile(new URL('../docs/img/icon-180.png', import.meta.url)));
  assert.deepEqual([png.width, png.height, png.mediaType], [180, 180, 'image/png']);
});

test('picks the first provider with a key, Gemini first', () => {
  assert.equal(pickProvider({ OPENAI_API_KEY: 'x', GEMINI_API_KEY: 'y' }), 'gemini');
  assert.equal(pickProvider({ ANTHROPIC_API_KEY: 'x' }), 'anthropic');
  assert.equal(pickProvider({ CUSTOM_BASE_URL: 'http://localhost:11434/v1' }), 'custom');
  assert.throws(() => pickProvider({}), /GEMINI_API_KEY/);
});

test('locate turns a 0-1000 box into pixels of the photo and draws the arrow', async () => {
  let seen;
  const fake = { ...PROVIDERS.gemini, ask: async (o) => { seen = o; return '{"status":"step","instruction":"Press OK on Subtitles","box_2d":[400,100,500,300]}'; } };
  const step = await locate({ image: photo, goal: 'turn on subtitles', env: { GEMINI_API_KEY: 'k' }, providers: { gemini: fake } });
  const { width, height } = step;
  assert.match(seen.userText, /box_2d/);
  assert.equal(seen.key, 'k');
  assert.deepEqual(step.box, [Math.round(100 * width / 1000), Math.round(400 * height / 1000), Math.round(300 * width / 1000), Math.round(500 * height / 1000)]);
  assert.equal(step.instruction, 'Press OK on Subtitles');
  assert.match(step.overlay, /<image href="data:image\/jpeg;base64,/);
  assert.match(step.overlay, /os-arrow/);
});

test('locate asks Claude in pixels of what it sees and scales back', async () => {
  const fake = { ...PROVIDERS.anthropic, ask: async ({ width, height }) => JSON.stringify({ status: 'step', instruction: 'Tap', box: [0, 0, width / 2, height / 2] }) };
  const step = await locate({ image: photo, goal: 'x', env: { ANTHROPIC_API_KEY: 'k' }, providers: { anthropic: fake } });
  assert.ok(Math.abs(step.box[2] - step.width / 2) <= 2);
  assert.ok(Math.abs(step.box[3] - step.height / 2) <= 2);
});

test('MCP server lists where_to_tap and answers a call', async () => {
  const init = await handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } });
  assert.equal(init.result.serverInfo.name, 'overshoulder');
  const list = await handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.equal(list.result.tools[0].name, TOOLS[0].name);
  assert.equal(await handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  const call = await handle(
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'where_to_tap', arguments: { image: photo, goal: 'g' } } },
    { locateFn: async () => ({ status: 'step', instruction: 'Tap Save', box: [1, 2, 3, 4], center: [2, 3], overlay: '<svg/>' }) },
  );
  assert.equal(call.result.isError, false);
  assert.equal(call.result.structuredContent.instruction, 'Tap Save');
  assert.match(call.result.structuredContent.overlay_file, /overshoulder-.*\.svg$/);
  const bad = await handle({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'where_to_tap', arguments: {} } });
  assert.equal(bad.result.isError, true);
});
