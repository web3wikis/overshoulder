import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kokoroCanSay, kokoroStatus } from '../src/kokoro.js';

test('Kokoro speaks plain English steps and leaves other languages to the phone', () => {
  assert.equal(kokoroCanSay('Tap the gear icon at the top right.'), true);
  assert.equal(kokoroCanSay('Press “OK”… then wait – it’s fine.'), true);
  assert.equal(kokoroCanSay('Toca el botón de configuración.'), false);
  assert.equal(kokoroCanSay('設定をタップ'), false);
  assert.equal(kokoroCanSay('42'), false);
});

test('Kokoro does not download until something asks for it', () => {
  assert.equal(kokoroStatus().state, 'off');
});
