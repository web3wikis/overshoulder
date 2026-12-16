// The app: a small state machine around one loop.
//   live -> (tap) -> thinking -> answer -> (I did it) -> live -> ...
// Phases: start, live, thinking, answer, retake (need_camera / stop / cannot), done.
import { PROVIDERS } from './providers.js';
import { nextStep } from './guide.js';
import { overlaySVG } from './overlay.js';
import { fileToBitmap } from './image.js';
import { startCamera, stopCamera, grabFrame } from './camera.js';
import { speak, stopSpeaking, canListen, listenOnce } from './speech.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const video = $('video');
const STORE = 'overshoulder.settings.v1';

const state = {
  phase: 'start',
  goal: '',
  history: [],
  stream: null,
  abort: null,
  demo: null, // { scene, index }
  lastAnswer: null,
  countdown: null,
  settings: loadSettings(),
};

// ---------- settings ----------
function loadSettings() {
  try {
    return { provider: 'anthropic', voice: true, ...JSON.parse(localStorage.getItem(STORE) || '{}') };
  } catch { return { provider: 'anthropic', voice: true }; }
}
function saveSettings() { localStorage.setItem(STORE, JSON.stringify(state.settings)); }
function provider() { return PROVIDERS[state.settings.provider] || PROVIDERS.anthropic; }
function providerSettings() {
  const s = state.settings, p = provider();
  const per = s.per?.[s.provider] || {};
  return { model: per.model || p.defaultModel, key: per.key || '', baseUrl: per.baseUrl || '', coordMode: s.coordMode || '' };
}
function isReady() {
  const p = provider(), s = providerSettings();
  if (p.needsBaseUrl && !s.baseUrl && state.settings.provider !== 'custom') return false;
  if (state.settings.provider === 'proxy') return Boolean(s.baseUrl);
  if (state.settings.provider === 'custom') return true;
  return Boolean(s.key);
}

function fillSettingsForm() {
  const sel = $('s-provider');
  if (!sel.options.length) {
    for (const [id, p] of Object.entries(PROVIDERS)) sel.add(new Option(p.label, id));
  }
  sel.value = state.settings.provider;
  syncProviderFields();
  $('s-voice').checked = state.settings.voice !== false;
  $('s-coords').value = state.settings.coordMode || '';
}
function syncProviderFields() {
  const id = $('s-provider').value, p = PROVIDERS[id];
  const per = state.settings.per?.[id] || {};
  $('s-model').value = per.model || p.defaultModel;
  $('s-models').replaceChildren(...p.models.map((m) => new Option(m, m)));
  $('s-model-wrap').hidden = id === 'proxy';
  $('s-key').value = per.key || '';
  $('s-key-hint').textContent = p.keyHint || '';
  $('s-url-wrap').hidden = !p.needsBaseUrl;
  $('s-url').value = per.baseUrl || (id === 'custom' ? 'http://localhost:11434/v1' : '');
}
$('s-provider').addEventListener('change', syncProviderFields);
$('btn-settings').addEventListener('click', () => { fillSettingsForm(); $('settings').showModal(); });
$('settings').addEventListener('close', () => {
  if ($('settings').returnValue !== 'save') return;
  const id = $('s-provider').value;
  state.settings.provider = id;
  state.settings.per = state.settings.per || {};
  state.settings.per[id] = { model: $('s-model').value.trim(), key: $('s-key').value.trim(), baseUrl: $('s-url').value.trim() };
  state.settings.voice = $('s-voice').checked;
  state.settings.coordMode = $('s-coords').value;
  saveSettings();
  toast('Saved');
  if (state.pendingStart) { state.pendingStart = false; begin(); }
});

// ---------- phases ----------
function setPhase(phase) {
  state.phase = phase;
  app.dataset.phase = phase;
}

function showLive() {
  clearCountdown();
  $('frozen').hidden = true;
  $('overlay').innerHTML = '';
  $('caution').hidden = true;
  $('typing').hidden = true;
  if (state.demo) {
    setInstruction('This is a practice photo of a screen.');
    setHint('Tap the yellow button to see where to tap.');
  } else {
    setInstruction(state.history.length ? 'Point at the screen as it is now, then tap the yellow button.' : 'Fit the whole screen inside the corners, then tap the yellow button.');
    setHint(state.history.length ? '' : 'No camera here? Tap Photo to take or pick one.');
  }
  setPhase('live');
  if (state.demo) showDemoLive();
}

