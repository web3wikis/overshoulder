import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitSize } from '../src/image.js';
import { extractJSON, parseAnswer, buildUserText } from '../src/prompt.js';
import { arrowGeometry, overlaySVG } from '../src/overlay.js';
import { DEMO_SCENES } from '../demo/scenes.js';

test('fitSize matches what Claude sees, so pixel answers map 1:1', () => {
  assert.deepEqual(fitSize(1440, 1920), { width: 1176, height: 1568 });
  assert.deepEqual(fitSize(1920, 1440), { width: 1568, height: 1176 });
  assert.deepEqual(fitSize(4032, 3024), { width: 1568, height: 1176 });
  assert.deepEqual(fitSize(800, 600), { width: 800, height: 600 }); // never upscales
  const big = fitSize(1440, 1920, { maxEdge: 2576, maxTokens: 4784 });
  assert.ok(Math.ceil(big.width / 28) * Math.ceil(big.height / 28) <= 4784);
});

test('extractJSON copes with fences, prose and braces inside strings', () => {
  assert.deepEqual(extractJSON('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJSON('Sure! {"instruction":"Tap {OK}","n":2} hope that helps'), { instruction: 'Tap {OK}', n: 2 });
  assert.throws(() => extractJSON('no json here'));
});

test('parseAnswer reads pixel boxes and clamps them to the photo', () => {
  const a = parseAnswer('{"status":"step","instruction":"Tap Save","box":[900,1000,1300,1700]}', { width: 1176, height: 1568 });
  assert.equal(a.status, 'step');
  assert.deepEqual(a.box, [900, 1000, 1176, 1568]);
});

test('parseAnswer converts Gemini-style 0-1000 boxes', () => {
  const a = parseAnswer('{"status":"step","instruction":"x","box_2d":[500,250,600,750]}', { width: 1000, height: 2000, coordMode: 'norm1000' });
  assert.deepEqual(a.box, [250, 1000, 750, 1200]);
});

test('parseAnswer turns a point into a finger-sized box and fills defaults', () => {
  const a = parseAnswer({ target: { x: 100, y: 100 } }, { width: 1000, height: 1000 });
  assert.equal(a.status, 'step');
  assert.ok(a.box[2] - a.box[0] > 20);
  const d = parseAnswer('{"status":"done"}', { width: 10, height: 10 });
  assert.match(d.instruction, /done/i);
  assert.equal(parseAnswer('{"status":"weird"}', { width: 10, height: 10 }).status, 'step');
});

test('the prompt states the exact image size for pixel answers', () => {
  const t = buildUserText({ goal: 'Turn on subtitles', history: [{ instruction: 'Open settings', result: 'done' }], width: 1176, height: 1568 });
  assert.match(t, /1176/); assert.match(t, /1568/); assert.match(t, /Open settings \(done\)/);
});

// The arrow check: on every sample photo the arrowhead must sit just outside
// the right element, pointing at it, with the whole arrow on screen.
for (const scene of DEMO_SCENES) {
  for (const step of scene.steps) {
    test(`arrow lands on "${step.answer.label}" in ${step.image}`, () => {
      const { width: W, height: H } = scene;
      const g = arrowGeometry(W, H, step.answer.box);
      const [x1, y1, x2, y2] = step.answer.box;
      const [hx, hy] = g.head, [tx, ty] = g.tail;
      const outside = hx < x1 || hx > x2 || hy < y1 || hy > y2;
      assert.ok(outside, 'head should not cover the target');
      const dx = Math.max(x1 - hx, 0, hx - x2), dy = Math.max(y1 - hy, 0, hy - y2);
      assert.ok(Math.hypot(dx, dy) < Math.min(W, H) * 0.05, 'head should be right next to the target');
      for (const [x, y] of [g.head, g.tail]) assert.ok(x >= 0 && x <= W && y >= 0 && y <= H, 'arrow on screen');
      // The arrow points toward the target centre.
      const toC = [g.center[0] - tx, g.center[1] - ty], along = [hx - tx, hy - ty];
      assert.ok(toC[0] * along[0] + toC[1] * along[1] > 0);
      const svg = overlaySVG(W, H, step.answer);
      assert.match(svg, step.answer.status === 'done' ? /os-done/ : /os-arrow/);
    });
  }
}
