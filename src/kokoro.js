// Kokoro, the open voice the demo is recorded with, running on the phone
// itself. The model (about 90 MB) downloads once from Hugging Face on first
// use and the browser keeps it. Text never leaves the phone.
const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX';
export const KOKORO_VOICE = 'af_heart';

let loading = null;
let ready = null;
let status = { state: 'off', percent: 0 };
const watchers = new Set();
function set(s) { status = { ...status, ...s }; watchers.forEach((f) => f(status)); }
export function kokoroStatus() { return status; }
export function onKokoroStatus(f) { watchers.add(f); f(status); return () => watchers.delete(f); }

/** Start the download (once). Resolves with the model, or null if it can't run here. */
export function loadKokoro() {
  if (loading) return loading;
  set({ state: 'loading', percent: 0 });
  const files = new Map();
  loading = import('../vendor/kokoro.web.js')
    .then(({ KokoroTTS }) => KokoroTTS.from_pretrained(MODEL, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (p) => {
        if (p.status !== 'progress' || !p.total) return;
        files.set(p.file, [p.loaded, p.total]);
        let got = 0, all = 0;
        for (const [l, t] of files.values()) { got += l; all += t; }
        set({ percent: Math.round((got / all) * 100) });
      },
    }))
    .then((tts) => { ready = tts; set({ state: 'ready', percent: 100 }); return tts; })
    .catch((e) => { console.warn('Kokoro could not load', e); set({ state: 'failed' }); loading = null; return null; });
  return loading;
}
export const kokoroReady = () => Boolean(ready);

// Kokoro's voice here is American English. Anything else uses the phone's voice.
export function kokoroCanSay(text) {
  return /^[\x20-\x7E‘’“”…–\n]*$/.test(text) && /[a-z]/i.test(text);
}

/** Turn text into audio blobs one sentence at a time, so the first plays sooner. */
export async function* kokoroSentences(text) {
  const tts = ready || (await loadKokoro());
  if (!tts) throw new Error('kokoro-unavailable');
  const parts = text.match(/[^.!?]+[.!?]*["')\]]*\s*/g) || [text];
  for (const part of parts) {
    const t = part.trim();
    if (!t) continue;
    const audio = await tts.generate(t, { voice: KOKORO_VOICE });
    yield audio.toBlob();
  }
}
