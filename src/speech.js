// Speaks each step aloud and lets the person say their goal. Both are
// optional: everything also works by reading and typing.

export const canSpeak = () => 'speechSynthesis' in window;

// Phones ship a robotic default voice and better ones next to it. Pick the
// most natural voice for the page's language by name.
const GOOD = [/premium/i, /enhanced/i, /natural/i, /neural/i, /siri/i, /google/i, /samantha|ava|allison|serena|daniel/i];
let bestVoice = null;
function pickVoice(lang) {
  const all = speechSynthesis.getVoices();
  const base = (lang || navigator.language || 'en').slice(0, 2).toLowerCase();
  const mine = all.filter((v) => v.lang.toLowerCase().startsWith(base));
  for (const re of GOOD) {
    const v = mine.find((x) => re.test(x.name) && !/compact|eloquence/i.test(x.name));
    if (v) return v;
  }
  return mine.find((v) => v.localService) || mine[0] || null;
}
if (canSpeak()) {
  const refresh = () => { bestVoice = pickVoice(); };
  refresh();
  speechSynthesis.addEventListener?.('voiceschanged', refresh);
}

let clip = null;

export function speak(text, { lang } = {}) {
  if (!canSpeak() || !text) return;
  stopSpeaking();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1;
  const v = lang ? pickVoice(lang) : bestVoice;
  if (v) { u.voice = v; u.lang = v.lang; } else if (lang) u.lang = lang;
  speechSynthesis.speak(u);
}

// iPhones only let a page make sound after a tap. Call this inside a tap
// handler; the answer usually arrives a moment later, outside the tap.
let primed = false;
export function primeSpeech() {
  if (primed || !canSpeak()) return;
  primed = true;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {}
}

/**
 * Get a recorded clip (the demo's Kokoro narration) ready inside a tap, and
 * return a function that plays it later. Falls back to speak().
 */
export function prepareClip(url, fallbackText) {
  stopSpeaking();
  let a, started = false;
  try {
    a = new Audio(url);
    a.muted = true;
    const p = a.play();
    if (p && p.then) p.then(() => { if (!started) { a.pause(); a.currentTime = 0; } }).catch(() => {});
  } catch { a = null; }
  return () => {
    if (!a) return speak(fallbackText);
    clip = a;
    started = true;
    a.muted = false;
    a.currentTime = 0;
    try {
      const p = a.play();
      if (p && p.catch) p.catch(() => speak(fallbackText));
    } catch { speak(fallbackText); }
  };
}

export function stopSpeaking() {
  if (clip) { clip.pause(); clip = null; }
  if (canSpeak()) speechSynthesis.cancel();
}

const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canListen = () => Boolean(Recognition);

/** Listen once and resolve with what was said. */
export function listenOnce({ lang = navigator.language } = {}) {
  return new Promise((resolve, reject) => {
    if (!Recognition) return reject(new Error('no-speech-recognition'));
    const r = new Recognition();
    r.lang = lang;
    r.interimResults = false;
    r.maxAlternatives = 1;
    let said = '';
    r.onresult = (e) => { said = e.results[0][0].transcript; };
    r.onerror = (e) => reject(new Error(e.error || 'speech-error'));
    r.onend = () => resolve(said.trim());
    r.start();
  });
}