function setInstruction(text) { $('instruction').textContent = text; }
function setHint(text) { $('hint').textContent = text; $('hint').hidden = !text; }

async function begin() {
  const goal = $('goal').value.trim();
  if (!goal) { $('goal').focus(); toast('Type or say what you want to do'); return; }
  if (!isReady()) { state.pendingStart = true; fillSettingsForm(); $('settings').showModal(); toast('Pick an AI and add your key first'); return; }
  state.demo = null;
  $('demo-pill').hidden = true;
  $('demo-still')?.remove();
  state.goal = goal;
  state.history = [];
  $('goal-text').textContent = goal;
  await openCamera();
  showLive();
}

async function openCamera() {
  if (state.stream) return;
  try {
    state.stream = await startCamera(video);
    $('no-cam').hidden = true;
    app.classList.remove('no-camera');
  } catch {
    $('no-cam').hidden = false;
    app.classList.add('no-camera');
  }
}

function end() {
  state.abort?.abort();
  stopSpeaking();
  clearCountdown();
  stopCamera(state.stream);
  state.stream = null;
  video.srcObject = null;
  state.demo = null;
  $('demo-pill').hidden = true;
  $('frozen').hidden = true;
  $('demo-still')?.remove();
  setPhase('start');
}

// ---------- the step ----------
async function capture() {
  clearCountdown();
  if (state.demo) return demoStep();
  if (!state.stream) { $('file').click(); return; }
  let frame;
  try { frame = grabFrame(video); } catch { toast('Camera is still starting'); return; }
  await runStep(frame, frame.width, frame.height);
}

$('file').addEventListener('change', async () => {
  const file = $('file').files?.[0];
  $('file').value = '';
  if (!file) return;
  const bmp = await fileToBitmap(file);
  await runStep(bmp, bmp.width, bmp.height);
});

async function runStep(source, w, h, note = '') {
  state.abort?.abort();
  state.abort = new AbortController();
  stopSpeaking();
  setPhase('thinking');
  setInstruction('Looking…');
  setHint('');
  try {
    const { answer, photo } = await nextStep({
      source, srcW: w, srcH: h, goal: state.goal, history: state.history, note,
      provider: provider(), settings: providerSettings(), signal: state.abort.signal,
    });
    showAnswer(answer, photo);
  } catch (e) {
    if (e.name === 'AbortError') { showLive(); return; }
    showLive();
    setInstruction(friendlyError(e));
  }
}

function friendlyError(e) {
  if (e.status === 401 || e.status === 403) return 'The key was not accepted. Check it in settings.';
  if (e.status === 429) return 'The AI is busy or your key has hit its limit. Try again in a moment.';
  if (e instanceof TypeError) return 'Could not reach the AI. Check your connection, then try again.';
  return `Something went wrong: ${String(e.message || e).slice(0, 140)}`;
}

function showAnswer(a, photo) {
  state.lastAnswer = a;
  $('photo').src = photo.dataUrl;
  $('overlay').innerHTML = a.box && (a.status === 'step' || a.status === 'done') ? overlaySVG(photo.width, photo.height, a) : '';
  $('frozen').hidden = false;

  const caution = a.caution || (a.status === 'stop' ? 'Stop here. This looks risky.' : '');
  $('caution').hidden = !caution;
  $('caution').textContent = caution;
  $('caution').classList.toggle('danger', a.status === 'stop');
  $('typing').hidden = !a.typeText;
  if (a.typeText) $('typing').textContent = `Type: ${a.typeText}`;

  let text = a.instruction || '';
  if (a.status === 'need_camera') text = a.cameraTip || text || 'I can\'t see the screen clearly. Move a little closer and hold still.';
  if (a.status === 'cannot' && !text) text = 'I can\'t help with this one from here.';
  setInstruction(text);
  setHint(a.status === 'step' ? (state.demo ? 'In real use you do this on the screen. Here, just tap I did it.' : 'Do this on the screen, then tap I did it.') : '');

  if (a.status === 'done') {
    setPhase('done');
    app.classList.add('celebrate');
    setTimeout(() => app.classList.remove('celebrate'), 1600);
  } else if (a.status === 'step') {
    setPhase('answer');
  } else {
    setPhase('retake');
  }
  if (state.settings.voice !== false) speak([caution, text].filter(Boolean).join('. '));
}

