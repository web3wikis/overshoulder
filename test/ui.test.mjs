// Drives the real page in jsdom at phone size: the no-key demo from start to
// finish, plus the "no key yet" path. Needs the dev dependency jsdom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

let JSDOM;
try {
  const require = createRequire(join(process.env.DEV_DEPS || process.cwd(), 'noop.js'));
  ({ JSDOM } = require('jsdom'));
} catch { /* skipped below */ }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('demo walks through all four router steps on a phone-sized page', { skip: !JSDOM && 'jsdom not installed' }, async () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<script[^>]*><\/script>/, '');
  const dom = new JSDOM(html, { url: 'https://example.test/', pretendToBeVisual: true });
  const { window } = dom;
  Object.defineProperty(window, 'innerWidth', { value: 390 });
  Object.defineProperty(window, 'innerHeight', { value: 844 });
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function (v) { this.returnValue = v || ''; this.open = false; this.dispatchEvent(new window.Event('close')); };
  for (const k of ['window', 'document', 'navigator', 'localStorage', 'HTMLElement', 'Option', 'location']) {
    Object.defineProperty(globalThis, k, { value: window[k], configurable: true, writable: true });
  }
  await import('../src/main.js');
  const $ = (id) => window.document.getElementById(id);
  const app = $('app');

  // Start with no key: it should ask for settings instead of failing.
  $('goal').value = 'Turn on the guest Wi-Fi';
  $('btn-start').click();
  await sleep(10);
  assert.equal($('settings').open, true);
  assert.equal(app.dataset.phase, 'start');
  assert.equal($('s-demo').hidden, false, 'offers the demo when there is no key');
  // New people start on Gemini, with a link to get a key.
  assert.equal(window.document.querySelector('input[name="s-provider"]:checked').value, 'gemini');
  assert.match($('s-getkey').href, /aistudio\.google\.com/);
  // Free choices come first, each with steps to get a key and a privacy note.
  const picks = [...window.document.querySelectorAll('#s-picks input')].map((i) => i.value);
  assert.deepEqual(picks.slice(0, 3), ['gemini', 'groq', 'orfree']);
  assert.ok($('s-steps').children.length >= 3, 'shows how to get the key');
  assert.match($('s-lock-text').textContent, /straight from here to Gemini/);
  assert.equal(window.document.querySelector('input[name="s-voicekind"]:checked').value, 'kokoro', 'natural voice is the default');
  window.document.querySelector('input[name="s-provider"][value="orfree"]').click();
  assert.match($('s-getkey').href, /openrouter\.ai\/keys/);
  assert.match($('s-guide-title').textContent, /Get a free key from OpenRouter/);
  window.document.querySelector('input[name="s-provider"][value="gemini"]').click();
  // Save with nothing filled in: explain, stay open, never loop.
  $('s-save').click();
  assert.equal($('settings').open, true);
  assert.equal($('s-error').hidden, false);
  // The developer server option without an address is caught the same way.
  window.document.querySelector('input[name="s-provider"][value="proxy"]').click();
  $('s-save').click();
  assert.equal($('settings').open, true);
  assert.match($('s-error').textContent, /address/);
  // Close always works.
  $('s-close').click();
  assert.equal($('settings').open, false);
  assert.equal(app.dataset.phase, 'start');

  $('btn-demo').click();
  await sleep(50);
  assert.equal(app.dataset.phase, 'live');
  assert.equal($('demo-pill').hidden, false);

  const labels = [];
  for (let i = 0; i < 4; i++) {
    $('btn-capture').click();
    assert.equal(app.dataset.phase, 'thinking');
    await sleep(1000);
    const svg = $('overlay').innerHTML;
    assert.match(svg, /<svg/);
    labels.push($('instruction').textContent);
    if (i < 3) {
      assert.equal(app.dataset.phase, 'answer');
      assert.match(svg, /os-arrow/);
      $('btn-did').click();
      assert.equal(app.dataset.phase, 'live');
    }
  }
  assert.equal(app.dataset.phase, 'done');
  assert.match(labels[0], /Guest Network/);
  assert.match(labels[3], /Done/);
  $('btn-new').click();
  assert.equal(app.dataset.phase, 'start');
});
