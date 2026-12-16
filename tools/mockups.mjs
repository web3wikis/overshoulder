// Draws phone mockups of the real demo steps for the README, the demo GIF
// and the social preview. Uses the same overlay code as the app.
// Usage: DEV_DEPS=/path/with/node_modules node tools/mockups.mjs <outDir>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { DEMO_SCENES } from '../demo/scenes.js';
import { overlaySVG } from '../src/overlay.js';

const require = createRequire(join(process.env.DEV_DEPS || process.cwd(), 'noop.js'));
const { Resvg } = require('@resvg/resvg-js');
const out = process.argv[2] || 'mockups';
mkdirSync(out, { recursive: true });

const PW = 390, PH = 844, SHEET = 250, STAGE = PH - SHEET;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const icon = readFileSync(new URL('../icon.svg', import.meta.url), 'utf8').replace('<svg ', '<svg x="18" y="50" width="26" height="26" ');

function wrap(text, max) {
  const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > max) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}

/** Inner SVG of one phone screen at logical size 390x844. */
export function phone(scene, step, phase) {
  const { width: W, height: H } = scene;
  const scale = Math.min(PW / W, STAGE / H);
  const iw = W * scale, ih = H * scale, ix = (PW - iw) / 2, iy = (STAGE - ih) / 2;
  const photo = 'data:image/jpeg;base64,' + readFileSync(new URL(`../demo/${step.image}`, import.meta.url)).toString('base64');
  const a = step.answer;
  let stage = `<rect width="${PW}" height="${STAGE}" fill="#000"/><image href="${photo}" x="${ix}" y="${iy}" width="${iw}" height="${ih}"/>`;
  if (phase === 'answer' || phase === 'done') {
    const ov = overlaySVG(W, H, a).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
    stage += `<svg x="${ix}" y="${iy}" width="${iw}" height="${ih}" viewBox="0 0 ${W} ${H}">${ov}</svg>`;
  }
  if (phase === 'live' || phase === 'thinking') {
    const c = (x, y, sx, sy) => `<path d="M${x},${y + sy * 30} V${y} H${x + sx * 30}" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="3" stroke-linecap="round"/>`;
    const l = 32, r = PW - 32, t = 110, b = STAGE - 50;
    stage += c(l, t, 1, 1) + c(r, t, -1, 1) + c(l, b, 1, -1) + c(r, b, -1, -1);
  }
  if (phase === 'thinking') stage += `<rect y="${STAGE * 0.45}" width="${PW}" height="${STAGE * 0.1}" fill="#ffd400" fill-opacity="0.18"/>`;

  const top = `<rect width="${PW}" height="100" fill="url(#topfade)"/>${icon}<text x="52" y="69" class="b" font-size="17" fill="#fff">Overshoulder</text>
    <rect x="${PW - 70}" y="52" width="52" height="22" rx="11" fill="#ffd400"/><text x="${PW - 44}" y="68" text-anchor="middle" class="b" font-size="12" fill="#111">Demo</text>`;

  let text = '', buttons = '';
  if (phase === 'live') text = 'Point at the screen, then tap the button.';
  else if (phase === 'thinking') text = 'Looking…';
  else text = a.instruction;
  const lines = wrap(text, 29).slice(0, 3);
  const color = phase === 'done' ? '#2bd576' : '#f3f4f6';
  const tl = lines.map((ln, i) => `<text x="18" y="${STAGE + 66 + i * 29}" class="b" font-size="22" fill="${color}">${esc(ln)}</text>`).join('');
  const by = PH - 34 - 66 + 8;
  if (phase === 'live') {
    buttons = `<rect x="18" y="${by + 8}" width="62" height="44" rx="14" fill="#20242b"/><text x="49" y="${by + 36}" text-anchor="middle" font-size="15" fill="#f3f4f6">End</text>
      <rect x="92" y="${by - 3}" width="206" height="66" rx="33" fill="#ffd400"/><text x="195" y="${by + 37}" text-anchor="middle" class="x" font-size="19" fill="#111">What do I tap?</text>
      <rect x="310" y="${by + 8}" width="62" height="44" rx="14" fill="#20242b"/><text x="341" y="${by + 36}" text-anchor="middle" font-size="15" fill="#f3f4f6">Photo</text>`;
  } else if (phase === 'thinking') {
    buttons = [165, 195, 225].map((x, i) => `<circle cx="${x}" cy="${by + 30 - (i === 1 ? 8 : 0)}" r="6" fill="#ffd400" opacity="${i === 1 ? 0.6 : 1}"/>`).join('');
  } else if (phase === 'answer') {
    buttons = `<rect x="18" y="${by + 6}" width="128" height="52" rx="14" fill="#20242b"/><text x="82" y="${by + 38}" text-anchor="middle" class="b" font-size="16" fill="#f3f4f6">Didn't work</text>
      <rect x="156" y="${by + 6}" width="160" height="52" rx="14" fill="#ffd400"/><text x="236" y="${by + 38}" text-anchor="middle" class="b" font-size="17" fill="#111">I did it</text>
      <circle cx="349" cy="${by + 32}" r="22" fill="#20242b"/><path transform="translate(337 ${by + 20})" fill="#f3f4f6" d="M3 9v6h4l5 5V4L7 9H3Zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4Z"/>`;
  } else {
    buttons = `<rect x="18" y="${by + 4}" width="354" height="56" rx="14" fill="#ffd400"/><text x="195" y="${by + 39}" text-anchor="middle" class="b" font-size="19" fill="#111">Something else</text>`;
  }
  const sheet = `<rect y="${STAGE - 18}" width="${PW}" height="${SHEET + 18}" rx="18" fill="#171a1f"/>
    <text x="18" y="${STAGE + 22}" font-size="14" fill="#9aa3af">Goal <tspan class="b" fill="#f3f4f6">${esc(scene.goal)}</tspan></text>${tl}${buttons}`;
  return `<defs><linearGradient id="topfade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0.65"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
    <style>text{font-family:Inter,sans-serif}.b{font-weight:650}.x{font-weight:800}</style></defs>${stage}${top}${sheet}`;
}