function didIt() {
  const a = state.lastAnswer;
  if (a) state.history.push({ instruction: a.instruction, result: 'done' });
  if (state.demo) { state.demo.index++; }
  showLive();
  if (!state.demo && state.stream) startCountdown(3);
}

function didntWork() {
  const a = state.lastAnswer;
  if (a) state.history.push({ instruction: a.instruction, result: 'did not work' });
  showLive();
  setInstruction('Point at the screen as it is now, then tap the yellow button.');
}

// Auto-capture after "I did it", so the person only has to hold the phone up.
function startCountdown(n) {
  clearCountdown();
  const el = $('countdown');
  el.hidden = false;
  el.textContent = n;
  state.countdown = setInterval(() => {
    n--;
    if (n <= 0) { clearCountdown(); capture(); } else el.textContent = n;
  }, 1000);
}
function clearCountdown() {
  if (state.countdown) clearInterval(state.countdown);
  state.countdown = null;
  $('countdown').hidden = true;
}
$('countdown').addEventListener('click', clearCountdown);

// ---------- demo (no key) ----------
async function startDemo() {
  const { DEMO_SCENES } = await import('../demo/scenes.js');
  const goal = $('goal').value.trim().toLowerCase();
  const scene = /sub|caption|tv/.test(goal) ? DEMO_SCENES[1] : DEMO_SCENES[0];
  state.demo = { scene, index: 0 };
  state.goal = scene.goal;
  state.history = [];
  $('goal-text').textContent = scene.goal;
  $('demo-pill').hidden = false;
  showLive();
}
function showDemoLive() {
  const { scene, index } = state.demo;
  const step = scene.steps[Math.min(index, scene.steps.length - 1)];
  let img = $('demo-still');
  if (!img) {
    img = document.createElement('img');
    img.id = 'demo-still';
    img.className = 'demo-still';
    img.alt = 'Demo photo of a screen';
    $('stage').prepend(img);
  }
  img.src = new URL(`../demo/${step.image}`, import.meta.url).href;
}
async function demoStep() {
  const { scene, index } = state.demo;
  const step = scene.steps[Math.min(index, scene.steps.length - 1)];
  setPhase('thinking');
  setInstruction('Looking…');
  setHint('');
  await new Promise((r) => setTimeout(r, 900));
  if (state.phase !== 'thinking') return;
  showAnswer(step.answer, { dataUrl: new URL(`../demo/${step.image}`, import.meta.url).href, width: scene.width, height: scene.height });
}

// ---------- wiring ----------
$('btn-start').addEventListener('click', begin);
$('goal').addEventListener('keydown', (e) => { if (e.key === 'Enter') begin(); });
$('btn-demo').addEventListener('click', startDemo);
$('chips').addEventListener('click', (e) => {
  if (e.target.tagName === 'BUTTON') { $('goal').value = e.target.textContent; $('goal').focus(); }
});
$('btn-capture').addEventListener('click', capture);
$('btn-upload').addEventListener('click', () => (state.demo ? capture() : $('file').click()));
$('btn-cancel').addEventListener('click', () => { state.abort?.abort(); showLive(); });
$('btn-did').addEventListener('click', didIt);
$('btn-retry').addEventListener('click', didntWork);
$('btn-retake').addEventListener('click', () => { showLive(); });
$('btn-say').addEventListener('click', () => speak($('instruction').textContent));
$('btn-end').addEventListener('click', end);
$('btn-end2').addEventListener('click', end);
$('btn-new').addEventListener('click', () => { end(); $('goal').value = ''; $('goal').focus(); });

if (canListen()) {
  $('btn-mic').hidden = false;
  $('btn-mic').addEventListener('click', async () => {
    $('btn-mic').classList.add('on');
    try { const said = await listenOnce(); if (said) $('goal').value = said; }
    catch { toast('Could not hear that. You can type it instead.'); }
    finally { $('btn-mic').classList.remove('on'); }
  });
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

// On a computer, offer a code to scan so the app opens on the phone instead.
const onComputer = !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1);
if (onComputer) {
  import('../vendor/qrcode.mjs').then(({ qrcode }) => {
    const q = qrcode(0, 'M');
    q.addData(location.href.split('#')[0]);
    q.make();
    $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    $('handoff').hidden = false;
  }).catch(() => {});
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// Exposed for tests.
window.__overshoulder = { state, showAnswer, setPhase };
