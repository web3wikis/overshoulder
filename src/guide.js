// One step of guidance: shrink the photo to what the model sees, ask, parse.
// Shared by the app, the proxy and the hosted preview, so every path draws
// the same arrow from the same answer.
import { SYSTEM_PROMPT, buildUserText, parseAnswer } from './prompt.js';
import { toCanvas, canvasToJpeg } from './image.js';

/**
 * @param {object} p
 * @param {CanvasImageSource} p.source  the frozen frame (video, bitmap or image)
 * @param {number} p.srcW
 * @param {number} p.srcH
 * @param {string} p.goal
 * @param {Array} p.history
 * @param {string} [p.note]
 * @param {object} p.provider  an entry of PROVIDERS
 * @param {object} p.settings  { model, key, baseUrl }
 * @param {AbortSignal} [p.signal]
 * @returns {Promise<{answer:object, photo:{dataUrl:string,width:number,height:number}, raw:string}>}
 */
export async function nextStep({ source, srcW, srcH, goal, history = [], note = '', provider, settings = {}, signal }) {
  const canvas = toCanvas(source, srcW, srcH, provider.limits);
  const { width, height } = canvas;
  const image = canvasToJpeg(canvas);
  const coordMode = settings.coordMode || provider.coordMode;
  const userText = buildUserText({ goal, history, width, height, coordMode, note });
  const reply = await provider.ask({
    system: SYSTEM_PROMPT, userText, image, width, height, goal, history, note,
    model: settings.model || provider.defaultModel, key: settings.key, baseUrl: settings.baseUrl, signal,
  });
  const raw = typeof reply === 'string' ? reply : reply.text;
  const mode = (typeof reply === 'object' && reply.coordMode) || coordMode;
  const answer = parseAnswer(raw, { width, height, coordMode: mode });
  return { answer, photo: { dataUrl: image.dataUrl, width, height }, raw };
}