/** Phone with a device frame, as a standalone SVG of size (PW+24)x(PH+24). */
export function framed(scene, step, phase) {
  const fw = PW + 24, fh = PH + 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fw} ${fh}" width="${fw}" height="${fh}">
  <rect width="${fw}" height="${fh}" rx="58" fill="#2a2d33"/><rect x="3" y="3" width="${fw - 6}" height="${fh - 6}" rx="55" fill="#0b0c0e"/>
  <clipPath id="scr"><rect x="12" y="12" width="${PW}" height="${PH}" rx="46"/></clipPath>
  <g clip-path="url(#scr)"><svg x="12" y="12" width="${PW}" height="${PH}" viewBox="0 0 ${PW} ${PH}">${phone(scene, step, phase)}</svg></g>
  <rect x="${fw / 2 - 60}" y="22" width="120" height="34" rx="17" fill="#000"/></svg>`;
}

const render = (svg, w) => new Resvg(svg, { fitTo: { mode: 'width', value: w }, font: { loadSystemFonts: true, defaultFontFamily: 'Inter' } }).render().asPng();

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  // Every step, answer phase, for the README.
  for (const scene of DEMO_SCENES) {
    scene.steps.forEach((step, i) => {
      const phase = step.answer.status === 'done' ? 'done' : 'answer';
      writeFileSync(join(out, `${scene.id}-${i + 1}.png`), render(framed(scene, step, phase), 414 * 2));
    });
  }
  // GIF frames for the router demo: live, thinking, answer for each step.
  const gif = join(out, 'gif'); mkdirSync(gif, { recursive: true });
  let n = 0;
  const scene = DEMO_SCENES[0];
  scene.steps.forEach((step) => {
    const last = step.answer.status === 'done';
    const seq = [['live', 8], ['thinking', 6], [last ? 'done' : 'answer', last ? 30 : 22]];
    for (const [phase, count] of seq) {
      const png = render(framed(scene, step, phase), 414);
      for (let k = 0; k < count; k++) writeFileSync(join(gif, `f${String(n++).padStart(4, '0')}.png`), png);
    }
  });
  console.log('frames', n);
}
