// Speaks each step aloud and lets the person say their goal. Both are
// optional: everything also works by reading and typing.

export const canSpeak = () => 'speechSynthesis' in window;

export function speak(text, { lang } = {}) {
  if (!canSpeak() || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 0.95;
  if (lang) u.lang = lang;
  speechSynthesis.speak(u);
}

export function stopSpeaking() {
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
