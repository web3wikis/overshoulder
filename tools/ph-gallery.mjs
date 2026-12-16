// Two Product Hunt gallery images (1270x760, rendered at 2x) from the real demo mockups.
// Usage: DEV_DEPS=/path/with/node_modules node tools/ph-gallery.mjs <outDir>
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { DEMO_SCENES } from '../demo/scenes.js';
import { framed } from './mockups.mjs';

const require = createRequire(join(process.env.DEV_DEPS || process.cwd(), 'noop.js'));
const { Resvg } = require('@resvg/resvg-js');
const out = process.argv[2] || 'ph';
mkdirSync(out, { recursive: true });

const W = 1270, H = 760, FW = 414, FH = 868;
const tv = DEMO_SCENES.find((s) => s.id === 'tv');
let uid = 0;
/** A framed phone placed at x,y with height h, ids made unique. */
function phone(step, phase, x, y, h, rot = 0) {
  const n = ++uid;
  const svg = framed(tv, tv.steps[step], phase)
    .replace(/id="(scr|topfade)"/g, (_, id) => `id="${id}${n}"`)
    .replace(/url\(#(scr|topfade)\)/g, (_, id) => `url(#${id}${n})`)
    .replace(/^<svg [^>]*>/, '').replace(/<\/svg>$/, '');
  const s = h / FH, w = FW * s;
  return `<g transform="rotate(${rot} ${x + w / 2} ${y + h / 2}) translate(${x} ${y}) scale(${s})">
    <rect x="18" y="34" width="${FW}" height="${FH}" rx="58" fill="#000" opacity="0.28" filter="url(#soft)"/>
    ${svg}</g>`;
}
const render = (svg) => new Resvg(svg, { fitTo: { mode: 'width', value: W * 2 }, font: { loadSystemFonts: true, defaultFontFamily: 'Inter' } }).render().asPng();
const defs = `<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22"/></filter>
  <style>text{font-family:'Inter Display',Inter,sans-serif}.k{font-family:Inter,sans-serif;font-weight:700;letter-spacing:2.4px}</style>`;

/* 1. The call you don't get any more. Warm paper, a real-looking message thread, the phone doing the explaining. */
{
  const ink = '#16181c', paper = '#f2ede3', mute = '#6f6a60';
  const bubble = (y, w, text, time) => `
    <rect x="70" y="${y}" width="${w}" height="46" rx="23" fill="#e3ddd1"/>
    <text x="92" y="${y + 30}" font-size="19" font-weight="500" fill="${ink}" style="font-family:Inter">${text}</text>
    <text x="${70 + w + 12}" y="${y + 30}" font-size="13" fill="${mute}" style="font-family:Inter">${time}</text>`;
  // Phone: tv step 3 (Subtitles) answer. Height 690 so it bleeds a little off the bottom edge.
  const px = 628, py = 52, ph = 690, s = ph / FH;
  const at = (fx, fy) => [px + fx * s, py + fy * s];
  const [ax, ay] = at(232, 265);   // the arrow's tail, beside "Subtitles"
  const [sx, sy] = at(360, 796);   // the speaker button
  const [bx, by] = at(300, 796);   // "I did it"
  const note = (x1, y1, x2, y2, label, sub, anchor = 'start', r = 14) => `
    <path d="M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2 + r},${y2}" fill="none" stroke="${paper}" stroke-width="5"/>
    <path d="M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2 + r},${y2}" fill="none" stroke="${ink}" stroke-width="1.8"/>
    <circle cx="${x2}" cy="${y2}" r="${r}" fill="none" stroke="${paper}" stroke-width="5"/><circle cx="${x2}" cy="${y2}" r="${r}" fill="none" stroke="${ink}" stroke-width="1.8"/>
    <text x="${x1 + (anchor === 'start' ? 10 : -10)}" y="${y1 - 6}" text-anchor="${anchor}" font-size="19" font-weight="700" fill="${ink}">${label}</text>
    <text x="${x1 + (anchor === 'start' ? 10 : -10)}" y="${y1 + 18}" text-anchor="${anchor}" font-size="15" fill="${mute}" style="font-family:Inter">${sub}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>
  <rect width="${W}" height="${H}" fill="${paper}"/>
  <text x="70" y="92" class="k" font-size="14" fill="${mute}">MOM'S TV · 9:47 PM</text>
  ${bubble(122, 330, 'how do i put the subtitles on', '9:47')}
  ${bubble(178, 258, 'theres no button for it', '9:48')}
  ${bubble(234, 196, 'are you awake??', '9:52')}
  <text x="70" y="388" font-size="46" font-weight="800" fill="${ink}" letter-spacing="-1.2">She used to call you.</text>
  <rect x="60" y="410" width="548" height="48" fill="#ffd400" transform="rotate(-0.8 334 434)"/>
  <text x="70" y="448" font-size="46" font-weight="800" fill="${ink}" letter-spacing="-1.2">Now she asks her phone.</text>
  <text x="70" y="520" font-size="20" fill="#3b3a36" style="font-family:Inter">She points it at the TV and says what she wants.</text>
  <text x="70" y="550" font-size="20" fill="#3b3a36" style="font-family:Inter">Overshoulder shows her where to press,</text>
  <text x="70" y="580" font-size="20" fill="#3b3a36" style="font-family:Inter">one step at a time.</text>
  <text x="70" y="690" class="k" font-size="13" fill="${mute}">OVERSHOULDER · FREE · NO APP TO INSTALL</text>
  ${phone(2, 'answer', px, py, ph, 0)}
  ${note(1000, 170, ax, ay, 'Points at the exact option', 'drawn on her photo of the screen', 'start', 14)}
  ${note(1000, 640, sx, sy, 'Says the step out loud', 'in a natural voice, on the phone', 'start', 22)}
</svg>`;
  writeFileSync(join(out, 'ph-1-the-call.png'), render(svg));
}

/* 2. Three taps. Dark, the three real phases of the TV demo, joined by the path the user takes. */
{
  const bg = '#0e1013', ink = '#f3f1ec', mute = '#9aa0a8', y = '#ffd400';
  const ph = 456, pw = FW * ph / FH, top = 142, gap = 110;
  const x0 = (W - (3 * pw + 2 * gap)) / 2;
  const xs = [0, 1, 2].map((i) => x0 + i * (pw + gap));
  const steps = [
    ['Point it at the screen', 'Say or type what you want.'],
    ['Follow the arrow', 'It also reads the step out loud.'],
    ['Tap "I did it"', 'It looks again until you\'re done.'],
  ];
  const num = (i) => `<circle cx="${xs[i] + pw / 2}" cy="${top - 30}" r="25" fill="${y}"/>
    <text x="${xs[i] + pw / 2}" y="${top - 20}" text-anchor="middle" font-size="28" font-weight="900" fill="#111">${i + 1}</text>`;
  const cap = (i) => `<text x="${xs[i] + pw / 2}" y="${top + ph + 44}" text-anchor="middle" font-size="25" font-weight="700" fill="${ink}">${steps[i][0]}</text>
    <text x="${xs[i] + pw / 2}" y="${top + ph + 70}" text-anchor="middle" font-size="17" fill="${mute}" style="font-family:Inter">${steps[i][1]}</text>`;
  const link = (i) => {
    const a = xs[i] + pw + 14, b = xs[i + 1] - 14, m = top + ph * 0.42;
    return `<path d="M${a},${m} C${a + 30},${m - 34} ${b - 30},${m - 34} ${b - 8},${m}" fill="none" stroke="${y}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
      <path d="M${b - 20},${m - 9} L${b - 6},${m + 1} L${b - 21},${m + 8}" fill="none" stroke="${y}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  };
  const tags = ['Free with a Gemini key', 'Or Claude, GPT, Groq, local', 'Voice runs on the phone', 'Open source'];
  let tx = 0; const tagW = tags.map((t) => t.length * 8.6 + 34); const total = tagW.reduce((p, c) => p + c, 0) + 14 * (tags.length - 1);
  tx = (W - total) / 2;
  const tagSvg = tags.map((t, i) => { const x = tx; tx += tagW[i] + 14; return `<rect x="${x}" y="${H - 58}" width="${tagW[i]}" height="34" rx="17" fill="none" stroke="#3a3f47"/><text x="${x + tagW[i] / 2}" y="${H - 35}" text-anchor="middle" font-size="15" fill="#c9cdd3" style="font-family:Inter">${t}</text>`; }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>
  <rect width="${W}" height="${H}" fill="${bg}"/>
  <text x="${W / 2}" y="76" text-anchor="middle" font-size="44" font-weight="800" fill="${ink}" letter-spacing="-1.2">Three taps. <tspan fill="${y}">Nothing to install.</tspan></text>
  ${phone(0, 'live', xs[0], top, ph)}${phone(2, 'answer', xs[1], top, ph)}${phone(3, 'done', xs[2], top, ph)}
  ${num(0)}${num(1)}${num(2)}${link(0)}${link(1)}
  ${cap(0)}${cap(1)}${cap(2)}
  ${tagSvg}
</svg>`;
  writeFileSync(join(out, 'ph-2-three-taps.png'), render(svg));
}
console.log('ok');
